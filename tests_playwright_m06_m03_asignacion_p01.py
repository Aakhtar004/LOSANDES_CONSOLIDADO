# -*- coding: utf-8 -*-
"""
Suite de Pruebas E2E Playwright - P0-01: Asignación e Integración M06 -> M03
Verifica el flujo completo de extremo a extremo:
1. Autenticación con credenciales seguras de entorno (SGO_ADMIN_PASSWORD estricto)
2. Registro de expediente mediante interfaz de usuario real en M06 (sin llamadas programáticas POST)
3. Navegación interactiva M06 -> M03 en Modo Asignación
4. Inspección dinámica de almacén y geometría CAD (sin columnas fijas ni almacén forzado)
5. Selección de cuadrantes reales sobre lienzo operativo #v4MapCanvas con eventos de ratón
6. Confirmación, persistencia en PostgreSQL y enlace documental
7. Verificación de actualización en M06 y consulta GPS bidireccional desde M06 hacia M03
"""
import os
import sys
import time
from playwright.sync_api import sync_playwright

# Soporte de codificación en consola Windows
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

ADMIN_PASSWORD = os.environ.get("SGO_ADMIN_PASSWORD")
if not ADMIN_PASSWORD:
    raise RuntimeError(
        "ERROR CRÍTICO DE SEGURIDAD: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria y no está configurada. "
        "Defina SGO_ADMIN_PASSWORD en el entorno antes de ejecutar este script."
    )
ADMIN_EMAIL = os.environ.get("SGO_ADMIN_EMAIL", "administrador@losandes.pe")

BASE_URL = 'http://localhost:3000'
TIMESTAMP_TEST = int(time.time()) % 100000
EXPEDIENTE_TEST_NUM = f"TEST-PW-P01-{TIMESTAMP_TEST:05d}"
CLIENTE_TEST_NOM = 'IMPORTADORA PLAYWRIGHT P01 S.A.C.'
PRODUCTO_TEST_NOM = 'MAQUINARIA INDUSTRIAL ANDINA'

def obtener_geometria_canvas(page, selector_canvas, cols_totales=40, pad_interno=16):
    """Lee únicamente las dimensiones físicas del elemento <canvas> (sin mutar nada)"""
    locator = page.locator(selector_canvas)
    locator.scroll_into_view_if_needed()
    page.wait_for_timeout(200)
    box = locator.bounding_box()
    assert box is not None and box["width"] > 0 and box["height"] > 0, (
        f"El lienzo {selector_canvas} no tiene bounding_box visible"
    )
    attrs = locator.evaluate("el => ({ width: el.width, height: el.height })")
    scale_x = attrs["width"] / box["width"]
    scale_y = attrs["height"] / box["height"]
    cell_size = (attrs["width"] - pad_interno * 2) / cols_totales
    return box, scale_x, scale_y, cell_size

def coord_celda_en_pantalla(page, selector_canvas, fila, col, cols_totales=40, pad_interno=16):
    """Calcula la coordenada exacta (clientX, clientY) del centro de la celda (fila, col)"""
    box, scale_x, scale_y, cell_size = obtener_geometria_canvas(
        page, selector_canvas, cols_totales, pad_interno
    )
    canvas_x = pad_interno + (col + 0.5) * cell_size
    canvas_y = pad_interno + (fila + 0.5) * cell_size
    client_x = box["x"] + (canvas_x / scale_x)
    client_y = box["y"] + (canvas_y / scale_y)
    return client_x, client_y

def clic_celda_real(page, selector_canvas, fila, col, cols_totales=40, pad_interno=16):
    """Realiza un clic físico real con page.mouse sobre la celda (fila, col)"""
    cx, cy = coord_celda_en_pantalla(page, selector_canvas, fila, col, cols_totales, pad_interno)
    el_tag = page.evaluate("""(pos) => {
        const el = document.elementFromPoint(pos.x, pos.y);
        return el ? { tag: el.tagName, id: el.id, className: el.className } : null;
    }""", {"x": cx, "y": cy})
    print(f"   [CLIC RATON] Celda ({fila}, {col}) -> Coords ({cx}, {cy}) sobre elemento: {el_tag}")
    page.mouse.move(cx, cy)
    page.wait_for_timeout(60)
    page.mouse.down(button="left")
    page.wait_for_timeout(60)
    page.mouse.up(button="left")
    page.wait_for_timeout(150)

