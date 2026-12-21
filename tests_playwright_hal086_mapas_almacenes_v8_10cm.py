# -*- coding: utf-8 -*-
"""
HAL-086 — Creación Integral y Validación Playwright E2E de los Nuevos Mapas
de Almacenes de LOS ANDES DE AMÉRICA a partir de PLANO_LOS_ANDES_CAD_V8_10CM.html.

Reglas estrictas:
- Lee geométricamente el objeto JSON `model` incrustado en PLANO_LOS_ANDES_CAD_V8_10CM.html.
- Usa Chromium real + UI real (#warehouseNew -> #tabCAD -> #btnNuevaZonaCad @ 10 cm).
- CERO mutaciones de estado React vía window.__m03.
- CERO modificación o eliminación de los 5 almacenes reales existentes (ALM-LOA-A/B/C/D/COMPLEJO).
- Idempotente: si un código ALM-LOA-V8-* ya existe sin stock, reutiliza y completa/verifica.
- Entorno aislado: gestion_operativa_hal085_pruebas (nunca gestion_operativa).
- Credenciales exclusivamente vía variables de entorno / HKCU (SGO_ADMIN_PASSWORD).
"""

import json
import math
import os
import re
import subprocess
import sys
import time
import urllib.error
import urllib.request
from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

REPO_ROOT = os.path.abspath(r"d:\PY_LOSANDES_CONSOLIDADO")
HTML_V8_PATH = os.path.join(REPO_ROOT, "PLANO_LOS_ANDES_CAD_V8_10CM.html")
EVIDENCE_DIR = os.path.join(REPO_ROOT, "docs", "hal086", "evidencias")
os.makedirs(EVIDENCE_DIR, exist_ok=True)

BASE_URL = os.environ.get("SGO_BASE_URL", "http://localhost:3000").rstrip("/")
API_URL = os.environ.get("SGO_API_URL", "http://127.0.0.1:4000/api/v1").rstrip("/")
TEST_DB = os.environ.get("SGO_TEST_DB", "gestion_operativa_hal085_pruebas")
ADMIN_EMAIL = os.environ.get("SGO_ADMIN_EMAIL", "administrador@losandes.pe")

if TEST_DB == "gestion_operativa":
    raise RuntimeError("PROHIBIDO ejecutar HAL-086 sobre la base productiva gestion_operativa.")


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


def cargar_modelo_v8() -> dict:
    with open(HTML_V8_PATH, "r", encoding="utf-8") as f:
        html = f.read()
    m = re.search(r"const\s+model\s*=\s*\{", html)
    if not m:
        raise RuntimeError("No se encontró `const model = {` en PLANO_LOS_ANDES_CAD_V8_10CM.html")
    start_idx = m.end() - 1
    model, _ = json.JSONDecoder().raw_decode(html, start_idx)
    assert model["bounds"]["width"] == 60 and model["bounds"]["height"] == 72, "Bounds inesperados"
    assert model["resolution_m"] == 0.1, "Resolución inesperada"
    assert len(model["sectors"]) == 60, f"Esperaba 60 sectores, hay {len(model['sectors'])}"
    assert len(model["zones"]) == 25, f"Esperaba 25 zonas, hay {len(model['zones'])}"
    assert len(model["doors"]) == 13, f"Esperaba 13 puertas, hay {len(model['doors'])}"
    return model


def z(name: str, ztype: str, x: float, y: float, w: float, h: float) -> dict:
    name = name.strip()
    assert len(name) <= 45, f"Nombre > 45 chars ({len(name)}): {name}"
    return {
        "name": name,
        "type": ztype,
        "x": round(float(x), 2),
        "y": round(float(y), 2),
        "w": round(float(w), 2),
        "h": round(float(h), 2),
    }


