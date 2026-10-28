# LOS ANDES DE AMÉRICA — AUDITORÍA Y PLAN MAESTRO DE CORRECCIONES M03–M06

**Fecha de análisis:** 26 de octubre de 2026  
**Repositorio revisado:** `https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO`  
**Rama de trabajo efectivamente revisada:** `feature/m03-multi-almacen-cuadrantes-pisos-v05`  
**SHA auditado:** `7ac03047c85dbac900d86bbddbadd690debca3f6` (25/10/2026 UTC)  
**`main`:** `615663861e9c3dafbe12b482a4fbfef699e5fbcc` (16/10/2026 UTC)  
**Solicitud base:** `CORRECCIONES.docx`, siete páginas, incluidas sus capturas.  
**Naturaleza de este archivo:** diagnóstico de código y propuesta de intervención; **no constituye prueba de ejecución ni autorización para borrar datos**.

> **Fuente de verdad:** el commit de GitHub indicado. No se utilizaron ZIP, RAR ni extracciones históricas para concluir el estado del código. Los defectos visuales relatados en el Word se atribuyen al entorno fotografiado; su reproducción en la versión auditada requiere Playwright. No se ejecutaron pruebas sobre la base de datos del usuario ni se alteró ningún archivo remoto.

## 0. Cómo usar este documento

1. Entregarlo completo al agente que trabaja en el proyecto. Antes de programar, debe contrastar `HEAD`, rama activa y posibles commits posteriores al SHA auditado.
2. Tratar los apartados **CONFIRMADO** como observaciones demostradas por el código; **REPORTADO** como fallos documentados por el usuario; **HIPÓTESIS** como causas a demostrar. No mezclar esos niveles.
3. Proceder por fases y dependencias. No declarar solucionado nada sin pruebas reales de **Playwright** y evidencia en API/BD.
4. **No** ejecutar limpieza, normalización de datos históricos, alteración de versiones publicadas, reseteos o migraciones potencialmente destructivas sin respaldo verificado, previsualización del impacto y autorización expresa del usuario.
5. No sustituir el proceso existente por una maqueta; conservar arquitectura, controles, roles, auditoría, transacciones y diseño V05 salvo ajustes solicitados.

---

## 1. Alcance y matriz exhaustiva del Word

| ID | Página | Petición original (interpretada fielmente) | Situación frente al código | Prioridad |
|---|---:|---|---|---|
| COR-01 | 1–2 | «Liberar cuadrantes» de cualquier tipo de grupo CAD, de manera operativa y completa | Confirmado: hoy elimina el **grupo completo**, no permite elegir celdas y bloquea cualquier grupo con stock | P1 |
| COR-02 | 1 | Salida de mercancía: mostrar ocupación, seleccionar **qué celdas** liberar o **Liberar todo**; total bloquea cantidad y la fija en saldo | Confirmado: modal solo pide cantidad/motivo; servidor ya admite celdas opcionales sin las reglas requeridas | **P0** |
| COR-03 | 1 | Editar/reubicar mercancía mediante el mapa; libertad de cantidad de celdas de destino; no elegir ocupadas; otros pisos | Parcial: sí existe modo sobre mapa y redistribución libre; faltan consistencia de contexto y opciones de flujo completo | P1 |
| COR-04 | 3 | Editar una zona **redibujando los cuadrantes** en el propio CAD | Confirmado: «Editar propiedades» solo cambia nombre/tipo/notas, no geometría | P1 |
| COR-05 | 3 | Zoom/pan operativo: no permite recorrer todo el plano, especialmente hacia otros extremos | Reportado por captura; código usa scroll nativo centrado, sin pan explícito operativo; causa de limitación direccional por reproducir | P1 |
| COR-06 | 4 | Crear espacio/salida física en borde del almacén; señalización verde minimalista | Parcial: existe tipo `rampa` verde, pero **no** hay edición específica de abertura/puerta en el borde | P2 |
| COR-07 | 4 y 6 | M06 demasiado ancho/largo; ver contenido sin scroll horizontal excesivo | Reportado; tabla de muchas columnas y modales extensos en código | P2 |
| COR-08 | 4 | Salidas deben originarse en M03 y reflejarse en el expediente inicial de M06 | Parcial/inconsistente: backend cambia el **estado documental** a `traspaso` al agotarse saldo; no modela historial completo como espera el Word | **P0** |
| COR-09 | 4 | Quitar del registro M06 número de parte, total de partes y visualización `01/01` | Confirmado: ambos campos y columnas existen; suprimir **de la UX**, preservar compatibilidad de datos | P2 |
| COR-10 | 4 | «COMENTARL»: campo de ubicación física del documento (archivador/estante/carpeta) | Ambiguo en Word: aparece la captura y la palabra «COMENTARL», no instruye inequívocamente eliminarlo; requiere decisión de UX | P2 |
| COR-11 | 4–5 | «Almacén relacionado» inicialmente vacío; asignarlo exclusivamente cuando M03 ubica mercancía; soportar distribución en varios almacenes | Confirmado: M06 preselecciona el primer almacén y deja editarlo manualmente; esquema actual es singular | **P0/P1** |
| COR-12 | 5 | Expediente activo sin ubicación → «Sin ubicación en depósito» debe abrir M03 con expediente preseleccionado para asignar celdas | Confirmado: si no hay almacén ni ocupación, la función detiene navegación; además no existe flujo de preselección documental desacoplado del GPS | **P0/P1** |
| COR-13 | 6 | «Eliminar» documento no debe borrarlo: archivarlo, preservando trazabilidad y validaciones | Ya existe **soft-delete** técnico; **no equivale** a archivo histórico de negocio ni a `archivado_fisico` | P1 |
| COR-14 | 6–7 | GPS desde M06 resalta mercancía **sin zona de estiba**; desde M03 sí carga la zona | Reportado y visualizado; deben comprobarse cargas asíncronas, versión de plano y claves de piso antes de tocar BD | P1 |

**Aclaraciones indispensables:** 

- **Liberar cuadrantes CAD** (retirar/cambiar asignación funcional a celdas de un grupo) es distinto de **liberar cuadrantes del inventario** (retirar físicamente mercancía por una salida). Son operaciones diferentes y nunca deben confundirse ni sustituirse.
- **Bultos**, **unidades de mercancía** y **cuadrantes** tienen magnitudes distintas. Una salida de cinco bultos no implica liberar cinco cuadrantes. Es necesaria una regla trazable de asignación física.
- **Documento archivado**, **expediente anulado/retirado**, **mercancía despachada** y **tipo de movimiento** son conceptos de negocio distintos. No reutilizar un único `estado` para representarlos todos.
- «Mostrar el plano entero ajustado» no debe suprimir la posibilidad de pan/zoom posterior ni cambiar coordenadas reales.

---

## 2. Inventario técnico relevante

### 2.1 Frontend

- `gestion-operativa-web/src/app/(sistema)/inventario-deposito/page.tsx` — **6.837 líneas** en el commit auditado. Incluye tres vistas, selección operativa, CAD, grupos, historial, zoom, GPS, expedientes, formularios de ingreso/salida/reubicación, modales y CSS embebido.
- `gestion-operativa-web/src/app/(sistema)/archivo-documental/page.tsx` — **2.121 líneas**. Catálogos, tabla/filtros, expedientes, PDF, detalle, GPS y borrado lógico.
- `gestion-operativa-web/src/app/(sistema)/inventario-deposito/editor-plano/page.tsx` — revisar como ruta adicional/alternativa antes de cambiar geometría o navegación.
- `gestion-operativa-web/src/app/(sistema)/layout.tsx`, `src/app/globals.css` y `src/compartido/componentes/visor-pdf-modal.tsx` — afectarían responsividad, contenedores, menú y documentos.

### 2.2 Backend

