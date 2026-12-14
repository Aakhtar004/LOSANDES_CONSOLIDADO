# Checklist Operativo de Pre-Despliegue y Aceptación en Producción

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América (`LOSANDES_CONSOLIDADO`)  
**Versión de código objetivo:** Tag anotado `canvas-v11-hal078.2` (commit `6dfe823`)  
**Estado global inicial:** `Pendiente de ejecución en VPS`  
**Propósito:** Proveer una lista de verificación secuencial, auditable y sin ambigüedades para validar cada requisito técnico y funcional antes de abrir el sistema a operación empresarial.

> [!IMPORTANT]
> Todos los puntos comienzan en estado **`Pendiente`**. Ninguna fase debe darse por cerrada sin evidencia verificable en terminal, consulta SQL o captura/registro de prueba. Si falla un criterio crítico de seguridad, integridad de datos o descifrado Multi-IA, el despliegue debe detenerse inmediatamente.

---

## Fase 0 — Preparación de Código, Git y Empaquetado (Windows / GitHub Actions)

| ID | Verificación Obligatoria | Responsable | Criterio de Éxito Verificable | Estado |
|---|---|---|---|---|
| `CHK-001` | Verificar código fuente en tag `canvas-v11-hal078.2` (`6dfe823`) sin cambios sin confirmar ni secretos | DevSecOps | `git describe --tags --exact-match` retorna `canvas-v11-hal078.2`; `0` contraseñas o llaves en archivos versionados | `Pendiente` |
| `CHK-002` | Confirmar integridad de `pnpm-lock.yaml` (`lockfileVersion: '9.0'`) en API y Web | DevSecOps | Instalación reproducible con `pnpm@9.15.9 --frozen-lockfile` sin advertencias de deriva | `Pendiente` |
| `CHK-003` | Confirmar compilación Web con variable obligatoria `NEXT_PUBLIC_API_URL=/api/v1` | DevSecOps | El bundle compilado en `.next` no contiene referencias a `http://127.0.0.1:4000/api/v1` en las vistas de cliente (`archivo-documental`, `visor-pdf-modal`) | `Pendiente` |
| `CHK-004` | Confirmar compilación limpia de `gestion-operativa-api` (`nest build`) y `gestion-operativa-web` (`next build`) | DevSecOps | `Exit 0` en ambas compilaciones (`21/21` rutas Web, `dist/main.js` generado) | `Pendiente` |
| `CHK-005` | Validar/empaquetar paquete fuente limpio (**Alternativa B**) vía `.github/workflows/build-production-package.yml`, `deploy/scripts/empaquetar.ps1` o acceso Git directo al tag en el VPS | DevSecOps | Paquete `losandes-<ref>-source.tar.gz` + `.sha256` (sin `.git` ni secretos) listo, o tag verificado en GitHub | `Pendiente` |
| `CHK-006` | Verificar presencia de entorno Python `/opt/pyvenv` con `pymupdf` y `pypdf` en la imagen API compilada en VPS | DevSecOps | Ejecución de prueba `python -c "import pymupdf as fitz, pypdf"` exitosa como usuario `sgoapi` (`uid=10001`) | `Pendiente` |
| `CHK-007` | Verificar arranque directo de contenedores compilados sin `prestart: kill-port` | DevSecOps | Contenedor API (`sgoapi`, `uid=10001`) inicia con `tini` -> `node dist/main.js` y Web (`sgoweb`, `uid=10002`) con `tini` -> `node node_modules/next/dist/bin/next start -p 3000 -H 0.0.0.0` | `Pendiente` |
| `CHK-008` | Transferir paquete fuente `.tar.gz` + `.sha256` al VPS (o clonar `--git-repo` con `git archive`) y compilar secuencialmente `api` → `web` | SysAdmin | `sha256sum -c` en `OK`; `instalar.sh` compila sin errores OOM ni archivos `.env`/`.git` en `/opt/losandes/current` | `Pendiente` |

---

## Fase 1 — Inventario y Línea Base del VPS

