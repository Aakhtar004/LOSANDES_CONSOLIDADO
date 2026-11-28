-- =============================================================================
-- PROPUESTA DE MIGRACIÓN 18 (HAL-078): PERSISTENCIA TRANSACCIONAL 10 CM (BITMASK 25 BITS)
-- Proyecto: Sistema de Gestión Operativa — Los Andes de América
-- Propósito: Habilitar ocupación submétrica real de 10×10 cm (25 microceldas por
--            cuadrante de 50×50 cm) con coexistencia multi-ingreso en microceldas
--            disjuntas, prevención transaccional de solapamiento macro/micro
--            mediante pg_advisory_xact_lock + trigger BEFORE INSERT OR UPDATE y
--            100 % retrocompatibilidad con registros históricos de 50×50 cm.
-- Nota:      Ejecutada inicialmente sobre entorno aislado gestion_operativa_hal078_pruebas.
--            No aplicar sobre BD empresarial sin respaldo previo y autorización expresa.
-- =============================================================================

BEGIN;

-- 0. Extensiones GiST para restricción de exclusión a nivel de motor (SnapshotDirty / READ COMMITTED)
CREATE EXTENSION IF NOT EXISTS btree_gist WITH SCHEMA public;
CREATE EXTENSION IF NOT EXISTS intarray WITH SCHEMA public;
GRANT USAGE ON SCHEMA public TO ejecucion_operativa, ejecucion_autenticacion, conexion_operativa;

-- 1. Extensión aditiva y retrocompatible sobre operacion.asignaciones_cuadrantes_inventario
ALTER TABLE operacion.asignaciones_cuadrantes_inventario
  ADD COLUMN IF NOT EXISTS mascara_subceldas integer NOT NULL DEFAULT 33554431,
  ADD COLUMN IF NOT EXISTS resolucion_cm smallint NOT NULL DEFAULT 50;

COMMENT ON COLUMN operacion.asignaciones_cuadrantes_inventario.mascara_subceldas IS
  'Máscara de 25 bits (bits 0..24) que representa las microceldas 10×10 cm ocupadas dentro del cuadrante padre 50×50 cm. 33554431 (0x1FFFFFF) = cuadrante completo.';

COMMENT ON COLUMN operacion.asignaciones_cuadrantes_inventario.resolucion_cm IS
  'Resolución de asignación del registro: 50 (cuadrante completo 0,25 m²) o 10 (asignación submétrica por máscara de 25 bits, 0,01 m² por bit).';

-- 2. Restricciones CHECK idempotentes de integridad de máscara y resolución
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'asignaciones_cuadrantes_mascara_subceldas_check'
  ) THEN
    ALTER TABLE operacion.asignaciones_cuadrantes_inventario
      ADD CONSTRAINT asignaciones_cuadrantes_mascara_subceldas_check
      CHECK (mascara_subceldas >= 1 AND mascara_subceldas <= 33554431);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'asignaciones_cuadrantes_resolucion_cm_check'
  ) THEN
    ALTER TABLE operacion.asignaciones_cuadrantes_inventario
      ADD CONSTRAINT asignaciones_cuadrantes_resolucion_cm_check
      CHECK (resolucion_cm IN (10, 50));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'asignaciones_cuadrantes_macro_mascara_coherente_check'
  ) THEN
    ALTER TABLE operacion.asignaciones_cuadrantes_inventario
      ADD CONSTRAINT asignaciones_cuadrantes_macro_mascara_coherente_check
      CHECK (resolucion_cm = 10 OR mascara_subceldas = 33554431);
  END IF;
END $$;

-- 3. Reemplazar restricción única por celda completa por unicidad por (celda, movimiento) activo
--    permitiendo coexistencia de múltiples ingresos en microceldas disjuntas del mismo cuadrante.
DROP INDEX IF EXISTS operacion.asignaciones_cuadrantes_activas_unicas;

CREATE UNIQUE INDEX IF NOT EXISTS asignaciones_cuadrantes_activas_mov_unicas
  ON operacion.asignaciones_cuadrantes_inventario (organizacion_id, almacen_id, nivel_edificio_id, fila, columna, movimiento_id)
  WHERE (estado = 'activo');

