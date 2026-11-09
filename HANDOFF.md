# Resumen de Traspaso y Continuidad Operativa (HANDOFF)

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América
**Versión:** 1.6 (Ajuste Definitivo M06: Iconografía Dinámica de Ingresos y Salidas + Filtrado por Estado Logístico - HAL-063)
**Fecha de actualización:** 9 de noviembre de 2026
**Rama activa:** `feature/m03-m06-ingresos-unificados-pdf-ia-v01`
**Último commit local confirmado:** `fae88ce` (`feat(m03-m06-ia): implementar registro unificado de ingresos, extraccion PDF estructurada e IA multiproveedor cifrada (HAL-061)`)
**Estado actual del proyecto:** Monolito modular (`gestion-operativa-api` NestJS 10 en puerto `4000` + `gestion-operativa-web` Next.js 15 en puerto `3000` + `Base_Datos_Gestion_Operativa_v06` PostgreSQL 17 en puerto `5433` con **15 migraciones versionadas registradas en manifiesto.json**) compilando con `0` errores TypeScript (`tsc --noEmit`), con el **Ciclo Completo de Ingresos y Salidas de Mercancía con PDFs (HAL-062)**: guardado inmutable del PDF original de ingreso con integridad SHA-256 binaria persistente a recarga F5 y visualizable en visor modal; desacople riguroso de estados logísticos (`sin_ubicacion`, `en_deposito`, `salida_parcial`, `salida_completa`) calculados dinámicamente y sincronizados bidireccionalmente entre M03 y M06; soporte de salidas parciales y totales sucesivas con carga de guías/actas PDF independientes asociadas a `movimiento_inventario_id` y aislamiento de partidas (`loteValor = numeroIngreso + ' [' + numeroManifiesto + ']'`); desacople documental COR-08 (saldo 0 no muta `archivado_fisico` a `traspaso`); Ficha M06 en 5 bloques semánticos (A: Info General, B: PDF Ingreso + Visor, C: Estado Mercancía y Saldo, D: Historial de Salidas, E: Documentos de Salida); regularización posterior de documentos de salida mediante `#modalAdjuntarDocSalida` sin alterar inventario ni duplicar asientos; y **cero tarjetas KPI en M06 (Decisión Irreversible)** y 4 almacenes reales intactos. Certificación Playwright al **100% (`16/16` en `tests_playwright_ciclo_completo_ingreso_salida_pdf.py` + `20/20` en `tests_playwright_m03_m06_unificado_pdf_ia.py` + `11/11` en `tests_playwright_m06_m03_asignacion_p01.py`)**.

---

## 0. Resumen Ejecutivo de Continuidad Inmediata (Estado Vigente al 08/11/2026)

### 0.1 Ficha de Control de Sesión (Secciones 10, 16 y 17)
- **Última tarea ejecutada (HAL-063):** Ajuste Definitivo M06 — Iconografía Dinámica de Ingresos y Salidas + Filtrado por Estado Logístico y Desacople Documental:
  1. **Iconografía Dinámica Minimalista en Columna 1 ("Flujo"):**
     - Sustitución de etiquetas de texto plano (`INGRESO` / `SALIDA`) por iconografía minimalista de Lucide Icons en `archivo-documental/page.tsx`:
     - **Caso A (Ingreso sin salidas):** Renderiza únicamente flecha verde hacia abajo (`ArrowDown`, `#16a34a`, tooltip: "Ingreso de mercancía", `data-testid="icono-ingreso"`). El expediente permanece visible en la tabla principal.
     - **Caso B (Ingreso con salida parcial):** Renderiza simultáneamente flecha verde hacia abajo (`ArrowDown`, `#16a34a`) y flecha naranja hacia arriba (`ArrowUp`, `#f59e0b`) (`data-testid="icono-salida-parcial"`, tooltips: "Ingreso de mercancía" y "Salida parcial"). El expediente permanece visible por defecto dado que aún existe saldo físico pendiente de salida.
     - **Caso C (Ingreso con salida completa):** Renderiza exclusivamente flecha roja hacia arriba (`ArrowUp`, `#dc2626`, tooltip: "Salida completa", `data-testid="icono-salida-completa"`). La flecha verde desaparece por completo. El expediente con salida completa queda oculto de forma automática en el listado predeterminado de M06 sin mutar su custodia documental en PostgreSQL (`archivado_fisico`) ni eliminar registros.
  2. **Filtrado por Estado Logístico y Desacople Documental:**
     - Implementación del selector `<select id="filtroEstadoLogistico" data-testid="filtro-estado-logistico">` en la barra de filtros de M06 con las opciones: `activos` (predeterminado), `en_deposito`, `salida_parcial`, `salida_completa`, `sin_ubicacion`, `todos`.
     - Clasificación y filtrado en backend NestJS (`archivo.repositorio.ts`) mediante CTE en PostgreSQL (`con_estado`) evaluado previo al cálculo de totales y paginación (`LIMIT`/`OFFSET`), eliminando descuadres de paginación o páginas vacías.
     - Soporte de parámetro `estadoLogistico` en endpoints de consulta (`/api/v1/archivo/expedientes-documentales`) y exportación CSV.
     - Botón `#btnLimpiarFiltros` adaptado para restablecer `#filtroEstadoLogistico` a `'activos'`.
  3. **Certificación Automatizada Playwright y Regresión (100% Green):**
     - Suite `tests_playwright_m06_iconografia_filtros.py`: **14/14 escenarios aprobados al 100% (Exit Code 0)**, validando `GRP-ICO01` a `GRP-REG01`.
     - Suite `tests_playwright_ciclo_completo_ingreso_salida_pdf.py`: **16/16 escenarios aprobados al 100% (Exit Code 0)**.
     - Reglas permanentes: **0 tarjetas KPI en M06** y conservación íntegra de PostgreSQL y los 4 almacenes reales.
- **Última tarea ejecutada:** Implementación integral del requerimiento funcional `PLAN_M03_M06_REGISTRO_UNIFICADO_PDF_IA_V01.md` (`HAL-061`) sobre la rama aislada `feature/m03-m06-ingresos-unificados-pdf-ia-v01`:
  1. **Aislamiento de Git y Protección de Datos (Fase 0):** Creación de la rama `feature/m03-m06-ingresos-unificados-pdf-ia-v01` a partir de `feature/m03-multi-almacen-cuadrantes-pisos-v05` (`e583e52`), inclusión de `000748_25_26*.pdf` en `.gitignore` para no publicar el PDF de referencia en Git, y preservación íntegra de los 14 expedientes residuales de prueba (`TEST-PW-P01-6...`), cuentas, roles, permisos y 4 almacenes reales (`A`, `B`, `C`, `D`).
  2. **Modelo Canónico y Migración 14 de PostgreSQL (Fases 1 a 4):** Creación y aplicación de `20261108030000_14_registro_unificado_ingresos_pdf_ia.sql` (registrada en `manifiesto.json`) con:
     - `operacion.informacion_general_ingresos`: fuente única de información general compartida entre M06 y M03 (declaración, ingreso operativo, manifiesto, fechas, cliente, RUC, procedencia, lugar, vía/documento de transporte, forma de envío, empresa transportista, placas `jsonb`, depósito franco y totales FOB/Seguro/Flete/CIF) con backfill automático no destructivo.
     - `operacion.procesamientos_pdf_ingresos`: borradores de extracción PDF con huella SHA-256, trazabilidad por campo y expiración en 24h.
     - `operacion.configuraciones_ia_organizacion`: credenciales multiproveedor (`google`, `openai`, `anthropic`) cifradas con AES-256-GCM y redacción automática `[REDACTADO]` en `seguridad.saneador_json_auditoria`.
  3. **Extracción Estructurada Local y Adaptador Multiproveedor IA (Fases 6 y 7):**
     - `ExtractorPdfDeclaracionService`: validación `%PDF-`, extracción con `pymupdf` (`sort=True`), corte estricto antes de `VI. Detalle de la Mercancia` en todas las páginas (garantizando `0` ítems comerciales extraídos y `0` bultos inferidos), consolidación de placas de las 15 páginas (`BDJD99` págs. 1–9 y `BPDB47` págs. 10–15) y preservación de vacíos reales (`fechaIngresoDeposito` y `depositoFrancoDireccion`).
     - `IntegracionesIaService` + `cifrado-credenciales.util.ts`: cifrado autenticado AES-256-GCM (`SGO_IA_MASTER_KEY`), máscara segura (`SIM…••••••••6666`), descubrimiento dinámico de modelos compatibles por proveedor, manejo controlado de errores `401` y `429` y exigencia de consentimiento explícito de privacidad antes de enviar cabeceras a un proveedor externo.
  4. **Interfaz Unificada en M06, M03 y Configuración IA (Fase 8):**
     - Nueva sección `/configuracion` y `/configuracion/integraciones-ia` accesible desde la barra lateral.
     - En M06 (`/archivo-documental`, manteniendo **0 tarjetas KPI**): modalidad manual completa y modalidad asistida `BloqueExtraccionPdfM06` con vista previa del PDF, revisión de campos extraídos, resolución de conflictos sin sobrescritura silenciosa, cancelación limpia de borrador y conservación del PDF original adjunto al confirmar.
     - En M03 (`/inventario-deposito`): precarga automática de toda la información general compartida al navegar desde M06 (`modo=asignar`), visualización de RUC, transporte y placas en la tarjeta de contexto y en Control de Ingresos, y sincronización bidireccional inmediata `M06 ↔ M03` manteniendo en M03 la asignación exclusiva de almacén, piso, cuadrantes de estiba y cantidad de bultos.
  5. **Certificación E2E con Playwright (Fase 10):**
     - `tests_playwright_m03_m06_unificado_pdf_ia.py`: **20/20 escenarios aprobados** (`GRP-F01`, `GRP-A01..A02`, `GRP-C01..C06`, `GRP-B01..B05`, `GRP-D01..D04`, `GRP-G01..G02`).
     - Suites de regresión `tests_playwright_m06_m03_asignacion_p01.py` (**11/11**) y `tests_playwright_m06_edicion_desde_ficha.py` (**12/12**) aprobadas sin regresiones.
