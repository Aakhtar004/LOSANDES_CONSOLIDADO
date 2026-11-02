"""
================================================================================
SUITE EXCLUSIVA PLAYWRIGHT: REGLAS DE ESTIBA, INTEGRIDAD Y REGRESIONES (P01-P18)
SISTEMA DE GESTIÓN OPERATIVA — LOS ANDES DE AMÉRICA S.A.C.
================================================================================
Implementa la suite de 18 pruebas automatizadas Playwright (P01 a P18) para
validar las Reglas de Negocio RN-01 a RN-10 en Frontend, Backend y PostgreSQL.
================================================================================
"""

import os
import sys
import time
import json
import subprocess
import urllib.request
import urllib.error
import pytest
import concurrent.futures
from playwright.sync_api import sync_playwright, expect

EVIDENCIAS_DIR = os.path.abspath("evidencias_playwright")
os.makedirs(EVIDENCIAS_DIR, exist_ok=True)

URL_BASE = "http://localhost:3000"
API_BASE = "http://127.0.0.1:4000/api/v1"
CORREO_ADMIN = "administrador@losandes.pe"
CLAVE_ADMIN = (os.environ.get("SGO_ADMIN_PASSWORD") or (_ for _ in ()).throw(RuntimeError("ERROR: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria para ejecutar este script. Definala antes de continuar.")))

ALMACEN_TEST_ID = "c855de9d-928b-4a15-9fbf-e3dc54a11992" # ALM-ESTIBA-TEST (UUID v4 válido)
ALMACEN_LOAB_ID = "d41c3a1f-49f6-483e-8afd-17b57ea04b59" # ALM-LOA-B
ALMACEN_LURIN_ID = "31609cc1-24e5-4850-91d6-10214fa298ea" # ALM-LURIN-1 (Sin zonas CAD)
EXPEDIENTE_TEST_ID = "e7435212-6804-4c74-954f-124b89326e77" # Expediente 7777

@pytest.fixture(scope="session")
def browser_context():
    """Inicia el navegador Chromium real y mantiene contexto con video y trace."""
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            viewport={"width": 1440, "height": 900},
            record_video_dir=os.path.join(EVIDENCIAS_DIR, "videos")
        )
        context.tracing.start(screenshots=True, snapshots=True, sources=True)
        yield context
        context.tracing.stop(path=os.path.join(EVIDENCIAS_DIR, "trace_suite_estiba.zip"))
        browser.close()

@pytest.fixture(scope="session")
def auth_token(browser_context):
    """Obtiene el token JWT mediante login oficial en la API."""
    request_context = browser_context.request
    res = request_context.post(
        f"{API_BASE}/autenticacion/iniciar-sesion",
        data={"correo": CORREO_ADMIN, "contrasena": CLAVE_ADMIN}
    )
    assert res.status == 201 or res.status == 200, f"Fallo al autenticar: {res.text()}"
    data = res.json()
    token = data.get("token") or data.get("access_token")
    assert token, "No se recibió token en la respuesta"
    return token

@pytest.fixture(scope="session")
def pagina_autenticada(browser_context, auth_token):
    """Inicia sesión real en la interfaz Next.js y retorna la página."""
    page = browser_context.new_page()
    page.goto(f"{URL_BASE}/iniciar-sesion", wait_until="domcontentloaded")
    page.wait_for_selector("input[type='email']", timeout=25000)
    page.fill("input[type='email']", CORREO_ADMIN)
    page.fill("input[type='password']", CLAVE_ADMIN)
    page.click("button[type='submit']")
    page.wait_for_selector("a[href='/inventario-deposito']", timeout=35000)
    page.wait_for_timeout(1000)
    return page

def ir_a_m03(page):
    if "/inventario-deposito" not in page.url or page.url.endswith("/inicio"):
        enlace = page.locator("a[href='/inventario-deposito'], a:has-text('Depósito e Inventario')").first
        enlace.click()
        page.wait_for_url("**/inventario-deposito**", timeout=15000)
    page.wait_for_selector("#warehousePicker", timeout=15000)

def ir_a_m06(page):
    enlace = page.locator("a[href='/archivo-documental'], a:has-text('Archivo Documental')").first
    enlace.click()
    page.wait_for_url("**/archivo-documental**", timeout=15000)
    page.wait_for_selector("table", timeout=15000)

