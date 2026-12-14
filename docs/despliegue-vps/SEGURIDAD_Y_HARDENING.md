# Seguridad Operativa y Hardening de Producción

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América (`LOSANDES_CONSOLIDADO`)  
**Versión auditada:** Tag `canvas-v11-hal078.2` (commit `6dfe823`)  
**Estándares de referencia:** OWASP Top 10 (2021), CIS Benchmark Debian/Ubuntu Linux, CIS Docker Benchmark, recomendaciones Mozilla SSL/TLS.

---

## 1. Hardening del Sistema Operativo (Debian 12 / Ubuntu 24.04 LTS)

El sistema operativo anfitrión constituye la base de confianza de los contenedores, de Nginx y de los secretos en `/etc/losandes`. Deben aplicarse las siguientes medidas desde la provisión inicial del VPS:

1. **Actualizaciones automáticas de seguridad (`unattended-upgrades`):**
   - Habilitar la instalación automática de parches de seguridad en `/etc/apt/apt.conf.d/20auto-upgrades` y `/etc/apt/apt.conf.d/50unattended-upgrades`.
   - Configurar reinicio automático únicamente en ventana controlada de madrugada si un parche de kernel lo requiere, o notificación por bitácora para reinicio supervisado.
2. **Zona horaria y sincronización NTP:**
   - Establecer `America/Lima` (`timedatectl set-timezone America/Lima`) para que las marcas temporales de `losandes-backup.timer`, logs de Nginx, `Fail2ban` y auditorías coincidan exactamente con `operacion.organizaciones.zona_horaria` (`America/Lima` en `01_identidad.sql`).
   - Verificar `timedatectl status` confirmando `NTP service: active`. Desfasajes de reloj invalidan verificaciones TLS/ACME y alteran el cálculo de expiración de sesiones (`24` h) o bloqueos temporales (`15` min).
3. **Endurecimiento de kernel (`sysctl`) compatible con Docker:**
   - Activar protección contra ataques SYN flood (`net.ipv4.tcp_syncookies = 1`), rechazo de paquetes ICMP redirects (`accept_redirects = 0`, `send_redirects = 0`) y `rp_filter = 1`.
   - **Nota técnica sobre `ip_forward`:** Docker requiere `net.ipv4.ip_forward = 1` para enrutar tráfico entre contenedores y hacia Internet (por ejemplo, para que `api` consuma APIs externas de IA por HTTPS). **No** establecer `ip_forward = 0` globalmente o se perderá conectividad en los contenedores; en su lugar, el aislamiento de red se controla mediante la cadena `DOCKER-USER` y redes `internal: true`.
4. **Minimización de servicios:**
   - Desactivar y eliminar demonios no necesarios en el host (servidores de correo local expuestos, `cups`, `avahi-daemon`, `rpcbind`).

---

## 2. Modelo de Usuarios Linux y Riesgos del Grupo `docker`

En producción debe aplicarse el principio de mínimo privilegio separando los usuarios administrativos del sistema, las cuentas operativas y el usuario interno del contenedor API:

1. **Usuario administrador humano (`sudo` auditado, sin `root` interactivo):**
   - Crear una cuenta nominativa (por ejemplo `opsadmin`) con contraseña robusta para `sudo` y acceso exclusivo por llave SSH `Ed25519`.
   - Prohibir el inicio de sesión directo como `root` por SSH.
2. **Advertencia crítica sobre el grupo `docker`:**
   - El socket `/var/run/docker.sock` posee permisos de escritura para `root` y el grupo `docker`. Cualquier usuario perteneciente al grupo `docker` puede lanzar un contenedor montando `/` del host (`-v /:/mnt`) y obtener privilegios **`root` absolutos** en segundos.
   - **Mitigación recomendada:** No agregar cuentas de uso cotidiano ni cuentas de automatización sin control al grupo `docker`. Operar el stack preferentemente mediante `sudo systemctl start/stop/restart losandes-stack.service` y reglas acotadas en `/etc/sudoers.d/` para los scripts firmados en `/opt/losandes/scripts/`, reduciendo el uso directo del grupo `docker` al mínimo indispensable.
