#!/usr/bin/env bash
# ==============================================================================
# restaurar.sh — Restauración verificada en ensayo temporal o producción
# Sistema de Gestión Operativa — Los Andes de América
# ==============================================================================
set -Eeuo pipefail
IFS=$'\n\t'
umask 077

MANIFIESTO=""
ARCHIVO_DUMP=""
ARCHIVO_ROLES=""
ARCHIVO_DOCS=""
ARCHIVO_SHA=""
MODO=""
CONFIRMAR_REEMPLAZO=false
BD_ENSAYO=""
CONSERVAR_ENSAYO=false
GPG_PASSPHRASE_FILE=""
COMPOSE_FILE="/opt/losandes/current/compose.production.yml"
ENV_FILE="/etc/losandes/production.env"
DOCS_DIR="/opt/losandes/shared/documentos"
DIR_TEMP=""

readonly UID_API=10001
readonly GID_API=10001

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
  log_error "Fallo en restaurar.sh (línea ${linea})."
}
trap 'manejar_error $LINENO' ERR

mostrar_ayuda() {
  cat <<'EOF'
Uso: sudo ./restaurar.sh --modo <ensayo|definitivo> [OPCIONES]

Restaura un respaldo verificado mediante SHA-256 en dos modalidades obligatorias:
  - ensayo:     crea una base temporal aislada, restaura, valida integridad y la elimina
                sin tocar producción ni documentos activos.
  - definitivo: exige --confirmar-reemplazo-total y confirmación interactiva explícita,
                ejecuta respaldo preventivo previo, detiene api/web y restaura BD + docs.

Opciones:
  --modo <ensayo|definitivo>     Modalidad obligatoria de restauración
  --manifiesto <ruta.json>       Manifiesto generado por respaldo.sh (resuelve dump/roles/docs/sha256)
  --dump <ruta.dump[.gpg]>       Ruta directa al volcado pg_dump -Fc (alternativa a --manifiesto)
  --roles <ruta.sql[.gpg]>       Ruta al archivo de roles (opcional)
  --docs <ruta.tar.gz[.gpg]>     Ruta al archivo tar.gz de documentos (opcional)
  --sha256-file <ruta.sha256>    Archivo SHA-256 para verificación previa
  --bd-ensayo <nombre>           Nombre de base temporal en --modo ensayo
  --conservar-ensayo             No elimina la BD temporal al finalizar --modo ensayo
  --confirmar-reemplazo-total    Requerido en --modo definitivo para reemplazar producción
  --gpg-passphrase-file <ruta>   Archivo con passphrase si el respaldo está cifrado simétricamente
  --compose-file <ruta>          Ruta a compose.production.yml
  --env-file <ruta>              Ruta a production.env
  --docs-dir <dir>               Ruta destino de documentos privados
  -h, --help                     Muestra esta ayuda
EOF
}

parsear_argumentos() {
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --modo)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --modo"; exit 2; }
        MODO="$2"
        shift 2
        ;;
      --manifiesto)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --manifiesto"; exit 2; }
        MANIFIESTO="$2"
        shift 2
        ;;
      --dump)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --dump"; exit 2; }
        ARCHIVO_DUMP="$2"
        shift 2
        ;;
      --roles)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --roles"; exit 2; }
        ARCHIVO_ROLES="$2"
        shift 2
        ;;
      --docs)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --docs"; exit 2; }
        ARCHIVO_DOCS="$2"
        shift 2
        ;;
      --sha256-file)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --sha256-file"; exit 2; }
        ARCHIVO_SHA="$2"
        shift 2
        ;;
      --bd-ensayo)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --bd-ensayo"; exit 2; }
        BD_ENSAYO="$2"
        shift 2
        ;;
      --conservar-ensayo)
        CONSERVAR_ENSAYO=true
        shift
        ;;
      --confirmar-reemplazo-total)
        CONFIRMAR_REEMPLAZO=true
        shift
        ;;
      --gpg-passphrase-file)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --gpg-passphrase-file"; exit 2; }
        GPG_PASSPHRASE_FILE="$2"
        shift 2
        ;;
      --compose-file)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --compose-file"; exit 2; }
        COMPOSE_FILE="$2"
        shift 2
        ;;
      --env-file)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --env-file"; exit 2; }
        ENV_FILE="$2"
        shift 2
        ;;
      --docs-dir)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --docs-dir"; exit 2; }
        DOCS_DIR="$2"
        shift 2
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

  if [[ "${MODO}" != "ensayo" && "${MODO}" != "definitivo" ]]; then
    log_error "Debe especificar --modo ensayo o --modo definitivo."
    mostrar_ayuda
    exit 2
  fi

  if [[ -z "${MANIFIESTO}" && -z "${ARCHIVO_DUMP}" ]]; then
    log_error "Debe indicar --manifiesto <json> o --dump <archivo.dump>."
    exit 2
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

