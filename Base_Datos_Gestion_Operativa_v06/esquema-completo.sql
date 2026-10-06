-- v0.6: SOLO instalacion local vacia. Alternativa al ejecutor incremental.
BEGIN;
SET LOCAL lock_timeout='10s';
-- Sistema de gestion operativa v0.6. Identificadores en espanol ASCII.



CREATE SCHEMA operacion;
CREATE SCHEMA seguridad;
REVOKE ALL ON SCHEMA operacion, seguridad FROM PUBLIC;
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname='ejecucion_operativa') THEN CREATE ROLE ejecucion_operativa NOLOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS; END IF;
END $$;
GRANT USAGE ON SCHEMA operacion, seguridad TO ejecucion_operativa;
-- Identidad propia estable; no depende de esquemas administrados por proveedores.
CREATE TABLE seguridad.usuarios (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 correo text NOT NULL UNIQUE CHECK(correo=lower(trim(correo)) AND correo ~ '^[^[:space:]@]+@[^[:space:]@]+[.][^[:space:]@]+$'),
 nombre_completo text NOT NULL CHECK(length(trim(nombre_completo))>0),
 esta_activo boolean NOT NULL DEFAULT true,
 fecha_creacion timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE seguridad.credenciales_locales (
 usuario_id uuid PRIMARY KEY REFERENCES seguridad.usuarios(id),
 hash_contrasena text NOT NULL CHECK(hash_contrasena LIKE '$argon2id$%'),
 requiere_cambio boolean NOT NULL DEFAULT false,
 intentos_fallidos integer NOT NULL DEFAULT 0 CHECK(intentos_fallidos>=0),
 fecha_bloqueo_hasta timestamptz,
 fecha_actualizacion timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE seguridad.sesiones_usuarios (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 usuario_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
 hash_token text NOT NULL UNIQUE CHECK(hash_token ~ '^[0-9a-f]{64}$'),
 canal text NOT NULL CHECK(canal IN ('web','movil')),
 fecha_creacion timestamptz NOT NULL DEFAULT now(),
 fecha_ultima_actividad timestamptz NOT NULL DEFAULT now(),
 fecha_expiracion timestamptz NOT NULL,
 fecha_revocacion timestamptz,
 CHECK(fecha_expiracion>fecha_creacion),
 CHECK(fecha_revocacion IS NULL OR fecha_revocacion>=fecha_creacion)
);
CREATE INDEX sesiones_usuario_expiracion_idx ON seguridad.sesiones_usuarios(usuario_id,fecha_expiracion);
-- Reservada para asociar identidades verificadas en una fase posterior; sin datos precargados.
CREATE TABLE seguridad.identidades_externas (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 usuario_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
 proveedor text NOT NULL CHECK(length(trim(proveedor))>0),
 emisor text NOT NULL CHECK(length(trim(emisor))>0),
 sujeto text NOT NULL CHECK(length(trim(sujeto))>0),
 fecha_vinculacion timestamptz NOT NULL DEFAULT now(),
 UNIQUE(proveedor,emisor,sujeto)
);
CREATE INDEX identidades_usuario_idx ON seguridad.identidades_externas(usuario_id);
DO $$ BEGIN
 IF NOT EXISTS(SELECT 1 FROM pg_roles WHERE rolname='ejecucion_autenticacion') THEN
 CREATE ROLE ejecucion_autenticacion NOLOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS;
 END IF;
END $$;
GRANT USAGE ON SCHEMA seguridad TO ejecucion_autenticacion;
ALTER TABLE seguridad.usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE seguridad.credenciales_locales ENABLE ROW LEVEL SECURITY;
ALTER TABLE seguridad.sesiones_usuarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE seguridad.identidades_externas ENABLE ROW LEVEL SECURITY;
-- Conexion privada exclusiva del componente de autenticacion de la API.
GRANT SELECT ON seguridad.usuarios,seguridad.credenciales_locales TO ejecucion_autenticacion;
GRANT UPDATE(intentos_fallidos,fecha_bloqueo_hasta,hash_contrasena,requiere_cambio,fecha_actualizacion) ON seguridad.credenciales_locales TO ejecucion_autenticacion;
GRANT SELECT,INSERT,UPDATE ON seguridad.sesiones_usuarios TO ejecucion_autenticacion;
CREATE POLICY autenticacion_usuarios_consulta ON seguridad.usuarios FOR SELECT TO ejecucion_autenticacion USING(true);
CREATE POLICY autenticacion_credenciales_consulta ON seguridad.credenciales_locales FOR SELECT TO ejecucion_autenticacion USING(true);
CREATE POLICY autenticacion_intentos_actualizacion ON seguridad.credenciales_locales FOR UPDATE TO ejecucion_autenticacion USING(true) WITH CHECK(true);
CREATE POLICY autenticacion_sesiones_consulta ON seguridad.sesiones_usuarios FOR SELECT TO ejecucion_autenticacion USING(true);
CREATE POLICY autenticacion_sesiones_insercion ON seguridad.sesiones_usuarios FOR INSERT TO ejecucion_autenticacion WITH CHECK(true);
CREATE POLICY autenticacion_sesiones_actualizacion ON seguridad.sesiones_usuarios FOR UPDATE TO ejecucion_autenticacion USING(true) WITH CHECK(true);

CREATE TABLE operacion.organizaciones (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), razon_social text NOT NULL CHECK (length(trim(razon_social))>0),
 ruc text UNIQUE CHECK (ruc ~ '^[0-9]{11}$'), zona_horaria text NOT NULL DEFAULT 'America/Lima',
 fecha_creacion timestamptz NOT NULL DEFAULT now()
);
CREATE FUNCTION seguridad.obtener_usuario_actual() RETURNS uuid LANGUAGE sql STABLE SET search_path = '' AS $$
 SELECT NULLIF(current_setting('operacion.usuario_id',true),'')::uuid
$$;
CREATE FUNCTION seguridad.obtener_organizacion_actual() RETURNS uuid LANGUAGE sql STABLE SET search_path = '' AS $$
 SELECT NULLIF(current_setting('operacion.organizacion_id',true),'')::uuid
$$;
CREATE TABLE seguridad.membresias (
 organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
 usuario_id uuid NOT NULL REFERENCES seguridad.usuarios(id), esta_activo boolean NOT NULL DEFAULT true,
 nombre_visible text NOT NULL CHECK(length(trim(nombre_visible))>0),
 PRIMARY KEY(organizacion_id,usuario_id)
);
CREATE TABLE seguridad.roles (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
 nombre text NOT NULL, UNIQUE(organizacion_id,id), UNIQUE(organizacion_id,nombre)
);
CREATE TABLE seguridad.permisos_roles (
 organizacion_id uuid NOT NULL, rol_id uuid NOT NULL,
 modulo text NOT NULL CHECK(modulo IN ('transversal','M00','M01','M02','M03','M04','M05','M06')),
 accion text NOT NULL CHECK(accion IN ('consultar','escribir','aprobar','contabilizar','publicar','configurar','exportar')),
 alcance text NOT NULL CHECK(alcance IN ('propios','todos')),
 PRIMARY KEY(organizacion_id,rol_id,modulo,accion,alcance),
 FOREIGN KEY(organizacion_id,rol_id) REFERENCES seguridad.roles(organizacion_id,id) ON DELETE CASCADE
);
CREATE TABLE seguridad.roles_membresias (
 organizacion_id uuid NOT NULL, usuario_id uuid NOT NULL, rol_id uuid NOT NULL,
 PRIMARY KEY(organizacion_id,usuario_id,rol_id),
 FOREIGN KEY(organizacion_id,usuario_id) REFERENCES seguridad.membresias(organizacion_id,usuario_id),
 FOREIGN KEY(organizacion_id,rol_id) REFERENCES seguridad.roles(organizacion_id,id)
);
CREATE FUNCTION seguridad.tiene_permiso(p_organizacion_id uuid,p_modulo text,p_accion text,p_propietario_id uuid DEFAULT NULL)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
 SELECT coalesce(p_organizacion_id=seguridad.obtener_organizacion_actual(),false) AND seguridad.obtener_usuario_actual() IS NOT NULL AND EXISTS (
 SELECT 1 FROM seguridad.membresias membresia_actual
 JOIN seguridad.roles_membresias rol_membresia ON (rol_membresia.organizacion_id,rol_membresia.usuario_id)=(membresia_actual.organizacion_id,membresia_actual.usuario_id)
 JOIN seguridad.permisos_roles permiso_rol ON (permiso_rol.organizacion_id,permiso_rol.rol_id)=(rol_membresia.organizacion_id,rol_membresia.rol_id)
 WHERE EXISTS(SELECT 1 FROM seguridad.usuarios usuario WHERE usuario.id=membresia_actual.usuario_id AND usuario.esta_activo) AND membresia_actual.organizacion_id=p_organizacion_id AND membresia_actual.usuario_id=seguridad.obtener_usuario_actual() AND membresia_actual.esta_activo
 AND permiso_rol.modulo=p_modulo AND permiso_rol.accion=p_accion AND (permiso_rol.alcance='todos' OR (p_propietario_id IS NOT NULL AND p_propietario_id=membresia_actual.usuario_id))
 )
$$;
CREATE FUNCTION seguridad.incrementar_version_fila() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF NEW.id <> OLD.id OR NEW.organizacion_id <> OLD.organizacion_id OR NEW.usuario_creacion_id <> OLD.usuario_creacion_id OR NEW.fecha_creacion <> OLD.fecha_creacion THEN
 RAISE EXCEPTION 'Los campos de identidad son inmutables'; END IF;
 NEW.version_fila := OLD.version_fila+1; RETURN NEW;
END $$;
CREATE FUNCTION seguridad.impedir_modificacion_historica() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN RAISE EXCEPTION 'El registro historico no se puede modificar'; END $$;
CREATE TABLE seguridad.eventos_auditoria (
 id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
 usuario_actor_id uuid, nombre_tabla text NOT NULL, registro_id uuid NOT NULL, operacion text NOT NULL,
 fecha_cambio timestamptz NOT NULL DEFAULT now(), solicitud_id text,
 campos_modificados text[] NOT NULL DEFAULT '{}'
);
CREATE FUNCTION seguridad.registrar_cambio_auditoria() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE datos_registro jsonb; datos_anteriores jsonb; campos_cambiados text[];
BEGIN
 datos_registro:=CASE WHEN TG_OP='DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
 datos_anteriores:=CASE WHEN TG_OP='UPDATE' THEN to_jsonb(OLD) ELSE '{}'::jsonb END;
 SELECT coalesce(array_agg(nombre_campo),'{}') INTO campos_cambiados FROM jsonb_object_keys(datos_registro) nombre_campo WHERE datos_registro->nombre_campo IS DISTINCT FROM datos_anteriores->nombre_campo;
 INSERT INTO seguridad.eventos_auditoria(organizacion_id,usuario_actor_id,nombre_tabla,registro_id,operacion,solicitud_id,campos_modificados)
 VALUES((datos_registro->>'organizacion_id')::uuid, seguridad.obtener_usuario_actual(),TG_TABLE_NAME,(datos_registro->>'id')::uuid,TG_OP,current_setting('operacion.solicitud_id',true),campos_cambiados);
 RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE TRIGGER auditoria_inmutable BEFORE UPDATE OR DELETE ON seguridad.eventos_auditoria FOR EACH ROW EXECUTE FUNCTION seguridad.impedir_modificacion_historica();

CREATE TABLE operacion.preferencias_usuarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  usuario_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  tema text NOT NULL DEFAULT 'sistema' CHECK (tema IN ('claro','oscuro','sistema')),
  configuracion_regional text NOT NULL DEFAULT 'es-PE',
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,usuario_id)
);

CREATE TABLE operacion.configuraciones_operativas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  clave_configuracion text NOT NULL,
  valor jsonb NOT NULL,
  version_estructura integer NOT NULL CHECK(version_estructura>0),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,clave_configuracion)
);

CREATE TABLE operacion.notificaciones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  usuario_destinatario_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  asunto text NOT NULL,
  contenido text NOT NULL,
  ruta_destino text,
  fecha_lectura timestamptz,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id)
);




ALTER TABLE operacion.organizaciones ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON operacion.organizaciones TO ejecucion_operativa;
CREATE POLICY consulta_organizacion ON operacion.organizaciones FOR SELECT TO ejecucion_operativa USING(id=seguridad.obtener_organizacion_actual() AND seguridad.tiene_permiso(id,'transversal','consultar',seguridad.obtener_usuario_actual()));
REVOKE ALL ON ALL TABLES IN SCHEMA seguridad FROM ejecucion_operativa;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA seguridad FROM PUBLIC;
GRANT EXECUTE ON FUNCTION seguridad.obtener_usuario_actual(),seguridad.obtener_organizacion_actual(),seguridad.tiene_permiso(uuid,text,text,uuid) TO ejecucion_operativa;


