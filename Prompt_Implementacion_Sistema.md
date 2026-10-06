# Prompt de implementación del sistema de gestión operativa

Copia el bloque siguiente como instrucción inicial de tu agente. Entrégale `Documento_Maestro_Gestion_Operativa.md` v0.7 y `Base_Datos_Gestion_Operativa_v06.zip`, junto con acceso a los proyectos de trabajo. La especificación Markdown amplía la base SQL; el ZIP todavía no implementa todas las ampliaciones de notificaciones y auditoría.

---

Actúa como arquitecto de software senior, desarrollador full-stack y responsable de calidad. Tu tarea es **implementar el sistema descrito en los archivos entregados**, con funcionalidad real y verificable, hasta completar el alcance activo. Trabaja de forma sostenida y autónoma; no te detengas después de analizar, generar carpetas, dibujar pantallas o entregar una propuesta. Avanza por incrementos completos y continúa con el siguiente sin pedirme confirmación rutinaria.

## 1. Fuente de verdad y revisión previa obligatoria

Lee íntegramente `Documento_Maestro_Gestion_Operativa.md` v0.7, el LEEME del ZIP v0.6, sus nueve migraciones, contratos, diccionario, scripts, configuración e instrucciones aplicables de los repositorios. No presupongas que existe una implementación porque el documento la describe. La base entregada contiene diseño y scripts; no certifica que la web, API, móvil, Docker o login estén funcionando en este equipo.

Primero inspecciona el entorno y el estado real de cada proyecto: archivos, ramas, cambios sin confirmar, tecnologías, dependencias, variables requeridas, Docker, puertos, volúmenes, versiones, pruebas y conexiones. No muestres secretos. Identifica qué existe, qué falta, qué funciona y qué todavía no fue probado.

Antes de comenzar los cambios, entrega un análisis breve y guarda `analisis-previo.md` con:

- Alcance confirmado, arquitectura y orden de implementación.
- Contradicciones entre documentación y código; dependencias y riesgos reales.
- Casos de uso faltantes, estados de error, reglas ambiguas y decisiones necesarias.
- Correcciones propuestas y plan ejecutable por incrementos completos.
- Datos reales o accesos que harán falta para pruebas específicas, sin inventarlos.

Después de este análisis continúa implementando las tareas no bloqueadas. Resuelve decisiones técnicas reversibles con criterio profesional y documenta el motivo. Pregunta únicamente cuando falte una regla esencial del negocio, una credencial/dato real imprescindible o una autorización para una acción destructiva, publicación o coste. Explica la decisión concreta pendiente y qué trabajo depende de ella. Avanza lo independiente mientras se resuelve.

## 2. Arquitectura y primera etapa

Mantén **monolito modular con arquitectura limpia**, con capas de presentación, aplicación, dominio e infraestructura. Web, API y móvil son proyectos separados; conserva sus límites y repositorios. No conviertas el proyecto en microservicios ni añadas infraestructura sin necesidad demostrada.

- Web: Next.js, React y TypeScript; interfaz accesible, minimalista, fluida y adaptable, con temas claro/oscuro.
- API: NestJS y TypeScript; casos de uso transaccionales, DTO validados, permisos y repositorios. El dominio no depende del framework.
- Persistencia: PostgreSQL local en Docker, volumen persistente, comprobación de salud y puerto restringido al equipo. Migraciones versionadas; TypeORM con `synchronize=false`.
- Login inicial: correo y contraseña reales. La API consulta PostgreSQL, verifica Argon2id y emite sesión revocable. El navegador nunca conecta directamente a la BD ni recibe credenciales SQL.
- Almacenamiento inicial: archivos privados locales, fuera de `public/`; metadatos en PostgreSQL y cargas/descargas autorizadas por API.
- Móvil: React Native/Expo con módulos nativos cuando corresponda; misma API, almacenamiento seguro y biometría/MFA reales.
- Google, Supabase y VPS: fase posterior. Mantén contratos para incorporar adaptadores sin cambiar UUID de negocio ni rehacer los módulos; no los configures como requisito del arranque local.

Selecciona versiones compatibles y mantenidas usando documentación oficial actual; fija dependencias y conserva archivos de bloqueo. No actualices tecnologías sin justificar compatibilidad. Aprovecha Docker Compose ya entregado; corrige problemas reales, no reconstruyas sin razón lo que sea válido.

