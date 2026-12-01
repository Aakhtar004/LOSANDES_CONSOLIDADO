# -*- coding: utf-8 -*-
"""
Verificación de Carga Inicial con Caché Fría y Estabilidad de Memoria Prolongada — HAL-078.2
Ejecuta contra la compilación de producción de Next.js (`next start` en :3000 -> API :4000 `gestion_operativa_hal078_pruebas`):
  1) 3 pasadas en contextos limpios con caché HTTP completamente deshabilitada (`Network.clearBrowserCache` + `setCacheDisabled(true)`)
     más 1 pasada de comparación con caché tibia en `/iniciar-sesion` -> `/inventario-deposito` (`ALM-LOA-COMPLEJO`).
  2) 60 ciclos prolongados continuos de Zoom (Vista General <-> >=200 % LOD3) + Pan + Cambio de Piso (`Piso 1 <-> Piso 2`)
     con recolección explícita `HeapProfiler.collectGarbage` y muestreo CDP en ciclos 0, 10, 20, 30, 40, 50 y 60.
"""

import json
import math
import os
import sys
import time
from datetime import datetime, timezone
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


BASE_URL = os.environ.get("SGO_BASE_URL", "http://localhost:3000").rstrip("/")
ADMIN_EMAIL = os.environ.get("SGO_ADMIN_EMAIL", "administrador@losandes.pe")
EVIDENCE_DIR = os.path.abspath(os.path.dirname(__file__))


def percentil(valores: list[float], p: float) -> float:
    if not valores:
        return 0.0
    s = sorted(valores)
    idx = (p / 100.0) * (len(s) - 1)
    lo = int(math.floor(idx))
    hi = int(math.ceil(idx))
    if hi >= len(s):
        return float(s[lo])
    w = idx - lo
    return float(s[lo] * (1.0 - w) + s[hi] * w)


def cdp_mem_snapshot(cdp) -> dict:
    cdp.send("HeapProfiler.collectGarbage")
    raw = cdp.send("Performance.getMetrics").get("metrics", [])
    m = {x["name"]: float(x["value"]) for x in raw}
    return {
        "jsHeapUsedMB": round(m.get("JSHeapUsedSize", 0.0) / 1048576.0, 2),
        "jsHeapTotalMB": round(m.get("JSHeapTotalSize", 0.0) / 1048576.0, 2),
        "domNodes": int(m.get("Nodes", 0)),
        "documents": int(m.get("Documents", 0)),
        "jsEventListeners": int(m.get("JSEventListeners", 0)),
    }


def login_y_navegar_m03(page, cdp, cache_disabled: bool) -> dict:
    cdp.send("Network.enable")
    if cache_disabled:
        cdp.send("Network.clearBrowserCache")
    cdp.send("Network.setCacheDisabled", {"cacheDisabled": cache_disabled})

    errores = []
    page.on("pageerror", lambda e: errores.append(f"PAGEERROR: {e}"))
    page.on("response", lambda r: errores.append(f"HTTP {r.status}: {r.url}") if r.status >= 500 else None)

    t_login0 = time.perf_counter()
    page.goto(f"{BASE_URL}/iniciar-sesion", wait_until="load", timeout=45000)
    page.locator("input[type='email']").wait_for(state="visible", timeout=25000)
    login_load_ms = round((time.perf_counter() - t_login0) * 1000.0, 2)

    page.locator("input[type='email']").fill(ADMIN_EMAIL)
    page.locator("input[type='password']").fill(obtener_admin_password())
    page.locator("button[type='submit']").click()
    page.wait_for_url("**/inicio", timeout=30000, wait_until="commit")
    page.wait_for_selector("h2:has-text('Módulos del Sistema')", timeout=25000)

    t_m03_0 = time.perf_counter()
    page.goto(f"{BASE_URL}/inventario-deposito", wait_until="load", timeout=45000)
    page.wait_for_selector("#warehousePicker", timeout=30000)
    page.wait_for_function(
        "() => [...(document.querySelector('#warehousePicker')?.options || [])].some(o => o.text.includes('ALM-LOA-COMPLEJO'))",
        timeout=25000,
    )
    alm_id = page.evaluate("""() => {
        const sel = document.getElementById('warehousePicker');
        const opt = Array.from(sel.options).find(o => o.text.includes('ALM-LOA-COMPLEJO'));
        return opt ? opt.value : '';
    }""")
    if page.evaluate("document.getElementById('warehousePicker')?.value") != alm_id:
        page.select_option("#warehousePicker", alm_id)
    page.wait_for_selector("#v4MapCanvas", timeout=30000)
    page.wait_for_function(
        "() => [...(document.querySelector('#v4SelectEnfocarZona')?.options || [])].some(o => o.text.includes('Franja Superior de Estiba SC'))",
        timeout=25000,
    )
    # Esperar a primer fotograma compuesto en #v4MapCanvas tras cargar zonas y ocupaciones
    page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
    m03_ready_ms = round((time.perf_counter() - t_m03_0) * 1000.0, 2)

    nav_stats = page.evaluate("""() => {
        const nav = performance.getEntriesByType('navigation')[0];
        const res = performance.getEntriesByType('resource');
        let bytesTrans = nav ? (nav.transferSize || 0) : 0;
        let bytesDecoded = nav ? (nav.decodedBodySize || 0) : 0;
        let cachedRes = 0;
        for (const r of res) {
            bytesTrans += (r.transferSize || 0);
            bytesDecoded += (r.decodedBodySize || 0);
            if (r.transferSize === 0 && r.decodedBodySize > 0) cachedRes++;
        }
        const cvs = document.getElementById('v4MapCanvas');
        const ocup = document.getElementById('v9MetricOcupada')?.innerText?.trim() || '';
        return {
            ttfbMs: nav ? Math.round((nav.responseStart - nav.requestStart) * 10) / 10 : null,
            domContentLoadedMs: nav ? Math.round((nav.domContentLoadedEventEnd - nav.startTime) * 10) / 10 : null,
            loadEventMs: nav ? Math.round((nav.loadEventEnd - nav.startTime) * 10) / 10 : null,
            transferKB: Math.round((bytesTrans / 1024) * 10) / 10,
            decodedKB: Math.round((bytesDecoded / 1024) * 10) / 10,
            resourceCount: res.length,
            recursosDesdeCacheBrowser: cachedRes,
            canvasWidth: cvs ? cvs.width : 0,
            canvasHeight: cvs ? cvs.height : 0,
            ocupadoDetectado: ocup,
        };
    }""")
    mem = cdp_mem_snapshot(cdp)
    return {
        "cacheDisabled": cache_disabled,
        "loginLoadMs": login_load_ms,
        "m03ReadyMs": m03_ready_ms,
        "errores": errores,
        "navStats": nav_stats,
        "memoriaPostGc": mem,
    }


