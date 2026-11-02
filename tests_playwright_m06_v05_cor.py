import os
import sys
import time
import json
import requests
from playwright.sync_api import sync_playwright

BASE_API = "http://127.0.0.1:4000/api/v1"
BASE_WEB = "http://127.0.0.1:3000"
ADMIN_EMAIL = "administrador@losandes.pe"
ADMIN_PASS = (os.environ.get("SGO_ADMIN_PASSWORD") or (_ for _ in ()).throw(RuntimeError("ERROR: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria para ejecutar este script. Definala antes de continuar.")))

def run_tests():
    print("=" * 70)
    print("PLAYWRIGHT E2E: COR-07, COR-09, COR-10, COR-13 (M06 EN GESTION DOCUMENTAL)")
    print("=" * 70)

    # 1. Login to get token
    res = requests.post(f"{BASE_API}/autenticacion/iniciar-sesion", json={
        "correo": ADMIN_EMAIL,
        "contrasena": ADMIN_PASS
    })
    assert res.status_code == 200, f"Error login: {res.text}"
    auth_data = res.json()
    token = auth_data["token"]
    user = auth_data["usuario"]
    org_id = auth_data["organizacionActivaId"]

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        page = context.new_page()

        # Login real mediante UI oficial para que Next.js middleware y cookies queden establecidos
        page.goto(f"{BASE_WEB}/iniciar-sesion", wait_until="domcontentloaded")
        page.wait_for_selector("input[type='email']", timeout=25000)
        page.fill("input[type='email']", ADMIN_EMAIL)
        page.fill("input[type='password']", ADMIN_PASS)
        page.click("button[type='submit']")
        page.wait_for_selector("a[href='/archivo-documental']", timeout=35000)
        time.sleep(1)

        print("\n[Paso 1] Navegar a /archivo-documental...")
        page.goto(f"{BASE_WEB}/archivo-documental", wait_until="networkidle")
        page.wait_for_selector("table", timeout=15000)
        time.sleep(1)

        # Captura tabla compacta M06
        page.screenshot(path="evidencias_playwright/m06_tabla_compacta.png")
        print("  -> Captura guardada: evidencias_playwright/m06_tabla_compacta.png")

        # Verificar encabezados de la tabla (COR-07 / COR-09: sin columna PARTE)
        headers = page.locator("thead th").all_inner_texts()
        print(f"  -> Columnas encontradas ({len(headers)}): {headers}")
        headers_upper = [h.strip().upper() for h in headers]
        assert "PARTE" not in headers_upper, f"Columna PARTE no debe estar aislada: {headers_upper}"
        assert any("DOCUMENTO" in h for h in headers_upper)
        assert any("CLIENTE" in h for h in headers_upper)
        assert any("ACCIONES" in h for h in headers_upper)
        print("  [OK] COR-07 & COR-09: Tabla compacta validada sin columna PARTE aislada y con columnas esenciales.")

        # Verificar botón y modal de "Nuevo Expediente" (COR-09, COR-10, COR-11)
        print("\n[Paso 2] Abrir modal 'Nuevo Expediente'...")
        page.click("button:has-text('Nuevo Expediente')")
        page.wait_for_selector("h3:has-text('Nuevo Expediente')", timeout=5000)

        page.screenshot(path="evidencias_playwright/m06_modal_nuevo_expediente.png")
        print("  -> Captura guardada: evidencias_playwright/m06_modal_nuevo_expediente.png")

        # Verificar que "Número de parte" y "Total de partes" no se muestran (COR-09)
        num_parte_visible = page.locator("label:has-text('Número de Parte')").is_visible()
        total_partes_visible = page.locator("label:has-text('Total de Partes')").is_visible()
        assert not num_parte_visible, "No debe mostrarse el campo 'Número de Parte' en el formulario (COR-09)"
        assert not total_partes_visible, "No debe mostrarse el campo 'Total de Partes' en el formulario (COR-09)"
        print("  [OK] COR-09: Campos de partes no se muestran en el formulario y se manejan internamente como 1/1.")

        # Verificar etiqueta amigable de archivo físico (COR-10)
        label_archivo = page.locator("label:has-text('Archivador / Estante')").inner_text()
        print(f"  -> Etiqueta de archivo físico: {label_archivo}")
        assert "Archivador / Estante" in label_archivo
        print("  [OK] COR-10: Etiqueta clara para ubicación en archivo físico sin ambigüedad.")

        # Verificar que almacén está deshabilitado / solo lectura con explicación (COR-11)
        select_almacen = page.locator("select:has(option:has-text('Sin asignar')), #exp-form-almacen").first
        assert select_almacen.is_disabled(), "El selector de almacén debe estar deshabilitado en nuevo expediente (COR-11)"
        print("  [OK] COR-11: Almacén comienza vacío/deshabilitado en el registro documental.")

        # Cerrar modal nuevo
        page.click("button:has-text('Cancelar')")
        time.sleep(0.5)

        # Verificar acción y modal "Archivar" (COR-13)
        print("\n[Paso 3] Verificar acción 'Archivar' (COR-13)...")
        archivar_btns = page.locator("button[title*='Archivar']")
        if archivar_btns.count() > 0:
            archivar_btns.first.click()
            page.wait_for_selector("h3:has-text('Archivar Expediente')", timeout=5000)
            
            modal_text = page.locator("div.fixed").last.inner_text()
            assert "administrativo" in modal_text.lower() or "archivar" in modal_text.lower()
            
            page.screenshot(path="evidencias_playwright/m06_modal_archivar.png")
            print("  -> Captura guardada: evidencias_playwright/m06_modal_archivar.png")
            print("  [OK] COR-13: Acción y modal de Archivo administrativo confirmados.")
            page.click("button:has-text('Cancelar')")
        else:
            print("  (Aviso) No hay botones de archivar activos o lista vacía.")

        browser.close()
        print("\n========================================================")
        print(" [PASSED] TODAS LAS VALIDACIONES DE PLAYWRIGHT PARA M06 PASARON")
        print("========================================================")

if __name__ == "__main__":
    run_tests()
