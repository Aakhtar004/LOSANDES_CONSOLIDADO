# Guía Maestra de Despliegue, Empaquetado y Seguridad en VPS Linux — Sistema de Gestión Operativa (`LOSANDES_CONSOLIDADO`)

## 1. Portada Técnica

| Campo | Valor |
|---|---|
| **Sistema** | Sistema de Gestión Operativa — **Los Andes de América** |
| **Código de Repositorio** | `LOSANDES_CONSOLIDADO` (`https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO`) |
| **Documento** | Guía Maestra Autosuficiente de Empaquetado, Despliegue, Hardening y Operación en VPS Linux |
| **Identificador de Trazabilidad** | `HAL-084` *(sobre línea base `HAL-082` / `HAL-083`)* |
| **Rama de Documentación e Infraestructura** | `feature/despliegue-vps-empaquetado-seguridad-hal082` |
| **Versión Estable de Aplicación Base** | Tag anotado `canvas-v11-hal078.2` (commit `6dfe8232b55e7fc39a5dd6225abea50442f9099b`) |
| **Plataforma Objetivo de Producción** | VPS Linux `x86_64` (`amd64`) o `arm64` — Debian 12 (*Bookworm*) o Ubuntu 24.04 LTS (*Noble*) — Compilación directa en VPS (`Alternativa B`) |
| **Fecha de Vigencia** | `2026-12-15` |
| **Clasificación Operativa** | Documento Técnico Oficial de Ingeniería e Infraestructura (Sin secretos embebidos) |

