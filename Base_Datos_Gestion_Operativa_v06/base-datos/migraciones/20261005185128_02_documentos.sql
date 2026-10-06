-- Sistema de gestion operativa v0.6. Identificadores en espanol ASCII.



CREATE TABLE operacion.documentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  modulo text NOT NULL CHECK (modulo IN ('M00','M01','M02','M03','M04','M05','M06')),
  titulo text NOT NULL,
  propietario_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','archivado')),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id)
);

CREATE TABLE operacion.versiones_documentos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  documento_id uuid NOT NULL, FOREIGN KEY (organizacion_id,documento_id) REFERENCES operacion.documentos(organizacion_id,id),
  numero_version integer NOT NULL CHECK(numero_version>0),
  contenedor_id text NOT NULL CHECK(contenedor_id IN ('comprobantes-financieros','documentos-deposito','evidencias-asistencia','evidencias-acceso','documentos-aduaneros','archivo-documental')),
  proveedor_almacenamiento text NOT NULL DEFAULT 'local' CHECK(proveedor_almacenamiento IN ('local','supabase')),
  clave_objeto text NOT NULL,
  nombre_original text NOT NULL,
  tipo_mime text NOT NULL,
  tamano_bytes bigint NOT NULL CHECK(tamano_bytes>0),
  huella_sha256 text CHECK(huella_sha256 ~ '^[0-9a-f]{64}$'),
  estado text NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente','cargado','validado','rechazado','eliminado')),
  fecha_validacion timestamptz,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,documento_id,numero_version), UNIQUE(proveedor_almacenamiento,contenedor_id,clave_objeto)
);

ALTER TABLE operacion.documentos ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.documentos TO ejecucion_operativa;
CREATE POLICY documentos_consulta ON operacion.documentos FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,modulo,'consultar',propietario_id));
CREATE POLICY documentos_insercion ON operacion.documentos FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,modulo,'escribir',propietario_id) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY documentos_actualizacion ON operacion.documentos FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,modulo,'escribir',propietario_id)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,modulo,'escribir',propietario_id));
CREATE POLICY documentos_eliminacion ON operacion.documentos FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,modulo,'escribir',propietario_id));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.documentos FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.documentos FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX documentos_organizacion_fecha_idx ON operacion.documentos(organizacion_id,fecha_creacion);


ALTER TABLE operacion.versiones_documentos ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.versiones_documentos TO ejecucion_operativa;
CREATE POLICY versiones_documentos_consulta ON operacion.versiones_documentos FOR SELECT TO ejecucion_operativa USING(EXISTS(SELECT 1 FROM operacion.documentos datos_registro WHERE datos_registro.id=documento_id AND datos_registro.organizacion_id=versiones_documentos.organizacion_id AND seguridad.tiene_permiso(datos_registro.organizacion_id,datos_registro.modulo,'consultar',datos_registro.propietario_id)));
CREATE POLICY versiones_documentos_insercion ON operacion.versiones_documentos FOR INSERT TO ejecucion_operativa WITH CHECK(EXISTS(SELECT 1 FROM operacion.documentos datos_registro WHERE datos_registro.id=documento_id AND datos_registro.organizacion_id=versiones_documentos.organizacion_id AND seguridad.tiene_permiso(datos_registro.organizacion_id,datos_registro.modulo,'escribir',datos_registro.propietario_id)) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY versiones_documentos_actualizacion ON operacion.versiones_documentos FOR UPDATE TO ejecucion_operativa USING(EXISTS(SELECT 1 FROM operacion.documentos datos_registro WHERE datos_registro.id=documento_id AND datos_registro.organizacion_id=versiones_documentos.organizacion_id AND seguridad.tiene_permiso(datos_registro.organizacion_id,datos_registro.modulo,'escribir',datos_registro.propietario_id))) WITH CHECK(EXISTS(SELECT 1 FROM operacion.documentos datos_registro WHERE datos_registro.id=documento_id AND datos_registro.organizacion_id=versiones_documentos.organizacion_id AND seguridad.tiene_permiso(datos_registro.organizacion_id,datos_registro.modulo,'escribir',datos_registro.propietario_id)));
CREATE POLICY versiones_documentos_eliminacion ON operacion.versiones_documentos FOR DELETE TO ejecucion_operativa USING(EXISTS(SELECT 1 FROM operacion.documentos datos_registro WHERE datos_registro.id=documento_id AND datos_registro.organizacion_id=versiones_documentos.organizacion_id AND seguridad.tiene_permiso(datos_registro.organizacion_id,datos_registro.modulo,'escribir',datos_registro.propietario_id)));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.versiones_documentos FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.versiones_documentos FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX versiones_documentos_organizacion_fecha_idx ON operacion.versiones_documentos(organizacion_id,fecha_creacion);

