#!/usr/bin/env bash
# ==============================================================================
# actualizar.sh — Actualización segura con respaldo previo y soporte rollback
# Sistema de Gestión Operativa — Los Andes de América
# ==============================================================================
set -Eeuo pipefail
IFS=$'\n\t'

readonly RUTA_BASE="/opt/losandes"
readonly RUTA_RELEASES="${RUTA_BASE}/releases"
readonly RUTA_CURRENT="${RUTA_BASE}/current"
readonly RUTA_SCRIPTS="${RUTA_BASE}/scripts"
readonly RUTA_CONFIG="${RUTA_BASE}/configuracion"
readonly ENV_FILE="/etc/losandes/production.env"

PAQUETE_TAR=""
ARCHIVO_SHA=""
ROLLBACK_VERSION=""
OMITIR_RESPALDO=false
CONFIRMAR=false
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
  log_error "Fallo en actualizar.sh (línea ${linea}). /etc/losandes y los datos compartidos no fueron eliminados."
}
trap 'manejar_error $LINENO' ERR

mostrar_ayuda() {
  cat <<'EOF'
Uso:
  sudo ./actualizar.sh --paquete <ruta.tar.gz> [OPCIONES]
  sudo ./actualizar.sh --rollback <version> [--confirmar]

Actualiza la versión activa de /opt/losandes/current preservando intactos
/etc/losandes, /opt/losandes/shared/postgresql y /opt/losandes/shared/documentos.

Opciones:
  --paquete <ruta.tar.gz>     Nuevo paquete de despliegue a validar e instalar
  --sha256-file <ruta.sha256> Archivo SHA-256 externo (defecto: <paquete>.sha256)
  --rollback <version>        Revierte /opt/losandes/current hacia un release ya instalado
  --omitir-respaldo           Omite el respaldo preventivo automático (requiere confirmación)
  --confirmar                 Confirma la actualización/rollback sin solicitar confirmación TTY
  -h, --help                  Muestra esta ayuda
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
      --sha256-file)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --sha256-file"; exit 2; }
        ARCHIVO_SHA="$2"
        shift 2
        ;;
      --rollback)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --rollback"; exit 2; }
        ROLLBACK_VERSION="$2"
        shift 2
        ;;
      --omitir-respaldo)
        OMITIR_RESPALDO=true
        shift
        ;;
      --confirmar)
        CONFIRMAR=true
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

  if [[ -n "${PAQUETE_TAR}" && -n "${ROLLBACK_VERSION}" ]]; then
    log_error "Especifique únicamente --paquete o --rollback, no ambos."
    exit 2
  fi
  if [[ -z "${PAQUETE_TAR}" && -z "${ROLLBACK_VERSION}" ]]; then
    log_error "Debe especificar --paquete <ruta.tar.gz> o --rollback <version>."
    mostrar_ayuda
    exit 2
  fi
}

verificar_prerrequisitos() {
  if [[ "${EUID}" -ne 0 ]]; then
    log_error "Debe ejecutarse como root (sudo ./actualizar.sh)."
    exit 1
  fi
  local cmd
  for cmd in docker sha256sum tar gzip ln; do
    command -v "${cmd}" >/dev/null 2>&1 || { log_error "Falta comando requerido: ${cmd}"; exit 1; }
  done
  docker compose version >/dev/null 2>&1 || { log_error "Docker Compose v2 no disponible."; exit 1; }
}

obtener_version_actual() {
  if [[ -L "${RUTA_CURRENT}" ]]; then
    basename "$(readlink -f "${RUTA_CURRENT}")"
  else
    echo ""
  fi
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

arquitectura_host() {
  case "$(uname -m)" in
    x86_64|amd64) echo "amd64" ;;
    aarch64|arm64) echo "arm64" ;;
    *) log_error "Arquitectura no soportada: $(uname -m)"; exit 1 ;;
  esac
}

confirmar_accion() {
  local mensaje="$1"
  if [[ "${CONFIRMAR}" == "true" ]]; then
    return 0
  fi
  if [[ ! -t 0 ]]; then
    log_error "Se requiere confirmación interactiva (o bandera --confirmar)."
    exit 1
  fi
  printf '%s [s/N]: ' "${mensaje}"
  local resp
  read -r resp
  if [[ "${resp}" != "s" && "${resp}" != "S" ]]; then
    log_error "Operación cancelada por el operador."
    exit 1
  fi
}

actualizar_env_image_tag() {
  local nuevo_tag="$1"
  if [[ -f "${ENV_FILE}" && -n "${nuevo_tag}" ]]; then
    if grep -q '^SGO_IMAGE_TAG=' "${ENV_FILE}"; then
      sed -i "s|^SGO_IMAGE_TAG=.*|SGO_IMAGE_TAG=${nuevo_tag}|" "${ENV_FILE}"
    else
      printf '\nSGO_IMAGE_TAG=%s\n' "${nuevo_tag}" >> "${ENV_FILE}"
    fi
    chmod 0600 "${ENV_FILE}"
    log_info "Actualizado SGO_IMAGE_TAG=${nuevo_tag} en ${ENV_FILE}."
  fi
}

