# DESIGN.md — Design System Corporativo V07–V09 (Los Andes de América)

**Versión:** V09 (`HAL-073` Asistente Flotante Global + Conversación Natural y `HAL-072` Inteligencia Espacial M03/Multi-IA sobre tokens V07 y rendimiento V08)
**Fecha:** 19 de noviembre de 2026
**Modo Dominante:** `Operate` (Interfaces empresariales WMS, CAD y gestión operativa de alta densidad y claridad)
**Skills Coordinadas:** `ui-ux-pro-max` (`2.15.0`), `impeccable` (`4.9.1`, sin hooks ni telemetría) y `design-taste-frontend` (`2.5.1` adaptada a WMS empresarial)

---

## 1. Inventario Real de Superficies y Auditoría UX Inicial ("ANTES")

Auditoría ejecutada con Chromium real (`1440×900`, `capturar_antes.py`) y análisis estático `.agents/skills/impeccable/scripts/impeccable.cmd detect gestion-operativa-web/src` sobre las pantallas activas el 15/11/2026:

| Módulo | Pantalla / Archivo | Problema UX Detectado | Severidad | Componente / Línea Responsable | Solución V07 |
|---|---|---|---|---|---|
| **Global Shell** | `src/app/(sistema)/layout.tsx` | Ausencia de breadcrumb contextual en la cabecera superior; enlaces del sidebar sin `aria-current="page"`; etiqueta muerta `Sprint 1` / `Sprint 2` en badges del menú; `"Depósito e Inventar..."` truncado al faltar espacio; menús desplegables de avisos/usuario no se cierran con `Escape`. | Alta | `LayoutSistema` (`layout.tsx`) | Incorporar breadcrumb contextual `[data-testid="shell-context-breadcrumb"]`, `aria-current="page"`, badges limpios (`M00`–`M08` operativo vs pendiente), identidad marina/petróleo con filo dorado y cierre de popovers con `Escape`. |
| **Inicio** | `src/app/(sistema)/inicio/page.tsx` | Banner genérico con gradiente azul-índigo y texto obsoleto `"Sprint 1 Activo"`; badges `"M05 · SIGUIENTE SPRINT"`; loader tipo spinner centrado en lugar de skeleton; falta jerarquía corporativa Los Andes. | Alta | `PaginaInicio` (`inicio/page.tsx`) | Banner institucional en azul marino/petróleo con acento dorado controlado, copy operativo real sin referencias a sprints, tarjetas uniformes con `EstadoCargaSkeleton` y `tabular-nums`. |
| **Design Tokens** | `src/app/globals.css`, `tailwind.config.js` | Paleta genérica `#2563eb` / `indigo` sin tokens corporativos Los Andes (azul marino, petróleo, dorado controlado); falta de clase utilitaria `.ds-tabular`, foco `:focus-visible` estandarizado y regla integral `prefers-reduced-motion`. | Alta | `:root`, `.dark`, `tailwind.config.js` | Definir tokens semánticos `--ds-*` y corporativos (`marino`, `petroleo`, `dorado`), utilidades `.ds-tabular`, `.ds-card`, `.ds-focus-ring` y soporte completo claro/oscuro y movimiento reducido. |
| **Componentes Comunes** | `src/compartido/componentes/` | Cada módulo duplicaba cabeceras `<h1>` con estilos, tamaños de icono y badges incompatibles (`M00` verde, `M01` azul, `M02` índigo, `M04` `M04 · Sprint 1` envuelto en 2 líneas, `M05` violeta/índigo, `M06` sin badge), además de estados vacíos y skeletons heterogéneos. | Alta | Páginas individuales (`page.tsx` M00–M06, transversales) | Crear `CabeceraPagina`, `EstadoVacio`, `EstadoCargaSkeleton`, `EstadoErrorBloque` e `InsigniaEstadoSemantico` con props tipadas y cero hardcoding de negocio. |
| **M03 Depósito** | `src/app/(sistema)/inventario-deposito/page.tsx` | 1) Detectado por Impeccable `[overused-font]`: `font-family: Inter` en `.app-m03-container` desalineado del resto de módulos. 2) Detectado por Impeccable `[bounce-easing]`: `animate-bounce` en líneas 4783 y 9955. 3) Tabla de Control de Ingresos recorta botón derecho (`S...`) a 1440px. 4) Falta `tabular-nums` en métricas/celdas y foco `:focus-visible` en controles CAD/Operativos. | Alta | `inventario-deposito/page.tsx` (CSS `<style jsx global>` y JSX de control/tabla) | Unificar familia tipográfica `--ds-font-sans`, sustituir `animate-bounce` por transición suave compatible con `prefers-reduced-motion`, añadir `:focus-visible`, `tabular-nums` y ajustar espaciado horizontal de `.v4-table` sin tocar canvas ni selectores. |
| **M06 Archivo** | `src/app/(sistema)/archivo-documental/page.tsx`, `visor-pdf-modal.tsx` | 1) A `1440×900`, la tabla oculta/recorta horizontalmente las columnas `PDF` y `ACCIONES` por padding excesivo y texto largo sin truncamiento controlado. 2) Detectado por Impeccable `[gray-on-color]`: `text-slate-500 on bg-blue-950` en líneas `archivo-documental/page.tsx:3284` y `visor-pdf-modal.tsx:499`. 3) `svgButtonsNoAria: 2` (botones de cierre de alertas sin `aria-label`). 4) Falta cabecera homogénea con badge `M06`. | Crítica | `archivo-documental/page.tsx`, `visor-pdf-modal.tsx` | Integrar `CabeceraPagina` (M06, conservando **`0` tarjetas KPI**), compactar columnas de tabla para mostrar `FLUJO..ACCIONES` completas a `1440px`, corregir contraste en `bg-blue-950` (`text-blue-200`), agregar `aria-label` a botones icono y aplicar `tabular-nums`. |
| **M05 Expedientes** | `src/app/(sistema)/expedientes-sunat/page.tsx` | Detectado por Impeccable `[ai-color-palette]`: uso de `text-indigo-600/400` y botón violeta/índigo `+ Aperturar Expediente` + badge `"M05 · Sprint 2"`. | Media | `expedientes-sunat/page.tsx` | Unificar con `CabeceraPagina` (código `M05`, variante petróleo/marino), botones corporativos y `tabular-nums` en plazos y números de expediente. |
| **M04 Acceso** | `src/app/(sistema)/acceso-deposito/page.tsx` | Badge `"M04 · Sprint 1"` se partía en dos líneas de altura (`M04 · Sprint` / `1`), botón principal verde inconsistente con jerarquía de acción primaria del módulo. | Media | `acceso-deposito/page.tsx` | Migrar a `CabeceraPagina` (`M04`), unificar selector de almacén, tarjetas KPI de garita y botones semánticos. |
| **M00 / M01 / M02** | `ingresos-egresos/page.tsx`, `gastos-usuarios/page.tsx`, `asistencia/page.tsx` | Tres paletas primarias distintas para pestañas activas y botones primarios (verde M00, azul M01, índigo M02); ausencia de `role="tablist"` unificado y `tabular-nums` parcial. | Media | Páginas M00, M01 y M02 | Migrar cabeceras a `CabeceraPagina`, unificar colores de sistema con tokens corporativos y `tabular-nums` en monedas/fechas/horas. |
| **Auditoría / Config / M07-M08** | `auditoria/page.tsx`, `configuracion/page.tsx`, `pendientes/*`, `iniciar-sesion/page.tsx` | En `/auditoria`, `svgButtonsNoAria: 2` y diffs JSON sin foco/contraste uniforme; en `/configuracion`, chip `Vista dedicada Integraciones IA` con estilo índigo y leyenda estática de migraciones; en `Login` y `M07/M08`, acentos azules/ámbar básicos sin sello institucional Los Andes. | Media | Páginas transversales, Login y Pendientes | Incorporar `CabeceraPagina`, `aria-label` faltantes, visor JSONB accesible, acentos azul marino/petróleo/dorado y estados de carga claros. |

