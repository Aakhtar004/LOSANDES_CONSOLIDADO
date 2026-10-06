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
