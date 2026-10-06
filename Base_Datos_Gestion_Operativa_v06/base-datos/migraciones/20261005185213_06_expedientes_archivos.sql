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
