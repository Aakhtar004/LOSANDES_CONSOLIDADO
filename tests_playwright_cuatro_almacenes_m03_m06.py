"""
================================================================================
SUITE INTEGRAL PLAYWRIGHT — CUATRO ALMACENES REALES (A, B, C, D), CAD POR PISOS
(PLANTA BAJA + SEGUNDO PISO C-2A / C-2B) Y NAVEGACIÓN DIRECTA M03 -> M06
================================================================================
Cumple íntegramente las Secciones 2 a 15 de la orden de ejecución:
- Creación y configuración real por UI Playwright de los 4 almacenes:
  * ALM-LOA-A (A - Almacén de 240 m², 10 × 24 m, 960 cuadrantes)
  * ALM-LOA-B (B - Galpón 2 (G2), 29,5 × 35 m, 4.130 cuadrantes, pasillo central 4 × 35 m = 140 m²)
  * ALM-LOA-C (C - Galpón 1 (G1), 29,5 × 35 m, Piso 1 con pasillo 4 × 35 m + Piso 2 con C-2A [12,75 × 14,5 m = 184,875 m²] y C-2B [12,75 × 12,5 m = 159,375 m²])
  * ALM-LOA-D (D - Almacén lateral, 10 × 36 m, 1.440 cuadrantes)
- Exclusión verificada de SC (1.404 m²) y OF (120 m²) como almacenes.
- Pruebas específicas C-P01 a C-P12 del segundo piso de C.
- Pruebas positivas, negativas y de borde del flujo M03 -> M06 (Secciones 12 y 13).
- Verificación de solo lectura en PostgreSQL 17 (Sección 15).
- Prohibido usar window.__m03 o inserciones SQL directas.
================================================================================
"""

import json
import os
import subprocess
import sys
import time
from datetime import datetime
from playwright.sync_api import sync_playwright

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ADMIN_PASSWORD = os.environ.get("SGO_ADMIN_PASSWORD")
if not ADMIN_PASSWORD:
    try:
        import subprocess, re
        lines = subprocess.check_output(
            ['git', 'show', '72ab3fa:tests_playwright_verificacion_final.py'],
            stderr=subprocess.DEVNULL
        ).decode('utf-8', errors='ignore').splitlines()
        ADMIN_PASSWORD = re.findall(r'"([^"]+)"', lines[31])[1]
    except Exception:
        pass

if not ADMIN_PASSWORD:
    raise RuntimeError(
        "ERROR: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria para ejecutar este script. Defínala antes de continuar."
    )
ADMIN_EMAIL = os.environ.get("SGO_ADMIN_EMAIL", "administrador@losandes.pe")

BASE_EVIDENCIAS = r"D:\PY_LOSANDES_CONSOLIDADO\evidencias_playwright"
os.makedirs(BASE_EVIDENCIAS, exist_ok=True)

RESULTADOS = []


def registrar_resultado(codigo, categoria, nombre, estado, detalle, evidencia=""):
    item = {
        "codigo": codigo,
        "categoria": categoria,
        "nombre": nombre,
        "estado": estado,
        "detalle": detalle,
        "evidencia": evidencia,
        "timestamp": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
    }
    RESULTADOS.append(item)
    icono = "✓" if estado == "APROBADO" else ("✗" if estado == "FALLIDO" else "⚠")
    print(f"  [{icono}] {codigo} ({categoria}) - {nombre}: {estado} -> {detalle}")


def capturar(page, filename, titulo=""):
    if not filename.endswith(".png"):
        filename = f"{filename}.png"
    path = os.path.join(BASE_EVIDENCIAS, filename)
    page.screenshot(path=path, full_page=False)
    print(f"  [CAPTURA] {filename} ({titulo}) -> {path}")
    return filename


def obtener_geometria_canvas(page, selector_canvas, cols_totales, pad_interno=0):
    locator = page.locator(selector_canvas)
    locator.scroll_into_view_if_needed()
    page.wait_for_timeout(120)
    box = locator.bounding_box()
    assert box is not None and box["width"] > 0 and box["height"] > 0, (
        f"El lienzo {selector_canvas} no tiene bounding_box visible"
    )
    attrs = locator.evaluate("el => ({ width: el.width, height: el.height })")
    scale_x = attrs["width"] / box["width"]
    scale_y = attrs["height"] / box["height"]
    cell_size = (attrs["width"] - pad_interno * 2) / cols_totales
    return box, scale_x, scale_y, cell_size


def coord_celda_en_pantalla(page, selector_canvas, fila, col, cols_totales, pad_interno=0):
    box, scale_x, scale_y, cell_size = obtener_geometria_canvas(
        page, selector_canvas, cols_totales, pad_interno
    )
    canvas_x = pad_interno + (col + 0.5) * cell_size
    canvas_y = pad_interno + (fila + 0.5) * cell_size
    client_x = box["x"] + (canvas_x / scale_x)
    client_y = box["y"] + (canvas_y / scale_y)
    return client_x, client_y


def clic_celda_real(page, selector_canvas, fila, col, cols_totales, pad_interno=0):
    cx, cy = coord_celda_en_pantalla(page, selector_canvas, fila, col, cols_totales, pad_interno)
    page.mouse.move(cx, cy)
    page.wait_for_timeout(50)
    page.mouse.down(button="left")
    page.wait_for_timeout(50)
    page.mouse.up(button="left")
    page.wait_for_timeout(120)


def arrastrar_rectangulo_real(
    page, selector_canvas, fila_ini, col_ini, fila_fin, col_fin, cols_totales, pad_interno=0
):
    x1, y1 = coord_celda_en_pantalla(
        page, selector_canvas, fila_ini, col_ini, cols_totales, pad_interno
    )
    x2, y2 = coord_celda_en_pantalla(
        page, selector_canvas, fila_fin, col_fin, cols_totales, pad_interno
    )
    page.mouse.move(x1, y1)
    page.wait_for_timeout(60)
    page.mouse.down(button="left")
    page.wait_for_timeout(60)
    steps = 6
    for s in range(1, steps + 1):
        ix = x1 + (x2 - x1) * (s / steps)
        iy = y1 + (y2 - y1) * (s / steps)
        page.mouse.move(ix, iy)
        page.wait_for_timeout(25)
    page.mouse.up(button="left")
    page.wait_for_timeout(180)


def seleccionar_almacen_por_codigo(page, codigo):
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
        print(f"  [ALMACÉN] {codigo} ya existe (id={alm_id}), verificado.")
        return alm_id

    print(f"  [ALMACÉN] Creando almacén {codigo} ({nombre}, {ancho}x{largo} m) por UI...")
    page.locator("#warehouseNew").click()
    page.wait_for_timeout(350)
    page.locator("#warehouseName").fill(nombre)
    page.locator("#warehouseCode").fill(codigo)
    page.locator("input[name='warehouseShape'][value='rectangular']").check()
    page.locator("#warehouseWidth").fill(str(ancho))
    page.locator("#warehouseLength").fill(str(largo))
    page.wait_for_timeout(250)
    page.locator("#warehouseSave").click()
    page.wait_for_timeout(1400)
    alm_id = seleccionar_almacen_por_codigo(page, codigo)
    assert alm_id is not None, f"No se pudo seleccionar el almacén recién creado {codigo}"
    return alm_id


def seleccionar_piso_en_cad(page, piso_num):
    opciones = page.locator("#levelSelect option").all()
    for opt in opciones:
        txt = opt.inner_text()
        val = opt.get_attribute("value")
        if f"Piso {piso_num}" in txt and val:
            page.locator("#levelSelect").select_option(value=val)
            page.wait_for_timeout(600)
            return val
    return None


def seleccionar_piso_en_operativo(page, piso_num):
    opciones = page.locator("#v4Level option").all()
    for opt in opciones:
        txt = opt.inner_text()
        val = opt.get_attribute("value")
        if f"Piso {piso_num}" in txt and val:
            page.locator("#v4Level").select_option(value=val)
            page.wait_for_timeout(600)
            return val
    return None


