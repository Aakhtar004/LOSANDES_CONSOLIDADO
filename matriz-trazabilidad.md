# Matriz de Trazabilidad

| Requisito / Caso de Uso | Módulo / Migración | Entidades / Modelos | Endpoint API | Pantalla Web | Permiso | Evidencia Auditada | Notificación | Prueba / Verificación | Estado |
|---|---|---|---|---|---|---|---|---|---|
| Autenticación con Correo y Contraseña | 01, 10 | `usuarios`, `credenciales_locales`, `sesiones_usuarios` | `POST /api/v1/autenticacion/iniciar-sesion` | `/iniciar-sesion` | Público | `eventos_seguridad` (intento / éxito / bloqueo) | Alerta si bloqueo de cuenta | Integración Login / Logout / Fallo | En desarrollo |
| Revocación y Cierre de Sesión | 01, 10 | `sesiones_usuarios` | `POST /api/v1/autenticacion/cerrar-sesion` | Shell / Botón Salir | Autenticado | `eventos_auditoria` (sesión revocada) | N/A | Test sesión inválida tras logout | En desarrollo |
| Verificación de Sesión y Perfil | 01, 10 | `usuarios`, `membresias`, `roles`, `permisos_roles` | `GET /api/v1/autenticacion/sesion` | Toda la Web | Autenticado | N/A (Consulta) | N/A | Test guard de rutas y contexto | En desarrollo |
| Centro de Notificaciones (Bandeja y Conteo) | 10 | `notificaciones`, `destinatarios_notificaciones` | `GET /api/v1/notificaciones`, `GET .../contador` | Campana / Drawer / `/notificaciones` | Autenticado | N/A (Consulta) | Bandeja individual | Test conteo y listado | En desarrollo |
| Lectura y Archivo de Notificaciones | 10 | `destinatarios_notificaciones` | `PATCH .../lectura`, `PATCH .../archivo` | `/notificaciones` | Destinatario propio | `eventos_auditoria` | N/A | Test aislamiento de usuarios | En desarrollo |
| Consulta y Filtro de Auditoría | 10 | `eventos_auditoria` | `GET /api/v1/auditoria`, `GET .../:id` | `/auditoria`, `/auditoria/:id` | `consultar_auditoria` | `eventos_auditoria` (consulta sensible) | N/A | Test de permisos y visualización de diffs | En desarrollo |
| Exportación de Auditoría | 10 | `eventos_auditoria` | `POST /api/v1/auditoria/exportaciones` | `/auditoria` | `exportar_auditoria` | `eventos_auditoria` (exportación) | N/A | Test de generación CSV neutralizado | En desarrollo |
| Shell Global, Tema y Navegación | LAY 01 | `preferencias_usuarios` | N/A / LocalStorage | Shell / `/inicio` | Autenticado | N/A | N/A | Test cambio de tema y accesibilidad | En desarrollo |
| Resumen de Inicio y Accesos M00-M08 | LAY 01 | Vistas de métricas | `GET /api/v1/inicio/resumen` | `/inicio` | Autenticado | N/A | N/A | Test estado vacío y roles | En desarrollo |
| Panel Base Vacío de Depósito | LAY 01, 03 | `almacenes`, `versiones_planos` | `GET /api/v1/almacenes` | `/inventario-deposito` | Permiso Depósito | N/A | N/A | Test render sin almacén configurado | En desarrollo |
