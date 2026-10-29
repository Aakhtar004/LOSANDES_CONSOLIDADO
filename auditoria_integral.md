# AUDITORÍA CORRECTIVA INTEGRAL Y REIMPLEMENTACIÓN VERIFICADA — LOS ANDES DE AMÉRICA

## 1. CONTEXTO GENERAL

Necesito que realices una **auditoría profunda de todas las implementaciones recientes del sistema LOS ANDES DE AMÉRICA**, especialmente de los módulos:

- **M03 — Depósito e Inventario.**
- **M06 — Control Documental de Ingresos y Salidas / Archivo Documental.**
- Diseñador CAD y Medidas.
- Gestión de almacenes y pisos.
- Registro, localización, reubicación y salida de mercancías.
- Integración entre inventario, documentos y PostgreSQL.
- Componentes compartidos, navegación y estilos CSS.

He solicitado múltiples correcciones y varias veces has reportado que los errores fueron solucionados y que las pruebas finalizaron satisfactoriamente.

Sin embargo, al utilizar realmente el sistema continúo encontrando problemas, inconsistencias de interfaz, flujos incompletos y funcionalidades que aparentemente no fueron verificadas en su totalidad.

**Por tanto, no quiero una nueva corrección superficial ni una implementación basada únicamente en las últimas capturas.**

Quiero que revises integralmente todo lo implementado anteriormente, contrastes los requisitos originales con el código actual, reproduzcas los errores y corrijas tanto los problemas conocidos como las inconsistencias adicionales que descubras.

### Objetivo

Conseguir que M03 y M06 sean funcionalmente coherentes, visualmente comprensibles y operativamente confiables, conservando todas las funcionalidades válidas existentes.

**Todas las pruebas funcionales, de integración, regresión y validación visual deberán ejecutarse exclusivamente mediante Playwright.**

---

# 2. INSTRUCCIÓN OBLIGATORIA: REAUDITORÍA DE TODAS LAS IMPLEMENTACIONES ANTERIORES

Antes de realizar nuevas modificaciones, revisa todo el historial de implementaciones relevantes de M03 y M06.

No asumas que una funcionalidad está terminada porque:

- Aparece marcada como completada en `estado-implementacion.md`.
- Existe un commit de corrección.
- Se generó un informe que indica `PASSED`.
- El frontend compila.
- La API devuelve HTTP 200.
- Aparece un mensaje de operación exitosa.
- Una pantalla se visualiza correctamente en una captura.

### Debes analizar:

1. El estado actual de la rama de trabajo.
2. Los commits recientes que modificaron M03 y M06.
3. Los requisitos funcionales originales.
4. Los documentos maestros y las correcciones previas.
5. Los hallazgos registrados.
6. Las funcionalidades declaradas como implementadas.
7. El código real del frontend.
8. El código real del backend.
9. Las migraciones y estructuras de PostgreSQL.
10. Las pruebas existentes y sus limitaciones.
11. La integración entre los módulos.
12. Los estados de carga, error, éxito y persistencia.
13. Los estilos CSS y la adaptación responsive.
14. Las dependencias entre funcionalidades.
15. Las decisiones funcionales descartadas previamente.

### Resultado obligatorio de esta fase

Genera una matriz de auditoría que identifique:

- Funcionalidad.
- Requisito original.
- Implementación actual.
- Archivos y funciones involucrados.
- Cumplimiento real.
- Defecto identificado.
- Causa raíz.
- Dependencias.
- Riesgo de regresión.
- Corrección propuesta.
- Prueba Playwright requerida.

**No vuelvas a implementar funcionalidades expresamente descartadas por el usuario, aunque todavía existan en código histórico o en capturas anteriores.**

---

# 3. CORRECCIÓN EXPRESA DE ALCANCE — ELIMINACIÓN DEFINITIVA DE KPI EN M06

Esta instrucción es obligatoria y tiene prioridad sobre cualquier documentación o implementación anterior que indique lo contrario.

**El módulo M06 NO debe contener indicadores KPI ni tarjetas estadísticas superiores.**

Estos componentes fueron retirados por una decisión funcional previa y no deben recuperarse.

### Debes eliminar completamente del apartado M06:

