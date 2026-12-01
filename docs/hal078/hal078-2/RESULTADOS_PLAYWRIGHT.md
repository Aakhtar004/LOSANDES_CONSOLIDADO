# Resultados de Certificación Playwright — HAL-078.2

**Hito:** `HAL-078.2`
**Fecha de ejecución:** 1 de diciembre de 2026
**Motor único evaluado:** Canvas CAD V11 (`MotorCapasV11` y `canvas2d_v11`) en Chromium Headless real.
**Aislamiento de escrituras:** Toda suite E2E con escritura en base de datos corrió contra una instancia NestJS temporal en `PUERTO_API=4001` conectada al clon efímero desechable **`gestion_operativa_hal078_efimera_cert2`** (destruido en bloque `finally`; `0` bases efímeras residuales).
**Consolidado JSON:** [resultados_playwright_hal078_2.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/resultados_playwright_hal078_2.json) y [playwright_hal078_2_especifico.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/playwright_hal078_2_especifico.json).

---

## 1. Resumen Ejecutivo de Suites Ejecutadas

| Suite Playwright | Destino BD / API | Estado | Duración | Resumen Clave |
|---|---|---|---|---|
| [tests_playwright_hal078_2_optimizacion_v11.py](file:///d:/PY_LOSANDES_CONSOLIDADO/tests_playwright_hal078_2_optimizacion_v11.py) | Lectura `:5174` + `:3000` | **`PASS` (`Exit 0`)** | `No registrado en JSON` | `:5174` `1M` activos `75` draw calls (`-99.9478 %` vs `143,583`), reposo `0`, precisión `10 cm` (`1,000,000 -> 999,999 -> 1,000,000`); M03 `P1↔P2` `@100%`: **`4` hits / `0` misses / `0.0 ms` rebuild**; pan `150%` `0` franjas transparentes (`18,072` muestras `#dbe7ff` de `22,500` en ventana `300×300` sobre `4103×4931`); SC `53.90 / 49.00 m²`; `#modeMeasure`; M06 `0` KPIs |
| [tests_playwright_hal078_migracion_v11_integral.py](file:///d:/PY_LOSANDES_CONSOLIDADO/tests_playwright_hal078_migracion_v11_integral.py) | `:4001` / `gestion_operativa_hal078_efimera_cert2` | **`PASS` (`Exit 0`)** | `83.94 s` | **`16 / 16` flujos (`F01–F16`) APROBADOS**, incluyendo `F15` negativos (`HTTP 400`) y `F16` concurrencia real API/BD (`6/6` baterías) |
| [tests_playwright_hal076_canvas_v11.py](file:///d:/PY_LOSANDES_CONSOLIDADO/tests_playwright_hal076_canvas_v11.py) | `:5174` + `:3000` (`:4001`) | **`PASS` (`Exit 0`)** | `51.50 s` | Geometría `10 cm` (`1` de `25`, `24` libres), Benchmark `1M` `canvas2d_v11` **`59.9 FPS`** (`16.7 ms` p50 / `16.7 ms` p95) frente a `canvas2d` `10.0 FPS` (`99.9 ms`), M03 HUD `FrameTime = 0.40 ms`, `DrawCalls = 24` |
| [tests_playwright_hal077_canvas_zoom_marcado.py](file:///d:/PY_LOSANDES_CONSOLIDADO/tests_playwright_hal077_canvas_zoom_marcado.py) | `:4001` / `gestion_operativa_hal078_efimera_cert2` | **`PASS` (`Exit 0`)** | `116.64 s` | **`29 / 29` pruebas de zoom** (`DPR 1.0, 1.25, 1.5, 2.0` + CAD), **`maxAttrErr = 0.0`**, **`geomErrPx <= 0.0001 px`**, marcado `10 cm` (`2×2`, rechazos borde/pasillo, independencia P1/P2), colores `TYPES`/`#efb151` y benchmark 4 densidades (`59.9 FPS`) |

---

## 2. Desglose de los `16` Flujos E2E (`F01–F16` — `HAL-078` + `HAL-078.1`)

| Flujo | Descripción | Evidencia Verificada en Ejecución `HAL-078.2` | Estado |
|---|---|---|---|
| `F01` | Canvas V11 único (`0` toggle V10), HUD oculto por defecto y `#v4MapCanvas <= 420px` | `canvasY = 416.5 px` | **PASS** |
| `F02` | Selector `#warehousePicker` (`ALM-LOA-A` ↔ `ALM-LOA-COMPLEJO`) y pisos (`P1 ↔ P2`) | `ocupadoInicial = 0 m²` | **PASS** |
| `F03` | Zoom centrado en cursor, pan fluido y `#v4ToolRect` | `zoomErrPx = 0`, `celdasRect = 4` | **PASS** |
| `F04` | CAD `#modeMeasure` solo lectura y preservación `Franja Superior de Estiba SC` | `20` grupos, `53.90 m²` geom. vs `49.00 m²` / `196` cel. op. | **PASS** |
| `F05` | Ingreso macro `50×50 cm` y bloqueo `RN-08` en CAD | `TEST-PW-HAL078-MAC-012656 = 0.25 m²` | **PASS** |
| `F06` | Ingreso submétrico `1×1` (`10×10 cm` = `0.01 m²`) | `mascara = 1`, `24` micro libres, acumulado `0.26 m²` | **PASS** |
| `F07` | Coexistencia multi-ingreso en `(72, 35)` | `2` activos coexistentes, acumulado `0.30 m²` | **PASS** |
| `F08` | Rechazo de solapamiento en UI y API (`HTTP 409`) | `httpMicro = 409`, `httpMacro = 409` | **PASS** |
| `F09` | Persistencia tras `F5`, paridad `#efb151` / `#dbe7ff` y foco GPS | Ocupado `[239, 177, 81]`, libre `[219, 231, 255]`, `0.3 m²` post-F5 | **PASS** |
| `F10` | Salida parcial `10×10 cm` por subcelda | `act = 393216`, `lib = 12288`, total `0.28 m²` | **PASS** |
| `F11` | Reubicación `10×10 cm` multi-celda y persistencia post-F5 | `destino col = 36`, `reub_cnt = 1` | **PASS** |
| `F12–F13` | Salida total (`100 %` liberación), M06 `0` KPIs y desacople `COR-08` | `celdasActivasPost = 0`, `estadoPostSalidaTotal = 'archivado_fisico'` | **PASS** |
| `F14` | Telemetría honesta del HUD al variar zoom (`Vista General` → `100 %` → `150 %`) | `418,900 -> 23,405 -> 10,504` microceldas, caché `'50.0% (9/18)'`, `ocupFinal = 0 m²` | **PASS** |
| `F15` | Validaciones negativas `10 cm` (`9` casos de borde/error) | `9 / 9` respuestas **`HTTP 400`** (`mask_0`, `mask_neg`, `mask_overflow`, `mismatch_mascara_subceldas`, `ingreso_10cm_en_pasillo`, `salida_bit_no_poseido`, `salida_excede_saldo`, `doble_salida_post_agotado`, `reubicacion_post_salida_completa`) | **PASS** |
| `F16` | Concurrencia real API/BD (`6` baterías) + `AUD-02` M06 + limpieza `0 m²` | `8× micro`: 1 `201` + 7 `409` (`activosDB=1`); `macro vs micro`: `201` + `409`; `disjuntos`: `201 + 201` (`+0.02 m²`); `reub vs ing`: `201 + 409`; `salidas duales AUD-02`: `201 + 201` (`m06CuadrantesHistoricosDistintos=1`); `salida vs reub`: `activosPost=0`; limpieza final `0` activos | **PASS** |

---

## 3. Verificación Visual de Suite Específica HAL-078.2

- Captura de validación `:5174` `1,000,000` tras liberar y pintar `(11, 10)` a `10 cm`: [qa_5174_1m_validado.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/qa_5174_1m_validado.png)
- Orquestador con limpieza garantizada (`dropOk = true`, `residualesEfimeras = 0`): [orquestar_playwright_efimero.py](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/orquestar_playwright_efimero.py)
