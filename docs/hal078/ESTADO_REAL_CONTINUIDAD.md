# Estado Real y Continuidad Operacional — HAL-078

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América (`LOSANDES_CONSOLIDADO`)  
**Hito:** `HAL-078` — Migración Integral a Canvas CAD V11 Único, Paridad Visual V10, Persistencia Real de `10×10 cm` en PostgreSQL 17, Estadísticas Reales y Certificación E2E M03–M06  
**Fecha de auditoría inicial:** 27 de noviembre de 2026  
**Última actualización:** 1 de diciembre de 2026 (`HAL-081` — Consolidación de Versión Estable Canvas CAD V11 **`canvas-v11-hal078.2`** y Publicación Completa Auditada en GitHub desde `5b7403b`: `5` ramas válidas publicadas con upstream, `README.md` + estrategia `main/develop/feature/fix/hotfix/tags`, `0` secretos, `gestion_operativa` y `main` intactos)

---

## 1. Estado Git y Control de Versiones

- **Ruta raíz del repositorio:** `d:/PY_LOSANDES_CONSOLIDADO`
- **Remoto oficial:** `https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO`
- **Rama activa y publicada:** `feature/m03-canvas-v11-migracion-integral-hal078` (creada desde `9763368`, upstream `origin/feature/m03-canvas-v11-migracion-integral-hal078`)
- **Tag anotado de versión estable:** `canvas-v11-hal078.2`
- **Commits confirmados en esta rama:**
  1. `42475e4` — `feat(m03-api-db): persistencia transaccional 10 cm (bitmask 25 bits) y métricas espaciales reales [HAL-078]`
  2. `964dbca` — `feat(m03-v11): motor único Canvas V11, paridad visual V10 y operaciones 10 cm [HAL-078]`
  3. `4d90797` — `fix(m03-v11): habilitar reubicacion 10 cm y preservar seleccion submetrica por piso [HAL-078]`
  4. `edb09a7` — `test(hal078): suite E2E 14 flujos, benchmarks V11 y actualizacion documental de gobierno [HAL-078]`
  5. `9229cdc` — `fix(hal078.1): blindaje GiST y rollback 10 cm, conteo M06, E2E 16/16 y auditoria pre-produccion [HAL-078.1]`
  6. `6c2d7cf` — `perf(m03-v11): agregacion visual LOD, mosaicos espaciales LRU y optimizacion pan/zoom/pisos [HAL-078.2]`
  7. `5570ed3` — `docs(hal078-2): evidencias benchmark n=5, certificacion playwright y actualizacion de gobierno [HAL-080]`
  8. `5b7403b` — `docs(hal078-2): preparacion validacion manual en produccion, carga fria, memoria y plan despliegue M18`
  9. Commit definitivo de consolidación (`docs(release): consolidar version estable canvas-v11-hal078.2, estrategia git y continuidad`) — referenciado directamente por el tag anotado `canvas-v11-hal078.2`.
- **Integridad de alcance:** `gestion-operativa-api/src/modulos/integraciones-ia/` y código funcional `6c2d7cf` sin modificaciones; `main` y `gestion_operativa` intactos.

---

## 2. Recuperación Forense del Agente Anterior

- Al iniciar la sesión existían **0 commits HAL-078** en rama (`HEAD` = `9763368`), y `7` archivos sin confirmar con truncamiento de las últimas `248` líneas de `inventario-deposito/page.tsx`, regresión documental en 4 archivos de gobierno y cambios cosméticos de espacios en `integraciones-ia`.
- Todo el diff sucio previo quedó respaldado en [diff_sucio_recuperado_agente_anterior.patch](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/diff_sucio_recuperado_agente_anterior.patch) antes de restaurar `HEAD` y medir el avance previo heredado real (`21.0 %` sobre las 10 fases por módulos previos `HAL-074..HAL-077`, `0 %` neto nuevo en `HAL-078`).

