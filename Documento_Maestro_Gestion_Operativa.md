# Documento maestro del sistema de gestión operativa

LOS ANDES DE AMÉRICA

**Versión 0.7 · CAM 007 · 6 de octubre de 2026**

Formato maestro vigente: Markdown. Conversión íntegra del documento v0.6, con ampliaciones de notificaciones, auditoría y ejecución por agente. El Word v0.6 queda como versión anterior. El paquete SQL v0.6 conserva su estado: las ampliaciones CAM 007 requieren implementación y migraciones nuevas, no están ejecutadas por aparecer aquí.

### Definición vigente

Sistema desarrollado desde cero para integrar finanzas, gastos, asistencia, depósito, accesos, expedientes y archivo documental. Este documento define alcance, interfaces, modelos, tipos, permisos y despliegue. El paquete de base de datos asociado establece una línea base versionada para construir los módulos de manera incremental.

| Decisión | Aplicación |
| --- | --- |
| Base de datos | Primera fase: PostgreSQL 17 en Docker, sin dependencia de Supabase. Usuarios y sesiones propios. |
| Despliegue | Primera fase en localhost. VPS, Google y Supabase se integran después de estabilizar los módulos. |
| Inicio del desarrollo | M03 primero: panel de resumen, configuración y plano físico. Un apartado completo a la vez. |
| Datos | Exclusivamente información real autorizada. Sin registros ficticios, semillas demostrativas ni respuestas simuladas. |
| Experiencia | Interfaz minimalista y fluida, temas claro y oscuro, navegación por función y estados explícitos. |
| Estado de entrega | Especificación v0.7 y base SQL/Docker v0.6. Notificaciones y auditoría integral ampliadas por implementar. Login HTTP, interfaces y flujos aún requieren desarrollo y verificación. |

### Orden del documento

1 Alcance · 2 Finanzas y gastos · 3 Asistencia y acceso · 4 Depósito · 5 Expedientes y archivos · 6 Arquitectura · 7 Seguridad · 8 Modelos y tipos · 9 Web · 10 API · 11 Móvil y operación · 12 Interfaces · 13 Contratos y base de datos · 14 Entrega · 15 Control incremental.

La numeración de módulos permanece de M00 a M08. Su orden en el documento no determina el orden de ejecución. Los nombres de carpetas describen su función; el nombre comercial definitivo puede cambiar sin alterar el dominio.

## 1 Alcance y navegación global

| Módulo | Información y alcance | Etapa visible |
| --- | --- | --- |
| M00 Ingresos y egresos | Cuentas, categorías, movimientos, comprobantes, totales, facturados, presupuestos, metas y reportes. | Sprint 1 |
| M01 Gastos de usuarios | Gasto personal, categoría, comprobante, aprobación y contabilización. | Sprint 1 |
| M02 Asistencia | Entrada/salida, horarios, excepciones, tardanzas, faltas, correcciones y reportes. | Sprint 1 |
| M03 Depósito | Panel de resumen, editor de plano, pisos, zonas, ubicaciones, productos, mercancía y movimientos. | Sprint 1 |
| M04 Acceso al depósito | Personas, vehículos, autorizaciones, ingresos, salidas y bitácora. | Sprint 1 |
| M05 Expedientes SUNAT | Expediente, mercancía inmovilizada, documentos, estados, plazos y liberación. | Siguiente sprint |
| M06 Archivo documental | Catálogo, versiones digitales, ubicación física, entradas, salidas, préstamos y devoluciones. | Siguiente sprint |
| M07 Clave SOL | Botón y descripción de alcance previsto; sin almacenamiento de credenciales ni CRUD. | Pendiente |
| M08 Simplificadas | Botón y descripción de trámites DSI y liquidaciones; sin tablas ni CRUD. | Pendiente |

### Recorrido y utilidades transversales

Correo y contraseña → API verifica credenciales en PostgreSQL → sesión y membresía → Inicio con resumen y nueve accesos → módulo → operación → validación → persistencia. Configuración, usuarios, permisos, centro de notificaciones, auditoría, perfil y tema son transversales. La cabecera muestra usuario, rol y organización activa.

Módulos sin implementación muestran su etapa y “No disponible todavía”. M07 y M08 muestran “Pendiente de implementación”. No se presentan botones que aparenten guardar o reportes que aparenten funcionar.

### Regla obligatoria de datos reales

No incluir datos ficticios, aleatorios o hardcodeados en web, móvil, API, base de datos, mapas, reportes, scripts ni entornos entregados. Sin Google simulado, códigos MFA de demostración, saldos inventados, productos precargados ni cuentas de prueba. Un estado vacío invita a registrar información real; una falla muestra un error, nunca cifras sustitutas.

Se permiten constantes técnicas —rutas, estilos, nombres de campos y estados de un protocolo—, que no representan registros operativos. Catálogos, medidas, capacidades, horarios y reglas del negocio se registran por personal autorizado y se persisten. Las pruebas con datos operativos usan únicamente información real autorizada en un entorno separado.

## 1 Experiencia de usuario y configuración

| Área | Implementación de interfaz |
| --- | --- |
| Estructura | Sidebar con nueve módulos, búsqueda por función y sección activa. Menú colapsable, migas de navegación y cabecera estable. En móvil, navegación compacta y acciones prioritarias. |
| Inicio | Indicadores solo de módulos disponibles y autorizados. Cada tarjeta indica período, unidad y fuente. Sin información: “Sin registros”; sin capacidad: “Sin configurar”. |
| Listados | Búsqueda, filtros visibles, paginación del servidor, selección explícita y columnas relevantes. Detalle en panel lateral o página según complejidad. |
| Formularios | Etiquetas persistentes, campos obligatorios indicados, validación por campo, resumen del error y bloqueo de envío duplicado. Advertencia al salir con cambios pendientes. |
| Plano | Lienzo central, herramientas acotadas, capas y selector de piso. Panel de propiedades con edición numérica equivalente al arrastre. Leyenda y unidades siempre accesibles. |
| Estados | Carga, vacío, error, desconexión, acceso denegado, conflicto de versión y confirmación. Nunca mostrar éxito antes de persistir. |
| Temas | Preferencia sistema/claro/oscuro persistida por usuario. Variables CSS semánticas para fondo, superficie, texto, borde y estados. |
| Accesibilidad | Contraste objetivo 4.5:1 en texto normal y 3:1 en controles y texto grande; foco visible, teclado y reducción de movimiento. Color acompañado de texto o icono. |

### Configuraciones que se administran

Organización y almacenes; unidades y categorías; plano, niveles, zonas y ubicaciones; capacidades validadas; reglas de recepción, compatibilidad y bloqueo; turnos y tolerancias; permisos; aprobación de gastos; tipos documentales, límites de archivo y retención. Cada configuración registra responsable, versión y fecha.

Paleta propuesta: neutros claros u oscuros con acento azul. Verde para éxito, ámbar para advertencia y rojo para error. El color de una zona se conserva como información visual y nunca concede permisos. Las transiciones son breves y no interfieren con la lectura ni la operación.

## 1 Nomenclatura profesional en español

Norma obligatoria para todo desarrollo propio: nombres en español, descriptivos, consistentes y vinculados al concepto del negocio. La elección de idioma es una decisión del proyecto. No se mezclarán identificadores en inglés y español por preferencia del programador.

| Elemento | Convención | Identificadores de referencia |
| --- | --- | --- |
| Tablas y vistas | snake_case en plural; ASCII minúsculo. | movimientos_inventario; saldos_inventario |
| Columnas | snake_case, singular y significado explícito. | cantidad_disponible; fecha_creacion; almacen_id |
| Variables y propiedades | camelCase; expresar dato, unidad o condición. | cantidadDisponible; alturaLibreM; tieneCambiosPendientes |
| Métodos y casos de uso | camelCase; verbo en infinitivo y objeto de negocio. | registrarIngresoMercancia(); publicarVersionPlano() |
| Clases e interfaces | PascalCase; concepto y responsabilidad concretos. | MovimientoInventario; RepositorioMovimientosInventario |
| Constantes propias | MAYUSCULAS_CON_GUIONES_BAJOS; sin datos operativos fijos. | NOMBRE_ESQUEMA_OPERATIVO |
| Carpetas y archivos propios | kebab-case o snake_case según herramienta; misma regla por proyecto. | inventario-deposito/; registrar-ingreso-mercancia.ts |
| Funciones SQL | snake_case; verbo y objeto; parámetros p_<concepto>. | registrar_movimiento_inventario; p_organizacion_id |
| API propia y contenedores | Rutas y objetos de negocio en español; kebab-case. | /api/v1/movimientos-inventario; documentos-deposito |

### Caracteres compatibilidad y precisión

Identificadores técnicos: letras a–z, dígitos y separadores admitidos. Sin tildes, ñ, espacios ni símbolos; usar anio, tamano, razon_social y contrasena. En PostgreSQL, minúsculas sin comillas y máximo 63 bytes por identificador; evitar palabras reservadas. No truncar nombres automáticamente: revisar unicidad y significado.

La interfaz, documentación y datos reales utilizan UTF-8 y español correcto: año, tamaño y razón social. No eliminar tildes ni ñ de nombres de personas o documentos para ajustarlos al código. Los identificadores se diseñan; los datos se preservan.

Excepciones obligatorias: palabras del lenguaje, tipos PostgreSQL, propiedades de APIs externas y archivos reservados como app/, page.tsx, package.json y compose.yaml conservan sus nombres oficiales. La infraestructura adapta contratos externos al dominio. Los nombres de Google y Supabase solo se incorporarán cuando se implemente esa fase.

Evitar nombres genéricos como dato, cosa, proceso1 o gestionarTodo. Distinguir fecha de registro y de operación, existencia física y cantidad disponible, nivel del edificio y nivel de estantería. Usar unidades en nombres ambiguos y un glosario único. Estos identificadores son definiciones técnicas, no registros ficticios.

## 2 Ingresos egresos y gastos de usuarios

| Función | Interfaz y regla de implementación |
| --- | --- |
| M00 Resumen | Saldo, ingresos y egresos del período. Alternar totales/facturados con idénticos filtros; movimientos anulados excluidos de totales activos. |
| Movimientos | Listado, alta y detalle de ingreso/egreso con cuenta, categoría, fecha, monto, contraparte y comprobante. Decimal exacto; moneda PEN; anulaciones con motivo y usuario responsable. |
| Facturados | Tipo, serie, número y RUC del emisor obligatorios. Clasificación documental; no implica emisión electrónica ni validación automática ante SUNAT. |
| Planificación | Presupuestos por período/categoría y metas con aportes asociados a movimientos. Evitar contar el aporte como un segundo ingreso. |
| Reportes | Por fechas, cuenta, categoría, estado y condición facturada. Exportar solo alcance autorizado; registrar exportaciones. |
| M01 Mis gastos | Alta, edición de borrador, adjunto privado, envío, historial y filtros. Cada usuario ve sus registros; permisos explícitos amplían el alcance. |
| Aprobación | Borrador → enviado → aprobado/rechazado → contabilizado. Rechazo con motivo; aprobación independiente del solicitante. |
| Contabilización | Transacción atómica: crear un egreso M00 y vincularlo a un único gasto aprobado. Reintentar la misma solicitud devuelve el resultado persistido. |

