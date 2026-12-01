# Optimizaciones Implementadas — HAL-078.2 (Canvas CAD V11, LOD y Tiling Espacial)

**Hito:** `HAL-078.2`
**Fecha:** 1 de diciembre de 2026
**Rama:** `feature/m03-canvas-v11-migracion-integral-hal078`
**Principio rector:** Separación estricta entre **modelo físico/lógico de datos (`10 × 10 cm` = `0,01 m²` en `Uint8Array` / `mascara_subceldas`)** y **representación visual agregada por LOD/tiles**, preservando intactas las funcionalidades M03, Diseñador CAD, M06 y Centro Multi-IA.

---

## 1. Banco Panorámico `1,000,000` Posiciones (`:5174` / `benchmarks/renderizadores-1m`)

### Problema original (HAL-078.1)
En vista panorámica `#btn-fit` (`zoom ≈ 6 px/m`, `0.6 px` por celda de `10 cm`), el renderizador V11 ejecutaba culling de viewport que incluía el `100 %` del plano (`1,000 × 1,000` celdas = `1,000,000` microceldas), emitiendo **`143,583` llamadas `ctx.fillRect` por fotograma** sin caché de mosaicos ni omisión de cuadros idénticos en reposo (`12.00 FPS p50`, `94.18 %` CPU).

