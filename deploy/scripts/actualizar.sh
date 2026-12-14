#!/usr/bin/env bash
# ==============================================================================
# actualizar.sh — Actualización en VPS (Alternativa B) con respaldo y rollback
# Sistema de Gestión Operativa — Los Andes de América
# ==============================================================================
set -Eeuo pipefail
IFS=$'\n\t'

readonly RUTA_BASE="/opt/losandes"
readonly RUTA_REPO="${RUTA_BASE}/repo"
readonly RUTA_RELEASES="${RUTA_BASE}/releases"
readonly RUTA_CURRENT="${RUTA_BASE}/current"
readonly RUTA_SCRIPTS="${RUTA_BASE}/scripts"
readonly RUTA_CONFIG="${RUTA_BASE}/configuracion"
readonly ENV_FILE="/etc/losandes/production.env"
readonly REPO_DEFECTO="https://github.com/Aakhtar004/LOSANDES_CONSOLIDADO.git"

PAQUETE_TAR=""
ARCHIVO_SHA=""
GIT_REPO=""
GIT_REF=""
ROLLBACK_VERSION=""
RECOMPILAR=false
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
  log_error "Fallo en actualizar.sh (línea ${linea}). /etc/losandes, BD y datos compartidos no fueron eliminados."
}
trap 'manejar_error $LINENO' ERR

mostrar_ayuda() {
  cat <<'EOF'
Uso:
  sudo ./actualizar.sh --ref <tag|rama|sha> [--git-repo <url>] [OPCIONES]
  sudo ./actualizar.sh --paquete <losandes-...-source.tar.gz> [OPCIONES]
  sudo ./actualizar.sh --rollback <version> [--recompilar] [--confirmar]

Actualiza la versión activa de /opt/losandes/current bajo Alternativa B (compilación
secuencial en el VPS con respaldo preventivo previo), preservando intactos
/etc/losandes, /opt/losandes/shared/postgresql y /opt/losandes/shared/documentos.

Opciones:
  --ref <tag|rama|sha>         Nueva referencia Git a compilar y desplegar desde repo/URL
  --git-repo <url>             URL Git explícita (defecto: SGO_GIT_REPO o remoto en repo/)
  --paquete <ruta.tar.gz>      Paquete fuente verificado (losandes-<ref>-source.tar.gz)
  --sha256-file <ruta.sha256>  Archivo SHA-256 externo (defecto: <paquete>.sha256)
  --rollback <version>         Revierte /opt/losandes/current hacia un release ya instalado
  --recompilar                 Fuerza recompilación Docker durante --rollback si se purgó la caché
  --omitir-respaldo            Omite el respaldo preventivo automático (requiere confirmación)
  --confirmar                  Confirma la operación sin solicitar TTY interactiva
  -h, --help                   Muestra esta ayuda
EOF
}

parsear_argumentos() {
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --ref)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --ref"; exit 2; }
        GIT_REF="$2"
        shift 2
        ;;
      --git-repo)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --git-repo"; exit 2; }
        GIT_REPO="$2"
        shift 2
        ;;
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
      --recompilar)
        RECOMPILAR=true
        shift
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

  local modos=0
  [[ -n "${PAQUETE_TAR}" ]] && modos=$((modos + 1))
  [[ -n "${GIT_REF}" ]] && modos=$((modos + 1))
  [[ -n "${ROLLBACK_VERSION}" ]] && modos=$((modos + 1))

  if [[ "${modos}" -ne 1 ]]; then
    log_error "Especifique exactamente uno de: --ref <tag>, --paquete <tar.gz> o --rollback <version>."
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
  for cmd in docker sha256sum tar gzip ln free awk; do
    command -v "${cmd}" >/dev/null 2>&1 || { log_error "Falta comando requerido: ${cmd}"; exit 1; }
  done
  if [[ -n "${GIT_REF}" ]]; then
    command -v git >/dev/null 2>&1 || { log_error "Falta comando requerido para --ref: git"; exit 1; }
  fi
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