- Tarjetas de Total de Expedientes.
- Tarjetas de Archivados en Físico.
- Tarjetas de Pendientes.
- Tarjetas de Traspasos.
- Cualquier otro indicador KPI agregado como resumen estadístico superior.
- Contenedores, estilos y componentes visuales exclusivos de esos KPI.
- Consultas, estados, cálculos y lógica que hayan quedado exclusivamente asociados a su presentación, siempre que no sean necesarios para otras funciones.

### Conserva:

- Encabezado del módulo.
- Acciones principales.
- Búsqueda.
- Filtros documentales.
- Tabla de ingresos y salidas.
- Registro de expedientes.
- Edición.
- Consulta de detalles.
- Gestión de PDF y versiones.
- Ubicación documental.
- Navegación GPS hacia M03.
- Archivado y trazabilidad.
- Cualquier funcionalidad documental vigente.

No elimines servicios compartidos o consultas que también sean utilizados por otras funcionalidades legítimas.

### Verificación Playwright obligatoria

Comprueba que:

1. Ningún KPI descartado aparezca en M06.
2. No existan espacios vacíos reservados para esos componentes.
3. El encabezado, filtros y tabla aprovechen correctamente el espacio recuperado.
4. No existan errores de ejecución por referencias eliminadas.
5. Las demás funcionalidades documentales continúen operativas.

**No vuelvas a mencionar los KPI de M06 como funcionalidades que deban conservarse, rediseñarse o restaurarse.**

---

# 4. ERROR P0-01 — LOCALIZACIÓN GPS SIN VISUALIZACIÓN CORRECTA DE LA ZONA DE ESTIBA

## Problema observado

En las capturas recientes, al localizar una mercancía desde M03 o mediante el GPS de M06, se resaltan determinados cuadrantes.

Sin embargo, la representación del área física no siempre muestra correctamente la zona de estiba correspondiente.

En algunos escenarios aparecen:

- Cuadrantes resaltados en azul.
- Otras celdas naranjas aparentemente dispersas.
- Baliza GPS.
- Identificador del ingreso.

Pero no siempre se aprecia claramente el contorno de la zona de estiba a la que pertenece la mercancía.

Esto provoca confusión porque el usuario visualiza la posición de unas celdas, pero no comprende con claridad su relación con el área física definida en el CAD.

## Comportamiento esperado

Cuando solicite localizar mercancía desde:

**Flujo A:** M03 → Control de Ingresos → Ubicar en plano.

**Flujo B:** M06 → Documento relacionado → Localizar mercancía.

El sistema debe mostrar correctamente:

1. Almacén seleccionado.
2. Piso correspondiente.
3. Contorno físico del almacén.
4. Zonas CAD vigentes del piso.
5. Zona de estiba a la que pertenece la mercancía.
6. Límites y nombre de dicha zona.
7. Cuadrantes físicamente ocupados.
8. Resaltado temporal de los cuadrantes localizados.
9. Baliza GPS.
10. Información del movimiento seleccionado.

### Reglas visuales

Debes diferenciar claramente:

**Capa física permanente:**
- Perímetro del almacén.
- Zonas de estiba.
- Pasillos y demás funciones CAD.
- Ocupación real de mercancías.

**Capa temporal de localización:**
- Resaltado azul.
- Baliza GPS.
- Identificador del ingreso.
- Enfoque temporal sobre la mercancía.

La localización temporal no debe reemplazar ni ocultar la configuración física real.

### Análisis obligatorio

Revisa:

- Carga de `datos_malla`.
- Versiones de planos.
- Resolución del piso activo.
- Grupos CAD.
- Visibilidad de capas.
- Transformaciones de coordenadas.
- `renderLienzoOperativo`.
- `mapaOcupacionNivel`.
- `datosBalizaGps`.
- Overlay de localización.
- Estados React.
- Parámetros de navegación M06 → M03.
- Zoom, scroll, CSS, `z-index` y transparencia.

Determina si la zona desaparece porque no se carga, porque se consulta otra revisión del plano, porque queda oculta por otra capa o por algún otro motivo verificable.

No asumas la causa antes de reproducirla.

### Regresión obligatoria

Al cerrar el GPS, la ocupación permanente debe continuar visible.

Al actualizar la página, la configuración física debe seguir intacta.

No debes alterar datos válidos de PostgreSQL para conseguir que la visualización coincida.

---

# 5. ERROR P0-02 — EL MODAL DE SALIDA PARCIAL NO PERMITE COMPRENDER LOS ESPACIOS QUE SE LIBERARÁN

## Problema observado

Actualmente, el formulario «Registrar Salida de Mercancía» dispone de:

- Salida Parcial.
- Liberar Todo (Salida Total).
- Cantidad a despachar.
- Lista de códigos de cuadrantes.
- Motivo o guía.
- Confirmación.

En la captura se observan cuatro cuadrantes:

- `F03-C37`
- `F04-C37`
- `F05-C37`
- `F06-C37`

Pero el usuario solamente puede identificar los espacios mediante sus códigos.

**Esto no es suficientemente comprensible para una operación física de almacén.**

El usuario necesita saber exactamente qué espacios va a liberar antes de confirmar la salida.

## Nueva funcionalidad obligatoria: mapa interactivo de selección de cuadrantes

Debes incorporar en el flujo de salida parcial una representación gráfica de los cuadrantes ocupados por el movimiento.

El mapa debe mostrar:

1. Almacén y piso.
2. Zona de estiba correspondiente.
3. Cuadrantes actualmente ocupados por esa mercancía.
4. Cuadrantes seleccionados para liberar.
5. Cuadrantes que permanecerán ocupados.
6. Número de espacios afectados.
7. Cantidad de mercancía que se despachará.
8. Resultado espacial esperado después de confirmar.

### Diseño propuesto

En escritorio, evalúa un modal amplio o panel contextual con:

**Sección izquierda:**
- Mapa o minimapa de la ubicación.
- Selección visual de cuadrantes.
- Leyenda de colores.
- Zoom o ajuste si resulta necesario.

**Sección derecha:**
- Información del movimiento.
- Cantidad disponible.
- Cantidad a despachar.
- Lista de cuadrantes seleccionados.
- Motivo o guía.
- Resumen de la operación.

En dispositivos móviles, estas secciones podrán organizarse verticalmente.

No es obligatorio utilizar exactamente esta distribución si encuentras una alternativa más clara, pero sí debes conservar la capacidad de selección visual y comprensión espacial.

## Interacción esperada

1. Abro la salida parcial.
2. Se muestra la ubicación real de la mercancía.
3. Identifico visualmente sus cuadrantes.
4. Selecciono directamente sobre el mapa los espacios que quiero liberar.
5. Los cuadrantes seleccionados cambian de estado visual.
6. El listado de códigos se actualiza automáticamente.
7. Si selecciono un código desde la lista, también se actualiza el mapa.
8. Se muestra una vista previa de los espacios que permanecerán ocupados.
9. Confirmo la operación.
10. El backend valida y persiste el cambio.
11. El mapa se actualiza.
12. Al refrescar, la nueva ocupación permanece correctamente representada.

### Importante: cantidad de mercancía y cantidad de cuadrantes

No asumas que un bulto equivale a un cuadrante.

En las capturas existe un movimiento con **5 bultos distribuidos en 4 cuadrantes**.

Por tanto, debes revisar la regla de negocio que relaciona:

- Cantidad de mercancía.
- Cantidad despachada.
- Cuadrantes ocupados.
- Cuadrantes liberados.
- Espacio físico restante.

Determina si existe una distribución de cantidades por cuadrante o si el modelo únicamente registra la ocupación espacial del movimiento.

**No inventes una relación de un bulto por celda.**

Si el modelo carece de información suficiente para determinar automáticamente qué espacio corresponde liberar, implementa una operación explícita y validada donde el usuario indique la cantidad despachada y los cuadrantes físicos afectados, respetando las reglas documentadas.

Si detectas una decisión de negocio indispensable aún no definida, repórtala claramente en lugar de asumirla.

## Reglas de integridad

Una salida parcial debe:

- No superar la cantidad disponible.
- No liberar cuadrantes ajenos al movimiento.
- No liberar cuadrantes duplicados.
- No modificar mercancía de otro almacén o piso.
- Mantener correctamente el saldo.
- Mantener los cuadrantes no liberados.
- Actualizar M03 y M06.
- Registrar auditoría.
- Revertir la operación completa si alguna validación falla.

Una salida total debe liberar la ocupación restante conforme a las reglas operativas y actualizar el estado correspondiente.

### Prevención de errores

Antes de confirmar, muestra un resumen claro:

- Mercancía.
- Cantidad despachada.
- Cantidad restante.
- Cuadrantes que se liberarán.
- Cuadrantes que permanecerán ocupados.
- Documento o motivo relacionado.

No consideres la salida finalizada solamente porque el modal se cierra o aparece un toast.

---