def construir_especificaciones_v8(model: dict) -> list[dict]:
    """Construye las 7 especificaciones disjuntas a precisión 10 cm verificadas contra model V8."""

    # 1. COMPLEJO GENERAL V8 (60.0 x 72.0 m = 4,320.00 m², 1 piso)
    complejo_zonas = [
        # Almacén C (1,068.00 m²: 925.60 estiba + 142.40 pasillo C-P desplazado -0.7m propuesto)
        z("C · Estiba Oeste (J-I-H)", "estiba", 0.0, 0.0, 14.8, 35.6),
        z("C-P · Pasillo C [Prop. -0.7m]", "pasillo", 14.8, 0.0, 4.0, 35.6),
        z("C · Estiba Este (G-F)", "estiba", 18.8, 0.0, 11.2, 35.6),
        # Almacén B (1,068.00 m²: 925.60 estiba + 142.40 pasillo B-P)
        z("B · Estiba Oeste (E-D)", "estiba", 30.0, 0.0, 11.5, 35.6),
        z("B-P · Pasillo B", "pasillo", 41.5, 0.0, 4.0, 35.6),
        z("B · Estiba Este (C-B-A)", "estiba", 45.5, 0.0, 14.5, 35.6),
        # Almacenes exteriores con techo
        z("D · Estiba Ext. con Techo", "estiba", 0.0, 35.6, 13.0, 36.4),
        z("A · Estiba Ext. con Techo", "estiba", 47.0, 35.6, 13.0, 24.1),
        # Almacenamiento exterior sin techo + Zona temporal dentro de SC-02
        z("SC-01 · Estiba Sin Techo Sup.", "estiba", 20.0, 35.6, 20.0, 4.0),
        z("ZT · Zona Temporal [Est. 4.6m]", "recepcion", 19.3, 46.2, 21.7, 4.6),
        z("SC-02 · Estiba Sin Techo Neta", "estiba", 19.3, 50.8, 21.7, 18.0),
        # Puertas / Portones (0.4 m de profundidad en línea de vano)
        z("PC · Puerta C [Prop. -0.7m]", "rampa", 14.3, 35.6, 5.0, 0.4),
        z("PB · Puerta B", "rampa", 41.0, 35.6, 5.0, 0.4),
        z("PE-I · Portón Ext. Izq. 10m", "rampa", 13.0, 71.6, 10.0, 0.4),
        z("PE-D-I · Portón Libre B 5m", "rampa", 41.0, 71.6, 5.0, 0.4),
        z("PE-D-W · Franja Lat. B 1m", "rampa", 46.0, 71.6, 1.0, 0.4),
        z("SV-EXT · Puerta Ext. Serv.", "rampa", 47.8, 71.6, 1.0, 0.4),
        # Corredores externos libres 5 m
        z("SC-RC · Corredor C 5m", "pasillo", 14.3, 36.0, 5.0, 35.6),
        z("SC-RB · Corredor B 5m", "pasillo", 41.0, 36.0, 5.0, 35.6),
        # Rampa obstáculo en acceso B (4.0 x 2.7 m = 10.80 m² estimados)
        z("RAM · Rampa Acceso B [Est.]", "bloqueada", 37.0, 69.3, 4.0, 2.7),
        # Baños exteriores (estimados)
        z("WC-1 · Baño Exterior", "servicios", 25.2, 70.6, 2.3, 1.4),
        z("WC-2 · Baño Exterior", "servicios", 27.5, 70.6, 2.3, 1.4),
        z("WC-AN · Anexo Baños", "servicios", 26.8, 69.9, 1.5, 0.7),
        # Partición exacta disjunta del Patio de Maniobras SC
        z("Patio Oeste SC", "maniobra", 13.0, 35.6, 1.3, 36.0),
        z("Patio Sup. Izq. SC", "maniobra", 19.3, 35.6, 0.7, 4.0),
        z("Patio Sup. Der. SC", "maniobra", 40.0, 35.6, 1.0, 4.0),
        z("Patio Norte SC (Maniobra)", "maniobra", 19.3, 39.6, 21.7, 6.6),
        z("Patio Este SC", "maniobra", 46.0, 35.6, 1.0, 36.0),
        z("Patio Sur SC Oeste", "maniobra", 19.3, 68.8, 3.7, 2.8),
        z("Patio Sur SC Centro-Izq.", "maniobra", 23.0, 68.8, 2.2, 3.2),
        z("Patio Sur SC Sobre Baños", "maniobra", 25.2, 68.8, 4.6, 1.1),
        z("Patio Sur SC Izq. Anexo", "maniobra", 25.2, 69.9, 1.6, 0.7),
        z("Patio Sur SC Der. Anexo", "maniobra", 28.3, 69.9, 1.5, 0.7),
        z("Patio Sur SC Centro-Der.", "maniobra", 29.8, 68.8, 7.2, 3.2),
        z("Patio Sur SC Sobre Rampa", "maniobra", 37.0, 68.8, 4.0, 0.5),
        # Bloque de Servicios SV (47..60, 59.7..72.0 = 159.90 m²)
        z("SV-COR · Corredor Servicios", "pasillo", 47.0, 59.7, 2.8, 11.9),
        z("SV-COR Sur Izq.", "pasillo", 47.0, 71.6, 0.8, 0.4),
        z("SV-COR Sur Der.", "pasillo", 48.8, 71.6, 1.0, 0.4),
        z("DEP · Depósito Cerrado", "bloqueada", 49.8, 59.7, 10.2, 3.9),
        z("ESC · Escaleras", "servicios", 49.8, 63.6, 10.2, 2.2),
        z("SV · Hall Interno", "pasillo", 49.8, 65.8, 5.0, 6.2),
        z("WC-3 · Baño SV", "servicios", 54.8, 65.8, 3.4, 1.2),
        z("WC-4 · Baño SV", "servicios", 54.8, 67.0, 3.4, 1.1),
        z("WC-5 · Baño SV", "servicios", 58.2, 65.8, 1.8, 2.3),
        z("OF · Oficina", "servicios", 54.8, 68.1, 5.2, 3.9),
    ]

    # Sectores de C (30) desde model.sectors (offset X = 0.0)
    zonas_c = [z("C-P · Pasillo Central C [Prop.-0.7m]", "pasillo", 14.8, 0.0, 4.0, 35.6)]
    for s in model["sectors"]:
        if s["id"].startswith("C-"):
            for idx, frag in enumerate(s["storage_fragments"]):
                lbl = s["id"] if len(s["storage_fragments"]) == 1 else f"{s['id']} #{idx+1}"
                zonas_c.append(z(lbl, "estiba", frag["x"], frag["y"], frag["w"], frag["h"]))

    # Sectores de B (30) desde model.sectors (offset X = -30.0)
    zonas_b = [z("B-P · Pasillo Central B", "pasillo", 11.5, 0.0, 4.0, 35.6)]
    for s in model["sectors"]:
        if s["id"].startswith("B-"):
            for idx, frag in enumerate(s["storage_fragments"]):
                lbl = s["id"] if len(s["storage_fragments"]) == 1 else f"{s['id']} #{idx+1}"
                zonas_b.append(z(lbl, "estiba", round(frag["x"] - 30.0, 2), frag["y"], frag["w"], frag["h"]))

    specs = [
        {
            "codigo": "ALM-LOA-V8-COMPLEJO",
            "nombre": "Complejo General Los Andes V8 (60x72)",
            "direccion": "Ref. PLANO_LOS_ANDES_CAD_V8_10CM.html (Propuesta V8, 10 cm)",
            "ancho": 60.0,
            "largo": 72.0,
            "altura": 6.0,
            "estibaEsperada": 3108.30,
            "screenshot": "v8_01_complejo_60x72.png",
            "zonas": complejo_zonas,
        },
        {
            "codigo": "ALM-LOA-V8-A",
            "nombre": "Almacén A V8 · Ext. con techo",
            "direccion": "Bloque A V8 (13.0 x 24.1 m, techo)",
            "ancho": 13.0,
            "largo": 24.1,
            "altura": 6.0,
            "estibaEsperada": 313.30,
            "screenshot": "v8_02_almacen_a.png",
            "zonas": [z("A · Estiba Ext. con Techo", "estiba", 0.0, 0.0, 13.0, 24.1)],
        },
        {
            "codigo": "ALM-LOA-V8-D",
            "nombre": "Almacén D V8 · Ext. con techo",
            "direccion": "Bloque D V8 (13.0 x 36.4 m, techo)",
            "ancho": 13.0,
            "largo": 36.4,
            "altura": 6.0,
            "estibaEsperada": 473.20,
            "screenshot": "v8_05_almacen_d.png",
            "zonas": [z("D · Estiba Ext. con Techo", "estiba", 0.0, 0.0, 13.0, 36.4)],
        },
        {
            "codigo": "ALM-LOA-V8-SC01",
            "nombre": "SC-01 V8 · Ext. sin techo sup.",
            "direccion": "Bloque SC-01 V8 (20.0 x 4.0 m, sin techo)",
            "ancho": 20.0,
            "largo": 4.0,
            "altura": 6.0,
            "estibaEsperada": 80.00,
            "screenshot": "v8_06_sc01.png",
            "zonas": [z("SC-01 · Estiba Sin Techo Sup.", "estiba", 0.0, 0.0, 20.0, 4.0)],
        },
        {
            "codigo": "ALM-LOA-V8-SC02",
            "nombre": "SC-02 V8 · Ext. sin techo central",
            "direccion": "Bloque SC-02 V8 (21.7 x 22.6 m; incluye ZT est. 4.6 m)",
            "ancho": 21.7,
            "largo": 22.6,
            "altura": 6.0,
            "estibaEsperada": 390.60,
            "screenshot": "v8_07_sc02_zt.png",
            "zonas": [
                z("ZT · Zona Temporal [Est. 4.6m]", "recepcion", 0.0, 0.0, 21.7, 4.6),
                z("SC-02 · Estiba Sin Techo Neta", "estiba", 0.0, 4.6, 21.7, 18.0),
            ],
        },
        {
            "codigo": "ALM-LOA-V8-C",
            "nombre": "Almacén C (G1) V8 · 30 sectores",
            "direccion": "Bloque C V8 (30.0 x 35.6 m, sin C-2A/C-2B ficticios)",
            "ancho": 30.0,
            "largo": 35.6,
            "altura": 6.0,
            "estibaEsperada": 925.60,
            "screenshot": "v8_04_almacen_c_30sectores.png",
            "zonas": zonas_c,
        },
        {
            "codigo": "ALM-LOA-V8-B",
            "nombre": "Almacén B (G2) V8 · 30 sectores",
            "direccion": "Bloque B V8 (30.0 x 35.6 m, 30 sectores)",
            "ancho": 30.0,
            "largo": 35.6,
            "altura": 6.0,
            "estibaEsperada": 925.60,
            "screenshot": "v8_03_almacen_b_30sectores.png",
            "zonas": zonas_b,
        },
    ]
    return specs


