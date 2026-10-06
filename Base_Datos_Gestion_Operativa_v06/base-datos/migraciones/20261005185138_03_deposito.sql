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
