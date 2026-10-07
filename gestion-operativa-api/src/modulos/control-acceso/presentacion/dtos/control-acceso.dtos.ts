import { IsNotEmpty, IsOptional, IsString, IsUUID, IsDateString, IsIn } from 'class-validator';

export class CrearPersonaAccesoDto {
  @IsNotEmpty({ message: 'El nombre completo es obligatorio' })
  @IsString()
  nombreCompleto!: string;

  @IsNotEmpty({ message: 'El tipo de documento es obligatorio' })
  @IsString()
  @IsIn(['DNI', 'CE', 'PASAPORTE', 'RUC', 'OTRO'], { message: 'Tipo de documento no valido' })
  tipoDocumento!: string;

  @IsNotEmpty({ message: 'El numero de documento es obligatorio' })
  @IsString()
  numeroDocumento!: string;

  @IsOptional()
  @IsString()
  empresa?: string;
}

export class CrearVehiculoDto {
  @IsNotEmpty({ message: 'La placa es obligatoria' })
  @IsString()
  placa!: string;

  @IsNotEmpty({ message: 'El tipo de vehiculo es obligatorio' })
  @IsString()
  @IsIn(['CAMION', 'FURGON', 'CAMIONETA', 'AUTO', 'MOTO', 'TRACTO', 'OTRO'], { message: 'Tipo de vehiculo no valido' })
  tipoVehiculo!: string;
}

export class CrearAutorizacionAccesoDto {
  @IsNotEmpty({ message: 'El almacen es obligatorio' })
  @IsUUID('4', { message: 'El ID de almacen debe ser UUID' })
  almacenId!: string;

  @IsOptional()
  @IsUUID('4', { message: 'El ID de persona debe ser UUID' })
  personaId?: string;

  @IsOptional()
  @IsUUID('4', { message: 'El ID de vehiculo debe ser UUID' })
  vehiculoId?: string;

  @IsNotEmpty({ message: 'La fecha de inicio de vigencia es obligatoria' })
  @IsDateString({}, { message: 'Fecha de inicio de vigencia invalida' })
  vigenteDesde!: string;

  @IsNotEmpty({ message: 'La fecha de fin de vigencia es obligatoria' })
  @IsDateString({}, { message: 'Fecha de fin de vigencia invalida' })
  vigenteHasta!: string;

  @IsNotEmpty({ message: 'La finalidad es obligatoria' })
  @IsString()
  finalidad!: string;
}

export class RegistrarIngresoVisitaDto {
  @IsNotEmpty({ message: 'El almacen es obligatorio' })
  @IsUUID('4', { message: 'El ID de almacen debe ser UUID' })
  almacenId!: string;

  @IsNotEmpty({ message: 'La autorizacion es obligatoria' })
  @IsUUID('4', { message: 'El ID de autorizacion debe ser UUID' })
  autorizacionId!: string;

  @IsOptional()
  @IsUUID('4', { message: 'El ID de persona debe ser UUID' })
  personaId?: string;

  @IsOptional()
  @IsUUID('4', { message: 'El ID de vehiculo debe ser UUID' })
  vehiculoId?: string;

  @IsOptional()
  @IsString()
  observaciones?: string;
}

export class RegistrarSalidaVisitaDto {
  @IsOptional()
  @IsString()
  observaciones?: string;
}