---

## 2. Identidad Visual y Design Tokens Corporativos V07

### 2.1 Paleta Corporativa Los Andes de América

| Token CSS | Valor Modo Claro | Valor Modo Oscuro | Rol Semántico |
|---|---|---|---|
| `--ds-navy-950` / `--ds-navy-900` | `#0a1424` / `#0f1d35` | `#060d18` / `#0b1628` | Superficies de autoridad ejecutiva, sellos institucionales y encabezados de reloj/resumen. |
| `--ds-petroleo-700` / `--ds-petroleo-600` | `#0c4a6e` / `#0e5f87` | `#0284c7` / `#38bdf8` | Identidad primaria corporativa: badges de módulo `M00`–`M08`, indicadores activos y enlaces técnicos. |
| `--color-acento` / `--color-acento-hover` | `#0f4c81` / `#0a3958` | `#2563eb` / `#3b82f6` | Botones primarios, anillos de selección activa y acciones principales (`>= 4.5:1` con texto blanco). |
| `--ds-dorado-600` / `--ds-dorado-400` | `#b45309` / `#d97706` | `#f59e0b` / `#fbbf24` | Acento corporativo controlado (filetes finos `2px`, insignias de estado pendiente M07/M08). |
| `--ds-superficie-sutil` / `--color-borde` | `#f8fafc` / `#cbd5e1` | `#0f172a` / `#334155` | Capas neutras diferenciadas entre canvas de fondo, sidebar, tarjeta y tabla. |
| **Semántica Logística Intacta** | Ingreso `#16a34a`, Parcial `#f59e0b`, Completa `#dc2626`, Estiba `#efb151`, GPS `#2563eb` | Igual / alto contraste | **Inalterable** por regla de dominio M03 y M06. |

