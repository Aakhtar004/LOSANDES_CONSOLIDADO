# Guía de Respaldo, Custodia Criptográfica y Restauración

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América (`LOSANDES_CONSOLIDADO`)  
**Motor de base de datos:** PostgreSQL 17 (`postgres:17-bookworm`)  
**Activos base medidos localmente:** Base de datos `gestion_operativa` = `198 MB` (`465` asignaciones; respaldo SQL plano validado = `211,250,813` bytes); archivos privados = `59.37 MB`.

---

## 1. Estrategia Profesional de Respaldo 3-2-1

Todo entorno productivo que custodia inventarios físicos, expedientes SUNAT, movimientos financieros y auditoría inmutable debe seguir la regla **3-2-1**:

| Principio 3-2-1 | Implementación en `LOSANDES_CONSOLIDADO` | Finalidad Operativa |
|---|---|---|
| **3 copias de los datos** | 1) Datos vivos en `/opt/losandes/shared/{postgresql,documentos}`<br>2) Copia local automatizada en `/var/backups/losandes/`<br>3) Copia externa cifrada fuera del VPS | Evita puntos únicos de fallo ante borrado lógico, error humano o corrupción de disco |
| **2 soportes o sistemas distintos** | 1) Disco NVMe/SSD del VPS Linux<br>2) Repositorio externo (servidor administrativo de la empresa, NAS o almacenamiento S3 compatible) | Protege ante fallos de hipervisor o deterioro de almacenamiento en el proveedor |
| **1 copia externa aislada (*off-site* / *air-gapped*)** | Archivo GPG cifrado transferido por SFTP/rclone a medio desconectado o cuenta externa con credenciales separadas | Garantiza recuperación total incluso ante compromiso completo del VPS o ransomware |

> [!CAUTION]
> **Regla fundamental de separación criptográfica:** Nunca almacene el archivo `/etc/losandes/secrets/llave-maestra-ia.txt` dentro del mismo paquete comprimido o directorio público donde envía los respaldos automáticos de PostgreSQL. Si alguien obtuviera el respaldo de BD junto con la llave maestra en claro, podría descifrar las credenciales externas de IA almacenadas en `operacion.configuraciones_ia_organizacion`.

---

## 2. Objetivos de Recuperación (RPO y RTO)

### 2.1 RPO (*Recovery Point Objective* — Pérdida Máxima Admisible de Datos)
- **Con programación diaria de `losandes-backup.timer`:** El RPO es de hasta **24 horas** (las operaciones registradas desde el último respaldo de madrugada hasta el momento de un desastre total sin disco recuperable requerirían reingreso desde comprobantes físicos/PDF).
- **Reducción opcional de RPO:** Si el volumen operativo diario crece, el temporizador `losandes-backup.timer` puede ajustarse a ejecuciones cada `6` o `12` horas, o complementarse en una fase futura con archivado continuo de segmentos WAL (`archive_mode = on`).

### 2.2 RTO (*Recovery Time Objective* — Tiempo Máximo Objetivo de Recuperación)
- **Referencia medida localmente:** La restauración completa del respaldo de `gestion_operativa` (`211,250,813` bytes SQL plano) en contenedor Docker PostgreSQL 17 local tomó **`13.28 segundos`** (`HAL-078.1`).
- **Estimación operativa en VPS:**
  - *Recuperación por corrupción lógica sobre VPS sano:* **15 a 25 minutos** (verificación `SHA-256`, restauración `pg_restore`, resincronización documental y validación funcional).
  - *Recuperación completa ante pérdida total del VPS (sobre VPS nuevo):* **45 a 90 minutos** (provisión OS/UFW/Nginx/Docker, restauración de `/etc/losandes`, BD y `/opt/losandes/shared/documentos`, y emisión/restauración TLS).

---

## 3. Inventario Exacto de Activos a Respaldar

Cada ejecución de respaldo debe cubrir cuatro bloques complementarios:

### 3.1 Base de Datos PostgreSQL 17 (`gestion_operativa`)
1. **Volcado binario comprimido (`-Fc`):**
   Incluye esquemas `operacion`, `seguridad`, `control_migraciones`, políticas RLS, triggers de auditoría y funciones.
   ```bash
   docker compose --project-directory /opt/losandes/current \
     -f /opt/losandes/current/compose.production.yml \
     --env-file /etc/losandes/production.env \
     exec -T base-datos pg_dump -U administrador_bd -d gestion_operativa -Fc \
     > /var/backups/losandes/postgresql/gestion_operativa_$(date +%Y%m%d_%H%M%S).dump
   ```
