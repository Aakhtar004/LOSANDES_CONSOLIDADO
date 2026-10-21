-- Migracion 13: Correcciones Deposito V05, Altura de Pisos, Estados de Cuadrantes y Enlace Documental M03-M06
-- Cumplimiento de requerimientos W-05, W-08, W-09, W-10 y hallazgos TEC-01, TEC-02

-- 1. Soporte de altura en niveles de edificio (W-05)
ALTER TABLE operacion.niveles_edificio
  ADD COLUMN IF NOT EXISTS altura_metros numeric(5,2) NOT NULL DEFAULT 3.00 CHECK (altura_metros > 0);

-- 2. Vinculacion normalizada de clientes, manifiestos y expedientes en movimientos de inventario (W-08, TEC-07)
ALTER TABLE operacion.movimientos_inventario
  ADD COLUMN IF NOT EXISTS expediente_documental_id uuid REFERENCES operacion.expedientes_documentales(id),
  ADD COLUMN IF NOT EXISTS cliente_nombre text,
  ADD COLUMN IF NOT EXISTS numero_ingreso text,
  ADD COLUMN IF NOT EXISTS numero_manifiesto text;

CREATE INDEX IF NOT EXISTS movimientos_inventario_expediente_idx
  ON operacion.movimientos_inventario(organizacion_id, expediente_documental_id);

-- 3. Estado de cuadrantes para permitir reubicaciones y liberaciones por salida (W-09, W-10, TEC-02)
ALTER TABLE operacion.asignaciones_cuadrantes_inventario
  ADD COLUMN IF NOT EXISTS estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo', 'reubicado', 'liberado')),
  ADD COLUMN IF NOT EXISTS expediente_documental_id uuid REFERENCES operacion.expedientes_documentales(id),
  ADD COLUMN IF NOT EXISTS documento_salida_id uuid REFERENCES operacion.expedientes_documentales(id),
  ADD COLUMN IF NOT EXISTS fecha_modificacion timestamptz DEFAULT now();

-- Reemplazar la restriccion unica global por indice unico filtrado por estado activo
ALTER TABLE operacion.asignaciones_cuadrantes_inventario
  DROP CONSTRAINT IF EXISTS asignaciones_cuadrantes_inven_organizacion_id_almacen_id_ni_key;

CREATE UNIQUE INDEX IF NOT EXISTS asignaciones_cuadrantes_activas_unicas
  ON operacion.asignaciones_cuadrantes_inventario (organizacion_id, almacen_id, nivel_edificio_id, fila, columna)
  WHERE (estado = 'activo');

CREATE INDEX IF NOT EXISTS asignaciones_cuadrantes_expediente_idx
  ON operacion.asignaciones_cuadrantes_inventario(organizacion_id, expediente_documental_id);

CREATE INDEX IF NOT EXISTS asignaciones_cuadrantes_estado_idx
  ON operacion.asignaciones_cuadrantes_inventario(organizacion_id, estado);

-- 4. Actualizar politicas RLS de asignaciones_cuadrantes_inventario para acciones granulares 'escribir' y 'contabilizar'
DROP POLICY IF EXISTS asignaciones_cuadrantes_insercion ON operacion.asignaciones_cuadrantes_inventario;
CREATE POLICY asignaciones_cuadrantes_insercion ON operacion.asignaciones_cuadrantes_inventario
  FOR INSERT TO ejecucion_operativa
  WITH CHECK (
    (seguridad.tiene_permiso(organizacion_id, 'M03', 'escribir', NULL) OR seguridad.tiene_permiso(organizacion_id, 'M03', 'contabilizar', NULL))
    AND usuario_creacion_id = seguridad.obtener_usuario_actual()
  );

DROP POLICY IF EXISTS asignaciones_cuadrantes_actualizacion ON operacion.asignaciones_cuadrantes_inventario;
CREATE POLICY asignaciones_cuadrantes_actualizacion ON operacion.asignaciones_cuadrantes_inventario
  FOR UPDATE TO ejecucion_operativa
  USING (seguridad.tiene_permiso(organizacion_id, 'M03', 'escribir', NULL) OR seguridad.tiene_permiso(organizacion_id, 'M03', 'contabilizar', NULL))
  WITH CHECK (seguridad.tiene_permiso(organizacion_id, 'M03', 'escribir', NULL) OR seguridad.tiene_permiso(organizacion_id, 'M03', 'contabilizar', NULL));

DROP POLICY IF EXISTS asignaciones_cuadrantes_eliminacion ON operacion.asignaciones_cuadrantes_inventario;
CREATE POLICY asignaciones_cuadrantes_eliminacion ON operacion.asignaciones_cuadrantes_inventario
  FOR DELETE TO ejecucion_operativa
  USING (seguridad.tiene_permiso(organizacion_id, 'M03', 'escribir', NULL) OR seguridad.tiene_permiso(organizacion_id, 'M03', 'contabilizar', NULL));
