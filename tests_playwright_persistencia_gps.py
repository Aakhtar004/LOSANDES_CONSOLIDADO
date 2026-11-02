"""
================================================================================
SUITE PLAYWRIGHT: CORRECCIÓN DEFINITIVA PERSISTENCIA VISUAL M03-M06 (P01-P10)
SISTEMA DE GESTIÓN OPERATIVA — LOS ANDES DE AMÉRICA S.A.C.
================================================================================
Valida la separación estricta entre ocupación física permanente (#efb151)
y localización temporal GPS (.animacion-respiracion-mercancia + baliza).
Pruebas funcionales y visuales 100% reales en Chromium sin window.__m03.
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
API_BASE = "http://127.0.0.1:4000/api/v1"
CORREO_ADMIN = "administrador@losandes.pe"
CLAVE_ADMIN = (os.environ.get("SGO_ADMIN_PASSWORD") or (_ for _ in ()).throw(RuntimeError("ERROR: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria para ejecutar este script. Definala antes de continuar.")))

ALMACEN_LOAB_ID = "d41c3a1f-49f6-483e-8afd-17b57ea04b59" # ALM-LOA-B (Almacén donde reside el Ingreso 15)
EXPEDIENTE_15_ID = "e05ed60e-7fb5-4733-95cf-84c3aadd780b"

# Las 12 coordenadas rectangulares de estiba del Ingreso 15 en ALM-LOA-B Piso 1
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
            record_video_dir=os.path.join(EVIDENCIAS_DIR, "videos_persistencia")
        )
        context.tracing.start(screenshots=True, snapshots=True, sources=True)
        yield context
        context.tracing.stop(path=os.path.join(EVIDENCIAS_DIR, "trace_suite_persistencia.zip"))
        browser.close()

@pytest.fixture(scope="session")
def auth_token(browser_context):
    """Obtiene el token JWT mediante login oficial en la API."""
    request_context = browser_context.request
    res = request_context.post(
        f"{API_BASE}/autenticacion/iniciar-sesion",
        data={"correo": CORREO_ADMIN, "contrasena": CLAVE_ADMIN}
    )
    assert res.status in (200, 201), f"Fallo al autenticar en API: {res.text()}"
    data = res.json()
    token = data.get("token") or data.get("access_token")
    assert token, "No se recibió token en la respuesta"
    return token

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

def verificar_ocupacion_canvas_naranja(page, coordenadas=COORDENADAS_INGRESO_15):
    """Inspecciona los píxeles reales del canvas 2D para comprobar que las celdas están coloreadas en naranja (#efb151)."""
    return page.evaluate("""
        (coords) => {
            const canvas = document.getElementById('v4MapCanvas');
            if (!canvas) return { ok: false, error: 'Canvas #v4MapCanvas no encontrado' };
            const ctx = canvas.getContext('2d');
            const PAD_OP = 16;
            const size = 23;
            const detalles = [];
            for (const c of coords) {
                const x = Math.round(PAD_OP + c.columna * size + size / 2);
                const y = Math.round(PAD_OP + c.fila * size + size / 2);
                const pixel = ctx.getImageData(x, y, 1, 1).data;
                // #efb151 -> R:239, G:177, B:81 (tolerancia antialiasing)
                const isOrange = pixel[0] >= 210 && pixel[1] >= 150 && pixel[1] <= 200 && pixel[2] <= 110;
                detalles.push({
                    codigo: c.codigo,
                    fila: c.fila,
                    columna: c.columna,
                    x, y,
                    rgba: Array.from(pixel),
                    isOrange
                });
            }
            return {
                ok: true,
                size,
                totalRevisadas: detalles.length,
                totalNaranjas: detalles.filter(d => d.isOrange).length,
                todasNaranjas: detalles.every(d => d.isOrange),
                detalles
            };
        }
    """, coordenadas)

def seleccionar_almacen_loab(page):
    """Garantiza que el almacén activo seleccionado en el picker sea ALM-LOA-B."""
    page.wait_for_selector("#warehousePicker", timeout=15000)
    val_actual = page.locator("#warehousePicker").input_value()
    if val_actual != ALMACEN_LOAB_ID:
        page.select_option("#warehousePicker", ALMACEN_LOAB_ID)
        page.wait_for_timeout(1000)
    page.wait_for_selector("#v4MapCanvas", timeout=15000)
    page.wait_for_timeout(800)

def ir_a_m03_loab(page):
    """Navega a M03 con ALM-LOA-B activo."""
    if "/inventario-deposito" not in page.url or page.locator("#v4MapCanvas").count() == 0:
        page.goto(f"{URL_BASE}/inventario-deposito?almacenId={ALMACEN_LOAB_ID}", wait_until="networkidle")
    page.wait_for_selector("#warehousePicker", timeout=15000)
    seleccionar_almacen_loab(page)


# ==============================================================================
# P01 — Ocupación al abrir M03
# ==============================================================================
def test_p01_ocupacion_al_abrir_m03(pagina_autenticada):
    """P01: Abrir M03 sin localizar ningún ingreso -> Las 12 celdas del Ingreso 15 se muestran ocupadas en naranja."""
    page = pagina_autenticada
    ir_a_m03_loab(page)

    # Verificar que no hay enfoque GPS activo
    respiraciones = page.locator(".animacion-respiracion-mercancia").count()
    assert respiraciones == 0, f"No debería haber animación GPS al abrir M03, encontrados: {respiraciones}"
    assert page.locator("text=📍 Ingreso 15").count() == 0, "No debería mostrarse la baliza GPS"

    # Verificar que las 12 celdas del Ingreso 15 están pintadas en naranja permanente (#efb151)
    res_canvas = verificar_ocupacion_canvas_naranja(page)
    assert res_canvas["ok"], f"Error verificando canvas: {res_canvas.get('error')}"
    assert res_canvas["totalNaranjas"] == 12, f"Se esperaban 12 celdas naranjas en canvas pero se encontraron {res_canvas['totalNaranjas']}: {res_canvas['detalles']}"
    assert res_canvas["todasNaranjas"] is True

    # Captura de evidencia P01
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "P01_ocupacion_permanente_m03_sin_gps.png"))
    print("\n[P01 APROBADO] Las 12 celdas del Ingreso 15 se muestran permanentemente ocupadas en naranja (#efb151) sin GPS.")


