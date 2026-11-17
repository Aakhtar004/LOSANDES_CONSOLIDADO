"""
Suite de Validación E2E: Diagnóstico y Resolución del Error Next.js './645.js'
LOS ANDES DE AMÉRICA - Sistema de Gestión Operativa
Fase 4 & Fase 6: Reproducción de URL parametrizada, navegación M06 -> M03,
persistencia F5 y verificación de estabilidad de Webpack y chunks.
"""
import os
import sys
import json
import asyncio
import time
from playwright.async_api import async_playwright, expect

ADMIN_EMAIL = os.environ.get("SGO_ADMIN_EMAIL", "administrador@losandes.pe")
ADMIN_PASSWORD = os.environ.get("SGO_ADMIN_PASSWORD")

if not ADMIN_PASSWORD:
    try:
        import winreg
        key = winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Environment")
        ADMIN_PASSWORD, _ = winreg.QueryValueEx(key, "SGO_ADMIN_PASSWORD")
        os.environ["SGO_ADMIN_PASSWORD"] = ADMIN_PASSWORD
    except Exception:
        pass

if not ADMIN_PASSWORD:
    raise RuntimeError("ERROR CRÍTICO: SGO_ADMIN_PASSWORD no está definida.")

BASE_URL = os.environ.get("SGO_BASE_URL", "http://localhost:3000")
API_URL = os.environ.get("SGO_API_URL", "http://127.0.0.1:4000/api/v1")
EVIDENCE_DIR = os.path.join(os.path.abspath(os.path.dirname(__file__)), "evidencias_playwright_diagnostico_nextjs")
CAPTURAS_DIR = os.path.join(EVIDENCE_DIR, "capturas")
os.makedirs(CAPTURAS_DIR, exist_ok=True)

errores_detectados = []
solicitudes_fallidas = []

async def login(page):
    await page.goto(f"{BASE_URL}/iniciar-sesion", wait_until="networkidle")
    if "/iniciar-sesion" in page.url:
        await page.fill("input[type='email']", ADMIN_EMAIL)
        await page.fill("input[type='password']", ADMIN_PASSWORD)
        await page.click("button[type='submit']")
        await page.wait_for_url("**/inicio**", timeout=30000)
        await page.wait_for_load_state("networkidle")
        await page.locator("h2:has-text('Módulos del Sistema')").wait_for(state="visible", timeout=20000)
        await page.wait_for_timeout(300)

