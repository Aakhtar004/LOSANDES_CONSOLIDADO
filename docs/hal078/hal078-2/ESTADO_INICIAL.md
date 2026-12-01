# Estado Inicial Real y Línea Base `ANTES` — HAL-078.2

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América (`LOSANDES_CONSOLIDADO`)  
**Fecha de auditoría inicial:** 1 de diciembre de 2026  
**Rama activa:** `feature/m03-canvas-v11-migracion-integral-hal078`  
**Commit base verificado (`HEAD`):** `9229cdc` (`fix(hal078.1): blindaje GiST y rollback 10 cm, conteo M06, E2E 16/16 y auditoria pre-produccion [HAL-078.1]`)  
**Estado de avance previo de `HAL-078.2`:** **`No iniciado (0 %)`** (directorio [docs/hal078/hal078-2](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2) inexistente antes de esta sesión; ninguna de las optimizaciones LOD/Tiling de `HAL-078.2` había sido aplicada aún).

---

## 1. Verificación Inicial de Repositorio, Servicios e Integridad

1. **Estado Git (`git status -sb`):**
   - `HEAD = 9229cdc` (`HAL-078.1` consolidado localmente; sin `git push`, sin cambios en `main`).
   - Único cambio local previo en el árbol de trabajo: formato de saltos de línea/espacios (`git diff -w` vacío) en [page.tsx](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/app/%28sistema%29/inventario-deposito/page.tsx).
   - **Centro Multi-IA ([integraciones-ia](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-api/src/modulos/integraciones-ia)):** `0` modificaciones (`git diff HEAD` vacío).
