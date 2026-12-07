#!/usr/bin/env bash
# ==============================================================================
# instalar.sh — Instalación inicial controlada en VPS Debian/Ubuntu
# Sistema de Gestión Operativa — Los Andes de América
# ==============================================================================
set -Eeuo pipefail
IFS=$'\n\t'

readonly RUTA_BASE="/opt/losandes"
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

ORIGEN=""
PAQUETE_TAR=""
VERSION_RELEASE=""
NO_LEVANTAR=false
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
Uso: sudo ./instalar.sh [OPCIONES]

Instala o prepara una versión empaquetada de Los Andes de América en /opt/losandes,
creando la estructura de directorios, permisos no-root, carga de imágenes Docker
y enlace simbólico /opt/losandes/current sin sobrescribir configuración ni secretos.

Opciones:
  --paquete <ruta.tar.gz>   Paquete tar.gz de despliegue a validar y extraer
  --origen <directorio>     Directorio ya extraído del paquete (defecto: padre de scripts/)
  --version <etiqueta>      Nombre del release bajo /opt/losandes/releases/<etiqueta>
  --no-levantar             Prepara el release y carga imágenes sin ejecutar docker compose up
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
  for cmd in docker sha256sum tar gzip ln cp mkdir chmod chown; do
    command -v "${cmd}" >/dev/null 2>&1 || {
      log_error "Prerrequisito faltante en el sistema: ${cmd}"
      exit 1
    }
  done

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

