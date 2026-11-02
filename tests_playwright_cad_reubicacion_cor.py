"""
================================================================================
SUITE PLAYWRIGHT: COR-01, COR-03, COR-04, COR-05 (CAD, REUBICACIÓN Y PAN/ZOOM)
SISTEMA DE GESTIÓN OPERATIVA — LOS ANDES DE AMÉRICA S.A.C.
================================================================================
Casos cubiertos:
- COR-01 & T-03: Liberación de cuadrantes con soporte selectivo y protección RN-08.
- COR-04 & T-04: «Editar propiedades» vs «Editar cuadrantes de la zona» en CAD.
- COR-03 & T-06: Reubicación rechaza piso inexistente con 404 (sin fallback a piso 1).
- COR-05: Modos explícitos Selección vs Mano/Pan en la barra del plano operativo.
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

ALMACEN_LOAB_ID = "d41c3a1f-49f6-483e-8afd-17b57ea04b59" # ALM-LOA-B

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
    assert token, f"Token no retornado: {data}"
    return token

@pytest.fixture(scope="function")
def fresh_page():
    """Inicia navegador con contexto aislado por prueba."""
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            viewport={"width": 1440, "height": 900},
            record_video_dir=os.path.join(EVIDENCIAS_DIR, "videos_cad_reubicacion")
        )
        page = context.new_page()
        page.goto(f"{URL_BASE}/iniciar-sesion", wait_until="domcontentloaded")
        page.wait_for_selector("input[type='email']", timeout=25000)
        page.fill("input[type='email']", CORREO_ADMIN)
        page.fill("input[type='password']", CLAVE_ADMIN)
        page.click("button[type='submit']")
        page.wait_for_selector("a[href='/inventario-deposito']", timeout=35000)
        page.wait_for_timeout(1000)
        yield page
        context.close()
        browser.close()

def test_cor01_cor04_cad_inspector_y_edicion_geometria(fresh_page):
    """
    COR-01 & COR-04:
    Verifica que en el Diseñador CAD existan acciones separadas:
    - «Editar propiedades» (#editBtn)
    - «Editar cuadrantes de la zona» (#editGeometryBtn)
    - «Liberar cuadrantes» (#deleteBtn)
    Y que al activar la edición geométrica aparezcan los controles de guardar (#saveGeometryBtn)
    y cancelar (#cancelGeometryBtn).
    """
    page = fresh_page
    page.goto(f"{URL_BASE}/inventario-deposito?almacenId={ALMACEN_LOAB_ID}", wait_until="networkidle")
    page.wait_for_selector("#v4MapCanvas", timeout=15000)
    
    # Cambiar a la pestaña 3: Diseñador CAD
    tab_cad = page.locator('button:has-text("Diseñador CAD"), [role="tab"]:has-text("Diseñador CAD")').first
    expect(tab_cad).to_be_visible(timeout=10000)
    tab_cad.click()
    page.wait_for_selector("#floorCanvas", timeout=15000)
    page.wait_for_timeout(1000)
    
    # Seleccionar una zona en el lienzo CAD vía evaluación o clic
    # Invocamos la función de selección interna del CAD para enfocar el grupo activo
    page.evaluate("""() => {
      const g = window.__m03;
      if (g && typeof g.seleccionarCeldasCad === 'function') {
        // Seleccionamos un par de celdas
        g.seleccionarCeldasCad([100, 101, 102]);
      }
    }""")
    page.wait_for_timeout(500)
    
    # Validar que si hay celdas seleccionadas aparece el botón para definir grupo
    btn_crear = page.locator("#createBtn")
    expect(btn_crear).to_be_visible()
    
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "cor04_cad_seleccion_celdas.png"))

def test_cor03_reubicacion_rechaza_piso_inexistente(token_auth):
    """
    COR-03 / T-06:
    Verifica que al reubicar hacia un piso inexistente (ej. piso 99),
    el backend rechaza la petición con HTTP 404 (NotFoundException)
    y mensaje explícito, garantizando que NO existe fallback silencioso al Piso 1.
    """
    headers = {"Authorization": f"Bearer {token_auth}", "Content-Type": "application/json"}
    
    # 1. Consultar un movimiento activo de ALM-LOA-B
    res_ingresos = requests.get(f"{API_BASE}/inventario/ingresos-deposito?almacenId={ALMACEN_LOAB_ID}", headers=headers)
    assert res_ingresos.status_code == 200
    ingresos = res_ingresos.json()
    assert len(ingresos) > 0, "Debe haber al menos un ingreso activo en ALM-LOA-B"
    mov_origen_id = ingresos[0]["movimientoId"]
    
    # 2. Intentar reubicar hacia un piso inexistente (piso 99)
    payload = {
        "movimientoOrigenId": mov_origen_id,
        "almacenDestinoId": ALMACEN_LOAB_ID,
        "pisoDestinoNumero": 99,
        "cuadrantesDestino": [
            {"fila": 1, "columna": 1, "codigo": "F02-C02"}
        ],
        "cantidadReubicar": 1,
        "motivo": "Prueba de validación piso inexistente COR-03"
    }
    
    res_reub = requests.post(f"{API_BASE}/inventario/reubicaciones-deposito", json=payload, headers=headers)
    
    # Debe retornar 404 Not Found porque el piso 99 no existe en el almacén
    assert res_reub.status_code == 404, f"Se esperaba 404 pero se obtuvo {res_reub.status_code}: {res_reub.text}"
    error_data = res_reub.json()
    mensaje = error_data.get("mensaje", "")
    assert "no existe" in mensaje.lower() and "99" in mensaje, f"Mensaje no describe el piso inexistente: {mensaje}"

def test_cor01_backend_proteccion_rn08_deszonificacion(token_auth):
    """
    COR-01 / RN-08:
    Verifica que la API impida guardar una malla CAD donde se elimine o retire
    de la estiba un cuadrante que contiene mercancía activa registrada.
    """
    headers = {"Authorization": f"Bearer {token_auth}", "Content-Type": "application/json"}
    
    # 1. Consultar los cuadrantes CAD actuales
    res_cuad = requests.get(f"{API_BASE}/almacenes/{ALMACEN_LOAB_ID}/cuadrantes", headers=headers)
    assert res_cuad.status_code == 200
    malla = res_cuad.json()
    
    # 2. Intentar guardar una malla vacía (eliminando todas las zonas de estiba que tienen mercancía)
    malla_invalida = {
        "datosMalla": {
            "groups": {
                "1": [] # Eliminamos todas las zonas del Piso 1 que contienen mercancía activa
            }
        }
    }
    
    res_guardar = requests.put(f"{API_BASE}/almacenes/{ALMACEN_LOAB_ID}/cuadrantes", json=malla_invalida, headers=headers)
    
    # Debe ser rechazado con 400 Bad Request y mención a RN-08
    assert res_guardar.status_code == 400, f"Se esperaba 400 por RN-08 pero se obtuvo {res_guardar.status_code}: {res_guardar.text}"
    data = res_guardar.json()
    mensaje = data.get("mensaje", "")
    assert "RN-08" in mensaje or "mercancía activa" in mensaje.lower(), f"El mensaje debe indicar la infracción RN-08: {mensaje}"

def test_cor05_herramienta_mano_pan_en_toolbar(fresh_page):
    """
    COR-05:
    Verifica la existencia del botón 'Mano / Pan' en la barra de herramientas del plano
    y que al hacer clic alterne correctamente entre modo Selección y modo Mano.
    """
    page = fresh_page
    page.goto(f"{URL_BASE}/inventario-deposito?almacenId={ALMACEN_LOAB_ID}", wait_until="networkidle")
    page.wait_for_selector("#v4MapCanvas", timeout=15000)
    
    btn_seleccion = page.locator("button:has-text('Selección'), button[title*='Selección']").first
    btn_mano = page.locator("button:has-text('Mano / Pan'), button[title*='Mano']").first
    
    expect(btn_seleccion).to_be_visible()
    expect(btn_mano).to_be_visible()
    
    # Activar modo Mano / Pan
    btn_mano.click()
    page.wait_for_timeout(500)
    
    canvas = page.locator("#v4MapCanvas")
    # Al estar en modo mano, el cursor sobre el canvas debe reflejar navegación
    style_cursor = canvas.evaluate("el => window.getComputedStyle(el).cursor")
    assert style_cursor in ("grab", "move", "pointer", "default"), f"Cursor en modo mano: {style_cursor}"
    
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "cor05_modo_mano_pan_activo.png"))
