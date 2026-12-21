# HAL-085 — Estado Real y Punto Exacto de Continuidad

**Fecha:** 21 de diciembre de 2026
**Rama activa:** `feature/hal085-gestion-almacenes-cad-precision-10cm`
**Tag base estable preservado:** `canvas-v11-hal078.2` (`6dfe8232b55e7fc39a5dd6225abea50442f9099b`)
**Política de publicación:** Solo commits locales atómicos (**NO** `git push`, **NO** merge a `main`).

## 1. Estado por Bloque
| Bloque | Alcance | Estado |
|---|---|---|
| **A — Gestión CRUD Integral de Almacenes** | Modal `Gestionar almacenes` (9 columnas), búsqueda, filtros, detalle/dependencias, crear/editar/pisos/archivar/reactivar/eliminar lógico, `FOR UPDATE`/`FOR SHARE`, códigos correlativos `ALM-XXX` | **Validado** (`P01`–`P11`, `P33`, `P34`) |
| **B — Auditoría M03 & Marcado Continuo `10 cm`** | Matriz completa de 3 subapartados, arrastre continuo `1×1`..`5×5` con Bresenham, desmarcado estable, `Rectángulo 10 cm`, `Mediciones 10 cm`, filtros/edición Tab 2, sync salida parcial `10 cm`, RBAC UI/API, idempotencia | **Validado** (`P12`–`P23`, `P26`–`P31`) |
| **C — Precisión CAD Real `10 cm`** | Envolvente `ceil` + `mascaraPerimetro50`, `13.3×20.7 m = 275.31 m² / 27,531 micro`, `Shoelace` real, vértices persistidos, `subceldasPorCelda` compartiendo macroceldas, `#editGeometryBtn` reparado, `RN-08` bitwise + rollback | **Validado** (`P01`–`P05`, `P24`, `P25`, `P32`) |
| **D — Datos Reales, Métricas y Rendimiento** | `metricasPisoActivo` bitwise, buscador `10 cm` (`step="0.1"` / `0.01`), `59.88 FPS p50` hasta `1M` y `150×150 m` (`2.25M`) | **Validado** (`P32`, `P35`, `benchmark_hal085.json`) |
| **E — Regresiones V11 & Instalación Limpia** | `HAL-078.2` (`0`), `HAL-078` (`16/16`), `HAL-077` (`0`), `HAL-076` (`0`), `limpia_efimera` (`0`) | **Validado** |

## 2. Hallazgos Abiertos o Futuras Mejoras (Fuera de Bloqueo)
1. **Instalación limpia desde migraciones `01..15`:** las `21` políticas RLS de `ejecucion_autenticacion` presentes en `gestion_operativa` no están empaquetadas dentro de `01..15`. Se recomienda consolidarlas en un script versionado de bootstrap al preparar futuros despliegues limpios (documentado en `COMPATIBILIDAD_Y_MIGRACION_BD.md`).
2. **Entorno local `:3000`:** ocupado por contenedor ajeno `ia-frontend`; para desarrollo/QA local usar `next start -p 3005` con `WEB_ORIGEN=http://localhost:3000,http://localhost:3005`.
3. **Archivo `deploy/scripts/empaquetar.ps1`:** presenta modificación local preexistente de 1 byte (BOM UTF-8) ajena a HAL-085; se mantuvo intacto y excluido de todos los commits.
4. **Migración 18 en producción (`gestion_operativa`):** permanece **NO aplicada** en `gestion_operativa`, conforme a `AGENTS.md` §3.