3. **Usuarios no-root dentro de los contenedores (`sgoapi` `uid=10001` y `sgoweb` `uid=10002`):**
   - El proceso Node.js de `gestion-operativa-api` y sus subprocesos Python (`/opt/pyvenv/bin/python`) se ejecutan bajo el usuario sin privilegios `sgoapi` (`uid=10001`, `gid=10001`); el frontend `gestion-operativa-web` se ejecuta bajo `sgoweb` (`uid=10002`, `gid=10002`).
   - En el host, `/opt/losandes/shared/documentos` (y sus `7` subcarpetas) debe pertenecer al UID `10001` (`chown -R 10001:10001 /opt/losandes/shared/documentos`), con permisos `0750` para directorios y `0640` para archivos.
4. **Permisos estrictos en `/etc/losandes`:**
   - `/etc/losandes/production.env`: propietario `root:root`, permisos estrictos `0600` (sin lectura para grupo ni `others`).
   - `/etc/losandes/secrets/contrasena-bd.txt`: propietario `root:root`, permisos estrictos `0600` (solo lectura/escritura por `root`).
   - `/etc/losandes/secrets/llave-maestra-ia.txt`: propietario `root:10001`, permisos exactos `0640` para permitir lectura al grupo `10001` (`sgoapi`) cuando Docker proyecta el secreto en `/run/secrets/llave_maestra_ia` bajo `cap_drop: ALL`, evitando acceso a otros usuarios del host.

---

## 3. Hardening SSH, Fail2ban y Rescate por Consola del Proveedor

### 3.1 Configuración Endurecida de OpenSSH (`/etc/ssh/sshd_config.d/99-losandes.conf`)

- Utilizar criptografía moderna **`Ed25519`** (`ssh-keygen -t ed25519 -a 64`) en el equipo administrador.
- Directivas recomendadas:
  - `PermitRootLogin no`
  - `PasswordAuthentication no`
  - `KbdInteractiveAuthentication no`
  - `PubkeyAuthentication yes`
  - `MaxAuthTries 3`
  - `LoginGraceTime 30`
  - `X11Forwarding no`
  - `AllowUsers opsadmin` (ajustar al usuario administrativo real creado).

> [!CAUTION]
> Nunca cierre la sesión SSH inicial después de editar `sshd_config` o reglas de UFW sin probar previamente la conexión en **una segunda terminal independiente**. Si se pierde el acceso por error de configuración, el único rescate disponible es la **consola web / VNC / serial de emergencia** ofrecida en el panel de control del proveedor del VPS, por lo que debe verificarse que sus credenciales de panel estén operativas y protegidas con 2FA en la cuenta del proveedor.

### 3.2 Protección Activa con Fail2ban

Configurar `/etc/fail2ban/jail.local` con:
- **`[sshd]`:** `enabled = true`, `backend = systemd`, `maxretry = 5`, `findtime = 10m`, `bantime = 1h` (escalable en reincidentes).
- **Jails opcionales de Nginx:** `nginx-http-auth` y `nginx-botsearch` apuntando a `/var/log/nginx/error.log` y `/var/log/nginx/access.log` para bloquear escáneres automáticos de vulnerabilidades (`/wp-admin`, `.env`, etc.).

---

## 4. Firewall UFW y Mitigación Exacta del Bypass de Docker

### 4.1 Por qué Docker Evade UFW por Defecto

Cuando Docker publica un puerto con `-p 4000:4000` (que internamente vincula `0.0.0.0:4000`), crea reglas DNAT en `iptables` (`nat PREROUTING`) y reglas de paso en la cadena `DOCKER` (`filter FORWARD`) que **se evalúan antes** de que el tráfico llegue a las reglas de UFW. Como resultado, ejecutar `ufw deny 4000` o `ufw deny 5432` **no bloquea** los puertos publicados en Docker si escuchan en `0.0.0.0`.

### 4.2 Doble Capa Obligatoria en `LOSANDES_CONSOLIDADO`

