# DOCUMENTO MAESTRO UNIFICADO — M03 DEPÓSITO E INVENTARIO · IMPLEMENTACIÓN V05 CON FIDELIDAD VISUAL Y OPERATIVA

**Proyecto:** LOS ANDES DE AMÉRICA — Sistema de Gestión Operativa.  
**Edición consolidada:** 2.0 · 19 de octubre de 2026.  
**Objetivo:** implementar en Next.js/NestJS/PostgreSQL la experiencia completa del HTML V05, sin alterar su aspecto ni perder su movilidad, interacciones y funcionalidades, e incorporar las operaciones empresariales indispensables detectadas en la auditoría **dentro de la misma interfaz**.  
**Fuentes incorporadas, sin recortes:** especificación maestra original V05 y análisis complementario de omisiones; el **HTML literal completo** se conserva en el Anexo A de la especificación original incluida a continuación.  
**Estatus:** instrucciones para implementación futura. El prototipo HTML y la auditoría estática no certifican persistencia real ni pruebas de producción.

> **MANDATO EJECUTIVO VINCULANTE.** Reproduce la V05 con **fidelidad visual, interactividad y funcionalidad**, no la rehagas "inspirándote" en ella. Mantén idéntica la experiencia de sus componentes: el usuario debe reconocer cada botón, panel, tab, mapa, modal, animación y operación. Integra requisitos operativos faltantes **en los flujos existentes**, sin convertir el M03 en un ERP distinto. La arquitectura interna sí puede evolucionar: el HTML de demostración NO es el almacenamiento del sistema real.

## A. Jerarquía de decisiones y reglas para resolver contradicciones

1. **Interfaz aprobada: HTML V05 literal del Anexo A.** Máxima prioridad para orden de las tres pestañas, presentación visual, posición de elementos, navegación, controles, gestos, capas, contorno, colores y comportamiento observable. **No copiar interfaces antiguas de M03 si contradicen V05.**
2. **Necesidades operativas: análisis complementario íntegro de este documento.** Prioridad para movimientos reales, saldos, capacidad, integridad, trazabilidad, documentos M06 y datos; las mejoras **no autorizan agregar pestañas o paneles permanentes que alteren V05**.
3. **Tecnología y realidad de datos: HEAD del repositorio + esquema PostgreSQL existente.** Prioridad para identificar contratos reales, autenticación, roles, tablas, auditoría e integraciones; reusar internamente lo sólido y migrar lo incompatible. No copiar JavaScript de demo como persistencia.
4. **Ante conflicto interfaz vs modelo de negocio:** mantener la apariencia e interacciones V05 siempre que sea seguro y técnicamente viable; incorporar reglas de negocio en validaciones, servicios o diálogos contextuales. **Nunca mantener una acción de demo que finja éxito**: reemplazar el mensaje/resultado por el de confirmación real respetando presentación y comportamiento.
5. **Ante conflicto entre límites del HTML y los requisitos de almacenes reales:** preservar la escala, el lenguaje visual y valores predeterminados V05, **pero parametrizar las restricciones técnicas comprobadas** y justificar límites de rendimiento/capacidad. No bloquear almacenes de >40 m, más de 8 pisos o nueva granularidad solo porque el prototipo los limita; tampoco afirmar soporte ilimitado sin medirlo.
6. **Ante operaciones destructivas en BD:** respaldar y probar recuperación, inventariar dependencias, migrar en entorno de desarrollo y solicitar autorización explícita **antes de borrar/modificar datos operativos o históricos**. Está permitida la limpieza segura de datos de prueba identificados con certeza.
7. **Fuentes históricas:** cuando una instrucción antigua del texto original diga "conservar la UI antigua" en sentido genérico, se entenderá como **conservar la integración técnica esencial y M06**, pero **sustituir la interfaz** por la V05. Conservar el modelo contable de M03 tras la nueva UI.

## B. Contrato de paridad visual e interacción: qué NO puede cambiar el agente

### B.1. Apariencia vinculante y organización global

- Mantener cabecera, tipografía, iconografía, densidad visual, colores, sombras, radios, espaciados, bordes y comportamiento adaptable del HTML V05. Extraer la hoja CSS de la fuente y mapear sus tokens reales a los componentes Next/React, sin introducir una segunda biblioteca visual incompatible. La identidad cromática registrada en la demo usa, entre otras, `--navy:#142340`, `--blue:#2863e6`, `--background:#f3f6fc`, `--surface:#fff`; estos son **valores de referencia reales**, no un tema alternativo inventado.
- Mantener barra global de selección de almacén, badge de pisos, conteo de almacenes, botón **«＋ Nuevo Almacén»** y **«Editar datos»**, encima de las tres pestañas.
- Conservar exactamente los nombres, secuencia y responsabilidades: **1. Plano & Cuadrantes** (mapa + formulario lateral de ingreso), **2. Control de Ingresos** (consulta simple con tabla y «Ubicar en plano»), **3. Diseñador CAD & Medidas** (editor de planta, cuadrantes, zonas y pisos).
- Mantener las reglas responsivas/fluidez observables; el HTML cuenta con múltiples puntos de adaptación CSS. Probar resoluciones de escritorio y móvil reales, sin esconder funciones por completo en pantallas pequeñas.
- Mantener ventanas y estados de foco, validación en el lugar, feedback de operaciones y navegación entre pestañas. No crear nuevas rutas independientes para gestos ya resueltos por la UI.
- Los ejemplos iniciales y textos «Simular registro» son de **demostración**. En producción se sustituyen solo por el estado real/«Registrar ingreso» y datos reales, sin cambiar la ubicación, tamaño o naturaleza del botón y panel.

### B.2. Inventario exacto de controles e interacciones del HTML V05

| Lugar que debe permanecer | Controles/elementos reales presentes en V05 | Comportamiento que debe mantenerse |
|---|---|---|
| Barra global | `warehousePicker`, `warehouseNew`, `warehouseEdit`, `warehouseFloorsBadge`, `warehouseTotal` | Elegir/crear/editar almacenes; todo el contexto de las tres pestañas cambia sin mezclar datos. |
| Navegación | `tabView`, `tabIngresos`, `tabCAD` | Siempre **tres** pestañas; conserva el tab activo y acceso lógico a su contexto. |
| Vista 1: plano | `v4Level`, `v4ZoomMinus`, `v4ZoomPlus`, `v4ZoomFit`, `v4GoCAD`, `v4MapCanvas`, `v5GhostOp` | Cambiar piso; seleccionar celdas de estiba, ajustar zoom, saltar al CAD; fantasma inferior NO interactivo. |
| Vista 1: panel lateral de registro | `v4Doc`, `v4Ingreso`, `v4Manifiesto`, `v4Producto`, `v4Cliente`, `v4Cantidad`, `v4Unidad`, `v4AreaName`, `v4Count`, `v4CellTags`, `v4Clear`, `v4RegistroForm` | Seleccionar ubicación en mapa y registrar en el **mismo panel lateral**; vincular M06 con documento REAL; mostrar feedback solo después de confirmación API. |
| Vista 2: consulta | `v4Search`, `v4TotalRegistros`, `v4Rows`, acción `Ubicar en plano` | Tabla directa de ingresos y búsqueda; localización exacta en el plano; sin Kardex/Maestros/Bloqueos ni formularios de ingreso duplicados. |
| Vista 3: CAD, herramientas | `modeRect`, `modeBrush`, `modePan`, `clearSelect`, `undoBtn`, `redoBtn`, `resetBtn`, `exportBtn` | Rectángulo, pincel, arrastre de vista, selección, historial deshacer/rehacer, exportar; los botones de «ejemplo» no deben borrar producción. |
| Vista 3: niveles y zoom | `levelSelect`, `v5NewFloor`, `v5EditFloor`, `zoomMinus`, `zoomPlus`, `zoomFit`, `v5GhostCad`, `v5GhostAmount`, `v5FloorGuide` | Pisos propios del almacén, creación/edición, fantasma inferior con opacidad regulable, zoom y orientación espacial consistentes. |
| Vista 3: lienzo y reglas | `floorCanvas`, `viewport`, `warehouseRulerX`, `warehouseRulerY`, `coordinateLabel`, `totalMetric`, `groupMetric`, `assignedMetric`, `freeMetric` | Contorno negro real, celdas dentro del polígono, regla métrica, coordenadas y estadísticas correctas; no envolver L/T en un rectángulo falso. |
| Vista 3: inspector y capas | `selectionInspector`, `selectedMetric`, `createBtn`, `groupInspector`, `editBtn`, `deleteBtn`, `layersList`, `showAllLayers` | Primero seleccionar/pintar y después asignar función, inspeccionar/editar/liberar; gestión y visibilidad de capas. |
| Modal de agrupación | `groupName`, `groupType`, `groupLevel`, `groupCellCount`, `groupSurface`, `groupNotes`, `submitGroup` | Mismos campos, previsualización de superficie y confirmación; tipo definido después de seleccionar las celdas. |
| Modal de almacén | `warehouseName`, `warehouseCode`, cinco radio de forma, `warehouseWidth`, `warehouseLength`, `warehouseFloorCount`, `warehouseVertices`, `warehouseSave`, `warehouseDelete` | Alta/edición con forma real rectangular/L/T/trapecio/polígono libre, ancho/largo y cantidad inicial de pisos; baja controlada según dependencias. |
| Modal de piso | `v5FloorName`, `v5FloorInset`, `v5FloorHeight`, `v5FloorSave`, `v5DeleteFloor` | Crear/administrar pisos: contorno propio, retiro del perímetro, nombre y altura; proteger pisos ocupados/históricos. |

Tipos definidos en `TYPES` de la V05 (con su color e icono correspondientes): **estiba, pasillo/circulación, área bloqueada, puerta/rampa, recepción/despacho, área de maniobra, servicios/oficina**. No eliminarlos ni convertirlos en objetos CAD flotantes; permitir ampliación sin alterar el menú por defecto.

### B.3. Igualdad de movilidad y experiencia de uso

- **Gestos:** selección rectangular, pincel continuo, arrastre para mover la vista, zoom con botones/ajustar, comportamiento previsible de pointer/mouse/táctil, deselección, definición de zona posterior a selección; misma orientación de los controles y el mapa. La adaptación a móvil puede usar controles equivalentes accesibles, pero sin pérdida de herramientas.
- **Geometría:** borde exterior negro sigue el **polígono real**, no un rectángulo con celdas bloqueadas; celda fuera de huella no aparece como parte del almacén. La cuadrícula permanece alineada con métricas y regla espacial.
- **Pisos:** al seleccionar segundo/tercer piso, el plano inferior aparece **difuminado y alineado** bajo el activo; el inferior no recibe clics ni eventos, aunque sea visible. Mantener casilla de visualización y regulador de intensidad. La referencia del inmediatamente inferior (`n-1`) es comportamiento V05 por defecto; ofrecer capas múltiples *solo si se justifica y sin alterar la vista inicial*.
- **Agrupaciones:** al pintar y seleccionar celdas, conservar vista previa, inspector, delimitación visual, colores, capas ocultables y ficha de propiedades. La selección y su función no deben confundirse con el hecho de tener saldo de mercancía.
- **Multi-almacén:** selector global cambia almacén, dimensiones, niveles, zonas, registros y consulta. Deshacer/rehacer y selección no deben afectar otro almacén o piso.
- **Estados UI:** sin seleccionar / selección activa / edición grupo / vista solo lectura / borrador sin guardar / guardando / guardado confirmado / conflicto / error. Los nuevos estados necesarios se expresan siguiendo los estilos V05, sin paneles administrativos paralelos.

### B.4. Lo que sí puede cambiarse respecto al prototipo y por qué

- `localStorage`, arreglos de ejemplo, datos demostrativos, `uid()` pseudoaleatorio, botones de simulación, reset ficticio y confirmaciones locales pasan a API+PostgreSQL con IDs y auditoría reales. Reemplazar «Simular registro del ingreso» por «Registrar ingreso» en **el mismo lugar y estilo**.
- `METERS=0.5` (resolución inicial V05), `min=5/max=40` metros de sus controles, selector inicial de 1–6 pisos y restricción de crear 8 pisos son **límites observados de la demo**. Mantener 0,5 m como valor inicial visual, si aplica, pero la resolución y extensiones deben parametrizarse y justificarse según dimensiones reales, latencia, densidad de celdas y seguridad geométrica.
- Si la grilla crece, optimizar render (canvas/SVG/WebGL/tiles/virtualización, según medición) preservando **la misma apariencia visible, precisión de selección, colores, zoom y fluidez**. No elegir una tecnología por moda, y no fingir que el rendimiento será ilimitado.
- Si se necesita un estado de guardado/publicación del plano, adjuntarlo al flujo de acciones de la cabecera/editor sin reemplazar los controles existentes; deshacer/rehacer solo revierte cambios pendientes del **plano**, no movimientos de stock ya confirmados.
- Si algún campo nuevo es obligatorio (ubicación real, M06, capacidad, etc.), integrarlo progresivamente en un desplegable, selector/modal contextual o validación dentro del **panel lateral ya existente**, preservando su jerarquía visual. Evitar ampliar permanentemente el formulario con campos ajenos al proceso.

## C. Integrar las funcionalidades omitidas SIN alterar las tres vistas

**Regla: la extensión funcional es de fondo; no una nueva navegación.** Las operaciones de inventario se implementan aprovechando servicios/repositorios/SQL M03 existentes y se exponen solo cuando hacen falta, de modo contextual.

| Funcionalidad necesaria | Dónde aparece al usuario y cómo evitar complicar M03 | Qué debe resolver internamente |
|---|---|---|
| Ingreso con vínculo M06 | Pestaña 1, campo documental existente y selector contextual/autocompletado | ID real documento/expediente, permisos, organización, inexistencia de duplicados; entrada física independiente del estado documental. |
| Distribución de un ingreso en varias celdas | Mapa y panel lateral de pestaña 1 (mantener selección y chips) | Suma exacta de cantidades distribuidas por ubicación, partida, unidad, superficie/capacidad. |
| Disponibilidad y capacidad | Leyenda/inspector/estado de selección ya existentes | No asignar pasillos/puertas, zona bloqueada, nivel incorrecto, ubicación inexistente o espacio insuficiente; no inferir bultos = celdas. |
| Salida parcial o total | **Acción contextual en el detalle de un registro ya seleccionado en la tabla**, sin pestaña o tabla adicional fija | Movimiento de salida, saldo, liberación/reducción de ocupación, vínculo histórico. |
| Traslado entre zonas/pisos/almacenes | Acción contextual desde detalle de un ingreso/ubicación, y selección destino usando mapa existente | Movimiento atómico origen/destino con permisos, capacidad, concurrencia, auditoría; no recrear ingreso falso. |
| Corrección/anulación | Acción contextual visible solo con permiso, en detalle de registro; confirmar motivo | Corrección controlada y asientos compensatorios sin alterar historial. |
| Cambios geométricos y publicación | Pestaña 3 CAD, modales/estados compatibles con V05 | Validación, versiones borrador/publicado, bloqueo de modificaciones que invaden ocupación o rompen documentos. |
| Historial y trazabilidad | Ficha contextual de ingreso o área; no Kardex como subpestaña | Mostrar eventos históricos reales, autor/fecha/ID, saldo y ubicación actual. |
| Reconciliación y concurrencia | Backend, tests y advertencias de conflicto con estilo V05 | Evitar stock fantasma/duplicado y doble asignación; rechazar si el plano o ubicación cambió. |
| Baja segura de almacén/piso | Mismos modales «Editar datos» / «Gestionar piso» | Preservar histórico, versiones y documentos M06; archivar si no puede borrarse físicamente. |

**Criterio UX obligatorio:** al abrir cualquiera de las tres pestañas, **su pantalla inicial debe parecerse esencialmente al HTML V05**, no presentar una cuadrícula de menús nuevos. Las operaciones adicionales solo deben aparecer por acción de usuario o una advertencia realmente pertinente. No imponer trabajo documental avanzado dentro de la vista 2.

## D. Requisitos de integración técnica y gobierno del desarrollo

1. **Reemplazar la interfaz M03 anterior por V05 en todas las rutas de acceso a M03**, sin alterar las funciones centrales de inventario y sin perder la integración M03↔M06. Antes de retirar código, identificar consumidores y pruebas. Evitar dos editores divergentes.
2. **Migraciones si son necesarias:** estudiar `almacenes`, `niveles_edificio`, `niveles_planos`, `versiones_planos`, `zonas`, `ubicaciones`, `partidas_mercancia`, `movimientos_inventario`, asientos, auditoría y M06; ampliar esquema sin duplicar entidades ni transformar referencias históricas de forma destructiva. Actualizar manifiesto, hashes, instantánea SQL, diccionario, contratos DTO, APIs y documentación. Resolver discrepancias de migración 11 si persisten en HEAD.
3. **Limpieza posterior controlada:** inventariar registros temporales reales, datos de ejemplo y objetos obsoletos; ejecutar primero simulación/reportes de alcance (`dry run`) y copias verificadas; limpiar desarrollo de manera reversible. Para registros productivos o históricos, requerir aprobación explícita: **nunca `TRUNCATE` indiscriminado**, nunca pérdida de información por adaptar el diseño.
4. **Arquitectura:** frontend en componentes cohesivos, canvas interactivo fiel, backend transaccional, PostgreSQL como fuente de verdad, servicios de dominio, estados optimistas/versionados, idempotencia y auditoría. El prototipo no implementa la seguridad/roles del servidor, así que no se copia directamente como capa de persistencia.
5. **Validación:** capturas comparativas lado a lado (HTML V05 y producción) **en los mismos tamaños y estados**; test interactivo de todos los controles, transiciones, cambio de almacén/piso, selección, capas, deshacer/rehacer y ventanas. Reportar desviaciones píxel/estilo/flujo y corregir; no declarar «idéntico» solo porque el JSX compile.
6. **Pruebas negocio:** creación multi-almacén, contorno L/T/trapecio/personalizado, pisos fantasma, altas reales, salidas parciales, traslados, M06, auditoría, aislamiento, concurrencia, recarga y rechazo de errores sin falso éxito.
7. **Git y documentación:** rama de trabajo por módulo en cada repositorio afectado; commits atómicos por hito comprobable; migraciones incluidas y trazadas; no forzar merges; `AGENTS.md`, `HANDOFF.md`, `estado-implementacion.md`, `matriz-trazabilidad.md`, `registro-hallazgos.md`, documentación de M03/M06, esquema y pruebas actualizados junto al código. Toda evidencia de prueba debe corresponder a ejecución real y especificar entorno.
8. **Despliegue y limpieza:** evitar limpiar datos reales sin copia/restauración ensayada; no subir secretos ni credenciales. Mantener plan de rollback, índices/métricas y chequeo de integridad tras la migración.

## E. Matriz adicional de aceptación para equivalencia visual y funcional

| ID | Prueba verificable | Resultado requerido |
|---|---|---|
| PAR-01 | Captura inicial de V05 y sistema M03 nuevo en 1440 px o superior, mismo almacén | Tres pestañas, barra global, paneles, colores, densidad y posición iguales o con diferencias justificadas/documentadas. |
| PAR-02 | Cambiar a pestaña 1 y seleccionar celdas en zona estiba | Panel lateral actualiza selección y mantiene zoom, leyenda, contorno y cantidad de celdas. |
| PAR-03 | Cambiar a pestaña 2 | Tabla sencilla, contador, búsqueda y «Ubicar en plano»; no aparecen subpestañas extra. |
| PAR-04 | Cambiar a CAD, usar pincel + rectángulo | Pinta/selecciona con la misma mecánica, muestra inspector y modal de asignación de función posterior. |
| PAR-05 | Crear/editar zonas de cada tipología V05 | Colores, capas, nombres, bordes y áreas reproducen el HTML y persisten tras recarga. |
| PAR-06 | Crear almacenes en L, T, trapecio y polígono libre | **Perímetro negro exterior real**; ausencia de rectángulo ficticio en la vista operativa y CAD. |
| PAR-07 | Crear piso superior de menor huella | Inferior difuminado y alineado, solo superior editable; control de opacidad y vista activa iguales. |
| PAR-08 | Zoom+/−/ajustar; mover; cambiar piso y almacén | Movilidad coherente, sin desalineación ni pérdida de selección ajena al contexto. |
| PAR-09 | Deshacer/rehacer y capas visibles | Afectan solo edición CAD no publicada, jamás asientos de stock real. |
| PAR-10 | Registrar mercancía con documento M06 real | Confirmación de servidor, ID del movimiento y vínculo; jamás ingreso mostrado tras error de backend. |
| PAR-11 | Buscar ingreso y «Ubicar en plano» | Va al almacén/piso/ubicación exactos con resaltado, sin inventar cantidades. |
| PAR-12 | Salida parcial y traslado desde acción contextual | Actualiza saldo y ocupación con movimientos transaccionales, sin introducir cuarta pestaña. |
| PAR-13 | Dos usuarios concurrentes sobre capacidad o celda | Uno obtiene conflicto/relectura; no se duplica stock ni se afecta otra organización. |
| PAR-14 | Plano publicado, almacén/piso con documentos e historia | No se puede eliminar ni modificar destructivamente la geometría ocupada sin procedimiento de migración compatible. |
| PAR-15 | Móvil/tablet y teclado | Herramientas equivalentes y controles utilizables; ninguna funcionalidad queda inaccesible. |
| PAR-16 | Despliegue temporal y recarga | Lo que declara «guardado» existe en PostgreSQL y auditoría; el guardado no depende de `localStorage`. |

**Entrega exigida al agente:** (a) checklist de cada control visible V05 con componente real y prueba, (b) evidencias visuales comparables, (c) arquitectura/migraciones, (d) seguridad y vínculo M06 verificados, (e) historial Git y documentación actualizados. Para cada brecha pendiente indicar causa, impacto y si requiere decisión del usuario; no marcar como aceptada por similitud superficial.

---

## PARTE I. ANÁLISIS COMPLEMENTARIO ORIGINAL (REPRODUCIDO ÍNTEGRAMENTE)

La siguiente sección conserva **el análisis complementario íntegro**, sin recortes, para no perder ningún caso operativo, advertencia ni criterio de aceptación. Las secciones A–E anteriores rigen la aplicación práctica de sus recomendaciones cuando se necesite mantener la paridad visual de V05.

# ANÁLISIS COMPLEMENTARIO DE M03: FUNCIONALIDADES CRÍTICAS OMITIDAS O INSUFICIENTEMENTE DEFINIDAS

**Proyecto:** LOSANDES_CONSOLIDADO · Depósito e Inventario M03 · integración M06  
**Fecha de revisión:** 2026-10-19  
**Fuentes verificadas:** `LOSANDES_CONSOLIDADO-main.zip`, `Previsualizacion_M03_MultiAlmacen_V05.html` y `ESPECIFICACION_MAESTRA_M03_MULTI_ALMACEN_CUADRANTES_PISOS_V05.md`.  
**Alcance:** lectura estática del ZIP; no afirmamos que el contenido sea idéntico al `HEAD` remoto actual; no se ejecutó un servidor real ni se modificó GitHub/BD. Este documento complementa, no sustituye, la especificación maestra.

## 1. Hallazgo central: paridad visual V05 NO equivale a gestión operativa completa

El HTML V05 sí demuestra una distribución de interfaz validada: (1) visualizar/registrar desde el plano, (2) consultar ingresos, (3) diseñar el CAD. También gestiona almacenes independientes, contornos irregulares, grupos pintados, pisos y difuminación. **Debe conservarse su experiencia de usuario sin agregar pestañas nuevas.**

Sin embargo, el formulario V05 simula exclusivamente un **alta simple de ingreso** con un número, cliente, producto, cantidad y una selección de celdas de una zona de estiba. **No reproduce toda la semántica de inventario existente en PostgreSQL:** movimientos de salida, traslado, ajuste, bloqueos de stock, saldo por partida/ubicación, ubicación publicada y documento vinculado. Su modelo de `entries` es un prototipo; el libro de inventario es el modelo contable del backend y debe mantenerse como fuente de verdad. El mandato anterior de conservar “principalmente M06” **no autoriza eliminar ni inutilizar estos servicios internos del M03**.

### Evidencia verificable

- `gestion-operativa-api/src/modulos/inventarios/presentacion/dtos/inventario.dtos.ts`: `RegistrarMovimientoDto` admite `ingreso`, `salida`, `traslado`, `ajuste`, `documentoId`, claves de idempotencia, ubicaciones origen/destino y cantidad.
- `gestion-operativa-api/src/modulos/inventarios/presentacion/inventarios.controller.ts`: dispone de movimientos, disponibilidad, bloqueos, unidades, productos y partidas. **Estas APIs pueden mantenerse sin exponer subpestañas nuevas.**
- `Base_Datos_Gestion_Operativa_v06/base-datos/migraciones/20261005185138_03_deposito.sql`: tablas `movimientos_inventario`, `asientos_inventario`, `bloqueos_inventario` y función `operacion.registrar_movimiento_inventario`. La función exige que la ubicación esté activa y pertenezca a un **plano publicado**.
- `Base_Datos_Gestion_Operativa_v06/base-datos/migraciones/20261009180000_11_expedientes_documentales.sql`: expediente M06 enlazable a `almacen_id` y `movimiento_operativo_id`, más `cliente_id`, `numero_documento`, `anio`, `numero_parte` y estado de custodia documental.
- `gestion-operativa-web/src/app/(sistema)/inventario-deposito/page.tsx`: integración previa con M06 incluye búsqueda de expedientes, apertura de ficha y navegación por número de documento, pero hay fallbacks que crean objetos aparentes de expediente con textos derivados del número. Debe eliminarse la simulación en producción y preservar la integración real mediante UUID.
- `Previsualizacion_M03_MultiAlmacen_V05.html`: `saveDemo()` (alrededor de líneas 542–555) solo añade un registro a memoria, sin vínculo con partida/ubicación real; `occupied()` (línea 408) usa un `Map` con máximo una entrada por celda; `ghost()` (líneas 300–304) solo dibuja el piso `n-1`; la malla está fijada a 0,50 m, con dimensiones de 5–40 m (línea 673) y máximo ocho pisos (línea 725). Estas son **restricciones del demo**, no reglas definitivas del negocio.

## 2. Prioridad P0: imprescindible para que M03 sea confiable

### P0-01. Vinculación inequívoca entre documento de ingreso, mercancía y ubicaciones

**Omisión:** V05 guarda texto de ingreso/cliente/producto y celdas, pero no ofrece una relación persistente de identidad entre expediente M06, producto, partida y asiento(s) físicos.  
**Requisito:** utilizar IDs de entidades reales, con selección documental existente o registro documental siguiendo permisos; admitir expediente no disponible mediante estado explícito *pendiente de vinculación* (sin inventar documentos). En entradas, preservar número y año en formatos comerciales, cliente/propietario y posibles partes del documento. No asumir relación uno-a-uno entre documento e ingreso físico. **Un documento puede sustentar varias partidas, ubicaciones o ingresos parciales; un ingreso puede contener varias partidas según el caso.**  
**Ubicación UI:** el buscador/selector M06 y una ficha resumida viven dentro del panel lateral de la pestaña 1; vínculos/estado consultables en pestaña 2. Sin otra pantalla.  
**Aceptación:** dos ingresos parciales del mismo documento se vinculan correctamente sin duplicar el expediente ni crear mercancía ficticia; el documento puede abrirse desde ambas pestañas conforme a permisos.

### P0-02. Publicación del plano antes de admitir ingresos físicos

**Omisión:** el prototipo permite pintar una zona y registrar inmediatamente; la función SQL real rechaza ubicaciones que no existan en un **plano publicado**.  
**Requisito:** mantener **borrador → validación → publicación** de CAD, enlazar las agrupaciones de celdas con ubicaciones UUID reales y explicar estados claramente. Registrar mercancía solo cuando el plano y las ubicaciones estén activos/publicados, con mensajes específicos si están pendientes.  
**UI:** guardar/validar/publicar dentro de la pestaña 3, indicador de versión/estado y disponibilidad en la pestaña 1.  
**Aceptación:** un plano borrador no admite stock contable; tras publicar, los mismos cuadrantes se convierten en ubicaciones habilitadas sin IDs sintéticos.

### P0-03. Salidas totales y parciales y saldos reales

**Omisión:** V05 permite registrar pero no retirar mercancía; la segunda pestaña solo lista el total ingresado. En almacenes reales hay retiros parciales y no todos los bultos salen a la vez.  
**Requisito:** registrar salidas asociadas a stock real (partida + ubicación), con comprobación de saldo disponible y restricciones; reflejar cantidad ingresada, retirada, bloqueada y saldo actual. Nunca editar cantidades históricas para representar una salida; generar movimiento de salida y asiento negativo.  
**UI:** acción contextual **Registrar salida** en el registro/ficha de la pestaña 2 o panel lateral de la 1, sin crear subpestaña Kardex.  
**Aceptación:** ingreso de 120 bultos, salida de 35 → saldo 85; el mapa refleja liberación/ocupación real según regla física y el expediente mantiene trazabilidad.

### P0-04. Traslados internos, entre pisos y entre almacenes

**Omisión:** las celdas se pintan/ocupan, pero no hay un flujo para mover mercancía existente desde un cuadrante a otro o a otro almacén.  
**Requisito:** traslado con origen/destino UUID reales; salida e ingreso ligados como una operación lógica atómica; validación de destino, pesos/volumen y disponibilidad, motivos, responsables y permisos. El historial de origen se conserva. Si se cambia de almacén, separar contablemente los saldos sin “arrastrar” etiquetas locales.  
**UI:** acción contextual **Reubicar/Trasladar** desde la ficha del ingreso o selección de celdas, utilizando el mismo plano.  
**Aceptación:** traslado piso 1 → piso 2 refleja saldo cero en origen y saldo positivo en destino; reversión ante fallo parcial sin duplicación.

### P0-05. Ocupación física distinta de cantidad contable

**Omisión:** el HTML trata cada celda como ocupada por un único objeto (`Map.set(celda, ingreso)`), sin indicar cuántas cajas contiene cada celda ni qué proporción representa del ingreso, y la cantidad es independiente del número de celdas.  
**Requisito:** modelo explícito `ingreso/partida → distribución de cantidades por ubicación o grupo de celdas`, con reglas de capacidad. Aclarar política: una celda admite una sola partida o varias, compartida por propietario/lote o no, según restricciones; **no imponer al negocio una limitación técnica casual del prototipo**. No equiparar “una celda” a “una caja”.  
**UI:** cuadro resumido en pestaña 1 al asignar (cantidad, espacio requerido, capacidad disponible, selección válida, carga) y detalle en la ficha de pestaña 2.  
**Aceptación:** ingreso de 100 cajas repartido entre dos ubicaciones no puede sumar 120 ni perder 5 al moverlo; al retirar cantidades parciales se actualizan saldos sin liberar automáticamente todo el espacio si aún hay mercancía.

### P0-06. Capacidad física y seguridad de pisos

**Omisión:** la dimensión de celdas es solo superficie; no define altura útil, peso por m², peso/volumen/cajas y restricciones por piso.  
**Requisito:** separar metros cuadrados del plano, volumen útil de almacenamiento, restricciones de peso por superficie/ubicación/piso y capacidad nominal opcional según unidad (cajas, bultos, etc.). Aprovechar `peso_unitario_kg`, `volumen_unitario_m3`, `peso_maximo_kg`, `volumen_maximo_m3`, `carga_maxima_kg` existentes; no suponer que todos los productos ocupan igual ni bloquear a ciegas si esos datos aún no existen: declarar capacidad «no configurada» y exigirla en operaciones de riesgo.  
**UI:** propiedades de zona y piso en CAD, y verificación al registrar.  
**Aceptación:** se rechaza o bloquea para revisión una asignación que sobrepase límites explícitamente configurados. Diferenciar m² de piso, m³ y unidades de inventario.

