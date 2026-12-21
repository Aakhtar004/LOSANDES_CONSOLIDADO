import {
  IsNotEmpty,
  IsString,
  IsOptional,
  Matches,
  IsNumber,
  IsInt,
  Min,
  Max,
  MaxLength,
  IsArray,
  IsIn,
  IsBoolean,
  ValidateNested,
} from 'class-validator';
import { Transform, Type } from 'class-transformer';

export class Punto2DDto {
  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'La coordenada X debe ser un número finito.' })
  @Min(0, { message: 'La coordenada X no puede ser negativa.' })
  @Max(500, { message: 'La coordenada X excede el máximo permitido (500 m).' })
  x: number;

  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'La coordenada Y debe ser un número finito.' })
  @Min(0, { message: 'La coordenada Y no puede ser negativa.' })
  @Max(500, { message: 'La coordenada Y excede el máximo permitido (500 m).' })
  y: number;
}

export class ParametrosFormaDto {
  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.1)
  @Max(150)
  brazoAnchoM?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.1)
  @Max(150)
  brazoLargoM?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.1)
  @Max(150)
  cabezaLargoM?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.1)
  @Max(150)
  troncoAnchoM?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.1)
  @Max(150)
  baseSuperiorM?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.1)
  @Max(150)
  baseInferiorM?: number;
}

export class CrearAlmacenDto {
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Matches(/^$|^[A-Z0-9_-]{2,24}$/, {
    message: 'El código debe tener entre 2 y 24 caracteres alfanuméricos (A-Z, 0-9, _ o -).',
  })
  codigo?: string;

  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El nombre del almacén es obligatorio.' })
  @MaxLength(140, { message: 'El nombre no puede superar los 140 caracteres.' })
  nombre: string;

  @IsOptional()
  @IsString()
  @MaxLength(250, { message: 'La dirección no puede superar los 250 caracteres.' })
  direccion?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  descripcion?: string;

  @IsOptional()
  @IsString()
  @IsIn(['rectangular', 'forma_l', 'forma_t', 'trapecio', 'poligono', 'poligono_libre'], {
    message: 'Forma de almacén no válida.',
  })
  forma?: string;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'El largo debe ser un número válido.' })
  @Min(1, { message: 'El largo mínimo es de 1 metro.' })
  @Max(150, { message: 'El largo máximo permitido es de 150 metros.' })
  largoMetros?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'El ancho debe ser un número válido.' })
  @Min(1, { message: 'El ancho mínimo es de 1 metro.' })
  @Max(150, { message: 'El ancho máximo permitido es de 150 metros.' })
  anchoMetros?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false }, { message: 'La altura debe ser un número válido.' })
  @Min(1.5, { message: 'La altura mínima es de 1.5 metros.' })
  @Max(30, { message: 'La altura máxima permitida es de 30 metros.' })
  alturaMetros?: number;

  @IsOptional()
  @IsInt({ message: 'La cantidad de pisos debe ser un número entero.' })
  @Min(1, { message: 'Debe haber al menos 1 piso.' })
  @Max(10, { message: 'Máximo 10 pisos permitidos.' })
  cantidadPisos?: number;

  @IsOptional()
  @IsArray({ message: 'Los vértices deben enviarse como un arreglo.' })
  @ValidateNested({ each: true })
  @Type(() => Punto2DDto)
  vertices?: Punto2DDto[];

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => Punto2DDto)
  contorno?: Punto2DDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => ParametrosFormaDto)
  parametrosForma?: ParametrosFormaDto;
}

export class ActualizarAlmacenDto {
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'El nombre del almacén no puede estar vacío.' })
  @MaxLength(140)
  nombre?: string;

  @IsOptional()
  @IsString()
  @MaxLength(250)
  direccion?: string;

  @IsOptional()
  @IsString()
  @IsIn(['rectangular', 'forma_l', 'forma_t', 'trapecio', 'poligono', 'poligono_libre'])
  forma?: string;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(1, { message: 'El largo mínimo es de 1 metro.' })
  @Max(150, { message: 'El largo máximo permitido es de 150 metros.' })
  largoMetros?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(1, { message: 'El ancho mínimo es de 1 metro.' })
  @Max(150, { message: 'El ancho máximo permitido es de 150 metros.' })
  anchoMetros?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(1.5, { message: 'La altura mínima es de 1.5 metros.' })
  @Max(30, { message: 'La altura máxima permitida es de 30 metros.' })
  alturaMetros?: number;

  @IsOptional()
  @IsInt({ message: 'La cantidad de pisos debe ser un número entero.' })
  @Min(1)
  @Max(10)
  cantidadPisos?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => Punto2DDto)
  vertices?: Punto2DDto[];

  @IsOptional()
  @ValidateNested()
  @Type(() => ParametrosFormaDto)
  parametrosForma?: ParametrosFormaDto;
}

export class CambiarEstadoAlmacenDto {
  @IsBoolean({ message: 'El campo estaActivo debe ser booleano.' })
  estaActivo: boolean;

  @IsOptional()
  @IsBoolean()
  confirmarConHistorial?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  motivo?: string;
}

export class CrearPisoDto {
  @IsOptional()
  @IsString()
  @MaxLength(20)
  codigo?: string;

  @IsString()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsNotEmpty({ message: 'El nombre del piso es obligatorio.' })
  @MaxLength(100)
  nombre: string;

  @IsOptional()
  @IsInt({ message: 'El número de piso debe ser entero.' })
  @Min(1, { message: 'El número de piso debe ser al menos 1.' })
  @Max(10, { message: 'El número de piso no puede exceder 10.' })
  pisoNumero?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0, { message: 'El retiro perimetral debe ser mayor o igual a 0.' })
  @Max(70, { message: 'El retiro perimetral excede el máximo permitido.' })
  retiroMetros?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.5, { message: 'La altura del piso debe ser de al menos 0.5 metros.' })
  @Max(30.0, { message: 'La altura del piso no puede exceder 30 metros.' })
  alturaMetros?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => Punto2DDto)
  poligono?: Punto2DDto[];
}

export class ActualizarPisoDto {
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'El nombre del piso no puede estar vacío.' })
  @MaxLength(100)
  nombre?: string;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0, { message: 'El retiro perimetral debe ser mayor o igual a 0.' })
  @Max(70, { message: 'El retiro perimetral excede el máximo permitido.' })
  retiroMetros?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.5, { message: 'La altura del piso debe ser de al menos 0.5 metros.' })
  @Max(30.0, { message: 'La altura del piso no puede exceder 30 metros.' })
  alturaMetros?: number;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => Punto2DDto)
  poligono?: Punto2DDto[];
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
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.1, { message: 'El ancho mínimo es de 0.10 metros (10 cm).' })
  @Max(500)
  anchoMinimoM?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.1, { message: 'El largo mínimo es de 0.10 metros (10 cm).' })
  @Max(500)
  largoMinimoM?: number;

  @IsOptional()
  @IsNumber({ allowNaN: false, allowInfinity: false })
  @Min(0.01, { message: 'La superficie mínima es de 0.01 m² (1 microcelda de 10×10 cm).' })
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
