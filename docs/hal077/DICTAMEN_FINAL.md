# Dictamen Final Independiente — HAL-077

**Fecha de emisión:** 20 de noviembre de 2026  
**Rama consolidada:** `feature/hal077-zoom-marcado-multiai-v01` (creada desde `feature/m03-canvas-cad-optimizado-v11` @ `e5fae10`)  
**Alcance evaluado:** Bloque A (Canvas CAD V11 — Zoom anclado al cursor, Marcado submétrico 10 cm y Preservación visual V10/V11) y Bloque B (Centro Multi-IA Universal — Desajuste NVIDIA/Anthropic, `AIProviderRegistry` de 33 proveedores, NVIDIA NIM, Catálogo de Modelos/Manuales, Anti-SSRF, Circuit Breaker/Failover y RBAC/Asistente solo lectura).

---

## 1. Matriz de Cumplimiento Verificado

| Bloque | Requisito / Criterio | Estado | Evidencia Real Verificada |
|---|---|---|---|
| **A1** | Zoom continuo anclado al cursor `<= 1.0 px` CSS (1, 10, 30 LOD, 100 ráfaga, rápido, esquina, post-pan, DPR `1.0/1.25/1.5/2.0` + CAD `#floorCanvas`) | **Cumplido** | `tests_playwright_hal077_canvas_zoom_marcado.py` (`f432e19`): `29/29 PASS` con `maxAttrErr = 0.0` y `geomErrPx <= 0.0004 px` CSS. |
| **A2** | Marcado submétrico configurable `1×1..5×5` (`10×10 cm`), rechazo atómico e independencia entre pisos | **Cumplido con limitación BD** | Selección `2×2` (`4 micro`, `0.04 m²`), rechazos atómicos en borde/pasillo/ocupada e independencia `Piso 1 ↔ Piso 2` verificados en Chromium. **Limitación:** selección experimental geométrica local; persistencia BD oficial sigue en `0,50 × 0,50 m`. |
| **A3** | Preservación exacta de colores `TYPES`, ocupación ámbar `#efb151` y GPS `#2563eb` entre V10 y V11 | **Cumplido** | Pixel-a-pixel idéntico en `#v4MapCanvas` (`563×662 px`: `azulEstiba=26822`, `ambarOcup=96`, `grisPlano=127`). |
| **A4** | Benchmark `25k / 100k / 300k / 1M` con `ControladorCamaraCadV11` y sin regresiones `HAL-075`/`HAL-076` | **Cumplido** | `:5174` `59.9 FPS` en las 4 densidades (`16.7–16.8 ms p95`); `hal076` HUD `60.0 FPS` / `10.10 ms` / `48 DrawCalls`. |
| **B1** | Causa raíz y bloqueo de desajuste NVIDIA vs Anthropic sin sobrescritura silenciosa | **Cumplido** | `B-MISMATCH` y `B-CROSS` PASS (`Selector permaneció en anthropic` y `HTTP 401 simulado`). |
| **B2** | Registro extensible `AIProviderRegistry` (33 proveedores) + adaptadores universales + NVIDIA NIM | **Cumplido con limitación externa** | `B-CAT` (`33` proveedores), `B-NVIDIA` y `B-MULTI` PASS. Adaptadores HTTP productivos implementados para los 33; verificación externa en vivo realizada solo en Google Gemini (`"gemini 1"`), resto validado mediante simuladores `SIM-*`. |
| **B3–B5** | `CatalogoModelosIA` (caché 5 min, 12 capacidades), catálogo remoto vacío + modelo manual `F5` y rediseño UX Centro Multi-IA | **Cumplido** | `B-MANUAL` (`mi-modelo-manual-70b` persistido tras `F5`), buscador, chips, campos dinámicos y 16 métricas locales intactas. |
| **B6–B8** | Anti-SSRF (metadata/IPs privadas/file/headers), RBAC `403`, failover autorizado vs bloqueado, Circuit Breaker y Asistente solo lectura | **Cumplido** | `B-SSRF` (6/6 `HTTP 400`), `B-FAILOVER-ON` (`Groq`), `B-FAILOVER-OFF` (degradación local), `B-RBAC` (`403` Operador, sin fuga de secretos) y `"gemini 1"` (`AQ.…••••••••0rQg`) intacta. |
| **C** | Regresiones globales M03–M06, Asistente y Design System (ejecución secuencial real) | **Cumplido** | `post_v07` (`24/24`), `v09` (`20/20`), `hal073` (`45/45`), `hal075` (`Exit 0`), `hal076` (`3/3`), `0` tarjetas KPI en M06. |