- `gestion-operativa-api/src/modulos/inventarios/infraestructura/inventarios.repositorio.ts` — **1.663 líneas**; ingresos, asignaciones, reubicación, salidas y validación de estiba.
- `.../inventarios/presentacion/dtos/inventario.dtos.ts` y `.../inventarios/presentacion/inventarios.controller.ts` — contratos y endpoints.
- `.../almacenes/infraestructura/almacenes.repositorio.ts` — versiones CAD `datos_malla`, protección de mercancía ocupada y sincronización de zonas.
- `.../almacenes/infraestructura/plano.repositorio.ts`, `.../almacenes/dominio/validador-espacial.service.ts`, DTO/controladores — geometría/perímetro y restricciones del plano.
- `.../archivo/infraestructura/archivo.repositorio.ts` — expediente, estados, vinculación, PDF, soft-delete/restauración.
- `.../archivo/presentacion/dtos/archivo.dtos.ts` y `.../archivo/presentacion/archivo.controller.ts` — contratos y permisos.

### 2.3 Datos y pruebas

- `Base_Datos_Gestion_Operativa_v06/base-datos/migraciones/20261021180000_13_correcciones_deposito_pisos_m06.sql`: incorpora estados `activo`, `reubicado`, `liberado`, enlace documental, restricciones de ocupación y políticas RLS. **No modificar retroactivamente sin determinar si ya se aplicó.**
- `Base_Datos_Gestion_Operativa_v06/manifiesto.json`: registra **13 migraciones** en esta rama. Verificar huellas, orden y `migrate/status` antes de proponer la siguiente.
- Suites existentes: `test-e2e-deposito-documental.py`, `test-e2e-m03-flujo-integral.py`, `test-e2e-m06.py`, `test-e2e-playwright-flujo-humano.py`, `tests_playwright_estiba_reglas.py`, `tests_playwright_localizacion.py`, `tests_playwright_persistencia_gps.py`, `tests_playwright_autoajuste_bidimensional.py`.

**Nota de cobertura:** se examinaron los archivos relevantes y el árbol completo de GitHub. Esta auditoría **no** afirma ejecución dinámica de todos los módulos, rutas y dispositivos; propone cómo obtener esa evidencia. La rama `main` aún no integra todos los cambios del branch M03 V05: evitar probar por accidente `main` y declarar incorrectamente una regresión.

---

## 3. COR-01 — Liberación de cuadrantes de grupos CAD

**Documento:** páginas 1–2 (capturas de herramienta «Liberar cuadrantes»).  
**Código verificado:** `inventario-deposito/page.tsx` aprox. **2584–2622**, botón aprox. **4465–4473**.

### Diagnóstico / causa de diseño — CONFIRMADO

La función `liberarCuadrantesGrupoActivo()` obtiene el grupo completo, comprueba si **cualquiera** de sus celdas contiene mercancía y, si no, lo filtra de `gruposPorPiso` eliminándolo enteramente. No permite escoger un subconjunto de celdas. Muestra «Cuadrantes liberados exitosamente» antes de confirmar la escritura HTTP; un fallo posterior deja la interfaz optimista y el servidor desincronizados. No diferencia retirar del grupo, cambiar de función y borrar la zona.

### Solución propuesta

1. Sustituir el botón único ambiguo por **«Editar celdas del área»**, **«Liberar celdas de la zona»** y **«Eliminar zona»** (solo cuando corresponda). Mostrar la misma experiencia de mapa CAD, no un modal limitado a confirmar sí/no.
2. Al iniciar edición cargar el conjunto actual de celdas del grupo. Permitir añadir y quitar sobre la cuadrícula; mostrar comparativo **actual / quedarán / se retiran / se agregan** y área en m².
3. «Liberar celdas» significa dejarlas **sin función** o reasignarlas a otra función válida. Debe mantenerse la zona con celdas restantes; eliminar solo si queda vacía y es seguro hacerlo, con confirmación diferenciada.
4. Impedir retirar de estiba, convertir a otra función o eliminar **celdas con ocupaciones activas**. No basta con validación visual: servidor valida `almacen`, piso, celdas, revisión de plano y asignaciones activas **en transacción**.
5. Validar límites del perímetro, unicidad de pertenencia, superposiciones con otros grupos, consistencia de capas y compatibilidad funcional del área.
6. Guardar desde el editor mediante operación atómica: mientras se confirma, bloquear doble clic; al éxito refrescar/sincronizar; al error conservar cambios como **no guardados** y permitir reintentar/revertir sin mostrar éxito falso.
7. Registrar auditoría de `antes/después`: grupo, tipo, celdas agregadas/retiradas, usuario, fecha y motivo. Preservar versiones anteriores del plano.

**Criterio de aceptación:** retirar dos celdas libres de un grupo de diez conserva las ocho restantes y es persistente tras F5; intentar retirar una celda ocupada rechaza toda la edición y no modifica DB ni CAD.

---

## 4. COR-02 — Salidas: selección de cuadrantes y «Liberar todo»

**Documento:** página 1.  
**Código verificado:** modal `inventario-deposito/page.tsx` aprox. **5014–5060** y `manejarRegistrarSalida` **2628–2662**. Backend `registrarSalidaDeposito` **1412–1535**; DTO `RegistrarSalidaDepositoDto` aprox. **488–516**.

### Diagnóstico — CONFIRMADO

- La interfaz permite escribir solo `cantidadSalida` y `motivo`; **no** posee selección de `cuadrantesLiberar` ni opción explícita «Liberar todo». Aunque el DTO ya permite `cuadrantesLiberar?`, el frontend no lo envía.
- El servidor libera automáticamente **todas** las celdas solo si el saldo llega a cero. En salidas parciales, solo libera las celdas incluidas en `dto.cuadrantesLiberar` si existen; de otro modo el saldo baja sin modificar ocupación.
- En el `for` de salida parcial se incrementa `cuadrantesLiberados++` sin comprobar `rowCount`, por lo que una celda no encontrada o no activa puede reportarse como liberada.
- El código actual actualiza el estado del expediente al terminar (ver COR-08), pero no implementa plenamente la relación entre cantidad, posiciones y documentos de salida.

### Flujo requerido en M03

1. Desde Control de Ingresos o ficha de ubicación, pulsar **«Registrar salida»**. Abrir el plano del **almacén/piso donde están las asignaciones activas**, centrar e iluminar solamente sus celdas actuales. Mantener visible el resumen de saldo, cliente, producto, entrada y expediente M06.
2. Ofrecer opción clara **«Salida parcial»** / **«Salida total — Liberar todo»**.
3. **Salida parcial:** introducir cantidad válida `0 < cantidad < saldo`; seleccionar en el mapa **solo celdas activas de ese movimiento** que se liberarán, confirmar distribución restante. No permitir escoger celdas de otros ingresos. Si la mercancía se retira de bultos dentro de una misma celda, registrar ese hecho en el modelo y no exigir falsamente una relación 1 bulto = 1 celda; la política debe estar definida.
4. **Salida total:** preseleccionar todas las celdas activas, fijar la cantidad en **saldo completo** y deshabilitar su edición. Mostrar conteo de celdas a liberar y confirmación con resumen.
5. Mostrar antes de confirmar: cantidad de salida, saldo anterior/nuevo, celdas liberadas/permanecen, piso/almacén, documento de salida y eventual PDF.
6. Al confirmar, enviar **identidad de asignaciones** (preferentemente `asignacionId` y versión; alternativamente fila/columna más `almacenId/nivelId` validados), `cantidadSalida`, `liberarTodo`, clave de idempotencia y vínculo documental. Validar todos los valores dentro de una **única transacción**.
7. Asegurar invariante `saldo >= 0`, consistencia de ocupaciones, límites y pertenencia a movimiento, bloqueo de origen, concurrencia, duplicados y reintentos. Una solicitud parcial con celdas inválidas se rechaza **por completo** y revierte la cantidad.
8. Tras éxito, refrescar mapa base naranja, ficha, Control de Ingresos, M06 y auditoría. Conservar historial de asignaciones liberadas (no borrarlas físicamente).

### Corrección backend necesaria

