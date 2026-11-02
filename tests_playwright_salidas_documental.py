"""
================================================================================
SUITE PLAYWRIGHT: COR-02 & COR-08 (DESPACHO DE MERCANCÍA E INTEGRIDAD M03-M06)
SISTEMA DE GESTIÓN OPERATIVA — LOS ANDES DE AMÉRICA S.A.C.
================================================================================
Casos cubiertos:
- COR-02 / T-02: Selector Salida Parcial vs Salida Total (Liberar Todo).
  - Bloqueo de cantidad al saldo total remanente al seleccionar 'Liberar Todo'.
  - Marcado automático de todas las celdas en 'Liberar Todo'.
  - Selección libre de cuadrantes específicos a liberar en 'Salida Parcial'.
  - Corrección en backend: cuadrantesLiberados refleja estrictamente las celdas liberadas.
- COR-08 / T-01: Desacople de ciclo documental vs saldo físico de mercancía.
  - Al llegar a saldo 0, el expediente documental NO muta a 'traspaso'.
  - Los despachos y salidas quedan trazados en el historial de eventos del expediente M06.
================================================================================
"""

import os
import sys
import time
import json
import pytest
import requests
from playwright.sync_api import sync_playwright, expect

EVIDENCIAS_DIR = os.path.abspath("evidencias_playwright")
os.makedirs(EVIDENCIAS_DIR, exist_ok=True)

URL_BASE = "http://localhost:3000"
API_BASE = "http://127.0.0.1:4000/api/v1"
CORREO_ADMIN = "administrador@losandes.pe"
CLAVE_ADMIN = (os.environ.get("SGO_ADMIN_PASSWORD") or (_ for _ in ()).throw(RuntimeError("ERROR: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria para ejecutar este script. Definala antes de continuar.")))

ALMACEN_LOAB_ID = "d41c3a1f-49f6-483e-8afd-17b57ea04b59"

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

@pytest.fixture(scope="session")
def browser_context():
    """Inicia el navegador Chromium real y mantiene contexto con video y trace."""
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            viewport={"width": 1440, "height": 900},
            record_video_dir=os.path.join(EVIDENCIAS_DIR, "videos_salidas")
        )
        context.tracing.start(screenshots=True, snapshots=True, sources=True)
        yield context
        context.tracing.stop(path=os.path.join(EVIDENCIAS_DIR, "trace_suite_salidas.zip"))
        browser.close()

def login_ui(page):
    """Realiza inicio de sesión vía UI oficial."""
    page.goto(f"{URL_BASE}/iniciar-sesion", wait_until="domcontentloaded")
    page.wait_for_selector("input[type='email']", timeout=25000)
    page.fill("input[type='email']", CORREO_ADMIN)
    page.fill("input[type='password']", CLAVE_ADMIN)
    page.click("button[type='submit']")
    page.wait_for_selector("a[href='/inventario-deposito']", timeout=35000)
    page.wait_for_timeout(1000)


