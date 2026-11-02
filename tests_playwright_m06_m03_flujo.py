"""
================================================================================
SUITE PLAYWRIGHT: COR-11 & COR-12 (VÍNCULO M06-M03 Y ALMACÉN RELACIONADO)
SISTEMA DE GESTIÓN OPERATIVA — LOS ANDES DE AMÉRICA S.A.C.
================================================================================
Casos cubiertos:
- COR-11: En M06, «Almacén relacionado» inicia en blanco / disabled en la creación,
  indicando que se asigna exclusivamente al ubicar físicamente la mercancía en M03.
- COR-12: En M06, las filas «Sin ubicación en depósito» muestran botón que navega a M03
  con parámetros (?modo=asignar&expedienteId=...&ingreso=...).
- M03: Al recibir ?modo=asignar, activa la pestaña operativa y precarga el expediente
  para su estiba y asignación de cuadrantes.
================================================================================
"""

import os
import sys
import time
import pytest
import requests
from playwright.sync_api import sync_playwright, expect

EVIDENCIAS_DIR = os.path.abspath("evidencias_playwright")
os.makedirs(EVIDENCIAS_DIR, exist_ok=True)

URL_BASE = "http://localhost:3000"
API_BASE = "http://127.0.0.1:4000/api/v1"
CORREO_ADMIN = "administrador@losandes.pe"
CLAVE_ADMIN = (os.environ.get("SGO_ADMIN_PASSWORD") or (_ for _ in ()).throw(RuntimeError("ERROR: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria para ejecutar este script. Definala antes de continuar.")))

@pytest.fixture(scope="session")
def token_auth():
    """Obtiene token JWT real del administrador."""
    res = requests.post(f"{API_BASE}/autenticacion/iniciar-sesion", json={
        "correo": CORREO_ADMIN,
        "contrasena": CLAVE_ADMIN
    }, timeout=10)
    assert res.status_code in (200, 201), f"Error autenticando: {res.text}"
    data = res.json()
    token = data.get("token") or data.get("access_token") or data.get("tokenAcceso")
    assert token, f"Token no retornado por el API: {data}"
    return token

@pytest.fixture(scope="function")
def fresh_page():
    """Inicia navegador con contexto aislado por prueba."""
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            viewport={"width": 1440, "height": 900},
            record_video_dir=os.path.join(EVIDENCIAS_DIR, "videos_m06_m03")
        )
        page = context.new_page()
        # Iniciar sesión
        page.goto(f"{URL_BASE}/iniciar-sesion", wait_until="domcontentloaded")
        page.wait_for_selector("input[type='email']", timeout=25000)
        page.fill("input[type='email']", CORREO_ADMIN)
        page.fill("input[type='password']", CLAVE_ADMIN)
        page.click("button[type='submit']")
        page.wait_for_selector("a[href='/archivo-documental'], a[href='/inventario-deposito']", timeout=35000)
        page.wait_for_timeout(1000)
        yield page
        context.close()
        browser.close()

def test_cor11_modal_creacion_almacen_deshabilitado(fresh_page):
    """
    COR-11: Verificar que en el modal de nuevo expediente de M06, el campo
    «Almacén relacionado» está deshabilitado / solo lectura con el aviso correspondiente.
    """
    page = fresh_page
    page.goto(f"{URL_BASE}/archivo-documental", wait_until="networkidle")
    
    # Abrir modal de nuevo expediente
    btn_nuevo = page.locator("button:has-text('Nuevo Expediente'), #btnNuevoExpediente").first
    expect(btn_nuevo).to_be_visible(timeout=10000)
    btn_nuevo.click()
    page.wait_for_timeout(600)
    
    # Validar que el select de almacén está deshabilitado
    select_alm = page.locator("#selectAlmacenExpediente, select[title*='almacén se asigna físicamente']")
    expect(select_alm).to_be_visible()
    expect(select_alm).to_be_disabled()
    
    # Validar texto descriptivo
    texto_ayuda = page.locator("text=El almacén y cuadrantes se asignan en M03")
    expect(texto_ayuda).to_be_visible()
    
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "cor11_almacen_deshabilitado.png"))

def test_cor12_sin_ubicacion_navega_a_m03_modo_asignar(fresh_page, token_auth):
    """
    COR-12: En M06, pulsar «Sin ubicación en depósito» abre M03 con ?modo=asignar
    y precarga el expediente en la pestaña de visualización y asignación sobre el plano.
    """
    page = fresh_page
    # 1. Crear un expediente de prueba sin ubicación física
    doc_num = f"EXP-COR12-{int(time.time())}"
    headers = {"Authorization": f"Bearer {token_auth}", "Content-Type": "application/json"}
    payload = {
        "tipoMovimiento": "ingreso",
        "numeroDocumento": doc_num,
        "anio": 2026,
        "clienteNombre": "IMPORTADORA ANDINA TEST SAC",
        "procedencia": "TEXTILES Y ALGODÓN 50 BULTOS",
        "lugar": "PUERTO CALLAO",
        "fechaDocumento": "2026-10-28",
        "numeroParte": 1,
        "totalPartes": 1,
        "estado": "archivado_fisico",
        "ubicacionFisica": "COMENTARL ARCHIVO ESTANTE 2"
    }
    res_crear = requests.post(f"{API_BASE}/archivo/expedientes-documentales", json=payload, headers=headers)
    assert res_crear.status_code in (200, 201), f"Error creando expediente: {res_crear.text}"
    exp_creado = res_crear.json()
    exp_id = exp_creado.get("id")
    assert exp_id, "No se generó ID para el expediente"
    
    # 2. Navegar a M06 y buscar el expediente recién creado
    page.goto(f"{URL_BASE}/archivo-documental", wait_until="networkidle")
    
    input_busqueda = page.locator("input[placeholder*='Buscar por N°']").first
    if input_busqueda.is_visible():
        input_busqueda.fill(doc_num)
        page.keyboard.press("Enter")
        page.wait_for_timeout(1000)
    
    # 3. Localizar el botón de 'Sin ubicación'
    btn_ubicar = page.locator(f"button[id^='btnUbicar_{exp_id}'], button[title*='Sin ubicación física']").first
    expect(btn_ubicar).to_be_visible(timeout=10000)
    
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "cor12_boton_sin_ubicacion_m06.png"))
    
    # 4. Pulsar el botón de ubicar y validar navegación a M03 con ?modo=asignar
    btn_ubicar.click()
    page.wait_for_url("**/inventario-deposito?modo=asignar**", timeout=15000)
    page.wait_for_load_state("networkidle")
    page.wait_for_timeout(1000)
    
    # 5. En M03, verificar que los campos de asignación tengan los datos precargados del expediente
    input_doc = page.locator("input[placeholder*='0501/26']").first
    expect(input_doc).to_have_value(doc_num, timeout=10000)
    
    input_cliente = page.locator("input[placeholder*='Nombre o razón social']").first
    expect(input_cliente).to_have_value("IMPORTADORA ANDINA TEST SAC", timeout=10000)
    
    input_prod = page.locator("input[placeholder*='Descripción de mercancía']").first
    expect(input_prod).to_have_value("TEXTILES Y ALGODÓN 50 BULTOS", timeout=10000)
    
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "cor12_m03_modo_asignar_precargado.png"))