- **Archivos modificados / creados en esta sesión:**
  - **Base de Datos:**
    - `Base_Datos_Gestion_Operativa_v06/base-datos/migraciones/20261108030000_14_registro_unificado_ingresos_pdf_ia.sql`
    - `Base_Datos_Gestion_Operativa_v06/manifiesto.json`
  - **Backend (`gestion-operativa-api`):**
    - `src/compartido/seguridad/cifrado-credenciales.util.ts`
    - `src/modulos/integraciones-ia/integraciones-ia.module.ts`
    - `src/modulos/integraciones-ia/infraestructura/integraciones-ia.service.ts`
    - `src/modulos/integraciones-ia/presentacion/integraciones-ia.controller.ts`
    - `src/modulos/integraciones-ia/presentacion/dtos/integraciones-ia.dtos.ts`
    - `src/modulos/archivo/infraestructura/extractor-pdf-declaracion.service.ts`
    - `src/modulos/archivo/infraestructura/archivo.repositorio.ts`
    - `src/modulos/archivo/aplicacion/gestionar-archivo.caso-uso.ts`
    - `src/modulos/archivo/presentacion/archivo.controller.ts`
    - `src/modulos/archivo/presentacion/dtos/archivo.dtos.ts`
    - `src/modulos/archivo/archivo.module.ts`
    - `src/modulos/inventarios/infraestructura/inventarios.repositorio.ts`
    - `src/modulos/inventarios/presentacion/dtos/operaciones-deposito-v05.dto.ts`
    - `src/app.module.ts`
  - **Frontend (`gestion-operativa-web`):**
    - `src/app/(sistema)/layout.tsx`
    - `src/app/(sistema)/configuracion/page.tsx`
    - `src/app/(sistema)/configuracion/integraciones-ia/page.tsx`
    - `src/app/(sistema)/archivo-documental/bloque-extraccion-pdf.tsx`
    - `src/app/(sistema)/archivo-documental/page.tsx`
    - `src/app/(sistema)/inventario-deposito/page.tsx`
  - **Pruebas y Evidencias Playwright:**
    - `tests_playwright_m03_m06_unificado_pdf_ia.py`
    - `evidencias_playwright_unificado_pdf_ia/reporte_certificacion_unificado_pdf_ia.json` y capturas `01` a `08`
  - **Gobierno y Documentación:**
    - `.gitignore`, `PLAN_M03_M06_REGISTRO_UNIFICADO_PDF_IA_V01.md`, `HANDOFF.md`, `estado-implementacion.md`, `registro-hallazgos.md`, `matriz-trazabilidad.md`, `cobertura-auditoria.md`, `guia-ejecucion-local.md`.
- **Próxima acción concreta:**
  1. Confirmar el commit atómico en la rama `feature/m03-m06-ingresos-unificados-pdf-ia-v01` y esperar autorización explícita del usuario antes de ejecutar `git push`.
  2. Mantener pendiente la rotación de credenciales administrativas en entornos operativos reales (`HAL-050`/`HAL-060`).
  3. Mantener los 14 expedientes de prueba en estado pendiente (`TEST-PW-P01-6...`) hasta que el usuario autorice su limpieza selectiva.

---

### 0.2 Tabla Consolidada de Estado por Módulo y Sistema (Sección 17)

| Módulo / Sistema | Estado real | Últimos cambios | Pruebas verificadas | Problemas pendientes | Siguiente acción |
|---|---|---|---|---|---|
| **Infraestructura** | **Validado** | Docker PostgreSQL 17 (`5433`), API NestJS (`4000`) y Web Next.js (`3000`) activos y verificados. | `tsc --noEmit` 0 errores en API y Web; healthcheck BD OK. | Ninguno. | Mantener servicios para operación o pruebas. |
| **Autenticación** | **Validado** | Login con Argon2id, sesiones SHA-256 revocables, cookies `HttpOnly` y adopción de rol `ejecucion_autenticacion` (`HAL-030`). | `tests_playwright_cuatro_almacenes_m03_m06.py`, `tests_playwright_verificacion_final.py` (`AUT-01`). | Ninguno funcional. | Mantener cobertura en suites de regresión Playwright. |
| **Seguridad** | **Validado** | RLS activo en PostgreSQL 17, `RolesGuard` estricto, sanitización de path traversal y fallo rápido obligatorio de `SGO_ADMIN_PASSWORD` en 25 scripts (`HAL-050`). | Verificación de 0 contraseñas en texto plano y fallo rápido `Exit Code 1` sin `SGO_ADMIN_PASSWORD`. | Contraseña histórica figura en commits previos de Git (`HAL-050`). | Solicitar autorización para rotar la contraseña de `administrador@losandes.pe`. |
| **Notificaciones** | **Validado** | Bandeja de salida transaccional Outbox (`eventos_pendientes_notificacion`), procesador cada 5s, campana con contador y `/notificaciones`. | `test-e2e-lay01.py` y verificación en flujos de M00–M06. | Ninguno. | Conservar emisión Outbox en nuevas operaciones. |
| **M00 (Finanzas)** | **Validado** | Cuentas, movimientos, facturación, anulación y transferencias con bloqueo ordenado `FOR UPDATE` sin columna ficticia `saldo_actual` (`HAL-032`). | `tests_playwright_reconstruccion_maestra.py` (`M00-01`), `test-e2e-m00.py` (9/9). | Ninguno. | Mantener sin cambios salvo nuevos requerimientos. |
| **M01 (Gastos)** | **Validado** | Rendiciones en borrador, envío, aprobación independiente (`aprobador !== rendidor`), rechazo con motivo y contabilización en M00. | `tests_playwright_reconstruccion_maestra.py` (`M01-01`), `test-e2e-m01.py` (12/12). | Ninguno. | Mantener sin cambios salvo nuevos requerimientos. |
| **M02 (Asistencia)** | **Validado (Web)** | Horarios, turnos, excepciones, marcación manual web, prevención de doble jornada abierta y corrección auditada con campos validados. | `tests_playwright_reconstruccion_maestra.py` (`M02-01`), `test-e2e-m02.py` (10/10). | Marcación biométrica móvil depende de `gestion-operativa-movil` (No iniciado). | Conservar marcación web como «Manual». |
| **M03 (Depósito General)** | **Validado** | 4 almacenes reales (`ALM-LOA-A`, `ALM-LOA-B`, `ALM-LOA-C` con 2 pisos, `ALM-LOA-D`), exclusión de `SC` y `OF` (`HAL-056`), selector global sin rebote (`HAL-031`), capa fantasma `n-1` y autoajuste sin scrollbars (`72ab3fa`). | `tests_playwright_cuatro_almacenes_m03_m06.py` (35/35), `tests_playwright_verificacion_final.py` (`VIS-01`..`VIS-03`). | Ninguno. | Mantener vista unificada V05 y los 4 almacenes reales. |
| **CAD (Diseñador M03)** | **Validado** | Cotas geométricas exactas (`12,75 m`) vs cuadrantes completos (`0,50 × 0,50 m`), sectores de 2° piso `C-2A` (`184,875 m²`) y `C-2B` (`159,375 m²`) en Almacén C (`HAL-056`), protección RN-08 y sincronización de última revisión (`HAL-053`). | `tests_playwright_cuatro_almacenes_m03_m06.py` (`C-P01`..`C-P12`, 35/35), `tests_playwright_verificacion_final.py` (`CAD-01`..`CAD-05`). | Ninguno. | Mantener cobertura Playwright sobre los 4 almacenes y sus pisos. |
| **Inventario (Operación M03)** | **Validado** | Ingresos validados en estiba (RN-01..RN-10), bloqueo fuera de `C-2A`/`C-2B` en Piso 2 de C, reubicación entre `C-2A` y `C-2B` y entre pisos, salida parcial/total con 3 modos y navegación directa `M03 → M06` (`#btnVerEnArchivoM06`, `HAL-057`). | `tests_playwright_cuatro_almacenes_m03_m06.py` (35/35), `tests_playwright_verificacion_final.py` (`GPS-01`..`GPS-03`, `SAL-01`..`SAL-06`). | Ninguno. | Mantener cobertura E2E en salidas, GPS y navegación a M06. |
| **M04 (Acceso y Garita)** | **Validado** | Padrón de personas y vehículos, pases de seguridad por vigencia, bitácora de entradas/salidas y trigger `validar_autorizacion_visita`. | `tests_playwright_reconstruccion_maestra.py` (`M04-01`), `test-e2e-m04.py` (13/13). | Ninguno. | Mantener en suite de regresión. |
| **M05 (Expedientes SUNAT)** | **Validado** | Expedientes aduaneros DAM internos, actuaciones inmutables, bloqueos vinculados a inventario y plazos/alertas. | `tests_playwright_reconstruccion_maestra.py` (`M05-01`), `test-e2e-m05.py` (9/9). | Ninguno (integración externa con SUNAT fuera de alcance). | Conservar alcance interno actual. |
| **M06 (Archivo Documental)** | **Validado** | **0 tarjetas KPI** (retiradas definitivamente en `2af7124`), apertura automática de `#modalDetalleExpediente` al navegar desde M03 (`?expedienteId=<UUID>`, `HAL-057`) idéntica al icono del ojo, versiones PDF inmutables y desacople documental (`COR-08`). | `tests_playwright_cuatro_almacenes_m03_m06.py` (`M03-M06-POS`, `M03-M06-F5`, `M03-M06-CLOSE`, `M03-M06-NEG-01`, `M03-M06-NEG-02`), `tests_playwright_verificacion_final.py`. | 14 expedientes residuales de depuración en estado `pendiente` sin cuadrantes asignados. | Programar limpieza selectiva no destructiva. |
| **M07 (Clave SOL)** | **Validado (Informativo)** | Pantalla estática `/pendientes/clave-sol` («Pendiente de implementación») sin CRUD ni tablas. | `tests_playwright_reconstruccion_maestra.py` (`M07-01`). | Ninguno (no implementar CRUD sin orden expresa). | Mantener como módulo informativo. |
| **M08 (Simplificadas)** | **Validado (Informativo)** | Pantalla estática `/pendientes/simplificadas` («Pendiente de implementación») sin CRUD ni tablas. | `tests_playwright_reconstruccion_maestra.py` (`M08-01`). | Ninguno (no implementar CRUD sin orden expresa). | Mantener como módulo informativo. |
| **Auditoría** | **Validado** | Captura transaccional en 69 tablas con diffs JSONB (`valores_anteriores`/`valores_posteriores`), redacción de secretos y pantalla `/auditoria` con exportación CSV. | `tests_playwright_reconstruccion_maestra.py` (`TRV-01`), `test-e2e-lay01.py`. | Ninguno. | Actualizar `cobertura-auditoria.md` si se crean tablas nuevas. |
| **UX V06 & Responsive (`P59`–`P65`)** | **Validado** | Barra lateral inteligente con logo `LA`, botón `☰` y pin `⚐` (`#btnFijarSidebar`), auto-colapso al desfijar (`HAL-054`), cajón móvil (`< 768px`) y cero desbordamiento en `P59` (`1920x1080`) a `P65` (`360x800`). | `tests_playwright_verificacion_final.py` (`SB-01`..`SB-04`, `P59`..`P65`). | Ninguno. | Conservar contención responsive en nuevas pantallas. |
| **PostgreSQL** | **Validado** | PostgreSQL 17 (puerto `5433`), 13 migraciones conciliadas en `manifiesto.json`, 4 almacenes reales (`ALM-LOA-A`, `ALM-LOA-B`, `ALM-LOA-C`, `ALM-LOA-D`) verificados con 0 registros huérfanos (`BD-01`..`BD-05`). | `tests_playwright_cuatro_almacenes_m03_m06.py` (35/35), `tests_playwright_verificacion_final.py` (31/31). | 14 registros de prueba pendientes (`TEST-PW-P01-6...`) pendientes de limpieza selectiva. | Respetar prohibición de `down -v` o limpiezas no autorizadas. |
| **Playwright** | **Validado** | 13 suites Playwright (`tests_playwright_*.py`) parametrizadas con `SGO_ADMIN_PASSWORD`; `tests_playwright_cuatro_almacenes_m03_m06.py` (35/35) y `tests_playwright_verificacion_final.py` (31/31) certificadas al 100%. | `cuatro_almacenes_m03_m06` (35/35), `verificacion_final` (31/31), `estiba_reglas` (18/18), `persistencia_gps` (10/10), `reconstruccion_maestra` (23/23). | Ninguno. | Ejecutar suites ante cambios en M03, M06 o Shell. |
| **Documentación y trazabilidad** | **Validado** | Política permanente en `AGENTS.md` y `.agents/rules/continuidad-documentacion.md`; metadatos, estados, hallazgos y tablas reconciliados al 03/11/2026 (`HAL-051` a `HAL-057`). | Verificación cruzada y `git diff --check` (0 errores). | Ninguno. | Aplicar el ciclo obligatorio en cada modificación futura. |

