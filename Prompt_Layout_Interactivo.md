# Layout interactivo de almacenes — explicación y prompt de implementación

Versión: 1.0. Fecha: 2026-10-07. Alcance exclusivo: M03, layout y ubicación operativa de mercancías.

## 1. Resultado del análisis

Revisión estática del código disponible en los dos paquetes locales. No se ejecutaron las aplicaciones ni se verificó su comportamiento en un teléfono real. Las siguientes observaciones describen código encontrado; las secciones posteriores especifican el comportamiento objetivo.

| Aspecto | Evidencia encontrada | Decisión para esta implementación |
|---|---|---|
| Marcado sencillo | La referencia PHP tiene celdas seleccionables, panel de datos y modo de pintura. | Conservar la sencillez de tocar una ubicación y actuar sobre ella. |
| Estados | Maneja `libre`, `parcial`, `lleno` y `vacio`; este último se presenta como no habilitado o tránsito. | Distinguir ocupación de disponibilidad; evitar que “vacío” signifique a la vez libre y bloqueado. |
| Distribución | Filas, subfilas, sectores y tamaños visuales están definidos en constantes y reglas por almacén. | Generar la distribución a partir de medidas y geometrías persistidas, sin almacenes codificados. |
| Uso táctil | La pintura PHP utiliza `mousedown`, `mouseenter` y `mouseup`; seleccionar utiliza `click`. | Implementar gestos táctiles explícitos. No asumir que esos eventos cubren arrastre y zoom móvil. |
| Guardado | La pintura cambia la pantalla antes de guardar; el fragmento revisado no comprueba `response.ok`. | Mostrar estado pendiente y confirmar solo tras respuesta válida; recuperar la selección ante error. |
| Historial | Liberar o marcar libre limpia datos asociados; la sincronización masiva registra un resumen. | Conservar operaciones y trazabilidad por ubicación, sin borrar la historia del producto. |
| Editor actual | El proyecto de layout contiene contorno, polígonos, rectángulos, cotas, capas, rejilla y deshacer/rehacer. | Extender esa base; separar herramientas de diseño y operaciones. |
| Arquitectura actual | Web Next.js, API NestJS y PostgreSQL; autenticación local. | Mantener esta base. La referencia PHP orienta la interacción, no implica cambiar el lenguaje del proyecto. |
| Ocupaciones actuales | Se dibujan rectángulos dentro de zonas y se registra mercancía, ingreso, cantidad y unidad. | Incorporar selección por celdas y detalle táctil; reutilizar datos compatibles. |
| Alta de almacenes | La configuración guarda sobre el almacén activo si existe; en esa pantalla no se observa un modo separado para crear otro. | Añadir “Crear almacén” siempre accesible según permisos, independiente del almacén seleccionado. |
| Versiones | El mapa consulta el plano publicado. La publicación protege ubicaciones con existencias; las ocupaciones de zona están ligadas a versiones. | Verificar y resolver continuidad de todas las ocupaciones al publicar, para que ninguna desaparezca del mapa. |
| Geometría | El servicio de ocupaciones comprueba cuatro vértices y área, pero eso por sí solo no garantiza un rectángulo. La contención revisa vértices. | Validar también lados, cruces, límites y huecos; cubrir zonas cóncavas. |
| Concurrencia | Se observa control de versión al actualizar y consulta previa de solapamientos al crear. | Evitar carreras entre dos altas simultáneas mediante bloqueo transaccional o restricciones equivalentes. |
| Migraciones | El README indica ejecutar hasta la etapa 3, mientras ocupaciones tiene una etapa 4. | Corregir instrucciones y probar instalación completa desde una base vacía. |

Fuentes de revisión: `almacenes.php`, `src/Services/CeldaService.php`, `src/Repositories/CeldaRepository.php`; en el proyecto objetivo, `README.md`, las páginas de configuración y mapa, `editor-plano/herramientas.tsx`, `editor-plano/lienzo.tsx`, `ocupaciones.servicio.ts`, `ocupaciones.controller.ts`, `planos.servicio.ts` y `04_ocupaciones.sql`.

## 2. Cómo funcionará el apartado

El usuario entrará al resumen del depósito y verá sus almacenes reales, la ocupación registrada y las alertas que requieren atención. Si todavía no tiene almacenes, verá una explicación breve y el botón “Crear almacén”, sin cifras ni mapas inventados.

