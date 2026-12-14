#!/usr/bin/env bash
# ==============================================================================
# instalar.sh — Instalación inicial (Alternativa B: compilación en el VPS)
# Sistema de Gestión Operativa — Los Andes de América
# ==============================================================================
set -Eeuo pipefail
IFS=$'\n\t'

readonly RUTA_BASE="/opt/losandes"
readonly RUTA_REPO="${RUTA_BASE}/repo"
readonly RUTA_RELEASES="${RUTA_BASE}/releases"
readonly RUTA_SHARED="${RUTA_BASE}/shared"
readonly RUTA_DOCS="${RUTA_SHARED}/documentos"
readonly RUTA_PG="${RUTA_SHARED}/postgresql"
readonly RUTA_LOGS="${RUTA_SHARED}/logs"
readonly RUTA_SCRIPTS="${RUTA_BASE}/scripts"
readonly RUTA_CONFIG="${RUTA_BASE}/configuracion"
readonly RUTA_CURRENT="${RUTA_BASE}/current"
readonly RUTA_ETC="/etc/losandes"
readonly RUTA_SECRETS="${RUTA_ETC}/secrets"
readonly RUTA_BACKUPS="/var/backups/losandes"

readonly UID_API=10001
readonly GID_API=10001
readonly REPO_DEFECTO="https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO.git"

ORIGEN=""
PAQUETE_TAR=""
GIT_REPO=""
GIT_REF=""
VERSION_RELEASE=""
NO_LEVANTAR=false
SIN_COMPILAR=false
SOBRESCRIBIR_ENV=false
INSTALAR_SYSTEMD=false
DIR_TEMP=""

log_info()  { printf '[%s] [INFO]  %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"; }
log_warn()  { printf '[%s] [WARN]  %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*" >&2; }
log_error() { printf '[%s] [ERROR] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*" >&2; }

limpiar() {
  if [[ -n "${DIR_TEMP}" && -d "${DIR_TEMP}" ]]; then
    rm -rf "${DIR_TEMP}"
  fi
}
trap limpiar EXIT

manejar_error() {
  local linea="$1"
  log_error "Fallo en instalar.sh (línea ${linea}). Ningún secreto ha sido modificado ni impreso."
}
trap 'manejar_error $LINENO' ERR

mostrar_ayuda() {
  cat <<'EOF'
Uso:
  sudo ./instalar.sh --paquete <losandes-...-source.tar.gz> [OPCIONES]
  sudo ./instalar.sh --git-repo <url> --ref <tag|rama|sha> [OPCIONES]
  sudo ./instalar.sh --origen <directorio> [OPCIONES]

Prepara la estructura de directorios en /opt/losandes, instala el árbol limpio del
release, compila secuencialmente las imágenes Docker en el VPS (api y luego web con
Docker BuildKit) y actualiza /opt/losandes/current sin sobrescribir configuración ni secretos.

Opciones:
  --paquete <ruta.tar.gz>   Paquete fuente verificado (losandes-<ref>-source.tar.gz)
  --git-repo <url>          URL Git del repositorio para exportar mediante git archive
  --ref <tag|rama|sha>      Referencia Git a instalar cuando se usa --git-repo o /opt/losandes/repo
  --origen <directorio>     Directorio ya extraído o clonado (contiene compose o deploy/)
  --version <etiqueta>      Nombre del release bajo /opt/losandes/releases/<etiqueta>
  --sin-compilar            Prepara archivos/secretos sin ejecutar docker compose build
  --no-levantar             Prepara y compila imágenes sin ejecutar docker compose up
  --sobrescribir-env        Permite reemplazar /etc/losandes/production.env previa confirmación
  --instalar-systemd        Copia unidades systemd a /etc/systemd/system y recarga daemon
  -h, --help                Muestra esta ayuda
EOF
}

parsear_argumentos() {
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --paquete)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --paquete"; exit 2; }
        PAQUETE_TAR="$2"
        shift 2
        ;;
      --git-repo)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --git-repo"; exit 2; }
        GIT_REPO="$2"
        shift 2
        ;;
      --ref)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --ref"; exit 2; }
        GIT_REF="$2"
        shift 2
        ;;
      --origen)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --origen"; exit 2; }
        ORIGEN="$2"
        shift 2
        ;;
      --version)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --version"; exit 2; }
        VERSION_RELEASE="$2"
        shift 2
        ;;
      --sin-compilar)
        SIN_COMPILAR=true
        shift
        ;;
      --no-levantar)
        NO_LEVANTAR=true
        shift
        ;;
      --sobrescribir-env)
        SOBRESCRIBIR_ENV=true
        shift
        ;;
      --instalar-systemd)
        INSTALAR_SYSTEMD=true
        shift
        ;;
      -h|--help)
        mostrar_ayuda
        exit 0
        ;;
      *)
        log_error "Opción no reconocida: $1"
        mostrar_ayuda
        exit 2
        ;;
    esac
  done
}

