-- =============================================================================
-- MIGRACIÓN 14: REGISTRO UNIFICADO DE INFORMACIÓN GENERAL DE INGRESOS (M03-M06),
-- EXTRACCIÓN ASISTIDA DESDE PDF Y CONFIGURACIÓN SEGURA DE PROVEEDORES DE IA
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. ACTUALIZACIÓN DEL SANEADOR DE AUDITORÍA Y MAPEO DE MÓDULOS
-- -----------------------------------------------------------------------------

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
    IF clave IN (
      'hash_contrasena','hash_token','contrasena','token','secreto',
      'clave_privada','firma_privada','api_key','api_key_cifrada',
      'credencial_cifrada','vector_inicializacion','etiqueta_autenticacion'
    ) THEN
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

  IF datos_registro ? 'organizacion_id' AND datos_registro->>'organizacion_id' IS NOT NULL THEN
    v_org_id := (datos_registro->>'organizacion_id')::uuid;
  ELSE
    v_org_id := seguridad.obtener_organizacion_actual();
  END IF;

  IF datos_registro ? 'id' AND datos_registro->>'id' IS NOT NULL THEN
    v_registro_id := (datos_registro->>'id')::uuid;
    v_entidad_clave := jsonb_build_object('id', datos_registro->>'id');
  ELSE
    v_registro_id := NULL;
    v_entidad_clave := datos_registro_saneados;
  END IF;

  IF TG_TABLE_NAME IN ('cuentas_financieras','categorias_financieras','movimientos_financieros','presupuestos','metas_financieras','aportes_metas') THEN
    v_modulo := 'M00';
  ELSIF TG_TABLE_NAME IN ('categorias_gastos','gastos_usuarios','decisiones_gastos') THEN
    v_modulo := 'M01';
  ELSIF TG_TABLE_NAME IN ('horarios_asistencia','asignaciones_horarios','excepciones_asistencia','dispositivos_vinculados','desafios_asistencia','jornadas_asistencia','correcciones_asistencia') THEN
    v_modulo := 'M02';
  ELSIF TG_TABLE_NAME IN ('almacenes','versiones_planos','niveles_edificio','niveles_planos','zonas','estanterias','ubicaciones','elementos_planos','reglas_zonas','categorias_productos','unidades_medida','propietarios_mercancia','productos','partidas_mercancia','movimientos_inventario','asientos_inventario','bloqueos_inventario','asignaciones_cuadrantes_inventario') THEN
    v_modulo := 'M03';
  ELSIF TG_TABLE_NAME IN ('personas_acceso','vehiculos','autorizaciones_acceso','visitas_deposito') THEN
    v_modulo := 'M04';
  ELSIF TG_TABLE_NAME IN ('expedientes_aduaneros','actuaciones_expedientes','bloqueos_expedientes','documentos_expedientes','plazos_expedientes') THEN
    v_modulo := 'M05';
  ELSIF TG_TABLE_NAME IN ('ubicaciones_archivo','registros_archivo','documentos_archivo','movimientos_archivo','prestamos_archivo','expedientes_documentales','adjuntos_expedientes_documentales','informacion_general_ingresos','procesamientos_pdf_ingresos') THEN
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