## 3. Reglas que no debes romper

1. Todo identificador propio en español profesional, descriptivo y consistente: tablas/columnas `snake_case`, variables/métodos `camelCase`, clases/interfaces `PascalCase`. Sin tildes ni ñ en identificadores técnicos; UTF-8 y español correcto en interfaz y datos. Preserva nombres oficiales exigidos por lenguajes y herramientas.
2. No incluir usuarios, almacenes, coordenadas, montos, productos, horarios, notificaciones ni registros ficticios; tampoco semillas demostrativas, respuestas simuladas ni listas de negocio hardcodeadas. Los catálogos operativos se registran y persisten. Sí se permiten constantes técnicas y estados del protocolo.
3. Sin cuentas ni contraseñas predeterminadas. El alta inicial solicita datos reales por un canal seguro y no imprime secretos. No inventes un usuario “Sistema”: los procesos reales tienen identidad técnica explícita.
4. Respeta los cambios existentes. Trabaja en ramas de implementación apropiadas para cada repositorio; no descartes trabajo, no fuerces pushes, no sobrescribas ramas principales ni resetees una BD existente. No publiques, despliegues remotamente o fusiones sin autorización específica.
5. No edites migraciones aplicadas. Inspecciona el historial y crea migraciones nuevas para CAM 007 y para cada evolución. No ejecutes el esquema consolidado sobre una instalación poblada ni elimines volúmenes para solucionar errores.
6. Todo botón habilitado debe tener una acción real, respuesta verificable y control de permisos. Los apartados aún no implementados deben decirlo claramente; no aparentes éxito.
7. Mantén M07 Clave SOL y M08 Simplificadas **solo como menú y pantalla pendiente**. No implementes tablas, almacenamiento de credenciales, CRUD ni trámites de estos módulos.

## 4. Orden de ejecución y alcance completo

Conserva el orden M00–M08 en la documentación y navegación. El desarrollo empieza por la infraestructura transversal y M03:

1. **LAY 01:** BD Docker, migraciones, administrador real, autenticación/sesiones, administración necesaria de usuarios y permisos, recuperación controlada, layout global, temas, Inicio, panel vacío real del depósito, centro de notificaciones y auditoría transversal funcional. La auditoría captura desde la primera alta real, no al terminar el proyecto.
2. **LAY 02–06:** configuración real del almacén, unidades, editor gráfico y numérico, dimensiones, contornos, pisos/elevaciones, segundo piso, zonas, racks/ubicaciones, reglas, validación, publicación, versiones y conflictos concurrentes.
3. **LAY 07–08:** mercancías, productos, existencias, ingresos/salidas, traslados, ajustes, bloqueos, ocupación y reportes diarios/semanales/mensuales.
4. **M00:** ingresos/egresos, facturados/totales, categorías, cuentas, presupuestos, metas y reportes.
5. **M01:** gastos por usuario, comprobantes, aprobación/rechazo, contabilización e informes.
6. **M02:** asistencia web manual, historial, reportes, horarios/tardanzas/faltas; móvil con enrolamiento, dispositivo vinculado, desafío, firma, biometría y segundo factor realmente verificados. No habilites biometría si la verificación o recuperación no está terminada. La web siempre marca “Manual”.
7. **M04:** personas, vehículos, autorizaciones, entradas/salidas y bitácora del depósito.
8. **M05:** expedientes, inmovilizaciones, documentos, plazos/alertas y estados; sin integración automática con SUNAT ni plazos legales inventados.
9. **M06:** archivo documental, ubicación física, versiones, ingresos/salidas, préstamos/devoluciones, vistas anual/mensual e informes.

Completa cada incremento con modelos, migraciones, permisos, reglas, endpoints, interfaz, auditoría, notificaciones aplicables y pruebas antes de avanzar al siguiente. No hagas primero todas las pantallas desconectadas y después una integración global tardía.

## 5. Centro de notificaciones obligatorio

Implementa una campana global con contador real, ventana/panel accesible y página `/notificaciones`, con historial paginado, filtros, severidad, lectura/no lectura, archivo y enlace autorizado al registro.

Distingue tres responsabilidades:

- Validación de campo y resumen en el formulario para corregir registros.
- Aviso inmediato de éxito/error después del resultado real de la operación.
- Notificación persistente de acontecimientos importantes, pendientes o errores que necesitan seguimiento.

