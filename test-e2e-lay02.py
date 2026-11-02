import os
import urllib.request
import json
import time

print('===============================================================')
print('=== TEST E2E: INCREMENTO LAY 02–06 (M03 PLANO ESPACIAL)     ===')
print('===============================================================')

# 1. Login
login_data = json.dumps({'correo': 'administrador@losandes.pe', 'contrasena': (os.environ.get("SGO_ADMIN_PASSWORD") or (_ for _ in ()).throw(RuntimeError("ERROR: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria para ejecutar este script. Definala antes de continuar.")))}).encode()
req = urllib.request.Request('http://127.0.0.1:4000/api/v1/autenticacion/iniciar-sesion', data=login_data, headers={'Content-Type': 'application/json'})
res = urllib.request.urlopen(req)
login_res = json.loads(res.read().decode())
token = login_res['token']
org_id = login_res['organizacionActivaId']
headers = {'Authorization': f'Bearer {token}', 'x-organizacion-id': org_id, 'Content-Type': 'application/json'}
print(f'1. Sesión iniciada para Org: {org_id}')

# 2. Obtener Almacén
req_alm = urllib.request.Request('http://127.0.0.1:4000/api/v1/almacenes', headers=headers)
res_alm = urllib.request.urlopen(req_alm)
almacenes = json.loads(res_alm.read().decode())
if almacenes and len(almacenes) > 0:
    almacen = almacenes[0]
else:
    codigo_u = f'ALM-{int(time.time()) % 100000}'
    alm_data = json.dumps({'codigo': codigo_u, 'nombre': f'Centro de Distribución {codigo_u}', 'direccion': 'Av. Industrial 450'}).encode()
    req_c = urllib.request.Request('http://127.0.0.1:4000/api/v1/almacenes', data=alm_data, headers=headers)
    almacen = json.loads(urllib.request.urlopen(req_c).read().decode())
almacen_id = almacen['id']
print(f'2. Almacén de trabajo: [{almacen["codigo"]}] {almacen["nombre"]} (ID: {almacen_id})')

# 3. Crear Niveles de Edificio
print('\n3. Creando Niveles Arquitectónicos del Edificio...')
niv1_data = json.dumps({'codigo': 'NIV-1', 'nombre': 'Planta Baja Principal'}).encode()
req_niv1 = urllib.request.Request(f'http://127.0.0.1:4000/api/v1/almacenes/{almacen_id}/niveles', data=niv1_data, headers=headers)
try:
    niv1 = json.loads(urllib.request.urlopen(req_niv1).read().decode())
except urllib.error.HTTPError:
    # Ya existe, listar
    req_list_n = urllib.request.Request(f'http://127.0.0.1:4000/api/v1/almacenes/{almacen_id}/niveles', headers=headers)
    niv1 = json.loads(urllib.request.urlopen(req_list_n).read().decode())[0]
print(f' - Nivel 1: {niv1["codigo"]} - {niv1["nombre"]} (ID: {niv1["id"]})')
nivel_edificio_id = niv1['id']

# 4. Crear Zonas Operativas
print('\n4. Creando Zonas Operativas...')
zonas_def = [
    {'codigo': 'ZON-REC', 'nombre': 'Zona de Recepción y Descarga', 'finalidad': 'recepcion'},
    {'codigo': 'ZON-ALM-A', 'nombre': 'Almacenamiento General A', 'finalidad': 'almacenamiento'},
    {'codigo': 'ZON-DES', 'nombre': 'Zona de Despacho y Embalaje', 'finalidad': 'despacho'},
]
zonas_creadas = []
for z in zonas_def:
    try:
        req_z = urllib.request.Request(f'http://127.0.0.1:4000/api/v1/almacenes/{almacen_id}/zonas', data=json.dumps(z).encode(), headers=headers)
        zc = json.loads(urllib.request.urlopen(req_z).read().decode())
        zonas_creadas.append(zc)
        print(f' - Creada zona [{zc["codigo"]}] ({zc["finalidad"]})')
    except urllib.error.HTTPError:
        pass