-- -----------------------------------------------------------------------------
-- 2. FUENTE ÚNICA DE INFORMACIÓN GENERAL DE INGRESOS (M03 <-> M06)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS operacion.informacion_general_ingresos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  expediente_documental_id uuid REFERENCES operacion.expedientes_documentales(id) ON DELETE SET NULL,
  movimiento_operativo_id uuid REFERENCES operacion.movimientos_inventario(id) ON DELETE SET NULL,
  tipo_movimiento text NOT NULL DEFAULT 'ingreso' CHECK (tipo_movimiento IN ('ingreso', 'salida')),
  numero_declaracion text NOT NULL,
  numero_ingreso_operativo text,
  numero_manifiesto text,
  anio integer NOT NULL CHECK (anio >= 1980 AND anio <= 2100),
  fecha_registro date NOT NULL,
  fecha_ingreso_deposito date,
  cliente_id uuid REFERENCES operacion.propietarios_mercancia(id) ON DELETE SET NULL,
  cliente_nombre text NOT NULL,
  cliente_ruc text,
  procedencia text NOT NULL DEFAULT 'DEL EXTERIOR',
  lugar_ingreso text NOT NULL DEFAULT 'POR DEFINIR',
  via_transporte text,
  tipo_documento_transporte text,
  numero_documento_transporte text,
  forma_envio text,
  empresa_transportista text,
  placas_transporte jsonb NOT NULL DEFAULT '[]'::jsonb,
  deposito_franco_razon_social text,
  deposito_franco_direccion text,
  valor_fob_total numeric(16, 2),
  valor_seguro numeric(16, 2),
  valor_flete numeric(16, 2),
  valor_cif_total numeric(16, 2),
  descripcion_general_mercancia text,
  observaciones_generales text,
  origen_registro text NOT NULL DEFAULT 'manual'
    CHECK (origen_registro IN ('manual', 'pdf_asistido', 'pdf_ia_asistido', 'sincronizado_m03')),
  metadatos_extraccion jsonb NOT NULL DEFAULT '{}'::jsonb,
  version_fila integer NOT NULL DEFAULT 1,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  fecha_modificacion timestamptz NOT NULL DEFAULT now(),
  usuario_modificacion_id uuid REFERENCES seguridad.usuarios(id)
);

CREATE INDEX IF NOT EXISTS idx_info_gen_ing_org
  ON operacion.informacion_general_ingresos(organizacion_id, fecha_registro DESC);

CREATE INDEX IF NOT EXISTS idx_info_gen_ing_expediente
  ON operacion.informacion_general_ingresos(organizacion_id, expediente_documental_id);

CREATE INDEX IF NOT EXISTS idx_info_gen_ing_movimiento
  ON operacion.informacion_general_ingresos(organizacion_id, movimiento_operativo_id);

CREATE INDEX IF NOT EXISTS idx_info_gen_ing_declaracion
  ON operacion.informacion_general_ingresos(organizacion_id, numero_declaracion);

-- -----------------------------------------------------------------------------
-- 3. EXTENSIÓN DE EXPEDIENTES DOCUMENTALES Y MOVIMIENTOS DE INVENTARIO
-- -----------------------------------------------------------------------------