ALTER TABLE operacion.preferencias_usuarios ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.preferencias_usuarios TO ejecucion_operativa;
CREATE POLICY preferencias_usuarios_consulta ON operacion.preferencias_usuarios FOR SELECT TO ejecucion_operativa USING(organizacion_id=seguridad.obtener_organizacion_actual() AND usuario_id=seguridad.obtener_usuario_actual() AND seguridad.tiene_permiso(organizacion_id,'transversal','consultar',usuario_id));
CREATE POLICY preferencias_usuarios_insercion ON operacion.preferencias_usuarios FOR INSERT TO ejecucion_operativa WITH CHECK(organizacion_id=seguridad.obtener_organizacion_actual() AND usuario_id=seguridad.obtener_usuario_actual() AND seguridad.tiene_permiso(organizacion_id,'transversal','consultar',usuario_id) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY preferencias_usuarios_actualizacion ON operacion.preferencias_usuarios FOR UPDATE TO ejecucion_operativa USING(organizacion_id=seguridad.obtener_organizacion_actual() AND usuario_id=seguridad.obtener_usuario_actual() AND seguridad.tiene_permiso(organizacion_id,'transversal','consultar',usuario_id)) WITH CHECK(organizacion_id=seguridad.obtener_organizacion_actual() AND usuario_id=seguridad.obtener_usuario_actual() AND seguridad.tiene_permiso(organizacion_id,'transversal','consultar',usuario_id));
CREATE POLICY preferencias_usuarios_eliminacion ON operacion.preferencias_usuarios FOR DELETE TO ejecucion_operativa USING(organizacion_id=seguridad.obtener_organizacion_actual() AND usuario_id=seguridad.obtener_usuario_actual() AND seguridad.tiene_permiso(organizacion_id,'transversal','consultar',usuario_id));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.preferencias_usuarios FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.preferencias_usuarios FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX preferencias_usuarios_organizacion_fecha_idx ON operacion.preferencias_usuarios(organizacion_id,fecha_creacion);


ALTER TABLE operacion.configuraciones_operativas ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.configuraciones_operativas TO ejecucion_operativa;
CREATE POLICY configuraciones_operativas_consulta ON operacion.configuraciones_operativas FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'transversal','consultar',NULL));
CREATE POLICY configuraciones_operativas_insercion ON operacion.configuraciones_operativas FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'transversal','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY configuraciones_operativas_actualizacion ON operacion.configuraciones_operativas FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'transversal','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'transversal','escribir',NULL));
CREATE POLICY configuraciones_operativas_eliminacion ON operacion.configuraciones_operativas FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'transversal','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.configuraciones_operativas FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.configuraciones_operativas FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX configuraciones_operativas_organizacion_fecha_idx ON operacion.configuraciones_operativas(organizacion_id,fecha_creacion);


ALTER TABLE operacion.notificaciones ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.notificaciones TO ejecucion_operativa;
CREATE POLICY notificaciones_consulta ON operacion.notificaciones FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'transversal','consultar',usuario_destinatario_id));
CREATE POLICY notificaciones_insercion ON operacion.notificaciones FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'transversal','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY notificaciones_actualizacion ON operacion.notificaciones FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'transversal','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'transversal','escribir',NULL));
CREATE POLICY notificaciones_eliminacion ON operacion.notificaciones FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'transversal','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.notificaciones FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.notificaciones FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX notificaciones_organizacion_fecha_idx ON operacion.notificaciones(organizacion_id,fecha_creacion);


REVOKE ALL ON ALL TABLES IN SCHEMA operacion FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA seguridad FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA operacion REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA operacion REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA seguridad REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

ALTER TABLE seguridad.membresias ENABLE ROW LEVEL SECURITY;
ALTER TABLE seguridad.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE seguridad.permisos_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE seguridad.roles_membresias ENABLE ROW LEVEL SECURITY;
ALTER TABLE seguridad.eventos_auditoria ENABLE ROW LEVEL SECURITY;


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


-- Sistema de gestion operativa v0.6. Identificadores en espanol ASCII.



CREATE TABLE operacion.almacenes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  codigo text NOT NULL,
  nombre text NOT NULL,
  direccion text,
  esta_activo boolean NOT NULL DEFAULT true,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,codigo)
);

CREATE TABLE operacion.versiones_planos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  almacen_id uuid NOT NULL, FOREIGN KEY (organizacion_id,almacen_id) REFERENCES operacion.almacenes(organizacion_id,id),
  numero_revision integer NOT NULL CHECK(numero_revision>0),
  estado text NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','publicado','archivado')),
  observaciones text,
  informe_validacion jsonb,
  fecha_publicacion timestamptz,
  usuario_publicacion_id uuid REFERENCES seguridad.usuarios(id),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,almacen_id,numero_revision), UNIQUE(organizacion_id,id,almacen_id), CHECK ((estado='publicado') = (fecha_publicacion IS NOT NULL AND usuario_publicacion_id IS NOT NULL) OR estado='archivado')
);

CREATE UNIQUE INDEX un_plano_publicado ON operacion.versiones_planos(organizacion_id,almacen_id) WHERE estado='publicado';

CREATE TABLE operacion.niveles_edificio (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  almacen_id uuid NOT NULL, FOREIGN KEY (organizacion_id,almacen_id) REFERENCES operacion.almacenes(organizacion_id,id),
  codigo text NOT NULL,
  nombre text NOT NULL,
  esta_activo boolean NOT NULL DEFAULT true,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,almacen_id,codigo), UNIQUE(organizacion_id,id,almacen_id)
);

CREATE TABLE operacion.niveles_planos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  version_plano_id uuid NOT NULL, FOREIGN KEY (organizacion_id,version_plano_id) REFERENCES operacion.versiones_planos(organizacion_id,id),
  nivel_edificio_id uuid NOT NULL, FOREIGN KEY (organizacion_id,nivel_edificio_id) REFERENCES operacion.niveles_edificio(organizacion_id,id),
  elevacion_m numeric(12,3) NOT NULL,
  altura_libre_m numeric(12,3) NOT NULL CHECK(altura_libre_m>0),
  contorno jsonb NOT NULL CHECK(jsonb_typeof(contorno)='array' AND jsonb_array_length(contorno)>=3),
  carga_maxima_kg numeric(16,3) CHECK(carga_maxima_kg>0),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,version_plano_id,nivel_edificio_id)
);

CREATE TABLE operacion.zonas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  almacen_id uuid NOT NULL, FOREIGN KEY (organizacion_id,almacen_id) REFERENCES operacion.almacenes(organizacion_id,id),
  codigo text NOT NULL,
  nombre text NOT NULL,
  finalidad text NOT NULL CHECK (finalidad IN ('recepcion','almacenamiento','inspeccion','inmovilizacion','preparacion','despacho','circulacion','personalizado')),
  esta_activo boolean NOT NULL DEFAULT true,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,almacen_id,codigo), UNIQUE(organizacion_id,id,almacen_id)
);

CREATE TABLE operacion.estanterias (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  almacen_id uuid NOT NULL, FOREIGN KEY (organizacion_id,almacen_id) REFERENCES operacion.almacenes(organizacion_id,id),
  codigo text NOT NULL,
  nombre text NOT NULL,
  esta_activo boolean NOT NULL DEFAULT true,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,almacen_id,codigo), UNIQUE(organizacion_id,id,almacen_id)
);

CREATE TABLE operacion.ubicaciones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  almacen_id uuid NOT NULL, FOREIGN KEY (organizacion_id,almacen_id) REFERENCES operacion.almacenes(organizacion_id,id),
  zona_id uuid NOT NULL, FOREIGN KEY (organizacion_id,zona_id) REFERENCES operacion.zonas(organizacion_id,id),
  estanteria_id uuid, FOREIGN KEY (organizacion_id,estanteria_id) REFERENCES operacion.estanterias(organizacion_id,id),
  codigo text NOT NULL,
  nivel_estanteria integer CHECK(nivel_estanteria>=0),
  peso_maximo_kg numeric(16,3) CHECK(peso_maximo_kg>0),
  volumen_maximo_m3 numeric(16,6) CHECK(volumen_maximo_m3>0),
  esta_activo boolean NOT NULL DEFAULT true,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,almacen_id,codigo), FOREIGN KEY(organizacion_id,zona_id,almacen_id) REFERENCES operacion.zonas(organizacion_id,id,almacen_id), FOREIGN KEY(organizacion_id,estanteria_id,almacen_id) REFERENCES operacion.estanterias(organizacion_id,id,almacen_id)
);

CREATE TABLE operacion.elementos_planos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  version_plano_id uuid NOT NULL, FOREIGN KEY (organizacion_id,version_plano_id) REFERENCES operacion.versiones_planos(organizacion_id,id),
  nivel_edificio_id uuid NOT NULL, FOREIGN KEY (organizacion_id,nivel_edificio_id) REFERENCES operacion.niveles_edificio(organizacion_id,id),
  tipo text NOT NULL CHECK (tipo IN ('zona','ubicacion','estanteria','muro','puerta','columna','escalera','vacio','anotacion')),
  zona_id uuid, FOREIGN KEY (organizacion_id,zona_id) REFERENCES operacion.zonas(organizacion_id,id),
  ubicacion_id uuid, FOREIGN KEY (organizacion_id,ubicacion_id) REFERENCES operacion.ubicaciones(organizacion_id,id),
  estanteria_id uuid, FOREIGN KEY (organizacion_id,estanteria_id) REFERENCES operacion.estanterias(organizacion_id,id),
  etiqueta text,
  poligono jsonb NOT NULL CHECK(jsonb_typeof(poligono)='array' AND jsonb_array_length(poligono)>=3),
  cota_z_m numeric(12,3) NOT NULL DEFAULT 0,
  altura_m numeric(12,3) CHECK(altura_m>0),
  rotacion_grados numeric(7,3) NOT NULL DEFAULT 0 CHECK(rotacion_grados>=0 AND rotacion_grados<360),
  apariencia jsonb NOT NULL DEFAULT '{}'::jsonb,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  FOREIGN KEY(organizacion_id,version_plano_id,nivel_edificio_id) REFERENCES operacion.niveles_planos(organizacion_id,version_plano_id,nivel_edificio_id), CHECK((tipo='zona' AND zona_id IS NOT NULL AND ubicacion_id IS NULL AND estanteria_id IS NULL) OR (tipo='ubicacion' AND ubicacion_id IS NOT NULL AND zona_id IS NULL AND estanteria_id IS NULL) OR (tipo='estanteria' AND estanteria_id IS NOT NULL AND ubicacion_id IS NULL AND zona_id IS NULL) OR (tipo NOT IN ('zona','ubicacion','estanteria') AND zona_id IS NULL AND ubicacion_id IS NULL AND estanteria_id IS NULL))
);

CREATE UNIQUE INDEX elemento_unico_zona ON operacion.elementos_planos(organizacion_id,version_plano_id,zona_id) WHERE zona_id IS NOT NULL;

CREATE UNIQUE INDEX elemento_unico_ubicacion ON operacion.elementos_planos(organizacion_id,version_plano_id,ubicacion_id) WHERE ubicacion_id IS NOT NULL;

CREATE UNIQUE INDEX elemento_unico_estanteria ON operacion.elementos_planos(organizacion_id,version_plano_id,estanteria_id) WHERE estanteria_id IS NOT NULL;

CREATE TABLE operacion.reglas_zonas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  zona_id uuid NOT NULL, FOREIGN KEY (organizacion_id,zona_id) REFERENCES operacion.zonas(organizacion_id,id),
  clave_regla text NOT NULL,
  valor jsonb NOT NULL,
  version_estructura integer NOT NULL CHECK(version_estructura>0),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,zona_id,clave_regla)
);

CREATE TABLE operacion.categorias_productos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  nombre text NOT NULL,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,nombre)
);

CREATE TABLE operacion.unidades_medida (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  codigo text NOT NULL,
  nombre text NOT NULL,
  decimales_permitidos integer NOT NULL CHECK(decimales_permitidos BETWEEN 0 AND 6),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,codigo)
);

CREATE TABLE operacion.propietarios_mercancia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  nombre text NOT NULL,
  tipo_documento text,
  numero_documento text,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,tipo_documento,numero_documento)
);

CREATE TABLE operacion.productos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  codigo_producto text NOT NULL,
  nombre text NOT NULL,
  categoria_id uuid, FOREIGN KEY (organizacion_id,categoria_id) REFERENCES operacion.categorias_productos(organizacion_id,id),
  unidad_medida_id uuid NOT NULL, FOREIGN KEY (organizacion_id,unidad_medida_id) REFERENCES operacion.unidades_medida(organizacion_id,id),
  peso_unitario_kg numeric(16,6) CHECK(peso_unitario_kg>0),
  volumen_unitario_m3 numeric(16,6) CHECK(volumen_unitario_m3>0),
  requiere_lote boolean NOT NULL DEFAULT false,
  requiere_serie boolean NOT NULL DEFAULT false,
  esta_activo boolean NOT NULL DEFAULT true,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,codigo_producto)
);

CREATE TABLE operacion.partidas_mercancia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  producto_id uuid NOT NULL, FOREIGN KEY (organizacion_id,producto_id) REFERENCES operacion.productos(organizacion_id,id),
  propietario_id uuid, FOREIGN KEY (organizacion_id,propietario_id) REFERENCES operacion.propietarios_mercancia(organizacion_id,id),
  numero_lote text,
  numero_serie text,
  fecha_vencimiento date,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE NULLS NOT DISTINCT(organizacion_id,producto_id,propietario_id,numero_lote,numero_serie)
);

CREATE TABLE operacion.movimientos_inventario (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  tipo text NOT NULL CHECK (tipo IN ('ingreso','salida','traslado','ajuste')),
  fecha_operacion timestamptz NOT NULL DEFAULT now(),
  clave_idempotencia uuid NOT NULL,
  motivo text NOT NULL,
  referencia text,
  documento_id uuid, FOREIGN KEY (organizacion_id,documento_id) REFERENCES operacion.documentos(organizacion_id,id),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,clave_idempotencia)
);

CREATE TABLE operacion.asientos_inventario (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  movimiento_id uuid NOT NULL, FOREIGN KEY (organizacion_id,movimiento_id) REFERENCES operacion.movimientos_inventario(organizacion_id,id),
  partida_mercancia_id uuid NOT NULL, FOREIGN KEY (organizacion_id,partida_mercancia_id) REFERENCES operacion.partidas_mercancia(organizacion_id,id),
  ubicacion_id uuid NOT NULL, FOREIGN KEY (organizacion_id,ubicacion_id) REFERENCES operacion.ubicaciones(organizacion_id,id),
  cantidad numeric(20,6) NOT NULL CHECK(cantidad<>0),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id)
);

