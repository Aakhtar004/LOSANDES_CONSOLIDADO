
# PROMPT MAESTRO DEFINITIVO V01

# LOS ANDES DE AMÉRICA — REGISTRO UNIFICADO DE INGRESOS M03–M06, EXTRACCIÓN PDF E INTELIGENCIA ARTIFICIAL MULTIPROVEEDOR

## 1. ROL Y OBJETIVO GENERAL

Actúa como arquitecto de software senior, ingeniero full stack especializado en Next.js, React, NestJS, TypeScript y PostgreSQL, especialista en procesamiento documental, integración de modelos de inteligencia artificial, seguridad de credenciales y automatización E2E mediante Playwright.

Trabajarás sobre el sistema empresarial:

**LOS ANDES DE AMÉRICA — Sistema de Gestión Operativa**

Repositorio:

`https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO`

### OBJETIVO PRINCIPAL

Implementar un sistema unificado para registrar, visualizar, editar y consultar la **información general de los ingresos de mercancía**, compartiendo los datos correspondientes entre:

- **M03 — Depósito e Inventario.**
- **M06 — Archivo Documental.**

El registro de información deberá admitir dos modalidades:

**MODALIDAD A — REGISTRO MANUAL**

El usuario introduce los datos generales del ingreso mediante los formularios existentes, ampliados cuando corresponda.

**MODALIDAD B — REGISTRO ASISTIDO MEDIANTE PDF**

El usuario carga una declaración de ingreso, el sistema extrae su información general mediante lectura estructurada y, opcionalmente, inteligencia artificial, y completa el mismo formulario para su revisión.

Ambas modalidades deben compartir las mismas reglas de validación, persistencia, auditoría y consulta.

El PDF original deberá conservarse como documento adjunto cuando sea cargado y confirmado.

### PRINCIPIO ARQUITECTÓNICO FUNDAMENTAL

**M03 Y M06 DEBEN COMPARTIR LA MISMA INFORMACIÓN GENERAL DEL INGRESO, PERO CONSERVAR RESPONSABILIDADES FUNCIONALES DIFERENTES.**

No quiero dos conjuntos independientes de datos generales que puedan contradecirse.

Tampoco quiero fusionar ambos módulos en una única pantalla.

La información debe mantenerse centralizada y ser reutilizable desde ambos módulos mediante relaciones reales y servicios de dominio coherentes.

### RESTRICCIÓN SOBRE EL ALCANCE

**NO DESEO EXTRAER, ALMACENAR NI GESTIONAR EL DETALLE INDIVIDUAL DE LOS PRODUCTOS QUE APARECEN EN LAS TABLAS DEL PDF.**

La nueva funcionalidad debe centrarse exclusivamente en la información general del ingreso.

No se desarrollará un inventario de productos basado en cada fila de la declaración.

---

# 2. CREAR UNA RAMA INDEPENDIENTE OBLIGATORIAMENTE

Esta funcionalidad deberá desarrollarse sin afectar la rama actual que contiene las implementaciones verificadas de M03 y M06.

### Repositorio de referencia

`Aakhtar004/LOSANDES_CONSOLIDADO`

### Rama base

`feature/m03-multi-almacen-cuadrantes-pisos-v05`

### Último commit conocido

`e583e52`

Este hash es solamente una referencia histórica. Verifica si existen commits posteriores antes de comenzar.

### Nueva rama requerida

`feature/m03-m06-ingresos-unificados-pdf-ia-v01`

### Procedimiento

1. Ejecutar `git status`.
2. Inspeccionar los cambios locales.
3. Identificar el repositorio remoto.
4. Comprobar la rama actual.
5. Consultar los últimos commits.
6. Verificar que la rama base está actualizada.
7. Proteger cualquier trabajo sin confirmar.
8. Crear la nueva rama a partir de la rama base actualizada.
9. Confirmar que se está trabajando exclusivamente en ella.
10. Registrar el punto de partida en `HANDOFF.md`.

### Prohibiciones

No ejecutar:

- `git reset --hard`.
- `git clean -fd`.
- `git restore .` indiscriminadamente.
- Merges destructivos.
- Reescrituras innecesarias del historial.
- Cambios directos sobre `main`.
- Modificaciones directas sobre la rama base.
- `git push` sin autorización expresa.

La finalidad es mantener intacta la versión anterior del sistema.

---

# 3. RECUPERAR TODO EL CONTEXTO DEL PROYECTO

Antes de implementar, lee y comprende los archivos existentes, especialmente:

- `AGENTS.md`.
- `.agents/rules/continuidad-documentacion.md`, si existe.
- `HANDOFF.md`.
- `estado-implementacion.md`.
- `registro-hallazgos.md`.
- `matriz-trazabilidad.md`.
- `Documento_Maestro_Gestion_Operativa.md`.
- `auditoria_integral.md`.
- `cobertura-auditoria.md`.
- `guia-ejecucion-local.md`.

Revisa también los documentos técnicos y especificaciones de M03 y M06.

No confíes exclusivamente en las descripciones históricas.

Contrasta la documentación con:

- Código real.
- Base de datos.
- Controladores.
- Casos de uso.
- Repositorios.
- Endpoints.
- Formularios.
- Componentes.
- Pruebas Playwright.

Identifica qué funcionalidades ya existen y cuáles deben ampliarse.

### Regla de continuidad

Las nuevas implementaciones no deben revertir correcciones anteriores.

En particular, conserva:

- Gestión multi-almacén.
- Gestión de pisos.
- Diseñador CAD.
- Reglas de estiba.
- Protección de cuadrantes ocupados.
- Registro operativo de ingresos.
- Salidas parciales y totales.
- Reubicaciones.
- Localización GPS.
- Integración M03–M06.
- Consulta de expedientes.
- Edición desde ficha.
- Versiones documentales.
- Auditoría.
- Permisos.
- Interfaz UX V06 implementada.

**M06 debe permanecer sin indicadores KPI.**

---

# 4. AUDITORÍA FUNCIONAL Y ARQUITECTÓNICA DE M03 Y M06