ejecutar_rollback() {
  local destino_release="${RUTA_RELEASES}/${ROLLBACK_VERSION}"
  [[ -d "${destino_release}" && -f "${destino_release}/compose.production.yml" ]] || {
    log_error "No existe el release '${ROLLBACK_VERSION}' en ${RUTA_RELEASES}."
    exit 1
  }

  local version_actual
  version_actual="$(obtener_version_actual)"
  confirmar_accion "¿Confirma revertir /opt/losandes/current de '${version_actual:-ninguna}' hacia '${ROLLBACK_VERSION}'?"

  ln -sfn "${destino_release}" "${RUTA_CURRENT}"
  if [[ -d "${destino_release}/scripts" ]]; then
    cp -a "${destino_release}/scripts/." "${RUTA_SCRIPTS}/"
    chmod 0750 "${RUTA_SCRIPTS}"/*.sh 2>/dev/null || true
  fi
  if [[ -f "${destino_release}/manifest.json" ]]; then
    local tag_rollback
    tag_rollback="$(leer_campo_manifest "${destino_release}/manifest.json" "image_tag")"
    [[ -n "${tag_rollback}" ]] && actualizar_env_image_tag "${tag_rollback}"
  fi

  log_info "Recreando contenedores para release '${ROLLBACK_VERSION}'..."
  SGO_ENV_FILE="${ENV_FILE}" docker compose \
    --project-directory "${RUTA_CURRENT}" \
    --env-file "${ENV_FILE}" \
    -f "${RUTA_CURRENT}/compose.production.yml" \
    up -d --remove-orphans

  if [[ -x "${RUTA_SCRIPTS}/verificar.sh" ]]; then
    sleep 5
    "${RUTA_SCRIPTS}/verificar.sh"
  fi
  log_info "Rollback hacia '${ROLLBACK_VERSION}' completado exitosamente."
}

ejecutar_actualizacion() {
  [[ -f "${PAQUETE_TAR}" ]] || { log_error "No existe paquete: ${PAQUETE_TAR}"; exit 1; }
  if [[ -z "${ARCHIVO_SHA}" && -f "${PAQUETE_TAR}.sha256" ]]; then
    ARCHIVO_SHA="${PAQUETE_TAR}.sha256"
  fi
  if [[ -n "${ARCHIVO_SHA}" ]]; then
    [[ -f "${ARCHIVO_SHA}" ]] || { log_error "No existe archivo SHA-256: ${ARCHIVO_SHA}"; exit 1; }
    local sha_abs dir_pkg
    sha_abs="$(cd "$(dirname "${ARCHIVO_SHA}")" && pwd)/$(basename "${ARCHIVO_SHA}")"
    dir_pkg="$(cd "$(dirname "${PAQUETE_TAR}")" && pwd)"
    log_info "Validando suma SHA-256 del paquete..."
    (cd "${dir_pkg}" && sha256sum -c "${sha_abs}")
  else
    log_warn "No se encontró archivo .sha256 externo; se validará SHA256SUMS interno."
  fi

  DIR_TEMP="$(mktemp -d /tmp/losandes-update.XXXXXX)"
  chmod 0700 "${DIR_TEMP}"
  tar -xzf "${PAQUETE_TAR}" -C "${DIR_TEMP}"

  local origen="${DIR_TEMP}"
  local subdirs
  subdirs="$(find "${DIR_TEMP}" -mindepth 1 -maxdepth 1 -type d | wc -l)"
  if [[ ! -f "${DIR_TEMP}/compose.production.yml" && "${subdirs}" -eq 1 ]]; then
    origen="$(find "${DIR_TEMP}" -mindepth 1 -maxdepth 1 -type d)"
  fi

  [[ -f "${origen}/compose.production.yml" ]] || {
    log_error "Paquete inválido: falta compose.production.yml."
    exit 1
  }
  if [[ -f "${origen}/SHA256SUMS" ]]; then
    (cd "${origen}" && sha256sum -c SHA256SUMS >/dev/null)
    log_info "SHA256SUMS interno validado correctamente."
  fi

  local nueva_version="" nuevo_tag="" arch_pkg=""
  if [[ -f "${origen}/manifest.json" ]]; then
    arch_pkg="$(leer_campo_manifest "${origen}/manifest.json" "target_arch")"
    if [[ -n "${arch_pkg}" && "${arch_pkg}" != "$(arquitectura_host)" ]]; then
      log_error "Arquitectura incompatible: paquete '${arch_pkg}' vs host '$(arquitectura_host)'."
      exit 1
    fi
    nuevo_tag="$(leer_campo_manifest "${origen}/manifest.json" "image_tag")"
    nueva_version="${nuevo_tag:-$(leer_campo_manifest "${origen}/manifest.json" "git_ref")}"
  fi
  [[ -n "${nueva_version}" ]] || nueva_version="release-$(date '+%Y%m%d-%H%M%S')"

  local version_anterior
  version_anterior="$(obtener_version_actual)"
  log_info "Actualización planificada: '${version_anterior:-ninguna}' -> '${nueva_version}'"
  confirmar_accion "¿Desea continuar con la actualización hacia '${nueva_version}'?"

  if [[ "${OMITIR_RESPALDO}" == "true" ]]; then
    confirmar_accion "ADVERTENCIA: Ha solicitado omitir el respaldo previo. ¿Confirma continuar SIN respaldo?"
  elif [[ -x "${RUTA_SCRIPTS}/respaldo.sh" && -L "${RUTA_CURRENT}" ]]; then
    log_info "Ejecutando respaldo preventivo automático previo a actualizar..."
    "${RUTA_SCRIPTS}/respaldo.sh" --destino "/var/backups/losandes" --prefijo "pre-update"
  else
    log_warn "No se encontró respaldo.sh ejecutable; omitiendo respaldo automático."
  fi

  if [[ -d "${origen}/images" ]]; then
    shopt -s nullglob
    local img
    for img in "${origen}/images"/*.tar.gz; do
      log_info "Cargando imagen Docker $(basename "${img}")..."
      gzip -dc "${img}" | docker load
    done
    shopt -u nullglob
  fi

  local destino_release="${RUTA_RELEASES}/${nueva_version}"
  if [[ -d "${destino_release}" ]]; then
    destino_release="${RUTA_RELEASES}/${nueva_version}-$(date '+%Y%m%d%H%M%S')"
    nueva_version="$(basename "${destino_release}")"
  fi
  mkdir -p "${destino_release}"
  cp "${origen}/compose.production.yml" "${destino_release}/compose.production.yml"
  [[ -f "${origen}/.env.example" ]] && cp "${origen}/.env.example" "${destino_release}/.env.example"
  [[ -f "${origen}/manifest.json" ]] && cp "${origen}/manifest.json" "${destino_release}/manifest.json"
  [[ -f "${origen}/SHA256SUMS" ]] && cp "${origen}/SHA256SUMS" "${destino_release}/SHA256SUMS"
  [[ -d "${origen}/configuracion" ]] && cp -a "${origen}/configuracion" "${destino_release}/configuracion" && cp -a "${origen}/configuracion/." "${RUTA_CONFIG}/"
  [[ -d "${origen}/migraciones" ]] && cp -a "${origen}/migraciones" "${destino_release}/migraciones"
  if [[ -d "${origen}/scripts" ]]; then
    cp -a "${origen}/scripts" "${destino_release}/scripts"
    chmod 0750 "${destino_release}/scripts"/*.sh 2>/dev/null || true
    cp -a "${origen}/scripts/." "${RUTA_SCRIPTS}/"
    chmod 0750 "${RUTA_SCRIPTS}"/*.sh 2>/dev/null || true
  fi

  [[ -n "${nuevo_tag}" ]] && actualizar_env_image_tag "${nuevo_tag}"

  ln -sfn "${destino_release}" "${RUTA_CURRENT}"
  log_info "Symlink actualizado: ${RUTA_CURRENT} -> ${destino_release}"

  SGO_ENV_FILE="${ENV_FILE}" docker compose \
    --project-directory "${RUTA_CURRENT}" \
    --env-file "${ENV_FILE}" \
    -f "${RUTA_CURRENT}/compose.production.yml" \
    up -d --remove-orphans

  if [[ -x "${RUTA_SCRIPTS}/verificar.sh" ]]; then
    sleep 5
    if ! "${RUTA_SCRIPTS}/verificar.sh"; then
      log_error "La verificación post-actualización falló."
      if [[ -n "${version_anterior}" ]]; then
        log_error "Puede revertir de inmediato ejecutando: sudo ${RUTA_SCRIPTS}/actualizar.sh --rollback ${version_anterior}"
      fi
      exit 1
    fi
  fi

  log_info "Actualización a '${nueva_version}' completada y verificada con éxito."
  if [[ -n "${version_anterior}" ]]; then
    log_info "Versión anterior conservada para rollback rápido: ${version_anterior}"
  fi
}

main() {
  parsear_argumentos "$@"
  verificar_prerrequisitos
  if [[ -n "${ROLLBACK_VERSION}" ]]; then
    ejecutar_rollback
  else
    ejecutar_actualizacion
  fi
}

main "$@"
