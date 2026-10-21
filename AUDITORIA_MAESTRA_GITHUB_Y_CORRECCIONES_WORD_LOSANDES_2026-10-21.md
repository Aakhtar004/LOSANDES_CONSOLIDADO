# LOS ANDES DE AMÉRICA — AUDITORÍA MAESTRA DEL REPOSITORIO Y PLAN DE CORRECCIONES

**Fecha de corte:** 21 de octubre de 2026 (hora de Perú)  
**Repositorio único de implementación:** `Aakhtar004/LOSANDES_CONSOLIDADO`  
**URL:** https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO  
**Rama de implementación evaluada:** `feature/m03-multi-almacen-cuadrantes-pisos-v05`  
**Commit inmovilizado para esta auditoría:** `a0790b9183718ff1494964bba2f500c30f6e2dc5` (21/10/2026, 17:53:02 UTC)  
**Rama de producción/integración:** `main`, commit `615663861e9c3dafbe12b482a4fbfef699e5fbcc` (16/10/2026)  
**Documento funcional contrastado:** `DOCUMENTO DE INDICACIONES.docx`, 4 páginas, adjunto del proyecto.  
**Estado de esta entrega:** análisis, requisitos, diseño de flujos, prioridades y criterios de aceptación. **No se modificó código, GitHub ni PostgreSQL.**

> **Jerarquía de fuentes.** La única fuente de verdad sobre *lo que está implementado* es el código y la documentación versionada en GitHub, en el commit señalado. El Word es la fuente de los *cambios solicitados*; sus imágenes son referencias de los problemas y del comportamiento deseado, no prueba de código ejecutado. No se emplearon ZIP, RAR ni HTML externos. No se confunde «aparece en pantalla», «está escrito en documentación», «existe una ruta API» y «está probado funcionando en un servidor».

---

## 1. Resumen ejecutivo

La nueva rama incluye la interfaz de tres vistas de M03, almacenamiento multicelda, CAD interactivo, múltiples almacenes y pisos, capa fantasma, operaciones de inventario, versiones del plano, conexión con M06 y una arquitectura modular NestJS/Next.js/PostgreSQL. Los cinco commits posteriores a `0db7b0f` mejoraron efectivamente la calibración del lienzo y el ciclo de publicación de planos. **Es incorrecto seguir reportando el antiguo desfase del cursor como defecto abierto en el código actual.**

Sin embargo, hay problemas que impiden afirmar que M03/M06 estén listos para operación real: (1) una migración SQL fue alterada sin actualizar su manifiesto; (2) al registrar en una celda ya asignada se reemplaza el movimiento anterior en lugar de rechazar el conflicto; (3) el ingreso puede resolver otro piso y otra zona; (4) el alta y la edición de pisos tienen contratos incompatibles; (5) la vinculación del expediente documental no se persiste desde el formulario de ingreso; (6) la reubicación muestra éxito sin llamar a una API; (7) la salida carece de la información necesaria para una operación de liberación físico-contable controlada; (8) la navegación GPS documental no verifica de manera inequívoca la ubicación vigente; (9) parte del sistema todavía utiliza datos de sustitución; y (10) subsisten riesgos transversales de autenticación, autorización y transacciones financieras.

**Conclusión de auditoría:** arquitectura aprovechable; integración funcional parcial; **no certificada para producción**. Las correcciones deben hacerse sobre la rama actual, con pruebas contra PostgreSQL y sin perder el comportamiento visual V05.

### 1.1 Qué fue comprobado y qué no

- **Comprobado:** existencia y lectura del árbol completo de **180 archivos versionados** (25 archivos raíz, 29 de base de datos, 89 de API y 37 de web), comparación de las 12 ramas, archivos alterados por los últimos commits, código de funcionalidades, endpoints, migraciones, scripts E2E y documentos de seguimiento.
- **Comprobado:** en la rama auditada no existen archivos versionados ZIP, RAR o Word; el Word se consultó exclusivamente como adjunto de requerimientos.
- **Comprobado:** el manifiesto incluye 12 migraciones; el hash actual de la migración 12 no coincide con el valor registrado. Se calculó SHA-256 sobre el archivo textual obtenido de GitHub.
- **No comprobado:** ejecución satisfactoria de `pnpm build`, `pnpm test`, pruebas E2E, conexión a PostgreSQL del usuario, despliegue web, estado real de los datos actuales, contenido de buckets o acceso a servicios operativos. No se debe afirmar «probado HTTP 201» basándose solo en la redacción de un commit o de `registro-hallazgos.md`.

## 2. Revisión de todas las ramas e historial actualizado

| Rama | Relación con `main` | Commits exclusivos / diferencia | Decisión para este trabajo |
|---|---|---|---|
| `main` | Principal, anterior a V05 | Referencia base | **No supone tener los cambios del 21/10** |
| `master` | Detrás | 0 propios | Histórica |
| `feature/lay01-fundacion-shell` | Detrás | 0 propios | Integrada en historial |
| `feature/lay02-06-deposito-plano` | Detrás | 0 propios | Integrada en historial |
| `feature/lay07-08-deposito-inventario` | Detrás | 0 propios | Integrada en historial |
| `feature/m00-finanzas` | Detrás | 0 propios | Integrada en historial |
| `feature/m01-gastos` | Detrás | 0 propios | Integrada en historial |
| `feature/m02-asistencia` | Detrás | 0 propios | Integrada en historial |
| `feature/m03-multi-almacen-cuadrantes-pisos-v05` | **Divergente** | **11 por delante; 1 por detrás** | **Referencia vigente del nuevo código** |
| `feature/m04-acceso` | Detrás | 0 propios | Integrada en historial |
| `feature/m05-expedientes` | Detrás | 0 propios | Integrada en historial |
| `feature/m06-archivo` | Detrás | 0 propios | Integrada en historial |

**Advertencia de Git:** la rama M03 no se integró todavía a `main`; no interpretar «push realizado» como «merge realizado». La comparación `main...feature/m03...` contiene **19 archivos diferentes** (algunos agregados, otros modificados). Frente al corte de la auditoría anterior, los últimos **5 commits** cambian estos **5 archivos**:

1. `gestion-operativa-web/src/app/%28sistema%29/inventario-deposito/page.tsx` — calibración CAD, selección por coordenadas y atajos.
2. `gestion-operativa-api/src/modulos/inventarios/infraestructura/inventarios.repositorio.ts` — publicación de plano, clonación de revisiones, `niveles_planos` y creación de elementos.
3. `gestion-operativa-api/src/modulos/almacenes/infraestructura/almacenes.repositorio.ts` — creación de nueva revisión con copia de niveles.
4. `Base_Datos_Gestion_Operativa_v06/base-datos/migraciones/20261018180000_12_deposito_cuadrantes_pisos_v05.sql` — políticas RLS de asignaciones.
5. `registro-hallazgos.md` — HAL-027, HAL-028 y HAL-029.

