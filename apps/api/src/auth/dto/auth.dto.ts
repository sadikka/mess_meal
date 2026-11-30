import { IsEmail, IsOptional, IsString, MinLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @ApiProperty({ example: 'Md. Elias Ahmed' })
  @IsString()
  @MinLength(2)
  fullName!: string;

  @ApiProperty({ example: 'মোঃ ইলিয়াস আহমেদ', required: false })
  @IsOptional()
  @IsString()
  fullNameBn?: string;

  @ApiProperty({ example: 'elias@example.bd' })
  @IsEmail()
  email!: string;

  @ApiProperty({ example: '+8801711223344' })
  @IsString()
  @MinLength(10)
  phone!: string;

  @ApiProperty({ example: 'StrongPass@123' })
  @IsString()
  @MinLength(6)
  password!: string;
}

export class LoginDto {
  @ApiProperty({ example: 'tanvir@satata-mess.bd' })
  @IsString()
  identifier!: string; // email or phone

  @ApiProperty({ example: 'SmartMess@2026' })
  @IsString()
  @MinLength(6)
  password!: string;
}

export class RefreshTokenDto {
  @ApiProperty()
  @IsString()
  refreshToken!: string;
}

export class ForgotPasswordDto {
  @ApiProperty({ example: 'tanvir@satata-mess.bd' })
  @IsString()
  identifier!: string;
}

export class ResetPasswordDto {
  @ApiProperty()
  @IsString()
  identifier!: string;

  @ApiProperty()
  @IsString()
  otpCode!: string;

  @ApiProperty()
  @IsString()
  @MinLength(6)
  newPassword!: string;
}
