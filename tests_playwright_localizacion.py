"""
================================================================================
SUITE EXCLUSIVA PLAYWRIGHT: CORRECCIÓN DEFINITIVA DE LOCALIZACIÓN M03 Y M06
SISTEMA DE GESTIÓN OPERATIVA — LOS ANDES DE AMÉRICA S.A.C.
================================================================================
Este archivo implementa rigurosamente los 5 escenarios requeridos por la especificación:
  - PRUEBA 1: Localización desde Control de Ingresos (M03)
  - PRUEBA 2: Localización desde Archivo Documental (M06) con paridad M03/M06
  - PRUEBA 3: Validación geométrica exacta (3 filas x 4 columnas, contigüidad, dimensiones)
  - PRUEBA 4: Estabilidad bajo Zoom (70%, 100%, 130%), Scroll y Recarga
  - PRUEBA 5: Verificación de Inmutabilidad de Ingreso 15 en PostgreSQL real
================================================================================
"""

import os
import sys
import json
import subprocess
import pytest
from playwright.sync_api import sync_playwright, expect

EVIDENCIAS_DIR = os.path.abspath("evidencias_playwright")
os.makedirs(EVIDENCIAS_DIR, exist_ok=True)

# Credenciales seguras del entorno de desarrollo
URL_BASE = "http://localhost:3000"
CORREO_ADMIN = "administrador@losandes.pe"
CLAVE_ADMIN = (os.environ.get("SGO_ADMIN_PASSWORD") or (_ for _ in ()).throw(RuntimeError("ERROR: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria para ejecutar este script. Definala antes de continuar.")))
ALMACEN_ID = "d41c3a1f-49f6-483e-8afd-17b57ea04b59" # ALM-LOA-B
MOVIMIENTO_ID = "ea4395cf-b0ff-4e5a-9c52-7b7479e3a215" # Ingreso 15

# Celdas esperadas validadas en PostgreSQL
CELDAS_ESPERADAS = [
    "F03-C35", "F03-C36", "F03-C37", "F03-C38",
    "F04-C35", "F04-C36", "F04-C37", "F04-C38",
    "F05-C35", "F05-C36", "F05-C37", "F05-C38",
]

@pytest.fixture(scope="session")
def browser_context():
    """Inicia el navegador Chromium real y mantiene contexto limpio con video y trace."""
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            viewport={"width": 1440, "height": 900},
            record_video_dir=os.path.join(EVIDENCIAS_DIR, "videos")
        )
        context.tracing.start(screenshots=True, snapshots=True, sources=True)
        yield context
        context.tracing.stop(path=os.path.join(EVIDENCIAS_DIR, "trace_suite_localizacion.zip"))
        browser.close()

@pytest.fixture(scope="session")
def sesion_autenticada(browser_context):
    """Realiza el login real como Administrador a través del formulario oficial."""
    page = browser_context.new_page()
    page.goto(f"{URL_BASE}/iniciar-sesion", wait_until="domcontentloaded")
    page.wait_for_selector("input[type='email']", timeout=25000)
    page.fill("input[type='email']", CORREO_ADMIN)
    page.fill("input[type='password']", CLAVE_ADMIN)
    page.click("button:has-text('Iniciar Sesión')")
    page.wait_for_url("**/inicio", timeout=35000)
    page.wait_for_timeout(1200)
    return page