Creará un almacén indicando su nombre. Podrá completar sus medidas en ese momento o guardar un borrador y hacerlo después. Para dibujar y publicar necesitará medidas reales: largo y ancho, o un contorno con coordenadas y cotas válidas. Dirección, descripción, capacidades y otros datos estarán en “Más información”, sin frenar el registro inicial.

En “Diseñar almacén” verá un lienzo a escala. Podrá empezar con un rectángulo de medidas exactas, modificarlo para representar una forma irregular y delimitar zonas, pasillos, puertas, muros y espacios que no admiten mercancía. Cada piso tendrá su propio contorno y elevación. El segundo piso no será una capa de mercancía sobre el primero: será un nivel independiente que se puede seleccionar.

Dentro de una zona habilitada podrá generar una cuadrícula de cuadrados físicos. Elegirá el lado de cada celda y verá cuántas caben antes de confirmar. Los cuadrados se verán como píxeles, pero representarán medidas reales: cambiar el zoom no cambiará su tamaño físico ni su identificación. La rejilla que ayuda a dibujar y las celdas donde se ubica mercancía serán conceptos separados.

En “Operar mapa” tocará una celda para ver su estado, productos y movimientos. Podrá seleccionar varias celdas y registrar una misma ocupación sobre ellas, indicando la cantidad total una sola vez. También podrá retirar mercancía, trasladarla o bloquear un espacio, según sus permisos. Cada operación se validará y guardará; los colores cambiarán como consecuencia del registro y no reemplazarán los datos.

En teléfono el mapa ocupará la mayor parte de la pantalla. El detalle aparecerá en un panel inferior y las acciones principales estarán al alcance del pulgar. Un modo servirá para navegar y otro para seleccionar; pellizcar hará zoom sin pintar celdas. Siempre habrá alternativas mediante botones y una lista de ubicaciones.

## 3. Prompt listo para el agente

Copia desde “Inicio del prompt” hasta “Fin del prompt”, o entrega este archivo completo al agente.

---

### Inicio del prompt

Actúa como arquitecto y desarrollador full-stack senior. Continúa el proyecto existente implementando exclusivamente el layout interactivo del módulo M03 y sus dependencias indispensables. Lee primero las instrucciones del repositorio y la documentación incremental. No implementes otros módulos por arrastre de un prompt anterior.

#### A. Mandato y reglas

1. Construye funcionalidad real, conectada a API y PostgreSQL local en Docker. Mantén la autenticación local del proyecto; las credenciales se validan en el servidor contra la base de datos, nunca mediante acceso directo del navegador a PostgreSQL.
2. Conserva Next.js, NestJS y TypeScript donde ya están implantados. Usa un monolito modular: presentación, casos de uso, dominio e infraestructura, con límites entre diseño geométrico y operación de mercancías. No introduzcas microservicios ni reescribas el sistema en PHP por usarlo como referencia de interacción.
3. No actives Google, Supabase ni servicios de nube en esta etapa. Conserva posibilidades de adaptación futura sin dependencias obligatorias nuevas.
4. Variables, métodos, tablas y archivos nuevos deben tener nombres profesionales descriptivos en español, sin tildes ni ñ en identificadores: `almacenes`, `niveles_almacen`, `celdas_ubicacion`, `registrarOcupacion`, `ancho_metros`. La interfaz sí debe tener español correctamente acentuado. Mantén nombres técnicos exigidos por frameworks. Migra nombres heredados de forma compatible y documentada; no rompas datos ni contratos para traducirlos.
5. No incluyas registros ficticios, almacenes precargados, productos inventados, usuarios de demostración ni métricas aleatorias. No uses arrays ni localStorage como base de datos de negocio. Los estados vacíos deben ser reales. Las constantes técnicas y opciones de interfaz son admisibles; cualquier catálogo inicial debe estar justificado y documentado. Las pruebas automatizadas pueden crear datos efímeros en una base aislada, nunca en el entorno operativo.
6. La documentación funcional nueva describirá el sistema por su función, sin marcas ni nombres de aplicaciones anteriores. Consulta referencias solo para seleccionar comportamientos útiles. No copies sus datos, secretos, credenciales ni supuestos comerciales.
7. Trabaja por incrementos completos. No afirmes que una función está implementada si solo existe el botón, la pantalla, la tabla o un resultado simulado. No prometas ausencia absoluta de errores: demuestra lo que verificaste y expón los límites pendientes.

#### B. Análisis antes de modificar

