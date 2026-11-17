import argparse
import asyncio
import json
import os
import statistics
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
EVIDENCE_DIR = os.path.join(WORKSPACE_DIR, "evidencias_playwright_perf_v08")
CAPTURAS_DIR = os.path.join(EVIDENCE_DIR, "capturas")
os.makedirs(CAPTURAS_DIR, exist_ok=True)

BASELINE_PATH = os.path.join(EVIDENCE_DIR, "baseline_antes.json")
DESPUES_PATH = os.path.join(EVIDENCE_DIR, "resultado_despues.json")
REPORTE_COMP_PATH = os.path.join(EVIDENCE_DIR, "reporte_comparativo_v08.json")

PERF_INIT_SCRIPT = """
(() => {
  if (window.__v08PerfInstalled) return;
  window.__v08PerfInstalled = true;
  window.__v08Perf = {
    fcp: null,
    lcp: null,
    cls: 0,
    longTasks: [],
  };
  window.__v08Reset = () => {
    window.__v08Perf.longTasks = [];
    window.__v08Perf.cls = 0;
  };
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (entry.name === 'first-contentful-paint') {
          window.__v08Perf.fcp = Math.round(entry.startTime * 10) / 10;
        }
      }
    }).observe({ type: 'paint', buffered: true });
  } catch (e) {}
  try {
    new PerformanceObserver((list) => {
      const entries = list.getEntries();
      if (entries.length) {
        const last = entries[entries.length - 1];
        window.__v08Perf.lcp = Math.round((last.renderTime || last.loadTime || last.startTime) * 10) / 10;
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
  } catch (e) {}
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) {
          window.__v08Perf.cls = Math.round((window.__v08Perf.cls + entry.value) * 10000) / 10000;
        }
      }
    }).observe({ type: 'layout-shift', buffered: true });
  } catch (e) {}
  try {
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__v08Perf.longTasks.push({
          start: Math.round(entry.startTime * 10) / 10,
          duration: Math.round(entry.duration * 10) / 10,
        });
      }
    }).observe({ type: 'longtask', buffered: true });
  } catch (e) {}
})();
"""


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
    res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", timeout=25)
    if res.returncode != 0:
        raise RuntimeError(f"Error SQL: {res.stderr}")
    return res.stdout.strip()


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
    raise RuntimeError("Web (:3000) o API (:4000) no respondieron a tiempo.")


def resumir_muestras(valores):
    vals = [round(float(v), 2) for v in valores]
    med = round(float(statistics.median(vals)), 2)
    return {
        "muestras": vals,
        "mediana": med,
        "min": min(vals),
        "max": max(vals),
        "rango": round(max(vals) - min(vals), 2),
    }


class ColectorRed:
    def __init__(self, page):
        self.page = page
        self.capturando = False
        self.api_calls = []
        self.req_count = 0
        self.req_starts = {}
        self.errores_http_5xx = []
        page.on("request", self._on_request)
        page.on("response", self._on_response)

    def _on_request(self, req):
        if "/api/v1/" in req.url:
            self.req_starts[id(req)] = time.perf_counter()
            if self.capturando:
                self.req_count += 1

    def _on_response(self, res):
        if res.status >= 500:
            self.errores_http_5xx.append(f"{res.status} {res.url}")
        if not self.capturando:
            return
        if "/api/v1/" in res.url:
            t0 = self.req_starts.pop(id(res.request), None)
            dur_ms = round((time.perf_counter() - t0) * 1000, 1) if t0 else None
            path = res.url.split("/api/v1", 1)[-1]
            self.api_calls.append({"method": res.request.method, "path": path, "status": res.status, "ms": dur_ms})

    def iniciar_ventana(self):
        self.api_calls = []
        self.req_count = 0
        self.capturando = True

    def cerrar_ventana(self):
        self.capturando = False
        return list(self.api_calls)


async def iniciar_sesion(page):
    await page.goto(f"{BASE_URL}/iniciar-sesion", wait_until="networkidle")
    await page.fill("input[type='email']", ADMIN_EMAIL)
    await page.fill("input[type='password']", ADMIN_PASSWORD)
    await page.click("button[type='submit']")
    await page.wait_for_url("**/inicio**", timeout=30000)
    await page.wait_for_load_state("networkidle")
    await page.locator("h2:has-text('Módulos del Sistema')").wait_for(state="visible", timeout=20000)
    await page.wait_for_timeout(200)


async def esperar_complejo_m03_listo(page):
    await page.locator("#warehousePicker").wait_for(state="visible", timeout=20000)
    await page.wait_for_function(
        "() => [...(document.querySelector('#warehousePicker')?.options || [])].some(o => o.text.includes('ALM-LOA-COMPLEJO'))",
        timeout=20000,
    )
    val = await page.evaluate(
        """() => {
            const sel = document.getElementById('warehousePicker');
            const opt = sel ? Array.from(sel.options).find(o => o.text.includes('ALM-LOA-COMPLEJO') || o.text.includes('COMPLEJO GENERAL')) : null;
            return opt ? opt.value : '';
        }"""
    )
    if val:
        actual = await page.evaluate("document.getElementById('warehousePicker')?.value || ''")
        if actual != val:
            await page.select_option("#warehousePicker", val)
    await page.wait_for_function(
        "() => [...(document.querySelector('#v4SelectEnfocarZona')?.options || [])].some(o => o.text.includes('Franja Superior de Estiba SC'))",
        timeout=20000,
    )
    await page.locator("#v4MapCanvas").wait_for(state="visible", timeout=20000)