### Entidades y reglas críticas

cuentas_financieras, categorias_financieras, movimientos_financieros, presupuestos, metas_financieras, aportes_metas; categorias_gastos, gastos_usuarios y decisiones_gastos. Documentos y sus versiones se gestionan transversalmente.

Importes numeric(18,2); nunca float para dinero. El contrato JSON transporta decimales como string. La API valida correspondencia ingreso/egreso con categoría, período, comprobante y permisos antes de escribir. La suma de aportes no excede el importe asignable del movimiento. Las decisiones quedan como eventos anexos, sin reemplazar su historia.

No se borran movimientos contables para corregirlos: se anulan con justificación y se registra la operación correcta. Los indicadores y exportaciones consultan PostgreSQL con los mismos filtros que el listado. La búsqueda por comprobante no expone documentos de otra organización.

## 3 Asistencia y acceso al depósito

| Área | Pantallas y comportamiento |
| --- | --- |
| Asistencia web | Marcar entrada/salida, historial propio, reporte por usuario y fecha, tardanzas/faltas, horarios y correcciones. El método visible y persistido es “Manual”. |
| Asistencia móvil | Sesión real → dispositivo vinculado → desafío del servidor → desbloqueo biométrico de la clave privada → segundo factor → firma y envío → validación → marca persistida. |
| Seguridad móvil | Guardar únicamente clave pública y evidencia técnica del desafío. No almacenar huellas, rostros, plantillas biométricas, códigos MFA ni claves privadas en PostgreSQL. |
| Validación | Hora del servidor, desafío de un solo uso con caducidad, intentos limitados y dispositivo revocable. Verificar firma, sujeto, acción, caducidad y segundo factor; no confiar en un booleano enviado por la aplicación. |
| Historial | Una entrada abierta por usuario. Salida posterior a entrada. Guardar método de ambas marcas y fecha laboral según turno. Correcciones con antes/después, motivo y aprobador. |
| Reportes laborales | Tardanza y ausencia calculadas con asignación vigente, turno nocturno, feriado o permiso. Sin horario válido mostrar “Sin configuración”, no una falta. |
| Acceso físico | Personas y vehículos, autorización por depósito y período, entrada/salida, presentes y bitácora. Autorización coincidente y vigente al ingresar. |
| Independencia | Asistencia y acceso físico son registros distintos. La entrada de un vehículo o visitante no genera automáticamente una marca laboral. |

### Entidades y controles

horarios_asistencia, asignaciones_horarios, excepciones_asistencia, dispositivos_vinculados, desafios_asistencia, jornadas_asistencia y correcciones_asistencia; personas_acceso, vehiculos, autorizaciones_acceso y visitas_deposito.

La API verifica dispositivo y consume desafío y marca en una transacción. M02 requiere un segundo factor real implementado localmente y firma verificada; biometría por sí sola no equivale a MFA. No depende del futuro Supabase Auth. Mientras no se implemente y pruebe el segundo factor, la marcación biométrica permanece deshabilitada.

Primera entrega móvil en línea. Sin conexión se informa que no existe confirmación; no se inventa una hora oficial. La marcación web permanece manual aunque el equipo disponga de lector biométrico.

## 4 Gestión integral del depósito

### Primer apartado que se implementará

M03 se construye antes que los demás módulos. Al entrar se abre el panel de resumen; desde él se accede al mapa, existencias, movimientos, reportes y configuración. Cada subapartado se completa con interfaz, API, persistencia y permisos antes de iniciar el siguiente.

| Subapartado | Información y funcionamiento |
| --- | --- |
| Panel de resumen | Almacén activo, mercancía, ubicaciones habilitadas, ocupación, movimientos y alertas. Período y unidad identificados; cero real diferenciado de falta de datos. |
| Configuración inicial | Crear almacén real, dimensiones, pisos y contorno. Sin mapa prediseñado. Registrar unidades, código y nombre propios de cada elemento. |
| Editor | Seleccionar, dibujar polígono/rectángulo, mover, redimensionar, rotar, alinear a cuadrícula, medir, deshacer/rehacer y editar coordenadas. Zoom/pan independientes de las medidas reales. |
| Pisos y elevaciones | Plantas 2D con elevación Z y altura libre. Representar planta baja, segundo piso, entrepiso, vacíos y escaleras. La altura de un rack se distingue del piso del edificio. |
| Zonas | Recepción, almacenamiento, inspección, inmovilización, preparación, despacho o circulación definidas por el usuario. Nombre, contorno, propósito y restricciones persistidos. |
| Ubicaciones | Identidad estable, zona, rack opcional, nivel del rack, dimensiones y capacidades. Vincular la geometría versionada con la ubicación física y el inventario. |
| Publicación | Borrador → validación → publicación. Una versión publicada por almacén; una nueva revisión conserva historia. Guardado con control de concurrencia. |
| Operación | Productos, propietarios, unidades, lotes/series y existencias por ubicación. Recepciones, salidas, traslados y ajustes justificados; informes diarios, semanales y mensuales. |

### Recorrido sin información registrada

Panel de resumen vacío → Configurar almacén → medidas reales → niveles → contorno y elementos → zonas → ubicaciones → validar → guardar → publicar → consultar mapa → registrar mercancía real. El plano puede existir antes del inventario; dibujar una ubicación nunca crea existencias.

## 4 Reglas del plano y del inventario

| Regla | Implementación prevista |
| --- | --- |
| Coordenadas | Metros como unidad canónica; X/Y de planta y Z de elevación. numeric(12,3) para cotas. Vértices en JSON con contrato versionado; no píxeles como medida física. |
| Geometría válida | API valida vértices numéricos finitos, cierre lógico del anillo, no autointersección, área positiva, contención dentro del piso y solapamientos según tipo. La BD comprueba forma básica JSON y referencias. |
| Configuración flexible | Reglas de zonas en JSON validado por clave y version_estructura. Campos nucleares normalizados; no almacenar toda la operación en JSON libre. |
| Piso y rack | niveles_edificio identifica el piso; niveles_planos almacena contorno/cotas por revisión; nivel_estanteria indica nivel interno del rack. elementos_planos vincula geometría a zona, rack o ubicación. |
| Ocupación | Indicar fórmula: ubicaciones ocupadas/activas, peso/capacidad o volumen/capacidad. Excluir circulación y áreas no aptas. Sin capacidad real: “Sin configurar”. |
| Versionado | Edición en borrador, instantánea publicada inmutable, revisión nueva para cambios. ETag/version_fila detecta edición concurrente; restaurar crea una revisión nueva. |
| Protección física | No desactivar o cambiar identidad de ubicación con existencias ni retirar su representación publicada sin resolver dependencias. Un cambio gráfico no es un traslado de mercancía. |
| Libro de inventario | asientos_inventario registra cantidades con signo por movimiento. saldos_inventario y disponibilidad_inventario calculan saldo y disponible; no hay saldo editable por formulario. |
| Concurrencia | Bloqueo transaccional de inventario por organización en la base inicial. Salida y entrada del traslado son atómicas. Idempotencia impide duplicados y rechaza una misma clave con otro contenido. |
| Inmovilización | bloqueos_inventario reduce disponibilidad. Liberar exige permiso y motivo. bloqueos_expedientes vincula el bloqueo con el expediente; conservar la historia. |

La API valida capacidad y compatibilidad bajo el mismo bloqueo transaccional que utiliza el movimiento; no basta con validar en el navegador. El esquema incorpora consistencia referencial, disponibilidad e idempotencia. Las reglas geométricas y operativas configurables requieren implementación de sus validadores en la API antes de habilitar operaciones.

## 5 Expedientes archivos y módulos pendientes

| Módulo | Interfaces y datos |
| --- | --- |
| M05 Expedientes | Listado con número, estado, responsable, fecha y próximo plazo; detalle con mercancía vinculada, actuaciones, documentos y alertas. |
| Estados y plazos | Apertura, revisión, liberación y cierre con historial de eventos. Plazos y anticipación de alertas registrados por expediente; no inventar fechas legales. |
| Mercancía | Vincular inmovilizaciones existentes o crear bloqueo y vínculo en una misma transacción. Liberación justificada; el documento no desbloquea automáticamente el inventario. |
| Adjuntos | Versiones privadas, autor, fecha, MIME, tamaño y huella SHA-256. Descarga temporal autorizada; validar archivo antes de habilitar consulta. |
| M06 Archivo | Catálogo y detalle, ubicación física, versiones digitales, ingresos, salidas, préstamos, devoluciones y traslados. |
| Vistas anual y mensual | Agrupar movimientos por período en America/Lima; filtros por tipo, clasificación, estado y responsable. El año/mes se deriva de fecha, no se duplica como dato editable. |
| Préstamos | Una salida activa por expediente documental. Fecha prevista, receptor y devolución vinculada. Informe de pendientes y vencidos. |
| M07 Clave SOL | Solo menú y pantalla “Pendiente de implementación”, con descripción corta. Sin tablas, buckets específicos, API ni CRUD. |
| M08 Simplificadas | Solo menú y pantalla “Pendiente de implementación”. Descripción de usuarios, DSI y liquidación; sin entidades ni acciones operativas. |

### Almacenamiento documental

Inicialmente los archivos binarios se guardan en una carpeta privada del servidor, fuera de public/ y del repositorio. documentos y versiones_documentos guardan metadatos; proveedor_almacenamiento identifica local o, después, supabase. La API controla cada carga y descarga. Las rutas usan identificadores; eliminación y retención son autorizadas y auditables.

La emisión electrónica y una conexión automática con SUNAT quedan fuera del alcance confirmado. Los expedientes registran información real y actuaciones autorizadas. Los plazos aplicables deben ser definidos por el responsable del proceso.

## 6 Arquitectura y tecnologías

Arquitectura elegida: monolito modular con arquitectura limpia por capas de presentación, aplicación, dominio e infraestructura. Una API agrupa los módulos; web, API y móvil son proyectos separados. Primera etapa en localhost con PostgreSQL en Docker, autenticación propia y archivos privados locales. Google, Supabase y VPS se incorporan después de estabilizar el sistema.

