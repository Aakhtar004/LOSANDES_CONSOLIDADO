# Restricciones Transaccionales y Ciclo de Vida de Almacenes (`HAL-085`)

**Fecha:** 21 de diciembre de 2026  
**Implementación:** `almacenes.repositorio.ts`, `listar-almacenes.caso-uso.ts`, `almacenes.controller.ts`, `inventarios.repositorio.ts`, `roles.guard.ts`.

---

## 1. Matriz Oficial de Ciclo de Vida

| Estado / Dependencias del Almacén | Editar admin (`nombre`, `dir`, `altura`) | Editar geometría (`forma`, `W`, `L`, `vertices`) | Gestionar pisos | Desactivar / Archivar (`PATCH /:id/estado`) | Eliminar lógicamente (`DELETE /:id`) | Reactivar (`PATCH /:id/estado`) | Nuevos ingresos / reubicaciones |
|---|---|---|---|---|---|---|---|
| Nuevo sin dependencias ni zonas | Sí | Sí | Sí (`1..10`) | Sí | Sí (`esta_activo = false`) | — | Sí (si tiene zona `estiba`) |
| Con pisos y zonas, sin historial | Sí | Bloqueado (`409`) | Sí (sin borrar último piso ni Piso 1 con superiores) | Sí (confirmado) | Bloqueado (`409`) → sugiere archivar | Revalida geometría + pisos | Sí |
| Con **mercadería activa** o **Kardex > 0** | Sí | **Bloqueado (`409`)** | Bloqueado reducir piso con stock o `retiro_m` que deje stock fuera | **Bloqueado (`409`)** | **Bloqueado (`409`)** | — | Sí (en celdas libres) |
| Con **bloqueos** o **visitas M04 abiertas** | Sí | **Bloqueado (`409`)** | Protegido | **Bloqueado (`409`)** | **Bloqueado (`409`)** | — | Según reglas |
| Sin stock, **con historial** (movimientos / M06 / M04) | Sí | Bloqueado si altera `cols50`/`rows50` o existen zonas | Protegido | **Sí** con `confirmarConHistorial: true` (preserva historial `100 %`) | **Bloqueado (`409`)** → sugiere archivar | Sí | Sí si se reactiva |
| **Inactivo / Archivado** | Sí | Según dependencias | Según dependencias | — | — | Sí (revalida polígono y `>= 1` piso) | **Bloqueado (`409` con `FOR SHARE`)** |

## 2. Protecciones de Concurrencia y RBAC

- **Bloqueos transaccionales reales:**
  - `POST /almacenes`: `pg_advisory_xact_lock(hashtext(orgId + ':almacenes_codigo'))` con generación correlativa `ALM-001..N` libre de colisiones TOCTOU.
  - `PUT /almacenes/:id`, `PATCH /almacenes/:id/estado`, `DELETE /almacenes/:id`, `PUT /almacenes/:id/cuadrantes`: `FOR UPDATE` sobre `operacion.almacenes`.
  - `POST /inventario/ingresos-deposito` y `POST /inventario/reubicaciones-deposito`: `FOR SHARE` sobre `operacion.almacenes` verificando `esta_activo = true`, impidiendo desactivar un almacén simultáneamente con el ingreso de mercancía (`P34`).
- **RBAC endurecido:**
  - `RolesGuard` incluye `'configurar'` en `ACCIONES_SENSIBLES`, devolviendo `HTTP 403` limpio si un usuario sin permiso `M03:configurar` intenta crear/editar/archivar/eliminar almacenes, pisos o zonas CAD.
  - `PlanoController` ahora exige `@UseGuards(AuthGuard, RolesGuard)` y `@PermisoRequerido('M03', 'consultar' | 'configurar' | 'publicar')`.
- **Prohibición absoluta de borrado en cascada:** Jamás se ejecuta `DELETE` físico sobre almacenes, pisos, zonas, movimientos, expedientes, documentos ni auditoría.