CREATE TABLE operacion.bloqueos_inventario (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  partida_mercancia_id uuid NOT NULL, FOREIGN KEY (organizacion_id,partida_mercancia_id) REFERENCES operacion.partidas_mercancia(organizacion_id,id),
  ubicacion_id uuid NOT NULL, FOREIGN KEY (organizacion_id,ubicacion_id) REFERENCES operacion.ubicaciones(organizacion_id,id),
  cantidad numeric(20,6) NOT NULL CHECK(cantidad>0),
  motivo text NOT NULL,
  fecha_liberacion timestamptz,
  usuario_liberacion_id uuid REFERENCES seguridad.usuarios(id),
  motivo_liberacion text,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  CHECK((fecha_liberacion IS NULL AND usuario_liberacion_id IS NULL) OR (fecha_liberacion IS NOT NULL AND usuario_liberacion_id IS NOT NULL AND length(trim(motivo_liberacion))>0))
);

CREATE INDEX consulta_saldos_inventario ON operacion.asientos_inventario(organizacion_id,ubicacion_id,partida_mercancia_id) INCLUDE(cantidad);
CREATE INDEX consulta_bloqueos_vigentes ON operacion.bloqueos_inventario(organizacion_id,ubicacion_id,partida_mercancia_id) WHERE fecha_liberacion IS NULL;
CREATE VIEW operacion.saldos_inventario WITH(security_invoker=true) AS
 SELECT organizacion_id,ubicacion_id,partida_mercancia_id,sum(cantidad) AS cantidad
 FROM operacion.asientos_inventario GROUP BY organizacion_id,ubicacion_id,partida_mercancia_id;
CREATE VIEW operacion.disponibilidad_inventario WITH(security_invoker=true) AS
 SELECT saldo_ubicacion.*,coalesce(bloqueo_actual.cantidad_retenida,0) AS cantidad_bloqueada,saldo_ubicacion.cantidad-coalesce(bloqueo_actual.cantidad_retenida,0) AS cantidad_disponible
 FROM operacion.saldos_inventario saldo_ubicacion LEFT JOIN (
 SELECT organizacion_id,ubicacion_id,partida_mercancia_id,sum(cantidad) cantidad_retenida FROM operacion.bloqueos_inventario WHERE fecha_liberacion IS NULL
 GROUP BY organizacion_id,ubicacion_id,partida_mercancia_id) bloqueo_actual USING(organizacion_id,ubicacion_id,partida_mercancia_id);
CREATE FUNCTION seguridad.proteger_geometria_publicada() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE version_plano uuid; organizacion_actual uuid; estado_plano text;
BEGIN
 version_plano:=CASE WHEN TG_OP='DELETE' THEN OLD.version_plano_id ELSE NEW.version_plano_id END;
 organizacion_actual:=CASE WHEN TG_OP='DELETE' THEN OLD.organizacion_id ELSE NEW.organizacion_id END;
 SELECT estado INTO estado_plano FROM operacion.versiones_planos WHERE organizacion_id=organizacion_actual AND id=version_plano FOR SHARE;
 IF estado_plano IS DISTINCT FROM 'borrador' THEN RAISE EXCEPTION 'Solo se puede editar geometria en borrador'; END IF;
 IF TG_OP='UPDATE' AND NEW.version_plano_id<>OLD.version_plano_id THEN RAISE EXCEPTION 'No se puede cambiar la version'; END IF;
 RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;
CREATE TRIGGER proteger_geometria_nivel BEFORE INSERT OR UPDATE OR DELETE ON operacion.niveles_planos FOR EACH ROW EXECUTE FUNCTION seguridad.proteger_geometria_publicada();
CREATE TRIGGER proteger_geometria_elemento BEFORE INSERT OR UPDATE OR DELETE ON operacion.elementos_planos FOR EACH ROW EXECUTE FUNCTION seguridad.proteger_geometria_publicada();

ALTER TABLE operacion.almacenes ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.almacenes TO ejecucion_operativa;
CREATE POLICY almacenes_consulta ON operacion.almacenes FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','consultar',NULL));
CREATE POLICY almacenes_insercion ON operacion.almacenes FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY almacenes_actualizacion ON operacion.almacenes FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL));
CREATE POLICY almacenes_eliminacion ON operacion.almacenes FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.almacenes FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.almacenes FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX almacenes_organizacion_fecha_idx ON operacion.almacenes(organizacion_id,fecha_creacion);


ALTER TABLE operacion.versiones_planos ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.versiones_planos TO ejecucion_operativa;
CREATE POLICY versiones_planos_consulta ON operacion.versiones_planos FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','consultar',NULL));
CREATE POLICY versiones_planos_insercion ON operacion.versiones_planos FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY versiones_planos_actualizacion ON operacion.versiones_planos FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL));
CREATE POLICY versiones_planos_eliminacion ON operacion.versiones_planos FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.versiones_planos FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.versiones_planos FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX versiones_planos_organizacion_fecha_idx ON operacion.versiones_planos(organizacion_id,fecha_creacion);


ALTER TABLE operacion.niveles_edificio ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.niveles_edificio TO ejecucion_operativa;
CREATE POLICY niveles_edificio_consulta ON operacion.niveles_edificio FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','consultar',NULL));
CREATE POLICY niveles_edificio_insercion ON operacion.niveles_edificio FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY niveles_edificio_actualizacion ON operacion.niveles_edificio FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL));
CREATE POLICY niveles_edificio_eliminacion ON operacion.niveles_edificio FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.niveles_edificio FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.niveles_edificio FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX niveles_edificio_organizacion_fecha_idx ON operacion.niveles_edificio(organizacion_id,fecha_creacion);


ALTER TABLE operacion.niveles_planos ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.niveles_planos TO ejecucion_operativa;
CREATE POLICY niveles_planos_consulta ON operacion.niveles_planos FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','consultar',NULL));
CREATE POLICY niveles_planos_insercion ON operacion.niveles_planos FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY niveles_planos_actualizacion ON operacion.niveles_planos FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL));
CREATE POLICY niveles_planos_eliminacion ON operacion.niveles_planos FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.niveles_planos FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.niveles_planos FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX niveles_planos_organizacion_fecha_idx ON operacion.niveles_planos(organizacion_id,fecha_creacion);


ALTER TABLE operacion.zonas ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.zonas TO ejecucion_operativa;
CREATE POLICY zonas_consulta ON operacion.zonas FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','consultar',NULL));
CREATE POLICY zonas_insercion ON operacion.zonas FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY zonas_actualizacion ON operacion.zonas FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL));
CREATE POLICY zonas_eliminacion ON operacion.zonas FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.zonas FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.zonas FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX zonas_organizacion_fecha_idx ON operacion.zonas(organizacion_id,fecha_creacion);


ALTER TABLE operacion.estanterias ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.estanterias TO ejecucion_operativa;
CREATE POLICY estanterias_consulta ON operacion.estanterias FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','consultar',NULL));
CREATE POLICY estanterias_insercion ON operacion.estanterias FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY estanterias_actualizacion ON operacion.estanterias FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL));
CREATE POLICY estanterias_eliminacion ON operacion.estanterias FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.estanterias FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.estanterias FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX estanterias_organizacion_fecha_idx ON operacion.estanterias(organizacion_id,fecha_creacion);


ALTER TABLE operacion.ubicaciones ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.ubicaciones TO ejecucion_operativa;
CREATE POLICY ubicaciones_consulta ON operacion.ubicaciones FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','consultar',NULL));
CREATE POLICY ubicaciones_insercion ON operacion.ubicaciones FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY ubicaciones_actualizacion ON operacion.ubicaciones FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL));
CREATE POLICY ubicaciones_eliminacion ON operacion.ubicaciones FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.ubicaciones FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.ubicaciones FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX ubicaciones_organizacion_fecha_idx ON operacion.ubicaciones(organizacion_id,fecha_creacion);


ALTER TABLE operacion.elementos_planos ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.elementos_planos TO ejecucion_operativa;
CREATE POLICY elementos_planos_consulta ON operacion.elementos_planos FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','consultar',NULL));
CREATE POLICY elementos_planos_insercion ON operacion.elementos_planos FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY elementos_planos_actualizacion ON operacion.elementos_planos FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL));
CREATE POLICY elementos_planos_eliminacion ON operacion.elementos_planos FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.elementos_planos FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.elementos_planos FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX elementos_planos_organizacion_fecha_idx ON operacion.elementos_planos(organizacion_id,fecha_creacion);


ALTER TABLE operacion.reglas_zonas ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.reglas_zonas TO ejecucion_operativa;
CREATE POLICY reglas_zonas_consulta ON operacion.reglas_zonas FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','consultar',NULL));
CREATE POLICY reglas_zonas_insercion ON operacion.reglas_zonas FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY reglas_zonas_actualizacion ON operacion.reglas_zonas FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL));
CREATE POLICY reglas_zonas_eliminacion ON operacion.reglas_zonas FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','configurar',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.reglas_zonas FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.reglas_zonas FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX reglas_zonas_organizacion_fecha_idx ON operacion.reglas_zonas(organizacion_id,fecha_creacion);


ALTER TABLE operacion.categorias_productos ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.categorias_productos TO ejecucion_operativa;
CREATE POLICY categorias_productos_consulta ON operacion.categorias_productos FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','consultar',NULL));
CREATE POLICY categorias_productos_insercion ON operacion.categorias_productos FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY categorias_productos_actualizacion ON operacion.categorias_productos FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL));
CREATE POLICY categorias_productos_eliminacion ON operacion.categorias_productos FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.categorias_productos FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.categorias_productos FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX categorias_productos_organizacion_fecha_idx ON operacion.categorias_productos(organizacion_id,fecha_creacion);


ALTER TABLE operacion.unidades_medida ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.unidades_medida TO ejecucion_operativa;
CREATE POLICY unidades_medida_consulta ON operacion.unidades_medida FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','consultar',NULL));
CREATE POLICY unidades_medida_insercion ON operacion.unidades_medida FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY unidades_medida_actualizacion ON operacion.unidades_medida FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL));
CREATE POLICY unidades_medida_eliminacion ON operacion.unidades_medida FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.unidades_medida FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.unidades_medida FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX unidades_medida_organizacion_fecha_idx ON operacion.unidades_medida(organizacion_id,fecha_creacion);


ALTER TABLE operacion.propietarios_mercancia ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.propietarios_mercancia TO ejecucion_operativa;
CREATE POLICY propietarios_mercancia_consulta ON operacion.propietarios_mercancia FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','consultar',NULL));
CREATE POLICY propietarios_mercancia_insercion ON operacion.propietarios_mercancia FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY propietarios_mercancia_actualizacion ON operacion.propietarios_mercancia FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL));
CREATE POLICY propietarios_mercancia_eliminacion ON operacion.propietarios_mercancia FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.propietarios_mercancia FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.propietarios_mercancia FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX propietarios_mercancia_organizacion_fecha_idx ON operacion.propietarios_mercancia(organizacion_id,fecha_creacion);


ALTER TABLE operacion.productos ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.productos TO ejecucion_operativa;
CREATE POLICY productos_consulta ON operacion.productos FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','consultar',NULL));
CREATE POLICY productos_insercion ON operacion.productos FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY productos_actualizacion ON operacion.productos FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL));
CREATE POLICY productos_eliminacion ON operacion.productos FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.productos FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.productos FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX productos_organizacion_fecha_idx ON operacion.productos(organizacion_id,fecha_creacion);


ALTER TABLE operacion.partidas_mercancia ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.partidas_mercancia TO ejecucion_operativa;
CREATE POLICY partidas_mercancia_consulta ON operacion.partidas_mercancia FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','consultar',NULL));
CREATE POLICY partidas_mercancia_insercion ON operacion.partidas_mercancia FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY partidas_mercancia_actualizacion ON operacion.partidas_mercancia FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL));
CREATE POLICY partidas_mercancia_eliminacion ON operacion.partidas_mercancia FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.partidas_mercancia FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.partidas_mercancia FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX partidas_mercancia_organizacion_fecha_idx ON operacion.partidas_mercancia(organizacion_id,fecha_creacion);


ALTER TABLE operacion.movimientos_inventario ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON operacion.movimientos_inventario TO ejecucion_operativa;
CREATE POLICY movimientos_inventario_consulta ON operacion.movimientos_inventario FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','consultar',NULL));
CREATE POLICY movimientos_inventario_insercion ON operacion.movimientos_inventario FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE TRIGGER historial_inmutable BEFORE UPDATE OR DELETE ON operacion.movimientos_inventario FOR EACH ROW EXECUTE FUNCTION seguridad.impedir_modificacion_historica();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.movimientos_inventario FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX movimientos_inventario_organizacion_fecha_idx ON operacion.movimientos_inventario(organizacion_id,fecha_creacion);


ALTER TABLE operacion.asientos_inventario ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON operacion.asientos_inventario TO ejecucion_operativa;
CREATE POLICY asientos_inventario_consulta ON operacion.asientos_inventario FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','consultar',NULL));
CREATE POLICY asientos_inventario_insercion ON operacion.asientos_inventario FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE TRIGGER historial_inmutable BEFORE UPDATE OR DELETE ON operacion.asientos_inventario FOR EACH ROW EXECUTE FUNCTION seguridad.impedir_modificacion_historica();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.asientos_inventario FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX asientos_inventario_organizacion_fecha_idx ON operacion.asientos_inventario(organizacion_id,fecha_creacion);