| Capa | Tecnología y responsabilidad |
| --- | --- |
| Web | Next.js + React + TypeScript. Tailwind y componentes accesibles. TanStack Query para estado remoto; Zustand solo para selección, zoom y edición temporal. |
| API | NestJS + TypeScript, monolito modular con arquitectura limpia por capas. Casos de uso transaccionales, validación de DTO, RBAC, geometría, archivos y reportes. TypeORM con synchronize=false; migraciones SQL como autoridad. |
| Móvil | React Native con Expo development build; biometría y claves del dispositivo mediante módulos nativos. Cliente de la misma API. |
| Identidad | Correo y contraseña propios. API consulta PostgreSQL y verifica Argon2id; sesiones opacas persistidas y revocables. Google/Supabase Auth, después. |
| Base de datos | PostgreSQL 17 en Docker para localhost. UUID, decimal exacto, transacciones, RLS y funciones controladas; esquema independiente de proveedores. |
| Archivos | Carpeta privada del servidor y metadatos en PostgreSQL; adaptador local inicial. Supabase Storage con buckets privados en una fase posterior. |
| Despliegue | Local: PostgreSQL en Docker Compose y web/API como procesos de desarrollo. Posteriormente VPS Linux, proxy HTTPS y servicios integrados. |
| Repositorios | Web, API y móvil separados. Contratos versionados publicados desde la API. Infraestructura y migraciones bajo control de versiones. |

### Flujo de ejecución

Navegador → web/API local → PostgreSQL en Docker. La API consulta el usuario, verifica el hash de contraseña y crea una sesión persistida. Para cada operación valida sesión y permisos; usa otra conexión restringida para negocio. Cargas y descargas pasan por el adaptador de almacenamiento local. El cliente nunca conecta directamente a PostgreSQL.

La integración posterior incorpora adaptadores de Google/Supabase y despliegue VPS sin cambiar UUID de negocio. Copiar datos y archivos con verificación de integridad, migrar sesiones y probar restauración antes del cambio. No es un requisito para completar y validar los módulos en localhost.

No se incorporan microservicios ni microfrontends en la base inicial. Separar por módulos dentro de la API facilita transacciones y operación; extraer un servicio solo si existe una necesidad medida de carga, aislamiento o equipo.

## 7 Roles permisos y seguridad

Matriz inicial para validar con responsables. G = gestión dentro de las acciones concedidas; L = lectura; P = propios; — = sin acceso. G no implica aprobar gastos propios ni acceso ilimitado a todos los archivos.

| Rol | 00 | 01 | 02 | 03 | 04 | 05 | 06 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Administración | G | G | G | G | G | G | G |
| Gerencia | L | G | L | L | L | L | L |
| Contabilidad | G | G | P | L | — | L | L |
| RR HH | — | P | G | — | — | — | — |
| Almacén | — | P | P | G | L | L | G |
| Seguridad | — | P | P | L | G | — | — |
| Aduanas | L | P | P | L | L | G | G |
| Colaborador | — | P | P | — | — | — | — |
| Auditoría | L | L | L | L | L | L | L |

### Modelo de autorización

membresias, roles, roles_membresias y permisos_roles residen en seguridad. Permisos técnicos: consultar, escribir, aprobar, contabilizar, publicar, configurar y exportar; alcance propios/todos. Toda consulta verifica organización, membresía activa, módulo, acción y propiedad cuando corresponde. Las restricciones adicionales por depósito se aplican en casos de uso y deben modelarse antes de delegar acceso parcial a almacenes.

operacion y seguridad son esquemas privados de PostgreSQL. ejecucion_operativa no puede leer hashes ni crear usuarios; ejecucion_autenticacion solo sirve al componente de acceso de la API. Conexiones técnicas separadas, sin superusuario ni bypass RLS. El usuario administrador de migraciones nunca es la conexión de la aplicación.

Tras verificar la sesión persistida, la API abre una transacción, asume ejecucion_operativa y establece operacion.usuario_id, organizacion_id y solicitud_id con set_config local. Usa la misma conexión hasta commit/rollback. Nunca acepta la identidad efectiva enviada por el cliente. La API es la frontera de confianza para la RLS.

### Sesiones y archivos

Sesiones opacas revocables en PostgreSQL; solo se guarda SHA-256 del token. Cookie web HttpOnly y SameSite, protección CSRF y Secure en HTTPS; excepción HTTP limitada al desarrollo localhost. Móvil en almacenamiento seguro. Revisar usuario activo, expiración, inactividad y permisos en cada operación. No exponer conexiones o secretos en NEXT_PUBLIC.

Archivos privados sin servidor estático público. La API verifica documento, organización y permiso en cada acceso. Auditoría de responsable, acción y campos cambiados sin tokens ni contraseñas. La implementación posterior de buckets mantendrá estas mismas reglas de acceso.

## 7 Acceso local e identidad estable

| Elemento | Definición e implementación |
| --- | --- |
| usuarios | id uuid estable; correo text normalizado y único; nombre_completo text; esta_activo boolean; fecha_creacion timestamptz. |
| credenciales_locales | usuario_id uuid; hash_contrasena text Argon2id; requiere_cambio boolean; intentos_fallidos integer; fecha_bloqueo_hasta y fecha_actualizacion timestamptz. Sin contraseñas en claro. |
| sesiones_usuarios | id/usuario_id uuid; hash_token text SHA-256; canal web/movil; creación, actividad, expiración y revocación timestamptz. Token aleatorio de al menos 32 bytes, nunca persistido en claro. |
| identidades_externas | usuario_id uuid; proveedor, emisor y sujeto text; fecha_vinculacion timestamptz. Vacía inicialmente. Unicidad de proveedor/emisor/sujeto; sin enlace automático por correo. |
| Ingreso | La API consulta por correo con parámetros y verifica hash Argon2id. Comprueba usuario activo, bloqueo, membresía y permisos; crea sesión. Mensaje genérico ante acceso inválido. |
| Controles | Límites de intentos por cuenta/IP, contadores concurrentes, expiración absoluta e inactividad, CSRF, cierre de sesión y revocación tras cambio de contraseña. Configuración del servidor. |
| Separación | Dos conexiones técnicas: autenticación y negocio. Solo el componente privado de acceso lee hashes. Ningún formulario, exportación ni endpoint devuelve campos secretos. |

### Interfaces y casos de uso

IniciarSesion recibe correo y contrasena; VerificarSesion devuelve perfil permitido; CerrarSesion revoca; CambiarContrasena exige reautenticación. RepositorioUsuarios, VerificadorContrasenas y GestorSesiones se implementan detrás de contratos. No hay usuario ni clave predeterminados.

### Integración posterior

Conservar seguridad.usuarios.id al añadir Google/Supabase. Exigir identidad verificada y reautenticación para vincular. Revisar migración de sesiones y recuperación; no copiar contraseñas ni asumir compatibilidad de hashes. Google no bloquea el desarrollo local.

### 7.1 Centro de notificaciones

**Requisito CAM 007:** ventana de notificaciones accesible desde cualquier pantalla, con bandeja persistente de acontecimientos importantes y retroalimentación clara de las operaciones. Es una función transversal; no cambia la numeración M00–M08 ni crea un décimo módulo de negocio.

| Interfaz | Comportamiento obligatorio |
|---|---|
| Campana de cabecera | Contador de no leídas del usuario y organización actuales; nombre accesible, foco visible y activación con teclado. |
| Ventana o panel lateral | Últimas notificaciones, estado leído/no leído, fecha local, prioridad, módulo y acción de destino. Cerrar con Escape y devolver foco. En móvil, panel de ancho completo. |
| `/notificaciones` | Historial paginado; filtros por fecha, módulo, severidad y lectura; ver detalle, marcar leída/no leída, marcar todas leídas y archivar individualmente. |
| Detalle | Mensaje comprensible, fecha, estado, entidad relacionada y acción permitida. No mostrar trazas internas, consultas SQL ni datos de terceros. |
| Formularios | Error junto al campo y resumen accesible; conservar valores válidos. No sustituir la validación del formulario por un aviso que desaparece. |
| Avisos inmediatos | Confirmación breve después de persistir; advertencia o error con acción de recuperación. Evitar inundar la bandeja con mensajes de cada pulsación. |
| Estados | Cargando, sin notificaciones, error, desconexión, acceso denegado y reconexión. Nunca presentar un contador inventado ni transformar fallo de lectura en cero. |
| Preferencias | Persistir preferencias autorizadas. Alertas críticas no se ocultan silenciosamente; no activar correo, SMS o push externo en esta primera fase. |

| Situación real | Presentación | Registro persistente |
|---|---|---|
| Registro guardado correctamente | Aviso inmediato y, si el hecho es relevante para el destinatario, bandeja | Cambio auditado; notificación según regla de negocio |
| Validación mientras se edita | Mensaje de campo y resumen | No guardar pulsaciones ni contenido incompleto; aún no existe un intento de operación enviado |
| Registro enviado y rechazado por regla de negocio | Mensaje claro con campos afectados | Evento de intento rechazado sanitizado; bandeja si requiere seguimiento |
| Error técnico al guardar o procesar | Mensaje seguro con identificador de solicitud y opción pertinente | Incidencia técnica y evento de resultado fallido; responsables reciben alerta según permiso |
| Aprobación/rechazo, publicación de plano o ajuste de inventario | Bandeja para responsables y afectados autorizados | Hecho auditado y notificación vinculada al evento |
| Plazo próximo/vencido, bloqueo o capacidad excedida | Advertencia/alerta con acceso al detalle | Evento único por condición/período configurado; resolución posterior identificable |
| Pérdida de conexión | Indicador persistente de estado local | No anunciar una notificación entregada al servidor hasta que realmente lo esté |

**Entrega confiable:** guardar el cambio, su auditoría y el evento pendiente de notificación dentro de la misma transacción de PostgreSQL. Un procesador local consume esa bandeja de salida, crea las notificaciones y sus destinatarios con idempotencia, y registra intentos/reintentos. No enviar la notificación antes del commit. Reintentar sin duplicar mensajes ni repetir la operación de negocio. El fallo del procesador no debe perder el evento ya confirmado ni deshacer arbitrariamente la operación.

El procesador puede ejecutarse junto a la API o como proceso del mismo proyecto; no exige Redis, un broker ni un servicio externo. Empezar con consulta periódica incremental; SSE es una evolución si aporta valor medido. Recuperar mensajes perdidos por reconexión consultando PostgreSQL. Configurar plazos, intervalos y umbrales; no inventar valores de negocio.

**Permisos:** cada persona ve únicamente sus entregas dentro de su organización. El servidor calcula destinatarios a partir del hecho y los permisos; el cliente no puede enviar mensajes a otros usuarios, alterar prioridades, títulos, contenido o destinatarios. Marcar leída o archivar modifica únicamente el estado del destinatario. Revalidar autorización al abrir el enlace: recibir una notificación no concede acceso permanente al registro.

Distinguir `fecha_lectura` de resolución de una alerta. Leer un aviso de mercancía inmovilizada no libera existencias. Evitar ciclos: el registro de auditoría de una notificación no genera otra notificación por defecto. Deduplicar por evento, regla y destinatario; no suprimir hechos distintos.

### 7.2 Auditoría integral

**Regla obligatoria:** todo cambio persistido en el alcance del sistema debe tener una evidencia durable y consultable. Incluye altas, modificaciones, bajas permitidas, anulaciones, restauraciones, cambios de estado, asignaciones, permisos, configuraciones, relaciones, procesos automáticos e importaciones. No basta con registrar el nombre del campo modificado.

