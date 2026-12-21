# Auditoría Inicial Exhaustiva M03 (`HAL-085`)

**Fecha:** 21 de diciembre de 2026  
**Rama:** `feature/hal085-gestion-almacenes-cad-precision-10cm` (sobre `54879dc` / `d922dee` / tag base `canvas-v11-hal078.2` `6dfe823`)  
**Alcance:** `gestion-operativa-web/src/app/(sistema)/inventario-deposito/page.tsx` (`12,788` líneas), `editor-plano/page.tsx` (`1,615` líneas), `src/compartido/canvas-v11/*`, `gestion-operativa-api/src/modulos/almacenes/**`, `inventarios/**`, `autenticacion/infraestructura/roles.guard.ts`, y esquema PostgreSQL `01..15` + Propuesta `18`.

> **Nota de numeración:** `HAL-084` ya estaba ocupado por el cierre documental del despliegue real en VPS `losandesc.sytes.net` (`2026-12-15`). Esta iniciativa se consolida oficialmente como **`HAL-085`**.

---

## 1. Verificación de los Hallazgos Preliminares (`H01`–`H06`)

| ID | Hallazgo Preliminar | Estado Verificado | Evidencia Exacta en Código |
|---|---|---|---|
| **H01** | Gestión incompleta de almacenes | **CONFIRMADO (Ampliado)** | En UI solo existen `#warehouseNew` y `#warehouseEdit` (`page.tsx:5664-5680`); no existe botón de baja/desactivación/archivado/reactivación ni listado de inactivos. En API, `listarAlmacenes` (`almacenes.repositorio.ts:64`) filtra `esta_activo = true`, `eliminarAlmacen` solo verifica `zonas` y `asignaciones_cuadrantes_inventario` (omite Kardex, bloqueos, M04 y M06), `actualizarAlmacen` no sincroniza `niveles_edificio` al cambiar `cantidad_pisos`, y los códigos `ALM-*` usan `Math.random()` sin reintento ni bloqueo transaccional (`ALM-100..999` en FE, `ALM-1000..90999` en BE). |
| **H02** | Marcado submétrico `10 cm` sin arrastre | **CONFIRMADO** | `manejarPointerDownOp` (`page.tsx:3674-3699`) aplica un solo bloque y retorna sin `setPointerCapture` ni estado de trazo; `manejarPointerMoveOp` (`3824-3839`) solo actualiza `preview10Ref`. Además, `aplicarBloqueValidado` (`marcador-submetrico-10cm.ts:368-409`) hace toggle, lo cual provocaría parpadeo al arrastrar bloques solapados `2×2..5×5`. |
| **H03** | Resolución CAD todavía basada en `50 cm` | **CONFIRMADO** | `METERS = 0.5`, `COLS = Math.round(ancho / 0.5)`, `ROWS = Math.round(largo / 0.5)` (`page.tsx:179,1239-1241`, `motor-geometria-10cm.ts:67-68`, `almacenes.repositorio.ts:407`, `inteligencia-espacial.service.ts:436`, `inventarios.repositorio.ts:2371`). En `13.3 × 20.7 m`, `Math.round` produce `27 × 41` (`13.50 × 20.50 m`), desbordando `+20 cm` en X y **amputando `20 cm` reales en Y**. `GrupoCadV05` carece de máscara de subceldas `10 cm` (`subceldasPorCelda`). |
| **H04** | Perímetros personalizados omitidos | **CONFIRMADO** | `guardarAlmacen()` (`page.tsx:4771-4789`) **no envía `vertices`** en `POST`/`PUT /almacenes`. El frontend usa `'poligono_libre'` (`page.tsx:41`) mientras DTO/BD usan `'poligono'` (`almacen.dtos.ts:25`, Migración `12:5`). `CrearAlmacenCasoUso` (`115-124`) e `InteligenciaEspacialService` (`300, 484-493`) ignoran `forma` y caen al rectángulo completo cuando `vertices` está vacío. |
| **H05** | Cálculo aproximado de superficies | **CONFIRMADO** | `#warehouseAreaEstimate` (`page.tsx:9290`) multiplica `W × L` por constantes arbitrarias (`0.74`, `0.78`, `0.8`, `1`), que **no coinciden** con los polígonos trazados por `geo.polygon()` (`0.828`, `0.7492`, `0.87`) y para `poligono_libre` ignora los vértices usando `1`. |
| **H06** | Validaciones inconsistentes y fallback silencioso | **CONFIRMADO** | `#warehouseWidth` y `#warehouseLength` (`page.tsx:9234-9259`) usan `step="0.5"`, `min="5"`, `max="150"` y `parseFloat(e.target.value) || 20` / `|| 13`, impidiendo vaciar el campo o ingresar `13.3` / `20.7`. En API, `almacen.dtos.ts` permite `@Min(1)` sin `@Max`, y `cantidadPisos` carece de `@IsInt()`. Mismo problema en `#v5FloorInset` / `#v5FloorHeight` (`step="0.5"`). |

