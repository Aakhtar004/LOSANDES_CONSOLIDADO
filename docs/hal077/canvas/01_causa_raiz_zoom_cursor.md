# 01 — Causa Raíz de la Deriva de Zoom Respecto al Cursor (`HAL-077`, Bloque A1)

**Fecha:** 20 de noviembre de 2026  
**Módulo:** M03 — Depósito e Inventario (`#v4MapCanvas` y `#floorCanvas`)  
**Rama:** `feature/hal077-zoom-marcado-multiai-v01`  
**Commits asociados:** `edde2de`, `b6a2495`, `5bdfbba`, `24f9f4d`, `f432e19`

---

## 1. Síntoma Reportado

Durante ráfagas rápidas de rueda del ratón (`wheel`) sobre `#v4MapCanvas` y `#floorCanvas`, el punto físico del almacén situado bajo el cursor se desplazaba respecto al puntero (`> 1 px`), acentuándose en `devicePixelRatio` fraccionarios (`1.25`, `1.5`), cambios rápidos de sentido (zoom-in ↔ zoom-out), ráfagas superiores a `30–100` eventos y transición entre niveles LOD.

---

## 2. Causas Raíz Identificadas en Auditoría Técnica

1. **Lectura de geometría obsoleta durante coalescing de `requestAnimationFrame`:** múltiples eventos `wheel` dentro del mismo frame leían `getBoundingClientRect()` antes de que React completara el re-render de `zoomOp` / `zoomCad`, re-anclando la cámara sobre dimensiones aún no actualizadas.
2. **Acoplamiento entre error de eje clamp y eje libre + eje Y derivado del ancho:** al calcular la posición vertical bajo el cursor en relación con tamaño de celda horizontal o promediar ejes cuando un borde (`scroll=0` o `scroll=maxScroll`) restringía el desplazamiento, un eje limitado contaminaba la magnitud de error del otro eje y un cambio inverso inmediato heredaba deriva.
3. **Cuantización entera de `scrollLeft` / `scrollTop` en Chromium y doble redondeo por DPR:** se verificó empíricamente en Chromium que `HTMLElement.scrollLeft` y `HTMLElement.scrollTop` redondean estrictamente a **píxeles CSS enteros** en DPR `1.0`, `1.25`, `1.5` y `2.0`. Al intentar pre-redondear con `Math.round(target * dpr) / dpr` (`b6a2495`), un objetivo de `100.40 px` en `DPR=1.5` se convertía en `100.6667 px` y Chromium lo forzaba a `101 px` (error residual de `0.60 px` en lugar de `0.40 px`), amplificado después hasta `1.2607 px` al aplicar zoom `×2.5` sobre otro gesto consecutivo.
4. **Expiración prematura de ancla durante frames lentos de gran zoom (`200 ms`):** cuando un repaint de `4240 × 5025 px` superaba `200 ms`, `timerFinGesto` borraba `anclaActiva` en mitad de una ráfaga (`10_eventos` / `zoom_in_rapido`), recapturando una posición intermedia con residuo entero y elevando el error hasta `1.4005–1.6456 px`.

---

## 3. Solución Implementada

Se centralizó el anclaje en `ControladorCamaraCadV11` ([controlador-camara-cad-v11.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/canvas-v11/controlador-camara-cad-v11.ts)) combinando:

- Captura de ancla lógica continua `(worldGridX, worldGridY)` por eje independiente X/Y (`cellSizeRealX`, `cellSizeRealY`).
- Ventana de gesto inactivo (`ventanaIdleGestoMs = 400 ms`) sincronizada con `ultimoAplicadoMs` al terminar `aplicarAnclajePostLayout` dentro de `useLayoutEffect`.
- Factor de zoom exponencial reversible `Math.exp(-deltaPx * sensibilidad)`.
- Redondeo de `scrollLeft` / `scrollTop` directo a píxel CSS entero seguido de **compensación subpíxel acotada en `[-0.5, +0.5] px`** mediante `canvas.style.transform = translate(subX, subY)`, sin alterar `canvas.width/height` ni los píxeles del backing store y preservada hasta un ajuste de cámara externo (`sincronizarZoomExterno`).

---

## 4. Resultado Medido

Tras la corrección final (`f432e19`), las `29` pruebas de zoom en Chromium (`7` escenarios × `4` DPRs `1.0, 1.25, 1.5, 2.0` + `cad_floorCanvas`) arrojaron `maxAttrErr = 0.0` y `geomErrPx <= 0.0004 px` CSS.