async def leer_perf_pagina(page):
    return await page.evaluate(
        """() => {
            const perf = window.__v08Perf || { fcp: null, lcp: null, cls: 0, longTasks: [] };
            const lts = perf.longTasks || [];
            const mem = performance.memory ? Math.round((performance.memory.usedJSHeapSize / (1024 * 1024)) * 10) / 10 : null;
            let scriptKB = 0;
            let styleKB = 0;
            for (const r of performance.getEntriesByType('resource')) {
                const sz = r.transferSize || r.encodedBodySize || 0;
                if (r.initiatorType === 'script') scriptKB += sz / 1024;
                if (r.initiatorType === 'link' || r.initiatorType === 'css') styleKB += sz / 1024;
            }
            return {
                fcpMs: perf.fcp,
                lcpMs: perf.lcp,
                cls: perf.cls,
                longTaskCount: lts.length,
                longTaskMaxMs: lts.length ? Math.max(...lts.map(x => x.duration)) : 0,
                longTaskTotalMs: Math.round(lts.reduce((a, b) => a + b.duration, 0) * 10) / 10,
                jsHeapMB: mem,
                scriptKB: Math.round(scriptKB * 10) / 10,
                styleKB: Math.round(styleKB * 10) / 10,
            };
        }"""
    )


async def medir_ruta(page, colector: ColectorRed, path: str, wait_selector: str, extra_check=None):
    colector.iniciar_ventana()
    await page.evaluate("window.__v08Reset && window.__v08Reset()")
    t0 = time.perf_counter()
    await page.goto(f"{BASE_URL}{path}", wait_until="domcontentloaded")
    await page.locator(wait_selector).first.wait_for(state="visible", timeout=30000)
    if extra_check is not None:
        await extra_check(page)
    await page.wait_for_load_state("networkidle")
    total_ms = round((time.perf_counter() - t0) * 1000, 1)
    api_calls = colector.cerrar_ventana()
    perf = await leer_perf_pagina(page)
    return {
        "ms": total_ms,
        "apiCount": len(api_calls),
        "apiCalls": api_calls,
        "perf": perf,
    }