ALTER TABLE operacion.bloqueos_inventario ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.bloqueos_inventario TO ejecucion_operativa;
CREATE POLICY bloqueos_inventario_consulta ON operacion.bloqueos_inventario FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','consultar',NULL));
CREATE POLICY bloqueos_inventario_insercion ON operacion.bloqueos_inventario FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY bloqueos_inventario_actualizacion ON operacion.bloqueos_inventario FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL));
CREATE POLICY bloqueos_inventario_eliminacion ON operacion.bloqueos_inventario FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M03','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.bloqueos_inventario FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.bloqueos_inventario FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX bloqueos_inventario_organizacion_fecha_idx ON operacion.bloqueos_inventario(organizacion_id,fecha_creacion);


GRANT SELECT ON operacion.saldos_inventario,operacion.disponibilidad_inventario TO ejecucion_operativa;
REVOKE INSERT,UPDATE,DELETE ON operacion.movimientos_inventario,operacion.asientos_inventario,operacion.bloqueos_inventario FROM ejecucion_operativa;



CREATE FUNCTION operacion.registrar_movimiento_inventario(p_organizacion_id uuid,p_tipo_movimiento text,p_partida_mercancia_id uuid,p_cantidad numeric,p_ubicacion_origen_id uuid,p_ubicacion_destino_id uuid,p_motivo text,p_clave_idempotencia uuid,p_documento_id uuid DEFAULT NULL)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE registro_movimiento uuid; saldo_actual numeric; cantidad_retenida numeric; ubicacion_actual uuid; almacen_ubicacion uuid; movimiento_existente operacion.movimientos_inventario; asiento_existente operacion.asientos_inventario; asientos_esperados integer; numero_serie_mercancia text; producto_mercancia uuid; decimales_unidad integer;
BEGIN
 IF NOT seguridad.tiene_permiso(p_organizacion_id,'M03','contabilizar',NULL) THEN RAISE EXCEPTION 'Acceso denegado' USING ERRCODE='42501'; END IF;
 IF p_cantidad IS NULL OR p_cantidad<=0 OR p_cantidad<>round(p_cantidad,6) OR p_clave_idempotencia IS NULL OR p_motivo IS NULL OR length(trim(p_motivo))=0 OR p_tipo_movimiento NOT IN ('ingreso','salida','traslado','ajuste') THEN RAISE EXCEPTION 'Solicitud de movimiento no valida'; END IF;
 IF NOT ((p_tipo_movimiento='ingreso' AND p_ubicacion_origen_id IS NULL AND p_ubicacion_destino_id IS NOT NULL) OR (p_tipo_movimiento='salida' AND p_ubicacion_origen_id IS NOT NULL AND p_ubicacion_destino_id IS NULL) OR (p_tipo_movimiento='traslado' AND p_ubicacion_origen_id IS NOT NULL AND p_ubicacion_destino_id IS NOT NULL AND p_ubicacion_origen_id<>p_ubicacion_destino_id) OR (p_tipo_movimiento='ajuste' AND (p_ubicacion_origen_id IS NULL)<>(p_ubicacion_destino_id IS NULL))) THEN RAISE EXCEPTION 'Ubicaciones no validas'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_organizacion_id::text,0));
 SELECT * INTO movimiento_existente FROM operacion.movimientos_inventario WHERE organizacion_id=p_organizacion_id AND clave_idempotencia=p_clave_idempotencia;
 IF FOUND THEN
  IF movimiento_existente.tipo<>p_tipo_movimiento OR movimiento_existente.motivo<>p_motivo OR movimiento_existente.documento_id IS DISTINCT FROM p_documento_id THEN RAISE EXCEPTION 'Conflicto de idempotencia'; END IF;
  asientos_esperados:=CASE WHEN p_tipo_movimiento='traslado' THEN 2 ELSE 1 END;
  IF (SELECT count(*) FROM operacion.asientos_inventario WHERE organizacion_id=p_organizacion_id AND movimiento_id=movimiento_existente.id)<>asientos_esperados THEN RAISE EXCEPTION 'Conflicto de idempotencia'; END IF;
  FOR asiento_existente IN SELECT * FROM operacion.asientos_inventario WHERE organizacion_id=p_organizacion_id AND movimiento_id=movimiento_existente.id LOOP
   IF asiento_existente.partida_mercancia_id<>p_partida_mercancia_id OR NOT coalesce(((asiento_existente.ubicacion_id=p_ubicacion_origen_id AND asiento_existente.cantidad=-p_cantidad) OR (asiento_existente.ubicacion_id=p_ubicacion_destino_id AND asiento_existente.cantidad=p_cantidad)),false) THEN RAISE EXCEPTION 'Conflicto de idempotencia'; END IF;
  END LOOP;
  RETURN movimiento_existente.id;
 END IF;
 SELECT partida_actual.numero_serie,partida_actual.producto_id,unidad_actual.decimales_permitidos INTO numero_serie_mercancia,producto_mercancia,decimales_unidad FROM operacion.partidas_mercancia partida_actual JOIN operacion.productos producto_actual ON(producto_actual.organizacion_id,producto_actual.id)=(partida_actual.organizacion_id,partida_actual.producto_id) JOIN operacion.unidades_medida unidad_actual ON(unidad_actual.organizacion_id,unidad_actual.id)=(producto_actual.organizacion_id,producto_actual.unidad_medida_id) WHERE partida_actual.organizacion_id=p_organizacion_id AND partida_actual.id=p_partida_mercancia_id AND producto_actual.esta_activo AND (NOT producto_actual.requiere_lote OR partida_actual.numero_lote IS NOT NULL) AND (NOT producto_actual.requiere_serie OR partida_actual.numero_serie IS NOT NULL);
 IF NOT FOUND OR p_cantidad<>round(p_cantidad,decimales_unidad) THEN RAISE EXCEPTION 'Partida o precision de unidad no valida'; END IF;
 IF numero_serie_mercancia IS NOT NULL AND p_cantidad<>1 THEN RAISE EXCEPTION 'La cantidad de una serie debe ser uno'; END IF;
 IF numero_serie_mercancia IS NOT NULL AND p_ubicacion_origen_id IS NULL AND (SELECT coalesce(sum(cantidad),0) FROM operacion.asientos_inventario WHERE organizacion_id=p_organizacion_id AND partida_mercancia_id=p_partida_mercancia_id)>0 THEN RAISE EXCEPTION 'La serie ya tiene existencias'; END IF;
 FOREACH ubicacion_actual IN ARRAY ARRAY[p_ubicacion_origen_id,p_ubicacion_destino_id] LOOP
  IF ubicacion_actual IS NOT NULL THEN
   SELECT ubicacion_registro.almacen_id INTO almacen_ubicacion FROM operacion.ubicaciones ubicacion_registro JOIN operacion.zonas zona_registro ON (zona_registro.organizacion_id,zona_registro.id)=(ubicacion_registro.organizacion_id,ubicacion_registro.zona_id) JOIN operacion.almacenes almacen_registro ON (almacen_registro.organizacion_id,almacen_registro.id)=(ubicacion_registro.organizacion_id,ubicacion_registro.almacen_id) WHERE ubicacion_registro.organizacion_id=p_organizacion_id AND ubicacion_registro.id=ubicacion_actual AND ubicacion_registro.esta_activo AND zona_registro.esta_activo AND almacen_registro.esta_activo;
   IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM operacion.elementos_planos elemento_plano JOIN operacion.versiones_planos version_plano ON(version_plano.organizacion_id,version_plano.id)=(elemento_plano.organizacion_id,elemento_plano.version_plano_id) WHERE elemento_plano.organizacion_id=p_organizacion_id AND elemento_plano.ubicacion_id=ubicacion_actual AND version_plano.almacen_id=almacen_ubicacion AND version_plano.estado='publicado') THEN RAISE EXCEPTION 'La ubicacion debe estar activa y en un plano publicado'; END IF;
  END IF;
 END LOOP;
 IF p_ubicacion_origen_id IS NOT NULL THEN
 SELECT coalesce(sum(cantidad),0) INTO saldo_actual FROM operacion.asientos_inventario WHERE organizacion_id=p_organizacion_id AND ubicacion_id=p_ubicacion_origen_id AND partida_mercancia_id=p_partida_mercancia_id;
 SELECT coalesce(sum(cantidad),0) INTO cantidad_retenida FROM operacion.bloqueos_inventario WHERE organizacion_id=p_organizacion_id AND ubicacion_id=p_ubicacion_origen_id AND partida_mercancia_id=p_partida_mercancia_id AND fecha_liberacion IS NULL;
 IF saldo_actual-cantidad_retenida<p_cantidad THEN RAISE EXCEPTION 'Existencias disponibles insuficientes'; END IF;
 END IF;
 INSERT INTO operacion.movimientos_inventario(organizacion_id,tipo,motivo,clave_idempotencia,documento_id,usuario_creacion_id) VALUES(p_organizacion_id,p_tipo_movimiento,p_motivo,p_clave_idempotencia,p_documento_id,seguridad.obtener_usuario_actual()) RETURNING id INTO registro_movimiento;
 IF p_ubicacion_origen_id IS NOT NULL THEN INSERT INTO operacion.asientos_inventario(organizacion_id,movimiento_id,partida_mercancia_id,ubicacion_id,cantidad,usuario_creacion_id) VALUES(p_organizacion_id,registro_movimiento,p_partida_mercancia_id,p_ubicacion_origen_id,-p_cantidad,seguridad.obtener_usuario_actual()); END IF;
 IF p_ubicacion_destino_id IS NOT NULL THEN INSERT INTO operacion.asientos_inventario(organizacion_id,movimiento_id,partida_mercancia_id,ubicacion_id,cantidad,usuario_creacion_id) VALUES(p_organizacion_id,registro_movimiento,p_partida_mercancia_id,p_ubicacion_destino_id,p_cantidad,seguridad.obtener_usuario_actual()); END IF;
 RETURN registro_movimiento;
END $$;
REVOKE ALL ON FUNCTION operacion.registrar_movimiento_inventario(uuid,text,uuid,numeric,uuid,uuid,text,uuid,uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION operacion.registrar_movimiento_inventario(uuid,text,uuid,numeric,uuid,uuid,text,uuid,uuid) TO ejecucion_operativa;
CREATE FUNCTION operacion.registrar_bloqueo_inventario(p_organizacion_id uuid,p_partida_mercancia_id uuid,p_ubicacion_id uuid,p_cantidad numeric,p_motivo text)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE bloqueo_actual uuid; saldo_actual numeric; cantidad_retenida numeric;
BEGIN
 IF NOT (seguridad.tiene_permiso(p_organizacion_id,'M03','contabilizar',NULL) OR seguridad.tiene_permiso(p_organizacion_id,'M05','escribir',NULL)) THEN RAISE EXCEPTION 'Acceso denegado' USING ERRCODE='42501'; END IF;
 IF p_cantidad IS NULL OR p_cantidad<=0 OR p_cantidad<>round(p_cantidad,6) OR p_motivo IS NULL OR length(trim(p_motivo))=0 THEN RAISE EXCEPTION 'Bloqueo no valido'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_organizacion_id::text,0));
 SELECT coalesce(sum(cantidad),0) INTO saldo_actual FROM operacion.asientos_inventario WHERE organizacion_id=p_organizacion_id AND ubicacion_id=p_ubicacion_id AND partida_mercancia_id=p_partida_mercancia_id;
 SELECT coalesce(sum(cantidad),0) INTO cantidad_retenida FROM operacion.bloqueos_inventario WHERE organizacion_id=p_organizacion_id AND ubicacion_id=p_ubicacion_id AND partida_mercancia_id=p_partida_mercancia_id AND fecha_liberacion IS NULL;
 IF saldo_actual-cantidad_retenida<p_cantidad THEN RAISE EXCEPTION 'Existencias disponibles insuficientes'; END IF;
 INSERT INTO operacion.bloqueos_inventario(organizacion_id,partida_mercancia_id,ubicacion_id,cantidad,motivo,usuario_creacion_id) VALUES(p_organizacion_id,p_partida_mercancia_id,p_ubicacion_id,p_cantidad,p_motivo,seguridad.obtener_usuario_actual()) RETURNING id INTO bloqueo_actual;
 RETURN bloqueo_actual;
END $$;
CREATE FUNCTION operacion.liberar_bloqueo_inventario(p_organizacion_id uuid,p_bloqueo_id uuid,p_motivo text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF NOT (seguridad.tiene_permiso(p_organizacion_id,'M03','contabilizar',NULL) OR seguridad.tiene_permiso(p_organizacion_id,'M05','escribir',NULL)) THEN RAISE EXCEPTION 'Acceso denegado' USING ERRCODE='42501'; END IF;
 IF p_motivo IS NULL OR length(trim(p_motivo))=0 THEN RAISE EXCEPTION 'Se requiere un motivo'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(p_organizacion_id::text,0));
 UPDATE operacion.bloqueos_inventario SET fecha_liberacion=now(),usuario_liberacion_id=seguridad.obtener_usuario_actual(),motivo_liberacion=p_motivo WHERE organizacion_id=p_organizacion_id AND id=p_bloqueo_id AND fecha_liberacion IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'No existe un bloqueo vigente'; END IF;
