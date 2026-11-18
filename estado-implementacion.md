# Estado de Implementación

**Última actualización:** 18 de noviembre de 2026
**Rama activa:** `feature/m03-inteligencia-espacial-asistente-v09` (creada desde `648a6f6`, continuidad sobre V08 / HAL-071)
**Fase actual:** **FASE V09 — INTELIGENCIA ESPACIAL M03, CENTRO ADMINISTRATIVO MULTI-IA Y ASISTENTE LOGÍSTICO «LOS ANDES» (`HAL-072`) COMPLETADA Y VALIDADA (`20/20` Checks V09 + `24/24` Regresión Post-V07 + `14/14` M06 Iconografía + Tarjetas M06 IA + `0` Errores TypeScript/Build API y Web)**

---

## 0. Matriz Consolidada de Estados Verificables (Taxonomía Oficial)

> **Criterio de Clasificación:** `No iniciado` · `En análisis` · `En implementación` · `Implementado sin validar` · `En pruebas` · `Validado` · `Bloqueado` · `Descartado o retirado`. Ninguna funcionalidad se marca como `Validado` sin evidencia real de pruebas Playwright y persistencia en PostgreSQL.

| Módulo / Funcionalidad | Estado Verificable | Evidencia Real Comprobada | Observaciones / Pendientes Reales |
|---|---|---|---|
| **Infraestructura & PostgreSQL 17** | **Validado** | Migraciones `01` a `14` en `manifiesto.json`, RLS activo en las 72 tablas del sistema, separación `conexion_autenticacion` / `conexion_operativa`, respaldos verificados (`2e2b7e0`), resolución de chunk dev 645.js en Next.js 15 mediante purga y reconstrucción limpia (`HAL-071`). | Entorno real Docker Desktop (`5433`), API (`4000`) y Web (`3000`) activos; 14 expedientes residuales de prueba (`TEST-PW-P01-6...`) conservados intactos y pendientes de limpieza selectiva no destructiva. |
| **Autenticación, Sesiones & Seguridad** | **Validado** | Login Argon2id, cookies HttpOnly, bloqueo por fuerza bruta, cifrado autenticado AES-256-GCM para credenciales externas de IA (`HAL-061`), sanitización de credenciales con fallo rápido obligatorio en scripts Python (`SGO_ADMIN_PASSWORD`, `HAL-050`), erradicación definitiva de fallback `git show` en suites Playwright (`HAL-060`). | Requiere rotación de contraseña de `administrador@losandes.pe` en entornos operativos por exposición histórica en commits previos. |
| **Auditoría Transversal & Notificaciones Outbox** | **Validado** | Triggers JSONB con redacción `[REDACTADO]` en 70 tablas auditables (incluyendo `informacion_general_ingresos`, `procesamientos_pdf_ingresos` y `configuraciones_ia_organizacion` en Migración 14), Outbox worker cada 5s, validado en `tests_playwright_m03_m06_unificado_pdf_ia.py` (`GRP-G02`). | Sin pendientes críticos. |
| **Shell Web & Barra Lateral Inteligente (`layout.tsx`)** | **Validado** | Logo `LA`, botón `☰` (`#btnAlternarSidebar`), chincheta `⚐` (`#btnFijarSidebar`), auto-colapso al desfijar (`HAL-054`), expansión flotante por hover, persistencia en `localStorage` tras F5 y cajón móvil (`< 768px`). | Validado en `tests_playwright_verificacion_final.py` (`SB-01` a `SB-04`, `P64`, `P65`). |
| **M00 — Ingresos y Egresos (Finanzas)** | **Validado** | Cuentas, movimientos, facturación, anulación y transferencias con bloqueo determinista `FOR UPDATE` (`HAL-032`). | Validado en `tests_playwright_reconstruccion_maestra.py` (`M00-01`) y `test-e2e-m00.py` (9/9). |
| **M01 — Gastos de Usuarios** | **Validado** | Borrador, envío, aprobación independiente (anti auto-aprobación), rechazo con motivo y contabilización en M00. | Validado en `tests_playwright_reconstruccion_maestra.py` (`M01-01`) y `test-e2e-m01.py` (12/12). |
| **M02 — Asistencia Laboral (Web)** | **Validado** | Horarios, asignaciones, excepciones, marcación manual web, prevención de doble jornada abierta y correcciones auditadas. | Validado en `tests_playwright_reconstruccion_maestra.py` (`M02-01`). Marcación biométrica móvil pertenece a fase futura `gestion-operativa-movil`. |
| **M03 — Gestión Multi-Almacén, Pisos y Autoajuste** | **Validado** | Selector global sin rebote (`HAL-031`), 4 almacenes reales (`ALM-LOA-A`, `ALM-LOA-B`, `ALM-LOA-C` con 2 pisos, `ALM-LOA-D`, `HAL-056`), exclusión verificada de `SC` y `OF`, capa fantasma `n-1` y autoajuste bidimensional sin scrollbars (`72ab3fa`). | Validado en `tests_playwright_cuatro_almacenes_m03_m06.py` (35/35) y `tests_playwright_verificacion_final.py` (31/31). |
| **M03 — Diseñador CAD & Reglas de Estiba (RN-01..RN-10)** | **Validado** | Selección Rectángulo/Pincel/Pan, cotas geométricas exactas (`12,75 m`) vs cuadrantes completos (`0,50 × 0,50 m`), segundo piso parcial `C-2A` (`184,875 m²`) y `C-2B` (`159,375 m²`) en Almacén C (`C-P01`..`C-P12`), validación `estiba` (`HAL-053`) y protección `RN-08`. | Validado en `tests_playwright_cuatro_almacenes_m03_m06.py` (`35/35`), `tests_playwright_estiba_reglas.py` (`18/18`) y `tests_playwright_verificacion_final.py` (`31/31`). |
| **M03 — Complejo Único CAD 59 × 71 m (ALM-LOA-COMPLEJO)** | **Validado** | Almacén general unificado (`59 × 71 m = 4.189 m²`, 118 × 142 celdas), 2 pisos, 21 zonas activas (Galpón C, Galpón B, Almacén D, Almacén A, Sector Central SC, Oficinas OF, 4 puertas de 5m, carriles de camión y plataformas superiores C-2A y C-2B), 0 almacenes subsidiarios, persistencia F5 y cumplimiento estricto RN-01. | Validado en `tests_playwright_cad_complejo_unico_los_andes.py` (33/33, 100% UI, exit code 0) con capturas de evidencia de Piso 1 y Piso 2. |
| **M03 — Rediseño Ergonómico CAD, Navegación Inteligente y Modo Enfoque (HAL-065)** | **Validado** | Zoom centrado en cursor del ratón (wheel), paneo con herramienta Mano / barra espaciadora / botón central, enfoque animado suave (enfocarZona) con escala óptima y conmutación de piso, paneles laterales retráctiles, Modo Enfoque (100% visor), minimapa vectorial interactivo con ventana de cámara, algoritmo anticolisión de etiquetas en baricentro geométrico con LOD adaptativo y auditoría SC. | Validado al 100% en `tests_playwright_cad_navegacion_ux_v01.py` (65/65 aprobados, exit code 0) con 4 capturas en `evidencias_playwright_cad_ux/`. |
| **M03 — Paridad `1. Plano & Cuadrantes` ↔ CAD, Pisos sin Duplicación y Estiba Superior SC (HAL-067)** | **Validado** | Paridad completa en `#v4MapCanvas` (autoajuste `1920/1366/1024/390`, `wheel` centrado en cursor con `ResizeObserver` en `[tabActiva, cargando, almacenActivoId]`, `Space`/botón central/Mano sin selecciones accidentales, `#v4SelectEnfocarZona`, `#v4VistaGeneral`, `#v4Minimap`, panel colapsable y `#btnModoEnfoqueOp`), puente `window.__m03` sincronizado, `0` duplicaciones en 10 ciclos `P1 ↔ P2` (`20` P1 / `2` P2), preservación de coordenadas continuas (`X=17.25, Y=35.0, 24.5×2.2 m = 53.9 m²`, `196` celdas) al editar CAD, desbloqueo de `?modo=asignar` tras registro y recuperación operativa real de `Franja Superior de Estiba SC` en `ALM-LOA-COMPLEJO`. | Validado al 100% en `tests_playwright_m03_paridad_integral.py` (**67/67 checks APROBADOS**, `A01–E12`, `0` errores consola), capturas `01`–`10` verificadas y `0` celdas activas PW residuales en PostgreSQL. |
| **M03 — Sincronización de Alias en Liberación CAD (`72ab3fa`)** | **Validado** | `sincronizarGruposPorPiso` en `page.tsx`, limpieza de zonas huérfanas en `almacenes.repositorio.ts` y selección/liberación con ratón real sin `window.__m03`. | Validado en `tests_playwright_verificacion_final.py` (`CAD-01`..`CAD-05`, `07_cad_zona_creada.png`, `08_cad_zona_liberada.png`, persistencia tras F5). |
| **M03 — Ocupación Permanente vs. Localización GPS (P0-01)** | **Validado** | Capa física ámbar `#efb151` desacoplada del pulso azul GPS, contorno de zona 4px `#1d4ed8`, badge de zona, auto-zoom y persistencia tras F5. | Validado en `tests_playwright_verificacion_final.py` (`GPS-01`..`GPS-03`, `10_gps_auto_zoom_enfocado.png`, `11_gps_persistencia_f5.png`) y `tests_playwright_persistencia_gps.py`. |
| **M03 — Salidas Parciales/Totales & Mapa Dual (P0-02 / COR-02)** | **Validado** | Modal dual `#mapaInteractivoSalida`, 3 vistas (`Contexto del Almacén`, `Sólo Lote`, `Plano Completo` con `pointer-events` desbloqueados `HAL-055`), validación negativa (`SAL-04`), salida parcial/total y desacople documental (`COR-08`). | Validado en `tests_playwright_verificacion_final.py` (`SAL-01`..`SAL-06`, `12_modal_salida_contexto_almacen.png`, `13_salida_lienzo_principal.png`). |
| **M03 — Reubicación Gráfica Multi-Piso (P0-03 / COR-03)** | **Validado** | Modo reubicación interactivo no oclusivo, traslado entre `C-2A` y `C-2B` y entre Piso 1 y Piso 2 de Almacén C (`C-P08`, `C-P09`), validación de piso existente y zona de estiba destino. | Validado en `tests_playwright_cuatro_almacenes_m03_m06.py` (`C-P08`, `C-P09`) y `tests_playwright_cad_reubicacion_cor.py`. |
| **M04 — Control de Acceso y Garita** | **Validado** | Padrón de personas y vehículos, pases de seguridad, bitácora de garita en vivo y trigger `validar_autorizacion_visita`. | Validado en `tests_playwright_reconstruccion_maestra.py` (`M04-01`) y `test-e2e-m04.py` (13/13). |
| **M05 — Expedientes SUNAT / DAM** | **Validado** | Expedientes aduaneros internos, actuaciones inmutables, bloqueos vinculados y monitor de plazos legales (sin conexión externa SUNAT). | Validado en `tests_playwright_reconstruccion_maestra.py` (`M05-01`) y `test-e2e-m05.py` (9/9). |
| **M06 — Archivo Documental, Versiones PDF e Integración Bidireccional M03 ↔ M06** | **Validado** | Tabla compacta, almacén inicial vacío/deshabilitado (`COR-11`), vínculo `?modo=asignar` (`COR-12`), apertura automática de ficha completa `#modalDetalleExpediente` desde M03 (`📄 Ver en Archivo Documental (M06)`, `HAL-057`, idéntica al botón del ojo), versiones PDF inmutables (`VisorPdfModal`) y baja lógica protegida (`COR-13`). | Validado en `tests_playwright_cuatro_almacenes_m03_m06.py` (`M03-M06-POS`, `M03-M06-F5`, `M03-M06-CLOSE`, `M03-M06-NEG-01`, `M03-M06-NEG-02`) y `tests_playwright_verificacion_final.py`; 14 expedientes residuales en estado pendiente sin cuadrantes programados para purga selectiva. |
| **M06 ↔ M03 — Asignación Espacial en Depósito y Selección de Cuadrantes (P0-01, HAL-059, HAL-060)** | **Validado** | Formulario real de M06 (`#modalFormularioExpediente`) llenado al 100% por UI con Playwright sin `page.evaluate(fetch)`, navegación asistida `modo=asignar`, detección dinámica de cuadrantes libres de estiba en `#v4MapCanvas` con ratón real, persistencia en PostgreSQL (`operacion.asignaciones_cuadrantes_inventario` y `operacion.movimientos_inventario`), actualización de ubicación física en M06 y activación de baliza GPS. | Validado en `tests_playwright_m06_m03_asignacion_p01.py` (11/11 aprobados al 100% UI) y suites Playwright consolidadas (89/89 escenarios). |
| **M03 ↔ M06 — Fuente Única de Información General de Ingresos y Sincronización Bidireccional (`HAL-061`)** | **Validado** | Tabla canónica `operacion.informacion_general_ingresos` (Migración 14) vinculada a `expedientes_documentales` y `movimientos_inventario`. Modalidad A (registro manual completo sin requerir PDF ni IA) y sincronización inmediata entre M06 y M03 (cliente, RUC `20609459710`, manifiesto, transporte `CARRETERA C/P GIB2025061`, placas `BDJD99, BPDB47` y totales FOB/CIF). | Validado en `tests_playwright_m03_m06_unificado_pdf_ia.py` (`GRP-A01`, `GRP-A02`, `GRP-D01`, `GRP-D02`, `GRP-D03`, `GRP-D04`). |
| **M06 — Extracción Automática Estructurada desde Declaración PDF y Resolución de Conflictos (`HAL-061`)** | **Validado** | `ExtractorPdfDeclaracionService` con `pymupdf` (`sort=True`), validación `%PDF-` y SHA-256, extracción exclusiva de bloques I a V del PDF `000748_25_26.pdf` (15 páginas, consolidando placas `BDJD99` y `BPDB47`, preservando `fechaIngresoDeposito` y `depositoFrancoDireccion` vacíos, y excluyendo los 115 ítems de la sección VI), panel de revisión borrador, resolución de conflictos sin sobrescritura silenciosa y conservación del PDF original adjunto. | Validado en `tests_playwright_m03_m06_unificado_pdf_ia.py` (`GRP-B01` a `GRP-B05`). |
| **Configuración → Integraciones IA Multiproveedor Cifradas AES-256-GCM (`HAL-061`)** | **Validado** | Pantalla `/configuracion/integraciones-ia` con soporte para **Google Gemini**, **OpenAI** y **Anthropic**, cifrado autenticado AES-256-GCM (`SGO_IA_MASTER_KEY`), máscara segura (`SIM…••••••••6666`), descubrimiento dinámico de modelos compatibles, manejo controlado de errores `401` y `429`, consentimiento explícito de privacidad antes de enviar cabeceras a IA y 0 secretos en `localStorage`/DOM/auditoría. | Validado en `tests_playwright_m03_m06_unificado_pdf_ia.py` (`GRP-C01` a `GRP-C06`, `GRP-G01`, `GRP-G02`). |
| **M06 — Indicadores KPI Superiores (`Total`, `Archivados`, `Pendientes`, `Traspasos`)** | **Descartado o retirado** | Eliminados definitivamente de `archivo-documental/page.tsx` (`2af7124` / `HAL-043`). Verificado `count() == 0` en DOM (`M06-01`). | **PROHIBIDO RESTAURAR** por decisión funcional expresa. |
| **M07 (Clave SOL) y M08 (Simplificadas)** | **Validado** (Solo informativo) | Pantallas informativas estáticas `/pendientes/clave-sol` y `/pendientes/simplificadas` sin CRUD ni tablas. | Mantener sin CRUD salvo instrucción expresa. |
| **Matriz Responsive Multi-Resolución (`P59`–`P65`) y Evolución UX V06** | **Validado** | Validados sin desbordamiento horizontal (`scrollWidth == innerWidth`): `P59` (`1920x1080`), `P60` (`1366x768`), `P61` (`1280x720`), `P62` (`1024x768`), `P63` (`768x1024`), `P64` (`390x844`) y `P65` (`360x800`) con apertura/cierre real de menú móvil (`HAL-054`), consolidados bajo V07. | Capturas `P59`–`P65` y matriz V07 (`1920` a `390`) verificadas con `0` overflow. |
| **Design System Corporativo V07, Skills Profesionales y Transformación Integral UI/UX (`HAL-068`)** | **Validado** | Instalación auditada de `ui-ux-pro-max` (`2.15.0`), `impeccable` (`4.9.1`, `0` hooks/telemetría) y `design-taste-frontend` (`2.5.1`) en `.agents/skills/`; especificación en `PRODUCT.md` y `DESIGN.md`; tokens corporativos `--ds-navy-*` / `--ds-petroleo-*` / `--ds-dorado-*` en `globals.css` y `tailwind.config.js`; componentes `CabeceraPagina`, `EstadoVacio`, `EstadoCargaSkeleton`, `EstadoErrorBloque`, `InsigniaEstadoSemantico` y `VisorPdfModal`; modernización completa de Shell, Login, Inicio, M00–M08 y transversales sin regresión funcional ni `0` datos ficticios; `impeccable detect` (`0` hallazgos) y `tsc --noEmit` (`exit 0`). | Validado al 100% en `tests_playwright_ui_ux_v07.py` (**35/35 APROBADOS**, `btn=8.86:1`, `h1=16.61:1`, `scrollDiff=0px` M03/M06 a `1440px`, 7 resoluciones `ov=0`, `0` errores JS/5xx), `tests_playwright_m03_paridad_integral.py` (**67/67**) y `tests_playwright_m06_iconografia_filtros.py` (**14/14**). |
| **Corrección Integral Post UI/UX V07 M03–M06 (`HAL-069`: Zoom/GPS Unificado, Contornos SC, Minimapa Fijo, Enfoque Exacto, Iconos de Acción, Alta Ingreso M06, Bloqueo Post-Salida Completa y Toasts Portal)** | **Validado** | Renderizado GPS unificado en `#v4MapCanvas` (`useLayoutEffect`, `0` overlays DOM, cancelación `animacionCamaraRef`), `Step 4b` SC acotado a celdas reales sin desborde (`Estiba Sup. SC` 196 / `Maniobra SC` 490), `#cadViewportWrap` con `#cadMinimap` fijo y sincronización `getBoundingClientRect()`, enfoque exacto `enfocarIngresoGps` con modo histórico solo lectura, 5 iconos Lucide con tooltips + `#modalHistorialIngresoM03`, restricción estricta a `ingreso` en alta M06 (UI + API), bloqueos backend (`pg_advisory_xact_lock`, HTTP 400 post-`Salida Completa`) y frontend (`disabled`, `?modo=historico`), control de secuencia anti-race `fetchExpedientesSeqRef` en M06 y portales `#toasts` / `#toastsM06` (`z-index: 9999`, `0` `window.alert()`, `sgo_pending_toast`). | Validado tras última edición: `tsc --noEmit` API/Web (`exit 0`), `impeccable detect` (`exit 0`, 34 archivos), `tests_playwright_correcciones_post_v07.py` (**24/24 APROBADOS**, `TEST-PW-P01-61641` y `ALM-LOA-COMPLEJO` preservados intactos, 0 consola/5xx/dialog), `tests_playwright_m03_paridad_integral.py` (**67/67**), `tests_playwright_ui_ux_v07.py` (**35/35**) y `tests_playwright_m06_iconografia_filtros.py` (**14/14**). |
| **M03 — Inteligencia Espacial, Métricas CAD vs 0,25 m², Buscador de Espacios Continuos y Medición CAD (`HAL-072` V09)** | **Validado** | `InteligenciaEspacialService` (16 métricas, DP 2D rectángulo continuo máximo, BFS fragmentación, caché con invalidación en ingresos/reubicaciones/salidas/bloqueos), endpoints `/almacenes/metricas-resumen`, `/:id/metricas-espaciales`, `/:id/buscar-espacios-disponibles`, UI compacta `#v9SpatialMetricsBar` (`#v4MapCanvas` en `y=402.4px`), 3 modos de mapa, 3 pestañas laterales (`Registro`, `Capacidad`, `Espacios`) y herramienta CAD `#modeMeasure` en solo lectura. | Validado en `tests_playwright_v09_inteligencia_espacial_multi_ia.py` (`V09-A01..A05`, `V09-B01..B02`, SC `53.9 m²` vs `49 m² / 196` celdas) y `tests_playwright_correcciones_post_v07.py` (**24/24**). |
| **Transversal — Centro Administrativo Multi-IA, Criptografía AES-256-GCM y Orquestador `1..N` (`HAL-072` V09)** | **Validado** | `CifradoCredencialesUtil` endurecido sin clave hardcoded ni fallback `JWT_SECRET` (`secretos/llave-maestra-ia.txt` + soporte rotación `SGO_IA_PREVIOUS_MASTER_KEY`), RBAC estricto exclusivo de Administración (bloqueo `alerta-solo-admin-ia` y HTTP `403` para Operadores y `Gerencia`), detección en 4 pasos, múltiples API keys por proveedor, `OrquestadorProveedoresIaService` con mutex, failover diferenciado `429/402/401/404/5xx`, enfriamiento con recuperación de Prioridad `#1`, tablero de 16 métricas locales, aviso de saldo externo no disponible, Outbox y compatibilidad intacta M06 PDF/IA. | Validado en `tests_playwright_v09_inteligencia_espacial_multi_ia.py` (`V09-C01..C04`, `V09-D01..D03`) y verificación de tarjetas rápidas M06 (`SIM-INVALID`, `SIM-QUOTA`, `SIM-VALID`). Propuesta DDL en `propuestas_migracion/20261118_16_propuesta_multi_ia_espacial_v09.sql` pendiente de aplicación si el usuario autoriza. |
| **Transversal — Asistente Logístico Conversacional «Los Andes» (`HAL-072` V09)** | **Validado** | `AsistenteLogisticoModule` con 11 herramientas solo lectura (RBAC M03/M06 + RLS), guardrails anti-mutación y anti-prompt-injection, diferenciación explícita entre ubicación activa actual (`saldo > 0`) e historial (`salida_completa` / celdas liberadas), Modo A determinístico local y Modo B asistido con degradación transparente, más `AsistenteLogisticoDrawer` portalizado en `layout.tsx` con puente `sgo-m03-contexto`, acciones hacia M03/M06 y apertura directa de `VisorPdfModal`. | Validado en `tests_playwright_v09_inteligencia_espacial_multi_ia.py` (`V09-E01`, ciclo completo de 14 pasos `V09-G00..G04` con `+0.50 m²` -> liberación `0`). |
| **Aplicación Móvil (`gestion-operativa-movil`)** | **No iniciado** | Carpeta `gestion-operativa-movil` aún no creada en el workspace (`Test-Path False`). | Reservado para siguiente fase tras cierre completo de web/API. |

