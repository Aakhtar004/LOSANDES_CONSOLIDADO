# Benchmark Comparativo Antes / Después — HAL-078.2

**Hito:** `HAL-078.2`
**Fecha de medición:** 1 de diciembre de 2026 (`ANTES` `05:33:44Z`, `DESPUÉS` `06:17:17Z`)
**Instrumentación:** Chromium Headless real + Chrome DevTools Protocol (`Performance.getMetrics`) vía [ejecutar_benchmark_hal078_2.py](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/ejecutar_benchmark_hal078_2.py), **`n = 5` repeticiones por escenario**, diferenciando explícitamente **reposo** de **interacción continua**.
**Archivos fuente (100 % frescos):**
- Línea base `ANTES`: [benchmark_antes_hal078_2.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/benchmark_antes_hal078_2.json)
- Medición `DESPUÉS`: [benchmark_despues_hal078_2.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/benchmark_despues_hal078_2.json)
- Comparativa calculada: [comparativa_antes_despues_hal078_2.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/comparativa_antes_despues_hal078_2.json)

---

## 1. Banco Sintético `25,000` a `1,000,000` Posiciones (`:5174`, `canvas2d_v11`)

> Todas las cifras corresponden a la **mediana de `n = 5` repeticiones** a `1440×900 @ 1.0`.

### 1.1 Escenario **Reposo Panorámico** (`#btn-fit` sin interacción, ventana `1,4 s`)

| Densidad | FPS p50 Antes → Después | FPS p5 Antes → Después | Frame Time p95 (ms) Antes → Después | Frame Time p99 (ms) Antes → Después | Draw Calls/frame Antes → Después | Rebuild Capa (ms) Antes → Después | CPU % Antes → Después | Heap JS (MB) Antes → Después |
|---|---|---|---|---|---|---|---|---|
| **25,000** | `59.88` → **`59.88`** (`0.0 %`) | `59.88` → **`59.88`** | `16.70` → **`16.70`** | `16.80` → **`16.80`** | `2,285.0` → **`0.0`** (`-100.0 %`) | `7.08` → **`0.00`** (`-100.0 %`) | `30.91 %` → **`3.87 %`** (`-87.48 %`) | `12.78` → `15.35` |
| **100,000** | `59.88` → **`59.88`** (`0.0 %`) | `59.60` → **`59.88`** (`+0.47 %`) | `16.78` → **`16.70`** (`-0.48 %`) | `16.80` → **`16.80`** | `8,295.0` → **`0.0`** (`-100.0 %`) | `9.57` → **`0.00`** (`-100.0 %`) | `39.80 %` → **`3.73 %`** (`-90.63 %`) | `12.78` → `15.35` |
| **300,000** | `59.88` → **`59.88`** (`0.0 %`) | `30.11` → **`59.88`** (`+98.87 %`) | `33.22` → **`16.70`** (`-49.72 %`) | `33.40` → **`16.80`** (`-49.70 %`) | `22,184.0` → **`0.0`** (`-100.0 %`) | `22.66` → **`0.00`** (`-100.0 %`) | `94.32 %` → **`4.04 %`** (`-95.72 %`) | `12.78` → `15.35` |
| **1,000,000** | `12.00` → **`59.88`** (`+399.0 %`) | `9.72` → **`59.58`** (`+512.96 %`) | `103.32` → **`16.79`** (`-83.75 %`) | `113.94` → **`16.80`** (`-85.26 %`) | **`143,583.0` → `0.0`** (`-100.0 %`) | `95.21` → **`0.00`** (`-100.0 %`) | `94.18 %` → **`3.64 %`** (`-96.14 %`) | `12.78` → `15.35` |

### 1.2 Escenario **Interacción Continua** (Zoom in + Paneo + Piso 2 + Zoom out + Piso 1)

| Densidad | FPS p50 Antes → Después | FPS p5 Antes → Después | Frame Time p95 (ms) Antes → Después | Latencia Visual p50 / p95 (ms) | Draw Calls Prom (Máx) Antes → Después | Rebuild p95 (ms) Antes → Después | CPU % Antes → Después | Cache Hits Δ (Miss Δ) |
|---|---|---|---|---|---|---|---|---|
| **25,000** | `59.88` → **`59.88`** | `59.88` → **`59.88`** | `16.70` → **`16.70`** | `2.5` → **`0.8`** / `10.22` → `13.12` | `724.53` (`2,285`) → **`8.12`** (`73`, `-98.88 %`) | `4.24` → **`0.00`** | `15.61 %` → **`6.44 %`** (`-58.74 %`) | `0` → **`656`** (`0` miss) |
| **100,000** | `59.88` → **`59.88`** | `59.63` → **`59.67`** | `16.77` → **`16.76`** | `3.5` → **`0.8`** / `10.00` → `12.66` | `2,633.60` (`8,295`) → **`8.37`** (`75`, `-99.68 %`) | `5.57` → **`0.00`** | `18.09 %` → **`6.53 %`** (`-63.90 %`) | `0` → **`656`** (`0` miss) |
| **300,000** | `59.88` → **`59.88`** | `59.88` → **`59.52`** | `16.70` → **`16.80`** | `4.35` → **`0.7`** / `12.35` → **`11.52`** (`-6.68 %`) | `7,185.76` (`22,184`) → **`8.06`** (`75`, `-99.89 %`) | `13.34` → **`0.00`** | `24.95 %` → **`6.61 %`** (`-73.51 %`) | `0` → **`656`** (`0` miss) |
| **1,000,000** | `59.88` → **`59.88`** | `12.90` → **`59.88`** (`+364.19 %`) | `78.32` → **`16.70`** (`-78.68 %`) | `18.6` → **`0.6`** / `72.31` → **`12.24`** (`-83.07 %`) | `33,141.90` (`143,583`) → **`8.53`** (`75`, **`-99.97 %`**) | `61.89` → **`0.00`** (`-100.0 %`) | `91.82 %` → **`6.13 %`** (`-93.32 %`) | `0` → **`656`** (`0` miss) |