# 6. ERROR P0-03 — REUBICACIÓN ENTRE PISOS Y ZONAS CAD

Revisa nuevamente todo el proceso de reubicación.

Anteriormente se observó que el CAD mostraba zonas de estiba en el piso 2, mientras el backend rechazaba la operación indicando que no existían zonas válidas.

La corrección debe garantizar que frontend, backend y PostgreSQL utilicen la misma configuración física vigente.

### Investiga:

- `nivelActivo`.
- `pisoNumero`.
- `nivelEdificioId`.
- Claves numéricas y UUID.
- `gruposPorPiso`.
- `datos_malla`.
- `versiones_planos`.
- Estado publicado o vigente.
- Resolución de zona de destino.
- Validación espacial.
- Reglas de ocupación.

### Validaciones obligatorias

- El piso de destino existe.
- La zona de estiba existe.
- Los cuadrantes pertenecen a esa zona.
- Están libres.
- La selección no contiene zonas incompatibles.
- El movimiento de origen existe y está activo.
- La operación se ejecuta transaccionalmente.
- No se duplican ocupaciones.
- Se actualiza el historial.

### Prueba obligatoria

Reubicar mercancía desde el piso 1 hacia una zona de estiba válida del piso 2.

Verificar después:

- Origen liberado.
- Destino ocupado.
- Piso actualizado.
- Ubicación M03 correcta.
- Ubicación M06 correcta.
- Persistencia tras F5.

Si el modelo permite redistribución a una cantidad distinta de cuadrantes, valida expresamente las reglas físicas y la cantidad de mercancía.

---

# 7. ERROR P0-04 — LIBERAR CUADRANTES CAD SIN RESULTADO PERSISTENTE

Revisa la función de liberación de cuadrantes del Diseñador CAD.

Anteriormente se observó que el sistema mostraba un aviso de liberación, pero la geometría permanecía aparentemente igual.

### Debes comprobar:

1. Selección de zona.
2. Selección de cuadrantes a liberar.
3. Confirmación.
4. Actualización de los grupos.
5. Persistencia en PostgreSQL.
6. Recarga de datos.
7. Actualización de superficie.
8. Actualización de capas.
9. Persistencia después de F5.

Diferencia explícitamente:

**Liberar una celda CAD:** retirar la celda de una zona operativa.

**Liberar una celda de inventario:** desocuparla como resultado de una salida o reubicación válida.

Son procesos diferentes y no deben confundirse.

No permitas retirar del CAD una celda que tiene mercancía activa si esa modificación deja el registro sin ubicación válida.

---

# 8. ERROR P0-05 — PROTECCIÓN DE CUADRANTES OCUPADOS EN CAD

Todas las celdas ocupadas deben estar protegidas frente a modificaciones incompatibles.

Comprueba:

- Herramienta Rectángulo.
- Herramienta Pincel.
- Edición de geometría.
- Liberación parcial de zona.
- Liberación total.
- Cambio de función.
- Eliminación de zona.
- Deshacer y rehacer.
- Modificación de pisos.
- Guardado de plano.

### Comportamiento esperado

Las celdas ocupadas pueden consultarse, identificarse y visualizarse.

No deben poder convertirse arbitrariamente a pasillo, zona prohibida o espacio sin función.

El bloqueo debe validarse también en el backend.

La validación de frontend no sustituye la protección transaccional de PostgreSQL.

---

# 9. ERROR P1-06 — REVISIÓN INTEGRAL DEL CSS DE M03 Y M06

He observado problemas de tamaño, disposición, scroll y comprensión visual.

Necesito una auditoría profunda de los estilos existentes, no solamente cambios de tamaños de fuente.

### Revisa:

- Contenedores principales.
- Header.
- Sidebar.
- Anchos y alturas.
- `flex` y `grid`.
- `min-width` y `max-width`.
- `overflow-x` y `overflow-y`.
- Elementos fijos y flotantes.
- Modales.
- Paneles laterales.
- `z-index`.
- Scroll interno.
- Zoom.
- Padding y márgenes.
- Elementos superpuestos.
- Contraste de colores.
- Estados de controles.
- Adaptación móvil.
- Modo oscuro.

### En M03

Verifica especialmente:

- Plano y Cuadrantes.
- Control de Ingresos.
- Diseñador CAD.
- Modal de salida parcial.
- Modal de salida total.
- Reubicación.
- Formularios.
- Selectores de pisos.
- Herramientas.
- Paneles de propiedades.
- Capas CAD.
- Baliza GPS.
- Ajuste automático y manual del plano.

