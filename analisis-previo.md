# Análisis Previo de Implementación

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América
**Fecha:** 6 de octubre de 2026
**Documento base:** `Documento_Maestro_Gestion_Operativa.md` v0.7 (CAM 007) y `Base_Datos_Gestion_Operativa_v06`

---

## 1. Alcance Confirmado, Arquitectura y Orden de Implementación

### 1.1 Alcance Confirmado
- **Monolito modular con arquitectura limpia:**
  - Capas: Presentación, Aplicación, Dominio, Infraestructura.
  - Proyectos separados: Web (`gestion-operativa-web`), API (`gestion-operativa-api`), Móvil (`gestion-operativa-movil`).
  - Persistencia: PostgreSQL 17 en Docker Compose en localhost (`127.0.0.1:5433`).
  - Autenticación: Correo y contraseña con Argon2id, sesiones opacas revocables en PostgreSQL, cookies HttpOnly/SameSite en Web.
  - Almacenamiento: Archivos privados locales en servidor (`datos/archivos`), metadatos en PostgreSQL y descargas autorizadas.
  - Módulos M07 (Clave SOL) y M08 (Simplificadas) se mantienen **únicamente como menú y pantalla informativa "Pendiente de implementación"** sin almacenamiento ni tablas operativas.
  - Integraciones externas (Google OAuth, Supabase Auth/Storage, VPS en la nube) quedan reservadas para fase posterior.

### 1.2 Orden de Implementación
1. **LAY 01:** Base de datos PostgreSQL Docker, migraciones base v0.6 + ampliación CAM 007 (auditoría integral y bandeja de salida de notificaciones), inicialización de administrador real, autenticación y sesiones seguras, layout global (shell, sidebar colapsable, selector de tema claro/oscuro, cabecera), Inicio con 9 accesos por rol/etapa, Centro de Notificaciones transversal funcional y Auditoría transversal funcional `/auditoria`. Panel vacío real del depósito.
2. **LAY 02–06 (M03 Depósito - Configuración y Editor):** Configuración de almacenes y unidades, editor gráfico y numérico de planos en 2D/3D cotas, niveles/pisos y elevaciones, delimitación de zonas, racks y ubicaciones con capacidades, validación geométrica en API, control de versiones de planos, publicación y concurrencia.
3. **LAY 07–08 (M03 Depósito - Operación e Inventario):** Productos, partidas, existencias, movimientos (ingreso, salida, traslado atómico, ajuste justificado), bloqueos, ocupación y reportes.
4. **M00 (Ingresos y Egresos):** Cuentas, categorías, movimientos, facturados vs totales, presupuestos, metas financieras y reportes.
5. **M01 (Gastos de Usuarios):** Gastos de colaboradores, comprobantes, flujo borrador → enviado → aprobación/rechazo → contabilización en M00.
6. **M02 (Asistencia Laboral):** Marcación web manual, turnos, horarios, tardanzas/faltas, correcciones auditadas; marcación móvil con desafío y firma verificada.
7. **M04 (Acceso al Depósito):** Registro de personas y vehículos, autorizaciones por período/almacén, entradas/salidas y bitácora.
8. **M05 (Expedientes Aduaneros):** Expedientes, mercancías inmovilizadas vinculadas, actuaciones, documentos y plazos/alertas reales.
9. **M06 (Archivo Documental):** Catálogo de documentos, ubicación física, versiones digitales, préstamos/devoluciones y vistas anual/mensual.

---

## 2. Contradicciones entre Documentación y Código; Dependencias y Riesgos Reales

### 2.1 Brechas Detectadas en Base de Datos v0.6 vs Requisitos CAM 007
1. **Cobertura de Auditoría:**
   - El esquema v0.6 contiene 62 tablas, pero solo 52 tienen trigger genérico `registrar_cambio_auditoria`.
   - Las 10 tablas sin trigger genérico incluyen tablas críticas de seguridad y configuración: `organizaciones`, `usuarios`, `credenciales_locales`, `sesiones_usuarios`, `identidades_externas`, `membresias`, `roles`, `permisos_roles`, `roles_membresias` y `eventos_auditoria` (esta última excluida de auto-auditoría para evitar recursión).
   - El trigger genérico v0.6 solo guardaba `campos_modificados: text[]` y no almacenaba los `valores_anteriores` ni `valores_posteriores` (JSONB), lo cual imposibilita reconstruir las diferencias.
   - El modelo v0.6 asume `registro_id UUID` y `organizacion_id NOT NULL`, lo cual no soporta eventos de ámbito global (e.g. login anónimo) ni claves primarias compuestas.
