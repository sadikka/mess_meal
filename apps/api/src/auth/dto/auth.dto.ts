import { IsEmail, IsIn, IsOptional, IsString, MinLength, ValidateIf } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export const REGISTRATION_ROLES = [
  'MESS_MANAGER',
  'MEAL_MANAGER',
  'MESS_MEMBER',
  'SUPER_ADMIN',
] as const;
export type RegistrationRole = (typeof REGISTRATION_ROLES)[number];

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

  @ApiPropertyOptional({ enum: REGISTRATION_ROLES, default: 'MESS_MEMBER' })
  @IsOptional()
  @IsIn(REGISTRATION_ROLES)
  role?: RegistrationRole;

  @ApiPropertyOptional({ example: 'Satata Student Mess' })
  @IsOptional()
  @IsString()
  messName?: string;

  @ApiPropertyOptional({ example: 'SATATA2026' })
  @IsOptional()
  @IsString()
  inviteCode?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  adminSecret?: string;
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

export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Md. Tanvir Ahmed' })
  @IsOptional()
  @IsString()
  @MinLength(2)
  fullName?: string;

  @ApiPropertyOptional({ example: 'মোঃ তানভীর আহমেদ', nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  fullNameBn?: string | null;

  @ApiPropertyOptional({ example: '+8801711000002' })
  @IsOptional()
  @IsString()
  @MinLength(10)
  phone?: string;

  @ApiPropertyOptional({ example: '/api/blob?pathname=avatars%2Fuser%2Fphoto.png', nullable: true })
  @IsOptional()
  @ValidateIf((_, value) => value !== null)
  @IsString()
  avatarUrl?: string | null;
}
