# HAL-085 — Benchmark de Regresión Canvas V11 (`25k` a `2.25M`)

**Rama:** `feature/hal085-gestion-almacenes-cad-precision-10cm`
**Fecha:** 21 de diciembre de 2026
**Evidencia JSON:** [`benchmark_hal085.json`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal085/evidencias/benchmark_hal085.json)

## 1. Comparativa Banco `:5174` (`canvas2d_v11`) vs Línea Base `HAL-078.2`

| Escenario | Posiciones lógicas (`10 cm`) | FPS `p50` | FPS `p5` | Frame time `p95` | JS Heap | Reposo (`idleSkipped`) | Estado vs `HAL-078.2` |
|---|---:|---:|---:|---:|---:|---|---|
| **25k** | 25,000 | **59.88** | 59.52 | **16.8 ms** | 12.78 MB | `true` (`0` dc) | Sin regresión |
| **100k** | 100,000 | **59.88** | 59.52 | **16.8 ms** | 12.78 MB | `true` (`0` dc) | Sin regresión |
| **300k** | 300,000 | **59.88** | 59.88 | **16.7 ms** | 12.78 MB | `true` (`0` dc) | Sin regresión |
| **1M** | 1,000,000 | **59.88** | 59.88 | **16.7 ms** | 12.78 MB | `true` (`0` dc) | **Idéntico a `HAL-078.2`** (`75` draw calls activos, `-99.9478%`) |

## 2. Escenarios Reales en M03 (`http://localhost:3005`)

| Escenario | Posiciones `10 cm` | Macroceldas `50 cm` | Carga / Creación | Cambio Piso | Marcado continuo `3×3` | FPS `p50` | `ft_p95` | Memoria | Error anclaje |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| **`ALM-LOA-COMPLEJO`** | 418,900 | 16,756 | `1,404.5 ms` | `108.2 ms` | `348.9 ms` (12 steps) | N/A (estático) | `0.20 ms` (frame activo) | `9.54 MB` | **`0 px`** |
| **Límite formulario `150 × 150 m`** | **2,250,000** | 90,000 | `1,559.1 ms` | — | — | **59.88** | `25.88 ms` | `9.54 MB` | **`0 px`** |

## 3. Conclusión de Rendimiento y Notas de Telemetría
- El soporte de precisión real de `10 cm` (`subceldasPorCelda`, `mascaraPerimetro50`, interpolación Bresenham de trazos continuos y geometría Shoelace) **no introdujo ninguna regresión** en `canvas-v11-hal078.2`: en el banco `:5174` se mantienen **`59.88 FPS p50`** y **`ft_p95 <= 16.80 ms`** desde `25,000` hasta `1,000,000` de posiciones (`idleSkipped: true`, `0` draw calls en reposo).
- El snapshot puntual `telemetriaV11` de `ALM-LOA-COMPLEJO` mostró `fps: 25.23` con `frameTimeMs: 0.20 ms` y `drawCallsEfectivas: 24` por tratarse de una lectura estática inmediata tras reposo/interacción puntual.
- El límite superior del formulario (`150 × 150 m` = **`2,250,000` posiciones lógicas**, `2.25×` sobre el presupuesto `1M`) se crea, renderiza y zoomea a **`59.88 FPS p50`** (`ft_p95: 25.88 ms`) con **`9.54 MB`** de heap estimado en `MotorCapasV11` y **`7` draw calls** en vista general (`nivelLod: 0`, `agregado_lod`).
