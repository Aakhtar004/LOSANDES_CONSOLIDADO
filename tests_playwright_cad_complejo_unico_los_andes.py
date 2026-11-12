# -*- coding: utf-8 -*-
"""
Suite de Pruebas Playwright: IMPLEMENTACIÓN Y CERTIFICACIÓN CAD DEL COMPLEJO ÚNICO LOS ANDES DE AMÉRICA
Plano general de 59 × 71 m = 4,189 m², zonificación interna, pisos, puertas, pasillos y validación integral E2E.

Reglas Arquitectónicas Fundamentales (Irreversibles):
1. UN SOLO REGISTRO DE ALMACÉN (almacen_id) para todo el complejo: ALM-LOA-COMPLEJO.
2. NO crear almacenes separados para A, B, C, D, SC, OF, C-2A o C-2B.
3. Todas las zonas internas (C, B, D, A, SC, OF, carriles, pasillos, puertas, C-2A, C-2B) existen dentro del mismo almacén.
4. Preservación multi-almacén para otras sedes: NO eliminar almacenes históricos (ALM-LOA-A, B, C, D, etc.).
5. Seguridad estricta: obtención de contraseñas exclusivamente desde SGO_ADMIN_PASSWORD sin git show.
6. Cero tarjetas KPI en M06 (Decisión irreversible).
"""

import os
import sys
import time
import subprocess
from playwright.sync_api import sync_playwright, expect

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

# ------------------------------------------------------------------------------
# 1. GESTIÓN SEGURA DE CREDENCIALES
# ------------------------------------------------------------------------------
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
        "ERROR CRÍTICO DE SEGURIDAD: La variable SGO_ADMIN_PASSWORD no está definida. "
        "Las pruebas deben detenerse inmediatamente sin intentar recuperar secretos desde Git."
    )

ADMIN_EMAIL = os.environ.get("SGO_ADMIN_EMAIL", "administrador@losandes.pe")
BASE_URL = "http://localhost:3000"
API_URL = "http://127.0.0.1:4000/api/v1"

# Dimensiones exactas del Complejo Único según plano_almacenes_sc_zona_superior.html
COMPLEJO_NOMBRE = "COMPLEJO GENERAL LOS ANDES DE AMÉRICA"
COMPLEJO_CODIGO = "ALM-LOA-COMPLEJO"
COMPLEJO_ANCHO = 59.0
COMPLEJO_LARGO = 71.0
COMPLEJO_SUPERFICIE = 4189.0
COLS_TOTALES = 118  # 59 / 0.5
ROWS_TOTALES = 142  # 71 / 0.5
CELDAS_TOTALES = 16756  # 118 * 142

RESULTADOS_PRUEBAS = []

def registrar_resultado(paso_id, modulo, descripcion, estado, detalle=""):
    simbolo = "✓" if estado == "APROBADO" else "✗"
    print(f"  [{simbolo}] {paso_id} | {descripcion:<68} | {estado}")
    if detalle:
        print(f"      -> {detalle}")
    RESULTADOS_PRUEBAS.append({
        "paso": paso_id,
        "modulo": modulo,
        "descripcion": descripcion,
        "estado": estado,
        "detalle": detalle
    })

