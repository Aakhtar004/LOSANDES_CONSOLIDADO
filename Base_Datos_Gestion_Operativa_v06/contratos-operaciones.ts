// Contratos propios en espanol ASCII. Las palabras del lenguaje no se traducen.
import type {UUID,DecimalTexto,EnteroGrandeTexto,FechaLocal} from './contratos-modelos';
export interface VerticePlano {x:DecimalTexto;y:DecimalTexto}
export interface CrearAlmacen {codigo:string;nombre:string;direccion?:string|null}
export interface GuardarGeometriaNivel {
 versionPlanoId:UUID;nivelEdificioId:UUID;versionEsperada:EnteroGrandeTexto;
 elevacionM:DecimalTexto;alturaLibreM:DecimalTexto;contorno:VerticePlano[];cargaMaximaKg?:DecimalTexto|null;
}
export type TipoElementoPlano='zona'|'ubicacion'|'estanteria'|'muro'|'puerta'|'columna'|'escalera'|'vacio'|'anotacion';
export interface GuardarElementoPlano {
 versionPlanoId:UUID;nivelEdificioId:UUID;versionEsperada?:EnteroGrandeTexto;
 tipo:TipoElementoPlano;zonaId?:UUID;ubicacionId?:UUID;estanteriaId?:UUID;
 poligono:VerticePlano[];cotaZM:DecimalTexto;alturaM?:DecimalTexto|null;rotacionGrados:DecimalTexto;etiqueta?:string;
}
export type OrdenInventario=
 | {tipo:'ingreso';partidaMercanciaId:UUID;cantidad:DecimalTexto;ubicacionDestinoId:UUID}
 | {tipo:'salida';partidaMercanciaId:UUID;cantidad:DecimalTexto;ubicacionOrigenId:UUID}
 | {tipo:'traslado';partidaMercanciaId:UUID;cantidad:DecimalTexto;ubicacionOrigenId:UUID;ubicacionDestinoId:UUID}
 | {tipo:'ajuste';partidaMercanciaId:UUID;cantidad:DecimalTexto;sentido:'incrementar'|'disminuir';ubicacionId:UUID};
export interface RegistrarMovimientoInventario {orden:OrdenInventario;claveIdempotencia:UUID;motivo:string;documentoId?:UUID}
export interface CrearGasto {categoriaId:UUID;fechaGasto:FechaLocal;importe:DecimalTexto;descripcion:string;comprobanteDocumentoId?:UUID}
export interface MarcarAsistenciaManual {accion:'entrada'|'salida';claveIdempotencia:UUID}
export interface MarcarAsistenciaMovil {accion:'entrada'|'salida';desafioId:UUID;dispositivoId:UUID;firma:string;claveIdempotencia:UUID}
export interface EstadoEditorPlano {
 nivelSeleccionadoId:UUID|null;elementosSeleccionadosIds:UUID[];escalaVisual:number;
 desplazamientoX:number;desplazamientoY:number;tieneCambiosPendientes:boolean;
 temaActivo:'claro'|'oscuro'|'sistema';estadoSolicitud:'inactivo'|'cargando'|'correcto'|'error';
}
export interface RepositorioMovimientosInventario {
 registrarMovimiento(solicitud:RegistrarMovimientoInventario):Promise<UUID>;
 consultarCantidadDisponible(partidaMercanciaId:UUID,ubicacionId:UUID):Promise<DecimalTexto>;
}
// Estos contratos no implementan las operaciones. La API asigna organizacion,
// usuario y hora; valida permisos, geometria, precision, firma y MFA en ejecucion.

// Contratos de acceso local; contrasena solo viaja al servidor, nunca se registra en logs.
export interface IniciarSesion { correo: string; contrasena: string; }
export interface CambiarContrasena { contrasenaActual: string; contrasenaNueva: string; }
export interface SesionPublica { usuarioId: UUID; nombreCompleto: string; fechaExpiracion: string; }
// Los contratos de filas de seguridad son privados del servidor; nunca serializar hashes.