END $$;
REVOKE ALL ON FUNCTION operacion.registrar_bloqueo_inventario(uuid,uuid,uuid,numeric,text),operacion.liberar_bloqueo_inventario(uuid,uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION operacion.registrar_bloqueo_inventario(uuid,uuid,uuid,numeric,text),operacion.liberar_bloqueo_inventario(uuid,uuid,text) TO ejecucion_operativa;

CREATE FUNCTION seguridad.validar_publicacion_plano() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW.estado<>'borrador' THEN RAISE EXCEPTION 'El plano debe crearse como borrador'; END IF;
 ELSE
  IF OLD.estado='archivado' THEN RAISE EXCEPTION 'Los planos archivados no se pueden modificar'; END IF;
  IF OLD.estado='publicado' AND NEW.estado<>'archivado' THEN RAISE EXCEPTION 'El plano publicado es inmutable; cree una nueva revision'; END IF;
  IF NEW.estado='publicado' AND OLD.estado<>'borrador' THEN RAISE EXCEPTION 'Solo se puede publicar un borrador'; END IF;
  IF NEW.estado<>OLD.estado AND NOT seguridad.tiene_permiso(NEW.organizacion_id,'M03','publicar',NULL) THEN RAISE EXCEPTION 'Se requiere permiso de publicacion' USING ERRCODE='42501'; END IF;
 END IF;
 IF NEW.estado='publicado' THEN
  IF NEW.informe_validacion IS NULL OR NEW.informe_validacion->>'resultado' IS DISTINCT FROM 'valido' THEN RAISE EXCEPTION 'Se requiere informe de geometria validada'; END IF;
  IF NOT EXISTS(SELECT 1 FROM operacion.niveles_planos WHERE organizacion_id=NEW.organizacion_id AND version_plano_id=NEW.id) THEN RAISE EXCEPTION 'Se requiere al menos un nivel'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER publicacion_plano BEFORE INSERT OR UPDATE ON operacion.versiones_planos FOR EACH ROW EXECUTE FUNCTION seguridad.validar_publicacion_plano();
CREATE FUNCTION seguridad.validar_almacen_geometria() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE almacen_plano uuid; almacen_elemento uuid;
BEGIN
 SELECT almacen_id INTO almacen_plano FROM operacion.versiones_planos WHERE organizacion_id=NEW.organizacion_id AND id=NEW.version_plano_id;
 SELECT almacen_id INTO almacen_elemento FROM operacion.niveles_edificio WHERE organizacion_id=NEW.organizacion_id AND id=NEW.nivel_edificio_id;
 IF almacen_plano IS DISTINCT FROM almacen_elemento THEN RAISE EXCEPTION 'El nivel pertenece a otro almacen'; END IF;
 IF TG_TABLE_NAME='elementos_planos' THEN
  IF NEW.zona_id IS NOT NULL THEN SELECT almacen_id INTO almacen_elemento FROM operacion.zonas WHERE organizacion_id=NEW.organizacion_id AND id=NEW.zona_id; END IF;
  IF NEW.ubicacion_id IS NOT NULL THEN SELECT almacen_id INTO almacen_elemento FROM operacion.ubicaciones WHERE organizacion_id=NEW.organizacion_id AND id=NEW.ubicacion_id; END IF;
  IF NEW.estanteria_id IS NOT NULL THEN SELECT almacen_id INTO almacen_elemento FROM operacion.estanterias WHERE organizacion_id=NEW.organizacion_id AND id=NEW.estanteria_id; END IF;
  IF almacen_plano IS DISTINCT FROM almacen_elemento THEN RAISE EXCEPTION 'El elemento pertenece a otro almacen'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER mismo_almacen BEFORE INSERT OR UPDATE ON operacion.niveles_planos FOR EACH ROW EXECUTE FUNCTION seguridad.validar_almacen_geometria();
CREATE TRIGGER mismo_almacen BEFORE INSERT OR UPDATE ON operacion.elementos_planos FOR EACH ROW EXECUTE FUNCTION seguridad.validar_almacen_geometria();

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA seguridad FROM PUBLIC;

ALTER TABLE operacion.asientos_inventario ADD CONSTRAINT cantidad_finito CHECK (cantidad IS NULL OR cantidad NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric));

ALTER TABLE operacion.bloqueos_inventario ADD CONSTRAINT cantidad_finito CHECK (cantidad IS NULL OR cantidad NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric));

ALTER TABLE operacion.elementos_planos ADD CONSTRAINT cota_z_m_finito CHECK (cota_z_m IS NULL OR cota_z_m NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric));

ALTER TABLE operacion.elementos_planos ADD CONSTRAINT altura_m_finito CHECK (altura_m IS NULL OR altura_m NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric));

ALTER TABLE operacion.elementos_planos ADD CONSTRAINT rotacion_grados_finito CHECK (rotacion_grados IS NULL OR rotacion_grados NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric));

ALTER TABLE operacion.niveles_planos ADD CONSTRAINT elevacion_m_finito CHECK (elevacion_m IS NULL OR elevacion_m NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric));

ALTER TABLE operacion.niveles_planos ADD CONSTRAINT altura_libre_m_finito CHECK (altura_libre_m IS NULL OR altura_libre_m NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric));

ALTER TABLE operacion.niveles_planos ADD CONSTRAINT carga_maxima_kg_finito CHECK (carga_maxima_kg IS NULL OR carga_maxima_kg NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric));

ALTER TABLE operacion.ubicaciones ADD CONSTRAINT peso_maximo_kg_finito CHECK (peso_maximo_kg IS NULL OR peso_maximo_kg NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric));

ALTER TABLE operacion.ubicaciones ADD CONSTRAINT volumen_maximo_m3_finito CHECK (volumen_maximo_m3 IS NULL OR volumen_maximo_m3 NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric));

ALTER TABLE operacion.productos ADD CONSTRAINT peso_unitario_kg_finito CHECK (peso_unitario_kg IS NULL OR peso_unitario_kg NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric));

ALTER TABLE operacion.productos ADD CONSTRAINT volumen_unitario_m3_finito CHECK (volumen_unitario_m3 IS NULL OR volumen_unitario_m3 NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric));

-- Sistema de gestion operativa v0.6. Identificadores en espanol ASCII.



CREATE TABLE operacion.categorias_financieras (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  nombre text NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('ingreso','egreso')),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,nombre,tipo)
);

CREATE TABLE operacion.cuentas_financieras (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  nombre text NOT NULL,
  moneda char(3) NOT NULL DEFAULT 'PEN' CHECK(moneda='PEN'),
  esta_activo boolean NOT NULL DEFAULT true,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,nombre)
);

CREATE TABLE operacion.movimientos_financieros (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  cuenta_id uuid NOT NULL, FOREIGN KEY (organizacion_id,cuenta_id) REFERENCES operacion.cuentas_financieras(organizacion_id,id),
  categoria_id uuid NOT NULL, FOREIGN KEY (organizacion_id,categoria_id) REFERENCES operacion.categorias_financieras(organizacion_id,id),
  tipo text NOT NULL CHECK (tipo IN ('ingreso','egreso')),
  importe numeric(18,2) NOT NULL CHECK(importe>0),
  moneda char(3) NOT NULL DEFAULT 'PEN' CHECK(moneda='PEN'),
  fecha_movimiento date NOT NULL,
  descripcion text NOT NULL,
  estado_facturacion text NOT NULL DEFAULT 'no_facturado' CHECK (estado_facturacion IN ('no_facturado','facturado')),
  tipo_comprobante text,
  serie_comprobante text,
  numero_comprobante text,
  ruc_emisor text,
  contraparte text,
  documento_id uuid, FOREIGN KEY (organizacion_id,documento_id) REFERENCES operacion.documentos(organizacion_id,id),
  clave_idempotencia uuid NOT NULL,
  estado text NOT NULL DEFAULT 'contabilizado' CHECK (estado IN ('contabilizado','anulado')),
  motivo_anulacion text,
  usuario_anulacion_id uuid REFERENCES seguridad.usuarios(id),
  fecha_anulacion timestamptz,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,clave_idempotencia), CHECK(estado_facturacion<>'facturado' OR (tipo_comprobante IS NOT NULL AND serie_comprobante IS NOT NULL AND numero_comprobante IS NOT NULL AND ruc_emisor IS NOT NULL AND ruc_emisor ~ '^[0-9]{11}$')), CHECK(estado<>'anulado' OR (motivo_anulacion IS NOT NULL AND usuario_anulacion_id IS NOT NULL AND fecha_anulacion IS NOT NULL))
);

CREATE UNIQUE INDEX comprobante_financiero_unico ON operacion.movimientos_financieros(organizacion_id,ruc_emisor,tipo_comprobante,serie_comprobante,numero_comprobante) WHERE estado_facturacion='facturado' AND estado='contabilizado';

CREATE TABLE operacion.presupuestos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  nombre text NOT NULL,
  fecha_inicio date NOT NULL,
  fecha_fin date NOT NULL,
  importe numeric(18,2) NOT NULL CHECK(importe>0),
  categoria_id uuid, FOREIGN KEY (organizacion_id,categoria_id) REFERENCES operacion.categorias_financieras(organizacion_id,id),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  CHECK(fecha_fin>=fecha_inicio)
);

CREATE TABLE operacion.metas_financieras (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  nombre text NOT NULL,
  importe_objetivo numeric(18,2) NOT NULL CHECK(importe_objetivo>0),
  fecha_limite date,
  estado text NOT NULL DEFAULT 'activo' CHECK (estado IN ('activo','cumplido','cancelado')),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id)
);

CREATE TABLE operacion.aportes_metas (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  meta_id uuid NOT NULL, FOREIGN KEY (organizacion_id,meta_id) REFERENCES operacion.metas_financieras(organizacion_id,id),
  movimiento_financiero_id uuid NOT NULL, FOREIGN KEY (organizacion_id,movimiento_financiero_id) REFERENCES operacion.movimientos_financieros(organizacion_id,id),
  importe numeric(18,2) NOT NULL CHECK(importe>0),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,meta_id,movimiento_financiero_id)
);

CREATE TABLE operacion.categorias_gastos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  nombre text NOT NULL,
  categoria_financiera_id uuid, FOREIGN KEY (organizacion_id,categoria_financiera_id) REFERENCES operacion.categorias_financieras(organizacion_id,id),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,nombre)
);

CREATE TABLE operacion.gastos_usuarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  usuario_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  categoria_id uuid NOT NULL, FOREIGN KEY (organizacion_id,categoria_id) REFERENCES operacion.categorias_gastos(organizacion_id,id),
  fecha_gasto date NOT NULL,
  importe numeric(18,2) NOT NULL CHECK(importe>0),
  descripcion text NOT NULL,
  comprobante_documento_id uuid, FOREIGN KEY (organizacion_id,comprobante_documento_id) REFERENCES operacion.documentos(organizacion_id,id),
  estado text NOT NULL DEFAULT 'borrador' CHECK (estado IN ('borrador','enviado','aprobado','rechazado','contabilizado')),
  movimiento_financiero_id uuid, FOREIGN KEY (organizacion_id,movimiento_financiero_id) REFERENCES operacion.movimientos_financieros(organizacion_id,id),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,movimiento_financiero_id), CHECK((estado='contabilizado')=(movimiento_financiero_id IS NOT NULL))
);

CREATE TABLE operacion.decisiones_gastos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  gasto_id uuid NOT NULL, FOREIGN KEY (organizacion_id,gasto_id) REFERENCES operacion.gastos_usuarios(organizacion_id,id),
  decision text NOT NULL CHECK (decision IN ('enviado','aprobado','rechazado','contabilizado')),
  motivo text,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id)
);

ALTER TABLE operacion.categorias_financieras ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.categorias_financieras TO ejecucion_operativa;
CREATE POLICY categorias_financieras_consulta ON operacion.categorias_financieras FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M00','consultar',NULL));
CREATE POLICY categorias_financieras_insercion ON operacion.categorias_financieras FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY categorias_financieras_actualizacion ON operacion.categorias_financieras FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL));
CREATE POLICY categorias_financieras_eliminacion ON operacion.categorias_financieras FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.categorias_financieras FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.categorias_financieras FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX categorias_financieras_organizacion_fecha_idx ON operacion.categorias_financieras(organizacion_id,fecha_creacion);


ALTER TABLE operacion.cuentas_financieras ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.cuentas_financieras TO ejecucion_operativa;
CREATE POLICY cuentas_financieras_consulta ON operacion.cuentas_financieras FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M00','consultar',NULL));
CREATE POLICY cuentas_financieras_insercion ON operacion.cuentas_financieras FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY cuentas_financieras_actualizacion ON operacion.cuentas_financieras FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL));
CREATE POLICY cuentas_financieras_eliminacion ON operacion.cuentas_financieras FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.cuentas_financieras FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.cuentas_financieras FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX cuentas_financieras_organizacion_fecha_idx ON operacion.cuentas_financieras(organizacion_id,fecha_creacion);


ALTER TABLE operacion.movimientos_financieros ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.movimientos_financieros TO ejecucion_operativa;
CREATE POLICY movimientos_financieros_consulta ON operacion.movimientos_financieros FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M00','consultar',NULL));
CREATE POLICY movimientos_financieros_insercion ON operacion.movimientos_financieros FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY movimientos_financieros_actualizacion ON operacion.movimientos_financieros FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL));
CREATE POLICY movimientos_financieros_eliminacion ON operacion.movimientos_financieros FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.movimientos_financieros FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.movimientos_financieros FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX movimientos_financieros_organizacion_fecha_idx ON operacion.movimientos_financieros(organizacion_id,fecha_creacion);


ALTER TABLE operacion.presupuestos ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.presupuestos TO ejecucion_operativa;
CREATE POLICY presupuestos_consulta ON operacion.presupuestos FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M00','consultar',NULL));
CREATE POLICY presupuestos_insercion ON operacion.presupuestos FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY presupuestos_actualizacion ON operacion.presupuestos FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL));
CREATE POLICY presupuestos_eliminacion ON operacion.presupuestos FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.presupuestos FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.presupuestos FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX presupuestos_organizacion_fecha_idx ON operacion.presupuestos(organizacion_id,fecha_creacion);