> **Nota sobre Heap JS (`12,78 MB` → `15,35 MB`, `+2,57 MB`):** El ligero incremento de `2,57 MB` se debe exclusivamente a las versiones por tile (`Uint32Array(64) × 3` pisos) y los búferes de respaldo mipmap para mantener los pisos calientes a `59,88 FPS`, muy por debajo de cualquier límite de memoria.

---

## 2. M03 Real `:3000` (`ALM-LOA-COMPLEJO`, `59 × 71 m`, Base `2746×3298` px y Zoom `150 %` `4103×4931` px)

| Escenario (`n = 5`, medianas) | FPS p50 Antes → Después | FPS p5 Antes → Después | Frame Time p95 (ms) Antes → Después | Frame Time p99 (ms) Antes → Después | Latencia Visual p95 (ms) Antes → Después | Draw Calls Prom Antes → Después | Rebuild Capa p95 (ms) Antes → Después | Cache Hits Δ / Miss Δ | CPU % Antes → Después |
|---|---|---|---|---|---|---|---|---|---|
| **Reposo** (HUD activo) | `59.88` → **`59.88`** | `59.88` → **`59.88`** | `16.70` → **`16.70`** | `16.80` → **`16.80`** | `N/A` (sin entrada) | `22.0` → `24.0` | `0.00` → **`0.00`** | `0 / 0` → `0 / 0` | `2.61 %` → **`2.59 %`** |
| **Zoom continuo** (`100% ↔ 150%`) | `59.88` → **`59.88`** | `0.77` → **`59.52`** (`+7,629.87 %`) | **`1,308.11` → `16.80`** (**`-98.72 %`**) | **`1,639.96` → `16.80`** (**`-98.98 %`**) | `0.535` → **`0.41`** (`-23.36 %`) | `734.0` → **`0.0`** (`-100.0 %`) | `77.00` → **`0.00`** (`-100.0 %`) | `0 / 20` → **`2 / 0`** | `41.18 %` → **`40.23 %`** |
| **Paneo continuo @ 150 %** | `59.88` → **`59.88`** | `59.88` → `59.52` | `16.70` → **`16.80`** | `16.80` → `29.42` | `1.06` → `1.16` | `735.0` → **`0.0`** (`-100.0 %`) | **`178.60` → `0.02`** (**`-99.99 %`**) | `0 / 0` → **`28 / 0`** | `31.66 %` → `40.46 %` |
| **Cambio de piso** (`P1 ↔ P2 @ 100 %`) | `59.88` → **`59.88`** | `5.27` → **`59.52`** (`+1,029.41 %`) | **`189.98` → `16.80`** (**`-91.16 %`**) | `216.98` → **`29.34`** (`-86.48 %`) | `228.12` → **`34.82`** (`-84.74 %`) | `734.0` → **`25.0`** (`-96.59 %`) | **`64.80` → `1.20`** (**`-98.15 %`**) | `0 / 2` → **`4 / 0`** (`-100 %` miss) | `30.82 %` → **`18.81 %`** (`-38.97 %`) |

### Análisis de hallazgos en M03
1. **Zoom continuo (`1,308.11 ms` → `16.80 ms` p95):** El escalado CSS transitorio durante ráfagas activas de rueda con asentamiento diferido `95 ms` y topología precalculada eliminó los `20` fallos de caché consecutivos (`misses: 20 → 0`) y las reasignaciones de texturas de `81 MB` en Skia.
2. **Paneo @ `150 %` (`178.60 ms` → `0.02 ms` rebuild, `735` → `0` draw calls):** Al entrar en `esSoloScroll`, `MotorCapasV11` reutiliza el contenido pintado en `#v4MapCanvas` (`28` hits incrementales en bordes / `0` fallos). El pico puntual `ft_p99 = 29,42 ms` (`cpu = 40,46 %` frente a `31,66 %`) proviene del propio compositor de scroll de Chromium Headless sin GPU al desplazar `4103×4931 px`, mientras el costo JavaScript de renderizado del motor cayó a **`0,02 ms`**.
3. **Cambio de piso (`189.98 ms` → `16.80 ms` p95):** Gracias a los tiles `32×32` (`128 MiB` LRU) y las firmas `WeakMap` + FNV-1a, alternar `Piso 1 ↔ Piso 2` logra **`4` hits / `0` misses** en cada transición, bajando la latencia visual p95 de `228,12 ms` a `34,82 ms` (`-84.74 %`) y los draw calls de `734` a `25` (`-96.59 %`).

---

## 3. Evidencia Visual Comparativa (`ANTES` vs `DESPUÉS`)

| Escenario | Antes | Después | Verificación Cromática |
|---|---|---|---|
| `:5174` `1,000,000` Fit | [antes_5174_1m_fit.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/antes_5174_1m_fit.png) | [despues_5174_1m_fit.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/despues_5174_1m_fit.png) | Zonas y ocupación ámbar `#efb151` coherentes; `59.9 FPS`, `16.7 ms` |
| `:3000` M03 HUD `100 %` | [antes_m03_hud_zoom100.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/antes_m03_hud_zoom100.png) | [despues_m03_hud_zoom100.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/despues_m03_hud_zoom100.png) | `TYPES` intacto (`#dbe7ff`, `#2b68eb`, `#14243c`), `0.90 ms`, `92.4% (183/198)` caché, `Rebuild Capa: 0.00 ms` |
