# Guía de Mantenimiento, Diagnóstico y Resolución de Incidencias

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América (`LOSANDES_CONSOLIDADO`)  
**Versión de referencia:** Tag `canvas-v11-hal078.2` (commit `6dfe823`)  
**Propósito:** Proveer una guía operativa práctica para el mantenimiento preventivo del VPS, el diagnóstico cotidiano con comandos reales y la resolución paso a paso de `28` incidencias reales específicas de esta arquitectura y de despliegues reales desde Windows hacia Ubuntu/Debian.

---

## 1. Plan de Mantenimiento Preventivo Periódico

| Frecuencia | Tareas de Mantenimiento Obligatorias | Verificación / Evidencia Esperada |
|---|---|---|
| **Diaria** *(Automatizada + revisión rápida)* | 1) Confirmar ejecución de `losandes-backup.timer` (`respaldo.sh`) y copia externa.<br>2) Revisar estado de `losandes-stack.service` y Nginx.<br>3) Comprobar espacio libre en `/` y `/var/backups/losandes` (`< 80 %`). | Manifiesto `.sha256` del día generado; `systemctl is-active` = `active` |
| **Semanal** | 1) Inspeccionar bloqueos en `fail2ban-client status sshd`.<br>2) Revisar logs de Nginx (`access.log` / `error.log`) buscando picos `4xx`/`5xx`.<br>3) Consultar `pg_stat_activity` y conteo en `operacion.eventos_pendientes_notificacion` (Outbox).<br>4) Revisar crecimiento de `/opt/losandes/shared/logs` y `borradores-pdf`. | Sin colas Outbox estancadas; sin errores `502`/`504` recurrentes |
| **Mensual** | 1) Revisar registro de `unattended-upgrades` (`/var/log/unattended-upgrades/`) y programar reinicio si el kernel lo solicita.<br>2) Probar `certbot renew --dry-run`.<br>3) **Ejecutar ensayo real de restauración** en base temporal aislada (`restaurar.sh`).<br>4) Auditar usuarios SSH y usuarios activos en el sistema. | Ensayo de restauración `Exit 0` con reconciliación de conteos e integridad PDF |
| **Trimestral** | 1) Ejecutar `nmap` externo desde equipo ajeno para validar UFW + `DOCKER-USER`.<br>2) Auditar custodia offline de `llave-maestra-ia.txt` y `contrasena-bd.txt`.<br>3) Revisar consumo, cuotas y eventos de fallo del Centro Multi-IA.<br>4) Evaluar rotación de `SGO_IA_MASTER_KEY` mediante `SGO_IA_PREVIOUS_MASTER_KEY` si aplica política interna. | `nmap` confirma puertos internos cerrados; rotación/custodia al día |
| **Ante nueva versión** | Seguir íntegramente [GUIA_ACTUALIZACION_VERSIONES.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/GUIA_ACTUALIZACION_VERSIONES.md) y [CHECKLIST_PRE_DESPLIEGUE.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/CHECKLIST_PRE_DESPLIEGUE.md). | `verificar.sh` en verde y smoke test `P01`–`P20` (más `P21`–`P24` en la Guía Maestra) aprobado |

---

## 2. Comandos Cotidianos de Diagnóstico

### 2.1 Servicios `systemd`, Nginx, Certbot y Seguridad del Host
```bash
# Estado general de unidades críticas
systemctl status losandes-stack.service losandes-backup.timer nginx fail2ban --no-pager

# Últimos logs del stack y respaldos
journalctl -u losandes-stack.service -n 100 --no-pager
journalctl -u losandes-backup.service -n 50 --no-pager

# Validación de sintaxis Nginx y certificados TLS
sudo nginx -t
sudo certbot certificates

# Estado de firewall UFW y reglas anti-bypass DOCKER-USER
sudo ufw status verbose
sudo iptables -L DOCKER-USER -n -v

# Estado de baneos SSH en Fail2ban
sudo fail2ban-client status sshd
```

### 2.2 Contenedores Docker, Puertos y Recursos
```bash
COMPOSE_FILE="/opt/losandes/current/compose.production.yml"
ENV_FILE="/etc/losandes/production.env"

# Estado y salud de contenedores (api, web, base-datos)
sudo SGO_ENV_FILE="$ENV_FILE" docker compose --project-directory /opt/losandes/current -f "$COMPOSE_FILE" --env-file "$ENV_FILE" ps

# Logs en vivo o recientes por servicio
sudo SGO_ENV_FILE="$ENV_FILE" docker compose --project-directory /opt/losandes/current -f "$COMPOSE_FILE" --env-file "$ENV_FILE" logs --tail=120 api
sudo SGO_ENV_FILE="$ENV_FILE" docker compose --project-directory /opt/losandes/current -f "$COMPOSE_FILE" --env-file "$ENV_FILE" logs --tail=120 web
sudo SGO_ENV_FILE="$ENV_FILE" docker compose --project-directory /opt/losandes/current -f "$COMPOSE_FILE" --env-file "$ENV_FILE" logs --tail=80 base-datos

# Consumo de CPU y RAM en tiempo real
sudo docker stats --no-stream
free -h

# Verificar puertos escuchando (confirmar 127.0.0.1:3000/4000 y ausencia de 5432/5433 público)
sudo ss -tulnp

# Espacio en disco y peso de directorios persistentes (con sudo por permisos 0700/0750)
df -h
sudo bash -c 'du -sh /opt/losandes/shared/* /var/backups/losandes/*'
```

> [!TIP]
> Para ejecutar todas las comprobaciones de salud de contenedores, puertos loopback, `PyMuPDF`, secreto IA y almacenamiento de un solo golpe, ejecute `sudo /opt/losandes/scripts/verificar.sh --url https://<dominio>`.

