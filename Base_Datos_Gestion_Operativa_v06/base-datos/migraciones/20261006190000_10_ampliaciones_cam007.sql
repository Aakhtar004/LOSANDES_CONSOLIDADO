-- Sistema de gestion operativa v0.7 · CAM 007
-- Ampliaciones de Notificaciones, Auditoria Integral y Seguridad

-- 1. Permisos y Esquemas
GRANT USAGE ON SCHEMA operacion, seguridad TO ejecucion_operativa;
GRANT USAGE ON SCHEMA operacion, seguridad TO ejecucion_autenticacion;

-- 2. Evolucion de la tabla de auditoria
ALTER TABLE seguridad.eventos_auditoria ALTER COLUMN organizacion_id DROP NOT NULL;
ALTER TABLE seguridad.eventos_auditoria ALTER COLUMN registro_id DROP NOT NULL;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='seguridad' AND table_name='eventos_auditoria' AND column_name='actor_tipo') THEN
    ALTER TABLE seguridad.eventos_auditoria ADD COLUMN actor_tipo text NOT NULL DEFAULT 'usuario' CHECK (actor_tipo IN ('usuario','sistema','proceso_automatico','externo'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='seguridad' AND table_name='eventos_auditoria' AND column_name='actor_tecnico') THEN
    ALTER TABLE seguridad.eventos_auditoria ADD COLUMN actor_tecnico text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='seguridad' AND table_name='eventos_auditoria' AND column_name='modulo') THEN
    ALTER TABLE seguridad.eventos_auditoria ADD COLUMN modulo text NOT NULL DEFAULT 'transversal' CHECK (modulo IN ('transversal','M00','M01','M02','M03','M04','M05','M06'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='seguridad' AND table_name='eventos_auditoria' AND column_name='entidad_tipo') THEN
    ALTER TABLE seguridad.eventos_auditoria ADD COLUMN entidad_tipo text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='seguridad' AND table_name='eventos_auditoria' AND column_name='entidad_clave') THEN
    ALTER TABLE seguridad.eventos_auditoria ADD COLUMN entidad_clave jsonb;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='seguridad' AND table_name='eventos_auditoria' AND column_name='accion') THEN
    ALTER TABLE seguridad.eventos_auditoria ADD COLUMN accion text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='seguridad' AND table_name='eventos_auditoria' AND column_name='resultado') THEN
    ALTER TABLE seguridad.eventos_auditoria ADD COLUMN resultado text NOT NULL DEFAULT 'exitoso' CHECK (resultado IN ('exitoso','rechazado','fallido'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='seguridad' AND table_name='eventos_auditoria' AND column_name='motivo') THEN
    ALTER TABLE seguridad.eventos_auditoria ADD COLUMN motivo text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='seguridad' AND table_name='eventos_auditoria' AND column_name='valores_anteriores') THEN
    ALTER TABLE seguridad.eventos_auditoria ADD COLUMN valores_anteriores jsonb;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='seguridad' AND table_name='eventos_auditoria' AND column_name='valores_posteriores') THEN
    ALTER TABLE seguridad.eventos_auditoria ADD COLUMN valores_posteriores jsonb;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='seguridad' AND table_name='eventos_auditoria' AND column_name='campos_redactados') THEN
    ALTER TABLE seguridad.eventos_auditoria ADD COLUMN campos_redactados text[] NOT NULL DEFAULT '{}';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='seguridad' AND table_name='eventos_auditoria' AND column_name='version_formato') THEN
    ALTER TABLE seguridad.eventos_auditoria ADD COLUMN version_formato integer NOT NULL DEFAULT 2;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS eventos_auditoria_org_fecha_idx ON seguridad.eventos_auditoria(organizacion_id, fecha_cambio DESC);
CREATE INDEX IF NOT EXISTS eventos_auditoria_entidad_idx ON seguridad.eventos_auditoria(entidad_tipo, fecha_cambio DESC);
CREATE INDEX IF NOT EXISTS eventos_auditoria_actor_idx ON seguridad.eventos_auditoria(usuario_actor_id, fecha_cambio DESC);

