import { IsString, IsNotEmpty, IsOptional, IsNumber, IsArray, IsEnum, IsUUID, Min, Max, ValidateNested } from 'class-validator';
import { Type } from 'class-transformer';

export class Punto2DDto {
  @IsNumber()
  x!: number;

  @IsNumber()
  y!: number;
}

export class CrearNivelEdificioDto {
  @IsString()
  @IsNotEmpty()
  codigo!: string;

  @IsString()
  @IsNotEmpty()
  nombre!: string;
}

export class GuardarNivelPlanoDto {
  @IsUUID()
  @IsNotEmpty()
  nivelEdificioId!: string;

  @IsNumber()
  elevacionM!: number;

  @IsNumber()
  @Min(0.5)
  alturaLibreM!: number;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => Punto2DDto)
  contorno!: Punto2DDto[];

  @IsOptional()
  @IsNumber()
  @Min(0)
  cargaMaximaKg?: number;
}

export class CrearZonaDto {
  @IsString()
  @IsNotEmpty()
  codigo!: string;

  @IsString()
  @IsNotEmpty()
  nombre!: string;

  @IsEnum(['recepcion', 'almacenamiento', 'inspeccion', 'inmovilizacion', 'preparacion', 'despacho', 'circulacion', 'personalizado'])
  finalidad!: 'recepcion' | 'almacenamiento' | 'inspeccion' | 'inmovilizacion' | 'preparacion' | 'despacho' | 'circulacion' | 'personalizado';
}

export class CrearEstanteriaDto {
  @IsString()
  @IsNotEmpty()
  codigo!: string;

  @IsString()
  @IsNotEmpty()
  nombre!: string;
}

export class GenerarMatrizUbicacionesDto {
  @IsUUID()
  @IsNotEmpty()
  zonaId!: string;

  @IsOptional()
  @IsUUID()
  estanteriaId?: string;

  @IsString()
  @IsNotEmpty()
  prefijoCodigo!: string;

  @IsNumber()
  @Min(1)
  @Max(50)
  numeroColumnas!: number;

  @IsNumber()
  @Min(1)
  @Max(20)
  numeroNiveles!: number;

  @IsOptional()
  @IsNumber()
  @Min(0.1)
  pesoMaximoKgPorUbicacion?: number;

  @IsOptional()
  @IsNumber()
  @Min(0.001)
  volumenMaximoM3PorUbicacion?: number;
}

export class ElementoPlanoInputDto {
  @IsOptional()
  @IsUUID()
  id?: string;

  @IsUUID()
  @IsNotEmpty()
  nivelEdificioId!: string;

  @IsEnum(['zona', 'ubicacion', 'estanteria', 'muro', 'puerta', 'columna', 'escalera', 'vacio', 'anotacion'])
  tipo!: 'zona' | 'ubicacion' | 'estanteria' | 'muro' | 'puerta' | 'columna' | 'escalera' | 'vacio' | 'anotacion';

  @IsOptional()
  @IsUUID()
  zonaId?: string;

  @IsOptional()
  @IsUUID()
  ubicacionId?: string;

  @IsOptional()
  @IsUUID()
  estanteriaId?: string;

  @IsOptional()
  @IsString()
  etiqueta?: string;

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => Punto2DDto)
  poligono!: Punto2DDto[];

  @IsOptional()
  @IsNumber()
  cotaZM?: number;

  @IsOptional()
  @IsNumber()
  alturaM?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(359.999)
  rotacionGrados?: number;

  @IsOptional()
  apariencia?: Record<string, any>;
}

export class SincronizarPlanoDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => GuardarNivelPlanoDto)
  nivelesPlanos!: GuardarNivelPlanoDto[];

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ElementoPlanoInputDto)
  elementos!: ElementoPlanoInputDto[];

  @IsOptional()
  @IsString()
  observaciones?: string;
}

export class CrearVersionPlanoDto {
  @IsOptional()
  @IsString()
  observaciones?: string;
}