2. **Servicios Activos Detectados al Inicio (`1 de diciembre de 2026`):**
   - **Base de Datos (`127.0.0.1:5433`):** Contenedor Docker `gestion-operativa-local-base-datos-1` (`PostgreSQL 17`, saludable).
   - **Backend NestJS (`:4000`):** `node dist/main` ejecutando con `BD_NOMBRE=gestion_operativa_hal078_pruebas`.
   - **Frontend Next.js (`:3000`):** Servidor `next dev` respondiendo `HTTP 200`.
   - **Banco de Renderizadores 1M (`::1:5174`):** Servidor **`vite preview --port 5174`** sirviendo el compilado estático de [benchmarks/renderizadores-1m/dist](file:///d:/PY_LOSANDES_CONSOLIDADO/benchmarks/renderizadores-1m). *(Hallazgo operativo: todo cambio en `src/` de este banco requiere `npx vite build` para reflejarse en `:5174`).*
3. **Integridad Verificada en Solo Lectura de `gestion_operativa`:**
   - Total de asignaciones históricas intactas: `activo = 136`, `liberado = 296`, `reubicado = 33` (`465` totales).
   - Columnas de propuesta v18 en `gestion_operativa`: `NINGUNA` (`0` DDL ejecutado sobre producción).
   - Bases presentes en servidor: `gestion_operativa` y `gestion_operativa_hal078_pruebas` (`0` bases efímeras residuales).

---

## 2. Causas Raíz Identificadas en Código (`9229cdc`)

### A. Banco de Renderizadores 1M ([canvas2d_v11.js](file:///d:/PY_LOSANDES_CONSOLIDADO/benchmarks/renderizadores-1m/src/renderers/canvas2d_v11.js))
1. **`offscreenGrid = null` y ausencia total de caché espacial:** En cada frame `requestAnimationFrame` del bucle continuo ([main.js:385-412](file:///d:/PY_LOSANDES_CONSOLIDADO/benchmarks/renderizadores-1m/src/main.js#L385-L412)), `renderOccupancyV11` recorre las celdas visibles sin caché ni agregación LOD.
2. **Cuello de botella de `143,583` `fillRect`/frame en `1,000,000` posiciones (`#btn-fit`, `~7.18 px/m`):** Al ser subpíxel (`0.718 px/celda`) con `0 %` culling y alternancia `i % 7 === 0` en [state.js:97-99](file:///d:/PY_LOSANDES_CONSOLIDADO/benchmarks/renderizadores-1m/src/state.js#L97-L99), emite `143,583` llamadas Canvas 2D por fotograma incluso en reposo, saturando el hilo principal (`94.18 %` CPU, `12.0 FPS`).
3. **Defectos geométricos heredados en `canvas2d_v11.js`:** `renderCadZonesV11` multiplicaba erróneamente `z.x, z.y, z.w, z.h` por `CELL_METERS` (encogiendo `10×` zonas ya expresadas en metros en `antes_5174_1m_fit.png`), y `renderSelectionV11` / `renderDrawingPreviewV11` leían `endX/endY` en vez de `currentX/currentY`.

### B. Motor Único V11 en M03 ([motor-capas-v11.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/canvas-v11/motor-capas-v11.ts) y [page.tsx](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/app/%28sistema%29/inventario-deposito/page.tsx))
1. **Slot único monolítico (`cacheBaseOp` / `cacheBaseCad` de tamaño `1`):** Al cambiar entre `Piso 1` y `Piso 2` se descarta el offscreen anterior y se reasigna/reconstruye un lienzo monolítico de `2746 × 3298 px` (`100 %`) o `4103 × 4931 px` (`150 %`), recorriendo `16,756` celdas + adyacencias `Path2D` en cada cambio de piso (`0 %` hits).
2. **Reconstrucción completa en cada tick de `wheel` (`20/20` cache misses):** Como la clave incluye igualdad exacta `size` y `offscreen` monolítico, una ráfaga de 20 eventos `wheel` fuerza `20` reconstrucciones completas (`frameTimeP95 = 1,308.11 ms`, `p99 = 1,639.96 ms`).
3. **Comparación referencial `===` contra `useMemo` inestables:** Al alternar pisos en [page.tsx:1386-1518](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/app/%28sistema%29/inventario-deposito/page.tsx#L1386-L1518), `mapaMascaraOcupacionNivel` y `gruposNivelActual` crean nuevas instancias, impidiendo el acierto de caché aunque ya estuviesen renderizados.
4. **Falta de integración de `SpatialTileManager` para viewport y `drawGhost` sin culling:** `SpatialTileManager` solo registraba contadores externos sin almacenar tiles reales, y `geo.ghost` estaba activo por defecto (`ghostActivo = true`) dentro del offscreen cacheado.

---

## 3. Línea Base `ANTES` Medida en Vivo (`n = 5` Repeticiones por Escenario)

Mediciones capturadas directamente sobre `9229cdc` mediante Chromium real + Chrome DevTools Protocol (`Performance.getMetrics`) en [ejecutar_benchmark_hal078_2.py](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/ejecutar_benchmark_hal078_2.py) → archivo fuente: [benchmark_antes_hal078_2.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/benchmark_antes_hal078_2.json) (`duracionTotalSeg = 240.72 s`).

### 3.1 Banco de Renderizadores 1M (`:5174`, `canvas2d_v11`, `n = 5` medianas)

| Densidad | Modo | FPS `p50` | FPS `p5` | Frame Time `p95` | Frame Time `p99` | Latencia Visual `p95` | Draw Calls (prom) | Rebuild Capa `p95` | CPU Hilo | Memoria JS |
|---|---|---|---|---|---|---|---|---|---|---|
| **25,000** | Reposo (`#btn-fit`) | `59.88` | `59.88` | `16.70 ms` | `16.80 ms` | — | `2,285.0` | `7.08 ms` | `30.91 %` | `12.78 MB` |
| **25,000** | Interacción continua | `59.88` | `59.88` | `16.70 ms` | `16.80 ms` | `10.22 ms` | `724.5` | `4.24 ms` | `15.61 %` | `12.78 MB` |
| **100,000** | Reposo (`#btn-fit`) | `59.88` | `59.60` | `16.78 ms` | `16.80 ms` | — | `8,295.0` | `9.57 ms` | `39.80 %` | `12.78 MB` |
| **100,000** | Interacción continua | `59.88` | `59.63` | `16.77 ms` | `16.80 ms` | `10.00 ms` | `2,633.6` | `5.57 ms` | `18.09 %` | `12.78 MB` |
| **300,000** | Reposo (`#btn-fit`) | `59.88` | `30.11` | `33.22 ms` | `33.40 ms` | — | `22,184.0` | `22.66 ms` | `94.32 %` | `12.78 MB` |
| **300,000** | Interacción continua | `59.88` | `59.88` | `16.70 ms` | `16.80 ms` | `12.35 ms` | `7,185.8` | `13.34 ms` | `24.95 %` | `12.78 MB` |
| **1,000,000** | **Reposo (`#btn-fit`)** | **`12.00`** | **`9.72`** | **`103.32 ms`** | **`113.94 ms`** | — | **`143,583.0`** | **`95.21 ms`** | **`94.18 %`** | `12.78 MB` |
| **1,000,000** | **Interacción continua** | `59.88` | **`12.90`** | **`78.32 ms`** | **`99.95 ms`** | **`72.31 ms`** | **`33,141.9`** *(máx `143,583`)* | **`61.89 ms`** | **`91.82 %`** | `12.78 MB` |

### 3.2 M03 Real (`:3000`, `ALM-LOA-COMPLEJO`, `#v4MapCanvas`, `n = 5` medianas)

| Escenario M03 | FPS `p50` | FPS `p5` | Frame Time `p95` | Frame Time `p99` | Latencia Visual `p95` | Draw Calls | Rebuild Capa | Cache Hits / Misses Δ | CPU Hilo | Memoria JS |
|---|---|---|---|---|---|---|---|---|---|---|
| **Reposo (Vista General)** | `59.88` | `59.88` | `16.70 ms` | `16.80 ms` | — | `22.0` | `0.00 ms` | `0 / 0` | `2.61 %` | `87.45 MB` |
| **Zoom continuo (`100% ↔ 150%`)** | `59.88` | **`0.77`** | **`1,308.11 ms`** | **`1,639.96 ms`** | `0.54 ms` | `734.0` | `77.00 ms` | **`0 / 20`** | **`41.18 %`** | `87.45 MB` |
| **Pan continuo (`150%`)** | `59.88` | `59.88` | `16.70 ms` | `16.80 ms` | `1.06 ms` | `735.0` | **`178.60 ms`** *(base previa)* | `0 / 0` *(monolito 4103×4931)* | `31.66 %` | `87.45 MB` |
| **Cambio de piso (`P1 ↔ P2` @ `100%`)** | `59.88` | **`5.27`** | **`189.98 ms`** | **`216.98 ms`** | **`228.12 ms`** | `734.0` | **`64.80 ms`** | **`0 / 2`** *(0 % hits)* | **`30.82 %`** | `87.45 MB` |

Capturas de evidencia iniciales verificadas:
- [antes_5174_1m_fit.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/antes_5174_1m_fit.png) (`1M` en `#btn-fit` mostrando `143,583` draw calls implícitos, patrón Moiré diagonal y zonas CAD reducidas `10×`).
- [antes_m03_hud_zoom100.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/antes_m03_hud_zoom100.png) (`M03` al `100 %` con `Caché Base: 6.3% (8/127)` y caída a `3.3 FPS` tras conmutar pisos).
