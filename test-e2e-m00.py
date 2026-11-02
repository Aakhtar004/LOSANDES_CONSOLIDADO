import os
import urllib.request
import urllib.error
import json
import uuid
import sys

BASE_URL = "http://127.0.0.1:4000/api/v1"
ADMIN_EMAIL = "administrador@losandes.pe"
ADMIN_PASS = (os.environ.get("SGO_ADMIN_PASSWORD") or (_ for _ in ()).throw(RuntimeError("ERROR: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria para ejecutar este script. Definala antes de continuar.")))

def peticion(metodo, ruta, datos=None, token=None, org_id=None):
    url = f"{BASE_URL}{ruta}"
    headers = {"Content-Type": "application/json"}
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if org_id:
        headers["x-organizacion-id"] = org_id

    body = json.dumps(datos).encode("utf-8") if datos is not None else None
    req = urllib.request.Request(url, data=body, headers=headers, method=metodo)

    try:
        with urllib.request.urlopen(req) as resp:
            resp_body = resp.read().decode("utf-8")
            return resp.status, json.loads(resp_body) if resp_body else {}
    except urllib.error.HTTPError as e:
        resp_body = e.read().decode("utf-8")
        try:
            parsed = json.loads(resp_body)
        except Exception:
            parsed = {"raw": resp_body}
        return e.code, parsed