| ID | Verificación Obligatoria | Responsable | Criterio de Éxito Verificable | Estado |
|---|---|---|---|---|
| `CHK-009` | Confirmar sistema operativo soportado (`Debian 12` o `Ubuntu 24.04 LTS`, `x86_64`) | SysAdmin | `cat /etc/os-release` y `uname -m` validados | `Pendiente` |
| `CHK-010` | Validar recursos de hardware (vCPU, RAM, **Swap `>= 4 GB` obligatoria en VPS de `4 GB RAM` para compilar Next.js/API** y disco libre) | SysAdmin | `lscpu`, `free -h`, `df -h` cumplen mínimo operacional (`>= 4 GB RAM + >= 4 GB Swap`, `>= 50 GB` disco libre) | `Pendiente` |
| `CHK-011` | Configurar zona horaria `America/Lima` y sincronización horaria NTP | SysAdmin | `timedatectl` muestra `Time zone: America/Lima` y `System clock synchronized: yes` | `Pendiente` |
| `CHK-012` | Verificar instalación de Docker Engine y Docker Compose v2 | SysAdmin | `docker --version` y `docker compose version` responden sin errores | `Pendiente` |
| `CHK-013` | Verificar instalación de Nginx, Certbot (`python3-certbot-nginx`), UFW y Fail2ban | SysAdmin | Binarios disponibles y servicios listos para configuración | `Pendiente` |
| `CHK-014` | Activar `unattended-upgrades` para parches automáticos de seguridad del SO | SysAdmin | `systemctl is-active unattended-upgrades` devuelve `active` | `Pendiente` |
| `CHK-015` | Crear estructura estándar `/opt/losandes/{releases,current,shared/{postgresql,documentos,logs},scripts,configuracion}` y `/var/backups/losandes/{postgresql,documentos,manifiestos}` | SysAdmin | Directorios creados; `/opt/losandes/shared/documentos` (y sus 7 subcarpetas) con propiedad UID `10001` (`sgoapi`) | `Pendiente` |

---

## Fase 2 — Hardening SSH, Usuarios, Firewall UFW y `DOCKER-USER`

| ID | Verificación Obligatoria | Responsable | Criterio de Éxito Verificable | Estado |
|---|---|---|---|---|
| `CHK-016` | Crear usuario administrativo no-root con `sudo` y verificar membresía controlada (restringir grupo `docker`) | DevSecOps | Acceso operativo validado con usuario propio sin usar `root` directo | `Pendiente` |
| `CHK-017` | Configurar llave SSH `Ed25519` y probar acceso en **segunda sesión paralela** | SysAdmin | Autenticación por llave pública exitosa antes de cerrar sesión inicial | `Pendiente` |
| `CHK-018` | Endurecer `/etc/ssh/sshd_config` (`PermitRootLogin no`, `PasswordAuthentication no`, `MaxAuthTries 3`) y recargar `sshd` | DevSecOps | `sshd -t` sin errores; intento de acceso con contraseña rechazado (`Permission denied (publickey)`) | `Pendiente` |
| `CHK-019` | Validar disponibilidad de consola web/serial VNC de emergencia en el panel del proveedor VPS | SysAdmin | Acceso de rescate comprobado en caso de bloqueo SSH o firewall | `Pendiente` |
| `CHK-020` | Habilitar y comprobar Fail2ban (`sshd`) | DevSecOps | `fail2ban-client status sshd` muestra jail activo | `Pendiente` |
| `CHK-021` | Configurar UFW permitiendo únicamente `22/tcp` (o IP/VPN fija), `80/tcp` y `443/tcp` | DevSecOps | `ufw status verbose` muestra política entrante `deny (incoming)` | `Pendiente` |
| `CHK-022` | Configurar cadena `DOCKER-USER` en `/etc/ufw/after.rules` bloqueando tráfico WAN directo a puentes Docker | DevSecOps | `iptables -L DOCKER-USER -n -v` refleja reglas activas y persistentes tras `ufw reload` | `Pendiente` |
| `CHK-023` | Confirmar en Docker Compose que Web escucha solo en `127.0.0.1:3000`, API en `127.0.0.1:4000` y `base-datos` en `red_interna_bd` (`internal: true`) | DevSecOps | `ss -tulnp` muestra exclusivamente `127.0.0.1:3000/4000` y ningún puerto `5432/5433` expuesto en `0.0.0.0` | `Pendiente` |
| `CHK-024` | Ejecutar escaneo externo `nmap` desde un equipo ajeno al VPS | DevSecOps | Solo puertos `22`, `80` y `443` abiertos; `3000`, `4000`, `5432` y `5433` aparecen filtrados/cerrados | `Pendiente` |

