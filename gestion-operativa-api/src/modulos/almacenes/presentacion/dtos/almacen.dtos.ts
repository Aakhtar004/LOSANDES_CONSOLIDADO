import { IsNotEmpty, IsString, IsOptional, Matches, IsNumber, Min, Max, IsArray, IsIn, IsBoolean } from 'class-validator';

export class CrearAlmacenDto {
  @IsOptional()
  @IsString()
  @Matches(/^[A-Z0-9_-]{2,20}$/, {
    message: 'El código debe tener entre 2 y 20 caracteres alfanuméricos en mayúsculas',
  })
  codigo?: string;

  @IsString()
  @IsNotEmpty({ message: 'El nombre del almacén es obligatorio' })
  nombre: string;

  @IsOptional()
  @IsString()
  direccion?: string;

  @IsOptional()
  @IsString()
  descripcion?: string;

  @IsOptional()
  @IsString()
  @IsIn(['rectangular', 'forma_l', 'forma_t', 'trapecio', 'poligono'])
  forma?: string;

  @IsOptional()
  @IsNumber()
  @Min(1, { message: 'El largo mínimo es de 1 metro' })
  largoMetros?: number;

  @IsOptional()
  @IsNumber()
  @Min(1, { message: 'El ancho mínimo es de 1 metro' })
  anchoMetros?: number;

  @IsOptional()
  @IsNumber()
  @Min(1, { message: 'La altura mínima es de 1 metro' })
  alturaMetros?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(10, { message: 'Máximo 10 pisos permitidos' })
  cantidadPisos?: number;

  @IsOptional()
  @IsArray()
  vertices?: { x: number; y: number }[];

  @IsOptional()
  contorno?: { x: number; y: number }[];
}

export class ActualizarAlmacenDto {
  @IsOptional()
  @IsString()
  nombre?: string;

  @IsOptional()
  @IsString()
  direccion?: string;

  @IsOptional()
  @IsString()
  @IsIn(['rectangular', 'forma_l', 'forma_t', 'trapecio', 'poligono'])
  forma?: string;

  @IsOptional()
  @IsNumber()
  @Min(1)
  largoMetros?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  anchoMetros?: number;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(10)
  cantidadPisos?: number;

  @IsOptional()
  @IsArray()
  vertices?: { x: number; y: number }[];
}

export class CrearPisoDto {
  @IsOptional()
  @IsString()
  codigo?: string;

  @IsString()
  @IsNotEmpty({ message: 'El nombre del piso es obligatorio' })
  nombre: string;

  @IsOptional()
  @IsNumber()
  @Min(1, { message: 'El número de piso debe ser al menos 1' })
  @Max(10, { message: 'El número de piso no puede exceder 10' })
  pisoNumero?: number;

  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'El retiro perimetral debe ser mayor o igual a 0' })
  retiroMetros?: number;

  @IsOptional()
  @IsNumber()
  @Min(0.5, { message: 'La altura del piso debe ser de al menos 0.5 metros' })
  @Max(30.0, { message: 'La altura del piso no puede exceder 30 metros' })
  alturaMetros?: number;

  @IsOptional()
  @IsArray()
  poligono?: { x: number; y: number }[];
}

export class ActualizarPisoDto {
  @IsOptional()
  @IsString()
  nombre?: string;

  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'El retiro perimetral debe ser mayor o igual a 0' })
  retiroMetros?: number;

  @IsOptional()
  @IsNumber()
  @Min(0.5, { message: 'La altura del piso debe ser de al menos 0.5 metros' })
  @Max(30.0, { message: 'La altura del piso no puede exceder 30 metros' })
  alturaMetros?: number;

  @IsOptional()
  @IsArray()
  poligono?: { x: number; y: number }[];
}

export class GuardarCuadrantesCadDto {
  @IsNotEmpty()
  datosMalla: any;
}

export class BuscarEspaciosDisponiblesDto {
  @IsOptional()
  @IsString()
  pisoIdONumero?: string;

  @IsOptional()
  @IsString()
  zonaIdONombre?: string;

  @IsOptional()
  @IsNumber()
  @Min(0.5)
  @Max(500)
  anchoMinimoM?: number;

  @IsOptional()
  @IsNumber()
  @Min(0.5)
  @Max(500)
  largoMinimoM?: number;

  @IsOptional()
  @IsNumber()
  @Min(0.25)
  @Max(50000)
  superficieMinimaM2?: number;

  @IsOptional()
  @IsBoolean()
  permitirRotacion?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(1)
  @Max(20)
  limite?: number;
}