dc() {
  local dir_proyecto
  dir_proyecto="$(dirname "${COMPOSE_FILE}")"
  if [[ -r "${ENV_FILE}" ]]; then
    SGO_ENV_FILE="${ENV_FILE}" docker compose --project-directory "${dir_proyecto}" --env-file "${ENV_FILE}" -f "${COMPOSE_FILE}" "$@"
  else
    docker compose --project-directory "${dir_proyecto}" -f "${COMPOSE_FILE}" "$@"
  fi
}

ejecutar_psql() {
  local pg_user="$1"
  local pg_db="$2"
  shift 2
  dc exec -T base-datos sh -eu -c '
    PGPASS_TMP=$(mktemp)
    chmod 600 "$PGPASS_TMP"
    trap "rm -f \"$PGPASS_TMP\"" EXIT
    CLAVE=$(tr -d "\r\n" < /run/secrets/contrasena_bd)
    printf "*:*:*:%s:%s\n" "$1" "$CLAVE" > "$PGPASS_TMP"
    unset CLAVE
    shift 1
    PGPASSFILE="$PGPASS_TMP" psql -X -v ON_ERROR_STOP=1 -U "$1" -d "$2" "$@"
  ' _ "${pg_user}" "${pg_user}" "${pg_db}" "$@"
}

resolver_desde_manifiesto() {
  [[ -n "${MANIFIESTO}" ]] || return 0
  [[ -f "${MANIFIESTO}" ]] || { log_error "No existe manifiesto: ${MANIFIESTO}"; exit 1; }
  command -v python3 >/dev/null 2>&1 || { log_error "python3 requerido para leer el manifiesto JSON."; exit 1; }

  local dir_manifiesto dir_raiz_backup
  dir_manifiesto="$(cd "$(dirname "${MANIFIESTO}")" && pwd)"
  if [[ "$(basename "${dir_manifiesto}")" == "manifiestos" ]]; then
    dir_raiz_backup="$(dirname "${dir_manifiesto}")"
  else
    dir_raiz_backup="${dir_manifiesto}"
  fi

  local valores
  valores="$(python3 -c '
import json, sys, os
m = json.load(open(sys.argv[1], "r", encoding="utf-8"))
f = m.get("files", {})
base = sys.argv[2]
def res(k):
    v = f.get(k)
    if not v: return ""
    return v if os.path.isabs(v) else os.path.join(base, v)
print(res("dump"))
print(res("roles"))
print(res("documents"))
print(res("sha256"))
' "${MANIFIESTO}" "${dir_raiz_backup}")"

  local m_dump m_roles m_docs m_sha
  m_dump="$(sed -n '1p' <<< "${valores}")"
  m_roles="$(sed -n '2p' <<< "${valores}")"
  m_docs="$(sed -n '3p' <<< "${valores}")"
  m_sha="$(sed -n '4p' <<< "${valores}")"

  [[ -z "${ARCHIVO_DUMP}" ]] && ARCHIVO_DUMP="${m_dump}"
  [[ -z "${ARCHIVO_ROLES}" ]] && ARCHIVO_ROLES="${m_roles}"
  [[ -z "${ARCHIVO_DOCS}" ]] && ARCHIVO_DOCS="${m_docs}"
  [[ -z "${ARCHIVO_SHA}" ]] && ARCHIVO_SHA="${m_sha}"
}

