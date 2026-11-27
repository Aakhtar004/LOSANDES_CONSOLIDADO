# Benchmarks de Rendimiento y Certificación de Pruebas — HAL-078

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América (`LOSANDES_CONSOLIDADO`)  
**Fecha de ejecución final:** 27 de noviembre de 2026  
**Base de datos de pruebas:** `gestion_operativa_hal078_pruebas` (`gestion_operativa` intacta)

---

## 1. Suite E2E Integral HAL-078 (14 Flujos Obligatorios en Chromium Real)

Script: [tests_playwright_hal078_migracion_v11_integral.py](file:///d:/PY_LOSANDES_CONSOLIDADO/tests_playwright_hal078_migracion_v11_integral.py)  
Evidencia JSON (ejecución posterior al ajuste final de `inventario-deposito/page.tsx`): [resultados_e2e_14_flujos_hal078.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/resultados_e2e_14_flujos_hal078.json)  
Resultado global: **14 / 14 flujos APROBADOS (`Exit Code 0`, duración `91.35 s`)**

| Flujo | Escenario Validado en Chromium Real | Resultado Verificado |
|---|---|---|
| **F01** | Motor único Canvas V11 en `#v4MapCanvas`, `#btnToggleV11Engine` eliminado (`count == 0`), HUD oculto por defecto (`#btnToggleV11Hud`) y lienzo dentro del pliegue superior (`y = 416.5 <= 420 px`) | **PASS** |
| **F02** | Cambio limpio entre almacenes (`ALM-LOA-A` ↔ `ALM-LOA-COMPLEJO`) y pisos (`Piso 1` ↔ `Piso 2`) con saldo limpio inicial `0 m²` | **PASS** |
| **F03** | Zoom centrado en cursor (`zoomErrPx = 0 px`), paneo fluido y herramienta rectangular `#v4ToolRect` seleccionando `4` cuadrantes operativos | **PASS** |
| **F04** | Diseñador CAD (`#floorCanvas`): herramienta `#modeMeasure` en modo solo lectura y preservación exacta `53,90 m²` geométrico CAD vs `49,00 m²` / `196` celdas en `Franja Superior de Estiba SC` | **PASS** |
| **F05** | Ingreso estándar `50 × 50 cm` (`TEST-PW-HAL078-MAC-144150 = 0.25 m²`) y bloqueo `RN-08` al intentar liberar/modificar celda ocupada en CAD | **PASS** |
| **F06** | Ingreso submétrico `1 × 1` (`10 × 10 cm = 0,01 m²`, `TEST-PW-HAL078-M1-144150`) persistido en PostgreSQL (`mascara_subceldas = 1`, `24` microceldas libres, ocupación total `0.26 m²`) | **PASS** |
| **F07** | Coexistencia multi-ingreso en microceldas disjuntas del mismo cuadrante `(72, 35)` (`TEST-PW-HAL078-M2-144150` `2×2`, `2` activos coexistentes, ocupación total `0.3 m²`) | **PASS** |
| **F08** | Rechazo transaccional anti-solapamiento en UI y API para colisión micro y colisión macro (`httpMicro = 409`, `httpMacro = 409`) | **PASS** |
| **F09** | Recarga completa `F5`: persiste `0.3 m²` reales, pixel sampling confirma convivencia simultánea de microcelda ocupada `#efb151` `(239, 177, 81)` y estiba libre `#dbe7ff` `(219, 231, 255)`, y baliza GPS conserva la ocupación permanente tras cerrarse | **PASS** |
| **F10** | Salida parcial por microceldas en `#mapaInteractivoSalida` (`#inputCantidadSalida`, `#btnVistaModalLote`, `[data-testid^='subcelda-salida-']`): divide atómicamente `activo = 393216` y `liberado = 12288`, ocupación resultante `0.28 m²` | **PASS** |
| **F11** | Reubicación de carga `10 cm` (`M1`) a bloque contiguo en `col = 36` verificada post-`F5` (`act_col = 36`, `reub_cnt = 1`) | **PASS** |
| **F12–F13** | Creación real por UI de expediente en M06 (`0` tarjetas KPI), vinculación en M03, salida total secuencial de cargas (`celdasActivasPost = 0`) y cumplimiento `COR-08` (`estadoPostSalidaTotal = 'archivado_fisico'`, nunca mutado a `'traspaso'`) | **PASS** |
| **F14** | Telemetría honesta dinámica en HUD V11: microceldas en viewport disminuyen con el zoom (`Vista General = 418,900` → `100 % = 23,405` → `150 % = 10,504`), caché real (`25.0% (2/8)`) y cierre final en `0 m²` | **PASS** |

---

## 2. Suites de Regresión Ejecutadas

| Suite | Resultado | Cobertura / Evidencia Clave |
|---|---|---|
| [tests_playwright_hal075_precision_10cm.py](file:///d:/PY_LOSANDES_CONSOLIDADO/tests_playwright_hal075_precision_10cm.py) | **Exit 0 (PASS)** | Auditoría de dimensiones `ALM-LOA-COMPLEJO` (`59 × 71 m`, `16,756` macro, `418,900` micro), `FPS p50 = 59.9`, `Frame Time p50 = 16.70 ms`, `p95 = 33.30 ms` → [auditoria_precision_10cm.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/benchmark/evidencias/auditoria_precision_10cm.json) |
| [tests_playwright_hal076_canvas_v11.py](file:///d:/PY_LOSANDES_CONSOLIDADO/tests_playwright_hal076_canvas_v11.py) | **Exit 0 (PASS, `41.32 s`)** | Geometría `10 cm` (`1/24` micro), benchmark `:5174` (`canvas2d_v11` `59.9 FPS` a `25k/100k` y `8.6 FPS / 116.7 ms` a `1M` vs `6.0 FPS / 166.7 ms` legacy), integración HUD V11 en M03 (`#btnToggleV11Engine` retirado, HUD abre y cierra sin errores, toggles batching OK) → [resultados_benchmark_v11.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/canvas-v11/evidencias/resultados_benchmark_v11.json) |
| [tests_playwright_hal077_canvas_zoom_marcado.py](file:///d:/PY_LOSANDES_CONSOLIDADO/tests_playwright_hal077_canvas_zoom_marcado.py) | **Exit 0 (PASS)** | Anclaje de zoom subpíxel en DPR `1.0`, `1.25`, `1.5`, `2.0` (`geomErr <= 0.0006 px`), marcado `10 cm` (`2×2` = `0.04 m²`), rechazo atómico en borde y pasillo, **independencia por piso** (`Piso2=0 micro | Piso1=4 micro`), paridad V11 vs baseline V10 y benchmark `:5174` (`25k`–`1M` a `59.9 FPS`, `16.7 ms p50`) → [resumen_hal077_canvas.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal077/canvas/evidencias/resumen_hal077_canvas.json) |
| Verificación solo lectura Multi-IA & Asistente (`verificar_asistente_y_multiai_readonly.py`) | **Exit 0 (PASS)** | Verificación no destructiva sobre `:4000` (`gestion_operativa_hal078_pruebas`): `GET /configuracion/integraciones-ia` (`200`), `GET /configuracion/integraciones-ia/proveedores` (`200`), `GET /asistente-logistico/estado` (`200`), `POST /asistente-logistico/consultar` (`201`, `modoOperacion = 'deterministico_local'`), `"Google Gemini"` (`gemini-3-flash-preview`, `habilitado = true`) intacta → [verificacion_asistente_y_multiai_readonly.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/verificacion_asistente_y_multiai_readonly.json) |

> **Nota de seguridad sobre scripts heredados Multi-IA (`HAL-073` / `HAL-077_centro_multiai`):** Las suites legacy [tests_playwright_hal073_asistente_flotante_ia.py](file:///d:/PY_LOSANDES_CONSOLIDADO/tests_playwright_hal073_asistente_flotante_ia.py) y [tests_playwright_hal077_centro_multiai.py](file:///d:/PY_LOSANDES_CONSOLIDADO/tests_playwright_hal077_centro_multiai.py) codifican en duro `psql ... -d gestion_operativa` y `DELETE FROM operacion.configuraciones_ia_organizacion`, por lo que **no se ejecutaron sin modificar** para proteger la base empresarial y el proveedor activo `"Google Gemini"`, sustituyendo esa comprobación por la verificación solo lectura sin escrituras y confirmando que `gestion-operativa-api/src/modulos/integraciones-ia/` tuvo **0 modificaciones** en `HAL-078`.

---

## 3. Benchmark Desacoplado (`:5174` Sintético vs `:3000` M03 Real)

Script ejecutado: `ejecutar_benchmark_hal078.py` → [benchmark_hal078_resultados.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/benchmark_hal078_resultados.json) (`duracionSegundos = 76.62 s`).

### 3.1 Benchmark Sintético en `:5174` (`25k`, `100k`, `300k`, `1M` celdas)

| Motor | Densidad | `activeRaf fpsP50` | `activeRaf ft p50 / p95` | `metrics fpsP50 / fpsP95 / fpsP5` | `metrics ft p50 / p95` | Memoria JS |
|---|---:|---:|---:|---:|---:|---:|
| **`canvas2d_v11`** | `25,000` | `59.9 FPS` | `16.7 / 33.5 ms` | `59.88 / 60.24 / 29.94` | `16.70 / 33.41 ms` | `15.35 MB` |
| **`canvas2d_v11`** | `100,000` | `59.9 FPS` | `16.7 / 33.4 ms` | `59.88 / 60.24 / 29.94` | `16.70 / 33.40 ms` | `15.35 MB` |
| **`canvas2d_v11`** | `300,000` | `30.0 FPS` | `33.3 / 66.7 ms` | `30.03 / 60.24 / 15.01` | `33.30 / 66.61 ms` | `15.35 MB` |
| **`canvas2d_v11`** | `1,000,000` | `12.0 FPS` | `83.4 / 183.4 ms` | `13.49 / 59.88 / 4.98` | `75.00 / 200.93 ms` | `15.35 MB` |
| `canvas2d` | `25,000` | `59.9 FPS` | `16.7 / 33.4 ms` | `59.88 / 60.24 / 6.66` | `16.70 / 150.10 ms` | `15.35 MB` |
| `canvas2d` | `100,000` | `59.9 FPS` | `16.7 / 33.3 ms` | `59.88 / 60.24 / 29.44` | `16.70 / 34.23 ms` | `15.35 MB` |
| `canvas2d` | `300,000` | `59.9 FPS` | `16.7 / 50.1 ms` | `30.03 / 60.24 / 19.96` | `33.30 / 50.10 ms` | `15.35 MB` |
| `canvas2d` | `1,000,000` | `10.0 FPS` | `99.9 / 183.3 ms` | `15.02 / 60.24 / 5.00` | `66.60 / 200.00 ms` | `15.35 MB` |

### 3.2 Benchmark Real en M03 `:3000` (`ALM-LOA-COMPLEJO`, 2 pisos, `16,756` macro / `418,900` micro)
Operaciones medidas bajo ráfaga continua de wheel zoom, paneo (`#v4ToolPan`), cambio de piso (`Piso 1 ↔ Piso 2`) y vista previa `10 × 10 cm` (`2×2`):
- **Muestras rAF:** `203`
- **Frame time (`frameTimeMs`):** `p50 = 16.7 ms`, `p95 = 49.9 ms`, `p99 = 50.0 ms` (`fpsEstimadoP50 = 59.9 FPS`, `fpsEstimadoP95Floor = 20.0 FPS`)
- **Latencia de puntero (`latenciaPunteroMs`, `27` muestras):** `p50 = 0.6 ms`, `p95 = 1.0 ms`
- **Memoria JS (`performance.memory`):** `usedJSHeapMB = 15.35 MB`, `totalJSHeapMB = 28.04 MB`
- **Telemetría HUD V11 simultánea:** `frameTime = 1.30 ms`, `drawCalls = 33`, `macroCells = 16,756 / 16,756`, `viewportMicro = 418,900 / 418,900`, `cache = 52.0% (13/25)`.