### En M06

La estructura ya no debe tener KPI.

Revisa únicamente los elementos funcionales vigentes:

- Encabezado.
- Acciones.
- Filtros.
- Tabla documental.
- Formularios.
- Detalle.
- Gestión de PDF.
- Estados documentales.
- Localización GPS.
- Archivado.

### Criterio visual

No debe existir desbordamiento horizontal global de la página.

Los controles deben permanecer accesibles.

No ocultes funcionalidades para hacer que el diseño aparente estar corregido.

Si una tabla necesita scroll horizontal interno, este debe limitarse a su contenedor.

---

# 10. REVISIÓN DE TODAS LAS FUNCIONALIDADES PREVIAS

Esta fase es obligatoria porque los errores recientes sugieren que existen dependencias y escenarios que no fueron considerados.

No te limites a los problemas que aparecen en mis capturas.

Debes volver a verificar todas las funcionalidades operativas de M03 y M06.

### M03 — Gestión de almacenes

- Crear almacén.
- Editar almacén.
- Cambiar almacén.
- Conservar selección.
- Recuperar último almacén visitado.
- Gestionar pisos.
- Cambiar pisos.
- Eliminar o desactivar conforme a reglas.
- Proteger información relacionada.

### M03 — Diseñador CAD

- Contorno.
- Dimensiones físicas.
- Cuadrícula.
- Rectángulo.
- Pincel.
- Mover vista.
- Limpiar.
- Deshacer.
- Rehacer.
- Crear zonas.
- Editar zonas.
- Cambiar propiedades.
- Editar geometría.
- Liberar cuadrantes.
- Gestionar capas.
- Guardar plano.
- Recuperar plano.
- Mostrar piso inferior.
- Zoom y ajuste automático.
- Protección de ocupaciones.

### M03 — Inventario

- Registro de ingreso.
- Vinculación documental.
- Selección de cuadrantes.
- Validación de estiba.
- Persistencia.
- Control de Ingresos.
- Consulta.
- Filtros.
- Localización.
- Ocupación permanente.
- Reubicación.
- Salida parcial.
- Salida total.
- Actualización de saldos.
- Auditoría.

### M06 — Archivo documental

- Registro de expedientes.
- Consulta.
- Búsqueda.
- Filtros.
- Edición.
- Detalle.
- PDF.
- Versiones.
- Estados.
- Archivado.
- Localización.
- Integración con M03.
- Documentos de ingreso.
- Documentos de salida.
- Trazabilidad histórica.

### Revisiones cruzadas

Comprueba qué sucede cuando:

- Se cambia de almacén durante una operación.
- Se cambia de piso.
- Se actualiza la página.
- Se cierra y abre sesión.
- Se modifica una zona ocupada.
- Se registra una salida parcial.
- Se reubica mercancía.
- Se modifica un expediente.
- Se navega M06 → M03 → M06.
- Falla una solicitud HTTP.
- Llegan respuestas asíncronas fuera de orden.
- Dos usuarios modifican datos simultáneamente.

---

# 11. AUDITORÍA DE REGLAS DE NEGOCIO

No es suficiente que los botones funcionen.

Para cada operación identifica:

1. Quién puede ejecutarla.
2. Qué datos requiere.
3. Qué condiciones previas deben cumplirse.
4. Qué registros modifica.
5. Qué reglas físicas y documentales protege.
6. Qué sucede ante un error.
7. Cómo se garantiza la atomicidad.
8. Qué se audita.
9. Cómo se recupera su resultado.
10. Qué sucede si dos usuarios actúan simultáneamente.

### Reglas esenciales

- Sin estiba válida no se permite registrar mercancía.
- No se puede ocupar dos veces una celda de manera incompatible.
- No se puede modificar arbitrariamente una zona ocupada.
- Las salidas deben afectar correctamente cantidades y espacios.
- Las reubicaciones deben liberar origen y ocupar destino.
- La localización GPS no modifica el inventario.
- La ocupación permanente debe seguir visible.
- La documentación debe reflejar los movimientos reales.
- Las operaciones fallidas no deben generar registros parciales.

Busca también contradicciones que no hayan sido mencionadas expresamente.

---

# 12. AUDITORÍA DE LAS PRUEBAS ANTERIORES

Revisa todas las suites Playwright relacionadas con M03 y M06.

