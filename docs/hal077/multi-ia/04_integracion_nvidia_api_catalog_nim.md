# 04 — Integración de NVIDIA API Catalog / NIM (`HAL-077`)

**Adaptador dedicado:** `AdaptadorNvidia` en [proveedores-ia.adaptadores.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/integraciones-ia/infraestructura/proveedores-ia.adaptadores.ts)  
**Registro:** `nvidia` (Cloud Catalog) y `nvidia-nim` (NIM autohospedado) en [ai-provider-registry.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/integraciones-ia/infraestructura/ai-provider-registry.ts)  
**Evidencia visual:** [multiia_nvidia_validada.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal077/multi-ia/evidencias/multiia_nvidia_validada.png)

---

## 1. Configuración y Contrato del Adaptador NVIDIA

- **Endpoint base oficial:** `https://integrate.api.nvidia.com/v1` (`permiteHostLocal: false` en `nvidia`; mientras `nvidia-nim` permite `http://127.0.0.1:8000/v1` cuando el administrador autoriza host local explícitamente).
- **Detección de formato:** prefijo `nvapi-[A-Za-z0-9_-]{20,}` y alias `nvidia`, `nim`, `nemotron` mapeados sin ambigüedad.
- **Descubrimiento de modelos (`GET /v1/models`):** consulta real con `Bearer <apiKey>`, normalización en `CatalogoModelosIA` con capacidades y desarrollador, y aviso honesto `"Saldo externo no disponible para consulta automática"`.
- **Chat y extracción (`POST /v1/chat/completions`):** implementado en `AdaptadorNvidia` usando `peticionHttpsJson` con validación anti-SSRF, sanitización de cabeceras y redacción de secretos.

---

## 2. Verificaciones Playwright (`resumen_hal077_multiai.json`)

- **`B-MISMATCH`:** al introducir clave NVIDIA mientras `anthropic` está seleccionado, el sistema conserva `anthropic` en UI, advierte del desajuste hacia NVIDIA y bloquea envío cruzado.
- **`B-NVIDIA`:** registro completo con validación y recarga `F5` → `"Validada: Conexión verificada correctamente con NVIDIA. 3 modelos compatibles disponibles. — Saldo externo no disponible"`.
- **`B-CROSS`:** envío forzado contra Anthropic bloqueado → `"Desajuste de proveedor detectado: esta clave controlada corresponde a NVIDIA y no coincide con ANTHROPIC (HTTP 401 simulado)."`.
- **`B-SSRF` (`local_en_cloud_nativo`):** intento de usar `http://localhost:8000/v1` con `nvidia` (cloud) y `permitirHostLocal: true` rechazado con `HTTP 400`.