---

## 1. Resumen de Entregables por Módulo (Historial Acumulado)

| Módulo / Hito | Backend NestJS | Frontend Next.js | Base de Datos & Auditoría | Suite E2E | Estado |
|---|---|---|---|---|---|
| **LAY 01 - Fundación & Shell** | Autenticación Argon2id, tokens de sesión, Outbox service, auditoría diffs. | Shell Web, Dark/Light mode, Campana + Drawer Notificaciones, `/inicio`, `/auditoria`. | PostgreSQL 17 (puerto 5433), Migraciones 01 a 10, RLS activo, roles técnicos. | `test-e2e-lay01.py` (8/8) | Completado |
| **LAY 02–06 - M03 Plano Espacial & Creación Libre** | Validación geométrica Shoelace, colisiones AABB/SAT, persistencia de polígonos libres (`puntos_poligono_json`). | Editor 2D/3D isométrico SVG, asistente de matriz, control de versiones, modal ampliado (`max-w-6xl`) con mesa de trazo CAD (`600x380 px`), posicionamiento libre de puntos por arrastre/clic y presets rápidos. | `versiones_planos`, `niveles`, `zonas`, `estanterias`, `ubicaciones`, `almacenes` con soporte perimetral. | `test-e2e-lay02.py` (12/12) | Completado |
| **LAY 07–08 - M03 Stock & Kardex** | Catálogos maestros, movimientos doble partida, bloqueos/cuarentena con liberación. RLS session context injection en repositorios. | `/inventario-deposito` con plano interactivo y distribución en vivo como vista principal, selector de almacén, controles de zoom (+/-), inspección al clic, panel lateral de pintado de celdas sin sobreposición y reporte de llenado. | `movimientos_inventario`, `asientos_inventario`, `bloqueos_inventario`, vistas disponibilidad. | `test-e2e-lay07.py` (16/16) | Completado |
| **M00 - Finanzas & Flujo de Caja** | Cuentas bancarias, cajas chicas, facturación, transferencias correlacionadas, anulación. | `/ingresos-egresos` con 5 pestañas, modales de egreso/ingreso/transferencia. | `cuentas_financieras`, `movimientos_financieros`, `comprobantes_pago`. | `test-e2e-m00.py` (9/9) | Completado |
| **M01 - Gastos de Personal** | Rendiciones en borrador, flujo multinivel con bloqueo de auto-aprobación, desembolso en M00. | `/gastos-usuarios` con bandeja de aprobación, detalle de rendición y modales. | `categorias_gastos`, `gastos_usuarios`, `decisiones_gastos`. | `test-e2e-m01.py` (12/12) | Completado |
| **M02 - Asistencia Laboral** | Horarios, turnos, marcaciones de entrada/salida, prevención de doble jornada, correcciones. | `/asistencia` con marcación en tiempo real, panel de jornadas, reportes y métricas. | `horarios_asistencia`, `jornadas_asistencia`, `excepciones_asistencia`, `correcciones_asistencia`. | `test-e2e-m02.py` (10/10) | Completado |
| **M04 - Control de Acceso & Garita** | Padrón de personas/vehículos, pases de seguridad, bitácora de garita, validación de vigencia. | `/acceso-deposito` con bitácora en vivo, padrones, modales de registro e ingreso. | `personas_acceso`, `vehiculos`, `autorizaciones_acceso`, `visitas_deposito`. | `test-e2e-m04.py` (13/13) | Completado |
| **M05 - Expedientes SUNAT / DAM** | Expedientes DAM, actuaciones oficiales inmutables, vinculación de inmovilizaciones, plazos. | `/expedientes-sunat` con monitor de plazos por vencer, visor de actuaciones y modales. | `expedientes_aduaneros`, `actuaciones_expedientes`, `bloqueos_expedientes`, `plazos_expedientes`. | `test-e2e-m05.py` (9/9) | Completado |
| **M06 - Archivo Documental & Custodia** | Ubicaciones físicas (estantes/cajas), catálogo documental, préstamos, devoluciones, traslados. | `/archivo-documental` con control de estanterías, préstamos vigentes y visor histórico. | `ubicaciones_archivo`, `registros_archivo`, `prestamos_archivo`, `movimientos_archivo`. | `test-e2e-m06.py` (10/10) | Completado |
| **M07 - Clave SOL** | Pantalla informativa estática sin persistencia ni CRUD. | `/pendientes/clave-sol` | N/A (Sin tablas requeridas) | Verificación visual | Completado |
| **M08 - Simplificadas** | Pantalla informativa estática sin persistencia ni CRUD. | `/pendientes/simplificadas` | N/A (Sin tablas requeridas) | Verificación visual | Completado |

---

## 2. Indicadores de Calidad y Pruebas
- **Total de Pruebas Automatizadas:** 120 pruebas E2E ejecutadas (11 suites completas: LAY 01, LAY 02, LAY 07, M00, M01, M02, M04, M05, M06, M03-M06 Integración, M03 Flujo Integral).
- **Tasa de Aprobación:** **100% (120/120 exitosas)**.
- **Compilación de Backend NestJS:** `pnpm run build` completado sin errores.
- **Compilación de Frontend Next.js 15:** `pnpm run build` completado con 20 rutas estáticas optimizadas (`pnpm exec tsc --noEmit` exit 0).
- **Cero Datos Ficticios:** Todos los módulos operan sobre PostgreSQL 17 real con estados vacíos naturales y aislamiento estricto por RLS.
- **Nomenclatura en Español:** 100% de apego a convenciones de nombrado en base de datos, código y contratos de API.

---