**Historial de último avance (commits):** `3f94b1c` (corrección CAD); `bec34d9` (publicación e informe geométrico); `777de25` (registro HAL-028); `a0790b9` (clonación de niveles y HAL-029). La rama base `main` continúa en `6156638`.

## 3. Arquitectura real y distribución del repositorio

```text
LOSANDES_CONSOLIDADO/
├── AGENTS.md                                  Reglas obligatorias para agentes
├── Documento_Maestro_Gestion_Operativa.md      Alcance general
├── ESPECIFICACION_MAESTRA_UNIFICADA_M03_V05_PARIDAD_VISUAL_Y_OPERATIVA.md
├── HANDOFF.md                                  Continuidad
├── estado-implementacion.md                   Estado declarado (requiere corrección)
├── matriz-trazabilidad.md                     Requisitos ↔ módulos
├── registro-hallazgos.md                      Historial HAL-001...HAL-029
├── cobertura-auditoria.md                     Trazabilidad de escrituras
├── guia-ejecucion-local.md                    Instalación local
├── diseno-layout.md / casos-uso-layout.md / analisis-previo.md
├── test-e2e-*.py                              Diez scripts de integración
├── Base_Datos_Gestion_Operativa_v06/          29 archivos
│   ├── compose.yaml                          PostgreSQL 17
│   ├── manifiesto.json                       12 entradas SHA-256
│   ├── aplicar-migraciones.py
│   ├── esquema-completo.sql                   Instantánea desactualizada
│   ├── contratos-modelos.ts / contratos-operaciones.ts
│   └── base-datos/migraciones/               12 migraciones numeradas
├── gestion-operativa-api/                     89 archivos
│   └── src/
│       ├── infraestructura/base-datos/
│       ├── compartido/
│       ├── servicios-compartidos/almacenamiento-documentos/
│       └── modulos/
│           ├── autenticacion / auditoria / notificaciones / inicio
│           ├── almacenes / inventarios / finanzas / gastos
│           └── asistencia / control-acceso / expedientes / archivo
└── gestion-operativa-web/                     37 archivos
    └── src/
        ├── app/(autenticacion)/iniciar-sesion/
        ├── app/%28sistema%29/inicio/
        ├── app/%28sistema%29/inventario-deposito/
        ├── app/%28sistema%29/inventario-deposito/editor-plano/
        ├── app/%28sistema%29/ingresos-egresos/
        ├── app/%28sistema%29/gastos-usuarios/
        ├── app/%28sistema%29/asistencia/
        ├── app/%28sistema%29/acceso-deposito/
        ├── app/%28sistema%29/expedientes-sunat/
        ├── app/%28sistema%29/archivo-documental/
        ├── app/%28sistema%29/notificaciones/ / auditoria/ / configuracion/
        ├── compartido/cliente-api.ts
        └── proveedores/
```

**Tecnologías verificadas:** Next.js 15.1.0, React 19, Tailwind, NestJS 10, TypeScript, PostgreSQL 17 y `pg` para SQL parametrizado; JWT no constituye aquí el mecanismo central: se utilizan sesiones con token aleatorio, hash y cookie. API con prefijo `/api/v1`, frontend Next.js en puerto local 3000, backend local 4000 y PostgreSQL publicado en 5433 por la configuración del proyecto. La reescritura API en `next.config.mjs` apunta estáticamente a `127.0.0.1:4000`, lo que debe parametrizarse antes de desplegar en VPS.

## 4. Inventario funcional por módulo

| Dominio/módulo | Qué existe en código | Estado de auditoría |
|---|---|---|
| LAY 01 — identidad y shell | Login local, sesiones, organizaciones, roles, menú, dashboard, notificaciones, auditoría | Implementación real con hallazgos de seguridad |
| LAY 02–06 — planos | Almacenes, niveles, zonas, estanterías, ubicaciones, revisiones, publicación y validación espacial | Implementado; revisar coherencia con el segundo editor CAD |
| LAY 07–08 — inventario | Catálogos, productos, partidas, movimientos, disponibilidad, bloqueos | Implementado; necesita reglas específicas de asignaciones M03 |
| M00 Finanzas | Categorías, cuentas, ingresos, egresos, anulación, resumen, transferencias | Operativo a nivel código; transferencias no atómicas |
| M01 Gastos | Categorías, rendiciones, envío, aprobación/rechazo, contabilización | Flujo implementado; verificar controles de segregación y pruebas |
| M02 Asistencia | Horarios, excepciones, marcación, corrección, resumen | Implementado con riesgos de corrección vacía y zona horaria |
| M03 Depósito e inventario V05 | Tres vistas, CAD, cuadrantes, pisos, capa fantasma, ingreso de mercancías, consulta de ingresos | **Avance mayor, pero incompleto para traslado, salida y vinculación documental** |
| M04 Acceso | Personas, vehículos, autorizaciones, entradas/salidas y visitas | CRUD/operaciones presentes; no se certificó funcionamiento runtime |
| M05 Expedientes aduaneros | Expedientes SUNAT, actuaciones, bloqueos, documentos, plazos | Operaciones presentes |
| M06 Archivo documental | Ingreso/salida documental, estados físicos, historial, adjuntos, PDFs, versiones, préstamos y traslados de archivo | Funcionalidad real; integración física con M03 incompleta |
| Auditoría | Bitácora de cambios y pantalla de consulta/exportación | Disponible; verificar que abarque todos los nuevos flujos |
| Notificaciones | Patrón Outbox, procesador, bandeja, lectura/archivo | Disponible; revisar contexto de acceso de consultas directas |
| M07 / M08 | Pantallas informativas | **No son módulos operativos**, no tratarlos como terminados |

### 4.1 Experiencia visual V05 que se debe conservar

El M03 actual establece tres vistas principales: **(1) Plano y cuadrantes / registro**, **(2) Control de ingresos**, **(3) Diseñador CAD y medidas**. Mantener la navegación entre ellas, zoom, ajuste de encuadre, paneo, selección por arrastre, edición de grupos, tipos de áreas, métricas, reglas de perímetro, pisos, capa fantasma de la planta inferior, mensajes de estado y modales. Las correcciones deben mejorar los flujos **sin sustituir la interfaz por un formulario genérico**.

Hay además otro editor de planos en `inventario-deposito/editor-plano/page.tsx`; evitar que se convierta en una segunda fuente contradictoria de ocupación o geometría. El modelo de dominio debe distinguir **plano de diseño versionado**, **zonas y cuadrantes operativos** y **ocupación física de mercancías**.

## 5. Últimas correcciones ya incorporadas: no volver a solicitarlas como si faltaran