No des por válidos sus resultados históricos sin analizar qué comprobaron realmente.

Investiga especialmente las pruebas que:

- Modificaron estados internos de React.
- Usaron `window.__m03`.
- Verificaron únicamente elementos visibles.
- Comprobaron solamente códigos HTTP.
- No verificaron persistencia.
- No ejecutaron el flujo completo.
- Utilizaron dimensiones fijas incorrectas.
- Omitieron pruebas de concurrencia.
- Omitieron comprobaciones de geometría.
- Ignoraron CSS y tamaños de pantalla.
- Declararon éxito después de una simulación.

Corrige estas pruebas y añade los casos ausentes.

**No modifiques los criterios de aceptación únicamente para conseguir un reporte favorable.**

---

# 13. HERRAMIENTA EXCLUSIVA DE PRUEBAS: PLAYWRIGHT

Todas las pruebas funcionales, E2E, de integración y de regresión deben utilizar exclusivamente Playwright.

Puedes utilizar consultas SQL de solo lectura y herramientas de diagnóstico para analizar PostgreSQL o los procesos del sistema.

Estas herramientas no sustituyen la validación funcional.

Para probar endpoints utiliza `APIRequestContext` de Playwright.

### Debes utilizar:

- Chromium.
- Interacciones reales de mouse.
- Interacciones reales de teclado.
- Navegación real.
- Formularios reales.
- Eventos de red capturados por Playwright.
- Assertions.
- Capturas.
- Trazas.
- Informes HTML.
- Mediciones geométricas cuando corresponda.

### No está permitido:

- Simular clics mediante funciones internas React.
- Modificar estados con `page.evaluate()`.
- Usar Selenium o Cypress.
- Sustituir las pruebas Playwright por `requests` o `urllib`.
- Declarar pruebas aprobadas sin assertions.
- Considerar una captura aislada como evidencia suficiente.
- Preparar datos incorrectos para conseguir que apruebe el escenario.

`page.evaluate()` puede utilizarse para inspeccionar de manera no destructiva dimensiones, estilos y posiciones.

---

# 14. MATRIZ MÍNIMA DE PRUEBAS PLAYWRIGHT

## Grupo A — Inventario y localización

P01. Registrar mercancía en zona válida.

P02. Rechazar ingreso sin zona de estiba.

P03. Rechazar ingreso en pasillo.

P04. Recuperar ocupaciones después de F5.

P05. Localizar mercancía desde Control de Ingresos.

P06. Localizar la misma mercancía desde M06.

P07. Comprobar que el GPS muestra la zona CAD correspondiente.

P08. Comprobar límites físicos de la zona.

P09. Comprobar ocupación permanente y resaltado temporal.

P10. Cerrar GPS sin ocultar mercancía.

P11. Cambiar almacén y regresar.

P12. Cambiar piso y regresar.

## Grupo B — Salidas

P13. Abrir salida parcial.

P14. Comprobar que aparece el mapa contextual.

P15. Seleccionar cuadrantes visualmente.

P16. Sincronizar selección gráfica con listado de códigos.

P17. Desmarcar cuadrantes.

P18. Verificar previsualización de espacios restantes.

P19. Rechazar cantidades superiores al saldo.

P20. Rechazar cuadrantes ajenos al movimiento.

P21. Registrar salida parcial válida.

P22. Verificar saldo restante.

P23. Verificar espacios liberados.

P24. Recargar y confirmar persistencia.

P25. Consultar el cambio desde M06.

P26. Registrar salida total.

P27. Comprobar liberación completa.

P28. Verificar documento e historial correspondientes.

## Grupo C — Reubicación

P29. Reubicar dentro del mismo piso.

P30. Reubicar hacia otro piso con estiba válida.

P31. Rechazar destino sin estiba.

P32. Rechazar destino ocupado.

P33. Comprobar liberación del origen.

P34. Comprobar ocupación del destino.

P35. Verificar persistencia.

P36. Localizar desde M06 después de reubicar.

## Grupo D — CAD

P37. Crear zona.

P38. Editar geometría.

P39. Agregar celdas libres.

P40. Liberar celdas libres.

P41. Proteger celdas ocupadas.

P42. Intentar eliminar zona ocupada.

P43. Deshacer y rehacer.

P44. Guardar y recuperar plano.

P45. Cambiar entre pisos.

P46. Validar coincidencia entre CAD y backend.

## Grupo E — M06 y CSS