---

## 2. Hallazgos Adicionales Descubiertos en la Auditoría Profunda (`HAL-M03-01`..`HAL-M03-11`)

| Código | Severidad | Descripción y Ubicación Exacta |
|---|---|---|
| **HAL-M03-01** | **CRÍTICA** | Flujo `📐 Editar cuadrantes de la zona` (`#editGeometryBtn`) roto: al hacer clic en `#floorCanvas`, `manejarPointerDownCad` (`page.tsx:4149,4173`) borra la selección previa si no hay `Shift` y anula `grupoActivoId`, desmontando `#groupInspector` y desapareciendo `#saveGeometryBtn` / `#cancelGeometryBtn`. Además no permite retirar celdas propias. |
| **HAL-M03-02** | **CRÍTICA** | `inventario-deposito/page.tsx` no consulta `useAutenticacion()` (todos los botones de escritura/configuración visibles para roles de solo lectura). `RolesGuard` (`roles.guard.ts:41-52`) no incluye `'configurar'` en `ACCIONES_SENSIBLES`, permitiendo pasar a usuarios con `'escribir'` hasta fallar en RLS. `PlanoController` (`plano.controller.ts:32`) solo tiene `@UseGuards(AuthGuard)` sin `RolesGuard` ni `@PermisoRequerido`. Mutaciones optimistas CAD (`guardarGrupoCad`, `guardarGeometriaGrupoCad`, `liberarCuadrantesGrupoActivo`) no revierten estado en `.catch()`. |
| **HAL-M03-03** | **CRÍTICA** | Falta bloqueo anti-doble-clic (`disabled` / `ref`) e idempotencia estable en Ingreso (`#v4SubmitIngreso`), Salida (`#btnConfirmarSalida`, `#btnConfirmarSalidaFlotante` generan UUID nuevo en cada clic), Reubicación y modales de Almacén/Piso/Grupo. |
| **HAL-M03-04** | **CRÍTICA** | Coexistencia silenciosa de `celdasSeleccionadasOp` (`50 cm`) y `marcador10Ref` (`10 cm`): la UI muestra `50 cm` cuando ambas están pobladas (`page.tsx:5615`), pero `manejarSubmitIngreso` (`4445`) y `manejarReubicarTraslado` (`5526`) envían `micro10` descartando `50 cm`. |
| **HAL-M03-05** | **CRÍTICA** | Buscador de espacios (`page.tsx:6933-6969`, `inteligencia-espacial.service.ts:1017-1238`, `almacen.dtos.ts:160-174`) limitado a `>= 0.50 m` / `>= 0.25 m²`, sin leer `mascara_subceldas` ni `bloqueos_inventario`, y tratando cuadrantes macro parcialmente ocupados como completamente llenos. |
| **HAL-M03-06** | **ALTA** | Fuga de `#barraFlotanteDespachoLienzo` (`modoSalidaLienzoPrincipal`) y `modoReubicacion` al cambiar de almacén, piso, pestaña o herramienta; no valida que `nivelActivo` coincida con el piso del lote en despacho. |
| **HAL-M03-07** | **ALTA** | Clave errónea al limpiar `micro10` en reubicación (`${alm}:${pisoId}` vs `${alm}::piso:${pisoNum}` en `page.tsx:5484,6248`); segundo selector `Piso Destino` (`7111-7118`) omite limpiar y deja `console.log('M03_DEBUG: ...')`. |
| **HAL-M03-08** | **ALTA** | Rectángulos de medición (`medicionOp`, `medicionCad`) quedan dibujados permanentemente al cambiar de modo; CAD carece de botón/tecla para limpiar `medicionCad`; ambos miden en múltiplos de `0.50 m`. |
| **HAL-M03-09** | **ALTA** | Desincronización en Modal de Salida Parcial (`page.tsx:10080-10293`): marcar microceldas en subgrilla `5×5` actualiza `subceldasSalidaMaskPorCoord` pero no `celdasSeleccionadasSalida`, dejando contadores y chips en `0` o desfasados. |
| **HAL-M03-10** | **ALTA** | Bugs de UUID en `#v5FloorModal` / `#groupLevel` (`Number(nivelActivo) === 1` da `false` cuando `nivelActivo` es UUID, permitiendo `retiro_m > 0` en Piso 1); `#resetBtn` no valida `RN-08`; faltan botones UI de eliminar almacén/piso; colisión `23505` en BD al recrear un piso eliminado por `UNIQUE` no parcial; crash `23514` al intentar crear piso 11. |
| **HAL-M03-11** | **MEDIA** | En Tab 2 (`Control de Ingresos`): columna `Zona` cae a `'Zona de estiba'` tras `F5`; endpoint `PATCH /inventario/ingresos-deposito/:movimientoId/informacion-general` sin UI en M03; sin filtros por Estado/Piso/Zona ni búsqueda por RUC/placas/cuadrante/responsable; sin estado vacío filtrado; sin botón directo `Ver PDF` en `VisorPdfModal`; doble asignación a `window.__m03` (`L4275` y `L4973`). |

