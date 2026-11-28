# Matriz de Cobertura de Auditoría

**Proyecto:** Sistema de Gestión Operativa — Los Andes de América
**Última actualización:** 28 de noviembre de 2026 (Migraciones 01 a 15 consolidadas + Propuesta 18 `HAL-078`/`HAL-078.1` endurecida con `EXCLUDE USING gist` `btree_gist`/`intarray` y verificada en clon `gestion_operativa_hal078_pruebas` + clones efímeros desechables)

Esta matriz audita todas las tablas y caminos de escritura de la base de datos para asegurar el cumplimiento del estándar CAM 007 y las ampliaciones de las migraciones 11, 12, 13, 14, 15 y la propuesta 18 (`mascara_subceldas`, `resolucion_cm` y exclusión GiST submétrica).

## 1. Tablas y Estado de Cobertura de Triggers

| # | Esquema | Tabla | Trigger de Auditoría | Captura Diffs (JSONB) | Saneamiento de Secretos | Observaciones |
|---|---|---|---|---|---|---|
| 1 | seguridad | organizaciones | Sí (Migración 10) | Sí | Sí | Cobertura agregada en Migración 10 |
| 2 | seguridad | usuarios | Sí (Migración 10) | Sí | Sí (nombre, correo, estado) | No incluye contraseñas |
| 3 | seguridad | credenciales_locales | Sí (Migración 10) | Sí | Sí (hash redactado) | `hash_contrasena` -> `[REDACTADO]` |
| 4 | seguridad | sesiones_usuarios | Sí (Migración 10) | Sí | Sí (token redactado) | `hash_token` -> `[REDACTADO]` |
| 5 | seguridad | identidades_externas | Sí (Migración 10) | Sí | Sí | Proveedores futuros |
| 6 | seguridad | membresias | Sí (Migración 10) | Sí | Sí | Relación usuario-organización |
| 7 | seguridad | roles | Sí (Migración 10) | Sí | Sí | Catálogo de roles |
| 8 | seguridad | roles_membresias | Sí (Migración 10) | Sí | Sí | Asignación de roles |
| 9 | seguridad | permisos_roles | Sí (Migración 10) | Sí | Sí | Asignación de permisos |
| 10 | seguridad | preferencias_usuarios | Sí (Migración 10) | Sí | Sí | Tema, idioma, preferencias |
| 11 | seguridad | eventos_auditoria | Excluido | N/A | N/A | Exclusión deliberada contra recursión |
| 12 | seguridad | eventos_seguridad | Excluido | N/A | N/A | Tabla de solo anexado para logins fallidos |
| 13 | operacion | documentos | Sí (Trigger genérico) | Sí | Sí | Metadatos de archivos |
| 14 | operacion | versiones_documentos | Sí (Trigger genérico) | Sí | Sí | Versiones y huellas SHA-256 |
| 15 | operacion | almacenes | Sí (Trigger genérico) | Sí | Sí | Depósitos |
| 16 | operacion | versiones_planos | Sí (Trigger genérico) | Sí | Sí | Versiones de plano |
| 17 | operacion | niveles_edificio | Sí (Trigger genérico) | Sí | Sí | Pisos |
| 18 | operacion | niveles_planos | Sí (Trigger genérico) | Sí | Sí | Cotas y polígono de piso |
| 19 | operacion | zonas | Sí (Trigger genérico) | Sí | Sí | Zonas del almacén |
| 20 | operacion | estanterias | Sí (Trigger genérico) | Sí | Sí | Racks |
| 21 | operacion | ubicaciones | Sí (Trigger genérico) | Sí | Sí | Ubicaciones físicas |
| 22 | operacion | elementos_planos | Sí (Trigger genérico) | Sí | Sí | Geometría de plano |
| 23 | operacion | reglas_zonas | Sí (Trigger genérico) | Sí | Sí | Reglas de almacenamiento |
| 24 | operacion | unidades_medida | Sí (Trigger genérico) | Sí | Sí | Catálogo de unidades |
| 25 | operacion | categorias_productos | Sí (Trigger genérico) | Sí | Sí | Categorías |
| 26 | operacion | propietarios_mercancia | Sí (Trigger genérico) | Sí | Sí | Dueños de mercancía |
| 27 | operacion | productos | Sí (Trigger genérico) | Sí | Sí | Catálogo de productos |
| 28 | operacion | partidas_mercancia | Sí (Trigger genérico) | Sí | Sí | Lotes y series |
| 29 | operacion | movimientos_inventario | Sí (Trigger genérico) | Sí | Sí | Cabecera de movimientos |
| 30 | operacion | asientos_inventario | Sí (Trigger genérico) | Sí | Sí | Libro mayor de inventario |
| 31 | operacion | bloqueos_inventario | Sí (Trigger genérico) | Sí | Sí | Inmovilizaciones |
| 32 | operacion | categorias_financieras | Sí (Trigger genérico) | Sí | Sí | Finanzas |
| 33 | operacion | cuentas_financieras | Sí (Trigger genérico) | Sí | Sí | Cuentas bancarias |
| 34 | operacion | movimientos_financieros | Sí (Trigger genérico) | Sí | Sí | Ingresos / Egresos |
| 35 | operacion | presupuestos | Sí (Trigger genérico) | Sí | Sí | Presupuestos |
| 36 | operacion | metas_financieras | Sí (Trigger genérico) | Sí | Sí | Metas |
| 37 | operacion | aportes_metas | Sí (Trigger genérico) | Sí | Sí | Aportes |
| 38 | operacion | categorias_gastos | Sí (Trigger genérico) | Sí | Sí | Gastos |
| 39 | operacion | gastos_usuarios | Sí (Trigger genérico) | Sí | Sí | Rendición de gastos |
| 40 | operacion | decisiones_gastos | Sí (Trigger genérico) | Sí | Sí | Aprobaciones / Rechazos |
| 41 | operacion | horarios_asistencia | Sí (Trigger genérico) | Sí | Sí | Horarios |
| 42 | operacion | asignaciones_horarios | Sí (Trigger genérico) | Sí | Sí | Turnos de empleados |
| 43 | operacion | excepciones_asistencia | Sí (Trigger genérico) | Sí | Sí | Permisos / Feriados |
| 44 | operacion | dispositivos_vinculados | Sí (Trigger genérico) | Sí | Sí | Dispositivos móviles |
| 45 | operacion | desafios_asistencia | Sí (Trigger genérico) | Sí | Sí | Desafíos criptográficos |
| 46 | operacion | jornadas_asistencia | Sí (Trigger genérico) | Sí | Sí | Marcas laborales |
| 47 | operacion | correcciones_asistencia | Sí (Trigger genérico) | Sí | Sí | Correcciones auditadas |
| 48 | operacion | personas_acceso | Sí (Trigger genérico) | Sí | Sí | Personas externas |
| 49 | operacion | vehiculos | Sí (Trigger genérico) | Sí | Sí | Vehículos |
| 50 | operacion | autorizaciones_acceso | Sí (Trigger genérico) | Sí | Sí | Pases de acceso |
| 51 | operacion | visitas_deposito | Sí (Trigger genérico) | Sí | Sí | Bitácora de ingresos |
| 52 | operacion | expedientes_aduaneros | Sí (Trigger genérico) | Sí | Sí | Expedientes SUNAT |
| 53 | operacion | actuaciones_expedientes | Sí (Trigger genérico) | Sí | Sí | Historial de actuaciones |
| 54 | operacion | bloqueos_expedientes | Sí (Trigger genérico) | Sí | Sí | Vínculo expediente-bloqueo |
| 55 | operacion | documentos_expedientes | Sí (Trigger genérico) | Sí | Sí | Adjuntos de expedientes |
| 56 | operacion | plazos_expedientes | Sí (Trigger genérico) | Sí | Sí | Vencimientos de plazos |
| 57 | operacion | ubicaciones_archivo | Sí (Trigger genérico) | Sí | Sí | Ubicación física archivo |
| 58 | operacion | registros_archivo | Sí (Trigger genérico) | Sí | Sí | Catálogo documental |
| 59 | operacion | documentos_archivo | Sí (Trigger genérico) | Sí | Sí | Documentos en archivo |
| 60 | operacion | movimientos_archivo | Sí (Trigger genérico) | Sí | Sí | Entradas/Salidas archivo |
| 61 | operacion | prestamos_archivo | Sí (Trigger genérico) | Sí | Sí | Préstamos documentales |
| 62 | operacion | eventos_pendientes_notificacion | Excluido de trigger | N/A | N/A | Outbox transaccional (cola interna) |
| 63 | operacion | notificaciones | Sí (Trigger genérico) | Sí | Sí | Catálogo de hechos notificados |
| 64 | operacion | destinatarios_notificaciones | Sí (Trigger genérico) | Sí | Sí | Estados de lectura/archivo |
| 65 | operacion | preferencias_notificaciones | Sí (Trigger genérico) | Sí | Sí | Reglas de avisos |
| 66 | operacion | expedientes_documentales | Sí (Migración 11) | Sí | Sí | Control documental de ingresos/salidas M06 |
| 67 | operacion | adjuntos_expedientes_documentales | Sí (Migración 11 / 15) | Sí | Sí | Vínculo inmutable de documentos PDF M06 (Ingresos y Salidas vinculadas a `movimiento_inventario_id`) |
| 68 | operacion | movimientos_expedientes_documentales | Sí (Migración 11) | Sí | Sí | Línea de tiempo y trazabilidad M06 |
| 69 | operacion | asignaciones_cuadrantes_inventario | Sí (Migración 12 / 13 / Propuesta 18 `HAL-078` + `HAL-078.1`) | Sí | Sí | Asignación espacial de celdas por piso (`activo`, `reubicado`, `liberado`); en Migración `18` endurecida añade `mascara_subceldas` (bitmask 25 bits `1..33554431`), `resolucion_cm` (`10`/`50`), trigger bitwise `validar_no_solapamiento_subceldas()` + restricción GiST `asignaciones_cuadrantes_no_solapamiento_excl` (`btree_gist` + `intarray` + `operacion.mascara_a_indices_subceldas`) auditados en diffs JSONB |
| 70 | operacion | informacion_general_ingresos | Sí (Migración 14) | Sí | Sí | Fuente única de información general compartida entre M06 y M03 (`M06` / `M03` RLS) |
| 71 | operacion | procesamientos_pdf_ingresos | Sí (Migración 14) | Sí | Sí | Borradores y trazabilidad de extracción estructurada e IA desde PDF en M06 |
| 72 | operacion | configuraciones_ia_organizacion | Sí (Migración 14) | Sí | Sí (`credencial_cifrada`, `vector_inicializacion`, `etiqueta_autenticacion` -> `[REDACTADO]`) | Credenciales multiproveedor IA (Google Gemini, OpenAI, Anthropic) cifradas con AES-256-GCM |

## 2. Cobertura de Caminos de Escritura
- **Escrituras desde la API:** Pasan por el contexto transaccional `set_config('operacion.usuario_id', ...)`, garantizando atribución en `eventos_auditoria`.
- **Scripts Administrativos:** Se auditan con `actor_tipo = 'sistema'` o `actor_tecnico = '<nombre_script>'` y motivo explícito.
- **Transacciones Revertidas:** Se gestionan a través de `eventos_seguridad` emitidos por el manejador global de excepciones en canal independiente.
