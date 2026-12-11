import {
  IsEmail,
  IsIn,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

export class RegisterDto {
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @Matches(/^\+[1-9]\d{6,14}$/, { message: 'Phone must be E.164 (+255...)' })
  phone?: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsString()
  @MinLength(2)
  fullName: string;

  @IsString()
  countryCode: string; // TZ, KE, UG

  @IsOptional()
  @IsIn(['FAN', 'BUSINESS', 'PROVIDER'])
  accountType?: 'FAN' | 'BUSINESS' | 'PROVIDER' = 'FAN';
}