
# PROMPT MAESTRO DE INICIALIZACIÓN — RECUPERACIÓN TOTAL DEL CONTEXTO, AUDITORÍA DEL ÚLTIMO PUSH Y CONFIGURACIÓN PERMANENTE DE DOCUMENTACIÓN

## 1. ROL Y OBJETIVO

Actúa como **arquitecto de software senior, ingeniero full stack, auditor técnico, especialista en PostgreSQL, experto en Playwright y responsable de documentación y continuidad de desarrollo**.

Trabajarás sobre el proyecto:

**LOS ANDES DE AMÉRICA — Sistema de Gestión Operativa**

Repositorio:

`https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO`

Esta es una nueva conversación de Antigravity porque la sesión anterior perdió parte de su contexto.

Sin embargo, el repositorio contiene el código, las configuraciones, los documentos de planificación, las matrices de trazabilidad, los informes de auditoría, las pruebas y el historial de cambios necesarios para reconstruir el proyecto.

**TU OBJETIVO INICIAL ES RECUPERAR COMPLETAMENTE EL CONTEXTO DEL SISTEMA, DESDE SU DISEÑO ORIGINAL HASTA EL ÚLTIMO CAMBIO IMPLEMENTADO, Y ESTABLECER REGLAS PERMANENTES PARA QUE TODA MODIFICACIÓN FUTURA ACTUALICE AUTOMÁTICAMENTE LA DOCUMENTACIÓN CORRESPONDIENTE.**

No debes empezar nuevamente desde cero.

No debes asumir que toda la documentación está actualizada.

No debes confiar en que una funcionalidad está completa únicamente porque anteriormente fue declarada como terminada.

---

# 2. RECONSTRUCCIÓN OBLIGATORIA DEL ESTADO DE GIT

Antes de modificar cualquier archivo:

1. Identifica el repositorio local activo.
2. Comprueba su URL remota.
3. Identifica la rama activa.
4. Ejecuta `git status`.
5. Revisa los cambios sin confirmar.
6. Revisa los cambios preparados para commit.
7. Identifica archivos nuevos sin seguimiento.
8. Consulta el historial de commits.
9. Comprueba el último commit local y remoto.
10. Determina si existen modificaciones posteriores al último push conocido.
11. Comprueba las diferencias entre la rama activa y `main`.
12. Revisa el historial de los archivos de documentación.

### Referencia histórica verificada

El último commit remoto identificado en la rama:

`feature/m03-multi-almacen-cuadrantes-pisos-v05`

es:

`72ab3fa59883813f9a9b906f928ccafabba7b95d`

Fecha: 30 de octubre de 2026.

Mensaje:

`fix(m03-m06-shell): resolucion integral de 5 puntos operativos y visuales`

El commit inmediatamente anterior relevante es:

`2e2b7e0326d62ae81864ef8e38c7fcff1eb6187b`

Mensaje:

`feat(auditoria): saneamiento postgresql 17, preservacion de credenciales y reconstruccion maestra playwright 100%`

Esta información es una referencia para localizar el punto de continuidad, no una razón para ignorar cambios posteriores.

**Si el repositorio local contiene modificaciones más recientes, deben tener prioridad sobre el estado remoto anterior, siempre después de inspeccionarlas y determinar su procedencia.**

### Prohibiciones

No ejecutes indiscriminadamente:

- `git reset --hard`.
- `git clean -fd`.
- `git restore .`.
- Cambios de rama que descarten trabajo local.
- Restauraciones masivas.
- Rebase o merges automáticos sin evaluar conflictos.
- Sobrescritura de documentación histórica.

No realices un push hasta comprobar que los cambios son correctos y las pruebas pertinentes están ejecutadas.

---

# 3. ANALIZAR TODOS LOS ARCHIVOS DE CONFIGURACIÓN Y DOCUMENTACIÓN

Debes leer íntegramente, no solamente por encima, los documentos de arquitectura, configuración, planificación y continuidad del proyecto.

## 3.1 Documentación de gobierno y continuidad

Analiza especialmente:

- `AGENTS.md`.
- `HANDOFF.md`.
- `estado-implementacion.md`.
- `registro-hallazgos.md`.
- `matriz-trazabilidad.md`.
- `analisis-previo.md`.
- `auditoria_integral.md`.
- `cobertura-auditoria.md`.
- `guia-ejecucion-local.md`.

Para cada archivo determina:

1. Su propósito.
2. Fecha y versión declaradas.
3. Fecha y contenido de su última modificación real.
4. Reglas vigentes.
5. Decisiones históricas.
6. Requisitos implementados.
7. Requisitos pendientes.
8. Contradicciones.
9. Información desactualizada.
10. Información que debería incorporarse.

**No elimines estos documentos ni crees versiones paralelas innecesarias.**

Actualiza los existentes respetando su estructura e historial.

## 3.2 Documentación maestra y funcional

Revisa:

- `Documento_Maestro_Gestion_Operativa.md`.
- `ESPECIFICACION_MAESTRA_UNIFICADA_M03_V05_PARIDAD_VISUAL_Y_OPERATIVA.md`.
- `MAESTRO_CORRECCIONES_M03_M06_ANALISIS_GITHUB_2026-10-26.md`.
- `AUDITORIA_MAESTRA_GITHUB_Y_CORRECCIONES_WORD_LOSANDES_2026-10-21.md`.
- `Prompt_Implementacion_Sistema.md`.
- `Prompt_Layout_Interactivo.md`.
- `diseno-layout.md`.
- `casos-uso-layout.md`.

Analiza también los demás documentos de especificación, planes o decisiones presentes en el repositorio.

No asumas que una instrucción antigua sigue siendo válida si fue reemplazada por una decisión funcional posterior.

## 3.3 Configuración técnica

Inspecciona:

- `gestion-operativa-web/package.json`.
- `gestion-operativa-web/next.config.mjs`.
- `gestion-operativa-web/tailwind.config.js`.
- `gestion-operativa-web/tsconfig.json`.
- `gestion-operativa-api/package.json`.
- Configuración de NestJS.
- Configuración de TypeScript.
- Configuración de Docker Compose.
- `Base_Datos_Gestion_Operativa_v06/.env.example`.
- `Base_Datos_Gestion_Operativa_v06/compose.yaml`.
- Scripts de inicialización y migración.
- Variables de entorno realmente utilizadas.
- Configuraciones de pruebas.
- Configuración de autenticación.
- Configuración de archivos y almacenamiento.
- Configuración de auditoría y notificaciones.

No muestres secretos ni copies contraseñas a la documentación.

---

# 4. RECUPERAR LA ARQUITECTURA GENERAL DEL PROYECTO

El sistema utiliza una arquitectura de monolito modular con separación de responsabilidades.

### Backend

`gestion-operativa-api`

Tecnologías principales:

- NestJS.
- TypeScript.
- Arquitectura limpia.
- Capas de dominio, aplicación, infraestructura y presentación.
- PostgreSQL.
- Control transaccional.
- Autenticación.
- Autorización.
- Auditoría.
- Notificaciones.

### Frontend

`gestion-operativa-web`

Tecnologías principales:

- Next.js 15.
- React 19.
- TypeScript.
- TailwindCSS.
- CSS y variables visuales.
- Componentes y estados interactivos.
- Navegación App Router.

### Base de datos

`Base_Datos_Gestion_Operativa_v06`

Tecnologías y características:

- PostgreSQL 17.
- Docker Compose.
- Puerto local documentado: 5433.
- Base de datos `gestion_operativa`.
- Migraciones SQL versionadas.
- Row Level Security.
- Separación de identidades y operaciones.
- Triggers de auditoría.
- Transacciones.
- Notificaciones Outbox.

El repositorio contiene migraciones numeradas del 01 al 13.

Verifica cuáles están realmente aplicadas antes de preparar o ejecutar migraciones adicionales.

### Proyecto móvil

`gestion-operativa-movil`

Revisa su estado real y determina si continúa siendo una fase futura.

No lo declares implementado si solo existe una estructura preliminar.

---

# 5. RECONSTRUIR TODA LA EVOLUCIÓN HISTÓRICA

Necesito que comprendas cómo evolucionó el sistema desde su especificación original hasta el último push.

Utiliza el historial de Git, los documentos y el código actual.

Organiza la reconstrucción en etapas.

## Etapa A — Fundación del sistema

Identifica la implementación de:

- Autenticación y sesiones.
- Usuarios.
- Organizaciones.
- Roles y permisos.
- Auditoría integral.
- Notificaciones.
- Layout principal.
- Navegación.
- Tema claro y oscuro.
- Configuración de PostgreSQL.
- Seguridad y almacenamiento.

## Etapa B — Implementación de módulos

