import os
import sys
import json
import time
import math
import random
import subprocess
from playwright.sync_api import sync_playwright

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
API_URL = os.environ.get("SGO_API_URL", "http://127.0.0.1:4000/api/v1")
WORKSPACE_DIR = os.path.abspath(os.path.dirname(__file__))
EVIDENCE_DIR = os.path.join(WORKSPACE_DIR, "evidencias_playwright_post_v07")
CAPTURAS_DIR = os.path.join(EVIDENCE_DIR, "capturas")
VIDEOS_DIR = os.path.join(EVIDENCE_DIR, "videos")
os.makedirs(CAPTURAS_DIR, exist_ok=True)
os.makedirs(VIDEOS_DIR, exist_ok=True)

RESULTADOS = []
DIALOGOS_NATIVOS = []
ERRORES_CONSOLA = []
ERRORES_HTTP_5XX = []


def registrar(codigo, descripcion, ok=True, detalle=""):
    RESULTADOS.append({
        "codigo": codigo,
        "descripcion": descripcion,
        "ok": bool(ok),
        "estado": "APROBADO" if ok else "FALLIDO",
        "detalle": detalle,
    })
    icon = "✓" if ok else "✗"
    print(f"  [{icon}] {codigo:<7} | {descripcion:<68} | {'APROBADO' if ok else 'FALLIDO'}")
    if detalle:
        print(f"            -> {detalle}")