CREATE INDEX IF NOT EXISTS asignaciones_cuadrantes_activas_celda_idx
  ON operacion.asignaciones_cuadrantes_inventario (organizacion_id, almacen_id, nivel_edificio_id, fila, columna)
  INCLUDE (mascara_subceldas, movimiento_id)
  WHERE (estado = 'activo');

-- 4. Función y trigger transaccional anti-solapamiento (macro vs micro y micro vs micro)
CREATE OR REPLACE FUNCTION operacion.validar_no_solapamiento_subceldas()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
DECLARE
  v_mascara_existente integer;
  v_mov_existente uuid;
BEGIN
  IF NEW.estado = 'activo' THEN
    -- Serializar concurrencia únicamente sobre la coordenada física exacta (almacén, nivel, fila, columna)
    PERFORM pg_advisory_xact_lock(
      hashtext(NEW.organizacion_id::text || ':' || NEW.almacen_id::text || ':' || NEW.nivel_edificio_id::text),
      (NEW.fila * 10000 + NEW.columna)::integer
    );

    SELECT aci.mascara_subceldas, aci.movimiento_id
    INTO v_mascara_existente, v_mov_existente
    FROM operacion.asignaciones_cuadrantes_inventario aci
    WHERE aci.organizacion_id = NEW.organizacion_id
      AND aci.almacen_id = NEW.almacen_id
      AND aci.nivel_edificio_id = NEW.nivel_edificio_id
      AND aci.fila = NEW.fila
      AND aci.columna = NEW.columna
      AND aci.estado = 'activo'
      AND aci.id IS DISTINCT FROM NEW.id
      AND (aci.mascara_subceldas & NEW.mascara_subceldas) <> 0
    LIMIT 1;

    IF FOUND THEN
      RAISE EXCEPTION
        'CONFLICTO_SOLAPAMIENTO_SUBCELDAS: Solapamiento físico detectado en cuadrante (fila %, columna %) entre máscara activa % (movimiento %) y máscara solicitada %.',
        NEW.fila, NEW.columna, v_mascara_existente, v_mov_existente, NEW.mascara_subceldas
        USING ERRCODE = '23505';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_validar_no_solapamiento_subceldas ON operacion.asignaciones_cuadrantes_inventario;
CREATE TRIGGER trg_validar_no_solapamiento_subceldas
  BEFORE INSERT OR UPDATE ON operacion.asignaciones_cuadrantes_inventario
  FOR EACH ROW
  EXECUTE FUNCTION operacion.validar_no_solapamiento_subceldas();

-- 5. Índice/restricción de exclusión GiST (SnapshotDirty en READ COMMITTED) contra solapamientos crudos SQL
CREATE OR REPLACE FUNCTION operacion.mascara_a_indices_subceldas(p_mascara integer)
RETURNS integer[]
LANGUAGE plpgsql
IMMUTABLE
PARALLEL SAFE
STRICT
AS $$
DECLARE
  v_indices integer[] := '{}';
  v_bit integer;
BEGIN
  FOR v_bit IN 0..24 LOOP
    IF (p_mascara & (1 << v_bit)) <> 0 THEN
      v_indices := array_append(v_indices, v_bit);
    END IF;
  END LOOP;
  RETURN v_indices;
END;
$$;

GRANT EXECUTE ON FUNCTION operacion.mascara_a_indices_subceldas(integer)
  TO ejecucion_operativa, ejecucion_autenticacion, conexion_operativa;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'asignaciones_cuadrantes_no_solapamiento_excl'
  ) THEN
    ALTER TABLE operacion.asignaciones_cuadrantes_inventario
      ADD CONSTRAINT asignaciones_cuadrantes_no_solapamiento_excl
      EXCLUDE USING gist (
        organizacion_id WITH =,
        almacen_id WITH =,
        nivel_edificio_id WITH =,
        fila WITH =,
        columna WITH =,
        operacion.mascara_a_indices_subceldas(mascara_subceldas) WITH OPERATOR(public.&&)
      )
      WHERE (estado = 'activo');
  END IF;
END $$;

COMMIT;