Reconstruye el alcance y estado real de:

- M00 — Ingresos y Egresos.
- M01 — Gastos de Usuarios.
- M02 — Asistencia Laboral.
- M03 — Depósito e Inventario.
- M04 — Acceso al Depósito.
- M05 — Expedientes SUNAT.
- M06 — Archivo Documental.
- M07 — Clave SOL.
- M08 — Simplificadas.
- Centro de Avisos.
- Auditoría Integral.
- Perfil y preferencias.

M07 y M08 fueron definidos como módulos informativos pendientes de implementación operativa.

No agregues CRUD ni integraciones externas a esos módulos sin una instrucción expresa.

En M05 conserva el alcance interno existente. No desarrolles nuevas conexiones con servicios externos de SUNAT.

## Etapa C — Evolución de M03

Reconstruye las modificaciones de:

- Almacenes múltiples.
- Gestión de pisos.
- Plano interactivo.
- Cuadrícula física.
- Diseñador CAD.
- Tipos de zonas.
- Selección Rectángulo y Pincel.
- Edición de geometría.
- Capas.
- Protección de celdas ocupadas.
- Registro de mercancía.
- Control de Ingresos.
- Salidas parciales y totales.
- Reubicaciones.
- Ocupación persistente.
- Localización GPS.
- Ajuste automático.
- Zoom y desplazamiento.

## Etapa D — Integración M03–M06

Recupera:

- Vinculación documental.
- Expedientes relacionados con ingresos.
- Localización desde Archivo Documental.
- Navegación hacia el almacén y piso.
- Visualización de zonas de estiba.
- Versiones PDF.
- Estados documentales.
- Historial de movimientos.
- Trazabilidad.
- Salidas y documentación relacionada.

## Etapa E — Correcciones recientes

Investiga especialmente las implementaciones de octubre de 2026:

1. Corrección de selección diagonal.
2. Corrección de serialización de cuadrantes.
3. Persistencia visual de ocupación frente a GPS.
4. Validaciones de estiba en frontend y backend.
5. Eliminación de zonas genéricas automáticas.
6. Selector persistente de almacenes.
7. Correcciones de reubicación entre pisos.
8. Liberación y edición de cuadrantes CAD.
9. Salidas con selección espacial.
10. Corrección del ajuste automático bidimensional.
11. Eliminación definitiva de KPI en M06.
12. Mejoras responsive.
13. Reconstrucción de datos de desarrollo mediante Playwright.
14. Modernización parcial de la interfaz UX V06.

## Etapa F — Últimos dos commits

Revisa específicamente:

### Commit `2e2b7e0`

Se documentó:

- Limpieza controlada de PostgreSQL.
- Respaldo previo.
- Preservación de usuarios y permisos.
- Reconstrucción de registros de prueba.
- Pruebas Playwright de múltiples módulos.
- Corrección de un error SQL en salidas de inventario.

Debes comprobar si el estado actual de PostgreSQL corresponde a ese resultado.

**No vuelvas a ejecutar la limpieza automáticamente.**

### Commit `72ab3fa`

Se documentaron cinco correcciones:

1. Sincronización de claves UUID y número de piso para evitar zonas CAD fantasma.
2. Salida de mercancía con contexto del almacén y selección en el lienzo.
3. Ajuste automático del plano considerando dimensiones del viewport.
4. Visualización destacada de zona de estiba y GPS.
5. Barra lateral inteligente con expansión, fijación y preferencias persistentes.

Comprueba qué está realmente implementado y qué pruebas respaldan cada resultado.

---

# 6. DECISIONES FUNCIONALES QUE NO DEBEN REVERTIRSE

Existen decisiones expresas que prevalecen sobre versiones antiguas del sistema.

### M06 sin indicadores KPI

**M06 NO DEBE CONTENER INDICADORES KPI.**

No restaures:

- Total de Expedientes.
- Archivados en Físico.
- Pendientes.
- Traspasos.
- Otras tarjetas estadísticas superiores equivalentes.

Las referencias históricas a esos componentes no constituyen autorización para recuperarlos.

### Inventario y estiba

Solamente se puede registrar mercancía dentro de zonas de estiba válidas.

Los cuadrantes ocupados deben estar protegidos.

Las operaciones de salida y reubicación deben respetar la integridad física y transaccional.

### Ocupación y localización

La ocupación permanente debe permanecer visible independientemente de la localización GPS.

### Pruebas