def run_tests():
    print("=== INICIANDO SUITE DE PRUEBAS END-TO-END M00 FINANZAS ===")

    # 1. Login
    print("\n[Paso 1] Iniciar sesión con Administrador Real...")
    status, res = peticion("POST", "/autenticacion/iniciar-sesion", {
        "correo": ADMIN_EMAIL,
        "contrasena": ADMIN_PASS
    })
    assert status == 200, f"Error login: {status} {res}"
    token = res["token"]
    org_id = res["organizacionActivaId"]
    print(f"-> Sesión iniciada exitosamente. Org: {org_id}")

    # 2. Categorías Financieras
    print("\n[Paso 2] Crear y listar Categorías Financieras (Ingreso y Egreso)...")
    cat_ing_nom = f"Cobro Servicios Logísticos {uuid.uuid4().hex[:4]}"
    status, cat_ing = peticion("POST", "/finanzas/categorias", {
        "nombre": cat_ing_nom,
        "tipo": "ingreso"
    }, token, org_id)
    assert status in (200, 201), f"Error crear categoria ingreso: {status} {cat_ing}"
    cat_ing_id = cat_ing["id"]

    cat_egr_nom = f"Gastos Operativos Almacén {uuid.uuid4().hex[:4]}"
    status, cat_egr = peticion("POST", "/finanzas/categorias", {
        "nombre": cat_egr_nom,
        "tipo": "egreso"
    }, token, org_id)
    assert status in (200, 201), f"Error crear categoria egreso: {status} {cat_egr}"
    cat_egr_id = cat_egr["id"]
    print(f"-> Categorías creadas: [{cat_ing['nombre']}] y [{cat_egr['nombre']}]")

    # 3. Cuentas Financieras
    print("\n[Paso 3] Crear Cuentas Financieras (Banco y Caja Chica)...")
    cta_banco_nom = f"Cuenta Corriente BCP PEN - {uuid.uuid4().hex[:4].upper()}"
    status, cta_banco = peticion("POST", "/finanzas/cuentas", {
        "nombre": cta_banco_nom,
        "moneda": "PEN"
    }, token, org_id)
    assert status in (200, 201), f"Error crear cuenta banco: {status} {cta_banco}"
    cta_banco_id = cta_banco["id"]

    cta_caja_nom = f"Caja Chica Lurín - {uuid.uuid4().hex[:4].upper()}"
    status, cta_caja = peticion("POST", "/finanzas/cuentas", {
        "nombre": cta_caja_nom,
        "moneda": "PEN"
    }, token, org_id)
    assert status in (200, 201), f"Error crear cuenta caja: {status} {cta_caja}"
    cta_caja_id = cta_caja["id"]
    print(f"-> Cuentas creadas: [{cta_banco_nom}] (ID: {cta_banco_id}) y [{cta_caja_nom}] (ID: {cta_caja_id})")

    # 4. Registrar Ingreso Facturado
    print("\n[Paso 4] Registrar Ingreso Facturado (S/. 15,000.00)...")
    ruc_cliente = f"20{uuid.uuid4().int % 100000000:08d}1"
    idempotencia_1 = str(uuid.uuid4())
    status, mov_ing = peticion("POST", "/finanzas/movimientos", {
        "cuentaId": cta_banco_id,
        "categoriaId": cat_ing_id,
        "tipo": "ingreso",
        "importe": 15000.00,
        "fechaMovimiento": "2026-10-06",
        "descripcion": "Cobro de factura por servicio de almacenamiento y custodia",
        "estadoFacturacion": "facturado",
        "tipoComprobante": "01",
        "serieComprobante": "F001",
        "numeroComprobante": f"{uuid.uuid4().int % 1000000:06d}",
        "rucEmisor": ruc_cliente,
        "contraparte": "Cliente Industrial Perú SAC",
        "claveIdempotencia": idempotencia_1
    }, token, org_id)
    assert status in (200, 201), f"Error registrar ingreso: {status} {mov_ing}"
    print(f"-> Ingreso registrado: S/. {mov_ing['importe']} en {mov_ing['cuentaNombre']}")

    # 5. Validar Saldo de la Cuenta Banco
    print("\n[Paso 5] Validar Saldo Calculado en Cuenta Banco...")
    status, cta_verif = peticion("GET", f"/finanzas/cuentas/{cta_banco_id}", None, token, org_id)
    assert status == 200 and float(cta_verif["saldoActual"]) == 15000.00, f"Saldo incorrecto: {cta_verif}"
    print(f"-> Saldo validado: S/. {cta_verif['saldoActual']:.2f}")

    # 6. Registrar Egreso
    print("\n[Paso 6] Registrar Egreso Contabilizado (S/. 2,500.00)...")
    idempotencia_2 = str(uuid.uuid4())
    status, mov_egr = peticion("POST", "/finanzas/movimientos", {
        "cuentaId": cta_banco_id,
        "categoriaId": cat_egr_id,
        "tipo": "egreso",
        "importe": 2500.00,
        "fechaMovimiento": "2026-10-06",
        "descripcion": "Pago de servicios de mantenimiento de montacargas",
        "estadoFacturacion": "no_facturado",
        "contraparte": "Servicios Técnicos Industriales SAC",
        "claveIdempotencia": idempotencia_2
    }, token, org_id)
    assert status in (200, 201), f"Error registrar egreso: {status} {mov_egr}"
    mov_egr_id = mov_egr["id"]

    # Validar nuevo saldo (15000 - 2500 = 12500)
    _, cta_verif2 = peticion("GET", f"/finanzas/cuentas/{cta_banco_id}", None, token, org_id)
    assert float(cta_verif2["saldoActual"]) == 12500.00, f"Saldo tras egreso incorrecto: {cta_verif2}"
    print(f"-> Egreso contabilizado. Nuevo saldo: S/. {cta_verif2['saldoActual']:.2f}")

    # 7. Anular Movimiento de Egreso y Validar Reversión
    print("\n[Paso 7] Anular Movimiento y Verificar Reversión de Saldo...")
    status, mov_anulado = peticion("POST", f"/finanzas/movimientos/{mov_egr_id}/anular", {
        "motivoAnulacion": "Duplicidad en la orden de pago bancario"
    }, token, org_id)
    assert status in (200, 201) and mov_anulado["estado"] == "anulado", f"Error anular movimiento: {status} {mov_anulado}"

    # Saldo debe volver a 15000
    _, cta_verif3 = peticion("GET", f"/finanzas/cuentas/{cta_banco_id}", None, token, org_id)
    assert float(cta_verif3["saldoActual"]) == 15000.00, f"Saldo tras anulación no revertido: {cta_verif3}"
    print(f"-> Movimiento anulado. Saldo restaurado a: S/. {cta_verif3['saldoActual']:.2f}")

    # 8. Transferencia Entre Cuentas
    print("\n[Paso 8] Realizar Transferencia Entre Cuentas (BCP -> Caja Chica S/. 3,000.00)...")
    status, res_trans = peticion("POST", "/finanzas/transferencias", {
        "cuentaOrigenId": cta_banco_id,
        "cuentaDestinoId": cta_caja_id,
        "categoriaEgresoId": cat_egr_id,
        "categoriaIngresoId": cat_ing_id,
        "importe": 3000.00,
        "fechaMovimiento": "2026-10-06",
        "descripcion": "Reposición de fondo fijo de caja chica"
    }, token, org_id)
    assert status in (200, 201), f"Error transferencia: {status} {res_trans}"
    print(f"-> Transferencia atómica ejecutada: Egreso ID {res_trans['egreso']['id']}, Ingreso ID {res_trans['ingreso']['id']}")

    # Validar saldos tras transferencia (BCP: 12000, Caja: 3000)
    _, cta_bcp_post = peticion("GET", f"/finanzas/cuentas/{cta_banco_id}", None, token, org_id)
    _, cta_caja_post = peticion("GET", f"/finanzas/cuentas/{cta_caja_id}", None, token, org_id)
    assert float(cta_bcp_post["saldoActual"]) == 12000.00, f"Saldo BCP incorrecto: {cta_bcp_post}"
    assert float(cta_caja_post["saldoActual"]) == 3000.00, f"Saldo Caja incorrecto: {cta_caja_post}"
    print(f"-> Saldos verificados: BCP=S/. {cta_bcp_post['saldoActual']:.2f}, Caja Chica=S/. {cta_caja_post['saldoActual']:.2f}")

    # 9. Resumen Financiero y Balance
    print("\n[Paso 9] Consultar Resumen Financiero Global...")
    status, resumen = peticion("GET", "/finanzas/resumen", None, token, org_id)
    assert status == 200, f"Error resumen: {status} {resumen}"
    print(f"-> Balance Global: Saldo Total PEN = S/. {resumen['saldoTotalPEN']:.2f}")
    assert resumen["saldoTotalPEN"] >= 15000.00

    print("\n=======================================================")
    print(" TODAS LAS PRUEBAS E2E DE M00 FINANZAS PASARON CON ÉXITO (9/9)")
    print("=======================================================")

if __name__ == "__main__":
    run_tests()