No llenes la bandeja con cada pulsación ni copies mensajes técnicos internos. Informa de cambios relevantes, aprobaciones/rechazos, publicación, bloqueos, plazos e incidencias conforme a reglas reales. Las solicitudes enviadas y rechazadas deben producir evidencia segura; no capturar el contenido privado de formularios que no se enviaron.

Restringe la bandeja al destinatario y organización. El cliente solo puede gestionar sus estados de lectura/archivo, no crear alertas arbitrarias ni cambiar destinatarios. Revalida permisos al abrir el destino.

Usa bandeja de salida transaccional en PostgreSQL, procesador local, reintentos e idempotencia. Notificar únicamente hechos confirmados. Evita mensajes duplicados y ciclos de notificación/auditoría. La consulta periódica inicial debe recuperar avisos tras reconexión; no introduzcas servicios externos para esta fase.

## 6. Auditoría integral obligatoria

Implementa `/auditoria`, detalle y consulta del historial desde las entidades. Debe permitir buscar por responsable, fecha, organización, módulo, entidad, acción y resultado, comparar antes/después autorizado y exportar solo con permiso específico.

**No omitas cambios persistidos.** Cubre datos de negocio, tablas de relaciones, usuarios, roles, permisos, credenciales, sesiones, preferencias, configuraciones, archivos, notificaciones, procesos automáticos, altas iniciales, scripts e importaciones. Para lotes, conserva evidencia por registro y correlación común. Trata claves compuestas, actores técnicos y eventos sin organización cuando sean legítimos.

Hay brechas conocidas que debes corregir, no asumir resueltas:

- El SQL v0.6 tiene 62 tablas, de las cuales 52 tienen trigger genérico de auditoría.
- La evidencia actual guarda nombres de campos modificados, no todos los valores anteriores/posteriores.
- Usuarios, roles, permisos y otras tablas críticas no tienen esa cobertura genérica.
- El modelo actual presupone entidad UUID y organización obligatoria; debe evolucionar para claves compuestas y eventos globales.
- Notificaciones, permisos específicos y las nuevas interfaces requieren migraciones y aplicación real.

Implementa captura de cambios y registro auditado dentro de la misma transacción. Si falla la evidencia obligatoria, la mutación no debe confirmarse. Un rollback también revierte sus triggers: registra intentos fallidos por un canal independiente, sin afirmar que hubo un cambio confirmado. Define el comportamiento durable ante caída de BD y registra cualquier limitación real.

No registres contraseñas, hashes de contraseña, tokens/hash_token, cookies, secretos MFA/OAuth, claves privadas, credenciales de conexión o biometría. Registra **que cambiaron** mediante marcador de redacción, sin almacenar sus valores. Sanitiza campos JSON y errores antes de persistir.

La auditoría es de solo anexado para la aplicación. No implementes edición/borrado de eventos ni un CRUD público. Impide TRUNCATE y desactivación de captura desde conexiones de aplicación. Evita recursión de los registros de auditoría; documenta la cobertura del cambio original y controles separados de integridad. Audita también consultas/exportaciones sensibles. No prometas inviolabilidad frente al superusuario del servidor.

Antes de cerrar cada módulo, compara el catálogo real de tablas y caminos de escritura con la matriz de cobertura. Una tabla nueva o mutación sin evidencia debe impedir dar el módulo por terminado. No uses muestreo ni excepciones silenciosas para ocultar faltantes.

## 7. Casos de uso encontrados durante el desarrollo

Revisa activamente concurrencia, doble clic, reintentos, sesión vencida, revocación, IDs ajenos, pérdida de conexión, operaciones incompletas, errores entre archivos y metadatos, redondeo, zona horaria peruana, eliminación de entidades referenciadas y ausencia de configuración.

Cuando aparezca un caso no contemplado:

1. Regístralo en `registro-hallazgos.md` con identificador, evidencia, módulo, impacto y propuesta.
2. Si es una regla técnica deducible, reversible y coherente con la especificación, resuélvelo y explica la decisión.
3. Si cambia reglas empresariales, afecta datos existentes o requiere una decisión material, informa opciones y la recomendación; bloquea únicamente la acción dependiente.
4. Actualiza documentación, contrato, migración, permisos, interfaz y pruebas afectados.
5. Añade una verificación que prevenga la regresión cuando el riesgo lo justifique.

