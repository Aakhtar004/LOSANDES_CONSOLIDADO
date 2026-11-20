# 06 — Reporte de Pruebas Playwright Bloque A (`Canvas CAD`, `HAL-077`)

**Suite ejecutada:** [tests_playwright_hal077_canvas_zoom_marcado.py](file:///d:/PY_LOSANDES_CONSOLIDADO/tests_playwright_hal077_canvas_zoom_marcado.py)  
**Navegador:** Chromium real vía Playwright (`headless=True`)  
**Resultado tras el último cambio (`f432e19`):** `Exit Code 0` (`TODAS LAS PRUEBAS HAL-077 CANVAS CAD V11 SUPERADAS`)  
**Evidencias:** [resumen_hal077_canvas.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal077/canvas/evidencias/resumen_hal077_canvas.json), [m03_zoom_marcado_10cm.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal077/canvas/evidencias/m03_zoom_marcado_10cm.png), [m03_v11_colores_preservados.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal077/canvas/evidencias/m03_v11_colores_preservados.png), [benchmark_1m_v11_hal077.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal077/canvas/evidencias/benchmark_1m_v11_hal077.png)

---

## 1. Matriz de Anclaje Zoom al Cursor Across All DPRs (`29/29 PASS`, umbral `<= 1.0 px`)

| DPR | `1_evento` | `10_eventos` | `30_alternados_LOD` | `100_rafaga` | `zoom_in_rapido` | `esquina` | `post_pan` | `cad_floorCanvas` |
|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `1.0` | `0.0000 px` | `0.0001 px` | `0.0000 px` | `0.0000 px` | `0.0001 px` | `0.0002 px` | `0.0001 px` | `0.0001 px` |
| `1.25` | `0.0001 px` | `0.0001 px` | `0.0000 px` | `0.0000 px` | `0.0001 px` | `0.0000 px` | `0.0004 px` | — |
| `1.5` | `0.0000 px` | `0.0001 px` | `0.0000 px` | `0.0000 px` | `0.0000 px` | `0.0001 px` | `0.0001 px` | — |
| `2.0` | `0.0000 px` | `0.0000 px` | `0.0000 px` | `0.0000 px` | `0.0000 px` | `0.0000 px` | `0.0001 px` | — |

En todas las corridas libres de restricción de borde (`libreClamp = true`), tanto `maxAttrErr` (`0.0`) como el error geométrico independiente `geomErrPx` (`0.0` .. `0.0004 px` CSS) quedaron más de `2,000×` por debajo del umbral de `1.0 px`.

---

## 2. Marcado Submétrico `10 cm`, Igualdad `V10/V11` y Benchmark (`10/10 PASS`)

- **`marcado_2x2_estiba`:** `4 micro (0.04 m²) · Piso activo` → PASS.
- **`rechazo_borde`:** rechazo atómico `5×5` (`25 microcelda(s) en conflicto`) → PASS.
- **`rechazo_pasillo`:** rechazo atómico sobre zona no-estiba → PASS.
- **`rechazo_ocupada`:** rechazo atómico sobre celda ocupada → PASS.
- **`independencia_pisos`:** `Piso2 = 0 micro (0.00 m²)` / regreso a `Piso1 = 4 micro (0.04 m²)` → PASS.
- **`colores_geometria` (`V10` vs `V11`):** `azulEstiba: 26822`, `ambarOcup: 96`, `grisPlano: 127` en `563 × 662 px` idénticos → PASS.
- **Benchmark (`25k`, `100k`, `300k`, `1M`):** `59.9 FPS` constantes (`16.7–16.8 ms p95`) con coordenadas invariantes → 4/4 PASS.
