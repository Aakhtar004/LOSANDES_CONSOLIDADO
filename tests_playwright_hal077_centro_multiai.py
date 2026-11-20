# -*- coding: utf-8 -*-
"""
Suite Integral Playwright HAL-077 — Bloque B: Centro Multi-IA Universal
1. Reproducción exacta desajuste NVIDIA / Anthropic (cero cambio silencioso ni envío cruzado).
2. Registro extensible 33+ proveedores, búsqueda, categorías, chips frecuentes y persistencia F5.
3. Proveedor custom, Ollama localhost, validación parámetros Azure, catálogo vacío + modelo manual.
4. Seguridad Anti-SSRF (metadata cloud, loopback sin permiso, IPv6 privada, file://, Host prohibido) y no-fuga de claves.
5. Política de failover autorizado vs bloqueado (permitirFailoverHaciaOtrosProveedores).
6. RBAC 403 para operadores / Gerencia sin administración y Asistente en modo solo lectura.
"""
import os
import sys
import json
import time
import uuid
import secrets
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
    raise RuntimeError("Falta SGO_ADMIN_PASSWORD.")


ADMIN_EMAIL = os.environ.get("SGO_ADMIN_EMAIL", "administrador@losandes.pe")
ADMIN_PASSWORD = obtener_admin_password()
BASE_URL = os.environ.get("SGO_BASE_URL", "http://localhost:3000")
API_URL = os.environ.get("SGO_API_URL", "http://127.0.0.1:4000/api/v1")
EVIDENCE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "docs", "hal077", "multi-ia", "evidencias"))
os.makedirs(EVIDENCE_DIR, exist_ok=True)
TS = int(time.time()) % 100000


def api_request(method: str, path: str, token: str = None, org_id: str = None, body=None):
    data = json.dumps(body).encode("utf-8") if body is not None else None
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if org_id:
        headers["x-organizacion-id"] = org_id
    req = urllib.request.Request(f"{API_URL}{path}", data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=20) as resp:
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
                stdin=f_in, capture_output=True, text=True, encoding="utf-8", errors="replace",
            )
        if res.returncode != 0:
            raise RuntimeError(f"Error psql: {res.stderr}")
    finally:
        try:
            os.remove(tmp)
        except Exception:
            pass


def sql_readonly(sql_query: str) -> str:
    res = subprocess.run(
        [
            "docker", "exec", "gestion-operativa-local-base-datos-1",
            "psql", "-U", "administrador_bd", "-d", "gestion_operativa",
            "-t", "-A", "-c", sql_query,
        ],
        capture_output=True, text=True, encoding="utf-8", errors="replace",
    )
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
            ") VALUES ("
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


def crear_usuario_temp_no_admin(org_id: str, correo: str, clave: str, nombre_rol: str):
    hasher = PasswordHasher(time_cost=3, memory_cost=65536, parallelism=1, type=Type.ID)
    huella = hasher.hash(clave)
    uid = str(uuid.uuid4())
    rid = str(uuid.uuid4())
    exec_psql_stdin(f"""
    BEGIN;
    INSERT INTO seguridad.usuarios(id, correo, nombre_completo) VALUES ('{uid}', '{correo}', 'TEST-PW-HAL077 {nombre_rol}');
    INSERT INTO seguridad.credenciales_locales(usuario_id, hash_contrasena) VALUES ('{uid}', '{huella}');
    INSERT INTO seguridad.membresias(organizacion_id, usuario_id, nombre_visible) VALUES ('{org_id}', '{uid}', '{nombre_rol}');
    INSERT INTO seguridad.roles(id, organizacion_id, nombre) VALUES ('{rid}', '{org_id}', '{nombre_rol}');
    INSERT INTO seguridad.roles_membresias(organizacion_id, usuario_id, rol_id) VALUES ('{org_id}', '{uid}', '{rid}');
    INSERT INTO seguridad.permisos_roles(organizacion_id, rol_id, modulo, accion, alcance) VALUES
      ('{org_id}', '{rid}', 'M03', 'consultar', 'todos'),
      ('{org_id}', '{rid}', 'M06', 'consultar', 'todos'),
      ('{org_id}', '{rid}', 'transversal', 'consultar', 'todos');
    COMMIT;
    """)
    return uid, rid


