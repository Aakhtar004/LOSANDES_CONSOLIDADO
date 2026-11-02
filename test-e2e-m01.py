import os
import urllib.request
import urllib.error
import json
import uuid
import sys
import subprocess
from argon2 import PasswordHasher, Type

BASE_URL = "http://127.0.0.1:4000/api/v1"
ADMIN_EMAIL = "administrador@losandes.pe"
ADMIN_PASS = (os.environ.get("SGO_ADMIN_PASSWORD") or (_ for _ in ()).throw(RuntimeError("ERROR: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria para ejecutar este script. Definala antes de continuar.")))

COLABORADOR_EMAIL = f"colaborador.{uuid.uuid4().hex[:6]}@losandes.pe"
COLABORADOR_PASS = "ClaveColaborador2026!Real"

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

def crear_usuario_colaborador(org_id):
    """Crea un usuario real operativo en la BD para probar la aprobación independiente."""
    hasher = PasswordHasher(time_cost=3, memory_cost=65536, parallelism=1, type=Type.ID)
    huella = hasher.hash(COLABORADOR_PASS)
    usuario_id = str(uuid.uuid4())
    rol_id = str(uuid.uuid4())

    sql = f"""
    BEGIN;
    INSERT INTO seguridad.usuarios(id, correo, nombre_completo) 
    VALUES ('{usuario_id}', '{COLABORADOR_EMAIL}', 'Colaborador Operativo Almacen');

    INSERT INTO seguridad.credenciales_locales(usuario_id, hash_contrasena) 
    VALUES ('{usuario_id}', '{huella}');

    INSERT INTO seguridad.membresias(organizacion_id, usuario_id, nombre_visible) 
    VALUES ('{org_id}', '{usuario_id}', 'Colaborador Operativo');

    INSERT INTO seguridad.roles(id, organizacion_id, nombre) 
    VALUES ('{rol_id}', '{org_id}', 'Operador Gastos {uuid.uuid4().hex[:4]}');

    INSERT INTO seguridad.roles_membresias(organizacion_id, usuario_id, rol_id) 
    VALUES ('{org_id}', '{usuario_id}', '{rol_id}');

    INSERT INTO seguridad.permisos_roles(organizacion_id, rol_id, modulo, accion, alcance)
    VALUES 
      ('{org_id}', '{rol_id}', 'M01', 'consultar', 'todos'),
      ('{org_id}', '{rol_id}', 'M01', 'escribir', 'todos'),
      ('{org_id}', '{rol_id}', 'transversal', 'consultar', 'todos');
    COMMIT;
    """

    import tempfile
    with tempfile.NamedTemporaryFile(mode='w', suffix='.sql', delete=False) as f:
        f.write(sql)
        temp_path = f.name

    try:
        with open(temp_path, 'r') as f_in:
            res = subprocess.run(
                ["docker", "compose", "exec", "-T", "base-datos", "psql", "-U", "administrador_bd", "-d", "gestion_operativa"],
                stdin=f_in, capture_output=True, text=True, cwd="Base_Datos_Gestion_Operativa_v06"
            )
        if res.returncode != 0:
            raise RuntimeError(f"Error creando usuario auxiliar: {res.stderr}")
    finally:
        import os
        try:
            os.remove(temp_path)
        except Exception:
            pass

    return usuario_id