-- 3. Canal de Eventos de Seguridad e Intentos Fallidos
CREATE TABLE IF NOT EXISTS seguridad.eventos_seguridad (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  fecha_evento timestamptz NOT NULL DEFAULT now(),
  tipo text NOT NULL CHECK (tipo IN ('inicio_sesion','cierre_sesion','cambio_contrasena','bloqueo_cuenta','acceso_denegado','error_autenticacion')),
  resultado text NOT NULL CHECK (resultado IN ('exitoso','fallido','bloqueado')),
  actor_correo_protegido text,
  actor_usuario_id uuid REFERENCES seguridad.usuarios(id),
  ip_origen text,
  solicitud_id text,
  codigo_error text,
  metadatos_sanitizados jsonb NOT NULL DEFAULT '{}'
);

CREATE INDEX IF NOT EXISTS eventos_seguridad_fecha_idx ON seguridad.eventos_seguridad(fecha_evento DESC);
CREATE INDEX IF NOT EXISTS eventos_seguridad_correo_idx ON seguridad.eventos_seguridad(actor_correo_protegido, fecha_evento DESC);

GRANT SELECT, INSERT ON seguridad.eventos_seguridad TO ejecucion_autenticacion;
GRANT SELECT ON seguridad.eventos_seguridad TO ejecucion_operativa;

-- 4. Actualizacion de la funcion generica de auditoria con captura de diffs y redaccion de secretos
CREATE OR REPLACE FUNCTION seguridad.saneador_json_auditoria(p_json jsonb, OUT json_saneado jsonb, OUT campos_redactados text[])
LANGUAGE plpgsql IMMUTABLE AS $$
DECLARE
  clave text;
  lista_redactados text[] := '{}';
  resultado jsonb := p_json;
BEGIN
  IF p_json IS NULL THEN
    json_saneado := NULL;
    campos_redactados := '{}';
    RETURN;
  END IF;

  FOR clave IN SELECT jsonb_object_keys(p_json)
  LOOP
    IF clave IN ('hash_contrasena','hash_token','contrasena','token','secreto','clave_privada','firma_privada') THEN
      resultado := jsonb_set(resultado, ARRAY[clave], '"[REDACTADO]"'::jsonb);
      lista_redactados := array_append(lista_redactados, clave);
    END IF;
  END LOOP;

  json_saneado := resultado;
  campos_redactados := lista_redactados;
END $$;

CREATE OR REPLACE FUNCTION seguridad.registrar_cambio_auditoria() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE
  datos_registro jsonb;
  datos_anteriores jsonb;
  datos_registro_saneados jsonb;
  datos_anteriores_saneados jsonb;
  campos_cambiados text[];
  redactados_post text[];
  redactados_prev text[];
  todos_redactados text[];
  v_org_id uuid;
  v_modulo text := 'transversal';
  v_entidad_clave jsonb;
  v_registro_id uuid;