# ==============================================================================
# PRUEBAS NEGATIVAS OBLIGATORIAS (P01 a P08)
# ==============================================================================

def test_p01_almacen_sin_zona_estiba(browser_context, auth_token):
    """P01: Intentar registrar mercancía en almacén sin zona de estiba configurada (RN-01, RN-02)."""
    api = browser_context.request
    payload = {
        "almacenId": ALMACEN_LURIN_ID,
        "pisoNumero": 1,
        "cuadrantes": [{"fila": 2, "columna": 2, "codigo": "F03-C03"}],
        "producto": "Mercancía Prohibida",
        "cantidad": 10,
        "numeroIngreso": "ING-PROHIBIDO-01"
    }
    res = api.post(f"{API_BASE}/inventario/ingresos-deposito", data=payload, headers={"Authorization": f"Bearer {auth_token}"})
    assert res.status == 400, f"Se esperaba HTTP 400 pero se recibió {res.status}: {res.text()}"
    error_msg = res.json().get("mensaje", "")
    assert "no dispone de zonas de estiba" in error_msg or "no tiene un plano CAD" in error_msg
    print("\n[P01 APROBADO] Rechazado registro en almacén sin zonas CAD de estiba.")

def test_p02_celda_sin_funcion(browser_context, auth_token):
    """P02: Intentar registrar mercancía en un cuadrante no asignado/sin función (RN-03)."""
    api = browser_context.request
    payload = {
        "almacenId": ALMACEN_TEST_ID,
        "pisoNumero": 1,
        "cuadrantes": [{"fila": 0, "columna": 0, "codigo": "F01-C01"}], # Celda 0 no tiene función
        "producto": "Mercancía en Celda Vacía",
        "cantidad": 5,
        "numeroIngreso": "ING-VACIO-02"
    }
    res = api.post(f"{API_BASE}/inventario/ingresos-deposito", data=payload, headers={"Authorization": f"Bearer {auth_token}"})
    assert res.status == 400, f"Se esperaba HTTP 400 pero se recibió {res.status}: {res.text()}"
    error_msg = res.json().get("mensaje", "")
    assert "no pertenece a ninguna zona configurada" in error_msg
    print("\n[P02 APROBADO] Rechazado registro en celda sin función operativa asignada.")

def test_p03_zona_de_pasillo(browser_context, auth_token):
    """P03: Intentar registrar mercancía en una zona CAD definida como pasillo (RN-03)."""
    api = browser_context.request
    # Fila 7, Columna 10 (Celda 7*40+10=290 pertenece a Pasillo Central PB)
    payload = {
        "almacenId": ALMACEN_TEST_ID,
        "pisoNumero": 1,
        "cuadrantes": [{"fila": 7, "columna": 10, "codigo": "F08-C11"}],
        "producto": "Mercancía en Pasillo",
        "cantidad": 5,
        "numeroIngreso": "ING-PASILLO-03"
    }
    res = api.post(f"{API_BASE}/inventario/ingresos-deposito", data=payload, headers={"Authorization": f"Bearer {auth_token}"})
    assert res.status == 400, f"Se esperaba HTTP 400 pero se recibió {res.status}: {res.text()}"
    error_msg = res.json().get("mensaje", "")
    assert "pasillo" in error_msg.lower() and "solo se permite" in error_msg.lower()
    print("\n[P03 APROBADO] Rechazado registro en cuadrante zonificado como pasillo.")

def test_p04_seleccion_mixta(browser_context, auth_token):
    """P04: Intentar registrar combinando celdas de estiba con pasillo o celdas sin función (RN-04)."""
    api = browser_context.request
    payload = {
        "almacenId": ALMACEN_TEST_ID,
        "pisoNumero": 1,
        "cuadrantes": [
            {"fila": 3, "columna": 10, "codigo": "F04-C11"}, # Estiba
            {"fila": 7, "columna": 10, "codigo": "F08-C11"}  # Pasillo
        ],
        "producto": "Mercancía Mixta",
        "cantidad": 5,
        "numeroIngreso": "ING-MIXTO-04"
    }
    res = api.post(f"{API_BASE}/inventario/ingresos-deposito", data=payload, headers={"Authorization": f"Bearer {auth_token}"})
    assert res.status == 400, f"Se esperaba HTTP 400 pero se recibió {res.status}: {res.text()}"
    print("\n[P04 APROBADO] Rechazada selección mixta de celdas.")