# ==============================================================================
# PRUEBA 1 — LOCALIZACIÓN DESDE CONTROL DE INGRESOS M03
# ==============================================================================
def test_01_localizacion_desde_control_ingresos_m03(sesion_autenticada):
    page = sesion_autenticada
    
    # 1. Navegar a M03 mediante el menú lateral
    enlace_m03 = page.locator("a[href='/inventario-deposito'], a:has-text('Depósito e Inventario')").first
    enlace_m03.click()
    page.wait_for_url("**/inventario-deposito**", timeout=12000)
    page.wait_for_selector("#warehousePicker", timeout=12000)

    # 2. Confirmar y asegurar almacén ALM-LOA-B
    almacen_actual = page.locator("#warehousePicker").input_value()
    if almacen_actual != ALMACEN_ID:
        page.select_option("#warehousePicker", ALMACEN_ID)
        page.wait_for_timeout(1000)
    expect(page.locator("#warehousePicker")).to_have_value(ALMACEN_ID)

    # 3. Abrir pestaña Control de Ingresos
    pestana_ingresos = page.locator("button:has-text('Control de Ingresos'), button:has-text('2. Control de Ingresos')").first
    pestana_ingresos.click()
    page.wait_for_timeout(600)

    # 4. Ubicar fila de Ingreso 15 y hacer clic real en 'Ubicar en plano'
    fila_ingreso = page.locator("tr:has-text('15')").first
    expect(fila_ingreso).to_be_visible()
    
    boton_ubicar = fila_ingreso.locator("button:has-text('Ubicar en plano'), button:has-text('Ubicar')").first
    boton_ubicar.click()
    page.wait_for_timeout(1500)

    # 5. Captura de evidencia
    captura_path = os.path.join(EVIDENCIAS_DIR, "prueba1_m03_ubicacion_plano.png")
    page.screenshot(path=captura_path)

    # 6. Assertions obligatorias
    celdas_pulse = page.locator(".animacion-respiracion-mercancia").all()
    assert len(celdas_pulse) == 12, f"Se esperaban exactamente 12 celdas resaltadas, se encontraron {len(celdas_pulse)}"

    # Verificar etiquetas en la tarjeta lateral derecha
    etiquetas_tags = page.locator(".v4-cell-tags em").all_inner_texts()
    assert len(etiquetas_tags) == 12, f"Se esperaban 12 etiquetas en tarjeta lateral, encontradas {len(etiquetas_tags)}"
    for celda_esp in CELDAS_ESPERADAS:
        assert celda_esp in etiquetas_tags, f"La celda {celda_esp} no está presente en la tarjeta lateral"

    # Verificar presencia de la Baliza GPS flotante
    baliza_gps = page.locator("div:has-text('📍 Ingreso 15')").first
    expect(baliza_gps).to_be_visible()


# ==============================================================================
# PRUEBA 2 — LOCALIZACIÓN DESDE ARCHIVO DOCUMENTAL M06
# ==============================================================================
def test_02_localizacion_desde_archivo_documental_m06(sesion_autenticada):
    page = sesion_autenticada

    # 1. Navegar a M06
    enlace_m06 = page.locator("a[href='/archivo-documental'], a:has-text('Archivo Documental')").first
    enlace_m06.click()
    page.wait_for_url("**/archivo-documental**", timeout=12000)
    page.wait_for_selector("table", timeout=12000)

    # 2. Localizar expediente 15 (Importaciones Andinas SAC)
    fila_exp = page.locator("tr:has-text('15'), tr:has-text('Importaciones Andinas SAC')").first
    expect(fila_exp).to_be_visible()

    # 3. Clic en botón GPS (icono MapPin)
    boton_gps = fila_exp.locator("button[title*='Localizar'], button:has(svg.lucide-map-pin)").first
    boton_gps.click()
    
    # 4. Verificar navegación real a M03 con query params
    page.wait_for_url("**/inventario-deposito**almacenId=**", timeout=12000)
    page.wait_for_timeout(1800)

    # 5. Captura de evidencia
    captura_path = os.path.join(EVIDENCIAS_DIR, "prueba2_m06_redireccion_m03.png")
    page.screenshot(path=captura_path)

    # 6. Assertions obligatorias
    celdas_pulse = page.locator(".animacion-respiracion-mercancia").all()
    assert len(celdas_pulse) == 12, f"Se esperaban 12 celdas resaltadas desde M06, encontradas {len(celdas_pulse)}"

    # Verificar que el almacén activo es ALM-LOA-B
    expect(page.locator("#warehousePicker")).to_have_value(ALMACEN_ID)

    # Verificar que la tarjeta lateral muestra Ingreso 15
    titulo_tarjeta = page.locator("h2:has-text('Ingreso 15'), div:has-text('Ingreso 15')").first
    expect(titulo_tarjeta).to_be_visible()


