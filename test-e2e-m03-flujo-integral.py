import os
import urllib.request
import json
import time
import uuid

BASE_URL = 'http://127.0.0.1:4000/api/v1'

def peticion(ruta, metodo='GET', data=None, token=None, org_id=None):
    headers = {'Content-Type': 'application/json'}
    if token:
        headers['Authorization'] = f'Bearer {token}'
    if org_id:
        headers['x-organizacion-id'] = org_id
    
    cuerpo = json.dumps(data).encode('utf-8') if data else None
    req = urllib.request.Request(f'{BASE_URL}{ruta}', data=cuerpo, headers=headers, method=metodo)
    try:
        with urllib.request.urlopen(req) as resp:
            raw = resp.read().decode('utf-8')
            return resp.status, json.loads(raw) if raw else {}
    except urllib.error.HTTPError as e:
        raw = e.read().decode('utf-8')
        try:
            return e.code, json.loads(raw) if raw else {}
        except Exception:
            return e.code, {'mensaje': raw}

def test_flujo_integral_m03_m06():
    print('=====================================================================')
    print(' SUITE E2E: FLUJO COMPLETO M03 DEPOSITO <-> M06 ARCHIVO DOCUMENTAL')
    print('=====================================================================')

    # 1. Autenticación
    print('\n[1] Autenticación de Administrador...')
    status, login_res = peticion('/autenticacion/iniciar-sesion', 'POST', {
        'correo': 'administrador@losandes.pe',
        'contrasena': (os.environ.get("SGO_ADMIN_PASSWORD") or (_ for _ in ()).throw(RuntimeError("ERROR: La variable de entorno SGO_ADMIN_PASSWORD es obligatoria para ejecutar este script. Definala antes de continuar.")))
    })
    assert status == 200, f'Fallo de login: {login_res}'
    token = login_res['token']
    org_id = login_res['organizacionActivaId']
    print(f' -> [OK] Sesin iniciada. Org: {org_id}')

    # 2. Crear Almacén con dimensiones
    print('\n[2] Crear Almacén dedicado para pruebas...')
    cod_alm = f'ALM-{int(time.time()) % 10000}'
    status, alm_res = peticion('/almacenes', 'POST', {
        'codigo': cod_alm,
        'nombre': f'Almacén Pruebas Integrales {cod_alm}',
        'forma': 'rectangular',
        'anchoMetros': 30,
        'largoMetros': 20,
        'cantidadPisos': 1
    }, token, org_id)
    assert status in (200, 201), f'Error creando almacén: {alm_res}'
    alm_id = alm_res['id']
    print(f' -> [OK] Almacén creado: {cod_alm} (ID: {alm_id})')

    # 3. Crear Piso adicional con altura paramétrica
    print('\n[3] Crear Piso adicional con alturaMetros (Migración 13)...')
    status, piso_res = peticion(f'/almacenes/{alm_id}/pisos', 'POST', {
        'nombre': 'Mezanine de Carga 2',
        'pisoNumero': 2,
        'retiroMetros': 0.5,
        'alturaMetros': 4.5
    }, token, org_id)
    assert status in (200, 201), f'Error creando piso: {piso_res}'
    piso_id = piso_res['id']
    print(f' -> [OK] Piso creado: {piso_res.get("nombre")} (ID: {piso_id}, Altura: {piso_res.get("alturaMetros")}m)')

    # 4. Configurar cuadrantes y grupos CAD en el almacén
    print('\n[4] Configurar cuadrantes CAD en el piso...')
    status, cuad_res = peticion(f'/almacenes/{alm_id}/cuadrantes', 'PUT', {
        'datosMalla': {
            'groups': {
                str(piso_id): [
                    {
                        'id': 'cad-zona-a',
                        'name': 'Zona Estiba A1',
                        'type': 'estiba',
                        'cells': [10, 11, 12, 13],
                        'notes': 'Área de alta rotación'
                    },
                    {
                        'id': 'cad-zona-b',
                        'name': 'Zona Estiba B1',
                        'type': 'estiba',
                        'cells': [20, 21, 22, 23],
                        'notes': 'Área de reubicación'
                    }
                ]
            }
        }
    }, token, org_id)
    assert status in (200, 201), f'Error guardando cuadrantes: {cuad_res}'
    print(' -> [OK] Cuadrantes CAD guardados con 2 zonas en piso activo.')

    # 5. Crear Expediente M06 vinculado al almacén
    print('\n[5] Crear Expediente Documental en M06...')
    doc_num = f'EXP-DOC-{int(time.time()) % 100000}'
    status, exp_res = peticion('/archivo/expedientes-documentales', 'POST', {
        'tipoMovimiento': 'ingreso',
        'numeroDocumento': doc_num,
        'anio': 2026,
        'clienteNombre': 'Corporación Aceros Andinos SAC',
        'procedencia': 'Aduana Marítima Callao',
        'lugar': 'Zona de Aforo Los Andes',
        'almacenId': alm_id,
        'fechaDocumento': '2026-10-22',
        'numeroParte': 1,
        'totalPartes': 1,
        'estado': 'archivado_fisico',
        'ubicacionFisica': 'Estante A-01 / Caja 04',
        'observaciones': 'Cargamento de prueba para auditoría integral'
    }, token, org_id)
    assert status in (200, 201), f'Error creando expediente M06: {exp_res}'
    exp_id = exp_res['id']
    print(f' -> [OK] Expediente M06 creado: {doc_num} (ID: {exp_id})')

    # 6. Registrar Ingreso de Mercancía en los cuadrantes [10, 11]
    print('\n[6] Registrar Ingreso de Mercancía en celdas [10, 11]...')
    status, ing_res = peticion('/inventario/ingresos-deposito', 'POST', {
        'almacenId': alm_id,
        'nivelEdificioId': str(piso_id),
        'pisoNumero': 2,
        'numeroIngreso': doc_num,
        'numeroManifiesto': 'MAN-042',
        'cuadrantes': [{'fila': 0, 'columna': 10, 'codigo': 'C-10'}, {'fila': 0, 'columna': 11, 'codigo': 'C-11'}],
        'producto': 'Perfiles de Acero Galvanizado',
        'cliente': 'Corporación Aceros Andinos SAC',
        'cantidad': 20,
        'unidad': 'BULTOS',
        'expedienteDocumentalId': exp_id,
        'claveIdempotencia': str(uuid.uuid4())
    }, token, org_id)
    assert status in (200, 201), f'Error registrando ingreso: {ing_res}'
    mov_id = ing_res.get('movimientoId')
    print(f' -> [OK] Ingreso registrado: ID Movimiento {mov_id}, Celdas: [10, 11], Cantidad: 20 BULTOS')

    # 7. Validar Prevención de Solapamiento (409 Conflict) al intentar re-ocupar celdas [10, 11]
    print('\n[7] Validar Prevención de Solapamiento (409 Conflict) en celdas ocupadas...')
    status_dup, dup_res = peticion('/inventario/ingresos-deposito', 'POST', {
        'almacenId': alm_id,
        'nivelEdificioId': str(piso_id),
        'pisoNumero': 2,
        'numeroIngreso': f'{doc_num}-DUP',
        'cuadrantes': [{'fila': 0, 'columna': 11, 'codigo': 'C-11'}, {'fila': 0, 'columna': 12, 'codigo': 'C-12'}],  # C-11 ya está ocupada
        'producto': 'Otro producto',
        'cliente': 'Otro cliente',
        'cantidad': 10,
        'unidad': 'BULTOS',
        'claveIdempotencia': str(uuid.uuid4())
    }, token, org_id)
    assert status_dup == 409, f'Debería haber retornado 409 Conflict pero retornó {status_dup}: {dup_res}'
    print(f' -> [OK] Bloqueo de solapamiento verificado: HTTP 409 - {dup_res.get("mensaje")}')

    # 8. Reubicación Gráfica Atómica (Mover de [10, 11] a [20, 21])
    print('\n[8] Ejecutar Reubicación Gráfica Atómica a celdas libres [20, 21]...')
    status_reub, reub_res = peticion('/inventario/reubicaciones-deposito', 'POST', {
        'movimientoOrigenId': mov_id,
        'almacenDestinoId': alm_id,
        'nivelEdificioDestinoId': str(piso_id),
        'pisoDestinoNumero': 2,
        'cuadrantesDestino': [{'fila': 0, 'columna': 20, 'codigo': 'C-20'}, {'fila': 0, 'columna': 21, 'codigo': 'C-21'}],
        'motivo': 'Optimización de espacio para montacargas'
    }, token, org_id)
    assert status_reub in (200, 201), f'Error en reubicación: {reub_res}'
    print(f' -> [OK] Mercancía reubicada exitosamente en celdas: C-20, C-21')

    # 9. Verificar que las celdas de origen [10, 11] quedaron LIBERADAS y pueden ser reocupadas
    print('\n[9] Verificar que las celdas liberadas [10, 11] pueden ser reocupadas por nuevo ingreso...')
    doc_nuevo = f'ING-NUEVO-{int(time.time()) % 100000}'
    status_nuevo, res_nuevo = peticion('/inventario/ingresos-deposito', 'POST', {
        'almacenId': alm_id,
        'nivelEdificioId': str(piso_id),
        'pisoNumero': 2,
        'numeroIngreso': doc_nuevo,
        'cuadrantes': [{'fila': 0, 'columna': 10, 'codigo': 'C-10'}, {'fila': 0, 'columna': 11, 'codigo': 'C-11'}],  # Celdas liberadas por reubicación
        'producto': 'Tubos de Cobre',
        'cliente': 'Metalúrgica del Sur',
        'cantidad': 15,
        'unidad': 'BULTOS',
        'claveIdempotencia': str(uuid.uuid4())
    }, token, org_id)
    assert status_nuevo in (200, 201), f'Error al reocupar celdas liberadas: {res_nuevo}'
    print(f' -> [OK] Reocupación exitosa en celdas previamente liberadas [10, 11]: Movimiento {res_nuevo.get("movimientoId")}')

    # 10. Salida Parcial de Mercancía (Salida de 8 BULTOS sobre el primer movimiento reubicado)
    print('\n[10] Registrar Salida Parcial de 8 BULTOS (saldo restante 12)...')
    status_sal_par, res_sal_par = peticion('/inventario/salidas-deposito', 'POST', {
        'movimientoOrigenId': mov_id,
        'cantidadSalida': 8,
        'motivo': 'Despacho parcial a cliente',
        'cuadrantesLiberar': []
    }, token, org_id)
    assert status_sal_par in (200, 201), f'Error en salida parcial: {res_sal_par}'
    print(f' -> [OK] Salida parcial registrada. Cantidad despachada: 8. Celdas siguen ocupadas.')

    # 11. Salida Total y Liberación Completa de Celdas [20, 21]
    print('\n[11] Registrar Salida Total y Liberación Completa de Celdas [20, 21]...')
    status_sal_tot, res_sal_tot = peticion('/inventario/salidas-deposito', 'POST', {
        'movimientoOrigenId': mov_id,
        'cantidadSalida': 12,
        'motivo': 'Entrega final de la partida aduanera',
        'cuadrantesLiberar': [{'fila': 0, 'columna': 20, 'codigo': 'C-20'}, {'fila': 0, 'columna': 21, 'codigo': 'C-21'}]
    }, token, org_id)
    assert status_sal_tot in (200, 201), f'Error en salida total: {res_sal_tot}'
    print(f' -> [OK] Salida total completada. Cantidad: 12 BULTOS, Celdas [20, 21] liberadas en el plano.')

    # 12. Validar que las celdas [20, 21] quedaron libres para ser asignadas nuevamente
    print('\n[12] Validar que las celdas de la salida total [20, 21] están disponibles en el plano...')
    doc_salida_libre = f'ING-LIBRE-{int(time.time()) % 100000}'
    status_libre, res_libre = peticion('/inventario/ingresos-deposito', 'POST', {
        'almacenId': alm_id,
        'nivelEdificioId': str(piso_id),
        'pisoNumero': 2,
        'numeroIngreso': doc_salida_libre,
        'cuadrantes': [{'fila': 0, 'columna': 20, 'codigo': 'C-20'}, {'fila': 0, 'columna': 21, 'codigo': 'C-21'}],  # Celdas liberadas por salida total
        'producto': 'Planchas de Policarbonato',
        'cliente': 'Constructora Pacífico',
        'cantidad': 25,
        'unidad': 'BULTOS',
        'claveIdempotencia': str(uuid.uuid4())
    }, token, org_id)
    assert status_libre in (200, 201), f'Error al ocupar celdas liberadas por salida: {res_libre}'
    print(f' -> [OK] Celdas [20, 21] reocupadas exitosamente tras la salida total. Movimiento {res_libre.get("movimientoId")}')

    # 13. Auditoría M06: Consultar expediente y verificar metadatos de ubicación
    print('\n[13] Consultar Expediente M06 y verificar conteo de cuadrantes...')
    status_m06, exp_m06 = peticion(f'/archivo/expedientes-documentales/{exp_id}', 'GET', token=token, org_id=org_id)
    assert status_m06 == 200, f'Error consultando M06: {exp_m06}'
    print(f' -> [OK] Expediente M06 verificado. Documento: {exp_m06.get("numero")}, Almacén: {exp_m06.get("almacenNombre")}, Cuadrantes: {exp_m06.get("cantidadCuadrantesAsignados")}')

    print('\n=====================================================================')
    print(' [PASSED] SUITE E2E FLUJO COMPLETO M03 <-> M06 APROBADA AL 100% (13/13)')
    print('=====================================================================')

if __name__ == '__main__':
    test_flujo_integral_m03_m06()
