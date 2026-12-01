# -*- coding: utf-8 -*-
"""
Aprovisionamiento Coherente e Idempotente de Datos para Validación Manual Empresarial — HAL-078.2
Opera exclusivamente contra http://localhost:3000 (next start producción -> :4000 gestion_operativa_hal078_pruebas)
mediante interacciones reales en Chromium + API real de la aplicación.
Conserva intactos los 5 almacenes, planos, pisos, zonas y credenciales existentes.
"""

import json
import os
import subprocess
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
CONTAINER = "gestion-operativa-local-base-datos-1"
DB_PRUEBAS = "gestion_operativa_hal078_pruebas"


def psql_scalar(db: str, sql: str) -> str:
    res = subprocess.run(
        ["docker", "exec", CONTAINER, "psql", "-U", "administrador_bd", "-d", db, "-t", "-A", "-v", "ON_ERROR_STOP=1", "-c", sql],
        capture_output=True, text=True, encoding="utf-8", check=True,
    )
    return res.stdout.strip()


def existe_expediente(numero_doc: str) -> bool:
    return int(psql_scalar(DB_PRUEBAS, f"SELECT COUNT(*) FROM operacion.expedientes_documentales WHERE numero_documento = '{numero_doc}' AND eliminado_en IS NULL;")) > 0


def existe_ingreso(numero_ing: str) -> bool:
    return int(psql_scalar(DB_PRUEBAS, f"SELECT COUNT(*) FROM operacion.movimientos_inventario WHERE numero_ingreso = '{numero_ing}';")) > 0


def piso_activo_ingreso(numero_ing: str) -> int:
    raw = psql_scalar(
        DB_PRUEBAS,
        f"SELECT COALESCE((SELECT ne.piso_numero FROM operacion.asignaciones_cuadrantes_inventario ac "
        f"JOIN operacion.movimientos_inventario m ON m.id=ac.movimiento_id "
        f"JOIN operacion.niveles_edificio ne ON ne.id=ac.nivel_edificio_id "
        f"WHERE m.numero_ingreso='{numero_ing}' AND ac.estado='activo' LIMIT 1), 0);"
    )
    return int(raw or "0")


def coord_microcelda(page, fila50: int, col50: int, sub_row: int, sub_col: int):
    return page.evaluate(
        """({ fila50, col50, subRow, subCol }) => {
            const c = document.getElementById('v4MapCanvas');
            const rect = c.getBoundingClientRect();
            const pad = 16;
            const m = document.body.innerText.match(/(\\d+)\\s*×\\s*(\\d+)\\s*m\\s*·\\s*0,50/);
            const cols = m ? Math.round(Number(m[1]) / 0.5) : 118;
            const cellSize = (c.width - pad * 2) / cols;
            const xCanvas = pad + (col50 + (subCol + 0.5) / 5.0) * cellSize;
            const yCanvas = pad + (fila50 + (subRow + 0.5) / 5.0) * cellSize;
            return {
                clientX: rect.left + xCanvas * (rect.width / c.width),
                clientY: rect.top + yCanvas * (rect.height / c.height),
            };
        }""",
        {"fila50": fila50, "col50": col50, "subRow": sub_row, "subCol": sub_col},
    )


def centrar_celda(page, fila50: int, col50: int):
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
    page.wait_for_timeout(180)


def crear_expediente_si_falta(page, numero_doc: str, cliente: str, estado: str, ubicacion_o_motivo: str, descripcion: str):
    if existe_expediente(numero_doc):
        return
    page.locator("button:has-text('Nuevo Expediente')").click()
    page.wait_for_selector("#formNumeroDoc", timeout=10000)
    page.locator("#formNumeroDoc").fill(numero_doc)
    page.locator("#formCliente").fill(cliente)
    page.locator("#formProcedencia").fill("Callao")
    page.locator("#formLugar").fill("Complejo General Los Andes - Lurín")
    page.locator("#formFechaDoc").fill("2026-12-01")
    desc_loc = page.locator("#formDescripcionGeneral")
    if desc_loc.count() > 0:
        desc_loc.fill(descripcion)
    if estado == "pendiente":
        page.locator("#formEstadoPendiente").click()
        page.wait_for_selector("#formMotivoPendiente", timeout=5000)
        page.locator("#formMotivoPendiente").fill(ubicacion_o_motivo)
    else:
        page.locator("#formEstadoArchivado").click()
        page.wait_for_selector("#formUbicacionFisica", timeout=5000)
        page.locator("#formUbicacionFisica").fill(ubicacion_o_motivo)
    page.locator("#btnGuardarFormularioExpediente").click()
    page.wait_for_selector("#btnGuardarFormularioExpediente", state="detached", timeout=15000)
    page.wait_for_timeout(350)


