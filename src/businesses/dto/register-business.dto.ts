import { IsOptional, IsString, MinLength } from 'class-validator';

export class RegisterBusinessDto {
  @IsString() @MinLength(2) name: string;
  @IsString() countryCode: string;
  @IsOptional() @IsString() registrationNumber?: string;
  @IsOptional() @IsString() description?: string;
  @IsOptional() @IsString() phone?: string;
  @IsOptional() @IsString() email?: string;
}