ALTER TABLE operacion.expedientes_documentales
  ADD COLUMN IF NOT EXISTS informacion_general_id uuid REFERENCES operacion.informacion_general_ingresos(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS numero_ingreso_operativo text,
  ADD COLUMN IF NOT EXISTS numero_manifiesto text,
  ADD COLUMN IF NOT EXISTS fecha_ingreso_deposito date,
  ADD COLUMN IF NOT EXISTS cliente_ruc text,
  ADD COLUMN IF NOT EXISTS via_transporte text,
  ADD COLUMN IF NOT EXISTS tipo_documento_transporte text,
  ADD COLUMN IF NOT EXISTS numero_documento_transporte text,
  ADD COLUMN IF NOT EXISTS forma_envio text,
  ADD COLUMN IF NOT EXISTS empresa_transportista text,
  ADD COLUMN IF NOT EXISTS placas_transporte jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS deposito_franco_razon_social text,
  ADD COLUMN IF NOT EXISTS deposito_franco_direccion text,
  ADD COLUMN IF NOT EXISTS valor_fob_total numeric(16, 2),
  ADD COLUMN IF NOT EXISTS valor_seguro numeric(16, 2),
  ADD COLUMN IF NOT EXISTS valor_flete numeric(16, 2),
  ADD COLUMN IF NOT EXISTS valor_cif_total numeric(16, 2),
  ADD COLUMN IF NOT EXISTS descripcion_general_mercancia text,
  ADD COLUMN IF NOT EXISTS origen_registro text NOT NULL DEFAULT 'manual'
    CHECK (origen_registro IN ('manual', 'pdf_asistido', 'pdf_ia_asistido', 'sincronizado_m03')),
  ADD COLUMN IF NOT EXISTS procesamiento_pdf_id uuid;

ALTER TABLE operacion.movimientos_inventario
  ADD COLUMN IF NOT EXISTS informacion_general_id uuid REFERENCES operacion.informacion_general_ingresos(id) ON DELETE SET NULL;

-- -----------------------------------------------------------------------------
-- 4. PROCESAMIENTOS Y BORRADORES DE EXTRACCIÓN DE PDF (M06)
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS operacion.procesamientos_pdf_ingresos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  nombre_original text NOT NULL,
  tipo_mime text NOT NULL DEFAULT 'application/pdf',
  tamano_bytes bigint NOT NULL CHECK (tamano_bytes > 0),
  huella_sha256 text NOT NULL,
  numero_paginas integer NOT NULL DEFAULT 1,
  ruta_temporal text NOT NULL,
  modo_extraccion text NOT NULL DEFAULT 'local'
    CHECK (modo_extraccion IN ('local', 'ia')),
  proveedor_ia text
    CHECK (proveedor_ia IS NULL OR proveedor_ia IN ('google', 'openai', 'anthropic')),
  modelo_ia text,
  consentimiento_ia_otorgado boolean NOT NULL DEFAULT false,
  estado text NOT NULL DEFAULT 'pendiente'
    CHECK (estado IN (
      'pendiente',
      'inspeccionando_pdf',
      'extrayendo_informacion',
      'procesando_ia',
      'validando',
      'requiere_revision',
      'listo_para_confirmar',
      'confirmado',
      'fallido',
      'cancelado'
    )),
  tipo_documento_detectado text,
  datos_extraidos jsonb NOT NULL DEFAULT '{}'::jsonb,
  trazabilidad_campos jsonb NOT NULL DEFAULT '{}'::jsonb,
  campos_pendientes jsonb NOT NULL DEFAULT '[]'::jsonb,
  advertencias jsonb NOT NULL DEFAULT '[]'::jsonb,
  errores jsonb NOT NULL DEFAULT '[]'::jsonb,
  expediente_confirmado_id uuid REFERENCES operacion.expedientes_documentales(id) ON DELETE SET NULL,
  documento_adjunto_id uuid REFERENCES operacion.documentos(id) ON DELETE SET NULL,
  expira_en timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),
  version_fila integer NOT NULL DEFAULT 1,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  fecha_modificacion timestamptz NOT NULL DEFAULT now(),
  usuario_modificacion_id uuid REFERENCES seguridad.usuarios(id)
);

CREATE INDEX IF NOT EXISTS idx_proc_pdf_ing_org
  ON operacion.procesamientos_pdf_ingresos(organizacion_id, fecha_creacion DESC);

CREATE INDEX IF NOT EXISTS idx_proc_pdf_ing_sha256
  ON operacion.procesamientos_pdf_ingresos(organizacion_id, huella_sha256);

-- -----------------------------------------------------------------------------
-- 5. CONFIGURACIÓN MULTIPROVEEDOR DE IA CON CIFRADO AUTENTICADO POR ORGANIZACIÓN
-- -----------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS operacion.configuraciones_ia_organizacion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES operacion.organizaciones(id),
  proveedor text NOT NULL CHECK (proveedor IN ('google', 'openai', 'anthropic')),
  nombre_proveedor text NOT NULL,
  habilitado boolean NOT NULL DEFAULT false,
  credencial_cifrada text,
  vector_inicializacion text,
  etiqueta_autenticacion text,
  mascara_visible text,
  modelo_seleccionado text,
  modelos_disponibles jsonb NOT NULL DEFAULT '[]'::jsonb,
  estado_conexion text NOT NULL DEFAULT 'sin_configurar'
    CHECK (estado_conexion IN ('sin_configurar', 'configurado', 'validado', 'error')),
  ultimo_mensaje_validacion text,
  fecha_ultima_validacion timestamptz,
  version_fila integer NOT NULL DEFAULT 1,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_creacion_id uuid NOT NULL REFERENCES seguridad.usuarios(id),
  fecha_modificacion timestamptz NOT NULL DEFAULT now(),
  usuario_modificacion_id uuid REFERENCES seguridad.usuarios(id),
  CONSTRAINT uq_config_ia_org_proveedor UNIQUE (organizacion_id, proveedor)
);