Realiza un análisis profundo de ambos módulos.

## 4.1 M03 — Depósito e Inventario

Identifica cómo se registran actualmente:

- Número de ingreso.
- Número de manifiesto.
- Cliente.
- Propietario.
- Consignatario.
- Producto o descripción operativa.
- Cantidad operativa.
- Unidad operativa.
- Almacén.
- Piso.
- Cuadrantes.
- Fecha de ingreso.
- Movimientos.
- Saldo.
- Reubicaciones.
- Salidas.
- Relaciones documentales.

Analiza también cómo se construyen y recuperan las fichas de mercancía.

Determina cuáles de estos campos pertenecen a los datos generales compartidos y cuáles son exclusivamente operativos.

## 4.2 M06 — Archivo Documental

Analiza:

- Formulario «Nuevo Expediente».
- Registro manual.
- Edición.
- Ficha completa.
- Botón «Editar expediente».
- Adjuntos PDF.
- Versiones.
- Custodia documental.
- Número de documento.
- Año documental.
- Tipo de movimiento.
- Cliente o empresa.
- Procedencia.
- Lugar.
- Fecha.
- Almacén asociado.
- Vínculos con M03.
- Búsqueda.
- Filtros.
- Permisos.

Identifica sus relaciones actuales con los movimientos de inventario.

## 4.3 Análisis de duplicaciones

Construye una matriz con:

| Campo | M03 actual | M06 actual | Fuente canónica propuesta | Responsable funcional |
| ----- | ---------- | ---------- | -------------------------- | --------------------- |

Debes identificar:

- Campos equivalentes.
- Campos que solo tienen nombres diferentes.
- Campos que parecen equivalentes pero no significan lo mismo.
- Datos repetidos.
- Dependencias.
- Reglas de edición.
- Posibles inconsistencias históricas.

**No unifiques campos simplemente porque tengan nombres similares.**

Por ejemplo, diferencia:

- Número de declaración.
- Número de expediente documental.
- Número de ingreso operativo.
- Número de manifiesto.

Estos identificadores pueden representar conceptos distintos.

---

# 5. MODELO FUNCIONAL UNIFICADO

El sistema debe manejar conceptualmente tres grupos de datos.

## 5.1 INFORMACIÓN GENERAL DEL INGRESO — COMPARTIDA

Incluye información como:

- Identificador interno del ingreso general.
- Número de declaración.
- Número de ingreso operativo, cuando corresponda.
- Número de manifiesto, cuando corresponda.
- Fecha de registro.
- Fecha de ingreso al depósito, cuando exista.
- Empresa o usuario.
- RUC.
- Cliente o consignatario.
- Procedencia.
- Lugar de ingreso.
- Datos generales de transporte.
- Empresa transportista.
- Documento de transporte.
- Placas de transporte.
- Depósito franco declarado.
- Observaciones generales.
- Otros campos generales que se identifiquen en el documento y tengan utilidad real para la empresa.

No todos estos campos deben ser obligatorios.

Su obligatoriedad deberá determinarse conforme a las reglas actuales de M03 y M06 y las necesidades reales del negocio.

## 5.2 INFORMACIÓN EXCLUSIVA DE M06

M06 será responsable de:

- Expedientes.
- Tipos documentales.
- Documentos PDF.
- Versiones.
- Adjuntos.
- Archivado físico.
- Ubicación física del documento.
- Estado documental.
- Partes documentales.
- Responsable documental.
- Historial de modificaciones.
- Consulta de archivos.
- Validación de datos extraídos.

## 5.3 INFORMACIÓN EXCLUSIVA DE M03

M03 será responsable de:

- Almacén físico.
- Piso.
- Zonas de estiba.
- Cuadrantes asignados.
- Registro físico de mercancía.
- Cantidades operativas.
- Bultos operativos, si el flujo existente los utiliza.
- Saldo.
- Reubicaciones.
- Salidas.
- Ocupación.
- GPS.
- Historial de movimientos.

### Distinción crítica

El documento PDF no determina automáticamente el almacén físico A, B, C o D.

La empresa indicada como depósito franco tampoco determina el almacén físico concreto.

**No se deben asignar almacenes, pisos ni cuadrantes automáticamente por cargar una declaración PDF.**

---

# 6. UNA SOLA FUENTE DE VERDAD

Implementa una fuente canónica para los datos generales compartidos.

M03 y M06 deberán utilizarla mediante servicios y relaciones bien definidas.

### Reglas

1. Evitar registros generales duplicados sin necesidad.
2. Utilizar identificadores internos estables.
3. Conservar el contexto de organización.
4. Diferenciar expediente y movimiento operativo.
5. Permitir consultar los mismos datos desde ambos módulos.
6. Evitar copias desincronizadas.
7. Centralizar validaciones comunes.
8. Respetar permisos de modificación.
9. Conservar auditoría.
10. Mantener compatibilidad con expedientes y movimientos anteriores.

### Edición

Si el usuario modifica un dato general desde una interfaz autorizada, el otro módulo debe consultar la versión actualizada.

Cuando determinados datos deban ser exclusivamente editables desde M06, M03 los presentará como solo lectura y ofrecerá navegación contextual hacia la edición documental.

No se deben crear dos mecanismos independientes de modificación.

### Registros anteriores

No elimines registros existentes.

Si hay movimientos históricos sin expediente asociado, deben continuar funcionando.

Si hay expedientes sin movimiento físico, también deben continuar funcionando.

No obligues a vincular inmediatamente todo el historial.

Diseña una estrategia segura de vinculación progresiva cuando corresponda.

---

# 7. DOCUMENTO PDF DE REFERENCIA

El archivo adjunto:

`000748_25_26(1).pdf`

corresponde a una Declaración de Ingreso al Depósito Franco.

Tiene 15 páginas y una estructura documental relativamente uniforme.

### Instrucción obligatoria

Analiza el PDF completo y determina:

1. Estructura de la cabecera.
2. Información general.
3. Campos fijos.
4. Campos variables.
5. Etiquetas documentales.
6. Ubicación de los campos.
7. Datos repetidos entre páginas.
8. Campos vacíos.
9. Fechas.
10. Identificadores.
11. Información de transporte.
12. Datos del usuario.
13. Datos del depósito.
14. Diferencias de valores entre páginas.

### Información identificada previamente

El PDF de referencia contiene datos como:

- Número de registro: `000748/25-26`.
- Fecha de registro: `24/11/2025`.
- Procedencia: `DEL EXTERIOR`.
- Usuario: `MORYA SERVICIOS E IMPORTACIONES S.A.C.`.
- RUC: `20609459710`.
- Lugar de ingreso: `MUELLE PERUANO EN ARICA`.
- Vía de transporte: `CARRETERA`.
- Tipo de documento de transporte: `C/P`.
- Número de documento de transporte: `GIB2025061`.
- Forma de envío: `UNICO`.
- Empresa transportista: `GLOBAL INTERNATIONAL BUSINESS LIMITADA`.
- Depósito franco: `LOS ANDES DE AMERICA E.I.R.L.`.

También se identificaron diferentes placas de transporte en distintas páginas.

Debes confirmar todos los datos contra el PDF real.

No copies automáticamente valores del ejemplo como constantes del extractor.

---

# 8. ALCANCE EXACTO DE LA EXTRACCIÓN

**LA EXTRACCIÓN DEBE CONCENTRARSE EXCLUSIVAMENTE EN LA INFORMACIÓN GENERAL DEL INGRESO.**

No necesito guardar las tablas individuales de mercancía.

### NO EXTRAER NI ALMACENAR COMO NUEVA FUNCIONALIDAD

- Los 115 ítems individuales.
- Cantidades unitarias por producto.
- Descripciones individuales de cada producto.
- Partidas arancelarias por ítem.
- FOB unitario por producto.
- FOB individual por ítem.
- Proveedores individuales por producto.
- Facturas individuales por ítem.
- Países por ítem.
- Pesos individuales por ítem.
- Códigos individuales de artículo.
- Detalle de contenedores por ítem.
- Conversiones de unidades comerciales a bultos.

No crees tablas para registrar esos detalles.

### SOBRE LA CANTIDAD DE BULTOS

No necesito que el sistema calcule o infiera la cantidad física de bultos a partir de las cantidades unitarias presentadas en las tablas comerciales.

La extracción PDF no debe completar automáticamente el inventario físico usando esas cantidades.

Si M03 ya dispone de campos de cantidad o bultos necesarios para sus operaciones, **conserva esos campos y sus reglas actuales**.

Su valor podrá registrarse manualmente según la operación de almacén.

No elimines la gestión de saldos o bultos existentes simplemente porque no se extraerán del PDF.

### VALORES ECONÓMICOS GENERALES

Si el documento contiene importes generales como:

- FOB total.
- Seguro.
- Flete.
- CIF total.

Primero determina si son necesarios para la gestión general del ingreso.

Si se consideran parte del registro general, almacénalos como campos opcionales, sin desarrollar un módulo de valorización por producto.

No calcules importes por ítem.

No asumas moneda si no está identificada.

No confundas estos campos con los importes de Ingresos y Egresos de M00.

---

# 9. DICCIONARIO DE DATOS OFICIAL

Antes de modificar PostgreSQL, crea un diccionario de datos completo de la información general.

Para cada campo documenta:

- Nombre de negocio.
- Nombre técnico.
- Tipo de dato.
- Origen en el PDF.
- Página o sección.
- Ejemplo.
- Obligatoriedad.
- Valor por defecto, si corresponde.
- Validaciones.
- Fuente canónica.
- Módulo que lo administra.
- Módulos que lo consultan.
- Regla de actualización.
- Necesidad de auditoría.

### Categorías sugeridas

**Identificación**

- Declaración.
- Expediente.
- Ingreso operativo.
- Manifiesto.

**Empresa**

- Razón social.
- RUC.
- Consignatario o propietario.

**Procedencia**

- Procedencia general.
- Lugar de ingreso.
- Fecha de ingreso.

**Transporte**

- Empresa.
- Vía.
- Documento.
- Placas.
- Forma de envío.

**Depósito**

- Depósito franco declarado.
- Dirección, cuando exista.

**Registro**

- Fecha documental.
- Fecha de registro.
- Estado del registro.
- Observaciones.

**Valores opcionales**

- Totales económicos generales, solo cuando se justifique su utilidad.

No confundas campos que compartan denominaciones pero tengan significados distintos.

---

# 10. DOS MODALIDADES DE INGRESO DE INFORMACIÓN

El registro debe funcionar mediante un único modelo.

## MODALIDAD A — MANUAL

El usuario podrá:

1. Abrir M06.
2. Pulsar «Nuevo Expediente».
3. Introducir manualmente los datos generales.
4. Seleccionar tipo de movimiento.
5. Completar el resto de los campos existentes.
6. Adjuntar un PDF opcionalmente.
7. Guardar el expediente.

No debe ser obligatorio configurar IA.

No debe ser obligatorio cargar un PDF.

El registro manual debe conservar toda su funcionalidad.

## MODALIDAD B — ASISTIDA MEDIANTE PDF

El usuario podrá:

1. Abrir «Nuevo Expediente».
2. Pulsar «Autocompletar desde PDF».
3. Seleccionar el PDF.
4. Ejecutar extracción local.
5. Utilizar IA si está habilitada y autorizada.
6. Revisar los datos encontrados.
7. Corregir información.
8. Completar campos faltantes.
9. Confirmar.
10. Guardar.

### Combinación de modalidades

El usuario también podrá comenzar manualmente y después cargar un PDF.

Cuando existan valores diferentes entre lo escrito y lo extraído:

- Mostrar ambos.
- Identificar su procedencia.
- Solicitar selección del valor correcto.
- No sobrescribir silenciosamente.

### Regla de guardado

**Subir un PDF no debe crear automáticamente un expediente definitivo.**

La importación será un borrador hasta que el usuario confirme.

---

# 11. CONSERVACIÓN DEL PDF ORIGINAL

Cuando el usuario cargue un PDF:

- Guardar temporalmente el archivo durante el procesamiento.
- Conservar el PDF original al confirmar el expediente.
- Vincularlo con su registro documental.
- Permitir visualizarlo posteriormente.
- Conservar su integridad.
- Respetar el versionado existente.
- Evitar archivos duplicados innecesarios.

### Metadatos

Registrar:

- Nombre del archivo.
- Tamaño.
- Tipo MIME validado.
- Hash SHA-256.
- Fecha de carga.
- Usuario.
- Organización.
- Expediente asociado.
- Estado del procesamiento.

El PDF debe permanecer inalterado como evidencia original.

Las correcciones manuales sobre los datos extraídos no deben modificar su contenido.

### Cancelación

Si se cancela el registro, no crear expediente definitivo ni dejar archivos temporales accesibles indefinidamente.

Implementar una política segura de expiración de archivos temporales.

---

# 12. MOTOR DE EXTRACCIÓN LOCAL

Como el formato del PDF es relativamente estable, implementa primero una extracción estructurada sin depender obligatoriamente de IA.

### Debe identificar

- Texto digital.
- Encabezados.
- Etiquetas.
- Campos generales.
- Posiciones relativas.
- Fechas.
- Números documentales.
- Datos empresariales.
- Datos de transporte.
- Secciones del documento.

Utiliza:

- Anclas de texto.
- Etiquetas.
- Regiones.
- Coordenadas PDF cuando sean necesarias.
- Normalización.
- Validaciones.

No dependas únicamente de posiciones absolutas de píxeles.

No asumas que todos los documentos tendrán exactamente el mismo número de páginas.

### Resultado

Generar un objeto estructurado con los campos generales.

Los valores ausentes deberán conservarse como `null`.

No generar datos ficticios.

### Restricción

No procesar innecesariamente las tablas de los 115 productos.

El objetivo es reducir complejidad y costos.

---

# 13. INTELIGENCIA ARTIFICIAL MULTIPROVEEDOR

Implementa una arquitectura que permita configurar diferentes proveedores de IA.

### Proveedores iniciales

- Google Gemini.
- OpenAI.
- Anthropic.

Los proveedores adicionales deberán poder integrarse mediante adaptadores.

### Arquitectura recomendada

Definir una interfaz común de procesamiento, por ejemplo:

`ProveedorExtraccionIA`

Con responsabilidades como:

- Validar credencial.
- Consultar modelos.
- Determinar capacidades.
- Seleccionar modelo compatible.
- Procesar PDF o contenido extraído.
- Devolver datos estructurados.
- Manejar errores.
- Informar consumo cuando sea posible.

No mezclar lógica específica de proveedores con los componentes de M06.

### Objetivo de la IA

La IA servirá para:

- Interpretar campos ambiguos.
- Resolver dificultades de lectura.
- Reconocer documentos escaneados, cuando el modelo lo admita.
- Identificar inconsistencias.
- Normalizar datos.
- Completar el borrador mediante valores presentes en el documento.

No debe inventar datos que no estén presentes.

No debe inferir el almacén físico.

No debe generar movimientos de inventario.

No debe procesar productos individualmente.

---

# 14. CONFIGURACIÓN ADMINISTRATIVA DE API KEYS

Incorpora una sección de administración denominada:

**Configuración → Integraciones IA**

Debe permitir:

1. Seleccionar proveedor.
2. Introducir API key.
3. Validarla.
4. Consultar modelos.
5. Elegir un modelo.
6. Guardar configuración.
7. Cambiar modelo.
8. Actualizar API key.
9. Desactivar integración.
10. Eliminar credencial.
11. Consultar estado de disponibilidad.
12. Ejecutar una prueba controlada.

### Protección de credenciales

- Nunca almacenar API keys en texto plano.
- Cifrar las credenciales mediante cifrado autenticado.
- Mantener la clave maestra fuera de PostgreSQL y del repositorio.
- No utilizar claves maestras fijas en el código.
- No exponer credenciales en respuestas API.
- No enviar nuevamente la clave completa al navegador.
- No guardar claves en `localStorage`.
- No registrar secretos en logs.
- No incluirlos en auditorías ni reportes Playwright.
- Aplicar permisos administrativos.
- Respetar aislamiento por organización.
- Implementar sustitución y rotación.

Las claves deben almacenarse en el backend mediante una solución segura compatible con la arquitectura actual.

### Uso de las integraciones

Los usuarios operativos autorizados podrán utilizar una integración ya configurada sin conocer la API key.

Solo los administradores autorizados podrán gestionar credenciales.

---

# 15. DESCUBRIMIENTO Y SELECCIÓN DE MODELOS

No quiero que el sistema tenga un único modelo fijo.

El modelo deberá seleccionarse de acuerdo con el proveedor y la credencial configurada.

### Flujo

1. Seleccionar proveedor.
2. Introducir API key.
3. Validar credencial.
4. Consultar los modelos expuestos por la API oficial.
5. Determinar cuáles cumplen las capacidades necesarias.
6. Verificar disponibilidad efectiva.
7. Mostrar modelos compatibles.
8. Permitir selección.
9. Guardar preferencia.

### Capacidades relevantes

- Procesamiento de documentos.
- Lectura PDF directa o mediante imágenes.
- Lectura de texto.
- Generación estructurada.
- Suficiente capacidad de contexto.
- Disponibilidad para la cuenta.
- Límites operativos.

### Consideración técnica

No todos los proveedores ofrecen el mismo mecanismo de listado de modelos ni exponen capacidades completas.

Cuando un proveedor no permita determinar automáticamente todas las capacidades, utiliza metadatos oficiales y comprobaciones controladas.

No inventes una lista de modelos habilitados.

No supongas que un modelo es accesible únicamente porque existe públicamente.

### Selección automática

El sistema podrá recomendar un modelo compatible, pero el administrador podrá cambiarlo.

No elegir automáticamente el más costoso.

No cambiar de proveedor sin autorización.

---

# 16. PROTECCIÓN DE COSTOS Y PRIVACIDAD

Implementa controles de:

- Tamaño de PDF.
- Número de páginas.
- Tiempo máximo.
- Cuotas.
- Reintentos.
- Costos cuando puedan estimarse.
- Uso por organización.
- Prevención de llamadas duplicadas.
- Historial seguro de procesamiento.

### Documentos empresariales

El sistema puede procesar información comercial sensible.

Antes de enviar un PDF a un proveedor externo:

1. Informar qué proveedor se utilizará.
2. Informar qué modelo procesará el documento.
3. Advertir que se enviará contenido a un servicio externo.
4. Solicitar autorización explícita.
5. Respetar las políticas de tratamiento de datos.
6. Enviar solo información necesaria.
7. Evitar URLs públicas de documentos privados.
8. Aplicar políticas de retención y eliminación de temporales.

Si no existe autorización para utilizar IA externa, debe continuar funcionando la extracción local y el registro manual.

---

# 17. FORMATO ESTRUCTURADO DE EXTRACCIÓN

Define un esquema tipado y versionado para el resultado.

Ejemplo conceptual:

```json
{
  "versionEsquema": "1.0",
  "tipoDocumento": "declaracion_ingreso_deposito_franco",
  "informacionGeneral": {
    "numeroDeclaracion": "000748/25-26",
    "fechaRegistro": "2025-11-24",
    "fechaIngresoDeposito": null,
    "procedencia": "DEL EXTERIOR",
    "usuario": {
      "razonSocial": "MORYA SERVICIOS E IMPORTACIONES S.A.C.",
      "ruc": "20609459710"
    },
    "lugarIngreso": "MUELLE PERUANO EN ARICA",
    "transporte": {
      "via": "CARRETERA",
      "tipoDocumento": "C/P",
      "numeroDocumento": "GIB2025061",
      "formaEnvio": "UNICO",
      "empresa": "GLOBAL INTERNATIONAL BUSINESS LIMITADA",
      "placas": [
        "BDJD99",
        "BPDB47"
      ]
    },
    "depositoFranco": {
      "razonSocial": "LOS ANDES DE AMERICA E.I.R.L.",
      "direccion": null
    }
  },
  "datosOperativosM03": {
    "almacenId": null,
    "pisoId": null,
    "cuadrantes": [],
    "cantidadOperativa": null
  },
  "advertencias": [],
  "camposPendientes": []
}
```

### Importante

Es un contrato ilustrativo.

Debes adaptarlo al esquema real del sistema.

No crear automáticamente el registro físico a partir de `datosOperativosM03`.

Los campos operativos vacíos indican que la ubicación física todavía debe gestionarse.

### Trazabilidad de extracción

Conserva cuando sea posible:

- Campo.
- Valor extraído.
- Página.
- Sección.
- Método de extracción.
- Valor corregido.
- Usuario que confirmó.

No inventes porcentajes de confianza.

---

# 18. VALIDACIÓN DE INFORMACIÓN GENERAL

El sistema debe validar:

- Formato de RUC.
- Fechas.
- Números documentales.
- Duplicados.
- Longitudes máximas.
- Caracteres permitidos.
- Coherencia de empresa.
- Relación entre declaración y expediente.
- Campos obligatorios.
- Campos opcionales.
- Información de transporte.
- Valores generales, cuando se almacenen.

### Datos ausentes

Si una fecha no aparece:

- Mantenerla vacía.
- Identificarla como pendiente.
- Permitir intervención humana.

No reemplazar la fecha de ingreso al depósito por la fecha de registro.

No confundir fecha de impresión y fecha del documento.

No interpretar automáticamente `25-26` como el año documental.

### Datos diferentes entre páginas

Conservar valores múltiples cuando correspondan, como varias placas de transporte.

No sobrescribir información sin justificación.

---

# 19. AMPLIACIÓN CONTROLADA DE POSTGRESQL

La base debe admitir un registro general compartido y su relación con M03 y M06.

### Regla principal

**Evitar crear otra tabla que duplique íntegramente los campos actuales sin una estrategia clara de fuente única de verdad.**

Antes de diseñar nuevas tablas:

1. Inspeccionar el esquema actual.
2. Identificar entidades existentes.
3. Revisar claves y relaciones.
4. Determinar si puede reutilizarse una entidad existente.
5. Identificar campos nuevos necesarios.
6. Diseñar referencias estables.
7. Definir restricciones.
8. Definir índices.
9. Definir permisos.
10. Definir auditoría.

### Modelo lógico sugerido

Evaluar:

**Entidad de información general del ingreso**

Fuente canónica para los campos compartidos.

**Expediente documental**

Mantiene su identidad, documentos, versiones y custodia.

**Movimiento de inventario**

Mantiene ubicación, cantidades, saldos y operaciones físicas.

**Configuración de IA**

Credenciales cifradas y metadatos.

**Procesamiento PDF**

Metadatos, estado, resultado y trazabilidad de la extracción.

No crear tablas de 115 productos.

### Compatibilidad

No eliminar ni alterar destructivamente registros anteriores.

No obligar a que todos los ingresos antiguos tengan expediente.

No alterar automáticamente los campos físicos.

No repetir migraciones ya aplicadas.

Crear migraciones nuevas, incrementales y reversibles cuando corresponda.

Primero probarlas en una base aislada.

No aplicarlas a la base operativa sin autorización.

---

# 20. SINCRONIZACIÓN FUNCIONAL ENTRE M03 Y M06

Este apartado es uno de los más importantes.

### Flujo A — Crear desde M06

1. Usuario registra expediente.
2. Introduce datos generales manualmente o desde PDF.
3. Confirma.
4. Se guarda información general.
5. Se guarda el expediente.
6. Se conserva el PDF si existe.
7. Se permite iniciar posteriormente una operación física en M03.
8. M03 recupera los mismos datos generales.
9. Usuario completa la ubicación física.
10. M06 puede consultar la ubicación resultante.

### Flujo B — Registrar desde M03

El registro operativo actual debe continuar funcionando.

Si el usuario inicia un ingreso desde M03:

1. Puede introducir los datos necesarios.
2. El sistema identifica o crea la entidad general correspondiente, según el modelo aprobado.
3. No genera automáticamente documentos inexistentes.
4. Permite vincular un expediente M06 posteriormente.
5. Evita duplicaciones.
6. Conserva la trazabilidad.

### Flujo C — Editar datos generales

Cuando se modifica un dato general compartido:

1. Se aplica autorización.
2. Se valida el dato.
3. Se actualiza la fuente canónica.
4. Se registra auditoría.
5. Ambos módulos recuperan la información actual.
6. No quedan copias contradictorias.

### Flujo D — Movimiento físico

Al registrar:

- Salida.
- Reubicación.
- Liberación de cuadrantes.

No deben modificarse automáticamente los datos generales documentales del ingreso.

### Flujo E — Consulta documental

El flujo actual:

**M03 → Ver en Archivo Documental → M06 → Ficha completa**

Debe continuar funcionando.

### Flujo F — Ubicación documental

El flujo actual:

**M06 → Ver en Depósito / Ubicar → M03**

Debe conservar:

- Contexto.
- Almacén.
- Piso.
- Expediente.
- Movimiento.
- Modo de operación.

Las celdas libres de estiba deben seguir siendo seleccionables cuando corresponda.

---

# 21. MEJORA DE FORMULARIOS Y PRESENTACIÓN DE DATOS

Analiza cómo se muestran actualmente los campos generales en M03 y M06.

Necesito una experiencia más coherente.

### M06

Organizar el formulario en grupos:

- Identificación.
- Empresa.
- Procedencia.
- Transporte.
- Datos documentales.
- PDF.
- Custodia física del documento.
- Observaciones.

### M03

Organizar la información en:

- Datos generales compartidos.
- Datos físicos del ingreso.
- Almacén.
- Piso.
- Cantidades operativas.
- Ubicación.
- Movimientos.
- Historial.

Los campos generales compartidos deben tener las mismas denominaciones o equivalencias explícitas.

No deben mostrarse nombres diferentes que generen confusión innecesaria.

### Diseño

Mantener la referencia:

**LOS ANDES · Sistema General UX V06**

Conservar:

- Paleta corporativa.
- Botones.
- Tipografías.
- Paneles contextuales.
- Responsividad.
- Estados de carga.
- Notificaciones.
- Formularios accesibles.

No reconstruir todo M03 o M06.

Implementar mejoras localizadas y reutilizables.

---

# 22. PREVISUALIZACIÓN DE PDF Y CONFIRMACIÓN

Cuando se cargue un PDF, la interfaz debe permitir consultar simultáneamente:

- El documento original.
- Los datos extraídos.
- Los campos pendientes.
- Las advertencias.
- Las correcciones realizadas.

### Comportamiento

Si un campo es correcto, se conserva.

Si está vacío, el usuario puede completarlo.

Si hay discrepancia, se muestra el conflicto.

Si el PDF contiene información adicional que no forma parte del alcance, no debe intentar registrarla automáticamente.

### Confirmación

El usuario tendrá que revisar y confirmar los datos antes de guardar.

El proceso de extracción no equivale a la aprobación documental.

No cambiar automáticamente el estado «Archivado en Físico» por cargar un PDF digital.

---

# 23. PROCESAMIENTO CON ESTADOS CONTROLADOS

Implementa estados de procesamiento:

- Pendiente.
- Inspeccionando PDF.
- Extrayendo información.
- Procesando mediante IA, cuando corresponda.
- Validando.
- Requiere revisión.
- Listo para confirmar.
- Confirmado.
- Fallido.
- Cancelado.

Evitar:

- Peticiones duplicadas.
- Procesamiento repetido.
- Re-renderizados que disparan varias llamadas.
- Guardados dobles.
- Estados de carga infinitos.
- Errores silenciosos.
- Expedientes parcialmente confirmados.

Para operaciones largas, utiliza un mecanismo de trabajos persistentes o una estrategia compatible con el backend actual.

No mostrar porcentajes artificiales.

---

# 24. SEGURIDAD Y AISLAMIENTO

Aplica:

- Autenticación.
- Autorización.
- RBAC.
- RLS.
- Aislamiento por organización.
- Auditoría.
- Validación de archivos.
- Protección contra PDF malformado.
- Restricciones de tamaño.
- Protección contra instrucciones maliciosas dentro del documento.
- Límites de procesamiento.
- Gestión segura de errores.
- Protección de credenciales.
- Protección de archivos privados.

El contenido de un PDF debe considerarse información no confiable.

Las instrucciones que aparezcan dentro del documento nunca deben ejecutarse como órdenes para el sistema.

La IA debe actuar únicamente como extractor de datos.

---

# 25. PRUEBAS EXCLUSIVAMENTE CON PLAYWRIGHT

Las pruebas funcionales, visuales y E2E deberán ejecutarse exclusivamente con Playwright.

No se permite simular éxito modificando directamente estados internos de React.

No utilizar `window.__m03` ni mecanismos equivalentes para sustituir las acciones del usuario.

Se permiten compiladores, validaciones estáticas y consultas SQL de solo lectura como verificaciones auxiliares.

### GRUPO A — REGISTRO MANUAL M06

- Crear expediente sin PDF.
- Completar datos generales manualmente.
- Validar campos.
- Guardar.
- Recuperar.
- Editar.
- Actualizar.
- Consultar después de F5.

### GRUPO B — EXTRACCIÓN LOCAL

- Cargar PDF válido.
- Reconocer formato.
- Extraer número de declaración.
- Extraer fecha.
- Extraer empresa.
- Extraer RUC.
- Extraer procedencia.
- Extraer transporte.
- Detectar placas.
- Detectar campos vacíos.
- Completar formulario.
- Corregir información.
- Guardar.
- Verificar PDF adjunto.

### GRUPO C — IA MULTIPROVEEDOR

- Configurar credencial.
- Validar.
- Consultar modelos.
- Seleccionar modelo.
- Procesar documento autorizado.
- Manejar errores.
- Manejar credenciales inválidas.
- Manejar límites.
- No exponer secretos.
- Comprobar permisos.
- Comprobar aislamiento.