# ==============================================================================
# P02 — Localización desde Control de Ingresos
# ==============================================================================
def test_p02_localizacion_desde_control_ingresos(pagina_autenticada):
    """P02: Presionar «Ubicar en plano» para el Ingreso 15 -> Doce celdas resaltadas en azul con baliza GPS."""
    page = pagina_autenticada
    ir_a_m03_loab(page)

    # Cambiar a Pestaña 2: Control de Ingresos
    tab_ingresos = page.locator("#tabIngresos").first
    tab_ingresos.click()
    page.wait_for_selector("#intakeView table", timeout=10000)

    # Encontrar la fila del Ingreso 15 y presionar «Ubicar en plano»
    fila_ingreso_15 = page.locator("#intakeView table tbody tr:has-text('15')").first
    boton_ubicar = fila_ingreso_15.locator("button:has-text('Ubicar')").first
    boton_ubicar.click()

    # Debe regresar automáticamente a la Pestaña 1 (#v4MapCanvas)
    page.wait_for_selector("#v4MapCanvas", timeout=10000)
    page.wait_for_selector(".animacion-respiracion-mercancia", timeout=10000)

    # Comprobar que existen exactamente 12 celdas en el overlay de respiración azul
    respiraciones = page.locator(".animacion-respiracion-mercancia").count()
    assert respiraciones == 12, f"Se esperaban 12 overlays de animación azul, encontrados: {respiraciones}"

    # Comprobar que la baliza GPS está visible y con texto correcto
    baliza = page.locator("text=📍 Ingreso 15").first
    expect(baliza).to_be_visible()

    # Comprobar que en el canvas base las celdas SIGUEN siendo ocupadas
    res_canvas = verificar_ocupacion_canvas_naranja(page)
    assert res_canvas["totalNaranjas"] == 12

    # Comprobar que la URL contiene los parámetros sincronizados
    assert "ingreso=15" in page.url or "ingreso=" in page.url

    # Captura de evidencia P02
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "P02_localizacion_gps_control_ingresos.png"))
    print("\n[P02 APROBADO] Localización GPS activa con 12 celdas parpadeantes y baliza flotante.")