Inspecciona rutas, componentes, API, permisos, migraciones, geometría, sesiones y auditoría. Entrega y guarda un análisis breve con las categorías “existe y verificado”, “existe pero incompleto”, “falta” y “decisión propuesta”. Distingue revisión estática de ejecución comprobada.

Revisa especialmente:

- Alta de un segundo almacén cuando ya existe uno activo.
- Separación entre borrador y versión publicada; compatibilidad con ocupaciones existentes.
- Diferencia entre rejilla de dibujo y celdas operativas persistentes.
- Ausencia de identidad estable si elementos o ubicaciones se regeneran.
- Validaciones geométricas ante concavidad, huecos, figuras coincidentes y bordes compartidos.
- Dos operadores intentando ocupar la misma celda simultáneamente.
- Borrado físico de ocupaciones, pérdida de historial y operaciones masivas sin detalle.
- Control de permisos en el servidor y aislamiento entre organizaciones y almacenes.
- Errores HTTP que la interfaz interpreta como éxito; edición optimista sin recuperación.
- Migraciones omitidas por las instrucciones de instalación.

Resuelve decisiones técnicas reversibles y documenta los supuestos. Consulta únicamente si una ambigüedad cambia sustancialmente el negocio o amenaza datos existentes. Continúa las partes independientes mientras exista un bloqueo concreto.

#### C. Pantallas y navegación

| Apartado | Contenido y acciones |
|---|---|
| Resumen | Selector de almacén, estado del plano, ocupación por superficie válida, celdas disponibles, bloqueos y actividad reciente real; accesos a mapa y configuración. |
| Almacenes | Listado, crear, editar datos, abrir mapa y archivar cuando las dependencias lo permitan. |
| Crear almacén | Nombre obligatorio; medidas visibles, opcionales para borrador; código generado por servidor sin duplicados y editable si procede; sección avanzada contraída. |
| Configuración | Datos, dimensiones, niveles, zonas, cuadrículas, reglas y permisos disponibles. |
| Diseñar almacén | Lienzo, dimensiones, selección, dibujo, propiedades, capas, validación, guardar borrador y publicar. |
| Operar mapa | Plano publicado, pisos, búsqueda, filtros, leyenda, celdas y acciones sobre mercancías. |
| Detalle de ubicación | Código, medidas, zona, disponibilidad, ocupaciones, cantidad y movimientos; acciones permitidas. |
| Historial | Filtros por almacén, nivel, ubicación, usuario, operación y fecha; detalle de cambios. |
| Notificaciones | Panel persistente de sucesos relevantes, no leídas, marcar leída y enlace al objeto autorizado. |

No alteres la numeración global de módulos. Mantén fuera de alcance el CRUD de los módulos pendientes.

#### D. Alta progresiva y editor de espacio físico

- Permite crear un borrador solo con nombre. No inventes dimensiones. Antes de publicar exige medidas válidas y al menos un espacio operativo utilizable.
- Ofrece “Rectangular” y “Dibujar contorno”. La primera opción pide largo y ancho; la segunda permite puntos y cotas editables. El contorno es la fuente geométrica de verdad y sus dimensiones envolventes se calculan; evita dos juegos de medidas contradictorios.
- La altura puede quedar desconocida en un plano 2D. No calcules volumen ni valides apilamiento sin altura/capacidad registrada. Solicita esos datos cuando una operación los necesite.
- Soporta planta baja, segundo piso y entrepisos mediante niveles independientes, nombre, elevación real y contorno propio. No presupongas altura estándar. Una representación 2D con selección de niveles es suficiente; no se requiere motor CAD o 3D completo.
- Herramientas: seleccionar, desplazar, rectángulo, polígono, editar vértices, medir, ajustar a rejilla, acercar/alejar, encajar vista, deshacer/rehacer y cancelar.
- Incluye controles visibles para finalizar un contorno; no dependas de Enter, doble clic o botón derecho.
- Permite zonas de almacenamiento, recepción y despacho, pasillos, accesos, muros y huecos. No precargues zonas: se crean por acción del usuario. Los objetos estructurales y pasillos no admiten ocupación.
- Guardar borrador y publicar son acciones distintas. Marca cambios pendientes y previene su pérdida al salir. Deshacer una edición local no elimina operaciones ya confirmadas: estas se corrigen mediante movimientos trazables.
- Publica con validación de geometría, relaciones, permisos y dependencias. El servidor vuelve a validar en la transacción; una validación previa del cliente no basta.

#### E. Cuadrícula operativa

