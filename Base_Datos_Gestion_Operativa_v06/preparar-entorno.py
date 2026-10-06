"""Prepara solo secretos tecnicos locales; nunca crea usuarios del negocio."""
from pathlib import Path
import secrets,os
raiz=Path(__file__).resolve().parent
carpeta=raiz/'secretos';carpeta.mkdir(mode=0o700,exist_ok=True)
ruta=carpeta/'contrasena-bd.txt'
if ruta.exists():
 print('Se conserva el secreto existente. No se reemplaza la clave de un volumen ya inicializado.')
else:
 descriptor=os.open(ruta,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
 with os.fdopen(descriptor,'w') as archivo:archivo.write(secrets.token_urlsafe(48))
 print('Secreto tecnico creado en secretos/contrasena-bd.txt; no se muestra ni se agrega al repositorio.')
(raiz/'datos/archivos').mkdir(parents=True,exist_ok=True)