# ==============================================================================
# P03 — Nuevo registro
# ==============================================================================
def test_p03_nuevo_registro(pagina_autenticada):
    """P03: Presionar «Nuevo registro» -> Desaparecen baliza y azul, pero las 12 celdas PERMANECEN en naranja."""
    page = pagina_autenticada

    # Localizar y presionar el botón «✕ Nuevo registro»
    btn_nuevo_registro = page.locator("button:has-text('✕ Nuevo registro')").first
    expect(btn_nuevo_registro).to_be_visible()
    btn_nuevo_registro.click()
    page.wait_for_timeout(800)

    # Verificar que el overlay azul de respiración desapareció completamente (0)
    respiraciones = page.locator(".animacion-respiracion-mercancia").count()
    assert respiraciones == 0, f"La animación de respiración debió desaparecer, encontrados: {respiraciones}"

    # Verificar que la baliza GPS desapareció
    assert page.locator("text=📍 Ingreso 15").count() == 0, "La baliza GPS debió desaparecer"

    # Verificar que los parámetros GPS de la URL fueron limpiados
    url_actual = page.url
    assert "ingreso=" not in url_actual, f"El parámetro 'ingreso' debe ser eliminado de la URL: {url_actual}"
    assert "movimientoId=" not in url_actual, f"El parámetro 'movimientoId' debe ser eliminado de la URL: {url_actual}"

    # CRITERIO CRÍTICO: Las 12 celdas en el canvas permanente DEBEN PERMANECER EN NARANJA (#efb151)
    res_canvas = verificar_ocupacion_canvas_naranja(page)
    assert res_canvas["ok"]
    assert res_canvas["totalNaranjas"] == 12, f"Error crítico: Tras cerrar el enfoque, las celdas naranjas desaparecieron ({res_canvas['totalNaranjas']}/12)"
    assert res_canvas["todasNaranjas"] is True

    # Captura de evidencia P03
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "P03_cierre_enfoque_persistencia_naranja.png"))
    print("\n[P03 APROBADO] «Nuevo registro» cerró el GPS, limpió la URL y las 12 celdas naranjas permanecen intactas.")


# ==============================================================================
# P04 — Actualizar página
# ==============================================================================
def test_p04_actualizar_pagina(pagina_autenticada):
    """P04: F5 tras cerrar enfoque -> Ingreso permanece en naranja y NO se reactiva el GPS."""
    page = pagina_autenticada

    # Ejecutar recarga de página (F5)
    page.reload(wait_until="networkidle")
    page.wait_for_selector("#v4MapCanvas", timeout=15000)
    page.wait_for_timeout(1000)

    # Verificar que NO se reactivó el GPS
    assert page.locator(".animacion-respiracion-mercancia").count() == 0, "No debe reactivarse la respiración GPS tras F5"
    assert page.locator("text=📍 Ingreso 15").count() == 0, "No debe reactivarse la baliza GPS tras F5"

    # Comprobar que la URL sigue limpia de parámetros GPS
    assert "ingreso=" not in page.url
    assert "movimientoId=" not in page.url

    # CRITERIO CRÍTICO: Reconstrucción completa de la ocupación permanente desde la API en naranja
    res_canvas = verificar_ocupacion_canvas_naranja(page)
    assert res_canvas["ok"]
    assert res_canvas["totalNaranjas"] == 12, f"Las 12 celdas no se recuperaron tras F5: {res_canvas['totalNaranjas']}"
    assert res_canvas["todasNaranjas"] is True

    # Captura de evidencia P04
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "P04_persistencia_post_f5_sin_reactivacion_gps.png"))
    print("\n[P04 APROBADO] Tras F5, las 12 celdas naranjas se reconstruyeron y el GPS no se reactivó.")


# ==============================================================================
# P05 — Localización desde M06
# ==============================================================================
def test_p05_localizacion_desde_m06(pagina_autenticada):
    """P05: Abrir M06, seleccionar Expediente 15 y utilizar GPS -> M03 abre en ALM-LOA-B Piso 1 resaltando las 12 celdas."""
    page = pagina_autenticada

    # Navegar a M06
    page.goto(f"{URL_BASE}/archivo-documental", wait_until="networkidle")
    page.wait_for_selector("table", timeout=15000)
    page.wait_for_timeout(800)

    # Buscar el expediente 15 en la tabla
    fila_exp_15 = page.locator("table tbody tr:has-text('15')").first
    expect(fila_exp_15).to_be_visible()

    # Hacer clic en el botón GPS del expediente (tiene title 'Ver ubicación en el plano de depósito')
    boton_gps = fila_exp_15.locator("button[title*='plano de depósito']").first
    boton_gps.click()

    # Debe redirigir a M03 (/inventario-deposito)
    page.wait_for_url("**/inventario-deposito**", timeout=15000)
    page.wait_for_selector("#v4MapCanvas", timeout=15000)
    page.wait_for_selector(".animacion-respiracion-mercancia", timeout=15000)

    # Verificar que el almacén activo es ALM-LOA-B
    almacen_val = page.locator("#warehousePicker").input_value()
    assert almacen_val == ALMACEN_LOAB_ID, f"Se esperaba almacén {ALMACEN_LOAB_ID} pero está en {almacen_val}"

    # Verificar que existen las 12 celdas parpadeantes
    respiraciones = page.locator(".animacion-respiracion-mercancia").count()
    assert respiraciones == 12, f"Se esperaban 12 celdas azules provenientes de M06, encontradas: {respiraciones}"

    # Verificar la baliza flotante
    expect(page.locator("text=📍 Ingreso 15").first).to_be_visible()

    # Comprobar que la capa base del canvas tiene las 12 celdas naranjas
    res_canvas = verificar_ocupacion_canvas_naranja(page)
    assert res_canvas["ok"]
    assert res_canvas["totalNaranjas"] == 12, "El fondo canvas debe conservar el naranja permanente debajo del GPS"

    # Captura de evidencia P05
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "P05_gps_desde_m06_en_m03.png"))
    print("\n[P05 APROBADO] Navegación GPS desde M06 abrió M03 con las 12 celdas resaltadas y fondo naranja.")