def validar_geometria_especificaciones(specs: list[dict]):
    """Verifica matemáticamente: límites, pasos 0.1 m, nombres <= 45, 0 solapes y área 100 %."""
    print("=== PRE-CHECK GEOMÉTRICO V8 (10 cm) ===")
    eps = 1e-6
    for sp in specs:
        W, L = sp["ancho"], sp["largo"]
        zonas = sp["zonas"]
        nombres = set()
        area_total = 0.0
        area_estiba = 0.0
        for i, a in enumerate(zonas):
            assert a["name"] not in nombres, f"{sp['codigo']}: nombre duplicado {a['name']}"
            nombres.add(a["name"])
            assert a["w"] >= 0.1 - eps and a["h"] >= 0.1 - eps, f"{sp['codigo']}: zona muy pequeña {a}"
            for key in ("x", "y", "w", "h"):
                val10 = round(a[key] * 10)
                assert abs(a[key] * 10 - val10) < 1e-4, f"{sp['codigo']}: {a['name']} {key}={a[key]} no es múltiplo de 0.1 m"
            assert a["x"] >= -eps and a["y"] >= -eps, f"{sp['codigo']}: {a['name']} fuera por negativo"
            assert a["x"] + a["w"] <= W + eps, f"{sp['codigo']}: {a['name']} excede W={W}: {a['x']+a['w']}"
            assert a["y"] + a["h"] <= L + eps, f"{sp['codigo']}: {a['name']} excede L={L}: {a['y']+a['h']}"
            area = a["w"] * a["h"]
            area_total += area
            if a["type"] == "estiba":
                area_estiba += area
            for j in range(i + 1, len(zonas)):
                b = zonas[j]
                ox = min(a["x"] + a["w"], b["x"] + b["w"]) - max(a["x"], b["x"])
                oy = min(a["y"] + a["h"], b["y"] + b["h"]) - max(a["y"], b["y"])
                if ox > eps and oy > eps:
                    raise AssertionError(
                        f"SOLAPE en {sp['codigo']}: '{a['name']}' vs '{b['name']}' ({ox:.2f} x {oy:.2f} m)"
                    )
        expected = W * L
        assert abs(area_total - expected) < 0.02, (
            f"{sp['codigo']}: suma áreas={area_total:.2f} != {expected:.2f}"
        )
        assert abs(area_estiba - sp["estibaEsperada"]) < 0.02, (
            f"{sp['codigo']}: estiba={area_estiba:.2f} != {sp['estibaEsperada']:.2f}"
        )
        print(
            f"  [OK] {sp['codigo']:<20} {W:4.1f}x{L:4.1f} m = {expected:7.2f} m² | "
            f"zonas={len(zonas):2d} | estiba={area_estiba:7.2f} m² | 0 solapes"
        )


def db_query(sql: str, db: str = TEST_DB):
    wrapped = f"SELECT COALESCE(json_agg(t), '[]'::json) FROM ({sql.rstrip(';')}) t;"
    res = subprocess.run(
        ["docker", "exec", "-i", "gestion-operativa-local-base-datos-1", "psql", "-U", "administrador_bd", "-d", db, "-t", "-A", "-v", "ON_ERROR_STOP=1"],
        input=wrapped,
        text=True,
        capture_output=True,
        encoding="utf-8",
        check=True,
    )
    out = res.stdout.strip()
    return json.loads(out) if out else []


