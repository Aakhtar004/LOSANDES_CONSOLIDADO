import { IsNotEmpty, IsString, IsOptional, Matches, IsNumber, Min } from 'class-validator';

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
  contorno?: { x: number; y: number }[];
}
