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
    print("=== TEST E2E M05: EXPEDIENTES ADUANEROS SUNAT / DAM ===")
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

    # 2. Create Expediente Aduanero
    print("\n2. Crear Expediente Aduanero Real...")
    ts = int(datetime.now(timezone.utc).timestamp())
    num_exp = f"DAM-118-2026-10-{ts % 10000:04d}"
    expediente_payload = {
        "numeroExpediente": num_exp,
        "autoridad": "SUNAT - Intendencia de Aduana Marítima del Callao",
        "fechaApertura": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "resumen": "Inmovilización preventiva por aforo físico en canal rojo",
        "usuarioResponsableId": user_id
    }
    resp = session.post(f"{BASE_URL}/expedientes", json=expediente_payload, headers=headers)
    assert resp.status_code == 201, f"Error crear expediente: {resp.text}"
    expediente = resp.json()
    expediente_id = expediente["id"]
    print(f"   [OK] Expediente creado: {expediente['numeroExpediente']} ({expediente_id}), Estado: {expediente['estado']}")

    # 3. List & Search Expedientes
    print("\n3. Listar y Buscar Expedientes...")
    resp = session.get(f"{BASE_URL}/expedientes?busqueda={num_exp}", headers=headers)
    assert resp.status_code == 200, f"Error listar: {resp.text}"
    lista = resp.json()
    assert any(e["id"] == expediente_id for e in lista), "Expediente no encontrado en listado"
    print(f"   [OK] Expediente localizado en búsqueda por número: {num_exp}")

    # 4. Create Deadline / Plazo
    print("\n4. Registrar Plazo Legal con Alerta Anticipada...")
    limite = datetime.now(timezone.utc) + timedelta(days=5)
    plazo_payload = {
        "titulo": "Presentación de documentación complementaria y ficha técnica",
        "fechaLimite": limite.isoformat(),
        "anticipacionAlertaMinutos": 1440, # 24 horas
        "usuarioAsignadoId": user_id
    }
    resp = session.post(f"{BASE_URL}/expedientes/{expediente_id}/plazos", json=plazo_payload, headers=headers)
    assert resp.status_code == 201, f"Error crear plazo: {resp.text}"
    plazo = resp.json()
    plazo_id = plazo["id"]
    print(f"   [OK] Plazo creado: {plazo['titulo']} ({plazo_id}), Límite: {plazo['fechaLimite']}")

    # 5. Register Customs Actuation
    print("\n5. Registrar Actuación Aduanera (Notificación Oficial)...")
    actuacion_payload = {
        "tipoActuacion": "NOTIFICACION_SUNAT",
        "descripcion": "Requerimiento de información técnica N° 042-2026-SUNAT/3A1200",
        "fechaOperacion": datetime.now(timezone.utc).isoformat()
    }
    resp = session.post(f"{BASE_URL}/expedientes/{expediente_id}/actuaciones", json=actuacion_payload, headers=headers)
    assert resp.status_code == 201, f"Error crear actuacion: {resp.text}"
    actuacion = resp.json()
    print(f"   [OK] Actuación registrada: [{actuacion['tipoActuacion']}] {actuacion['descripcion']}")

    # 6. Update Expediente State
    print("\n6. Actualizar Estado a 'en_revision' y 'liberado'...")
    resp = session.patch(f"{BASE_URL}/expedientes/{expediente_id}/estado", json={
        "estado": "en_revision",
        "motivoCambio": "Expediente derivado a vista de aduana para evaluación documental"
    }, headers=headers)
    assert resp.status_code == 200, f"Error cambio estado: {resp.text}"
    print(f"   [OK] Estado actualizado a: {resp.json()['estado']}")

    resp = session.patch(f"{BASE_URL}/expedientes/{expediente_id}/estado", json={
        "estado": "liberado",
        "motivoCambio": "Levante de inmovilización autorizado mediante Resolución de Intendencia"
    }, headers=headers)
    assert resp.status_code == 200, f"Error cambio estado: {resp.text}"
    print(f"   [OK] Estado actualizado a: {resp.json()['estado']}")

    # 7. Mark Deadline as Fulfilled
    print("\n7. Marcar Plazo como Cumplido...")
    resp = session.patch(f"{BASE_URL}/expedientes/plazos/{plazo_id}/cumplir", json={}, headers=headers)
    assert resp.status_code == 200, f"Error cumplir plazo: {resp.text}"
    plazo_cumplido = resp.json()
    assert plazo_cumplido["estaCumplido"] is True, "El plazo no figura como cumplido"
    print(f"   [OK] Plazo cumplido exitosamente a las: {plazo_cumplido['fechaCumplimiento']}")

    # 8. Get Complete Expediente Details with All Relations
    print("\n8. Consultar Detalle Completo de Expediente...")
    resp = session.get(f"{BASE_URL}/expedientes/{expediente_id}", headers=headers)
    assert resp.status_code == 200, f"Error detalle: {resp.text}"
    detalle = resp.json()
    assert len(detalle["actuaciones"]) >= 3, f"Se esperaban al menos 3 actuaciones (Apertura + Notificación + 2 Cambios Estado): {len(detalle['actuaciones'])}"
    assert len(detalle["plazos"]) >= 1, "Plazo no figura en detalle"
    print(f"   [OK] Detalle consultado con {len(detalle['actuaciones'])} actuaciones históricas y {len(detalle['plazos'])} plazos")

    # 9. Query Summary Dashboard Metrics
    print("\n9. Consultar Resumen Métricas M05...")
    resp = session.get(f"{BASE_URL}/expedientes/resumen", headers=headers)
    assert resp.status_code == 200, f"Error resumen: {resp.text}"
    resumen = resp.json()
    print(f"   [OK] Métricas M05: {json.dumps(resumen, indent=2)}")

    print("\n========================================================")
    print(" [PASSED] 9/9 PRUEBAS INTEGRALES DE M05 COMPLETADAS")
    print("========================================================")

if __name__ == "__main__":
    try:
        run_tests()
    except Exception as e:
        print(f"\n[FAILED] Error en pruebas: {e}")
        sys.exit(1)
