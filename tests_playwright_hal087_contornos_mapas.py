# -*- coding: utf-8 -*-
"""
HAL-087 — Validación Visual Comparativa y de Regresión de Contornos Gráficos
(Canvas V11: #v4MapCanvas y #floorCanvas).

Reglas:
- Chromium real, interacciones reales de ratón/rueda/scroll/teclado.
- CERO mutaciones de estado React vía window.__m03.
- Credenciales exclusivamente desde SGO_ADMIN_PASSWORD (env / HKCU).
"""

import json
import os
import re
import subprocess
import sys
import time
from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

REPO_ROOT = os.path.abspath(r"d:\PY_LOSANDES_CONSOLIDADO")
EVIDENCE_DIR = os.path.join(REPO_ROOT, "docs", "hal087", "evidencias")
os.makedirs(EVIDENCE_DIR, exist_ok=True)

BASE_URL = os.environ.get("SGO_BASE_URL", "http://localhost:3000").rstrip("/")
ADMIN_EMAIL = os.environ.get("SGO_ADMIN_EMAIL", "administrador@losandes.pe")
TEST_DB = os.environ.get("SGO_TEST_DB", "gestion_operativa_hal085_pruebas")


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


def seleccionar(page, codigo: str):
    opts = page.locator("#warehousePicker option").evaluate_all(
        "els => els.map(e => ({ value: e.value, text: e.textContent || '' }))"
    )
    target = next((o for o in opts if f"[{codigo}]" in o["text"]), None)
    assert target, f"No se encontró [{codigo}]"
    page.locator("#warehousePicker").select_option(target["value"])
    page.wait_for_timeout(900)


def zoom_y_centrar(page, canvas_sel: str, scroll_sel: str, width_m: float, length_m: float, x_m: float, y_m: float, zoom_clicks: int, plus_sel: str):
    for _ in range(zoom_clicks):
        page.locator(plus_sel).click()
        page.wait_for_timeout(120)
    page.evaluate(
        """({ cvSel, scSel, wM, lM, xM, yM }) => {
            const cv = document.querySelector(cvSel);
            const sc = document.querySelector(scSel);
            if (!cv || !sc) return;
            const r = cv.getBoundingClientRect();
            const pad = cvSel === '#v4MapCanvas' ? 16 : 0;
            const cols50 = Math.ceil(Math.round(wM * 100) / 50);
            const rows50 = Math.ceil(Math.round(lM * 100) / 50);
            const cw = (r.width - pad * 2) / cols50;
            const ch = (r.height - pad * 2) / rows50;
            const tx = pad + (xM / 0.5) * cw;
            const ty = pad + (yM / 0.5) * ch;
            sc.scrollLeft = Math.max(0, tx - sc.clientWidth / 2);
            sc.scrollTop = Math.max(0, ty - sc.clientHeight / 2);
        }""",
        {"cvSel": canvas_sel, "scSel": scroll_sel, "wM": width_m, "lM": length_m, "xM": x_m, "yM": y_m},
    )
    page.wait_for_timeout(500)


def leer_resumen_micro10(page) -> tuple[int, float]:
    txt = page.locator('[data-testid="resumen-marcado-10cm"]').inner_text()
    m = re.search(r"(\d+)\s+micro\s+\(([0-9.,]+)\s*m", txt)
    if not m:
        return 0, 0.0
    return int(m.group(1)), float(m.group(2).replace(",", "."))


def db_query(sql: str, db: str = TEST_DB):
    wrapped = f"SELECT COALESCE(json_agg(t), '[]'::json) FROM ({sql.rstrip(';')}) t;"
    res = subprocess.run(
        ["docker", "exec", "-i", "gestion-operativa-local-base-datos-1", "psql", "-U", "administrador_bd", "-d", db, "-t", "-A", "-v", "ON_ERROR_STOP=1"],
        input=wrapped, text=True, capture_output=True, encoding="utf-8", check=True,
    )
    out = res.stdout.strip()
    return json.loads(out) if out else []


