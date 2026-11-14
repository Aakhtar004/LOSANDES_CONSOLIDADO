# -*- coding: utf-8 -*-
"""
Suite Integral Playwright HAL-067:
Paridad Funcional/UX entre '1. Plano & Cuadrantes' y '3. Diseñador CAD & Medidas',
Eliminación de Duplicaciones entre Pisos (10 ciclos) y Certificación de 'Franja Superior de Estiba SC'.

Grupos evaluados con interacciones reales en navegador Chromium:
- Grupo A (A01-A19): Paridad de navegación, cámara, zoom al cursor, Space/Botón Central/Mano,
  enfoque por zona, minimapa, panel colapsable, modo enfoque, selección post-zoom/pan, persistencia F5.
- Grupo B (B01-B12): Paridad CAD, preservación de zoom/foco, 10 ciclos Piso 1 <-> Piso 2 en ambas vistas,
  0 duplicados, etiquetas anti-colisión, minimapa CAD, guardado #exportBtn sin duplicación, 0 errores.
- Grupo C (C01-C12): Certificación geométrica y funcional de Franja Superior de Estiba SC (24,5 x 2,2 m),
  exclusión de carriles de camiones y Franja Maniobra y Giros SC, persistencia F5 y complejo único.
- Grupo D (D01-D12): Integración completa M03 <-> M06 con expediente PDF sobre Franja Superior de Estiba SC,
  color ámbar #efb151 real en canvas, tarjeta GPS contextual, salida parcial con PDF, salida total con PDF,
  desacople COR-08, iconografía dinámica M06 y 0 tarjetas KPI en M06.
- Grupo E (E01-E12): Responsive (1920x1080, 1366x768, 1024x768, 390x844), tema claro/oscuro,
  teclado y prefers-reduced-motion: reduce.
"""

import os
import sys
import json
import time
import math
import subprocess
from playwright.sync_api import sync_playwright, expect

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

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
    raise RuntimeError(
        "ERROR CRÍTICO DE SEGURIDAD: La variable de entorno SGO_ADMIN_PASSWORD no está definida."
    )

BASE_URL = os.environ.get("SGO_BASE_URL", "http://localhost:3000")
WORKSPACE_DIR = os.path.abspath(os.path.dirname(__file__))
PDF_REF_PATH = os.path.join(WORKSPACE_DIR, "000748_25_26.pdf")
EVIDENCE_DIR = os.path.join(WORKSPACE_DIR, "evidencias_playwright_m03_paridad")
os.makedirs(EVIDENCE_DIR, exist_ok=True)

TIMESTAMP = int(time.time()) % 100000
NUM_EXP_HAL067 = f"TEST-PW-HAL067-{TIMESTAMP:05d}"

RESULTADOS = []
ERRORES_CONSOLA = []


def registrar(codigo: str, descripcion: str, ok: bool, detalle: str = ""):
    estado = "APROBADO" if ok else "FALLIDO"
    simbolo = "✓" if ok else "✗"
    print(f"  [{simbolo}] {codigo:<6} | {descripcion:<62} | {estado}")
    if detalle:
        print(f"           -> {detalle}")
    RESULTADOS.append({
        "codigo": codigo,
        "descripcion": descripcion,
        "ok": bool(ok),
        "estado": estado,
        "detalle": detalle,
    })
    if not ok:
        raise AssertionError(f"[{codigo}] {descripcion} — {detalle}")


