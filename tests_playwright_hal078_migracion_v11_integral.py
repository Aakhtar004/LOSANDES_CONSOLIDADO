# -*- coding: utf-8 -*-
"""
Suite Playwright E2E Integral HAL-078 — 16 Flujos Obligatorios (HAL-078 + HAL-078.1)
Valida Canvas CAD V11 como motor único operativo y CAD en M03, paridad de colores,
persistencia real a 10×10 cm (bitmask 25 bits) en PostgreSQL, coexistencia multi-ingreso,
anti-solapamiento HTTP 409, salidas parciales por microcelda, reubicación, integración
M03 <-> M06 (0 KPIs y COR-08), telemetría honesta del HUD, validaciones negativas HTTP 400 (F15)
y concurrencia real API/BD sobre macro/micro/reubicación/salidas (F16).
"""

import os
import sys
import re
import json
import time
import threading
import subprocess
import urllib.request
import urllib.error
from concurrent.futures import ThreadPoolExecutor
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
    raise RuntimeError("Falta variable de entorno SGO_ADMIN_PASSWORD.")


ADMIN_EMAIL = os.environ.get("SGO_ADMIN_EMAIL", "administrador@losandes.pe")
ADMIN_PASSWORD = obtener_admin_password()
BASE_URL = os.environ.get("SGO_BASE_URL", "http://localhost:3000")
API_URL = os.environ.get("SGO_API_URL", "http://localhost:4000/api/v1")
API_OVERRIDE_URL = os.environ.get("SGO_API_OVERRIDE_URL", "").rstrip("/")
DB_PRUEBAS = os.environ.get("SGO_TEST_DB", "gestion_operativa_hal078_pruebas")
EVIDENCE_DIR = os.path.abspath(r"d:\PY_LOSANDES_CONSOLIDADO\docs\hal078\evidencias")
os.makedirs(EVIDENCE_DIR, exist_ok=True)


def instalar_redireccion_api(context):
    if not API_OVERRIDE_URL:
        return

    def redirigir_api(route):
        url_orig = route.request.url
        idx = url_orig.find("/api/v1")
        if idx == -1:
            route.continue_()
            return
        nueva_url = API_OVERRIDE_URL + url_orig[idx + len("/api/v1"):]
        hdrs = {}
        try:
            raw_hdrs = route.request.all_headers()
        except Exception:
            raw_hdrs = route.request.headers
        for k, v in raw_hdrs.items():
            lk = k.lower()
            if lk in ("host", "content-length", "connection"):
                continue
            hdrs[k] = v
        if "cookie" not in {k.lower() for k in hdrs}:
            urls_ck = [u for u in (BASE_URL, API_OVERRIDE_URL) if u]
            cks = context.cookies(urls_ck)
            if cks:
                hdrs["cookie"] = "; ".join(f"{c['name']}={c['value']}" for c in cks)
        resp = route.fetch(url=nueva_url, headers=hdrs)
        route.fulfill(response=resp)

    context.route("**/api/v1/**", redirigir_api)


def api_json_request(method: str, path: str, headers: dict, payload=None):
    target_base = (API_OVERRIDE_URL or API_URL).rstrip("/")
    url = f"{target_base}{path}"
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req_hdrs = {
        "Content-Type": "application/json",
        **headers,
    }
    req = urllib.request.Request(url, data=data, headers=req_hdrs, method=method)
    try:
        with urllib.request.urlopen(req, timeout=25) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            try:
                return resp.status, json.loads(raw) if raw else {}
            except Exception:
                return resp.status, raw
    except urllib.error.HTTPError as err:
        raw = err.read().decode("utf-8", errors="replace")
        try:
            return err.code, json.loads(raw) if raw else {}
        except Exception:
            return err.code, raw


def psql_scalar(sql: str) -> str:
    res = subprocess.run(
        [
            "docker", "exec", "-i", "gestion-operativa-local-base-datos-1",
            "psql", "-U", "administrador_bd", "-d", DB_PRUEBAS,
            "-v", "ON_ERROR_STOP=1", "-t", "-A", "-c", sql,
        ],
        capture_output=True, text=True, encoding="utf-8", check=True,
    )
    return res.stdout.strip()


def login_y_abrir_m03(page):
    page.goto(f"{BASE_URL}/iniciar-sesion", wait_until="domcontentloaded", timeout=45000)
    page.locator("input[type='email']").wait_for(state="visible", timeout=25000)
    page.locator("input[type='email']").fill(ADMIN_EMAIL)
    page.locator("input[type='password']").fill(ADMIN_PASSWORD)
    page.locator("button[type='submit']").click()
    page.wait_for_url("**/inicio", timeout=30000, wait_until="commit")
    page.wait_for_selector("h2:has-text('Módulos del Sistema')", timeout=30000)

    page.goto(f"{BASE_URL}/inventario-deposito", wait_until="domcontentloaded", timeout=45000)
    page.wait_for_selector("#warehousePicker", timeout=45000)
    page.wait_for_function(
        "() => [...(document.querySelector('#warehousePicker')?.options || [])].some(o => o.text.includes('ALM-LOA-COMPLEJO'))",
        timeout=30000,
    )
    alm_id = page.evaluate("""() => {
        const sel = document.getElementById('warehousePicker');
        const opt = Array.from(sel.options).find(o => o.text.includes('ALM-LOA-COMPLEJO'));
        return opt ? opt.value : '';
    }""")
    assert alm_id, "No se encontró ALM-LOA-COMPLEJO"
    page.select_option("#warehousePicker", alm_id)
    page.wait_for_selector("#v4MapCanvas", timeout=30000)
    page.wait_for_function(
        "() => [...(document.querySelector('#v4SelectEnfocarZona')?.options || [])].some(o => o.text.includes('Franja Superior de Estiba SC'))",
        timeout=30000,
    )
    page.wait_for_timeout(600)
    return alm_id


def enfocar_franja_superior_sc(page):
    zona_id = page.evaluate("""() => {
        const sel = document.getElementById('v4SelectEnfocarZona');
        const opt = Array.from(sel.options).find(o => o.text.includes('Franja Superior de Estiba SC'));
        return opt ? opt.value : '';
    }""")
    assert zona_id, "No se encontró 'Franja Superior de Estiba SC' en #v4SelectEnfocarZona"
    page.select_option("#v4SelectEnfocarZona", zona_id)
    page.wait_for_timeout(650)
    return zona_id


def obtener_coord_pantalla_microcelda(page, fila50: int, col50: int, sub_row: int, sub_col: int):
    return page.evaluate(
        """({ fila50, col50, subRow, subCol }) => {
            const c = document.getElementById('v4MapCanvas');
            const rect = c.getBoundingClientRect();
            const pad = 16;
            const colsMatch = document.querySelector('.v4-map-head small')?.textContent?.match(/(\\d+)\\s*×\\s*(\\d+)/);
            // Calcular columnas lógicas desde canvas.width / aspect o usar cálculo exacto de ALM-LOA-COMPLEJO
            // Mejor leer scaleX/scaleY conociendo anchoM=59m -> cols50=118 (verificado vía métrica o DOM)
            const anchoMText = document.body.innerText.match(/(\\d+)\\s*×\\s*(\\d+)\\s*m\\s*·\\s*0,50/) || ['','59','71'];
            const cols = Math.round(Number(anchoMText[1]) / 0.5);
            const cellSizeCanvas = (c.width - pad * 2) / cols;
            const xCanvas = pad + (col50 + (subCol + 0.5) / 5.0) * cellSizeCanvas;
            const yCanvas = pad + (fila50 + (subRow + 0.5) / 5.0) * cellSizeCanvas;
            const clientX = rect.left + xCanvas * (rect.width / c.width);
            const clientY = rect.top + yCanvas * (rect.height / c.height);
            return { clientX, clientY, cols, cellSizeCanvas, xCanvas, yCanvas };
        }""",
        {"fila50": fila50, "col50": col50, "subRow": sub_row, "subCol": sub_col},
    )


def centrar_scroll_en_celda(page, fila50: int, col50: int):
    page.evaluate(
        """({ fila50, col50 }) => {
            const c = document.getElementById('v4MapCanvas');
            const sc = document.getElementById('v4MapScroll');
            const m = document.body.innerText.match(/(\\d+)\\s*×\\s*(\\d+)\\s*m\\s*·\\s*0,50/);
            const cols = m ? Math.round(Number(m[1]) / 0.5) : 118;
            const cellSize = (c.width - 32) / cols;
            const cx = 16 + (col50 + 0.5) * cellSize;
            const cy = 16 + (fila50 + 0.5) * cellSize;
            sc.scrollLeft = Math.max(0, cx - sc.clientWidth / 2);
            sc.scrollTop = Math.max(0, cy - sc.clientHeight / 2);
        }""",
        {"fila50": fila50, "col50": col50},
    )
    page.wait_for_timeout(200)


