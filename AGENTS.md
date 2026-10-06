# Guía para Agentes y Continuidad de Desarrollo

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América  
**Directrices de Desarrollo y Arquitectura para Agentes de IA**

## 1. Reglas Fundamentales de Arquitectura
1. **Monolito Modular con Arquitectura Limpia:**
   - Proyectos en el workspace:
     - `gestion-operativa-api`: NestJS + TypeScript (Dominio, Aplicación, Infraestructura, Presentación).
     - `gestion-operativa-web`: Next.js 15 App Router + React 19 + TypeScript + TailwindCSS / CSS variables.
     - `gestion-operativa-movil`: Expo / React Native (siguiente fase).
     - `Base_Datos_Gestion_Operativa_v06`: Docker Compose, migraciones SQL versionadas y scripts de administración.
2. **Nomenclatura Obligatoria en Español:**
   - Tablas y columnas: `snake_case` (e.g. `movimientos_inventario`, `cantidad_disponible`).
   - Clases e interfaces: `PascalCase` (e.g. `MovimientoInventario`, `RepositorioMovimientosInventario`).
   - Métodos y variables: `camelCase` (e.g. `registrarIngresoMercancia()`, `cantidadDisponible`).
   - Identificadores sin tildes ni ñ. Interfaz y datos en español correcto UTF-8.
3. **Cero Datos Ficticios:**
   - Prohibido sembrar usuarios demo, almacenes falsos o saldos inventados. Los estados vacíos deben reflejar la ausencia de datos reales.
4. **M07 y M08 Solo Informativos:**
   - Clave SOL y Simplificadas son pantallas de estado "Pendiente de implementación" sin CRUD ni tablas.
5. **Auditoría y Notificaciones Integrales:**
   - Todo cambio en BD debe ser auditado de forma transaccional.
   - La bandeja de salida de notificaciones usa Outbox pattern.

## 2. Gestión de Git y Ramas
- Cada módulo o hito debe trabajarse en su rama correspondiente:
  - `feature/lay01-fundacion-shell`
  - `feature/lay02-06-deposito-plano`
  - `feature/lay07-08-deposito-inventario`
  - `feature/m00-finanzas`
  - `feature/m01-gastos`
  - `feature/m02-asistencia`
  - `feature/m04-acceso`
  - `feature/m05-expedientes`
  - `feature/m06-archivo`
- Realizar commits atómicos y descriptivos en español.

## 3. Archivos de Seguimiento Obligatorios
- `analisis-previo.md`: Diagnóstico y plan.
- `registro-hallazgos.md`: Incidentes y decisiones técnicas tomadas.
- `matriz-trazabilidad.md`: Mapeo de casos de uso de punta a punta.
- `cobertura-auditoria.md`: Estado de triggers y caminos de escritura auditados.
- `estado-implementacion.md`: Qué está listo, qué se probó y qué sigue exactamente.
- `guia-ejecucion-local.md`: Instrucciones de arranque y pruebas locales.
- `HANDOFF.md`: Estado actual y punto de reanudación inmediato para el próximo agente.
