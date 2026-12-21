# HAL-085 — Evidencia Integral de Pruebas Playwright

**Rama:** `feature/hal085-gestion-almacenes-cad-precision-10cm`
**Fecha:** 21 de diciembre de 2026
**Entorno:** Chromium real (headless), Next.js producción (`http://localhost:3005`), API NestJS (`http://127.0.0.1:4000/api/v1`), PostgreSQL 17 aislado (`gestion_operativa_hal085_pruebas`).
**Cero mutaciones `window.__m03`:** Todas las operaciones se ejecutaron con interacciones reales de ratón, teclado, formularios y verificación directa en PostgreSQL (`operacion.almacenes`, `operacion.niveles_edificio`, `operacion.asignaciones_cuadrantes_inventario`, `operacion.asientos_inventario`).

## 1. Suite Principal HAL-085 (`tests_playwright_hal085_almacenes_cad_10cm.py`) — `35/35 PASS`

Archivo de evidencia: [`resultados_playwright_hal085.json`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal085/evidencias/resultados_playwright_hal085.json)

| ID | Descripción | Resultado | Evidencia Principal |
|---|---|---|---|
| **P01** | Crear almacén rectangular decimal `13.3 × 20.7 m` | **PASS** | `ancho_m=13.3`, `largo_m=20.7`, `275.31 m²`, `27,531` microceldas teóricas, persistido tras `F5` (`p01_almacen_13_3x20_7.png`) |
| **P02** | Crear almacén en L paramétrico (`12×10`, brazo `6`, recorte `4`) | **PASS** | Área Shoelace exacta `96 m²`, perímetro `44.00 m` |
| **P03** | Crear almacén en T paramétrico (`10×10`, cabeza `4`, tronco `4`) | **PASS** | Área Shoelace exacta `64 m²`, perímetro `40.00 m` |
| **P04** | Crear almacén trapezoidal (`12×8`, base inferior `8`) | **PASS** | Área Shoelace exacta `80 m²`, perímetro `36.49 m` |
| **P05** | Crear perímetro personalizado y verificar vértices | **PASS** | Pentágono `88 m²`, 5 vértices persistidos en PG y recargados en formulario tras `F5` |
| **P06** | Editar datos administrativos desde `Gestionar almacenes` | **PASS** | Tabla de 9 columnas (`p06_gestionar_almacenes.png`), edición y persistencia de nombre y dirección |
| **P07** | Gestionar varios pisos (crear Piso 2 retiro `1.2 m` / alt `4.2 m`, eliminar, bloquear último) | **PASS** | Piso 2 creado y eliminado vía UI; intento de eliminar último piso rechazado HTTP `400` |
| **P08** | Desactivar/eliminar lógicamente almacén sin dependencias (UI) | **PASS** | `esta_activo = false` tras confirmación en `Gestionar almacenes` |
| **P09** | Rechazar desactivación con mercadería activa (UI + API) | **PASS** | Bloqueado en modal UI y HTTP `409` en `PATCH /almacenes/:id/estado` |
| **P10** | Archivar almacén sin stock con historial y reactivar (UI) | **PASS** | Archivado preservando historial (`1` movimiento) y reactivado en UI |
| **P11** | Rechazar cambios geométricos incompatibles (UI) | **PASS** | Reducción a `1.0 m` rechazada en `#warehouseValidation`; `ancho_m` preservado en `13.3 m` |
| **P12** | Marcado continuo `1×1` | **PASS** | `11` microceldas (`0.11 m²`) |
| **P13** | Marcado continuo `2×2` | **PASS** | `24` microceldas (`0.24 m²`) |
| **P14** | Marcado continuo `3×3` | **PASS** | `39` microceldas (`0.39 m²`) |
| **P15** | Marcado continuo `4×4` | **PASS** | `56` microceldas (`0.56 m²`) |
| **P16** | Marcado continuo `5×5` | **PASS** | `75` microceldas (`0.75 m²`) |
| **P17** | Desmarcado continuo | **PASS** | `75 → 0` microceldas |
| **P18** | Marcado rápido sin huecos (Bresenham, `steps=1`) | **PASS** | `16` microceldas (`0.16 m²`) continuas (`p18_marcado_continuo_10cm.png`) |
| **P19** | Selección rectangular `10 cm` (4 direcciones) | **PASS** | `36` microceldas (`0.36 m²`) |
| **P20** | Pan sin selección accidental | **PASS** | Selección preservada `36 → 36` |
| **P21** | Medición `10 cm` solo lectura + `Escape` | **PASS** | Sin modificación de inventario ni selección |
| **P22** | Bloqueo de pasillos y bordes durante arrastre | **PASS** | `8` microceldas válidas conservadas; pasillo y borde fuera de `13.3 m` rechazados HTTP `400` |
| **P23** | Bloqueo de microceldas ocupadas | **PASS** | HTTP `409` al intentar asignar sobre microcelda ocupada |
| **P24** | Crear/editar zonas CAD `10 cm` compartiendo cuadrante macro | **PASS** | `Estiba Precisión 10cm` (`136.99 m²`) y `Pasillo Submétrico 10cm` (`2.66 m²`) compartiendo fila macro `20`; `#editGeometryBtn` mantuvo abierto el inspector |
| **P25** | Persistencia de perímetros/zonas/dimensiones tras `F5` | **PASS** | Ambas zonas y sus máscaras `subceldasPorCelda` persistidas |
| **P26** | Cambio de almacén/piso sin mezclar selecciones ni barras flotantes | **PASS** | `#barraFlotanteDespachoLienzo` ausente al cambiar de almacén |
| **P27** | Buscador `10 cm` + ingreso (`5` bultos ≠ `26` micro) + Pestaña 2 filtros/edición | **PASS** | Encontró `Estiba Precisión 10cm` para `1.3 × 2.4 m`; ingreso, filtros y modal `ModalEditarIngresoM03` verificados |
| **P28** | Reubicación de mercancía (UI) | **PASS** | `4` asignaciones activas en destino tras confirmar reubicación |
| **P29** | Salida parcial `10 cm` (UI) | **PASS** | Saldo verificado en `operacion.asientos_inventario`: `3.0` |
| **P30** | Salida total (UI) | **PASS** | `0` asignaciones activas remanentes |
| **P31** | Integración M03–M06 (`COR-08` y `0` KPIs) | **PASS** | `0` tarjetas KPI en `/archivo-documental` y custodia preservada |
| **P32** | Compatibilidad de datos históricos (`ALM-LOA-COMPLEJO`) | **PASS** | `53.90 m²` CAD vs `49.00 m²` / `196` celdas en `Franja Superior de Estiba SC` (`138` asignaciones activas en clon de pruebas; `136` en `gestion_operativa` intacta) |
| **P33** | Permisos RBAC (`401`/`403` y UI solo lectura) | **PASS** | Sin sesión `401`; operador sin `configurar`: `POST=403`, `PATCH=403`, `CAD=403`, `#warehouseNew`/`#warehouseEdit` ausentes en DOM |
| **P34** | Concurrencia real (ingreso vs desactivación simultánea) | **PASS** | Ingreso `201`, desactivación `409`, estado consistente (`esta_activo=true`, `stock=1`) |
| **P35** | Telemetría Canvas V11 en M03 real | **PASS** | `tilingActivo=true`, `batchingActivo=true`, `0` nodos Canvas V10 |