2. **Centro de Notificaciones:**
   - La tabla `notificaciones` en v0.6 era un modelo simple mono-tabla sin bandeja de salida transaccional (`eventos_pendientes_notificacion`), sin separación entre hecho inmutable y estado de entrega por usuario (`destinatarios_notificaciones`), y sin deduplicación.
3. **Permisos Transversales:**
   - El catálogo de permisos requiere los permisos explícitos: `consultar_auditoria`, `exportar_auditoria` y `configurar_notificaciones`.
4. **Regla de Inmutabilidad de Migraciones:**
   - Las migraciones 01 a 09 existentes no deben modificarse para mantener la integridad de hashes del manifiesto v0.6.
   - **Solución:** Crear una migración nueva `20261006190000_10_ampliaciones_cam007.sql` que evolucione `eventos_auditoria`, cree `eventos_pendientes_notificacion`, `destinatarios_notificaciones`, `preferencias_notificaciones`, `eventos_seguridad`, actualice triggers con captura JSON de deltas saneados (sin secretos) y agregue los nuevos permisos.

---

## 3. Casos de Uso Faltantes, Estados de Error, Reglas Ambiguas y Decisiones

| Identificador | Caso / Regla | Impacto | Decisión Técnica Aplicada |
|---|---|---|---|
| DEC-001 | Redacción de Secretos en Auditoría | Prevenir fuga de hashes, tokens y credenciales | La función de auditoría y la API redactan automáticamente campos como `hash_contrasena`, `hash_token`, `contrasena`, `token`, `secreto`, reemplazándolos por `"[REDACTADO]"`. |
| DEC-002 | Manejo de Rollback e Intentos Fallidos | Si una transacción de negocio hace rollback, el trigger también se revierte | Los intentos fallidos de autenticación o errores de validación de negocio se registran a través del servicio de aplicación en la tabla `eventos_seguridad` / canal independiente fuera de la transacción revertida. |
| DEC-003 | Bandeja de Salida de Notificaciones (Outbox Pattern) | Entrega confiable sin depender de brokers externos | La API escribe el evento en `eventos_pendientes_notificacion` dentro de la transacción de negocio. Un servicio en segundo plano de la API (`ProcesadorNotificaciones`) sondea y despacha a `destinatarios_notificaciones` con reintentos e idempotencia. |
| DEC-004 | Manejo de Claves Compuestas en Auditoría | Tablas sin ID simple (e.g. `roles_membresias`, `permisos_roles`) | El modelo ampliado `eventos_auditoria` almacena `entidad_clave JSONB` para soportar tanto `{ "id": "..." }` como `{ "rol_id": "...", "membresia_id": "..." }`. |
| DEC-005 | Sesiones Seguras y Cookies HTTP en Localhost | En desarrollo local no siempre hay HTTPS activo | Las cookies de sesión se emiten con `HttpOnly`, `SameSite=Lax` y flag `Secure` condicional (solo en HTTPS, permitiendo `http://localhost:3000` en pruebas locales). |
| DEC-006 | Ergonometría de Ubicación Espacial y Viewport en M03 | Evitar scroll manual al ubicar mercancía en el plano interactivo | Implementar `scrollIntoView` suave asistido hacia el lienzo, reemplazar la altura rígida `min-h-[720px]` por la regla reactiva `h-[calc(100vh-230px)]` y posicionar un pin de localización animado sobre los cuadrantes enfocados. |


---

## 4. Plan de Ejecución por Incrementos Completos

- **Incremento 1 (LAY 01 - Fundación y Shell Transversal):**
  1. Estructura de proyectos: `gestion-operativa-api` (NestJS/TypeScript), `gestion-operativa-web` (Next.js 15/React 19/TypeScript/TailwindCSS).
  2. Migración `10_ampliaciones_cam007.sql` con esquema de auditoría avanzada, seguridad y notificaciones.
  3. Ejecución de migraciones 01 a 10 en PostgreSQL.
  4. Módulo de Autenticación en API (Argon2id, sesiones revocables en BD, control de intentos, DTOs validados).
  5. Módulo de Auditoría en API (`/api/v1/auditoria`) con permisos, listado paginado, búsqueda, detalle de deltas y exportación.
  6. Módulo de Notificaciones en API (`/api/v1/notificaciones`) con outbox worker local, conteo de no leídas, paginación, marcar lectura y archivo.
  7. Shell Web: Layout global responsive, temas claro/oscuro persistidos, Sidebar navegable, cabecera con usuario/rol/organización, campana con contador real y drawer de notificaciones, pantalla `/inicio` con 9 tarjetas de estado, vista `/notificaciones`, vista `/auditoria`, vista `/perfil`, vistas pendientes M07/M08 y panel base vacío de M03 Depósito.
  8. Verificación de persistencia, reinicio de Docker y pruebas de autenticación y autorización.