### P0-07. Edición del plano ocupado y continuidad histórica

**Omisión:** V05 bloquea algunas modificaciones si existe cualquier mercancía, pero no define cómo permitir reorganizar físicamente un depósito ocupado sin borrar el historial.  
**Requisito:** edición de borradores sin alterar el plano publicado, detección de ubicaciones afectadas, migración/reubicación formal previa a cambios que dejarían mercancía fuera, y referencia de cada movimiento al espacio donde ocurrió. Nunca borrar o mover implícitamente mercadería por redibujar celdas.  
**UI:** validación/publicación en CAD con informe de conflictos; señalización en mapa de zonas afectadas, sin pestañas extras.  
**Aceptación:** cambiar un perímetro que intersecta stock se rechaza con identificación exacta de celdas/ingresos, sin modificar saldos; publicar una revisión compatible conserva localización de todo el inventario existente.

### P0-08. Separar estado documental de estado físico de la mercancía

**Omisión:** `estado` de M06 (`archivado_fisico`, `pendiente`, `traspaso`) representa custodia del expediente, **no necesariamente** el estado físico de mercancía en el piso.  
**Requisito:** modelo y etiquetas separadas para documento (M06), ingreso de mercancía (registrado/pendiente de ubicar/parcialmente retirado/completo) y disponibilidad de stock (disponible/bloqueado). No asociar el color de una celda a la ubicación física del documento.  
**Aceptación:** un documento archivado no marca automáticamente la mercancía como retirada ni completa.

## 3. Prioridad P1: indispensable antes de operar con varias personas y almacenes

### P1-01. Corrección y anulación controlada de registros

Reversos o ajustes autorizados con motivo, responsable, referencia al movimiento original y auditoría. Evitar borrado físico o edición silenciosa de asientos confirmados. Permitir corregir errores humanos de cliente/ubicación/cantidad según política (qué admite edición informativa y qué exige reverso).

### P1-02. Verificación de stock contra ocupación del plano

Proceso de conciliación que compare (a) existencias por partida/ubicación y (b) asignaciones por celda y superficie, identifique registros sin posición, posiciones sin saldo, celdas superpuestas y bloqueos inconsistentes. Debe generar reportes/alertas utilizables por soporte, sin sección nueva visible si no es necesaria.

### P1-03. Operación concurrente sin doble asignación

Dos operadores no pueden ubicar simultáneamente mercancía en la misma capacidad libre. Verificación SQL en la misma transacción, control de versión publicado/borrador, claves de idempotencia por operación y manejo UX de «Esta celda cambió, actualiza el plano». Un error de red no debe crear dos ingresos en un reintento.

### P1-04. Seguridad y accesos granulares, especialmente M06

Separar permisos para ver, registrar, mover, corregir, publicar plano, modificar almacén, descargar archivo, ver documentos; no extrapolar roles amplios. Comprobar el almacén, piso y expediente real contra la organización autorizada. El usuario con acceso a M03 no debe poder abrir PDF de M06 si no tiene permisos documentales.

### P1-05. Geometría y escala reales por almacén

V05 usa 0,50 m por celda, límite de ancho/largo 40 m, máximo ocho pisos y un `inset` que escala un polígono desde su centro; esto no modela necesariamente el perímetro autónomo de cada piso ni dimensiones reales de depósitos grandes. Separar geometría métrica (polígonos por piso con coordenadas comunes, huecos, umbrales, anchuras) y resolución visual. El tamaño de celda debe configurarse al planificar el almacén, sin permitir reasignación retroactiva destructiva. Para depósitos muy grandes, renderizar de forma escalable. No inventar una restricción de ocho pisos como límite del negocio.

### P1-06. Acceso físico entre niveles, puertas y circulación

La referencia de pisos inferiores es visual; una rampa/escalera/montacargas no debe quedar como simple etiqueta estética cuando afecte dónde puede situarse o movilizarse mercancía. Definir pasos de comunicación entre niveles cuando aplique y evitar asignar stock a áreas de tránsito, huecos, columnas, muros y zonas físicamente no accesibles. No es necesario calcular rutas optimizadas ni crear un módulo de seguridad: bastan validaciones de accesibilidad básica y zonas no almacenables.

### P1-07. Consulta útil de ingresos sin Kardex como pestaña

En la pestaña 2 conservar la tabla original, con búsqueda por ingreso, documento, cliente, producto, lote y ubicación, filtros por almacén/piso/estado, paginación si hay grandes cantidades, ficha de detalle y botón «Ubicar en plano». Acciones contextuales de salida/reubicación/corrección según permisos. Se recomienda descarga CSV/PDF solo si ya forma parte del flujo probado o es requisito real, no por añadir funcionalidades.

### P1-08. Estados de borrador y recuperación segura de cambios CAD

Diferenciar cambios sin guardar, guardados en borrador y publicados. No perder trazos al alternar de piso/almacén o por recarga involuntaria; deshacer/rehacer deben ser coherentes con el estado aún editable y nunca revertir movimientos de mercancía publicados. Manejo de caída de red y guardado conflictivo sin éxito falso. La «exportación JSON» del V05 es útil como respaldo/importación de diseño solo si no suplanta migraciones ni permite burlar permisos.

### P1-09. Baja/desactivación controlada de almacenes y pisos

No borrar un almacén/piso solo porque hoy no tenga celdas ocupadas si contiene historia de inventario, documentos M06, planos antiguos o auditoría. Desactivar o archivar y preservar referencias; proteger referencias cruzadas de FK. En multi-almacén, validar unicidad, listado de solo activos y filtros por organización.

### P1-10. Migraciones y limpieza seguras

La migración 11 de M06 estaba fuera del manifiesto del ZIP. Revisar estado actual `HEAD` y esquema ejecutado antes de una nueva migración. Limpiar **solo** registros de desarrollo identificados con certeza, no todos los datos de un módulo. Requerir backup probado, scripts idempotentes, informes previos/después con conteos, verificación del vínculo M03-M06, pruebas de restauración, autorización explícita para borrar datos reales y plan de vuelta atrás.

## 4. Capacidades condicionadas al negocio; NO introducirlas automáticamente

Estas podrían ser útiles más adelante, pero añadirlas sin caso real contradice la decisión de mantener M03 simple:

- **Códigos QR o de barras** para localizar una ubicación/ingreso durante conteos, si hay equipos móviles/impresoras y un flujo de etiquetado.
- **Reservas temporales de espacio** antes de llegada de carga, solo si existe planificación de ingresos.
- **Alertas por vencimiento, peso especial, fragilidad o mercancías incompatibles**, solo para categorías que las requieran; no declarar cumplimiento normativo genérico.
- **Inventario físico con conteo cíclico** como flujo independiente solo si el almacén lo ejecuta y necesita documentarlo.
- **Importación por Excel** y reportes de ocupación históricos, si responden a un proceso existente y no duplican M06.
- **Modo móvil y operación sin red**, si la recepción real exige trabajo offline; implica sincronización de conflictos, no basta con `localStorage`.
- **Distancias/rutas de movimiento**, elevadores y ayudas de logística avanzada, si se requiere optimizar maniobras.

## 5. Qué NO deben confundirse o perderse

1. Sustituir **la UI** antigua de M03 por V05 **no equivale a borrar** funciones contables/SQL de inventario ni capas técnicas de auditoría/autorización.
2. La tabla **Control de Ingresos** no se convierte en un módulo paralelo de Kardex: las salidas/traslados pueden vivir en acciones contextuales y su historial en fichas/detalles, manteniendo exactamente tres pestañas.
3. La **cuadrícula** es la representación espacial; la **mercancía** se cuenta por partida, unidad y ubicación, no por número bruto de píxeles pintados.
4. M06 registra la **custodia del expediente**, no la ocupación de un piso; se conectan por IDs y permisos, no copiando textos que parecen registros.
5. No insertar datos demo ni fijar ancho máximo de 40 m, ocho pisos o una sola partida por celda como reglas comerciales sin confirmar que esa es la operación real.
6. La **superposición difuminada** debe conservar correspondencia métrica y permitir seleccionar el piso inferior solo después de cambiar explícitamente al mismo. V05 dibuja solo el anterior (`n-1`); analizar si conviene elegir capas de pisos inferiores o mostrar solo el inmediatamente inferior como modo predeterminado.
7. No convertir modificaciones de plano en actualizaciones destructivas de stock histórico. Las operaciones contables son inmutables o compensadas.

## 6. Reglas de aceptación adicionales (para agente)

- **AC-01**: Crear 2 almacenes y varios pisos; ingreso/documento/zonas se mantienen aislados; cambio de almacén no replica datos.
- **AC-02**: Crear CAD borrador, intentar ingreso → error de estado válido; publicar → ingreso exitoso con IDs del servidor.
- **AC-03**: Documento M06 registrado con año y número vinculable a ingresos de varias partidas sin que se creen documentos falsos.
- **AC-04**: Ingreso 120 unidades en 2 ubicaciones; la suma de distribuciones y asientos equivale a 120.
- **AC-05**: Salida parcial 35 → 85 disponibles antes de bloqueos; salida excesiva rechazada sin modificar celda/asiento.
- **AC-06**: Traslado 20 a otro piso o almacén → origen -20, destino +20, única operación atómica auditable.
- **AC-07**: Dos usuarios intentan ocupar la misma capacidad simultáneamente → al menos uno recibe conflicto; no hay doble contabilidad.
- **AC-08**: Intento de eliminar una zona/piso/almacén con saldo o documento asociado → rechazo con explicación, sin pérdida histórica.
- **AC-09**: Cuadrícula irregular por piso permite solo áreas enteramente contenidas en el perímetro, manteniendo coordenadas coherentes con capa inferior.
- **AC-10**: Usuario sin permiso M06 puede consultar su M03 autorizado, pero no abrir documentos de M06.
- **AC-11**: Una falla de API no genera “Guardado” ni una fila local operativa; reintento idempotente no duplica stock.
- **AC-12**: Reconciliación compara sumatoria de saldos por partida/ubicación con ocupación mapeada y reporta diferencias en la prueba.
- **AC-13**: Conservar búsqueda y «Ubicar en plano» tras varias salidas o traslados; la ubicación mostrada es la actual y el historial indica ubicaciones anteriores.
- **AC-14**: Cambiar de CAD a plano y viceversa no permite que deshacer/rehacer de geometría revierta movimientos físicos confirmados.
- **AC-15**: Flujo crear/editar almacén y crear/editar piso funciona para dimensiones mayores que las del demo cuando estén admitidas por la arquitectura.

## 7. Mandato complementario recomendado para Antigravity

> Después de implementar el HTML V05 con paridad visual y funcional, **garantiza la integridad del ciclo completo de mercancía**: vínculo documental M06 por IDs, plano publicado/ubicaciones reales, ingreso, múltiples ubicaciones cuando aplique, salidas parciales/totales, traslados, saldos, capacidad, edición protegida de planos ocupados, permisos y auditoría. Usa acciones contextuales dentro de las tres pestañas aprobadas y no agregues Kardex, Maestros, Bloqueos ni otras subpestañas. Preserva y reutiliza internamente el sistema contable M03 existente, sin sustituirlo por el modelo en memoria del HTML. Distingue las reglas demostrativas de V05 de los límites comerciales reales. Antes de limpiar datos, identifica cuáles son de prueba y preserva sin excepción los registros operativos e históricos reales. Acompaña cada fase de pruebas, migraciones y commits con evidencia, y marca explícitamente lo no probado.

## 8. Decisiones de producto a confirmar sin detener una implementación segura

**D-01: Política de ocupación de celda.** ¿Una celda puede alojar mercancía de varias partidas, clientes o ingresos si queda espacio? **Default conservador:** no mezclar partidas/propietarios en una misma ubicación sin regla expresa; permitir un ingreso distribuyéndose en varias ubicaciones.

**D-02: Capacidad por cuadrante.** ¿Se controla por cajas, bultos, peso, volumen, superficie, altura o combinación? **Default conservador:** usar los datos físicos existentes cuando estén configurados, no inferir automáticamente un número de cajas por celda.

**D-03: Documentos previos.** ¿Toda entrada debe tener expediente M06 previamente creado o se permite un ingreso físico pendiente de documento? **Default conservador:** exigir vínculo cuando la operación documental sea obligatoria, con manejo explícito de estado pendiente si el proceso real lo admite; jamás simular un expediente.

**D-04: Referencia de capas.** ¿Mostrar solo el piso inmediatamente inferior o poder activar varios inferiores? **Default:** anterior (`n-1`) para legibilidad, extensible a otras capas si se requiere.

**D-05: Resolución métrica y geometría.** Definir parámetros iniciales por almacén con base en tamaño real y rendimiento; no fijar límites de prototipo como leyes de negocio.

Estas son decisiones que alteran la semántica de inventario; no asumir respuestas irreversibles a partir de la demo. Se pueden implementar reglas conservadoras y parametrizables documentadas, solicitando autorización solo para cambios que afecten información real o el alcance aprobado.

---

**Conclusión:** La mayor función olvidada no es otra pestaña: es gestionar qué pasa con la mercancía **después de registrarla** y asegurar que su ubicación en píxeles coincide con saldos, documentos, pisos y planos publicados. Todo puede conservar las tres pantallas que el usuario aprobó.


---

## PARTE II. ESPECIFICACIÓN MAESTRA ORIGINAL V05 (INCLUYE HTML LITERAL COMPLETO)

Se reproduce íntegramente el documento original, incluidos RF, 48 casos, arquitectura, Git, documentación, auditoría y el **Anexo A con HTML V05 completo**. La presente versión unificada solo aclara y fortalece la exigencia de paridad visual y la integración funcional P0/P1 de la Parte I.

# ESPECIFICACIÓN MAESTRA DE IMPLEMENTACIÓN — M03 DEPÓSITO E INVENTARIO

**Proyecto:** LOS ANDES DE AMÉRICA — Sistema de Gestión Operativa  
**Documento:** especificación funcional, técnica, visual, de migración, calidad, documentación y versionamiento para un agente de desarrollo  
**Versión del documento:** 1.0 · 18 de octubre de 2026  
**Referencia visual vinculante:** `Previsualizacion_M03_MultiAlmacen_V05.html`, **incluida íntegramente al final de este mismo Markdown**.  
**Fuente de código:** `LOSANDES_CONSOLIDADO-main.zip`; al ejecutar los cambios, el agente deberá inspeccionar el **estado real actualizado de su repositorio**, que podría haber avanzado desde ese ZIP.  
**Estado de las evidencias:** análisis estático de fuente + prototipo visual existente; **no implica integración con PostgreSQL ni aprobación de pruebas en producción**.  
**Propósito:** entregar al agente absolutamente el contexto acordado, sin perder funcionalidades previas y sin imponer una arquitectura paralela incompatible.

> **MANDATO FUNDAMENTAL AL AGENTE:** Implementa una **evolución integral y real** de M03 a partir del código existente. Conserva lo que funciona y toda la distribución validada en V05. Primero investiga y explica dependencias; después implementa por incrementos completos, verifica, documenta y versiona con commits profesionales. **No simules persistencia, no inventes datos de negocio, no declares éxito sin commit real, no alteres funcionalidades ajenas al alcance y no crees subpestañas extra de Kardex, Maestros, Bloqueos ni similares en Control de Ingresos.** Nunca trates el HTML adjunto como código de producción ni lo pegues sin analizarlo. El agente puede elegir la implementación técnica óptima una vez examinada la base actual, pero deberá satisfacer íntegramente todos los comportamientos y restricciones especificados aquí.

---

## 0. Prioridad de fuentes y método de trabajo

1. **Estado real del código y esquema aplicado** en la(s) rama(s) de trabajo (fuente de verdad técnica; leer todo el módulo M03 y sus dependencias antes de cambiar).
2. **Reglas funcionales y visuales de este documento** y decisiones confirmadas durante la evolución V2 → V3 corregida → V4 → V5 (fuente de verdad de experiencia de usuario deseada).
3. **Integridad de información y seguridad**: acceso por organización, autorización, trazabilidad, atomicidad, modelo de inventario sin ficción.
4. **Contratos existentes** y documentación del repositorio, contrastados con el código y migraciones; cuando discrepen, registrar la discrepancia y actualizar los documentos, no ocultarla.
5. **Prototipo HTML V05 íntegro del Anexo A**, que define interacciones visuales, pero contiene estados y registros de demostración. Los ejemplos, IDs, dimensiones, capacidades, límites y campos precargados del prototipo **no son valores obligatorios de producción**.

**Política de cambios:** estudio de impacto primero; no borrar componentes, campos, funciones, controles o flujos existentes sin trazar dependencias, motivo y plan de reemplazo; no forzar cambios Git; no modificar datos operativos ni aplicar migraciones destructivas sin respaldo, ventana y validación acordados. Si una decisión esencial está ambigua, documentar las alternativas y elegir la opción conservadora que preserve datos y compatibilidad, solicitando aclaración solo si impide una implementación correcta.

## 1. Qué NO se debe volver a confundir

La navegación **exacta** de M03 es:

| Posición | Nombre visible | Qué hace | Qué NO debe hacerse allí |
|---|---|---|---|
| **1** | **Plano & Cuadrantes** | Visualiza el plano real y la ocupación, permite seleccionar celdas habilitadas y **registrar mercancía en el panel lateral del mapa**; permite ubicar/inspeccionar registros y usar el zoom. | No trasladar el registro exclusivamente a otra pestaña; no usar valores de cliente/producto/cantidad de relleno como si fueran reales. |
| **2** | **Control de Ingresos** | **Consulta** el historial de ingresos registrados del almacén activo en una **tabla sencilla**, con búsqueda/filtros justificados y acción «Ubicar en plano» y enlaces documentales existentes. | **NO** agregar «Ingresos y registro», «Kardex / movimientos», «Maestros M03», «Bloqueos», formularios duplicados, salidas nuevas o navegación anidada. |
| **3** | **Diseñador CAD & Medidas** | **Diseña el almacén físico:** contorno real, cuadrícula, selección/pintado de celdas, definición de funciones, capas, propiedades, pisos, versiones y medidas. | No registrar ingresos comerciales aquí. No volver al enfoque de arrastrar objetos CAD independientes en lugar de cuadrantes como unidad primaria. |

Encima de las tres pestañas van **selector global de almacén**, estado del depósito y botón **«+ Nuevo Almacén»**; el cambio de almacén actualiza el contexto de las tres vistas. El usuario debe poder identificar siempre **almacén activo + piso activo**.

**Flujo mental obligatorio:** *seleccionar almacén → diseñar el espacio real en CAD → registrar mercancía desde el plano → consultar lo registrado en Control de Ingresos*. La UI podrá entrar por «Plano & Cuadrantes» como en el sistema original. El orden de la navegación no obliga a completar la fase de diseño si un almacén ya dispone de plano publicado.

## 2. Historia de decisiones aprobadas; preservar todo lo útil

- **Original en GitHub:** `inventario-deposito/page.tsx` ya implementa las tres pestañas, selector de almacén, creación de almacén, panel lateral para «Asignación de Mercancía a Cuadrantes», tabla de «Trazabilidad y Control de Ingresos» y CAD. Revisar su comportamiento antes de modificarlo.
- **V2:** se sustituyó el paradigma de insertar elementos CAD independientes por **pintar/seleccionar cuadrados** que ocupan todo el terreno real y, **después**, tipificar el grupo resultante. Aparecieron pincel, rectángulo, zoom, capas, niveles, modal de propiedades, leyendas, deshacer/rehacer, validaciones y exportación JSON **solo para pruebas**.
- **Primera V3 (descartada como distribución):** introdujo indebidamente formulario de ingreso y subpestañas de Kardex/Maestros/Bloqueos dentro de Control de Ingresos. **No reproducir.**
- **V3 corregida:** se restauraron las responsabilidades originales: **1 registrar con panel lateral, 2 consultar mediante tabla, 3 diseñar**.
- **V4:** se reincorporó la **administración de múltiples almacenes**, con selector y alta global; cada uno conserva plano, zonas, pisos y mercancía independientes.
- **V5 (vigente):** se corrigió el **contorno exterior real** para formas rectangular/L/T/trapecio/polígono personalizado y se añadió la gestión de pisos por almacén con **capas inferiores difuminadas**; solo el piso activo es interactivo. Conservar todo lo anterior.

Regla general de regresión: una funcionalidad aprobada en V2–V5 se considera parte del alcance, a menos que se demuestre técnicamente inviable o insegura; en tal caso, resolverla con un diseño equivalente sin reducir capacidades operativas.

## 3. Diagnóstico del repositorio consolidado: qué reutilizar y qué revisar

### 3.1 Componentes existentes de interés directo

| Ruta del ZIP | Contenido / decisión para implementación |
|---|---|
| `gestion-operativa-web/src/app/(sistema)/inventario-deposito/page.tsx` | Vista original M03, pestañas, creación de almacenes, panel lateral, consulta y herramientas de mapa; refactorizar preservando la integración con el shell. Archivo extenso: dividir por responsabilidad sin romper rutas. |
| `gestion-operativa-web/src/app/(sistema)/inventario-deposito/editor-plano/page.tsx` | Editor espacial adicional; decidir reutilización, consolidación de lógica o compatibilidad con la nueva UI; no dejar dos editores contradictorios. |
| `gestion-operativa-web/src/compartido/cliente-api.ts` y `proveedores/proveedor-autenticacion.tsx` | Transporte API y sesión; revisar cookie, cabeceras y errores; no replicar `localStorage` como fuente de verdad. |
| `gestion-operativa-api/src/modulos/almacenes/presentacion/almacenes.controller.ts` | `GET/POST /almacenes`; seleccionar y crear almacenes reales. |
| `gestion-operativa-api/src/modulos/almacenes/presentacion/plano.controller.ts` | CRUD de versiones/niveles/zonas/estanterías/ubicaciones; sincronizar, validar y publicar planos. Fortalecer permisos exactos para modificar/publicar. |
| `gestion-operativa-api/src/modulos/almacenes/presentacion/dtos/almacen.dtos.ts`, `dtos/plano.dtos.ts` | DTO de almacén con nombre/código/dimensiones/contorno y DTO de niveles, geometría y plano: evolucionar de manera compatible. |
| `gestion-operativa-api/src/modulos/almacenes/aplicacion/gestionar-plano.caso-uso.ts` | Casos de uso de planos y operaciones espaciales; reutilizar versión publicada/borrador. |
| `gestion-operativa-api/src/modulos/almacenes/dominio/validador-espacial.service.ts` | Algoritmos geométricos (área, punto en polígono, colisiones); ampliar casos de contornos irregulares, celdas y varios pisos. |
| `gestion-operativa-api/src/modulos/almacenes/infraestructura/{almacenes,plano}.repositorio.ts` | Persistencia relacional de almacenes y revisiones. |
| `gestion-operativa-api/src/modulos/inventarios/presentacion/inventarios.controller.ts` | Catálogos existentes y operaciones de inventario, bajo el capó; **no implica agregar pestañas de Maestros/Kardex/Bloqueos en la UI**. |
| `gestion-operativa-api/src/modulos/inventarios/presentacion/dtos/inventario.dtos.ts` | Contratos de partida, propietario, cantidad, ubicaciones, referencia, documento e idempotencia. |
| `gestion-operativa-api/src/modulos/inventarios/aplicacion/gestionar-inventarios.caso-uso.ts` y `infraestructura/inventarios.repositorio.ts` | Movimientos contables y disponibilidad real. El registro de celdas debe enlazarse transaccionalmente con estas operaciones. |
| `Base_Datos_Gestion_Operativa_v06/base-datos/migraciones/20261005185138_03_deposito.sql` | Tablas base de almacenes, revisiones, pisos, zonas, ubicaciones, elementos del plano, partidas, movimientos, asientos y bloqueos. |
| `Base_Datos_Gestion_Operativa_v06/{manifiesto.json,esquema-completo.sql,contratos-modelos.ts,contratos-operaciones.ts,diccionario-completo.json,diccionario-completo.csv}` | Cadena de migraciones, contratos y diccionario. Mantener íntegramente sincronizados. |
| `AGENTS.md`, `analisis-previo.md`, `registro-hallazgos.md`, `matriz-trazabilidad.md`, `cobertura-auditoria.md`, `estado-implementacion.md`, `guia-ejecucion-local.md`, `HANDOFF.md` | Gobierno del trabajo y continuidad del agente; actualización obligatoria por incremento. |

El repositorio del ZIP contiene además documentación/servicios de M00–M08. **Evitar rediseños funcionales ajenos a M03**; solo corregir dependencias transversales necesarias que afecten seguridad, integridad o arranque, con cambios separados y trazables.

### 3.2 Entidades SQL existentes y límites comprobados

- `operacion.almacenes` contiene el almacén y pertenencia a organización.
- `operacion.versiones_planos` contiene `borrador`, `publicado`, `archivado`, revisiones y unicidad de plano publicado por almacén.
- `operacion.niveles_edificio` identifica los pisos físicos de un almacén.
- `operacion.niveles_planos` relaciona piso y revisión, con `elevacion_m`, `altura_libre_m`, `contorno` JSONB y `carga_maxima_kg` opcional.
- `operacion.zonas`, `operacion.elementos_planos`, `operacion.ubicaciones`, `operacion.reglas_zonas` ya contienen concepto de zona, elemento, ubicación y reglas de uso. **No duplicar por defecto** esas entidades sin una justificación explícita de normalización/migración.
- `operacion.partidas_mercancia`, `movimientos_inventario`, `asientos_inventario`, `bloqueos_inventario` y vistas de disponibilidad son el libro de inventario; deben conservar su semántica histórica.
- `CrearAlmacenDto` ya admite `codigo`, `nombre`, `direccion`, `descripcion`, `largoMetros`, `anchoMetros`, `alturaMetros`, `contorno`; **actualmente no recibe como parámetro directo la cantidad de pisos**. Crear pisos de manera consistente con el módulo espacial.
- `CrearNivelEdificioDto` define `codigo` y `nombre`; `GuardarNivelPlanoDto` define contorno/elevación/altura. La UI podrá requerir una operación coordinada para alta inicial y pisos adicionales.
- `CrearZonaDto.finalidad` en la fuente revisada tiene valores propios (`almacenamiento`, `circulacion`, `inmovilizacion`, etc.); los botones UX «Zona de estiba», «Pasillo», «Área bloqueada», «Puerta/Rampa» **requieren mapeo explícito y extensible**, no inventar columnas incompatibles.

**Regla de modelado:** diferenciar **terreno / piso / contorno**, **función física de la celda**, **agrupación CAD**, **ubicación operativa con UUID**, **ocupación de mercancía y saldo por partida**. Son conceptos distintos y no deben representarse por un único campo `estado`.

### 3.3 Riesgos detectados anteriormente que no se pueden repetir

- Un `catch` no debe guardar localmente y mostrar «Guardado» o «Almacén creado» ante fallo HTTP.
- No usar `partidasApi[0]` ni `disponibilidadApi[0]` como sustitutos de una selección real; no inventar UUID/ubicación y no completar movimientos con cantidad fija, fechas o clientes de muestra.
- No declarar una celda ocupada en UI si no existe **movimiento confirmado y vinculación real a ubicación** en el backend; si falla el commit, restaurar el estado confirmado.
- Evitar llaves de `localStorage` globales para datos operativos que puedan mezclar usuarios, organizaciones, almacenes o pisos.
- Asegurar autorizaciones por acción concreta (consultar, registrar, configurar, publicar, editar), no asumir que escribir confiere aprobar/publicar. Revisar RLS/alcances por organización.
- En el ZIP de origen se observó una migración 11 fuera del manifiesto y discrepancias con `esquema-completo.sql`, así como configuraciones de autenticación/documentación inconsistentes. **Verificar el estado actual antes de aplicar cualquier migración nueva**; reparar el bloqueador con evidencia y en commits separados si sigue vigente.
- No incorporar credenciales existentes del ZIP ni ejemplos de `HANDOFF.md` a nuevos documentos o commits; rotación y eliminación de exposiciones se tratan mediante procedimiento de seguridad seguro y registrado.
- Ningún dato histórico legítimo de inventario se elimina por redibujar el plano; usar cambios compatibles/compensaciones y referencias versionadas.

## 4. Requerimientos funcionales detallados y reglas de negocio

### RF-01. Gestionar N almacenes independientes

1. Mantener selector superior visible en M03; listar almacenes **reales del backend** a los que tiene acceso el usuario.
2. «+ Nuevo Almacén» abre formulario/modal con nombre, código único por organización, descripción/dirección cuando aplique, forma del contorno, dimensiones, escala del dibujo y **cantidad inicial de pisos**; datos obligatorios/optativos según modelo real, no inferidos desde la V05.
3. **Perímetros**: rectangular, en L, en T, trapezoidal y polígono personalizado mediante vértices válidos en metros; visualizar miniatura real antes de confirmar. No limitar la forma a deshabilitar celdas de un rectángulo negro.
4. Crear un almacén nuevo con su(s) nivel(es) inicial(es), plano en borrador y malla según configuración; operación íntegra y coherente ante fallo parcial. El almacén nuevo parte vacío, salvo registros **reales y explícitamente importados**.
5. Cambiar de almacén actualiza plano, pisos, zonas, selección, tabla de ingresos, propiedades, indicadores, permisos y versión, sin arrastrar selecciones o formularios de otra entidad. Si hay edición no guardada, advertir y permitir guardar o descartar; **nunca perder silenciosamente**.
6. Renombrar/editar metadatos, cambiar estado y cerrar/desactivar siguiendo permisos y dependencias; borrar físicamente solo cuando el negocio lo permita y no existan operaciones históricas ni dependencias. Preferir desactivación y conservación de historia.
7. Selector escalable para muchos almacenes (búsqueda/paginación si volumen lo justifica); no hay límite de dos almacenes ni nombres fijos.
8. Invariantes de aislamiento en todas las consultas y FK: `organizacion_id`, `almacen_id`, `nivel_edificio_id`, `version_plano_id` coherentes.

### RF-02. Dibujar el contorno REAL del almacén

1. El perímetro negro/oscuro **coincide con el polígono real** del almacén o nivel activo; no un rectángulo contenedor que englobe celdas deshabilitadas.
2. Fuera del polígono, el fondo no debe fingir superficie física: transparencia/fondo del lienzo; sin hit-test ni celdas seleccionables. Un rectángulo delimitador matemático puede existir internamente para renderizar, **pero nunca representarse como muro perimetral real**.
3. Validar al menos tres vértices distintos, área positiva, orientación coherente, ausencia de autointersección, bordes/segmentos no degenerados, cierre implícito, coordenadas finitas, límites y tolerancias numéricas.
4. Contener íntegramente celdas seleccionables bajo la regla geométrica formal adoptada; **no usar solamente el centro de celda** para afirmar que un cuadrante cabe dentro de un perímetro irregular. Decidir política para celdas parciales del borde (remanentes no operativos, subdivisión o celdas poligonales) y documentar su cálculo sin inventar superficie utilizable.
5. Los tamaños se calculan en **metros reales**; el zoom cambia solo píxeles en pantalla, nunca dimensiones, superficies, coordenadas ni capacidad.
6. Mantener cotas/medidas, área calculada por polígono, escala visible y zoom estable al cambiar de herramienta o piso; soportar contornos cóncavos L/T, trapezoides y personalizados.
7. Cambiar dimensiones o perímetro de un almacén existente exige prevalidar zonas, pisos, ubicaciones y mercancía que quedarían fuera. Si existen conflictos, bloquear operación y explicar cuáles; no truncar datos silenciosamente.
8. Verificar continuidad de pasillos y accesos cuando corresponda a reglas del almacén; evitar imponer hipótesis estructurales no confirmadas.