def run_tests():
    print("=== INICIANDO SUITE DE PRUEBAS END-TO-END M01 GASTOS DE PERSONAL ===")

    # 1. Login Admin
    print("\n[Paso 1] Iniciar sesión con Administrador Real...")
    status, res_admin = peticion("POST", "/autenticacion/iniciar-sesion", {
        "correo": ADMIN_EMAIL,
        "contrasena": ADMIN_PASS
    })
    assert status == 200, f"Error login admin: {status} {res_admin}"
    token_admin = res_admin["token"]
    org_id = res_admin["organizacionActivaId"]
    print(f"-> Sesión Admin iniciada exitosamente. Org: {org_id}")

    # 2. Crear y listar Categorías de Gastos
    print("\n[Paso 2] Crear y listar Categorías de Gastos de Personal...")
    nom_cat = f"Alimentación y Viáticos Depósito {uuid.uuid4().hex[:4]}"
    status, cat_res = peticion("POST", "/gastos/categorias", {
        "nombre": nom_cat
    }, token_admin, org_id)
    assert status in (200, 201), f"Error crear categoría de gasto: {status} {cat_res}"
    cat_id = cat_res["id"]

    status, categorias = peticion("GET", "/gastos/categorias", None, token_admin, org_id)
    assert status == 200 and len(categorias) > 0, f"Error listando categorías: {status} {categorias}"
    print(f"-> Categoría de gasto creada: [{cat_res['nombre']}] (ID: {cat_id})")

    # 3. Crear usuario auxiliar colaborador para probar regla de aprobación independiente
    print("\n[Paso 3] Crear y autenticar Usuario Operativo (Colaborador)...")
    usuario_colab_id = crear_usuario_colaborador(org_id)
    status, res_colab = peticion("POST", "/autenticacion/iniciar-sesion", {
        "correo": COLABORADOR_EMAIL,
        "contrasena": COLABORADOR_PASS
    })
    assert status == 200, f"Error login colaborador: {status} {res_colab}"
    token_colab = res_colab["token"]
    print(f"-> Colaborador autenticado: {COLABORADOR_EMAIL} (ID: {usuario_colab_id})")

    # 4. Colaborador crea gasto en borrador
    print("\n[Paso 4] Colaborador registra Gasto en estado Borrador (S/. 120.50)...")
    status, gasto1 = peticion("POST", "/gastos", {
        "categoriaId": cat_id,
        "fechaGasto": "2026-10-06",
        "importe": 120.50,
        "descripcion": "Almuerzo de cuadrilla por descarga extraordinaria contenedor MSCU"
    }, token_colab, org_id)
    assert status in (200, 201), f"Error crear gasto: {status} {gasto1}"
    assert gasto1["estado"] == "borrador", f"Estado esperado borrador, obtenido: {gasto1['estado']}"
    gasto1_id = gasto1["id"]
    print(f"-> Gasto 1 creado en borrador ID: {gasto1_id}")

    # 5. Colaborador edita gasto borrador
    print("\n[Paso 5] Colaborador edita monto de Gasto Borrador (S/. 135.00)...")
    status, gasto1_edit = peticion("PUT", f"/gastos/{gasto1_id}", {
        "importe": 135.00,
        "descripcion": "Almuerzo y refrigerio de cuadrilla por descarga extraordinaria"
    }, token_colab, org_id)
    assert status == 200, f"Error editando gasto: {status} {gasto1_edit}"
    assert gasto1_edit["importe"] == 135.00, f"Monto no actualizado: {gasto1_edit['importe']}"
    print(f"-> Gasto 1 editado correctamente. Nuevo importe: S/. {gasto1_edit['importe']}")

    # 6. Colaborador envía gasto a revisión
    print("\n[Paso 6] Colaborador envía Gasto a Revisión (borrador -> enviado)...")
    status, gasto1_env = peticion("POST", f"/gastos/{gasto1_id}/enviar", {
        "motivo": "Envío para aprobación de jefatura con boleta de sustento"
    }, token_colab, org_id)
    assert status in (200, 201), f"Error enviando gasto: {status} {gasto1_env}"
    assert gasto1_env["estado"] == "enviado", f"Estado esperado enviado, obtenido: {gasto1_env['estado']}"
    print(f"-> Gasto 1 enviado a revisión con éxito.")

    # 7. Intentar auto-aprobación con el mismo colaborador (Debe fallar por regla de negocio SQL)
    print("\n[Paso 7] Validar restricción de Aprobación Independiente (auto-aprobación rechazada)...")
    status, res_auto = peticion("POST", f"/gastos/{gasto1_id}/aprobar", {
        "motivo": "Auto-aprobación inválida"
    }, token_colab, org_id)
    assert status in (400, 403), f"Se esperaba rechazo de auto-aprobación pero respondió: {status} {res_auto}"
    print(f"-> Restricción validada correctamente (HTTP {status} bloqueó auto-aprobación).")

    # 8. Administrador aprueba el gasto
    print("\n[Paso 8] Administrador revisa y Aprueba Gasto 1 (enviado -> aprobado)...")
    status, gasto1_apr = peticion("POST", f"/gastos/{gasto1_id}/aprobar", {
        "motivo": "Gastos conforme a política de cuadrillas de turno tarde"
    }, token_admin, org_id)
    assert status in (200, 201), f"Error aprobando gasto: {status} {gasto1_apr}"
    assert gasto1_apr["estado"] == "aprobado", f"Estado esperado aprobado, obtenido: {gasto1_apr['estado']}"
    print(f"-> Gasto 1 APROBADO por Administrador.")

    # 9. Flujo de Rechazo: Crear 2do gasto, enviarlo y rechazarlo
    print("\n[Paso 9] Probar flujo de Rechazo de Rendición con motivo obligatorio...")
    status, gasto2 = peticion("POST", "/gastos", {
        "categoriaId": cat_id,
        "fechaGasto": "2026-10-06",
        "importe": 850.00,
        "descripcion": "Compra de herramientas sin cotización previa"
    }, token_colab, org_id)
    assert status in (200, 201), f"Error creando gasto 2: {status} {gasto2}"
    gasto2_id = gasto2["id"]

    peticion("POST", f"/gastos/{gasto2_id}/enviar", {"motivo": "Envío revisión"}, token_colab, org_id)

    status, gasto2_rec = peticion("POST", f"/gastos/{gasto2_id}/rechazar", {
        "motivo": "Importe supera el límite de rendición directa; requiere orden de compra corporativa"
    }, token_admin, org_id)
    assert status in (200, 201), f"Error rechazando gasto: {status} {gasto2_rec}"
    assert gasto2_rec["estado"] == "rechazado", f"Estado esperado rechazado, obtenido: {gasto2_rec['estado']}"
    print(f"-> Gasto 2 rechazado con motivo registrado en auditoría inmutable.")

    # 10. Contabilizar Gasto Aprobado vinculándolo a Caja Chica / Banco
    print("\n[Paso 10] Contabilizar Gasto 1 vinculándolo a Cuenta Financiera...")
    # Obtener una cuenta financiera existente
    status, cuentas = peticion("GET", "/finanzas/cuentas", None, token_admin, org_id)
    assert status == 200 and len(cuentas) > 0, f"No hay cuentas financieras: {cuentas}"
    cuenta_id = cuentas[0]["id"]

    status, gasto1_cont = peticion("POST", f"/gastos/{gasto1_id}/contabilizar", {
        "cuentaFinancieraId": cuenta_id,
        "motivo": "Desembolso en efectivo de Caja Chica Lurín"
    }, token_admin, org_id)
    assert status in (200, 201), f"Error contabilizando gasto: {status} {gasto1_cont}"
    assert gasto1_cont["estado"] == "contabilizado", f"Estado esperado contabilizado: {gasto1_cont['estado']}"
    assert gasto1_cont["movimientoFinancieroId"] is not None, "Debe tener movimiento financiero vinculado"
    print(f"-> Gasto 1 CONTABILIZADO exitosamente. Movimiento Financiero ID: {gasto1_cont['movimientoFinancieroId']}")

    # 11. Consultar Detalle con Historial de Decisiones
    print("\n[Paso 11] Consultar Detalle del Gasto con Historial Inmutable de Decisiones...")
    status, gasto_detalle = peticion("GET", f"/gastos/{gasto1_id}", None, token_admin, org_id)
    assert status == 200, f"Error obteniendo detalle: {status} {gasto_detalle}"
    assert len(gasto_detalle.get("decisiones", [])) >= 2, f"Historial incompleto: {gasto_detalle.get('decisiones')}"
    print(f"-> Historial verificado con {len(gasto_detalle['decisiones'])} eventos de decisión ({[d['decision'] for d in gasto_detalle['decisiones']]}).")

    # 12. Consultar Resumen Global de Gastos
    print("\n[Paso 12] Consultar Resumen Global de Gastos y Rendiciones...")
    status, resumen = peticion("GET", "/gastos/resumen", None, token_admin, org_id)
    assert status == 200, f"Error resumen: {status} {resumen}"
    print(f"-> Resumen: Contabilizados={resumen['totalContabilizado']}, Rechazados={resumen['totalRechazado']}, Monto Contabilizado=S/. {resumen['montoTotalContabilizado']:.2f}")

    print("\n=======================================================")
    print(" TODAS LAS PRUEBAS E2E DE M01 GASTOS PASARON CON ÉXITO (12/12)")
    print("=======================================================\n")

if __name__ == "__main__":
    try:
        run_tests()
    except Exception as e:
        print(f"\n[ERROR FATAL] Falló la suite de pruebas E2E M01: {e}")
        sys.exit(1)