| Apartado | Implementación requerida |
|---|---|
| Acceso global | `/auditoria` bajo permiso específico; disponible desde la navegación transversal. No aparece como módulo M09. |
| Listado | Fecha/hora, responsable humano o proceso, organización, módulo, operación, entidad, resultado e identificador de solicitud. Filtros y paginación de servidor. |
| Detalle | Identidad de la entidad, campos cambiados, valores antes/después permitidos, motivo cuando corresponde, origen y correlación de la operación. |
| Historial por registro | Acceso contextual desde el detalle de cada entidad, orden estable y diferenciación de acciones exitosas/rechazadas. |
| Exportación | Permiso separado, filtros visibles, alcance verificado, límite de volumen y auditoría de la propia exportación. En CSV neutralizar fórmulas introducidas por contenido de usuarios. |
| Integridad | Solo anexar desde mecanismos controlados. La aplicación no edita ni borra eventos. Acceso administrativo a evidencias también deja registro. |
| Vacíos y fallos | “Sin eventos” se diferencia de error o cobertura pendiente. No afirmar que un registro no tuvo cambios si no existe evidencia suficiente. |

#### Cobertura obligatoria

- Todos los módulos activos M00–M06: datos maestros, relaciones, documentos, finanzas, gastos, inventario, asistencia, accesos, expedientes y archivo.
- Usuarios, membresías, roles, permisos, activaciones/desactivaciones, credenciales, identidades externas cuando se habiliten y sesiones. Auditar cambios de contraseña y revocaciones sin almacenar sus valores secretos.
- Configuración de almacén, coordenadas, pisos, zonas, capacidades, publicaciones, revisiones/restauraciones y reglas. Auditar todo guardado efectivo; el desplazamiento del ratón y el zoom no persistidos no son cambios de base de datos.
- Versiones y bytes de archivos: cargas, validaciones, sustituciones, descargas sensibles, eliminaciones y retención; identificar documento, versión, tamaño y huella, no copiar binarios al registro de auditoría.
- Notificaciones y estados por destinatario, preferencias persistidas, trabajos automáticos y cambios técnicos persistidos relevantes. No usar muestreo que pierda mutaciones. Para alto volumen, conservar evidencia exacta agrupada por lote, con detalle por registro, sin perder atribución.
- Scripts de administración, altas iniciales, migraciones/importaciones y operaciones autorizadas fuera de la interfaz. Identificar actor técnico y motivo; no introducir un usuario ficticio para el sistema.
- Intentos rechazados, accesos denegados, fallos de autenticación, errores de validación de solicitudes enviadas y fallos técnicos con información sanitizada. Diferenciarlos de cambios confirmados.

#### Atomicidad y operación

1. Capturar mutaciones de filas mediante mecanismos de base de datos que cubran todas las tablas mutables y los distintos caminos de escritura. Complementar con eventos de aplicación para el propósito y resultado del caso de uso. Correlacionar ambos; evitar mostrarlos como operaciones de negocio duplicadas.
2. Confirmar cambio y evidencia de auditoría en la misma transacción. Si falla la escritura de auditoría obligatoria, revertir la mutación y devolver error; nunca informar éxito sin evidencia.
3. Un trigger dentro de una transacción revertida también se revierte. Los intentos fallidos requieren registro posterior al rollback por un canal independiente y controlado. Si la BD no está disponible, usar un registro local durable protegido y reconciliable; señalar explícitamente las ventanas de indisponibilidad. No existe garantía absoluta frente a la pérdida simultánea de todos los medios de almacenamiento.
4. Prohibir TRUNCATE, desactivación de triggers y escrituras de negocio con propietario/superusuario desde la aplicación. El mantenimiento privilegiado utiliza procedimientos registrados y verificables; no afirmar que una tabla local es inviolable frente al administrador del servidor.
5. Para operaciones masivas: solicitud/lote común y evidencia por cada entidad afectada. Registrar claves compuestas en JSON, no asumir que toda entidad tiene `id uuid` ni que toda acción tiene organización o usuario humano.
6. Distinguir nulidad, eliminación de un campo y ausencia de cambio. En altas, anterior nulo; en bajas, posterior nulo; cambios parciales con contrato explícito. Evitar truncar silenciosamente valores grandes: conservar diferencia completa permitida o referencia a una evidencia privada verificada.
7. Las propias tablas de auditoría no se auditan recursivamente mediante el mismo trigger. Protegerlas contra modificación y comprobar integridad/cobertura con controles separados. El acceso, exportación, archivado o mantenimiento de evidencias sí genera eventos controlados.
8. Separar auditoría de negocio, eventos de seguridad y diagnóstico técnico. Mantener correlación común y visibilidad por permisos. Cambios técnicos de sesiones, colas y entregas requieren evidencia operativa sin alimentar un ciclo infinito de auditoría sobre auditoría.

**Secretos excluidos del contenido de las evidencias:** contraseñas, hashes de contraseña, tokens de sesión/recuperación, hash_token, cookies, secretos MFA, claves privadas, credenciales SQL, claves OAuth, secretos de configuración y biometría. Registrar que el campo cambió con un marcador explícito de redacción, sin guardar el valor. No omitir el evento. Aplicar la sanitización antes de persistir, incluso en errores; cubrir nombres alternativos y campos JSON. Minimizar datos personales y restringir acceso según función.

**Conservación:** definir retención y volumen con el responsable antes de cualquier purga. Mientras no exista una política aprobada, no habilitar borrado automático de evidencias. Archivar de forma autorizada, verificable y auditable; respaldar evidencias y claves necesarias para restaurar. Alertar sobre espacio insuficiente y fallos de captura. Una huella por sí sola no impide la manipulación de un administrador: la fase de despliegue debe incorporar copias o anclajes de integridad fuera del alcance del mismo servidor.

### 7.3 Permisos transversales

La matriz M00–M06 se conserva. Los siguientes permisos específicos complementan RBAC y no se obtienen automáticamente por poder consultar cualquier módulo.

| Perfil | Notificaciones propias | Consultar auditoría | Exportar auditoría | Administrar reglas de avisos |
|---|---|---|---|---|
| Colaborador | Sí | No | No | No |
| Responsable de módulo | Sí | Solo alcance expresamente autorizado | Solo concesión explícita | Solo reglas de su alcance, si está autorizado |
| Auditoría | Sí | Lectura dentro del alcance concedido | Permiso separado | No |
| Administración | Sí | Permiso explícito dentro de su organización | Permiso separado | Sí, con trazabilidad |

Proponer permisos descriptivos `consultar_auditoria`, `exportar_auditoria` y `configurar_notificaciones`; adaptar mediante migración el CHECK/listado de acciones del esquema v0.6 o introducir un catálogo compatible. Ningún cliente decide los permisos. “Marcar mis avisos leídos” es una capacidad sobre entregas propias, no permiso general de escritura de notificaciones.

## 8 Modelos y tipos de datos

| Dominio | Entidades persistentes |
| --- | --- |
| Identidad y configuración | usuarios, credenciales_locales, sesiones_usuarios, identidades_externas; organizaciones; membresías, roles/permisos; preferencias, configuraciones, notificaciones y auditoría. |
| Documentos | documentos, versiones_documentos. Relaciones explícitas desde finanzas, gastos, movimientos, expedientes y archivo. |
| Plano | almacenes, versiones_planos, niveles_edificio, niveles_planos, zonas, estanterias, ubicaciones, elementos_planos, reglas_zonas. |
| Inventario | categorias_productos, unidades_medida, propietarios_mercancia, productos, partidas_mercancia, movimientos_inventario, asientos_inventario, bloqueos_inventario. Vistas saldos_inventario y disponibilidad_inventario. |
| Finanzas y gastos | categorias_financieras, cuentas_financieras, movimientos_financieros, presupuestos, metas_financieras, aportes_metas, categorias_gastos, gastos_usuarios, decisiones_gastos. |
| Asistencia | horarios_asistencia, asignaciones_horarios, excepciones_asistencia, dispositivos_vinculados, desafios_asistencia, jornadas_asistencia, correcciones_asistencia. |
| Acceso | personas_acceso, vehiculos, autorizaciones_acceso, visitas_deposito. |
| Expedientes | expedientes_aduaneros, actuaciones_expedientes, bloqueos_expedientes, documentos_expedientes, plazos_expedientes. |
| Archivo | ubicaciones_archivo, registros_archivo, documentos_archivo, movimientos_archivo, prestamos_archivo. |

### Relaciones y convenciones

Las tablas operativas usan UUID, organizacion_id, fecha_creacion, usuario_creacion_id y version_fila. Las FK de negocio incluyen organización para impedir cruces. Usuarios referencian seguridad.usuarios, una identidad propia estable. identidades_externas permitirá vincular proveedores después, sin sustituir las FK ni duplicar usuarios.

organizaciones identifica la empresa operativa; almacenes sus depósitos. partidas_mercancia identifica producto, propietario opcional, lote y serie, sin mezclar estas dimensiones con la ubicación. Cada asiento de inventario vincula movimiento, partida de mercancía y ubicación. La geometría se relaciona con ubicaciones estables por revisión del plano.

El diccionario completo del paquete contiene cada tabla, campo, tipo PostgreSQL, nulabilidad, valor por defecto, precisión y escala. esquema-completo.sql es la definición ejecutable de restricciones e índices. contratos-modelos.ts contiene interfaces de persistencia derivadas del esquema; no son DTO de escritura ni conceden permisos por sí mismas.

## 8 Campos variables y contratos de tipos

| Dato o variable | PostgreSQL | API y TypeScript |
| --- | --- | --- |
| id, organizacion_id, usuario_id | uuid | UUID como string validado; sin parseInt. |
| importe, importe_objetivo | numeric(18,2) | DecimalTexto; JSON string; cálculo decimal en servidor. |
| cantidad | numeric(20,6) | DecimalTexto; precisión de unidad validada. |
| elevacion_m, cota_z_m, altura_m | numeric(12,3) | DecimalTexto persistido; number solo para render temporal del lienzo. |
| volumen_unitario_m3, peso_unitario_kg | numeric con escala explícita | DecimalTexto; conversión de unidad controlada. |
| fecha_creacion, fecha_entrada, fecha_limite | timestamptz | InstanteIso8601 en UTC; presentación America/Lima. |
| fecha_gasto, fecha_laboral, fecha_documento | date | FechaLocal YYYY-MM-DD; no conversión implícita UTC. |
| hora_inicio, hora_fin | time | HoraLocal; zona_horaria en horario y día siguiente explícito. |
| tamano_bytes, version_fila | bigint | EnteroGrandeTexto; no number si puede exceder precisión JS. |
| esta_activo, requiere_lote | boolean | boolean; ausencia distinta de false. |
| estado, tipo, metodo_entrada | text con CHECK | Unión de literales en DTO; validar en runtime. |
| poligono, contorno, valor de reglas | jsonb con contrato | Tipos versionados; ningún objeto arbitrario del cliente. |
| nivelSeleccionadoId, elementosSeleccionadosIds | No persistentes | UUID \| null; UUID[]; selección del editor. |
| escalaVisual, desplazamientoX, desplazamientoY, tieneCambiosPendientes | No persistentes | number y boolean; estado UI transitorio. |
| temaActivo, filtros, estadoSolicitud | Preferencia o UI | claro \| oscuro \| sistema; filtros tipados; inactivo/cargando/correcto/error. |