---

## 2. Separación Honesta de Alcance y Evidencias

1. **Validado en vivo contra proveedor externo vs simulado (`SIM-*`):**
   - **En vivo (`google`):** credencial real `"gemini 1"` (`AQ.…••••••••0rQg`, `habilitado = t`, `estado_conexion = validado`) verificada e intacta en PostgreSQL; catálogo real listado (`31` modelos en `hal073` `D00`) y sondeo real de generación reporta honestamente `HTTP 402 · RESOURCE_EXHAUSTED` mientras la cuenta prepago no tenga saldo.
   - **Controlado (`SIM-*` + adaptadores HTTP productivos):** NVIDIA, Anthropic, Groq, OpenRouter, Ollama local, Azure OpenAI y Custom vacío fueron probados extremo a extremo en Chromium y API mediante claves controladas `SIM-*`. No se dispuso de claves pagadas reales para los 33 proveedores ni de credenciales OAuth/IAM empresariales para `amazon-bedrock` y `google-vertex`.
2. **Modelo 10 cm experimental vs PostgreSQL 50 cm & Propuesta DDL 17:**
   - En M03, la selección `1×1..5×5` valida límites, pasillos, puertas, ocupación y pisos a granularidad de `10 cm` en memoria local del visor (`MarcadorSubmetrico10cm`); la persistencia oficial en PostgreSQL sigue siendo a `50 cm`.
   - El soporte Multi-IA de `33` proveedores en esta entrega opera sin DDL sobre BD viva usando bóveda cifrada retrocompatible (`configuracionesUniversales` en fila `'openai'`) para proteger `"gemini 1"`, dejando redactada sin ejecutar la propuesta `propuestas_migracion/20261120_17_propuesta_proveedores_universales_hal077.sql`.

---

## 3. Veredictos Independientes

- **Canvas CAD (Bloque A): APROBADO CON LIMITACIONES**  
  Anclaje de zoom al cursor verificado `<= 0.0004 px` CSS en DPR `1.0/1.25/1.5/2.0`, marcado `10 cm` `1×1..5×5` con rechazo atómico e independencia por piso, igualdad pixel-a-pixel V10/V11 y benchmark `59.9 FPS` hasta `1M` celdas; con limitación declarada de persistencia oficial en BD aún a cuadrante `0,50 m`.

- **Centro Multi-IA (Bloque B): APROBADO CON LIMITACIONES**  
  Corregido desajuste NVIDIA/Anthropic sin sobrescritura ni fugas, catálogo extensible de `33` proveedores con adaptador NVIDIA NIM, modelos manuales, Anti-SSRF síncrono+DNS, Circuit Breaker, política estricta `permitirFailoverHaciaOtrosProveedores` y RBAC `403` verificados `10/10` en Chromium preservando `"gemini 1"` (`AQ.…••••••••0rQg`); con limitación declarada de validación externa mediante `SIM-*` a falta de credenciales pagadas reales en los 32 proveedores adicionales y propuesta SQL 17 sin ejecutar.

- **Integración Global (Bloques A + B + M03–M06): APROBADO CON LIMITACIONES**  
  Desacoplamiento completo entre bloques y **cero regresiones** en las `7` suites Playwright ejecutadas tras las ediciones finales (`hal077_canvas`, `hal077_multiai`, `post_v07` `24/24`, `v09` `20/20`, `hal073` `45/45`, `hal075`, `hal076` `3/3`), M06 con `0` tarjetas KPI y sin cambios destructivos ni secretos en código.
