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
    print("=== INICIANDO SUITE DE PRUEBAS END-TO-END LAY 07-08 (INVENTARIOS) ===")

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

    # 2. Categorías
    print("\n[Paso 2] Crear y listar Categorías de Producto...")
    cat_nombre = f"Ferretería y Herramientas {uuid.uuid4().hex[:6]}"
    status, res_cat = peticion("POST", "/inventario/maestros/categorias", {"nombre": cat_nombre}, token, org_id)
    assert status in (200, 201), f"Error crear categoria: {status} {res_cat}"
    cat_id = res_cat["id"]
    print(f"-> Categoría creada: {res_cat['nombre']} (ID: {cat_id})")

    status, categorias = peticion("GET", "/inventario/maestros/categorias", None, token, org_id)
    assert any(c["id"] == cat_id for c in categorias), "La categoría no aparece en la lista"

    # 3. Unidades de Medida
    print("\n[Paso 3] Crear y listar Unidades de Medida...")
    cod_und = f"U{uuid.uuid4().hex[:4].upper()}"
    status, res_und = peticion("POST", "/inventario/maestros/unidades-medida", {
        "codigo": cod_und,
        "nombre": "Unidades Enteras",
        "decimalesPermitidos": 0
    }, token, org_id)
    assert status in (200, 201), f"Error crear unidad: {status} {res_und}"
    und_id = res_und["id"]
    print(f"-> Unidad creada: {res_und['codigo']} (ID: {und_id})")

    # 4. Propietarios de Mercancía
    print("\n[Paso 4] Registrar Propietario de Mercancía...")
    prop_ruc = f"20{uuid.uuid4().int % 100000000:08d}1"
    status, res_prop = peticion("POST", "/inventario/maestros/propietarios", {
        "nombre": "Importaciones Andinas SAC",
        "tipoDocumento": "RUC",
        "numeroDocumento": prop_ruc
    }, token, org_id)
    assert status in (200, 201), f"Error crear propietario: {status} {res_prop}"
    prop_id = res_prop["id"]
    print(f"-> Propietario creado: {res_prop['nombre']} ({prop_ruc})")

    # 5. Productos
    print("\n[Paso 5] Crear Productos Maestros...")
    cod_prod = f"PROD-{uuid.uuid4().hex[:6].upper()}"
    status, res_prod = peticion("POST", "/inventario/maestros/productos", {
        "codigoProducto": cod_prod,
        "nombre": "Esmeril Angular 7 Pulgadas",
        "categoriaId": cat_id,
        "unidadMedidaId": und_id,
        "pesoUnitarioKg": 4.5,
        "volumenUnitarioM3": 0.015,
        "requiereLote": False,
        "requiereSerie": False
    }, token, org_id)
    assert status in (200, 201), f"Error crear producto: {status} {res_prod}"
    prod_id = res_prod["id"]
    print(f"-> Producto registrado: {res_prod['codigoProducto']} - {res_prod['nombre']}")

    # 6. Partida de Mercancía
    print("\n[Paso 6] Crear Partida de Mercancía...")
    status, res_part = peticion("POST", "/inventario/maestros/partidas", {
        "productoId": prod_id,
        "propietarioId": prop_id,
        "numeroLote": "LOT-2026-X1"
    }, token, org_id)
    assert status in (200, 201), f"Error crear partida: {status} {res_part}"
    partida_id = res_part["id"]
    print(f"-> Partida registrada (ID: {partida_id})")

    # 7. Setup de Almacén y Plano Publicado para habilitar ubicaciones
    print("\n[Paso 7] Configurar Almacén y Publicar Plano con Ubicaciones Reales...")
    cod_alm = f"ALM-{uuid.uuid4().hex[:4].upper()}"
    _, alm = peticion("POST", "/almacenes", {"codigo": cod_alm, "nombre": f"Depósito Operativo {cod_alm}"}, token, org_id)
    alm_id = alm["id"]

    _, niv = peticion("POST", f"/almacenes/{alm_id}/niveles", {"codigo": "N1", "nombre": "Nivel 1 Principal"}, token, org_id)
    niv_id = niv["id"]

    _, zn = peticion("POST", f"/almacenes/{alm_id}/zonas", {"codigo": "Z-ALM", "nombre": "Zona Almacenamiento", "finalidad": "almacenamiento"}, token, org_id)
    zn_id = zn["id"]

    _, matriz = peticion("POST", f"/almacenes/{alm_id}/ubicaciones/generar-matriz", {
        "zonaId": zn_id,
        "prefijoCodigo": "UBC",
        "numeroColumnas": 2,
        "numeroNiveles": 1
    }, token, org_id)
    assert len(matriz) >= 2, f"Error generar matriz: {matriz}"
    ubc_origen_id = matriz[0]["id"]
    ubc_destino_id = matriz[1]["id"]
    print(f"-> Ubicaciones creadas: {matriz[0]['codigo']} y {matriz[1]['codigo']}")

    # Crear plano borrador y sincronizar entidades espaciales
    _, nueva_ver = peticion("POST", f"/almacenes/{alm_id}/planos", {"observaciones": "Borrador de prueba E2E"}, token, org_id)
    plano_id = nueva_ver["id"]

    elementos_sync = [
        {
            "tipo": "zona",
            "nivelEdificioId": niv_id,
            "zonaId": zn_id,
            "poligono": [{"x": 0, "y": 0}, {"x": 50, "y": 0}, {"x": 50, "y": 50}, {"x": 0, "y": 50}],
            "cotaZM": 0,
            "rotacionGrados": 0,
            "apariencia": {"color": "#3B82F6"}
        },
        {
            "tipo": "ubicacion",
            "nivelEdificioId": niv_id,
            "ubicacionId": ubc_origen_id,
            "poligono": [{"x": 5, "y": 5}, {"x": 10, "y": 5}, {"x": 10, "y": 10}, {"x": 5, "y": 10}],
            "cotaZM": 0,
            "rotacionGrados": 0,
            "apariencia": {"color": "#10B981"}
        },
        {
            "tipo": "ubicacion",
            "nivelEdificioId": niv_id,
            "ubicacionId": ubc_destino_id,
            "poligono": [{"x": 15, "y": 5}, {"x": 20, "y": 5}, {"x": 20, "y": 10}, {"x": 15, "y": 10}],
            "cotaZM": 0,
            "rotacionGrados": 0,
            "apariencia": {"color": "#10B981"}
        }
    ]

    _, plano_actualizado = peticion("PUT", f"/planos/{plano_id}", {
        "nivelesPlanos": [{
            "nivelEdificioId": niv_id,
            "elevacionM": 0,
            "alturaLibreM": 6,
            "contorno": [{"x": 0, "y": 0}, {"x": 100, "y": 0}, {"x": 100, "y": 100}, {"x": 0, "y": 100}]
        }],
        "elementos": elementos_sync
    }, token, org_id)

    # Validar y publicar plano
    peticion("POST", f"/planos/{plano_id}/validar", None, token, org_id)
    status_pub, res_pub = peticion("POST", f"/planos/{plano_id}/publicar", None, token, org_id)
    assert status_pub in (200, 201), f"Error publicando plano: {status_pub} {res_pub}"
    print(f"-> Plano {plano_id} publicado exitosamente.")

    # 8. Movimiento: Ingreso
    print("\n[Paso 8] Registrar Movimiento de INGRESO (50 unidades)...")
    idempotencia_1 = str(uuid.uuid4())
    status_ing, res_ing = peticion("POST", "/inventario/movimientos", {
        "tipo": "ingreso",
        "partidaMercanciaId": partida_id,
        "cantidad": 50,
        "ubicacionDestinoId": ubc_origen_id,
        "motivo": "Recepción de mercadería compra OC-1002",
        "claveIdempotencia": idempotencia_1
    }, token, org_id)
    assert status_ing in (200, 201), f"Error registrar ingreso: {status_ing} {res_ing}"
    mov_ing_id = res_ing["id"]
    print(f"-> Ingreso contabilizado. Movimiento ID: {mov_ing_id}, Asientos: {len(res_ing['asientos'])}")

    # 9. Idempotencia del Ingreso
    print("\n[Paso 9] Verificar Idempotencia...")
    status_idem, res_idem = peticion("POST", "/inventario/movimientos", {
        "tipo": "ingreso",
        "partidaMercanciaId": partida_id,
        "cantidad": 50,
        "ubicacionDestinoId": ubc_origen_id,
        "motivo": "Recepción de mercadería compra OC-1002",
        "claveIdempotencia": idempotencia_1
    }, token, org_id)
    assert status_idem in (200, 201) and res_idem["id"] == mov_ing_id, "Falla en idempotencia"
    print("-> Idempotencia verificada: retorno mismo ID sin duplicar asientos.")

    # 10. Consulta de Disponibilidad tras Ingreso
    print("\n[Paso 10] Consultar Disponibilidad de Inventario...")
    status_disp, existencias = peticion("GET", f"/inventario/existencias/disponibilidad?almacenId={alm_id}", None, token, org_id)
    assert status_disp == 200 and len(existencias) > 0, f"Error consultar existencias: {status_disp} {existencias}"
    item_origen = next(x for x in existencias if x["ubicacionId"] == ubc_origen_id)
    print(f"-> Existencias en {item_origen['ubicacionCodigo']}: Total={item_origen['cantidadTotal']}, Bloqueado={item_origen['cantidadBloqueada']}, Disponible={item_origen['cantidadDisponible']}")
    assert float(item_origen["cantidadDisponible"]) == 50.0

    # 11. Movimiento: Traslado
    print("\n[Paso 11] Registrar Movimiento de TRASLADO (20 unidades)...")
    idempotencia_2 = str(uuid.uuid4())
    status_tras, res_tras = peticion("POST", "/inventario/movimientos", {
        "tipo": "traslado",
        "partidaMercanciaId": partida_id,
        "cantidad": 20,
        "ubicacionOrigenId": ubc_origen_id,
        "ubicacionDestinoId": ubc_destino_id,
        "motivo": "Reubicación interna a posición B",
        "claveIdempotencia": idempotencia_2
    }, token, org_id)
    assert status_tras in (200, 201), f"Error traslado: {status_tras} {res_tras}"
    assert len(res_tras["asientos"]) == 2, f"Se esperaban 2 asientos, se obtuvieron {len(res_tras['asientos'])}"
    print(f"-> Traslado ejecutado con 2 asientos partida doble.")

    # 12. Bloqueo de Inventario
    print("\n[Paso 12] Registrar Bloqueo / Retención de Inventario (10 unidades en origen)...")
    status_bloq, res_bloq = peticion("POST", "/inventario/bloqueos", {
        "partidaMercanciaId": partida_id,
        "ubicacionId": ubc_origen_id,
        "cantidad": 10,
        "motivo": "Retención preventiva por control de calidad"
    }, token, org_id)
    assert status_bloq in (200, 201), f"Error registrar bloqueo: {status_bloq} {res_bloq}"
    bloqueo_id = res_bloq["id"]
    print(f"-> Bloqueo registrado (ID: {bloqueo_id})")

    # Verificar disponibilidad tras bloqueo
    _, existencias_bloq = peticion("GET", f"/inventario/existencias/disponibilidad?almacenId={alm_id}", None, token, org_id)
    item_bloq = next(x for x in existencias_bloq if x["ubicacionId"] == ubc_origen_id)
    print(f"-> Existencias en origen tras bloqueo: Total={item_bloq['cantidadTotal']}, Bloqueado={item_bloq['cantidadBloqueada']}, Disponible={item_bloq['cantidadDisponible']}")
    assert float(item_bloq["cantidadTotal"]) == 30.0
    assert float(item_bloq["cantidadBloqueada"]) == 10.0
    assert float(item_bloq["cantidadDisponible"]) == 20.0

    # 13. Intento de sobregiro sobre stock bloqueado
    print("\n[Paso 13] Validar rechazo de movimiento por stock retenido insuficiente...")
    status_fail, res_fail = peticion("POST", "/inventario/movimientos", {
        "tipo": "salida",
        "partidaMercanciaId": partida_id,
        "cantidad": 25, # Solo hay 20 disponibles
        "ubicacionOrigenId": ubc_origen_id,
        "motivo": "Intento de salida no autorizada",
        "claveIdempotencia": str(uuid.uuid4())
    }, token, org_id)
    assert status_fail in (400, 500) and "insuficiente" in json.dumps(res_fail).lower(), f"Debió fallar por saldo insuficiente: {status_fail} {res_fail}"
    print("-> Bloqueo protegido correctamente: la BD rechazó la salida por exceder existencias disponibles.")

    # 14. Liberación de Bloqueo
    print("\n[Paso 14] Liberar Bloqueo de Inventario...")
    status_lib, res_lib = peticion("POST", f"/inventario/bloqueos/{bloqueo_id}/liberar", {
        "motivoLiberacion": "Inspección de calidad aprobada sin observaciones"
    }, token, org_id)
    assert status_lib in (200, 201), f"Error liberar bloqueo: {status_lib} {res_lib}"
    print("-> Bloqueo liberado exitosamente.")

    # 15. Salida Contabilizada
    print("\n[Paso 15] Registrar Salida Final (30 unidades)...")
    status_sal, res_sal = peticion("POST", "/inventario/movimientos", {
        "tipo": "salida",
        "partidaMercanciaId": partida_id,
        "cantidad": 30,
        "ubicacionOrigenId": ubc_origen_id,
        "motivo": "Despacho final a cliente",
        "claveIdempotencia": str(uuid.uuid4())
    }, token, org_id)
    assert status_sal in (200, 201), f"Error registrar salida: {status_sal} {res_sal}"
    print(f"-> Salida contabilizada con éxito.")

    # 16. Verificación de saldo 0 en origen y 20 en destino
    print("\n[Paso 16] Verificación final de saldos multialmacén...")
    _, existencias_fin = peticion("GET", f"/inventario/existencias/disponibilidad?almacenId={alm_id}", None, token, org_id)
    saldo_orig = next((x for x in existencias_fin if x["ubicacionId"] == ubc_origen_id), None)
    saldo_dest = next((x for x in existencias_fin if x["ubicacionId"] == ubc_destino_id), None)

    assert saldo_orig is None or float(saldo_orig["cantidadTotal"]) == 0.0, f"Saldo origen incorrecto: {saldo_orig}"
    assert saldo_dest is not None and float(saldo_dest["cantidadTotal"]) == 20.0, f"Saldo destino incorrecto: {saldo_dest}"
    print(f"-> Saldos verificados: Origen=0, Destino=20.")

    print("\n=======================================================")
    print(" TODAS LAS PRUEBAS E2E DE LAY 07-08 PASARON EXITOSAMENTE (16/16)")
    print("=======================================================")

if __name__ == "__main__":
    run_tests()
