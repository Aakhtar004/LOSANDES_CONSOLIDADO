# Arquitectura de Producción en VPS — Sistema de Gestión Operativa

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América (`LOSANDES_CONSOLIDADO`)  
**Versión de código base de referencia:** Tag anotado `canvas-v11-hal078.2` (commit `6dfe823`, rama `feature/m03-canvas-v11-migracion-integral-hal078`)  
**Audiencia objetivo:** Responsables de despliegue, administradores de sistemas Linux y estudiantes de Ingeniería de Sistemas encargados de operar el entorno productivo.  
**Propósito:** Documentar la arquitectura técnica elegida para llevar el sistema a un Servidor Privado Virtual (VPS) Linux, justificar las decisiones de ingeniería adoptadas frente a alternativas reales, delimitar las fronteras de red y establecer un dimensionamiento basado en mediciones verificadas y estimaciones explícitas.

---

## 1. Inventario Tecnológico Real del Sistema

Antes de diseñar la topología del servidor, es indispensable contrastar la infraestructura contra los artefactos reales verificados en el código fuente del repositorio `LOSANDES_CONSOLIDADO` (`canvas-v11-hal078.2`, `6dfe823`).

| Componente | Tecnología y Versiones Verificadas | Artefactos Clave en el Repositorio | Medición Local Verificada |
|---|---|---|---|
| **Frontend Web** | `Next.js 15.1.0`, `React 19.0.0`, `TypeScript 5.7.2`, `Tailwind CSS 3.4.16`, `Zustand 5.0.2`, `@tanstack/react-query 5.62.8` | `gestion-operativa-web/` (sin carpeta `public/`, `next.config.mjs`, `MotorCapasV11`, `VisorPdfModal`) | `.next` compilado = `223.59 MB` (`21` rutas; `/inventario-deposito` = `90.8 kB` / `201 kB` First Load JS) |
| **Backend API** | `NestJS 10.4.15`, `Express 5.3.0`, `TypeScript 5.7.2`, `argon2 0.41.1`, `pg 8.13.1`, `multer 1.4.5-lts.1`, `@nestjs/schedule 4.1.2` | `gestion-operativa-api/` (`src/main.ts`, `AppModule`, `DatabaseProvider`, `IntegracionesIaModule`, `AsistenteLogisticoModule`, `ProcesadorOutboxService`) | `dist` compilado = `2.49 MB` (`@nestjs/swagger 7.4.2` instalado, pero `SwaggerModule` **no** montado en `main.ts`) |
| **Extractor PDF (Subproceso Python)** | Python 3 con `pymupdf` (`import pymupdf as fitz`) y respaldo `pypdf` | `ExtractorPdfDeclaracionService` (`src/modulos/archivo/infraestructura/extractor-pdf-declaracion.service.ts`) | Timeout `15,000 ms`, `maxBuffer` `10 MB`, límite archivo `25 MB` |
| **Base de Datos** | `PostgreSQL 17` (`postgres:17-bookworm` en producción) con RLS y auditoría JSONB | `Base_Datos_Gestion_Operativa_v06/` (migraciones `01`–`15` en `manifiesto.json`; propuestas `16`, `17`, `18` en `propuestas_migracion/`) | BD empresarial `gestion_operativa` = `198 MB` (`465` asignaciones: `136` activas, `296` liberadas, `33` reubicadas); dump SQL = `211,250,813` bytes |
| **Almacenamiento Documental** | Sistema de archivos privado local (`RUTA_ALMACENAMIENTO_LOCAL`) | `AlmacenamientoLocalService`, `DocumentosController`, `ArchivoController` | `datos/archivos` = `59.37 MB` distribuidos en `7` subcarpetas operativas |
| **Gestor de Paquetes** | `pnpm` (`pnpm-lock.yaml` con `lockfileVersion: '9.0'`, fijado a `pnpm@9.15.9` en contenedores Linux) | `gestion-operativa-api/pnpm-lock.yaml` y `gestion-operativa-web/pnpm-lock.yaml` | Instalación determinística `--frozen-lockfile` |