def main():
    admin_pw = obtener_admin_password()
    t_ini = time.perf_counter()

    cold_runs = []
    warm_run = None
    memory_series = []
    perf_summary = {}

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)

        # 1. CARGA INICIAL CON CACHÉ FRÍA (n = 3 contextos aislados)
        print("=== [1/2] CARGA INICIAL CON CACHÉ FRÍA (next start :3000, n=3) ===")
        for idx in range(3):
            ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1.0)
            page = ctx.new_page()
            cdp = ctx.new_cdp_session(page)
            cdp.send("Performance.enable")
            cdp.send("HeapProfiler.enable")
            res = login_y_navegar_m03(page, cdp, cache_disabled=True)
            assert not res["errores"], f"Errores en corrida fría {idx+1}: {res['errores']}"
            cold_runs.append(res)
            print(
                f"  [Fría #{idx+1}] login={res['loginLoadMs']}ms m03Ready={res['m03ReadyMs']}ms "
                f"TTFB={res['navStats']['ttfbMs']}ms load={res['navStats']['loadEventMs']}ms "
                f"trans={res['navStats']['transferKB']}KB heap={res['memoriaPostGc']['jsHeapUsedMB']}MB "
                f"ocup={res['navStats']['ocupadoDetectado']}"
            )
            cdp.detach()
            ctx.close()

        # 2. PASADA TIBIA + 60 CICLOS PROLONGADOS ZOOM + PAN + CAMBIO DE PISO
        print("\n=== [2/2] ESTABILIDAD DE MEMORIA EN 60 CICLOS (ZOOM + PAN + PISOS, next start :3000) ===")
        ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1.0)
        page = ctx.new_page()
        cdp = ctx.new_cdp_session(page)
        cdp.send("Performance.enable")
        cdp.send("HeapProfiler.enable")

        warm_first = login_y_navegar_m03(page, cdp, cache_disabled=False)
        # Segunda carga real con caché tibia del navegador (mismo contexto)
        t_warm0 = time.perf_counter()
        page.reload(wait_until="load", timeout=45000)
        page.wait_for_selector("#warehousePicker", timeout=25000)
        page.wait_for_function(
            "() => [...(document.querySelector('#warehousePicker')?.options || [])].some(o => o.text.includes('ALM-LOA-COMPLEJO'))",
            timeout=20000,
        )
        alm_id = page.evaluate("""() => {
            const sel = document.getElementById('warehousePicker');
            return Array.from(sel.options).find(o => o.text.includes('ALM-LOA-COMPLEJO'))?.value || '';
        }""")
        if page.evaluate("document.getElementById('warehousePicker')?.value") != alm_id:
            page.select_option("#warehousePicker", alm_id)
        page.wait_for_selector("#v4MapCanvas", timeout=20000)
        page.wait_for_function(
            "() => [...(document.querySelector('#v4SelectEnfocarZona')?.options || [])].some(o => o.text.includes('Franja Superior de Estiba SC'))",
            timeout=20000,
        )
        page.evaluate("() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))")
        warm_reload_ms = round((time.perf_counter() - t_warm0) * 1000.0, 2)
        warm_nav = page.evaluate("""() => {
            const nav = performance.getEntriesByType('navigation')[0];
            const res = performance.getEntriesByType('resource');
            let trans = nav ? (nav.transferSize || 0) : 0;
            let cached = 0;
            for (const r of res) {
                trans += (r.transferSize || 0);
                if (r.transferSize === 0 && r.decodedBodySize > 0) cached++;
            }
            return {
                loadEventMs: nav ? Math.round((nav.loadEventEnd - nav.startTime) * 10) / 10 : null,
                transferKB: Math.round((trans / 1024) * 10) / 10,
                resourceCount: res.length,
                recursosDesdeCacheBrowser: cached,
            };
        }""")
        warm_run = {"m03ReloadMs": warm_reload_ms, "navStats": warm_nav, "errores": warm_first["errores"]}
        print(f"  [Tibia reload] m03Reload={warm_reload_ms}ms trans={warm_nav['transferKB']}KB cachedRes={warm_nav['recursosDesdeCacheBrowser']}/{warm_nav['resourceCount']}")

        errores_ciclos = []
        page.on("pageerror", lambda e: errores_ciclos.append(f"PAGEERROR: {e}"))
        page.on("response", lambda r: errores_ciclos.append(f"HTTP {r.status}: {r.url}") if r.status >= 500 else None)

        # Abrir HUD y preparar pisos
        page.locator("#btnToggleV11Hud").click()
        page.wait_for_selector("[data-testid='hud-diagnostico-v11']", timeout=5000)
        pisos = page.evaluate("[...document.querySelectorAll('#v4Level option')].map(o => ({ value: o.value, text: o.text }))")
        p1_val, p2_val = pisos[0]["value"], pisos[1]["value"]

        box = page.locator("#v4MapScroll").bounding_box()
        cx = box["x"] + box["width"] * 0.5
        cy = box["y"] + box["height"] * 0.5

        # Sonda rAF continua durante todos los 60 ciclos
        page.evaluate("""() => {
            window.__h782MemProbe = { frames: [], last: 0 };
            const step = (ts) => {
                const st = window.__h782MemProbe;
                if (st.last > 0) {
                    const dt = ts - st.last;
                    if (dt > 0.5 && dt < 2000) st.frames.push(dt);
                }
                st.last = ts;
                if (!st.stop) requestAnimationFrame(step);
            };
            requestAnimationFrame(step);
        }""")

        def tomar_muestra(ciclo: int):
            mem = cdp_mem_snapshot(cdp)
            hud = page.evaluate("""() => ({
                cache: document.querySelector('[data-testid="hud-metric-cache"]')?.innerText?.trim() || '',
                rebuild: document.querySelector('[data-testid="hud-metric-rebuild"]')?.innerText?.trim() || '',
                lod: document.querySelector('[data-testid="hud-diagnostico-v11"]')?.innerText?.match(/Nivel LOD:\\s*([^\\n]+)/)?.[1]?.trim() || '',
            })""")
            sample = {"ciclo": ciclo, **mem, **hud}
            memory_series.append(sample)
            print(f"  [Ciclo {ciclo:02d}] JSHeap={mem['jsHeapUsedMB']}MB Nodes={mem['domNodes']} Cache='{hud['cache']}' Rebuild='{hud['rebuild']}'")

        tomar_muestra(0)

        for ciclo in range(1, 61):
            # Zoom in hacia LOD3 (10 cm)
            page.mouse.move(cx, cy)
            for _ in range(5):
                page.mouse.wheel(0, -110)
                page.wait_for_timeout(16)
            page.wait_for_timeout(110)  # permitir settle 1:1 a 95 ms

            # Pan real en Piso 1
            page.locator("#v4ToolPan").click()
            page.mouse.move(cx, cy)
            page.mouse.down()
            page.mouse.move(cx - 120, cy - 90, steps=4)
            page.mouse.move(cx, cy, steps=4)
            page.mouse.up()

            # Cambio a Piso 2 y vuelta a Zoom Out (Vista General) + retorno Piso 1
            page.select_option("#v4Level", p2_val)
            page.wait_for_timeout(80)
            for _ in range(5):
                page.mouse.wheel(0, 110)
                page.wait_for_timeout(16)
            page.locator("[data-testid='v4VistaGeneral']").click()
            page.wait_for_timeout(60)
            page.select_option("#v4Level", p1_val)
            page.wait_for_timeout(80)

            if ciclo % 10 == 0:
                tomar_muestra(ciclo)

        frames_raw = page.evaluate("""() => {
            window.__h782MemProbe.stop = true;
            return window.__h782MemProbe.frames;
        }""")
        frames = [float(x) for x in frames_raw if x > 0.2]
        fps_list = [min(120.0, 1000.0 / dt) for dt in frames]
        perf_summary = {
            "framesContados": len(frames),
            "fpsP50": round(percentil(fps_list, 50), 2),
            "fpsP5": round(percentil(fps_list, 5), 2),
            "frameTimeP95Ms": round(percentil(frames, 95), 2),
            "frameTimeP99Ms": round(percentil(frames, 99), 2),
        }

        # Verificar que tras 60 ciclos las ocupaciones Piso 1 siguen visibles y sin errores
        page.locator("[data-testid='v4VistaGeneral']").click()
        page.wait_for_timeout(300)
        ocup_final = page.locator("#v9MetricOcupada").inner_text().strip()
        page.screenshot(path=os.path.join(EVIDENCE_DIR, "manual_post_60_ciclos_prod.png"))

        cdp.detach()
        ctx.close()
        browser.close()

    assert not errores_ciclos, f"Errores durante los 60 ciclos: {errores_ciclos}"

    heap_c10 = next(x["jsHeapUsedMB"] for x in memory_series if x["ciclo"] == 10)
    heap_c60 = next(x["jsHeapUsedMB"] for x in memory_series if x["ciclo"] == 60)
    nodes_c10 = next(x["domNodes"] for x in memory_series if x["ciclo"] == 10)
    nodes_c60 = next(x["domNodes"] for x in memory_series if x["ciclo"] == 60)
    deriva_heap_10_60 = round(heap_c60 - heap_c10, 2)
    deriva_nodos_10_60 = nodes_c60 - nodes_c10
    assert abs(deriva_heap_10_60) <= 15.0, f"Deriva excesiva de JSHeap entre ciclo 10 y 60: {deriva_heap_10_60} MB"

    salida = {
        "hito": "HAL-078.2",
        "fechaIso": datetime.now(timezone.utc).isoformat(),
        "duracionSegundos": round(time.perf_counter() - t_ini, 2),
        "servidor": f"{BASE_URL} (next start producción)",
        "cargaInicialFria": {
            "n": len(cold_runs),
            "medianaM03ReadyMs": round(percentil([r["m03ReadyMs"] for r in cold_runs], 50), 2),
            "medianaTtfbMs": round(percentil([r["navStats"]["ttfbMs"] for r in cold_runs if r["navStats"]["ttfbMs"] is not None], 50), 2),
            "medianaLoadEventMs": round(percentil([r["navStats"]["loadEventMs"] for r in cold_runs if r["navStats"]["loadEventMs"] is not None], 50), 2),
            "medianaTransferKB": round(percentil([r["navStats"]["transferKB"] for r in cold_runs], 50), 2),
            "corridas": cold_runs,
        },
        "cargaTibiaReferencia": warm_run,
        "estabilidad60Ciclos": {
            "totalCiclos": 60,
            "errores": errores_ciclos,
            "ocupacionVisiblePost60Ciclos": ocup_final,
            "heapCiclo10MB": heap_c10,
            "heapCiclo60MB": heap_c60,
            "derivaHeapC10aC60MB": deriva_heap_10_60,
            "domNodesCiclo10": nodes_c10,
            "domNodesCiclo60": nodes_c60,
            "derivaDomNodesC10aC60": deriva_nodos_10_60,
            "rendimientoDurante60Ciclos": perf_summary,
            "serieMuestras": memory_series,
        },
    }

    out_path = os.path.join(EVIDENCE_DIR, "verificacion_carga_fria_y_memoria_prod.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(salida, f, indent=2, ensure_ascii=False)
    print(f"\n[OK] Evidencia carga fría + 60 ciclos guardada en: {out_path}")
    print(
        f"[RESUMEN] Carga fría mediana M03={salida['cargaInicialFria']['medianaM03ReadyMs']}ms "
        f"(vs tibia reload={warm_reload_ms}ms) | Deriva JSHeap C10->C60={deriva_heap_10_60:+.2f}MB | "
        f"Nodes C10={nodes_c10}->C60={nodes_c60} | FPS p50={perf_summary['fpsP50']} ft_p95={perf_summary['frameTimeP95Ms']}ms"
    )


if __name__ == "__main__":
    main()