Nulabilidad explícita: null significa dato no registrado o no aplicable; no usar cadenas vacías como sustituto. DTO de creación solo acepta campos editables; id, autor, organización y fechas del servidor se asignan en el backend. Zod o class-validator valida formatos y rangos, además de las restricciones de PostgreSQL.

Para actualizaciones: If-Match con version_fila; UPDATE ... WHERE id = ... AND version_fila = ...; si no modifica filas, devolver 409. Las funciones de dominio usan identificadores reales y claves de idempotencia, sin cuerpos con valores precargados.

## 9 Distribución del frontend web

| Carpeta | Responsabilidad |
| --- | --- |
| gestion-operativa-web/app/(autenticacion)/ | iniciar-sesion con correo/contraseña y cambiar-contrasena. Retorno OAuth reservado a la fase posterior. |
| app/(sistema)/ | inicio, perfil, configuracion y rutas protegidas. |
| app/(sistema)/inventario-deposito/ | panel de resumen, mapa, productos, existencias, movimientos, reportes y configuracion. |
| app/(sistema)/... | ingresos-egresos, gastos-usuarios, asistencia, acceso-deposito, expedientes-sunat y archivo-documental. |
| app/(sistema)/pendientes/ | clave-sol y simplificadas: únicamente pantallas informativas. |
| src/modulos/<funcion>/ | pantallas, componentes, consultas, operaciones, validaciones y tipos del módulo. |
| src/modulos/inventario-deposito/editor-plano/ | lienzo, herramientas, propiedades, cotas, capas, historial-edicion y validacion-geometrica. |
| src/compartido/ | componentes accesibles, navegacion, estados, formularios, tablas, cliente-api, formatos y tipos. |
| src/proveedores/ y src/estilos/ | sesion, consultas y tema; variables-tema.css, tema-claro.css y tema-oscuro.css. |
| pruebas/ | Contratos, permisos de navegación y flujos reales autorizados; sin semillas ficticias. |

### Separación del estado

La URL conserva filtros compartibles y selección de módulo. TanStack Query consulta y refresca información persistida. El estado local conserva cambios de formulario; Zustand administra exclusivamente el editor temporal. PostgreSQL es la fuente de verdad de planos, cantidades y permisos.

Componentes reutilizables: MarcoModulo, CabeceraPagina, BarraFiltros, TablaDatos, EstadoVacio, EstadoError, DialogoConfirmacion, PanelDocumentos, CampoImporte y SelectorTema. Todos los nombres propios se escriben en español y siguen la convención obligatoria de esta versión.

### Reglas de implementación

Ningún componente contiene listas operativas estáticas. Las tarjetas se calculan desde endpoints; los formularios usan catálogos persistidos. Guardar, publicar y exportar muestran progreso y resultado real. Rutas no habilitadas no llaman a endpoints inexistentes.

## 10 Distribución del backend

| Carpeta | Contenido |
| --- | --- |
| gestion-operativa-api/src/modulos/ | autenticacion, usuarios, roles-permisos, auditoria y los siete módulos activos M00–M06. |
| modulos/<funcion>/presentacion/ | controladores y dto; validación y serialización, sin reglas de inventario en el controlador. |
| modulos/<funcion>/aplicacion/ | casos-uso y transacciones: crear-almacen, guardar-borrador, publicar-plano, registrar-ingreso, trasladar-mercancia, contabilizar-gasto. |
| modulos/<funcion>/dominio/ | modelos, reglas y contratos. Validadores de polígonos, capacidad, disponibilidad, horarios y transiciones. |
| modulos/<funcion>/infraestructura/ | persistencia, entidades y repositorios; integraciones externas detrás de interfaces. |
| src/servicios-compartidos/ | almacenamiento-documentos, notificaciones y generacion-reportes. |
| src/infraestructura/base-datos/ | migraciones, contexto-transaccional, configuración del pool y verificacion-salud. |
| src/infraestructura/ | configuracion, registro-eventos, monitoreo y colas si se justifican. |
| src/compartido/ | errores, paginacion, validacion, idempotencia y tipos. |
| pruebas/ | Integración de contratos y restricciones; validación con información real autorizada. |

### Transacción y autorización

Un caso de uso verifica sesión y organización, abre transacción, asume ejecucion_operativa, configura identidad local y valida la acción. Luego bloquea recursos, valida reglas, persiste, audita y confirma. Un fallo revierte todo. El cliente no decide el usuario responsable ni el método biométrico.

Las entidades TypeORM corresponden a tablas; los modelos de dominio no dependen del ORM. Prohibido synchronize=true en entornos compartidos. Las migraciones son revisadas y aplicadas por un usuario dedicado, nunca por el proceso web al iniciar. Las dependencias apuntan al dominio: aplicación coordina sus contratos; infraestructura los implementa mediante inyección de dependencias. Presentación llama a casos de uso. Un módulo no escribe directamente tablas privadas de otro; usa sus contratos de aplicación. El dominio no depende de NestJS, TypeORM ni Supabase.

Altas y permisos requieren casos de uso administrativos acotados. inicializar-administrador.py crea una sola vez al administrador y organización con datos reales, contraseña elegida y hash Argon2id. No hay cuenta predeterminada ni autorregistro. El usuario operativo no recibe acceso directo a tablas de permisos.

## 11 Móvil despliegue y operación técnica

| Carpeta o servicio | Responsabilidad |
| --- | --- |
| gestion-operativa-movil/app/ | iniciar-sesion, inicio, asistencia/marcar-entrada, marcar-salida, historial y seguridad. |
| src/modulos/asistencia/ | pantallas, componentes, consultas y operaciones de asistencia. |
| src/modulos/seguridad-dispositivo/ | biometria, segundo-factor, vinculacion y almacenamiento-seguro. |
| src/compartido/ | cliente-api, formatos, errores y componentes accesibles. |
| operacion/contenedores/ | Primera etapa: compose.yaml con PostgreSQL local, volumen persistente, secreto técnico y comprobación de salud. |
| operacion/proxy/ | Proxy de desarrollo /api para mismo origen; HTTPS y dominios en el despliegue posterior. |
| operacion/copias-seguridad/ | Respaldos de BD y archivos privados; restauración conjunta. Copia externa a la VPS en la fase de despliegue. |
| operacion/monitoreo/ | Disponibilidad, espacio, certificados, errores, auditoría de acceso y alertas de backup. |

### Red y secretos

Desarrollo: BD en 127.0.0.1:5433, volumen persistente y secreto externo al repositorio. Web y API corren localmente. El navegador no recibe credenciales SQL. En el despliegue futuro se exigirá HTTPS, redes privadas, acceso administrativo restringido y protección de servicios internos.

La configuración inicial incluye conexiones privadas de operación/autenticación, ruta de archivos, origen web, límites de intentos y caducidad de sesión. No requiere claves OAuth ni URL de Supabase. Para móvil físico, localhost apunta al teléfono: usar acceso de desarrollo controlado al equipo, con transporte seguro, sin exponer PostgreSQL.

### Disponibilidad y recuperación

Validar en local que datos y archivos sobreviven al reinicio; respaldar ambos y probar restauración. No eliminar volúmenes para actualizar. Después se dimensionará la VPS y se verificarán HTTPS, backups externos, disco lleno, pérdida de red, expiración/revocación y reversión del despliegue.

No usar sincronización destructiva del esquema. Una versión nueva de la API debe soportar la transición de datos; primero expandir el esquema, migrar información real, cambiar consumidores y luego retirar campos obsoletos en otra entrega.

## 11 Preparación y validación en localhost

| Elemento | Definición e implementación |
| --- | --- |
| Servicio Docker | base-datos con imagen PostgreSQL 17, base gestion_operativa, volumen datos-postgresql y comprobación de salud. Puerto 127.0.0.1:5433 → 5432; editable para evitar conflictos. |
| Preparación | preparar-entorno.py crea un secreto técnico aleatorio en secretos/ y conserva uno existente. No imprime claves ni crea datos de negocio. Excluir secretos/, datos/ y .env del repositorio. |
| Arranque | docker compose up -d base-datos. Verificar servicio saludable. La web y API se ejecutan como proyectos locales; este Compose solo levanta PostgreSQL. |
| Esquema | aplicar-migraciones.py --docker --hasta 3 instala la base M03 usando psql del contenedor. Registrar historial y hash; migraciones adicionales por etapa. No recrear datos existentes. |
| Administrador | Instalar requisitos-administracion.txt; ejecutar inicializar-administrador.py --docker. Introducir datos reales y contraseña propia. Rechaza un segundo arranque administrativo sobre una base inicializada. |
| Conexiones API | configurar-conexiones.sql crea cuentas técnicas separadas y pide contraseñas con psql. Nunca usar administrador_bd como conexión de la API ni exponer PostgreSQL al navegador. |
| Documentos | Directorio privado datos/archivos, fuera de public/. Metadatos en PostgreSQL y proveedor local. API autoriza, valida y transmite bytes; ninguna ruta del cliente controla la ruta física. |
| Persistencia | Detener/iniciar sin eliminar volúmenes. Probar restauración de BD y archivos conjuntamente. Cambiar una variable de Docker no cambia la contraseña de un volumen ya inicializado. |

### Criterio de aceptación local

Crear administrador real → login válido/incorrecto → bloqueo y caducidad → navegación autorizada → guardar datos → reiniciar contenedor → recuperar datos → cerrar sesión → rechazar token revocado. No considerar terminado LAY 01 hasta comprobar el flujo completo.

### Transición al despliegue

Después de estabilizar los módulos locales: ambiente de pruebas, adaptadores Google/Supabase, copia de archivos con huellas verificadas, identidad propia conservada y validación de HTTPS, permisos, recuperación y VPS. La integración no obliga a rehacer los modelos del negocio.

## 12 Inventario de interfaces a implementar

Rutas relativas a la web. Cada pantalla incluye carga, vacío, error, permisos y datos reales. Los detalles se identifican por UUID; :id representa un parámetro de ruta, no un registro de ejemplo.