### 2.3 Diagnóstico de PostgreSQL 17 (Solo Lectura / Sin Mutación)
```bash
sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose --project-directory /opt/losandes/current \
  -f /opt/losandes/current/compose.production.yml \
  --env-file /etc/losandes/production.env \
  exec -T base-datos psql -U administrador_bd -d gestion_operativa -c "
SELECT pid, usename, state, wait_event_type, now() - query_start AS duracion, left(query, 80) AS consulta
FROM pg_stat_activity
WHERE datname = 'gestion_operativa' AND pid <> pg_backend_pid()
ORDER BY duracion DESC NULLS LAST;
"
```

Consultas rápidas de salud operativa en PostgreSQL:
```sql
-- Tamaño actual de la base de datos
SELECT pg_size_pretty(pg_database_size('gestion_operativa')) AS tamano_bd;

-- Sesiones activas no expiradas
SELECT COUNT(*) AS sesiones_vigentes
FROM seguridad.sesiones_usuarios
WHERE fecha_revocacion IS NULL AND fecha_expiracion > now();

-- Cola Outbox de notificaciones pendientes
SELECT estado, COUNT(*) FROM operacion.eventos_pendientes_notificacion GROUP BY 1;

-- Prueba de disponibilidad de API + BD desde el propio VPS
-- (desde shell bash): curl -fsS http://127.0.0.1:4000/api/v1/autenticacion/estado-inicial
```

---

## 3. Procedimiento Estándar de Respuesta a Incidentes (7 Pasos)

1. **Detección y Clasificación:** Determinar severidad:
   - *P1 (Crítico):* Caída total del sistema, login inoperable o pérdida de conectividad con BD.
   - *P2 (Alto):* Módulo clave degradado (M03, subida/extracción PDF en M06, Multi-IA) o error TLS/Certbot próximo a expirar.
   - *P3 (Medio/Bajo):* Falla puntual acotada o aviso de espacio en disco `< 85 %`.
   - *Seguridad:* Escaneos anómalos, alerta de exposición de puertos o intentos masivos de acceso.
2. **Contención sin Destrucción de Evidencia:** **No** reiniciar contenedores a ciegas antes de capturar logs (`docker compose logs`, `journalctl`, `/var/log/nginx/error.log`). Prohibido absolutamente ejecutar `docker compose down -v`, `TRUNCATE` o borrar archivos en `/opt/losandes/shared/documentos`.
3. **Recolección de Evidencias:** Guardar salida de `ps`, `logs`, `df -h`, `free -h`, `ss -tulnp` y `pg_stat_activity` en un archivo temporal en `/tmp/incidente_<fecha>.log`.
4. **Diagnóstico de Causa Raíz:** Aislar la capa afectada siguiendo el flujo de petición: `DNS/No-IP -> UFW/Red -> Nginx/TLS -> Web (:3000) -> API (:4000) -> PyMuPDF/Storage -> PostgreSQL / IA Externa`.
5. **Remediación Controlada:** Aplicar solución documentada (configuración, permisos, rotación, o rollback seguro según [GUIA_ACTUALIZACION_VERSIONES.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/GUIA_ACTUALIZACION_VERSIONES.md)).
6. **Verificación Integral:** Ejecutar `deploy/scripts/verificar.sh`, probar `/api/v1/autenticacion/estado-inicial`, login, M03 y descarga/extracción PDF en M06.
7. **Post-Mortem y Prevención:** Documentar causa raíz, tiempo de recuperación y ajuste preventivo para evitar recurrencia.

---

## 4. Matriz Detallada de 22 Incidencias Reales del Proyecto

### INC-01 — Nginx devuelve `502 Bad Gateway` en `/` o `/api/v1/`
- **Síntoma:** El navegador recibe `502 Bad Gateway` desde Nginx.
- **Causa raíz probable:** El contenedor `web` (`127.0.0.1:3000`) o `api` (`127.0.0.1:4000`) está detenido, reiniciando en bucle (*CrashLoop*) o intentando ejecutar `prestart: kill-port` en lugar del arranque directo Node.
- **Diagnóstico:** `docker compose ... ps` y `docker compose ... logs --tail=100 api web`; validar `ss -tulnp | grep -E '3000|4000'`.
- **Solución:** Corregir el error reportado en los logs de arranque (ej. variable faltante en `/etc/losandes/production.env` o fallo de conexión a `base-datos`), asegurar arranque directo `node dist/main.js` / `next start -p 3000 -H 0.0.0.0`, reiniciar con `docker compose ... up -d` y verificar `curl -fsS http://127.0.0.1:4000/api/v1/autenticacion/estado-inicial`.
- **Prevención:** Verificar `verificar.sh` tras cada despliegue y usar `depends_on` con healthcheck de `base-datos`.

### INC-02 — Fallo al descargar o abrir PDF en nueva ventana (`ERR_CONNECTION_REFUSED` hacia `127.0.0.1:4000`)
- **Síntoma:** La app navega bien, pero pulsar «Descargar» en `archivo-documental/page.tsx` o «Abrir en pestaña nueva» en `VisorPdfModal` intenta abrir `http://127.0.0.1:4000/api/v1/documentos/versiones/...` en la PC del usuario.
- **Causa raíz:** La imagen de `gestion-operativa-web` se compiló sin `NEXT_PUBLIC_API_URL=/api/v1`, activando el fallback hardcodeado en `archivo-documental/page.tsx` (líneas `2856`/`3137`) y `visor-pdf-modal.tsx` (líneas `267`/`277`).
- **Diagnóstico:** Inspeccionar URL del enlace en el DOM o consola Red (`Network`) del navegador.
- **Solución:** Recompilar y empaquetar `gestion-operativa-web` asegurando `ARG NEXT_PUBLIC_API_URL=/api/v1` / `ENV NEXT_PUBLIC_API_URL=/api/v1` antes de `pnpm run build`, y actualizar con `actualizar.sh`.
- **Prevención:** Mantener la verificación `CHK-003` obligatoria dentro del pipeline de build.

