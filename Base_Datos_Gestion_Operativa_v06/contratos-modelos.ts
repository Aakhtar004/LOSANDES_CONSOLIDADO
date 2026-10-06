// Contratos de persistencia derivados del esquema. Sin registros operativos.
export type UUID = string;
export type DecimalTexto = string;
export type EnteroGrandeTexto = string;
export type InstanteIso8601 = string;
export type FechaLocal = string;
export type HoraLocal = string;
export type ValorJson = null | boolean | number | string | ValorJson[] | {[clave:string]:ValorJson};
// Las filas SQL conservan snake_case. Los DTO usan camelCase y un mapeador explicito.

export interface FilaOperacionActuacionesExpedientes {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly expediente_id: UUID;
  readonly tipo_actuacion: string;
  readonly descripcion: string;
  readonly fecha_operacion: InstanteIso8601;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionAlmacenes {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly codigo: string;
  readonly nombre: string;
  readonly direccion: string | null;
  readonly esta_activo: boolean;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionAportesMetas {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly meta_id: UUID;
  readonly movimiento_financiero_id: UUID;
  readonly importe: DecimalTexto;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionAsientosInventario {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly movimiento_id: UUID;
  readonly partida_mercancia_id: UUID;
  readonly ubicacion_id: UUID;
  readonly cantidad: DecimalTexto;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionAsignacionesHorarios {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly usuario_id: UUID;
  readonly horario_id: UUID;
  readonly fecha_inicio: FechaLocal;
  readonly fecha_fin: FechaLocal | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionAutorizacionesAcceso {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly almacen_id: UUID;
  readonly persona_id: UUID | null;
  readonly vehiculo_id: UUID | null;
  readonly vigente_desde: InstanteIso8601;
  readonly vigente_hasta: InstanteIso8601;
  readonly finalidad: string;
  readonly estado: string;
  readonly usuario_aprobacion_id: UUID;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionBloqueosExpedientes {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly expediente_id: UUID;
  readonly bloqueo_id: UUID;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionBloqueosInventario {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly partida_mercancia_id: UUID;
  readonly ubicacion_id: UUID;
  readonly cantidad: DecimalTexto;
  readonly motivo: string;
  readonly fecha_liberacion: InstanteIso8601 | null;
  readonly usuario_liberacion_id: UUID | null;
  readonly motivo_liberacion: string | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionCategoriasFinancieras {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly nombre: string;
  readonly tipo: string;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionCategoriasGastos {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly nombre: string;
  readonly categoria_financiera_id: UUID | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionCategoriasProductos {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly nombre: string;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionConfiguracionesOperativas {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly clave_configuracion: string;
  readonly valor: ValorJson;
  readonly version_estructura: number;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionCorreccionesAsistencia {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly jornada_asistencia_id: UUID;
  readonly motivo: string;
  readonly valores_anteriores: ValorJson;
  readonly valores_corregidos: ValorJson;
  readonly usuario_aprobacion_id: UUID;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionCuentasFinancieras {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly nombre: string;
  readonly moneda: string;
  readonly esta_activo: boolean;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionDecisionesGastos {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly gasto_id: UUID;
  readonly decision: string;
  readonly motivo: string | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionDesafiosAsistencia {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly usuario_id: UUID;
  readonly dispositivo_id: UUID;
  readonly huella_desafio: string;
  readonly accion: string;
  readonly fecha_expiracion: InstanteIso8601;
  readonly fecha_consumo: InstanteIso8601 | null;
  readonly intentos: number;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionDisponibilidadInventario {
  readonly organizacion_id: UUID | null;
  readonly ubicacion_id: UUID | null;
  readonly partida_mercancia_id: UUID | null;
  readonly cantidad: DecimalTexto | null;
  readonly cantidad_bloqueada: DecimalTexto | null;
  readonly cantidad_disponible: DecimalTexto | null;
}

export interface FilaOperacionDispositivosVinculados {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly usuario_id: UUID;
  readonly etiqueta: string;
  readonly clave_publica_jwk: ValorJson;
  readonly huella_clave: string;
  readonly fecha_revocacion: InstanteIso8601 | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionDocumentos {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly modulo: string;
  readonly titulo: string;
  readonly propietario_id: UUID;
  readonly estado: string;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionDocumentosArchivo {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly registro_archivo_id: UUID;
  readonly documento_id: UUID;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionDocumentosExpedientes {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly expediente_id: UUID;
  readonly documento_id: UUID;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionElementosPlanos {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly version_plano_id: UUID;
  readonly nivel_edificio_id: UUID;
  readonly tipo: string;
  readonly zona_id: UUID | null;
  readonly ubicacion_id: UUID | null;
  readonly estanteria_id: UUID | null;
  readonly etiqueta: string | null;
  readonly poligono: ValorJson;
  readonly cota_z_m: DecimalTexto;
  readonly altura_m: DecimalTexto | null;
  readonly rotacion_grados: DecimalTexto;
  readonly apariencia: ValorJson;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionEstanterias {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly almacen_id: UUID;
  readonly codigo: string;
  readonly nombre: string;
  readonly esta_activo: boolean;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionExcepcionesAsistencia {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly usuario_id: UUID | null;
  readonly fecha_aplicacion: FechaLocal;
  readonly tipo: string;
  readonly motivo: string;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionExpedientesAduaneros {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly numero_expediente: string;
  readonly autoridad: string;
  readonly fecha_apertura: FechaLocal;
  readonly resumen: string;
  readonly estado: string;
  readonly usuario_responsable_id: UUID | null;
  readonly fecha_cierre: InstanteIso8601 | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionGastosUsuarios {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly usuario_id: UUID;
  readonly categoria_id: UUID;
  readonly fecha_gasto: FechaLocal;
  readonly importe: DecimalTexto;
  readonly descripcion: string;
  readonly comprobante_documento_id: UUID | null;
  readonly estado: string;
  readonly movimiento_financiero_id: UUID | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionHorariosAsistencia {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly nombre: string;
  readonly zona_horaria: string;
  readonly hora_inicio: HoraLocal;
  readonly hora_fin: HoraLocal;
  readonly termina_dia_siguiente: boolean;
  readonly tolerancia_minutos: number;
  readonly dias_semana: number[];
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionJornadasAsistencia {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly usuario_id: UUID;
  readonly fecha_laboral: FechaLocal;
  readonly fecha_entrada: InstanteIso8601;
  readonly fecha_salida: InstanteIso8601 | null;
  readonly metodo_entrada: string;
  readonly metodo_salida: string | null;
  readonly desafio_entrada_id: UUID | null;
  readonly desafio_salida_id: UUID | null;
  readonly clave_idempotencia_entrada: UUID;
  readonly clave_idempotencia_salida: UUID | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionMetasFinancieras {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly nombre: string;
  readonly importe_objetivo: DecimalTexto;
  readonly fecha_limite: FechaLocal | null;
  readonly estado: string;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionMovimientosArchivo {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly registro_archivo_id: UUID;
  readonly tipo: string;
  readonly fecha_operacion: InstanteIso8601;
  readonly destinatario: string | null;
  readonly finalidad: string;
  readonly ubicacion_origen_id: UUID | null;
  readonly ubicacion_destino_id: UUID | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionMovimientosFinancieros {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly cuenta_id: UUID;
  readonly categoria_id: UUID;
  readonly tipo: string;
  readonly importe: DecimalTexto;
  readonly moneda: string;
  readonly fecha_movimiento: FechaLocal;
  readonly descripcion: string;
  readonly estado_facturacion: string;
  readonly tipo_comprobante: string | null;
  readonly serie_comprobante: string | null;
  readonly numero_comprobante: string | null;
  readonly ruc_emisor: string | null;
  readonly contraparte: string | null;
  readonly documento_id: UUID | null;
  readonly clave_idempotencia: UUID;
  readonly estado: string;
  readonly motivo_anulacion: string | null;
  readonly usuario_anulacion_id: UUID | null;
  readonly fecha_anulacion: InstanteIso8601 | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionMovimientosInventario {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly tipo: string;
  readonly fecha_operacion: InstanteIso8601;
  readonly clave_idempotencia: UUID;
  readonly motivo: string;
  readonly referencia: string | null;
  readonly documento_id: UUID | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionNivelesEdificio {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly almacen_id: UUID;
  readonly codigo: string;
  readonly nombre: string;
  readonly esta_activo: boolean;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionNivelesPlanos {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly version_plano_id: UUID;
  readonly nivel_edificio_id: UUID;
  readonly elevacion_m: DecimalTexto;
  readonly altura_libre_m: DecimalTexto;
  readonly contorno: ValorJson;
  readonly carga_maxima_kg: DecimalTexto | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionNotificaciones {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly usuario_destinatario_id: UUID;
  readonly asunto: string;
  readonly contenido: string;
  readonly ruta_destino: string | null;
  readonly fecha_lectura: InstanteIso8601 | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionOrganizaciones {
  readonly id: UUID;
  readonly razon_social: string;
  readonly ruc: string | null;
  readonly zona_horaria: string;
  readonly fecha_creacion: InstanteIso8601;
}

export interface FilaOperacionPartidasMercancia {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly producto_id: UUID;
  readonly propietario_id: UUID | null;
  readonly numero_lote: string | null;
  readonly numero_serie: string | null;
  readonly fecha_vencimiento: FechaLocal | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionPersonasAcceso {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly nombre_completo: string;
  readonly tipo_documento: string;
  readonly numero_documento: string;
  readonly empresa: string | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionPlazosExpedientes {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly expediente_id: UUID;
  readonly titulo: string;
  readonly fecha_limite: InstanteIso8601;
  readonly anticipacion_alerta_minutos: number;
  readonly fecha_cumplimiento: InstanteIso8601 | null;
  readonly usuario_asignado_id: UUID | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionPreferenciasUsuarios {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly usuario_id: UUID;
  readonly tema: string;
  readonly configuracion_regional: string;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionPrestamosArchivo {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly registro_archivo_id: UUID;
  readonly movimiento_salida_id: UUID;
  readonly movimiento_devolucion_id: UUID | null;
  readonly usuario_prestatario_id: UUID | null;
  readonly nombre_prestatario: string;
  readonly fecha_limite: InstanteIso8601;
  readonly fecha_devolucion: InstanteIso8601 | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionPresupuestos {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly nombre: string;
  readonly fecha_inicio: FechaLocal;
  readonly fecha_fin: FechaLocal;
  readonly importe: DecimalTexto;
  readonly categoria_id: UUID | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionProductos {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly codigo_producto: string;
  readonly nombre: string;
  readonly categoria_id: UUID | null;
  readonly unidad_medida_id: UUID;
  readonly peso_unitario_kg: DecimalTexto | null;
  readonly volumen_unitario_m3: DecimalTexto | null;
  readonly requiere_lote: boolean;
  readonly requiere_serie: boolean;
  readonly esta_activo: boolean;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionPropietariosMercancia {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly nombre: string;
  readonly tipo_documento: string | null;
  readonly numero_documento: string | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionRegistrosArchivo {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly codigo: string;
  readonly titulo: string;
  readonly clasificacion: string;
  readonly fecha_documento: FechaLocal;
  readonly ubicacion_fisica_id: UUID | null;
  readonly conservar_hasta: FechaLocal | null;
  readonly estado: string;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionReglasZonas {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly zona_id: UUID;
  readonly clave_regla: string;
  readonly valor: ValorJson;
  readonly version_estructura: number;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionSaldosInventario {
  readonly organizacion_id: UUID | null;
  readonly ubicacion_id: UUID | null;
  readonly partida_mercancia_id: UUID | null;
  readonly cantidad: DecimalTexto | null;
}

export interface FilaOperacionUbicaciones {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly almacen_id: UUID;
  readonly zona_id: UUID;
  readonly estanteria_id: UUID | null;
  readonly codigo: string;
  readonly nivel_estanteria: number | null;
  readonly peso_maximo_kg: DecimalTexto | null;
  readonly volumen_maximo_m3: DecimalTexto | null;
  readonly esta_activo: boolean;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionUbicacionesArchivo {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly codigo: string;
  readonly descripcion: string;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionUnidadesMedida {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly codigo: string;
  readonly nombre: string;
  readonly decimales_permitidos: number;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionVehiculos {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly placa: string;
  readonly tipo_vehiculo: string;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionVersionesDocumentos {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly documento_id: UUID;
  readonly numero_version: number;
  readonly contenedor_id: string;
  readonly proveedor_almacenamiento: string;
  readonly clave_objeto: string;
  readonly nombre_original: string;
  readonly tipo_mime: string;
  readonly tamano_bytes: EnteroGrandeTexto;
  readonly huella_sha256: string | null;
  readonly estado: string;
  readonly fecha_validacion: InstanteIso8601 | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionVersionesPlanos {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly almacen_id: UUID;
  readonly numero_revision: number;
  readonly estado: string;
  readonly observaciones: string | null;
  readonly informe_validacion: ValorJson | null;
  readonly fecha_publicacion: InstanteIso8601 | null;
  readonly usuario_publicacion_id: UUID | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionVisitasDeposito {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly almacen_id: UUID;
  readonly autorizacion_id: UUID;
  readonly persona_id: UUID | null;
  readonly vehiculo_id: UUID | null;
  readonly fecha_entrada: InstanteIso8601;
  readonly fecha_salida: InstanteIso8601 | null;
  readonly usuario_registro_salida_id: UUID | null;
  readonly observaciones: string | null;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaOperacionZonas {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly almacen_id: UUID;
  readonly codigo: string;
  readonly nombre: string;
  readonly finalidad: string;
  readonly esta_activo: boolean;
  readonly fecha_creacion: InstanteIso8601;
  readonly usuario_creacion_id: UUID;
  readonly version_fila: EnteroGrandeTexto;
}

export interface FilaSeguridadCredencialesLocales {
  readonly usuario_id: UUID;
  readonly hash_contrasena: string;
  readonly requiere_cambio: boolean;
  readonly intentos_fallidos: number;
  readonly fecha_bloqueo_hasta: InstanteIso8601 | null;
  readonly fecha_actualizacion: InstanteIso8601;
}

export interface FilaSeguridadEventosAuditoria {
  readonly id: EnteroGrandeTexto;
  readonly organizacion_id: UUID;
  readonly usuario_actor_id: UUID | null;
  readonly nombre_tabla: string;
  readonly registro_id: UUID;
  readonly operacion: string;
  readonly fecha_cambio: InstanteIso8601;
  readonly solicitud_id: string | null;
  readonly campos_modificados: string[];
}

export interface FilaSeguridadIdentidadesExternas {
  readonly id: UUID;
  readonly usuario_id: UUID;
  readonly proveedor: string;
  readonly emisor: string;
  readonly sujeto: string;
  readonly fecha_vinculacion: InstanteIso8601;
}

export interface FilaSeguridadMembresias {
  readonly organizacion_id: UUID;
  readonly usuario_id: UUID;
  readonly esta_activo: boolean;
  readonly nombre_visible: string;
}

export interface FilaSeguridadPermisosRoles {
  readonly organizacion_id: UUID;
  readonly rol_id: UUID;
  readonly modulo: string;
  readonly accion: string;
  readonly alcance: string;
}

export interface FilaSeguridadRoles {
  readonly id: UUID;
  readonly organizacion_id: UUID;
  readonly nombre: string;
}

export interface FilaSeguridadRolesMembresias {
  readonly organizacion_id: UUID;
  readonly usuario_id: UUID;
  readonly rol_id: UUID;
}

export interface FilaSeguridadSesionesUsuarios {
  readonly id: UUID;
  readonly usuario_id: UUID;
  readonly hash_token: string;
  readonly canal: string;
  readonly fecha_creacion: InstanteIso8601;
  readonly fecha_ultima_actividad: InstanteIso8601;
  readonly fecha_expiracion: InstanteIso8601;
  readonly fecha_revocacion: InstanteIso8601 | null;
}

export interface FilaSeguridadUsuarios {
  readonly id: UUID;
  readonly correo: string;
  readonly nombre_completo: string;
  readonly esta_activo: boolean;
  readonly fecha_creacion: InstanteIso8601;
}