Cada zona habilitada podrá tener una cuadrícula parametrizada por origen, orientación y lado de celda en metros. Muestra una previsualización con cantidad de celdas y superficie antes de crearla. Aplica límites de tamaño y cantidad documentados para evitar renderizados y solicitudes descontrolados.

- Genera celdas únicamente contenidas completamente en la zona, dentro del piso y fuera de obstáculos. En la primera versión deja el remanente de borde sin celda, mostrándolo como superficie no asignada. No atribuyas a una celda recortada el área de un cuadrado completo.
- Permite dejar celdas fuera de uso sin borrar su identidad ni su historial.
- Cada celda tiene UUID estable y código legible único en su contexto. No uses la posición del array, el color ni coordenadas de pantalla como identidad.
- Mantén coordenadas físicas separadas de zoom y desplazamiento. Guarda unidades y precisión; admite coma decimal en formularios españoles y normaliza al enviar a la API.
- Cambiar resolución, origen, orientación, contorno o medidas exige una nueva propuesta de distribución. Si existen ocupaciones, presenta el impacto y bloquea cambios incompatibles. Nunca remapees mercancía de manera silenciosa.
- Un producto puede ocupar varias celdas; varias ocupaciones pueden compartir una celda solo si una política explícita y la capacidad lo permiten. Para la primera versión adopta una ocupación activa exclusiva por celda y registra la limitación.
- Una ocupación multicelda almacena su cantidad total una sola vez. No multipliques cantidad por número de celdas. Registra distribución por celda únicamente si el usuario la especifica y se valida su suma.

#### F. Estados y operaciones

Separa dos dimensiones:

| Dimensión | Valores | Regla |
|---|---|---|
| Disponibilidad | habilitada, bloqueada, inhabilitada | Controla si admite nuevas ocupaciones. Bloquear exige motivo. |
| Ocupación | libre, parcial, llena | Libre se deriva de ausencia de ocupaciones activas. Parcial/llena se deriva de una capacidad compatible o se declara como evaluación visual explícita si no existe esa capacidad. |

No equipares cantidad de cajas con superficie ni muestres un porcentaje de capacidad si falta su denominador. Una celda bloqueada con mercancía debe mostrar ambos estados y permitir acciones de retiro autorizadas. Inhabilitar o quitar una ubicación ocupada requiere resolver primero sus dependencias.

Flujo principal:

1. Abrir almacén y nivel publicado.
2. Tocar celda o activar selección múltiple.
3. Ver ubicaciones seleccionadas, disponibilidad, superficie y conflictos.
4. Elegir “Ubicar mercancía”, completar identificación real, cantidad y unidad; cliente, lote, referencia de ingreso y observaciones según necesidad, sin exigir arriendo ni fechas comerciales no definidas.
5. Revisar cantidad total y destinos; confirmar una sola operación.
6. Guardar en transacción; actualizar mapa, resumen, historial y notificación de éxito tras confirmación del servidor.

Añade retirar parcialmente, retirar totalmente, trasladar y corregir datos con motivo. Trasladar debe liberar origen y ocupar destino atómicamente; evita duplicar existencias ante reintentos. Retirar no borra el registro histórico. No implementes aquí contabilidad, facturación, alquileres ni el inventario integral de otros módulos.

El cambio visual por pintura debe representar una operación permitida. Marcar ocupado requiere identificación real de mercancía; pintar libre sobre celdas ocupadas abre retiro con confirmación. Bloquear en lote requiere motivo. La selección por pincel es una previsualización local; “Aplicar” envía un lote atómico con conteo y detalle de conflictos. No guardes una petición por cada píxel atravesado.

#### G. Interacción en computadora y teléfono

- Computadora: selección individual, arrastre en modo de selección, pincel explícito, panel lateral y atajos opcionales.
- Teléfono: mapa amplio, panel inferior que no tape la selección, botones principales de al menos 44 × 44 píxeles CSS, controles para zoom y volver a centrar.
- Modos visibles “Navegar” y “Seleccionar”. En navegar, un dedo desplaza y un toque sin desplazamiento consulta; en seleccionar, tocar suma o resta celdas y arrastrar selecciona solo si se activó el pincel.
- Usa Pointer Events, captura/liberación y tratamiento de `pointercancel`. Diferencia toque, arrastre y multitáctil. Al empezar un pellizco, cancela cualquier pintura pendiente; nunca aplica una operación.
- Si las celdas son demasiado pequeñas para elegir con precisión, acerca la vista o abre un selector ampliado. No amplíes zonas táctiles superpuestas que elijan celdas ambiguas.
- Dibujo móvil mediante puntos y botón “Finalizar”; edición precisa con campos numéricos además de arrastre.
- Búsqueda por producto, referencia y código de ubicación; enfoca el resultado y cambia de nivel con indicación visible.
- Incluye alternativa en lista, navegación por teclado y nombres accesibles. Los estados combinan color, texto o icono; temas claro y oscuro legibles.
- Sin conexión: muestra el estado, permite consultar lo ya cargado indicando antigüedad y no presenta escrituras como guardadas. No añadas sincronización offline silenciosa en esta versión.