> [!IMPORTANT]
> Esta guía ha sido diseñada como **documento maestro autosuficiente** para quien administra por primera vez un Servidor Privado Virtual (VPS) Linux manteniendo estándares de ingeniería DevSecOps senior. Antes de ejecutar cualquier comando en producción, valide cada supuesto con las guías especializadas complementarias de [docs/despliegue-vps/](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/CHECKLIST_PRE_DESPLIEGUE.md) y respete estrictamente las prohibiciones permanentes de [AGENTS.md](file:///d:/PY_LOSANDES_CONSOLIDADO/AGENTS.md).

---

## 2. Tabla de Identificación del Proyecto

| Atributo del Proyecto | Especificación Verificada en Repositorio |
|---|---|
| **Nombre del Proyecto** | Sistema de Gestión Operativa — Los Andes de América (`LOSANDES_CONSOLIDADO`) |
| **Arquitectura de Software** | Monolito modular limpio: `gestion-operativa-api` (NestJS 10 + Express 5 + Python `/opt/pyvenv`) y `gestion-operativa-web` (Next.js 15 App Router + React 19 + Canvas V11) |
| **Motor de Base de Datos** | PostgreSQL 17 (`postgres:17-bookworm` en producción) con Row-Level Security (RLS), roles segregados y auditoría JSONB |
| **Módulos Funcionales Cubiertos** | `M00` Finanzas, `M01` Gastos, `M02` Asistencia, `M03` Inventario/Depósito CAD V11 (`MotorCapasV11`), `M04` Acceso, `M05` Expedientes SUNAT (control interno), `M06` Archivo Documental (sin KPIs) + `VisorPdfModal` + Extractor PDF, `M07` Clave SOL y `M08` Simplificadas (pantallas informativas), Centro Multi-IA (`AES-256-GCM`) y Asistente Logístico (solo lectura) |
| **Rama Activa de Trabajo** | `feature/despliegue-vps-empaquetado-seguridad-hal082` |
| **Tag Estable de Código Fuente Empaquetado** | `canvas-v11-hal078.2` (`6dfe8232b55e7fc39a5dd6225abea50442f9099b`) |
| **Identificador de Trazabilidad** | `HAL-084` *(continuidad `HAL-082` / `HAL-083`)* |
| **Documentos Modulares Complementarios** | [ARQUITECTURA_PRODUCCION.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/ARQUITECTURA_PRODUCCION.md), [CHECKLIST_PRE_DESPLIEGUE.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/CHECKLIST_PRE_DESPLIEGUE.md), [SEGURIDAD_Y_HARDENING.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/SEGURIDAD_Y_HARDENING.md), [GUIA_RESPALDO_RESTAURACION.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/GUIA_RESPALDO_RESTAURACION.md), [GUIA_ACTUALIZACION_VERSIONES.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/GUIA_ACTUALIZACION_VERSIONES.md), [DIAGNOSTICO_INCIDENCIAS.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/DIAGNOSTICO_INCIDENCIAS.md) |

---

## 3. Control de Versión del Documento

| Versión | Fecha | Identificador | Autoría / Rol | Resumen de Cambios |
|---|---|---|---|---|
| `1.0.0` | `2026-12-02` | `HAL-082` | Ingeniería de Infraestructura y DevSecOps (`LOSANDES_CONSOLIDADO`) | Emisión inicial de la guía integral de despliegue en VPS Linux bajo `Alternativa C` (paquete offline precompilado): empaquetado local Windows y GitHub Actions, hardening SO/SSH/Fail2ban/UFW/`DOCKER-USER`, PostgreSQL 17 (Escenarios A/B y Migración 18 opcional), Nginx + Certbot HTTP-01 en 2 pasos, verificación, respaldo 3-2-1, actualización/rollback, incidencias (`INC-01`–`INC-21`), matriz `P01`–`P24` y anexos completos verificados. |
| `2.0.0` | `2026-12-14` | `HAL-083` | Ingeniería de Infraestructura y DevSecOps (`LOSANDES_CONSOLIDADO`) | Migración arquitectónica completa a **Alternativa B (`Docker Compose` compilando secuencialmente en el propio VPS)**: bloques `build:` con `SGO_SRC_ROOT` y `SGO_BUILD_MAX_OLD_SPACE_MB=2048` en `compose.production.yml` y `Dockerfile.{api,web}`; provisión directa `--git-repo`/`--ref` vía `git archive` (`/opt/losandes/repo`) o paquete fuente ligero `-source.tar.gz` (`0.65 MB`); actualización de `empaquetar.ps1`, `instalar.sh`, `actualizar.sh` y workflow CI/CD; Swap `4 GB`; incidencia `INC-22` y anexos `A`/`B`/`I`/`J` actualizados. |
| `2.1.0` | `2026-12-15` | `HAL-084` | Ingeniería de Infraestructura y DevSecOps (`LOSANDES_CONSOLIDADO`) | Retroalimentación empírica del **despliegue real validado en VPS Ubuntu 20.04 (`losandesc.sytes.net`)**: corrección de `DROP`/`CREATE DATABASE` en dos `-c` distintos (`INC-26`), manejo de `instalar.sh`/`verificar.sh` sin bit `+x` vía `bash` (`INC-23`), limpieza de repositorio APT Docker en Ubuntu (`INC-24`), arranque rápido con `docker start` + exportación con `docker cp` (`INC-25`), detención de `apache2` + `certbot --standalone` + ruta `snippets/seguridad-losandes.conf` (`INC-27`) y recuperación segura de contraseña Argon2id vía `psql <<'SQL'` (`INC-28`). |

---

## 4. Índice General

- [1. Portada Técnica](#1-portada-técnica)
- [2. Tabla de Identificación del Proyecto](#2-tabla-de-identificación-del-proyecto)
- [3. Control de Versión del Documento](#3-control-de-versión-del-documento)
- [4. Índice General](#4-índice-general)
- [5. Introducción](#5-introducción)
- [6. Objetivos](#6-objetivos)
- [7. Alcance y Restricciones](#7-alcance-y-restricciones)
- [8. Arquitectura de Producción y Estado de Partida](#8-arquitectura-de-producción-y-estado-de-partida)
- [9. Inventario de Equipos, Servicios, Puertos, Rutas y Usuarios](#9-inventario-de-equipos-servicios-puertos-rutas-y-usuarios)
- [10. Requisitos Previos (Windows, GitHub, No-IP y VPS)](#10-requisitos-previos-windows-github-no-ip-y-vps)
- [11. Procedimientos Numerados Cronológicos (Fases B a T)](#11-procedimientos-numerados-cronológicos-fases-b-a-t)
  - [Fase B — Inspección Inicial del VPS e Interfaz WAN Real](#fase-b--inspección-inicial-del-vps-e-interfaz-wan-real)
  - [Fase C — Empaquetado Fuente Opcional desde Windows (`empaquetar.ps1`)](#fase-c--empaquetado-fuente-opcional-desde-windows-empaquetarps1)
  - [Fase D — Validación y Empaquetado Fuente en GitHub Actions (`build-production-package.yml`, 10 Pasos)](#fase-d--validación-y-empaquetado-fuente-en-github-actions-build-production-packageyml-10-pasos)
  - [Fase E — Hardening del Sistema Operativo, Usuarios, SSH, Fail2ban, UFW y `DOCKER-USER`](#fase-e--hardening-del-sistema-operativo-usuarios-ssh-fail2ban-ufw-y-docker-user)
  - [Fase F — Estructura Oficial de Directorios (`/opt/losandes`, `/etc/losandes`, `/var/backups/losandes`)](#fase-f--estructura-oficial-de-directorios-optlosandes-etclosandes-varbackupslosandes)
  - [Fase G — Instalación de Docker Engine, Compose v2, Nginx, Certbot y Utilidades](#fase-g--instalación-de-docker-engine-compose-v2-nginx-certbot-y-utilidades)
  - [Fase H — Provisionamiento Limpio de Código, Transferencia Opcional y Compilación en VPS (`instalar.sh`)](#fase-h--provisionamiento-limpio-de-código-transferencia-opcional-y-compilación-en-vps-instalarsh)
  - [Fase I — Base de Datos PostgreSQL 17 (Escenario B en 16 Pasos, Escenario A, Migración 18 y Documentos)](#fase-i--base-de-datos-postgresql-17-escenario-b-en-16-pasos-escenario-a-migración-18-y-documentos)
  - [Fase J — Configuración de `/etc/losandes/production.env` y Secretos `/etc/losandes/secrets/*`](#fase-j--configuración-de-etclosandesproductionenv-y-secretos-etclosandessecrets)
  - [Fase K — Configuración DNS con No-IP (o Dominio Propio) y Consideraciones ACME](#fase-k--configuración-dns-con-no-ip-o-dominio-propio-y-consideraciones-acme)
  - [Fases L y M — Proxy Inverso Nginx y Certificados TLS Let's Encrypt (Secuencia Real de 2 Pasos)](#fases-l-y-m--proxy-inverso-nginx-y-certificados-tls-lets-encrypt-secuencia-real-de-2-pasos)
  - [Fases N y O — Verificación de Seguridad OWASP en Aplicación Web y Contenedores Docker](#fases-n-y-o--verificación-de-seguridad-owasp-en-aplicación-web-y-contenedores-docker)
  - [Fase P — Puesta en Marcha Controlada del Stack y Validación Funcional (12 Pasos)](#fase-p--puesta-en-marcha-controlada-del-stack-y-validación-funcional-12-pasos)
  - [Fase Q — Verificación Automatizada (`verificar.sh`) y Auditoría Externa `nmap`](#fase-q--verificación-automatizada-verificarsh-y-auditoría-externa-nmap)
  - [Fase R — Respaldo Automatizado 3-2-1, Cifrado GPG, Timer `systemd` y Ensayo de Restauración](#fase-r--respaldo-automatizado-3-2-1-cifrado-gpg-timer-systemd-y-ensayo-de-restauración)
  - [Fase S — Plan de Monitoreo y Mantenimiento Preventivo](#fase-s--plan-de-monitoreo-y-mantenimiento-preventivo)
  - [Fase T — Ciclo de Actualizaciones Futuras (14 Pasos) y Protocolos de Rollback](#fase-t--ciclo-de-actualizaciones-futuras-14-pasos-y-protocolos-de-rollback)
- [12. Verificaciones Posteriores Consolidadas](#12-verificaciones-posteriores-consolidadas)
- [13. Advertencias de Seguridad Críticas y Prohibiciones Permanentes](#13-advertencias-de-seguridad-críticas-y-prohibiciones-permanentes)
- [14. Diagnóstico de Incidencias (Fase U)](#14-diagnóstico-de-incidencias-fase-u)
- [15. Matriz Completa de Pruebas (P01 a P24)](#15-matriz-completa-de-pruebas-p01-a-p24)
- [16. Criterios de Cierre y Aceptación del Despliegue](#16-criterios-de-cierre-y-aceptación-del-despliegue)
- [17. Referencias y Documentación Oficial](#17-referencias-y-documentación-oficial)
- [18. Anexos con Configuraciones Completas Listas para Copiar](#18-anexos-con-configuraciones-completas-listas-para-copiar)

---

## 5. Introducción

Pasar una aplicación empresarial desde un entorno de desarrollo en Windows hacia un servidor Linux productivo expuesto en Internet exige mucho más que copiar archivos y ejecutar `docker compose up`. En el caso de **Los Andes de América (`LOSANDES_CONSOLIDADO`)**, el sistema custodia información altamente sensible: registros financieros y gastos (`M00`, `M01`), asistencia y control de accesos (`M02`, `M04`), el mapa operativo CAD V11 de almacenes (`M03`), expedientes SUNAT y archivos documentales PDF privados de hasta `25 MB` (`M05`, `M06`), bitácoras inmutables de auditoría (`seguridad.eventos_auditoria`) y credenciales cifradas con `AES-256-GCM` para proveedores externos de Inteligencia Artificial (`operacion.configuraciones_ia_organizacion`).

Esta guía explica cada paso desde cero, suponiendo que el lector puede estar administrando su primer VPS Linux, pero aplicando controles reales de seguridad por capas (*Defense in Depth*), compilación reproducible fuera del servidor de producción, segregación de roles en PostgreSQL 17, aislamiento de red frente al bypass histórico de `iptables` por Docker, terminación TLS automatizada y procedimientos verificables de respaldo y reversión.

---

## 6. Objetivos

### 6.1 Objetivo General
Establecer un procedimiento técnico determinístico, seguro, auditable y repetible para empaquetar, transferir, desplegar, asegurar, respaldar y actualizar **LOSANDES_CONSOLIDADO** (`canvas-v11-hal078.2`) sobre un VPS Linux (`Debian 12` o `Ubuntu 24.04 LTS`), garantizando la integridad de la base de datos empresarial `gestion_operativa` y de los documentos privados existentes.

### 6.2 Objetivos Específicos
1. **Compilar imágenes Linux directamente en el VPS con aislamiento de fuente limpio (Alternativa B):** Desplegar mediante `git archive` desde `/opt/losandes/repo` (o desde un paquete fuente verificado `-source.tar.gz` sin `node_modules` ni binarios pesados generado por `empaquetar.ps1` o GitHub Actions), ejecutando `docker compose build` de manera secuencial (`api` y luego `web`) con tope de heap `NODE_MAX_OLD_SPACE_SIZE=2048` y respaldo de `4 GB` Swap.
2. **Garantizar coherencia de compilación y tiempo de ejecución Linux:** Asegurar `NEXT_PUBLIC_API_URL=/api/v1` en tiempo de compilación Next.js, entorno `/opt/pyvenv` (`pymupdf` + `pypdf`) para `sgoapi` (`uid=10001`), arranque directo con `/usr/bin/tini` sin `kill-port`, y lectura segura de `/run/secrets/llave_maestra_ia`.
3. **Endurecer el servidor y sus fronteras de red:** Implementar llaves SSH `Ed25519`, `Fail2ban`, `UFW` y la cadena `DOCKER-USER` para impedir exposición accidental de los puertos internos `3000`, `4000`, `5432` y `5433`.
4. **Trasladar o inicializar PostgreSQL 17 sin pérdida de integridad:** Documentar paso a paso tanto el traslado recomendado de la base empresarial existente (`Escenario B`) como la inicialización desde cero (`Escenario A`, incluyendo el orden real de `configurar-conexiones.sql`, herencia PG 17 y la verificación de huella `SHA-256` de la Etapa `15` según `INC-21`).
5. **Estandarizar la operación continua:** Proveer verificaciones post-despliegue, respaldos 3-2-1 automatizados con ensayo de restauración, respuesta ante `22` incidencias reales y protocolo de actualización con rollback controlado.

---

## 7. Alcance y Restricciones

### 7.1 Alcance Cubierto
- Empaquetado reproducible de `gestion-operativa-api`, `gestion-operativa-web` y artefactos SQL/configuración de `Base_Datos_Gestion_Operativa_v06` y `deploy/`.
- Provisión y hardening de un único VPS Linux (`amd64` o `arm64`, recomendado `amd64`) con Docker Engine + Docker Compose v2, Nginx, Certbot (`Let's Encrypt`), UFW, Fail2ban y `systemd`.
- Migración de `gestion_operativa` y sus archivos privados (`59.37 MB` en `7` subcarpetas) o inicialización desde cero, más habilitación opcional y expresamente autorizada de la **Migración 18 (`10 × 10 cm`)**.
- Operación post-despliegue: verificación, respaldos diarios, ensayos de restauración, monitoreo, incidencias y actualizaciones futuras.

### 7.2 Restricciones y Honestidad Técnica sobre Evidencias
1. **Separación estricta entre laboratorio local y VPS remoto:**
   - **Validado empíricamente en laboratorio Docker Linux aislado local (`sgo-vps-lab`):** Se probaron de forma real las compilaciones Linux multi-etapa de `api` y `web`, la ausencia de `CRLF` y `BOM` en los `17` archivos Linux de `deploy/` y `.github/workflows/`, `bash -n` (`Exit 0`) en los `5` scripts `.sh`, `docker compose config -q` (`Exit 0`), la sintaxis Nginx (`nginx -t` en `nginx:stable-bookworm` `nginx/1.28.0`), el arranque saludable de `base-datos`, `api` y `web`, las pruebas HTTP de autenticación, almacenes y asistente logístico, la ausencia de `127.0.0.1:4000` en `/app/.next/static`, el entorno Python `pymupdf` + `pypdf`, el secreto `/run/secrets/llave_maestra_ia`, el almacenamiento en `/var/lib/losandes/archivos/borradores-pdf` y los flujos de inicialización de BD (`INC-21`).
   - **Pendiente / No ejecutado en el VPS remoto del responsable:** Todo lo que depende de la infraestructura física/red del VPS contratado por el responsable (reglas reales de `UFW` y `DOCKER-USER` sobre la interfaz WAN real, `sshd` real en el servidor, resolución pública real de No-IP, emisión real de certificado TLS vía Let's Encrypt/Certbot, unidades `systemd` activas en el host, escaneo externo real con `nmap` y ejecución de `verificar.sh --url https://<dominio>` contra Internet) permanece **pendiente de ejecución por el responsable** y se identifica explícitamente como tal en esta guía.
2. **Sin garantías absolutas irreales:** Ninguna guía ni herramienta hace un servidor «100 % invulnerable». La seguridad descansa en defensa en profundidad, mantenimiento continuo de parches (`unattended-upgrades`), custodia de llaves y monitoreo activo.
3. **Prohibición de comandos destructivos:** En producción jamás se ejecuta `docker compose down -v`, `docker volume rm`, `docker system prune --volumes` ni `TRUNCATE`.
4. **Prohibición de secretos en repositorio o documentación:** Ningún archivo versionado contiene contraseñas reales, hashes reales de producción, llaves `llave-maestra-ia.txt` ni IPs privadas reales del cliente. Todos los valores sensibles usan marcadores `<REEMPLAZAR_...>`.
5. **Restricciones funcionales permanentes (`AGENTS.md` §2):**
   - `M06` (`/archivo-documental`) **no contiene KPIs** ni tarjetas estadísticas superiores.
   - `M07` (Clave SOL) y `M08` (Simplificadas) son pantallas informativas de «Pendiente de implementación».
   - El Asistente Logístico opera estrictamente en solo lectura.
   - El Centro Multi-IA es exclusivo del rol `Administracion` / permiso `transversal: configurar` (`Gerencia` y otros roles reciben `HTTP 403`).

---

## 8. Arquitectura de Producción y Estado de Partida

### 8.1 Comparativa de Alternativas Arquitectónicas (A, B, C y D)

Para decidir cómo desplegar `LOSANDES_CONSOLIDADO` en el VPS, se evaluaron cuatro alternativas reales de arquitectura:

| Alternativa | Descripción | Ventajas Principales | Desventajas / Riesgos en Producción | Veredicto |
|---|---|---|---|---|
| **Alternativa A — Nativa con `systemd` sin contenedores** | Instalar PostgreSQL 17, Node.js 22, Python 3, `pymupdf` y Nginx directamente en el SO del VPS y ejecutar API/Web con `systemd`. | Sin capa Docker; acceso directo a procesos del host. | Alto acoplamiento al SO anfitrión; riesgo de rotura de módulos nativos (`argon2`, `pymupdf`) al actualizar paquetes APT; aislamiento débil de capacidades (`cap_drop`, red privada BD); rollbacks lentos. | **Descartada** |
| **Alternativa B — Docker Compose compilando en el propio VPS** | Provisionar código limpio en `/opt/losandes/releases/<version>` (vía `git archive` desde `/opt/losandes/repo` o paquete `-source.tar.gz` sin `node_modules`) y ejecutar `DOCKER_BUILDKIT=1 docker compose build` secuencialmente (`api` -> `web`) dentro del VPS detrás de Nginx/Certbot en host. | **Cero dependencia de Docker Desktop en Windows**; actualizaciones rápidas en un solo comando (`actualizar.sh --ref <tag>`); paquetes ligeros (`~0.65 MB`); aislamiento idéntico en tiempo de ejecución (`red_interna_bd`, `cap_drop: ALL`, `uid=10001/10002`, loopback `127.0.0.1`); caché de capas BuildKit nativa en Linux (`amd64`/`arm64`). | Exige `>= 4 GB` RAM + `>= 4 GB` Swap (o `8 GB` RAM) y compilación secuencial con `NODE_MAX_OLD_SPACE_SIZE=2048` para evitar picos OOM en `next build` (`INC-22`), además de limpieza periódica `docker builder prune`. | **ELEGIDA (Oficial `HAL-083`)** |
| **Alternativa C — Precompilado fuera del VPS + Docker Compose + Nginx/Certbot en Host** | Compilar y empaquetar las imágenes Linux (`amd64`/`arm64`) en PC Windows (`empaquetar.ps1 -IncluirImagenesDocker`) o un host externo, transferir archivos pesados (`.tar.gz` > `250 MB`) y ejecutar `docker load`. | Cero carga de CPU/RAM de compilación dentro del VPS. | Mayor tiempo de transferencia SFTP de imágenes pesadas; dependencia de Docker Desktop / emulación QEMU en Windows para arquitectura Linux destino. | **Respaldo Opcional (`-IncluirImagenesDocker`)** |
| **Alternativa D — Stack 100 % en Contenedores (incluyendo Nginx/Certbot) o Kubernetes/PaaS** | Contenedorizar también Nginx/Certbot o introducir un orquestador complejo (`k3s`/Kubernetes) o PaaS gestionado externo. | Infraestructura declarativa homogénea si se opera un clúster multi-nodo. | Complejidad innecesaria para un solo VPS operativo; mayor sobrecarga de RAM (control plane Kubernetes); gestión de sockets Certbot/ACME y logs host más engorrosa sin aportar beneficios reales frente a `compose.production.yml` + Nginx nativo; mayor costo mensual en PaaS para volúmenes persistentes privados y PostgreSQL 17 con extensiones `btree_gist`/`intarray`. | **Descartada** |

> [!NOTE]
> Además de elegir la **Alternativa B**, el archivo [next.config.mjs](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/next.config.mjs) de `canvas-v11-hal078.2` **no** tiene activado `output: 'standalone'`. Para preservar intacto el tag certificado sin modificar código fuente ni requerir recertificación Playwright, `deploy/Dockerfile.web` utiliza una **imagen Node 22 limpia multietapa** compilada directamente en el VPS (`prod-deps` + `.next` con `NEXT_PUBLIC_API_URL=/api/v1` y `NODE_MAX_OLD_SPACE_SIZE=2048`, sin `devDependencies` ni `kill-port`), arrancando mediante `/usr/bin/tini` y `node node_modules/next/dist/bin/next start -p 3000 -H 0.0.0.0`.

### 8.2 Diagrama de Arquitectura Completa (Fuente Limpio, Build en VPS y Producción)

```mermaid
flowchart TB
    subgraph DEV["Origen Verificado del Código y Empaquetado Fuente Opcional"]
        PC["PC Windows\n(Git + WinSCP / scp +\nOpcional empaquetar.ps1 -source)"]
        GH["GitHub\n(LOSANDES_CONSOLIDADO\nTag canvas-v11-hal078.2)"]
        GHA["GitHub Actions\n(build-production-package.yml\ntsc + build + Trivy + SBOM -> -source.tar.gz)"]
        PKG["Código Fuente Limpio\n(git archive o -source.tar.gz ~0.65 MB\nsin .git, sin .env, sin secretos)"]
    end

    subgraph EXT["Internet y Servicios Externos"]
        USR["Usuarios Autorizados\n(Navegador Web / Canvas V11)"]
        NOIP["No-IP DDNS o Dominio Propio\n(Resolucion DNS A)"]
        LE["Let's Encrypt ACME\n(Emision y Renovacion TLS)"]
        IA["Proveedores IA Externos\n(HTTPS Saliente Anti-SSRF)"]
    end

    subgraph VPS["VPS Linux Produccion (Debian 12 / Ubuntu 24.04 + UFW + DOCKER-USER + Swap >= 4 GB)"]
        REPO["/opt/losandes/repo + releases/\ninstalar.sh / actualizar.sh\nDocker BuildKit Secuencial (api -> web)"]
        SYS["systemd Host\n(losandes-stack.service,\nlosandes-backup.timer)"]
        NGX["Nginx + Certbot (Host)\n0.0.0.0:80 -> 301 HTTPS :443\nCabeceras OWASP + 55m"]

        subgraph NET_APP["Red Docker red_aplicacion (Solo Loopback Host)"]
            WEB["Contenedor web\ngestion-operativa-web\n127.0.0.1:3000 (uid 10002)"]
            API["Contenedor api\ngestion-operativa-api\n127.0.0.1:4000 (uid 10001 + /opt/pyvenv)"]
        end

        subgraph NET_DB["Red Docker red_interna_bd (internal: true)"]
            PG["Contenedor base-datos\nPostgreSQL 17 (postgres:17-bookworm)\n5432 interno - Sin puerto en host"]
        end

        subgraph HOST_DATA["Almacenamiento, Secretos y Copias en Host"]
            SEC["/etc/losandes/\nproduction.env + secrets/\n(contrasena-bd.txt, llave-maestra-ia.txt)"]
            DOC["/opt/losandes/shared/documentos\n(7 subcarpetas - 59.37 MB base)"]
            PGDATA["/opt/losandes/shared/postgresql\n(BD gestion_operativa - 198 MB base)"]
            BKP["/var/backups/losandes/\n(postgresql, documentos, manifiestos)"]
        end
    end

    PC -->|"git push tag"| GH
    GH -->|"workflow_dispatch"| GHA
    GH -->|"git fetch / archive (--ref)"| PKG
    GHA -->|"Artefacto -source.tar.gz"| PKG
    PC -->|"Opcional -source.tar.gz (WinSCP/scp)"| PKG
    PKG -->|"instalar.sh / actualizar.sh"| REPO
    REPO -->|"Construye imagenes locales y rota current"| NET_APP

    USR <-->|"Consulta DNS"| NOIP
    USR <-->|"HTTPS :443"| NGX
    LE <-->|"Desafio HTTP-01 (:80)"| NGX

    NGX -->|"Ruta / -> 127.0.0.1:3000"| WEB
    NGX -->|"Ruta ^~ /api/v1/ -> 127.0.0.1:4000"| API

    API <-->|"TCP :5432 (red_interna_bd)"| PG
    API <-->|"Lectura/Escritura uid=10001"| DOC
    API <-->|"HTTPS saliente validado"| IA
    API -.->|"Lee env y /run/secrets/llave_maestra_ia"| SEC
    PG <-->|"Volumen persistente"| PGDATA
    PG -.->|"Lee /run/secrets/contrasena_bd"| SEC
    SYS -->|"Gestiona ciclo y backups"| NET_APP
    SYS -->|"Ejecuta respaldo.sh 02:30"| BKP
```

### 8.3 Alternativa Opcional de Seguridad Reforzada: Acceso Privado por VPN (WireGuard / Tailscale)

Si la organización decide limitar el acceso administrativo o incluso toda la operación web únicamente a equipos autorizados de la empresa, puede añadirse una capa VPN sobre la arquitectura base:

1. **Escenario Híbrido (Recomendado para operación con personal distribuido):**
   - La aplicación web permanece publicada en `https://<dominio>:443` mediante Nginx + Let's Encrypt.
   - El puerto SSH (`22/tcp`) se cierra hacia Internet pública en `UFW` y se autoriza únicamente sobre la interfaz VPN (`wg0` o `tailscale0`: `sudo ufw allow in on tailscale0 to any port 22 proto tcp`).
   - Esto reduce prácticamente a cero la exposición de SSH frente a escáneres automáticos de Internet.
2. **Escenario Privado Total (Solo red corporativa sobre VPN):**
   - Se bloquean `80/tcp` y `443/tcp` hacia Internet en `UFW` (salvo cuando se utilice validación DNS-01 para certificados TLS) y se permite tráfico HTTP/HTTPS únicamente sobre la subred virtual de WireGuard o Tailscale.
   - El formulario `/iniciar-sesion` deja de ser accesible desde Internet pública manteniendo TLS, cookies `Secure` y políticas RBAC/RLS intactas.

### 8.4 Evidencias Verificadas en Repositorio y Laboratorio Local vs. Pendientes en VPS

#### A. Métricas Reales Medidas en el Repositorio y Base de Datos (`gestion_operativa`)
- **Base de datos `gestion_operativa`:** `198 MB` (`207,165,107` bytes); respaldo SQL plano validado (`respaldo_pre_hal078_20261127.sql`) = `211,250,813` bytes, restaurado localmente en **`13.28 s`** (`HAL-078.1`).
- **Asignaciones de inventario (`operacion.asignaciones_cuadrantes_inventario`):** **`465`** filas totales (`136` activas, `296` retiradas/liberadas y `33` en cuarentena/reubicadas).
- **Documentos privados (`datos/archivos`):** **`59.37 MB`** distribuidos en las **`7`** carpetas privadas (`6` contenedores de `AlmacenamientoLocalService`: `comprobantes-financieros`, `documentos-deposito`, `evidencias-asistencia`, `evidencias-acceso`, `documentos-aduaneros`, `archivo-documental`, más `borradores-pdf`).
- **Artefactos compilados:** `gestion-operativa-api/dist` = **`2.49 MB`**; `gestion-operativa-web/.next` = **`223.59 MB`** (`21` rutas App Router).
- **Toolchain Linux en Docker/CI:** `Node.js 22` (`node:22-bookworm-slim`, `linux/amd64`) y **`pnpm 9.15.9`** (`pnpm-lock.yaml` con `lockfileVersion: '9.0'`).

#### B. Validaciones Empíricas Ejecutadas en Laboratorio Linux Aislado (`sgo-vps-lab`)
- **Validación de sintaxis y finales de línea:** `0` bytes `CRLF` y `0` BOM en los `17` archivos Linux de `deploy/` y `.github/workflows/`; `bash -n` devolvió `Exit 0` en los `5` scripts `.sh` (`instalar.sh`, `verificar.sh`, `respaldo.sh`, `restaurar.sh`, `actualizar.sh`).
- **Validación Docker Compose:** `docker compose -f deploy/compose.production.yml --env-file deploy/.env.example config -q` (con `SGO_ENV_FILE=.env.example`) finalizó con `Exit 0`. Nota importante: la directiva `env_file:` de Docker Compose resuelve rutas relativas respecto al directorio donde reside el archivo Compose (`deploy/`), mientras que en el VPS de producción se usa la ruta absoluta `/etc/losandes/production.env`.
- **Compilación multi-etapa Docker Linux:** Construidas las imágenes `losandes/gestion-operativa-api:canvas-v11-hal078.2` y `losandes/gestion-operativa-web:canvas-v11-hal078.2` (con `NEXT_PUBLIC_API_URL=/api/v1` en build-time).
- **Arranque completo y pruebas de integración en `sgo-vps-lab`:**
  - Los tres servicios (`base-datos`, `api`, `web`) alcanzaron estado `healthy`.
  - `GET /api/v1/autenticacion/estado-inicial` -> `HTTP 200`.
  - `POST /api/v1/autenticacion/iniciar-sesion` -> `HTTP 200`, emitiendo `Set-Cookie: sesion_token=...; HttpOnly; Secure; SameSite=Lax` y cabecera CORS coincidente con `WEB_ORIGEN`.
  - `GET /api/v1/autenticacion/sesion` -> `HTTP 200`.
  - `GET /api/v1/almacenes` -> `HTTP 200`.
  - `GET /api/v1/asistente-logistico/estado` -> `HTTP 200` (`deterministico_local`).
  - `0` errores de `ProcesadorOutboxService` en logs de `api`.
  - Frontend Web: `HTTP 200` en `/iniciar-sesion` y `/inventario-deposito`, con **`0` ocurrencias** de `127.0.0.1:4000` dentro de `/app/.next/static`.
  - Runtime API: ejecutando bajo `uid=10001(sgoapi)` con `pymupdf 2.2` + `pypdf 7.2.0` operativos, lectura verificada de `/run/secrets/llave_maestra_ia` y escritura verificada en `/var/lib/losandes/archivos/borradores-pdf`.
- **Validación de sintaxis Nginx:** `nginx -t` ejecutado sobre `nginx:stable-bookworm` (`nginx/1.28.0`) devolvió `syntax is ok` y `test is successful`. Aclaración de versiones: la directiva `listen 443 ssl http2;` presente en `deploy/nginx/losandes.conf` funciona sin advertencias en **Nginx `1.22`** (Debian 12) y **Nginx `1.24`** (Ubuntu 24.04 LTS), y emite únicamente una advertencia informativa de deprecación (sin fallar) en Nginx `1.25.1+`.
- **Hallazgos críticos reales de BD (`INC-21` y `CHK-027`):**
  1. **Escenario B (traslado de `gestion_operativa`) es la vía recomendada:** debe incluir `pg_dumpall --roles-only` filtrado (o roles con `INHERIT`) además de `pg_dump -Fc`, porque `gestion_operativa` ya contiene todas las etapas `01`–`15`, políticas RLS y permisos auth (`auth_membresias_sel`, `auth_roles_sel`, `auth_org_sel`, etc.). En Escenario B **no** se ejecuta `aplicar-migraciones.py` para `01`–`15`.
  2. **Escenario A (BD nueva desde cero):** exige ejecutar Etapa `01` (`--hasta 1`), luego `configurar-conexiones.sql`, luego `02`–`14` (`--hasta 14`), verificar la huella real `e79de57e734bbbf87a15758f3c8dcd9ffd042d6f9ef7ac85cabf63a8daf42e98` de la Etapa `15` (discrepancia preexistente `HAL-062` frente a `7d8b3633...` en `manifiesto.json`) y aplicarla vía `psql` en transacción única, habilitar herencia PG 17 (`ALTER ROLE ... INHERIT` + `GRANT ... WITH INHERIT TRUE`) porque `DatabaseProvider.ejecutarOperativo()` no invoca `SET ROLE`, y otorgar `SELECT` + políticas RLS de lectura para `ejecucion_autenticacion` sobre `membresias`, `roles`, `roles_membresias`, `permisos_roles` y `operacion.organizaciones`. Además, `propuestas_migracion/16` y `17` **no** se ejecutan.
- **Hallazgo real de `localStorage` vs CSP:** `ClienteApi` ([cliente-api.ts](file:///d:/PY_LOSANDES_CONSOLIDADO/gestion-operativa-web/src/compartido/cliente-api.ts)) combina cookie `HttpOnly` con `localStorage` (`sesion_token` y `organizacion_activa_id`), por lo que la CSP estricta de `seguridad-losandes.conf` (incluyendo `frame-src 'self' blob:` y `object-src 'self' blob:` requeridos por `VisorPdfModal`) es un control de seguridad crítico obligatorio.

#### C. Validaciones Pendientes en el VPS Remoto del Responsable
Las siguientes pruebas **no han sido ejecutadas todavía** porque dependen del servidor real que aprovisione el responsable:
- Hardening real del VPS (`opsadmin`, `sshd`, `Fail2ban`, `UFW` y `DOCKER-USER` sobre la interfaz WAN real del proveedor).
- Configuración real de dominio/No-IP y resolución DNS pública hacia la IP del VPS.
- Emisión real de certificado TLS Let's Encrypt con Certbot HTTP-01 y ensayo `certbot renew --dry-run`.
- Habilitación real de `losandes-stack.service` y `losandes-backup.timer` en `systemd` del host.
- Ejecución de `verificar.sh --url https://<dominio>`, escaneo externo `nmap` desde fuera del VPS y pruebas `P01`–`P24` contra la URL HTTPS definitiva.

---

## 9. Inventario de Equipos, Servicios, Puertos, Rutas y Usuarios

### 9.1 Inventario de Equipos y Entornos

| Nodo / Entorno | Sistema Operativo | Función Principal | Estado |
|---|---|---|---|
| **Estación Windows del Responsable** | Windows 10 / 11 + PowerShell + Git + Docker Desktop + WinSCP / OpenSSH | Empaquetado local (`empaquetar.ps1`), gestión Git, origen de `gestion_operativa` (`:5433`) y transferencia SFTP/SCP | Disponible (Origen de datos y build) |
| **Runner GitHub Actions** | `ubuntu-24.04` (efímero gestionado por GitHub) | Compilación limpia, Trivy secrets/image scan, SBOM SPDX y paquete `.tar.gz` offline | Configurado en `.github/workflows/build-production-package.yml` |
| **VPS Linux de Producción** | Debian 12 (*Bookworm*) o Ubuntu 24.04 LTS (*Noble*) `x86_64` | Hospedaje de Docker Compose (`base-datos`, `api`, `web`), Nginx, Certbot, UFW, Fail2ban y respaldos | Pendiente de provisión y ejecución por responsable |
| **Equipo Externo de Auditoría** | PC Windows / Linux externa fuera de la red del VPS | Escaneo de puertos `nmap` y pruebas de aceptación navegador HTTPS (`P01`–`P24`) | Pendiente post-despliegue |

### 9.2 Inventario de Servicios y Versiones Verificadas

| Servicio | Imagen / Paquete | Versión Verificada | Puerto / Interfaz | Usuario de Ejecución |
|---|---|---|---|---|
| **Nginx (Host)** | Paquete APT `nginx` | `1.22` (Debian 12) / `1.24` (Ubuntu 24.04) | `0.0.0.0:80` y `0.0.0.0:443` | `root` (master) / `www-data` (workers) |
| **Certbot (Host)** | Paquete APT `certbot` + `python3-certbot-nginx` | Según repo oficial SO | Challenge HTTP-01 en `:80` | `root` (timer `certbot.timer`) |
| **Frontend Web (`web`)** | `losandes/gestion-operativa-web:canvas-v11-hal078.2` | `Next.js 15.1.0`, `React 19.0.0`, `Node 22` | `127.0.0.1:3000` (solo loopback) | `sgoweb` (`uid=10002`, `gid=10002`) |
| **Backend API (`api`)** | `losandes/gestion-operativa-api:canvas-v11-hal078.2` | `NestJS 10.4.15`, `Express 5.3.0`, `Node 22`, `PyMuPDF` + `pypdf` | `127.0.0.1:4000` (solo loopback) | `sgoapi` (`uid=10001`, `gid=10001`) |
| **Base de Datos (`base-datos`)** | `postgres:17-bookworm` | PostgreSQL `17` | `5432` solo en `red_interna_bd` (`internal: true`) | `postgres` / roles de BD segregados |
| **SSH (`sshd`)** | `openssh-server` | Según SO LTS | `0.0.0.0:22` (o interfaz VPN) | `root` (solo daemon; login `root` bloqueado) |
| **Fail2ban** | `fail2ban` | Según SO LTS | Escucha logs `systemd`/Nginx | `root` |

### 9.3 Mapa Completo de Rutas Oficiales en el VPS

| Ruta en el VPS | Propietario y Permisos | Propósito Exacto |
|---|---|---|
| `/opt/losandes` | `root:root` (`0755`) | Raíz de la aplicación y despliegues versionados |
| `/opt/losandes/repo` | `root:root` (`0750`) | Clon Git limpio del repositorio empleado por `instalar.sh` / `actualizar.sh` para exportar releases vía `git archive --ref` |
| `/opt/losandes/releases/<version>` | `root:root` (`0755`) | Directorio inmutable de cada release compilado en el VPS (`compose.production.yml`, `deploy/Dockerfile.*`, `gestion-operativa-api/`, `gestion-operativa-web/`, `manifest.json`, `SHA256SUMS`, `migraciones/`, `configuracion/`, `scripts/`) |
| `/opt/losandes/current` | Enlace simbólico | Apunta al release activo en `/opt/losandes/releases/<version>` |
| `/opt/losandes/shared/postgresql` | `0700` cuando vacío; propiedad del UID interno de `postgres:17-bookworm` | Persistencia del clúster PostgreSQL 17 (`gestion_operativa`) |
| `/opt/losandes/shared/documentos` | `10001:10001` (`0750` dirs, `0640` archivos) | Raíz de almacenamiento privado montada en `/var/lib/losandes/archivos` dentro de `api` (`7` subcarpetas: `archivo-documental`, `borradores-pdf`, `documentos-deposito`, `comprobantes-financieros`, `evidencias-asistencia`, `evidencias-acceso`, `documentos-aduaneros`) |
| `/opt/losandes/shared/logs` | `root:root` (`0750`) | Bitácoras operativas del stack y scripts |
| `/opt/losandes/scripts` | `root:root` (`0755` dir, `0750` `.sh`) | Copias operativas de `instalar.sh`, `verificar.sh`, `respaldo.sh`, `restaurar.sh`, `actualizar.sh` |
| `/opt/losandes/configuracion` | `root:root` (`0755`) | Plantillas copiadas de Nginx y unidades `systemd` del release activo |
| `/etc/losandes` | `root:root` (`0750`) | Configuración sensible del entorno productivo |
| `/etc/losandes/production.env` | `root:root` (`0600`) | Variables de entorno de producción (`WEB_ORIGEN`, `BD_*`, `SGO_IMAGE_TAG`, etc.) |
| `/etc/losandes/secrets/contrasena-bd.txt` | `root:root` (`0600`) | Secreto montado por Compose en `/run/secrets/contrasena_bd` para `administrador_bd` |
| `/etc/losandes/secrets/llave-maestra-ia.txt` | `root:10001` (`0640`) | Llave maestra `AES-256-GCM` montada por Compose en `/run/secrets/llave_maestra_ia` legible por `sgoapi` (`uid=10001`) |
| `/var/backups/losandes` | `root:root` (`0700`) | Raíz protegida de copias locales (`postgresql/`, `documentos/`, `manifiestos/`) |
| `/etc/nginx/sites-available/losandes.conf` | `root:root` (`0644`) | VirtualHost Nginx productivo (enlazado desde `/etc/nginx/sites-enabled/losandes.conf`) |
| `/etc/nginx/snippets/seguridad-losandes.conf` | `root:root` (`0644`) | Cabeceras OWASP, CSP `blob:` y HSTS |
| `/etc/systemd/system/losandes-*.{service,timer}` | `root:root` (`0644`) | Unidades `systemd` del stack y respaldo automático diario |

### 9.4 Mapa de Usuarios Linux y Roles de PostgreSQL 17

| Capa | Usuario / Rol | Privilegios y Restricciones |
|---|---|---|
| **Sistema Operativo VPS** | `opsadmin` | Usuario administrativo humano con `sudo` auditado y acceso SSH `Ed25519`. **No** añadirlo al grupo `docker` salvo excepción justificada (ver Fase E). |
| **Contenedor `api`** | `sgoapi` (`uid=10001`, `gid=10001`) | Usuario sin shell (`/usr/sbin/nologin`), `cap_drop: ALL`, lee `/run/secrets/llave_maestra_ia` y escribe `/var/lib/losandes/archivos`. |
| **Contenedor `web`** | `sgoweb` (`uid=10002`, `gid=10002`) | Usuario sin shell (`/usr/sbin/nologin`), `cap_drop: ALL`, solo lectura de `.next` y ejecución de `next start`. |
| **PostgreSQL 17 (Admin)** | `administrador_bd` | Superusuario lógico del clúster para mantenimiento, migraciones, `pg_dump` y `pg_restore`. Nunca usado por la API en tiempo de ejecución. |
| **PostgreSQL 17 (Pool Auth)** | `conexion_autenticacion` -> `ejecucion_autenticacion` | Rol `LOGIN` de conexión para login/sesiones. `DatabaseProvider.ejecutarAutenticacion()` invoca `SET ROLE ejecucion_autenticacion`. Sin `SUPERUSER` ni `BYPASSRLS`. |
| **PostgreSQL 17 (Pool Operativo)** | `conexion_operativa` -> `ejecucion_operativa` | Rol `LOGIN` de conexión para consultas operativas con RLS (`seguridad.tiene_permiso(...)`). Sin `SUPERUSER` ni `BYPASSRLS`. En Escenario A requiere `INHERIT` en PG 17 porque `ejecutarOperativo()` no invoca `SET ROLE`. |

---

## 10. Requisitos Previos (Windows, GitHub, No-IP y VPS)

Antes de iniciar la **Fase B**, confirme los requisitos siguientes (marcados también en [CHECKLIST_PRE_DESPLIEGUE.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/CHECKLIST_PRE_DESPLIEGUE.md)):

### 10.1 En el Equipo Windows del Responsable
- Windows 10/11 actualizado con **PowerShell 5.1 o PowerShell 7+**.
- **Git for Windows** instalado y repositorio clonado en `d:\PY_LOSANDES_CONSOLIDADO` con acceso al tag anotado `canvas-v11-hal078.2`.
- *(No requerido para Alternativa B estándar)* **Docker Desktop**: en **Alternativa B** la compilación ocurre directamente en el VPS Linux; solo necesitará Docker Desktop en Windows si elige explícitamente el modo legado opcional `-IncluirImagenesDocker` de `empaquetar.ps1`.
- Cliente SSH/SFTP instalado: **OpenSSH Client** integrado en Windows (`ssh`, `ssh-keygen`, `scp`) y **WinSCP** (modo gráfico SFTP recomendado para principiantes).
- Base de datos origen `gestion_operativa` accesible localmente en `127.0.0.1:5433` (si se realiza el **Escenario B**) y carpeta local de documentos privados + `Base_Datos_Gestion_Operativa_v06/secretos/llave-maestra-ia.txt`.

### 10.2 En GitHub
- Acceso al repositorio `https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO` con permisos para ejecutar `workflow_dispatch` en la pestaña **Actions** y descargar artefactos de build.
- Confirmar que los cambios de `deploy/` y `.github/workflows/build-production-package.yml` estén confirmados en la rama/tag correspondiente cuando se utilice el flujo remoto.

### 10.3 En No-IP o Proveedor DNS
- Cuenta activa en [No-IP](https://www.noip.com/) (ej. subdominio `losandes-operaciones.ddns.net`) o, **preferentemente para producción definitiva**, un dominio propio de la empresa (`erp.<empresa>.com`) que evite la cuota compartida semanal de Let's Encrypt sobre `ddns.net`.
- Conocer si el VPS contratado posee **IPv4 pública estática** (caso estándar en VPS comerciales, donde basta registrar esa IP en el panel DNS sin instalar el agente DUC en el servidor).

### 10.4 En el Proveedor del VPS Linux
- **Sistema Operativo:** **Debian 12 (*Bookworm*)** o **Ubuntu 24.04 LTS (*Noble*)**, arquitectura `x86_64` (`amd64`).
- **Hardware mínimo / recomendado:**
  - *Perfil mínimo operativo (compilación secuencial `BuildKit`):* `2 vCPU`, `4 GB` RAM + **`4 GB` Swap obligatorios**, `40 GB` SSD/NVMe.
  - *Perfil recomendado producción:* `4 vCPU`, `8 GB` RAM (+ `4 GB` Swap), `80–100 GB` NVMe.
- **Red:** `1` IPv4 pública directa (sin CGNAT), puertos entrantes abiertos en el panel de firewall externo del proveedor (si existe firewall cloud adicional al del SO) únicamente para `22/tcp`, `80/tcp` y `443/tcp`.
- **Consola de Rescate:** Acceso comprobado al panel web del proveedor VPS con **Consola VNC / Serial de emergencia** y **2FA activado** en la cuenta del proveedor.

---

## 11. Procedimientos Numerados Cronológicos (Fases B a T)

> [!NOTE]
> Cada procedimiento técnico de esta sección sigue estrictamente una estructura estándar de **9 bloques** (`Objetivo`, `Dónde ejecutar`, `Requisitos previos`, `Procedimiento`, `Explicación`, `Resultado esperado`, `Comprobación`, `Si falla`, `Criterio para continuar`). Cuando se cree o modifique cualquier archivo, se detallan ruta absoluta, comando de apertura/creación, contenido íntegro, variables a reemplazar, método de guardado, permisos, validación y recarga de servicio.

---

### Fase B — Inspección Inicial del VPS e Interfaz WAN Real

#### Procedimiento B.1 — Levantamiento de Línea Base de Hardware, SO e Interfaz de Red Pública

**Objetivo:** Verificar que el VPS aprovisionado cumple los requisitos de sistema operativo, CPU, RAM, disco, arquitectura y detectar el nombre exacto de su interfaz de red pública (WAN) antes de instalar software o configurar reglas de firewall.

**Dónde ejecutar:** En el **VPS Linux remoto** conectado inicialmente vía consola web del proveedor o sesión SSH inicial (`root` o usuario inicial provisto por el proveedor).

**Requisitos previos:**
- VPS contratado encendido y accesible.
- Credenciales iniciales de acceso provistas por el proveedor VPS.

**Procedimiento:**
1. Conéctese por primera vez al VPS desde PowerShell en Windows (sustituya `<USUARIO_INICIAL>` y `<IP_PUBLICA_VPS>`):
   ```powershell
   ssh <USUARIO_INICIAL>@<IP_PUBLICA_VPS>
   ```
2. Ejecute el siguiente bloque de inspección de solo lectura dentro del VPS:
   ```bash
   cat /etc/os-release
   uname -a
   uname -m
   lscpu | grep -E 'Model name|CPU\(s\)|Architecture'
   free -h
   df -h
   swapon --show
   ip route show default
   ip -br addr
   ss -tulnp
   systemctl is-active unattended-upgrades || true
   ```
3. Anote en su bitácora de despliegue el nombre exacto de la interfaz que aparece después de `dev` en `ip route show default` (ejemplos habituales: `eth0`, `ens3`, `enp1s0`). Esa cadena exacta es `<INTERFAZ_WAN>`, indispensable para la cadena `DOCKER-USER` en la Fase E.

**Explicación:** Los proveedores VPS modernos usan nombres de interfaz predecibles (`ens3`, `enp1s0`, `ens18`) en lugar del tradicional `eth0`. Si se escribe `eth0` en `/etc/ufw/after.rules` cuando la interfaz real es `ens3`, la regla `DOCKER-USER` no filtrará el tráfico entrante de Internet. Además, validar `uname -m` asegura elegir el paquete `amd64` (`x86_64`) o `arm64` (`aarch64`) correcto en las Fases C y D.

**Resultado esperado:**
- `PRETTY_NAME` muestra `Debian GNU/Linux 12 (bookworm)` o `Ubuntu 24.04 ... LTS`.
- `uname -m` devuelve `x86_64` (compatible con `TargetArch = amd64`).
- `free -h` muestra al menos `4.0Gi` de RAM total (o `8.0Gi` recomendado).
- `df -h` muestra al menos `40G` disponibles en `/`.
- `ip route show default` imprime una línea como `default via <GATEWAY> dev <INTERFAZ_WAN> ...`.

**Comprobación:**
```bash
echo "Arquitectura: $(uname -m) | Interfaz WAN: $(ip route show default | awk '/default/ {print $5; exit}')"
```

**Si falla:**
- Si `uname -m` muestra arquitectura distinta o un SO antiguo (ej. Debian 10 / Ubuntu 20.04 EOL), **reinstale el VPS** desde el panel del proveedor eligiendo **Debian 12** o **Ubuntu 24.04 LTS** antes de continuar.
- Si `df -h` reporta `< 30 GB` libres, amplíe el volumen o revise puntos de montaje sin particionar (`lsblk`).

**Criterio para continuar:** Sistema operativo LTS confirmado, al menos `4 GB` RAM y `40 GB` disco disponibles, y valor exacto de `<INTERFAZ_WAN>` anotado.

---

### Fase C — Empaquetado Fuente Opcional desde Windows (`empaquetar.ps1`)

> [!TIP]
> Bajo la **Alternativa B**, la vía principal y más rápida en el VPS es clonar/actualizar directamente desde GitHub (`instalar.sh --git-repo ... --ref <tag>`, descrita en **Fase H**). Ejecute esta **Fase C** únicamente si prefiere preparar desde Windows un paquete fuente ligero (`~0.65 MB`, sin `.git` ni secretos) o si desea validación previa en **GitHub Actions (Fase D)**. No requiere Docker Desktop instalado en Windows.

#### Procedimiento C.1 — Construcción del Paquete Fuente `losandes-canvas-v11-hal078.2-source.tar.gz` desde Windows

**Objetivo:** Generar desde el repositorio local en Windows un paquete fuente limpio `.tar.gz` (`~0.65 MB`, arquitectura independiente) que contenga el código fuente limpio de `gestion-operativa-api` y `gestion-operativa-web`, `deploy/Dockerfile.{api,web}`, `compose.production.yml`, `.env.example`, plantillas Nginx y `systemd`, migraciones de BD, scripts Bash normalizados a `LF` sin BOM y sumas `SHA-256`, listo para compilarse directamente en el VPS.

**Dónde ejecutar:** En el **equipo PC Windows** (`d:\PY_LOSANDES_CONSOLIDADO`).

**Requisitos previos:**
- `git` y `tar` disponibles en PowerShell (no requiere Docker Desktop).
- Tag estable `canvas-v11-hal078.2` o rama objetivo disponible localmente (`git tag -l canvas-v11-hal078.2`).

**Procedimiento:**
1. Abra una ventana de **PowerShell** en `d:\PY_LOSANDES_CONSOLIDADO` y verifique que la referencia apunta al commit esperado:
   ```powershell
   Set-Location d:\PY_LOSANDES_CONSOLIDADO
   git rev-parse --verify "canvas-v11-hal078.2^{commit}"
   ```
2. Ejecute el script oficial [deploy/scripts/empaquetar.ps1](file:///d:/PY_LOSANDES_CONSOLIDADO/deploy/scripts/empaquetar.ps1) para generar el paquete fuente limpio de Alternativa B:
   ```powershell
   .\deploy\scripts\empaquetar.ps1 `
     -GitRef "canvas-v11-hal078.2" `
     -OutputDir ".\build-deploy"
   ```
   *(Modo legado opcional: si en algún escenario excepcional sin conectividad en el VPS necesitara precompilar imágenes Docker desde Windows, añada `-IncluirImagenesDocker -TargetArch "amd64" -NextPublicApiUrl "/api/v1"` con Docker Desktop en ejecución).*
3. Inspeccione el manifiesto y verifique que `build_mode` corresponde a `"vps-source-build"` y que no existen archivos `.env` ni secretos dentro del tarball:
   ```powershell
   tar -tzf .\build-deploy\losandes-canvas-v11-hal078.2-source.tar.gz | Select-String -Pattern '\.env$|secretos/|llave-maestra'
   tar -xOf .\build-deploy\losandes-canvas-v11-hal078.2-source.tar.gz losandes-canvas-v11-hal078.2-source/manifest.json
   ```

**Explicación:** `empaquetar.ps1` extrae código limpio con `git archive` (excluyendo `.git`, `.env`, `secretos/`, `datos/`, `backups/`, `node_modules/`, `.next/`, `dist/`), incluye `deploy/Dockerfile.{api,web}` y `.dockerignore`, normaliza archivos Linux (`.sh`, `.yml`, `.conf`, `.service`, `.timer`, `Dockerfile*`) a `LF` sin BOM preservando intactos los bytes de los `.sql` de migración para no alterar sus huellas `SHA-256`, y genera `manifest.json` (`build_mode: "vps-source-build"`, `target_arch: "any"`), `SHA256SUMS` y el `.tar.gz.sha256` externo.

**Resultado esperado:** En `d:\PY_LOSANDES_CONSOLIDADO\build-deploy\` aparecen dos archivos ligeros (`~0.65 MB`):
- `losandes-canvas-v11-hal078.2-source.tar.gz`
- `losandes-canvas-v11-hal078.2-source.tar.gz.sha256`

**Comprobación:**
```powershell
Get-ChildItem .\build-deploy
Get-Content .\build-deploy\losandes-canvas-v11-hal078.2-source.tar.gz.sha256
```

**Si falla:**
- *Error en `git archive` por referencia inexistente:* Ejecute `git fetch --tags` o verifique con `git tag -l`.
- *El comando `Select-String` encuentra algún `.env` o secreto:* Detenga el despliegue inmediatamente y verifique `.gitignore` antes de transferir.

**Criterio para continuar:** Decisión definida entre provisión directa desde GitHub en el VPS (`instalar.sh --git-repo --ref`, Fase H Opción 1) o paquete `losandes-<ref>-source.tar.gz` y `.sha256` listos (Fase C o Fase D).

---

### Fase D — Validación y Empaquetado Fuente en GitHub Actions (`build-production-package.yml`, 10 Pasos)

#### Procedimiento D.1 — Validación Automática y Descarga del Paquete Fuente desde GitHub Actions

**Objetivo:** Verificar automáticamente la compilación TypeScript/Next.js/NestJS, la sintaxis Bash y Docker Compose, el escaneo de secretos, las vulnerabilidades de dependencias y el inventario SBOM SPDX en un runner limpio `ubuntu-24.04` mediante [.github/workflows/build-production-package.yml](file:///d:/PY_LOSANDES_CONSOLIDADO/.github/workflows/build-production-package.yml), publicando un artefacto fuente listo para compilar en el VPS (`losandes-<ref>-source.tar.gz`).

**Dónde ejecutar:** Interfaz web de **GitHub** (`https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO/actions`) y verificación opcional en **PC Windows** tras descargar el artefacto.

**Requisitos previos:**
- El workflow `.github/workflows/build-production-package.yml` debe estar confirmado y publicado en la rama seleccionada en GitHub.
- El tag o referencia objetivo (por defecto `canvas-v11-hal078.2`) debe existir en el repositorio remoto en GitHub.
- Permisos de ejecución de Actions sobre el repositorio.

**Controles de seguridad integrados en el workflow:**
- Principio de mínimo privilegio en token: `permissions: contents: read`.
- Extracción limpia mediante `git archive` (sin incluir `.git`, `Base_Datos_Gestion_Operativa_v06/datos/` ni `secretos/`).
- Validación previa obligatoria de los `5` scripts `.sh` (`bash -n`) y de `deploy/compose.production.yml` (`docker compose config -q`).
- Escaneo obligatorio de secretos en el código productivo y scripts (`aquasecurity/trivy-action@0.36.0`, `scanners: 'secret'`, `severity: 'CRITICAL,HIGH,MEDIUM'`, `exit-code: '1'`, que aborta la ejecución si detecta un secreto expuesto).
- Escaneo de vulnerabilidades en dependencias (`trivy-action@0.36.0`, `scanners: 'vuln'`, `CRITICAL,HIGH`, `trivy-fs-deps.json`) y generación de SBOM SPDX (`anchore/sbom-action@v0.24.4`, `sbom-source.spdx.json`).

**Procedimiento (Los 10 Pasos Exactos):**
1. **Paso 1 — Disparo manual (`workflow_dispatch`):** Ingrese a `https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO`, abra la pestaña **Actions**, seleccione el workflow **Build Production Source Package (VPS Build — Alternativa B)**, pulse **Run workflow**, confirme `git_ref` (`canvas-v11-hal078.2`) y `retention_days` (`14`, válido entre `1` y `90`).
2. **Paso 2 — Checkout completo del historial (`actions/checkout@v4`):** El runner `ubuntu-24.04` descarga el historial completo (`fetch-depth: 0`) para resolver cualquier tag, rama o SHA exacto.
3. **Paso 3 — Validación de entradas, lint de scripts/Compose y extracción limpia (`git archive`):** El paso `preparar` valida `1..90` de retención, resuelve `COMMIT_SHA`, extrae código limpio con `git archive`, verifica `bash -n` sobre los `5` `.sh` y `docker compose -f compose.production.yml --env-file .env.example config -q`, y prepara `${RUNNER_TEMP}/scan-prod` excluyendo `datos/` y `secretos/`.
4. **Paso 4 — Configuración de `pnpm 9.15.9` y `Node.js 22`:** El pipeline instala `pnpm@9.15.9` (`pnpm/action-setup@v4`) y `Node.js 22` (`actions/setup-node@v4`).
5. **Paso 5 — Verificación TypeScript y compilación de API (`gestion-operativa-api`):** Ejecuta `pnpm install --frozen-lockfile --ignore-workspace`, `./node_modules/.bin/tsc --noEmit` y `pnpm run build`, limpiando después `node_modules` y `dist` temporales.
6. **Paso 6 — Verificación TypeScript y compilación de Web (`gestion-operativa-web`):** Con `NEXT_PUBLIC_API_URL=/api/v1` y `NEXT_TELEMETRY_DISABLED=1`, ejecuta `pnpm install --frozen-lockfile --ignore-workspace`, `./node_modules/.bin/tsc --noEmit` y `pnpm run build`, limpiando después `node_modules` y `.next` temporales.
7. **Paso 7 — Escaneo obligatorio de secretos (`Trivy secret scan`):** `aquasecurity/trivy-action@0.36.0` analiza `${{ env.scan_dir }}`; si encuentra cualquier secreto `MEDIUM`, `HIGH` o `CRITICAL`, aborta el workflow con `exit-code: '1'`.
8. **Paso 8 — Análisis de vulnerabilidades en dependencias y SBOM SPDX:** Ejecuta `trivy-action@0.36.0` (`scan-type: 'fs'`, `scanners: 'vuln'`, `CRITICAL,HIGH`, JSON) y `anchore/sbom-action@v0.24.4` (`spdx-json`) sobre el árbol fuente productivo.
9. **Paso 9 — Ensamblado del paquete fuente y sumas `SHA-256`:** Copia `compose.production.yml`, `.env.example`, `deploy/Dockerfile.{api,web}` y `.dockerignore`, código limpio de `gestion-operativa-api` y `gestion-operativa-web` (eliminando cualquier `.env*`), Nginx, `systemd`, migraciones y scripts (`chmod 0750`), genera `manifest.json` (`build_mode: "vps-source-build"`, `target_arch: "any"`), calcula `SHA256SUMS` interno (autoverificado con `sha256sum -c SHA256SUMS`), crea `losandes-<ref>-source.tar.gz` y firma `losandes-<ref>-source.tar.gz.sha256`.
10. **Paso 10 — Subida de artefactos y descarga opcional:** `actions/upload-artifact@v4` publica dos artefactos: `losandes-<ref>-source` (`.tar.gz`, `.tar.gz.sha256`, `SHA256SUMS`, `manifest.json`) y `security-sbom-losandes-<ref>-source`. Si elige desplegar vía paquete, descargue el ZIP del artefacto en Windows hacia `d:\PY_LOSANDES_CONSOLIDADO\build-deploy\` y extráigalo.

**Explicación:** Bajo Alternativa B, GitHub Actions actúa como puerta de calidad y auditoría de seguridad previa antes de compilar en el VPS: verifica que la versión compila limpio en Linux real sin secretos expuestos y genera un artefacto fuente firmado que el servidor remoto compilará nativamente para su arquitectura (`amd64` o `arm64`).

**Resultado esperado:** Ejecución del workflow en estado **Success** (verde), Step Summary sin alertas de secretos y artefactos descargables (`~0.65 MB`).

**Comprobación:** Si descargó el artefacto en Windows dentro de `.\build-deploy`:
```powershell
$pkg = ".\build-deploy\losandes-canvas-v11-hal078.2-source.tar.gz"
$esperado = (Get-Content "$pkg.sha256").Split(' ', [System.StringSplitOptions]::RemoveEmptyEntries)[0].ToLowerInvariant()
$real = (Get-FileHash -Path $pkg -Algorithm SHA256).Hash.ToLowerInvariant()
if ($esperado -eq $real) { "SHA-256 VERIFICADO: $real" } else { throw "MISMATCH SHA-256" }
```

**Si falla:**
- *Fallo en Paso 3 (`La referencia Git no existe` o fallo de `bash -n`/`compose config`):* Confirme que el tag/rama existe en GitHub remoto y que no se introdujeron bytes `CRLF` o errores sintácticos en `deploy/`.
- *Fallo en Paso 7 (Trivy detecta secreto):* Inspeccione el log del paso *Escanear secretos*; retire el secreto falso/real del código antes de reempaquetar.
- *Fallo en Pasos 5 o 6 (`tsc`/`build`):* Corrija la compilación en rama `fix/*` y vuelva a etiquetar antes de publicar.

**Criterio para continuar:** Workflow aprobado en verde y referencia Git confirmada (o paquete `losandes-<ref>-source.tar.gz` + `.sha256` verificado en Windows).

---

### Fase E — Hardening del Sistema Operativo, Usuarios, SSH, Fail2ban, UFW y `DOCKER-USER`

#### Procedimiento E.1 — Actualización del SO, Zona Horaria `America/Lima`, Swap, Minimización y `sysctl`

**Objetivo:** Establecer la línea base de seguridad del sistema operativo Debian 12 / Ubuntu 24.04 LTS, asegurar sincronización horaria en `America/Lima`, activar parches automáticos de seguridad y endurecer parámetros de red del kernel manteniendo compatibilidad con Docker (`ip_forward = 1`).

**Dónde ejecutar:** En el **VPS Linux remoto** como `root` (sesión inicial).

**Requisitos previos:** Fase B completada y acceso verificado al panel de rescate del proveedor.

**Procedimiento:**
1. Actualice los índices APT e instale utilidades base y parches automáticos de seguridad:
   ```bash
   apt-get update && apt-get upgrade -y
   apt-get install -y unattended-upgrades apt-listchanges chrony ca-certificates curl gnupg ufw fail2ban
   ```
2. Configure la zona horaria oficial de Los Andes de América y habilite sincronización NTP:
   ```bash
   timedatectl set-timezone America/Lima
   timedatectl set-ntp true
   timedatectl status
   ```
3. *(Obligatorio si la RAM física del VPS es de `4 GB`, recomendado en general para Alternativa B)* Cree un archivo Swap de `4 GB` para absorber picos de compilación `docker compose build` (`next build` / `nest build`), `Argon2id` o `pymupdf` sin disparar el *OOM Killer*:
   ```bash
   if ! swapon --show | grep -q '/swapfile'; then
     fallocate -l 4G /swapfile
     chmod 0600 /swapfile
     mkswap /swapfile
     swapon /swapfile
     echo '/swapfile none swap sw 0 0' >> /etc/fstab
   fi
   ```
4. Active actualizaciones automáticas de seguridad creando el archivo `/etc/apt/apt.conf.d/20auto-upgrades`:
   - **Ruta absoluta:** `/etc/apt/apt.conf.d/20auto-upgrades`
   - **Comando para abrir/crear:**
     ```bash
     sudo nano /etc/apt/apt.conf.d/20auto-upgrades
     ```
   - **Contenido completo listo para copiar:**
     ```text
     APT::Periodic::Update-Package-Lists "1";
     APT::Periodic::Unattended-Upgrade "1";
     APT::Periodic::AutocleanInterval "7";
     ```
   - **Cómo guardar en `nano`:** Pulse `Ctrl+O`, `Enter`, y luego `Ctrl+X`.
   - **Permisos exactos y validación:**
     ```bash
     chmod 0644 /etc/apt/apt.conf.d/20auto-upgrades
     unattended-upgrades --dry-run --debug | tail -n 20
     systemctl enable --now unattended-upgrades
     ```
5. Endurezca parámetros de red del kernel creando `/etc/sysctl.d/99-losandes-hardening.conf`:
   - **Ruta absoluta:** `/etc/sysctl.d/99-losandes-hardening.conf`
   - **Comando para abrir/crear:**
     ```bash
     sudo nano /etc/sysctl.d/99-losandes-hardening.conf
     ```
   - **Contenido completo listo para copiar:**
     ```ini
     # Hardening de red kernel para VPS con Docker Compose — Los Andes de América
     net.ipv4.tcp_syncookies = 1
     net.ipv4.conf.all.accept_redirects = 0
     net.ipv4.conf.default.accept_redirects = 0
     net.ipv6.conf.all.accept_redirects = 0
     net.ipv6.conf.default.accept_redirects = 0
     net.ipv4.conf.all.send_redirects = 0
     net.ipv4.conf.default.send_redirects = 0
     net.ipv4.conf.all.rp_filter = 1
     net.ipv4.conf.default.rp_filter = 1
     net.ipv4.conf.all.log_martians = 1
     # OBLIGATORIO para puentes Docker y acceso HTTPS saliente hacia proveedores IA:
     net.ipv4.ip_forward = 1
     vm.swappiness = 10
     ```
   - **Cómo guardar en `nano`:** Pulse `Ctrl+O`, `Enter`, y luego `Ctrl+X`.
   - **Permisos exactos, validación y aplicación:**
     ```bash
     chmod 0644 /etc/sysctl.d/99-losandes-hardening.conf
     sysctl --system
     ```
6. Deshabilite servicios locales innecesarios si estuvieran instalados (correo local expuesto, impresión, descubrimiento multicast):
   ```bash
   for svc in cups avahi-daemon rpcbind exim4 postfix; do
     systemctl disable --now "$svc" 2>/dev/null || true
   done
   ```

**Explicación:**
- `America/Lima` sincroniza los registros `systemd` (`losandes-backup.timer` a las `02:30`), Nginx, Fail2ban y eventos de auditoría con `operacion.organizaciones.zona_horaria`.
- `net.ipv4.ip_forward = 1` **no debe desactivarse**: Docker requiere reenvío IP entre sus interfaces puente virtuales para que el contenedor `api` resuelva DNS y realice peticiones HTTPS salientes a proveedores de IA. El bloqueo de accesos entrantes hacia los contenedores se aplica mediante `DOCKER-USER` y redes `internal: true`.

**Resultado esperado:** `timedatectl` muestra `Time zone: America/Lima (PET, -0500)` y `System clock synchronized: yes`; `sysctl --system` carga sin errores; `unattended-upgrades` está `active`.

**Comprobación:**
```bash
timedatectl | grep -E 'Time zone|synchronized'
sysctl net.ipv4.ip_forward net.ipv4.tcp_syncookies net.ipv4.conf.all.rp_filter
systemctl is-active unattended-upgrades
free -h
```

**Si falla:**
- Si `fallocate` falla por sistema de archivos (ej. XFS antiguo), use `dd if=/dev/zero of=/swapfile bs=1M count=4096 status=progress`.
- Si `chrony` o `systemd-timesyncd` compiten, habilite únicamente `systemd-timesyncd` o `chrony` (`systemctl enable --now chrony`).

**Criterio para continuar:** Reloj en `America/Lima` sincronizado, `unattended-upgrades` activo y `net.ipv4.ip_forward = 1` aplicado.

---

#### Procedimiento E.2 — Usuario Administrativo `opsadmin`, Llave `Ed25519`, Hardening SSH y Consola de Rescate

**Objetivo:** Crear la cuenta administrativa nominativa `opsadmin` con privilegios `sudo` (mitigando el riesgo de escalada del grupo `docker`), configurar autenticación exclusiva por llave SSH `Ed25519` y endurecer `sshd` sin perder el acceso administrativo.

**Dónde ejecutar:** **Paso 1** en PC Windows (PowerShell); **Pasos 2 a 6** en VPS Linux remoto; **Paso 5** en una **segunda terminal independiente** de Windows antes de cerrar la primera sesión.

**Requisitos previos:** Procedimiento E.1 completado y acceso a consola de rescate VNC/serial comprobado en el panel del proveedor VPS.

**Procedimiento:**
1. **En Windows (PowerShell):** Genere un par de llaves SSH modernas `Ed25519` si aún no posee uno (defina una frase de paso fuerte cuando se solicite):
   ```powershell
   ssh-keygen -t ed25519 -a 64 -C "opsadmin-losandes-vps" -f "$env:USERPROFILE\.ssh\id_ed25519_losandes"
   Get-Content "$env:USERPROFILE\.ssh\id_ed25519_losandes.pub"
   ```
   Copie la única línea impresa que comienza por `ssh-ed25519 ...`.
2. **En el VPS (como `root`):** Cree el usuario administrativo `opsadmin`, asígnele una contraseña fuerte para `sudo` e instale su llave pública autorizada:
   ```bash
   adduser opsadmin
   usermod -aG sudo opsadmin
   install -d -m 0700 -o opsadmin -g opsadmin /home/opsadmin/.ssh
   nano /home/opsadmin/.ssh/authorized_keys
   ```
   Pegue la línea `ssh-ed25519 ...` dentro de `/home/opsadmin/.ssh/authorized_keys`, guarde (`Ctrl+O`, `Enter`, `Ctrl+X`) y fije permisos estrictos:
   ```bash
   chown opsadmin:opsadmin /home/opsadmin/.ssh/authorized_keys
   chmod 0600 /home/opsadmin/.ssh/authorized_keys
   ```

> [!WARNING]
> **Riesgo Crítico del Grupo `docker`:** Cualquier usuario agregado al grupo `docker` tiene acceso al socket `/var/run/docker.sock`, lo que equivale técnicamente a privilegios **`root` completos** sobre todo el servidor (puede montar `/` en un contenedor). **No agregue cuentas cotidianas al grupo `docker`**. En esta arquitectura, `opsadmin` opera los servicios mediante `sudo systemctl ... losandes-stack.service` y `sudo /opt/losandes/scripts/*.sh`.

3. *(Opcional recomendado)* Si requiere delegación acotada sin `sudo` general para los scripts oficiales de Los Andes, puede revisarse en el futuro `/etc/sudoers.d/losandes`; en el despliegue inicial, `opsadmin` pertenece al grupo `sudo` con solicitud de contraseña.
4. **En el VPS:** Cree el archivo de endurecimiento SSH `/etc/ssh/sshd_config.d/99-losandes.conf`:
   - **Ruta absoluta:** `/etc/ssh/sshd_config.d/99-losandes.conf`
   - **Comando para abrir/crear:**
     ```bash
     nano /etc/ssh/sshd_config.d/99-losandes.conf
     ```
   - **Contenido completo listo para copiar** *(reemplace `opsadmin` si eligió otro nombre de cuenta)*:
     ```text
     # Hardening SSH — Sistema de Gestión Operativa Los Andes de América
     PermitRootLogin no
     PasswordAuthentication no
     KbdInteractiveAuthentication no
     ChallengeResponseAuthentication no
     PubkeyAuthentication yes
     AuthenticationMethods publickey
     MaxAuthTries 3
     LoginGraceTime 30
     PermitEmptyPasswords no
     X11Forwarding no
     AllowTcpForwarding no
     ClientAliveInterval 300
     ClientAliveCountMax 2
     AllowUsers opsadmin
     ```
   - **Cómo guardar en `nano`:** Pulse `Ctrl+O`, `Enter`, y luego `Ctrl+X`.
   - **Permisos exactos, validación y recarga de servicio:**
     ```bash
     chmod 0644 /etc/ssh/sshd_config.d/99-losandes.conf
     sshd -t
     ```
     *Nota sobre Debian/Ubuntu recientes:* Verifique en `/etc/ssh/sshd_config` que exista `Include /etc/ssh/sshd_config.d/*.conf` al principio (en Ubuntu 24.04 también revise si existe `/etc/ssh/sshd_config.d/50-cloud-init.conf` con `PasswordAuthentication yes`; si existe y se procesa antes o después, asegúrese de que la prioridad alfabética `00-losandes.conf` o editar `50-cloud-init.conf` deje efectivo `PasswordAuthentication no` comprobándolo con `sshd -T | grep -E 'permitrootlogin|passwordauthentication'`).
     Recargue el demonio SSH **sin cerrar su terminal actual**:
     ```bash
     systemctl reload ssh || systemctl reload sshd
     sshd -T | grep -E 'permitrootlogin|passwordauthentication|pubkeyauthentication|allowusers'
     ```

> [!CAUTION]
> **Regla de Oro Anti-Bloqueo:** Jamás cierre la sesión SSH inicial después de recargar `sshd` hasta comprobar el acceso como `opsadmin` con llave `Ed25519` en **una segunda terminal paralela**. Si un error tipográfico en `AllowUsers` o permisos de `.ssh` bloqueara el puerto `22`, la única vía de recuperación es la **consola VNC / serial de emergencia** del panel web del proveedor VPS.

5. **En una SEGUNDA ventana PowerShell en Windows (manteniendo abierta la primera):** Pruebe el acceso con llave `Ed25519` y el rechazo a contraseña/root:
   ```powershell
   ssh -i "$env:USERPROFILE\.ssh\id_ed25519_losandes" opsadmin@<IP_PUBLICA_VPS>
   ```
   Dentro de esa segunda sesión, verifique que `sudo` funciona (`sudo -v`). Luego, desde una tercera prueba rápida en Windows confirme que `root` es rechazado:
   ```powershell
   ssh -o PubkeyAuthentication=no root@<IP_PUBLICA_VPS>
   ```

**Explicación:** Deshabilitar `PasswordAuthentication` y `PermitRootLogin` neutraliza ataques de fuerza bruta por diccionario sobre SSH. Verificar `sshd -T` garantiza que ninguna directiva previa de `cloud-init` (frecuente en imágenes cloud de Ubuntu 24.04) sobrescriba `PasswordAuthentication no`.

**Resultado esperado:** `ssh -i ... opsadmin@<IP_PUBLICA_VPS>` conecta limpiamente; `sudo whoami` retorna `root`; `ssh -o PubkeyAuthentication=no root@...` falla con `Permission denied (publickey)`.

**Comprobación:**
```bash
sudo sshd -T | grep -E '^(permitrootlogin|passwordauthentication|kbdinteractiveauthentication|maxauthtries|allowusers) '
```

**Si falla:**
- Si `opsadmin` pide contraseña o rechaza la llave pública, use la primera sesión `root` abierta para comprobar `ls -ld /home/opsadmin /home/opsadmin/.ssh /home/opsadmin/.ssh/authorized_keys` (`0755` o `0750` en home, `0700` en `.ssh`, `0600` en `authorized_keys`) y `journalctl -u ssh -n 30`.
- Si Ubuntu 24.04 mantiene `PasswordAuthentication yes` por `50-cloud-init.conf`, renombre `99-losandes.conf` a `01-losandes.conf` (porque OpenSSH aplica la *primera* coincidencia de cada directiva) y vuelva a ejecutar `sshd -t && systemctl reload ssh`.

**Criterio para continuar:** Acceso `opsadmin` validado en segunda terminal con llave `Ed25519`, `sudo` operativo, `sshd -T` confirma `permitrootlogin no` y `passwordauthentication no`, y consola de rescate del proveedor verificada.

---

#### Procedimiento E.3 — Configuración de Fail2ban, Firewall UFW y Mitigación `DOCKER-USER`

**Objetivo:** Proteger el servicio SSH (y posteriormente Nginx) frente a intentos repetidos con `Fail2ban`, cerrar todos los puertos entrantes con `UFW` salvo `22/tcp`, `80/tcp` y `443/tcp`, y bloquear en el kernel (`DOCKER-USER`) el histórico bypass de `UFW` causado por las reglas `iptables` de Docker.

**Dónde ejecutar:** En el **VPS Linux remoto** como `opsadmin` usando `sudo`.

**Requisitos previos:** Procedimiento E.2 completado y valor exacto `<INTERFAZ_WAN>` obtenido en Fase B (`ip route show default`).

**Procedimiento:**
1. Cree el archivo de configuración local de Fail2ban `/etc/fail2ban/jail.local`:
   - **Ruta absoluta:** `/etc/fail2ban/jail.local`
   - **Comando para abrir/crear:**
     ```bash
     sudo nano /etc/fail2ban/jail.local
     ```
   - **Contenido completo listo para copiar** *(reemplace `<REEMPLAZAR_IP_FIJA_OFICINA_O_VACIO>` solo si administra desde IP fija conocida; si usa IP dinámica déjelo sin esa IP extra)*:
     ```ini
     [DEFAULT]
     ignoreip = 127.0.0.1/8 ::1 <REEMPLAZAR_IP_FIJA_OFICINA_O_VACIO>
     bantime  = 1h
     findtime = 10m
     maxretry = 5
     backend  = systemd

     [sshd]
     enabled  = true
     port     = ssh
     mode     = aggressive
     maxretry = 5
     findtime = 10m
     bantime  = 1h

     # Los jails de Nginx se activaran automaticamente cuando Nginx cree /var/log/nginx/error.log
     [nginx-http-auth]
     enabled  = false
     port     = http,https
     logpath  = /var/log/nginx/error.log
     maxretry = 5

     [nginx-botsearch]
     enabled  = false
     port     = http,https
     logpath  = /var/log/nginx/access.log
     maxretry = 3
     ```
   - **Cómo guardar en `nano`:** Pulse `Ctrl+O`, `Enter`, y luego `Ctrl+X`.
   - **Permisos, validación y arranque de servicio:**
     ```bash
     sudo chmod 0644 /etc/fail2ban/jail.local
     sudo fail2ban-client -t
     sudo systemctl enable --now fail2ban
     sudo fail2ban-client status sshd
     ```
     *(Nota: En Fase L/M, una vez instalado Nginx y creados `/var/log/nginx/access.log` y `error.log`, podrá cambiar `enabled = true` en `[nginx-http-auth]` y `[nginx-botsearch]` y ejecutar `sudo systemctl restart fail2ban`.)*
2. Configure las políticas base de `UFW` **permitiendo SSH antes de activar el firewall**:
   ```bash
   sudo ufw default deny incoming
   sudo ufw default allow outgoing
   sudo ufw allow 22/tcp comment 'SSH administrativo'
   sudo ufw allow 80/tcp comment 'HTTP redireccion y ACME Let's Encrypt'
   sudo ufw allow 443/tcp comment 'HTTPS produccion Los Andes'
   ```
   *(Alternativa VPN Híbrida si ya instaló WireGuard `wg0` o Tailscale `tailscale0`: sustituya `ufw allow 22/tcp` por `sudo ufw allow in on tailscale0 to any port 22 proto tcp` manteniendo temporalmente la sesión actual hasta probar SSH por VPN).*
3. Edite `/etc/ufw/after.rules` para añadir al final la cadena `DOCKER-USER` que impide el bypass de UFW por contenedores Docker:
   - **Ruta absoluta:** `/etc/ufw/after.rules`
   - **Respaldo previo y apertura:**
     ```bash
     sudo cp /etc/ufw/after.rules /etc/ufw/after.rules.bak.$(date +%Y%m%d)
     sudo nano /etc/ufw/after.rules
     ```
   - **Bloque completo a añadir al FINAL del archivo** *(reemplace `<INTERFAZ_WAN>` por la interfaz real anotada en Fase B, por ejemplo `eth0` o `ens3`)*:
     ```text
     # ==============================================================================
     # Mitigación Bypass Docker/UFW — Sistema de Gestión Operativa Los Andes
     # Bloquea tráfico entrante desde Internet (<INTERFAZ_WAN>) hacia contenedores
     # ==============================================================================
     *filter
     :DOCKER-USER - [0:0]
     -A DOCKER-USER -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN
     -A DOCKER-USER -i <INTERFAZ_WAN> -j DROP
     -A DOCKER-USER -j RETURN
     COMMIT
     ```
   - **Cómo guardar en `nano`:** Pulse `Ctrl+O`, `Enter`, y luego `Ctrl+X`.
4. Active y recargue `UFW`, y pruebe el acceso SSH en una segunda terminal antes de cerrar la sesión actual:
   ```bash
   sudo ufw --force enable
   sudo ufw reload
   sudo ufw status verbose
   sudo iptables -L DOCKER-USER -n -v
   ```

**Explicación:** Cuando Docker publica puertos (`0.0.0.0:...`), inyecta reglas en `PREROUTING` y `FORWARD` antes de la cadena `INPUT` donde actúa UFW. Sin `DOCKER-USER`, cualquier puerto Docker accidentalmente ligado a `0.0.0.0` quedaría expuesto a Internet aunque UFW dijera `deny`. Al añadir `-A DOCKER-USER -i <INTERFAZ_WAN> -j DROP` después de permitir `ESTABLISHED,RELATED`, cualquier paquete nuevo procedente de la tarjeta pública hacia redes Docker es descartado por el kernel, mientras que las respuestas de conexiones salientes iniciadas por la API (p. ej., hacia APIs de IA o `apt`) siguen funcionando normalmente.

**Resultado esperado:** `fail2ban-client status sshd` muestra el jail activo; `ufw status verbose` muestra `Default: deny (incoming), allow (outgoing)` con solo `22/tcp`, `80/tcp` y `443/tcp` permitidos; `iptables -L DOCKER-USER -n -v` muestra las reglas `ESTABLISHED,RELATED -> RETURN` y `-i <INTERFAZ_WAN> -> DROP`.

**Comprobación:**
```bash
sudo fail2ban-client status sshd
sudo ufw status numbered
sudo iptables -L DOCKER-USER -n -v
```

**Si falla:**
- *Error `ufw reload` por sintaxis en `after.rules`:* Restaure `sudo cp /etc/ufw/after.rules.bak.* /etc/ufw/after.rules`, verifique que no exista otro `*filter` conflictivo sin su `COMMIT` correspondiente y que las reglas `DOCKER-USER` estén al final del archivo.
- *Pérdida de acceso SSH:* Conéctese mediante la consola de rescate del proveedor VPS, revise `ufw status` / `fail2ban-client status sshd` y desbanee su IP si es necesario (`sudo fail2ban-client set sshd unbanip <IP>`).

**Criterio para continuar:** `Fail2ban` activo, `UFW` activo con `22/80/443`, y regla `DOCKER-USER` cargada en `iptables` con la interfaz WAN real.

---

### Fase F — Estructura Oficial de Directorios (`/opt/losandes`, `/etc/losandes`, `/var/backups/losandes`)

#### Procedimiento F.1 — Creación de Jerarquía Base y Permisos Iniciales

**Objetivo:** Crear la estructura oficial de carpetas de aplicación, datos persistentes, secretos y respaldos antes de instalar paquetes o transferir el bundle de despliegue.

**Dónde ejecutar:** En el **VPS Linux remoto** como `opsadmin` usando `sudo`.

**Requisitos previos:** Fase E completada.

**Procedimiento:**
1. Cree los directorios oficiales respetando la separación entre código (`/opt/losandes`), configuración/secretos (`/etc/losandes`) y copias (`/var/backups/losandes`):
   ```bash
   sudo mkdir -p \
     /opt/losandes/repo \
     /opt/losandes/releases \
     /opt/losandes/shared/postgresql \
     /opt/losandes/shared/documentos/archivo-documental \
     /opt/losandes/shared/documentos/borradores-pdf \
     /opt/losandes/shared/documentos/documentos-deposito \
     /opt/losandes/shared/documentos/comprobantes-financieros \
     /opt/losandes/shared/documentos/evidencias-asistencia \
     /opt/losandes/shared/documentos/evidencias-acceso \
     /opt/losandes/shared/documentos/documentos-aduaneros \
     /opt/losandes/shared/logs \
     /opt/losandes/scripts \
     /opt/losandes/configuracion \
     /etc/losandes/secrets \
     /var/backups/losandes/postgresql \
     /var/backups/losandes/documentos \
     /var/backups/losandes/manifiestos \
     /var/www/certbot
   ```
2. Aplique propietarios y permisos estrictos exactos (alineados con `deploy/scripts/instalar.sh` y el usuario no-root `sgoapi` `uid=10001`/`gid=10001` del contenedor `api`):
   ```bash
   sudo chown root:root /opt/losandes /opt/losandes/repo /opt/losandes/releases /opt/losandes/shared /opt/losandes/shared/logs /opt/losandes/scripts /opt/losandes/configuracion
   sudo chmod 0755 /opt/losandes /opt/losandes/releases /opt/losandes/shared /opt/losandes/scripts /opt/losandes/configuracion
   sudo chmod 0750 /opt/losandes/repo /opt/losandes/shared/logs

   sudo chown -R 10001:10001 /opt/losandes/shared/documentos
   sudo chmod 0750 /opt/losandes/shared/documentos /opt/losandes/shared/documentos/*

   sudo chmod 0700 /opt/losandes/shared/postgresql

   sudo chown root:root /etc/losandes /etc/losandes/secrets /var/backups/losandes /var/backups/losandes/postgresql /var/backups/losandes/documentos /var/backups/losandes/manifiestos
   sudo chmod 0750 /etc/losandes
   sudo chmod 0700 /etc/losandes/secrets /var/backups/losandes /var/backups/losandes/postgresql /var/backups/losandes/documentos /var/backups/losandes/manifiestos

   sudo chown root:root /var/www/certbot
   sudo chmod 0755 /var/www/certbot
   ```

**Explicación:** El contenedor `gestion-operativa-api` ejecuta Node.js y Python bajo `uid=10001` (`sgoapi`). Cuando el volumen `/opt/losandes/shared/documentos:/var/lib/losandes/archivos` se monta en Docker, el kernel Linux valida el UID numérico del directorio en el host. Asignar `10001:10001` y `0750` desde el inicio evita errores `EACCES` al subir documentos en `M00`–`M06` o crear borradores en `borradores-pdf` (`INC-13`).

**Resultado esperado:** Toda la jerarquía existe con los permisos y propietarios exactos.

**Comprobación:**
```bash
sudo bash -c 'ls -ldn /opt/losandes /opt/losandes/shared/documentos /opt/losandes/shared/documentos/* /etc/losandes /etc/losandes/secrets /var/backups/losandes'
```

**Si falla:** Revise errores de disco lleno (`df -h`) o sistema de archivos en solo lectura; corrija y vuelva a aplicar `chown`/`chmod`.

**Criterio para continuar:** Las `7` subcarpetas de `/opt/losandes/shared/documentos` pertenecen a `10001:10001` con modo `0750`, y `/etc/losandes/secrets` y `/var/backups/losandes` tienen modo `0700`.

---

### Fase G — Instalación de Docker Engine, Compose v2, Nginx, Certbot y Utilidades

#### Procedimiento G.1 — Instalación desde Repositorios Oficiales APT

**Objetivo:** Instalar Docker Engine + Docker Compose v2 desde el repositorio oficial de Docker (evitando paquetes antiguos `docker.io` de distribuciones) junto con Nginx, Certbot (`python3-certbot-nginx`) y utilidades operativas.

**Dónde ejecutar:** En el **VPS Linux remoto** como `opsadmin` usando `sudo`.

**Requisitos previos:** Fase F completada y conectividad HTTPS saliente habilitada en UFW.

**Procedimiento:**
1. Elimine posibles paquetes obsoletos en conflicto e instale dependencias de repositorio APT:
   ```bash
   sudo apt-get remove -y docker.io docker-doc docker-compose docker-compose-v2 podman-docker containerd runc 2>/dev/null || true
   sudo apt-get update
   sudo apt-get install -y ca-certificates curl gnupg lsb-release jq tar gzip openssl python3 git
   ```
2. Agregue la clave GPG y el repositorio oficial de Docker detectando automáticamente si el SO es `debian` o `ubuntu`:
   ```bash
   . /etc/os-release
   sudo install -m 0755 -d /etc/apt/keyrings
   sudo curl -fsSL "https://download.docker.com/linux/${ID}/gpg" -o /etc/apt/keyrings/docker.asc
   sudo chmod a+r /etc/apt/keyrings/docker.asc

   echo \
     "deb [arch=$(dpkg --print-architecture) signed-by=/etc/apt/keyrings/docker.asc] https://download.docker.com/linux/${ID} ${VERSION_CODENAME} stable" | \
     sudo tee /etc/apt/sources.list.d/docker.list > /dev/null
   ```
3. Instale Docker Engine, `containerd`, `buildx`, `docker-compose-plugin`, Nginx y Certbot:
   ```bash
   sudo apt-get update
   sudo apt-get install -y \
     docker-ce \
     docker-ce-cli \
     containerd.io \
     docker-buildx-plugin \
     docker-compose-plugin \
     nginx \
     certbot \
     python3-certbot-nginx
   ```
4. Habilite e inicie los servicios Docker y Nginx y verifique que el comando `docker compose` v2 funciona:
   ```bash
   sudo systemctl enable --now docker
   sudo systemctl enable --now nginx
   sudo docker --version
   sudo docker compose version
   git --version
   nginx -v
   certbot --version
   ```
5. Reaplique `ufw reload` para asegurarse de que las cadenas `DOCKER` y `DOCKER-USER` coexisten correctamente tras arrancar `dockerd`:
   ```bash
   sudo ufw reload
   sudo iptables -L DOCKER-USER -n -v
   ```

**Explicación:** Utilizar el repositorio oficial de Docker garantiza soporte nativo para `docker compose` v2 (subcomando con espacio), `cgroup v2`, secretos de Compose y control de capacidades `cap_drop: ALL`. Reejecutar `ufw reload` tras el primer inicio de `dockerd` verifica la presencia de la cadena `DOCKER-USER` creada/leída por Docker.

**Resultado esperado:** `docker --version`, `docker compose version`, `nginx -v` y `certbot --version` responden sin errores; `docker.service` y `nginx.service` están `active (running)`; `DOCKER-USER` sigue mostrando el bloqueo de `<INTERFAZ_WAN>`.

**Comprobación:**
```bash
sudo systemctl is-active docker nginx
sudo docker info >/dev/null && echo "DOCKER_OK"
sudo iptables -L DOCKER-USER -n -v | grep -E 'DROP|RETURN'
```

**Si falla:**
- *Error `404` en repositorio Docker:* Verifique `echo "${ID} ${VERSION_CODENAME}"` (debe ser `debian bookworm` o `ubuntu noble`).
- *Conflicto de puerto `:80` al arrancar Nginx:* Verifique `sudo ss -tulnp | grep :80` para descartar Apache2 preinstalado (`sudo systemctl disable --now apache2`).

**Criterio para continuar:** Docker Engine, Docker Compose v2, Nginx y Certbot instalados, servicios activos y regla `DOCKER-USER` verificada.

---

### Fase H — Provisionamiento Limpio de Código, Transferencia Opcional y Compilación en VPS (`instalar.sh`)

#### Procedimiento H.1 — Instalación y Compilación Secuencial en VPS sin Arranque (`--no-levantar`)

**Objetivo:** Provisionar de forma limpia el código fuente y las plantillas en `/opt/losandes/releases/<version>` (directamente desde GitHub con `--git-repo --ref` o mediante el paquete `losandes-...-source.tar.gz` transferido por WinSCP/`scp`), compilar secuencialmente las imágenes Docker `api` y `web` dentro del propio VPS mediante Docker BuildKit, enlazar `/opt/losandes/current` y registrar las unidades `systemd` sin levantar todavía los contenedores antes de configurar PostgreSQL y secretos.

**Dónde ejecutar:** **Paso 1** (elige Opción A directa en el **VPS Linux remoto**, o Opción B desde **PC Windows** vía WinSCP/`scp`); **Pasos 2 a 4** en el **VPS Linux remoto**.

**Requisitos previos:** Fases E (`Swap >= 4 GB`, SSH `opsadmin`), F (carpetas), G (`Docker`, `Compose v2`, `Buildx`, `git`), y opcionalmente Fases C o D si se usa `--paquete`.

**Procedimiento:**
1. **Provisionamiento de origen (elija Opción A recomendada o Opción B por paquete):**
   - **Opción A — Directo desde GitHub en el VPS (Recomendada para Alternativa B, sin transferir paquetes):**
     Si aún no existen los scripts en `/opt/losandes/scripts/`, descargue temporalmente solo el bootstrap del tag estable en `/tmp/sgo-bootstrap-repo` e invoque `instalar.sh --git-repo ... --ref ...` (luego el script mantiene el repositorio limpio en `/opt/losandes/repo` y extrae con `git archive`):
     ```bash
     rm -rf /tmp/sgo-bootstrap-repo
     git clone --depth 1 --branch canvas-v11-hal078.2 \
       https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO.git /tmp/sgo-bootstrap-repo

     sudo /tmp/sgo-bootstrap-repo/deploy/scripts/instalar.sh \
       --git-repo https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO.git \
       --ref canvas-v11-hal078.2 \
       --no-levantar \
       --instalar-systemd

     rm -rf /tmp/sgo-bootstrap-repo
     ```
     *(Nota: si despliega una rama de trabajo temporal que aún no está fusionada en el tag, ajuste `--branch` y `--ref` al nombre exacto de esa rama).*
   - **Opción B — Transferencia desde Windows de `losandes-canvas-v11-hal078.2-source.tar.gz` (`WinSCP` o `scp`):**
     1. Con **WinSCP** (protocolo `SFTP`, puerto `22`, usuario `opsadmin`, llave `Ed25519` verificando la huella en el primer acceso) o con **PowerShell `scp`**, transfiera ambos archivos desde `d:\PY_LOSANDES_CONSOLIDADO\build-deploy\` hacia `/home/opsadmin/`:
        ```powershell
        scp -i "$env:USERPROFILE\.ssh\id_ed25519_losandes" `
          "d:\PY_LOSANDES_CONSOLIDADO\build-deploy\losandes-canvas-v11-hal078.2-source.tar.gz" `
          "d:\PY_LOSANDES_CONSOLIDADO\build-deploy\losandes-canvas-v11-hal078.2-source.tar.gz.sha256" `
          "opsadmin@${env:IP_VPS}:/home/opsadmin/"
        ```
        *(Defina antes `$env:IP_VPS = "<IP_PUBLICA_VPS>"` o escriba la IP directamente).*
     2. **En el VPS:** Verifique la suma `SHA-256`, extraiga temporalmente `scripts/instalar.sh` y ejecútelo con `--paquete`:
        ```bash
        cd /home/opsadmin
        sha256sum -c losandes-canvas-v11-hal078.2-source.tar.gz.sha256

        mkdir -p /tmp/sgo-bootstrap
        tar -xzf /home/opsadmin/losandes-canvas-v11-hal078.2-source.tar.gz \
          -C /tmp/sgo-bootstrap --strip-components=2 \
          losandes-canvas-v11-hal078.2-source/scripts/instalar.sh
        chmod 0750 /tmp/sgo-bootstrap/instalar.sh

        sudo /tmp/sgo-bootstrap/instalar.sh \
          --paquete /home/opsadmin/losandes-canvas-v11-hal078.2-source.tar.gz \
          --no-levantar \
          --instalar-systemd

        rm -rf /tmp/sgo-bootstrap
        ```
2. Verifique en el VPS que `instalar.sh` copió los scripts y compiló exitosamente ambas imágenes locales `api` y `web` (el build tarda típicamente entre `2` y `6` minutos la primera vez al construir `/opt/pyvenv` y `.next`):
   ```bash
   sudo docker images | grep losandes
   readlink -f /opt/losandes/current
   ls -la /opt/losandes/current
   ls -la /opt/losandes/scripts
   ls -la /etc/systemd/system/losandes-*
   ```
3. *(Comprobación crítica de calidad de compilación — `CHK-003` y `CHK-006`):* Confirme sobre las imágenes recién compiladas en el VPS que `web` no contiene fugas `127.0.0.1:4000` y que `api` corre como `uid=10001` con `pymupdf`/`pypdf`:
   ```bash
   sudo docker run --rm --entrypoint sh losandes/gestion-operativa-web:canvas-v11-hal078.2 \
     -c "grep -rn '127.0.0.1:4000' /app/.next/static || echo 'OK_SIN_127_0_0_1_4000'"
   sudo docker run --rm --entrypoint sh losandes/gestion-operativa-api:canvas-v11-hal078.2 \
     -c "id && python -c 'import pymupdf, pypdf; print(\"PYMUPDF_OK\")'"
   ```

**Explicación:** `instalar.sh` verifica que `RAM + Swap >= 3.5 GB`, extrae un árbol limpio sin `.git` ni secretos hacia `/opt/losandes/releases/<version>/` (conservando `SGO_SRC_ROOT=.` y `deploy/Dockerfile.*`), valida `compose.production.yml` y **compila secuencialmente** `DOCKER_BUILDKIT=1 docker compose build api` seguido de `web` (evitando dos `next/nest build` paralelos y limitando el heap Node a `SGO_BUILD_MAX_OLD_SPACE_SIZE=2048`). Al usar `--no-levantar --instalar-systemd`, detiene el arranque de contenedores hasta completar PostgreSQL 17 (Fase I) y los secretos reales en `/etc/losandes` (Fase J).

**Resultado esperado:** `instalar.sh` finaliza con `Instalación finalizada correctamente (release: canvas-v11-hal078.2).`; `docker images` lista `losandes/gestion-operativa-api` y `losandes/gestion-operativa-web` compiladas nativamente para la arquitectura del VPS; `OK_SIN_127_0_0_1_4000` y `PYMUPDF_OK` confirmados.

**Comprobación:**
```bash
readlink -f /opt/losandes/current
sudo docker image inspect losandes/gestion-operativa-api:canvas-v11-hal078.2 losandes/gestion-operativa-web:canvas-v11-hal078.2 >/dev/null && echo "IMAGENES_COMPILADAS_OK"
```

**Si falla:**
- *Fallo por falta de memoria (`exit code 137` / OOM) en `docker compose build`:* Confirme que Swap de `4 GB` está activo (`free -h`, `swapon --show`) y reduzca temporalmente `SGO_BUILD_MAX_OLD_SPACE_MB=1536` en `/etc/losandes/production.env` (`INC-22`).
- *`sha256sum -c` falla en Opción B (`FAILED`):* La transferencia se truncó; vuelva a copiar el `.tar.gz` y repita la verificación.
- *Aparece `127.0.0.1:4000` en `.next/static`:* Confirme que `NEXT_PUBLIC_API_URL=/api/v1` no fue sobrescrito antes del build.

**Criterio para continuar:** Release `canvas-v11-hal078.2` enlazado en `/opt/losandes/current`, ambas imágenes Docker compiladas nativamente en el VPS (`OK_SIN_127_0_0_1_4000`, `PYMUPDF_OK`) y unidades `losandes-*.service` / `.timer` instaladas en `/etc/systemd/system/`.

---

### Fase I — Base de Datos PostgreSQL 17 (Escenario B en 16 Pasos, Escenario A, Migración 18 y Documentos)

> [!IMPORTANT]
> **Elección del Escenario de Base de Datos (`INC-21` y `CHK-027`):**
> - **Escenario B (Vía Recomendada — Traslado de `gestion_operativa` existente):** Traslada la base empresarial real (`198 MB`, `465` asignaciones = `136` activas, `296` retiradas/liberadas, `33` en cuarentena/reubicadas) con sus migraciones `01`–`15`, políticas RLS (`auth_membresias_sel`, `auth_roles_sel`, `auth_org_sel`, etc.), usuarios reales y credenciales IA cifradas. **En Escenario B NO se ejecuta `aplicar-migraciones.py` para `01`–`15`.**
> - **Escenario A (BD Nueva desde Cero):** Úselo **únicamente** si desea empezar con una empresa vacía sin datos históricos. Requiere seguir estrictamente el orden verificado en `sgo-vps-lab` detallado en el Procedimiento I.3.

#### Procedimiento I.1 — Preparación del Secreto de Administrador BD y Arranque Aislado de `base-datos`

**Objetivo:** Generar el secreto maestro de `administrador_bd` (`/etc/losandes/secrets/contrasena-bd.txt`), preparar temporalmente `/etc/losandes/production.env` si aún contiene marcadores (o completar Fase J primero) y levantar únicamente el contenedor `base-datos` (`postgres:17-bookworm`) para recibir la restauración o migración.

**Dónde ejecutar:** En el **VPS Linux remoto** como `opsadmin` usando `sudo`.

**Requisitos previos:** Fase H completada y archivo `/opt/losandes/shared/postgresql` vacío (primer despliegue).

**Procedimiento:**
1. Genere una contraseña fuerte aleatoria de 48 caracteres hexadecimales (24 bytes) sin salto de línea final para `administrador_bd` y guárdela en `/etc/losandes/secrets/contrasena-bd.txt` (y también en su bóveda de contraseñas offline fuera del VPS):
   - **Ruta absoluta:** `/etc/losandes/secrets/contrasena-bd.txt`
   - **Comando de creación y permisos:**
     ```bash
     openssl rand -hex 24 | tr -d '\n' | sudo tee /etc/losandes/secrets/contrasena-bd.txt > /dev/null
     sudo chown root:root /etc/losandes/secrets/contrasena-bd.txt
     sudo chmod 0600 /etc/losandes/secrets/contrasena-bd.txt
     ```
2. Asegúrese de que `/etc/losandes/production.env` existe (creado por `instalar.sh` desde `.env.example` con permisos `0600`) y verifique al menos que `POSTGRES_DB=gestion_operativa` y `POSTGRES_USER=administrador_bd` estén definidos (completará todas las variables de aplicación en la Fase J, o puede completarlas ahora mismo antes de levantar `api`/`web`).
3. Levante **únicamente** el servicio `base-datos` (sin arrancar todavía `api` ni `web`):
   ```bash
   sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
     --project-directory /opt/losandes/current \
     --env-file /etc/losandes/production.env \
     -f /opt/losandes/current/compose.production.yml \
     up -d base-datos
   ```
4. Espere a que `base-datos` alcance estado `healthy`:
   ```bash
   sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
     --project-directory /opt/losandes/current \
     --env-file /etc/losandes/production.env \
     -f /opt/losandes/current/compose.production.yml \
     ps base-datos
   ```

**Explicación:** Al iniciar `base-datos` con `/opt/losandes/shared/postgresql` vacío, la imagen oficial `postgres:17-bookworm` lee `/run/secrets/contrasena_bd` (proyectado desde `/etc/losandes/secrets/contrasena-bd.txt`), crea el rol `administrador_bd` con autenticación `scram-sha-256` y la base vacía `gestion_operativa` con codificación `UTF8`.

**Resultado esperado:** Contenedor `base-datos` en estado `Up ... (healthy)` y sin puertos expuestos hacia el host (`ss -tulnp` no muestra `5432` ni `5433`).

**Comprobación:**
```bash
sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
  --project-directory /opt/losandes/current \
  --env-file /etc/losandes/production.env \
  -f /opt/losandes/current/compose.production.yml \
  exec -T base-datos pg_isready -U administrador_bd -d gestion_operativa
```

**Si falla:**
- *Error leyendo `/etc/losandes/production.env` o `/etc/losandes/secrets/contrasena-bd.txt`:* Confirme permisos y existencia de ambos archivos (`sudo ls -la /etc/losandes /etc/losandes/secrets`).
- *Contenedor `base-datos` en `Exited`:* Revise logs con `sudo docker compose ... logs base-datos`.

**Criterio para continuar:** `pg_isready` responde `accepting connections` en `base-datos`.

---

#### Procedimiento I.2 — Escenario B (Recomendado): Traslado de `gestion_operativa` en los 16 Pasos Exactos

**Objetivo:** Exportar de forma consistente y segura la base empresarial `gestion_operativa` desde el entorno local origen (`127.0.0.1:5433`), junto con sus roles globales (`pg_dumpall --roles-only` filtrado), transferirlos al VPS con verificación `SHA-256`, restaurarlos en PostgreSQL 17 del VPS, sincronizar nuevas contraseñas productivas para `conexion_autenticacion` y `conexion_operativa` y validar integridad de datos, RLS e IA.

**Dónde ejecutar:** **Pasos 1 a 6** en el **PC Windows origen**; **Pasos 7 a 16** en el **VPS Linux remoto**.

**Requisitos previos:**
- Procedimiento I.1 completado (`base-datos` sano en el VPS).
- Contenedor local `gestion-operativa-local-base-datos-1` (`Base_Datos_Gestion_Operativa_v06/compose.yaml`, puerto `127.0.0.1:5433`) en ejecución en Windows con la base `gestion_operativa` sana.

**Procedimiento (Los 16 Pasos Exactos):**
1. **Paso 1 (Windows) — Confirmar contenedor y base exacta en origen (`NO` usar `gestion_operativa_hal078_pruebas`):** Verifique las bases existentes y confirme que está exportando `gestion_operativa` (tamaño base ~`198 MB`, `465` asignaciones) y **no** la base de pruebas ni clones Playwright:
   ```powershell
   Set-Location d:\PY_LOSANDES_CONSOLIDADO
   docker exec gestion-operativa-local-base-datos-1 psql -U administrador_bd -d postgres -c "\l+"
   docker exec gestion-operativa-local-base-datos-1 psql -U administrador_bd -d gestion_operativa -c "SELECT estado, COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario GROUP BY 1 ORDER BY 1;"
   ```
2. **Paso 2 (Windows) — Crear directorio temporal de exportación protegido (ignorado por Git):**
   ```powershell
   $ts = Get-Date -Format "yyyyMMdd_HHmmss"
   $dirExp = "d:\PY_LOSANDES_CONSOLIDADO\Base_Datos_Gestion_Operativa_v06\backups\migracion_vps_$ts"
   New-Item -ItemType Directory -Force -Path $dirExp | Out-Null
   ```
3. **Paso 3 (Windows) — Exportar la base `gestion_operativa` en formato custom comprimido (`pg_dump -Fc`):**
   ```powershell
   docker exec gestion-operativa-local-base-datos-1 pg_dump -U administrador_bd -d gestion_operativa -Fc -f "/tmp/gestion_operativa_$ts.dump"
   docker cp "gestion-operativa-local-base-datos-1:/tmp/gestion_operativa_$ts.dump" "$dirExp\gestion_operativa.dump"
   docker exec gestion-operativa-local-base-datos-1 rm -f "/tmp/gestion_operativa_$ts.dump"
   ```
4. **Paso 4 (Windows) — Exportar roles globales del clúster (`pg_dumpall --roles-only` filtrado):** Este paso es indispensable porque `pg_dump` no incluye definiciones globales ni atributos `INHERIT`/membresías de roles (`INC-21`). Filtramos únicamente los roles propios del sistema para evitar colisiones con el rol interno `postgres` o alterar la nueva clave de `administrador_bd`:
   ```powershell
   $rolesCrudos = docker exec gestion-operativa-local-base-datos-1 pg_dumpall -U administrador_bd --roles-only
   $rolesFiltrados = $rolesCrudos | Where-Object {
     $_ -match '^(CREATE|ALTER) ROLE (ejecucion_autenticacion|ejecucion_operativa|conexion_autenticacion|conexion_operativa)\b' -or
     $_ -match '^GRANT .+ TO (ejecucion_autenticacion|ejecucion_operativa|conexion_autenticacion|conexion_operativa)\b'
   }
   $utf8SinBom = New-Object System.Text.UTF8Encoding($false)
   [System.IO.File]::WriteAllText("$dirExp\roles_aplicacion.sql", (($rolesFiltrados -join "`n") + "`n"), $utf8SinBom)
   ```
5. **Paso 5 (Windows) — Generar huellas `SHA-256` locales para verificación en destino:**
   ```powershell
   $h1 = (Get-FileHash "$dirExp\gestion_operativa.dump" -Algorithm SHA256).Hash.ToLowerInvariant()
   $h2 = (Get-FileHash "$dirExp\roles_aplicacion.sql" -Algorithm SHA256).Hash.ToLowerInvariant()
   [System.IO.File]::WriteAllText("$dirExp\SHA256SUMS_BD", "$h1  gestion_operativa.dump`n$h2  roles_aplicacion.sql`n", $utf8SinBom)
   Get-Content "$dirExp\SHA256SUMS_BD"
   ```
6. **Paso 6 (Windows) — Transferir los tres archivos al VPS por WinSCP o `scp`:** Suba `gestion_operativa.dump`, `roles_aplicacion.sql` y `SHA256SUMS_BD` a `/home/opsadmin/migracion-bd/` (créelo antes o vía `scp`):
   ```powershell
   ssh -i "$env:USERPROFILE\.ssh\id_ed25519_losandes" opsadmin@<IP_PUBLICA_VPS> "mkdir -p /home/opsadmin/migracion-bd && chmod 0700 /home/opsadmin/migracion-bd"
   scp -i "$env:USERPROFILE\.ssh\id_ed25519_losandes" `
     "$dirExp\gestion_operativa.dump" `
     "$dirExp\roles_aplicacion.sql" `
     "$dirExp\SHA256SUMS_BD" `
     "opsadmin@<IP_PUBLICA_VPS>:/home/opsadmin/migracion-bd/"
   ```
7. **Paso 7 (VPS) — Verificar integridad `SHA-256` en el servidor destino:**
   ```bash
   cd /home/opsadmin/migracion-bd
   sha256sum -c SHA256SUMS_BD
   ```
8. **Paso 8 (VPS) — Confirmar que el volcado es legible estructuralmente con `pg_restore --list`:**
   ```bash
   sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
     --project-directory /opt/losandes/current \
     --env-file /etc/losandes/production.env \
     -f /opt/losandes/current/compose.production.yml \
     exec -T base-datos pg_restore --list < /home/opsadmin/migracion-bd/gestion_operativa.dump | head -n 30
   ```
9. **Paso 9 (VPS) — Aplicar los roles globales exportados (`roles_aplicacion.sql`) en el clúster PostgreSQL 17 del VPS:**
   ```bash
   sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
     --project-directory /opt/losandes/current \
     --env-file /etc/losandes/production.env \
     -f /opt/losandes/current/compose.production.yml \
     exec -T base-datos psql -X -v ON_ERROR_STOP=1 -U administrador_bd -d postgres < /home/opsadmin/migracion-bd/roles_aplicacion.sql
   ```
10. **Paso 10 (VPS) — Asegurar que la base `gestion_operativa` está limpia y lista para restauración en UTF-8 (`INC-26`):**
    > [!IMPORTANT]
    > `DROP DATABASE` y `CREATE DATABASE` **deben pasarse en dos flags `-c` separados** (o líneas independientes por stdin), ya que en un único `-c "..."` `psql` los ejecuta dentro de una transacción y PostgreSQL los rechaza (`cannot run inside a transaction block`).
    ```bash
    sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
      --project-directory /opt/losandes/current \
      --env-file /etc/losandes/production.env \
      -f /opt/losandes/current/compose.production.yml \
      exec -T base-datos psql -X -v ON_ERROR_STOP=1 -U administrador_bd -d postgres \
      -c "DROP DATABASE IF EXISTS gestion_operativa WITH (FORCE);" \
      -c "CREATE DATABASE gestion_operativa OWNER administrador_bd ENCODING 'UTF8';"
    ```
11. **Paso 11 (VPS) — Restaurar íntegramente `gestion_operativa.dump` con `--exit-on-error`:**
    ```bash
    sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
      --project-directory /opt/losandes/current \
      --env-file /etc/losandes/production.env \
      -f /opt/losandes/current/compose.production.yml \
      exec -T base-datos pg_restore -U administrador_bd -d gestion_operativa --exit-on-error < /home/opsadmin/migracion-bd/gestion_operativa.dump
    ```
12. **Paso 12 (VPS) — Actualizar estadísticas del optimizador (`ANALYZE`) y confirmar herencia PG 17:**
    ```bash
    sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
      --project-directory /opt/losandes/current \
      --env-file /etc/losandes/production.env \
      -f /opt/losandes/current/compose.production.yml \
      exec -T base-datos psql -X -v ON_ERROR_STOP=1 -U administrador_bd -d gestion_operativa -c "
        ANALYZE;
        \du
      "
    ```
13. **Paso 13 (VPS) — Generar y fijar contraseñas NUEVAS exclusivas de producción para `conexion_autenticacion` y `conexion_operativa` (`CHK-028`):** Jamás conserve en producción las claves locales de desarrollo. Genere dos claves aleatorias distintas en terminal (anótelas de forma segura para la Fase J y bóveda offline) y aplíquelas con `ALTER ROLE`:
    ```bash
    openssl rand -hex 24
    openssl rand -hex 24
    ```
    Ejecute `psql` de forma interactiva para usar `\password` (evita dejar contraseñas en el historial bash):
    ```bash
    sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
      --project-directory /opt/losandes/current \
      --env-file /etc/losandes/production.env \
      -f /opt/losandes/current/compose.production.yml \
      exec base-datos psql -X -U administrador_bd -d gestion_operativa
    ```
    Dentro de `psql`:
    ```sql
    \password conexion_autenticacion
    \password conexion_operativa
    \q
    ```
14. **Paso 14 (VPS) — Reconciliación de migraciones `01`–`15`, políticas RLS `auth_*` y conteos de negocio (`CHK-031`, `CHK-033`, `CHK-034`):**
    ```bash
    sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
      --project-directory /opt/losandes/current \
      --env-file /etc/losandes/production.env \
      -f /opt/losandes/current/compose.production.yml \
      exec -T base-datos psql -X -v ON_ERROR_STOP=1 -U administrador_bd -d gestion_operativa -c "
        SELECT count(*) AS migraciones_aplicadas FROM control_migraciones.aplicadas;
        SELECT estado, COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario GROUP BY 1 ORDER BY 1;
        SELECT COUNT(*) AS usuarios FROM seguridad.usuarios;
        SELECT COUNT(*) AS expedientes_m06 FROM operacion.expedientes_documentales;
        SELECT proveedor, habilitado, estado_conexion FROM operacion.configuraciones_ia_organizacion ORDER BY proveedor;
        SELECT schemaname, tablename, policyname FROM pg_policies WHERE policyname LIKE 'auth_%' ORDER BY tablename, policyname;
      "
    ```
15. **Paso 15 (VPS) — Verificar ausencia de ejecución accidental de propuestas `16` y `17` (`CHK-029`):** Confirme que no existen tablas ajenas al modelo `01`–`15` y recuerde que en Escenario B **no** se ejecuta `aplicar-migraciones.py`.
16. **Paso 16 (VPS y Windows) — Limpiar los volcados temporales sin cifrar de `/home/opsadmin/migracion-bd` una vez verificada la restauración y completado el primer respaldo oficial:**
    ```bash
    shred -u /home/opsadmin/migracion-bd/* 2>/dev/null || rm -f /home/opsadmin/migracion-bd/*
    rmdir /home/opsadmin/migracion-bd
    ```
    *(Nota: realice esta limpieza después de verificar el arranque completo en Fase P o muévalos a una bóveda cifrada).*

**Explicación:** El Escenario B traslada una copia exacta a nivel lógico (`pg_dump -Fc`) junto con los roles globales (`pg_dumpall --roles-only` filtrado), conservando las 15 migraciones ya registradas, los permisos RLS de autenticación (`auth_*`), los usuarios reales con hashes `Argon2id`, los `465` registros de estiba, la auditoría y las configuraciones cifradas Multi-IA. El paso 13 elimina por completo el uso de credenciales por defecto de desarrollo.

**Resultado esperado:** `sha256sum -c` devuelve `OK`; `pg_restore` termina sin errores (`Exit 0`); los conteos reflejan `15` migraciones aplicadas, `465` asignaciones (`136` activo, `296` liberado, `33` reubicado), `Google Gemini` (u otros) en `estado_conexion = 'validado'` y políticas `auth_*` presentes.

**Comprobación:**
```bash
sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
  --project-directory /opt/losandes/current \
  --env-file /etc/losandes/production.env \
  -f /opt/losandes/current/compose.production.yml \
  exec -T base-datos psql -X -At -U administrador_bd -d gestion_operativa -c \
  "SELECT pg_size_pretty(pg_database_size('gestion_operativa'));"
```

**Si falla:**
- *Error `role ... already exists` en Paso 9:* Ignore solo si el rol ya existía, o revise `roles_aplicacion.sql` asegurando que no incluya `CREATE ROLE administrador_bd` ni `postgres`.
- *Error en `pg_restore`:* Revise que la base `gestion_operativa` fue recreada limpia en Paso 10 y que las extensiones (`btree_gist` solo si provenía de M18) estén disponibles en `postgres:17-bookworm`.

**Criterio para continuar:** Base `gestion_operativa` restaurada íntegramente con conteos validados y claves de `conexion_autenticacion` / `conexion_operativa` cambiadas en PostgreSQL.

---

#### Procedimiento I.3 — Escenario A (Alternativa Solo si Se Inicia Base de Datos Completamente Nueva desde Cero)

> [!WARNING]
> **Ejecute el Procedimiento I.3 únicamente si NO migra la base empresarial existente (Escenario B).** Si ya ejecutó el Escenario B (Procedimiento I.2), **omita por completo el Procedimiento I.3**.

**Objetivo:** Inicializar una base `gestion_operativa` nueva desde cero aplicando las migraciones `01`–`15` siguiendo exactamente el orden real comprobado en laboratorio `sgo-vps-lab` (`INC-21` y `CHK-027`), sin alterar `Base_Datos_Gestion_Operativa_v06/manifiesto.json`.

**Dónde ejecutar:** En el **VPS Linux remoto** como `opsadmin` usando `sudo`.

**Requisitos previos:** Procedimiento I.1 completado sobre `/opt/losandes/shared/postgresql` vacío; paquete instalado en `/opt/losandes/current/migraciones/`.

**Procedimiento:**
1. **Paso A.1 — Instalar dependencias Python para inicialización de administrador (`argon2-cffi`) en entorno temporal o usar contenedor Python:**
   ```bash
   sudo apt-get install -y python3-venv
   python3 -m venv /tmp/sgo-init-venv
   /tmp/sgo-init-venv/bin/pip install --no-cache-dir -r /opt/losandes/current/migraciones/requisitos-administracion.txt
   ```
2. **Paso A.2 — Aplicar Etapa `01` (`--hasta 1`) vía `psql` dentro de `base-datos`:** Como `aplicar-migraciones.py --docker` busca `compose.yaml` local, en el VPS exportamos `PGHOST`/`PGPASSWORD` temporalmente dentro de `base-datos` o invocamos `aplicar-migraciones.py` canalizando hacia `docker compose exec -T base-datos psql` mediante el mismo flujo que ejecuta `aplicar-migraciones.py`, o ejecutamos con un `docker compose` wrapper / `python3` directamente conectado vía red o dentro del contenedor. La forma más limpia y sin exponer puertos de `base-datos` al host es ejecutar un contenedor efímero Python/libpq o inyectar el SQL generado por Python hacia `docker compose exec -T base-datos`:
   ```bash
   cd /opt/losandes/current/migraciones
   # Verificar Etapa 01 antes de aplicar
   sha256sum base-datos/migraciones/20261005185116_01_identidad.sql
   ```
   Ejecute la Etapa `01` usando una transacción atómica idéntica a `aplicar-migraciones.py`:
   ```bash
   python3 - <<'PY' | sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose --project-directory /opt/losandes/current --env-file /etc/losandes/production.env -f /opt/losandes/current/compose.production.yml exec -T base-datos psql -X -v ON_ERROR_STOP=1 -U administrador_bd -d gestion_operativa
   from pathlib import Path
   import hashlib, json
   raiz = Path('/opt/losandes/current/migraciones')
   entrada = json.loads((raiz / 'manifiesto.json').read_text())[0]
   ruta = raiz / entrada['archivo']
   contenido = ruta.read_bytes()
   huella = hashlib.sha256(contenido).hexdigest()
   assert huella == entrada['huella_sha256'], f"Mismatch {ruta.name}"
   print("\\set ON_ERROR_STOP on")
   print("BEGIN;")
   print("SET LOCAL lock_timeout='10s';")
   print("SELECT pg_advisory_xact_lock(hashtextextended('gestion_operativa_migraciones',0));")
   print("CREATE SCHEMA IF NOT EXISTS control_migraciones;")
   print("REVOKE ALL ON SCHEMA control_migraciones FROM PUBLIC;")
   print("CREATE TABLE IF NOT EXISTS control_migraciones.aplicadas(nombre text PRIMARY KEY,huella_sha256 text NOT NULL,fecha_aplicacion timestamptz NOT NULL DEFAULT now());")
   print(contenido.decode('utf-8'))
   print(f"INSERT INTO control_migraciones.aplicadas(nombre,huella_sha256) VALUES('{ruta.name}','{huella}') ON CONFLICT (nombre) DO NOTHING;")
   print("COMMIT;")
   PY
   ```
3. **Paso A.3 — Crear roles de conexión (`configurar-conexiones.sql`) ANTES de las Etapas `10` y `14` (`INC-21`):**
   ```bash
   sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
     --project-directory /opt/losandes/current \
     --env-file /etc/losandes/production.env \
     -f /opt/losandes/current/compose.production.yml \
     exec base-datos psql -X -U administrador_bd -d gestion_operativa
   ```
   Ejecute dentro de `psql` (tomado de `configurar-conexiones.sql` + herencia PostgreSQL 17 requerida porque `DatabaseProvider.ejecutarOperativo()` no invoca `SET ROLE`):
   ```sql
   \set ON_ERROR_STOP on
   BEGIN;
   CREATE ROLE conexion_operativa LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
   CREATE ROLE conexion_autenticacion LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS;
   GRANT ejecucion_operativa TO conexion_operativa WITH INHERIT TRUE;
   GRANT ejecucion_autenticacion TO conexion_autenticacion;
   REVOKE CREATE ON SCHEMA public FROM PUBLIC;
   COMMIT;
   \password conexion_operativa
   \password conexion_autenticacion
   \q
   ```
   *(Anote las contraseñas asignadas para la Fase J).*
4. **Paso A.4 — Aplicar Etapas `02` a `14` (`--hasta 14`):**
   ```bash
   python3 - <<'PY' | sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose --project-directory /opt/losandes/current --env-file /etc/losandes/production.env -f /opt/losandes/current/compose.production.yml exec -T base-datos psql -X -v ON_ERROR_STOP=1 -U administrador_bd -d gestion_operativa
   from pathlib import Path
   import hashlib, json
   raiz = Path('/opt/losandes/current/migraciones')
   manifiesto = json.loads((raiz / 'manifiesto.json').read_text())
   print("\\set ON_ERROR_STOP on")
   print("BEGIN;")
   print("SET LOCAL lock_timeout='10s';")
   print("SELECT pg_advisory_xact_lock(hashtextextended('gestion_operativa_migraciones',0));")
   for entrada in manifiesto[1:14]:
       ruta = raiz / entrada['archivo']
       contenido = ruta.read_bytes()
       huella = hashlib.sha256(contenido).hexdigest()
       if huella != entrada['huella_sha256']:
           raise SystemExit(f"Huella invalida en {ruta.name}")
       print(f"SELECT EXISTS(SELECT 1 FROM control_migraciones.aplicadas WHERE nombre='{ruta.name}') AS aplicada \\gset")
       print("\\if :aplicada")
       print(f"\\echo Migracion ya aplicada {ruta.name}")
       print("\\else")
       print(contenido.decode('utf-8'))
       print(f"INSERT INTO control_migraciones.aplicadas(nombre,huella_sha256) VALUES('{ruta.name}','{huella}');")
       print("\\endif")
   print("COMMIT;")
   PY
   ```
5. **Paso A.5 — Verificar huella `SHA-256` real de Etapa `15` y aplicarla vía `psql` en transacción única (`INC-21` / `HAL-062`):** La Etapa `15` (`20261109020000_15_documentos_salida_y_estados_logisticos.sql`) posee una discrepancia histórica preexistente frente a `manifiesto.json` (`7d8b3633...` en el manifiesto vs huella real verificada `e79de57e734bbbf87a15758f3c8dcd9ffd042d6f9ef7ac85cabf63a8daf42e98`). **Sin modificar `manifiesto.json`**, verifique su huella real y aplíquela en transacción única:
   ```bash
   sha256sum /opt/losandes/current/migraciones/base-datos/migraciones/20261109020000_15_documentos_salida_y_estados_logisticos.sql
   ```
   Confirme que imprime exactamente `e79de57e734bbbf87a15758f3c8dcd9ffd042d6f9ef7ac85cabf63a8daf42e98`, y ejecute:
   ```bash
   {
     echo "BEGIN;"
     echo "SET LOCAL lock_timeout='10s';"
     cat /opt/losandes/current/migraciones/base-datos/migraciones/20261109020000_15_documentos_salida_y_estados_logisticos.sql
     echo "INSERT INTO control_migraciones.aplicadas(nombre,huella_sha256) VALUES('20261109020000_15_documentos_salida_y_estados_logisticos.sql','e79de57e734bbbf87a15758f3c8dcd9ffd042d6f9ef7ac85cabf63a8daf42e98') ON CONFLICT (nombre) DO NOTHING;"
     echo "COMMIT;"
   } | sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
       --project-directory /opt/losandes/current \
       --env-file /etc/losandes/production.env \
       -f /opt/losandes/current/compose.production.yml \
       exec -T base-datos psql -X -v ON_ERROR_STOP=1 -U administrador_bd -d gestion_operativa
   ```
6. **Paso A.6 — Otorgar permisos `SELECT` y políticas RLS de lectura para `ejecucion_autenticacion` (`INC-21`):** Necesario en BD nueva para que `AutenticacionRepositorio` consulte membresías, roles y organización activa al iniciar sesión:
   ```bash
   sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
     --project-directory /opt/losandes/current \
     --env-file /etc/losandes/production.env \
     -f /opt/losandes/current/compose.production.yml \
     exec -T base-datos psql -X -v ON_ERROR_STOP=1 -U administrador_bd -d gestion_operativa <<'SQL'
   BEGIN;
   GRANT USAGE ON SCHEMA operacion TO ejecucion_autenticacion;
   GRANT SELECT ON seguridad.membresias, seguridad.roles, seguridad.roles_membresias, seguridad.permisos_roles TO ejecucion_autenticacion;
   GRANT SELECT ON operacion.organizaciones TO ejecucion_autenticacion;

   DROP POLICY IF EXISTS auth_membresias_sel ON seguridad.membresias;
   CREATE POLICY auth_membresias_sel ON seguridad.membresias FOR SELECT TO ejecucion_autenticacion USING (true);

   DROP POLICY IF EXISTS auth_roles_sel ON seguridad.roles;
   CREATE POLICY auth_roles_sel ON seguridad.roles FOR SELECT TO ejecucion_autenticacion USING (true);

   DROP POLICY IF EXISTS auth_roles_mem_sel ON seguridad.roles_membresias;
   CREATE POLICY auth_roles_mem_sel ON seguridad.roles_membresias FOR SELECT TO ejecucion_autenticacion USING (true);

   DROP POLICY IF EXISTS auth_permisos_sel ON seguridad.permisos_roles;
   CREATE POLICY auth_permisos_sel ON seguridad.permisos_roles FOR SELECT TO ejecucion_autenticacion USING (true);

   DROP POLICY IF EXISTS auth_org_sel ON operacion.organizaciones;
   CREATE POLICY auth_org_sel ON operacion.organizaciones FOR SELECT TO ejecucion_autenticacion USING (true);
   COMMIT;
   SQL
   ```
7. **Paso A.7 — Alta única de administrador real y organización:** Use un script temporal en `/tmp/sgo-init-admin.py` ejecutado interactivamente en terminal para generar el SQL parametrizado con hash `Argon2id` en un archivo `0600` (evitando conflictos de `stdin`/`EOFError` o mezcla de prompts en tuberías) y aplicarlo con `psql`:
   ```bash
   cat <<'PY' > /tmp/sgo-init-admin.py
   import getpass, os, re, uuid
   from argon2 import PasswordHasher, Type

   correo = input('Correo real del administrador: ').strip().lower()
   nombre = input('Nombre completo real: ').strip()
   razon  = input('Razon social real: ').strip()
   ruc    = input('RUC real (11 digitos): ').strip()
   if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', correo) or not nombre or not razon or not re.fullmatch(r'\d{11}', ruc):
       raise SystemExit('Datos incompletos o formato no valido.')
   p1 = getpass.getpass('Contrasena personal (15 a 128 caracteres): ')
   p2 = getpass.getpass('Repita la contrasena: ')
   if not 15 <= len(p1) <= 128 or p1 != p2:
       raise SystemExit('Longitud invalida o contrasenas distintas.')
   huella = PasswordHasher(time_cost=3, memory_cost=65536, parallelism=1, type=Type.ID).hash(p1)
   del p1, p2
   u, o, r = str(uuid.uuid4()), str(uuid.uuid4()), str(uuid.uuid4())
   lit = lambda v: "'" + v.replace("'", "''") + "'"
   lineas = [
       "BEGIN;",
       "SET LOCAL standard_conforming_strings=on;",
       "SELECT pg_advisory_xact_lock(hashtextextended('alta_inicial_administracion',0));",
       "DO $$ BEGIN IF EXISTS(SELECT 1 FROM seguridad.usuarios) OR EXISTS(SELECT 1 FROM operacion.organizaciones) THEN RAISE EXCEPTION 'Administracion inicial ya existe'; END IF; END $$;",
       f"INSERT INTO seguridad.usuarios(id,correo,nombre_completo) VALUES({lit(u)},{lit(correo)},{lit(nombre)});",
       f"INSERT INTO seguridad.credenciales_locales(usuario_id,hash_contrasena) VALUES({lit(u)},{lit(huella)});",
       f"INSERT INTO operacion.organizaciones(id,razon_social,ruc) VALUES({lit(o)},{lit(razon)},{lit(ruc)});",
       f"INSERT INTO seguridad.membresias(organizacion_id,usuario_id,nombre_visible) VALUES({lit(o)},{lit(u)},{lit(nombre)});",
       f"INSERT INTO seguridad.roles(id,organizacion_id,nombre) VALUES({lit(r)},{lit(o)},'Administracion');",
       f"INSERT INTO seguridad.roles_membresias(organizacion_id,usuario_id,rol_id) VALUES({lit(o)},{lit(u)},{lit(r)});",
       f"INSERT INTO seguridad.permisos_roles(organizacion_id,rol_id,modulo,accion,alcance) SELECT {lit(o)},{lit(r)},modulo,accion,'todos' FROM unnest(ARRAY['transversal','M00','M01','M02','M03','M04','M05','M06']) modulo CROSS JOIN unnest(ARRAY['consultar','escribir','aprobar','contabilizar','publicar','configurar','exportar']) accion;",
       "COMMIT;",
   ]
   fd = os.open('/tmp/sgo-init-admin.sql', os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
   with os.fdopen(fd, 'w', encoding='utf-8') as f:
       f.write('\n'.join(lineas) + '\n')
   PY
   chmod 0700 /tmp/sgo-init-admin.py
   /tmp/sgo-init-venv/bin/python /tmp/sgo-init-admin.py
   sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose --project-directory /opt/losandes/current --env-file /etc/losandes/production.env -f /opt/losandes/current/compose.production.yml exec -T base-datos psql -X -q -v ON_ERROR_STOP=1 -U administrador_bd -d gestion_operativa < /tmp/sgo-init-admin.sql
   rm -rf /tmp/sgo-init-admin.py /tmp/sgo-init-admin.sql /tmp/sgo-init-venv
   ```
   *(Recuerde también que `propuestas_migracion/20261118_16_propuesta_multi_ia_espacial_v09.sql` y `20261120_17_propuesta_proveedores_universales_hal077.sql` **NO se ejecutan**).*

**Explicación:** Este flujo resuelve de raíz los tres bloqueos reales detectados en laboratorio (`INC-21`): la referencia a `conexion_operativa` en Etapas `10` y `14`, la herencia explícita requerida en PostgreSQL 17 cuando `DatabaseProvider.ejecutarOperativo()` no llama a `SET ROLE`, las políticas `auth_*` faltantes en Etapa `01` para `ejecucion_autenticacion`, y la huella verificada `e79de57e...` de Etapa `15` sin alterar `manifiesto.json`.

**Resultado esperado:** `control_migraciones.aplicadas` tiene `15` filas (`01` a `15`), los roles tienen `INHERIT` correcto, existe exactamente `1` organización y `1` usuario `Administracion` real, y el contenedor `api` podrá iniciar sesión y ejecutar `ProcesadorOutboxService` sin errores `42501`.

**Comprobación:**
```bash
sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
  --project-directory /opt/losandes/current \
  --env-file /etc/losandes/production.env \
  -f /opt/losandes/current/compose.production.yml \
  exec -T base-datos psql -X -U administrador_bd -d gestion_operativa -c \
  "SELECT count(*) AS migraciones FROM control_migraciones.aplicadas; SELECT rolname, rolinherit FROM pg_roles WHERE rolname LIKE 'conexion_%';"
```

**Si falla:**
- *Error `role "conexion_operativa" does not exist` en Etapa 10/14:* No ejecutó `configurar-conexiones.sql` después de Etapa 01. Reingrese y créelo antes de reintentar `02`–`14`.
- *Error `42501 permission denied`:* Verifique Paso A.3 (`WITH INHERIT TRUE`) y Paso A.6 (`auth_*`).

**Criterio para continuar:** `15` migraciones aplicadas y cuenta administradora real creada.

---

#### Procedimiento I.4 — (Opcional y Solo Con Autorización Expresa) Migración 18 (`10 × 10 cm`)

> [!CAUTION]
> **NO ejecute este procedimiento salvo autorización expresa del responsable** tras validar [PROCEDIMIENTO_DESPLIEGUE_MIGRACION_18.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/PROCEDIMIENTO_DESPLIEGUE_MIGRACION_18.md). `DatabaseProvider.soportaMascaraSubceldas()` detecta dinámicamente la presencia de `mascara_subceldas`, por lo que `canvas-v11-hal078.2` funciona perfectamente tanto con etapas `01`–`15` como con la Migración 18 aplicada.

**Objetivo:** Habilitar la persistencia submétrica de `10 × 10 cm` (`mascara_subceldas`, `resolucion_cm`, `btree_gist`, `intarray`, `EXCLUDE USING gist` y trigger anti-solapamiento) tras respaldo verificado.

**Dónde ejecutar:** En el **VPS Linux remoto** como `opsadmin` usando `sudo`.

**Requisitos previos:** Autorización expresa del responsable, Escenario B o A completado, respaldo previo generado y `api` detenida.

**Procedimiento:**
1. Verifique la suma `SHA-256` del script oficial de Migración 18:
   ```bash
   sha256sum /opt/losandes/current/migraciones/propuestas_migracion/20261127_18_microceldas_10cm_persistencia_hal078.sql
   ```
   Debe coincidir exactamente con `03c93101259900dab659b31fbf8f7bf6d7b8c24ddcfd72a1747bc99ae694c22e`.
2. Verifique cero duplicados activos por celda y disponibilidad de extensiones:
   ```bash
   sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
     --project-directory /opt/losandes/current \
     --env-file /etc/losandes/production.env \
     -f /opt/losandes/current/compose.production.yml \
     exec -T base-datos psql -X -v ON_ERROR_STOP=1 -U administrador_bd -d gestion_operativa -c "
       SELECT organizacion_id, almacen_id, nivel_edificio_id, fila, columna, COUNT(*)
       FROM operacion.asignaciones_cuadrantes_inventario WHERE estado = 'activo'
       GROUP BY 1,2,3,4,5 HAVING COUNT(*) > 1;
       SELECT name FROM pg_available_extensions WHERE name IN ('btree_gist','intarray');
     "
   ```
3. Aplique el script directamente con `psql` (ya incluye `BEGIN; ... COMMIT;`) estableciendo `lock_timeout = '10s'`:
   ```bash
   sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
     --project-directory /opt/losandes/current \
     --env-file /etc/losandes/production.env \
     -f /opt/losandes/current/compose.production.yml \
     exec -T base-datos psql -X -v ON_ERROR_STOP=1 -v lock_timeout=10s -U administrador_bd -d gestion_operativa \
     < /opt/losandes/current/migraciones/propuestas_migracion/20261127_18_microceldas_10cm_persistencia_hal078.sql
   ```

**Explicación:** La Migración 18 añade soporte nativo `10 × 10 cm` manteniendo los históricos de `50 × 50 cm` con `resolucion_cm = 50` y `mascara_subceldas = 33554431`. Su script de reversión (`SHA-256 = fa4eded2fd351d39978e96f847350af129428acceaf0892ee5bb62b14a638767`) incorpora la salvaguarda **`ROLLBACK_BLOQUEADO_DATOS_10CM`** para abortar automáticamente si ya existen registros de `10 cm`, evitando inflación falsa de área (`0,01 m²` -> `0,25 m²`).

**Resultado esperado:** `ALTER TABLE`, `CREATE EXTENSION`, `EXCLUDE USING gist` (`asignaciones_cuadrantes_no_solapamiento_excl`) y trigger `trg_validar_no_solapamiento_subceldas` aplicados en una transacción atómica sin errores.

**Comprobación:**
```bash
sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
  --project-directory /opt/losandes/current \
  --env-file /etc/losandes/production.env \
  -f /opt/losandes/current/compose.production.yml \
  exec -T base-datos psql -X -U administrador_bd -d gestion_operativa -c "
    SELECT estado, resolucion_cm, mascara_subceldas, COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario GROUP BY 1,2,3 ORDER BY 1,2;
    SELECT has_function_privilege('ejecucion_operativa', 'operacion.mascara_a_indices_subceldas(integer)', 'EXECUTE') AS op_exec;
  "
```

**Si falla:** `psql -v ON_ERROR_STOP=1` revierte toda la transacción automáticamente. Revise el error (duplicados activos o `lock_timeout`) y no avance hasta corregirlo.

**Criterio para continuar:** Si se aplicó M18, `op_exec = t` y conteos intactos (`465` = `136/296/33` en Escenario B); si no fue autorizada, omitida limpiamente.

---

#### Procedimiento I.5 — Traslado de Documentos Privados (`59.37 MB`) y Llave Maestra Multi-IA

**Objetivo:** Transferir los archivos físicos existentes desde Windows hacia `/opt/losandes/shared/documentos` preservando las `7` subcarpetas operativas y permisos `10001:10001`, e instalar la llave maestra exacta (`llave-maestra-ia.txt`) que permite descifrar las API keys guardadas en BD (`Escenario B`) o generar una nueva (`Escenario A`).

**Dónde ejecutar:** **Paso 1** en PC Windows; **Pasos 2 a 4** en el **VPS Linux remoto**.

**Requisitos previos:** Fases F y H completadas, y Escenario B (o A) finalizado.

**Procedimiento:**
1. **En Windows (PowerShell):** Empaquete la carpeta local de almacenamiento privado (`Base_Datos_Gestion_Operativa_v06\datos\archivos`, `59.37 MB`) con su `SHA-256` y envíela al VPS junto con la llave maestra vigente (si migra `Escenario B`, use **exactamente** `Base_Datos_Gestion_Operativa_v06\secretos\llave-maestra-ia.txt` para no perder descifrado de `Google Gemini`):
   ```powershell
   $dirDocsLocal = "d:\PY_LOSANDES_CONSOLIDADO\Base_Datos_Gestion_Operativa_v06\datos\archivos"
   $tmpDocsTar = "$env:TEMP\losandes-docs-inicial.tar.gz"
   tar -czf $tmpDocsTar -C $dirDocsLocal .
   $shaDocs = (Get-FileHash $tmpDocsTar -Algorithm SHA256).Hash.ToLowerInvariant()
   Write-Host "SHA-256 docs: $shaDocs"
   scp -i "$env:USERPROFILE\.ssh\id_ed25519_losandes" $tmpDocsTar "opsadmin@<IP_PUBLICA_VPS>:/home/opsadmin/losandes-docs-inicial.tar.gz"
   ```
   *(Para `llave-maestra-ia.txt` en Escenario B, transfiera de forma segura su contenido sin mostrarlo en pantalla ni guardarlo en carpetas públicas de `/tmp`; en `Escenario A`, puede generar una llave nueva directamente en el VPS).*
2. **En el VPS:** Verifique el hash `SHA-256` de `losandes-docs-inicial.tar.gz` comparándolo con `$shaDocs`, extraiga en `/opt/losandes/shared/documentos` y fije `uid=10001` (`sgoapi`):
   ```bash
   sha256sum /home/opsadmin/losandes-docs-inicial.tar.gz
   sudo tar -xzf /home/opsadmin/losandes-docs-inicial.tar.gz -C /opt/losandes/shared/documentos
   sudo mkdir -p \
     /opt/losandes/shared/documentos/archivo-documental \
     /opt/losandes/shared/documentos/borradores-pdf \
     /opt/losandes/shared/documentos/documentos-deposito \
     /opt/losandes/shared/documentos/comprobantes-financieros \
     /opt/losandes/shared/documentos/evidencias-asistencia \
     /opt/losandes/shared/documentos/evidencias-acceso \
     /opt/losandes/shared/documentos/documentos-aduaneros
   sudo chown -R 10001:10001 /opt/losandes/shared/documentos
   sudo find /opt/losandes/shared/documentos -type d -exec chmod 0750 {} \;
   sudo find /opt/losandes/shared/documentos -type f -exec chmod 0640 {} \;
   rm -f /home/opsadmin/losandes-docs-inicial.tar.gz
   ```
3. Instale `/etc/losandes/secrets/llave-maestra-ia.txt`:
   - **Ruta absoluta:** `/etc/losandes/secrets/llave-maestra-ia.txt`
   - **Si es Escenario B (llave existente):** Abra el archivo con `sudo nano /etc/losandes/secrets/llave-maestra-ia.txt`, pegue la cadena exacta (>= 16 caracteres) de su archivo `secretos/llave-maestra-ia.txt` sin saltos de línea extra, y guarde (`Ctrl+O`, `Enter`, `Ctrl+X`).
   - **Si es Escenario A (BD nueva):** Genere una nueva de 64 caracteres hexadecimales:
     ```bash
     openssl rand -hex 32 | tr -d '\n' | sudo tee /etc/losandes/secrets/llave-maestra-ia.txt > /dev/null
     ```
   - **Permisos exactos obligatorios (grupo `10001` = `sgoapi` necesita lectura):**
     ```bash
     sudo chown root:10001 /etc/losandes/secrets/llave-maestra-ia.txt
     sudo chmod 0640 /etc/losandes/secrets/llave-maestra-ia.txt
     ```

**Explicación:** Docker monta `/etc/losandes/secrets/llave-maestra-ia.txt` en `/run/secrets/llave_maestra_ia` dentro del contenedor `api`. Como `api` ejecuta como `sgoapi` (`uid=10001`, `gid=10001`) con `cap_drop: ALL`, `0640` con grupo `10001` es indispensable para que `CifradoCredencialesUtil` lea la llave maestra manteniendo bloqueados a todos los demás usuarios del host (`INC-07`). Asimismo, `chown -R 10001:10001` en documentos garantiza la escritura y descarga privada en M00–M06 (`INC-13`).

**Resultado esperado:** Las `7` carpetas existen en `/opt/losandes/shared/documentos`, pesan ~`59.37 MB`, pertenecen a `10001:10001`, y `/etc/losandes/secrets/llave-maestra-ia.txt` tiene `>= 16` bytes y permisos `-rw-r----- root 10001`.

**Comprobación:**
```bash
sudo du -sh /opt/losandes/shared/documentos
sudo bash -c 'ls -ldn /opt/losandes/shared/documentos /opt/losandes/shared/documentos/* /etc/losandes/secrets/llave-maestra-ia.txt'
sudo wc -c /etc/losandes/secrets/llave-maestra-ia.txt
```

**Si falla:**
- *Conteo de bytes `< 16` en `llave-maestra-ia.txt`:* Vuelva a escribir la llave completa verificando que no quedó vacía.
- *Propietario `root:root` en documentos:* Reaplique `sudo chown -R 10001:10001 /opt/losandes/shared/documentos`.

**Criterio para continuar:** Almacenamiento documental migrado con permisos `10001:10001` y `llave-maestra-ia.txt` configurada con `0640 root:10001`.

---

### Fase J — Configuración de `/etc/losandes/production.env` y Secretos `/etc/losandes/secrets/*`

#### Procedimiento J.1 — Edición Completa de `/etc/losandes/production.env` y Custodia Offline de Secretos

**Objetivo:** Configurar de forma segura todas las variables productivas de `/etc/losandes/production.env` (`chmod 0600`), verificar la integridad de `/etc/losandes/secrets/*` y validar que `docker compose` resuelve la configuración sin errores ni valores residuales de desarrollo.

**Dónde ejecutar:** En el **VPS Linux remoto** como `opsadmin` usando `sudo`.

**Requisitos previos:** Fases H e I completadas (contraseñas reales de `administrador_bd`, `conexion_autenticacion` y `conexion_operativa` ya fijadas en PostgreSQL 17, y `/etc/losandes/secrets/llave-maestra-ia.txt` instalado).

**Procedimiento:**
1. Verifique los permisos previos de los secretos:
   ```bash
   sudo chown root:root /etc/losandes/secrets/contrasena-bd.txt
   sudo chmod 0600 /etc/losandes/secrets/contrasena-bd.txt
   sudo chown root:10001 /etc/losandes/secrets/llave-maestra-ia.txt
   sudo chmod 0640 /etc/losandes/secrets/llave-maestra-ia.txt
   ```
2. Abra `/etc/losandes/production.env` para edición:
   - **Ruta absoluta:** `/etc/losandes/production.env`
   - **Comando para abrir:**
     ```bash
     sudo nano /etc/losandes/production.env
     ```
   - **Contenido completo listo para copiar** *(reemplace los tres marcadores `<REEMPLAZAR_...>`)*:
     ```ini
     # ==============================================================================
     # Configuración de Producción — /etc/losandes/production.env
     # Sistema de Gestión Operativa — Los Andes de América
     # ==============================================================================

     # --- Entorno de ejecución API ---
     NODE_ENV=production
     PUERTO_API=4000
     WEB_ORIGEN=https://<REEMPLAZAR_DOMINIO_REAL>

     # --- PostgreSQL 17 (servicio base-datos en Docker Compose) ---
     POSTGRES_DB=gestion_operativa
     POSTGRES_USER=administrador_bd

     # --- Conexiones de la API hacia PostgreSQL (roles segregados RLS) ---
     BD_HOST=base-datos
     BD_PUERTO=5432
     BD_NOMBRE=gestion_operativa
     BD_USUARIO_AUTH=conexion_autenticacion
     BD_CONTRASENA_AUTH=<REEMPLAZAR_CONTRASENA_CONEXION_AUTENTICACION>
     BD_USUARIO_OPERATIVO=conexion_operativa
     BD_CONTRASENA_OPERATIVO=<REEMPLAZAR_CONTRASENA_CONEXION_OPERATIVA>

     # --- Almacenamiento privado de documentos ---
     RUTA_ALMACENAMIENTO_LOCAL=/var/lib/losandes/archivos

     # --- Cifrado Multi-IA (AES-256-GCM) y modo simulador ---
     SGO_IA_MASTER_KEY_FILE=/run/secrets/llave_maestra_ia
     SGO_IA_PREVIOUS_MASTER_KEY=
     SGO_PERMITIR_SIMULADOR_IA=false

     # --- Compilación Frontend Web (Next.js 15 build-arg) ---
     NEXT_PUBLIC_API_URL=/api/v1

     # --- Etiqueta de imágenes Docker desplegadas ---
     SGO_IMAGE_TAG=canvas-v11-hal078.2

     # --- Compilación en el propio VPS (Alternativa B) ---
     # En /opt/losandes/current usar SGO_SRC_ROOT=. ; desde clon Git local (deploy/) usar ..
     SGO_SRC_ROOT=.
     SGO_BUILD_MAX_OLD_SPACE_MB=2048
     SGO_GIT_REPO=https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO.git
     ```
   - **Marcadores a reemplazar obligatoriamente:**
     - `<REEMPLAZAR_DOMINIO_REAL>`: Dominio o subdominio HTTPS exacto sin barra final (ejemplo: `losandes-operaciones.ddns.net` o `erp.losandesdeamerica.com`).
     - `<REEMPLAZAR_CONTRASENA_CONEXION_AUTENTICACION>`: Clave exacta asignada a `conexion_autenticacion` en Fase I.
     - `<REEMPLAZAR_CONTRASENA_CONEXION_OPERATIVA>`: Clave exacta asignada a `conexion_operativa` en Fase I.
   - **Cómo guardar en `nano`:** Pulse `Ctrl+O`, `Enter`, y luego `Ctrl+X`.
   - **Permisos exactos:**
     ```bash
     sudo chown root:root /etc/losandes/production.env
     sudo chmod 0600 /etc/losandes/production.env
     ```
3. Valide la configuración consolidada de Docker Compose con la ruta absoluta `/etc/losandes/production.env`:
   ```bash
   sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
     --project-directory /opt/losandes/current \
     --env-file /etc/losandes/production.env \
     -f /opt/losandes/current/compose.production.yml \
     config -q
   ```
4. Verifique que no quedó ningún marcador `<REEMPLAZAR_` pendiente:
   ```bash
   sudo grep -n '<REEMPLAZAR_' /etc/losandes/production.env || echo "SIN_MARCADORES_PENDIENTES"
   ```
5. Respalde **fuera del VPS** (en gestor de contraseñas empresarial cifrado / bóveda offline de doble custodia) copias de `contrasena-bd.txt`, `llave-maestra-ia.txt`, `BD_CONTRASENA_AUTH` y `BD_CONTRASENA_OPERATIVO`.

##### Diccionario Técnico de Todas las Variables de `deploy/.env.example`

| Variable | Valor en Producción | Propósito Exacto y Efecto si Se Configura Mal |
|---|---|---|
| `NODE_ENV` | `production` | Activa `cookie.secure = true` en `AutenticacionController` (`HTTPS` obligatorio) y optimizaciones Express/NestJS. |
| `PUERTO_API` | `4000` | Puerto interno donde escucha NestJS en `127.0.0.1:4000`. |
| `WEB_ORIGEN` | `https://<dominio>` | Origen exacto permitido por `app.enableCors()` en `main.ts`. Si lleva barra `/` final o `http://`, el navegador bloquea todas las peticiones (`INC-05`). |
| `POSTGRES_DB` | `gestion_operativa` | Nombre de la base de datos inicializada en `base-datos`. |
| `POSTGRES_USER` | `administrador_bd` | Superusuario lógico del clúster PostgreSQL 17. |
| `BD_HOST` | `base-datos` | Nombre del servicio Docker en `red_interna_bd` (nunca `localhost` dentro de contenedor `api`). |
| `BD_PUERTO` | `5432` | Puerto interno del contenedor `base-datos` (en desarrollo local era `5433`, pero entre contenedores de `red_interna_bd` es `5432`). |
| `BD_NOMBRE` | `gestion_operativa` | Base de datos usada por ambos pools (`DatabaseProvider`). |
| `BD_USUARIO_AUTH` / `BD_CONTRASENA_AUTH` | `conexion_autenticacion` / `<secreto>` | Pool exclusivo para login/sesiones (`SET ROLE ejecucion_autenticacion`). |
| `BD_USUARIO_OPERATIVO` / `BD_CONTRASENA_OPERATIVO` | `conexion_operativa` / `<secreto>` | Pool exclusivo para operaciones de negocio sujetas a RLS (`INC-14`). |
| `RUTA_ALMACENAMIENTO_LOCAL` | `/var/lib/losandes/archivos` | Ruta dentro del contenedor `api` montada desde `/opt/losandes/shared/documentos`. |
| `SGO_IA_MASTER_KEY_FILE` | `/run/secrets/llave_maestra_ia` | Secreto montado por Docker Compose para cifrado/descifrado `AES-256-GCM` en `CifradoCredencialesUtil`. |
| `SGO_IA_PREVIOUS_MASTER_KEY` | *(vacío salvo rotación)* | Se rellena **temporalmente** solo durante la rotación controlada de llave maestra IA. |
| `SGO_PERMITIR_SIMULADOR_IA` | `false` | Debe permanecer en `false` en producción para no simular respuestas IA ficticias. |
| `NEXT_PUBLIC_API_URL` | `/api/v1` | Referencia documental del argumento usado en compilación Docker de `web`. |
| `SGO_IMAGE_TAG` | `canvas-v11-hal078.2` | Etiqueta de las imágenes `losandes/gestion-operativa-api` y `-web` desplegadas (`actualizar.sh` la actualiza automáticamente). |
| `SGO_SRC_ROOT` | `.` | Ruta base del código fuente para `docker compose build`. En `/opt/losandes/current` debe permanecer en `.`; en clon local dentro de `deploy/` vale `..`. |
| `SGO_BUILD_MAX_OLD_SPACE_MB` | `2048` | Tope `NODE_OPTIONS=--max-old-space-size` inyectado únicamente durante la fase `builder` para compilar `api`/`web` sin agotar RAM (`INC-22`). |
| `SGO_GIT_REPO` | `https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO.git` | URL del repositorio Git consultada por `actualizar.sh --ref` / `instalar.sh --git-repo`. |
| `SGO_COMPOSE_PROJECT`, `SGO_PORT_API`, `SGO_PORT_WEB`, `SGO_ENV_FILE`, `SGO_DATA_PG_DIR`, `SGO_DATA_DOCS_DIR`, `SGO_SECRET_DB_FILE`, `SGO_SECRET_IA_FILE` | *(comentadas por defecto)* | Variables parametrizables de `compose.production.yml` usadas en laboratorio aislado (`sgo-vps-lab`) o personalización de rutas. **Nota importante verificada en laboratorio:** Docker Compose resuelve rutas relativas en `env_file:` respecto a la carpeta donde está `compose.production.yml` (`deploy/`), razón por la cual en laboratorio se usa `SGO_ENV_FILE=.env.example` mientras en producción se usa la ruta absoluta `/etc/losandes/production.env`. |

**Explicación:** Separar `/etc/losandes/production.env` (`0600`) de `/opt/losandes/current` garantiza que las credenciales reales jamás residan dentro de carpetas de código ni en repositorios Git, y sobrevivan intactas a cualquier actualización o rollback de versión.

**Resultado esperado:** `docker compose ... config -q` termina con código `0` sin imprimir errores; `grep` confirma cero marcadores `<REEMPLAZAR_`; permisos `0600` y `0640` verificados.

**Comprobación:**
```bash
sudo ls -l /etc/losandes /etc/losandes/secrets
sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose --project-directory /opt/losandes/current --env-file /etc/losandes/production.env -f /opt/losandes/current/compose.production.yml config -q && echo "COMPOSE_VALIDO"
```

**Si falla:**
- *`env file ... not found` en `compose config`:* Verifique que pasó `--env-file /etc/losandes/production.env` y `SGO_ENV_FILE=/etc/losandes/production.env`.
- *Error de sintaxis en `.env`:* Evite espacios alrededor del signo `=` y saltos de línea CRLF (`sudo sed -i 's/\r$//' /etc/losandes/production.env`).

**Criterio para continuar:** `COMPOSE_VALIDO` confirmado, cero marcadores `<REEMPLAZAR_`, y copia offline de secretos resguardada fuera del VPS.

---

### Fase K — Configuración DNS con No-IP (o Dominio Propio) y Consideraciones ACME

#### Procedimiento K.1 — Alta y Validación de Resolución DNS hacia la IP Pública del VPS

**Objetivo:** Apuntar el nombre de dominio operativo (`<DOMINIO_REAL>`, por ejemplo `losandes-operaciones.ddns.net` o un subdominio propio `erp.<empresa>.com`) hacia la IPv4 pública del VPS antes de emitir el certificado TLS Let's Encrypt.

**Dónde ejecutar:** Panel web de **No-IP** (o registrador DNS) y pruebas de verificación desde **PC Windows** y **VPS Linux**.

**Requisitos previos:** Conocer `<IP_PUBLICA_VPS>` exacta y tener definida la propiedad `<DOMINIO_REAL>` coherente con `WEB_ORIGEN` en `/etc/losandes/production.env`.

**Procedimiento:**
1. Ingrese a su panel DNS de **No-IP** (`https://my.noip.com/`) o de su proveedor de dominio propio y cree/edite el registro **Tipo `A` (`IPv4`)**:
   - **Hostname:** `<REEMPLAZAR_SUBDOMINIO>` (ej. `losandes-operaciones` en `ddns.net` o `erp` en su dominio propio).
   - **IPv4 Address:** `<IP_PUBLICA_VPS>`.
   - **TTL:** `60` o `300` segundos (para propagación rápida).
2. **Evaluación de IP estática vs. DUC en Linux:**
   - La gran mayoría de VPS comerciales asignan una **IPv4 pública estática** que no cambia tras reinicios. En ese caso **NO necesita instalar el cliente DUC (`noip-duc`)** dentro del VPS (menos superficie de ataque y cero credenciales No-IP almacenadas en producción).
   - Únicamente si su proveedor VPS cambiara de IPv4 dinámicamente, instale el cliente oficial `noip-duc` siguiendo [No-IP Support](https://www.noip.com/support) en un usuario sin privilegios.
3. **Evaluación de cuota semanal de Let's Encrypt sobre `ddns.net` (`CHK-043` / `INC-11`):**
   - Let's Encrypt aplica límites de tasa por dominio registrable (ejemplo: `50` certificados por semana para el sufijo público compartido `ddns.net` si comparte límite entre usuarios o en periodos de alta demanda; aunque `ddns.net` figura en la *Public Suffix List*, ocasionalmente sufre saturaciones o bloqueos temporales de ACME).
   - Para una operación empresarial continua y libre de cuotas compartidas, se recomienda encarecidamente utilizar un **dominio propio de la empresa** (`erp.<empresa>.com`) apuntado por registro `A` al VPS.
4. Valide la propagación DNS desde **PC Windows** y desde el **VPS**:
   ```powershell
   # En PowerShell Windows
   Resolve-DnsName -Name "<DOMINIO_REAL>" -Type A
   ```
   ```bash
   # En VPS Linux (instalar dnsutils si no existe 'dig')
   sudo apt-get install -y dnsutils
   dig +short A <DOMINIO_REAL> @1.1.1.1
   dig +short A <DOMINIO_REAL> @8.8.8.8
   ```

**Explicación:** Let's Encrypt valida la propiedad del dominio mediante el desafío HTTP-01 conectándose al puerto `80/tcp` del servidor al que resuelve el registro `A` público. Si el DNS apunta a otra IP o aún propaga una IP anterior, Certbot fallará inmediatamente al intentar emitir el certificado.

**Resultado esperado:** Tanto `Resolve-DnsName` en Windows como `dig +short` en el VPS devuelven exactamente `<IP_PUBLICA_VPS>`.

**Comprobación:**
```bash
test "$(dig +short A <DOMINIO_REAL> @1.1.1.1 | head -n 1)" = "$(curl -4 -fsS https://ifconfig.me)" && echo "DNS_COINCIDE_CON_VPS"
```

**Si falla:**
- *`dig` devuelve vacío o una IP antigua:* Espere el tiempo TTL configurado (`1`–`5` minutos) o revise el registro `A` en No-IP / registrador DNS.
- *Error de cuota `too many certificates already issued for: ddns.net` al llegar a Fase M:* Cambie a un dominio propio de la empresa o use temporalmente otro subdominio disponible antes de emitir TLS.

**Criterio para continuar:** `DNS_COINCIDE_CON_VPS` confirmado desde resolvedores públicos (`1.1.1.1` / `8.8.8.8`) y desde Windows.

---

### Fases L y M — Proxy Inverso Nginx y Certificados TLS Let's Encrypt (Secuencia Real de 2 Pasos)

> [!IMPORTANT]
> **¿Por qué se despliega Nginx en 2 pasos reales?** El archivo completo [deploy/nginx/losandes.conf](file:///d:/PY_LOSANDES_CONSOLIDADO/deploy/nginx/losandes.conf) referencia `/etc/letsencrypt/live/<dominio>/fullchain.pem` y `privkey.pem`. Si copia el bloque `:443` antes de ejecutar Certbot, `nginx -t` fallará porque esos archivos TLS aún no existen en disco. La secuencia profesional de **2 pasos** resuelve ese huevo-y-gallina limpiamente sin desactivar validación TLS.

#### Procedimiento L.1 — Paso 1 de 2: Snippet de Seguridad, Vhost HTTP-01 Temporal y Emisión TLS con Certbot

**Objetivo:** Instalar `/etc/nginx/snippets/seguridad-losandes.conf`, levantar un bloque Nginx HTTP (`:80`) limpio únicamente para responder el desafío ACME HTTP-01 de Let's Encrypt y emitir el certificado TLS real mediante `certbot certonly --webroot`.

**Dónde ejecutar:** En el **VPS Linux remoto** como `opsadmin` usando `sudo`.

**Requisitos previos:** Fases G (Nginx + Certbot instalados), E.3 (puertos `80/tcp` y `443/tcp` abiertos en UFW) y K (DNS apuntando al VPS).

**Procedimiento:**
1. Cree el archivo de cabeceras de seguridad `/etc/nginx/snippets/seguridad-losandes.conf` (conservando HSTS comentado temporalmente hasta confirmar TLS estable):
   - **Ruta absoluta:** `/etc/nginx/snippets/seguridad-losandes.conf`
   - **Comando para crear/copiar desde el paquete instalado o editar:**
     ```bash
     sudo cp /opt/losandes/current/configuracion/nginx/snippets/seguridad-losandes.conf /etc/nginx/snippets/seguridad-losandes.conf
     sudo nano /etc/nginx/snippets/seguridad-losandes.conf
     ```
   - **Verifique contenido completo exacto:**
     ```nginx
     # ==============================================================================
     # Snippet de Seguridad HTTP — Sistema de Gestión Operativa Los Andes de América
     # Destino en VPS: /etc/nginx/snippets/seguridad-losandes.conf
     # ==============================================================================

     server_tokens off;

     add_header X-Content-Type-Options "nosniff" always;
     add_header X-Frame-Options "SAMEORIGIN" always;
     add_header Referrer-Policy "strict-origin-when-cross-origin" always;
     add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()" always;
     add_header X-Permitted-Cross-Domain-Policies "none" always;

     # Política compatible con Next.js 15 (hidratación inline), Canvas CAD V11 (data:/blob:)
     # y VisorPdfModal (iframe/object con URLs blob: de mismo origen).
     add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-src 'self' blob:; object-src 'self' blob:; worker-src 'self' blob:; media-src 'self' blob:; frame-ancestors 'self'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests;" always;

     # Activar HSTS únicamente después de comprobar HTTPS estable y renovación Certbot:
     # add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
     ```
   - **Cómo guardar en `nano`:** Pulse `Ctrl+O`, `Enter`, y luego `Ctrl+X`.
   - **Permisos:**
     ```bash
     sudo chmod 0644 /etc/nginx/snippets/seguridad-losandes.conf
     ```
2. Cree el archivo temporal HTTP-01 en `/etc/nginx/sites-available/losandes.conf` para permitir que Certbot valide el dominio por el puerto `80`:
   - **Ruta absoluta:** `/etc/nginx/sites-available/losandes.conf`
   - **Comando para abrir:**
     ```bash
     sudo nano /etc/nginx/sites-available/losandes.conf
     ```
   - **Contenido temporal Paso 1** *(reemplace `<REEMPLAZAR_DOMINIO_REAL>`)*:
     ```nginx
     server {
         listen 80;
         listen [::]:80;
         server_name <REEMPLAZAR_DOMINIO_REAL>;

         server_tokens off;

         location ^~ /.well-known/acme-challenge/ {
             root /var/www/certbot;
             default_type "text/plain";
             allow all;
             try_files $uri =404;
         }

         location / {
             default_type text/plain;
             return 200 "Los Andes de America — Inicializando TLS\n";
         }
     }
     ```
   - **Cómo guardar:** `Ctrl+O`, `Enter`, `Ctrl+X`.
   - **Permisos, enlace, desactivación del sitio por defecto, validación y recarga:**
     ```bash
     sudo chmod 0644 /etc/nginx/sites-available/losandes.conf
     sudo ln -sfn /etc/nginx/sites-available/losandes.conf /etc/nginx/sites-enabled/losandes.conf
     sudo rm -f /etc/nginx/sites-enabled/default
     sudo nginx -t
     sudo systemctl reload nginx
     ```
3. Emita el certificado TLS real con Let's Encrypt usando `--webroot` (reemplace `<REEMPLAZAR_DOMINIO_REAL>` y `<REEMPLAZAR_CORREO_ADMIN>`):
   ```bash
   sudo certbot certonly \
     --webroot \
     -w /var/www/certbot \
     -d <REEMPLAZAR_DOMINIO_REAL> \
     --email <REEMPLAZAR_CORREO_ADMIN> \
     --agree-tos \
     --no-eff-email
   ```

**Explicación:** Usar `certbot certonly --webroot` evita que Certbot reescriba automáticamente nuestros archivos Nginx de forma impredecible y nos permite conservar el control exacto de `losandes.conf` (cabeceras de seguridad, límites `55m`, rate-limit de login `10r/m` y buffers).

**Resultado esperado:** `nginx -t` muestra `syntax is ok` / `test is successful`; Certbot imprime `Successfully received certificate.` guardando los certificados en `/etc/letsencrypt/live/<REEMPLAZAR_DOMINIO_REAL>/`.

**Comprobación:**
```bash
sudo ls -la /etc/letsencrypt/live/<REEMPLAZAR_DOMINIO_REAL>/
sudo certbot certificates
```

**Si falla:**
- *`Timeout during connect (likely firewall problem)`:* Verifique `sudo ufw status` (puerto `80/tcp`), el firewall cloud externo del proveedor VPS y que `dig +short <DOMINIO_REAL>` apunte al VPS.
- *`404` en `.well-known/acme-challenge`:* Verifique permisos `0755` de `/var/www/certbot` y que `/etc/nginx/sites-enabled/default` fue eliminado.

**Criterio para continuar:** Archivos `fullchain.pem`, `privkey.pem` y `chain.pem` existentes en `/etc/letsencrypt/live/<REEMPLAZAR_DOMINIO_REAL>/`.

---

#### Procedimiento M.1 — Paso 2 de 2: Vhost HTTPS Productivo Completo, Renovación Automática y Activación HSTS

**Objetivo:** Instalar la configuración Nginx completa de producción (redirección `301` de HTTP a HTTPS, TLS 1.2/1.3, rate limiting `10r/m` en login, `client_max_body_size 55m` y proxy a `127.0.0.1:4000` / `127.0.0.1:3000`), probar la renovación automática (`certbot renew --dry-run`) y habilitar HSTS.

**Dónde ejecutar:** En el **VPS Linux remoto** como `opsadmin` usando `sudo`.

**Requisitos previos:** Procedimiento L.1 completado con certificado emitido.

**Procedimiento:**
1. Copie la plantilla oficial de `/opt/losandes/current/configuracion/nginx/losandes.conf` sobre `/etc/nginx/sites-available/losandes.conf` y reemplace `losandes-operaciones.ddns.net` por `<REEMPLAZAR_DOMINIO_REAL>` si usa un dominio distinto:
   - **Ruta absoluta:** `/etc/nginx/sites-available/losandes.conf`
   - **Comando para copiar y editar:**
     ```bash
     sudo cp /opt/losandes/current/configuracion/nginx/losandes.conf /etc/nginx/sites-available/losandes.conf
     sudo nano /etc/nginx/sites-available/losandes.conf
     ```
   - **Verifique todas las ocurrencias de dominio en `server_name` y en las 3 rutas `ssl_*`:**
     ```nginx
     server_name <REEMPLAZAR_DOMINIO_REAL>;
     ssl_certificate         /etc/letsencrypt/live/<REEMPLAZAR_DOMINIO_REAL>/fullchain.pem;
     ssl_certificate_key     /etc/letsencrypt/live/<REEMPLAZAR_DOMINIO_REAL>/privkey.pem;
     ssl_trusted_certificate /etc/letsencrypt/live/<REEMPLAZAR_DOMINIO_REAL>/chain.pem;
     ```
     *(Nota de versiones Nginx verificada en laboratorio: la directiva `listen 443 ssl http2;` funciona sin advertencias en **Nginx `1.22`** de Debian 12 y **Nginx `1.24`** de Ubuntu 24.04 LTS. En Nginx `1.25.1+`, como `nginx:stable-bookworm` `1.28.0`, emite solo un aviso informativo de deprecación recomendando `http2 on;` sin afectar el funcionamiento).*
   - **Cómo guardar:** `Ctrl+O`, `Enter`, `Ctrl+X`.
   - **Permisos, validación y recarga:**
     ```bash
     sudo chmod 0644 /etc/nginx/sites-available/losandes.conf
     sudo nginx -t
     sudo systemctl reload nginx
     ```
2. Configure un hook post-renovación limpio para que Certbot recargue Nginx automáticamente al renovar certificados cada ~60 días, y pruebe la simulación de renovación (`--dry-run`):
   ```bash
   sudo mkdir -p /etc/letsencrypt/renewal-hooks/deploy
   printf '#!/bin/sh\nsystemctl reload nginx\n' | sudo tee /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh > /dev/null
   sudo chmod 0755 /etc/letsencrypt/renewal-hooks/deploy/reload-nginx.sh

   sudo certbot renew --dry-run
   systemctl status certbot.timer --no-pager
   ```
3. **Activación de HSTS (`Strict-Transport-Security`):** Una vez que confirme que HTTPS (`:443`) y `certbot renew --dry-run` funcionan correctamente (también puede realizarse justo después del Paso 7 de la Fase P tras comprobar el candado TLS en navegador), descomente la última línea de `/etc/nginx/snippets/seguridad-losandes.conf`:
   - **Ruta absoluta:** `/etc/nginx/snippets/seguridad-losandes.conf`
   - **Comando:**
     ```bash
     sudo nano /etc/nginx/snippets/seguridad-losandes.conf
     ```
     Cambie:
     `# add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;`
     por:
     `add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;`
   - **Guardar:** `Ctrl+O`, `Enter`, `Ctrl+X`.
   - **Validar y recargar Nginx:**
     ```bash
     sudo nginx -t && sudo systemctl reload nginx
     ```
4. Active los jails de Fail2ban para Nginx ahora que Nginx ha creado sus bitácoras:
   ```bash
   sudo touch /var/log/nginx/access.log /var/log/nginx/error.log
   sudo sed -i '/^\[nginx-http-auth\]/,/^\[/{s/enabled  = false/enabled  = true/}' /etc/fail2ban/jail.local
   sudo sed -i '/^\[nginx-botsearch\]/,/^\[/{s/enabled  = false/enabled  = true/}' /etc/fail2ban/jail.local
   sudo fail2ban-client -t && sudo systemctl restart fail2ban
   sudo fail2ban-client status
   ```

**Explicación:** El vhost definitivo fuerza redirección `301` de `:80` a `:443`, manteniendo abierto únicamente `/.well-known/acme-challenge/` en HTTP para renovaciones futuras sin caída. Cada bloque `location` incluye explícitamente `/etc/nginx/snippets/seguridad-losandes.conf` porque en Nginx definir un `add_header` local (como `Cache-Control`) anula los `add_header` heredados del bloque `server` padre si no se re-incluyen.

**Resultado esperado:** `nginx -t` devuelve `syntax is ok` / `test is successful`; `certbot renew --dry-run` termina con `Congratulations, all simulated renewals succeeded`; `certbot.timer` está `active (waiting)`; redirección HTTP->HTTPS funciona (`301`).

**Comprobación:**
```bash
sudo nginx -t
curl -I "http://<REEMPLAZAR_DOMINIO_REAL>"
sudo certbot certificates | grep -E 'Certificate Name|Expiry Date|VALID'
```

**Si falla:**
- *Error `cannot load certificate` en `nginx -t`:* Verifique que las rutas en `ssl_certificate*` coinciden exactamente con el directorio listado por `sudo certbot certificates`.
- *Fallo en `certbot renew --dry-run`:* Revise `/var/log/letsencrypt/letsencrypt.log` y confirme que `location ^~ /.well-known/acme-challenge/` apunta a `/var/www/certbot`.

**Criterio para continuar:** `nginx -t` en verde, `certbot renew --dry-run` exitoso, `certbot.timer` activo y Fail2ban con jails Nginx habilitados.

---

### Fases N y O — Verificación de Seguridad OWASP en Aplicación Web y Contenedores Docker

#### Procedimiento N.1 — Verificación de Controles OWASP Web, CSP `blob:` y Endurecimiento de Contenedores

**Objetivo:** Verificar antes de la puesta en marcha que la configuración desplegada respeta los controles de seguridad de aplicación web (OWASP Top 10) y endurecimiento de ejecución de contenedores definidos para `LOSANDES_CONSOLIDADO`.

**Dónde ejecutar:** En el **VPS Linux remoto** como `opsadmin` usando `sudo` (inspección de configuraciones desplegadas).

**Requisitos previos:** Fases J y M completadas.

**Procedimiento:**
1. Verifique que `deploy/compose.production.yml` en `/opt/losandes/current/compose.production.yml` aplica todas las restricciones de contenedores:
   ```bash
   grep -nE '127\.0\.0\.1:|internal: true|cap_drop:|no-new-privileges|SGO_IA_MASTER_KEY_FILE|max-size:' /opt/losandes/current/compose.production.yml
   ```
2. Verifique la presencia exacta de la directiva CSP compatible con `VisorPdfModal` y `MotorCapasV11` en Nginx:
   ```bash
   grep -n "frame-src 'self' blob:" /etc/nginx/snippets/seguridad-losandes.conf
   grep -n "object-src 'self' blob:" /etc/nginx/snippets/seguridad-losandes.conf
   grep -n "client_max_body_size 55m" /etc/nginx/sites-available/losandes.conf
   grep -n "limit_req_zone" /etc/nginx/sites-available/losandes.conf
   ```
3. Confirme los parámetros críticos de seguridad en `/etc/losandes/production.env` sin imprimir secretos:
   ```bash
   sudo grep -E '^(NODE_ENV|WEB_ORIGEN|SGO_PERMITIR_SIMULADOR_IA|SGO_IA_MASTER_KEY_FILE)=' /etc/losandes/production.env
   ```

**Explicación:**
- **Sesión híbrida y criticidad de CSP (`localStorage` vs cookie `HttpOnly`):** Se verificó en código fuente (`gestion-operativa-web/src/compartido/cliente-api.ts`) que, además de la cookie `sesion_token` (`HttpOnly`, `Secure`, `SameSite=Lax`), el cliente Web guarda `sesion_token` y `organizacion_activa_id` en `localStorage` para enviarlos en `Authorization: Bearer`. Por ello es **crítico** mantener bloqueados `'unsafe-eval'` y scripts externos en `Content-Security-Policy` para prevenir cualquier vector XSS, mientras `frame-src 'self' blob:` y `object-src 'self' blob:` permiten que `VisorPdfModal` (`visor-pdf-modal.tsx`) muestre blobs PDF locales.
- **Anti-SSRF y RBAC Multi-IA:** `SeguridadEndpointIaUtil` bloquea peticiones a rangos privados (`127.0.0.1`, `169.254.169.254`, RFC1918, `.internal`, `.local`), y `IntegracionesIaService` restringe el Centro Multi-IA exclusivamente a `Administracion` / `transversal: configurar`.
- **Contenedores aislados:** `api` (`uid=10001`) y `web` (`uid=10002`) corren con `cap_drop: ALL`, `no-new-privileges:true`, `/usr/bin/tini`, rotación `json-file` (`20m` × `5`) y sin puertos hacia `0.0.0.0`; `base-datos` permanece aislada en `red_interna_bd` (`internal: true`) sin sección `ports:`.

**Resultado esperado:** Todas las líneas de seguridad esperadas aparecen en `compose.production.yml`, Nginx y `production.env` (`SGO_PERMITIR_SIMULADOR_IA=false`, `NODE_ENV=production`).

**Comprobación:**
```bash
sudo grep -q "SGO_PERMITIR_SIMULADOR_IA=false" /etc/losandes/production.env && echo "OWASP_CONTROLS_VERIFIED"
```

**Si falla:** Corrija la línea faltante en `production.env` o en `/etc/nginx/snippets/seguridad-losandes.conf` y valide con `nginx -t`.

**Criterio para continuar:** Controles de contenedores, CSP `blob:`, `55m`, `limit_req_zone` y `NODE_ENV=production` confirmados.

---

### Fase P — Puesta en Marcha Controlada del Stack y Validación Funcional (12 Pasos)

#### Procedimiento P.1 — Arranque Oficial vía `systemd` y Validación Integral de Módulos (`M00`–`M08`, Canvas V11, M06 y Multi-IA)

**Objetivo:** Iniciar el stack completo mediante la unidad `losandes-stack.service`, validar el arranque saludable de los 3 contenedores, confirmar la ausencia de errores en logs de `api`/`web` y ejecutar pruebas funcionales reales desde el navegador en Windows sobre los flujos críticos de negocio.

**Dónde ejecutar:** **Pasos 1 a 6** en el **VPS Linux remoto**; **Pasos 7 a 12** desde el navegador del **PC Windows** (más comprobaciones en VPS).

**Requisitos previos:** Fases I, J, L, M y N completadas sin errores.

**Procedimiento (Los 12 Pasos Exactos):**
1. **Paso 1 (VPS) — Recargar `systemd`, habilitar `losandes-stack.service` e iniciar los 3 contenedores:**
   ```bash
   sudo systemctl daemon-reload
   sudo systemctl enable --now losandes-stack.service
   sudo systemctl status losandes-stack.service --no-pager
   ```
2. **Paso 2 (VPS) — Esperar y verificar que `base-datos`, `api` y `web` alcancen estado `(healthy)`:**
   ```bash
   sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
     --project-directory /opt/losandes/current \
     --env-file /etc/losandes/production.env \
     -f /opt/losandes/current/compose.production.yml \
     ps
   ```
3. **Paso 3 (VPS) — Inspeccionar bitácoras iniciales de arranque de `api` y `web`:** Confirme conexión exitosa de `DatabaseProvider` y cero errores en `ProcesadorOutboxService` o lectura de `/run/secrets/llave_maestra_ia`:
   ```bash
   sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose \
     --project-directory /opt/losandes/current \
     --env-file /etc/losandes/production.env \
     -f /opt/losandes/current/compose.production.yml \
     logs --tail=80 api web
   ```
4. **Paso 4 (VPS) — Verificar escucha exclusiva en loopback (`127.0.0.1:3000` y `4000`) y respuesta interna JSON:**
   ```bash
   sudo ss -tulnp | grep -E '80|443|3000|4000|5432|5433'
   curl -fsS http://127.0.0.1:4000/api/v1/autenticacion/estado-inicial && echo ""
   curl -fsS -o /dev/null -w "WEB_STATUS=%{http_code}\n" http://127.0.0.1:3000/iniciar-sesion
   ```
5. **Paso 5 (VPS) — Confirmar ausencia de `127.0.0.1:4000` en activos estáticos servidos por `web` y verificar entorno Python en `api`:**
   ```bash
   sudo docker exec losandes-prod-web-1 sh -c "grep -rn '127.0.0.1:4000' /app/.next/static || echo 'ZERO_LEAK_OK'"
   sudo docker exec losandes-prod-api-1 sh -c "id && python -c 'import pymupdf, pypdf; print(\"PYMUPDF_READY\")'"
   ```
   *(Si el nombre de proyecto Compose difiere, use `docker compose ... exec -T web` y `docker compose ... exec -T api`).*
6. **Paso 6 (VPS) — Confirmar superficie reducida (Swagger no montado):** Verifique que las rutas de documentación devuelven `404`:
   ```bash
   for r in /api /docs /api/docs /api/v1/docs; do
     code=$(curl -sS -o /dev/null -w '%{http_code}' "https://<REEMPLAZAR_DOMINIO_REAL>${r}")
     echo "${r} -> HTTP ${code}"
   done
   ```
7. **Paso 7 (Windows — Navegador Chromium/Edge/Chrome) — Verificar HTTPS y redirección HTTP `301`:** Abra `http://<REEMPLAZAR_DOMINIO_REAL>` y confirme que redirige automáticamente a `https://<REEMPLAZAR_DOMINIO_REAL>/iniciar-sesion` con candado TLS válido, sin advertencias de certificado ni *Mixed Content* en DevTools (`F12`).
8. **Paso 8 (Windows — Navegador) — Iniciar sesión con cuenta `Administracion` real:** Ingrese en `/iniciar-sesion`, abra DevTools → *Network* y *Application → Cookies*, verifique `POST /api/v1/autenticacion/iniciar-sesion` = `200`, cookie `sesion_token` marcada con `HttpOnly`, `Secure` y `SameSite=Lax`, y recargue con `F5` confirmando que la sesión persiste.
9. **Paso 9 (Windows — Navegador) — Validar M03 (`/inventario-deposito`) y Canvas CAD V11:** Seleccione el almacén (`ALM-LOA-COMPLEJO`, Pisos 1 y 2), confirme el renderizado fluido del lienzo `#v4MapCanvas` (`MotorCapasV11`), celdas ocupadas en ámbar/naranja `#efb151`, zoom/paneo y herramienta de medición `#modeMeasure` / métricas espaciales (`53,90 vs 49,00 m²` en `Franja Superior de Estiba SC`, o datos reales cargados).
10. **Paso 10 (Windows — Navegador) — Validar M06 (`/archivo-documental`), `VisorPdfModal` y Extracción PDF:** Confirme `0` tarjetas estadísticas KPI superiores (`AGENTS.md` §2.1), abra un documento existente con «Ver Documento» verificando que `VisorPdfModal` renderiza el `<iframe>` `blob:` sin bloqueos de CSP en consola (`INC-12`), pruebe el botón «Descargar» verificando que solicita `/api/v1/documentos/versiones/...` sin ir a `127.0.0.1:4000` (`INC-02`) y valide una prueba de extracción asistida de PDF real (`<= 25 MB`).
11. **Paso 11 (Windows — Navegador) — Validar Asistente Logístico y Centro Multi-IA (`/configuracion/integraciones-ia`):** Abra el Asistente Logístico y verifique una consulta en solo lectura (`deterministico_local` o proveedor activo). Luego, en `/configuracion/integraciones-ia`, confirme que el administrador puede listar y probar la credencial existente (ej. `Google Gemini`, validando descifrado con `llave-maestra-ia.txt`) y que intentar validar una URL interna como `http://169.254.169.254/latest/meta-data` devuelve rechazo `HTTP 400` anti-SSRF.
12. **Paso 12 (Windows — Navegador + VPS) — Verificar Módulos `M00`–`M08` y Resiliencia ante Reinicio de `systemd`:** Navegue brevemente por `M00`, `M01`, `M02`, `M04`, `M05`, `/pendientes/clave-sol` (`M07`) y `/pendientes/simplificadas` (`M08`) confirmando cero errores `5xx`. Finalmente, en el VPS ejecute un reinicio controlado del servicio para verificar recuperación automática:
    ```bash
    sudo systemctl restart losandes-stack.service
    sudo systemctl status losandes-stack.service --no-pager
    ```

**Explicación:** El arranque mediante `losandes-stack.service` vincula el ciclo de vida de Docker Compose al sistema operativo (arranque automático tras reinicios del VPS). Las 12 comprobaciones cubren de extremo a extremo la cadena completa `Usuario -> DNS -> Nginx HTTPS -> Web (:3000) -> API (:4000) -> PyMuPDF/Storage -> PostgreSQL 17`.

**Resultado esperado:** Todos los contenedores `healthy`, `0` errores en logs de `api`/`web`, `HTTP 404` en rutas Swagger, sesión persistente por cookie `Secure`, Canvas V11 operativo, `VisorPdfModal` y descargas funcionales sin llamadas a `127.0.0.1:4000`, Multi-IA descifrando correctamente y recuperación automática tras `systemctl restart losandes-stack.service`.

**Comprobación:**
```bash
sudo journalctl -u losandes-stack.service -n 30 --no-pager
```

**Si falla:** Consulte la incidencia correspondiente en la Sección 14 (`INC-01` a `INC-21`):
- `502 Bad Gateway` -> `INC-01`
- Descarga apunta a `127.0.0.1:4000` -> `INC-02`
- Falla extracción PDF -> `INC-03`
- Cookie expulsada tras recargar -> `INC-04`
- Error CORS -> `INC-05`
- Bloqueo en `VisorPdfModal` -> `INC-12`
- Error descifrando Multi-IA -> `INC-07`

**Criterio para continuar:** Los 12 pasos aprobados sin errores `5xx` ni advertencias críticas de seguridad.

---

### Fase Q — Verificación Automatizada (`verificar.sh`) y Auditoría Externa `nmap`

#### Procedimiento Q.1 — Ejecución de Script Oficial de Salud y Escaneo Externo de Puertos

**Objetivo:** Ejecutar la batería automatizada [deploy/scripts/verificar.sh](file:///d:/PY_LOSANDES_CONSOLIDADO/deploy/scripts/verificar.sh) sobre el stack en producción (contenedores, loopback, Python/PyMuPDF, secreto IA, `7` subcarpetas, PostgreSQL y cabeceras HTTPS) y auditar externamente con `nmap` que ningún puerto interno sea accesible desde Internet.

**Dónde ejecutar:** **Paso 1** en el **VPS Linux remoto**; **Paso 2** desde un **equipo externo fuera del VPS** (ej. PC Windows con `nmap` o WSL/Linux externo).

**Requisitos previos:** Fase P completada.

**Procedimiento:**
1. **En el VPS:** Ejecute el script oficial `verificar.sh` pasando la URL HTTPS pública real:
   ```bash
   sudo /opt/losandes/scripts/verificar.sh --url "https://<REEMPLAZAR_DOMINIO_REAL>"
   ```
2. **Desde otro equipo externo fuera del VPS:** Ejecute un escaneo TCP completo sobre los puertos críticos (`22`, `80`, `443`, `3000`, `4000`, `5432`, `5433`):
   ```bash
   nmap -Pn -sT -p 22,80,443,3000,4000,5432,5433 <IP_PUBLICA_VPS>
   ```
   *(En Windows con Nmap instalado puede ejecutarse exactamente el mismo comando en PowerShell).*

**Explicación:** `verificar.sh` comprueba desde dentro del servidor el aislamiento de sockets (`127.0.0.1:3000` y `127.0.0.1:4000` presentes, `0.0.0.0` y `5432/5433` ausentes), permisos de `sgoapi` (`uid=10001`), entorno Python, legibilidad de `/run/secrets/llave_maestra_ia`, las `7` carpetas privadas, `control_migraciones.aplicadas` y las cabeceras HTTPS vía Nginx. El escaneo `nmap` desde el exterior confirma de forma independiente que tanto `UFW` como `DOCKER-USER` bloquean cualquier intento de bypass hacia `3000`, `4000`, `5432` o `5433`.

**Resultado esperado:**
- `verificar.sh` finaliza con `Exit 0` y `Resumen de verificación: ... aprobadas, 0 fallidas.`
- `nmap` muestra `open` únicamente en `80/tcp`, `443/tcp` y `22/tcp` (o `filtered` en `22/tcp` si se cerró tras VPN), mientras que `3000`, `4000`, `5432` y `5433` reportan `filtered` o `closed`.

**Comprobación:**
```bash
echo "Exit code verificar.sh: $?"
```

**Si falla:**
- Si `verificar.sh` reporta fallo en cabeceras o TLS, revise `/etc/nginx/snippets/seguridad-losandes.conf` y `/etc/nginx/sites-available/losandes.conf`.
- Si `nmap` muestra `3000`, `4000` o `5432` como `open`, **detenga la exposición pública inmediatamente**: revise `ports:` en `compose.production.yml` (`127.0.0.1:...`) y las reglas `DOCKER-USER` en `/etc/ufw/after.rules` (`INC-15`).

**Criterio para continuar:** `0` fallos en `verificar.sh` y puertos `3000`, `4000`, `5432` y `5433` cerrados/filtrados externamente en `nmap`.

---

### Fase R — Respaldo Automatizado 3-2-1, Cifrado GPG, Timer `systemd` y Ensayo de Restauración

#### Procedimiento R.1 — Activación del Respaldo Diario 3-2-1 (`02:30 America/Lima`) y Ensayo Obligatorio en Base Temporal

**Objetivo:** Activar los respaldos automáticos diarios de PostgreSQL (`pg_dump -Fc` + `pg_dumpall --roles-only` filtrado) y documentos privados (`/opt/losandes/shared/documentos` con `--numeric-owner`), configurar cifrado GPG para copias fuera del VPS cumpliendo la regla **3-2-1**, y ejecutar un ensayo real de restauración con `restaurar.sh --modo ensayo` sin afectar producción.

**Dónde ejecutar:** En el **VPS Linux remoto** como `opsadmin` usando `sudo` (y traslado de copia cifrada externa hacia bóveda / equipo administrativo en Windows o NAS).

**Requisitos previos:** Fase Q completada.

**Procedimiento:**
1. *(Opcional recomendado para cifrado automático en el VPS sin guardar claves privadas en el servidor)* Genere un par de claves GPG en su PC administrativa segura fuera del VPS, exporte **únicamente la clave pública** e impórtela en `root` del VPS (`sudo gpg --import pubkey-backup.asc`), o configure una frase de paso simétrica en `/etc/losandes/secrets/gpg-backup-passphrase.txt` (`chmod 0600`) para usar `--gpg-passphrase-file`.
2. Si desea activar cifrado GPG automático en la corrida nocturna de `systemd`, revise `/etc/systemd/system/losandes-backup.service` y ajuste la línea `ExecStart` agregando `--gpg-recipient "<ID_LLAVE_PUBLICA>"` o `--gpg-passphrase-file /etc/losandes/secrets/gpg-backup-passphrase.txt`:
   - **Ruta absoluta:** `/etc/systemd/system/losandes-backup.service`
   - **Comando para verificar o ajustar:**
     ```bash
     sudo nano /etc/systemd/system/losandes-backup.service
     ```
   - **Contenido base sin cifrado / con cifrado opcional:**
     ```ini
     [Unit]
     Description=Respaldo Automático Diario Los Andes de América (PostgreSQL y Documentos)
     After=docker.service losandes-stack.service
     Wants=losandes-stack.service

     [Service]
     Type=oneshot
     WorkingDirectory=/opt/losandes
     EnvironmentFile=-/etc/losandes/production.env
     ExecStart=/opt/losandes/scripts/respaldo.sh --destino /var/backups/losandes
     StandardOutput=journal
     StandardError=journal

     [Install]
     WantedBy=multi-user.target
     ```
   - **Guardar y recargar si modificó:** `Ctrl+O`, `Enter`, `Ctrl+X`, seguido de `sudo systemctl daemon-reload`.
3. Habilite e inicie el temporizador `losandes-backup.timer` (programado a las `02:30:00 America/Lima` con `Persistent=true` y `RandomizedDelaySec=120`):
   ```bash
   sudo systemctl enable --now losandes-backup.timer
   sudo systemctl list-timers --all | grep losandes
   ```
4. Ejecute manualmente el primer respaldo oficial ahora mismo para validar el flujo completo:
   ```bash
   sudo /opt/losandes/scripts/respaldo.sh --destino /var/backups/losandes
   ```
5. Valide la integridad criptográfica `SHA-256` del respaldo generado desde `/var/backups/losandes` (ejecutando el glob y el `cd` dentro de `sudo bash -c` por permisos `0700` del directorio):
   ```bash
   sudo bash -c '
     cd /var/backups/losandes
     ARCHIVO_SHA="$(ls -1t manifiestos/*.sha256 | head -n 1)"
     sha256sum -c "${ARCHIVO_SHA}"
   '
   ```
6. **Ensayo obligatorio de restauración sin impacto en producción (`--modo ensayo`):**
   ```bash
   MANIFIESTO_HOY="$(sudo bash -c 'ls -1t /var/backups/losandes/manifiestos/*.json | head -n 1')"
   sudo /opt/losandes/scripts/restaurar.sh --modo ensayo --manifiesto "${MANIFIESTO_HOY}"
   ```
7. **Cumplimiento 3-2-1 (Copia fuera del VPS — Off-Site):** Si el respaldo local no se cifró automáticamente con GPG en el Paso 4, cifre el conjunto antes de descargarlo (nunca incluya `/etc/losandes/secrets/llave-maestra-ia.txt` dentro del mismo archivo cifrado de BD):
   ```bash
   TS_BKP=$(date +%Y%m%d_%H%M%S)
   sudo tar -czf "/tmp/offsite_losandes_${TS_BKP}.tar.gz" -C /var/backups/losandes postgresql documentos manifiestos
   sudo gpg --batch --yes --symmetric --cipher-algo AES256 \
     --output "/tmp/offsite_losandes_${TS_BKP}.tar.gz.gpg" \
     "/tmp/offsite_losandes_${TS_BKP}.tar.gz"
   sudo rm -f "/tmp/offsite_losandes_${TS_BKP}.tar.gz"
   sudo chown opsadmin:opsadmin "/tmp/offsite_losandes_${TS_BKP}.tar.gz.gpg"
   ```
   Descargue `/tmp/offsite_losandes_${TS_BKP}.tar.gz.gpg` a su repositorio externo / NAS / PC administrativa vía WinSCP o `scp` y luego elimine el temporal del `/tmp/` del VPS (`rm -f /tmp/offsite_losandes_*.gpg`).

**Explicación:**
- `respaldo.sh` valida cada dump mediante `pg_restore --list`, exporta los roles propios del sistema, empaqueta documentos con `--numeric-owner` (conservando `uid=10001`), genera manifiesto JSON + `.sha256` y rota archivos mayores de `14` días (`--retencion-dias 14`).
- `restaurar.sh --modo ensayo` valida `SHA-256`, crea una base temporal aislada en PostgreSQL, restaura el `.dump`, consulta los conteos de migraciones, usuarios, organizaciones, asignaciones y expedientes M06, valida el `.tar.gz` de documentos y borra limpiamente la base temporal sin tocar la base viva.

**Resultado esperado:** `losandes-backup.timer` en `active (waiting)` apuntando a la siguiente `02:30` `America/Lima`; `sha256sum -c` devuelve `OK`; `restaurar.sh --modo ensayo` imprime `ENSAYO COMPLETADO EXITOSAMENTE sin alterar producción.`

**Comprobación:**
```bash
sudo systemctl is-enabled losandes-backup.timer
sudo ls -lh /var/backups/losandes/postgresql /var/backups/losandes/documentos /var/backups/losandes/manifiestos
```

**Si falla:**
- *Error de espacio en `/var/backups/losandes`:* Compruebe `df -h`, verifique retención y no borre datos vivos; consulte `INC-18`.
- *Fallo en `restaurar.sh --modo ensayo`:* Lea la línea exacta reportada y el estado de `base-datos` (`docker compose logs base-datos`). Jamás declare operativo el sistema sin un ensayo de restauración exitoso.

**Criterio para continuar:** Timer diario habilitado, copia externa cifrada almacenada fuera del VPS y ensayo `--modo ensayo` completado con éxito.

---

### Fase S — Plan de Monitoreo y Mantenimiento Preventivo

#### Procedimiento S.1 — Rutina Operativa de Supervisión, Logs, Recursos y Renovación

**Objetivo:** Establecer una rutina verificable diaria, semanal, mensual y trimestral para detectar degradaciones de disco, cola Outbox, ataques SSH/Nginx, caducidad TLS o fallos de respaldo antes de que afecten a los usuarios.

**Dónde ejecutar:** En el **VPS Linux remoto** como `opsadmin` usando `sudo` (y equipo externo para `nmap` trimestral).

**Requisitos previos:** Fases P, Q y R operativas.

**Procedimiento:**
1. Ejecute periódicamente la matriz de control preventivo siguiente:

| Frecuencia | Acciones Obligatorias | Comandos Exactos de Control |
|---|---|---|
| **Diaria** *(5 min)* | Confirmar corrida nocturna de `losandes-backup.service`, estado de `losandes-stack.service`, Nginx y espacio en disco (`< 80 %`). | `sudo systemctl status losandes-stack.service losandes-backup.timer nginx --no-pager`<br>`sudo journalctl -u losandes-backup.service -n 20 --no-pager`<br>`df -h / /var/backups/losandes` |
| **Semanal** *(15 min)* | Revisar intentos bloqueados en `Fail2ban`, errores `4xx`/`5xx` de Nginx, consumo de RAM/CPU Docker, sesiones activas y cola Outbox en PostgreSQL (`eventos_pendientes_notificacion`). | `sudo fail2ban-client status sshd`<br>`sudo tail -n 50 /var/log/nginx/losandes.error.log`<br>`sudo docker stats --no-stream`<br>`sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose --project-directory /opt/losandes/current --env-file /etc/losandes/production.env -f /opt/losandes/current/compose.production.yml exec -T base-datos psql -U administrador_bd -d gestion_operativa -c "SELECT estado, COUNT(*) FROM operacion.eventos_pendientes_notificacion GROUP BY 1;"` |
| **Mensual** *(30 min)* | Revisar parches `unattended-upgrades`, ejecutar simulación `certbot renew --dry-run`, revisar crecimiento de `borradores-pdf` / `logs`, auditar cuentas en `/etc/passwd` y **ejecutar un ensayo real de restauración (`restaurar.sh --modo ensayo`)**. | `sudo cat /var/log/unattended-upgrades/unattended-upgrades.log \| tail -n 30`<br>`sudo certbot renew --dry-run`<br>`sudo bash -c 'du -sh /opt/losandes/shared/* /var/backups/losandes/*'`<br>`sudo /opt/losandes/scripts/restaurar.sh --modo ensayo --manifiesto "$(sudo bash -c 'ls -1t /var/backups/losandes/manifiestos/*.json \| head -n 1')"` |
| **Trimestral** *(45 min)* | Ejecutar `nmap` externo para confirmar `UFW` + `DOCKER-USER`, auditar custodia offline de `llave-maestra-ia.txt` y `contrasena-bd.txt`, evaluar rotación de llave IA (`SGO_IA_PREVIOUS_MASTER_KEY`) y limpiar releases muy antiguos manteniendo el activo + los `2` previos. | `nmap -Pn -sT -p 22,80,443,3000,4000,5432,5433 <IP_PUBLICA_VPS>`<br>`ls -lt /opt/losandes/releases` |

**Explicación:** El mantenimiento proactivo evita las causas más comunes de caída silenciosa en VPS Linux: llenado de disco (`INC-18`), expiración inadvertida de certificados TLS, reinicios pendientes por actualización de kernel o bloqueos en el procesador Outbox (`INC-20`). Mantener la rotación de logs `json-file` (`20m` × `5` por contenedor en `compose.production.yml`) limita automáticamente el tamaño de stdout Docker.

**Resultado esperado:** Uso de disco `< 80 %`, `0` eventos Outbox atascados en error persistente, `certbot renew --dry-run` exitoso y ensayo mensual de restauración aprobado.

**Comprobación:**
```bash
sudo /opt/losandes/scripts/verificar.sh --url "https://<REEMPLAZAR_DOMINIO_REAL>"
```

**Si falla:** Si detecta disco `> 85 %` o alertas en Outbox/logs, siga la Sección 14 (`INC-18`, `INC-20` o la guía completa [DIAGNOSTICO_INCIDENCIAS.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/DIAGNOSTICO_INCIDENCIAS.md)).

**Criterio para continuar:** Calendario de mantenimiento asignado al responsable operativo y primera comprobación semanal en verde.

---

### Fase T — Ciclo de Actualizaciones Futuras (14 Pasos) y Protocolos de Rollback

#### Procedimiento T.1 — Ciclo Seguro de Publicación de Nuevas Versiones (`actualizar.sh`, 14 Pasos)

**Objetivo:** Actualizar la aplicación web/API en producción hacia un nuevo tag estable manteniendo intactos `/etc/losandes`, `/opt/losandes/shared/postgresql` y `/opt/losandes/shared/documentos`, con respaldo previo automático y capacidad de reversión rápida.

**Dónde ejecutar:** **Pasos 1 a 5** en **Windows / GitHub**; **Pasos 6 a 14** en el **VPS Linux remoto** (y pruebas en navegador Windows).

**Requisitos previos:** Nueva versión probada en ramas `feature/*` -> `develop` -> `main` con Playwright y compilación limpia, sin secretos ni regresiones.

**Procedimiento (Los 14 Pasos Exactos):**
1. **Paso 1 (Git) — Etiquetar la versión aprobada en `main`:** Cree un tag anotado inmutable sobre `main` (ejemplo `v1.1.0-prod`) y súbalo a GitHub (`git tag -a v1.1.0-prod -m "..." && git push origin v1.1.0-prod`).
2. **Paso 2 (Opcional — GitHub Actions o Windows) — Validar compilación previa o generar `-source.tar.gz`:** Si desplegará directamente vía Git en el VPS (`actualizar.sh --ref v1.1.0-prod`), basta ejecutar `.github/workflows/build-production-package.yml` como puerta de validación (`tsc`, `build`, `Trivy`, `SBOM`). Si su VPS no tiene acceso directo a GitHub, descargue el artefacto `losandes-v1.1.0-prod-source.tar.gz` o genérelo con `.\deploy\scripts\empaquetar.ps1 -GitRef "v1.1.0-prod"`.
3. **Paso 3 (Solo si usa paquete fuente) — Transferir a `/home/opsadmin/` y verificar `SHA-256`:** Si optó por paquete `.tar.gz`, súbalo vía WinSCP o `scp` al VPS:
   ```powershell
   scp -i "$env:USERPROFILE\.ssh\id_ed25519_losandes" `
     "d:\PY_LOSANDES_CONSOLIDADO\build-deploy\losandes-v1.1.0-prod-source.tar.gz" `
     "d:\PY_LOSANDES_CONSOLIDADO\build-deploy\losandes-v1.1.0-prod-source.tar.gz.sha256" `
     "opsadmin@${env:IP_VPS}:/home/opsadmin/"
   ```
4. **Paso 4 (VPS) — Verificar referencia Git o integridad `SHA-256`:**
   ```bash
   # Opción A (Git directo en /opt/losandes/repo):
   sudo git -C /opt/losandes/repo fetch --tags origin && sudo git -C /opt/losandes/repo rev-parse --verify "v1.1.0-prod^{commit}"
   # Opción B (Paquete fuente):
   # cd /home/opsadmin && sha256sum -c losandes-v1.1.0-prod-source.tar.gz.sha256
   ```
5. **Paso 5 (VPS) — Revisar si el nuevo release incluye cambios DDL aprobados:** Inspeccione las migraciones incluidas en la nueva versión sin alterar todavía producción:
   ```bash
   sudo git -C /opt/losandes/repo diff --name-status canvas-v11-hal078.2..v1.1.0-prod -- Base_Datos_Gestion_Operativa_v06/
   ```
   *(Recuerde: `propuestas_migracion/16` y `17` **no** se ejecutan; la Migración 18 solo se ejecuta con autorización expresa).*
6. **Paso 6 (VPS) — Confirmar espacio libre en disco (`>= 8 GB` recomendados para BuildKit) y memoria/Swap (`free -h`, `swapon --show`):** Asegure espacio libre para el nuevo release, capas BuildKit y respaldo previo.
7. **Paso 7 (VPS) — Ejecutar respaldo preventivo manual adicional o confiar en el respaldo automático de `actualizar.sh`:** Puede validar con `sudo /opt/losandes/scripts/respaldo.sh --destino /var/backups/losandes --prefijo pre-update-manual` (o dejar que `actualizar.sh` ejecute `--prefijo pre-update` automáticamente).
8. **Paso 8 (VPS — Solo si hay migración DDL autorizada) — Detener `api`, aplicar SQL con `lock_timeout = '10s'` y verificar:** Si la nueva versión **no** tiene cambios de esquema BD, pase directo al Paso 9. Si tiene DDL autorizado:
   - Detenga solo `api`: `sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose --project-directory /opt/losandes/current --env-file /etc/losandes/production.env -f /opt/losandes/current/compose.production.yml stop api`
   - Aplique el script SQL verificado en transacción con `ON_ERROR_STOP=1` y `lock_timeout='10s'` y ejecute las consultas SQL de verificación post-DDL.
9. **Paso 9 (VPS) — Ejecutar la actualización controlada con `actualizar.sh` (compila antes de rotar `current`):**
   ```bash
   sudo /opt/losandes/scripts/actualizar.sh --ref v1.1.0-prod
   # Si usa paquete fuente:
   # sudo /opt/losandes/scripts/actualizar.sh --paquete /home/opsadmin/losandes-v1.1.0-prod-source.tar.gz
   ```
   *(Internamente ejecuta `respaldo.sh --prefijo pre-update`, extrae el nuevo código limpio en `/opt/losandes/releases/<nueva_version>`, compila secuencialmente `api` -> `web` **antes** de desconectar la versión anterior, rota `/opt/losandes/current`, actualiza `SGO_IMAGE_TAG` en `/etc/losandes/production.env`, recrea contenedores sin `down -v`, corre `verificar.sh` y poda caché excedente BuildKit manteniendo `2 GB`).*
10. **Paso 10 (VPS) — Validar externamente vía HTTPS con `verificar.sh --url`:**
    ```bash
    sudo /opt/losandes/scripts/verificar.sh --url "https://<REEMPLAZAR_DOMINIO_REAL>"
    ```
11. **Paso 11 (VPS) — Revisar logs recientes de `api` y `web` buscando errores de arranque o Outbox:**
    ```bash
    sudo SGO_ENV_FILE=/etc/losandes/production.env docker compose --project-directory /opt/losandes/current --env-file /etc/losandes/production.env -f /opt/losandes/current/compose.production.yml logs --tail=80 api web
    ```
12. **Paso 12 (Windows — Navegador) — Ejecutar pruebas de humo funcionales:** Login administrador, M03 (`#v4MapCanvas`), M06 (`0` KPIs, `VisorPdfModal` y descarga sin `127.0.0.1:4000`) y Centro Multi-IA (confirmando descifrado intacto de credenciales).
13. **Paso 13 (VPS) — Conservar al menos `2` o `3` releases anteriores en `/opt/losandes/releases/`:** No borre de inmediato el release previo para mantener disponible `--rollback` instantáneo.
14. **Paso 14 (VPS) — Limpiar únicamente imágenes huérfanas y caché BuildKit excedente si hace falta espacio (JAMÁS volúmenes):**
    ```bash
    sudo docker image prune -f
    sudo docker builder prune -f --keep-storage=2GB
    ```

**Explicación:** `actualizar.sh` minimiza la ventana de interrupción bajo Alternativa B: ejecuta `respaldo.sh` primero, compila secuencialmente las nuevas imágenes mientras la versión vigente sigue atendiendo tráfico (requiriendo Swap >= `4 GB`), y solo cambia `/opt/losandes/current` y los contenedores cuando el build concluyó con éxito.

**Resultado esperado:** `actualizar.sh` finaliza con `Actualización a '<nueva_version>' completada y verificada con éxito.`, `SGO_IMAGE_TAG` actualizado en `/etc/losandes/production.env`, `verificar.sh --url` con `0` fallos y todas las pruebas de humo aprobadas.

**Comprobación:**
```bash
readlink -f /opt/losandes/current
sudo grep '^SGO_IMAGE_TAG=' /etc/losandes/production.env
sudo /opt/losandes/scripts/verificar.sh --url "https://<REEMPLAZAR_DOMINIO_REAL>"
```

**Si falla:** Si la compilación falla **antes** de rotar `/opt/losandes/current`, el servicio activo nunca llegó a detenerse. Si `verificar.sh` falla tras rotar o los contenedores entran en error y **no** se aplicaron migraciones DDL incompatibles, ejecute inmediatamente `sudo /opt/losandes/scripts/actualizar.sh --rollback <version_anterior>` (ver Procedimiento T.2). Si hubo DDL incompatible o Migración 18, aplique el protocolo de rollback de BD correspondiente.

**Criterio para continuar:** Release nuevo verificado en `/opt/losandes/current`, `0` errores en logs de `api`/`web` y `2`–`3` releases previos conservados para contingencia.

#### Procedimiento T.2 — Protocolos Separados de Rollback (Aplicación vs. Base de Datos / Migración 18)

**Objetivo:** Revertir de forma segura ante una falla detectada tras actualizar, distinguiendo estrictamente si hubo o no cambios incompatibles en PostgreSQL.

**Dónde ejecutar:** En el **VPS Linux remoto** como `opsadmin` usando `sudo`.

**Requisitos previos:** Conocer el nombre de la release anterior en `/opt/losandes/releases/` y haber mantenido respaldos previos.

**Procedimiento:**
1. **Caso 1 — Rollback de Aplicación (Sin cambios DDL incompatibles en BD):**
   Ejecute el soporte nativo de `actualizar.sh` indicando el nombre exacto de la release previa (ej. `canvas-v11-hal078.2`; añada `--recompilar` solo si las imágenes previas fueron eliminadas por un `docker image prune`):
   ```bash
   ls -1 /opt/losandes/releases
   sudo /opt/losandes/scripts/actualizar.sh --rollback canvas-v11-hal078.2
   sudo /opt/losandes/scripts/verificar.sh --url "https://<REEMPLAZAR_DOMINIO_REAL>"
   ```
   *(El script reapunta `/opt/losandes/current`, restaura `scripts/`, actualiza `SGO_IMAGE_TAG` en `/etc/losandes/production.env`, recompila desde ese release únicamente si falta la imagen o se pasó `--recompilar`, recrea los contenedores con `up -d --remove-orphans` sin tocar datos ni secretos y ejecuta `verificar.sh`).*
2. **Caso 2 — Rollback de Base de Datos (Migración 18 y Salvaguarda `ROLLBACK_BLOQUEADO_DATOS_10CM`):**
   - **Subcaso 2A (Pre-datos `10 cm` — cero asignaciones registradas con `resolucion_cm = 10` ni `mascara_subceldas <> 33554431`):** Detenga `api`, verifique `SHA-256` = `fa4eded2fd351d39978e96f847350af129428acceaf0892ee5bb62b14a638767` en `20261127_18_microceldas_10cm_persistencia_hal078.rollback.sql`, ejecútelo con `psql -X -v ON_ERROR_STOP=1` y luego ejecute `--rollback` de aplicación si aplica.
   - **Subcaso 2B (Post-datos `10 cm` — ya existen asignaciones de `10 × 10 cm` o celdas compartidas):** El script de reversión abortará intencionalmente lanzando **`ROLLBACK_BLOQUEADO_DATOS_10CM`** (`HAL-078.1 AUD-04`) para impedir inflación falsa (`0,01` -> `0,25 m²`). **NO fuerce `DROP COLUMN` manualmente**. Detenga `api`, evalúe *Fix-Forward* (`hotfix/*`) o extraiga un dump forense de la ventana y restaure el respaldo pre-migración mediante `restaurar.sh --modo definitivo --confirmar-reemplazo-total`.

**Explicación:** Separar el rollback de aplicación del rollback de BD evita destruir datos operativos nuevos al revertir únicamente código Frontend/Backend, mientras que `ROLLBACK_BLOQUEADO_DATOS_10CM` protege la geometría exacta de estiba en `M03`.

**Resultado esperado:** El sistema regresa a un estado `healthy` verificado por `verificar.sh` sin pérdida silenciosa de datos.

**Comprobación:**
```bash
readlink -f /opt/losandes/current
sudo /opt/losandes/scripts/verificar.sh --url "https://<REEMPLAZAR_DOMINIO_REAL>"
```

**Si falla:** Si el rollback de BD requiriera restauración definitiva tras pérdida/corrupción, siga exactamente `sudo /opt/losandes/scripts/restaurar.sh --modo definitivo --confirmar-reemplazo-total --manifiesto <ruta_json_pre_update>`.

**Criterio para continuar:** Release estable activo verificado en `/opt/losandes/current` y salud `0` fallos en `verificar.sh`.

---

## 12. Verificaciones Posteriores Consolidadas

Tras completar las Fases B a T en el VPS del responsable, ejecute la consolidación de comprobaciones y contraste su estado frente a lo ya verificado en laboratorio local aislado (`sgo-vps-lab`).

### 12.1 Batería Consolidada de Validación en el VPS Remoto

```bash
# 1. Salud integral del stack, loopback, PyMuPDF, secreto IA, BD y TLS Nginx
sudo /opt/losandes/scripts/verificar.sh --url "https://<REEMPLAZAR_DOMINIO_REAL>"

# 2. Servicios systemd activos y habilitados al arranque
sudo systemctl is-enabled losandes-stack.service losandes-backup.timer nginx fail2ban unattended-upgrades
sudo systemctl is-active  losandes-stack.service losandes-backup.timer nginx fail2ban unattended-upgrades

# 3. Validación Nginx y certificados TLS
sudo nginx -t
sudo certbot certificates

# 4. Aislamiento de red en host (solo 22/80/443 en 0.0.0.0; 3000/4000 en 127.0.0.1; sin 5432/5433)
sudo ss -tulnp
sudo ufw status verbose
sudo iptables -L DOCKER-USER -n -v

# 5. Integridad del respaldo del día y ensayo de restauración
sudo /opt/losandes/scripts/respaldo.sh --destino /var/backups/losandes
MANIFIESTO_ACTUAL="$(sudo bash -c 'ls -1t /var/backups/losandes/manifiestos/*.json | head -n 1')"
sudo /opt/losandes/scripts/restaurar.sh --modo ensayo --manifiesto "${MANIFIESTO_ACTUAL}"
```

### 12.2 Diferenciación Transparente: Validado en Laboratorio Local vs. Pendiente en VPS Remoto

| Ámbito de Validación | Estado Real (`2026-12-02` / `2026-12-14`) | Evidencia Verificada Observada |
|---|---|---|
| **Formato LF y ausencia de BOM en archivos Linux** (`deploy/` y `.github/workflows/`) | **Validado localmente (`2026-12-14`)** | `0` bytes `CRLF` y `0` BOM comprobados tras refactor Alternativa B; `bash -n` devolvió `Exit 0` en los `5` scripts `.sh`. |
| **Empaquetado fuente `empaquetar.ps1` y AST workflow CI/CD** | **Validado localmente (`2026-12-14`)** | `empaquetar.ps1` sobre `canvas-v11-hal078.2` generó `losandes-canvas-v11-hal078.2-source.tar.gz` (`0.65 MB`, `SHA-256 = be2e7983...`); `PS1_PARSE_ERRORS=0`, PyYAML `compose.production.yml` y workflow `OK`, Python `ast.parse` workflow `2/2` OK. |
| **Sintaxis Docker Compose previa (`HAL-082`) e integración `sgo-vps-lab`** | **Validado localmente (`2026-12-02`)** | `base-datos`, `api` y `web` `healthy`; `estado-inicial` (`200`), `iniciar-sesion` (`200`, `Set-Cookie: HttpOnly; Secure; SameSite=Lax`, CORS = `WEB_ORIGEN`), `sesion` (`200`), `almacenes` (`200`), `asistente-logistico/estado` (`200`, `deterministico_local`), `0` errores `ProcesadorOutboxService`, Web `200` en `/iniciar-sesion` y `/inventario-deposito`, `0` ocurrencias `127.0.0.1:4000` en `/app/.next/static`, `uid=10001(sgoapi)` con `pymupdf 2.2` + `pypdf 7.2.0`, lectura `/run/secrets/llave_maestra_ia` y escritura en `/var/lib/losandes/archivos/borradores-pdf`. *Nota: bloques `build:` de Alternativa B pendientes de prueba de compilación en vivo en el VPS (Docker Desktop local apagado).* |
| **Sintaxis Nginx (`losandes.conf` + `seguridad-losandes.conf`)** | **Validado localmente** | `nginx -t` sobre `nginx:stable-bookworm` (`nginx/1.28.0`) -> `syntax is ok` / `test is successful` (`listen 443 ssl http2;` limpio en `1.22`/`1.24`, solo warning informativo en `1.25.1+`). |
| **Inicialización de BD (`INC-21`, Escenario A y Escenario B)** | **Validado localmente** | Comprobado orden `01` -> `configurar-conexiones.sql` -> `02`–`14` -> Etapa `15` (`e79de57e...`) + `INHERIT` PG 17 + políticas `auth_*`, y traslado completo `gestion_operativa` (`198 MB`, `211,250,813` B SQL restaurado en `13.28 s`). |
| **Hardening real en VPS remoto (`opsadmin`, `sshd`, `Fail2ban`, `UFW`, `DOCKER-USER`)** | **Pendiente en VPS remoto** | Requiere ejecución del responsable sobre su servidor real (Fases B y E). |
| **DNS No-IP / Dominio real y Certbot Let's Encrypt HTTP-01 real** | **Pendiente en VPS remoto** | Requiere IPv4 pública real del VPS y dominio configurado (Fases K, L y M). |
| **`systemd` en host, `verificar.sh --url`, `nmap` externo y `P01`–`P24` sobre HTTPS público** | **Pendiente en VPS remoto** | Requiere ejecución del responsable tras desplegar el VPS (Fases P, Q, R). |

---

## 13. Advertencias de Seguridad Críticas y Prohibiciones Permanentes

> [!CAUTION]
> El incumplimiento de cualquiera de las prohibiciones siguientes compromete la integridad de los datos empresariales o expone el servidor ante compromisos críticos:

1. **Prohibido ejecutar comandos destructivos sobre datos productivos (`AGENTS.md` §2.5):** Nunca ejecute `docker compose down -v`, `docker volume rm`, `docker system prune --volumes`, `TRUNCATE` o `DROP DATABASE gestion_operativa` sin respaldo verificado con ensayo previo y autorización expresa.
2. **Prohibido exponer secretos en código, scripts o documentación (`AGENTS.md` §1.5):** Nunca almacene contraseñas reales, hashes, cookies, `llave-maestra-ia.txt`, `contrasena-bd.txt` ni archivos `.env` productivos en Git o dentro de `/opt/losandes/releases`.
3. **Prohibido operar usuarios habituales dentro del grupo `docker`:** Añadir una cuenta al grupo `docker` otorga control equivalente a `root` mediante `/var/run/docker.sock`. Administre el stack mediante `sudo systemctl ... losandes-stack.service` y `sudo /opt/losandes/scripts/*.sh`.
4. **Prohibido publicar puertos internos en `0.0.0.0` o suprimir `DOCKER-USER`:** `web` (`127.0.0.1:3000`) y `api` (`127.0.0.1:4000`) deben permanecer en loopback; `base-datos` no debe declarar `ports:`; y `/etc/ufw/after.rules` debe contener la cadena `DOCKER-USER` sobre `<INTERFAZ_WAN>`.
5. **Prohibido perder o compartir indebidamente `llave-maestra-ia.txt`:** `CifradoCredencialesUtil` no tiene llave de respaldo embebida. Guarde `llave-maestra-ia.txt` en bóveda offline separada y jamás la incluya dentro del mismo `.tar.gz` de respaldos SQL de BD.
6. **Prohibido ejecutar `propuestas_migracion/16` o `17` en producción:** La propuesta `16` no forma parte de `manifiesto.json` y la propuesta `17` finaliza en `ROLLBACK;` (solo documental). La Migración `18` (`10 × 10 cm`) requiere autorización expresa y nunca se revierte forzando `DROP COLUMN` si aparece `ROLLBACK_BLOQUEADO_DATOS_10CM`.
7. **Prohibido revertir decisiones funcionales de `AGENTS.md` §2:**
   - **M06** (`/archivo-documental`) debe permanecer con **`0` tarjetas estadísticas KPI**.
   - **M07** y **M08** deben mantenerse exclusivamente como pantallas informativas.
   - El **Asistente Logístico** opera en estricto modo solo lectura.
   - El **Centro Multi-IA** permanece restringido a `Administracion` / `transversal: configurar` (`Gerencia` recibe `HTTP 403`).
8. **Prohibido relajar la CSP de Nginx (`localStorage` + `VisorPdfModal`):** Dado que `ClienteApi` (`cliente-api.ts`) utiliza `localStorage` junto con la cookie `HttpOnly`, mantener la `Content-Security-Policy` de `/etc/nginx/snippets/seguridad-losandes.conf` sin `'unsafe-eval'` ni orígenes externos y con `frame-src 'self' blob:` / `object-src 'self' blob:` es obligatorio.
9. **Prohibido prometer «100 % invulnerabilidad»:** Todo sistema conectado a Internet requiere parches periódicos (`unattended-upgrades`), vigilancia de bitácoras, rotación de llaves cuando aplique y ensayos mensuales de restauración.

---

## 14. Diagnóstico de Incidencias (Fase U)

La siguiente tabla resume las **`28` incidencias reales** documentadas para la arquitectura de `LOSANDES_CONSOLIDADO` (incluyendo `INC-23`–`INC-28` validadas durante el despliegue real en VPS Ubuntu `losandesc.sytes.net`). Para procedimientos completos de diagnóstico y comandos extendidos, consulte [DIAGNOSTICO_INCIDENCIAS.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/DIAGNOSTICO_INCIDENCIAS.md).

| ID | Síntoma Observable | Causa Raíz Exacta | Solución Operativa Inmediata |
|---|---|---|---|
| `INC-01` | Nginx devuelve `502 Bad Gateway` en `/` o `/api/v1/` | Contenedor `web` o `api` caído, en *CrashLoop* o intentando usar `kill-port` | Revisar `docker compose logs api web`, corregir `.env`, asegurar arranque `node dist/main.js` / `next start -p 3000 -H 0.0.0.0` y levantar stack. |
| `INC-02` | Descargar o abrir PDF apunta a `http://127.0.0.1:4000/api/v1/...` | `web` compilada sin `NEXT_PUBLIC_API_URL=/api/v1` (fallback en `archivo-documental` y `visor-pdf-modal`) | Recompilar imagen `web` pasando `--build-arg NEXT_PUBLIC_API_URL=/api/v1` y actualizar con `actualizar.sh`. |
| `INC-03` | Extracción PDF M06 falla o degrada sin leer capas de texto | Falta `python` con `pymupdf`/`pypdf` en `/opt/pyvenv/bin` para `uid=10001` | Verificar `docker compose exec -T api python -c "import pymupdf, pypdf"`; reconstruir con `Dockerfile.api`. |
| `INC-04` | Login devuelve `200`, pero al recargar con `F5` expulsa al usuario | Cookie `sesion_token` marcada `Secure` rechazada por acceso `http://` o falta `X-Forwarded-Proto` | Acceder exclusivamente por `https://<dominio>` y confirmar `proxy_set_header X-Forwarded-Proto $scheme;` en `losandes.conf`. |
| `INC-05` | Error CORS en consola (`Access-Control-Allow-Origin`) | `WEB_ORIGEN` en `/etc/losandes/production.env` no coincide exactamente (barra `/` final o dominio distinto) | Fijar `WEB_ORIGEN=https://<dominio_exacto>` sin barra final y recrear `api`. |
| `INC-06` | Error `413 Payload Too Large` al subir PDF cercano a `25 MB` | Base64 JSON crece ~33 % (~`33.3 MB`); `client_max_body_size` por debajo de `55m` | Confirmar `client_max_body_size 55m;` en `/etc/nginx/sites-available/losandes.conf` y `express.json({ limit: '50mb' })`. |
| `INC-07` | Error al descifrar credenciales Multi-IA (`AES-256-GCM`) | `llave-maestra-ia.txt` distinta a la original, `< 16` bytes o no legible por `10001` | Restaurar llave exacta de bóveda con `chown root:10001` / `chmod 0640`, o usar `SGO_IA_PREVIOUS_MASTER_KEY` si rotó. |
| `INC-08` | Usuario bloqueado por intentos fallidos (`CUENTA_BLOQUEADA`) | `5` intentos fallidos activan bloqueo de `15` min en `seguridad.credenciales_locales` | Esperar `15` min o, previa validación de seguridad, reiniciar `intentos_fallidos = 0` y `fecha_bloqueo_hasta = NULL`. |
| `INC-09` | Rechazo `HTTP 400` al guardar proveedor IA personalizado | `SeguridadEndpointIaUtil` bloquea HTTP plano, IPs privadas/RFC1918, `169.254.169.254`, `.internal`, `.local` | Usar endpoint público HTTPS válido; no deshabilitar protecciones anti-SSRF. |
| `INC-10` | Rol `Gerencia` recibe `HTTP 403` en `/configuracion/integraciones-ia` | Regla de negocio `HAL-072` V09: gestión Multi-IA exclusiva para `Administracion` | Comportamiento normativo esperado; `Gerencia` opera el Asistente Logístico en solo lectura. |
| `INC-11` | Certbot falla en `ddns.net` por límite de tasa o timeout | Cuota compartida de Let's Encrypt en `ddns.net`, DNS desactualizado o `:80` cerrado | Abrir `80/tcp`, verificar `dig +short`, o migrar a dominio propio empresarial (`erp.<empresa>.com`). |
| `INC-12` | `VisorPdfModal` abre en blanco por bloqueo CSP (`blob:`) | Falta `frame-src 'self' blob:` o `object-src 'self' blob:` en `seguridad-losandes.conf` | Incluir ambas directivas en `/etc/nginx/snippets/seguridad-losandes.conf` y recargar Nginx. |
| `INC-13` | `EACCES: permission denied` al guardar archivos en `M00`–`M06` | `/opt/losandes/shared/documentos` pertenece a `root` en vez de `10001:10001` | Ejecutar `sudo chown -R 10001:10001 /opt/losandes/shared/documentos` y `chmod 0750` a directorios. |
| `INC-14` | API no conecta a BD o falla con `42501 permission denied` | Claves en `production.env` desincronizadas con PostgreSQL o falta `GRANT` / `INHERIT` | Sincronizar `ALTER ROLE conexion_* WITH PASSWORD`, verificar `INHERIT` y reiniciar `api`. |
| `INC-15` | `nmap` externo detecta `3000`, `4000` o `5432` abiertos | Puertos publicados en `0.0.0.0` o ausencia de cadena `DOCKER-USER` en `/etc/ufw/after.rules` | Vincular puertos solo a `127.0.0.1`, eliminar `ports:` en `base-datos`, aplicar `DOCKER-USER` y `ufw reload`. |
| `INC-16` | `504 Gateway Timeout` en Asistente Logístico o extracción IA | Proveedor externo lento / `429` o `proxy_read_timeout` menor a `120s` | Verificar proveedor secundario / Circuit Breaker y confirmar `proxy_read_timeout 120s;` en `losandes.conf`. |
| `INC-17` | `HTTP 409 Conflict` al estibar en M03 (`GiST` / subceldas) | Concurrencia física real sobre misma celda/microcelda protegida por `EXCLUDE USING gist` | Recargar plano M03 (`F5`) y seleccionar microceldas realmente disponibles. |
| `INC-18` | Saturación de disco (`> 90 %` o `ENOSPC`) | Acumulación de backups antiguos, releases viejos o imágenes huérfanas | Depurar backups ya copiados off-site (`>14` días), dejar solo `2–3` releases previos y ejecutar `docker image prune -f` (JAMÁS `--volumes`). |
| `INC-19` | Administrador bloqueado por Fail2ban o error en `sshd_config`/`ufw` | Error de sintaxis o múltiples reintentos que dispararon baneo en `[sshd]` | Ingresar por consola serial/VNC del proveedor VPS, revisar `ufw`/`sshd -t` o ejecutar `fail2ban-client set sshd unbanip <IP>`. |
| `INC-20` | Notificaciones acumuladas sin procesar en Outbox | `api` detenida o evento corrupto bloqueando `ProcesadorOutboxService` | Levantar `api` e inspeccionar `operacion.eventos_pendientes_notificacion WHERE estado <> 'procesado'`. |
| `INC-21` | Fallos al inicializar BD nueva desde cero (**Escenario A**) | Huella Etapa `15` (`e79de57e...` vs `7d8b3633...` en `manifiesto.json` por `HAL-062`), orden de `configurar-conexiones.sql` antes de `10`/`14`, `NOINHERIT` en PG 17 y falta políticas `auth_*` | Usar **Escenario B** (`pg_dump -Fc` + `pg_dumpall --roles-only`); si se usa **Escenario A**, aplicar orden exacto de Procedimiento I.3 (`01` -> roles+`INHERIT` -> `02`–`14` -> Etapa `15` vía `psql` -> políticas `auth_*`). |
| `INC-22` | Compilación en VPS falla por OOM (`exit code 137`) o disco lleno por caché BuildKit (**Alternativa B**) | Swap menor a `4 GB`, compilación simultánea de `api` + `web` o acumulación de capas antiguas en BuildKit | Verificar `4 GB` Swap activo (`swapon --show`), compilar secuencialmente (`instalar.sh`/`actualizar.sh`), bajar `SGO_BUILD_MAX_OLD_SPACE_MB=1536` temporalmente y ejecutar `docker builder prune -f --keep-storage=2GB`. |
| `INC-23` | `command not found` al ejecutar `instalar.sh` o `verificar.sh` | Scripts `.sh` clonados desde Windows con modo `100644` (sin `+x`) | Invocar explícitamente con `bash <script>.sh` o asignar `chmod 0750`. |
| `INC-24` | `get.docker.com` falla (`debian ... does not have a Release file`) en Ubuntu | Repositorio APT Docker preexistente roto o distro EOL | Limpiar `/etc/apt/sources.list.d/docker*` y configurar `https://download.docker.com/linux/ubuntu <codename> stable`. |
| `INC-25` | Contenedor local apagado, ruta errónea o dump corrupto en PowerShell 5.1 | PowerShell fuera del directorio del repo, contenedor detenido o redirección UTF-16 | Iniciar `docker start gestion-operativa-local-base-datos-1`, usar `pg_dump -Fc -f /tmp/...` y extraer vía `docker cp`. |
| `INC-26` | `DROP DATABASE cannot run inside a transaction block` en `psql -c` | `DROP DATABASE` y `CREATE DATABASE` juntos dentro de un solo `-c` | Separar en dos flags `-c` distintos (`-c "DROP DATABASE..." -c "CREATE DATABASE..."`). |
| `INC-27` | `:80` ocupado por `apache2` o `nginx -t` falla en snippet/certificado | `apache2` activo por defecto, orden de Certbot o ruta `snippets/` omitida | `systemctl disable --now apache2`, `certbot certonly --standalone` antes de Nginx y copiar desde `configuracion/nginx/snippets/seguridad-losandes.conf`. |
| `INC-28` | Error `syntax error at or near ":"` o `read` vacío al restablecer clave Argon2id | `psql` no expande `:'var'` en `-c` y `read` en bloque consume líneas siguientes | Usar `< /dev/tty` en script interactivo y pasar el `UPDATE` a `psql -v hash="$HASH"` mediante heredoc `<<'SQL'`. |

---

## 15. Matriz Completa de Pruebas (P01 a P24)

La tabla siguiente consolida las `20` pruebas de aceptación de [CHECKLIST_PRE_DESPLIEGUE.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/CHECKLIST_PRE_DESPLIEGUE.md) más `4` pruebas técnicas complementarias (`P21`–`P24`), diferenciando estrictamente su estado real actual.

| Código | Prueba de Aceptación Funcional / Seguridad | Criterio de Éxito Verificable | Estado Real Actual |
|---|---|---|---|
| `P01` | Acceso HTTP->HTTPS (`301`), TLS y cabeceras OWASP (`X-Frame-Options`, `nosniff`, `CSP`, `HSTS`) | Redirección `301`, candado válido, todas las cabeceras presentes en HTTPS | `Pendiente en VPS remoto` *(sintaxis Nginx validada en lab)* |
| `P02` | Sondeo `GET /api/v1/autenticacion/estado-inicial` | `HTTP 200` con JSON `{"inicializado": true}` | `Validado en laboratorio Linux local (sgo-vps-lab)` *(Pendiente vía HTTPS en VPS)* |
| `P03` | Superficie reducida (Swagger no montado en `main.ts`) | `GET /api`, `/docs`, `/api/docs`, `/api/v1/docs` devuelven `404` | `Pendiente en VPS remoto` |
| `P04` | Login real `Administracion` (`POST /api/v1/autenticacion/iniciar-sesion`) | `HTTP 200`, cookie `sesion_token` con `HttpOnly`, `Secure`, `SameSite=Lax` | `Validado en laboratorio Linux local (sgo-vps-lab)` *(Pendiente en VPS)* |
| `P05` | Protección contra fuerza bruta en login (`5` intentos + `10r/m` Nginx) | Bloqueo `15` min (`CUENTA_BLOQUEADA`) tras `5` fallos y `429` en exceso de tasa Nginx | `Pendiente en VPS remoto` |
| `P06` | Carga de rutas Web sin fugas a `127.0.0.1:4000` ni *Mixed Content* | `HTTP 200` en `/iniciar-sesion` e `/inventario-deposito`; `0` ocurrencias `127.0.0.1:4000` en `/app/.next/static` | `Validado en laboratorio Linux local (sgo-vps-lab)` *(Pendiente navegador VPS)* |
| `P07` | M03 (`/inventario-deposito`): `ALM-LOA-COMPLEJO` Pisos 1 y 2 | `#v4MapCanvas` (`MotorCapasV11`) fluido, celdas `#efb151` intactas | `Pendiente en VPS remoto` |
| `P08` | Inteligencia Espacial M03 (`metricas-espaciales` y `#modeMeasure`) | Coincidencia área CAD vs operativa (`53,90 vs 49,00 m²` en `Franja Superior de Estiba SC`) | `Pendiente en VPS remoto` |
| `P09` | M06 (`/archivo-documental`) sin KPIs y desacople `COR-08` | `0` tarjetas KPI visibles; expedientes e historial visibles | `Pendiente en VPS remoto` |
| `P10` | Extracción asistida PDF (`ExtractorPdfDeclaracionService` + `/opt/pyvenv`) | `pymupdf 2.2` + `pypdf 7.2.0` operativos bajo `uid=10001`; extracción bloques I–V de PDF `<= 25 MB` | `Runtime Python validado en sgo-vps-lab` *(Prueba PDF UI pendiente en VPS)* |
| `P11` | `VisorPdfModal` (`blob:`) y descarga directa `/api/v1/...` | Previsualización `iframe blob:` sin bloqueo CSP y descarga relativa correcta | `Pendiente en VPS remoto` |
| `P12` | Rechazo de archivos maliciosos (sin `%PDF-`) o sobredimensionados (`> 25 MB` / `> 55m`) | Rechazo por firma mágica en API y HTTP `413` en Nginx sobre `55m` | `Pendiente en VPS remoto` |
| `P13` | Centro Multi-IA (`/configuracion/integraciones-ia`) y RBAC estricto | `Administracion` descifra/prueba credencial (`Google Gemini`); `Gerencia` recibe `403` | `Lectura secreto /run/secrets/llave_maestra_ia validada en sgo-vps-lab` *(Prueba UI Multi-IA pendiente en VPS)* |
| `P14` | Prevención SSRF en Multi-IA (`SeguridadEndpointIaUtil`) | Intento con `http://169.254.169.254/latest/meta-data` o `127.0.0.1` rechazado con `400` | `Pendiente en VPS remoto` |
| `P15` | Asistente Logístico «Los Andes» en solo lectura | `GET /api/v1/asistente-logistico/estado` `200` (`deterministico_local`), sin mutaciones ni fugas | `Validado en laboratorio Linux local (sgo-vps-lab)` *(Prueba UI pendiente en VPS)* |
| `P16` | Módulos complementarios (`M00`, `M01`, `M02`, `M04`, `M05`, `M07`, `M08`) | `M00`–`M05` sin errores `5xx`; `M07` y `M08` solo informativos | `Pendiente en VPS remoto` |
| `P17` | Auditoría transaccional (`[REDACTADO]`) y `ProcesadorOutboxService` | `0` errores Outbox y eventos auditados con secretos redactados | `0 errores Outbox validado en sgo-vps-lab` *(Prueba mutación en VPS pendiente)* |
| `P18` | Auditoría externa de puertos con `nmap` | Solo `22` (o VPN), `80` y `443` abiertos; `3000`, `4000`, `5432`, `5433` cerrados/filtrados | `Pendiente en VPS remoto` |
| `P19` | Respaldo real (`respaldo.sh`) + ensayo de restauración (`restaurar.sh --modo ensayo`) | Dump `.dump` + roles + documentos + `.sha256` verificados y restaurados en BD temporal | `Pendiente en VPS remoto` |
| `P20` | Resiliencia ante reinicio controlado (`systemctl restart losandes-stack.service` / reboot VPS) | Stack, Nginx, UFW, `DOCKER-USER` y datos intactos tras reiniciar | `Pendiente en VPS remoto` |
| `P21` | Coincidencia exacta CORS (`WEB_ORIGEN`) en `POST iniciar-sesion` y `GET /api/v1/almacenes` | Cabecera `Access-Control-Allow-Origin` coincide exactamente con `WEB_ORIGEN`, `GET /almacenes` `200` | `Validado en laboratorio Linux local (sgo-vps-lab)` *(Pendiente origen real en VPS)* |
| `P22` | Permisos de escritura en las `7` subcarpetas de almacenamiento privado | `api` (`uid=10001`) escribe y lee en `/var/lib/losandes/archivos/borradores-pdf` y las otras `6` | `Validado en laboratorio Linux local (sgo-vps-lab)` *(Pendiente en VPS)* |
| `P23` | Renovación TLS automatizada (`certbot renew --dry-run` y `certbot.timer`) | Simulación exitosa y timer activo en `systemd` | `Pendiente en VPS remoto` |
| `P24` | Empaquetado fuente `0.65 MB`, `bash -n`, AST workflow/PS1, ausencia de `CRLF`/BOM y sintaxis `compose` | `Exit 0` en los `5` scripts `.sh`, `0` CRLF/BOM en archivos Linux, YAML/AST `OK` y paquete `be2e7983...` verificados | `Validado localmente (2026-12-14)` *(Build secuencial real en VPS remoto pendiente)* |

---

## 16. Criterios de Cierre y Aceptación del Despliegue

El paso a operación empresarial productiva en el VPS **solo puede aprobarse (`GO`)** cuando se cumplan todas las condiciones siguientes:

1. **Seguridad de infraestructura:** `CHK-016` a `CHK-024` aprobados (SSH `Ed25519` sin root/contraseña, `Fail2ban` activo, `UFW` + `DOCKER-USER` verificados y `nmap` externo sin puertos `3000`/`4000`/`5432`/`5433` abiertos).
2. **Integridad de BD y datos:** `CHK-025` a `CHK-034` aprobados (claves productivas únicas en `conexion_autenticacion`/`conexion_operativa`, `15` migraciones íntegras, conteos empresariales conciliados y `0` huérfanos FK, documentos `uid=10001` verificados y `llave-maestra-ia.txt` custodiada offline).
3. **Publicación HTTPS segura:** `CHK-035` a `CHK-050` aprobados (`production.env` `0600` sin marcadores, `nginx -t`, TLS válido, `certbot renew --dry-run`, HSTS activo, `verificar.sh --url` con `0` fallos).
4. **Aceptación funcional y contingencia:** `P01`–`P24` aprobados en la ventana de despliegue, respaldo inicial completado con copia off-site cifrada y ensayo `restaurar.sh --modo ensayo` exitoso.

### Acta de Aprobación de Despliegue (Completar en el VPS del Responsable)

| Campo de Control | Registro en Ventana de Despliegue |
|---|---|
| **Fecha y Hora de Cierre (`America/Lima`)** | `____ / ____ / 202_ — __:__` |
| **Tag y Commit Desplegado** | `canvas-v11-hal078.2` (`6dfe8232b55e7fc39a5dd6225abea50442f9099b`) |
| **Modo de Construcción Aplicado** | `[ ] Alternativa B (Compilación secuencial en VPS: --git-repo / -source)` |
| **Escenario de BD Aplicado** | `[ ] Escenario B (gestion_operativa migrada)  /  [ ] Escenario A (BD nueva)` |
| **Estado de Migración 18 (`10 × 10 cm`)** | `[ ] No aplicada (01–15)  /  [ ] Aplicada con autorización expresa` |
| **Resultado `verificar.sh --url` y `nmap` externo** | `Aprobadas: ___ / Fallidas: 0  |  nmap solo 22/80/443: [ ] Sí` |
| **Resultado `P01`–`P24` y Ensayo `restaurar.sh`** | `Pruebas: __/24  |  Ensayo respaldo: [ ] Exitoso` |
| **Dictamen Final** | **`[ ] GO — Aprobado para Operación`** / **`[ ] NO-GO — Acceso Cerrado`** |
| **Responsable Técnico / Firma** | Nombre: _________________________ |

---

## 17. Referencias y Documentación Oficial

### 17.1 Documentación Interna del Repositorio (`LOSANDES_CONSOLIDADO`)
- [AGENTS.md](file:///d:/PY_LOSANDES_CONSOLIDADO/AGENTS.md) — Directrices permanentes de arquitectura, prohibiciones y continuidad.
- [ARQUITECTURA_PRODUCCION.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/ARQUITECTURA_PRODUCCION.md) — Inventario tecnológico, comparativa de alternativas y dimensionamiento.
- [CHECKLIST_PRE_DESPLIEGUE.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/CHECKLIST_PRE_DESPLIEGUE.md) — Lista de verificación `CHK-001`–`CHK-050` y `P01`–`P20`.
- [SEGURIDAD_Y_HARDENING.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/SEGURIDAD_Y_HARDENING.md) — Hardening OS, SSH, Fail2ban, UFW/`DOCKER-USER`, auditoría OWASP y VPN.
- [GUIA_RESPALDO_RESTAURACION.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/GUIA_RESPALDO_RESTAURACION.md) — Estrategia 3-2-1, RPO/RTO, rotación de llave IA y ensayos de restauración.
- [GUIA_ACTUALIZACION_VERSIONES.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/GUIA_ACTUALIZACION_VERSIONES.md) — Ciclo Git, actualizaciones y rollback de aplicación vs BD.
- [DIAGNOSTICO_INCIDENCIAS.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/despliegue-vps/DIAGNOSTICO_INCIDENCIAS.md) — Mantenimiento preventivo y guía detallada de las `28` incidencias.
- [PROCEDIMIENTO_DESPLIEGUE_MIGRACION_18.md](file:///d:/PY_LOSANDES_CONSOLIDADO/docs/hal078/hal078-2/PROCEDIMIENTO_DESPLIEGUE_MIGRACION_18.md) — Protocolo específico de Migración 18 (`10 × 10 cm`).

### 17.2 Las 18 Fuentes de Documentación Oficial Verificadas (Consultadas `2026-12-02`)

| # | Tecnología / Estándar | URL Oficial Verificada | Fecha de Verificación |
|---|---|---|---|
| 1 | **Next.js** | [https://nextjs.org/docs](https://nextjs.org/docs) | `2026-12-02` |
| 2 | **NestJS** | [https://docs.nestjs.com/](https://docs.nestjs.com/) | `2026-12-02` |
| 3 | **Node.js** | [https://nodejs.org/docs/latest/api/](https://nodejs.org/docs/latest/api/) | `2026-12-02` |
| 4 | **pnpm** | [https://pnpm.io/](https://pnpm.io/) | `2026-12-02` |
| 5 | **PostgreSQL 17** | [https://www.postgresql.org/docs/17/index.html](https://www.postgresql.org/docs/17/index.html) | `2026-12-02` |
| 6 | **Docker Engine** | [https://docs.docker.com/engine/](https://docs.docker.com/engine/) | `2026-12-02` |
| 7 | **Docker Compose** | [https://docs.docker.com/compose/](https://docs.docker.com/compose/) | `2026-12-02` |
| 8 | **GitHub Actions** | [https://docs.github.com/en/actions](https://docs.github.com/en/actions) | `2026-12-02` |
| 9 | **GitHub Releases** | [https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository](https://docs.github.com/en/repositories/releasing-projects-on-github/managing-releases-in-a-repository) | `2026-12-02` |
| 10 | **Debian GNU/Linux** | [https://www.debian.org/doc/](https://www.debian.org/doc/) | `2026-12-02` |
| 11 | **Ubuntu Server** | [https://ubuntu.com/server/docs](https://ubuntu.com/server/docs) | `2026-12-02` |
| 12 | **Nginx** | [https://nginx.org/en/docs/](https://nginx.org/en/docs/) | `2026-12-02` |
| 13 | **OpenSSH** | [https://www.openssh.com/manual.html](https://www.openssh.com/manual.html) | `2026-12-02` |
| 14 | **Fail2ban** | [https://github.com/fail2ban/fail2ban](https://github.com/fail2ban/fail2ban) | `2026-12-02` |
| 15 | **No-IP** | [https://www.noip.com/support](https://www.noip.com/support) | `2026-12-02` |
| 16 | **Let's Encrypt** | [https://letsencrypt.org/docs/](https://letsencrypt.org/docs/) | `2026-12-02` |
| 17 | **Certbot** | [https://certbot.eff.org/](https://certbot.eff.org/) | `2026-12-02` |
| 18 | **OWASP Top 10 y Cheat Sheet Series** | [https://owasp.org/www-project-top-ten/](https://owasp.org/www-project-top-ten/) y [https://cheatsheetseries.owasp.org/](https://cheatsheetseries.owasp.org/) | `2026-12-02` |

---

## 18. Anexos con Configuraciones Completas Listas para Copiar

Todos los anexos siguientes han sido verificados carácter por carácter contra los archivos reales del repositorio en `deploy/` y `.github/workflows/`.

### Anexo A — `deploy/compose.production.yml` (Destino VPS: `/opt/losandes/current/compose.production.yml`)

```yaml
# ==============================================================================
# Docker Compose de Producción / Laboratorio Aislado — Los Andes de América
# ==============================================================================
# Todas las rutas y parámetros críticos se parametrizan mediante ${VAR:-default}
# para operar sin cambios tanto en el VPS (/opt/losandes, /etc/losandes) como
# en entornos de laboratorio Docker aislados.
# ==============================================================================

name: ${SGO_COMPOSE_PROJECT:-losandes-prod}

services:
  base-datos:
    image: postgres:17-bookworm
    restart: unless-stopped
    init: true
    shm_size: 256mb
    security_opt:
      - no-new-privileges:true
    env_file:
      - ${SGO_ENV_FILE:-/etc/losandes/production.env}
    environment:
      POSTGRES_DB: ${POSTGRES_DB:-gestion_operativa}
      POSTGRES_USER: ${POSTGRES_USER:-administrador_bd}
      POSTGRES_PASSWORD_FILE: /run/secrets/contrasena_bd
      POSTGRES_INITDB_ARGS: --encoding=UTF8 --auth-host=scram-sha-256
      TZ: America/Lima
    networks:
      - red_interna_bd
    volumes:
      - ${SGO_DATA_PG_DIR:-/opt/losandes/shared/postgresql}:/var/lib/postgresql/data
    secrets:
      - contrasena_bd
    logging:
      driver: json-file
      options:
        max-size: "20m"
        max-file: "5"
    deploy:
      resources:
        limits:
          cpus: "${SGO_DB_CPU_LIMIT:-1.5}"
          memory: "${SGO_DB_MEM_LIMIT:-1536m}"
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U \"$$POSTGRES_USER\" -d \"$$POSTGRES_DB\""]
      interval: 10s
      timeout: 5s
      retries: 10
      start_period: 20s

  api:
    image: losandes/gestion-operativa-api:${SGO_IMAGE_TAG:-canvas-v11-hal078.2}
    build:
      context: ${SGO_SRC_ROOT:-..}/gestion-operativa-api
      dockerfile: ../deploy/Dockerfile.api
      args:
        NODE_MAX_OLD_SPACE_SIZE: ${SGO_BUILD_MAX_OLD_SPACE_MB:-2048}
    restart: unless-stopped
    init: true
    security_opt:
      - no-new-privileges:true
    cap_drop:
      - ALL
    env_file:
      - ${SGO_ENV_FILE:-/etc/losandes/production.env}
    environment:
      NODE_ENV: production
      PUERTO_API: 4000
      BD_HOST: base-datos
      BD_PUERTO: 5432
      RUTA_ALMACENAMIENTO_LOCAL: /var/lib/losandes/archivos
      SGO_IA_MASTER_KEY_FILE: /run/secrets/llave_maestra_ia
      TZ: America/Lima
    ports:
      - "127.0.0.1:${SGO_PORT_API:-4000}:4000"
    networks:
      - red_interna_bd
      - red_aplicacion
    depends_on:
      base-datos:
        condition: service_healthy
    volumes:
      - ${SGO_DATA_DOCS_DIR:-/opt/losandes/shared/documentos}:/var/lib/losandes/archivos
    secrets:
      - llave_maestra_ia
    logging:
      driver: json-file
      options:
        max-size: "20m"
        max-file: "5"
    deploy:
      resources:
        limits:
          cpus: "${SGO_API_CPU_LIMIT:-1.5}"
          memory: "${SGO_API_MEM_LIMIT:-1024m}"
    healthcheck:
      test:
        [
          "CMD",
          "node",
          "-e",
          "const http=require('http');const req=http.get('http://127.0.0.1:4000/api/v1/autenticacion/estado-inicial',(res)=>{res.resume();process.exit(res.statusCode>=200&&res.statusCode<400?0:1);});req.on('error',()=>process.exit(1));req.setTimeout(4000,()=>{req.destroy();process.exit(1);});"
        ]
      interval: 20s
      timeout: 5s
      retries: 5
      start_period: 25s

  web:
    image: losandes/gestion-operativa-web:${SGO_IMAGE_TAG:-canvas-v11-hal078.2}
    build:
      context: ${SGO_SRC_ROOT:-..}/gestion-operativa-web
      dockerfile: ../deploy/Dockerfile.web
      args:
        NEXT_PUBLIC_API_URL: ${NEXT_PUBLIC_API_URL:-/api/v1}
        NODE_MAX_OLD_SPACE_SIZE: ${SGO_BUILD_MAX_OLD_SPACE_MB:-2048}
    restart: unless-stopped
    init: true
    security_opt:
      - no-new-privileges:true
    cap_drop:
      - ALL
    environment:
      NODE_ENV: production
      NEXT_TELEMETRY_DISABLED: "1"
      PORT: "3000"
      HOSTNAME: 0.0.0.0
      TZ: America/Lima
    ports:
      - "127.0.0.1:${SGO_PORT_WEB:-3000}:3000"
    networks:
      - red_aplicacion
    depends_on:
      api:
        condition: service_healthy
    logging:
      driver: json-file
      options:
        max-size: "20m"
        max-file: "5"
    deploy:
      resources:
        limits:
          cpus: "${SGO_WEB_CPU_LIMIT:-1.0}"
          memory: "${SGO_WEB_MEM_LIMIT:-768m}"
    healthcheck:
      test:
        [
          "CMD",
          "node",
          "-e",
          "const http=require('http');const req=http.get('http://127.0.0.1:3000/iniciar-sesion',(res)=>{res.resume();process.exit(res.statusCode>=200&&res.statusCode<400?0:1);});req.on('error',()=>process.exit(1));req.setTimeout(4000,()=>{req.destroy();process.exit(1);});"
        ]
      interval: 20s
      timeout: 5s
      retries: 5
      start_period: 25s

networks:
  red_interna_bd:
    driver: bridge
    internal: true
  red_aplicacion:
    driver: bridge

secrets:
  contrasena_bd:
    file: ${SGO_SECRET_DB_FILE:-/etc/losandes/secrets/contrasena-bd.txt}
  llave_maestra_ia:
    file: ${SGO_SECRET_IA_FILE:-/etc/losandes/secrets/llave-maestra-ia.txt}
```

### Anexo B — `deploy/.env.example` (Plantilla para `/etc/losandes/production.env`, modo `0600`)

```ini
# ==============================================================================
# Plantilla de Configuración de Producción — /etc/losandes/production.env
# Sistema de Gestión Operativa — Los Andes de América
# ==============================================================================
# INSTRUCCIONES:
#   1. Copiar a /etc/losandes/production.env con permisos 0600 (solo root).
#   2. Reemplazar TODOS los valores marcados como <REEMPLAZAR_...> con secretos
#      reales únicos generados en el servidor (ej. openssl rand -hex 24).
#   3. Nunca versionar este archivo con credenciales reales en Git.
# ==============================================================================

# --- Entorno de ejecución API ---
NODE_ENV=production
PUERTO_API=4000
WEB_ORIGEN=https://losandes-operaciones.ddns.net

# --- PostgreSQL 17 (servicio base-datos en Docker Compose) ---
# Nota: POSTGRES_PASSWORD_FILE se monta por Compose en /run/secrets/contrasena_bd
# desde /etc/losandes/secrets/contrasena-bd.txt
POSTGRES_DB=gestion_operativa
POSTGRES_USER=administrador_bd

# --- Conexiones de la API hacia PostgreSQL (roles segregados RLS) ---
BD_HOST=base-datos
BD_PUERTO=5432
BD_NOMBRE=gestion_operativa
BD_USUARIO_AUTH=conexion_autenticacion
BD_CONTRASENA_AUTH=<REEMPLAZAR_CONTRASENA_CONEXION_AUTENTICACION>
BD_USUARIO_OPERATIVO=conexion_operativa
BD_CONTRASENA_OPERATIVO=<REEMPLAZAR_CONTRASENA_CONEXION_OPERATIVA>

# --- Almacenamiento privado de documentos ---
RUTA_ALMACENAMIENTO_LOCAL=/var/lib/losandes/archivos

# --- Cifrado Multi-IA (AES-256-GCM) y modo simulador ---
# La llave maestra vigente (>=16 caracteres) se monta como Docker secret en
# /run/secrets/llave_maestra_ia desde /etc/losandes/secrets/llave-maestra-ia.txt
SGO_IA_MASTER_KEY_FILE=/run/secrets/llave_maestra_ia
# Opcional: definir únicamente durante rotación controlada de llave maestra IA
SGO_IA_PREVIOUS_MASTER_KEY=
# En producción debe permanecer estrictamente en false
SGO_PERMITIR_SIMULADOR_IA=false

# --- Compilación Frontend Web (Next.js 15 build-arg) ---
NEXT_PUBLIC_API_URL=/api/v1

# --- Etiqueta de imágenes Docker desplegadas ---
SGO_IMAGE_TAG=canvas-v11-hal078.2

# --- Compilación en el propio VPS (Alternativa B) ---
# En /opt/losandes/current usar SGO_SRC_ROOT=. ; desde clon Git local (deploy/) usar ..
SGO_SRC_ROOT=.
SGO_BUILD_MAX_OLD_SPACE_MB=2048
SGO_GIT_REPO=https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO.git

# --- Parametrización opcional de Compose / Laboratorio Aislado ---
# Descomentar y ajustar únicamente si se requiere personalizar puertos o rutas
# SGO_COMPOSE_PROJECT=losandes-prod
# SGO_PORT_API=4000
# SGO_PORT_WEB=3000
# SGO_ENV_FILE=/etc/losandes/production.env
# SGO_DATA_PG_DIR=/opt/losandes/shared/postgresql
# SGO_DATA_DOCS_DIR=/opt/losandes/shared/documentos
# SGO_SECRET_DB_FILE=/etc/losandes/secrets/contrasena-bd.txt
# SGO_SECRET_IA_FILE=/etc/losandes/secrets/llave-maestra-ia.txt
```

### Anexo C — `deploy/nginx/losandes.conf` (Destino VPS: `/etc/nginx/sites-available/losandes.conf`)

```nginx
# ==============================================================================
# Proxy Inverso Nginx — Sistema de Gestión Operativa Los Andes de América
# Destino en VPS: /etc/nginx/sites-available/losandes.conf
# Enlazar en:     /etc/nginx/sites-enabled/losandes.conf
# Prerrequisito:  /etc/nginx/snippets/seguridad-losandes.conf
# ==============================================================================

# Límite estricto de tasa para endpoint de inicio de sesión (anti fuerza bruta)
limit_req_zone $binary_remote_addr zone=losandes_login:10m rate=10r/m;

# Manejo seguro de cabecera Connection para Upgrade
map $http_upgrade $connection_upgrade {
    default upgrade;
    ''      close;
}

# ------------------------------------------------------------------------------
# Servidor HTTP (:80): ACME HTTP-01 (Certbot) y redirección permanente a HTTPS
# ------------------------------------------------------------------------------
server {
    listen 80;
    listen [::]:80;
    server_name losandes-operaciones.ddns.net;

    server_tokens off;

    # Permitir validación HTTP-01 de Let's Encrypt / Certbot sin redirigir a HTTPS
    location ^~ /.well-known/acme-challenge/ {
        root /var/www/certbot;
        default_type "text/plain";
        allow all;
        try_files $uri =404;
    }

    location / {
        return 301 https://$host$request_uri;
    }
}

# ------------------------------------------------------------------------------
# Servidor HTTPS (:443): Terminación TLS moderna y proxy a API (:4000) + Web (:3000)
# ------------------------------------------------------------------------------
server {
    listen 443 ssl http2;
    listen [::]:443 ssl http2;
    server_name losandes-operaciones.ddns.net;

    # Certificados gestionados por Certbot / Let's Encrypt
    ssl_certificate     /etc/letsencrypt/live/losandes-operaciones.ddns.net/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/losandes-operaciones.ddns.net/privkey.pem;
    ssl_trusted_certificate /etc/letsencrypt/live/losandes-operaciones.ddns.net/chain.pem;

    # Perfil TLS moderno (TLS 1.2 y TLS 1.3)
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_ciphers ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305;
    ssl_prefer_server_ciphers off;
    ssl_session_timeout 1d;
    ssl_session_cache shared:LosAndesSSL:10m;
    ssl_session_tickets off;

    # Tamaño máximo coherente con cargas PDF/JSON de hasta 50 MB en Express
    client_max_body_size 55m;
    client_body_timeout 60s;

    # Ocultar cabeceras de tecnología de los backends
    proxy_hide_header X-Powered-By;

    # Cabeceras de seguridad globales del sitio
    include /etc/nginx/snippets/seguridad-losandes.conf;

    # Bitácoras dedicadas por sitio
    access_log /var/log/nginx/losandes.access.log;
    error_log  /var/log/nginx/losandes.error.log warn;

    # --------------------------------------------------------------------------
    # Inicio de sesión protegido por limit_req_zone + sin caché
    # --------------------------------------------------------------------------
    location = /api/v1/autenticacion/iniciar-sesion {
        limit_req zone=losandes_login burst=5 nodelay;
        limit_req_status 429;

        # Repetir snippet para no perder cabeceras al definir add_header locales
        include /etc/nginx/snippets/seguridad-losandes.conf;
        add_header Cache-Control "private, no-store, no-cache, must-revalidate" always;
        add_header Pragma "no-cache" always;

        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Port $server_port;
        proxy_connect_timeout 10s;
        proxy_send_timeout 30s;
        proxy_read_timeout 30s;
    }

    # --------------------------------------------------------------------------
    # API NestJS (/api/v1/*) directo al puerto loopback 127.0.0.1:4000
    # --------------------------------------------------------------------------
    location ^~ /api/v1/ {
        include /etc/nginx/snippets/seguridad-losandes.conf;
        add_header Cache-Control "private, no-store, no-cache, must-revalidate" always;
        add_header Pragma "no-cache" always;

        proxy_pass http://127.0.0.1:4000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Port $server_port;
        proxy_connect_timeout 10s;
        proxy_send_timeout 120s;
        proxy_read_timeout 120s;
        proxy_request_buffering off;
        proxy_buffer_size 16k;
        proxy_buffers 16 16k;
    }

    # --------------------------------------------------------------------------
    # Activos estáticos inmutables de Next.js 15
    # --------------------------------------------------------------------------
    location ^~ /_next/static/ {
        include /etc/nginx/snippets/seguridad-losandes.conf;
        add_header Cache-Control "public, max-age=31536000, immutable" always;

        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # --------------------------------------------------------------------------
    # Frontend Next.js 15 (App Router) en loopback 127.0.0.1:3000
    # --------------------------------------------------------------------------
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection $connection_upgrade;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header X-Forwarded-Host $host;
        proxy_set_header X-Forwarded-Port $server_port;
        proxy_connect_timeout 10s;
        proxy_send_timeout 60s;
        proxy_read_timeout 60s;
        proxy_buffer_size 16k;
        proxy_buffers 8 16k;
    }
}
```

### Anexo D — `deploy/nginx/snippets/seguridad-losandes.conf` (Destino VPS: `/etc/nginx/snippets/seguridad-losandes.conf`)

```nginx
# ==============================================================================
# Snippet de Seguridad HTTP — Sistema de Gestión Operativa Los Andes de América
# Destino en VPS: /etc/nginx/snippets/seguridad-losandes.conf
# ==============================================================================

server_tokens off;

add_header X-Content-Type-Options "nosniff" always;
add_header X-Frame-Options "SAMEORIGIN" always;
add_header Referrer-Policy "strict-origin-when-cross-origin" always;
add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()" always;
add_header X-Permitted-Cross-Domain-Policies "none" always;

# Política compatible con Next.js 15 (hidratación inline), Canvas CAD V11 (data:/blob:)
# y VisorPdfModal (iframe/object con URLs blob: de mismo origen).
add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; frame-src 'self' blob:; object-src 'self' blob:; worker-src 'self' blob:; media-src 'self' blob:; frame-ancestors 'self'; base-uri 'self'; form-action 'self'; upgrade-insecure-requests;" always;

# Activar HSTS únicamente después de comprobar HTTPS estable y renovación Certbot:
# add_header Strict-Transport-Security "max-age=31536000; includeSubDomains" always;
```

### Anexo E — Unidades `systemd` (`deploy/systemd/losandes-*.service` y `.timer`)

#### `deploy/systemd/losandes-stack.service` -> `/etc/systemd/system/losandes-stack.service`

```ini
[Unit]
Description=Stack Operativo Los Andes de América (Docker Compose)
Documentation=https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO
Requires=docker.service
After=docker.service network-online.target
Wants=network-online.target

[Service]
Type=oneshot
RemainAfterExit=yes
WorkingDirectory=/opt/losandes/current
EnvironmentFile=/etc/losandes/production.env
ExecStart=/usr/bin/docker compose --project-directory /opt/losandes/current --env-file /etc/losandes/production.env -f /opt/losandes/current/compose.production.yml up -d --remove-orphans
ExecStop=/usr/bin/docker compose --project-directory /opt/losandes/current --env-file /etc/losandes/production.env -f /opt/losandes/current/compose.production.yml stop
TimeoutStartSec=180
TimeoutStopSec=120

[Install]
WantedBy=multi-user.target
```

#### `deploy/systemd/losandes-backup.service` -> `/etc/systemd/system/losandes-backup.service`

```ini
[Unit]
Description=Respaldo Automático Diario Los Andes de América (PostgreSQL y Documentos)
After=docker.service losandes-stack.service
Wants=losandes-stack.service

[Service]
Type=oneshot
WorkingDirectory=/opt/losandes
EnvironmentFile=-/etc/losandes/production.env
ExecStart=/opt/losandes/scripts/respaldo.sh --destino /var/backups/losandes
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
```

#### `deploy/systemd/losandes-backup.timer` -> `/etc/systemd/system/losandes-backup.timer`

```ini
[Unit]
Description=Temporizador Diario de Respaldo Los Andes de América (02:30 America/Lima)

[Timer]
OnCalendar=*-*-* 02:30:00 America/Lima
Persistent=true
RandomizedDelaySec=120
Unit=losandes-backup.service

[Install]
WantedBy=timers.target
```

### Anexo F — Configuración SSH Endurecida (`/etc/ssh/sshd_config.d/99-losandes.conf`)

```text
# Hardening SSH — Sistema de Gestión Operativa Los Andes de América
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
ChallengeResponseAuthentication no
PubkeyAuthentication yes
AuthenticationMethods publickey
MaxAuthTries 3
LoginGraceTime 30
PermitEmptyPasswords no
X11Forwarding no
AllowTcpForwarding no
ClientAliveInterval 300
ClientAliveCountMax 2
AllowUsers opsadmin
```

### Anexo G — Configuración Fail2ban (`/etc/fail2ban/jail.local`)

```ini
[DEFAULT]
ignoreip = 127.0.0.1/8 ::1 <REEMPLAZAR_IP_FIJA_OFICINA_O_VACIO>
bantime  = 1h
findtime = 10m
maxretry = 5
backend  = systemd

[sshd]
enabled  = true
port     = ssh
mode     = aggressive
maxretry = 5
findtime = 10m
bantime  = 1h

# Activar ambos jails de Nginx una vez creados /var/log/nginx/access.log y error.log
[nginx-http-auth]
enabled  = true
port     = http,https
logpath  = /var/log/nginx/error.log
maxretry = 5

[nginx-botsearch]
enabled  = true
port     = http,https
logpath  = /var/log/nginx/access.log
maxretry = 3
```

### Anexo H — Fragmento `DOCKER-USER` para `/etc/ufw/after.rules`

```text
# ==============================================================================
# Mitigación Bypass Docker/UFW — Sistema de Gestión Operativa Los Andes
# Bloquea tráfico entrante desde Internet (<INTERFAZ_WAN>) hacia contenedores
# ==============================================================================
*filter
:DOCKER-USER - [0:0]
-A DOCKER-USER -m conntrack --ctstate ESTABLISHED,RELATED -j RETURN
-A DOCKER-USER -i <INTERFAZ_WAN> -j DROP
-A DOCKER-USER -j RETURN
COMMIT
```

### Anexo I — Workflow `.github/workflows/build-production-package.yml`

```yaml
name: Build Production Source Package (VPS Build — Alternativa B)

on:
  workflow_dispatch:
    inputs:
      git_ref:
        description: 'Tag, rama o commit SHA a validar y empaquetar para compilar en el VPS'
        required: true
        default: 'canvas-v11-hal078.2'
        type: string
      retention_days:
        description: 'Días de retención del artefacto en GitHub Actions (1 a 90)'
        required: true
        default: '14'
        type: string

permissions:
  contents: read

jobs:
  verify-and-package:
    name: Verificar Compilación, Seguridad y Empaquetar Fuente (${{ inputs.git_ref }})
    runs-on: ubuntu-24.04

    steps:
      - name: Checkout del repositorio (historial completo para resolver tags/refs)
        uses: actions/checkout@v4
        with:
          fetch-depth: 0

      - name: Validar parámetros y extraer código fuente limpio con git archive
        id: preparar
        env:
          INPUT_GIT_REF: ${{ inputs.git_ref }}
          INPUT_RETENTION_DAYS: ${{ inputs.retention_days }}
        run: |
          set -Eeuo pipefail

          if [[ ! "${INPUT_RETENTION_DAYS}" =~ ^[0-9]+$ ]] || [[ "${INPUT_RETENTION_DAYS}" -lt 1 || "${INPUT_RETENTION_DAYS}" -gt 90 ]]; then
            echo "retention_days debe ser un entero entre 1 y 90." >&2
            exit 1
          fi

          if ! COMMIT_SHA="$(git rev-parse --verify "${INPUT_GIT_REF}^{commit}" 2>/dev/null)"; then
            echo "La referencia Git '${INPUT_GIT_REF}' no existe." >&2
            exit 1
          fi

          REF_SANITIZADA="$(printf '%s' "${INPUT_GIT_REF}" | tr -c 'A-Za-z0-9._-' '-' | sed 's/^-*//;s/-*$//')"
          STAGING_SRC="${RUNNER_TEMP}/staging-src"
          SCAN_DIR="${RUNNER_TEMP}/scan-prod"
          REPORTS_DIR="${RUNNER_TEMP}/security-reports"
          OUTPUT_DIR="${RUNNER_TEMP}/package-out"

          rm -rf "${STAGING_SRC}" "${SCAN_DIR}" "${REPORTS_DIR}" "${OUTPUT_DIR}"
          mkdir -p "${STAGING_SRC}" "${SCAN_DIR}" "${REPORTS_DIR}" "${OUTPUT_DIR}"

          git archive --format=tar "${INPUT_GIT_REF}" | tar -xf - -C "${STAGING_SRC}"

          if [[ ! -d "${STAGING_SRC}/gestion-operativa-api" || ! -d "${STAGING_SRC}/gestion-operativa-web" || ! -d "${STAGING_SRC}/Base_Datos_Gestion_Operativa_v06" ]]; then
            echo "Estructura incompleta en referencia ${INPUT_GIT_REF}." >&2
            exit 1
          fi

          # Si la referencia histórica es previa a Alternativa B, tomar deploy/ actualizado del workspace
          if [[ -f "${STAGING_SRC}/deploy/Dockerfile.api" ]] && grep -q 'build:' "${STAGING_SRC}/deploy/compose.production.yml" 2>/dev/null; then
            DEPLOY_SRC="${STAGING_SRC}/deploy"
          else
            DEPLOY_SRC="${GITHUB_WORKSPACE}/deploy"
          fi

          # Validar sintaxis bash de todos los scripts Linux y YAML de Docker Compose
          for sh in "${DEPLOY_SRC}/scripts/"*.sh; do
            bash -n "${sh}"
          done
          SGO_ENV_FILE=".env.example" docker compose -f "${DEPLOY_SRC}/compose.production.yml" --env-file "${DEPLOY_SRC}/.env.example" config -q

          # Vista exacta de código productivo a escanear (sin datos/ ni secretos/)
          cp -a "${STAGING_SRC}/gestion-operativa-api" "${SCAN_DIR}/gestion-operativa-api"
          cp -a "${STAGING_SRC}/gestion-operativa-web" "${SCAN_DIR}/gestion-operativa-web"
          cp -a "${STAGING_SRC}/Base_Datos_Gestion_Operativa_v06" "${SCAN_DIR}/Base_Datos_Gestion_Operativa_v06"
          cp -a "${DEPLOY_SRC}" "${SCAN_DIR}/deploy"
          rm -rf "${SCAN_DIR}/Base_Datos_Gestion_Operativa_v06/datos" "${SCAN_DIR}/Base_Datos_Gestion_Operativa_v06/secretos"

          {
            echo "commit_sha=${COMMIT_SHA}"
            echo "ref_sanitizada=${REF_SANITIZADA}"
            echo "staging_src=${STAGING_SRC}"
            echo "deploy_src=${DEPLOY_SRC}"
            echo "scan_dir=${SCAN_DIR}"
            echo "reports_dir=${REPORTS_DIR}"
            echo "output_dir=${OUTPUT_DIR}"
            echo "package_name=losandes-${REF_SANITIZADA}-source"
          } >> "${GITHUB_ENV}"

      - name: Configurar pnpm 9.15.9
        uses: pnpm/action-setup@v4
        with:
          version: '9.15.9'

      - name: Configurar Node.js 22
        uses: actions/setup-node@v4
        with:
          node-version: '22'

      - name: Verificar TypeScript y compilación API (gestion-operativa-api)
        run: |
          set -Eeuo pipefail
          cd "${staging_src}/gestion-operativa-api"
          pnpm install --frozen-lockfile --ignore-workspace
          ./node_modules/.bin/tsc --noEmit
          pnpm run build
          rm -rf node_modules dist

      - name: Verificar TypeScript y compilación Web (gestion-operativa-web)
        env:
          NEXT_PUBLIC_API_URL: '/api/v1'
          NEXT_TELEMETRY_DISABLED: '1'
        run: |
          set -Eeuo pipefail
          cd "${staging_src}/gestion-operativa-web"
          pnpm install --frozen-lockfile --ignore-workspace
          ./node_modules/.bin/tsc --noEmit
          pnpm run build
          rm -rf node_modules .next

      - name: Escanear secretos en código fuente y scripts de despliegue (Trivy)
        uses: aquasecurity/trivy-action@0.36.0
        with:
          scan-type: 'fs'
          scan-ref: '${{ env.scan_dir }}'
          scanners: 'secret'
          severity: 'CRITICAL,HIGH,MEDIUM'
          exit-code: '1'

      - name: Escanear vulnerabilidades en dependencias fuente (Trivy JSON)
        uses: aquasecurity/trivy-action@0.36.0
        with:
          scan-type: 'fs'
          scan-ref: '${{ env.scan_dir }}'
          scanners: 'vuln'
          severity: 'CRITICAL,HIGH'
          format: 'json'
          output: '${{ env.reports_dir }}/trivy-fs-deps.json'
          exit-code: '0'

      - name: Generar SBOM SPDX del código fuente productivo
        uses: anchore/sbom-action@v0.24.4
        with:
          path: '${{ env.scan_dir }}'
          format: 'spdx-json'
          output-file: '${{ env.reports_dir }}/sbom-source.spdx.json'

      - name: Ensamblar paquete fuente reproducible Alternativa B (tar.gz + SHA256SUMS + manifest.json)
        env:
          INPUT_GIT_REF: ${{ inputs.git_ref }}
        run: |
          set -Eeuo pipefail

          PKG_ROOT="${RUNNER_TEMP}/pkg-build"
          PKG_DIR="${PKG_ROOT}/${package_name}"
          rm -rf "${PKG_ROOT}"
          mkdir -p \
            "${PKG_DIR}/deploy" \
            "${PKG_DIR}/configuracion/nginx/snippets" \
            "${PKG_DIR}/configuracion/systemd" \
            "${PKG_DIR}/migraciones/base-datos/migraciones" \
            "${PKG_DIR}/migraciones/propuestas_migracion" \
            "${PKG_DIR}/scripts"

          # Compose, plantilla de entorno y Dockerfiles para compilación en VPS
          cp "${deploy_src}/compose.production.yml" "${PKG_DIR}/compose.production.yml"
          cp "${deploy_src}/.env.example" "${PKG_DIR}/.env.example"
          for df in Dockerfile.api Dockerfile.api.dockerignore Dockerfile.web Dockerfile.web.dockerignore; do
            cp "${deploy_src}/${df}" "${PKG_DIR}/deploy/${df}"
          done

          # Código fuente limpio de API y Web (sin .env ni artefactos temporales)
          cp -a "${staging_src}/gestion-operativa-api" "${PKG_DIR}/gestion-operativa-api"
          cp -a "${staging_src}/gestion-operativa-web" "${PKG_DIR}/gestion-operativa-web"
          find "${PKG_DIR}/gestion-operativa-api" "${PKG_DIR}/gestion-operativa-web" \
            -maxdepth 2 -name '.env*' -delete

          # Nginx y systemd
          cp "${deploy_src}/nginx/losandes.conf" "${PKG_DIR}/configuracion/nginx/losandes.conf"
          cp "${deploy_src}/nginx/snippets/seguridad-losandes.conf" "${PKG_DIR}/configuracion/nginx/snippets/seguridad-losandes.conf"
          cp "${deploy_src}/systemd/losandes-stack.service" "${PKG_DIR}/configuracion/systemd/"
          cp "${deploy_src}/systemd/losandes-backup.service" "${PKG_DIR}/configuracion/systemd/"
          cp "${deploy_src}/systemd/losandes-backup.timer" "${PKG_DIR}/configuracion/systemd/"

          # Migraciones y utilidades oficiales de BD
          BD_SRC="${staging_src}/Base_Datos_Gestion_Operativa_v06"
          cp "${BD_SRC}/base-datos/migraciones/"*.sql "${PKG_DIR}/migraciones/base-datos/migraciones/"
          cp "${BD_SRC}/manifiesto.json" "${PKG_DIR}/migraciones/"
          cp "${BD_SRC}/configurar-conexiones.sql" "${PKG_DIR}/migraciones/"
          cp "${BD_SRC}/aplicar-migraciones.py" "${PKG_DIR}/migraciones/"
          cp "${BD_SRC}/inicializar-administrador.py" "${PKG_DIR}/migraciones/"
          cp "${BD_SRC}/requisitos-administracion.txt" "${PKG_DIR}/migraciones/"
          if [[ -d "${BD_SRC}/propuestas_migracion" ]]; then
            cp "${BD_SRC}/propuestas_migracion/"*.sql "${PKG_DIR}/migraciones/propuestas_migracion/"
          fi

          # Scripts Linux operativos
          for sh in instalar.sh verificar.sh respaldo.sh restaurar.sh actualizar.sh; do
            cp "${deploy_src}/scripts/${sh}" "${PKG_DIR}/scripts/${sh}"
            chmod 0750 "${PKG_DIR}/scripts/${sh}"
          done

          # Generar manifest.json
          python3 -c '
          import json, sys, datetime
          manifest = {
            "project": "LOSANDES_CONSOLIDADO",
            "build_mode": "vps-source-build",
            "source_included": True,
            "git_ref": sys.argv[1],
            "image_tag": sys.argv[2],
            "commit_sha": sys.argv[3],
            "target_arch": "any",
            "next_public_api_url": "/api/v1",
            "built_at_utc": datetime.datetime.now(datetime.timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "built_by": "github-actions",
            "images": []
          }
          with open(sys.argv[4], "w", encoding="utf-8") as f:
            json.dump(manifest, f, indent=2)
            f.write("\n")
          ' "${INPUT_GIT_REF}" "${ref_sanitizada}" "${commit_sha}" "${PKG_DIR}/manifest.json"

          # Generar SHA256SUMS interno
          (
            cd "${PKG_DIR}"
            find . -type f ! -name 'SHA256SUMS' | sed 's|^\./||' | LC_ALL=C sort | xargs sha256sum > SHA256SUMS
            sha256sum -c SHA256SUMS >/dev/null
          )

          # Crear paquete fuente final + .sha256
          TAR_FINAL="${output_dir}/${package_name}.tar.gz"
          tar -czf "${TAR_FINAL}" -C "${PKG_ROOT}" "${package_name}"
          (
            cd "${output_dir}"
            sha256sum "${package_name}.tar.gz" > "${package_name}.tar.gz.sha256"
            sha256sum -c "${package_name}.tar.gz.sha256"
          )
          cp "${PKG_DIR}/SHA256SUMS" "${output_dir}/SHA256SUMS"
          cp "${PKG_DIR}/manifest.json" "${output_dir}/manifest.json"

          # Resumen de seguridad en GitHub Step Summary
          python3 -c '
          import json, glob, os
          summary = ["### Resumen de Empaquetado Fuente (Alternativa B) y Seguridad\n"]
          for path in sorted(glob.glob(os.environ["reports_dir"] + "/trivy-*.json")):
              data = json.load(open(path, "r", encoding="utf-8"))
              counts = {"CRITICAL": 0, "HIGH": 0}
              for res in data.get("Results") or []:
                  for v in res.get("Vulnerabilities") or []:
                      sev = v.get("Severity", "")
                      if sev in counts:
                          counts[sev] += 1
              crit = counts["CRITICAL"]
              high = counts["HIGH"]
              summary.append(f"- `{os.path.basename(path)}`: CRITICAL={crit}, HIGH={high}")
          open(os.environ["GITHUB_STEP_SUMMARY"], "a", encoding="utf-8").write("\n".join(summary) + "\n")
          '

      - name: Subir artefacto de paquete fuente verificado
        uses: actions/upload-artifact@v4
        with:
          name: ${{ env.package_name }}
          path: |
            ${{ env.output_dir }}/${{ env.package_name }}.tar.gz
            ${{ env.output_dir }}/${{ env.package_name }}.tar.gz.sha256
            ${{ env.output_dir }}/SHA256SUMS
            ${{ env.output_dir }}/manifest.json
          retention-days: ${{ inputs.retention_days }}
          if-no-files-found: error

      - name: Subir reportes de seguridad Trivy y SBOM SPDX
        uses: actions/upload-artifact@v4
        with:
          name: security-sbom-${{ env.package_name }}
          path: ${{ env.reports_dir }}/
          retention-days: ${{ inputs.retention_days }}
          if-no-files-found: error
```

### Anexo J — Ubicación Exacta y Guía de Uso Rápido de Scripts y Dockerfiles

| Artefacto | Ruta en Repositorio | Ruta Operativa en VPS | Uso Rápido / Banderas Exactas |
|---|---|---|---|
| **Empaquetador Windows** | [deploy/scripts/empaquetar.ps1](file:///d:/PY_LOSANDES_CONSOLIDADO/deploy/scripts/empaquetar.ps1) | *(Solo PC Windows)* | `.\deploy\scripts\empaquetar.ps1 -GitRef 'canvas-v11-hal078.2' -OutputDir '.\build-deploy'` (genera `-source.tar.gz`; soporta opcionalmente `-IncluirImagenesDocker -TargetArch 'amd64' -NextPublicApiUrl '/api/v1'`) |
| **Instalador VPS** | [deploy/scripts/instalar.sh](file:///d:/PY_LOSANDES_CONSOLIDADO/deploy/scripts/instalar.sh) | `/opt/losandes/scripts/instalar.sh` | `sudo ./instalar.sh --git-repo <url> --ref <tag\|rama\|sha> \| --paquete <source.tar.gz> \| --origen <dir> [--version <tag>] [--sin-compilar] [--no-levantar] [--sobrescribir-env] [--instalar-systemd]` |
| **Verificador Integral** | [deploy/scripts/verificar.sh](file:///d:/PY_LOSANDES_CONSOLIDADO/deploy/scripts/verificar.sh) | `/opt/losandes/scripts/verificar.sh` | `sudo ./verificar.sh [--compose-file <ruta>] [--env-file <ruta>] [--url <https://...>] [--timeout <seg>]` |
| **Respaldo BD + Docs** | [deploy/scripts/respaldo.sh](file:///d:/PY_LOSANDES_CONSOLIDADO/deploy/scripts/respaldo.sh) | `/opt/losandes/scripts/respaldo.sh` | `sudo ./respaldo.sh [--destino /var/backups/losandes] [--retencion-dias 14] [--gpg-recipient <id> \| --gpg-passphrase-file <ruta>] [--sin-documentos] [--prefijo <texto>]` |
| **Restauración y Ensayo** | [deploy/scripts/restaurar.sh](file:///d:/PY_LOSANDES_CONSOLIDADO/deploy/scripts/restaurar.sh) | `/opt/losandes/scripts/restaurar.sh` | Ensayo: `sudo ./restaurar.sh --modo ensayo --manifiesto <json> [--bd-ensayo <nombre>] [--conservar-ensayo]`<br>Producción: `sudo ./restaurar.sh --modo definitivo --confirmar-reemplazo-total --manifiesto <json>` |
| **Actualización y Rollback** | [deploy/scripts/actualizar.sh](file:///d:/PY_LOSANDES_CONSOLIDADO/deploy/scripts/actualizar.sh) | `/opt/losandes/scripts/actualizar.sh` | Actualizar: `sudo ./actualizar.sh --ref <tag\|rama\|sha> [--git-repo <url>] \| --paquete <source.tar.gz> [--sha256-file <ruta>] [--omitir-respaldo] [--confirmar]`<br>Rollback: `sudo ./actualizar.sh --rollback <version> [--recompilar] [--confirmar]` |
| **Dockerfile API** | [deploy/Dockerfile.api](file:///d:/PY_LOSANDES_CONSOLIDADO/deploy/Dockerfile.api) | `/opt/losandes/current/deploy/Dockerfile.api` *(Build VPS)* | Imagen multi-stage `node:22-bookworm-slim` + `pnpm@9.15.9` + `ARG NODE_MAX_OLD_SPACE_SIZE=2048` + `/opt/pyvenv` (`pymupdf`, `pypdf`) + `uid=10001(sgoapi)` + `/usr/bin/tini` (`Dockerfile.api.dockerignore`) |
| **Dockerfile Web** | [deploy/Dockerfile.web](file:///d:/PY_LOSANDES_CONSOLIDADO/deploy/Dockerfile.web) | `/opt/losandes/current/deploy/Dockerfile.web` *(Build VPS)* | Imagen multi-stage `node:22-bookworm-slim` + `pnpm@9.15.9` + `ARG NEXT_PUBLIC_API_URL=/api/v1` + `ARG NODE_MAX_OLD_SPACE_SIZE=2048` + `uid=10002(sgoweb)` + `/usr/bin/tini` (`Dockerfile.web.dockerignore`) |
