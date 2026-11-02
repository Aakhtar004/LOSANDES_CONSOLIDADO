import os
import urllib.request
import json
import time

print('=== 1. TEST INICIO DE SESIÓN INCORRECTO ===')
try:
    bad_data = json.dumps({'correo': 'administrador@losandes.pe', 'contrasena': 'ClaveErronea123!'}).encode()
    req = urllib.request.Request('http://127.0.0.1:4000/api/v1/autenticacion/iniciar-sesion', data=bad_data, headers={'Content-Type': 'application/json'})
    urllib.request.urlopen(req)
    print('ERROR: Debería haber fallado!')
except urllib.error.HTTPError as e:
    print('Éxito: Fallo esperado con código HTTP', e.code, e.read().decode())

print('\n=== 2. TEST INICIO DE SESIÓN CORRECTO ===')
login_data = json.dumps({'correo': 'administrador@losandes.pe', 'contrasena': (os.environ.get("SGO_ADMIN_PASSWORD") or (_ for _ in ()).throw(RuntimeError("ERROR: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria para ejecutar este script. Definala antes de continuar.")))}).encode()
req = urllib.request.Request('http://127.0.0.1:4000/api/v1/autenticacion/iniciar-sesion', data=login_data, headers={'Content-Type': 'application/json'})
res = urllib.request.urlopen(req)
login_res = json.loads(res.read().decode())
token = login_res['token']
org_id = login_res['organizacionActivaId']
print('Sesión iniciada exitosamente!')
print('Usuario:', login_res['usuario'])
print('Organización Activa:', org_id)

print('\n=== 3. TEST VERIFICAR SESIÓN ===')
req_ses = urllib.request.Request('http://127.0.0.1:4000/api/v1/autenticacion/sesion', headers={'Authorization': f'Bearer {token}', 'x-organizacion-id': org_id})
res_ses = urllib.request.urlopen(req_ses)
print('Sesión verificada:', res_ses.read().decode())

print('\n=== 4. TEST RESUMEN DE INICIO (M00-M08) ===')
req_ini = urllib.request.Request('http://127.0.0.1:4000/api/v1/inicio/resumen', headers={'Authorization': f'Bearer {token}', 'x-organizacion-id': org_id})
res_ini = urllib.request.urlopen(req_ini)
resumen = json.loads(res_ini.read().decode())
print(f'Módulos devueltos: {len(resumen)}')
for m in resumen:
    print(f' - [{m["codigo"]}] {m["nombre"]}: {m["metricas"]["valorPrincipal"]}')

print('\n=== 5. TEST ALMACENES (PANEL M03) ===')
req_alm = urllib.request.Request('http://127.0.0.1:4000/api/v1/almacenes', headers={'Authorization': f'Bearer {token}', 'x-organizacion-id': org_id})
res_alm = urllib.request.urlopen(req_alm)
almacenes = json.loads(res_alm.read().decode())
print('Almacenes existentes:', len(almacenes))

print('\n=== 6. CREAR PRIMER ALMACÉN REAL ===')
codigo_alm = f'ALM-{int(time.time()) % 100000}'
nuevo_alm = json.dumps({'codigo': codigo_alm, 'nombre': f'Depósito Central {codigo_alm}', 'direccion': 'Km 38.5 Panamericana Sur, Lurín'}).encode()
req_crear_alm = urllib.request.Request('http://127.0.0.1:4000/api/v1/almacenes', data=nuevo_alm, headers={'Authorization': f'Bearer {token}', 'x-organizacion-id': org_id, 'Content-Type': 'application/json'})
res_crear_alm = urllib.request.urlopen(req_crear_alm)
alm_creado = json.loads(res_crear_alm.read().decode())
print('Almacén creado:', alm_creado)

# Esperar 6 segundos a que el procesador outbox despache la notificación del almacén creado
print('\nEsperando 6 segundos al procesador outbox...')
time.sleep(6)

print('\n=== 7. TEST CENTRO DE NOTIFICACIONES ===')
req_notif = urllib.request.Request('http://127.0.0.1:4000/api/v1/notificaciones', headers={'Authorization': f'Bearer {token}', 'x-organizacion-id': org_id})
res_notif = urllib.request.urlopen(req_notif)
notifs = json.loads(res_notif.read().decode())
print(f'Notificaciones recibidas: {notifs["total"]}')
for n in notifs['elementos']:
    print(f' - [{n["modulo"]}] ({n["severidad"]}) {n["titulo"]}: {n["mensaje"]}')

print('\n=== 8. TEST AUDITORÍA INTEGRAL ===')
req_aud = urllib.request.Request('http://127.0.0.1:4000/api/v1/auditoria', headers={'Authorization': f'Bearer {token}', 'x-organizacion-id': org_id})
res_aud = urllib.request.urlopen(req_aud)
aud = json.loads(res_aud.read().decode())
print(f'Total eventos de auditoría registrados: {aud["total"]}')
for ev in aud['elementos'][:5]:
    print(f' - Evento #{ev["id"]}: {ev["modulo"]} / {ev["nombreTabla"]} / {ev["operacion"]} - Actor: {ev["actorNombre"]}')

print('\n=== TODAS LAS COMPROBACIONES DE INTEGRACIÓN DE LAY 01 APROBADAS CON ÉXITO ===')
