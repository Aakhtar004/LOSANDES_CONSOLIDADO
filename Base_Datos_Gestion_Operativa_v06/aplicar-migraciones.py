#!/usr/bin/env python3
"""Aplica migraciones versionadas mediante psql y configuracion libpq externa."""
from pathlib import Path
import argparse,hashlib,json,subprocess,tempfile,os
raiz=Path(__file__).resolve().parent
argumentos=argparse.ArgumentParser(description='Aplicar migraciones del sistema')
argumentos.add_argument('--hasta',type=int,default=None)
argumentos.add_argument('--docker',action='store_true',help='Usar psql dentro del servicio Docker base-datos')
opciones=argumentos.parse_args()
manifiesto=json.loads((raiz/'manifiesto.json').read_text())
limite=opciones.hasta if opciones.hasta is not None else len(manifiesto)
if not 1<=limite<=len(manifiesto):raise SystemExit('Etapa de migracion no valida')
sentencias=['\\set ON_ERROR_STOP on','BEGIN;',"SET LOCAL lock_timeout='10s';", "SELECT pg_advisory_xact_lock(hashtextextended('gestion_operativa_migraciones',0));",'CREATE SCHEMA IF NOT EXISTS control_migraciones;', 'REVOKE ALL ON SCHEMA control_migraciones FROM PUBLIC;', 'CREATE TABLE IF NOT EXISTS control_migraciones.aplicadas(nombre text PRIMARY KEY,huella_sha256 text NOT NULL,fecha_aplicacion timestamptz NOT NULL DEFAULT now());']
for entrada in manifiesto[:limite]:
 ruta=raiz/entrada['archivo'];contenido=ruta.read_bytes();huella=hashlib.sha256(contenido).hexdigest();nombre=ruta.name
 if huella!=entrada['huella_sha256']:raise SystemExit('La huella del archivo no coincide: '+nombre)
 sentencias += [f"DO $$ BEGIN IF EXISTS(SELECT 1 FROM control_migraciones.aplicadas WHERE nombre='{nombre}' AND huella_sha256<>'{huella}') THEN RAISE EXCEPTION 'Se modifico una migracion ya aplicada'; END IF; END $$;",f"SELECT EXISTS(SELECT 1 FROM control_migraciones.aplicadas WHERE nombre='{nombre}') AS aplicada \\gset",'\\if :aplicada',f"\\echo Migracion ya aplicada {nombre}",'\\else',contenido.decode(),f"INSERT INTO control_migraciones.aplicadas(nombre,huella_sha256) VALUES('{nombre}','{huella}');",'\\endif']
sentencias+=['COMMIT;']
descriptor,ruta_temporal=tempfile.mkstemp(suffix='.sql')
try:
 with os.fdopen(descriptor,'w') as archivo:archivo.write('\n'.join(sentencias))
 comando=['docker','compose','exec','-T','base-datos','psql','-X','-U','administrador_bd','-d','gestion_operativa'] if opciones.docker else ['psql','-X']
 subprocess.run(comando,input='\n'.join(sentencias),text=True,check=True,cwd=raiz)
finally:os.unlink(ruta_temporal)
