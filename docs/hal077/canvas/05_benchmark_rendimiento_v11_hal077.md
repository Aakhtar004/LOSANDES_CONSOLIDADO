# 05 — Benchmark de Rendimiento y Anclaje en Escenario 1,000,000 Celdas (`HAL-077`)

**Banco de pruebas:** `benchmarks/renderizadores-1m` (Vite preview puerto `5174`)  
**Motor evaluado:** `CANVAS2D_V11` + `MotorGeometria10cm` + `ControladorCamaraCadV11`  
**Evidencia:** [resumen_hal077_canvas.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal077/canvas/evidencias/resumen_hal077_canvas.json) y [benchmark_1m_v11_hal077.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal077/canvas/evidencias/benchmark_1m_v11_hal077.png)

---

## 1. Medición en `http://localhost:5174` tras Optimizaciones `HAL-077`

La suite `tests_playwright_hal077_canvas_zoom_marcado.py` ejecutó las 4 densidades (`25,000`, `100,000`, `300,000` y `1,000,000` celdas) en Chromium real realizando ráfagas de zoom y regreso sobre coordenadas exactas de centro (`50.00m`):

| Densidad | FPS Mediana (`p50`) | Rango (`p5` \| `p95`) | Frame Time (`p50` / `p95`) | Coords Antes / Mitad / Fin |
|---|---:|---|---:|---|
| `25,000` | `59.9 FPS` | `p5: 59.9` \| `p95: 60.2` | `16.7 ms` / `16.7 ms` | `X: 50.00m (500) \| Y: 50.00m (500) \| Zoom: 7.2px/m` (invariante) |
| `100,000` | `59.9 FPS` | `p5: 59.5` \| `p95: 60.2` | `16.7 ms` / `16.8 ms` | `X: 50.00m (499) \| Y: 50.00m (499) \| Zoom: 11.6px/m` (invariante) |
| `300,000` | `59.9 FPS` | `p5: 59.5` \| `p95: 60.2` | `16.7 ms` / `16.8 ms` | `X: 50.00m (499) \| Y: 50.00m (499) \| Zoom: 18.8px/m` (invariante) |
| `1,000,000` | `59.9 FPS` | `p5: 59.5` \| `p95: 60.2` | `16.7 ms` / `16.8 ms` | `X: 50.00m (499) \| Y: 50.00m (499) \| Zoom: 30.3px/m` (invariante) |

---

## 2. Benchmark Comparativo de Regresión `HAL-076` (`tests_playwright_hal076_canvas_v11.py`)

También se re-ejecutó la batería `HAL-076` en el mismo entorno post-cambios `HAL-077`:

- **`CANVAS2D` base (V10):** `25,000` → `59.9 FPS` (`16.7 ms`), `100,000` → `59.9 FPS` (`16.7 ms`), `1,000,000` → `20.0 FPS` (`50.0 ms p50`, `66.7 ms p95`).
- **`CANVAS2D_V11` (V11):** `25,000` → `59.9 FPS` (`16.7 ms`), `100,000` → `59.9 FPS` (`16.7 ms`), `1,000,000` → `29.9 FPS` (`33.4 ms p50`, `50.1 ms p95`).
- **M03 en producción (`ALM-LOA-COMPLEJO`, HUD V11):** `FPS = 60.0 FPS`, `FrameTime = 10.10 ms`, `DrawCalls = 48`.
- **HAL-075 Auditoría M03 10 cm:** `59.9 FPS p50 real`, `Frame Time p50 = 16.70 ms`, `p95 = 16.70 ms`.
