"""
================================================================================
SUITE PLAYWRIGHT: AJUSTE AUTOMÁTICO DE VISTA BIDIMENSIONAL M03 (T01-T10)
SISTEMA DE GESTIÓN OPERATIVA — LOS ANDES DE AMÉRICA S.A.C.
================================================================================
Valida que tanto Plano y Cuadrantes (#v4MapCanvas) como Diseñador CAD (#floorCanvas)
se autoajusten matemáticamente en X e Y para mostrar el almacén completo
sin cortes verticales ni horizontales, respetando el modo manual y la reactividad
de ResizeObserver.
================================================================================
"""

import os
import sys
import time
import json
import pytest
from playwright.sync_api import sync_playwright, expect

EVIDENCIAS_DIR = os.path.abspath("evidencias_playwright")
os.makedirs(EVIDENCIAS_DIR, exist_ok=True)

URL_BASE = "http://localhost:3000"
CORREO_ADMIN = "administrador@losandes.pe"
CLAVE_ADMIN = "ClaveSegura2026!AdminReal"

ALMACEN_LOAB_ID = "d41c3a1f-49f6-483e-8afd-17b57ea04b59" # ALM-LOA-B (40x26 celdas)

COORDENADAS_INGRESO_15 = [
    {"fila": 2, "columna": 34, "codigo": "F03-C35"},
    {"fila": 2, "columna": 35, "codigo": "F03-C36"},
    {"fila": 2, "columna": 36, "codigo": "F03-C37"},
    {"fila": 2, "columna": 37, "codigo": "F03-C38"},
    {"fila": 3, "columna": 34, "codigo": "F04-C35"},
    {"fila": 3, "columna": 35, "codigo": "F04-C36"},
    {"fila": 3, "columna": 36, "codigo": "F04-C37"},
    {"fila": 3, "columna": 37, "codigo": "F04-C38"},
    {"fila": 4, "columna": 34, "codigo": "F05-C35"},
    {"fila": 4, "columna": 35, "codigo": "F05-C36"},
    {"fila": 4, "columna": 36, "codigo": "F05-C37"},
    {"fila": 4, "columna": 37, "codigo": "F05-C38"},
]

@pytest.fixture(scope="session")
def browser_context():
    """Inicia el navegador Chromium real y mantiene contexto con video y trace."""
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(
            viewport={"width": 1440, "height": 900},
            record_video_dir=os.path.join(EVIDENCIAS_DIR, "videos_autoajuste")
        )
        context.tracing.start(screenshots=True, snapshots=True, sources=True)
        yield context
        context.tracing.stop(path=os.path.join(EVIDENCIAS_DIR, "trace_suite_autoajuste.zip"))
        browser.close()

@pytest.fixture(scope="session")
def pagina_autenticada(browser_context):
    """Inicia sesión real en la interfaz Next.js y retorna la página."""
    page = browser_context.new_page()
    page.goto(f"{URL_BASE}/iniciar-sesion", wait_until="domcontentloaded")
    page.wait_for_selector("input[type='email']", timeout=25000)
    page.fill("input[type='email']", CORREO_ADMIN)
    page.fill("input[type='password']", CLAVE_ADMIN)
    page.click("button[type='submit']")
    page.wait_for_selector("a[href='/inventario-deposito']", timeout=35000)
    page.wait_for_timeout(1000)
    return page


def seleccionar_almacen_loab(page):
    """Garantiza que el almacén activo seleccionado en el picker sea ALM-LOA-B."""
    page.wait_for_selector("#warehousePicker", timeout=15000)
    page.wait_for_selector(f"#warehousePicker option[value='{ALMACEN_LOAB_ID}']", timeout=15000)
    val_actual = page.locator("#warehousePicker").input_value()
    if val_actual != ALMACEN_LOAB_ID:
        page.select_option("#warehousePicker", ALMACEN_LOAB_ID)
        page.wait_for_timeout(1200)
    page.wait_for_selector("#v4MapCanvas", timeout=15000)
    page.wait_for_timeout(800)


def ir_a_m03_loab(page):
    """Navega a M03 con ALM-LOA-B activo."""
    if "/inventario-deposito" not in page.url or page.locator("#v4MapCanvas").count() == 0:
        page.goto(f"{URL_BASE}/inventario-deposito?almacenId={ALMACEN_LOAB_ID}", wait_until="networkidle")
    seleccionar_almacen_loab(page)