| Corrección | Evidencia actual | Veredicto |
|---|---|---|
| Desfase diagonal de cursor en lienzo CAD | `page.tsx:924–953` distingue `#v4MapCanvas` (con padding) de `#floorCanvas` (sin padding) | **Corregido en código**; falta regresión visual en equipo real |
| Arrastre rectangular hasta borde | `page.tsx:1299–1345` usa índice recortado al intervalo permitido | Presente |
| Teclado CAD: escape / deshacer / rehacer | `page.tsx:1405+` | Presente |
| Informe de geometría para publicación automática | `inventarios.repositorio.ts:816–825,899–909` | Se agregó, **pero asignarlo programáticamente a válido sin validar es una deficiencia nueva/pendiente** |
| Creación/copia de `niveles_planos` al versionar | `inventarios.repositorio.ts:754–805,858–880`; `almacenes.repositorio.ts:397–416` | Presente; requiere pruebas FK y publicación real |
| RLS sobre asignaciones de cuadrantes | Migración 12, líneas 40–58, usa acciones `escribir`/`contabilizar` | Corregido en SQL actual, pero manifiesto inconsistente |
| Vista documental con versiones PDF | `archivo` backend y `visor-pdf-modal.tsx` | Implementada en código |

No asumir que todas las correcciones están validadas por el hecho de que HAL-027, HAL-028 y HAL-029 digan «Resuelto». El criterio de cierre debe incluir evidencia de prueba reproducible.

---

## 6. MATRIZ DE CORRECCIONES DEL WORD — CON TRAZABILIDAD REAL

El adjunto `DOCUMENTO DE INDICACIONES.docx` incluye imágenes y requisitos en cuatro páginas. Sus capturas muestran: modal «Crear nuevo piso» con «Error de validación en la solicitud» (páginas 1 y 3), tabla de control documental M06 (página 2), botón «Guardar plano» siempre visible/habilitado (página 3) y campo «Vincular con Archivo Documental» sin resultados (página 4).

| ID | Indicación del Word | Estado en commit `a0790b9` | Corrección exigida | Prioridad |
|---|---|---|---|---|
| W-01 | Limpiar datos de prueba de M03 y M06 sin errores de claves | No se evidenció procedimiento ejecutado ni inventario de dependencias | Estrategia de limpieza segura, reversible y selectiva | P0, antes de pruebas destructivas |
| W-02 | Detectar eliminación/cambio de zonas y deshabilitar GPS inválido | Detección parcial; admite inferencias por texto/relación indirecta | Consultar ubicación efectiva del inventario y vigencia del área, no usar texto libre como verdad | P0 |
| W-03 | Al volver/recargar, permanecer en último almacén visitado mientras dure la sesión | `cargarAlmacenes()` elige primer almacén si inicia sin estado; no persiste preferencia | Guardar almacén/piso por usuario y organización; restaurar si siguen activos | P1 |
| W-04 | Clic sobre cuadrante ocupado selecciona grupo y muestra registro | `marcarCeldaOperativa()` solo advierte «ya tiene mercancía» | Seleccionar el ingreso existente y abrir ficha/resumen contextual | P1 |
| W-05 | Arreglar creación de pisos (captura de error) | UI transmite `alturaMetros`; DTO `CrearPisoDto` no lo permite y la API descarta/rechaza extras | Alinear DTO, entidad, geometría, reglas de altura y respuesta | **P0** |
| W-06 | «Guardar plano» solo activo ante cambios reales | Botón sin condición `disabled`; `guardarPlanoEnApi` siempre envía PUT | Estado *dirty* comparando snapshot/suma de cambios y gestión de guardado | P1 |
| W-07 | «Ubicar mercancía» desde Control de ingresos centra, acerca y destaca correctamente | Enfoca primer cuadrante y calcula scroll; no encuadra toda la extensión | Zoom a límites de **todas** las celdas, selección contextual y retorno inteligente | P1 |
| W-08 | Buscar en M06 expedientes desde formulario M03, con estado «ubicado/no ubicado» | `expedientesM06` se carga pero no se consume en el buscador; `expedienteSeleccionado` nunca se asigna | Autocompletado real, filtros, paginación, estado de ocupación y vínculo por UUID | **P0** |
| W-09 | Reubicar mercancía gráficamente y confirmar desde el panel | `manejarReubicarTraslado()` muestra éxito sin POST/PUT; no persiste | Flujo transaccional de reubicación con modo de selección de destino | **P0** |
| W-10 | Salida parcial/total libera cuadrantes, actualiza documentación y habilita PDF de salida | El POST de salida omite datos identificadores del movimiento/partida/ubicación y no enlaza documento | Salida trazable y atómica, saldos, liberación, estado M06 y PDF versionado | **P0** |

### 6.1 Fallo exacto en «Crear piso»

- **Frontend:** `gestion-operativa-web/src/app/%28sistema%29/inventario-deposito/page.tsx:1766–1799`. Envía `{ nombre, pisoNumero, retiroMetros, alturaMetros }`.
- **Contrato:** `gestion-operativa-api/src/modulos/almacenes/presentacion/dtos/almacen.dtos.ts:92–129`. `CrearPisoDto` y `ActualizarPisoDto` aceptan `nombre`, `pisoNumero`, `retiroMetros`, `poligono` (y `codigo` para crear), **pero no `alturaMetros`**.
- **Validación global:** `gestion-operativa-api/src/main.ts`, `ValidationPipe({ whitelist:true, forbidNonWhitelisted:true, transform:true })`: el campo extra provoca respuesta de validación (400). Este es un diagnóstico causal concreto compatible con la captura del Word.
- **Segundo defecto:** al editar, el frontend usa `/pisos/${nivelActivo}`, valor de número de piso como `'1'`, `'2'`; el repositorio ejecuta `WHERE ... id = $3` esperando un UUID real.
- **Tercero:** el frontend presenta límite de 8 pisos mientras DTO/migración admiten hasta 10. Centralizar una sola restricción.
- **Cuarto:** la elevación/altura pertenece a `niveles_planos` o a una definición explícita persistida del nivel; no simular guardado de `alturaMetros` si ninguna operación lo persiste.

**Aceptación:** crear 2.º y 3.º piso, editar nombre/retiro/altura, volver a cargar, cambiar de almacén y reiniciar sesión; geometría y metadatos idénticos; `400` solo ante entrada inválida, con mensaje comprensible; ningún piso duplicado. El segundo piso no debe heredar incorrectamente el ID de otro almacén.

### 6.2 Último almacén activo durante la sesión

**Flujo propuesto:** autenticar → recuperar preferencia de almacén activo vinculada a usuario y organización → validar pertenencia, estado del almacén y piso → mostrar última selección → persistir cada cambio exitoso → conservar tras refrescar y navegar por M03/M06. Si el almacén dejó de existir o no está autorizado, seleccionar explícitamente una alternativa válida y avisar. No guardar datos operativos en almacenamiento de navegador como fuente de verdad ni confundir la preferencia con la ubicación física del inventario.

**Criterios:** distinto usuario puede tener almacén recordado distinto; cambiar organización no reutiliza ID de la anterior; ningún UUID inactivo da pantalla vacía; respuesta clara sin almacenes creados.

### 6.3 Seleccionar mercancía ya ubicada al tocar el mapa

**Hoy:** `page.tsx:963–976,1004–1012` rechaza el cuadrante ocupado, resetea `ingresoEnfocadoId` y no selecciona registro.