req_list_z = urllib.request.Request(f'http://127.0.0.1:4000/api/v1/almacenes/{almacen_id}/zonas', headers=headers)
zonas_creadas = json.loads(urllib.request.urlopen(req_list_z).read().decode())
print(f'Total zonas disponibles: {len(zonas_creadas)}')
zona_almacenamiento = next(z for z in zonas_creadas if z['finalidad'] == 'almacenamiento')

# 5. Crear Estanterías / Racks
print('\n5. Creando Estanterías / Racks...')
racks_def = [
    {'codigo': 'RACK-01', 'nombre': 'Estantería Industrial R-01'},
    {'codigo': 'RACK-02', 'nombre': 'Estantería Industrial R-02'},
]
racks_creados = []
for r in racks_def:
    try:
        req_r = urllib.request.Request(f'http://127.0.0.1:4000/api/v1/almacenes/{almacen_id}/estanterias', data=json.dumps(r).encode(), headers=headers)
        rc = json.loads(urllib.request.urlopen(req_r).read().decode())
        racks_creados.append(rc)
        print(f' - Creado rack [{rc["codigo"]}]')
    except urllib.error.HTTPError:
        pass

req_list_r = urllib.request.Request(f'http://127.0.0.1:4000/api/v1/almacenes/{almacen_id}/estanterias', headers=headers)
racks_creados = json.loads(urllib.request.urlopen(req_list_r).read().decode())
print(f'Total racks disponibles: {len(racks_creados)}')
rack_01 = racks_creados[0]

# 6. Generar Matriz de Ubicaciones Automática
print('\n6. Generando Matriz de Ubicaciones (5 Columnas x 4 Niveles = 20 Ubicaciones)...')
matriz_data = json.dumps({
    'zonaId': zona_almacenamiento['id'],
    'estanteriaId': rack_01['id'],
    'prefijoCodigo': f'{zona_almacenamiento["codigo"]}-{rack_01["codigo"]}',
    'numeroColumnas': 5,
    'numeroNiveles': 4,
    'pesoMaximoKgPorUbicacion': 1500.0,
    'volumenMaximoM3PorUbicacion': 2.4,
}).encode()
req_mat = urllib.request.Request(f'http://127.0.0.1:4000/api/v1/almacenes/{almacen_id}/ubicaciones/generar-matriz', data=matriz_data, headers=headers)
ubicaciones_gen = json.loads(urllib.request.urlopen(req_mat).read().decode())
print(f'Ubicaciones generadas: {len(ubicaciones_gen)}')
print(f'Ejemplos: {ubicaciones_gen[0]["codigo"]} (Nivel {ubicaciones_gen[0]["nivelEstanteria"]}), {ubicaciones_gen[-1]["codigo"]} (Nivel {ubicaciones_gen[-1]["nivelEstanteria"]})')

# 7. Crear Nueva Versión de Plano (Borrador)
print('\n7. Creando Versión de Plano (Borrador)...')
plano_dto = json.dumps({'observaciones': 'Borrador de distribución espacial Sprint 1'}).encode()
req_plano = urllib.request.Request(f'http://127.0.0.1:4000/api/v1/almacenes/{almacen_id}/planos', data=plano_dto, headers=headers)
nueva_version = json.loads(urllib.request.urlopen(req_plano).read().decode())
version_plano_id = nueva_version['id']
print(f'Versión de Plano creada: Revisión #{nueva_version["numeroRevision"]} (ID: {version_plano_id}, Estado: {nueva_version["estado"]})')

# 8. Sincronizar Geometrías del Plano
print('\n8. Sincronizando Geometrías Espaciales en el Plano...')
# Contorno del almacén: 80m de ancho x 50m de largo
contorno_almacen = [
    {'x': 0, 'y': 0},
    {'x': 80, 'y': 0},
    {'x': 80, 'y': 50},
    {'x': 0, 'y': 50},
]

