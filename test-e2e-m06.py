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
    print("=== TEST E2E M06: ARCHIVO DOCUMENTAL Y CUSTODIA FÍSICA ===")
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

    # 2. Create Physical Locations
    print("\n2. Crear Ubicaciones Físicas de Archivo (Estanterías / Cajas)...")
    ts = int(datetime.now(timezone.utc).timestamp())
    cod_ub1 = f"EST-A{ts % 1000:03d}-N1"
    cod_ub2 = f"EST-B{ts % 1000:03d}-N2"

    resp1 = session.post(f"{BASE_URL}/archivo/ubicaciones", json={
        "codigo": cod_ub1,
        "descripcion": "Estante Principal Aforo - Nivel 1"
    }, headers=headers)
    assert resp1.status_code == 201, f"Error crear ubicacion 1: {resp1.text}"
    ub1 = resp1.json()
    ub1_id = ub1["id"]
    print(f"   [OK] Ubicación 1 creada: {ub1['codigo']} ({ub1_id})")

    resp2 = session.post(f"{BASE_URL}/archivo/ubicaciones", json={
        "codigo": cod_ub2,
        "descripcion": "Estante Secundario Custodia - Nivel 2"
    }, headers=headers)
    assert resp2.status_code == 201, f"Error crear ubicacion 2: {resp2.text}"
    ub2 = resp2.json()
    ub2_id = ub2["id"]
    print(f"   [OK] Ubicación 2 creada: {ub2['codigo']} ({ub2_id})")

    # 3. Create Document Archive Record
    print("\n3. Catalogar Registro de Archivo (Expediente Físico)...")
    cod_reg = f"EXP-FIS-{ts % 100000:05d}"
    reg_payload = {
        "codigo": cod_reg,
        "titulo": f"Carpeta Fiduciaria y Guías de Remisión {ts}",
        "clasificacion": "ADUANAS_CONTABILIDAD",
        "fechaDocumento": datetime.now(timezone.utc).strftime("%Y-%m-%d"),
        "ubicacionFisicaId": ub1_id,
        "conservarHasta": (datetime.now(timezone.utc) + timedelta(days=365*5)).strftime("%Y-%m-%d")
    }
    resp = session.post(f"{BASE_URL}/archivo/registros", json=reg_payload, headers=headers)
    assert resp.status_code == 201, f"Error crear registro archivo: {resp.text}"
    registro = resp.json()
    registro_id = registro["id"]
    print(f"   [OK] Registro de Archivo creado: {registro['codigo']} ({registro_id}), Estado: {registro['estado']}")

    # 4. List & Filter Records
    print("\n4. Listar y Filtrar Registros de Archivo...")
    resp = session.get(f"{BASE_URL}/archivo/registros?busqueda={cod_reg}", headers=headers)
    assert resp.status_code == 200, f"Error listar registros: {resp.text}"
    lista = resp.json()
    assert any(r["id"] == registro_id for r in lista), "Registro no encontrado en búsqueda"
    print(f"   [OK] Registro localizado en búsqueda: {cod_reg}")

    # 5. Register Physical Loan (Salida en Préstamo)
    print("\n5. Registrar Préstamo de Expediente Físico...")
    prestamo_payload = {
        "nombrePrestatario": "Dr. Fernando Morales (Auditoría Externa)",
        "usuarioPrestatarioId": user_id,
        "fechaLimite": (datetime.now(timezone.utc) + timedelta(days=3)).isoformat(),
        "finalidad": "Revisión tributaria de despacho aduanero DAM 2026"
    }
    resp = session.post(f"{BASE_URL}/archivo/registros/{registro_id}/prestamos", json=prestamo_payload, headers=headers)
    assert resp.status_code == 201, f"Error registrar prestamo: {resp.text}"
    prestamo = resp.json()
    prestamo_id = prestamo["id"]
    print(f"   [OK] Préstamo otorgado: {prestamo_id}, Prestatario: {prestamo['nombrePrestatario']}")

    # 6. Validate Conflict: Cannot lend an already borrowed item
    print("\n6. Validar Prevención de Doble Préstamo Activo...")
    resp = session.post(f"{BASE_URL}/archivo/registros/{registro_id}/prestamos", json=prestamo_payload, headers=headers)
    assert resp.status_code in (400, 409), f"Se esperaba 400 o 409 al intentar prestar documento prestado: {resp.status_code}"
    print(f"   [OK] Rechazo correcto de préstamo duplicado: {resp.json().get('mensaje')}")

    # 7. Register Return (Devolución)
    print("\n7. Registrar Devolución Conforme de Expediente...")
    devolucion_payload = {
        "observaciones": "Devolución en perfecto estado con sellos íntegros"
    }
    resp = session.post(f"{BASE_URL}/archivo/prestamos/{prestamo_id}/devolucion", json=devolucion_payload, headers=headers)
    assert resp.status_code == 201, f"Error registrar devolucion: {resp.text}"
    prestamo_devuelto = resp.json()
    assert prestamo_devuelto["estaDevuelto"] is True, "El préstamo no figura como devuelto"
    print(f"   [OK] Devolución procesada exitosamente: {prestamo_devuelto['fechaDevolucion']}")

    # 8. Register Physical Relocation (Traslado de Estante)
    print("\n8. Registrar Traslado Físico de Custodia...")
    traslado_payload = {
        "ubicacionDestinoId": ub2_id,
        "finalidad": "Reubicación por reorganización semestral de archivo pasivo"
    }
    resp = session.post(f"{BASE_URL}/archivo/registros/{registro_id}/traslado", json=traslado_payload, headers=headers)
    assert resp.status_code == 201, f"Error registrar traslado: {resp.text}"
    registro_trasladado = resp.json()
    assert registro_trasladado["ubicacionFisicaId"] == ub2_id, "Ubicación física no se actualizó"
    print(f"   [OK] Expediente reubicado en: {cod_ub2}")

    # 9. Get Complete Detail with Audit Movements History
    print("\n9. Consultar Detalle Completo con Trazabilidad Inmutable...")
    resp = session.get(f"{BASE_URL}/archivo/registros/{registro_id}", headers=headers)
    assert resp.status_code == 200, f"Error detalle archivo: {resp.text}"
    detalle = resp.json()
    # Debería tener 4 movimientos: entrada inicial, salida por préstamo, devolución y traslado
    assert len(detalle["movimientos"]) >= 4, f"Se esperaban al menos 4 movimientos: {len(detalle['movimientos'])}"
    assert len(detalle["prestamos"]) >= 1, "Préstamos no figuran en detalle"
    print(f"   [OK] Detalle consultado con {len(detalle['movimientos'])} movimientos de custodia y {len(detalle['prestamos'])} préstamos")

    # 10. Query Summary Dashboard Metrics
    print("\n10. Consultar Resumen Métricas M06...")
    resp = session.get(f"{BASE_URL}/archivo/resumen", headers=headers)
    assert resp.status_code == 200, f"Error resumen: {resp.text}"
    resumen = resp.json()
    print(f"   [OK] Métricas M06: {json.dumps(resumen, indent=2)}")

    print("\n========================================================")
    print(" [PASSED] 10/10 PRUEBAS INTEGRALES DE M06 COMPLETADAS")
    print("========================================================")

if __name__ == "__main__":
    try:
        run_tests()
    except Exception as e:
        print(f"\n[FAILED] Error en pruebas: {e}")
        sys.exit(1)