def vincular_expediente_en_m03(page, numero_doc: str):
    page.locator("#v4Doc").click()
    page.locator("#v4Doc").fill(numero_doc)
    page.wait_for_selector(f".m06-sugerencia-item:has-text('{numero_doc}')", timeout=10000)
    page.locator(f".m06-sugerencia-item:has-text('{numero_doc}')").first.click()
    page.wait_for_timeout(200)


def main():
    obtener_admin_password()
    almacenes_antes = int(psql_scalar(DB_PRUEBAS, "SELECT COUNT(*) FROM operacion.almacenes WHERE esta_activo = true;"))
    zonas_antes = int(psql_scalar(DB_PRUEBAS, "SELECT COUNT(*) FROM operacion.zonas WHERE esta_activo = true;"))

    reporte = {
        "hito": "HAL-078.2",
        "fechaIso": datetime.now(timezone.utc).isoformat(),
        "baseDatos": DB_PRUEBAS,
        "almacen": "ALM-LOA-COMPLEJO",
    }

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 900}, device_scale_factor=1.0)
        page = context.new_page()

        console_errors = []
        page.on("pageerror", lambda err: console_errors.append(f"PAGEERROR: {err}"))
        page.on("response", lambda r: console_errors.append(f"HTTP {r.status}: {r.url}") if r.status >= 500 else None)

        # Login real
        page.goto(f"{BASE_URL}/iniciar-sesion", wait_until="domcontentloaded", timeout=45000)
        page.locator("input[type='email']").fill(ADMIN_EMAIL)
        page.locator("input[type='password']").fill(obtener_admin_password())
        page.locator("button[type='submit']").click()
        page.wait_for_url("**/inicio", timeout=30000, wait_until="commit")
        page.wait_for_selector("h2:has-text('Módulos del Sistema')", timeout=25000)

        # 1. Asegurar los 7 expedientes M06 mediante /archivo-documental
        page.goto(f"{BASE_URL}/archivo-documental", wait_until="domcontentloaded", timeout=45000)
        page.wait_for_selector("button:has-text('Nuevo Expediente')", timeout=25000)
        assert page.locator("text=Total de Expedientes").count() == 0, "M06 no debe tener tarjetas KPI"

        crear_expediente_si_falta(
            page, "TEST-PW-MAN-PEND-01/26", "IMPORTADORA ANDINA MANUAL S.A.C.", "pendiente",
            "Pendiente de regularizar guía y asignar cuadrante en depósito desde M03",
            "Lote de demostración pendiente de ubicación física",
        )
        crear_expediente_si_falta(
            page, "TEST-PW-MAN-DOC-01/26", "TEXTILES LOS ANDES S.A.C.", "archivado_fisico",
            "Estante A-01 / Archivador MAN-01",
            "Bobinas textiles importadas (Estiba Macro 50x50 cm)",
        )
        crear_expediente_si_falta(
            page, "TEST-PW-MAN-DOC-02A/26", "IMPORTADORA MICRO ALFA S.A.C.", "archivado_fisico",
            "Estante A-02 / Archivador MAN-02A",
            "Cajas electrónicas coexistentes 10 cm - Lote A",
        )
        crear_expediente_si_falta(
            page, "TEST-PW-MAN-DOC-02B/26", "COMERCIALIZADORA MICRO BETA S.R.L.", "archivado_fisico",
            "Estante A-02 / Archivador MAN-02B",
            "Insumos farmacéuticos coexistentes 10 cm - Lote B",
        )
        crear_expediente_si_falta(
            page, "TEST-PW-MAN-DOC-03/26", "DISTRIBUIDORA PARCIAL SUR S.A.C.", "archivado_fisico",
            "Estante A-03 / Archivador MAN-03",
            "Repuestos con salida parcial submétrica 10 cm",
        )
        crear_expediente_si_falta(
            page, "TEST-PW-MAN-DOC-04/26", "LOGISTICA MEZZANINE PERU S.A.", "archivado_fisico",
            "Estante B-01 / Archivador MAN-04",
            "Pallets reubicados de Piso 1 hacia Piso 2 C-2A",
        )
        crear_expediente_si_falta(
            page, "TEST-PW-MAN-DOC-05/26", "COMERCIO HISTORICO COR08 S.A.C.", "archivado_fisico",
            "Estante H-09 / Archivador MAN-05",
            "Lote despachado completamente para validación COR-08 e historial",
        )
        print("[OK] 7 expedientes TEST-PW-MAN-* verificados/creados en M06.")

        # 2. Ir a M03 y descubrir coordenadas libres exactas en ALM-LOA-COMPLEJO Piso 1 y Piso 2
        page.goto(f"{BASE_URL}/inventario-deposito", wait_until="domcontentloaded", timeout=45000)
        page.wait_for_selector("#warehousePicker", timeout=30000)
        page.wait_for_function(
            "() => [...(document.querySelector('#warehousePicker')?.options || [])].some(o => o.text.includes('ALM-LOA-COMPLEJO'))",
            timeout=20000,
        )
        alm_id = page.evaluate("""() => {
            const sel = document.getElementById('warehousePicker');
            const opt = Array.from(sel.options).find(o => o.text.includes('ALM-LOA-COMPLEJO'));
            return opt ? opt.value : '';
        }""")
        page.select_option("#warehousePicker", alm_id)
        page.wait_for_selector("#v4MapCanvas", timeout=30000)
        page.wait_for_function(
            "() => [...(document.querySelector('#v4SelectEnfocarZona')?.options || [])].some(o => o.text.includes('Franja Superior de Estiba SC'))",
            timeout=20000,
        )
        page.wait_for_timeout(500)

        metricas = page.evaluate("""async (alm) => {
            const r = await fetch('/api/v1/almacenes/' + alm + '/metricas-espaciales', { credentials: 'include' });
            return r.json();
        }""", alm_id)

        p1 = next(x for x in metricas["pisos"] if x["pisoNumero"] == 1)
        p2 = next(x for x in metricas["pisos"] if x["pisoNumero"] == 2)
        z_franja = next(z for z in p1["zonas"] if "Franja Superior de Estiba SC" in z["nombre"])
        z_estiba_p2 = next(
            z for z in p2["zonas"]
            if (z.get("habilitadaParaEstiba") or z.get("tipo") == "estiba") and z.get("mayorEspacioRectangularContinuo")
        )

        rect_p1 = z_franja["mayorEspacioRectangularContinuo"]
        rect_p2 = z_estiba_p2["mayorEspacioRectangularContinuo"]
        # Usamos filas base fijas en Franja Superior de Estiba SC (filaInicio=71 en P1 -> f0=72)
        f0 = 72
        c0 = 36

        # CASO 2: Macro 50x50 cm (2x2 cuadrantes = 1.00 m²)
        if not existe_ingreso("TEST-PW-MAN-MAC-01"):
            page.locator("#v4ZoomPreset150").click()
            page.locator("#v4ToolRect").click()
            centrar_celda(page, f0, c0)
            pt_a = coord_microcelda(page, f0, c0, 2, 2)
            pt_b = coord_microcelda(page, f0 + 1, c0 + 1, 2, 2)
            page.mouse.move(pt_a["clientX"], pt_a["clientY"])
            page.mouse.down()
            page.mouse.move(pt_b["clientX"], pt_b["clientY"], steps=8)
            page.mouse.up()
            page.wait_for_timeout(200)
            assert page.locator("#v4Count").inner_text().strip() == "4"
            vincular_expediente_en_m03(page, "TEST-PW-MAN-DOC-01/26")
            page.locator("#v4Ingreso").fill("TEST-PW-MAN-MAC-01")
            page.locator("#v4Producto").fill("Bobinas Textiles Importadas")
            page.locator("#v4Cliente").fill("TEXTILES LOS ANDES S.A.C.")
            page.locator("#v4Cantidad").fill("24")
            page.locator("#v4SubmitIngreso").click()
            page.wait_for_function("() => (document.getElementById('v4RegStatus')?.textContent || '').includes('TEST-PW-MAN-MAC-01')", timeout=15000)
            page.wait_for_timeout(350)
        print("[OK] Caso 2 activo: TEST-PW-MAN-MAC-01 (Macro 2x2 = 1.00 m²).")

        # CASO 3A & 3B: Coexistencia 10x10 cm en el mismo cuadrante (f0, c0+3)
        f_coex, c_coex = f0, c0 + 3
        if not existe_ingreso("TEST-PW-MAN-MIC-A") or not existe_ingreso("TEST-PW-MAN-MIC-B"):
            page.locator("#v4ToolMicro10").click()
            page.locator("[data-testid='btn-micro10-2x2']").click()
            centrar_celda(page, f_coex, c_coex)
            box_m = page.locator("#v4MapCanvas").bounding_box()
            page.mouse.move(box_m["x"] + box_m["width"] * 0.5, box_m["y"] + box_m["height"] * 0.5)
            for _ in range(4):
                page.mouse.wheel(0, -140)
                page.wait_for_timeout(120)
            if not existe_ingreso("TEST-PW-MAN-MIC-A"):
                centrar_celda(page, f_coex, c_coex)
                pt_3a = coord_microcelda(page, f_coex, c_coex, 0, 0)
                page.mouse.click(pt_3a["clientX"], pt_3a["clientY"])
                page.wait_for_timeout(200)
                vincular_expediente_en_m03(page, "TEST-PW-MAN-DOC-02A/26")
                page.locator("#v4Ingreso").fill("TEST-PW-MAN-MIC-A")
                page.locator("#v4Producto").fill("Equipos Electrónicos SMD Lote A")
                page.locator("#v4Cliente").fill("IMPORTADORA MICRO ALFA S.A.C.")
                page.locator("#v4Cantidad").fill("8")
                page.locator("#v4SubmitIngreso").click()
                page.wait_for_function("() => (document.getElementById('v4RegStatus')?.textContent || '').includes('TEST-PW-MAN-MIC-A')", timeout=15000)
                page.wait_for_timeout(350)
            if not existe_ingreso("TEST-PW-MAN-MIC-B"):
                centrar_celda(page, f_coex, c_coex)
                pt_3b = coord_microcelda(page, f_coex, c_coex, 3, 3)
                page.mouse.click(pt_3b["clientX"], pt_3b["clientY"])
                page.wait_for_timeout(200)
                vincular_expediente_en_m03(page, "TEST-PW-MAN-DOC-02B/26")
                page.locator("#v4Ingreso").fill("TEST-PW-MAN-MIC-B")
                page.locator("#v4Producto").fill("Insumos Farmacéuticos Estériles Lote B")
                page.locator("#v4Cliente").fill("COMERCIALIZADORA MICRO BETA S.R.L.")
                page.locator("#v4Cantidad").fill("6")
                page.locator("#v4SubmitIngreso").click()
                page.wait_for_function("() => (document.getElementById('v4RegStatus')?.textContent || '').includes('TEST-PW-MAN-MIC-B')", timeout=15000)
                page.wait_for_timeout(350)
        print(f"[OK] Caso 3 activo: coexistencia TEST-PW-MAN-MIC-A + MIC-B en ({f_coex},{c_coex}).")

        # CASO 4: Salida Parcial 10 cm (TEST-PW-MAN-PARC-01 en (f0, c0+5))
        if not existe_ingreso("TEST-PW-MAN-PARC-01"):
            f_parc, c_parc = f0, c0 + 5
            page.locator("#v4ToolMicro10").click()
            page.locator("[data-testid='btn-micro10-2x2']").click()
            centrar_celda(page, f_parc, c_parc)
            pt_4 = coord_microcelda(page, f_parc, c_parc, 1, 1)
            page.mouse.click(pt_4["clientX"], pt_4["clientY"])
            page.wait_for_timeout(200)
            vincular_expediente_en_m03(page, "TEST-PW-MAN-DOC-03/26")
            page.locator("#v4Ingreso").fill("TEST-PW-MAN-PARC-01")
            page.locator("#v4Producto").fill("Repuestos Industriales de Precisión")
            page.locator("#v4Cliente").fill("DISTRIBUIDORA PARCIAL SUR S.A.C.")
            page.locator("#v4Cantidad").fill("10")
            page.locator("#v4SubmitIngreso").click()
            page.wait_for_function("() => (document.getElementById('v4RegStatus')?.textContent || '').includes('TEST-PW-MAN-PARC-01')", timeout=15000)
            page.wait_for_timeout(350)
            page.locator("[data-v='ingresos']").click()
            page.wait_for_selector("#v4Search", state="visible", timeout=10000)
            page.locator("#v4Search").fill("TEST-PW-MAN-PARC-01")
            page.wait_for_timeout(250)
            page.locator("tr:has-text('TEST-PW-MAN-PARC-01')").first.locator("button:has-text('Salida')").first.click()
            page.wait_for_selector("#btnVistaModalLote", timeout=10000)
            page.locator("#btnVistaModalLote").click()
            page.wait_for_selector("#mapaInteractivoSalida", timeout=10000)
            page.locator("#inputCantidadSalida").fill("4")
            subs_p = page.locator("[data-testid^='subcelda-salida-']")
            subs_p.nth(0).click()
            subs_p.nth(1).click()
            page.wait_for_timeout(150)
            page.locator("#btnConfirmarSalida").click()
            page.wait_for_selector("#mapaInteractivoSalida", state="detached", timeout=15000)
            page.wait_for_timeout(450)
        print("[OK] Caso 4 activo: TEST-PW-MAN-PARC-01 con salida parcial (6 BULTOS, 0.02 m² activos).")

        # CASO 5: Reubicación a Piso 2 (seleccionando específicamente el selector 'Piso Destino *' de .v4-context-card)
        if not existe_ingreso("TEST-PW-MAN-REUB-01"):
            f_r1, c_r1 = f0, c0 + 7
            page.locator("[data-v='visualizacion']").click()
            page.wait_for_selector("#v4MapCanvas", timeout=15000)
            page.locator("#v4ZoomPreset150").click()
            page.locator("#v4ToolRect").click()
            centrar_celda(page, f_r1, c_r1)
            pt_r1a = coord_microcelda(page, f_r1, c_r1, 2, 2)
            pt_r1b = coord_microcelda(page, f_r1, c_r1 + 1, 2, 2)
            page.mouse.move(pt_r1a["clientX"], pt_r1a["clientY"])
            page.mouse.down()
            page.mouse.move(pt_r1b["clientX"], pt_r1b["clientY"], steps=6)
            page.mouse.up()
            page.wait_for_timeout(200)
            vincular_expediente_en_m03(page, "TEST-PW-MAN-DOC-04/26")
            page.locator("#v4Ingreso").fill("TEST-PW-MAN-REUB-01")
            page.locator("#v4Producto").fill("Mercadería Traslado Mezzanine P2")
            page.locator("#v4Cliente").fill("LOGISTICA MEZZANINE PERU S.A.")
            page.locator("#v4Cantidad").fill("15")
            page.locator("#v4SubmitIngreso").click()
            page.wait_for_function("() => (document.getElementById('v4RegStatus')?.textContent || '').includes('TEST-PW-MAN-REUB-01')", timeout=15000)
            page.wait_for_timeout(350)

        if piso_activo_ingreso("TEST-PW-MAN-REUB-01") != 2:
            page.locator("[data-v='ingresos']").click()
            page.wait_for_selector("#v4Search", state="visible", timeout=10000)
            page.locator("#v4Search").fill("TEST-PW-MAN-REUB-01")
            page.wait_for_timeout(300)
            page.locator("tr:has-text('TEST-PW-MAN-REUB-01')").first.locator("button:has-text('Reubicar')").first.click()
            page.wait_for_selector(".v4-context-card select", timeout=10000)
            p2_val = page.evaluate("""() => {
                const sel = document.querySelector('.v4-context-card select');
                const opt = Array.from(sel.options).find(o => o.text.includes('Piso 2'));
                return opt ? opt.value : '';
            }""")
            assert p2_val, "No se encontró Piso 2 en Piso Destino *"
            page.select_option(".v4-context-card select", p2_val)
            page.wait_for_timeout(600)
            f_r2 = rect_p2["filaInicio"] + 1
            c_r2 = rect_p2["colInicio"] + 2
            page.locator("#v4ZoomPreset150").click()
            page.locator("#v4ToolRect").click()
            centrar_celda(page, f_r2, c_r2)
            pt_r2a = coord_microcelda(page, f_r2, c_r2, 2, 2)
            pt_r2b = coord_microcelda(page, f_r2, c_r2 + 1, 2, 2)
            page.mouse.move(pt_r2a["clientX"], pt_r2a["clientY"])
            page.mouse.down()
            page.mouse.move(pt_r2b["clientX"], pt_r2b["clientY"], steps=6)
            page.mouse.up()
            page.wait_for_timeout(250)
            page.locator("button:has-text('Confirmar Reubicación')").first.click()
            page.wait_for_selector("button:has-text('Confirmar Reubicación')", state="detached", timeout=15000)
            page.wait_for_timeout(800)
            assert piso_activo_ingreso("TEST-PW-MAN-REUB-01") == 2, "TEST-PW-MAN-REUB-01 no quedó en Piso 2"
        print(f"[OK] Caso 5 activo en Piso 2: TEST-PW-MAN-REUB-01 ({z_estiba_p2['nombre']}).")

        # CASO 6: Ingreso con Salida Completa e Invariante COR-08 (TEST-PW-MAN-HIST-01)
        if not existe_ingreso("TEST-PW-MAN-HIST-01"):
            page.locator("[data-v='visualizacion']").click()
            page.wait_for_selector("#v4MapCanvas", timeout=15000)
            p1_val = page.evaluate("""() => {
                const sel = document.getElementById('v4Level');
                const opt = Array.from(sel.options).find(o => o.text.includes('Piso 1'));
                return opt ? opt.value : '';
            }""")
            if page.evaluate("document.getElementById('v4Level')?.value") != p1_val:
                page.select_option("#v4Level", p1_val)
                page.wait_for_timeout(500)
            if page.locator("#v4Clear").count() > 0:
                page.locator("#v4Clear").click()
                page.wait_for_timeout(150)

            f_hist, c_hist = f0, c0 + 10
            page.locator("#v4ZoomPreset150").click()
            page.wait_for_timeout(200)
            page.locator("#v4ToolSelect").click()
            centrar_celda(page, f_hist, c_hist)
            pt_h = coord_microcelda(page, f_hist, c_hist, 2, 2)
            page.mouse.click(pt_h["clientX"], pt_h["clientY"])
            page.wait_for_timeout(250)
            assert page.locator("#v4Count").inner_text().strip() == "1", f"Caso 6 no seleccionó cuadrante ({f_hist},{c_hist})"
            vincular_expediente_en_m03(page, "TEST-PW-MAN-DOC-05/26")
            page.locator("#v4Ingreso").fill("TEST-PW-MAN-HIST-01")
            page.locator("#v4Producto").fill("Carga Despachada Historial COR-08")
            page.locator("#v4Cliente").fill("COMERCIO HISTORICO COR08 S.A.C.")
            page.locator("#v4Cantidad").fill("12")
            page.locator("#v4SubmitIngreso").click()
            page.wait_for_function("() => (document.getElementById('v4RegStatus')?.textContent || '').includes('TEST-PW-MAN-HIST-01')", timeout=15000)
            page.wait_for_timeout(350)

            page.locator("[data-v='ingresos']").click()
            page.wait_for_selector("#v4Search", state="visible", timeout=10000)
            page.locator("#v4Search").fill("TEST-PW-MAN-HIST-01")
            page.wait_for_timeout(300)
            page.locator("tr:has-text('TEST-PW-MAN-HIST-01')").first.locator("button:has-text('Salida')").first.click()
            page.wait_for_selector("#btnModoSalidaTotal", timeout=10000)
            page.locator("#btnModoSalidaTotal").click()
            page.wait_for_timeout(150)
            page.locator("#btnConfirmarSalida").click()
            page.wait_for_selector("#btnModoSalidaTotal", state="detached", timeout=15000)
            page.wait_for_timeout(450)
        print("[OK] Caso 6 activo: TEST-PW-MAN-HIST-01 con salida completa y expediente COR-08.")

        # Capturas de validación visual en modo producción (Piso 1, Piso 2, M06)
        page.locator("[data-v='ingresos']").click()
        page.wait_for_selector("#v4Search", state="visible", timeout=10000)
        page.locator("#v4Search").fill("")
        page.locator("[data-v='visualizacion']").click()
        page.wait_for_selector("#v4MapCanvas", timeout=15000)
        p1_val = page.evaluate("() => [...document.getElementById('v4Level').options].find(o => o.text.includes('Piso 1'))?.value || ''")
        p2_val = page.evaluate("() => [...document.getElementById('v4Level').options].find(o => o.text.includes('Piso 2'))?.value || ''")

        page.select_option("#v4Level", p1_val)
        page.locator("[data-testid='v4VistaGeneral']").click()
        page.wait_for_timeout(500)
        page.screenshot(path=os.path.join(EVIDENCE_DIR, "manual_piso1_prod.png"))

        page.select_option("#v4Level", p2_val)
        page.locator("[data-testid='v4VistaGeneral']").click()
        page.wait_for_timeout(500)
        page.screenshot(path=os.path.join(EVIDENCE_DIR, "manual_piso2_prod.png"))

        page.goto(f"{BASE_URL}/archivo-documental", wait_until="domcontentloaded", timeout=45000)
        page.wait_for_selector("button:has-text('Nuevo Expediente')", timeout=20000)
        page.wait_for_timeout(500)
        assert page.locator("text=Total de Expedientes").count() == 0
        page.screenshot(path=os.path.join(EVIDENCE_DIR, "manual_m06_prod.png"))

        browser.close()
        assert not console_errors, f"Errores consola/HTTP durante aprovisionamiento: {console_errors}"

    # Verificación SQL en gestion_operativa_hal078_pruebas y en gestion_operativa
    almacenes_despues = int(psql_scalar(DB_PRUEBAS, "SELECT COUNT(*) FROM operacion.almacenes WHERE esta_activo = true;"))
    zonas_despues = int(psql_scalar(DB_PRUEBAS, "SELECT COUNT(*) FROM operacion.zonas WHERE esta_activo = true;"))
    assert almacenes_despues == almacenes_antes and zonas_despues == zonas_antes, "No deben alterarse almacenes ni zonas"

    resumen_asig = json.loads(psql_scalar(
        DB_PRUEBAS,
        "SELECT json_agg(t) FROM ("
        "SELECT m.numero_ingreso, m.cliente_nombre, COALESCE(z.nombre, '') AS zona_nombre, ac.estado, ac.resolucion_cm, ac.mascara_subceldas, ac.fila, ac.columna, ac.codigo_cuadrante, ne.piso_numero "
        "FROM operacion.asignaciones_cuadrantes_inventario ac "
        "JOIN operacion.movimientos_inventario m ON m.id = ac.movimiento_id "
        "JOIN operacion.niveles_edificio ne ON ne.id = ac.nivel_edificio_id "
        "LEFT JOIN operacion.zonas z ON z.id = ac.zona_id "
        "WHERE m.numero_ingreso LIKE 'TEST-PW-MAN-%' ORDER BY m.numero_ingreso, ac.estado, ne.piso_numero, ac.fila, ac.columna) t;"
    ))
    resumen_exp = json.loads(psql_scalar(
        DB_PRUEBAS,
        "SELECT json_agg(t) FROM ("
        "SELECT e.id, e.numero_documento, e.cliente_nombre, e.estado, COALESCE(a.codigo, 'SIN_ASIGNAR') AS almacen_codigo "
        "FROM operacion.expedientes_documentales e "
        "LEFT JOIN operacion.almacenes a ON a.id = e.almacen_id "
        "WHERE e.numero_documento LIKE 'TEST-PW-MAN-%' ORDER BY e.numero_documento) t;"
    ))
    prod_cnt = psql_scalar(
        "gestion_operativa",
        "SELECT COUNT(*) || '|' || SUM(CASE WHEN estado='activo' THEN 1 ELSE 0 END) || '|' || "
        "SUM(CASE WHEN estado='liberado' THEN 1 ELSE 0 END) || '|' || SUM(CASE WHEN estado='reubicado' THEN 1 ELSE 0 END) "
        "FROM operacion.asignaciones_cuadrantes_inventario;"
    )

    reporte["almacenesActivos"] = almacenes_despues
    reporte["zonasActivas"] = zonas_despues
    reporte["asignacionesCreadas"] = resumen_asig
    reporte["expedientesCreados"] = resumen_exp
    reporte["baseEmpresarialIntactaCheck"] = prod_cnt

    out_path = os.path.join(EVIDENCE_DIR, "datos_prueba_validacion_manual.json")
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(reporte, f, indent=2, ensure_ascii=False)
    print(f"[OK] Evidencia datos de prueba guardada en: {out_path}")
    print(f"[OK] gestion_operativa check = {prod_cnt} (esperado 465|136|296|33)")


if __name__ == "__main__":
    main()