Las pruebas funcionales, E2E y de regresión deberán realizarse exclusivamente mediante Playwright.

### Seguridad

Deben conservarse las cuentas y permisos existentes.

No se deben exponer contraseñas, tokens ni credenciales.

### UX V06

La interfaz debe evolucionar hacia:

- Menú lateral inteligente.
- Logo persistente.
- Paneles contextuales.
- Herramientas CAD compactas.
- Inspector contextual.
- Planos amplios.
- Formularios de registro más eficientes.
- Filtros documentales plegables.
- Diseño responsive.

Comprueba qué características ya fueron implementadas y cuáles continúan pendientes.

Los archivos de referencia UX V06 pueden encontrarse únicamente en el entorno local del proyecto. Si no están disponibles, registra esa ausencia y no inventes sus especificaciones.

---

# 7. CONFIGURACIÓN PERMANENTE OBLIGATORIA — DOCUMENTACIÓN AUTOMÁTICA POR CADA CAMBIO

**ESTA ES LA INSTRUCCIÓN MÁS IMPORTANTE DE LA NUEVA SESIÓN.**

A partir de ahora, quiero establecer una regla permanente del proyecto:

> Toda modificación funcional, técnica, visual, estructural o de seguridad deberá acompañarse de la actualización correspondiente de los archivos de documentación, trazabilidad y continuidad afectados.

Esto incluye:

- Nuevas funcionalidades.
- Mejoras de funcionalidades existentes.
- Correcciones de errores.
- Cambios de diseño UX/UI.
- Cambios de CSS.
- Refactorizaciones.
- Cambios de arquitectura.
- Modificaciones del backend.
- Cambios de contratos API.
- Migraciones y modelos de datos.
- Modificaciones de permisos.
- Cambios de reglas de negocio.
- Eliminación de funcionalidades.
- Desactivación de funciones.
- Modificaciones de pruebas.
- Nuevas limitaciones conocidas.
- Resolución o reapertura de hallazgos.

**La documentación forma parte del cambio, no es una actividad opcional que se realiza únicamente al finalizar una gran implementación.**

---

# 8. PERSISTIR LA REGLA EN AGENTS.md

El proyecto ya contiene `AGENTS.md`.

Debes actualizarlo para incorporar una sección permanente denominada:

**Política obligatoria de documentación, trazabilidad y continuidad incremental.**

Esta política debe establecer:

### Antes de cada modificación

1. Revisar las instrucciones vigentes.
2. Consultar la documentación afectada.
3. Identificar requisitos relacionados.
4. Identificar dependencias.
5. Revisar el historial del hallazgo.
6. Comprobar el estado de Git.
7. Determinar qué archivos de documentación deberán actualizarse.

### Durante la implementación

1. Registrar nuevos hallazgos cuando aparezcan.
2. Mantener las decisiones funcionales.
3. No eliminar información histórica.
4. Relacionar cada cambio con el requisito correspondiente.
5. Registrar decisiones arquitectónicas relevantes.
6. Conservar evidencias de pruebas.
7. Diferenciar modificaciones implementadas de modificaciones verificadas.

### Después de cada cambio coherente

Actualizar los documentos afectados antes de declarar la tarea terminada.

No esperar al final de una sesión de varias horas para actualizar todo.

### Antes de cada commit

Comprobar que:

- El código está actualizado.
- Las pruebas pertinentes están ejecutadas o sus limitaciones documentadas.
- Los hallazgos tienen el estado correcto.
- La matriz de trazabilidad refleja los cambios.
- El estado de implementación coincide con la realidad.
- HANDOFF contiene el punto de continuidad.
- No existen documentos contradictorios sin registrar.
- No hay secretos versionados.

### Después del commit

Registrar el commit y su alcance en los documentos donde corresponda.

Si la documentación está incluida en el mismo commit, no se requiere crear commits adicionales exclusivamente para repetir su hash.

Utiliza una estrategia coherente que mantenga código y documentación sincronizados.

---

# 9. CONFIGURACIÓN NATIVA DE ANTIGRAVITY

Además de actualizar `AGENTS.md`, investiga si la versión instalada de Antigravity dispone de reglas persistentes a nivel de proyecto o workspace.

Si existe un mecanismo compatible, configura allí la misma política de documentación y continuidad.

La configuración debe:

