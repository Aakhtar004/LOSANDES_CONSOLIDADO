# Regla de Workspace Antigravity — Continuidad, Trazabilidad y Documentación Obligatoria

Esta regla de proyecto se carga automáticamente en cada sesión de Antigravity dentro del workspace `LOSANDES_CONSOLIDADO` y remite a la fuente única de gobierno del repositorio: @[AGENTS.md](../../AGENTS.md).

## Obligaciones Automáticas en Cada Conversación

1. **Lectura Inicial Obligatoria:**
   - Leer y acatar íntegramente @[AGENTS.md](../../AGENTS.md) como documento rector de arquitectura, convenciones, decisiones funcionales irreversibles y gobierno documental.
   - Consultar el Resumen Ejecutivo de Continuidad en @[HANDOFF.md](../../HANDOFF.md) antes de proponer o ejecutar cambios.
   - Verificar siempre el estado real de Git (`git status -sb`, rama activa, últimos commits y diferencias locales) antes de modificar archivos.

2. **Ciclo Permanente por Cada Modificación:**
   - Aplicar obligatoriamente: `ANALIZAR → IMPLEMENTAR → PROBAR → ACTUALIZAR TRAZABILIDAD → ACTUALIZAR HANDOFF → VERIFICAR ESTADO → ENTREGAR RESULTADO`.
   - Toda modificación de código (funcionalidad, bugfix, UX/UI, CSS, refactorización, API, PostgreSQL, permisos, retiro de funciones o pruebas) debe actualizar en la misma sesión los documentos definidos en la Sección 5 y Sección 6 de @[AGENTS.md](../../AGENTS.md) (`HANDOFF.md`, `estado-implementacion.md`, `registro-hallazgos.md`, `matriz-trazabilidad.md`, `cobertura-auditoria.md`, `guia-ejecucion-local.md`, según corresponda).
   - **Prohibido declarar una tarea como completada sin haber actualizado su documentación de trazabilidad y continuidad.**

3. **Restricciones Críticas Permanentes:**
   - **M06 sin KPI:** Prohibido restaurar tarjetas o indicadores KPI superiores en `/archivo-documental`.
   - **Pruebas Funcionales:** Exclusivamente con Playwright en Chromium real; no confundir compilación o implementación con validación funcional.
   - **Seguridad y PostgreSQL:** Prohibido versionar contraseñas o secretos en código o documentación (usar variables de entorno) y prohibido ejecutar limpiezas, `TRUNCATE` o migraciones destructivas en PostgreSQL sin autorización expresa del usuario.