#### H. Modelo de datos y consistencia

Adapta el esquema existente mediante migraciones incrementales. No crees tablas paralelas que dupliquen almacenes, zonas o mercancías ya representadas. Propuesta conceptual:

| Entidad | Campos esenciales y tipos |
|---|---|
| Almacén | `id UUID`, `organizacion_id UUID`, `codigo TEXT`, `nombre TEXT`, `descripcion TEXT NULL`, `estado TEXT` restringido. |
| Nivel | `id UUID`, `almacen_id UUID`, `nombre TEXT`, `elevacion_metros NUMERIC`, `altura_metros NUMERIC NULL`. |
| Versión de plano | `id UUID`, `almacen_id UUID`, `numero INTEGER`, `estado TEXT`, `publicado_en TIMESTAMPTZ NULL`. |
| Geometría de nivel | `version_plano_id UUID`, `nivel_id UUID`, `contorno JSONB` con esquema validado y unidades documentadas. |
| Zona y elementos | Identidad estable, nivel, tipo, geometría por versión, propiedades estructurales y disponibilidad. |
| Cuadrícula | `id UUID`, `zona_id UUID`, `origen_x_metros NUMERIC`, `origen_y_metros NUMERIC`, `lado_celda_metros NUMERIC`, `rotacion_grados NUMERIC`. |
| Celda | Identidad estable, cuadrícula, fila/columna `INTEGER`, código, disponibilidad y representación geométrica por versión. |
| Ocupación | `id UUID`, referencia de mercancía real, `cantidad NUMERIC(18,3)`, unidad, estado activo/cerrado y trazabilidad. |
| Ocupación-celda | Relación con celdas, vigencia y asignación parcial de cantidad solo si se utiliza reparto explícito. |
| Movimiento | Tipo, origen/destino, cantidad, motivo, actor y `ocurrido_en TIMESTAMPTZ`. |
| Auditoría | Actor, organización, acción, entidad, cambios antes/después, fecha y correlación. |
| Notificación | Evento, destinatario, contenido seguro, enlace autorizado y `leida_en TIMESTAMPTZ NULL`. |

Usa UUID, claves foráneas coherentes por organización/almacén/nivel, unicidad de códigos, valores positivos y precisión explícita. Para coordenadas propone `NUMERIC(14,4)` o justifica una alternativa; evita usar flotantes para cantidades acumuladas. Fechas persistidas con zona temporal y visualización en `America/Lima`. Añade `version_registro INTEGER` para concurrencia donde corresponda.

Las ocupaciones deben seguir identificando espacios físicos a través de nuevas versiones de plano. Al publicar, reconcilia identidades y representaciones en una transacción; bloquea si alguna ocupación queda fuera o pierde destino. No ligues su visibilidad exclusivamente a IDs de dibujo desechables.

Valida pertenencia completa a polígonos, exclusión de huecos, auto-intersección, área positiva y solapamientos, incluyendo polígonos idénticos. Compartir borde puede ser válido; compartir área depende de la regla de ocupación. La validación del servidor es autoritativa.

Para lotes y movimientos, bloquea filas de celdas en orden estable o aplica una estrategia equivalente demostrable. Añade idempotencia por operación, control de versión y errores de conflicto recuperables. Ni una consulta previa sin bloqueo ni deshabilitar el botón evita una carrera entre usuarios.

#### I. Permisos, notificaciones y auditoría

Distingue consultar, configurar, publicar, operar, corregir y auditar. Enforce permisos en API y consultas, no solo ocultando botones. El usuario solo puede ver almacenes autorizados; notificaciones y auditoría respetan el mismo alcance.

Registra todos los cambios persistidos: almacenes, medidas, niveles, contornos, zonas, cuadrículas, celdas, disponibilidad, ocupaciones, movimientos y publicación. Para lotes, guarda una cabecera de operación y cambios individuales. Incluye antes/después reales, actor, fecha y motivo cuando proceda. Las operaciones confirmadas y su auditoría se guardan atómicamente. No registres contraseñas, tokens ni secretos.