2. **Roles de aplicación del clúster (`pg_dumpall --roles-only` filtrado):**
   `pg_dump -d gestion_operativa` respalda objetos dentro de la base de datos, pero **no** respalda definiciones globales de roles (`conexion_autenticacion`, `conexion_operativa`, `ejecucion_autenticacion`, `ejecucion_operativa`) ni su pertenencia `INHERIT`. Por ello debe guardarse periódicamente y ante cada cambio de clave (filtrando fuera `postgres` y `administrador_bd` como realiza `deploy/scripts/respaldo.sh` para evitar colisiones o sobrescribir la contraseña administrativa):
   ```bash
   sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose --project-directory /opt/losandes/current \
     -f /opt/losandes/current/compose.production.yml \
     --env-file /etc/losandes/production.env \
     exec -T base-datos pg_dumpall -U administrador_bd --roles-only \
     | grep -E '^(CREATE|ALTER) ROLE (ejecucion_autenticacion|ejecucion_operativa|conexion_autenticacion|conexion_operativa)\b|^GRANT .+ TO (ejecucion_autenticacion|ejecucion_operativa|conexion_autenticacion|conexion_operativa)\b' \
     | sudo tee "/var/backups/losandes/postgresql/roles_cluster_$(date +%Y%m%d_%H%M%S).sql" >/dev/null
   ```
   *(Tratar el archivo de roles como confidencial y cifrarlo con GPG si sale del VPS).*

### 3.2 Almacenamiento Documental Privado (`/opt/losandes/shared/documentos`)
Contiene actualmente `59.37 MB` en entorno base y abarca las `7` subcarpetas del backend (`comprobantes-financieros`, `documentos-deposito`, `evidencias-asistencia`, `evidencias-acceso`, `documentos-aduaneros`, `archivo-documental` y `borradores-pdf`):

```bash
sudo tar --numeric-owner -czf \
  "/var/backups/losandes/documentos/documentos_$(date +%Y%m%d_%H%M%S).tar.gz" \
  -C /opt/losandes/shared/documentos .
```
El parámetro `--numeric-owner` preserva el UID `10001` (`sgoapi`) independientemente del nombre de usuario en el servidor donde se restaure, y `-C /opt/losandes/shared/documentos .` coincide exactamente con `respaldo.sh` y `restaurar.sh` sin duplicar la carpeta padre `documentos/`.

### 3.3 Configuración del Host (Fuera de Control de Versiones Git)
Respaldar en archivo separado cifrado los ficheros propios de la instancia VPS:
- `/etc/losandes/production.env`
- `/etc/nginx/sites-available/losandes.conf` y `/etc/nginx/snippets/seguridad-losandes.conf`
- `/etc/systemd/system/losandes-*`
- `/etc/ufw/after.rules` y `/etc/fail2ban/jail.local`

### 3.4 Custodia Aparte de Secretos Críticos
Los archivos `/etc/losandes/secrets/contrasena-bd.txt` y `/etc/losandes/secrets/llave-maestra-ia.txt` (`SGO_IA_MASTER_KEY_FILE`) deben custodiarse **exclusivamente** en un gestor de contraseñas empresarial o bóveda física cifrada bajo doble custodia administrativa:
- **Impacto si se pierde `llave-maestra-ia.txt`:** `CifradoCredencialesUtil` no tiene llave de respaldo embebida en el código. Sin la llave exacta, las credenciales cifradas (`AES-256-GCM`) en `operacion.configuraciones_ia_organizacion` **no pueden descifrarse** y deberán ser ingresadas manualmente de nuevo por el administrador en `/configuracion/integraciones-ia`.

---

## 4. Rotación Controlada de la Llave Maestra Multi-IA (`SGO_IA_PREVIOUS_MASTER_KEY`)

El código de `gestion-operativa-api/src/compartido/seguridad/cifrado-credenciales.util.ts` implementa soporte nativo para rotar la llave maestra sin interrupción ni pérdida de credenciales (`descifrarYReCifrarSiEsNecesario()`, líneas `158`–`195`):

1. **Resguardar la llave vigente:** Copiar el contenido actual de `/etc/losandes/secrets/llave-maestra-ia.txt` hacia un lugar seguro temporalmente y también asignarlo a `SGO_IA_PREVIOUS_MASTER_KEY` en `/etc/losandes/production.env`.
2. **Generar e instalar la nueva llave (>= 16 caracteres, recomendado 32 bytes base64):**
   ```bash
   openssl rand -base64 32 | tr -d '\n' | sudo tee /etc/losandes/secrets/llave-maestra-ia.txt.nueva >/dev/null
   sudo chown root:10001 /etc/losandes/secrets/llave-maestra-ia.txt.nueva
   sudo chmod 0640 /etc/losandes/secrets/llave-maestra-ia.txt.nueva
   sudo mv /etc/losandes/secrets/llave-maestra-ia.txt.nueva /etc/losandes/secrets/llave-maestra-ia.txt
   ```
