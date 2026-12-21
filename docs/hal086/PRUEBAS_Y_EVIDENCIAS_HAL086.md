# HAL-086 — Pruebas Playwright, Evidencias y Resultados

**Rama:** `feature/hal086-mapas-almacenes-v8-10cm`
**Fecha:** 21 de diciembre de 2026
**Suite:** [`tests_playwright_hal086_mapas_almacenes_v8_10cm.py`](file:///d:/PY_LOSANDES_CONSOLIDADO/tests_playwright_hal086_mapas_almacenes_v8_10cm.py)
**Evidencia estructurada:** [`resultados_playwright_hal086.json`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal086/evidencias/resultados_playwright_hal086.json)
**Entorno:** Chromium real, Next.js `http://localhost:3000`, API `http://127.0.0.1:4000/api/v1`, PostgreSQL aislado `gestion_operativa_hal085_pruebas` (`gestion_operativa` intacta).

## 1. Mapas V8 Creados vía Diseñador CAD (`10 cm`, `0` solapes)

| Código | Dimensiones (`m`) | Área Bruta (`m²`) | Zonas Disjuntas | Estiba Útil (`m²`) | Captura |
|---|---|---:|---:|---:|---|
| `ALM-LOA-V8-COMPLEJO` | `60.0 × 72.0` | `4,320.00` | `45` | `3,108.30` | [v8_01_complejo_60x72.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal086/evidencias/v8_01_complejo_60x72.png) · [v8_08_plano_operativo_complejo_60x72.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal086/evidencias/v8_08_plano_operativo_complejo_60x72.png) |
| `ALM-LOA-V8-A` | `13.0 × 24.1` | `313.30` | `1` | `313.30` | [v8_02_almacen_a.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal086/evidencias/v8_02_almacen_a.png) |
| `ALM-LOA-V8-B` | `30.0 × 35.6` | `1,068.00` | `31` (`B-P` + 30 sectores) | `925.60` | [v8_03_almacen_b_30sectores.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal086/evidencias/v8_03_almacen_b_30sectores.png) |
| `ALM-LOA-V8-C` | `30.0 × 35.6` | `1,068.00` | `31` (`C-P` + 30 sectores) | `925.60` | [v8_04_almacen_c_30sectores.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal086/evidencias/v8_04_almacen_c_30sectores.png) |
| `ALM-LOA-V8-D` | `13.0 × 36.4` | `473.20` | `1` | `473.20` | [v8_05_almacen_d.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal086/evidencias/v8_05_almacen_d.png) |
| `ALM-LOA-V8-SC01` | `20.0 × 4.0` | `80.00` | `1` | `80.00` | [v8_06_sc01.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal086/evidencias/v8_06_sc01.png) |
| `ALM-LOA-V8-SC02` | `21.7 × 22.6` | `490.42` | `2` (`ZT` + `SC-02` neta) | `390.60` | [v8_07_sc02_zt.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal086/evidencias/v8_07_sc02_zt.png) · [v8_09_marcado_continuo_sc02_10cm.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal086/evidencias/v8_09_marcado_continuo_sc02_10cm.png) |

## 2. Resultados de los 8 Grupos de Validación (`8/8 PASS`)

| Grupo | Estado | Evidencia Verificada |
|---|---|---|
| **E01** Creación de 7 mapas vía CAD (`10 cm`) | **PASS** | `7` mapas, `112` zonas exactas disjuntas (`0` solapes, suma `100 %`) |
| **E02** Recarga `F5` y navegación | **PASS** | `7/7` almacenes persistidos y seleccionables tras `F5` |
| **E03** Telemetría Canvas V11 (`60 × 72 m`) | **PASS** | `432,000` microceldas lógicas, `errorAnclajePx: 0`, `tilingActivo: true`, `batchingActivo: true`, `10.11 MB` |
| **E04** Marcado continuo y rectángulo `10 cm` | **PASS** | Arrastre `2×2` = `24` micro (`0.24 m²`); rectángulo `10 cm` = `6` micro (`0.06 m²`) |
| **E05** Bloqueo de zonas no estibables | **PASS** | `ZT=400`, `C-P=400`, `PC=400`, `SC-RC=400`, `RAM=400`, `OF=400` |
| **E06** Ciclo M03 ↔ M06 (`SC-02`) | **PASS** | Ocupada `HTTP 409`, reubicación UI (`4` asignaciones), salida parcial UI (`saldo=6.0`), salida total UI (`0` activas), M06 `0` KPIs y `COR-08` preservado ([v8_10_m06_sin_kpis_cor08.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal086/evidencias/v8_10_m06_sin_kpis_cor08.png)) |
| **E07** Edición y eliminación controlada | **PASS** | `ALM-PW-V8-DEL-111408` editado y desactivado lógicamente (`esta_activo: false`) |
| **E08** Protección de almacenes existentes | **PASS** | Los `5` almacenes reales preexistentes (`ALM-LOA-A/B/C/D/COMPLEJO`) **100 % intactos** |

## 3. Incidencias de Script Corregidas Durante la Ejecución
1. El regex `const model = {...};` inicial no contemplaba la minificación en una sola línea → sustituido por `json.JSONDecoder().raw_decode`.
2. El pre-check matemático detectó el typo `estibaEsperada = 3217.70` vs suma exacta **`3,108.30 m²`** (`925.60 + 925.60 + 473.20 + 313.30 + 80.00 + 390.60`).
3. Alineados los selectores reales (`#warehouseFloorsInput`, `#tabView`, `btn-micro10-2x2`, `btn-limpiar-micro10`) y recarga previa a la reubicación UI tras el ingreso creado por API.