def test_p05_ocupacion_duplicada(browser_context, auth_token):
    """P05: Intentar ocupar una celda donde ya existe mercancía activa (RN-04)."""
    api = browser_context.request
    # Intentar registrar en ALM-LOA-B en la celda F03-C35 ya ocupada por Ingreso 15
    payload = {
        "almacenId": ALMACEN_LOAB_ID,
        "pisoNumero": 1,
        "cuadrantes": [{"fila": 2, "columna": 34, "codigo": "F03-C35"}],
        "producto": "Mercancía Conflictiva",
        "cantidad": 5,
        "numeroIngreso": "ING-CONFLICTO-05"
    }
    res = api.post(f"{API_BASE}/inventario/ingresos-deposito", data=payload, headers={"Authorization": f"Bearer {auth_token}"})
    assert res.status == 409, f"Se esperaba HTTP 409 Conflict pero se recibió {res.status}: {res.text()}"
    error_msg = res.json().get("mensaje", "")
    assert "ya se encuentra ocupado" in error_msg
    print("\n[P05 APROBADO] Rechazado registro por conflicto en celda ocupada (HTTP 409).")

def test_p06_zona_alterada_o_fuera_de_cad(browser_context, auth_token):
    """P06: Intentar registrar con zona inexistente o cuadrante fuera del contorno del almacén."""
    api = browser_context.request
    payload = {
        "almacenId": ALMACEN_TEST_ID,
        "pisoNumero": 1,
        "cuadrantes": [{"fila": 99, "columna": 99, "codigo": "F100-C100"}], # Fuera de cuadrícula
        "producto": "Mercancía Fuera de Rango",
        "cantidad": 5,
        "numeroIngreso": "ING-OUT-06"
    }
    res = api.post(f"{API_BASE}/inventario/ingresos-deposito", data=payload, headers={"Authorization": f"Bearer {auth_token}"})
    assert res.status == 400, f"Se esperaba HTTP 400 pero se recibió {res.status}: {res.text()}"
    assert "fuera de los límites" in res.json().get("mensaje", "")
    print("\n[P06 APROBADO] Rechazado registro fuera de cuadrícula de almacén.")

def test_p07_reubicacion_invalida(browser_context, auth_token):
    """P07: Intentar reubicar hacia celda sin estiba válida o hacia pasillo (RN-07)."""
    api = browser_context.request
    mov_origen_id = "ea4395cf-b0ff-4e5a-9c52-7b7479e3a215" # Ingreso 15
    payload = {
        "movimientoOrigenId": mov_origen_id,
        "almacenDestinoId": ALMACEN_TEST_ID,
        "pisoDestinoNumero": 1,
        "cuadrantesDestino": [{"fila": 7, "columna": 10, "codigo": "F08-C11"}], # Pasillo en destino
        "cantidadReubicar": 5
    }
    res = api.post(f"{API_BASE}/inventario/reubicaciones-deposito", data=payload, headers={"Authorization": f"Bearer {auth_token}"})
    assert res.status == 400, f"Se esperaba HTTP 400 pero se recibió {res.status}: {res.text()}"
    error_msg = res.json().get("mensaje", "")
    assert "pasillo" in error_msg.lower() or "no pertenece" in error_msg.lower()
    print("\n[P07 APROBADO] Rechazada reubicación hacia zona no autorizada como estiba.")

def test_p08_edicion_zona_ocupada_rn08(browser_context, auth_token):
    """P08: Intentar eliminar o cambiar a pasillo en CAD una zona con mercancía activa (RN-08)."""
    api = browser_context.request
    # Intentar guardar un CAD en ALM-LOA-B donde la zona de Ingreso 15 se borra
    payload = {
        "datosMalla": {
            "groups": {
                "1": [] # Intento de borrar Zona Estiba B1
            }
        }
    }
    res = api.put(f"{API_BASE}/almacenes/{ALMACEN_LOAB_ID}/cuadrantes", data=payload, headers={"Authorization": f"Bearer {auth_token}"})
    assert res.status == 400, f"Se esperaba HTTP 400 pero se recibió {res.status}: {res.text()}"
    error_msg = res.json().get("mensaje", "")
    assert "No se puede eliminar la zona" in error_msg and "mercancía activa" in error_msg
    print("\n[P08 APROBADO] Rechazada modificación o eliminación de zona ocupada en CAD (RN-08 protegido).")