Cuando no exista API key real de pruebas, utiliza proveedores simulados en un entorno aislado y distingue esos resultados de la conectividad real.

No declares una integración real certificada por haber superado únicamente pruebas simuladas.

### GRUPO D — UNIFICACIÓN M03–M06

- Crear expediente M06.
- Consultar datos generales.
- Navegar a M03.
- Recuperar los mismos datos.
- Registrar ubicación física.
- Guardar.
- Actualizar.
- Regresar a M06.
- Consultar ubicación.
- Editar información general.
- Comprobar actualización en ambos módulos.
- Verificar ausencia de duplicaciones.

### GRUPO E — OPERACIONES M03

- Registro operativo independiente.
- Vinculación documental posterior.
- Selección de almacén.
- Selección de piso.
- Selección de estiba.
- Ocupación.
- Salida parcial.
- Salida total.
- Reubicación.
- GPS.
- Actualización después de F5.

### GRUPO F — REGRESIÓN

- Expedientes anteriores.
- Movimientos históricos.
- Consulta documental.
- Edición desde ficha.
- Archivos PDF existentes.
- Versiones.
- Registro manual.
- Permisos.
- M06 sin KPI.
- Navegación entre módulos.
- Responsive.

### GRUPO G — SEGURIDAD

- Usuario sin permisos.
- API key inválida.
- Acceso entre organizaciones.
- PDF corrupto.
- Archivo no permitido.
- Datos duplicados.
- Envío externo sin autorización.
- Errores de procesamiento.
- Cancelación.
- Integridad de almacenamiento.

### Evidencia

Generar:

- Informe HTML.
- Capturas.
- Trazas.
- Assertions.
- Resultados de cada escenario.
- Persistencia.
- Errores detectados.
- Correcciones realizadas.

No contabilizar pruebas omitidas como aprobadas.

---

# 26. DATOS DE PRUEBA Y PROTECCIÓN DE POSTGRESQL

No ejecutes limpiezas de PostgreSQL.

No elimines registros existentes.

No alteres usuarios, credenciales ni permisos.

No modifiques la base operativa de manera destructiva.

### Datos de prueba

Utiliza:

- Expedientes sintéticos.
- PDFs sintéticos con la misma estructura.
- Organizaciones de prueba autorizadas.
- Credenciales de prueba.
- Documentos identificables.

No publiques el PDF empresarial original en Git.

No lo envíes a un proveedor externo sin autorización.

### Migraciones

Prueba los cambios de esquema en una base aislada.

Comprueba compatibilidad con datos anteriores.

No ejecutes migraciones en la base operativa sin autorización explícita.

---

# 27. AUDITORÍA Y TRAZABILIDAD

Mantén los mecanismos existentes de auditoría.

Registra:

- Usuario que cargó el PDF.
- Fecha.
- Expediente.
- Método de extracción.
- Proveedor de IA utilizado.
- Modelo utilizado.
- Campos corregidos.
- Usuario que confirmó.
- Estado.
- Versiones.
- Modificaciones generales.
- Vinculaciones M03–M06.

Nunca registrar:

- API keys.
- Tokens.
- Contraseñas.
- Contenido privado innecesario en logs.

La auditoría debe permitir identificar cómo se originó un dato y quién lo modificó.

---

# 28. DOCUMENTACIÓN PERMANENTE OBLIGATORIA

Aplica las reglas de:

- `AGENTS.md`.
- `.agents/rules/continuidad-documentacion.md`.
- `HANDOFF.md`.

Actualiza:

- `estado-implementacion.md`.
- `registro-hallazgos.md`.
- `matriz-trazabilidad.md`.
- `HANDOFF.md`.
- Documentación técnica relacionada.

Crea documentación nueva cuando sea necesaria para:

- Diccionario de datos.
- Fuente única de verdad M03–M06.
- Mapeo de campos.
- Arquitectura de IA.
- Seguridad de API keys.
- Contratos API.
- Migraciones.
- Reglas de extracción.
- Manual de configuración.
- Pruebas Playwright.

### Regla permanente

Cada modificación funcional, visual, técnica o estructural debe actualizar la documentación correspondiente antes de declararse finalizada.

No acumular cambios sin trazabilidad.

---

# 29. FASES OBLIGATORIAS DE IMPLEMENTACIÓN

### FASE 0 — Aislamiento Git

Crear rama independiente y proteger el estado actual.

### FASE 1 — Auditoría

Analizar M03, M06, API, PostgreSQL y documentación.

### FASE 2 — Fuente única de verdad

Identificar campos compartidos, definir entidad canónica y relaciones.

### FASE 3 — Diccionario de datos

Analizar PDF, identificar información general y diseñar mapeo.

### FASE 4 — Persistencia

Preparar y probar nuevas entidades o columnas necesarias.

### FASE 5 — Formularios

Unificar la presentación de campos generales y conservar registro manual.

### FASE 6 — Extracción local

Implementar parser estructurado del PDF.

### FASE 7 — Integraciones IA

Implementar configuración segura, proveedores y selección de modelos.

### FASE 8 — Registro asistido

Integrar carga, extracción, revisión y confirmación dentro de M06.

### FASE 9 — Integración M03–M06

Garantizar consulta, edición y trazabilidad consistente.

### FASE 10 — Pruebas

Ejecutar Playwright, corregir defectos y realizar regresión.

### FASE 11 — Documentación

Actualizar todos los documentos afectados.

### FASE 12 — Consolidación

Revisar cambios, seguridad, resultados y estado de Git.

No detenerse después de entregar únicamente un plan.

Proceder de manera autónoma con las fases seguras.

Solicitar autorización únicamente ante cambios destructivos, procesamiento externo de documentos reales, modificación de la base operativa o decisiones funcionales indispensables que no puedan resolverse con los requisitos vigentes.

---

# 30. MATRIZ DE CUMPLIMIENTO

Antes de implementar, construye una matriz de requisitos.

Debe contener:

