# Estado de Implementación

**Última actualización:** 6 de octubre de 2026  
**Fase actual:** LAY 01, LAY 02–06, LAY 07–08 y M00 Finanzas Completados con Éxito — Próximo: M01 Gastos de Personal (`feature/m01-gastos`)

## 1. Módulos e Incrementos

| Módulo / Incremento | Estado | Componentes Implementados | Pruebas Ejecutadas | Siguiente Acción |
|---|---|---|---|---|
| **LAY 01 - Infraestructura y BD** | **Completado** | PostgreSQL 17 Docker Compose (puerto 5433), 10 migraciones aplicadas, manifiesto actualizado, roles técnicos `conexion_autenticacion` y `conexion_operativa` configurados con RLS. | Healthcheck PostgreSQL OK, verificación transaccional de 10 migraciones OK. | Operativo en producción local. |
| **LAY 01 - Autenticación y Sesiones** | **Completado** | Backend NestJS con Argon2id, tokens de sesión SHA-256 revocables, detección y bloqueo por fuerza bruta, endpoints `/autenticacion/*`, interceptor de organización y usuario, middleware en Next.js. | Test E2E login inválido (401), login exitoso (200), verificación de sesión `/sesion`, inicialización de administrador real. | Operativo en producción local. |
| **LAY 01 - Auditoría Transversal** | **Completado** | Triggers PL/pgSQL en todas las tablas operativas y de seguridad, diffs JSONB estructurados, sanitización estricta de contraseñas/hashes/tokens, paginación, filtros avanzados y exportación CSV. | Test E2E de auditoría integral: eventos registrados con deltas pre/post y actores. | Operativo en producción local. |
| **LAY 01 - Centro de Notificaciones** | **Completado** | Patrón Outbox transaccional (`eventos_pendientes_notificacion`), worker de despacho asíncrono cada 5s, destinatarios individuales con estado leído/archivado, drawer interactivo en frontend y panel dedicado `/notificaciones`. | Test E2E outbox: emisión automática ante eventos de depósito, despacho a roles autorizados, consulta y filtrado OK. | Operativo en producción local. |
| **LAY 01 - Shell Web e Inicio** | **Completado** | Next.js 15 App Router + React 19 + TailwindCSS, tema oscuro/claro con persistencia, sidebar colapsable, drawer de notificaciones, panel de inicio con 9 métricas reales (M00-M08), vistas informativas para M07 y M08. | Build de Next.js limpio (15 rutas estáticas), navegación probada en servidor de producción. | Operativo en producción local. |
| **LAY 02–06 (M03 Depósito - Plano)** | **Completado** | Editor interactivo 2D/3D con proyección isométrica en SVG, validación geométrica (Gauss Shoelace, Ray-Casting, detección de colisiones AABB/SAT), asistente de generación de matrices de ubicaciones, control de revisiones y publicación inmutable. | Test E2E `test-e2e-lay02.py` (12/12 pasos aprobados): creación de niveles, zonas, estanterías, matrices, sincronización de polígonos, validación espacial y publicación. | Operativo en rama `feature/lay02-06-deposito-plano`. |
| **LAY 07–08 (M03 Depósito - Stock)** | **Completado** | Maestros de catálogo (categorías, unidades de medida con decimales controlados, propietarios, productos con flag de lote/serie, partidas), función SQL transaccional `operacion.registrar_movimiento_inventario` con asientos de doble partida e idempotencia estricta, bloqueos/cuarentena con `operacion.registrar_bloqueo_inventario` y liberación auditada, vistas de disponibilidad en vivo multialmacén (`operacion.disponibilidad_inventario`). UI integral con pestañas, modales de operación y visor de asientos. | Test E2E `test-e2e-lay07.py` (16/16 pruebas aprobadas): ciclo completo de alta de maestros, ingreso de mercadería, validación de idempotencia, traslados internos, retención en cuarentena, protección contra sobregiro de stock bloqueado, liberación y despacho final. | Operativo en rama `feature/lay07-08-deposito-inventario`. |
| **M00 Finanzas** | **Completado** | Gestión integral de Cuentas Bancarias y Cajas Chicas (`cuentas_financieras`), Categorías de Ingreso y Egreso, Flujo de Caja y Libro Diario (`movimientos_financieros`), Facturación con RUC/Comprobantes, Anulación transaccional con reversión de saldos, Transferencias entre cuentas con doble asiento correlacionado, Resumen y Balances en PEN y USD. UI interactiva en `/ingresos-egresos` con 5 pestañas operativas y modales. | Test E2E `test-e2e-m00.py` (9/9 pruebas aprobadas): creación de cuentas, categorías, ingresos facturados, cálculo dinámico de saldos, egresos, reversión por anulación, transferencias atómicas y consolidación de balances. | Operativo en rama `feature/m00-finanzas`. |
| **M01 Gastos** | Pendiente | Esquema SQL listo (`gastos_usuarios`, flujo de rendición y comprobantes) | Pendiente | Iniciar desarrollo en rama `feature/m01-gastos` |
| **M02 Asistencia** | Pendiente | Esquema SQL listo (`jornadas_asistencia`, marcaciones biométricas/móviles) | Pendiente | Programado tras M01 |
| **M04 Acceso Depósito** | Pendiente | Esquema SQL listo (`visitas_deposito`, control de garita) | Pendiente | Programado tras M02 |
| **M05 Expedientes SUNAT** | Pendiente | Esquema SQL listo (`expedientes_aduaneros`, DAM) | Pendiente | Programado tras M04 |
| **M06 Archivo Documental** | Pendiente | Esquema SQL listo (`registros_archivo`, custodia física) | Pendiente | Programado tras M05 |
| **M07 Clave SOL** | **Completado (Solo informativo)** | Pantalla informativa "Pendiente de implementación" sin CRUD ni tablas falsas. | Verificada en frontend (`/pendientes/clave-sol`) | Informativo estático completado |
| **M08 Simplificadas** | **Completado (Solo informativo)** | Pantalla informativa "Pendiente de implementación" sin CRUD ni tablas falsas. | Verificada en frontend (`/pendientes/simplificadas`) | Informativo estático completado |

## 2. Pruebas Automatizadas Verificadas
- **Suite E2E LAY 01** (`test-e2e-lay01.py`): 8/8 aserciones exitosas.
- **Suite E2E LAY 02–06** (`test-e2e-lay02.py`): 12/12 aserciones exitosas.
- **Suite E2E LAY 07–08** (`test-e2e-lay07.py`): 16/16 aserciones exitosas.
- **Suite E2E M00 Finanzas** (`test-e2e-m00.py`): 9/9 aserciones exitosas.
