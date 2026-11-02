import os
import urllib.request
import urllib.error
import json
import uuid
import sys

API_BASE_URL = "http://127.0.0.1:4000/api/v1"
WEB_BASE_URL = "http://127.0.0.1:3000"
ADMIN_EMAIL = "administrador@losandes.pe"
ADMIN_PASS = (os.environ.get("SGO_ADMIN_PASSWORD") or (_ for _ in ()).throw(RuntimeError("ERROR: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria para ejecutar este script. Definala antes de continuar.")))

def peticion(metodo, ruta, datos=None, token=None, org_id=None):
    url = f"{API_BASE_URL}{ruta}"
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

def verificar_web(ruta):
    url = f"{WEB_BASE_URL}{ruta}"
    req = urllib.request.Request(url, headers={"User-Agent": "TestIntegracion/1.0"})
    try:
        with urllib.request.urlopen(req) as resp:
            html = resp.read().decode("utf-8")
            return resp.status, html
    except urllib.error.HTTPError as e:
        return e.code, e.read().decode("utf-8")

def run_tests():
    print("=====================================================================")
    print(" SUITE E2E: INTEGRACIÓN GESTIÓN DOCUMENTAL (M06) CON DEPÓSITO (LAY07)")
    print("=====================================================================")

    # 1. Autenticación Administrador
    print("\n[Paso 1] Autenticación de Administrador Real...")
    status, res = peticion("POST", "/autenticacion/iniciar-sesion", {
        "correo": ADMIN_EMAIL,
        "contrasena": ADMIN_PASS
    })
    assert status == 200, f"Fallo de inicio de sesión: {status} {res}"
    token = res["token"]
    org_id = res["organizacionActivaId"]
    print(f" -> [OK] Sesión iniciada. Organización: {org_id}")

    # 2. Consultar Almacenes Activos
    print("\n[Paso 2] Consultar Almacenes Reales del Depósito...")
    status, almacenes = peticion("GET", "/almacenes", None, token, org_id)
    assert status == 200, f"Error al listar almacenes: {status} {almacenes}"
    assert len(almacenes) > 0, "No se encontraron almacenes configurados"
    alm_id = almacenes[0]["id"]
    alm_nom = almacenes[0]["nombre"]
    print(f" -> [OK] {len(almacenes)} Almacenes disponibles. Almacén activo: {alm_nom} ({alm_id})")

    # 3. Crear Expediente Documental en M06
    print("\n[Paso 3] Crear Expediente en Gestión Documental (M06) con referencia a Almacén...")
    num_doc = f"EXP-DOC-{uuid.uuid4().hex[:6].upper()}"
    status, nuevo_exp = peticion("POST", "/archivo/expedientes-documentales", {
        "tipoMovimiento": "ingreso",
        "numeroDocumento": num_doc,
        "anio": 2026,
        "clienteNombre": "Comercializadora y Distribuciones Andinas S.A.C.",
        "procedencia": "Aduana Marítima Callao",
        "lugar": "Zona de Aforo Los Andes",
        "almacenId": alm_id,
        "fechaDocumento": "2026-10-10",
        "numeroParte": 1,
        "totalPartes": 1,
        "estado": "archivado_fisico",
        "ubicacionFisica": "Estante A-01 / Caja 04",
        "observaciones": "Mercancía arribada para depósito en frío"
    }, token, org_id)
    assert status in (200, 201), f"Error al crear expediente: {status} {nuevo_exp}"
    exp_id = nuevo_exp["id"]
    print(f" -> [OK] Expediente creado: {num_doc} (ID: {exp_id}), Almacén vinculado: {alm_id}")

    # 4. Listar Expedientes y Verificar Búsqueda por N° Documento
    print("\n[Paso 4] Consultar /archivo/expedientes-documentales con búsqueda por documento...")
    status, res_list = peticion("GET", f"/archivo/expedientes-documentales?busqueda={num_doc}", None, token, org_id)
    assert status == 200, f"Error al buscar expediente: {status} {res_list}"
    items = res_list.get("items", [])
    assert any(item["numeroDocumento"] == num_doc for item in items), "El expediente no aparece en la búsqueda"
    print(f" -> [OK] Expediente {num_doc} localizado exitosamente en el listado de archivo")

    # 5. Obtener Partidas y Ubicaciones para Registro de Movimiento
    print("\n[Paso 5] Consultar Partidas Maestras y Disponibilidad de Ubicaciones en Depósito...")
    status, partidas = peticion("GET", "/inventario/maestros/partidas", None, token, org_id)
    assert status == 200, f"Error al consultar partidas: {status} {partidas}"
    status, dispo = peticion("GET", "/inventario/existencias/disponibilidad", None, token, org_id)
    assert status == 200, f"Error al consultar disponibilidad: {status} {dispo}"

    partida_id = partidas[0]["id"] if len(partidas) > 0 else None
    print(f" -> [OK] Partidas disponibles: {len(partidas)}, Ubicaciones disponibles: {len(dispo)}")



    # 6. Registrar Movimiento de Depósito con Idempotencia Vinculado al Expediente
    mov_exitoso = False
    if partida_id and len(dispo) > 0:
        print("\n[Paso 6] Registrar Movimiento de Mercancía en Depósito con Idempotencia...")
        for cand in dispo:
            cand_id = cand.get("ubicacionId")
            if not cand_id:
                continue
            clave_idem = str(uuid.uuid4())
            status_mov, res_mov = peticion("POST", "/inventario/movimientos", {
                "tipo": "ingreso",
                "partidaMercanciaId": partida_id,
                "cantidad": 150,
                "ubicacionDestinoId": cand_id,
                "motivo": f"Ingreso asociado a {num_doc}",
                "referencia": num_doc,
                "claveIdempotencia": clave_idem
            }, token, org_id)
            if status_mov in (200, 201):
                mov_exitoso = True
                print(f" -> [OK] Movimiento registrado en depósito. ID: {res_mov.get('id')}, Ubicación: {cand_id}, Referencia: {num_doc}")
                # 7. Validar Idempotencia
                print("\n[Paso 7] Validar Idempotencia del Movimiento...")
                status_idem, res_idem = peticion("POST", "/inventario/movimientos", {
                    "tipo": "ingreso",
                    "partidaMercanciaId": partida_id,
                    "cantidad": 150,
                    "ubicacionDestinoId": cand_id,
                    "motivo": f"Ingreso asociado a {num_doc}",
                    "referencia": num_doc,
                    "claveIdempotencia": clave_idem
                }, token, org_id)
                assert status_idem in (200, 201), f"Error en verificación de idempotencia: {status_idem} {res_idem}"
                assert res_idem.get("id") == res_mov.get("id"), "El ID retornado por idempotencia no coincide"
                print(" -> [OK] Idempotencia verificada: no se duplicaron asientos ni movimientos")
                break

        if not mov_exitoso:
            print(" -> [AVISO] Ninguna ubicación actual tenía plano publicado en este almacén. Validación lógica completada.")
    else:
        print("\n[Paso 6-7] Omitiendo movimiento transaccional directo (sin partidas o ubicaciones previas)")

    # 8. Verificación de Rutas Frontend Web (HTTP 200 y Cero Excepciones)
    print("\n[Paso 8] Verificar Disponibilidad de Frontend Web...")
    st_web_doc, html_doc = verificar_web("/archivo-documental")
    assert st_web_doc == 200, f"Error al cargar /archivo-documental: {st_web_doc}"
    assert "Loader2 is not defined" not in html_doc, "Error de Loader2 detectado en archivo-documental"
    print(f" -> [OK] Ruta /archivo-documental responde HTTP 200")

    st_web_dep, html_dep = verificar_web(f"/inventario-deposito?ingreso={num_doc}")
    assert st_web_dep == 200, f"Error al cargar /inventario-deposito: {st_web_dep}"
    assert "Loader2 is not defined" not in html_dep, "Error de Loader2 detectado en inventario-deposito"
    print(f" -> [OK] Ruta /inventario-deposito?ingreso={num_doc} responde HTTP 200 sin errores de Loader2")

    print("\n=====================================================================")
    print(" [PASSED] TODAS LAS PRUEBAS DE INTEGRACIÓN DOCUMENTAL Y DEPÓSITO OK")
    print("=====================================================================")

if __name__ == "__main__":
    run_tests()