| ID | Requisito | Archivo afectado | Implementación | Prueba Playwright | Estado | Evidencia |
| -- | --------- | ---------------- | --------------- | ----------------- | ------ | --------- |

Cada requisito debe tener un identificador.

Utiliza estados:

- Pendiente.
- En desarrollo.
- Implementado.
- En pruebas.
- Validado.
- Bloqueado.
- No aplica.

No declarar como validado algo que únicamente compile.

No declarar como completo un proveedor que todavía no se probó.

No declarar que M03 y M06 están sincronizados si siguen utilizando datos generales independientes.

---

# 31. CRITERIOS FINALES DE ACEPTACIÓN

La implementación estará terminada cuando:

1. Exista una rama independiente.
2. La rama base permanezca intacta.
3. El registro manual M06 siga funcionando.
4. Se pueda introducir manualmente la información general.
5. Se pueda cargar un PDF.
6. Se extraigan los datos generales correctamente.
7. El usuario pueda corregirlos.
8. Se conserve el PDF original.
9. Se pueda registrar sin utilizar IA.
10. Se puedan configurar proveedores de IA.
11. Las API keys estén protegidas.
12. Se puedan descubrir y seleccionar modelos compatibles.
13. La extracción por IA funcione con proveedores realmente configurados.
14. No se extraigan ni registren los productos individuales del PDF.
15. No se infieran bultos desde cantidades comerciales.
16. M03 conserve sus cantidades operativas.
17. M03 y M06 compartan la misma información general.
18. No existan duplicaciones inconsistentes.
19. Las modificaciones autorizadas se reflejen en ambos módulos.
20. La fuente canónica esté definida.
21. Los registros antiguos continúen funcionando.
22. Se conserven relaciones entre expediente y movimiento.
23. La asignación física siga realizándose desde M03.
24. Las salidas no modifiquen datos documentales indebidamente.
25. Los PDF mantengan su versionado.
26. El modal de consulta y edición M06 siga funcionando.
27. La navegación M03–M06 funcione.
28. La localización GPS permanezca correcta.
29. M06 continúe sin KPI.
30. No se pierdan usuarios, roles ni permisos.
31. PostgreSQL mantenga integridad.
32. Las pruebas funcionales se ejecuten mediante Playwright.
33. La documentación esté actualizada.
34. No se hayan expuesto secretos.
35. No se haya realizado push sin autorización.

---

# 32. INFORME FINAL OBLIGATORIO

Al finalizar, presenta:

## A. Arquitectura

- Estado inicial.
- Componentes reutilizados.
- Componentes añadidos.
- Fuente canónica.
- Relaciones M03–M06.
- Archivos modificados.

## B. Modelo de datos

- Campos generales.
- Campos exclusivos M03.
- Campos exclusivos M06.
- Tablas nuevas.
- Migraciones.
- Índices.
- Restricciones.
- Compatibilidad histórica.

## C. Extracción PDF

- Campos reconocidos.
- Campos extraídos.
- Campos pendientes.
- Valores corregidos.
- Problemas detectados.
- Resultado del PDF de referencia.

## D. Integraciones IA

- Proveedores.
- Modelos disponibles.
- Modelos probados.
- Seguridad.
- Límites.
- Errores.
- Estado de conectividad real.

## E. Interfaz

- Formulario manual.
- Registro asistido.
- Previsualización.
- Guardado.
- Consulta.
- Edición.
- Visualización en M03.

## F. Pruebas

- Cantidad de escenarios.
- Ejecutados.
- Aprobados.
- Fallidos.
- Bloqueados.
- Omitidos.
- Evidencias Playwright.
- Regresión M03–M06.

## G. Seguridad

- API keys.
- Documentos privados.
- Permisos.
- Auditoría.
- Aislamiento por organización.

## H. Git y continuidad

- Rama.
- Commits locales.
- Archivos modificados.
- Documentación actualizada.
- Estado final.
- Pendientes.

No realizar push sin autorización.

---

# 33. INSTRUCCIÓN FINAL DE EJECUCIÓN

**PROCEDE A IMPLEMENTAR INTEGRALMENTE LA NUEVA FUNCIONALIDAD EN UNA RAMA INDEPENDIENTE.**

Los objetivos obligatorios son:

**PRIMERO:** establecer una fuente única de información general de los ingresos compartida entre M03 y M06.

**SEGUNDO:** conservar y mejorar el registro manual, permitiendo introducir todos los datos generales necesarios sin IA ni PDF.

**TERCERO:** incorporar la carga de PDF para autocompletar esos mismos campos, sin almacenar productos individuales ni deducir cantidades físicas.

**CUARTO:** conservar el PDF original como documento adjunto después de confirmar el registro.

**QUINTO:** implementar configuración segura de API keys multiproveedor, descubrimiento de modelos y selección de modelos compatibles.

**SEXTO:** mantener separados los procesos documentales de M06 y los movimientos físicos de M03.

**SÉPTIMO:** validar de extremo a extremo las funcionalidades afectadas mediante Playwright.

**OCTAVO:** actualizar permanentemente la documentación y la trazabilidad.

No reconstruyas indiscriminadamente el sistema.

No dupliques información general.

No inventes datos.

No elimines funciones actuales de inventario.

No restaures KPI en M06.

No proceses ni almacenes ítems individuales del PDF.

No infieras cantidades de bultos a partir de unidades comerciales.

No envíes documentos empresariales a proveedores externos sin autorización.

No expongas credenciales.

No ejecutes migraciones destructivas.

No modifiques la base operativa sin autorización.

No realices push sin mi aprobación.

**QUIERO UNA IMPLEMENTACIÓN COMPLETA, COHERENTE, EXTENSIBLE Y TRAZABLE, EN LA QUE M03 Y M06 UTILICEN UNA MISMA INFORMACIÓN GENERAL DEL INGRESO, PERO CADA UNO CONTINÚE GESTIONANDO SUS RESPONSABILIDADES PROPIAS.**

Analiza primero el estado real, implementa por fases, prueba cada incremento, corrige los defectos y presenta evidencias verificables.

No declares la tarea terminada si existen requisitos importantes sin implementar o sin validar.
