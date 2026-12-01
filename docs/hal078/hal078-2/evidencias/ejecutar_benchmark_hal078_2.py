# -*- coding: utf-8 -*-
"""
Arnés Independiente de Benchmark Antes/Después — HAL-078.2
Mide n >= 5 repeticiones reales en Chromium + CDP (sin reutilizar JSON previos):
  1) Banco 1M (:5174, canvas2d_v11): 25,000 / 100,000 / 300,000 / 1,000,000 posiciones
     - Reposo (panorámico #btn-fit)
     - Interacción continua (zoom, pan y cambio de piso)
  2) M03 Real (:3000, ALM-LOA-COMPLEJO #v4MapCanvas):
     - Reposo (HUD activo, sin interacción)
     - Zoom continuo (ráfaga wheel ida/vuelta Vista General <-> 150%)
     - Paneo continuo (herramienta Pan / arrastre a 150%)
     - Cambio de piso (#v4Level Piso 1 <-> Piso 2)
Métricas por escenario:
  fpsP50, fpsP5, frameTimeP50, frameTimeP95, frameTimeP99,
  latenciaVisualP50, latenciaVisualP95, memoriaJsHeapMb, cpuPct,
  drawCallsProm, drawCallsMax, tiempoReconstruccionCapaMs, cacheHitsDelta, cacheMissesDelta.
"""

import argparse
import json
import math
import os
import re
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
BENCH_URL = os.environ.get("SGO_BENCH_URL", "http://localhost:5174").rstrip("/")
ADMIN_EMAIL = os.environ.get("SGO_ADMIN_EMAIL", "administrador@losandes.pe")
EVIDENCE_DIR = os.path.abspath(os.path.dirname(__file__))


def percentil(valores: list[float], p: float) -> float:
    if not valores:
        return 0.0
    s = sorted(valores)
    idx = (p / 100.0) * (len(s) - 1)
    lo = int(math.floor(idx))
    hi = int(math.ceil(idx))
    w = idx - lo
    if hi >= len(s):
        return float(s[lo])
    return float(s[lo] * (1.0 - w) + s[hi] * w)


def media(valores: list[float]) -> float:
    return float(sum(valores) / len(valores)) if valores else 0.0


def agregar_repeticiones(reps: list[dict]) -> dict:
    keys_num = [
        "fpsP50", "fpsP5",
        "frameTimeP50Ms", "frameTimeP95Ms", "frameTimeP99Ms",
        "latenciaVisualP50Ms", "latenciaVisualP95Ms",
        "memoriaJsHeapMb", "cpuPct",
        "drawCallsProm", "drawCallsMax",
        "tiempoReconstruccionCapaMs",
        "cacheHitsDelta", "cacheMissesDelta",
    ]
    resumen = {}
    for k in keys_num:
        vals = [float(r[k]) for r in reps if r.get(k) is not None]
        resumen[k] = round(percentil(vals, 50), 3) if vals else None
        resumen[f"{k}Mean"] = round(media(vals), 3) if vals else None
        resumen[f"{k}Min"] = round(min(vals), 3) if vals else None
        resumen[f"{k}Max"] = round(max(vals), 3) if vals else None
    return {
        "nRepeticiones": len(reps),
        "mediana": resumen,
        "repeticiones": reps,
    }


def cdp_snapshot(cdp) -> dict:
    raw = cdp.send("Performance.getMetrics").get("metrics", [])
    return {m["name"]: float(m["value"]) for m in raw}