| Ruta o grupo | Interfaces y componentes |
| --- | --- |
| /iniciar-sesion; /cambiar-contrasena | Correo/contraseña, mostrar/ocultar, validación, acceso denegado, bloqueo temporal y expiración. Google no aparece como opción activa. |
| /inicio | Resumen autorizado, nueve botones con etapa, alertas y accesos recientes reales. |
| /notificaciones | Ventana desde campana y página completa; filtros, detalle, lectura y archivo propios. |
| /auditoria; /auditoria/:id | Listado, diferencias, historial por entidad y exportación autorizada. Sin edición/borrado de eventos. |
| /perfil; /configuracion | Perfil/tema; organización, usuarios, roles, permisos y parámetros. |
| /ingresos-egresos | Panel de resumen, pestañas total/facturado, resumen por período. |
| /ingresos-egresos/movimientos[/nuevo\|/:id] | Tabla, filtros, formulario, comprobante, detalle y anulación. |
| /ingresos-egresos/categorias; /cuentas | Catálogos reales y estado activo. |
| /ingresos-egresos/presupuestos; /metas; /reportes | Alta/detalle, aportes y comparación; filtros y exportación. |
| /gastos-usuarios[/nuevo\|/:id] | Mis gastos, formulario, comprobante e historial de decisiones. |
| /gastos-usuarios/aprobaciones; /reportes | Bandeja, aprobar/rechazar con motivo; resumen por usuario. |
| /asistencia/marcar; /historial | Entrada/salida web Manual y listado de marcas. |
| /asistencia/reportes; /incidencias | Filtros usuario/fecha, tardanzas, faltas y correcciones. |
| /asistencia/configuracion | Turnos, asignaciones, excepciones y permisos. |
| /acceso-deposito | Panel de resumen de presentes y últimas operaciones. |
| /acceso-deposito/personas; /vehiculos | Listado, registro y detalle de identidades reales. |
| /acceso-deposito/autorizaciones; /marcar; /historial | Vigencia, depósito, ingreso/salida, bitácora y filtros. |

## 12 Interfaces del depósito y documentación

| Ruta o grupo | Interfaces y componentes |
| --- | --- |
| /inventario-deposito | Panel de resumen inicial, selector de almacén, métricas y accesos. |
| /inventario-deposito/mapa | Plano publicado, piso, capas, leyenda, búsqueda y detalle de ubicación. |
| /inventario-deposito/configuracion | Almacén, dimensiones, catálogo de unidades y opciones operativas. |
| /inventario-deposito/configuracion/plano | Editor, lienzo, selección, herramientas y propiedades numéricas. |
| /inventario-deposito/configuracion/niveles | Pisos/elevaciones, alturas, contornos y vista de elevación sencilla. |
| /inventario-deposito/configuracion/zonas | Delimitación, propósito y restricciones por zona. |
| /inventario-deposito/configuracion/ubicaciones | Racks, niveles internos, posiciones, códigos y capacidades. |
| /inventario-deposito/configuracion/reglas | Compatibilidad, recepción, bloqueo y permisos operativos. |
| /inventario-deposito/configuracion/versiones | Borradores, validación, publicar e historial; restauración como revisión nueva. |
| /inventario-deposito/productos; /existencias | Catálogo, unidades, lotes/series, propietario, cantidades y bloqueos. |
| /inventario-deposito/movimientos; /reportes | Ingreso, salida, traslado, ajuste y detalle; diario/semanal/mensual. |
| /expedientes-sunat[/nuevo\|/:id] | Listado y detalle: datos, mercancía, actuaciones, documentos y plazos. |
| /expedientes-sunat/alertas | Plazos próximos/vencidos y responsable. |
| /archivo-documental[/nuevo\|/:id] | Catálogo, detalle, adjuntos/versiones y ubicación física. |
| /archivo-documental/movimientos; /prestamos; /reportes | Ingresos/salidas, préstamo/devolución, anual y mensual. |
| /pendientes/clave-sol; /pendientes/simplificadas | Descripción y etiqueta Pendiente de implementación; sin formularios operativos. |
| Móvil: asistencia y seguridad | Entrada, salida, historial, vincular dispositivo, biometría, MFA y recuperación. |

## 13 Contratos API y archivos

Prefijo /api/v1. Endpoints previstos, a implementar por módulo. No representan servicios ya desplegados. Todas las escrituras reciben DTO validado; las acciones sensibles tienen permisos propios.

| Grupo | Operaciones |
| --- | --- |
| Sesión y contexto | POST /autenticacion/iniciar-sesion, /cerrar-sesion y /cambiar-contrasena; GET /autenticacion/sesion, /mi-perfil y /organizaciones. Sesión persistida y permisos de servidor. |
| Almacén y plano | GET/POST /almacenes; GET/PATCH /almacenes/:id; GET/POST /versiones-planos; PATCH /versiones-planos/:id; POST /:id/validar y /:id/publicar. |
| Geometría y configuración | CRUD de niveles, zonas, estanterias y ubicaciones; edición de niveles-planos/elementos-planos solo en borrador. Validación de capacidad y reglas. |
| Inventario | GET /existencias y /movimientos; POST /movimientos/ingreso, /salida, /traslado, /ajuste; POST /bloqueos y /bloqueos/:id/liberar. |
| Finanzas y gastos | GET/POST /movimientos-financieros; POST /:id/anular; CRUD de catálogos/presupuestos/metas; enviar/aprobar/rechazar/contabilizar gasto. |
| Asistencia | POST /asistencia/entrada-manual y /salida-manual; /desafios y /marcacion-movil; GET /historial y /reportes; correcciones autorizadas. |
| Acceso físico | CRUD personas/vehículos/autorizaciones; POST /acceso/entrada y /salida; GET /acceso/historial. |
| Expedientes y archivo | Listado/detalle, actuaciones, plazos y vinculación de mercancía; entradas/salidas/préstamos/devoluciones de archivos. |
| Documentos | POST /documentos/intencion-carga; POST /versiones/:id/contenido (multipart); POST /versiones/:id/completar; GET /versiones/:id/descargar. Almacenamiento privado. |

### Formato y validación

Errores: codigo, mensaje, erroresCampos opcional y solicitudId; estados HTTP 400/401/403/404/409/422/429 según causa. Listados: elementos, siguienteCursor y filtros tipados; límites de paginación en servidor. Dinero/cantidades como strings decimales; timestamps ISO UTC. Idempotency-Key en operaciones que crean movimientos. If-Match para edición concurrente.

Carga local: crear intención y versión pendiente → carga multipart por API → comprobar bytes, tamaño, tipo real, huella y análisis → validado o rechazado → descarga autenticada. Rutas generadas en servidor, fuera de public/. En la fase posterior, el adaptador Storage usará buckets privados sin cambiar las reglas del dominio.

## 13 Base de datos y aplicación por etapas

| Etapa SQL | Contenido y dependencia |
| --- | --- |
| 01 Identidad | Usuarios, credenciales, sesiones, identidades externas vacías, organización, permisos, preferencias y auditoría. Sin esquemas Supabase. |
| 02 Documentos | Metadatos y versiones de archivos privados; depende de 01. |
| 03 Depósito | Plano, pisos, zonas, inventario, RLS, operaciones de existencias y protecciones del plano; depende de 01–02. Base del primer módulo. |
| 04 Finanzas y gastos | Cuentas, transacciones, presupuestos, metas, gastos y aprobaciones; depende de 01–03 por orden de migración. |
| 05 Asistencia y acceso | Horarios, dispositivos, marcas, personas, vehículos y autorizaciones; usa almacenes. |
| 06 Expedientes y archivo | Casos, documentos, bloqueos, archivo físico/digital, préstamos y movimientos. |
| 07 Seguridad final | Verificación de privilegios y restricciones comunes. |
| 08 Índices de reportes | Consultas por período de finanzas, asistencia, archivo y plazos. |
| 09 Integridad e índices | Índices sobre claves foráneas para evitar barridos al consultar o validar relaciones. |

Ruta recomendada: aplicar-migraciones.py, con registro de versión, checksum y bloqueo de ejecución. --hasta 3 instala la base para M03; siguientes etapas se agregan sin recrear el esquema. esquema-completo.sql crea toda la línea base en una transacción sobre una base vacía y es una alternativa, no un segundo paso. Nunca ejecutar ambas vías sobre la misma instalación.

Si se elige SQL consolidado, registrar luego su línea base como aplicada antes de usar el ejecutor incremental. No editar migraciones ya ejecutadas. Añadir una nueva para cada cambio; aplicar expandir → backfill de datos reales → validar → cambiar consumidores → retirar en una versión posterior.

El esquema no inserta datos de negocio. preparar-entorno.py genera solo un secreto técnico; inicializar-administrador.py pide datos reales y crea acceso inicial. Compose levanta únicamente PostgreSQL. No se ejecutan Google ni Supabase y no se crean buckets en esta etapa.

Las 62 tablas cubren la base M00–M06 más usuarios, credenciales, sesiones e identidades externas futuras. M07/M08 siguen excluidos. El SQL no sustituye login HTTP, validación de geometría/capacidad, firma/MFA móvil, retención ni aprobaciones. Cada flujo necesita su API e interfaz verificadas.

### 13.1 Estado real de la base y brechas CAM 007

El paquete `Base_Datos_Gestion_Operativa_v06.zip` es la base de partida. Esta especificación v0.7 **no afirma que las ampliaciones de notificaciones y auditoría estén implementadas en ese ZIP**. El agente debe añadir migraciones, contratos, API, interfaz y pruebas, y emitir el paquete siguiente una vez verificado. No editar hashes ni migraciones ya aplicadas.

| Hallazgo de la revisión del SQL v0.6 | Consecuencia | Trabajo obligatorio |
|---|---|---|
| 62 tablas; 52 tienen trigger genérico `registrar_cambio_auditoria` | No equivale a cobertura integral | Inventariar las tablas, funciones y caminos de escritura; cubrir faltantes y revisar comportamiento real |
| Sin ese trigger: organizaciones, usuarios, credenciales_locales, sesiones_usuarios, identidades_externas, membresias, roles, permisos_roles y roles_membresias | Cambios críticos no reciben esa evidencia genérica | Captura específica o compatible, con saneamiento y actores técnicos. eventos_auditoria es la décima tabla sin ese trigger y se excluye de recursión deliberadamente |
| Auditoría registra campos_modificados, pero no valores anteriores/posteriores | No permite reconstruir qué cambió | Añadir diferencias/evidencia autorizada y redactada; no fabricar valores históricos ausentes |
| Auditoría exige organizacion_id y registro_id UUID | No representa correctamente todo acceso previo a sesión, evento global o clave compuesta | Extender el modelo con ámbito y entidad JSON; no inventar organización ni actor para cumplir NOT NULL |
| No existe permiso específico ni interfaz de consulta de auditoría completa | La existencia de la tabla no satisface el apartado | Rutas, DTO, RBAC, búsqueda, detalle, exportación y trazabilidad de consulta |
| notificaciones mezcla mensaje y destinatario; no tiene toda la semántica de severidad/deduplicación/procesamiento | Falta centro de avisos confiable | Evolucionar sin perder filas, agregar entregas/estados y bandeja de salida transaccional |
| Políticas actuales permiten operaciones generales según permisos transversales | No garantizan por sí solas bandeja estrictamente propia ni campos inmutables | Endpoints acotados y políticas/privilegios específicos; destinatario solo cambia lectura/archivo propios |
| Login HTTP, administración cotidiana y recuperación aún no están implementados | No asumir autenticación operativa por existir tablas | Casos de uso reales con sesiones, límites, revocación, creación autorizada de usuarios y recuperación controlada |
| MFA móvil local no tiene todavía solución completa de enrolamiento/recuperación | No se puede simular el segundo factor | Resolver diseño y modelos en M02; documentar dependencia real de hardware/pruebas |