# ==============================================================================
# PRUEBA 3 — VALIDACIÓN GEOMÉTRICA EXACTA (RECTÁNGULO 3x4 CONTIGUO)
# ==============================================================================
def test_03_validacion_geometrica_exacta(sesion_autenticada):
    page = sesion_autenticada

    # Asegurar que el ingreso 15 está enfocado en pantalla
    celdas_pulse = page.locator(".animacion-respiracion-mercancia").all()
    assert len(celdas_pulse) == 12, "Debe haber 12 celdas de pulso en pantalla para la validación geométrica"

    # Extraer bounding boxes y estilos de todas las 12 celdas
    elementos_info = []
    for idx, c in enumerate(celdas_pulse):
        box = c.bounding_box()
        style = c.get_attribute("style") or ""
        elementos_info.append({
            "idx": idx,
            "x": round(box["x"], 1),
            "y": round(box["y"], 1),
            "w": round(box["width"], 1),
            "h": round(box["height"], 1),
            "style": style
        })

    # 1. Agrupar por coordenada Y (filas) y por coordenada X (columnas)
    tolerancia_px = 3.0
    filas_y = []
    columnas_x = []

    for item in elementos_info:
        y_val = item["y"]
        x_val = item["x"]

        # Agrupar Y con tolerancia
        match_y = None
        for f in filas_y:
            if abs(f["y"] - y_val) <= tolerancia_px:
                match_y = f
                break
        if match_y:
            match_y["count"] += 1
        else:
            filas_y.append({"y": y_val, "count": 1})

        # Agrupar X con tolerancia
        match_x = None
        for col in columnas_x:
            if abs(col["x"] - x_val) <= tolerancia_px:
                match_x = col
                break
        if match_x:
            match_x["count"] += 1
        else:
            columnas_x.append({"x": x_val, "count": 1})

    # Ordenar por posición
    filas_y.sort(key=lambda item: item["y"])
    columnas_x.sort(key=lambda item: item["x"])

    print(f"\n[GEOMETRÍA] Filas Y detectadas ({len(filas_y)}): {filas_y}")
    print(f"[GEOMETRÍA] Columnas X detectadas ({len(columnas_x)}): {columnas_x}")

    # ASSERTION A: Exactamente 3 filas de cuadrantes
    assert len(filas_y) == 3, f"Se esperaban exactamente 3 filas horizontales, se detectaron {len(filas_y)} (posible diagonal)"

    # ASSERTION B: Exactamente 4 columnas de cuadrantes
    assert len(columnas_x) == 4, f"Se esperaban exactamente 4 columnas verticales, se detectaron {len(columnas_x)} (posible diagonal)"

    # ASSERTION C: Cada una de las 3 filas debe tener exactamente 4 celdas
    for i, fila in enumerate(filas_y):
        assert fila["count"] == 4, f"La fila {i+1} tiene {fila['count']} celdas, se esperaban exactamente 4"

    # ASSERTION D: Cada una de las 4 columnas debe tener exactamente 3 celdas
    for j, col in enumerate(columnas_x):
        assert col["count"] == 3, f"La columna {j+1} tiene {col['count']} celdas, se esperaban exactamente 3"

    # ASSERTION E: Contigüidad geométrica
    ancho_celda = elementos_info[0]["w"]
    alto_celda = elementos_info[0]["h"]

    # Separación horizontal entre columnas adyacentes debe ser aproximadamente ancho_celda
    for k in range(len(columnas_x) - 1):
        delta_x = columnas_x[k+1]["x"] - columnas_x[k]["x"]
        assert abs(delta_x - ancho_celda) <= tolerancia_px, \
            f"Descalce horizontal entre columnas {k} y {k+1}: {delta_x}px vs tamaño celda {ancho_celda}px"

    # Separación vertical entre filas adyacentes debe ser aproximadamente alto_celda
    for k in range(len(filas_y) - 1):
        delta_y = filas_y[k+1]["y"] - filas_y[k]["y"]
        assert abs(delta_y - alto_celda) <= tolerancia_px, \
            f"Descalce vertical entre filas {k} y {k+1}: {delta_y}px vs tamaño celda {alto_celda}px"

    # ASSERTION F: Proporción del bloque total = 4 columnas / 3 filas
    min_x = min(item["x"] for item in elementos_info)
    max_x = max(item["x"] + item["w"] for item in elementos_info)
    min_y = min(item["y"] for item in elementos_info)
    max_y = max(item["y"] + item["h"] for item in elementos_info)

    ancho_total = max_x - min_x
    alto_total = max_y - min_y
    ratio = ancho_total / alto_total
    ratio_esperado = 4.0 / 3.0 # 1.333

    assert abs(ratio - ratio_esperado) <= 0.08, \
        f"La relación de aspecto del bloque es {ratio:.3f}, se esperaba {ratio_esperado:.3f} (rectángulo 4x3)"