### RF-03. Configurar y administrar pisos por almacén

1. Cada almacén puede tener **uno o varios pisos**, propios e independientes; la cantidad puede indicarse al crearlo y modificarse más tarde mediante **«+ Crear piso» y «Gestionar piso» dentro de CAD**.
2. Los pisos tienen nombre/código (Planta baja, Segundo piso…), orden/nivel, elevación y altura libre definidas coherentemente; contorno propio en metros, opcionalmente igual al inferior o menor, siempre con el mismo marco de coordenadas del almacén.
3. Debe poder editarse nombre, elevación, altura y perímetro, añadir pisos y eliminar/desactivar **solo pisos vacíos y sin dependencias que impidan la operación**. Nunca eliminar una planta con mercancía, ubicaciones activas o elementos relacionados sin resolverlos formalmente.
4. Cada piso dispone de cuadrícula, grupos, áreas y ubicaciones operativas propias. Una celda `fila=5, columna=3` **no es el mismo lugar** en PB y P2.
5. Los pisos superiores se presentan **sobre un mapa alineado con los pisos inferiores**. Por defecto el inmediatamente inferior se dibuja atenuado, detrás del piso activo; ofrecer opción de mostrar varias plantas inferiores con desvanecimiento progresivo cuando contribuya a la orientación.
6. La referencia inferior debe mostrar contornos, zonas y elementos relevantes de ubicación **con transparencia graduable**. El activo es nítido, legible y claramente identificado como editable.
7. **La planta inferior NO recibe eventos de puntero, clic, drag, selección, edición ni registro**, ni siquiera donde un segundo piso sea más estrecho y queden áreas inferiores expuestas.
8. Poder mostrar/ocultar referencia, controlar opacidad y distinguir visualmente PB/P2/P3; una etiqueta permanente indica piso activo y qué planta se visualiza como guía. No mezclar la guía visual con la capa operativa de inventario.
9. La superposición es puramente gráfica: **no hereda** zonas, ubicaciones, inventario, permisos de edición o cuadrantes automáticamente. Si se ofrece copiar diseño entre pisos, debe ser acción explícita y verificable, no implícita.
10. La posición y escala de todas las plantas permanecen alineadas al cambiar de nivel; un piso pequeño puede estar retirado respecto a PB, sin moverse al origen arbitrariamente ni confundirse con la huella del almacén principal.
11. La altura/carga referencial del prototipo **no certifica soporte estructural**. Cuando se gestionen pisos reales, reservar campos y validaciones para datos autorizados de capacidad/carga, accesos verticales y restricciones. No calcular seguridad estructural a partir de un dibujo.
12. Evitar números máximos hardcodeados (la V05 muestra un selector de 1–6 solo por demostración); usar límites de negocio justificados y configuración de rendimiento.

### RF-04. Cuadrícula CAD como fuente de funciones físicas

1. **Toda la superficie operable del piso se representa mediante malla de cuadrados**, ajustada al perímetro, con resolución **configurable en metros por celda**. Las unidades son espacio/cajas/bultos según operación, **no pallets por defecto**.
2. Seleccionar grupos de cuadrantes por clic, arrastre rectangular, pincel continuo y borrado; soportar mouse/pantalla táctil/Pointers y desplazamiento del lienzo.
3. **Primero seleccionar las celdas; después asignar su función** mediante modal/panel de propiedades. El botón de función no inserta un componente flotante con ancho/alto independiente del raster.
4. Funciones iniciales: **Zona de estiba**, **Pasillo**, **Área bloqueada**, **Puerta/Rampa**. Catálogo futuro configurable si el negocio lo necesita, sin obligar a crear pantallas extra de M03.
5. Cada grupo tiene identificador real, nombre, tipo, color/estilo, código, piso, celdas, superficie calculada, restricciones, capacidad si aplica, observaciones, responsable/auditoría y revisión.
6. La agrupación física debe ser coherente: conexión por aristas o política explícita de grupos disjuntos. Si una selección produce dos islas, mostrar decisión de crear dos grupos o permitir un único grupo multicomponente **solo si se acordó**; no unir espacios inconexos inadvertidamente.
7. No permitir solapamientos incompatibles en el mismo nivel/revisión; no sobreescribir mercancía o zonas protegidas mediante pintura silenciosa.
8. Los colores corresponden a la **función del área**, mientras la ocupación de mercancía es una **capa independiente** (libre/parcial/ocupada/reservada/bloqueada según datos reales). Zona de estiba azul no significa necesariamente ocupada.
9. Panel de capas que permite mostrar/ocultar, enfocar y editar grupos del piso activo. Al seleccionar un grupo, mostrar propiedades, dimensiones, celdas y restricciones.
10. Acciones de deshacer/rehacer sobre edición de **borrador**, con historial consistente. Deshacer un movimiento de inventario ya confirmado **no borra contabilidad**; requiere operación formal compensatoria.
11. Publicación/versionado de plano: editar borrador, validar, publicar, conservar histórico. Una revisión publicada es inmutable y no se sobrescribe silenciosamente.
12. La operación de liberar/reasignar cuadrantes bloquea cambios que afecten ubicaciones con saldo o con obligaciones/mercancía asociadas. Ofrecer diagnóstico de dependencias, no un botón que desactive datos por fuerza.
13. Mantener zoom, reset/ajustar, leyendas, celdas con identificadores accesibles, cotas, escala métrica, inspector lateral, feedback de errores y estados vacíos reales.
14. No asumir siempre un raster gigante materializado en memoria/BD: para superficies grandes adoptar virtualización/renderizado incremental y persistencia eficiente de selecciones; medir rendimiento.

### RF-05. Pestaña 1: Plano & Cuadrantes — visualizar Y registrar mercancía

1. Mantener cabecera de almacén y herramientas de zoom, mapa en el centro/izquierda y **panel lateral de «Asignación de Mercancía a Cuadrantes»** como en el GitHub original y la V03 corregida.
2. El mapa visualiza la revisión publicada/activa correcta, el piso seleccionado, agrupaciones y **ocupación real** de ubicaciones. Los cuadrantes pueden seleccionarse para registrar, nunca fuera del perímetro o en referencias fantasma de plantas inferiores.
3. Datos de formulario según flujo real: **N.º ingreso**, **N.º manifiesto** cuando exista, cliente/propietario, producto/mercancía, cantidad, unidad de medida (cajas/bultos u otra admitida), documento/expediente, zona/cuadrantes seleccionados y observaciones. Reutilizar modelos/catálogos existentes y no inventar un sistema paralelo de maestros.
4. Vinculación documental real con M06/M05 cuando esté disponible: autocompletado por N.º documento, referencia o cliente y almacenamiento de FK validadas; si no existe documento, no simular su existencia, y aplicar la obligatoriedad definida por negocio.
5. La selección debe corresponder a zona habilitada para almacenamiento, mismo almacén y piso, ubicaciones disponibles, capacidad real aplicable y operación autorizada. No usar una zona o ubicación elegida arbitrariamente por orden de lista.
6. El ingreso completo registra **una operación lógica comercial** con todas sus ubicaciones/asignaciones. Acordar si el modelo registra cantidad total una sola vez y distribuciones dependientes; impedir contar doble la cantidad por cada celda.
7. Validar cantidad positiva, unidad apropiada, espacios/capacidad, datos comerciales y colisiones; si volumen, peso o dimensiones son desconocidos, indicar «capacidad no validada» y exigir confirmación/regla operacional pertinente en vez de inventar cajas/celda.
8. El usuario confirma una operación; la API valida de nuevo sobre BD vigente y crea transaccionalmente movimiento/asientos y vínculo a ubicaciones/celdas, con idempotencia y auditoría. **Mostrar «Registro guardado» únicamente después de respuesta de éxito persistido**, devolver IDs reales, marca de tiempo y responsable reales.
9. Ante timeout, conflicto 409, desconexión o duplicado, no marcar éxito ni conservar una falsa asignación. Consultar idempotencia/estado del servidor antes de reintentar; ofrecer reintentar sin generar duplicados.
10. Tras registrar, se refresca mapa, saldos y tabla de consulta con datos del backend, sin fabricar datos sustitutos. Si el estado se recarga tras logout/reinicio debe reproducirse correctamente.
11. Del plano se debe poder consultar una celda/ubicación y sus referencias/documentos sin mezclar otras organizaciones o pisos.
12. Mantener modo visualización/navegación claramente diferenciado del modo seleccionar para registrar; evitar que el usuario edite CAD desde el panel de registro.

### RF-06. Pestaña 2: Control de Ingresos — consulta simple, no otro módulo

1. Mantener encabezado **«Trazabilidad y Control de Ingresos»** y tabla existente por **almacén activo**.
2. Campos que aparecen en las capturas originales: almacén, N.º ingreso, N.º manifiesto, cliente/consignatario, producto, cantidad, celdas ocupadas, fecha, responsable, estado y acción **«Ubicar en Plano»**. Adaptar a datos verdaderos de API; no fabricar columnas nuevas ni añadir pestañas.
3. Búsqueda por número de ingreso, propietario/cliente, producto, documento según datos disponibles; filtros mínimos compatibles con la interfaz actual, no una consola financiera/de Kardex.
4. «Ubicar en Plano» lleva a la pestaña 1, selecciona almacén/piso correspondientes, ajusta zoom y **destaca temporalmente solo los cuadrantes vinculados al registro**, sin abrir editor CAD ni mover mercancía.
5. Si un ingreso tiene varias ubicaciones o pisos, mostrar lista localizable y permitir focalización clara sin confundir cantidades.
6. No reproducir «Kardex / movimientos», «Maestros M03», «Bloqueos», formularios de entrada, botones de simulación de salidas ni submenús nuevos. La API puede conservar sus conceptos y endpoints existentes sin exponer nuevas pestañas aquí.
7. Si no hay ingresos: estado vacío veraz; si hay error de red: estado de error con reintento, no tabla ficticia ni «0 registros» falsamente presentado como consulta exitosa.
8. Paginación/ordenado cuando el volumen real lo justifique, sin romper títulos y navegación ni descargar toda la BD innecesariamente.

### RF-07. Pestaña 3: Diseñador CAD & Medidas — administración completa

1. Conservar las funciones del HTML V2/V05: herramientas de **rectángulo, pincel, mover**, limpiar selección, asignar tipo después de seleccionar, agrupar, editar propiedades, liberar, controlar capas, zoom, leyenda, métricas, modos de selección, deshacer/rehacer, versiones y exportación de borrador para diagnóstico.
2. **Alta y gestión de pisos por almacén** desde esta misma pestaña. Cuando se elige piso 2/3, superponer como guía opaca/difuminada el/los niveles inferiores alineados, bloqueando hit-test del fondo.
3. El perímetro negro es **el real del piso activo**; si un piso superior tiene huella menor, se ve debajo PB desvanecida en su posición correcta. Las celdas fuera del piso activo no son editables.
4. Editar contornos y zonas con medidas reales y comprobación de dependencias; no forzar cambios a almacenes con datos de inventario.
5. El diseño deja rastros/estado borrador, publicación por autorización separada y log de revisión. Exportar JSON es una función diagnóstica o de exportación (permisos y sin secretos), no sustituto del guardado en BD.
6. Crear nueva revisión del plano y publicar son operaciones distintas; si existe versión publicada con ocupación, las referencias a celdas/ubicaciones deben conservar su consistencia histórica.
7. Un piso puede tener capas independientes de zonas/bloqueos físicos/puertas/pasillos; añadir nuevos tipos solo si tienen una regla de negocio concreta y autorizada. No introducir nuevos apartados de navegación.

## 5. Modelo espacial y matemático propuesto (contrato a concretar según código)

**NOTA:** El siguiente modelo es *conceptual*; el agente debe decidir su representación exacta tras estudiar el esquema y migraciones actuales, mantener claves compuestas de organización y escribir una ADR sobre las alternativas. **No generar automáticamente tablas duplicadas con estos nombres sin el análisis previo.**

```text
Organización
  └─ Almacén físico [UUID, código, metadatos, contorno base]
       ├─ Nivel físico [UUID, piso, elevación, altura, contorno real]
       │   └─ Revisión de plano [UUID, borrador/publicado]
       │        ├─ Malla [origen, resolución m/celda, transformación, extensión]
       │        ├─ Grupo CAD [UUID, tipo, nombre, estilo, restricciones]
       │        │    └─ Membresía de celdas [nivel, fila, columna, revisión]
       │        ├─ Ubicación operativa [UUID auténtico ↔ celdas operativas]
       │        └─ Referencia a las capas inferiores [solo render, no dato duplicado]
       └─ Ingreso/documento/partida de mercancía
            └─ Movimiento de inventario inmutable
                 └─ Asientos/ubicaciones/saldos y asignaciones por celda
```

**Identidad de una celda:** como mínimo `(organizacion_id, almacen_id, nivel_edificio_id, revision_plano_id, fila, columna)`; para inventario operacional conviene usar `ubicacion_id` estable por mapeo versionado, sin hacer depender el libro contable de coordenadas de una revisión modificable. Si la BD exige un UUID por cuadrante, crear relación única y validada. Registrar el significado y duración de IDs cuando se publique una nueva revisión. **No reutilizar IDs entre almacenes/pisos para entidades diferentes.**

**Dimensiones y áreas:** `lado_celda_m > 0`, `area_celda_m2 = lado_celda_m ^ 2` para celda completa, `area_plano_m2 = área del polígono` (Shoelace), `area_asignable_m2 = suma real de celdas válidas` bajo regla de borde; advertir diferencias por remanentes. Un zoom de 125 % no modifica medidas. Las formas de L/T/trapecio personalizadas se almacenan como vértices reales `(x_m, y_m)` y el render toma una transformada única por almacén/piso.

**Anclaje/transformación:** origen compartido del edificio, ejes X/Y y unidades coherentes. Piso superior igual o desplazado respecto a PB según diseño real; conservar `(x,y)` mundiales y escala, aplicar traslación solo a viewport. La opacidad del piso inferior se aplica **únicamente al dibujo**, no a su valor en BD ni a reglas de interacción. El lienzo fantasma debe usar `pointer-events: none` o diseño equivalente; el hit-test comprueba siempre `nivel_activo`.

**Grupos:** se puede almacenar el conjunto de celdas de manera normalizada o sparse/RLE, con índices y garantías de no solapamiento. Tipologías de UI `estiba`, `pasillo`, `bloqueada`, `puerta_rampa` se mapean a `finalidad` y `elementos_planos` existentes mediante catálogo/reglas, dejando el significado de bloqueo físico independiente de `bloqueos_inventario` (cuarentena/retención comercial).

**Ocupación:** estados separados: `habilitación física` (habilitada/inhabilitada/bloqueada físicamente), `función` (estiba/pasillo/etc.), `ocupación` (libre/parcial/completa) y `movimiento contable` (saldo real por partida/ubicación). Una celda no implica una cantidad fija de cajas. Si hay distribución multicelda, debe poder reconstruirse exactamente cantidad total y por ubicación, con asientos e historial, nunca por la cantidad de píxeles pintados.

**Concurrencia:** bloqueos o control de versión optimista y constraints SQL para asignar celdas, alterar contornos, publicar revisiones y registrar mercancía simultáneamente; verificar existencia y permisos en la transacción, idempotencia por clave estable de operación, códigos de conflicto claros y posibilidad de releer/reintentar. Usar transacciones de alcance bien definido y consistencia con notificaciones/auditoría.

## 6. Contratos de interfaz y API (reutilizar primero lo existente)

**Rutas observadas en ZIP, bajo prefijo global `/api/v1`:**

| Existente | Función |
|---|---|
| `GET /almacenes` | Lista almacenes permitidos. |
| `POST /almacenes` | Crea almacén físico. |
| `GET/POST /almacenes/:almacenId/planos` | Lista y crea revisiones. |
| `GET/PUT /planos/:versionPlanoId` | Lee y sincroniza plano. |
| `POST /planos/:versionPlanoId/validar` | Valida revisión. |
| `POST /planos/:versionPlanoId/publicar` | Publica revisión. |
| `GET/POST /almacenes/:almacenId/niveles` | Lista/crea niveles. |
| `GET/POST /almacenes/:almacenId/zonas` | Lista/crea zonas. |
| `GET /almacenes/:almacenId/ubicaciones` | Obtiene ubicaciones. |
| `POST /almacenes/:almacenId/ubicaciones/generar-matriz` | Genera ubicaciones. |
| `GET/POST ... /inventario/...` | Maestros y movimientos, consultar implementación y DTO reales. |

El agente definirá qué **capacidades faltan realmente** (por ejemplo, edición de metadatos de almacén/piso, edición de contorno, sincronización raster, asociación celda↔ubicación, consulta trazabilidad filtrada, localización, validación de reservas, guardado parcial) y decidirá si **extender endpoints existentes** o exponer endpoints nuevos **mínimos**, documentados y versionados. No cambiar arbitrariamente rutas utilizadas por otros módulos.

**Contratos mínimos de respuesta a consensuar**: ID real de almacén/piso/plano/grupo/ubicación/movimiento; versión de fila para concurrencia; campos `organizacion_id` derivados del usuario autenticado en servidor y no confiados al frontend; autor/fecha reales; saldo/capacidad procedente de datos reales; resultado de validación de plano; identificador de idempotencia; situación completa de guardado/publicación.

**Ejemplo ilustrativo de payload — NO copiar sin validar contra DTO**:

```json
{
  "almacenId": "<UUID existente y autorizado>",
  "nivelEdificioId": "<UUID de piso activo>",
  "versionPlanoId": "<UUID de revisión permitida>",
  "ubicaciones": [
    {"ubicacionId": "<UUID real>", "fila": 4, "columna": 7}
  ],
  "partidaMercanciaId": "<UUID real>",
  "cantidad": "<decimal positivo>",
  "unidadMedidaId": "<UUID real>",
  "numeroIngreso": "<texto validado por negocio>",
  "referencia": "<documento o expediente existente si aplica>",
  "claveIdempotencia": "<UUID único por operación de negocio>"
}
```

Nota: `<...>` son marcadores documentales, no datos reales ni JSON válido para transmitir. El servidor nunca debe confiar en la ocupación declarada por el cliente: valida celdas, pertenencia, disponibilidad, límites de capacidad, saldos y autorización nuevamente.

## 7. Integridad, seguridad, auditoría, notificaciones y accesibilidad

### 7.1 Integridad transaccional

- «Guardar cambios del plano»: actualiza una **revisión borrador**, asociaciones espaciales, índices de celdas, versionado, auditoría y evento outbox en una transacción o unidad consistente. Rechaza celdas fuera de perímetro, conflictos y cambios incompatibles con saldo.
- «Registrar ingreso»: validar documento/cliente/partida/cantidad/ubicaciones; registrar movimiento y asientos; vincular celdas reales; actualizar visualización **desde respuesta confirmada de servidor**. No transaccionar en `localStorage` ni marcar «Guardado» por una escritura de JS.
- «Publicar plano»: validación geométrica + dependencias + permisos específicos de publicación; firma lógica de versión/revisión; transacción que actualice estado sin pisar la versión ya publicada.
- «Nuevo almacén/piso»: creación coordinada de dependencias, idempotencia o compensación explícita ante fallos parciales; no quedar con un selector que apunta a registros inexistentes.
- Eliminaciones/desactivaciones condicionadas a existencia de hijos; nunca reescribir la historia de movimientos/asientos ya contabilizados.

### 7.2 Seguridad y trazabilidad

- AuthGuard, RolesGuard y **permisos de acción exacta** en API; RLS en PostgreSQL y aislamiento por organización para lecturas/escrituras/descargas.
- Nunca suministrar organizaciones/clientes de terceros; probar acceso cruzado (`almacen_id`, `nivel_id`, `ubicacion_id` manipulados). No confiar en ids provenientes de UI.
- Cada creación, edición, liberación, cambio de contorno, piso, permiso, asignación, ingreso y publicación deja registro auditable con responsable, timestamp, entidad, antes/después y motivo cuando aplique. No confiar en auditoría solo del frontend.
- Notificaciones transaccionales usando outbox donde el producto realmente lo requiere; no generar tormentas de notificaciones por cada cuadrante pintado si una operación lógica de guardado agrupa muchos.
- No añadir token de sesión a URL, no registrar secretos/PII en logs, respetar reglas de cookies seguras/CSRF y manejo de errores sin filtrar SQL ni credenciales.
- Feedback UX: guardando, guardado confirmado, conflicto, sin conexión, borrador pendiente, error, reintento. Diferenciar claramente cambios no publicados y publicados.

### 7.3 Accesibilidad y rendimiento

- Operaciones con mouse, Pointer Events, táctil y teclado (alternativa por lista/selector), etiquetas accesibles, foco en modal, cierre Escape, botones cómodos, tooltip de coordenadas y contraste suficiente.
- Canvas/SVG para geometría real, separación de layers y hit-testing por coordenadas métricas, zoom/pan estable, renderizado incremental/virtualización para grandes depósitos y varios pisos; registrar benchmarks representativos.
- Desvincular la animación de capas inferiores del inventario: cambios de opacidad no hacen llamadas de escritura ni reordenan celdas.
- Responsivo en escritorio/tablet/móvil; la tabla de ingresos conserva legibilidad/scroll y el panel lateral no tapa arbitrariamente el plano.

## 8. Flujo de migración desde CAD por objetos a CAD por cuadrantes

**La migración debe preservar historia y compatibilidad.** El agente entregará un diseño específico después de consultar el esquema ejecutado, datos y cardinalidades reales. No hacer cambios destructivos a ciegas.

1. **Inventario previo de datos:** almacenes, planos publicados/borradores, pisos, zonas, elementos_planos, ubicaciones, movimientos/asientos/saldos, documentos vinculados y relaciones externas. Fotografiar conteos, integridad de FK, versiones y SHA de scripts.
2. **Diseño de compatibilidad:** asignar `almacen_id`, `nivel_edificio_id` y revisión a cada objeto existente; transformar polígonos previos a agrupaciones/celdas bajo reglas explícitas de rasterización. Mantener original del polígono/objeto y relación a nueva identidad. No inventar celdas en remanentes de borde.
3. **Esquema aditivo:** migraciones SQL con constraints, claves compuestas, índices, RLS y triggers, sin perder ni reinterpretar movimientos históricos. Mantener base de datos migrable incrementalmente desde el estado real, actualizado `manifiesto.json` y hashes.
4. **Backfill controlado e idempotente:** conversión en transacciones/lotes; inconsistencias a una cola/reporte de revisión humana (sin supuestos de capacidad u ocupación). No suplantar datos faltantes por `100`, fechas fijas, `cliente ejemplo`, ubicaciones falsas o defaults de producción.
5. **Compatibilidad temporal:** lectura del viejo modelo si es necesario, adaptadores read-only/versionados y feature flag para el nuevo editor. No permitir doble escritura divergente sin garantías; definir con claridad punto de corte.
6. **Validar diferencias:** conteos por almacén/piso, área antes/después, celdas de estiba, ocupación y saldos por ubicación, asientos, historial de ingresos, permisos, triggers, auditoría y vistas. **Saldos monetarios/de mercancía jamás cambian como efecto de redibujar.**
7. **Publicación y despliegue:** backup probado, despliegue controlado, smoke tests con datos reales existentes y rollback definido. Una migración que agrega datos no se revierte borrando registros generados; plan de rollback compatible (lecturas antiguas o restauración validada) antes de ejecutar.
8. **Desmantelamiento:** retirar rutas/componentes duplicados solo tras comprobar que ningún módulo los consume. Mantener referencias históricas/contratos mientras sean necesarias.

**Bloqueador de consistencia heredado:** el ZIP incluye `20261009180000_11_expedientes_documentales.sql` pero `manifiesto.json` solo declara 10 migraciones; también había diferencias con `esquema-completo.sql`. El agente deberá inspeccionar si esto ya se corrigió en `HEAD`; si no, documentar y resolver antes de nuevos incrementos SQL (sin mezclar correcciones de M06 con migraciones M03 en un único commit opaco).

## 9. Plan profesional de implementación por incrementos cerrados

**No empieces editando cientos de archivos simultáneamente.** Cada fase debe tener evidencia, pruebas, documentación y commit(s) pequeños. Las fases pueden subdividirse según dependencias reales.

| Fase | Objetivo | Entregable verificable | Puerta de calidad |
|---|---|---|---|
| F0 | Inspección de `HEAD`, ramas/remotos, base aplicada, dependencias M03/M06, auditoría/roles | Diagnóstico del código real, matriz de impacto, riesgos y ADR de malla/ocupación/pisos | Sin cambios funcionales y sin credenciales en informe |
| F1 | Correcciones bloqueantes de integridad/despliegue relacionadas | Migraciones/roles/contratos reparados donde aplique | Instalar BD limpia, permisos/aislamiento probados |
| F2 | Modelo espacial/migraciones | Esquema compatible para contornos/pisos/malla/grupos/ubicaciones | Rollforward/backfill y constraints verificados |
| F3 | API de almacenes/pisos/planos | CRUD real, validadores y controles de concurrencia | Tests de API/RLS/geométricos con datos aislados |
| F4 | UI global multi-almacén | Selector, alta/edición, contorno real y estado de carga | Switch múltiples almacenes, 0 mezcla de datos |
| F5 | Diseñador CAD y niveles superpuestos | Herramientas V2/V05, pisos, ghost no interactivo | Tests UI de forma L/T/trapecio y pisos 1–3 |
| F6 | Registro real desde pestaña 1 | Asignación célula↔ubicación↔movimiento, UI y transacción única | No falso éxito ni inventario ficticio, reintentos idempotentes |
| F7 | Consulta real en pestaña 2 | Tabla simple + «Ubicar en Plano» | Filtro por almacén/piso y trazabilidad verificada |
| F8 | Compatibilidad, pruebas y endurecimiento | Suite completa unit/integración/E2E/negativa/concurrencia/performance | Build limpio y cobertura de escenarios críticos |
| F9 | Documentación final, revisión y entrega | ADR, matrices, handoff, changelog, commits/PR y release notes | Checklist completo, sin claims de pruebas no corridas |

**Qué cuenta como fase terminada:** código + migraciones necesarias + pruebas que efectivamente pasan + evidencias/limitaciones + documentación actualizada + commit atómico. Si una fase está incompleta, marcarlo y no pasarla por «completada».

## 10. Casos de aceptación exhaustivos y evidencia exigida

Cada caso se ejecuta en BD de pruebas aislada y navegador representativo cuando corresponda; registrar: ID, prerequisitos, pasos, resultado esperado, resultado observado, log/captura, commit y estado. Datos de prueba **técnicos** y explícitos en entorno de pruebas, nunca sembrados en producción.

### Multi-almacén

- **AC-01** Crear almacén A rectangular: contorno real negro, pisos solicitados, sin datos ajenos.
- **AC-02** Crear almacén B en L: contorno negro en L, ninguna línea negra de rectángulo exterior ficticio.
- **AC-03** Crear almacén C en T, D trapecio y E polígono personalizado: geometría correcta y área calculada.
- **AC-04** Rechazar polígonos degenerados, con autointersección, valores NaN, fuera de dimensiones y con área nula.
- **AC-05** Cambiar entre 3+ almacenes: ninguna celda/zona/ingreso/formulario heredado por accidente; persistencia tras recargar.
- **AC-06** Rechazar código duplicado dentro de organización sin afectar otros almacenes; control de acceso cruzado.
- **AC-07** Editar perímetro de almacén vacío y recalcular malla/área sin corromper versión; impedir truncar inventario real.

### Pisos y superposición

- **AC-08** Crear almacén de un piso y añadir segundo/tercero desde CAD: IDs y registros correctos.
- **AC-09** Seleccionar P2: contorno activo y zonas nítidas, P1 debajo atenuado en su posición original.
- **AC-10** P2 de menor tamaño: al ver la PB expuesta alrededor, el borde activo sigue al P2 real y no al rectángulo exterior.
- **AC-11** P3 de menor tamaño: superposición ordenada, opacidad configurable sin modificación de datos.
- **AC-12** Intentar pintar/seleccionar/registrar celda P1 mientras P2 activo: bloqueado en UI **y** backend.
- **AC-13** Un mismo `(fila,columna)` en P1 y P2 no comparte UUID operativo ni cantidad; referencias con piso inequívoco.
- **AC-14** Editar nombre/elevación/perímetro de piso vacío; impedir eliminar piso con zonas, ubicaciones o mercancía.
- **AC-15** Cambiar piso sin perder selección vigente no guardada silenciosamente; solicitar guardar/descartar.
- **AC-16** Ver/ocultar referencia inferior sin eventos de edición del piso de fondo.

### Diseño CAD

- **AC-17** Pintar celdas por pincel/rectángulo, asignar función **después**, guardar y recuperar desde BD.
- **AC-18** Grupo en celdas inconexas: política explícita comprobada (rechazo/división/soporte documentado).
- **AC-19** No poder seleccionar cuadrante parcial inválido ni exterior a perímetro.
- **AC-20** No permitir solapamiento incompatible entre dos grupos en mismo piso/revisión; zonas físicas separadas de ocupación.
- **AC-21** Editar nombre, color, finalidad, observaciones y restricciones de grupo: persistencia/auditoría correctas.
- **AC-22** Deshacer/rehacer cambios de borrador sin borrar historial contable ni datos publicados.
- **AC-23** Guardar borrador, validar y publicar como operaciones distintas con autorizaciones exactas.
- **AC-24** Intentar convertir estiba ocupada en pasillo o eliminar una ubicación con saldo: operación rechazada con diagnóstico.
- **AC-25** Cambio de zoom a distintas escalas: no cambia superficie real, celda métrica ni alineación P1/P2.

### Registro y consulta

- **AC-26** Registrar ingreso de mercancía desde **pestaña 1** con usuario autorizado y celdas de estiba reales: transacción confirmada y UUIDs verídicos.
- **AC-27** Consultar el ingreso en **pestaña 2** y localizarlo por «Ubicar en Plano»; resaltar exactamente las mismas celdas en pestaña 1.
- **AC-28** No permitir registro en pasillo, puerta/rampa, área bloqueada, exterior, piso fantasma, celda incompatible o almacén distinto.
- **AC-29** Simular caída de API antes de commit: UI indica error, no guardado, no registro falso ni saldo alterado.
- **AC-30** Timeout después de commit: reconciliar por idempotencia, sin duplicar movimiento ni perder referencia.
- **AC-31** Dos operadores asignando una misma celda simultáneamente: uno prevalece/operación se serializa, el otro recibe conflicto con estado actualizado.
- **AC-32** Una operación multicelda se cuenta una única vez en cantidad global y se distribuye correctamente; no contar N veces.
- **AC-33** Consulta vacía y consulta con error se distinguen; ni clientes, fechas, ubicaciones o cantidades de relleno.
- **AC-34** Buscar por documento/cliente/producto/número y verificar que la consulta solo devuelve el almacén activo.
- **AC-35** Reiniciar web/API/PostgreSQL: el mapa y tabla reconstruyen únicamente el estado persistido confirmado.

### Seguridad, integridad, documentación y operación