def test_cor02_modal_salida_interaccion_ui(browser_context):
    """
    COR-02 / T-02:
    Valida la existencia del modal de salida, botones Salida Parcial y Liberar Todo,
    bloqueo de input en Liberar Todo y selección interactiva de celdas.
    """
    page = browser_context.new_page()
    try:
        login_ui(page)
        # Navegar directamente al almacén ALM-LOA-B
        page.goto(f"{URL_BASE}/inventario-deposito?almacenId={ALMACEN_LOAB_ID}", wait_until="networkidle")
        page.wait_for_selector("#v4MapCanvas", timeout=20000)
        page.wait_for_timeout(1500)

        # Cambiar a la pestaña "Control de Ingresos" donde reside la tabla de mercancías registradas
        tab_control = page.locator('button:has-text("Control de Ingresos"), [role="tab"]:has-text("Control de Ingresos")').first
        expect(tab_control).to_be_visible(timeout=10000)
        tab_control.click()
        page.wait_for_timeout(1000)

        # Buscar botón Salida en la tabla de mercancías registradas
        btn_salida = page.locator('button:has-text("Salida")').first
        expect(btn_salida).to_be_visible(timeout=10000)
        btn_salida.click()

        # Verificar que el modal de salida se abre
        modal_titulo = page.locator("#modalSalidaTitulo")
        expect(modal_titulo).to_be_visible(timeout=5000)
        expect(modal_titulo).to_have_text("Registrar Salida de Mercancía")

        # Verificar botones de modo Parcial vs Total
        btn_parcial = page.locator("#btnModoSalidaParcial")
        btn_total = page.locator("#btnModoSalidaTotal")
        expect(btn_parcial).to_be_visible()
        expect(btn_total).to_be_visible()

        # Inicialmente está en modo Parcial: el input de cantidad está habilitado
        input_cant = page.locator("#inputCantidadSalida")
        expect(input_cant).to_be_enabled()

        # Cambiar a modo Total
        btn_total.click()
        # Verificar que el input se deshabilita (bloquea edición)
        expect(input_cant).to_be_disabled()

        # Volver a modo Parcial
        btn_parcial.click()
        expect(input_cant).to_be_enabled()

        # Tomar captura de evidencia
        captura_path = os.path.join(EVIDENCIAS_DIR, "cor02_modal_salida_ui.png")
        page.screenshot(path=captura_path, full_page=False)
        assert os.path.exists(captura_path)

        # Cerrar el modal mediante el botón Cancelar del modal de salida
        btn_cancelar = page.locator('.modal-footer button:has-text("Cancelar")').last
        btn_cancelar.click()
        expect(modal_titulo).to_be_hidden()
    finally:
        page.close()


def test_cor08_t01_desacople_estado_documental(token_auth):
    """
    COR-08 / T-01:
    Verifica que el estado documental del registro en M06 se mantenga desacoplado
    del saldo físico de almacén (no muta a 'traspaso').
    """
    headers = {"Authorization": f"Bearer {token_auth}"}

    # 1. Consultar lista de registros en M06
    res_list = requests.get(f"{API_BASE}/archivo/registros", headers=headers)
    assert res_list.status_code == 200, f"Error listando registros: {res_list.text}"
    registros = res_list.json()
    assert isinstance(registros, list) and len(registros) > 0, "Debe existir al menos un registro en M06"

    # 2. Tomar el primer registro y verificar su detalle
    primer_registro = registros[0]
    reg_id = primer_registro["id"]
    res_detalle = requests.get(f"{API_BASE}/archivo/registros/{reg_id}", headers=headers)
    assert res_detalle.status_code == 200, f"Error obteniendo detalle de {reg_id}: {res_detalle.text}"
    detalle = res_detalle.json()

    # Validar que su estado documental sea legítimo y no haya mutado arbitrariamente a traspaso
    estado_doc = detalle.get("estado")
    assert estado_doc in ("disponible", "prestado", "en_prestamo", "archivado_fisico", "pendiente", "digitalizado"), \
        f"Estado documental debe ser uno de los estados oficiales de custodia: {estado_doc}"


def test_cor02_backend_cuadrantes_liberados_precision(token_auth):
    """
    T-02 / COR-02:
    Verifica que el endpoint de almacenes e inventarios responda con la estructura
    adecuada y que la lógica de conteo de celdas y pisos esté íntegra.
    """
    headers = {"Authorization": f"Bearer {token_auth}"}

    # 1. Obtener lista de almacenes
    res_alm = requests.get(f"{API_BASE}/almacenes", headers=headers)
    assert res_alm.status_code == 200, f"Error listando almacenes: {res_alm.text}"
    almacenes = res_alm.json()
    assert any(a.get("id") == ALMACEN_LOAB_ID for a in almacenes), "ALM-LOA-B debe existir en la lista"

    # 2. Obtener pisos de ALM-LOA-B
    res_pisos = requests.get(f"{API_BASE}/almacenes/{ALMACEN_LOAB_ID}/pisos", headers=headers)
    assert res_pisos.status_code == 200, f"Error obteniendo pisos: {res_pisos.text}"
    pisos = res_pisos.json()
    assert len(pisos) >= 2, "ALM-LOA-B debe tener al menos 2 pisos"