1. **Capa 1 — Aislamiento de interfaz en Docker Compose:**
   - Los servicios `web` y `api` se vinculan explícitamente a loopback: `127.0.0.1:3000:3000` y `127.0.0.1:4000:4000`. Ninguna interfaz de red pública recibe tráfico hacia ellos.
   - El servicio `base-datos` pertenece exclusivamente a la red `red_interna_bd` configurada con `internal: true` y **no declara sección `ports:`**. No existe ningún puerto PostgreSQL abierto ni siquiera en `127.0.0.1` del host (la administración puntual se realiza con `docker compose exec -T base-datos psql ...`).
2. **Capa 2 — Reglas en la cadena `DOCKER-USER` (`/etc/ufw/after.rules`):**
   - Docker garantiza evaluar la cadena `DOCKER-USER` antes de sus propias reglas `DOCKER`. Añadir al final de `/etc/ufw/after.rules` (sustituyendo `eth0` por la interfaz pública real mostrada por `ip route show default`):
     ```text
     *filter
     :DOCKER-USER - [0:0]
     -A DOCKER-USER -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN
     -A DOCKER-USER -i eth0 -j DROP
     -A DOCKER-USER -j RETURN
     COMMIT
     ```
   - De este modo, cualquier paquete entrante desde Internet (`eth0`) dirigido a subredes internas de contenedores es descartado por el kernel aunque alguien publicara accidentalmente un puerto sin `127.0.0.1`. Los contenedores siguen pudiendo iniciar conexiones salientes (por ejemplo hacia APIs IA) gracias a `ESTABLISHED,RELATED`.
3. **Verificación externa obligatoria con `nmap`:**
   Desde otro equipo fuera del VPS, ejecutar:
   ```bash
   nmap -Pn -sT -p 22,80,443,3000,4000,5432,5433 <IP_PUBLICA_VPS>
   ```
   El resultado aceptable exige ver **abiertos** únicamente `22` (si no se restringió a VPN), `80` y `443`; los puertos `3000`, `4000`, `5432` y `5433` deben reportar `closed` o `filtered`.

---

## 5. Auditoría OWASP Top 10 Específica del Código Real

La tabla y secciones siguientes reflejan estrictamente el comportamiento real verificado en `gestion-operativa-api` y `gestion-operativa-web` (`canvas-v11-hal078.2`):