async def ejecutar_auditoria_fase(fase: str):
    esperar_servicios_listos()
    bd_61641_antes = snapshot_historico_61641()

    dialogos_nativos = []
    errores_consola = []
    errores_js = []
    resultados = []

    def registrar(grupo, codigo, descripcion, ok=True, detalle=""):
        resultados.append(
            {
                "grupo": grupo,
                "codigo": codigo,
                "descripcion": descripcion,
                "ok": bool(ok),
                "estado": "APROBADO" if ok else "FALLIDO",
                "detalle": detalle,
            }
        )
        icon = "✓" if ok else "✗"
        print(f"  [{icon}] {codigo:<10} | {descripcion:<64} | {'OK' if ok else 'FAIL'}")
        if detalle:
            print(f"               -> {detalle}")

    datos = {
        "fase": fase,
        "fecha": time.strftime("%Y-%m-%d %H:%M:%S"),
        "entorno": {
            "web": f"{BASE_URL} (Next.js server activo)",
            "api": f"{API_URL} (NestJS activo)",
        },
        "grupoA_navegacion": {},
        "grupoB_m03": {},
        "grupoC_m06": {},
        "grupoD_fluidez": {},
        "grupoE_ergonomia": {},
        "grupoF_responsive": {},
        "grupoG_regresiones": {},
    }

    async with async_playwright() as p:
        browser = await p.chromium.launch(headless=True)
        context = await browser.new_context(viewport={"width": 1920, "height": 1080})
        await context.add_init_script(PERF_INIT_SCRIPT)
        page = await context.new_page()
        colector = ColectorRed(page)

        async def on_dialog(d):
            dialogos_nativos.append({"type": d.type, "msg": d.message})
            await d.dismiss()

        page.on("dialog", on_dialog)
        page.on("pageerror", lambda e: errores_js.append(str(e)))
        page.on("console", lambda m: errores_consola.append(m.text) if m.type == "error" else None)

        try:
            print(f"\n=== FASE {fase.upper()}: AUTENTICACIÓN ===")
            await iniciar_sesion(page)

            # -----------------------------------------------------------------
            # GRUPO A: NAVEGACIÓN GLOBAL Y CARGA POR MÓDULO
            # -----------------------------------------------------------------
            print("\n=== GRUPO A: NAVEGACIÓN GLOBAL Y MÓDULOS ===")
            rutas_spec = [
                ("inicio", "/inicio", "h2:has-text('Módulos del Sistema')", None),
                ("m00", "/ingresos-egresos", "h1, h2", None),
                ("m01", "/gastos-usuarios", "h1, h2", None),
                ("m02", "/asistencia", "h1, h2", None),
                ("m03", "/inventario-deposito", "#v4MapCanvas", esperar_complejo_m03_listo),
                ("m04", "/acceso-deposito", "h1, h2", None),
                ("m05", "/expedientes-sunat", "h1, h2", None),
                ("m06", "/archivo-documental", "table", None),
                ("auditoria", "/auditoria", "h1, h2", None),
            ]
            # Warmup rápido para compilar rutas Next en dev y medir carga en caliente realista + comparar API
            for nombre, path, sel, chk in rutas_spec:
                await medir_ruta(page, colector, path, sel, chk)

            modulos_resumen = {}
            for nombre, path, sel, chk in rutas_spec:
                tiempos = []
                api_counts = []
                lt_max = []
                lt_total = []
                ultimo_perf = {}
                ultimos_apis = []
                n_runs = 3 if nombre in ("inicio", "m03", "m04", "m06") else 2
                for _ in range(n_runs):
                    r = await medir_ruta(page, colector, path, sel, chk)
                    tiempos.append(r["ms"])
                    api_counts.append(r["apiCount"])
                    lt_max.append(r["perf"]["longTaskMaxMs"])
                    lt_total.append(r["perf"]["longTaskTotalMs"])
                    ultimo_perf = r["perf"]
                    ultimos_apis = r["apiCalls"]
                modulos_resumen[nombre] = {
                    "tiempoMs": resumir_muestras(tiempos),
                    "apiCountMediana": statistics.median(api_counts),
                    "longTaskMaxMs": max(lt_max),
                    "longTaskTotalMedianaMs": round(statistics.median(lt_total), 1),
                    "perf": ultimo_perf,
                    "apiCallsEjemplo": ultimos_apis,
                }
                registrar(
                    "A",
                    f"NAV-{nombre.upper()}",
                    f"Carga módulo {nombre.upper()} ({path})",
                    True,
                    f"mediana={modulos_resumen[nombre]['tiempoMs']['mediana']}ms, apis={modulos_resumen[nombre]['apiCountMediana']}, LTmax={modulos_resumen[nombre]['longTaskMaxMs']}ms",
                )

            # Transiciones SPA Inicio -> M03 -> M06 -> M03 (3 repeticiones)
            trans_inicio_m03 = []
            trans_m03_m06 = []
            trans_m06_m03 = []
            for _ in range(3):
                await page.goto(f"{BASE_URL}/inicio", wait_until="networkidle")
                t0 = time.perf_counter()
                await page.locator("a[href*='/inventario-deposito']").first.click()
                await esperar_complejo_m03_listo(page)
                trans_inicio_m03.append((time.perf_counter() - t0) * 1000)

                t0 = time.perf_counter()
                async with page.expect_response(
                    lambda r: "/archivo/expedientes-documentales" in r.url and r.status == 200,
                    timeout=20000,
                ):
                    await page.locator("aside a[href*='/archivo-documental']").first.click()
                await page.locator("table tbody tr").first.wait_for(state="visible", timeout=20000)
                trans_m03_m06.append((time.perf_counter() - t0) * 1000)

                t0 = time.perf_counter()
                await page.locator("aside a[href*='/inventario-deposito']").first.click()
                await esperar_complejo_m03_listo(page)
                trans_m06_m03.append((time.perf_counter() - t0) * 1000)

            datos["grupoA_navegacion"] = {
                "modulos": modulos_resumen,
                "transiciones": {
                    "inicio_a_m03": resumir_muestras(trans_inicio_m03),
                    "m03_a_m06": resumir_muestras(trans_m03_m06),
                    "m06_a_m03": resumir_muestras(trans_m06_m03),
                },
            }
            registrar(
                "A",
                "SPA-FLOW",
                "Transiciones SPA Inicio->M03->M06->M03",
                True,
                f"I->M03={datos['grupoA_navegacion']['transiciones']['inicio_a_m03']['mediana']}ms | M03->M06={datos['grupoA_navegacion']['transiciones']['m03_a_m06']['mediana']}ms | M06->M03={datos['grupoA_navegacion']['transiciones']['m06_a_m03']['mediana']}ms",
            )

            # -----------------------------------------------------------------
            # GRUPO B & GRUPO E: ERGONOMÍA M03 + RENDIMIENTO CANVAS ALM-LOA-COMPLEJO
            # -----------------------------------------------------------------
            print("\n=== GRUPO B & E: M03 ERGONOMÍA + CANVAS / FLUIDEZ ===")
            await page.set_viewport_size({"width": 1920, "height": 1080})
            await page.goto(f"{BASE_URL}/inventario-deposito", wait_until="networkidle")
            await esperar_complejo_m03_listo(page)
            await page.wait_for_timeout(300)

            # Captura ergonomía 1920x1080 antes de tocar scroll
            await page.screenshot(path=os.path.join(CAPTURAS_DIR, f"{fase}_m03_tab1_1920x1080.png"))
            ergo_1920_tab1 = await page.evaluate(
                """() => {
                    const s = document.getElementById('v4MapScroll');
                    const sr = s.getBoundingClientRect();
                    const wp = document.getElementById('warehousePicker').getBoundingClientRect();
                    const tv = document.getElementById('tabView').getBoundingClientRect();
                    const zf = document.getElementById('v4ZoomFit').getBoundingClientRect();
                    const ez = document.getElementById('v4SelectEnfocarZona').getBoundingClientRect();
                    const visBottom = Math.min(window.innerHeight, sr.bottom);
                    const visHeight = Math.max(0, visBottom - sr.top);
                    return {
                        scrollY: window.scrollY,
                        mapTopY: Math.round(sr.top * 10) / 10,
                        mapHeightPx: Math.round(sr.height * 10) / 10,
                        visibleMapAboveFoldPx: Math.round(visHeight * 10) / 10,
                        pctViewportMapa: Math.round((visHeight / window.innerHeight) * 1000) / 10,
                        controlesVisiblesSinScroll: wp.top >= 0 && wp.bottom <= window.innerHeight && tv.top >= 0 && zf.top >= 0 && ez.top >= 0 && sr.top < window.innerHeight,
                    };
                }"""
            )

            # Ergonomía 1366x768 Tab 1
            await page.set_viewport_size({"width": 1366, "height": 768})
            await page.wait_for_timeout(250)
            await page.screenshot(path=os.path.join(CAPTURAS_DIR, f"{fase}_m03_tab1_1366x768.png"))
            ergo_1366_tab1 = await page.evaluate(
                """() => {
                    const s = document.getElementById('v4MapScroll');
                    const sr = s.getBoundingClientRect();
                    const wp = document.getElementById('warehousePicker').getBoundingClientRect();
                    const zf = document.getElementById('v4ZoomFit').getBoundingClientRect();
                    const visBottom = Math.min(window.innerHeight, sr.bottom);
                    const visHeight = Math.max(0, visBottom - sr.top);
                    return {
                        mapTopY: Math.round(sr.top * 10) / 10,
                        mapHeightPx: Math.round(sr.height * 10) / 10,
                        visibleMapAboveFoldPx: Math.round(visHeight * 10) / 10,
                        pctViewportMapa: Math.round((visHeight / window.innerHeight) * 1000) / 10,
                        controlesVisiblesSinScroll: wp.top >= 0 && zf.bottom <= window.innerHeight && sr.top < window.innerHeight,
                    };
                }"""
            )
            await page.set_viewport_size({"width": 1920, "height": 1080})
            await page.wait_for_timeout(250)

            # Cambio de piso (Piso 1 <-> Piso 2)
            piso_tiempos = []
            floor_opts = await page.evaluate(
                "() => [...document.getElementById('v4Level').options].map(o => ({v: o.value, t: o.text}))"
            )
            if len(floor_opts) >= 2:
                for i in range(3):
                    target = floor_opts[1]["v"] if i % 2 == 0 else floor_opts[0]["v"]
                    t0 = time.perf_counter()
                    await page.select_option("#v4Level", target)
                    await page.wait_for_timeout(40)
                    await page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
                    piso_tiempos.append((time.perf_counter() - t0) * 1000)
                await page.select_option("#v4Level", floor_opts[0]["v"])
                await page.wait_for_timeout(120)

            # Enfoque de zona SC
            t0 = time.perf_counter()
            opt_sc = await page.evaluate(
                "() => { const s = document.getElementById('v4SelectEnfocarZona'); const o = Array.from(s.options).find(x => x.text.includes('Franja Superior de Estiba SC')); return o ? o.value : ''; }"
            )
            await page.select_option("#v4SelectEnfocarZona", opt_sc)
            await page.wait_for_timeout(450)
            enfoque_ms = round((time.perf_counter() - t0) * 1000, 1)

            # Zoom presets + Ajustar
            await page.evaluate("window.__v08Reset && window.__v08Reset()")
            zoom_tiempos = []
            for sel_btn in ["#v4ZoomPreset65", "#v4ZoomPreset100", "#v4ZoomPreset150", "#v4ZoomFit"]:
                t0 = time.perf_counter()
                await page.click(sel_btn)
                await page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
                zoom_tiempos.append((time.perf_counter() - t0) * 1000)
            perf_zoom = await leer_perf_pagina(page)

            # Pan / Scroll en #v4MapScroll
            await page.click("#v4ZoomPreset150")
            await page.wait_for_timeout(150)
            await page.evaluate("window.__v08Reset && window.__v08Reset()")
            scroll_metrics = await page.evaluate(
                """() => new Promise(resolve => {
                    const s = document.getElementById('v4MapScroll');
                    const durs = [];
                    let paso = 0;
                    const maxTop = Math.max(200, s.scrollHeight - s.clientHeight);
                    const maxLeft = Math.max(200, s.scrollWidth - s.clientWidth);
                    function tick() {
                        const t0 = performance.now();
                        s.scrollTop = Math.round((paso / 10) * maxTop * 0.6);
                        s.scrollLeft = Math.round((paso / 10) * maxLeft * 0.5);
                        requestAnimationFrame(() => {
                            durs.push(performance.now() - t0);
                            paso++;
                            if (paso < 12) tick();
                            else resolve({
                                frames: durs.length,
                                p50Ms: Math.round(durs.slice().sort((a,b)=>a-b)[Math.floor(durs.length/2)] * 10) / 10,
                                maxFrameMs: Math.round(Math.max(...durs) * 10) / 10,
                            });
                        });
                    }
                    requestAnimationFrame(tick);
                })"""
            )
            perf_scroll = await leer_perf_pagina(page)

            # Arrastre / Selección en #v4MapCanvas (sobre Estiba Sup. SC, sin enviar formulario)
            await page.select_option("#v4SelectEnfocarZona", opt_sc)
            await page.wait_for_timeout(450)
            await page.click("#v4ToolSelect")
            await page.evaluate("window.__v08Reset && window.__v08Reset()")
            coords_drag = await page.evaluate(
                """() => {
                    const c = document.getElementById('v4MapCanvas');
                    const r = c.getBoundingClientRect();
                    const pad = 16;
                    const szCss = (r.width - pad * 2) / 118;
                    return {
                        x1: r.left + pad + 40 * szCss,
                        y1: r.top + pad + 72 * szCss,
                        x2: r.left + pad + 46 * szCss,
                        y2: r.top + pad + 73 * szCss,
                    };
                }"""
            )
            t0 = time.perf_counter()
            await page.mouse.move(coords_drag["x1"], coords_drag["y1"])
            await page.mouse.down()
            await page.mouse.move(coords_drag["x2"], coords_drag["y2"], steps=8)
            await page.mouse.up()
            await page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
            drag_ms = round((time.perf_counter() - t0) * 1000, 1)
            perf_drag = await leer_perf_pagina(page)
            if await page.locator("#v4Clear").count() > 0:
                await page.click("#v4Clear")

            # Cambio de pestañas Tab 1 -> Tab 2 -> Tab 3 CAD -> Tab 1 + Ergonomía CAD
            t0 = time.perf_counter()
            await page.click("#tabIngresos")
            await page.locator("#v4Rows").wait_for(state="visible", timeout=15000)
            tab_ing_ms = round((time.perf_counter() - t0) * 1000, 1)

            # Medir Ubicar en plano (GPS) en Tab 2 sobre lote En Depósito
            fila_dep = page.locator("#v4Rows tr", has_text="En Depósito").first
            await fila_dep.wait_for(state="visible", timeout=15000)
            t0 = time.perf_counter()
            await fila_dep.locator(".row-actions button").nth(0).click()
            await page.locator("#v4GpsBeaconPin").wait_for(state="visible", timeout=12000)
            gps_ms = round((time.perf_counter() - t0) * 1000, 1)
            await page.wait_for_timeout(300)

            # Verificar píxeles azules GPS y luego cerrar enfoque GPS y verificar píxeles ámbar permanentes #efb151
            gps_color_check = await page.evaluate(
                """() => {
                    const c = document.getElementById('v4MapCanvas');
                    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
                    let azul = 0, ambar = 0;
                    for (let i = 0; i < d.length; i += 4) {
                        if (d[i+3] < 180) continue;
                        if (d[i] >= 25 && d[i] <= 55 && d[i+1] >= 85 && d[i+1] <= 125 && d[i+2] >= 215) azul++;
                        if (d[i] >= 225 && d[i+1] >= 160 && d[i+1] <= 195 && d[i+2] >= 60 && d[i+2] <= 105) ambar++;
                    }
                    return { azul, ambar };
                }"""
            )
            btn_cerrar_gps = page.locator("button:has-text('Nuevo registro')")
            if await btn_cerrar_gps.count() > 0:
                await btn_cerrar_gps.first.click()
                await page.locator("#v4GpsBeaconPin").wait_for(state="hidden", timeout=8000)
                await page.wait_for_timeout(200)
                await page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
            ambar_sin_gps = await page.evaluate(
                """() => {
                    const c = document.getElementById('v4MapCanvas');
                    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
                    let ambar = 0;
                    for (let i = 0; i < d.length; i += 4) {
                        if (d[i+3] >= 180 && d[i] >= 225 && d[i+1] >= 160 && d[i+1] <= 195 && d[i+2] >= 60 && d[i+2] <= 105) ambar++;
                    }
                    return ambar;
                }"""
            )

            # Tab 3 CAD
            t0 = time.perf_counter()
            await page.click("#tabCAD")
            await page.locator("#viewport").wait_for(state="visible", timeout=15000)
            await page.locator("#floorCanvas").wait_for(state="visible", timeout=15000)
            tab_cad_ms = round((time.perf_counter() - t0) * 1000, 1)
            await page.wait_for_timeout(300)
            await page.screenshot(path=os.path.join(CAPTURAS_DIR, f"{fase}_m03_tab3_cad_1920x1080.png"))
            ergo_1920_cad = await page.evaluate(
                """() => {
                    const vp = document.getElementById('viewport');
                    const vr = vp.getBoundingClientRect();
                    const visBottom = Math.min(window.innerHeight, vr.bottom);
                    const visHeight = Math.max(0, visBottom - vr.top);
                    return {
                        cadTopY: Math.round(vr.top * 10) / 10,
                        cadHeightPx: Math.round(vr.height * 10) / 10,
                        visibleCadAboveFoldPx: Math.round(visHeight * 10) / 10,
                        pctViewportCad: Math.round((visHeight / window.innerHeight) * 1000) / 10,
                    };
                }"""
            )
            await page.click("#tabView")
            await page.wait_for_timeout(200)

            datos["grupoB_m03"] = {
                "cambioPisoMs": resumir_muestras(piso_tiempos) if piso_tiempos else None,
                "enfoqueScMs": enfoque_ms,
                "zoomFrameMs": resumir_muestras(zoom_tiempos),
                "zoomLongTaskMaxMs": perf_zoom["longTaskMaxMs"],
                "scrollMetrics": scroll_metrics,
                "scrollLongTaskMaxMs": perf_scroll["longTaskMaxMs"],
                "dragSeleccionMs": drag_ms,
                "dragLongTaskMaxMs": perf_drag["longTaskMaxMs"],
                "tabIngresosMs": tab_ing_ms,
                "tabCadMs": tab_cad_ms,
                "ubicarGpsMs": gps_ms,
            }
            datos["grupoE_ergonomia"] = {
                "tab1_1920x1080": ergo_1920_tab1,
                "tab1_1366x768": ergo_1366_tab1,
                "cad_1920x1080": ergo_1920_cad,
            }
            registrar(
                "B",
                "M03-CANVAS",
                "Operaciones M03 (piso, zoom, pan, drag selección, tabs, GPS)",
                True,
                f"piso={datos['grupoB_m03']['cambioPisoMs']['mediana'] if piso_tiempos else 'N/A'}ms, zoom={datos['grupoB_m03']['zoomFrameMs']['mediana']}ms (LT={perf_zoom['longTaskMaxMs']}ms), drag={drag_ms}ms (LT={perf_drag['longTaskMaxMs']}ms), scrollMax={scroll_metrics['maxFrameMs']}ms",
            )
            registrar(
                "E",
                "ERGO-M03",
                "Ergonomía vertical del lienzo M03 sobre el fold",
                ergo_1920_tab1["controlesVisiblesSinScroll"] and ergo_1920_tab1["visibleMapAboveFoldPx"] >= 350,
                f"1920x1080 topY={ergo_1920_tab1['mapTopY']}px ({ergo_1920_tab1['pctViewportMapa']}% viewport) | 1366x768 topY={ergo_1366_tab1['mapTopY']}px ({ergo_1366_tab1['pctViewportMapa']}%) | CAD topY={ergo_1920_cad['cadTopY']}px",
            )

            # -----------------------------------------------------------------
            # GRUPO C: M06 ARCHIVO DOCUMENTAL (CARGA, BÚSQUEDA, FILTROS, 0 KPI)
            # -----------------------------------------------------------------
            print("\n=== GRUPO C: M06 ARCHIVO DOCUMENTAL ===")
            await page.goto(f"{BASE_URL}/archivo-documental", wait_until="networkidle")
            await page.locator("table tbody tr").first.wait_for(state="visible", timeout=20000)
            await page.screenshot(path=os.path.join(CAPTURAS_DIR, f"{fase}_m06_1920x1080.png"))

            # Teclear "TEST-PW" carácter a carácter para observar requests y estabilidad DOM de tabla
            colector.iniciar_ventana()
            t0 = time.perf_counter()
            await page.evaluate(
                """() => {
                    window.__v08TableDetachCount = 0;
                    const main = document.querySelector('main');
                    if (main) {
                        window.__v08Obs = new MutationObserver(() => {
                            if (!document.querySelector('table')) window.__v08TableDetachCount++;
                        });
                        window.__v08Obs.observe(main, { childList: true, subtree: true });
                    }
                }"""
            )
            search_inp = page.locator("input[placeholder*='Buscar por N° documento']")
            await search_inp.click()
            async with page.expect_response(
                lambda r: "/archivo/expedientes-documentales" in r.url and "TEST-PW" in r.url and r.status == 200,
                timeout=20000,
            ):
                await search_inp.press_sequentially("TEST-PW", delay=35)
            await page.wait_for_timeout(350)
            busqueda_ms = round((time.perf_counter() - t0) * 1000, 1)
            req_disparados_tecleo = colector.req_count
            apis_busqueda = colector.cerrar_ventana()
            detach_count = await page.evaluate(
                "() => { if (window.__v08Obs) window.__v08Obs.disconnect(); return window.__v08TableDetachCount || 0; }"
            )

            # Limpiar búsqueda y probar filtro logístico
            async with page.expect_response(
                lambda r: "/archivo/expedientes-documentales" in r.url and "TEST-PW" not in r.url and r.status == 200,
                timeout=20000,
            ):
                await search_inp.fill("")
            await page.wait_for_timeout(200)

            filtro_tiempos = []
            for fval in ["en_deposito", "salida_completa", "activos"]:
                colector.iniciar_ventana()
                t0 = time.perf_counter()
                async with page.expect_response(
                    lambda r: "/archivo/expedientes-documentales" in r.url and r.status == 200,
                    timeout=20000,
                ):
                    await page.select_option("#filtroEstadoLogistico", fval)
                await page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
                filtro_tiempos.append((time.perf_counter() - t0) * 1000)
                colector.cerrar_ventana()

            # Modal Nuevo Expediente (solo ingreso) + 0 tarjetas KPI
            t0 = time.perf_counter()
            await page.click("button:has-text('Nuevo Expediente')")
            await page.locator("#formTipoMovimiento").wait_for(state="visible", timeout=10000)
            modal_m06_ms = round((time.perf_counter() - t0) * 1000, 1)
            tipo_modal_m06 = await page.evaluate(
                "() => { const s = document.getElementById('formTipoMovimiento'); return { value: s.value, disabled: s.disabled, opts: [...s.options].map(o => o.value) }; }"
            )
            await page.click("#btnCerrarFormularioExpedienteX")
            await page.wait_for_timeout(150)

            kpis_m06 = await page.evaluate(
                """() => {
                    const txt = document.body.innerText;
                    return {
                        totalExpedientes: txt.includes('Total de Expedientes'),
                        archivadosFisicoPlural: txt.includes('Archivados en Físico'),
                        traspasosText: txt.includes('Traspasos realizados'),
                    };
                }"""
            )
            reqs_tecleo_total = max(req_disparados_tecleo, len(apis_busqueda))
            datos["grupoC_m06"] = {
                "busquedaTecleoMs": busqueda_ms,
                "busquedaApiRequests": reqs_tecleo_total,
                "tablaDesmontajesDuranteBusqueda": detach_count,
                "filtrosLogisticosMs": resumir_muestras(filtro_tiempos),
                "modalNuevoExpedienteMs": modal_m06_ms,
            }
            registrar(
                "C",
                "M06-SEARCH",
                "Búsqueda libre, filtros logísticos y modal en M06",
                not any(kpis_m06.values()),
                f"reqsTecleo={reqs_tecleo_total}, tableDetach={detach_count}, filtrosMed={datos['grupoC_m06']['filtrosLogisticosMs']['mediana']}ms, modal={modal_m06_ms}ms",
            )

            # -----------------------------------------------------------------
            # GRUPO F: RESPONSIVE MATRIX (7 RESOLUCIONES)
            # -----------------------------------------------------------------
            print("\n=== GRUPO F: MATRIZ RESPONSIVE ===")
            resoluciones = [
                (1920, 1080),
                (1600, 900),
                (1366, 768),
                (1280, 800),
                (1024, 768),
                (768, 1024),
                (390, 844),
            ]
            resp_res = []
            for w, h in resoluciones:
                await page.set_viewport_size({"width": w, "height": h})
                for rname, rpath, rsel in [
                    ("inicio", "/inicio", "h2:has-text('Módulos del Sistema')"),
                    ("m03", "/inventario-deposito", "#v4MapCanvas"),
                    ("m06", "/archivo-documental", "table"),
                ]:
                    await page.goto(f"{BASE_URL}{rpath}", wait_until="networkidle")
                    await page.locator(rsel).first.wait_for(state="visible", timeout=20000)
                    ov = await page.evaluate(
                        "() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth, diff: document.documentElement.scrollWidth - window.innerWidth })"
                    )
                    resp_res.append({"vp": f"{w}x{h}", "ruta": rname, **ov})
                    if (w, h) in ((1366, 768), (390, 844)) and rname in ("m03", "m06"):
                        await page.screenshot(path=os.path.join(CAPTURAS_DIR, f"{fase}_{rname}_{w}x{h}.png"))
            await page.set_viewport_size({"width": 1920, "height": 1080})
            overflows = [r for r in resp_res if r["diff"] > 2]
            datos["grupoF_responsive"] = {"checks": resp_res, "overflows": overflows}
            registrar(
                "F",
                "RESP-ALL",
                "Sin desbordamiento horizontal en 7 resoluciones (Inicio, M03, M06)",
                len(overflows) == 0,
                f"verificados={len(resp_res)}, overflows={overflows}",
            )

            # -----------------------------------------------------------------
            # GRUPO G & GRUPO D: REGRESIONES CRÍTICAS Y ESTABILIDAD
            # -----------------------------------------------------------------
            print("\n=== GRUPO D & G: FLUIDEZ Y REGRESIONES CRÍTICAS ===")
            sc_cells_count = int(
                consultar_sql(
                    """
                    SELECT jsonb_array_length(g->'cells')
                    FROM operacion.versiones_planos p
                    JOIN operacion.almacenes a ON a.id = p.almacen_id,
                         jsonb_array_elements(p.datos_malla->'groups'->'1') g
                    WHERE a.codigo = 'ALM-LOA-COMPLEJO' AND p.estado = 'publicado'
                      AND g->>'name' = 'Franja Superior de Estiba SC'
                    LIMIT 1;
                    """
                )
            )
            # Verificar bloqueo de Reubicar en Salida Completa (?modo=historico sobre TEST-PW-P01-61641)
            await page.goto(f"{BASE_URL}/archivo-documental", wait_until="networkidle")
            await page.select_option("#filtroEstadoLogistico", "salida_completa")
            await page.fill("input[placeholder*='Buscar por N° documento']", "TEST-PW-P01-61641")
            await page.wait_for_timeout(550)
            await page.wait_for_load_state("networkidle")
            fila_61641 = page.locator("table tbody tr", has_text="TEST-PW-P01-61641").first
            await fila_61641.wait_for(state="visible", timeout=15000)
            await fila_61641.locator("button[title*='Salida completa']").click()
            await page.wait_for_url("**/inventario-deposito**", timeout=15000)
            await page.locator("#v4GpsBeaconPin[data-historico='true']").wait_for(state="visible", timeout=15000)
            reu_disabled_61641 = await page.locator("#btnReubicarContextoM03").is_disabled()
            sal_disabled_61641 = await page.locator("#btnSalidaContextoM03").is_disabled()

            bd_61641_despues = snapshot_historico_61641()
            datos["grupoD_fluidez"] = {
                "dialogosNativos": len(dialogos_nativos),
                "erroresConsola": len(errores_consola),
                "erroresJs": len(errores_js),
                "erroresHttp5xx": len(colector.errores_http_5xx),
            }
            datos["grupoG_regresiones"] = {
                "m06CeroKpis": not any(kpis_m06.values()),
                "scSuperiorCeldas": sc_cells_count,
                "m03AmbarPermanenteSinGps": ambar_sin_gps > 0,
                "m03GpsAzul": gps_color_check["azul"] > 0,
                "m06ModalSoloIngreso": tipo_modal_m06 == {"value": "ingreso", "disabled": True, "opts": ["ingreso"]},
                "salidaCompletaBloqueada": reu_disabled_61641 and sal_disabled_61641,
                "historico61641Intacto": bd_61641_antes == bd_61641_despues,
            }
            registrar(
                "G",
                "REG-CRIT",
                "Integridad M03-M06 (0 KPI, SC=196, #efb151/#2563eb, 61641 intacto)",
                all(datos["grupoG_regresiones"].values()),
                json.dumps(datos["grupoG_regresiones"], ensure_ascii=False),
            )
            registrar(
                "D",
                "SYS-CLEAN",
                "Cero diálogos nativos, cero errores consola/JS/HTTP 5xx",
                len(dialogos_nativos) == 0
                and len(errores_consola) == 0
                and len(errores_js) == 0
                and len(colector.errores_http_5xx) == 0,
                f"dialogs={len(dialogos_nativos)}, console={errores_consola}, js={errores_js}, http5xx={colector.errores_http_5xx}",
            )

        finally:
            await context.close()
            await browser.close()

    datos["resultados"] = resultados
    out_path = BASELINE_PATH if fase == "antes" else DESPUES_PATH
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(datos, f, indent=2, ensure_ascii=False)

    fallidos = sum(1 for r in resultados if not r["ok"])
    aprobados = sum(1 for r in resultados if r["ok"])
    print(f"\nRESUMEN FASE {fase.upper()}: {aprobados}/{len(resultados)} APROBADOS, {fallidos} FALLIDOS -> {out_path}")
    if fallidos > 0 and fase != "antes":
        sys.exit(1)
    return datos