La inspección de triggers es estática, no una certificación de captura. La cobertura final se prueba contra SQL ejecutado, incluidas escrituras indirectas, operaciones masivas, transacciones revertidas y scripts. En la migración de historial existente, identificar versión/origen y marcar valores no disponibles; no rellenarlos con información inventada.

### 13.2 Entidades y tipos adicionales por implementar

Son contratos de diseño sujetos a ajuste documentado tras analizar el repositorio. Las entidades existentes se evolucionan con migraciones y preservación de datos; no crear tablas duplicadas para evitar corregirlas.

| Entidad | Campos mínimos y tipos | Integridad y acceso |
|---|---|---|
| eventos_auditoria | id bigint o UUID según transición; organizacion_id UUID nullable solo para ámbito global válido; actor_usuario_id UUID nullable; actor_tipo text; actor_tecnico text nullable; modulo text; entidad_tipo text; entidad_clave jsonb; accion text; resultado text; fecha_evento timestamptz; solicitud_id UUID/text consistente; operacion_id UUID; motivo text nullable; campos_modificados text[]; valores_anteriores/posteriores jsonb nullable; campos_redactados text[]; version_formato integer | Solo anexar; restricciones de actor/ámbito; integridad entre organización y entidad; valores permitidos definidos; lectura/exportación autorizadas |
| eventos_seguridad o canal equivalente | id UUID; fecha_evento timestamptz; tipo text; resultado text; actor nullable; identificador_cuenta_protegido nullable; solicitud_id; codigo_error text; metadatos_sanitizados jsonb | Funciona para login fallido y rollback; sin tokens ni contraseña; usuario anónimo no recibe UUID inventado |
| eventos_pendientes_notificacion | id UUID; evento_origen_id; organizacion_id UUID; tipo_evento text; version_contenido integer; contenido_sanitizado jsonb; estado text; intentos integer; proximo_intento timestamptz; fecha_creacion/procesado timestamptz; bloqueo_hasta timestamptz nullable | Insertado con el negocio; reclamación segura por workers, recuperación de bloqueos, reintento e idempotencia |
| notificaciones | id UUID; organizacion_id UUID; evento_origen_id; modulo text; severidad text; titulo/mensaje text; entidad_tipo text; entidad_clave jsonb; ruta_destino interna nullable; fecha_creacion timestamptz; codigo_deduplicacion text | Contenido de servidor inmutable para destinatario; ruta interna validada; severidad informativa/advertencia/error/critica |
| destinatarios_notificaciones | id UUID o clave compuesta; organizacion_id UUID; notificacion_id UUID; usuario_id UUID; fecha_entrega/lectura/archivo timestamptz nullable | Una entrega por notificación y usuario; FK con organización; solo su lectura/archivo; no borrar el hecho original |
| preferencias_notificaciones | organizacion_id UUID; usuario_id UUID; reglas_permitidas jsonb versionado; fecha_actualizacion timestamptz | Validar esquema; no permitir silenciar controles críticos obligatorios; sin defaults de negocio inventados |

Índices según consultas: organización/fecha/id en auditoría, entidad/fecha, actor/fecha, destinatario/no leído/fecha, estado/próximo intento en pendientes. Verificar EXPLAIN con datos reales autorizados cuando estén disponibles; no indexar indiscriminadamente todo JSON. Planificar crecimiento y archivado sin fragmentar prematuramente la arquitectura.

Los actores de sistema y metadatos técnicos no son registros ficticios de negocio: son evidencia de procesos reales. No crear una persona “Sistema” como usuario para simular atribución. Las mutaciones técnicas y la evidencia tienen una política explícita que evita recursión sin perder el registro del cambio original.

### 13.3 Contratos API transversales

| Ruta relativa a `/api/v1` | Comportamiento |
|---|---|
| GET `/notificaciones` | Entregas propias, filtros validados y paginación; organización derivada del contexto |
| GET `/notificaciones/no-leidas/contador` | Conteo autorizado real; no revelar conteos de otros usuarios |
| GET `/notificaciones/:id` | Detalle autorizado; la lectura automática, si existe, debe estar definida y registrada |
| PATCH `/notificaciones/:id/lectura` | DTO `estaLeida: boolean`; afecta exclusivamente al destinatario autenticado |
| POST `/notificaciones/marcar-leidas` | Fecha de corte o IDs validados; no marcar por accidente mensajes recibidos después de abrir la ventana |
| PATCH `/notificaciones/:id/archivo` | DTO `estaArchivada: boolean`; no elimina auditoría ni mensaje original |
| GET/PATCH `/preferencias/notificaciones` | Consultar/modificar preferencias propias permitidas |
| GET `/auditoria` | Listado con permiso específico y filtros por actor, entidad, módulo, fecha, acción, resultado |
| GET `/auditoria/:id` | Diferencias permitidas, campos redactados y correlación; no exponer trazas técnicas ni secretos |
| GET `/auditoria/entidades/:tipo/:id` | Historial autorizado; definir representación segura para claves compuestas |
| POST `/auditoria/exportaciones` | Exportación autorizada e identificada; síncrona o trabajo persistido según volumen |

No ofrecer CRUD público de eventos de auditoría ni un endpoint para que el cliente escriba eventos o notificaciones arbitrarios. Los nombres/orden de rutas deben impedir colisiones entre parámetros y rutas estáticas.

## 14 Plan de entrega y validación

| Secuencia | Resultado completo y criterio de cierre |
| --- | --- |
| LAY 01 | PostgreSQL Docker, alta real, login local/salida y permisos; shell, temas, Inicio, centro de notificaciones y auditoría transversal desde la primera operación. Panel vacío del depósito; datos sobreviven al reinicio. |
| LAY 02 | Configuración de almacén y unidades persistidas; lectura después de reinicio. |
| LAY 03 | Editor gráfico/numérico y guardado de borrador; sin pérdida de cambios ante error. |
| LAY 04 | Pisos, segundo piso, elevaciones y alturas; cotas consistentes al cambiar de planta. |
| LAY 05 | Zonas, estanterias y ubicaciones; reglas de contención, códigos y capacidades. |
| LAY 06 | Validación, publicación, historial y conflicto concurrente; mapa operativo solo publicado. |
| LAY 07 | Productos y movimientos reales; existencias consistentes, traslado atómico, bloqueo e idempotencia. |
| LAY 08 | Reportes y ocupación calculados desde la misma fuente; permisos y filtros coherentes. |
| Después de M03 | M00 → M01 → M02 → M04 → M05 → M06; completar un módulo antes del siguiente. |
| M07 y M08 | Mantener pendientes hasta una indicación expresa de implementación. |

### Definición de terminado

Interfaz, API y persistencia funcionan juntas; permisos se prueban en servidor, mensajes y estados son correctos, no hay respuestas simuladas y los datos sobreviven al reinicio. Validar invariantes, concurrencia, reintentos, accesibilidad, temas y recuperación. No se considera terminado por tener únicamente tablas o pantallas.

### Validación de esta entrega

El esquema local se verifica en PostgreSQL embebido sin esquemas Supabase ni usuarios simulados. Se comprueban DDL, RLS, permisos, privacidad de hashes y rechazo de movimientos sin sesión. validacion-esquema.json registra el resultado. El contenedor Docker y el login HTTP no se ejecutaron en este entorno.

Cierre local: iniciar Docker en el equipo, aplicar migraciones, crear administrador real y probar login/salida, permisos, archivos privados, persistencia tras reinicio y restauración. Google, Supabase y VPS tendrán una validación independiente posterior. La prueba SQL no demuestra los flujos de la aplicación.

### 14.1 Revisión previa y casos emergentes

Antes de escribir código, el agente lee esta especificación, el SQL v0.6, contratos, instrucciones del repositorio y archivos de configuración. Inspecciona el estado real; distingue requisitos, código existente, código probado y servicios levantados. Produce `analisis-previo.md` con brechas, contradicciones, dependencias y decisiones; luego continúa implementando lo que está definido sin pedir confirmación rutinaria.

| Área a revisar | Casos mínimos que debe resolver o informar |
|---|---|
| Arranque | Puertos ocupados, Docker detenido, volumen existente, secretos ausentes, versión incompatible, migración parcial y falta de espacio |
| Identidad | Administrador inicial, ausencia de autorregistro, alta autorizada de colaboradores, recuperación, usuario desactivado con sesión vigente, rol revocado, cambio de organización y sesión vencida |
| Permisos | Lectura/escritura directa de IDs ajenos, cambio indebido de organización, rutas ocultas accesibles por API, exportación y descargas sin permiso |
| Plano | Dos editores, cierre sin guardar, pérdida de conexión, geometría inválida, niveles eliminados, cambios con existencias y publicación repetida |
| Inventario | Salidas concurrentes, reintentos, disponibilidad inmovilizada, unidades/precisión, traslado parcial, ajuste sin motivo y ubicaciones incompatibles |
| Documentos | Archivo interrumpido o duplicado, tipo falso, ruta maliciosa, archivo huérfano, fallo entre bytes y metadatos, borrado/retención y restauración |
| Notificaciones | Doble clic en lectura, usuario sin permisos tras recibir, contador desfasado, worker caído, lote repetido, reconexión y condiciones de alerta resueltas |
| Auditoría | Todas las tablas y claves, cambios por scripts, secretos anidados, actor técnico, rollback, pérdida del registro, escritura masiva y acceso a evidencias |
| Asistencia y acceso | Turno nocturno, marcas duplicadas/abiertas, fecha America/Lima, dispositivo revocado, desafío expirado, segundo factor fallido y vehículo/persona con entrada activa |
| Finanzas y expedientes | Aprobación propia, contabilización duplicada, decimales, anulaciones, plazos configurables, estados incompatibles y documentos sin autorización |

Cada hallazgo recibe identificador, módulo, evidencia, impacto, propuesta, decisión y estado en `registro-hallazgos.md`. Resolver autónomamente decisiones técnicas reversibles dentro del alcance; pedir una decisión concreta solo si falta una regla de negocio esencial, acceso real, autorización destructiva o definición con impacto material. Mientras tanto, avanzar las tareas independientes. No inventar plazos legales, categorías, saldos ni procesos empresariales para completar una pantalla.

### 14.2 Entrega continua con evidencia

