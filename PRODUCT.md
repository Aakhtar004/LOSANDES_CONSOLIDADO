# PRODUCT.md — Sistema de Gestión Operativa Los Andes de América

**Versión:** V09 (`HAL-073` Asistente Flotante Global + Conversación Natural + Multi-IA Real sobre `HAL-072`, V08 `HAL-070` y Design System Corporativo V07)
**Fecha:** 19 de noviembre de 2026
**Organización:** Los Andes de América S.A.C. (Almacenamiento Aduanero, Depósito Temporal/Franco y Control Documental)
**Arquitectura:** Monolito Modular (`gestion-operativa-api` NestJS 10 + `gestion-operativa-web` Next.js 15 App Router / React 19 + `Base_Datos_Gestion_Operativa_v06` PostgreSQL 17 con RLS)

---

## 1. Propósito del Producto

Plataforma web empresarial de operación logística, aduanera, administrativa y documental para la gestión diaria de los almacenes y procesos internos de **Los Andes de América**. No es un sitio promocional ni un tablero demostrativo: cada pantalla opera sobre datos transaccionales reales persistidos en PostgreSQL 17 con trazabilidad de auditoría (`seguridad.eventos_auditoria`), aislamiento por organización (RLS) y notificaciones Outbox.

## 2. Perfiles y Contexto de Uso Real (`Operate Mode`)

- **Operadores de Depósito e Inventario (M03):** Registran ingresos físicos sobre cuadrantes de `0,50 × 0,50 m` dentro del complejo único `ALM-LOA-COMPLEJO` (`59 × 71 m = 4.189 m²`, Piso 1 Planta Baja y Piso 2 Mezannine `C-2A`/`C-2B`) y almacenes históricos (`ALM-LOA-A`, `B`, `C`, `D`), localizan lotes con baliza GPS, ejecutan reubicaciones y registran salidas parciales/totales con guías PDF.
- **Personal de Archivo Documental y Aduanas (M06):** Registran y custodian expedientes físicos y PDFs inmutables, utilizan extracción PDF estructurada / multiproveedor IA (Google Gemini, OpenAI, Anthropic cifrados con AES-256-GCM), controlan versiones documentales y supervisan el ciclo logístico (ingresos sin salida, salidas parciales y salidas completas).
- **Seguridad y Garita (M04), Administración y Finanzas (M00, M01, M02, M05) y Gerencia/Auditoría:** Operan en turnos prolongados sobre escritorios (`1920×1080`, `1600×900`, `1366×768`, `1280×800`) y dispositivos móviles/tablets de planta (`1024×768`, `768×1024`, `390×844`) bajo iluminación de oficina o almacén (tema claro y tema oscuro).

## 3. Mapa Real de Módulos y Alcance Funcional