- **AC-36** Permisos `consultar` no permiten crear, publicar ni mover inventario; permisos de edición no implican publicar.
- **AC-37** Acceso a organización/almacén/piso ajeno por URL/ID manipulado produce rechazo sin filtración de metadatos.
- **AC-38** Verificar auditoría de usuario/fecha/deltas/entidad en crear almacén, piso, zona, revisión y movimiento.
- **AC-39** Error de DB, red, DTO o FK deja transacción atómica y salida de usuario comprensible.
- **AC-40** Migraciones limpias y sobre BD preexistente, backup/restauración de ensayo, constraints y manifiesto íntegros.
- **AC-41** Frontend y backend compilan, tests automatizados corridos y documentados, sin rutas de test inexistentes.
- **AC-42** Revisión visual desktop/tablet/móvil y controles táctiles/teclado de celdas/zoom/menús.
- **AC-43** Cambiar de almacén durante formulario incompleto no mezcla registros ni pierde borrador sin advertir.
- **AC-44** Moverse entre pestañas mantiene un único almacén activo y las celdas correctas; tab 2 sin subpestañas nuevas.
- **AC-45** Validez del rastro `ingreso → documento/cliente/partida → movimiento → ubicaciones/celdas → piso → almacén`.
- **AC-46** Exportación JSON/diagnósticos contiene datos autorizados, sin token ni secretos ni acceso cruzado; se etiqueta claramente como exportación y **no guardado**.
- **AC-47** Prueba de rendimiento con cuadrícula grande y varios pisos (definir métricas y límites con datos de entorno, no suponer 60 FPS en cualquier equipo).
- **AC-48** Validar inventario histórico intacto tras migración y nueva publicación del plano; reportar diferencias cuantitativas igual a cero o justificadas.

## 11. Git, ramas, commits, PR y gobierno del avance

### 11.1 Descubrimiento y protección inicial

1. Inspeccionar repositorios reales y remotos (`git status`, `git branch`, `git remote`, log, tags, protecciones, PR abiertos). El ZIP puede contener frontend/backend/BD bajo un mismo árbol, **pero no demuestra que todos se versionen en el mismo Git**; no inferir raíz por carpeta ni empujar a un remoto equivocado.
2. Registrar SHA inicial de cada repositorio, base de trabajo, nombre de rama, cambios sin commitear y estado de CI. **No pisar cambios previos del usuario**. Ante worktree sucio, separar y preservar archivos; no hacer `reset --hard`, `clean -fd`, rebase destructivo ni `push --force`.
3. Crear rama de funcionalidad desde referencia actual y estable, p. ej. `feature/m03-multi-almacen-cuadrantes-pisos-v05`. Si hay repos independientes de frontend, backend y esquema, crear **ramas coordinadas** y documentar las dependencias y SHAs entre ellas.
4. Antes de escribir: comparación de estructura original, contrato de API, esquema, cambios recientes y estrategias de migración; fijar alcance de la primera iteración en `analisis-previo.md`.

### 11.2 Commits atómicos, legibles, sin datos sensibles

Ejemplos de títulos descriptivos en español (ajustar a cambios que **realmente** se hicieron):

```text
chore(m03): documentar diagnóstico y estrategia de evolución CAD
fix(bd): corregir consistencia de manifiesto y esquema de migraciones
feat(bd): agregar modelo versionado de cuadrantes y contornos por piso
feat(api): administrar almacenes y niveles con validación geométrica
feat(web-m03): incorporar selector multi-almacén y perímetro real
feat(web-m03): habilitar editor CAD por cuadrantes y capas inferiores
feat(api-m03): vincular ubicaciones y movimientos de forma transaccional
feat(web-m03): registrar mercancía desde el plano sin éxito ficticio
feat(web-m03): consultar ingresos y localizar cuadrantes
fix(seguridad-m03): exigir permisos diferenciados para publicar planos
test(m03): cubrir aislamiento, geometría, concurrencia y persistencia
docs(m03): actualizar trazabilidad, migraciones, guías y handoff
```

Cada commit debe agrupar un cambio coherente, compilar cuando razonablemente sea posible y acompañar pruebas/documentación pertinentes. Nunca combinar un arreglo de M06 con cambios CAD sin explicación. Para cada incremento mantener tabla de **commit SHA → objetivo → archivos → pruebas reales → estado → siguiente paso**. Los commits deben preservar autoría/configuración Git del usuario. No incluir ZIPs con secretos, archivos `.env`, credenciales, capturas privadas, binarios generados o bases de datos.

### 11.3 Pull request y revisión

- Usar PR hacia la rama objetivo existente; no hacer merge automático sin aprobación explícita ni saltar revisiones/protección de rama.
- Descripción: problema, alcance funcional, decisiones arquitectónicas, compatibilidad, migraciones, riesgos, rollback, capturas de tres pestañas y pisos superpuestos, tabla de pruebas realizadas, limitaciones y enlace a documentación.
- No atribuir «pruebas aprobadas» si solo se escribió un test. Evidencias: logs, nombre del comando, entorno, fecha, casos fallidos/omitidos; secretos sanitizados.
- Mantener el branch actualizado según política del repo; resolver conflictos respetando cambios de otros agentes. Si dos agentes trabajan en paralelo, asignar dominios (UI/API/BD), contratos versionados y PR coordinados, sin compartir trabajo no commiteado como dependencia oculta.
- Etiquetar release/versión cuando la política y el usuario lo autoricen; documentar compatibilidad y SHA de las tres capas; preparar nota de despliegue/rollback.

### 11.4 Continuidad por sesiones

Actualizar los documentos **antes de abandonar cualquier sesión**: qué se hizo y con qué SHA, qué falta, qué está bloqueado, cuáles pruebas corrieron realmente, cómo levantar el entorno y cuál es exactamente el próximo paso. Otro agente debe poder reanudar sin conjeturas ni pedir la misma información otra vez.

## 12. Documentación obligatoria a actualizar profesionalmente

| Documento | Información que debe mantenerse |
|---|---|
| `AGENTS.md` | Normas M03: tres pestañas, cuadrícula, multi-almacén, pisos con ghost y conducta Git/seguridad; evitar contradicciones con reglas actuales. |
| `analisis-previo.md` | Comparación código anterior/nuevo, riesgos, decisiones de arquitectura, AD(R), rutas afectadas, plan por incrementos y dependencias. |
| `registro-hallazgos.md` | Problemas observados con evidencia, severidad, causa raíz, decisión, estado, pruebas, commit que los resuelve. No marcar cerrado por intención. |
| `matriz-trazabilidad.md` | Para RF-01…RF-07 y AC-01…AC-48: requisito ↔ pantalla ↔ servicio ↔ endpoint ↔ tabla ↔ validación ↔ test ↔ commit/estado. |
| `cobertura-auditoria.md` | Tablas nuevas/cambiadas, triggers/RLS/caminos de escritura, pruebas de actor/deltas, cambios multicelda y publicación. |
| `estado-implementacion.md` | Estado REAL de cada fase/módulo, versiones, pruebas ejecutadas, fallos/pendientes; corregir declaraciones antiguas demasiado optimistas. |
| `guia-ejecucion-local.md` | Variables efectivas de entorno, comando para levantar BD/API/web, migraciones, pruebas, usuario inicial seguro; sin credenciales en texto. |
| `HANDOFF.md` | Estado exacto de reanudación, ramas/SHAs, contratos pendientes, bloqueos, matriz de resultados, próximos 3 pasos. Retirar cualquier clave real visible. |
| `Base_Datos_Gestion_Operativa_v06/LEEME.md` | Evolución física de almacenamiento, pisos/mallas, compatibilidad, migraciones y verificación de esquema. |
| `manifiesto.json`, `esquema-completo.sql`, `validacion-esquema.json` | Aplicación completa, hashes y coherencia del esquema; generación correcta después de cada migración. |
| `contratos-modelos.ts`, `contratos-operaciones.ts`, `diccionario-completo.json/.csv` | Entidades y operaciones reales añadidas; no copiar pseudomodelos como si ya existieran. |
| Documentos de prueba `test-e2e-*.py` y configuración real del test runner | Ajustar pruebas existentes y agregar nuevas sin falsear resultados. |
| `README.md` / `CHANGELOG.md` / `docs/decisiones/ADR-*.md` si procede | Resumen de cambios, arquitectura/migración, razón de selección de render/modelo y procedimientos de despliegue/rollback. |

**Reglas de redacción:** español claro y preciso; conservar formato existente; enlaces relativos comprobables, diagramas Mermaid/árboles cuando aporten; numeración de decisiones, estados `pendiente/en curso/implementado/verificado/bloqueado`; fecha, autor de commit, ramas y evidencia. Actualizar siempre **junto al código** y nunca relegarlo a una tarea vaga final. Las credenciales/secretos no pertenecen al handoff ni a documentación del sistema.

## 13. Revisión global de hallazgos anteriores que afectan el entorno

El análisis estático anterior identificó problemas fuera y dentro de M03. **No convertir esto en autorización para rediseñar M00–M08**; verificar su vigencia en la rama actual y corregir solo lo que bloquee el funcionamiento seguro de M03, creando tickets/PR separados para el resto.

| ID anterior | Riesgo reportado | Impacto en esta implementación |
|---|---|---|
| H01 | Falso éxito de inventario por fallback local | **Bloqueante M03: eliminar éxito ficticio.** |
| H02/H10 | Migración documental ausente y DDL desactualizado | **Bloqueante para nuevas migraciones correctas y un entorno reproducible.** |
| H03/H04 | Roles técnicos incongruentes/secretos por defecto o divulgados | **Bloqueante de seguridad/arranque.** |
| H05/H18 | Permisos de negocio demasiado amplios | **Bloqueante para edición y publicación de plano.** |
| H06 | Transferencias financieras no atómicas | No modificar M00 aquí; crear incidencia independiente salvo dependencia real. |
| H07/H12/H15/H24 | Seguridad/ruta/atomicidad de archivos | Validar integraciones documentales usadas por ingresos; corregir por PR dedicado si bloquean. |
| H08/H25 | Token web en `localStorage`/URL | No perpetuar el patrón con la nueva interfaz. |
| H09 | Inventario mostrado con cantidades/clientes/fecha inventados | **Bloqueante M03: tablas/visualización solo con datos reales.** |
| H11 | Endpoint de propietarios consultado con ruta inexistente | Evaluar integración de cliente/propietario con M03/M06 antes del autocompletado. |
| H13/H14 | Corrección de asistencia/zonas horarias | No expandir UI M02 aquí; usar zona horaria correcta de la organización en registros. |
| H16/H17 | Bootstrap abierto/contador de intentos | Tratar como deuda de seguridad separada si aún existe. |
| H19/H20/H28 | Proxy local fijo, scripts incompletos y env incoherente | Corregir requisitos de desarrollo/despliegue y verificación reproducible de M03. |
| H21 | Versionado documental duplicado | Evitar replicar patrón en versionado de planos y celdas. |
| H22 | Monolito de página M03 | **Refactorización de responsabilidades como parte de M03.** |
| H23 | Procesador outbox sin coordinación entre instancias | Verificar idempotencia de nuevas notificaciones, no reescribir worker sin evidencia. |
| H26 | Claves de idempotencia y estado API/local divergentes | **Bloqueante de registro real multicelda.** |
| H27 | Límites globales de tamaño y abuso no finos | Validar tamaño de payload de muchas celdas y límite de operaciones. |

La lista no equivale a una reauditoría dinámica de todos esos puntos hoy; el agente debe **confirmar su vigencia**, registrar decisión/alcance y no marcar resuelto sin prueba.

## 14. Restricciones explícitas / cosas que están PROHIBIDAS

- NO volver a insertar rectángulos CAD flotantes como mecanismo primario de creación de zonas.
- NO mostrar un perímetro negro rectangular alrededor de un almacén en L/T/trapecio si esa no es su forma física.
- NO limitarse a deshabilitar celdas externas y hacer pasar el rectángulo contenedor por perímetro real.
- NO convertir las plantas superiores en pestañas de mapas totalmente aislados sin guía visual inferior.
- NO permitir interacción con piso inferior fantasma.
- NO mover «registro de mercancía» de la pestaña 1 a la pestaña 2.
- NO agregar Kardex, movimientos, maestros, bloqueos, salidas nuevas o formularios duplicados en «2. Control de Ingresos».
- NO eliminar «+ Nuevo Almacén», selector multi-almacén, CAD V2, medidas, zoom, capas, pincel, rectángulo, deshacer/rehacer ni exportación diagnóstica.
- NO usar `localStorage`/memoria/browser JSON como registro oficial, mostrar éxito tras fallo de API ni inventar cantidad, propietario, documento, fecha, ubicación o responsable.
- NO registrar cantidades por cada celda duplicando el ingreso total.
- NO añadir dependencias, microservicios, nuevas pantallas ni librerías por moda sin justificar necesidad y mantenimiento.
- NO alterar historia ni saldos al migrar contornos.
- NO ignorar permisos/RLS/auditoría, ni registrar secretos.
- NO reescribir por completo el sistema o eliminar módulos previos por simplificación.
- NO escribir «completado» en documentación si faltan compilación, pruebas o migración real.
- NO hacer commits gigantes, `push --force`, cambios directos en `main` sin flujo aprobado ni merges automáticos no autorizados.

## 15. Entrega final que debe producir el agente

**Entregar solamente cuando cada requisito aplicable tenga estado trazado:**

1. Resumen ejecutivo de diferencias antes/después y decisiones técnicas (especialmente geometría, malla↔ubicación y pisos/ghost).
2. M03 real, conectado al backend y PostgreSQL, con los tres apartados exactos, multi-almacén, piso real, contorno geométrico y registro/consulta coherentes.
3. Migraciones y contratos incrementales, scripts de comprobación, plan de backfill/rollback y evidencias del estado de BD (sanitizadas).
4. Pruebas unitarias/integración/E2E, negativas, seguridad/concurrencia y resultados ejecutados, con fallos honestamente informados.
5. Actualización completa de la documentación del punto 12 y tabla de trazabilidad RF/AC.
6. Listado de cambios por ruta, commits SHAs y ramas por repositorio, estado del PR, riesgos restantes y siguiente paso exacto.
7. Capturas de las **tres pestañas originales**, de un almacén irregular, del segundo/tercer piso con el inferior atenuado y del registro visible en la tabla con referencia real.
8. Documento de aceptación del usuario que explique qué está implementado y qué fue solo prototipado; no atribuir guardado real a la V05 adjunta.

**Criterio final de aceptación:** el agente puede demostrar la secuencia «crear almacén con contorno real y pisos → diseñar agrupaciones por cuadrantes → crear piso y verlo superpuesto sin editar el inferior → registrar mercancía real desde el plano → consultar ese ingreso en la segunda pestaña → ubicarlo exactamente en sus celdas → recargar/reiniciar y encontrarlo persistido con auditoría», sin sacrificar funcionalidades existentes.

---

## ANEXO A. CÓDIGO HTML COMPLETO DE LA V05 (REFERENCIA VISUAL ÍNTEGRA)

**Archivo incluido:** `Previsualizacion_M03_MultiAlmacen_V05.html`. Lo que sigue es su contenido **literal, íntegro y sin ediciones**. La V05 es un prototipo autónomo con datos demostrativos locales; NO implementa persistencia real, permisos de servidor, transacciones ni migraciones. **Al implementar producción, reconstruir sus interacciones sobre componentes React/NestJS y BD reales; no copiar los registros de muestra ni tratar los botones de simulación como guardado.**

<!-- INICIO_HTML_V05_LITERAL -->