def consultar_sql(sql: str) -> str:
    cmd = [
        "docker", "exec", "-i",
        "gestion-operativa-local-base-datos-1",
        "psql", "-U", "administrador_bd", "-d", "gestion_operativa",
        "-t", "-A", "-c", sql,
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", timeout=20)
    if res.returncode != 0:
        raise RuntimeError(f"Error ejecutando SQL: {res.stderr}")
    return res.stdout.strip()


def esperar_servicios_listos(timeout_s=45):
    import urllib.request
    inicio = time.time()
    while time.time() - inicio < timeout_s:
        try:
            with urllib.request.urlopen(f"{BASE_URL}/iniciar-sesion", timeout=3) as r1, \
                 urllib.request.urlopen(f"{API_URL}/autenticacion/estado-inicial", timeout=3) as r2:
                if r1.status == 200 and r2.status == 200:
                    return
        except Exception:
            time.sleep(1)
    raise RuntimeError("API (:4000) o Web (:3000) no respondieron a tiempo.")


def iniciar_sesion(page):
    page.goto(f"{BASE_URL}/iniciar-sesion", wait_until="networkidle")
    page.fill("input[type='email']", ADMIN_EMAIL)
    page.fill("input[type='password']", ADMIN_PASSWORD)
    page.click("button[type='submit']")
    page.wait_for_url("**/inicio**", timeout=25000)
    page.wait_for_load_state("networkidle")
    page.locator("h2:has-text('Módulos del Sistema')").wait_for(state="visible", timeout=15000)
    page.wait_for_timeout(200)


def seleccionar_complejo_m03(page, navegar=True):
    if navegar:
        page.goto(f"{BASE_URL}/inventario-deposito", wait_until="networkidle")
    page.locator("#warehousePicker").wait_for(state="visible", timeout=15000)
    page.wait_for_function(
        "() => [...(document.querySelector('#warehousePicker')?.options || [])].some(o => o.text.includes('ALM-LOA-COMPLEJO'))",
        timeout=15000,
    )
    val = page.evaluate("""() => {
        const sel = document.getElementById('warehousePicker');
        if (!sel) return '';
        const opt = Array.from(sel.options).find(o => o.text.includes('ALM-LOA-COMPLEJO') || o.text.includes('COMPLEJO GENERAL'));
        return opt ? opt.value : '';
    }""")
    if val:
        actual = page.evaluate("document.getElementById('warehousePicker')?.value || ''")
        if actual != val:
            page.select_option("#warehousePicker", val)
    page.wait_for_function(
        "() => [...(document.querySelector('#v4SelectEnfocarZona')?.options || [])].some(o => o.text.includes('Franja Superior de Estiba SC'))",
        timeout=15000,
    )
    page.wait_for_timeout(450)
    return val


def snapshot_historico_bd():
    return consultar_sql(
        """
        SELECT
          m.numero_ingreso,
          m.id::text,
          COALESCE(SUM(a.cantidad), 0)::numeric(12,2),
          COUNT(ac.id) FILTER (WHERE ac.estado = 'activo'),
          COUNT(ac.id) FILTER (WHERE ac.estado = 'liberado')
        FROM operacion.movimientos_inventario m
        LEFT JOIN operacion.asientos_inventario a ON (a.organizacion_id, a.movimiento_id) = (m.organizacion_id, m.id)
        LEFT JOIN operacion.asignaciones_cuadrantes_inventario ac ON ac.movimiento_id = m.id
        WHERE m.numero_ingreso = 'TEST-PW-P01-61641'
        GROUP BY m.numero_ingreso, m.id
        ORDER BY m.id::text;
        """
    )


def ejecutar():
    esperar_servicios_listos()
    bd_antes_61641 = snapshot_historico_bd()
    sufijo = f"{int(time.time()) % 100000}-{random.randint(10, 99)}"
    doc_prueba = f"TEST-PW-PV07-{sufijo}"
    id_exp_creado = None

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            viewport={"width": 1440, "height": 900},
            record_video_dir=VIDEOS_DIR,
            record_video_size={"width": 1440, "height": 900},
        )
        context.tracing.start(screenshots=True, snapshots=True, sources=True)
        page = context.new_page()

        def on_dialog(dialog):
            DIALOGOS_NATIVOS.append({"type": dialog.type, "message": dialog.message})
            dialog.dismiss()

        page.on("dialog", on_dialog)
        page.on("console", lambda msg: ERRORES_CONSOLA.append(msg.text) if msg.type == "error" else None)
        page.on("response", lambda res: ERRORES_HTTP_5XX.append(f"{res.status} {res.url}") if res.status >= 500 else None)

        try:
            print("=== 1. LOGIN REAL EN SISTEMA DE GESTIÓN OPERATIVA ===")
            iniciar_sesion(page)
            registrar("PRE-01", "Autenticación con administrador real en navegador Chromium", True)

            print("=== GRUPO A & D: UBICAR EN PLANO + SINCRONIZACIÓN ZOOM/GPS (IMG1 + IMG4) ===")
            alm_id = seleccionar_complejo_m03(page)
            registrar("PRE-02", "Complejo ALM-LOA-COMPLEJO seleccionado en M03", bool(alm_id), f"almId={alm_id}")

            # Ir a Pestaña 2 Control de Ingresos
            page.click(".workflow-tab[data-v='ingresos']")
            page.locator("#v4Rows tr").first.wait_for(state="visible", timeout=15000)

            # Verificar presencia de TEST-PW-P01-61641 o cualquier ingreso activo para probar GPS y tabla
            fila_61641 = page.locator("#v4Rows tr", has_text="TEST-PW-P01-61641").first
            tiene_61641 = fila_61641.count() > 0
            fila_objetivo = fila_61641 if tiene_61641 else page.locator("#v4Rows tr", has_text="En Depósito").first
            num_ingreso_gps = "TEST-PW-P01-61641" if tiene_61641 else (fila_objetivo.locator("td").nth(1).inner_text().strip())

            # IMG5 Verificar iconografía antes de clicar Ubicar en plano
            btn_count = fila_objetivo.locator(".row-actions button").count()
            svg_count = fila_objetivo.locator(".row-actions button svg").count()
            bboxes_acciones = fila_objetivo.evaluate("""(tr) => {
                const btns = Array.from(tr.querySelectorAll('.row-actions button'));
                return btns.map((b) => {
                    const r = b.getBoundingClientRect();
                    return {
                        id: b.id,
                        title: b.title,
                        tooltip: b.getAttribute('data-tooltip'),
                        ariaLabel: b.getAttribute('aria-label'),
                        x: r.x, y: r.y, w: r.width, h: r.height,
                        disabled: b.disabled
                    };
                });
            }""")
            misma_fila = (
                len(bboxes_acciones) == 5
                and max(abs(b["y"] - bboxes_acciones[0]["y"]) for b in bboxes_acciones) <= 2.5
                and all(28 <= b["w"] <= 40 and 28 <= b["h"] <= 40 for b in bboxes_acciones)
                and all(b["ariaLabel"] and b["title"] and b["tooltip"] for b in bboxes_acciones)
            )
            page.screenshot(path=os.path.join(CAPTURAS_DIR, "img5_acciones_iconos_tabla.png"))
            registrar(
                "IMG5-01",
                "Botones de acción en tabla convertidos a 5 iconos Lucide alineados con tooltips",
                btn_count == 5 and svg_count == 5 and misma_fila,
                f"botones={btn_count}, svgs={svg_count}, fila={bboxes_acciones[0]['y'] if bboxes_acciones else None}",
            )

            # Probar modal #modalHistorialIngresoM03 (5to botón Historial)
            fila_objetivo.locator(".row-actions button").nth(4).click()
            page.locator("#modalHistorialIngresoM03").wait_for(state="visible", timeout=5000)
            page.screenshot(path=os.path.join(CAPTURAS_DIR, "img5_modal_historial_m03.png"))
            registrar(
                "IMG5-02",
                "Botón Historial abre #modalHistorialIngresoM03 con trazabilidad del ingreso",
                page.locator("#modalHistorialIngresoM03").is_visible(),
            )
            page.click("#btnCerrarHistorialM03")
            page.locator("#modalHistorialIngresoM03").wait_for(state="hidden", timeout=4000)

            # Clic en Ubicar en plano (IMG4 + IMG1)
            fila_objetivo.locator(".row-actions button").nth(0).click()
            page.locator("#v4GpsBeaconPin").wait_for(state="visible", timeout=10000)
            page.wait_for_timeout(450)

            # Verificar que cero divs .animacion-respiracion-mercancia DOM existen (unificado en canvas!)
            dom_pulses = page.locator(".animacion-respiracion-mercancia").count()
            registrar(
                "IMG1-01",
                "Cero overlays DOM .animacion-respiracion-mercancia sobre canvas (pintado unificado)",
                dom_pulses == 0,
                f"dom_pulses={dom_pulses}",
            )

            # Verificar alineamiento estricto #v4MapCanvas margin y encuadre visible en viewport (IMG4)
            check_gps = page.evaluate("""(almTarget) => {
                const canvas = document.getElementById('v4MapCanvas');
                const scroll = document.getElementById('v4MapScroll');
                const beacon = document.getElementById('v4GpsBeaconPin');
                if (!canvas || !scroll || !beacon) return { ok: false, reason: 'missing elements' };
                const cs = window.getComputedStyle(canvas);
                const cRect = canvas.getBoundingClientRect();
                const sRect = scroll.getBoundingClientRect();
                const bRect = beacon.getBoundingClientRect();
                const pRect = canvas.parentElement.getBoundingClientRect();
                const beaconVisibleInScroll = (
                    bRect.left >= sRect.left - 30 &&
                    bRect.right <= sRect.right + 30 &&
                    bRect.top >= sRect.top - 10 &&
                    bRect.bottom <= sRect.bottom + 20
                );
                // Leer pixeles del canvas para localizar pixeles azules GPS (#2563eb -> r~37, g~99, b~235)
                const ctx = canvas.getContext('2d');
                const img = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
                let minBlueX = Infinity, maxBlueX = -Infinity, minBlueY = Infinity, maxBlueY = -Infinity, blueCount = 0;
                for (let y = 0; y < canvas.height; y += 2) {
                    for (let x = 0; x < canvas.width; x += 2) {
                        const i = (y * canvas.width + x) * 4;
                        if (img[i + 3] > 200 && img[i] >= 25 && img[i] <= 55 && img[i + 1] >= 85 && img[i + 1] <= 115 && img[i + 2] >= 220) {
                            blueCount++;
                            if (x < minBlueX) minBlueX = x;
                            if (x > maxBlueX) maxBlueX = x;
                            if (y < minBlueY) minBlueY = y;
                            if (y > maxBlueY) maxBlueY = y;
                        }
                    }
                }
                const cellsScreenLeft = cRect.left + minBlueX;
                const cellsScreenRight = cRect.left + maxBlueX;
                const cellsScreenTop = cRect.top + minBlueY;
                const cellsScreenBottom = cRect.top + maxBlueY;
                const cellsVisible = blueCount > 0 &&
                    cellsScreenRight >= sRect.left && cellsScreenLeft <= sRect.right &&
                    cellsScreenBottom >= sRect.top && cellsScreenTop <= sRect.bottom;
                return {
                    ok: true,
                    canvasMarginLeft: cs.marginLeft,
                    wrapperDeltaX: Math.abs(cRect.left - pRect.left),
                    beaconVisibleInScroll,
                    cellsVisible,
                    blueCount,
                    minBlueX, maxBlueX, minBlueY, maxBlueY,
                    url: window.location.href
                };
            }""")
            page.screenshot(path=os.path.join(CAPTURAS_DIR, "img4_ubicar_en_plano_enfocado.png"))
            registrar(
                "IMG4-01",
                f"Ubicar en plano enfoca celdas exactas de {num_ingreso_gps} visibles en viewport",
                check_gps.get("ok") and check_gps.get("beaconVisibleInScroll") and check_gps.get("cellsVisible"),
                f"bluePx={check_gps.get('blueCount')}, minY={check_gps.get('minBlueY')}, maxY={check_gps.get('maxBlueY')}",
            )

            # Probar zoom rápido consecutivo + rueda del mouse verificando cero dispersión de celdas fuera del perímetro
            dispersion_ok = True
            detalles_zoom = []
            for btn_id in ["#v4ZoomPreset150", "#v4ZoomPreset65", "#v4ZoomPlus", "#v4ZoomPreset100"]:
                page.click(btn_id)
                page.wait_for_timeout(120)
                snap = page.evaluate("""() => {
                    const c = document.getElementById('v4MapCanvas');
                    const p = c?.parentElement;
                    if (!c || !p) return { aligned: false };
                    const cr = c.getBoundingClientRect();
                    const pr = p.getBoundingClientRect();
                    const cs = window.getComputedStyle(c);
                    return {
                        aligned: Math.abs(cr.left - pr.left) <= 1.5 && Math.abs(cr.top - pr.top) <= 1.5 && cs.marginLeft === '0px',
                        dx: Math.abs(cr.left - pr.left),
                        marginLeft: cs.marginLeft,
                        zoom: document.getElementById('v4ZoomLabel')?.textContent
                    };
                }""")
                detalles_zoom.append(snap)
                if not snap.get("aligned"):
                    dispersion_ok = False
            page.screenshot(path=os.path.join(CAPTURAS_DIR, "img1_zoom_gps_sincronizado.png"))
            registrar(
                "IMG1-02",
                "Zoom sucesivo/rápido conserva alineación 1:1 canvas-wrapper sin dispersión",
                dispersion_ok,
                json.dumps(detalles_zoom),
            )

            # Probar F5 reload conservando foco GPS
            page.reload(wait_until="networkidle")
            page.locator("#v4GpsBeaconPin").wait_for(state="visible", timeout=15000)
            page.wait_for_timeout(500)
            registrar(
                "IMG4-02",
                "Recarga F5 restaura localización GPS enfocada correctamente",
                page.locator("#v4GpsBeaconPin").is_visible(),
            )
            # Cerrar GPS antes de pasar a CAD
            page.click("button:has-text('Nuevo registro')")
            page.wait_for_timeout(200)

            print("=== GRUPO B: GEOMETRÍA Y CONTORNOS SC (IMG2) ===")
            # Verificar PostgreSQL Rev vigente sin mutar
            sc_bd = consultar_sql("""
                SELECT string_agg(g->>'name' || ':' || jsonb_array_length(g->'cells')::text, '|')
                FROM (
                  SELECT jsonb_array_elements(datos_malla->'groups'->'1') g
                  FROM operacion.versiones_planos p
                  JOIN operacion.almacenes a ON a.id = p.almacen_id
                  WHERE a.codigo = 'ALM-LOA-COMPLEJO' AND p.estado = 'publicado'
                ) t
                WHERE g->>'name' LIKE '%SC%' OR g->>'name' LIKE '%Carril%';
            """)
            tiene_sc_bd = "Franja Superior de Estiba SC:196" in sc_bd and "Franja Maniobra y Giros SC:490" in sc_bd
            registrar("IMG2-01", "PostgreSQL ALM-LOA-COMPLEJO conserva SC Estiba (196) y Maniobra (490)", tiene_sc_bd, sc_bd)

            # Cambiar a Diseñador CAD y enfocar Franja Superior de Estiba SC
            page.click(".workflow-tab[data-v='cad']")
            page.locator("#selectEnfocarZona").wait_for(state="visible", timeout=10000)
            opt_sc = page.evaluate("""() => {
                const s = document.getElementById('selectEnfocarZona');
                const o = Array.from(s.options).find(op => op.text.includes('Franja Superior de Estiba SC'));
                return o ? o.value : '';
            }""")
            if opt_sc:
                page.select_option("#selectEnfocarZona", opt_sc)
                page.wait_for_timeout(450)
            # Zoom un poco más cercano para verificar visualmente Estiba Sup. SC y Maniobra SC sin desborde
            page.click("#zoomPlus")
            page.wait_for_timeout(200)
            page.locator("#viewport").scroll_into_view_if_needed()
            page.screenshot(path=os.path.join(CAPTURAS_DIR, "img2_sc_contornos_alineados.png"))

            # Verificar en PostgreSQL datos_malla que Estiba Sup. SC y Maniobra SC son disjuntas y alineadas
            sc_bounds_sql = consultar_sql("""
                WITH elems AS (
                  SELECT g->>'name' AS nombre, (jsonb_array_elements_text(g->'cells'))::int AS ci
                  FROM operacion.versiones_planos p
                  JOIN operacion.almacenes a ON a.id = p.almacen_id,
                       jsonb_array_elements(p.datos_malla->'groups'->'1') g
                  WHERE a.codigo = 'ALM-LOA-COMPLEJO' AND p.estado = 'publicado'
                    AND (g->>'name' LIKE '%Franja Superior de Estiba SC%' OR g->>'name' LIKE '%Franja Maniobra y Giros SC%')
                )
                SELECT nombre || ':' || MIN(ci/118)::text || '..' || MAX(ci/118)::text || ',' || MIN(ci%118)::text || '..' || MAX(ci%118)::text
                FROM elems GROUP BY nombre ORDER BY nombre;
            """)
            disjunts_ok = ("71..74,34..82" in sc_bounds_sql) and ("75..84,34..82" in sc_bounds_sql)
            registrar(
                "IMG2-02",
                "Estiba Sup. SC (rows 71..74) y Maniobra SC (rows 75..84) alineadas y disjuntas",
                disjunts_ok,
                sc_bounds_sql,
            )

            print("=== GRUPO C: MINIMAPA FIJO Y SINCRONIZADO (IMG3) ===")
            # Verificar que #cadMinimap NO es hijo de #viewport (es hijo de #cadViewportWrap)
            cad_minimap_parent_ok = page.evaluate("""() => {
                const mm = document.getElementById('cadMinimap');
                const vp = document.getElementById('viewport');
                const wrap = document.getElementById('cadViewportWrap');
                return Boolean(mm && vp && wrap && wrap.contains(mm) && !vp.contains(mm));
            }""")
            # Hacer zoom alto y scrollear fuerte abajo y a la derecha
            for _ in range(4):
                page.click("#zoomPlus")
            page.wait_for_timeout(150)
            rect_antes_scroll = page.evaluate("""() => {
                const vp = document.getElementById('viewport');
                const mm = document.getElementById('cadMinimap');
                const vr = document.getElementById('cadMinimapViewport');
                return {
                    mmRect: mm.getBoundingClientRect().toJSON(),
                    vpScrollH: vp.scrollHeight,
                    vr: vr ? { x: vr.getAttribute('x'), y: vr.getAttribute('y'), w: vr.getAttribute('width'), h: vr.getAttribute('height') } : null
                };
            }""")
            page.evaluate("""() => {
                const vp = document.getElementById('viewport');
                vp.scrollTop = Math.min(vp.scrollHeight - vp.clientHeight, 750);
                vp.scrollLeft = Math.min(vp.scrollWidth - vp.clientWidth, 450);
            }""")
            page.wait_for_timeout(200)
            rect_despues_scroll = page.evaluate("""() => {
                const mm = document.getElementById('cadMinimap');
                const vr = document.getElementById('cadMinimapViewport');
                const r = mm.getBoundingClientRect();
                return {
                    mmRect: r.toJSON(),
                    visibleInViewport: r.width > 50 && r.height > 50 && r.top >= 0 && r.bottom <= window.innerHeight && r.right <= window.innerWidth,
                    vr: vr ? { x: vr.getAttribute('x'), y: vr.getAttribute('y'), w: vr.getAttribute('width'), h: vr.getAttribute('height') } : null
                };
            }""")
            minimap_moved_y = rect_despues_scroll["vr"] and rect_antes_scroll["vr"] and float(rect_despues_scroll["vr"]["y"]) > float(rect_antes_scroll["vr"]["y"])
            minimap_pinned = abs(rect_antes_scroll["mmRect"]["top"] - rect_despues_scroll["mmRect"]["top"]) <= 2.0
            page.screenshot(path=os.path.join(CAPTURAS_DIR, "img3_cad_minimap_scrolled.png"))
            registrar(
                "IMG3-01",
                "#cadMinimap anclado fuera de #viewport permanece fijo tras scroll y actualiza rectángulo",
                cad_minimap_parent_ok and rect_despues_scroll["visibleInViewport"] and minimap_pinned and minimap_moved_y,
                f"pinned={minimap_pinned}, vr_antes={rect_antes_scroll['vr']}, vr_desp={rect_despues_scroll['vr']}",
            )

            # Probar ocultar/mostrar minimapa + Modo Enfoque + Piso 2 + Mobile 390x844
            page.click("#btnToggleMinimap")
            oculto_ok = page.locator("#cadMinimap").count() == 0 and page.locator("#btnToggleMinimap").is_visible()
            page.click("#btnToggleMinimap")
            restaurado_ok = page.locator("#cadMinimap").is_visible()
            page.click("#btnModoEnfoqueCad")
            page.wait_for_timeout(150)
            enfoque_mm_ok = page.locator("#cadMinimap").is_visible()
            page.click("#btnModoEnfoqueCad")
            page.set_viewport_size({"width": 390, "height": 844})
            page.wait_for_timeout(200)
            page.locator("#cadMinimap").scroll_into_view_if_needed()
            page.wait_for_timeout(150)
            mm_mobile = page.evaluate("""() => {
                const mm = document.getElementById('cadMinimap');
                const wrap = document.getElementById('cadViewportWrap');
                const r = mm.getBoundingClientRect();
                const wr = wrap.getBoundingClientRect();
                return r.width > 50 && r.right <= wr.right + 1 && r.bottom <= wr.bottom + 1 && r.right <= window.innerWidth + 1 && r.bottom <= window.innerHeight + 1;
            }""")
            page.screenshot(path=os.path.join(CAPTURAS_DIR, "img3_cad_minimap_mobile.png"))
            page.set_viewport_size({"width": 1440, "height": 900})
            page.wait_for_timeout(150)
            registrar(
                "IMG3-02",
                "Minimap conserva visibilidad/toggle en Modo Enfoque y responsive móvil 390x844",
                oculto_ok and restaurado_ok and enfoque_mm_ok and mm_mobile,
            )

            print("=== GRUPO F: M06 SOLO INGRESO EN CREACIÓN (IMG6) + TOAST NO-ALERT ===")
            page.goto(f"{BASE_URL}/archivo-documental", wait_until="networkidle")
            page.click("button:has-text('Nuevo Expediente')")
            page.locator("#formTipoMovimiento").wait_for(state="visible", timeout=10000)
            tipo_info = page.evaluate("""() => {
                const s = document.getElementById('formTipoMovimiento');
                const opts = Array.from(s.options).map(o => ({ value: o.value, text: o.text }));
                return { value: s.value, disabled: s.disabled, opts };
            }""")
            page.screenshot(path=os.path.join(CAPTURAS_DIR, "img6_m06_modal_solo_ingreso.png"))
            solo_ingreso_ui = (
                tipo_info["value"] == "ingreso"
                and tipo_info["disabled"] is True
                and len(tipo_info["opts"]) == 1
                and not any(o["value"] == "salida" for o in tipo_info["opts"])
            )
            registrar(
                "IMG6-01",
                "Modal Nuevo Expediente en M06 restringe #formTipoMovimiento estrictamente a Ingreso",
                solo_ingreso_ui,
                json.dumps(tipo_info),
            )

            # Probar backend rechaza POST con tipoMovimiento: 'salida' (HTTP 400) vía APIRequestContext autenticado
            res_sal_exp = context.request.post(
                f"{BASE_URL}/api/v1/archivo/expedientes-documentales",
                data={
                    "tipoMovimiento": "salida",
                    "numeroDocumento": "TEST-PW-BAD-SAL",
                    "anio": 2026,
                    "clienteNombre": "TEST CLIENTE",
                    "procedencia": "TEST",
                    "lugar": "Almacén",
                    "fechaDocumento": "2026-11-16",
                    "numeroParte": 1,
                    "totalPartes": 1,
                    "estado": "archivado_fisico",
                },
            )
            api_status_salida = {"status": res_sal_exp.status, "body": res_sal_exp.text()}
            registrar(
                "IMG6-02",
                "API M06 rechaza creación con tipoMovimiento='salida' (HTTP 400)",
                api_status_salida["status"] == 400,
                f"status={api_status_salida['status']} body={api_status_salida['body'][:140]}",
            )

            # Crear expediente de prueba real TEST-PW-PV07-<suf> desde UI
            page.fill("#formNumeroDoc", doc_prueba)
            page.fill("#formCliente", "CONSIGNATARIO PLAYWRIGHT PV07 S.A.C.")
            page.fill("#formProcedencia", "MAQUINARIA DE PRUEBA PV07")
            page.click("button[type='submit']:has-text('Crear Expediente')")
            page.locator("#toastsM06 [role='status']").wait_for(state="visible", timeout=10000)
            toast_m06_ok = page.locator("#toastsM06 [role='status']").inner_text()
            z_toast_m06 = page.evaluate("window.getComputedStyle(document.getElementById('toastsM06')).zIndex")
            registrar(
                "SEC11-01",
                "Creación M06 dispara Toast Portal visible (#toastsM06 z-index=9999) sin alert()",
                doc_prueba in toast_m06_ok and int(z_toast_m06) >= 9999,
                f"toast='{toast_m06_ok}' zIndex={z_toast_m06}",
            )
            # Probar botón cerrar toast M06
            page.click("#toastsM06 button[aria-label='Cerrar notificación']")
            page.wait_for_timeout(150)

            # Obtener ID del expediente recién creado y navegar vía botón MapPin (?modo=asignar)
            page.fill("input[placeholder*='Buscar por N° documento']", doc_prueba)
            page.wait_for_timeout(700)
            fila_exp_pv07 = page.locator("table tbody tr", has_text=doc_prueba).first
            fila_exp_pv07.wait_for(state="visible", timeout=10000)
            id_exp_creado = consultar_sql(
                f"SELECT id::text FROM operacion.expedientes_documentales WHERE numero_documento = '{doc_prueba}' LIMIT 1;"
            )

            print("=== GRUPO G: CICLO COMPLETO + SALIDA TOTAL + BLOQUEOS POST-SALIDA (IMG7) ===")
            # Clic MapPin sin ubicación -> navega a M03 con toast cross-route (sgo_pending_toast)
            fila_exp_pv07.locator("button[title*='asignar cuadrantes']").click()
            page.wait_for_url("**/inventario-deposito**", timeout=15000)
            page.locator("#toasts .toast").first.wait_for(state="visible", timeout=10000)
            toast_cross = page.locator("#toasts").inner_text()
            z_toast_m03 = page.evaluate("window.getComputedStyle(document.getElementById('toasts')).zIndex")
            registrar(
                "SEC11-02",
                "Toast de navegación M06->M03 persiste tras redirección y renderiza sobre z-index=9999",
                doc_prueba in toast_cross and int(z_toast_m03) >= 9999,
                f"toast='{toast_cross}' zIndex={z_toast_m03}",
            )

            # Seleccionar almacén ALM-LOA-COMPLEJO en dropdown SIN perder expediente ni ?modo=asignar
            alm_id = seleccionar_complejo_m03(page, navegar=False)
            # Enfocar Zona Estiba Principal SC en el plano operativo para seleccionar celdas libres con mouse real
            opt_estiba_op = page.evaluate("""() => {
                const s = document.getElementById('v4SelectEnfocarZona');
                const o = Array.from(s.options).find(op => op.text.includes('Zona Estiba Principal')) || Array.from(s.options).find(op => op.text.includes('Estiba'));
                return o ? o.value : '';
            }""")
            if opt_estiba_op:
                page.select_option("#v4SelectEnfocarZona", opt_estiba_op)
                page.wait_for_timeout(450)

            # Obtener 2 celdas libres adyacentes horizontales de Zona Estiba Principal desde PG
            celda_libre_rc = consultar_sql(f"""
                WITH celdas_estiba AS (
                  SELECT (jsonb_array_elements_text(g->'cells'))::int AS ci
                  FROM operacion.versiones_planos p,
                       jsonb_array_elements(p.datos_malla->'groups'->'1') g
                  WHERE p.almacen_id = '{alm_id}'::uuid AND p.estado = 'publicado'
                    AND g->>'name' LIKE '%Zona Estiba Principal%'
                ),
                ocupadas AS (
                  SELECT ac.fila * 118 + ac.columna AS ci
                  FROM operacion.asignaciones_cuadrantes_inventario ac
                  JOIN operacion.movimientos_inventario m ON m.id = ac.movimiento_id
                  WHERE m.organizacion_id IS NOT NULL AND ac.estado = 'activo'
                    AND ac.nivel_edificio_id = (
                      SELECT id FROM operacion.niveles_edificio WHERE almacen_id = '{alm_id}'::uuid AND piso_numero = 1 LIMIT 1
                    )
                )
                SELECT (ci / 118)::text || ',' || (ci % 118)::text
                FROM celdas_estiba
                WHERE ci NOT IN (SELECT ci FROM ocupadas)
                  AND (ci + 1) IN (SELECT ci FROM celdas_estiba)
                  AND (ci + 1) NOT IN (SELECT ci FROM ocupadas)
                ORDER BY ABS((ci / 118) - 102) + ABS((ci % 118) - 55) ASC
                LIMIT 1;
            """)
            r_sel, c_sel = [int(x) for x in celda_libre_rc.split(",")]
            page.click("#v4ToolSelect")
            page.locator("#v4MapScroll").scroll_into_view_if_needed()
            page.wait_for_timeout(150)
            coords_mouse = page.evaluate("""({ r, c }) => {
                const canvas = document.getElementById('v4MapCanvas');
                const scroll = document.getElementById('v4MapScroll');
                if (!canvas || !scroll) return null;
                const pad = 16;
                const sz = (canvas.width - pad * 2) / 118;
                const cx = pad + (c + 0.5) * sz;
                const cy = pad + (r + 0.5) * sz;
                scroll.scrollTo({
                    left: Math.max(0, cx - scroll.clientWidth / 2),
                    top: Math.max(0, cy - scroll.clientHeight / 2),
                    behavior: 'auto',
                });
                const rect = canvas.getBoundingClientRect();
                const szCss = (rect.width - pad * 2) / 118;
                return {
                    x1: rect.left + pad + (c + 0.5) * szCss,
                    y1: rect.top + pad + (r + 0.5) * szCss,
                    x2: rect.left + pad + (c + 1.5) * szCss,
                    y2: rect.top + pad + (r + 0.5) * szCss,
                };
            }""", {"r": r_sel, "c": c_sel})
            assert coords_mouse, "No se pudo calcular coordenadas de pantalla para selección real"
            page.mouse.move(coords_mouse["x1"], coords_mouse["y1"])
            page.mouse.down()
            page.mouse.move(coords_mouse["x2"], coords_mouse["y2"], steps=4)
            page.mouse.up()
            page.wait_for_timeout(300)

            page.fill("#v4Ingreso", doc_prueba)
            page.fill("#v4Cliente", "CONSIGNATARIO PLAYWRIGHT PV07 S.A.C.")
            page.fill("#v4Producto", "MAQUINARIA DE PRUEBA PV07")
            page.fill("#v4Cantidad", "25")
            page.click("#v4SubmitIngreso")
            page.locator("#toasts .toast.success").wait_for(state="visible", timeout=15000)
            page.wait_for_timeout(500)

            # Ir a Tab 2 Control de Ingresos y ejecutar Salida Total de TEST-PW-PV07-<suf>
            page.click(".workflow-tab[data-v='ingresos']")
            fila_ing_pv07 = page.locator("#v4Rows tr", has_text=doc_prueba).first
            fila_ing_pv07.wait_for(state="visible", timeout=15000)
            mov_id_pv07 = consultar_sql(
                f"SELECT id::text FROM operacion.movimientos_inventario WHERE numero_ingreso = '{doc_prueba}' LIMIT 1;"
            )
            fila_ing_pv07.locator("button[title*='Registrar salida']").click()
            page.locator("#btnModoSalidaTotal").wait_for(state="visible", timeout=8000)
            page.click("#btnModoSalidaTotal")
            page.wait_for_timeout(150)
            page.click("#btnConfirmarSalida")
            page.locator("#modalSalidaTitulo").wait_for(state="hidden", timeout=15000)
            page.locator("#toasts .toast.success", has_text="Salida").wait_for(state="visible", timeout=15000)
            page.wait_for_timeout(500)

            # IMG7 Verificar fila actualizada a Salida Completa + botones Salida & Reubicar deshabilitados
            fila_ing_pv07_post = page.locator("#v4Rows tr", has_text=doc_prueba).first
            texto_fila_post = fila_ing_pv07_post.inner_text()
            btn_states_post = fila_ing_pv07_post.evaluate("""(tr) => {
                const btns = Array.from(tr.querySelectorAll('.row-actions button'));
                return btns.map(b => ({ id: b.id, disabled: b.disabled, title: b.title }));
            }""")
            btns_bloqueados_ok = (
                "Salida Completa" in texto_fila_post
                and btn_states_post[0]["disabled"] is False  # Ubicar en plano (histórico solo lectura)
                and btn_states_post[1]["disabled"] is True   # Salida bloqueada
                and btn_states_post[2]["disabled"] is True   # Reubicar bloqueado
                and btn_states_post[3]["disabled"] is False  # Ficha M06 habilitada
                and btn_states_post[4]["disabled"] is False  # Historial habilitado
            )
            page.screenshot(path=os.path.join(CAPTURAS_DIR, "img7_post_salida_completa_bloqueado.png"))
            registrar(
                "IMG7-01",
                "Post-Salida Completa deshabilita Salida y Reubicar en tabla manteniendo consulta histórica",
                btns_bloqueados_ok,
                json.dumps(btn_states_post),
            )

            # Verificar Ubicar en plano histórico + contexto panel lateral bloquea ambos botones + cero celdas ámbar
            fila_ing_pv07_post.locator(".row-actions button").nth(0).click()
            page.locator("#v4GpsBeaconPin").wait_for(state="visible", timeout=10000)
            ctx_check = page.evaluate("""() => {
                const pin = document.getElementById('v4GpsBeaconPin');
                const btnSal = document.getElementById('btnSalidaContextoM03');
                const btnReu = document.getElementById('btnReubicarContextoM03');
                return {
                    historicoAttr: pin?.getAttribute('data-historico'),
                    pinText: pin?.innerText,
                    salDisabled: btnSal?.disabled,
                    reuDisabled: btnReu?.disabled
                };
            }""")
            registrar(
                "IMG7-02",
                "Localización histórica muestra badge solo lectura y deshabilita Salida/Reubicar en panel",
                ctx_check.get("historicoAttr") == "true" and ctx_check.get("salDisabled") and ctx_check.get("reuDisabled"),
                json.dumps(ctx_check),
            )

            # Pruebas negativas API directa tras Salida Completa vía APIRequestContext autenticado
            cells_neg = [{"fila": r_sel, "columna": c_sel, "codigo": "TEST"}, {"fila": r_sel, "columna": c_sel + 1, "codigo": "TEST"}]
            r_reub = context.request.post(
                f"{BASE_URL}/api/v1/inventario/reubicaciones-deposito",
                data={
                    "movimientoOrigenId": mov_id_pv07,
                    "pisoDestino": "1",
                    "cuadrantesDestino": cells_neg,
                    "motivo": "Intento post salida completa",
                },
            )
            r_sal = context.request.post(
                f"{BASE_URL}/api/v1/inventario/salidas-deposito",
                data={"movimientoOrigenId": mov_id_pv07, "cantidadSalida": 1, "motivo": "Intento post salida completa"},
            )
            r_ing = context.request.post(
                f"{BASE_URL}/api/v1/inventario/ingresos-deposito",
                data={
                    "almacenId": alm_id,
                    "pisoNumero": 1,
                    "cantidad": 1,
                    "unidadMedida": "BULTOS",
                    "numeroIngreso": "REINTENTO-PV07",
                    "clienteNombre": "TEST",
                    "productoDescripcion": "TEST",
                    "expedienteDocumentalId": id_exp_creado,
                    "cuadrantes": cells_neg,
                },
            )
            neg_api = {"reub": r_reub.status, "sal": r_sal.status, "ing": r_ing.status}
            registrar(
                "IMG7-03",
                "Backend rechaza con HTTP 400 reubicación, nueva salida y re-ingreso sobre Salida Completa",
                neg_api["reub"] == 400 and neg_api["sal"] == 400 and neg_api["ing"] == 400,
                json.dumps(neg_api),
            )

            # Verificar redirección desde M06 con Salida Completa -> ?modo=historico (NUNCA modo=asignar)
            page.goto(f"{BASE_URL}/archivo-documental", wait_until="networkidle")
            page.select_option("#filtroEstadoLogistico", "salida_completa")
            page.fill("input[placeholder*='Buscar por N° documento']", doc_prueba)
            page.wait_for_timeout(700)
            fila_m06_comp = page.locator("table tbody tr", has_text=doc_prueba).first
            fila_m06_comp.wait_for(state="visible", timeout=10000)
            fila_m06_comp.locator("button[title*='Salida completa']").click()
            page.wait_for_url("**/inventario-deposito**", timeout=15000)
            url_m06_redirect = page.url
            page.locator("#toasts .toast").wait_for(state="visible", timeout=10000)
            page.locator("#v4GpsBeaconPin[data-historico='true']").wait_for(state="visible", timeout=12000)
            page.screenshot(path=os.path.join(CAPTURAS_DIR, "sec11_toasts_visibles.png"))
            registrar(
                "IMG7-04",
                "M06 Salida Completa abre M03 en modo=historico solo lectura (nunca modo=asignar)",
                "modo=historico" in url_m06_redirect and "modo=asignar" not in url_m06_redirect and page.locator("#btnReubicarContextoM03").is_disabled(),
                url_m06_redirect,
            )

            # Intento directo manual por URL ?modo=asignar&expedienteId=<agotado>
            page.goto(f"{BASE_URL}/inventario-deposito?modo=asignar&expedienteId={id_exp_creado}&almacenId={alm_id}", wait_until="networkidle")
            page.locator("#toasts .toast.error").wait_for(state="visible", timeout=10000)
            toast_err_asign = page.locator("#toasts .toast.error").inner_text()
            registrar(
                "IMG7-05",
                "Acceso manual URL ?modo=asignar con expediente agotado es rechazado con toast de error",
                "saldo 0" in toast_err_asign or "salida física" in toast_err_asign,
                toast_err_asign,
            )

            # Verificar botón cerrar en toast M03 + 0 dialogs nativos + 0 errores de consola + integridad histórica TEST-PW-P01-61641
            page.click("#toasts button[aria-label='Cerrar notificación']")
            page.wait_for_timeout(150)
            registrar("SEC11-03", "Cero llamadas window.alert/confirm/prompt nativas en todo el recorrido", len(DIALOGOS_NATIVOS) == 0, json.dumps(DIALOGOS_NATIVOS))

            bd_despues_61641 = snapshot_historico_bd()
            registrar(
                "DB-01",
                "Registros históricos TEST-PW-P01-61641 permanecen 100% intactos en PostgreSQL",
                bd_antes_61641 == bd_despues_61641,
                f"antes==despues ({len(bd_antes_61641)} chars)",
            )
            registrar("SYS-01", "Cero errores de consola y cero respuestas HTTP >= 500", len(ERRORES_CONSOLA) == 0 and len(ERRORES_HTTP_5XX) == 0, f"console={ERRORES_CONSOLA}, http5xx={ERRORES_HTTP_5XX}")

        finally:
            try:
                context.tracing.stop(path=os.path.join(EVIDENCE_DIR, "trace_post_v07.zip"))
            except Exception:
                pass
            context.close()
            browser.close()

    resumen = {
        "total": len(RESULTADOS),
        "aprobados": sum(1 for r in RESULTADOS if r["ok"]),
        "fallidos": sum(1 for r in RESULTADOS if not r["ok"]),
        "resultados": RESULTADOS,
    }
    with open(os.path.join(EVIDENCE_DIR, "reporte_post_v07.json"), "w", encoding="utf-8") as f:
        json.dump(resumen, f, indent=2, ensure_ascii=False)
    print(f"\nRESUMEN POST-V07: {resumen['aprobados']}/{resumen['total']} APROBADOS, {resumen['fallidos']} FALLIDOS.")
    if resumen["fallidos"] > 0:
        sys.exit(1)


if __name__ == "__main__":
    ejecutar()