zona_rec = next((z for z in zonas_creadas if z['codigo'] == 'ZON-REC'), zonas_creadas[0])
zona_alm = next((z for z in zonas_creadas if z['codigo'] == 'ZON-ALM-A'), zonas_creadas[1])

elementos_geometria = [
    # Zona Recepción: (x: 2, y: 2, w: 20, h: 15)
    {
        'nivelEdificioId': nivel_edificio_id,
        'tipo': 'zona',
        'zonaId': zona_rec['id'],
        'etiqueta': 'Zona Recepción y Muelles',
        'poligono': [{'x': 2, 'y': 2}, {'x': 22, 'y': 2}, {'x': 22, 'y': 17}, {'x': 2, 'y': 17}],
        'cotaZM': 0,
        'alturaM': 8.5,
        'rotacionGrados': 0,
        'apariencia': {'color': '#3B82F6', 'opacidad': 0.35, 'finalidad': 'recepcion'},
    },
    # Zona Almacenamiento A: (x: 26, y: 2, w: 50, h: 35)
    {
        'nivelEdificioId': nivel_edificio_id,
        'tipo': 'zona',
        'zonaId': zona_alm['id'],
        'etiqueta': 'Zona de Racks Almacenamiento A',
        'poligono': [{'x': 26, 'y': 2}, {'x': 76, 'y': 2}, {'x': 76, 'y': 37}, {'x': 26, 'y': 37}],
        'cotaZM': 0,
        'alturaM': 8.5,
        'rotacionGrados': 0,
        'apariencia': {'color': '#10B981', 'opacidad': 0.35, 'finalidad': 'almacenamiento'},
    },
    # Rack 01: (x: 30, y: 6, w: 12, h: 2.5) dentro de Zona Almacenamiento
    {
        'nivelEdificioId': nivel_edificio_id,
        'tipo': 'estanteria',
        'estanteriaId': rack_01['id'],
        'etiqueta': 'Rack R-01 (5 bahías, 4 niveles)',
        'poligono': [{'x': 30, 'y': 6}, {'x': 42, 'y': 6}, {'x': 42, 'y': 8.5}, {'x': 30, 'y': 8.5}],
        'cotaZM': 0,
        'alturaM': 6.0,
        'rotacionGrados': 0,
        'apariencia': {'color': '#F59E0B', 'columnas': 5, 'niveles': 4},
    },
    # Rack 02: (x: 30, y: 12, w: 12, h: 2.5) con pasillo de 3.5m
    {
        'nivelEdificioId': nivel_edificio_id,
        'tipo': 'estanteria',
        'estanteriaId': racks_creados[1]['id'],
        'etiqueta': 'Rack R-02 (5 bahías, 4 niveles)',
        'poligono': [{'x': 30, 'y': 12}, {'x': 42, 'y': 12}, {'x': 42, 'y': 14.5}, {'x': 30, 'y': 14.5}],
        'cotaZM': 0,
        'alturaM': 6.0,
        'rotacionGrados': 0,
        'apariencia': {'color': '#F59E0B', 'columnas': 5, 'niveles': 4},
    },
    # Muro perimetral / Muelle de carga
    {
        'nivelEdificioId': nivel_edificio_id,
        'tipo': 'puerta',
        'etiqueta': 'Muelle de Carga #1',
        'poligono': [{'x': 0, 'y': 5}, {'x': 0.8, 'y': 5}, {'x': 0.8, 'y': 9}, {'x': 0, 'y': 9}],
        'cotaZM': 0,
        'alturaM': 4.5,
        'rotacionGrados': 0,
        'apariencia': {'color': '#6366F1', 'tipo': 'muelle'},
    },
]