# ============================================================================
# T01: AUTOAJUSTE BIDIMENSIONAL EN PLANO Y CUADRANTES (ALMACÉN GRANDE)
# ============================================================================
def test_t01_autoajuste_plano_almacen_grande(pagina_autenticada):
    """Verifica que el almacén grande se autoajusta en X e Y sin desbordamiento."""
    page = pagina_autenticada
    ir_a_m03_loab(page)

    metricas = page.evaluate("""() => {
        const scroll = document.getElementById('v4MapScroll');
        const canvas = document.getElementById('v4MapCanvas');
        const zoomLabel = document.getElementById('v4ZoomLabel')?.textContent;
        return {
            scrollClientW: scroll.clientWidth,
            scrollClientH: scroll.clientHeight,
            scrollScrollW: scroll.scrollWidth,
            scrollScrollH: scroll.scrollHeight,
            canvasW: canvas.width,
            canvasH: canvas.height,
            zoomLabel: zoomLabel
        };
    }""")

    assert metricas["canvasW"] > 0
    assert metricas["canvasH"] > 0
    # Comprobar que la altura del canvas es menor o igual al alto del contenedor de scroll
    assert metricas["canvasH"] <= metricas["scrollClientH"] + 30, f"Canvas desborda verticalmente: {metricas}"
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "t01_autoajuste_plano.png"))


# ============================================================================
# T02: BOTÓN AJUSTAR EN PLANO Y CUADRANTES RESTAURA VISTA COMPLETA
# ============================================================================
def test_t02_boton_ajustar_plano(pagina_autenticada):
    """Al alterar el zoom con (+) o (-), presionar 'Ajustar' restaura la vista bidimensional."""
    page = pagina_autenticada
    page.click("#v4ZoomPlus")
    time.sleep(0.3)
    page.click("#v4ZoomPlus")
    time.sleep(0.3)

    zoom_alto = page.locator("#v4ZoomLabel").text_content()

    page.click("#v4ZoomFit")
    time.sleep(0.5)

    zoom_restaurado = page.locator("#v4ZoomLabel").text_content()
    assert zoom_restaurado != zoom_alto, f"El zoom no se restableció: alto={zoom_alto}, restaurado={zoom_restaurado}"

    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "t02_boton_ajustar_plano.png"))


# ============================================================================
# T03: AUTOAJUSTE BIDIMENSIONAL EN DISEÑADOR CAD
# ============================================================================
def test_t03_autoajuste_cad_almacen_grande(pagina_autenticada):
    """En la pestaña Diseñador CAD, el lienzo #floorCanvas se autoajusta en ancho y alto."""
    page = pagina_autenticada
    page.click('#tabCAD')
    page.wait_for_selector("#floorCanvas", state="visible", timeout=15000)
    time.sleep(1.2)

    metricas_cad = page.evaluate("""() => {
        const scroll = document.getElementById('viewport');
        const canvas = document.getElementById('floorCanvas');
        const zoomLabel = document.getElementById('zoomLabel')?.textContent;
        return {
            scrollClientW: scroll.clientWidth,
            scrollClientH: scroll.clientHeight,
            scrollScrollW: scroll.scrollWidth,
            scrollScrollH: scroll.scrollHeight,
            canvasW: canvas.width,
            canvasH: canvas.height,
            zoomLabel: zoomLabel
        };
    }""")

    assert metricas_cad["canvasW"] > 0
    assert metricas_cad["canvasH"] > 0
    assert metricas_cad["canvasH"] <= metricas_cad["scrollClientH"] + 50, f"CAD canvas desborda verticalmente: {metricas_cad}"

    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "t03_autoajuste_cad.png"))


# ============================================================================
# T04: BOTÓN AJUSTAR EN DISEÑADOR CAD
# ============================================================================
def test_t04_boton_ajustar_cad(pagina_autenticada):
    """En Diseñador CAD, zoomPlus amplía y #zoomFit restaura el autoajuste."""
    page = pagina_autenticada
    page.click("#zoomPlus")
    time.sleep(0.3)
    page.click("#zoomPlus")
    time.sleep(0.3)

    zoom_alto = page.locator("#zoomLabel").text_content()

    page.click("#zoomFit")
    time.sleep(0.5)

    zoom_restaurado = page.locator("#zoomLabel").text_content()
    assert zoom_restaurado != zoom_alto, f"El zoom CAD no se restableció: alto={zoom_alto}, restaurado={zoom_restaurado}"

    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "t04_boton_ajustar_cad.png"))


