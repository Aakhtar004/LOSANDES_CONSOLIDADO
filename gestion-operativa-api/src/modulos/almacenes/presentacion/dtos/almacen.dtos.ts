import { IsNotEmpty, IsString, IsOptional, Matches } from 'class-validator';

export class CrearAlmacenDto {
  @IsString()
  @IsNotEmpty({ message: 'El código del almacén es obligatorio' })
  @Matches(/^[A-Z0-9_-]{2,20}$/, {
    message: 'El código debe tener entre 2 y 20 caracteres alfanuméricos en mayúsculas',
  })
  codigo: string;

  @IsString()
  @IsNotEmpty({ message: 'El nombre del almacén es obligatorio' })
  nombre: string;

  @IsOptional()
  @IsString()
  direccion?: string;
}