---

## 1. Módulos e Incrementos (Historial de Construcción)

| Módulo / Incremento | Estado | Componentes Implementados | Pruebas Ejecutadas | Rama Git |
|---|---|---|---|---|
| **LAY 01 - Infraestructura y BD** | **Completado** | PostgreSQL 17 Docker Compose (puerto 5433), 10 migraciones aplicadas, manifiesto actualizado, roles técnicos `conexion_autenticacion` y `conexion_operativa` configurados con RLS. | Healthcheck PostgreSQL OK, verificación transaccional de 10 migraciones OK. | `feature/lay01-fundacion-shell` |
| **LAY 01 - Autenticación y Sesiones** | **Completado** | Backend NestJS con Argon2id, tokens de sesión SHA-256 revocables, detección y bloqueo por fuerza bruta, endpoints `/autenticacion/*`, interceptor de organización y usuario, middleware en Next.js. | Test E2E login inválido (401), login exitoso (200), verificación de sesión `/sesion`, inicialización de administrador real. | `feature/lay01-fundacion-shell` |
| **LAY 01 - Auditoría Transversal** | **Completado** | Triggers PL/pgSQL en todas las tablas operativas y de seguridad, diffs JSONB estructurados, sanitización estricta de contraseñas/hashes/tokens, paginación, filtros avanzados y exportación CSV. | Test E2E de auditoría integral: eventos registrados con deltas pre/post y actores. | `feature/lay01-fundacion-shell` |
| **LAY 01 - Centro de Notificaciones** | **Completado** | Patrón Outbox transaccional (`eventos_pendientes_notificacion`), worker de despacho asíncrono cada 5s, destinatarios individuales con estado leído/archivado, drawer interactivo en frontend y panel dedicado `/notificaciones`. | Test E2E outbox: emisión automática ante eventos de depósito, despacho a roles autorizados, consulta y filtrado OK. | `feature/lay01-fundacion-shell` |
| **LAY 01 - Shell Web e Inicio** | **Completado** | Next.js 15 App Router + React 19 + TailwindCSS, tema oscuro/claro con persistencia, sidebar colapsable, drawer de notificaciones, panel de inicio con 9 métricas reales (M00-M08), vistas informativas para M07 y M08. | Build de Next.js limpio (20 rutas estáticas), navegación probada en servidor de producción. | `feature/lay01-fundacion-shell` |
| **LAY 02–06 (M03 Depósito - Plano)** | **Completado** | Editor interactivo 2D/3D con proyección isométrica en SVG, validación geométrica (Gauss Shoelace, Ray-Casting, detección de colisiones AABB/SAT), asistente de generación de matrices de ubicaciones, control de revisiones y publicación inmutable. | Test E2E `test-e2e-lay02.py` (12/12 pasos aprobados): creación de niveles, zonas, estanterías, matrices, sincronización de polígonos, validación espacial y publicación. | `feature/lay02-06-deposito-plano` |
| **LAY 07–08 (M03 Depósito - Stock)** | **Completado** | Maestros de catálogo (categorías, unidades de medida con decimales controlados, propietarios, productos con flag de lote/serie, partidas), función SQL transaccional `operacion.registrar_movimiento_inventario` con asientos de doble partida e idempotencia estricta, bloqueos/cuarentena con `operacion.registrar_bloqueo_inventario` y liberación auditada, vistas de disponibilidad en vivo multialmacén (`operacion.disponibilidad_inventario`). UI integral con pestañas, modales de operación y visor de asientos. | Test E2E `test-e2e-lay07.py` (16/16 pruebas aprobadas): ciclo completo de alta de maestros, ingreso de mercadería, validación de idempotencia, traslados internos, retención en cuarentena, protección contra sobregiro de stock bloqueado, liberación y despacho final. | `feature/lay07-08-deposito-inventario` |
| **M00 Finanzas** | **Completado** | Gestión integral de Cuentas Bancarias y Cajas Chicas (`cuentas_financieras`), Categorías de Ingreso y Egreso, Flujo de Caja y Libro Diario (`movimientos_financieros`), Facturación con RUC/Comprobantes, Anulación transaccional con reversión de saldos, Transferencias entre cuentas con doble asiento correlacionado, Resumen y Balances en PEN y USD. UI interactiva en `/ingresos-egresos` con 5 pestañas operativas y modales. | Test E2E `test-e2e-m00.py` (9/9 pruebas aprobadas): creación de cuentas, categorías, ingresos facturados, cálculo dinámico de saldos, egresos, reversión por anulación, transferencias atómicas y consolidación de balances. | `feature/m00-finanzas` |
| **M01 Gastos de Personal** | **Completado** | Categorías de gastos (`categorias_gastos`), registro de rendiciones en borrador (`gastos_usuarios`), flujo de aprobación multinivel con validación obligatoria de aprobación independiente (rechazo de auto-aprobación HTTP 400), registro inmutable de decisiones con motivo (`decisiones_gastos`), contabilización y desembolso automático enlazado a `movimientos_financieros` de M00, emisión de eventos Outbox. UI interactiva en `/gastos-usuarios` con bandeja de aprobación y modales. | Test E2E `test-e2e-m01.py` (12/12 pruebas aprobadas): ciclo completo con usuario colaborador, borrador, edición, envío a revisión, intento de auto-aprobación bloqueado, aprobación por jefe, flujo de rechazo con motivo, contabilización contra caja chica y validación de trazabilidad. | `feature/m01-gastos` |
| **M02 Asistencia Laboral** | **Completado** | Horarios laborales (`horarios_asistencia`), asignaciones por usuario, excepciones/feriados (`excepciones_asistencia`), marcaciones manuales auditadas (`jornadas_asistencia`) con prevención estricta de doble jornada abierta, correcciones auditadas con motivo (`correcciones_asistencia`), cálculo de tardanzas y resumen diario. UI en `/asistencia`. | Test E2E `test-e2e-m02.py` (10/10 pruebas aprobadas): creación de turnos, asignación, marcación de entrada, bloqueo de duplicados, marcación de salida, corrección auditada y métricas. | `feature/m02-asistencia` |
| **M04 Control de Acceso** | **Completado** | Padrón de Personas de Acceso (`personas_acceso`), Padrón de Vehículos (`vehiculos`), Autorizaciones y Pases de Seguridad (`autorizaciones_acceso`), Bitácora de Garita en Vivo (`visitas_deposito`), trigger de validación de vigencia e inmutabilidad (`validar_autorizacion_visita`), prevención de doble ingreso abierto, revocación. UI en `/acceso-deposito`. | Test E2E `test-e2e-m04.py` (13/13 pruebas aprobadas): registro de personas y transporte, emisión de pases, validación de fechas, ingreso a garita, prevención de duplicidad abierta, registro de salida, revocación y validación de trigger. | `feature/m04-acceso` |
| **M05 Expedientes SUNAT** | **Completado** | Expedientes Aduaneros / DAM (`expedientes_aduaneros`), Actuaciones Oficiales Inmutables (`actuaciones_expedientes`), Vinculación de Inmovilizaciones y Bloqueos (`bloqueos_expedientes`), Documentos Adjuntos (`documentos_expedientes`), Plazos Legales con Monitor de Alertas (`plazos_expedientes`). UI en `/expedientes-sunat`. | Test E2E `test-e2e-m05.py` (9/9 pruebas aprobadas): apertura de expediente, actuación automática, plazos legales, actuaciones aduaneras, cambios de estado, cumplimiento de plazo, consulta con relaciones completas. | `feature/m05-expedientes` |
| **M06 Archivo Documental** | **Completado** | Ubicaciones Físicas / Estantes y Cajas (`ubicaciones_archivo`), Catálogo de Expedientes Físicos (`registros_archivo`), Préstamos con Fechas Límite y Bloqueo de Disponibilidad (`prestamos_archivo`), Devoluciones Conformes, Traslados Físicos de Custodia, Movimientos Inmutables (`movimientos_archivo`). UI en `/archivo-documental`. | Test E2E `test-e2e-m06.py` (10/10 pruebas aprobadas): creación de estantes, catalogación, movimiento de entrada, préstamo, prevención de doble préstamo activo, devolución conforme, traslado físico, trazabilidad completa. | `feature/m06-archivo` |
| **M07 Clave SOL** | **Completado (Solo informativo)** | Pantalla informativa "Pendiente de implementación" sin CRUD ni almacenamiento de credenciales. | Verificada en frontend (`/pendientes/clave-sol`). | `feature/lay01-fundacion-shell` |
| **M08 Simplificadas** | **Completado (Solo informativo)** | Pantalla informativa "Pendiente de implementación" sin CRUD ni tablas ficticias. | Verificada en frontend (`/pendientes/simplificadas`). | `feature/lay01-fundacion-shell` |

