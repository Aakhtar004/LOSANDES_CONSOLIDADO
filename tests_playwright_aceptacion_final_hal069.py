import asyncio
import json
import os
import random
import subprocess
import sys
import time
import urllib.request
from playwright.async_api import async_playwright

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
EVIDENCE_DIR = os.path.join(WORKSPACE_DIR, "evidencias_playwright_post_v07", "aceptacion_final")
CAPTURAS_DIR = os.path.join(EVIDENCE_DIR, "capturas")
VIDEOS_DIR = os.path.join(EVIDENCE_DIR, "videos")
os.makedirs(CAPTURAS_DIR, exist_ok=True)
os.makedirs(VIDEOS_DIR, exist_ok=True)

RESULTADOS = []
DIALOGOS_NATIVOS = []
ERRORES_CONSOLA = []
ERRORES_JS_PAGE = []
ERRORES_HTTP_5XX = []
ESPERANDO_HTTP400_CONC01 = False


def registrar(codigo, descripcion, ok=True, detalle=""):
    RESULTADOS.append(
        {
            "codigo": codigo,
            "descripcion": descripcion,
            "ok": bool(ok),
            "estado": "APROBADO" if ok else "FALLIDO",
            "detalle": detalle,
        }
    )
    icon = "✓" if ok else "✗"
    print(f"  [{icon}] {codigo:<8} | {descripcion:<68} | {'APROBADO' if ok else 'FALLIDO'}")
    if detalle:
        print(f"             -> {detalle}")