- Reemplazar `cuadrantesLiberados++` por la suma de `rowCount` y **exigir coincidencia con la selección solicitada**.
- Bloquear/serializar salidas concurrentes por movimiento/partida. Calcular saldo dentro de la transacción bajo mecanismo de control apropiado; no confiar en el número mostrado en el formulario.
- Exigir que cada celda seleccionada esté activa y asociada al origen, nivel, almacén y organización; impedir duplicados y liberación cruzada.
- Elegir y documentar el modelo de asignación **cantidad ↔ ubicación**: distribución explícita por ubicación si se requieren salidas parciales precisas, o capacidad/ocupación independiente de unidades con operaciones de consolidación justificadas. No inferir cantidad por número de celdas.
- Vincular un evento/registro de salida con el expediente original y con sus documentos, sin cambiar automáticamente el `tipoMovimiento` del expediente de ingreso.

**Pruebas:** salida parcial con 2/12 celdas válidas; total con 12/12; intento de liberar una celda ajena; salida duplicada; salida concurrente; rollback al fallar vínculo documental; F5 y navegación M06.

---

## 5. COR-03 — Reubicación y edición de mercancía sobre el plano

**Documento:** página 1.  
**Código:** `inventario-deposito/page.tsx` **2664–2766**, selección operativa **1520–1597**, backend `reubicarMercanciaDeposito()` **1242–1407**.

### Qué ya existe — CONFIRMADO

Se activa un modo reubicación, se dirige a Plano y Cuadrantes, permite elegir piso y celdas de destino. El frontend **no impone igualdad** entre número de celdas origen y destino; muestra un aviso de redistribución. El backend valida conflicto con otras mercancías y zona de estiba; registra asignaciones nuevas y marca origen como `reubicado`.

### Qué falta / riesgos

- La selección sigue restringida a **una misma zona de estiba** en el frontend: no permite distribuir en varias zonas simultáneamente. Esta restricción debe preservarse o ampliarse mediante un modelo claro, según el proceso deseado, no eliminarse arbitrariamente.
- El interfaz de reubicación actual no ofrece selección explícita de **almacén de destino**; usa `almacenActivoId`. Permite cambio de piso del almacén activo. La petición del Word de «todo el mapa o pisos» no prueba soporte multi-almacén real.
- Cuando se solicita un piso que no existe, el backend puede caer en el **primer nivel activo** (líneas **1306–1315**): debe rechazar piso inválido, nunca trasladar silenciosamente a otro.
- `reubicarMercanciaDeposito()` marca todas las celdas activas origen como `reubicado`, incluso si llegara `cantidadReubicar`; el DTO define cantidad opcional, pero no se observa implementación de partición proporcional. Una reubicación parcial de bultos exige modelarla antes de habilitarla.
- El caso mismo almacén/mismo piso con celdas fuente ya ocupadas por el mismo movimiento requiere política definida: ¿se pueden conservar algunas celdas sin reinsertarlas? No debe producir violaciones únicas ni perder ubicación.

### Propuesta

1. Iniciar desde movimiento/documento real: mostrar origen en color identificable, almacén, piso, celdas y saldo; ofrecer destino de almacén/piso si el permiso lo permite.
2. Mostrar mapa completo y permitir seleccionar libremente cualquier **celda de estiba disponible** dentro del ámbito autorizado; rechazar ocupadas por otros, fuera de estiba/borde y bloqueadas. Para dispersar a varias zonas, proponer **asignaciones de destino por subgrupo** en vez de eludir la regla de pertenencia.
3. Distinguir **traslado total** (todas las unidades del movimiento, cantidad fija) de **traslado parcial** (desdoblar stock/ubicaciones y asientos, con cantidades explícitas). No reutilizar campo `cantidadReubicar` si servidor no lo honra.
4. Permitir cantidades de celdas destino distintas a origen, sujeto a capacidad real, reglas de estiba y autorización; nunca imponer equivalencia bultos↔celdas.
5. Vista previa antes/después + confirmación y motivo; transacción atómica que gestione liberación origen, asignación destino, stock y actualización documental; historial reconstruible por ubicación.
6. Rechazar piso inexistente; comprobar privilegios por almacén y organización, idempotencia y concurrencia.

**Aceptación:** 12→8 celdas libres en mismo piso y 12→15 en otro piso sin mezcla; destino ocupado falla sin marcar origen reubicado; cambio de almacén solo si está implementado; no se asigna por defecto un piso incorrecto.

---

## 6. COR-04 — Edición geométrica de zonas existentes

**Documento:** página 3 y captura del modal «Editar área operativa».  
**Código:** `abrirModalEditarGrupoCad` **2514–2522**; `guardarGrupoCad` **2524–2582**; selección CAD **1819–1940**.

### Diagnóstico — CONFIRMADO

En modo edición, el grupo se reescribe únicamente con `{ name, type, notes }`. El campo `cells` **no cambia**. Por eso la ventana actual dice «Editar propiedades», pero no permite ampliar, recortar o redistribuir la geometría que ocupará la zona.

### Propuesta de experiencia

- Al seleccionar grupo: acciones **«Editar cuadrantes»** y **«Editar propiedades»**, no confundirlas. «Editar cuadrantes» lleva al mismo lienzo CAD y carga la geometría existente como selección editable, mostrando colores para celdas conservadas, agregadas y retiradas.
- Admitir rectángulo, pincel y eliminación de celdas durante edición. Soportar pan/zoom sin desalineación del cursor y Ctrl+Z/Rehacer.
- Inspector contextual: nombre, función, ubicación, superficie anterior/nueva, stock ocupando celdas afectadas, botón «Guardar cambios» solo si cambió algo.
- Protección de celdas ocupadas: no recortar/quitar función de estiba con stock activo; permitir expandir por espacio libre validado. Rechazar superposición con otro grupo y edición no autorizada de planos publicados.
- En backend, validar **delta de geometría** en vez de confiar solo en la malla enviada; aplicar concurrencia por revisión/ETag del plano. No reescribir todo el histórico de versiones.
- Ante error de guardado, no conservar UI en estado «guardado» ni descartar selección silenciosamente.

**Criterios:** zona 40→45 celdas válida; zona 40→35 cuando 3 retiradas contienen stock = rechazo atómico; reabrir editor tras F5 reproduce exactamente la zona persistida.

---

## 7. COR-05 — Pan y zoom en Plano y Cuadrantes

**Documento:** página 3, captura donde solo se puede explorar parcialmente el depósito.

### Evidencia de código

- `page.tsx` **5521–5535**: `.v4-scroll { overflow:auto; height:min(65vh,660px); padding:24px; display:flex; justify-content:center; ... }`.
- `page.tsx` **3108–3124**: el canvas está dentro de un elemento centrado (`m-auto`) y recibe punteros de selección.
- `page.tsx` **1600–1629**: el puntero sobre el canvas operativo se interpreta como selección/pintado; **no hay un modo Pan explícito** para esa vista. El CAD sí maneja pan con `scrollLeft/scrollTop` (**1929–1932**).
- `page.tsx` **1183–1326**: autoajuste bidimensional, `ResizeObserver`, zoom automático/manual, recalculados por contexto. `zoomOp` inicialmente 0.65, sin equivalente a navegación manual de toda el área visible.

### Diagnóstico

**Reportado:** movimiento predominantemente hacia la derecha. **Hipótesis prioritaria:** la combinación de `justify-content:center`, `m-auto`, desbordamiento y el origen de scroll puede hacer inaccesible parte del contenido ampliado hacia la izquierda o arriba; además, el canvas operativo no ofrece herramienta pan y el gesto de arrastrar selecciona celdas. Hay que demostrarlo con Playwright, no afirmar causa única sin reproducir.

### Propuesta

1. Separar `modoVista = ajustar | mano | seleccionar` de `zoom = automático | manual`; al activar «Mover vista», el drag desplaza el viewport y **nunca** selecciona cuadrantes.
2. Definir coordenadas inequívocas de viewport y contenido; evitar centrar el elemento desbordado mediante estilos que generen región de scroll inaccesible. Centrado visual solo cuando el contenido **cabe**; cuando excede usar contenedor/transform o spacer con scroll bilateral real.
3. Ofrecer pan en todas direcciones, con mouse/trackpad/táctil y soporte de teclado; botón «Centrar/Ajustar» para recuperar vista completa.
4. Acercar con ancla bajo cursor cuando proceda; preservar selección y precisión de conversión de coordenadas al cambiar escala, incluso en pantallas táctiles.
5. Zoom/pan debe ser una preferencia temporal por vista. No reinicializarse por cambios secundarios de estado, GPS o carga de datos; al cambiar almacén/piso se aplica política explícita de autoajuste.
6. Confirmar contorno accesible en esquinas superior izquierda, superior derecha, inferior izquierda e inferior derecha a zoom 65, 100 y 150%; que toda celda sea alcanzable sin sobrepasar el contorno ni cortar overlays.