### INC-03 — Extracción asistida PDF en M06 falla o degrada al fallback básico (`python` / `pymupdf` no encontrado)
- **Síntoma:** PDFs válidos con capa de texto fallan al extraer campos estructurados en M06 o devuelven extracción degradada incompleta.
- **Causa raíz:** `ExtractorPdfDeclaracionService` invoca `execFileAsync('python', ...)` esperando `import pymupdf as fitz` (fallback `pypdf`), pero `/opt/pyvenv/bin` no está antepuesto al `PATH` del contenedor API bajo usuario `sgoapi` (`uid=10001`).
- **Diagnóstico:** Probar dentro del contenedor API:
  ```bash
  sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose --project-directory /opt/losandes/current -f /opt/losandes/current/compose.production.yml --env-file /etc/losandes/production.env exec -T api sh -c 'id; which python; python -c "import pymupdf as fitz, pypdf; print(fitz.__doc__[:30])"'
  ```
- **Solución:** Corregir el `Dockerfile` de la API para instalar `pymupdf` y `pypdf` en `/opt/pyvenv`, asignar permisos de lectura/ejecución a `uid=10001`, establecer `ENV PATH="/opt/pyvenv/bin:$PATH"` y reempaquetar.
- **Prevención:** Incluir prueba de extracción PDF real (`P10`) en el checklist post-despliegue.

### INC-04 — Inicio de sesión responde `200 OK`, pero recargar la página expulsa al usuario (Cookie `Secure` bloqueada)
- **Síntoma:** `POST /api/v1/autenticacion/iniciar-sesion` devuelve éxito, pero el navegador descarta la cookie `sesion_token` o falla `GET /api/v1/autenticacion/sesion`.
- **Causa raíz:** En `AutenticacionController`, cuando `NODE_ENV=production`, la cookie `sesion_token` se emite con `secure: true`. Si se accede por `http://` plano sin TLS (por ejemplo túnel SSH mal configurado o redirección HTTP->HTTPS ausente) o Nginx no envía `X-Forwarded-Proto https`, el navegador rechaza almacenar la cookie.
- **Diagnóstico:** Revisar pestaña *Application → Cookies* y *Network → Set-Cookie* en DevTools; comprobar `curl -I https://<dominio>`.
- **Solución:** Acceder siempre mediante `https://<dominio>` con certificado válido y confirmar que `deploy/nginx/losandes.conf` incluye `proxy_set_header X-Forwarded-Proto $scheme;`.
- **Prevención:** Mantener redirección `301` obligatoria de `:80` a `:443` y HSTS activo.

### INC-05 — Error CORS en navegador (`Access-Control-Allow-Origin` bloqueado)
- **Síntoma:** El navegador bloquea peticiones `fetch` de `ClienteApi` reportando error CORS en consola.
- **Causa raíz:** `WEB_ORIGEN` en `/etc/losandes/production.env` no coincide exactamente con el origen `https://<dominio>` (por ejemplo contiene `http://localhost:3000`, una barra final `/`, un subdominio diferente o puerto explícito).
- **Diagnóstico:** Comparar el encabezado `Origin` de la petición en DevTools con `grep WEB_ORIGEN /etc/losandes/production.env`.
- **Solución:** Corregir `WEB_ORIGEN=https://<dominio_exacto>` (sin barra `/` al final) y reiniciar el contenedor `api`.
- **Prevención:** Verificar `CHK-036` antes de habilitar el acceso a usuarios.

### INC-06 — Error `413 Payload Too Large` al subir PDFs de declaración cercanos a `25 MB`
- **Síntoma:** La subida falla con HTTP `413` antes o al llegar al backend (`ArchivoController` / `DocumentosController`).
- **Causa raíz:** Los endpoints `/archivo/procesamientos-pdf` y `/documentos/:id/versiones` reciben el PDF codificado en Base64 dentro de JSON (`archivoBase64`), aumentando su tamaño ~33 % (un PDF de `25 MB` pesa ~`33.3 MB` en JSON). Si `client_max_body_size` en Nginx queda en su valor por defecto (`1m`) o menor que `55m`, Nginx rechaza la petición; si supera `50mb` de `express.json` en `main.ts`, `FiltroExcepcionesGlobal` devuelve `TAMANO_PAYLOAD_EXCEDIDO`.
- **Diagnóstico:** Revisar `/var/log/nginx/error.log` buscando `client intended to send too large body`.
- **Solución:** Confirmar `client_max_body_size 55m;` en `deploy/nginx/losandes.conf`, recargar Nginx (`nginx -t && systemctl reload nginx`) y orientar al usuario a respetar el límite máximo de `25 MB` por PDF.
- **Prevención:** Validar `55m` en Nginx durante la fase de configuración inicial.

### INC-07 — Error al descifrar credenciales Multi-IA (`No fue posible descifrar la credencial con la llave maestra vigente`)
- **Síntoma:** Al abrir o probar un proveedor en `/configuracion/integraciones-ia` o usar extracción IA, la API arroja error de descifrado `AES-256-GCM`.
- **Causa raíz:** `SGO_IA_MASTER_KEY_FILE` no está apuntando a `/run/secrets/llave_maestra_ia`, el archivo `/etc/losandes/secrets/llave-maestra-ia.txt` está vacío/tiene `< 16` caracteres, o su contenido difiere de la llave usada al cifrar la BD original (`Google Gemini`).
- **Diagnóstico:** Comprobar existencia y montaje del secreto en el contenedor `api` (`ls -l /run/secrets/llave_maestra_ia` y longitud `wc -c`).
- **Solución:** Si se rotó la llave, configurar temporalmente `SGO_IA_PREVIOUS_MASTER_KEY` siguiendo el procedimiento de rotación de [GUIA_RESPALDO_RESTAURACION.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/GUIA_RESPALDO_RESTAURACION.md); si se migró desde local olvidando copiar la llave original, restaurar el archivo original desde la bóveda segura (o si se perdió definitivamente, reingresar las API keys en `/configuracion/integraciones-ia`).
- **Prevención:** Custodia offline obligatoria de `llave-maestra-ia.txt`.