CREATE INDEX IF NOT EXISTS idx_config_ia_org
  ON operacion.configuraciones_ia_organizacion(organizacion_id, proveedor);

-- -----------------------------------------------------------------------------
-- 6. SINCRONIZACIÓN NO DESTRUCTIVA DE DATOS EXISTENTES (BACKFILL CANÓNICO)
-- -----------------------------------------------------------------------------

DO $$
DECLARE
  rec record;
  nuevo_info_id uuid;
BEGIN
  FOR rec IN
    SELECT ed.*
    FROM operacion.expedientes_documentales ed
    WHERE ed.informacion_general_id IS NULL
  LOOP
    INSERT INTO operacion.informacion_general_ingresos (
      organizacion_id,
      expediente_documental_id,
      movimiento_operativo_id,
      tipo_movimiento,
      numero_declaracion,
      numero_ingreso_operativo,
      numero_manifiesto,
      anio,
      fecha_registro,
      fecha_ingreso_deposito,
      cliente_id,
      cliente_nombre,
      cliente_ruc,
      procedencia,
      lugar_ingreso,
      via_transporte,
      tipo_documento_transporte,
      numero_documento_transporte,
      forma_envio,
      empresa_transportista,
      placas_transporte,
      deposito_franco_razon_social,
      deposito_franco_direccion,
      valor_fob_total,
      valor_seguro,
      valor_flete,
      valor_cif_total,
      descripcion_general_mercancia,
      observaciones_generales,
      origen_registro,
      usuario_creacion_id
    ) VALUES (
      rec.organizacion_id,
      rec.id,
      rec.movimiento_operativo_id,
      rec.tipo_movimiento,
      rec.numero_documento,
      COALESCE(rec.numero_ingreso_operativo, rec.numero_documento),
      rec.numero_manifiesto,
      rec.anio,
      rec.fecha_documento,
      rec.fecha_ingreso_deposito,
      rec.cliente_id,
      rec.cliente_nombre,
      rec.cliente_ruc,
      rec.procedencia,
      rec.lugar,
      rec.via_transporte,
      rec.tipo_documento_transporte,
      rec.numero_documento_transporte,
      rec.forma_envio,
      rec.empresa_transportista,
      COALESCE(rec.placas_transporte, '[]'::jsonb),
      rec.deposito_franco_razon_social,
      rec.deposito_franco_direccion,
      rec.valor_fob_total,
      rec.valor_seguro,
      rec.valor_flete,
      rec.valor_cif_total,
      rec.descripcion_general_mercancia,
      rec.observaciones,
      COALESCE(rec.origen_registro, 'manual'),
      rec.usuario_creacion_id
    ) RETURNING id INTO nuevo_info_id;

    UPDATE operacion.expedientes_documentales
    SET informacion_general_id = nuevo_info_id
    WHERE id = rec.id;
  END LOOP;
END $$;

-- -----------------------------------------------------------------------------
-- 7. PERMISOS, ROW-LEVEL SECURITY (RLS) Y TRIGGERS DE AUDITORÍA / VERSIÓN
-- -----------------------------------------------------------------------------

GRANT SELECT, INSERT, UPDATE, DELETE ON
  operacion.informacion_general_ingresos,
  operacion.procesamientos_pdf_ingresos,
  operacion.configuraciones_ia_organizacion
TO ejecucion_operativa;

ALTER TABLE operacion.informacion_general_ingresos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_sel_info_gen_ing ON operacion.informacion_general_ingresos;
CREATE POLICY p_sel_info_gen_ing ON operacion.informacion_general_ingresos
  FOR SELECT TO ejecucion_operativa
  USING (
    seguridad.tiene_permiso(organizacion_id, 'M06', 'consultar', NULL)
    OR seguridad.tiene_permiso(organizacion_id, 'M03', 'consultar', NULL)
  );

DROP POLICY IF EXISTS p_mod_info_gen_ing ON operacion.informacion_general_ingresos;
CREATE POLICY p_mod_info_gen_ing ON operacion.informacion_general_ingresos
  FOR ALL TO ejecucion_operativa
  USING (
    seguridad.tiene_permiso(organizacion_id, 'M06', 'escribir', NULL)
    OR seguridad.tiene_permiso(organizacion_id, 'M03', 'escribir', NULL)
  )
  WITH CHECK (
    seguridad.tiene_permiso(organizacion_id, 'M06', 'escribir', NULL)
    OR seguridad.tiene_permiso(organizacion_id, 'M03', 'escribir', NULL)
  );