**No modificar** coordenadas físicas, migraciones ni dimensiones reales por este ajuste visual.

---

## 8. COR-06 — Espacio físico de salida y edición de bordes

**Documento:** página 4.  
**Situación:** `TYPES` incluye `rampa` (verde), `recepcion` (dorado), `pasillo`, etc. (`page.tsx` aprox. **105–158**). La edición libre de vértices del contorno no está integrada como operación de puerta/salida desde la vista CAD principal.

### Propuesta

1. Diferenciar **salida física/puerta** de **salida de mercancía**. La primera pertenece a la geometría/seguridad del almacén; la segunda es un movimiento de inventario.
2. Añadir herramienta **«Puerta / salida»** al editor de perímetro, con representación verde minimalista, dirección opcional, ancho/alto físico y vinculación a celda/segmento de borde. No basta con colorear cualquier celda de verde: debe ser una **abertura conectada al borde** y accesible desde pasillo/rampa.
3. Preservar contorno completo para medidas/cálculos; representarlo como perímetro con segmentos o aperturas parametrizadas, en lugar de restar arbitrariamente celdas o romper el polígono físico.
4. Validar que la abertura esté sobre segmento del borde, no se superponga con otra, tenga anchura válida, no contradiga ocupaciones ni provoque áreas inaccesibles. No permitir estibar mercancía en la salida.
5. Mantener el tipo `rampa` existente si responde al mismo propósito, o añadir `salida` únicamente si existe diferencia funcional justificada. Actualizar `TYPES`, DTO, dominio, persistencia y leyenda conjuntamente.
6. Mostrar indicadores discretos: pequeño símbolo de puerta/escape, verde coherente en claro/oscuro y tooltip. **No** implicar cumplimiento de normas de evacuación sin evaluación normativa independiente.

**Aceptación:** crear, editar, mover y eliminar salida física autorizada, conservarla tras F5 y visualizarla igual en CAD/operativo; rechazar salida fuera del perímetro y ubicación con estiba activa.

---

## 9. COR-07 y COR-14 — M06 ergonómico y navegación GPS coherente

### 9.1 Tabla documental más compacta (páginas 4 y 6)

**Código:** `archivo-documental/page.tsx` aprox. **918–1125**: columnas tipo, documento, cliente, procedencia/lugar, fecha, parte, estado, ubicación/motivo, PDF y acciones. Distintos datos se extienden en columnas y el detalle usa un modal grande.

**Propuesta:**

- Reorganizar con 5–6 columnas prioritarias: **Documento / Cliente / Estado documental / Ubicación operativa / Fecha / Acciones**; datos secundarios en fila expandible o panel lateral.
- Ocultar columna «Parte» por defecto de acuerdo al Word (mantener trazabilidad histórica). Reducir etiquetas repetidas y usar truncamiento legible con tooltip; no ocultar datos imprescindibles sin acceso.
- Convertir filtros secundarios en panel plegable, búsqueda visible y encabezado fijo. Tabla adaptativa al ancho; en móvil, tarjetas legibles, no una tabla de 10 columnas desplazable.
- Vista de detalle en panel lateral con pestañas «General», «Ubicación», «Documentos PDF», «Historial»; conservación de filtros y fila activa.

### 9.2 GPS M06 muestra celdas sin zona (páginas 6–7)

**Código:** M06 `redirigirADeposito` **550–582** envía `almacenId`, `piso`, `ingreso`, `movimientoId`, `expedienteId`; M03 procesa URL **1086–1142** y en `cargarDatosAlmacenActivo` solicita en paralelo CAD/ingresos/pisos **~950–1059**. M03 resuelve `gruposNivelActual` según UUID/número de piso **629–646** y GPS por coordenadas **687–736**.

**Hallazgo:** el GPS se puede representar con datos de ingreso correctos aunque el grupo CAD para esa revisión/piso no se haya cargado. **No está demostrada la causa exacta del incidente con el código estático.** Existen rutas de carga asíncronas y claves de piso distintas que deben compararse antes de cualquier ajuste.

**Propuesta:**

1. Definir un único *resolver* de contexto `{organizacionId, almacenId, nivelEdificioId, pisoNumero, versionPlanoId, movimientoId}` para navegación desde M03/M06.
2. Esperar datos confirmados de **almacén → piso → versión CAD → grupos → ingresos** antes de mostrar resultado de localización; estado de carga explícito, no un GPS «flotante» sin zona cargada.
3. Resolver grupos por identificador canónico de piso; si existen claves históricas UUID/número, normalizarlas al cargar sin inventar áreas.
4. Mostrar la ocupación base siempre y el GPS como capa temporal. Si no hay una zona CAD válida, avisar **«Se encontró movimiento, pero no se pudo verificar su zona de estiba»**; no dibujar una zona ficticia para maquillar el error.
5. Probar el mismo movimiento entrando desde Control de Ingresos y desde M06, después de F5, con cache limpia, refresco y diferentes sesiones. Verificar que coincidan **zonas y celdas**.

---

## 10. COR-08 — Modelo correcto de expediente M06 e historial de salidas M03

**Documento:** página 4.  
**Código:** M06 `handleCrearExpediente` **372–423** permite elegir `tipoMovimiento = ingreso | salida`; backend M06 crea registro de ese tipo **archivo.repositorio.ts 874–980**. `inventarios.repositorio.ts` **1517–1526** modifica el estado documental a `traspaso` cuando se despacha completamente.

### Problema de dominio — CONFIRMADO

Se confunden al menos tres ejes: **tipo del expediente (ingreso/salida)**, **estado de documentación física (archivado/pendiente/traspaso)** y **estado de permanencia de mercancía (sin ubicación, ubicada, parcialmente despachada, despachada)**. El usuario quiere crear el **expediente inicial de ingreso** una sola vez y que su línea de tiempo reciba las salidas M03. Cambiar a `traspaso` solo porque el saldo llega a cero es conceptualmente incorrecto: `traspaso` no significa necesariamente «mercancía despachada».

### Modelo objetivo propuesto

- **Expediente original:** identidad única documental de ingreso; mantiene número, año, cliente, documentos iniciales y versiones.
- **Evento operativo:** ingreso físico, ubicación, reubicación, salida parcial, salida total, reversión autorizada. Cada evento tiene UUID, fecha, responsable, estado y referencia al expediente original.
- **Documento de salida / guía / PDF:** asociado a un **evento de salida** y al expediente original; puede tener número propio, adjuntos y versiones. No crear de forma descontrolada un segundo expediente independiente del inicial.
- **Estado documental:** `pendiente`, `archivado_fisico`, `traspaso` u otros estados aprobados **solo** para documentación.
- **Estado de mercancía:** calculado desde saldos y asignaciones activas, no editable libremente desde un combo documental.

### Flujo completo solicitado

1. M06 crea el expediente de ingreso (sin ubicación inicial, ver COR-11), adjunta PDF si procede.
2. M03 recibe el expediente preseleccionado, asigna almacén, piso, zona de estiba, cuadrantes y registra ingreso; vincula el movimiento de forma transaccional.
3. M06 muestra «Ingreso registrado / Mercancía ubicada» y link GPS con las asignaciones activas.
4. M03 registra salida parcial/total con celdas y cantidades verificadas; registra el evento y sus documentos. M06 muestra la salida **en el historial del expediente original**, con cantidad, fecha, usuario, PDF/guía y remanente.
5. Al liberar todo, M06 cambia el **estado físico calculado** a «Despachado / Sin existencias»; el estado documental no debe cambiar a `traspaso` salvo un traspaso documental real.
6. La búsqueda y consulta de M06 permite ver el ciclo completo sin duplicar expedientes ni perder revisiones PDF. Si existe un documento de salida independiente de negocio, quedará **vinculado como documento/evento hijo**, no como un ingreso duplicado.

