import { IsString, MinLength, MaxLength, Matches } from 'class-validator';

export class ForgotPasswordDto {
  @IsString()
  @MinLength(2, { message: 'Ingresa tu usuario o correo electrónico' })
  @MaxLength(255)
  email: string;
}

export class ResetPasswordDto {
  @IsString()
  @MinLength(2, { message: 'Ingresa tu usuario o correo electrónico' })
  @MaxLength(255)
  email: string;

  @IsString()
  @Matches(/^\d{6}$/, { message: 'El código de verificación debe tener 6 dígitos' })
  code: string;

  @IsString()
  @MinLength(6, { message: 'La nueva contraseña debe tener al menos 6 caracteres' })
  @MaxLength(128)
  newPassword: string;
}