ALTER TABLE operacion.metas_financieras ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.metas_financieras TO ejecucion_operativa;
CREATE POLICY metas_financieras_consulta ON operacion.metas_financieras FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M00','consultar',NULL));
CREATE POLICY metas_financieras_insercion ON operacion.metas_financieras FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY metas_financieras_actualizacion ON operacion.metas_financieras FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL));
CREATE POLICY metas_financieras_eliminacion ON operacion.metas_financieras FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.metas_financieras FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.metas_financieras FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX metas_financieras_organizacion_fecha_idx ON operacion.metas_financieras(organizacion_id,fecha_creacion);


ALTER TABLE operacion.aportes_metas ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.aportes_metas TO ejecucion_operativa;
CREATE POLICY aportes_metas_consulta ON operacion.aportes_metas FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M00','consultar',NULL));
CREATE POLICY aportes_metas_insercion ON operacion.aportes_metas FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY aportes_metas_actualizacion ON operacion.aportes_metas FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL));
CREATE POLICY aportes_metas_eliminacion ON operacion.aportes_metas FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M00','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.aportes_metas FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.aportes_metas FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX aportes_metas_organizacion_fecha_idx ON operacion.aportes_metas(organizacion_id,fecha_creacion);


ALTER TABLE operacion.categorias_gastos ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.categorias_gastos TO ejecucion_operativa;
CREATE POLICY categorias_gastos_consulta ON operacion.categorias_gastos FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M01','consultar',NULL));
CREATE POLICY categorias_gastos_insercion ON operacion.categorias_gastos FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M01','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY categorias_gastos_actualizacion ON operacion.categorias_gastos FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M01','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M01','escribir',NULL));
CREATE POLICY categorias_gastos_eliminacion ON operacion.categorias_gastos FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M01','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.categorias_gastos FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.categorias_gastos FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX categorias_gastos_organizacion_fecha_idx ON operacion.categorias_gastos(organizacion_id,fecha_creacion);


ALTER TABLE operacion.gastos_usuarios ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.gastos_usuarios TO ejecucion_operativa;
CREATE POLICY gastos_usuarios_consulta ON operacion.gastos_usuarios FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M01','consultar',usuario_id));
CREATE POLICY gastos_usuarios_insercion ON operacion.gastos_usuarios FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M01','escribir',usuario_id) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY gastos_usuarios_actualizacion ON operacion.gastos_usuarios FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M01','escribir',usuario_id)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M01','escribir',usuario_id));
CREATE POLICY gastos_usuarios_eliminacion ON operacion.gastos_usuarios FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M01','escribir',usuario_id));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.gastos_usuarios FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.gastos_usuarios FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX gastos_usuarios_organizacion_fecha_idx ON operacion.gastos_usuarios(organizacion_id,fecha_creacion);


ALTER TABLE operacion.decisiones_gastos ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON operacion.decisiones_gastos TO ejecucion_operativa;
CREATE POLICY decisiones_gastos_consulta ON operacion.decisiones_gastos FOR SELECT TO ejecucion_operativa USING(EXISTS(SELECT 1 FROM operacion.gastos_usuarios asiento_existente WHERE asiento_existente.id=gasto_id AND asiento_existente.organizacion_id=decisiones_gastos.organizacion_id));
CREATE POLICY decisiones_gastos_insercion ON operacion.decisiones_gastos FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M01','aprobar',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE TRIGGER historial_inmutable BEFORE UPDATE OR DELETE ON operacion.decisiones_gastos FOR EACH ROW EXECUTE FUNCTION seguridad.impedir_modificacion_historica();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.decisiones_gastos FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX decisiones_gastos_organizacion_fecha_idx ON operacion.decisiones_gastos(organizacion_id,fecha_creacion);


REVOKE DELETE ON operacion.movimientos_financieros,operacion.gastos_usuarios FROM ejecucion_operativa;

CREATE FUNCTION seguridad.validar_transicion_gasto() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 IF TG_OP='INSERT' THEN
  IF NEW.estado<>'borrador' THEN RAISE EXCEPTION 'El gasto debe crearse como borrador'; END IF;
  RETURN NEW;
 END IF;
 IF OLD.usuario_id<>NEW.usuario_id THEN RAISE EXCEPTION 'El titular del gasto no se puede modificar'; END IF;
 IF OLD.estado IN ('aprobado','contabilizado') AND (OLD.importe,OLD.fecha_gasto,OLD.categoria_id,OLD.descripcion) IS DISTINCT FROM (NEW.importe,NEW.fecha_gasto,NEW.categoria_id,NEW.descripcion) THEN RAISE EXCEPTION 'Los datos financieros aprobados no se pueden modificar'; END IF;
 IF OLD.estado=NEW.estado THEN RETURN NEW; END IF;
 IF NOT ((OLD.estado IN('borrador','rechazado') AND NEW.estado='enviado') OR (OLD.estado='enviado' AND NEW.estado IN('aprobado','rechazado')) OR (OLD.estado='aprobado' AND NEW.estado='contabilizado')) THEN RAISE EXCEPTION 'Transicion de gasto no permitida'; END IF;
 IF NEW.estado IN('aprobado','rechazado') AND (NEW.usuario_id=seguridad.obtener_usuario_actual() OR NOT seguridad.tiene_permiso(NEW.organizacion_id,'M01','aprobar',NULL)) THEN RAISE EXCEPTION 'Se requiere aprobacion independiente'; END IF;
 IF NEW.estado='contabilizado' AND NOT seguridad.tiene_permiso(NEW.organizacion_id,'M00','contabilizar',NULL) THEN RAISE EXCEPTION 'Se requiere permiso de contabilizacion'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER transicion_gasto BEFORE INSERT OR UPDATE ON operacion.gastos_usuarios FOR EACH ROW EXECUTE FUNCTION seguridad.validar_transicion_gasto();

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA seguridad FROM PUBLIC;

ALTER TABLE operacion.presupuestos ADD CONSTRAINT importe_finito CHECK (importe IS NULL OR importe NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric));

ALTER TABLE operacion.metas_financieras ADD CONSTRAINT importe_objetivo_finito CHECK (importe_objetivo IS NULL OR importe_objetivo NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric));

ALTER TABLE operacion.movimientos_financieros ADD CONSTRAINT importe_finito CHECK (importe IS NULL OR importe NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric));

ALTER TABLE operacion.aportes_metas ADD CONSTRAINT importe_finito CHECK (importe IS NULL OR importe NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric));

ALTER TABLE operacion.gastos_usuarios ADD CONSTRAINT importe_finito CHECK (importe IS NULL OR importe NOT IN ('NaN'::numeric,'Infinity'::numeric,'-Infinity'::numeric));

-- Sistema de gestion operativa v0.6. Identificadores en espanol ASCII.



CREATE TABLE operacion.horarios_asistencia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  nombre text NOT NULL,
  zona_horaria text NOT NULL DEFAULT 'America/Lima',
  hora_inicio time NOT NULL,
  hora_fin time NOT NULL,
  termina_dia_siguiente boolean NOT NULL DEFAULT false,
  tolerancia_minutos integer NOT NULL CHECK(tolerancia_minutos>=0),
  dias_semana integer[] NOT NULL CHECK(cardinality(dias_semana)>0 AND dias_semana <@ ARRAY[1,2,3,4,5,6,7]),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id)
);

CREATE TABLE operacion.asignaciones_horarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  usuario_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  horario_id uuid NOT NULL, FOREIGN KEY (organizacion_id,horario_id) REFERENCES operacion.horarios_asistencia(organizacion_id,id),
  fecha_inicio date NOT NULL,
  fecha_fin date,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  CHECK(fecha_fin IS NULL OR fecha_fin>=fecha_inicio)
);

CREATE TABLE operacion.excepciones_asistencia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  usuario_id uuid REFERENCES seguridad.usuarios(id),
  fecha_aplicacion date NOT NULL,
  tipo text NOT NULL CHECK (tipo IN ('feriado','permiso','justificado','dia_laborable')),
  motivo text NOT NULL,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id)
);

CREATE TABLE operacion.dispositivos_vinculados (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  usuario_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  etiqueta text NOT NULL,
  clave_publica_jwk jsonb NOT NULL,
  huella_clave text NOT NULL,
  fecha_revocacion timestamptz,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,huella_clave)
);

CREATE TABLE operacion.desafios_asistencia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  usuario_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  dispositivo_id uuid NOT NULL, FOREIGN KEY (organizacion_id,dispositivo_id) REFERENCES operacion.dispositivos_vinculados(organizacion_id,id),
  huella_desafio text NOT NULL CHECK(huella_desafio ~ '^[0-9a-f]{64}$'),
  accion text NOT NULL CHECK (accion IN ('entrada','salida')),
  fecha_expiracion timestamptz NOT NULL,
  fecha_consumo timestamptz,
  intentos integer NOT NULL DEFAULT 0 CHECK(intentos>=0),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,huella_desafio)
);

CREATE TABLE operacion.jornadas_asistencia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  usuario_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  fecha_laboral date NOT NULL,
  fecha_entrada timestamptz NOT NULL,
  fecha_salida timestamptz,
  metodo_entrada text NOT NULL CHECK (metodo_entrada IN ('manual','biometrico_mfa')),
  metodo_salida text CHECK(metodo_salida IN ('manual','biometrico_mfa')),
  desafio_entrada_id uuid, FOREIGN KEY (organizacion_id,desafio_entrada_id) REFERENCES operacion.desafios_asistencia(organizacion_id,id),
  desafio_salida_id uuid, FOREIGN KEY (organizacion_id,desafio_salida_id) REFERENCES operacion.desafios_asistencia(organizacion_id,id),
  clave_idempotencia_entrada uuid NOT NULL,
  clave_idempotencia_salida uuid,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,clave_idempotencia_entrada), UNIQUE(organizacion_id,clave_idempotencia_salida), UNIQUE(organizacion_id,desafio_entrada_id), UNIQUE(organizacion_id,desafio_salida_id), CHECK(fecha_salida IS NULL OR fecha_salida>=fecha_entrada), CHECK((fecha_salida IS NULL)=(metodo_salida IS NULL)), CHECK((metodo_entrada='biometrico_mfa')=(desafio_entrada_id IS NOT NULL)), CHECK(metodo_salida IS DISTINCT FROM 'biometrico_mfa' OR desafio_salida_id IS NOT NULL)
);

CREATE UNIQUE INDEX una_jornada_abierta ON operacion.jornadas_asistencia(organizacion_id,usuario_id) WHERE fecha_salida IS NULL;

CREATE TABLE operacion.correcciones_asistencia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  jornada_asistencia_id uuid NOT NULL, FOREIGN KEY (organizacion_id,jornada_asistencia_id) REFERENCES operacion.jornadas_asistencia(organizacion_id,id),
  motivo text NOT NULL,
  valores_anteriores jsonb NOT NULL,
  valores_corregidos jsonb NOT NULL,
  usuario_aprobacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id)
);

CREATE TABLE operacion.personas_acceso (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  nombre_completo text NOT NULL,
  tipo_documento text NOT NULL,
  numero_documento text NOT NULL,
  empresa text,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,tipo_documento,numero_documento)
);

CREATE TABLE operacion.vehiculos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  placa text NOT NULL,
  tipo_vehiculo text NOT NULL,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,placa)
);

CREATE TABLE operacion.autorizaciones_acceso (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  almacen_id uuid NOT NULL, FOREIGN KEY (organizacion_id,almacen_id) REFERENCES operacion.almacenes(organizacion_id,id),
  persona_id uuid, FOREIGN KEY (organizacion_id,persona_id) REFERENCES operacion.personas_acceso(organizacion_id,id),
  vehiculo_id uuid, FOREIGN KEY (organizacion_id,vehiculo_id) REFERENCES operacion.vehiculos(organizacion_id,id),
  vigente_desde timestamptz NOT NULL,
  vigente_hasta timestamptz NOT NULL,
  finalidad text NOT NULL,
  estado text NOT NULL DEFAULT 'aprobado' CHECK (estado IN ('aprobado','revocado')),
  usuario_aprobacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  CHECK(vigente_hasta>vigente_desde), CHECK(persona_id IS NOT NULL OR vehiculo_id IS NOT NULL)
);

CREATE TABLE operacion.visitas_deposito (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  almacen_id uuid NOT NULL, FOREIGN KEY (organizacion_id,almacen_id) REFERENCES operacion.almacenes(organizacion_id,id),
  autorizacion_id uuid NOT NULL, FOREIGN KEY (organizacion_id,autorizacion_id) REFERENCES operacion.autorizaciones_acceso(organizacion_id,id),
  persona_id uuid, FOREIGN KEY (organizacion_id,persona_id) REFERENCES operacion.personas_acceso(organizacion_id,id),
  vehiculo_id uuid, FOREIGN KEY (organizacion_id,vehiculo_id) REFERENCES operacion.vehiculos(organizacion_id,id),
  fecha_entrada timestamptz NOT NULL DEFAULT now(),
  fecha_salida timestamptz,
  usuario_registro_salida_id uuid REFERENCES seguridad.usuarios(id),
  observaciones text,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  CHECK(persona_id IS NOT NULL OR vehiculo_id IS NOT NULL), CHECK(fecha_salida IS NULL OR fecha_salida>=fecha_entrada)
);

CREATE UNIQUE INDEX una_visita_persona_abierta ON operacion.visitas_deposito(organizacion_id,persona_id) WHERE fecha_salida IS NULL AND persona_id IS NOT NULL;
CREATE UNIQUE INDEX una_visita_vehiculo_abierta ON operacion.visitas_deposito(organizacion_id,vehiculo_id) WHERE fecha_salida IS NULL AND vehiculo_id IS NOT NULL;