## 3. Credenciales y Parámetros de Operación
- **URL Base API:** `http://127.0.0.1:4000/api/v1`
- **URL Frontend Web:** `http://localhost:3000`
- **Puerto PostgreSQL:** `127.0.0.1:5433`
- **Usuario Administrador Real:** `administrador@losandes.pe` (o variable `SGO_ADMIN_EMAIL`)
- **Contraseña Administrador Real:** `[REDACTADO — Definir mediante variable de entorno SGO_ADMIN_PASSWORD]`
- **ID de Organización Principal:** `f53ad4b2-7e9c-46e4-a701-b36a4fb57dbb`
- **M03 Interfaz Unificada (Selector Global, Formas Adaptables CAD & Pruebas Limpias):**
  1. **Selector Global Unificado (Header):** Selector de almacén activo y botón `+ Nuevo Almacén` reubicados a la cabecera principal (`xl:flex-row`), unificando la selección de manera persistente entre los 3 apartados: `1. Plano & Cuadrantes`, `2. Control de Ingresos`, `3. Diseñador CAD & Medidas`. Al cambiar de pestaña se mantiene exactamente el mismo almacén seleccionado.
  2. **Formas Base Adaptables del Almacén (Incluye Personalizado / Polígono Libre):** Galpones con perímetros configurables: `Rectangular`, `Forma en L` (con quiebre paramétrico y cuadrante de corte), `Forma en T` (con alas y tronco central), `Trapecio` (linderos diagonales) y **`Personalizado` (Polígono Libre por puntos)**. Permite definir número ilimitado de vértices con coordenadas exactas $X, Y$ en metros, presets rápidos (4 puntos, Pentágono, Hexágono, Forma en U), botón de auto-ajuste de dimensiones y renderizado con `clipPath: polygon(...)`, recorte del dot-grid, overlay SVG con trazo perimetral de 3px, cálculo exacto de área en $m^2$ mediante algoritmo Shoelace y cotas dinámicas en tiempo real.
  3. **Modal de Nuevo Almacén Enriquecido:** Selector interactivo de 5 formas, editor de vértices con etiquetas `P1`, `P2`, `P3`..., inputs numéricos $X, Y$, eliminación/adición de puntos, visualizador SVG isométrico en vivo y registro transaccional en PostgreSQL con soporte para el campo `contorno`.
  4. **Base de Datos Limpia para Pruebas:** Tablas `operacion.almacenes`, `operacion.zonas`, `operacion.ubicaciones`, `operacion.versiones_planos`, `operacion.niveles_planos` y `operacion.movimientos_inventario` en 0 registros. Usuario administrador real preservado y funcional para pruebas desde cero.
  5. **Apartado 1 (Plano & Cuadrantes - Operativo):** Muestra el galpón con su forma recortada fiel a escala (1m = 20px). Zoom suave a cuadrante clickeado sin tapar el mapa exterior, interacción dual con clic derecho + arrastre para panear libremente, y panel lateral con N° de Ingreso y Manifiesto separados.
  6. **Apartado 2 (Control de Ingresos):** Filtrado dinámico por el almacén activo seleccionado en la cabecera global, con estado vacío amigable cuando no hay registros y botón para ubicar en plano.
  7. **Apartado 3 (Diseñador CAD & Medidas):** Herramientas CAD completas con drag & drop directo con snapping de 0.5m, selector de forma base en la barra superior con recálculo dinámico de cotas y área en $m^2$.
- **Integración Depósito - Archivo Documental (HAL-019):**
  1. **Solución a `Loader2 is not defined`:** Icono importado formalmente de `lucide-react` en `inventario-deposito/page.tsx`, eliminando la caída a pantalla blanca durante el guardado de mercancía.
  2. **Estabilidad de Cámara y Zoom:** Detenida la propagación de clics en las celdas (`e.stopPropagation()` en `onClick` y `onMouseUp`). Al marcar o pintar cuadrantes, la cámara **no se resetea al centro ni interrumpe el paneo del operador**. Si la vista está en 100%, enfoca suavemente en la celda específica; si el operador ya se movió o está en zoom, la posición de pantalla se conserva exactamente donde está trabajando. Controles rápidos de zoom manual (+, -, 100%, Restablecer) disponibles en la cabecera del lienzo.
  3. **Conexión Bidireccional:** En `/archivo-documental`, cada expediente muestra el almacén con botón interactivo "Ver en Depósito" / "Asignar en Depósito". Al hacer clic, navega a `/inventario-deposito` con los datos precargados (`ingreso`, `cliente`, `almacenId`). Si no tiene celdas asignadas, abre automáticamente el panel lateral con notificación de orientación guiada.
  4. **Suite E2E Automatizada:** Se implementó y validó `test-e2e-deposito-documental.py` con 8/8 pruebas exitosas cubriendo login real, creación de expediente documental, verificación de endpoints de inventario, registro de movimientos transaccionales con clave UUID idempotente y respuesta HTTP 200 sin excepciones.
- **Resolución de Error `./645.js`:** Desincronización de caché `.next` causada por builds concurrentes solventada mediante purga limpia del directorio y re-lanzamiento de Next.js dev server (PID verificado y respondiendo HTTP 200).
- **HAL-017 Persistencia Transaccional & Indicadores Uniformes de Estado:**
  - Se vinculó el formulario lateral de `/inventario-deposito` con `POST /api/v1/inventario/movimientos` asegurando idempotencia estricta por UUID, doble partida contable e inserción atómica en `seguridad.eventos_auditoria`.
  - Doble capa de persistencia: sincronización asíncrona con el backend e hidratación/guardado en `localStorage` (`sgo_almacenes_deposito_v2`), eliminando la pérdida de datos tras recargar con `F5`.
  - Componente reusable `InsigniaEstadoOperacion` (`src/compartido/componentes/insignia-estado.tsx`) que soporta 6 estados visuales accesibles (con icono y texto descriptivo), distinción explícita de timestamps (Última Modificación vs. Refresco de Vista), visualización del responsable activo y retención completa de campos en caso de error para reintento inmediato.