### INC-08 — Cuenta de usuario o administrador bloqueada por intentos fallidos (`CUENTA_BLOQUEADA`)
- **Síntoma:** Al intentar iniciar sesión aparece el mensaje *«Cuenta bloqueada por múltiples intentos fallidos. Intente nuevamente en N minutos»*.
- **Causa raíz:** `AutenticacionRepositorio` bloquea por `15` minutos cuando `intentos_fallidos >= 5`.
- **Diagnóstico:** Consultar estado en BD:
  ```sql
  SELECT u.correo, c.intentos_fallidos, c.fecha_bloqueo_hasta
  FROM seguridad.usuarios u JOIN seguridad.credenciales_locales c ON c.usuario_id = u.id
  WHERE u.correo = 'correo@empresa.com';
  ```
- **Solución:** Esperar los `15` minutos naturales o, en caso de emergencia administrativa verificada, desbloquear explícitamente por `psql`:
  ```sql
  UPDATE seguridad.credenciales_locales
  SET intentos_fallidos = 0, fecha_bloqueo_hasta = NULL, fecha_actualizacion = now()
  WHERE usuario_id = (SELECT id FROM seguridad.usuarios WHERE correo = 'correo@empresa.com');
  ```
- **Prevención:** Revisar en `seguridad.eventos_seguridad` la IP origen (`ip_origen`) para descartar ataque de fuerza bruta externo antes de desbloquear.

### INC-09 — Rechazo `HTTP 400` anti-SSRF al configurar un proveedor IA personalizado
- **Síntoma:** `POST /api/v1/configuracion/integraciones-ia/credenciales` o `/validar-previa` rechaza el endpoint con error `400` de seguridad SSRF.
- **Causa raíz:** `SeguridadEndpointIaUtil` bloquea URLs `http://` externas, direcciones privadas RFC1918 (`10.x`, `172.16-31.x`, `192.168.x`), `169.254.169.254`, dominios `.internal`/`.local`, credenciales en URL (`user:pass@`) o DNS que resuelve a IP interna.
- **Diagnóstico:** Revisar mensaje exacto devuelto por la API y verificar resolución DNS pública del endpoint (`dig +short <host>`).
- **Solución:** Utilizar un endpoint público válido sobre `HTTPS` con DNS público verificado.
- **Prevención:** No deshabilitar jamás las validaciones de `SeguridadEndpointIaUtil`.

### INC-10 — Rol `Gerencia` recibe `HTTP 403` al intentar configurar o listar credenciales Multi-IA
- **Síntoma:** Un usuario con rol `Gerencia` reporta «Acceso restringido» en `/configuracion/integraciones-ia`.
- **Causa raíz:** Diseño intencional de seguridad (`HAL-072` V09): `IntegracionesIaService.verificarPermisoAdministracion` restringe la gestión Multi-IA exclusivamente a `Administracion` / `Administrador` o permiso `transversal: configurar`.
- **Diagnóstico:** Comprobar roles asignados al usuario en `seguridad.roles` y mensaje `403` esperado.
- **Solución:** Informar que es comportamiento normativo. El usuario `Gerencia` puede usar el Asistente Logístico en modo lectura sin acceder a las API keys.
- **Prevención:** Documentar matriz de permisos en la capacitación de roles.

### INC-11 — Fallo de emisión o renovación TLS de Let's Encrypt en dominio `ddns.net` (No-IP)
- **Síntoma:** `certbot` falla con *`too many certificates already issued for: ddns.net`* (límite de tasa de Let's Encrypt) o *`Timeout during connect (likely firewall problem)`*.
- **Causa raíz:** El sufijo público `ddns.net` comparte cuota semanal global en Let's Encrypt entre múltiples usuarios de No-IP; o bien el puerto `80/tcp` está cerrado en UFW o No-IP apunta a una IP desactualizada.
- **Diagnóstico:** Verificar `dig +short <subdominio>.ddns.net`, `ufw status` y leer la causa exacta en `/var/log/letsencrypt/letsencrypt.log`.
- **Solución:** 1) Si es por puerto `:80`/DNS, abrir `80/tcp` y actualizar IP en No-IP. 2) Si es por rate limit de `ddns.net`, esperar ventana de renovación o **migrar a un dominio propio de la empresa** (recomendado para producción estable, eliminando la cuota compartida de No-IP), o utilizar un proveedor ACME alternativo compatible (como ZeroSSL) si la urgencia lo impone.
- **Prevención:** Preferir un dominio propio (`losandesdeamerica.com` o subdominio `erp.<empresa>.com`) frente a subdominios gratuitos compartidos.

### INC-12 — `VisorPdfModal` abre en blanco y la consola del navegador muestra bloqueo CSP (`frame-src` / `blob:`)
- **Síntoma:** Al pulsar «Ver Documento» en M06, el modal abre pero el `<iframe>` queda bloqueado con *`Refused to frame 'blob:...' because it violates Content-Security-Policy`*.
- **Causa raíz:** `VisorPdfModal` (`visor-pdf-modal.tsx` línea `458`) incrusta `<iframe src={blobUrl}>`, y la cabecera `Content-Security-Policy` de Nginx omitió `blob:` en `frame-src` / `object-src`.
- **Diagnóstico:** Revisar consola del navegador y contenido de `/etc/nginx/snippets/seguridad-losandes.conf`.
- **Solución:** Añadir `frame-src 'self' blob:; object-src 'self' blob:;` en la directiva CSP de `seguridad-losandes.conf`, ejecutar `nginx -t && systemctl reload nginx`.
- **Prevención:** Validar `P11` tras cualquier cambio en cabeceras Nginx.

### INC-13 — Error `EACCES: permission denied` al subir documentos en M00–M06
- **Síntoma:** Al adjuntar un PDF o procesar un borrador falla con HTTP `500` y los logs de `api` reportan `EACCES` al escribir en `RUTA_ALMACENAMIENTO_LOCAL`.
- **Causa raíz:** `/opt/losandes/shared/documentos` (o alguna de sus `7` subcarpetas) pertenece a `root:root` tras una copia manual en vez de pertenecer al usuario `sgoapi` (`uid=10001`).
- **Diagnóstico:** `ls -ldn /opt/losandes/shared/documentos /opt/losandes/shared/documentos/*`.
- **Solución:** Reasignar propietario numérico exacto:
  ```bash
  sudo chown -R 10001:10001 /opt/losandes/shared/documentos
  sudo find /opt/losandes/shared/documentos -type d -exec chmod 750 {} \;
  ```