ALTER TABLE operacion.horarios_asistencia ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.horarios_asistencia TO ejecucion_operativa;
CREATE POLICY horarios_asistencia_consulta ON operacion.horarios_asistencia FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M02','consultar',NULL));
CREATE POLICY horarios_asistencia_insercion ON operacion.horarios_asistencia FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M02','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY horarios_asistencia_actualizacion ON operacion.horarios_asistencia FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M02','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M02','escribir',NULL));
CREATE POLICY horarios_asistencia_eliminacion ON operacion.horarios_asistencia FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M02','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.horarios_asistencia FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.horarios_asistencia FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX horarios_asistencia_organizacion_fecha_idx ON operacion.horarios_asistencia(organizacion_id,fecha_creacion);


ALTER TABLE operacion.asignaciones_horarios ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.asignaciones_horarios TO ejecucion_operativa;
CREATE POLICY asignaciones_horarios_consulta ON operacion.asignaciones_horarios FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M02','consultar',usuario_id));
CREATE POLICY asignaciones_horarios_insercion ON operacion.asignaciones_horarios FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY asignaciones_horarios_actualizacion ON operacion.asignaciones_horarios FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id));
CREATE POLICY asignaciones_horarios_eliminacion ON operacion.asignaciones_horarios FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.asignaciones_horarios FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.asignaciones_horarios FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX asignaciones_horarios_organizacion_fecha_idx ON operacion.asignaciones_horarios(organizacion_id,fecha_creacion);


ALTER TABLE operacion.excepciones_asistencia ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.excepciones_asistencia TO ejecucion_operativa;
CREATE POLICY excepciones_asistencia_consulta ON operacion.excepciones_asistencia FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M02','consultar',usuario_id));
CREATE POLICY excepciones_asistencia_insercion ON operacion.excepciones_asistencia FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY excepciones_asistencia_actualizacion ON operacion.excepciones_asistencia FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id));
CREATE POLICY excepciones_asistencia_eliminacion ON operacion.excepciones_asistencia FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.excepciones_asistencia FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.excepciones_asistencia FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX excepciones_asistencia_organizacion_fecha_idx ON operacion.excepciones_asistencia(organizacion_id,fecha_creacion);


ALTER TABLE operacion.dispositivos_vinculados ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.dispositivos_vinculados TO ejecucion_operativa;
CREATE POLICY dispositivos_vinculados_consulta ON operacion.dispositivos_vinculados FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M02','consultar',usuario_id));
CREATE POLICY dispositivos_vinculados_insercion ON operacion.dispositivos_vinculados FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY dispositivos_vinculados_actualizacion ON operacion.dispositivos_vinculados FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id));
CREATE POLICY dispositivos_vinculados_eliminacion ON operacion.dispositivos_vinculados FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.dispositivos_vinculados FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.dispositivos_vinculados FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX dispositivos_vinculados_organizacion_fecha_idx ON operacion.dispositivos_vinculados(organizacion_id,fecha_creacion);


ALTER TABLE operacion.desafios_asistencia ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.desafios_asistencia TO ejecucion_operativa;
CREATE POLICY desafios_asistencia_consulta ON operacion.desafios_asistencia FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M02','consultar',usuario_id));
CREATE POLICY desafios_asistencia_insercion ON operacion.desafios_asistencia FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY desafios_asistencia_actualizacion ON operacion.desafios_asistencia FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id));
CREATE POLICY desafios_asistencia_eliminacion ON operacion.desafios_asistencia FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.desafios_asistencia FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.desafios_asistencia FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX desafios_asistencia_organizacion_fecha_idx ON operacion.desafios_asistencia(organizacion_id,fecha_creacion);


ALTER TABLE operacion.jornadas_asistencia ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.jornadas_asistencia TO ejecucion_operativa;
CREATE POLICY jornadas_asistencia_consulta ON operacion.jornadas_asistencia FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M02','consultar',usuario_id));
CREATE POLICY jornadas_asistencia_insercion ON operacion.jornadas_asistencia FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY jornadas_asistencia_actualizacion ON operacion.jornadas_asistencia FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id));
CREATE POLICY jornadas_asistencia_eliminacion ON operacion.jornadas_asistencia FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M02','escribir',usuario_id));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.jornadas_asistencia FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.jornadas_asistencia FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX jornadas_asistencia_organizacion_fecha_idx ON operacion.jornadas_asistencia(organizacion_id,fecha_creacion);


ALTER TABLE operacion.correcciones_asistencia ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON operacion.correcciones_asistencia TO ejecucion_operativa;
CREATE POLICY correcciones_asistencia_consulta ON operacion.correcciones_asistencia FOR SELECT TO ejecucion_operativa USING(EXISTS(SELECT 1 FROM operacion.jornadas_asistencia estado_plano WHERE estado_plano.id=jornada_asistencia_id AND estado_plano.organizacion_id=correcciones_asistencia.organizacion_id));
CREATE POLICY correcciones_asistencia_insercion ON operacion.correcciones_asistencia FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M02','aprobar',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE TRIGGER historial_inmutable BEFORE UPDATE OR DELETE ON operacion.correcciones_asistencia FOR EACH ROW EXECUTE FUNCTION seguridad.impedir_modificacion_historica();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.correcciones_asistencia FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX correcciones_asistencia_organizacion_fecha_idx ON operacion.correcciones_asistencia(organizacion_id,fecha_creacion);


ALTER TABLE operacion.personas_acceso ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.personas_acceso TO ejecucion_operativa;
CREATE POLICY personas_acceso_consulta ON operacion.personas_acceso FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M04','consultar',NULL));
CREATE POLICY personas_acceso_insercion ON operacion.personas_acceso FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M04','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY personas_acceso_actualizacion ON operacion.personas_acceso FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M04','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M04','escribir',NULL));
CREATE POLICY personas_acceso_eliminacion ON operacion.personas_acceso FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M04','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.personas_acceso FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.personas_acceso FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX personas_acceso_organizacion_fecha_idx ON operacion.personas_acceso(organizacion_id,fecha_creacion);


ALTER TABLE operacion.vehiculos ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.vehiculos TO ejecucion_operativa;
CREATE POLICY vehiculos_consulta ON operacion.vehiculos FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M04','consultar',NULL));
CREATE POLICY vehiculos_insercion ON operacion.vehiculos FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M04','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY vehiculos_actualizacion ON operacion.vehiculos FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M04','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M04','escribir',NULL));
CREATE POLICY vehiculos_eliminacion ON operacion.vehiculos FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M04','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.vehiculos FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.vehiculos FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX vehiculos_organizacion_fecha_idx ON operacion.vehiculos(organizacion_id,fecha_creacion);


ALTER TABLE operacion.autorizaciones_acceso ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.autorizaciones_acceso TO ejecucion_operativa;
CREATE POLICY autorizaciones_acceso_consulta ON operacion.autorizaciones_acceso FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M04','consultar',NULL));
CREATE POLICY autorizaciones_acceso_insercion ON operacion.autorizaciones_acceso FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M04','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY autorizaciones_acceso_actualizacion ON operacion.autorizaciones_acceso FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M04','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M04','escribir',NULL));
CREATE POLICY autorizaciones_acceso_eliminacion ON operacion.autorizaciones_acceso FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M04','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.autorizaciones_acceso FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.autorizaciones_acceso FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX autorizaciones_acceso_organizacion_fecha_idx ON operacion.autorizaciones_acceso(organizacion_id,fecha_creacion);


ALTER TABLE operacion.visitas_deposito ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.visitas_deposito TO ejecucion_operativa;
CREATE POLICY visitas_deposito_consulta ON operacion.visitas_deposito FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M04','consultar',NULL));
CREATE POLICY visitas_deposito_insercion ON operacion.visitas_deposito FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M04','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY visitas_deposito_actualizacion ON operacion.visitas_deposito FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M04','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M04','escribir',NULL));
CREATE POLICY visitas_deposito_eliminacion ON operacion.visitas_deposito FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M04','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.visitas_deposito FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.visitas_deposito FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX visitas_deposito_organizacion_fecha_idx ON operacion.visitas_deposito(organizacion_id,fecha_creacion);


REVOKE DELETE ON operacion.jornadas_asistencia,operacion.visitas_deposito FROM ejecucion_operativa;

CREATE FUNCTION seguridad.validar_autorizacion_visita() RETURNS trigger LANGUAGE plpgsql SET search_path='' AS $$
DECLARE autorizacion_actual operacion.autorizaciones_acceso;
BEGIN
 SELECT * INTO autorizacion_actual FROM operacion.autorizaciones_acceso WHERE organizacion_id=NEW.organizacion_id AND id=NEW.autorizacion_id;
 IF autorizacion_actual.almacen_id IS DISTINCT FROM NEW.almacen_id OR autorizacion_actual.persona_id IS DISTINCT FROM NEW.persona_id OR autorizacion_actual.vehiculo_id IS DISTINCT FROM NEW.vehiculo_id THEN RAISE EXCEPTION 'La autorizacion no corresponde a la visita'; END IF;
 IF TG_OP='INSERT' AND (autorizacion_actual.estado<>'aprobado' OR NEW.fecha_entrada<autorizacion_actual.vigente_desde OR NEW.fecha_entrada>autorizacion_actual.vigente_hasta) THEN RAISE EXCEPTION 'La autorizacion no esta vigente para el ingreso'; END IF;
 IF TG_OP='UPDATE' AND (NEW.fecha_entrada,NEW.persona_id,NEW.vehiculo_id,NEW.autorizacion_id) IS DISTINCT FROM (OLD.fecha_entrada,OLD.persona_id,OLD.vehiculo_id,OLD.autorizacion_id) THEN RAISE EXCEPTION 'Los datos de identificacion del ingreso son inmutables'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER autorizacion_visita BEFORE INSERT OR UPDATE ON operacion.visitas_deposito FOR EACH ROW EXECUTE FUNCTION seguridad.validar_autorizacion_visita();

REVOKE ALL ON ALL FUNCTIONS IN SCHEMA seguridad FROM PUBLIC;

-- Sistema de gestion operativa v0.6. Identificadores en espanol ASCII.



CREATE TABLE operacion.expedientes_aduaneros (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  numero_expediente text NOT NULL,
  autoridad text NOT NULL,
  fecha_apertura date NOT NULL,
  resumen text NOT NULL,
  estado text NOT NULL DEFAULT 'abierto' CHECK (estado IN ('abierto','en_revision','liberado','cerrado')),
  usuario_responsable_id uuid REFERENCES seguridad.usuarios(id),
  fecha_cierre timestamptz,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,numero_expediente)
);

CREATE TABLE operacion.actuaciones_expedientes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  expediente_id uuid NOT NULL, FOREIGN KEY (organizacion_id,expediente_id) REFERENCES operacion.expedientes_aduaneros(organizacion_id,id),
  tipo_actuacion text NOT NULL,
  descripcion text NOT NULL,
  fecha_operacion timestamptz NOT NULL DEFAULT now(),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id)
);

CREATE TABLE operacion.bloqueos_expedientes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  expediente_id uuid NOT NULL, FOREIGN KEY (organizacion_id,expediente_id) REFERENCES operacion.expedientes_aduaneros(organizacion_id,id),
  bloqueo_id uuid NOT NULL, FOREIGN KEY (organizacion_id,bloqueo_id) REFERENCES operacion.bloqueos_inventario(organizacion_id,id),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,bloqueo_id)
);

CREATE TABLE operacion.documentos_expedientes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  expediente_id uuid NOT NULL, FOREIGN KEY (organizacion_id,expediente_id) REFERENCES operacion.expedientes_aduaneros(organizacion_id,id),
  documento_id uuid NOT NULL, FOREIGN KEY (organizacion_id,documento_id) REFERENCES operacion.documentos(organizacion_id,id),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,expediente_id,documento_id)
);

CREATE TABLE operacion.plazos_expedientes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  expediente_id uuid NOT NULL, FOREIGN KEY (organizacion_id,expediente_id) REFERENCES operacion.expedientes_aduaneros(organizacion_id,id),
  titulo text NOT NULL,
  fecha_limite timestamptz NOT NULL,
  anticipacion_alerta_minutos integer NOT NULL CHECK(anticipacion_alerta_minutos>=0),
  fecha_cumplimiento timestamptz,
  usuario_asignado_id uuid REFERENCES seguridad.usuarios(id),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id)
);

CREATE TABLE operacion.ubicaciones_archivo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  codigo text NOT NULL,
  descripcion text NOT NULL,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,codigo)
);

CREATE TABLE operacion.registros_archivo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  codigo text NOT NULL,
  titulo text NOT NULL,
  clasificacion text NOT NULL,
  fecha_documento date NOT NULL,
  ubicacion_fisica_id uuid, FOREIGN KEY (organizacion_id,ubicacion_fisica_id) REFERENCES operacion.ubicaciones_archivo(organizacion_id,id),
  conservar_hasta date,
  estado text NOT NULL DEFAULT 'disponible' CHECK (estado IN ('disponible','en_prestamo','archivado')),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,codigo)
);

CREATE TABLE operacion.documentos_archivo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  registro_archivo_id uuid NOT NULL, FOREIGN KEY (organizacion_id,registro_archivo_id) REFERENCES operacion.registros_archivo(organizacion_id,id),
  documento_id uuid NOT NULL, FOREIGN KEY (organizacion_id,documento_id) REFERENCES operacion.documentos(organizacion_id,id),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,registro_archivo_id,documento_id)
);