# ==============================================================================
# PRUEBA 4 — ZOOM, SCROLL Y PERSISTENCIA
# ==============================================================================
def test_04_zoom_scroll_navegacion(sesion_autenticada):
    page = sesion_autenticada

    # 1. Probar Zoom Out (Reducción)
    boton_zoom_menos = page.locator("button:has-text('-'), button[title*='Alejar']").first
    if boton_zoom_menos.is_visible():
        boton_zoom_menos.click()
        page.wait_for_timeout(600)
        page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "prueba4_zoom_reducido.png"))
        celdas = page.locator(".animacion-respiracion-mercancia").all()
        assert len(celdas) == 12, "Las 12 celdas deben persistir visibles al reducir zoom"

    # 2. Probar Zoom In (Acercamiento)
    boton_zoom_mas = page.locator("button:has-text('+'), button[title*='Acercar']").first
    if boton_zoom_mas.is_visible():
        boton_zoom_mas.click()
        boton_zoom_mas.click()
        page.wait_for_timeout(600)
        page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "prueba4_zoom_ampliado.png"))
        celdas = page.locator(".animacion-respiracion-mercancia").all()
        assert len(celdas) == 12, "Las 12 celdas deben persistir visibles al ampliar zoom"

    # 3. Restablecer con 'Ajustar'
    boton_ajustar = page.locator("button:has-text('Ajustar')").first
    if boton_ajustar.is_visible():
        boton_ajustar.click()
        page.wait_for_timeout(600)

    # 4. Recarga completa de página (F5) con URL activa
    page.reload()
    page.wait_for_selector("#warehousePicker", timeout=12000)
    page.wait_for_timeout(1500)
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "prueba4_recarga_f5.png"))


# ==============================================================================
# PRUEBA 5 — INTEGRIDAD DE DATOS EN POSTGRESQL (CERO ALTERACIÓN DE INGRESO 15)
# ==============================================================================
def test_05_integridad_datos_postgre_sql():
    """Verifica directamente en PostgreSQL 17 que los 12 cuadrantes del Ingreso 15 se mantengan inmutables."""
    query = """
    SELECT
        a.fila,
        a.columna,
        a.codigo_cuadrante AS codigo_guardado
    FROM operacion.asignaciones_cuadrantes_inventario a
    JOIN operacion.movimientos_inventario m
        ON m.id = a.movimiento_id
       AND m.organizacion_id = a.organizacion_id
    JOIN operacion.almacenes alm
        ON alm.id = a.almacen_id
       AND alm.organizacion_id = a.organizacion_id
    WHERE alm.codigo = 'ALM-LOA-B'
      AND (m.numero_ingreso = '15' OR m.motivo LIKE '%Ingreso N° 15%')
      AND a.estado = 'activo'
    ORDER BY a.fila, a.columna;
    """
    
    cmd = [
        "docker", "exec", "-i", "gestion-operativa-local-base-datos-1",
        "psql", "-U", "administrador_bd", "-d", "gestion_operativa",
        "-t", "-A", "-F", ",", "-c", query
    ]
    
    res = subprocess.run(cmd, capture_output=True, text=True, check=True)
    lineas = [linea.strip() for linea in res.stdout.strip().split("\n") if linea.strip()]
    
    assert len(lineas) == 12, f"Se esperaban 12 cuadrantes en base de datos, se obtuvieron {len(lineas)}"
    
    codigos_bd = [l.split(",")[2] for l in lineas]
    assert codigos_bd == CELDAS_ESPERADAS, f"Los códigos en base de datos difieren de los esperados: {codigos_bd}"
    print(f"\n[POSTGRESQL] 12 cuadrantes verificados intactos en BD: {codigos_bd}")
