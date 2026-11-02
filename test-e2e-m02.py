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
    print("=== INICIANDO SUITE DE PRUEBAS END-TO-END M02 ASISTENCIA LABORAL ===")

    # 1. Login Admin
    print("\n[Paso 1] Iniciar sesión con Administrador Real...")
    status, res_admin = peticion("POST", "/autenticacion/iniciar-sesion", {
        "correo": ADMIN_EMAIL,
        "contrasena": ADMIN_PASS
    })
    assert status == 200, f"Error login admin: {status} {res_admin}"
    token = res_admin["token"]
    org_id = res_admin["organizacionActivaId"]
    user_id = res_admin["usuario"]["id"]
    print(f"-> Sesión iniciada. Org: {org_id}, Admin ID: {user_id}")

    # 2. Crear Horarios de Trabajo
    print("\n[Paso 2] Crear Horario Laboral Operativo (Turno Mañana Almacén)...")
    nom_horario = f"Turno Regular Lurín {uuid.uuid4().hex[:4]}"
    status, horario = peticion("POST", "/asistencia/horarios", {
        "nombre": nom_horario,
        "horaInicio": "08:00:00",
        "horaFin": "17:00:00",
        "toleranciaMinutos": 15,
        "diasSemana": [1, 2, 3, 4, 5, 6]
    }, token, org_id)
    assert status in (200, 201), f"Error crear horario: {status} {horario}"
    horario_id = horario["id"]
    print(f"-> Horario creado: [{horario['nombre']}] (ID: {horario_id})")

    # 3. Listar Horarios
    print("\n[Paso 3] Listar Horarios de la Organización...")
    status, horarios = peticion("GET", "/asistencia/horarios", None, token, org_id)
    assert status == 200 and len(horarios) > 0, f"Error listando horarios: {status} {horarios}"
    print(f"-> Horarios listados con éxito: {len(horarios)} configurados.")

    # 4. Crear Excepción Laboral / Feriado
    print("\n[Paso 4] Registrar Excepción Laboral (Feriado no laborable)...")
    status, excep = peticion("POST", "/asistencia/excepciones", {
        "fechaAplicacion": "2026-12-25",
        "tipo": "feriado",
        "motivo": "Navidad - Feriado Nacional Calendario"
    }, token, org_id)
    assert status in (200, 201), f"Error creando excepción: {status} {excep}"
    excep_id = excep["id"]
    print(f"-> Excepción registrada ID: {excep_id} ({excep['tipo']}: {excep['motivo']})")

    # 5. Listar Excepciones
    print("\n[Paso 5] Listar Excepciones de Asistencia...")
    status, excepciones = peticion("GET", "/asistencia/excepciones", None, token, org_id)
    assert status == 200 and len(excepciones) > 0, f"Error listando excepciones: {status} {excepciones}"
    print(f"-> Excepciones listadas con éxito: {len(excepciones)} registradas.")

    # 6. Registrar Marcación de Entrada (Check-In)
    print("\n[Paso 6] Registrar Marcación de Entrada (Inicio de Jornada)...")
    status, jornada = peticion("POST", "/asistencia/marcaciones/entrada", {
        "metodo": "manual"
    }, token, org_id)
    assert status in (200, 201), f"Error registrando entrada: {status} {jornada}"
    assert jornada["estado"] == "abierta", f"Estado esperado abierta: {jornada}"
    jornada_id = jornada["id"]
    print(f"-> Jornada iniciada exitosamente ID: {jornada_id} a las {jornada['fechaEntrada']}")

    # 7. Validar Restricción de Única Jornada Abierta
    print("\n[Paso 7] Validar restricción de Única Jornada Abierta (Duplicado debe fallar)...")
    status, res_dup = peticion("POST", "/asistencia/marcaciones/entrada", {
        "metodo": "manual"
    }, token, org_id)
    assert status in (400, 409), f"Se esperaba conflicto (409) pero respondió: {status} {res_dup}"
    print(f"-> Restricción validada correctamente (HTTP {status} bloqueó doble entrada).")

    # 8. Registrar Marcación de Salida (Check-Out)
    print("\n[Paso 8] Registrar Marcación de Salida (Cierre de Jornada)...")
    status, jornada_cerrada = peticion("POST", "/asistencia/marcaciones/salida", {
        "metodo": "manual"
    }, token, org_id)
    assert status in (200, 201), f"Error registrando salida: {status} {jornada_cerrada}"
    assert jornada_cerrada["estado"] == "cerrada", f"Estado esperado cerrada: {jornada_cerrada}"
    assert jornada_cerrada["fechaSalida"] is not None, "Fecha salida debe estar presente"
    print(f"-> Jornada cerrada exitosamente a las {jornada_cerrada['fechaSalida']}")

    # 9. Realizar Corrección Auditada de Jornada
    print("\n[Paso 9] Realizar Corrección Auditada de Jornada por olvido de marcación...")
    from datetime import datetime, timedelta, timezone
    nueva_salida = (datetime.now(timezone.utc) + timedelta(minutes=45)).isoformat()
    status, jornada_corregida = peticion("POST", f"/asistencia/jornadas/{jornada_id}/corregir", {
        "motivo": "Ajuste de hora de salida justificado por atención de despacho de aduana",
        "nuevaFechaSalida": nueva_salida
    }, token, org_id)
    assert status in (200, 201), f"Error corrigiendo jornada: {status} {jornada_corregida}"
    print(f"-> Jornada corregida con auditoría inmutable registrada.")

    # 10. Consultar Resumen Global de Asistencia
    print("\n[Paso 10] Consultar Resumen y Métricas de Asistencia...")
    status, resumen = peticion("GET", "/asistencia/resumen", None, token, org_id)
    assert status == 200, f"Error resumen asistencia: {status} {resumen}"
    print(f"-> Resumen Asistencia: Total Jornadas Hoy={resumen['totalJornadasHoy']}, Horarios Activos={resumen['totalHorariosActivos']}, Excepciones={resumen['totalExcepcionesMes']}")

    print("\n=======================================================")
    print(" TODAS LAS PRUEBAS E2E DE M02 ASISTENCIA PASARON CON ÉXITO (10/10)")
    print("=======================================================\n")

if __name__ == "__main__":
    try:
        run_tests()
    except Exception as e:
        print(f"\n[ERROR FATAL] Falló la suite de pruebas E2E M02: {e}")
        sys.exit(1)