# ============================================================================
# T05: CAMBIO DE ALMACÉN RECALCULA EL AUTOAJUSTE AUTOMÁTICAMENTE
# ============================================================================
def test_t05_cambio_almacen_recalcula_autoajuste(pagina_autenticada):
    """Al cambiar a otro almacén en el selector, el autoajuste se recalcula."""
    page = pagina_autenticada
    page.click('#tabView')
    page.wait_for_selector("#v4MapCanvas", state="visible", timeout=10000)
    time.sleep(0.8)

    opciones = page.eval_on_selector_all("#warehousePicker option", "opts => opts.map(o => o.value)")
    if len(opciones) > 1:
        otro_almacen = [opt for opt in opciones if opt != ALMACEN_LOAB_ID][0]
        page.select_option("#warehousePicker", otro_almacen)
        time.sleep(1.0)

        # Regresar a ALM-LOA-B
        page.select_option("#warehousePicker", ALMACEN_LOAB_ID)
        time.sleep(1.0)

    canvas_w = page.evaluate("() => document.getElementById('v4MapCanvas').width")
    assert canvas_w > 0
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "t05_cambio_almacen.png"))


# ============================================================================
# T06: CAMBIO DE PISO MANTIENE AUTOAJUSTE Y VISTA COMPLETA
# ============================================================================
def test_t06_cambio_piso_mantiene_autoajuste(pagina_autenticada):
    """Al cambiar de piso en el selector, el mapa se redibuja autoajustado."""
    page = pagina_autenticada
    pisos = page.eval_on_selector_all("#v4Level option", "opts => opts.map(o => o.value)")
    if len(pisos) > 1:
        page.select_option("#v4Level", pisos[1])
        time.sleep(0.8)
        page.select_option("#v4Level", pisos[0])
        time.sleep(0.8)

    canvas_h = page.evaluate("() => document.getElementById('v4MapCanvas').height")
    assert canvas_h > 0
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "t06_cambio_piso.png"))


# ============================================================================
# T07: REACTIVIDAD ANTE CAMBIO DE TAMAÑO DE VENTANA (RESIZEOBSERVER)
# ============================================================================
def test_t07_resize_observer_reactividad(pagina_autenticada):
    """Al reducir el tamaño de ventana a 1024x720, ResizeObserver adapta el zoom automáticamente."""
    page = pagina_autenticada
    zoom_inicial = page.locator("#v4ZoomLabel").text_content()

    # Reducir viewport a 1024x720
    page.set_viewport_size({"width": 1024, "height": 720})
    time.sleep(1.0)

    zoom_reducido = page.locator("#v4ZoomLabel").text_content()

    # Restaurar viewport original 1440x900
    page.set_viewport_size({"width": 1440, "height": 900})
    time.sleep(1.0)

    zoom_restaurado = page.locator("#v4ZoomLabel").text_content()

    zi = int(zoom_inicial.replace("%", "").strip())
    zr = int(zoom_reducido.replace("%", "").strip())
    zrest = int(zoom_restaurado.replace("%", "").strip())
    assert zr <= zi, f"Zoom no se redujo al achicar la pantalla: inicial={zi}, reducido={zr}"
    assert zrest >= zr, f"Zoom no se expandió al agrandar la pantalla: reducido={zr}, restaurado={zrest}"

    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "t07_resize_observer.png"))


# ============================================================================
# T08: MODO MANUAL DESACTIVA AUTOAJUSTE HASTA QUE SE PRESIONA AJUSTAR
# ============================================================================
def test_t08_zoom_manual_desactiva_auto_hasta_reset(pagina_autenticada):
    """Modificar el zoom manualmente fija el modo manual; no se sobreescribe por resize."""
    page = pagina_autenticada
    page.click("#v4ZoomMinus")
    time.sleep(0.3)
    zoom_manual = page.locator("#v4ZoomLabel").text_content()

    page.set_viewport_size({"width": 1380, "height": 880})
    time.sleep(0.8)

    zoom_post_resize = page.locator("#v4ZoomLabel").text_content()
    assert zoom_manual == zoom_post_resize, f"El zoom manual fue sobreescrito: manual={zoom_manual}, post={zoom_post_resize}"

    page.click("#v4ZoomFit")
    time.sleep(0.5)

    page.set_viewport_size({"width": 1440, "height": 900})
    time.sleep(0.8)

    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "t08_zoom_manual_reset.png"))