BEGIN
  datos_registro := CASE WHEN TG_OP='DELETE' THEN to_jsonb(OLD) ELSE to_jsonb(NEW) END;
  datos_anteriores := CASE WHEN TG_OP='UPDATE' THEN to_jsonb(OLD) ELSE NULL END;

  SELECT json_saneado, campos_redactados INTO datos_registro_saneados, redactados_post FROM seguridad.saneador_json_auditoria(datos_registro);
  IF datos_anteriores IS NOT NULL THEN
    SELECT json_saneado, campos_redactados INTO datos_anteriores_saneados, redactados_prev FROM seguridad.saneador_json_auditoria(datos_anteriores);
  ELSE
    datos_anteriores_saneados := NULL;
    redactados_prev := '{}';
  END IF;

  SELECT coalesce(array_agg(DISTINCT r),'{}') INTO todos_redactados FROM unnest(redactados_post || redactados_prev) AS r;

  IF TG_OP = 'INSERT' THEN
    SELECT coalesce(array_agg(nombre_campo),'{}') INTO campos_cambiados FROM jsonb_object_keys(datos_registro) nombre_campo;
  ELSIF TG_OP = 'UPDATE' THEN
    SELECT coalesce(array_agg(nombre_campo),'{}') INTO campos_cambiados FROM jsonb_object_keys(datos_registro) nombre_campo WHERE datos_registro->nombre_campo IS DISTINCT FROM datos_anteriores->nombre_campo;
  ELSE
    campos_cambiados := '{}';
  END IF;

  -- Determinar organizacion_id
  IF datos_registro ? 'organizacion_id' AND datos_registro->>'organizacion_id' IS NOT NULL THEN
    v_org_id := (datos_registro->>'organizacion_id')::uuid;
  ELSE
    v_org_id := seguridad.obtener_organizacion_actual();
  END IF;

  -- Determinar clave de entidad
  IF datos_registro ? 'id' AND datos_registro->>'id' IS NOT NULL THEN
    v_registro_id := (datos_registro->>'id')::uuid;
    v_entidad_clave := jsonb_build_object('id', datos_registro->>'id');
  ELSE
    v_registro_id := NULL;
    v_entidad_clave := datos_registro_saneados;
  END IF;

  -- Asignar modulo segun tabla
  IF TG_TABLE_NAME IN ('cuentas_financieras','categorias_financieras','movimientos_financieros','presupuestos','metas_financieras','aportes_metas') THEN
    v_modulo := 'M00';
  ELSIF TG_TABLE_NAME IN ('categorias_gastos','gastos_usuarios','decisiones_gastos') THEN
    v_modulo := 'M01';
  ELSIF TG_TABLE_NAME IN ('horarios_asistencia','asignaciones_horarios','excepciones_asistencia','dispositivos_vinculados','desafios_asistencia','jornadas_asistencia','correcciones_asistencia') THEN
    v_modulo := 'M02';
  ELSIF TG_TABLE_NAME IN ('almacenes','versiones_planos','niveles_edificio','niveles_planos','zonas','estanterias','ubicaciones','elementos_planos','reglas_zonas','categorias_productos','unidades_medida','propietarios_mercancia','productos','partidas_mercancia','movimientos_inventario','asientos_inventario','bloqueos_inventario') THEN
    v_modulo := 'M03';
  ELSIF TG_TABLE_NAME IN ('personas_acceso','vehiculos','autorizaciones_acceso','visitas_deposito') THEN
    v_modulo := 'M04';
  ELSIF TG_TABLE_NAME IN ('expedientes_aduaneros','actuaciones_expedientes','bloqueos_expedientes','documentos_expedientes','plazos_expedientes') THEN
    v_modulo := 'M05';
  ELSIF TG_TABLE_NAME IN ('ubicaciones_archivo','registros_archivo','documentos_archivo','movimientos_archivo','prestamos_archivo') THEN
    v_modulo := 'M06';
  ELSE
    v_modulo := 'transversal';
  END IF;

  INSERT INTO seguridad.eventos_auditoria(
    organizacion_id,
    usuario_actor_id,
    nombre_tabla,
    registro_id,
    operacion,
    solicitud_id,
    campos_modificados,
    actor_tipo,
    modulo,
    entidad_tipo,
    entidad_clave,
    accion,
    resultado,
    valores_anteriores,
    valores_posteriores,
    campos_redactados,
    version_formato
  )
  VALUES (
    v_org_id,
    seguridad.obtener_usuario_actual(),
    TG_TABLE_NAME,
    v_registro_id,
    TG_OP,
    current_setting('operacion.solicitud_id', true),
    campos_cambiados,
    CASE WHEN seguridad.obtener_usuario_actual() IS NOT NULL THEN 'usuario' ELSE 'sistema' END,
    v_modulo,
    TG_TABLE_NAME,
    v_entidad_clave,
    TG_OP,
    'exitoso',
    datos_anteriores_saneados,
    CASE WHEN TG_OP='DELETE' THEN NULL ELSE datos_registro_saneados END,
    todos_redactados,
    2
  );

  RETURN CASE WHEN TG_OP='DELETE' THEN OLD ELSE NEW END;