verificar_prerrequisitos() {
  if [[ "${EUID}" -ne 0 ]]; then
    log_error "Este script debe ejecutarse como root (ej. sudo ./instalar.sh)."
    exit 1
  fi

  local cmd
  for cmd in docker sha256sum tar gzip ln cp mkdir chmod chown free awk; do
    command -v "${cmd}" >/dev/null 2>&1 || {
      log_error "Prerrequisito faltante en el sistema: ${cmd}"
      exit 1
    }
  done

  if [[ -n "${GIT_REPO}" || -n "${GIT_REF}" ]]; then
    command -v git >/dev/null 2>&1 || {
      log_error "Prerrequisito faltante para --git-repo/--ref: git"
      exit 1
    }
  fi

  if ! docker compose version >/dev/null 2>&1; then
    log_error "Docker Compose v2 no está disponible (docker compose version falló)."
    exit 1
  fi

  if ! docker info >/dev/null 2>&1; then
    log_error "El daemon de Docker no está en ejecución o no es accesible."
    exit 1
  fi
}

arquitectura_host() {
  local arch
  arch="$(uname -m)"
  case "${arch}" in
    x86_64|amd64) echo "amd64" ;;
    aarch64|arm64) echo "arm64" ;;
    *)
      log_error "Arquitectura Linux no soportada: ${arch}"
      exit 1
      ;;
  esac
}

leer_campo_manifest() {
  local archivo="$1"
  local campo="$2"
  if command -v python3 >/dev/null 2>&1; then
    python3 -c 'import json,sys; d=json.load(open(sys.argv[1],"r",encoding="utf-8")); print(d.get(sys.argv[2],""))' "${archivo}" "${campo}"
  else
    sed -n "s/.*\"${campo}\"[[:space:]]*:[[:space:]]*\"\([^\"]*\)\".*/\1/p" "${archivo}" | head -n 1
  fi
}

leer_var_env_segura() {
  local clave="$1"
  local defecto="$2"
  local archivo="${RUTA_ETC}/production.env"
  if [[ -r "${archivo}" ]]; then
    local valor
    valor="$(grep -E "^${clave}=" "${archivo}" | tail -n 1 | cut -d'=' -f2- | tr -d '\r' || true)"
    if [[ -n "${valor}" ]]; then
      printf '%s' "${valor}"
      return 0
    fi
  fi
  printf '%s' "${defecto}"
}