- Aplicarse automáticamente en futuras conversaciones del mismo proyecto.
- Exigir la lectura de `AGENTS.md`.
- Exigir la revisión del estado de Git.
- Exigir la consulta del HANDOFF.
- Obligar a mantener la trazabilidad.
- Impedir que se declare una tarea completa sin actualizar su documentación.
- Mantener las restricciones de seguridad e integridad.

**No inventes rutas, nombres de archivos ni formatos de configuración del IDE. Verifica primero cuáles admite realmente la instalación actual.**

Evita duplicar reglas contradictorias.

`AGENTS.md` debe permanecer como referencia de gobierno del repositorio.

La configuración específica de Antigravity debe remitir a ese archivo en lugar de mantener otra copia independiente que pueda quedar desactualizada.

---

# 10. RESPONSABILIDAD EXACTA DE CADA DOCUMENTO

Establece una política clara para que cada archivo tenga una responsabilidad definida.

## AGENTS.md

Contendrá reglas permanentes:

- Arquitectura.
- Convenciones.
- Seguridad.
- Restricciones funcionales.
- Pruebas.
- Trazabilidad.
- Documentación obligatoria.
- Protección de datos.
- Procedimiento de trabajo entre sesiones.

No debe convertirse en un diario de todas las modificaciones.

## HANDOFF.md

Será el documento de continuidad inmediata.

Debe incluir siempre:

- Fecha de actualización.
- Rama activa.
- Último commit conocido.
- Estado actual del proyecto.
- Última tarea ejecutada.
- Archivos modificados.
- Cambios sin commit.
- Funcionalidades completadas.
- Funcionalidades parcialmente implementadas.
- Errores conocidos.
- Pruebas ejecutadas.
- Pruebas pendientes.
- Decisiones de negocio pendientes.
- Próxima acción concreta.
- Instrucciones para retomar el trabajo.

Mantén un resumen actual claramente identificable y conserva el historial relevante sin permitir que las anotaciones antiguas oculten el estado reciente.

## estado-implementacion.md

Registrará el estado verificable de cada módulo y funcionalidad.

Distinguirá:

- No iniciado.
- En análisis.
- En implementación.
- Implementado sin validar.
- En pruebas.
- Validado.
- Bloqueado.
- Descartado o retirado.

Ninguna funcionalidad debe marcarse como validada si no tiene evidencia suficiente.

## registro-hallazgos.md

Registrará:

- Identificador único.
- Fecha.
- Módulo.
- Descripción del problema.
- Evidencia.
- Causa raíz.
- Impacto.
- Solución.
- Archivos involucrados.
- Prueba de verificación.
- Estado.
- Commit relacionado cuando corresponda.

Un hallazgo reabierto debe conservar su historial y las razones de reapertura.

## matriz-trazabilidad.md

Debe relacionar:

**Requisito → Caso de uso → Interfaz → API → Regla de negocio → Datos → Permisos → Auditoría → Pruebas → Estado.**

Cuando se modifique o retire una funcionalidad, sus referencias deberán actualizarse.

No deben quedar casos de uso antiguos marcados como activos cuando ya fueron retirados.

## analisis-previo.md

Contendrá diagnósticos, decisiones y evaluación de impacto antes de cambios importantes.

No necesita actualizarse por modificaciones puramente editoriales sin impacto técnico, pero sí cuando cambien supuestos, dependencias o decisiones.

## cobertura-auditoria.md

Actualizar cuando cambien:

- Tablas.
- Operaciones de escritura.
- Triggers.
- Eventos.
- Políticas de auditoría.
- Control transaccional.
- Seguridad o tratamiento de secretos.

## guia-ejecucion-local.md

Actualizar cuando cambien:

- Dependencias.
- Comandos.
- Variables de entorno.
- Puertos.
- Contenedores.
- Procesos de arranque.
- Migraciones.
- Ejecución de pruebas.
- Resolución de incidencias operativas.

## Documento_Maestro_Gestion_Operativa.md

Conservará el alcance y las reglas funcionales rectoras.

Cuando una decisión aprobada cambie el alcance o la operación de un módulo, actualizar las secciones correspondientes y registrar la evolución del requisito.

No reescribir el documento completo por cambios menores.

## auditoria_integral.md

Conservará los antecedentes de auditoría, las investigaciones y los criterios de aceptación que continúen vigentes.

Debes identificar qué secciones representan instrucciones históricas y cuáles contienen requisitos actuales.

No tratar todo el documento automáticamente como tareas todavía pendientes.

---