END $$;

-- Triggers de auditoria para tablas de seguridad y configuracion
DROP TRIGGER IF EXISTS auditoria_organizaciones ON operacion.organizaciones;
CREATE TRIGGER auditoria_organizaciones AFTER INSERT OR UPDATE OR DELETE ON operacion.organizaciones FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();

DROP TRIGGER IF EXISTS auditoria_usuarios ON seguridad.usuarios;
CREATE TRIGGER auditoria_usuarios AFTER INSERT OR UPDATE OR DELETE ON seguridad.usuarios FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();

DROP TRIGGER IF EXISTS auditoria_credenciales ON seguridad.credenciales_locales;
CREATE TRIGGER auditoria_credenciales AFTER INSERT OR UPDATE OR DELETE ON seguridad.credenciales_locales FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();

DROP TRIGGER IF EXISTS auditoria_sesiones ON seguridad.sesiones_usuarios;
CREATE TRIGGER auditoria_sesiones AFTER INSERT OR UPDATE OR DELETE ON seguridad.sesiones_usuarios FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();

DROP TRIGGER IF EXISTS auditoria_identidades_ext ON seguridad.identidades_externas;
CREATE TRIGGER auditoria_identidades_ext AFTER INSERT OR UPDATE OR DELETE ON seguridad.identidades_externas FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();

DROP TRIGGER IF EXISTS auditoria_membresias ON seguridad.membresias;
CREATE TRIGGER auditoria_membresias AFTER INSERT OR UPDATE OR DELETE ON seguridad.membresias FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();

DROP TRIGGER IF EXISTS auditoria_roles ON seguridad.roles;
CREATE TRIGGER auditoria_roles AFTER INSERT OR UPDATE OR DELETE ON seguridad.roles FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();

DROP TRIGGER IF EXISTS auditoria_roles_membresias ON seguridad.roles_membresias;
CREATE TRIGGER auditoria_roles_membresias AFTER INSERT OR UPDATE OR DELETE ON seguridad.roles_membresias FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();

DROP TRIGGER IF EXISTS auditoria_permisos_roles ON seguridad.permisos_roles;
CREATE TRIGGER auditoria_permisos_roles AFTER INSERT OR UPDATE OR DELETE ON seguridad.permisos_roles FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();

-- 5. Bandeja de Salida Transaccional de Notificaciones (Transactional Outbox)
CREATE TABLE IF NOT EXISTS operacion.eventos_pendientes_notificacion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  evento_origen_id uuid,
  tipo_evento text NOT NULL,
  modulo text NOT NULL CHECK(modulo IN ('transversal','M00','M01','M02','M03','M04','M05','M06')),
  severidad text NOT NULL CHECK(severidad IN ('informativa','advertencia','error','critica')),
  titulo text NOT NULL CHECK(length(trim(titulo))>0),
  mensaje text NOT NULL CHECK(length(trim(mensaje))>0),
  entidad_tipo text,
  entidad_clave jsonb,
  ruta_destino text,
  codigo_deduplicacion text,
  estado text NOT NULL DEFAULT 'pendiente' CHECK(estado IN ('pendiente','procesando','completado','fallido')),
  intentos integer NOT NULL DEFAULT 0 CHECK(intentos>=0),
  proximo_intento timestamptz NOT NULL DEFAULT now(),
  bloqueo_hasta timestamptz,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  fecha_procesado timestamptz
);

CREATE INDEX IF NOT EXISTS eventos_pendientes_notif_estado_idx ON operacion.eventos_pendientes_notificacion(estado, proximo_intento);