### Decisiones técnicas

- Evaluar tabla `eventos_logisticos_documentales` / `documentos_salida` o estructura existente equivalente. No crear tablas por costumbre: contrastar funciones ya disponibles en migraciones y entidades.
- FK con organización, expediente inicial y movimiento origen; índices para búsquedas, idempotencia, auditoría y autorización M03/M06.
- Manejo de concurrencia y rollback: si falla registro del evento/documento, la salida no debe quedar parcialmente confirmada; PDF se gestiona con patrón seguro de adjuntos/compensación existente.
- M06 debe prohibir convertir manualmente un expediente de ingreso vinculado a uno de salida, si eso rompe su ciclo; evaluar permitir `tipoMovimiento` únicamente a registros iniciales sin eventos, bajo permisos.

**Aceptación:** expediente 0501/26 → ingreso 20 bultos → salida 5 → salida 15: una ficha original, dos eventos de salida, PDFs relacionados, saldo 0, cuadrantes liberados, sin estado documental `traspaso` generado arbitrariamente.

---

## 11. COR-09 y COR-10 — Campos del formulario M06

### 11.1 Ocultar «Número de parte» y «Total de partes» (confirmado en Word p. 4)

**Código:** estados iniciales `formParte=1`, `formTotalPartes=1` (**197–198**); formulario muestra campos aprox. **1340–1383**; DTO y backend los requieren y validan (`archivo.dtos.ts` **133–141**, `archivo.repositorio.ts` **878–879**).

**Solución mínima segura:** retirar ambos controles visibles y la columna «Parte» del listado, pero mantener **por ahora** los valores internos por defecto `numeroParte=1`, `totalPartes=1`, enviándolos automáticamente. No eliminar columnas de PostgreSQL ni las restricciones que ya permiten interpretar registros históricos. Si existe negocio multi-parte real, dejar su administración en una vista avanzada autorizada, no en el alta ordinaria.

**Aceptación:** alta y edición funcionan sin pedir partes, API valida 1/1 y expedientes previos se conservan intactos.

### 11.2 «COMENTARL» en ubicación física del documento — requerimiento ambiguo

El Word muestra el campo **«Ubicación del Documento Físico (Archivador / Estante / Carpeta)»** precedido solo por la expresión `COMENTARL`. No está sustentado interpretar esto automáticamente como «eliminar de BD».

**Propuesta prudente:** ocultarlo de la ruta simple si se decide que el sistema no gestionará posiciones de archivadores; conservar valor histórico y contrato. **Antes**, diferenciar ubicación del **documento físico** de ubicación de **mercancía**: no utilizar el campo de archivador como ubicación de estiba. En el estado `archivado_fisico`, el backend hoy exige una ubicación física (`archivo.repositorio.ts` **884–886**); cualquier cambio visual debe acordarse con esa validación. Alternativa de bajo riesgo: mantenerlo como **campo avanzado opcional** y modificar coherentemente la validación si el negocio lo aprueba. No hardcodear `Archivador A-01` como verdad (actual `formUbicacionFisica` **201**, `resetearFormulario` **530**).

---

## 12. COR-11 — Almacén relacionado: inicialmente vacío y multi-almacén

**Documento:** páginas 4–5.

### Evidencia — CONFIRMADO

- `archivo-documental/page.tsx` **216–225**: al obtener catálogo ejecuta `setFormAlmacenId(resAlm[0].id)` si no hay valor, **preseleccionando el primer almacén**.
- El formulario de M06 expone selector editable **1282–1299**; creación envía `almacenId` (**402**) y edición permite cambiarlo (**444**).
- `operacion.expedientes_documentales.almacen_id` y su DTO son un vínculo singular (`archivo.dtos.ts` **121–127**, repo `archivo.repositorio.ts` **930–953**). Una mercancía distribuida entre almacenes no puede representarse fielmente solo con ese campo.

### Solución

1. En **crear expediente M06**, el valor `almacenId` debe comenzar `null`/vacío y quedar **solo lectura, no seleccionable manualmente** según el Word. Mostrar texto «Se completará al registrar y ubicar mercancía desde M03».
2. La asignación se actualiza desde el registro transaccional de M03, no desde un cliente manipulando M06. Proteger en backend cambios manuales posteriores incompatibles con inventario activo.
3. Para **varios almacenes**, no usar `almacen_id` singular como única fuente de verdad; obtener lista del conjunto de **asignaciones/movimientos activos** vinculados al expediente. Opcionalmente derivar y mantener un resumen `almacenesVinculados`; si hay un solo almacén, mostrarlo; si hay varios, mostrar «3 almacenes» con detalle por piso/celdas/cantidad.
4. Establecer flujo de ingreso dividido en varios almacenes solo si existe control de cantidades por ubicación y transacciones que aseguren el total: evitar duplicar saldos por cada movimiento.
5. No eliminar `almacen_id` histórico sin plan de compatibilidad/migración y auditoría. Puede mantenerse como almacén inicial o campo derivado **según definición explícita**, nunca como única relación.

**Aceptación:** expediente nuevo aparece «Sin almacén asignado»; tras registrar M03 aparece almacén A; al distribuir legalmente entre A y B aparecen ambos, sin elegirlos desde M06 ni perder saldo.

---

## 13. COR-12 — «Sin ubicación en depósito» debe iniciar asignación desde M06

**Documento:** página 5, captura de ficha sin ubicación.

### Evidencia — CONFIRMADO

M06 `redirigirADeposito()` (**550–582**) envía GPS si hay asignaciones; si **no** hay almacén y no hay ubicación, muestra error y **retorna sin navegar** (**573–578**). En M03, los parámetros URL existentes se utilizan para **localizar un movimiento ya registrado**; no definen correctamente «expediente preseleccionado pendiente de asignación».

### Flujo objetivo

1. Crear expediente en M06, sin almacén/ubicación; mostrar estado **«Pendiente de ubicación en depósito»** para el estado físico de inventario (independiente del documento `pendiente`).
2. Botón «Asignar ubicación» abre M03 con `modo=asignar&expedienteId=UUID`, **no** con `avisoHistorico` que impida actuar.
3. M03 carga el expediente por UUID desde la API, verifica `tipo=ingreso`, permisos, estado, organización, no anulado y que aún admite ubicación. **No** inferirlo por texto/número documental.
4. Preseleccionar la referencia documental y autocompletar los datos no ambiguos (cliente, número de ingreso, etc.) como solo lectura o controlados. Si hay varios almacenes sin ubicación, **el usuario selecciona el almacén real en M03**, luego piso, zona de estiba y cuadrantes libres. **No** seleccionar celdas automáticamente.
5. Después del registro exitoso, actualizar saldo/asignaciones/documento, redirigir o abrir ficha; M06 muestra nuevo GPS y datos de almacén derivados.
6. Si ya había ingreso vinculado pero sin celdas activas, presentar la acción adecuada: asignar, regularizar o consultar historial; nunca duplicar silenciosamente el movimiento.
7. En M03, distinguir claramente `modo=asignar` de `modo=localizar`; al cerrar un modo, limpiar URL y dejar intacta la ocupación base.

**Aceptación:** expediente sin almacén → botón asignar → M03 con expediente seleccionado → seleccionar almacén/piso/zona/celdas → guardar → M06 GPS activo correcto; volver atrás/F5 no crea doble ingreso.

---

## 14. COR-13 — «Eliminar» frente a archivado documental y conservación histórica

**Documento:** página 6.

### Diagnóstico

**CONFIRMADO:** ya existe **borrado lógico**: frontend `handleConfirmarEliminar` (**472–495**) comprueba el contador de celdas; backend `eliminarExpedienteDocumental` (**1200–1239**) bloquea stock activo y actualiza `eliminado_en`, `usuario_eliminacion_id`, `motivo_eliminacion` sin borrar físicamente. Existe función de restauración (**1241–1260**). El Word solicita «no borrar, sino archivar»; **no sería correcto afirmar que hoy usa `DELETE FROM` físico**.

### Solución de negocio