preparar_origen() {
  if [[ -n "${PAQUETE_TAR}" && -n "${ORIGEN}" ]]; then
    log_error "Especifique únicamente --paquete o --origen, no ambos."
    exit 2
  fi

  if [[ -n "${PAQUETE_TAR}" ]]; then
    [[ -f "${PAQUETE_TAR}" ]] || { log_error "No existe el paquete: ${PAQUETE_TAR}"; exit 1; }
    if [[ -f "${PAQUETE_TAR}.sha256" ]]; then
      log_info "Verificando integridad SHA-256 del paquete..."
      (cd "$(dirname "${PAQUETE_TAR}")" && sha256sum -c "$(basename "${PAQUETE_TAR}.sha256")")
    else
      log_warn "No se encontró ${PAQUETE_TAR}.sha256; se verificará SHA256SUMS interno tras extraer."
    fi
    DIR_TEMP="$(mktemp -d /tmp/losandes-install.XXXXXX)"
    chmod 0700 "${DIR_TEMP}"
    tar -xzf "${PAQUETE_TAR}" -C "${DIR_TEMP}"
    # Detectar si el tar contiene una carpeta raíz o archivos directos
    local subdirs
    subdirs="$(find "${DIR_TEMP}" -mindepth 1 -maxdepth 1 -type d | wc -l)"
    if [[ ! -f "${DIR_TEMP}/compose.production.yml" && "${subdirs}" -eq 1 ]]; then
      ORIGEN="$(find "${DIR_TEMP}" -mindepth 1 -maxdepth 1 -type d)"
    else
      ORIGEN="${DIR_TEMP}"
    fi
  elif [[ -z "${ORIGEN}" ]]; then
    ORIGEN="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
  fi

  [[ -d "${ORIGEN}" ]] || { log_error "El directorio de origen no existe: ${ORIGEN}"; exit 1; }
  [[ -f "${ORIGEN}/compose.production.yml" ]] || {
    log_error "No se encontró compose.production.yml en ${ORIGEN}."
    exit 1
  }

  if [[ -f "${ORIGEN}/SHA256SUMS" ]]; then
    log_info "Validando sumas internas SHA256SUMS del paquete..."
    (cd "${ORIGEN}" && sha256sum -c SHA256SUMS >/dev/null)
    log_info "Integridad interna del paquete verificada correctamente."
  else
    log_warn "No se encontró SHA256SUMS en ${ORIGEN}."
  fi

  if [[ -f "${ORIGEN}/manifest.json" ]]; then
    local arch_paquete arch_local
    arch_paquete="$(leer_campo_manifest "${ORIGEN}/manifest.json" "target_arch")"
    arch_local="$(arquitectura_host)"
    if [[ -n "${arch_paquete}" && "${arch_paquete}" != "${arch_local}" ]]; then
      log_error "Arquitectura incompatible: el paquete es '${arch_paquete}' y el VPS es '${arch_local}'."
      exit 1
    fi
    if [[ -z "${VERSION_RELEASE}" ]]; then
      VERSION_RELEASE="$(leer_campo_manifest "${ORIGEN}/manifest.json" "image_tag")"
      if [[ -z "${VERSION_RELEASE}" ]]; then
        VERSION_RELEASE="$(leer_campo_manifest "${ORIGEN}/manifest.json" "git_ref")"
      fi
    fi
  fi

  if [[ -z "${VERSION_RELEASE}" ]]; then
    VERSION_RELEASE="release-$(date '+%Y%m%d-%H%M%S')"
  fi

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

  # Documentos privados propiedad del usuario no-root del contenedor API (uid/gid 10001)
  chown -R "${UID_API}:${GID_API}" "${RUTA_DOCS}"
  chmod 0750 "${RUTA_DOCS}" "${RUTA_DOCS}"/*

  # PostgreSQL: solo restringir carpeta padre si está vacía (no alterar volumen ya inicializado)
  if [[ -z "$(ls -A "${RUTA_PG}" 2>/dev/null)" ]]; then
    chmod 0700 "${RUTA_PG}"
  fi

  chown root:root "${RUTA_ETC}" "${RUTA_SECRETS}" "${RUTA_BACKUPS}" "${RUTA_BACKUPS}/postgresql" "${RUTA_BACKUPS}/documentos" "${RUTA_BACKUPS}/manifiestos"
  chmod 0750 "${RUTA_ETC}"
  chmod 0700 "${RUTA_SECRETS}" "${RUTA_BACKUPS}" "${RUTA_BACKUPS}/postgresql" "${RUTA_BACKUPS}/documentos" "${RUTA_BACKUPS}/manifiestos"
}

preparar_configuracion_y_secretos() {
  local env_destino="${RUTA_ETC}/production.env"
  local env_ejemplo="${ORIGEN}/.env.example"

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
        log_error "Operación cancelada por el operador. ${env_destino} se mantiene intacto."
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
  elif [[ -f "${env_ejemplo}" ]]; then
    cp "${env_ejemplo}" "${env_destino}"
    chown root:root "${env_destino}"
    chmod 0600 "${env_destino}"
    log_warn "Se creó plantilla inicial en ${env_destino}. Edítela y reemplace los valores <REEMPLAZAR_...> antes de iniciar."
  fi

  # Verificar permisos de secretos si ya existen (sin generar ni imprimir valores)
  local sec_bd="${RUTA_SECRETS}/contrasena-bd.txt"
  local sec_ia="${RUTA_SECRETS}/llave-maestra-ia.txt"

  if [[ -f "${sec_bd}" ]]; then
    chown root:root "${sec_bd}"
    chmod 0600 "${sec_bd}"
  else
    log_warn "Falta ${sec_bd}. Genérelo con: openssl rand -hex 24 | tr -d '\\n' > ${sec_bd} && chmod 0600 ${sec_bd}"
  fi

  if [[ -f "${sec_ia}" ]]; then
    # El grupo 10001 (sgoapi) necesita lectura sobre el archivo montado en /run/secrets/llave_maestra_ia
    chown root:"${GID_API}" "${sec_ia}"
    chmod 0640 "${sec_ia}"
  else
    log_warn "Falta ${sec_ia}. Genérelo con: openssl rand -hex 32 | tr -d '\\n' > ${sec_ia} && chown root:${GID_API} ${sec_ia} && chmod 0640 ${sec_ia}"
  fi
}

cargar_imagenes_docker() {
  local dir_imagenes="${ORIGEN}/images"
  if [[ ! -d "${dir_imagenes}" ]]; then
    log_warn "No existe carpeta images/ en ${ORIGEN}. Omitiendo carga de imágenes."
    return 0
  fi

  local encontradas=0
  local archivo
  shopt -s nullglob
  for archivo in "${dir_imagenes}"/*.tar.gz; do
    encontradas=$((encontradas + 1))
    log_info "Cargando imagen Docker desde $(basename "${archivo}")..."
    gzip -dc "${archivo}" | docker load
  done
  for archivo in "${dir_imagenes}"/*.tar; do
    encontradas=$((encontradas + 1))
    log_info "Cargando imagen Docker desde $(basename "${archivo}")..."
    docker load -i "${archivo}"
  done
  shopt -u nullglob

  if [[ "${encontradas}" -eq 0 ]]; then
    log_warn "No se encontraron archivos de imagen (.tar.gz/.tar) en ${dir_imagenes}."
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
  mkdir -p "${destino_release}"

  cp "${ORIGEN}/compose.production.yml" "${destino_release}/compose.production.yml"
  [[ -f "${ORIGEN}/.env.example" ]] && cp "${ORIGEN}/.env.example" "${destino_release}/.env.example"
  [[ -f "${ORIGEN}/manifest.json" ]] && cp "${ORIGEN}/manifest.json" "${destino_release}/manifest.json"
  [[ -f "${ORIGEN}/SHA256SUMS" ]] && cp "${ORIGEN}/SHA256SUMS" "${destino_release}/SHA256SUMS"

  if [[ -d "${ORIGEN}/configuracion" ]]; then
    rm -rf "${destino_release}/configuracion"
    cp -a "${ORIGEN}/configuracion" "${destino_release}/configuracion"
    cp -a "${ORIGEN}/configuracion/." "${RUTA_CONFIG}/"
  fi

  if [[ -d "${ORIGEN}/migraciones" ]]; then
    rm -rf "${destino_release}/migraciones"
    cp -a "${ORIGEN}/migraciones" "${destino_release}/migraciones"
  fi

  if [[ -d "${ORIGEN}/scripts" ]]; then
    rm -rf "${destino_release}/scripts"
    cp -a "${ORIGEN}/scripts" "${destino_release}/scripts"
    chmod 0750 "${destino_release}/scripts"/*.sh 2>/dev/null || true
    cp -a "${ORIGEN}/scripts/." "${RUTA_SCRIPTS}/"
    chmod 0750 "${RUTA_SCRIPTS}"/*.sh 2>/dev/null || true
  fi

  ln -sfn "${destino_release}" "${RUTA_CURRENT}"
  log_info "Enlace simbólico actualizado: ${RUTA_CURRENT} -> ${destino_release}"
}

instalar_unidades_systemd() {
  if [[ "${INSTALAR_SYSTEMD}" != "true" ]]; then
    return 0
  fi

  local dir_systemd="${RUTA_CONFIG}/systemd"
  if [[ ! -d "${dir_systemd}" ]]; then
    log_warn "No se encontró ${dir_systemd}; omitiendo instalación de unidades systemd."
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
  log_info "Unidades systemd instaladas. Habilítelas cuando corresponda con:"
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
  cargar_imagenes_docker
  instalar_release_y_symlink
  instalar_unidades_systemd
  levantar_stack
  log_info "Instalación finalizada correctamente (release: ${VERSION_RELEASE})."
}

main "$@"