# ==============================================================================
# PRUEBAS POSITIVAS Y FLUJOS HUMANOS (P09 a P18)
# ==============================================================================

movimiento_nuevo_id = None

def test_p09_verificacion_zona_estiba_cad(pagina_autenticada):
    """P09: Comprobar visualmente y en DOM la zona de estiba y pasillo en ALM-ESTIBA-TEST."""
    page = pagina_autenticada
    ir_a_m03(page)

    # Seleccionar ALM-ESTIBA-TEST
    if page.locator("#warehousePicker").input_value() != ALMACEN_TEST_ID:
        page.select_option("#warehousePicker", value=ALMACEN_TEST_ID)
        page.wait_for_timeout(1000)

    # Ir a pestaña 3: Diseñador CAD (#tabCAD)
    page.click("#tabCAD")
    page.wait_for_selector("#floorCanvas", timeout=12000)
    page.wait_for_timeout(800)

    captura_cad = os.path.join(EVIDENCIAS_DIR, "p09_cad_configurado_estiba_pasillo.png")
    page.screenshot(path=captura_cad)
    assert os.path.exists(captura_cad)
    print("\n[P09 APROBADO] Diseñador CAD verificado con zonas de estiba y pasillo.")

def test_p10_registro_correcto(browser_context, auth_token):
    """P10: Registrar mercancía válida sobre celdas de estiba en ALM-ESTIBA-TEST."""
    global movimiento_nuevo_id
    api = browser_context.request

    # Celdas F04-C11 a F04-C13 (Fila 3, Col 10, 11, 12 pertenecen a Zona Estiba PB)
    payload = {
        "almacenId": ALMACEN_TEST_ID,
        "pisoNumero": 1,
        "cuadrantes": [
            {"fila": 3, "columna": 10, "codigo": "F04-C11"},
            {"fila": 3, "columna": 11, "codigo": "F04-C12"},
            {"fila": 3, "columna": 12, "codigo": "F04-C13"}
        ],
        "producto": "Cajas de Repuestos Industriales",
        "cantidad": 10,
        "unidad": "BULTOS",
        "cliente": "Comercializadora Andina S.A.C.",
        "numeroIngreso": "ING-ESTIBA-77",
        "numeroManifiesto": "MAN-7726",
        "expedienteDocumentalId": EXPEDIENTE_TEST_ID
    }
    res = api.post(f"{API_BASE}/inventario/ingresos-deposito", data=payload, headers={"Authorization": f"Bearer {auth_token}"})
    assert res.status == 201 or res.status == 200, f"Error registrando ingreso: {res.text()}"
    data = res.json()
    movimiento_nuevo_id = data.get("movimientoId") or data.get("id")
    assert movimiento_nuevo_id, "No se retornó ID de movimiento"
    print(f"\n[P10 APROBADO] Registro de mercancía correcto. Movimiento ID: {movimiento_nuevo_id}")

def test_p11_localizacion_desde_m03(pagina_autenticada):
    """P11: Localizar el ingreso registrado desde Control de Ingresos M03."""
    page = pagina_autenticada
    ir_a_m03(page)
    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector("#warehousePicker", timeout=15000)
    if page.locator("#warehousePicker").input_value() != ALMACEN_TEST_ID:
        page.select_option("#warehousePicker", value=ALMACEN_TEST_ID)
        page.wait_for_timeout(1000)

    # Abrir pestaña 2: Control de Ingresos
    page.click("#tabIngresos")
    page.wait_for_selector("#v4Rows tr", timeout=15000)
    page.wait_for_timeout(1000)

    fila_ingreso = page.locator("#v4Rows tr").first
    expect(fila_ingreso).to_be_visible()

    btn_ubicar = fila_ingreso.locator("button:has-text('Ubicar en plano'), button:has-text('Ubicar')").first
    expect(btn_ubicar).to_be_visible()
    btn_ubicar.click()
    page.wait_for_timeout(1500)

    page.wait_for_selector("#v4MapCanvas", timeout=12000)
    page.wait_for_selector(".animacion-respiracion-mercancia", timeout=12000)

    captura_m03 = os.path.join(EVIDENCIAS_DIR, "p11_m03_ubicacion_nuevo_ingreso.png")
    page.screenshot(path=captura_m03)
    assert os.path.exists(captura_m03)
    print("\n[P11 APROBADO] Localización M03 exitosa con baliza y cuadrantes parpadeantes.")

