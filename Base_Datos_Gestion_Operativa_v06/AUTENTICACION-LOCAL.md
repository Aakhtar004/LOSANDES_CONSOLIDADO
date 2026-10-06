# Contrato de autenticación local

Especificación a implementar en NestJS. El paquete entrega el esquema y el alta inicial, no un servidor HTTP terminado.

## Secuencia obligatoria

1. POST `/api/v1/autenticacion/iniciar-sesion`: DTO `{correo: string, contrasena: string}`. Normalizar únicamente el correo; no recortar, convertir ni truncar la contraseña. Límite de longitud y tamaño de petición. No guardar ni registrar la contraseña recibida.
2. Limitar intentos por IP y cuenta antes de calcular hashes; umbrales configurados en servidor. Mensaje genérico para usuario inexistente, desactivado, contraseña incorrecta o bloqueo. Evitar diferencias obvias de tiempo (verificación de hash de descarte generado al arrancar, nunca cuenta ficticia).
3. Conexión privada de autenticación: transacción y `SET LOCAL ROLE ejecucion_autenticacion`. Consulta parametrizada por correo a `seguridad.usuarios` y `seguridad.credenciales_locales`; comprobar estado y bloqueo. Hash Argon2id verificado con biblioteca mantenida en la API, no comparar contraseñas en SQL. Cambios del contador bajo bloqueo de fila; no perder intentos concurrentes. Renovar parámetros del hash cuando corresponda.
4. Verificar membresía y roles mediante un caso de uso autorizado. El usuario de aplicación es un UUID propio, no un usuario PostgreSQL. El rol de autenticación no concede permisos de negocio ni administración de membresías.
5. Generar token opaco de al menos 32 bytes criptográficamente aleatorios. Guardar solo SHA-256 del token en `seguridad.sesiones_usuarios`. Duración absoluta e inactividad configuradas; devolver el token una sola vez al cliente adecuado. No devolver hash_contrasena ni hash_token. No requiere JWT ni proveedor externo en esta fase.
6. Web: cookie de sesión HttpOnly, SameSite=Lax, Path=/ y sin Domain. Secure en HTTPS; solo el perfil de desarrollo limitado a localhost puede desactivarlo para HTTP. Mutaciones protegidas con verificación de Origin y token CSRF. Preferir proxy de desarrollo `/api` para mismo origen; no CORS con comodín y credenciales. Móvil: token en almacén seguro del dispositivo, cabecera Authorization; nunca AsyncStorage para secretos.
7. Cada petición: resumir token, localizar sesión, comprobar caducidad absoluta, inactividad, revocación y usuario activo; actualizar actividad. Resolver organización permitida. En una conexión de negocio separada: BEGIN → SET LOCAL ROLE ejecucion_operativa → set_config local operacion.usuario_id/organizacion_id/solicitud_id → consulta parametrizada → COMMIT/ROLLBACK. El cliente no fija el usuario efectivo.
8. POST `/api/v1/autenticacion/cerrar-sesion`: revocar la sesión y borrar cookie. GET `/api/v1/autenticacion/sesion`: devolver únicamente perfil permitido y vigencia. POST `/api/v1/autenticacion/cambiar-contrasena`: reautenticar con contraseña actual, hash nuevo, revocar todas las sesiones en una transacción; nuevo inicio de sesión. Recuperación inicial por operador autorizado, sin enlaces ni correos simulados y sin contraseña por defecto.

`RepositorioUsuarios`, `VerificadorContrasenas`, `GestorSesiones` y `AlmacenamientoDocumentos` son contratos del dominio/aplicación. Implementaciones iniciales: PostgreSQL, Argon2id, sesiones persistidas y disco privado. Futuras implementaciones externas no deben cambiar UUID de negocio.

## Límites y permisos

Dos conexiones de servidor separadas: `conexion_autenticacion` puede asumir solo `ejecucion_autenticacion`; `conexion_operativa`, solo `ejecucion_operativa`. El componente de autenticación es una frontera de confianza: puede leer hashes y gestionar sesiones de todas las cuentas para comprobar accesos; nunca se expone al navegador. No usar esas conexiones en herramientas públicas, consultas arbitrarias, exportaciones o resolvers genéricos.

Alta de usuarios, cambios de permisos y recuperación administrativa requieren casos de uso acotados; las conexiones anteriores no permiten crear usuarios ni asignar roles. El script de alta inicial es de operador y se usa una sola vez. Toda acción administrativa se audita sin copiar secretos. No habilitar autorregistro ni cuenta predeterminada.

MFA móvil y firma biométrica siguen siendo requisito de M02. Su implementación local se realiza en ese incremento con biblioteca mantenida, desafío consumible y gestión segura del segundo factor; si no está disponible, no habilitar la marcación biométrica. El login local inicial no equivale a MFA. No guardar semillas MFA sin cifrado ni inventar un factor exitoso.

## Evolución a Google y Supabase

Después de estabilizar los módulos locales: preparar ambiente separado, revisar versión de Supabase, migrar datos y archivos con respaldo/verificación y agregar adaptadores. Vincular identidad externa a `seguridad.usuarios.id` mediante `seguridad.identidades_externas` usando proveedor, emisor y sujeto verificados. Nunca vincular automáticamente por coincidencia de correo. Exigir reautenticación local y externa o un procedimiento administrativo comprobado.

No renombrar `seguridad.usuarios` como `auth.users`, ni cambiar las claves foráneas de negocio al UUID del proveedor. No copiar contraseñas ni asumir que un hash local es importable. Planificar transición de sesiones, revocación y recuperación antes de desactivar el acceso local. El destino posterior continúa siendo VPS; el despliegue remoto no bloquea la primera implementación.

Fuentes: https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html y https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html (criterios de autenticación y sesión; revisar al implementar).
