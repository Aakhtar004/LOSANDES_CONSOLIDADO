# Base local de gestión operativa v0.6

CAM 006, 6 de octubre de 2026. Primera implementación en localhost: PostgreSQL 17 en Docker; acceso propio por correo y contraseña a través de la API. Google, Supabase Auth, Storage y VPS quedan para una fase posterior. La arquitectura sigue siendo monolito modular con presentación, aplicación, dominio e infraestructura; web/API/móvil separados.

**Entrega:** esquema SQL, Docker Compose, scripts de preparación y alta real, contratos y especificación. No incluye la aplicación web/API/móvil terminada. No contiene registros ficticios, usuarios predeterminados ni datos de demostración.

## Distribución

| Ruta | Responsabilidad |
|---|---|
| `compose.yaml` | Un servicio PostgreSQL; volumen persistente, comprobación de salud y puerto limitado al equipo local |
| `preparar-entorno.py` | Crear secreto técnico de BD sin mostrarlo; preparar carpeta privada de archivos |
| `base-datos/migraciones/` | Nueve etapas de la nueva línea base local |
| `aplicar-migraciones.py` | Historial, verificación SHA-256 y transacción; opción `--docker` |
| `esquema-completo.sql` | Alternativa para instalación vacía completa |
| `inicializar-administrador.py` | Alta única interactiva con datos reales y hash Argon2id |
| `configurar-conexiones.sql` | Cuentas técnicas independientes para operación y autenticación |
| `AUTENTICACION-LOCAL.md` | Flujo, endpoints, cookies, permisos y futura vinculación externa |
| `diccionario-completo.json` y `.csv` | Tipos y campos derivados del esquema ejecutado |
| `contratos-modelos.ts` | Filas SQL; uso privado de servidor, nunca respuestas públicas automáticas |
| `contratos-operaciones.ts` | DTO de operaciones y estado del editor |
| `validacion-esquema.json` | Resultados reales y límites de la validación |

## Inicio local

Requisitos: Docker Engine con Compose v2 (Docker Desktop en Windows), Python 3 y terminal en esta carpeta. No requiere instalar PostgreSQL ni Supabase en el equipo. Para el alta, instalar la dependencia de hash en un entorno Python aislado:

```bash
python -m venv .venv
```

Activar en PowerShell con `.venv\Scripts\Activate.ps1`; en Linux/macOS con `source .venv/bin/activate`. Luego:

```bash
python -m pip install -r requisitos-administracion.txt
python preparar-entorno.py
docker compose up -d base-datos
docker compose ps
docker compose exec base-datos pg_isready -U administrador_bd -d gestion_operativa
python aplicar-migraciones.py --docker --hasta 3
python inicializar-administrador.py --docker
```

El alta solicita correo, nombre, razón social, RUC y contraseña del administrador real. Falla si ya existen usuarios u organización: no sobrescribe datos. El hash se calcula en Python mediante Argon2id y se persiste; la contraseña no se envía a PostgreSQL. El rol y permisos creados son configuración de acceso del administrador real. No se crean almacenes, mercancías, saldos ni marcas.

Copiar el archivo de aprovisionamiento al contenedor y ejecutarlo de forma interactiva:

```bash
docker compose cp configurar-conexiones.sql base-datos:/tmp/configurar-conexiones.sql
docker compose exec base-datos psql -X -U administrador_bd -d gestion_operativa -f /tmp/configurar-conexiones.sql
```

Introducir dos contraseñas técnicas distintas cuando psql las solicite. Esas cuentas no son usuarios de negocio. El script se ejecuta una vez y se detiene si los roles ya existen. Si se interrumpe tras crear roles, completar la contraseña pendiente con `\password` dentro de psql; no borrar los roles.

Configurar posteriormente la API con las dos conexiones, origen web, duración/inactividad de sesión, límites de intentos y ruta absoluta de `datos/archivos`. Las contraseñas técnicas se mantienen fuera del repositorio; al construir una URL codificar los caracteres reservados. El navegador no recibe ninguna URL de PostgreSQL. La configuración `.env` de Compose y la configuración de la API son independientes.

| Acceso local | Destino |
|---|---|
| Host de BD para API ejecutada en el equipo | `127.0.0.1` |
| Puerto de BD del equipo | `5433` por defecto; editable con `PUERTO_BD_LOCAL` |
| BD | `gestion_operativa` |
| API en un contenedor de la misma red, si se incorpora después | `base-datos:5432` |
| Web/API | Procesos de desarrollo propios; todavía no incluidos en este paquete |