## 2. Resumen Consolidado de Pruebas Automatizadas Verificadas
- **Suite E2E LAY 01** (`test-e2e-lay01.py`): 8/8 aserciones exitosas.
- **Suite E2E LAY 02–06** (`test-e2e-lay02.py`): 12/12 aserciones exitosas.
- **Suite E2E LAY 07–08** (`test-e2e-lay07.py`): 16/16 aserciones exitosas.
- **Suite E2E M00 Finanzas** (`test-e2e-m00.py`): 9/9 aserciones exitosas.
- **Suite E2E M01 Gastos** (`test-e2e-m01.py`): 12/12 aserciones exitosas.
- **Suite E2E M02 Asistencia** (`test-e2e-m02.py`): 10/10 aserciones exitosas.
- **Suite E2E M04 Control Acceso** (`test-e2e-m04.py`): 13/13 aserciones exitosas.
- **Suite E2E M05 Expedientes SUNAT** (`test-e2e-m05.py`): 9/9 aserciones exitosas.
- **Suite E2E M06 Archivo Documental** (`test-e2e-m06.py`): 10/10 aserciones exitosas.
| **M03 Rediseño y Plano Principal** | **Completado** | Visualización interactiva de planos como vista central y principal de `/inventario-deposito`. Selector de almacén dinámico con carga en vivo, controles de zoom (+/-), inspección de mercadería por celda al hacer clic, panel lateral de asignación con selección y pintado de celdas por color aleatorio/distintivo, validación estricta de no sobreposición en celdas ocupadas, y reporte de llenado por almacén con porcentaje estimado y barra de progreso. | Compilación limpia de Next.js (20 rutas estáticas OK), build NestJS OK, verificación de API con 27 almacenes bajo RLS. | `feature/lay02-06-deposito-plano` |
| **M03 Saneamiento de Base de Datos** | **Completado** | Eliminación de datos duplicados y sobrecargados en PostgreSQL. Se preservaron los módulos no relacionados (M00, M01, M02, M04, M05, M06) y se generó un conjunto de datos mínimo y verídico: 1 almacén central (Lurín), 1 nivel de edificio, 1 zona, 12 celdas operativas (cuadrícula 3x4), 3 productos con unidades distintas (UND, KG, LTR), 3 partidas, 3 movimientos de ingreso con DUAs reales y 1 bloqueo cautelar SUNAT activo. | Script transaccional `reset-m03-minimo.sql` ejecutado y verificado en Docker con 100% de integridad referencial. | `feature/lay07-08-deposito-inventario` |
| **M03 CAD Libre & Cuadrículas Adaptables GridAndes** | **Completado** | Implementación simplificada en 3 apartados: (1) Diseñador CAD con cotas libres editables y generación de zonas, (2) Mapa de cuadrículas adaptables que auto-acomodan el espacio con drag-to-paint (arrastre continuo), estados rápido Libre/Parcial/Lleno/Vacío, paleta de colores y validación de no sobreposición, (3) Visor de ingresos agrupado por N° de Ingreso con resaltado espacial interactivo en el plano. | Build de Next.js limpio (20/20 rutas estáticas OK), respuesta HTTP 200 en `/inventario-deposito`. | `feature/lay02-06-deposito-plano` |
| **M03 + M06 Integración Transversal y Control Documental** | **Completado** | (1) M03: Separación estricta de Manifiesto y N° Ingreso. Diseñador CAD con edición paramétrica en metros de almacén, zonas libres, pasillos, puertas y **zonas restringidas/bloqueadas (que no cargan mercancía)**. Mapa con **Drill-Down** (ampliación de zona al hacer clic para estiba detallada con drag-to-paint y reflejo general en vista 2D). Selector con ListBox + SearchBox conectado a Archivo Documental y modal de ficha documental. Redirección por query param `?ingreso=...`. (2) M06: Control documental de ingresos/salidas (migración 11, RLS y auditoría), 4 KPIs calculados sobre filtros, partes "01/03", carga de PDFs con captura o edición de nombre, modal de detalle, soft-delete y exportación CSV con UTF-8. | Migración 11 aplicada en PostgreSQL (Docker 5433), 8 endpoints mapeados en NestJS API (4000), Next.js compilado al 100% (20/20 rutas estáticas OK). | `feature/m06-archivo` |
- **Suite E2E Integración Depósito & Documental** (`test-e2e-deposito-documental.py`): 8/8 aserciones exitosas.
- **Suite E2E Ciclo de Vida Integral M03** (`test-e2e-m03-flujo-integral.py`): 13/13 aserciones exitosas (Alta de almacén con altura de piso, zonificación CAD, ingreso de mercancía, bloqueo de solapamiento 409, reubicación atómica con liberación de cuadrante origen, salida parcial, salida total con liberación completa, y reocupación de cuadrante liberado).
| **M06 Corrección Carga de Adjuntos PDF & Ergonometría CAD M03** | **Completado** | (1) M06: Soporte completo para almacenamiento de expedientes documentales con archivos PDF digitales de hasta 50 MB en base64 en `gestion-operativa-api` (`main.ts` y `filtro-excepciones.ts` con manejo 413). Eliminado el error 500 por límite por defecto de Express (100 KB). (2) M03: Panel lateral de cotas/medidas configurado en posición `sticky` independiente del scroll del mapa, sincronización síncrona de celdas en cuadrantes al modificar filas/columnas, persistencia local ante recargas y mini-modal toast de confirmación flotante con badges permanentes de estado. | Compilación limpia de TypeScript en API y Web (`tsc --noEmit` exit 0), pruebas de carga de PDFs de 300 KB y 5 MB aprobadas (HTTP 201). | `feature/m06-archivo` |
| **TOTAL SUITE INTEGRAL:** **120 / 120 PRUEBAS APROBADAS (100%)**

### Actualización: Integración Ergonómica M03/M06 y Protección de Integridad CAD
1. **Desasignación de Almacén en Expediente:** Soportado en DTO (`almacenId: string | null`), repositorio SQL (`UPDATE` con `almacenIdFinal`) y formulario web para permitir desvincular a `-- Ninguno / General --`.
2. **Zoom Adaptativo y Centrado al Ubicar Mercancía:** Eliminado zoom rígido de 220%. Ahora calcula dinámicamente el bounding box de los cuadrantes ocupados por la mercancía o zona con encuadre óptimo (1.15x - 1.45x), mostrando todo su espacio con holgura y sin cortes.
3. **Bloqueo Estricto de Zonas con Mercancía en CAD:** Detección automática en `almacenActivo.celdas`. Si la zona tiene mercancía activa, se bloquea el arrastre en el lienzo (cursor no permitido + badge), se deshabilitan inputs de ancho, largo, X, Y, filas, columnas y botón de eliminación con banner de seguridad.
4. **Acceso Inmediato a Ficha Documental desde N° de Ingreso:** Botón de consulta rápida en la notificación de localización, en el formulario de celdas y en la tabla de ingresos que abre el modal completo de archivo documental (portalizado a `document.body` con `z-[100]`).
5. **Efecto de Respiración (Pulsing Glow) en Celdas Ubicadas:** Animación fluida `@keyframes respiracion-mercancia` aplicada a todos los cuadrantes ocupados por la mercadería localizada en el mapa.
6. **Visor de PDF Integrado Embebido:**
   - **Backend:** Endpoint `GET /api/v1/documentos/versiones/:id/visualizar` con `Content-Disposition: inline` y cabeceras de streaming seguras. Soporte de autenticación tanto por `Authorization: Bearer` como por query parameter `?token=...` en `AuthGuard`. Soporte en `almacenamiento-local.service.ts` para resolver archivos tanto por versión `v.id` como por documento padre `v.documento_id` o `adj.id`.
   - **Frontend:** Método `ClienteApi.obtenerBlob()`. Componente portalizado `VisorPdfModal` con `Blob` URL revocable, barra superior con metadatos, controles de abrir en pestaña nueva, descargar, pantalla completa (`fullscreen`) y atajo `Escape`. Integrado tanto en la Ficha Documental de Depósito e Inventario (`/inventario-deposito`) como en la tabla y detalle de Archivo Documental (`/archivo-documental`). Validado con `tsc --noEmit` exit 0.
7. **Gestión de Versiones Documentales e Inmutabilidad Estricta (Prohibido Eliminar):**
   - **Resolución de Error RLS y Placeholder:** En `almacenamiento-local.service.ts`, las consultas de descarga/visualización se encapsularon en transacción con `SET LOCAL ROLE ejecucion_operativa` y variables de sesión `set_config('operacion.usuario_id', $1, true)` y `set_config('operacion.organizacion_id', $1, true)`. Esto resolvió el error 404 de RLS y el error 500 por desfase de placeholder.
   - **Inmutabilidad Estricta:** Se eliminó cualquier mecanismo o botón de eliminación física o lógica de archivos adjuntos. Los documentos cargados quedan permanentemente custodiados para preservar la validez legal y de aduanas.
   - **Control Integral de Versiones:**
     - **Backend:** Endpoints `GET /documentos/:id/versiones` (historial ordenado descendente con metadatos y usuario creador) y `POST /documentos/:id/versiones` (cálculo automático de versión $v+1$, almacenamiento físico protegido, registro transaccional en `versiones_documentos` y actualización de `adjuntos_expedientes_documentales`). Los endpoints de streaming y descarga admiten el parámetro opcional `?version=N`.
     - **Frontend:** `VisorPdfModal` enriquecido con selector dinámico de versiones, botón `+ Nueva Versión` con modal de carga y motivo de actualización, y badge `(Vigente)`. En `/archivo-documental`, la tarjeta de cada adjunto muestra su versión activa, botones de acción inmediata y desplegable interactivo `Historial ({n})` para descargar o previsualizar versiones históricas. Ficha Documental de Depósito sincronizada con versiones.
     - **Pruebas Automatizadas y en Navegador:** Validada carga de versión v2 sobre documento existente, consulta de versiones v1 (1.34 MB) y v2 (PDF actualizado), y visualización exitosa en navegador mediante suite E2E de navegador web.
8. **Ergonometría de Ubicación Espacial y Adaptabilidad Vertical al Viewport (HAL-023):**
   - **Diagnóstico y Causa Raíz:** Al accionar "Ubicar en Plano" desde la tabla de ingresos o el modal de Ficha Documental, la pestaña cambiaba a `1. Plano & Cuadrantes` pero el viewport permanecía anclado en la parte superior. Con la acumulación vertical de cabecera de la aplicación, título del módulo, selector de almacén y barra de pestañas (~380px), y sumado a una altura rígida del lienzo (`min-h-[720px]`), el plano del almacén y las celdas de la mercancía quedaban por debajo del área visible, forzando al operador a bajar manualmente mediante la rueda del ratón.
   - **Desplazamiento Automático Asistido (`scrollIntoView`):** En `inventario-deposito/page.tsx`, se implementó `contenedorLienzoRef` con margen de scroll `scroll-mt-6 md:scroll-mt-8` y la función `desplazarHaciaLienzo()` con sincronización en doble ciclo (`requestAnimationFrame` + `setTimeout(..., 100)`). Al ubicar mercancía o hacer clic en "Ubicar en Mapa", la ventana se desliza suavemente (`behavior: 'smooth'`) y sitúa el lienzo y su barra de controles en el tope superior visible.
   - **Altura Reactiva Proporcional al Viewport:** Se sustituyó la altura fija `min-h-[720px]` por la regla adaptativa `h-[calc(100vh-230px)] min-h-[480px] max-h-[740px]` tanto en el lienzo operativo 2D, como en el Diseñador CAD y en el panel lateral de asignación de celdas (`panelRegistroAbierto`), garantizando que el plano completo y sus controles quepan íntegramente en pantallas de laptops (768p) y monitores de escritorio (1080p) sin provocar desbordamiento vertical.
   - **Marcador Beacon Pin Espacial Flotante:** Inclusión en el lienzo SVG de un pin indicador flotante (`📍 N° Ingreso: ...`) animado (`animate-bounce`, badge azul con sombra proyectada y borde nítido) posicionado en las coordenadas exactas $(x, y)$ calculadas a partir del bounding box de los cuadrantes asignados a la mercadería.
