# 01 — Causa Raíz del Desajuste NVIDIA vs Anthropic (`HAL-077`, Bloque B1)

**Fecha:** 20 de noviembre de 2026  
**Archivos afectados:** [ai-provider-registry.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/integraciones-ia/infraestructura/ai-provider-registry.ts), [proveedores-ia.adaptadores.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/integraciones-ia/infraestructura/proveedores-ia.adaptadores.ts), [integraciones-ia.service.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/integraciones-ia/infraestructura/integraciones-ia.service.ts), [panel-integraciones-ia.tsx](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/app/(sistema)/configuracion/panel-integraciones-ia.tsx)

---

## 1. Problema Reportado y Causas Raíz

Antes de `HAL-077`:

1. **Soporte limitado a 3 proveedores legacy:** solo existían `google`, `openai` y `anthropic`; proveedores como **NVIDIA API Catalog / NIM** (`nvapi-...`), Groq o OpenRouter carecían de registro y adaptador dedicado.
2. **Falsos positivos en detección de formato/alias y riesgo de enrutamiento erróneo:** la detección local incluía palabras clave ambiguas cortas (`'o1'`, `'o3'`) sin límites de palabra ni verificación estricta entre formato `nvapi-...` (NVIDIA) vs `sk-ant-...` (Anthropic) vs alias administrativo.
3. **Validación cruzada insuficiente en simuladores e integraciones:** al introducir una clave `nvapi-...` o `SIM-VALID-NVIDIA-*` manteniendo seleccionado `anthropic` en UI, debía bloquearse la transmisión hacia Anthropic, mostrarse advertencia explícita de desajuste sin cambiar silenciosamente el selector del usuario y exigir confirmación o cambio explícito.

---

## 2. Solución Implementada

- **`AIProviderRegistry` (`REGEX_PREFIJOS` + alias exactos):**
  - Detección local precisa para `nvapi-[A-Za-z0-9_-]{20,}` (`nvidia`), `sk-ant-...` (`anthropic`), `AIza...` (`google`), `gsk_...` (`groq`), etc., con coincidencia por límite de palabra en alias cortos y remoción de `'o1'`/`'o3'`.
  - Retorna `DeteccionFormatoApiKeyDto` con `AdvertenciaDesajusteProveedorDto` (`hayDesajuste`, `origen`, `proveedorEsperado`, `nombreProveedorEsperado`, `mensaje`).
- **Bloqueo sin sobrescritura silenciosa:**
  - En UI ([panel-integraciones-ia.tsx](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/app/(sistema)/configuracion/panel-integraciones-ia.tsx)): el selector `select-v9-proveedor-credencial` **permanece en el proveedor elegido por el administrador** (p. ej. `anthropic`) y se muestra la alerta explícita de desajuste bloqueando el envío automático si no se cambia de proveedor o se confirma explícitamente.
  - En Backend ([integraciones-ia.service.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/integraciones-ia/infraestructura/integraciones-ia.service.ts) + `detectarMarcaProveedorSimulador` en `proveedores-ia.adaptadores.ts`): rechaza enviar una credencial `SIM-*` o prefijo `nvapi-*` contra otro proveedor incompatible (`HTTP 401 simulado` / `DESAJUSTE_PROVEEDOR_NO_CONFIRMADO`).

---

## 3. Verificación en Playwright

- **`B-MISMATCH` (`tests_playwright_hal077_centro_multiai.py`):** al ingresar credencial NVIDIA con `anthropic` seleccionado, `Selector permaneció en anthropic y validación bloqueada` → **PASS**.
- **`B-CROSS`:** envío cruzado NVIDIA contra endpoint/adaptador `anthropic` → `"Desajuste de proveedor detectado: esta clave controlada corresponde a NVIDIA y no coincide con ANTHROPIC (HTTP 401 simulado)."` → **PASS**.