validar_sha_y_descifrar() {
  [[ -f "${ARCHIVO_DUMP}" ]] || { log_error "No existe archivo dump: ${ARCHIVO_DUMP}"; exit 1; }

  if [[ -n "${ARCHIVO_SHA}" ]]; then
    [[ -f "${ARCHIVO_SHA}" ]] || { log_error "No existe archivo SHA-256: ${ARCHIVO_SHA}"; exit 1; }
    local dir_sha dir_base_sha sha_abs
    dir_sha="$(cd "$(dirname "${ARCHIVO_SHA}")" && pwd)"
    sha_abs="${dir_sha}/$(basename "${ARCHIVO_SHA}")"
    if [[ "$(basename "${dir_sha}")" == "manifiestos" ]]; then
      dir_base_sha="$(dirname "${dir_sha}")"
    else
      dir_base_sha="${dir_sha}"
    fi
    log_info "Validando integridad criptográfica SHA-256 antes de restaurar..."
    (cd "${dir_base_sha}" && sha256sum -c "${sha_abs}")
    log_info "Integridad SHA-256 validada correctamente."
  else
    log_warn "No se especificó archivo .sha256; se continuará validando estructura con pg_restore --list."
  fi

  DIR_TEMP="$(mktemp -d /tmp/losandes-restore.XXXXXX)"
  chmod 0700 "${DIR_TEMP}"

  descifrar_si_gpg() {
    local origen="$1"
    local destino="$2"
    if [[ "${origen}" == *.gpg ]]; then
      command -v gpg >/dev/null 2>&1 || { log_error "Falta 'gpg' para descifrar ${origen}"; exit 1; }
      if [[ -n "${GPG_PASSPHRASE_FILE}" ]]; then
        gpg --batch --yes --decrypt --passphrase-file "${GPG_PASSPHRASE_FILE}" --output "${destino}" "${origen}"
      else
        gpg --batch --yes --decrypt --output "${destino}" "${origen}"
      fi
      printf '%s' "${destino}"
    else
      printf '%s' "${origen}"
    fi
  }

  ARCHIVO_DUMP="$(descifrar_si_gpg "${ARCHIVO_DUMP}" "${DIR_TEMP}/restore.dump")"
  if [[ -n "${ARCHIVO_ROLES}" && -f "${ARCHIVO_ROLES}" ]]; then
    ARCHIVO_ROLES="$(descifrar_si_gpg "${ARCHIVO_ROLES}" "${DIR_TEMP}/roles.sql")"
  fi
  if [[ -n "${ARCHIVO_DOCS}" && -f "${ARCHIVO_DOCS}" ]]; then
    ARCHIVO_DOCS="$(descifrar_si_gpg "${ARCHIVO_DOCS}" "${DIR_TEMP}/docs.tar.gz")"
  fi

  log_info "Validando lista de objetos del volcado (pg_restore --list)..."
  dc exec -T base-datos pg_restore --list < "${ARCHIVO_DUMP}" >/dev/null
}

verificar_conteos_bd() {
  local pg_user="$1"
  local bd="$2"
  log_info "Verificando tablas críticas y reconciliación básica en '${bd}'..."
  dc exec -T base-datos sh -eu -c '
    PGPASS_TMP=$(mktemp)
    chmod 600 "$PGPASS_TMP"
    trap "rm -f \"$PGPASS_TMP\"" EXIT
    CLAVE=$(tr -d "\r\n" < /run/secrets/contrasena_bd)
    printf "*:*:*:%s:%s\n" "$1" "$CLAVE" > "$PGPASS_TMP"
    unset CLAVE
    PGPASSFILE="$PGPASS_TMP" psql -X -v ON_ERROR_STOP=1 -U "$1" -d "$2" -c "
      SELECT
        COALESCE((SELECT count(*) FROM control_migraciones.aplicadas), 0) AS migraciones,
        COALESCE((SELECT count(*) FROM seguridad.usuarios), 0) AS usuarios,
        COALESCE((SELECT count(*) FROM operacion.organizaciones), 0) AS organizaciones,
        COALESCE((SELECT count(*) FROM operacion.asignaciones_cuadrantes_inventario), 0) AS asignaciones_inventario,
        COALESCE((SELECT count(*) FROM operacion.expedientes_documentales), 0) AS expedientes_m06;
    "
  ' _ "${pg_user}" "${bd}"
}