- **Prevención:** Usar siempre `--numeric-owner` al restaurar o copiar archivos documentales.

### INC-14 — Error de arranque API por fallo de autenticación o RLS en PostgreSQL
- **Síntoma:** La API no inicia o toda petición falla con `password authentication failed for user "conexion_operativa"` o `42501 permission denied`.
- **Causa raíz:** Contraseñas en `/etc/losandes/production.env` desincronizadas con PostgreSQL 17, o falta `GRANT ejecucion_operativa TO conexion_operativa` (`configurar-conexiones.sql`).
- **Diagnóstico:** Revisar logs de `api` y `base-datos`; consultar roles con `\du` dentro de `psql -U administrador_bd`.
- **Solución:** Reaplicar contraseñas sincronizadas con `ALTER ROLE conexion_autenticacion WITH PASSWORD '...';` y `ALTER ROLE conexion_operativa WITH PASSWORD '...';` desde sesión `psql`, actualizar `/etc/losandes/production.env` y reiniciar `api`.
- **Prevención:** Validar `CHK-028` y ejecutar `verificar.sh`.

### INC-15 — Escaneo externo `nmap` detecta puertos internos (`3000`, `4000`, `5432`) abiertos pese a UFW activo
- **Síntoma:** Desde fuera del VPS es posible conectarse directamente a `:3000` o `:4000` saltándose Nginx y HTTPS.
- **Causa raíz:** Bypass de UFW por Docker: los puertos se mapearon sin prefijo `127.0.0.1:` en Compose o faltan las reglas `DOCKER-USER` en `/etc/ufw/after.rules`.
- **Diagnóstico:** `ss -tulnp` (buscar `0.0.0.0:3000` o `*:3000`) e `iptables -L DOCKER-USER -n -v`.
- **Solución:** Restringir Compose a `127.0.0.1:3000:3000` y `127.0.0.1:4000:4000`, eliminar cualquier mapeo `ports:` en `base-datos`, añadir la cadena `DOCKER-USER` a `/etc/ufw/after.rules`, ejecutar `ufw reload` y reiniciar el stack; revalidar con `nmap`.
- **Prevención:** Incluir prueba externa `nmap` (`P18`) en cada auditoría trimestral.

### INC-16 — Timeouts `504 Gateway Timeout` o degradación en Asistente Logístico / Extracción IA
- **Síntoma:** Las consultas al Asistente Logístico o análisis IA tardan mucho y Nginx retorna `504`, o el sistema pasa continuamente a Modo A local.
- **Causa raíz:** El proveedor IA externo está lento o devolviendo HTTP `429` (activando el Circuit Breaker de `3` fallos / `30` segundos), o `proxy_read_timeout` en Nginx (`120s` por defecto en `deploy/nginx/losandes.conf`) fue reducido manualmente por debajo de la suma de reintentos y failover de `OrquestadorProveedoresIaService` (`20–25 s` por intento).
- **Diagnóstico:** Revisar bitácora del Centro Multi-IA en `/configuracion/integraciones-ia` y logs de `api` (`OrquestadorProveedoresIaService`).
- **Solución:** Verificar cuota/estado en el proveedor externo, probar failover hacia el proveedor secundario, y confirmar que `proxy_read_timeout` en la ubicación `^~ /api/v1/` de Nginx sea al menos `120s`.
- **Prevención:** Configurar al menos `2` proveedores con failover habilitado si se depende de IA remota.

### INC-17 — Respuesta `HTTP 409 Conflict` al asignar mercancía en M03 (`CONFLICTO_SOLAPAMIENTO_SUBCELDAS` / GiST)
- **Síntoma:** Un operador recibe `409 Conflict` al intentar ubicar bultos en una celda o microcelda `10 × 10 cm`.
- **Causa raíz:** Dos operadores intentaron ocupar simultáneamente la misma coordenada/microcelda (concurrencia protegida por `pg_advisory_xact_lock`, trigger bitwise y `EXCLUDE USING gist` de la Migración 18), o la interfaz local del operador tenía datos previos desactualizados.
- **Diagnóstico:** Consultar estado real de la celda en BD (`operacion.asignaciones_cuadrantes_inventario` donde `estado = 'activo'`).
- **Solución:** Recargar el plano en M03 (`F5` o cambio de piso/refresco) y asignar en microceldas libres reales. No es un fallo del servidor sino protección de integridad física (`RN-08` / `AUD-03`).
- **Prevención:** Capacitación operativa en trabajo concurrente multiusuario.

### INC-18 — Saturación de disco en el VPS (`> 90 %` usado o `ENOSPC`)
- **Síntoma:** Fallan respaldos, subidas de PDF o PostgreSQL entra en riesgo de parada por falta de espacio en `/`.
- **Causa raíz:** Acumulación de backups locales antiguos en `/var/backups/losandes`, imágenes Docker de releases viejos sin purgar o logs JSON si no se mantiene rotación.
- **Diagnóstico:** `df -h` y `du -sh /var/backups/losandes/* /opt/losandes/releases/* /var/lib/docker/containers/*`.
- **Solución Segura (SIN DAÑAR DATOS):**
  1. Verificar que los respaldos recientes ya están copiados fuera del VPS y eliminar solo respaldos locales vencidos según política de retención (`--retencion-dias 14`).
  2. Eliminar releases muy antiguos en `/opt/losandes/releases/` conservando siempre el actual y los `2` anteriores.
  3. Limpiar **exclusivamente** imágenes no usadas (`docker image prune -f`).
- **Prevención:** Mantener la configuración `json-file` de `deploy/compose.production.yml` (`"max-size": "20m"`, `"max-file": "5"`) y revisar `df -h` semanalmente.

> [!CAUTION]
> **Bajo ninguna circunstancia ejecute `docker system prune --volumes`, `docker volume rm` ni `docker compose down -v` para liberar espacio en disco.** Esos comandos pueden destruir datos de base de datos o archivos persistentes irrecuperables.