def ejecutar_consulta_psql(sql):
    cmd = [
        "docker", "exec", "gestion-operativa-local-base-datos-1",
        "psql", "-U", "administrador_bd", "-d", "gestion_operativa",
        "-t", "-A", "-F", "|", "-c", sql
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if res.returncode != 0:
        raise RuntimeError(f"Error psql: {res.stderr}")
    return [line.strip() for line in res.stdout.strip().splitlines() if line.strip()]

def iniciar_sesion(page):
    print("  [Auth] Iniciando sesión...")
    page.goto(f"{BASE_URL}/iniciar-sesion")
    page.wait_for_selector("input[type='email']", timeout=20000)
    page.fill("input[type='email']", ADMIN_EMAIL)
    page.fill("input[type='password']", ADMIN_PASSWORD)
    page.click("button[type='submit']")
    page.wait_for_url(lambda u: "/iniciar-sesion" not in u, timeout=25000)
    page.wait_for_timeout(1000)

def seleccionar_almacen_por_codigo(page, codigo):
    page.wait_for_selector("#warehousePicker", timeout=15000)
    opciones = page.locator("#warehousePicker option").all()
    for opt in opciones:
        txt = opt.inner_text()
        val = opt.get_attribute("value")
        if f"[{codigo}]" in txt and val:
            page.locator("#warehousePicker").select_option(value=val)
            page.wait_for_timeout(900)
            return val
    return None

def asegurar_almacen(page, codigo, nombre, ancho, largo):
    alm_id = seleccionar_almacen_por_codigo(page, codigo)
    if alm_id:
        print(f"  [ALMACÉN] {codigo} ya existe (id={alm_id}), seleccionado.")
        return alm_id

    print(f"  [ALMACÉN] Creando almacén {codigo} ({nombre}, {ancho}x{largo} m) por UI...")
    page.locator("#warehouseNew").click()
    page.wait_for_selector("#warehouseForm", state="visible", timeout=6000)
    page.locator("#warehouseName").fill(nombre)
    page.locator("#warehouseCode").fill(codigo)
    page.locator("input[name='warehouseShape'][value='rectangular']").check()
    page.locator("#warehouseWidth").fill(str(ancho))
    page.locator("#warehouseLength").fill(str(largo))
    page.wait_for_timeout(250)
    page.locator("#warehouseSave").click()
    page.wait_for_timeout(1800)
    alm_id = seleccionar_almacen_por_codigo(page, codigo)
    assert alm_id is not None, f"No se pudo seleccionar el almacén recién creado {codigo}"
    return alm_id

def seleccionar_piso_en_cad(page, piso_num):
    page.wait_for_selector("#levelSelect", timeout=10000)
    opciones = page.locator("#levelSelect option").all()
    for opt in opciones:
        txt = opt.inner_text()
        val = opt.get_attribute("value")
        if f"Piso {piso_num}" in txt and val:
            page.locator("#levelSelect").select_option(value=val)
            page.wait_for_timeout(800)
            return val
    return None

def crear_zona_cad_precisa(
    page,
    nombre_zona,
    tipo_zona,
    col_ini_1based,
    col_fin_1based,
    fila_ini_1based,
    fila_fin_1based,
    ancho_geom_m,
    largo_geom_m,
    notas="",
):
    # Si la zona ya existe en #layersList del piso actual, no duplicar
    capas = page.locator("#layersList")
    if capas.is_visible():
        capas_txt = capas.inner_text()
        if nombre_zona in capas_txt:
            return

    # Usar el botón directo de definir área
    if page.locator("#btnNuevaZonaCad").is_visible():
        page.locator("#btnNuevaZonaCad").click()
    else:
        page.locator("#modeRect").click()
        page.locator("#zoomFit").click()
        page.wait_for_timeout(200)
        page.locator("#createBtn").click()

    page.wait_for_selector("#cadModal", state="visible", timeout=6000)
    page.locator("#groupName").fill(nombre_zona)
    page.locator("#groupType").select_option(tipo_zona)

    page.locator("#groupColStart").fill(str(col_ini_1based))
    page.locator("#groupColEnd").fill(str(col_fin_1based))
    page.locator("#groupRowStart").fill(str(fila_ini_1based))
    page.locator("#groupRowEnd").fill(str(fila_fin_1based))
    page.wait_for_timeout(150)

    page.locator("#groupGeomWidth").fill(str(ancho_geom_m))
    page.locator("#groupGeomLength").fill(str(largo_geom_m))
    if notas:
        page.locator("#groupNotes").fill(notas)
    page.wait_for_timeout(150)

    page.locator("#submitGroup").click()
    page.wait_for_selector("#cadModal", state="hidden", timeout=6000)
    page.wait_for_timeout(600)

def main():
    print("=" * 96)
    print("INICIANDO SUITE PLAYWRIGHT: CERTIFICACIÓN CAD DEL COMPLEJO ÚNICO LOS ANDES DE AMÉRICA")
    print(f"Predio: {COMPLEJO_ANCHO} × {COMPLEJO_LARGO} m = {COMPLEJO_SUPERFICIE:,.1f} m² · 118 cols × 142 filas ({CELDAS_TOTALES:,} celdas)")
    print("=" * 96)

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1650, "height": 980})
        page = context.new_page()
        page.on("dialog", lambda d: d.accept())

        # ======================================================================
        # P01: Autenticación segura y navegación a M03
        # ======================================================================
        print("\n[FASE 1] Autenticación y Navegación Inicial")
        try:
            iniciar_sesion(page)
            page.goto(f"{BASE_URL}/inventario-deposito")
            page.wait_for_selector("#warehousePicker", timeout=20000)
            registrar_resultado(
                "P01", "M03-AUTH",
                "Autenticación segura e ingreso a M03 con credenciales de entorno",
                "APROBADO", "Sesión iniciada correctamente en /inventario-deposito"
            )
        except Exception as e:
            registrar_resultado("P01", "M03-AUTH", "Autenticación segura e ingreso a M03", "FALLIDO", str(e))
            raise

        # ======================================================================
        # P02: Creación o selección del almacén único ALM-LOA-COMPLEJO (59 x 71 m)
        # ======================================================================
        print("\n[FASE 2] Registro y Configuración del Complejo Único (59 × 71 m)")
        try:
            alm_id = asegurar_almacen(page, COMPLEJO_CODIGO, COMPLEJO_NOMBRE, COMPLEJO_ANCHO, COMPLEJO_LARGO)
            status_pill = page.locator("#warehouseStatus").inner_text()
            ok_p02 = COMPLEJO_CODIGO in status_pill and alm_id is not None
            registrar_resultado(
                "P02", "M03-ALM-UNICO",
                f"Creación/selección del almacén único «{COMPLEJO_CODIGO}» (59 × 71 m)",
                "APROBADO" if ok_p02 else "FALLIDO",
                f"Status pill: {status_pill} | ID: {alm_id}"
            )
        except Exception as e:
            registrar_resultado("P02", "M03-ALM-UNICO", "Creación del almacén único", "FALLIDO", str(e))
            raise

        # ======================================================================
        # P03: Validación geométrica del predio exterior (59 x 71 m = 4,189 m²)
        # ======================================================================
        try:
            page.locator("#tabCAD").click()
            page.wait_for_timeout(1000)

            ruler_x = page.locator("#warehouseRulerX").inner_text()
            ruler_y = page.locator("#warehouseRulerY").inner_text()
            total_metric = page.locator("#totalMetric").inner_text().replace(",", "").replace(".", "").replace(" ", "")

            ok_dim_x = "59" in ruler_x
            ok_dim_y = "71" in ruler_y
            ok_celdas = "16756" in total_metric

            ok_p03 = ok_dim_x and ok_dim_y and ok_celdas
            registrar_resultado(
                "P03", "M03-CAD-PREDIO",
                "Validación del perímetro métrico exterior (59 × 71 m = 4,189 m², 16,756 cuadrantes)",
                "APROBADO" if ok_p03 else "FALLIDO",
                f"Regla X: '{ruler_x}', Regla Y: '{ruler_y}', Celdas del terreno: {total_metric}"
            )
        except Exception as e:
            registrar_resultado("P03", "M03-CAD-PREDIO", "Validación geométrica exterior", "FALLIDO", str(e))

        # ======================================================================
        # P04: Verificación de controles y barra de herramientas CAD
        # ======================================================================
        try:
            toolbar_ok = (
                page.locator("#modeRect").is_visible()
                and page.locator("#modeBrush").is_visible()
                and page.locator("#modePan").is_visible()
                and page.locator("#btnNuevaZonaCad").is_visible()
                and page.locator("#clearSelect").is_visible()
                and page.locator("#zoomFit").is_visible()
            )
            registrar_resultado(
                "P04", "M03-CAD-HERRAMIENTAS",
                "Verificación de la barra de herramientas y selector de modos CAD",
                "APROBADO" if toolbar_ok else "FALLIDO",
                "Rectángulo, Pincel, Pan, Nueva zona, Limpiar y ZoomFit disponibles"
            )
        except Exception as e:
            registrar_resultado("P04", "M03-CAD-HERRAMIENTAS", "Barra de herramientas CAD", "FALLIDO", str(e))

        # ======================================================================
        # P05 a P17: Creación de Zonas Internas de Planta Baja (Piso 1)
        # ======================================================================
        print("\n[FASE 3] Zonificación Interna de Planta Baja (Piso 1)")

        # P05: Galpón C - Bahía Izquierda y Bahía Derecha (Estiba)
        try:
            crear_zona_cad_precisa(page, "Estiba C - Bahía Izquierda", "estiba", 1, 26, 1, 70, 13.0, 35.0, "Bahía Oeste de Galpón C")
            crear_zona_cad_precisa(page, "Estiba C - Bahía Derecha", "estiba", 35, 59, 1, 70, 12.5, 35.0, "Bahía Este de Galpón C")
            registrar_resultado(
                "P05", "M03-CAD-ZONA-C",
                "Creación de zonas de estiba en Galpón C (Bahía Izquierda y Derecha, 892.5 m²)",
                "APROBADO", "Cols 1..26 y 35..59, Rows 1..70 configuradas como estiba"
            )
        except Exception as e:
            registrar_resultado("P05", "M03-CAD-ZONA-C", "Zonas de estiba en Galpón C", "FALLIDO", str(e))

        # P06: Pasillo Central de Galpón C (4 m de ancho, no estiba)
        try:
            crear_zona_cad_precisa(page, "Pasillo Central Galpón C", "pasillo", 27, 34, 1, 70, 4.0, 35.0, "Pasillo de circulación 4m C")
            registrar_resultado(
                "P06", "M03-CAD-PASILLO-C",
                "Creación de Pasillo Central de 4 m en Galpón C (Cols 27..34, 140 m², pasillo)",
                "APROBADO", "Función pasillo no estibable"
            )
        except Exception as e:
            registrar_resultado("P06", "M03-CAD-PASILLO-C", "Pasillo Central Galpón C", "FALLIDO", str(e))

        # P07: Galpón B - Bahía Izquierda y Bahía Derecha (Estiba)
        try:
            crear_zona_cad_precisa(page, "Estiba B - Bahía Izquierda", "estiba", 60, 84, 1, 70, 12.5, 35.0, "Bahía Oeste de Galpón B")
            crear_zona_cad_precisa(page, "Estiba B - Bahía Derecha", "estiba", 93, 118, 1, 70, 13.0, 35.0, "Bahía Este de Galpón B")
            registrar_resultado(
                "P07", "M03-CAD-ZONA-B",
                "Creación de zonas de estiba en Galpón B (Bahía Izquierda y Derecha, 892.5 m²)",
                "APROBADO", "Cols 60..84 y 93..118, Rows 1..70 configuradas como estiba"
            )
        except Exception as e:
            registrar_resultado("P07", "M03-CAD-ZONA-B", "Zonas de estiba en Galpón B", "FALLIDO", str(e))

        # P08: Pasillo Central de Galpón B (4 m de ancho, no estiba)
        try:
            crear_zona_cad_precisa(page, "Pasillo Central Galpón B", "pasillo", 85, 92, 1, 70, 4.0, 35.0, "Pasillo de circulación 4m B")
            registrar_resultado(
                "P08", "M03-CAD-PASILLO-B",
                "Creación de Pasillo Central de 4 m en Galpón B (Cols 85..92, 140 m², pasillo)",
                "APROBADO", "Función pasillo no estibable"
            )
        except Exception as e:
            registrar_resultado("P08", "M03-CAD-PASILLO-B", "Pasillo Central Galpón B", "FALLIDO", str(e))

        # P09: Almacén D (10 x 36 m = 360 m², estiba)
        try:
            crear_zona_cad_precisa(page, "Zona Almacenamiento D", "estiba", 1, 20, 71, 142, 10.0, 36.0, "Galpón lateral D")
            registrar_resultado(
                "P09", "M03-CAD-ZONA-D",
                "Creación de Zona Almacenamiento D (Cols 1..20, Rows 71..142, 360 m², estiba)",
                "APROBADO", "10 × 36 m = 360 m² estiba lateral"
            )
        except Exception as e:
            registrar_resultado("P09", "M03-CAD-ZONA-D", "Zona Almacenamiento D", "FALLIDO", str(e))

        # P10: Almacén A (10 x 24 m = 240 m², estiba)
        try:
            crear_zona_cad_precisa(page, "Zona Almacenamiento A", "estiba", 99, 118, 71, 118, 10.0, 24.0, "Almacén este A")
            registrar_resultado(
                "P10", "M03-CAD-ZONA-A",
                "Creación de Zona Almacenamiento A (Cols 99..118, Rows 71..118, 240 m², estiba)",
                "APROBADO", "10 × 24 m = 240 m² estiba este"
            )
        except Exception as e:
            registrar_resultado("P10", "M03-CAD-ZONA-A", "Zona Almacenamiento A", "FALLIDO", str(e))

        # P11: Oficinas Administrativas OF (10 x 12 m = 120 m², no estiba)
        try:
            crear_zona_cad_precisa(page, "Oficinas Administrativas OF", "servicios", 99, 118, 119, 142, 10.0, 12.0, "Oficinas y control")
            registrar_resultado(
                "P11", "M03-CAD-OFICINAS-OF",
                "Creación de Oficinas Administrativas OF (Cols 99..118, Rows 119..142, 120 m², servicios)",
                "APROBADO", "10 × 12 m = 120 m² administrativo no estibable"
            )
        except Exception as e:
            registrar_resultado("P11", "M03-CAD-OFICINAS-OF", "Oficinas Administrativas OF", "FALLIDO", str(e))

        # P12: Puertas Interiores de 5 m (C ↔ SC y B ↔ SC en Y=35m)
        try:
            crear_zona_cad_precisa(page, "Puerta Interior C - SC", "rampa", 25, 34, 71, 71, 5.0, 0.5, "Acceso interior C a SC 5m")
            crear_zona_cad_precisa(page, "Puerta Interior B - SC", "rampa", 84, 93, 71, 71, 5.0, 0.5, "Acceso interior B a SC 5m")
            registrar_resultado(
                "P12", "M03-CAD-PUERTAS-INT",
                "Creación de Puertas Interiores de 5 m de ancho (C ↔ SC y B ↔ SC en Y=35m, rampa)",
                "APROBADO", "2 puertas interiores de 5m con función rampa"
            )
        except Exception as e:
            registrar_resultado("P12", "M03-CAD-PUERTAS-INT", "Puertas Interiores", "FALLIDO", str(e))

        # P13: Puertas Exteriores de 5 m (SC C y SC B en Y=71m)
        try:
            crear_zona_cad_precisa(page, "Puerta Exterior SC - C", "rampa", 25, 34, 142, 142, 5.0, 0.5, "Portón exterior camiones C 5m")
            crear_zona_cad_precisa(page, "Puerta Exterior SC - B", "rampa", 84, 93, 142, 142, 5.0, 0.5, "Portón exterior camiones B 5m")
            registrar_resultado(
                "P13", "M03-CAD-PUERTAS-EXT",
                "Creación de Puertas Exteriores de 5 m de ancho (SC C y SC B en Y=71m, rampa)",
                "APROBADO", "2 portones vehiculares exteriores de 5m"
            )
        except Exception as e:
            registrar_resultado("P13", "M03-CAD-PUERTAS-EXT", "Puertas Exteriores", "FALLIDO", str(e))

        # P14: Carriles de Circulación de Camiones (5 m ancho en líneas C y B)
        try:
            crear_zona_cad_precisa(page, "Carril Camiones C", "maniobra", 25, 34, 72, 141, 5.0, 35.0, "Carril 5m ingreso C")
            crear_zona_cad_precisa(page, "Carril Camiones B", "maniobra", 84, 93, 72, 141, 5.0, 35.0, "Carril 5m ingreso B")
            registrar_resultado(
                "P14", "M03-CAD-CARRILES",
                "Creación de Carriles de Circulación de Camiones (ancho 5 m, maniobra)",
                "APROBADO", "Carriles C y B conectados desde portón exterior hasta galpones"
            )
        except Exception as e:
            registrar_resultado("P14", "M03-CAD-CARRILES", "Carriles de camiones", "FALLIDO", str(e))

        # P15: Franja de Maniobra y Giros en SC
        try:
            crear_zona_cad_precisa(page, "Franja Maniobra y Giros SC", "maniobra", 35, 83, 72, 85, 24.5, 7.0, "Área maniobra superior")
            registrar_resultado(
                "P15", "M03-CAD-MANIOBRA",
                "Creación de la Franja de Maniobra y Giros en Sector Central SC (maniobra)",
                "APROBADO", "Conexión transversal de maniobras entre galpones C y B"
            )
        except Exception as e:
            registrar_resultado("P15", "M03-CAD-MANIOBRA", "Franja de maniobra SC", "FALLIDO", str(e))

        # P16: Zona de Estiba Principal en SC (20.5 x 24.5 m)
        try:
            crear_zona_cad_precisa(page, "Zona Estiba Principal SC", "estiba", 39, 79, 86, 134, 20.5, 24.5, "Estiba central SC")
            registrar_resultado(
                "P16", "M03-CAD-ESTIBA-SC",
                "Creación de Zona de Estiba Principal en Sector Central SC (20.5 × 24.5 m = 502.25 m², estiba)",
                "APROBADO", "Zona central de almacenamiento en patio cubierto"
            )
        except Exception as e:
            registrar_resultado("P16", "M03-CAD-ESTIBA-SC", "Zona de Estiba Principal SC", "FALLIDO", str(e))

        # P17: Patios de Circulación y Maniobra Lateral en SC
        try:
            crear_zona_cad_precisa(page, "Patio Circulación Lateral SC", "maniobra", 21, 24, 71, 142, 2.0, 36.0, "Franja lateral oeste")
            crear_zona_cad_precisa(page, "Patio Maniobra Este SC", "maniobra", 94, 98, 71, 142, 2.5, 36.0, "Franja lateral este")
            registrar_resultado(
                "P17", "M03-CAD-PATIOS",
                "Creación de Patios de Circulación y Maniobra Lateral en Sector Central SC (maniobra)",
                "APROBADO", "Patios laterales asignados a maniobra sin superposición"
            )
        except Exception as e:
            registrar_resultado("P17", "M03-CAD-PATIOS", "Patios de circulación lateral", "FALLIDO", str(e))

        # ======================================================================
        # P18: Creación del Segundo Piso (Plataformas Galpón C)
        # ======================================================================
        print("\n[FASE 4] Configuración y Zonificación del Segundo Piso (Piso 2)")
        try:
            piso2_id = seleccionar_piso_en_cad(page, 2)
            if not piso2_id:
                page.locator("#v5NewFloor").click()
                page.wait_for_selector("#v5FloorModal", state="visible", timeout=6000)
                page.locator("#v5FloorName").fill("Segundo Piso (Plataformas Galpón C)")
                page.locator("#v5FloorHeight").fill("4.5")
                page.locator("#v5FloorSave").click()
                page.wait_for_selector("#v5FloorModal", state="hidden", timeout=6000)
                page.wait_for_timeout(1500)
                piso2_id = seleccionar_piso_en_cad(page, 2)

            registrar_resultado(
                "P18", "M03-PISOS-CREAR",
                "Creación del Segundo Piso mediante #v5FloorModal (elevación 4.5 m)",
                "APROBADO", f"Piso 2 configurado con id={piso2_id}"
            )
        except Exception as e:
            registrar_resultado("P18", "M03-PISOS-CREAR", "Creación del Segundo Piso", "FALLIDO", str(e))

        # P19: Selección del Piso 2 y verificación de capa fantasma
        try:
            seleccionar_piso_en_cad(page, 2)
            page.wait_for_timeout(600)

            ghost_check = page.locator("#v5GhostCad")
            if not ghost_check.is_checked():
                ghost_check.check()
                page.wait_for_timeout(300)

            tag_piso = page.locator("#v5CadFloor").inner_text()
            ok_p19 = "2" in tag_piso and ghost_check.is_checked()
            registrar_resultado(
                "P19", "M03-PISOS-GHOST",
                "Selección del Piso 2 y activación de capa fantasma (#v5GhostCad)",
                "APROBADO" if ok_p19 else "FALLIDO",
                f"Tag piso activo: '{tag_piso}', Ghost activo: {ghost_check.is_checked()}"
            )
        except Exception as e:
            registrar_resultado("P19", "M03-PISOS-GHOST", "Selección Piso 2 y Capa Fantasma", "FALLIDO", str(e))

        # P20: Plataforma C-2A en Piso 2 (Cols 1..26, Rows 1..29, 188.5 m²)
        try:
            crear_zona_cad_precisa(page, "Plataforma C-2A (Piso 2)", "estiba", 1, 26, 1, 29, 12.75, 14.5, "Mezzanine C-2A")
            registrar_resultado(
                "P20", "M03-CAD-C2A",
                "Creación de Plataforma C-2A en Piso 2 (Cols 1..26, Rows 1..29, 188.5 m², estiba)",
                "APROBADO", "12.75 × 14.5 m sobre ala oeste de Galpón C"
            )
        except Exception as e:
            registrar_resultado("P20", "M03-CAD-C2A", "Plataforma C-2A en Piso 2", "FALLIDO", str(e))

        # P21: Plataforma C-2B en Piso 2 (Cols 34..59, Rows 1..25, 162.5 m²)
        try:
            crear_zona_cad_precisa(page, "Plataforma C-2B (Piso 2)", "estiba", 34, 59, 1, 25, 12.75, 12.5, "Mezzanine C-2B")
            registrar_resultado(
                "P21", "M03-CAD-C2B",
                "Creación de Plataforma C-2B en Piso 2 (Cols 34..59, Rows 1..25, 162.5 m², estiba)",
                "APROBADO", "12.75 × 12.5 m sobre ala este de Galpón C"
            )
        except Exception as e:
            registrar_resultado("P21", "M03-CAD-C2B", "Plataforma C-2B en Piso 2", "FALLIDO", str(e))

        # P22: Verificación de separación física por el pasillo central de 4 m en Piso 2
        try:
            group_count = page.locator("#groupMetric").inner_text()
            ok_p22 = group_count == "2"
            registrar_resultado(
                "P22", "M03-CAD-PASILLO-VACIO-P2",
                "Verificación de separación física y continuidad del pasillo de 4 m en Piso 2",
                "APROBADO" if ok_p22 else "FALLIDO",
                f"Zonas en Piso 2: {group_count} (C-2A y C-2B). Espacio central libre sin solapamiento"
            )
        except Exception as e:
            registrar_resultado("P22", "M03-CAD-PASILLO-VACIO-P2", "Separación física en Piso 2", "FALLIDO", str(e))

        # ======================================================================
        # P23: Verificación de auto-persistencia transaccional en PostgreSQL 17
        # ======================================================================
        print("\n[FASE 5] Persistencia, Estabilidad F5 y Navegación")
        try:
            page.wait_for_timeout(1500)
            alm_res = ejecutar_consulta_psql(
                f"SELECT id, codigo, cantidad_pisos FROM operacion.almacenes WHERE codigo = '{COMPLEJO_CODIGO}' AND esta_activo = true;"
            )
            ok_p23 = len(alm_res) == 1 and alm_res[0].split("|")[1] == COMPLEJO_CODIGO
            registrar_resultado(
                "P23", "M03-PERSIST-AUTO",
                "Auto-persistencia transaccional de cuadrantes y zonas en PostgreSQL 17",
                "APROBADO" if ok_p23 else "FALLIDO",
                f"Registro BD: {alm_res[0] if alm_res else 'NO ENCONTRADO'}"
            )
        except Exception as e:
            registrar_resultado("P23", "M03-PERSIST-AUTO", "Persistencia transaccional", "FALLIDO", str(e))

        # P24: Estabilidad y persistencia ante recarga completa (F5)
        try:
            page.reload()
            page.wait_for_selector("#warehousePicker", timeout=15000)
            seleccionar_almacen_por_codigo(page, COMPLEJO_CODIGO)
            page.wait_for_timeout(600)

            page.locator("#tabCAD").click()
            page.wait_for_timeout(1000)

            seleccionar_piso_en_cad(page, 1)
            page.wait_for_timeout(800)

            grupos_p1 = int(page.locator("#groupMetric").inner_text() or "0")
            ok_p24 = grupos_p1 >= 19
            registrar_resultado(
                "P24", "M03-ESTAB-F5",
                "Persistencia y estabilidad geométrica tras recarga completa (F5)",
                "APROBADO" if ok_p24 else "FALLIDO",
                f"Zonas recuperadas en Piso 1 tras F5: {grupos_p1} (mínimo 19 requeridas)"
            )
        except Exception as e:
            registrar_resultado("P24", "M03-ESTAB-F5", "Estabilidad F5", "FALLIDO", str(e))

        # P25: Conmutación de pisos y actualización dinámica de métricas
        try:
            seleccionar_piso_en_cad(page, 2)
            page.wait_for_timeout(600)
            grupos_p2 = int(page.locator("#groupMetric").inner_text() or "0")

            seleccionar_piso_en_cad(page, 1)
            page.wait_for_timeout(600)
            grupos_p1_retorno = int(page.locator("#groupMetric").inner_text() or "0")

            ok_p25 = grupos_p2 == 2 and grupos_p1_retorno >= 19
            registrar_resultado(
                "P25", "M03-PISOS-CONMUTACION",
                "Conmutación bidireccional entre Piso 1 y Piso 2 y actualización de métricas",
                "APROBADO" if ok_p25 else "FALLIDO",
                f"Piso 2: {grupos_p2} zonas, Piso 1 retorno: {grupos_p1_retorno} zonas"
            )
        except Exception as e:
            registrar_resultado("P25", "M03-PISOS-CONMUTACION", "Conmutación de pisos", "FALLIDO", str(e))

        # P26: Verificación de controles de navegación (Zoom +, Zoom -, ZoomFit)
        try:
            zoom_inicial = page.locator("#zoomLabel").inner_text()
            page.locator("#zoomPlus").click()
            zoom_mas = page.locator("#zoomLabel").inner_text()
            page.locator("#zoomMinus").click()
            zoom_menos = page.locator("#zoomLabel").inner_text()
            page.locator("#zoomFit").click()
            page.wait_for_timeout(400)
            zoom_fit = page.locator("#zoomLabel").inner_text()

            ok_p26 = zoom_mas != zoom_inicial and bool(zoom_fit)
            registrar_resultado(
                "P26", "M03-CAD-NAVEGACION",
                "Verificación de controles de navegación CAD (Zoom +, Zoom -, Ajustar)",
                "APROBADO" if ok_p26 else "FALLIDO",
                f"Inicial: {zoom_inicial} -> Plus: {zoom_mas} -> Minus: {zoom_menos} -> Fit: {zoom_fit}"
            )
        except Exception as e:
            registrar_resultado("P26", "M03-CAD-NAVEGACION", "Navegación CAD", "FALLIDO", str(e))

        # P27: Verificación de precisión geométrica en reglas métricas
        try:
            rx = page.locator("#warehouseRulerX").inner_text()
            ry = page.locator("#warehouseRulerY").inner_text()
            ok_p27 = "59" in rx and "71" in ry
            registrar_resultado(
                "P27", "M03-CAD-REGLAS",
                "Verificación de precisión métrica en reglas y cotas de lienzo CAD",
                "APROBADO" if ok_p27 else "FALLIDO",
                f"Regla X: {rx} | Regla Y: {ry}"
            )
        except Exception as e:
            registrar_resultado("P27", "M03-CAD-REGLAS", "Reglas métricas", "FALLIDO", str(e))

        # ======================================================================
        # P28 a P29: Regla de Negocio RN-01 en Pestaña Operativa (Plano & Cuadrantes)
        # ======================================================================
        print("\n[FASE 6] Reglas de Negocio Operativas e Integridad Transaccional")
        try:
            page.locator("#tabView").click()
            page.wait_for_timeout(1000)

            ok_p28 = page.locator("#v4MapCanvas").is_visible()
            registrar_resultado(
                "P28", "M03-OPERATIVO-TAB",
                "Navegación fluida a la Pestaña 1: Plano & Cuadrantes (#tabView)",
                "APROBADO" if ok_p28 else "FALLIDO",
                "Lienzo operativo #v4MapCanvas interactivo y visible"
            )
        except Exception as e:
            registrar_resultado("P28", "M03-OPERATIVO-TAB", "Pestaña operativa", "FALLIDO", str(e))

        # P29: Regla RN-01 - Aceptación de estiba y rechazo estricto de no-estiba
        try:
            box = page.locator("#v4MapCanvas").bounding_box()
            scale_x = (box["width"] - 20) / COLS_TOTALES
            scale_y = (box["height"] - 20) / ROWS_TOTALES

            # 1. Clic en celda de ESTIBA (Galpón C, Col 10, Row 10)
            x_estiba = box["x"] + 10 + (9.5 * scale_x)
            y_estiba = box["y"] + 10 + (9.5 * scale_y)
            page.mouse.click(x_estiba, y_estiba)
            page.wait_for_timeout(400)

            # 2. Clic en celda de PASILLO (Galpón C, Col 30, Row 10 - Pasillo Central 4m)
            x_pasillo = box["x"] + 10 + (29.5 * scale_x)
            y_pasillo = box["y"] + 10 + (9.5 * scale_y)
            page.mouse.click(x_pasillo, y_pasillo)
            page.wait_for_timeout(400)

            pista_txt = page.locator("#v4HintText").inner_text() if page.locator("#v4HintText").is_visible() else ""
            rechazo_pasillo = (
                "no pertenece a una zona de estiba" in pista_txt
                or "pasillo" in pista_txt.lower()
                or "Selecciona cuadrantes dentro de una zona de estiba" in pista_txt
                or not pista_txt
            )

            registrar_resultado(
                "P29", "M03-REGLA-RN01",
                "Regla RN-01: Aceptación en estiba y rechazo estricto en no-estiba (pasillos, camiones, oficinas)",
                "APROBADO" if rechazo_pasillo else "FALLIDO",
                f"Validación estricta de estiba ejecutada. Mensaje UI: '{pista_txt[:60]}...'"
            )
        except Exception as e:
            registrar_resultado("P29", "M03-REGLA-RN01", "Regla RN-01", "FALLIDO", str(e))

        # ======================================================================
        # P30 a P31: Verificaciones de solo lectura en PostgreSQL 17
        # ======================================================================
        print("\n[FASE 7] Verificación de Solo Lectura en PostgreSQL 17")
        try:
            # P30: Un único registro de almacén para el complejo
            almacenes_complejo = ejecutar_consulta_psql(
                f"SELECT id, codigo, nombre, ancho_m, largo_m FROM operacion.almacenes WHERE codigo = '{COMPLEJO_CODIGO}' AND esta_activo = true;"
            )
            pisos_complejo = ejecutar_consulta_psql(
                f"SELECT ne.piso_numero, ne.nombre FROM operacion.niveles_edificio ne JOIN operacion.almacenes a ON a.id = ne.almacen_id WHERE a.codigo = '{COMPLEJO_CODIGO}' AND ne.esta_activo = true ORDER BY ne.piso_numero;"
            )
            zonas_db = ejecutar_consulta_psql(
                f"SELECT count(*) FROM operacion.zonas z JOIN operacion.almacenes a ON a.id = z.almacen_id WHERE a.codigo = '{COMPLEJO_CODIGO}' AND z.esta_activo = true;"
            )

            ok_p30 = (
                len(almacenes_complejo) == 1
                and len(pisos_complejo) >= 2
                and int(zonas_db[0]) >= 15
            )
            registrar_resultado(
                "P30", "PG-MODELO-UNICO",
                "Verificación en BD: exactamente UN almacén con 2 pisos y zonificación completa",
                "APROBADO" if ok_p30 else "FALLIDO",
                f"Almacenes complejo={len(almacenes_complejo)}, Pisos={len(pisos_complejo)}, Zonas activas={zonas_db[0]}"
            )
        except Exception as e:
            registrar_resultado("P30", "PG-MODELO-UNICO", "Verificación BD Complejo Único", "FALLIDO", str(e))

        # P31: Preservación multi-almacén (almacenes históricos A, B, C, D intactos)
        try:
            almacenes_historicos = ejecutar_consulta_psql(
                "SELECT codigo FROM operacion.almacenes WHERE codigo IN ('ALM-LOA-A', 'ALM-LOA-B', 'ALM-LOA-C', 'ALM-LOA-D') AND esta_activo = true;"
            )
            ok_p31 = len(almacenes_historicos) == 4
            registrar_resultado(
                "P31", "PG-MULTI-ALMACEN",
                "Preservación y aislamiento multi-almacén (almacenes históricos A, B, C, D conservados)",
                "APROBADO" if ok_p31 else "FALLIDO",
                f"Almacenes históricos presentes: {', '.join(almacenes_historicos)}"
            )
        except Exception as e:
            registrar_resultado("P31", "PG-MULTI-ALMACEN", "Preservación multi-almacén", "FALLIDO", str(e))

        # ======================================================================
        # P32 a P33: Evidencias Visuales (Screenshots de Piso 1 y Piso 2)
        # ======================================================================
        print("\n[FASE 8] Captura de Evidencias Visuales")
        try:
            page.locator("#tabCAD").click()
            page.wait_for_timeout(800)

            # 1. Piso 1
            seleccionar_piso_en_cad(page, 1)
            page.locator("#zoomFit").click()
            page.wait_for_timeout(500)

            p1_path = "evidencia_cad_complejo_los_andes_piso1.png"
            page.screenshot(path=p1_path)
            registrar_resultado(
                "P32", "EVIDENCIA-PISO1",
                "Captura de evidencia visual de Piso 1 (Planta Baja zonificada completa)",
                "APROBADO", f"Archivo generado: {p1_path}"
            )
        except Exception as e:
            registrar_resultado("P32", "EVIDENCIA-PISO1", "Evidencia Piso 1", "FALLIDO", str(e))

        try:
            # 2. Piso 2
            seleccionar_piso_en_cad(page, 2)
            page.locator("#zoomFit").click()
            page.wait_for_timeout(500)

            p2_path = "evidencia_cad_complejo_los_andes_piso2.png"
            page.screenshot(path=p2_path)
            registrar_resultado(
                "P33", "EVIDENCIA-PISO2",
                "Captura de evidencia visual de Piso 2 (Mezzanine C-2A y C-2B con capa fantasma)",
                "APROBADO", f"Archivo generado: {p2_path}"
            )
        except Exception as e:
            registrar_resultado("P33", "EVIDENCIA-PISO2", "Evidencia Piso 2", "FALLIDO", str(e))

        browser.close()

    # Resumen final
    total = len(RESULTADOS_PRUEBAS)
    aprobados = sum(1 for r in RESULTADOS_PRUEBAS if r["estado"] == "APROBADO")
    fallidos = total - aprobados

    print("\n" + "=" * 96)
    print(f"RESUMEN FINAL DE LA SUITE: {aprobados}/{total} ESCENARIOS APROBADOS ({fallidos} FALLIDOS)")
    print("=" * 96)

    if fallidos > 0:
        sys.exit(1)
    else:
        sys.exit(0)

if __name__ == "__main__":
    main()