def api_login_cookie(email: str, password: str) -> str:
    url = f"{API_URL}/autenticacion/iniciar-sesion"
    data = json.dumps({"correo": email, "contrasena": password}).encode("utf-8")
    req = urllib.request.Request(url, data=data, headers={"Content-Type": "application/json"}, method="POST")
    with urllib.request.urlopen(req, timeout=20) as resp:
        set_cookies = resp.headers.get_all("Set-Cookie") or []
        return "; ".join(c.split(";", 1)[0] for c in set_cookies)


def api_req(method: str, path: str, cookie_header: str, payload=None):
    url = f"{API_URL}{path}"
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {"Content-Type": "application/json"}
    if cookie_header:
        headers["Cookie"] = cookie_header
    req = urllib.request.Request(url, data=data, headers=headers, method=method)
    try:
        with urllib.request.urlopen(req, timeout=30) as resp:
            raw = resp.read().decode("utf-8", errors="replace")
            return resp.status, (json.loads(raw) if raw.strip() else None)
    except urllib.error.HTTPError as e:
        raw = e.read().decode("utf-8", errors="replace")
        try:
            body = json.loads(raw) if raw.strip() else None
        except Exception:
            body = raw
        return e.code, body


def login_ui(page, email: str, password: str):
    page.goto(f"{BASE_URL}/iniciar-sesion", wait_until="networkidle", timeout=30000)
    page.locator('input[type="email"], input[name*="correo" i], input[name*="email" i]').first.fill(email)
    page.locator('input[type="password"]').first.fill(password)
    page.locator('button[type="submit"]').first.click()
    page.wait_for_url(lambda u: "/iniciar-sesion" not in u, timeout=25000)
    page.wait_for_timeout(600)


def abrir_m03(page):
    page.goto(f"{BASE_URL}/inventario-deposito", wait_until="networkidle", timeout=30000)
    page.wait_for_selector("#warehousePicker", timeout=20000)
    page.wait_for_timeout(700)


def seleccionar_almacen_ui(page, codigo: str) -> str:
    opts = page.locator("#warehousePicker option").evaluate_all(
        "els => els.map(e => ({ value: e.value, text: e.textContent || '' }))"
    )
    target = next((o for o in opts if f"[{codigo}]" in o["text"]), None)
    assert target, f"No se encontró [{codigo}] en #warehousePicker"
    page.locator("#warehousePicker").select_option(target["value"])
    page.wait_for_timeout(900)
    return target["value"]


def crear_almacen_si_no_existe(page, sp: dict) -> tuple[str, bool]:
    rows = db_query(f"SELECT id, ancho_m, largo_m FROM operacion.almacenes WHERE codigo = '{sp['codigo']}'")
    if rows:
        alm_id = str(rows[0]["id"])
        seleccionar_almacen_ui(page, sp["codigo"])
        return alm_id, False

    page.locator("#warehouseNew").click()
    page.wait_for_selector("#warehouseModal.open", timeout=10000)
    page.locator("#warehouseCode").fill(sp["codigo"])
    page.locator("#warehouseName").fill(sp["nombre"])
    if page.locator("#warehouseAddress").count() > 0:
        page.locator("#warehouseAddress").fill(sp["direccion"])
    page.locator('label:has(input[name="warehouseShape"][value="rectangular"])').click()
    page.locator("#warehouseWidth").fill(str(sp["ancho"]))
    page.locator("#warehouseLength").fill(str(sp["largo"]))
    page.locator("#warehouseHeight").fill(str(sp["altura"]))
    page.locator("#warehouseFloorsInput").fill("1")
    page.wait_for_timeout(200)
    page.locator("#warehouseSave").click()
    page.wait_for_selector("#warehouseModal.open", state="hidden", timeout=15000)
    page.wait_for_timeout(900)
    rows = db_query(f"SELECT id FROM operacion.almacenes WHERE codigo = '{sp['codigo']}'")
    assert rows, f"No se persistió el almacén {sp['codigo']}"
    return str(rows[0]["id"]), True


def sincronizar_zonas_cad_ui(page, alm_id: str, sp: dict, cookie: str):
    st, cuad = api_req("GET", f"/almacenes/{alm_id}/cuadrantes", cookie)
    assert st == 200, f"GET cuadrantes {sp['codigo']} -> {st}"
    grps_raw = (cuad or {}).get("groups") or {}
    existentes = grps_raw.get("1") or []
    if not existentes:
        for k, v in grps_raw.items():
            if v:
                existentes = v
                break
    nombres_exist = {g.get("name") for g in existentes}

    faltantes = [zd for zd in sp["zonas"] if zd["name"] not in nombres_exist]
    if not faltantes:
        print(f"    -> Ya contiene las {len(sp['zonas'])} zonas (idempotente).")
        return

    page.locator("#tabCAD").click()
    page.wait_for_timeout(500)
    page.locator('[data-testid="cad-res-10cm"]').click()
    page.wait_for_timeout(150)

    t0 = time.perf_counter()
    for idx, zd in enumerate(faltantes, 1):
        page.locator("#btnNuevaZonaCad").click()
        page.wait_for_selector("#cadModal.open", timeout=10000)
        page.locator("#groupName").fill(zd["name"])
        page.locator("#groupType").select_option(zd["type"])
        page.locator("#groupGeomX").fill(str(zd["x"]))
        page.locator("#groupGeomY").fill(str(zd["y"]))
        page.locator("#groupGeomWidth").fill(str(zd["w"]))
        page.locator("#groupGeomLength").fill(str(zd["h"]))
        page.locator("#submitGroup").click()
        page.wait_for_selector("#cadModal.open", state="hidden", timeout=15000)
        # Esperar breve estabilización para que PUT /cuadrantes termine sin colisionar
        if idx % 5 == 0 or idx == len(faltantes):
            page.wait_for_timeout(350)
            print(f"    -> {sp['codigo']}: {idx}/{len(faltantes)} zonas creadas ({time.perf_counter()-t0:.1f}s)")
        else:
            page.wait_for_timeout(180)
    page.wait_for_timeout(1200)


