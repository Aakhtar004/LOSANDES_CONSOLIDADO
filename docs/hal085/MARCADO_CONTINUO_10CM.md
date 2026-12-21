# HAL-085 — Marcado Continuo y Rectángulo de Precisión 10 cm

**Rama:** `feature/hal085-gestion-almacenes-cad-precision-10cm`
**Fecha:** 21 de diciembre de 2026
**Estado:** Validado en Canvas V11 mediante Playwright (`P12`–`P23`, `P26`, `P35` y benchmark `25k`–`2.25M`).

## 1. Arquitectura de Trazos Submétricos

Se restauró y endureció el marcado y desmarcado continuo de `10 × 10 cm` sobre `MotorCapasV11` para los 5 tamaños (`1×1`, `2×2`, `3×3`, `4×4`, `5×5`) manteniendo el clic individual y la compatibilidad con selección rectangular y mediciones:

- **Archivo motor:** [`marcador-submetrico-10cm.ts`](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/canvas-v11/marcador-submetrico-10cm.ts)
  - `MarcadorSubmetrico10cm.interpolarTrayectoria10cm(c0, r0, c1, r1)`: interpolación Bresenham sin huecos ante movimientos rápidos del cursor (`P18`).
  - `calcularBloqueEnCelda(geometria, col10, row10, tamano)`: anclaje exacto en coordenadas enteras de `10 cm`.
  - `aplicarBloqueEnTrazo(pisoId, bloque, validacion, accion)`: aplicación idempotente con intención estable (`'agregar'` o `'desmarcar'`) durante todo el arrastre, evitando el parpadeo toggle al volver a pasar sobre microceldas ya visitadas (`P17`).
  - `aplicarRectangulo10cm(...)`: selección rectangular en las 4 direcciones a precisión de `10 cm` (`P19`), validando perímetro, ocupación bitwise y zona única de estiba.
  - `validarBloqueAtomico(...)`: valida simultáneamente `mascaraPerimetro50` (límites físicos exactos como `13.3 × 20.7 m`), `resolverGrupoMicrocelda` (zonas compartidas en un mismo cuadrante macro), y `mapaMascaraOcupacionNivel` (ocupación de 25 bits).

## 2. Integración en `Plano y Cuadrantes` (`page.tsx`)
- Captura de puntero (`setPointerCapture` / `releasePointerCapture`), manejo de `onPointerCancel` y cancelación con `Escape`.
- Controles en `barra-marcado-10cm`: tamaños `1×1`..`5×5`, píldoras **`Marcar`** (`btn-micro10-agregar`) / **`Desmarcar`** (`btn-micro10-desmarcar`) y **`Rectángulo 10 cm`** (`btn-micro10-rect`).
- Al activar `Rectángulo` (`#v4ToolRect`) mientras `10 cm` está activo, opera directamente en resolución `10 cm`.
- **Aislamiento de estado (`[HAL-M03-04]`):** seleccionar en `10 cm` limpia `celdasSeleccionadasOp` (`50 cm`), y seleccionar en `50 cm` limpia las microceldas `10 cm` del piso activo.
- **Cero alertas repetitivas durante arrastre:** los obstáculos (pasillos, zonas prohibidas, microceldas ocupadas o fuera de perímetro) se rechazan puntualmente sin borrar las microceldas válidas ya seleccionadas y sin disparar múltiples toasts; el detalle se actualiza en `conflictoBloque10Msg` / `pistaOp`.
- **Solo capa de interacción:** durante `pointermove` solo se actualiza la vista vía un único `requestAnimationFrame` (`rafPreview10Ref`) sin persistir registros en PostgreSQL por evento de ratón.