preparar_origen() {
  local modos=0
  [[ -n "${PAQUETE_TAR}" ]] && modos=$((modos + 1))
  [[ -n "${ORIGEN}" ]] && modos=$((modos + 1))
  [[ -n "${GIT_REPO}" || -n "${GIT_REF}" ]] && modos=$((modos + 1))

  if [[ "${modos}" -gt 1 ]]; then
    log_error "Especifique únicamente uno de: --paquete, --origen o (--git-repo / --ref)."
    exit 2
  fi

  if [[ -n "${GIT_REPO}" || -n "${GIT_REF}" ]]; then
    [[ -n "${GIT_REF}" ]] || GIT_REF="canvas-v11-hal078.2"
    if [[ -z "${GIT_REPO}" ]]; then
      GIT_REPO="$(leer_var_env_segura "SGO_GIT_REPO" "${REPO_DEFECTO}")"
    fi
    if [[ -d "${RUTA_REPO}/.git" ]]; then
      log_info "Actualizando espejo Git local en ${RUTA_REPO}..."
      git -C "${RUTA_REPO}" remote set-url origin "${GIT_REPO}"
      git -C "${RUTA_REPO}" fetch --prune --tags origin
    else
      log_info "Clonando repositorio desde ${GIT_REPO} hacia ${RUTA_REPO}..."
      rm -rf "${RUTA_REPO}"
      git clone --tags "${GIT_REPO}" "${RUTA_REPO}"
    fi

    local commit_sha ref_sanitizada
    if ! commit_sha="$(git -C "${RUTA_REPO}" rev-parse --verify "${GIT_REF}^{commit}" 2>/dev/null)"; then
      if ! commit_sha="$(git -C "${RUTA_REPO}" rev-parse --verify "origin/${GIT_REF}^{commit}" 2>/dev/null)"; then
        log_error "No se encontró la referencia Git '${GIT_REF}' en ${GIT_REPO}."
        exit 1
      fi
      GIT_REF="origin/${GIT_REF}"
    fi

    DIR_TEMP="$(mktemp -d /tmp/losandes-install.XXXXXX)"
    chmod 0700 "${DIR_TEMP}"
    log_info "Extrayendo árbol limpio sin .git ni secretos mediante git archive (${GIT_REF} / ${commit_sha:0:8})..."
    git -C "${RUTA_REPO}" archive --format=tar "${commit_sha}" | tar -xf - -C "${DIR_TEMP}"
    ORIGEN="${DIR_TEMP}"
    ref_sanitizada="$(printf '%s' "${GIT_REF#origin/}" | tr -c 'A-Za-z0-9._-' '-' | sed 's/^-*//;s/-*$//')"
    [[ -z "${VERSION_RELEASE}" ]] && VERSION_RELEASE="${ref_sanitizada}"

  elif [[ -n "${PAQUETE_TAR}" ]]; then
    [[ -f "${PAQUETE_TAR}" ]] || { log_error "No existe el paquete: ${PAQUETE_TAR}"; exit 1; }
    local dir_sha sha_abs
    dir_sha="$(cd "$(dirname "${PAQUETE_TAR}")" && pwd)"
    if [[ -f "${PAQUETE_TAR}.sha256" ]]; then
      sha_abs="${dir_sha}/$(basename "${PAQUETE_TAR}.sha256")"
      log_info "Verificando integridad SHA-256 del paquete..."
      (cd "${dir_sha}" && sha256sum -c "${sha_abs}")
    else
      log_warn "No se encontró ${PAQUETE_TAR}.sha256; se verificará SHA256SUMS interno tras extraer."
    fi
    DIR_TEMP="$(mktemp -d /tmp/losandes-install.XXXXXX)"
    chmod 0700 "${DIR_TEMP}"
    tar -xzf "${PAQUETE_TAR}" -C "${DIR_TEMP}"
    local subdirs
    subdirs="$(find "${DIR_TEMP}" -mindepth 1 -maxdepth 1 -type d | wc -l)"
    if [[ ! -f "${DIR_TEMP}/compose.production.yml" && ! -f "${DIR_TEMP}/deploy/compose.production.yml" && "${subdirs}" -eq 1 ]]; then
      ORIGEN="$(find "${DIR_TEMP}" -mindepth 1 -maxdepth 1 -type d)"
    else
      ORIGEN="${DIR_TEMP}"
    fi
  elif [[ -z "${ORIGEN}" ]]; then
    ORIGEN="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
    if [[ ! -f "${ORIGEN}/compose.production.yml" && -f "${ORIGEN}/../compose.production.yml" ]]; then
      ORIGEN="$(cd "${ORIGEN}/.." && pwd)"
    fi
    if [[ ! -d "${ORIGEN}/gestion-operativa-api" && -d "${ORIGEN}/../gestion-operativa-api" ]]; then
      ORIGEN="$(cd "${ORIGEN}/.." && pwd)"
    fi
  fi

  [[ -d "${ORIGEN}" ]] || { log_error "El directorio de origen no existe: ${ORIGEN}"; exit 1; }
  if [[ ! -f "${ORIGEN}/compose.production.yml" && ! -f "${ORIGEN}/deploy/compose.production.yml" ]]; then
    log_error "No se encontró compose.production.yml ni deploy/compose.production.yml en ${ORIGEN}."
    exit 1
  fi

  if [[ -f "${ORIGEN}/SHA256SUMS" ]]; then
    log_info "Validando sumas internas SHA256SUMS del paquete..."
    (cd "${ORIGEN}" && sha256sum -c SHA256SUMS >/dev/null)
    log_info "Integridad interna del paquete verificada correctamente."
  fi

  if [[ -f "${ORIGEN}/manifest.json" ]]; then
    local arch_paquete arch_local
    arch_paquete="$(leer_campo_manifest "${ORIGEN}/manifest.json" "target_arch")"
    arch_local="$(arquitectura_host)"
    if [[ -n "${arch_paquete}" && "${arch_paquete}" != "any" && "${arch_paquete}" != "${arch_local}" ]]; then
      log_error "Arquitectura incompatible: el paquete es '${arch_paquete}' y el VPS es '${arch_local}'."
      exit 1
    fi
    if [[ -z "${VERSION_RELEASE}" ]]; then
      VERSION_RELEASE="$(leer_campo_manifest "${ORIGEN}/manifest.json" "image_tag")"
      [[ -n "${VERSION_RELEASE}" ]] || VERSION_RELEASE="$(leer_campo_manifest "${ORIGEN}/manifest.json" "git_ref")"
    fi
  fi

  [[ -n "${VERSION_RELEASE}" ]] || VERSION_RELEASE="release-$(date '+%Y%m%d-%H%M%S')"
  if [[ ! "${VERSION_RELEASE}" =~ ^[A-Za-z0-9._-]+$ ]]; then
    log_error "Etiqueta de versión inválida: ${VERSION_RELEASE}"
    exit 1
  fi
}

crear_estructura_directorios() {
  log_info "Creando estructura oficial de directorios y permisos estrictos..."
  mkdir -p \
    "${RUTA_RELEASES}" \
    "${RUTA_PG}" \
    "${RUTA_DOCS}/archivo-documental" \
    "${RUTA_DOCS}/borradores-pdf" \
    "${RUTA_DOCS}/documentos-deposito" \
    "${RUTA_DOCS}/comprobantes-financieros" \
    "${RUTA_DOCS}/evidencias-asistencia" \
    "${RUTA_DOCS}/evidencias-acceso" \
    "${RUTA_DOCS}/documentos-aduaneros" \
    "${RUTA_LOGS}" \
    "${RUTA_SCRIPTS}" \
    "${RUTA_CONFIG}" \
    "${RUTA_SECRETS}" \
    "${RUTA_BACKUPS}/postgresql" \
    "${RUTA_BACKUPS}/documentos" \
    "${RUTA_BACKUPS}/manifiestos"

  chown root:root "${RUTA_BASE}" "${RUTA_RELEASES}" "${RUTA_SHARED}" "${RUTA_LOGS}" "${RUTA_SCRIPTS}" "${RUTA_CONFIG}"
  chmod 0755 "${RUTA_BASE}" "${RUTA_RELEASES}" "${RUTA_SHARED}" "${RUTA_SCRIPTS}" "${RUTA_CONFIG}"
  chmod 0750 "${RUTA_LOGS}"

  chown -R "${UID_API}:${GID_API}" "${RUTA_DOCS}"
  find "${RUTA_DOCS}" -type d -exec chmod 0750 {} \;

  if [[ -z "$(ls -A "${RUTA_PG}" 2>/dev/null)" ]]; then
    chmod 0700 "${RUTA_PG}"
  fi

  chown root:root "${RUTA_ETC}" "${RUTA_SECRETS}" "${RUTA_BACKUPS}" "${RUTA_BACKUPS}/postgresql" "${RUTA_BACKUPS}/documentos" "${RUTA_BACKUPS}/manifiestos"
  chmod 0750 "${RUTA_ETC}"
  chmod 0700 "${RUTA_SECRETS}" "${RUTA_BACKUPS}" "${RUTA_BACKUPS}/postgresql" "${RUTA_BACKUPS}/documentos" "${RUTA_BACKUPS}/manifiestos"
}

preparar_configuracion_y_secretos() {
  local env_destino="${RUTA_ETC}/production.env"
  local env_ejemplo=""
  if [[ -f "${ORIGEN}/.env.example" ]]; then
    env_ejemplo="${ORIGEN}/.env.example"
  elif [[ -f "${ORIGEN}/deploy/.env.example" ]]; then
    env_ejemplo="${ORIGEN}/deploy/.env.example"
  fi

  if [[ -f "${env_destino}" ]]; then
    if [[ "${SOBRESCRIBIR_ENV}" == "true" ]]; then
      if [[ ! -t 0 ]]; then
        log_error "La sobrescritura de ${env_destino} requiere confirmación interactiva en terminal."
        exit 1
      fi
      printf "ADVERTENCIA: Está por sobrescribir %s. Escriba 'SOBRESCRIBIR ENV' para confirmar: " "${env_destino}"
      local resp
      read -r resp
      if [[ "${resp}" != "SOBRESCRIBIR ENV" ]]; then
        log_error "Operación cancelada. ${env_destino} se mantiene intacto."
        exit 1
      fi
      cp "${env_destino}" "${env_destino}.bak.$(date '+%Y%m%d-%H%M%S')"
      cp "${env_ejemplo}" "${env_destino}"
      chown root:root "${env_destino}"
      chmod 0600 "${env_destino}"
      log_warn "${env_destino} fue reemplazado desde plantilla (respaldo previo guardado)."
    else
      log_info "Se conserva ${env_destino} existente sin modificaciones."
      chmod 0600 "${env_destino}"
    fi
  elif [[ -n "${env_ejemplo}" ]]; then
    cp "${env_ejemplo}" "${env_destino}"
    chown root:root "${env_destino}"
    chmod 0600 "${env_destino}"
    log_warn "Se creó plantilla inicial en ${env_destino}. Edítela y reemplace los valores <REEMPLAZAR_...> antes de iniciar."
  fi

  # Asegurar SGO_SRC_ROOT=. y SGO_IMAGE_TAG actualizado en production.env si existe
  if [[ -f "${env_destino}" ]]; then
    if grep -q '^SGO_SRC_ROOT=' "${env_destino}"; then
      sed -i "s|^SGO_SRC_ROOT=.*|SGO_SRC_ROOT=.|" "${env_destino}"
    else
      printf '\nSGO_SRC_ROOT=.\n' >> "${env_destino}"
    fi
    if grep -q '^SGO_IMAGE_TAG=' "${env_destino}"; then
      sed -i "s|^SGO_IMAGE_TAG=.*|SGO_IMAGE_TAG=${VERSION_RELEASE}|" "${env_destino}"
    else
      printf 'SGO_IMAGE_TAG=%s\n' "${VERSION_RELEASE}" >> "${env_destino}"
    fi
    chmod 0600 "${env_destino}"
  fi

  local sec_bd="${RUTA_SECRETS}/contrasena-bd.txt"
  local sec_ia="${RUTA_SECRETS}/llave-maestra-ia.txt"

  if [[ -f "${sec_bd}" ]]; then
    chown root:root "${sec_bd}"
    chmod 0600 "${sec_bd}"
  else
    log_warn "Falta ${sec_bd}. Genérelo con: openssl rand -hex 24 | tr -d '\\n' > ${sec_bd} && chmod 0600 ${sec_bd}"
  fi

  if [[ -f "${sec_ia}" ]]; then
    chown root:"${GID_API}" "${sec_ia}"
    chmod 0640 "${sec_ia}"
  else
    log_warn "Falta ${sec_ia}. Genérelo con: openssl rand -hex 32 | tr -d '\\n' > ${sec_ia} && chown root:${GID_API} ${sec_ia} && chmod 0640 ${sec_ia}"
  fi
}

instalar_release_y_symlink() {
  local destino_release="${RUTA_RELEASES}/${VERSION_RELEASE}"
  if [[ -d "${destino_release}" ]]; then
    if [[ -t 0 ]]; then
      printf "El release '%s' ya existe en %s. ¿Desea actualizar sus archivos? [s/N]: " "${VERSION_RELEASE}" "${destino_release}"
      local confirm
      read -r confirm
      if [[ "${confirm}" != "s" && "${confirm}" != "S" ]]; then
        log_error "Instalación cancelada para proteger el release existente."
        exit 1
      fi
    else
      log_warn "Actualizando archivos en release existente: ${destino_release}"
    fi
  fi

  log_info "Instalando release '${VERSION_RELEASE}' en ${destino_release}..."
  mkdir -p "${destino_release}/deploy"

  local compose_src env_src deploy_dir scripts_src nginx_src systemd_src
  if [[ -f "${ORIGEN}/compose.production.yml" ]]; then
    compose_src="${ORIGEN}/compose.production.yml"
    env_src="${ORIGEN}/.env.example"
  else
    compose_src="${ORIGEN}/deploy/compose.production.yml"
    env_src="${ORIGEN}/deploy/.env.example"
  fi
  if [[ -d "${ORIGEN}/deploy" ]]; then
    deploy_dir="${ORIGEN}/deploy"
  else
    deploy_dir="${ORIGEN}"
  fi

  cp "${compose_src}" "${destino_release}/compose.production.yml"
  [[ -f "${env_src}" ]] && cp "${env_src}" "${destino_release}/.env.example"
  [[ -f "${ORIGEN}/manifest.json" ]] && cp "${ORIGEN}/manifest.json" "${destino_release}/manifest.json"
  [[ -f "${ORIGEN}/SHA256SUMS" ]] && cp "${ORIGEN}/SHA256SUMS" "${destino_release}/SHA256SUMS"

  # Dockerfiles y .dockerignore requeridos para compilar en el VPS (Alternativa B)
  for f in Dockerfile.api Dockerfile.api.dockerignore Dockerfile.web Dockerfile.web.dockerignore; do
    if [[ -f "${deploy_dir}/${f}" ]]; then
      cp "${deploy_dir}/${f}" "${destino_release}/deploy/${f}"
    fi
  done

  # Código fuente limpio de aplicación (sin node_modules, dist, .next ni .env*)
  for mod in gestion-operativa-api gestion-operativa-web; do
    if [[ -d "${ORIGEN}/${mod}" ]]; then
      rm -rf "${destino_release}/${mod}"
      mkdir -p "${destino_release}/${mod}"
      tar --exclude='node_modules' --exclude='dist' --exclude='.next' --exclude='.git' \
          --exclude='.env' --exclude='.env.*' -cf - -C "${ORIGEN}/${mod}" . \
        | tar -xf - -C "${destino_release}/${mod}"
    fi
  done

  # Configuraciones Nginx y systemd
  mkdir -p "${destino_release}/configuracion/nginx/snippets" "${destino_release}/configuracion/systemd"
  if [[ -d "${ORIGEN}/configuracion" ]]; then
    cp -a "${ORIGEN}/configuracion/." "${destino_release}/configuracion/"
  else
    nginx_src="${ORIGEN}/deploy/nginx"
    systemd_src="${ORIGEN}/deploy/systemd"
    [[ -d "${nginx_src}" ]] && cp -a "${nginx_src}/." "${destino_release}/configuracion/nginx/"
    [[ -d "${systemd_src}" ]] && cp -a "${systemd_src}/." "${destino_release}/configuracion/systemd/"
  fi
  cp -a "${destino_release}/configuracion/." "${RUTA_CONFIG}/"

  # Migraciones SQL oficiales (sin datos/ ni secretos/)
  mkdir -p "${destino_release}/migraciones"
  if [[ -d "${ORIGEN}/migraciones" ]]; then
    cp -a "${ORIGEN}/migraciones/." "${destino_release}/migraciones/"
  elif [[ -d "${ORIGEN}/Base_Datos_Gestion_Operativa_v06" ]]; then
    local bd="${ORIGEN}/Base_Datos_Gestion_Operativa_v06"
    mkdir -p "${destino_release}/migraciones/base-datos/migraciones" "${destino_release}/migraciones/propuestas_migracion"
    cp "${bd}/base-datos/migraciones/"*.sql "${destino_release}/migraciones/base-datos/migraciones/"
    for ab in manifiesto.json configurar-conexiones.sql aplicar-migraciones.py inicializar-administrador.py requisitos-administracion.txt; do
      [[ -f "${bd}/${ab}" ]] && cp "${bd}/${ab}" "${destino_release}/migraciones/${ab}"
    done
    [[ -d "${bd}/propuestas_migracion" ]] && cp "${bd}/propuestas_migracion/"*.sql "${destino_release}/migraciones/propuestas_migracion/" 2>/dev/null || true
  fi

  # Scripts operativos
  if [[ -d "${ORIGEN}/scripts" ]]; then
    scripts_src="${ORIGEN}/scripts"
  else
    scripts_src="${ORIGEN}/deploy/scripts"
  fi
  if [[ -d "${scripts_src}" ]]; then
    mkdir -p "${destino_release}/scripts"
    cp -a "${scripts_src}/." "${destino_release}/scripts/"
    chmod 0750 "${destino_release}/scripts"/*.sh 2>/dev/null || true
    cp -a "${destino_release}/scripts/." "${RUTA_SCRIPTS}/"
    chmod 0750 "${RUTA_SCRIPTS}"/*.sh 2>/dev/null || true
  fi

  chown -R root:root "${destino_release}"
  ln -sfn "${destino_release}" "${RUTA_CURRENT}"
  log_info "Enlace simbólico actualizado: ${RUTA_CURRENT} -> ${destino_release}"
}

compilar_o_cargar_imagenes() {
  local dir_imagenes="${ORIGEN}/images"
  if [[ -d "${dir_imagenes}" ]] && compgen -G "${dir_imagenes}/*.tar*" >/dev/null; then
    local archivo
    shopt -s nullglob
    for archivo in "${dir_imagenes}"/*.tar.gz; do
      log_info "Cargando imagen Docker desde $(basename "${archivo}")..."
      gzip -dc "${archivo}" | docker load
    done
    for archivo in "${dir_imagenes}"/*.tar; do
      log_info "Cargando imagen Docker desde $(basename "${archivo}")..."
      docker load -i "${archivo}"
    done
    shopt -u nullglob
    return 0
  fi

  if [[ "${SIN_COMPILAR}" == "true" ]]; then
    log_info "Opción --sin-compilar activa. Se omite docker compose build."
    return 0
  fi

  [[ -d "${RUTA_CURRENT}/gestion-operativa-api" && -d "${RUTA_CURRENT}/gestion-operativa-web" ]] || {
    log_error "Falta código fuente en ${RUTA_CURRENT} y no hay images/*.tar.gz para cargar."
    exit 1
  }

  local mem_total_mb swap_total_mb combinada_mb
  mem_total_mb="$(free -m | awk '/^Mem:/ {print $2}')"
  swap_total_mb="$(free -m | awk '/^Swap:/ {print $2}')"
  combinada_mb=$((mem_total_mb + swap_total_mb))
  log_info "Memoria detectada para compilación en VPS: RAM=${mem_total_mb} MB, Swap=${swap_total_mb} MB (Total=${combinada_mb} MB)."
  if [[ "${combinada_mb}" -lt 3500 ]]; then
    log_warn "RAM + Swap inferior a 3,500 MB. Se recomienda configurar >= 4 GB de Swap antes de compilar Next.js 15."
  fi

  local env_build="${RUTA_ETC}/production.env"
  [[ -f "${env_build}" ]] || env_build="${RUTA_CURRENT}/.env.example"

  log_info "Compilando imagen API en el VPS (1/2, secuencial para proteger memoria)..."
  DOCKER_BUILDKIT=1 SGO_ENV_FILE="${env_build}" SGO_SRC_ROOT="." SGO_IMAGE_TAG="${VERSION_RELEASE}" \
    docker compose --project-directory "${RUTA_CURRENT}" --env-file "${env_build}" -f "${RUTA_CURRENT}/compose.production.yml" \
    build api

  log_info "Compilando imagen Web Next.js en el VPS con NEXT_PUBLIC_API_URL=/api/v1 (2/2, secuencial)..."
  DOCKER_BUILDKIT=1 SGO_ENV_FILE="${env_build}" SGO_SRC_ROOT="." SGO_IMAGE_TAG="${VERSION_RELEASE}" \
    docker compose --project-directory "${RUTA_CURRENT}" --env-file "${env_build}" -f "${RUTA_CURRENT}/compose.production.yml" \
    build web
}

instalar_unidades_systemd() {
  if [[ "${INSTALAR_SYSTEMD}" != "true" ]]; then
    return 0
  fi

  local dir_systemd="${RUTA_CONFIG}/systemd"
  if [[ ! -d "${dir_systemd}" ]]; then
    log_warn "No se encontró ${dir_systemd}; omitiendo unidades systemd."
    return 0
  fi
  if [[ ! -d "/etc/systemd/system" ]]; then
    log_warn "/etc/systemd/system no existe en este entorno; omitiendo unidades systemd."
    return 0
  fi

  log_info "Instalando unidades systemd en /etc/systemd/system..."
  cp "${dir_systemd}"/*.service "${dir_systemd}"/*.timer /etc/systemd/system/
  chmod 0644 /etc/systemd/system/losandes-*.service /etc/systemd/system/losandes-*.timer
  systemctl daemon-reload
  log_info "Unidades systemd instaladas. Habilítelas al poner en marcha el sistema con:"
  log_info "  systemctl enable --now losandes-stack.service losandes-backup.timer"
}

validar_configuracion_lista() {
  local env_file="${RUTA_ETC}/production.env"
  local sec_bd="${RUTA_SECRETS}/contrasena-bd.txt"
  local sec_ia="${RUTA_SECRETS}/llave-maestra-ia.txt"
  local errores=0

  if [[ ! -f "${env_file}" ]]; then
    log_error "Falta ${env_file}."
    errores=1
  elif grep -q '<REEMPLAZAR_' "${env_file}"; then
    log_error "${env_file} aún contiene marcadores <REEMPLAZAR_...> sin configurar."
    errores=1
  fi

  if [[ ! -s "${sec_bd}" ]]; then
    log_error "Falta o está vacío ${sec_bd}."
    errores=1
  fi

  if [[ ! -s "${sec_ia}" ]] || [[ "$(wc -c < "${sec_ia}" | tr -d ' ')" -lt 16 ]]; then
    log_error "Falta o es menor a 16 bytes el archivo ${sec_ia}."
    errores=1
  fi

  return "${errores}"
}

levantar_stack() {
  if [[ "${NO_LEVANTAR}" == "true" ]]; then
    log_info "Opción --no-levantar activa. Release preparado sin iniciar contenedores."
    return 0
  fi

  if ! validar_configuracion_lista; then
    log_warn "No se levantó el stack todavía porque falta completar configuración o secretos."
    log_warn "Tras completar /etc/losandes/production.env y /etc/losandes/secrets/*, ejecute:"
    log_warn "  sudo SGO_ENV_FILE=${RUTA_ETC}/production.env docker compose --project-directory ${RUTA_CURRENT} --env-file ${RUTA_ETC}/production.env -f ${RUTA_CURRENT}/compose.production.yml up -d"
    return 0
  fi

  log_info "Iniciando contenedores de producción desde ${RUTA_CURRENT}/compose.production.yml..."
  SGO_ENV_FILE="${RUTA_ETC}/production.env" docker compose \
    --project-directory "${RUTA_CURRENT}" \
    --env-file "${RUTA_ETC}/production.env" \
    -f "${RUTA_CURRENT}/compose.production.yml" \
    up -d --remove-orphans

  log_info "Stack iniciado. Ejecute '${RUTA_SCRIPTS}/verificar.sh' para validar salud y puertos."
}

main() {
  parsear_argumentos "$@"
  verificar_prerrequisitos
  preparar_origen
  crear_estructura_directorios
  preparar_configuracion_y_secretos
  instalar_release_y_symlink
  compilar_o_cargar_imagenes
  instalar_unidades_systemd
  levantar_stack
  log_info "Instalación finalizada correctamente (release: ${VERSION_RELEASE})."
}

main "$@"