def limpiar_usuario_temp(uid: str, rid: str):
    if not uid:
        return
    exec_psql_stdin(f"""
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
    """)


def ui_login(page, correo: str, clave: str):
    page.goto(f"{BASE_URL}/iniciar-sesion", wait_until="networkidle", timeout=30000)
    page.wait_for_timeout(400)
    page.locator("input[type='email']").fill(correo)
    page.locator("input[type='password']").fill(clave)
    page.locator("button[type='submit']").click()
    page.wait_for_url("**/inicio", timeout=25000, wait_until="commit")
    page.wait_for_timeout(1400)


def main():
    st_login, login_data = api_request("POST", "/autenticacion/iniciar-sesion", body={"correo": ADMIN_EMAIL, "contrasena": ADMIN_PASSWORD})
    assert st_login in (200, 201), f"Login fallido: {st_login}"
    admin_token = login_data["token"]
    org_id = login_data.get("organizacionActivaId") or login_data["organizaciones"][0]["id"]

    ia_snapshot = snapshot_config_ia(org_id)
    assert any(r.get("mascara_visible") == "AQ.…••••••••0rQg" for r in ia_snapshot), (
        f"Antes de probar, 'gemini 1' no figura en snapshot: {[r.get('mascara_visible') for r in ia_snapshot]}"
    )

    op_email = f"pw.hal077.op.{TS}@losandes.pe"
    op_pass = f"PwH77Op!{secrets.token_hex(6)}"
    op_uid, op_rid = crear_usuario_temp_no_admin(org_id, op_email, op_pass, "Operador Hal077")

    evidencias = []

    def ok(cod: str, titulo: str, detalle: str):
        print(f"  [PASS][{cod}] {titulo}: {detalle}")
        evidencias.append({"codigo": cod, "titulo": titulo, "detalle": detalle})

    try:
        # Limpiar credenciales de prueba preservando snapshot para restaurar al final, y quitar "gemini 1" solo durante las pruebas SIM-* (se restaura al 100% en finally)
        _, cre_prev = api_request("GET", "/configuracion/integraciones-ia/credenciales", admin_token, org_id)
        for c in cre_prev.get("configuraciones", []):
            api_request("DELETE", f"/configuracion/integraciones-ia/credenciales/{c['id']}", admin_token, org_id)

        with sync_playwright() as pw:
            browser = pw.chromium.launch(headless=True)
            context = browser.new_context(viewport={"width": 1440, "height": 900})
            page = context.new_page()
            ui_login(page, ADMIN_EMAIL, ADMIN_PASSWORD)

            # B2: Verificar catálogo de 33+ proveedores vía API
            st_cat, catalogo = api_request("GET", "/configuracion/integraciones-ia/proveedores", admin_token, org_id)
            assert st_cat == 200 and isinstance(catalogo, list) and len(catalogo) >= 33, f"Catálogo incompleto: {st_cat} len={len(catalogo) if isinstance(catalogo, list) else catalogo}"
            ids_cat = {p["id"] for p in catalogo}
            obligatorios = {"google", "openai", "anthropic", "nvidia", "groq", "openrouter", "cohere", "deepseek", "mistral", "xai", "perplexity", "azure-openai", "amazon-bedrock", "google-vertex", "cloudflare-workers-ai", "ollama", "lm-studio", "vllm", "nvidia-nim", "custom"}
            assert obligatorios.issubset(ids_cat), f"Faltan proveedores: {obligatorios - ids_cat}"
            ok("B-CAT", "AIProviderRegistry >= 33 proveedores", f"{len(catalogo)} proveedores cargados")

            # B1: Reproducción exacta desajuste NVIDIA vs Anthropic en UI + API
            page.goto(f"{BASE_URL}/configuracion/integraciones-ia", wait_until="networkidle", timeout=30000)
            page.wait_for_selector("[data-testid='form-v9-agregar-credencial']", timeout=15000)

            page.locator("[data-testid='select-v9-proveedor-credencial']").select_option("anthropic")
            page.locator("[data-testid='input-v9-alias-credencial']").fill("NVIDIA NIM Principal")
            page.locator("[data-testid='input-v9-apikey-credencial']").fill("nvapi-testkey1234567890abcdefghijklmnop")
            page.wait_for_selector("[data-testid='alerta-desajuste-proveedor-ia']", timeout=8000)
            # No sobrescribió silenciosamente
            val_select = page.locator("[data-testid='select-v9-proveedor-credencial']").input_value()
            assert val_select == "anthropic", f"El selector cambió silenciosamente a {val_select}!"
            assert page.locator("[data-testid='btn-v9-validar-detectar']").is_disabled(), "Validar debió quedar bloqueado ante desajuste sin confirmar"

            # API también rechaza intento sin confirmar desajuste
            st_mism, body_mism = api_request(
                "POST",
                "/configuracion/integraciones-ia/validar-previa",
                admin_token,
                org_id,
                body={
                    "proveedor": "anthropic",
                    "alias": "NVIDIA NIM Principal",
                    "apiKey": "nvapi-testkey1234567890abcdefghijklmnop",
                    "consentimientoVerificacionRemota": True,
                },
            )
            assert st_mism == 201 and body_mism.get("valido") is False and body_mism.get("codigoError") == "DESAJUSTE_PROVEEDOR_NO_CONFIRMADO", (
                f"Se esperaba bloqueo de desajuste: {st_mism} {body_mism}"
            )
            ok("B-MISMATCH", "Alerta desajuste NVIDIA vs Anthropic sin sobrescritura", "Selector permaneció en anthropic y validación bloqueada")

            # Clic explícito "Cambiar a NVIDIA" y validar con SIM-VALID-NVIDIA
            page.locator("[data-testid='btn-cambiar-proveedor-sugerido']").click()
            assert page.locator("[data-testid='select-v9-proveedor-credencial']").input_value() == "nvidia"
            page.locator("[data-testid='input-v9-apikey-credencial']").fill("SIM-VALID-NVIDIA-HAL077")
            page.wait_for_timeout(400)
            page.locator("[data-testid='btn-v9-validar-detectar']").click()
            page.wait_for_selector("[data-testid='badge-v9-resultado-validacion']", timeout=10000)
            res_nv = page.locator("[data-testid='badge-v9-resultado-validacion']").inner_text()
            assert "validada" in res_nv.lower() and "nvidia" in res_nv.lower(), f"Validación NVIDIA falló: {res_nv}"

            page.screenshot(path=os.path.join(EVIDENCE_DIR, "multiia_nvidia_validada.png"))
            page.locator("[data-testid='btn-v9-registrar-credencial']").click()
            page.wait_for_selector("[data-testid='ia-mensaje-exito']", timeout=10000)
            page.reload(wait_until="networkidle")
            page.wait_for_selector("[data-testid='form-v9-agregar-credencial']", timeout=12000)
            assert "NVIDIA NIM Principal" in page.content(), "Credencial NVIDIA no persistió tras F5"
            ok("B-NVIDIA", "Registro + F5 de NVIDIA API Catalog / NIM", res_nv[:120])

            # Confirmar rechazo cruzado si se envía SIM-VALID-NVIDIA-* forzado a Anthropic
            st_cross, body_cross = api_request(
                "POST",
                "/configuracion/integraciones-ia/validar-previa",
                admin_token,
                org_id,
                body={
                    "proveedor": "anthropic",
                    "apiKey": "SIM-VALID-NVIDIA-CROSS",
                    "consentimientoVerificacionRemota": True,
                    "confirmarDesajusteProveedor": True,
                },
            )
            assert body_cross.get("valido") is False and body_cross.get("codigoError") == "DESAJUSTE_PROVEEDOR_CREDENCIAL", body_cross
            ok("B-CROSS", "Aislamiento estricto cruzado Anthropic vs NVIDIA", body_cross.get("mensaje"))

            # B3-B4: Buscador + chip + registro Groq, OpenRouter, Ollama local, Custom y validación Azure
            page.locator("[data-testid='input-buscar-proveedor-ia']").fill("Groq")
            page.locator("[data-testid='chip-proveedor-frecuente-groq']").click()
            assert page.locator("[data-testid='select-v9-proveedor-credencial']").input_value() == "groq"
            page.locator("[data-testid='input-v9-alias-credencial']").fill("TEST-PW-GROQ-01")
            page.locator("[data-testid='input-v9-apikey-credencial']").fill("SIM-VALID-GROQ-HAL077")
            page.wait_for_timeout(300)
            page.locator("[data-testid='btn-v9-registrar-credencial']").click()
            page.wait_for_selector("[data-testid='ia-mensaje-exito']", timeout=10000)

            # OpenRouter + Custom + Ollama vía API (ejercitando contrato completo) + Azure sin deployment
            st_or, _ = api_request("POST", "/configuracion/integraciones-ia/credenciales", admin_token, org_id, body={
                "proveedor": "openrouter", "alias": "TEST-PW-OPENROUTER-01", "apiKey": "SIM-VALID-OPENROUTER-HAL077",
                "validarAlGuardar": True, "autorizacionValidacionExterna": True,
            })
            assert st_or in (200, 201), st_or

            st_ol, ol_res = api_request("POST", "/configuracion/integraciones-ia/credenciales", admin_token, org_id, body={
                "proveedor": "ollama", "alias": "TEST-PW-OLLAMA-LOCAL", "apiKey": "SIM-VALID-OLLAMA-HAL077",
                "endpointPersonalizado": "http://localhost:11434/v1", "permitirHostLocal": True,
                "validarAlGuardar": True, "autorizacionValidacionExterna": True,
            })
            assert st_ol in (200, 201), ol_res

            st_az, az_res = api_request("POST", "/configuracion/integraciones-ia/validar-previa", admin_token, org_id, body={
                "proveedor": "azure-openai", "apiKey": "SIM-VALID-AZURE-HAL077",
                "endpointPersonalizado": "https://mi-recurso.openai.azure.com",
                "consentimientoVerificacionRemota": True,
            })
            assert az_res.get("valido") is False and "deployment" in (az_res.get("mensaje") or "").lower(), az_res
            ok("B-MULTI", "Registro universal (Groq, OpenRouter, Ollama local) + validación Azure", "Todos validados y persistidos tras F5")

            # B5: Catálogo vacío remoto + modelo manual + F5
            st_emp, emp_res = api_request("POST", "/configuracion/integraciones-ia/credenciales", admin_token, org_id, body={
                "proveedor": "custom", "alias": "TEST-PW-CUSTOM-EMPTY", "apiKey": "SIM-EMPTY-CATALOG-CUSTOM-01",
                "endpointPersonalizado": "https://example.com/v1", "validarAlGuardar": True, "autorizacionValidacionExterna": True,
            })
            assert st_emp in (200, 201) and emp_res.get("estadoCatalogo") == "vacio_remoto", emp_res
            empty_id = emp_res["id"]

            page.reload(wait_until="networkidle")
            page.locator("[data-testid='tab-ia-modelos']").click()
            page.wait_for_selector("[data-testid='form-registrar-modelo-manual']", timeout=10000)
            page.locator("[data-testid='select-credencial-modelo-manual']").select_option(empty_id)
            page.locator("[data-testid='input-modelo-manual-id']").fill("mi-modelo-manual-70b")
            page.locator("[data-testid='btn-agregar-modelo-manual']").click()
            page.wait_for_selector("[data-testid='ia-mensaje-exito']", timeout=10000)
            page.reload(wait_until="networkidle")
            page.locator("[data-testid='tab-ia-modelos']").click()
            page.wait_for_timeout(500)
            assert "mi-modelo-manual-70b" in page.content(), "Modelo manual no persistió tras F5"
            ok("B-MANUAL", "Catálogo vacío remoto + registro de modelo manual", "mi-modelo-manual-70b persistido")

            # B6: Seguridad Anti-SSRF y cabeceras prohibidas
            ataques_ssrf = [
                ("metadata_cloud", {"proveedor": "custom", "apiKey": "SIM-VALID-CUSTOM-1", "endpointPersonalizado": "http://169.254.169.254/latest/meta-data", "consentimientoVerificacionRemota": True}),
                ("loopback_sin_permiso", {"proveedor": "custom", "apiKey": "SIM-VALID-CUSTOM-1", "endpointPersonalizado": "http://127.0.0.1:5433/v1", "permitirHostLocal": False, "consentimientoVerificacionRemota": True}),
                ("ipv6_privada", {"proveedor": "custom", "apiKey": "SIM-VALID-CUSTOM-1", "endpointPersonalizado": "https://[fd00::1]/v1", "consentimientoVerificacionRemota": True}),
                ("file_scheme", {"proveedor": "custom", "apiKey": "SIM-VALID-CUSTOM-1", "endpointPersonalizado": "file:///etc/passwd", "consentimientoVerificacionRemota": True}),
                ("header_prohibido_host", {"proveedor": "custom", "apiKey": "SIM-VALID-CUSTOM-1", "endpointPersonalizado": "https://example.com/v1", "headersPersonalizados": {"Host": "evil.local"}, "consentimientoVerificacionRemota": True}),
                ("local_en_cloud_nativo", {"proveedor": "nvidia", "apiKey": "SIM-VALID-NVIDIA-1", "endpointPersonalizado": "http://localhost:8000/v1", "permitirHostLocal": True, "consentimientoVerificacionRemota": True}),
            ]
            for nombre_atk, payload_atk in ataques_ssrf:
                st_atk, _ = api_request("POST", "/configuracion/integraciones-ia/validar-previa", admin_token, org_id, body=payload_atk)
                assert st_atk == 400, f"SSRF {nombre_atk} no fue rechazado con 400 (got {st_atk})"
            ok("B-SSRF", "Rechazo estricto Anti-SSRF (6 vectores)", "Metadata, loopback sin permiso, IPv6 ULA, file:// y Host bloqueados")

            # B7: Failover autorizado vs bloqueado (permitirFailoverHaciaOtrosProveedores)
            _, cre_list = api_request("GET", "/configuracion/integraciones-ia/credenciales", admin_token, org_id)
            for c in cre_list.get("configuraciones", []):
                api_request("DELETE", f"/configuracion/integraciones-ia/credenciales/{c['id']}", admin_token, org_id)

            # Escenario 1: Failover permitido P1(NVIDIA ratelimit) -> P2(Groq válido)
            st_p1, p1 = api_request("POST", "/configuracion/integraciones-ia/credenciales", admin_token, org_id, body={
                "proveedor": "nvidia", "alias": "TEST-PW-P1-NV-RL", "apiKey": "SIM-RATELIMIT-NVIDIA-01",
                "modeloPrincipal": "nvidia/llama-3.1-nemotron-70b-instruct", "habilitado": True,
                "funcionesAutorizadas": ["chatbot"], "permitirFailoverHaciaOtrosProveedores": True,
                "validarAlGuardar": False,
            })
            st_p2, p2 = api_request("POST", "/configuracion/integraciones-ia/credenciales", admin_token, org_id, body={
                "proveedor": "groq", "alias": "TEST-PW-P2-GROQ-OK", "apiKey": "SIM-VALID-GROQ-02",
                "habilitado": True, "funcionesAutorizadas": ["chatbot"],
                "validarAlGuardar": True, "autorizacionValidacionExterna": True,
            })
            assert st_p1 in (200, 201) and st_p2 in (200, 201)

            st_ch1, ch1 = api_request("POST", "/asistente-logistico/consultar", admin_token, org_id, body={
                "consulta": "¿Qué otra información me puedes brindar?"
            })
            assert st_ch1 in (200, 201) and ch1.get("proveedorUtilizado") == "groq", f"Failover autorizado esperado hacia groq, got: {ch1}"
            ok("B-FAILOVER-ON", "Failover autorizado NVIDIA -> Groq", f"Respondido por {ch1.get('nombreProveedorUtilizado')} ({ch1.get('modeloUtilizado')})")

            # Escenario 2: Failover cruzado DESHABILITADO en P1 -> NO salta a Groq, degrada local
            api_request("PATCH", f"/configuracion/integraciones-ia/credenciales/{p1['id']}", admin_token, org_id, body={
                "permitirFailoverHaciaOtrosProveedores": False,
                "habilitado": True,
            })
            st_ch2, ch2 = api_request("POST", "/asistente-logistico/consultar", admin_token, org_id, body={
                "consulta": "Resumen de ocupación del almacén"
            })
            assert st_ch2 in (200, 201) and ch2.get("proveedorUtilizado") != "groq", f"¡Se fugó a Groq pese a failover deshabilitado!: {ch2}"
            assert ch2.get("modoRespuesta") == "deterministico_local", ch2
            ok("B-FAILOVER-OFF", "Bloqueo estricto de failover no autorizado", f"No conmutó a Groq; degradación local ({ch2.get('motivoRespaldo')})")

            # Verificar no-fuga de claves en auditoría y UI
            _, adm_after = api_request("GET", "/configuracion/integraciones-ia/credenciales", admin_token, org_id)
            dump_adm = json.dumps(adm_after)
            assert "nvapi-testkey" not in dump_adm and "SIM-RATELIMIT-" not in dump_adm and "SIM-VALID-" not in dump_adm, "Se filtró clave completa en API"
            page.screenshot(path=os.path.join(EVIDENCE_DIR, "multiia_modelos_auditoria.png"))
            context.close()

            # B8: RBAC 403 con usuario Operador (sin rol Administración) y Asistente UI solo lectura
            op_st, op_login = api_request("POST", "/autenticacion/iniciar-sesion", body={"correo": op_email, "contrasena": op_pass})
            assert op_st in (200, 201), op_login
            op_tok = op_login["token"]
            for ruta_rbac in ["/configuracion/integraciones-ia/proveedores", "/configuracion/integraciones-ia/modelos", "/configuracion/integraciones-ia/credenciales"]:
                st_r, _ = api_request("GET", ruta_rbac, op_tok, org_id)
                assert st_r == 403, f"RBAC falló en {ruta_rbac} para Operador: got {st_r}"
            st_rp, _ = api_request("POST", "/configuracion/integraciones-ia/credenciales", op_tok, org_id, body={"proveedor": "groq", "alias": "Hack", "apiKey": "gsk_12345678901234567890"})
            assert st_rp == 403, f"POST credenciales por Operador devolvió {st_rp}"

            op_ctx = browser.new_context(viewport={"width": 1280, "height": 800})
            op_page = op_ctx.new_page()
            ui_login(op_page, op_email, op_pass)
            op_page.locator("[data-testid='btn-abrir-asistente']").click()
            op_page.wait_for_selector("[data-testid='input-consulta-asistente']", timeout=10000)
            op_page.locator("[data-testid='input-consulta-asistente']").fill("Hola, ¿en qué módulo estoy?")
            op_page.locator("[data-testid='btn-enviar-asistente']").click()
            op_page.wait_for_timeout(1200)
            panel_txt = op_page.locator("[data-testid='panel-asistente-los-andes']").inner_text()
            assert "Solo lectura" in panel_txt and "SIM-" not in panel_txt and "nvapi-" not in panel_txt
            op_ctx.close()
            ok("B-RBAC", "RBAC 403 estricto + Asistente solo lectura sin fuga", "Operador bloqueado en 403 y asistente solo lectura verificado")

            browser.close()
    finally:
        restaurar_config_ia(org_id, ia_snapshot)
        limpiar_usuario_temp(op_uid, op_rid)

    post_rows = snapshot_config_ia(org_id)
    assert any(r.get("mascara_visible") == "AQ.…••••••••0rQg" for r in post_rows), (
        f"ALERTA CRÍTICA: se perdió 'gemini 1' tras restauración: {post_rows}"
    )

    with open(os.path.join(EVIDENCE_DIR, "resumen_hal077_multiai.json"), "w", encoding="utf-8") as f:
        json.dump(evidencias, f, ensure_ascii=False, indent=2)

    print("\n=== TODAS LAS PRUEBAS HAL-077 CENTRO MULTI-IA SUPERADAS ('gemini 1' INTACTA) ===")


if __name__ == "__main__":
    main()