**Nuevo flujo:** clic/tap sobre celda ocupada → encontrar asignación real vigente → activar grupo/zona → mostrar a la derecha ficha de ingreso (número, cliente, producto, cantidad original, saldo, piso, celdas, fecha, documentos), acciones permitidas «Ver expediente», «Reubicar», «Salida parcial/total». El modo creación solo debe pintar cuadrantes libres. Con varios registros en un grupo, priorizar el propietario exacto de la celda tocada y ofrecer lista de registros del grupo.

### 6.4 Guardar únicamente si el plano cambió

Mantener un **snapshot persistido** por almacén, piso y revisión; derivar `sinCambios / modificado / guardando / guardado / error / conflicto`, no usar el estado genérico «guardado» también para registrar ingreso. Marcar como modificado al crear, mover, redimensionar, renombrar o eliminar zonas y cambiar su función; no marcar por zoom, paneo, pestaña, mera selección o hover. «Guardar plano» deshabilitado sin cambios o durante envío. Tras éxito, actualizar snapshot; tras error, conservar ediciones y habilitar reintento seguro; ante conflicto de versión, avisar y ofrecer reconciliación. Advertir antes de cerrar/cambiar de almacén con cambios pendientes.

### 6.5 «Ubicar mercancía» desde Control de ingresos

Al pulsar el ícono, validar que el movimiento siga en el almacén y tenga celdas activas; cambiar a vista 1 y al piso correcto; calcular caja envolvente de **todas** las celdas; centrarla y adaptar el zoom al viewport sin perder una franja periférica; resaltar temporalmente las celdas; seleccionar el grupo y abrir ficha. Mostrar aviso explícito si el ingreso fue retirado/reubicado, el piso está inactivo o el plano fue reemplazado. No limitar el encuadre a la primera celda.

### 6.6 Buscador M06 en la pantalla de registro M03

**Diagnóstico:** `page.tsx:651–700` obtiene solo los primeros 30 expedientes; `expedientesM06` solo se declara y se carga, sin lista/autocompletado; `setExpedienteSeleccionado` carece de llamadas operativas; `formDoc` no se envía en el `POST /inventario/ingresos-deposito` (`page.tsx:1509–1521`) y, por tanto, la referencia visual no crea vinculación persistente. El botón PDF usa un identificador derivado de adjunto sin comprobar que coincida con el contrato `documentoId` del visor.

**Requisitos:** consultar con filtros reales por número de documento/ingreso, cliente, año y estado; búsqueda paginada (no fijada a 30); seleccionar expediente **por UUID**, no solo por texto; presentar `Sin ubicación`, `Ubicado en almacén/piso`, `Parcialmente retirado`, `Retirado`, `Ubicación inválida` según relaciones actuales; exponer vínculos con documentos PDFs de ingreso y salida. Evitar duplicar expedientes de distinta organización o año con número semejante.

### 6.7 Geolocalización de archivo: qué significa «GPS» aquí

El ícono **no utiliza GPS satelital**: sirve para saltar desde M06 al mapa interno de M03. Solo debe estar activo cuando la API resuelva una relación válida con **movimiento de inventario + almacén activo + piso vigente + cuadrantes asignados + grupo existente**. La función `estaUbicadoEnDeposito()` (`archivo-documental/page.tsx:102–118`) también acepta un `movimientoOperativoId` o texto `ubicacionFisica` como indicador, aunque eso no garantiza una zona usable. El enlace envía `ingreso=numeroDocumento` y `almacenId`, pero el mapa no utiliza inequívocamente el `almacenId` de la URL para seleccionar ese almacén. Definir un endpoint/resolvedor de ubicación vigente y navegar usando IDs estables. Un cambio o eliminación CAD debe producir recalculo de disponibilidad, no un falso positivo.

---

## 7. FLUJO PROPUESTO DE REUBICACIÓN DE MERCANCÍA (M03)

**Objetivo:** cambiar ubicación física sin crear ingresos ni salidas contables ficticias; mantener saldo, rastreo, auditoría y relación documental.

### Fases operativas

1. **Origen:** operario elige un ingreso vigente desde Control de ingresos o haciendo clic en una celda ocupada. El sistema identifica `movimientoId`, `partidaId`, organización, almacén, piso, zona, celdas, cantidad, unidad y saldo disponible.
2. **Activación:** botón «Reubicar» entra en un modo visual identificado (banner contextual, panel lateral, cursor y celdas de destino); el origen queda resaltado. Permitir cancelar sin persistir ningún cambio.
3. **Destino:** seleccionar almacén y piso permitidos, luego celdas de zona apta; validar perímetro, capacidad, tipos de zona, restricciones y ausencia de ocupación conflictiva. No usar únicamente `nivelDestinoTraslado` como ubicación final.
4. **Cantidad:** traslado total o parcial. Si es parcial, definir parte/cantidad y mantener el remanente en su localización de origen. Evitar multiplicar cantidad por número de cuadrantes.
5. **Confirmación:** mostrar origen→destino, diferencia de cantidad, cliente, documento, usuario y motivo obligatorio; confirmar una sola vez con idempotencia estable.
6. **Transacción SQL única:** bloquear filas/versiones implicadas, comprobar saldo y disponibilidad bajo la misma transacción, registrar evento o movimiento de reubicación, liberar/actualizar asignaciones antiguas y crear las nuevas, versionar vínculos físicos, guardar auditoría y emitir evento Outbox. Ante un solo fallo, **rollback de toda la operación**.
7. **Finalización real:** únicamente ante commit confirmado mostrar éxito, salir del modo reubicar, actualizar plano, tabla, disponibilidad y M06. Mostrar opción de «Ver ubicación final».

**Prohibiciones:** toast de éxito sin POST/acción persistente; borrado de historial del origen; mover mercancía a un piso sin UUID; sobrescribir cuadrantes de otro ingreso; registrar nueva recepción para simular traslado.

**Pruebas:** traslado total, parcial, intra-piso, entre pisos y almacenes; ocupación concurrente; red desconectada; doble clic; recarga posterior; fallo intermedio con rollback; preservación de M06; usuario sin permiso.

## 8. FLUJO PROPUESTO DE SALIDA DE MERCANCÍA (M03 + M06)

### Modelo de negocio

Distinguir **salida física** de **estado del expediente documental**. Puede retirarse toda o parte de la carga sin cambiar automáticamente todos los documentos a «traspaso». Los estados documentales `archivado_fisico`, `pendiente` y `traspaso` se mantienen con sus reglas propias y deben correlacionarse con la salida, no reemplazarse indebidamente por un único booleano.

### Fases