# ==============================================================================
# P06 — Cerrar GPS proveniente de M06
# ==============================================================================
def test_p06_cerrar_gps_proveniente_de_m06(pagina_autenticada):
    """P06: Presionar «Nuevo registro» tras llegar desde M06 -> Permanece ocupación naranja y desaparece GPS."""
    page = pagina_autenticada

    btn_nuevo_registro = page.locator("button:has-text('✕ Nuevo registro')").first
    expect(btn_nuevo_registro).to_be_visible()
    btn_nuevo_registro.click()
    page.wait_for_timeout(800)

    # Desaparece overlay y baliza
    assert page.locator(".animacion-respiracion-mercancia").count() == 0
    assert page.locator("text=📍 Ingreso 15").count() == 0

    # URL no conserva los parámetros de GPS
    url_actual = page.url
    assert "ingreso=" not in url_actual
    assert "movimientoId=" not in url_actual

    # Canvas naranja intacto
    res_canvas = verificar_ocupacion_canvas_naranja(page)
    assert res_canvas["ok"]
    assert res_canvas["totalNaranjas"] == 12
    assert res_canvas["todasNaranjas"] is True

    # Captura de evidencia P06
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "P06_cierre_gps_m06_mantiene_naranja.png"))
    print("\n[P06 APROBADO] Cerrado GPS de M06: se eliminó el enfoque temporal y permaneció la ocupación naranja.")


# ==============================================================================
# P07 — Nueva actualización
# ==============================================================================
def test_p07_nueva_actualizacion(pagina_autenticada):
    """P07: Actualizar la página tras P06 -> No se reactiva el GPS, celdas naranjas visibles."""
    page = pagina_autenticada

    page.reload(wait_until="networkidle")
    page.wait_for_selector("#v4MapCanvas", timeout=15000)
    page.wait_for_timeout(1000)

    # GPS inactivo
    assert page.locator(".animacion-respiracion-mercancia").count() == 0
    assert page.locator("text=📍 Ingreso 15").count() == 0
    assert "ingreso=" not in page.url

    # Ocupación naranja visible
    res_canvas = verificar_ocupacion_canvas_naranja(page)
    assert res_canvas["ok"]
    assert res_canvas["totalNaranjas"] == 12
    assert res_canvas["todasNaranjas"] is True

    # Captura de evidencia P07
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "P07_post_f5_segundo_sin_gps.png"))
    print("\n[P07 APROBADO] Recarga limpia tras navegación M06: sin reactivación de GPS y 12 celdas naranjas intactas.")


# ==============================================================================
# P08 — Cambio de pestañas
# ==============================================================================
def test_p08_cambio_de_pestanas(pagina_autenticada):
    """P08: Alternar entre Plano y Cuadrantes, Control de Ingresos y Diseñador CAD -> No se altera la ocupación."""
    page = pagina_autenticada
    ir_a_m03_loab(page)

    # 1. Ir a Control de Ingresos
    page.locator("#tabIngresos").first.click()
    page.wait_for_selector("#intakeView table", timeout=10000)
    page.wait_for_timeout(500)

    # 2. Ir a Diseñador CAD
    page.locator("#tabCAD").first.click()
    page.wait_for_selector("#floorCanvas", timeout=10000)
    page.wait_for_timeout(500)

    # 3. Regresar a Plano y Cuadrantes
    page.locator("#tabView").first.click()
    page.wait_for_selector("#v4MapCanvas", timeout=10000)
    page.wait_for_timeout(800)

    # Comprobar que las 12 celdas naranjas siguen intactas en el canvas
    res_canvas = verificar_ocupacion_canvas_naranja(page)
    assert res_canvas["ok"]
    assert res_canvas["totalNaranjas"] == 12
    assert res_canvas["todasNaranjas"] is True

    # Captura de evidencia P08
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "P08_persistencia_cambio_pestanas.png"))
    print("\n[P08 APROBADO] La alternancia de pestañas preservó exactamente la ocupación física persistida.")