- **HAL-018 Normalización de Contraste, Opacidad de Modales y Adaptabilidad Móvil:**
  - Tokens semánticos mapeados en `tailwind.config.js` y `globals.css` para resolver la transparencia accidental provocada por clases no reconocidas (`bg-card`, `border-border`).
  - Fondos 100% opacos en todas las ventanas modales y paneles flotantes (`bg-white` en modo claro, `bg-slate-900` en modo oscuro) eliminando cualquier traslúcido de tablas o botones subyacentes.
  - Contraste WCAG AAA en etiquetas de formulario (`text-slate-700`/`slate-200` en negrita), bordes visibles (`border-slate-300`/`slate-700`), badges saturados con fondo y borde distintivo, y soporte para selectores y opciones nativas.
  - Adaptabilidad para teléfonos móviles en `LayoutSistema`: menú hamburguesa, backdrop oscurecido al abrir navegación y eliminación del sobre-padding de escritorio en pantallas estrechas (`md:pl-64 pl-0`).
  - **HAL-020 Integración Fluida M03/M06, Zoom Adaptativo y Protección de Integridad CAD:**
  1. **Desasignación de Almacén en Expedientes Documentales:** En `gestion-operativa-api` (`archivo.dtos.ts` y `archivo.repositorio.ts`) se admitió explícitamente `almacenId: null` y `clienteId: null` en `ActualizarExpedienteDocumentalDto`, permitiendo que la opción `-- Ninguno / General --` guarde `NULL` en base de datos sin sobrescribir el valor previo.
  2. **Zoom Adaptativo y Centrado al Ubicar Mercancía:** Eliminado el zoom rígido de 220% que recortaba el área visible. La función `activarZoomAZona` calcula dinámicamente el bounding box de las celdas ocupadas por la mercancía localizada (o de la zona en su defecto) y ajusta un zoom óptimo acotado (1.15x a 1.45x) que garantiza que TODO el espacio ocupado por la mercadería quede plenamente visible y centrado en el mapa.
  3. **Efecto de Respiración (Pulsing Glow) en Celdas de Mercancía:** En `globals.css` se incorporó `@keyframes respiracion-mercancia` y la clase utilitaria `.animacion-respiracion-mercancia`, aplicándose en tiempo real a todos los cuadrantes del mapa que coinciden con el ingreso localizado.
  4. **Protección de Integridad en Diseñador CAD:** Verificación de mercancía activa con `tieneMercanciaZona(zonaId)`. Si una zona tiene celdas con inventario:
     - Se bloquea el arrastre en el lienzo SVG (cursor `cursor-not-allowed` y badge `🔒 Con Mercancía`).
     - En el inspector lateral se deshabilitan campos de ancho, largo, posición X, posición Y, filas, columnas y botón de eliminación, acompañados de un banner explicativo con candado `Lock`.
     - En el backend local se rechaza cualquier mutación estructural no autorizada sobre zonas pobladas.
  5. **Acceso Inmediato a Ficha Documental desde N° de Ingreso:** Conexión directa mediante modal portalizado a `document.body` (`z-[100]`) accesible desde:
     - La barra de notificación de localización ("Ver Ficha Documental").
     - El formulario lateral de asignación de celdas (botón "Ver Ficha Doc" junto a "N° Ingreso *").
     - La tabla de ingresos (Tab 2) con icono de ficha documental interactivo junto a cada código de ingreso.
     - Permite inspeccionar en un solo clic todos los metadatos del expediente, ubicación física de custodia y descarga de PDFs digitalizados.



   6. **HAL-021 Visor de PDF Integrado Embebido:**
      - **Backend (gestion-operativa-api):** Endpoint `GET /api/v1/documentos/versiones/:id/visualizar` con `Content-Disposition: inline` y streaming seguro. Soporte de token por query param y resolución por id de versión o documento padre (`documento_id` / `adj.id`).
      - **Frontend (gestion-operativa-web):** Componente `VisorPdfModal` con iframe embebido, streaming Blob URL autenticado, pantalla completa, descarga y atajo Escape. Integrado en Ficha Documental de Depósito y en Archivo Documental.
   7. **HAL-022 Gestión de Versiones Documentales e Inmutabilidad Estricta (Prohibido Eliminar):**
      - **Causa Raíz Resuelta:** En `almacenamiento-local.service.ts`, las consultas de `versiones_documentos` fallaban con 404 porque PostgreSQL Row Level Security (RLS) requiere el rol `ejecucion_operativa` y variables de sesión de usuario y organización (`operacion.usuario_id`, `operacion.organizacion_id`). Se implementó transacción en cliente de pool con `SET LOCAL ROLE ejecucion_operativa` y parámetros vinculados correctamente ($1), eliminando el 404 y cualquier error 500.
      - **Inmutabilidad Estricta:** Eliminada cualquier opción de eliminación (física o lógica) de archivos adjuntos en la interfaz web y APIs. Se preserva el archivo como custodia documental legal inmutable.
      - **Soporte de Versiones Multi-Nivel:**
        - Endpoints: `GET /documentos/:id/versiones` (listado histórico ordenado con usuario creador), `POST /documentos/:id/versiones` (subida de nueva versión autoincrementando versión $v+1$ y actualizando metadatos del adjunto), `GET /visualizar?version=N` y `GET /descargar?version=N`.
        - Subqueries en `archivo.repositorio.ts` para devolver todas las versiones en los listados y detalles de expedientes documentales.
        - `VisorPdfModal` con selector dinámico de versiones (`v1`, `v2`, `v3 (Vigente)`), botón **`+ Nueva Versión`** con formulario modal asistido y recarga reactiva.
        - Ficha de expediente en `/archivo-documental`: badges de versión vigente, botones `Ver PDF`, `Descargar`, `+ Nueva Versión` y acordeón `Historial ({n})` con tabla de todas las versiones pasadas.
   8. **HAL-023 Ergonometría de Ubicación Espacial y Adaptabilidad Vertical al Viewport:**
      - **Causa Raíz Resuelta:** Al hacer clic en "Ubicar en Plano" desde la tabla de ingresos o la Ficha Documental, el navegador permanecía en el tope superior y, debido a la acumulación vertical de cabeceras (~380px) y una altura rígida del mapa (`min-h-[720px]`), los cuadrantes de la mercadería quedaban cortados por debajo del área visible obligando a hacer scroll manual.
      - **Solución Implementada:**
        1. `contenedorLienzoRef` con `scrollIntoView({ behavior: 'smooth', block: 'start' })` y margen compensado `scroll-mt-6 md:scroll-mt-8`.
        2. Altura reactiva dinámica `h-[calc(100vh-230px)] min-h-[480px] max-h-[740px]` en lienzo 2D, diseñador CAD y panel de asignación, adaptada a cualquier resolución de pantalla.
        3. Pin marcador espacial interactivo (`📍 N° Ingreso: ...` con `animate-bounce`) flotando exactamente sobre los cuadrantes ocupados por la mercadería.
        4. Banner de mercadería localizada con atajos rápidos: `[Ver Ficha Documental]`, `[← Volver a Control de Ingresos]` y `[✕ Quitar Enfoque]`.
   9. **HAL-024 Paridad Visual y Operativa Completa M03 V05 (HTML V05):**
      - **Pestañas Estrictas (3):** `1. Plano & Cuadrantes` (mapa operativo + panel lateral de estiba), `2. Control de Ingresos` (tabla de stock con búsqueda en vivo, filtro por almacén, 'Ubicar en plano', visor PDF M06 y acciones contextuales), `3. Diseñador CAD & Medidas` (mapa inteligente con herramientas rect/brush/pan, reglas métricas graduadas cada 0.5m, barra de totales, gestión de capas con visibilidad toggle e inspector lateral de grupo).
      - **Selector Global de Almacén:** Cabecera unificada (`#wHeader`) con selector reactivo persistente, píldora de estado (`Operativo`), botón `+ Nuevo Almacén`, botón `Editar datos`, badge de cantidad de pisos y contador de almacenes registrados.
      - **Motor Geométrico Canvas:** 5 formas perimétricas completas (`Rectangular`, `Forma en L`, `Forma en T`, `Trapecio` y `Polígono Libre` con vértices métricos $X, Y$), algoritmo de inclusión de celdas (`geo.contains`), recorte perimétrico exacto (`ctx.clip()`) y contorno exterior destacado.
      - **Soporte Multi-Piso y Capa Fantasma (Ghost Layer):** Renderizado difuminado inerte del piso $n-1$ (`geo.ghost`) con control de opacidad ajustable (slider) y toggle de activación/desactivación.
      - **Persistencia Transaccional y Auditoría:** Migración SQL 12 (`20261018180000_12_deposito_cuadrantes_pisos_v05.sql`) aplicada en PostgreSQL 17 con RLS, Outbox y triggers de auditoría en `operacion.asignaciones_cuadrantes_inventario` y `operacion.almacenes`.
      - **Modales V05 Funcionales:** Modal de Almacén (con previsualizador SVG en vivo de las 5 formas), Modal de Piso (nombre, retiro e inset), Modal de Grupo CAD (nombre, notas y selector de 7 funciones de área), Modal de Salida (validación de saldo y motivo) y Modal de Traslado (validación de nivel y registro transaccional).
      - **Validación Automatizada E2E:** 100% aprobado en suites `test-e2e-deposito-documental.py`, `test-e2e-lay07.py` y `test-e2e-lay02.py`.
   10. **HAL-025 Inmutabilidad de Planos y Claves Únicas de Piso en React:**
       - **Persistencia CAD en Planos Publicados:** `guardarCuadrantesCad` en `almacenes.repositorio.ts` detecta si el plano publicado es inmutable y genera una nueva revisión en estado `borrador` incrementando `numero_revision = max_rev + 1`, permitiendo guardar zonas sin restricciones de inmutabilidad.
       - **Eliminación de Claves Duplicadas (`key='1'`):** Función `normalizarPisos` en frontend con deduplicación de IDs y sufijos indexados en selectores (`v4-fl-${f.id}-${idx}`, `cad-fl-${f.id}-${idx}`, `traslado-fl-${f.id}-${idx}`). Normalización de filas en `operacion.niveles_edificio`.
   11. **HAL-026 Detección de Ubicación / Afiliación y Control de Redirección GPS:**
       - **Auditoría de Cuadrantes en M06:** `listarExpedientesDocumentales` y `obtenerExpedienteDocumentalPorId` devuelven el conteo de cuadrantes activos asignados (`cantidadCuadrantesAsignados`).
       - **Botón GPS Condicional:** El botón con icono `MapPin` se muestra activo únicamente para documentos ubicados y afiliados a una zona operativa vigente. Para expedientes sin cuadrantes o con zona eliminada, se presenta atenuado con tooltip explicativo y alerta toast bloqueando la redirección ciega.
       - **Aviso Guiado en Depósito:** Al acceder mediante query param `?ingreso=...` a `/inventario-deposito`, si el documento no tiene cuadrantes asignados o su zona fue retirada en el diseñador CAD, se notifica de forma clara.
    12. **HAL-030 Auditoría Maestra y Requerimientos Funcionales Word (21 de octubre de 2026):**
        - **Migración 13 y Manifiesto Conciliado:** Hash de Migración 12 intacto (`0621e3...`). Migración 13 aplicada y registrada con SHA-256 (`13fbf8...`). Índice parcial `WHERE (estado = 'activo')` para reuso de celdas liberadas/reubicadas. Soporte para `altura_metros` y FK a expedientes.
        - **Backend Robusto y Seguro:** Endpoints transaccionales dedicados `POST /api/v1/inventario/reubicaciones-deposito` y `POST /api/v1/inventario/salidas-deposito`. Detección 409 Conflict ante solapamiento de celdas. Resolución precisa UUID/piso ordinal. RolesGuard estricto para acciones sensibles (`aprobar`, `contabilizar`, `anular`, `publicar`). Adopción de rol `ejecucion_autenticacion` en login. Atomicidad con bloqueo determinista `FOR UPDATE` en transferencias M00. Sanitización de path traversal en almacenamiento local. Validación de horas y campos en M02.
        - **Frontend Operativo Enriquecido:** Ficha contextual interactiva al hacer clic en celdas ocupadas con acciones directas de Salida, Reubicación y Consulta de Ficha Documental. Búsqueda reactiva con autocompletado en tiempo real contra expedientes M06 mostrando status badges (`● Ubicado` / `○ Sin ubicación`). Dirty state tracking en Diseñador CAD ("Guardar plano" inactivo si no hay modificaciones). Zoom envolvente adaptativo automático al centrar mercancía. Persistencia de último almacén visitado. Límites estrictos y altura de pisos en metros. Eliminación de datos demo/almacenes falsos. Corrección de rutas de exportación CSV y propietarios.
        - **Compilación y Verificación de Tipos:** `pnpm run build` en NestJS API (0 errores) y `pnpm exec tsc --noEmit` en Next.js Web (0 errores).
    13. **HAL-031 Corrección del Selector Global de Almacenes (M03):**
        - **Causa Raíz:** Rebote involuntario al primer almacén al cambiar de opción en `#warehousePicker` debido a ciclo de dependencias en `cargarAlmacenes(almacenActivoId)` donde `ultimoAlmId` en localStorage prevalecía sobre `almacenActivoId`, sumado a candado de `searchParams` y desincronización de niveles de piso.
        - **Solución:** Desacoplamiento mediante `almacenActivoIdRef`, función `cambiarAlmacenActivo` con persistencia síncrona en storage y purga de URL params, inicialización dinámica del primer piso según niveles del almacén activo y vaciado de selecciones operativas para prevenir mezcla de datos.
        - **Verificación:** 0 errores en compilación TypeScript (`tsc --noEmit`).
    14. **HAL-032 Corrección de Bloqueo y Consulta de Saldos en Transferencias M00:**
        - **Causa Raíz:** Consulta `FOR UPDATE` en `transferirEntreCuentas` intentaba proyectar la columna física inexistente `saldo_actual` de `operacion.cuentas_financieras`.
        - **Solución:** Corrección de consulta para bloquear columnas existentes (`id, nombre, esta_activo`) y cálculo dinámico seguro del saldo de origen a través de `buscarCuentaCliente(...)`.
        - **Verificación:** Suite `test-e2e-m00.py` aprobada 9/9.
    15. **HAL-033 Corrección de Proyecciones y Saldos en Reubicaciones y Salidas M03:**
        - **Causa Raíz:** En `reubicarMercanciaDeposito` y `registrarSalidaDeposito` se proyectaba la columna inexistente `m.almacen_id` en `operacion.movimientos_inventario`, y en salidas se consultaba `tipo_movimiento` en `operacion.asientos_inventario`.
        - **Solución:** Eliminación de `m.almacen_id` de la proyección directa y cálculo de saldo acumulado mediante `COALESCE(SUM(cantidad), 0)`.
        - **Verificación:** Suite `test-e2e-m03-flujo-integral.py` aprobada 13/13 (100% de aserciones en ciclo completo de almacén, pisos con altura, zonificación CAD, ingreso, colisión 409, reubicación gráfica, salidas y reocupación de cuadrantes liberados).
    16. **HAL-034 Suite de Simulación Humana E2E con Playwright & Erradicación de Bucle de Re-render en M03:**
        - **Causa Raíz:** En `inventario-deposito/page.tsx`, `cargarDatosAlmacenActivo` se ejecutaba dentro de un `useEffect` que tenía como dependencia el estado de `almacenes`, y a su vez invocaba `setAlmacenes(...)`. Esto desencadenaba un bucle continuo de re-renderizados cada 50ms, limpiando los estados de celdas seleccionadas (`celdasSeleccionadasCad` y `celdasSeleccionadasOp`) y bloqueando la interacción fluida.
        - **Solución:**
          1. Inclusión de `ultimoAlmCargadoRef` para aislar la carga del almacén activo y estabilizar el ciclo de renderizado.
          2. Incorporación de IDs únicos de formulario y selectores semánticos (`#formNumeroDoc`, `#formAnio`, `#formParte`, `#formTotalPartes`, `#cadModal`, `#v4SubmitIngreso`, `.m06-sugerencia-item`).
          3. Hook puente `window.__m03` para testing determinista de cuadrantes en el lienzo interactivo.
          4. Implementación y ejecución de `test-e2e-playwright-flujo-humano.py` con navegador Chromium real (`1440x900`).
        - **Verificación:** 100% aprobado con 26 capturas de pantalla de evidencia visual documentando:
          - Login real en `/autenticacion/iniciar-sesion`.
          - Creación de expediente en M06 `/archivo-documental`.
          - Creación de almacén real en M03 `/inventario-deposito`.
          - Zonificación CAD de estiba en Planta Baja (Piso 1).
          - Creación de Segundo Piso con altura y zonificación de estiba en Piso 2.
          - Registro de ingreso en el plano: Parte 1 (50 bultos) en Piso 1.
          - Registro de ingreso en el plano: Parte 2 (50 bultos) en Piso 2.
          - Trazabilidad y control integral verificado en M03 y M06.
    17. **HAL-035 Flexibilidad Operativa de Movilidad en M03 y Blindaje Documental en M06:**
        - **M03 Traslados y Movilidad Libre:**
          - Sincronización automática de vista del mapa hacia el piso destino al cambiar de nivel en el modal de reubicación.
          - Validación que exige seleccionar en el plano los cuadrantes de destino antes de confirmar, evitando errores 409 y asignaciones a ciegas.
          - Flexibilidad operativa total: cero restricciones matemáticas sobre el tamaño del grupo de cuadrantes o ratio stock/celda (el operador puede compactar de 4 celdas a 1 o expandir libremente con avisos informativos suaves no bloqueantes).
          - Prevención de auto-conflicto en backend para reajustes de huella sobre cuadrantes propios del mismo movimiento.
          - DTOs de inventario reforzados con `@ArrayNotEmpty()`, `@ValidateNested()` y `@Type()`.
        - **M06 Integridad y Custodia Documental:**
          - Bloqueo en frontend y backend contra la eliminación de expedientes con cuadrantes activos en el depósito.
          - Rango entero obligatorio (`@IsInt()`, `@Min(1)`) en partes y año documental.
          - Ubicación física obligatoria para expedientes en estado `'archivado_fisico'`.
    18. **HAL-036 Corrección de Baliza GPS Diagonal, Paridad M06-M03 y Desbloqueo de Reubicación:**
        - **Resolución de Desfase Diagonal:** Coordenadas de celdas computadas directamente desde `{ fila, columna }` nativas preservadas en `cuadrantesDetalle`, eliminando la dependencia errática del fallback de columnas que provocaba un cizallamiento oblicuo en almacenes anchos.
        - **Paridad GPS M06 $\leftrightarrow$ M03:** Redirección no bloqueante desde la tabla de Archivo Documental hacia el plano de inventario con sincronización síncrona de almacén, nivel, auto-enfoque centrado y activación inmediata de la baliza GPS y respiración animada.
        - **Modo Reubicación Interactivo:** Eliminación definitiva del modal con backdrop bloqueante (`z-index: 120`). Flujo rediseñado con Banner Superior interactivo en el plano y Panel Lateral dedicado con selector de piso de destino, conteo en tiempo real de cuadrantes marcados, validación de celdas libres y confirmación directa.
        - **Verificación:** Compilación 100% limpia de TypeScript (`tsc --noEmit` exit code 0) tanto en `gestion-operativa-web` como en `gestion-operativa-api`.
    19. **HAL-037 Botón Reubicar en Fila de Tabla Pestaña 2 y Sanitización de Datos en Conflicto:**
        - Corrección del botón "Reubicar" en las filas de la tabla de la Pestaña 2 (*Control de Ingresos*) en `inventario-deposito/page.tsx` para invocar `iniciarReubicacion(e)`, trasladando la vista de forma inmediata a la pestaña de mapa (`visualizacion`), cambiando al piso correspondiente y abriendo el panel interactivo de reubicación sin modales bloqueantes.
        - Sanitización de movimientos de prueba previos en conflicto en PostgreSQL, permitiendo pruebas limpias de punta a punta.
    20. **HAL-038 Diagnóstico Definitivo de Distorsión Diagonal de Celdas (40 vs 59 cols) y Parámetros M06:**
        - **Causa Raíz:** Serialización 1D con fallback erróneo `COLS = 40` debido a `almacenes = []` al montar, provocando que al decodificar con `COLS = 59` cada fila se desplazara 19 columnas formando una escalera diagonal oblicua. Sumado a que la tarjeta lateral y tabla renderizaban `labels(c)` sobre el índice 1D corrupto, y `cambiarAlmacenActivo` limpiaba los query params de la URL antes de la respuesta del backend.
        - **Solución Definitiva:**
          1. `almacenesRef` síncrono y consulta directa a la API de ancho de almacén garantizando `colsParaAlm = 59`.
          2. Renderizado directo de `cd.codigo` inmutable desde `cuadrantesDetalle` en las etiquetas de celdas físicas ocupadas y mini-tags de la tabla de movimientos.
          3. Baliza GPS y celdas parpadeantes operando al 100% con `(fila, columna)` 2D.
          4. Parámetro `limpiarParams = false` en `cambiarAlmacenActivo`, preservando los parámetros de URL para que el enlace desde M06 ubique la mercancía, active la baliza y abra la ficha sin pérdida de contexto.
        - **Verificación:** Compilación TypeScript 0 errores en Frontend y Backend (`pnpm exec tsc --noEmit` exit 0).
    21. **HAL-039 Corrección Definitiva del Flujo CSS de Celdas de Pulso y Validación Exclusiva Playwright:**
        - **Causa Raíz:** En `globals.css`, la clase `.animacion-respiracion-mercancia` tenía declarada `position: relative;`, lo cual anulaba la clase utilitaria `absolute` de Tailwind. Al ser elementos HTML hermanos contiguos dentro del contenedor absoluto, cada `div` se mantenía en el flujo normal del documento sumando la altura de cada bloque anterior (+23px por celda) en el eje Y. Esto provocaba que cada celda consecutiva hacia la derecha sumara +23px hacia abajo, proyectando una escalera diagonal perfecta de 45° a pesar de que los datos de PostgreSQL y la lógica de negocio eran correctos.
        - **Solución Definitiva:**
          1. En `globals.css`: reemplazar `position: relative;` por `position: absolute !important;` en `.animacion-respiracion-mercancia`.
          2. En `inventario-deposito/page.tsx`: forzar `position: 'absolute'` directamente en el estilo inline de cada cuadrante de pulso.
        - **Validación Automatizada Playwright (5/5 Exitosas en 59.48s):**
          - `test_01_localizacion_desde_control_ingresos_m03`: PASSED (Navegación real a Ingreso 15 -> "Ubicar en plano", 12 celdas de pulso, foco centrado).
          - `test_02_localizacion_desde_archivo_documental_m06`: PASSED (Búsqueda real de expediente -> clic en GPS -> redirección con query params a M03 -> foco idéntico).
          - `test_03_validacion_geometrica_exacta`: PASSED (Verificación geométrica estricta: exactamente 3 filas Y únicas, 4 columnas X únicas, contigüidad métrica perfecta, bloque rectangular $4 \times 3$).
          - `test_04_zoom_scroll_navegacion`: PASSED (Pruebas dinámicas con zoom al 70%, 130%, 100%, paneado y recarga F5).
          - `test_05_integridad_datos_postgre_sql`: PASSED (Consulta directa a PostgreSQL confirmando los 12 cuadrantes F03-F05/C35-C38 intactos sin alteraciones).
          - Evidencias generadas: reporte HTML (`evidencias_playwright/reporte_playwright.html`), trazas de ejecución (`evidencias_playwright/trace_suite_localizacion.zip`), capturas de pantalla de alta resolución.
    22. **HAL-040 Blindaje Integral de Reglas de Negocio de Estiba (RN-01 a RN-10) y Suite E2E Playwright P01-P18:**
        - **Causa Raíz:** Se detectó mercancía sobre celdas sin función asignada en CAD o pasillos. Ocurría por una desconexión estructural: los grupos CAD generaban IDs tipo `grp-...` que fallaban la validación UUID y no enviaban `zonaId` a la API; el backend poseía un fallback que creaba una "Zona General de Estiba" ficticia y no validaba contra la geometría `datos_malla`; y no existía protección en `guardarCuadrantesCad` para evitar degradar zonas CAD con mercancía activa (RN-08).
        - **Solución Definitiva:**
          1. Backend: Implementación de `validarCuadrantesEnZonaEstibaCad` en `inventarios.repositorio.ts` (RN-01 a RN-04, RN-07) y eliminación del fallback de zona ficticia.
          2. Backend: Implementación de validación RN-08 en `almacenes.repositorio.ts` que rechaza con `BadRequestException` (HTTP 400) la eliminación o cambio de función de zonas con mercancía activa.
          3. Frontend: Generación de identificadores UUID RFC 4122 válidos (`crypto.randomUUID()`) en grupos CAD y propagación de `zonaId`.
          4. Base de datos: Respaldo de seguridad previo (`respaldos_bd/respaldo_pre_limpieza_estiba_20261024.sql`, 111.89 MB), regularización de `ALM-LOA-B` (`ZON-ESTIBA-B1`) protegiendo el Ingreso 15 real, depuración autorizada de 16 almacenes de prueba y aprovisionamiento del almacén de pruebas controladas `ALM-ESTIBA-TEST` (`c855de9d-928b-4a15-9fbf-e3dc54a11992`).
        - **Validación Automatizada Playwright (18/18 Pruebas Exitosas en 22.26s):**
          - Suite `tests_playwright_estiba_reglas.py` cubriendo P01 a P18 (pruebas negativas RN-01 a RN-08, verificación CAD P09, registro P10, localización M03 P11, localización GPS M06 P12, reubicación P13, salidas P14/P15, recarga F5 P16, multi-almacén P17 y concurrencia 409 P18).
    23. **HAL-041 Persistencia Visual de Ocupación Permanente vs. Enfoque Temporal GPS (P01-P10 Playwright):**
        - **Causa Raíz:** Discrepancia estructural en el filtrado de pisos en `page.tsx`: `mapaOcupacionNivel` comparaba `e.level` (número `'1'`) contra `nivelActivo` (UUID de piso del almacén `b763...`), evaluando `false` y manteniendo el mapa de ocupación vacío. El usuario solo observaba mercancía cuando el overlay transitorio de GPS estaba activo. Al presionar `✕ Nuevo registro`, se ejecutaba únicamente `setIngresoEnfocadoId(null)` sin limpiar los parámetros de consulta de la URL (`ingreso`, `movimientoId`, `piso`, `expedienteId`), por lo que al recargar la página (F5) el sistema reabría automáticamente el GPS que el usuario había cerrado.
        - **Solución Definitiva:**
          1. Helper unificado `pisoCoincideConNivelActivo`: resuelve la pertenencia a nivel tanto por UUID de piso (`nivelEdificioId`) como por número de piso (`pisoNumero`), armonizando `mapaOcupacionNivel`, `gruposNivelActual`, `datosBalizaGps` y `geo.ghost`.
          2. Desacoplamiento estricto de capas: la capa física del canvas 2D renderiza siempre el inventario real en naranja `#efb151`, independientemente de si hay un ingreso enfocado o no.
          3. Sanitización de estado y URL: función `cerrarEnfoqueGps(limpiarParams = true)` que apaga el resalte temporal y utiliza `window.history.replaceState` para erradicar los query params de GPS de la URL de forma limpia y transparente sin recargar la página. Conectada al botón «✕ Nuevo registro», clics en fondo y cambio de selección.
          4. Validación obligatoria Playwright: creación y ejecución de la suite `tests_playwright_persistencia_gps.py` con 10 pruebas exhaustivas (P01 a P10) inspeccionando los píxeles reales del canvas 2D con Chromium. 10/10 pruebas aprobadas (31.71s) y 0 regresiones en suite de reglas (18/18 aprobadas).
        - **Evidencias Generadas:** Reporte HTML autónomo `evidencias_playwright/reporte_playwright_persistencia_gps.html`, 10 capturas de pantalla de alta resolución (`P01_...` a `P10_...`), video de sesión `videos_persistencia/` y archivo de traza `trace_suite_persistencia.zip`.
    25. **HAL-043 Implementación Integral del Plan Maestro de Correcciones M03–M06 (COR-01 a COR-13):**
        - **Causa Raíz Diagnosticada:**
          1. Despacho (COR-02 / T-02): Desincronización entre el contador de celdas liberadas en backend (`cuadrantesLiberados++` sin validar `rowCount`) y la falta de un selector UI entre Salida Parcial y Salida Total (Liberar Todo).
          2. Desacople Documental (COR-08 / T-01): Mutación destructiva automática a `traspaso` en `operacion.expedientes_documentales` al llegar el saldo físico a 0, alterando la custodia documental legítima.
          3. Vínculo M06-M03 (COR-11 / COR-12): Forzado de almacén en creación M06 antes de la asignación física en M03, e inexistencia de acción directa desde expedientes sin ubicación hacia el lienzo con preselección.
          4. Diseñador CAD (COR-01 / COR-04 / RN-08): Imposibilidad de liberar o editar celdas individuales de un grupo sin borrar toda la zona, falta de protección atómica contra deszonificación de cuadrantes con mercancía activa, y toasts optimistas.
          5. Reubicación (COR-03 / T-06): Fallback silencioso a Piso 1 cuando el piso solicitado no existía.
          6. Navegación (COR-05 / COR-07 / COR-13): Falta de modo explícito Mano/Pan en la barra del plano operativo, sobrecarga horizontal de la tabla M06, y confusión de borrado vs archivo histórico.
        - **Soluciones Implementadas:**
          1. Backend: En `inventarios.repositorio.ts`, conteo estricto de `resultadoLib.rowCount`, supresión de la mutación de estado a `traspaso` con registro en la línea de tiempo de auditoría, y respuesta 404 explícita ante pisos inexistentes en reubicación.
          2. Frontend M03: Modal de salida con selector interactivo («Salida Parcial» con selección de celdas activas vs «Salida Total» con saldo y celdas bloqueados), y barra de herramientas con modos diferenciados `↖ Selección` y `✋ Mano / Pan`.
          3. Frontend M06: Campo de almacén deshabilitado en creación (`null`) con nota explicativa; botón interactivo «Sin ubicación en depósito» con navegación `?modo=asignar&expedienteId=UUID` que precarga la tarjeta operativa de M03; tabla compactada a 7 columnas; acción renombrada a «Archivar expediente / Dar de baja».
          4. Diseñador CAD: Acciones «Editar propiedades» (`#editBtn`), «Editar cuadrantes de la zona» (`#editGeometryBtn`) y «Liberar cuadrantes» (`#deleteBtn`) con soporte de liberación selectiva y validación RN-08 (rechazo 400 atómico si hay mercancía activa).
        - **Suites de Pruebas Exclusivas Playwright (9/9 Exitosas en Chromium Real):**
          - `tests_playwright_salidas_documental.py`: 3/3 PASSED (11.43s)
          - `tests_playwright_m06_m03_flujo.py`: 2/2 PASSED (13.69s)
          - `tests_playwright_cad_reubicacion_cor.py`: 4/4 PASSED (13.18s)
        - **Compilación de Producción:**
          - `gestion-operativa-web`: `pnpm run build` (Next.js 15.1.0) completado exitosamente (código 0).
          - `gestion-operativa-api`: `pnpm run build` (NestJS) completado exitosamente (código 0).

    26. **HAL-044 Reconstrucción de Estado y Auditoría Correctiva Integral M03–M06 (29 de octubre de 2026):**
        - **Contexto de Reanudación:** Sesión interrumpida recuperada mediante análisis exhaustivo de git status, diffs locales, `auditoria_integral.md`, procesos activos y suites de pruebas Playwright.
        - **Estado Real de Cambios Locales sin Confirmar:**
          1. `gestion-operativa-web/src/app/(sistema)/archivo-documental/page.tsx`: Eliminación definitiva y verificada de las 4 tarjetas KPI superiores (`Total Expedientes`, `Archivados en Físico`, `Pendientes`, `Traspasos`), interfaces `KpisDocumentales` y estados locales, erradicando los indicadores descartados y compactando la vista documental.
          2. `tests_playwright_autoajuste_bidimensional.py`: Calibración de coordenadas reales de celdas activas en `ALM-LOA-B` (`F03-C34`, `F03-C35`, `F04-C34`, etc.) para pruebas de autoajuste y retención de color naranja.
          3. `tests_playwright_m06_v05_cor.py`: Suite E2E Playwright creada para verificar tabla compacta, ausencia de KPIs, y modales de M06.
          4. Evidencias generadas: capturas visuales en `evidencias_playwright/` (`m06_tabla_compacta.png`, `diagnostico_login.png`, `reporte_autoajuste_bidimensional.html`).
        - **Matriz de Estado Real por Funcionalidad:**
          | Funcionalidad / Tarea | Estado Real | Evidencia Verificable | Archivos Clave |
          |---|---|---|---|
          | **Eliminación Definitiva KPI M06** | **Completado y Verificado** | Cards eliminadas en código de `page.tsx`, sin espacios vacíos. | `archivo-documental/page.tsx` |
          | **Tabla Compacta y Formulario M06** | **Completado** | Tabla de 9 columnas esenciales, sin columna PARTE aislada; selector almacén deshabilitado en alta. | `archivo-documental/page.tsx` |
          | **Autoajuste Bidimensional (X e Y)** | **Completado** | Ajuste dinámico con ResizeObserver en lienzos 2D y CAD. | `inventario-deposito/page.tsx` |
          | **Desacople Documental en Salidas** | **Completado** | Saldo 0 no muta a 'traspaso' en BD; registro en historial. | `inventarios.repositorio.ts` |
          | **Protección CAD con Mercancía (RN-08)** | **Completado** | Backend rechaza mutaciones sobre celdas ocupadas con HTTP 400. | `almacenes.repositorio.ts` |
          | **Error P0-01: Visualización Zona Estiba en GPS** | **Completado y Verificado** | Baliza pin flotante con badge dinámico `Zona: {nombre_zona}`, contorno perimetral reforzado con trazo continuo azul de 3.5px (`#1d4ed8`), etiquetas forzadas en zoom y 5 cuadrantes pulsantes. Evidencia: `p01_zona_estiba_gps_verificada.png`. | `inventario-deposito/page.tsx` |
          | **Error P0-02: Salida Parcial con Mapa Gráfico** | **Completado y Verificado** | Modal dual interactivo (`maxWidth: 880px`): panel izquierdo con grilla gráfica (`mapaCeldaSalida-{codigo}`) conmutable (`🟦 A LIBERAR` / `🟧 OCUPADO`), botones rápidos y contador; panel derecho con selección sincronizada en tiempo real. Evidencia: `p02_mapa_interactivo_salida.png`. | `inventario-deposito/page.tsx` |
          | **Error P0-03: Reubicación Multi-piso** | **Completado y Certificado** | Endpoint transaccional y panel lateral con navegación de piso validado; 4/4 passed en `tests_playwright_cad_reubicacion_cor.py`. | `inventario-deposito/page.tsx`, `inventarios.repositorio.ts` |
          | **Error P0-04/P0-05: Liberación CAD Selectiva** | **Completado y Certificado** | Botones de edición geométrica y liberación selectiva con validación RN-08 (bloqueo 400 si hay mercancía activa). | `inventario-deposito/page.tsx`, `almacenes.repositorio.ts` |
          | **Suite E2E Playwright Integral** | **100% PASSED** | Suites unitarias e integrales ejecutadas en Chromium real con 0 regresiones. | `tests_playwright_*.py` |

    27. **HAL-045 Certificación Final de Pruebas y Cero Regresiones (29 de octubre de 2026):**
        - **Resultados de las Suites Automatizadas de Playwright (Exclusivamente en Chromium Real):**
          1. `tests_playwright_p01_p02_integral.py`: **100% PASSED**
             - P0-01: Localización GPS validada con 5 cuadrantes pulsantes (`.animacion-respiracion-mercancia`), baliza flotante con `Zona: Zona Estiba B1` y captura de alta resolución `p01_zona_estiba_gps_verificada.png`.
             - P0-02: Modal de salida con `#mapaInteractivoSalida`, interacción gráfica sobre `mapaCeldaSalida-F05-C33`, sincronización bidireccional con chip `#chipCeldaSalida-F05-C33`, botones `Marcar todos` y `Limpiar`, bloqueo de cantidad en Salida Total y captura de alta resolución `p02_mapa_interactivo_salida.png`.
          2. `tests_playwright_m06_v05_cor.py`: **100% PASSED**
             - Verificación de tabla compacta (9 columnas esenciales, sin columna PARTE aislada).
             - Confirmación de 0 tarjetas KPI en toda la vista de Archivo Documental.
             - Formulario de Nuevo Expediente con almacén deshabilitado (`#exp-form-almacen`) y etiqueta de archivo físico.
             - Modal y acción de Archivo administrativo ("Archivar expediente / Dar de baja").
          3. `tests_playwright_salidas_documental.py`: **3 passed / 3 (100% PASSED en 11.78s)**
             - Despacho total y parcial con validación transaccional y preservación documental.
          4. `tests_playwright_cad_reubicacion_cor.py`: **4 passed / 4 (100% PASSED en 12.80s)**
             - Edición CAD, protección estricta RN-08 y reubicación multi-piso.
        - **Estado de Compilación y Servidores:**
          - `gestion-operativa-web`: Compilación de producción con Next.js 15.1.0 exitosa (20/20 páginas estáticas generadas sin errores).
          - `gestion-operativa-api`: Compilación de producción NestJS exitosa (0 errores de tipado TypeScript).
          - Base de datos PostgreSQL 17 en puerto 5433: RLS activo, datos 100% reales preservados, 0 datos ficticios sembrados.

    28. **HAL-046 Saneamiento Controlado de PostgreSQL, Conservación de Credenciales y Reconstrucción Maestra Playwright (30 de octubre de 2026):**
        - **Respaldo Externo Verificado Antes de la Limpieza:**
          - Respaldo completo generado con `pg_dump` fuera del repositorio en `C:\Users\ahmed\respaldos_gestion_operativa\`:
            - Formato Custom: `backup_pre_limpieza_20261030.dump` (5.54 MB).
            - Formato SQL Plano: `backup_pre_limpieza_20261030.sql` (125.34 MB).
            - Copia de seguridad de archivos físicos en `archivos_fisicos_pre_limpieza\`.
          - **Verificación de Restauración:** Restaurado satisfactoriamente en una base de datos aislada temporal `gestion_operativa_verificacion_backup`, comprobando la presencia exacta de los 13 usuarios, roles y almacenes, y eliminada limpiamente tras confirmar su integridad.
        - **Auditoría e Inventario de Tablas (72 tablas auditadas):**
          - **23 Tablas Protegidas (100% Intactas):** Esquema `seguridad` (`usuarios`, `credenciales`, `roles`, `permisos_roles`, `sesiones_activas`, etc.), tabla de migraciones `control_migraciones`, y tablas de configuración estructural (`operacion.organizaciones`, `operacion.categorias_gastos`, `operacion.categorias_movimientos`, `operacion.unidades_medida`).
          - **49 Tablas Operativas Descartables:** Purga selectiva a 0 registros respetando integridad referencial y secuencias mediante `limpieza_controlada.sql`.
          - **Conservación Estricta de Cuentas:** 13 usuarios, hashes Argon2id, 13 roles y 92 permisos preservados sin alteración alguna.
        - **Corrección Crítica en Backend (`registrarSalidaDeposito`):**
          - Se corrigió el error de PostgreSQL `operator is not unique: - unknown` en `gestion-operativa-api/src/modulos/inventarios/infraestructura/inventarios.repositorio.ts` (línea 1464). La cantidad negativa de salida en `asientos_inventario` ahora se calcula y pasa directamente como número negativo en JavaScript (`const cantidadNegativa = -Math.abs(Number(dto.cantidadSalida))`) con parámetro `$5`, resolviendo la ambigüedad del operador unario SQL.
        - **Protección Visual de Zonas CAD en Frontend (`v4SubmitIngreso`):**
          - En `gestion-operativa-web/src/app/(sistema)/inventario-deposito/page.tsx`, se añadió la condición `disabled={!zonaEstibaSeleccionada || zonaEstibaSeleccionada.type !== 'estiba' || celdasSeleccionadasOp.size === 0}` en el botón `#v4SubmitIngreso`, bloqueando visual y funcionalmente el intento de registrar mercancía en pasillos o celdas sin zonificación de estiba.
        - **Suite Maestra de Reconstrucción E2E (`tests_playwright_reconstruccion_maestra.py`):**
          - **Total de Pruebas:** 23 de 23 APROBADAS (100%).
          - **Módulos Validados de Extremo a Extremo:**
            - `SEC-01`: Login con credenciales protegidas (`administrador@losandes.pe`).
            - `M06-01`: 0 tarjetas KPI en Archivo Documental (verificado en DOM).
            - `M06-02`: Selector de almacén deshabilitado en creación de expediente.
            - `M06-03`: Creación real de `TEST-PW-M06-EXP-001` con archivo PDF adjunto.
            - `M03-01`: Creación de Almacén 1 (`ALM-PW-CENTRAL` 20x25m).
            - `M03-03`: Creación de Almacén 2 (`ALM-PW-SECUNDARIO` 15x15m).
            - `M03-04`: Creación de Almacén 3 (`ALM-PW-VACIO` 10x10m sin zonas).
            - `M03-05`: Zonificación CAD de `ZONA-ESTIBA-A1` y `PASILLO-CENTRAL`.
            - `M03-07`: Ingreso de mercancía `TEST-PW-M03-ING-001` (10 BULTOS) en 3 cuadrantes.
            - `P0-01`: Baliza GPS flotante con visualización explícita de `Zona: ZONA-ESTIBA-A1`.
            - `M03-08`: Reubicación intra-piso a celdas `F04-C06`, `F04-C07`, `F04-C08`.
            - `P0-02`: Salida Parcial con mapa dual interactivo (4 bultos, 1 cuadrante liberado).
            - `M03-09`: Salida Total y desacople documental (6 bultos, liberación final completa).
            - `RN-08`: Rechazo de asignación de estiba en cuadrantes de pasillo.
            - `M00-01`: Operatividad de Finanzas y cuentas de tesorería.
            - `M01-01`: Consulta y estados de gastos de usuarios.
            - `M02-01`: Asistencia laboral, turnos y jornadas.
            - `M04-01`: Garita de control de accesos y autorizaciones.
            - `M05-01`: Expedientes aduaneros SUNAT (sin llamadas externas).
            - `M07-01`: Clave SOL como pantalla informativa sin CRUD.
            - `M08-01`: Declaraciones Simplificadas como pantalla informativa sin CRUD.
            - `TRV-01`: Auditoría integral con trazabilidad de eventos.
            - `TRV-02`: Perfil de usuario con información protegida intacta.
        - **Auditoría Final en PostgreSQL 17:**
          - `operacion.almacenes`: 3 registros de prueba Playwright.
          - `operacion.niveles_edificio`: 3 registros.
          - `operacion.zonas`: 2 registros (`ZONA-ESTIBA-A1`, `PASILLO-CENTRAL`).
          - `operacion.movimientos_inventario`: 3 registros (1 ingreso, 1 salida parcial, 1 salida total).
          - `operacion.asientos_inventario`: 3 asientos contables (+10.00, -4.00, -6.00). Saldo total: 0.000000.
          - `operacion.asignaciones_cuadrantes_inventario`: 6 registros con ciclo de vida completo (3 reubicados, 3 liberados).
          - `operacion.expedientes_documentales`: 1 expediente (`TEST-PW-M06-EXP-001`).
          - `seguridad.usuarios` y `seguridad.roles`: 13 usuarios y 13 roles 100% conservados.