3. **Reiniciar el servicio API:** `systemctl restart losandes-stack.service` (o recrear el servicio `api` con `docker compose up -d api`) para que cargue el nuevo secreto montado en `/run/secrets/llave_maestra_ia` y la variable `SGO_IA_PREVIOUS_MASTER_KEY`.
4. **Ejecutar re-cifrado controlado:** El administrador valida/guarda cada credencial activa desde `/configuracion/integraciones-ia` (por ejemplo «Probar» / «Actualizar»), momento en el cual `CifradoCredencialesUtil` descifra con `SGO_IA_PREVIOUS_MASTER_KEY` y re-cifra automáticamente con la nueva llave primaria (`requiereReCifrado: true`, `nuevoCifrado`).
5. **Finalizar rotación:** Una vez comprobado que todas las credenciales descifran con la llave nueva, **eliminar `SGO_IA_PREVIOUS_MASTER_KEY`** de `/etc/losandes/production.env`, reiniciar `api` y actualizar la copia offline en la bóveda administrativa.

---

## 5. Automatización con `systemd`, Verificación `SHA-256` y Cifrado GPG

### 5.1 Ejecución Automatizada (`respaldo.sh` + `losandes-backup.timer`)

El proyecto provee la automatización mediante:
- `deploy/scripts/respaldo.sh`: orquesta el volcado `pg_dump -Fc` de PostgreSQL, el respaldo de roles de aplicación, la compresión `--numeric-owner` de `/opt/losandes/shared/documentos`, la generación del manifiesto JSON y archivo `.sha256` en `/var/backups/losandes/manifiestos/`, cifrado GPG opcional (`--gpg-recipient` / `--gpg-passphrase-file`) y la rotación automática (`--retencion-dias 14` por defecto).
- `losandes-backup.service` y `losandes-backup.timer`: unidades `systemd` configuradas con `OnCalendar=*-*-* 02:30:00 America/Lima` (`Persistent=true`, `RandomizedDelaySec=120`) para ejecutarse diariamente a las `02:30 AM` hora de Perú sin depender de sesiones abiertas.

Comandos cotidianos de verificación de automatización:
```bash
systemctl status losandes-backup.timer
systemctl list-timers --all | grep losandes
journalctl -u losandes-backup.service -n 50 --no-pager
```

### 5.2 Verificación de Integridad `SHA-256`

Antes de copiar a un medio externo o antes de cualquier restauración, validar las sumas registradas en `/var/backups/losandes/manifiestos/` ejecutando con `sudo` (directorio `0700`) desde `/var/backups/losandes`:

```bash
sudo bash -c 'cd /var/backups/losandes && sha256sum -c manifiestos/<archivo_manifiesto>.sha256'
```

### 5.3 Cifrado con GPG Antes de Transferir Fuera del VPS

Para cumplir el requisito de confidencialidad de la copia externa (protegiendo RUC, clientes, montos, auditoría y PDFs adjuntos), cifrar el archivo antes de enviarlo por SCP/SFTP o nube externa:

```bash
# Cifrado simétrico AES-256 (solicitará frase de paso fuerte guardada en bóveda aparte)
gpg --batch --yes --symmetric --cipher-algo AES256 \
  --output /tmp/respaldo_losandes_cifrado.tar.gz.gpg \
  /tmp/respaldo_losandes_paquete.tar.gz
```

O mediante criptografía asimétrica (recomendado para desatendido, usando la clave pública del administrador):
```bash
gpg --encrypt --recipient "backup-admin@losandes.local" \
  --output /tmp/respaldo_losandes_cifrado.tar.gz.gpg \
  /tmp/respaldo_losandes_paquete.tar.gz
```

> [!TIP]
> Si utiliza cifrado asimétrico GPG para copias automatizadas, el VPS solo necesita almacenar la **llave pública** (`gpg --import pubkey.asc`). Así, un atacante que comprometa el VPS nunca podrá descifrar respaldos históricos ya enviados fuera del servidor.

---

## 6. Ensayo Periódico de Restauración y Recuperación ante Desastre

> [!IMPORTANT]
> **Un respaldo que nunca se ha restaurado es solo una hipótesis.** Se debe ejecutar un ensayo de restauración al menos **una vez al mes** y obligatoriamente antes de aplicar cualquier migración de esquema como la Migración 18.

### 6.1 Ensayo Mensual en Base Temporal Aislada (`deploy/scripts/restaurar.sh`)

