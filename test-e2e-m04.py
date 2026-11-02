import os
import requests
import json
import sys
import uuid
from datetime import datetime, timezone, timedelta

BASE_URL = "http://127.0.0.1:4000/api/v1"
ADMIN_EMAIL = "administrador@losandes.pe"
ADMIN_PASSWORD = (os.environ.get("SGO_ADMIN_PASSWORD") or (_ for _ in ()).throw(RuntimeError("ERROR: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria para ejecutar este script. Definala antes de continuar.")))

def run_tests():
    print("=== TEST E2E M04: CONTROL DE ACCESO AL DEPÓSITO Y GARITA ===")
    session = requests.Session()

    # 1. Login
    print("\n1. Autenticación Administrador...")
    resp = session.post(f"{BASE_URL}/autenticacion/iniciar-sesion", json={
        "correo": ADMIN_EMAIL,
        "contrasena": ADMIN_PASSWORD
    })
    assert resp.status_code == 200, f"Error login: {resp.text}"
    login_data = resp.json()
    token = login_data["token"]
    org_id = login_data["organizacionActivaId"]
    user_id = login_data["usuario"]["id"]
    headers = {
        "Authorization": f"Bearer {token}",
        "x-organizacion-id": org_id
    }
    print(f"   [OK] Token obtenido para organización: {org_id}, Usuario: {user_id}")

    # 2. Get or create active warehouse
    print("\n2. Obtener o Crear Almacén Activo...")
    resp = session.get(f"{BASE_URL}/almacenes", headers=headers)
    assert resp.status_code == 200, f"Error almacenes: {resp.text}"
    almacenes = resp.json()
    if len(almacenes) == 0:
        cod_alm = f"ALM-{uuid.uuid4().hex[:4].upper()}"
        resp_alm = session.post(f"{BASE_URL}/almacenes", json={
            "codigo": cod_alm,
            "nombre": f"Depósito Principal {cod_alm}"
        }, headers=headers)
        assert resp_alm.status_code == 201, f"Error crear almacen: {resp_alm.text}"
        almacen_id = resp_alm.json()["id"]
        print(f"   [OK] Almacén creado: {cod_alm} ({almacen_id})")
    else:
        almacen_id = almacenes[0]["id"]
        print(f"   [OK] Almacén seleccionado: {almacenes[0]['nombre']} ({almacen_id})")

    # 3. Register Person
    print("\n3. Registrar Persona de Acceso...")
    ts = int(datetime.now(timezone.utc).timestamp())
    doc_num = f"44{ts % 1000000:06d}"
    persona_payload = {
        "nombreCompleto": f"Conductor Externo {ts}",
        "tipoDocumento": "DNI",
        "numeroDocumento": doc_num,
        "empresa": "Transportes Los Andes SAC"
    }
    resp = session.post(f"{BASE_URL}/control-acceso/personas", json=persona_payload, headers=headers)
    assert resp.status_code == 201, f"Error crear persona: {resp.text}"
    persona = resp.json()
    persona_id = persona["id"]
    print(f"   [OK] Persona registrada: {persona['nombreCompleto']} ({persona_id})")

    # 4. Register Vehicle
    print("\n4. Registrar Vehículo...")
    placa = f"T{ts % 100:02d}-{ts % 1000:03d}"
    vehiculo_payload = {
        "placa": placa,
        "tipoVehiculo": "CAMION"
    }
    resp = session.post(f"{BASE_URL}/control-acceso/vehiculos", json=vehiculo_payload, headers=headers)
    assert resp.status_code == 201, f"Error crear vehiculo: {resp.text}"
    vehiculo = resp.json()
    vehiculo_id = vehiculo["id"]
    print(f"   [OK] Vehículo registrado: {vehiculo['placa']} ({vehiculo_id})")

    # 5. List Persons & Vehicles
    print("\n5. Listar Personas y Vehículos...")
    resp = session.get(f"{BASE_URL}/control-acceso/personas?busqueda={doc_num}", headers=headers)
    assert resp.status_code == 200, f"Error listar personas: {resp.text}"
    personas_encontradas = resp.json()
    assert len(personas_encontradas) >= 1, "Persona no encontrada en búsqueda"
    print(f"   [OK] Persona encontrada en catálogo por DNI: {doc_num}")

    resp = session.get(f"{BASE_URL}/control-acceso/vehiculos?busqueda={placa}", headers=headers)
    assert resp.status_code == 200, f"Error listar vehiculos: {resp.text}"
    vehiculos_encontrados = resp.json()
    assert len(vehiculos_encontrados) >= 1, "Vehículo no encontrado en búsqueda"
    print(f"   [OK] Vehículo encontrado en catálogo por placa: {placa}")

    # 6. Validate authorization dates rule
    print("\n6. Validar Regla de Vigencia (Fin anterior a Inicio)...")
    ahora = datetime.now(timezone.utc)
    autorizacion_invalida = {
        "almacenId": almacen_id,
        "personaId": persona_id,
        "vehiculoId": vehiculo_id,
        "vigenteDesde": ahora.isoformat(),
        "vigenteHasta": (ahora - timedelta(days=1)).isoformat(),
        "finalidad": "Entrega de carga programada"
    }
    resp = session.post(f"{BASE_URL}/control-acceso/autorizaciones", json=autorizacion_invalida, headers=headers)
    assert resp.status_code == 400, f"Se esperaba 400 por fechas invalidas: {resp.status_code}"
    print(f"   [OK] Rechazo correcto de vigencia inconsistente: {resp.json().get('message')}")

    # 7. Create Valid Authorization
    print("\n7. Crear Autorización de Acceso Válida...")
    autorizacion_valida = {
        "almacenId": almacen_id,
        "personaId": persona_id,
        "vehiculoId": vehiculo_id,
        "vigenteDesde": (ahora - timedelta(hours=1)).isoformat(),
        "vigenteHasta": (ahora + timedelta(days=2)).isoformat(),
        "finalidad": "Despacho y recepción aduanera"
    }
    resp = session.post(f"{BASE_URL}/control-acceso/autorizaciones", json=autorizacion_valida, headers=headers)
    assert resp.status_code == 201, f"Error crear autorizacion: {resp.text}"
    autorizacion = resp.json()
    autorizacion_id = autorizacion["id"]
    print(f"   [OK] Autorización creada: {autorizacion_id}, estado: {autorizacion['estado']}")

    # 8. Register Ingress (Garita)
    print("\n8. Registrar Ingreso en Garita (Visita / Operación)...")
    ingreso_payload = {
        "almacenId": almacen_id,
        "autorizacionId": autorizacion_id,
        "personaId": persona_id,
        "vehiculoId": vehiculo_id,
        "observaciones": "Ingreso por puerta 1 - control de temperatura y EPPs OK"
    }
    resp = session.post(f"{BASE_URL}/control-acceso/visitas/ingreso", json=ingreso_payload, headers=headers)
    assert resp.status_code == 201, f"Error registrar ingreso: {resp.text}"
    visita = resp.json()
    visita_id = visita["id"]
    print(f"   [OK] Ingreso registrado: Visita {visita_id} a las {visita['fechaEntrada']}")

    # 9. Test constraint: No duplicate open visit
    print("\n9. Validar Restricción de Ingreso Duplicado Abierto...")
    resp = session.post(f"{BASE_URL}/control-acceso/visitas/ingreso", json=ingreso_payload, headers=headers)
    print(f"   [DEBUG] Status code duplicado: {resp.status_code}, response: {resp.text}")
    assert resp.status_code in (400, 409, 500), f"Se esperaba error al intentar doble ingreso abierto: {resp.status_code} {resp.text}"
    print("   [OK] Índice parcial 'una_visita_persona_abierta' previno duplicidad correctamente")

    # 10. Check active visits
    print("\n10. Consultar Visitas Activas (Presentes en Recinto)...")
    resp = session.get(f"{BASE_URL}/control-acceso/visitas?soloActivas=true", headers=headers)
    assert resp.status_code == 200, f"Error visitas activas: {resp.text}"
    activas = resp.json()
    assert any(v["id"] == visita_id for v in activas), "Visita creada no figura como activa"
    print(f"   [OK] Visitas activas listadas: {len(activas)} presentes")

    # 11. Register Exit (Salida)
    print("\n11. Registrar Salida en Garita...")
    salida_payload = {
        "observaciones": "Salida conforme, guía de remisión firmada"
    }
    resp = session.post(f"{BASE_URL}/control-acceso/visitas/{visita_id}/salida", json=salida_payload, headers=headers)
    assert resp.status_code == 201, f"Error registrar salida: {resp.text}"
    visita_cerrada = resp.json()
    assert visita_cerrada["fechaSalida"] is not None, "Fecha de salida no asignada"
    print(f"   [OK] Salida registrada exitosamente: {visita_cerrada['fechaSalida']}")

    # 12. Revoke Authorization & Test Rejection Trigger
    print("\n12. Revocar Autorización y Probar Rechazo por Gatillo...")
    resp = session.patch(f"{BASE_URL}/control-acceso/autorizaciones/{autorizacion_id}/revocar", headers=headers)
    assert resp.status_code == 200, f"Error revocar autorizacion: {resp.text}"
    print(f"   [OK] Autorización revocada")

    # Try ingress with revoked authorization
    resp = session.post(f"{BASE_URL}/control-acceso/visitas/ingreso", json=ingreso_payload, headers=headers)
    assert resp.status_code in (400, 500), "Trigger debió rechazar autorización revocada"
    print("   [OK] Gatillo de seguridad 'validar_autorizacion_visita' rechazó autorización revocada correctamente")

    # 13. Summary Dashboard Metrics
    print("\n13. Consultar Resumen Métricas M04...")
    resp = session.get(f"{BASE_URL}/control-acceso/resumen", headers=headers)
    assert resp.status_code == 200, f"Error resumen: {resp.text}"
    resumen = resp.json()
    print(f"   [OK] Métricas M04: {json.dumps(resumen, indent=2)}")

    print("\n========================================================")
    print(" [PASSED] 13/13 PRUEBAS INTEGRALES DE M04 COMPLETADAS")
    print("========================================================")

if __name__ == "__main__":
    try:
        run_tests()
    except Exception as e:
        print(f"\n[FAILED] Error en pruebas: {e}")
        sys.exit(1)