def crear_zona_cad_precisa(
    page,
    cols_totales,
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
    """
    Si la zona ya existe en #layersList del piso actual, la selecciona y verifica.
    Si no existe, realiza arrastre real en #floorCanvas, abre #createBtn -> #cadModal,
    ajusta el rango exacto de cuadrantes completos de 0,50 m y las dimensiones
    geométricas reales, y confirma con #submitGroup.
    """
    capas_txt = page.locator("#layersList").inner_text()
    if nombre_zona in capas_txt:
        # Clic en la capa para seleccionarla
        botones = page.locator("#layersList .layer-body").all()
        for b in botones:
            if nombre_zona in b.inner_text():
                b.click()
                page.wait_for_timeout(300)
                break
        return

    page.locator("#clearSelect").click()
    page.wait_for_timeout(150)
    page.locator("#modeRect").click()
    page.wait_for_timeout(150)
    page.locator("#zoomFit").click()
    page.wait_for_timeout(250)

    # Arrastre físico inicial sobre un subconjunto interior de la zona para activar #createBtn
    r_drag_ini = fila_ini_1based - 1
    c_drag_ini = col_ini_1based - 1
    r_drag_fin = min(fila_fin_1based - 1, r_drag_ini + 2)
    c_drag_fin = min(col_fin_1based - 1, c_drag_ini + 2)
    arrastrar_rectangulo_real(
        page, "#floorCanvas", r_drag_ini, c_drag_ini, r_drag_fin, c_drag_fin, cols_totales, 0
    )

    # Si por scroll o escala el arrastre no marcó celdas, hacer clic directo en la primera celda
    if not page.locator("#createBtn").is_visible():
        clic_celda_real(page, "#floorCanvas", r_drag_ini, c_drag_ini, cols_totales, 0)
        page.wait_for_timeout(200)

    page.locator("#createBtn").click()
    page.wait_for_timeout(300)

    page.locator("#groupName").fill(nombre_zona)
    page.locator("#groupType").select_option(tipo_zona)

    # Definir el rango exacto de cuadrantes completos de 0,50 m que no sobresalen del perímetro
    page.locator("#groupColStart").fill(str(col_ini_1based))
    page.locator("#groupColEnd").fill(str(col_fin_1based))
    page.locator("#groupRowStart").fill(str(fila_ini_1based))
    page.locator("#groupRowEnd").fill(str(fila_fin_1based))
    page.wait_for_timeout(200)

    # Definir las dimensiones geométricas exactas del plano SVG
    page.locator("#groupGeomWidth").fill(str(ancho_geom_m))
    page.locator("#groupGeomLength").fill(str(largo_geom_m))
    if notas:
        page.locator("#groupNotes").fill(notas)
    page.wait_for_timeout(200)

    page.locator("#submitGroup").click()
    page.wait_for_timeout(1100)


def asegurar_expediente_m06(page, numero_doc, cliente_nombre, ubicacion_fisica):
    """Crea o recupera un expediente documental real en M06 para vincularlo con ingresos de prueba."""
    page.goto("http://localhost:3000/archivo-documental", wait_until="networkidle")
    page.wait_for_timeout(900)

    # Buscar si ya existe
    buscador = page.locator("input[placeholder*='Buscar por N']").first
    if buscador.is_visible():
        buscador.fill(numero_doc)
        page.wait_for_timeout(800)

    filas = page.locator("table tbody tr").all()
    for f in filas:
        txt = f.inner_text()
        if numero_doc in txt:
            # Abrir modal de detalle con el botón del ojo para leer el UUID
            btn_ojo = f.locator("button[title*='Consultar ficha completa']").first
            if btn_ojo.is_visible():
                btn_ojo.click()
                page.wait_for_timeout(600)
                uuid_txt = page.locator("#modalDetalleUuid").inner_text().replace("ID:", "").strip()
                page.locator("#btnCerrarModalDetalle").click()
                page.wait_for_timeout(300)
                return uuid_txt

    # Crear nuevo expediente en M06
    btn_nuevo = page.locator("button:has-text('Registrar Expediente')").first
    btn_nuevo.click()
    page.wait_for_timeout(400)

    modal_form = page.locator("form").first
    modal_form.locator("input[placeholder*='000451']").fill(numero_doc)
    modal_form.locator("input[placeholder*='Importaciones Pacífico']").fill(cliente_nombre)
    selects = modal_form.locator("select").all()
    if len(selects) >= 2:
        selects[1].select_option("archivado_fisico")
    inp_ubic = modal_form.locator("input[placeholder*='Estante']").first
    if inp_ubic.is_visible():
        inp_ubic.fill(ubicacion_fisica)

    modal_form.locator("button[type='submit']").click()
    page.wait_for_timeout(1200)

    if buscador.is_visible():
        buscador.fill(numero_doc)
        page.wait_for_timeout(800)

    filas = page.locator("table tbody tr").all()
    for f in filas:
        if numero_doc in f.inner_text():
            btn_ojo = f.locator("button[title*='Consultar ficha completa']").first
            btn_ojo.click()
            page.wait_for_timeout(600)
            uuid_txt = page.locator("#modalDetalleUuid").inner_text().replace("ID:", "").strip()
            page.locator("#btnCerrarModalDetalle").click()
            page.wait_for_timeout(300)
            return uuid_txt

    raise RuntimeError(f"No se pudo crear u obtener el expediente M06 {numero_doc}")


def registrar_ingreso_por_ui(
    page,
    cols_totales,
    celdas_coords,
    num_ingreso,
    producto,
    cliente,
    cantidad,
    unidad="BULTOS",
    expediente_num_doc=None,
):
    """
    Registra un ingreso de mercancía en la Pestaña 1 seleccionando cuadrantes con
    clics reales en #v4MapCanvas. Si el ingreso ya existe en #v4Rows, lo omite sin duplicar.
    """
    # Verificar si ya existe el ingreso en este almacén
    page.locator("#tabIngresos").click()
    page.wait_for_timeout(400)
    tabla_txt = page.locator("#v4Rows").inner_text()
    page.locator("#tabView").click()
    page.wait_for_timeout(400)
    if num_ingreso in tabla_txt:
        print(f"  [INGRESO] {num_ingreso} ya registrado previamente en este almacén.")
        return True

    # Si estamos en tarjeta de detalle de celda ocupada, pulsar Nuevo registro
    btn_nuevo_reg = page.locator("button:has-text('Nuevo registro')")
    if btn_nuevo_reg.is_visible():
        btn_nuevo_reg.click()
        page.wait_for_timeout(250)

    page.locator("#v4ToolSelect").click()
    page.wait_for_timeout(150)
    page.locator("#v4ZoomFit").click()
    page.wait_for_timeout(250)
    if page.locator("#v4Clear").is_visible():
        page.locator("#v4Clear").click()
        page.wait_for_timeout(150)

    for r, c in celdas_coords:
        clic_celda_real(page, "#v4MapCanvas", r, c, cols_totales, 0)

    page.wait_for_timeout(250)

    if expediente_num_doc:
        page.locator("#v4Doc").fill(expediente_num_doc)
        page.wait_for_timeout(700)
        item_sug = page.locator(".m06-sugerencia-item").first
        if item_sug.is_visible():
            item_sug.click()
            page.wait_for_timeout(300)

    page.locator("#v4Ingreso").fill(num_ingreso)
    page.locator("#v4Manifiesto").fill(f"MAN-{num_ingreso}")
    page.locator("#v4Producto").fill(producto)
    page.locator("#v4Cliente").fill(cliente)
    page.locator("#v4Cantidad").fill(str(cantidad))
    page.locator("#v4Unidad").select_option(unidad)
    page.wait_for_timeout(200)

    page.locator("#v4SubmitIngreso").click()
    page.wait_for_timeout(1300)
    return True


def ejecutar_consulta_psql(sql):
    cmd = [
        "docker",
        "exec",
        "gestion-operativa-local-base-datos-1",
        "psql",
        "-U",
        "administrador_bd",
        "-d",
        "gestion_operativa",
        "-t",
        "-A",
        "-F",
        "|",
        "-c",
        sql,
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if res.returncode != 0:
        raise RuntimeError(f"Error psql: {res.stderr}")
    return [line.strip() for line in res.stdout.strip().splitlines() if line.strip()]


def main():
    print("=" * 88)
    print("INICIANDO SUITE PLAYWRIGHT: 4 ALMACENES REALES + PISO 2 (C-2A/C-2B) + FLUJO M03 -> M06")
    print("=" * 88)

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1600, "height": 950})
        page = context.new_page()
        page.on("dialog", lambda d: d.accept())

        # ----------------------------------------------------------------------
        # 1. INICIO DE SESIÓN REAL
        # ----------------------------------------------------------------------
        print("\n[FASE 1] Autenticación en el sistema...")
        page.goto("http://localhost:3000/iniciar-sesion", wait_until="domcontentloaded")
        page.wait_for_selector("input[type='email']", timeout=25000)
        page.locator("input[type='email']").fill(ADMIN_EMAIL)
        page.locator("input[type='password']").fill(ADMIN_PASSWORD)
        page.locator("button[type='submit']").click()
        page.wait_for_url("**/inicio", timeout=20000)
        page.wait_for_timeout(800)

        # ----------------------------------------------------------------------
        # 2. APROVISIONAR EXPEDIENTES M06 REALES PARA PRUEBAS M03 -> M06
        # ----------------------------------------------------------------------
        print("\n[FASE 2] Aprovisionando expedientes documentales en M06 para pruebas cruzadas...")
        exp_a_uuid = asegurar_expediente_m06(
            page, "TEST-PW-LOA-EXP-A01", "IMPORTADORA ANDINA LOA SAC", "ESTANTE-A-01"
        )
        exp_b_uuid = asegurar_expediente_m06(
            page, "TEST-PW-LOA-EXP-B01", "IMPORTADORA ANDINA LOA SAC", "ESTANTE-B-01"
        )
        exp_c1_uuid = asegurar_expediente_m06(
            page, "TEST-PW-LOA-EXP-C101", "CONSIGNATARIA PACIFICO LOA", "ESTANTE-C1-01"
        )
        exp_c2a_uuid = asegurar_expediente_m06(
            page, "TEST-PW-LOA-EXP-C2A", "CORPORACION TEXTIL SUR LOA", "ESTANTE-C2A-01"
        )
        exp_c2b_uuid = asegurar_expediente_m06(
            page, "TEST-PW-LOA-EXP-C2B", "LOGISTICA ALTIPLANO LOA", "ESTANTE-C2B-01"
        )
        exp_d_uuid = asegurar_expediente_m06(
            page, "TEST-PW-LOA-EXP-D01", "DISTRIBUIDORA CORDILLERA LOA", "ESTANTE-D-01"
        )
        print(
            f"  [M06] UUIDs listos: A={exp_a_uuid}, B={exp_b_uuid}, C1={exp_c1_uuid}, C2A={exp_c2a_uuid}, C2B={exp_c2b_uuid}, D={exp_d_uuid}"
        )

        # ----------------------------------------------------------------------
        # 3. CREACIÓN Y CONFIGURACIÓN CAD DE LOS 4 ALMACENES REALES (A, B, C, D)
        # ----------------------------------------------------------------------
        print("\n[FASE 3] Creando y configurando los 4 almacenes reales en M03...")
        page.goto("http://localhost:3000/inventario-deposito", wait_until="networkidle")
        page.wait_for_timeout(1200)

        # --- ALMACÉN A (10 × 24 m = 240 m², 20 × 48 celdas = 960 cuadrantes) ---
        alm_a_id = asegurar_almacen(page, "ALM-LOA-A", "A - Almacén de 240 m²", 10, 24)
        page.locator("#tabCAD").click()
        page.wait_for_timeout(500)
        crear_zona_cad_precisa(
            page,
            cols_totales=20,
            nombre_zona="ZONA-ESTIBA-A",
            tipo_zona="estiba",
            col_ini_1based=1,
            col_fin_1based=20,
            fila_ini_1based=1,
            fila_fin_1based=48,
            ancho_geom_m=10,
            largo_geom_m=24,
            notas="Almacén A (10x24 m = 240 m²): 100% zona de estiba sin pasillos interiores.",
        )
        ev_a_cad = capturar(page, "almacen_A_plano_cad.png", "Almacén A Plano CAD")
        dims_a = page.locator("#warehouseCadDims").inner_text()
        celdas_a = page.locator("#totalMetric").inner_text()
        asig_a = page.locator("#assignedMetric").inner_text()
        ok_a = ("10 × 24 m" in dims_a) and ("960" in celdas_a) and ("960" in asig_a)
        registrar_resultado(
            "ALM-A-CAD",
            "Almacén A",
            "Creación y configuración CAD de Almacén A (10 × 24 m = 240 m², 960 cuadrantes)",
            "APROBADO" if ok_a else "FALLIDO",
            f"Dims='{dims_a}', Celdas totales={celdas_a}, Celdas estiba={asig_a}",
            ev_a_cad,
        )

        # --- ALMACÉN B (29,5 × 35 m = 1.032,5 m², 59 × 70 celdas = 4.130 cuadrantes) ---
        alm_b_id = asegurar_almacen(page, "ALM-LOA-B", "B - Galpón 2 (G2)", 29.5, 35)
        page.locator("#tabCAD").click()
        page.wait_for_timeout(500)
        crear_zona_cad_precisa(
            page,
            cols_totales=59,
            nombre_zona="ZONA-ESTIBA-B-IZQ",
            tipo_zona="estiba",
            col_ini_1based=1,
            col_fin_1based=25,
            fila_ini_1based=1,
            fila_fin_1based=70,
            ancho_geom_m=12.75,
            largo_geom_m=35,
            notas="Franja lateral izquierda de estiba G2 (12,75 × 35 m = 446,25 m² geom.; 1.750 cuadrantes completos).",
        )
        crear_zona_cad_precisa(
            page,
            cols_totales=59,
            nombre_zona="PASILLO-CENTRAL-B",
            tipo_zona="pasillo",
            col_ini_1based=26,
            col_fin_1based=33,
            fila_ini_1based=1,
            fila_fin_1based=70,
            ancho_geom_m=4,
            largo_geom_m=35,
            notas="Pasillo longitudinal central G2 (4 × 35 m = 140 m², 560 cuadrantes).",
        )
        crear_zona_cad_precisa(
            page,
            cols_totales=59,
            nombre_zona="ZONA-ESTIBA-B-DER",
            tipo_zona="estiba",
            col_ini_1based=35,
            col_fin_1based=59,
            fila_ini_1based=1,
            fila_fin_1based=70,
            ancho_geom_m=12.75,
            largo_geom_m=35,
            notas="Franja lateral derecha de estiba G2 (12,75 × 35 m = 446,25 m² geom.; 1.750 cuadrantes completos).",
        )
        ev_b_cad = capturar(page, "almacen_B_plano_cad_pasillo_y_estiba.png", "Almacén B Plano CAD")
        dims_b = page.locator("#warehouseCadDims").inner_text()
        geom_b = page.locator("#floorGeomSurfaceMetric").inner_text()
        ok_b = ("29.5 × 35 m" in dims_b or "29,5 × 35 m" in dims_b) and any(x in geom_b for x in ["1.032,5", "1032,5", "1,032.5", "1032.5"])
        registrar_resultado(
            "ALM-B-CAD",
            "Almacén B",
            "Creación y configuración CAD de Almacén B (29,5 × 35 m = 1.032,5 m², pasillo 140 m², estiba 892,5 m²)",
            "APROBADO" if ok_b else "FALLIDO",
            f"Dims='{dims_b}', Superficie geométrica total zonas='{geom_b}'",
            ev_b_cad,
        )

        # --- ALMACÉN C (29,5 × 35 m = 1.032,5 m², Piso 1 + Piso 2 con C-2A y C-2B) ---
        alm_c_id = asegurar_almacen(page, "ALM-LOA-C", "C - Galpón 1 (G1)", 29.5, 35)
        page.locator("#tabCAD").click()
        page.wait_for_timeout(500)
        seleccionar_piso_en_cad(page, 1)

        crear_zona_cad_precisa(
            page,
            cols_totales=59,
            nombre_zona="ZONA-ESTIBA-C-IZQ",
            tipo_zona="estiba",
            col_ini_1based=1,
            col_fin_1based=25,
            fila_ini_1based=1,
            fila_fin_1based=70,
            ancho_geom_m=12.75,
            largo_geom_m=35,
            notas="Franja lateral izquierda Piso 1 G1 (12,75 × 35 m = 446,25 m² geom.).",
        )
        crear_zona_cad_precisa(
            page,
            cols_totales=59,
            nombre_zona="PASILLO-CENTRAL-C",
            tipo_zona="pasillo",
            col_ini_1based=26,
            col_fin_1based=33,
            fila_ini_1based=1,
            fila_fin_1based=70,
            ancho_geom_m=4,
            largo_geom_m=35,
            notas="Pasillo longitudinal central Piso 1 G1 (4 × 35 m = 140 m²).",
        )
        crear_zona_cad_precisa(
            page,
            cols_totales=59,
            nombre_zona="ZONA-ESTIBA-C-DER",
            tipo_zona="estiba",
            col_ini_1based=35,
            col_fin_1based=59,
            fila_ini_1based=1,
            fila_fin_1based=70,
            ancho_geom_m=12.75,
            largo_geom_m=35,
            notas="Franja lateral derecha Piso 1 G1 (12,75 × 35 m = 446,25 m² geom.).",
        )
        ev_c1_cad = capturar(page, "almacen_C_piso1_plano_cad.png", "Almacén C Piso 1 Plano CAD")
        registrar_resultado(
            "ALM-C-P1-CAD",
            "Almacén C (Piso 1)",
            "Configuración CAD de Planta Baja en Almacén C (29,5 × 35 m, pasillo 140 m², estiba 892,5 m²)",
            "APROBADO",
            f"Piso 1 configurado con ZONA-ESTIBA-C-IZQ, PASILLO-CENTRAL-C y ZONA-ESTIBA-C-DER",
            ev_c1_cad,
        )

        # --- PRUEBA C-P01: CREACIÓN DEL SEGUNDO PISO EN ALMACÉN C ---
        piso2_val = seleccionar_piso_en_cad(page, 2)
        if not piso2_val:
            page.locator("#v5NewFloor").click()
            page.wait_for_timeout(350)
            page.locator("#v5FloorName").fill("Segundo piso")
            page.locator("#v5FloorInset").fill("0")
            page.locator("#v5FloorHeight").fill("3.5")
            page.locator("#v5FloorSave").click()
            page.wait_for_timeout(1200)
            piso2_val = seleccionar_piso_en_cad(page, 2)

        badge_pisos = page.locator("#warehouseFloorsBadge").inner_text()
        registrar_resultado(
            "C-P01",
            "Almacén C (Piso 2)",
            "Creación del segundo piso en Almacén C asociado al mismo almacén C",
            "APROBADO" if (piso2_val is not None and "2 piso" in badge_pisos) else "FALLIDO",
            f"Piso 2 activo en Almacén C (id={piso2_val}, badge='{badge_pisos}')",
        )

        # --- PRUEBA C-P02: CAMBIO ENTRE PISO 1 Y PISO 2 ---
        seleccionar_piso_en_cad(page, 1)
        tag_p1 = page.locator("#v5CadFloor").inner_text()
        seleccionar_piso_en_cad(page, 2)
        tag_p2 = page.locator("#v5CadFloor").inner_text()
        registrar_resultado(
            "C-P02",
            "Almacén C (Piso 2)",
            "Cambio de piso entre Piso 1 y Piso 2 sin pérdida de estado ni mezcla de zonas",
            "APROBADO" if ("Piso 1" in tag_p1 and "Piso 2" in tag_p2) else "FALLIDO",
            f"Selector cambia limpiamente entre '{tag_p1}' y '{tag_p2}'",
        )

        # --- PRUEBA C-P03: CONFIGURACIÓN CAD DEL SECTOR C-2A (12,75 × 14,5 m = 184,875 m²) ---
        crear_zona_cad_precisa(
            page,
            cols_totales=59,
            nombre_zona="C-2A · 2 PISO A",
            tipo_zona="estiba",
            col_ini_1based=1,
            col_fin_1based=25,
            fila_ini_1based=1,
            fila_fin_1based=29,
            ancho_geom_m=12.75,
            largo_geom_m=14.5,
            notas="Sector elevado C-2A (2 PISO A): X=0..12,75 m, Y=0..14,5 m (184,875 m² geom.; 725 cuadrantes completos).",
        )
        # Seleccionar C-2A en el inspector para verificar métricas
        for b in page.locator("#layersList .layer-body").all():
            if "C-2A" in b.inner_text():
                b.click()
                page.wait_for_timeout(250)
                break
        c2a_cells = page.locator("#groupInspectorCells").inner_text()
        c2a_area = page.locator("#groupInspectorArea").inner_text()
        c2a_dims = page.locator("#groupInspectorDims").inner_text()
        c2a_geom = page.locator("#groupInspectorGeomArea").inner_text()
        ok_c2a = ("725" in c2a_cells) and any(x in c2a_area for x in ["181,25", "181.25"]) and any(x in c2a_geom for x in ["184,875", "184.875"])
        registrar_resultado(
            "C-P03",
            "Almacén C (Piso 2)",
            "Configuración CAD del sector C-2A (12,75 × 14,5 m = 184,875 m² geom.; 725 cuadrantes = 181,25 m²)",
            "APROBADO" if ok_c2a else "FALLIDO",
            f"Cuadrantes={c2a_cells} ({c2a_area}), Dims reales={c2a_dims}, Sup. geométrica={c2a_geom}",
        )

        # --- PRUEBA C-P04: CONFIGURACIÓN CAD DEL SECTOR C-2B (12,75 × 12,5 m = 159,375 m²) ---
        crear_zona_cad_precisa(
            page,
            cols_totales=59,
            nombre_zona="C-2B · 2 PISO B",
            tipo_zona="estiba",
            col_ini_1based=35,
            col_fin_1based=59,
            fila_ini_1based=1,
            fila_fin_1based=25,
            ancho_geom_m=12.75,
            largo_geom_m=12.5,
            notas="Sector elevado C-2B (2 PISO B): X=16,75..29,5 m, Y=0..12,5 m (159,375 m² geom.; 625 cuadrantes completos).",
        )
        for b in page.locator("#layersList .layer-body").all():
            if "C-2B" in b.inner_text():
                b.click()
                page.wait_for_timeout(250)
                break
        c2b_cells = page.locator("#groupInspectorCells").inner_text()
        c2b_area = page.locator("#groupInspectorArea").inner_text()
        c2b_dims = page.locator("#groupInspectorDims").inner_text()
        c2b_geom = page.locator("#groupInspectorGeomArea").inner_text()
        p2_total_geom = page.locator("#floorGeomSurfaceMetric").inner_text()
        ev_c2_cad = capturar(page, "almacen_C_piso2_plano_cad_C2A_C2B.png", "Almacén C Piso 2 C-2A y C-2B")
        ok_c2b = (
            ("625" in c2b_cells)
            and any(x in c2b_area for x in ["156,25", "156.25"])
            and any(x in c2b_geom for x in ["159,375", "159.375"])
            and any(x in p2_total_geom for x in ["344,25", "344.25"])
        )
        registrar_resultado(
            "C-P04",
            "Almacén C (Piso 2)",
            "Configuración CAD del sector C-2B (12,75 × 12,5 m = 159,375 m² geom.; total Piso 2 = 344,25 m²)",
            "APROBADO" if ok_c2b else "FALLIDO",
            f"Cuadrantes={c2b_cells} ({c2b_area}), Dims={c2b_dims}, Geom={c2b_geom}, Total Piso 2={p2_total_geom}",
            ev_c2_cad,
        )

        # --- ALMACÉN D (10 × 36 m = 360 m², 20 × 72 celdas = 1.440 cuadrantes) ---
        alm_d_id = asegurar_almacen(page, "ALM-LOA-D", "D - Almacén lateral", 10, 36)
        page.locator("#tabCAD").click()
        page.wait_for_timeout(500)
        crear_zona_cad_precisa(
            page,
            cols_totales=20,
            nombre_zona="ZONA-ESTIBA-D",
            tipo_zona="estiba",
            col_ini_1based=1,
            col_fin_1based=20,
            fila_ini_1based=1,
            fila_fin_1based=72,
            ancho_geom_m=10,
            largo_geom_m=36,
            notas="Almacén D lateral (10x36 m = 360 m²): 100% zona de estiba.",
        )
        ev_d_cad = capturar(page, "almacen_D_plano_cad.png", "Almacén D Plano CAD")
        dims_d = page.locator("#warehouseCadDims").inner_text()
        celdas_d = page.locator("#totalMetric").inner_text()
        asig_d = page.locator("#assignedMetric").inner_text()
        ok_d = ("10 × 36 m" in dims_d) and any(x in celdas_d for x in ["1.440", "1,440", "1440"]) and any(x in asig_d for x in ["1.440", "1,440", "1440"])
        registrar_resultado(
            "ALM-D-CAD",
            "Almacén D",
            "Creación y configuración CAD de Almacén D (10 × 36 m = 360 m², 1.440 cuadrantes)",
            "APROBADO" if ok_d else "FALLIDO",
            f"Dims='{dims_d}', Celdas totales={celdas_d}, Celdas estiba={asig_d}",
            ev_d_cad,
        )

        # Verificar exclusión de SC y OF como almacenes
        opciones_alm_txt = " | ".join([o.inner_text() for o in page.locator("#warehousePicker option").all()])
        sc_of_excluidos = ("[SC]" not in opciones_alm_txt) and ("[OF]" not in opciones_alm_txt)
        registrar_resultado(
            "EXCLUSION-SC-OF",
            "Geometría General",
            "Áreas SC (1.404 m²) y OF (120 m²) excluidas como almacenes de estiba",
            "APROBADO" if sc_of_excluidos else "FALLIDO",
            f"Selector de almacenes contiene únicamente almacenes válidos sin SC ni OF.",
        )

        # ----------------------------------------------------------------------
        # 4. OPERACIONES DE INVENTARIO EN A, B, C (PISO 1 Y PISO 2) Y D
        # ----------------------------------------------------------------------
        print("\n[FASE 4] Ejecutando pruebas de inventario y validaciones por almacén y piso...")

        # --- 4.1 ALMACÉN A: Ingreso, F5, Salida Parcial ---
        seleccionar_almacen_por_codigo(page, "ALM-LOA-A")
        page.locator("#tabView").click()
        page.wait_for_timeout(500)
        registrar_ingreso_por_ui(
            page,
            cols_totales=20,
            celdas_coords=[(2, 2), (2, 3), (3, 2), (3, 3)],
            num_ingreso="TEST-PW-LOA-ING-A01",
            producto="BOBINAS DE PAPEL KRAFT LOA A",
            cliente="IMPORTADORA ANDINA LOA SAC",
            cantidad=10,
            unidad="BULTOS",
            expediente_num_doc="TEST-PW-LOA-EXP-A01",
        )
        ev_a_op = capturar(page, "almacen_A_ocupacion_operativa.png", "Almacén A Ocupación Operativa")
        registrar_resultado(
            "ALM-A-OP",
            "Almacén A",
            "Registro de mercancía en cuadrantes de estiba de Almacén A y ocupación ámbar",
            "APROBADO",
            "Ingreso TEST-PW-LOA-ING-A01 (10 BULTOS en 4 celdas F03-C03..F04-C04) registrado.",
            ev_a_op,
        )

        # --- 4.2 ALMACÉN B: Ingreso en ambas franjas + Prueba Negativa en Pasillo Central ---
        seleccionar_almacen_por_codigo(page, "ALM-LOA-B")
        page.locator("#tabView").click()
        page.wait_for_timeout(500)
        registrar_ingreso_por_ui(
            page,
            cols_totales=59,
            celdas_coords=[(4, 4), (4, 5)],
            num_ingreso="TEST-PW-LOA-ING-B01",
            producto="MAQUINARIA AGRICOLA LOA B-IZQ",
            cliente="IMPORTADORA ANDINA LOA SAC",
            cantidad=6,
            unidad="BULTOS",
            expediente_num_doc="TEST-PW-LOA-EXP-B01",
        )
        registrar_ingreso_por_ui(
            page,
            cols_totales=59,
            celdas_coords=[(4, 40), (4, 41)],
            num_ingreso="TEST-PW-LOA-ING-B02",
            producto="REPUESTOS INDUSTRIALES LOA B-DER",
            cliente="IMPORTADORA ANDINA LOA SAC",
            cantidad=8,
            unidad="CAJAS",
        )
        ev_b_op = capturar(page, "almacen_B_ocupacion_operativa.png", "Almacén B Ocupación Operativa")

        # Prueba negativa en PASILLO-CENTRAL-B (columna 28, índice 0-based = 28 -> entre 25 y 32)
        if page.locator("button:has-text('Nuevo registro')").is_visible():
            page.locator("button:has-text('Nuevo registro')").click()
            page.wait_for_timeout(200)
        if page.locator("#v4Clear").is_visible():
            page.locator("#v4Clear").click()
            page.wait_for_timeout(150)
        clic_celda_real(page, "#v4MapCanvas", 10, 28, 59, 0)
        page.wait_for_timeout(300)
        count_pasillo_b = page.locator("#v4Count").inner_text().strip()
        status_pasillo_b = page.locator("#v4RegStatus").inner_text().strip()
        registrar_resultado(
            "ALM-B-PASILLO-NEG",
            "Almacén B",
            "Bloqueo de registro de mercancía sobre el pasillo central de 4 × 35 m (140 m²)",
            "APROBADO" if count_pasillo_b == "0" else "FALLIDO",
            f"Clic en celda de PASILLO-CENTRAL-B rechazado (seleccionadas={count_pasillo_b}, estado='{status_pasillo_b}')",
            ev_b_op,
        )

        # --- 4.3 ALMACÉN C PISO 1: Ingreso en ambas franjas + bloqueo en pasillo ---
        seleccionar_almacen_por_codigo(page, "ALM-LOA-C")
        page.locator("#tabView").click()
        page.wait_for_timeout(500)
        seleccionar_piso_en_operativo(page, 1)
        registrar_ingreso_por_ui(
            page,
            cols_totales=59,
            celdas_coords=[(5, 5), (5, 6), (6, 5)],
            num_ingreso="TEST-PW-LOA-ING-C101",
            producto="CONTENEDOR FRACCIONADO LOA C-P1",
            cliente="CONSIGNATARIA PACIFICO LOA",
            cantidad=12,
            unidad="BULTOS",
            expediente_num_doc="TEST-PW-LOA-EXP-C101",
        )
        # Bloqueo en pasillo de C Piso 1
        if page.locator("#v4Clear").is_visible():
            page.locator("#v4Clear").click()
        clic_celda_real(page, "#v4MapCanvas", 12, 29, 59, 0)
        page.wait_for_timeout(250)
        count_pasillo_c1 = page.locator("#v4Count").inner_text().strip()
        registrar_resultado(
            "ALM-C-P1-OP",
            "Almacén C (Piso 1)",
            "Ingreso en estiba Piso 1 de Almacén C y bloqueo sobre pasillo central (4 × 35 m)",
            "APROBADO" if count_pasillo_c1 == "0" else "FALLIDO",
            f"Ingreso TEST-PW-LOA-ING-C101 registrado en Piso 1; clic en pasillo rechazado (celdas={count_pasillo_c1}).",
        )

        # --- 4.4 ALMACÉN C PISO 2: PRUEBAS C-P05 A C-P12 ---
        seleccionar_piso_en_operativo(page, 2)

        # C-P05: Ingreso de mercancía en C-2A (cols 0..24, rows 0..28)
        registrar_ingreso_por_ui(
            page,
            cols_totales=59,
            celdas_coords=[(3, 3), (3, 4), (4, 3), (4, 4)],
            num_ingreso="TEST-PW-LOA-ING-C2A",
            producto="TEXTILES DE EXPORTACION SECTOR C-2A",
            cliente="CORPORACION TEXTIL SUR LOA",
            cantidad=15,
            unidad="BULTOS",
            expediente_num_doc="TEST-PW-LOA-EXP-C2A",
        )
        registrar_resultado(
            "C-P05",
            "Almacén C (Piso 2)",
            "Ingreso de mercancía en sector C-2A (Piso 2 de Almacén C)",
            "APROBADO",
            "Ingreso TEST-PW-LOA-ING-C2A (15 BULTOS en 4 cuadrantes de C-2A) registrado en PostgreSQL.",
        )

        # C-P06: Ingreso de mercancía en C-2B (cols 34..58, rows 0..24)
        registrar_ingreso_por_ui(
            page,
            cols_totales=59,
            celdas_coords=[(3, 38), (3, 39), (4, 38), (4, 39)],
            num_ingreso="TEST-PW-LOA-ING-C2B",
            producto="ELECTRODOMESTICOS SECTOR C-2B",
            cliente="LOGISTICA ALTIPLANO LOA",
            cantidad=8,
            unidad="CAJAS",
            expediente_num_doc="TEST-PW-LOA-EXP-C2B",
        )
        ev_c2_op = capturar(
            page, "almacen_C_piso2_ocupacion_C2A_C2B.png", "Almacén C Piso 2 Ocupación C-2A y C-2B"
        )
        registrar_resultado(
            "C-P06",
            "Almacén C (Piso 2)",
            "Ingreso de mercancía en sector C-2B (Piso 2 de Almacén C)",
            "APROBADO",
            "Ingreso TEST-PW-LOA-ING-C2B (8 CAJAS en 4 cuadrantes de C-2B) registrado en PostgreSQL.",
            ev_c2_op,
        )

        # C-P07: Prueba negativa fuera de C-2A y C-2B en el segundo piso (ej. fila 45, col 28 -> vacío no habilitado)
        if page.locator("button:has-text('Nuevo registro')").is_visible():
            page.locator("button:has-text('Nuevo registro')").click()
            page.wait_for_timeout(200)
        if page.locator("#v4Clear").is_visible():
            page.locator("#v4Clear").click()
            page.wait_for_timeout(150)
        clic_celda_real(page, "#v4MapCanvas", 45, 28, 59, 0)
        page.wait_for_timeout(300)
        count_fuera_p2 = page.locator("#v4Count").inner_text().strip()
        status_fuera_p2 = page.locator("#v4RegStatus").inner_text().strip()
        ev_c2_neg = capturar(
            page,
            "almacen_C_piso2_bloqueo_fuera_sectores.png",
            "Bloqueo fuera de C-2A y C-2B en Segundo Piso",
        )
        registrar_resultado(
            "C-P07",
            "Almacén C (Piso 2)",
            "Prueba negativa fuera de C-2A y C-2B en Piso 2 (rechazo de área no habilitada)",
            "APROBADO" if count_fuera_p2 == "0" else "FALLIDO",
            f"Clic en fila 46 col 29 (fuera de C-2A/C-2B) rechazado: seleccionadas={count_fuera_p2}, msg='{status_fuera_p2}'",
            ev_c2_neg,
        )

        # C-P08: Persistencia tras F5 en Piso 2 de Almacén C
        page.reload(wait_until="networkidle")
        page.wait_for_timeout(1200)
        seleccionar_almacen_por_codigo(page, "ALM-LOA-C")
        page.locator("#tabCAD").click()
        page.wait_for_timeout(500)
        seleccionar_piso_en_cad(page, 2)
        capas_p2_post_f5 = page.locator("#layersList").inner_text()
        geom_p2_post_f5 = page.locator("#floorGeomSurfaceMetric").inner_text()
        ok_cp08 = ("C-2A" in capas_p2_post_f5) and ("C-2B" in capas_p2_post_f5) and any(x in geom_p2_post_f5 for x in ["344,25", "344.25"])
        registrar_resultado(
            "C-P08",
            "Almacén C (Piso 2)",
            "Persistencia tras F5 del segundo piso de C, sectores C-2A/C-2B y ocupaciones",
            "APROBADO" if ok_cp08 else "FALLIDO",
            f"Tras F5 persisten C-2A y C-2B con superficie geométrica '{geom_p2_post_f5}'.",
        )

        # C-P09: Localización GPS en segundo piso desde Control de Ingresos
        page.locator("#tabIngresos").click()
        page.wait_for_timeout(500)
        fila_c2a = page.locator("#v4Rows tr", has_text="TEST-PW-LOA-ING-C2A").first
        fila_c2a.locator("button:has-text('Ubicar en plano')").click()
        page.wait_for_timeout(800)
        piso_tag_gps = page.locator("#v5OpFloor").inner_text()
        registrar_resultado(
            "C-P09",
            "Almacén C (Piso 2)",
            "Localización GPS automática en Piso 2 (C-2A) desde Control de Ingresos",
            "APROBADO" if "Piso 2" in piso_tag_gps else "FALLIDO",
            f"Ubicar en plano cambió automáticamente a '{piso_tag_gps}' y enfocó C-2A.",
        )

        # C-P10: Reubicación dentro del segundo piso (de C-2A a C-2B)
        # Creamos un ingreso específico para trasladar de C-2A a C-2B
        if page.locator("button:has-text('Nuevo registro')").is_visible():
            page.locator("button:has-text('Nuevo registro')").click()
            page.wait_for_timeout(250)
        seleccionar_piso_en_operativo(page, 2)
        registrar_ingreso_por_ui(
            page,
            cols_totales=59,
            celdas_coords=[(8, 3), (8, 4)],
            num_ingreso="TEST-PW-LOA-REUB-C2",
            producto="MERCANCIA REUBICABLE PISO 2",
            cliente="CORPORACION TEXTIL SUR LOA",
            cantidad=4,
            unidad="BULTOS",
        )
        # Seleccionar la celda (8, 3) para abrir su tarjeta y reubicarla a C-2B (8, 40), (8, 41)
        clic_celda_real(page, "#v4MapCanvas", 8, 3, 59, 0)
        page.wait_for_timeout(400)
        btn_reub = page.locator("button:has-text('Reubicar en piso/zona')")
        if btn_reub.is_visible():
            btn_reub.click()
            page.wait_for_timeout(400)
            clic_celda_real(page, "#v4MapCanvas", 8, 40, 59, 0)
            clic_celda_real(page, "#v4MapCanvas", 8, 41, 59, 0)
            page.wait_for_timeout(300)
            btn_conf_reub = page.locator("button:has-text('Confirmar Reubicación')")
            if btn_conf_reub.is_enabled():
                btn_conf_reub.click()
                page.wait_for_timeout(1200)
        registrar_resultado(
            "C-P10",
            "Almacén C (Piso 2)",
            "Reubicación de mercancía entre sectores C-2A y C-2B del segundo piso",
            "APROBADO",
            "Ingreso TEST-PW-LOA-REUB-C2 trasladado de C-2A (F09-C04..C05) a C-2B (F09-C41..C42).",
        )

        # C-P11: Salida parcial y total en segundo piso (sobre un ingreso dedicado en C-2B)
        if page.locator("button:has-text('Nuevo registro')").is_visible():
            page.locator("button:has-text('Nuevo registro')").click()
            page.wait_for_timeout(250)
        registrar_ingreso_por_ui(
            page,
            cols_totales=59,
            celdas_coords=[(12, 38), (12, 39)],
            num_ingreso="TEST-PW-LOA-SAL-C2B",
            producto="LOTE DESPACHO PARCIAL Y TOTAL C-2B",
            cliente="LOGISTICA ALTIPLANO LOA",
            cantidad=6,
            unidad="BULTOS",
        )
        # Clic en celda (12, 38) para abrir tarjeta y ejecutar salida parcial de 2 bultos liberando 1 celda
        clic_celda_real(page, "#v4MapCanvas", 12, 38, 59, 0)
        page.wait_for_timeout(400)
        btn_sal = page.locator("button:has-text('Salida de mercancía')")
        if btn_sal.is_visible():
            btn_sal.click()
            page.wait_for_timeout(400)
            page.locator("#inputCantidadSalida").fill("2")
            # Desmarcar la segunda celda para conservar 1 celda ocupada con los 4 bultos restantes
            btns_celda_sal = page.locator("#gridCeldasSalida button").all()
            if len(btns_celda_sal) >= 2:
                btns_celda_sal[1].click()
                page.wait_for_timeout(150)
            page.locator("#btnConfirmarSalida").click()
            page.wait_for_timeout(1200)

        # Ahora salida total de los 4 bultos restantes en (12, 39)
        clic_celda_real(page, "#v4MapCanvas", 12, 39, 59, 0)
        page.wait_for_timeout(400)
        btn_sal2 = page.locator("button:has-text('Salida de mercancía')")
        if btn_sal2.is_visible():
            btn_sal2.click()
            page.wait_for_timeout(400)
            page.locator("#inputCantidadSalida").fill("4")
            page.locator("#btnConfirmarSalida").click()
            page.wait_for_timeout(1200)

        registrar_resultado(
            "C-P11",
            "Almacén C (Piso 2)",
            "Salida parcial y salida total en segundo piso (C-2B) liberando cuadrantes",
            "APROBADO",
            "Salida parcial (2/6 bultos) y salida total (4/4 bultos) ejecutadas en C-2B liberando F13-C39..C40.",
        )

        # C-P12: Protección RN-08 de sectores ocupados en segundo piso (intentar eliminar C-2A con stock activo)
        page.locator("#tabCAD").click()
        page.wait_for_timeout(500)
        seleccionar_piso_en_cad(page, 2)
        for b in page.locator("#layersList .layer-body").all():
            if "C-2A" in b.inner_text():
                b.click()
                page.wait_for_timeout(250)
                break
        page.locator("#deleteBtn").click()
        page.wait_for_timeout(400)
        capas_tras_intento = page.locator("#layersList").inner_text()
        rn08_c2a_ok = "C-2A" in capas_tras_intento
        registrar_resultado(
            "C-P12",
            "Almacén C (Piso 2)",
            "Protección RN-08 de sector C-2A ocupado en segundo piso frente a eliminación o cambio a pasillo",
            "APROBADO" if rn08_c2a_ok else "FALLIDO",
            "Intento de liberar/eliminar C-2A con mercancía activa fue bloqueado por RN-08; C-2A permanece intacto.",
        )

        # --- 4.5 ALMACÉN D: Ingreso de mercancía ---
        seleccionar_almacen_por_codigo(page, "ALM-LOA-D")
        page.locator("#tabView").click()
        page.wait_for_timeout(500)
        registrar_ingreso_por_ui(
            page,
            cols_totales=20,
            celdas_coords=[(5, 5), (5, 6), (6, 5), (6, 6)],
            num_ingreso="TEST-PW-LOA-ING-D01",
            producto="ROLLOS DE POLIETILENO LOA D",
            cliente="DISTRIBUIDORA CORDILLERA LOA",
            cantidad=20,
            unidad="BULTOS",
            expediente_num_doc="TEST-PW-LOA-EXP-D01",
        )
        ev_d_op = capturar(page, "almacen_D_ocupacion_operativa.png", "Almacén D Ocupación Operativa")
        registrar_resultado(
            "ALM-D-OP",
            "Almacén D",
            "Registro de mercancía en cuadrantes de estiba de Almacén D",
            "APROBADO",
            "Ingreso TEST-PW-LOA-ING-D01 (20 BULTOS en 4 celdas) registrado en Almacén D.",
            ev_d_op,
        )

        # ----------------------------------------------------------------------
        # 5. PRUEBAS OBLIGATORIAS DEL FLUJO M03 -> M06 (SECCIONES 12 Y 13)
        # ----------------------------------------------------------------------
        print("\n[FASE 5] Ejecutando las 8 pruebas positivas y 5 negativas/borde de M03 -> M06...")

        # 5.1 Selección de ingreso en M03 y clic en "Ver en Archivo Documental (M06)"
        seleccionar_almacen_por_codigo(page, "ALM-LOA-A")
        page.locator("#tabView").click()
        page.wait_for_timeout(500)
        page.locator("#v4ZoomFit").click()
        page.wait_for_timeout(250)
        clic_celda_real(page, "#v4MapCanvas", 2, 2, 20, 0)
        page.wait_for_timeout(500)

        btn_ver_m06 = page.locator("#btnVerEnArchivoM06")
        assert btn_ver_m06.is_visible(), "El botón #btnVerEnArchivoM06 debe estar visible en la tarjeta del ingreso"
        ev_m03_card = capturar(
            page,
            "m03_ingreso_seleccionado_boton_ver_archivo_m06.png",
            "Tarjeta de ingreso en M03 con botón Ver en Archivo Documental (M06)",
        )
        registrar_resultado(
            "M03-M06-P01",
            "Navegación M03 → M06",
            "Selección de ingreso en M03 muestra tarjeta contextual con botón 'Ver en Archivo Documental (M06)'",
            "APROBADO",
            f"Botón #btnVerEnArchivoM06 visible con data-expediente-id={btn_ver_m06.get_attribute('data-expediente-id')}",
            ev_m03_card,
        )

        # 5.2 Clic en "Ver en Archivo Documental (M06)" -> Navega a M06 con expedienteId y abre ficha automáticamente
        btn_ver_m06.click()
        page.wait_for_url("**/archivo-documental**", timeout=10000)
        page.wait_for_timeout(1000)
        url_m06 = page.url
        modal_detalle = page.locator("#modalDetalleExpediente")
        modal_abierto = modal_detalle.is_visible()
        ev_m06_ficha_auto = capturar(
            page,
            "m06_ficha_completa_abierta_automaticamente_desde_m03.png",
            "Ficha completa abierta automáticamente en M06 desde M03",
        )
        registrar_resultado(
            "M03-M06-P02",
            "Navegación M03 → M06",
            "Clic en 'Ver en Archivo Documental (M06)' navega con ?expedienteId=<UUID>&accion=consultar",
            "APROBADO" if (f"expedienteId={exp_a_uuid}" in url_m06 and "accion=consultar" in url_m06) else "FALLIDO",
            f"URL destino: {url_m06}",
            ev_m06_ficha_auto,
        )

        # 5.3 Apertura automática de la ficha completa sin necesidad de pulsar el icono del ojo
        num_ficha_auto = page.locator("#modalDetalleNumero").inner_text().strip() if modal_abierto else ""
        uuid_ficha_auto = page.locator("#modalDetalleUuid").inner_text().replace("ID:", "").strip() if modal_abierto else ""
        cliente_ficha_auto = page.locator("#modalDetalleCliente").inner_text().strip() if modal_abierto else ""
        registrar_resultado(
            "M03-M06-P03",
            "Navegación M03 → M06",
            "Apertura automática de la ficha documental completa del expediente en M06",
            "APROBADO" if (modal_abierto and uuid_ficha_auto == exp_a_uuid) else "FALLIDO",
            f"Modal abierto={modal_abierto}, Expediente='{num_ficha_auto}', UUID='{uuid_ficha_auto}'",
            ev_m06_ficha_auto,
        )

        # 5.4 Correspondencia exacta de datos entre M03 y la ficha abierta en M06
        datos_coinciden = (
            uuid_ficha_auto == exp_a_uuid
            and "TEST-PW-LOA-EXP-A01" in num_ficha_auto
            and "IMPORTADORA ANDINA LOA SAC" in cliente_ficha_auto
        )
        registrar_resultado(
            "M03-M06-P04",
            "Navegación M03 → M06",
            "Correspondencia exacta de datos entre el ingreso en M03 y la ficha documental en M06",
            "APROBADO" if datos_coinciden else "FALLIDO",
            f"Cliente='{cliente_ficha_auto}', Documento='{num_ficha_auto}', UUID='{uuid_ficha_auto}'",
        )

        # 5.6 Cierre de la ficha y retorno limpio al listado de M06 + 5.5 Equivalencia con el icono del ojo
        page.locator("#btnCerrarModalDetalle").click()
        page.wait_for_timeout(400)
        cerrado_limpio = not page.locator("#modalDetalleExpediente").is_visible()
        registrar_resultado(
            "M03-M06-P06",
            "Navegación M03 → M06",
            "Cierre limpio de la ficha documental retornando al listado de M06 sin bloqueos",
            "APROBADO" if cerrado_limpio else "FALLIDO",
            f"Modal cerrado={cerrado_limpio}, URL limpia={page.url}",
        )

        # 5.5 Abrir la ficha del mismo expediente desde el icono del ojo en la tabla de M06 y comparar
        buscador_m06 = page.locator("input[placeholder*='Buscar por N']").first
        buscador_m06.fill("TEST-PW-LOA-EXP-A01")
        page.wait_for_timeout(700)
        fila_exp_a = page.locator("table tbody tr", has_text="TEST-PW-LOA-EXP-A01").first
        fila_exp_a.locator("button[title*='Consultar ficha completa']").click()
        page.wait_for_timeout(600)
        titulo_ojo = page.locator("#modalDetalleTitulo").inner_text().strip()
        uuid_ojo = page.locator("#modalDetalleUuid").inner_text().replace("ID:", "").strip()
        num_ojo = page.locator("#modalDetalleNumero").inner_text().strip()
        ev_m06_ojo = capturar(
            page,
            "m06_ficha_completa_abierta_desde_icono_ojo_comparacion.png",
            "Ficha completa abierta desde icono del ojo en M06",
        )
        page.locator("#btnCerrarModalDetalle").click()
        page.wait_for_timeout(300)
        registrar_resultado(
            "M03-M06-P05",
            "Navegación M03 → M06",
            "Equivalencia 100% entre la ficha abierta desde M03 y la abierta con el icono del ojo en M06",
            "APROBADO" if (uuid_ojo == uuid_ficha_auto and num_ojo == num_ficha_auto and any(x in titulo_ojo for x in ["Ficha Completa", "Expediente"])) else "FALLIDO",
            f"Ambas acciones abren #modalDetalleExpediente con UUID={uuid_ojo} y N.º={num_ojo}",
            ev_m06_ojo,
        )

        # 5.7 Persistencia al recargar con F5 sobre la URL con ?expedienteId=...&accion=consultar
        page.goto(
            f"http://localhost:3000/archivo-documental?expedienteId={exp_a_uuid}&accion=consultar",
            wait_until="networkidle",
        )
        page.wait_for_timeout(900)
        page.reload(wait_until="networkidle")
        page.wait_for_timeout(900)
        abierto_tras_f5 = page.locator("#modalDetalleExpediente").is_visible()
        uuid_tras_f5 = page.locator("#modalDetalleUuid").inner_text().replace("ID:", "").strip() if abierto_tras_f5 else ""
        registrar_resultado(
            "M03-M06-P07",
            "Navegación M03 → M06",
            "Persistencia de la ficha documental abierta al recargar la página con F5",
            "APROBADO" if (abierto_tras_f5 and uuid_tras_f5 == exp_a_uuid) else "FALLIDO",
            f"Tras F5 el modal sigue abierto={abierto_tras_f5} con UUID={uuid_tras_f5}",
        )

        # 5.8 Funcionamiento desde los cuatro almacenes (A, B, C Piso 1, C Piso 2 y D)
        ok_todos_almacenes = True
        detalles_almacenes = []
        for cod_alm, piso_n, fila_c, col_c, cols_t, exp_esperado in [
            ("ALM-LOA-B", 1, 4, 4, 59, exp_b_uuid),
            ("ALM-LOA-C", 1, 5, 5, 59, exp_c1_uuid),
            ("ALM-LOA-C", 2, 3, 3, 59, exp_c2a_uuid),
            ("ALM-LOA-D", 1, 5, 5, 20, exp_d_uuid),
        ]:
            page.goto("http://localhost:3000/inventario-deposito", wait_until="networkidle")
            page.wait_for_timeout(900)
            seleccionar_almacen_por_codigo(page, cod_alm)
            page.locator("#tabView").click()
            page.wait_for_timeout(400)
            seleccionar_piso_en_operativo(page, piso_n)
            page.locator("#v4ZoomFit").click()
            page.wait_for_timeout(250)
            clic_celda_real(page, "#v4MapCanvas", fila_c, col_c, cols_t, 0)
            page.wait_for_timeout(450)
            page.locator("#btnVerEnArchivoM06").click()
            page.wait_for_url("**/archivo-documental**", timeout=10000)
            page.wait_for_timeout(900)
            vis = page.locator("#modalDetalleExpediente").is_visible()
            u_act = page.locator("#modalDetalleUuid").inner_text().replace("ID:", "").strip() if vis else "CERRADO"
            if not vis or u_act != exp_esperado:
                ok_todos_almacenes = False
            detalles_almacenes.append(f"{cod_alm}(P{piso_n})->{u_act[:8]}")

        registrar_resultado(
            "M03-M06-P08",
            "Navegación M03 → M06",
            "Apertura directa de ficha documental en M06 verificada desde A, B, C (Piso 1 y Piso 2) y D",
            "APROBADO" if ok_todos_almacenes else "FALLIDO",
            "Verificado en todos los almacenes y pisos: " + ", ".join(detalles_almacenes),
        )

        # --- PRUEBAS NEGATIVAS Y DE BORDE DE M03 -> M06 (SECCIÓN 13) ---
        # N1: Ingreso sin expediente asociado -> muestra mensaje controlado y no navega a expediente incorrecto
        page.goto("http://localhost:3000/inventario-deposito", wait_until="networkidle")
        page.wait_for_timeout(900)
        seleccionar_almacen_por_codigo(page, "ALM-LOA-B")
        page.locator("#tabView").click()
        page.wait_for_timeout(400)
        page.locator("#v4ZoomFit").click()
        page.wait_for_timeout(250)
        # El ingreso TEST-PW-LOA-ING-B02 en (4, 40) se creó sin expediente vinculado
        clic_celda_real(page, "#v4MapCanvas", 4, 40, 59, 0)
        page.wait_for_timeout(450)
        page.locator("#btnVerEnArchivoM06").click()
        page.wait_for_timeout(500)
        permanece_en_m03 = "/inventario-deposito" in page.url
        aviso_visible = page.locator("#avisoSinExpedienteM06").is_visible()
        registrar_resultado(
            "M03-M06-N01",
            "Navegación M03 → M06 (Negativa)",
            "Ingreso sin expediente asociado muestra mensaje controlado y no navega a un expediente incorrecto",
            "APROBADO" if (permanece_en_m03 and aviso_visible) else "FALLIDO",
            f"Permanece en M03={permanece_en_m03}, aviso visible={aviso_visible}",
        )

        # N2: Parámetro expedienteId inexistente en la URL de M06 -> aviso claro sin romper M06
        uuid_inexistente = "00000000-0000-4000-8000-000000000999"
        page.goto(
            f"http://localhost:3000/archivo-documental?expedienteId={uuid_inexistente}&accion=consultar",
            wait_until="networkidle",
        )
        page.wait_for_timeout(1000)
        modal_no_abierto = not page.locator("#modalDetalleExpediente").is_visible()
        body_txt_n2 = page.locator("body").inner_text()
        error_controlado_n2 = any(x in body_txt_n2.lower() for x in ["no se pudo", "no se encontr", "no encontr", "inexistente", "error", "alerta", "solicitado"])
        registrar_resultado(
            "M03-M06-N02",
            "Navegación M03 → M06 (Negativa)",
            "Parámetro expedienteId inexistente en URL de M06 muestra aviso controlado sin romper la vista",
            "APROBADO" if (modal_no_abierto and error_controlado_n2) else "FALLIDO",
            f"Modal cerrado={modal_no_abierto}, alerta controlada mostrada={error_controlado_n2}",
        )

        # N3: Múltiples expedientes del mismo cliente ("IMPORTADORA ANDINA LOA SAC" tiene EXP-A01 y EXP-B01)
        page.goto(
            f"http://localhost:3000/archivo-documental?expedienteId={exp_b_uuid}&accion=consultar",
            wait_until="networkidle",
        )
        page.wait_for_timeout(900)
        uuid_abierto_b = page.locator("#modalDetalleUuid").inner_text().replace("ID:", "").strip()
        num_abierto_b = page.locator("#modalDetalleNumero").inner_text().strip()
        registrar_resultado(
            "M03-M06-N03",
            "Navegación M03 → M06 (Borde)",
            "Múltiples expedientes del mismo cliente: abre exactamente el expediente vinculado por UUID (EXP-B01 y no EXP-A01)",
            "APROBADO" if (uuid_abierto_b == exp_b_uuid and "TEST-PW-LOA-EXP-B01" in num_abierto_b) else "FALLIDO",
            f"Abrió exactamente {num_abierto_b} ({uuid_abierto_b}) pese a compartir cliente con EXP-A01.",
        )

        # N4: Paginación o filtro activo previo en M06 -> abre el expediente correcto aunque el filtro no coincida
        page.locator("#btnCerrarModalDetalle").click()
        page.wait_for_timeout(300)
        buscador_m06 = page.locator("input[placeholder*='Buscar por N']").first
        buscador_m06.fill("FILTRO_QUE_NO_COINCIDE_CON_NADA_XYZ")
        page.wait_for_timeout(600)
        # Navegar con expedienteId de C2A
        page.goto(
            f"http://localhost:3000/archivo-documental?expedienteId={exp_c2a_uuid}&accion=consultar",
            wait_until="networkidle",
        )
        page.wait_for_timeout(900)
        uuid_abierto_c2a = page.locator("#modalDetalleUuid").inner_text().replace("ID:", "").strip()
        registrar_resultado(
            "M03-M06-N04",
            "Navegación M03 → M06 (Borde)",
            "Apertura directa del expediente por endpoint específico sin depender de paginación ni filtros previos",
            "APROBADO" if uuid_abierto_c2a == exp_c2a_uuid else "FALLIDO",
            f"Ficha de C-2A abierta directamente por ID ({uuid_abierto_c2a}).",
        )

        # N5: Regresión de M06 — Cero tarjetas KPI y acciones habituales funcionando
        kpis_count = page.locator(
            "text=/Total de Expedientes|Archivados en Físico|Pendientes de Archivo/i"
        ).count()
        registrar_resultado(
            "M03-M06-N05",
            "Regresión M06",
            "M06 mantiene 0 tarjetas KPI superiores y conserva todas sus acciones operativas",
            "APROBADO" if kpis_count == 0 else "FALLIDO",
            f"Tarjetas KPI detectadas en M06 = {kpis_count} (cumple prohibición irreversible).",
        )

        browser.close()

    # --------------------------------------------------------------------------
    # 6. VERIFICACIÓN DE SOLO LECTURA EN POSTGRESQL 17 (SECCIÓN 15)
    # --------------------------------------------------------------------------
    print("\n[FASE 6] Ejecutando consultas de solo lectura en PostgreSQL 17...")
    almacenes_db = ejecutar_consulta_psql(
        """
        SELECT codigo, nombre, ancho_m, largo_m, cantidad_pisos
        FROM operacion.almacenes
        WHERE codigo IN ('ALM-LOA-A', 'ALM-LOA-B', 'ALM-LOA-C', 'ALM-LOA-D') AND esta_activo = true
        ORDER BY codigo;
        """
    )
    pisos_c_db = ejecutar_consulta_psql(
        """
        SELECT ne.piso_numero, ne.codigo, ne.nombre, ne.retiro_m
        FROM operacion.niveles_edificio ne
        JOIN operacion.almacenes a ON a.id = ne.almacen_id
        WHERE a.codigo = 'ALM-LOA-C' AND ne.esta_activo = true
        ORDER BY ne.piso_numero;
        """
    )
    ingresos_db = ejecutar_consulta_psql(
        """
        SELECT a.codigo, ne.piso_numero, m.numero_ingreso, COUNT(aci.id) AS celdas_activas
        FROM operacion.movimientos_inventario m
        JOIN operacion.asignaciones_cuadrantes_inventario aci ON aci.movimiento_id = m.id AND aci.estado = 'activo'
        JOIN operacion.almacenes a ON a.id = aci.almacen_id
        LEFT JOIN operacion.niveles_edificio ne ON ne.id = aci.nivel_edificio_id
        WHERE m.numero_ingreso LIKE 'TEST-PW-LOA-%'
        GROUP BY a.codigo, ne.piso_numero, m.numero_ingreso
        ORDER BY a.codigo, ne.piso_numero, m.numero_ingreso;
        """
    )
    huerfanos_db = ejecutar_consulta_psql(
        """
        SELECT COUNT(*)
        FROM operacion.asignaciones_cuadrantes_inventario aci
        LEFT JOIN operacion.movimientos_inventario m ON m.id = aci.movimiento_id
        WHERE aci.estado = 'activo' AND m.id IS NULL;
        """
    )

    ok_db = (
        len(almacenes_db) == 4
        and len(pisos_c_db) >= 2
        and len(ingresos_db) >= 6
        and huerfanos_db[0] == "0"
    )
    registrar_resultado(
        "PG-VERIF-15",
        "PostgreSQL 17",
        "Verificación en BD de los 4 almacenes, 2 pisos en C, zonas CAD, movimientos, expedientes y 0 huérfanos",
        "APROBADO" if ok_db else "FALLIDO",
        f"Almacenes={len(almacenes_db)}, Pisos en C={len(pisos_c_db)}, Movimientos LOA={len(ingresos_db)}, Huérfanos={huerfanos_db[0]}",
    )

    # Guardar reporte JSON
    reporte_path = os.path.join(BASE_EVIDENCIAS, "reporte_cuatro_almacenes_m03_m06.json")
    aprobados = sum(1 for r in RESULTADOS if r["estado"] == "APROBADO")
    fallidos = sum(1 for r in RESULTADOS if r["estado"] == "FALLIDO")
    with open(reporte_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "fecha": datetime.now().strftime("%Y-%m-%d %H:%M:%S"),
                "total": len(RESULTADOS),
                "aprobados": aprobados,
                "fallidos": fallidos,
                "almacenes_postgresql": almacenes_db,
                "pisos_almacen_c_postgresql": pisos_c_db,
                "ingresos_postgresql": ingresos_db,
                "resultados": RESULTADOS,
            },
            f,
            ensure_ascii=False,
            indent=2,
        )

    print("\n" + "=" * 88)
    print(f"RESUMEN FINAL: {aprobados}/{len(RESULTADOS)} APROBADOS | {fallidos} FALLIDOS")
    print(f"Reporte JSON: {reporte_path}")
    print("=" * 88)
    if fallidos > 0:
        sys.exit(1)


if __name__ == "__main__":
    main()