# 05 — Catálogo de Modelos, Caché, Capacidades y Modelos Manuales (`HAL-077`, Bloque B4)

**Archivo principal:** [catalogo-modelos-ia.service.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/integraciones-ia/infraestructura/catalogo-modelos-ia.service.ts)  
**Endpoint manual:** `POST /api/v1/configuracion/integraciones-ia/credenciales/:id/modelos-personalizados` en [integraciones-ia.controller.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/integraciones-ia/presentacion/integraciones-ia.controller.ts)

---

## 1. Normalización de Modelos y 12 Capacidades

`CatalogoModelosIA` estandariza modelos descubiertos dinámicamente y manuales bajo `ModeloCatalogoNormalizado`:

- **Atributos normalizados:** `id`, `nombre`, `desarrollador`, `proveedor`, `origenCatalogo` (`api_remota`, `simulador`, `manual`), `recomendado`, `obsoleto`, `contextoMaximo`, `descripcion`, `estado`.
- **12 capacidades normalizadas (`CapacidadesNormalizadasModeloIa`):**
  `chat`, `razonamiento`, `vision`, `analisis_documental`, `embeddings`, `reranking`, `audio`, `transcripcion`, `imagenes`, `streaming`, `tool_calling`, `structured_outputs`.
- **Caché con TTL (`TTL_CACHE_CATALOGO_MS = 5 * 60 * 1000` ms = 5 minutos):** reduce llamadas repetidas a `/models` entre cambios de pestaña e invalidable tras registro/revalidación.

---

## 2. Manejo Honesto de Catálogo Remoto Vacío y Modelos Manuales

Cuando un endpoint compatible (o Perplexity/Custom) responde sin listado remoto (`estadoCatalogo = 'vacio_remoto'`), el sistema:

1. Muestra el estado transparente sin inventar modelos falsos (`SIM-EMPTY-CATALOG-*`).
2. Permite al administrador registrar modelos manuales directamente desde la pestaña `Modelos` (`form-registrar-modelo-manual`, `select-credencial-modelo-manual`, `input-modelo-manual-id`, `btn-agregar-modelo-manual`) fusionándolos mediante `combinarConModelosManuales`.

---

## 3. Evidencia Verificada (`B-MANUAL`)

En `tests_playwright_hal077_centro_multiai.py`: alta de credencial `custom` con `SIM-EMPTY-CATALOG-CUSTOM-01` → `estadoCatalogo == 'vacio_remoto'`, registro en UI del modelo manual `mi-modelo-manual-70b`, recarga `F5` y verificación de persistencia visual en pestaña Modelos → **PASS**.