ALTER TABLE operacion.procesamientos_pdf_ingresos ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_sel_proc_pdf_ing ON operacion.procesamientos_pdf_ingresos;
CREATE POLICY p_sel_proc_pdf_ing ON operacion.procesamientos_pdf_ingresos
  FOR SELECT TO ejecucion_operativa
  USING (seguridad.tiene_permiso(organizacion_id, 'M06', 'consultar', NULL));

DROP POLICY IF EXISTS p_mod_proc_pdf_ing ON operacion.procesamientos_pdf_ingresos;
CREATE POLICY p_mod_proc_pdf_ing ON operacion.procesamientos_pdf_ingresos
  FOR ALL TO ejecucion_operativa
  USING (seguridad.tiene_permiso(organizacion_id, 'M06', 'escribir', NULL))
  WITH CHECK (seguridad.tiene_permiso(organizacion_id, 'M06', 'escribir', NULL));

ALTER TABLE operacion.configuraciones_ia_organizacion ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS p_sel_config_ia_org ON operacion.configuraciones_ia_organizacion;
CREATE POLICY p_sel_config_ia_org ON operacion.configuraciones_ia_organizacion
  FOR SELECT TO ejecucion_operativa
  USING (
    seguridad.tiene_permiso(organizacion_id, 'M06', 'consultar', NULL)
    OR seguridad.tiene_permiso(organizacion_id, 'M03', 'consultar', NULL)
  );

DROP POLICY IF EXISTS p_mod_config_ia_org ON operacion.configuraciones_ia_organizacion;
CREATE POLICY p_mod_config_ia_org ON operacion.configuraciones_ia_organizacion
  FOR ALL TO ejecucion_operativa
  USING (
    seguridad.tiene_permiso(organizacion_id, 'M06', 'aprobar', NULL)
    OR seguridad.tiene_permiso(organizacion_id, 'M06', 'escribir', NULL)
  )
  WITH CHECK (
    seguridad.tiene_permiso(organizacion_id, 'M06', 'aprobar', NULL)
    OR seguridad.tiene_permiso(organizacion_id, 'M06', 'escribir', NULL)
  );

-- Triggers de versión y auditoría
DROP TRIGGER IF EXISTS control_version ON operacion.informacion_general_ingresos;
CREATE TRIGGER control_version
  BEFORE UPDATE ON operacion.informacion_general_ingresos
  FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

DROP TRIGGER IF EXISTS registro_auditoria ON operacion.informacion_general_ingresos;
CREATE TRIGGER registro_auditoria
  AFTER INSERT OR UPDATE OR DELETE ON operacion.informacion_general_ingresos
  FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();

DROP TRIGGER IF EXISTS control_version ON operacion.procesamientos_pdf_ingresos;
CREATE TRIGGER control_version
  BEFORE UPDATE ON operacion.procesamientos_pdf_ingresos
  FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

DROP TRIGGER IF EXISTS registro_auditoria ON operacion.procesamientos_pdf_ingresos;
CREATE TRIGGER registro_auditoria
  AFTER INSERT OR UPDATE OR DELETE ON operacion.procesamientos_pdf_ingresos
  FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();

DROP TRIGGER IF EXISTS control_version ON operacion.configuraciones_ia_organizacion;
CREATE TRIGGER control_version
  BEFORE UPDATE ON operacion.configuraciones_ia_organizacion
  FOR EACH ROW EXECUTE FUNCTION seguridad.incrementar_version_fila();

DROP TRIGGER IF EXISTS registro_auditoria ON operacion.configuraciones_ia_organizacion;
CREATE TRIGGER registro_auditoria
  AFTER INSERT OR UPDATE OR DELETE ON operacion.configuraciones_ia_organizacion
  FOR EACH ROW EXECUTE FUNCTION seguridad.registrar_cambio_auditoria();