## 2. Escenario 1 — Instalación Limpia Efímera (`gestion_operativa_hal085_limpia_efimera`)
Evidencia: [`validacion_instalacion_limpia.json`](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal085/evidencias/validacion_instalacion_limpia.json)
- Migraciones `01..15` + `20261127_18_microceldas_10cm_persistencia_hal078.sql`: **`MIG_DONE_EXIT=0`**.
- Estado vacío honesto verificado (`0` opciones en `#warehousePicker`, `○ Sin almacén activo`).
- Creación de `ALM-PW-CLEAN` (`13.3 × 20.7 m`), zona CAD `10 cm` y persistencia tras `F5`: **`PASS`**.
- Hallazgo operativo documentado: en instalación limpia se requirió replicar las `21` políticas RLS de `ejecucion_autenticacion` existentes en `gestion_operativa` (no incluidas en migraciones `01..15`).
- Base efímera eliminada (`DROP DATABASE ... WITH (FORCE)`).

## 3. Suites de Regresión Obligatorias Canvas V11 (`4/4 PASS`)

| Suite | Resultado | Evidencia clave |
|---|---|---|
| `tests_playwright_hal078_2_optimizacion_v11.py` | **PASS (`Exit 0`)** | `75` draw calls activos en `1M` (`-99.9478%`), `0` en reposo, `P1↔P2` `hits=4 misses=0 rebuild=0.0ms`, `53.90/49.00 OK`, M06 `0` KPIs |
| `tests_playwright_hal078_migracion_v11_integral.py` | **PASS (`16/16`, `50.36 s`)** | `F01` (`y <= 420` tras compactar `.warehouse-bar`), `F02–F14` OK, `F15` `8/8` HTTP `400`, `F16` `6/6` baterías concurrencia OK |
| `tests_playwright_hal077_canvas_zoom_marcado.py` | **PASS (`Exit 0`)** | DPR `1.0 / 1.25 / 1.5 / 2.0` error anclaje `0.0000–0.0001 px`, `10 cm` atómico OK, `59.9 FPS` hasta `1M` |
| `tests_playwright_hal076_canvas_v11.py` | **PASS (`Exit 0`, `28.55 s`)** | Motor único V11, HUD diagnóstico A/B funcional, `59.9 FPS` / `16.7 ms` p50/p95 @ `1M` |

## 4. Defectos Reales Detectados y Corregidos por las Pruebas
1. **`modal-editar-ingreso-m03.tsx`:** enviaba `clienteNombre` en lugar de `cliente` exigido por `ActualizarInformacionGeneralIngresoDto` (corregido, recompilado y revalidado en `P27`).
2. **`.warehouse-bar` en `page.tsx`:** al añadir `#btnGestionarAlmacenes` hacía wrap y empujaba `#v4MapCanvas` a `y=427.75 px` (`> 420 px`). Se compactó `.warehouse-bar` a una sola línea (`flex-wrap: nowrap`), recuperando `y <= 420 px` (`HAL-078 F01 PASS`).

## 5. Notas de Auditoría Independiente (Agente H)
- `consoleErrors` en `resultados_playwright_hal085.json` contiene exactamente **2 mensajes esperados** (`HTTP 409 Conflict`) originados por las pruebas negativas controladas de bloqueo con stock activo (`P09`) y microcelda ocupada (`P23`).
- `validacion_instalacion_limpia.json` almacena el resumen (`estadoVacioHonesto` + `ALM-PW-CLEAN` `13.3 × 20.7 m`); el script `validar_bd_limpia_hal085.py` ejecutó además la creación de zona CAD `10 cm` y aserción post-`F5` (`CLEAN_TEST_OK`).
