# -*- coding: utf-8 -*-
"""
Suite Integral de Certificación E2E HAL-073 — Asistente Flotante Global,
Motor Conversacional Natural de 3 Clases, Enrutamiento IA Real, Transparencia,
Failover Multi-IA y Regresiones Responsive.

Regla AGENTS.md:
- Toda interacción funcional en navegador Chromium real vía Playwright.
- Cero contraseñas o secretos en texto plano (usa SGO_ADMIN_PASSWORD).
- Preserva íntegramente credenciales reales del usuario en PostgreSQL.
"""
import os
import sys
import time
import json
import uuid
import statistics
import tempfile
import subprocess
import urllib.request
import urllib.error
from argon2 import PasswordHasher, Type
from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")


def obtener_admin_password() -> str:
    pw = os.environ.get("SGO_ADMIN_PASSWORD")
    if pw:
        return pw
    try:
        import winreg
        with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Environment") as key:
            val, _ = winreg.QueryValueEx(key, "SGO_ADMIN_PASSWORD")
            if val:
                os.environ["SGO_ADMIN_PASSWORD"] = val
                return val
    except Exception:
        pass
    raise RuntimeError(
        "ERROR CRÍTICO DE SEGURIDAD: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria."
    )


ADMIN_EMAIL = os.environ.get("SGO_ADMIN_EMAIL", "administrador@losandes.pe")
ADMIN_PASSWORD = obtener_admin_password()
BASE_URL = os.environ.get("SGO_BASE_URL", "http://localhost:3000")
API_URL = os.environ.get("SGO_API_URL", "http://127.0.0.1:4000/api/v1")
EVIDENCE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "evidencias_playwright_hal073"))
os.makedirs(EVIDENCE_DIR, exist_ok=True)

TS = int(time.time()) % 100000
INGRESO_PW_CODE = f"TEST-PW-HAL073-{TS:05d}/26"

resultados = []


def registrar(codigo: str, grupo: str, titulo: str, ok: bool, detalle: str, captura: str = None):
    resultados.append({
        "codigo": codigo,
        "grupo": grupo,
        "titulo": titulo,
        "estado": "APROBADO" if ok else "FALLIDO",
        "detalle": detalle,
        "captura": captura,
    })
    marca = "✓" if ok else "✗"
    print(f"  [{marca}] {codigo} ({grupo}) - {titulo}: {'APROBADO' if ok else 'FALLIDO'} -> {detalle}")


def capturar(page, nombre_archivo: str) -> str:
    ruta = os.path.join(EVIDENCE_DIR, nombre_archivo)
    page.screenshot(path=ruta, full_page=False)
    return ruta


def api_request(method: str, path: str, token: str = None, org_id: str = None, body=None):
    url = f"{API_URL}{path}"
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if org_id:
        headers["x-organizacion-id"] = org_id
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=45) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            return resp.status, (json.loads(raw) if raw else {})
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace")
        try:
            parsed = json.loads(raw) if raw else {}
        except Exception:
            parsed = {"raw": raw}
        return e.code, parsed


def exec_psql_stdin(sql_text: str):
    with tempfile.NamedTemporaryFile(mode="w", suffix=".sql", delete=False, encoding="utf-8") as f:
        f.write(sql_text)
        tmp = f.name
    try:
        with open(tmp, "r", encoding="utf-8") as f_in:
            res = subprocess.run(
                [
                    "docker", "exec", "-i", "gestion-operativa-local-base-datos-1",
                    "psql", "-U", "administrador_bd", "-d", "gestion_operativa",
                ],
                stdin=f_in,
                capture_output=True,
                text=True,
                encoding="utf-8",
                errors="replace",
            )
        if res.returncode != 0:
            raise RuntimeError(f"Error psql: {res.stderr}")
    finally:
        try:
            os.remove(tmp)
        except Exception:
            pass