1. Seleccionar ingreso/partida real, mostrando saldo inicial, movimientos previos y celdas ocupadas.
2. Solicitar cantidad a retirar (más número de salida/documento, motivo, fecha, usuario, cliente y referencias exigidas). Rechazar cero, negativos, cantidades sobre el saldo y salidas ya efectuadas.
3. Definir si se retiran unidades de un subconjunto de celdas o de una unidad física identificable; si el inventario se mide por bultos/cajas, no asumir distribución uniforme de cantidad entre celdas.
4. Registrar en **una transacción** el movimiento de salida asociado al ingreso/partida/ubicación, aplicar el débito real de stock, actualizar ocupación física solo de espacios efectivamente vaciados, mantener remanente y vincular el documento de salida.
5. Habilitar carga de PDF de salida (en el mismo flujo o como etapa posterior claramente **pendiente de documento**); validar tipo y tamaño, registrar versión inmutable, SHA-256, usuario y fecha; permitir visualizar en M06. Una subida fallida no debe borrar el asiento físico confirmado: usar estado documental pendiente y reintento idempotente.
6. Actualizar el estado físico de la mercancía, relación M03/M06, badges, ficha de entrada y salida e historial con trazabilidad. En salida total deben quedar libres los cuadrantes realmente desocupados; en parcial deben permanecer ocupados los que conservan saldo.
7. Presentar comprobante/resumen y enlazar los archivos asociados sin borrado del PDF anterior.

**Problema actual:** `inventario-deposito/page.tsx:1932–1949` llama `/inventario/movimientos` con `tipo`, `cantidad`, `motivo` y una clave nueva; no envía `partidaMercanciaId`, `ubicacionId`, referencias contables/documentales requeridas en el contrato de movimientos ni define liberación de celdas. **No equivale a un egreso completo**. El modal de traslado (`page.tsx:1951–1962`) directamente no llama backend.

**Pruebas:** salida parcial conservando ubicación, salida total liberándola, documento PDF faltante y posteriormente subido, expediente de M06 con estado correcto, PDF versionado, permisos, concurrencia, doble envío, auditoría y rollback por error SQL.

## 9. MODELO DE VINCULACIÓN ENTRE INVENTARIO, CELDAS Y DOCUMENTACIÓN

Se necesita una entidad/relación explícita que represente el **vínculo operativo vigente** entre expediente(s) M06, número de ingreso/salida, movimiento de inventario y ubicación física. Respetar relaciones históricas y cardinalidades: un ingreso puede contar con múltiples PDFs/versiones; un documento puede referir varias partidas; puede haber salidas parciales sucesivas y un ingreso distribuido en varias celdas. Definir la política exacta según las entidades existentes antes de crear tablas.

**Identificadores:** `organizacion_id`, `almacen_id`, `nivel_edificio_id` (UUID), `movimiento_id` (UUID), `partida_mercancia_id`, `zona_id` / `grupo_cad_id` estable, `expediente_id` (UUID), `documento_id` (UUID), `asignacion_id`. Evitar asociar registros por coincidencia superficial de número `0501/26`, nombre libre de cliente o `motivo` textual. Conservar `numero_documento` como identificador de negocio, nunca como FK técnica única global.

**Ubicación vigente:** resolverse en backend con joins por organización, estado físico, stock residual, celdas existentes y revisión de plano. Cuando una zona desaparezca o el piso cambie, preservar el historial pero bloquear navegación engañosa; además impedir editar zonas ocupadas sin reubicar/liberar la mercancía bajo reglas y autorización explícitas.

**Estados recomendados del vínculo físico:** `sin_asignar`, `ubicado`, `parcial`, `retirado`, `reubicado`, `ubicacion_invalida` (siempre derivados o coherentemente persistidos, no un campo manual desconectado). Los estados de M06 siguen siendo `archivado_fisico`, `pendiente` y `traspaso`, según la semántica documental existente.

## 10. Hallazgos técnicos críticos adicionales

| ID | Gravedad | Evidencia exacta | Riesgo y corrección |
|---|---|---|---|
| TEC-01 | **Bloqueante** | Migración 12 + `manifiesto.json` + `aplicar-migraciones.py` | La huella del SQL cambió sin regenerar/reconciliar migración y manifiesto. Ver §11. |
| TEC-02 | **Crítica** | `inventarios.repositorio.ts:1012–1034`: `ON CONFLICT (...) DO UPDATE SET movimiento_id=EXCLUDED.movimiento_id` | Una celda de otro ingreso puede quedar reasignada silenciosamente, desplazando su relación histórica. **Rechazar con conflicto 409** y operar con locks/idempotencia. |
| TEC-03 | **Crítica** | `inventarios.repositorio.ts:639–652` | Con `pisoNumero` pero sin `nivelEdificioId`, toma el primer piso activo, no el solicitado. Resolver número+almacén a UUID o exigir UUID validado. |
| TEC-04 | Alta | `inventarios.repositorio.ts:665–702` | Toma la primera zona y ubicación del almacén, en vez de la zona de estiba exacta seleccionada. |
| TEC-05 | **Crítica** | `inventarios.repositorio.ts:816–825,899–909` | Se publica con `informe_validacion.resultado='valido'` construido manualmente, sin demostrar ejecución real del validador espacial. |
| TEC-06 | Alta | `inventarios.repositorio.ts:942–959` | Código `PRD-` aleatorio de 4 dígitos: potencial colisión; catálogos creados automáticamente sin validación completa de duplicados. |
| TEC-07 | Alta | `inventarios.repositorio.ts:1065–1135` | Consulta reconstruye cliente de forma fija (`Cliente Registrado`) y número desde `motivo`; no conserva metadatos de negocio de forma normalizada. |
| TEC-08 | Alta | `inventario-deposito/page.tsx:620–639` | Almacén falso `ALM-LURIN-01` se muestra cuando no existen registros. Rompe «cero datos ficticios». Usar estado vacío honesto. |
| TEC-09 | Alta | `inventario-deposito/page.tsx:1510–1538` | Campo M06 no se envía; nombre de usuario de respuesta visual fijo `Administrador Real`. |
| TEC-10 | Alta | `archivo-documental/page.tsx:238` | Consulta catálogo de propietarios en `/deposito/propietarios`, mientras API expone `/inventario/maestros/propietarios`. |
| TEC-11 | Alta | `archivo-documental/page.tsx:102–118,553–568` | GPS activable por ubicación textual o relación insuficiente; resolución por número en vez de UUID; riesgo de almacén incorrecto. |
| TEC-12 | Alta | `gestion-operativa-api/src/modulos/autenticacion/presentacion/autenticacion.controller.ts:52–66`; `gestion-operativa-web/src/compartido/cliente-api.ts:29–39` | Token expuesto en JSON y guardado en `localStorage` a pesar de disponer de cookie HttpOnly. Definir un solo esquema de sesión seguro. |
| TEC-13 | **Crítica** | `gestion-operativa-api/src/modulos/autenticacion/infraestructura/roles.guard.ts:36–46` | Acciones amplias `escribir` y `configurar` satisfacen acciones específicas como `aprobar`. Aplicar matriz de permisos explícita y segregación de funciones. |
| TEC-14 | Alta | `gestion-operativa-api/src/infraestructura/base-datos/database.provider.ts:15–35` | Contiene contraseñas de conexión de respaldo; eliminar secretos versionados/fallback y rotar en instalaciones afectadas. |
| TEC-15 | Alta | `gestion-operativa-api/src/modulos/autenticacion/infraestructura/autenticacion.repositorio.ts:43–53`; `database.provider.ts:40–42` | Consultas de autenticación directas no adoptan el rol exigido por el esquema `NOINHERIT`; verificar privilegios mínimos reales. |
| TEC-16 | Alta | `gestion-operativa-api/src/modulos/finanzas/aplicacion/gestionar-finanzas.caso-uso.ts:109–159` | Transferencia crea egreso e ingreso en dos transacciones independientes; error intermedio deja la operación unilateral. Hacer atómica con locks de saldo. |
| TEC-17 | Media | `gestion-operativa-api/src/modulos/asistencia/infraestructura/asistencia.repositorio.ts:338–373` | Si corrección no suministra nuevas fechas, genera `SET` vacío; validar al menos una modificación. |
| TEC-18 | Alta | `gestion-operativa-api/src/servicios-compartidos/almacenamiento-documentos/almacenamiento-local.service.ts:25–46` | `contenedorId` forma una ruta: normalizar y usar whitelist estricta, comprobar permanencia bajo directorio base y aislamiento por organización. |
| TEC-19 | Media | `gestion-operativa-web/next.config.mjs` | Reescritura a localhost codificada: parametrizar por entorno en VPS. |
| TEC-20 | Media | `gestion-operativa-web/src/app/%28sistema%29/archivo-documental/page.tsx:548–549` | Exportación CSV abre directamente URL 127.0.0.1/variable pública, inconsistente con proxy y sesión; usar ruta segura y descarga autenticada. |
| TEC-21 | Alta | `Base_Datos_Gestion_Operativa_v06/esquema-completo.sql` | Instantánea de 62 tablas no incluye `expedientes_documentales` ni `asignaciones_cuadrantes_inventario` de migraciones 11–12. Evitar rutas de instalación divergentes. |
| TEC-22 | Media | `guia-ejecucion-local.md` encabezado «migraciones 01 a 10» | Documentación técnica no corresponde a 12 migraciones vigentes. |
| TEC-23 | Media | `estado-implementacion.md` declara «ALCANCE COMPLETO IMPLEMENTADO Y VALIDADO» | Estado documental excesivo frente a operaciones todavía simuladas, errores críticos y falta de prueba runtime reciente. |
| TEC-24 | Alta | Diez `test-e2e-*.py` | Credenciales de prueba incluidas en código; retirarlas, usar variables de entorno y regenerar credenciales de entornos afectados. No confundir código de prueba con reporte de ejecución reciente. |