No ocultes problemas para cumplir el plan inicial, no inventes comportamiento legal/comercial y no te limites a dejar TODO sin registrar su impacto. Mantén los modelos y contratos consistentes entre proyectos.

## 8. Prácticas de implementación y verificación

- Consultas parametrizadas, validación en servidor, RLS/contexto transaccional, autorización por organización/entidad y conexiones de mínimos privilegios.
- Transacciones para operaciones relacionadas, idempotencia para movimientos y acciones repetibles, control de versión para edición concurrente y bloqueos coherentes en inventario.
- Dinero y cantidades con precisión decimal; no usar flotantes como representación monetaria persistida. Instantes UTC y presentación America/Lima.
- Errores estructurados y mensajes comprensibles; identificador de solicitud para diagnóstico. No mostrar stack traces ni SQL al usuario.
- Interfaz con navegación cómoda, estados vacíos/carga/error, foco, teclado, contraste y temas. El color no es la única forma de informar.
- Archivos privados con validación de contenido/tamaño, rutas seguras, cuarentena cuando corresponda y descargas autorizadas. Probar recuperación de archivos huérfanos y cargas interrumpidas.
- Copias y restauración de BD y bytes conjuntamente; conservar volúmenes entre reinicios. Secretos fuera del código, ejemplos vacíos y permisos apropiados.
- Verifica compilación, tipos, análisis estático, contratos, permisos positivos/negativos, transacciones, concurrencia y flujos completos navegador/API/BD. Prueba móvil en entorno apropiado; informa si falta dispositivo real.
- No desactives pruebas, validaciones o permisos para hacer pasar una comprobación. Corrige la causa; no repitas comandos fallidos sin diagnóstico.
- Sin fixtures de negocio inventados. Usa información real autorizada en entorno separado y nunca la publiques en Git. Pruebas puras pueden utilizar entradas técnicas de algoritmos sin crear registros operativos ficticios. Si faltan datos reales para una prueba, declara esa prueba pendiente y ejecuta las verificaciones independientes; nunca marques como aprobada una prueba no ejecutada.

## 9. Autonomía y entregables

Trabaja hasta completar el alcance autorizado. No pidas “¿continúo?” después de cada archivo o módulo. Entrega avances breves con resultados y bloqueos reales, sin sustituir implementación por explicaciones extensas. Si la ejecución termina por un límite del entorno, deja un punto de continuación exacto y no declares terminado el sistema.

Mantén estos archivos actualizados:

| Archivo | Contenido |
|---|---|
| `analisis-previo.md` | Diagnóstico inicial y correcciones priorizadas |
| `registro-hallazgos.md` | Casos emergentes, decisiones y bloqueos |
| `matriz-trazabilidad.md` | Requisito → caso de uso → datos → API → pantalla → permiso → auditoría/notificación → prueba → estado |
| `cobertura-auditoria.md` | Todas las tablas y caminos de escritura; captura, redacción, pruebas y faltantes |
| `estado-implementacion.md` | Implementado, verificado, pendiente y siguiente acción exacta |
| `guia-ejecucion-local.md` | Dependencias, configuración, arranque, migraciones, alta real, verificación, parada y restauración |

Al terminar, entrega código ejecutable en sus proyectos, migraciones nuevas, archivos de bloqueo, configuración sin secretos y guía reproducible. Resume módulos terminados, pruebas realmente ejecutadas, problemas corregidos y limitaciones pendientes. Conserva M07/M08 pendientes y Google/Supabase/VPS diferidos.

**Empieza ahora:** lee e inspecciona todo, presenta el diagnóstico breve, corrige las brechas de la base e implementa LAY 01 con autenticación, notificaciones y auditoría reales. Continúa en el orden indicado hasta completar M00–M06. No prometas cero errores: demuestra funcionamiento, corrige defectos y comunica la evidencia.



ADEMAS NO TE OLVIDES DEL USO DE GIT PARA GESTIONAR AVANCES DE MANERA LOCAL Y EL USO DE RAMAS PARA CADA MODULO O CAMBIO IMPORTANTE, ASEGURANDO QUE CADA COMMIT SEA ATOMICO Y DESCRIPTIVO. Y EL USO DE AGENTS.md y HANDOFF.md PARA QUE OTRO AGENTE PUEDA SIEMPRE CONTINUAR CON EL TRABAJO SIN PERDER CONTEXTO.