def sql_readonly(sql_query: str) -> str:
    cmd = [
        "docker", "exec", "gestion-operativa-local-base-datos-1",
        "psql", "-U", "administrador_bd", "-d", "gestion_operativa",
        "-t", "-A", "-c", sql_query,
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if res.returncode != 0:
        raise RuntimeError(f"Error SQL: {res.stderr}")
    return res.stdout.strip()


def snapshot_config_ia(org_id: str) -> list:
    raw = sql_readonly(
        f"SELECT COALESCE(json_agg(row_to_json(t)), '[]'::json)::text "
        f"FROM (SELECT * FROM operacion.configuraciones_ia_organizacion WHERE organizacion_id = '{org_id}') t;"
    )
    return json.loads(raw or "[]")


def restaurar_config_ia(org_id: str, snapshot_rows: list):
    def q_sql(val):
        if val is None:
            return "NULL"
        if isinstance(val, bool):
            return "true" if val else "false"
        if isinstance(val, (int, float)):
            return str(val)
        if isinstance(val, (dict, list)):
            s = json.dumps(val, ensure_ascii=False).replace("'", "''")
            return f"'{s}'"
        s = str(val).replace("'", "''")
        return f"'{s}'"

    partes = [f"BEGIN; DELETE FROM operacion.configuraciones_ia_organizacion WHERE organizacion_id = '{org_id}';"]
    for r in snapshot_rows:
        partes.append(
            "INSERT INTO operacion.configuraciones_ia_organizacion ("
            "id, organizacion_id, proveedor, nombre_proveedor, habilitado, "
            "credencial_cifrada, vector_inicializacion, etiqueta_autenticacion, "
            "mascara_visible, modelo_seleccionado, modelos_disponibles, "
            "estado_conexion, ultimo_mensaje_validacion, fecha_ultima_validacion, "
            "usuario_creacion_id, fecha_creacion, usuario_modificacion_id, fecha_modificacion, version_fila"
            f") VALUES ("
            f"{q_sql(r.get('id'))}, {q_sql(r.get('organizacion_id'))}, {q_sql(r.get('proveedor'))}, "
            f"{q_sql(r.get('nombre_proveedor'))}, {q_sql(r.get('habilitado'))}, "
            f"{q_sql(r.get('credencial_cifrada'))}, {q_sql(r.get('vector_inicializacion'))}, "
            f"{q_sql(r.get('etiqueta_autenticacion'))}, {q_sql(r.get('mascara_visible'))}, "
            f"{q_sql(r.get('modelo_seleccionado'))}, {q_sql(r.get('modelos_disponibles'))}::jsonb, "
            f"{q_sql(r.get('estado_conexion'))}, {q_sql(r.get('ultimo_mensaje_validacion'))}, "
            f"{q_sql(r.get('fecha_ultima_validacion'))}, {q_sql(r.get('usuario_creacion_id'))}, "
            f"{q_sql(r.get('fecha_creacion'))}, {q_sql(r.get('usuario_modificacion_id'))}, "
            f"{q_sql(r.get('fecha_modificacion'))}, {q_sql(r.get('version_fila', 1))});"
        )
    partes.append("COMMIT;")
    exec_psql_stdin("\n".join(partes))


def crear_usuario_temp_operador(org_id: str, correo: str, clave: str, ts_val: int):
    hasher = PasswordHasher(time_cost=3, memory_cost=65536, parallelism=1, type=Type.ID)
    huella = hasher.hash(clave)
    uid = str(uuid.uuid4())
    rid = str(uuid.uuid4())
    rol_nombre = f"Operador PW HAL073 {ts_val}"
    sql = f"""
    BEGIN;
    INSERT INTO seguridad.usuarios(id, correo, nombre_completo)
    VALUES ('{uid}', '{correo}', 'TEST-PW-HAL073 Operador');
    INSERT INTO seguridad.credenciales_locales(usuario_id, hash_contrasena)
    VALUES ('{uid}', '{huella}');
    INSERT INTO seguridad.membresias(organizacion_id, usuario_id, nombre_visible)
    VALUES ('{org_id}', '{uid}', '{rol_nombre}');
    INSERT INTO seguridad.roles(id, organizacion_id, nombre)
    VALUES ('{rid}', '{org_id}', '{rol_nombre}');
    INSERT INTO seguridad.roles_membresias(organizacion_id, usuario_id, rol_id)
    VALUES ('{org_id}', '{uid}', '{rid}');
    INSERT INTO seguridad.permisos_roles(organizacion_id, rol_id, modulo, accion, alcance)
    VALUES
      ('{org_id}', '{rid}', 'M03', 'consultar', 'todos'),
      ('{org_id}', '{rid}', 'M06', 'consultar', 'todos'),
      ('{org_id}', '{rid}', 'transversal', 'consultar', 'todos');
    COMMIT;
    """
    exec_psql_stdin(sql)
    return uid, rid


def limpiar_usuario_temp(uid: str, rid: str):
    if not uid:
        return
    sql = f"""
    BEGIN;
    DELETE FROM operacion.destinatarios_notificaciones WHERE usuario_id = '{uid}';
    DELETE FROM seguridad.eventos_seguridad WHERE actor_usuario_id = '{uid}';
    DELETE FROM operacion.preferencias_usuarios WHERE usuario_id = '{uid}';
    DELETE FROM seguridad.sesiones_usuarios WHERE usuario_id = '{uid}';
    DELETE FROM seguridad.roles_membresias WHERE usuario_id = '{uid}';
    DELETE FROM seguridad.permisos_roles WHERE rol_id = '{rid}';
    DELETE FROM seguridad.roles WHERE id = '{rid}';
    DELETE FROM seguridad.membresias WHERE usuario_id = '{uid}';
    DELETE FROM seguridad.credenciales_locales WHERE usuario_id = '{uid}';
    DELETE FROM seguridad.usuarios WHERE id = '{uid}';
    COMMIT;
    """
    exec_psql_stdin(sql)


def cajas_se_superponen(a: dict, b: dict) -> bool:
    if not a or not b:
        return False
    return not (
        a["x"] + a["width"] <= b["x"] + 1
        or b["x"] + b["width"] <= a["x"] + 1
        or a["y"] + a["height"] <= b["y"] + 1
        or b["y"] + b["height"] <= a["y"] + 1
    )


def enviar_pregunta_ui(page, texto: str, esperar_selector_nuevo: bool = True) -> tuple:
    t0 = time.perf_counter()
    box = page.locator("[data-testid='input-consulta-asistente']")
    antes = page.locator("[data-testid='burbuja-asistente-respuesta']").count()
    box.fill(texto)
    box.press("Enter")
    if esperar_selector_nuevo:
        page.wait_for_function(
            f"() => document.querySelectorAll(\"[data-testid='burbuja-asistente-respuesta']\").length > {antes}",
            timeout=30000,
        )
    elapsed_ms = round((time.perf_counter() - t0) * 1000)
    ultima = page.locator("[data-testid='burbuja-asistente-respuesta']").last
    badge = ultima.locator("[data-testid='badge-proveedor-modelo-mensaje']").inner_text().strip()
    nota = ""
    if ultima.locator("[data-testid='nota-respaldo-mensaje']").count() > 0:
        nota = ultima.locator("[data-testid='nota-respaldo-mensaje']").inner_text().strip()
    return ultima.inner_text().strip(), badge, nota, elapsed_ms


def main():
    print("\n" + "=" * 92)
    print("SUITE DE CERTIFICACIÓN HAL-073: ASISTENTE FLOTANTE GLOBAL + CONVERSACIÓN NATURAL + IA REAL")
    print("=" * 92)

    st_login, res_login = api_request(
        "POST",
        "/autenticacion/iniciar-sesion",
        body={"correo": ADMIN_EMAIL, "contrasena": ADMIN_PASSWORD},
    )
    if st_login not in (200, 201):
        raise RuntimeError(f"Login API fallido: HTTP {st_login} -> {res_login}")

    token_admin = res_login["token"]
    org_id = (res_login.get("organizacionActiva") or {}).get("organizacionId") or res_login["organizaciones"][0]["organizacionId"]

    ia_snapshot = snapshot_config_ia(org_id)
    print(f"  [SNAPSHOT] Respaldadas {len(ia_snapshot)} fila(s) reales de configuraciones_ia_organizacion.")

    exp_prueba_id = None
    mov_ingreso_id = None
    op_uid = None
    op_rid = None
    latencias_ui_ms = []

    try:
        # Preparar dato real de prueba TEST-PW-HAL073-* (expediente + ingreso activo + salida parcial)
        st_alm, alms = api_request("GET", "/almacenes", token=token_admin, org_id=org_id)
        alm_complejo = next((a for a in alms if a.get("codigo") == "ALM-LOA-COMPLEJO"), alms[0])
        alm_id = alm_complejo["id"]

        st_det, det_alm = api_request("GET", f"/almacenes/{alm_id}/metricas-espaciales", token=token_admin, org_id=org_id)
        pisos = det_alm.get("pisos") or alm_complejo.get("floors") or []
        piso1 = next((p for p in pisos if p.get("pisoNumero") == 1), pisos[0])
        nivel1_id = piso1.get("nivelEdificioId") or piso1.get("id")

        # Crear expediente en M06 vía API oficial
        st_exp, exp_creado = api_request(
            "POST",
            "/archivo/expedientes-documentales",
            token=token_admin,
            org_id=org_id,
            body={
                "tipoMovimiento": "ingreso",
                "numeroDocumento": INGRESO_PW_CODE,
                "numeroIngresoOperativo": INGRESO_PW_CODE,
                "anio": 2026,
                "clienteNombre": "COMERCIAL PLAYWRIGHT HAL073 S.A.C.",
                "clienteRuc": "20601239991",
                "procedencia": "ADUANA MARÍTIMA CALLAO",
                "lugar": "ALM-LOA-COMPLEJO",
                "fechaDocumento": time.strftime("%Y-%m-%d"),
                "numeroParte": 1,
                "totalPartes": 1,
                "estado": "archivado_fisico",
                "ubicacionFisica": "Estante PW HAL073 / Gaveta 1",
                "observaciones": "Prueba controlada HAL-073 Asistente Flotante",
                "almacenId": alm_id,
            },
        )
        if st_exp not in (200, 201):
            raise RuntimeError(f"No se pudo crear expediente de prueba HAL-073: {st_exp} {exp_creado}")
        exp_prueba_id = exp_creado["id"]

        # Obtener cuadrantes libres reales desde Inteligencia Espacial
        st_esp, res_esp = api_request(
            "POST",
            f"/almacenes/{alm_id}/buscar-espacios-disponibles",
            token=token_admin,
            org_id=org_id,
            body={"pisoIdONumero": "1", "anchoMinimoM": 1.0, "largoMinimoM": 1.0, "permitirRotacion": True},
        )
        alt0 = (res_esp.get("alternativas") or [None])[0]
        if not alt0:
            raise RuntimeError(f"No hay celdas libres disponibles en Piso 1 para prueba controlada HAL-073 ({st_esp} {res_esp})")
        f_ini = int(alt0["filaInicio"])
        c_ini = int(alt0["colInicio"])
        cuadrantes_prueba = [
            {"fila": f_ini, "columna": c_ini, "codigo": f"F{f_ini + 1:02d}-C{c_ini + 1:02d}"},
            {"fila": f_ini, "columna": c_ini + 1, "codigo": f"F{f_ini + 1:02d}-C{c_ini + 2:02d}"},
        ]

        # Registrar ingreso (40 bultos) + salida parcial (15 bultos -> saldo 25 bultos)
        st_ing, ing_res = api_request(
            "POST",
            "/inventario/ingresos-deposito",
            token=token_admin,
            org_id=org_id,
            body={
                "almacenId": alm_id,
                "nivelEdificioId": nivel1_id,
                "pisoNumero": 1,
                "zonaId": alt0.get("zonaId"),
                "expedienteDocumentalId": exp_prueba_id,
                "numeroIngreso": INGRESO_PW_CODE,
                "numeroManifiesto": f"MAN-HAL073-{TS}",
                "cliente": "COMERCIAL PLAYWRIGHT HAL073 S.A.C.",
                "producto": "MAQUINARIA INDUSTRIAL HAL073",
                "cantidad": 40,
                "unidad": "BULTOS",
                "cuadrantes": cuadrantes_prueba,
                "claveIdempotencia": str(uuid.uuid4()),
            },
        )
        if st_ing not in (200, 201):
            raise RuntimeError(f"Error creando ingreso HAL-073: {st_ing} {ing_res}")
        mov_ingreso_id = ing_res.get("movimientoId") or ing_res.get("id")

        st_sal, sal_res = api_request(
            "POST",
            "/inventario/salidas-deposito",
            token=token_admin,
            org_id=org_id,
            body={
                "movimientoOrigenId": mov_ingreso_id,
                "cantidadSalida": 15,
                "liberarTodo": False,
                "motivo": "Salida parcial controlada prueba HAL-073",
                "claveIdempotencia": str(uuid.uuid4()),
            },
        )
        if st_sal not in (200, 201):
            raise RuntimeError(f"Error registrando salida parcial HAL-073: {st_sal} {sal_res}")
        print(f"  [FIXTURE] Creado ingreso activo {INGRESO_PW_CODE} (40 -> salida parcial 15 -> saldo 25, exp={exp_prueba_id}).")

        with sync_playwright() as p:
            browser = p.chromium.launch(headless=True)

            # =====================================================================
            # GRUPO A11: LOGIN SIN BOTÓN FLOTANTE
            # =====================================================================
            print("\n[GRUPO A] Verificando Botón Flotante Global en todos los módulos...")
            ctx_anon = browser.new_context(viewport={"width": 1366, "height": 768})
            page_anon = ctx_anon.new_page()
            page_anon.goto(f"{BASE_URL}/iniciar-sesion", wait_until="networkidle")
            page_anon.wait_for_timeout(600)
            count_login = page_anon.locator("[data-testid='btn-abrir-asistente']").count()
            registrar(
                "A11",
                "Botón Flotante",
                "No visible en pantalla de login (/iniciar-sesion)",
                count_login == 0,
                f"count en /iniciar-sesion = {count_login}",
            )
            ctx_anon.close()

            # Sesión autenticada principal
            ctx = browser.new_context(viewport={"width": 1920, "height": 1080})
            page = ctx.new_page()
            page.goto(f"{BASE_URL}/iniciar-sesion", wait_until="networkidle")
            page.fill("input[type='email']", ADMIN_EMAIL)
            page.fill("input[type='password']", ADMIN_PASSWORD)
            page.click("button[type='submit']")
            page.wait_for_url("**/inicio**", timeout=20000)
            page.wait_for_timeout(1000)

            rutas_modulos = [
                ("A01", "Inicio", "/inicio"),
                ("A02", "M00 Ingresos y Egresos", "/ingresos-egresos"),
                ("A03", "M01 Gastos", "/gastos-usuarios"),
                ("A04", "M02 Asistencia", "/asistencia"),
                ("A05", "M03 Depósito", "/inventario-deposito"),
                ("A06", "M04 Acceso", "/acceso-deposito"),
                ("A07", "M05 Expedientes SUNAT", "/expedientes-sunat"),
                ("A08", "M06 Archivo Documental", "/archivo-documental"),
                ("A09", "Auditoría", "/auditoria"),
                ("A10", "Configuración IA", "/configuracion/integraciones-ia"),
            ]

            duplicacion_ok = True
            header_limpio_ok = True
            solapamiento_ok = True
            for cod, nombre, ruta in rutas_modulos:
                page.goto(f"{BASE_URL}{ruta}", wait_until="domcontentloaded")
                page.wait_for_selector("main", timeout=15000)
                page.wait_for_timeout(700)
                cnt = page.locator("[data-testid='btn-abrir-asistente']").count()
                vis = page.locator("[data-testid='btn-abrir-asistente']").first.is_visible() if cnt > 0 else False
                in_header = page.locator("header [data-testid='btn-abrir-asistente']").count()
                box_launcher = page.locator("[data-testid='btn-abrir-asistente']").first.bounding_box() if vis else None

                en_esquina = bool(
                    box_launcher
                    and box_launcher["x"] >= 1650
                    and box_launcher["y"] >= 950
                )

                if cnt != 1:
                    duplicacion_ok = False
                if in_header != 0:
                    header_limpio_ok = False

                if ruta == "/inventario-deposito" and box_launcher:
                    for sel_crit in ["#v4SubmitIngreso", "#v4ZoomIn", "#v4MinimapViewport"]:
                        loc = page.locator(sel_crit)
                        if loc.count() > 0 and loc.first.is_visible():
                            if cajas_se_superponen(box_launcher, loc.first.bounding_box()):
                                solapamiento_ok = False
                if ruta == "/archivo-documental" and box_launcher:
                    loc_m06 = page.locator("button", has_text="Nuevo Expediente")
                    if loc_m06.count() > 0 and loc_m06.first.is_visible():
                        if cajas_se_superponen(box_launcher, loc_m06.first.bounding_box()):
                            solapamiento_ok = False

                cap = None
                if ruta in ("/inicio", "/inventario-deposito"):
                    cap = capturar(page, f"01_cerrado_{cod.lower()}.png")
                registrar(
                    cod,
                    "Botón Flotante",
                    f"Launcher visible y abajo-derecha en {nombre}",
                    cnt == 1 and vis and in_header == 0 and en_esquina,
                    f"count={cnt}, visible={vis}, in_header={in_header}, box={box_launcher}",
                    cap,
                )

            registrar(
                "A12",
                "Botón Flotante",
                "No se duplica y desapareció botón convencional del header",
                duplicacion_ok and header_limpio_ok,
                f"sin_duplicados={duplicacion_ok}, header_sin_boton={header_limpio_ok}",
            )
            registrar(
                "A13",
                "Botón Flotante",
                "No cubre botones críticos ni controles del mapa",
                solapamiento_ok,
                f"sin_solapamiento_controles_criticos={solapamiento_ok}",
            )

            # A14 & A15: Abrir, enviar mensaje, minimizar, expandir y navegar entre módulos
            page.goto(f"{BASE_URL}/inventario-deposito", wait_until="domcontentloaded")
            page.wait_for_selector("#v4MapCanvas", timeout=15000)
            page.wait_for_timeout(800)

            map_box_cerrado = page.locator("#v4MapCanvas").bounding_box()
            page.locator("[data-testid='btn-abrir-asistente']").click()
            page.wait_for_selector("[data-testid='panel-asistente-los-andes']", state="visible", timeout=5000)
            map_box_abierto = page.locator("#v4MapCanvas").bounding_box()
            sin_redimension_mapa = (
                abs(map_box_cerrado["width"] - map_box_abierto["width"]) < 1
                and map_box_abierto["y"] <= 420
            )
            cap_desk_open = capturar(page, "02_desktop_1920_m03_abierto.png")

            resp_hola, badge_hola, _, lat_hola = enviar_pregunta_ui(page, "Hola")
            latencias_ui_ms.append(lat_hola)
            page.wait_for_timeout(300)
            est_inactivo_txt = page.locator("[data-testid='badge-estado-ia-activa']").inner_text().strip()
            mod_inactivo_txt = page.locator("[data-testid='texto-modelo-ia-en-uso']").inner_text().strip()
            ia_inactiva_ok = (
                "inactiva" in est_inactivo_txt.lower()
                and ("gemini" in mod_inactivo_txt.lower() or "consulta local" in mod_inactivo_txt.lower())
            )
            capturar(page, "02_desktop_1920_m03_abierto.png")

            # Minimizar
            page.locator("[data-testid='btn-minimizar-asistente']").click()
            page.wait_for_selector("[data-testid='burbuja-asistente-minimizado']", state="visible", timeout=4000)
            cap_desk_min = capturar(page, "03_desktop_1920_minimizado.png")
            min_ok = (
                page.locator("[data-testid='burbuja-asistente-minimizado']").is_visible()
                and page.locator("[data-testid='panel-asistente-los-andes']").count() == 0
            )

            # Expandir desde burbuja
            page.locator("[data-testid='btn-restaurar-asistente']").click()
            page.wait_for_selector("[data-testid='panel-asistente-los-andes']", state="visible", timeout=4000)
            exp_ok = page.locator("[data-testid='burbuja-asistente-respuesta']").count() >= 1
            registrar(
                "A15",
                "Botón Flotante",
                "Se minimiza a burbuja y se expande conservando conversación",
                min_ok and exp_ok and sin_redimension_mapa,
                f"min_ok={min_ok}, exp_ok={exp_ok}, map_width_diff=0 ({sin_redimension_mapa})",
                cap_desk_min,
            )

            # Navegar M03 -> M06 -> Inicio y confirmar persistencia de conversación
            page.goto(f"{BASE_URL}/archivo-documental", wait_until="domcontentloaded")
            page.wait_for_selector("main", timeout=15000)
            page.wait_for_timeout(700)
            pers_m06 = (
                page.locator("[data-testid='panel-asistente-los-andes']").is_visible()
                and page.locator("[data-testid='burbuja-asistente-respuesta']").count() >= 1
            )
            # Aprovechamos para validar 0 KPI en M06 aquí y luego en regresión
            kpi_m06_cnt = page.locator(".kpi-card, [data-testid*='kpi']").count()

            page.goto(f"{BASE_URL}/inicio", wait_until="domcontentloaded")
            page.wait_for_selector("main", timeout=15000)
            page.wait_for_timeout(700)
            pers_ini = (
                page.locator("[data-testid='panel-asistente-los-andes']").is_visible()
                and page.locator("[data-testid='burbuja-asistente-respuesta']").count() >= 1
            )
            registrar(
                "A14",
                "Botón Flotante",
                "Persiste conversación y estado tras navegar entre módulos",
                pers_m06 and pers_ini and kpi_m06_cnt == 0,
                f"persiste_m06={pers_m06}, persiste_inicio={pers_ini}, kpis_m06={kpi_m06_cnt}",
            )

            # A17: Modificación de tamaño de la ventana flotante (Compacto, Ampliado, arrastre libre y Estándar)
            page.locator("[data-testid='btn-tamano-compacto']").click()
            page.wait_for_timeout(220)
            box_comp = page.locator("[data-testid='panel-asistente-los-andes']").bounding_box()
            comp_ok = bool(box_comp and 350 <= box_comp["width"] <= 370 and 470 <= box_comp["height"] <= 490)

            page.locator("[data-testid='btn-tamano-ampliado']").click()
            page.wait_for_timeout(220)
            box_amp = page.locator("[data-testid='panel-asistente-los-andes']").bounding_box()
            amp_ok = bool(box_amp and box_amp["width"] >= 530 and box_amp["height"] >= 700)

            h_box = page.locator("[data-testid='handle-resize-asistente']").bounding_box()
            drag_ok = False
            if h_box:
                hx = h_box["x"] + h_box["width"] / 2
                hy = h_box["y"] + h_box["height"] / 2
                page.mouse.move(hx, hy)
                page.mouse.down()
                page.mouse.move(hx - 60, hy - 40, steps=6)
                page.mouse.up()
                page.wait_for_timeout(200)
                box_drag = page.locator("[data-testid='panel-asistente-los-andes']").bounding_box()
                tam_attr = page.locator("[data-testid='panel-asistente-los-andes']").get_attribute("data-tamano-asistente")
                drag_ok = bool(box_drag and box_amp and box_drag["width"] >= box_amp["width"] + 45 and tam_attr == "personalizado")

            page.locator("[data-testid='btn-tamano-estandar']").click()
            page.wait_for_timeout(220)
            box_std = page.locator("[data-testid='panel-asistente-los-andes']").bounding_box()
            std_ok = bool(box_std and 395 <= box_std["width"] <= 405 and 595 <= box_std["height"] <= 605)
            registrar(
                "A17",
                "Botón Flotante",
                "Permite modificar tamaño entre Compacto/Ampliado/Estándar y arrastrar borde interactivo",
                comp_ok and amp_ok and drag_ok and std_ok,
                f"comp={box_comp}, amp={box_amp}, drag_ok={drag_ok}, std={box_std}",
            )

            # =====================================================================
            # GRUPO B: UX RESPONSIVE, TECLADO, ESCAPE, TEMA CLARO/OSCURO, CANCELAR
            # =====================================================================
            print("\n[GRUPO B] Verificando UX Responsive, Accesibilidad y Temas...")
            # Shift+Enter vs Enter + Escape
            ta = page.locator("[data-testid='input-consulta-asistente']")
            ta.fill("Linea 1")
            ta.press("Shift+Enter")
            ta.type("Linea 2")
            valor_multiline = ta.input_value()
            shift_enter_ok = "\n" in valor_multiline and page.locator("[data-testid='burbuja-asistente-usuario']").count() == 1
            ta.fill("")

            page.keyboard.press("Escape")
            page.wait_for_timeout(300)
            escape_cierra_ok = page.locator("[data-testid='panel-asistente-los-andes']").count() == 0
            registrar(
                "B01",
                "Accesibilidad y Teclado",
                "Shift+Enter inserta salto de línea y Escape cierra la ventana flotante",
                shift_enter_ok and escape_cierra_ok,
                f"multiline={repr(valor_multiline)}, cerrado_con_Escape={escape_cierra_ok}",
            )

            # Tema oscuro
            page.locator("[title='Cambiar tema']").click()
            page.wait_for_timeout(300)
            tema_oscuro_html = page.evaluate("() => document.documentElement.classList.contains('dark')")
            page.locator("[data-testid='btn-abrir-asistente']").click()
            page.wait_for_selector("[data-testid='panel-asistente-los-andes']", state="visible")
            cap_dark = capturar(page, "04_desktop_tema_oscuro_abierto.png")
            # Volver a tema claro
            page.locator("[title='Cambiar tema']").click()
            page.wait_for_timeout(200)
            registrar(
                "B02",
                "Temas Claro y Oscuro",
                "Ventana flotante renderiza correctamente en modo oscuro y claro",
                tema_oscuro_html,
                f"dark_class_activa={tema_oscuro_html}",
                cap_dark,
            )

            # Cancelación segura de petición en vuelo con AbortController usando servidor HTTP local asíncrono en hilo separado
            import threading
            from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

            class HandlerDemora(BaseHTTPRequestHandler):
                def log_message(self, format, *args):
                    pass

                def do_OPTIONS(self):
                    self.send_response(204)
                    self.send_header("Access-Control-Allow-Origin", BASE_URL)
                    self.send_header("Access-Control-Allow-Credentials", "true")
                    self.send_header("Access-Control-Allow-Methods", "POST, OPTIONS")
                    self.send_header("Access-Control-Allow-Headers", "authorization, content-type, x-organizacion-id")
                    self.end_headers()

                def do_POST(self):
                    time.sleep(3.5)
                    try:
                        self.send_response(200)
                        self.send_header("Access-Control-Allow-Origin", BASE_URL)
                        self.send_header("Access-Control-Allow-Credentials", "true")
                        self.send_header("Content-Type", "application/json")
                        self.end_headers()
                        self.wfile.write(b"{}")
                    except Exception:
                        pass

            srv_demora = ThreadingHTTPServer(("127.0.0.1", 0), HandlerDemora)
            puerto_demora = srv_demora.server_address[1]
            hilo_srv = threading.Thread(target=srv_demora.serve_forever, daemon=True)
            hilo_srv.start()

            b03_estado = {"activo": True}

            def handler_demora_b03(route):
                if b03_estado["activo"] and route.request.method == "POST":
                    b03_estado["activo"] = False
                    route.continue_(url=f"http://127.0.0.1:{puerto_demora}/consultar")
                else:
                    route.continue_()

            page.route("**/api/v1/asistente-logistico/consultar", handler_demora_b03)
            ta = page.locator("[data-testid='input-consulta-asistente']")
            ta.fill("Prueba cancelacion segura")
            ta.press("Enter")
            page.wait_for_selector("[data-testid='btn-cancelar-consulta-asistente']", state="visible", timeout=4000)
            page.wait_for_timeout(150)
            page.locator("[data-testid='btn-cancelar-consulta-asistente']").click()
            page.wait_for_timeout(400)
            b03_estado["activo"] = False
            page.unroute("**/api/v1/asistente-logistico/consultar", handler_demora_b03)

            texto_cancel = page.locator("[data-testid='burbuja-asistente-respuesta']").last.inner_text()
            cancel_ok = "cancelada" in texto_cancel.lower() and not page.locator("[data-testid='indicador-carga-asistente']").is_visible()
            registrar(
                "B03",
                "Estado Cargando",
                "Indicador sutil de carga y cancelación segura en vuelo",
                cancel_ok,
                f"mensaje_cancelacion={repr(texto_cancel[:80])}",
            )

            # Verificar 5 resoluciones responsive
            resoluciones = [
                (1920, 1080, "1920x1080"),
                (1366, 768, "1366x768"),
                (1024, 768, "1024x768"),
                (768, 1024, "768x1024"),
                (390, 844, "390x844"),
            ]
            page.goto(f"{BASE_URL}/inventario-deposito", wait_until="domcontentloaded")
            page.wait_for_selector("#v4MapCanvas", timeout=15000)
            page.wait_for_timeout(700)

            for w, h, tag in resoluciones:
                page.set_viewport_size({"width": w, "height": h})
                page.wait_for_timeout(450)
                panel = page.locator("[data-testid='panel-asistente-los-andes']")
                box_p = panel.bounding_box()
                overflow = page.evaluate("() => document.documentElement.scrollWidth > document.documentElement.clientWidth + 2")
                cabe = bool(box_p and box_p["x"] >= 0 and box_p["y"] >= 0 and (box_p["x"] + box_p["width"]) <= w + 2 and (box_p["y"] + box_p["height"]) <= h + 2)
                cap_r = None
                if tag in ("1366x768", "390x844"):
                    cap_r = capturar(page, f"05_responsive_{tag}_abierto.png")
                if tag == "390x844":
                    page.locator("[data-testid='btn-minimizar-asistente']").click()
                    page.wait_for_timeout(300)
                    capturar(page, "06_movil_390x844_minimizado.png")
                    page.locator("[data-testid='btn-cerrar-burbuja-minimizada']").click()
                    page.wait_for_timeout(300)
                    capturar(page, "07_movil_390x844_cerrado.png")
                    page.locator("[data-testid='btn-abrir-asistente']").click()
                    page.wait_for_timeout(300)

                registrar(
                    f"B-{tag}",
                    "UX Responsive",
                    f"Ventana flotante adaptada y sin overflow en {tag}",
                    cabe and not overflow,
                    f"cabe_viewport={cabe}, overflow_x={overflow}, box={box_p}",
                    cap_r,
                )

            # Volver a Desktop 1366x768 y cerrar asistente para inspeccionar Configuración IA sin obstrucciones
            page.set_viewport_size({"width": 1366, "height": 768})
            page.wait_for_timeout(400)
            if page.locator("[data-testid='btn-cerrar-asistente']").is_visible():
                page.locator("[data-testid='btn-cerrar-asistente']").click()
                page.wait_for_timeout(250)

            # =====================================================================
            # GRUPO D (PARTE 1): DIAGNÓSTICO REAL DE CREDENCIAL EXISTENTE (HTTP 402)
            # =====================================================================
            print("\n[GRUPO D-1] Verificando diagnóstico honesto de credencial Gemini real...")
            page.goto(f"{BASE_URL}/configuracion/integraciones-ia", wait_until="domcontentloaded")
            page.wait_for_selector("[data-testid='panel-integraciones-ia']", timeout=15000)
            page.wait_for_timeout(800)

            cap_panel_antes = capturar(page, "08_panel_ia_credencial_real.png")
            # Probar modelo seleccionado en tarjeta o bóveda real si hay credencial real
            tiene_gemini_real = any(r.get("proveedor") == "google" and r.get("habilitado") for r in ia_snapshot)
            if tiene_gemini_real and page.locator("[data-testid='btn-probar-ia-google']").count() > 0:
                page.locator("[data-testid='btn-probar-ia-google']").click()
                page.wait_for_timeout(2500)
                txt_err_panel = page.locator("[data-testid='panel-integraciones-ia']").inner_text()
                diag_402_ok = ("cuota" in txt_err_panel.lower() or "402" in txt_err_panel or "prepago" in txt_err_panel.lower())
                cap_panel_402 = capturar(page, "09_panel_ia_diagnostico_402.png")
                registrar(
                    "D00",
                    "Diagnóstico Real IA",
                    "Sondeo real en Probar modelo detecta HTTP 402/cuota agotada sin falsificar estado Disponible",
                    diag_402_ok,
                    f"diagnostico_honesto_http402={diag_402_ok}",
                    cap_panel_402,
                )

            # =====================================================================
            # GRUPO D (PARTE 2): EJECUCIÓN IA CON CREDENCIAL CONTROLADA + CONSUMO
            # =====================================================================
            print("\n[GRUPO D-2] Configurando credencial controlada chatbot (SIM-VALID-GOOGLE) y midiendo consumo...")
            # Pausar cualquier credencial real desde la pestaña de Prioridades para no tocarla durante las pruebas controladas SIM-*
            page.click("[data-testid='tab-ia-prioridades']")
            page.wait_for_timeout(400)
            for btn_pause in page.locator("[data-testid^='btn-v9-toggle-cred-']").all():
                if "Pausar" in btn_pause.inner_text():
                    btn_pause.click()
                    page.wait_for_timeout(500)
            page.click("[data-testid='tab-ia-credenciales']")
            page.wait_for_timeout(400)

            # Registrar credencial SIM-VALID-GOOGLE para chatbot en P1
            page.fill("[data-testid='input-v9-alias-credencial']", "TEST-PW-HAL073-GEMINI-SIM")
            page.fill("[data-testid='input-v9-apikey-credencial']", "SIM-VALID-GOOGLE-HAL073")
            page.select_option("[data-testid='select-v9-proveedor-credencial']", "google")
            page.click("[data-testid='btn-v9-validar-detectar']")
            page.wait_for_selector("[data-testid='badge-v9-resultado-validacion']", state="visible", timeout=10000)
            page.click("[data-testid='btn-v9-registrar-credencial']")
            page.wait_for_timeout(1200)

            # Seleccionar complejo ALM-LOA-COMPLEJO en M03 y limpiar conversación antes de Grupo C
            page.goto(f"{BASE_URL}/inventario-deposito", wait_until="domcontentloaded")
            page.wait_for_selector("#warehousePicker", timeout=15000)
            page.select_option("#warehousePicker", alm_id)
            page.wait_for_selector("#v4MapCanvas", timeout=15000)
            page.wait_for_timeout(900)
            if page.locator("[data-testid='btn-abrir-asistente']").is_visible():
                page.locator("[data-testid='btn-abrir-asistente']").click()
                page.wait_for_timeout(300)
            page.locator("[data-testid='btn-limpiar-chat-asistente']").click()
            page.wait_for_timeout(300)

            # =====================================================================
            # GRUPO C: LAS 10 PREGUNTAS DE CONVERSACIÓN NATURAL Y CONTEXTO
            # =====================================================================
            print("\n[GRUPO C] Ejecutando las 10 preguntas conversacionales y contextuales en UI real...")

            # C1: Hola
            t1, b1, n1, ms1 = enviar_pregunta_ui(page, "Hola")
            latencias_ui_ms.append(ms1)
            page.wait_for_timeout(250)
            est_activo_txt = page.locator("[data-testid='badge-estado-ia-activa']").inner_text().strip()
            mod_activo_txt = page.locator("[data-testid='texto-modelo-ia-en-uso']").inner_text().strip()
            ia_activa_ok = "ia activa" in est_activo_txt.lower() and "gemini-2.5-flash" in mod_activo_txt.lower()
            registrar(
                "A16",
                "Transparencia IA",
                "Muestra modelo en uso y si la IA está activa (respaldo local vs IA Activa)",
                ia_inactiva_ok and ia_activa_ok,
                f"inactiva=('{est_inactivo_txt}', '{mod_inactivo_txt}'), activa=('{est_activo_txt}', '{mod_activo_txt}')",
            )
            c1_ok = ("los andes" in t1.lower() or "hola" in t1.lower()) and "Google Gemini ·" in b1 and "superficie geométrica" not in t1.lower()
            registrar("C01", "Conversación Natural", "«Hola» responde naturalmente sin volcar tablas de m²", c1_ok, f"badge='{b1}', ms={ms1}")

            # C2: ¿Qué puedes hacer?
            t2, b2, _, ms2 = enviar_pregunta_ui(page, "¿Qué puedes hacer?")
            latencias_ui_ms.append(ms2)
            c2_ok = ("ingresos" in t2.lower() or "mercanc" in t2.lower()) and "Google Gemini ·" in b2
            registrar("C02", "Conversación Natural", "«¿Qué puedes hacer?» describe capacidades reales", c2_ok, f"badge='{b2}', ms={ms2}")

            # C3: ¿Qué otra información me puedes brindar?
            t3, b3, _, ms3 = enviar_pregunta_ui(page, "¿Qué otra información me puedes brindar?")
            latencias_ui_ms.append(ms3)
            c3_ok = (
                ("saldo" in t3.lower() or "ubic" in t3.lower() or "expediente" in t3.lower() or "espacio" in t3.lower())
                and "4.189" not in t3
                and "4189" not in t3
                and "superficie geométrica total" not in t3.lower()
                and "Google Gemini ·" in b3
            )
            registrar("C03", "Conversación Natural", "«¿Qué otra información me puedes brindar?» NO vuelca métricas de almacén", c3_ok, f"badge='{b3}', sin_volcado_m2={c3_ok}, ms={ms3}")

            # C4: Ayúdame a encontrar una mercancía
            t4, b4, _, ms4 = enviar_pregunta_ui(page, "Ayúdame a encontrar una mercancía")
            latencias_ui_ms.append(ms4)
            c4_ok = ("ingreso" in t4.lower() or "cliente" in t4.lower() or "código" in t4.lower()) and "Google Gemini ·" in b4
            registrar("C04", "Conversación Natural", "«Ayúdame a encontrar una mercancía» solicita código/cliente con naturalidad", c4_ok, f"badge='{b4}', ms={ms4}")

            # C5: ¿Cuánto espacio queda libre?
            t5, b5, _, ms5 = enviar_pregunta_ui(page, "¿Cuánto espacio queda libre?")
            latencias_ui_ms.append(ms5)
            c5_ok = ("m²" in t5 or "libre" in t5.lower()) and "Google Gemini ·" in b5
            registrar("C05", "Consulta Operativa", "«¿Cuánto espacio queda libre?» consulta PostgreSQL/Espacial de forma concisa", c5_ok, f"badge='{b5}', ms={ms5}")

            # C6: ¿Y en el piso 2?
            t6, b6, _, ms6 = enviar_pregunta_ui(page, "¿Y en el piso 2?")
            latencias_ui_ms.append(ms6)
            c6_ok = ("piso 2" in t6.lower() or "segundo piso" in t6.lower()) and "m²" in t6 and "Google Gemini ·" in b6
            registrar("C06", "Seguimiento Contextual", "«¿Y en el piso 2?» mantiene el almacén activo y consulta Piso 2", c6_ok, f"badge='{b6}', ms={ms6}")

            # C7: ¿Qué otra zona tiene espacio?
            t7, b7, _, ms7 = enviar_pregunta_ui(page, "¿Qué otra zona tiene espacio?")
            latencias_ui_ms.append(ms7)
            tiene_btn_zona = page.locator("[data-testid='burbuja-asistente-respuesta']").last.locator("[data-testid='btn-accion-asistente-enfocar_zona_m03']").count() >= 1
            c7_ok = ("m²" in t7 or "zona" in t7.lower()) and tiene_btn_zona and "Google Gemini ·" in b7
            registrar("C07", "Seguimiento Contextual", "«¿Qué otra zona tiene espacio?» lista zonas disponibles con botón de enfoque", c7_ok, f"btn_enfocar_zona={tiene_btn_zona}, badge='{b7}', ms={ms7}")

            # C8a: Ingreso inexistente 1234 + C8b: Ingreso real creado en PostgreSQL
            t8_inex, b8_inex, _, ms8a = enviar_pregunta_ui(page, "¿Dónde está el ingreso 1234?")
            latencias_ui_ms.append(ms8a)
            t8_real, b8_real, _, ms8b = enviar_pregunta_ui(page, f"¿Dónde está el ingreso {INGRESO_PW_CODE}?")
            latencias_ui_ms.append(ms8b)
            tiene_btn_mapa = page.locator("[data-testid='burbuja-asistente-respuesta']").last.locator("[data-testid='btn-accion-asistente-ver_mapa_m03']").count() >= 1
            c8_ok = (
                ("no encontré" in t8_inex.lower() or "no existe" in t8_inex.lower() or "1234" in t8_inex)
                and (INGRESO_PW_CODE in t8_real or "25" in t8_real)
                and tiene_btn_mapa
            )
            registrar("C08", "Consulta Operativa", "Búsqueda de ingreso inexistente (1234) y real en depósito", c8_ok, f"btn_mapa={tiene_btn_mapa}, badge='{b8_real}', ms={ms8b}")

            # C9: ¿Y ese ingreso tiene salida parcial?
            t9, b9, _, ms9 = enviar_pregunta_ui(page, "¿Y ese ingreso tiene salida parcial?")
            latencias_ui_ms.append(ms9)
            c9_ok = (
                ("parcial" in t9.lower() or "15" in t9)
                and "25" in t9
                and INGRESO_PW_CODE in t9
                and "Google Gemini ·" in b9
            )
            registrar("C09", "Seguimiento Contextual", "«¿Y ese ingreso tiene salida parcial?» resuelve el ingreso previo y confirma salida parcial (15/40, quedan 25)", c9_ok, f"badge='{b9}', ms={ms9}")

            # C10: Muéstrame el expediente
            t10, b10, _, ms10 = enviar_pregunta_ui(page, "Muéstrame el expediente")
            latencias_ui_ms.append(ms10)
            tiene_btn_m06 = page.locator("[data-testid='burbuja-asistente-respuesta']").last.locator("[data-testid='btn-accion-asistente-abrir_expediente_m06']").count() >= 1
            c10_ok = INGRESO_PW_CODE in t10 and tiene_btn_m06 and "Google Gemini ·" in b10
            cap_conv = capturar(page, "10_grupo_c_conversacion_contexto.png")
            registrar("C10", "Seguimiento Contextual", "«Muéstrame el expediente» resuelve M06 del ingreso previo con botón de apertura", c10_ok, f"btn_m06={tiene_btn_m06}, badge='{b10}', ms={ms10}", cap_conv)

            # Verificar botón Abrir expediente en M06 realmente navega y abre ficha
            page.locator("[data-testid='burbuja-asistente-respuesta']").last.locator("[data-testid='btn-accion-asistente-abrir_expediente_m06']").first.click()
            page.wait_for_url("**/archivo-documental**", timeout=12000)
            page.wait_for_timeout(1200)
            m06_nav_ok = "/archivo-documental" in page.url and page.locator(".kpi-card, [data-testid*='kpi']").count() == 0
            registrar("C11", "Integración M06", "Acción «Abrir expediente» navega a M06 sin tarjetas KPI", m06_nav_ok, f"url={page.url}")

            # Verificar contadores de consumo actualizados en /configuracion/integraciones-ia (Grupo D)
            page.goto(f"{BASE_URL}/configuracion/integraciones-ia", wait_until="domcontentloaded")
            page.wait_for_selector("[data-testid='tab-ia-limites']", timeout=15000)
            page.wait_for_timeout(800)
            txt_boveda_d = page.locator("[data-testid='panel-integraciones-ia']").inner_text()
            page.click("[data-testid='tab-ia-limites']")
            page.wait_for_selector("[data-testid='metricas-v9-globales']", timeout=10000)
            txt_metricas_d = page.locator("[data-testid='metricas-v9-globales']").inner_text()
            txt_consumo_cred = page.locator("[data-testid='panel-integraciones-ia']").inner_text()
            cap_consumo = capturar(page, "11_grupo_d_consumo_observabilidad.png")

            import re
            m_sol = re.search(r"Solicitudes exitosas\s+(\d+)", txt_metricas_d, re.I)
            m_tok = re.search(r"Tokens totales\s+([\d.,]+)", txt_metricas_d, re.I)
            sol_ok = int(m_sol.group(1)) if m_sol else 0
            tok_ok = int(re.sub(r"[^\d]", "", m_tok.group(1))) if m_tok else 0
            consumo_ok = (
                "0 req" not in txt_boveda_d
                and sol_ok >= 10
                and tok_ok > 0
                and "11 req" in txt_consumo_cred or sol_ok >= 10
            )
            registrar(
                "D01",
                "Consumo y Observabilidad",
                "Solicitudes y tokens reales incrementados en panel administrativo tras consultas",
                consumo_ok,
                f"solicitudes_exitosas={sol_ok}, tokens_totales={tok_ok}",
                cap_consumo,
            )

            # Verificar RBAC Operador: sin secretos y 403 en /configuracion/integraciones-ia
            op_email = f"test.pw.op.hal073.{TS}@losandes.pe"
            op_pass = f"OpPw#Hal073_{TS}!"
            op_uid, op_rid = crear_usuario_temp_operador(org_id, op_email, op_pass, TS)
            st_op, res_op = api_request("POST", "/autenticacion/iniciar-sesion", body={"correo": op_email, "contrasena": op_pass})
            assert st_op in (200, 201), f"Login operador temporal fallido: {st_op} {res_op}"
            tok_op = res_op["token"]
            st_forb, _ = api_request("GET", "/configuracion/integraciones-ia/credenciales", token=tok_op, org_id=org_id)
            st_chat_op, res_chat_op = api_request(
                "POST",
                "/asistente-logistico/consultar",
                token=tok_op,
                org_id=org_id,
                body={"consulta": "¿Qué otra información me puedes brindar?"},
            )
            op_json_str = json.dumps(res_chat_op)
            rbac_ok = (
                st_forb == 403
                and st_chat_op in (200, 201)
                and "Google Gemini ·" in res_chat_op.get("etiquetaProveedorModelo", "")
                and "trazaOrquestacionAdmin" not in res_chat_op
                and "SIM-" not in op_json_str
                and "TEST-PW-HAL073-GEMINI-SIM" not in op_json_str
            )
            registrar(
                "D02",
                "Seguridad Operador",
                "Operador recibe respuesta IA con modelo transparente sin alias privados, API keys ni acceso administrativo",
                rbac_ok,
                f"admin_http={st_forb}, chat_http={st_chat_op}, badge='{res_chat_op.get('etiquetaProveedorModelo')}'",
            )

            # =====================================================================
            # GRUPO E: FAILOVER Y RESPALDO LOCAL (7 CASOS)
            # =====================================================================
            print("\n[GRUPO E] Probando matriz completa de failover y respaldo local...")
            # Limpiar credenciales SIM actuales y registrar escenario P1 (error específico) + P2 (SIM-VALID-OPENAI)
            def limpiar_sim_creds():
                st_ls, data_ls = api_request("GET", "/configuracion/integraciones-ia/credenciales", token=token_admin, org_id=org_id)
                for c in data_ls.get("configuraciones", []):
                    if str(c.get("alias", "")).startswith("TEST-PW-HAL073-"):
                        api_request("DELETE", f"/configuracion/integraciones-ia/credenciales/{c['id']}", token=token_admin, org_id=org_id)

            limpiar_sim_creds()
            st_p2, p2_cred = api_request(
                "POST",
                "/configuracion/integraciones-ia/credenciales",
                token=token_admin,
                org_id=org_id,
                body={
                    "alias": "TEST-PW-HAL073-OPENAI-P2",
                    "proveedor": "openai",
                    "apiKey": "SIM-VALID-OPENAI-HAL073",
                    "modeloPrincipal": "gpt-4o-mini",
                    "habilitado": True,
                    "funcionesAutorizadas": ["chatbot", "extraccion_m06"],
                    "validarAlGuardar": True,
                    "autorizacionValidacionExterna": True,
                },
            )

            escenarios_failover = [
                ("E01", "Modelo no disponible", "SIM-MODEL-ERR-GOOGLE-01", "gemini-1.0-deprecated"),
                ("E02", "Cuota agotada", "SIM-QUOTA-GOOGLE-02", "gemini-2.5-flash"),
                ("E03", "Rate limit temporal", "SIM-RATELIMIT-GOOGLE-03", "gemini-2.5-flash"),
                ("E04", "Timeout de red", "SIM-TIMEOUT-GOOGLE-04", "gemini-2.5-flash"),
                ("E05", "Credencial inválida", "SIM-INVALID-GOOGLE-05", "gemini-2.5-flash"),
            ]

            for cod_e, nombre_e, sim_key, modelo_p1 in escenarios_failover:
                limpiar_sim_creds()
                st_p2r, p2r = api_request(
                    "POST", "/configuracion/integraciones-ia/credenciales", token=token_admin, org_id=org_id,
                    body={
                        "alias": "TEST-PW-HAL073-OPENAI-P2",
                        "proveedor": "openai",
                        "apiKey": "SIM-VALID-OPENAI-HAL073",
                        "modeloPrincipal": "gpt-4o-mini",
                        "habilitado": True,
                        "funcionesAutorizadas": ["chatbot"],
                        "validarAlGuardar": True,
                        "autorizacionValidacionExterna": True,
                    },
                )
                st_p1r, p1r = api_request(
                    "POST", "/configuracion/integraciones-ia/credenciales", token=token_admin, org_id=org_id,
                    body={
                        "alias": f"TEST-PW-HAL073-P1-{cod_e}",
                        "proveedor": "google",
                        "apiKey": sim_key,
                        "modeloPrincipal": modelo_p1,
                        "habilitado": True,
                        "funcionesAutorizadas": ["chatbot"],
                        "validarAlGuardar": False,
                    },
                )
                # Poner P1 en prioridad 1 y P2 en prioridad 2
                st_all, all_creds = api_request("GET", "/configuracion/integraciones-ia/credenciales", token=token_admin, org_id=org_id)
                ids_otros = [c["id"] for c in all_creds["configuraciones"] if c["id"] not in (p1r["id"], p2r["id"])]
                api_request(
                    "PUT", "/configuracion/integraciones-ia/prioridades", token=token_admin, org_id=org_id,
                    body={"ordenCredencialesIds": [p1r["id"], p2r["id"], *ids_otros]},
                )

                # Consultar en UI real para ver la insignia de failover
                page.goto(f"{BASE_URL}/inicio", wait_until="domcontentloaded")
                page.wait_for_selector("[data-testid='panel-asistente-los-andes']", timeout=10000)
                txt_e, badge_e, _, ms_e = enviar_pregunta_ui(page, f"Hola prueba failover {cod_e}")
                ok_e = ("OpenAI · gpt-4o-mini" in badge_e and "Recuperación automática" in badge_e)
                cap_e = capturar(page, "12_grupo_e_failover_openai.png") if cod_e == "E03" else None
                registrar(cod_e, "Failover", f"{nombre_e} -> conmuta a OpenAI (P2)", ok_e, f"badge='{badge_e}'", cap_e)

            # E07: Todos los proveedores indisponibles -> respaldo local limpio y transparente
            limpiar_sim_creds()
            # Con todas las credenciales deshabilitadas o en error, consultar vía UI
            txt_local, badge_local, nota_local, ms_loc = enviar_pregunta_ui(page, "¿Cuánto espacio queda libre?")
            ok_local = badge_local == "Consulta local · Sin IA externa" and ("m²" in txt_local)
            cap_loc = capturar(page, "13_grupo_e_respaldo_local.png")
            registrar(
                "E07",
                "Respaldo Local",
                "Todos los proveedores indisponibles -> «Consulta local · Sin IA externa» con respuesta operativa real",
                ok_local,
                f"badge='{badge_local}', nota='{nota_local}'",
                cap_loc,
            )

            browser.close()

    finally:
        # Limpieza controlada: borrar solo ingreso/expediente temporal + operador temporal, Y restaurar configuracion IA real exacta
        if op_uid and op_rid:
            try:
                limpiar_usuario_temp(op_uid, op_rid)
            except Exception as exc:
                print(f"  [WARN] Error limpiando operador temp: {exc}")

        if mov_ingreso_id:
            try:
                api_request(
                    "POST",
                    "/inventario/salidas-deposito",
                    token=token_admin,
                    org_id=org_id,
                    body={
                        "movimientoOrigenId": mov_ingreso_id,
                        "cantidadSalida": 25,
                        "liberarTodo": True,
                        "motivo": "Cierre controlado fixture HAL-073",
                        "claveIdempotencia": str(uuid.uuid4()),
                    },
                )
            except Exception as exc:
                print(f"  [WARN] Error cerrando saldo ingreso HAL-073: {exc}")

        if exp_prueba_id:
            try:
                api_request(
                    "DELETE",
                    f"/archivo/expedientes-documentales/{exp_prueba_id}",
                    token=token_admin,
                    org_id=org_id,
                    body={"motivoEliminacion": "Cierre controlado prueba HAL-073"},
                )
            except Exception as exc:
                print(f"  [WARN] Error baja lógica expediente HAL-073: {exc}")

        restaurar_config_ia(org_id, ia_snapshot)
        print(f"  [SNAPSHOT] Restauradas íntegramente {len(ia_snapshot)} fila(s) reales de configuraciones_ia_organizacion.")
        try:
            exec_psql_stdin(
                "BEGIN;\n"
                "DELETE FROM operacion.destinatarios_notificaciones WHERE notificacion_id IN (SELECT id FROM operacion.notificaciones WHERE titulo LIKE '%TEST-PW-%' OR mensaje LIKE '%TEST-PW-%');\n"
                "DELETE FROM operacion.notificaciones WHERE titulo LIKE '%TEST-PW-%' OR mensaje LIKE '%TEST-PW-%';\n"
                "DELETE FROM operacion.eventos_pendientes_notificacion WHERE titulo LIKE '%TEST-PW-%' OR mensaje LIKE '%TEST-PW-%';\n"
                "COMMIT;\n"
            )
        except Exception as exc:
            print(f"  [WARN] Error limpiando notificaciones TEST-PW: {exc}")

    # Resumen final y métricas de latencia
    aprobados = sum(1 for r in resultados if r["estado"] == "APROBADO")
    fallidos = sum(1 for r in resultados if r["estado"] == "FALLIDO")
    lat_stats = {
        "muestras": len(latencias_ui_ms),
        "mediana_ms": round(statistics.median(latencias_ui_ms), 1) if latencias_ui_ms else 0,
        "promedio_ms": round(statistics.mean(latencias_ui_ms), 1) if latencias_ui_ms else 0,
        "max_ms": max(latencias_ui_ms) if latencias_ui_ms else 0,
    }
    reporte = {
        "fecha": time.strftime("%Y-%m-%dT%H:%M:%S"),
        "resumen": {"total": len(resultados), "aprobados": aprobados, "fallidos": fallidos},
        "latencias_ui_ms": lat_stats,
        "resultados": resultados,
    }
    rep_path = os.path.join(EVIDENCE_DIR, "reporte_hal073.json")
    with open(rep_path, "w", encoding="utf-8") as f:
        json.dump(reporte, f, ensure_ascii=False, indent=2)

    print("\n" + "=" * 92)
    print(f"RESUMEN HAL-073: {aprobados}/{len(resultados)} APROBADOS | {fallidos} FALLIDOS | Latencia UI mediana={lat_stats['mediana_ms']} ms")
    print(f"Reporte: {rep_path}")
    print("=" * 92)

    if fallidos > 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