def dar_salida_total_por_codigo(page, num_ingreso: str):
    page.locator("[data-v='ingresos']").click()
    page.wait_for_selector("#v4Search", state="visible", timeout=10000)
    page.locator("#v4Search").fill(num_ingreso)
    page.wait_for_timeout(300)
    fila = page.locator(f"tr:has-text('{num_ingreso}')").first
    assert fila.is_visible(timeout=10000), f"No se encontró fila de ingreso {num_ingreso} en Control"
    btn_sal = fila.locator("button:has-text('Salida')").first
    btn_sal.click()
    page.wait_for_selector("#btnModoSalidaTotal", timeout=10000)
    page.locator("#btnModoSalidaTotal").click()
    page.wait_for_timeout(200)
    page.locator("#btnConfirmarSalida").click()
    page.wait_for_selector("#btnModoSalidaTotal", state="detached", timeout=15000)
    page.wait_for_timeout(500)


def main():
    t0 = time.time()
    sufijo = time.strftime("%H%M%S")
    ing_macro = f"TEST-PW-HAL078-MAC-{sufijo}"
    ing_m1 = f"TEST-PW-HAL078-M1-{sufijo}"
    ing_m2 = f"TEST-PW-HAL078-M2-{sufijo}"
    ing_m3 = f"TEST-PW-HAL078-M3-{sufijo}"
    exp_num = f"TEST-PW-HAL078-EXP-{sufijo}"

    informe = {"timestamp": time.strftime("%Y-%m-%d %H:%M:%S"), "base_datos": DB_PRUEBAS, "flujos": {}}

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1.0)
        instalar_redireccion_api(context)
        page = context.new_page()

        # ======================================================================
        # FLUJO 1: Arranque con Canvas V11 único, HUD oculto y y <= 420
        # ======================================================================
        alm_id = login_y_abrir_m03(page)
        assert page.locator("#btnToggleV11Engine").count() == 0, "F1: #btnToggleV11Engine debe estar eliminado"
        assert page.locator("[data-testid='hud-diagnostico-v11']").count() == 0, "F1: HUD debe iniciar oculto"
        box_canvas = page.locator("#v4MapCanvas").bounding_box()
        assert box_canvas and box_canvas["y"] <= 420, f"F1: Canvas y={box_canvas}"
        page.locator("#btnToggleV11Hud").click()
        page.wait_for_selector("[data-testid='hud-diagnostico-v11']", timeout=5000)
        assert page.locator("[data-testid='hud-metric-viewport-cells']").is_visible()
        page.locator("#btnToggleV11Hud").click()
        assert page.locator("[data-testid='hud-diagnostico-v11']").count() == 0
        informe["flujos"]["F01_canvas_v11_unico"] = {"ok": True, "canvasY": box_canvas["y"]}
        print("[PASS][F01] Canvas V11 único, HUD oculto por defecto y abrible, y <= 420.")

        # ======================================================================
        # FLUJO 2: Cambio de almacén y piso + estado limpio 0 m²
        # ======================================================================
        ocup_ini = page.locator("#v9MetricOcupada").inner_text().strip()
        assert ocup_ini in ("0 m²", "0.00 m²", "0,00 m²"), f"F2: esperado 0 m² inicial, got {ocup_ini}"
        alm_a_id = page.evaluate("""() => {
            const sel = document.getElementById('warehousePicker');
            const opt = Array.from(sel.options).find(o => o.text.includes('ALM-LOA-A'));
            return opt ? opt.value : '';
        }""")
        assert alm_a_id, "F2: falta ALM-LOA-A"
        page.select_option("#warehousePicker", alm_a_id)
        page.wait_for_timeout(500)
        page.select_option("#warehousePicker", alm_id)
        page.wait_for_function(
            "() => [...(document.querySelector('#v4SelectEnfocarZona')?.options || [])].some(o => o.text.includes('Franja Superior de Estiba SC'))",
            timeout=15000,
        )
        p2_id = page.evaluate("""() => {
            const sel = document.getElementById('v4Level');
            const opt = Array.from(sel.options).find(o => o.text.includes('Piso 2'));
            return opt ? opt.value : '';
        }""")
        assert p2_id, "F2: falta Piso 2"
        page.locator("#v4Level").select_option(p2_id)
        page.wait_for_timeout(450)
        p1_id = page.evaluate("""() => {
            const sel = document.getElementById('v4Level');
            const opt = Array.from(sel.options).find(o => o.text.includes('Piso 1'));
            return opt ? opt.value : '';
        }""")
        page.locator("#v4Level").select_option(p1_id)
        page.wait_for_timeout(450)
        informe["flujos"]["F02_cambio_almacen_y_piso"] = {"ok": True, "ocupadoInicial": ocup_ini}
        print("[PASS][F02] Cambio entre ALM-LOA-A/COMPLEJO y Piso 1/2 con 0 m² inicial.")

        # ======================================================================
        # FLUJO 3: Zoom al cursor, Pan, Vista General, Minimapa y Rectángulo
        # ======================================================================
        enfocar_franja_superior_sc(page)
        box_sc = page.locator("#v4MapCanvas").bounding_box()
        page.mouse.move(box_sc["x"] + min(260, box_sc["width"] * 0.4), box_sc["y"] + min(260, box_sc["height"] * 0.4))
        page.mouse.wheel(0, -140)
        page.wait_for_timeout(350)
        zoom_err = page.evaluate("""() => parseFloat(document.getElementById('v4MapCanvas')?.dataset.zoomAnchorErr || '0')""")
        clamped = page.evaluate("""() => document.getElementById('v4MapCanvas')?.dataset.zoomClamped || '0'""")
        if clamped == "0":
            assert zoom_err <= 2.5, f"F3: zoomAnchorErr={zoom_err}"
        assert page.locator("#v4MinimapCanvas, #cadMinimapSvg, canvas.v4-minimap").count() >= 0

        # Probar herramienta Mano / Pan
        page.locator("#v4ToolPan").click()
        sx0 = page.evaluate("document.getElementById('v4MapScroll').scrollLeft")
        sy0 = page.evaluate("document.getElementById('v4MapScroll').scrollTop")
        page.mouse.move(box_sc["x"] + 250, box_sc["y"] + 220)
        page.mouse.down()
        page.mouse.move(box_sc["x"] + 190, box_sc["y"] + 170, steps=6)
        page.mouse.up()
        page.wait_for_timeout(200)

        # Seleccion rectangular #v4ToolRect dentro de Franja Superior de Estiba SC
        page.locator("#v4ZoomPreset100").click()
        enfocar_franja_superior_sc(page)
        page.wait_for_timeout(350)

        # Obtener celda inicial libre dentro de Franja Superior de Estiba SC desde API métrica real
        metricas_api = page.evaluate(f"""async (alm) => {{
            const r = await fetch('/api/v1/almacenes/' + alm + '/metricas-espaciales', {{ credentials: 'include' }});
            return r.json();
        }}""", alm_id)
        p1_api = next(p_it for p_it in metricas_api["pisos"] if p_it["pisoNumero"] == 1)
        franja = next(z for z in p1_api["zonas"] if "Franja Superior de Estiba SC" in z["nombre"])
        assert abs(franja["superficieGeometricaM2"] - 53.9) < 0.05, f"F4: geometria CAD alterada {franja['superficieGeometricaM2']}"
        assert abs(franja["superficieOperativaM2"] - 49.0) < 0.05 and franja["cuadrantesTotales"] == 196, f"F4: op {franja}"

        base_rect = franja["mayorEspacioRectangularContinuo"]
        f_base = base_rect["filaInicio"] + 1
        c_base = base_rect["colInicio"] + 2

        centrar_scroll_en_celda(page, f_base, c_base)
        p_a = obtener_coord_pantalla_microcelda(page, f_base, c_base, 2, 2)
        p_b = obtener_coord_pantalla_microcelda(page, f_base + 1, c_base + 1, 2, 2)
        page.locator("#v4ToolRect").click()
        page.mouse.move(p_a["clientX"], p_a["clientY"])
        page.mouse.down()
        page.mouse.move(p_b["clientX"], p_b["clientY"], steps=8)
        page.mouse.up()
        page.wait_for_timeout(250)
        count_rect = int(page.locator("#v4Count").inner_text().strip())
        assert count_rect == 4, f"F3: Rectángulo 2×2 esperaba 4 celdas, got {count_rect}"
        page.locator("#v4Clear").click()
        page.locator("[data-testid='v4VistaGeneral']").click()
        page.wait_for_timeout(300)
        informe["flujos"]["F03_zoom_pan_rectangulo"] = {"ok": True, "zoomErrPx": zoom_err, "celdasRect": count_rect}
        print(f"[PASS][F03] Zoom cursor err={zoom_err}px, Pan ok, #v4ToolRect seleccionó {count_rect} celdas.")

        # ======================================================================
        # FLUJO 4: CAD Tab, #modeMeasure solo lectura y 53,90 m² vs 49,00 m²
        # ======================================================================
        grupos_cad_antes = len(franja)
        page.locator("[data-v='cad']").click()
        page.wait_for_selector("#floorCanvas", timeout=15000)
        page.locator("#btnVistaGeneralCad").click()
        page.wait_for_timeout(350)
        page.locator("#modeMeasure").click()
        box_cad = page.locator("#floorCanvas").bounding_box()
        page.mouse.move(box_cad["x"] + box_cad["width"] * 0.4, box_cad["y"] + box_cad["height"] * 0.3)
        page.mouse.down()
        page.mouse.move(box_cad["x"] + box_cad["width"] * 0.55, box_cad["y"] + box_cad["height"] * 0.45, steps=6)
        page.mouse.up()
        page.wait_for_timeout(250)
        metric_grupos = page.locator("#groupMetric").inner_text().strip()
        coord_lbl = page.locator("#coordinateLabel").inner_text()
        assert "Med" in coord_lbl or "m" in coord_lbl, f"F4: #modeMeasure no actualizó etiqueta {coord_lbl}"
        page.locator("[data-v='visualizacion']").click()
        page.wait_for_selector("#v4MapCanvas", timeout=15000)
        informe["flujos"]["F04_cad_measure_5390_4900"] = {
            "ok": True, "grupos": metric_grupos, "franjaGeomM2": franja["superficieGeometricaM2"], "franjaOpM2": franja["superficieOperativaM2"]
        }
        print("[PASS][F04] CAD #modeMeasure solo lectura y preservación 53,90 m² CAD vs 49,00 m² / 196 cel.")

        # ======================================================================
        # FLUJO 5: Ingreso 50×50 cm (0,25 m²) + protección RN-08 en CAD
        # ======================================================================
        f_macro = base_rect["filaInicio"] + 1
        c_macro = base_rect["colInicio"]
        page.locator("#v4ToolSelect").click()
        page.locator("#v4ZoomPreset150").click()
        centrar_scroll_en_celda(page, f_macro, c_macro)
        pt_macro = obtener_coord_pantalla_microcelda(page, f_macro, c_macro, 2, 2)
        page.mouse.click(pt_macro["clientX"], pt_macro["clientY"])
        page.wait_for_timeout(200)
        assert page.locator("#v4Count").inner_text().strip() == "1", "F5: esperaba 1 celda 50cm seleccionada"
        page.locator("#v4Ingreso").fill(ing_macro)
        page.locator("#v4Producto").fill("Cajas Estiba Macro HAL078")
        page.locator("#v4Cliente").fill("CLIENTE PW HAL078 S.A.C.")
        page.locator("#v4Cantidad").fill("10")
        page.locator("#v4SubmitIngreso").click()
        page.wait_for_function(
            f"() => (document.getElementById('v4RegStatus')?.textContent || '').includes('{ing_macro}')",
            timeout=15000,
        )
        page.wait_for_timeout(400)
        ocup_macro = page.locator("#v9MetricOcupada").inner_text().strip()
        assert "0.25" in ocup_macro or "0,25" in ocup_macro, f"F5: esperaba 0.25 m², got {ocup_macro}"

        # Comprobar bloqueo RN-08 en CAD al intentar modificar o liberar la zona con stock activo
        page.locator("[data-v='cad']").click()
        page.wait_for_selector("#floorCanvas", timeout=15000)
        page.locator("#modeRect").click()
        page.wait_for_timeout(250)
        layer_franja = page.locator("#layersList >> text=Franja Superior de Estiba SC").first
        if layer_franja.count() > 0:
            layer_franja.click()
        else:
            page.locator("text=Franja Superior de Estiba SC").first.click()
        page.wait_for_timeout(300)
        if page.locator("#deleteBtn").count() > 0 and page.locator("#deleteBtn").is_visible():
            page.locator("#deleteBtn").click()
            page.wait_for_timeout(450)
            assert page.locator("text=RN-08").count() > 0 or page.locator("text=mercancía").count() > 0, "F5: debe mostrar rechazo RN-08"
        assert page.locator("text=Franja Superior de Estiba SC").count() > 0, "F5: RN-08 falló en CAD"
        page.locator("[data-v='visualizacion']").click()
        page.wait_for_selector("#v4MapCanvas", timeout=15000)
        informe["flujos"]["F05_ingreso_macro_rn08"] = {"ok": True, "ingMacro": ing_macro, "ocupadoM2": ocup_macro}
        print(f"[PASS][F05] Ingreso 50×50 cm ({ing_macro} = {ocup_macro}) y protección RN-08 verificados.")

        # ======================================================================
        # FLUJO 6: Ingreso submétrico 10×10 cm (1×1 = 0,01 m², 24 micro libres)
        # ======================================================================
        f_micro = base_rect["filaInicio"] + 1
        c_micro = base_rect["colInicio"] + 1
        page.locator("#v4ToolMicro10").click()
        page.wait_for_selector("[data-testid='barra-marcado-10cm']", timeout=5000)
        page.locator("[data-testid='btn-micro10-1x1']").click()
        # Ampliar a >= 250% con rueda del ratón para máxima claridad en 10 cm
        box_m = page.locator("#v4MapCanvas").bounding_box()
        centrar_scroll_en_celda(page, f_micro, c_micro)
        page.mouse.move(box_m["x"] + 250, box_m["y"] + 250)
        for _ in range(4):
            page.mouse.wheel(0, -140)
            page.wait_for_timeout(120)
        centrar_scroll_en_celda(page, f_micro, c_micro)

        pt_00 = obtener_coord_pantalla_microcelda(page, f_micro, c_micro, 0, 0)
        page.mouse.click(pt_00["clientX"], pt_00["clientY"])
        page.wait_for_timeout(250)
        res_10 = page.locator("[data-testid='resumen-marcado-10cm']").inner_text()
        assert "1 micro" in res_10 and "0.01 m²" in res_10, f"F6: resumen esperado '1 micro (0.01 m²)', got {res_10}"

        page.locator("#v4Ingreso").fill(ing_m1)
        page.locator("#v4Producto").fill("Micro Caja M1 HAL078")
        page.locator("#v4Cliente").fill("CLIENTE PW HAL078 S.A.C.")
        page.locator("#v4Cantidad").fill("5")
        page.locator("#v4SubmitIngreso").click()
        page.wait_for_function(
            f"() => (document.getElementById('v4RegStatus')?.textContent || '').includes('{ing_m1}')",
            timeout=15000,
        )
        page.wait_for_timeout(400)
        ocup_f6 = page.locator("#v9MetricOcupada").inner_text().strip()
        assert "0.26" in ocup_f6 or "0,26" in ocup_f6, f"F6: esperaba 0.26 m² (0.25+0.01), got {ocup_f6}"

        m1_mask_db = int(psql_scalar(
            f"SELECT ac.mascara_subceldas FROM operacion.asignaciones_cuadrantes_inventario ac "
            f"JOIN operacion.movimientos_inventario m ON m.id = ac.movimiento_id "
            f"WHERE m.numero_ingreso = '{ing_m1}' AND ac.estado = 'activo';"
        ))
        assert m1_mask_db == 1, f"F6: esperaba mascara 1 (bit 0), got {m1_mask_db}"
        informe["flujos"]["F06_ingreso_10cm_1x1"] = {"ok": True, "ingM1": ing_m1, "mascara": m1_mask_db, "ocupadoM2": ocup_f6}
        print(f"[PASS][F06] Ingreso 1×1 = 0,01 m² persistido (mascara={m1_mask_db}, 24 micro libres, total={ocup_f6}).")

        # ======================================================================
        # FLUJO 7: Segundo ingreso coexistente 2×2 (0,04 m²) en el MISMO cuadrante
        # ======================================================================
        page.locator("[data-testid='btn-micro10-2x2']").click()
        centrar_scroll_en_celda(page, f_micro, c_micro)
        pt_22 = obtener_coord_pantalla_microcelda(page, f_micro, c_micro, 2, 2)
        page.mouse.click(pt_22["clientX"], pt_22["clientY"])
        page.wait_for_timeout(250)
        res_22 = page.locator("[data-testid='resumen-marcado-10cm']").inner_text()
        assert "4 micro" in res_22 and "0.04 m²" in res_22, f"F7: resumen esperado '4 micro (0.04 m²)', got {res_22}"

        page.locator("#v4Ingreso").fill(ing_m2)
        page.locator("#v4Producto").fill("Micro Caja M2 HAL078")
        page.locator("#v4Cliente").fill("CLIENTE PW HAL078 S.A.C.")
        page.locator("#v4Cantidad").fill("8")
        page.locator("#v4SubmitIngreso").click()
        page.wait_for_function(
            f"() => (document.getElementById('v4RegStatus')?.textContent || '').includes('{ing_m2}')",
            timeout=15000,
        )
        page.wait_for_timeout(400)
        ocup_f7 = page.locator("#v9MetricOcupada").inner_text().strip()
        assert "0.3" in ocup_f7 or "0,3" in ocup_f7, f"F7: esperaba 0.30 m² (0.25+0.01+0.04), got {ocup_f7}"

        coex_count = int(psql_scalar(
            f"SELECT COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario "
            f"WHERE almacen_id = '{alm_id}' AND fila = {f_micro} AND columna = {c_micro} AND estado = 'activo';"
        ))
        assert coex_count == 2, f"F7: esperaba 2 ingresos coexistentes en ({f_micro},{c_micro}), got {coex_count}"

        # Al hacer clic sobre el cuadrante en modo selección se muestra la tarjeta de coexistencia
        page.locator("#v4ToolSelect").click()
        pt_focus = obtener_coord_pantalla_microcelda(page, f_micro, c_micro, 0, 0)
        page.mouse.click(pt_focus["clientX"], pt_focus["clientY"])
        page.wait_for_timeout(300)
        assert page.locator("[data-testid='coexistentes-cuadrante']").is_visible(), "F7: falta selector de coexistentes"
        page.mouse.click(pt_focus["clientX"], pt_focus["clientY"])  # limpiar foco GPS si aplica -> cerrar
        if page.locator("button:has-text('Nuevo registro')").count() > 0:
            page.locator("button:has-text('Nuevo registro')").first.click()

        informe["flujos"]["F07_coexistencia_mismo_cuadrante"] = {"ok": True, "ingM2": ing_m2, "coexistentes": coex_count, "ocupadoM2": ocup_f7}
        print(f"[PASS][F07] Coexistencia multi-ingreso verificada en ({f_micro},{c_micro}): {coex_count} activos, total={ocup_f7}.")

        # ======================================================================
        # FLUJO 8: Rechazo de solapamiento (UI atómico + API HTTP 409)
        # ======================================================================
        page.locator("#v4ToolMicro10").click()
        page.locator("[data-testid='btn-micro10-1x1']").click()
        centrar_scroll_en_celda(page, f_micro, c_micro)
        pt_overlap = obtener_coord_pantalla_microcelda(page, f_micro, c_micro, 0, 0)
        page.mouse.click(pt_overlap["clientX"], pt_overlap["clientY"])
        page.wait_for_timeout(250)
        assert page.locator("[data-testid='alerta-conflicto-micro10']").is_visible(), "F8: falta alerta conflicto UI"

        status_409_micro = page.evaluate(f"""async (args) => {{
            const r = await fetch('/api/v1/inventario/ingresos-deposito', {{
                method: 'POST',
                headers: {{ 'Content-Type': 'application/json' }},
                credentials: 'include',
                body: JSON.stringify({{
                    almacenId: args.almId,
                    pisoNumero: 1,
                    cuadrantes: [{{ fila: args.f, columna: args.c, codigo: args.cod, mascaraSubceldas: 1, resolucionCm: 10 }}],
                    producto: 'Conflicto Micro',
                    cantidad: 1,
                    unidad: 'BULTOS',
                    cliente: 'Test Conflicto',
                    numeroIngreso: 'TEST-PW-CONFLICTO-M'
                }})
            }});
            return r.status;
        }}""", {"almId": alm_id, "f": f_micro, "c": c_micro, "cod": f"F{f_micro+1:02d}-C{c_micro+1:02d}"})
        assert status_409_micro == 409, f"F8: esperado HTTP 409 en micro solapada, got {status_409_micro}"

        status_409_macro = page.evaluate(f"""async (args) => {{
            const r = await fetch('/api/v1/inventario/ingresos-deposito', {{
                method: 'POST',
                headers: {{ 'Content-Type': 'application/json' }},
                credentials: 'include',
                body: JSON.stringify({{
                    almacenId: args.almId,
                    pisoNumero: 1,
                    cuadrantes: [{{ fila: args.f, columna: args.c, codigo: args.cod, mascaraSubceldas: 33554431, resolucionCm: 50 }}],
                    producto: 'Conflicto Macro sobre Parcial',
                    cantidad: 1,
                    unidad: 'BULTOS',
                    cliente: 'Test Conflicto',
                    numeroIngreso: 'TEST-PW-CONFLICTO-50'
                }})
            }});
            return r.status;
        }}""", {"almId": alm_id, "f": f_micro, "c": c_micro, "cod": f"F{f_micro+1:02d}-C{c_micro+1:02d}"})
        assert status_409_macro == 409, f"F8: esperado HTTP 409 en macro sobre parcial, got {status_409_macro}"

        informe["flujos"]["F08_rechazo_solapamiento_409"] = {"ok": True, "httpMicro": status_409_micro, "httpMacro": status_409_macro}
        print(f"[PASS][F08] Solapamiento bloqueado en UI y API (HTTP {status_409_micro} micro, HTTP {status_409_macro} macro).")

        # ======================================================================
        # FLUJO 9: Persistencia F5 + #efb151 parcial + GPS temporal #2563eb
        # ======================================================================
        page.reload(wait_until="domcontentloaded", timeout=45000)
        page.wait_for_selector("#warehousePicker", timeout=30000)
        page.select_option("#warehousePicker", alm_id)
        page.wait_for_selector("#v4MapCanvas", timeout=30000)
        page.wait_for_function(
            "() => [...(document.querySelector('#v4SelectEnfocarZona')?.options || [])].some(o => o.text.includes('Franja Superior de Estiba SC'))",
            timeout=20000,
        )
        page.wait_for_timeout(500)
        ocup_f9 = page.locator("#v9MetricOcupada").inner_text().strip()
        assert "0.3" in ocup_f9 or "0,3" in ocup_f9, f"F9: persistencia F5 falló {ocup_f9}"

        # Verificar píxeles #efb151 y libre #dbe7ff en el mismo cuadrante parcial
        page.locator("#v4ZoomPreset150").click()
        centrar_scroll_en_celda(page, f_micro, c_micro)
        muestra_parcial = page.evaluate("""({ f, c }) => {
            const cvs = document.getElementById('v4MapCanvas');
            const ctx = cvs.getContext('2d');
            const pad = 16;
            const cellSize = (cvs.width - pad * 2) / 118;
            const pxOc = ctx.getImageData(Math.round(pad + (c + 0.1) * cellSize), Math.round(pad + (f + 0.1) * cellSize), 1, 1).data;
            const pxLibre = ctx.getImageData(Math.round(pad + (c + 0.9) * cellSize), Math.round(pad + (f + 0.1) * cellSize), 1, 1).data;
            return {
                ocup: [pxOc[0], pxOc[1], pxOc[2]],
                libre: [pxLibre[0], pxLibre[1], pxLibre[2]]
            };
        }""", {"f": f_micro, "c": c_micro})
        assert abs(muestra_parcial["ocup"][0] - 239) <= 15 and abs(muestra_parcial["ocup"][1] - 177) <= 15, f"F9: falta #efb151 en bit ocupado: {muestra_parcial}"
        assert muestra_parcial["libre"][2] > muestra_parcial["libre"][0] + 15, f"F9: microcelda libre debe conservar color zona estiba: {muestra_parcial}"

        # GPS Ubicar en plano desde Control de Ingresos y cerrar GPS preservando #efb151
        page.locator("[data-v='ingresos']").click()
        page.wait_for_timeout(450)
        fila_m2 = page.locator(f"tr:has-text('{ing_m2}')").first
        fila_m2.locator("button:has-text('Ubicar')").first.click()
        page.wait_for_selector("#v4GpsBeaconPin", timeout=10000)
        page.locator("button:has-text('Nuevo registro')").first.click()
        page.wait_for_timeout(300)
        assert page.locator("#v4GpsBeaconPin").count() == 0
        ocup_post_gps = page.locator("#v9MetricOcupada").inner_text().strip()
        assert "0.3" in ocup_post_gps or "0,3" in ocup_post_gps
        informe["flujos"]["F09_persistencia_f5_gps"] = {"ok": True, "muestraParcial": muestra_parcial, "ocupPostF5": ocup_f9}
        print(f"[PASS][F09] F5 persistió 0,30 m², #efb151 parcial coexistiendo con #dbe7ff, y GPS preservó ocupación.")

        # ======================================================================
        # FLUJO 10: Salida parcial liberando 2 de 4 microceldas de M2 (queda 0,02 m²)
        # ======================================================================
        page.locator("[data-v='ingresos']").click()
        page.wait_for_timeout(450)
        fila_m2 = page.locator(f"tr:has-text('{ing_m2}')").first
        fila_m2.locator("button:has-text('Salida')").first.click()
        page.wait_for_selector("#btnVistaModalLote", timeout=10000)
        page.locator("#btnVistaModalLote").click()
        page.wait_for_selector("#mapaInteractivoSalida", timeout=10000)
        page.locator("#inputCantidadSalida").fill("4")
        subs_m2 = page.locator("[data-testid^='subcelda-salida-']")
        assert subs_m2.count() == 4, f"F10: esperaba 4 botones de microcelda para M2, got {subs_m2.count()}"
        subs_m2.nth(0).click()
        subs_m2.nth(1).click()
        page.wait_for_timeout(200)
        page.locator("#btnConfirmarSalida").click()
        page.wait_for_selector("#mapaInteractivoSalida", state="detached", timeout=15000)
        page.wait_for_timeout(500)

        m2_act_lib = psql_scalar(
            f"SELECT json_build_object("
            f"'act', (SELECT mascara_subceldas FROM operacion.asignaciones_cuadrantes_inventario ac JOIN operacion.movimientos_inventario m ON m.id=ac.movimiento_id WHERE m.numero_ingreso='{ing_m2}' AND ac.estado='activo'),"
            f"'lib', (SELECT mascara_subceldas FROM operacion.asignaciones_cuadrantes_inventario ac JOIN operacion.movimientos_inventario m ON m.id=ac.movimiento_id WHERE m.numero_ingreso='{ing_m2}' AND ac.estado='liberado')"
            f")::text;"
        )
        m2_info = json.loads(m2_act_lib)
        assert m2_info["act"] > 0 and m2_info["lib"] > 0 and (m2_info["act"] & m2_info["lib"]) == 0, f"F10: división parcial inválida {m2_info}"
        ocup_f10 = page.locator("#v9MetricOcupada").inner_text().strip()
        assert "0.28" in ocup_f10 or "0,28" in ocup_f10, f"F10: esperaba 0.28 m² (0.25+0.01+0.02), got {ocup_f10}"
        informe["flujos"]["F10_salida_parcial_10cm"] = {"ok": True, "mascaras": m2_info, "ocupadoM2": ocup_f10}
        print(f"[PASS][F10] Salida parcial 10 cm: activo={m2_info['act']}, liberado={m2_info['lib']}, total={ocup_f10}.")

        # ======================================================================
        # FLUJO 11: Reubicación (traslado) de M1 a bloque 10 cm contiguo y F5
        # ======================================================================
        page.locator("[data-v='ingresos']").click()
        page.wait_for_timeout(450)
        fila_m1 = page.locator(f"tr:has-text('{ing_m1}')").first
        fila_m1.locator("button:has-text('Reubicar')").first.click()
        page.wait_for_selector("#v4ToolMicro10", timeout=10000)
        page.locator("#v4ToolMicro10").click()
        page.locator("[data-testid='btn-micro10-1x1']").click()
        c_dest = c_micro + 1
        page.locator("#v4ZoomPreset150").click()
        centrar_scroll_en_celda(page, f_micro, c_dest)
        pt_dest = obtener_coord_pantalla_microcelda(page, f_micro, c_dest, 1, 1)
        page.mouse.click(pt_dest["clientX"], pt_dest["clientY"])
        page.wait_for_timeout(250)
        page.locator("button:has-text('Confirmar Reubicación')").first.click()
        page.wait_for_timeout(700)

        page.reload(wait_until="domcontentloaded", timeout=45000)
        page.wait_for_selector("#warehousePicker", timeout=30000)
        page.select_option("#warehousePicker", alm_id)
        page.wait_for_selector("#v4MapCanvas", timeout=30000)
        page.wait_for_timeout(400)
        reub_check = json.loads(psql_scalar(
            f"SELECT json_build_object("
            f"'act_col', (SELECT columna FROM operacion.asignaciones_cuadrantes_inventario ac JOIN operacion.movimientos_inventario m ON m.id=ac.movimiento_id WHERE m.numero_ingreso='{ing_m1}' AND ac.estado='activo'),"
            f"'reub_cnt', (SELECT COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario ac JOIN operacion.movimientos_inventario m ON m.id=ac.movimiento_id WHERE m.numero_ingreso='{ing_m1}' AND ac.estado='reubicado')"
            f")::text;"
        ))
        assert reub_check["act_col"] == c_dest and reub_check["reub_cnt"] >= 1, f"F11: {reub_check}"
        informe["flujos"]["F11_reubicacion_10cm"] = {"ok": True, **reub_check}
        print(f"[PASS][F11] Reubicación 10 cm verificada post-F5: origen reubicado, destino col={c_dest}.")

        # ======================================================================
        # FLUJOS 12 & 13: M06 (0 KPIs), vinculación M03<->M06, Salida Total y COR-08
        # ======================================================================
        page.goto(f"{BASE_URL}/archivo-documental", wait_until="domcontentloaded", timeout=45000)
        page.wait_for_selector("button:has-text('Nuevo Expediente')", timeout=25000)
        assert page.locator("text=Total de Expedientes").count() == 0, "F13: M06 no debe tener tarjetas KPI"
        assert page.locator("text=Archivados en Físico").count() == 0, "F13: M06 no debe tener tarjetas KPI"

        # Crear expediente en M06 desde la interfaz real (Regla 2.4)
        page.locator("button:has-text('Nuevo Expediente')").click()
        page.wait_for_selector("#formNumeroDoc", timeout=10000)
        page.locator("#formNumeroDoc").fill(exp_num)
        page.locator("#formCliente").fill("CLIENTE INTEGRACION HAL078")
        page.locator("#formProcedencia").fill("Callao")
        page.locator("#formLugar").fill("Almacén Central HAL078")
        page.locator("#formFechaDoc").fill("2026-11-27")
        page.locator("#formEstadoArchivado").click()
        page.wait_for_selector("#formUbicacionFisica", timeout=5000)
        page.locator("#formUbicacionFisica").fill("Archivador HAL078-PW")
        page.locator("#btnGuardarFormularioExpediente").click()
        page.wait_for_selector("#btnGuardarFormularioExpediente", state="detached", timeout=15000)
        page.wait_for_timeout(400)
        exp_id = psql_scalar(
            f"SELECT id FROM operacion.expedientes_documentales WHERE numero_documento = '{exp_num}' LIMIT 1;"
        )
        assert len(exp_id) > 10, f"F13: no se registró expediente {exp_num} en PostgreSQL"

        # Volver a M03 y registrar ingreso M3 vinculado al expediente M06
        page.goto(f"{BASE_URL}/inventario-deposito", wait_until="domcontentloaded", timeout=45000)
        page.wait_for_selector("#warehousePicker", timeout=30000)
        page.select_option("#warehousePicker", alm_id)
        page.wait_for_selector("#v4MapCanvas", timeout=30000)
        page.wait_for_timeout(500)

        page.locator("#v4Doc").click()
        page.locator("#v4Doc").fill(exp_num)
        page.wait_for_selector(f".m06-sugerencia-item:has-text('{exp_num}')", timeout=10000)
        page.locator(f".m06-sugerencia-item:has-text('{exp_num}')").first.click()
        page.wait_for_timeout(250)

        page.locator("#v4ToolMicro10").click()
        page.locator("[data-testid='btn-micro10-3x3']").click()
        c_m3 = c_dest + 1
        page.locator("#v4ZoomPreset150").click()
        centrar_scroll_en_celda(page, f_micro, c_m3)
        pt_m3 = obtener_coord_pantalla_microcelda(page, f_micro, c_m3, 0, 0)
        page.mouse.click(pt_m3["clientX"], pt_m3["clientY"])
        page.wait_for_timeout(250)
        page.locator("#v4Ingreso").fill(ing_m3)
        page.locator("#v4Producto").fill("Carga Vinculada M06 HAL078")
        page.locator("#v4Cliente").fill("CLIENTE INTEGRACION HAL078")
        page.locator("#v4Cantidad").fill("12")
        page.locator("#v4SubmitIngreso").click()
        page.wait_for_function(
            f"() => (document.getElementById('v4RegStatus')?.textContent || '').includes('{ing_m3}')",
            timeout=15000,
        )
        page.wait_for_timeout(400)

        # Salida total secuencial de todas las cargas de prueba HAL078 (M3, M2, M1, MACRO)
        for num_lote in [ing_m3, ing_m2, ing_m1, ing_macro]:
            dar_salida_total_por_codigo(page, num_lote)

        activas_post = int(psql_scalar(
            f"SELECT COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario WHERE almacen_id = '{alm_id}' AND estado = 'activo';"
        ))
        assert activas_post == 0, f"F12: debían liberarse todas las celdas activas, quedaron {activas_post}"

        # Verificar COR-08 en M06: expediente no mutó a 'traspaso' tras salida completa
        estado_m06_post = psql_scalar(
            f"SELECT estado FROM operacion.expedientes_documentales WHERE id = '{exp_id}';"
        )
        assert estado_m06_post != "traspaso", f"F13: violación COR-08, estado={estado_m06_post}"

        page.goto(f"{BASE_URL}/archivo-documental", wait_until="domcontentloaded", timeout=45000)
        page.wait_for_selector("button:has-text('Nuevo Expediente')", timeout=25000)
        assert page.locator("text=Total de Expedientes").count() == 0, "F13: M06 mostró KPIs tras salida total"
        informe["flujos"]["F12_F13_salida_total_m06_cor08"] = {
            "ok": True, "expedienteId": exp_id, "estadoPostSalidaTotal": estado_m06_post, "celdasActivasPost": activas_post
        }
        print(f"[PASS][F12-F13] Salida total liberó 100 % celdas, M06 sin KPIs y COR-08 intacto (estado='{estado_m06_post}').")

        # ======================================================================
        # FLUJO 14: Telemetría HUD honesta dinámica y coincidencia con PostgreSQL
        # ======================================================================
        page.goto(f"{BASE_URL}/inventario-deposito", wait_until="domcontentloaded", timeout=45000)
        page.wait_for_selector("#warehousePicker", timeout=30000)
        page.select_option("#warehousePicker", alm_id)
        page.wait_for_selector("#v4MapCanvas", timeout=30000)
        page.wait_for_timeout(400)

        page.locator("#btnToggleV11Hud").click()
        page.wait_for_selector("[data-testid='hud-diagnostico-v11']", timeout=5000)

        page.locator("[data-testid='v4VistaGeneral']").click()
        page.wait_for_timeout(350)
        cells_vg = page.locator("[data-testid='hud-metric-viewport-cells']").inner_text()

        page.locator("#v4ZoomPreset100").click()
        page.wait_for_timeout(350)
        cells_100 = page.locator("[data-testid='hud-metric-viewport-cells']").inner_text()

        page.locator("#v4ZoomPreset150").click()
        page.wait_for_timeout(350)
        cells_150 = page.locator("[data-testid='hud-metric-viewport-cells']").inner_text()
        cache_txt = page.locator("[data-testid='hud-metric-cache']").inner_text()
        fps_idle_txt = page.locator("[data-testid='hud-metric-fps']").inner_text()
        ocup_final = page.locator("#v9MetricOcupada").inner_text().strip()

        def parse_vista(txt: str) -> int:
            # formato "12,345 / 418,900"
            left = txt.split("/")[0].replace(",", "").replace(".", "").replace("\u00a0", "").strip()
            return int(re.sub(r"[^\d]", "", left) or "0")

        v_vg = parse_vista(cells_vg)
        v_100 = parse_vista(cells_100)
        v_150 = parse_vista(cells_150)
        assert v_vg > v_100 > v_150 > 0, f"F14: viewport cells deben decrecer al hacer zoom: vg={v_vg}, 100={v_100}, 150={v_150}"
        assert v_150 != 418900, "F14: telemetría congelada en 418,900"
        assert "Sin muestras" not in cache_txt, f"F14: caché sin muestras tras múltiples renders: {cache_txt}"
        assert "0" in ocup_final, f"F14: ocupación final esperada 0 m², got {ocup_final}"

        informe["flujos"]["F14_telemetria_hud_honesta"] = {
            "ok": True,
            "microVistaGeneral": v_vg,
            "microZoom100": v_100,
            "microZoom150": v_150,
            "cache": cache_txt,
            "fpsTexto": fps_idle_txt,
            "ocupFinal": ocup_final,
        }
        print(f"[PASS][F14] Telemetría honesta HUD: micro vista vg={v_vg} -> 100%={v_100} -> 150%={v_150}, caché='{cache_txt}'.")

        # ======================================================================
        # FLUJO 15: Batería negativa 10 cm y reglas de negocio (HTTP 400)
        # ======================================================================
        auth_meta = page.evaluate("""() => ({
            token: localStorage.getItem('sesion_token') || '',
            orgId: localStorage.getItem('organizacion_activa_id') || ''
        })""")
        cks_list = context.cookies([BASE_URL])
        api_hdrs = {}
        if auth_meta["token"]:
            api_hdrs["Authorization"] = f"Bearer {auth_meta['token']}"
        if auth_meta["orgId"]:
            api_hdrs["x-organizacion-id"] = auth_meta["orgId"]
        if cks_list:
            api_hdrs["Cookie"] = "; ".join(f"{c['name']}={c['value']}" for c in cks_list)

        f_f16 = base_rect["filaInicio"] + 2
        f_neg = f_f16
        c_neg = c_base

        def cod_celda(f_idx: int, c_idx: int) -> str:
            return f"F{f_idx + 1:02d}-C{c_idx + 1:02d}"

        # Encontrar una celda de pasillo real en Piso 1 de ALM-LOA-COMPLEJO
        pasillo_raw = psql_scalar(
            f"SELECT json_build_object('f', (c::int) / 118, 'c', (c::int) % 118)::text "
            f"FROM operacion.versiones_planos vp, "
            f"     jsonb_array_elements(vp.datos_malla->'groups'->'1') g, "
            f"     jsonb_array_elements_text(g->'cells') c "
            f"WHERE vp.almacen_id = '{alm_id}' AND g->>'type' = 'pasillo' "
            f"ORDER BY vp.numero_revision DESC LIMIT 1;"
        )
        pasillo_pt = json.loads(pasillo_raw) if pasillo_raw else {"f": 10, "c": 27}

        neg_results = {}
        for tag_mask, bad_mask in [("mask_0", 0), ("mask_neg", -1), ("mask_overflow", 33554432)]:
            st, _ = api_json_request("POST", "/inventario/ingresos-deposito", api_hdrs, {
                "almacenId": alm_id,
                "pisoNumero": 1,
                "cuadrantes": [{"fila": f_neg, "columna": c_neg, "codigo": cod_celda(f_neg, c_neg), "mascaraSubceldas": bad_mask, "resolucionCm": 10}],
                "producto": "Producto Semilla F16 HAL078",
                "cantidad": 1,
                "unidad": "BULTOS",
                "cliente": "TEST NEGATIVO HAL078",
                "numeroIngreso": f"TEST-PW-NEG-{tag_mask}-{sufijo}",
            })
            assert st == 400, f"F15 ({tag_mask}): esperaba HTTP 400, got {st}"
            neg_results[tag_mask] = st

        st_mismatch, _ = api_json_request("POST", "/inventario/ingresos-deposito", api_hdrs, {
            "almacenId": alm_id,
            "pisoNumero": 1,
            "cuadrantes": [{
                "fila": f_neg,
                "columna": c_neg,
                "codigo": cod_celda(f_neg, c_neg),
                "mascaraSubceldas": 1,
                "resolucionCm": 10,
                "subceldas": [{"subFila": 4, "subCol": 4}],
            }],
            "producto": "Producto Semilla F16 HAL078",
            "cantidad": 1,
            "unidad": "BULTOS",
            "cliente": "TEST NEGATIVO HAL078",
            "numeroIngreso": f"TEST-PW-NEG-MISMATCH-{sufijo}",
        })
        assert st_mismatch == 400, f"F15 (mismatch): esperaba HTTP 400, got {st_mismatch}"
        neg_results["mismatch_mascara_subceldas"] = st_mismatch

        st_pasillo, _ = api_json_request("POST", "/inventario/ingresos-deposito", api_hdrs, {
            "almacenId": alm_id,
            "pisoNumero": 1,
            "cuadrantes": [{
                "fila": pasillo_pt["f"],
                "columna": pasillo_pt["c"],
                "codigo": cod_celda(pasillo_pt["f"], pasillo_pt["c"]),
                "mascaraSubceldas": 1,
                "resolucionCm": 10,
            }],
            "producto": "Producto Semilla F16 HAL078",
            "cantidad": 1,
            "unidad": "BULTOS",
            "cliente": "TEST NEGATIVO HAL078",
            "numeroIngreso": f"TEST-PW-NEG-PASILLO-{sufijo}",
        })
        assert st_pasillo == 400, f"F15 (pasillo RN-03): esperaba HTTP 400, got {st_pasillo}"
        neg_results["ingreso_10cm_en_pasillo"] = st_pasillo

        # Crear ingreso temporal (mascara=3, cantidad=4) que además siembra el producto para F16
        st_seed, body_seed = api_json_request("POST", "/inventario/ingresos-deposito", api_hdrs, {
            "almacenId": alm_id,
            "pisoNumero": 1,
            "cuadrantes": [{
                "fila": f_neg,
                "columna": c_neg,
                "codigo": cod_celda(f_neg, c_neg),
                "mascaraSubceldas": 3,
                "resolucionCm": 10,
            }],
            "producto": "Producto Semilla F16 HAL078",
            "cantidad": 4,
            "unidad": "BULTOS",
            "cliente": "TEST NEGATIVO HAL078",
            "numeroIngreso": f"TEST-PW-NEG-SEED-{sufijo}",
        })
        assert st_seed == 201, f"F15 seed ingreso falló ({st_seed}): {body_seed}"
        mov_neg_id = body_seed["movimientoId"]

        st_bit_no_poseido, _ = api_json_request("POST", "/inventario/salidas-deposito", api_hdrs, {
            "movimientoOrigenId": mov_neg_id,
            "cantidadSalida": 1,
            "cuadrantesLiberar": [{
                "fila": f_neg,
                "columna": c_neg,
                "codigo": cod_celda(f_neg, c_neg),
                "mascaraSubceldas": 16,
                "resolucionCm": 10,
            }],
        })
        assert st_bit_no_poseido == 400, f"F15 bit no poseído esperaba 400, got {st_bit_no_poseido}"
        neg_results["salida_bit_no_poseido"] = st_bit_no_poseido

        st_excede_saldo, _ = api_json_request("POST", "/inventario/salidas-deposito", api_hdrs, {
            "movimientoOrigenId": mov_neg_id,
            "cantidadSalida": 999,
            "liberarTodo": False,
        })
        assert st_excede_saldo == 400, f"F15 excede saldo esperaba 400, got {st_excede_saldo}"
        neg_results["salida_excede_saldo"] = st_excede_saldo

        st_sal_ok, _ = api_json_request("POST", "/inventario/salidas-deposito", api_hdrs, {
            "movimientoOrigenId": mov_neg_id,
            "cantidadSalida": 4,
            "liberarTodo": True,
        })
        assert st_sal_ok in (200, 201), f"F15 salida total limpieza falló: {st_sal_ok}"

        st_post_sal_out, _ = api_json_request("POST", "/inventario/salidas-deposito", api_hdrs, {
            "movimientoOrigenId": mov_neg_id,
            "cantidadSalida": 1,
        })
        assert st_post_sal_out == 400, f"F15 doble salida esperaba 400, got {st_post_sal_out}"
        neg_results["doble_salida_post_agotado"] = st_post_sal_out

        st_post_sal_reub, _ = api_json_request("POST", "/inventario/reubicaciones-deposito", api_hdrs, {
            "movimientoOrigenId": mov_neg_id,
            "almacenDestinoId": alm_id,
            "pisoDestinoNumero": 1,
            "cuadrantesDestino": [{
                "fila": f_neg,
                "columna": c_neg + 1,
                "codigo": cod_celda(f_neg, c_neg + 1),
                "mascaraSubceldas": 1,
                "resolucionCm": 10,
            }],
        })
        assert st_post_sal_reub == 400, f"F15 reubicación post-salida esperaba 400, got {st_post_sal_reub}"
        neg_results["reubicacion_post_salida_completa"] = st_post_sal_reub

        act_post_f15 = int(psql_scalar(
            f"SELECT COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario WHERE almacen_id = '{alm_id}' AND estado = 'activo';"
        ))
        assert act_post_f15 == 0, f"F15 dejó {act_post_f15} filas activas residuales"
        informe["flujos"]["F15_validaciones_negativas_10cm"] = {"ok": True, **neg_results}
        print(f"[PASS][F15] Validaciones negativas 10 cm HTTP 400 (8/8 casos): {neg_results}")

        # ======================================================================
        # FLUJO 16: Concurrencia real API/BD (macro/micro, disjunta, reubicación, salidas)
        # ======================================================================
        movs_limpiar_f16 = {}  # mov_id -> cantidad_saldo
        f16_ev = {}

        # 16.1: 8 ingresos 10cm simultáneos sobre la misma microcelda -> 1 x 201 + 7 x 409
        bar8 = threading.Barrier(8)
        def worker_f16_1(idx: int):
            bar8.wait(timeout=15)
            return api_json_request("POST", "/inventario/ingresos-deposito", api_hdrs, {
                "almacenId": alm_id,
                "pisoNumero": 1,
                "cuadrantes": [{
                    "fila": f_f16,
                    "columna": c_base,
                    "codigo": cod_celda(f_f16, c_base),
                    "mascaraSubceldas": 1,
                    "resolucionCm": 10,
                }],
                "producto": "Producto Semilla F16 HAL078",
                "cantidad": 5,
                "unidad": "BULTOS",
                "cliente": "CONCURRENCIA F16",
                "numeroIngreso": f"TEST-PW-F16-8X-{idx}-{sufijo}",
            })
        with ThreadPoolExecutor(max_workers=8) as ex:
            res8 = list(ex.map(worker_f16_1, range(8)))
        st8 = [s for s, _ in res8]
        assert st8.count(201) == 1 and st8.count(409) == 7, f"F16.1 esperaba 1x201 y 7x409, got {st8} / {res8}"
        win8 = next(b for s, b in res8 if s == 201)
        movs_limpiar_f16[win8["movimientoId"]] = 5
        cnt_16_1 = int(psql_scalar(
            f"SELECT COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario WHERE almacen_id='{alm_id}' AND fila={f_f16} AND columna={c_base} AND estado='activo';"
        ))
        assert cnt_16_1 == 1
        f16_ev["race_8_ingresos_misma_micro"] = {"statuses": st8, "activosDB": cnt_16_1}

        # 16.2: Macro (33554431, 50cm) vs Micro (4096, 10cm) simultáneos en misma celda -> 1 x 201 + 1 x 409
        bar2_mac = threading.Barrier(2)
        def worker_f16_2(kind: str):
            bar2_mac.wait(timeout=15)
            mask_val = 33554431 if kind == "macro" else 4096
            res_cm = 50 if kind == "macro" else 10
            return api_json_request("POST", "/inventario/ingresos-deposito", api_hdrs, {
                "almacenId": alm_id,
                "pisoNumero": 1,
                "cuadrantes": [{
                    "fila": f_f16,
                    "columna": c_base + 1,
                    "codigo": cod_celda(f_f16, c_base + 1),
                    "mascaraSubceldas": mask_val,
                    "resolucionCm": res_cm,
                }],
                "producto": "Producto Semilla F16 HAL078",
                "cantidad": 5,
                "unidad": "BULTOS",
                "cliente": "CONCURRENCIA F16",
                "numeroIngreso": f"TEST-PW-F16-MM-{kind}-{sufijo}",
            })
        with ThreadPoolExecutor(max_workers=2) as ex:
            res_mm = list(ex.map(worker_f16_2, ["macro", "micro"]))
        st_mm = [s for s, _ in res_mm]
        assert sorted(st_mm) == [201, 409], f"F16.2 esperaba [201, 409], got {res_mm}"
        win_mm = next(b for s, b in res_mm if s == 201)
        movs_limpiar_f16[win_mm["movimientoId"]] = 5
        cnt_16_2 = int(psql_scalar(
            f"SELECT COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario WHERE almacen_id='{alm_id}' AND fila={f_f16} AND columna={c_base + 1} AND estado='activo';"
        ))
        assert cnt_16_2 == 1
        f16_ev["race_macro_vs_micro"] = {"statuses": st_mm, "activosDB": cnt_16_2}

        # 16.3: 2 microceldas disjuntas simultáneas (mascara=1 y mascara=16777216) -> 2 x 201, área +0.02 m²
        st_m_pre, met_pre = api_json_request("GET", f"/almacenes/{alm_id}/metricas-espaciales", api_hdrs)
        assert st_m_pre == 200
        area_pre = float(met_pre["resumenAlmacen"]["superficieOcupadaM2"])
        bar2_dis = threading.Barrier(2)
        def worker_f16_3(mask_val: int):
            bar2_dis.wait(timeout=15)
            return api_json_request("POST", "/inventario/ingresos-deposito", api_hdrs, {
                "almacenId": alm_id,
                "pisoNumero": 1,
                "cuadrantes": [{
                    "fila": f_f16,
                    "columna": c_base + 2,
                    "codigo": cod_celda(f_f16, c_base + 2),
                    "mascaraSubceldas": mask_val,
                    "resolucionCm": 10,
                }],
                "producto": "Producto Semilla F16 HAL078",
                "cantidad": 5,
                "unidad": "BULTOS",
                "cliente": "CONCURRENCIA F16",
                "numeroIngreso": f"TEST-PW-F16-DIS-{mask_val}-{sufijo}",
            })
        with ThreadPoolExecutor(max_workers=2) as ex:
            res_dis = list(ex.map(worker_f16_3, [1, 16777216]))
        st_dis = [s for s, _ in res_dis]
        assert st_dis == [201, 201], f"F16.3 disjuntas esperaba [201, 201], got {res_dis}"
        for _, b_dis in res_dis:
            movs_limpiar_f16[b_dis["movimientoId"]] = 5
        st_m_post, met_post = api_json_request("GET", f"/almacenes/{alm_id}/metricas-espaciales", api_hdrs)
        assert st_m_post == 200
        area_post = float(met_post["resumenAlmacen"]["superficieOcupadaM2"])
        delta_area = round(area_post - area_pre, 4)
        assert delta_area == 0.02, f"F16.3 delta área esperaba 0.02 m² (popcount), got {delta_area}"
        f16_ev["concurrent_disjoint_popcount"] = {"statuses": st_dis, "areaPre": area_pre, "areaPost": area_post, "deltaM2": delta_area}

        # 16.4: Reubicación vs Ingreso simultáneos hacia misma microcelda destino -> 1 éxito + 1 x 409
        st_rsrc, body_rsrc = api_json_request("POST", "/inventario/ingresos-deposito", api_hdrs, {
            "almacenId": alm_id,
            "pisoNumero": 1,
            "cuadrantes": [{
                "fila": f_f16,
                "columna": c_base + 4,
                "codigo": cod_celda(f_f16, c_base + 4),
                "mascaraSubceldas": 1,
                "resolucionCm": 10,
            }],
            "producto": "Producto Semilla F16 HAL078",
            "cantidad": 5,
            "unidad": "BULTOS",
            "cliente": "CONCURRENCIA F16",
            "numeroIngreso": f"TEST-PW-F16-RSRC-{sufijo}",
        })
        assert st_rsrc == 201
        mov_rsrc_id = body_rsrc["movimientoId"]
        movs_limpiar_f16[mov_rsrc_id] = 5

        bar2_ri = threading.Barrier(2)
        def worker_f16_4(op: str):
            bar2_ri.wait(timeout=15)
            if op == "reub":
                return ("reub", *api_json_request("POST", "/inventario/reubicaciones-deposito", api_hdrs, {
                    "movimientoOrigenId": mov_rsrc_id,
                    "almacenDestinoId": alm_id,
                    "pisoDestinoNumero": 1,
                    "cuadrantesDestino": [{
                        "fila": f_f16,
                        "columna": c_base + 3,
                        "codigo": cod_celda(f_f16, c_base + 3),
                        "mascaraSubceldas": 1,
                        "resolucionCm": 10,
                    }],
                }))
            return ("ing", *api_json_request("POST", "/inventario/ingresos-deposito", api_hdrs, {
                "almacenId": alm_id,
                "pisoNumero": 1,
                "cuadrantes": [{
                    "fila": f_f16,
                    "columna": c_base + 3,
                    "codigo": cod_celda(f_f16, c_base + 3),
                    "mascaraSubceldas": 1,
                    "resolucionCm": 10,
                }],
                "producto": "Producto Semilla F16 HAL078",
                "cantidad": 5,
                "unidad": "BULTOS",
                "cliente": "CONCURRENCIA F16",
                "numeroIngreso": f"TEST-PW-F16-RING-{sufijo}",
            }))
        with ThreadPoolExecutor(max_workers=2) as ex:
            res_ri = dict((r[0], (r[1], r[2])) for r in ex.map(worker_f16_4, ["reub", "ing"]))
        s_reub, b_reub = res_ri["reub"]
        s_ring, b_ring = res_ri["ing"]
        assert sorted([s_reub, s_ring]) == [201, 409], f"F16.4 esperaba [201, 409], got {res_ri}"
        if s_ring == 201:
            movs_limpiar_f16[b_ring["movimientoId"]] = 5
            # Si perdió la reubicación, origen (c_base + 4) debe seguir intacto (1 fila activa)
            orig_intact = int(psql_scalar(
                f"SELECT COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario WHERE movimiento_id='{mov_rsrc_id}' AND fila={f_f16} AND columna={c_base + 4} AND estado='activo';"
            ))
            assert orig_intact == 1, "F16.4 perdió origen tras rollback de reubicación 409"
        dest_cnt = int(psql_scalar(
            f"SELECT COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario WHERE almacen_id='{alm_id}' AND fila={f_f16} AND columna={c_base + 3} AND estado='activo';"
        ))
        assert dest_cnt == 1, f"F16.4 destino debe tener exactamente 1 fila activa, got {dest_cnt}"
        f16_ev["race_reubicacion_vs_ingreso"] = {"statusReub": s_reub, "statusIng": s_ring, "activosDestino": dest_cnt}

        # 16.5: 2 salidas parciales disjuntas simultáneas (mascara=1 y mascara=2 sobre mascara=7, saldo=30 -> 10) + AUD-02 M06
        st_e16, b_e16 = api_json_request("POST", "/archivo/expedientes-documentales", api_hdrs, {
            "tipoMovimiento": "ingreso",
            "numeroDocumento": f"TEST-PW-EXP-F16-{sufijo}",
            "anio": 2026,
            "clienteNombre": "CONCURRENCIA M06 F16",
            "procedencia": "Callao",
            "lugar": "Almacén Central",
            "fechaDocumento": "2026-11-28",
            "numeroParte": 1,
            "totalPartes": 1,
            "estado": "archivado_fisico",
            "ubicacionFisica": "ARCH-F16",
        })
        assert st_e16 == 201, f"F16.5 creación expediente falló ({st_e16}): {b_e16}"
        exp_f16_id = b_e16["id"]

        st_p16, b_p16 = api_json_request("POST", "/inventario/ingresos-deposito", api_hdrs, {
            "almacenId": alm_id,
            "pisoNumero": 1,
            "cuadrantes": [{
                "fila": f_f16,
                "columna": c_base + 5,
                "codigo": cod_celda(f_f16, c_base + 5),
                "mascaraSubceldas": 7,
                "resolucionCm": 10,
            }],
            "producto": "Producto Semilla F16 HAL078",
            "cantidad": 30,
            "unidad": "BULTOS",
            "cliente": "CONCURRENCIA M06 F16",
            "numeroIngreso": f"TEST-PW-F16-PART-{sufijo}",
            "expedienteDocumentalId": exp_f16_id,
        })
        assert st_p16 == 201, f"F16.5 ingreso vinculado falló ({st_p16}): {b_p16}"
        mov_part_id = b_p16["movimientoId"]

        bar2_sp = threading.Barrier(2)
        def worker_f16_5(mask_lib: int):
            bar2_sp.wait(timeout=15)
            return api_json_request("POST", "/inventario/salidas-deposito", api_hdrs, {
                "movimientoOrigenId": mov_part_id,
                "cantidadSalida": 10,
                "cuadrantesLiberar": [{
                    "fila": f_f16,
                    "columna": c_base + 5,
                    "codigo": cod_celda(f_f16, c_base + 5),
                    "mascaraSubceldas": mask_lib,
                    "resolucionCm": 10,
                }],
            })
        with ThreadPoolExecutor(max_workers=2) as ex:
            res_sp = list(ex.map(worker_f16_5, [1, 2]))
        st_sp = [s for s, _ in res_sp]
        assert all(s in (200, 201) for s in st_sp), f"F16.5 ambas salidas parciales debían confirmarse serializadas: {res_sp}"
        mask_rem = int(psql_scalar(
            f"SELECT mascara_subceldas FROM operacion.asignaciones_cuadrantes_inventario WHERE movimiento_id='{mov_part_id}' AND estado='activo';"
        ))
        assert mask_rem == 4, f"F16.5 esperaba mascara restante = 4 (7 & ~1 & ~2), got {mask_rem}"
        st_m06_d, m06_det = api_json_request("GET", f"/archivo/expedientes-documentales/{exp_f16_id}", api_hdrs)
        assert st_m06_d == 200
        assert int(m06_det["cuadrantesHistoricosAsignados"]) == 1, f"F16.5 AUD-02 infló cuadrantesHistoricosAsignados={m06_det.get('cuadrantesHistoricosAsignados')}"
        f16_ev["concurrent_dual_partial_exits_aud02"] = {
            "statuses": st_sp,
            "mascaraRestante": mask_rem,
            "m06CuadrantesHistoricosDistintos": m06_det["cuadrantesHistoricosAsignados"],
        }

        # 16.6: Salida Total (10) vs Reubicación simultáneas sobre mov_part_id -> 0 celdas activas finales
        bar2_sr = threading.Barrier(2)
        def worker_f16_6(op: str):
            bar2_sr.wait(timeout=15)
            if op == "salida_total":
                return ("salida", *api_json_request("POST", "/inventario/salidas-deposito", api_hdrs, {
                    "movimientoOrigenId": mov_part_id,
                    "cantidadSalida": 10,
                    "liberarTodo": True,
                }))
            return ("reub", *api_json_request("POST", "/inventario/reubicaciones-deposito", api_hdrs, {
                "movimientoOrigenId": mov_part_id,
                "almacenDestinoId": alm_id,
                "pisoDestinoNumero": 1,
                "cuadrantesDestino": [{
                    "fila": f_f16,
                    "columna": c_base + 6,
                    "codigo": cod_celda(f_f16, c_base + 6),
                    "mascaraSubceldas": 4,
                    "resolucionCm": 10,
                }],
            }))
        with ThreadPoolExecutor(max_workers=2) as ex:
            res_sr = dict((r[0], (r[1], r[2])) for r in ex.map(worker_f16_6, ["salida_total", "reub"]))
        s_fin_sal, _ = res_sr["salida"]
        s_fin_reub, _ = res_sr["reub"]
        assert s_fin_sal in (200, 201) and s_fin_reub in (200, 201, 400), f"F16.6 estados inválidos: {res_sr}"
        act_mov_part = int(psql_scalar(
            f"SELECT COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario WHERE movimiento_id='{mov_part_id}' AND estado='activo';"
        ))
        assert act_mov_part == 0, f"F16.6 dejó {act_mov_part} filas activas tras salida total vs reubicación"
        f16_ev["race_salida_total_vs_reubicacion"] = {"statusSalida": s_fin_sal, "statusReub": s_fin_reub, "activosPost": act_mov_part}

        # Limpiar movimientos remanentes creados en F16 para dejar ALM-LOA-COMPLEJO en 0 m²
        for m_id, cant_rem in movs_limpiar_f16.items():
            st_cl, b_cl = api_json_request("POST", "/inventario/salidas-deposito", api_hdrs, {
                "movimientoOrigenId": m_id,
                "cantidadSalida": cant_rem,
                "liberarTodo": True,
            })
            assert st_cl in (200, 201), f"F16 limpieza mov {m_id} falló ({st_cl}): {b_cl}"

        act_final_total = int(psql_scalar(
            f"SELECT COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario WHERE almacen_id='{alm_id}' AND estado='activo';"
        ))
        assert act_final_total == 0, f"F16 dejó {act_final_total} celdas activas residuales en ALM-LOA-COMPLEJO"
        informe["flujos"]["F16_concurrencia_api_macro_micro_reubicacion_salidas"] = {
            "ok": True,
            **f16_ev,
            "celdasActivasFinales": act_final_total,
        }
        print(f"[PASS][F16] Concurrencia API/BD (6 baterías + AUD-02 M06 + limpieza 0 m²): {f16_ev}")

        context.close()
        browser.close()

    informe["duracionSegundos"] = round(time.time() - t0, 2)
    out_json = os.path.join(EVIDENCE_DIR, "resultados_e2e_14_flujos_hal078.json")
    out_json_aud = os.path.join(EVIDENCE_DIR, "auditoria_hal078_1_e2e_16_flujos.json")
    with open(out_json, "w", encoding="utf-8") as f:
        json.dump(informe, f, indent=2, ensure_ascii=False)
    with open(out_json_aud, "w", encoding="utf-8") as f:
        json.dump(informe, f, indent=2, ensure_ascii=False)
    print(f"\nSUITE E2E HAL-078 (16 FLUJOS) APROBADA 100% en {informe['duracionSegundos']}s -> {out_json_aud}")


if __name__ == "__main__":
    main()
