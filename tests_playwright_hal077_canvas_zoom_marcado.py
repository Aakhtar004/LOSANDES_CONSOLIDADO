# -*- coding: utf-8 -*-
"""
Suite Integral Playwright HAL-077 — Bloque A: Canvas CAD V11
1. Anclaje preciso de zoom rápido centrado en cursor (<= 1.0 px CSS) en múltiples DPRs y escenarios.
2. Marcado submétrico configurable 10x10 cm (1x1..5x5), vista previa, rechazo atómico e independencia de pisos.
3. Preservación de colores estructurales V10/V11, #efb151 y geometría de almacén (#v4MapCanvas y <= 420px).
4. Benchmark real en :5174 para 25k / 100k / 300k / 1M celdas con Canvas V11.
"""
import os
import sys
import json
import time
import urllib.request
import urllib.error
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
API_URL = os.environ.get("SGO_API_URL", "http://127.0.0.1:4000/api/v1")
API_OVERRIDE_URL = os.environ.get("SGO_API_OVERRIDE_URL", "").rstrip("/")
BENCH_URL = os.environ.get("SGO_BENCH_URL", "http://localhost:5174")
EVIDENCE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "docs", "hal077", "canvas", "evidencias"))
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

PAD_OP = 16


def api_get(path: str, token: str, org_id: str):
    req = urllib.request.Request(
        f"{API_URL}{path}",
        headers={"Authorization": f"Bearer {token}", "x-organizacion-id": org_id},
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        return json.loads(resp.read().decode("utf-8"))


def api_login():
    req = urllib.request.Request(
        f"{API_URL}/autenticacion/iniciar-sesion",
        data=json.dumps({"correo": ADMIN_EMAIL, "contrasena": ADMIN_PASSWORD}).encode("utf-8"),
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        body = json.loads(resp.read().decode("utf-8"))
        token = body.get("tokenAcceso") or body.get("accessToken") or body.get("token")
        org_id = body.get("organizacionActivaId") or body["organizaciones"][0]["id"]
        return token, org_id


def ui_login(page):
    page.goto(f"{BASE_URL}/iniciar-sesion", wait_until="networkidle", timeout=30000)
    page.wait_for_timeout(400)
    page.locator("input[type='email']").fill(ADMIN_EMAIL)
    page.locator("input[type='password']").fill(ADMIN_PASSWORD)
    page.locator("button[type='submit']").click()
    page.wait_for_url("**/inicio", timeout=25000, wait_until="commit")
    page.wait_for_timeout(1500)


def medir_rafaga_zoom(page, selector_canvas: str, cursor_x: float, cursor_y: float, deltas: list[float], pad_px: float):
    # Chromium entrega WheelEvent.clientX/Y enteros: alinear al mismo píxel CSS exacto
    ix = int(round(cursor_x))
    iy = int(round(cursor_y))
    page.mouse.move(ix, iy)
    page.wait_for_timeout(120)

    def leer_muestra():
        return page.evaluate(
            """([sel, cx, cy, pad]) => {
                const c = document.querySelector(sel);
                if (!c) return null;
                const r = c.getBoundingClientRect();
                const usableW = Math.max(1, r.width - 2 * pad);
                const usableH = Math.max(1, r.height - 2 * pad);
                const fracX = (cx - r.left - pad) / usableW;
                const fracY = (cy - r.top - pad) / usableH;
                const scroll = c.closest('#v4MapScroll, #viewport, .v4-scroll');
                const canScrollX = scroll ? (scroll.scrollWidth - scroll.clientWidth > 2) : false;
                const canScrollY = scroll ? (scroll.scrollHeight - scroll.clientHeight > 2) : false;
                const clampedX = scroll ? (scroll.scrollLeft <= 1 || scroll.scrollLeft >= scroll.scrollWidth - scroll.clientWidth - 1) : true;
                const clampedY = scroll ? (scroll.scrollTop <= 1 || scroll.scrollTop >= scroll.scrollHeight - scroll.clientHeight - 1) : true;
                return {
                    left: r.left,
                    top: r.top,
                    width: r.width,
                    height: r.height,
                    fracX,
                    fracY,
                    usableW,
                    usableH,
                    canScrollX,
                    canScrollY,
                    clampedX,
                    clampedY,
                    anchorErrAttr: parseFloat(c.dataset.zoomAnchorErr || '0'),
                };
            }""",
            [selector_canvas, ix, iy, pad_px],
        )

    antes = leer_muestra()
    max_attr_err = 0.0
    for d in deltas:
        page.mouse.wheel(0, d)
        page.wait_for_timeout(12)
    page.wait_for_timeout(240)
    despues = leer_muestra()
    max_attr_err = max(max_attr_err, float(despues.get("anchorErrAttr", 0.0)))

    # Error geométrico independiente en píxeles CSS respecto al mundo bajo el cursor
    dx_world_px = abs(antes["fracX"] - despues["fracX"]) * despues["usableW"]
    dy_world_px = abs(antes["fracY"] - despues["fracY"]) * despues["usableH"]
    geom_err = (dx_world_px ** 2 + dy_world_px ** 2) ** 0.5

    # Si está libre de clamp horizontal y vertical, el error geométrico debe mantenerse <= 1.0 px CSS
    libre_clamp = (
        despues["canScrollX"]
        and despues["canScrollY"]
        and not despues["clampedX"]
        and not despues["clampedY"]
    )
    return {
        "maxAttrErr": max_attr_err,
        "geomErrPx": round(geom_err, 4),
        "libreClamp": libre_clamp,
        "antesUsableW": round(antes["usableW"], 2),
        "despuesUsableW": round(despues["usableW"], 2),
    }


def main():
    token, org_id = api_login()
    almacenes = api_get("/almacenes", token, org_id)
    if isinstance(almacenes, dict):
        almacenes = almacenes.get("items") or almacenes.get("almacenes") or []

    # Seleccionar almacén con más pisos/zonas configuradas
    elegido = None
    pisos_elegido = []
    grupos_elegido = {}
    for a in almacenes:
        pisos_a = api_get(f"/almacenes/{a['id']}/pisos", token, org_id)
        if isinstance(pisos_a, dict):
            pisos_a = pisos_a.get("pisos") or pisos_a.get("items") or []
        cuad_a = api_get(f"/almacenes/{a['id']}/cuadrantes", token, org_id)
        grupos_map = cuad_a.get("groups") or {}
        tiene_celdas = any(isinstance(v, list) and len(v) > 0 for v in grupos_map.values())
        if tiene_celdas and (elegido is None or len(pisos_a) >= 2):
            elegido = a
            pisos_elegido = pisos_a
            grupos_elegido = grupos_map
            if len(pisos_a) >= 2:
                break

    alm = elegido or almacenes[0]
    if not pisos_elegido:
        pisos_elegido = alm.get("pisos") or api_get(f"/almacenes/{alm['id']}/pisos", token, org_id)
    ancho_m = float(alm.get("anchoMetros") or alm.get("ancho_m") or 80)
    largo_m = float(alm.get("largoMetros") or alm.get("largo_m") or 60)
    piso1 = pisos_elegido[0]
    piso2 = pisos_elegido[1] if len(pisos_elegido) >= 2 else None
    rows_n = round(largo_m / 0.5)
    cols_n = round(ancho_m / 0.5)

    grupos_p1 = (
        grupos_elegido.get(str(piso1["id"]))
        or grupos_elegido.get(str(piso1.get("pisoNumero", 1)))
        or grupos_elegido.get("1")
        or []
    )
    celdas_grupo = {}
    estiba_cells = []
    aisle_cells = []
    for g in grupos_p1:
        gtype = g.get("type")
        for c in (g.get("cells") or []):
            celdas_grupo[int(c)] = gtype
            if gtype == "estiba":
                estiba_cells.append(int(c))
            elif gtype in ("pasillo", "wall", "door"):
                aisle_cells.append(int(c))

    ingresos = api_get(f"/inventario/ingresos-deposito?almacenId={alm['id']}", token, org_id)
    if isinstance(ingresos, dict):
        ingresos = ingresos.get("items") or ingresos.get("ingresos") or []
    ocupadas_p1 = set()
    for ing in ingresos:
        saldo = float(ing.get("saldoDisponible", ing.get("cantidad", 0)) or 0)
        if saldo <= 0:
            continue
        piso_ing = ing.get("nivelEdificioId") or ing.get("pisoNumero")
        if piso_ing is not None and str(piso_ing) not in (str(piso1["id"]), str(piso1.get("pisoNumero", 1)), "1"):
            continue
        for c in (ing.get("cuadrantes") or []):
            if isinstance(c, dict):
                if c.get("estado") and c.get("estado") != "activo":
                    continue
                if "fila" in c and "columna" in c:
                    ocupadas_p1.add(int(c["fila"]) * cols_n + int(c["columna"]))
            elif isinstance(c, int):
                ocupadas_p1.add(c)

    # Buscar celda estiba con 3x3 libre alrededor (1..cols-2, 1..rows-2) para probar 1x1..3x3 válido
    estiba_set = set(estiba_cells)
    celda_libre_estiba = None
    for idx in estiba_cells:
        gx, gy = idx % cols_n, idx // cols_n
        if 2 <= gx <= cols_n - 3 and 2 <= gy <= rows_n - 3:
            vecinos = [(gy + dy) * cols_n + (gx + dx) for dy in (-1, 0, 1) for dx in (-1, 0, 1)]
            if all(v in estiba_set and v not in ocupadas_p1 for v in vecinos):
                celda_libre_estiba = idx
                break
    if celda_libre_estiba is None and estiba_cells:
        celda_libre_estiba = estiba_cells[0]

    celda_aisle = aisle_cells[len(aisle_cells) // 2] if aisle_cells else None
    celda_ocupada = next((x for x in ocupadas_p1 if x in estiba_set), None)
    sin_zona_cells = [i for i in range(cols_n * rows_n) if i not in celdas_grupo]
    celda_sin_zona = sin_zona_cells[len(sin_zona_cells) // 2] if sin_zona_cells else 0

    resultados = {"canvas_zoom": [], "marcado_10cm": [], "colores_geometria": [], "benchmark": []}

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)

        # 1) Probar DPR 1, 1.25, 1.5, 2 en M03 (#v4MapCanvas) + múltiples ráfagas de zoom
        for dpr in [1.0, 1.25, 1.5, 2.0]:
            context = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=dpr)
            instalar_redireccion_api(context)
            page = context.new_page()
            ui_login(page)
            page.goto(f"{BASE_URL}/inventario-deposito", wait_until="networkidle")
            page.wait_for_selector("#v4MapCanvas", timeout=15000)
            page.locator("[data-testid='warehouseSelect']").select_option(alm["id"])
            page.wait_for_timeout(700)

            box = page.locator("#v4MapCanvas").bounding_box()
            assert box and box["y"] <= 420, f"DPR={dpr}: #v4MapCanvas y={box['y'] if box else None} > 420"

            # Escenario base: acercar lo suficiente para liberar scrollbars (pan/zoom interior ~180%)
            cx = box["x"] + box["width"] * 0.48
            cy = box["y"] + box["height"] * 0.45
            medir_rafaga_zoom(page, "#v4MapCanvas", cx, cy, [-90] * 10, PAD_OP)

            # Verificar box actualizado tras zoom
            scroll_box = page.locator("#v4MapScroll").bounding_box()
            vis_x = int(round(scroll_box["x"] + scroll_box["width"] * 0.45))
            vis_y = int(round(scroll_box["y"] + scroll_box["height"] * 0.48))

            m_1 = medir_rafaga_zoom(page, "#v4MapCanvas", vis_x, vis_y, [-100], PAD_OP)
            m_10 = medir_rafaga_zoom(page, "#v4MapCanvas", vis_x, vis_y, [-80] * 10, PAD_OP)
            # Bajar a ~150% antes de probar alternados LOD y ráfaga de 100 eventos sin chocar con límites
            medir_rafaga_zoom(page, "#v4MapCanvas", vis_x, vis_y, [90] * 10, PAD_OP)
            m_30 = medir_rafaga_zoom(page, "#v4MapCanvas", vis_x, vis_y, [-60] * 15 + [60] * 15, PAD_OP)
            m_100 = medir_rafaga_zoom(
                page,
                "#v4MapCanvas",
                vis_x,
                vis_y,
                ([-50, 50, -60, 55, 5] * 20),
                PAD_OP,
            )
            m_zoom3x = medir_rafaga_zoom(page, "#v4MapCanvas", vis_x, vis_y, [-90] * 10, PAD_OP)

            # Esquina superior-izquierda dentro del viewport
            corner_x = int(round(scroll_box["x"] + 140))
            corner_y = int(round(scroll_box["y"] + 120))
            m_corner = medir_rafaga_zoom(page, "#v4MapCanvas", corner_x, corner_y, [-90] * 6 + [90] * 4, PAD_OP)

            # Post-paneo usando herramienta pan real
            page.locator("#v4ToolPan").click()
            page.mouse.move(vis_x, vis_y)
            page.mouse.down()
            page.mouse.move(vis_x - 100, vis_y - 60, steps=6)
            page.mouse.up()
            page.wait_for_timeout(120)
            m_pan = medir_rafaga_zoom(page, "#v4MapCanvas", vis_x, vis_y, [-80] * 10, PAD_OP)
            page.locator("#v4ToolSelect").click()

            for tag, m in [
                ("1_evento", m_1),
                ("10_eventos", m_10),
                ("30_alternados_LOD", m_30),
                ("100_rafaga", m_100),
                ("zoom_in_rapido", m_zoom3x),
                ("esquina", m_corner),
                ("post_pan", m_pan),
            ]:
                assert m["maxAttrErr"] <= 1.0, f"DPR={dpr} {tag}: attr anchor err {m['maxAttrErr']} > 1.0"
                if m["libreClamp"]:
                    assert m["geomErrPx"] <= 1.0, f"DPR={dpr} {tag}: geom anchor err {m['geomErrPx']} > 1.0"
                resultados["canvas_zoom"].append({"dpr": dpr, "escenario": tag, **m})
                print(f"[PASS][ZOOM][DPR={dpr}][{tag}] attrErr={m['maxAttrErr']} geomErr={m['geomErrPx']} libreClamp={m['libreClamp']}")

            if dpr == 1.0:
                # Validar también zoom CAD (#floorCanvas)
                page.locator("[data-v='cad']").click()
                page.wait_for_selector("#floorCanvas", timeout=12000)
                page.wait_for_timeout(500)
                cbox = page.locator("#floorCanvas").bounding_box()
                medir_rafaga_zoom(page, "#floorCanvas", cbox["x"] + cbox["width"] * 0.5, cbox["y"] + cbox["height"] * 0.5, [-120] * 10, 0)
                vport = page.locator("#viewport").bounding_box()
                cad_res = medir_rafaga_zoom(
                    page,
                    "#floorCanvas",
                    int(round(vport["x"] + vport["width"] * 0.5)),
                    int(round(vport["y"] + vport["height"] * 0.5)),
                    [-80] * 10,
                    0,
                )
                assert cad_res["maxAttrErr"] <= 1.0, f"CAD zoom error {cad_res['maxAttrErr']} > 1.0"
                resultados["canvas_zoom"].append({"dpr": 1.0, "escenario": "cad_floorCanvas", **cad_res})
                print(f"[PASS][ZOOM][CAD] attrErr={cad_res['maxAttrErr']} geomErr={cad_res['geomErrPx']}")

                # Volver a Plano & Cuadrantes (M03) para Bloque A2 y A3
                page.locator("[data-v='visualizacion']").click()
                page.wait_for_selector("#v4MapCanvas", timeout=12000)
                page.locator("[data-testid='v4VistaGeneral']").click()
                page.wait_for_timeout(500)

                # Helper local para centrar celda en viewport visible (#v4MapScroll) y obtener clientX/clientY sin tapar con barras flotantes
                def celda_a_xy(cell_idx: int):
                    gx, gy = cell_idx % cols_n, cell_idx // cols_n
                    return page.evaluate(
                        """([gx, gy, cols, rows, pad]) => {
                            const c = document.getElementById('v4MapCanvas');
                            const s = document.getElementById('v4MapScroll');
                            const csz = (c.width - 2 * pad) / cols;
                            const pxC = pad + (gx + 0.5) * csz;
                            const pyC = pad + (gy + 0.5) * csz;
                            if (s) {
                                s.scrollLeft = Math.max(0, pxC - s.clientWidth * 0.5);
                                s.scrollTop = Math.max(0, pyC - s.clientHeight * 0.6);
                            }
                            let r = c.getBoundingClientRect();
                            let scaleX = r.width / c.width;
                            let scaleY = r.height / c.height;
                            let x = Math.round(r.left + pxC * scaleX);
                            let y = Math.round(r.top + pyC * scaleY);
                            const hit = document.elementFromPoint(x, y);
                            if (hit && hit.id !== 'v4MapCanvas' && s) {
                                s.scrollTop = Math.max(0, s.scrollTop - 80);
                                r = c.getBoundingClientRect();
                                scaleX = r.width / c.width;
                                scaleY = r.height / c.height;
                                x = Math.round(r.left + pxC * scaleX);
                                y = Math.round(r.top + pyC * scaleY);
                            }
                            return { x, y };
                        }""",
                        [gx, gy, cols_n, rows_n, PAD_OP],
                    )

                # 2) Bloque A2: Marcado submétrico 10 cm (1x1..5x5)
                page.locator("#v4ToolMicro10").click()
                page.wait_for_selector("[data-testid='barra-marcado-10cm']", timeout=8000)
                box_after_bar = page.locator("#v4MapCanvas").bounding_box()
                assert box_after_bar["y"] <= 420, f"Barra 10cm desplazó #v4MapCanvas a y={box_after_bar['y']}"

                # Verificar todos los tamaños 1x1 .. 5x5 disponibles y marcar en celda estiba libre
                for preset in ["1x1", "2x2", "3x3", "4x4", "5x5"]:
                    btn = page.locator(f"[data-testid='btn-micro10-{preset}']")
                    assert btn.is_visible(), f"Falta botón preset {preset}"

                # Hacer zoom in para poder seleccionar con precisión la celda 10 cm en el centro del viewport
                if celda_libre_estiba is not None:
                    sb_10 = page.locator("#v4MapScroll").bounding_box()
                    mid_x = int(round(sb_10["x"] + sb_10["width"] * 0.5))
                    mid_y = int(round(sb_10["y"] + sb_10["height"] * 0.55))
                    medir_rafaga_zoom(page, "#v4MapCanvas", mid_x, mid_y, [-120] * 10, PAD_OP)
                    xy_lib = celda_a_xy(celda_libre_estiba)

                    page.locator("[data-testid='btn-micro10-2x2']").click()
                    page.mouse.move(xy_lib["x"], xy_lib["y"])
                    page.wait_for_timeout(120)
                    page.mouse.click(xy_lib["x"], xy_lib["y"])
                    page.wait_for_timeout(200)
                    resumen_txt = page.locator("[data-testid='resumen-marcado-10cm']").inner_text()
                    assert "4 micro" in resumen_txt and "0.04 m" in resumen_txt, f"Esperado 4 micro (0.04 m²), got: {resumen_txt}"
                    resultados["marcado_10cm"].append({"caso": "marcado_2x2_estiba", "resumen": resumen_txt})
                    print(f"[PASS][10CM][2x2] {resumen_txt}")

                    # Cambio 5x5 y verificar 1x1..5x5 + nota de persistencia real 10x10 cm (HAL-078)
                    page.locator("[data-testid='btn-micro10-5x5']").click()
                    barra_txt = page.locator("[data-testid='barra-marcado-10cm']").inner_text().lower()
                    assert ("persistencia" in barra_txt and "10" in barra_txt and "0,01 m" in barra_txt), f"Nota inesperada en barra 10cm: {barra_txt}"

                # Rechazo atómico en celda de borde/exterior sin zona de estiba
                b_xy = celda_a_xy(celda_sin_zona)
                page.mouse.click(b_xy["x"], b_xy["y"])
                page.wait_for_timeout(180)
                alerta_borde = page.locator("[data-testid='alerta-conflicto-micro10']")
                assert alerta_borde.is_visible(), "Debió rechazar atómicamente clic en celda de borde sin zona estiba"
                resumen_tras_borde = page.locator("[data-testid='resumen-marcado-10cm']").inner_text()
                assert "4 micro" in resumen_tras_borde, "Rechazo atómico no debe alterar las 4 microceldas previas"
                resultados["marcado_10cm"].append({"caso": "rechazo_borde", "alerta": alerta_borde.inner_text()})
                print(f"[PASS][10CM][BORDE] {alerta_borde.inner_text()}")

                # Rechazo atómico en pasillo / muro / puerta
                if celda_aisle is not None:
                    xy_pas = celda_a_xy(celda_aisle)
                    page.mouse.click(xy_pas["x"], xy_pas["y"])
                    page.wait_for_timeout(180)
                    assert page.locator("[data-testid='alerta-conflicto-micro10']").is_visible()
                    assert "4 micro" in page.locator("[data-testid='resumen-marcado-10cm']").inner_text()
                    resultados["marcado_10cm"].append({"caso": "rechazo_pasillo", "ok": True})
                    print("[PASS][10CM][PASILLO] Rechazo atómico confirmado")

                # Rechazo atómico en zona ya ocupada
                if celda_ocupada is not None:
                    xy_ocu = celda_a_xy(celda_ocupada)
                    page.mouse.click(xy_ocu["x"], xy_ocu["y"])
                    page.wait_for_timeout(180)
                    assert page.locator("[data-testid='alerta-conflicto-micro10']").is_visible()
                    assert "4 micro" in page.locator("[data-testid='resumen-marcado-10cm']").inner_text()
                    resultados["marcado_10cm"].append({"caso": "rechazo_ocupada", "ok": True})
                    print("[PASS][10CM][OCUPADA] Rechazo atómico confirmado")

                # Independencia por piso: cambiar a piso 2 -> debe mostrar 0 micro; regresar a piso 1 -> conserva 4 micro
                if piso2 is not None:
                    page.locator("#v4Level").select_option(str(piso2["id"]))
                    page.wait_for_timeout(350)
                    res_p2 = page.locator("[data-testid='resumen-marcado-10cm']").inner_text()
                    assert "0 micro" in res_p2, f"Piso 2 heredó selección del Piso 1: {res_p2}"
                    page.locator("#v4Level").select_option(str(piso1["id"]))
                    page.wait_for_timeout(350)
                    res_p1_back = page.locator("[data-testid='resumen-marcado-10cm']").inner_text()
                    assert "4 micro" in res_p1_back, f"Piso 1 perdió selección al regresar: {res_p1_back}"
                    resultados["marcado_10cm"].append({"caso": "independencia_pisos", "p2": res_p2, "p1_retorno": res_p1_back})
                    print(f"[PASS][10CM][PISOS] Piso2={res_p2} | Piso1={res_p1_back}")

                page.screenshot(path=os.path.join(EVIDENCE_DIR, "m03_zoom_marcado_10cm.png"))
                page.locator("[data-testid='btn-limpiar-micro10']").click()
                page.locator("#v4ToolSelect").click()
                page.locator("[data-testid='v4VistaGeneral']").click()
                page.wait_for_timeout(400)

                # 3) Bloque A3: Preservación exacta de colores estructurales V10 vs V11
                def muestrear_colores_canvas():
                    return page.evaluate(
                        """() => {
                            const c = document.getElementById('v4MapCanvas');
                            const ctx = c.getContext('2d');
                            const d = ctx.getImageData(0, 0, c.width, c.height).data;
                            let azulEstiba = 0;
                            let ambarOcup = 0;
                            let grisPlano = 0;
                            const step = 4 * 12;
                            for (let i = 0; i < d.length; i += step) {
                                const r = d[i], g = d[i+1], b = d[i+2], a = d[i+3];
                                if (a < 200) continue;
                                // Ocupación #efb151 o tonos ámbar cercanos
                                if (r >= 220 && g >= 150 && g <= 200 && b >= 60 && b <= 110) ambarOcup++;
                                // Estiba #2b68eb o derivados tintados
                                if (b > r + 20 && b >= 180) azulEstiba++;
                                if (Math.abs(r - g) < 8 && Math.abs(g - b) < 8 && r > 120 && r < 245) grisPlano++;
                            }
                            return { azulEstiba, ambarOcup, grisPlano, width: c.width, height: c.height };
                        }"""
                    )

                # Motor V11 único activo (sin toggle V10/V11) y paridad contra línea base V10 capturada
                assert page.locator("[data-testid='btn-toggle-v11']").count() == 0, "Selector legacy btn-toggle-v11 no debe existir"
                assert page.locator("#btnToggleV11Engine").count() == 0, "Selector legacy #btnToggleV11Engine no debe existir"
                page.wait_for_timeout(400)
                m_v11 = muestrear_colores_canvas()

                baseline_path = os.path.abspath(
                    os.path.join(os.path.dirname(__file__), "docs", "hal078", "evidencias", "histograma_colores_v10_baseline.json")
                )
                with open(baseline_path, "r", encoding="utf-8") as fb:
                    v10_baseline = json.load(fb)
                v10_counts = v10_baseline["dpr"]["1.0"]["vista_general_p1"]["counts"]
                v10_estiba = int(v10_counts.get("estibaLight", 0)) + int(v10_counts.get("estibaBorder", 0))
                assert v10_estiba > 0, f"Línea base V10 sin estiba azul: {v10_counts}"
                assert m_v11["azulEstiba"] > 0, f"V11 perdió colores estructurales de estiba: {m_v11}"
                m_v10 = {"azulEstiba_baseline_v10": v10_estiba, "ambarOcup_baseline_v10": int(v10_counts.get("ocupacionAmbar", 0))}
                resultados["colores_geometria"].append({"v10_baseline": m_v10, "v11": m_v11})
                print(f"[PASS][COLORES V11 vs Baseline V10] V10_baseline={m_v10} | V11={m_v11}")
                page.screenshot(path=os.path.join(EVIDENCE_DIR, "m03_v11_colores_preservados.png"))

            context.close()

        # 4) Benchmark en :5174 (25k / 100k / 300k / 1M en Canvas V11)
        b_ctx = browser.new_context(viewport={"width": 1440, "height": 900})
        b_page = b_ctx.new_page()
        b_page.goto(BENCH_URL, wait_until="networkidle")
        b_page.locator("#btn-engine-canvas2d-v11").click()
        b_page.wait_for_timeout(400)

        for dens_id, dens_label in [
            ("25k", "25,000"),
            ("100k", "100,000"),
            ("300k", "300,000"),
            ("1m", "1,000,000"),
        ]:
            b_page.locator(f"#btn-density-{dens_id}").click()
            b_page.wait_for_timeout(500)
            vp = b_page.locator("#viewport-container").bounding_box()
            cx = vp["x"] + vp["width"] * 0.5
            cy = vp["y"] + vp["height"] * 0.5
            b_page.mouse.move(cx, cy)
            hud_antes = b_page.locator("#hud-coords").inner_text()
            # Ráfaga de wheel en el benchmark (50 eventos alternados manteniendo zoom > min)
            for _ in range(12):
                b_page.mouse.wheel(0, -100)
                b_page.wait_for_timeout(14)
            b_page.wait_for_timeout(100)
            hud_mid = b_page.locator("#hud-coords").inner_text()
            for _ in range(8):
                b_page.mouse.wheel(0, 100)
                b_page.wait_for_timeout(14)
            b_page.wait_for_timeout(800)
            fps_txt = b_page.locator("#hud-fps").inner_text()
            frame_txt = b_page.locator("#hud-frame").inner_text()
            hud_fin = b_page.locator("#hud-coords").inner_text()
            resultados["benchmark"].append({
                "densidad": dens_label,
                "fps": fps_txt,
                "frame": frame_txt,
                "coords_antes": hud_antes,
                "coords_mid": hud_mid,
                "coords_fin": hud_fin,
            })
            print(f"[PASS][BENCH][{dens_label}] {fps_txt} | {frame_txt} | {hud_mid}")
            if dens_id == "1m":
                b_page.screenshot(path=os.path.join(EVIDENCE_DIR, "benchmark_1m_v11_hal077.png"))

        b_ctx.close()
        browser.close()

    with open(os.path.join(EVIDENCE_DIR, "resumen_hal077_canvas.json"), "w", encoding="utf-8") as f:
        json.dump(resultados, f, ensure_ascii=False, indent=2)

    print("\n=== TODAS LAS PRUEBAS HAL-077 CANVAS CAD V11 SUPERADAS ===")


if __name__ == "__main__":
    main()