### INC-19 — Administrador bloqueado por Fail2ban o error tras editar `sshd_config` / `ufw`
- **Síntoma:** Al conectar por SSH desde la IP de oficina aparece `Connection refused` o `Connection timed out`.
- **Causa raíz:** Múltiples intentos fallidos dispararon Fail2ban sobre la IP pública de la oficina, o un cambio en `sshd_config` / UFW cerró `22/tcp`.
- **Diagnóstico y Solución (Consola de Rescate del Proveedor VPS):**
  1. Ingresar al panel web del proveedor VPS y abrir la **Consola Serial / VNC de emergencia** con usuario y contraseña local.
  2. Verificar `fail2ban-client status sshd`; si la IP está baneada: `sudo fail2ban-client set sshd unbanip <IP_OFICINA>`.
  3. Si fue UFW o SSH, revisar `ufw status` y `sshd -t`, corregir y recargar manteniendo la consola de rescate abierta hasta confirmar acceso SSH real.
- **Prevención:** Añadir la IP fija administrativa (o rango VPN WireGuard/Tailscale) en `ignoreip` de `jail.local` y probar siempre en segunda terminal antes de desconectar.

### INC-20 — Notificaciones acumuladas sin entregar en `operacion.eventos_pendientes_notificacion` (Outbox)
- **Síntoma:** Eventos de inventario, gastos o archivo no aparecen en la campana de notificaciones dentro de los `5` segundos habituales.
- **Causa raíz:** `ProcesadorOutboxService` (`procesador-outbox.service.ts`) se detuvo por caída del contenedor `api`, o un evento específico contiene un error persistente de destinatario/datos que bloquea o retrasa el lote.
- **Diagnóstico:** Revisar logs de `api` filtrando `ProcesadorOutboxService` y consultar en BD:
  ```sql
  SELECT id, modulo, tipo_evento, estado, intentos, ultimo_error, fecha_creacion
  FROM operacion.eventos_pendientes_notificacion
  WHERE estado <> 'procesado'
  ORDER BY fecha_creacion DESC LIMIT 20;
  ```
- **Solución:** Si `api` estaba detenida, al arrancar retoma automáticamente el sondeo cada `5` segundos. Si un registro específico quedó bloqueado por datos corruptos, inspeccionar `ultimo_error`, corregir la causa o marcar/archivar el evento puntual bajo trazabilidad administrativa sin truncar la tabla.
- **Prevención:** Monitorear semanalmente eventos en estado de error en la tabla Outbox.

### INC-21 — Fallos de inicialización en BD nueva (Escenario A): orden de roles `configurar-conexiones.sql`, herencia `NOINHERIT` y huella `SHA-256` de Etapa `15`
- **Síntoma:** Al inicializar una base de datos completamente vacía (Escenario A): 1) `python3 aplicar-migraciones.py` aborta antes de conectar con `La huella del archivo no coincide: 20261109020000_15_documentos_salida_y_estados_logisticos.sql`; 2) si se ejecutan `01`–`14` juntas sin crear antes los roles, Etapa `14` falla con `role "conexion_operativa" does not exist`; 3) tras crear roles con `NOINHERIT`, la API arranca pero falla con `42501 permission denied for schema operacion` (`ProcesadorOutboxService`) o `HTTP 403 permission denied for table membresias` / `organizaciones` al iniciar sesión.
- **Causa raíz:** Tres condiciones reales verificadas en laboratorio aislado (`sgo-vps-lab`): a) discrepancia histórica preexistente (`HAL-062`) en Etapa `15` (`e79de57e734bbbf87a15758f3c8dcd9ffd042d6f9ef7ac85cabf63a8daf42e98` en Git vs `7d8b3633...` en `manifiesto.json`); b) Etapa `10`/`14` referencian `conexion_operativa`, exigiendo ejecutar `configurar-conexiones.sql` inmediatamente después de Etapa `01`; c) `DatabaseProvider.ejecutarOperativo()` no ejecuta `SET ROLE`, mientras `AutenticacionRepositorio` consulta `membresias`, `roles`, `roles_membresias`, `permisos_roles` y `organizaciones` (en `gestion_operativa` estos permisos/políticas ya están concedidos, mientras las propuestas `16`/`17` en `propuestas_migracion/` son borradores no usados que referencian `seguridad.organizaciones`).
- **Diagnóstico:** Calcular `sha256sum Base_Datos_Gestion_Operativa_v06/base-datos/migraciones/20261109020000_15_documentos_salida_y_estados_logisticos.sql` y consultar `pg_roles` / `pg_policies`.
- **Solución:** **En Escenario B (recomendado: `pg_restore` de `gestion_operativa`)** exportar roles globales (`pg_dumpall --roles-only`) y restaurar el respaldo completo (que ya contiene `01`–`15`, permisos y políticas RLS) sin reejecutar `aplicar-migraciones.py`. **En Escenario A (BD nueva)** aplicar Etapa `01` (`--hasta 1`), crear roles (`configurar-conexiones.sql`), habilitar herencia PG 17 (`ALTER ROLE ... INHERIT` + `GRANT ... WITH INHERIT TRUE`), aplicar `02`–`14` (`--hasta 14`), verificar huella `e79de57e...` y aplicar Etapa `15` vía `psql` en transacción única, y conceder `SELECT` + políticas RLS de lectura para `ejecucion_autenticacion` sobre `membresias`, `roles`, `roles_membresias`, `permisos_roles` y `operacion.organizaciones` (sin modificar `manifiesto.json`).
- **Prevención:** Utilizar respaldo verificado de `gestion_operativa` + `pg_dumpall --roles-only` (Escenario B) para el despliegue inicial de producción.