**Precisión:** un archivo «resuelto» en `registro-hallazgos.md` es una declaración de seguimiento; la evidencia de corrección está en el diff, y su *operatividad* solo se acredita con pruebas ejecutadas. Algunas de las señales anteriores son riesgos estáticos y requieren reproducción para confirmar alcance; no se han ejecutado ataques ni acciones operativas.

## 11. Base de datos, migración 12 y limpieza de pruebas — orden correcto

### 11.1 Error de integridad del manifiesto, confirmado con nueva huella

Ruta: `Base_Datos_Gestion_Operativa_v06/base-datos/migraciones/20261018180000_12_deposito_cuadrantes_pisos_v05.sql`.

- SHA-256 guardado en `manifiesto.json`: `0621e307fe3727d26ef7334f21090bd8d7013d5f5221c8c205356392201b44be`.
- SHA-256 recalculado del archivo **actual en GitHub**: `306aa8949a04643bcf506672fca1d571f2f310e60a126eb05d4b02ff046f3f9c`.
- **Coinciden:** **NO**.
- Efecto directo: `aplicar-migraciones.py` exige SHA idéntico y termina con `La huella del archivo no coincide`. Los scripts no pueden considerarse saneados ni reproducibles con ese manifiesto.

**Tratamiento según historial de entornos:**

- Si la 12 **ya fue aplicada** en alguna BD: preservar su contenido y hash original en el historial versionado; trasladar los cambios incrementales a una **migración 13** con hash nuevo, compatible y comprobada en copia. No reescribir una migración histórica aplicada para que «pase».
- Si la 12 **no fue aplicada en ningún entorno**: documentar explícitamente que se rehízo antes de adoptar una versión inmutable y actualizar de forma controlada su hash, verificando toda la cadena. Primero recopilar evidencia de entornos; no adivinar.
- Incluir `migraciones`, `manifiesto`, `diccionario`, `contratos`, `esquema-completo` y guía local en la conciliación de esquema; ejecutar prueba de instalación nueva y de actualización desde 11 y desde 12.

### 11.2 Depuración de los datos de M03/M06 solicitada en el Word

El Word indica que los registros actuales son de prueba y que pueden causar conflictos de claves; **eso no autoriza destruir indiscriminadamente el resto del sistema**. El informe no ha borrado registros de PostgreSQL.

**Secuencia segura obligatoria para el agente de implementación:**

1. Identificar instancia, base, organización, entorno y versión de migraciones. Bloquear cualquier limpieza si no es un entorno de pruebas verificado.
2. Realizar backup íntegro y verificable de PostgreSQL **y archivos PDF**; capturar recuento por tabla, hashes/referencias de adjuntos y dependencias FK de M03/M06.
3. Inventariar `almacenes`, `niveles_edificio`, `versiones_planos`, `niveles_planos`, `zonas`, `ubicaciones`, `elementos_planos`, `productos`, `partidas_mercancia`, `movimientos_inventario`, `asientos_inventario`, `asignaciones_cuadrantes_inventario`, `expedientes_documentales`, sus adjuntos, `documentos`, `versiones_documentos`, bitácoras y eventos pendientes. Determinar propiedad, dependencias y otros módulos que comparten tablas.
4. Proponer lista exacta de IDs de prueba por organización y criterio **verificable**, sin inferir datos de prueba solo por nombres. Ejecutar *dry-run* con FK y recuentos de filas impactadas.
5. Diferenciar operaciones de depuración de registros de prueba de correcciones del esquema; problemas de PK duplicada no se resuelven simplemente eliminando documentos. Investigar índices únicos, `sequences`/UUIDs, claves de negocio, niveles duplicados y restricciones mal definidas.
6. Depurar solamente el conjunto autorizado usando transacciones, orden adecuado de dependencias y puntos de recuperación; cuando exista política de inmutabilidad documental, usar un proceso explícito de reinicialización **del entorno de pruebas**, no adulterar auditoría de producción.
7. Preservar identidades, organizaciones, usuarios reales, permisos, M00/M01/M02/M04/M05, documentos no de prueba, archivos compartidos y trazabilidad que deba conservarse.
8. Tras limpieza, reconstruir y verificar migraciones correctas, integridad FK, ausencia de ubicaciones huérfanas, claves únicas, hashes de archivos, roles y RLS; ejecutar la suite E2E desde datos vacíos.
9. Registrar acta de limpieza: alcance, fecha, operador, backup, IDs afectados y evidencias de restauración. No hacer `TRUNCATE ... CASCADE`, `DROP SCHEMA` ni `docker compose down -v` por atajo.