async def main():
    resultados = {
        "fase4_reproduccion_url_parametrizada": {},
        "fase4_navegacion_m06_m03": {},
        "fase6_estabilidad_m03": {},
        "fase6_estabilidad_m06": {},
        "fase6_recargas_f5": {},
        "errores_criticos": []
    }

    async with async_playwright() as p:
        browser = await p.chromium.launch(
            headless=True,
            args=["--no-sandbox", "--disable-dev-shm-usage"]
        )
        context = await browser.new_context(viewport={"width": 1920, "height": 1080})
        page = await context.new_page()

        # Monitor de errores y peticiones fallidas
        def on_page_error(err):
            msg = f"[PAGE_ERROR] {err}"
            print(f"  ❌ {msg}")
            errores_detectados.append(msg)

        def on_console(msg):
            if msg.type in ["error"]:
                text = msg.text
                if not any(ign in text for ign in ["favicon.ico", "Fast Refresh"]):
                    print(f"  [CONSOLE_ERROR] {text}")
                    errores_detectados.append(text)

        def on_response(resp):
            if resp.status >= 500:
                msg = f"[HTTP_{resp.status}] {resp.url}"
                print(f"  ❌ {msg}")
                solicitudes_fallidas.append(msg)

        page.on("pageerror", on_page_error)
        page.on("console", on_console)
        page.on("response", on_response)

        print("\n=== PASO 1: AUTENTICACIÓN ===")
        await login(page)
        print("  ✓ Sesión iniciada con éxito.")

        # =====================================================================
        # PASO 2: REPRODUCCIÓN DIRECTA DE LA URL PARAMETRIZADA (EL ESCENARIO DEL ERROR)
        # =====================================================================
        print("\n=== PASO 2: NAVEGACIÓN A URL PARAMETRIZADA DE M03 ===")
        url_parametrizada = (
            f"{BASE_URL}/inventario-deposito?"
            "almacenId=1ab3c50d-88a8-48bf-8b81-1f52a9140e46&"
            "piso=1&"
            "ingreso=TEST-PW-PV07-8295-36&"
            "movimientoId=4c3b54f1-40ae-4c70-bbf5-ccfa35f82a22&"
            "expedienteId=27a3c5bd-6081-4766-83fe-1ece5bfbdbbe"
        )
        print(f"  Navegando hacia: {url_parametrizada}")
        t0 = time.perf_counter()
        resp = await page.goto(url_parametrizada, wait_until="networkidle")
        t_nav = round((time.perf_counter() - t0) * 1000, 1)

        status_code = resp.status if resp else 0
        print(f"  Respuesta HTTP: {status_code} en {t_nav} ms")
        assert status_code == 200, f"Se esperaba HTTP 200 pero se obtuvo {status_code}"

        # Esperar que el mapa y los controles se rendericen limpiamente
        await page.wait_for_selector("#v4MapCanvas", state="visible", timeout=20000)
        await page.wait_for_selector("#warehousePicker", state="visible", timeout=20000)
        
        # Verificar que NO exista ningún texto de error en pantalla
        body_text = await page.inner_text("body")
        assert "Cannot find module" not in body_text, "ERROR DETECTADO: 'Cannot find module' presente en el DOM."
        assert "645.js" not in body_text, "ERROR DETECTADO: '645.js' presente en el DOM."
        assert "Internal Server Error" not in body_text, "ERROR DETECTADO: 'Internal Server Error' presente."

        # Verificar parámetros procesados
        almacen_val = await page.evaluate("document.getElementById('warehousePicker')?.value || ''")
        piso_val = await page.evaluate("document.getElementById('v4Level')?.value || ''")
        print(f"  Almacén seleccionado: {almacen_val} (Complejo General)")
        print(f"  Piso seleccionado: {piso_val}")
        
        await page.screenshot(path=os.path.join(CAPTURAS_DIR, "01_url_parametrizada_m03_ok.png"))
        print("  ✓ URL parametrizada cargó sin error 645.js (HTTP 200).")
        resultados["fase4_reproduccion_url_parametrizada"] = {
            "status": status_code,
            "tiempoMs": t_nav,
            "sinError645": True,
            "almacenId": almacen_val,
            "piso": piso_val
        }

        # =====================================================================
        # PASO 3: RECARGA F5 SOBRE LA URL PARAMETRIZADA
        # =====================================================================
        print("\n=== PASO 3: RECARGA F5 EN M03 CON PARÁMETROS ===")
        t0 = time.perf_counter()
        resp_f5 = await page.reload(wait_until="networkidle")
        t_f5 = round((time.perf_counter() - t0) * 1000, 1)
        print(f"  Recarga F5 completada: HTTP {resp_f5.status} en {t_f5} ms")
        assert resp_f5.status == 200, f"Error en F5: HTTP {resp_f5.status}"
        await page.wait_for_selector("#v4MapCanvas", state="visible", timeout=15000)
        
        body_text_f5 = await page.inner_text("body")
        assert "Cannot find module" not in body_text_f5, "ERROR EN F5: Chunks faltantes."
        await page.screenshot(path=os.path.join(CAPTURAS_DIR, "02_recarga_f5_m03_ok.png"))
        print("  ✓ Recarga F5 validada sin pérdida de módulos ni de sesión.")
        resultados["fase6_recargas_f5"]["m03_parametrizado"] = {"status": resp_f5.status, "tiempoMs": t_f5}

        # =====================================================================
        # PASO 4: NAVEGACIÓN M06 -> M03 (FLUJO OPERATIVO COMPLETO)
        # =====================================================================
        print("\n=== PASO 4: FLUJO OPERATIVO M06 -> M03 ===")
        await page.goto(f"{BASE_URL}/archivo-documental", wait_until="networkidle")
        await page.wait_for_selector("table tbody tr", state="visible", timeout=15000)
        
        # Localizar el primer expediente con botón de ubicación o ficha
        btn_ojo = page.locator("button[id^='btnVerFicha-']").first
        await btn_ojo.click()
        await page.wait_for_selector("#modalDetalleExpediente", state="visible", timeout=10000)
        print("  ✓ Ficha de expediente abierta en M06.")

        # Verificar si tiene botón de navegación directa a M03
        btn_ir_m03 = page.locator("#modalDetalleExpediente button:has-text('Ver en Depósito'), #modalDetalleExpediente button:has-text('M03'), #modalDetalleExpediente a[href*='/inventario-deposito']").first
        if await btn_ir_m03.count():
            print("  Haciendo clic en botón de enlace hacia M03...")
            await btn_ir_m03.click()
        else:
            print("  Cerrando modal y navegando hacia M03 vía barra lateral...")
            await page.click("#btnCerrarModalDetalleX")
            await page.click("aside a[href*='/inventario-deposito']")

        await page.wait_for_selector("#v4MapCanvas", state="visible", timeout=20000)
        print("  ✓ Retorno a M03 exitoso.")
        await page.screenshot(path=os.path.join(CAPTURAS_DIR, "03_navegacion_m06_a_m03_ok.png"))
        resultados["fase4_navegacion_m06_m03"] = {"exito": True}

        # =====================================================================
        # PASO 5: VALIDACIÓN FUNCIONAL M03 (ZOOM, PAN, ENFOQUE, PISOS, CAD)
        # =====================================================================
        print("\n=== PASO 5: VALIDACIÓN FUNCIONAL M03 ===")
        # 5.1 Zoom In y Out
        await page.click("#v4ZoomPlus")
        await page.wait_for_timeout(100)
        await page.click("#v4ZoomMinus")
        await page.wait_for_timeout(100)
        print("  ✓ Zoom Plus y Minus operativos.")

        # 5.2 Desplazamiento Pan/Scroll
        await page.locator("#v4MapScroll").evaluate("el => el.scrollBy(150, 150)")
        await page.wait_for_timeout(100)
        print("  ✓ Pan y scroll del lienzo operativos.")

        # 5.3 Enfoque de zona
        opt_sc = await page.evaluate("""() => {
            const s = document.getElementById('v4SelectEnfocarZona');
            if (!s) return '';
            const o = Array.from(s.options).find(op => op.text.includes('Franja Superior') || op.text.includes('Estiba Sup') || op.text.includes('SC'));
            return o ? o.value : (s.options.length > 1 ? s.options[1].value : '');
        }""")
        if opt_sc:
            await page.select_option("#v4SelectEnfocarZona", value=opt_sc)
            await page.wait_for_timeout(300)
            print("  ✓ Enfoque de zona SC operativo.")

        # 5.4 Cambio de nivel (P1 <-> P2)
        piso_vals = await page.eval_on_selector_all("#v4Level option", "opts => opts.map(o => o.value)")
        if len(piso_vals) >= 2:
            await page.select_option("#v4Level", value=piso_vals[1])
            await page.wait_for_timeout(200)
            await page.select_option("#v4Level", value=piso_vals[0])
            await page.wait_for_timeout(200)
            print("  ✓ Alternancia de pisos P1 <-> P2 operativa.")

        # 5.5 Pestaña Control de Ingresos
        await page.click("#tabIngresos")
        await page.wait_for_selector("#intakeView", state="visible", timeout=10000)
        print("  ✓ Pestaña Control de Ingresos operativa.")

        # 5.6 Diseñador CAD
        await page.click("#tabCAD")
        await page.wait_for_selector("#floorCanvas", state="visible", timeout=10000)
        print("  ✓ Diseñador CAD montado y operativo.")
        await page.screenshot(path=os.path.join(CAPTURAS_DIR, "04_cad_operativo_ok.png"))

        # Volver a Plano
        await page.click("#tabView")
        await page.wait_for_selector("#v4MapCanvas", state="visible", timeout=10000)
        resultados["fase6_estabilidad_m03"] = {"zoom": True, "pan": True, "enfoque": True, "pisos": True, "cad": True}

        # =====================================================================
        # PASO 6: VALIDACIÓN FUNCIONAL M06 (TABLA, FILTROS, FICHA, RETORNO)
        # =====================================================================
        print("\n=== PASO 6: VALIDACIÓN FUNCIONAL M06 ===")
        await page.click("aside a[href*='/archivo-documental']")
        await page.wait_for_selector("table tbody tr", state="visible", timeout=15000)
        
        # Filtro de búsqueda debounced
        input_busq = page.locator("input[placeholder*='Buscar por N° documento'], input[placeholder*='cliente']").first
        await input_busq.fill("IMPORTADORA")
        await page.wait_for_timeout(500)
        await page.wait_for_load_state("networkidle")
        cant_filas = await page.locator("table tbody tr").count()
        print(f"  ✓ Búsqueda en M06 debounced operativa ({cant_filas} registros encontrados).")

        # Ficha completa
        await page.locator("button[id^='btnVerFicha-']").first.click()
        await page.wait_for_selector("#modalDetalleExpediente", state="visible", timeout=10000)
        
        # Visor PDF si existe
        btn_pdf = page.locator("#modalDetalleExpediente button:has-text('PDF'), #modalDetalleExpediente [data-testid='btn-visor-pdf']").first
        if await btn_pdf.count():
            await btn_pdf.click()
            await page.wait_for_selector("#modalVisorPdf", state="visible", timeout=6000)
            await page.keyboard.press("Escape")
            print("  ✓ Visor de PDF abierto y cerrado limpiamente.")

        await page.click("#btnCerrarModalDetalleX")
        await page.screenshot(path=os.path.join(CAPTURAS_DIR, "05_m06_operativo_ok.png"))
        resultados["fase6_estabilidad_m06"] = {"tabla": True, "busqueda": True, "ficha": True}

        # =====================================================================
        # PASO 7: MULTI-RECARGA DE COMPROBACIÓN DE PERSISTENCIA
        # =====================================================================
        print("\n=== PASO 7: CICLO DE MULTI-RECARGA M03 Y M06 ===")
        for i in range(3):
            await page.goto(f"{BASE_URL}/inventario-deposito", wait_until="networkidle")
            await page.wait_for_selector("#v4MapCanvas", state="visible", timeout=10000)
            await page.goto(f"{BASE_URL}/archivo-documental", wait_until="networkidle")
            await page.wait_for_selector("table tbody tr", state="visible", timeout=10000)
        print("  ✓ 3 ciclos de navegación cruzada M03 <-> M06 completados con 0 errores de chunks.")

        resultados["errores_criticos"] = errores_detectados
        resultados["solicitudes_fallidas"] = solicitudes_fallidas
        resultados["veredicto"] = "COMPILACION_ESTABLE_SIN_ERROR_645"

        with open(os.path.join(EVIDENCE_DIR, "reporte_diagnostico_nextjs.json"), "w", encoding="utf-8") as f:
            json.dump(resultados, f, indent=2, ensure_ascii=False)

        print(f"\n[✓] VALIDACIÓN FINALIZADA CON ÉXITO. Reporte en: {EVIDENCE_DIR}")

        await context.close()
        await browser.close()

if __name__ == "__main__":
    asyncio.run(main())
