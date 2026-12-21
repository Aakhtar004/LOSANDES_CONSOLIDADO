# HAL-087 — Corrección Integral de Contornos Gráficos en Mapas (`MotorCapasV11`)

> **Nota de numeración:** El identificador `HAL-079` ya fue asignado en [`registro-hallazgos.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/registro-hallazgos.md) el `2026-11-28` (`Auditoría Pre-Producción HAL-078.1`). Conforme a la metodología vigente, esta incidencia se registró como **`HAL-087`**.

**Rama:** `fix/hal087-contornos-graficos-mapas-10cm`
**Fecha:** 21 de diciembre de 2026
**Estado:** **Validado** (verificación visual directa antes/después en Chromium real + regresión `HAL-086` `8/8 PASS` + `0` errores de consola; **sin `git push` ni merge**).

---

## 1. Causa Raíz Identificada (Exclusivamente de Renderizado)

La inspección de PostgreSQL (`gestion_operativa_hal085_pruebas` y `gestion_operativa`) confirmó que **los datos almacenados eran 100 % correctos**:
- `ALM-LOA-V8-COMPLEJO`: `45/45` zonas exactas a `0.10 m`, `827` pares de macroceldas compartidas con **`0` solapamientos de bits** (ej. `idx50=8558` en `x=19.3, y=35.6`: `31 + 7576800 + 25977600 = 33554431`).
- `ALM-LOA-COMPLEJO`: malla histórica pura de `50 cm` (sin `subceldasPorCelda`), con metadatos CAD continuos (`53.90 m²` vs `49.00 m²` / `196` celdas en `Franja Superior de Estiba SC`).

El defecto visual reproducido en **IMG1** e **IMG2** provenía de **dos defectos acoplados en [`motor-capas-v11.ts`](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/canvas-v11/motor-capas-v11.ts)**:
1. **`obtenerTopologiaPiso` ignoraba `subceldasPorCelda` (`10 cm`):** trazaba los bordes continuos (`CAPA 4b`) únicamente con `mapeoGruposPorCelda` (`50 cm` completos). En zonas con bordes decimales (`19.3 m`, `35.6 m`, `14.8 m`), el contorno continuo se desplazaba hasta `0.40 m` respecto al relleno exacto de `10 cm`.
2. **`CAPA 4c` (y su equivalente en `#floorCanvas`) dibujaba siempre un `strokeRect` discontinuo** usando los metadatos continuos (`xInicioM`, `yInicioM`, `anchoGeometricoM`, `largoGeometricoM`). Esto producía:
   - en mapas de `10 cm` (**IMG1**): un segundo borde discontinuo desplazado frente a `CAPA 4b`;
   - en mapas históricos de `50 cm` (**IMG2**): marcos discontinuos de `Franja Superior de Estiba SC` y `Franja Maniobra y Giros SC` invadiendo `Puerta Interior B - SC` y `Carril Camiones B`.

## 2. Solución Implementada

Archivo modificado: [`gestion-operativa-web/src/compartido/canvas-v11/motor-capas-v11.ts`](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/canvas-v11/motor-capas-v11.ts)

1. **`obtenerTopologiaPiso` ahora soporta resolución exacta de `10 × 10 cm` con fusión RLE:**
   - Detecta si el piso tiene grupos visibles con máscaras parciales (`subceldasPorCelda`).
   - En pisos con `10 cm`: construye `Int16Array(cols*5 * rows*5)`, resuelve el propietario exacto por microcelda (coincidiendo píxel a píxel con el relleno) y extrae bordes exteriores fusionados mediante **Run-Length Encoding (RLE)** horizontal y vertical en coordenadas macro (`0.2` por microcelda).
   - En pisos puros de `50 cm`: mantiene intacta la ruta rápida de macroceldas.
2. **Retiro del `strokeRect` discontinuo redundante/desplazado (`CAPA 4c` y equivalente en `#floorCanvas`):**
   - Se preservan **todas** las líneas discontinuas con función legítima: sub-malla `10 cm`, contorno ghost `n-1`, rectángulos de selección/arrastre, herramienta de medición CAD, bloque libre en modo disponibilidad, preview de conflicto `10 cm`, baliza GPS histórica y resaltado de zona activa en CAD.
   - No se modificó ningún dato en PostgreSQL ni los metadatos CAD continuos (`53.90 m²` vs `49.00 m²` / `196` celdas).

## 3. Evidencias Visuales Comparativas (Antes vs Después)

| Escenario | Antes (`Fase 1`) | Después (`Fase 4`) | Resultado Visual |
|---|---|---|---|
| **IMG1 — `ALM-LOA-V8-COMPLEJO` (Tab 1 Plano)** | [antes_v8_op_zoom.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal087/evidencias/antes_v8_op_zoom.png) | [despues_v8_op_zoom.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal087/evidencias/despues_v8_op_zoom.png) | **`0` líneas discontinuas desplazadas**; bordes continuos alineados píxel a píxel a `10 cm` |
| **IMG1 — `ALM-LOA-V8-COMPLEJO` (Tab 3 CAD)** | [antes_v8_cad_zoom.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal087/evidencias/antes_v8_cad_zoom.png) | [despues_v8_cad_zoom.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal087/evidencias/despues_v8_cad_zoom.png) | Uniones limpias entre `C-P`, `PC`, `SC-RC`, `Patio Sup. Izq. SC`, `SC-01` y `Patio Norte SC` |
| **IMG2 — `ALM-LOA-COMPLEJO` (Tab 1 Plano)** | [antes_legacy_op_zoom.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal087/evidencias/antes_legacy_op_zoom.png) | [despues_legacy_op_zoom.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal087/evidencias/despues_legacy_op_zoom.png) | Eliminados marcos discontinuos sobre `Puerta Interior B - SC` y `Carril Camiones B` |
| **`ALM-LOA-V8-SC02` (`10 cm` + `ZT`)** | — | [despues_v8_sc02_10cm.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal087/evidencias/despues_v8_sc02_10cm.png) | Límite horizontal exacto entre `ZT` (`4.6 m`) y estiba neta; `44 micro (0.44 m²)` |

## 4. Pruebas Ejecutadas y Rendimiento
- **`tsc --noEmit` + `next build` (`HAL-071`):** **`Exit 0`** (`21/21` páginas, `/inventario-deposito 109 kB`).
- **[tests_playwright_hal087_contornos_mapas.py](file:///d:/PY_LOSANDES_CONSOLIDADO/tests_playwright_hal087_contornos_mapas.py):** **`7/7 PASS`**, `consoleErrors = 0` ([resultados_playwright_hal087.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal087/evidencias/resultados_playwright_hal087.json)).
  - Telemetría `ALM-LOA-V8-COMPLEJO` zoomed: `errorAnclajePx: 0`, `frameTimeMs: 9.8 ms`, `rebuild: 4.4 ms`, `memoriaAproxMb: 9.54 MB`, `drawCallsEfectivas: 2,295`.
  - Telemetría `ALM-LOA-V8-COMPLEJO` vista general: `drawCallsEfectivas` bajó de `6,560` → **`6,515`** (`-45` draw calls por retiro de `CAPA 4c`).
- **Regresión `tests_playwright_hal086_mapas_almacenes_v8_10cm.py`:** **`8/8 PASS`** (`Exit 0`, `56 s`), confirmando creación, `F5`, marcado `10 cm`, bloqueos `400`/`409`, reubicación/salidas UI, M06 (`0` KPIs, `COR-08`) e integridad de los `5` almacenes preexistentes.
- **Integridad `gestion_operativa`:** intacta (`53.90 m²` CAD / `196` celdas preservados en `Franja Superior de Estiba SC`).

## 5. Observación Menor Fuera del Alcance (`Agente 4`)
- En `page.tsx` (`guardarGeometriaGrupoCad` y liberación parcial `liberarCuadrantesGrupoActivo`), al editar o liberar microceldas no se recalculan los metadatos `xInicioM/yInicioM/anchoGeometricoM/largoGeometricoM` (no afecta el renderizado tras `HAL-087` ni los datos actuales en PostgreSQL; registrado como seguimiento opcional).

## 6. Estado de Criterios de Aceptación (§11)
`10/10` criterios **CUMPLIDOS**: anomalía reproducida visualmente, causa raíz identificada y documentada, contornos duplicados eliminados, límites correctos en múltiples niveles de zoom, compatible con mapas nuevos y anteriores, dimensiones/coordenadas intactas, funcionalidades operativas verificadas, regresiones aprobadas, evidencias comparativas antes/después guardadas y trazabilidad actualizada.