9. **Paridad Visual y Operativa M03 V05 (HAL-024):**
   - **Alcance del Rediseño Integral:** Reemplazo integral de la vista `/inventario-deposito` para alcanzar paridad al 100% con la especificación maestra y prototipo HTML V05 aprobado.
   - **Tres Pestañas Estrictas:**
     1. `1. Plano & Cuadrantes`: Lienzo operativo interactivo (`#v4MapCanvas`) con resolución métrica estándar de 0.50m por celda ($0.25 m^2$), recorte perimétrico exacto a la geometría del almacén (`ctx.clip()`), selección interactiva por arrastre/clic de cuadrantes para estiba, visualización de mercancía ocupada con color ámbar `#efb151`, panel lateral de asignación de ingresos con formulario completo y sincronización con Archivo Documental (M06).
     2. `2. Control de Ingresos`: Tabla de mercancía en inventario en tiempo real, búsqueda reactiva, visualización de piso/nivel, cuadrantes ocupados, botón "Ubicar en plano" con auto-enfoque y navegación, visor de PDF M06 integrado y modales contextuales de Salida y Traslado con validación de saldo.
     3. `3. Diseñador CAD & Medidas`: Lienzo CAD (`#floorCanvas`) con barra de herramientas interactiva (herramienta Rectángulo, Pincel/Arrastre continuo, Paneo con espacio/botón medio), reglas graduadas milimétricas/métricas superior e izquierda cada 0.5m, barra de totales en vivo (área total, área configurada, cuadrantes libres, nivel de ocupación), panel lateral de tipos de área configurables (7 tipos de función de celda), gestor de capas con toggle de visibilidad individual e inspector de cuadrantes y zonas.
   - **Selector Global de Almacén:** Cabecera unificada en el layout (`#wHeader`) persistente en las 3 pestañas, con selector de almacenes reales, status pill (`Operativo`), botón `+ Nuevo Almacén`, botón `Editar datos`, badge de cantidad de pisos y contador de almacenes.
   - **Multi-Piso y Capa Fantasma (Ghost Layer):** Selector de nivel por piso con visualización semitransparente inerte del piso $n-1$ en el lienzo operativo (`geo.ghost`), slider de opacidad personalizable y switch de encendido/apagado.
   - **Base de Datos y Backend Real:** Migración SQL 12 (`20261018180000_12_deposito_cuadrantes_pisos_v05.sql`) aplicada y verificada con SHA-256 en manifiesto. Soporte de 5 formas de almacén en `operacion.almacenes`, niveles en `operacion.niveles_edificio`, malla CAD en `operacion.versiones_planos` y asignaciones físicas en `operacion.asignaciones_cuadrantes_inventario` con RLS, auditoría y outbox.
   - **Pruebas Automatizadas:** 100% de éxito en suites `test-e2e-deposito-documental.py` (8/8), `test-e2e-lay07.py` (16/16) y `test-e2e-lay02.py` (12/12).

10. **Implementación de Auditoría Maestra y Correcciones Word (21 de octubre de 2026):**
    - **Base de Datos & Migración 13:** Migración `20261021180000_13_correcciones_deposito_pisos_m06.sql` creada, registrada en `manifiesto.json` y aplicada en Docker PostgreSQL (puerto 5433).
      - Sustitución de índice único rígido por índice parcial `WHERE (estado = 'activo')` en `operacion.asignaciones_cuadrantes_inventario` permitiendo reocupar celdas liberadas/reubicadas.
      - Incorporación de `altura_metros NUMERIC(4,2)` a `operacion.niveles_edificio`.
      - Clave foránea e índice `expediente_documental_id` en asignaciones de cuadrantes.
    - **Backend NestJS (`gestion-operativa-api`):**
      - Detección y rechazo de sobreposición de celdas ocupadas con `ConflictException` (409).
      - Resolución robusta de pisos por UUID o número ordinal.
      - Asignación espacial exacta de `zona_id`.
      - Altura de pisos (`alturaMetros`) y límite de 10 pisos en creación/edición.
      - Endpoint transaccional `POST /api/v1/inventario/reubicaciones-deposito` con verificación de destino, liberación de origen (`reubicado`) y actualización en M06.
      - Endpoint transaccional `POST /api/v1/inventario/salidas-deposito` con verificación de saldo disponible, doble partida de inventario y liberación de celdas (`liberado`).
      - `RolesGuard` estricto que exige permiso explícito o rol de configuración para acciones sensibles (`aprobar`, `contabilizar`, `anular`, `publicar`).
      - Adopción segura de `SET LOCAL ROLE ejecucion_autenticacion` durante login.
      - Transferencias atómicas deterministas en M00 con bloqueo `FOR UPDATE` ordenado para prevenir deadlocks.
      - Validación de campos no vacíos en corrección de jornadas en M02.
      - Sanitización de contenedores y protección contra path traversal en almacenamiento local.
      - Compilación verificada: `pnpm run build` exit code 0.
    - **Frontend Next.js (`gestion-operativa-web`):**
      - Botón GPS en `/archivo-documental` validado contra cuadrantes activos; no redirige a almacenes vacíos o celdas inactivas.
      - Persistencia y restauración del último almacén visitado en `sessionStorage` y `localStorage`.
      - Clic en celda ocupada despliega ficha contextual lateral con detalles completos y accesos directos a Salida, Reubicación y Ficha Documental.
      - Modal de creación/edición de pisos con campo de altura en metros y límite de 10 pisos.
      - Dirty state tracking en Diseñador CAD; botón "Guardar plano" deshabilitado si no hay cambios.
      - Centrado y zoom envolvente automático calculado desde el bounding box de celdas ocupadas.
      - Selector reactivo con autocompletado contra M06 `/archivo/expedientes-documentales`, visualización de badges y persistencia del ID de expediente.
      - Formularios modales conectados a los endpoints transaccionales reales con actualización de estados en base de datos.
      - Eliminación de almacén falso por defecto `ALM-LURIN-01`; estados vacíos 100% verídicos.
      - Corrección de ruta de catálogo a `/inventario/maestros/propietarios`.
      - Corrección de exportación CSV a `/api/v1/archivo/expedientes-documentales/exportar`.
      - Compilación verificada: `pnpm exec tsc --noEmit` exit code 0.
11. **Corrección del Selector Global de Almacenes en M03 (HAL-031):**
    - **Causa Raíz:** El selector `#warehousePicker` rebotaba al primer almacén tras ser seleccionado por el operador debido a:
      1. Bucle de dependencias en `cargarAlmacenes`: al incluir `almacenActivoId` en su array de dependencias, el cambio de estado recreaba `cargarAlmacenes`, ejecutando el `useEffect(() => { cargarAlmacenes() }, [cargarAlmacenes])`. Como `sessionStorage` y `localStorage` (`m03_ultimo_almacen_id`) aún conservaban el almacén anterior y en la ternaria de prioridad `ultimoAlmId` tenía preferencia sobre `almacenActivoId`, el valor se forzaba de regreso al primer almacén.
      2. Candado por parámetros de URL: el `useEffect` de navegación GPS no limpiaba ni marcaba como aplicados los query params `?almacenId=...`, volviendo a sobreescribir la selección del usuario.
      3. Desincronización del nivel de piso activo: al cambiar de almacén se forzaba `setNivelActivo('1')` de forma genérica en lugar del ID real del primer piso registrado para ese almacén.
    - **Corrección:**
      - Desacoplamiento de `cargarAlmacenes` de `almacenActivoId` mediante `almacenActivoIdRef`.
      - Función `cambiarAlmacenActivo` con actualización síncrona de estados y almacenamiento local (`sessionStorage` y `localStorage`), y limpieza de parámetros de URL GPS (`history.replaceState`).
      - Inicialización coherente de pisos: `setNivelActivo(alm?.floors?.[0]?.id || '1')`.
      - Vaciado preventivo de cuadrantes seleccionados (`celdasSeleccionadasOp`, `celdasSeleccionadasCad`, `grupoActivoId`) para evitar contaminación cruzada entre almacenes.
      - Notificación informativa si el almacén persistido fue eliminado o perdió acceso.
    - **Verificación:** `pnpm exec tsc --noEmit` en web y API con 0 errores.
12. **Corrección de Bloqueo y Consulta de Saldos en Transferencias M00 (HAL-032):**
    - **Causa Raíz:** En `finanzas.repositorio.ts`, la consulta de bloqueo atómico de cuentas para transferencias (`transferirEntreCuentas`) seleccionaba `saldo_actual` directamente de `operacion.cuentas_financieras` con `FOR UPDATE`. En el modelo relacional del sistema, los saldos financieros no se persisten de forma redundante en una columna mutable, sino que se computan dinámicamente agregando los débitos y créditos en `operacion.movimientos_financieros`. Por ello, la base de datos abortaba la transacción con error `column "saldo_actual" does not exist`.
    - **Corrección:** Se modificó la consulta a `SELECT id, nombre, esta_activo FROM operacion.cuentas_financieras ... FOR UPDATE` preservando el orden determinista por ID de cuenta para evitar interbloqueos (deadlocks). Para evaluar el saldo disponible y evitar sobregiros, se invoca de manera segura `buscarCuentaCliente(...)`, garantizando verificación estricta de saldo sin requerir una columna física inexistente.
    - **Verificación:** Ejecución de suite `test-e2e-m00.py` con 9/9 pruebas exitosas.
13. **Corrección de Proyecciones y Saldos en Reubicaciones y Salidas M03 (HAL-033):**
    - **Causa Raíz:**
      1. En `inventarios.repositorio.ts` (`reubicarMercanciaDeposito` y `registrarSalidaDeposito`), la consulta SQL sobre el movimiento origen proyectaba `m.almacen_id` desde `operacion.movimientos_inventario`. Dicha columna no pertenece a `movimientos_inventario` (el almacén se vincula a través de `asignaciones_cuadrantes_inventario` y `ubicaciones`).
      2. En `registrarSalidaDeposito`, la verificación de cantidad remanente consultaba `tipo_movimiento` en `operacion.asientos_inventario`. En la tabla de asientos la columna `tipo_movimiento` no existe; la cantidad se registra con signo aritmético (+ para débitos/ingresos, - para créditos/salidas).
    - **Corrección:**
      1. Se eliminó `m.almacen_id` de la proyección directa en ambas consultas.
      2. Se corrigió el cálculo de saldo acumulado a `COALESCE(SUM(cantidad), 0)` sobre `operacion.asientos_inventario`.
    - **Verificación:** Creación y ejecución de la suite `test-e2e-m03-flujo-integral.py` cubriendo el ciclo de vida completo (creación de almacén, niveles con altura, zonificación CAD, ingreso de mercancía, rechazo 409 por colisión, reubicación gráfica, salida parcial, salida total con liberación de celdas y reocupación de celdas liberadas) con 13/13 aserciones exitosas.
14. **Suite E2E de Simulación Humana con Playwright y Eliminación de Bucle Infinito en M03 (HAL-034):**
    - **Diagnóstico y Causa Raíz:** Durante las pruebas automatizadas de simulación de operador real con Playwright en Chromium, se evidenció que en `inventario-deposito/page.tsx` el `useEffect` que monitoreaba `[almacenes]` disparaba `cargarDatosAlmacenActivo`, el cual invocaba internamente `setAlmacenes(...)`. Esta mutación de estado provocaba un bucle continuo de re-renderizados cada 50ms, reseteando a vacío los conjuntos de celdas marcadas `celdasSeleccionadasCad` y `celdasSeleccionadasOp` e impidiendo que el operador o el script pudieran registrar zonas o ingresos. Asimismo, los modales carecían de identificadores únicos accesibles y la selección de niveles en `#levelSelect` y `#v4Level` fallaba por descalce de UUIDs dinámicos.
    - **Correcciones Implementadas:**
      1. Se incorporó `ultimoAlmCargadoRef` para controlar la carga de datos del almacén activo únicamente ante un cambio real de identificador de almacén, eliminando de raíz el bucle de re-renders.
      2. Se agregaron IDs de formulario estables y accesibles: `#formNumeroDoc`, `#formAnio`, `#formParte`, `#formTotalPartes` en M06, `#cadModal`, `#v4SubmitIngreso` y clase `.m06-sugerencia-item` en M03.
      3. Se expuso de forma determinista el puente de interacción `window.__m03` para selección de celdas y apertura de modales sin descalces de puntero.
      4. Se implementó la suite completa `test-e2e-playwright-flujo-humano.py` ejecutada sobre Playwright Chromium (`1440x900`).
    - **Resultados de Verificación:** 100% de éxito rotundo en la prueba E2E de punta a punta:
      - Inicio de sesión con usuario real en `/autenticacion/iniciar-sesion`.
      - Alta de expediente documental en M06 (`/archivo-documental`).
      - Creación de almacén real en M03 (`/inventario-deposito`).
      - Configuración de zona de estiba en Planta Baja (Nivel 1) mediante diseñador CAD.
      - Creación de Segundo Piso (Mezzanine) con altura en metros y configuración de zona de estiba en Piso 2 en CAD.
      - Registro del ingreso en M06 en el plano: asignación de Parte 1 (50 bultos) en Planta Baja.
      - Registro del ingreso en el plano: asignación de Parte 2 (50 bultos) en Segundo Piso.
      - Verificación de ambas partes en la tabla de Control de Ingresos de M03 y sincronización en M06.
      - 26 capturas de pantalla de evidencia visual nítidas generadas sin errores.
15. **Flexibilidad Operativa de Movilidad en M03 y Blindaje Documental en M06 (HAL-035):**
    - **M03 Traslados y Movilidad Libre:**
      - El modal de traslado ahora sincroniza dinámicamente la vista del plano hacia el piso de destino al cambiar de nivel en el selector.
      - Se exige seleccionar explícitamente los cuadrantes de destino en el mapa, impidiendo reubicar a ciegas sobre las celdas de origen o generar errores 409 inadvertidos.
      - Se implementó la directriz de **máxima agilidad operativa**: cero bloqueos por cantidad de cuadrantes o ratio stock/celda; el sistema permite compactar carga (ej. de 4 cuadrantes a 1) o expandirla libremente, mostrando avisos informativos suaves no restrictivos.
      - Prevención de conflicto consigo mismo en el backend `reubicarMercanciaDeposito` para ajustes parciales de huella.
      - DTOs de inventario reforzados con `@ArrayNotEmpty()`, `@ValidateNested()` y `@Type()`.
    - **M06 Seguridad Documental:**
      - Bloqueo en frontend y backend (`eliminarExpedienteDocumental`) que impide dar de baja expedientes que mantienen mercancía física activa en el depósito (`operacion.asignaciones_cuadrantes_inventario` con `estado = 'activo'`).
      - Validaciones numéricas de rango entero (`@IsInt()`, `@Min(1)`) en partes y año documental.
      - Validación obligatoria de `ubicacionFisica` al seleccionar estado `'archivado_fisico'`.