---

## 3. Matriz Final de Cumplimiento HAL-078 (Fases A–J)

| Fase | Requerimiento | Estado Inicial Auditado | Estado Final | Evidencia Verificada |
|---|---|---|---|---|
| **A** | Migración motor V11 único | INICIADA (`25 %`) | **VALIDADA (`100 %`)** | `#btnToggleV11Engine` retirado; `MotorCapasV11` renderiza `#v4MapCanvas` y `#floorCanvas`; `HAL-076` + `HAL-078 F01` |
| **B** | Colores y paridad visual V10/V11 | PARCIAL (`30 %`) | **VALIDADA (`100 %`)** | `TYPES` + `#efb151` + `#14243c` + retícula neutra (`veloAzulPixels = 0`, `maxDeltaPct <= 1.898%`, `zoom_100_p1 = 0.0%`) en [PARIDAD_VISUAL_V10_V11.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/PARIDAD_VISUAL_V10_V11.md) |
| **C** | Funcionalidades M03 y CAD | PARCIAL (`45 %`) | **VALIDADA (`100 %`)** | `#v4ToolRect`, `#modeMeasure` solo lectura, `53,90 m²` vs `49,00 m²`, `RN-08`, salidas parciales, reubicación `10 cm` e independencia por piso `#v4Level` |
| **D** | Persistencia `10 cm` (PostgreSQL + API + UI) | INICIADA (`15 %`) | **VALIDADA (`100 %` en clon aislado)** | Migración 18 + `.rollback.sql` probada, bitmask 25 bits, `HTTP 409`, coexistencia y retrocompat `GET 200` en [PERSISTENCIA_10CM_POSTGRESQL.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/PERSISTENCIA_10CM_POSTGRESQL.md) |
| **E** | Datos y estadísticas reales | PARCIAL (`35 %`) | **VALIDADA (`100 %`)** | `scale = size * 2`, HUD dinámico (`418,900 -> 23,405 -> 10,504`), caché real y `popcount(mascara_subceldas) * 0.01 m²` |
| **F** | Entorno de pruebas aislado | NO INICIADA (`0 %`) | **VALIDADA (`100 %`)** | Backup `SHA256` (`211,250,813` B), clon `gestion_operativa_hal078_pruebas`, limpieza selectiva solo en clon, `gestion_operativa` 100 % intacta |
| **G** | E2E M03–M06 (14 flujos Playwright) | NO INICIADA (`0 %`) | **VALIDADA (`100 %`)** | [resultados_e2e_14_flujos_hal078.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/resultados_e2e_14_flujos_hal078.json) (`14/14 PASS`, `91.35 s`) + `HAL-075/076/077` `Exit 0` + `COR-08` y `0` KPIs M06 |
| **H** | Rendimiento V11 (`25k`–`1M` y M03 real) | PARCIAL (`40 %`) | **VALIDADA (`100 %`)** | [benchmark_hal078_resultados.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/benchmark_hal078_resultados.json): `:5174` `25k..1M` + M03 real `ALM-LOA-COMPLEJO` `59.9 FPS p50` / `1.30 ms` HUD / `33` draw calls |
| **I** | Regresión visual V10 vs V11 | INICIADA (`20 %`) | **VALIDADA (`100 %`)** | Capturas referencia V10 (`v10_ref_*.png`) y V11 (`v11_paridad_*.png`) + histogramas DPR `1.0/2.0` |
| **J** | Retiro de componentes V10 | NO INICIADA (`0 %`) | **VALIDADA (`100 %`)** | Conmutador V10/V11 y renderizador dual retirados; HUD oculto por defecto; rollback documentado en Git/SQL |

**Avance global HAL-078 alcanzado:** **100 % (10/10 fases VALIDADAS en clon aislado `gestion_operativa_hal078_pruebas`)**.

---

## 4. Defectos Detectados y Corregidos Durante HAL-078

