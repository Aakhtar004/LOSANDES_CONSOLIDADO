# HAL-085 — Gestión CRUD Integral de Almacenes y Pisos

**Rama:** `feature/hal085-gestion-almacenes-cad-precision-10cm`
**Fecha:** 21 de diciembre de 2026
**Estado:** Validado end-to-end mediante Playwright (`P01`–`P11`, `P33`, `P34`) e instalación limpia `gestion_operativa_hal085_limpia_efimera`.

## 1. Resumen de Implementación

Se incorporó un administrador dedicado accesible desde la barra superior de M03 mediante el botón **`Gestionar almacenes`** (`#btnGestionarAlmacenes`, `data-testid="btn-gestionar-almacenes"`), manteniendo intacto el selector rápido `#warehousePicker` para la operación cotidiana.

### Componentes Nuevos y Actualizados
- **Modal administrativo:** [`modal-gestionar-almacenes.tsx`](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/app/(sistema)/inventario-deposito/modal-gestionar-almacenes.tsx)
  - Tabla compacta de **9 columnas**: Código, Nombre, Forma, Dimensiones exactas (`0,1 m`), Superficie geométrica real (Shoelace), Pisos efectivos, Ocupación (`m²` ocupados / disponibles / `%`), Estado (`Operativo` / `Inactivo`) y Acciones contextuales según estado y dependencias.
  - Búsqueda en vivo, filtros por estado (`Todos`, `Activos`, `Inactivos`), estados vacíos reales y panel lateral/detalle de pisos, zonas configuradas y dependencias operativas.
- **Controladores y repositorio backend:**
  - `GET /api/v1/almacenes?incluirInactivos=true`
  - `GET /api/v1/almacenes/:id/detalle`
  - `POST /api/v1/almacenes` (asignación correlativa transaccional `ALM-001..N` con `pg_advisory_xact_lock`, sin colisiones aleatorias)
  - `PUT /api/v1/almacenes/:id` (sincronización real de pisos `niveles_edificio`, validación geométrica de ocupación y retiros)
  - `PATCH /api/v1/almacenes/:id/estado` (desactivación/archivado conservando historial cuando stock = 0 y sin operaciones abiertas; reactivación con revalidación geométrica)
  - `DELETE /api/v1/almacenes/:id` (eliminación lógica únicamente sin dependencias)
- **Formularios exactos en `page.tsx`:**
  - Inputs `string` controlados con `step="0.1"`, `min="1"`, `max="150"` para ancho y largo (`altura`: `1.5..30`, `pisos`: entero `1..10`), sin defaults silenciosos al borrar temporalmente un valor.
  - Campos `Dirección`, `Altura libre`, `Cantidad de pisos`, parámetros opcionales para formas `L`, `T` y `Trapecio`, y vértices sincronizados para `Personalizado` (`poligono_libre` ↔ `poligono`).
  - Previsualización real con polígono Shoelace y envío efectivo de `vertices`, `parametrosForma`, `direccion`, `alturaMetros` y `cantidadPisos` en `POST` y `PUT`.
  - Gestión de pisos (`#v5FloorModal`) con título legible, `disabled` únicamente en planta baja (`pisoNumero === 1`), `step="0.1"` y botón `#v5FloorDelete` (`DELETE /almacenes/:id/pisos/:pisoId`) cuando `floors.length > 1` y `pisoNumero > 1`.

## 2. Integración Post-Creación y Estado Vacío
- Al crear un almacén nuevo se recarga el catálogo, se selecciona automáticamente su ID, se carga el Piso 1, se limpian selecciones residuales y se ejecuta ajuste de vista (`fit`) en Canvas V11.
- Si no quedan almacenes activos, `almacenActivoId` pasa a `''` sin inventar almacenes ficticios ni volver silenciosamente al primero.