- Cambiar acción visible **«Eliminar»** por **«Archivar expediente»** cuando significa retirar del listado activo sin perder el registro. Crear estado/lifecycle documental histórico diferenciado de `archivado_fisico` (custodia) y `eliminado_en` (soft-delete técnico de una baja/anulación).
- Establecer **«Anular registro»** solo para errores de captura, con permiso elevado, motivo obligatorio, comprobación de saldos/asignaciones/eventos y restaurabilidad. Nunca suprimir PDF/historial automáticamente.
- Si un expediente tiene operaciones de mercancía activas, impedir anulación y definir si el archivado histórico es admisible; no mezclar con despacho.
- Ofrecer filtros **Activos / Archivados / Anulados** según categorías aprobadas, restauración con auditoría y vínculo al historial completo.
- Si se decide reutilizar el soft-delete actual para «archivar», documentar sus límites semánticos y de búsqueda: la preferencia es **separar conceptos** mediante campo/estado adicional no destructivo.

**Aceptación:** archivar oculta del listado activo pero conserva detalle, PDFs, versiones, movimientos y auditoría; anulación protegida por permisos y sin borrado físico.

---

## 15. Riesgos técnicos transversales detectados al comparar M03–M06

### T-01 — Estados documentales y físicos acoplados indebidamente (P0)

`registrarSalidaDeposito()` **1517–1526** escribe `estado='traspaso'` al saldo cero. Separar eje documental y de inventario; una salida no debería clasificar por sí misma la custodia física de papel o traspaso documental.

### T-02 — Correspondencia insuficiente entre unidades y celdas (P0)

La cantidad de mercancía se mantiene en asientos; la ocupación de celdas en tabla separada. Para salida parcial y redistribución de bultos por zonas hace falta un contrato explícito de cantidades por ubicación o regla operativa verificable. Es incorrecto asumir equivalencia 1:1.

### T-03 — «Éxito» anticipado al guardar grupos (P1)

`guardarGrupoCad()` **2524–2582** y `liberarCuadrantesGrupoActivo()` **2584–2622** anuncian éxito al modificar estado local, **antes** de que `ClienteApi.put` termine. Debe existir estado `pendiente/confirmado/error`, reversión o conservación explícita de edición no guardada.

### T-04 — Validación de versión de plano y zonas (P1)

`validarCuadrantesEnZonaEstibaCad()` **1562–1581** ordena versiones publicadas y borradores, pero no selecciona por ID de revisión canónica transmitida en contexto; `obtenerCuadrantesCad()` **375–385** usa otro criterio de orden: «malla no vacía» antes de revisión. **Riesgo demostrable de leer distinta versión** para visualización y validación del ingreso. Definir una versión activa publicada y un contrato de `versionPlanoId`; proteger revisiones con stock.

### T-05 — Zona relacional desacoplada de identidad CAD (P1)

La sincronización CAD `guardarCuadrantesCad()` **433–449** crea/actualiza `operacion.zonas` por código derivado del grupo; el validador de inventario **1632–1659** también resuelve por código o nombre. Requiere identidad persistente estable y relación inequívoca grupo↔zona para evitar colisiones/reutilización accidental por nombre.

### T-06 — Cambio de destino a piso distinto del solicitado (P1)

`reubicarMercanciaDeposito()` **1306–1315** puede usar primer piso activo como fallback; reemplazar por rechazo explícito e indicación de piso válido.

### T-07 — Catálogo documental precarga almacén y formulario guarda defaults ficticios (P1/P2)

`archivo-documental/page.tsx` **216–225** y defaults como `formUbicacionFisica='Archivador A-01 / Estante 1'` **201/530** inducen datos no elegidos por el usuario. No convertir placeholders demostrativos en datos reales.

### T-08 — GPS y CAD se cargan con estados independientes (P1)

Carga paralela `cargarDatosAlmacenActivo()` **~970–1059** + URL **1086–1142**; proponer estado de hidratación común antes de enfocar y mensaje visible si falta zona. No crear zona artificial al localizar.

### T-09 — Resumen de M03 frente a M06 puede mostrar zona genérica (P2)

En Control de Ingresos, `page.tsx` **3875–3878** muestra `'Zona de estiba'` cuando no encuentra `g.id===e.zoneId`. La UI podría ocultar una inconsistencia real; mostrar nombre obtenido de la identidad de zona persistente o aviso explícito si hay desfase.

### T-10 — Estados de edición del grupo y bloqueo de stock (P1)

La comprobación actual `guardarCuadrantesCad()` **391–430** protege ocupaciones al reemplazar malla, pero debe ampliarse con validación de revisionado, cambios parciales, superposición, consistencia multiusuario y garantía transaccional de identidad/zonas.

### T-11 — Seguridad y permisos (P1)

Cualquier endpoint de salida, reubicación, cambios CAD, archivado, adjuntos y restauración debe validar acción específica, organización y contexto. Probar accesos desde perfiles sin privilegio mediante Playwright. No guardar credenciales en código de prueba.

### T-12 — Integridad de historial (P1)

Conservar versiones de plano, asignaciones `reubicado/liberado`, salidas, adjuntos/versiones PDF y auditoría. No reescribir todas las revisiones antiguas para hacer coincidir una vista reciente. Para reparaciones: informe de impacto, respaldo y migración correctiva bajo autorización.

---

## 16. Arquitectura de interacción recomendada

### 16.1 M03 — Control unificado en el mapa

**Navegación propuesta:**

`Control de Ingresos → [Ubicar | Salida | Reubicar] → Plano y Cuadrantes con modo de operación → Selección visual pertinente → Vista previa → Confirmar → Transacción → Actualización de M03 y M06`

- **Ubicar:** no modifica DB, superposición temporal de GPS.
- **Registrar nueva ubicación:** solo en estiba libre; registra ingreso e identidad documental.
- **Salida:** resalta origen, selecciona celdas a liberar y cantidad, o «Liberar todo» con saldo fijo.
- **Reubicar:** distingue origen/destino y permite decidir celdas destino sin restricción falsa de cantidad de cuadrantes, siempre sujeto a estiba/capacidad.
- **Editar zona CAD:** carga conjunto actual, modifica geometría y propiedades bajo control de ocupación.
- **Liberar celdas CAD:** cambia asignación funcional del área, nunca despacha mercancía.

El panel lateral debe ser **contextual** según modo: no mostrar simultáneamente formulario de alta, salida y propiedades sin relación. Debe informar claramente de operaciones no guardadas.

### 16.2 M06 — Ciclo documental, no duplicación de expedientes

`Registrar expediente de ingreso (sin almacén) → Asignar ubicación desde M03 → Consultar inventario/ubicación → Ver historial de salidas parciales/totales y documentos → Archivar expediente histórico cuando corresponda`

Separar: **estado de papel/documentación**, **estado físico de mercancía**, **estado de ciclo documental**. Para multi-almacén consultar asignaciones vigentes, no un único selector editable.

### 16.3 Contratos recomendados (conceptuales; no introducir sin compatibilidad)

```text
Iniciar asignación:
  GET /archivo/expedientes-documentales/:id
  navegar /inventario-deposito?modo=asignar&expedienteId=:uuid

Editar zona CAD:
  PATCH /almacenes/:almacenId/planos/:versionPlanoId/grupos/:grupoId
  { revisionEsperada, pisoId, nombre?, tipo?, celdasAgregar[], celdasRetirar[], motivo }

Salida M03:
  POST /inventario/salidas-deposito
  { movimientoOrigenId, cantidadSalida, liberarTodo,
    asignacionIdsLiberar[], documentoSalidaId?, motivo,
    claveIdempotencia, versionEsperada }

Reubicación M03:
  POST /inventario/reubicaciones-deposito
  { movimientoOrigenId, almacenDestinoId, nivelEdificioDestinoId,
    destinos:[{ zonaId, cuadrantes[] }], cantidadReubicar?,
    motivo, claveIdempotencia, versionEsperada }

Archivar M06:
  POST /archivo/expedientes-documentales/:id/archivar
  { motivo, versionFila }
```

