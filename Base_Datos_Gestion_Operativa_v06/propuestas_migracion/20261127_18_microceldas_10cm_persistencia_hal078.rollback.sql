-- =============================================================================
-- ROLLBACK DE MIGRACIÓN 18 (HAL-078): REVERSIÓN CONTROLADA DE 10 CM A 50 CM
-- Proyecto: Sistema de Gestión Operativa — Los Andes de América
-- Nota:      Verifica previamente que no existan múltiples movimientos activos
--            compartiendo un mismo cuadrante de 50×50 cm antes de restaurar el
--            índice único legacy asignaciones_cuadrantes_activas_unicas.
-- =============================================================================

BEGIN;

DO $$
DECLARE
  v_conflictos integer;
BEGIN
  SELECT COUNT(*)
  INTO v_conflictos
  FROM (
    SELECT organizacion_id, almacen_id, nivel_edificio_id, fila, columna
    FROM operacion.asignaciones_cuadrantes_inventario
    WHERE estado = 'activo'
    GROUP BY organizacion_id, almacen_id, nivel_edificio_id, fila, columna
    HAVING COUNT(*) > 1
  ) sub;

  IF v_conflictos > 0 THEN
    RAISE EXCEPTION
      'ROLLBACK_BLOQUEADO: Existen % cuadrante(s) con múltiples movimientos activos compartiendo microceldas. Consolide o libere dichas ocupaciones antes de revertir a resolución única de 50 cm.',
      v_conflictos;
  END IF;
END $$;

DROP TRIGGER IF EXISTS trg_validar_no_solapamiento_subceldas ON operacion.asignaciones_cuadrantes_inventario;
DROP FUNCTION IF EXISTS operacion.validar_no_solapamiento_subceldas();

DROP INDEX IF EXISTS operacion.asignaciones_cuadrantes_activas_celda_idx;
DROP INDEX IF EXISTS operacion.asignaciones_cuadrantes_activas_mov_unicas;

ALTER TABLE operacion.asignaciones_cuadrantes_inventario
  DROP CONSTRAINT IF EXISTS asignaciones_cuadrantes_macro_mascara_coherente_check,
  DROP CONSTRAINT IF EXISTS asignaciones_cuadrantes_resolucion_cm_check,
  DROP CONSTRAINT IF EXISTS asignaciones_cuadrantes_mascara_subceldas_check;

ALTER TABLE operacion.asignaciones_cuadrantes_inventario
  DROP COLUMN IF EXISTS resolucion_cm,
  DROP COLUMN IF EXISTS mascara_subceldas;

CREATE UNIQUE INDEX IF NOT EXISTS asignaciones_cuadrantes_activas_unicas
  ON operacion.asignaciones_cuadrantes_inventario (organizacion_id, almacen_id, nivel_edificio_id, fila, columna)
  WHERE (estado = 'activo');

COMMIT;