def preparar_probe_raf(page):
    page.evaluate("""() => {
        if (window.__h782Probe) return;
        const st = {
            active: false,
            frames: [],
            latencies: [],
            lastTs: 0,
            pendingInputTs: null,
            drawSamples: [],
            rebuildSamples: [],
        };
        const step = (ts) => {
            if (st.active) {
                if (st.lastTs > 0) {
                    const dt = ts - st.lastTs;
                    if (dt > 0.5 && dt < 2000) st.frames.push(dt);
                }
                st.lastTs = ts;
                if (st.pendingInputTs !== null) {
                    st.latencies.push(Math.max(0.05, performance.now() - st.pendingInputTs));
                    st.pendingInputTs = null;
                }
                const ctrl = window.appController;
                if (ctrl && ctrl.currentRenderer && ctrl.currentRenderer.lastRenderMetrics) {
                    const rm = ctrl.currentRenderer.lastRenderMetrics;
                    if (typeof rm.drawCalls === 'number') st.drawSamples.push(rm.drawCalls);
                    if (typeof rm.rebuildDurationMs === 'number') {
                        st.rebuildSamples.push(rm.rebuildDurationMs);
                    } else if (typeof rm.renderDurationMs === 'number' && !ctrl.currentRenderer.offscreenGrid) {
                        st.rebuildSamples.push(rm.renderDurationMs);
                    }
                }
                if (window.__m03 && typeof window.__m03.getTelemetriaV11 === 'function') {
                    const t11 = window.__m03.getTelemetriaV11();
                    if (t11) {
                        if (typeof t11.drawCallsEfectivas === 'number') st.drawSamples.push(t11.drawCallsEfectivas);
                        if (typeof t11.tiempoReconstruccionCapaMs === 'number') st.rebuildSamples.push(t11.tiempoReconstruccionCapaMs);
                    }
                }
            }
            requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
        const marcarInput = () => {
            if (st.active && st.pendingInputTs === null) {
                st.pendingInputTs = performance.now();
            }
        };
        window.addEventListener('wheel', marcarInput, { capture: true, passive: true });
        window.addEventListener('pointermove', marcarInput, { capture: true, passive: true });
        window.addEventListener('change', marcarInput, { capture: true, passive: true });
        window.__h782Probe = st;
    }""")


def iniciar_ventana(page, cdp):
    preparar_probe_raf(page)
    page.evaluate("""() => {
        const st = window.__h782Probe;
        st.frames = [];
        st.latencies = [];
        st.drawSamples = [];
        st.rebuildSamples = [];
        st.lastTs = 0;
        st.pendingInputTs = null;
        st.active = true;
    }""")
    m0 = cdp_snapshot(cdp)
    t0 = time.perf_counter()
    return m0, t0


def cerrar_ventana(page, cdp, m0, t0) -> dict:
    t1 = time.perf_counter()
    m1 = cdp_snapshot(cdp)
    res = page.evaluate("""() => {
        const st = window.__h782Probe;
        st.active = false;
        return {
            frames: st.frames,
            latencies: st.latencies,
            drawSamples: st.drawSamples,
            rebuildSamples: st.rebuildSamples,
            perfMemMB: performance.memory ? (performance.memory.usedJSHeapSize / 1048576) : null,
        };
    }""")
    wall_s = max(0.01, t1 - t0)
    task_dt = max(0.0, m1.get("TaskDuration", 0.0) - m0.get("TaskDuration", 0.0))
    cpu_pct = (task_dt / wall_s) * 100.0
    heap_mb = res["perfMemMB"]
    if heap_mb is None:
        heap_mb = m1.get("JSHeapUsedSize", 0.0) / 1048576.0

    frames = [float(x) for x in res["frames"] if x > 0.2]
    fps_list = [min(120.0, 1000.0 / dt) for dt in frames]
    lats = [float(x) for x in res["latencies"]]
    draws = [float(x) for x in res["drawSamples"]]
    rebuilds = [float(x) for x in res["rebuildSamples"]]

    return {
        "framesContados": len(frames),
        "fpsP50": round(percentil(fps_list, 50), 2) if fps_list else 0.0,
        "fpsP5": round(percentil(fps_list, 5), 2) if fps_list else 0.0,
        "frameTimeP50Ms": round(percentil(frames, 50), 3) if frames else 0.0,
        "frameTimeP95Ms": round(percentil(frames, 95), 3) if frames else 0.0,
        "frameTimeP99Ms": round(percentil(frames, 99), 3) if frames else 0.0,
        "latenciaVisualP50Ms": round(percentil(lats, 50), 3) if lats else None,
        "latenciaVisualP95Ms": round(percentil(lats, 95), 3) if lats else None,
        "memoriaJsHeapMb": round(float(heap_mb), 2),
        "cpuPct": round(cpu_pct, 2),
        "drawCallsProm": round(media(draws), 2) if draws else None,
        "drawCallsMax": round(max(draws), 2) if draws else None,
        "tiempoReconstruccionCapaMs": round(percentil(rebuilds, 95), 3) if rebuilds else None,
    }