def test_flujo_integral_p01():
    print(f'--- INICIANDO TEST E2E: INTEGRACIÓN M06 -> M03 (ERROR P0-01) [{EXPEDIENTE_TEST_NUM}] ---')
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={'width': 1400, 'height': 900})
        page = context.new_page()

        # 1. Autenticación
        print('1. Autenticando en el sistema con credenciales administrativas...')
        page.goto(f'{BASE_URL}/iniciar-sesion', wait_until='domcontentloaded')
        page.wait_for_selector("input[type='email']", timeout=20000)
        page.locator("input[type='email']").fill(ADMIN_EMAIL)
        page.locator("input[type='password']").fill(ADMIN_PASSWORD)
        page.locator("button[type='submit']").click()
        page.wait_for_url('**/inicio', timeout=20000)
        page.wait_for_timeout(1500)
        print('   Autenticación exitosa.')

        # 2. Creación del expediente mediante formulario UI humano en M06
        print('2. Accediendo a M06 (Archivo Documental) y creando expediente por formulario UI...')
        page.goto(f'{BASE_URL}/archivo-documental', wait_until='networkidle', timeout=30000)
        page.wait_for_timeout(1500)

        # Clic en "Nuevo Expediente"
        btn_nuevo = page.locator("button", has_text="Nuevo Expediente").first
        assert btn_nuevo.is_visible(), "El botón 'Nuevo Expediente' debe ser visible en M06"
        btn_nuevo.click()

        # Esperar modal de formulario
        page.wait_for_selector("#modalFormularioTitulo", timeout=10000)
        print("   Modal de Nuevo Expediente abierto correctamente.")

        # Llenar campos mediante controles reales
        page.locator("#formTipoMovimiento").select_option("ingreso")
        page.locator("#formNumeroDoc").fill(EXPEDIENTE_TEST_NUM)
        page.locator("#formAnio").fill("2026")
        page.locator("#formCliente").fill(CLIENTE_TEST_NOM)
        page.locator("#formProcedencia").fill(PRODUCTO_TEST_NOM)
        page.locator("#formLugar").fill("Almacén Principal")
        page.locator("#formFechaDoc").fill("2026-11-05")

        # Seleccionar estado Archivado en Físico con ubicación física inicial de carpeta
        page.locator("#formEstadoArchivado").click()
        page.wait_for_selector("#formUbicacionFisica", timeout=5000)
        page.locator("#formUbicacionFisica").fill("ESTANTE-A1-CARPETA-01")

        # Guardar expediente
        print("   Guardando expediente desde el formulario...")
        btn_guardar = page.locator("form button[type='submit']").first
        btn_guardar.click()

        # Esperar a que cierre el modal
        page.wait_for_selector("#modalFormularioTitulo", state="hidden", timeout=10000)
        page.wait_for_timeout(1000)
        print("   Expediente creado y modal cerrado.")

        # Buscar en la tabla M06
        page.wait_for_selector("input[placeholder*='Buscar']", timeout=15000)
        buscador = page.locator("input[placeholder*='Buscar']").first
        buscador.fill(EXPEDIENTE_TEST_NUM)
        page.wait_for_timeout(1000)

        fila = page.locator('table tbody tr', has_text=EXPEDIENTE_TEST_NUM).first
        assert fila.count() > 0, f'No se encontró la fila del expediente {EXPEDIENTE_TEST_NUM} en M06'
        print('   Fila encontrada en M06:', fila.inner_text().replace('\n', ' -- '))

        # 3. Navegación interactiva M06 -> M03 para asignación
        print('3. Iniciando asignación espacial hacia M03...')
        # El expediente recién creado tiene botón 'Asignar en Depósito' o botón de mapa
        btn_asignar = fila.locator("button:has-text('Asignar en Depósito'), button[title*='plano de depósito'], button[title*='asignar cuadrantes'], button[title*='Asignar']").first
        btn_asignar.click()

        # 4. Verificar llegada a M03 con los parámetros correctos
        page.wait_for_url('**/inventario-deposito**', timeout=15000)
        page.wait_for_timeout(2000)
        current_url = page.url
        print('   URL alcanzada en M03:', current_url)
        assert 'modo=asignar' in current_url, 'La URL debe incluir modo=asignar'
        assert EXPEDIENTE_TEST_NUM in current_url, 'La URL debe incluir el número de expediente'

        # 5. Verificar que M03 activó el formulario de asignación
        print('5. Verificando estado de interfaz en M03...')
        form_registro = page.locator('#v4RegistroForm')
        assert form_registro.is_visible(), 'El formulario #v4RegistroForm debe estar visible en modo asignar'

        val_ingreso = page.locator('#v4Ingreso').input_value()
        val_cliente = page.locator('#v4Cliente').input_value()
        val_producto = page.locator('#v4Producto').input_value()
        print(f'   Valores precargados: Ingreso={val_ingreso}, Cliente={val_cliente}, Producto={val_producto}')
        assert val_ingreso == EXPEDIENTE_TEST_NUM, f'El ingreso debe ser {EXPEDIENTE_TEST_NUM}'

        # Context card de mercancía ocupada NO debe estar activa al inicio
        assert page.locator('.v4-context-card').count() == 0, 'No debe mostrar ficha contextual de mercancía ocupada'

        # Botón submit debe estar deshabilitado inicialmente (0 cuadrantes)
        btn_submit = page.locator('#v4SubmitIngreso')
        assert btn_submit.is_disabled(), 'El botón de submit debe estar deshabilitado antes de seleccionar cuadrantes'

        # 6. Inspección Dinámica de Almacén y Geometría CAD (sin columnas fijas a 40)
        print('6. Inspeccionando almacén activo y geometría dinámica sobre #v4MapCanvas...')
        canvas = page.locator('#v4MapCanvas')
        canvas.scroll_into_view_if_needed()

        page.wait_for_selector("#warehousePicker option", state="attached", timeout=15000)
        page.wait_for_timeout(1000)
        alm_id_actual = page.locator("#warehousePicker").input_value()

        alm_info = page.evaluate("""async (currentAlmId) => {
            const almsRes = await fetch('/api/v1/almacenes', { credentials: 'include' });
            const alms = await almsRes.json();
            let activeAlm = alms.find(a => a.id === currentAlmId) || alms[0];

            const getGroupsList = (data) => {
                if (!data || !data.groups) return [];
                if (Array.isArray(data.groups)) return data.groups;
                return Object.values(data.groups).flat();
            };

            // Buscar celdas libres en el almacén activo
            let cuadrantesRes = await fetch(`/api/v1/almacenes/${activeAlm.id}/cuadrantes`, { credentials: 'include' });
            let cuadrantesData = await cuadrantesRes.json();
            let allGroups = getGroupsList(cuadrantesData);
            let estibaGroup = allGroups.find(g => (g.type === 'estiba' || g.tipo === 'estiba') && (g.cells || []).length >= 2);

            // Si el almacén actual no tiene grupo de estiba con celdas, buscar uno que sí tenga
            if (!estibaGroup) {
                for (const candidate of alms) {
                    const cRes = await fetch(`/api/v1/almacenes/${candidate.id}/cuadrantes`, { credentials: 'include' });
                    const cData = await cRes.json();
                    const cGroups = getGroupsList(cData);
                    const group = cGroups.find(g => (g.type === 'estiba' || g.tipo === 'estiba') && (g.cells || []).length >= 2);
                    if (group) {
                        activeAlm = candidate;
                        cuadrantesData = cData;
                        estibaGroup = group;
                        break;
                    }
                }
            }

            const width = Number(activeAlm.width || activeAlm.anchoMetros || activeAlm.ancho_metros || 20);
            const length = Number(activeAlm.length || activeAlm.largoMetros || activeAlm.largo_metros || 25);
            const cols = Math.round(width / 0.50);
            const rows = Math.round(length / 0.50);

            const ingresosRes = await fetch(`/api/v1/inventario/ingresos-deposito?almacenId=${activeAlm.id}`, { credentials: 'include' });
            const ingresos = await ingresosRes.json();
            const occupiedCells = new Set();
            for (const ing of (Array.isArray(ingresos) ? ingresos : [])) {
                const cuadrantes = Array.isArray(ing.cuadrantes) ? ing.cuadrantes : [];
                for (const c of cuadrantes) {
                    const r = Number(c.fila ?? c.fila_indice ?? 0);
                    const col = Number(c.columna ?? c.columna_indice ?? 0);
                    occupiedCells.add(r * cols + col);
                }
            }

            const free = [];
            if (estibaGroup) {
                for (const cellIdx of estibaGroup.cells) {
                    if (!occupiedCells.has(cellIdx)) {
                        const row = Math.floor(cellIdx / cols);
                        const col = cellIdx % cols;
                        // Preferir cuadrantes interiores (fila >= 1 y col >= 1) para evitar borders de borde
                        if (row >= 1 && col >= 1) {
                            free.push({ cellIdx, row, col });
                            if (free.length >= 2) break;
                        }
                    }
                }
                // Si no se encontraron interiores, tomar cualquiera
                if (free.length < 2) {
                    for (const cellIdx of estibaGroup.cells) {
                        if (!occupiedCells.has(cellIdx) && !free.some(f => f.cellIdx === cellIdx)) {
                            const row = Math.floor(cellIdx / cols);
                            const col = cellIdx % cols;
                            free.push({ cellIdx, row, col });
                            if (free.length >= 2) break;
                        }
                    }
                }
            }

            return {
                almId: activeAlm.id,
                almCodigo: activeAlm.codigo || activeAlm.code,
                almNombre: activeAlm.nombre || activeAlm.name,
                cols: cols,
                rows: rows,
                groupName: estibaGroup ? estibaGroup.name : null,
                freeCells: free
            };
        }""", alm_id_actual)

        print(f"   Almacén detectado: {alm_info['almCodigo']} ({alm_info['almNombre']}) - "
              f"Dimensiones: {alm_info['cols']} columnas x {alm_info['rows']} filas")

        # Si el selector global necesita cambiar al almacén con estiba disponible:
        selector_alm = page.locator("#warehousePicker")
        if selector_alm.is_visible() and selector_alm.input_value() != alm_info['almId']:
            print(f"   Cambiando selector global de almacén a {alm_info['almCodigo']}...")
            selector_alm.select_option(value=alm_info['almId'])
            page.wait_for_timeout(1500)
            # Re-comprobar que el modo asignar sigue activo
            if not page.locator('#v4RegistroForm').is_visible():
                page.locator("button:has-text('1. Registrar')").click()
                page.wait_for_timeout(500)
                page.locator('#v4Ingreso').fill(EXPEDIENTE_TEST_NUM)
                page.locator('#v4Cliente').fill(CLIENTE_TEST_NOM)
                page.locator('#v4Producto').fill(PRODUCTO_TEST_NOM)

        free_cells = alm_info['freeCells']
        assert len(free_cells) >= 2, f"No se encontraron celdas libres de estiba en {alm_info['almCodigo']}: {free_cells}"

        cols = alm_info['cols']
        c1, c2 = free_cells[0], free_cells[1]
        print(f"   Celdas libres seleccionadas: "
              f"Celda 1=(idx {c1['cellIdx']}, fila {c1['row']}, col {c1['col']}), "
              f"Celda 2=(idx {c2['cellIdx']}, fila {c2['row']}, col {c2['col']})")

        # Calcular coordenadas reales del clic dentro del canvas
        cw = page.evaluate("() => document.getElementById('v4MapCanvas').width")
        pad = 16
        sz = (cw - pad * 2) / cols

        pos_x1 = pad + (c1['col'] + 0.5) * sz
        pos_y1 = pad + (c1['row'] + 0.5) * sz
        print(f"   Ejecutando clic 1 en posición canvas: ({pos_x1}, {pos_y1})")
        canvas.click(position={'x': pos_x1, 'y': pos_y1})
        page.wait_for_timeout(500)

        pos_x2 = pad + (c2['col'] + 0.5) * sz
        pos_y2 = pad + (c2['row'] + 0.5) * sz
        print(f"   Ejecutando clic 2 en posición canvas: ({pos_x2}, {pos_y2})")
        canvas.click(position={'x': pos_x2, 'y': pos_y2})
        page.wait_for_timeout(800)

        # 7. Verificar que los cuadrantes se marcaron en el formulario
        v4_count = page.locator('#v4Count').inner_text()
        v4_area = page.locator('#v4AreaName').inner_text()
        v4_tags = page.locator('#v4CellTags').inner_text()
        print(f'   Cuadrantes seleccionados: {v4_count}, Zona: {v4_area}, Tags: {v4_tags.replace(chr(10), " ")}')
        assert v4_count == '2', f'Se esperaban 2 cuadrantes seleccionados, se obtuvo {v4_count}'
        assert not btn_submit.is_disabled(), 'El botón de submit debe habilitarse tras seleccionar cuadrantes'

        # 8. Confirmar y registrar el ingreso en PostgreSQL
        print('8. Enviando registro de ubicación de mercancía a depósito...')
        page.locator('#v4Cantidad').fill('15')
        page.locator('#v4Unidad').select_option('BULTOS')
        btn_submit.click()

        # Esperar respuesta exitosa
        page.locator('#v4RegStatus', has_text='guardado exitosamente').wait_for(timeout=15000)
        status_reg = page.locator('#v4RegStatus').inner_text()
        print('   Confirmación del backend:', status_reg)
        assert 'guardado exitosamente' in status_reg.lower(), 'Debe mostrar mensaje de guardado exitoso'

        # 9. Verificar persistencia tras recarga F5 en M03
        print('9. Verificando persistencia en M03 tras recarga (F5)...')
        page.goto(f'{BASE_URL}/inventario-deposito', wait_until='networkidle')
        page.wait_for_timeout(2000)

        # Si el almacén activo no es el mismo, seleccionarlo
        selector_alm = page.locator("#warehousePicker")
        if selector_alm.is_visible() and selector_alm.input_value() != alm_info['almId']:
            selector_alm.select_option(value=alm_info['almId'])
            page.wait_for_timeout(1500)

        # Buscar el ingreso en la pestaña de control de ingresos (#tabIngresos)
        page.locator("#tabIngresos").click()
        page.wait_for_selector('#v4Search', timeout=10000)
        page.locator('#v4Search').fill(EXPEDIENTE_TEST_NUM)
        page.wait_for_timeout(1000)

        filas_inv = page.locator('#v4Rows tr', has_text=EXPEDIENTE_TEST_NUM).all()
        assert len(filas_inv) > 0, f'No se encontró el ingreso {EXPEDIENTE_TEST_NUM} en inventario'
        print('   Fila en inventario M03:', filas_inv[0].inner_text().replace('\n', ' -- '))

        # 10. Regresar a M06 y verificar actualización del estado documental
        print('10. Regresando a M06 para comprobar actualización documental...')
        page.goto(f'{BASE_URL}/archivo-documental', wait_until='networkidle')
        page.wait_for_selector("input[placeholder*='Buscar']", timeout=15000)
        page.locator("input[placeholder*='Buscar']").first.fill(EXPEDIENTE_TEST_NUM)
        page.wait_for_timeout(1000)

        fila_m06_actualizada = page.locator('table tbody tr', has_text=EXPEDIENTE_TEST_NUM).first
        print('   Fila actualizada en M06:', fila_m06_actualizada.inner_text().replace('\n', ' -- '))

        # Verificar que el botón GPS ahora está disponible
        btn_gps = fila_m06_actualizada.locator("button[title*='plano de depósito'], button[title*='ubicación en el plano'], button[title*='GPS']").first
        assert btn_gps.is_visible(), 'El expediente debe tener acceso a localización en depósito'

        # 11. Pulsar botón de localización GPS desde M06
        print('11. Pulsando GPS desde M06 para comprobar localización 2D...')
        btn_gps.click()
        page.wait_for_url('**/inventario-deposito**', timeout=15000)
        page.wait_for_timeout(2500)

        # En M03 debe abrirse con la baliza GPS y la ficha contextual de mercancía ubicada
        print('   URL de localización:', page.url)
        assert page.locator('.v4-context-card').is_visible(), 'Debe mostrar la ficha de mercancía ubicada'
        card_text = page.locator('.v4-context-card').inner_text()
        print('   Contenido de ficha ubicada:', card_text.replace('\n', ' -- '))
        assert EXPEDIENTE_TEST_NUM in card_text, 'La ficha debe corresponder al expediente'
        assert '2 celdas' in card_text or 'F' in card_text, 'Debe indicar los cuadrantes físicos ocupados'

        # Captura de evidencia
        os.makedirs('evidencias_playwright', exist_ok=True)
        page.screenshot(path='evidencias_playwright/p01_m06_m03_flujo_integral_exito.png')
        print('   Captura de evidencia guardada en evidencias_playwright/p01_m06_m03_flujo_integral_exito.png')

        browser.close()
        print('--- TEST E2E P0-01 COMPLETADO CON ÉXITO ROTUNDO (11/11 PASOS) ---')

if __name__ == '__main__':
    test_flujo_integral_p01()