---

## Fase 3 — Base de Datos PostgreSQL 17, Migraciones y Datos Empresariales

| ID | Verificación Obligatoria | Responsable | Criterio de Éxito Verificable | Estado |
|---|---|---|---|---|
| `CHK-025` | Inicializar secreto `/etc/losandes/secrets/contrasena-bd.txt` (`chmod 600`) antes del primer arranque de `base-datos` | DBA | Archivo presente con contraseña fuerte aleatoria (>= 24 caracteres) | `Pendiente` |
| `CHK-026` | Desplegar contenedor `postgres:17-bookworm` sobre `/opt/losandes/shared/postgresql` | DBA | `pg_isready -U administrador_bd -d gestion_operativa` responde `accepting connections` | `Pendiente` |
| `CHK-027` | **Escenario B (recomendado):** Exportar roles globales (`pg_dumpall --roles-only`) y restaurar respaldo verificado de `gestion_operativa` (`198 MB` base, ya incluye `01`–`15`, políticas RLS y permisos). **Escenario A (BD nueva):** Aplicar Etapa `01` (`--hasta 1`), ejecutar `configurar-conexiones.sql`, aplicar `02`–`14` (`--hasta 14`), verificar huella real de Etapa `15` (`e79de57e...`, discrepancia preexistente `HAL-062` frente a `7d8b3633...` en `manifiesto.json`) y aplicarla vía `psql`, habilitando `WITH INHERIT TRUE` y permisos `SELECT` auth sobre `membresias`/`roles`/`organizaciones` (sin tocar `manifiesto.json`) | DBA | `control_migraciones.aplicadas` contiene etapas `01`..`15` íntegras y `/api/v1/autenticacion/iniciar-sesion` + `ProcesadorOutboxService` funcionan sin `42501` (`Base_Datos_Gestion_Operativa_v06/` permanece inmutable) | `Pendiente` |
| `CHK-028` | Configurar contraseñas fuertes distintas en producción para `conexion_autenticacion` y `conexion_operativa` (`configurar-conexiones.sql`) | DBA | Ambos roles poseen `NOINHERIT`, `NOBYPASSRLS`, `NOSUPERUSER` y **no** conservan claves locales de desarrollo | `Pendiente` |
| `CHK-029` | Verificar estado de propuestas en `propuestas_migracion/` (`16`, `17`, `18`) y autorización expresa | DBA / Responsable | Confirmado que `16` y `17` (`ROLLBACK;`) **no** se ejecutan automáticamente; si hay autorización expresa para Migración 18 (`10×10 cm`), verificar `SHA-256` `03C93101259900DAB659B31FBF8F7BF6D7B8C24DDCFD72A1747BC99AE694C22E` | `Pendiente` |
| `CHK-030` | (Solo si Migración 18 fue autorizada) Ejecutar `20261127_18_microceldas_10cm_persistencia_hal078.sql` y validar GiST + trigger | DBA | `EXCLUDE USING gist` (`asignaciones_cuadrantes_no_solapamiento_excl`), `btree_gist`, `intarray` y `trg_validar_no_solapamiento_subceldas` activos; `has_function_privilege('ejecucion_operativa', ...)` = `true` | `Pendiente` |
| `CHK-031` | Validar reconciliación de datos empresariales tras restauración | DBA | Conteo en `operacion.asignaciones_cuadrantes_inventario` coincide con línea base (`136` activo, `296` liberado, `33` reubicado = `465` o conteo actualizado validado), `0` huérfanos FK | `Pendiente` |
| `CHK-032` | Migrar archivos físicos (`59.37 MB` locales) a `/opt/losandes/shared/documentos` respetando las `7` subcarpetas | SysAdmin / DBA | Permisos asignados a `uid=10001`; prueba aleatoria de `sha256sum` coincide con `operacion.versiones_documentos.huella_sha256` | `Pendiente` |
| `CHK-033` | Verificar registro de credenciales IA en `operacion.configuraciones_ia_organizacion` | DBA | Proveedor `Google Gemini` (u otros configurados) conserva `estado_conexion = 'validado'` y datos cifrados intactos | `Pendiente` |
| `CHK-034` | Verificar triggers de auditoría y saneador de secretos `[REDACTADO]` | DBA | `seguridad.saneador_json_auditoria` y triggers en tablas de `seguridad` y `operacion` activos | `Pendiente` |