1. **`scale: size / 5` en lugar de `size * 2` (`px/m`) + valores sintéticos en HUD:** Corregido en `964dbca`.
2. **Confirmación bloqueada al reubicar con bloques `10×10 cm`:** El botón `Confirmar Reubicación` solo validaba `celdasSeleccionadasOp.size === 0`; corregido en `4d90797` para validar `celdasSeleccionadasOp.size > 0 || resumenMicroReub.cantidadMicroceldas > 0` y limpiar selecciones al abrir modo reubicación o cambiar piso destino.
3. **Regresión de independencia por piso en `#v4Level`:** `limpiarSeleccionOp()` introducido en `964dbca` limpiaba la selección `10 cm` del piso anterior al cambiar `#v4Level`; corregido en `4d90797` parametrizando `limpiarSeleccionOp(opciones?: boolean | React.MouseEvent)` con `limpiarSeleccionOp(true)` en `#v4Level` (`HAL-077 [PASS][10CM][PISOS]`).

---

## 5. Continuidad Operacional (Para Futura Sesión o Despliegue)

- **Qué leer primero:** `AGENTS.md`, `HANDOFF.md`, este archivo (`docs/hal078/ESTADO_REAL_CONTINUIDAD.md`) y verificar `git status -sb`.
- **Estado de servicios locales:** PostgreSQL 17 (`:5433`), API NestJS (`:4000` conectada exclusivamente a `gestion_operativa_hal078_pruebas` con `SGO_IA_MASTER_KEY_FILE`), Web Next.js dev (`:3000`), Benchmark Vite preview (`:5174`).
- **Pendiente exclusivamente por autorización del responsable:**
  1. Aplicar [20261127_18_microceldas_10cm_persistencia_hal078.sql](file:///d:/PY_LOSANDES_CONSOLIDADO/Base_Datos_Gestion_Operativa_v06/propuestas_migracion/20261127_18_microceldas_10cm_persistencia_hal078.sql) a la base empresarial `gestion_operativa` (tras confirmar respaldo).
  2. Cambiar `BD_NOMBRE=gestion_operativa` en producción/local si se desea operar con persistencia `10 cm` en la base principal.
  3. Autorizar `git push` / fusión de rama cuando el responsable lo instruya.

---

## 6. Cierre de Auditoría Pre-Producción `HAL-078.1` (28 de noviembre de 2026)

1. **Defectos corregidos (`AUD-01..AUD-04`):** Firma MD5 sin `SUM(mascara_subceldas)` en `InteligenciaEspacialService`; `COUNT(DISTINCT (almacen_id, nivel_edificio_id, fila, columna))` en `ArchivoRepositorio`; restricción `EXCLUDE USING gist` (`btree_gist` + `intarray` + `mascara_a_indices_subceldas`) más bloqueo ordenado `(fila, columna)` y `FOR UPDATE` en `InventariosRepositorio`; bloqueo estricto de `.rollback.sql` (`ROLLBACK_BLOQUEADO_DATOS_10CM`) ante cualquier registro activo o histórico de `10 cm`.
2. **Certificación en clones efímeros desechables (`0` residuales):**
   - Restore `211,250,813` B (`13.28 s`, `0` huérfanos FK) y reconciliación `465 = 296 liberado + 136 activo + 33 reubicado` ([auditoria_hal078_1_restore_y_reconciliacion_465.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/auditoria_hal078_1_restore_y_reconciliacion_465.json)).
   - Concurrencia SQL cruda (`READ COMMITTED` y `REPEATABLE READ` GiST `SnapshotDirty` bajo RLS) y rollback `RB-4a..4d` ([auditoria_hal078_1_sql_concurrencia_y_rollback.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/auditoria_hal078_1_sql_concurrencia_y_rollback.json)).
   - Suite E2E **`16/16` PASS** (`85.56 s`, incluyendo `F15` `9/9` `HTTP 400` y `F16` `6/6` baterías concurrentes) ([auditoria_hal078_1_e2e_16_flujos.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/auditoria_hal078_1_e2e_16_flujos.json)) + `HAL-076` (`38.12 s`) + `HAL-077` (`Exit 0`).
   - Explicación técnica de `:5174` `1M` (`143,583` `fillRect`/frame y `offscreenGrid = null` en `#btn-fit` → `10–12 FPS` frente a `59.9 FPS` con culling `98.82 %`) y M03 `:3000` ([auditoria_hal078_1_rendimiento_y_paridad.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/auditoria_hal078_1_rendimiento_y_paridad.json)).
   - Exclusión Git (`0` backups/secretos rastreados) e inmutabilidad `gestion_operativa` ([auditoria_hal078_1_integridad_empresarial_final.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/evidencias/auditoria_hal078_1_integridad_empresarial_final.json)).
3. **Dictamen formal (`AUDITORIA_PRE_PRODUCCION_HAL078_1.md`):** **`APROBADO CON LIMITACIONES`**.

---

## 7. Cierre de Optimización Gráfica y Certificación Integral `HAL-078.2` (`HAL-080`, 1 de diciembre de 2026)

1. **Superación de limitaciones gráficas de `HAL-078.1` (`6c2d7cf`):**
   - **Banco `1,000,000` (`:5174`, `canvas2d_v11`):** Eliminadas las `143,583` llamadas `fillRect`/frame mediante tiles mipmap `8×8` (`125×125`), agregación visual en 4 niveles LOD (`5×5`, `2×2` con corte exacto `62.5`, `1×1` texel, RLE 2D streaming sin GC en `LOD 3`) con histéresis `±0,08 px` e `idleSkipped` en reposo (`0` draw calls) sin alterar la matriz física `10×10 cm` (`Uint8Array`).
   - **Motor M03 V11 (`MotorCapasV11` + `SpatialTileManager` + `page.tsx`):** Híbrido Panorama Multi-Piso LRU (`<= 1,1 MP`, `8` slots) + mosaicos espaciales `32×32` (`128 MiB`, pool `24`), topología de bordes precalculada, firmas `WeakMap` + FNV-1a/dual-64-bit, pintura incremental en pan (`esSoloScroll` + `clip()` a bordes nuevos), doble trazo nítido en `geo.outline` (`size >= 16`) y escalado CSS transitorio en ráfagas `wheel` (`95 ms` settle `1:1`) preservando anclaje `<= 0,0004 px`.
2. **Mediciones frescas (`n = 5` por escenario) y certificación Playwright (`4/4` suites):**
   - **`:5174` (`25k`, `100k`, `300k`, `1M`):** Todos en **`59.88 FPS p50`** en reposo e interacción continua (`1M` reposo `12.00 → 59.88 FPS`, `143,583 → 0` draws, CPU `94.18 % → 3.64 %`; `1M` interacción `p5: 12.90 → 59.88 FPS`, `8.53` draws `-99.97 %`, CPU `91.82 % → 6.13 %`).
   - **`:3000` M03 (`ALM-LOA-COMPLEJO`):** Zoom `ft_p95: 1,308.11 → 16.80 ms` (`-98.72 %`), Pan `150 %` `draws: 735 → 0` (`rebuild 178.60 → 0.02 ms`, `28` hits), Cambio de piso `P1 ↔ P2 @100%`: `ft_p95: 189.98 → 16.80 ms` (`lat_p95: 228.12 → 34.82 ms`, `4` hits / `0` misses).
   - **Playwright & Compilación:** `tests_playwright_hal078_2_optimizacion_v11.py` (`Exit 0`), `tests_playwright_hal078_migracion_v11_integral.py` (**`16/16` PASS**, `83.94 s`), `HAL-076` (`51.50 s`) y `HAL-077` (`116.64 s`) sobre clon efímero `gestion_operativa_hal078_efimera_cert2` (ya eliminado); `next build` (`HAL-071`, `21/21` páginas) y `nest build` `Exit 0`; **`gestion_operativa` (`465`, `0` DDL v18) e `integraciones-ia/` (`0` bytes) 100 % intactos**.
3. **Documentación exclusiva (`docs/hal078/hal078-2/`) y Dictamen:** [ESTADO_INICIAL.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/ESTADO_INICIAL.md), [OPTIMIZACIONES_IMPLEMENTADAS.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/OPTIMIZACIONES_IMPLEMENTADAS.md), [BENCHMARK_ANTES_DESPUES.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/BENCHMARK_ANTES_DESPUES.md), [RESULTADOS_PLAYWRIGHT.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/RESULTADOS_PLAYWRIGHT.md), [COMPILACION_PRODUCCION.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/COMPILACION_PRODUCCION.md) y [DICTAMEN_FINAL_HAL078_2.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/DICTAMEN_FINAL_HAL078_2.md) (**`APROBADO PARA DESPLIEGUE`**).

---

## 8. Preparación de Validación Manual Empresarial y Despliegue (1 de diciembre de 2026)

1. **Estabilización en Compilación de Producción (`next start -p 3000`):**
   - Restaurado `inventario-deposito/page.tsx` al estado limpio de `5570ed3` (`527,378` B / `12,789` líneas, `0` bytes modificados en Canvas V11 ni en `integraciones-ia/`), verificado `tsc --noEmit` (`Exit 0`), `pnpm run build` (`21/21` páginas, `Exit 0`) y levantado `pnpm exec next start -p 3000` con proxy `/api/v1` hacia `:4000` (conectado **exclusivamente** a `gestion_operativa_hal078_pruebas`).
2. **Datos de Prueba Coherentes (`TEST-PW-MAN-*`) e Integridad de Configuración Existente:**
   - Ejecutado [preparar_datos_validacion_manual.py](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/preparar_datos_validacion_manual.py) vía interfaz real en `:3000` ([datos_prueba_validacion_manual.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/datos_prueba_validacion_manual.json)), conservando `5` almacenes y `32` zonas activas: `TEST-PW-MAN-PEND-01/26` (pendiente M06), `TEST-PW-MAN-MAC-01` (`50×50 cm`, `1,00 m²` Piso 1), `TEST-PW-MAN-MIC-A` + `TEST-PW-MAN-MIC-B` (`10×10 cm` coexistentes en `F73-C40`, `0,04 + 0,04 m²`), `TEST-PW-MAN-PARC-01` (salida parcial `10 cm`, `mascara=6144` activa + `192` liberada, `↓ ↑` M06), `TEST-PW-MAN-REUB-01` (`Plataforma C-2A (Piso 2)`, `0,50 m²` mediante `Piso Destino *`) y `TEST-PW-MAN-HIST-01` (`liberado`, desacople `COR-08` intacto). Capturas: [manual_piso1_prod.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/manual_piso1_prod.png), [manual_piso2_prod.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/manual_piso2_prod.png), [manual_m06_prod.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/manual_m06_prod.png).
3. **Verificación de Carga Inicial Fría y Estabilidad `60` Ciclos en Producción (`next start`):**
   - [verificar_carga_fria_y_memoria_prod.py](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/verificar_carga_fria_y_memoria_prod.py) → [verificacion_carga_fria_y_memoria_prod.json](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/verificacion_carga_fria_y_memoria_prod.json) & [manual_post_60_ciclos_prod.png](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/evidencias/manual_post_60_ciclos_prod.png):
   - **Caché fría (`n=3`, `cacheDisabled=true`):** mediana `m03Ready = 719.86 ms` (`TTFB 6.1 ms`, `loadEvent 83.5 ms`, transferencia `482.5 KB`, `0/54` cacheados); recarga tibia `404.62 ms` (`30.7 KB`, `28/49` cacheados).
   - **Estabilidad `60` ciclos:** `0` errores, `1.1 m²` preservado, `59.88 FPS p50` (`ft_p95 16.8 ms`, `Rebuild 0.00 ms`, `Caché 99.6%`), `domNodes` `2885 → 2886` (`+1`), `jsHeapUsed` `9.64 → 17.05 MB` (`+7.41 MB` de C10 a C60, por debajo del umbral `15 MB`).
4. **Guía Manual y Procedimiento de Despliegue Migración 18 (Sin Ejecutar):**
   - [GUIA_VALIDACION_MANUAL_EMPRESARIAL.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/GUIA_VALIDACION_MANUAL_EMPRESARIAL.md) y [PROCEDIMIENTO_DESPLIEGUE_MIGRACION_18.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/PROCEDIMIENTO_DESPLIEGUE_MIGRACION_18.md) listos para autorización expresa del responsable, manteniendo `gestion_operativa` (`465 = 136/296/33`, `0` DDL v18, `0` conexiones activas) y `main` (`3c6c253`) intactos.

---

## 9. Consolidación de Versión Estable `canvas-v11-hal078.2`, Publicación en GitHub y Estrategia Incremental (1 de diciembre de 2026)

1. **Auditoría Pre-Push (`HAL-081`):**
   - Escaneados íntegramente los `8` commits salientes (`9763368`..`5b7403b`) y las `25` ramas locales frente a `git ls-remote origin`: **`0` secretos**, **`0` API keys**, **`0` `.env`**, **`0` respaldos SQL grandes** (`respaldo_pre_hal078_20261127.sql` de `211 MB` y `respaldo_fase0_diagnostico_20261027.sql` de `119 MB` excluidos por `.gitignore`) y **`0` truncamientos**.
   - Ampliado `.gitignore` (`!Base_Datos_Gestion_Operativa_v06/propuestas_migracion/*.sql`) para versionar también `20261120_17_propuesta_proveedores_universales_hal077.sql` junto con `16`, `18` y `18.rollback`.
2. **Versión Estable de Referencia y Publicación en GitHub:**
   - Tag anotado **`canvas-v11-hal078.2`** creado sobre el commit definitivo de consolidación en `feature/m03-canvas-v11-migracion-integral-hal078` y publicado en `https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO`.
   - Publicadas individualmente con `-u` (sin `--force` ni `--all`) las `5` ramas válidas con historial propio pendiente (`hal078`, `m03-m06-ingresos-unificados-pdf-ia-v01`, `m03-cad-navegacion-ux-v01`, `m03-paridad-mapas-correcciones-v01`, `ui-ux-v07-design-system-pro`); `18` ramas ya sincronizadas quedaron en paridad (`0` pendientes) y se excluyeron `main` y `experiment/benchmark-renderizadores-1m-v01` (divergida con commits remotos posteriores, `63e0a0d` ya incluido en `9763368`).
3. **Estrategia de Evolución Continua y Guía para Futuras Sesiones:**
   - **Ramas:** `main` (producción aprobada) · `develop` (integración) · `feature/*` · `fix/*` · `hotfix/*` · `Tags` (`canvas-v11-hal078.2`).
   - **Protocolo:** Toda futura conversación leerá [`README.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/README.md), [`AGENTS.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/AGENTS.md), [`HANDOFF.md`](file:///d:/PY_LOSANDES_CONSOLIDADO/HANDOFF.md) y este documento, aplicará `ANALIZAR → IMPLEMENTAR → PROBAR → ACTUALIZAR TRAZABILIDAD → ACTUALIZAR HANDOFF → VERIFICAR ESTADO → ENTREGAR RESULTADO`, preservará regresiones de Canvas V11 y M03–M06 y respetará el aislamiento entre desarrollo (`*_pruebas`), clones efímeros y producción (`gestion_operativa`).