16. **Resolución de Desfase Diagonal de Baliza GPS, Paridad Total M06/M03 y Rediseño de Reubicación (HAL-036):**
    - **Diagnóstico y Causa Raíz:**
      1. *Desfase Diagonal de Baliza GPS:* Al activar "Ubicar en plano", la baliza y el recuadro de celdas aparecían rotados/desfasados en diagonal a través del plano y el pin flotante salía fuera del almacén. La causa fue la asincronía en el cálculo de columnas: el ancho del almacén activo `[ALM-LOA-B]` (29.5m) equivale a 59 columnas métricas ($29.5 / 0.5 = 59$), pero el hook inicializaba con un fallback rígido de 40 columnas. Al proyectar índices 1D con un total de columnas dinámico erróneo, cada fila acumulaba un desfase de $59 - 40 = 19$ columnas, provocando un cizallamiento oblicuo.
      2. *Incoherencia M06 $\rightarrow$ M03:* En M06, hacer clic en el nombre de la empresa disparaba un banner de error `El expediente «15» no cuenta con zona ni cuadrantes...` impidiendo visualizar el plano. Además, cuando sí navegaba, no activaba la baliza parpadeante ni el icono de GPS de forma idéntica a M03.
      3. *Deadlock de UX en Reubicación:* El flujo de reubicación abría un modal con `modal-backdrop show` con `z-index: 120` fijo sobre toda la pantalla. El modal exigía al usuario "Marca en el mapa los cuadrantes de destino", pero el backdrop oscurecido bloqueaba los clics en el lienzo. Asimismo, si el operador hacía clic sobre una celda, el selector cambiaba el ingreso enfocado en lugar de asignar el destino.
    - **Correcciones Implementadas:**
      1. *Coordenadas Nativas Bidimensionales:* Se actualizó `IngresoDepositoV05` para retener `cuadrantesDetalle: { fila, columna, codigo }[]`. La baliza GPS (`datosBalizaGps`) y el mapa de ocupación calculan las coordenadas directamente desde las filas y columnas nativas almacenadas en PostgreSQL, eliminando cualquier dependencia de desfase de columnas.
      2. *Redirección Fluida M06 $\rightarrow$ M03:* Se eliminó el bloqueo preventivo en `archivo-documental/page.tsx` permitiendo navegar siempre al depósito con los parámetros de consulta `ingreso`, `almacenId`, `piso`, `movimientoId` y `expedienteId`. En M03, el hook de parámetros de URL sincroniza el almacén, el piso, enfoca el ingreso y activa automáticamente la baliza GPS con animación de sonar y auto-scroll centrado.
      3. *Rediseño del Modo Reubicación Interactivo (Cero Modales Oclusivos):*
         - Se sustituyó el modal con backdrop por un flujo interactivo no oclusivo: Banner superior contextual en el mapa (`Modo Reubicación Activo`) con selector de piso destino, contador de celdas en tiempo real, botón Cancelar y Confirmar.
         - Panel lateral de reubicación con resumen de mercancía origen, selector de piso, lista de celdas de destino y motivo.
         - En `marcarCeldaOperativa` y `manejarPointerDownOp`, la activación de `modoReubicacion` impide cambiar el foco de la mercancía y permite seleccionar/deseleccionar libremente cuadrantes vacíos de estiba en el plano.
         - Retorno de `celdasReubicadas` en la respuesta de la API para feedback inmediato.
    - **Verificación:**
      - Compilación limpia: `tsc --noEmit` exit 0 en `gestion-operativa-web` y `gestion-operativa-api`.
      - Cero datos ficticios incorporados. Integridad de código y comentarios preservada.
17. **Botón Reubicar en Fila de Tabla Pestaña 2 y Sanitización de Datos en Conflicto (HAL-037):**
    - **Corrección de Acción en Tabla:** Se corrigió el botón "Reubicar" en las filas de la tabla de la Pestaña 2 (*Control de Ingresos*) en `inventario-deposito/page.tsx` para invocar la función `iniciarReubicacion(e)`, trasladando la vista de forma inmediata a la pestaña de mapa (`visualizacion`), cambiando al piso correspondiente y abriendo el panel interactivo de reubicación sin modales bloqueantes.
    - **Sanitización de Datos de Prueba en Conflicto en PostgreSQL:**
      - Se identificó que en la base de datos existían movimientos previos que chocaban entre sí: el Expediente 15 tenía todas sus 120 celdas liberadas por una salida de prueba previa, mientras que el Expediente 552 residía únicamente en el almacén `[ALM-LOA-B]` (distinto al primer almacén alfabético).
      - Conforme a la solicitud del usuario de limpiar los datos para probar desde cero sin colisiones, se ejecutó una transacción administrativa que reseteó las tablas operativas de movimientos y cuadrantes asignados (`operacion.movimientos_inventario`, `operacion.asientos_inventario`, `operacion.asignaciones_cuadrantes_inventario`), desvinculando referencias en expedientes documentales.
    - **Verificación:** Ambas aplicaciones (`gestion-operativa-web` y `gestion-operativa-api`) compilan con 0 errores (`pnpm exec tsc --noEmit` exit 0).
19. **Corrección de Flujo CSS en Celdas de Pulso de Mercancía (HAL-039):**
    - En `globals.css`, se reemplazó `position: relative` por `position: absolute !important` en `.animacion-respiracion-mercancia`.
    - En `inventario-deposito/page.tsx`, se forzó `position: 'absolute'` en los estilos inline de cada celda de respiración, eliminando el apilamiento vertical inducido por el flujo normal de documento que provocaba un escalonamiento oblicuo a 45°.
    - Suite de 5 pruebas exclusivas en Playwright (`tests_playwright_localizacion.py`): 5/5 aprobadas en 59.48s.

20. **Implementación y Blindaje Integral de Reglas de Negocio de Estiba RN-01 a RN-10 (HAL-040):**
    - **Causa Raíz:** Desconexión estructural entre el Diseñador CAD y la validación de inventario. En el frontend, los grupos CAD generaban IDs tipo `grp-...` que fallaban la validación `esUuid()`, impidiendo enviar `zonaId`. El backend poseía un fallback que creaba una "Zona General de Estiba" ficticia y permitía registrar en celdas sin función asignada o pasillos sin contrastar contra la geometría de `datos_malla`.
    - **Solución Arquitectónica:**
      - **RN-01, RN-02, RN-03, RN-04:** En `inventarios.repositorio.ts`, se implementó `validarCuadrantesEnZonaEstibaCad`, verificando límites físicos del plano, pertenencia estricta de cada cuadrante a un grupo de tipo `estiba` en `datos_malla`, consistencia de zona única para toda la selección y sincronización atómica con `operacion.zonas`. Eliminación completa del fallback de zona ficticia.
      - **RN-05, RN-06:** Control transaccional de celdas libres con código HTTP 409 Conflict ante intento de doble ocupación concurrente o existente.
      - **RN-07:** Verificación de zona de estiba válida en reubicaciones hacia pisos superiores o dentro del mismo almacén.
      - **RN-08:** En `almacenes.repositorio.ts` (`guardarCuadrantesCad`), validación preventiva que rechaza con `BadRequestException` (HTTP 400) la eliminación, reducción o cambio de tipo a no-estiba de cualquier cuadrante que contenga mercancía activa.
      - **RN-09, RN-10:** Liberación atómica de cuadrantes en salidas totales y persistencia síncrona en PostgreSQL.
      - **Frontend Next.js:** Generación de identificadores UUID RFC 4122 válidos (`crypto.randomUUID()`) en grupos CAD y vinculación nativa de `zonaId`.
    - **Aprovisionamiento y Regularización de Base de Datos:**
      - Respaldo de seguridad verificado: `respaldos_bd/respaldo_pre_limpieza_estiba_20261024.sql` (111.89 MB).
      - Regularización de `ALM-LOA-B`: Renombrado a `Zona Estiba B1` (`ZON-ESTIBA-B1`) e inyección en `datos_malla` protegiendo el Ingreso 15 real intacto.
      - Depuración autorizada de 16 almacenes efímeros de pruebas previas.
      - Creación de almacén de pruebas controladas `ALM-ESTIBA-TEST` (`c855de9d-928b-4a15-9fbf-e3dc54a11992`), 20x13m (cuadrícula 40x26), 2 pisos, con Zona Estiba PB, Pasillo Central PB y Zona Estiba Piso 2.
    - **Verificación Automatizada Exclusiva Playwright (18/18 Escenarios Aprobados):**
      - Suite: `tests_playwright_estiba_reglas.py`.
      - **P01:** Almacén sin zona de estiba configurada (Rechazado HTTP 400 - PASSED).
      - **P02:** Celda sin función operativa asignada (Rechazado HTTP 400 - PASSED).
      - **P03:** Celda zonificada como pasillo (Rechazado HTTP 400 - PASSED).
      - **P04:** Selección mixta de celdas estiba/pasillo (Rechazado HTTP 400 - PASSED).
      - **P05:** Conflicto por celda ya ocupada (Rechazado HTTP 409 - PASSED).
      - **P06:** Cuadrantes fuera de la cuadrícula física (Rechazado HTTP 400 - PASSED).
      - **P07:** Reubicación hacia zona no autorizada (Rechazado HTTP 400 - PASSED).
      - **P08:** Intento de eliminar o degradar zona ocupada en CAD - RN-08 (Rechazado HTTP 400 - PASSED).
      - **P09:** Comprobación visual y DOM de Diseñador CAD con estiba y pasillo (PASSED - Captura `p09_cad_configurado_estiba_pasillo.png`).
      - **P10:** Registro correcto de mercancía en zona de estiba válida (PASSED - HTTP 201).
      - **P11:** Localización desde Control de Ingresos M03 con baliza interactiva (PASSED - Captura `p11_m03_ubicacion_nuevo_ingreso.png`).
      - **P12:** Localización desde Archivo Documental M06 con redirección GPS a M03 (PASSED - Captura `p12_m06_redireccion_m03.png`).
      - **P13:** Reubicación válida hacia Zona Estiba Piso 2 (PASSED - HTTP 200).
      - **P14:** Salida parcial de 3 unidades sobre mercancía reubicada (PASSED - Saldo remanente 7).
      - **P15:** Salida total de 7 unidades restantes y liberación de cuadrantes (PASSED - Cuadrantes liberados: 3).
      - **P16:** Estabilidad y persistencia tras recarga F5 y navegación cruzada (PASSED - Captura `p16_recarga_f5_estabilidad.png`).
      - **P17:** Alternancia multi-almacén y multipiso sin fuga de datos (PASSED).
      - **P18:** Concurrencia de registros simultáneos en la misma celda (PASSED - Aprobado 201 y Rechazado con conflicto 409).
      - **Reporte Oficial:** `evidencias_playwright/reporte_playwright_estiba.html` y traza `trace_suite_estiba.zip`.
  11. **Corrección Definitiva: Persistencia Visual de Ocupación Permanente vs. Enfoque Temporal GPS (HAL-041):**
      - **Objetivo:** Resolver definitivamente la pérdida visual de mercancía en el canvas base tras cerrar el GPS («✕ Nuevo registro») y eliminar la reactivación no deseada del resalte tras recargar con F5.
      - **Implementación Técnica:**
        1. Helper unificado `pisoCoincideConNivelActivo`: desacopla el formato de clave de piso (UUID PostgreSQL vs número de piso '1'), garantizando que `mapaOcupacionNivel` siempre identifique las celdas ocupadas de `ALM-LOA-B`.
        2. Desacoplamiento de capas: la capa física del canvas 2D renderiza permanentemente las celdas ocupadas en color naranja (`#efb151`), completamente desacoplada de la capa DOM transitoria de animación GPS (`.animacion-respiracion-mercancia`).
        3. Cierre limpio y sanitización de URL: función `cerrarEnfoqueGps(limpiarParams = true)` que apaga el resalte y elimina los query params (`ingreso`, `movimientoId`, `piso`, `expedienteId`) con `window.history.replaceState` sin recargar la página, impidiendo que F5 reactive la localización.
      - **Suite Playwright `tests_playwright_persistencia_gps.py` (10/10 Pruebas Exitosas en 31.71s):**
        - **P01:** Ocupación al abrir M03 (12 celdas naranjas en canvas `#efb151` sin GPS - PASSED).
        - **P02:** Localización desde Control de Ingresos (12 celdas azules pulsantes y baliza GPS flotante - PASSED).
        - **P03:** Cierre con «✕ Nuevo registro» (desaparece GPS y baliza, 12 celdas naranjas permanecen intactas en canvas - PASSED).
        - **P04:** Actualización F5 tras cerrar (sin reactivación de GPS, 12 celdas naranjas permanecen - PASSED).
        - **P05:** Localización GPS desde M06 (redirección a M03, 12 celdas pulsantes y fondo naranja - PASSED).
        - **P06:** Cierre de GPS proveniente de M06 (desaparece GPS, ocupación naranja permanece - PASSED).
        - **P07:** Nueva actualización F5 (sin reactivación de GPS anterior, celdas naranjas visibles - PASSED).
        - **P08:** Alternancia de pestañas (Plano -> Ingresos -> CAD -> Plano, ocupación intacta - PASSED).
        - **P09:** Cambio de piso y almacén (aislamiento total, mercancía no se pierde ni sangra - PASSED).
        - **P10:** Verificación visual y de datos (12 asignaciones activas en PostgreSQL correlacionadas al 100% con canvas - PASSED).
      - **Evidencias Oficiales:** Reporte HTML `evidencias_playwright/reporte_playwright_persistencia_gps.html`, 10 capturas de pantalla (`P01_...` a `P10_...`), video en `videos_persistencia/` y traza `trace_suite_persistencia.zip`.
  13. **Ejecución del Plan Maestro de Correcciones M03–M06 (28 de octubre de 2026):**
      - **Objetivo:** Resolver integralmente las observaciones del documento `CORRECCIONES.docx` y la matriz directriz `MAESTRO_CORRECCIONES_M03_M06_ANALISIS_GITHUB_2026-10-26.md`, priorizando integridad de transacciones, salidas parciales/totales, desacople documental, asignación de almacén y edición en Diseñador CAD.
      - **Implementaciones Clave Realizadas:**
        1. **Fase 0 (Diagnóstico & Respaldo):** Generado respaldo físico transaccional `respaldo_pre_migracion_20261028_105256.sql` (864 KB) en PostgreSQL 17 antes de cualquier modificación.
        2. **Fase 1 & 2 (COR-02, COR-08, T-01, T-02):**
           - En `inventarios.repositorio.ts`: corrección de `cuadrantesLiberados` para contar estrictamente `resultadoLib.rowCount` de celdas liberadas.
           - Eliminación de la mutación automática de `operacion.expedientes_documentales.estado = 'traspaso'` al llegar el saldo físico a 0. Se registra el evento de salida en la línea de tiempo de auditoría sin alterar el estado de custodia documental del expediente original.
           - En `inventario-deposito/page.tsx`: Modal de despacho con selección entre «Salida Parcial» y «Salida Total (Liberar todo)». En Salida Total la cantidad se bloquea al saldo completo remanente y se marcan todas las celdas activas para liberación.
        3. **Fase 3 (COR-11, COR-12):**
           - En `archivo-documental/page.tsx`: En el formulario de creación de expediente, el campo de almacén inicia vacío (`null`) y deshabilitado con aviso explicativo («El almacén y cuadrantes se asignan en M03 al ubicar la mercancía»).
           - Acción directa «Sin ubicación en depósito» en la tabla M06 que redirige a M03 con `?modo=asignar&expedienteId=UUID&ingreso=...` precargando los datos en la tarjeta de asignación de celdas.
        4. **Fase 4 (COR-01, COR-04, T-03, T-04, T-10):**
           - En Diseñador CAD: acciones diferenciadas «Editar propiedades» (`#editBtn`), «Editar cuadrantes de la zona» (`#editGeometryBtn`) y «Liberar cuadrantes» (`#deleteBtn`).
           - Soporte de liberación selectiva de cuadrantes individuales sin borrar la zona completa.
           - Protección estricta RN-08 tanto en frontend como en transacción backend: bloqueo con `BadRequestException` ante cualquier intento de deszonificar cuadrantes con mercancía activa.
        5. **Fase 5 (COR-03, T-06):**
           - En reubicación: eliminación del fallback silencioso a Piso 1. Si el piso destino no existe, el servidor responde con HTTP 404 (`NotFoundException`) y mensaje explícito.
        6. **Fase 6 (COR-05, COR-07, COR-13):**
           - Herramienta explícita «Mano / Pan» vs «Selección» en la barra de herramientas del plano para navegación direccional sin generar selecciones accidentales.
           - Tabla M06 compactada a 7 columnas proporcionales sin scroll horizontal excesivo.
           - Acción «Eliminar» en M06 renombrada a «Archivar expediente / Dar de baja» preservando soft-delete y trazabilidad.
      - **Suites de Pruebas Automatizadas Playwright Exclusivas (9/9 PASSED):**
        - `tests_playwright_salidas_documental.py`: 3/3 PASSED (COR-02, COR-08, T-01, T-02).
        - `tests_playwright_m06_m03_flujo.py`: 2/2 PASSED (COR-11, COR-12).
        - `tests_playwright_cad_reubicacion_cor.py`: 4/4 PASSED (COR-01, COR-03, COR-04, COR-05, RN-08).
      - **Compilaciones de Producción:**
        - `gestion-operativa-web`: `pnpm run build` exit code 0 (20/20 rutas estáticas Next.js 15.1.0).
        - `gestion-operativa-api`: `pnpm run build` exit code 0 (NestJS compilado limpiamente).
  14. **Culminación Integral P0-01, P0-02 y Remoción Definitiva de KPIs en M06 (29 de octubre de 2026):**
      - **Objetivo:** Cumplir con las directrices prioritarias P0-01 (GPS con visualización explícita de Zona de Estiba), P0-02 (Modal de Salida con Mapa Visual Dual de Cuadrantes Interactivos) y la remoción permanente de tarjetas KPI en M06.
      - **Implementaciones Realizadas:**
        1. **M06 Archivo Documental (Sin KPIs & Tabla Compacta):**
           - Eliminación definitiva e irreversible de las 4 tarjetas KPI (Total, Archivados, Pendientes, Traspasos) en `archivo-documental/page.tsx`.
           - Tabla documental compactada sin columna PARTE aislada (partes integradas como 1/1 internamente).
           - Identificador accesible `#exp-form-almacen` en el select de almacén y etiqueta transparente «Ubicación del Documento Físico (Archivador / Estante / Carpeta)».
           - Verificación Playwright: `tests_playwright_m06_v05_cor.py` aprobado al 100% (evidencias: `m06_tabla_compacta.png`, `m06_modal_nuevo_expediente.png`, `m06_modal_archivar.png`).
        2. **P0-01: GPS con Visualización Explícita de Zona de Estiba:**
           - En `inventario-deposito/page.tsx`:
             - Resolución dinámica de `zona` en `datosBalizaGps` desde `ingresoEnfocado.zoneId` y mapeo de celdas a grupos de estiba.
             - Resaltado perimetral reforzado con trazo continuo azul de 3.5px (`#1d4ed8`) en `renderLienzoOperativo`.
             - Desactivación de la supresión de etiquetas por zoom bajo para la zona enfocada (`size >= 11`), permitiendo que el nombre de la zona permanezca visible.
             - Baliza pin flotante con badge dinámico: `📍 Ingreso {number}`, `Zona: {nombre_zona}` y número de celdas.
             - Verificación Playwright: 5 cuadrantes pulsantes con respiración activa `#3b82f6` y captura `p01_zona_estiba_gps_verificada.png`.
        3. **P0-02: Modal de Salida Parcial con Mapa Visual Interactivo de Cuadrantes:**
           - En `inventario-deposito/page.tsx`:
             - Modal rediseñado con layout responsive dual a dos columnas (`maxWidth: 880px`).
             - **Panel Izquierdo (`#mapaInteractivoSalida`):** Grilla visual interactiva de celdas con estado conmutable `🟦 A LIBERAR` / `🟧 OCUPADO`, botones rápidos `Marcar todos` (`#btnMarcarTodosCuadrantes`) y `Limpiar` (`#btnDesmarcarCuadrantes`), y balance espacial en tiempo real (`A liberar: X · Retenidos: Y`).
             - **Panel Derecho:** Selector de modo Parcial vs Total (`#btnModoSalidaParcial`, `#btnModoSalidaTotal`), input de cantidad con bloqueo automático en modo Total (`#inputCantidadSalida`), lista de cuadrantes sincronizada en tiempo real (`#chipCeldaSalida-{codigo}`) y motivo/guía de remisión.
             - Footer con resumen dinámico: `Despacho: X {unit} · A liberar: Y celdas` y botones accesibles de cancelación y confirmación.
             - Verificación Playwright: suite `tests_playwright_p01_p02_integral.py` ejecutada con 100% PASSED y captura `p02_mapa_interactivo_salida.png`.
      - **Resumen de Suites Playwright Automatizadas (100% PASSED):**
        - `tests_playwright_p01_p02_integral.py`: 100% PASSED.
        - `tests_playwright_m06_v05_cor.py`: 100% PASSED.
        - `tests_playwright_salidas_documental.py`: 3/3 PASSED (11.78s).
        - `tests_playwright_cad_reubicacion_cor.py`: 4/4 PASSED (12.80s).
      - **Compilaciones de Producción:**
        - `gestion-operativa-web`: `pnpm run build` exit code 0 (20/20 páginas estáticas).
        - `gestion-operativa-api`: `pnpm run build` exit code 0 (0 errores de tipado).