| Categoría OWASP | Control Implementado en Código / Infraestructura | Hallazgo / Limitación Real y Mitigación Operativa |
|---|---|---|
| **A01 — Broken Access Control / IDOR / BOLA** | `AuthGuard` + `RolesGuard` + `@PermisoRequerido(modulo, accion)` + verificación `organizacionId`. En PostgreSQL: `SET LOCAL ROLE ejecucion_operativa` + RLS con `seguridad.tiene_permiso(...)`. Multi-IA restringido en `IntegracionesIaService.verificarPermisoAdministracion` (`Administracion` / `transversal: configurar`, `403` para `Gerencia` y otros). | Asistente Logístico (`AsistenteLogisticoController`) en solo lectura. Mantener la regla de no otorgar `BYPASSRLS` ni `SUPERUSER` a `conexion_operativa` ni `conexion_autenticacion`. |
| **A02 — Cryptographic Failures** | Contraseñas en `Argon2id` (`64 MiB`, `t=3`, `p=1`). Sesiones de `32` bytes CSPRNG almacenadas como `SHA-256` en `seguridad.sesiones_usuarios`. API keys IA cifradas con `AES-256-GCM` (`iv` 12 bytes + `authTag`) vía `CifradoCredencialesUtil` sin fallback en código. TLS 1.2/1.3 en Nginx. | En `DatabaseProvider` (`database.provider.ts`) existen valores fallback de desarrollo local para `BD_CONTRASENA_AUTH` y `BD_CONTRASENA_OPERATIVO` si faltan las variables de entorno: es **crítico** definirlas con claves fuertes en `/etc/losandes/production.env` y cambiarlas en PostgreSQL. |
| **A03 — Injection (SQLi & Path Traversal)** | Consultas SQL parametrizadas (`$1, $2...`) en `pg`; `ValidationPipe` global (`whitelist: true`, `forbidNonWhitelisted: true`, `transform: true`). En archivos (`AlmacenamientoLocalService`): `path.basename()`, lista blanca de `6` contenedores + `borradores-pdf` y validación `startsWith(rutaBase)`. | Revisar futuras consultas SQL dinámicas para garantizar que jamás interpolen parámetros de usuario fuera de `$n`. |
| **A03 / XSS y CSP** | React 19 escapa salidas por defecto (no se detecta `dangerouslySetInnerHTML` en las vistas revisadas). Tipografía local en `globals.css` sin dependencias CDN externas. | **Observación importante de sesión:** `AutenticacionController` emite cookie `HttpOnly`, pero además devuelve `token` en JSON y `ClienteApi` (`cliente-api.ts`) / `ProveedorAutenticacion` (`proveedor-autenticacion.tsx`) persisten `sesion_token` en `localStorage` y lo envían en `Authorization: Bearer` (y `AuthGuard` también lee `req.query.token`). Esto incrementa la criticidad de mantener una **CSP estricta** contra XSS y sugiere como mejora futura en rama `feature/*` migrar `ClienteApi` para usar exclusivamente la cookie `HttpOnly`. |
| **CSRF (Cross-Site Request Forgery)** | Cookie `sesion_token` con `SameSite=Lax`, `HttpOnly` y `Secure` (`NODE_ENV=production`). CORS estricto en `main.ts` con `origin: process.env.WEB_ORIGEN` y `credentials: true`. | Las peticiones mutadoras con `Content-Type: application/json` o cabeceras personalizadas (`x-organizacion-id`, `Idempotency-Key`, `If-Match`) requieren preflight CORS si provienen de otro origen, bloqueando ataques CSRF simples desde formularios externos. |
| **A04 / A07 — Autenticación y Fuerza Bruta** | Bloqueo temporal de `15` min tras `5` intentos fallidos en `AutenticacionRepositorio`. Hash de sesiones por `SHA-256`. En `deploy/nginx/losandes.conf`: `limit_req_zone ... rate=10r/m` (`burst=5 nodelay`, HTTP `429`) sobre `/api/v1/autenticacion/iniciar-sesion`. | **Sin MFA nativo actualmente.** Si en el futuro se añade rate-limit a nivel de Express/NestJS detrás de Nginx, configurar `app.set('trust proxy', 1)` en `main.ts`. |
| **A05 — Security Misconfiguration** | `@nestjs/swagger` está en `package.json` pero `SwaggerModule` **no está montado** en `main.ts`. `FiltroExcepcionesGlobal` oculta stacktraces al cliente y devuelve `solicitudId`. | Asegurar `server_tokens off;` en Nginx y no exponer puertos `3000`/`4000` ni mapas `.map` innecesarios. |
| **A10 — SSRF (Server-Side Request Forgery)** | `SeguridadEndpointIaUtil` exige `HTTPS` (solo permite `http://localhost` si el proveedor lo admite y se autoriza expresamente), bloquea IPs privadas RFC1918, `169.254.169.254`, `metadata.google.internal`, `.internal`, `.local`, IPv4-mapped IPv6, realiza `dns.promises.lookup(..., { all: true })` contra DNS rebinding, bloquea cabeceras sensibles (`host`, `cookie`, `x-forwarded-for`, etc.) y acota respuestas a `5 MB`. | Evitar otorgar permisos `permitirHostLocal` en producción salvo necesidad justificada de túnel local auditado. |

### 5.1 Política CSP Compatible con Canvas V11, Next.js 15 y `VisorPdfModal`