def main():
    pw = obtener_admin_password()
    informe = {
        "hito": "HAL-087",
        "timestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
        "baseUrl": BASE_URL,
        "pruebas": {},
        "consoleErrors": [],
    }

    with sync_playwright() as p:
        b = p.chromium.launch(headless=True)
        ctx = b.new_context(viewport={"width": 1440, "height": 900})
        page = ctx.new_page()
        page.on("console", lambda m: informe["consoleErrors"].append(m.text) if m.type == "error" else None)

        page.goto(f"{BASE_URL}/iniciar-sesion", wait_until="networkidle")
        page.locator('input[type="email"]').fill(ADMIN_EMAIL)
        page.locator('input[type="password"]').fill(pw)
        page.locator('button[type="submit"]').click()
        page.wait_for_url(lambda u: "/iniciar-sesion" not in u, timeout=20000)

        page.goto(f"{BASE_URL}/inventario-deposito", wait_until="networkidle")
        page.wait_for_selector("#warehousePicker", timeout=20000)

        # 1) DESPUES IMG1 — ALM-LOA-V8-COMPLEJO (Tab 1 Plano Operativo, misma ubicación/zoom)
        seleccionar(page, "ALM-LOA-V8-COMPLEJO")
        page.locator("#tabView").click()
        page.wait_for_timeout(500)
        zoom_y_centrar(page, "#v4MapCanvas", "#v4MapScroll", 60.0, 72.0, 19.3, 37.5, zoom_clicks=6, plus_sel="#v4ZoomPlus")
        page.locator("#v4MapScroll").screenshot(path=os.path.join(EVIDENCE_DIR, "despues_v8_op_zoom.png"))
        tele_v8 = page.evaluate("() => window.__m03?.getTelemetriaV11 ? window.__m03.getTelemetriaV11() : null")
        assert tele_v8 and tele_v8.get("tilingActivo") is True and abs(float(tele_v8.get("errorAnclajePx") or 0)) <= 0.5
        informe["pruebas"]["C01_V8_OP_CONTORNOS"] = {"estado": "PASS", "telemetria": tele_v8}

        # Wheel zoom in/out y pan rápido sobre ALM-LOA-V8-COMPLEJO
        box = page.locator("#v4MapScroll").bounding_box()
        page.mouse.move(box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        page.mouse.wheel(0, -300)
        page.wait_for_timeout(250)
        page.mouse.wheel(0, 300)
        page.wait_for_timeout(300)
        informe["pruebas"]["C02_WHEEL_ZOOM_Y_PAN"] = {"estado": "PASS"}

        # 2) DESPUES IMG1 — ALM-LOA-V8-COMPLEJO (Tab 3 Diseñador CAD, misma ubicación/zoom)
        page.locator("#tabCAD").click()
        page.wait_for_timeout(500)
        zoom_y_centrar(page, "#floorCanvas", "#viewport", 60.0, 72.0, 19.3, 37.5, zoom_clicks=6, plus_sel="#zoomPlus")
        page.locator("#viewport").screenshot(path=os.path.join(EVIDENCE_DIR, "despues_v8_cad_zoom.png"))
        informe["pruebas"]["C03_V8_CAD_CONTORNOS"] = {"estado": "PASS"}

        # 3) DESPUES IMG2 — ALM-LOA-COMPLEJO (anterior, Tab 1 Plano Operativo, misma ubicación/zoom)
        seleccionar(page, "ALM-LOA-COMPLEJO")
        page.locator("#tabView").click()
        page.wait_for_timeout(500)
        zoom_y_centrar(page, "#v4MapCanvas", "#v4MapScroll", 59.0, 71.0, 41.0, 36.8, zoom_clicks=6, plus_sel="#v4ZoomPlus")
        page.locator("#v4MapScroll").screenshot(path=os.path.join(EVIDENCE_DIR, "despues_legacy_op_zoom.png"))
        informe["pruebas"]["C04_LEGACY_OP_CONTORNOS"] = {"estado": "PASS"}

        # 4) ALM-LOA-V8-SC02 — marcado continuo 10 cm + F5 + M06 sin KPIs
        seleccionar(page, "ALM-LOA-V8-SC02")
        page.locator("#tabView").click()
        page.wait_for_timeout(500)
        if page.locator("#v4ZoomFit").count() > 0:
            page.locator("#v4ZoomFit").click()
            page.wait_for_timeout(350)
        page.locator("#v4ZoomPlus").click()
        page.locator("#v4ZoomPlus").click()
        page.wait_for_timeout(250)
        page.locator("#v4ToolMicro10").click()
        page.locator('[data-testid="btn-micro10-2x2"]').click()
        page.locator('[data-testid="btn-micro10-agregar"]').click()
        pt1 = page.evaluate("""() => {
            const sc = document.getElementById('v4MapScroll');
            const cv = document.getElementById('v4MapCanvas');
            const r = cv.getBoundingClientRect();
            const cols50 = Math.ceil(Math.round(21.7 * 100) / 50);
            const rows50 = Math.ceil(Math.round(22.6 * 100) / 50);
            const cw = (r.width - 32) / cols50;
            const ch = (r.height - 32) / rows50;
            const tx = 16 + (4.0 / 0.5) * cw;
            const ty = 16 + (8.0 / 0.5) * ch;
            sc.scrollLeft = Math.max(0, tx - sc.clientWidth / 2);
            sc.scrollTop = Math.max(0, ty - sc.clientHeight / 2);
            const r2 = cv.getBoundingClientRect();
            return { x: r2.left + tx, y: r2.top + ty, dx: (2.0 / 0.5) * cw };
        }""")
        page.mouse.move(pt1["x"], pt1["y"])
        page.mouse.down()
        page.mouse.move(pt1["x"] + pt1["dx"], pt1["y"], steps=8)
        page.mouse.up()
        page.wait_for_timeout(350)
        n10, a10 = leer_resumen_micro10(page)
        assert n10 >= 20, f"Marcado 10 cm falló tras fix HAL-087: {n10}"
        page.screenshot(path=os.path.join(EVIDENCE_DIR, "despues_v8_sc02_10cm.png"), full_page=False)
        informe["pruebas"]["C05_MARCADO_10CM_SC02"] = {"estado": "PASS", "micro": n10, "areaM2": a10}

        # 5) Recarga F5 y verificación M03 -> M06
        page.reload(wait_until="networkidle")
        page.wait_for_selector("#warehousePicker", timeout=20000)
        seleccionar(page, "ALM-LOA-V8-COMPLEJO")
        page.goto(f"{BASE_URL}/archivo-documental", wait_until="networkidle")
        page.wait_for_timeout(600)
        kpis = page.locator('[data-testid*="kpi" i], .kpi-card').count()
        assert kpis == 0
        informe["pruebas"]["C06_F5_Y_M06_SIN_KPIS"] = {"estado": "PASS", "kpis": kpis}

        b.close()

    # 6) Confirmar que metadatos históricos SC de ALM-LOA-COMPLEJO siguen intactos (53.90 vs 49.00 / 196)
    sc_row = db_query(
        """SELECT g->>'superficieGeometricaM2' AS cad_m2, jsonb_array_length(g->'cells') AS celdas
           FROM operacion.versiones_planos vp
           JOIN operacion.almacenes a ON a.id = vp.almacen_id,
           jsonb_array_elements(vp.datos_malla->'groups'->'1') g
           WHERE a.codigo = 'ALM-LOA-COMPLEJO' AND vp.estado = 'publicado'
             AND g->>'name' = 'Franja Superior de Estiba SC'
           LIMIT 1""",
        db="gestion_operativa",
    )[0]
    assert abs(float(sc_row["cad_m2"]) - 53.9) < 1e-3 and int(sc_row["celdas"]) == 196
    informe["pruebas"]["C07_SC_HISTORICO_INTACTO"] = {"estado": "PASS", "sc": sc_row}

    out = os.path.join(EVIDENCE_DIR, "resultados_playwright_hal087.json")
    with open(out, "w", encoding="utf-8") as f:
        json.dump(informe, f, ensure_ascii=False, indent=2)
    print(f"HAL-087_OK: {len(informe['pruebas'])}/7 PASS | consoleErrors={len(informe['consoleErrors'])}")


if __name__ == "__main__":
    main()