**Dependencia:** antes de ejecutar la limpieza, resolver el manifiesto SQL y clasificar qué datos son realmente de prueba. La depuración debe venir acompañada de pruebas repetibles en ambiente aislado.

## 12. Pruebas de aceptación obligatorias (matriz ejecutable)

| Código | Escenario | Resultado exigido |
|---|---|---|
| AC-01 | Instalación nueva desde manifest | Todas las migraciones se aplican y se registra mismo hash/versionado |
| AC-02 | Upgrade de 11 a último esquema | Sin pérdida de información ni FK rotas |
| AC-03 | Migración 12 previamente aplicada | No se altera historia, correctiva 13 consistente si corresponde |
| AC-04 | Nuevo usuario sin almacenes | Estado vacío real, sin Lurín ficticio |
| AC-05 | Cambiar y refrescar almacén | Se restaura selección autorizada |
| AC-06 | Cambiar usuario/organización | No se hereda almacén ajeno |
| AC-07 | Crear segundo piso | HTTP correcto, datos persistidos, sin error `alturaMetros` |
| AC-08 | Editar piso 2 | Se utiliza UUID y se mantiene altura/retiro tras recarga |
| AC-09 | Diferentes perímetros/pisos | Celdas permitidas y medidas correctas |
| AC-10 | CAD rectángulo, pincel, pan, zoom | Cursor coincide con celdas a todos los zooms; no salida fuera de perímetro |
| AC-11 | Deshacer/rehacer edición CAD | Historial correcto sin perder datos guardados |
| AC-12 | No se tocó el plano | Guardar desactivado, ninguna escritura innecesaria |
| AC-13 | Modificar zona | Guardar activado, estado sincronizado y versionado |
| AC-14 | Fallo al guardar | Datos locales conservados; reintento sin duplicados |
| AC-15 | Dos editores simultáneos | Conflictos/versiones detectados, no sobrescritura silenciosa |
| AC-16 | Crear ingreso multicelda real | Movimiento/stock/asignaciones/documento coherentes en una transacción |
| AC-17 | Registrar en celda ocupada | Error conflicto, jamás cambia `movimiento_id` anterior |
| AC-18 | Ingreso en piso 2/3 | UUID de nivel real y piso correcto, no primera planta por defecto |
| AC-19 | Ingreso en una zona específica | Ubicación/zoneId exacta, no primera zona por defecto |
| AC-20 | Publicar plano inválido | Rechazo, no informe `resultado=valido` inventado |
| AC-21 | Clic en celda ocupada | Se abre ficha de ingreso real y grupo correcto |
| AC-22 | Control de ingresos: ubicar | Resalta y encuadra **todas** las celdas correctas |
| AC-23 | Buscador M06 con más de 30 resultados | Paginación y búsqueda completas, sin resultados truncados |
| AC-24 | Vincular expediente por UUID | Sobrevive recarga, no cambia por coincidencia de texto |
| AC-25 | Expediente sin localización | Badge sin ubicación y GPS inactivo o aviso; no navegación falsa |
| AC-26 | Zona eliminada/invalidada | GPS recalcula estado; no muestra zona inexistente |
| AC-27 | Documento ubicado en otro almacén | Navegación selecciona el almacén y piso efectivos |
| AC-28 | Reubicación completa | Mantiene cantidad/stock, libera origen y ocupa destino atómicamente |
| AC-29 | Reubicación parcial | Origen conserva saldo, destino recibe solo cantidad autorizada |
| AC-30 | Reubicación con colisión concurrente | Rechazo sin cambios parciales |
| AC-31 | Salida parcial | Saldo disminuye, permanecen ocupadas las celdas con mercancía |
| AC-32 | Salida total | Saldo cero, celdas liberadas, historial visible |
| AC-33 | Salida sin PDF inmediato | Estado documental pendiente y posterior anexión segura |
| AC-34 | PDF de salida | PDF visualizable, hash/versiones/usuario/fecha conservados |
| AC-35 | Doble envío por latencia | Idempotencia impide movimientos duplicados |
| AC-36 | Usuario sin permiso de aprobar/configurar | 403 aunque tenga escritura común |
| AC-37 | Token, sesión y cierre | No exposición innecesaria de sesión a JavaScript; expiración y revocación |
| AC-38 | Transferencia financiera con fallo en 2.ª mitad | Rollback completo; saldos intactos |
| AC-39 | Limpieza selectiva test M03/M06 | FK válidas, demás módulos y documentos reales intactos |
| AC-40 | Auditoría y notificaciones de toda operación | Actor, organización, antes/después, resultado y evento coherentes |

**Evidencia mínima de cierre para cada caso:** resultado automatizado, fecha/hora y commit, captura del comportamiento funcional relevante (especialmente CAD), respuesta API sin datos sensibles, estado SQL *antes/después* cuando aplique y enlace a incidencia/hallazgo. No basta una captura de modal exitoso.

## 13. Priorización por fases de implementación

### P0-A. Preservación e integridad del entorno

Congelar la referencia `a0790b9`; inspeccionar migraciones aplicadas; corregir historia/hash; generar respaldo; definir RLS, índices y coherencia del esquema. **No limpiar BD antes de ello.**

### P0-B. Integridad operativa del depósito

Prohibir sobrescritura de celdas ocupadas; resolver piso/zona/ubicación exactos; corregir contrato de pisos y validación espacial; evitar publicación automática falsa; preservar stock, trazabilidad y versiones CAD.

### P0-C. Unión real M03–M06 y movimientos

Buscador documental paginado por UUID y estado vivo; GPS coherente; reubicación atómica; salida parcial/total vinculada a documento y PDF. Nada de éxito simulado ni referencias que desaparezcan tras refrescar.

### P1. Experiencia de uso del Word

Recordar último almacén; clic en celda ocupada; resaltado/centrado/zoom correcto desde Control de ingresos; `Guardar plano` solo ante cambios; estados vacíos claros y errores accionables. Conservar la estética y movilidad V05.

### P1. Seguridad y calidad transversal

Corregir autorización granular y secretos, manejo de token/sesión, privilegios de BD, transferencia atómica M00; reforzar pruebas de seguridad, concurrencia, carga y regresión visual.

### P2. Documentación, CI y despliegue

Actualizar `estado-implementacion.md`, `HANDOFF.md`, `registro-hallazgos.md`, `matriz-trazabilidad.md`, `cobertura-auditoria.md`, diccionario y guía local. Añadir pruebas M03 V05 a integración continua; configurar despliegue parametrizado en VPS. Solo promover a `main` mediante revisión y pruebas verdes.

## 14. Reglas de trabajo obligatorias para el agente implementador

