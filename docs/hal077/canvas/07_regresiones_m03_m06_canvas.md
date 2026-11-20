# 07 — Análisis de Regresiones M03 y M06 tras Canvas `HAL-077`

**Fecha:** 20 de noviembre de 2026  
**Suites de regresión ejecutadas secuencialmente tras el último cambio (`47f5f42` / `f432e19`)**

---

## 1. Resumen de Ejecución en Chromium Real

| Suite Ejecutada | Resultado Observado | Verificaciones Clave Comprobadas |
|---|---|---|
| `tests_playwright_correcciones_post_v07.py` | **24/24 APROBADOS** (`0` fallidos, `Exit 0`) | Pliegue M03 (`#v4MapCanvas`), GPS unificado, contornos SC (`196` estiba / `490` maniobra), `#cadMinimap` fijo, M06 solo ingreso en alta, bloqueos post-salida (`HTTP 400`), `0` `alert()`, `TEST-PW-P01-61641` intacto en BD, `0` consola/HTTP 5xx. |
| `tests_playwright_v09_inteligencia_espacial_multi_ia.py` | **20/20 APROBADOS** (`Exit 0`) | M03 `#v4MapCanvas` en `y = 405.2 px <= 420 px`, SC `53.90 m²` CAD vs `49.00 m²` (`196` celdas), `#modeMeasure` solo lectura, buscador `3 × 4 m`, ciclo 14 pasos M06↔M03↔Asistente↔PDF y **0 tarjetas KPI en `/archivo-documental`**. |
| `tests_playwright_hal073_asistente_flotante_ia.py` | **45/45 APROBADOS** (`Exit 0`, mediana `226.0 ms`) | Botón flotante global en M00–M08/Inicio/Auditoría/Config IA, `0` tarjetas KPI en M06, transparencia de modelo activo/inactivo, redimensionamiento `S/M/L` + arrastre y matriz completa de failover/respaldo local. |
| `tests_playwright_hal075_precision_10cm.py` | **APROBADO** (`Exit 0`) | `ALM-LOA-COMPLEJO` `59 × 71 m` (`16,756` celdas `0.50 m`), `Control 10cm = True`, M03 en producción operando a `0.50 m` y `59.9 FPS p50` (`16.70 ms p95`). |
| `tests_playwright_hal076_canvas_v11.py` | **3/3 PASOS APROBADOS** (`34.26 s`, `Exit 0`) | Geometría 10 cm (1 ocupada / 24 libres de 25), benchmark 1M (`CANVAS2D_V11` `29.9 FPS` vs `CANVAS2D` `20.0 FPS`) y HUD V11 en M03 (`FPS=60.0 FPS`, `FrameTime=10.10 ms`, `DrawCalls=48`). |

---

## 2. Cumplimiento de Decisiones Funcionales Irreversibles

- **M06 sin KPI:** confirmado `0` tarjetas KPI en `v09` (`V09-G00`) y `hal073` (`A14`).
- **Ocupación `#efb151` vs GPS `#2563eb`:** verificada en `post_v07`, `v09` y `hal077_canvas`.
- **SC (`53.90 m²` vs `49.00 m²` / `196` celdas) y RN-08:** preservados sin regresión en PostgreSQL y UI.