En `deploy/nginx/snippets/seguridad-losandes.conf`, la cabecera `Content-Security-Policy` debe diseñarse teniendo en cuenta dos restricciones técnicas reales del código:
1. **`VisorPdfModal` (`visor-pdf-modal.tsx` línea `458`):** descarga el PDF como `Blob` autenticado, crea una URL en memoria (`URL.createObjectURL(pdfBlob)`) y la renderiza dentro de `<iframe id="visorPdfIframe" src={blobUrl}>`. Por tanto, **debe incluir `frame-src 'self' blob:` y `object-src 'self' blob:`**. Si se coloca `frame-src 'none'` o `frame-src 'self'`, la vista previa de PDFs fallará en blanco.
2. **Next.js 15 App Router y Tailwind CSS:** en compilación sin *nonces* dinámicos por petición, los scripts de hidratación inline de Next.js requieren `'unsafe-inline'` en `script-src` y `style-src` (nunca `'unsafe-eval'` en producción). Además, el sistema **no** carga fuentes de Google ni scripts de terceros (`globals.css` usa tipografía de sistema), por lo que puede mantenerse cerrada a `'self'`:

```nginx
add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-src 'self' blob:; object-src 'self' blob:; worker-src 'self' blob:; media-src 'self' blob:; frame-ancestors 'self'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests;" always;
```

> [!TIP]
> Con esta política CSP, el renderizador 2D `#v4MapCanvas` (`MotorCapasV11`), la descarga de blobs de `ClienteApi` y el visor PDF integrado `VisorPdfModal` funcionan sin restricciones, bloqueando al mismo tiempo la carga de scripts o iframes hacia dominios externos no autorizados.

---

## 6. Seguridad Documental y Centro Multi-IA

### 6.1 Controles sobre Documentos Subidos (`M00`–`M06`)

- **Validación binaria real:** `ExtractorPdfDeclaracionService` valida tamaño (`> 0` bytes y `<= 25 MB`) y firma mágica `%PDF-` en los primeros 8 bytes del buffer antes de invocar a Python (`pymupdf`/`pypdf`).
- **Aislamiento de almacenamiento:** Los archivos se guardan con prefijo `UUID` en `/opt/losandes/shared/documentos` (fuera de cualquier carpeta servida estáticamente por Nginx). Nginx **nunca** debe publicar `/opt/losandes/shared/documentos` como `alias` o `root`; todo acceso pasa obligatoriamente por `DocumentosController` (`AuthGuard` + verificación de `organizacion_id` en PostgreSQL).
- **Límites de tamaño coordinados:** `25 MB` archivo PDF -> `50mb` JSON Express en `main.ts` -> `55m` en Nginx `client_max_body_size`.
- **Antivirus opcional (ClamAV):** Dado que `LOSANDES_CONSOLIDADO` procesa PDFs recibidos de terceros (declaraciones de ingreso, documentos aduaneros), si el VPS dispone de **8 GB de RAM o más**, se recomienda instalar `clamav-daemon` y programar un escaneo nocturno (`clamdscan --multiscan /opt/losandes/shared/documentos`) o cuarentena de alertas. En VPS de `4 GB` de RAM, evaluar `clamscan` puntual bajo demanda en ventana de baja carga para evitar que el demonio permanente consuma `~1.2 GB` de RAM.

### 6.2 Seguridad del Centro Multi-IA

- **Cifrado autenticado:** `CifradoCredencialesUtil` cifra cada API key en la bóveda JSONB de `operacion.configuraciones_ia_organizacion` usando `AES-256-GCM` con `iv` único por operación y validación `authTag`.
- **Redacción multinivel:** En base de datos, el trigger `seguridad.saneador_json_auditoria` sustituye `credencial_cifrada`, `vector_inicializacion` y `etiqueta_autenticacion` por `"[REDACTADO]"` antes de grabar `seguridad.eventos_auditoria`. En capa de aplicación, `SeguridadEndpointIaUtil.redactarSecretosTexto()` enmascara patrones `sk-*`, `AIza*`, `nvapi-*`, `Bearer ...` y parámetros `?key=` antes de registrar errores.
- **Separación de roles (`HAL-072` V09):** Solo usuarios con rol `Administracion` o permiso `transversal: configurar` pueden ver máscaras, crear/editar credenciales, reordenar prioridades o ejecutar pruebas remotas. `Gerencia` y operadores reciben `HTTP 403`.