Este procedimiento valida el dump real **sin interrumpir ni alterar `gestion_operativa` en producción**. Puede ejecutarse automáticamente mediante `deploy/scripts/restaurar.sh` (que crea la base temporal aislada, verifica `SHA-256`, restaura, valida conteos y la elimina):

```bash
sudo /opt/losandes/scripts/restaurar.sh \
  --modo ensayo \
  --manifiesto /var/backups/losandes/manifiestos/<manifiesto_del_dia>.json
```

De forma desglosada, las etapas internas que realiza o que pueden verificarse manualmente son:

1. **Verificar huella `SHA-256` del respaldo seleccionado:** Confirmar `OK` en el manifiesto correspondiente.
2. **Crear base de datos temporal descartable dentro del contenedor `base-datos`:**
   ```bash
   docker compose --project-directory /opt/losandes/current \
     -f /opt/losandes/current/compose.production.yml \
     --env-file /etc/losandes/production.env \
     exec -T base-datos psql -U administrador_bd -d postgres -v ON_ERROR_STOP=1 \
     -c "DROP DATABASE IF EXISTS gestion_operativa_ensayo_restore WITH (FORCE); CREATE DATABASE gestion_operativa_ensayo_restore OWNER administrador_bd;"
   ```
3. **Restaurar el respaldo `.dump` en la base temporal mediante `pg_restore` (leyendo con `sudo` por permisos `0700`):**
   ```bash
   sudo cat /var/backups/losandes/postgresql/<respaldo>.dump | \
     sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose --project-directory /opt/losandes/current \
       -f /opt/losandes/current/compose.production.yml \
       --env-file /etc/losandes/production.env \
       exec -T base-datos pg_restore -U administrador_bd -d gestion_operativa_ensayo_restore --no-owner --exit-on-error
   ```
4. **Ejecutar consultas de reconciliación en `gestion_operativa_ensayo_restore`:**
   ```sql
   SELECT estado, COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario GROUP BY 1 ORDER BY 1;
   SELECT COUNT(*) AS total_auditoria FROM seguridad.eventos_auditoria;
   SELECT proveedor, estado_conexion FROM operacion.configuraciones_ia_organizacion ORDER BY proveedor;
   ```
   Verificar que los conteos coincidan con producción, que `0` registros queden huérfanos y que las filas de IA estén íntegras.
5. **Validar muestra del archivo documental:** Descomprimir un archivo `.tar.gz` de documentos en `/tmp/ensayo_docs` y comparar el `sha256sum` de 2 o 3 PDFs contra la columna `huella_sha256` de `operacion.versiones_documentos` en la BD ensayada; luego limpiar `/tmp/ensayo_docs`.
6. **Eliminar la base temporal descartable:**
   ```bash
   sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose --project-directory /opt/losandes/current \
     -f /opt/losandes/current/compose.production.yml \
     --env-file /etc/losandes/production.env \
     exec -T base-datos psql -U administrador_bd -d postgres -v ON_ERROR_STOP=1 \
     -c "DROP DATABASE IF EXISTS gestion_operativa_ensayo_restore WITH (FORCE);"
   ```

### 6.2 Restauración Real ante Desastre Total (Producción)

Si ocurre corrupción severa o pérdida del VPS y debe restaurarse `gestion_operativa` de forma efectiva (`restaurar.sh --modo definitivo --confirmar-reemplazo-total`):

1. **Aprovisionar entorno limpio o detener aplicación:** Parar servicios `api` y `web` (`sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose ... stop api web`) para evitar lecturas/escrituras parciales durante la recuperación.
2. **Descifrar (si viene de copia externa GPG) y verificar `SHA-256`** del `.dump`, roles `.sql` y `.tar.gz` de documentos.
3. **Restaurar roles de aplicación filtrados si el clúster es nuevo** (`sudo cat roles_cluster.sql | sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose ... exec -T base-datos psql -U administrador_bd -d postgres`) y verificar las contraseñas de `conexion_autenticacion` y `conexion_operativa` respecto a `/etc/losandes/production.env` sin alterar `administrador_bd`.
4. **Recrear `gestion_operativa` y ejecutar `pg_restore` con `--exit-on-error`** (si la BD viva tiene datos corruptos que deben conservarse para análisis forense, renombrarla antes a `gestion_operativa_forense` o tomar un dump previo en lugar de sobrescribir sin evidencia).
5. **Restaurar `/opt/losandes/shared/documentos`** preservando `uid=10001` (`--numeric-owner`) y verificar que `/etc/losandes/secrets/llave-maestra-ia.txt` está en su sitio.
6. **Arrancar el stack (`systemctl start losandes-stack.service`)** y ejecutar `deploy/scripts/verificar.sh` más pruebas de humo de login, M03, descarga PDF en M06 y validación Multi-IA.