### 1.1 Adaptaciones Críticas Detectadas para Linux y Producción

El análisis del código fuente revela cinco condiciones técnicas obligatorias para que el sistema opere correctamente fuera de Windows en un VPS Linux:

1. **Variable de compilación `NEXT_PUBLIC_API_URL=/api/v1` en el Frontend:**  
   En `gestion-operativa-web/src/compartido/cliente-api.ts`, las peticiones estándar ya usan la ruta relativa `/api/v1`. Sin embargo, existen cuatro enlaces/llamadas de descarga y apertura directa en pestaña nueva dentro de `gestion-operativa-web/src/app/(sistema)/archivo-documental/page.tsx` (líneas `2856` y `3137`) y `gestion-operativa-web/src/compartido/componentes/visor-pdf-modal.tsx` (líneas `267` y `277`) con la expresión:
   ```ts
   process.env.NEXT_PUBLIC_API_URL || 'http://127.0.0.1:4000/api/v1'
   ```
   Como las variables `NEXT_PUBLIC_*` se incrustan en el código cliente durante `next build`, compilar sin `NEXT_PUBLIC_API_URL=/api/v1` provoca que el navegador del usuario final intente conectarse a su propia máquina local (`127.0.0.1:4000`) al pulsar «Descargar» o «Abrir en pestaña nueva».

2. **Entorno Python `/opt/pyvenv` para `ExtractorPdfDeclaracionService`:**  
   El servicio ejecuta literalmente `execFileAsync('python', ['-c', pythonScript, tmpFile])`. En Debian/Ubuntu recientes no siempre existe el binario `python` global (solo `python3`), y las librerías `pymupdf` y `pypdf` no pueden instalarse globalmente con `pip` por PEP 668. Por ello, la imagen de la API debe crear un entorno virtual dedicado en `/opt/pyvenv` con `pymupdf` y `pypdf` y anteponer `/opt/pyvenv/bin` a `PATH`, permitiendo que el usuario sin privilegios `sgoapi` (`uid=10001`) invoque `python` de forma transparente.

3. **Evitar `prestart: kill-port` al iniciar contenedores:**  
   Tanto `gestion-operativa-api/package.json` (`"prestart": "kill-port 4000"`) como `gestion-operativa-web/package.json` (`"prestart": "kill-port 3000"`) ejecutan `kill-port` antes de `pnpm start`, pensando en el flujo interactivo de desarrollo. En las imágenes Linux mínimas (`deploy/Dockerfile.api` y `deploy/Dockerfile.web`), se instalan únicamente dependencias de producción (`pnpm install --prod --frozen-lockfile`), utilizando `/usr/bin/tini` como `ENTRYPOINT` y arrancando directamente con `node dist/main.js` (usuario `sgoapi`, `uid=10001`) y `node node_modules/next/dist/bin/next start -p 3000 -H 0.0.0.0` (usuario `sgoweb`, `uid=10002`), garantizando además un apagado ordenado ante `SIGTERM`/`SIGINT` (`app.enableShutdownHooks()`).

4. **Almacenamiento privado de `7` subcarpetas y llave maestra Multi-IA sin fallback:**  
   `AlmacenamientoLocalService` permite `6` contenedores permanentes (`comprobantes-financieros`, `documentos-deposito`, `evidencias-asistencia`, `evidencias-acceso`, `documentos-aduaneros`, `archivo-documental`), y el módulo `archivo` gestiona adicionalmente `borradores-pdf` (completando las `7` subcarpetas bajo `RUTA_ALMACENAMIENTO_LOCAL=/var/lib/losandes/archivos`). Este directorio se monta desde el almacenamiento persistente del host (`/opt/losandes/shared/documentos`) con permisos de escritura para `uid=10001`. Asimismo, `CifradoCredencialesUtil` cifra credenciales Multi-IA con `AES-256-GCM` exigiendo `SGO_IA_MASTER_KEY` o `SGO_IA_MASTER_KEY_FILE` (montado en `/run/secrets/llave_maestra_ia` desde `/etc/losandes/secrets/llave-maestra-ia.txt`) y **no contiene ninguna llave de respaldo embebida en código**.

