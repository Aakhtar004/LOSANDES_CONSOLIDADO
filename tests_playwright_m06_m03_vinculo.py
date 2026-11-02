"""
Suite Playwright Chromium para la Fase 3:
Vínculo M06 Documental - M03 Depósito e Inventario:
- COR-11: Almacén relacionado inicia vacío y de sólo lectura en alta de M06.
- COR-12: Expedientes sin ubicación física abren M03 en modo=asignar sin errores ni bloqueos.
- COR-13: Acción de baja documental renombrada a 'Archivar expediente / Baja documental'.
- COR-07 / COR-09: Columna Parte simplificada y tabla compacta.
"""

import os
import sys
import time
import pytest
from playwright.sync_api import sync_playwright, expect

URL_BASE = "http://localhost:3000"
EVIDENCIAS_DIR = os.path.abspath("evidencias_playwright")
os.makedirs(EVIDENCIAS_DIR, exist_ok=True)

CORREO_ADMIN = "administrador@losandes.pe"
CLAVE_ADMIN = (os.environ.get("SGO_ADMIN_PASSWORD") or (_ for _ in ()).throw(RuntimeError("ERROR: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria para ejecutar este script. Definala antes de continuar.")))

@pytest.fixture(scope="session")
def browser_instance():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        yield browser
        browser.close()

def login_ui(page):
    page.goto(f"{URL_BASE}/iniciar-sesion", wait_until="domcontentloaded")
    page.wait_for_selector("input[type='email']", timeout=25000)
    page.fill("input[type='email']", CORREO_ADMIN)
    page.fill("input[type='password']", CLAVE_ADMIN)
    page.click("button[type='submit']")
    page.wait_for_selector("a[href='/inventario-deposito'], a[href='/archivo-documental']", timeout=35000)
    page.wait_for_timeout(1000)

def test_cor11_almacen_vacio_y_deshabilitado_en_alta(browser_instance):
    """
    COR-11:
    Al registrar un nuevo expediente documental en M06, el campo Almacén Relacionado
    debe inicializarse vacío ('') y deshabilitado (read-only), indicando que
    la asignación física se efectúa exclusivamente en M03.
    """
    context = browser_instance.new_context(viewport={"width": 1440, "height": 900})
    page = context.new_page()
    try:
        login_ui(page)
        page.goto(f"{URL_BASE}/archivo-documental", wait_until="networkidle")
        page.wait_for_timeout(1500)

        # Abrir modal de nuevo expediente
        btn_nuevo = page.locator('button:has-text("Nuevo Expediente"), button:has-text("Registrar primer expediente")').first
        expect(btn_nuevo).to_be_visible(timeout=10000)
        btn_nuevo.click()
        page.wait_for_timeout(800)

        # Localizar el selector de Almacén Relacionado
        select_alm = page.locator('select:has-text("Sin asignar (se define en Depósito M03)")')
        expect(select_alm).to_be_visible(timeout=5000)
        # Debe estar deshabilitado
        expect(select_alm).to_be_disabled()
        # El valor seleccionado debe ser vacío ("")
        assert select_alm.input_value() == ""

        # Verificar la nota explicativa
        nota = page.locator('text=El almacén y cuadrantes se asignan en M03 (Depósito) al ubicar la mercancía.')
        expect(nota).to_be_visible()

        # Tomar captura de evidencia
        captura = os.path.join(EVIDENCIAS_DIR, "cor11_almacen_read_only_m06.png")
        page.screenshot(path=captura)
        assert os.path.exists(captura)

        # Cerrar modal
        btn_cancelar = page.locator('button:has-text("Cancelar")').last
        btn_cancelar.click()
        page.wait_for_timeout(500)
    finally:
        page.close()
        context.close()