1. Leer primero `AGENTS.md`, `Documento_Maestro_Gestion_Operativa.md`, la especificación M03 V05, `HANDOFF.md`, matriz de trazabilidad, estados y hallazgos vigentes; respetar la arquitectura actual.
2. Trabajar sobre un branch derivado de la rama M03 actual, **no basarse en los archivos ZIP/RAR**, no reimplantar una copia obsoleta desde `main`.
3. Mantener los nombres nuevos de código en español ASCII, sin `ñ` ni tildes, coherentes con arquitectura existente. Evitar duplicación de lógica.
4. Conservar la interfaz V05: tres pestañas, paneles, CAD, menús, zoom, cuadrantes, pisos, ghost layer, flujos de navegación, colores legibles y estados de operación.
5. Toda acción mutadora debe cumplir contrato: validación frontend + DTO backend + regla de negocio + transacción PostgreSQL + permisos + auditoría + notificación/evento cuando aplique + lectura real de resultado.
6. No usar datos hardcodeados/simulados en producción, falsos toasts, capturas por defecto, usuario «Administrador Real» fijo ni almacenes ficticios de fallback.
7. Mantener validación fuerte de límites y concurrencia; el frontend no sustituye locks, índices únicos ni controles server-side.
8. Guardar referencias M03/M06 mediante UUIDs y organización; preservar número de ingreso/salida como dato de negocio.
9. No borrar documentación histórica ni modificar migraciones ya aplicadas sin estrategia verificable.
10. No ejecutar limpieza destructiva por simple interpretación; seguir respaldo/aislamiento/verificación y distinguir datos reales de prueba.
11. Tras cada corrección, añadir test de regresión del defecto, ejecutar compilación y E2E y **registrar evidencia, no solamente estado «resuelto»**.
12. Si se descubre una contradicción con otros módulos, justificar técnicamente la solución y actualizar documentación y migración pertinente; no ocultarla con fallbacks.

## 15. Entregables esperados después de la implementación

- Código frontend/backend revisado y compatible; ajustes de base de datos versionados.
- Matriz del Word W-01...W-10 con «corregido / prueba / evidencia / commit», y matriz TEC-01...TEC-24 actualizada.
- Diagramas claros de flujo de reubicación, salida, vínculo documental y control de ocupación; estados y reglas de permisos.
- Suite E2E M03 V05/M06 e informe de pruebas de concurrencia, persistencia, integridad y regresión visual.
- Procedimiento de instalación limpia y actualización de esquema, reporte de datos de prueba y respaldo cuando la depuración sea autorizada.
- `HANDOFF.md`, `registro-hallazgos.md`, `estado-implementacion.md`, `matriz-trazabilidad.md`, `cobertura-auditoria.md`, `guia-ejecucion-local.md`, contratos y diccionario coherentes con la implementación final.
- Pull request para revisión hacia `main` **solo tras** cumplir los criterios de aceptación; no presumir que push equivale a merge.

---

## 16. Instrucción lista para enviar al agente de desarrollo

> Analiza íntegramente el repositorio `Aakhtar004/LOSANDES_CONSOLIDADO` a partir de la rama `feature/m03-multi-almacen-cuadrantes-pisos-v05` en el commit `a0790b9183718ff1494964bba2f500c30f6e2dc5` o su sucesor verificable. Usa **exclusivamente GitHub para el código**, ignora ZIP/RAR y conserva la interfaz V05 de M03. Toma como especificación adicional el documento `DOCUMENTO DE INDICACIONES.docx` y como contrato de auditoría el presente Markdown.
>
> Ejecuta por dependencias las correcciones de integridad SQL/RLS y migraciones, inconsistencias de piso/zona/cuadrante, unión efectiva M03–M06, UX del Word, reubicación y salida físico-contable con PDFs, sin falsos éxitos ni datos simulados. No asumas resueltos defectos por su anotación documental. Inspecciona primero las migraciones ya aplicadas; conserva historia y crea correctivas si procede. Antes de limpiar datos de M03/M06, exige respaldo verificable y selecciona únicamente registros de pruebas autorizados sin afectar otros módulos. Mantén trazabilidad de cada CRUD, roles, auditoría, notificaciones e idempotencia. Corrige regresiones transversales de seguridad/finanzas detectadas. Verifica frontend, backend, esquema, pruebas E2E, concurrencia y UX; actualiza todos los documentos maestros y de continuidad con evidencia; entrega un resumen por hallazgo y sus pruebas. No declares «completado» un flujo que no pueda demostrarse.

## 17. Referencias verificables (GitHub del commit, sin ZIP)

- Árbol íntegro: https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO/tree/a0790b9183718ff1494964bba2f500c30f6e2dc5
- Comparación `main...feature`: https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO/compare/main...feature/m03-multi-almacen-cuadrantes-pisos-v05
- Reglas: https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO/blob/a0790b9183718ff1494964bba2f500c30f6e2dc5/AGENTS.md
- Documento maestro: https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO/blob/a0790b9183718ff1494964bba2f500c30f6e2dc5/Documento_Maestro_Gestion_Operativa.md
- Especificación M03 V05: https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO/blob/a0790b9183718ff1494964bba2f500c30f6e2dc5/ESPECIFICACION_MAESTRA_UNIFICADA_M03_V05_PARIDAD_VISUAL_Y_OPERATIVA.md
- Frontend M03: https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO/blob/a0790b9183718ff1494964bba2f500c30f6e2dc5/gestion-operativa-web/src/app/%28sistema%29/inventario-deposito/page.tsx
- Backend inventario: https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO/blob/a0790b9183718ff1494964bba2f500c30f6e2dc5/gestion-operativa-api/src/modulos/inventarios/infraestructura/inventarios.repositorio.ts
- Backend almacenes/pisos: https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO/blob/a0790b9183718ff1494964bba2f500c30f6e2dc5/gestion-operativa-api/src/modulos/almacenes/infraestructura/almacenes.repositorio.ts
- Frontend M06: https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO/blob/a0790b9183718ff1494964bba2f500c30f6e2dc5/gestion-operativa-web/src/app/%28sistema%29/archivo-documental/page.tsx
- Backend M06: https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO/blob/a0790b9183718ff1494964bba2f500c30f6e2dc5/gestion-operativa-api/src/modulos/archivo/infraestructura/archivo.repositorio.ts
- Migración 12: https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO/blob/a0790b9183718ff1494964bba2f500c30f6e2dc5/Base_Datos_Gestion_Operativa_v06/base-datos/migraciones/20261018180000_12_deposito_cuadrantes_pisos_v05.sql
- Manifiesto: https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO/blob/a0790b9183718ff1494964bba2f500c30f6e2dc5/Base_Datos_Gestion_Operativa_v06/manifiesto.json
- Hallazgos registrados: https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO/blob/a0790b9183718ff1494964bba2f500c30f6e2dc5/registro-hallazgos.md

**Fin del informe.** Todo estado de «pendiente» corresponde al contenido de código del commit auditado, no a suposiciones sobre un despliegue que no se ejecutó aquí. No se modificó GitHub ni se realizó limpieza de BD.