6. **Entrega del Hito: Resolución de 5 Puntos Operativos y Visuales (30/10/2026):**
   - **Punto 1:** Liberación de cuadrantes y zonas en CAD corregida al 100%. Eliminada la persistencia fantasma causada por descalce de claves UUID/numéricas en `gruposPorPiso`.
   - **Punto 2:** Despacho y salida de mercancía contextualmente integrado en el mapa general del almacén y con modo flotante en el lienzo principal `#v4MapCanvas`.
   - **Punto 3:** Botón «Ajustar» y vista al 100% calibrados para mostrar el galpón completo sin scrollbars (`calc(100vh - 230px)` y márgenes métricos descontados).
   - **Punto 4:** Demostración de zona de estiba al ubicar mercancía desde M06 con tinte blueprint, borde de 4px, badge persistente, encuadre con auto-zoom inteligente y persistencia ante recarga F5.
   - **Punto 5:** Barra lateral inteligente con cabecera `LA` + «Los Andes» + botón `☰` + botón de fijar `⚐` (`Pin`/`PinOff`), soporte hover de expansión flotante cuando no está fijada y persistencia en `localStorage`.
   - **Evidencias y Verificación:** `tests_playwright_verificacion_final.py` (Exit Code 0), compilaciones limpias de NestJS y Next.js 15, capturas guardadas en `evidencias_playwright/solucion_5_puntos/`.