No es necesario auditar cada movimiento del cursor, zoom o selección local. Los intentos rechazados y errores de seguridad pueden quedar en un registro separado: no deben presentarse como cambios de negocio confirmados. Protege la auditoría contra modificación por usuarios operativos y documenta que un administrador de infraestructura conserva privilegios especiales.

Ofrece avisos breves de guardado y errores recuperables; errores de formulario junto al campo. Persiste notificaciones relevantes como publicación, bloqueo, traslado o incidencia, evitando una notificación por celda de un lote. Genera eventos de notificación de forma transaccional y deduplicable para que un fallo de entrega no pierda el evento ni duplique el movimiento.

#### J. Documentación incremental obligatoria

Actualiza los documentos existentes en lugar de crear versiones contradictorias. No reordenes los módulos del documento maestro. Agrega una entrada de cambio fechada que indique que M03 continúa primero y que esta entrega añade edición física más marcado por celdas.

| Documento | Actualización requerida |
|---|---|
| `analisis-previo.md` | Estado comprobado, brechas, alcance, supuestos y decisiones antes de programar. |
| `diseno-layout.md` | Flujo, medidas, pisos, geometría, celdas, disponibilidad/ocupación y gestos por dispositivo. |
| `casos-uso-layout.md` | Flujos principales, alternativos, excepciones y permisos. |
| `registro-hallazgos.md` | Problemas descubiertos, evidencia, impacto, solución o bloqueo. |
| `matriz-trazabilidad.md` | Requisito → interfaz → API → datos → prueba → estado. |
| `cobertura-auditoria.md` | Operaciones, entidades cubiertas, antes/después, lotes y exclusiones justificadas. |
| `estado-implementacion.md` | Completado y verificado, incompleto, pendiente y siguiente incremento. |
| `guia-ejecucion-local.md` | Variables sin secretos, Docker, migraciones completas, arranque, pruebas, respaldo y recuperación. |

Documenta contratos API, tipos, errores y migraciones. Si descubres un caso no previsto, evalúa su impacto, adopta una solución conservadora y registra la decisión; consulta si requiere cambiar una regla de negocio. No declares una función verificada sin indicar la comprobación realizada.

#### K. Orden de trabajo y criterios de aceptación

Implementa en este orden, manteniendo cada incremento ejecutable:

1. Análisis, contratos y correcciones de persistencia necesarias.
2. Alta progresiva de varios almacenes y resumen real.
3. Contornos, medidas, niveles, zonas y publicación segura.
4. Generación de celdas y selección táctil/desktop.
5. Ocupaciones, retiros, traslados y cambios de disponibilidad.
6. Auditoría, notificaciones, accesibilidad y pruebas integrales, incorporando su infraestructura desde los incrementos anteriores.

Verificaciones mínimas:

- Instalación desde base vacía y actualización sobre datos existentes, sin eliminar registros.
- Crear primer y segundo almacén; recuperar ambos tras recargar y reiniciar servicios.
- Borrador incompleto permitido; publicación sin medidas válidas rechazada.
- Plano irregular, huecos, piso elevado, zonas y cuadrícula con remanentes de borde correctos.
- Zoom no cambia coordenadas físicas; mover el mapa no altera estados.
- Selección y dibujo en anchos móviles, teclado y emulación táctil; indicar si falta prueba en dispositivo real.
- Cantidad multicelda no duplicada; retiro parcial y traslado conservan totales e historial.
- Dos usuarios sobre las mismas celdas: conflicto controlado, sin doble asignación.
- Reintento de solicitud no duplica movimiento ni notificación.
- Fallo de red o API no muestra éxito; la operación confirmada no se revierte solo en la pantalla.
- Publicar nuevo plano conserva ocupaciones; cambios incompatibles son bloqueados con detalle.
- Lote inválido no se aplica parcialmente de manera silenciosa.
- Lectura y escritura no autorizadas rechazadas por el servidor.
- Auditoría completa por cambios persistidos, incluidos lotes y correcciones.
- Temas claro/oscuro, leyendas, lista alternativa y estados vacíos sin registros inventados.

Entrega código y migraciones implementados, documentación actualizada, resultados de pruebas realmente ejecutadas, instrucciones reproducibles y limitaciones restantes. No te detengas en un plan o maqueta. No despliegues a servicios externos ni amplíes el alcance a otros módulos.

### Fin del prompt
