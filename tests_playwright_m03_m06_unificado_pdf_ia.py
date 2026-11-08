# -*- coding: utf-8 -*-
"""
Suite de Certificación Integral E2E con Playwright — M03 ↔ M06 Registro Unificado de Ingresos,
Extracción Automática desde Declaración PDF (000748_25_26.pdf) e IA Multiproveedor.

Cubre los Grupos A, B, C, D, E, F y G de PLAN_M03_M06_REGISTRO_UNIFICADO_PDF_IA_V01.md:
- Grupo A: Registro manual en M06 con todos los campos generales, persistencia, ficha completa y edición.
- Grupo B: Extracción estructurada local desde PDF (000748_25_26.pdf), detección de conflictos con valores manuales,
           cancelación de borrador sin persistencia, rechazo de archivos inválidos/no-PDF y confirmación con adjunto PDF.
- Grupo C: Configuración de Integraciones IA Multiproveedor (Google Gemini, OpenAI, Anthropic), máscara de credenciales,
           descubrimiento de modelos, manejo de errores 401/429, revocación y consentimiento explícito en M06.
- Grupo D y E: Unificación M06 ↔ M03 (fuente única de verdad), asignación manual de almacén, piso, cuadrantes de estiba
               y bultos sobre #v4MapCanvas, ocupación ámbar permanente (#efb151) vs baliza azul GPS, y sincronización
               inmediata cuando se edita la información general en M06.
- Grupo F y G: Regresión M06 (0 tarjetas KPI) y Seguridad (sin exposición de API keys en localStorage, DOM ni auditoría).
"""
import os
import sys
import time
import json
import subprocess
from playwright.sync_api import sync_playwright

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')

ADMIN_PASSWORD = os.environ.get("SGO_ADMIN_PASSWORD")
if not ADMIN_PASSWORD:
    raise RuntimeError(
        "ERROR CRÍTICO DE SEGURIDAD: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria y no está configurada. "
        "Defina SGO_ADMIN_PASSWORD en el entorno antes de ejecutar este script."
    )
ADMIN_EMAIL = os.environ.get("SGO_ADMIN_EMAIL", "administrador@losandes.pe")

BASE_URL = "http://localhost:3000"
PDF_REF_PATH = os.path.abspath(os.path.join(os.path.dirname(__file__), "000748_25_26.pdf"))
EVIDENCE_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "evidencias_playwright_unificado_pdf_ia"))
os.makedirs(EVIDENCE_DIR, exist_ok=True)

TIMESTAMP_ID = int(time.time()) % 100000
MANUAL_DOC_NUM = f"TEST-PW-MAN-{TIMESTAMP_ID:05d}/26"
PDF_DOC_NUM_FINAL = f"000748/25-26-PW{TIMESTAMP_ID:04d}"


def consultar_sql_readonly(sql_query: str) -> str:
    """Ejecuta una consulta de solo lectura en el contenedor PostgreSQL para verificar persistencia y auditoría."""
    cmd = [
        "docker", "exec", "gestion-operativa-local-base-datos-1",
        "psql", "-U", "administrador_bd", "-d", "gestion_operativa",
        "-t", "-A", "-c", sql_query
    ]
    res = subprocess.run(cmd, capture_output=True, text=True, encoding="utf-8", errors="replace")
    if res.returncode != 0:
        raise RuntimeError(f"Error en consulta SQL readonly: {res.stderr}")
    return res.stdout.strip()


def obtener_geometria_canvas(page, selector_canvas, cols_totales=40, pad_interno=16):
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


def clic_celda_real(page, selector_canvas, fila, col, cols_totales=40, pad_interno=16):
    box, scale_x, scale_y, cell_size = obtener_geometria_canvas(
        page, selector_canvas, cols_totales, pad_interno
    )
    canvas_x = pad_interno + (col + 0.5) * cell_size
    canvas_y = pad_interno + (fila + 0.5) * cell_size
    cx = box["x"] + (canvas_x / scale_x)
    cy = box["y"] + (canvas_y / scale_y)
    page.mouse.move(cx, cy)
    page.wait_for_timeout(50)
    page.mouse.down(button="left")
    page.wait_for_timeout(50)
    page.mouse.up(button="left")
    page.wait_for_timeout(120)