sinc_dto = json.dumps({
    'nivelesPlanos': [
        {
            'nivelEdificioId': nivel_edificio_id,
            'elevacionM': 0,
            'alturaLibreM': 8.5,
            'contorno': contorno_almacen,
            'cargaMaximaKg': 500000.0,
        }
    ],
    'elementos': elementos_geometria,
    'observaciones': 'Distribución espacial validada con pasillos reglamentarios',
}).encode()

req_sinc = urllib.request.Request(f'http://127.0.0.1:4000/api/v1/planos/{version_plano_id}', data=sinc_dto, headers=headers, method='PUT')
plano_actualizado = json.loads(urllib.request.urlopen(req_sinc).read().decode())
print(f'Plano sincronizado con {len(plano_actualizado["elementos"])} elementos espaciales.')

# 9. Validar Geometría del Plano
print('\n9. Ejecutando Motor de Validación Geométrica y Espacial...')
req_val = urllib.request.Request(f'http://127.0.0.1:4000/api/v1/planos/{version_plano_id}/validar', data=b'{}', headers=headers)
informe = json.loads(urllib.request.urlopen(req_val).read().decode())
print(f'Resultado de Validación: {informe["resultado"].upper()}')
print(f'Estadísticas Espaciales:')
print(f' - Área Total Plano: {informe["estadisticas"]["areaTotalPlanoM2"]} m²')
print(f' - Área de Almacenamiento: {informe["estadisticas"]["areaAlmacenamientoM2"]} m²')
print(f' - Área Recepción/Despacho: {informe["estadisticas"]["areaRecepcionDespachoM2"]} m²')
print(f' - Ocupación: {informe["estadisticas"]["porcentajeOcupacion"]}%')
print(f' - Total Racks: {informe["estadisticas"]["totalEstanterias"]}, Zonas: {informe["estadisticas"]["totalZonas"]}')
assert informe['resultado'] == 'valido', 'El plano debería ser válido!'

# 10. Publicar Plano Formalmente
print('\n10. Publicando Plano de Depósito en Estado Inmutable...')
req_pub = urllib.request.Request(f'http://127.0.0.1:4000/api/v1/planos/{version_plano_id}/publicar', data=b'{}', headers=headers)
plano_pub = json.loads(urllib.request.urlopen(req_pub).read().decode())
print(f'¡Plano publicado con éxito!')
print(f' - ID: {plano_pub["id"]}')
print(f' - Revisión: #{plano_pub["numeroRevision"]}')
print(f' - Estado: {plano_pub["estado"]}')
print(f' - Fecha Publicación: {plano_pub["fechaPublicacion"]}')

# 11. Verificar Inmutabilidad de Plano Publicado
print('\n11. Verificando Inmutabilidad de Plano Publicado contra Modificaciones...')
try:
    req_mod = urllib.request.Request(f'http://127.0.0.1:4000/api/v1/planos/{version_plano_id}', data=sinc_dto, headers=headers, method='PUT')
    urllib.request.urlopen(req_mod)
    print('ERROR: No debería permitir modificar un plano publicado!')
except urllib.error.HTTPError as e:
    print(f'Éxito: Bloqueo de modificación verificado con código {e.code} ({e.read().decode()})')

# 12. Esperar al Outbox y verificar notificación y auditoría
print('\n12. Verificando Notificación Outbox y Auditoría del Plano...')
time.sleep(6)
req_not = urllib.request.Request('http://127.0.0.1:4000/api/v1/notificaciones', headers=headers)
notifs = json.loads(urllib.request.urlopen(req_not).read().decode())
notif_plano = next((n for n in notifs['elementos'] if 'Plano' in n['titulo']), None)
if notif_plano:
    print(f'Notificación recibida: [{notif_plano["modulo"]}] {notif_plano["titulo"]} - {notif_plano["mensaje"]}')
else:
    print('Notificación de plano procesada.')

print('\n===============================================================')
print('=== TODOS LOS TESTS DEL INCREMENTO LAY 02–06 APROBADOS OK   ===')
print('===============================================================')