### INC-22 — Error OOM (`Killed` / `JavaScript heap out of memory`) o saturación de caché BuildKit durante `docker compose build` en el VPS
- **Síntoma:** Al ejecutar `instalar.sh` o `actualizar.sh` (Alternativa B), la compilación de `gestion-operativa-web` (`next build`) o `gestion-operativa-api` se aborta repentinamente con `Killed`, `exit code 137` o `FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory`, o `df -h` muestra consumo creciente en `/var/lib/docker`.
- **Causa raíz:** VPS con `<= 4 GB` de RAM sin archivo Swap de respaldo suficiente (`>= 4 GB`), tope `SGO_BUILD_MAX_OLD_SPACE_MB` superior a la memoria física disponible o ejecución simultánea de `docker compose build` paralelo sobre `api` y `web`, más acumulación histórica de capas intermedias en Docker BuildKit.
- **Diagnóstico:**
  ```bash
  free -h
  sudo dmesg -T | grep -i -E 'oom|killed process' | tail -n 15
  sudo docker system df
  ```
- **Solución:**
  1. Verificar o habilitar Swap de `4 GB` (`/swapfile`, `chmod 600`) según Fase E.
  2. Reducir temporalmente `SGO_BUILD_MAX_OLD_SPACE_MB=1536` en `/etc/losandes/production.env`.
  3. Compilar estrictamente de forma secuencial (`instalar.sh` y `actualizar.sh` ya ejecutan `build api` y luego `build web` con `DOCKER_BUILDKIT=1`).
  4. Limpiar **exclusivamente** caché huérfana de BuildKit manteniendo intactos volúmenes y BD:
     ```bash
     sudo docker builder prune -f --keep-storage=2GB
     ```
- **Prevención:** Exigir `CHK-010` (Swap `>= 4 GB` verificada) antes de desplegar y conservar la limpieza segura de BuildKit integrada al final de `actualizar.sh`.

### INC-23 — `command not found` al ejecutar scripts `.sh` clonados desde Windows (`mode 100644`)
- **Síntoma:** Al invocar `sudo /tmp/losandes-src/deploy/scripts/instalar.sh ...` o `/opt/losandes/scripts/verificar.sh`, el shell devuelve `command not found` o `Permission denied`.
- **Causa raíz:** Los archivos `.sh` versionados desde Windows pueden conservar permiso Git `100644` (sin bit ejecutable `+x`).
- **Diagnóstico:** `ls -l /opt/losandes/scripts/*.sh`.
- **Solución:** Invocar explícitamente con `bash`:
  ```bash
  sudo bash /tmp/losandes-src/deploy/scripts/instalar.sh --origen /tmp/losandes-src --no-levantar --instalar-systemd
  sudo bash /opt/losandes/scripts/verificar.sh
  ```
- **Prevención:** Asignar `chmod 0750 /opt/losandes/scripts/*.sh` o invocar con `bash <ruta_script>`.

### INC-24 — Fallo de `get.docker.com` por repositorio APT `debian` en host Ubuntu (`focal` / `noble`)
- **Síntoma:** `curl -fsSL https://get.docker.com | sh` aborta con `E: The repository 'https://download.docker.com/linux/debian focal Release' does not have a Release file`.
- **Causa raíz:** Existencia previa de una lista APT de Docker corrupta apuntando a `linux/debian` en un servidor Ubuntu, o versión EOL en el instalador automático.
- **Diagnóstico:** `grep -rn "download.docker.com" /etc/apt/sources.list /etc/apt/sources.list.d/`.
- **Solución:** Limpiar entradas previas y registrar explícitamente el repositorio oficial de Docker para Ubuntu (`$(. /etc/os-release && echo "$VERSION_CODENAME")`):
  ```bash
  sudo rm -f /etc/apt/sources.list.d/docker*.list /etc/apt/sources.list.d/docker*.sources
  sudo sed -i '/download\.docker\.com/d' /etc/apt/sources.list
  sudo apt-get update && sudo apt-get install -y ca-certificates curl gnupg
  sudo install -m 0755 -d /etc/apt/keyrings
  sudo curl -fsSL https://download.docker.com/linux/ubuntu/gpg -o /etc/apt/keyrings/docker.asc
  sudo chmod a+r /etc/apt/keyrings/docker.asc
  echo "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/ubuntu $(. /etc/os-release && echo "$VERSION_CODENAME") stable" | sudo tee /etc/apt/sources.list.d/docker.list
  sudo apt-get update && sudo apt-get install -y docker-ce docker-ce-cli containerd.io docker-buildx-plugin docker-compose-plugin
  ```
- **Prevención:** Verificar distribución real en `/etc/os-release` antes de ejecutar scripts de conveniencia.

### INC-25 — Contenedor local apagado, ruta relativa incorrecta o corrupción UTF-16 al exportar dump desde PowerShell 5.1
- **Síntoma:** Al preparar Escenario B desde `C:\Users\<usuario>` en PowerShell 5.1, `docker compose -f Base_Datos_Gestion_Operativa_v06/compose.yaml up -d` falla por ruta inexistente o `docker exec` falla con `container ... is not running`, y `>` en PowerShell corrompe volcados binarios `-Fc`.
- **Causa raíz:** PowerShell abierto fuera de `d:\PY_LOSANDES_CONSOLIDADO` o redirección `>` con codificación UTF-16LE.
- **Diagnóstico:** `docker ps -a --filter name=gestion-operativa-local-base-datos-1`.
- **Solución:** Iniciar directamente el contenedor existente y exportar dentro del contenedor con `-f /tmp/...` seguido de `docker cp`:
  ```powershell
  docker start gestion-operativa-local-base-datos-1
  docker exec gestion-operativa-local-base-datos-1 pg_dump -U administrador_bd -d gestion_operativa -Fc -f /tmp/gestion_operativa.dump
  docker cp gestion-operativa-local-base-datos-1:/tmp/gestion_operativa.dump "$env:USERPROFILE\Desktop\migracion-losandes\gestion_operativa.dump"
  ```
- **Prevención:** Usar siempre `-f` dentro del contenedor + `docker cp` (nunca `>` en PowerShell para binarios `.dump`).