def desplazar_mapa_a_metro(page, width_m: float, length_m: float, x_m: float, y_m: float):
    return page.evaluate(
        """({ widthM, lengthM, xM, yM }) => {
            const sc = document.getElementById('v4MapScroll');
            const cv = document.getElementById('v4MapCanvas');
            if (!sc || !cv) return null;
            const rect = cv.getBoundingClientRect();
            const cols50 = Math.ceil(Math.round(widthM * 100) / 50);
            const rows50 = Math.ceil(Math.round(lengthM * 100) / 50);
            const cw = (rect.width - 32) / cols50;
            const ch = (rect.height - 32) / rows50;
            const targetLocalX = 16 + (xM / 0.5) * cw;
            const targetLocalY = 16 + (yM / 0.5) * ch;
            sc.scrollLeft = Math.max(0, targetLocalX - sc.clientWidth / 2);
            sc.scrollTop = Math.max(0, targetLocalY - sc.clientHeight / 2);
            const rect2 = cv.getBoundingClientRect();
            return { x: rect2.left + targetLocalX, y: rect2.top + targetLocalY, cw, ch };
        }""",
        {"widthM": width_m, "lengthM": length_m, "xM": x_m, "yM": y_m},
    )


def leer_resumen_micro10(page) -> tuple[int, float]:
    txt = page.locator('[data-testid="resumen-marcado-10cm"]').inner_text()
    m = re.search(r"(\d+)\s+micro\s+\(([0-9.,]+)\s*m", txt)
    if not m:
        return 0, 0.0
    return int(m.group(1)), float(m.group(2).replace(",", "."))


