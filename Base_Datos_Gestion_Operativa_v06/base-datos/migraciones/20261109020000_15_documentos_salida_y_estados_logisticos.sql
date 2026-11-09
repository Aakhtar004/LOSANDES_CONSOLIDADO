-- =============================================================================
-- MIGRACIÓN 15: DOCUMENTOS DE SALIDA PARCIAL/TOTAL, ENLACE CON MOVIMIENTOS Y
-- POLÍTICAS RLS CRUZADAS M03/M06
-- =============================================================================

-- 1. Ampliación de operacion.adjuntos_expedientes_documentales
ALTER TABLE operacion.adjuntos_expedientes_documentales
  ADD COLUMN IF NOT EXISTS tipo_adjunto text NOT NULL DEFAULT 'ingreso',
  ADD COLUMN IF NOT EXISTS movimiento_id uuid REFERENCES operacion.movimientos_inventario(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS numero_documento_salida text,
  ADD COLUMN IF NOT EXISTS fecha_documento_salida date,
  ADD COLUMN IF NOT EXISTS observaciones text;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'adjuntos_expedientes_documentales_tipo_adjunto_check'
  ) THEN
    ALTER TABLE operacion.adjuntos_expedientes_documentales
      ADD CONSTRAINT adjuntos_expedientes_documentales_tipo_adjunto_check
      CHECK (tipo_adjunto IN ('ingreso', 'salida', 'anexo'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS adjuntos_exp_doc_tipo_idx
  ON operacion.adjuntos_expedientes_documentales(organizacion_id, expediente_id, tipo_adjunto);

CREATE INDEX IF NOT EXISTS adjuntos_exp_doc_movimiento_idx
  ON operacion.adjuntos_expedientes_documentales(organizacion_id, movimiento_id);

-- 2. Políticas RLS actualizadas en adjuntos_expedientes_documentales
DROP POLICY IF EXISTS "adjuntos_exp_doc_consulta" ON operacion.adjuntos_expedientes_documentales;
CREATE POLICY "adjuntos_exp_doc_consulta" ON operacion.adjuntos_expedientes_documentales
  FOR SELECT TO ejecucion_operativa
  USING (
    seguridad.tiene_permiso(organizacion_id, 'M06'::text, 'consultar'::text, NULL::uuid)
    OR seguridad.tiene_permiso(organizacion_id, 'M03'::text, 'consultar'::text, NULL::uuid)
  );

DROP POLICY IF EXISTS "adjuntos_exp_doc_insercion" ON operacion.adjuntos_expedientes_documentales;
CREATE POLICY "adjuntos_exp_doc_insercion" ON operacion.adjuntos_expedientes_documentales
  FOR INSERT TO ejecucion_operativa
  WITH CHECK (
    (
      seguridad.tiene_permiso(organizacion_id, 'M06'::text, 'escribir'::text, NULL::uuid)
      OR seguridad.tiene_permiso(organizacion_id, 'M03'::text, 'escribir'::text, NULL::uuid)
    )
    AND (usuario_creacion_id = seguridad.obtener_usuario_actual())
  );

DROP POLICY IF EXISTS "adjuntos_exp_doc_actualizacion" ON operacion.adjuntos_expedientes_documentales;
CREATE POLICY "adjuntos_exp_doc_actualizacion" ON operacion.adjuntos_expedientes_documentales
  FOR UPDATE TO ejecucion_operativa
  USING (
    seguridad.tiene_permiso(organizacion_id, 'M06'::text, 'escribir'::text, NULL::uuid)
    OR seguridad.tiene_permiso(organizacion_id, 'M03'::text, 'escribir'::text, NULL::uuid)
  )
  WITH CHECK (
    seguridad.tiene_permiso(organizacion_id, 'M06'::text, 'escribir'::text, NULL::uuid)
    OR seguridad.tiene_permiso(organizacion_id, 'M03'::text, 'escribir'::text, NULL::uuid)
  );

-- 3. Políticas RLS de consulta cruzada para trazabilidad M06 <-> M03
DROP POLICY IF EXISTS "movimientos_inventario_consulta" ON operacion.movimientos_inventario;
CREATE POLICY "movimientos_inventario_consulta" ON operacion.movimientos_inventario
  FOR SELECT TO ejecucion_operativa
  USING (
    seguridad.tiene_permiso(organizacion_id, 'M03'::text, 'consultar'::text, NULL::uuid)
    OR seguridad.tiene_permiso(organizacion_id, 'M06'::text, 'consultar'::text, NULL::uuid)
  );

DROP POLICY IF EXISTS "asientos_inventario_consulta" ON operacion.asientos_inventario;
CREATE POLICY "asientos_inventario_consulta" ON operacion.asientos_inventario
  FOR SELECT TO ejecucion_operativa
  USING (
    seguridad.tiene_permiso(organizacion_id, 'M03'::text, 'consultar'::text, NULL::uuid)
    OR seguridad.tiene_permiso(organizacion_id, 'M06'::text, 'consultar'::text, NULL::uuid)
  );

DROP POLICY IF EXISTS "asignaciones_cuadrantes_consulta" ON operacion.asignaciones_cuadrantes_inventario;
CREATE POLICY "asignaciones_cuadrantes_consulta" ON operacion.asignaciones_cuadrantes_inventario
  FOR SELECT TO ejecucion_operativa
  USING (
    seguridad.tiene_permiso(organizacion_id, 'M03'::text, 'consultar'::text, NULL::uuid)
    OR seguridad.tiene_permiso(organizacion_id, 'M06'::text, 'consultar'::text, NULL::uuid)
  );