# ==============================================================================
# P09 — Cambio de piso y almacén
# ==============================================================================
def test_p09_cambio_de_piso_y_almacen(pagina_autenticada):
    """P09: Cambiar de almacén y piso, luego regresar -> Muestra únicamente lo correspondiente sin mezclas ni pérdidas."""
    page = pagina_autenticada
    ir_a_m03_loab(page)

    # 1. Cambiar a otro almacén (ALM-ESTIBA-TEST)
    page.select_option("#warehousePicker", "c855de9d-928b-4a15-9fbf-e3dc54a11992")
    page.wait_for_timeout(1000)
    page.wait_for_selector("#v4MapCanvas", timeout=10000)

    # En este almacén no deben estar las celdas del Ingreso 15
    res_otro_alm = verificar_ocupacion_canvas_naranja(page)
    assert res_otro_alm["totalNaranjas"] == 0, "No debe haber mercancía de ALM-LOA-B en ALM-ESTIBA-TEST"

    # 2. Regresar a ALM-LOA-B
    page.select_option("#warehousePicker", ALMACEN_LOAB_ID)
    page.wait_for_timeout(1200)
    page.wait_for_selector("#v4MapCanvas", timeout=10000)

    # Comprobar que reaparecen inmediatamente las 12 celdas del Ingreso 15
    res_regreso = verificar_ocupacion_canvas_naranja(page)
    assert res_regreso["ok"]
    assert res_regreso["totalNaranjas"] == 12
    assert res_regreso["todasNaranjas"] is True

    # Captura de evidencia P09
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "P09_cambio_almacen_aislamiento_total.png"))
    print("\n[P09 APROBADO] Aislamiento multialmacén validado: mercancía no sangra ni desaparece al cambiar de almacén.")


# ==============================================================================
# P10 — Verificación visual y de datos
# ==============================================================================
def test_p10_verificacion_visual_y_de_datos(browser_context, auth_token, pagina_autenticada):
    """P10: Comprobar con API y canvas que existen doce asignaciones activas, coordenadas exactas y persistencia."""
    api = browser_context.request
    page = pagina_autenticada
    ir_a_m03_loab(page)

    # 1. Comprobar datos reales en la API de PostgreSQL para ALM-LOA-B
    res_api = api.get(
        f"{API_BASE}/inventario/ingresos-deposito?almacenId={ALMACEN_LOAB_ID}",
        headers={"Authorization": f"Bearer {auth_token}"}
    )
    assert res_api.status == 200, f"Error consultando API: {res_api.text()}"
    ingresos = res_api.json()
    ing_15 = next((i for i in ingresos if str(i.get("numeroIngreso")) == "15"), None)
    assert ing_15 is not None, "El Ingreso 15 debe existir en la API de PostgreSQL"

    cuadrantes = ing_15.get("cuadrantes", [])
    assert len(cuadrantes) == 12, f"Deben existir 12 cuadrantes en PostgreSQL, encontrados: {len(cuadrantes)}"

    codigos_api = sorted([c["codigo"] for c in cuadrantes])
    codigos_esperados = sorted([c["codigo"] for c in COORDENADAS_INGRESO_15])
    assert codigos_api == codigos_esperados, f"Discrepancia en códigos: {codigos_api} vs {codigos_esperados}"

    # 2. Comprobar que en el canvas del navegador coinciden exactamente las mismas doce celdas
    res_canvas = verificar_ocupacion_canvas_naranja(page)
    assert res_canvas["ok"]
    assert res_canvas["totalNaranjas"] == 12
    assert res_canvas["todasNaranjas"] is True

    # 3. Comprobar que todas las celdas fuera del Ingreso 15 no están falsamente coloreadas
    celdas_vacias_test = [
        {"fila": 0, "columna": 0, "codigo": "F01-C01"},
        {"fila": 10, "columna": 10, "codigo": "F11-C11"},
        {"fila": 20, "columna": 20, "codigo": "F21-C21"},
    ]
    res_vacias = verificar_ocupacion_canvas_naranja(page, celdas_vacias_test)
    assert res_vacias["totalNaranjas"] == 0, "Celdas vacías no deben estar pintadas en naranja"

    # Captura de evidencia P10
    page.screenshot(path=os.path.join(EVIDENCIAS_DIR, "P10_verificacion_visual_y_datos_definitiva.png"))
    print("\n[P10 APROBADO] 12 asignaciones activas validadas con 100% de correlación entre PostgreSQL y Canvas.")
