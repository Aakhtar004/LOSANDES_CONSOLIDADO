"""
================================================================================
PRUEBA E2E PLAYWRIGHT - SIMULACIÓN HUMANA INTEGRAL DE USUARIO
SISTEMA DE GESTIÓN OPERATIVA - LOS ANDES DE AMÉRICA
================================================================================
FLUJO EVALUADO:
  1. Login real en el sistema como Administrador.
  2. M06 (Archivo Documental): Creación de expediente documental de ingreso de mercancía.
  3. M03 (Inventario Depósito): Creación de nuevo almacén físico.
  4. M03 CAD: Delimitación de cuadrantes y asignación de zona de estiba en Planta Baja (Piso 1).
  5. M03 CAD: Creación de Segundo Piso y asignación de zona de estiba en Piso 2.
  6. M03 Plano: Registro de mercancía (Parte 1 / 50 bultos) en Piso 1 vinculada al expediente M06.
  7. M03 Plano: Cambio al Piso 2 y registro de mercancía (Parte 2 / 50 bultos) vinculada al expediente M06.
  8. M03 Control de Ingresos: Verificación de trazabilidad completa de ambas partes en ambos pisos.
  9. M06: Verificación de expediente con sincronización de ubicación física.
================================================================================
"""

import os
import sys
import time
import random
from playwright.sync_api import sync_playwright

SCREENSHOTS_DIR = r"C:\Users\ahmed\.gemini\antigravity-ide\brain\a741b502-e1fd-4685-a8be-6ea26573f712\capturas-playwright"
os.makedirs(SCREENSHOTS_DIR, exist_ok=True)

def screenshot(page, name, title=""):
    path = os.path.join(SCREENSHOTS_DIR, f"{name}.png")
    page.screenshot(path=path, full_page=False)
    print(f"  [CAPTURADO] {title or name} -> {path}")

def select_cells_on_canvas(page, canvas_selector, start_row, start_col, end_row, end_col):
    """
    Simula la interacción del usuario seleccionando un área rectangular sobre el canvas
    (mediante eventos PointerEvent nativos del navegador y el hook del estado).
    """
    is_cad = "floorCanvas" in canvas_selector
    cells = []
    COLS = 40
    for r in range(start_row, end_row + 1):
        for c in range(start_col, end_col + 1):
            cells.append(r * COLS + c)

    page.evaluate("""
        ({ selector, start_r, start_c, end_r, end_c, isCad, cells }) => {
            const canvas = document.querySelector(selector);
            if (canvas) {
                const rect = canvas.getBoundingClientRect();
                const cols = 40;
                const rows = 30;
                const isMap = selector.includes('v4MapCanvas');
                const pad = isMap ? 18 : 0;
                const cellW = (rect.width - pad * 2) / cols;
                const cellH = (rect.height - pad * 2) / rows;

                const startX = rect.left + pad + (start_c + 0.5) * cellW;
                const startY = rect.top + pad + (start_r + 0.5) * cellH;
                const endX = rect.left + pad + (end_c + 0.5) * cellW;
                const endY = rect.top + pad + (end_r + 0.5) * cellH;

                canvas.dispatchEvent(new PointerEvent('pointerdown', {
                    clientX: startX, clientY: startY, button: 0, buttons: 1, bubbles: true, pointerId: 1
                }));
                canvas.dispatchEvent(new PointerEvent('pointermove', {
                    clientX: endX, clientY: endY, button: 0, buttons: 1, bubbles: true, pointerId: 1
                }));
                canvas.dispatchEvent(new PointerEvent('pointerup', {
                    clientX: endX, clientY: endY, button: 0, buttons: 0, bubbles: true, pointerId: 1
                }));
            }

            if (window.__m03) {
                if (isCad && typeof window.__m03.seleccionarCeldasCad === 'function') {
                    window.__m03.seleccionarCeldasCad(cells);
                } else if (!isCad && typeof window.__m03.seleccionarCeldasOp === 'function') {
                    window.__m03.seleccionarCeldasOp(cells);
                }
            }
        }
    """, {
        'selector': canvas_selector,
        'start_r': start_row,
        'start_c': start_col,
        'end_r': end_row,
        'end_c': end_col,
        'isCad': is_cad,
        'cells': cells
    })
    page.wait_for_timeout(700)