leer_var_env_segura() {
  local clave="$1"
  local defecto="$2"
  if [[ -r "${ENV_FILE}" ]]; then
    local valor
    valor="$(grep -E "^${clave}=" "${ENV_FILE}" | tail -n 1 | cut -d'=' -f2- | tr -d '\r' || true)"
    if [[ -n "${valor}" ]]; then
      printf '%s' "${valor}"
      return 0
    fi
  fi
  printf '%s' "${defecto}"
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

actualizar_env_vars() {
  local nuevo_tag="$1"
  if [[ -f "${ENV_FILE}" && -n "${nuevo_tag}" ]]; then
    if grep -q '^SGO_IMAGE_TAG=' "${ENV_FILE}"; then
      sed -i "s|^SGO_IMAGE_TAG=.*|SGO_IMAGE_TAG=${nuevo_tag}|" "${ENV_FILE}"
    else
      printf '\nSGO_IMAGE_TAG=%s\n' "${nuevo_tag}" >> "${ENV_FILE}"
    fi
    if grep -q '^SGO_SRC_ROOT=' "${ENV_FILE}"; then
      sed -i "s|^SGO_SRC_ROOT=.*|SGO_SRC_ROOT=.|" "${ENV_FILE}"
    else
      printf 'SGO_SRC_ROOT=.\n' >> "${ENV_FILE}"
    fi
    chmod 0600 "${ENV_FILE}"
    log_info "Actualizado SGO_IMAGE_TAG=${nuevo_tag} y SGO_SRC_ROOT=. en ${ENV_FILE}."
  fi
}

compilar_secuencial_en_dir() {
  local dir_compose="$1"
  local tag_img="$2"

  local mem_total_mb swap_total_mb combinada_mb
  mem_total_mb="$(free -m | awk '/^Mem:/ {print $2}')"
  swap_total_mb="$(free -m | awk '/^Swap:/ {print $2}')"
  combinada_mb=$((mem_total_mb + swap_total_mb))
  if [[ "${combinada_mb}" -lt 3500 ]]; then
    log_warn "RAM + Swap (${combinada_mb} MB) < 3,500 MB. Monitoree dmesg/OOM durante el build."
  fi

  log_info "Compilando imagen API '${tag_img}' en VPS (1/2)..."
  DOCKER_BUILDKIT=1 SGO_ENV_FILE="${ENV_FILE}" SGO_SRC_ROOT="." SGO_IMAGE_TAG="${tag_img}" \
    docker compose --project-directory "${dir_compose}" --env-file "${ENV_FILE}" -f "${dir_compose}/compose.production.yml" \
    build api

  log_info "Compilando imagen Web '${tag_img}' en VPS con NEXT_PUBLIC_API_URL=/api/v1 (2/2)..."
  DOCKER_BUILDKIT=1 SGO_ENV_FILE="${ENV_FILE}" SGO_SRC_ROOT="." SGO_IMAGE_TAG="${tag_img}" \
    docker compose --project-directory "${dir_compose}" --env-file "${ENV_FILE}" -f "${dir_compose}/compose.production.yml" \
    build web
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

  local tag_rollback="${ROLLBACK_VERSION}"
  if [[ -f "${destino_release}/manifest.json" ]]; then
    local tag_m
    tag_m="$(leer_campo_manifest "${destino_release}/manifest.json" "image_tag")"
    [[ -n "${tag_m}" ]] && tag_rollback="${tag_m}"
  fi

  if [[ "${RECOMPILAR}" == "true" ]] || \
     ! docker image inspect "losandes/gestion-operativa-api:${tag_rollback}" >/dev/null 2>&1 || \
     ! docker image inspect "losandes/gestion-operativa-web:${tag_rollback}" >/dev/null 2>&1; then
    if [[ -d "${destino_release}/gestion-operativa-api" && -d "${destino_release}/gestion-operativa-web" ]]; then
      log_warn "Imágenes locales de '${tag_rollback}' no halladas o --recompilar indicado; recompilando desde release guardado..."
      compilar_secuencial_en_dir "${destino_release}" "${tag_rollback}"
    else
      log_error "No existen las imágenes locales de '${tag_rollback}' ni código fuente para recompilar en ${destino_release}."
      exit 1
    fi
  fi

  ln -sfn "${destino_release}" "${RUTA_CURRENT}"
  if [[ -d "${destino_release}/scripts" ]]; then
    cp -a "${destino_release}/scripts/." "${RUTA_SCRIPTS}/"
    chmod 0750 "${RUTA_SCRIPTS}"/*.sh 2>/dev/null || true
  fi
  actualizar_env_vars "${tag_rollback}"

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

preparar_origen_actualizacion() {
  DIR_TEMP="$(mktemp -d /tmp/losandes-update.XXXXXX)"
  chmod 0700 "${DIR_TEMP}"

  if [[ -n "${GIT_REF}" ]]; then
    if [[ -z "${GIT_REPO}" ]]; then
      if [[ -d "${RUTA_REPO}/.git" ]]; then
        GIT_REPO="$(git -C "${RUTA_REPO}" remote get-url origin 2>/dev/null || echo "${REPO_DEFECTO}")"
      else
        GIT_REPO="$(leer_var_env_segura "SGO_GIT_REPO" "${REPO_DEFECTO}")"
      fi
    fi

    if [[ -d "${RUTA_REPO}/.git" ]]; then
      log_info "Obteniendo cambios desde ${GIT_REPO}..."
      git -C "${RUTA_REPO}" remote set-url origin "${GIT_REPO}"
      git -C "${RUTA_REPO}" fetch --prune --tags origin
    else
      log_info "Clonando repositorio ${GIT_REPO} en ${RUTA_REPO}..."
      git clone --tags "${GIT_REPO}" "${RUTA_REPO}"
    fi

    local commit_sha ref_sanitizada
    if ! commit_sha="$(git -C "${RUTA_REPO}" rev-parse --verify "${GIT_REF}^{commit}" 2>/dev/null)"; then
      if ! commit_sha="$(git -C "${RUTA_REPO}" rev-parse --verify "origin/${GIT_REF}^{commit}" 2>/dev/null)"; then
        log_error "No existe la referencia Git '${GIT_REF}'."
        exit 1
      fi
      GIT_REF="origin/${GIT_REF}"
    fi
    ref_sanitizada="$(printf '%s' "${GIT_REF#origin/}" | tr -c 'A-Za-z0-9._-' '-' | sed 's/^-*//;s/-*$//')"

    log_info "Exportando árbol limpio con git archive (${GIT_REF} / ${commit_sha:0:8})..."
    git -C "${RUTA_REPO}" archive --format=tar "${commit_sha}" | tar -xf - -C "${DIR_TEMP}"

    ORIGEN="${DIR_TEMP}"
    NUEVO_TAG="${ref_sanitizada}"
    NUEVA_VERSION="${ref_sanitizada}"
    COMMIT_ORIGEN="${commit_sha}"
  else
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

    tar -xzf "${PAQUETE_TAR}" -C "${DIR_TEMP}"
    local subdirs
    subdirs="$(find "${DIR_TEMP}" -mindepth 1 -maxdepth 1 -type d | wc -l)"
    if [[ ! -f "${DIR_TEMP}/compose.production.yml" && ! -f "${DIR_TEMP}/deploy/compose.production.yml" && "${subdirs}" -eq 1 ]]; then
      ORIGEN="$(find "${DIR_TEMP}" -mindepth 1 -maxdepth 1 -type d)"
    else
      ORIGEN="${DIR_TEMP}"
    fi

    if [[ -f "${ORIGEN}/SHA256SUMS" ]]; then
      (cd "${ORIGEN}" && sha256sum -c SHA256SUMS >/dev/null)
      log_info "SHA256SUMS interno validado correctamente."
    fi

    NUEVO_TAG=""
    NUEVA_VERSION=""
    COMMIT_ORIGEN=""
    if [[ -f "${ORIGEN}/manifest.json" ]]; then
      local arch_pkg
      arch_pkg="$(leer_campo_manifest "${ORIGEN}/manifest.json" "target_arch")"
      if [[ -n "${arch_pkg}" && "${arch_pkg}" != "any" && "${arch_pkg}" != "$(arquitectura_host)" ]]; then
        log_error "Arquitectura incompatible: paquete '${arch_pkg}' vs host '$(arquitectura_host)'."
        exit 1
      fi
      NUEVO_TAG="$(leer_campo_manifest "${ORIGEN}/manifest.json" "image_tag")"
      NUEVA_VERSION="${NUEVO_TAG:-$(leer_campo_manifest "${ORIGEN}/manifest.json" "git_ref")}"
      COMMIT_ORIGEN="$(leer_campo_manifest "${ORIGEN}/manifest.json" "commit_sha")"
    fi
    [[ -n "${NUEVA_VERSION}" ]] || NUEVA_VERSION="release-$(date '+%Y%m%d-%H%M%S')"
    [[ -n "${NUEVO_TAG}" ]] || NUEVO_TAG="${NUEVA_VERSION}"
  fi
}

ejecutar_actualizacion() {
  local ORIGEN="" NUEVO_TAG="" NUEVA_VERSION="" COMMIT_ORIGEN=""
  preparar_origen_actualizacion

  if [[ ! -f "${ORIGEN}/compose.production.yml" && ! -f "${ORIGEN}/deploy/compose.production.yml" ]]; then
    log_error "Origen inválido: falta compose.production.yml."
    exit 1
  fi

  local version_anterior
  version_anterior="$(obtener_version_actual)"
  log_info "Actualización planificada: '${version_anterior:-ninguna}' -> '${NUEVA_VERSION}'"
  confirmar_accion "¿Desea continuar con la actualización hacia '${NUEVA_VERSION}'?"

  if [[ "${OMITIR_RESPALDO}" == "true" ]]; then
    confirmar_accion "ADVERTENCIA: Ha solicitado omitir el respaldo previo. ¿Confirma continuar SIN respaldo?"
  elif [[ -x "${RUTA_SCRIPTS}/respaldo.sh" && -L "${RUTA_CURRENT}" ]]; then
    log_info "Ejecutando respaldo preventivo automático previo a actualizar..."
    "${RUTA_SCRIPTS}/respaldo.sh" --destino "/var/backups/losandes" --prefijo "pre-update"
  else
    log_warn "No se encontró respaldo.sh ejecutable; omitiendo respaldo automático."
  fi

  local destino_release="${RUTA_RELEASES}/${NUEVA_VERSION}"
  if [[ -d "${destino_release}" ]]; then
    destino_release="${RUTA_RELEASES}/${NUEVA_VERSION}-$(date '+%Y%m%d%H%M%S')"
    NUEVA_VERSION="$(basename "${destino_release}")"
    NUEVO_TAG="${NUEVA_VERSION}"
  fi
  mkdir -p "${destino_release}/deploy"

  local compose_src env_src deploy_dir scripts_src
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

  for f in Dockerfile.api Dockerfile.api.dockerignore Dockerfile.web Dockerfile.web.dockerignore; do
    [[ -f "${deploy_dir}/${f}" ]] && cp "${deploy_dir}/${f}" "${destino_release}/deploy/${f}"
  done

  for mod in gestion-operativa-api gestion-operativa-web; do
    if [[ -d "${ORIGEN}/${mod}" ]]; then
      mkdir -p "${destino_release}/${mod}"
      tar --exclude='node_modules' --exclude='dist' --exclude='.next' --exclude='.git' \
          --exclude='.env' --exclude='.env.*' -cf - -C "${ORIGEN}/${mod}" . \
        | tar -xf - -C "${destino_release}/${mod}"
    fi
  done

  mkdir -p "${destino_release}/configuracion/nginx/snippets" "${destino_release}/configuracion/systemd"
  if [[ -d "${ORIGEN}/configuracion" ]]; then
    cp -a "${ORIGEN}/configuracion/." "${destino_release}/configuracion/"
  else
    [[ -d "${ORIGEN}/deploy/nginx" ]] && cp -a "${ORIGEN}/deploy/nginx/." "${destino_release}/configuracion/nginx/"
    [[ -d "${ORIGEN}/deploy/systemd" ]] && cp -a "${ORIGEN}/deploy/systemd/." "${destino_release}/configuracion/systemd/"
  fi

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

  scripts_src="${ORIGEN}/scripts"
  [[ -d "${scripts_src}" ]] || scripts_src="${ORIGEN}/deploy/scripts"
  if [[ -d "${scripts_src}" ]]; then
    mkdir -p "${destino_release}/scripts"
    cp -a "${scripts_src}/." "${destino_release}/scripts/"
    chmod 0750 "${destino_release}/scripts"/*.sh 2>/dev/null || true
  fi

  if [[ ! -f "${destino_release}/manifest.json" ]]; then
    cat > "${destino_release}/manifest.json" <<EOF
{
  "project": "LOSANDES_CONSOLIDADO",
  "git_ref": "${GIT_REF}",
  "image_tag": "${NUEVO_TAG}",
  "commit_sha": "${COMMIT_ORIGEN}",
  "build_mode": "vps-source-build"
}
EOF
  fi

  # Compilar nuevas imágenes (o cargar tarballs si existieran) ANTES de rotar /opt/losandes/current
  if [[ -d "${ORIGEN}/images" ]] && compgen -G "${ORIGEN}/images/*.tar.gz" >/dev/null; then
    shopt -s nullglob
    local img
    for img in "${ORIGEN}/images"/*.tar.gz; do
      log_info "Cargando imagen Docker $(basename "${img}")..."
      gzip -dc "${img}" | docker load
    done
    shopt -u nullglob
  else
    compilar_secuencial_en_dir "${destino_release}" "${NUEVO_TAG}"
  fi

  chown -R root:root "${destino_release}"
  cp -a "${destino_release}/configuracion/." "${RUTA_CONFIG}/"
  if [[ -d "${destino_release}/scripts" ]]; then
    cp -a "${destino_release}/scripts/." "${RUTA_SCRIPTS}/"
    chmod 0750 "${RUTA_SCRIPTS}"/*.sh 2>/dev/null || true
  fi

  actualizar_env_vars "${NUEVO_TAG}"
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

  # Higiene segura de caché BuildKit (jamás --volumes ni down -v)
  log_info "Depurando caché huérfana de BuildKit (> 2 GB)..."
  docker builder prune -f --keep-storage=2GB >/dev/null 2>&1 || true

  log_info "Actualización a '${NUEVA_VERSION}' completada y verificada con éxito."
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