1. Completar base local, autenticación, shell, notificaciones y auditoría transversal mínima funcional dentro de LAY 01. La auditoría captura desde la primera alta real; no dejarla para el final. Establecer pruebas de cobertura antes de ampliar módulos.
2. Mantener LAY 02–08 de M03 y después M00 → M01 → M02 → M04 → M05 → M06. Cada incremento incluye datos, reglas, API, interfaz, notificaciones aplicables, auditoría y pruebas. M07/M08 solo informativos.
3. Documentar `matriz-trazabilidad.md`: requisito/caso de uso → modelo/migración → endpoint → pantalla → permiso → evidencia auditada → notificación → prueba → estado.
4. Ejecutar análisis estático, tipos, pruebas y verificación extremo a extremo con alcance proporcional al riesgo. No declarar un módulo terminado por compilar o por existir su tabla.
5. Preparar `estado-implementacion.md` y `guia-ejecucion-local.md` con versiones, requisitos, pasos reales, comprobaciones, incidencias pendientes y siguiente acción exacta. Actualizar después de cada incremento.

**Criterio adicional de cierre:** todos los cambios persistidos dentro del alcance tienen cobertura comprobada; no hay secretos en evidencias; permisos negativos probados; notificaciones sobreviven a reintentos; cambios y auditoría se confirman o revierten juntos; los intentos fallidos tienen tratamiento independiente. Nada se anuncia como funcional sin prueba ejecutada.

No se promete ausencia absoluta de errores. La obligación es detectarlos pronto, corregirlos, demostrar las verificaciones y comunicar límites concretos. Cuando falten datos reales autorizados, realizar verificaciones sin registros operativos y dejar las pruebas dependientes de esos datos como pendientes explícitas; no inventar fixtures ni afirmar que pasaron.

## 15 Control incremental y decisiones pendientes

| Decisión vigente | Estado |
| --- | --- |
| Sistema definido desde cero, nombres funcionales y repositorios propios | Confirmado. |
| Sin registros ficticios en ningún módulo o entrega operativa | Confirmado. |
| M03 primero, subapartados secuenciales y orden del documento conservado | Confirmado. |
| Editor de plano con dimensiones, pisos/elevaciones y zonas configurables | Confirmado. |
| Interfaz minimalista, fluida y temas claro/oscuro | Confirmado. |
| Localhost primero; Google, Supabase y VPS después | CAM 006 confirmado: PostgreSQL Docker, login propio y archivos privados locales. |
| Interfaces, entidades, variables y tipos explícitos | Base v0.6 conservada; CAM 007 amplía contratos de notificaciones y auditoría por implementar. |
| SQL consolidado y migraciones incrementales | Línea base v0.6 local y Compose; sin ejecución en el equipo del usuario ni despliegue productivo. |

### CAM 006

CAM 006 establece localhost con PostgreSQL en Docker, credenciales locales verificadas por la API, sesiones propias y archivos privados en disco. Google, Supabase y VPS pasan a la fase posterior. Conserva nomenclatura, arquitectura, módulos y prioridad M03. La línea base v0.6 es para instalación vacía; una base anterior con datos requiere migración de transición revisada, nunca un reinicio destructivo.

### CAM 007

Se convierte íntegramente la especificación a Markdown y se añaden centro de notificaciones, auditoría integral, permisos y contratos transversales, brechas comprobadas del SQL v0.6 y protocolo de ejecución para el agente. El orden de secciones y módulos se mantiene; se amplía LAY 01. Ninguna ampliación se considera implementada por estar documentada. Las revisiones futuras deben actualizar este Markdown y el registro de cambios.

### Definiciones operativas por completar

Nombre comercial y dominios; capacidad real de VPS; dimensiones/capacidades del almacén; unidades y manejo de series; responsables y permisos; reglas de compatibilidad; turnos/excepciones; aprobación y facturación; estados y plazos de expedientes; retención, tipos/tamaños de archivos; mecanismo MFA compatible, recuperación y objetivos de respaldo.

### Procedimiento para nuevas indicaciones

Registrar CAM consecutivo → actualizar secciones afectadas → revisar impacto en UI/API/datos/permisos → añadir migración si corresponde → validar → incrementar versión. Mantener la identidad de este documento y distinguir especificado, implementado, probado y desplegado. No marcar funcionalidad real sin evidencia de ejecución.

### Referencias técnicas oficiales

Fuentes oficiales: Docker PostgreSQL y OWASP Password Storage / Session Management. Enlaces completos en LEEME y AUTENTICACION-LOCAL del paquete. Las decisiones de negocio y el alcance de la fase local se definen aquí; Google y Supabase se documentarán al implementar sus adaptadores.

### Referencias de CAM 007

- OWASP Logging Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html — separación de eventos, protección y exclusión de secretos.
- PostgreSQL Trigger Behavior: https://www.postgresql.org/docs/current/trigger-definition.html — los triggers participan en la transacción y revierten con ella.
- Evidencia del proyecto: revisión estática de las nueve migraciones del paquete v0.6 recibido; 62 tablas, 52 con trigger genérico de auditoría. No es una nueva ejecución del SQL ni una garantía de cobertura.

Consulta de referencias: 6 de octubre de 2026. Las secciones CAM 007 definen requisitos del proyecto, no una certificación de implementación.

---

### CAM 008 · Evolución Funcional Consolidada M03–M06, Retiro Definitivo de KPIs en M06 y Gobierno Documental (Octubre – Noviembre 2026)

1. **Retiro Definitivo de Indicadores KPI en M06 (`/archivo-documental`):**
   - Por decisión funcional expresa e irreversible del proyecto, **el módulo M06 NO debe contener tarjetas ni indicadores KPI superiores** (`Total de Expedientes`, `Archivados en Físico`, `Pendientes`, `Traspasos` ni equivalentes). El espacio superior se destina directamente al encabezado, filtros y tabla documental compacta.
2. **Interfaz Unificada V05 en M03 (`/inventario-deposito`) y Reglas RN-01 a RN-10:**
   - M03 opera sobre tres vistas estrictas: `1. Plano & Cuadrantes`, `2. Control de Ingresos` y `3. Diseñador CAD & Medidas`, con selector global de almacén persistente.
   - Solo se admite registro y reubicación de mercancía en zonas configuradas con función `estiba` válida (RN-01 a RN-10). Las celdas con mercancía activa están protegidas en CAD (RN-08).
   - La capa de ocupación física permanente (`#efb151`) es independiente del resaltado temporal de localización GPS (`#3b82f6`).
   - Las salidas parciales y totales cuentan con selección espacial interactiva de cuadrantes y desacople documental (agotar el saldo físico a `0` libera los cuadrantes pero no muta el estado de custodia del expediente en M06 a `traspaso`).
3. **Reconciliación de Datos Reales vs. Fixtures de Prueba Playwright y Seguridad de Credenciales:**
   - Se mantiene la prohibición de datos ficticios en operación. En entornos locales de prueba se autorizan únicamente registros identificados (`TEST-PW-*`, `ALM-PW-*`) creados mediante suites de Playwright sobre los flujos reales.
   - Ningún script ni documento versionado puede almacenar contraseñas en texto plano; toda ejecución de pruebas utiliza variables de entorno (`SGO_ADMIN_PASSWORD`).
4. **Distribución Física Oficial de los Cuatro Almacenes Reales (`A`, `B`, `C`, `D`) y Segundo Piso (`C-2A` / `C-2B`):**
   - El recinto principal (`59 × 71 m = 4.189 m²`, escala `10 SVG = 1 m`, cuadrante estándar `0,50 × 0,50 m = 0,25 m²`) se estructura en cuatro almacenes operativos independientes:
     - **Almacén A (`ALM-LOA-A` — `A - Almacén de 240 m²`):** `10 × 24 m = 240 m²` (`20 × 48 = 960` cuadrantes), Piso 1 (`Planta baja`), 100% zona de estiba (`ZONA-ESTIBA-A`).
     - **Almacén B (`ALM-LOA-B` — `B - Galpón 2 (G2)`):** `29,5 × 35 m = 1.032,5 m²` (`59 × 70 = 4.130` cuadrantes), Piso 1 (`Planta baja`), pasillo longitudinal central `PASILLO-CENTRAL-B` (`4 × 35 m = 140 m²`, `560` cuadrantes) y dos franjas de estiba `ZONA-ESTIBA-B-IZQ` y `ZONA-ESTIBA-B-DER` (`12,75 × 35 m = 446,25 m²` geométricos cada una; `1.750` cuadrantes completos de `0,50 × 0,50 m` = `437,5 m²` por franja).
     - **Almacén C (`ALM-LOA-C` — `C - Galpón 1 (G1)`):** `29,5 × 35 m = 1.032,5 m²` (`59 × 70 = 4.130` cuadrantes).
       - **Piso 1 (`Planta baja`):** Pasillo central `PASILLO-CENTRAL-C` (`4 × 35 m = 140 m²`) y dos franjas de estiba (`ZONA-ESTIBA-C-IZQ` y `ZONA-ESTIBA-C-DER`, `446,25 m²` geométricos / `1.750` cuadrantes completos cada una).
       - **Piso 2 (`Segundo piso` dentro de Almacén C — prohibido crearlos como almacenes separados):** Dos sectores de estiba sobre la parte superior de cada ala:
         - **`C-2A · 2 PISO A`:** `12,75 × 14,5 m = 184,875 m²` geométricos (`25 × 29 = 725` cuadrantes completos = `181,25 m²`).
         - **`C-2B · 2 PISO B`:** `12,75 × 12,5 m = 159,375 m²` geométricos (`25 × 25 = 625` cuadrantes completos = `156,25 m²`).
         - **Total Segundo Piso de C:** `344,25 m²` geométricos (`1.350` cuadrantes completos = `337,5 m²`). El resto de la superficie de Piso 2 permanece sin zona de estiba y bloqueado para registro/reubicación de mercancía (`RN-03`).
     - **Almacén D (`ALM-LOA-D` — `D - Almacén lateral`):** `10 × 36 m = 360 m²` (`20 × 72 = 1.440` cuadrantes), Piso 1 (`Planta baja`), 100% zona de estiba (`ZONA-ESTIBA-D`).
     - **Exclusión expresa:** Las áreas `SC` (`Sin construir`, `39 × 36 m = 1.404 m²`) y `OF` (`Oficina`, `10 × 12 m = 120 m²`) del plano general no constituyen almacenes operativos ni admiten estiba de mercancía.
5. **Apertura Directa de Ficha Completa en Navegación `M03 → M06` (`📄 Ver en Archivo Documental (M06)`):**
   - Al seleccionar un ingreso ubicado en M03 y pulsar `📄 Ver en Archivo Documental (M06)` (`#btnVerEnArchivoM06`), el sistema redirige a `/archivo-documental?expedienteId=<UUID>&accion=consultar&movimientoId=<UUID>&ingreso=<NUM>` y **abre automáticamente la ventana modal de «Ficha Completa del Expediente Documental» (`#modalDetalleExpediente`)**, idéntica a la que despliega el botón de icono de ojo (`Consultar ficha completa y documentos`) en la tabla de M06.