5. **Modelo real de sesiones, contraseñas y permisos:**  
   La autenticación implementada en `UtilHash`, `AutenticacionController`, `AutenticacionRepositorio` y `AuthGuard` funciona mediante **tokens opacos CSPRNG de `32` bytes** (`crypto.randomBytes(32).toString('hex')`), almacenando únicamente su hash **`SHA-256`** en la tabla `seguridad.sesiones_usuarios`. La cookie `sesion_token` se emite con `httpOnly: true`, `sameSite: 'lax'` y `secure: process.env.NODE_ENV === 'production'`, con vigencia de `24` horas. Las contraseñas se protegen con **`Argon2id`** (`memoryCost: 65536` = `64 MiB`, `timeCost: 3`, `parallelism: 1`), y `5` intentos fallidos bloquean la cuenta durante `15` minutos. **El sistema no utiliza JWT stateless ni posee MFA nativo en la versión actual** (la tabla `seguridad.identidades_externas` está reservada para fases futuras).

> [!NOTE]
> El procesador de notificaciones `ProcesadorOutboxService` opera dentro del propio proceso NestJS mediante un sondeo cada `5` segundos sobre la tabla `operacion.eventos_pendientes_notificacion`. Por este motivo, no se requiere desplegar un broker externo como Redis o RabbitMQ en la arquitectura inicial de producción.

---

## 2. Comparativa de Alternativas de Despliegue y Justificación

Se evaluaron tres arquitecturas posibles para hospedar `LOSANDES_CONSOLIDADO` en un VPS Linux (Debian 12 o Ubuntu 24.04 LTS).

### Alternativa A — Despliegue Nativo con `systemd` sin Contenedores
Consiste en instalar PostgreSQL 17, Node.js 22, Python 3, `pymupdf` y Nginx directamente sobre el sistema operativo base del VPS y gestionar `api` y `web` como servicios `systemd`.

- **Ventajas:** Menor sobrecarga de virtualización de red; acceso directo a los binarios del host.
- **Desventajas:** Alto acoplamiento al sistema operativo del VPS; una actualización del SO puede romper librerías nativas de `argon2`, `pymupdf` o la versión de Node/PostgreSQL; complejidad para aislar capacidades del kernel (`cap_drop`, `no-new-privileges`) o ejecutar rollbacks limpios entre versiones; riesgo de colisión de `PATH` o puertos si se añaden otros servicios al servidor.

### Alternativa B (Elegida) — Contenedores Docker Compose Compilando en el Propio VPS + Nginx/Certbot en Host
Consiste en desplegar el código fuente versionado limpio mediante `git archive` (vía `--git-repo --ref` desde GitHub o paquete fuente ligero `losandes-<ref>-source.tar.gz` sin `.git` ni secretos) y compilar secuencialmente las imágenes de NestJS (`api`) y Next.js 15 (`web`) directamente en el propio VPS con `DOCKER_BUILDKIT=1 docker compose build`, manteniendo **Nginx + Certbot + UFW + `systemd`** en el sistema operativo anfitrión.

- **Ventajas:**
  1. **Cero transferencia de blobs pesados (`~10–15 MB` fuente vs `> 600 MB` de tarballs de imágenes):** Simplifica la descarga/subida por SFTP o la actualización directa desde GitHub tags (`actualizar.sh --ref <tag>`).
  2. **Arquitectura nativa garantizada:** Docker compila automáticamente las dependencias nativas (`argon2`, ruedas Python de `pymupdf` y Next.js SWC) sobre la CPU real del VPS (`amd64` o `arm64`) sin emulación QEMU.
  3. **Aislamiento idéntico en ejecución:** Las imágenes resultantes operan con `uid=10001`/`10002`, `cap_drop: ALL`, `red_interna_bd` (`internal: true`) y `127.0.0.1:3000/4000`, con symlink `/opt/losandes/current` para rollbacks locales inmediatos usando las imágenes ya etiquetadas.