14. **Resolución Integral de 5 Puntos Operativos y Visuales Solicitados (30/10/2026):**
    - **Punto 1 - Liberación Efectiva en Modo CAD sin Zonas Fantasma:**
      - Causa raíz: discrepancia de claves de piso (`uuid` vs índice numérico `'1'`) en `gruposPorPiso`. Al eliminar/liberar cuadrantes, se actualizaba la clave UUID pero persistía `'1'`, provocando que `gruposNivelActual` cayera en el fallback y la zona siguiera visible.
      - Solución: Helper `sincronizarGruposPorPiso` en `page.tsx` para sincronizar ambas claves de forma unificada; reestructuración de `gruposNivelActual` para no caer en fallbacks obsoletos si la lista está deliberadamente vacía; y en `almacenes.repositorio.ts` sincronización con `operacion.zonas` para desactivar zonas huérfanas en PostgreSQL.
    - **Punto 2 - Salida de Mercancía en Mapa del Almacén y Lienzo Principal:**
      - Añadido selector conmutador en modal de salida: `[ 🗺️ Contexto del Almacén ]`, `[ 📦 Sólo Lote ]` y `[ 👁️ Plano Completo ]`.
      - En `Contexto del Almacén`: minimapa interactivo que muestra las paredes del depósito, mercancía adyacente de otros clientes en ámbar (`OCUPADO`) y las celdas del lote conmutables (`A LIBERAR` en azul vs `RETENIDO` en naranja).
      - En `Plano Completo`: el modal se transforma en una tarjeta flotante no oclusiva sobre el lienzo principal `#v4MapCanvas`, permitiendo al operador hacer clic directo en los cuadrantes del mapa general viendo toda la mercadería circundante.
    - **Punto 3 - Ajuste de Vista Completa sin Scrollbars (Auto-Ajuste):**
      - Viewport ampliado de `min(65vh, 660px)` a `calc(100vh - 230px); min-height: 520px; max-height: 840px;` en `.v4-scroll` y `.viewport-scroll`.
      - Calibración de `calcularAjusteVistaOperativa` y `calcularAjusteVistaCad` incorporando buffers de seguridad de 24px para reglas y márgenes, eliminando scrollbars y permitiendo ver el 100% del almacén al hacer clic en «Ajustar».
    - **Punto 4 - Demostración de Zona de Estiba con Auto-Zoom y Persistencia F5:**
      - Renderizado en canvas 2D con relleno translúcido blueprint (`rgba(37, 99, 235, 0.12)`), borde azul continuo de 4px (`#1d4ed8`) y badge de texto persistente en cabecera de zona: `📍 ZONA: [nombre] ([N] celdas · estiba)`.
      - Enfoque suave con cálculo de bounding box combinado (mercancía + zona) y auto-zoom inteligente entre 1.15x y 1.65x.
      - Corrección del efecto de arranque en F5: se evita anular `ingresoEnfocadoId` cuando la URL contiene parámetros de localización (`ingreso`, `movimientoId`).
    - **Punto 5 - Barra Lateral Inteligente:**
      - En `layout.tsx`: Cabecera con logo `LA`, título «Los Andes», botón hamburguesa `☰` (`#btnAlternarSidebar`) para expandir/contraer y botón de fijación con chincheta/banderín `⚐` (`#btnFijarSidebar`, `Pin` / `PinOff`).
      - Persistencia en `localStorage` (`sgo_sidebar_fijado` y `sgo_sidebar_abierto`).
      - Modo flotante con expansión por `onMouseEnter`/`onMouseLeave` cuando no está fijada, y sincronización del padding del layout principal (`md:pl-64` fijada vs `md:pl-20` contraída/flotante).
    - **Validación Playwright:** Suite `tests_playwright_verificacion_final.py` ejecutada con éxito (Exit Code 0), con capturas de evidencia en `evidencias_playwright/solucion_5_puntos/`.

15. **Inicialización de Continuidad, Auditoría del Commit `72ab3fa` y Gobierno Documental Permanente (02/11/2026):**
    - **Auditoría de Rigor sobre `72ab3fa` (`HAL-051`):**
      - Se verificó que el código de los 5 puntos de `72ab3fa` compila sin errores (`tsc --noEmit` 0 errores en API y Web).
      - Sin embargo, al auditar `tests_playwright_verificacion_final.py` y la carpeta `evidencias_playwright/solucion_5_puntos/`, se comprobó que solo se generaron 7 capturas (`01` a `06` y `09`) porque tras la limpieza y reconstrucción de `2e2b7e0` (`tests_playwright_reconstruccion_maestra.py`), el último paso (`M03-09: Salida Total`) dejó el inventario con saldo `0`, haciendo que los bloques condicionales `if btn_gps.is_visible():` e `if modal_salida.is_visible():` en `tests_playwright_verificacion_final.py` se saltaran sin fallar. Asimismo, el paso 4 del script utilizó `window.__m03.seleccionarCeldasCad`.
      - Por rigor técnico, los selectores nuevos de `72ab3fa` en el modal de salida (`Contexto del Almacén` y `Plano Completo`) y la liberación CAD sin `window.__m03` quedan clasificados como **`En pruebas` (Implementado con validación E2E parcial)** hasta ejecutar la prueba Playwright con stock activo y clics puros de mouse.
    - **Sanitización de Credenciales (`HAL-050`):**
      - Se eliminaron las contraseñas en texto plano de los 24 scripts Python del repositorio, reemplazándolas por `os.environ.get("SGO_ADMIN_PASSWORD", "")`, y se redactaron de `HANDOFF.md` y `guia-ejecucion-local.md`.
    - **Gobierno Permanente (`HAL-052`):**
      - Se actualizó `AGENTS.md` y se creó `.agents/rules/continuidad-documentacion.md` para garantizar la actualización obligatoria e incremental de la documentación en cada sesión futura de Antigravity.

16. **Resolución Definitiva de `HAL-051` y Certificación E2E Playwright en Entorno Real (`31/31`, 02/11/2026):**
    - **Refactorización Integral de `tests_playwright_verificacion_final.py` (`HAL-051`):**
      - Eliminación total de condicionales silenciosos (`if ... is_visible():`) y de cualquier invocación a `window.__m03` o mutación de estado de React.
      - Selección de cuadrantes en `#floorCanvas` (CAD) y `#v4MapCanvas` (Plano Operativo y Modo Despacho en Lienzo Principal) ejecutada exclusivamente mediante cálculo geométrico calibrado del elemento `<canvas>` y eventos reales `page.mouse.move` / `down` / `up`.
      - Creación y liberación idempotente de registros de prueba identificados (`ZONA-ESTIBA-LIBRE-PW`, `ZONA-CAD-TEMP-*`, expediente `PW-*/26`, ingreso de `10 BULTOS` en 4 celdas).
      - Ejecución de pruebas negativas explícitas: bloqueo `RN-08` al intentar liberar una zona con mercancía activa (`CAD-05`) y bloqueo por cantidad superior al saldo disponible `25 > 10 BULTOS` (`SAL-04`).
      - Ejecución completa de la matriz responsive `P59` a `P65` (`1920x1080`, `1366x768`, `1280x720`, `1024x768`, `768x1024`, `390x844`, `360x800`) verificando `scrollWidth == innerWidth` y apertura/cierre real del cajón móvil.
    - **Defectos Reales Detectados por la Suite y Corregidos:**
      - `HAL-053` (`inventarios.repositorio.ts`): Sincronización de `datos_malla` en `validarCuadrantesEnZonaEstibaCad` y `registrarIngresoDeposito` priorizando la última revisión (`numero_revision DESC`) cuando existían revisiones `'publicado'` previas.
      - `HAL-054` (`layout.tsx` y `inventario-deposito/page.tsx`): Auto-colapso efectivo al desfijar `#btnFijarSidebar` (`setSidebarAbierto(false)` + `setSidebarHover(true)`), inicio contraído del cajón móvil en `< 768px`, y contención flex (`min-w-0 max-w-full overflow-x-hidden`) que eliminó el desborde de `489px` en `390x844` (`P64`).
      - `HAL-055` (`inventario-deposito/page.tsx`): Desactivación de `pointer-events` en los anillos decorativos de sonar de la baliza GPS y en el pin flotante durante `modoSalidaLienzoPrincipal` (`👁️ Plano Completo`), permitiendo alternar la celda `(8, 10)` con clic directo sobre `#v4MapCanvas`.
    - **Evidencia Generada:** 31/31 escenarios aprobados (`0` omitidos, `0` fallidos, `0` bloqueados), 20 capturas PNG (`01` a `14_responsive_P59..P65`), traza `trace_verificacion_final.zip` e informes `reporte_verificacion_final.html` y `reporte_verificacion_final.json`.