P47. Confirmar eliminación total de KPI del apartado M06.

P48. Verificar distribución de filtros.

P49. Verificar tabla documental.

P50. Registrar expediente.

P51. Editar expediente.

P52. Abrir detalle.

P53. Consultar PDF.

P54. Consultar versiones.

P55. Archivar conforme a las reglas existentes.

P56. Navegar desde M06 hacia M03.

P57. Comprobar ubicación CAD y GPS.

P58. Volver a M06 sin perder contexto.

## Grupo F — Visualización responsive

P59. Resolución 1920 × 1080.

P60. Resolución 1366 × 768.

P61. Resolución 1280 × 720.

P62. Resolución 1024 × 768.

P63. Resolución 768 × 1024.

P64. Resolución 390 × 844.

P65. Resolución 360 × 800.

Verifica en cada resolución:

- Ausencia de desbordamiento global.
- Visibilidad de controles.
- Legibilidad.
- Modales.
- Formularios.
- Tablas.
- Mapas.
- Paneles laterales.
- Scroll.
- Navegación.
- Ausencia de solapamientos.

## Grupo G — Integridad y regresión

P66. Salida parcial sin alterar otro movimiento.

P67. Reubicación sin duplicar ocupaciones.

P68. Intentos concurrentes sobre un mismo cuadrante.

P69. Errores de API sin confirmación falsa.

P70. Recuperación después de F5.

P71. Verificación de permisos.

P72. Integración documental posterior a una salida.

P73. Integridad de zonas ocupadas.

P74. Consistencia de almacén y piso entre componentes.

P75. Verificación de que las correcciones no afectaron el ajuste automático del mapa.

Esta matriz es mínima. Amplíala según los hallazgos obtenidos.

---

# 15. CRITERIOS DE ACEPTACIÓN DE LAS PRUEBAS

Cada prueba funcional importante debe comprobar:

1. Estado inicial.
2. Acción real.
3. Resultado de la API.
4. Cambios persistidos.
5. Resultado visual.
6. Comportamiento después de recargar.
7. Ausencia de alteraciones indebidas.

### Para mapas

No basta con comprobar que aparecen celdas.

Verifica:

- Posición física.
- Almacén.
- Piso.
- Zona.
- Cantidad de cuadrantes.
- Color y estado cuando sea relevante.
- Correspondencia entre códigos y geometría.
- Consistencia con la respuesta de la API.

### Para salidas

No basta con verificar el saldo.

Comprueba también los cuadrantes que quedaron libres y los que permanecieron ocupados.

### Para M06

No basta con verificar que se visualiza una tabla.

Comprueba que el módulo no contiene KPI, que sus controles son accesibles y que sus vínculos operativos funcionan.

---

# 16. PROTECCIÓN DE POSTGRESQL

No realices nuevas limpiezas ni modificaciones destructivas sobre los datos existentes sin mi autorización expresa.

Antes de cualquier procedimiento potencialmente destructivo:

1. Identifica el entorno.
2. Verifica el respaldo.
3. Identifica las tablas afectadas.
4. Previsualiza los registros.
5. Presenta el impacto.
6. Solicita autorización.

Utiliza un entorno aislado para pruebas que creen, modifiquen o eliminen registros.

No modifiques movimientos reales ni cuadrantes históricos para conseguir que una prueba apruebe.

No alteres migraciones históricas ya aplicadas indiscriminadamente.

---

# 17. METODOLOGÍA DE IMPLEMENTACIÓN

Trabaja en fases.

### Fase 1 — Auditoría

Revisa el código, la documentación y las pruebas anteriores.

Identifica todos los hallazgos y sus dependencias.

### Fase 2 — Reproducción

Reproduce los errores mediante Playwright.

Obtén capturas, respuestas y evidencias.

### Fase 3 — Diagnóstico

Determina la causa raíz de cada problema.

No confundas síntomas visuales con defectos de persistencia.

### Fase 4 — Corrección

Implementa cambios coherentes en frontend, backend, estilos, contratos y persistencia, según corresponda.

### Fase 5 — Validación puntual

Repite exactamente el escenario que fallaba.

### Fase 6 — Regresión

Ejecuta nuevamente la suite integral.

### Fase 7 — Documentación

Actualiza los registros de hallazgos, trazabilidad, estado de implementación y continuidad.

### Fase 8 — Entrega

Presenta los resultados y evidencias.