- **Incremento 2 (LAY 02–06):** Módulo M03 Configuración y Editor de Plano (2D/3D cotas, niveles, zonas, ubicaciones, validación geométrica y publicación).
- **Incremento 3 (LAY 07–08):** Módulo M03 Inventario y Operación (productos, existencias, movimientos transaccionales, bloqueo e idempotencia).
- **Incremento 4:** Módulo M00 Finanzas (cuentas, categorías, movimientos, facturados/totales, presupuestos, metas).
- **Incremento 5:** Módulo M01 Gastos de Usuarios (borrador, adjuntos, aprobación/rechazo y contabilización).
- **Incremento 6:** Módulo M02 Asistencia Laboral (marcado web manual, turnos, incidencias, contratos móviles).
- **Incremento 7:** Módulo M04 Acceso al Depósito (personas, vehículos, autorizaciones, bitácora).
- **Incremento 8:** Módulo M05 Expedientes SUNAT (inmovilizaciones, documentos, plazos reales).
- **Incremento 9:** Módulo M06 Archivo Documental (catálogo, ubicación física, préstamos/devoluciones).

---

## 5. Datos Reales y Accesos Requeridos para Pruebas

- **Sin datos ficticios:** No se crearán usuarios "demo", almacenes falsos ni saldos hardcodeados.
- **Alta Administrativa Real:** Se provee el mecanismo para registrar la organización y administrador inicial mediante el comando de alta segura o el endpoint de inicialización protegido.
- **Pruebas Automatizadas Unitarias/Integración:** Usan datos puramente técnicos y estructuras de entrada de algoritmos sin sembrar registros de negocio de muestra en la base de datos de trabajo.

---

## 6. Actualización Incremental — M03 Layout Interactivo y Operación por Celdas (7 de octubre de 2026)

De acuerdo con la especificación `Prompt_Layout_Interactivo.md` v1.0:
- **Alta progresiva de almacenes:** Formulario con nombre obligatorio, código editable/auto-generado y dimensiones base (largo, ancho, alto en metros) para crear de inmediato el nivel PB y el borrador de plano inicial.
- **Editor de plano físico:** Soporte de niveles múltiples con cotas reales, herramientas visibles con botón "Finalizar Contorno", zonas con tipología física (almacenamiento, recepción, despacho, pasillos no almacenables, muros, huecos).
- **Cuadrícula de celdas físicas:** Generación de cuadrícula por zona (`ladoCeldaMetros`), con cálculo de celdas contenidas excluyendo obstáculos y dejando remanentes de borde sin celda ficticia.
- **Separación de dimensiones de estado:** Disponibilidad (`habilitada`, `bloqueada` con motivo, `inhabilitada`) y Ocupación (`libre`, `parcial`, `llena`).
- **Operación en mapa:** Modos "Navegar" vs "Seleccionar/Pincel", operaciones atómicas de ubicación multicelda (cantidad total una sola vez), retiro, traslado atómico correlacionado y bloqueo/liberación.
- **Interacción y accesibilidad:** Soporte para Pointer Events (móvil y desktop), botones táctiles de 44×44 px, buscador rápido y vista alternativa en lista.

---

## 7. Actualización Incremental — Reconciliación de Pruebas Playwright, Datos Controlados y Gobierno Documental (2 de noviembre de 2026)

1. **Reconciliación de Cero Datos Ficticios vs. Fixtures Autorizados de Playwright:**
   - El sistema mantiene prohibición estricta de datos ficticios o semillas demostrativas en el código de aplicación y entornos productivos.
   - Para la verificación E2E en entorno controlado de desarrollo, se autorizó expresamente la creación de registros identificados con prefijos `TEST-PW-*` y `ALM-PW-*` generados a través de los flujos reales de la aplicación mediante Playwright (`tests_playwright_reconstruccion_maestra.py`), sin alterar cuentas, roles ni permisos reales.
2. **Herramienta Exclusiva de Validación Funcional:**
   - Playwright sobre Chromium real es la única herramienta válida para certificar funcionalidades, flujos E2E y regresiones visuales/geométricas. Los scripts `test-e2e-*.py` basados en llamadas HTTP directas se conservan únicamente como diagnósticos auxiliares de contratos API.
3. **Política Permanente de Documentación Incremental:**
   - Incorporada en `AGENTS.md` y `.agents/rules/continuidad-documentacion.md`, exigiendo que todo cambio técnico, funcional, visual o de base de datos actualice su trazabilidad antes de declararse completado.