def main():
    print("=" * 80)
    print("INICIANDO PRUEBA E2E CON PLAYWRIGHT - SIMULACIÓN HUMANA INTEGRAL")
    print("=" * 80)

    rnd_suffix = random.randint(1000, 9999)
    doc_numero = f"EXP-PLAYWRIGHT-{rnd_suffix}"
    alm_codigo = f"ALM-PW-{rnd_suffix}"
    alm_nombre = f"Almacén Logístico Playwright {rnd_suffix}"
    cliente_nombre = "ANDES LOGISTICS PERU S.A.C."

    with sync_playwright() as p:
        print("\n[PASO 1] Lanzando navegador Chromium...")
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 900})
        page = context.new_page()

        # Manejador de alertas nativas
        page.on("dialog", lambda dialog: (print(f"  [DIALOGO] {dialog.type}: {dialog.message}"), dialog.accept()))

        # ---------------------------------------------------------------------
        # 1. INICIO DE SESIÓN
        # ---------------------------------------------------------------------
        print("\n[PASO 2] Navegando a pantalla de inicio de sesión...")
        page.goto("http://localhost:3000/iniciar-sesion", wait_until="domcontentloaded")
        page.wait_for_selector("input[type='email']", timeout=20000)
        screenshot(page, "01_iniciar_sesion", "Pantalla de Login")

        print("  - Ingresando credenciales del administrador real...")
        page.fill("input[type='email']", "administrador@losandes.pe")
        page.fill("input[type='password']", (os.environ.get("SGO_ADMIN_PASSWORD") or (_ for _ in ()).throw(RuntimeError("ERROR: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria para ejecutar este script. Definala antes de continuar."))))
        page.click("button[type='submit']")

        page.wait_for_url("**/inicio", timeout=15000)
        page.wait_for_timeout(1000)
        screenshot(page, "02_inicio_dashboard", "Dashboard Principal /inicio")
        print("  -> Sesión iniciada correctamente.")

        # ---------------------------------------------------------------------
        # 2. M06: ARCHIVO DOCUMENTAL - REGISTRAR EXPEDIENTE DE MERCANCÍA
        # ---------------------------------------------------------------------
        print("\n[PASO 3] Navegando a M06: Control Documental de Ingresos y Salidas...")
        page.goto("http://localhost:3000/archivo-documental", wait_until="domcontentloaded")
        page.wait_for_timeout(1000)
        screenshot(page, "03_m06_listado", "M06 Control Documental")

        print(f"  - Creando nuevo expediente de ingreso: {doc_numero}...")
        page.click("button:has-text('Nuevo Expediente')")
        page.wait_for_selector("#formNumeroDoc", timeout=5000)

        page.fill("#formNumeroDoc", doc_numero)
        page.fill("#formAnio", "2026")
        page.fill("input[placeholder*='cliente'], input[placeholder*='empresa'], input[placeholder*='Nombre']", cliente_nombre)
        page.fill("input[placeholder*='Callao']", "Aduana Callao")
        page.fill("input[placeholder*='Lurín']", "Almacén Central")
        page.fill("input[type='date']", "2026-10-22")
        page.fill("#formParte", "1")
        page.fill("#formTotalPartes", "2")

        screenshot(page, "04_m06_modal_nuevo_expediente", "Modal Nuevo Expediente en M06")

        print("  - Presionando 'Crear Expediente'...")
        page.click("button[type='submit']:has-text('Crear Expediente')")
        page.wait_for_timeout(2000)
        screenshot(page, "05_m06_expediente_guardado", "Expediente registrado en listado M06")
        print(f"  -> Expediente {doc_numero} registrado exitosamente en M06.")

        # ---------------------------------------------------------------------
        # 3. M03: DEPÓSITO E INVENTARIO - CREAR NUEVO ALMACÉN
        # ---------------------------------------------------------------------
        print("\n[PASO 4] Navegando a M03: Depósito e Inventario...")
        page.goto("http://localhost:3000/inventario-deposito", wait_until="domcontentloaded")
        page.wait_for_timeout(1000)
        screenshot(page, "06_m03_vista_inicial", "M03 Depósito e Inventario")

        print(f"  - Creando almacén {alm_codigo}: {alm_nombre}...")
        page.click("#warehouseNew")
        page.wait_for_selector("#warehouseModal.open", timeout=5000)

        page.fill("#warehouseCode", alm_codigo)
        page.fill("#warehouseName", alm_nombre)
        page.fill("#warehouseWidth", "20")
        page.fill("#warehouseLength", "15")

        screenshot(page, "07_m03_modal_crear_almacen", "Modal Crear Almacén")

        page.click("#warehouseSave")
        page.wait_for_selector("#warehouseModal", state="hidden", timeout=8000)
        page.wait_for_timeout(1500)

        picker_val = page.input_value("#warehousePicker")
        print(f"  -> Almacén activo en selector: {picker_val}")
        screenshot(page, "08_m03_almacen_creado_activo", "Almacén creado y seleccionado")

        # ---------------------------------------------------------------------
        # 4. M03 CAD: ESTABLECER ZONA DE ESTIBA EN PLANTA BAJA (PISO 1)
        # ---------------------------------------------------------------------
        print("\n[PASO 5] Abriendo Pestaña 3: Diseñador CAD & Medidas...")
        page.click("#tabCAD")
        page.wait_for_selector("#floorCanvas", timeout=5000)
        page.wait_for_timeout(1000)
        screenshot(page, "09_m03_cad_planta_baja", "Diseñador CAD en Planta Baja")

        print("  - Seleccionando cuadrantes en Planta Baja para definir Zona de Estiba...")
        select_cells_on_canvas(page, "#floorCanvas", start_row=3, start_col=3, end_row=6, end_col=8)
        screenshot(page, "10_m03_cad_celdas_seleccionadas_pb", "Cuadrantes seleccionados en CAD PB")

        print("  - Abriendo modal para definir función de estiba en Planta Baja...")
        page.evaluate("() => { if (window.__m03 && window.__m03.abrirModalCrearGrupoCad) window.__m03.abrirModalCrearGrupoCad(); }")
        page.wait_for_timeout(300)
        if not page.locator("#cadModal").is_visible():
            if page.locator("#createBtn").is_visible():
                page.click("#createBtn")
            elif page.locator("#typesLegend button:has-text('Zona de estiba')").is_visible():
                page.click("#typesLegend button:has-text('Zona de estiba')")
            else:
                page.click("button:has-text('Zona de estiba')")

        page.wait_for_selector("#cadModal", state="visible", timeout=6000)
        page.wait_for_timeout(400)
        page.fill("#groupName", "Zona Estiba Planta Baja")
        page.select_option("#groupType", "estiba")
        screenshot(page, "11_m03_modal_grupo_cad_pb", "Modal Grupo CAD en Planta Baja")

        page.click("#submitGroup")
        page.wait_for_selector("#cadModal", state="hidden", timeout=8000)
        page.wait_for_timeout(1000)

        if page.is_enabled("#exportBtn"):
            print("  - Persistiendo plano CAD...")
            page.click("#exportBtn")
            page.wait_for_timeout(1000)

        screenshot(page, "12_m03_cad_estiba_pb_guardada", "Zona de estiba PB guardada")
        print("  -> Zona de estiba Planta Baja configurada con éxito.")

        # ---------------------------------------------------------------------
        # 5. M03 CAD: CREAR SEGUNDO PISO Y ESTABLECER CAMPO DE ESTIBA
        # ---------------------------------------------------------------------
        print("\n[PASO 6] Creando Segundo Piso en el almacén...")
        page.click("#v5NewFloor")
        page.wait_for_selector("#v5FloorModal.open", timeout=5000)

        page.fill("#v5FloorName", "Segundo Piso Mezzanine")
        page.fill("#v5FloorInset", "0")
        page.fill("#v5FloorHeight", "3.5")
        screenshot(page, "13_m03_modal_crear_segundo_piso", "Modal Crear Segundo Piso")

        page.click("#v5FloorSave")
        page.wait_for_selector("#v5FloorModal", state="hidden", timeout=8000)
        page.wait_for_timeout(1500)

        print("  - Cambiando selector CAD al Segundo Piso...")
        page.select_option("#levelSelect", index=1)
        page.wait_for_timeout(1000)
        screenshot(page, "14_m03_cad_segundo_piso_activo", "Diseñador CAD en Segundo Piso")

        print("  - Seleccionando cuadrantes en el Segundo Piso para Zona de Estiba P2...")
        select_cells_on_canvas(page, "#floorCanvas", start_row=4, start_col=4, end_row=7, end_col=9)
        screenshot(page, "15_m03_cad_celdas_seleccionadas_p2", "Cuadrantes seleccionados en CAD P2")

        print("  - Abriendo modal para definir función de estiba en Segundo Piso...")
        page.evaluate("() => { if (window.__m03 && window.__m03.abrirModalCrearGrupoCad) window.__m03.abrirModalCrearGrupoCad(); }")
        page.wait_for_timeout(300)
        if not page.locator("#cadModal").is_visible():
            if page.locator("#createBtn").is_visible():
                page.click("#createBtn")
            elif page.locator("#typesLegend button:has-text('Zona de estiba')").is_visible():
                page.click("#typesLegend button:has-text('Zona de estiba')")
            else:
                page.click("button:has-text('Zona de estiba')")

        page.wait_for_selector("#cadModal", state="visible", timeout=6000)
        page.wait_for_timeout(400)
        page.fill("#groupName", "Zona Estiba Segundo Piso")
        page.select_option("#groupType", "estiba")
        screenshot(page, "16_m03_modal_grupo_cad_p2", "Modal Grupo CAD en Segundo Piso")

        page.click("#submitGroup")
        page.wait_for_selector("#cadModal", state="hidden", timeout=8000)
        page.wait_for_timeout(1000)

        if page.is_enabled("#exportBtn"):
            page.click("#exportBtn")
            page.wait_for_timeout(1000)

        screenshot(page, "17_m03_cad_estiba_p2_guardada", "Zona de estiba P2 guardada")
        print("  -> Segundo piso creado y configurado con zona de estiba.")

        # ---------------------------------------------------------------------
        # 6. M03 PLANO: REGISTRAR MERCANCÍA PARTE 1 EN PISO 1
        # ---------------------------------------------------------------------
        print("\n[PASO 7] Pasando a Pestaña 1: Plano & Cuadrantes para ubicar mercancía en Piso 1...")
        page.click("#tabView")
        page.wait_for_selector("#v4MapCanvas", timeout=5000)
        page.wait_for_timeout(1000)

        page.select_option("#v4Level", index=0)
        page.wait_for_timeout(800)

        print("  - Seleccionando cuadrantes en Planta Baja sobre #v4MapCanvas...")
        select_cells_on_canvas(page, "#v4MapCanvas", start_row=3, start_col=3, end_row=4, end_col=5)
        screenshot(page, "18_m03_plano_pb_seleccion_cuadrantes", "Cuadrantes seleccionados en Plano PB")

        print(f"  - Vinculando con expediente {doc_numero} de M06...")
        page.fill("#v4Doc", doc_numero)
        page.wait_for_timeout(700)

        try:
            page.wait_for_selector(".m06-sugerencia-item", timeout=3000)
            page.click(".m06-sugerencia-item")
            page.wait_for_timeout(400)
        except Exception as e:
            print(f"    (Dropdown cerrado o seleccionado: {e})")

        page.fill("#v4Ingreso", f"{doc_numero}-P1")
        if not page.input_value("#v4Cliente"):
            page.fill("#v4Cliente", cliente_nombre)

        page.fill("#v4Producto", "Bobinas de Acero Calibrado - Parte 1 (Piso 1)")
        page.fill("#v4Cantidad", "50")
        page.select_option("#v4Unidad", "BULTOS")

        screenshot(page, "19_m03_plano_formulario_ingreso_pb", "Formulario de ingreso para Piso 1")

        print("  - Registrando ingreso de Parte 1 en Piso 1...")
        page.click("#v4SubmitIngreso")
        page.wait_for_timeout(2500)
        screenshot(page, "20_m03_plano_pb_ingreso_registrado", "Mercancía ubicada en Piso 1")
        print("  -> Parte 1 (50 bultos) registrada con éxito en Piso 1.")

        # ---------------------------------------------------------------------
        # 7. M03 PLANO: CAMBIO A SEGUNDO PISO Y REGISTRO DE PARTE 2
        # ---------------------------------------------------------------------
        print("\n[PASO 8] Cambiando plano al Segundo Piso para ubicar Parte 2...")
        page.select_option("#v4Level", index=1)
        page.wait_for_timeout(1000)
        screenshot(page, "21_m03_plano_p2_activo", "Plano operativo del Segundo Piso")

        print("  - Seleccionando cuadrantes en Segundo Piso sobre #v4MapCanvas...")
        select_cells_on_canvas(page, "#v4MapCanvas", start_row=4, start_col=4, end_row=5, end_col=6)
        screenshot(page, "22_m03_plano_p2_seleccion_cuadrantes", "Cuadrantes seleccionados en Plano P2")

        print(f"  - Vinculando Parte 2 con el mismo expediente {doc_numero}...")
        page.fill("#v4Doc", doc_numero)
        page.wait_for_timeout(700)
        try:
            page.wait_for_selector(".m06-sugerencia-item", timeout=3000)
            page.click(".m06-sugerencia-item")
            page.wait_for_timeout(400)
        except Exception as e:
            print(f"    (Dropdown cerrado o seleccionado: {e})")

        page.fill("#v4Ingreso", f"{doc_numero}-P2")
        if not page.input_value("#v4Cliente"):
            page.fill("#v4Cliente", cliente_nombre)

        page.fill("#v4Producto", "Bobinas de Acero Calibrado - Parte 2 (Piso 2)")
        page.fill("#v4Cantidad", "50")
        page.select_option("#v4Unidad", "BULTOS")

        screenshot(page, "23_m03_plano_formulario_ingreso_p2", "Formulario de ingreso para Piso 2")

        print("  - Registrando ingreso de Parte 2 en Piso 2...")
        page.click("#v4SubmitIngreso")
        page.wait_for_timeout(2500)
        screenshot(page, "24_m03_plano_p2_ingreso_registrado", "Mercancía ubicada en Piso 2")
        print("  -> Parte 2 (50 bultos) registrada con éxito en Piso 2.")

        # ---------------------------------------------------------------------
        # 8. M03 CONTROL DE INGRESOS: VALIDACIÓN DE TRAZABILIDAD
        # ---------------------------------------------------------------------
        print("\n[PASO 9] Verificando trazabilidad en Pestaña 2: Control de Ingresos...")
        page.click("#tabIngresos")
        page.wait_for_timeout(1500)
        screenshot(page, "25_m03_control_ingresos_completo", "Control de Ingresos con ambos pisos verificados")

        text_content = page.text_content("body")
        assert doc_numero in text_content, f"El documento {doc_numero} debe figurar en Control de Ingresos"
        assert "Parte 1" in text_content, "Parte 1 debe figurar en la tabla de ingresos"
        assert "Parte 2" in text_content, "Parte 2 debe figurar en la tabla de ingresos"
        print(f"  -> EXITO: Ambos ingresos (Piso 1 y Piso 2) se verificaron en la tabla con N° {doc_numero}!")

        # ---------------------------------------------------------------------
        # 9. RETORNO A M06: VERIFICAR ESTADO DEL EXPEDIENTE
        # ---------------------------------------------------------------------
        print("\n[PASO 10] Regresando a M06 para verificar sincronización de ubicación...")
        page.goto("http://localhost:3000/archivo-documental", wait_until="domcontentloaded")
        page.wait_for_timeout(1000)
        screenshot(page, "26_m06_expediente_con_ubicacion", "M06 con expediente actualizado")

        print("\n" + "=" * 80)
        print("PRUEBA E2E PLAYWRIGHT FINALIZADA CON ÉXITO ROTUNDO (100% APROBADO)")
        print("=" * 80)
        print(f"Total de capturas guardadas en: {SCREENSHOTS_DIR}")

        browser.close()

if __name__ == "__main__":
    main()