5433 reduce conflictos con PostgreSQL ya instalado. No publicar el puerto en `0.0.0.0`. El montaje es para PostgreSQL 17; no cambiar de versión mayor sobre el mismo volumen. La etiqueta 17 recibe parches: registrar el digest utilizado y fijarlo para entornos reproducibles antes de producción. Cambiar el archivo del secreto después de inicializar el volumen NO cambia la contraseña de PostgreSQL: usar una rotación explícita.

Detener conservando datos: `docker compose stop`. Iniciar nuevamente: `docker compose up -d base-datos`. No usar `docker compose down -v` para actualizaciones: elimina el volumen. Respaldar también los archivos; el respaldo SQL no incluye sus bytes. El directorio de secretos debe tener acceso restringido también mediante permisos de Windows si corresponde.

## Incrementos del esquema

`--hasta 3` aplica identidad propia, documentos y depósito. Al implementar los módulos restantes:

```bash
python aplicar-migraciones.py --docker --hasta 4
python aplicar-migraciones.py --docker --hasta 5
python aplicar-migraciones.py --docker --hasta 6
python aplicar-migraciones.py --docker
```

El ejecutor usa psql dentro del contenedor, guarda hashes en `control_migraciones.aplicadas` y omite etapas ya aplicadas sin modificaciones. No ejecutar migraciones al arrancar la API. Los números identifican etapas SQL; se conserva M00–M08 en navegación y M03 primero en desarrollo.

Alternativa completa: ejecutar `esquema-completo.sql` en una BD vacía mediante psql. Elegir una sola vía; el consolidado no registra el historial del ejecutor. Para cambiar luego al ejecutor se requiere revisar equivalencia y registrar la línea base, nunca reaplicar todas las etapas.

**Esta v0.6 sustituye la línea base para instalaciones vacías.** Si v0.5 ya fue aplicada, no ejecutar este esquema encima ni reiniciar la BD: se necesita una migración de transición, revisada sobre ese estado, que preserve usuarios y relaciones. No se ha ejecutado ninguna conversión sobre servidores del usuario.

## Sesión y autorización

Consultar `AUTENTICACION-LOCAL.md`. La API consulta correo/hash en PostgreSQL, verifica contraseña, crea sesión y controla permisos. Una consulta que encuentra el correo no basta para autenticar.

Las FK apuntan a `seguridad.usuarios`; no existe dependencia de `auth.users`, roles anon/authenticated ni Data API. Credenciales y sesiones tienen RLS y acceso exclusivo del componente privado de autenticación. La conexión operativa no puede leer hashes. El esquema no verifica contraseñas por sí solo ni implementa endpoints.

En operaciones autorizadas, siempre dentro de la misma conexión/transacción:

```sql
BEGIN;
SET LOCAL ROLE ejecucion_operativa;
-- Parámetros del driver derivados de la sesión comprobada, nunca del usuario enviado por el cliente.
SELECT set_config('operacion.usuario_id', $1, true);
SELECT set_config('operacion.organizacion_id', $2, true);
SELECT set_config('operacion.solicitud_id', $3, true);
-- Consultas parametrizadas y permisos correspondientes.
COMMIT;
```

Este bloque describe llamadas parametrizadas de la API, no se ejecuta literalmente en psql. La RLS confía en el contexto configurado por el servidor; entregar la conexión SQL a un cliente rompería esa frontera.

## Archivos privados locales

`AlmacenamientoDocumentos` tendrá inicialmente un adaptador de disco. Guardar fuera de `public/` y del repositorio; no configurar un servidor estático para esa carpeta. La API autoriza cada carga y descarga, valida tamaño, contenido, MIME, huella y análisis, y controla cuarentena, retención y borrado. Rechazar recorridos `..`, rutas absolutas introducidas por clientes y enlaces simbólicos que salgan de la raíz; generar claves en servidor. Usar archivos temporales y renombrado atómico, con conciliación entre metadatos y bytes tras un fallo.

Se mantienen seis contenedores lógicos: comprobantes-financieros, documentos-deposito, evidencias-asistencia, evidencias-acceso, documentos-aduaneros y archivo-documental. En esta fase son directorios privados, no buckets Supabase. `versiones_documentos.proveedor_almacenamiento='local'`; contenedor_id y clave_objeto identifican bytes, nunca una URL pública permanente. La ruta física absoluta no se entrega al navegador.

Flujo local: crear intención/versionado → carga multipart por API → validación → disponible para descarga autenticada. En el cambio futuro se copiarán objetos a buckets privados, se verificarán huellas y se actualizará el proveedor por versión en una migración controlada. Conservar copias locales hasta aprobar reconciliación y restauración.

## Reglas implementadas por SQL y reglas de la API