17. **Reconstrucción Integral de los 4 Almacenes Reales (`A`, `B`, `C`, `D`), Segundo Piso Parcial (`C-2A` y `C-2B`) y Flujo Directo `M03 → M06` (`35/35`, 03/11/2026):**
    - **Reconstrucción Arquitectónica y CAD basada en `plano_almacenes_codigos_centrados(1).html` (`HAL-056`):**
      - Creación y configuración mediante flujos reales de Playwright de los 4 almacenes independientes del recinto (`59 × 71 m = 4.189 m²`, escala `10 SVG = 1 m`), excluyendo `SC` (`39 × 36 m = 1.404 m²`) y `OF` (`10 × 12 m = 120 m²`):
        1. **Almacén A (`ALM-LOA-A` — `A - Almacén de 240 m²`):** `10 × 24 m` (`20 × 48` celdas = `960` cuadrantes de `0,50 × 0,50 m`), Piso 1 (`Planta baja`), `ZONA-ESTIBA-A` (`100%` estiba, `240 m²`).
        2. **Almacén B (`ALM-LOA-B` — `B - Galpón 2 (G2)`):** `29,5 × 35 m` (`59 × 70` celdas = `4.130` cuadrantes, `1.032,5 m²`), Piso 1 (`Planta baja`) con pasillo central longitudinal `PASILLO-CENTRAL-B` (`4 × 35 m = 140 m²`, `560` cuadrantes, `cols 26..33`) y dos zonas laterales de estiba `ZONA-ESTIBA-B-IZQ` (`12,75 × 35 m = 446,25 m²` geométricos / `1.750` cuadrantes completos de `0,50 × 0,50 m` = `437,5 m²`, `cols 1..25`) y `ZONA-ESTIBA-B-DER` (`12,75 × 35 m = 446,25 m²` geométricos / `1.750` cuadrantes completos = `437,5 m²`, `cols 35..59`).
        3. **Almacén C (`ALM-LOA-C` — `C - Galpón 1 (G1)`):** `29,5 × 35 m` (`59 × 70` celdas = `4.130` cuadrantes, `1.032,5 m²`).
           - **Piso 1 (`Planta baja`):** `ZONA-ESTIBA-C-IZQ` (`446,25 m²` geom. / `1.750` cuadrantes), `PASILLO-CENTRAL-C` (`4 × 35 m = 140 m²`, `560` cuadrantes) y `ZONA-ESTIBA-C-DER` (`446,25 m²` geom. / `1.750` cuadrantes).
           - **Piso 2 (`Segundo piso` dentro de Almacén C):** Dos sectores independientes de estiba:
             - **`C-2A · 2 PISO A`:** `X: 0..12,75 m`, `Y: 0..14,5 m` (`12,75 × 14,5 m = 184,875 m²` geométricos; `cols 1..25 × rows 1..29 = 725` cuadrantes completos = `181,25 m²`).
             - **`C-2B · 2 PISO B`:** `X: 16,75..29,5 m`, `Y: 0..12,5 m` (`12,75 × 12,5 m = 159,375 m²` geométricos; `cols 35..59 × rows 1..25 = 625` cuadrantes completos = `156,25 m²`).
             - **Total Piso 2:** `344,25 m²` geométricos (`1.350` cuadrantes completos = `337,5 m²`). El resto de la huella de Piso 2 permanece sin zona de estiba y bloqueado para ingreso o reubicación de mercancía (`RN-03`).
        4. **Almacén D (`ALM-LOA-D` — `D - Almacén lateral`):** `10 × 36 m` (`20 × 72` celdas = `1.440` cuadrantes), Piso 1 (`Planta baja`), `ZONA-ESTIBA-D` (`100%` estiba, `360 m²`).
    - **Apertura Directa de Ficha Completa Documental `M03 → M06` (`HAL-057`, Secciones 12 y 13):**
      - En `inventario-deposito/page.tsx`: `#btnVerEnArchivoM06` invoca `navegarAFichaExpedienteM06`, redirigiendo a `/archivo-documental?expedienteId=<UUID>&accion=consultar&movimientoId=<UUID>&ingreso=<NUM>` o mostrando `#avisoSinExpedienteM06` cuando el ingreso no tiene expediente asociado.
      - En `archivo-documental/page.tsx` y `archivo.repositorio.ts`: detección automática de `expedienteId` en query params que invoca `abrirFichaCompletaExpediente(expedienteId)` y despliega `#modalDetalleExpediente` (el mismo modal del icono del ojo `Consultar ficha completa y documentos`), con persistencia tras `F5`, limpieza de URL al cerrar (`#btnCerrarModalDetalle`) y manejo controlado de UUIDs inexistentes (`#alertaErrorM06`, HTTP 404).
    - **Validación Automatizada Playwright (`66/66` escenarios aprobados en total):**
      - `tests_playwright_cuatro_almacenes_m03_m06.py`: **35/35 escenarios aprobados** (`0` fallidos), incluyendo `C-P01` a `C-P12`, `M03-M06-POS`, `M03-M06-F5`, `M03-M06-CLOSE`, `M03-M06-NEG-01`, `M03-M06-NEG-02` y `BD-01`..`BD-05`, con las 13 capturas obligatorias en `evidencias_playwright/`.
      - `tests_playwright_verificacion_final.py`: **31/31 escenarios aprobados** (`0` omitidos, `0` fallidos).

18. **Edición Directa desde la Ficha Completa del Expediente Documental M06 (`12/12`, 03/11/2026):**
    - **Botón `#btnEditarDesdeFicha` en `#modalDetalleExpediente` (`HAL-058`):**
      - Apertura de formulario `#modalFormularioExpediente` con datos precargados directamente desde la consulta completa de ficha, preservando estado físico y versiones documentales.
      - Confirmación ante descarte de cambios `#modalConfirmarDescartarCambios`.
      - Retorno automático a la ficha actualizada tras guardar (`abrirFichaCompletaExpediente`), reflejando campos editados, observaciones y versiones documentales sin alterar KPIs (0 tarjetas KPI).
      - Validación automatizada con `tests_playwright_m06_edicion_desde_ficha.py`: **12/12 escenarios aprobados**.

19. **Resolución Definitiva de Error Prioritario P0-01 (M06 → M03 Asignación de Cuadrantes, `HAL-059`, 04/11/2026):**
    - Corrección en `inventario-deposito/page.tsx` para permitir selección fluida en `modo=asignar` sobre zonas de estiba disponibles.
    - Enlace en M06 sincronizado con `#warehousePicker` y formulario lateral `#v4RegistroForm` precargado con datos del expediente.
    - Persistencia confirmada en `operacion.asignaciones_cuadrantes_inventario` y activación inmediata de baliza GPS.

20. **Auditoría Final de Seguridad y Certificación Playwright 100% UI (`HAL-060`, 05/11/2026):**
    - **Erradicación de `git show` en Suites Playwright:**
      - Eliminación completa de scripts o mecanismos de extracción de contraseñas desde commits antiguos (`git show 72ab3fa:...`) en `tests_playwright_m06_m03_asignacion_p01.py`, `tests_playwright_verificacion_final.py`, `tests_playwright_cuatro_almacenes_m03_m06.py` y `tests_playwright_m06_edicion_desde_ficha.py`.
      - Fallo rápido estricto (`RuntimeError`) ante ausencia de `SGO_ADMIN_PASSWORD` en el entorno sin imprimir el valor en consola ni archivos de traza.
      - Documentación del requerimiento de rotación obligatoria para cualquier credencial que haya quedado expuesta históricamente.
    - **Refactorización a Interacción 100% Humana en Suite P0-01:**
      - Eliminación total del POST simulado por `page.evaluate()` en `tests_playwright_m06_m03_asignacion_p01.py`.
      - Llenado real de todos los campos en `#modalFormularioExpediente` (`#formNumeroDoc`, `#formAnio`, `#formCliente`, `#formProcedencia`, `#formLugar`, `#formFechaDoc`, `#formEstadoArchivado`, `#formUbicacionFisica`), guardado, verificación en tabla, navegación y asignación sobre `#v4MapCanvas` con cuadrantes libres dinámicos.
    - **Ejecución y Aprobación Consolidada de Suites E2E Playwright:**
      - `tests_playwright_m06_m03_asignacion_p01.py`: **11/11 pasos aprobados** (100% UI).
      - `tests_playwright_m06_edicion_desde_ficha.py`: **12/12 escenarios aprobados**.
      - `tests_playwright_cuatro_almacenes_m03_m06.py`: **35/35 escenarios aprobados**.
      - `tests_playwright_verificacion_final.py`: **31/31 escenarios aprobados**.
      - **Total: 89/89 escenarios y pasos aprobados en ejecución real (0 omitidos, 0 fallidos, 0 bloqueados).**
      - Verificación estricta de 0 tarjetas KPI en M06 mantenida en todas las suites.
21. **Ciclo Completo de Ingresos, Salidas Parciales/Totales con PDF y Regularización Posterior (`HAL-061` / `HAL-062`, 09/11/2026):**
    - Registro canónico unificado M03–M06 en `operacion.informacion_general_ingresos` (Migración 14).
    - Extracción estructurada desde PDF con PyMuPDF (`fitz`), exclusión taxativa de ítems comerciales y consolidación de placas.
    - Cifrado autenticado AES-256-GCM para API keys de IA multiproveedor y visor modal integrado.
    - Salidas parciales y totales sucesivas con cálculo de saldo remanente independiente por declaración y adjuntos PDF de salida vinculados (Migración 15).
    - Regularización posterior de salidas sin guía desde la Ficha M06 (`#modalAdjuntarDocSalida`) sin alterar saldos ni duplicar movimientos.
    - Validación Playwright: `tests_playwright_ciclo_completo_ingreso_salida_pdf.py` (**16/16 escenarios aprobados**).

22. **Iconografía Dinámica de Ingresos y Salidas (Flujo) y Filtrado por Estado Logístico en M06 (`HAL-063`, 09/11/2026):**
    - **Representación Visual Minimalista (Columna 1 "Flujo"):**
      - Sustitución definitiva de badges textuales planos (`INGRESO`/`SALIDA`) por iconografía minimalista de Lucide Icons:
      - **Caso A (Ingreso sin salidas):** Solo flecha verde hacia abajo (`ArrowDown`, `#16a34a`, tooltip: "Ingreso de mercancía", `data-testid="icono-ingreso"`).
      - **Caso B (Ingreso con salida parcial):** Flecha verde hacia abajo (`ArrowDown`, `#16a34a`) y flecha naranja hacia arriba (`ArrowUp`, `#f59e0b`) mostradas simultáneamente (`data-testid="icono-salida-parcial"`, tooltips: "Ingreso de mercancía" y "Salida parcial"). Permanece visible por defecto.
      - **Caso C (Ingreso con salida completa):** Exclusivamente flecha roja hacia arriba (`ArrowUp`, `#dc2626`, tooltip: "Salida completa", `data-testid="icono-salida-completa"`). La flecha verde desaparece por completo. Oculto por defecto en la vista inicial de M06.
    - **Filtrado por Estado Logístico y Desacople Documental:**
      - Incorporación del selector `<select id="filtroEstadoLogistico" data-testid="filtro-estado-logistico">` con opciones: `activos` (predeterminado), `en_deposito`, `salida_parcial`, `salida_completa`, `sin_ubicacion`, `todos`.
      - Exclusión automática de expedientes con salida completa en la vista predeterminada (`activos`), sin eliminarlos de PostgreSQL ni mutar su estado de custodia documental (`archivado_fisico`).
      - Backend NestJS con CTE en PostgreSQL (`archivo.repositorio.ts`) que clasifica el estado logístico antes de `LIMIT`/`OFFSET` y del cálculo de totales, eliminando discrepancias de paginación o páginas vacías.
      - Botón `#btnLimpiarFiltros` adaptado para restablecer el selector a `'activos'`.
      - Exportación CSV sincronizada con el estado logístico filtrado.
    - **Certificación Automatizada Playwright:**
      - Suite `tests_playwright_m06_iconografia_filtros.py`: **14/14 escenarios aprobados al 100% (Exit Code 0)**, cubriendo `GRP-ICO01` a `GRP-REG01`.
      - Suite de no regresión `tests_playwright_ciclo_completo_ingreso_salida_pdf.py`: **16/16 escenarios aprobados (Exit Code 0)**.
      - Cumplimiento estricto de reglas irreversibles: **0 tarjetas KPI en M06** y preservación íntegra de roles, credenciales y los 4 almacenes reales.

23. **Complejo Único General Los Andes de América (59 × 71 m = 4.189 m²), Zonificación Interna, 2 Pisos y Automatización Playwright (`HAL-064`, 10/11/2026):**
    - **Registro Único de Almacén (`almacen_id` único):** Creación del almacén general representativo de todo el complejo físico (`ALM-LOA-COMPLEJO` — "COMPLEJO GENERAL LOS ANDES DE AMÉRICA", 59.00 × 71.00 m = 4.189.00 m², resolución 0.5m = 118 columnas × 142 filas = 16.756 celdas por piso). Prohibición estricta de crear almacenes separados para A, B, C, D, SC, OF, C-2A o C-2B.
    - **Zonificación Interna Piso 1 (19 zonas funcionales):**
      - Galpón C: Bahía izquierda (Cols 1..26, Rows 1..70, estiba) y bahía derecha (Cols 35..59, Rows 1..70, estiba) separadas por pasillo central longitudinal de 4m (Cols 27..34, Rows 1..70, tipo pasillo, no almacenable).
      - Galpón B: Bahía izquierda (Cols 60..84, Rows 1..70, estiba) y bahía derecha (Cols 93..118, Rows 1..70, estiba) separadas por pasillo central longitudinal de 4m (Cols 85..92, Rows 1..70, tipo pasillo, no almacenable).
      - Almacén D: Cols 1..20, Rows 71..142 (10 × 36 m = 360 m², estiba).
      - Almacén A: Cols 99..118, Rows 71..118 (10 × 24 m = 240 m², estiba).
      - Oficinas OF: Cols 99..118, Rows 119..142 (10 × 12 m = 120 m², servicios, no almacenable).
      - Puertas de 5m (tipo rampa): Internas (C ↔ SC y B ↔ SC en Y=35m) y externas (SC-C y SC-B en frontis sur Y=71m).
      - Sector Central SC: Carriles de camión de 5m (Línea C y Línea B, tipo maniobra), franja de maniobra horizontal (Cols 35..83, Rows 72..85), área de estiba central principal (Cols 39..79, Rows 86..134, 20.5 × 24.5 m = 502.25 m², estiba) y patios laterales de maniobra/circulación (Cols 21..24 y 94..98).
    - **Piso 2 (Mezanine / Elevación 4.5m):**
      - Plataforma C-2A: Cols 1..26, Rows 1..29 (13 × 14.5 m = 188.5 m², estiba).
      - Plataforma C-2B: Cols 34..59, Rows 1..25 (13 × 12.5 m = 162.5 m², estiba).
      - Vacío estructural / pasillo central: 4m de ancho abierto sin piso ni estiba (Cols 27..33).
    - **Reglas de Negocio Verificadas:** RN-01 validada con Playwright (admisión exclusiva en cuadrantes de estiba; rechazo automático en pasillos, oficinas, carriles y puertas), persistencia F5 en PostgreSQL 17, navegación bidireccional entre pisos y preservación intacta de almacenes históricos.
    - **Certificación Automatizada Playwright (Exit Code 0):**
      - `tests_playwright_cad_complejo_unico_los_andes.py`: **33/33 escenarios aprobados al 100% (Exit Code 0)**.
      - Capturas generadas: `evidencia_cad_complejo_los_andes_piso1.png` y `evidencia_cad_complejo_los_andes_piso2.png`.
      - Suites de regresión: `tests_playwright_m06_iconografia_filtros.py` (**14/14**) y `tests_playwright_ciclo_completo_ingreso_salida_pdf.py` (**16/16**).