### 2.2 Tipografía y Reglas de Densidad (`Operate Mode`)

- **Fuente Base (`--ds-font-sans`):** `'Segoe UI Variable', 'Segoe UI', 'Liberation Sans', -apple-system, BlinkMacSystemFont, sans-serif` (disponibilidad local garantizada sin dependencias externas ni uso genérico de `Inter`/`Roboto`).
- **Fuente Monoespaciada (`--ds-font-mono`):** `'Cascadia Mono', 'Consolas', ui-monospace, SFMono-Regular, monospace` para códigos de expediente, RUC, coordenadas de cuadrante (`F73-C56`), hashes SHA-256 y diffs JSONB.
- **Numerales Tabulares (`.ds-tabular`):** `font-variant-numeric: tabular-nums` obligatorio en toda celda numérica, importe monetario (`S/.`, `$`), fecha, hora, escala CAD (`%`, `m`, `m²`) y paginación.

### 2.3 Accesibilidad WCAG 2.2 AA y Movimiento Reducido

- **Foco visible:** `outline: 2px solid var(--color-ring); outline-offset: 2px;` vía `:focus-visible` en botones, enlaces, tabs, inputs y selects.
- **Objetivos interactivos:** Área táctil cómoda (`>= 32px` en tablas densas desktop con espaciado mínimo `24px`, `>= 40px–44px` en navegación móvil).
- **No depender solo del color:** Todo estado semántico (`InsigniaEstadoSemantico`, flujo M06, auditoría) combina icono + texto o `aria-label`/`title` explícito.
- **Movimiento reducido:** `@media (prefers-reduced-motion: reduce)` reduce duraciones no esenciales manteniendo cambios de estado visibles e instantáneos (sin ocultar elementos).

---

## 3. Catálogo de Componentes Compartidos V07