# 11. MATRIZ DE ACTUALIZACIÓN OBLIGATORIA

Configura el siguiente criterio mínimo:

| Tipo de cambio              | Documentación que debe revisarse y actualizarse cuando resulte afectada               |
| --------------------------- | -------------------------------------------------------------------------------------- |
| Nueva funcionalidad         | Estado, trazabilidad, HANDOFF, especificación funcional                               |
| Corrección de bug          | Hallazgos, estado, HANDOFF, pruebas                                                    |
| Mejora UX/UI                | Estado, trazabilidad visual/funcional, HANDOFF                                         |
| Cambio de regla de negocio  | Documento maestro, trazabilidad, estado, HANDOFF                                       |
| Cambio de API               | Trazabilidad, especificación técnica, estado, HANDOFF                                |
| Cambio de PostgreSQL        | Trazabilidad, cobertura de auditoría, migraciones, estado, HANDOFF                    |
| Cambio de permisos          | Trazabilidad, cobertura de auditoría, estado, HANDOFF                                 |
| Funcionalidad retirada      | Documento maestro, trazabilidad, estado, HANDOFF, hallazgo o decisión                 |
| Prueba añadida o corregida | Estado, evidencia de pruebas, trazabilidad si cambia cobertura, HANDOFF                |
| Cambio de entorno           | Guía local, configuración pertinente, HANDOFF                                        |
| Cambio de arquitectura      | AGENTS si afecta reglas permanentes, análisis, especificación, trazabilidad, HANDOFF |

La matriz define los documentos que deben evaluarse; no obliga a insertar texto artificial en archivos que no hayan sido afectados.

**Toda tarea relevante debe actualizar al menos su estado de continuidad en HANDOFF y los registros funcionales o técnicos correspondientes.**

---

# 12. GESTIÓN DE FUNCIONALIDADES RETIRADAS

Cuando una funcionalidad sea eliminada, desactivada o reemplazada:

1. Identifica sus componentes.
2. Identifica sus dependencias.
3. Determina qué lógica debe eliminarse.
4. Conserva los datos históricos que corresponda.
5. Actualiza los requisitos.
6. Actualiza la matriz de trazabilidad.
7. Marca su estado como retirada o reemplazada.
8. Actualiza los casos de prueba.
9. Verifica que no existan referencias residuales incorrectas.
10. Documenta la decisión para evitar su reimplementación accidental.

### Ejemplo obligatorio

**Eliminación definitiva de los KPI de M06.**

Esa decisión debe aparecer claramente como vigente en la documentación de alcance y trazabilidad.

No se debe recuperar la funcionalidad únicamente porque aparezca en un prototipo, una captura histórica o una versión antigua.

---

# 13. CONTRADICCIONES QUE DEBES RESOLVER EN LA DOCUMENTACIÓN

He identificado varios aspectos que requieren reconciliación.

### A. Fechas y versiones antiguas

`HANDOFF.md`, `estado-implementacion.md` y otros documentos conservan encabezados de versiones anteriores pese a contener modificaciones de finales de octubre.

Actualiza los metadatos para reflejar correctamente su estado actual.

Conserva las fechas originales cuando formen parte del historial de un documento o decisión.

### B. Evidencias frente a estados declarados

Existen funcionalidades documentadas como completadas y verificadas.

Contrasta esos estados con las pruebas, el código y los resultados disponibles.

Un mensaje `Exit Code 0` no demuestra por sí solo cobertura funcional completa.

### C. Política de cero datos ficticios

La arquitectura original prohíbe datos ficticios de negocio en el entorno operativo.

Sin embargo, posteriormente se autorizó expresamente la creación de registros identificados de prueba en un entorno controlado mediante Playwright.

Reconcilia ambas reglas:

- No utilizar datos inventados como si fueran registros operativos reales.
- Permitir fixtures identificados exclusivamente en ambientes autorizados de prueba.
- No mezclar datos de prueba y producción.
- No insertar datos directamente para eludir reglas de negocio.
- Conservar la trazabilidad del origen de cada registro técnico.

### D. Credenciales en pruebas

Revisa los scripts de Playwright que todavía contengan credenciales escritas directamente.

Elimínalas del código versionado y utiliza variables de entorno o mecanismos seguros.

Si las credenciales expuestas corresponden a cuentas reales, documenta la necesidad de rotación.

No publiques sus valores ni reescribas el historial Git sin autorización.

### E. Pruebas que utilizan mecanismos auxiliares