---

## 3. Diagnóstico de Ruta Legada Huérfana: `inventario-deposito/editor-plano/page.tsx`

- Archivo de `1,615` líneas heredado de la fase temprana `LAY 02–06` (SVG 2D/3D), con **`0` enlaces** desde el shell ni desde M03.
- **Riesgos detectados:** ejecuta `POST /almacenes/:id/planos` automáticamente en `useEffect` si no existen revisiones (creando revisiones sin `datos_malla` y con contorno fijo `60 × 40 m`), muestra métricas hardcodeadas falsas (`4,000.00 m²`, `8.50 m`, `34,000 m³`) y depende de `PlanoController` que carece de `RolesGuard`.
- **Acción en `HAL-085`:** Blindar `PlanoController` con `RolesGuard` + `@PermisoRequerido`, eliminar la auto-escritura en `editor-plano/page.tsx` y presentar un aviso controlado que redirija al Diseñador CAD V11 oficial (`/inventario-deposito`), proponiendo su retiro definitivo en una futura limpieza previa aprobación del responsable.

---

## 4. Verificación de `validarCuadrantesEnZonaEstibaCad` y Persistencia Submétrica

- `operacion.almacenes` ya almacena `ancho_m numeric(8,2)` y `largo_m numeric(8,2)` (precisión `1 cm`).
- `Migración 18` ya provee `mascara_subceldas` (25 bits), `resolucion_cm` (`10 | 50`), trigger `pg_advisory_xact_lock` y constraint `EXCLUDE USING gist`.
- **Brecha actual:** `validarCuadrantesEnZonaEstibaCad` (`inventarios.repositorio.ts:2353-2472`) solo valida `g.cells.includes(cellIndex)` a `50 cm`, ignorando `mascaraSubceldas`, el perímetro real (`13.3 × 20.7 m`, formas irregulares, `retiro_m`) y los bordes parciales de zonas CAD a `10 cm`. Además, tiene el bug `datosMalla.groups[pisoKey] || datosMalla.groups[nivelId]` cuando `groups[pisoKey]` es `[]`.
- **Solución `HAL-085`:** Crear utilidad geométrica canónica compartida en backend y frontend con `cols50 = ceil(round(W*100)/50)`, `rows50 = ceil(round(L*100)/50)`, `cols10Fisicas = floor(round(W*100)/10)`, `rows10Fisicas = floor(round(L*100)/10)`, máscara perimetral conservadora `10×10 cm` y `subceldasPorCelda` opcional en cada grupo CAD (sin requerir Migración 19 redundante).