restaurar_ensayo() {
  local pg_user pg_db bd_tmp
  pg_user="$(leer_var_env_segura "POSTGRES_USER" "administrador_bd")"
  pg_db="$(leer_var_env_segura "POSTGRES_DB" "gestion_operativa")"
  bd_tmp="${BD_ENSAYO:-${pg_db}_ensayo_$(date '+%Y%m%d_%H%M%S')}"

  if [[ ! "${bd_tmp}" =~ ^[a-zA-Z0-9_]+$ ]]; then
    log_error "Nombre de base de ensayo inválido: ${bd_tmp}"
    exit 2
  fi

  log_info "Iniciando restauración en MODO ENSAYO sobre base temporal '${bd_tmp}'..."
  dc exec -T base-datos sh -eu -c '
    PGPASS_TMP=$(mktemp)
    chmod 600 "$PGPASS_TMP"
    trap "rm -f \"$PGPASS_TMP\"" EXIT
    CLAVE=$(tr -d "\r\n" < /run/secrets/contrasena_bd)
    printf "*:*:*:%s:%s\n" "$1" "$CLAVE" > "$PGPASS_TMP"
    unset CLAVE
    PGPASSFILE="$PGPASS_TMP" psql -X -v ON_ERROR_STOP=1 -U "$1" -d postgres -c "DROP DATABASE IF EXISTS \"$2\";"
    PGPASSFILE="$PGPASS_TMP" psql -X -v ON_ERROR_STOP=1 -U "$1" -d postgres -c "CREATE DATABASE \"$2\" ENCODING '\''UTF8'\'';"
  ' _ "${pg_user}" "${bd_tmp}"

  # Asegurar que la base de ensayo se limpie si falla a mitad (salvo --conservar-ensayo)
  limpiar_ensayo() {
    if [[ "${CONSERVAR_ENSAYO}" != "true" ]]; then
      dc exec -T base-datos sh -eu -c '
        PGPASS_TMP=$(mktemp)
        chmod 600 "$PGPASS_TMP"
        trap "rm -f \"$PGPASS_TMP\"" EXIT
        CLAVE=$(tr -d "\r\n" < /run/secrets/contrasena_bd)
        printf "*:*:*:%s:%s\n" "$1" "$CLAVE" > "$PGPASS_TMP"
        unset CLAVE
        PGPASSFILE="$PGPASS_TMP" psql -X -U "$1" -d postgres -c "DROP DATABASE IF EXISTS \"$2\";" >/dev/null 2>&1 || true
      ' _ "${pg_user}" "${bd_tmp}" || true
    fi
  }

  if [[ -n "${ARCHIVO_ROLES}" && -f "${ARCHIVO_ROLES}" ]]; then
    local roles_seguros
    roles_seguros="$(grep -E '^(CREATE ROLE|GRANT )' "${ARCHIVO_ROLES}" || true)"
    if [[ -n "${roles_seguros}" ]]; then
      log_info "Asegurando roles del respaldo en ensayo sin modificar contraseñas activas..."
      printf '%s\n' "${roles_seguros}" | dc exec -T base-datos sh -eu -c '
        PGPASS_TMP=$(mktemp)
        chmod 600 "$PGPASS_TMP"
        trap "rm -f \"$PGPASS_TMP\"" EXIT
        CLAVE=$(tr -d "\r\n" < /run/secrets/contrasena_bd)
        printf "*:*:*:%s:%s\n" "$1" "$CLAVE" > "$PGPASS_TMP"
        unset CLAVE
        PGPASSFILE="$PGPASS_TMP" psql -X -U "$1" -d postgres
      ' _ "${pg_user}" >/dev/null 2>&1 || log_warn "Algunos roles ya existían en el clúster; continuando ensayo."
    fi
  fi

  if ! dc exec -T base-datos sh -eu -c '
    PGPASS_TMP=$(mktemp)
    chmod 600 "$PGPASS_TMP"
    trap "rm -f \"$PGPASS_TMP\"" EXIT
    CLAVE=$(tr -d "\r\n" < /run/secrets/contrasena_bd)
    printf "*:*:*:%s:%s\n" "$1" "$CLAVE" > "$PGPASS_TMP"
    unset CLAVE
    PGPASSFILE="$PGPASS_TMP" pg_restore -U "$1" -d "$2" --no-owner --exit-on-error
  ' _ "${pg_user}" "${bd_tmp}" < "${ARCHIVO_DUMP}"; then
    limpiar_ensayo
    log_error "La restauración de ensayo falló durante pg_restore."
    exit 1
  fi

  verificar_conteos_bd "${pg_user}" "${bd_tmp}"

  if [[ -n "${ARCHIVO_DOCS}" && -f "${ARCHIVO_DOCS}" ]]; then
    local total_docs
    gzip -t "${ARCHIVO_DOCS}"
    total_docs="$(tar -tzf "${ARCHIVO_DOCS}" | wc -l | tr -d ' ')"
    log_info "Archivo de documentos validado en ensayo: ${total_docs} entradas."
  fi

  if [[ "${CONSERVAR_ENSAYO}" == "true" ]]; then
    log_warn "Base de ensayo '${bd_tmp}' conservada por --conservar-ensayo. Recuerde eliminarla manualmente."
  else
    limpiar_ensayo
    log_info "Base temporal de ensayo '${bd_tmp}' eliminada limpiamente."
  fi

  log_info "ENSAYO COMPLETADO EXITOSAMENTE sin alterar producción."
}