---

## Fase 4 — Variables de Entorno y Secretos en `/etc/losandes`

| ID | Verificación Obligatoria | Responsable | Criterio de Éxito Verificable | Estado |
|---|---|---|---|---|
| `CHK-035` | Crear `/etc/losandes/production.env` desde `deploy/.env.example` con `NODE_ENV=production`, `PUERTO_API=4000`, `SGO_PERMITIR_SIMULADOR_IA=false`, `SGO_SRC_ROOT=.`, `SGO_BUILD_MAX_OLD_SPACE_MB=2048` y `SGO_IMAGE_TAG=canvas-v11-hal078.2` | DevSecOps | Permisos estrictos (`root:root`, `chmod 0600`, sin lectura para grupo ni `others`) | `Pendiente` |
| `CHK-036` | Configurar `WEB_ORIGEN=https://<dominio_real>` exactamente coincidente con la URL del navegador | DevSecOps | Sin barra final extra ni `http://localhost:3000` residual | `Pendiente` |
| `CHK-037` | Configurar variables de BD (`BD_HOST=base-datos`, `BD_PUERTO=5432`, `BD_NOMBRE=gestion_operativa`, `BD_USUARIO_AUTH`, `BD_CONTRASENA_AUTH`, `BD_USUARIO_OPERATIVO`, `BD_CONTRASENA_OPERATIVO`) | DevSecOps | Conexión exitosa de ambos pools en logs de arranque de `api` sin usar claves por defecto | `Pendiente` |
| `CHK-038` | Configurar `RUTA_ALMACENAMIENTO_LOCAL=/var/lib/losandes/archivos` apuntando al volumen montado desde `/opt/losandes/shared/documentos` | DevSecOps | API (`uid=10001`) escribe y lee en las `7` subcarpetas persistentes del host | `Pendiente` |
| `CHK-039` | Instalar `/etc/losandes/secrets/llave-maestra-ia.txt` (`chown root:10001` y `chmod 0640` para lectura del contenedor `api` `uid=10001`) y definir `SGO_IA_MASTER_KEY_FILE=/run/secrets/llave_maestra_ia` | DevSecOps | Secreto coincidente con la llave que cifró las API keys existentes en BD (`>= 16` caracteres) y legible por `/run/secrets/llave_maestra_ia` | `Pendiente` |
| `CHK-040` | Guardar copia cifrada/offline de `llave-maestra-ia.txt` y `contrasena-bd.txt` fuera del VPS | Responsable | Custodia verificada en gestor seguro/bóveda externa | `Pendiente` |
| `CHK-041` | Confirmar ausencia total de `.env` con secretos dentro del paquete o repositorio Git | DevSecOps | `git status` y contenido de `/opt/losandes/current` libres de secretos en texto plano | `Pendiente` |

---

## Fase 5 — DNS / No-IP, Nginx, Certbot, HSTS y Systemd