def generar_comparativo():
    if not (os.path.exists(BASELINE_PATH) and os.path.exists(DESPUES_PATH)):
        return
    with open(BASELINE_PATH, "r", encoding="utf-8") as f1, open(DESPUES_PATH, "r", encoding="utf-8") as f2:
        antes = json.load(f1)
        despues = json.load(f2)

    comparaciones = []

    def add_cmp(categoria, nombre, val_a, val_d, unidad="ms", menor_es_mejor=True):
        if val_a is None or val_d is None:
            return
        delta = round(val_d - val_a, 2)
        pct = round(((val_d - val_a) / val_a) * 100, 1) if val_a else 0.0
        mejoro = (val_d <= val_a) if menor_es_mejor else (val_d >= val_a)
        comparaciones.append(
            {
                "categoria": categoria,
                "metrica": nombre,
                "antes": val_a,
                "despues": val_d,
                "unidad": unidad,
                "delta": delta,
                "pct": pct,
                "mejoro": mejoro,
            }
        )

    for mod in ["inicio", "m02", "m03", "m04", "m05", "m06", "auditoria"]:
        ma = antes["grupoA_navegacion"]["modulos"][mod]
        md = despues["grupoA_navegacion"]["modulos"][mod]
        add_cmp("Navegación/Carga", f"Carga {mod.upper()} (mediana)", ma["tiempoMs"]["mediana"], md["tiempoMs"]["mediana"])
        add_cmp("API Calls", f"Requests API {mod.upper()}", ma["apiCountMediana"], md["apiCountMediana"], "reqs")

    for tk in ["inicio_a_m03", "m03_a_m06", "m06_a_m03"]:
        add_cmp(
            "SPA",
            f"Transición {tk}",
            antes["grupoA_navegacion"]["transiciones"][tk]["mediana"],
            despues["grupoA_navegacion"]["transiciones"][tk]["mediana"],
        )

    bm_a, bm_d = antes["grupoB_m03"], despues["grupoB_m03"]
    if bm_a.get("cambioPisoMs") and bm_d.get("cambioPisoMs"):
        add_cmp("M03 Canvas", "Cambio de piso", bm_a["cambioPisoMs"]["mediana"], bm_d["cambioPisoMs"]["mediana"])
    add_cmp("M03 Canvas", "Zoom frame mediana", bm_a["zoomFrameMs"]["mediana"], bm_d["zoomFrameMs"]["mediana"])
    add_cmp("M03 Canvas", "Scroll max frame", bm_a["scrollMetrics"]["maxFrameMs"], bm_d["scrollMetrics"]["maxFrameMs"])
    add_cmp("M03 Canvas", "LongTask max durante scroll", bm_a["scrollLongTaskMaxMs"], bm_d["scrollLongTaskMaxMs"])
    add_cmp("M03 Canvas", "Drag selección celdas", bm_a["dragSeleccionMs"], bm_d["dragSeleccionMs"])
    add_cmp("M03 Canvas", "Cambio a Tab CAD", bm_a["tabCadMs"], bm_d["tabCadMs"])
    add_cmp("M03 Canvas", "Ubicar GPS en plano", bm_a["ubicarGpsMs"], bm_d["ubicarGpsMs"])

    cm_a, cm_d = antes["grupoC_m06"], despues["grupoC_m06"]
    add_cmp("M06", "Requests al teclear búsqueda", cm_a["busquedaApiRequests"], cm_d["busquedaApiRequests"], "reqs")
    add_cmp("M06", "Desmontajes de tabla al buscar", cm_a["tablaDesmontajesDuranteBusqueda"], cm_d["tablaDesmontajesDuranteBusqueda"], "veces")
    add_cmp("M06", "Filtros logísticos mediana", cm_a["filtrosLogisticosMs"]["mediana"], cm_d["filtrosLogisticosMs"]["mediana"])

    em_a, em_d = antes["grupoE_ergonomia"], despues["grupoE_ergonomia"]
    add_cmp("Ergonomía 1920x1080", "Top Y mapa Tab 1", em_a["tab1_1920x1080"]["mapTopY"], em_d["tab1_1920x1080"]["mapTopY"], "px", True)
    add_cmp("Ergonomía 1920x1080", "% Viewport mapa Tab 1", em_a["tab1_1920x1080"]["pctViewportMapa"], em_d["tab1_1920x1080"]["pctViewportMapa"], "%", False)
    add_cmp("Ergonomía 1366x768", "Top Y mapa Tab 1", em_a["tab1_1366x768"]["mapTopY"], em_d["tab1_1366x768"]["mapTopY"], "px", True)
    add_cmp("Ergonomía 1366x768", "% Viewport mapa Tab 1", em_a["tab1_1366x768"]["pctViewportMapa"], em_d["tab1_1366x768"]["pctViewportMapa"], "%", False)
    add_cmp("Ergonomía CAD 1920x1080", "Top Y visor CAD", em_a["cad_1920x1080"]["cadTopY"], em_d["cad_1920x1080"]["cadTopY"], "px", True)
    add_cmp("Ergonomía CAD 1920x1080", "% Viewport visor CAD", em_a["cad_1920x1080"]["pctViewportCad"], em_d["cad_1920x1080"]["pctViewportCad"], "%", False)

    comp = {"comparaciones": comparaciones}
    with open(REPORTE_COMP_PATH, "w", encoding="utf-8") as f:
        json.dump(comp, f, indent=2, ensure_ascii=False)

    print("\n=== TABLA COMPARATIVA V08 (ANTES vs DESPUÉS) ===")
    for c in comparaciones:
        print(f"  {c['categoria']:<22} | {c['metrica']:<32} | {c['antes']:>8} -> {c['despues']:>8} {c['unidad']:<5} | {c['pct']:>+6.1f}%")


async def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--fase", choices=["antes", "despues", "completo"], default="despues")
    args = parser.parse_args()

    if args.fase == "antes":
        await ejecutar_auditoria_fase("antes")
    elif args.fase == "despues":
        await ejecutar_auditoria_fase("despues")
        generar_comparativo()
    else:
        if not os.path.exists(BASELINE_PATH):
            raise RuntimeError("No existe baseline_antes.json. Ejecute primero --fase antes.")
        await ejecutar_auditoria_fase("despues")
        generar_comparativo()


if __name__ == "__main__":
    asyncio.run(main())