- **Riesgos y Mitigación Obligatoria Implementada:**
  - *Pico de RAM/OOM durante `next build` en VPS de 4 GB:* Mitigado exigiendo **`4 GB` de Swap**, compilación estrictamente secuencial (`build api` y luego `build web` en `instalar.sh`/`actualizar.sh`), tope parametrizable `SGO_BUILD_MAX_OLD_SPACE_MB` (`NODE_OPTIONS=--max-old-space-size=2048` solo en la etapa `builder`) y compilando la nueva release **antes** de rotar `/opt/losandes/current`.
  - *Crecimiento de caché BuildKit e higiene de fuentes:* Mitigado exportando código limpio sin `.git` ni `.env` mediante `git archive` y ejecutando `docker builder prune -f --keep-storage=2GB` al cerrar cada actualización (nunca `--volumes` ni `down -v`).

### Alternativa C — Contenedores Precompilados Transferidos por Tarballs (Windows / GitHub Actions)
Consiste en compilar y exportar archivos `.tar.gz` de imágenes Docker completas (`~600+ MB`) fuera del VPS para luego importarlas con `docker load`.

- **Ventajas:** Cero uso de CPU/RAM de compilación en el VPS.
- **Desventajas:** Paquetes muy pesados para conexiones SFTP lentas; dependencia de Docker Desktop en Windows o emulación QEMU en CI para `arm64`; flujo más lento para parches ágiles cuando el responsable administra el código vía Git.

### Matriz Comparativa de Decisión

| Criterio Técnico | Alternativa A (Nativa `systemd`) | Alternativa B (Docker Compose Build en VPS + Nginx Host) | Alternativa C (Tarballs Precompilados Externos) |
|---|---|---|---|
| **Consumo de RAM durante actualización** | Alto (si compila en host) | Medio/Alto controlado (**Swap 4 GB + build secuencial `api`→`web` + `NODE_MAX_OLD_SPACE_SIZE`**) | Bajo en VPS (requiere Docker Desktop/CI previo) |
| **Peso de transferencia al VPS** | Bajo | **Mínimo (`~10–15 MB` fuente o `git fetch`)** | Alto (`> 600 MB` imágenes `.tar.gz`) |
| **Aislamiento de procesos y PostgreSQL** | Bajo (depende de permisos UNIX) | **Muy alto (`red_interna_bd`, `cap_drop`, `uid=10001`)** | Muy alto |
| **Velocidad de rollback de aplicación** | Lenta / manual | **Rápida (`--rollback` usa imagen local ya etiquetada)** | Rápida |
| **Riesgo de deriva entre entornos (*drift*)** | Alto (dependiente del SO VPS) | **Mínimo (Dockerfiles multietapa + `--frozen-lockfile`)** | Mínimo |
| **Complejidad de mantenimiento TLS/Nginx** | Baja | **Óptima** (Nginx + Certbot nativos en host, estables) | Óptima |
| **Veredicto** | Descartada | **Seleccionada para Producción (`HAL-083`)** | Opcional de contingencia (`-IncluirImagenesDocker`) |

---

## 3. Análisis Técnico: Next.js `output: 'standalone'` vs. Imagen Node Limpia

El archivo `gestion-operativa-web/next.config.mjs` del tag estable `canvas-v11-hal078.2` contiene únicamente:

```js
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  async rewrites() {
    return [
      {
        source: '/api/v1/:path*',
        destination: 'http://127.0.0.1:4000/api/v1/:path*',
      },
    ];
  },
};

export default nextConfig;
```

No tiene habilitada la directiva `output: 'standalone'`. A continuación se analiza la decisión técnica de **conservar intacto `next.config.mjs` sobre `canvas-v11-hal078.2`** y utilizar una **imagen Node limpia multietapa**:

| Aspecto | Imagen Node Limpia (Actual, Sin Alterar `next.config.mjs`) | `output: 'standalone'` (Alternativa Futura) |
|---|---|---|
| **Impacto sobre el tag `canvas-v11-hal078.2`** | **Nulo.** Preserva al 100 % el código certificado y evita modificar `next.config.mjs` fuera de rama `feature/*`. | Requeriría editar `next.config.mjs`, generar un nuevo tag y revalidar el arranque productivo. |
| **Tamaño en disco del contenedor Web** | Mayor: incluye `.next` (`223.59 MB` medidos localmente) más dependencias de producción en `node_modules` (sin `devDependencies`). | Menor: `@vercel/nft` copia únicamente los módulos trazados dentro de `.next/standalone` y el archivo `server.js`. |
| **Comando de arranque en producción** | `node node_modules/next/dist/bin/next start -p 3000 -H 0.0.0.0` (evitando `kill-port`). | `node server.js` con `HOSTNAME=0.0.0.0` y `PORT=3000` (copiando manualmente `.next/static` y `public/` si existiera). |
| **Comportamiento de `rewrites()` en VPS** | Nginx intercepta `^~ /api/v1/` antes de llegar a Next.js, por lo que el tráfico real API no pasa por el rewrite de Next.js. | Idéntico si Nginx mantiene `^~ /api/v1/` por delante de `/`. |

> [!IMPORTANT]
> Para no romper la integridad del tag certificado `canvas-v11-hal078.2` (`HAL-078.2`), en este despliegue inicial se adopta la **imagen Node limpia multietapa sin `devDependencies`**, compilada con `NEXT_PUBLIC_API_URL=/api/v1`. Si en un ciclo futuro (`develop` -> `feature/*`) se desea reducir el peso de la imagen Web, podrá evaluarse `output: 'standalone'` con su correspondiente batería de pruebas Playwright de carga fría y visor PDF.

---

## 4. Diagrama de Arquitectura Completa (Build, Transferencia y Producción)