| Control | Responsabilidad |
|---|---|
| Relaciones por organización, unicidad, dinero/cantidades tipados y RLS | SQL |
| Una asistencia abierta y una visita abierta por persona/vehículo | Índices SQL |
| Libro de stock inmutable, traslado atómico, disponible e idempotencia | Funciones SQL `registrar_movimiento_inventario`, `registrar_bloqueo_inventario`, `liberar_bloqueo_inventario` |
| Geometría solo editable en borrador y misma pertenencia a almacén | Triggers SQL |
| Polígonos, contención, solapes, reglas de zonas y capacidades | API; ejecutar antes de publicar/mover, dentro de transacción y bajo el bloqueo correspondiente |
| Protección de ubicaciones con stock ante desactivación y cambios de plano | API antes de publicar o modificar configuración |
| Importe del gasto, egreso único y rechazo justificado | API transaccional; CHECK, unique y trigger apoyan consistencia |
| Firma móvil, caducidad, MFA, consumo de desafío e identidad | API/autenticación; las tablas almacenan evidencia, no verifican criptografía por sí solas |
| Horarios solapados, feriados, tardanzas/faltas | API y reglas reales configuradas |
| Anulación financiera, suma de aportes, clasificación coherente | API; permisos y constraints son defensa adicional |
| Custodia, retención, validación y acceso a archivos | API/almacenamiento privado; nunca solo un enlace guardado |
| Usuarios, membresías, roles y alcance fino de administración | Casos de uso administrativos restringidos, por implementar |

Todas las operaciones de inventario de una organización se serializan inicialmente con el mismo advisory lock. La API debe adquirir `pg_advisory_xact_lock(hashtextextended(organizacion_id::text,0))` antes de validar capacidad y llamar la función en la misma transacción. Este diseño prioriza integridad; optimizar a bloqueos por recurso ordenados únicamente tras medir carga. Un lote de líneas de recepción puede llamar la función para cada línea con claves únicas dentro de una única transacción.

Publicar un plano: bloquear almacén/versiones → verificar version_fila → validar geometría y dependencias → archivar versión vigente → publicar borrador con reporte válido, autor y hora → commit. El reporte de validación lo crea el servidor, nunca se acepta como garantía un JSON enviado por el navegador. No cambiar stock por mover un objeto gráfico.

## Evolución segura

- Una nueva necesidad se implementa con una migración nueva. No editar ni borrar archivos ya aplicados.
- Agregar campo nullable/tabla → desplegar consumidores compatibles → backfill de datos reales por lotes → validar constraints → exigir NOT NULL cuando corresponda.
- Nunca usar `synchronize=true`, `DROP SCHEMA`, resets ni semillas para actualizar producción.
- Cambios masivos e índices concurrentes requieren una migración dedicada con su estrategia transaccional; el ejecutor de esta línea base envuelve las migraciones en una transacción y no es compatible con `CREATE INDEX CONCURRENTLY` sin una evolución explícita del ejecutor.
- Revisar locks, duración, backup y rollback antes de cambios destructivos. Rollback preferente de código compatible; corrección del esquema hacia adelante. No ofrecer down migrations que destruyan datos.
- Configuración JSON debe tener contrato y version_estructura. Entidades y relaciones centrales siguen normalizadas.
- Los CHECK de estados se amplían mediante migraciones explícitas; no guardar estados arbitrarios desde la UI.

## Nomenclatura y evolución

Identificadores propios en español profesional, sin tildes ni ñ. SQL en snake_case; variables/métodos camelCase; clases/interfaces PascalCase. Interfaz y datos conservan español correcto UTF-8. Nombres oficiales exigidos por Docker/PostgreSQL/frameworks no se traducen.

Google y Supabase son integraciones posteriores, no requisitos de instalación. El UUID propio del usuario conserva las relaciones de negocio; las identidades externas verificadas se asocian sin vinculación automática por correo. Los adaptadores de autenticación y almacenamiento evitan rehacer los módulos. La VPS permanece como destino futuro.

## Verificación

Consultar validacion-esquema.json. Se verifica la ejecución SQL sobre PostgreSQL embebido sin esquema Auth simulado, ausencia de filas operativas, RLS y permisos. Este entorno no dispone de Docker Engine: no se afirma haber iniciado el contenedor, probado el login HTTP, la persistencia tras reinicios ni los flujos completos de archivos. Validar esos puntos en el equipo antes de dar por terminado LAY 01.

## Referencias

- Docker PostgreSQL: https://docs.docker.com/guides/postgresql/
- Imagen oficial y secretos: https://www.docker.com/blog/how-to-use-the-postgres-docker-official-image/
- Contraseñas: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- Sesiones: https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html

Consultadas para esta actualización el 6 de octubre de 2026. Los proveedores posteriores se documentarán al implementar sus adaptadores.
