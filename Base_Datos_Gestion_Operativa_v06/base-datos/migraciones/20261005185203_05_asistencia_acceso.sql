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