El siguiente diagrama ilustra el flujo integral desde el desarrollo y empaquetado hasta la operación productiva en el VPS, incluyendo dependencias externas seguras (No-IP, Let's Encrypt y proveedores de IA).

```mermaid
flowchart TB
    subgraph DEV["Entorno de Construccion y Origen"]
        PC["PC Windows\n(deploy/scripts/empaquetar.ps1\n-> fuente limpio 0.65 MB)"]
        GH["GitHub\n(LOSANDES_CONSOLIDADO\nTag canvas-v11-hal078.2)"]
        GHA["GitHub Actions\n(.github/workflows/build-production-package.yml\nValida build + Trivy + fuente tar.gz)"]
        PKG["Codigo Fuente Limpio\n(git archive --ref o\nlosandes-tag-source.tar.gz)"]
    end

    subgraph EXT["Servicios Externos e Internet"]
        USR["Usuarios Externos\n(Navegador Web / Canvas V11)"]
        NOIP["No-IP DDNS\n(Resolucion DNS *.ddns.net)"]
        LE["Let's Encrypt\n(Certificados TLS ACME)"]
        IA["Proveedores IA Externos\n(HTTPS Saliente Validado Anti-SSRF)"]
    end

    subgraph VPS["Servidor VPS Linux (Debian 12 / Ubuntu 24.04 + UFW + DOCKER-USER)"]
        SYS["Systemd\n(losandes-stack.service,\nlosandes-backup.timer)"]
        BLD["Build Secuencial en VPS\n(DOCKER_BUILDKIT=1 compose build\napi -> web, Swap >= 4 GB)"]
        NGX["Nginx + Certbot (Host)\n0.0.0.0:80 -> 443 HTTPS\nSeguridad + client_max_body_size 55m"]

        subgraph NET_APP["Red Docker App (Loopback Host)"]
            WEB["Contenedor Frontend\ngestion-operativa-web\n127.0.0.1:3000 (Next.js 15)"]
            API["Contenedor Backend\ngestion-operativa-api\n127.0.0.1:4000 (NestJS 10 + /opt/pyvenv)"]
        end

        subgraph NET_DB["Red Docker red_interna_bd (internal: true)"]
            PG["Contenedor base-datos\nPostgreSQL 17 (postgres:17-bookworm)\n5432 interno - Sin puerto al host"]
        end

        subgraph STORAGE["Persistencia, Secretos y Copias en Host"]
            SEC["/etc/losandes/\nproduction.env + secrets/\n(contrasena-bd.txt, llave-maestra-ia.txt)"]
            DOC["/opt/losandes/shared/documentos\n(7 subcarpetas privadas - 59.37 MB local)"]
            PGDATA["/opt/losandes/shared/postgresql\n(Datos BD gestion_operativa - 198 MB local)"]
            BKP["/var/backups/losandes/\n(postgresql, documentos, manifiestos)"]
        end
    end

    PC -->|"git push tag"| GH
    GH -->|"Dispara workflow"| GHA
    GHA -->|"Genera paquete fuente"| PKG
    PC -->|"Alternativa fuente local"| PKG
    GH -->|"--git-repo --ref\n(git fetch + archive)"| BLD
    PKG -->|"Transferencia SCP/SFTP"| BLD
    BLD -->|"Etiqueta imagenes locales"| NET_APP

    USR <-->|"Consulta DNS"| NOIP
    USR <-->|"HTTPS :443"| NGX
    LE <-->|"Validacion ACME HTTP-01 (:80)"| NGX

    NGX -->|"Ruta / -> 127.0.0.1:3000"| WEB
    NGX -->|"Ruta ^~ /api/v1/ -> 127.0.0.1:4000"| API

    API <-->|"TCP :5432\n(red_interna_bd)"| PG
    API <-->|"Lectura/Escritura\nuid=10001 (sgoapi)"| DOC
    API <-->|"HTTPS saliente\n(SeguridadEndpointIaUtil)"| IA
    API -.->|"Lee env y secreto IA"| SEC
    PG <-->|"Volumen persistente"| PGDATA
    PG -.->|"Lee contrasena_bd"| SEC
    SYS -->|"Orquesta stack y backups"| NET_APP
    SYS -->|"Ejecuta respaldo.sh"| BKP
```

---

## 5. Estructura de Directorios en el VPS y Fronteras de Red

### 5.1 Jerarquía de Directorios Estándar

Toda la operación en el servidor Linux sigue una separación estricta entre **releases compilables versionados sin `.git`** (`/opt/losandes`), **configuración y secretos** (`/etc/losandes`) y **copias de seguridad** (`/var/backups/losandes`):

```text
/opt/losandes/
├── repo/                      # Espejo Git opcional (--git-repo/--ref) para extraer tags con git archive
├── releases/<version>/        # Releases limpios (compose.production.yml, deploy/Dockerfile.*, api, web, scripts, migraciones)
├── current -> releases/...    # Enlace simbólico a la versión activa en ejecución
├── shared/
│   ├── postgresql/            # Datos persistentes del motor PostgreSQL 17
│   ├── documentos/            # Almacenamiento privado (7 subcarpetas de archivos)
│   └── logs/                  # Registros operativos del stack y scripts
├── scripts/                   # Copias operativas de instalar.sh, verificar.sh, respaldo.sh, restaurar.sh, actualizar.sh
└── configuracion/             # Plantillas Nginx y unidades systemd del despliegue

/etc/losandes/
├── production.env             # Variables de entorno productivas (BD_*, WEB_ORIGEN, PUERTO_API, etc.)
└── secrets/
    ├── contrasena-bd.txt      # Secreto de PostgreSQL para administrador_bd
    └── llave-maestra-ia.txt   # Llave maestra AES-256-GCM para SGO_IA_MASTER_KEY_FILE

/var/backups/losandes/
├── postgresql/                # Dumps binarios (-Fc) y roles de PostgreSQL 17
├── documentos/                # Archivos tar.gz del directorio shared/documentos
└── manifiestos/               # Sumas SHA-256 y metadatos de verificación por corrida
```

### 5.2 Fronteras de Red, Puertos e Interfaces de Escucha

El diseño de red aplica el principio de **superficie mínima expuesta**:

| Servicio / Proceso | Puerto e Interfaz de Escucha | Acceso Externo (WAN) | Origen Permitido | Propósito / Control |
|---|---|---|---|---|
| **SSH (`sshd`)** | `0.0.0.0:22` (o vía VPN) | Controlado (Ed25519 + Fail2ban) | Administradores autorizados | Administración Linux y transferencia SFTP/SCP |
| **Nginx HTTP** | `0.0.0.0:80` | Público (UFW `80/tcp`) | Internet | Redirección obligatoria `301` a HTTPS y desafío Let's Encrypt ACME |
| **Nginx HTTPS** | `0.0.0.0:443` | Público (UFW `443/tcp`) | Internet (o VPN si se restringe) | Terminación TLS, cabeceras OWASP y proxy inverso (`^~ /api/v1/` y `/`) |
| **Frontend Next.js (`web`)** | `127.0.0.1:3000` | **Bloqueado** (Loopback + `DOCKER-USER`) | Solo Nginx local | Renderizado y entrega de la interfaz Next.js / Canvas V11 |
| **Backend NestJS (`api`)** | `127.0.0.1:4000` | **Bloqueado** (Loopback + `DOCKER-USER`) | Solo Nginx local | API REST `/api/v1`, Outbox, extracción PyMuPDF y Multi-IA |
| **PostgreSQL 17 (`base-datos`)** | `5432` en `red_interna_bd` (`internal: true`) | **Inexistente** (sin mapeo `ports:`) | Solo contenedor `api` en `red_interna_bd` | Persistencia relacional, RLS, auditoría y GiST `10×10 cm` |

> [!CAUTION]
> En Linux, Docker inserta reglas de reenvío en `iptables` antes que las reglas de `INPUT` de UFW. Por ello, publicar un puerto con `0.0.0.0:3000:3000` o `0.0.0.0:5432:5432` expondría el servicio directamente a Internet incluso con UFW activo. La combinación de publicar en `127.0.0.1`, aislar `base-datos` en `red_interna_bd` (`internal: true`) y filtrar la cadena `DOCKER-USER` es obligatoria (detallado en [SEGURIDAD_Y_HARDENING.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/SEGURIDAD_Y_HARDENING.md)).

### 5.3 Flujo de Enrutamiento y Límites de Carga Útil

1. Las peticiones hacia `https://<dominio>/api/v1/...` coinciden con `location ^~ /api/v1/` en `deploy/nginx/losandes.conf` y se envían directamente a `http://127.0.0.1:4000`, evitando el salto intermedio por Next.js.
2. El resto de rutas (`/` y páginas App Router) se envían a `http://127.0.0.1:3000`.
3. Para las subidas de archivos PDF en M06, existe una alineación escalonada de límites:
   - **Validación de negocio PDF (`ExtractorPdfDeclaracionService` y `DocumentosController`):** máximo **`25 MB`** binarios por archivo PDF.
   - **Codificación JSON/Base64 (`ArchivoController` / `DocumentosController`):** al codificar `25 MB` en Base64 dentro de un JSON, el cuerpo crece ~33 % (alrededor de `33.3 MB` más metadatos), por lo que `main.ts` configura `express.json({ limit: '50mb' })` y `express.urlencoded({ limit: '50mb', extended: true })`.
   - **Proxy Nginx (`losandes.conf`):** configura `client_max_body_size 55m` como margen superior inmediato antes de entregar el payload a NestJS.

---

## 6. Dimensionamiento de Recursos: Mediciones Reales vs. Estimaciones VPS

Para evitar sobredimensionar o quedarse corto en memoria RAM, la siguiente tabla distingue estrictamente entre los **valores medidos en el entorno local** y las **estimaciones de capacidad para el VPS** (pendientes de medición en el servidor real contratado).

### 6.1 Mediciones Reales Verificadas Localmente (Base de Partida)

- **Tamaño de base de datos `gestion_operativa`:** `198 MB` (`465` asignaciones de inventario = `136` activas + `296` liberadas + `33` reubicadas).
- **Respaldo SQL plano validado (`respaldo_pre_hal078_20261127.sql`):** `211,250,813` bytes (`~201.46 MiB`), restaurado en `13.28 s` en PostgreSQL 17 Docker local.
- **Almacenamiento documental (`datos/archivos`):** `59.37 MB` acumulados en disco.
- **Artefactos compilados:** `gestion-operativa-api/dist` = `2.49 MB`; `gestion-operativa-web/.next` = `223.59 MB`.
- **Consumo de Canvas V11 en el servidor:** El renderizado 2D (`MotorCapasV11`, `59.88 FPS p50` hasta `1M` de microceldas, `ft_p95 <= 16.80 ms`) **se ejecuta en el navegador Chromium del cliente**, no en el VPS; el VPS únicamente entrega los datos JSON iniciales y los lotes de celdas.
- **Picos de memoria en el backend:** Cada verificación de contraseña con `Argon2id` reserva `64 MiB` (`memoryCost: 65536`) por operación concurrente; cada extracción PDF con `pymupdf` procesa documentos de hasta `25 MB` en memoria temporal (`/tmp` y RAM del proceso Python con `maxBuffer` de `10 MB`).

### 6.2 Perfiles de Dimensionamiento del VPS (Estimación Técnica)

| Recurso | Perfil Mínimo Operativo (Estimación VPS) | Perfil Recomendado Producción (Estimación VPS) | Justificación Técnica y Reserva |
|---|---|---|---|
| **vCPU** | `2 vCPU` (`x86_64` / `amd64`) | `4 vCPU` (`x86_64` / `amd64`) | Absorbe logins `Argon2id` (`t=3`) simultáneos, parseo `pymupdf` y consultas GiST sin bloquear el event loop de Node ni Nginx. (`deploy/compose.production.yml` asigna topes por defecto `1.5` vCPU a `base-datos`, `1.5` vCPU a `api` y `1.0` vCPU a `web`). |
| **Memoria RAM y Swap** | `4 GB` RAM **+ `4 GB` Swap obligatoria** | `8 GB` RAM + `4 GB` Swap de seguridad | Topes de ejecución en `compose.production.yml`: `base-datos` `1536m`, `api` `1024m`, `web` `768m` (`~3.3 GB`). Bajo **Alternativa B**, la compilación secuencial `build api` → `build web` (`SGO_BUILD_MAX_OLD_SPACE_MB=2048`, reducible a `1536`) requiere `>= 4 GB` de Swap en servidores de `4 GB` RAM para prevenir `OOM` (`INC-22`). |
| **Disco SSD / NVMe** | `50 GB` NVMe/SSD | `80–120 GB` NVMe | Base inicial `~260 MB` + imágenes Docker + caché BuildKit (`~3–6 GB`, acotada con `docker builder prune --keep-storage=2GB`) + `3` releases fuente en `/opt/losandes/releases` + PDFs y respaldos en `/var/backups/losandes`. |
| **Sistema Operativo** | Debian 12 (*Bookworm*) o Ubuntu 24.04 LTS (*Noble*) | Debian 12 o Ubuntu 24.04 LTS | Kernel moderno compatible con `cgroup v2`, Docker Engine oficial y soporte LTS de seguridad extendido. |
| **Red y Ancho de Banda** | `100 Mbps` simétricos, `1` IPv4 pública | `200–1000 Mbps`, IPv4 fija o DDNS No-IP estable | Transferencia fría inicial de Next.js medida en `482.5 KB` (`30.7 KB` tibia); el ancho de banda real se consume principalmente al descargar/subir PDFs de hasta `25 MB`. |

> [!TIP]
> Una vez aprovisionado el VPS, verifique el consumo real de memoria bajo carga simulada con `docker stats --no-stream` y `free -h` antes de autorizar la entrada de usuarios concurrentes, ajustando `shared_buffers` de PostgreSQL aproximadamente al `25 %` de la RAM total del servidor.