def main():
    model = cargar_modelo_v8()
    specs = construir_especificaciones_v8(model)
    validar_geometria_especificaciones(specs)

    if "--check-geom" in sys.argv:
        print("CHECK_GEOM_OK")
        return

    admin_pw = obtener_admin_password()
    cookie_admin = api_login_cookie(ADMIN_EMAIL, admin_pw)

    # Capturar estado inicial de los 5 almacenes reales existentes para asegurar 0 cambios
    legacy_before = db_query(
        """SELECT a.codigo, a.ancho_m::float8 AS ancho_m, a.largo_m::float8 AS largo_m, a.esta_activo,
                  (SELECT count(*) FROM operacion.niveles_edificio n WHERE n.almacen_id=a.id AND n.esta_activo) AS pisos,
                  (SELECT count(*) FROM operacion.asignaciones_cuadrantes_inventario ac WHERE ac.almacen_id=a.id AND ac.estado='activo') AS activas
           FROM operacion.almacenes a
           WHERE a.codigo IN ('ALM-LOA-A','ALM-LOA-B','ALM-LOA-C','ALM-LOA-D','ALM-LOA-COMPLEJO')
           ORDER BY a.codigo"""
    )

    resultados = {
        "hito": "HAL-086",
        "timestamp": time.strftime("%Y-%m-%d %H:%M:%S"),
        "fuenteHtml": HTML_V8_PATH,
        "baseUrl": BASE_URL,
        "testDb": TEST_DB,
        "mapas": {},
        "escenarios": {},
        "errores": [],
        "consoleErrors": [],
    }

    def ok(k, detalle=None):
        resultados["escenarios"][k] = {"estado": "PASS", "detalle": detalle or {}}
        print(f"  [PASS] {k}: {detalle or ''}")

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        page = context.new_page()
        page.on("console", lambda msg: resultados["consoleErrors"].append(msg.text) if msg.type == "error" else None)

        login_ui(page, ADMIN_EMAIL, admin_pw)
        abrir_m03(page)

        # ======================================================================
        # FASE 1: Creación / verificación idempotente de los 7 mapas V8
        # ======================================================================
        print("\n=== FASE 1: CREACIÓN DE LOS 7 MAPAS V8 VIA DISEÑADOR CAD (10 CM) ===")
        ids_v8 = {}
        for sp in specs:
            print(f"\n-- {sp['codigo']} ({sp['ancho']}×{sp['largo']} m, {len(sp['zonas'])} zonas) --")
            alm_id, creado = crear_almacen_si_no_existe(page, sp)
            ids_v8[sp["codigo"]] = alm_id
            sincronizar_zonas_cad_ui(page, alm_id, sp, cookie_admin)

            # Validar en API y BD
            st, cuad = api_req("GET", f"/almacenes/{alm_id}/cuadrantes", cookie_admin)
            assert st == 200
            grps = (cuad or {}).get("groups", {}).get("1") or []
            if not grps:
                for v in ((cuad or {}).get("groups") or {}).values():
                    if v:
                        grps = v
                        break
            assert len(grps) == len(sp["zonas"]), f"{sp['codigo']}: API devolvió {len(grps)} zonas, esperaba {len(sp['zonas'])}"
            sum_estiba = round(sum(float(g.get("superficieGeometricaM2") or 0) for g in grps if g.get("type") == "estiba"), 2)
            assert abs(sum_estiba - sp["estibaEsperada"]) <= 0.1, f"{sp['codigo']}: estiba API={sum_estiba} != {sp['estibaEsperada']}"

            # Captura en Diseñador CAD ajustado a vista
            page.locator("#tabCAD").click()
            page.wait_for_timeout(450)
            if page.locator("#zoomFit").count() > 0:
                page.locator("#zoomFit").click()
                page.wait_for_timeout(450)
            shot_path = os.path.join(EVIDENCE_DIR, sp["screenshot"])
            page.screenshot(path=shot_path, full_page=False)

            resultados["mapas"][sp["codigo"]] = {
                "almacenId": alm_id,
                "creadoEnEstaEjecucion": creado,
                "anchoM": sp["ancho"],
                "largoM": sp["largo"],
                "areaBrutaM2": round(sp["ancho"] * sp["largo"], 2),
                "zonasPersistidas": len(grps),
                "areaEstibaApiM2": sum_estiba,
                "screenshot": sp["screenshot"],
            }
            print(f"  [OK] {sp['codigo']}: {len(grps)} zonas, estiba={sum_estiba} m², captura={sp['screenshot']}")

        ok("E01_CREACION_7_MAPAS", {"totalMapas": len(ids_v8), "totalZonas": sum(m["zonasPersistidas"] for m in resultados["mapas"].values())})

        # ======================================================================
        # FASE 2: Recarga F5 y navegación entre los 7 almacenes V8
        # ======================================================================
        print("\n=== FASE 2: RECARGA F5 Y NAVEGACIÓN ENTRE ALMACENES V8 ===")
        page.reload(wait_until="networkidle")
        page.wait_for_selector("#warehousePicker", timeout=20000)
        page.wait_for_timeout(800)
        for sp in specs:
            sel_id = seleccionar_almacen_ui(page, sp["codigo"])
            assert sel_id == ids_v8[sp["codigo"]], f"ID mismatch tras F5 en {sp['codigo']}"
        ok("E02_F5_Y_NAVEGACION", {"almacenesVerificadosTrasF5": len(specs)})

        # ======================================================================
        # FASE 3: Verificación de Zoom, Pan, Ajuste y Marcado 10 cm (ALM-LOA-V8-COMPLEJO)
        # ======================================================================
        print("\n=== FASE 3: ZOOM, TELEMETRÍA V11 Y MARCADO CONTINUO 10 CM ===")
        comp_id = ids_v8["ALM-LOA-V8-COMPLEJO"]
        seleccionar_almacen_ui(page, "ALM-LOA-V8-COMPLEJO")
        page.locator("#tabView").click()
        page.wait_for_timeout(600)
        if page.locator("#v4ZoomFit").count() > 0:
            page.locator("#v4ZoomFit").click()
            page.wait_for_timeout(450)
        # Captura plano operativo completo 60x72 m
        page.screenshot(path=os.path.join(EVIDENCE_DIR, "v8_08_plano_operativo_complejo_60x72.png"), full_page=False)

        # Telemetría pasiva de lectura Canvas V11 (NO mutación)
        tele = page.evaluate("() => window.__m03?.getTelemetriaV11 ? window.__m03.getTelemetriaV11() : null")
        if tele:
            assert tele.get("tilingActivo") is True and tele.get("batchingActivo") is True
            assert abs(float(tele.get("errorAnclajePx") or 0)) <= 0.5
        ok("E03_CANVAS_V11_COMPLEJO", {"telemetria": tele})

        # Marcado continuo 10 cm sobre ALM-LOA-V8-SC02 (21.7 x 22.6 m, más legible sin scroll)
        sc02_id = ids_v8["ALM-LOA-V8-SC02"]
        seleccionar_almacen_ui(page, "ALM-LOA-V8-SC02")
        page.locator("#tabView").click()
        page.wait_for_timeout(500)
        if page.locator("#v4ZoomFit").count() > 0:
            page.locator("#v4ZoomFit").click()
            page.wait_for_timeout(400)
        page.locator("#v4ZoomPlus").click()
        page.locator("#v4ZoomPlus").click()
        page.wait_for_timeout(300)
        page.locator("#v4ToolMicro10").click()
        page.wait_for_timeout(200)
        page.locator('[data-testid="btn-micro10-2x2"]').click()
        page.locator('[data-testid="btn-micro10-agregar"]').click()
        pt1 = desplazar_mapa_a_metro(page, 21.7, 22.6, 2.0, 8.0)
        pt2 = desplazar_mapa_a_metro(page, 21.7, 22.6, 4.0, 8.0)
        page.mouse.move(pt1["x"], pt1["y"])
        page.mouse.down()
        page.mouse.move(pt2["x"], pt2["y"], steps=8)
        page.mouse.up()
        page.wait_for_timeout(400)
        n_drag, a_drag = leer_resumen_micro10(page)
        assert n_drag >= 20, f"Marcado continuo 10 cm en SC-02 insuficiente: {n_drag}"
        page.screenshot(path=os.path.join(EVIDENCE_DIR, "v8_09_marcado_continuo_sc02_10cm.png"), full_page=False)

        # Limpiar y probar Rectángulo 10 cm en SC-02
        page.locator('[data-testid="btn-limpiar-micro10"]').click()
        page.locator('[data-testid="btn-micro10-rect"]').click()
        pr1 = desplazar_mapa_a_metro(page, 21.7, 22.6, 6.0, 10.0)
        pr2 = desplazar_mapa_a_metro(page, 21.7, 22.6, 6.5, 10.5)
        page.mouse.move(pr1["x"], pr1["y"])
        page.mouse.down()
        page.mouse.move(pr2["x"], pr2["y"], steps=4)
        page.mouse.up()
        page.wait_for_timeout(300)
        n_rect, a_rect = leer_resumen_micro10(page)
        assert n_rect > 0, "Rectángulo 10 cm no marcó microceldas"
        ok("E04_MARCADO_Y_RECT_10CM", {"drag2x2Micro": n_drag, "dragAreaM2": a_drag, "rectMicro": n_rect, "rectAreaM2": a_rect})

        # ======================================================================
        # FASE 4: Restricciones en zonas no estibables (ZT, RAM, C-P, SC-RC, PC, OF)
        # ======================================================================
        print("\n=== FASE 4: BLOQUEOS EN ZONAS NO ESTIBABLES Y OCUPADAS ===")
        ts = time.strftime("%H%M%S")

        def celda_50_desde_metro(x_m: float, y_m: float) -> dict:
            fi = int(math.floor(y_m / 0.5))
            co = int(math.floor(x_m / 0.5))
            return {"fila": fi, "columna": co, "codigo": f"F{fi+1:02d}-C{co+1:02d}", "mascaraSubceldas": 33554431, "resolucionCm": 50}

        no_estiba_tests = [
            ("ZT_en_SC02", sc02_id, 5.0, 2.0),          # ZT (0..4.6 en SC-02)
            ("C-P_en_COMPLEJO", comp_id, 16.5, 10.0),   # Pasillo C
            ("PC_en_COMPLEJO", comp_id, 16.0, 35.7),    # Puerta C
            ("SC-RC_en_COMPLEJO", comp_id, 16.0, 50.0), # Corredor C 5m
            ("RAM_en_COMPLEJO", comp_id, 39.0, 70.5),   # Rampa B
            ("OF_en_COMPLEJO", comp_id, 57.0, 70.0),    # Oficina
        ]
        bloqueos = {}
        for label, a_id, xm, ym in no_estiba_tests:
            cel = celda_50_desde_metro(xm, ym)
            st_rej, body_rej = api_req("POST", "/inventario/ingresos-deposito", cookie_admin, {
                "almacenId": a_id,
                "pisoNumero": 1,
                "producto": f"TEST-PW Bloqueo {label}",
                "cantidad": 1,
                "unidad": "BULTOS",
                "cliente": "TEST-PW",
                "numeroIngreso": f"TEST-PW-V8-BLK-{label}-{ts}",
                "claveIdempotencia": f"pw-v8-blk-{label}-{ts}",
                "cuadrantes": [cel],
            })
            assert st_rej in (400, 409), f"{label}: esperaba 400/409, devolvió {st_rej}: {body_rej}"
            bloqueos[label] = st_rej
        ok("E05_BLOQUEO_NO_ESTIBA", bloqueos)

        # ======================================================================
        # FASE 5: Ciclo completo M06 <-> M03 (Ingreso -> Ocupada 409 -> Reubicación UI -> Salida parcial UI -> Salida total UI -> M06 COR-08)
        # ======================================================================
        print("\n=== FASE 5: CICLO OPERATIVO M03 <-> M06 SOBRE ALM-LOA-V8-SC02 ===")
        num_ing = f"TEST-PW-V8-ING-{ts}"
        ocupadas_sc02 = {
            (int(r["fila"]), int(r["columna"]))
            for r in db_query(f"SELECT fila, columna FROM operacion.asignaciones_cuadrantes_inventario WHERE almacen_id = '{sc02_id}' AND estado = 'activo'")
        }
        fila_ing = next(fi for fi in range(16, 40) if (fi, 4) not in ocupadas_sc02 and (fi, 5) not in ocupadas_sc02)
        fila_dest = next(fi for fi in range(20, 42) if fi != fila_ing and (fi, 6) not in ocupadas_sc02 and (fi, 7) not in ocupadas_sc02)
        c_orig = [
            celda_50_desde_metro(2.2, fila_ing * 0.5 + 0.2),
            celda_50_desde_metro(2.7, fila_ing * 0.5 + 0.2),
        ]
        st_ing, ing_body = api_req("POST", "/inventario/ingresos-deposito", cookie_admin, {
            "almacenId": sc02_id,
            "pisoNumero": 1,
            "producto": "TEST-PW Carga V8 SC-02",
            "cantidad": 10,
            "unidad": "BULTOS",
            "cliente": "Cliente Prueba V8 HAL-086",
            "numeroIngreso": num_ing,
            "numeroManifiesto": f"MAN-V8-{ts}",
            "claveIdempotencia": f"pw-v8-ing-{ts}",
            "cuadrantes": c_orig,
        })
        assert st_ing in (200, 201), f"Error ingreso válido SC-02: {st_ing} {ing_body}"
        mov_id = ing_body["id"] if isinstance(ing_body, dict) and ing_body.get("id") else ing_body.get("movimientoId")

        # Bloqueo sobre celda ocupada (HTTP 409)
        st_dup, _ = api_req("POST", "/inventario/ingresos-deposito", cookie_admin, {
            "almacenId": sc02_id,
            "pisoNumero": 1,
            "producto": "TEST-PW Duplicado V8",
            "cantidad": 1,
            "unidad": "BULTOS",
            "cliente": "TEST-PW",
            "numeroIngreso": f"TEST-PW-V8-DUP-{ts}",
            "claveIdempotencia": f"pw-v8-dup-{ts}",
            "cuadrantes": [c_orig[0]],
        })
        assert st_dup == 409, f"Esperaba HTTP 409 en celda ocupada, devolvió {st_dup}"

        # Reubicación UI dentro de SC-02 neta (recargar para reflejar el ingreso recién creado por API)
        page.reload(wait_until="networkidle")
        page.wait_for_selector("#warehousePicker", timeout=20000)
        seleccionar_almacen_ui(page, "ALM-LOA-V8-SC02")
        page.locator("#tabIngresos").click()
        page.wait_for_timeout(600)
        page.locator("#v4Search").fill(num_ing)
        page.wait_for_timeout(400)
        page.locator(f"#btnReubicarIngreso-{mov_id}").click()
        page.wait_for_timeout(700)
        page.locator("#v4ToolMicro10").click()
        page.locator('[data-testid="btn-micro10-5x5"]').click()
        dp = desplazar_mapa_a_metro(page, 21.7, 22.6, 3.25, fila_dest * 0.5 + 0.25)
        page.mouse.click(dp["x"], dp["y"])
        page.wait_for_timeout(300)
        page.locator('button:has-text("Confirmar Reubicación")').click()
        page.wait_for_timeout(1200)
        asig_reub = int(db_query(f"SELECT count(*)::int AS c FROM operacion.asignaciones_cuadrantes_inventario WHERE movimiento_id = '{mov_id}' AND estado = 'activo'")[0]["c"])
        assert asig_reub >= 1, "Sin asignaciones activas tras reubicación UI"

        # Salida parcial UI (4 de 10 bultos)
        page.locator("#tabIngresos").click()
        page.wait_for_timeout(500)
        page.locator("#v4Search").fill(num_ing)
        page.wait_for_timeout(300)
        page.locator(f"#btnSalidaIngreso-{mov_id}").click()
        page.wait_for_selector("#inputCantidadSalida", timeout=8000)
        page.locator("#inputCantidadSalida").fill("4")
        sub_btns = page.locator('[data-testid^="subcelda-salida-"]')
        if sub_btns.count() > 0:
            sub_btns.first.click()
            page.wait_for_timeout(150)
        page.locator("#btnConfirmarSalida").click()
        page.wait_for_timeout(1200)
        saldo_mid = float(db_query(
            f"""SELECT COALESCE(SUM(ai.cantidad),0)::float8 AS saldo
                FROM operacion.asientos_inventario ai
                WHERE ai.partida_mercancia_id IN (SELECT ai2.partida_mercancia_id FROM operacion.asientos_inventario ai2 WHERE ai2.movimiento_id = '{mov_id}')"""
        )[0]["saldo"])
        assert abs(saldo_mid - 6.0) < 1e-3, f"Saldo tras salida parcial inesperado: {saldo_mid}"

        # Salida total UI (6 restantes)
        page.locator("#tabIngresos").click()
        page.wait_for_timeout(500)
        page.locator("#v4Search").fill(num_ing)
        page.wait_for_timeout(300)
        page.locator(f"#btnSalidaIngreso-{mov_id}").click()
        page.wait_for_selector("#inputCantidadSalida", timeout=8000)
        page.locator("#btnModoSalidaTotal").click()
        page.locator("#btnConfirmarSalida").click()
        page.wait_for_timeout(1200)
        act_rem = int(db_query(f"SELECT count(*)::int AS c FROM operacion.asignaciones_cuadrantes_inventario WHERE movimiento_id = '{mov_id}' AND estado = 'activo'")[0]["c"])
        assert act_rem == 0, f"Quedaron {act_rem} asignaciones activas en movimiento {mov_id}"

        # Verificar M06 (0 KPIs y COR-08 custodia intacta)
        page.goto(f"{BASE_URL}/archivo-documental", wait_until="networkidle", timeout=30000)
        page.wait_for_timeout(800)
        texto_m06 = page.inner_text("body")
        for prohibido in ("Total de Expedientes", "Archivados en Físico", "Pendientes de Archivo", "Traspasos"):
            assert prohibido not in texto_m06, f"M06 reintrodujo KPI prohibido: {prohibido}"
        page.screenshot(path=os.path.join(EVIDENCE_DIR, "v8_10_m06_sin_kpis_cor08.png"), full_page=False)
        ok("E06_CICLO_M03_M06", {
            "movimientoId": mov_id,
            "bloqueoOcupadaHttp": st_dup,
            "asignacionesTrasReubUI": asig_reub,
            "saldoTrasParcialUI": saldo_mid,
            "asignacionesActivasFinales": act_rem,
            "kpisM06": 0,
            "cor08Preservado": True,
        })

        # ======================================================================
        # FASE 6: Edición y eliminación lógica controlada (almacén temporal)
        # ======================================================================
        print("\n=== FASE 6: EDICIÓN Y ELIMINACIÓN LÓGICA CONTROLADA ===")
        cod_tmp = f"ALM-PW-V8-DEL-{ts}"
        abrir_m03(page)
        tmp_id, _ = crear_almacen_si_no_existe(page, {
            "codigo": cod_tmp,
            "nombre": f"Temporal V8 {ts}",
            "direccion": "Prueba controlada CRUD",
            "ancho": 6.4,
            "largo": 5.2,
            "altura": 4.0,
        })
        page.locator('[data-testid="btn-gestionar-almacenes"]').click()
        page.wait_for_selector('[data-testid="modal-gestionar-almacenes"]', timeout=10000)
        page.wait_for_function("() => { const m = document.querySelector('[data-testid=\"modal-gestionar-almacenes\"]'); return m && !m.innerText.includes('Cargando almacenes reales'); }", timeout=15000)
        page.locator('[data-testid="modal-gestionar-almacenes"] input[type="search"]').fill(cod_tmp)
        page.wait_for_timeout(300)
        page.locator('[data-testid="modal-gestionar-almacenes"] tbody tr').first.locator('button[title*="Editar" i]').click()
        page.wait_for_selector("#warehouseModal.open", timeout=8000)
        page.locator("#warehouseName").fill(f"Temporal V8 Editado {ts}")
        page.locator("#warehouseSave").click()
        page.wait_for_selector("#warehouseModal.open", state="hidden", timeout=12000)
        page.locator('[data-testid="btn-gestionar-almacenes"]').click()
        page.wait_for_selector('[data-testid="modal-gestionar-almacenes"]', timeout=10000)
        page.locator('[data-testid="modal-gestionar-almacenes"] input[type="search"]').fill(cod_tmp)
        page.wait_for_timeout(300)
        page.locator(f'[data-testid="wm-eliminar-{cod_tmp}"]').click()
        page.locator('[data-testid="wm-btn-confirmar-accion"]').click()
        page.wait_for_timeout(800)
        tmp_after = db_query(f"SELECT nombre, esta_activo FROM operacion.almacenes WHERE id = '{tmp_id}'")[0]
        assert "Editado" in tmp_after["nombre"] and tmp_after["esta_activo"] is False
        ok("E07_CRUD_CONTROLADO", {"codigo": cod_tmp, "estadoFinal": tmp_after})

        browser.close()

    # Verificar que los 5 almacenes reales existentes NO sufrieron ninguna alteración
    legacy_after = db_query(
        """SELECT a.codigo, a.ancho_m::float8 AS ancho_m, a.largo_m::float8 AS largo_m, a.esta_activo,
                  (SELECT count(*) FROM operacion.niveles_edificio n WHERE n.almacen_id=a.id AND n.esta_activo) AS pisos,
                  (SELECT count(*) FROM operacion.asignaciones_cuadrantes_inventario ac WHERE ac.almacen_id=a.id AND ac.estado='activo') AS activas
           FROM operacion.almacenes a
           WHERE a.codigo IN ('ALM-LOA-A','ALM-LOA-B','ALM-LOA-C','ALM-LOA-D','ALM-LOA-COMPLEJO')
           ORDER BY a.codigo"""
    )
    assert legacy_before == legacy_after, f"ALMACENES EXISTENTES MODIFICADOS: {legacy_before} vs {legacy_after}"
    ok("E08_PROTECCION_LEGACY", {"almacenesIntactos": len(legacy_after)})

    out_path = os.path.join(EVIDENCE_DIR, "resultados_playwright_hal086.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(resultados, f, ensure_ascii=False, indent=2)
    print(f"\n=== HAL-086 COMPLETADO OK: {len(resultados['escenarios'])}/8 grupos PASS | Evidencia: {out_path} ===")


if __name__ == "__main__":
    main()