def consultar_sql(sql: str) -> str:
    cmd = [
        "docker",
        "exec",
        "-i",
        "gestion-operativa-local-base-datos-1",
        "psql",
        "-U",
        "administrador_bd",
        "-d",
        "gestion_operativa",
        "-t",
        "-A",
        "-c",
        sql,
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", timeout=20)
    if res.returncode != 0:
        raise RuntimeError(f"Error ejecutando SQL: {res.stderr}")
    return res.stdout.strip()


def esperar_servicios_listos(timeout_s=45):
    inicio = time.time()
    while time.time() - inicio < timeout_s:
        try:
            with urllib.request.urlopen(f"{BASE_URL}/iniciar-sesion", timeout=3) as r1, urllib.request.urlopen(
                f"{API_URL}/autenticacion/estado-inicial", timeout=3
            ) as r2:
                if r1.status == 200 and r2.status == 200:
                    return
        except Exception:
            time.sleep(1)
    raise RuntimeError("API (:4000) o Web (:3000) no respondieron a tiempo.")


def snapshot_historico_61641() -> str:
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


async def iniciar_sesion(page):
    await page.goto(f"{BASE_URL}/iniciar-sesion", wait_until="networkidle")
    await page.fill("input[type='email']", ADMIN_EMAIL)
    await page.fill("input[type='password']", ADMIN_PASSWORD)
    await page.click("button[type='submit']")
    await page.wait_for_url("**/inicio**", timeout=25000)
    await page.wait_for_load_state("networkidle")
    await page.locator("h2:has-text('Módulos del Sistema')").wait_for(state="visible", timeout=15000)
    await page.wait_for_timeout(150)


async def seleccionar_complejo_m03(page, navegar=True):
    if navegar:
        await page.goto(f"{BASE_URL}/inventario-deposito", wait_until="networkidle")
    await page.locator("#warehousePicker").wait_for(state="visible", timeout=15000)
    await page.wait_for_function(
        "() => [...(document.querySelector('#warehousePicker')?.options || [])].some(o => o.text.includes('ALM-LOA-COMPLEJO'))",
        timeout=15000,
    )
    val = await page.evaluate(
        """() => {
            const sel = document.getElementById('warehousePicker');
            if (!sel) return '';
            const opt = Array.from(sel.options).find(o => o.text.includes('ALM-LOA-COMPLEJO') || o.text.includes('COMPLEJO GENERAL'));
            return opt ? opt.value : '';
        }"""
    )
    if val:
        actual = await page.evaluate("document.getElementById('warehousePicker')?.value || ''")
        if actual != val:
            await page.select_option("#warehousePicker", val)
    await page.wait_for_function(
        "() => [...(document.querySelector('#v4SelectEnfocarZona')?.options || [])].some(o => o.text.includes('Franja Superior de Estiba SC'))",
        timeout=15000,
    )
    await page.wait_for_timeout(400)
    return val


async def enfocar_zona_op(page, subcadena_nombre: str):
    opt = await page.evaluate(
        """(q) => {
            const s = document.getElementById('v4SelectEnfocarZona');
            const o = s ? Array.from(s.options).find(op => op.text.includes(q)) : null;
            return o ? o.value : '';
        }""",
        subcadena_nombre,
    )
    if opt:
        await page.select_option("#v4SelectEnfocarZona", opt)
        await page.wait_for_timeout(450)
    return opt


async def seleccionar_dos_celdas_op_mouse(page, r: int, c_ini: int, c_fin: int):
    await page.click("#v4ToolSelect")
    await page.locator("#v4MapScroll").scroll_into_view_if_needed()
    await page.wait_for_timeout(150)
    coords = await page.evaluate(
        """({ r, c1, c2 }) => {
            const canvas = document.getElementById('v4MapCanvas');
            const scroll = document.getElementById('v4MapScroll');
            if (!canvas || !scroll) return null;
            const pad = 16;
            const sz = (canvas.width - pad * 2) / 118;
            const cx = pad + ((c1 + c2) * 0.5 + 0.5) * sz;
            const cy = pad + (r + 0.5) * sz;
            scroll.scrollTo({
                left: Math.max(0, cx - scroll.clientWidth / 2),
                top: Math.max(0, cy - scroll.clientHeight / 2),
                behavior: 'auto',
            });
            const rect = canvas.getBoundingClientRect();
            const szCss = (rect.width - pad * 2) / 118;
            return {
                x1: rect.left + pad + (c1 + 0.5) * szCss,
                y1: rect.top + pad + (r + 0.5) * szCss,
                x2: rect.left + pad + (c2 + 0.5) * szCss,
                y2: rect.top + pad + (r + 0.5) * szCss,
            };
        }""",
        {"r": r, "c1": c_ini, "c2": c_fin},
    )
    assert coords, f"No se pudo proyectar celda ({r}, {c_ini}..{c_fin}) en #v4MapCanvas"
    await page.mouse.move(coords["x1"], coords["y1"])
    await page.mouse.down()
    await page.mouse.move(coords["x2"], coords["y2"], steps=5)
    await page.mouse.up()
    await page.wait_for_timeout(300)


async def crear_expediente_e_ingreso_sc(page, doc_numero: str, cantidad: int, r: int, c_ini: int):
    await page.goto(f"{BASE_URL}/archivo-documental", wait_until="networkidle")
    await page.click("button:has-text('Nuevo Expediente')")
    await page.locator("#formNumeroDoc").wait_for(state="visible", timeout=10000)
    await page.fill("#formNumeroDoc", doc_numero)
    await page.fill("#formCliente", f"CONSIGNATARIO CONCURRENCIA {doc_numero}")
    await page.fill("#formProcedencia", "CARGA PRUEBA AISLADA HAL-069")
    await page.click("button[type='submit']:has-text('Crear Expediente')")
    await page.locator("#toastsM06 [role='status']").wait_for(state="visible", timeout=10000)

    await page.fill("input[placeholder*='Buscar por N° documento']", doc_numero)
    await page.wait_for_timeout(600)
    fila_exp = page.locator("table tbody tr", has_text=doc_numero).first
    await fila_exp.wait_for(state="visible", timeout=10000)
    exp_id = consultar_sql(
        f"SELECT id::text FROM operacion.expedientes_documentales WHERE numero_documento = '{doc_numero}' LIMIT 1;"
    )

    await fila_exp.locator("button[title*='asignar cuadrantes']").click()
    await page.wait_for_url("**/inventario-deposito**", timeout=15000)
    alm_id = await seleccionar_complejo_m03(page, navegar=False)
    await enfocar_zona_op(page, "Franja Superior de Estiba SC")
    await seleccionar_dos_celdas_op_mouse(page, r, c_ini, c_ini + 1)

    await page.fill("#v4Ingreso", doc_numero)
    await page.fill("#v4Cliente", f"CONSIGNATARIO CONCURRENCIA {doc_numero}")
    await page.fill("#v4Producto", "MERCANCIA AISLADA CONCURRENCIA")
    await page.fill("#v4Cantidad", str(cantidad))
    await page.click("#v4SubmitIngreso")
    await page.locator("#toasts .toast.success").wait_for(state="visible", timeout=15000)
    await page.wait_for_timeout(450)

    mov_id = consultar_sql(
        f"SELECT id::text FROM operacion.movimientos_inventario WHERE numero_ingreso = '{doc_numero}' AND tipo = 'ingreso' LIMIT 1;"
    )
    return alm_id, exp_id, mov_id


def attach_listeners(page, tag: str):
    async def on_dialog(dialog):
        DIALOGOS_NATIVOS.append({"tag": tag, "type": dialog.type, "message": dialog.message})
        await dialog.dismiss()

    def on_console(msg):
        if msg.type == "error":
            if ESPERANDO_HTTP400_CONC01 and "status of 400 (Bad Request)" in msg.text:
                return
            ERRORES_CONSOLA.append(f"[{tag}] {msg.text}")

    page.on("dialog", on_dialog)
    page.on("pageerror", lambda exc: ERRORES_JS_PAGE.append(f"[{tag}] {exc}"))
    page.on("console", on_console)
    page.on(
        "response",
        lambda res: ERRORES_HTTP_5XX.append(f"[{tag}] {res.status} {res.url}") if res.status >= 500 else None,
    )


async def ejecutar():
    esperar_servicios_listos()
    bd_61641_antes = snapshot_historico_61641()
    sufijo = f"{int(time.time()) % 100000}-{random.randint(10, 99)}"
    doc_conc_sal = f"TEST-PW-CONC-SAL-{sufijo}"
    doc_conc_reub = f"TEST-PW-CONC-REUB-{sufijo}"

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)

        # Dos contextos de navegador completamente independientes (Sesión A y Sesión B)
        context_a = await browser.new_context(
            viewport={"width": 1920, "height": 1080},
            record_video_dir=os.path.join(VIDEOS_DIR, "sesion_a"),
            record_video_size={"width": 1920, "height": 1080},
        )
        context_b = await browser.new_context(
            viewport={"width": 1920, "height": 1080},
            record_video_dir=os.path.join(VIDEOS_DIR, "sesion_b"),
            record_video_size={"width": 1920, "height": 1080},
        )
        await context_a.tracing.start(screenshots=True, snapshots=True, sources=True)

        page_a = await context_a.new_page()
        page_b = await context_b.new_page()
        attach_listeners(page_a, "A")
        attach_listeners(page_b, "B")

        try:
            print("\n=== BLOQUE 0: AUTENTICACIÓN INDEPENDIENTE DE DOS SESIONES ===")
            await asyncio.gather(iniciar_sesion(page_a), iniciar_sesion(page_b))
            registrar("PRE-01", "Dos sesiones independientes autenticadas simultáneamente en Chromium", True)

            # Verificar que no haya celdas ocupadas en Franja Superior SC antes de crear fixtures
            ocupadas_ini = int(
                consultar_sql(
                    """
                    WITH fsc AS (
                      SELECT (jsonb_array_elements_text(g->'cells'))::int AS ci
                      FROM operacion.versiones_planos p
                      JOIN operacion.almacenes a ON a.id = p.almacen_id,
                           jsonb_array_elements(p.datos_malla->'groups'->'1') g
                      WHERE a.codigo = 'ALM-LOA-COMPLEJO' AND p.estado = 'publicado'
                        AND g->>'name' = 'Franja Superior de Estiba SC'
                    )
                    SELECT COUNT(*)
                    FROM operacion.asignaciones_cuadrantes_inventario ac
                    JOIN operacion.niveles_edificio n ON n.id = ac.nivel_edificio_id
                    JOIN operacion.almacenes a ON a.id = n.almacen_id
                    WHERE a.codigo = 'ALM-LOA-COMPLEJO' AND n.piso_numero = 1 AND ac.estado = 'activo'
                      AND (ac.fila * 118 + ac.columna) IN (SELECT ci FROM fsc);
                    """
                )
            )
            assert ocupadas_ini == 0, f"Franja Superior SC tenía {ocupadas_ini} celdas activas antes de la prueba"

            # Crear fixture aislado 1 en Franja Superior SC (row 71, cols 34..35), 60 BULTOS
            alm_id, exp_conc_sal_id, mov_conc_sal_id = await crear_expediente_e_ingreso_sc(
                page_a, doc_conc_sal, 60, 71, 34
            )
            assert mov_conc_sal_id, "No se obtuvo movimiento_id para doc_conc_sal"
            registrar(
                "PRE-02",
                f"Ingreso aislado {doc_conc_sal} (60 BULTOS en F72-C35..C36) creado en SC Superior",
                True,
                f"movId={mov_conc_sal_id}",
            )

            print("\n=== BLOQUE 1: CONCURRENCIA REAL CON DOS SESIONES (pg_advisory_xact_lock) ===")
            # Preparar Sesión A y Sesión B en Control de Ingresos con Modal de Salida abierto por 40 BULTOS cada uno
            async def preparar_modal_salida(page, cantidad_txt: str):
                await seleccionar_complejo_m03(page, navegar=True)
                await page.click(".workflow-tab[data-v='ingresos']")
                fila = page.locator("#v4Rows tr", has_text=doc_conc_sal).first
                await fila.wait_for(state="visible", timeout=15000)
                await fila.locator("button[title*='Registrar salida']").click()
                await page.locator("#inputCantidadSalida").wait_for(state="visible", timeout=10000)
                await page.fill("#inputCantidadSalida", cantidad_txt)

            await asyncio.gather(preparar_modal_salida(page_a, "40"), preparar_modal_salida(page_b, "40"))

            resp_conc1 = {"A": [], "B": []}

            def cap_resp(bucket, prefix_url):
                async def _h(res):
                    if prefix_url in res.url and res.request.method == "POST":
                        try:
                            body = await res.text()
                        except Exception:
                            body = ""
                        bucket.append({"status": res.status, "body": body[:240]})

                return _h

            h1_a = cap_resp(resp_conc1["A"], "/inventario/salidas-deposito")
            h1_b = cap_resp(resp_conc1["B"], "/inventario/salidas-deposito")
            page_a.on("response", h1_a)
            page_b.on("response", h1_b)

            # Disparo simultáneo real desde ambos navegadores
            global ESPERANDO_HTTP400_CONC01
            ESPERANDO_HTTP400_CONC01 = True
            await asyncio.gather(page_a.click("#btnConfirmarSalida"), page_b.click("#btnConfirmarSalida"))
            await page_a.wait_for_timeout(1500)
            await page_b.wait_for_timeout(1500)
            ESPERANDO_HTTP400_CONC01 = False
            page_a.remove_listener("response", h1_a)
            page_b.remove_listener("response", h1_b)

            statuses_c1 = sorted(
                [r["status"] for r in resp_conc1["A"] + resp_conc1["B"]]
            )
            estado_c1_sql = consultar_sql(
                f"""
                SELECT
                  COALESCE(SUM(a.cantidad), 0)::numeric(12,2)::text || '|' ||
                  (SELECT COUNT(*) FROM operacion.movimientos_inventario m2
                   JOIN operacion.asientos_inventario a2 ON a2.movimiento_id = m2.id
                   WHERE m2.tipo = 'salida' AND a2.partida_mercancia_id = (
                     SELECT partida_mercancia_id FROM operacion.asientos_inventario WHERE movimiento_id = '{mov_conc_sal_id}'::uuid LIMIT 1
                   ))::text || '|' ||
                  (SELECT COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario WHERE movimiento_id = '{mov_conc_sal_id}'::uuid AND estado = 'activo')::text
                FROM operacion.asientos_inventario a
                WHERE a.partida_mercancia_id = (
                  SELECT partida_mercancia_id FROM operacion.asientos_inventario WHERE movimiento_id = '{mov_conc_sal_id}'::uuid LIMIT 1
                );
                """
            )
            saldo_c1, n_salidas_c1, activas_c1 = estado_c1_sql.split("|")
            conc1_ok = (
                statuses_c1 == [201, 400]
                and float(saldo_c1) == 20.0
                and int(n_salidas_c1) == 1
                and int(activas_c1) == 2
            )
            await page_a.screenshot(path=os.path.join(CAPTURAS_DIR, "01a_conc01_salidas_sesion_a.png"))
            await page_b.screenshot(path=os.path.join(CAPTURAS_DIR, "01b_conc01_salidas_sesion_b.png"))
            registrar(
                "CONC-01",
                "Salidas simultáneas (40 + 40 sobre 60 BULTOS): 1 éxito (201), 1 rechazo (400), saldo=20",
                conc1_ok,
                f"A={resp_conc1['A']} | B={resp_conc1['B']} | SQL(saldo|salidas|activas)={estado_c1_sql}",
            )

            # Cerrar modal abierto en la sesión rechazada si sigue abierto
            for pg in (page_a, page_b):
                if await pg.locator("#modalSalidaTitulo").is_visible():
                    await pg.click("#modalSalidaTitulo >> xpath=.. >> .. >> button:has-text('✕')")
                    await pg.wait_for_timeout(150)

            # CONC-02: Salida Total simultánea (Sesión A: 20 BULTOS) + Reubicación simultánea (Sesión B -> row 71, cols 36..37)
            await seleccionar_complejo_m03(page_a, navegar=True)
            await page_a.click(".workflow-tab[data-v='ingresos']")
            fila_a = page_a.locator("#v4Rows tr", has_text=doc_conc_sal).first
            await fila_a.wait_for(state="visible", timeout=15000)
            await fila_a.locator("button[title*='Registrar salida']").click()
            await page_a.locator("#btnModoSalidaTotal").wait_for(state="visible", timeout=10000)
            await page_a.click("#btnModoSalidaTotal")
            await page_a.wait_for_timeout(150)

            await seleccionar_complejo_m03(page_b, navegar=True)
            await page_b.click(".workflow-tab[data-v='ingresos']")
            fila_b = page_b.locator("#v4Rows tr", has_text=doc_conc_sal).first
            await fila_b.wait_for(state="visible", timeout=15000)
            await fila_b.locator("button[title*='Reubicar']").click()
            await page_b.locator("button:has-text('Confirmar Reubicación')").wait_for(state="visible", timeout=10000)
            await enfocar_zona_op(page_b, "Franja Superior de Estiba SC")
            await seleccionar_dos_celdas_op_mouse(page_b, 71, 36, 37)
            await page_b.wait_for_function(
                "() => { const b = [...document.querySelectorAll('button')].find(el => el.textContent.includes('Confirmar Reubicación')); return Boolean(b && !b.disabled); }",
                timeout=10000,
            )

            resp_conc2_sal = []
            resp_conc2_reu = []
            h2_a = cap_resp(resp_conc2_sal, "/inventario/salidas-deposito")
            h2_b = cap_resp(resp_conc2_reu, "/inventario/reubicaciones-deposito")
            page_a.on("response", h2_a)
            page_b.on("response", h2_b)

            await asyncio.gather(
                page_a.click("#btnConfirmarSalida"),
                page_b.click("button:has-text('Confirmar Reubicación')"),
            )
            await page_a.wait_for_timeout(1500)
            await page_b.wait_for_timeout(1500)
            page_a.remove_listener("response", h2_a)
            page_b.remove_listener("response", h2_b)

            estado_c2_sql = consultar_sql(
                f"""
                SELECT
                  COALESCE(SUM(a.cantidad), 0)::numeric(12,2)::text || '|' ||
                  (SELECT COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario WHERE movimiento_id = '{mov_conc_sal_id}'::uuid AND estado = 'activo')::text || '|' ||
                  (SELECT COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario WHERE movimiento_id = '{mov_conc_sal_id}'::uuid AND estado = 'liberado')::text
                FROM operacion.asientos_inventario a
                WHERE a.partida_mercancia_id = (
                  SELECT partida_mercancia_id FROM operacion.asientos_inventario WHERE movimiento_id = '{mov_conc_sal_id}'::uuid LIMIT 1
                );
                """
            )
            saldo_c2, activas_c2, liberadas_c2 = estado_c2_sql.split("|")
            sal_st = resp_conc2_sal[0]["status"] if resp_conc2_sal else None
            reu_st = resp_conc2_reu[0]["status"] if resp_conc2_reu else None
            conc2_ok = (
                sal_st == 201
                and reu_st in (201, 400)
                and float(saldo_c2) == 0.0
                and int(activas_c2) == 0
                and int(liberadas_c2) == 2
            )
            await page_a.screenshot(path=os.path.join(CAPTURAS_DIR, "01c_conc02_salida_total_a.png"))
            await page_b.screenshot(path=os.path.join(CAPTURAS_DIR, "01d_conc02_reubicacion_b.png"))
            registrar(
                "CONC-02",
                "Salida Total + Reubicación simultáneas serializadas sin saldo negativo ni celdas huérfanas",
                conc2_ok,
                f"sal={resp_conc2_sal} | reu={resp_conc2_reu} | SQL(saldo|act|lib)={estado_c2_sql}",
            )

            # CONC-03: Dos Reubicaciones simultáneas sobre el mismo movimientoOrigenId
            alm_id, exp_conc_reub_id, mov_conc_reub_id = await crear_expediente_e_ingreso_sc(
                page_a, doc_conc_reub, 50, 72, 34
            )
            assert mov_conc_reub_id, "No se obtuvo movimiento_id para doc_conc_reub"

            async def preparar_reubicacion(page, r_dest: int, c_dest: int):
                await seleccionar_complejo_m03(page, navegar=True)
                await page.click(".workflow-tab[data-v='ingresos']")
                fila = page.locator("#v4Rows tr", has_text=doc_conc_reub).first
                await fila.wait_for(state="visible", timeout=15000)
                await fila.locator("button[title*='Reubicar']").click()
                await page.locator("button:has-text('Confirmar Reubicación')").wait_for(state="visible", timeout=10000)
                await enfocar_zona_op(page, "Franja Superior de Estiba SC")
                await seleccionar_dos_celdas_op_mouse(page, r_dest, c_dest, c_dest + 1)

            await asyncio.gather(
                preparar_reubicacion(page_a, 72, 36),
                preparar_reubicacion(page_b, 72, 38),
            )

            resp_conc3_a = []
            resp_conc3_b = []
            h3_a = cap_resp(resp_conc3_a, "/inventario/reubicaciones-deposito")
            h3_b = cap_resp(resp_conc3_b, "/inventario/reubicaciones-deposito")
            page_a.on("response", h3_a)
            page_b.on("response", h3_b)

            await asyncio.gather(
                page_a.click("button:has-text('Confirmar Reubicación')"),
                page_b.click("button:has-text('Confirmar Reubicación')"),
            )
            await page_a.wait_for_timeout(1500)
            await page_b.wait_for_timeout(1500)
            page_a.remove_listener("response", h3_a)
            page_b.remove_listener("response", h3_b)

            estado_c3_sql = consultar_sql(
                f"""
                SELECT
                  COALESCE(SUM(a.cantidad), 0)::numeric(12,2)::text || '|' ||
                  (SELECT COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario WHERE movimiento_id = '{mov_conc_reub_id}'::uuid AND estado = 'activo')::text || '|' ||
                  (SELECT COUNT(*) FROM operacion.asignaciones_cuadrantes_inventario WHERE movimiento_id = '{mov_conc_reub_id}'::uuid AND estado = 'reubicado')::text || '|' ||
                  COALESCE((SELECT string_agg(codigo_cuadrante, ',' ORDER BY columna) FROM operacion.asignaciones_cuadrantes_inventario WHERE movimiento_id = '{mov_conc_reub_id}'::uuid AND estado = 'activo'), '')
                FROM operacion.asientos_inventario a
                WHERE a.partida_mercancia_id = (
                  SELECT partida_mercancia_id FROM operacion.asientos_inventario WHERE movimiento_id = '{mov_conc_reub_id}'::uuid LIMIT 1
                );
                """
            )
            saldo_c3, activas_c3, reub_c3, cods_c3 = estado_c3_sql.split("|")
            sts_c3 = [
                resp_conc3_a[0]["status"] if resp_conc3_a else None,
                resp_conc3_b[0]["status"] if resp_conc3_b else None,
            ]
            conc3_ok = (
                sts_c3 == [201, 201]
                and float(saldo_c3) == 50.0
                and int(activas_c3) == 2
                and int(reub_c3) == 4
            )
            await page_a.screenshot(path=os.path.join(CAPTURAS_DIR, "01e_conc03_reubicaciones_a.png"))
            await page_b.screenshot(path=os.path.join(CAPTURAS_DIR, "01f_conc03_reubicaciones_b.png"))
            registrar(
                "CONC-03",
                "Dos reubicaciones simultáneas serializadas por pg_advisory_xact_lock sin duplicar celdas activas",
                conc3_ok,
                f"statuses={sts_c3} | SQL(saldo|act|reub|cods)={estado_c3_sql}",
            )

            # Cerrar limpiamente doc_conc_reub mediante Salida Total UI para dejar 0 celdas activas de test en SC
            await seleccionar_complejo_m03(page_a, navegar=True)
            await page_a.click(".workflow-tab[data-v='ingresos']")
            fila_clean = page_a.locator("#v4Rows tr", has_text=doc_conc_reub).first
            await fila_clean.wait_for(state="visible", timeout=15000)
            await fila_clean.locator("button[title*='Registrar salida']").click()
            await page_a.click("#btnModoSalidaTotal")
            await page_a.click("#btnConfirmarSalida")
            await page_a.locator("#modalSalidaTitulo").wait_for(state="hidden", timeout=15000)
            await page_a.wait_for_timeout(400)

            ocupadas_fin = int(
                consultar_sql(
                    """
                    WITH fsc AS (
                      SELECT (jsonb_array_elements_text(g->'cells'))::int AS ci
                      FROM operacion.versiones_planos p
                      JOIN operacion.almacenes a ON a.id = p.almacen_id,
                           jsonb_array_elements(p.datos_malla->'groups'->'1') g
                      WHERE a.codigo = 'ALM-LOA-COMPLEJO' AND p.estado = 'publicado'
                        AND g->>'name' = 'Franja Superior de Estiba SC'
                    )
                    SELECT COUNT(*)
                    FROM operacion.asignaciones_cuadrantes_inventario ac
                    JOIN operacion.niveles_edificio n ON n.id = ac.nivel_edificio_id
                    JOIN operacion.almacenes a ON a.id = n.almacen_id
                    WHERE a.codigo = 'ALM-LOA-COMPLEJO' AND n.piso_numero = 1 AND ac.estado = 'activo'
                      AND (ac.fila * 118 + ac.columna) IN (SELECT ci FROM fsc);
                    """
                )
            )
            registrar(
                "CONC-04",
                "Cero celdas residuales activas en Franja Superior de Estiba SC tras cierre de pruebas",
                ocupadas_fin == 0,
                f"ocupadas_fin={ocupadas_fin}",
            )

            print("\n=== BLOQUE 2: PRECISIÓN DE LA FRANJA SUPERIOR SC ===")
            sc_audit_sql = consultar_sql(
                """
                WITH g AS (
                  SELECT jsonb_array_elements(p.datos_malla->'groups'->'1') grp
                  FROM operacion.versiones_planos p
                  JOIN operacion.almacenes a ON a.id = p.almacen_id
                  WHERE a.codigo = 'ALM-LOA-COMPLEJO' AND p.estado = 'publicado'
                ),
                resumen AS (
                  SELECT grp->>'name' AS nombre,
                         grp->>'type' AS tipo,
                         jsonb_array_length(grp->'cells') AS n_celdas,
                         grp->>'xInicioM' AS xi,
                         grp->>'yInicioM' AS yi,
                         grp->>'anchoGeometricoM' AS aw,
                         grp->>'largoGeometricoM' AS al,
                         grp->>'superficieGeometricaM2' AS sup,
                         (SELECT MIN(c::int/118) FROM jsonb_array_elements_text(grp->'cells') c) AS r_min,
                         (SELECT MAX(c::int/118) FROM jsonb_array_elements_text(grp->'cells') c) AS r_max,
                         (SELECT MIN(c::int%118) FROM jsonb_array_elements_text(grp->'cells') c) AS c_min,
                         (SELECT MAX(c::int%118) FROM jsonb_array_elements_text(grp->'cells') c) AS c_max
                  FROM g
                  WHERE grp->>'name' IN (
                    'Franja Superior de Estiba SC',
                    'Franja Maniobra y Giros SC',
                    'Carril Camiones C',
                    'Carril Camiones B',
                    'Puerta Interior C - SC',
                    'Puerta Interior B - SC'
                  )
                ),
                solapes AS (
                  SELECT c::int AS ci, COUNT(*) AS cnt
                  FROM g, jsonb_array_elements_text(g.grp->'cells') c
                  GROUP BY c::int
                  HAVING COUNT(*) > 1
                )
                SELECT json_build_object(
                  'zonas', (SELECT json_agg(row_to_json(resumen)) FROM resumen),
                  'solapes_piso1', (SELECT COUNT(*) FROM solapes)
                )::text;
                """
            )
            sc_audit = json.loads(sc_audit_sql)
            zona_sc = next((z for z in sc_audit["zonas"] if z["nombre"] == "Franja Superior de Estiba SC"), None)
            sc_meta_ok = (
                zona_sc is not None
                and zona_sc["tipo"] == "estiba"
                and zona_sc["n_celdas"] == 196
                and float(zona_sc["xi"]) == 17.25
                and float(zona_sc["yi"]) == 35.0
                and float(zona_sc["aw"]) == 24.5
                and float(zona_sc["al"]) == 2.2
                and float(zona_sc["sup"]) == 53.9
                and zona_sc["r_min"] == 71
                and zona_sc["r_max"] == 74
                and zona_sc["c_min"] == 34
                and zona_sc["c_max"] == 82
                and sc_audit["solapes_piso1"] == 0
            )
            registrar(
                "SC-01",
                "SC Superior preserva 24.5x2.2m (53.9 m2) y 196 celdas 0.5x0.5m (49 m2) sin solapes",
                sc_meta_ok,
                json.dumps(zona_sc, ensure_ascii=False),
            )

            # Verificar rechazo RN-07 al intentar ingresar sobre Franja Maniobra y Giros SC (circulación)
            res_maniobra = await context_a.request.post(
                f"{BASE_URL}/api/v1/inventario/ingresos-deposito",
                data={
                    "almacenId": alm_id,
                    "pisoNumero": 1,
                    "cantidad": 10,
                    "unidad": "BULTOS",
                    "numeroIngreso": f"TEST-PW-NEG-MAN-{sufijo}",
                    "cliente": "TEST NEGATIVO RN07",
                    "producto": "TEST",
                    "cuadrantes": [{"fila": 76, "columna": 40, "codigo": "F77-C41"}],
                },
            )
            registrar(
                "SC-02",
                "Celdas de circulación adyacentes (Maniobra SC F77-C41) rechazadas para estiba (HTTP 400)",
                res_maniobra.status == 400,
                f"status={res_maniobra.status} body={(await res_maniobra.text())[:140]}",
            )

            # Capturas visuales SC en Plano Operativo y Diseñador CAD
            await seleccionar_complejo_m03(page_a, navegar=True)
            await enfocar_zona_op(page_a, "Franja Superior de Estiba SC")
            await page_a.click("#v4ZoomPreset100")
            await page_a.wait_for_timeout(200)
            await page_a.locator("#v4Minimap").scroll_into_view_if_needed()
            await page_a.evaluate(
                """() => {
                    const s = document.getElementById('v4MapScroll');
                    const c = document.getElementById('v4MapCanvas');
                    if (!s || !c) return;
                    const pad = 16;
                    const sz = (c.width - pad * 2) / 118;
                    s.scrollLeft = Math.max(0, pad + 58 * sz - s.clientWidth / 2);
                    s.scrollTop = Math.max(0, pad + 76 * sz - s.clientHeight / 2);
                }"""
            )
            await page_a.wait_for_timeout(250)
            await page_a.screenshot(path=os.path.join(CAPTURAS_DIR, "02a_sc_operativo.png"))

            await page_a.click(".workflow-tab[data-v='cad']")
            await page_a.locator("#selectEnfocarZona").wait_for(state="visible", timeout=10000)
            opt_sc_cad = await page_a.evaluate(
                """() => {
                    const s = document.getElementById('selectEnfocarZona');
                    const o = Array.from(s.options).find(op => op.text.includes('Franja Superior de Estiba SC'));
                    return o ? o.value : '';
                }"""
            )
            if opt_sc_cad:
                await page_a.select_option("#selectEnfocarZona", opt_sc_cad)
                await page_a.wait_for_timeout(450)
            await page_a.locator("#cadMinimap").scroll_into_view_if_needed()
            await page_a.evaluate(
                """() => {
                    const vp = document.getElementById('viewport');
                    const c = document.getElementById('gridCanvas');
                    if (!vp || !c) return;
                    const pad = 16;
                    const sz = (c.width - pad * 2) / 118;
                    vp.scrollLeft = Math.max(0, pad + 58 * sz - vp.clientWidth / 2);
                    vp.scrollTop = Math.max(0, pad + 76 * sz - vp.clientHeight / 2);
                }"""
            )
            await page_a.wait_for_timeout(250)
            await page_a.screenshot(path=os.path.join(CAPTURAS_DIR, "02b_sc_cad_contornos.png"))

            print("\n=== BLOQUE 3: INSPECCIÓN VISUAL DEFINITIVA EN NAVEGADOR REAL ===")
            # 3.3 Ubicar en plano sobre lote activo real En Depósito y 3.4 Acciones Lucide con tooltips
            await page_a.click(".workflow-tab[data-v='ingresos']")
            await page_a.locator("#v4Rows tr").first.wait_for(state="visible", timeout=15000)
            fila_activo = page_a.locator("#v4Rows tr", has_text="En Depósito").first
            await fila_activo.wait_for(state="visible", timeout=15000)
            num_ingreso_activo = (await fila_activo.locator("td").nth(1).inner_text()).strip()

            # Hover sobre botones Lucide para verificar tooltip CSS data-tooltip y captura
            await fila_activo.locator(".row-actions button").nth(0).hover()
            await page_a.wait_for_timeout(200)
            acciones_info = await fila_activo.evaluate(
                """(tr) => {
                    const btns = Array.from(tr.querySelectorAll('.row-actions button'));
                    return btns.map(b => ({
                        id: b.id,
                        hasSvg: Boolean(b.querySelector('svg')),
                        tooltip: b.getAttribute('data-tooltip'),
                        title: b.title,
                        y: b.getBoundingClientRect().y,
                    }));
                }"""
            )
            await page_a.screenshot(path=os.path.join(CAPTURAS_DIR, "06_acciones_lucide_tooltips.png"))
            registrar(
                "VIS-04",
                "Acciones Lucide (5 botones con SVG y data-tooltip/title en la misma fila)",
                len(acciones_info) == 5
                and all(a["hasSvg"] and a["tooltip"] and a["title"] for a in acciones_info)
                and max(abs(a["y"] - acciones_info[0]["y"]) for a in acciones_info) <= 2.5,
                json.dumps(acciones_info, ensure_ascii=False),
            )

            # Clic en Ubicar en plano -> Mapa centrado en mercancía
            await fila_activo.locator(".row-actions button").nth(0).click()
            await page_a.locator("#v4GpsBeaconPin").wait_for(state="visible", timeout=10000)
            await page_a.wait_for_timeout(450)
            ubicar_check = await page_a.evaluate(
                """() => {
                    const s = document.getElementById('v4MapScroll');
                    const c = document.getElementById('v4MapCanvas');
                    const b = document.getElementById('v4GpsBeaconPin');
                    const sr = s.getBoundingClientRect();
                    const br = b.getBoundingClientRect();
                    const ctx = c.getContext('2d');
                    const img = ctx.getImageData(0, 0, c.width, c.height).data;
                    let blueCount = 0;
                    for (let i = 0; i < img.length; i += 16) {
                        if (img[i + 3] > 200 && img[i] >= 25 && img[i] <= 55 && img[i + 1] >= 85 && img[i + 1] <= 115 && img[i + 2] >= 220) {
                            blueCount++;
                        }
                    }
                    return {
                        beaconVisible: br.left >= sr.left - 30 && br.right <= sr.right + 30 && br.top >= sr.top - 10 && br.bottom <= sr.bottom + 20,
                        blueCount,
                        scrollLeft: s.scrollLeft,
                        scrollTop: s.scrollTop
                    };
                }"""
            )
            await page_a.screenshot(path=os.path.join(CAPTURAS_DIR, "05_ubicar_en_plano_centrado.png"))
            registrar(
                "VIS-03",
                f"«Ubicar en plano» centra viewport y pinta celdas GPS de {num_ingreso_activo}",
                ubicar_check["beaconVisible"] and ubicar_check["blueCount"] > 0,
                json.dumps(ubicar_check),
            )

            # 3.1 Zoom sin dispersión durante TODA la animación (muestreo por frame + rueda mouse)
            await page_a.screenshot(path=os.path.join(CAPTURAS_DIR, "03a_zoom_inicio.png"))
            frames_task = asyncio.create_task(
                page_a.evaluate(
                    """() => new Promise(resolve => {
                        const samples = [];
                        const t0 = performance.now();
                        function step() {
                            const c = document.getElementById('v4MapCanvas');
                            const p = c?.parentElement;
                            const cr = c?.getBoundingClientRect();
                            const pr = p?.getBoundingClientRect();
                            const cs = c ? window.getComputedStyle(c) : null;
                            samples.push({
                                dt: Math.round(performance.now() - t0),
                                dx: cr && pr ? Math.round(Math.abs(cr.left - pr.left) * 100) / 100 : 999,
                                dy: cr && pr ? Math.round(Math.abs(cr.top - pr.top) * 100) / 100 : 999,
                                marginLeft: cs?.marginLeft,
                                domOverlays: document.querySelectorAll('.animacion-respiracion-mercancia').length
                            });
                            if (performance.now() - t0 < 550) {
                                requestAnimationFrame(step);
                            } else {
                                resolve(samples);
                            }
                        }
                        requestAnimationFrame(step);
                    })"""
                )
            )
            await page_a.click("#v4ZoomPreset150")
            await page_a.wait_for_timeout(120)
            await page_a.screenshot(path=os.path.join(CAPTURAS_DIR, "03b_zoom_intermedio.png"))
            await page_a.click("#v4ZoomPreset65")
            await page_a.wait_for_timeout(120)
            await page_a.click("#v4ZoomPreset100")
            frames = await frames_task
            await page_a.screenshot(path=os.path.join(CAPTURAS_DIR, "03c_zoom_final.png"))
            max_dx = max(s["dx"] for s in frames)
            max_dy = max(s["dy"] for s in frames)
            max_dom_overlays = max(s["domOverlays"] for s in frames)
            all_margin_zero = all(s["marginLeft"] == "0px" for s in frames)
            registrar(
                "VIS-01",
                f"Zoom animado ({len(frames)} frames) con cero dispersión canvas-wrapper y cero overlays DOM",
                max_dx <= 1.5 and max_dy <= 1.5 and max_dom_overlays == 0 and all_margin_zero,
                f"frames={len(frames)}, maxDx={max_dx}, maxDy={max_dy}, overlays={max_dom_overlays}",
            )

            # 3.2 Minimapa fijo y visible tras scroll en Plano Operativo (#v4Minimap) y CAD (#cadMinimap)
            await page_a.click("#v4ZoomPreset150")
            await page_a.wait_for_timeout(200)
            await page_a.locator("#v4Minimap").scroll_into_view_if_needed()
            await page_a.wait_for_timeout(150)
            v4_mm_antes = await page_a.evaluate(
                """() => {
                    const mm = document.getElementById('v4Minimap').getBoundingClientRect();
                    const vr = document.getElementById('v4MinimapViewport');
                    return {
                        top: mm.top, left: mm.left, width: mm.width, height: mm.height,
                        bottom: mm.bottom, right: mm.right,
                        vrY: vr ? parseFloat(vr.getAttribute('y') || '0') : null,
                    };
                }"""
            )
            await page_a.evaluate(
                """() => {
                    const s = document.getElementById('v4MapScroll');
                    s.scrollTop = Math.min(s.scrollHeight - s.clientHeight, 950);
                    s.scrollLeft = Math.min(s.scrollWidth - s.clientWidth, 650);
                }"""
            )
            await page_a.wait_for_timeout(250)
            v4_mm_despues = await page_a.evaluate(
                """() => {
                    const mm = document.getElementById('v4Minimap').getBoundingClientRect();
                    const vr = document.getElementById('v4MinimapViewport');
                    return {
                        top: mm.top, left: mm.left, width: mm.width, height: mm.height,
                        visibleInViewport: mm.width > 50 && mm.height > 50 && mm.top >= 0 && mm.bottom <= window.innerHeight + 1 && mm.right <= window.innerWidth + 1,
                        vrY: vr ? parseFloat(vr.getAttribute('y') || '0') : null,
                    };
                }"""
            )
            await page_a.screenshot(path=os.path.join(CAPTURAS_DIR, "04a_minimapa_operativo.png"))

            await page_a.click(".workflow-tab[data-v='cad']")
            await page_a.locator("#cadMinimap").wait_for(state="visible", timeout=10000)
            for _ in range(3):
                await page_a.click("#zoomPlus")
            await page_a.locator("#cadMinimap").scroll_into_view_if_needed()
            await page_a.wait_for_timeout(150)
            cad_mm_antes = await page_a.evaluate(
                """() => {
                    const mm = document.getElementById('cadMinimap').getBoundingClientRect();
                    const vr = document.getElementById('cadMinimapViewport');
                    return {
                        top: mm.top, left: mm.left, width: mm.width, height: mm.height,
                        vrY: vr ? parseFloat(vr.getAttribute('y') || '0') : null,
                    };
                }"""
            )
            await page_a.evaluate(
                """() => {
                    const vp = document.getElementById('viewport');
                    vp.scrollTop = Math.min(vp.scrollHeight - vp.clientHeight, 850);
                    vp.scrollLeft = Math.min(vp.scrollWidth - vp.clientWidth, 550);
                }"""
            )
            await page_a.wait_for_timeout(250)
            cad_mm_despues = await page_a.evaluate(
                """() => {
                    const mm = document.getElementById('cadMinimap').getBoundingClientRect();
                    const vr = document.getElementById('cadMinimapViewport');
                    return {
                        top: mm.top, left: mm.left, width: mm.width, height: mm.height,
                        visibleInViewport: mm.width > 50 && mm.height > 50 && mm.top >= 0 && mm.bottom <= window.innerHeight + 1 && mm.right <= window.innerWidth + 1,
                        vrY: vr ? parseFloat(vr.getAttribute('y') || '0') : null,
                    };
                }"""
            )
            await page_a.screenshot(path=os.path.join(CAPTURAS_DIR, "04b_minimapa_cad.png"))
            minimap_ok = (
                abs(v4_mm_antes["top"] - v4_mm_despues["top"]) <= 2.0
                and abs(cad_mm_antes["top"] - cad_mm_despues["top"]) <= 2.0
                and v4_mm_despues["visibleInViewport"]
                and cad_mm_despues["visibleInViewport"]
            )
            registrar(
                "VIS-02",
                "Minimap fijo y visible durante zoom y scroll en Plano Operativo y Diseñador CAD",
                minimap_ok,
                f"v4Vis={v4_mm_despues['visibleInViewport']}, cadVis={cad_mm_despues['visibleInViewport']}, v4VrY={v4_mm_antes['vrY']}->{v4_mm_despues['vrY']}, cadVrY={cad_mm_antes['vrY']}->{cad_mm_despues['vrY']}",
            )

            # 3.5 Nuevo expediente limitado a ingreso + 3.7 Toast M06 visible
            await page_a.goto(f"{BASE_URL}/archivo-documental", wait_until="networkidle")
            await page_a.click("button:has-text('Nuevo Expediente')")
            await page_a.locator("#formTipoMovimiento").wait_for(state="visible", timeout=10000)
            tipo_modal = await page_a.evaluate(
                """() => {
                    const s = document.getElementById('formTipoMovimiento');
                    return { value: s.value, disabled: s.disabled, opts: Array.from(s.options).map(o => o.value) };
                }"""
            )
            await page_a.screenshot(path=os.path.join(CAPTURAS_DIR, "07_m06_nuevo_expediente_solo_ingreso.png"))
            await page_a.click("#btnCerrarFormularioExpedienteX")
            await page_a.wait_for_timeout(150)
            registrar(
                "VIS-05",
                "Modal Nuevo Expediente M06 limitado estrictamente a Ingreso de Mercancía",
                tipo_modal["value"] == "ingreso" and tipo_modal["disabled"] is True and tipo_modal["opts"] == ["ingreso"],
                json.dumps(tipo_modal),
            )

            # 3.6 Salida completa bloqueando reubicaciones y salidas + 3.7 Toasts visibles
            await page_a.select_option("#filtroEstadoLogistico", "salida_completa")
            await page_a.fill("input[placeholder*='Buscar por N° documento']", doc_conc_sal)
            await page_a.wait_for_timeout(600)
            fila_m06_sal = page_a.locator("table tbody tr", has_text=doc_conc_sal).first
            await fila_m06_sal.wait_for(state="visible", timeout=10000)
            await fila_m06_sal.locator("button[title*='Salida completa']").click()
            await page_a.wait_for_url("**/inventario-deposito**", timeout=15000)
            await page_a.locator("#toasts .toast").wait_for(state="visible", timeout=10000)
            await page_a.screenshot(path=os.path.join(CAPTURAS_DIR, "09b_toast_m03_visible.png"))
            await page_a.locator("#v4GpsBeaconPin[data-historico='true']").wait_for(state="visible", timeout=12000)
            toast_m03_z = await page_a.evaluate("window.getComputedStyle(document.getElementById('toasts')).zIndex")
            btn_reu_dis = await page_a.locator("#btnReubicarContextoM03").is_disabled()
            btn_sal_dis = await page_a.locator("#btnSalidaContextoM03").is_disabled()
            await page_a.screenshot(path=os.path.join(CAPTURAS_DIR, "08_salida_completa_bloqueo_y_toast.png"))
            registrar(
                "VIS-06",
                "Salida Completa bloquea Reubicar y Salida en M03 (?modo=historico) y muestra toast z=9999",
                "modo=historico" in page_a.url and btn_reu_dis and btn_sal_dis and int(toast_m03_z) >= 9999,
                f"url={page_a.url}, reuDis={btn_reu_dis}, salDis={btn_sal_dis}, z={toast_m03_z}",
            )

            # Disparar toast M06 real editando ubicación física de doc_conc_sal o guardando observación
            await page_a.goto(f"{BASE_URL}/archivo-documental", wait_until="networkidle")
            await page_a.select_option("#filtroEstadoLogistico", "todos")
            await page_a.fill("input[placeholder*='Buscar por N° documento']", doc_conc_sal)
            await page_a.wait_for_timeout(600)
            fila_m06_edit = page_a.locator("table tbody tr", has_text=doc_conc_sal).first
            await fila_m06_edit.locator("button[title*='Editar']").click()
            await page_a.locator("#formEstadoArchivado").wait_for(state="visible", timeout=10000)
            await page_a.fill("#formObservaciones", "Validación Toast M06 HAL-069")
            await page_a.click("button[type='submit']:has-text('Guardar Cambios')")
            await page_a.locator("#toastsM06 [role='status']").wait_for(state="visible", timeout=10000)
            toast_m06_z = await page_a.evaluate("window.getComputedStyle(document.getElementById('toastsM06')).zIndex")
            await page_a.screenshot(path=os.path.join(CAPTURAS_DIR, "09_toast_m06_visible.png"))
            registrar(
                "VIS-07",
                "Toast portal M06 visible sobre operación real (z-index >= 9999, sin alert nativo)",
                int(toast_m06_z) >= 9999 and len(DIALOGOS_NATIVOS) == 0,
                f"zIndex={toast_m06_z}, dialogos={len(DIALOGOS_NATIVOS)}",
            )

            # Verificar preservación absoluta de TEST-PW-P01-61641 y ausencia de errores
            bd_61641_despues = snapshot_historico_61641()
            registrar(
                "DB-01",
                "Datos históricos existentes (TEST-PW-P01-61641) permanecen 100% inalterados",
                bd_61641_antes == bd_61641_despues,
                f"idéntico={bd_61641_antes == bd_61641_despues}",
            )
            registrar(
                "SYS-01",
                "Cero errores JS/consola inesperados y cero HTTP >= 500 en ambas sesiones Playwright",
                len(ERRORES_CONSOLA) == 0 and len(ERRORES_JS_PAGE) == 0 and len(ERRORES_HTTP_5XX) == 0,
                f"consola={ERRORES_CONSOLA}, jsPage={ERRORES_JS_PAGE}, http5xx={ERRORES_HTTP_5XX}",
            )

        finally:
            try:
                await context_a.tracing.stop(path=os.path.join(EVIDENCE_DIR, "trace_aceptacion_final.zip"))
            except Exception:
                pass
            await context_a.close()
            await context_b.close()
            await browser.close()

    resumen = {
        "total": len(RESULTADOS),
        "aprobados": sum(1 for r in RESULTADOS if r["ok"]),
        "fallidos": sum(1 for r in RESULTADOS if not r["ok"]),
        "resultados": RESULTADOS,
    }
    with open(os.path.join(EVIDENCE_DIR, "reporte_aceptacion_final.json"), "w", encoding="utf-8") as f:
        json.dump(resumen, f, indent=2, ensure_ascii=False)
    print(f"\nRESUMEN ACEPTACIÓN FINAL HAL-069: {resumen['aprobados']}/{resumen['total']} APROBADOS, {resumen['fallidos']} FALLIDOS.")
    if resumen["fallidos"] > 0:
        sys.exit(1)


if __name__ == "__main__":
    asyncio.run(ejecutar())
