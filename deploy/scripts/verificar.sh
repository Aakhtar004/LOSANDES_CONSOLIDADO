#!/usr/bin/env bash
# ==============================================================================
# verificar.sh — Verificación integral de salud, puertos, PDF y TLS
# Sistema de Gestión Operativa — Los Andes de América
# ==============================================================================
set -Eeuo pipefail
IFS=$'\n\t'

COMPOSE_FILE="/opt/losandes/current/compose.production.yml"
ENV_FILE="/etc/losandes/production.env"
URL_PUBLICA=""
TIMEOUT_SEG=10

PASS_COUNT=0
FAIL_COUNT=0

log_info()  { printf '[%s] [INFO]  %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"; }
log_ok()    { PASS_COUNT=$((PASS_COUNT + 1)); printf '[%s] [OK]    %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*"; }
log_fail()  { FAIL_COUNT=$((FAIL_COUNT + 1)); printf '[%s] [FALLO] %s\n' "$(date '+%Y-%m-%d %H:%M:%S')" "$*" >&2; }

mostrar_ayuda() {
  cat <<'EOF'
Uso: ./verificar.sh [OPCIONES]

Verifica el estado saludable de los contenedores, aislamiento de puertos en el host,
endpoints HTTP internos, entorno Python/PyMuPDF, almacenamiento privado y, opcionalmente,
proxy inverso Nginx + TLS.

Opciones:
  --compose-file <ruta>   Ruta a compose.production.yml (defecto: /opt/losandes/current/compose.production.yml)
  --env-file <ruta>       Ruta al archivo env (defecto: /etc/losandes/production.env)
  --url <https://...>     URL pública HTTPS para verificar Nginx, TLS y cabeceras de seguridad
  --timeout <segundos>    Tiempo máximo por comprobación HTTP (defecto: 10)
  -h, --help              Muestra esta ayuda
EOF
}

parsear_argumentos() {
  while [[ $# -gt 0 ]]; do
    case "$1" in
      --compose-file)
        [[ $# -ge 2 ]] || { echo "Falta valor para --compose-file" >&2; exit 2; }
        COMPOSE_FILE="$2"
        shift 2
        ;;
      --env-file)
        [[ $# -ge 2 ]] || { echo "Falta valor para --env-file" >&2; exit 2; }
        ENV_FILE="$2"
        shift 2
        ;;
      --url)
        [[ $# -ge 2 ]] || { echo "Falta valor para --url" >&2; exit 2; }
        URL_PUBLICA="${2%/}"
        shift 2
        ;;
      --timeout)
        [[ $# -ge 2 ]] || { echo "Falta valor para --timeout" >&2; exit 2; }
        TIMEOUT_SEG="$2"
        shift 2
        ;;
      -h|--help)
        mostrar_ayuda
        exit 0
        ;;
      *)
        echo "Opción no reconocida: $1" >&2
        mostrar_ayuda
        exit 2
        ;;
    esac
  done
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

http_get_estado() {
  local url="$1"
  if command -v curl >/dev/null 2>&1; then
    curl -sS -o /dev/null -w '%{http_code}' --max-time "${TIMEOUT_SEG}" "${url}" || echo "000"
  elif command -v python3 >/dev/null 2>&1; then
    python3 -c 'import sys,urllib.request,urllib.error
try:
 r=urllib.request.urlopen(sys.argv[1],timeout=int(sys.argv[2]))
 print(r.status)
except urllib.error.HTTPError as e:
 print(e.code)
except Exception:
 print("000")' "${url}" "${TIMEOUT_SEG}"
  else
    echo "000"
  fi
}

http_get_cuerpo() {
  local url="$1"
  if command -v curl >/dev/null 2>&1; then
    curl -fsS --max-time "${TIMEOUT_SEG}" "${url}"
  elif command -v python3 >/dev/null 2>&1; then
    python3 -c 'import sys,urllib.request; print(urllib.request.urlopen(sys.argv[1],timeout=int(sys.argv[2])).read().decode("utf-8"))' "${url}" "${TIMEOUT_SEG}"
  else
    return 1
  fi
}

verificar_prerequisitos() {
  command -v docker >/dev/null 2>&1 || { log_fail "docker no encontrado"; exit 1; }
  docker compose version >/dev/null 2>&1 || { log_fail "docker compose v2 no disponible"; exit 1; }
  [[ -f "${COMPOSE_FILE}" ]] || { log_fail "No existe ${COMPOSE_FILE}"; exit 1; }
}

verificar_contenedores() {
  local servicio cid estado salud
  for servicio in base-datos api web; do
    cid="$(dc ps -q "${servicio}" 2>/dev/null || true)"
    if [[ -z "${cid}" ]]; then
      log_fail "Contenedor '${servicio}' no está creado."
      continue
    fi
    estado="$(docker inspect --format '{{.State.Status}}' "${cid}")"
    salud="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "${cid}")"
    if [[ "${estado}" == "running" && "${salud}" == "healthy" ]]; then
      log_ok "Contenedor '${servicio}' activo y saludable (${estado}/${salud})."
    else
      log_fail "Contenedor '${servicio}' en estado no saludable (${estado}/${salud})."
    fi
  done
}

verificar_puertos_host() {
  local puerto_api puerto_web
  puerto_api="$(leer_var_env_segura "SGO_PORT_API" "4000")"
  puerto_web="$(leer_var_env_segura "SGO_PORT_WEB" "3000")"

  if command -v ss >/dev/null 2>&1; then
    local escucha
    escucha="$(ss -tuln)"

    if grep -Eq "127\.0\.0\.1:${puerto_api}\b" <<< "${escucha}"; then
      log_ok "Puerto API ${puerto_api} ligado exclusivamente a loopback 127.0.0.1."
    else
      log_fail "Puerto API 127.0.0.1:${puerto_api} no encontrado en escucha."
    fi

    if grep -Eq "127\.0\.0\.1:${puerto_web}\b" <<< "${escucha}"; then
      log_ok "Puerto Web ${puerto_web} ligado exclusivamente a loopback 127.0.0.1."
    else
      log_fail "Puerto Web 127.0.0.1:${puerto_web} no encontrado en escucha."
    fi

    if grep -Eq "(0\.0\.0\.0|\*|\[::\]):(${puerto_api}|${puerto_web})\b" <<< "${escucha}"; then
      log_fail "Los puertos de API/Web aparecen expuestos en interfaz pública (0.0.0.0/::) en lugar de loopback."
    else
      log_ok "API y Web no están expuestos en interfaces públicas del host."
    fi

    if grep -Eq ":(5432|5433)\b" <<< "${escucha}"; then
      log_fail "Se detectó puerto PostgreSQL (5432/5433) escuchando en el host."
    else
      log_ok "PostgreSQL (5432/5433) sin exposición de puertos hacia el host."
    fi
  else
    local mapeo_bd
    mapeo_bd="$(dc port base-datos 5432 2>/dev/null || true)"
    if [[ -z "${mapeo_bd}" ]]; then
      log_ok "Servicio base-datos sin puertos publicados en Docker."
    else
      log_fail "Servicio base-datos tiene puerto publicado: ${mapeo_bd}"
    fi
  fi
}

verificar_endpoints_loopback() {
  local puerto_api puerto_web codigo cuerpo
  puerto_api="$(leer_var_env_segura "SGO_PORT_API" "4000")"
  puerto_web="$(leer_var_env_segura "SGO_PORT_WEB" "3000")"

  codigo="$(http_get_estado "http://127.0.0.1:${puerto_web}/iniciar-sesion")"
  if [[ "${codigo}" == "200" ]]; then
    log_ok "Frontend Web responde HTTP 200 en http://127.0.0.1:${puerto_web}/iniciar-sesion."
  else
    log_fail "Frontend Web devolvió HTTP ${codigo} en /iniciar-sesion."
  fi

  codigo="$(http_get_estado "http://127.0.0.1:${puerto_api}/api/v1/autenticacion/estado-inicial")"
  if [[ "${codigo}" == "200" ]]; then
    cuerpo="$(http_get_cuerpo "http://127.0.0.1:${puerto_api}/api/v1/autenticacion/estado-inicial" || true)"
    if grep -q '"inicializado"' <<< "${cuerpo}"; then
      log_ok "API NestJS responde HTTP 200 JSON válido en /api/v1/autenticacion/estado-inicial."
    else
      log_fail "API NestJS respondió 200 pero sin campo esperado 'inicializado'."
    fi
  else
    log_fail "API NestJS devolvió HTTP ${codigo} en /api/v1/autenticacion/estado-inicial."
  fi
}

verificar_runtime_api_y_pdf() {
  local uid_actual
  uid_actual="$(dc exec -T api id -u 2>/dev/null | tr -d '\r' || true)"
  if [[ "${uid_actual}" == "10001" ]]; then
    log_ok "Contenedor API ejecutándose como usuario no-root sgoapi (uid=10001)."
  else
    log_fail "Contenedor API no corre bajo uid=10001 (actual: '${uid_actual}')."
  fi

  if dc exec -T api python -c "import pymupdf, pypdf; print('PYMUPDF_OK')" >/dev/null 2>&1; then
    log_ok "Entorno Python (/opt/pyvenv/bin/python) con PyMuPDF y pypdf operativo en contenedor API."
  else
    log_fail "Falló la ejecución de 'python' con pymupdf/pypdf dentro del contenedor API."
  fi

  if dc exec -T api test -r /run/secrets/llave_maestra_ia >/dev/null 2>&1; then
    log_ok "Secreto /run/secrets/llave_maestra_ia legible por sgoapi en contenedor API."
  else
    log_fail "Contenedor API (sgoapi) no puede leer /run/secrets/llave_maestra_ia."
  fi

  local subfaltantes=0
  local carpeta
  for carpeta in archivo-documental borradores-pdf documentos-deposito comprobantes-financieros evidencias-asistencia evidencias-acceso documentos-aduaneros; do
    if ! dc exec -T api test -d "/var/lib/losandes/archivos/${carpeta}" -a -w "/var/lib/losandes/archivos/${carpeta}"; then
      log_fail "Carpeta privada no escribible en API: /var/lib/losandes/archivos/${carpeta}"
      subfaltantes=$((subfaltantes + 1))
    fi
  done
  if [[ "${subfaltantes}" -eq 0 ]]; then
    log_ok "Las 7 subcarpetas de almacenamiento privado existen y son escribibles por sgoapi."
  fi
}

verificar_base_datos() {
  local pg_user pg_db
  pg_user="$(leer_var_env_segura "POSTGRES_USER" "administrador_bd")"
  pg_db="$(leer_var_env_segura "POSTGRES_DB" "gestion_operativa")"

  if dc exec -T base-datos pg_isready -U "${pg_user}" -d "${pg_db}" >/dev/null 2>&1; then
    log_ok "PostgreSQL 17 acepta conexiones internas en '${pg_db}'."
  else
    log_fail "PostgreSQL 17 no respondió a pg_isready en '${pg_db}'."
    return 0
  fi

  local migraciones
  migraciones="$(dc exec -T base-datos psql -X -At -U "${pg_user}" -d "${pg_db}" -c \
    "SELECT CASE WHEN to_regclass('control_migraciones.aplicadas') IS NULL THEN '0' ELSE (SELECT count(*)::text FROM control_migraciones.aplicadas) END;" 2>/dev/null | tr -d '\r' || echo "ERR")"
  if [[ "${migraciones}" =~ ^[0-9]+$ ]]; then
    log_ok "Migraciones registradas en control_migraciones.aplicadas: ${migraciones}."
  else
    log_fail "No se pudo consultar el estado de control_migraciones.aplicadas."
  fi
}

verificar_url_nginx_tls() {
  if [[ -z "${URL_PUBLICA}" ]]; then
    return 0
  fi

  log_info "Verificando proxy inverso Nginx + TLS en ${URL_PUBLICA}..."
  if ! command -v curl >/dev/null 2>&1; then
    log_fail "Se requiere 'curl' instalado para validar --url ${URL_PUBLICA}."
    return 0
  fi

  local cabeceras_web cabeceras_api
  if cabeceras_web="$(curl -fsSI --max-time "${TIMEOUT_SEG}" "${URL_PUBLICA}/iniciar-sesion" 2>/dev/null)"; then
    log_ok "Nginx/TLS responde correctamente en ${URL_PUBLICA}/iniciar-sesion."
    if grep -qi '^x-content-type-options:.*nosniff' <<< "${cabeceras_web}" \
      && grep -qi '^content-security-policy:' <<< "${cabeceras_web}" \
      && grep -qi '^referrer-policy:' <<< "${cabeceras_web}"; then
      log_ok "Cabeceras de seguridad presentes en respuesta HTTPS (X-Content-Type-Options, CSP, Referrer-Policy)."
    else
      log_fail "Faltan cabeceras de seguridad esperadas en ${URL_PUBLICA}/iniciar-sesion."
    fi
  else
    log_fail "Fallo de conexión o certificado TLS en ${URL_PUBLICA}/iniciar-sesion."
  fi

  if cabeceras_api="$(curl -fsSI --max-time "${TIMEOUT_SEG}" "${URL_PUBLICA}/api/v1/autenticacion/estado-inicial" 2>/dev/null)"; then
    if grep -qi '^cache-control:.*no-store' <<< "${cabeceras_api}"; then
      log_ok "Endpoint /api/v1/ responde vía HTTPS con Cache-Control no-store."
    else
      log_fail "Endpoint /api/v1/ no incluyó Cache-Control: no-store vía Nginx."
    fi
  else
    log_fail "Fallo en ${URL_PUBLICA}/api/v1/autenticacion/estado-inicial."
  fi
}

main() {
  parsear_argumentos "$@"
  verificar_prerequisitos
  log_info "Iniciando verificación del stack Los Andes de América..."
  verificar_contenedores
  verificar_puertos_host
  verificar_endpoints_loopback
  verificar_runtime_api_y_pdf
  verificar_base_datos
  verificar_url_nginx_tls

  printf '\nResumen de verificación: %d aprobadas, %d fallidas.\n' "${PASS_COUNT}" "${FAIL_COUNT}"
  if [[ "${FAIL_COUNT}" -gt 0 ]]; then
    exit 1
  fi
  exit 0
}

main "$@"