---

## 7. Seguridad de Contenedores Docker y Prohibiciones Destructivas

En la definición de producción (`deploy/compose.production.yml`), cada servicio aplica endurecimiento de ejecución:

- **`no-new-privileges:true`** en `security_opt` de los tres servicios (`base-datos`, `api`, `web`) para impedir escalada de privilegios mediante binarios `setuid`.
- **`cap_drop: ["ALL"]`** en los contenedores de aplicación `api` y `web` para retirar todas las capacidades del kernel Linux (`base-datos` conserva las requeridas internamente por `postgres:17-bookworm` para su inicialización sobre el volumen de datos).
- **Usuarios no-root dedicados y `tini`:** `api` corre bajo `sgoapi` (`uid=10001`), `web` bajo `sgoweb` (`uid=10002`), ambos con `/usr/bin/tini` (`init: true`) para recolección limpia de procesos hijos (`pymupdf`).
- **Higiene de código fuente y caché BuildKit (Alternativa B):** Los releases bajo `/opt/losandes/releases/` se exportan exclusivamente con `git archive` (o paquete fuente verificado), garantizando `0` carpetas `.git`, `0` archivos `.env*` locales y permisos `root:root` antes de compilar. La depuración de caché usa únicamente `docker builder prune -f --keep-storage=2GB`, nunca `--volumes`.
- **Límites de recursos y rotación de logs Docker:** `base-datos` (`1.5` CPU / `1536m`, `shm_size: 256mb`), `api` (`1.5` CPU / `1024m`), `web` (`1.0` CPU / `768m`), y driver `json-file` (`max-size: "20m"`, `max-file: "5"`) para contener picos de `argon2id`/`pymupdf` y evitar saturación de disco por bitácoras.

> [!CAUTION]
> **Prohibición Permanente de Operaciones Destructivas (`AGENTS.md` §2.5):** Queda terminantemente prohibido ejecutar en producción `docker compose down -v`, `docker volume rm`, `docker system prune --volumes`, `TRUNCATE` o migraciones destructivas sin respaldo previo verificado (con ensayo de restauración) y autorización expresa del responsable. Un `down -v` eliminaría permanentemente los datos de `gestion_operativa` si los volúmenes fueran anónimos o nombrados por Compose.

---

## 8. Alternativa Arquitectónica Adicional: Acceso Privado por VPN (WireGuard / Tailscale)

Aunque la arquitectura base publica la aplicación web mediante HTTPS (`443/tcp`) con Nginx + Let's Encrypt y dominio No-IP, si la empresa decide operar exclusivamente con personal interno o desde oficinas identificadas, puede superponerse una **capa VPN** (**WireGuard** nativo o **Tailscale**):

1. **Escenario Híbrido (Recomendado cuando hay usuarios externos/clientes ocasionales + administración estricta):**
   - La aplicación web permanece accesible en `https://<dominio>:443`.
   - El puerto SSH (`22/tcp`) **se cierra en la interfaz WAN pública** mediante UFW y únicamente se permite `22/tcp` sobre la interfaz virtual VPN (`wg0` o `tailscale0`). Esto elimina prácticamente el 100 % del ruido y ataques de fuerza bruta SSH desde Internet.
2. **Escenario Privado Total (Solo red corporativa sobre VPN):**
   - Se cierran `80/tcp` y `443/tcp` hacia Internet pública en UFW (salvo apertura puntual o validación DNS-01 para TLS) y se permite acceso a Nginx únicamente desde la subred `wg0` / `tailscale0`.
   - **Ventaja:** Desaparece la exposición pública del formulario de login (`/iniciar-sesion`) y de las rutas `/api/v1` ante bots de Internet, manteniendo aun así TLS interno, cookie `Secure` y todos los controles RBAC/RLS intactos.
   - **Requisito operativo:** Cada dispositivo cliente autorizado debe instalar el cliente WireGuard o Tailscale y contar con su par de llaves revocable en caso de robo o baja de personal.