*Son contratos sugeridos para evaluar por el agente contra endpoints y DTO actuales; no significan que esos endpoints ya existan ni que deban crearse todos sin análisis de compatibilidad.*

---

## 17. Plan de implementación por fases

| Fase | Prioridad | Trabajo | Dependencia y salida exigible |
|---|---|---|---|
| 0 | P0 | Snapshot, auditoría de esquema real, cargas, permisos, relaciones, datos y pruebas existentes | Evidencia de `HEAD`, rama, instancia PostgreSQL, respaldo, comportamiento reproducible; **sin escrituras** |
| 1 | P0 | Separar estados documentales/físicos y definir contrato de salida parcial/total, cantidades por ubicación | Modelo validado con negocio y DB; pruebas negativas antes de implementar |
| 2 | P0 | Corregir salida M03 con selección de celdas y transacción; integrar historial de salida M06 | API y UI coherentes; idempotencia/concurrencia; pruebas P01–P09 |
| 3 | P0/P1 | M06 inicia sin almacén y abre M03 en modo asignar; multi-almacén bajo modelo correcto | Vinculación documental, asignaciones y stock consistentes; pruebas P10–P15 |
| 4 | P1 | Editar/liberar parcialmente geometría CAD, protección de grupos con stock y versiones | Validador espacial, conflictos y edición de malla auditados; pruebas P16–P23 |
| 5 | P1 | Reubicación con destino válido, misma/diferentes zonas y pisos; política de movimientos parciales | Consistencia de inventario y expediente; pruebas P24–P29 |
| 6 | P1 | GPS M06/M03 en el mismo contexto; zoom/pan accesible en 4 direcciones | No alterar base naranja ni selección; pruebas P30–P37 |
| 7 | P2 | Puerta/salida perimetral verde en CAD; condensación M06 y simplificación de formularios | Compatibilidad de geometría/estilos y documentación; pruebas P38–P45 |
| 8 | P1 | Archivado lógico de negocio, no borrado; seguridad de adjuntos e historial | Política aprobada, compatibilidad de soft-delete, pruebas P46–P50 |
| 9 | P0/P1 | Regresión transversal, documentación maestra, matriz y evidencia de release | Playwright aprobado con trazas y asuntos pendientes explícitos |

**Orden no negociable:** no simplificar la interfaz de salidas M06 antes de definir las reglas que determinan si una salida libera celdas, descuenta saldo y actualiza el expediente. No migrar BD ni cambiar datos históricos solo para aprobar una captura.

---

## 18. Pruebas E2E obligatorias con Playwright

**Herramienta funcional exclusiva:** Playwright + Chromium (`@playwright/test` o Playwright Python, según infraestructura del repositorio). Se permiten consultas PostgreSQL de **solo lectura** para diagnóstico y corroboración auxiliar, pero no sustituyen assertions de navegador y red. `APIRequestContext` de Playwright puede validar autorizaciones y bypass de UI en entorno de pruebas.

**Prohibiciones:** no cambiar estado interno mediante `window.__m03`, no disparar eventos sintéticos como sustituto de clics de usuario, no usar valores fijos de columnas cuando el almacén tiene otras dimensiones, no afirmar que una prueba «pasó» por un toast o compilación, no limpiar datos reales para que cuadre la prueba.

### 18.1 Matriz de escenarios

| ID | Escenario / acción Playwright | Resultado esperado |
|---|---|---|
| P01 | Desde ingreso existente abrir «Salida parcial» | Se abre mapa con **solo celdas origen** elegibles y cantidad editable |
| P02 | Seleccionar dos celdas de origen y registrar salida parcial válida | Saldo disminuye, solo celdas elegidas quedan liberadas, historial intacto |
| P03 | Intentar liberar una celda de otra mercancía | Rechazo completo sin movimiento parcial |
| P04 | «Liberar todo» para ingreso con saldo | Cantidad fija igual al saldo, edición deshabilitada, todas las celdas seleccionadas |
| P05 | Confirmar salida total | Saldo cero, ninguna celda activa, salida M06 vinculada |
| P06 | Doble clic/retento con misma clave de idempotencia | Un único movimiento de salida |
| P07 | Dos sesiones Playwright despachan simultáneamente | Sin saldo negativo, una transacción rechazada o serializada |
| P08 | Salida parcial con celdas duplicadas/inactivas vía APIRequestContext | HTTP error controlado y rollback |
| P09 | Falla controlada al guardar documento relacionado | No dejar salida física/documental parcialmente confirmada |
| P10 | Crear expediente M06 | Campo almacén **vacío**, sin selección automática |
| P11 | Clic en «Sin ubicación en depósito» | Navega a M03 en modo asignar con expediente preseleccionado |
| P12 | Asignar almacén/piso/zona/celdas y registrar ingreso | Expediente y movimiento quedan vinculados; no duplicados |
| P13 | F5 y regresar M06 | Se muestra almacén real, saldo y GPS válidos |
| P14 | Varios almacenes para mismo expediente (si el modelo lo admite) | Listado de almacenes y cantidades por ubicación, sin duplicación de stock |
| P15 | Probar vinculación cruzada de otra organización | Acceso rechazado y datos no expuestos |
| P16 | Editar zona CAD y añadir celdas libres | Geometría actualizada tras F5 |
| P17 | Retirar solo algunas celdas libres de zona | Zona conserva resto y superficie recalculada |
| P18 | Quitar una celda con mercancía activa | Bloqueado en UI y API, sin cambios parciales |
| P19 | Convertir estiba ocupada a pasillo | Rechazo de backend |
| P20 | Superponer dos grupos CAD | Rechazo/prevención según política de edición |
| P21 | Editar mismo grupo desde dos sesiones | Conflicto de revisión, no sobrescribe cambios ajenos |
| P22 | Deshacer/Rehacer y guardar | Consistencia entre editor, API y DB |
| P23 | Error HTTP al guardar geometría | Mostrar error y mantener cambios pendientes, no «guardado» falso |
| P24 | Reubicar a otro piso válido con distinto número de celdas | Movimiento y celdas coherentes, origen liberado/reubicado |
| P25 | Reubicar a piso inexistente | Rechazo; no selección silenciosa de primer piso |
| P26 | Destino sin estiba u ocupado | Rechazo, origen intacto |
| P27 | Reubicación dentro del mismo almacén/piso conservando algunas celdas | Sin duplicación ni violación de ocupación |
| P28 | Reubicación parcial por cantidad (si se implementa) | Divide stock y ubicación sin inconsistencias |
| P29 | Cancelar reubicación | Cero mutaciones y restauración de vista |
| P30 | GPS desde Control de Ingresos M03 | Zona y celdas visibles; ocupación base permanente |
| P31 | GPS desde M06 para el mismo movimiento | Exactamente el mismo almacén/piso/zona/celdas |
| P32 | F5 durante navegación desde M06 | Estado determinista tras carga; sin GPS «flotante» |
| P33 | «Nuevo registro» tras GPS | Solo cierra resaltado, ocupaciones quedan visibles |
| P34 | Pan/zoom a 150% y desplazar a 4 esquinas | Todo contorno accesible, sin recortes y con selección precisa |
| P35 | Fit-to-view después de pan | Muestra perímetro completo y centra correctamente |
| P36 | Rectángulo/pincel tras pan y zoom | Cursor y celdas coinciden exactamente |
| P37 | Cambiar almacén/piso | No aparecen grupos/celdas de otro contexto |
| P38 | Definir abertura perimetral de salida | Marcador verde y geometría correcta en CAD y mapa |
| P39 | Salida fuera del perímetro o encima de estiba activa | Rechazo seguro |
| P40 | M06 a 1366×768 y 1920×1080 | Sin scroll horizontal de página; datos accesibles |
| P41 | M06 viewport móvil | Tarjetas/filtros/acciones alcanzables y legibles |
| P42 | Alta M06 sin campos de partes visibles | API guarda valores compatibles 1/1 |
| P43 | Estado documental «Archivado físico» con ubicación opcional/avanzada según acuerdo | Frontend y backend cumplen la misma política |
| P44 | Abrir PDF y versión previa | PDF/versiones reales visibles y trazables |
| P45 | Filtrar y navegar tabla compacta | Filtros, paginación y acciones conservadas |
| P46 | Archivar expediente de negocio | No desaparecen historial ni PDFs; se filtra como archivado |
| P47 | Intentar anular expediente con ocupación activa | Bloqueado |
| P48 | Restaurar expediente con permiso válido | Recupera visibilidad e historial, con auditoría |
| P49 | Operar con rol sin permiso | API y UI deniegan las acciones relevantes |
| P50 | Flujo completo M06→M03→salida parcial→total→M06 | Un expediente original y eventos enlazados; stock, cuadrantes y documentos coherentes |

