"""Alta unica de administrador real y organizacion; ejecutar tras etapa 01."""
from pathlib import Path
import argparse,getpass,re,subprocess,uuid
from argon2 import PasswordHasher,Type
raiz=Path(__file__).resolve().parent
argumentos=argparse.ArgumentParser()
argumentos.add_argument('--docker',action='store_true')
opciones=argumentos.parse_args()
correo=input('Correo real del administrador: ').strip().lower()
nombre=input('Nombre completo real: ').strip()
razon=input('Razon social real: ').strip()
ruc=input('RUC real: ').strip()
if not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+',correo) or not nombre or not razon or not re.fullmatch(r'\d{11}',ruc):
 raise SystemExit('Datos incompletos o formato no valido.')
contrasena=getpass.getpass('Contrasena personal (15 a 128 caracteres): ')
if not 15<=len(contrasena)<=128 or contrasena!=getpass.getpass('Repita la contrasena: '):
 raise SystemExit('Longitud no valida o contrasenas distintas.')
huella=PasswordHasher(time_cost=3,memory_cost=65536,parallelism=1,type=Type.ID).hash(contrasena)
del contrasena
usuario=str(uuid.uuid4());organizacion=str(uuid.uuid4());rol=str(uuid.uuid4())
def literal(valor):return "'"+valor.replace("'","''")+"'"
sentencia="""BEGIN;
SET LOCAL standard_conforming_strings=on;
SELECT pg_advisory_xact_lock(hashtextextended('alta_inicial_administracion',0));
DO $$ BEGIN IF EXISTS(SELECT 1 FROM seguridad.usuarios) OR EXISTS(SELECT 1 FROM operacion.organizaciones) THEN
 RAISE EXCEPTION 'La administracion inicial ya existe; use el flujo administrativo autorizado'; END IF; END $$;
"""
sentencia+=f"INSERT INTO seguridad.usuarios(id,correo,nombre_completo) VALUES({literal(usuario)},{literal(correo)},{literal(nombre)});\n"
sentencia+=f"INSERT INTO seguridad.credenciales_locales(usuario_id,hash_contrasena) VALUES({literal(usuario)},{literal(huella)});\n"
sentencia+=f"INSERT INTO operacion.organizaciones(id,razon_social,ruc) VALUES({literal(organizacion)},{literal(razon)},{literal(ruc)});\n"
sentencia+=f"INSERT INTO seguridad.membresias(organizacion_id,usuario_id,nombre_visible) VALUES({literal(organizacion)},{literal(usuario)},{literal(nombre)});\n"
sentencia+=f"INSERT INTO seguridad.roles(id,organizacion_id,nombre) VALUES({literal(rol)},{literal(organizacion)},'Administracion');\n"
sentencia+=f"INSERT INTO seguridad.roles_membresias(organizacion_id,usuario_id,rol_id) VALUES({literal(organizacion)},{literal(usuario)},{literal(rol)});\n"
sentencia+=f"INSERT INTO seguridad.permisos_roles(organizacion_id,rol_id,modulo,accion,alcance) SELECT {literal(organizacion)},{literal(rol)},modulo,accion,'todos' FROM unnest(ARRAY['transversal','M00','M01','M02','M03','M04','M05','M06']) modulo CROSS JOIN unnest(ARRAY['consultar','escribir','aprobar','contabilizar','publicar','configurar','exportar']) accion;\nCOMMIT;"
comando=['docker','compose','exec','-T','base-datos','psql','-X','-q','-U','administrador_bd','-d','gestion_operativa'] if opciones.docker else ['psql','-X','-q']
resultado=subprocess.run(comando+['--set','ON_ERROR_STOP=1','--set','VERBOSITY=terse'],input=sentencia,text=True,capture_output=True,cwd=raiz)
if resultado.returncode:raise SystemExit('No se realizo el alta. Revise conexion, esquema aplicado y existencia de administracion. Detalles omitidos para proteger los datos.')
print('Administrador real y organizacion creados. No se agregaron registros de demostracion.')
