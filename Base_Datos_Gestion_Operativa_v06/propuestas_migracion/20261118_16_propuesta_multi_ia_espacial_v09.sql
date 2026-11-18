-- =============================================================================
-- PROPUESTA DE MIGRACIÓN V09 (NO APLICADA AUTOMÁTICAMENTE A BD OPERATIVA)
-- Proyecto: Sistema de Gestión Operativa — Los Andes de América
-- Propósito: Normalización relacional multi-credencial IA, prioridades 1..N,
--            presupuestos/límites locales, bitácora de failover y asistente
--            logístico. Compatibilidad garantizada en V09 mediante proyección
--            cifrada retrocompatible sobre operacion.configuraciones_ia_organizacion.
-- Nota:      No incluida en manifiesto.json por restricción operativa V09;
--            revisar y ejecutar con respaldo previo cuando el usuario apruebe DDL.
-- =============================================================================

BEGIN;

-- 1. Credenciales Multi-IA por organización (soporta N API keys por proveedor)
CREATE TABLE IF NOT EXISTS operacion.credenciales_ia_organizacion (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES seguridad.organizaciones(id),
  proveedor text NOT NULL CHECK (proveedor IN ('google', 'openai', 'anthropic')),
  alias text NOT NULL,
  credencial_cifrada text NOT NULL,
  vector_inicializacion text NOT NULL,
  etiqueta_autenticacion text NOT NULL,
  mascara_visible text NOT NULL,
  modelo_principal text,
  modelos_alternativos jsonb NOT NULL DEFAULT '[]'::jsonb,
  modelos_deshabilitados jsonb NOT NULL DEFAULT '[]'::jsonb,
  modelos_disponibles jsonb NOT NULL DEFAULT '[]'::jsonb,
  prioridad integer NOT NULL CHECK (prioridad >= 1),
  habilitado boolean NOT NULL DEFAULT true,
  autorizado_datos_empresariales boolean NOT NULL DEFAULT false,
  funciones_autorizadas jsonb NOT NULL DEFAULT '["chatbot","extraccion_m06"]'::jsonb,
  estado_salud text NOT NULL DEFAULT 'validacion_pendiente',
  enfriamiento_hasta timestamp with time zone,
  limites_locales jsonb NOT NULL DEFAULT '{}'::jsonb,
  consumo_acumulado jsonb NOT NULL DEFAULT '{}'::jsonb,
  ultimo_error text,
  fecha_ultima_validacion timestamp with time zone,
  usuario_creacion_id uuid REFERENCES seguridad.usuarios(id),
  usuario_modificacion_id uuid REFERENCES seguridad.usuarios(id),
  fecha_creacion timestamp with time zone NOT NULL DEFAULT now(),
  fecha_modificacion timestamp with time zone NOT NULL DEFAULT now(),
  version_fila integer NOT NULL DEFAULT 1,
  CONSTRAINT uq_credenciales_ia_org_prioridad UNIQUE (organizacion_id, prioridad) DEFERRABLE INITIALLY DEFERRED
);

-- 2. Eventos de uso, failover, recuperación y auditoría IA (sin secretos)
CREATE TABLE IF NOT EXISTS operacion.eventos_orquestacion_ia (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  organizacion_id uuid NOT NULL REFERENCES seguridad.organizaciones(id),
  credencial_id uuid REFERENCES operacion.credenciales_ia_organizacion(id) ON DELETE SET NULL,
  categoria text NOT NULL CHECK (categoria IN ('administrativo', 'operativo')),
  tipo_evento text NOT NULL,
  proveedor text,
  modelo text,
  actor_id uuid REFERENCES seguridad.usuarios(id),
  resultado text NOT NULL,
  latencia_ms integer,
  tokens_entrada integer,
  tokens_salida integer,
  costo_estimado_usd numeric(12,6),
  detalle text NOT NULL,
  fecha_evento timestamp with time zone NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS ix_eventos_ia_org_fecha
  ON operacion.eventos_orquestacion_ia (organizacion_id, fecha_evento DESC);

-- 3. Habilitar Row-Level Security coherente con el monolito multi-organización
ALTER TABLE operacion.credenciales_ia_organizacion ENABLE ROW LEVEL SECURITY;
ALTER TABLE operacion.eventos_orquestacion_ia ENABLE ROW LEVEL SECURITY;

-- Nota RLS recomendada:
--   - SELECT / INSERT / UPDATE / DELETE en credenciales_ia_organizacion restringido
--     al rol administrativo de la organización activa en app.organizacion_id.
--   - Lectura de disponibilidad de modelos sin columnas cifradas para el rol operativo.
--   - Trigger de auditoría seguridad.registrar_auditoria() sobre ambos objetos
--     conservando la redacción automática de credencial_cifrada -> [REDACTADO].

COMMIT;