24. **Paridad Operativa Plano & Cuadrantes ↔ Diseñador CAD, Cero Duplicación Entre Pisos y Recuperación de Estiba Superior SC (`HAL-067`, 14/11/2026):**
    - **Paridad de Navegación y UX en `1. Plano & Cuadrantes` (`#v4MapCanvas`):**
      - Autoajuste bidimensional inicial en `1920×1080` (`ratioH=0.93`) y `1366×768` (`ratioH=0.92`).
      - Corrección en `inventario-deposito/page.tsx` de las dependencias `[tabActiva, cargando, almacenActivoId]` en `ResizeObserver` y `handleWheel` más doble `requestAnimationFrame` para zoom centrado en cursor (`drift=0.03` celdas).
      - Paneo sin mutación de selección con `Space` (`e.preventDefault()` en `keydown` y `keyup`), botón central y herramienta Mano (`#v4ToolPan`).
      - Enfoque contextual (`#v4SelectEnfocarZona`), botón `#v4VistaGeneral`, minimapa `#v4Minimap` sincronizado, panel de registro colapsable (`#btnTogglePanelRegistroOp`) y Modo Enfoque (`#btnModoEnfoqueOp`) conservando formulario y celdas seleccionadas.
    - **Eliminación de Duplicación Entre Pisos y Fidelidad Geométrica CAD:**
      - `10` ciclos consecutivos `Piso 1 ↔ Piso 2` verificados sin duplicación de nodos/IDs/celdas en CAD y en Operativo (`20` zonas P1 / `2` zonas P2 invariantes).
      - Preservación de coordenadas continuas `xInicioM`/`yInicioM` en `guardarGrupoModalCad` al editar propiedades sin alterar celdas (evitando redondeo `17.25, 35.0 → 17, 35.5`).
      - Puente `window.__m03` sincronizado en render y limpieza de `?modo=asignar` tras `manejarSubmitIngreso` (`router.replace` + `enAsignacionActiva`) para abrir `.v4-context-card` sobre celdas ocupadas ámbar.
    - **Recuperación Operativa y Certificación de `Franja Superior de Estiba SC`:**
      - Zona operativa independiente en `ALM-LOA-COMPLEJO`: `tipo='estiba'`, `X=17.25..41.75 m`, `Y=35.00..37.20 m`, dimensiones `24,50 × 2,20 m` (`53,90 m²` geométricos, `196` cuadrantes completos de `0,50 m`), independiente de `Franja Maniobra y Giros SC` (`490` celdas) y carriles C/B (`700` celdas c/u) con `0` celdas solapadas y `0` celdas activas PW residuales en PostgreSQL.
    - **Certificación Playwright y Compilación:**
      - `npx tsc --noEmit` en `gestion-operativa-web`: exit code `0`.
      - `tests_playwright_m03_paridad_integral.py`: **67/67 comprobaciones APROBADAS** (`A01–A19`, `B01–B12`, `C01–C12`, `D01–D12`, `E01–E12`, `0` errores de consola), verificando ciclo completo `M06 ↔ M03` (`TEST-PW-HAL067-82253`), ámbar `RGB=214,167,99`, tarjeta GPS, salida parcial/total con PDFs, iconografía Lucide de flujo M06, `0` tarjetas KPI en M06, responsive `1920..390`, tema oscuro/claro, foco por teclado y `prefers-reduced-motion: reduce`.

25. **Skills Profesionales y Transformación Integral UI/UX V07 (`HAL-068`, 15/11/2026):**
    - **Skills Instaladas y Auditadas en `.agents/skills/`:**
      - `ui-ux-pro-max` (`ui-ux-pro-max-cli@2.15.0`, MIT, offline) junto con módulos auxiliares de arquitectura design-system, preservando intactos los skills del workspace (`cad-spatial-interactions`, `playwright-cad-visual-qa`, `warehouse-cad-ux`).
      - `impeccable` (`4.9.1`, Apache-2.0, telemetría y health off, `0` hooks instalados; binario `scripts/bin/` excluido en `.gitignore`).
      - `design-taste-frontend` (`2.5.1`, registrado en `skills-lock.json` SHA-256 `974e1bb8...`; criterios `Operate` adaptados al sistema sin ejecutar hooks de Claude ni CDNs externos).
    - **Especificación y Design System V07:**
      - Creados `PRODUCT.md` y `DESIGN.md` (inventario completo de superficies `ANTES`, tokens corporativos, tipografía local `--ds-font-sans` / `--ds-font-mono`, `tabular-nums`, WCAG 2.2 AA y componentes compartidos).
      - Implementados tokens corporativos Los Andes de América en `gestion-operativa-web/src/app/globals.css` y `tailwind.config.js` (`marino`, `petroleo`, `dorado`, `--color-acento: #0f4c81`, `:focus-visible`, `@media (prefers-reduced-motion: reduce)` conservando baliza GPS) manteniendo inalterada la semántica operativa M03/M06 (`#efb151`, `#2563eb`, flechas Lucide).
      - Creados/extendidos `cabecera-pagina.tsx` (`CabeceraPagina`), `estado-bloque.tsx` (`EstadoVacio`, `EstadoCargaSkeleton`, `EstadoErrorBloque`), `insignia-estado.tsx` (`InsigniaEstadoSemantico`) y `visor-pdf-modal.tsx`.
    - **Refactorización Multi-Módulo y Certificación:**
      - Actualizados `layout.tsx` (breadcrumb contextual, `aria-current='page'`, cierre con `Escape`), `/iniciar-sesion`, `/inicio`, M00–M08 (`/inventario-deposito` sin `animate-bounce` ni `Inter` y `scrollDiff=0px` en Control de Ingresos; `/archivo-documental` con `0` KPIs, tabla completa a `1440px` `scrollDiff=0px` y contraste corregido; `/expedientes-sunat` sin `[ai-color-palette]`) y transversales (`/auditoria` con `svgNoAria=0`, `/notificaciones`, `/configuracion`, `/configuracion/integraciones-ia`, `/perfil`), eliminando cadenas `Sprint 1` / `Sprint 2` en UI.
      - Verificación tras edición final: `npx tsc --noEmit` (`exit 0`), `impeccable.cmd detect gestion-operativa-web/src` (`0` hallazgos), `tests_playwright_ui_ux_v07.py` (**35/35 APROBADOS**, `btn=8.86:1`, `h1=16.61:1`, 7 resoluciones `ov=0`, BD `5` almacenes, `0` errores JS/5xx), `tests_playwright_m03_paridad_integral.py` (**67/67 APROBADOS**) y `tests_playwright_m06_iconografia_filtros.py` (**14/14 APROBADOS**).

26. **Corrección Post UI/UX V07 M03–M06 (`HAL-069`, 16/11/2026):**
    - **Renderizado GPS y Cámara Sincronizada (`IMG1` + `IMG4`):** Eliminación total de capas DOM `.animacion-respiracion-mercancia`, pintado unificado de cuadrantes GPS activos (`#2563eb`) e históricos (`dashed` `#1d4ed8`) directamente dentro de `#v4MapCanvas` con `useLayoutEffect`, `#v4MapCanvas { margin: 0 }` y controlador de cancelación `animacionCamaraRef`. Cámara reactiva GPS (`camaraPendienteOpRef`) con enfoque estricto al lote exacto (`enfocarIngresoGps` sin expandir a la zona completa) y `scrollIntoView` en la ventana del navegador, excluyendo `salida_completa` de `mapaOcupacionNivel` ámbar.
    - **Contornos SC y Minimapa Fijo (`IMG2` + `IMG3`):** Corrección de `Step 4b` en Plano Operativo y Diseñador CAD delimitando los bordes discontinuos dentro del bounding box real de celdas (`inset=2px`, `Estiba Sup. SC` 196 celdas y `Maniobra SC` 490 celdas disjuntas sin desborde). Reubicación de `#cadMinimap` y `#btnToggleMinimap` en `#cadViewportWrap` fuera de `#viewport` y cálculo unificado del rectángulo visible mediante `getBoundingClientRect()` (`#cadMinimapViewport` y `#v4MinimapViewport`).
    - **Acciones M03, Solo Ingreso M06 y Bloqueos Post-Salida Completa (`IMG5` + `IMG6` + `IMG7`):** Conversión de `.row-actions` a 5 iconos Lucide alineados con `sr-only`, `title` y tooltips + modal `#modalHistorialIngresoM03`. Bloqueo UI y backend en M06 para restringir nuevas altas y cambios de tipo únicamente a `ingreso` (`crearExpedienteDocumental` y `actualizarExpedienteDocumental`). Bloqueos transaccionales en `reubicarMercanciaDeposito`, `registrarSalidaDeposito` (con `pg_advisory_xact_lock` compatible con RLS sin `UPDATE`) y `registrarIngresoDeposito` cuando `saldo <= 0` / `salida_completa` (`HTTP 400`), botones deshabilitados en tabla/panel contextual, `?modo=historico` en M06 (en lugar de `?modo=asignar`), refresco previo al cierre en `manejarRegistrarSalida` y preservación íntegra de históricos (`TEST-PW-P01-61641`).
    - **Portales Toast, Anti-Alert y Anti-Race M06 (Sección 11):** Erradicación de todas las llamadas `window.alert()` en `archivo-documental/page.tsx` y `visor-pdf-modal.tsx`; portales `#toasts` y `#toastsM06` sobre `document.body` (`z-index: 9999`, `aria-live="polite"`, botón de cierre, deduplicación y persistencia entre rutas vía `sgo_pending_toast`); secuencia anti-race `fetchExpedientesSeqRef` + `await cargarExpedientes()`.
    - **Verificación tras última edición y aceptación final (`047cb6d`):** `npx tsc --noEmit` API y Web (`exit 0`), `impeccable detect` (`exit 0`, 34 archivos), `tests_playwright_aceptacion_final_hal069.py` (**17/17 APROBADOS**: concurrencia real simultánea de 2 sesiones sobre salidas `40+40/60`, salida total + reubicación y 2 reubicaciones paralelas con `pg_advisory_xact_lock`, precisión SC `53,9 m²` continuos frente a `196` celdas = `49 m²` sin invasión de circulación ni solapes, e inspección visual real `VIS-01..07` con vídeos y traza), `tests_playwright_correcciones_post_v07.py` (**24/24 APROBADOS**, 0 fallidos, `TEST-PW-P01-61641` y `ALM-LOA-COMPLEJO` verificados intactos, 0 `dialog`, 0 console/5xx), `tests_playwright_m03_paridad_integral.py` (**67/67 APROBADOS**), `tests_playwright_ui_ux_v07.py` (**35/35 APROBADOS**) y `tests_playwright_m06_iconografia_filtros.py` (**14/14 APROBADOS**).

27. **Inteligencia Espacial M03, Centro Administrativo Multi-IA y Asistente Logístico «Los Andes» (`HAL-072` V09, 18/11/2026):**
    - **Seguridad Criptográfica IA:** Llave maestra 256-bit generada fuera de Git (`Base_Datos_Gestion_Operativa_v06/secretos/llave-maestra-ia.txt`) y endurecimiento de `CifradoCredencialesUtil` removiendo cualquier secreto hardcoded y fallback de `JWT_SECRET`, añadiendo rotación mediante `SGO_IA_PREVIOUS_MASTER_KEY`.
    - **Inteligencia Espacial M03 (`InteligenciaEspacialService` + UI M03):** Cálculo exacto de los 16 indicadores geométricos CAD vs retícula `0,50 × 0,50 m = 0,25 m²`, diferenciación certificada en `Franja Superior de Estiba SC` (`53,90 m²` CAD vs `49,00 m²` / `196` celdas), algoritmo de búsqueda rectangular continua con rotación y diagnóstico de fragmentación BFS, caché invalidada en ingresos/reubicaciones/salidas/bloqueos, `#v9SpatialMetricsBar` manteniendo `#v4MapCanvas` en `y = 402.4px`, 3 modos de mapa (`Ocupación`, `Disponibilidad`, `Mediciones`), 3 pestañas laterales y herramienta CAD `#modeMeasure` en solo lectura.
    - **Centro Multi-IA y Orquestador `1..N`:** RBAC exclusivo de Administración (excluyendo expresamente `Gerencia` sin rol administrativo y ocultando credenciales/facturación a operadores), flujo transparente en 4 pasos, múltiples API keys por proveedor almacenadas cifradas en bóveda retrocompatible con M06 + propuesta SQL (`propuestas_migracion/20261118_16_propuesta_multi_ia_espacial_v09.sql`), `OrquestadorProveedoresIaService` con mutex, cascada `1..N`, clasificación `429/402/401/404/5xx`, Outbox y recuperación automática de Prioridad `#1` al expirar enfriamiento, 5 pestañas UI y 16 métricas locales con aviso `"Saldo externo no disponible para consulta automática"`.
    - **Asistente Logístico «Los Andes»:** `AsistenteLogisticoModule` con 11 herramientas de solo lectura (RBAC M03/M06 + RLS), guardrails anti-mutación/anti-inyección, diferenciación explícita entre ubicación activa actual e historial post-salida completa y conmutación transparente Modo B ↔ Modo A; integrado en Shell mediante `AsistenteLogisticoDrawer` portalizado con acciones hacia M03, M06 y `VisorPdfModal`.
    - **Certificación:** `tsc --noEmit` API/Web (`exit 0`), `nest build` (`exit 0`), `tests_playwright_v09_inteligencia_espacial_multi_ia.py` (**20/20 APROBADOS**), `tests_playwright_correcciones_post_v07.py` (**24/24 APROBADOS**), `tests_playwright_m06_iconografia_filtros.py` (**14/14 APROBADOS**) y verificación de tarjetas rápidas M06 IA (`SIM-INVALID`, `SIM-QUOTA`, `SIM-VALID` `SIM…••••••••6666`).