-- 6. Evolucion de Notificaciones Persistentes
DO $$ BEGIN
  -- Modificar columnas de la tabla existente si aplica
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='operacion' AND table_name='notificaciones' AND column_name='usuario_destinatario_id') THEN
    ALTER TABLE operacion.notificaciones ALTER COLUMN usuario_destinatario_id DROP NOT NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='operacion' AND table_name='notificaciones' AND column_name='usuario_creacion_id') THEN
    ALTER TABLE operacion.notificaciones ALTER COLUMN usuario_creacion_id DROP NOT NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='operacion' AND table_name='notificaciones' AND column_name='asunto') THEN
    ALTER TABLE operacion.notificaciones ALTER COLUMN asunto DROP NOT NULL;
  END IF;
  IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='operacion' AND table_name='notificaciones' AND column_name='contenido') THEN
    ALTER TABLE operacion.notificaciones ALTER COLUMN contenido DROP NOT NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='operacion' AND table_name='notificaciones' AND column_name='evento_origen_id') THEN
    ALTER TABLE operacion.notificaciones ADD COLUMN evento_origen_id uuid;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='operacion' AND table_name='notificaciones' AND column_name='modulo') THEN
    ALTER TABLE operacion.notificaciones ADD COLUMN modulo text NOT NULL DEFAULT 'transversal' CHECK(modulo IN ('transversal','M00','M01','M02','M03','M04','M05','M06'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='operacion' AND table_name='notificaciones' AND column_name='severidad') THEN
    ALTER TABLE operacion.notificaciones ADD COLUMN severidad text NOT NULL DEFAULT 'informativa' CHECK(severidad IN ('informativa','advertencia','error','critica'));
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='operacion' AND table_name='notificaciones' AND column_name='titulo') THEN
    ALTER TABLE operacion.notificaciones ADD COLUMN titulo text;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='operacion' AND table_name='notificaciones' AND column_name='asunto') THEN
      UPDATE operacion.notificaciones SET titulo = asunto WHERE titulo IS NULL;
    END IF;
    ALTER TABLE operacion.notificaciones ALTER COLUMN titulo SET NOT NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='operacion' AND table_name='notificaciones' AND column_name='mensaje') THEN
    ALTER TABLE operacion.notificaciones ADD COLUMN mensaje text;
    IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='operacion' AND table_name='notificaciones' AND column_name='contenido') THEN
      UPDATE operacion.notificaciones SET mensaje = contenido WHERE mensaje IS NULL;
    END IF;
    ALTER TABLE operacion.notificaciones ALTER COLUMN mensaje SET NOT NULL;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='operacion' AND table_name='notificaciones' AND column_name='entidad_tipo') THEN
    ALTER TABLE operacion.notificaciones ADD COLUMN entidad_tipo text;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='operacion' AND table_name='notificaciones' AND column_name='entidad_clave') THEN
    ALTER TABLE operacion.notificaciones ADD COLUMN entidad_clave jsonb;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_schema='operacion' AND table_name='notificaciones' AND column_name='codigo_deduplicacion') THEN
    ALTER TABLE operacion.notificaciones ADD COLUMN codigo_deduplicacion text;
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS notificaciones_org_fecha_idx ON operacion.notificaciones(organizacion_id, fecha_creacion DESC);
CREATE INDEX IF NOT EXISTS notificaciones_dedup_idx ON operacion.notificaciones(organizacion_id, codigo_deduplicacion);