def benchmark_5174(browser, fase: str, repeticiones: int) -> dict:
    print(f"\n=== BENCHMARK :5174 (canvas2d_v11) [{fase.upper()}] n={repeticiones} ===")
    resultados = {}
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1.0)
    page = ctx.new_page()
    cdp = ctx.new_cdp_session(page)
    cdp.send("Performance.enable")

    page.goto(BENCH_URL, wait_until="networkidle", timeout=30000)
    page.locator("#btn-engine-canvas2d-v11").click()
    page.wait_for_timeout(400)

    vp = page.locator("#viewport-container").bounding_box()
    cx = vp["x"] + vp["width"] * 0.5
    cy = vp["y"] + vp["height"] * 0.5

    densidades = [
        ("25k", 25000, "#btn-density-25k"),
        ("100k", 100000, "#btn-density-100k"),
        ("300k", 300000, "#btn-density-300k"),
        ("1m", 1000000, "#btn-density-1m"),
    ]

    for key, label_n, btn_sel in densidades:
        page.locator(btn_sel).click()
        page.locator("#btn-fit").click()
        page.wait_for_timeout(600)

        reps_idle = []
        reps_inter = []

        for r in range(repeticiones):
            # A) Escenario REPOSO (panorámico #btn-fit sin interacción 1.4 s)
            page.locator("#btn-fit").click()
            page.wait_for_timeout(250)
            m0, t0 = iniciar_ventana(page, cdp)
            page.wait_for_timeout(1400)
            met_idle = cerrar_ventana(page, cdp, m0, t0)
            info_idle = page.evaluate("""() => {
                const rm = window.appController?.renderers?.canvas2d_v11?.lastRenderMetrics || {};
                return {
                    drawCalls: rm.drawCalls ?? null,
                    renderDurationMs: rm.renderDurationMs ?? null,
                    rebuildDurationMs: rm.rebuildDurationMs ?? null,
                    cacheHits: rm.cacheHits ?? null,
                    cacheMisses: rm.cacheMisses ?? null,
                    idleSkipped: rm.idleSkipped ?? null,
                    lodTier: rm.lodTier ?? null,
                };
            }""")
            if met_idle["drawCallsProm"] is None and info_idle["drawCalls"] is not None:
                met_idle["drawCallsProm"] = float(info_idle["drawCalls"])
                met_idle["drawCallsMax"] = float(info_idle["drawCalls"])
            met_idle["rendererSnapshot"] = info_idle
            reps_idle.append(met_idle)

            # B) Escenario INTERACCIÓN CONTINUA (zoom -> pan -> piso 2 -> zoom out -> piso 1)
            page.locator("#btn-fit").click()
            page.wait_for_timeout(150)
            hits0 = page.evaluate("() => window.appController?.renderers?.canvas2d_v11?.lastRenderMetrics?.cacheHits || 0")
            misses0 = page.evaluate("() => window.appController?.renderers?.canvas2d_v11?.lastRenderMetrics?.cacheMisses || 0")

            m0, t0 = iniciar_ventana(page, cdp)
            page.mouse.move(cx, cy)
            for _ in range(10):
                page.mouse.wheel(0, -110)
                page.wait_for_timeout(16)
            page.locator("#btn-tool-pan").click()
            page.mouse.move(cx, cy)
            page.mouse.down()
            for k in range(1, 10):
                page.mouse.move(cx + k * 14, cy + (k % 3 - 1) * 10)
                page.wait_for_timeout(14)
            page.mouse.up()
            page.locator("#btn-floor-1").click()
            page.wait_for_timeout(120)
            for _ in range(10):
                page.mouse.wheel(0, 110)
                page.wait_for_timeout(16)
            page.locator("#btn-floor-0").click()
            page.wait_for_timeout(150)
            met_inter = cerrar_ventana(page, cdp, m0, t0)

            hits1 = page.evaluate("() => window.appController?.renderers?.canvas2d_v11?.lastRenderMetrics?.cacheHits || 0")
            misses1 = page.evaluate("() => window.appController?.renderers?.canvas2d_v11?.lastRenderMetrics?.cacheMisses || 0")
            met_inter["cacheHitsDelta"] = max(0, int(hits1 - hits0))
            met_inter["cacheMissesDelta"] = max(0, int(misses1 - misses0))
            reps_inter.append(met_inter)

        if key == "1m":
            page.locator("#btn-fit").click()
            page.wait_for_timeout(350)
            page.screenshot(path=os.path.join(EVIDENCE_DIR, f"{fase}_5174_1m_fit.png"))

        resultados[str(label_n)] = {
            "reposo_panoramico": agregar_repeticiones(reps_idle),
            "interaccion_continua": agregar_repeticiones(reps_inter),
        }
        ri = resultados[str(label_n)]["reposo_panoramico"]["mediana"]
        rc = resultados[str(label_n)]["interaccion_continua"]["mediana"]
        print(
            f"  [{label_n:,}] REPOSO: FPS_p50={ri['fpsP50']} p5={ri['fpsP5']} ft_p95={ri['frameTimeP95Ms']}ms "
            f"draws={ri['drawCallsProm']} cpu={ri['cpuPct']}% mem={ri['memoriaJsHeapMb']}MB"
        )
        print(
            f"  [{label_n:,}] INTER:  FPS_p50={rc['fpsP50']} p5={rc['fpsP5']} ft_p95={rc['frameTimeP95Ms']}ms "
            f"lat_p95={rc['latenciaVisualP95Ms']}ms draws={rc['drawCallsProm']} rebuild={rc['tiempoReconstruccionCapaMs']}ms cpu={rc['cpuPct']}%"
        )

    cdp.detach()
    ctx.close()
    return resultados