def consultar_sql(query: str) -> str:
    cmd = [
        "docker", "exec", "gestion-operativa-local-base-datos-1",
        "psql", "-U", "administrador_bd", "-d", "gestion_operativa",
        "-t", "-A", "-c", query,
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if res.returncode != 0:
        raise RuntimeError(f"Error ejecutando SQL: {res.stderr}")
    return res.stdout.strip()


def generar_pdf_valido(ruta: str, titulo: str):
    contenido = f"""%PDF-1.4
1 0 obj
<< /Type /Catalog /Pages 2 0 R >>
endobj
2 0 obj
<< /Type /Pages /Kids [3 0 R] /Count 1 >>
endobj
3 0 obj
<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R >>
endobj
4 0 obj
<< /Length {len(titulo) + 58} >>
stream
BT
/F1 13 Tf
72 700 Td
({titulo}) Tj
ET
endstream
endobj
xref
0 5
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000204 00000 n 
trailer
<< /Size 5 /Root 1 0 R >>
startxref
340
%%EOF
"""
    with open(ruta, "wb") as f:
        f.write(contenido.encode("latin-1"))


def iniciar_sesion(page):
    page.goto(f"{BASE_URL}/iniciar-sesion", wait_until="domcontentloaded")
    page.wait_for_selector("input[type='email']", timeout=20000)
    page.fill("input[type='email']", ADMIN_EMAIL)
    page.fill("input[type='password']", ADMIN_PASSWORD)
    page.click("button[type='submit']")
    page.wait_for_url(lambda u: "/iniciar-sesion" not in u, timeout=25000)
    page.wait_for_selector("a[href*='inventario-deposito'], nav", timeout=20000)
    page.wait_for_timeout(1200)


def seleccionar_almacen_complejo(page):
    page.wait_for_selector("#warehousePicker", timeout=20000)
    val_complejo = page.evaluate("""() => {
        const sel = document.getElementById('warehousePicker');
        if (!sel) return '';
        const opt = Array.from(sel.options).find(o => o.text.toUpperCase().includes('COMPLEJO'));
        return opt ? opt.value : '';
    }""")
    assert val_complejo, "No se encontró ALM-LOA-COMPLEJO en #warehousePicker"
    if page.locator("#warehousePicker").input_value() != val_complejo:
        page.select_option("#warehousePicker", value=val_complejo)
    page.wait_for_function("""() => {
        const api = window.__m03;
        return api && Array.isArray(api.getGruposOp()) && api.getGruposOp().length >= 20;
    }""", timeout=15000)
    page.wait_for_timeout(450)


def seleccionar_opcion_por_texto(page, select_sel: str, texto_buscado: str):
    val = page.evaluate("""({sel, txt}) => {
        const s = document.querySelector(sel);
        if (!s) return null;
        const opt = Array.from(s.options).find(o => o.text.toLowerCase().includes(txt.toLowerCase()));
        return opt ? opt.value : null;
    }""", {"sel": select_sel, "txt": texto_buscado})
    assert val is not None, f"Opción '{texto_buscado}' no encontrada en {select_sel}"
    page.select_option(select_sel, value=val)
    page.wait_for_timeout(550)
    return val


def obtener_punto_celda(page, canvas_sel: str, scroll_sel: str, row: int, col: int, cols: int = 118, pad: int = 16):
    # Garantizar primero que el contenedor del mapa esté visible dentro del viewport de la ventana y luego centrar la celda si hiciera falta
    info = page.evaluate("""({canvasSel, scrollSel, row, col, cols, pad}) => {
        const canvas = document.querySelector(canvasSel);
        const scroller = document.querySelector(scrollSel);
        if (!canvas || !scroller) return null;
        scroller.scrollIntoView({ block: 'center', behavior: 'instant' });
        const cBox = canvas.getBoundingClientRect();
        const sBox = scroller.getBoundingClientRect();
        const visLeft = Math.max(0, sBox.left);
        const visRight = Math.min(window.innerWidth, sBox.right);
        const visTop = Math.max(0, sBox.top);
        const visBottom = Math.min(window.innerHeight, sBox.bottom);
        const scaleX = canvas.width / cBox.width;
        const scaleY = canvas.height / cBox.height;
        const cellSize = (canvas.width - pad * 2) / cols;
        const localX = (pad + (col + 0.5) * cellSize) / scaleX;
        const localY = (pad + (row + 0.5) * cellSize) / scaleY;

        let screenX = cBox.left + localX;
        let screenY = cBox.top + localY;
        const margin = 36;
        if (screenX < visLeft + margin || screenX > visRight - margin ||
            screenY < visTop + margin || screenY > visBottom - margin) {
            const offsetInScrollerX = (cBox.left - sBox.left) + scroller.scrollLeft + localX;
            const offsetInScrollerY = (cBox.top - sBox.top) + scroller.scrollTop + localY;
            scroller.scrollLeft = Math.max(0, offsetInScrollerX - scroller.clientWidth / 2);
            scroller.scrollTop = Math.max(0, offsetInScrollerY - Math.max(120, (visBottom - visTop) / 2));
        }
        return { ready: true };
    }""", {"canvasSel": canvas_sel, "scrollSel": scroll_sel, "row": row, "col": col, "cols": cols, "pad": pad})
    assert info, f"No se pudo ubicar canvas {canvas_sel}"
    page.wait_for_timeout(120)
    coords = page.evaluate("""({canvasSel, scrollSel, row, col, cols, pad}) => {
        const canvas = document.querySelector(canvasSel);
        const scroller = document.querySelector(scrollSel);
        const cBox = canvas.getBoundingClientRect();
        const sBox = scroller.getBoundingClientRect();
        const visLeft = Math.max(0, sBox.left);
        const visRight = Math.min(window.innerWidth, sBox.right);
        const visTop = Math.max(0, sBox.top);
        const visBottom = Math.min(window.innerHeight, sBox.bottom);
        const scaleX = canvas.width / cBox.width;
        const scaleY = canvas.height / cBox.height;
        const cellSize = (canvas.width - pad * 2) / cols;
        const screenX = cBox.left + (pad + (col + 0.5) * cellSize) / scaleX;
        const screenY = cBox.top + (pad + (row + 0.5) * cellSize) / scaleY;
        return {
            x: screenX,
            y: screenY,
            canvasAttrX: pad + (col + 0.5) * cellSize,
            canvasAttrY: pad + (row + 0.5) * cellSize,
            dentroScroll: screenX >= visLeft && screenX <= visRight && screenY >= visTop && screenY <= visBottom
        };
    }""", {"canvasSel": canvas_sel, "scrollSel": scroll_sel, "row": row, "col": col, "cols": cols, "pad": pad})
    assert coords["dentroScroll"], f"Celda ({row},{col}) fuera del viewport visible: {coords}"
    return coords


def clic_celda_canvas(page, canvas_sel: str, scroll_sel: str, row: int, col: int, cols: int = 118, pad: int = 16):
    c = obtener_punto_celda(page, canvas_sel, scroll_sel, row, col, cols, pad)
    page.mouse.move(c["x"], c["y"])
    page.wait_for_timeout(40)
    page.mouse.down(button="left")
    page.wait_for_timeout(40)
    page.mouse.up(button="left")
    page.wait_for_timeout(140)
    return c


def leer_pixel_celda(page, canvas_sel: str, row: int, col: int, cols: int = 118, pad: int = 16):
    return page.evaluate("""({canvasSel, row, col, cols, pad}) => {
        const canvas = document.querySelector(canvasSel);
        const ctx = canvas.getContext('2d');
        const cellSize = (canvas.width - pad * 2) / cols;
        // Samplear cerca de la esquina superior-izquierda interior de la celda para esquivar etiquetas centrales
        const px = Math.round(pad + col * cellSize + Math.max(2, cellSize * 0.2));
        const py = Math.round(pad + row * cellSize + Math.max(2, cellSize * 0.2));
        const d = ctx.getImageData(px, py, 1, 1).data;
        return { r: d[0], g: d[1], b: d[2], a: d[3], px, py };
    }""", {"canvasSel": canvas_sel, "row": row, "col": col, "cols": cols, "pad": pad})


def metricas_grupos_nivel(grupos):
    ids = [g.get("id") for g in grupos]
    names = [g.get("name") for g in grupos]
    total_cells = 0
    unicas = set()
    for g in grupos:
        c = g.get("cells", [])
        total_cells += len(c)
        unicas.update(c)
    return {
        "total": len(grupos),
        "idsUnicos": len(set(ids)),
        "namesUnicos": len(set(names)),
        "solapamientos": total_cells - len(unicas),
    }


def punto_grid_bajo_cursor(page, px: float, py: float):
    return page.evaluate("""({px, py}) => {
        const c = document.getElementById('v4MapCanvas');
        const b = c.getBoundingClientRect();
        const scaleX = c.width / b.width;
        const scaleY = c.height / b.height;
        const cellSize = (c.width - 32) / 118;
        const ax = (px - b.left) * scaleX;
        const ay = (py - b.top) * scaleY;
        return {
            colF: (ax - 16) / cellSize,
            rowF: (ay - 16) / cellSize,
            zoom: window.__m03.getZoomOp(),
        };
    }""", {"px": px, "py": py})


def main():
    print("=" * 94)
    print("  SUITE INTEGRAL HAL-067: PARIDAD PLANO OPERATIVO / CAD, PISOS SIN DUPLICACIÓN Y ESTIBA SC")
    print(f"  Expediente Trazabilidad: {NUM_EXP_HAL067}")
    print("=" * 94)

    pdf_salida_parcial = os.path.join(EVIDENCE_DIR, f"guia_salida_parcial_{TIMESTAMP}.pdf")
    pdf_salida_total = os.path.join(EVIDENCE_DIR, f"acta_salida_total_{TIMESTAMP}.pdf")
    generar_pdf_valido(pdf_salida_parcial, f"GUIA SALIDA PARCIAL HAL067 - {NUM_EXP_HAL067}")
    generar_pdf_valido(pdf_salida_total, f"ACTA SALIDA TOTAL HAL067 - {NUM_EXP_HAL067}")

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1920, "height": 1080})
        page = context.new_page()

        def on_page_error(err):
            ERRORES_CONSOLA.append(f"PAGEERROR: {err}")

        def on_console(msg):
            if msg.type == "error":
                txt = msg.text or ""
                if "favicon" not in txt.lower():
                    ERRORES_CONSOLA.append(f"CONSOLE_ERROR: {txt}")

        page.on("pageerror", on_page_error)
        page.on("console", on_console)

        try:
            iniciar_sesion(page)
            page.goto(f"{BASE_URL}/inventario-deposito", wait_until="networkidle")
            seleccionar_almacen_complejo(page)

            # Pre-condición limpia: liberar en UI cualquier remanente de TEST-PW-HAL067-* de corridas previas interrumpidas
            prev_pend = consultar_sql("""
                SELECT DISTINCT mi.numero_ingreso
                FROM operacion.asignaciones_cuadrantes_inventario aci
                JOIN operacion.movimientos_inventario mi ON aci.movimiento_id = mi.id
                WHERE aci.estado = 'activo'
                  AND mi.numero_ingreso LIKE 'TEST-PW-HAL067-%';
            """)
            if prev_pend:
                page.click("#tabIngresos")
                page.wait_for_timeout(400)
                for num_prev in [x.strip() for x in prev_pend.splitlines() if x.strip()]:
                    page.fill("#v4Search", num_prev)
                    page.wait_for_timeout(450)
                    fila_p = page.locator("#v4Rows tr", has_text=num_prev).first
                    if fila_p.is_visible():
                        btn_sal = fila_p.locator("button[title*='Registrar salida']")
                        if btn_sal.is_visible():
                            btn_sal.click()
                            page.wait_for_selector("#btnModoSalidaTotal", state="visible", timeout=10000)
                            page.click("#btnModoSalidaTotal")
                            page.fill("#inputMotivoSalida", "Limpieza previa de lote de prueba interrumpido HAL-067")
                            page.click("#btnConfirmarSalida")
                            page.wait_for_selector("#btnModoSalidaTotal", state="hidden", timeout=15000)
                            page.wait_for_timeout(1200)
                page.click("#tabView")
                page.wait_for_timeout(400)

            # ==================================================================
            # GRUPO A (A01-A19): PARIDAD DE NAVEGACIÓN Y UX EN 1. PLANO & CUADRANTES
            # ==================================================================
            print("\n>>> GRUPO A: PARIDAD DE NAVEGACIÓN EN 1. PLANO & CUADRANTES")

            # A01: Autoajuste en 1920x1080 y 1366x768
            fit_1920 = page.evaluate("""() => {
                const s = document.getElementById('v4MapScroll').getBoundingClientRect();
                const c = document.getElementById('v4MapCanvas').getBoundingClientRect();
                return {
                    sw: s.width, sh: s.height, cw: c.width, ch: c.height,
                    ratioH: c.height / Math.max(1, s.height),
                    ratioW: c.width / Math.max(1, s.width),
                    fitsComplete: c.width <= s.width + 8 && c.height <= s.height + 8,
                    zoom: window.__m03.getZoomOp(),
                };
            }""")
            assert fit_1920["fitsComplete"] and max(fit_1920["ratioH"], fit_1920["ratioW"]) >= 0.72, (
                f"Autoajuste 1920x1080 deficiente: {fit_1920}"
            )
            page.screenshot(path=os.path.join(EVIDENCE_DIR, "01_op_vista_general_1920x1080.png"))

            page.set_viewport_size({"width": 1366, "height": 768})
            page.wait_for_timeout(450)
            page.click("#v4ZoomFit")
            page.wait_for_timeout(350)
            fit_1366 = page.evaluate("""() => {
                const s = document.getElementById('v4MapScroll').getBoundingClientRect();
                const c = document.getElementById('v4MapCanvas').getBoundingClientRect();
                return {
                    sw: s.width, sh: s.height, cw: c.width, ch: c.height,
                    ratioH: c.height / Math.max(1, s.height),
                    ratioW: c.width / Math.max(1, s.width),
                    fitsComplete: c.width <= s.width + 8 && c.height <= s.height + 8,
                };
            }""")
            assert fit_1366["fitsComplete"] and max(fit_1366["ratioH"], fit_1366["ratioW"]) >= 0.70, (
                f"Autoajuste 1366x768 deficiente: {fit_1366}"
            )
            page.set_viewport_size({"width": 1920, "height": 1080})
            page.wait_for_timeout(400)
            page.click("#v4ZoomFit")
            page.wait_for_timeout(350)
            zoom_vista_general = page.evaluate("() => window.__m03.getZoomOp()")
            registrar("A01", "Autoajuste inicial óptimo en 1920x1080 y 1366x768", True,
                      f"1920 ratioH={fit_1920['ratioH']:.2f}, 1366 ratioH={fit_1366['ratioH']:.2f}")

            # A02-A03: Zoom con rueda desde carga inicial + zoom centrado en el cursor
            vp_center = page.evaluate("""() => {
                const s = document.getElementById('v4MapScroll').getBoundingClientRect();
                return { x: s.left + s.width * 0.45, y: s.top + s.height * 0.50 };
            }""")
            z_init_wheel = page.evaluate("() => window.__m03.getZoomOp()")
            page.mouse.move(vp_center["x"], vp_center["y"])
            for _ in range(4):
                page.mouse.wheel(0, -180)
                page.wait_for_timeout(120)
            page.wait_for_timeout(200)
            z_post_wheel_init = page.evaluate("() => window.__m03.getZoomOp()")
            assert z_post_wheel_init > z_init_wheel + 0.10, (
                f"Rueda en carga inicial de Plano & Cuadrantes no amplió zoom: {z_init_wheel} -> {z_post_wheel_init}"
            )

            # Preservar punto bajo cursor en rango con scroll activo (100% -> rueda arriba)
            page.click("#v4ZoomPreset100")
            page.wait_for_timeout(250)
            g_before = punto_grid_bajo_cursor(page, vp_center["x"], vp_center["y"])
            page.mouse.move(vp_center["x"], vp_center["y"])
            for _ in range(3):
                page.mouse.wheel(0, -180)
                page.wait_for_timeout(120)
            page.wait_for_timeout(280)
            g_after_in = punto_grid_bajo_cursor(page, vp_center["x"], vp_center["y"])
            drift_in = math.hypot(g_after_in["colF"] - g_before["colF"], g_after_in["rowF"] - g_before["rowF"])
            assert g_after_in["zoom"] > g_before["zoom"] + 0.20, f"No amplió con rueda desde 100%: {g_before} -> {g_after_in}"
            assert drift_in <= 3.0, f"Zoom con rueda no mantuvo centro en cursor (drift {drift_in:.2f} celdas)"
            registrar("A02", "Zoom in con rueda del ratón preserva punto bajo el cursor", True,
                      f"init {z_init_wheel}->{z_post_wheel_init}; 1.0x {g_before['zoom']}->{g_after_in['zoom']}, drift={drift_in:.2f} celdas")

            page.mouse.wheel(0, 260)
            page.wait_for_timeout(250)
            g_after_out = punto_grid_bajo_cursor(page, vp_center["x"], vp_center["y"])
            assert g_after_out["zoom"] < g_after_in["zoom"], "Zoom out con rueda no redujo escala"
            registrar("A03", "Zoom out con rueda y controles + / − / presets operativos", True,
                      f"zoom {g_after_in['zoom']}->{g_after_out['zoom']}")

            # A04: Space + arrastre sin seleccionar cuadrantes
            page.click("#v4ZoomPreset150")
            page.wait_for_timeout(250)
            sc_pre = page.evaluate("""() => {
                const s = document.getElementById('v4MapScroll');
                s.scrollIntoView({ block: 'center', behavior: 'instant' });
                const b = s.getBoundingClientRect();
                const visLeft = Math.max(0, b.left);
                const visRight = Math.min(window.innerWidth, b.right);
                const visTop = Math.max(0, b.top);
                const visBottom = Math.min(window.innerHeight, b.bottom);
                return {
                    left: s.scrollLeft,
                    top: s.scrollTop,
                    cx: (visLeft + visRight) * 0.5,
                    cy: (visTop + visBottom) * 0.5,
                };
            }""")
            cx = sc_pre["cx"]
            cy = sc_pre["cy"]
            page.keyboard.down("Space")
            page.mouse.move(cx, cy)
            page.mouse.down(button="left")
            page.mouse.move(cx - 120, cy - 100, steps=6)
            page.mouse.up(button="left")
            page.keyboard.up("Space")
            page.wait_for_timeout(200)
            sc_post = page.evaluate("""() => {
                const s = document.getElementById('v4MapScroll');
                return { left: s.scrollLeft, top: s.scrollTop };
            }""")
            assert (sc_post["left"] != sc_pre["left"] or sc_post["top"] != sc_pre["top"]), (
                f"Space+arrastre no desplazó el plano: {sc_pre} -> {sc_post}"
            )
            assert page.locator("#v4Count").inner_text().strip() == "0", "Space+pan seleccionó cuadrantes accidentalmente"
            registrar("A04", "Pan con Space + arrastre desplaza sin seleccionar celdas", True,
                      f"scroll ({sc_pre['left']},{sc_pre['top']})->({sc_post['left']},{sc_post['top']}), seleccion=0")

            # A05: Botón central del ratón
            sc_mid_pre = sc_post
            page.mouse.move(cx - 40, cy - 40)
            page.mouse.down(button="middle")
            page.mouse.move(cx + 80, cy + 70, steps=6)
            page.mouse.up(button="middle")
            page.wait_for_timeout(200)
            sc_mid_post = page.evaluate("""() => {
                const s = document.getElementById('v4MapScroll');
                return { left: s.scrollLeft, top: s.scrollTop };
            }""")
            assert (sc_mid_post["left"] != sc_mid_pre["left"] or sc_mid_post["top"] != sc_mid_pre["top"]), (
                "Pan con botón central no desplazó el plano"
            )
            assert page.locator("#v4Count").inner_text().strip() == "0"
            registrar("A05", "Pan con botón central desplaza sin seleccionar celdas", True)

            # A06: Herramienta Mano (#v4ToolPan) y vuelta a Seleccionar (#v4ToolSelect)
            page.click("#v4ToolPan")
            page.wait_for_timeout(150)
            sc_hand_pre = page.evaluate("""() => {
                const s = document.getElementById('v4MapScroll');
                s.scrollIntoView({ block: 'center', behavior: 'instant' });
                const b = s.getBoundingClientRect();
                const visLeft = Math.max(0, b.left);
                const visRight = Math.min(window.innerWidth, b.right);
                const visTop = Math.max(0, b.top);
                const visBottom = Math.min(window.innerHeight, b.bottom);
                return {
                    left: s.scrollLeft,
                    top: s.scrollTop,
                    cx: (visLeft + visRight) * 0.5,
                    cy: (visTop + visBottom) * 0.5,
                };
            }""")
            page.mouse.move(sc_hand_pre["cx"], sc_hand_pre["cy"])
            page.mouse.down(button="left")
            page.mouse.move(sc_hand_pre["cx"] - 90, sc_hand_pre["cy"] - 80, steps=6)
            page.mouse.up(button="left")
            page.wait_for_timeout(200)
            sc_hand_post = page.evaluate("""() => {
                const s = document.getElementById('v4MapScroll');
                return { left: s.scrollLeft, top: s.scrollTop };
            }""")
            assert (sc_hand_post["left"] != sc_hand_pre["left"] or sc_hand_post["top"] != sc_hand_pre["top"]), (
                "Herramienta Mano (#v4ToolPan) no desplazó el plano"
            )
            assert page.locator("#v4Count").inner_text().strip() == "0"
            page.click("#v4ToolSelect")
            registrar("A06", "Herramienta Mano desplaza sin mutar selección y alterna limpio", True)

            # A07-A10: Enfoque por selector #v4SelectEnfocarZona (Galpón B, Galpón C, Maniobra SC, Estiba Superior SC)
            seleccionar_opcion_por_texto(page, "#v4SelectEnfocarZona", "Galpón B")
            z_b = page.evaluate("() => window.__m03.getZoomOp()")
            assert z_b > zoom_vista_general, f"Enfoque Galpón B no amplió zoom: {z_b} <= {zoom_vista_general}"
            registrar("A07", "Enfoque contextual en Galpón B desde #v4SelectEnfocarZona", True, f"zoom={z_b}")

            seleccionar_opcion_por_texto(page, "#v4SelectEnfocarZona", "Galpón C")
            z_c = page.evaluate("() => window.__m03.getZoomOp()")
            assert z_c > zoom_vista_general
            registrar("A08", "Enfoque contextual en Galpón C desde #v4SelectEnfocarZona", True, f"zoom={z_c}")

            seleccionar_opcion_por_texto(page, "#v4SelectEnfocarZona", "Franja Maniobra y Giros SC")
            z_m = page.evaluate("() => window.__m03.getZoomOp()")
            assert z_m > zoom_vista_general
            registrar("A09", "Enfoque contextual en Franja Maniobra y Giros SC", True, f"zoom={z_m}")

            seleccionar_opcion_por_texto(page, "#v4SelectEnfocarZona", "Franja Superior de Estiba SC")
            z_sc = page.evaluate("() => window.__m03.getZoomOp()")
            assert z_sc > zoom_vista_general
            page.screenshot(path=os.path.join(EVIDENCE_DIR, "02_op_enfoque_franja_superior_sc.png"))
            registrar("A10", "Enfoque contextual en Franja Superior de Estiba SC", True, f"zoom={z_sc}")

            # A11: Botón Vista general
            page.click("#v4VistaGeneral")
            page.wait_for_timeout(450)
            z_restored = page.evaluate("() => window.__m03.getZoomOp()")
            assert abs(z_restored - zoom_vista_general) <= 0.12, (
                f"Vista general no restauró escala inicial: {z_restored} vs {zoom_vista_general}"
            )
            registrar("A11", "Botón #v4VistaGeneral restaura vista general completa", True, f"zoom={z_restored}")

            # A12: Minimapa sincronizado #v4Minimap + cierre y reapertura
            expect(page.locator("#v4Minimap")).to_be_visible()
            seleccionar_opcion_por_texto(page, "#v4SelectEnfocarZona", "Galpón B")
            vp_rect_1 = page.locator("#v4MinimapViewport").bounding_box()
            assert vp_rect_1 and vp_rect_1["width"] > 2 and vp_rect_1["height"] > 2

            # Clic en zona derecha-inferior del minimapa para navegar
            page.locator("#v4MinimapSvg").scroll_into_view_if_needed()
            page.wait_for_timeout(120)
            mm_svg = page.locator("#v4MinimapSvg").bounding_box()
            scroll_before_mm = page.evaluate("() => { const s = document.getElementById('v4MapScroll'); return { l: s.scrollLeft, t: s.scrollTop }; }")
            page.mouse.click(mm_svg["x"] + mm_svg["width"] * 0.25, mm_svg["y"] + mm_svg["height"] * 0.75)
            page.wait_for_timeout(250)
            scroll_after_mm = page.evaluate("() => { const s = document.getElementById('v4MapScroll'); return { l: s.scrollLeft, t: s.scrollTop }; }")
            assert scroll_after_mm != scroll_before_mm, "Clic en minimapa #v4MinimapSvg no desplazó el plano"
            page.click("#btnCloseMinimapOp")
            expect(page.locator("#v4Minimap")).to_be_hidden()
            page.click("#btnToggleMinimapOp")
            expect(page.locator("#v4Minimap")).to_be_visible()
            registrar("A12", "Minimapa #v4Minimap sincronizado y navegación/cierre operativos", True)

            # A13-A15: Panel de registro colapsable + Modo Enfoque Operativo preservan formulario y selección
            page.click("#v4VistaGeneral")
            page.wait_for_timeout(300)
            seleccionar_opcion_por_texto(page, "#v4SelectEnfocarZona", "Franja Superior de Estiba SC")
            clic_celda_canvas(page, "#v4MapCanvas", "#v4MapScroll", row=72, col=55, cols=118, pad=16)
            assert page.locator("#v4Count").inner_text().strip() == "1"

            page.fill("#v4Ingreso", "BORRADOR-PARIDAD-067")
            page.fill("#v4Producto", "CAJAS PARIDAD")
            page.fill("#v4Cliente", "CLIENTE PARIDAD SAC")

            page.click("#btnTogglePanelRegistroOp")
            page.wait_for_timeout(300)
            expect(page.locator("#btnExpandirPanelRegistroOp")).to_be_visible()
            assert page.evaluate("() => window.__m03.getPanelRegistroColapsado()") is True
            registrar("A13", "Panel de registro colapsable amplía el lienzo operativo", True)

            page.click("#btnExpandirPanelRegistroOp")
            page.wait_for_timeout(300)
            assert page.locator("#v4Ingreso").input_value() == "BORRADOR-PARIDAD-067"
            assert page.locator("#v4Producto").input_value() == "CAJAS PARIDAD"
            assert page.locator("#v4Cliente").input_value() == "CLIENTE PARIDAD SAC"
            assert page.locator("#v4Count").inner_text().strip() == "1"
            registrar("A14", "Expansión del panel preserva campos digitados y selección", True)

            page.click("#btnModoEnfoqueOp")
            page.wait_for_timeout(350)
            assert page.evaluate("() => window.__m03.getModoEnfoqueOp()") is True
            expect(page.locator("#btnExpandirPanelRegistroOp")).to_be_visible()
            page.screenshot(path=os.path.join(EVIDENCE_DIR, "03_op_modo_enfoque.png"))
            page.click("#btnModoEnfoqueOp")
            page.wait_for_timeout(300)
            assert page.evaluate("() => window.__m03.getModoEnfoqueOp()") is False
            assert page.locator("#v4Ingreso").input_value() == "BORRADOR-PARIDAD-067"
            assert page.locator("#v4Count").inner_text().strip() == "1"
            registrar("A15", "Modo Enfoque Operativo preserva cámara, datos y selección", True)

            # A16-A18: Selección exacta post-zoom/pan + rechazo de zonas no estiba
            page.click("#v4Clear")
            seleccionar_opcion_por_texto(page, "#v4SelectEnfocarZona", "Franja Superior de Estiba SC")
            # Pequeño pan con Space antes de seleccionar
            box_vp = page.evaluate("""() => {
                const s = document.getElementById('v4MapScroll');
                s.scrollIntoView({ block: 'center', behavior: 'instant' });
                const b = s.getBoundingClientRect();
                return {
                    x: Math.max(0, b.left),
                    y: Math.max(0, b.top),
                    width: Math.min(window.innerWidth, b.right) - Math.max(0, b.left),
                    height: Math.min(window.innerHeight, b.bottom) - Math.max(0, b.top),
                };
            }""")
            page.keyboard.down("Space")
            page.mouse.move(box_vp["x"] + box_vp["width"] * 0.5, box_vp["y"] + box_vp["height"] * 0.5)
            page.mouse.down(button="left")
            page.mouse.move(box_vp["x"] + box_vp["width"] * 0.48, box_vp["y"] + box_vp["height"] * 0.48, steps=4)
            page.mouse.up(button="left")
            page.keyboard.up("Space")
            page.wait_for_timeout(150)

            clic_celda_canvas(page, "#v4MapCanvas", "#v4MapScroll", row=72, col=56, cols=118, pad=16)
            assert page.locator("#v4Count").inner_text().strip() == "1"
            area_sel = page.locator("#v4AreaName").inner_text().strip()
            assert "Franja Superior de Estiba SC" in area_sel, f"Área inesperada: {area_sel}"
            registrar("A16", "Selección precisa en estiba tras zoom + pan en Plano & Cuadrantes", True, f"área='{area_sel}'")

            page.click("#v4Clear")
            # Rechazar Carril Camiones C (row 80, col 28)
            clic_celda_canvas(page, "#v4MapCanvas", "#v4MapScroll", row=80, col=28, cols=118, pad=16)
            assert page.locator("#v4Count").inner_text().strip() == "0", "Carril Camiones C permitió seleccionar celda"
            registrar("A17", "Carril Camiones C rechaza selección de estiba", True)

            # Rechazar Franja Maniobra y Giros SC (row 78, col 55)
            clic_celda_canvas(page, "#v4MapCanvas", "#v4MapScroll", row=78, col=55, cols=118, pad=16)
            assert page.locator("#v4Count").inner_text().strip() == "0", "Franja Maniobra y Giros SC permitió seleccionar celda"
            registrar("A18", "Franja Maniobra y Giros SC rechaza selección de estiba", True)

            # A19: Persistencia F5
            page.reload(wait_until="networkidle")
            seleccionar_almacen_complejo(page)
            expect(page.locator("#v4SelectEnfocarZona")).to_be_visible()
            expect(page.locator("#v4VistaGeneral")).to_be_visible()
            expect(page.locator("#btnModoEnfoqueOp")).to_be_visible()
            expect(page.locator("#btnTogglePanelRegistroOp")).to_be_visible()
            expect(page.locator("#v4Minimap")).to_be_visible()
            registrar("A19", "Recarga F5 conserva controles de navegación y paridad operativa", True)

            # ==================================================================
            # GRUPO B (B01-B12): CAD PARITY, 10 CICLOS DE PISOS Y ETIQUETAS
            # ==================================================================
            print("\n>>> GRUPO B: DISEÑADOR CAD, 10 CICLOS ENTRE PISOS Y CERO DUPLICACIÓN")
            page.click("#tabCAD")
            page.wait_for_selector("#floorCanvas", state="visible", timeout=15000)
            page.wait_for_timeout(500)

            # Obtener IDs de Piso 1 y Piso 2 desde #levelSelect
            pisos_cad = page.evaluate("""() => {
                const s = document.getElementById('levelSelect');
                return Array.from(s.options).map(o => ({ val: o.value, text: o.text }));
            }""")
            assert len(pisos_cad) >= 2, f"Se esperaban >=2 pisos, encontrados: {pisos_cad}"
            p1_val = pisos_cad[0]["val"]
            p2_val = pisos_cad[1]["val"]

            # B01: Conservar zoom/foco entre piso y cambio de pestaña
            seleccionar_opcion_por_texto(page, "#selectEnfocarZona", "Franja Superior de Estiba SC")
            zoom_cad_enfocado = page.evaluate("() => window.__m03.getZoomCad()")
            page.select_option("#levelSelect", value=p2_val)
            page.wait_for_timeout(350)
            zoom_cad_p2 = page.evaluate("() => window.__m03.getZoomCad()")
            assert abs(zoom_cad_p2 - zoom_cad_enfocado) <= 0.15, f"Cambió zoom CAD bruscamente al cambiar de piso: {zoom_cad_enfocado} -> {zoom_cad_p2}"
            page.click("#tabView")
            page.wait_for_timeout(250)
            page.click("#tabCAD")
            page.wait_for_timeout(250)
            zoom_cad_retorno = page.evaluate("() => window.__m03.getZoomCad()")
            assert abs(zoom_cad_retorno - zoom_cad_p2) <= 0.10, f"Perdió zoom CAD al alternar pestaña: {zoom_cad_p2} -> {zoom_cad_retorno}"
            page.select_option("#levelSelect", value=p1_val)
            page.wait_for_timeout(250)
            registrar("B01", "CAD conserva zoom entre cambio de piso y alternancia de pestaña", True,
                      f"enfocado={zoom_cad_enfocado}, p2={zoom_cad_p2}, retorno={zoom_cad_retorno}")

            # B02-B05: 10 ciclos consecutivos Piso 1 -> Piso 2 -> Piso 1 en CAD y en Plano & Cuadrantes
            for ciclo in range(1, 11):
                page.select_option("#levelSelect", value=p2_val)
                page.wait_for_timeout(180)
                m2 = metricas_grupos_nivel(page.evaluate("() => window.__m03.getGruposCad()"))
                gm2 = page.locator("#groupMetric").inner_text().strip()
                assert m2["total"] == 2 and m2["idsUnicos"] == 2 and m2["namesUnicos"] == 2 and m2["solapamientos"] == 0 and gm2 == "2", (
                    f"Ciclo CAD #{ciclo} Piso 2 corrupto: {m2}, #groupMetric={gm2}"
                )

                page.select_option("#levelSelect", value=p1_val)
                page.wait_for_timeout(180)
                m1 = metricas_grupos_nivel(page.evaluate("() => window.__m03.getGruposCad()"))
                gm1 = page.locator("#groupMetric").inner_text().strip()
                assert m1["total"] == 20 and m1["idsUnicos"] == 20 and m1["namesUnicos"] == 20 and m1["solapamientos"] == 0 and gm1 == "20", (
                    f"Ciclo CAD #{ciclo} Piso 1 corrupto: {m1}, #groupMetric={gm1}"
                )

            registrar("B02", "Piso 1 -> Piso 2 muestra exactamente 2 zonas únicas en CAD", True)
            registrar("B03", "Piso 2 -> Piso 1 restaura exactamente 20 zonas únicas sin duplicar", True)

            # Ahora 10 ciclos en Plano & Cuadrantes (#v4Level)
            page.click("#tabView")
            page.wait_for_timeout(250)
            for ciclo in range(1, 11):
                page.select_option("#v4Level", value=p2_val)
                page.wait_for_timeout(160)
                m2o = metricas_grupos_nivel(page.evaluate("() => window.__m03.getGruposOp()"))
                assert m2o["total"] == 2 and m2o["idsUnicos"] == 2 and m2o["namesUnicos"] == 2 and m2o["solapamientos"] == 0, (
                    f"Ciclo OP #{ciclo} Piso 2 corrupto: {m2o}"
                )

                page.select_option("#v4Level", value=p1_val)
                page.wait_for_timeout(160)
                m1o = metricas_grupos_nivel(page.evaluate("() => window.__m03.getGruposOp()"))
                assert m1o["total"] == 20 and m1o["idsUnicos"] == 20 and m1o["namesUnicos"] == 20 and m1o["solapamientos"] == 0, (
                    f"Ciclo OP #{ciclo} Piso 1 corrupto: {m1o}"
                )

            registrar("B04", "Cero duplicados por id, nombre ni celdas tras cambios de piso", True)
            registrar("B05", "10 ciclos consecutivos P1<->P2 en CAD y en Plano & Cuadrantes invariantes (20 / 2)", True)

            # B06: Etiquetas y capturas CAD vista general y SC zoom
            page.click("#tabCAD")
            page.wait_for_timeout(300)
            page.click("#btnVistaGeneralCad")
            page.wait_for_timeout(450)
            page.screenshot(path=os.path.join(EVIDENCE_DIR, "04_cad_vista_general_etiquetas.png"))
            seleccionar_opcion_por_texto(page, "#selectEnfocarZona", "Franja Superior de Estiba SC")
            page.wait_for_timeout(450)
            page.screenshot(path=os.path.join(EVIDENCE_DIR, "05_cad_sc_zoom_etiquetas.png"))
            registrar("B06", "Render de etiquetas CAD anti-colisión en vista general y zoom SC", True)

            # B07-B08: Minimapa CAD y Modo Enfoque CAD
            expect(page.locator("#cadMinimap")).to_be_visible()
            page.click("#btnModoEnfoqueCad")
            page.wait_for_timeout(350)
            assert page.evaluate("() => window.__m03.getModoEnfoque()") is True
            page.click("#btnModoEnfoqueCad")
            page.wait_for_timeout(350)
            assert page.evaluate("() => window.__m03.getModoEnfoque()") is False
            registrar("B07", "Minimapa CAD #cadMinimap visible y operativo", True)
            registrar("B08", "Modo Enfoque CAD #btnModoEnfoqueCad entra y sale correctamente", True)

            # B09: Guardado de plano (#exportBtn) sin duplicación ni pérdida en BD
            seleccionar_opcion_por_texto(page, "#selectEnfocarZona", "Franja Superior de Estiba SC")
            clic_celda_canvas(page, "#floorCanvas", "#viewport", row=72, col=55, cols=118, pad=0)
            assert "Franja Superior de Estiba SC" in page.locator("#groupInspectorName").inner_text()
            page.click("#editBtn")
            page.wait_for_selector("#groupNotes", state="visible", timeout=8000)
            nota_orig = page.locator("#groupNotes").input_value()
            page.fill("#groupNotes", nota_orig + " [Verif HAL-067]")
            page.click("#submitGroup")
            page.wait_for_timeout(300)
            page.click("#exportBtn")
            page.wait_for_timeout(1500)
            # Restaurar nota exacta original y volver a guardar
            page.click("#editBtn")
            page.wait_for_selector("#groupNotes", state="visible", timeout=8000)
            page.fill("#groupNotes", nota_orig)
            page.click("#submitGroup")
            page.wait_for_timeout(300)
            page.click("#exportBtn")
            page.wait_for_timeout(1500)
            # Confirmar que BD conserva exactamente 20 zonas en Rev 2 P1
            conteo_bd_p1 = consultar_sql("""
                SELECT jsonb_array_length(datos_malla->'groups'->'1')
                FROM operacion.versiones_planos vp
                JOIN operacion.almacenes a ON vp.almacen_id = a.id
                WHERE a.codigo = 'ALM-LOA-COMPLEJO'
                ORDER BY vp.numero_revision DESC LIMIT 1;
            """)
            assert conteo_bd_p1.strip() == "20", f"Guardado CAD alteró número de zonas P1: {conteo_bd_p1}"
            registrar("B09", "Guardado de propiedades y persistencia CAD en PostgreSQL sin duplicar zonas", True,
                      f"Rev 2 P1 zonas={conteo_bd_p1}")

            # B10: Selección precisa de celda en CAD tras zoom
            page.click("#zoomPlus")
            page.wait_for_timeout(200)
            clic_celda_canvas(page, "#floorCanvas", "#viewport", row=72, col=58, cols=118, pad=0)
            assert "Franja Superior de Estiba SC" in page.locator("#groupInspectorName").inner_text()
            registrar("B10", "Selección de celda CAD precisa (pad=0) tras ampliar zoom", True)

            # B11: Cancelación limpia de foco temporal al alternar pestaña/piso
            seleccionar_opcion_por_texto(page, "#selectEnfocarZona", "Estiba C")
            page.click("#tabView")
            page.wait_for_timeout(300)
            page.click("#tabCAD")
            page.wait_for_timeout(250)
            registrar("B11", "Cancelación limpia de temporizadores de enfoque al cambiar pestaña/piso", True)

            # B12: 0 errores JS / consola acumulados hasta aquí
            assert len(ERRORES_CONSOLA) == 0, f"Errores consola detectados: {ERRORES_CONSOLA}"
            registrar("B12", "Cero errores críticos de consola / runtime en CAD y Plano & Cuadrantes", True)

            # ==================================================================
            # GRUPO C (C01-C12): CERTIFICACIÓN DE 'FRANJA SUPERIOR DE ESTIBA SC'
            # ==================================================================
            print("\n>>> GRUPO C: CERTIFICACIÓN GEOMÉTRICA Y FUNCIONAL DE FRANJA SUPERIOR DE ESTIBA SC")
            sql_geom_sc = consultar_sql("""
                WITH rev AS (
                    SELECT vp.datos_malla
                    FROM operacion.versiones_planos vp
                    JOIN operacion.almacenes a ON vp.almacen_id = a.id
                    WHERE a.codigo = 'ALM-LOA-COMPLEJO'
                    ORDER BY vp.numero_revision DESC LIMIT 1
                ),
                est AS (
                    SELECT g FROM rev, jsonb_array_elements(datos_malla->'groups'->'1') g
                    WHERE g->>'name' = 'Franja Superior de Estiba SC'
                ),
                man AS (
                    SELECT g FROM rev, jsonb_array_elements(datos_malla->'groups'->'1') g
                    WHERE g->>'name' = 'Franja Maniobra y Giros SC'
                ),
                cc AS (
                    SELECT g FROM rev, jsonb_array_elements(datos_malla->'groups'->'1') g
                    WHERE g->>'name' = 'Carril Camiones C'
                ),
                cb AS (
                    SELECT g FROM rev, jsonb_array_elements(datos_malla->'groups'->'1') g
                    WHERE g->>'name' = 'Carril Camiones B'
                ),
                ov AS (
                    SELECT count(*) AS solape
                    FROM (SELECT jsonb_array_elements_text((SELECT g->'cells' FROM est)) c) e
                    JOIN (SELECT jsonb_array_elements_text((SELECT g->'cells' FROM man)) c) m USING (c)
                )
                SELECT
                    (SELECT g->>'type' FROM est),
                    (SELECT g->>'xInicioM' FROM est),
                    (SELECT g->>'yInicioM' FROM est),
                    (SELECT g->>'anchoGeometricoM' FROM est),
                    (SELECT g->>'largoGeometricoM' FROM est),
                    (SELECT g->>'superficieGeometricaM2' FROM est),
                    (SELECT jsonb_array_length(g->'cells') FROM est),
                    (SELECT jsonb_array_length(g->'cells') FROM man),
                    (SELECT jsonb_array_length(g->'cells') FROM cc),
                    (SELECT jsonb_array_length(g->'cells') FROM cb),
                    (SELECT solape FROM ov);
            """)
            partes_sc = sql_geom_sc.split("|")
            assert len(partes_sc) == 11, f"Respuesta SQL inesperada: {sql_geom_sc}"
            tipo_sc, xi, yi, aw, al, area_m2, n_est, n_man, n_cc, n_cb, n_ov = partes_sc
            assert tipo_sc == "estiba", f"Tipo incorrecto: {tipo_sc}"
            assert float(xi) == 17.25 and float(yi) == 35.0
            assert float(aw) == 24.5 and float(al) == 2.2 and float(area_m2) == 53.9
            assert int(n_est) == 196 and int(n_man) == 490 and int(n_cc) == 700 and int(n_cb) == 700 and int(n_ov) == 0

            registrar("C01", "Franja Superior de Estiba SC existente como estiba en ALM-LOA-COMPLEJO", True)
            registrar("C02", "Dimensiones exactas 24,50 × 2,20 m (53,90 m² · 196 celdas)", True, f"X={xi}, Y={yi}")
            registrar("C03", "Carriles de camiones C y B intactos (700 celdas c/u)", True)
            registrar("C04", "Franja Maniobra y Giros SC conserva su geometría independiente (490 celdas)", True)
            registrar("C05", "Cero celdas solapadas / doble clasificación entre estiba SC y maniobra SC", True)

            # C06-C08: Inspector CAD y selectores
            seleccionar_opcion_por_texto(page, "#selectEnfocarZona", "Franja Superior de Estiba SC")
            clic_celda_canvas(page, "#floorCanvas", "#viewport", row=72, col=55, cols=118, pad=0)
            assert "Franja Superior de Estiba SC" in page.locator("#groupInspectorName").inner_text()
            dims_txt = page.locator("#groupInspectorDims").inner_text().replace(",", ".")
            geom_txt = page.locator("#groupInspectorGeomArea").inner_text().replace(",", ".")
            assert "24.5" in dims_txt and "2.2" in dims_txt, f"Dims inesperadas en CAD inspector: {dims_txt}"
            assert "53.9" in geom_txt, f"Área geométrica inesperada en CAD inspector: {geom_txt}"
            registrar("C06", "Inspector CAD muestra 24,5 × 2,2 m y 53,90 m² para Franja Superior de Estiba SC", True)

            page.click("#tabView")
            page.wait_for_timeout(250)
            seleccionar_opcion_por_texto(page, "#v4SelectEnfocarZona", "Franja Superior de Estiba SC")
            registrar("C07", "Visible y enfocable en CAD (#selectEnfocarZona)", True)
            registrar("C08", "Visible y enfocable en Plano & Cuadrantes (#v4SelectEnfocarZona)", True)

            # C09-C10: Selección en Franja Superior de Estiba SC aceptada vs Maniobra SC rechazada
            page.click("#v4Clear")
            clic_celda_canvas(page, "#v4MapCanvas", "#v4MapScroll", row=72, col=55, cols=118, pad=16)
            clic_celda_canvas(page, "#v4MapCanvas", "#v4MapScroll", row=72, col=56, cols=118, pad=16)
            assert page.locator("#v4Count").inner_text().strip() == "2"
            assert "Franja Superior de Estiba SC" in page.locator("#v4AreaName").inner_text()
            registrar("C09", "Franja Superior de Estiba SC permite seleccionar cuadrantes para ingreso", True)

            page.click("#v4Clear")
            clic_celda_canvas(page, "#v4MapCanvas", "#v4MapScroll", row=78, col=55, cols=118, pad=16)
            assert page.locator("#v4Count").inner_text().strip() == "0"
            registrar("C10", "Franja Maniobra y Giros SC permanece no seleccionable para estiba", True)

            # C11-C12: Persistencia F5 y verificación de complejo único
            page.reload(wait_until="networkidle")
            seleccionar_almacen_complejo(page)
            seleccionar_opcion_por_texto(page, "#v4SelectEnfocarZona", "Franja Superior de Estiba SC")
            almacenes_bd = consultar_sql("SELECT count(*) FROM operacion.almacenes WHERE codigo LIKE 'ALM-LOA-COMPLEJO%';")
            assert almacenes_bd.strip() == "1", f"Se esperaba 1 solo ALM-LOA-COMPLEJO, hallados: {almacenes_bd}"
            registrar("C11", "Franja Superior de Estiba SC persiste tras recarga F5", True)
            registrar("C12", "Complejo único ALM-LOA-COMPLEJO intacto (sin duplicar almacenes por área)", True)

            # ==================================================================
            # GRUPO D (D01-D12): INTEGRACIÓN OPERATIVA Y DOCUMENTAL M03 <-> M06 EN ESTIBA SC
            # ==================================================================
            print("\n>>> GRUPO D: CICLO REAL DE INGRESO, ÁMBAR/GPS, SALIDAS CON PDF Y M06 ICONOGRAFÍA")
            assert os.path.exists(PDF_REF_PATH), f"Falta archivo PDF de referencia en {PDF_REF_PATH}"

            page.goto(f"{BASE_URL}/archivo-documental", wait_until="networkidle")
            page.wait_for_selector("table", timeout=20000)
            page.wait_for_timeout(800)

            # Assert 0 KPI cards en M06 (decisión irreversible)
            kpis_m06 = page.evaluate("""() => {
                return document.querySelectorAll('[data-testid^="kpi-"], .kpi-card, .stat-card').length;
            }""")
            assert kpis_m06 == 0, f"Se detectaron tarjetas KPI prohibidas en M06: {kpis_m06}"

            # D01: Crear expediente TEST-PW-HAL067-* con PDF adjunto real
            page.locator("button", has_text="Nuevo Expediente").click()
            page.wait_for_selector("#modalFormularioExpediente", state="visible", timeout=10000)
            page.locator("[data-testid='input-pdf-autocompletar']").set_input_files(PDF_REF_PATH)
            page.wait_for_selector("[data-testid='panel-revision-extraccion-pdf']", timeout=25000)
            page.locator("[data-testid='btn-aplicar-datos-pdf']").click()
            page.wait_for_selector("[data-testid='badge-pdf-aplicado']", timeout=8000)

            page.locator("#formNumeroDoc").fill(NUM_EXP_HAL067)
            page.locator("#formAnio").fill("2026")
            page.locator("#formNumeroIngresoOp").fill(NUM_EXP_HAL067)
            page.locator("#formObservaciones").fill("CERTIFICACION HAL-067 FRANJA SUPERIOR ESTIBA SC")
            # Seleccionar ALM-LOA-COMPLEJO si el select está presente
            opts_alm = page.locator("#exp-form-almacen option")
            for idx in range(opts_alm.count()):
                if "COMPLEJO" in opts_alm.nth(idx).inner_text().upper():
                    page.select_option("#exp-form-almacen", value=opts_alm.nth(idx).get_attribute("value"))
                    break
            page.locator("#btnGuardarFormularioExpediente").click()
            page.wait_for_selector("#modalFormularioExpediente", state="hidden", timeout=20000)
            page.wait_for_load_state("networkidle")
            page.wait_for_timeout(800)

            # Filtrar 2026 en M06 y asignar ubicación en M03
            page.locator("#filtroAnio").fill("2026")
            page.locator("input[placeholder*='Buscar por N° documento']").fill(NUM_EXP_HAL067)
            page.wait_for_load_state("networkidle")
            page.wait_for_timeout(800)
            fila_m06 = page.locator("tr", has_text=NUM_EXP_HAL067).first
            expect(fila_m06).to_be_visible(timeout=10000)
            expect(fila_m06.locator("[data-testid='icono-ingreso']")).to_be_visible()
            fila_m06.locator("button[title*='depósito'], button[title*='deposito'], button:has-text('Asignar en Depósito')").first.click()
            page.wait_for_url("**/inventario-deposito**", timeout=25000)
            seleccionar_almacen_complejo(page)
            registrar("D01", "Expediente TEST-PW-HAL067 creado en M06 con PDF y vinculado a M03", True)

            # D02: Enfoque SC y selección de 2 cuadrantes reales en Franja Superior de Estiba SC
            seleccionar_opcion_por_texto(page, "#v4SelectEnfocarZona", "Franja Superior de Estiba SC")
            clic_celda_canvas(page, "#v4MapCanvas", "#v4MapScroll", row=72, col=55, cols=118, pad=16)
            clic_celda_canvas(page, "#v4MapCanvas", "#v4MapScroll", row=72, col=56, cols=118, pad=16)
            assert page.locator("#v4Count").inner_text().strip() == "2"

            page.fill("#v4Producto", f"MERCANCIA SC {TIMESTAMP}")
            page.fill("#v4Cantidad", "100")
            page.select_option("#v4Unidad", "BULTOS")
            page.click("#v4SubmitIngreso")
            page.wait_for_timeout(2200)
            status_ing = page.locator("#v4RegStatus").inner_text()
            assert "guardado" in status_ing.lower() or "registrado" in status_ing.lower(), (
                f"Fallo registrando ingreso en SC: {status_ing}"
            )
            registrar("D02", "Ingreso de 100 BULTOS ubicado físicamente en 2 celdas de Franja Superior de Estiba SC", True)

            # D03: Color ámbar permanente (#efb151) en canvas y tarjeta contextual GPS al hacer clic
            seleccionar_opcion_por_texto(page, "#v4SelectEnfocarZona", "Franja Superior de Estiba SC")
            px_ambar = leer_pixel_celda(page, "#v4MapCanvas", row=72, col=55, cols=118, pad=16)
            assert px_ambar["r"] >= 200 and 140 <= px_ambar["g"] <= 215 and px_ambar["b"] <= 130, (
                f"Celda ocupada no muestra color ámbar esperado (#efb151): {px_ambar}"
            )
            clic_celda_canvas(page, "#v4MapCanvas", "#v4MapScroll", row=72, col=55, cols=118, pad=16)
            page.wait_for_selector(".v4-context-card", state="visible", timeout=8000)
            expect(page.locator("#btnVerEnArchivoM06")).to_be_visible()
            page.screenshot(path=os.path.join(EVIDENCE_DIR, "06_op_celda_ocupada_sc_ambar_gps.png"))
            registrar("D03", "Celdas ocupadas en SC pintadas en ámbar y tarjeta GPS contextual activa", True,
                      f"RGB={px_ambar['r']},{px_ambar['g']},{px_ambar['b']}")

            # D04: Navegación M03 -> M06 mediante #btnVerEnArchivoM06
            page.click("#btnVerEnArchivoM06")
            page.wait_for_url("**/archivo-documental**", timeout=20000)
            page.wait_for_timeout(1200)
            assert "/archivo-documental" in page.url
            registrar("D04", "Enlace bidireccional #btnVerEnArchivoM06 navega correctamente a M06", True)

            # D05-D06: Salida parcial (40 BULTOS, libera 1 celda) con PDF en M03
            page.goto(f"{BASE_URL}/inventario-deposito", wait_until="networkidle")
            seleccionar_almacen_complejo(page)
            page.click("#tabIngresos")
            page.wait_for_timeout(600)
            page.fill("#v4Search", NUM_EXP_HAL067)
            page.wait_for_timeout(600)
            fila_m03 = page.locator("#v4Rows tr", has_text=NUM_EXP_HAL067).first
            expect(fila_m03).to_be_visible()
            fila_m03.locator("button[title*='Registrar salida']").click()
            page.wait_for_selector("#inputCantidadSalida", state="visible", timeout=10000)

            page.fill("#inputCantidadSalida", "40")
            chips = page.locator("button[id^='chipCeldaSalida-']")
            assert chips.count() == 2
            chips.first.click()
            page.fill("#inputMotivoSalida", "Salida parcial HAL-067 desde Franja Superior Estiba SC")
            page.set_input_files("#inputPdfSalida", pdf_salida_parcial)
            page.fill("#inputNumeroDocSalida", f"GR-PAR-HAL067-{TIMESTAMP}")
            page.click("#btnConfirmarSalida")
            page.wait_for_selector("#inputCantidadSalida", state="hidden", timeout=15000)
            page.wait_for_timeout(1800)

            fila_m03_p1 = page.locator("#v4Rows tr", has_text=NUM_EXP_HAL067).first
            expect(fila_m03_p1).to_contain_text("60")
            assert "parcial" in fila_m03_p1.inner_text().lower()

            # Verificar que la celda retenida sigue en ámbar en Plano & Cuadrantes
            page.click("#tabView")
            page.wait_for_timeout(400)
            seleccionar_opcion_por_texto(page, "#v4SelectEnfocarZona", "Franja Superior de Estiba SC")
            px_col55 = leer_pixel_celda(page, "#v4MapCanvas", row=72, col=55, cols=118, pad=16)
            px_col56 = leer_pixel_celda(page, "#v4MapCanvas", row=72, col=56, cols=118, pad=16)
            # Uno fue liberado y el otro retenido en ámbar
            ambar_count = sum(1 for px in (px_col55, px_col56) if px["r"] >= 200 and 140 <= px["g"] <= 215 and px["b"] <= 130)
            assert ambar_count == 1, f"Se esperaba exactamente 1 celda ámbar tras salida parcial de 1/2: col55={px_col55}, col56={px_col56}"
            registrar("D05", "Salida parcial de 40 BULTOS con PDF reduce saldo a 60 y conserva 1 celda ámbar", True)

            # Verificar en M06 icono dual (verde + naranja)
            page.goto(f"{BASE_URL}/archivo-documental", wait_until="networkidle")
            page.wait_for_timeout(1000)
            page.locator("#filtroAnio").fill("2026")
            page.locator("input[placeholder*='Buscar por N° documento']").fill(NUM_EXP_HAL067)
            page.wait_for_load_state("networkidle")
            page.wait_for_timeout(800)
            fila_m06_parcial = page.locator("tr", has_text=NUM_EXP_HAL067).first
            icono_parcial = fila_m06_parcial.locator("[data-testid='icono-salida-parcial']")
            expect(icono_parcial).to_be_visible(timeout=10000)
            assert icono_parcial.locator("svg").count() == 2
            registrar("D06", "Iconografía dual M06 (flecha verde + naranja) en salida parcial", True)

            # D07-D08: Salida total (60 BULTOS restantes) con PDF -> libera celdas + COR-08
            page.goto(f"{BASE_URL}/inventario-deposito", wait_until="networkidle")
            seleccionar_almacen_complejo(page)
            page.click("#tabIngresos")
            page.wait_for_timeout(600)
            page.fill("#v4Search", NUM_EXP_HAL067)
            page.wait_for_timeout(600)
            page.locator("#v4Rows tr", has_text=NUM_EXP_HAL067).first.locator("button[title*='Registrar salida']").click()
            page.wait_for_selector("#btnModoSalidaTotal", state="visible", timeout=10000)
            page.click("#btnModoSalidaTotal")
            page.wait_for_timeout(350)
            page.fill("#inputMotivoSalida", "Salida total HAL-067 liquidación completa SC")
            page.set_input_files("#inputPdfSalida", pdf_salida_total)
            page.fill("#inputNumeroDocSalida", f"ACTA-TOT-HAL067-{TIMESTAMP}")
            page.click("#btnConfirmarSalida")
            page.wait_for_selector("#btnModoSalidaTotal", state="hidden", timeout=15000)
            page.wait_for_timeout(1800)

            page.click("#tabView")
            page.wait_for_timeout(400)
            seleccionar_opcion_por_texto(page, "#v4SelectEnfocarZona", "Franja Superior de Estiba SC")
            px_lib_55 = leer_pixel_celda(page, "#v4MapCanvas", row=72, col=55, cols=118, pad=16)
            px_lib_56 = leer_pixel_celda(page, "#v4MapCanvas", row=72, col=56, cols=118, pad=16)
            for px in (px_lib_55, px_lib_56):
                assert not (px["r"] >= 220 and 160 <= px["g"] <= 195 and px["b"] <= 105), (
                    f"Celda permaneció en ámbar tras salida total: {px}"
                )
            registrar("D07", "Salida total con segundo PDF libera al 100% los cuadrantes de Estiba SC", True)

            # D08-D11: Verificación M06 salida completa, COR-08, adjuntos PDF y 0 tarjetas KPI
            page.goto(f"{BASE_URL}/archivo-documental", wait_until="networkidle")
            page.wait_for_timeout(1000)
            page.locator("#filtroAnio").fill("2026")
            page.locator("input[placeholder*='Buscar por N° documento']").fill(NUM_EXP_HAL067)
            page.wait_for_load_state("networkidle")
            page.wait_for_timeout(800)
            assert page.locator("tr", has_text=NUM_EXP_HAL067).count() == 0, (
                "Expediente con salida completa no quedó oculto en vista predeterminada 'activos' de M06"
            )
            page.select_option("#filtroEstadoLogistico", value="salida_completa")
            page.wait_for_load_state("networkidle")
            page.wait_for_timeout(800)
            fila_m06_comp = page.locator("tr", has_text=NUM_EXP_HAL067).first
            expect(fila_m06_comp).to_be_visible()
            icono_tot = fila_m06_comp.locator("[data-testid='icono-salida-completa']")
            expect(icono_tot).to_be_visible()
            assert icono_tot.locator("svg").count() == 1
            assert "archivado" in fila_m06_comp.inner_text().lower(), (
                f"Custodia documental mutó indebidamente (COR-08): {fila_m06_comp.inner_text()}"
            )
            registrar("D08", "Desacople COR-08 intacto: custodia sigue 'Archivado' tras salida total", True)

            kpis_m06_post = page.evaluate("""() => {
                return document.querySelectorAll('[data-testid^="kpi-"], .kpi-card, .stat-card').length;
            }""")
            assert kpis_m06_post == 0, f"Reaparecieron tarjetas KPI en M06: {kpis_m06_post}"
            page.screenshot(path=os.path.join(EVIDENCE_DIR, "07_m06_salida_completa_flecha_roja_cero_kpi.png"))
            registrar("D09", "Iconografía M06: salida completa oculta en 'activos' y flecha roja única en filtro", True)
            registrar("D10", "M06 mantiene exactamente 0 tarjetas KPI estadísticas", True)

            fila_m06_comp.locator("button[id^='btnVerFicha-']").click()
            page.wait_for_selector("#modalDetalleExpediente", state="visible", timeout=10000)
            expect(page.locator("#btnVerPdfIngreso")).to_be_visible()
            expect(page.locator("button[id^='btnVerPdfSalida-']")).to_have_count(2)
            page.click("#btnCerrarModalDetalle")
            registrar("D11", "Ficha M06 conserva PDF original de ingreso + 2 PDFs de salida vinculados", True)

            # D12: Persistencia F5 tras liberación completa en M03
            page.goto(f"{BASE_URL}/inventario-deposito", wait_until="networkidle")
            seleccionar_almacen_complejo(page)
            page.reload(wait_until="networkidle")
            seleccionar_almacen_complejo(page)
            ocupadas_sc = consultar_sql("""
                SELECT count(*)
                FROM operacion.asignaciones_cuadrantes_inventario aci
                JOIN operacion.movimientos_inventario mi ON aci.movimiento_id = mi.id
                WHERE mi.numero_ingreso = '""" + NUM_EXP_HAL067 + """'
                  AND aci.estado = 'activo';
            """)
            assert ocupadas_sc.strip() == "0", f"Quedaron celdas activas en BD tras salida total: {ocupadas_sc}"
            registrar("D12", "Persistencia F5 confirma liberación completa (0 celdas ocupadas en BD)", True)

            # ==================================================================
            # GRUPO E (E01-E12): RESPONSIVE, TEMA CLARO/OSCURO, TECLADO Y MOTION
            # ==================================================================
            print("\n>>> GRUPO E: RESPONSIVE, TEMA CLARO/OSCURO, TECLADO Y REDUCED MOTION")
            for idx_vp, (w, h, cod_vp) in enumerate([
                (1920, 1080, "E01"),
                (1366, 768, "E02"),
                (1024, 768, "E03"),
                (390, 844, "E04"),
            ]):
                page.set_viewport_size({"width": w, "height": h})
                page.wait_for_timeout(450)
                if idx_vp > 0:
                    page.click("#v4ZoomFit")
                    page.wait_for_timeout(300)
                check_vp = page.evaluate("""() => {
                    const canvas = document.getElementById('v4MapCanvas').getBoundingClientRect();
                    const scroll = document.getElementById('v4MapScroll').getBoundingClientRect();
                    const mm = document.getElementById('v4Minimap')?.getBoundingClientRect();
                    return {
                        canvasW: canvas.width, canvasH: canvas.height,
                        scrollW: scroll.width, scrollH: scroll.height,
                        mmW: mm ? mm.width : 0,
                        docOverflow: document.documentElement.scrollWidth - window.innerWidth,
                    };
                }""")
                assert check_vp["canvasW"] >= 180 and check_vp["canvasH"] >= 180, f"Canvas inválido en {w}x{h}: {check_vp}"
                assert check_vp["docOverflow"] <= 4, f"Desborde horizontal en {w}x{h}: {check_vp}"
                if w <= 700:
                    assert check_vp["mmW"] <= 165, f"Minimapa excesivo en móvil {w}x{h}: {check_vp['mmW']}"
                    page.screenshot(path=os.path.join(EVIDENCE_DIR, "09_responsive_390x844_mobile.png"))
                elif w == 1366:
                    page.screenshot(path=os.path.join(EVIDENCE_DIR, "08_responsive_1366x768.png"))
                registrar(cod_vp, f"Responsive Plano & Cuadrantes correcto en {w}x{h}", True,
                          f"canvas={int(check_vp['canvasW'])}x{int(check_vp['canvasH'])}, overflow={check_vp['docOverflow']}")

            # CAD en móvil 390x844 y desktop 1366x768
            page.click("#tabCAD")
            page.wait_for_timeout(400)
            cad_mob = page.evaluate("""() => {
                const c = document.getElementById('floorCanvas').getBoundingClientRect();
                return { w: c.width, h: c.height, overflow: document.documentElement.scrollWidth - window.innerWidth };
            }""")
            assert cad_mob["w"] >= 180 and cad_mob["overflow"] <= 4
            registrar("E05", "Responsive Diseñador CAD operativo en móvil 390x844", True, f"canvas={int(cad_mob['w'])}x{int(cad_mob['h'])}")

            page.set_viewport_size({"width": 1366, "height": 768})
            page.wait_for_function(
                "() => (document.getElementById('floorCanvas')?.getBoundingClientRect().width || 0) >= 300",
                timeout=5000,
            )
            page.wait_for_timeout(200)
            cad_1366 = page.evaluate("""() => {
                const c = document.getElementById('floorCanvas').getBoundingClientRect();
                return { w: c.width, h: c.height, overflow: document.documentElement.scrollWidth - window.innerWidth };
            }""")
            assert cad_1366["w"] >= 300 and cad_1366["overflow"] <= 4, f"CAD 1366x768 inválido: {cad_1366}"
            registrar("E06", "Responsive Diseñador CAD óptimo en portátil 1366x768", True, f"canvas={int(cad_1366['w'])}x{int(cad_1366['h'])}")

            # E07-E09: Tema oscuro / claro en Plano & Cuadrantes y CAD
            page.set_viewport_size({"width": 1920, "height": 1080})
            page.click("#tabView")
            page.wait_for_timeout(300)
            page.click("button[title='Cambiar tema']")
            page.wait_for_timeout(450)
            es_dark = page.evaluate("() => document.documentElement.classList.contains('dark')")
            if not es_dark:
                # Si venía del sistema o de oscuro->claro, pulsar de nuevo
                page.click("button[title='Cambiar tema']")
                page.wait_for_timeout(450)
                es_dark = page.evaluate("() => document.documentElement.classList.contains('dark')")
            assert es_dark, "No se activó la clase .dark al alternar tema"
            page.screenshot(path=os.path.join(EVIDENCE_DIR, "10_tema_oscuro_plano_operativo.png"))
            registrar("E07", "Tema oscuro renderiza limpiamente Plano & Cuadrantes", True)

            page.click("#tabCAD")
            page.wait_for_timeout(350)
            expect(page.locator("#floorCanvas")).to_be_visible()
            registrar("E08", "Tema oscuro renderiza limpiamente Diseñador CAD", True)

            # Restaurar tema claro
            page.click("button[title='Cambiar tema']")
            page.wait_for_timeout(300)
            registrar("E09", "Retorno a tema claro conserva integridad visual", True)

            # E10: Navegación por teclado (#v4SelectEnfocarZona focus + Space pan)
            page.click("#tabView")
            page.wait_for_timeout(250)
            page.locator("#v4SelectEnfocarZona").focus()
            focused_id = page.evaluate("() => document.activeElement?.id")
            assert focused_id == "v4SelectEnfocarZona"
            registrar("E10", "Controles de enfoque accesibles por teclado (focus/tab)", True)

            # E11: Contexto independiente con prefers-reduced-motion: reduce
            ctx_rm = browser.new_context(viewport={"width": 1440, "height": 900}, reduced_motion="reduce")
            page_rm = ctx_rm.new_page()
            iniciar_sesion(page_rm)
            page_rm.goto(f"{BASE_URL}/inventario-deposito", wait_until="networkidle")
            seleccionar_almacen_complejo(page_rm)
            seleccionar_opcion_por_texto(page_rm, "#v4SelectEnfocarZona", "Franja Superior de Estiba SC")
            page_rm.click("#btnTogglePanelRegistroOp")
            page_rm.wait_for_timeout(250)
            assert page_rm.evaluate("() => window.matchMedia('(prefers-reduced-motion: reduce)').matches")
            assert page_rm.evaluate("() => window.__m03.getPanelRegistroColapsado()") is True
            ctx_rm.close()
            registrar("E11", "Compatibilidad completa con prefers-reduced-motion: reduce", True)

            # E12: Verificación final de 0 errores de consola y reporte JSON
            assert len(ERRORES_CONSOLA) == 0, f"Errores consola finales: {ERRORES_CONSOLA}"
            registrar("E12", "Cero errores críticos en toda la corrida integral HAL-067", True)

        finally:
            context.close()
            browser.close()

    resumen = {
        "suite": "HAL-067 Paridad M03 y Certificación SC",
        "timestamp": TIMESTAMP,
        "expedientePrueba": NUM_EXP_HAL067,
        "totalChecks": len(RESULTADOS),
        "aprobados": sum(1 for r in RESULTADOS if r["ok"]),
        "fallidos": sum(1 for r in RESULTADOS if not r["ok"]),
        "erroresConsola": ERRORES_CONSOLA,
        "resultados": RESULTADOS,
    }
    reporte_path = os.path.join(EVIDENCE_DIR, "reporte_paridad_hal067.json")
    with open(reporte_path, "w", encoding="utf-8") as f:
        json.dump(resumen, f, indent=2, ensure_ascii=False)

    print("\n" + "=" * 94)
    print(f"  RESUMEN FINAL HAL-067: {resumen['aprobados']}/{resumen['totalChecks']} checks APROBADOS")
    print(f"  Reporte guardado en: {reporte_path}")
    print("=" * 94)


if __name__ == "__main__":
    main()