| ID | Verificación Obligatoria | Responsable | Criterio de Éxito Verificable | Estado |
|---|---|---|---|---|
| `CHK-042` | Verificar resolución DNS del dominio o subdominio No-IP (`ddns.net`) hacia la IP pública del VPS | SysAdmin | `dig +short <dominio>` devuelve exactamente la IPv4 pública del VPS | `Pendiente` |
| `CHK-043` | Evaluar política de tasa de Let's Encrypt si se utiliza un subdominio compartido `ddns.net` | SysAdmin | Planificado dominio propio o comprobada disponibilidad de cuota ACME antes de emitir certificados | `Pendiente` |
| `CHK-044` | Instalar configuración Nginx (`deploy/nginx/losandes.conf` y `deploy/nginx/snippets/seguridad-losandes.conf`) | SysAdmin | `nginx -t` devuelve `syntax is ok` y `test is successful` | `Pendiente` |
| `CHK-045` | Emitir certificado TLS mediante Certbot en modo webroot sin alterar la plantilla Nginx (`certbot certonly --webroot -w /var/www/certbot`) | SysAdmin | Certificado válido emitido; luego activar vhost HTTPS completo en puerto `443` y redirección `301` desde `:80` | `Pendiente` |
| `CHK-046` | Validar renovación automática de Certbot (`certbot renew --dry-run`) | SysAdmin | Simulación de renovación exitosa y timer `certbot.timer` activo | `Pendiente` |
| `CHK-047` | Activar `Strict-Transport-Security` (HSTS) en `seguridad-losandes.conf` tras confirmar TLS operativo | DevSecOps | Cabecera HSTS presente solo sobre respuestas HTTPS estables | `Pendiente` |
| `CHK-048` | Verificar directiva CSP en `seguridad-losandes.conf` compatible con `VisorPdfModal` (`frame-src 'self' blob:`) y Canvas V11 | DevSecOps | Visor PDF integrado renderiza `blob:` sin bloqueos de CSP en consola | `Pendiente` |
| `CHK-049` | Instalar y habilitar unidades `losandes-stack.service`, `losandes-backup.service` y `losandes-backup.timer` | SysAdmin | `systemctl is-enabled` devuelve `enabled` para stack y timer de respaldo | `Pendiente` |
| `CHK-050` | Ejecutar script automatizado de salud `deploy/scripts/verificar.sh --url https://<dominio>` | SysAdmin | Salida limpia con todas las comprobaciones de contenedores, loopback, PyMuPDF, BD y TLS en verde | `Pendiente` |

---

## Fase 6 — Pruebas de Aceptación en Producción (`P01`–`P20` base; ampliadas a `P21`–`P24` en la Guía Maestra)

Ejecutar en navegador real (Playwright / verificación controlada) contra la URL pública HTTPS final `https://<dominio>`:

| Código | Prueba de Aceptación Funcional y de Seguridad | Resultado Esperado | Estado |
|---|---|---|---|
| `P01` | Acceso a `http://<dominio>` y `https://<dominio>` | Redirección `301` hacia HTTPS; candado TLS válido; cabeceras `X-Frame-Options`, `X-Content-Type-Options`, `CSP` y `HSTS` presentes | `Pendiente` |
| `P02` | Sondeo de disponibilidad API y BD vía `GET https://<dominio>/api/v1/autenticacion/estado-inicial` | Respuesta `HTTP 200` con `{"inicializado": true}` | `Pendiente` |
| `P03` | Verificación de superficie reducida (Swagger no montado) | `GET /api`, `/docs`, `/api/docs`, `/api/v1/docs` retornan `404` | `Pendiente` |
| `P04` | Inicio de sesión real con cuenta `Administracion` | `POST /api/v1/autenticacion/iniciar-sesion` `200 OK`; cookie `sesion_token` marcada con `HttpOnly`, `Secure` y `SameSite=Lax` | `Pendiente` |
| `P05` | Protección contra fuerza bruta en login | `5` intentos con clave inválida bloquean temporalmente la cuenta durante `15` min (`CUENTA_BLOQUEADA`); luego desbloquear/esperar | `Pendiente` |
| `P06` | Carga de `/inicio` sin fugas a `localhost`/`127.0.0.1` | `0` peticiones fallidas a `127.0.0.1:4000`, `0` errores CORS o *Mixed Content* en consola del navegador | `Pendiente` |
| `P07` | Módulo M03 (`/inventario-deposito`): carga de `ALM-LOA-COMPLEJO` (Pisos 1 y 2) | Renderizado correcto de `#v4MapCanvas` (`MotorCapasV11`), celdas ocupadas `#efb151`, zoom/paneo fluidos | `Pendiente` |
| `P08` | Inteligencia Espacial M03 (`metricas-espaciales` y medición `#modeMeasure`) | Coincidencia de área CAD vs operativa (`53,90 vs 49,00 m²` en `Franja Superior de Estiba SC`) | `Pendiente` |
| `P09` | Módulo M06 (`/archivo-documental`) sin KPIs y desacople `COR-08` | `0` tarjetas estadísticas KPI visibles; expedientes e historial de salidas visibles correctamente | `Pendiente` |
| `P10` | Extracción asistida PDF (`ExtractorPdfDeclaracionService` + `/opt/pyvenv`) | Carga de PDF real (`<= 25 MB`, `%PDF-`) extrae bloques I–V mediante `pymupdf` sin extraer ítems de sección VI | `Pendiente` |
| `P11` | `VisorPdfModal` y descarga directa de PDF desde M06 | URL usa ruta relativa `/api/v1/documentos/versiones/...`; el `<iframe>` `blob:` previsualiza y descarga correctamente | `Pendiente` |
| `P12` | Validación de rechazo de archivos maliciosos o sobredimensionados | Archivo no-PDF renombrado a `.pdf` rechazado por firma `%PDF-`; carga `> 25 MB` rechazada por API; payload `> 55m` rechazado por Nginx (`413`) | `Pendiente` |
| `P13` | Centro Multi-IA (`/configuracion/integraciones-ia`) y RBAC estricto | Administrador descifra y prueba credencial existente (`Google Gemini`); usuario con rol `Gerencia` o `Operador` recibe `HTTP 403` | `Pendiente` |
| `P14` | Prevención SSRF en Centro Multi-IA (`SeguridadEndpointIaUtil`) | Intento de registrar `http://169.254.169.254/latest/meta-data` o `http://127.0.0.1:4000` rechazado con `HTTP 400` | `Pendiente` |
| `P15` | Asistente Logístico «Los Andes» en solo lectura | Responde consultas operativas o degrada a Modo A determinístico sin exponer API keys ni facturación a operadores | `Pendiente` |
| `P16` | Verificación de módulos complementarios (`M00`, `M01`, `M02`, `M04`, `M05`, `M07`, `M08`) | M00–M05 cargan sin errores `5xx`; `/pendientes/clave-sol` (M07) y `/pendientes/simplificadas` (M08) muestran estado informativo | `Pendiente` |
| `P17` | Auditoría transaccional y Outbox | Acción de prueba queda registrada en `seguridad.eventos_auditoria` con `[REDACTADO]` y genera notificación vía `ProcesadorOutboxService` | `Pendiente` |
| `P18` | Verificación externa de aislamiento de puertos (`nmap`) | Confirmado desde fuera del VPS que ningún puerto interno (`3000`, `4000`, `5432`, `5433`) responde al exterior | `Pendiente` |
| `P19` | Ejecución real de `respaldo.sh` + ensayo de restauración en BD aislada (`restaurar.sh --modo ensayo --manifiesto <json>`) | Dump `.dump` + archivo documental + manifiesto `SHA-256` generados y restaurados limpiamente en base temporal descartable | `Pendiente` |
| `P20` | Prueba de resiliencia ante reinicio controlado del VPS o `losandes-stack.service` | Stack, Nginx y BD arrancan automáticamente sin intervención manual; datos y PDFs intactos | `Pendiente` |

---

## Fase 7 — Acta de Decisión Go / No-Go

> [!WARNING]
> **Criterios de No-Go (Abortar Salida a Producción):** Cualquier fallo en `CHK-018`..`CHK-024` (hardening/firewall), `CHK-028`..`CHK-034` (contraseñas reales BD e integridad de datos), `CHK-039` (llave maestra IA), `P04`, `P10`, `P11`, `P13`, `P14` o `P19` obliga a mantener el acceso público cerrado hasta su resolución completa.

| Concepto | Detalle a Completar en Ventana de Despliegue | Estado |
|---|---|---|
| **Fecha y hora de evaluación (`America/Lima`)** | `____ / ____ / 202_ — __:__` | `Pendiente` |
| **Versión / Tag desplegado** | `canvas-v11-hal078.2` (`6dfe823`) | `Pendiente` |
| **Estado de Migración 18 (`10×10 cm`)** | `[ ] No aplicada (01–15)  /  [ ] Aplicada con autorización expresa` | `Pendiente` |
| **Pruebas `P01`–`P20` base (y `P21`–`P24` extendidas en Guía Maestra) aprobadas** | `__/20` (`__/24` integral) | `Pendiente` |
| **Decisión Final** | **`[ ] GO (Autorizado)`** / **`[ ] NO-GO (Retenido)`** | `Pendiente` |
| **Responsable Técnico / Firma** | Nombre: _________________________ | `Pendiente` |
