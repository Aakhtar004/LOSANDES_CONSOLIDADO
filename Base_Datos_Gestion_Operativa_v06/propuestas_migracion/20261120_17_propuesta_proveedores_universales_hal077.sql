-- =============================================================================
-- PROPUESTA DE MIGRACIÓN FUTURA HAL-077 (NO EJECUTADA EN BASE DE DATOS)
-- Proyecto: LOSANDES_CONSOLIDADO
-- Fecha: 2026-11-20
-- Propósito: Documentar la evolución del esquema de PostgreSQL 17 para soportar
-- múltiples proveedores universales (AIProviderRegistry - 33+ proveedores),
-- múltiples credenciales por proveedor, endpoints personalizados, parámetros
-- específicos y catálogo de modelos manuales en tablas normalizadas.
-- IMPORTANTE: Este archivo es una propuesta revisable; NO se ejecuta en HAL-077.
-- =============================================================================

BEGIN;

-- 1. Retirar restricción rígida de 3 proveedores en configuraciones_ia_organizacion
ALTER TABLE operacion.configuraciones_ia_organizacion
  DROP CONSTRAINT IF EXISTS configuraciones_ia_organizacion_proveedor_check;

ALTER TABLE operacion.configuraciones_ia_organizacion
  DROP CONSTRAINT IF EXISTS uq_config_ia_org_proveedor;

-- 2. Tabla normalizada para múltiples credenciales universales por organización/proveedor
CREATE TABLE IF NOT EXISTS operacion.credenciales_ia_organizacion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES seguridad.organizaciones(id) ON DELETE CASCADE,
  proveedor varchar(64) NOT NULL,
  nombre_proveedor varchar(120) NOT NULL,
  alias varchar(120) NOT NULL,
  prioridad integer NOT NULL DEFAULT 1,
  habilitado boolean NOT NULL DEFAULT true,
  credencial_cifrada text NOT NULL,
  vector_inicializacion text NOT NULL,
  etiqueta_autenticacion text NOT NULL,
  mascara_visible varchar(40) NOT NULL,
  modelo_principal varchar(180),
  endpoint_personalizado text,
  parametros_especificos jsonb NOT NULL DEFAULT '{}'::jsonb,
  headers_personalizados jsonb NOT NULL DEFAULT '{}'::jsonb,
  permitir_host_local boolean NOT NULL DEFAULT false,
  permitir_failover_otros_proveedores boolean NOT NULL DEFAULT true,
  protocolo_personalizado varchar(64),
  metodo_autenticacion varchar(64),
  limites jsonb NOT NULL DEFAULT '{}'::jsonb,
  consumo jsonb NOT NULL DEFAULT '{}'::jsonb,
  estado_conexion varchar(32) NOT NULL DEFAULT 'configurado',
  estado_salud varchar(48) NOT NULL DEFAULT 'validacion_pendiente',
  ultimo_mensaje_validacion text,
  fecha_ultima_validacion timestamptz,
  usuario_creacion_id uuid NOT NULL,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  usuario_modificacion_id uuid,
  fecha_modificacion timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cred_ia_org_prio
  ON operacion.credenciales_ia_organizacion (organizacion_id, prioridad ASC);

-- 3. Tabla para modelos personalizados / manuales por credencial
CREATE TABLE IF NOT EXISTS operacion.modelos_ia_manuales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES seguridad.organizaciones(id) ON DELETE CASCADE,
  credencial_id uuid NOT NULL REFERENCES operacion.credenciales_ia_organizacion(id) ON DELETE CASCADE,
  modelo_id varchar(180) NOT NULL,
  nombre varchar(200) NOT NULL,
  capacidades jsonb NOT NULL DEFAULT '[]'::jsonb,
  limite_contexto_tokens integer,
  fecha_creacion timestamptz NOT NULL DEFAULT now(),
  UNIQUE (credencial_id, modelo_id)
);

-- 4. Nota de migración segura RLS (mantener paridad con configuraciones_ia_organizacion):
-- Habilitar ROW LEVEL SECURITY + políticas SELECT (M03/M06 consultar) y ALL (M06 escribir/aprobar)
-- + triggers de auditoría en seguridad.eventos_auditoria con redacción de secretos.

ROLLBACK; -- Propuesta exclusivamente documental; cambiar a COMMIT solo tras revisión y respaldo.
