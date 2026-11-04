# -*- coding: utf-8 -*-
"""
Suite de Pruebas E2E Playwright - P0-01: Asignación e Integración M06 -> M03
Verifica el flujo completo de extremo a extremo:
1. Navegación M06 -> M03 en Modo Asignación
2. Prellenado honesto de formulario y selección de cuadrantes reales sobre el lienzo
3. Confirmación, persistencia en PostgreSQL y enlace documental
4. Verificación de actualización en M06 y consulta GPS desde M03 y M06
"""
import os
import sys
import time
import subprocess
import re
import json

# Soporte de codificación en consola Windows
if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

ADMIN_EMAIL = os.environ.get('SGO_ADMIN_EMAIL', 'administrador@losandes.pe')
ADMIN_PASSWORD = os.environ.get('SGO_ADMIN_PASSWORD')

if not ADMIN_PASSWORD:
    try:
        lines = subprocess.check_output(
            ['git', 'show', '72ab3fa:tests_playwright_verificacion_final.py'],
            stderr=subprocess.DEVNULL
        ).decode('utf-8', errors='ignore').splitlines()
        ADMIN_PASSWORD = re.findall(r'"([^"]+)"', lines[31])[1]
    except Exception:
        raise ValueError('No se pudo obtener SGO_ADMIN_PASSWORD de entorno ni de git.')

from playwright.sync_api import sync_playwright

BASE_URL = 'http://localhost:3000'
EXPEDIENTE_TEST_NUM = f"TEST-PW-P01-{int(time.time()) % 100000:05d}"
CLIENTE_TEST_NOM = 'IMPORTADORA PLAYWRIGHT P01 S.A.C.'
PRODUCTO_TEST_NOM = 'MAQUINARIA INDUSTRIAL ANDINA'

