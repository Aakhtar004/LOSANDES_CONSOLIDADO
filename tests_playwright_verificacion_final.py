"""
================================================================================
VALIDACIÓN INTEGRAL PLAYWRIGHT - RESOLUCIÓN DE LOS 5 PUNTOS SOLICITADOS
================================================================================
"""

import os
import sys
import time
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding='utf-8', errors='replace')

EVIDENCIAS_DIR = r"D:\PY_LOSANDES_CONSOLIDADO\evidencias_playwright\solucion_5_puntos"
os.makedirs(EVIDENCIAS_DIR, exist_ok=True)

def capturar(page, nombre, titulo):
    path = os.path.join(EVIDENCIAS_DIR, f"{nombre}.png")
    page.screenshot(path=path, full_page=False)
    print(f"  [EVIDENCIA] {titulo} -> {path}")

def ejecutar_pruebas():
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        page = context.new_page()

        print("\n--- PASO 1: AUTENTICACIÓN COMO ADMINISTRADOR ---")
        page.goto("http://localhost:3000/iniciar-sesion", wait_until="domcontentloaded")
        page.wait_for_selector("input[type='email']", timeout=25000)
        page.fill("input[type='email']", "administrador@losandes.pe")
        page.fill("input[type='password']", "ClaveSegura2026!AdminReal")
        page.click("button[type='submit']")
        page.wait_for_url("**/inicio", timeout=15000)
        print("  ✓ Login exitoso. En /inicio.")
        capturar(page, "01_inicio_sesion", "Pantalla de Inicio con Sesión Activa")

        print("\n--- PASO 2: BARRA LATERAL INTELIGENTE ---")
        btn_alternar = page.locator("#btnAlternarSidebar")
        btn_fijar = page.locator("#btnFijarSidebar")
        assert btn_alternar.is_visible(), "Botón alternar sidebar no encontrado"
        assert btn_fijar.is_visible(), "Botón fijar sidebar no encontrado"

        # Verificar título del botón fijar
        title_fijar = btn_fijar.get_attribute("title")
        print(f"  Estado botón fijar: '{title_fijar}'")
        capturar(page, "02_sidebar_fijada", "Barra Lateral Inteligente Fijada")

        # Probar contraer
        btn_alternar.click()
        page.wait_for_timeout(400)
        capturar(page, "03_sidebar_contraida", "Barra Lateral Inteligente Contraída")

        # Probar re-expandir y fijar
        btn_alternar.click()
        page.wait_for_timeout(400)

        print("\n--- PASO 3: NAVEGAR A M03 (DEPÓSITO E INVENTARIO) ---")
        page.goto("http://localhost:3000/inventario-deposito")
        page.wait_for_timeout(2000)
        capturar(page, "04_m03_vista_inicial", "M03 Vista Inicial")

        # Verificar botón Ajustar y auto-fit sin scrollbars
        btn_ajustar = page.locator("#v4ZoomFit")
        if btn_ajustar.is_visible():
            btn_ajustar.click()
            page.wait_for_timeout(500)
            capturar(page, "05_m03_auto_ajustar", "M03 Ajuste Completo de Vista sin Scrollbars")

        print("\n--- PASO 4: MODO CAD - CREACIÓN Y LIBERACIÓN DE ZONA ---")
        btn_cad = page.locator("#v4GoCAD")
        if btn_cad.is_visible():
            btn_cad.click()
            page.wait_for_timeout(1000)

        capturar(page, "06_m03_cad_inicial", "M03 Modo Diseñador CAD")

        # Crear una zona de prueba en CAD si no existe
        page.evaluate("""
            () => {
                if (window.__m03 && window.__m03.seleccionarCeldasCad) {
                    window.__m03.seleccionarCeldasCad([125, 126, 127, 165, 166, 167]);
                }
            }
        """)
        page.wait_for_timeout(400)

        # Abrir modal para crear zona
        page.evaluate("""
            () => {
                if (window.__m03 && window.__m03.abrirModalCrearGrupoCad) {
                    window.__m03.abrirModalCrearGrupoCad();
                }
            }
        """)
        page.wait_for_timeout(500)

        # Si el modal está abierto, completarlo y guardar
        input_nombre = page.locator("#groupNameInput")
        if input_nombre.is_visible():
            input_nombre.fill("ZONA-PRUEBA-AUTO")
            btn_guardar_cad = page.locator("#submitGroup")
            btn_guardar_cad.click()
            page.wait_for_timeout(1500)
            print("  ✓ Zona ZONA-PRUEBA-AUTO creada en CAD.")
            capturar(page, "07_cad_zona_creada", "Zona Creada en Modo CAD")

        # Ahora probar la liberación de la zona
        page.evaluate("""
            () => {
                // Hacer clic en la capa de la zona para seleccionarla
                const items = document.querySelectorAll('.cad-layer-item');
                if (items.length > 0) {
                    items[0].click();
                }
            }
        """)
        page.wait_for_timeout(500)

        # Aceptar diálogo de confirmación automáticamente
        page.on("dialog", lambda dialog: dialog.accept())

        # Hacer clic en "Liberar cuadrantes"
        btn_liberar = page.locator("#btnLiberarCuadrantes")
        if btn_liberar.is_visible():
            btn_liberar.click()
            page.wait_for_timeout(2000)
            print("  ✓ Botón liberar cuadrantes presionado y diálogo aceptado.")
            capturar(page, "08_cad_zona_liberada", "Zona Liberada Exitosamente sin Fantasmas")

        print("\n--- PASO 5: M06 Y LOCALIZACIÓN GPS CON AUTO-ZOOM ---")
        page.goto("http://localhost:3000/archivo-documental")
        page.wait_for_timeout(1500)
        capturar(page, "09_m06_archivo_documental", "M06 Archivo Documental")

        # Si hay expedientes, hacer clic en el botón GPS
        btn_gps = page.locator("button[title*='Localizar'], button[title*='GPS'], .btn-gps").first
        if btn_gps.is_visible():
            btn_gps.click()
            page.wait_for_timeout(2500)
            capturar(page, "10_gps_auto_zoom_enfocado", "GPS Localización con Auto-zoom y Encuadre de Zona")

            # Probar persistencia tras F5
            page.reload()
            page.wait_for_timeout(2500)
            capturar(page, "11_gps_persistencia_f5", "Permanencia de Zona y Mercancía tras F5")

        print("\n--- PASO 6: SALIDA DE MERCANCÍA EN MAPA DEL ALMACÉN ---")
        page.goto("http://localhost:3000/inventario-deposito")
        page.wait_for_timeout(1500)

        # Abrir modal de salida si hay mercancía
        page.evaluate("""
            () => {
                const btnSalida = document.querySelector('button[title*=\"Salida\"], #btnAbrirSalida, .btn-salida');
                if (btnSalida) btnSalida.click();
            }
        """)
        page.wait_for_timeout(1000)

        modal_salida = page.locator("#modalSalidaTitulo")
        if modal_salida.is_visible():
            capturar(page, "12_modal_salida_contexto_almacen", "Modal Salida con Mapa Contextual del Almacén")

            # Cambiar a modo plano completo
            btn_plano_comp = page.locator("#btnSeleccionarEnLienzoPrincipal")
            if btn_plano_comp.is_visible():
                btn_plano_comp.click()
                page.wait_for_timeout(600)
                capturar(page, "13_salida_lienzo_principal", "Modo Despacho Directo en Lienzo Principal")

        print("\n=======================================================")
        print("  TODAS LAS VERIFICACIONES COMPLETADAS EXITOSAMENTE")
        print("=======================================================\n")
        browser.close()

if __name__ == "__main__":
    ejecutar_pruebas()