1. `CabeceraPagina` (`src/compartido/componentes/cabecera-pagina.tsx`): Encabezado homogéneo con insignia de módulo, breadcrumbs, título `<h1>`, subtítulo, estado opcional y barra de acciones responsive.
2. `EstadoVacio`, `EstadoCargaSkeleton`, `EstadoErrorBloque` (`src/compartido/componentes/estado-bloque.tsx`): Estados consistentes sin datos simulados ante carga, listas vacías reales o error de API con botón de reintento.
3. `InsigniaEstadoOperacion` e `InsigniaEstadoSemantico` (`src/compartido/componentes/insignia-estado.tsx`): Insignia de estado transaccional M03 preservada al 100% + componente `StatusBadge` semántico transversal (`exito`, `advertencia`, `error`, `info`, `neutro`, `petroleo`, `dorado`).
4. `VisorPdfModal` (`src/compartido/componentes/visor-pdf-modal.tsx`): Visor embebido inmutable con contraste corregido en barras oscuras.

---

## 4. Directrices de Rendimiento y Ergonomía Espacial V08 (HAL-070)

1. **Ergonomía Vertical y Visibilidad Above-the-Fold:**
   - Todo visor espacial complejo (M03 Plano Operativo `#v4MapCanvas` y Diseñador CAD `#floorCanvas`) debe posicionar su borde superior por encima de los `420px` en pantallas desktop estándar (`1920×1080` y `1366×768`).
   - Evitar cabeceras y márgenes verticales redundantes que empujen la mesa de trabajo principal fuera del fold (en 1366×768, el área del mapa sobre el fold se incrementó de 7.3% a 47.8%).
2. **Desacople de Animaciones DOM vs Estado React:**
   - Indicadores de posición de cámara en minimapa (`#v4MinimapViewport`, `#cadMinimapViewport`) se sincronizan directamente en el DOM mediante `requestAnimationFrame`, evitando disparar re-renders React en cada evento de scroll del lienzo.
3. **Caché Estática Offscreen y Batching Gráfico:**
   - Capas base estáticas (malla de rejilla, zonas configuradas de piso) se dibujan en canvas offscreen independientes (`cacheBaseOpRef`, `cacheBaseCadRef`) trazando caminos únicos consolidados (`beginPath()` con `COLS+1` verticales y `ROWS+1` horizontales).
   - El renderizado interactivo transfiere la capa base mediante `ctx.drawImage` (< 1 ms), reservando el repintado dinámico exclusivamente para capas transitorias (selección por arrastre, hover y pulso GPS).
4. **Consultas Espaciales $O(1)$ con Bitmasks:**
   - La validación de pertenencia de cuadrantes a polígonos de estiba permitidos utiliza un bitmask plano precalculado `celdasPermitidasNivel: Uint8Array` (`celdasPermitidasNivel[i] === 1`), sustituyendo chequeos geométricos iterativos $O(N)$ sobre 16,756 celdas por frame.
5. **Debounce y Persistencia DOM en Tablas Operativas:**
   - Inputs de búsqueda en tablas densas (M06) incorporan debounce de `180 ms` para suprimir ráfagas de red durante el tecleo humano (reducción de 7 a 1 peticiones).
   - Durante la recarga de filtros, la tabla permanece montada con feedback de atenuación (`opacity-65 pointer-events-none`) para evitar saltos o desmontajes DOM (`tableDetach=0`).

---

## 5. Directrices Espaciales, Centro Multi-IA y Asistente Flotante Global V09 (`HAL-072` + `HAL-073`)