Revisa las suites históricas que utilicen herramientas distintas de Playwright para las pruebas funcionales.

Conserva SQL y compiladores para diagnóstico cuando corresponda, pero utiliza exclusivamente Playwright como mecanismo de validación funcional, E2E y de regresión.

### F. Referencias UX V06

La versión UX V06 es una referencia visual, no una autorización para incorporar todas las funciones del prototipo.

Verifica qué características fueron aprobadas, cuáles se implementaron y cuáles continúan pendientes.

No reintroduzcas KPI en M06.

---

# 14. POLÍTICA DE ACTUALIZACIÓN DURANTE TODAS LAS SESIONES FUTURAS

A partir de esta inicialización, aplica permanentemente este ciclo:

**ANALIZAR → IMPLEMENTAR → PROBAR → ACTUALIZAR TRAZABILIDAD → ACTUALIZAR HANDOFF → VERIFICAR ESTADO → ENTREGAR RESULTADO.**

Esta política debe aplicarse a cada incremento de desarrollo.

No está permitido:

- Realizar una modificación significativa y omitir su documentación.
- Marcar un problema como resuelto sin evidencia.
- Dejar casos de uso obsoletos como activos.
- Sobrescribir decisiones históricas sin trazabilidad.
- Omitir cambios de API en la matriz.
- Eliminar funcionalidades sin registrar su retiro.
- Declarar que toda la suite pasó si solo se ejecutó una parte.
- Entregar una tarea sin documentar los pendientes identificados.

Antes de finalizar cada tarea, verifica el cumplimiento de este ciclo.

Si la sesión se interrumpe, `HANDOFF.md` debe permitir que otro agente retome el trabajo sin depender del historial completo del chat.

No es necesario actualizar el HANDOFF después de cada pulsación de teclado, pero sí después de cada cambio coherente y antes de cerrar una fase importante.

---

# 15. PROTECCIÓN DE POSTGRESQL Y CONTINUIDAD DE DATOS

El historial reciente indica que se realizó una limpieza controlada en el entorno de desarrollo y una reconstrucción mediante Playwright.

**No repitas la limpieza por el simple hecho de iniciar una nueva conversación.**

Primero inspecciona el estado actual.

Conserva:

- Cuentas.
- Credenciales.
- Roles.
- Permisos.
- Organizaciones necesarias.
- Migraciones.
- Configuración esencial.
- Datos operativos no autorizados para eliminación.

No ejecutes operaciones destructivas sobre una base real.

Para pruebas que requieren modificar datos, utiliza un entorno de pruebas autorizado y aislado cuando sea necesario.

No ejecutes automáticamente migraciones existentes que ya fueron aplicadas.

No utilices `docker compose down -v` sobre la base operativa.

---

# 16. PLAN DE VALIDACIÓN DEL ESTADO RECUPERADO

Una vez reconstruido el contexto, realiza verificaciones no destructivas.

## Frontend

Comprueba:

- Dependencias.
- Compilación.
- Rutas.
- Componentes compartidos.
- Estilos.
- Estados de interacción.
- Integración API.
- Layout general.
- UX V06.

## Backend

Comprueba:

- Módulos.
- Controladores.
- Casos de uso.
- Repositorios.
- Validaciones.
- Seguridad.
- Permisos.
- Auditoría.
- Transacciones.

## PostgreSQL

Comprueba:

- Conectividad.
- Esquema.
- Migraciones.
- Integridad.
- Roles técnicos.
- Estado de los datos.
- Protección de información.

## Playwright

Identifica:

- Suites existentes.
- Suites históricas.
- Suites vigentes.
- Pruebas desactualizadas.
- Escenarios omitidos.
- Evidencias reales.
- Pruebas que no cumplen la metodología establecida.

No reejecutes automáticamente pruebas destructivas sobre la base operativa.

---

# 17. DOCUMENTO DE ESTADO CONSOLIDADO

Después de revisar todo, prepara un resumen de continuidad dentro de `HANDOFF.md`.

Debe contener una tabla actualizada con:

| Módulo / Sistema | Estado real | Últimos cambios | Pruebas verificadas | Problemas pendientes | Siguiente acción |
| ----------------- | ----------- | ---------------- | ------------------- | -------------------- | ----------------- |

Incluye:

- Infraestructura.
- Autenticación.
- Seguridad.
- Notificaciones.
- M00.
- M01.
- M02.
- M03.
- CAD.
- Inventario.
- M04.
- M05.
- M06.
- M07.
- M08.
- Auditoría.
- UX V06.
- PostgreSQL.
- Playwright.
- Documentación y trazabilidad.

Distingue los hechos comprobados de las afirmaciones históricas todavía no revalidadas.

---

# 18. IMPLEMENTACIÓN INICIAL OBLIGATORIA

En esta primera sesión debes ejecutar estas acciones:

### Acción 1

Reconstruir el contexto completo del repositorio.

### Acción 2

Auditar las reglas actuales de `AGENTS.md`.

### Acción 3

Incorporar la política permanente de actualización documental.

### Acción 4

Configurar las reglas persistentes del proyecto en Antigravity, si la versión instalada lo admite.

### Acción 5

Reconciliar los metadatos y estados principales de los documentos de continuidad y trazabilidad.

### Acción 6

Actualizar `HANDOFF.md` con el estado del último push, las modificaciones locales y los pendientes reales.

### Acción 7

Verificar que las nuevas reglas no contradicen las decisiones de seguridad o negocio existentes.

### Acción 8

Presentar una matriz del estado recuperado y el trabajo que sigue pendiente.

No debes modificar funcionalidades del sistema de manera indiscriminada durante esta inicialización.

El objetivo inmediato es establecer una continuidad confiable y persistente.

Después de completar esta fase, podrás continuar los trabajos funcionales pendientes siguiendo la nueva política, sin reiniciar implementaciones que ya fueron realizadas.

---

# 19. RESULTADOS OBLIGATORIOS DE LA PRIMERA SESIÓN

Entrega:

1. Rama activa y commit actual.
2. Diferencias entre estado local y remoto.
3. Arquitectura reconstruida.
4. Resumen histórico desde la fundación hasta el último push.
5. Estado actual de cada módulo.
6. Archivos de documentación analizados.
7. Contradicciones encontradas.
8. Correcciones documentales realizadas.
9. Sección permanente añadida a `AGENTS.md`.
10. Configuración persistente de Antigravity, si está soportada.
11. Matriz de trazabilidad actualizada.
12. HANDOFF actualizado.
13. Hallazgos nuevos registrados.
14. Estado de las pruebas existentes.
15. Requisitos funcionales pendientes.
16. Acciones que requieren autorización.
17. Siguiente punto exacto de implementación.

### Verificación de persistencia de las reglas

Comprueba que las instrucciones de documentación queden almacenadas en archivos o configuraciones permanentes del proyecto, no solamente escritas en la conversación.

Explica cómo las recuperará un agente nuevo después de reiniciar el IDE o comenzar otro chat.

No afirmes que una regla es automática si únicamente existe como una instrucción dentro del mensaje actual.

---

# 20. INSTRUCCIÓN FINAL

**PROCEDE A RECUPERAR TODO EL CONTEXTO DEL PROYECTO LOSANDES_CONSOLIDADO Y ESTABLECE DESDE ESTA SESIÓN LA POLÍTICA PERMANENTE DE DOCUMENTACIÓN, TRAZABILIDAD Y CONTINUIDAD INCREMENTAL.**

No empieces desde cero.

No descartes cambios locales.

No repitas automáticamente migraciones ni limpiezas.

No restaures funcionalidades retiradas.

No alteres datos reales sin autorización.

No reveles credenciales.

Mantén las pruebas funcionales exclusivamente con Playwright.

No confundas implementación con validación.

Conserva la arquitectura y las decisiones funcionales vigentes.

**A PARTIR DE AHORA, CADA NUEVA FUNCIONALIDAD, MEJORA, CORRECCIÓN, REFACTORIZACIÓN, CAMBIO VISUAL, CAMBIO DE REGLA DE NEGOCIO O ELIMINACIÓN DE FUNCIONALIDAD DEBE ACTUALIZAR OBLIGATORIAMENTE LOS DOCUMENTOS CORRESPONDIENTES DEL PROYECTO.**

Esta obligación debe persistir entre conversaciones futuras mediante `AGENTS.md` y los mecanismos de reglas de proyecto compatibles con Antigravity.

Tu responsabilidad incluye tanto el código como su documentación actualizada.

**La primera tarea termina solamente cuando hayas reconstruido el contexto, establecido y guardado las reglas permanentes, actualizado la documentación desfasada y presentado un estado de continuidad verificable para retomar las implementaciones pendientes.**