No declares una fase terminada si sus criterios de aceptación no se cumplen.

---

# 18. DOCUMENTACIÓN OBLIGATORIA

Actualiza según corresponda:

- `registro-hallazgos.md`.
- `estado-implementacion.md`.
- `HANDOFF.md`.
- `matriz-trazabilidad.md`.
- Especificaciones funcionales afectadas.
- Documentación técnica de M03 y M06.
- Documentación de pruebas.

Registra la diferencia entre:

- Requisito solicitado.
- Funcionalidad implementada.
- Funcionalidad validada.
- Funcionalidad pendiente.
- Funcionalidad expresamente retirada.

Esta última categoría debe incluir los KPI de M06.

---

# 19. INFORME FINAL OBLIGATORIO

Al finalizar entrega:

**A. Auditoría general**
- Problemas conocidos.
- Problemas nuevos encontrados.
- Causas raíz.
- Riesgos de arquitectura.
- Inconsistencias funcionales.

**B. Implementación**
- Archivos modificados.
- Funciones corregidas.
- Componentes añadidos.
- Componentes eliminados.
- Cambios CSS.
- Contratos y migraciones necesarios.

**C. M03**
- Estado del CAD.
- Estado del inventario.
- Estado de reubicaciones.
- Estado de salidas parciales.
- Estado de salidas totales.
- Estado del GPS.
- Protección de zonas ocupadas.

**D. M06**
- Confirmación de ausencia de KPI.
- Estado de los formularios.
- Estado del listado.
- Estado documental.
- Integración con M03.
- Visualización responsive.

**E. Playwright**
- Cantidad de escenarios diseñados.
- Cantidad ejecutada.
- Aprobados.
- Fallidos.
- Bloqueados.
- No ejecutados.
- Capturas.
- Trazas.
- Informe HTML.

**F. Integridad**
- Estado de PostgreSQL.
- Registros modificados en entornos autorizados.
- Verificación de persistencia.
- Ausencia de operaciones destructivas no autorizadas.

**G. Pendientes**
- Problemas no resueltos.
- Razones.
- Acciones necesarias.
- Decisiones que requieren autorización.

---

# 20. CRITERIOS FINALES PARA CONSIDERAR LA IMPLEMENTACIÓN COMPLETA

No declares el trabajo terminado hasta comprobar que:

1. M06 no contiene ningún KPI descartado.
2. La localización GPS muestra correctamente mercancía y zonas CAD.
3. La ocupación permanente es independiente del resaltado temporal.
4. El modal de salida parcial permite seleccionar cuadrantes visualmente.
5. Los códigos y el mapa permanecen sincronizados.
6. Las salidas parciales actualizan cantidades y ocupaciones correctamente.
7. Las salidas totales liberan la ocupación restante.
8. Las reubicaciones funcionan entre zonas y pisos válidos.
9. Las celdas ocupadas están protegidas en CAD.
10. La edición y liberación de zonas son persistentes.
11. M03 y M06 muestran información coherente.
12. Las interfaces funcionan en distintas resoluciones.
13. Las reglas de negocio están protegidas desde el backend.
14. No existen regresiones conocidas sin documentar.
15. Playwright demuestra los resultados reales, no solamente la existencia de botones o mensajes de éxito.

---

# 21. INSTRUCCIÓN FINAL

**Procede con la auditoría integral, reproducción de defectos, implementación de correcciones y validación funcional completa.**

No quiero que te limites a resolver únicamente las capturas actuales.

Revisa todo lo implementado previamente porque todavía estoy encontrando errores que deberían haberse detectado durante las pruebas.

Tienes autonomía para analizar las dependencias y determinar la solución técnica más adecuada, conservando la arquitectura y las funcionalidades válidas.

No realices operaciones destructivas sobre PostgreSQL sin autorización.

No restaures funcionalidades retiradas, especialmente los KPI de M06.

Utiliza exclusivamente Playwright para las pruebas y entrega evidencia real de los resultados.

**Una funcionalidad no debe considerarse terminada porque se implementó: debe considerarse terminada únicamente cuando funciona correctamente, respeta las reglas de negocio, mantiene la persistencia y supera las pruebas reales de extremo a extremo.**

No declares el trabajo finalizado ni realices el push definitivo hasta completar las verificaciones y presentar un informe con resultados reales. Si existe una prueba bloqueada o un problema pendiente, indícalo claramente en lugar de afirmar que todo está solucionado.