### INC-26 — `ERROR: DROP DATABASE cannot run inside a transaction block` en `psql -c`
- **Síntoma:** Al recrear `gestion_operativa` durante restauración con `psql ... -c "DROP DATABASE IF EXISTS gestion_operativa WITH (FORCE); CREATE DATABASE ..."`, PostgreSQL aborta.
- **Causa raíz:** `psql` envuelve múltiples sentencias dentro de un único `-c "..."` en un bloque transaccional implícito, lo cual está prohibido para `DROP DATABASE` y `CREATE DATABASE`.
- **Diagnóstico:** Revisar la invocación `-c` de `psql`.
- **Solución:** Pasar `DROP DATABASE` y `CREATE DATABASE` como **dos flags `-c` separados**:
  ```bash
  SGO_ENV_FILE=/etc/losandes/production.env docker compose \
    --project-directory /opt/losandes/current \
    --env-file /etc/losandes/production.env \
    -f /opt/losandes/current/compose.production.yml \
    exec -T base-datos psql -X -v ON_ERROR_STOP=1 -U administrador_bd -d postgres \
    -c "DROP DATABASE IF EXISTS gestion_operativa WITH (FORCE);" \
    -c "CREATE DATABASE gestion_operativa OWNER administrador_bd ENCODING 'UTF8';"
  ```
- **Prevención:** Separar siempre sentencias DDL no transaccionales en parámetros `-c` individuales o bloques separados.

### INC-27 — Conflicto de `apache2` en `:80`, emisión Certbot previa a Nginx y ruta real de `seguridad-losandes.conf`
- **Síntoma:** Al habilitar HTTPS en un VPS Ubuntu preinstalado: 1) `:80` está ocupado por `apache2.service`; 2) `nginx -t` falla si referencia certificados aún no emitidos o copia `/opt/losandes/current/configuracion/nginx/seguridad-losandes.conf` (falta `snippets/`).
- **Causa raíz:** Imagen base del proveedor VPS con Apache2 activo por defecto, orden invertido de Certbot vs Nginx, y ubicación real del snippet en `configuracion/nginx/snippets/seguridad-losandes.conf`.
- **Diagnóstico:** `sudo ss -ltnp | grep -E ':80|:443'` y `ls -R /opt/losandes/current/configuracion/nginx`.
- **Solución:**
  1. Detener y deshabilitar Apache2: `sudo systemctl disable --now apache2 2>/dev/null || true`.
  2. Detener Nginx si existe, emitir certificado con `sudo certbot certonly --standalone -d <tu_dominio> --agree-tos -m <tu_correo> --non-interactive`.
  3. Copiar desde la ruta exacta `/opt/losandes/current/configuracion/nginx/snippets/seguridad-losandes.conf` hacia `/etc/nginx/snippets/seguridad-losandes.conf`, sustituir el dominio en `/etc/nginx/sites-available/losandes.conf`, validar con `sudo nginx -t` y activar `sudo systemctl enable --now nginx`.
- **Prevención:** Usar siempre `--standalone` o el servidor HTTP temporal antes de habilitar bloques `:443`, y mantener la subcarpeta `snippets/` al copiar.

### INC-28 — Recuperación/rotación segura de contraseña `Argon2id` en `seguridad.credenciales_locales` y error `syntax error at or near ":"` en `psql -c`
- **Síntoma:** Al restablecer o rotar la contraseña de un usuario tras migración desde local con `psql -v hash="$HASH" -c "UPDATE ... SET hash_contrasena = :'hash'..."`, PostgreSQL devuelve `ERROR: syntax error at or near ":"`, o `read -rsp` toma texto/saltos de línea pegados en bloque.
- **Causa raíz:** `psql` **no expande variables de sustitución (`:'hash'`) dentro de `-c`**, únicamente en consultas leídas por entrada estándar (`stdin` / archivo). Adicionalmente, pegar bloques multilínea que incluyen `read` consume las líneas siguientes como entrada.
- **Diagnóstico:** Ejecutar `psql` leyendo SQL por heredoc `<<'SQL'`.
- **Solución Segura (sin guardar contraseña ni hash en disco o historial):**
  ```bash
  cat <<'EOF' > /tmp/cambiar-clave.sh
  #!/usr/bin/env bash
  set -euo pipefail
  printf "Escribe la nueva contraseña y presiona Enter: "
  read -rs NUEVA_CLAVE < /dev/tty
  echo ""
  if [ ${#NUEVA_CLAVE} -lt 8 ]; then
    echo "ERROR: La contraseña debe tener al menos 8 caracteres."
    exit 1
  fi
  HASH=$(SGO_ENV_FILE=/etc/losandes/production.env docker compose \
    --project-directory /opt/losandes/current \
    --env-file /etc/losandes/production.env \
    -f /opt/losandes/current/compose.production.yml \
    exec -T -e NUEVA_CLAVE="$NUEVA_CLAVE" api node -e \
    "const argon2=require('argon2'); argon2.hash(process.env.NUEVA_CLAVE,{type:argon2.argon2id}).then(h=>console.log(h));")
  unset NUEVA_CLAVE
  SGO_ENV_FILE=/etc/losandes/production.env docker compose \
    --project-directory /opt/losandes/current \
    --env-file /etc/losandes/production.env \
    -f /opt/losandes/current/compose.production.yml \
    exec -T base-datos psql -X -v ON_ERROR_STOP=1 -v hash="$HASH" -U administrador_bd -d gestion_operativa <<'SQL'
  UPDATE seguridad.credenciales_locales cl
  SET hash_contrasena = :'hash',
      intentos_fallidos = 0,
      fecha_bloqueo_hasta = NULL,
      fecha_actualizacion = now()
  FROM seguridad.usuarios u
  WHERE cl.usuario_id = u.id
    AND u.correo = 'administrador@losandes.pe';
  SQL
  EOF
  bash /tmp/cambiar-clave.sh && rm -f /tmp/cambiar-clave.sh
  ```
- **Prevención:** Usar siempre `< /dev/tty` en prompts interactivos de scripts y heredoc `<<'SQL'` en lugar de `-c` cuando se utilicen variables `psql` `:'var'`.
