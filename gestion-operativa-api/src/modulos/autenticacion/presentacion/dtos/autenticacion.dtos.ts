import { IsEmail, IsNotEmpty, IsString, MinLength, MaxLength, Matches } from 'class-validator';

export class IniciarSesionDto {
  @IsEmail({}, { message: 'El correo electrónico no tiene un formato válido' })
  @IsNotEmpty({ message: 'El correo es obligatorio' })
  correo: string;

  @IsString({ message: 'La contraseña debe ser una cadena de texto' })
  @IsNotEmpty({ message: 'La contraseña es obligatoria' })
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres' })
  contrasena: string;
}

export class CambiarContrasenaDto {
  @IsString()
  @IsNotEmpty({ message: 'La contraseña actual es obligatoria' })
  contrasenaActual: string;

  @IsString()
  @MinLength(15, { message: 'La nueva contraseña debe tener al menos 15 caracteres' })
  @MaxLength(128, { message: 'La nueva contraseña no debe exceder 128 caracteres' })
  @IsNotEmpty({ message: 'La nueva contraseña es obligatoria' })
  contrasenaNueva: string;
}

export class InicializarAdminDto {
  @IsEmail({}, { message: 'El correo no tiene formato válido' })
  @IsNotEmpty()
  correo: string;

  @IsString()
  @IsNotEmpty({ message: 'El nombre completo es obligatorio' })
  nombreCompleto: string;

  @IsString()
  @IsNotEmpty({ message: 'La razón social es obligatoria' })
  razonSocial: string;

  @IsString()
  @Matches(/^\d{11}$/, { message: 'El RUC debe tener 11 dígitos numéricos' })
  @IsNotEmpty({ message: 'El RUC es obligatorio' })
  ruc: string;

  @IsString()
  @MinLength(15, { message: 'La contraseña debe tener entre 15 y 128 caracteres' })
  @MaxLength(128)
  @IsNotEmpty()
  contrasena: string;
}