| Código | Ruta | Alcance Vigente |
|---|---|---|
| **Inicio** | `/inicio` | Resumen dinámico real calculado en PostgreSQL (`GET /api/v1/inicio/resumen`) y acceso rápido a M00–M08. |
| **M00** | `/ingresos-egresos` | Cuentas bancarias/cajas chicas (PEN/USD), movimientos contables, facturación, anulaciones y transferencias atómicas. |
| **M01** | `/gastos-usuarios` | Rendiciones en borrador, aprobación independiente, rechazo auditado y contabilización financiera en M00. |
| **M02** | `/asistencia` | Horarios, asignaciones, excepciones y marcación web manual de jornadas laborales. |
| **M03** | `/inventario-deposito` | `1. Plano & Cuadrantes` (`#v4MapCanvas`), `2. Control de Ingresos` (`#intakeView`) y `3. Diseñador CAD & Medidas` (`#floorCanvas`) sobre complejo `ALM-LOA-COMPLEJO`, más **Inteligencia Espacial V09**: barra compacta `#v9SpatialMetricsBar`, 3 modos de mapa (`Ocupación`, `Disponibilidad`, `Mediciones`), capacidad geométrica CAD vs malla `0,25 m²` por zona (incluyendo `53,9 m²` vs `49 m²` / `196` celdas SC), buscador de espacios continuos (`3 × 4 m`, rotación, diagnóstico de fragmentación) y medición CAD en solo lectura (`#modeMeasure`). |
| **M04** | `/acceso-deposito` | Padrón de personas y vehículos, pases de seguridad y bitácora de garita en vivo. |
| **M05** | `/expedientes-sunat` | Control interno de expedientes DAM/SUNAT, actuaciones inmutables, bloqueos y plazos (sin conexión externa a SUNAT). |
| **M06** | `/archivo-documental` | Custodia documental, iconografía dinámica de flujo (verde ↓ / naranja ↑ / rojo ↑), filtro logístico (`activos` oculta salidas completas por defecto), PDFs versionados e inmutables, extracción PDF/IA y sincronización bidireccional `M06 ↔ M03`. |
| **M07** | `/pendientes/clave-sol` | Pantalla informativa estática «Pendiente de implementación» (sin CRUD ni credenciales). |
| **M08** | `/pendientes/simplificadas` | Pantalla informativa estática «Pendiente de implementación» (sin CRUD ni tablas). |
| **Transversales** | `/auditoria`, `/notificaciones`, `/configuracion`, `/configuracion/integraciones-ia`, `/perfil`, Shell `Asistente «Los Andes»` | Auditoría JSONB inmutable, centro de avisos Outbox, **Centro Multi-IA exclusivo de Administración** (N API keys por proveedor cifradas AES-256-GCM con ámbitos unificados `['chatbot', 'extraccion_m06']` y sondeo real `HTTP 402/429/401`, prioridades `1..N`, failover y enfriamiento, 16 métricas locales, aviso explícito de saldo externo no disponible y bitácora) y **Asistente Logístico «Los Andes»** en lanzador flotante global abajo-derecha redimensionable (`Compacto` / `Estándar` / `Ampliado` + arrastre libre), indicador continuo de modelo en uso y estado (`IA Activa` vs `IA Inactiva · Respaldo local`), motor conversacional de 3 clases (`conversacion_general`, `consulta_operativa`, `seguimiento_contextual`), insignia por mensaje y navegación a M03/M06/`VisorPdfModal`. |

## 4. Decisiones Irreversibles del Producto

1. **M06 sin indicadores KPI superiores (`0` tarjetas KPI):** Prohibido agregar tarjetas de métricas o estadísticas sobre el listado documental de `/archivo-documental`.
2. **Desacople documental `COR-08`:** Agotar saldo físico en M03 (`saldoActual = 0`) oculta el expediente en el filtro predeterminado `activos` de M06 y muestra solo la flecha roja ↑ en `salida_completa`, sin eliminar registros en PostgreSQL ni mutar `Archivado en Físico` a `Traspaso`.
3. **Semántica cromática operativa M03:** Ocupación física permanente de estiba en ámbar `#efb151` desacoplada de la baliza temporal azul `#2563eb`; admisión exclusiva en zonas de tipo `estiba` (incluyendo `Franja Superior de Estiba SC` de `24,50 × 2,20 m` / `196` celdas) y rechazo en carriles/maniobra/oficinas/pasillos (`RN-01`–`RN-10`).
4. **Cero datos ficticios / Cero hardcoding de negocio:** Todos los datos visibles provienen exclusivamente de NestJS + PostgreSQL 17; ante ausencia real de registros, mostrar estados vacíos claros y accionables.
5. **Integridad de APIs, permisos RLS/RBAC y suites Playwright:** Los cambios de diseño jamás alteran contratos API, consultas SQL, selectores funcionales críticos ni geometrías CAD/operativas.
6. **Prioridad de Rendimiento y Ergonomía Espacial (V08):** El plano operativo y diseñador CAD deben mantenerse visibles por encima del fold con controles de cámara reactivos (< 20 ms), consultas espaciales O(1) con bitmasks en memoria, caché de capas base en offscreen canvas y tablas densas con búsqueda debounced sin desmontajes ni parpadeos DOM.
7. **Gobernanza Multi-IA y Asistente en Solo Lectura (V09):** Solo `Administracion`/`Administrador` (o permiso `transversal: configurar`, excluyendo expresamente `Gerencia` sin rol administrativo) administra API keys, modelos, prioridades o límites IA; las API keys jamás viajan en texto claro tras guardarse; el Asistente «Los Andes» opera estrictamente en solo lectura verificada contra herramientas backend sin inventar métricas ni revelar secretos o facturación a operadores.