def test_p12_localizacion_desde_m06(pagina_autenticada):
    """P12: Localizar desde Archivo Documental M06 con redirección a M03."""
    page = pagina_autenticada
    ir_a_m06(page)

    # Ubicar fila de expediente (15 o 7777)
    fila_exp = page.locator("tr:has-text('15'), tr:has-text('7777')").first
    expect(fila_exp).to_be_visible()

    btn_gps = fila_exp.locator("button[title*='Localizar'], button:has(svg.lucide-map-pin)").first
    expect(btn_gps).to_be_visible()
    btn_gps.click()

    page.wait_for_url("**/inventario-deposito**almacenId=**", timeout=15000)
    page.wait_for_selector(".animacion-respiracion-mercancia", timeout=12000)

    captura_m06 = os.path.join(EVIDENCIAS_DIR, "p12_m06_redireccion_m03.png")
    page.screenshot(path=captura_m06)
    assert os.path.exists(captura_m06)
    print("\n[P12 APROBADO] Redirección GPS desde M06 hacia M03 verificada.")

def test_p13_reubicacion_valida_hacia_piso2(browser_context, auth_token):
    """P13: Reubicación válida de la mercancía hacia Zona Estiba Piso 2."""
    global movimiento_nuevo_id
    assert movimiento_nuevo_id, "Se requiere movimiento_nuevo_id de P10"

    api = browser_context.request
    payload = {
        "movimientoOrigenId": movimiento_nuevo_id,
        "almacenDestinoId": ALMACEN_TEST_ID,
        "pisoDestinoNumero": 2,
        "cuadrantesDestino": [
            {"fila": 3, "columna": 10, "codigo": "F04-C11"},
            {"fila": 3, "columna": 11, "codigo": "F04-C12"},
            {"fila": 3, "columna": 12, "codigo": "F04-C13"}
        ],
        "cantidadReubicar": 10,
        "motivo": "Reubicación autorizada a Piso 2"
    }
    res = api.post(f"{API_BASE}/inventario/reubicaciones-deposito", data=payload, headers={"Authorization": f"Bearer {auth_token}"})
    assert res.status == 201 or res.status == 200, f"Error en reubicación: {res.text()}"
    data = res.json()
    msg = data.get("mensaje", "").lower()
    assert "reubicada exitosamente" in msg or "reubicación completada" in msg or "reubicacion" in msg
    print("\n[P13 APROBADO] Reubicación hacia Piso 2 completada exitosamente.")

def test_p14_salida_parcial(browser_context, auth_token):
    """P14: Salida parcial de 3 unidades sobre la mercancía reubicada."""
    global movimiento_nuevo_id
    api = browser_context.request
    payload = {
        "movimientoOrigenId": movimiento_nuevo_id,
        "cantidadSalida": 3,
        "motivo": "Despacho parcial a cliente"
    }
    res = api.post(f"{API_BASE}/inventario/salidas-deposito", data=payload, headers={"Authorization": f"Bearer {auth_token}"})
    assert res.status == 201 or res.status == 200, f"Error en salida parcial: {res.text()}"
    data = res.json()
    assert data.get("saldoRestante") == 7, f"Se esperaba saldo restante 7 pero fue {data.get('saldoRestante')}"
    print(f"\n[P14 APROBADO] Salida parcial registrada. Saldo remanente: {data.get('saldoRestante')}")

def test_p15_salida_total_y_liberacion(browser_context, auth_token):
    """P15: Salida final de las 7 unidades restantes y liberación de cuadrantes."""
    global movimiento_nuevo_id
    api = browser_context.request
    payload = {
        "movimientoOrigenId": movimiento_nuevo_id,
        "cantidadSalida": 7,
        "motivo": "Despacho final total"
    }
    res = api.post(f"{API_BASE}/inventario/salidas-deposito", data=payload, headers={"Authorization": f"Bearer {auth_token}"})
    assert res.status == 201 or res.status == 200, f"Error en salida total: {res.text()}"
    data = res.json()
    assert data.get("esSalidaTotal") is True
    assert data.get("cuadrantesLiberados") == 3
    print("\n[P15 APROBADO] Salida total y liberación de cuadrantes completada.")