def parsear_cache_hud(txt: str) -> tuple[int, int]:
    m = re.search(r"\((\d+)\s*/\s*(\d+)\)", txt or "")
    if not m:
        return 0, 0
    hits = int(m.group(1))
    total = int(m.group(2))
    return hits, max(0, total - hits)


def leer_hud_m03(page) -> dict:
    return page.evaluate("""() => {
        const g = (sel) => document.querySelector(sel)?.innerText?.trim() || '';
        const t11 = window.__m03?.getTelemetriaV11 ? window.__m03.getTelemetriaV11() : null;
        return {
            fpsTxt: g('[data-testid="hud-metric-fps"]'),
            ftTxt: g('[data-testid="hud-metric-frametime"]'),
            drawsTxt: g('[data-testid="hud-metric-drawcalls"]'),
            cacheTxt: g('[data-testid="hud-metric-cache"]'),
            rebuildTxt: g('[data-testid="hud-metric-rebuild"]'),
            anchorTxt: g('[data-testid="hud-metric-anchor-error"]'),
            t11,
        };
    }""")


def parse_ms_hud(txt: str) -> float:
    m = re.search(r"([\d.,]+)\s*ms", txt or "")
    if not m:
        return 0.0
    return float(m.group(1).replace(",", "."))


def benchmark_m03(browser, admin_pw: str, fase: str, repeticiones: int) -> dict:
    print(f"\n=== BENCHMARK :3000 M03 Real (ALM-LOA-COMPLEJO) [{fase.upper()}] n={repeticiones} ===")
    ctx = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1.0)
    page = ctx.new_page()
    cdp = ctx.new_cdp_session(page)
    cdp.send("Performance.enable")

    page.goto(f"{BASE_URL}/iniciar-sesion", wait_until="networkidle", timeout=30000)
    page.fill("input[type='email']", ADMIN_EMAIL)
    page.fill("input[type='password']", admin_pw)
    page.click("button[type='submit']")
    page.wait_for_url("**/inicio**", timeout=25000)
    page.locator("h2:has-text('Módulos del Sistema')").wait_for(state="visible", timeout=20000)

    page.goto(f"{BASE_URL}/inventario-deposito", wait_until="networkidle", timeout=35000)
    page.locator("#warehousePicker").wait_for(state="visible", timeout=20000)
    page.wait_for_function(
        "() => [...(document.querySelector('#warehousePicker')?.options || [])].some(o => o.text.includes('ALM-LOA-COMPLEJO') || o.text.includes('COMPLEJO GENERAL'))",
        timeout=20000,
    )
    alm_val = page.evaluate("""() => {
        const sel = document.getElementById('warehousePicker');
        const opt = Array.from(sel.options).find(o => o.text.includes('ALM-LOA-COMPLEJO') || o.text.includes('COMPLEJO GENERAL'));
        return opt ? opt.value : sel.value;
    }""")
    if page.evaluate("document.getElementById('warehousePicker')?.value") != alm_val:
        page.select_option("#warehousePicker", alm_val)
    page.wait_for_selector("#v4MapCanvas", timeout=20000)
    page.wait_for_timeout(800)

    pisos = page.evaluate("""() => [...document.querySelectorAll('#v4Level option')].map(o => ({ value: o.value, text: o.text }))""")
    assert len(pisos) >= 2, f"Se requieren >=2 pisos en ALM-LOA-COMPLEJO, detectados: {pisos}"
    piso1_val, piso2_val = pisos[0]["value"], pisos[1]["value"]

    # Abrir HUD para observar métricas reales (drawCalls, cacheHits, cacheMisses, rebuildMs)
    page.locator("#btnToggleV11Hud").click()
    page.locator('[data-testid="hud-diagnostico-v11"]').wait_for(state="visible", timeout=5000)
    page.wait_for_timeout(400)

    canvas_dims = page.evaluate("""() => {
        const c = document.getElementById('v4MapCanvas');
        return { width: c.width, height: c.height };
    }""")

    # 1) REPOSO M03 (n = repeticiones)
    reps_reposo = []
    for _ in range(repeticiones):
        page.select_option("#v4Level", piso1_val)
        page.locator("[data-testid='v4VistaGeneral']").click()
        page.wait_for_timeout(800)
        h0 = leer_hud_m03(page)
        m0, t0 = iniciar_ventana(page, cdp)
        page.wait_for_timeout(1500)
        met = cerrar_ventana(page, cdp, m0, t0)
        h1 = leer_hud_m03(page)
        hits0, miss0 = parsear_cache_hud(h0["cacheTxt"])
        hits1, miss1 = parsear_cache_hud(h1["cacheTxt"])
        draws_val = h1["t11"]["drawCallsEfectivas"] if h1["t11"] else float(re.sub(r"[^\d]", "", h1["drawsTxt"] or "0") or 0)
        met["drawCallsProm"] = draws_val
        met["drawCallsMax"] = draws_val
        met["cacheHitsDelta"] = max(0, hits1 - hits0)
        met["cacheMissesDelta"] = max(0, miss1 - miss0)
        met["hudFpsTexto"] = h1["fpsTxt"]
        met["tiempoReconstruccionCapaMs"] = (
            h1["t11"].get("tiempoReconstruccionCapaMs", 0.0) if h1["t11"] else parse_ms_hud(h1["rebuildTxt"])
        )
        reps_reposo.append(met)

    # 2) ZOOM CONTINUO M03 (ráfaga wheel hacia 150% y retorno)
    reps_zoom = []
    for _ in range(repeticiones):
        page.locator("#v4ZoomPreset100").click()
        page.wait_for_timeout(250)
        box = page.locator("#v4MapScroll").bounding_box()
        zx = box["x"] + box["width"] * 0.48
        zy = box["y"] + box["height"] * 0.48
        page.mouse.move(zx, zy)
        h0 = leer_hud_m03(page)
        hits0, miss0 = parsear_cache_hud(h0["cacheTxt"])

        m0, t0 = iniciar_ventana(page, cdp)
        for _ in range(10):
            page.mouse.wheel(0, -85)
            page.wait_for_timeout(18)
        for _ in range(10):
            page.mouse.wheel(0, 85)
            page.wait_for_timeout(18)
        page.wait_for_timeout(180)
        met = cerrar_ventana(page, cdp, m0, t0)

        h1 = leer_hud_m03(page)
        hits1, miss1 = parsear_cache_hud(h1["cacheTxt"])
        if met["drawCallsProm"] is None:
            dv = float(re.sub(r"[^\d]", "", h1["drawsTxt"] or "0") or 0)
            met["drawCallsProm"] = dv
            met["drawCallsMax"] = dv
        if met["tiempoReconstruccionCapaMs"] is None:
            met["tiempoReconstruccionCapaMs"] = parse_ms_hud(h1["ftTxt"])
        met["cacheHitsDelta"] = max(0, hits1 - hits0)
        met["cacheMissesDelta"] = max(0, miss1 - miss0)
        reps_zoom.append(met)

    # 3) PANEO CONTINUO M03 a Zoom 150% (Mano/Pan arrastre)
    reps_pan = []
    page.locator("#v4ToolPan").click()
    for _ in range(repeticiones):
        page.locator("#v4ZoomPreset150").click()
        page.wait_for_timeout(250)
        box = page.locator("#v4MapScroll").bounding_box()
        px0 = box["x"] + box["width"] * 0.5
        py0 = box["y"] + box["height"] * 0.5
        h0 = leer_hud_m03(page)
        hits0, miss0 = parsear_cache_hud(h0["cacheTxt"])

        m0, t0 = iniciar_ventana(page, cdp)
        page.mouse.move(px0, py0)
        page.mouse.down()
        for k in range(1, 15):
            page.mouse.move(px0 - k * 14, py0 - (k % 5) * 12)
            page.wait_for_timeout(16)
        for k in range(1, 15):
            page.mouse.move(px0 - (14 - k) * 14, py0 - ((14 - k) % 5) * 12)
            page.wait_for_timeout(16)
        page.mouse.up()
        page.wait_for_timeout(140)
        met = cerrar_ventana(page, cdp, m0, t0)

        h1 = leer_hud_m03(page)
        hits1, miss1 = parsear_cache_hud(h1["cacheTxt"])
        if met["drawCallsProm"] is None:
            dv = float(re.sub(r"[^\d]", "", h1["drawsTxt"] or "0") or 0)
            met["drawCallsProm"] = dv
            met["drawCallsMax"] = dv
        if met["tiempoReconstruccionCapaMs"] is None:
            met["tiempoReconstruccionCapaMs"] = parse_ms_hud(h1["ftTxt"])
        met["cacheHitsDelta"] = max(0, hits1 - hits0)
        met["cacheMissesDelta"] = max(0, miss1 - miss0)
        reps_pan.append(met)

    page.locator("#v4ToolSelect").click()

    # 4) CAMBIO DE PISO M03 (Piso 1 <-> Piso 2 a Zoom 100% 2746x3298)
    reps_pisos = []
    # Calentamiento previo Piso 1 y Piso 2 en caché si existe soporte multi-piso
    page.locator("#v4ZoomPreset100").click()
    page.select_option("#v4Level", piso2_val)
    page.wait_for_timeout(300)
    page.select_option("#v4Level", piso1_val)
    page.wait_for_timeout(300)

    for _ in range(repeticiones):
        h0 = leer_hud_m03(page)
        hits0, miss0 = parsear_cache_hud(h0["cacheTxt"])
        m0, t0 = iniciar_ventana(page, cdp)

        t_sw0 = time.perf_counter()
        page.select_option("#v4Level", piso2_val)
        page.wait_for_timeout(180)
        t_sw1 = time.perf_counter()
        h_mid = leer_hud_m03(page)
        page.select_option("#v4Level", piso1_val)
        page.wait_for_timeout(180)

        met = cerrar_ventana(page, cdp, m0, t0)
        h1 = leer_hud_m03(page)
        hits1, miss1 = parsear_cache_hud(h1["cacheTxt"])
        if met["drawCallsProm"] is None:
            dv = float(re.sub(r"[^\d]", "", h1["drawsTxt"] or "0") or 0)
            met["drawCallsProm"] = dv
            met["drawCallsMax"] = dv
        if met["tiempoReconstruccionCapaMs"] is None:
            met["tiempoReconstruccionCapaMs"] = max(parse_ms_hud(h_mid["ftTxt"]), parse_ms_hud(h1["ftTxt"]))
        met["cacheHitsDelta"] = max(0, hits1 - hits0)
        met["cacheMissesDelta"] = max(0, miss1 - miss0)
        met["switchElapsedMs"] = round((t_sw1 - t_sw0) * 1000.0, 2)
        reps_pisos.append(met)

    page.screenshot(path=os.path.join(EVIDENCE_DIR, f"{fase}_m03_hud_zoom100.png"))

    cdp.detach()
    ctx.close()

    res = {
        "canvasBaseVistaGeneralPx": canvas_dims,
        "reposo": agregar_repeticiones(reps_reposo),
        "zoom_continuo": agregar_repeticiones(reps_zoom),
        "pan_continuo_150": agregar_repeticiones(reps_pan),
        "cambio_piso_100": agregar_repeticiones(reps_pisos),
    }
    for nombre, bloque in [("REPOSO", res["reposo"]), ("ZOOM", res["zoom_continuo"]), ("PAN_150", res["pan_continuo_150"]), ("PISOS_100", res["cambio_piso_100"])]:
        m = bloque["mediana"]
        print(
            f"  [M03 {nombre:9s}] FPS_p50={m['fpsP50']} ft_p95={m['frameTimeP95Ms']}ms "
            f"ft_p99={m['frameTimeP99Ms']}ms lat_p95={m['latenciaVisualP95Ms']}ms "
            f"draws={m['drawCallsProm']} rebuild={m['tiempoReconstruccionCapaMs']}ms "
            f"hits={m['cacheHitsDelta']} miss={m['cacheMissesDelta']} cpu={m['cpuPct']}%"
        )
    return res


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--fase", choices=["antes", "despues"], required=True)
    parser.add_argument("--repeticiones", type=int, default=5)
    args = parser.parse_args()

    if args.repeticiones < 5:
        raise ValueError("La especificación HAL-078.2 exige un mínimo de 5 repeticiones.")

    admin_pw = obtener_admin_password()
    t_inicio = time.perf_counter()

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        res_5174 = benchmark_5174(browser, args.fase, args.repeticiones)
        res_m03 = benchmark_m03(browser, admin_pw, args.fase, args.repeticiones)
        browser.close()

    salida = {
        "hito": "HAL-078.2",
        "fase": args.fase,
        "fechaIso": datetime.now(timezone.utc).isoformat(),
        "repeticionesPorEscenario": args.repeticiones,
        "duracionTotalSeg": round(time.perf_counter() - t_inicio, 2),
        "entorno": {
            "baseUrl": BASE_URL,
            "benchUrl": BENCH_URL,
            "viewport": "1440x900@1.0",
        },
        "banco_1m_5174": res_5174,
        "m03_real_3000": res_m03,
    }

    out_path = os.path.join(EVIDENCE_DIR, f"benchmark_{args.fase}_hal078_2.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(salida, f, indent=2, ensure_ascii=False)
    print(f"\n[OK] Evidencia HAL-078.2 ({args.fase}) guardada en: {out_path}")


if __name__ == "__main__":
    main()