1. **M03 Inteligencia Espacial Sobre Pliegue (`<= 420px`) y Holgura Inferior:**
   - La barra compacta `#v9SpatialMetricsBar` (`.v9-metrics-bar`) reemplaza notas redundantes sin expandir cabeceras ni empujar el lienzo `#v4MapCanvas` (verificado en `y = 402.4px` a `1440×900`).
   - `.v4-intake-panel` incorpora holgura inferior (`padding-bottom: 64px` y `.v4-form-actions` alineado a `flex-start`) para evitar cualquier colisión visual entre `#v4SubmitIngreso` y el lanzador flotante global del ángulo inferior derecho.
   - `#v9MapModeSelector` ofrece tres capas livianas (`Ocupación` ámbar `#efb151`, `Disponibilidad` verde/ámbar, `Mediciones` con cotas de zonas y medición libre CAD `#modeMeasure`) conservando el caché estático offscreen de V08.
   - Panel lateral organizado en 3 pestañas (`#tabSideRegistro`, `#tabSideCapacidad`, `#tabSideBuscador`) con comparativa explícita entre modelo geométrico CAD continuo y malla operativa `0,25 m²` (`53,9 m²` vs `49 m² / 196` celdas en `Franja Superior de Estiba SC`).
2. **Centro Administrativo Multi-IA (`/configuracion/integraciones-ia`):**
   - Organización en 5 pestañas (`Proveedores y API Keys`, `Modelos`, `Prioridades y Failover`, `Límites y Consumo` con 16 indicadores + aviso explícito `"Saldo externo no disponible para consulta automática"`, y `Registro y Auditoría`) sincronizadas en una fuente única con las 3 tarjetas rápidas compatibles con M06 (`ámbitos: Asistente Logístico + M06`).
   - Bloqueo visual (`alerta-solo-admin-ia`) y HTTP `403` absoluto para cualquier rol distinto de Administración (incluyendo Operadores y `Gerencia` sin rol administrativo).
3. **Asistente Flotante Global «Los Andes» (`AsistenteLogisticoDrawer`, `HAL-073`):**
   - Montado una sola vez en `(sistema)/layout.tsx` (fuera de `<header>` y oculto en `/iniciar-sesion`) en posición fija inferior derecha (`[data-testid="btn-abrir-asistente"]`, `id="btnAbrirAsistenteLosAndes"`).
   - **Cuatro estados definidos y modificación de tamaño:** `cerrado` (botón pill minimalista), `abierto` (ventana flotante desktop redimensionable entre `Compacto` `360×480 px` `S`, `Estándar` `400×600 px` `M`, `Ampliado` `540×720 px` `L` sujeto al viewport mediante botones rápidos `[data-testid="btn-tamano-compacto"|"estandar"|"ampliado"]`, botón de cabecera `[data-testid="btn-cambiar-tamano-asistente"]` y arrastre libre desde la esquina superior izquierda `[data-testid="handle-resize-asistente"]`, más bottom sheet responsivo sin overflow en móvil `390×844`), `minimizado` (burbuja compacta con píldora `IA Activa` / `Local` conservando historial y ancho del plano M03 `diff=0px`), y `cargando` (indicador sutil `[data-testid="indicador-carga-asistente"]` con cancelación segura vía `AbortController` `[data-testid="btn-cancelar-consulta-asistente"]`).
   - **Indicador de modelo IA en uso, estado activo/inactivo y transparencia por mensaje:** Debajo de la cabecera se presenta `[data-testid="barra-estado-modelo-ia"]` con la insignia `[data-testid="badge-estado-ia-activa"]` (`IA Activa` en verde cuando existe credencial operativa o `IA Inactiva · Respaldo local` / `IA Inactiva · Modo local` en ámbar/neutro) junto al nombre explícito `[data-testid="texto-modelo-ia-en-uso"]` actualizado automáticamente tras cada consulta (`cargarEstado()`). Cada respuesta incluye `[data-testid="badge-proveedor-modelo-mensaje"]` (`Google Gemini · <modelo>`, `OpenAI · <modelo> — Recuperación automática desde prioridad 1`, o `Consulta local · Sin IA externa` con motivo sanitizado en respaldo), bloque colapsable `<details>` para desgloses de capacidad sin saturar el flujo conversacional, accesibilidad teclado (`Enter` envía, `Shift+Enter` nueva línea, `Escape` cierra y devuelve foco) y sincronización `sgo-m03-contexto` hacia plano M03, expediente M06 y `VisorPdfModal`.
