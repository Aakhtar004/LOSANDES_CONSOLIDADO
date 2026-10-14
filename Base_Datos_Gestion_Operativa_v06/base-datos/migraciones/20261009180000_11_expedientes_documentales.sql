-- Sistema de gestion operativa v0.7
-- Migracion 11: Modulo de Control Documental de Ingresos y Salidas (Archivo Documental)

CREATE TABLE IF NOT EXISTS operacion.expedientes_documentales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  tipo_movimiento text NOT NULL CHECK (tipo_movimiento IN ('ingreso', 'salida')),
  numero_documento text NOT NULL,
  anio integer NOT NULL,
  cliente_id uuid REFERENCES operacion.propietarios_mercancia(id),
  cliente_nombre text NOT NULL,
  procedencia text NOT NULL,
  lugar text NOT NULL,
  almacen_id uuid REFERENCES operacion.almacenes(id),
  movimiento_operativo_id uuid REFERENCES operacion.movimientos_inventario(id),
  fecha_documento date NOT NULL,
  numero_parte integer NOT NULL DEFAULT 1 CHECK (numero_parte > 0),
  total_partes integer NOT NULL DEFAULT 1 CHECK (total_partes >= numero_parte),
  estado text NOT NULL CHECK (estado IN ('archivado_fisico', 'pendiente', 'traspaso')),
  motivo_pendiente text,
  ubicacion_fisica text,
  fecha_archivo_fisico timestamptz,
  observaciones text,
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  fecha_modificacion timestamptz NOT NULL DEFAULT now(),
  usuario_modificacion_id uuid REFERENCES seguridad.usuarios(id),
  eliminado_en timestamptz,
  usuario_eliminacion_id uuid REFERENCES seguridad.usuarios(id),
  motivo_eliminacion text,
  UNIQUE (organizacion_id, id),
  CONSTRAINT chk_expediente_pendiente_motivo CHECK (
    (estado = 'pendiente' AND motivo_pendiente IS NOT NULL AND length(trim(motivo_pendiente)) > 0)
    OR (estado != 'pendiente')
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS expedientes_documentales_unicidad_idx
ON operacion.expedientes_documentales (
  organizacion_id,
  tipo_movimiento,
  numero_documento,
  anio,
  COALESCE(almacen_id, '00000000-0000-0000-0000-000000000000'::uuid),
  numero_parte
)
WHERE eliminado_en IS NULL;

CREATE INDEX IF NOT EXISTS expedientes_doc_org_fecha_idx
ON operacion.expedientes_documentales (organizacion_id, fecha_documento DESC);

CREATE INDEX IF NOT EXISTS expedientes_doc_cliente_idx
ON operacion.expedientes_documentales (organizacion_id, cliente_nombre);

CREATE INDEX IF NOT EXISTS expedientes_doc_estado_idx
ON operacion.expedientes_documentales (organizacion_id, estado);

-- Tabla de adjuntos de expedientes documentales
CREATE TABLE IF NOT EXISTS operacion.adjuntos_expedientes_documentales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  expediente_id uuid NOT NULL,
  documento_id uuid NOT NULL,
  nombre_archivo text NOT NULL,
  tamano_bytes bigint NOT NULL DEFAULT 0,
  tipo_mime text NOT NULL DEFAULT 'application/pdf',
  ruta_objeto text NOT NULL,
  version_archivo integer NOT NULL DEFAULT 1 CHECK (version_archivo > 0),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id, id),
  FOREIGN KEY (organizacion_id, expediente_id) REFERENCES operacion.expedientes_documentales(organizacion_id, id) ON DELETE CASCADE,
  FOREIGN KEY (organizacion_id, documento_id) REFERENCES operacion.documentos(organizacion_id, id)
);

CREATE INDEX IF NOT EXISTS adjuntos_exp_doc_idx
ON operacion.adjuntos_expedientes_documentales (organizacion_id, expediente_id);

-- RLS y permisos
ALTER TABLE operacion.expedientes_documentales ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON operacion.expedientes_documentales TO ejecucion_operativa;

CREATE POLICY expedientes_documentales_consulta ON operacion.expedientes_documentales
FOR SELECT TO ejecucion_operativa
USING (seguridad.tiene_permiso(organizacion_id, 'M06', 'consultar', NULL));

CREATE POLICY expedientes_documentales_insercion ON operacion.expedientes_documentales
FOR INSERT TO ejecucion_operativa
WITH CHECK (
  seguridad.tiene_permiso(organizacion_id, 'M06', 'escribir', NULL)
  AND usuario_creacion_id = seguridad.obtener_usuario_actual()
);

CREATE POLICY expedientes_documentales_actualizacion ON operacion.expedientes_documentales
FOR UPDATE TO ejecucion_operativa
USING (seguridad.tiene_permiso(organizacion_id, 'M06', 'escribir', NULL))
WITH CHECK (seguridad.tiene_permiso(organizacion_id, 'M06', 'escribir', NULL));

CREATE POLICY expedientes_documentales_eliminacion ON operacion.expedientes_documentales
FOR DELETE TO ejecucion_operativa
USING (seguridad.tiene_permiso(organizacion_id, 'M06', 'escribir', NULL));

-- Triggers de version y auditoria
CREATE TRIGGER control_version_expedientes_doc
BEFORE UPDATE ON operacion.expedientes_documentales
FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria_expedientes_doc
AFTER INSERT OR UPDATE OR DELETE ON operacion.expedientes_documentales
FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();

-- RLS y permisos para adjuntos
ALTER TABLE operacion.adjuntos_expedientes_documentales ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE, DELETE ON operacion.adjuntos_expedientes_documentales TO ejecucion_operativa;

CREATE POLICY adjuntos_exp_doc_consulta ON operacion.adjuntos_expedientes_documentales
FOR SELECT TO ejecucion_operativa
USING (seguridad.tiene_permiso(organizacion_id, 'M06', 'consultar', NULL));

CREATE POLICY adjuntos_exp_doc_insercion ON operacion.adjuntos_expedientes_documentales
FOR INSERT TO ejecucion_operativa
WITH CHECK (
  seguridad.tiene_permiso(organizacion_id, 'M06', 'escribir', NULL)
  AND usuario_creacion_id = seguridad.obtener_usuario_actual()
);

CREATE POLICY adjuntos_exp_doc_actualizacion ON operacion.adjuntos_expedientes_documentales
FOR UPDATE TO ejecucion_operativa
USING (seguridad.tiene_permiso(organizacion_id, 'M06', 'escribir', NULL))
WITH CHECK (seguridad.tiene_permiso(organizacion_id, 'M06', 'escribir', NULL));

CREATE POLICY adjuntos_exp_doc_eliminacion ON operacion.adjuntos_expedientes_documentales
FOR DELETE TO ejecucion_operativa
USING (seguridad.tiene_permiso(organizacion_id, 'M06', 'escribir', NULL));

CREATE TRIGGER control_version_adjuntos_exp_doc
BEFORE UPDATE ON operacion.adjuntos_expedientes_documentales
FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria_adjuntos_exp_doc
AFTER INSERT OR UPDATE OR DELETE ON operacion.adjuntos_expedientes_documentales
FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