### 18.2 Cómo deben probar la geometría real

- Inspeccionar respuestas de API por Playwright y comprobar conjunto de coordenadas esperadas `(fila,columna)`, no únicamente etiquetas `Fxx-Cyy`.
- Validar posiciones `canvas`/overlay y límites de viewport con `boundingBox`, `evaluate` **solo lectura** y capturas. Para canvas, utilizar geometría conocida y, cuando corresponda, muestreo de píxeles y capturas comparativas, con tolerancias justificadas.
- Usar `page.mouse`/touch, `locator.click`, `fill`, `selectOption`, `waitForResponse` o eventos reales equivalentes de Playwright. Nunca mutar estado de React desde `evaluate`.
- Probar en Chromium visible/automatizado con trazas, capturas y reporte HTML. Generar identificadores únicos para fixtures de prueba y limpiar únicamente el entorno de prueba autorizado.
- Guardar resultados `PASÓ / FALLÓ / BLOQUEADA / NO EJECUTADA`; no sustituir ausencia de prueba con afirmaciones.

---

## 19. Gestión segura de base de datos y migraciones

1. Identificar instancia exacta, versión PostgreSQL, `search_path`, rol técnico y migraciones aplicadas. El código en Git **no verifica** automáticamente el estado del volumen Docker activo.
2. Realizar **respaldo externo al repositorio**, validar checksums y probar **restauración aislada** antes de cualquier operación destructiva o migración de datos históricos.
3. Para nuevos modelos de eventos, estados de archivado, cantidad por ubicación o puertas perimetrales: generar una **migración incremental nueva** a partir de la 13, solo si el análisis del esquema real la hace necesaria.
4. Respetar huellas del manifiesto. No editar migraciones ya aplicadas para forzar igualdad de entornos; reconciliar historial y diferenciar «migración creada» de «migración ejecutada/verificada».
5. Definir pruebas de consistencia: saldos no negativos, celda activa única, celdas en estiba vigente, evento de salida con expediente origen, no duplicación por organización, historial completo.
6. Nunca borrar directamente mercancías, cuadrantes ni zonas para lograr una demostración visual. Si hay anomalías históricas, preparar **inventario de casos** con propuesta de regularización y consentimiento antes de ejecutar.
7. Verificar permisos RLS para nuevas tablas/endpoints y registrar auditoría de cada operación.

---

## 20. Requisitos no funcionales y de experiencia

- **UI:** conservar azul/blanco y disposición corporativa; dar más espacio al plano mediante paneles contextuales y mantener encabezados compactos.
- **Accesibilidad:** controles con nombre, foco visible, teclado, estados de error textuales, no depender exclusivamente de naranja/azul/verde ni de parpadeos intensos.
- **Responsividad:** evitar scroll horizontal general de M06; tablas grandes en tarjetas/filas expandibles; acciones peligrosas claramente identificadas.
- **Seguridad:** adjuntos PDF solo autorizados, tamaños y tipos validados, token y permisos no expuestos, roles por operación; no credenciales hardcodeadas en Playwright.
- **Performance:** evitar recalcular mapas enteros ante cada input, proteger `ResizeObserver` y evitar peticiones duplicadas o race conditions al cambiar almacén/piso.
- **Trazabilidad:** archivos de documentación, auditoría, matrices de pruebas y README deben reflejar funcionalidades **verificadas**; no declarar que todo quedó resuelto por commit o toast.

---

## 21. Entregables exigidos al agente

- Informe de **causa raíz por COR-01 a COR-14**, clasificando reproducido / confirmado por código / inferido / no reproducido.
- Lista de archivos, DTO, endpoints, SQL y reglas de negocio modificadas, con enlaces a diff/commit.
- Migraciones nuevas si se requieren, hash y estado de aplicación por entorno; esquema real verificado.
- Matriz actualizada con **50 casos Playwright**, evidencias (HTML, trazas, capturas), fallos remanentes y justificación de pruebas no ejecutadas.
- Prueba de **ciclo documental único** y de concordancia cantidad/celdas en salidas parciales y totales.
- Documentación: `registro-hallazgos.md`, `estado-implementacion.md`, `matriz-trazabilidad.md`, `HANDOFF.md`, documentación de M03/M06 y contratos.
- Resumen de datos existentes afectados y de aprobaciones necesarias. **No** push/merge/despliegue destructivo ni limpieza masiva sin autorización expresa cuando corresponda.

---

## 22. Prompt listo para Antigravity

> **Adjunto `MAESTRO_CORRECCIONES_M03_M06_ANALISIS_GITHUB_2026-10-26.md`.** Revisa primero la rama activa y todos los commits nuevos de `Aakhtar004/LOSANDES_CONSOLIDADO`. Toma el documento adjunto como la matriz rectora de las correcciones del Word `CORRECCIONES.docx`, incluyendo las capturas de sus siete páginas. Implementa las correcciones **COR-01 a COR-14**, junto con los riesgos **T-01 a T-12**, sin omitir vistas ni acciones existentes. Antes de cada cambio identifica la causa raíz real, los módulos dependientes y la regla de negocio. Prioriza integridad de salidas parciales/totales, movimientos, asignaciones, vínculo M03–M06 y estados documentales. Conserva el diseño V05 y no modifiques coordenadas/zonas válidas para ocultar errores. **Todas las pruebas funcionales, E2E y de regresión deben ejecutarse exclusivamente mediante Playwright**, con Chromium, API real autorizada, assertions de geometría y persistencia, reporte HTML, capturas y trazas. Ejecuta correcciones por fases, validando regresiones después de cada fase. No modifiques ni limpies datos existentes, versiones históricas o migraciones aplicadas sin diagnóstico, respaldo recuperable, informe de impacto y mi autorización previa. En las partes ambiguas del Word (especialmente «COMENTARL» y política de distribución multi-almacén), conserva datos existentes, propone el criterio menos destructivo y solicita validación solo cuando la decisión altere reglas de negocio. Al finalizar, entrega pruebas verificables, diffs, cambios de base de datos y documentación actualizada. No declares nada completado si la prueba no se ejecutó.

---

## 23. Cierre: qué se sabe y qué NO se sabe

**Confirmado mediante GitHub:** hay operaciones CAD de liberación completa; editor de propiedades sin geometría; salida parcial con DTO de cuadrantes pero sin selector en UI; fallback de piso de reubicación; M06 preselecciona primer almacén; M06 no navega sin almacén; relación singular de almacén; borrado **lógico** ya existente; salida total cambia estado documental a `traspaso`; carga de CAD/GPS independiente; estilo de scroll y ausencia de pan específico operativo.

**Reportado en Word, aún por reproducir:** dirección inaccesible durante zoom, ausencia de zona CAD cuando se llega desde M06, dificultad de lectura horizontal real de M06 en determinados tamaños de pantalla y fallos completos de «Liberar cuadrantes» en el entorno del usuario.

**No verificado aquí:** contenido actual de PostgreSQL, migraciones ejecutadas, permisos vivos, integridad real de backups, servidores activos y resultado efectivo de flujos humanos; requieren entorno de pruebas y Playwright. Por tanto **no se autoriza ni se presume una reparación automática de datos**.

**Criterio global de aceptación:** M03 y M06 comparten un ciclo completo, verificable y auditable: expediente de ingreso sin ubicación → estiba válida → movimiento vinculado → salida parcial/total visual sobre cuadrantes → historial documental/PDF → ocupación y saldos exactos → archivado histórico no destructivo, con CAD editable, pan/zoom utilizable y GPS consistente desde ambos módulos.
