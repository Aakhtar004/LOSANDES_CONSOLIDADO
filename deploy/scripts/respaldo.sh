#!/usr/bin/env bash
# ==============================================================================
# respaldo.sh — Respaldo íntegro de PostgreSQL, roles y documentos privados
# Sistema de Gestión Operativa — Los Andes de América
# ==============================================================================
set -Eeuo pipefail
IFS=$'\n\t'
umask 077

DESTINO="/var/backups/losandes"
COMPOSE_FILE="/opt/losandes/current/compose.production.yml"
ENV_FILE="/etc/losandes/production.env"
DOCS_DIR="/opt/losandes/shared/documentos"
RETENCION_DIAS=14
GPG_RECIPIENT=""
GPG_PASSPHRASE_FILE=""
SIN_DOCUMENTOS=false
PREFIJO="losandes"

log_info()  { printf '[%s] [INFO]  %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"; }
log_warn()  { printf '[%s] [WARN]  %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*" >&2; }
log_error() { printf '[%s] [ERROR] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*" >&2; }

manejar_error() {
  local linea="$1"
  log_error "Fallo en respaldo.sh (línea ${linea}). No se rotaron respaldos previos."
}
trap 'manejar_error $LINENO' ERR

mostrar_ayuda() {
  cat <<'EOF'
Uso: sudo ./respaldo.sh [OPCIONES]

Genera un respaldo consistente y verificado de:
  1. Base de datos PostgreSQL en formato personalizado comprimido (pg_dump -Fc)
  2. Roles de aplicación (pg_dumpall --roles-only filtrado para evitar colisiones de sistema)
  3. Archivos privados en /opt/losandes/shared/documentos (tar.gz con --numeric-owner)
  4. Manifiesto JSON y archivo .sha256 verificado, con cifrado GPG opcional y retención.

Opciones:
  --destino <dir>               Directorio raíz de respaldos (defecto: /var/backups/losandes)
  --compose-file <ruta>         Ruta a compose.production.yml
  --env-file <ruta>             Ruta a production.env
  --docs-dir <dir>              Directorio de documentos privados (defecto: /opt/losandes/shared/documentos)
  --retencion-dias <días>       Antigüedad máxima en días para rotar respaldos (defecto: 14; 0 = sin borrar)
  --gpg-recipient <id>          Cifrado GPG asimétrico para destinatario indicado
  --gpg-passphrase-file <ruta>  Cifrado GPG simétrico AES-256 leyendo frase desde archivo 0600
  --sin-documentos              Omitir respaldo de documentos (solo BD y roles)
  --prefijo <texto>             Prefijo de nombres de respaldo (defecto: losandes)
  -h, --help                    Muestra esta ayuda
EOF
}

parsear_argumentos() {
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --destino)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --destino"; exit 2; }
        DESTINO="$2"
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
      --retencion-dias)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --retencion-dias"; exit 2; }
        RETENCION_DIAS="$2"
        shift 2
        ;;
      --gpg-recipient)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --gpg-recipient"; exit 2; }
        GPG_RECIPIENT="$2"
        shift 2
        ;;
      --gpg-passphrase-file)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --gpg-passphrase-file"; exit 2; }
        GPG_PASSPHRASE_FILE="$2"
        shift 2
        ;;
      --sin-documentos)
        SIN_DOCUMENTOS=true
        shift
        ;;
      --prefijo)
        [[ $# -ge 2 ]] || { log_error "Falta valor para --prefijo"; exit 2; }
        PREFIJO="$2"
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

  if [[ ! "${RETENCION_DIAS}" =~ ^[0-9]+$ ]]; then
    log_error "--retencion-dias debe ser un entero >= 0."
    exit 2
  fi
  if [[ ! "${PREFIJO}" =~ ^[A-Za-z0-9._-]+$ ]]; then
    log_error "--prefijo inválido: ${PREFIJO}"
    exit 2
  fi
  if [[ -n "${GPG_RECIPIENT}" && -n "${GPG_PASSPHRASE_FILE}" ]]; then
    log_error "Use --gpg-recipient o --gpg-passphrase-file, no ambos simultáneamente."
    exit 2
  fi
  if [[ -n "${GPG_PASSPHRASE_FILE}" && ! -s "${GPG_PASSPHRASE_FILE}" ]]; then
    log_error "El archivo de frase GPG no existe o está vacío: ${GPG_PASSPHRASE_FILE}"
    exit 1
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

verificar_prerrequisitos() {
  local cmd
  for cmd in docker sha256sum tar gzip find; do
    command -v "${cmd}" >/dev/null 2>&1 || { log_error "Falta comando requerido: ${cmd}"; exit 1; }
  done
  if [[ -n "${GPG_RECIPIENT}" || -n "${GPG_PASSPHRASE_FILE}" ]]; then
    command -v gpg >/dev/null 2>&1 || { log_error "Se solicitó cifrado GPG pero 'gpg' no está instalado."; exit 1; }
  fi
  [[ -f "${COMPOSE_FILE}" ]] || { log_error "No existe compose file: ${COMPOSE_FILE}"; exit 1; }
  if [[ "${SIN_DOCUMENTOS}" != "true" && ! -d "${DOCS_DIR}" ]]; then
    log_error "No existe directorio de documentos: ${DOCS_DIR}"
    exit 1
  fi
}

cifrar_si_corresponde() {
  local ruta_entrada="$1"
  local ruta_salida="${ruta_entrada}.gpg"

  if [[ -n "${GPG_RECIPIENT}" ]]; then
    gpg --batch --yes --trust-model always --encrypt --recipient "${GPG_RECIPIENT}" --output "${ruta_salida}" "${ruta_entrada}"
    [[ -s "${ruta_salida}" ]] || { log_error "Fallo al cifrar con GPG: ${ruta_salida}"; exit 1; }
    rm -f "${ruta_entrada}"
    printf '%s' "${ruta_salida}"
  elif [[ -n "${GPG_PASSPHRASE_FILE}" ]]; then
    gpg --batch --yes --symmetric --cipher-algo AES256 --passphrase-file "${GPG_PASSPHRASE_FILE}" --output "${ruta_salida}" "${ruta_entrada}"
    [[ -s "${ruta_salida}" ]] || { log_error "Fallo al cifrar simétricamente con GPG: ${ruta_salida}"; exit 1; }
    rm -f "${ruta_entrada}"
    printf '%s' "${ruta_salida}"
  else
    printf '%s' "${ruta_entrada}"
  fi
}

rotar_antiguos() {
  if [[ "${RETENCION_DIAS}" -eq 0 ]]; then
    log_info "Retención configurada en 0 días; no se eliminan respaldos históricos."
    return 0
  fi

  local eliminados=0
  local sub
  for sub in postgresql documentos manifiestos; do
    if [[ -d "${DESTINO}/${sub}" ]]; then
      while IFS= read -r -d '' archivo_viejo; do
        rm -f "${archivo_viejo}"
        eliminados=$((eliminados + 1))
      done < <(find "${DESTINO}/${sub}" -maxdepth 1 -type f -mtime "+${RETENCION_DIAS}" -print0)
    fi
  done
  log_info "Rotación completada (>${RETENCION_DIAS} días): ${eliminados} archivo(s) antiguo(s) depurado(s)."
}

main() {
  parsear_argumentos "$@"
  verificar_prerrequisitos

  mkdir -p "${DESTINO}/postgresql" "${DESTINO}/documentos" "${DESTINO}/manifiestos"
  chmod 0700 "${DESTINO}" "${DESTINO}/postgresql" "${DESTINO}/documentos" "${DESTINO}/manifiestos"
  DESTINO="$(cd "${DESTINO}" && pwd)"

  local ts pg_user pg_db
  ts="$(date '+%Y%m%d-%H%M%S')"
  pg_user="$(leer_var_env_segura "POSTGRES_USER" "administrador_bd")"
  pg_db="$(leer_var_env_segura "POSTGRES_DB" "gestion_operativa")"

  local ruta_dump="${DESTINO}/postgresql/${PREFIJO}-bd-${ts}.dump"
  local ruta_roles="${DESTINO}/postgresql/${PREFIJO}-roles-${ts}.sql"
  local ruta_docs=""
  local ruta_manifiesto="${DESTINO}/manifiestos/${PREFIJO}-backup-${ts}.json"
  local ruta_sha="${DESTINO}/manifiestos/${PREFIJO}-backup-${ts}.sha256"

  log_info "Respaldando base de datos '${pg_db}' en formato custom comprimido..."
  dc exec -T base-datos sh -eu -c '
    PGPASS_TMP=$(mktemp)
    chmod 600 "$PGPASS_TMP"
    trap "rm -f \"$PGPASS_TMP\"" EXIT
    CLAVE=$(tr -d "\r\n" < /run/secrets/contrasena_bd)
    printf "*:*:*:%s:%s\n" "$1" "$CLAVE" > "$PGPASS_TMP"
    unset CLAVE
    PGPASSFILE="$PGPASS_TMP" pg_dump -U "$1" -d "$2" -Fc --no-acl=false --no-owner=false
  ' _ "${pg_user}" "${pg_db}" > "${ruta_dump}"

  log_info "Verificando integridad estructural del volcado PostgreSQL..."
  if ! dc exec -T base-datos pg_restore --list < "${ruta_dump}" >/dev/null; then
    log_error "El volcado ${ruta_dump} falló la validación pg_restore --list."
    rm -f "${ruta_dump}"
    exit 1
  fi

  log_info "Respaldando roles de aplicación del sistema (ejecucion_*, conexion_*)..."
  dc exec -T base-datos sh -eu -c '
    PGPASS_TMP=$(mktemp)
    chmod 600 "$PGPASS_TMP"
    trap "rm -f \"$PGPASS_TMP\"" EXIT
    CLAVE=$(tr -d "\r\n" < /run/secrets/contrasena_bd)
    printf "*:*:*:%s:%s\n" "$1" "$CLAVE" > "$PGPASS_TMP"
    unset CLAVE
    PGPASSFILE="$PGPASS_TMP" pg_dumpall -U "$1" --roles-only
  ' _ "${pg_user}" \
    | grep -E '^(CREATE|ALTER) ROLE (ejecucion_autenticacion|ejecucion_operativa|conexion_autenticacion|conexion_operativa)\b|^GRANT .+ TO (ejecucion_autenticacion|ejecucion_operativa|conexion_autenticacion|conexion_operativa)\b' \
    > "${ruta_roles}" || true

  if [[ ! -s "${ruta_roles}" ]]; then
    log_warn "El archivo de roles filtrado resultó vacío; verifique los roles en PostgreSQL."
  fi

  local num_docs=0
  if [[ "${SIN_DOCUMENTOS}" != "true" ]]; then
    ruta_docs="${DESTINO}/documentos/${PREFIJO}-docs-${ts}.tar.gz"
    log_info "Empaquetando documentos privados desde ${DOCS_DIR}..."
    tar --numeric-owner -czf "${ruta_docs}" -C "${DOCS_DIR}" .
    gzip -t "${ruta_docs}"
    num_docs="$(tar -tzf "${ruta_docs}" | wc -l | tr -d ' ')"
    log_info "Archivo de documentos verificado (${num_docs} entradas)."
  fi

  local cifrado_gpg="false"
  if [[ -n "${GPG_RECIPIENT}" || -n "${GPG_PASSPHRASE_FILE}" ]]; then
    cifrado_gpg="true"
    log_info "Cifrando artefactos de respaldo con GPG..."
    ruta_dump="$(cifrar_si_corresponde "${ruta_dump}")"
    ruta_roles="$(cifrar_si_corresponde "${ruta_roles}")"
    if [[ -n "${ruta_docs}" ]]; then
      ruta_docs="$(cifrar_si_corresponde "${ruta_docs}")"
    fi
  fi

  local pg_version migraciones_aplicadas image_tag
  pg_version="$(dc exec -T base-datos psql -X -At -U "${pg_user}" -d "${pg_db}" -c "SHOW server_version;" 2>/dev/null | tr -d '\r' || echo "desconocida")"
  migraciones_aplicadas="$(dc exec -T base-datos psql -X -At -U "${pg_user}" -d "${pg_db}" -c \
    "SELECT CASE WHEN to_regclass('control_migraciones.aplicadas') IS NULL THEN '0' ELSE (SELECT count(*)::text FROM control_migraciones.aplicadas) END;" 2>/dev/null | tr -d '\r' || echo "0")"
  image_tag="$(leer_var_env_segura "SGO_IMAGE_TAG" "desconocida")"

  local rel_dump rel_roles rel_docs
  rel_dump="${ruta_dump#${DESTINO}/}"
  rel_roles="${ruta_roles#${DESTINO}/}"
  rel_docs=""
  [[ -n "${ruta_docs}" ]] && rel_docs="${ruta_docs#${DESTINO}/}"

  log_info "Generando manifiesto JSON y archivo SHA-256..."
  if command -v python3 >/dev/null 2>&1; then
    python3 -c '
import json, sys, datetime
manifest = {
  "timestamp": sys.argv[1],
  "created_at_utc": datetime.datetime.now(datetime.timezone.utc).isoformat(),
  "database": sys.argv[2],
  "postgres_version": sys.argv[3],
  "migrations_applied": int(sys.argv[4]) if sys.argv[4].isdigit() else 0,
  "image_tag": sys.argv[5],
  "gpg_encrypted": sys.argv[6] == "true",
  "files": {
    "dump": sys.argv[7],
    "roles": sys.argv[8],
    "documents": sys.argv[9] if sys.argv[9] else None,
    "sha256": sys.argv[10]
  },
  "documents_entries": int(sys.argv[11])
}
with open(sys.argv[12], "w", encoding="utf-8") as f:
  json.dump(manifest, f, indent=2, ensure_ascii=False)
  f.write("\n")
' "${ts}" "${pg_db}" "${pg_version}" "${migraciones_aplicadas}" "${image_tag}" "${cifrado_gpg}" \
  "${rel_dump}" "${rel_roles}" "${rel_docs}" "${ruta_sha#${DESTINO}/}" "${num_docs}" "${ruta_manifiesto}"
  else
    cat > "${ruta_manifiesto}" <<EOF
{
  "timestamp": "${ts}",
  "database": "${pg_db}",
  "postgres_version": "${pg_version}",
  "migrations_applied": ${migraciones_aplicadas},
  "image_tag": "${image_tag}",
  "gpg_encrypted": ${cifrado_gpg},
  "files": {
    "dump": "${rel_dump}",
    "roles": "${rel_roles}",
    "documents": "${rel_docs}",
    "sha256": "${ruta_sha#${DESTINO}/}"
  },
  "documents_entries": ${num_docs}
}
EOF
  fi

  (
    cd "${DESTINO}"
    if [[ -n "${rel_docs}" ]]; then
      sha256sum "${rel_dump}" "${rel_roles}" "${rel_docs}" "${ruta_manifiesto#${DESTINO}/}" > "${ruta_sha}"
    else
      sha256sum "${rel_dump}" "${rel_roles}" "${ruta_manifiesto#${DESTINO}/}" > "${ruta_sha}"
    fi
    sha256sum -c "${ruta_sha}" >/dev/null
  )

  chmod 0600 "${ruta_dump}" "${ruta_roles}" "${ruta_manifiesto}" "${ruta_sha}"
  [[ -n "${ruta_docs}" ]] && chmod 0600 "${ruta_docs}"

  rotar_antiguos

  log_info "Respaldo completado y verificado exitosamente:"
  log_info "  Manifiesto: ${ruta_manifiesto}"
  log_info "  SHA-256:    ${ruta_sha}"
}

main "$@"