### Solución aplicada sin alterar los datos físicos
1. **Versionado O(1) por piso y mosaico `8×8` ([state.js](file:///d:/PY_LOSANDES_CONSOLIDADO/benchmarks/renderizadores-1m/src/state.js)):**
   - Añadidos contadores `floorVersion = [1, 1, 1]`, `cadVersion = [1, 1, 1]` y `tileVersions` (`Uint32Array(64)` por piso, cuadrícula `8 × 8` de `125 × 125` celdas = `12,5 × 12,5 m` por tile).
   - `setCellState()` incrementa únicamente el contador del mosaico `(floor, tx, ty)` modificado sin recomputar el resto del plano ni alterar el `Uint8Array(1_000_000)`.
   - `main.js` ([main.js](file:///d:/PY_LOSANDES_CONSOLIDADO/benchmarks/renderizadores-1m/src/main.js)) incrementa `cadVersion` tras operaciones CAD y expone `frameTimeP99` y `lastRenderMetrics`.
2. **Mosaicos espaciales `8×8` (`125×125`), agregación visual LOD e histéresis ([canvas2d_v11.js](file:///d:/PY_LOSANDES_CONSOLIDADO/benchmarks/renderizadores-1m/src/renderers/canvas2d_v11.js)):**
   - **Caché LRU `O(1)` (`Map`, `MAX_CACHED_TILES = 192`):** Almacena tiles mipmap fuera de pantalla y recicla superficies evitando fugas Skia en `destroy()` y expulsión LRU.
   - **Agregación visual por 4 niveles LOD** según `microcellPx = CELL_METERS * zoom` con histéresis de `±0,08 px` (`1.12/1.28`, `2.72/2.88`, `6.92/7.08`) evitando parpadeos y saltos multi-cuadro:
     - **LOD 0 (`< 1.20 px/celda`):** bloques `5×5` (`25×25` texels por tile) rellenados con escritura directa `Uint32Array` Little-Endian (`packAmberPixel`) usando `#efb151` con alfa proporcional a la densidad ocupada.
     - **LOD 1 (`1.20..2.80 px/celda`):** bloques `2×2` (`63×63` texels por tile, denominador real `den ∈ {4, 2, 1}` en borde impar `124`) compuestos mediante corte exacto `ctx.drawImage(slot.canvas, 0, 0, 62.5, 62.5, worldX, worldY, 12.5, 12.5)` (`0,20 m/texel` sin costuras).
     - **LOD 2 (`2.80..7.00 px/celda`):** `1×1` texel exacto (`125×125` texels/tile) para `10 × 10 cm` nativo.
     - **LOD 3 (`>= 7.00 px/celda`):** fusión horizontal + vertical 2D en streaming (`renderOccupancyStreaming2DV11`) usando 6 `Int32Array(512)` preasignados (`0` asignaciones GC por fotograma).
   - **Omisión de redibujo en reposo (`_mismaFirmaEstado`):** En reposo completo (`w, h, camera, floor, version, selección` sin cambios), retorna de inmediato con **`idleSkipped: true` y `drawCalls: 0`**.
   - **Corrección CAD de inspección:** `renderCadZonesV11` y `renderDrawingPreviewV11` renderizan sobre coordenadas reales en metros (`z.x, z.y, z.w, z.h`) alineadas con `ctx.scale(camera.zoom, camera.zoom)`.
   - Recompilado paquete estático con `vite build` en `benchmarks/renderizadores-1m/dist/`.

---

## 2. Motor Único Canvas V11 en M03 (`ALM-LOA-COMPLEJO` `:3000`)

### Cuellos de botella diagnosticados en la línea base (`ANTES`)
1. **Cambio de piso (`2746×3298` px @ `100 %`):** Caché monolítica de un solo slot (`cacheBaseOp` único); alternar `Piso 1 ↔ Piso 2` provocaba fallos constantes (`hits = 0 / misses = 2`) y reconstruía todo el mapa (`64,80 ms`).
2. **Zoom continuo:** La clave de caché acoplaba el identificador con la escala exacta (`zoom`) y cada paso de rueda disparaba la reconstrucción completa (`ft_p95 = 1,308.11 ms`, `misses = 20`) además de reasignar el backing texture `4103×4931` (`~81 MB` Skia) 20 veces seguidas en ráfagas rápidas.
3. **Paneo continuo @ `150 %` (`4103×4931` px = `20,2 MP`):** Cada evento `onScroll` repintaba y borraba todo el canvas DOM (`clearRect(0, 0, 4103, 4931)`), disparaba `geo.outline` con `shadowBlur = 8` gaussiano sobre `20 MP` y propagaba el desplazamiento por todas las capas.

### Optimizaciones implementadas ([src/compartido/canvas-v11/](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/canvas-v11) y [page.tsx](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/app/%28sistema%29/inventario-deposito/page.tsx))
1. **`SpatialTileManager` ([spatial-tile-manager.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/canvas-v11/spatial-tile-manager.ts)):**
   - Clave estructurada libre de colisiones (`encodeURIComponent`, diferenciando escena, almacén, piso, revisión, LOD, `versionZonas` y `versionOcupacion`).
   - Caché LRU `O(1)` acotada por memoria en bytes (`128 MiB`, `256` slots configurados en `MotorCapasV11`) y número de tiles.
   - Pool de reciclaje de `<canvas>` (`maxPoolSize = 24`) con limpieza obligatoria (`setTransform` + `clearRect`) y liberación explícita de texturas Skia (`width = 0; height = 0`) al eviccionar.
   - Telemetría real de reconstrucciones (`registrarReconstruccion`, `ultimoRebuildMs`, `promedioRebuildMs`, `memoriaTilesMb`).
2. **`LodAdaptativoV11` y `BatchingOcupacionesV11` ([lod-adaptativo-v11.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/canvas-v11/lod-adaptativo-v11.ts), [batching-ocupaciones-v11.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/canvas-v11/batching-ocupaciones-v11.ts)):**
   - Salto directo multi-nivel en 1 fotograma con histéresis (`±0,05` en LOD de malla).
   - `modoOcupacionVisual(cellSize50Px)` con histéresis `±0,25 px` (`6.25/6.75` y `13.75/14.25 px`) diferenciando `'agregado_lod'`, `'micro_sin_borde'` y `'micro_con_borde'` sin modificar jamás `bufferOcupacion` (`10×10 cm`) ni `mapaMascaraOcupacionNivel`.
   - `generarInstruccionesLod2D()` para agregación visual `2×2` / `5×5` en vistas alejadas.
3. **Arquitectura híbrida Panorama LRU + Tiles `32×32` + Pan Incremental en `MotorCapasV11` ([motor-capas-v11.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/canvas-v11/motor-capas-v11.ts)):**
   - **Panorama Multi-Piso LRU (`<= 1,1 MP`, `MAX_PANORAMA_LRU = 8`):** Conserva en caché caliente múltiples pisos/modos completos (ej. Piso 1 y Piso 2 en Vista General).
   - **Mosaicos Espaciales `32×32` macroceldas (`> 1,1 MP`):** En zoom `100 %` (`2746×3298`) y `150 %` (`4103×4931`), subdivide por tiles de `32×32` macroceldas (`16×16 m`) con halo de `1` celda y partición entera disjunta de píxeles `[ix0, ix1) × [iy0, iy1)` para cero costuras.
   - **Topología de bordes precalculada (`TopologiaPiso`, LRU `12` pisos):** Extrae una sola vez la geometría de bordes en coordenadas normalizadas de celda `[c0, r0, c1, r1, ox0, oy0, ox1, oy1]`, evitando recorrer las `16,756 × 4` celdas al hacer zoom.
   - **Firmas FNV-1a / dual-64-bit con `WeakMap`:** Detecta cambios de `gruposNivelActual`, `celdasPermitidasNivel`, `capasOcultas` y `mapaMascaraOcupacionNivel` en `O(1)` cuando las referencias no cambian.
   - **Desacople de capa fantasma (`drawGhost`) y sub-malla `10 cm` (`mostrarSubMalla10`):** El piso inferior (`ghost`) se dibuja fuera de los tiles base y `geo.ghost` aplica viewport culling en [page.tsx](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/app/%28sistema%29/inventario-deposito/page.tsx).
   - **Pintura incremental en paneo (`esSoloScroll`):** Cuando solo cambia `scrollLeft/Top`, `MotorCapasV11` rastrea los tiles ya pintados sobre el canvas DOM (`tilesPintadosOp` / `ultimoCanvasOpRef`): si los tiles visibles ya están pintados, omite por completo cualquier escritura Skia (`0` draw calls); si aparecen tiles nuevos en el borde, aplica `ctx.clip()` estricto exclusivamente a los tiles faltantes.
4. **HUD (`panel-diagnostico-v11.tsx`) y Optimizaciones React/Skia en [page.tsx](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/app/%28sistema%29/inventario-deposito/page.tsx):**
   - Indicador `[data-testid="hud-metric-rebuild"]` (`Rebuild Capa: X.XX ms`) en [panel-diagnostico-v11.tsx](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/canvas-v11/panel-diagnostico-v11.tsx).
   - **Perímetro `geo.outline`:** Mantiene `shadowBlur = 8` en vista compacta (`size < 16`) y emplea doble trazo nítido equivalente en `size >= 16`, eliminando el desenfoque gaussiano por CPU sobre `20 MP`.
   - **Anclaje post-layout antes de renderizar (`useLayoutEffect`):** Sincroniza anclaje de `ControladorCamaraCadV11` antes del pintado evitando dobles pasos.
   - **Escalado CSS transitorio en ráfagas de rueda (`zoomBurstOpActiveRef` / `zoomBurstCadActiveRef`):** Durante ráfagas de rueda (`wheel`), evita reasignar `canvas.width/height` (`50–80 MB` Skia) en cada paso aplicando dimensiones CSS equivalentes (con guardas en `onScroll` para que el desplazamiento de anclaje no dispare renderizados intermedios) y ejecuta la rasterización nítida `1:1` a los `95 ms` tras detenerse la rueda (o de forma inmediata en `pointerDown`), conservando el error de anclaje `<= 0,0004 px`.
