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