`````html
<!DOCTYPE html>

<html lang="es">
<head>
<meta charset="utf-8"/>
<meta content="width=device-width,initial-scale=1.0" name="viewport"/>
<title>Los Andes | Depósito e Inventario M03 · Multi-almacén + pisos superpuestos V05</title>
<style>
:root{--ink:#19263b;--secondary:#62728b;--muted:#8d9aaf;--line:#e1e8f3;--surface:#fff;--background:#f3f6fc;--navy:#142340;--blue:#2863e6;--blue-deep:#184cbf;--softblue:#eaf0ff;--green:#06986e;--lightgreen:#e5f9f1;--red:#dc5060;--lightred:#fff0f1;--purple:#8559e7;--lightpurple:#f2eaff;--amber:#b77e12;--lightamber:#fff6e5;--radius:14px;--shadow:0 1px 2px rgba(19,39,79,.04),0 12px 32px rgba(19,39,79,.045)}
*{box-sizing:border-box}html,body{margin:0;min-height:100%;font-family:Inter,ui-sans-serif,system-ui,-apple-system,"Segoe UI",Arial,sans-serif;color:var(--ink);background:var(--background)}button,input,select,textarea{font:inherit}button{cursor:pointer}button:disabled{cursor:not-allowed;opacity:.45}button:focus-visible,input:focus-visible,select:focus-visible,textarea:focus-visible{outline:3px solid #95b6ff;outline-offset:2px}.icon{width:18px;height:18px;stroke:currentColor;fill:none;stroke-width:1.9;stroke-linecap:round;stroke-linejoin:round;vertical-align:-4px;flex:none}.icon.sm{width:15px;height:15px}.icon.lg{width:23px;height:23px}.small-label{font-size:11px;font-weight:800;letter-spacing:.09em;text-transform:uppercase;color:#7b8aa1}.app{min-height:100vh;display:flex;flex-direction:column}.app-header{display:flex;align-items:center;justify-content:space-between;padding:15px 25px;gap:16px;background:#fff;border-bottom:1px solid var(--line);flex-wrap:wrap}.brand{display:flex;align-items:center;gap:12px}.logo{width:43px;height:43px;border-radius:13px;background:linear-gradient(140deg,#1c51ba,#397af7);display:grid;place-items:center;color:white;box-shadow:0 5px 12px #2465da25}.brand strong{font-size:15px;display:block;line-height:1.25}.brand span{font-size:12px;color:var(--secondary)}.header-divider{height:36px;width:1px;background:var(--line);margin:0 5px}.head-title{font-weight:800;font-size:15px}.breadcrumb{font-size:12px;color:#8c9bb0;margin-top:3px}.head-status{display:flex;align-items:center;gap:12px;flex-wrap:wrap}.status-pill{display:inline-flex;align-items:center;gap:7px;font-size:12px;font-weight:750;padding:8px 11px;border:1px solid #bce8d9;background:#ebfbf5;border-radius:99px;color:#087453}.status-pill:before{content:"";width:7px;height:7px;background:#13ad77;border-radius:50%}.demo-chip{padding:8px 10px;font-size:11px;font-weight:800;border-radius:99px;background:#fff6e6;border:1px solid #f3deb9;color:#a46c09}.avatar{width:37px;height:37px;border-radius:12px;background:#eaf0ff;color:#2655be;display:grid;place-items:center;font-weight:850;font-size:13px}.main-shell{padding:18px;display:grid;grid-template-columns:246px minmax(390px,1fr) 310px;gap:16px;flex:1;min-width:0;max-width:1920px;width:100%;margin:0 auto}.card{background:var(--surface);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow)}.sidebar,.inspector{display:flex;flex-direction:column;gap:14px;min-width:0}.pad{padding:18px}.panel-head{display:flex;align-items:center;gap:9px;font-size:14px;font-weight:830}.head-icon{height:30px;width:30px;background:#edf3ff;color:#2d69e4;display:grid;place-items:center;border-radius:10px}.subtle{color:var(--secondary);font-size:12px;line-height:1.55}.sep{height:1px;background:#e8edf6;margin:17px 0}.small-section{font-size:11px;font-weight:830;letter-spacing:.085em;color:#7e8ca3;text-transform:uppercase;margin:18px 0 10px}.tool-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}.tool{display:flex;align-items:center;justify-content:center;gap:6px;padding:10px 6px;background:#fff;color:#55657b;border:1px solid #e1e7f1;border-radius:10px;font-weight:750;font-size:12px;transition:.15s}.tool:hover{border-color:#aac3fb;background:#f5f8ff}.tool.active{background:#eaf1ff;border-color:#80adff;color:#255ac8;box-shadow:inset 0 0 0 1px #80adff}.step{display:flex;align-items:start;gap:11px;margin:14px 0 0}.step-number{width:23px;height:23px;border-radius:8px;display:grid;place-items:center;background:#e9f1ff;color:#2863d0;font-weight:800;font-size:12px;flex:none}.step strong{font-size:12px;display:block;margin:2px 0 3px}.step p{color:#7a889d;font-size:11px;margin:0;line-height:1.5}.tip{background:#f2f6fe;border:1px solid #e3edfe;border-radius:11px;padding:12px;margin-top:15px}.tip strong{display:block;font-size:11px;color:#2a55ac}.tip p{font-size:11px;color:#607498;margin:4px 0 0;line-height:1.55}.type-key{display:flex;align-items:center;gap:10px;width:100%;padding:8px 0;color:var(--ink);border:0;background:transparent;text-align:left;font-size:12px;font-weight:670}.type-key .swatch{width:26px;height:26px;border-radius:8px;flex:none;border:1px solid transparent;display:grid;place-items:center}.type-key .swatch svg{width:15px;height:15px}.type-key small{font-size:10px;color:#98a6ba;margin-left:auto}.type-key:hover{color:var(--blue)}.center-col{display:flex;flex-direction:column;gap:14px;min-width:0}.editor-header{padding:16px 19px;display:flex;align-items:center;justify-content:space-between;gap:14px;flex-wrap:wrap}.editor-header h1{font-size:19px;margin:0;letter-spacing:-.035em}.editor-header p{font-size:12px;color:var(--secondary);margin:5px 0 0}.actions{display:flex;align-items:center;gap:7px;flex-wrap:wrap}.btn{border:1px solid #dfe6f3;background:#fff;border-radius:10px;padding:9px 12px;display:inline-flex;align-items:center;justify-content:center;gap:6px;font-size:12px;color:#3a4b64;font-weight:760;white-space:nowrap}.btn:hover:not(:disabled){background:#f5f8ff;border-color:#b9cafa}.btn.primary{background:#2666e8;border-color:#2666e8;color:#fff;box-shadow:0 4px 9px #2666e82a}.btn.primary:hover:not(:disabled){background:#1756da}.btn.warning{background:#fff9ef;color:#9a640f;border-color:#f5e2bf}.btn.ghost{border-color:transparent;background:transparent}.btn:disabled{box-shadow:none}.btn.icon-btn{padding:9px}.viewport-card{display:flex;flex-direction:column;min-width:0;overflow:hidden;flex:1}.viewport-top{padding:12px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;border-bottom:1px solid var(--line)}.viewport-title{display:flex;align-items:center;gap:12px}.viewport-title strong{font-size:13px}.viewport-title span{font-size:11px;color:#98a5b8}.field-select{border:1px solid #dfe7f4;background:#fff;border-radius:9px;color:#41536d;padding:8px 28px 8px 10px;font-size:12px;font-weight:700}.viewport-controls{display:flex;gap:7px;align-items:center;flex-wrap:wrap}.zoom-label{font-size:12px;font-weight:850;color:#4c6281;min-width:45px;text-align:center}.viewport-scroll{background-color:#f8faff;background-image:radial-gradient(#d5dfef 1.1px,transparent 1.1px);background-size:23px 23px;min-height:590px;height:min(70vh,710px);overflow:auto;position:relative;touch-action:pan-x pan-y;scrollbar-color:#d2dff1 transparent;scrollbar-width:thin}.stage{min-width:max-content;min-height:max-content;padding:34px;display:flex;align-items:start;justify-content:center;margin:auto}.floor-border{border:5px solid #33445e;background:#fefefe;border-radius:3px;box-shadow:0 8px 25px #1e315d20;position:relative}.floor-border:before{content:"";position:absolute;left:-5px;top:45%;height:72px;width:5px;background:#4bd6a3;z-index:2}.floor-border:after{content:"";position:absolute;right:-5px;top:70%;height:58px;width:5px;background:#4bd6a3;z-index:2}canvas{display:block;touch-action:none;cursor:crosshair;image-rendering:auto}.rulerX,.rulerY{position:absolute;color:#8c9ab1;font-size:10px;font-weight:700;pointer-events:none}.rulerX{top:-23px;left:0;right:0;text-align:center}.rulerY{top:45%;left:-39px;transform:rotate(-90deg)}.viewport-footer{padding:11px 16px;border-top:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:10px}.coordinate{font-family:ui-monospace,Consolas,monospace;font-size:11px;color:#7c8ba2}.kbd{font-size:10px;border:1px solid #e0e6ef;background:#f8faff;border-radius:5px;padding:2px 4px;color:#7c899d}.summary-strip{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}.mini-stat{padding:14px 15px}.mini-stat span{font-size:10px;color:#8c99ad;font-weight:750;display:block;margin-bottom:7px}.mini-stat strong{font-size:19px;letter-spacing:-.04em}.mini-stat em{font-size:10px;color:#8b98a8;font-style:normal;margin-left:5px}.progress{height:7px;border-radius:99px;background:#eaf0f7;overflow:hidden;margin:12px 0 6px;display:flex}.progress>span{height:100%;transition:width .2s}.metric-caption{font-size:10px;color:#8998b0;line-height:1.45}.selected-summary{background:#f1f6ff;border:1px solid #dce7ff;border-radius:11px;padding:11px;margin:13px 0;display:flex;align-items:center;gap:11px}.selected-summary .bubble{width:36px;height:36px;border-radius:10px;background:#dce9ff;color:#2254c1;display:grid;place-items:center}.selected-summary strong{font-size:15px}.selected-summary small{font-size:11px;color:#7b8ea9;display:block}.btn-wide{width:100%;padding:11px}.empty-note{border:1px dashed #d4deec;padding:15px;border-radius:10px;text-align:center;color:#8391a8;font-size:12px;line-height:1.55}.field{margin:0 0 11px}.field label{font-size:11px;font-weight:780;color:#6b7d95;display:block;margin-bottom:6px}.field input,.field select,.field textarea{width:100%;border:1px solid #dce4f0;border-radius:9px;background:#fff;padding:10px 10px;color:#233149;font-size:12px}.field textarea{resize:vertical;min-height:64px}.group-info{display:grid;grid-template-columns:1fr 1fr;gap:7px;margin:13px 0}.info-tile{background:#f5f8fd;border-radius:9px;padding:11px}.info-tile span{display:block;font-size:10px;color:#7f8ca2}.info-tile strong{font-size:13px;display:block;margin-top:5px}.pill{font-size:10px;font-weight:750;display:inline-flex;align-items:center;gap:6px;padding:5px 9px;border-radius:99px;background:#ecf5ff;color:#3569bc}.layers-head{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}.layers-head strong{font-size:14px}.layer-list{display:flex;flex-direction:column;gap:7px;max-height:305px;overflow:auto;padding-right:1px}.layer{display:flex;align-items:center;gap:9px;width:100%;padding:9px;border:1px solid #e8eef6;background:#fff;border-radius:10px;min-width:0}.layer:hover{border-color:#b5cef6}.layer.active{border-color:#7ca9fa;background:#f2f7ff}.layer-icon{width:29px;height:29px;display:grid;place-items:center;border-radius:8px;flex:none}.layer-body{min-width:0;text-align:left;flex:1}.layer-body strong{display:block;font-size:11px;white-space:nowrap;text-overflow:ellipsis;overflow:hidden}.layer-body span{font-size:10px;color:#8794a8}.layer-eye{padding:5px;background:transparent;border:0;border-radius:7px;color:#8b9aaf;display:grid;place-items:center}.layer-eye:hover{background:#ecf3ff;color:#2d67d9}.footer-note{padding:10px 18px;background:#f9fbff;border-top:1px solid var(--line);color:#7c8ca5;font-size:11px;line-height:1.5}.warning-text{color:#a86d19}.modal-backdrop{position:fixed;inset:0;z-index:70;background:#11213c99;display:none;align-items:center;justify-content:center;padding:18px;backdrop-filter:blur(3px)}.modal-backdrop.show{display:flex}.modal{max-width:485px;width:100%;background:#fff;border:1px solid #e1e8f2;border-radius:18px;box-shadow:0 25px 80px #10234148;overflow:hidden}.modal-header{padding:21px 22px 15px;border-bottom:1px solid #edf0f6;display:flex;align-items:start;justify-content:space-between;gap:16px}.modal-header h2{font-size:18px;margin:0 0 5px}.modal-header p{font-size:12px;line-height:1.5;color:#738198;margin:0}.modal-body{padding:18px 22px}.modal-row{display:grid;grid-template-columns:1fr 1fr;gap:11px}.modal-footer{padding:15px 22px;background:#f8faff;border-top:1px solid #edf0f6;display:flex;justify-content:space-between;gap:8px;align-items:center}.toast-container{position:fixed;bottom:20px;right:20px;z-index:100;display:flex;flex-direction:column;gap:9px;pointer-events:none}.toast{color:#fff;background:#223653;border-radius:11px;padding:12px 15px;max-width:390px;box-shadow:0 12px 40px #10213e34;font-size:12px;line-height:1.5;display:flex;gap:9px;align-items:start;animation:pop .18s ease-out}.toast.error{background:#af3c4d}.toast.success{background:#096a53}@keyframes pop{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}.line-title{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}.line-title h3{font-size:13px;margin:0}.line-title small{font-size:10px;color:#99a7ba}.mobile-hint{display:none}@media(max-width:1380px){.main-shell{grid-template-columns:218px minmax(360px,1fr) 272px;gap:11px;padding:12px}.pad{padding:14px}.editor-header{padding:14px}.summary-strip{gap:7px}.mini-stat{padding:11px}}@media(max-width:1080px){.main-shell{grid-template-columns:220px minmax(0,1fr)}.inspector{grid-column:1/-1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:start}.inspector>.card:last-child{grid-column:1/-1}.viewport-scroll{min-height:440px}}@media(max-width:700px){.app-header{padding:13px}.head-status{display:none}.main-shell{display:flex;flex-direction:column;padding:9px}.sidebar{display:grid;grid-template-columns:1fr}.sidebar>.card:nth-child(2){display:none}.inspector{display:flex}.viewport-scroll{height:500px;min-height:400px}.summary-strip{grid-template-columns:repeat(2,1fr)}.app-header .header-divider{display:none}.actions{width:100%}.mobile-hint{display:block;font-size:11px;color:#70819a}.modal-row{grid-template-columns:1fr}}
/* V03: Mantiene intacta la identidad visual y las herramientas V2 del editor */
.workflow-head{max-width:1920px;width:100%;margin:0 auto;padding:17px 18px 0}.workflow-intro{display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:13px}.workflow-intro strong{font-size:13px;color:#314464}.workflow-intro small{color:var(--secondary);font-size:12px}.flow-steps{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.flow-steps span{background:#fff;border:1px solid var(--line);border-radius:8px;padding:6px 10px;color:#62738c;font-size:11px;font-weight:750}.workflow-nav{display:flex;gap:7px;align-items:center;background:#eaf0fa;border:1px solid #dfe6f1;padding:6px;border-radius:15px;max-width:max-content;flex-wrap:wrap}.workflow-tab{display:flex;gap:8px;align-items:center;padding:12px 16px;border:0;border-radius:11px;background:transparent;color:#43536c;font-size:12px;font-weight:800;white-space:nowrap}.workflow-tab.active{background:#2863e6;color:white;box-shadow:0 3px 10px #2863e633}.workflow-tab[data-v="ingresos"].active{background:#05966f}.workflow-tab[data-v="cad"].active{background:#c17d1f}.workflow-tab .tabcount{font:750 11px/1 ui-monospace,Consolas,monospace;border-radius:7px;padding:5px 6px;background:#ffffff25}.workflow-tab:not(.active) .tabcount{background:#fff;color:#364f7e}.workflow-tab .tabdot{width:6px;height:6px;border-radius:50%;background:currentColor;opacity:.8}
.work-pane{display:none!important}.work-pane.active{display:block!important}#cadView.work-pane.active{display:grid!important}.operational-container{padding:19px 18px 30px;max-width:1920px;margin:0 auto;width:100%}.op-top{display:flex;justify-content:space-between;gap:16px;align-items:center;flex-wrap:wrap;padding:17px 21px;margin-bottom:14px}.op-top h1{font-size:21px;margin:0;font-weight:850;letter-spacing:-.5px}.op-top p{font-size:12px;color:var(--secondary);margin:5px 0 0}.op-buttons{display:flex;align-items:center;flex-wrap:wrap;gap:9px}.op-notice{padding:11px 15px;border:1px solid #f1d9ad;background:#fff9ed;border-radius:11px;font-size:12px;color:#8e681e;line-height:1.5;margin-bottom:14px}.v3-kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin-bottom:15px}.v3-kpi{padding:14px 16px;min-width:0}.v3-kpi .kpi-label{font-size:10px;text-transform:uppercase;letter-spacing:.7px;font-weight:850;color:var(--secondary)}.v3-kpi strong{display:block;font-size:25px;line-height:1.6;color:var(--ink);font-weight:850;font-variant-numeric:tabular-nums}.v3-kpi p{font-size:11px;color:var(--secondary);margin:0}.v3-dot{width:9px;height:9px;display:inline-block;border-radius:3px;margin-right:5px}.op-grid{display:grid;grid-template-columns:minmax(400px,1fr) 320px;gap:15px}.op-map{padding:0;overflow:hidden}.op-panel-heading{padding:15px 17px;border-bottom:1px solid var(--line);display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap}.op-panel-heading strong{font-size:14px}.op-panel-heading small{font-size:11px;color:var(--secondary)}.op-toolbar{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.mini-select,.mini-input{border:1px solid #d9e3ef;background:white;border-radius:8px;padding:9px 10px;color:var(--ink);font-size:12px;min-width:0}.op-legend{display:flex;gap:12px;flex-wrap:wrap;padding:10px 16px 11px;border-top:1px solid var(--line);background:#fbfcff;font-size:11px;color:var(--secondary)}.operational-map-scroll{height:540px;min-height:385px;overflow:auto;background-color:#f9fbff;background-image:radial-gradient(#d2deef 1px, transparent 1px);background-size:20px 20px;display:flex;justify-content:center;align-items:flex-start;touch-action:pan-x pan-y;padding:34px 17px}.op-canvas-frame{border:3px solid #304461;box-shadow:0 8px 26px #162b4d16;border-radius:4px;background:#fff;max-width:none;flex:none}#v3MapCanvas,#v3PickCanvas{display:block;cursor:crosshair;touch-action:none}.v3-side{display:flex;flex-direction:column;gap:13px}.v3-side .card{padding:17px}.v3-side h3{margin:0 0 12px;font-size:14px}.v3-side .detail-row{display:flex;gap:7px;justify-content:space-between;font-size:12px;margin:10px 0}.v3-side .detail-row span{color:var(--secondary)}.v3-side .detail-row strong{font-weight:800;text-align:right}.v3-split-progress{height:10px;background:#eaf1fa;border-radius:7px;overflow:hidden;display:flex}.v3-split-progress span{height:100%}.v3-list{display:grid;gap:8px;max-height:280px;overflow:auto}.v3-list-item{width:100%;text-align:left;border:1px solid var(--line);background:white;border-radius:10px;padding:10px 12px;color:var(--ink)}.v3-list-item:hover{border-color:#92b2ff;background:#f8faff}.v3-list-item .first{display:flex;justify-content:space-between;gap:8px;align-items:center;font-weight:750;font-size:12px}.v3-list-item small{color:var(--secondary);display:block;font-size:11px;margin-top:3px}.status-token{font-size:10px;font-weight:800;border-radius:999px;padding:4px 7px;white-space:nowrap;background:#edf5ff;color:#2854b6}.status-token.green{background:#e7f7ee;color:#167b50}.status-token.amber{background:#fff1d8;color:#936018}.status-token.red{background:#fee7e7;color:#b73544}.v3-bottom-table{margin-top:15px;overflow:hidden}.v3-table-scroller{overflow:auto;max-height:430px}.v3-table{border-collapse:collapse;width:100%;text-align:left;font-size:12px;min-width:950px}.v3-table th{padding:13px 15px;background:#f7f9fd;color:#718097;text-transform:uppercase;letter-spacing:.55px;font-size:10px;font-weight:850;border-bottom:1px solid var(--line);position:sticky;top:0}.v3-table td{padding:12px 15px;border-bottom:1px solid #edf1f6;vertical-align:middle}.v3-table tr:hover td{background:#fcfdff}.v3-table td:first-child{font-weight:750}.v3-table .muted{font-size:11px;color:var(--secondary)}.v3-table .row-actions{display:flex;gap:5px}.v3-table .row-actions button{border:1px solid #dde8f6;background:#f5f8ff;color:#2856a1;border-radius:7px;padding:7px 8px;font-size:11px;font-weight:700}.v3-table .row-actions button:hover{background:#e9f1ff}.v3-table .row-actions button.warn{color:#a85b25;background:#fff7eb;border-color:#f5deb9}.v3-empty{padding:25px;text-align:center;color:var(--secondary);font-size:12px}.pill-note{display:inline-flex;align-items:center;gap:5px;background:#ebf9f3;border:1px solid #c8efdb;color:#167f54;padding:7px 10px;border-radius:8px;font-size:11px;font-weight:750}.v3-div{height:1px;background:var(--line);margin:13px 0}.v3-inventory-layout{display:grid;grid-template-columns:minmax(380px,1fr) minmax(385px,1.12fr);gap:15px}.v3-section-title{display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:15px}.v3-section-title h2{margin:0;font-size:17px}.v3-section-title p{margin:4px 0 0;color:var(--secondary);font-size:12px}.v3-form{padding:20px}.v3-form-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}.v3-field{display:flex;flex-direction:column;gap:6px;min-width:0}.v3-field.wide{grid-column:1/-1}.v3-field label{font-size:11px;font-weight:780;color:#43536b}.v3-field input,.v3-field select,.v3-field textarea{border:1px solid #d7e2ee;border-radius:9px;background:#fff;color:#202d42;padding:11px 12px;font-size:12px;min-width:0;width:100%;outline:none}.v3-field input:focus,.v3-field select:focus,.v3-field textarea:focus{border-color:#3976f3;box-shadow:0 0 0 3px #2d6cf319}.v3-field textarea{min-height:67px;resize:vertical}.v3-field small{font-size:10px;color:#7b899f}.v3-form-section{display:flex;align-items:center;gap:9px;font-size:12px;font-weight:800;color:#2d4160;margin:15px 0 10px}.v3-form-section .step-number{background:#e9f0ff;color:#2155b1;width:22px;height:22px;font-size:11px}.v3-right-assign{padding:18px;min-width:0}.v3-assign-top{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.v3-assign-board{height:345px;overflow:auto;border:1px solid #dce5f3;border-radius:12px;background-color:#f8fbff;background-image:radial-gradient(#d8e1ef 1px,transparent 1px);background-size:19px 19px;padding:15px;display:flex;justify-content:center;align-items:flex-start}.v3-assign-legend{display:flex;flex-wrap:wrap;gap:9px;margin:12px 0;font-size:11px;color:var(--secondary)}.v3-alloc-summary{background:#f4f8fe;border:1px solid #dfebf9;border-radius:11px;padding:14px;margin-top:11px}.v3-alloc-summary strong{font-size:19px;display:block}.v3-alloc-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin:8px 0 4px}.v3-alloc-grid span{font-size:10px;color:var(--secondary)}.v3-alloc-grid b{font-size:17px;color:var(--ink);display:block;font-variant-numeric:tabular-nums}.v3-form-foot{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-top:15px;flex-wrap:wrap}.v3-form-foot small{font-size:11px;color:var(--secondary)}.v3-warnings{background:#fff8e8;border:1px solid #f1dcaa;border-radius:10px;padding:11px 13px;color:#916524;font-size:11px;margin:10px 0;line-height:1.6}.v3-secondary-tabs{display:flex;gap:6px;flex-wrap:wrap;padding:6px;margin:14px 0;background:#eaf0f8;border-radius:12px;width:max-content;max-width:100%}.v3-secondary-tabs button{border:0;background:transparent;color:#53657c;font-size:12px;font-weight:760;padding:9px 13px;border-radius:9px}.v3-secondary-tabs button.active{background:white;color:#2457bd;box-shadow:0 1px 4px #1127481a}.mini-pill{font:800 11px ui-monospace,monospace;color:#4b6185;background:#eaf0fa;padding:5px 7px;border-radius:6px}.v3-side-title{font-size:13px;font-weight:800;margin:0 0 9px}.v3-collection{display:flex;flex-wrap:wrap;gap:8px}.v3-collection span{background:#eff4ff;color:#385484;border-radius:8px;padding:7px 10px;font-size:12px}.v3-inline{display:flex;gap:8px;align-items:center;flex-wrap:wrap}.v3-inline input[type="checkbox"]{accent-color:#2863e6}.v3-quick-stats{display:flex;flex-wrap:wrap;gap:9px;padding:12px 17px;border-bottom:1px solid var(--line)}.v3-quick-stats span{background:#f4f7fc;border-radius:7px;padding:8px 10px;font-size:11px;color:#50647f}.v3-quick-stats b{color:#182d50}.v3-notification{padding:10px 12px;background:#edf8f2;border:1px solid #c5ead8;color:#166d4d;border-radius:9px;font-size:12px;display:none;margin-bottom:10px}.v3-notification.show{display:block}.v3-subpane{display:none}.v3-subpane.active{display:block}#cadView .center-col{min-width:0}#cadView .viewport-scroll{min-height:400px}
@media(max-width:1280px){.v3-kpis{grid-template-columns:repeat(3,minmax(0,1fr))}.op-grid{grid-template-columns:minmax(320px,1fr) 290px}.v3-inventory-layout{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}}
@media(max-width:970px){.op-grid,.v3-inventory-layout{grid-template-columns:1fr}.v3-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.operational-map-scroll{height:440px}.workflow-nav{max-width:100%;width:100%}.workflow-tab{flex:1;justify-content:center}#cadView .viewport-scroll{height:480px}}
@media(max-width:600px){.workflow-head{padding:10px 10px 0}.operational-container{padding:12px 10px}.workflow-tab{font-size:11px;padding:11px 8px}.workflow-nav{display:grid;grid-template-columns:1fr}.v3-form-grid{grid-template-columns:1fr}.v3-field.wide{grid-column:auto}.v3-kpis{grid-template-columns:repeat(2,1fr)}.op-top h1{font-size:18px}.op-top{padding:13px}.op-panel-heading{align-items:flex-start}.v3-alloc-grid{gap:5px}.workflow-intro .flow-steps{display:none}}


/* V05 multi-almacén y pisos · 3 responsabilidades estrictas, sin subpestañas */
.v4-note{padding:12px 16px;border:1px solid #bdd4ff;background:#f0f6ff;color:#395982;border-radius:12px;font-size:12px;line-height:1.55;margin-bottom:14px}
.v4-mapbar{padding:13px 16px;display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px}
.v4-mapbar-info{display:flex;flex-direction:column;gap:3px}
.v4-mapbar-info strong{font-size:14px;color:#182d50}
.v4-mapbar-info small{font-size:11px;color:#69809e}
.v4-map-controls{display:flex;align-items:center;gap:7px;flex-wrap:wrap;font-size:12px;color:#59708b}
.v4-map-controls select{background:#fff;border:1px solid #d3def0;border-radius:9px;padding:9px;color:#283950;font:inherit}
.v4-map-controls .btn{padding:9px 11px}
#v4ZoomLabel{min-width:45px;text-align:center;font-weight:700;color:#33517a}
.v4-work-layout{display:grid;grid-template-columns:minmax(0,1fr) 385px;gap:14px;align-items:start}
.v4-main-map{padding:14px;min-width:0}
.v4-map-title{display:flex;justify-content:space-between;gap:10px;align-items:center;margin-bottom:10px;flex-wrap:wrap}
.v4-map-title strong{font-size:14px}.v4-map-title span{font-size:11px;color:#7083a2}
.v4-scroll{overflow:auto;border:1px solid #dde6f4;border-radius:13px;background-color:#fbfdff;background-image:radial-gradient(#cbd9ee 1px,transparent 1px);background-size:22px 22px;max-height:680px;min-height:420px;touch-action:pan-x pan-y}
#v4MapCanvas{display:block;cursor:crosshair;touch-action:none;image-rendering:auto}
.v4-legend{display:flex;flex-wrap:wrap;gap:13px;margin-top:13px;font-size:11px;color:#5a6a82}
.v4-legend span{display:flex;align-items:center;gap:6px}
.v4-legend i{width:13px;height:13px;border-radius:3px;border:1px solid #cfdaea;display:inline-block}
.v4-selected-note{font-size:11px;color:#627897;background:#f4f8ff;padding:11px;border-radius:10px;margin-top:12px}
.v4-intake-panel{padding:16px;position:relative;min-width:0}
.v4-aside-heading{display:flex;align-items:flex-start;gap:7px;justify-content:space-between;border-bottom:1px solid #e1e8f4;padding-bottom:13px}
.v4-aside-heading h2{font-size:14px;line-height:1.35;margin:0 0 4px}
.v4-aside-heading small{font-size:11px;color:#687a92;line-height:1.5;display:block}
.v4-mode-pill{background:#e7f9f1;color:#087855;padding:5px 6px;border-radius:8px;white-space:nowrap;font-size:9px;font-weight:800}
.v4-demo-status{margin:12px 0;padding:10px 11px;font-size:11px;line-height:1.4;color:#446381;background:#f3f7ff;border:1px solid #e0eafb;border-radius:9px}
.v4-fields{display:grid;grid-template-columns:1fr 1fr;gap:11px}
.v4-field{display:flex;flex-direction:column;gap:5px;font-size:11px;font-weight:650;color:#435774;min-width:0}
.v4-field b{color:#e25b67}
.v4-field small{font-size:10px;color:#8996ab;font-weight:500}
.v4-field-wide{grid-column:1/-1}
.v4-field input,.v4-field select{width:100%;height:37px;border-radius:8px;border:1px solid #d4dfed;padding:9px 10px;font-size:12px;background:#fff;color:#273b56;min-width:0}
.v4-field input:focus,.v4-field select:focus{outline:2px solid #a7c7ff;border-color:#2465f1}
#v4RegistroForm>.v4-field{margin-bottom:12px}
.v4-selection-info{margin-top:14px;background:#f6f9ff;border:1px solid #dce8fb;padding:12px;border-radius:11px;display:grid;grid-template-columns:1fr 1fr;gap:9px}
.v4-selection-info>div:not(.v4-cell-tags){display:flex;flex-direction:column;gap:5px}
.v4-selection-info span{font-size:10px;color:#61738f}
.v4-selection-info strong{font-size:12px;color:#213d62}
.v4-cell-tags{grid-column:1/-1;display:flex;gap:5px;flex-wrap:wrap;color:#6b7790;font-size:11px;min-height:20px}
.v4-cell-tags em{font-style:normal;background:#e1eaff;color:#2456c4;padding:3px 5px;border-radius:5px;font-size:10px}
#v4Clear{grid-column:1/-1;width:max-content;padding:7px 10px;font-size:11px}
.v4-form-actions{display:flex;gap:8px;justify-content:flex-end;margin-top:13px;flex-wrap:wrap}.v4-form-actions .btn{font-size:11px;padding:9px}
.v4-warning{color:#9b6a1a;background:#fff8eb;border:1px solid #f4d9ab;padding:10px;border-radius:9px;font-size:10px;line-height:1.5;margin:13px 0 0}
.v4-table-main{padding:0;overflow:hidden}.v4-table-top{display:flex;align-items:center;justify-content:space-between;gap:20px;padding:18px 18px 15px;flex-wrap:wrap}
.v4-table-top h2{margin:0 0 5px;font-size:15px;color:#1f2f48}.v4-table-top p{margin:0;font-size:12px;color:#637b97}
.v4-table-tools{display:flex;align-items:center;gap:9px;font-size:12px;color:#677c95}
.v4-table-tools input{border:1px solid #d7e1f0;border-radius:8px;padding:9px 12px;min-width:220px;font-size:12px;color:#203653}
.v4-table-state{display:flex;gap:12px;flex-wrap:wrap;padding:10px 18px;background:#f7f9fd;font-size:11px;color:#586f90;border-block:1px solid #e7edf7}
.v4-table-state span:first-child{font-weight:700;color:#2257b5}
.v4-table .row-actions button{border:1px solid #ccdcf7;border-radius:7px;color:#2b61bb;background:#eef4ff;cursor:pointer;font-weight:700;padding:7px 10px}
.v4-table td{vertical-align:middle}.v4-table .demo-label{display:inline-block;color:#835c1c;background:#fff6df;border:1px solid #f7e0a5;border-radius:5px;font-size:9px;padding:2px 5px}
.v4-table .v4-mini-tags{font-size:10px;line-height:1.7;color:#3f5b91}.v4-table .v4-td-muted{font-size:10px;color:#7f8ea4;margin-top:5px}
@media(max-width:1100px){.v4-work-layout{grid-template-columns:minmax(0,1fr)}.v4-intake-panel{max-width:unset}.v4-scroll{max-height:540px}}
@media(max-width:650px){.v4-table-top{align-items:flex-start}.v4-mapbar{align-items:flex-start}.v4-map-controls{width:100%}.v4-legend{gap:8px}.v4-fields{gap:8px}.v4-table-tools input{min-width:140px;width:190px}}

/* Selector global de almacén: una única selección compartida por las tres pestañas */
.warehouse-modal [hidden]{display:none!important}
.warehouse-bar{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:12px 15px;background:#fff;border:1px solid #dfe7f3;border-radius:13px;margin:12px 0 8px;box-shadow:0 2px 11px #1c3a7010}
.warehouse-select-wrap{display:flex;align-items:center;gap:9px;border:1px solid #dae3f2;border-radius:11px;padding:6px 9px;background:#f7faff;min-width:0}
.warehouse-select-wrap label{color:#37557c;font-size:12px;font-weight:800;white-space:nowrap}
#warehousePicker{width:clamp(180px,29vw,365px);min-width:130px;padding:7px 6px;border:0;background:#fff;color:#1b3456;border-radius:7px;font-size:12px;font-weight:750}
.warehouse-active-pill{border:1px solid #bce8da;background:#e9f9f2;color:#087756;font-weight:770;font-size:11px;padding:9px 10px;border-radius:999px;white-space:nowrap}
.warehouse-count{margin-left:auto;color:#76869a;font-size:11px;font-weight:700}
.warehouse-modal{position:fixed;inset:0;background:rgba(17,33,55,.55);z-index:111;display:none;align-items:center;justify-content:center;padding:20px;overflow:auto}
.warehouse-modal.open{display:flex}.warehouse-dialog{width:min(720px,100%);max-height:calc(100vh - 34px);overflow-y:auto;background:#fff;box-shadow:0 25px 85px #0a1b3740}
.warehouse-dialog-head,.warehouse-dialog-footer{padding:17px 20px;display:flex;align-items:center;justify-content:space-between;gap:10px;border-bottom:1px solid #e6ecf6}
.warehouse-dialog-head h2{font-size:18px;margin:0 0 5px}.warehouse-dialog-head p{font-size:12px;color:#667a95;margin:0}
.warehouse-dialog-body{padding:19px 20px;display:flex;flex-direction:column;gap:17px}.warehouse-dialog-footer{border-bottom:0;border-top:1px solid #e6ecf6;justify-content:flex-end}
.warehouse-form-grid{display:grid;grid-template-columns:1fr 1fr;gap:13px}.warehouse-shape-title{font-size:12px;font-weight:850;color:#344865;margin-bottom:-7px}
.warehouse-shapes{display:grid;grid-template-columns:repeat(5,1fr);gap:7px}.warehouse-shapes label{cursor:pointer}.warehouse-shapes input{position:absolute;opacity:0;pointer-events:none}.warehouse-shapes span{display:flex;align-items:center;justify-content:center;min-height:48px;text-align:center;border:1px solid #dce5f2;border-radius:10px;background:#f9fbff;color:#5b6984;font-weight:760;font-size:11px;padding:6px}
.warehouse-shapes input:checked+span{border-color:#3476ed;box-shadow:0 0 0 2px #4f8eff31;background:#edf4ff;color:#2460d3}.warehouse-shapes input:disabled+span{opacity:.6;cursor:not-allowed}
.warehouse-polygon textarea{border:1px solid #dce5f2;border-radius:10px;padding:11px 12px;min-height:63px;resize:vertical;font-size:12px;color:#253c59}
.warehouse-preview-block{border:1px solid #e0eaf6;border-radius:12px;background:#f7faff;padding:14px;display:grid;grid-template-columns:1fr minmax(190px,300px);gap:13px;align-items:center}
.warehouse-preview-block strong,.warehouse-preview-block small{display:block}.warehouse-preview-block strong{font-size:12px;margin-bottom:7px}.warehouse-preview-block small{font-size:11px;color:#74869f;line-height:1.55;margin-top:5px}
#warehousePreview{width:100%;height:auto;border:1px solid #dce6f6;border-radius:10px;background:white}.warehouse-validation{padding:10px 12px;background:#fff1f1;border:1px solid #f6bfc6;color:#ab3444;font-size:12px;border-radius:10px}
.warehouse-dialog-warning{padding:10px 12px;background:#fffaeb;color:#8b6320;border:1px solid #fae2ac;font-size:11px;border-radius:9px;line-height:1.6;margin:0}.warehouse-locked{border:1px solid #d6e4f8;border-radius:8px;padding:10px;color:#496b98;font-size:11px;background:#f3f8ff}
@media(max-width:700px){.warehouse-shapes{grid-template-columns:repeat(2,1fr)}.warehouse-form-grid,.warehouse-preview-block{grid-template-columns:1fr}.warehouse-active-pill{display:none}.warehouse-count{margin-left:0}.warehouse-bar{gap:6px}}

/* V05: borde geométrico sin falso rectángulo, elevaciones y controles de piso */
.floor-border{border:none!important;background:transparent!important;box-shadow:none!important}
.floor-border:before,.floor-border:after{display:none!important}
#floorCanvas,#v4MapCanvas{background:transparent;filter:drop-shadow(0 5px 5px #30456518)}
.v5-floor-bar{display:flex;align-items:center;flex-wrap:wrap;gap:9px;padding:10px 14px;border-top:1px solid #e5ecf7;background:#f8fbff;font-size:11px;color:#527096}
.v5-floor-bar label{display:flex;align-items:center;gap:5px;cursor:pointer}.v5-floor-bar input{accent-color:#2863e6}
.v5-floor-bar input[type=range]{width:96px}.v5-floor-tag{background:#e8f0ff;color:#285cba;padding:6px 9px;border-radius:7px;font-size:11px;font-weight:800}
.v5-floor-manager{width:min(575px,100%)}.v5-floor-manager .v4-field{display:grid;gap:5px}
.v5-floor-manager input,.v5-floor-manager select,#warehouseFloorCount{padding:10px;border:1px solid #dce6f3;border-radius:9px;background:#fff;color:#334b6b}
.v5-floor-note{background:#f3f7ff;border:1px solid #dfeaff;border-radius:9px;padding:11px;color:#567291;font-size:12px;line-height:1.6}
#v5FloorError{background:#fff1f1;border:1px solid #f4c4ca;color:#aa3448;padding:9px;border-radius:9px;font-size:11px}
</style>
</head>
<body>
<svg aria-hidden="true" height="0" style="position:absolute;overflow:hidden" width="0"><defs>
<symbol id="i-warehouse" viewbox="0 0 24 24"><path d="M3 21V8l9-5 9 5v13M3 9l9 5 9-5M9 21v-8m6 8v-8M3 21h18"></path></symbol>
<symbol id="i-grid" viewbox="0 0 24 24"><rect height="7" rx="1" width="7" x="3" y="3"></rect><rect height="7" rx="1" width="7" x="14" y="3"></rect><rect height="7" rx="1" width="7" x="3" y="14"></rect><rect height="7" rx="1" width="7" x="14" y="14"></rect></symbol>
<symbol id="i-square" viewbox="0 0 24 24"><rect height="16" rx="2" width="16" x="4" y="4"></rect><path d="M8 4v16M16 4v16M4 8h16M4 16h16"></path></symbol>
<symbol id="i-brush" viewbox="0 0 24 24"><path d="M18 3 9 12m-5 8c4 1 7-1 7-5 0-2-2-4-4-4-2 0-4 2-4 4-1 3-1 5-3 6 2 1 3 1 4-1Z"></path><path d="m14 6 4 4M21 3l-3-1-2 2 4 4 2-2z"></path></symbol>
<symbol id="i-hand" viewbox="0 0 24 24"><path d="M8 12V5a2 2 0 0 1 4 0v5-7a2 2 0 0 1 4 0v7-4a2 2 0 0 1 4 0v10c0 4-3 6-7 6h-2c-2 0-3-1-5-4l-3-4a2 2 0 0 1 3-2l2 2"></path></symbol>
<symbol id="i-plus" viewbox="0 0 24 24"><path d="M12 5v14M5 12h14"></path></symbol>
<symbol id="i-undo" viewbox="0 0 24 24"><path d="m9 14-5-5 5-5M4 9h10a6 6 0 0 1 0 12h-2"></path></symbol>
<symbol id="i-redo" viewbox="0 0 24 24"><path d="m15 14 5-5-5-5m5 5H10a6 6 0 0 0 0 12h2"></path></symbol>
<symbol id="i-save" viewbox="0 0 24 24"><path d="M4 4h14l3 3v14H3V4h1zm3 0v7h10V4M7 21v-7h10v7"></path></symbol>
<symbol id="i-zoom-in" viewbox="0 0 24 24"><circle cx="10.5" cy="10.5" r="7.5"></circle><path d="m16 16 5 5M7 10.5h7M10.5 7v7"></path></symbol>
<symbol id="i-zoom-out" viewbox="0 0 24 24"><circle cx="10.5" cy="10.5" r="7.5"></circle><path d="m16 16 5 5M7 10.5h7"></path></symbol>
<symbol id="i-layers" viewbox="0 0 24 24"><path d="m12 3 9 5-9 5-9-5 9-5zm-9 9 9 5 9-5M3 16l9 5 9-5"></path></symbol>
<symbol id="i-eye" viewbox="0 0 24 24"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7Z"></path><circle cx="12" cy="12" r="3"></circle></symbol>
<symbol id="i-eye-off" viewbox="0 0 24 24"><path d="m3 3 18 18M8 5.5a10 10 0 0 1 4-.5c6 0 10 7 10 7a14 14 0 0 1-3.3 4.1M6 7C3.6 9 2 12 2 12s4 7 10 7c1.4 0 2.7-.4 3.8-1M10 10a3 3 0 0 0 4 4"></path></symbol>
<symbol id="i-cross" viewbox="0 0 24 24"><path d="M18 6 6 18M6 6l12 12"></path></symbol>
<symbol id="i-trash" viewbox="0 0 24 24"><path d="M3 6h18m-14 0V4h10v2M6 6l1 15h10l1-15M10 10v7m4-7v7"></path></symbol>
<symbol id="i-check" viewbox="0 0 24 24"><path d="m4 12 5 5L20 6"></path></symbol>
<symbol id="i-alert" viewbox="0 0 24 24"><path d="M12 3 2 21h20L12 3Zm0 7v4m0 4h.01"></path></symbol>
<symbol id="i-info" viewbox="0 0 24 24"><circle cx="12" cy="12" r="10"></circle><path d="M12 11v6m0-10h.01"></path></symbol>
<symbol id="i-door" viewbox="0 0 24 24"><path d="M4 21h16M7 21V3h10v18M11 12h.01"></path></symbol>
<symbol id="i-lock" viewbox="0 0 24 24"><rect height="11" rx="2" width="16" x="4" y="11"></rect><path d="M8 11V7a4 4 0 0 1 8 0v4"></path></symbol>
<symbol id="i-edit" viewbox="0 0 24 24"><path d="m13 6 5 5M3 21l4-1 13-13a3.5 3.5 0 0 0-5-5L2 15l1 6Z"></path></symbol>
<symbol id="i-refresh" viewbox="0 0 24 24"><path d="M20 7V3l-3 3a8 8 0 0 0-13 4M4 17v4l3-3a8 8 0 0 0 13-4"></path></symbol>
</defs></svg>
<script>function ico(name,cls=''){return `<svg class="icon ${cls}" aria-hidden="true"><use href="#i-${name}"></use></svg>`}</script>
<div class="app">
<header class="app-header">
<div class="brand"><div class="logo"><svg class="icon lg"><use href="#i-warehouse"></use></svg></div><div><strong>LOS ANDES DE AMÉRICA</strong><span>Sistema integral de gestión</span></div><div class="header-divider"></div><div><div class="head-title">Depósito e Inventario M03</div><div class="breadcrumb">Inicio / Depósitos / Gestión por cuadrantes · V05 multi-almacén y pisos</div></div></div>
<div class="head-status"><span class="demo-chip">V05 PERÍMETRO REAL + PISOS · PROTOTIPO LOCAL · SIN BACKEND</span><span class="status-pill">Modo demostración</span><div class="avatar">LA</div></div>
</header>
<div class="workflow-head">
<div class="workflow-intro"><div><strong>DEPÓSITO E INVENTARIO <span style="color:#91a1b8">/</span> INVENTARIO M03</strong><small> · 1. Registrar en plano  /  2. Consultar ingresos  /  3. Diseñar el depósito</small></div><div class="flow-steps"><span>CAD: definir áreas</span><span>→</span><span>Plano: registrar mercancía</span><span>→</span><span>Control: consultar ingresos</span></div></div>
<div class="warehouse-bar" aria-label="Gestión de almacenes">
  <div class="warehouse-select-wrap"><label for="warehousePicker">▣ Almacén:</label>
    <select id="warehousePicker" aria-label="Elegir almacén activo"></select>
  </div>
  <span class="warehouse-active-pill" id="warehouseStatus">● Depósito activo</span>
  <button type="button" class="btn primary" id="warehouseNew">＋ Nuevo Almacén</button>
  <button type="button" class="btn" id="warehouseEdit">Editar datos</button>
  <span class="v5-floor-tag" id="warehouseFloorsBadge">2 pisos</span><span class="warehouse-count" id="warehouseTotal">1 almacén</span>
 </div>
<nav aria-label="Secciones del depósito" class="workflow-nav" role="tablist">
<button aria-controls="operationalView" aria-selected="true" class="workflow-tab active" data-v="visualizacion" id="tabView" role="tab" type="button">▦  1. Plano &amp; Cuadrantes <span class="tabdot"></span></button>
<button aria-controls="intakeView" aria-selected="false" class="workflow-tab" data-v="ingresos" id="tabIngresos" role="tab" type="button">▤  2. Control de Ingresos <span class="tabcount" id="v3TabCount">0</span></button>
<button aria-controls="cadView" aria-selected="false" class="workflow-tab" data-v="cad" id="tabCAD" role="tab" type="button">⌗   3. Diseñador CAD &amp; Medidas</button>
</nav>
</div>
<!--Pestaña 1: registro-->
<div aria-label="Registro de mercancía sobre cuadrantes" aria-labelledby="tabView" class="work-pane active" id="operationalView" role="tabpanel">
<div class="v4-note"><strong>Previsualización interactiva:</strong> simulación local sin conexión a la API ni PostgreSQL. El diseño del plano se gestiona en la pestaña 3; aquí únicamente se selecciona dónde ubicar mercancía y se simula su registro.</div>
<div class="v4-mapbar card">
<div class="v4-mapbar-info"><strong id="warehouseMapTitle">Plano de almacén · Selección de cuadrantes</strong><small>Selecciona cuadrantes de una misma zona de estiba para ubicar un ingreso.</small></div>
<div class="v4-map-controls">
<label for="v4Level">Piso activo</label><select id="v4Level"><option value="1">Planta baja</option></select>
<button aria-label="Alejar plano" class="btn" id="v4ZoomMinus">−</button><span id="v4ZoomLabel">100 %</span><button aria-label="Acercar plano" class="btn" id="v4ZoomPlus">+</button><button class="btn" id="v4ZoomFit">Ajustar</button>
<button class="btn" id="v4GoCAD">Diseñador CAD</button>
</div>
</div>
<div class="v4-work-layout">
<div class="v4-main-map card">
<div class="v4-map-title"><strong id="warehousePlanTitle">Distribución física del almacén</strong><span id="v4MapCaption">20 × 13 m · 0,50 m por cuadrante</span></div>
<div class="v5-floor-bar"><span class="v5-floor-tag" id="v5OpFloor">Piso 1 · Planta baja</span><label><input type="checkbox" checked id="v5GhostOp"> Ver piso inferior difuminado</label><span>Solo el piso activo puede seleccionarse</span></div><div class="v4-scroll" id="v4MapScroll"><canvas aria-label="Mapa de cuadrantes del almacén para seleccionar ubicación" height="520" id="v4MapCanvas" tabindex="0" width="800"></canvas></div>
<div class="v4-legend">
<span><i style="background:#dce7ff"></i> Estiba disponible</span>
<span><i style="background:#2c67e9"></i> Selección nueva</span>
<span><i style="background:#f0aa3d"></i> Con mercancía</span>
<span><i style="background:#ffe1e5"></i> Bloqueada</span>
<span><i style="background:#e3edfa"></i> Pasillo / otros usos</span>
</div>
<div class="v4-selected-note" id="v4CanvasHint">Haz clic o arrastra sobre cuadrados libres de una zona de estiba para seleccionarlos.</div>
</div>
<aside class="v4-intake-panel card">
<div class="v4-aside-heading"><div><h2>Asignación de mercancía a cuadrantes</h2><small>Selecciona los espacios en el mapa y registra el ingreso.</small></div><span class="v4-mode-pill">REGISTRO · DEMO</span></div>
<div class="v4-demo-status" id="v4RegStatus">Sin registro reciente. Los registros de esta prueba no se guardan en el sistema real.</div>
<form autocomplete="off" id="v4RegistroForm">
<label class="v4-field v4-field-wide"><span>Vincular con Archivo Documental <small>(referencia opcional)</small></span><input id="v4Doc" maxlength="70" placeholder="N.º de expediente o documento, si corresponde" type="text"/></label>
<div class="v4-fields">
<label class="v4-field"><span>N.º ingreso <b>*</b></span><input id="v4Ingreso" maxlength="35" placeholder="Ej.: 0501/26" required=""/></label>
<label class="v4-field"><span>N.º manifiesto</span><input id="v4Manifiesto" maxlength="50" placeholder="Opcional"/></label>
<label class="v4-field v4-field-wide"><span>Producto / Mercancía <b>*</b></span><input id="v4Producto" maxlength="130" placeholder="Descripción de mercancía" required=""/></label>
<label class="v4-field v4-field-wide"><span>Cliente / Propietario <b>*</b></span><input id="v4Cliente" maxlength="130" placeholder="Nombre o razón social" required=""/></label>
<label class="v4-field"><span>Cantidad total <b>*</b></span><input id="v4Cantidad" min="1" placeholder="Ej.: 5" required="" step="1" type="number"/></label>
<label class="v4-field"><span>Unidad de medida</span><select id="v4Unidad"><option value="BULTOS">BULTOS</option><option value="CAJAS">CAJAS</option><option value="UNIDADES">UNIDADES</option></select></label>
</div>
<div class="v4-selection-info">
<div><span>Zona de estiba</span><strong id="v4AreaName">Sin seleccionar</strong></div>
<div><span>Cuadrantes seleccionados</span><strong id="v4Count">0</strong></div>
<div class="v4-cell-tags" id="v4CellTags">Selecciona en el mapa.</div>
<button class="btn" id="v4Clear" type="button">Limpiar cuadrantes</button>
</div>
<div class="v4-form-actions"><button class="btn" type="reset">Limpiar formulario</button><button class="btn primary" type="submit">Simular registro del ingreso</button></div>
</form>
<p class="v4-warning">La cantidad de mercancía y el espacio ocupado son datos diferentes. Los cuadrantes indican ubicación física, sin inventar una capacidad automática por celda.</p>
</aside>
</div>
</div>
<!--Pestaña 2: consulta de ingresos-->
<div aria-label="Consulta de ingresos registrados" aria-labelledby="tabIngresos" class="work-pane" id="intakeView" role="tabpanel">
<div class="card v4-table-main">
<div class="v4-table-top"><div><h2>Trazabilidad y Control de Ingresos</h2><p>Mercancía registrada y sus cuadrantes asignados en el almacén seleccionado. <strong id="warehouseConsultCaption"></strong></p></div><div class="v4-table-tools"><label for="v4Search">Buscar</label><input id="v4Search" placeholder="N.º ingreso, cliente, producto…" type="search"/></div></div>
<div class="v4-table-state"><span id="v4TotalRegistros">0 registros</span><span id="v4DemoLabel">Datos ilustrativos · No consultados a PostgreSQL</span></div>
<div class="v3-table-scroller"><table class="v3-table v4-table"><thead><tr>
<th>Almacén</th><th>N.º ingreso</th><th>N.º manifiesto</th><th>Cliente / Consignatario</th><th>Producto</th><th>Cantidad</th><th>Cuadrantes ocupados</th><th>Fecha</th><th>Responsable</th><th>Estado</th><th>Acciones</th>
</tr></thead><tbody id="v4Rows"></tbody></table></div>
</div>
</div>
<div aria-label="Diseñador CAD por cuadrantes V2" aria-labelledby="tabCAD" class="main-shell work-pane" id="cadView" role="tabpanel">
<aside class="sidebar">
<section class="card pad"><div class="panel-head"><span class="head-icon"><svg class="icon"><use href="#i-grid"></use></svg></span> Herramientas del plano</div><p class="subtle" style="margin:9px 0 0">Selecciona los cuadrantes del terreno. Luego define el uso del área seleccionada.</p>
<div class="small-section">Método de selección</div><div class="tool-row"><button class="tool active" id="modeRect" title="Arrastrar para seleccionar un rectángulo"><svg class="icon sm"><use href="#i-square"></use></svg> Rectángulo</button><button class="tool" id="modeBrush" title="Arrastrar sobre los cuadrantes"><svg class="icon sm"><use href="#i-brush"></use></svg> Pincel</button><button class="tool" id="modePan" title="Arrastrar para desplazar la vista"><svg class="icon sm"><use href="#i-hand"></use></svg> Mover vista</button><button class="tool" id="clearSelect" title="Descartar selección actual"><svg class="icon sm"><use href="#i-cross"></use></svg> Limpiar</button></div>
<div class="small-section">Flujo de trabajo</div><div class="step"><span class="step-number">1</span><div><strong>Selecciona las celdas</strong><p>Arrastra sobre la malla o usa el pincel para delimitar un área.</p></div></div><div class="step"><span class="step-number">2</span><div><strong>Asigna su función</strong><p>Abre la ficha y elige estiba, pasillo, bloqueo, rampa u otro uso.</p></div></div><div class="step"><span class="step-number">3</span><div><strong>Gestiona el área</strong><p>Cambia sus propiedades desde el panel lateral o sus capas.</p></div></div>
<div class="tip"><strong>La cuadrícula es el terreno completo</strong><p>Las áreas no son dibujos flotantes: son agrupaciones lógicas de celdas, con bordes automáticos y sin superposición.</p></div>
</section>
<section class="card pad"><div class="line-title"><h3>Tipos de área</h3><small>Configurables</small></div><div id="typesLegend"></div><p class="subtle" style="border-top:1px solid var(--line);padding-top:11px;margin-bottom:0">Los colores representan la función del espacio, no la existencia de inventario real.</p></section>
</aside>
<section class="center-col">
<section class="card editor-header"><div><h1>Mapa inteligente del almacén</h1><p>Selecciona celdas para crear zonas operativas. Todo se edita sobre una misma malla.</p></div><div class="actions"><button class="btn icon-btn" id="undoBtn" title="Deshacer (Ctrl+Z)"><svg class="icon sm"><use href="#i-undo"></use></svg></button><button class="btn icon-btn" id="redoBtn" title="Rehacer (Ctrl+Shift+Z)"><svg class="icon sm"><use href="#i-redo"></use></svg></button><button class="btn warning" id="resetBtn"><svg class="icon sm"><use href="#i-refresh"></use></svg> Restablecer ejemplo</button><button class="btn primary" id="exportBtn"><svg class="icon sm"><use href="#i-save"></use></svg> Exportar borrador</button></div></section>
<section class="card viewport-card">
<div class="viewport-top"><div class="viewport-title"><div><strong id="warehouseCadTitle">Plano general · Almacén principal</strong><div style="margin-top:3px"><span><span id="warehouseCadDims">20 × 13 m · resolución de 0,50 m · 40 × 26 celdas</span></span></div></div></div><div class="viewport-controls"><select aria-label="Nivel del almacén" class="field-select" id="levelSelect"><option value="1">Planta baja</option></select><button class="btn primary" id="v5NewFloor">＋ Crear piso</button><button class="btn" id="v5EditFloor">Gestionar piso</button><button class="btn icon-btn" id="zoomMinus" title="Reducir zoom"><svg class="icon sm"><use href="#i-zoom-out"></use></svg></button><span class="zoom-label" id="zoomLabel">100 %</span><button class="btn icon-btn" id="zoomPlus" title="Ampliar zoom"><svg class="icon sm"><use href="#i-zoom-in"></use></svg></button><button class="btn" id="zoomFit">Ajustar</button></div></div>
<div class="v5-floor-bar"><span class="v5-floor-tag" id="v5CadFloor">Piso 1 · Planta baja</span><label><input type="checkbox" checked id="v5GhostCad"> Ver planta inferior</label><label>Intensidad <input type="range" id="v5GhostAmount" min="10" max="70" value="50"></label><span id="v5OpacityLabel">50 %</span><span id="v5FloorGuide">El contorno negro es el único piso editable.</span></div><div class="viewport-scroll" id="viewport"><div class="stage"><div class="floor-border"><div class="rulerX"><span id="warehouseRulerX">20 metros · frente del almacén</span></div><div class="rulerY"><span id="warehouseRulerY">13 metros</span></div><canvas aria-label="Plano interactivo compuesto por cuadrados. Arrastra para seleccionar las celdas" height="624" id="floorCanvas" role="img" width="960"></canvas></div></div></div>
<div class="viewport-footer"><span class="coordinate" id="coordinateLabel">Cuadrante: — · Herramienta: Rectángulo</span><div><span class="kbd">Ctrl</span> + <span class="kbd">Z</span> deshacer   <span class="kbd">Shift</span> + clic añadir   <span class="kbd">Esc</span> limpiar</div></div>
</section>
<div class="summary-strip"><div class="card mini-stat"><span>CELDAS DEL TERRENO</span><strong id="totalMetric">1.040</strong><em>cuadrantes</em></div><div class="card mini-stat"><span>ÁREAS DEFINIDAS</span><strong id="groupMetric">0</strong><em>grupos</em></div><div class="card mini-stat"><span>CELDAS ASIGNADAS</span><strong id="assignedMetric">0</strong><em>cuadrantes</em></div><div class="card mini-stat"><span>SUPERFICIE LIBRE</span><strong id="freeMetric">260</strong><em>m²</em><div class="progress"><span id="progressAssigned" style="background:#3274ef;width:0"></span><span id="progressFree" style="background:#dfe8f5;width:100%"></span></div></div></div>
<div class="footer-note">Esta vista es una <strong>simulación local para validar UX/UI</strong>: no consulta PostgreSQL, no registra auditorías reales, no modifica el repositorio y no muestra datos de existencias. «Exportar borrador» descarga un JSON del diseño elaborado en esta sesión.</div>
</section>
<aside class="inspector">
<section class="card pad"><div class="line-title"><h3>Propiedades del área</h3><span class="pill" id="inspectorMode">Sin selección</span></div>
<div class="empty-note" id="noInspector">Selecciona cuadrantes vacíos para crear un área o haz clic sobre una zona existente para editarla.</div>
<div hidden="" id="selectionInspector"><div class="selected-summary"><div class="bubble"><svg class="icon lg"><use href="#i-grid"></use></svg></div><div><strong id="selectedMetric">0 celdas</strong><small id="selectedArea">0 m² seleccionados</small></div></div><div class="group-info"><div class="info-tile"><span>Superficie</span><strong id="selectedAreaTile">0 m²</strong></div><div class="info-tile"><span>Disponibilidad</span><strong>Sin asignar</strong></div></div><button class="btn primary btn-wide" id="createBtn"><svg class="icon sm"><use href="#i-plus"></use></svg> Definir función del grupo</button><button class="btn btn-wide" id="clearSelectRight" style="margin-top:8px">Descartar selección</button></div>
<div hidden="" id="groupInspector"><div class="selected-summary"><div class="bubble" id="activeGroupBubble"><svg class="icon lg"><use href="#i-layers"></use></svg></div><div><strong id="groupInspectorName">Zona</strong><small id="groupInspectorType">Zona de estiba</small></div></div><div class="group-info"><div class="info-tile"><span>Cuadrantes</span><strong id="groupInspectorCells">0</strong></div><div class="info-tile"><span>Superficie</span><strong id="groupInspectorArea">0 m²</strong></div></div><p class="subtle" id="groupInspectorNotes">Área configurada sobre celdas.</p><button class="btn primary btn-wide" id="editBtn"><svg class="icon sm"><use href="#i-edit"></use></svg> Editar propiedades</button><button class="btn btn-wide" id="deleteBtn" style="margin-top:8px;color:#b24756"><svg class="icon sm"><use href="#i-trash"></use></svg> Liberar cuadrantes</button></div>
</section>
<section class="card pad"><div class="layers-head"><strong>Capas del plano</strong><span class="pill" id="layersCount">0 áreas</span></div><div class="layer-list" id="layersList"></div><div style="margin-top:12px"><button class="btn btn-wide" id="showAllLayers">Mostrar todas las capas</button></div><div class="tip" style="margin-top:12px"><strong>Capas ≠ objetos superpuestos</strong><p>Ocultar una capa solo modifica su visibilidad en el editor. No libera celdas ni borra datos.</p></div></section>
<section class="card pad"><div class="line-title"><h3>Lectura del estado</h3></div><div class="type-key"><span class="swatch" style="background:#ecf2fb"></span> Celdas libres <small id="freeCount">—</small></div><div class="type-key"><span class="swatch" style="background:#dbeafe"></span> Celdas asignadas <small id="occupiedCount">—</small></div><div class="type-key"><span class="swatch" style="background:#c6dafe;border-color:#2962e6"></span> Selección activa <small id="selectionCount">0</small></div><div class="tip"><strong>No equivale a ocupación de mercancía</strong><p>La ocupación real requiere integración posterior con inventario. En esta previsualización solo se mide el uso espacial asignado.</p></div></section>
</aside>
</div>
</div>
<div aria-hidden="true" class="modal-backdrop" id="modalBackdrop"><div aria-labelledby="modalTitle" aria-modal="true" class="modal" role="dialog"><div class="modal-header"><div><h2 id="modalTitle">Crear área operativa</h2><p id="modalSubtitle">Define la función del grupo de celdas seleccionado.</p></div><button aria-label="Cerrar" class="btn icon-btn" id="closeModal" type="button"><svg class="icon sm"><use href="#i-cross"></use></svg></button></div><form id="groupForm"><div class="modal-body"><div class="field"><label for="groupName">Nombre de la agrupación *</label><input autocomplete="off" id="groupName" maxlength="45" placeholder="Ej.: Estiba norte" required=""/></div><div class="modal-row"><div class="field"><label for="groupType">Función del grupo *</label><select id="groupType" required=""></select></div><div class="field"><label for="groupLevel">Nivel</label><input id="groupLevel" readonly="" value="Planta baja"/></div></div><div class="modal-row"><div class="field"><label>Cuadrantes involucrados</label><input id="groupCellCount" readonly=""/></div><div class="field"><label>Superficie estimada</label><input id="groupSurface" readonly=""/></div></div><div class="field" style="margin-bottom:0"><label for="groupNotes">Observaciones</label><textarea id="groupNotes" maxlength="260" placeholder="Restricciones de uso, acceso, finalidad, etc."></textarea></div></div><div class="modal-footer"><span class="subtle">Sin guardado en servidor</span><div style="display:flex;gap:8px"><button class="btn" id="cancelModal" type="button">Cancelar</button><button class="btn primary" id="submitGroup" type="submit">Aplicar al plano</button></div></div></form></div></div>
<div id="warehouseModal" class="warehouse-modal" role="dialog" aria-modal="true" aria-labelledby="warehouseModalTitle" aria-hidden="true">
 <div class="warehouse-dialog card">
  <div class="warehouse-dialog-head"><div><h2 id="warehouseModalTitle">Nuevo almacén</h2><p>Define un almacén independiente con su propio plano, niveles, zonas y mercancía.</p></div><button id="warehouseClose" type="button" class="btn icon-btn" aria-label="Cerrar">✕</button></div>
  <form id="warehouseForm" autocomplete="off"><div class="warehouse-dialog-body">
   <div class="warehouse-form-grid">
    <label class="v4-field"><span>Nombre del almacén *</span><input id="warehouseName" type="text" maxlength="70" placeholder="Ej.: Almacén Lurín Nave B" required></label>
    <label class="v4-field"><span>Código identificador *</span><input id="warehouseCode" type="text" maxlength="24" placeholder="Ej.: ALM-LURIN-B" required></label>
   </div>
   <div class="warehouse-shape-title">Forma base del perímetro</div>
   <div class="warehouse-shapes" id="warehouseShapes">
    <label><input type="radio" name="warehouseShape" value="rectangular" checked><span>▭ Rectangular</span></label>
    <label><input type="radio" name="warehouseShape" value="forma_l"><span>⌞ Forma en L</span></label>
    <label><input type="radio" name="warehouseShape" value="forma_t"><span>⊤ Forma en T</span></label>
    <label><input type="radio" name="warehouseShape" value="trapecio"><span>⬡ Trapecio</span></label>
    <label><input type="radio" name="warehouseShape" value="poligono_libre"><span>⌁ Personalizado</span></label>
   </div>
   <div class="warehouse-form-grid">
    <label class="v4-field"><span>Ancho total (m) *</span><input id="warehouseWidth" type="number" min="5" max="40" step="0.5" value="20" required></label>
    <label class="v4-field"><span>Largo total (m) *</span><input id="warehouseLength" type="number" min="5" max="40" step="0.5" value="13" required></label>
   </div>
   <label class="v4-field"><span>Cantidad inicial de pisos</span><select id="warehouseFloorCount"><option value="1">1 piso</option><option value="2" selected>2 pisos</option><option value="3">3 pisos</option><option value="4">4 pisos</option><option value="5">5 pisos</option><option value="6">6 pisos</option></select><small>Luego podrás crear o gestionar más desde CAD.</small></label><label class="v4-field warehouse-polygon" id="warehousePolygonWrap" hidden><span>Vértices del perímetro (X,Y en metros; separados por punto y coma)</span><textarea id="warehouseVertices" placeholder="0,0; 20,0; 18,13; 2,13"></textarea><small>Los vértices deben estar dentro del ancho y largo indicados; mínimo 3 puntos.</small></label>
   <div class="warehouse-preview-block"><div><strong>Vista previa del perímetro</strong><small id="warehouseAreaEstimate">260 m² de marco máximo · 1.040 cuadrantes antes del recorte</small><small id="warehousePreviewHelp">Cada cuadrado corresponde a 0,50 m × 0,50 m.</small></div><canvas id="warehousePreview" width="460" height="210" aria-label="Vista previa de la forma del nuevo almacén"></canvas></div>
   <div class="warehouse-validation" id="warehouseValidation" role="alert" hidden></div>
   <p class="warehouse-dialog-warning">En esta demostración, los almacenes nuevos comienzan vacíos. No se copian zonas ni ingresos de otro depósito. No se guarda información en PostgreSQL.</p>
  </div><div class="warehouse-dialog-footer"><button type="button" class="btn" id="warehouseCancel">Cancelar</button><button type="button" class="btn" id="warehouseDelete" hidden>Eliminar almacén vacío</button><button type="submit" class="btn primary" id="warehouseSave">Crear almacén</button></div></form>
 </div>
</div>
<div class="warehouse-modal" id="v5FloorModal" aria-hidden="true"><div class="warehouse-dialog card v5-floor-manager"><div class="warehouse-dialog-head"><div><h2 id="v5FloorTitle">Crear piso</h2><p>Un plano por nivel y referencia semitransparente del inferior.</p></div><button class="btn" id="v5FloorClose" type="button">✕</button></div><form id="v5FloorForm"><div class="warehouse-dialog-body"><div class="v5-floor-note" id="v5FloorContext">Mismo origen y escala del almacén.</div><label class="v4-field"><span>Nombre del piso *</span><input required maxlength="60" id="v5FloorName" placeholder="Segundo piso"></label><div class="warehouse-form-grid"><label class="v4-field"><span>Retiro del perímetro</span><select id="v5FloorInset"><option value="0">Igual que abajo (0 m)</option><option value="0.5">Reducir 0,5 m</option><option value="1">Reducir 1 m</option><option value="1.5">Reducir 1,5 m</option><option value="2">Reducir 2 m</option><option value="3">Reducir 3 m</option></select></label><label class="v4-field"><span>Altura de nivel (m) · informativa</span><input id="v5FloorHeight" type="number" min="0" max="100" step="0.1" value="3"></label></div><p class="v5-floor-note">Se muestra el perímetro del piso activo en negro y el inferior suavemente por detrás. Nunca se pueden editar cuadrantes del piso inferior desde el superior. No son cálculos estructurales.</p><p id="v5FloorError" hidden role="alert"></p></div><div class="warehouse-dialog-footer"><button type="button" class="btn warning" id="v5DeleteFloor" hidden>Eliminar piso vacío</button><button type="button" class="btn" id="v5FloorCancel">Cancelar</button><button type="submit" class="btn primary" id="v5FloorSave">Crear piso</button></div></form></div></div><div aria-live="polite" class="toast-container" id="toasts"></div>
<script>
window.__v5Ghost={on:true,alpha:.50};
window.__warehouseGeometry={
 polygon(w,level='1'){
  if(!w)return [];const W=w.width,H=w.length;let p=[];
  if(w.shape==='forma_l')p=[[0,0],[.6*W,0],[.6*W,.43*H],[W,.43*H],[W,H],[0,H]];
  else if(w.shape==='forma_t')p=[[0,0],[W,0],[W,.43*H],[.78*W,.43*H],[.78*W,H],[.22*W,H],[.22*W,.43*H],[0,.43*H]];
  else if(w.shape==='trapecio')p=[[0,0],[W,0],[.87*W,H],[.13*W,H]];
  else if(w.shape==='poligono_libre')p=(w.vertices||[]).map(v=>[v.x,v.y]);
  else p=[[0,0],[W,0],[W,H],[0,H]];
  const f=(w.floors||[]).find(f=>String(f.id)===String(level)),inset=Number(f?.inset||0);
  if(inset>0){const sx=(W-2*inset)/W,sy=(H-2*inset)/H;p=p.map(([x,y])=>[W/2+(x-W/2)*sx,H/2+(y-H/2)*sy])}return p;
 },
 contains(x,y,w,level='1'){
  const p=this.polygon(w,level);if(p.length<3)return false;
  let inside=false;for(let i=0,j=p.length-1;i<p.length;j=i++){
   const a=p[i],b=p[j],cross=(x-a[0])*(b[1]-a[1])-(y-a[1])*(b[0]-a[0]);
   if(Math.abs(cross)<1e-7&&x>=Math.min(a[0],b[0])-1e-7&&x<=Math.max(a[0],b[0])+1e-7&&y>=Math.min(a[1],b[1])-1e-7&&y<=Math.max(a[1],b[1])+1e-7)return true;
   if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;
  }return inside;
 },
 cellAllowed(i,w,level,cols){if(!w||i<0)return false;cols=cols||Math.round(w.width/.5);const c=i%cols,r=Math.floor(i/cols);return [[.003,.003],[.497,.003],[.497,.497],[.003,.497]].every(([dx,dy])=>this.contains(c*.5+dx,r*.5+dy,w,level))},
 path(ctx,w,level,size){const p=this.polygon(w,level);ctx.beginPath();p.forEach(([x,y],i)=>{i?ctx.lineTo(x*size/.5,y*size/.5):ctx.moveTo(x*size/.5,y*size/.5)});ctx.closePath()},
 ghost(ctx,w,level,size,cols,groups,stock=[]){const n=Number(level);if(!w||n<2||!window.__v5Ghost.on)return;const previous=String(n-1),alpha=window.__v5Ghost.alpha;
  ctx.save();this.path(ctx,w,previous,size);ctx.fillStyle='rgba(140,165,211,'+(alpha*.32)+')';ctx.fill();ctx.strokeStyle='rgba(72,117,182,'+(alpha*.9)+')';ctx.lineWidth=3;ctx.setLineDash([9,5]);ctx.stroke();ctx.setLineDash([]);this.path(ctx,w,previous,size);ctx.clip();
  const types=window.__cadV2?.types||{};for(const g of groups?.[previous]||[]){ctx.globalAlpha=alpha*.88;ctx.fillStyle=types[g.type]?.color||'#718dba';for(const i of g.cells){const r=Math.floor(i/cols),c=i%cols;ctx.fillRect(c*size+1,r*size+1,size-2,size-2)}}
  for(const e of stock){if(String(e.level)!==previous)continue;ctx.globalAlpha=alpha*.9;ctx.fillStyle='#e6a43a';for(const i of e.cells){const r=Math.floor(i/cols),c=i%cols;ctx.fillRect(c*size+2,r*size+2,size-4,size-4)}}ctx.restore();
 },
 outline(ctx,w,level,size){if(!w)return;ctx.save();ctx.lineJoin='round';ctx.lineWidth=4;ctx.strokeStyle='#14243c';ctx.shadowColor='#14243c55';ctx.shadowBlur=8;this.path(ctx,w,level,size);ctx.stroke();ctx.restore()}
};
</script>
<script>
(()=>{
'use strict';
let COLS=40,ROWS=26,TOTAL=COLS*ROWS;const METERS=0.5,SURFACE=METERS*METERS;
const TYPES={estiba:{title:'Zona de estiba',color:'#2b68eb',light:'#dbe7ff',text:'#1646af',icon:'grid'},pasillo:{title:'Pasillo / circulación',color:'#4f8edb',light:'#e1efff',text:'#2b65a9',icon:'square'},bloqueada:{title:'Área bloqueada',color:'#e06572',light:'#ffe1e5',text:'#b4364e',icon:'lock'},rampa:{title:'Puerta / rampa',color:'#169b78',light:'#d7f5e9',text:'#087f60',icon:'door'},recepcion:{title:'Recepción / despacho',color:'#e0a037',light:'#fff0cf',text:'#a36b13',icon:'warehouse'},maniobra:{title:'Área de maniobra',color:'#9c74de',light:'#eee3ff',text:'#7149ba',icon:'hand'},servicios:{title:'Servicios / oficina',color:'#69778e',light:'#e8edf5',text:'#4a5c75',icon:'warehouse'}};
const el=id=>document.getElementById(id),canvas=el('floorCanvas'),ctx=canvas.getContext('2d'),viewport=el('viewport');
const state={level:'1',zoom:1,mode:'rect',groups:{'1':[],'2':[]},selected:new Set(),activeGroupId:null,hiddenGroups:new Set(),drag:null,over:null,history:[],future:[],modalMode:null};
const node=(name,props={},children=[])=>{const v=document.createElement(name);Object.entries(props).forEach(([k,val])=>{if(k==='class')v.className=val;else if(k==='text')v.textContent=val;else v.setAttribute(k,val)});children.forEach(x=>v.append(x));return v};
const uid=()=>('grupo-'+Date.now().toString(36)+'-'+Math.floor(Math.random()*1000000).toString(36));
const idx=(r,c)=>r*COLS+c,coord=i=>[Math.floor(i/COLS),i%COLS];
function valid(i){
 const w=window.__warehouseCtx; if(!w)return true;
 const [row,col]=coord(i),x=(col+.5)*METERS,y=(row+.5)*METERS;
 return window.__warehouseGeometry.cellAllowed(i,w,state.level,COLS);
}

const groups=()=>state.groups[state.level],indexGroups=()=>{const mapping=new Array(TOTAL).fill(null);groups().forEach(g=>g.cells.forEach(i=>mapping[i]=g));return mapping};
const meters=cells=>+(cells*SURFACE).toFixed(2);
const formatArea=n=>new Intl.NumberFormat('es-PE',{maximumFractionDigits:2}).format(n)+' m²';
const cloneData=()=>JSON.stringify({groups:state.groups,hidden:Array.from(state.hiddenGroups)});
function recordHistory(){state.history.push(cloneData());if(state.history.length>45)state.history.shift();state.future.length=0}
function restoreData(json){let o=JSON.parse(json);state.groups=o.groups;state.hiddenGroups=new Set(o.hidden);state.selected.clear();state.activeGroupId=null;redrawAll()}
function undo(){if(!state.history.length)return toast('No hay cambios anteriores para deshacer.');if(window.__v3Demo&&!window.__v3Demo.canRestore(JSON.parse(state.history[state.history.length-1]).groups))return toast('No puedes deshacer este cambio: dejaría mercancía sin zona de estiba.','error');state.future.push(cloneData());restoreData(state.history.pop());toast('Último cambio deshecho.')}
function redo(){if(!state.future.length)return toast('No hay cambios para rehacer.');if(window.__v3Demo&&!window.__v3Demo.canRestore(JSON.parse(state.future[state.future.length-1]).groups))return toast('No puedes rehacer este cambio: dejaría mercancía sin ubicación.','error');state.history.push(cloneData());restoreData(state.future.pop());toast('Cambio restaurado.')}
function makeRectangle(r1,c1,r2,c2){let arr=[];for(let r=r1;r<=r2;r++)for(let c=c1;c<=c2;c++)arr.push(idx(r,c));return arr}
function makeDemo(){let sample=[{name:'Estiba A · Norte',type:'estiba',cells:makeRectangle(3,3,10,13),notes:'Área de ejemplo para agrupación de cuadrantes.'},{name:'Pasillo central',type:'pasillo',cells:makeRectangle(0,17,25,20),notes:'Circulación y acceso entre sectores.'},{name:'Área bloqueada',type:'bloqueada',cells:makeRectangle(3,26,8,34),notes:'Restricción espacial de demostración.'},{name:'Recepción / despacho',type:'recepcion',cells:makeRectangle(18,3,24,12),notes:'Sector de ingreso y salida de mercancías.'},{name:'Rampa principal',type:'rampa',cells:makeRectangle(22,36,25,39),notes:'Acceso por extremo del terreno.'}];state.groups={'1':sample.map(x=>({...x,id:uid()})),'2':[]};state.hiddenGroups.clear();state.history=[];state.future=[];state.selected.clear();state.activeGroupId=null;redrawAll()}
function toast(message,kind=''){let t=node('div',{class:'toast '+kind});t.innerHTML=ico(kind==='error'?'alert':kind==='success'?'check':'info','sm');t.append(document.createTextNode(message));el('toasts').append(t);setTimeout(()=>t.remove(),3800)}
function adjacentConnected(cells){if(cells.size<2)return true;const root=cells.values().next().value,seen=new Set([root]),queue=[root];while(queue.length){let i=queue.shift(),[r,c]=coord(i);[[r-1,c],[r+1,c],[r,c-1],[r,c+1]].forEach(([rr,cc])=>{if(rr>=0&&rr<ROWS&&cc>=0&&cc<COLS){let n=idx(rr,cc);if(cells.has(n)&&!seen.has(n)){seen.add(n);queue.push(n)}}})}return seen.size===cells.size}
function getCellSize(){return Math.round(24*state.zoom)}
function draw(){let sz=getCellSize();canvas.width=COLS*sz;canvas.height=ROWS*sz;ctx.clearRect(0,0,canvas.width,canvas.height);const mapping=indexGroups(),geo=window.__warehouseGeometry,w=window.__warehouseCtx;geo.ghost(ctx,w,state.level,sz,COLS,state.groups,window.__v3Demo?.serialize().entries||[]);ctx.save();if(w){geo.path(ctx,w,state.level,sz);ctx.clip()}
 for(let i=0;i<TOTAL;i++){let [r,c]=coord(i),x=c*sz,y=r*sz,g=mapping[i],hide=g&&state.hiddenGroups.has(g.id);ctx.fillStyle=!valid(i)?'rgba(245,248,255,.08)':(!g||hide)?'rgba(250,252,255,.66)':TYPES[g.type].light;ctx.fillRect(x+.4,y+.4,sz-.8,sz-.8);ctx.strokeStyle='#dde6f4';ctx.lineWidth=.7;ctx.strokeRect(x+.4,y+.4,sz-.8,sz-.8)}
 for(let i=0;i<TOTAL;i++){let g=mapping[i];if(!g||state.hiddenGroups.has(g.id))continue;let [r,c]=coord(i),x=c*sz,y=r*sz;let type=TYPES[g.type];ctx.strokeStyle=type.color;ctx.lineWidth=2.5;ctx.beginPath();if(r===0||mapping[i-COLS]?.id!==g.id){ctx.moveTo(x,y+1);ctx.lineTo(x+sz,y+1)}if(c===COLS-1||mapping[i+1]?.id!==g.id){ctx.moveTo(x+sz-1,y);ctx.lineTo(x+sz-1,y+sz)}if(r===ROWS-1||mapping[i+COLS]?.id!==g.id){ctx.moveTo(x,y+sz-1);ctx.lineTo(x+sz,y+sz-1)}if(c===0||mapping[i-1]?.id!==g.id){ctx.moveTo(x+1,y);ctx.lineTo(x+1,y+sz)}ctx.stroke()}
 for(let g of groups()){if(state.hiddenGroups.has(g.id))continue;let cs=g.cells.map(coord),minr=Math.min(...cs.map(x=>x[0])),minc=Math.min(...cs.map(x=>x[1]));if(g.cells.length>=9 && sz>=18){let label=g.name,availableWidth=Math.min(195,(COLS-minc)*sz-12);ctx.font='700 '+Math.max(10,Math.min(12,sz*.5))+'px Inter,system-ui,sans-serif';let raw=ctx.measureText(label).width;while(raw>availableWidth-15&&label.length>7){label=label.slice(0,-2);raw=ctx.measureText(label+'…').width}if(label!==g.name)label+='…';let w=raw+17,h=21,x=minc*sz+7,y=minr*sz+7;ctx.fillStyle=TYPES[g.type].color;ctx.beginPath();ctx.roundRect(x,y,w,h,5);ctx.fill();ctx.fillStyle='#fff';ctx.fillText(label,x+8,y+14.5)}}
 if(state.activeGroupId){let g=groups().find(x=>x.id===state.activeGroupId);if(g&&!state.hiddenGroups.has(g.id)){ctx.lineWidth=2.5;ctx.strokeStyle='#19263b';ctx.setLineDash([5,4]);for(let i of g.cells){let [r,c]=coord(i),x=c*sz,y=r*sz;ctx.strokeRect(x+3,y+3,sz-6,sz-6)}ctx.setLineDash([])}}
 let selectedNow=new Set(state.selected);if(state.drag&&(state.drag.mode==='rect'||state.drag.mode==='brush'))selectedNow=new Set(state.drag.preview);
 selectedNow.forEach(i=>{let [r,c]=coord(i),x=c*sz,y=r*sz;ctx.fillStyle='rgba(39,101,232,.24)';ctx.fillRect(x+2,y+2,sz-4,sz-4);ctx.strokeStyle='#234fbc';ctx.lineWidth=2;ctx.strokeRect(x+2,y+2,sz-4,sz-4)});
 if(state.over!=null&&state.mode!=='pan'){let [r,c]=coord(state.over);ctx.lineWidth=1.5;ctx.strokeStyle='#112e68';ctx.strokeRect(c*sz+1.5,r*sz+1.5,sz-3,sz-3)}ctx.restore();geo.outline(ctx,w,state.level,sz);
}
function getCanvasIndex(evt){let rect=canvas.getBoundingClientRect(),sz=getCellSize(),x=evt.clientX-rect.left,y=evt.clientY-rect.top,c=Math.floor(x/sz),r=Math.floor(y/sz);if(c<0||r<0||c>=COLS||r>=ROWS)return null;return idx(r,c)}
function inRect(start,end){let [sr,sc]=coord(start),[er,ec]=coord(end),arr=[];for(let r=Math.min(sr,er);r<=Math.max(sr,er);r++)for(let c=Math.min(sc,ec);c<=Math.max(sc,ec);c++)arr.push(idx(r,c));return arr}
function addToPreview(arr,base,lookup){let result=new Set(base);for(let i of arr)if(!lookup[i]&&valid(i))result.add(i);return result}
function paintBrushLine(start,end,prev,lookup){let [r0,c0]=coord(start),[r1,c1]=coord(end),steps=Math.max(Math.abs(r1-r0),Math.abs(c1-c0));let s=new Set(prev);for(let k=0;k<=steps;k++){let r=Math.round(r0+(r1-r0)*k/Math.max(1,steps)),c=Math.round(c0+(c1-c0)*k/Math.max(1,steps)),i=idx(r,c);if(!lookup[i]&&valid(i))s.add(i)}return s}
canvas.addEventListener('pointerdown',evt=>{if(evt.button!==0)return;let hit=getCanvasIndex(evt);if(state.mode!=='pan'&&(hit===null||!valid(hit)))return;canvas.setPointerCapture(evt.pointerId);state.drag={mode:state.mode,start:hit,end:hit,preview:new Set(evt.shiftKey?state.selected:[]),base:new Set(evt.shiftKey?state.selected:[]),startX:evt.clientX,startY:evt.clientY,scrollLeft:viewport.scrollLeft,scrollTop:viewport.scrollTop,prevHit:hit,moved:false};if(state.mode!=='pan'){if(state.activeGroupId)state.activeGroupId=null;let lookup=indexGroups();if(!lookup[hit]&&valid(hit))state.drag.preview.add(hit);draw();updateInspector()}});
canvas.addEventListener('pointermove',evt=>{const hit=getCanvasIndex(evt);state.over=hit;if(hit!==null){let [r,c]=coord(hit);el('coordinateLabel').textContent=`Fila ${r+1} · Columna ${c+1} · ${state.mode==='rect'?'Rectángulo':state.mode==='brush'?'Pincel':'Mover vista'}`}if(!state.drag){draw();return}let d=state.drag;d.moved=d.moved||(Math.abs(evt.clientX-d.startX)>4||Math.abs(evt.clientY-d.startY)>4);if(d.mode==='pan'){viewport.scrollLeft=d.scrollLeft+(d.startX-evt.clientX);viewport.scrollTop=d.scrollTop+(d.startY-evt.clientY);return}if(hit===null)return;d.end=hit;let lookup=indexGroups();if(d.mode==='rect')d.preview=addToPreview(inRect(d.start,hit),d.base,lookup);else {d.preview=paintBrushLine(d.prevHit,hit,d.preview,lookup);d.prevHit=hit}draw();updateInspector()});
canvas.addEventListener('pointerup',evt=>{if(!state.drag)return;let d=state.drag,hit=getCanvasIndex(evt);state.drag=null;if(d.mode==='pan'){draw();return}let lookup=indexGroups();if(!d.moved&&hit!==null&&valid(hit)&&lookup[hit]){let g=lookup[hit];if(state.hiddenGroups.has(g.id)){toast('La capa está oculta. Activa su visibilidad para seleccionarla.');return}state.activeGroupId=g.id;state.selected.clear();redrawAll();return}state.selected=d.preview;let blocked=d.moved&&hit!==null?inRect(d.start,hit).filter(i=>lookup[i]).length:0;if(blocked&&d.mode==='rect')toast(`${blocked} cuadrantes ya asignados fueron omitidos para evitar superposiciones.`);redrawAll()});
canvas.addEventListener('pointercancel',()=>{state.drag=null;redrawAll()});canvas.addEventListener('pointerleave',()=>{if(!state.drag){state.over=null;draw()}});
function setTool(mode){state.mode=mode;['rect','brush','pan'].forEach(x=>el('mode'+x[0].toUpperCase()+x.slice(1)).classList.toggle('active',x===mode));canvas.style.cursor=mode==='pan'?'grab':'crosshair';redrawAll()}
function clearSelection(){state.selected.clear();state.activeGroupId=null;redrawAll()}
function selectGroup(id){const g=groups().find(x=>x.id===id);if(!g)return;state.selected.clear();state.activeGroupId=id;if(state.hiddenGroups.has(id)){state.hiddenGroups.delete(id);toast('Capa visible para editar el grupo.')}redrawAll()}
function updateInspector(){let count=state.drag?state.drag.preview.size:state.selected.size,group=groups().find(x=>x.id===state.activeGroupId);el('noInspector').hidden=Boolean(count||group);el('selectionInspector').hidden=Boolean(!count||group);el('groupInspector').hidden=!group;el('inspectorMode').textContent=group?'Grupo definido':count?'Nueva selección':'Sin selección';if(count&&!group){el('selectedMetric').textContent=`${count} cuadrantes`;el('selectedArea').textContent=`${formatArea(meters(count))} de superficie`;el('selectedAreaTile').textContent=formatArea(meters(count))}if(group){el('groupInspectorName').textContent=group.name;el('groupInspectorType').textContent=TYPES[group.type].title;el('groupInspectorCells').textContent=group.cells.length.toLocaleString('es-PE');el('groupInspectorArea').textContent=formatArea(meters(group.cells.length));el('groupInspectorNotes').textContent=group.notes||'Sin observaciones';el('activeGroupBubble').style.color=TYPES[group.type].text;el('activeGroupBubble').style.background=TYPES[group.type].light}}
function rebuildLayers(){const list=el('layersList');list.replaceChildren();let g=groups();el('layersCount').textContent=`${g.length} ${g.length===1?'área':'áreas'}`;if(!g.length){list.append(node('div',{class:'empty-note',text:'Todavía no existen áreas en este nivel. Selecciona cuadrantes para crear una.'}));return}for(const area of g){const typ=TYPES[area.type],wr=node('div',{class:'layer'+(state.activeGroupId===area.id?' active':'')}),sw=node('span',{class:'layer-icon'});sw.style.background=typ.light;sw.style.color=typ.text;sw.innerHTML=ico(typ.icon,'sm');let body=node('button',{class:'layer-body','aria-label':'Seleccionar '+area.name});body.style.border='0';body.style.background='transparent';body.style.cursor='pointer';body.append(node('strong',{text:area.name}),node('span',{text:area.cells.length+' celdas · '+typ.title}));body.addEventListener('click',()=>selectGroup(area.id));let eye=node('button',{class:'layer-eye',title:state.hiddenGroups.has(area.id)?'Mostrar capa':'Ocultar capa','aria-label':'Alternar visibilidad de '+area.name});eye.innerHTML=ico(state.hiddenGroups.has(area.id)?'eye-off':'eye','sm');eye.style.opacity=state.hiddenGroups.has(area.id)?'.42':'1';eye.addEventListener('click',()=>{if(state.hiddenGroups.has(area.id))state.hiddenGroups.delete(area.id);else {state.hiddenGroups.add(area.id);if(state.activeGroupId===area.id)state.activeGroupId=null}redrawAll()});wr.append(sw,body,eye);list.append(wr)}}
function updateMetrics(){let assigned=groups().reduce((n,g)=>n+g.cells.length,0),validCount=0;for(let i=0;i<TOTAL;i++)if(valid(i))validCount++;let free=validCount-assigned;el('groupMetric').textContent=groups().length;el('totalMetric').textContent=validCount.toLocaleString('es-PE');el('assignedMetric').textContent=assigned.toLocaleString('es-PE');el('freeMetric').textContent=meters(free).toLocaleString('es-PE',{maximumFractionDigits:2});el('freeCount').textContent=free.toLocaleString('es-PE');el('occupiedCount').textContent=assigned.toLocaleString('es-PE');el('selectionCount').textContent=state.selected.size;el('progressAssigned').style.width=(validCount?assigned/validCount*100:0)+'%';el('progressFree').style.width=(validCount?free/validCount*100:0)+'%';el('undoBtn').disabled=!state.history.length;el('redoBtn').disabled=!state.future.length}
function redrawAll(){draw();updateInspector();rebuildLayers();updateMetrics();el('zoomLabel').textContent=Math.round(state.zoom*100)+' %';window.dispatchEvent(new Event('v3:cadchange'))}
function openModal(mode){let g=groups().find(x=>x.id===state.activeGroupId);if(mode==='create'){if(!state.selected.size)return toast('Primero selecciona uno o más cuadrantes.','error');if(!adjacentConnected(state.selected))return toast('El grupo debe formar una sola región continua. Separa áreas distintas en grupos diferentes.','error')}else if(!g)return;state.modalMode=mode;const count=mode==='create'?state.selected.size:g.cells.length;el('modalTitle').textContent=mode==='create'?'Crear área operativa':'Editar área operativa';el('modalSubtitle').textContent=mode==='create'?'Asigna una función al grupo de cuadrantes seleccionado.':'Modifica la definición del grupo conservando sus cuadrantes.';el('groupName').value=mode==='create'?'':g.name;el('groupType').value=mode==='create'?'estiba':g.type;el('groupLevel').value='Nivel '+state.level;el('groupCellCount').value=count+' cuadrantes';el('groupSurface').value=formatArea(meters(count));el('groupNotes').value=mode==='create'?'':g.notes||'';el('submitGroup').textContent=mode==='create'?'Crear grupo':'Guardar propiedades';el('modalBackdrop').classList.add('show');el('modalBackdrop').setAttribute('aria-hidden','false');setTimeout(()=>el('groupName').focus(),20)}
function closeModal(){state.modalMode=null;el('modalBackdrop').classList.remove('show');el('modalBackdrop').setAttribute('aria-hidden','true')}
function submitModal(evt){evt.preventDefault();let name=el('groupName').value.trim(),type=el('groupType').value,notes=el('groupNotes').value.trim();let original=groups().find(g=>g.id===state.activeGroupId);if(state.modalMode==='edit'&&original&&type!=='estiba'&&window.__v3Demo?.areaHasStock(original.id))return toast('No puedes cambiar el tipo de una zona con mercancía activa.','error');if(!name||!TYPES[type])return toast('Indica un nombre y una función válida.','error');if(groups().some(g=>g.name.toLowerCase()===name.toLowerCase()&&(state.modalMode==='create'||g.id!==state.activeGroupId)))return toast('Ya existe un área con ese nombre en este nivel.','error');recordHistory();if(state.modalMode==='create'){let cellSet=new Set(state.selected),mapping=indexGroups();if([...cellSet].some(i=>mapping[i]||!valid(i))){state.history.pop();return toast('La selección contiene cuadrantes ocupados por otras agrupaciones.','error')}let g={id:uid(),name,type,notes,cells:[...cellSet].sort((a,b)=>a-b)};groups().push(g);state.activeGroupId=g.id;state.selected.clear();toast(`Grupo «${name}» definido sobre ${g.cells.length} celdas. Solo en la previsualización.`,'success')}else{let g=groups().find(x=>x.id===state.activeGroupId);if(!g){state.history.pop();return}g.name=name;g.type=type;g.notes=notes;toast('Propiedades actualizadas en el prototipo.','success')}closeModal();redrawAll()}
function deleteActive(){let g=groups().find(x=>x.id===state.activeGroupId);if(!g)return;if(window.__v3Demo?.areaHasStock(g.id))return toast('Esta zona contiene ingresos de mercancía. Registra sus salidas antes de liberar los cuadrantes.','error');if(!confirm(`¿Liberar los ${g.cells.length} cuadrantes del grupo «${g.name}»? Esta acción solo modifica la previsualización.`))return;recordHistory();state.groups[state.level]=groups().filter(x=>x.id!==g.id);state.hiddenGroups.delete(g.id);state.activeGroupId=null;state.selected.clear();redrawAll();toast('Cuadrantes liberados en el prototipo.','success')}
function setZoom(v){state.zoom=Math.max(.55,Math.min(1.75,+v.toFixed(2)));redrawAll()}
function fitZoom(){let max=(viewport.clientWidth-82)/(COLS*24);setZoom(Math.max(.55,Math.min(1.25,Math.floor(max*20)/20)))}
function exportDraft(){const payload={almacen:window.__warehouseCtx?{codigo:window.__warehouseCtx.code,nombre:window.__warehouseCtx.name,ancho_m:window.__warehouseCtx.width,largo_m:window.__warehouseCtx.length,forma:window.__warehouseCtx.shape,vertices:window.__warehouseCtx.vertices,pisos:window.__warehouseCtx.floors}:null,tipo:'previsualizacion_cad_por_cuadrantes',aviso:'Prototipo no conectado al sistema operativo ni a PostgreSQL',version:2,escala_metros_por_cuadrante:METERS,dimensiones:{filas:ROWS,columnas:COLS,ancho_m:COLS*METERS,largo_m:ROWS*METERS},areas:state.groups,fecha_exportacion:new Date().toISOString()};let blob=new Blob([JSON.stringify(payload,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=node('a',{href:url,download:'plano-'+(window.__warehouseCtx?.code||'almacen')+'-demo.json'});document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),300);toast('Borrador JSON descargado. No se ha guardado en la base de datos.','success')}
function setup(){let sel=el('groupType'),leg=el('typesLegend');for(let [key,t] of Object.entries(TYPES)){sel.append(node('option',{value:key,text:t.title}));let btn=node('button',{class:'type-key',title:'Selecciona cuadrantes para asignar '+t.title});btn.innerHTML=`<span class="swatch" style="background:${t.light};color:${t.text}">${ico(t.icon,'sm')}</span><span>${t.title}</span>`;btn.addEventListener('click',()=>{if(!state.selected.size){toast('Primero selecciona los cuadrantes que tendrán esta función.');return}openModal('create');sel.value=key});leg.append(btn)}
 for(let mode of ['rect','brush','pan'])el('mode'+mode[0].toUpperCase()+mode.slice(1)).addEventListener('click',()=>setTool(mode));el('clearSelect').addEventListener('click',clearSelection);el('clearSelectRight').addEventListener('click',clearSelection);el('createBtn').addEventListener('click',()=>openModal('create'));el('editBtn').addEventListener('click',()=>openModal('edit'));el('deleteBtn').addEventListener('click',deleteActive);el('groupForm').addEventListener('submit',submitModal);el('closeModal').addEventListener('click',closeModal);el('cancelModal').addEventListener('click',closeModal);el('modalBackdrop').addEventListener('pointerdown',e=>{if(e.target.id==='modalBackdrop')closeModal()});el('levelSelect').addEventListener('change',e=>{state.level=e.target.value;state.groups[state.level]??=[];clearSelection();window.dispatchEvent(new CustomEvent('v5:levelchange',{detail:{source:'cad',level:state.level}}));toast('Piso '+state.level+': editable; el inferior solo sirve de referencia.')});el('zoomMinus').addEventListener('click',()=>setZoom(state.zoom-.15));el('zoomPlus').addEventListener('click',()=>setZoom(state.zoom+.15));el('zoomFit').addEventListener('click',fitZoom);el('undoBtn').addEventListener('click',undo);el('redoBtn').addEventListener('click',redo);el('showAllLayers').addEventListener('click',()=>{state.hiddenGroups.clear();redrawAll()});el('exportBtn').addEventListener('click',exportDraft);el('resetBtn').addEventListener('click',()=>{if(confirm('¿Restablecer el plano y los ingresos de este almacén (solo prototipo)?')){if(window.__warehouseCtx?.initial){makeDemo();window.__v3Demo?.resetInventory()}else{state.groups=Object.fromEntries((window.__warehouseCtx?.floors||[{id:'1'}]).map(f=>[String(f.id),[]]));state.hiddenGroups.clear();state.history=[];state.future=[];clearSelection();window.__v3Demo?.clearInventory()}toast('Almacén activo restablecido en la simulación.','success')}});
 window.addEventListener('keydown',evt=>{if(window.__v3ActiveTab && window.__v3ActiveTab!=='cad')return;const open=el('modalBackdrop').classList.contains('show');if(evt.key==='Escape'){if(open)closeModal();else clearSelection();return}if(open||['INPUT','TEXTAREA','SELECT'].includes(document.activeElement.tagName))return;if((evt.ctrlKey||evt.metaKey)&&evt.key.toLowerCase()==='z'){evt.preventDefault();evt.shiftKey?redo():undo()}if((evt.ctrlKey||evt.metaKey)&&evt.key.toLowerCase()==='y'){evt.preventDefault();redo()}});
 window.addEventListener('resize',()=>{draw()});makeDemo();setTimeout(()=>fitZoom(),50)}
window.__cadV2={
 snapshot:()=>structuredClone(state.groups),types:TYPES,fitZoom,
 serialize:()=>structuredClone({groups:state.groups,level:state.level,zoom:state.zoom,hidden:[...state.hiddenGroups],history:state.history,future:state.future}),
 load:(warehouse,cad)=>{
   COLS=Math.round(warehouse.width/METERS);ROWS=Math.round(warehouse.length/METERS);TOTAL=COLS*ROWS;
   const data=cad||{groups:Object.fromEntries((warehouse.floors||[{id:'1'}]).map(f=>[String(f.id),[]])),hidden:[],history:[],future:[],level:'1',zoom:1};
   state.groups=structuredClone(data.groups);for(const f of warehouse.floors||[{id:'1'}])state.groups[String(f.id)]??=[];state.level=(warehouse.floors||[{id:'1'}]).some(f=>String(f.id)===String(data.level))?String(data.level):'1';state.zoom=data.zoom||1;
   state.hiddenGroups=new Set(data.hidden||[]);state.history=structuredClone(data.history||[]);state.future=structuredClone(data.future||[]);
   state.selected.clear();state.activeGroupId=null;state.drag=null;state.over=null;
   window.__v5SetFloorChoices?.(el('levelSelect'),warehouse,state.level);el('levelSelect').value=state.level;
   el('warehouseCadDims').textContent=`${warehouse.width} × ${warehouse.length} m · resolución de 0,50 m · ${COLS} × ${ROWS} celdas`;
   el('warehouseRulerX').textContent=warehouse.width+' metros · frente del almacén';
   el('warehouseRulerY').textContent=warehouse.length+' metros';
   redrawAll();
 },
 dimensions:()=>({cols:COLS,rows:ROWS}),getLevel:()=>state.level,setLevel:(n)=>{state.level=String(n);state.groups[state.level]??=[];el('levelSelect').value=state.level;clearSelection()},refreshFloors:()=>{const w=window.__warehouseCtx;if(!w)return;for(const f of w.floors||[])state.groups[String(f.id)]??=[];if(!(w.floors||[]).some(f=>String(f.id)===state.level))state.level='1';window.__v5SetFloorChoices?.(el('levelSelect'),w,state.level);redrawAll()}
};
setup();
})();
</script>

<script>(()=>{
  'use strict';
  // Simulación de interfaz sin API, localStorage, backend ni PostgreSQL.
  // La vista CAD se conserva de la V2 y publica su mapa mediante window.__cadV2.snapshot().
  const CAD=window.__cadV2;let ROWS=26,COLS=40,TOTAL=ROWS*COLS;const $=id=>document.getElementById(id);
  const esc=value=>String(value??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
  const idx=(r,c)=>r*COLS+c;
  const pos=i=>[Math.floor(i/COLS),i%COLS];
  const labels=i=>{const [r,c]=pos(i);return 'F'+String(r+1).padStart(2,'0')+'-C'+String(c+1).padStart(2,'0')};
  const fmt=n=>new Intl.NumberFormat('es-PE').format(n);
  const date=()=>new Date().toLocaleString('es-PE',{timeZone:'America/Lima',dateStyle:'short',timeStyle:'short'});
  const state={tab:'visualizacion',level:'1',zoom:1,selected:new Set(),zoneId:null,focused:null,entries:[],sequence:3,isDrawing:false,strokeAction:'add',hint:''};
  const snapshot=()=>CAD.snapshot();
  const areas=level=>snapshot()[level]||[];
  const groupByCell=level=>{const map=new Array(TOTAL).fill(null);for(const a of areas(level))for(const c of a.cells)map[c]=a;return map};
  const occupied=level=>{const map=new Map();for(const e of state.entries){if(e.level!==level)continue;for(const c of e.cells)map.set(c,e)}return map};
  const getZone=(level,id)=>areas(level).find(g=>g.id===id);
  function setStatus(msg,kind='neutral'){
    const host=$('v4RegStatus');host.textContent=msg;
    host.style.background=kind==='error'?'#fff0ef':kind==='ok'?'#e8f8ef':'#f3f7ff';
    host.style.color=kind==='error'?'#ac3a4e':kind==='ok'?'#126d52':'#446381';
  }
  function bootstrapExamples(){
    const zone=areas('1').find(g=>g.type==='estiba');
    // Números y clientes expresamente DEMO para probar interfaces, no registros existentes.
    state.entries=zone?[
      {id:'demo-01',number:'ING-DEMO-001',manifest:'MAN-DEMO-01',client:'Cliente ejemplo A',product:'Bultos de prueba',qty:24,unit:'BULTOS',level:'1',zoneId:zone.id,cells:[idx(4,5),idx(4,6)],ref:'',date:date(),user:'Usuario demostración',demo:true},
      {id:'demo-02',number:'ING-DEMO-002',manifest:'MAN-DEMO-02',client:'Cliente ejemplo B',product:'Cajas de ejemplo',qty:16,unit:'CAJAS',level:'1',zoneId:zone.id,cells:[idx(7,7),idx(7,8)],ref:'',date:date(),user:'Usuario demostración',demo:true}
    ]:[];
    state.selected.clear();state.zoneId=null;state.focused=null;state.sequence=3;render();
  }
  function canRestore(next){
    return state.entries.every(e=>{
      const zone=(next[e.level]||[]).find(g=>g.id===e.zoneId);
      return !!zone&&zone.type==='estiba'&&e.cells.every(c=>zone.cells.includes(c));
    });
  }
  function areaHasStock(areaId){return state.entries.some(e=>e.zoneId===areaId)}
  window.__v3Demo={
 canRestore,areaHasStock,resetInventory:bootstrapExamples,
 clearInventory:()=>{state.entries=[];state.sequence=1;state.selected.clear();state.focused=null;state.zoneId=null;state.hint='';render();setStatus('Sin ingresos en este almacén. Simulación local.');},
 serialize:()=>structuredClone({entries:state.entries,level:state.level,zoom:state.zoom,sequence:state.sequence,draft:Object.fromEntries(['v4Doc','v4Ingreso','v4Manifiesto','v4Producto','v4Cliente','v4Cantidad','v4Unidad'].map(id=>[id,$(id).value]))}),
 load:(warehouse,info)=>{
   COLS=Math.round(warehouse.width/.5);ROWS=Math.round(warehouse.length/.5);TOTAL=COLS*ROWS;
   const data=info||{entries:[],level:'1',zoom:1,sequence:1,draft:{}};
   state.entries=structuredClone(data.entries);state.level=data.level||'1';state.zoom=data.zoom||1;state.sequence=data.sequence||1;
   state.selected.clear();state.zoneId=null;state.focused=null;state.hint='';state.isDrawing=false;
   window.__v5SetFloorChoices?.($('v4Level'),warehouse,state.level);$('v4Level').value=state.level;
   for(let id of ['v4Doc','v4Ingreso','v4Manifiesto','v4Producto','v4Cliente','v4Cantidad','v4Unidad'])$(id).value=data.draft?.[id]??(id==='v4Unidad'?'BULTOS':'');
   $('v4MapCaption').textContent=`${warehouse.width} × ${warehouse.length} m · 0,50 m por cuadrante · ${warehouse.shapeLabel}`;
   render();setStatus('Almacén seleccionado. Los datos y el plano pertenecen únicamente a este almacén; simulación sin PostgreSQL.');
 },
 redraw:render,getLevel:()=>state.level,setLevel:(n)=>{state.level=String(n);$('v4Level').value=state.level;clearPick();render()},refreshFloors:()=>{const w=window.__warehouseCtx;if(!w)return;if(!(w.floors||[]).some(f=>String(f.id)===state.level))state.level='1';window.__v5SetFloorChoices?.($('v4Level'),w,state.level);render()}
};
  function selectTab(tab){
    state.tab=tab;window.__v3ActiveTab=tab;
    for(const name of ['visualizacion','ingresos','cad']){
      const panes={visualizacion:'operationalView',ingresos:'intakeView',cad:'cadView'};
      $(panes[name]).classList.toggle('active',tab===name);
      const b=document.querySelector('.workflow-tab[data-v="'+name+'"]');
      b.classList.toggle('active',tab===name);b.setAttribute('aria-selected',String(tab===name));
    }
    if(tab==='cad')setTimeout(()=>CAD.fitZoom(),60);
    if(tab==='visualizacion')setTimeout(renderMap,35);
    if(tab==='ingresos')renderTable();
  }
  function updateSelected(){
    const area=getZone(state.level,state.zoneId);
    $('v4AreaName').textContent=area?.name||'Sin seleccionar';
    $('v4Count').textContent=state.selected.size;
    $('v4CellTags').innerHTML=state.selected.size?[...state.selected].sort((a,b)=>a-b).slice(0,18).map(i=>'<em>'+labels(i)+'</em>').join('')+(state.selected.size>18?'<em>+'+(state.selected.size-18)+' más</em>':''):'Selecciona en el mapa.';
    $('v4CanvasHint').textContent=state.hint|| (state.selected.size?`${state.selected.size} cuadrante(s) listos para el registro de mercancía. Grupo: ${area?.name||'—'}.`:'Haz clic o arrastra sobre cuadrados libres de una misma zona de estiba.');
  }
  function draw(){
    const canvas=$('v4MapCanvas'),size=Math.max(13,Math.round(23*state.zoom));
    canvas.width=COLS*size;canvas.height=ROWS*size;
    const ctx=canvas.getContext('2d'),map=groupByCell(state.level),oc=occupied(state.level);
    ctx.clearRect(0,0,canvas.width,canvas.height);const geo=window.__warehouseGeometry,w=window.__warehouseCtx;geo.ghost(ctx,w,state.level,size,COLS,CAD.snapshot(),state.entries);ctx.save();if(w){geo.path(ctx,w,state.level,size);ctx.clip()}
    const types=CAD.types;
    for(let i=0;i<TOTAL;i++){
      const [r,c]=pos(i),x=c*size,y=r*size,g=map[i];
      let color=g?(types[g.type]?.light||'#edf1f8'):'rgba(255,255,255,.70)';if(!geo.cellAllowed(i,w,state.level,COLS))color='rgba(255,255,255,.08)';
      if(oc.has(i))color='#efb151';
      if(state.selected.has(i))color='#2467e9';
      ctx.fillStyle=color;ctx.fillRect(x+.3,y+.3,size-.6,size-.6);
      ctx.strokeStyle='#d6e0f0';ctx.lineWidth=.65;ctx.strokeRect(x+.3,y+.3,size-.6,size-.6);
      if(state.selected.has(i)){ctx.strokeStyle='#113d99';ctx.lineWidth=1.6;ctx.strokeRect(x+1,y+1,size-2,size-2)}
      const focus=state.entries.find(e=>e.id===state.focused&&e.level===state.level&&e.cells.includes(i));
      if(focus){ctx.strokeStyle='#5b21b6';ctx.lineWidth=3;ctx.strokeRect(x+2,y+2,size-4,size-4)}
    }
    for(let i=0;i<TOTAL;i++){
      const group=map[i];if(!group)continue;
      const [r,c]=pos(i),x=c*size,y=r*size,color=types[group.type]?.color||'#607085';
      ctx.strokeStyle=color;ctx.lineWidth=2;
      ctx.beginPath();
      if(!r||map[i-COLS]?.id!==group.id){ctx.moveTo(x,y+1);ctx.lineTo(x+size,y+1)}
      if(c===COLS-1||map[i+1]?.id!==group.id){ctx.moveTo(x+size-1,y);ctx.lineTo(x+size-1,y+size)}
      if(r===ROWS-1||map[i+COLS]?.id!==group.id){ctx.moveTo(x,y+size-1);ctx.lineTo(x+size,y+size-1)}
      if(!c||map[i-1]?.id!==group.id){ctx.moveTo(x+1,y);ctx.lineTo(x+1,y+size)}
      ctx.stroke();
    }
    for(const zone of areas(state.level)){
      if(!zone.cells.length||size<18)continue;
      const [r,c]=pos(Math.min(...zone.cells));
      let text=zone.name;ctx.font='bold 11px system-ui';
      while(ctx.measureText(text).width>Math.min(162,(COLS-c)*size)-22&&text.length>6)text=text.slice(0,-2)+'…';
      const wd=Math.min(170,ctx.measureText(text).width+17);
      ctx.fillStyle=types[zone.type]?.color||'#607085';ctx.beginPath();ctx.roundRect(c*size+4,r*size+3,wd,19,5);ctx.fill();
      ctx.fillStyle='#fff';ctx.textAlign='left';ctx.fillText(text,c*size+12,r*size+16);
    }
    ctx.restore();geo.outline(ctx,w,state.level,size);$('v4ZoomLabel').textContent=Math.round(state.zoom*100)+' %';
  }
  function renderMap(){draw();updateSelected()}
  function renderTable(){
    const q=$('v4Search').value.trim().toLocaleLowerCase('es');
    const entries=state.entries.filter(e=>[e.number,e.manifest,e.client,e.product].some(x=>String(x||'').toLocaleLowerCase('es').includes(q)));
    $('v3TabCount').textContent=state.entries.length;
    $('v4TotalRegistros').textContent=entries.length+' registro(s)';
    $('v4Rows').innerHTML=entries.map(e=>{
      const zone=getZone(e.level,e.zoneId);
      return `<tr><td><strong>${esc(window.__warehouseCtx?.name||'Almacén')}</strong><div class="v4-td-muted">[${esc(window.__warehouseCtx?.code||'—')}] · Nivel ${esc(e.level)}</div></td>`+
       `<td><b>${esc(e.number)}</b><div><span class="demo-label">${e.demo?'EJEMPLO':'SIMULADO'}</span></div></td>`+
       `<td>${esc(e.manifest||'—')}</td><td>${esc(e.client)}</td><td><b>${esc(e.product)}</b></td>`+
       `<td>${esc(fmt(e.qty))} ${esc(e.unit)}</td>`+
       `<td><div class="v4-mini-tags">${esc(e.cells.map(labels).join(', '))}</div><div class="v4-td-muted">${esc(zone?.name||'Zona no disponible')}</div></td>`+
       `<td>${esc(e.date)}</td><td>${esc(e.user)}</td><td><span class="status-token green">Simulado</span></td>`+
       `<td><div class="row-actions"><button data-locate="${esc(e.id)}">Ubicar en plano</button></div></td></tr>`
    }).join('')||'<tr><td colspan="11" class="v3-empty">No hay registros que coincidan con la búsqueda.</td></tr>';
  }
  function render(){renderMap();renderTable()}
  function locationFromPointer(event){
    const canvas=$('v4MapCanvas'),rect=canvas.getBoundingClientRect();
    const col=Math.floor((event.clientX-rect.left)/(rect.width/COLS));
    const row=Math.floor((event.clientY-rect.top)/(rect.height/ROWS));
    return row>=0&&row<ROWS&&col>=0&&col<COLS?idx(row,col):null;
  }
  function mark(cell,action){
    if(cell===null)return;
    const [r,c]=pos(cell);if(!window.__warehouseGeometry.cellAllowed(cell,window.__warehouseCtx,state.level,COLS)){state.hint='Este cuadrante no pertenece íntegramente al piso activo.';updateSelected();return;}
    const area=groupByCell(state.level)[cell],e=occupied(state.level).get(cell);
    if(e){state.hint=`El cuadrante ${labels(cell)} ya tiene mercancía de ${e.number}; utiliza una celda disponible.`;updateSelected();return}
    if(!area||area.type!=='estiba'){state.hint=`El cuadrante ${labels(cell)} no pertenece a una zona de estiba. Puedes definir su función en CAD.`;updateSelected();return}
    if(state.zoneId&&area.id!==state.zoneId&&state.selected.size){state.hint='Una selección debe corresponder a una sola zona de estiba. Limpia la selección antes de cambiar de zona.';updateSelected();return}
    state.zoneId=area.id;
    if(action==='remove')state.selected.delete(cell);else state.selected.add(cell);
    if(!state.selected.size)state.zoneId=null;
    state.hint='';renderMap();
  }
  function clearPick(){state.selected.clear();state.zoneId=null;state.hint='';state.focused=null;renderMap()}
  function saveDemo(e){
    e.preventDefault();const val=id=>$(id).value.trim();
    const number=val('v4Ingreso'),client=val('v4Cliente'),product=val('v4Producto'),quantity=Number(val('v4Cantidad'));
    if(!number||!client||!product||!Number.isSafeInteger(quantity)||quantity<=0){setStatus('Completa el ingreso, cliente, producto y una cantidad entera positiva.','error');return}
    if(state.entries.some(e=>e.number.toLowerCase()===number.toLowerCase())){setStatus('Ese número de ingreso ya figura en la simulación.','error');return}
    const area=getZone(state.level,state.zoneId),oc=occupied(state.level);
    if(!area||area.type!=='estiba'||!state.selected.size){setStatus('Selecciona al menos un cuadrante de estiba en el plano.','error');return}
    if([...state.selected].some(c=>!area.cells.includes(c)||oc.has(c)||!window.__warehouseGeometry.cellAllowed(c,window.__warehouseCtx,state.level,COLS))){setStatus('La selección incluye cuadrantes no habilitados o ya ocupados.','error');return}
    const record={id:'demo-local-'+state.sequence++,number,manifest:val('v4Manifiesto'),client,product,qty:quantity,
      unit:$('v4Unidad').value,level:state.level,zoneId:area.id,cells:[...state.selected].sort((a,b)=>a-b),
      ref:val('v4Doc'),date:date(),user:'Usuario de demostración',demo:false};
    state.entries.unshift(record);clearPick();$('v4RegistroForm').reset();
    render();setStatus(`Ingreso ${number} agregado a la simulación (${quantity} ${record.unit}; ${record.cells.length} cuadrantes). No se guardó en PostgreSQL.`, 'ok');
  }
  function locate(e){
    state.level=e.level;$('v4Level').value=e.level;clearPick();state.focused=e.id;window.dispatchEvent(new CustomEvent('v5:levelchange',{detail:{source:'op',level:state.level}}));
    selectTab('visualizacion');renderMap();
    const box=$('v4MapScroll'),[r,c]=pos(e.cells[0]||0),size=$('v4MapCanvas').width/COLS;
    box.scrollLeft=Math.max(0,c*size-box.clientWidth/2);box.scrollTop=Math.max(0,r*size-box.clientHeight/2);
    state.hint=`Ubicación de ${e.number}: ${e.cells.length} cuadrante(s) marcados con contorno morado. No se pueden registrar nuevamente.`;
    updateSelected();
  }
  function init(){
    document.querySelectorAll('.workflow-tab').forEach(b=>b.addEventListener('click',()=>selectTab(b.dataset.v)));
    $('v4GoCAD').onclick=()=>selectTab('cad');
    $('v4Level').addEventListener('change',e=>{state.level=e.target.value;clearPick();renderMap();window.dispatchEvent(new CustomEvent('v5:levelchange',{detail:{source:'op',level:state.level}}))});
    $('v4ZoomMinus').onclick=()=>{state.zoom=Math.max(.55,state.zoom-.15);renderMap()};
    $('v4ZoomPlus').onclick=()=>{state.zoom=Math.min(1.9,state.zoom+.15);renderMap()};
    $('v4ZoomFit').onclick=()=>{const w=$('v4MapScroll').clientWidth-28;state.zoom=Math.min(1.3,Math.max(.55,w/(COLS*23)));renderMap()};
    const canvas=$('v4MapCanvas');
    canvas.addEventListener('pointerdown',event=>{
      if(event.button!==0)return;const id=locationFromPointer(event);if(id===null)return;
      state.isDrawing=true;state.strokeAction=state.selected.has(id)?'remove':'add';
      canvas.setPointerCapture(event.pointerId);state.focused=null;mark(id,state.strokeAction);
    });
    canvas.addEventListener('pointermove',event=>{if(!state.isDrawing)return;mark(locationFromPointer(event),state.strokeAction)});
    ['pointerup','pointercancel'].forEach(ev=>canvas.addEventListener(ev,()=>{state.isDrawing=false}));
    canvas.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();mark(0,'add')}});
    $('v4Clear').onclick=clearPick;
    $('v4RegistroForm').addEventListener('submit',saveDemo);
    $('v4Search').addEventListener('input',renderTable);
    $('v4Rows').addEventListener('click',evt=>{const btn=evt.target.closest('[data-locate]');if(!btn)return;const e=state.entries.find(x=>x.id===btn.dataset.locate);if(e)locate(e)});
    window.addEventListener('v3:cadchange',()=>{if(state.selected.size){const area=getZone(state.level,state.zoneId);if(!area||area.type!=='estiba'||[...state.selected].some(c=>!area.cells.includes(c))){state.selected.clear();state.zoneId=null}}render()});
    window.addEventListener('resize',()=>{if(state.tab==='visualizacion')renderMap()});
    bootstrapExamples();selectTab('visualizacion');setTimeout(()=>$('v4ZoomFit').click(),90);
  }
  init();
})();
</script><script>
(()=>{
 'use strict';
 const $=id=>document.getElementById(id), CAD=window.__cadV2, OP=window.__v3Demo;
 const codes={rectangular:'Rectangular',forma_l:'Forma en L',forma_t:'Forma en T',trapecio:'Trapecio',poligono_libre:'Personalizado'};
 const first={id:'warehouse-demo-01',code:'ALM-PRINCIPAL',name:'Almacén principal · Demo',width:20,length:13,shape:'rectangular',shapeLabel:'Rectangular',vertices:[],initial:true,floors:[{id:'1',name:'Planta baja',inset:0,height:0},{id:'2',name:'Segundo piso',inset:0.5,height:3}]};
 const warehouses=[first];let current=first.id,editMode=false;
 const active=()=>warehouses.find(x=>x.id===current),clone=o=>structuredClone(o);
 const countRows=w=>Math.round(w.length/.5), countCols=w=>Math.round(w.width/.5);
 const validPoint=(x,y,w)=>Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&y>=0&&x<=w.width&&y<=w.length;
 const toast=m=>{const host=$('toasts'),div=document.createElement('div');div.className='toast';div.textContent=m;host.append(div);setTimeout(()=>div.remove(),4000)};
 const polygonsValid=(vertices,w)=>{
   if(vertices.length<3||!vertices.every(p=>validPoint(p.x,p.y,w)))return false;
   const area=Math.abs(vertices.reduce((acc,p,i)=>{const q=vertices[(i+1)%vertices.length];return acc+p.x*q.y-q.x*p.y},0))/2;
   return area>1;
 };
 function serialize(){const w=active();if(!w)return;w.cad=CAD.serialize();w.operations=OP.serialize()}
 function decorate(){
   const w=active();$('warehousePicker').innerHTML=warehouses.map(x=>`<option value="${x.id}"></option>`).join('');
   [...$('warehousePicker').options].forEach((o,i)=>o.textContent=`[${warehouses[i].code}] ${warehouses[i].name}`);
   $('warehousePicker').value=current;
   $('warehouseStatus').textContent=`● Depósito: ${w.code} activo`;
   $('warehouseTotal').textContent=warehouses.length+(warehouses.length===1?' almacén':' almacenes');$('warehouseFloorsBadge').textContent=(w.floors||[]).length+' piso(s)';
   $('warehouseMapTitle').textContent=`Plano: [${w.code}] ${w.name}`;
   $('warehousePlanTitle').textContent=`Distribución física · ${w.name}`;
   $('warehouseCadTitle').textContent=`Plano general · [${w.code}] ${w.name}`;
   $('warehouseConsultCaption').textContent=`· [${w.code}] ${w.name}`;
   $('v4DemoLabel').textContent=w.initial?'Ejemplos ilustrativos y registros nuevos de la simulación':'Registros de este almacén · simulación local';
 }
 function switchWarehouse(id){
   if(current===id)return;
   const target=warehouses.find(w=>w.id===id);if(!target)return;
   serialize();current=id;window.__warehouseCtx=target;
   CAD.load(target,target.cad);OP.load(target,target.operations);
   decorate();window.dispatchEvent(new Event('v5:warehousechanged'));toast('Vista cambiada a «'+target.name+'». Zonas, niveles e ingresos independientes.');
 }
 function modalVisible(v){$('warehouseModal').classList.toggle('open',v);$('warehouseModal').setAttribute('aria-hidden',String(!v));if(v)setTimeout(()=>$('warehouseName').focus(),35)}
 function shape(){return document.querySelector('input[name="warehouseShape"]:checked').value}
 function parseVertices(){
   const raw=$('warehouseVertices').value.trim();if(!raw)return [];
   return raw.split(';').map(pair=>pair.trim().split(',').map(Number)).map(([x,y])=>({x,y}));
 }
 function preview(){
   const W=Number($('warehouseWidth').value),H=Number($('warehouseLength').value),c=$('warehousePreview'),ctx=c.getContext('2d');
   ctx.clearRect(0,0,c.width,c.height);ctx.fillStyle='#f8fbff';ctx.fillRect(0,0,c.width,c.height);
   if(!Number.isFinite(W)||!Number.isFinite(H)||W<=0||H<=0)return;
   const p=15,sz=Math.min((c.width-2*p)/(W/.5),(c.height-2*p)/(H/.5)),cols=Math.round(W/.5),rows=Math.round(H/.5);
   const w={width:W,length:H,shape:shape(),vertices:parseVertices()};let area=0;
   for(let r=0;r<rows;r++)for(let col=0;col<cols;col++){
     let ok=window.__warehouseGeometry.contains((col+.5)*.5,(r+.5)*.5,w);if(ok)area++;
     const x=p+col*sz,y=p+r*sz;if(ok){ctx.fillStyle='#dbe7ff';ctx.fillRect(x,y,Math.max(0.5,sz-.3),Math.max(.5,sz-.3));}
   }
   ctx.strokeStyle='#182c48';ctx.lineWidth=3;ctx.lineJoin='round';const points=window.__warehouseGeometry.polygon(w);ctx.beginPath();points.forEach(([x,y],i)=>i?ctx.lineTo(p+x*sz/.5,p+y*sz/.5):ctx.moveTo(p+x*sz/.5,p+y*sz/.5));ctx.closePath();ctx.stroke();
   $('warehouseAreaEstimate').textContent=`Área por cuadrantes: ${(area*.25).toLocaleString('es-PE')} m² · ${area.toLocaleString('es-PE')} cuadrantes habilitados`;
   $('warehousePolygonWrap').hidden=shape()!=='poligono_libre';
   $('warehousePreviewHelp').textContent='Resolución de 0,50 m · perímetro real sin marco rectangular externo.';
 }
 function openModal(edit=false){
   editMode=edit;const w=active();$('warehouseValidation').hidden=true;
   $('warehouseModalTitle').textContent=edit?'Editar datos del almacén':'Nuevo almacén';
   $('warehouseSave').textContent=edit?'Guardar datos del almacén':'Crear almacén';
   $('warehouseName').value=edit?w.name:'';$('warehouseCode').value=edit?w.code:'';
   $('warehouseWidth').value=edit?w.width:20;$('warehouseLength').value=edit?w.length:13;
   document.querySelector(`input[name="warehouseShape"][value="${edit?w.shape:'rectangular'}"]`).checked=true;
   $('warehouseVertices').value=edit?(w.vertices||[]).map(p=>`${p.x},${p.y}`).join('; '):'';$('warehouseFloorCount').value=edit?String(w.floors?.length||1):'2';$('warehouseFloorCount').disabled=edit;
   const locked=edit&&(OP.serialize().entries.length>0||Object.values(CAD.snapshot()).some(a=>a.length));
   for(const id of ['warehouseWidth','warehouseLength','warehouseVertices'])$(id).disabled=locked;
   document.querySelectorAll('input[name="warehouseShape"]').forEach(el=>el.disabled=locked);
   $('warehouseDelete').hidden=!edit||warehouses.length===1||locked;
   $('warehousePreviewHelp').textContent=locked?'Con áreas o mercancía registradas, las dimensiones y la forma no pueden modificarse.':'0,50 m por cuadrante.';
   $('warehouseDialogInfo')?.remove();
   if(locked){const msg=document.createElement('p');msg.id='warehouseDialogInfo';msg.className='warehouse-locked';msg.textContent='Las dimensiones y la forma están bloqueadas porque este almacén tiene zonas diseñadas o mercancía registrada. Puedes editar su nombre y código.';$('warehouseShape' )?.append(msg);$('warehouseShapes').after(msg)}
   preview();modalVisible(true);
 }
 function validation(msg){$('warehouseValidation').textContent=msg;$('warehouseValidation').hidden=false}
 function onSave(e){
   e.preventDefault();$('warehouseValidation').hidden=true;
   const name=$('warehouseName').value.trim(),code=$('warehouseCode').value.trim().toUpperCase();
   const W=Number($('warehouseWidth').value),H=Number($('warehouseLength').value),s=shape(),verts=parseVertices();
   if(!name||!code)return validation('Debes ingresar nombre y código del almacén.');
   if(!/^[A-Z0-9][A-Z0-9_-]{1,23}$/.test(code))return validation('El código debe tener 2 a 24 caracteres y usar letras, números, guiones o guiones bajos.');
   if(warehouses.some(x=>x.code===code&&(!editMode||x.id!==current)))return validation('Ya existe un almacén con ese código.');
   if(warehouses.some(x=>x.name.toLocaleLowerCase('es')===name.toLocaleLowerCase('es')&&(!editMode||x.id!==current)))return validation('Ya existe un almacén con ese nombre.');
   if(!Number.isFinite(W)||!Number.isFinite(H)||W<5||H<5||W>40||H>40||W*2%1!==0||H*2%1!==0)return validation('Las dimensiones deben estar entre 5 y 40 metros, en incrementos de 0,50 m.');
   if(s==='poligono_libre'&&!polygonsValid(verts,{width:W,length:H}))return validation('El perímetro personalizado requiere al menos tres vértices válidos dentro de las dimensiones indicadas.');
   if(editMode){
     const w=active(),locked=OP.serialize().entries.length>0||Object.values(CAD.snapshot()).some(a=>a.length);
     if(locked&&(w.width!==W||w.length!==H||w.shape!==s||JSON.stringify(w.vertices)!==JSON.stringify(verts)))return validation('Solo se puede modificar el tamaño y la forma de un almacén sin zonas ni mercancía.');
     w.name=name;w.code=code;w.width=W;w.length=H;w.shape=s;w.shapeLabel=codes[s];w.vertices=verts;
     window.__warehouseCtx=w;CAD.load(w,locked?CAD.serialize():null);OP.load(w,locked?OP.serialize():null);
     toast('Datos actualizados en el prototipo; sin guardado en PostgreSQL.');
   }else{
     serialize();const w={id:'wh-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10),code,name,width:W,length:H,shape:s,shapeLabel:codes[s],vertices:verts,initial:false,floors:Array.from({length:Number($('warehouseFloorCount').value)},(_,i)=>({id:String(i+1),name:i===0?'Planta baja':i===1?'Segundo piso':'Piso '+(i+1),inset:0,height:i*3}))};
     warehouses.push(w);current=w.id;window.__warehouseCtx=w;
     CAD.load(w,null);OP.load(w,null);toast('Almacén «'+name+'» creado vacío en la simulación.');
   }
   decorate();modalVisible(false);
 }
 function deleteEmpty(){
   const w=active();if(warehouses.length<=1||Object.values(CAD.snapshot()).some(a=>a.length)||OP.serialize().entries.length)return validation('Solo se puede eliminar un almacén vacío y sin zonas.');
   if(!confirm(`¿Eliminar «${w.name}» del prototipo?`))return;
   const idx=warehouses.findIndex(x=>x.id===w.id);warehouses.splice(idx,1);current=warehouses[0].id;
   window.__warehouseCtx=active();CAD.load(active(),active().cad);OP.load(active(),active().operations);decorate();modalVisible(false);toast('Almacén vacío eliminado de la simulación.');
 }
 $('warehousePicker').addEventListener('change',e=>switchWarehouse(e.target.value));
 $('warehouseNew').addEventListener('click',()=>openModal(false));
 $('warehouseEdit').addEventListener('click',()=>openModal(true));
 $('warehouseCancel').onclick=() => modalVisible(false);$('warehouseClose').onclick=()=>modalVisible(false);
 $('warehouseModal').addEventListener('pointerdown',e=>{if(e.target.id==='warehouseModal')modalVisible(false)});
 $('warehouseForm').addEventListener('submit',onSave);$('warehouseDelete').onclick=deleteEmpty;
 ['warehouseWidth','warehouseLength','warehouseVertices'].forEach(id=>$(id).addEventListener('input',preview));
 document.querySelectorAll('input[name="warehouseShape"]').forEach(x=>x.addEventListener('change',preview));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('warehouseModal').classList.contains('open')){e.stopPropagation();modalVisible(false)}});
 window.__warehouseCtx=first;first.cad=CAD.serialize();first.operations=OP.serialize();decorate();
 window.__warehouseManager={switchWarehouse,getWarehouses:()=>warehouses.map(w=>({id:w.id,name:w.name,code:w.code,width:w.width,length:w.length,shape:w.shape})),active:()=>active(),capture:serialize};
})();
</script><script>
(()=>{
'use strict';
const $=id=>document.getElementById(id),CAD=window.__cadV2,OP=window.__v3Demo,M=window.__warehouseManager,geo=window.__warehouseGeometry;
let editing=false;
const current=()=>M.active(),floors=()=>current()?.floors||[];
window.__v5SetFloorChoices=(select,w,active)=>{const id=String(active||'1');select.replaceChildren();for(const f of w.floors||[{id:'1',name:'Planta baja'}]){const opt=document.createElement('option');opt.value=String(f.id);opt.textContent=`Piso ${f.id} · ${f.name}`;select.append(opt)}select.value=(w.floors||[]).some(f=>String(f.id)===id)?id:'1'};
function labels(){const cf=floors().find(f=>String(f.id)===CAD.getLevel()),of=floors().find(f=>String(f.id)===OP.getLevel());
 $('v5CadFloor').textContent=cf?`Piso ${cf.id} · ${cf.name}`:'Planta baja';
 $('v5OpFloor').textContent=of?`Piso ${of.id} · ${of.name}`:'Planta baja';
 $('v5FloorGuide').textContent=+CAD.getLevel()>1?'El piso anterior es una guía difuminada. Solo el negro es editable.':'Planta baja · no hay piso inferior.';
 $('v5GhostCad').disabled=+CAD.getLevel()===1;$('v5GhostOp').disabled=+OP.getLevel()===1;
 $('v5GhostCad').checked=window.__v5Ghost.on;$('v5GhostOp').checked=window.__v5Ghost.on;
 $('v5GhostAmount').value=Math.round(window.__v5Ghost.alpha*100);$('v5OpacityLabel').textContent=Math.round(window.__v5Ghost.alpha*100)+' %';
 $('warehouseFloorsBadge').textContent=floors().length+' piso(s)';
}
function refresh(){CAD.refreshFloors();OP.refreshFloors();labels()}
function show(open){$('v5FloorModal').classList.toggle('open',open);$('v5FloorModal').setAttribute('aria-hidden',String(!open));if(open)setTimeout(()=>$('v5FloorName').focus(),35)}
function err(t){$('v5FloorError').hidden=false;$('v5FloorError').textContent=t}
function openModal(edit){if(!edit&&floors().length>=8)return alert('El prototipo permite hasta 8 pisos.');editing=edit;
 const n=edit?CAD.getLevel():String(floors().length+1),old=floors().find(f=>String(f.id)===n);
 $('v5FloorTitle').textContent=(edit?'Gestionar piso ':'Crear piso ')+n;
 $('v5FloorName').value=old?.name||(n==='2'?'Segundo piso':'Piso '+n);
 $('v5FloorInset').value=String(old?.inset??.5);$('v5FloorHeight').value=Number(old?.height??(Number(n)-1)*3);
 $('v5FloorInset').disabled=edit&&n==='1';$('v5FloorError').hidden=true;
 $('v5FloorSave').textContent=edit?'Guardar cambios':'Crear piso';
 const busy=!!(CAD.snapshot()[n]||[]).length||OP.serialize().entries.some(e=>e.level===n);
 $('v5DeleteFloor').hidden=!edit||n==='1'||Number(n)!==floors().length||busy;
 $('v5FloorContext').textContent=`Almacén ${current().code} · Piso ${n}. Su borde seguirá el perímetro «${current().shapeLabel}» y podrá reducirse opcionalmente.`;
 show(true)
}
function save(e){e.preventDefault();const w=current(),name=$('v5FloorName').value.trim(),inset=Number($('v5FloorInset').value),height=Number($('v5FloorHeight').value),id=editing?CAD.getLevel():String(floors().length+1);
 if(!name)return err('Indica un nombre válido.');
 if(floors().some(f=>f.name.toLocaleLowerCase('es')===name.toLocaleLowerCase('es')&&(!editing||String(f.id)!==id)))return err('Ya existe otro piso con este nombre.');
 if(!Number.isFinite(inset)||inset<0||inset>=Math.min(w.width,w.length)/2)return err('El retiro no cabe dentro del perímetro.');
 if(!Number.isFinite(height)||height<0||height>100)return err('Altura no válida: 0 a 100 m.');
 if(editing){const f=floors().find(f=>String(f.id)===id),old={...f};Object.assign(f,{name,inset:id==='1'?0:inset,height});
  const cols=Math.round(w.width/.5);
  const invalid=(CAD.snapshot()[id]||[]).some(g=>g.cells.some(i=>!geo.cellAllowed(i,w,id,cols)))||OP.serialize().entries.some(e=>e.level===id&&e.cells.some(i=>!geo.cellAllowed(i,w,id,cols)));
  if(invalid){Object.assign(f,old);return err('El nuevo borde dejaría zonas o mercancía fuera de este piso. No se aplicó el cambio.')}
 }else{w.floors.push({id,name,inset,height});CAD.setLevel(id);OP.setLevel(id)}
 M.capture();refresh();show(false);
}
function remove(){const id=CAD.getLevel();if(id==='1'||Number(id)!==floors().length)return err('Solo puedes eliminar el último piso y nunca la planta baja.');
 if((CAD.snapshot()[id]||[]).length||OP.serialize().entries.some(e=>e.level===id))return err('Este piso contiene zonas o mercancía. No puede eliminarse.');
 if(!confirm('¿Eliminar el último piso vacío de la simulación?'))return;
 current().floors.pop();CAD.setLevel(String(floors().length));OP.setLevel(String(floors().length));M.capture();refresh();show(false)
}
$('v5NewFloor').onclick=()=>openModal(false);$('v5EditFloor').onclick=()=>openModal(true);
$('v5FloorClose').onclick=()=>show(false);$('v5FloorCancel').onclick=()=>show(false);
$('v5FloorForm').addEventListener('submit',save);$('v5DeleteFloor').onclick=remove;
$('v5FloorModal').addEventListener('pointerdown',e=>{if(e.target.id==='v5FloorModal')show(false)});
window.addEventListener('v5:levelchange',e=>{if(e.detail.source==='cad')OP.setLevel(e.detail.level);else CAD.setLevel(e.detail.level);labels()});
window.addEventListener('v5:warehousechanged',labels);
for(const id of ['v5GhostCad','v5GhostOp'])$(id).addEventListener('change',e=>{window.__v5Ghost.on=e.target.checked;labels();CAD.refreshFloors();OP.redraw()});
$('v5GhostAmount').addEventListener('input',e=>{window.__v5Ghost.alpha=Number(e.target.value)/100;labels();CAD.refreshFloors();OP.redraw()});
$('warehouseForm').addEventListener('submit',()=>setTimeout(labels,0));
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('v5FloorModal').classList.contains('open'))show(false)});
refresh();
})();
</script></body>
</html>

`````