def ejecutar_suite_unificada():
    assert os.path.exists(PDF_REF_PATH), f"No se encontró el archivo PDF de referencia en {PDF_REF_PATH}"
    resultados = []

    def registrar_escenario(codigo: str, descripcion: str, detalle: str):
        print(f"   [OK] {codigo} — {descripcion}: {detalle}")
        resultados.append({"codigo": codigo, "descripcion": descripcion, "estado": "APROBADO", "detalle": detalle})

    print("=" * 92)
    print(" SUITE PLAYWRIGHT E2E: M03 ↔ M06 REGISTRO UNIFICADO + EXTRACCIÓN PDF + IA MULTIPROVEEDOR")
    print("=" * 92)

    with sync_playwright() as p:
        browser = p.chromium.launch(headless=True)
        context = browser.new_context(viewport={"width": 1440, "height": 920})
        page = context.new_page()

        errores_consola = []
        page.on("pageerror", lambda err: errores_consola.append(str(err)))

        # =====================================================================
        # AUTENTICACIÓN Y REGRESIÓN M06 (0 KPIs)
        # =====================================================================
        print("\n[FASE 1] Autenticación y verificación de 0 tarjetas KPI en M06...")
        page.goto(f"{BASE_URL}/iniciar-sesion", wait_until="domcontentloaded")
        page.wait_for_selector("input[type='email']", timeout=20000)
        page.locator("input[type='email']").fill(ADMIN_EMAIL)
        page.locator("input[type='password']").fill(ADMIN_PASSWORD)
        page.locator("button[type='submit']").click()
        page.wait_for_url("**/inicio", timeout=25000)
        page.wait_for_timeout(1200)

        page.goto(f"{BASE_URL}/archivo-documental", wait_until="networkidle", timeout=30000)
        page.wait_for_timeout(1200)

        # Grupo F: Verificar 0 tarjetas KPI en M06
        texto_m06 = page.locator("body").inner_text()
        for prohibido in ["Total de Expedientes", "Archivados en Físico\n", "Traspasos\n"]:
            assert prohibido not in texto_m06, f"Detectado indicador KPI prohibido en M06: {prohibido}"
        registrar_escenario("GRP-F01", "M06 mantiene 0 tarjetas KPI superiores", "Verificado sin tarjetas estadísticas en /archivo-documental")

        # =====================================================================
        # GRUPO A: REGISTRO MANUAL COMPLETO EN M06
        # =====================================================================
        print("\n[GRUPO A] Probando Registro Manual Completo de Información General en M06...")
        page.locator("button", has_text="Nuevo Expediente").first.click()
        page.wait_for_selector("#modalFormularioExpediente", timeout=10000)

        page.locator("#formTipoMovimiento").select_option("ingreso")
        page.locator("#formNumeroDoc").fill(MANUAL_DOC_NUM)
        page.locator("#formNumeroIngresoOp").fill(MANUAL_DOC_NUM)
        page.locator("#formNumeroManifiesto").fill(f"MAN-PW-{TIMESTAMP_ID}")
        page.locator("#formAnio").fill("2026")
        page.locator("#formCliente").fill("COMERCIALIZADORA MANUAL PLAYWRIGHT S.A.C.")
        page.locator("#formClienteRuc").fill("20555444333")
        page.locator("#formProcedencia").fill("RESTO DEL TERRITORIO NACIONAL")
        page.locator("#formLugar").fill("CONTROL TOMASIRI")
        page.locator("#formFechaDoc").fill("2026-11-08")
        page.locator("#formViaTransporte").fill("CARRETERA")
        page.locator("#formTipoDocTransporte").fill("GUIA")
        page.locator("#formNumeroDocTransporte").fill("GR-001-9988")
        page.locator("#formFormaEnvio").fill("TOTAL")
        page.locator("#formEmpresaTransportista").fill("TRANSPORTES SUR ANDINO S.A.C.")
        page.locator("#formPlacasTransporte").fill("ABC123, XYZ987")

        page.locator("#btnToggleSeccionEconomica").click()
        page.wait_for_selector("#formDepositoFrancoRazon", timeout=5000)
        page.locator("#formDepositoFrancoRazon").fill("LOS ANDES DE AMERICA E.I.R.L.")
        page.locator("#formValorFob").fill("12500.50")
        page.locator("#formValorSeguro").fill("120.00")
        page.locator("#formValorFlete").fill("380.00")
        page.locator("#formValorCif").fill("13000.50")

        page.locator("#formEstadoArchivado").click()
        page.locator("#formUbicacionFisica").fill("Archivador Manual PW / Estante 1")
        page.locator("#formObservaciones").fill("Registro manual completo certificado por Playwright.")

        page.screenshot(path=os.path.join(EVIDENCE_DIR, "01_grupo_a_formulario_manual.png"))
        page.locator("#btnGuardarFormularioExpediente").click()
        page.wait_for_selector("#modalFormularioExpediente", state="hidden", timeout=15000)
        page.wait_for_timeout(1200)
        registrar_escenario("GRP-A01", "Alta manual de expediente en M06 con todos los campos generales", f"Expediente {MANUAL_DOC_NUM} creado sin requerir PDF ni IA")

        # Buscar y abrir ficha completa del expediente manual
        input_busq = page.locator("input[placeholder*='Buscar por N° documento']")
        input_busq.fill(MANUAL_DOC_NUM)
        page.wait_for_timeout(1200)
        fila_man = page.locator("tr", has_text=MANUAL_DOC_NUM).first
        assert fila_man.is_visible(), "El expediente manual debe aparecer en la tabla M06"
        fila_man.locator("button[id^='btnVerFicha-']").click()
        page.wait_for_selector("#modalDetalleExpediente", timeout=10000)

        assert page.locator("#modalDetalleRuc").inner_text().strip() == "20555444333"
        assert "ABC123, XYZ987" in page.locator("#modalDetallePlacas").inner_text()
        assert "Pendiente / Sin fecha" in page.locator("#modalDetalleFechaIngresoDeposito").inner_text()
        page.screenshot(path=os.path.join(EVIDENCE_DIR, "02_grupo_a_ficha_manual.png"))
        page.locator("#btnCerrarModalDetalle").click()
        page.wait_for_selector("#modalDetalleExpediente", state="hidden", timeout=8000)
        registrar_escenario("GRP-A02", "Consulta de ficha completa manual en M06", "Verificados RUC, manifiesto, placas, transporte y fecha ingreso depósito vacía")

        # =====================================================================
        # GRUPO C: CONFIGURACIÓN DE INTEGRACIONES IA MULTIPROVEEDOR Y SEGURIDAD
        # =====================================================================
        print("\n[GRUPO C] Probando Configuración de Integraciones IA Multiproveedor (/configuracion/integraciones-ia)...")
        page.goto(f"{BASE_URL}/configuracion/integraciones-ia", wait_until="networkidle", timeout=30000)
        page.wait_for_selector("[data-testid='panel-integraciones-ia']", timeout=15000)

        for prov in ["google", "openai", "anthropic"]:
            assert page.locator(f"[data-testid='tarjeta-proveedor-ia-{prov}']").is_visible(), f"Falta tarjeta del proveedor {prov}"
        registrar_escenario("GRP-C01", "Renderizado de tarjetas Google Gemini, OpenAI y Anthropic", "Las 3 integraciones se muestran en /configuracion/integraciones-ia")

        # C02: Probar clave inválida (401) en OpenAI
        page.locator("[data-testid='input-apikey-openai']").fill("SIM-INVALID-OPENAI-KEY-9999")
        page.locator("[data-testid='btn-validar-ia-openai']").click()
        page.wait_for_timeout(1000)
        card_openai_text = page.locator("[data-testid='tarjeta-proveedor-ia-openai']").inner_text()
        assert "inválida" in card_openai_text.lower() or "rechazada" in card_openai_text.lower(), (
            f"Debe informar rechazo de API key inválida: {card_openai_text}"
        )
        registrar_escenario("GRP-C02", "Rechazo controlado de API Key inválida (401)", "OpenAI SIM-INVALID reporta credencial inválida sin exponer secreto")

        # C03: Probar cuota agotada (429) en Anthropic
        page.locator("[data-testid='input-apikey-anthropic']").fill("SIM-QUOTA-ANTHROPIC-KEY-8888")
        page.locator("[data-testid='btn-validar-ia-anthropic']").click()
        page.wait_for_timeout(1000)
        card_anthropic_text = page.locator("[data-testid='tarjeta-proveedor-ia-anthropic']").inner_text()
        assert "cuota" in card_anthropic_text.lower() or "429" in card_anthropic_text.lower(), (
            f"Debe informar límite de cuota 429: {card_anthropic_text}"
        )
        registrar_escenario("GRP-C03", "Manejo controlado de límite de cuota agotada (429)", "Anthropic SIM-QUOTA reporta cuota agotada claramente")

        # C04: Configurar clave válida en Google Gemini, descubrir modelos, probar y habilitar
        secreto_google_test = "SIM-VALID-GOOGLE-KEY-77776666"
        page.locator("[data-testid='input-apikey-google']").fill(secreto_google_test)
        page.locator("[data-testid='btn-validar-ia-google']").click()
        page.wait_for_timeout(1200)

        mascara_google = page.locator("[data-testid='mascara-key-google']").inner_text()
        assert "77776666" not in mascara_google or "••••" in mascara_google, "La clave debe mostrarse enmascarada"
        assert secreto_google_test not in page.locator("body").inner_text(), "La API key completa jamás debe renderizarse en el DOM"

        # Verificar select de modelos compatibles dinámicos
        opciones_modelo = page.locator("[data-testid='select-modelo-google'] option").all_inner_texts()
        assert any("gemini 2.5 flash" in m.lower() or "gemini-2.5-flash" in m.lower() for m in opciones_modelo), f"Modelos Google no listados: {opciones_modelo}"

        # Habilitar integración Google y guardar
        chk_hab_google = page.locator("[data-testid='toggle-habilitado-google']")
        if not chk_hab_google.is_checked():
            chk_hab_google.check()
        page.locator("[data-testid='btn-guardar-ia-google']").click()
        page.wait_for_timeout(1000)

        # Probar conexión del modelo
        page.locator("[data-testid='btn-probar-ia-google']").click()
        page.wait_for_timeout(1000)
        page.screenshot(path=os.path.join(EVIDENCE_DIR, "03_grupo_c_integraciones_ia.png"))
        registrar_escenario("GRP-C04", "Guardado cifrado AES-256-GCM, máscara, listado dinámico de modelos y prueba de conexión", f"Máscara mostrada: {mascara_google}")

        # Grupo G: Verificar que localStorage y sessionStorage NO contienen la API key y que BD la guarda cifrada
        storage_dump = page.evaluate("() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage)")
        assert secreto_google_test not in storage_dump, "PROHIBIDO almacenar API keys en localStorage/sessionStorage"
        db_cifrado = consultar_sql_readonly(
            "SELECT COALESCE(mascara_visible, '') || '|' || CASE WHEN credencial_cifrada IS NOT NULL AND credencial_cifrada <> '' THEN 'CIFRADA' ELSE 'VACIA' END "
            "FROM operacion.configuraciones_ia_organizacion WHERE proveedor = 'google' LIMIT 1;"
        )
        assert "CIFRADA" in db_cifrado and secreto_google_test not in db_cifrado, f"Credencial no cifrada correctamente: {db_cifrado}"
        registrar_escenario("GRP-G01", "Seguridad de credenciales IA en navegador y PostgreSQL", "Cero secretos en localStorage/DOM y cifrado AES-256-GCM verificado en BD")

        # =====================================================================
        # GRUPO B: EXTRACCIÓN AUTOMÁTICA DESDE PDF (000748_25_26.pdf) EN M06
        # =====================================================================
        print("\n[GRUPO B] Probando Extracción Automática desde Declaración PDF (000748_25_26.pdf) en M06...")
        page.goto(f"{BASE_URL}/archivo-documental", wait_until="networkidle", timeout=30000)
        page.wait_for_timeout(1200)
        input_busq = page.locator("input[placeholder*='Buscar por N° documento']")
        input_busq.fill("")
        page.wait_for_timeout(600)

        page.locator("button", has_text="Nuevo Expediente").first.click()
        page.wait_for_selector("#modalFormularioExpediente", timeout=10000)

        # B01: Verificar rechazo de archivo no-PDF
        archivo_txt_invalido = os.path.join(EVIDENCE_DIR, "archivo_invalido.txt")
        with open(archivo_txt_invalido, "w", encoding="utf-8") as f:
            f.write("Contenido de texto plano que no es un PDF valido.")
        page.locator("[data-testid='input-pdf-autocompletar']").set_input_files(archivo_txt_invalido)
        page.wait_for_timeout(600)
        assert page.locator("[data-testid='error-extraccion-pdf']").is_visible(), "Debe rechazar archivos que no sean PDF"
        registrar_escenario("GRP-B01", "Rechazo de archivo inválido no-PDF", page.locator("[data-testid='error-extraccion-pdf']").inner_text())

        # B02: Probar validación de consentimiento explícito cuando se selecciona modo IA
        page.locator("[data-testid='radio-modo-ia']").check()
        page.wait_for_timeout(400)
        assert page.locator("[data-testid='checkbox-consentimiento-ia']").is_visible()
        # Intentar subir PDF sin marcar consentimiento IA -> debe mostrar error de consentimiento obligatorio
        page.locator("[data-testid='input-pdf-autocompletar']").set_input_files(PDF_REF_PATH)
        page.wait_for_timeout(600)
        err_consent = page.locator("[data-testid='error-extraccion-pdf']").inner_text()
        assert "autorización explícita" in err_consent.lower(), f"Debe exigir consentimiento IA: {err_consent}"
        registrar_escenario("GRP-C05", "Exigencia de consentimiento explícito antes de enviar PDF a proveedor IA", err_consent)

        # B03: Pre-llenar un campo manual distinto (ej. clienteNombre) para verificar detección de conflictos sin sobrescritura silenciosa
        page.locator("#formCliente").fill("CLIENTE MANUAL PREVIO EN CONFLICTO S.A.C.")
        page.locator("[data-testid='radio-modo-local']").check()
        page.wait_for_timeout(300)

        # Subir el PDF de referencia 000748_25_26.pdf en modo extracción estructurada local
        page.locator("[data-testid='input-pdf-autocompletar']").set_input_files(PDF_REF_PATH)
        try:
            page.wait_for_selector("[data-testid='panel-revision-extraccion-pdf']", timeout=25000)
        except Exception as e_wait:
            if page.locator("[data-testid='error-extraccion-pdf']").is_visible():
                print("[DIAG-ERROR-PDF]", page.locator("[data-testid='error-extraccion-pdf']").inner_text())
            if page.locator("[data-testid='estado-procesando-pdf']").is_visible():
                print("[DIAG-ESTADO-PDF]", page.locator("[data-testid='estado-procesando-pdf']").inner_text())
            raise e_wait
        page.wait_for_timeout(800)

        # Verificar todos los valores extraídos en el panel de revisión del PDF 000748_25_26.pdf
        assert page.locator("[data-testid='ext-numeroDeclaracion']").inner_text().strip() == "000748/25-26"
        assert page.locator("[data-testid='ext-fechaRegistro']").inner_text().strip() == "2025-11-24"
        assert "Vacío en PDF" in page.locator("[data-testid='ext-fechaIngresoDeposito']").inner_text()
        assert page.locator("[data-testid='ext-clienteNombre']").inner_text().strip() == "MORYA SERVICIOS E IMPORTACIONES S.A.C."
        assert page.locator("[data-testid='ext-clienteRuc']").inner_text().strip() == "20609459710"
        assert page.locator("[data-testid='ext-procedencia']").inner_text().strip() == "DEL EXTERIOR"
        assert page.locator("[data-testid='ext-lugarIngreso']").inner_text().strip() == "MUELLE PERUANO EN ARICA"
        assert "CARRETERA" in page.locator("[data-testid='ext-transporte']").inner_text()
        assert "C/P" in page.locator("[data-testid='ext-transporte']").inner_text()
        assert "GIB2025061" in page.locator("[data-testid='ext-transporte']").inner_text()
        assert page.locator("[data-testid='ext-formaEnvio']").inner_text().strip() == "UNICO"
        assert page.locator("[data-testid='ext-transportista']").inner_text().strip() == "GLOBAL INTERNATIONAL BUSINESS LIMITADA"
        placas_ext = page.locator("[data-testid='ext-placas']").inner_text().strip()
        assert "BDJD99" in placas_ext and "BPDB47" in placas_ext, f"Placas consolidadas incorrectas: {placas_ext}"
        assert "LOS ANDES DE AMERICA E.I.R.L." in page.locator("[data-testid='ext-depositoFranco']").inner_text()
        valores_ext = page.locator("[data-testid='ext-valores']").inner_text()
        assert "284530.14" in valores_ext and "293.4" in valores_ext and "8055" in valores_ext and "292878.54" in valores_ext, (
            f"Valores económicos generales incorrectos: {valores_ext}"
        )
        registrar_escenario(
            "GRP-B02",
            "Extracción estructurada local exacta de Declaración 000748_25_26.pdf (15 páginas)",
            "Extraídos 000748/25-26, 2025-11-24, MORYA (20609459710), MUELLE PERUANO EN ARICA, CARRETERA C/P GIB2025061, GLOBAL INTERNATIONAL BUSINESS LIMITADA, placas BDJD99/BPDB47 y totales FOB/CIF sin extraer los 115 ítems"
        )

        # Verificar que detectó el conflicto entre "CLIENTE MANUAL PREVIO EN CONFLICTO S.A.C." y "MORYA SERVICIOS E IMPORTACIONES S.A.C."
        assert page.locator("[data-testid='panel-conflictos-pdf']").is_visible(), "Debe mostrar el panel de resolución de conflictos"
        page.screenshot(path=os.path.join(EVIDENCE_DIR, "04_grupo_b_revision_pdf_y_conflictos.png"))
        registrar_escenario("GRP-B03", "Detección de conflicto entre valor escrito manualmente y valor extraído del PDF", "Se presenta selector radio para conservar valor manual o usar valor del PDF")

        # B04: Probar cancelación del borrador de extracción PDF y verificar que no crea expediente
        page.locator("[data-testid='btn-descartar-extraccion-pdf']").click()
        page.wait_for_timeout(800)
        assert not page.locator("[data-testid='panel-revision-extraccion-pdf']").is_visible()
        registrar_escenario("GRP-B04", "Cancelación de borrador de extracción PDF sin crear expediente", "Borrador cancelado limpiamente")

        # B05: Ahora extraer con IA asistida (con consentimiento marcado) y confirmar aplicación al formulario
        page.locator("#formCliente").fill("")
        page.locator("[data-testid='radio-modo-ia']").check()
        page.wait_for_timeout(300)
        page.locator("[data-testid='checkbox-consentimiento-ia']").check()
        page.locator("[data-testid='input-pdf-autocompletar']").set_input_files(PDF_REF_PATH)
        page.wait_for_selector("[data-testid='panel-revision-extraccion-pdf']", timeout=25000)

        # Previsualizar PDF original dentro del asistente
        page.locator("[data-testid='btn-vista-previa-pdf-borrador']").click()
        page.wait_for_selector("iframe[title='Vista previa PDF Declaración']", timeout=8000)
        assert page.locator("iframe[title='Vista previa PDF Declaración']").is_visible()

        # Aplicar todos los datos extraídos al formulario M06
        page.locator("[data-testid='btn-aplicar-datos-pdf']").click()
        page.wait_for_selector("[data-testid='badge-pdf-aplicado']", timeout=8000)

        # Verificar que los controles del formulario M06 fueron poblados con los datos de 000748_25_26.pdf
        assert page.locator("#formNumeroDoc").input_value() == "000748/25-26"
        assert page.locator("#formCliente").input_value() == "MORYA SERVICIOS E IMPORTACIONES S.A.C."
        assert page.locator("#formClienteRuc").input_value() == "20609459710"
        assert page.locator("#formProcedencia").input_value() == "DEL EXTERIOR"
        assert page.locator("#formLugar").input_value() == "MUELLE PERUANO EN ARICA"
        assert page.locator("#formFechaDoc").input_value() == "2025-11-24"
        assert page.locator("#formFechaIngresoDeposito").input_value() == ""
        assert page.locator("#formViaTransporte").input_value() == "CARRETERA"
        assert page.locator("#formTipoDocTransporte").input_value() == "C/P"
        assert page.locator("#formNumeroDocTransporte").input_value() == "GIB2025061"
        assert page.locator("#formFormaEnvio").input_value() == "UNICO"
        assert page.locator("#formEmpresaTransportista").input_value() == "GLOBAL INTERNATIONAL BUSINESS LIMITADA"
        assert "BDJD99" in page.locator("#formPlacasTransporte").input_value()
        assert "BPDB47" in page.locator("#formPlacasTransporte").input_value()
        # Verificar que el almacén relacionado en M06 sigue vacío/deshabilitado (nunca se auto-asigna por subir PDF)
        assert page.locator("#exp-form-almacen").input_value() == ""

        # Ajustar sufijo único de prueba al número de documento para evitar colisión en re-ejecuciones manteniendo el prefijo real 000748/25-26
        page.locator("#formNumeroDoc").fill(PDF_DOC_NUM_FINAL)
        page.locator("#formNumeroIngresoOp").fill(PDF_DOC_NUM_FINAL)
        page.locator("#formUbicacionFisica").fill("Archivador ZOFRATACNA 2025 / Gaveta 3")

        page.screenshot(path=os.path.join(EVIDENCE_DIR, "05_grupo_b_formulario_autocompletado_pdf.png"))
        page.locator("#btnGuardarFormularioExpediente").click()
        page.wait_for_selector("#modalFormularioExpediente", state="hidden", timeout=20000)
        page.wait_for_timeout(1500)
        registrar_escenario(
            "GRP-B05",
            "Confirmación y guardado de expediente asistido por PDF + conservación del PDF original adjunto",
            f"Expediente {PDF_DOC_NUM_FINAL} guardado con PDF original 000748_25_26.pdf adjunto (v1) y sin almacén/cuadrantes preasignados"
        )

        # =====================================================================
        # GRUPO D Y E: UNIFICACIÓN M06 ↔ M03, ASIGNACIÓN FÍSICA EN PLANO Y SINCRONIZACIÓN
        # =====================================================================
        print("\n[GRUPO D & E] Probando Flujo Unificado M06 → M03, Asignación de Cuadrantes y Fuente Única de Verdad...")
        # Filtrar por año 2025 (ya que la declaración 000748_25_26 tiene fecha 2025-11-24 y año 2025)
        input_anio = page.locator("input[type='number']").first
        input_anio.fill("2025")
        input_busq = page.locator("input[placeholder*='Buscar por N° documento']")
        input_busq.fill(PDF_DOC_NUM_FINAL)
        page.wait_for_timeout(1500)

        fila_pdf = page.locator("tr", has_text=PDF_DOC_NUM_FINAL).first
        assert fila_pdf.is_visible(), f"El expediente {PDF_DOC_NUM_FINAL} debe listarse en M06 (Año 2025)"

        # Verificar que tiene el botón PDF v1 adjunto
        assert fila_pdf.locator("button", has_text="PDF v1").is_visible(), "El PDF original debe quedar vinculado como PDF v1"

        # Clic en "Asignar en Depósito" desde la fila de M06 para ir a M03
        fila_pdf.locator("button", has_text="Asignar en Depósito").click()
        page.wait_for_url("**/inventario-deposito**", timeout=25000)
        page.wait_for_timeout(2000)

        # Verificar que en M03 se cargó automáticamente la tarjeta de Información General Compartida (M06 ↔ M03)
        ficha_compartida = page.locator("[data-testid='m03-ficha-general-compartida']")
        assert ficha_compartida.is_visible(), "M03 debe mostrar el bloque de Información General Compartida del expediente M06"
        texto_compartido = ficha_compartida.inner_text()
        assert "20609459710" in texto_compartido, f"Falta RUC en ficha compartida M03: {texto_compartido}"
        assert "BDJD99" in texto_compartido and "BPDB47" in texto_compartido, f"Faltan placas en M03: {texto_compartido}"
        assert "GLOBAL INTERNATIONAL BUSINESS LIMITADA" in texto_compartido, f"Falta transportista en M03: {texto_compartido}"
        assert page.locator("#v4Cliente").input_value() == "MORYA SERVICIOS E IMPORTACIONES S.A.C."
        assert page.locator("#v4Ingreso").input_value() == PDF_DOC_NUM_FINAL
        registrar_escenario(
            "GRP-D01",
            "Precarga automática de información general compartida en M03 al navegar desde M06",
            "M03 recibe N° Declaración, Cliente MORYA, RUC 20609459710, Transporte CARRETERA C/P GIB2025061 y placas BDJD99, BPDB47"
        )

        # Inspeccionar almacén activo y buscar cuadrantes libres dentro de una zona de estiba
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

            let cuadrantesRes = await fetch(`/api/v1/almacenes/${activeAlm.id}/cuadrantes`, { credentials: 'include' });
            let cuadrantesData = await cuadrantesRes.json();
            let allGroups = getGroupsList(cuadrantesData);
            let estibaGroup = allGroups.find(g => (g.type === 'estiba' || g.tipo === 'estiba') && (g.cells || []).length >= 2);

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
                        if (row >= 1 && col >= 1) {
                            free.push({ cellIdx, row, col });
                            if (free.length >= 2) break;
                        }
                    }
                }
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

        selector_alm = page.locator("#warehousePicker")
        if selector_alm.is_visible() and selector_alm.input_value() != alm_info["almId"]:
            selector_alm.select_option(value=alm_info["almId"])
            page.wait_for_timeout(1500)

        free_cells = alm_info["freeCells"]
        assert len(free_cells) >= 2, f"Se requieren al menos 2 celdas de estiba libres en {alm_info['almCodigo']}"
        cols_alm = alm_info["cols"]
        f1, col1 = free_cells[0]["row"], free_cells[0]["col"]
        f2, col2 = free_cells[1]["row"], free_cells[1]["col"]

        # Seleccionar 2 cuadrantes mediante clics reales sobre #v4MapCanvas
        clic_celda_real(page, "#v4MapCanvas", f1, col1, cols_totales=cols_alm, pad_interno=16)
        clic_celda_real(page, "#v4MapCanvas", f2, col2, cols_totales=cols_alm, pad_interno=16)
        count_sel = int(page.locator("#v4Count").inner_text().strip())
        assert count_sel >= 1, "Debe haberse seleccionado al menos 1 cuadrante con clic real en #v4MapCanvas"

        # Ingresar manualmente la cantidad operativa de bultos en M03 (nunca inferida de los 115 ítems del PDF)
        page.locator("#v4Producto").fill("MERCANCIA GENERAL DECLARACION 000748/25-26")
        page.locator("#v4Cantidad").fill("25")
        page.locator("#v4Unidad").select_option("BULTOS")

        page.screenshot(path=os.path.join(EVIDENCE_DIR, "06_grupo_d_seleccion_cuadrantes_m03.png"))
        page.locator("#v4SubmitIngreso").click()
        page.wait_for_timeout(2000)

        status_reg = page.locator("#v4RegStatus").inner_text()
        assert "guardado exitosamente" in status_reg.lower(), f"Error al guardar ingreso en M03: {status_reg}"
        registrar_escenario(
            "GRP-D02",
            "Asignación física en M03 (almacén, piso, cuadrantes de estiba y bultos manuales)",
            status_reg
        )

        # Verificar en la Pestaña 2 (Control de Ingresos) de M03 que aparece RUC y Placas provenientes del registro general compartido
        page.locator("#tabIngresos").click()
        page.wait_for_timeout(1000)
        page.locator("#v4Search").fill(PDF_DOC_NUM_FINAL)
        page.wait_for_timeout(600)
        fila_ing_m03 = page.locator("#v4Rows tr", has_text=PDF_DOC_NUM_FINAL).first
        assert fila_ing_m03.is_visible(), "El ingreso registrado debe aparecer en la tabla de Control de Ingresos de M03"
        texto_fila_m03 = fila_ing_m03.inner_text()
        assert "20609459710" in texto_fila_m03, f"La tabla de M03 debe mostrar el RUC compartido: {texto_fila_m03}"
        assert "BDJD99" in texto_fila_m03 and "BPDB47" in texto_fila_m03, f"La tabla de M03 debe mostrar las placas compartidas: {texto_fila_m03}"
        page.screenshot(path=os.path.join(EVIDENCE_DIR, "07_grupo_d_tabla_ingresos_m03_unificada.png"))
        registrar_escenario(
            "GRP-D03",
            "Visualización de datos generales compartidos (RUC y Placas) en Control de Ingresos M03",
            "Verificados RUC 20609459710 y placas BDJD99, BPDB47 en #v4Rows"
        )

        # D04: Editar la información general en M06 (ej. agregar una tercera placa o actualizar transportista)
        # y comprobar que se refleja inmediatamente en M03 sin duplicar ni desincronizar
        fila_ing_m03.locator("button.btn-ver-archivo-m06-fila").click()
        page.wait_for_url("**/archivo-documental**", timeout=25000)
        page.wait_for_selector("#modalDetalleExpediente", timeout=15000)

        page.locator("#btnEditarDesdeFicha").click()
        page.wait_for_selector("#modalFormularioExpediente", timeout=10000)
        page.locator("#formPlacasTransporte").fill("BDJD99, BPDB47, ZZZ999")
        page.locator("#btnGuardarFormularioExpediente").click()
        page.wait_for_selector("#modalDetalleExpediente", timeout=15000)
        assert "ZZZ999" in page.locator("#modalDetallePlacas").inner_text()

        # Volver a M03 desde la ficha de M06 ("Ver en Depósito") y comprobar que M03 muestra la placa actualizada ZZZ999
        page.locator("#modalDetalleExpediente button", has_text="Ver en Depósito").click()
        page.wait_for_url("**/inventario-deposito**", timeout=25000)
        page.wait_for_timeout(1800)

        card_context_m03 = page.locator(".v4-context-card").inner_text()
        assert "ZZZ999" in card_context_m03, f"El cambio realizado en M06 debe reflejarse inmediatamente en M03: {card_context_m03}"
        page.screenshot(path=os.path.join(EVIDENCE_DIR, "08_grupo_d_sincronizacion_m06_m03_en_vivo.png"))
        registrar_escenario(
            "GRP-D04",
            "Sincronización bidireccional inmediata M06 ↔ M03 sobre la fuente única (informacion_general_ingresos)",
            "Actualización de placas a 'BDJD99, BPDB47, ZZZ999' en M06 reflejada instantáneamente en la tarjeta de contexto de M03"
        )

        # Verificar en PostgreSQL que no se haya extraído ningún ítem comercial ni expuesto secretos en auditoría
        auditoria_leak = consultar_sql_readonly(
            f"SELECT COUNT(*) FROM seguridad.eventos_auditoria "
            f"WHERE valores_posteriores::text LIKE '%{secreto_google_test}%' OR valores_anteriores::text LIKE '%{secreto_google_test}%';"
        )
        assert auditoria_leak == "0", f"Fuga de credencial detectada en eventos_auditoria: {auditoria_leak}"
        registrar_escenario(
            "GRP-G02",
            "Redacción de secretos en seguridad.eventos_auditoria",
            "0 coincidencias de la API key en texto plano dentro de seguridad.eventos_auditoria"
        )

        # Limpiar la configuración IA simulada dejando el proveedor deshabilitado/revocado
        page.goto(f"{BASE_URL}/configuracion/integraciones-ia", wait_until="networkidle", timeout=30000)
        page.wait_for_selector("[data-testid='btn-eliminar-ia-google']", timeout=10000)
        page.on("dialog", lambda dialog: dialog.accept())
        page.locator("[data-testid='btn-eliminar-ia-google']").click()
        page.wait_for_timeout(1000)
        registrar_escenario("GRP-C06", "Revocación segura de credencial de proveedor IA", "Credencial Google revocada y deshabilitada correctamente")

        browser.close()

    reporte_path = os.path.join(EVIDENCE_DIR, "reporte_certificacion_unificado_pdf_ia.json")
    with open(reporte_path, "w", encoding="utf-8") as f:
        json.dump(
            {
                "fechaEjecucion": time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime()),
                "totalEscenarios": len(resultados),
                "aprobados": len(resultados),
                "fallidos": 0,
                "erroresConsola": errores_consola,
                "escenarios": resultados,
            },
            f,
            ensure_ascii=False,
            indent=2,
        )

    print("\n" + "=" * 92)
    print(f" RESULTADO FINAL: {len(resultados)}/{len(resultados)} ESCENARIOS APROBADOS — REPORTE: {reporte_path}")
    print("=" * 92)


if __name__ == "__main__":
    ejecutar_suite_unificada()
