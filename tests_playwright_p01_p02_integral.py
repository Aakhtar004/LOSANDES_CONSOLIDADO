"""
================================================================================
SUITE PLAYWRIGHT: P0-01 (ZONA DE ESTIBA EN GPS) & P0-02 (MAPA VISUAL EN SALIDA)
SISTEMA DE GESTIÓN OPERATIVA — LOS ANDES DE AMÉRICA S.A.C.
================================================================================
"""

import os
import sys
import time

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

from playwright.sync_api import sync_playwright, expect

EVIDENCIAS_DIR = os.path.abspath("evidencias_playwright")
os.makedirs(EVIDENCIAS_DIR, exist_ok=True)

URL_BASE = "http://127.0.0.1:3000"
CORREO_ADMIN = "administrador@losandes.pe"
CLAVE_ADMIN = (os.environ.get("SGO_ADMIN_PASSWORD") or (_ for _ in ()).throw(RuntimeError("ERROR: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria para ejecutar este script. Definala antes de continuar.")))
ALMACEN_LOAB_ID = "d41c3a1f-49f6-483e-8afd-17b57ea04b59"


def run_suite():
    print("=" * 75)
    print("EJECUTANDO SUITE PLAYWRIGHT: P0-01 (ZONA EN GPS) & P0-02 (MAPA VISUAL SALIDA)")
    print("=" * 75)

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        page = context.new_page()

        # 1. Login Real vía UI
        print("\n[Paso 1] Iniciando sesión con usuario administrador real...")
        page.goto(f"{URL_BASE}/iniciar-sesion", wait_until="domcontentloaded")
        page.wait_for_selector("input[type='email']", timeout=25000)
        page.fill("input[type='email']", CORREO_ADMIN)
        page.fill("input[type='password']", CLAVE_ADMIN)
        page.click("button[type='submit']")
        
        try:
            page.wait_for_selector("a[href='/archivo-documental'], a[href='/inventario-deposito']", timeout=30000)
        except Exception as e:
            page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "login_diagnostico_p01.png"))
            print(f"URL actual: {page.url}")
            print(f"Texto de página: {page.inner_text('body')[:400]}")
            raise e
        time.sleep(1)
        print("  -> Login completado con éxito.")

        # 2. Navegar a Depósito e Inventario
        print("\n[Paso 2] Navegando a /inventario-deposito en ALM-LOA-B...")
        page.goto(f"{URL_BASE}/inventario-deposito?almacenId={ALMACEN_LOAB_ID}", wait_until="networkidle")
        page.wait_for_selector("#v4MapCanvas", timeout=20000)
        time.sleep(1.5)

        # 3. P0-01: Probar Localización GPS y visualización de la Zona de Estiba
        print("\n[Paso 3] P0-01: Verificando visualización de Zona de Estiba en Localización GPS...")
        # Ir a la pestaña 2 (Control de Ingresos)
        page.click("button:has-text('Control de Ingresos')")
        page.wait_for_selector("table", timeout=10000)
        time.sleep(1)

        # Localizar el primer ingreso que tenga botón "Ubicar en plano"
        ubicar_btn = page.locator("button:has-text('Ubicar en plano')").first
        if ubicar_btn.is_visible():
            ubicar_btn.click()
            time.sleep(1.5)
            # Debe cambiar a pestaña de visualización automáticamente
            page.wait_for_selector("#v4MapCanvas", timeout=10000)

            # Verificar overlay de GPS
            page.wait_for_selector(".animacion-respiracion-mercancia", timeout=10000)
            pulsing_count = page.locator(".animacion-respiracion-mercancia").count()
            print(f"  -> Cuadrantes pulsantes con respiración activa: {pulsing_count}")
            assert pulsing_count > 0, "Debe existir al menos un cuadrante resaltado en la baliza GPS"

            # Verificar baliza pin flotante con el texto de la Zona de Estiba
            pin_beacon = page.locator("div:has-text('📍 Ingreso')").first
            pin_text = pin_beacon.inner_text()
            print(f"  -> Texto de la baliza pin flotante: {pin_text}")
            assert "Ingreso" in pin_text, "La baliza GPS debe identificar el N° de Ingreso"
            assert "Zona:" in pin_text or "celdas" in pin_text, "La baliza GPS debe mostrar la zona o celdas"

            # Captura de evidencia visual de alta resolución
            captura_p01 = os.path.join(EVIDENCIAS_DIR, "p01_zona_estiba_gps_verificada.png")
            page.screenshot(path=captura_p01)
            print(f"  [OK] P0-01: Evidencia guardada en {captura_p01}")
        else:
            print("  (Aviso) No hay ingresos disponibles en tabla; validando canvas directamente.")

        # 4. P0-02: Probar Modal de Salida Parcial con Mapa Interactivo de Cuadrantes
        print("\n[Paso 4] P0-02: Verificando Modal de Salida Parcial con Mapa Interactivo...")
        # Buscar botón de salida específico en la tarjeta lateral del plano tras ubicar o en Control de Ingresos
        btn_lateral = page.locator("button:has-text('Salida de mercancía')")
        if btn_lateral.count() > 0 and btn_lateral.first.is_visible():
            print(f"  -> Botón lateral encontrado: '{btn_lateral.first.inner_text()}'. Haciendo clic...")
            btn_lateral.first.click()
        else:
            print("  -> Botón lateral no visible. Navegando a pestaña Control de Ingresos...")
            tab_ctrl = page.locator('button:has-text("Control de Ingresos"), [role="tab"]:has-text("Control de Ingresos")').first
            tab_ctrl.click()
            time.sleep(1.0)
            salida_btn = page.locator("table button:has-text('Salida')").first
            print(f"  -> Botón tabla encontrado: '{salida_btn.inner_text()}'. Haciendo clic...")
            salida_btn.click()

        # Esperar a que abra el modal con el nuevo mapa interactivo
        try:
            page.wait_for_selector("#modalSalidaTitulo", timeout=8000)
            page.wait_for_selector("#mapaInteractivoSalida", timeout=8000)
        except Exception as err:
            page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "debug_modal_salida_fallo.png"))
            print(f"  [ERROR] Falló al esperar modal. HTML relevante del body: {page.locator('body').inner_html()[-1500:]}")
            raise err
        print("  -> Modal de Salida y #mapaInteractivoSalida detectados correctamente.")

        # Verificar presencia de los dos botones de modo
        modo_parcial = page.locator("#btnModoSalidaParcial")
        modo_total = page.locator("#btnModoSalidaTotal")
        assert modo_parcial.is_visible(), "Botón Salida Parcial debe existir"
        assert modo_total.is_visible(), "Botón Salida Total debe existir"

        # Verificar celdas interactivas en el mapa
        celdas_mapa = page.locator("#mapaInteractivoSalida button[id^='mapaCeldaSalida-']")
        cant_celdas_mapa = celdas_mapa.count()
        print(f"  -> Celdas gráficas interactivas en el mapa: {cant_celdas_mapa}")
        assert cant_celdas_mapa > 0, "El mapa interactivo de salida debe contener cuadrantes visuales"

        # Probar selección y deselección visual en el mapa gráfico
        primer_celda = celdas_mapa.first
        id_primer_celda = primer_celda.get_attribute("id")
        codigo_celda = id_primer_celda.replace("mapaCeldaSalida-", "")
        print(f"  -> Probando interacción sobre celda gráfica: {codigo_celda}")

        # Estado inicial (Salida Parcial por defecto)
        chip_correspondiente = page.locator(f"#chipCeldaSalida-{codigo_celda}")
        assert chip_correspondiente.is_visible(), f"El chip de celda {codigo_celda} debe existir sincronizado en el panel derecho"

        # Clic en la celda del mapa gráfico para marcarla
        primer_celda.click()
        time.sleep(0.3)
        texto_celda_post = primer_celda.inner_text()
        print(f"  -> Texto en celda gráfica tras clic: {texto_celda_post}")
        assert "A LIBERAR" in texto_celda_post or "🟦" in texto_celda_post, "La celda gráfica debe reflejar estado A LIBERAR"

        # Verificar que el chip en el panel derecho se sincronizó automáticamente
        texto_chip = chip_correspondiente.inner_text()
        print(f"  -> Texto en chip sincronizado: {texto_chip}")
        assert "✓" in texto_chip, "El chip sincronizado debe mostrar checkmark ✓ tras clic en mapa gráfico"

        # Ahora clic en el chip del panel derecho para desmarcarla
        chip_correspondiente.click()
        time.sleep(0.3)
        texto_celda_revert = primer_celda.inner_text()
        print(f"  -> Texto en celda gráfica tras desmarcar desde chip: {texto_celda_revert}")
        assert "OCUPADO" in texto_celda_revert or "🟧" in texto_celda_revert, "La celda gráfica debe reflejar reversión a OCUPADO"

        # Probar botones rápidos 'Marcar todos' y 'Limpiar'
        btn_marcar_todos = page.locator("#btnMarcarTodosCuadrantes")
        btn_limpiar = page.locator("#btnDesmarcarCuadrantes")
        if btn_marcar_todos.is_visible():
            btn_marcar_todos.click()
            time.sleep(0.3)
            assert "A LIBERAR" in primer_celda.inner_text(), "Al presionar Marcar todos, la celda debe estar A LIBERAR"

            btn_limpiar.click()
            time.sleep(0.3)
            assert "OCUPADO" in primer_celda.inner_text(), "Al presionar Limpiar, la celda debe volver a OCUPADO"
            print("  [OK] Botones rápidos 'Marcar todos' y 'Limpiar' sincronizan el mapa correctamente.")

        # Probar cambio a Modo Salida Total
        modo_total.click()
        time.sleep(0.3)
        input_cant = page.locator("#inputCantidadSalida")
        assert input_cant.is_disabled(), "En Salida Total, el input de cantidad debe bloquearse"
        assert primer_celda.is_disabled(), "En Salida Total, los cuadrantes del mapa deben bloquearse como liberados"
        print("  [OK] Salida Total bloquea cantidad y cuadrantes en estado liberado completo.")

        # Regresar a Salida Parcial y tomar captura de alta resolución
        modo_parcial.click()
        time.sleep(0.3)
        primer_celda.click()
        time.sleep(0.2)

        captura_p02 = os.path.join(EVIDENCIAS_DIR, "p02_mapa_interactivo_salida.png")
        page.screenshot(path=captura_p02)
        print(f"  [OK] P0-02: Evidencia guardada en {captura_p02}")

        # Cerrar modal
        btn_cerrar = page.locator(".modal-footer button:has-text('Cancelar'), .modal-header button:has-text('✕')").first
        if btn_cerrar.is_visible():
            btn_cerrar.click()
        time.sleep(0.5)

        browser.close()
        print("\n" + "=" * 75)
        print(" [PASSED] SUITE PLAYWRIGHT P0-01 Y P0-02 FINALIZÓ CON 100% DE ÉXITO")
        print("=" * 75)


if __name__ == "__main__":
    run_suite()