CREATE TABLE operacion.movimientos_archivo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  registro_archivo_id uuid NOT NULL, FOREIGN KEY (organizacion_id,registro_archivo_id) REFERENCES operacion.registros_archivo(organizacion_id,id),
  tipo text NOT NULL CHECK (tipo IN ('entrada','salida','devolucion','traslado')),
  fecha_operacion timestamptz NOT NULL DEFAULT now(),
  destinatario text,
  finalidad text NOT NULL,
  ubicacion_origen_id uuid, FOREIGN KEY (organizacion_id,ubicacion_origen_id) REFERENCES operacion.ubicaciones_archivo(organizacion_id,id),
  ubicacion_destino_id uuid, FOREIGN KEY (organizacion_id,ubicacion_destino_id) REFERENCES operacion.ubicaciones_archivo(organizacion_id,id),
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id)
);

CREATE TABLE operacion.prestamos_archivo (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  registro_archivo_id uuid NOT NULL, FOREIGN KEY (organizacion_id,registro_archivo_id) REFERENCES operacion.registros_archivo(organizacion_id,id),
  movimiento_salida_id uuid NOT NULL, FOREIGN KEY (organizacion_id,movimiento_salida_id) REFERENCES operacion.movimientos_archivo(organizacion_id,id),
  movimiento_devolucion_id uuid, FOREIGN KEY (organizacion_id,movimiento_devolucion_id) REFERENCES operacion.movimientos_archivo(organizacion_id,id),
  usuario_prestatario_id uuid REFERENCES seguridad.usuarios(id),
  nombre_prestatario text NOT NULL,
  fecha_limite timestamptz NOT NULL,
  fecha_devolucion timestamptz,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  version_fila bigint NOT NULL DEFAULT 1 CHECK (version_fila > 0),
  UNIQUE (organizacion_id,id),
  UNIQUE(organizacion_id,movimiento_salida_id), UNIQUE(organizacion_id,movimiento_devolucion_id), CHECK((fecha_devolucion IS NULL)=(movimiento_devolucion_id IS NULL))
);

CREATE UNIQUE INDEX un_prestamo_archivo_vigente ON operacion.prestamos_archivo(organizacion_id,registro_archivo_id) WHERE fecha_devolucion IS NULL;

ALTER TABLE operacion.expedientes_aduaneros ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.expedientes_aduaneros TO ejecucion_operativa;
CREATE POLICY expedientes_aduaneros_consulta ON operacion.expedientes_aduaneros FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M05','consultar',NULL));
CREATE POLICY expedientes_aduaneros_insercion ON operacion.expedientes_aduaneros FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M05','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY expedientes_aduaneros_actualizacion ON operacion.expedientes_aduaneros FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M05','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M05','escribir',NULL));
CREATE POLICY expedientes_aduaneros_eliminacion ON operacion.expedientes_aduaneros FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M05','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.expedientes_aduaneros FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.expedientes_aduaneros FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX expedientes_aduaneros_organizacion_fecha_idx ON operacion.expedientes_aduaneros(organizacion_id,fecha_creacion);


ALTER TABLE operacion.actuaciones_expedientes ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON operacion.actuaciones_expedientes TO ejecucion_operativa;
CREATE POLICY actuaciones_expedientes_consulta ON operacion.actuaciones_expedientes FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M05','consultar',NULL));
CREATE POLICY actuaciones_expedientes_insercion ON operacion.actuaciones_expedientes FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M05','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE TRIGGER historial_inmutable BEFORE UPDATE OR DELETE ON operacion.actuaciones_expedientes FOR EACH ROW EXECUTE FUNCTION seguridad.impedir_modificacion_historica();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.actuaciones_expedientes FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX actuaciones_expedientes_organizacion_fecha_idx ON operacion.actuaciones_expedientes(organizacion_id,fecha_creacion);


ALTER TABLE operacion.bloqueos_expedientes ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.bloqueos_expedientes TO ejecucion_operativa;
CREATE POLICY bloqueos_expedientes_consulta ON operacion.bloqueos_expedientes FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M05','consultar',NULL));
CREATE POLICY bloqueos_expedientes_insercion ON operacion.bloqueos_expedientes FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M05','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY bloqueos_expedientes_actualizacion ON operacion.bloqueos_expedientes FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M05','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M05','escribir',NULL));
CREATE POLICY bloqueos_expedientes_eliminacion ON operacion.bloqueos_expedientes FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M05','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.bloqueos_expedientes FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.bloqueos_expedientes FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX bloqueos_expedientes_organizacion_fecha_idx ON operacion.bloqueos_expedientes(organizacion_id,fecha_creacion);


ALTER TABLE operacion.documentos_expedientes ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.documentos_expedientes TO ejecucion_operativa;
CREATE POLICY documentos_expedientes_consulta ON operacion.documentos_expedientes FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M05','consultar',NULL));
CREATE POLICY documentos_expedientes_insercion ON operacion.documentos_expedientes FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M05','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY documentos_expedientes_actualizacion ON operacion.documentos_expedientes FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M05','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M05','escribir',NULL));
CREATE POLICY documentos_expedientes_eliminacion ON operacion.documentos_expedientes FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M05','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.documentos_expedientes FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.documentos_expedientes FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX documentos_expedientes_organizacion_fecha_idx ON operacion.documentos_expedientes(organizacion_id,fecha_creacion);


ALTER TABLE operacion.plazos_expedientes ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.plazos_expedientes TO ejecucion_operativa;
CREATE POLICY plazos_expedientes_consulta ON operacion.plazos_expedientes FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M05','consultar',NULL));
CREATE POLICY plazos_expedientes_insercion ON operacion.plazos_expedientes FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M05','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY plazos_expedientes_actualizacion ON operacion.plazos_expedientes FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M05','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M05','escribir',NULL));
CREATE POLICY plazos_expedientes_eliminacion ON operacion.plazos_expedientes FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M05','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.plazos_expedientes FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.plazos_expedientes FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX plazos_expedientes_organizacion_fecha_idx ON operacion.plazos_expedientes(organizacion_id,fecha_creacion);


ALTER TABLE operacion.ubicaciones_archivo ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.ubicaciones_archivo TO ejecucion_operativa;
CREATE POLICY ubicaciones_archivo_consulta ON operacion.ubicaciones_archivo FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M06','consultar',NULL));
CREATE POLICY ubicaciones_archivo_insercion ON operacion.ubicaciones_archivo FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M06','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY ubicaciones_archivo_actualizacion ON operacion.ubicaciones_archivo FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M06','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M06','escribir',NULL));
CREATE POLICY ubicaciones_archivo_eliminacion ON operacion.ubicaciones_archivo FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M06','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.ubicaciones_archivo FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.ubicaciones_archivo FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX ubicaciones_archivo_organizacion_fecha_idx ON operacion.ubicaciones_archivo(organizacion_id,fecha_creacion);


ALTER TABLE operacion.registros_archivo ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.registros_archivo TO ejecucion_operativa;
CREATE POLICY registros_archivo_consulta ON operacion.registros_archivo FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M06','consultar',NULL));
CREATE POLICY registros_archivo_insercion ON operacion.registros_archivo FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M06','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY registros_archivo_actualizacion ON operacion.registros_archivo FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M06','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M06','escribir',NULL));
CREATE POLICY registros_archivo_eliminacion ON operacion.registros_archivo FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M06','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.registros_archivo FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.registros_archivo FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX registros_archivo_organizacion_fecha_idx ON operacion.registros_archivo(organizacion_id,fecha_creacion);


ALTER TABLE operacion.documentos_archivo ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.documentos_archivo TO ejecucion_operativa;
CREATE POLICY documentos_archivo_consulta ON operacion.documentos_archivo FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M06','consultar',NULL));
CREATE POLICY documentos_archivo_insercion ON operacion.documentos_archivo FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M06','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY documentos_archivo_actualizacion ON operacion.documentos_archivo FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M06','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M06','escribir',NULL));
CREATE POLICY documentos_archivo_eliminacion ON operacion.documentos_archivo FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M06','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.documentos_archivo FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.documentos_archivo FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX documentos_archivo_organizacion_fecha_idx ON operacion.documentos_archivo(organizacion_id,fecha_creacion);


ALTER TABLE operacion.movimientos_archivo ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT ON operacion.movimientos_archivo TO ejecucion_operativa;
CREATE POLICY movimientos_archivo_consulta ON operacion.movimientos_archivo FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M06','consultar',NULL));
CREATE POLICY movimientos_archivo_insercion ON operacion.movimientos_archivo FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M06','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE TRIGGER historial_inmutable BEFORE UPDATE OR DELETE ON operacion.movimientos_archivo FOR EACH ROW EXECUTE FUNCTION seguridad.impedir_modificacion_historica();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.movimientos_archivo FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX movimientos_archivo_organizacion_fecha_idx ON operacion.movimientos_archivo(organizacion_id,fecha_creacion);


ALTER TABLE operacion.prestamos_archivo ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE ON operacion.prestamos_archivo TO ejecucion_operativa;
CREATE POLICY prestamos_archivo_consulta ON operacion.prestamos_archivo FOR SELECT TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M06','consultar',NULL));
CREATE POLICY prestamos_archivo_insercion ON operacion.prestamos_archivo FOR INSERT TO ejecucion_operativa WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M06','escribir',NULL) AND usuario_creacion_id=seguridad.obtener_usuario_actual());

CREATE POLICY prestamos_archivo_actualizacion ON operacion.prestamos_archivo FOR UPDATE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M06','escribir',NULL)) WITH CHECK(seguridad.tiene_permiso(organizacion_id,'M06','escribir',NULL));
CREATE POLICY prestamos_archivo_eliminacion ON operacion.prestamos_archivo FOR DELETE TO ejecucion_operativa USING(seguridad.tiene_permiso(organizacion_id,'M06','escribir',NULL));
CREATE TRIGGER control_version BEFORE UPDATE ON operacion.prestamos_archivo FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

CREATE TRIGGER registro_auditoria AFTER INSERT OR UPDATE OR DELETE ON operacion.prestamos_archivo FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
CREATE INDEX prestamos_archivo_organizacion_fecha_idx ON operacion.prestamos_archivo(organizacion_id,fecha_creacion);


REVOKE DELETE ON operacion.registros_archivo FROM ejecucion_operativa;

-- Sistema de gestion operativa v0.6. Identificadores en espanol ASCII.

GRANT SELECT ON operacion.saldos_inventario,operacion.disponibilidad_inventario TO ejecucion_operativa;

REVOKE ALL ON ALL TABLES IN SCHEMA operacion FROM PUBLIC;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA operacion FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA operacion REVOKE ALL ON TABLES FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA operacion REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;
ALTER DEFAULT PRIVILEGES IN SCHEMA seguridad REVOKE EXECUTE ON FUNCTIONS FROM PUBLIC;

REVOKE INSERT,UPDATE,DELETE ON operacion.movimientos_inventario,operacion.asientos_inventario,operacion.bloqueos_inventario FROM ejecucion_operativa;
REVOKE DELETE ON operacion.movimientos_financieros,operacion.gastos_usuarios,operacion.jornadas_asistencia,operacion.visitas_deposito,operacion.registros_archivo FROM ejecucion_operativa;

-- Sistema de gestion operativa v0.6. Identificadores en espanol ASCII.

CREATE INDEX periodo_financiero ON operacion.movimientos_financieros(organizacion_id,fecha_movimiento,estado);
CREATE INDEX periodo_asistencia ON operacion.jornadas_asistencia(organizacion_id,usuario_id,fecha_laboral);
CREATE INDEX periodo_archivo ON operacion.movimientos_archivo(organizacion_id,fecha_operacion);
CREATE INDEX plazos_expedientes_pendientes ON operacion.plazos_expedientes(organizacion_id,fecha_limite) WHERE fecha_cumplimiento IS NULL;

-- Sistema de gestion operativa v0.6. Identificadores en espanol ASCII.


DO $$
DECLARE restriccion_actual record; columnas_indice text; nombre_indice text;
BEGIN
 FOR restriccion_actual IN SELECT restriccion_tabla.oid,restriccion_tabla.conrelid,restriccion_tabla.conkey,tabla_catalogo.relname FROM pg_constraint restriccion_tabla JOIN pg_class tabla_catalogo ON tabla_catalogo.oid=restriccion_tabla.conrelid WHERE restriccion_tabla.contype='f' AND restriccion_tabla.connamespace='operacion'::regnamespace LOOP
  SELECT string_agg(quote_ident(atributo_columna.attname),',' ORDER BY posicion_columna.ord) INTO columnas_indice FROM unnest(restriccion_actual.conkey) WITH ORDINALITY posicion_columna(attnum,ord) JOIN pg_attribute atributo_columna ON atributo_columna.attrelid=restriccion_actual.conrelid AND atributo_columna.attnum=posicion_columna.attnum;
  IF NOT EXISTS(SELECT 1 FROM pg_index partida_actual WHERE partida_actual.indrelid=restriccion_actual.conrelid AND partida_actual.indisvalid AND partida_actual.indpred IS NULL AND (partida_actual.indkey::smallint[])[0:cardinality(restriccion_actual.conkey)-1] @> restriccion_actual.conkey AND cardinality((partida_actual.indkey::smallint[])[0:cardinality(restriccion_actual.conkey)-1])=cardinality(restriccion_actual.conkey)) THEN
   nombre_indice:='fk_'||restriccion_actual.relname||'_'||substr(md5(columnas_indice),1,8);
   EXECUTE format('CREATE INDEX %I ON operacion.%I(%s)',nombre_indice,restriccion_actual.relname,columnas_indice);
  END IF;
 END LOOP;
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA seguridad FROM PUBLIC;

COMMIT;