restaurar_definitivo() {
  if [[ "${EUID}" -ne 0 ]]; then
    log_error "El modo definitivo requiere ejecución como root."
    exit 1
  fi
  if [[ "${CONFIRMAR_REEMPLAZO}" != "true" ]]; then
    log_error "El modo definitivo requiere explícitamente la bandera --confirmar-reemplazo-total."
    exit 2
  fi
  if [[ ! -t 0 ]]; then
    log_error "El modo definitivo requiere confirmación interactiva en terminal (TTY)."
    exit 1
  fi

  local pg_user pg_db
  pg_user="$(leer_var_env_segura "POSTGRES_USER" "administrador_bd")"
  pg_db="$(leer_var_env_segura "POSTGRES_DB" "gestion_operativa")"

  printf '\nADVERTENCIA CRÍTICA: Está por REEMPLAZAR completamente la base de datos "%s"' "${pg_db}"
  [[ -n "${ARCHIVO_DOCS}" ]] && printf ' y los documentos en "%s"' "${DOCS_DIR}"
  printf '.\nEscriba exactamente "RESTAURAR PRODUCCION" para continuar: '
  local confirm
  read -r confirm
  if [[ "${confirm}" != "RESTAURAR PRODUCCION" ]]; then
    log_error "Confirmación no coincidente. Restauración abortada sin cambios."
    exit 1
  fi

  local script_respaldo
  script_respaldo="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/respaldo.sh"
  if [[ -x "${script_respaldo}" ]]; then
    log_info "Ejecutando respaldo preventivo obligatorio antes de restaurar..."
    "${script_respaldo}" \
      --destino "/var/backups/losandes" \
      --compose-file "${COMPOSE_FILE}" \
      --env-file "${ENV_FILE}" \
      --docs-dir "${DOCS_DIR}" \
      --prefijo "pre-restauracion" \
      --retencion-dias 0
  fi

  log_info "Deteniendo servicios api y web durante la ventana de restauración..."
  dc stop api web

  if [[ -n "${ARCHIVO_ROLES}" && -f "${ARCHIVO_ROLES}" ]]; then
    local roles_app
    roles_app="$(grep -E '^(CREATE|ALTER) ROLE (ejecucion_autenticacion|ejecucion_operativa|conexion_autenticacion|conexion_operativa)\b|^GRANT .+ TO (ejecucion_autenticacion|ejecucion_operativa|conexion_autenticacion|conexion_operativa)\b' "${ARCHIVO_ROLES}" || true)"
    if [[ -n "${roles_app}" ]]; then
      log_info "Aplicando roles de aplicación del respaldo (creación idempotente, preservando administrador_bd)..."
      printf '%s\n' "${roles_app}" | dc exec -T base-datos sh -eu -c '
        PGPASS_TMP=$(mktemp)
        chmod 600 "$PGPASS_TMP"
        trap "rm -f \"$PGPASS_TMP\"" EXIT
        CLAVE=$(tr -d "\r\n" < /run/secrets/contrasena_bd)
        printf "*:*:*:%s:%s\n" "$1" "$CLAVE" > "$PGPASS_TMP"
        unset CLAVE
        PGPASSFILE="$PGPASS_TMP" psql -X -U "$1" -d postgres
      ' _ "${pg_user}" || log_warn "Algunos roles ya existían en la instancia; continuando con restauración de datos."
    fi
  fi

  log_info "Cerrando conexiones activas y recreando '${pg_db}'..."
  dc exec -T base-datos sh -eu -c '
    PGPASS_TMP=$(mktemp)
    chmod 600 "$PGPASS_TMP"
    trap "rm -f \"$PGPASS_TMP\"" EXIT
    CLAVE=$(tr -d "\r\n" < /run/secrets/contrasena_bd)
    printf "*:*:*:%s:%s\n" "$1" "$CLAVE" > "$PGPASS_TMP"
    unset CLAVE
    PGPASSFILE="$PGPASS_TMP" psql -X -v ON_ERROR_STOP=1 -U "$1" -d postgres -c \
      "SELECT pg_terminate_backend(pid) FROM pg_stat_activity WHERE datname = '\''$2'\'' AND pid <> pg_backend_pid();"
    PGPASSFILE="$PGPASS_TMP" psql -X -v ON_ERROR_STOP=1 -U "$1" -d postgres -c "DROP DATABASE IF EXISTS \"$2\";"
    PGPASSFILE="$PGPASS_TMP" psql -X -v ON_ERROR_STOP=1 -U "$1" -d postgres -c "CREATE DATABASE \"$2\" ENCODING '\''UTF8'\'';"
  ' _ "${pg_user}" "${pg_db}"

  log_info "Restaurando volcado PostgreSQL en '${pg_db}'..."
  dc exec -T base-datos sh -eu -c '
    PGPASS_TMP=$(mktemp)
    chmod 600 "$PGPASS_TMP"
    trap "rm -f \"$PGPASS_TMP\"" EXIT
    CLAVE=$(tr -d "\r\n" < /run/secrets/contrasena_bd)
    printf "*:*:*:%s:%s\n" "$1" "$CLAVE" > "$PGPASS_TMP"
    unset CLAVE
    PGPASSFILE="$PGPASS_TMP" pg_restore -U "$1" -d "$2" --no-owner --exit-on-error
    PGPASSFILE="$PGPASS_TMP" psql -X -v ON_ERROR_STOP=1 -U "$1" -d "$2" -c "ANALYZE;"
  ' _ "${pg_user}" "${pg_db}" < "${ARCHIVO_DUMP}"

  verificar_conteos_bd "${pg_user}" "${pg_db}"

  if [[ -n "${ARCHIVO_DOCS}" && -f "${ARCHIVO_DOCS}" ]]; then
    log_info "Restaurando documentos privados en ${DOCS_DIR}..."
    local dir_docs_stage="${DOCS_DIR}.restoring.$(date '+%Y%m%d-%H%M%S')"
    local dir_docs_prev="${DOCS_DIR}.pre-restore.$(date '+%Y%m%d-%H%M%S')"
    mkdir -p "${dir_docs_stage}"
    tar --numeric-owner -xzf "${ARCHIVO_DOCS}" -C "${dir_docs_stage}"
    mkdir -p \
      "${dir_docs_stage}/archivo-documental" \
      "${dir_docs_stage}/borradores-pdf" \
      "${dir_docs_stage}/documentos-deposito" \
      "${dir_docs_stage}/comprobantes-financieros" \
      "${dir_docs_stage}/evidencias-asistencia" \
      "${dir_docs_stage}/evidencias-acceso" \
      "${dir_docs_stage}/documentos-aduaneros"
    chown -R "${UID_API}:${GID_API}" "${dir_docs_stage}"
    find "${dir_docs_stage}" -type d -exec chmod 0750 {} \;
    find "${dir_docs_stage}" -type f -exec chmod 0640 {} \;
    if [[ -d "${DOCS_DIR}" ]]; then
      mv "${DOCS_DIR}" "${dir_docs_prev}"
    fi
    mv "${dir_docs_stage}" "${DOCS_DIR}"
    log_info "Documentos restaurados. Copia anterior preservada temporalmente en ${dir_docs_prev}."
  fi

  log_info "Levantando servicios api y web..."
  dc up -d

  local script_verificar
  script_verificar="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/verificar.sh"
  if [[ -x "${script_verificar}" ]]; then
    sleep 5
    "${script_verificar}" --compose-file "${COMPOSE_FILE}" --env-file "${ENV_FILE}"
  fi

  log_info "Restauración definitiva completada con éxito."
}

main() {
  parsear_argumentos "$@"
  command -v docker >/dev/null 2>&1 || { log_error "docker no disponible."; exit 1; }
  command -v sha256sum >/dev/null 2>&1 || { log_error "sha256sum no disponible."; exit 1; }
  [[ -f "${COMPOSE_FILE}" ]] || { log_error "No existe compose file: ${COMPOSE_FILE}"; exit 1; }

  resolver_desde_manifiesto
  validar_sha_y_descifrar

  if [[ "${MODO}" == "ensayo" ]]; then
    restaurar_ensayo
  else
    restaurar_definitivo
  fi
}

main "$@"