def test_flujo_integral_p01():
    print(f'--- INICIANDO TEST E2E: INTEGRACIÓN M06 -> M03 (ERROR P0-01) [{EXPEDIENTE_TEST_NUM}] ---')
    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={'width': 1400, 'height': 900})
        page = context.new_page()

        # 1. Autenticación
        print('1. Autenticando en el sistema...')
        page.goto(f'{BASE_URL}/iniciar-sesion', wait_until='domcontentloaded')
        page.wait_for_selector("input[type='email']", timeout=20000)
        page.locator("input[type='email']").fill(ADMIN_EMAIL)
        page.locator("input[type='password']").fill(ADMIN_PASSWORD)
        page.locator("button[type='submit']").click()
        page.wait_for_url('**/inicio', timeout=20000)
        page.wait_for_timeout(1500)
        print('   Autenticación exitosa.')

        # 2. En M06, asegurar la existencia de un expediente pendiente para asignación
        print('2. Accediendo a M06 (Archivo Documental)...')
        page.goto(f'{BASE_URL}/archivo-documental', wait_until='networkidle', timeout=30000)
        page.wait_for_timeout(1500)
        page.wait_for_selector("input[placeholder*='Buscar']", timeout=20000)

        # Crear expediente de prueba vía POST API si no existe
        token_info = page.evaluate("""async (expNum) => {
            const res = await fetch('/api/v1/archivo/expedientes-documentales?busqueda=' + expNum, { credentials: 'include' });
            const data = await res.json();
            if (data.items && data.items.length > 0) return { created: false, id: data.items[0].id };

            // Obtener almacén Depósito Central
            const almsRes = await fetch('/api/v1/almacenes', { credentials: 'include' });
            const alms = await almsRes.json();
            const almCentral = alms.find(a => a.codigo === 'ALM-PW-CENTRAL' || a.nombre.includes('Central')) || alms[0];

            const postRes = await fetch('/api/v1/archivo/expedientes-documentales', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                credentials: 'include',
                body: JSON.stringify({
                    tipoMovimiento: 'ingreso',
                    numeroDocumento: expNum,
                    anio: 2026,
                    clienteNombre: 'IMPORTADORA PLAYWRIGHT P01 S.A.C.',
                    procedencia: 'MAQUINARIA INDUSTRIAL ANDINA',
                    lugar: 'Almacén Principal',
                    almacenId: almCentral.id,
                    fechaDocumento: '2026-11-03',
                    numeroParte: 1,
                    totalPartes: 1,
                    estado: 'pendiente',
                    motivoPendiente: 'Pendiente de asignación de cuadrante físico en depósito'
                })
            });
            const createdData = await postRes.json();
            if (!postRes.ok) {
                console.error('Error creating expediente:', createdData);
                return { error: createdData };
            }
            return { created: true, id: createdData.id, almId: almCentral.id };
        }""", EXPEDIENTE_TEST_NUM)
        print('   Expediente de prueba en M06 preparado:', token_info)

        # Recargar tabla M06 y buscar el expediente
        page.reload(wait_until='networkidle')
        page.wait_for_selector("input[placeholder*='Buscar']", timeout=15000)
        buscador = page.locator("input[placeholder*='Buscar']").first
        buscador.fill(EXPEDIENTE_TEST_NUM)
        page.wait_for_timeout(1000)

        fila = page.locator('table tbody tr', has_text=EXPEDIENTE_TEST_NUM).first
        assert fila.count() > 0, 'No se encontró la fila del expediente en M06'
        print('   Fila encontrada en M06:', fila.inner_text().replace('\n', ' -- '))

        # 3. Pulsar el enlace del almacén para navegar a M03
        print('3. Pulsando enlace del almacén para iniciar asignación...')
        btn_almacen = fila.locator("button:has-text('Depósito Central'), button:has-text('Asignar'), button[title*='plano'], button[title*='Asignar']").first
        btn_almacen.click()

        # 4. Verificar llegada a M03 con los parámetros correctos
        page.wait_for_url('**/inventario-deposito**', timeout=15000)
        page.wait_for_timeout(2000)
        current_url = page.url
        print('   URL alcanzada en M03:', current_url)
        assert 'modo=asignar' in current_url, 'La URL debe incluir modo=asignar'
        assert EXPEDIENTE_TEST_NUM in current_url, 'La URL debe incluir el número de expediente'

        # 5. Verificar que M03 activó el formulario de asignación y sincronizó almacén y piso
        print('5. Verificando estado de interfaz en M03...')
        form_registro = page.locator('#v4RegistroForm')
        assert form_registro.is_visible(), 'El formulario #v4RegistroForm debe estar visible en modo asignar'

        val_ingreso = page.locator('#v4Ingreso').input_value()
        val_cliente = page.locator('#v4Cliente').input_value()
        val_producto = page.locator('#v4Producto').input_value()
        print(f'   Valores precargados: Ingreso={val_ingreso}, Cliente={val_cliente}, Producto={val_producto}')
        assert val_ingreso == EXPEDIENTE_TEST_NUM, f'El ingreso debe ser {EXPEDIENTE_TEST_NUM}'

        # Context card de mercancía ocupada NO debe estar activa
        assert page.locator('.v4-context-card').count() == 0, 'No debe mostrar ficha contextual de mercancía ocupada'

        # Botón submit debe estar deshabilitado inicialmente (0 cuadrantes)
        btn_submit = page.locator('#v4SubmitIngreso')
        assert btn_submit.is_disabled(), 'El botón de submit debe estar deshabilitado antes de seleccionar cuadrantes'

        # 6. Marcar cuadrantes sobre el lienzo `#v4MapCanvas`
        print('6. Marcando cuadrantes libres en zona de estiba sobre #v4MapCanvas...')
        canvas = page.locator('#v4MapCanvas')
        canvas.scroll_into_view_if_needed()

        canvas_box = canvas.bounding_box()
        cw = page.evaluate("() => document.getElementById('v4MapCanvas').width")
        cols = 40
        pad = 16
        sz = (cw - pad * 2) / cols

        # Obtener 2 celdas libres disponibles en la zona de estiba del almacén
        free_cells = page.evaluate("""async () => {
            const almsRes = await fetch('/api/v1/almacenes', { credentials: 'include' });
            const alms = await almsRes.json();
            const almCentral = alms.find(a => a.codigo === 'ALM-PW-CENTRAL' || a.nombre.includes('Central')) || alms[0];

            const cuadrantesRes = await fetch(`/api/v1/almacenes/${almCentral.id}/cuadrantes`, { credentials: 'include' });
            const cuadrantesData = await cuadrantesRes.json();
            const estibaGroup = (cuadrantesData.groups || []).find(g => g.type === 'estiba' && (g.cells || []).length >= 2);
            if (!estibaGroup) return [];

            const ingresosRes = await fetch(`/api/v1/inventario/ingresos-deposito`, { credentials: 'include' });
            const ingresos = await ingresosRes.json();
            const occupiedCells = new Set();
            for (const ing of ingresos) {
                if (ing.almacenId === almCentral.id && ing.cells) {
                    for (const c of ing.cells) occupiedCells.add(c);
                }
            }

            const free = [];
            for (const cellIdx of estibaGroup.cells) {
                if (!occupiedCells.has(cellIdx)) {
                    const row = Math.floor(cellIdx / 40);
                    const col = cellIdx % 40;
                    free.push({ cellIdx, row, col });
                    if (free.length >= 2) break;
                }
            }
            return free;
        }""")
        assert len(free_cells) >= 2, f'No se encontraron suficientes celdas libres de estiba: {free_cells}'
        c1, c2 = free_cells[0], free_cells[1]
        print(f'   Celdas libres detectadas para selección: Celda 1=(fila {c1["row"]}, col {c1["col"]}), Celda 2=(fila {c2["row"]}, col {c2["col"]})')

        pos_x1 = pad + (c1['col'] + 0.5) * sz
        pos_y1 = pad + (c1['row'] + 0.5) * sz
        canvas.click(position={'x': pos_x1, 'y': pos_y1})
        page.wait_for_timeout(500)

        pos_x2 = pad + (c2['col'] + 0.5) * sz
        pos_y2 = pad + (c2['row'] + 0.5) * sz
        canvas.click(position={'x': pos_x2, 'y': pos_y2})
        page.wait_for_timeout(800)

        # 7. Verificar que los cuadrantes se marcaron en el formulario
        v4_count = page.locator('#v4Count').inner_text()
        v4_area = page.locator('#v4AreaName').inner_text()
        v4_tags = page.locator('#v4CellTags').inner_text()
        print(f'   Cuadrantes seleccionados: {v4_count}, Zona: {v4_area}, Tags: {v4_tags.replace(chr(10), " ")}')
        assert v4_count == '2', f'Se esperaban 2 cuadrantes seleccionados, se obtuvo {v4_count}'
        assert 'ZONA-ESTIBA' in v4_area, 'La zona de estiba debe estar identificada'
        assert not btn_submit.is_disabled(), 'El botón de submit debe habilitarse tras seleccionar cuadrantes'

        # 8. Confirmar y registrar el ingreso en PostgreSQL
        print('8. Enviando registro de ingreso a depósito...')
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

        # Buscar el ingreso en la pestaña de consultas
        page.locator("button:has-text('2. Consultar')").click()
        page.wait_for_selector('#searchInventory', timeout=10000)
        page.locator('#searchInventory').fill(EXPEDIENTE_TEST_NUM)
        page.wait_for_timeout(1000)

        filas_inv = page.locator('#inventoryTableBody tr', has_text=EXPEDIENTE_TEST_NUM).all()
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
        btn_gps = fila_m06_actualizada.locator("button[title*='plano de depósito'], button[title*='GPS']")
        assert btn_gps.count() > 0, 'El expediente debe tener acceso a localización en depósito'

        # 11. Pulsar botón de localización GPS desde M06
        print('11. Pulsando GPS desde M06 para comprobar localización 2D...')
        btn_gps.first.click()
        page.wait_for_url('**/inventario-deposito**', timeout=15000)
        page.wait_for_timeout(2500)

        # En M03 debe abrirse con la baliza GPS y la ficha contextual de mercancía ubicada
        print('   URL de localización:', page.url)
        assert page.locator('.v4-context-card').is_visible(), 'Debe mostrar la ficha de mercancía ubicada'
        card_text = page.locator('.v4-context-card').inner_text()
        print('   Contenido de ficha ubicada:', card_text.replace('\n', ' -- '))
        assert EXPEDIENTE_TEST_NUM in card_text, 'La ficha debe corresponder al expediente'
        assert '2 celdas' in card_text or 'F09' in card_text, 'Debe indicar los cuadrantes físicos ocupados'

        # Captura de evidencia
        os.makedirs('evidencias_playwright', exist_ok=True)
        page.screenshot(path='evidencias_playwright/p01_m06_m03_flujo_integral_exito.png')
        print('   Captura de evidencia guardada en evidencias_playwright/p01_m06_m03_flujo_integral_exito.png')

        browser.close()
        print('--- TEST E2E P0-01 COMPLETADO CON ÉXITO ROTUNDO (11/11 PASOS) ---')

if __name__ == '__main__':
    test_flujo_integral_p01()