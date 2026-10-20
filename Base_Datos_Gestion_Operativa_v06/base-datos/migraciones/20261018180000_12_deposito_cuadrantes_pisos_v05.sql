-- Migracion 12: Extension de Almacenes, Pisos y Cuadrantes para M03 V05
-- Soporte multi-almacen con geometrias reales, configuracion de pisos y asignaciones de cuadrantes a inventario.

ALTER TABLE operacion.almacenes
  ADD COLUMN IF NOT EXISTS forma text NOT NULL DEFAULT 'rectangular' CHECK (forma IN ('rectangular','forma_l','forma_t','trapecio','poligono')),
  ADD COLUMN IF NOT EXISTS ancho_m numeric(8,2) NOT NULL DEFAULT 20.0 CHECK (ancho_m > 0),
  ADD COLUMN IF NOT EXISTS largo_m numeric(8,2) NOT NULL DEFAULT 13.0 CHECK (largo_m > 0),
  ADD COLUMN IF NOT EXISTS cantidad_pisos integer NOT NULL DEFAULT 1 CHECK (cantidad_pisos >= 1 AND cantidad_pisos <= 10),
  ADD COLUMN IF NOT EXISTS vertices jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE operacion.niveles_edificio
  ADD COLUMN IF NOT EXISTS piso_numero integer NOT NULL DEFAULT 1 CHECK (piso_numero >= 1),
  ADD COLUMN IF NOT EXISTS retiro_m numeric(8,2) NOT NULL DEFAULT 0.0 CHECK (retiro_m >= 0.0),
  ADD COLUMN IF NOT EXISTS poligono jsonb;

ALTER TABLE operacion.versiones_planos
  ADD COLUMN IF NOT EXISTS datos_malla jsonb;

CREATE TABLE IF NOT EXISTS operacion.asignaciones_cuadrantes_inventario (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  movimiento_id uuid NOT NULL,
  almacen_id uuid NOT NULL,
  nivel_edificio_id uuid NOT NULL,
  zona_id uuid,
  fila integer NOT NULL CHECK (fila >= 0),
  columna integer NOT NULL CHECK (columna >= 0),
  codigo_cuadrante text NOT NULL,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id, id),
  UNIQUE (organizacion_id, almacen_id, nivel_edificio_id, fila, columna),
  FOREIGN KEY (organizacion_id, movimiento_id) REFERENCES operacion.movimientos_inventario(organizacion_id, id) ON DELETE CASCADE,
  FOREIGN KEY (organizacion_id, almacen_id) REFERENCES operacion.almacenes(organizacion_id, id),
  FOREIGN KEY (organizacion_id, nivel_edificio_id) REFERENCES operacion.niveles_edificio(organizacion_id, id),
  FOREIGN KEY (organizacion_id, zona_id) REFERENCES operacion.zonas(organizacion_id, id)
);

ALTER TABLE operacion.asignaciones_cuadrantes_inventario ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON operacion.asignaciones_cuadrantes_inventario TO ejecucion_operativa;

CREATE POLICY asignaciones_cuadrantes_consulta ON operacion.asignaciones_cuadrantes_inventario
  FOR SELECT TO ejecucion_operativa
  USING (seguridad.tiene_permiso(organizacion_id, 'M03', 'consultar', NULL));

CREATE POLICY asignaciones_cuadrantes_insercion ON operacion.asignaciones_cuadrantes_inventario
  FOR INSERT TO ejecucion_operativa
  WITH CHECK ((seguridad.tiene_permiso(organizacion_id, 'M03', 'escribir', NULL) OR seguridad.tiene_permiso(organizacion_id, 'M03', 'contabilizar', NULL)) AND usuario_creacion_id = seguridad.obtener_usuario_actual());

CREATE POLICY asignaciones_cuadrantes_actualizacion ON operacion.asignaciones_cuadrantes_inventario
  FOR UPDATE TO ejecucion_operativa
  USING (seguridad.tiene_permiso(organizacion_id, 'M03', 'escribir', NULL) OR seguridad.tiene_permiso(organizacion_id, 'M03', 'contabilizar', NULL))
  WITH CHECK (seguridad.tiene_permiso(organizacion_id, 'M03', 'escribir', NULL) OR seguridad.tiene_permiso(organizacion_id, 'M03', 'contabilizar', NULL));

CREATE POLICY asignaciones_cuadrantes_eliminacion ON operacion.asignaciones_cuadrantes_inventario
  FOR DELETE TO ejecucion_operativa
  USING (seguridad.tiene_permiso(organizacion_id, 'M03', 'escribir', NULL) OR seguridad.tiene_permiso(organizacion_id, 'M03', 'contabilizar', NULL));

CREATE TRIGGER control_version
  BEFORE UPDATE ON operacion.asignaciones_cuadrantes_inventario
  FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria
  AFTER INSERT OR UPDATE OR DELETE ON operacion.asignaciones_cuadrantes_inventario
  FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();

CREATE INDEX IF NOT EXISTS asignaciones_cuadrantes_movimiento_idx
  ON operacion.asignaciones_cuadrantes_inventario(organizacion_id, movimiento_id);

CREATE INDEX IF NOT EXISTS asignaciones_cuadrantes_almacen_nivel_idx
  ON operacion.asignaciones_cuadrantes_inventario(organizacion_id, almacen_id, nivel_edificio_id);