def test_cor07_cor09_tabla_compacta_sin_columna_parte_aislada(browser_instance):
    """
    COR-07 & COR-09:
    La tabla principal de M06 no debe tener una columna 'Parte' independiente que ocupe espacio,
    sino que muestra la parte formateada de manera compacta.
    """
    context = browser_instance.new_context(viewport={"width": 1440, "height": 900})
    page = context.new_page()
    try:
        login_ui(page)
        page.goto(f"{URL_BASE}/archivo-documental", wait_until="networkidle")
        page.wait_for_timeout(1500)

        # Verificar los encabezados de la tabla
        headers = page.locator('thead tr th').all_text_contents()
        headers_limpios = [h.strip().upper() for h in headers]
        
        # 'PARTE' no debe ser una columna independiente en el thead
        assert "PARTE" not in headers_limpios, f"La columna PARTE aislada sigue presente en headers: {headers_limpios}"

        # Tomar captura
        captura = os.path.join(EVIDENCIAS_DIR, "cor07_tabla_m06_compacta.png")
        page.screenshot(path=captura)
        assert os.path.exists(captura)
    finally:
        page.close()
        context.close()

def test_cor12_navegacion_modo_asignar_desde_m06(browser_instance):
    """
    COR-12:
    Cuando un expediente no tiene ubicación física en depósito, al pulsar el icono/botón
    de ubicación, debe abrir M03 con ?modo=asignar&expedienteId=UUID sin emitir errores rojos,
    cargando M03 en modo asignación con datos pre-completados.
    """
    context = browser_instance.new_context(viewport={"width": 1440, "height": 900})
    page = context.new_page()
    try:
        login_ui(page)
        page.goto(f"{URL_BASE}/archivo-documental", wait_until="networkidle")
        page.wait_for_timeout(1500)

        # Buscar un botón de ubicación de depósito en la tabla
        btn_ubicar = page.locator('button[title*="Sin ubicación física en depósito"], button[title*="Asignar en Depósito"], button[title*="asignar cuadrantes"]').first
        expect(btn_ubicar).to_be_visible(timeout=10000)
        btn_ubicar.click()

        # Debe navegar a /inventario-deposito con modo=asignar
        page.wait_for_url(lambda u: "inventario-deposito" in u and "modo=asignar" in u, timeout=15000)
        page.wait_for_selector("#v4MapCanvas", timeout=20000)
        page.wait_for_timeout(1500)

        # Verificar que estamos en la pestaña 1 (Plano y Cuadrantes)
        expect(page.locator("#v4MapCanvas")).to_be_visible()

        # Verificar que el formulario de ingreso tiene pre-cargado el número de expediente
        input_ingreso = page.locator('input[placeholder*="Ej: ING-"], input[id*="Ingreso"]').first
        val_ingreso = input_ingreso.input_value()
        assert len(val_ingreso) > 0, "El campo de número de ingreso debe estar pre-completado"

        # Tomar captura de evidencia
        captura = os.path.join(EVIDENCIAS_DIR, "cor12_m03_modo_asignar_precargado.png")
        page.screenshot(path=captura)
        assert os.path.exists(captura)
    finally:
        page.close()
        context.close()

def test_cor13_archivar_expediente_baja_documental_ui(browser_instance):
    """
    COR-13:
    La acción de baja en M06 debe titularse 'Archivar Expediente / Dar de Baja'
    y 'Confirmar Archivo / Baja', distinguiendo la baja documental del archivo físico activo.
    """
    context = browser_instance.new_context(viewport={"width": 1440, "height": 900})
    page = context.new_page()
    try:
        login_ui(page)
        page.goto(f"{URL_BASE}/archivo-documental", wait_until="networkidle")
        page.wait_for_timeout(1500)

        # Localizar el botón de archivar/eliminar en la última fila
        btn_archivar = page.locator('button[title*="Archivar expediente"], button:has-text("Archivar")').first
        expect(btn_archivar).to_be_visible(timeout=10000)
        btn_archivar.click()
        page.wait_for_timeout(800)

        # Verificar título del modal
        modal_titulo = page.locator('h3:has-text("Archivar Expediente / Dar de Baja")')
        expect(modal_titulo).to_be_visible(timeout=5000)

        # Verificar botón de confirmación
        btn_confirmar = page.locator('button:has-text("Confirmar Archivo / Baja")')
        expect(btn_confirmar).to_be_visible()

        # Tomar captura
        captura = os.path.join(EVIDENCIAS_DIR, "cor13_modal_archivar_baja.png")
        page.screenshot(path=captura)
        assert os.path.exists(captura)

        # Cancelar modal
        btn_cancelar = page.locator('button:has-text("Cancelar")').last
        btn_cancelar.click()
    finally:
        page.close()
        context.close()