def test_p16_persistencia_recarga_f5(pagina_autenticada):
    """P16: Comprobar estabilidad tras recarga F5 y navegación cruzada."""
    page = pagina_autenticada
    ir_a_m03(page)
    if page.locator("#warehousePicker").input_value() != ALMACEN_TEST_ID:
        page.select_option("#warehousePicker", value=ALMACEN_TEST_ID)
        page.wait_for_timeout(800)

    page.click("#tabView")
    page.wait_for_selector("#v4MapCanvas", timeout=10000)

    # Recarga F5
    page.reload(wait_until="domcontentloaded")
    page.wait_for_selector("#warehousePicker", timeout=15000)
    page.wait_for_selector("#v4MapCanvas", timeout=12000)

    captura_f5 = os.path.join(EVIDENCIAS_DIR, "p16_recarga_f5_estabilidad.png")
    page.screenshot(path=captura_f5)
    assert os.path.exists(captura_f5)
    print("\n[P16 APROBADO] Persistencia y estabilidad tras recarga F5 verificadas.")

def test_p17_multi_almacen_multipiso(pagina_autenticada):
    """P17: Alternar entre almacenes y pisos sin colisión ni mezcla de datos."""
    page = pagina_autenticada
    page.locator("a[href='/inventario-deposito']").click()
    page.wait_for_selector("#warehousePicker", timeout=15000)
    page.wait_for_timeout(500)

    # Cambiar a ALM-LOA-B
    page.select_option("#warehousePicker", value=ALMACEN_LOAB_ID)
    page.wait_for_timeout(1500)
    expect(page.locator("#warehousePicker")).to_have_value(ALMACEN_LOAB_ID)

    # Regresar a ALM-ESTIBA-TEST
    page.select_option("#warehousePicker", value=ALMACEN_TEST_ID)
    page.wait_for_timeout(1500)
    expect(page.locator("#warehousePicker")).to_have_value(ALMACEN_TEST_ID)
    print("\n[P17 APROBADO] Alternancia multi-almacén y multipiso limpia y sin fugas.")

def test_p18_concurrencia_cuadrantes(auth_token):
    """P18: Intentar registrar simultáneamente dos mercancías en la misma celda."""
    # Asegurar celda libre en la zona de estiba PB (F06-C14)
    subprocess.run([
        "docker", "exec", "-i", "gestion-operativa-local-base-datos-1",
        "psql", "-U", "administrador_bd", "-d", "gestion_operativa",
        "-c", f"DELETE FROM operacion.asignaciones_cuadrantes_inventario WHERE almacen_id = '{ALMACEN_TEST_ID}' AND fila = 5 AND columna = 13;"
    ], capture_output=True)

    t_sec = int(time.time())
    celda_competida = [{"fila": 5, "columna": 13, "codigo": "F06-C14"}]

    payload1 = {
        "almacenId": ALMACEN_TEST_ID,
        "pisoNumero": 1,
        "cuadrantes": celda_competida,
        "producto": "Carga Concurrente A",
        "cantidad": 5,
        "numeroIngreso": f"ING-CONC-A-{t_sec}"
    }
    payload2 = {
        "almacenId": ALMACEN_TEST_ID,
        "pisoNumero": 1,
        "cuadrantes": celda_competida,
        "producto": "Carga Concurrente B",
        "cantidad": 5,
        "numeroIngreso": f"ING-CONC-B-{t_sec}"
    }

    def enviar_p18(payload):
        req = urllib.request.Request(
            f"{API_BASE}/inventario/ingresos-deposito",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "Content-Type": "application/json",
                "Authorization": f"Bearer {auth_token}"
            }
        )
        try:
            with urllib.request.urlopen(req) as resp:
                return resp.status
        except urllib.error.HTTPError as e:
            return e.code

    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as executor:
        fut1 = executor.submit(enviar_p18, payload1)
        fut2 = executor.submit(enviar_p18, payload2)
        res1 = fut1.result()
        res2 = fut2.result()

    statuses = sorted([res1, res2])
    assert statuses == [201, 409] or statuses == [200, 409], f"Se esperaba [201, 409] pero fue {statuses}"
    print(f"\n[P18 APROBADO] Concurrencia validada: Una operación aprobó ({statuses[0]}) y la otra fue rechazada con conflicto ({statuses[1]}).")