<!-- FIN_HTML_V05_LITERAL -->

## ANEXO B. CONTROL DE INTEGRIDAD, FUENTES Y LIMITACIONES

- **ZIP base:** SHA-256 `e229d0eafd8775669b81e98280e1b1e22186eee056609f07ddd20aa3558ccb8d` · 600047 bytes.
- **HTML V05 íntegro:** SHA-256 `13a203214c1d9238ca3472f6661b686529e9691b741d1be7c69ad83e80024641` · 123443 bytes.
- **Verificación de integridad del anexo:** extraer únicamente el contenido del bloque HTML V05 y comparar su hash SHA-256 de bytes UTF-8 con el del HTML original. La comparación debe ser exacta.
- **Referencias visuales auxiliares existentes (no embebidas para que el MD sea autocontenido en texto/código):** `Previsualizacion_M03_V05_Forma_L_Pisos.png`, `Previsualizacion_M03_V05_Pisos_Superpuestos.png`, `Previsualizacion_M03_V05_Tercer_Piso.png`.
- **Limitación:** las imágenes no representan un servidor de producción; los datos que muestra V05 son ejemplos. El código del repositorio es la fuente técnica actualizable; este documento describe el destino funcional y cómo demostrarlo.
- **Alcance temporal:** documento elaborado a partir del ZIP de la conversación y la V05 existente al 18/10/2026; antes de desarrollar se debe hacer diff con el HEAD actual.