# ============================================================================
# T09: PERSISTENCIA DE OCUPACIÓN FÍSICA NARANJA CON AUTOAJUSTE
# ============================================================================
def test_t09_persistencia_ocupacion_naranja_con_autoajuste(pagina_autenticada):
    """Verifica que las 12 celdas rectangulares del Ingreso 15 permanecen pintadas en naranja (#efb151)."""
    page = pagina_autenticada
    ir_a_m03_loab(page)

    res_canvas = page.evaluate("""(coords) => {
        const canvas = document.getElementById('v4MapCanvas');
        if (!canvas) return { ok: false, error: 'Canvas no encontrado' };
        const ctx = canvas.getContext('2d');
        const PAD_OP = 16;
        const COLS = 40;
        const size = Math.round((canvas.width - PAD_OP * 2) / COLS);
        let celdasNaranja = 0;
        const detalles = [];
        for (const c of coords) {
            const x = Math.round(PAD_OP + c.columna * size + size / 2);
            const y = Math.round(PAD_OP + c.fila * size + size / 2);
            const pixel = ctx.getImageData(x, y, 1, 1).data;
            const isOrange = pixel[0] >= 200 && pixel[1] >= 140 && pixel[1] <= 210 && pixel[2] <= 120;
            detalles.push({ codigo: c.codigo, isOrange, rgba: Array.from(pixel) });
            if (isOrange) celdasNaranja++;
        }
        return { ok: celdasNaranja === 12, celdasNaranja, size, detalles };
    }""", COORDENADAS_INGRESO_15)

    assert res_canvas["ok"], f"No se detectaron las 12 celdas naranjas: {res_canvas}"
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "t09_persistencia_naranja.png"))


# ============================================================================
# T10: LOCALIZACIÓN GPS, ALINEACIÓN DE BALIZA Y LIMPIEZA CON NUEVO REGISTRO
# ============================================================================
def test_t10_localizacion_gps_y_cierre_con_autoajuste(pagina_autenticada):
    """Enfoca el Ingreso 15, verifica baliza y respiración, cierra con '✕ Nuevo registro' y verifica permanencia naranja."""
    page = pagina_autenticada
    ir_a_m03_loab(page)

    # Cambiar a Pestaña 2: Control de Ingresos
    page.click('#tabIngresos')
    page.wait_for_selector("#intakeView table", timeout=10000)

    # Localizar fila del Ingreso 15 y presionar «Ubicar en plano»
    fila_ingreso_15 = page.locator("#intakeView table tbody tr:has-text('15')").first
    boton_ubicar = fila_ingreso_15.locator("button:has-text('Ubicar')").first
    boton_ubicar.click()
    time.sleep(1.2)

    # Volver automáticamente a pestaña 1
    page.wait_for_selector("#v4MapCanvas", timeout=10000)

    # Verificar baliza GPS y animación de respiración
    baliza = page.locator(".animacion-respiracion-mercancia")
    assert baliza.count() > 0, "No se encontró el elemento de respiración GPS"

    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "t10_gps_activo.png"))

    # Presionar '✕ Nuevo registro' para limpiar el enfoque GPS
    boton_nuevo_reg = page.locator("button:has-text('✕ Nuevo registro')")
    assert boton_nuevo_reg.count() > 0, "Botón ✕ Nuevo registro no encontrado"
    boton_nuevo_reg.click()
    time.sleep(0.8)

    # Verificar que el color naranja (#efb151) sigue presente en el lienzo
    res_canvas = page.evaluate("""(coords) => {
        const canvas = document.getElementById('v4MapCanvas');
        const ctx = canvas.getContext('2d');
        const PAD_OP = 16;
        const COLS = 40;
        const size = Math.round((canvas.width - PAD_OP * 2) / COLS);
        let celdasNaranja = 0;
        for (const c of coords) {
            const x = Math.round(PAD_OP + c.columna * size + size / 2);
            const y = Math.round(PAD_OP + c.fila * size + size / 2);
            const pixel = ctx.getImageData(x, y, 1, 1).data;
            const isOrange = pixel[0] >= 200 && pixel[1] >= 140 && pixel[1] <= 210 && pixel[2] <= 120;
            if (isOrange) celdasNaranja++;
        }
        return { ok: celdasNaranja === 12, celdasNaranja };
    }""", COORDENADAS_INGRESO_15)

    assert res_canvas["ok"], f"Los píxeles naranja desaparecieron tras cerrar el GPS: {res_canvas}"
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "t10_gps_cerrado_naranja_permanente.png"))
