# 02 — Arquitectura de Cámara CAD V11 (`ControladorCamaraCadV11`)

**Archivo principal:** [controlador-camara-cad-v11.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/canvas-v11/controlador-camara-cad-v11.ts)  
**Integración M03:** [page.tsx](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/app/(sistema)/inventario-deposito/page.tsx)

---

## 1. Principios de Diseño

`ControladorCamaraCadV11` encapsula la máquina de estados de zoom continuo para dos instancias independientes en M03: `camaraOpRef` (`#v4MapCanvas`, `padPx = 16`, `baseCellPx = 23`) y `camaraCadRef` (`#floorCanvas`, `padPx = 0`, `baseCellPx = 24`), ambas con rango `minZoom = 0.15` .. `maxZoom = 4.5`.

---

## 2. Flujo de Ciclo por Gesto de Rueda (`wheel`)

1. **Normalización cross-device (`normalizarWheelDeltaPx`):** normaliza `deltaMode` (`DOM_DELTA_PIXEL`, `DOM_DELTA_LINE × 16`, `DOM_DELTA_PAGE × 400`) y acota el paso a `[-360, 360] px`.
2. **Coalescing de eventos en `registrarEventoWheel`:**
   - Evalúa `refActividadMs = Math.max(anclaActiva.timestampMs, ultimoAplicadoMs)` y `ventanaIdleGestoMs = 400`.
   - Mantiene `anclaActiva = { worldGridX, worldGridY, clientX, clientY, timestampMs }` mientras el cursor permanezca dentro de `1.0 px` y siga activo el rAF o el gesto (`<= 400 ms` post-layout).
   - Acumula `zoomObjetivo` exponencialmente (`exp(-deltaPx * sensibilidadWheel)`) y planifica un único `requestAnimationFrame` por cuadro hacia React (`onCommitZoom`).
3. **Alineación post-layout (`aplicarAnclajePostLayout` en `useLayoutEffect`):**
   - Limpia `canvas.style.transform = ''` antes de leer `getBoundingClientRect()`.
   - Calcula `targetX`, `targetY`, detecta restricción por borde (`clampedX`, `clampedY`), aplica `Math.round` sobre `scrollLeft` / `scrollTop` y reitera una vez si la aparición de scrollbars alteró el centrado (`|dxRaw| > 0.6`).
   - Aplica `translate(subX, subY)` con `subX, subY ∈ [-0.5, +0.5] px` para neutralizar la cuantización entera del scroll.
   - Si algún eje está restringido contra borde (`clampedX` o `clampedY`), recalibra `anclaActiva.worldGridX/Y` al punto real bajo el cursor tras el clamp para evitar histéresis al invertir sentido.
   - Expone diagnóstico no invasivo vía `dataset.zoomAnchorErr` y `dataset.zoomClamped` sobre el elemento `<canvas>`.
4. **Limpieza externa (`sincronizarZoomExterno`):** al utilizar presets (`65 %`, `100 %`, `150 %`), botones `+/-` o `fit-to-view`, cancela rAF pendientes, limpia el ancla y resetea `canvas.style.transform = ''`.

---

## 3. Impacto en Hit-Testing y Capas

Tanto `obtenerIndiceDesdePuntero` como `sincronizarMinimapaOp` leen `canvas.getBoundingClientRect()` (el cual ya refleja `translate(subX, subY)` en todos los DPR), garantizando coherencia exacta entre lo renderizado visualmente, los clics del ratón y el minimapa.