-- 7. Tabla de Destinatarios de Notificaciones
CREATE TABLE IF NOT EXISTS operacion.destinatarios_notificaciones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  notificacion_id uuid NOT NULL,
  usuario_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  esta_leida boolean NOT NULL DEFAULT false,
  fecha_lectura timestamptz,
  esta_archivada boolean NOT NULL DEFAULT false,
  fecha_archivo timestamptz,
  fecha_entrega timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organizacion_id, notificacion_id, usuario_id),
  FOREIGN KEY (organizacion_id, notificacion_id) REFERENCES operacion.notificaciones(organizacion_id, id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS destinatarios_notif_usuario_idx ON operacion.destinatarios_notificaciones(organizacion_id, usuario_id, esta_leida, esta_archivada, fecha_entrega DESC);

-- 8. Preferencias de Notificaciones
CREATE TABLE IF NOT EXISTS operacion.preferencias_notificaciones (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  usuario_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  reglas_permitidas jsonb NOT NULL DEFAULT '{}',
  fecha_actualizacion timestamptz NOT NULL DEFAULT now(),
  UNIQUE (organizacion_id, usuario_id)
);

-- Triggers de auditoria para notificaciones
DROP TRIGGER IF EXISTS auditoria_notificaciones ON operacion.notificaciones;
CREATE TRIGGER auditoria_notificaciones AFTER INSERT OR UPDATE OR DELETE ON operacion.notificaciones FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();

DROP TRIGGER IF EXISTS auditoria_destinatarios_notif ON operacion.destinatarios_notificaciones;
CREATE TRIGGER auditoria_destinatarios_notif AFTER INSERT OR UPDATE OR DELETE ON operacion.destinatarios_notificaciones FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();

-- Permisos y Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON operacion.eventos_pendientes_notificacion TO ejecucion_operativa, conexion_operativa;
GRANT SELECT, INSERT, UPDATE, DELETE ON operacion.notificaciones TO ejecucion_operativa, conexion_operativa;
GRANT SELECT, INSERT, UPDATE, DELETE ON operacion.destinatarios_notificaciones TO ejecucion_operativa, conexion_operativa;
GRANT SELECT, INSERT, UPDATE, DELETE ON operacion.preferencias_notificaciones TO ejecucion_operativa, conexion_operativa;
GRANT SELECT, INSERT ON seguridad.eventos_auditoria TO ejecucion_operativa, conexion_operativa;

ALTER TABLE seguridad.eventos_auditoria ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS eventos_auditoria_consulta ON seguridad.eventos_auditoria;
CREATE POLICY eventos_auditoria_consulta ON seguridad.eventos_auditoria FOR SELECT TO ejecucion_operativa, conexion_operativa USING(true);
DROP POLICY IF EXISTS eventos_auditoria_insercion ON seguridad.eventos_auditoria;
CREATE POLICY eventos_auditoria_insercion ON seguridad.eventos_auditoria FOR INSERT TO ejecucion_operativa, conexion_operativa WITH CHECK(true);

ALTER TABLE operacion.notificaciones ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS notificaciones_consulta ON operacion.notificaciones;
CREATE POLICY notificaciones_consulta ON operacion.notificaciones FOR SELECT TO ejecucion_operativa, conexion_operativa USING(true);
DROP POLICY IF EXISTS notificaciones_insercion ON operacion.notificaciones;
CREATE POLICY notificaciones_insercion ON operacion.notificaciones FOR ALL TO ejecucion_operativa, conexion_operativa USING(true) WITH CHECK(true);

ALTER TABLE operacion.destinatarios_notificaciones ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS destinatarios_notif_consulta ON operacion.destinatarios_notificaciones;
CREATE POLICY destinatarios_notif_consulta ON operacion.destinatarios_notificaciones FOR ALL TO ejecucion_operativa, conexion_operativa USING(true) WITH CHECK(true);

DROP POLICY IF EXISTS operacion_membresias_sel ON seguridad.membresias;
CREATE POLICY operacion_membresias_sel ON seguridad.membresias FOR SELECT TO conexion_operativa, ejecucion_operativa USING(true);

DROP POLICY IF EXISTS operacion_roles_sel ON seguridad.roles;
CREATE POLICY operacion_roles_sel ON seguridad.roles FOR SELECT TO conexion_operativa, ejecucion_operativa USING(true);

DROP POLICY IF EXISTS operacion_roles_mem_sel ON seguridad.roles_membresias;
CREATE POLICY operacion_roles_mem_sel ON seguridad.roles_membresias FOR SELECT TO conexion_operativa, ejecucion_operativa USING(true);

DROP POLICY IF EXISTS operacion_permisos_sel ON seguridad.permisos_roles;
CREATE POLICY operacion_permisos_sel ON seguridad.permisos_roles FOR SELECT TO conexion_operativa, ejecucion_operativa USING(true);

DROP POLICY IF EXISTS operacion_usuarios_sel ON seguridad.usuarios;
CREATE POLICY operacion_usuarios_sel ON seguridad.usuarios FOR SELECT TO conexion_operativa, ejecucion_operativa USING(true);

