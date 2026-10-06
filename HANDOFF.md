# Handoff / Punto de Reanudación de Desarrollo

**Última actualización:** 6 de octubre de 2026  
**Rama activa:** `feature/lay01-fundacion-shell` -> Transición a `feature/lay02-06-deposito-plano`  
**Hito completado:** Incremento LAY 01 (Infraestructura, Migración 10, Auth/Sesiones Argon2id, API NestJS, Shell Web Next.js 15, Auditoría con Diffs JSONB, Centro de Notificaciones Outbox, Inicio M00-M08).

## 1. Estado Actual de los Componentes
1. **Base de Datos:**
   - Contenedor PostgreSQL 17 activo y saludable en `127.0.0.1:5433` (`gestion-operativa-local-base-datos-1`).
   - 10 migraciones aplicadas y verificadas con `manifiesto.json`.
   - Roles `conexion_autenticacion` y `conexion_operativa` configurados con RLS estricto.
2. **API Backend (`gestion-operativa-api`):**
   - NestJS 10 corriendo en `http://127.0.0.1:4000/api/v1`.
   - Módulos operativos: `AutenticacionModule`, `AuditoriaModule`, `NotificacionesModule`, `AlmacenesModule`, `InicioModule`, `AlmacenamientoModule`.
   - Worker Outbox procesando eventos cada 5 segundos de forma transaccional.
3. **Frontend Web (`gestion-operativa-web`):**
   - Next.js 15 App Router corriendo en `http://localhost:3000`.
   - Autenticación real con Argon2id, selector de temas, sidebar interactiva, drawer de notificaciones con conteo de no leídas, visor de auditoría con diffs y exportación CSV.
4. **Credenciales Reales de Administrador:**
   - Correo: `administrador@losandes.pe`
   - Contraseña: `ClaveSegura2026!AdminReal`
   - Organización: `Los Andes de América S.A.C.` (RUC: `20601234567`)

## 2. Próximo Incremento a Implementar: LAY 02–06 (M03 Depósito: Editor de Plano y Modelado Espacial)
- **Rama git:** `feature/lay02-06-deposito-plano`
- **Alcance funcional:**
  1. CRUD de versiones de plano (`operacion.versiones_planos`), control de estado borrador/publicado/archivado y control de concurrencia optimista (`version_fila`).
  2. Modelado y jerarquía espacial: Niveles de edificio (`operacion.niveles_edificio`), Zonas de almacenamiento (`operacion.zonas`), Estanterías / Racks (`operacion.estanterias`), Ubicaciones / Posiciones (`operacion.ubicaciones`), Elementos de plano (`operacion.elementos_planos`).
  3. Editor gráfico bidimensional (Canvas / SVG interactivo) con visualización de cotas (X, Y, Z, ancho, largo, alto), orientación (rotación), tipos de zona (recepción, despacho, cuarentena, almacenamiento general), niveles de rack y nomenclatura de coordenadas.
  4. Validación geométrica y espacial en backend (evitar superposiciones inválidas, validar límites perimetrales del almacén, verificar regla de estanterías dentro de zonas).
  5. Flujo de publicación de plano: validación estricta antes de publicar (no permitir publicar planos con inconsistencias o elementos huérfanos). Una vez publicado, las geometrías quedan congeladas/protegidas contra mutación según reglas del dominio.
