# Estado de Implementación

**Última actualización:** 6 de octubre de 2026  
**Fase actual:** LAY 01 Completado con Éxito — Iniciando LAY 02–06 (M03 Depósito: Editor de Plano y Modelado Espacial)

## 1. Módulos e Incrementos

| Módulo / Incremento | Estado | Componentes Implementados | Pruebas Ejecutadas | Siguiente Acción |
|---|---|---|---|---|
| **LAY 01 - Infraestructura y BD** | **Completado** | PostgreSQL 17 Docker Compose (puerto 5433), 10 migraciones aplicadas, manifiesto actualizado, roles técnicos `conexion_autenticacion` y `conexion_operativa` configurados con RLS. | Healthcheck PostgreSQL OK, verificación transaccional de 10 migraciones OK. | Operativo en producción local. |
| **LAY 01 - Autenticación y Sesiones** | **Completado** | Backend NestJS con Argon2id, tokens de sesión SHA-256 revocables, detección y bloqueo por fuerza bruta, endpoints `/autenticacion/*`, interceptor de organización y usuario, middleware en Next.js. | Test E2E login inválido (401), login exitoso (200), verificación de sesión `/sesion`, inicialización de administrador real. | Operativo en producción local. |
| **LAY 01 - Auditoría Transversal** | **Completado** | Triggers PL/pgSQL en todas las tablas operativas y de seguridad, diffs JSONB estructurados, sanitización estricta de contraseñas/hashes/tokens, paginación, filtros avanzados y exportación CSV. | Test E2E de auditoría integral: 147+ eventos registrados con deltas pre/post y actores. | Operativo en producción local. |
| **LAY 01 - Centro de Notificaciones** | **Completado** | Patrón Outbox transaccional (`eventos_pendientes_notificacion`), worker de despacho asíncrono cada 5s, destinatarios individuales con estado leído/archivado, drawer interactivo en frontend y panel dedicado `/notificaciones`. | Test E2E outbox: emisión automática ante alta de almacén, despacho a roles autorizados, consulta y filtrado OK. | Operativo en producción local. |
| **LAY 01 - Shell Web e Inicio** | **Completado** | Next.js 15 App Router + React 19 + TailwindCSS, tema oscuro/claro con persistencia, sidebar colapsable, drawer de notificaciones, panel de inicio con 9 métricas reales (M00-M08), vistas informativas para M07 y M08. | Build de Next.js limpio (13 rutas), navegación probada en servidor de producción. | Operativo en producción local. |
| **LAY 02–06 (M03 Depósito - Plano)** | **En progreso** | Contratos de plano, niveles de edificio, zonas de almacenamiento, estanterías, cuadrícula de cotas 2D/3D, bloqueo de publicación inmutable. | En diseño y desarrollo | Implementar editor de plano interactivo 2D y validación espacial en NestJS. |
| **LAY 07–08 (M03 Depósito - Stock)** | Pendiente | Funciones SQL de inventario (`operacion.registrar_movimiento_inventario`, asientos, bloqueos) | Pendiente | Iniciar tras cierre de LAY 02–06 |
| **M00 Finanzas** | Pendiente | Esquema SQL listo (`cuentas_financieras`, `movimientos_financieros`) | Pendiente | Programado tras M03 |
| **M01 Gastos** | Pendiente | Esquema SQL listo (`gastos_usuarios`, flujo de rendición) | Pendiente | Programado tras M00 |
| **M02 Asistencia** | Pendiente | Esquema SQL listo (`jornadas_asistencia`, marcaciones) | Pendiente | Programado tras M01 |
| **M04 Acceso Depósito** | Pendiente | Esquema SQL listo (`visitas_deposito`, control garita) | Pendiente | Programado tras M02 |
| **M05 Expedientes SUNAT** | Pendiente | Esquema SQL listo (`expedientes_aduaneros`) | Pendiente | Programado tras M04 |
| **M06 Archivo Documental** | Pendiente | Esquema SQL listo (`registros_archivo`, custodia) | Pendiente | Programado tras M05 |
| **M07 Clave SOL** | **Completado (Solo informativo)** | Pantalla informativa "Pendiente de implementación" sin CRUD ni tablas falsas. | Verificada en frontend (`/pendientes/clave-sol`) | Informativo estático completado |
| **M08 Simplificadas** | **Completado (Solo informativo)** | Pantalla informativa "Pendiente de implementación" sin CRUD ni tablas falsas. | Verificada en frontend (`/pendientes/simplificadas`) | Informativo estático completado |

## 2. Pruebas Automatizadas Verificadas
- Suite E2E `test-e2e-lay01.py` ejecutada con éxito (8/8 aserciones aprobadas):
  1. Rechazo de credenciales inválidas (HTTP 401).
  2. Inicio de sesión exitoso con Argon2id y retorno de sesión revocable.
  3. Verificación de sesión e interceptores de seguridad con RLS.
  4. Resumen métrico de inicio para los 9 módulos (M00 a M08) con datos 100% reales.
  5. Listado de almacenes del depósito (estado vacío inicial).
  6. Alta de almacén operativo real en PostgreSQL.
  7. Despacho asíncrono vía Outbox pattern a destinatarios autorizados en tiempo real.
  8. Consulta y filtrado de eventos de auditoría integral con diffs JSON y sin filtración de secretos.
