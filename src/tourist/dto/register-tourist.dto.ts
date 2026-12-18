import {
  IsArray,
  IsDateString,
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  MinLength,
} from 'class-validator';

export class RegisterTouristDto {
  @IsEmail()
  email: string;

  @IsOptional()
  @Matches(/^\+[1-9]\d{6,14}$/, { message: 'Phone must be E.164 (+255...)' })
  phone?: string;

  @IsString()
  @MinLength(8)
  password: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  firstName: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  middleName?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(100)
  lastName: string;

  @IsOptional()
  @IsDateString()
  dateOfBirth?: string;

  @IsOptional()
  @IsString()
  gender?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2)
  nationality?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2)
  countryOfResidence?: string;

  @IsOptional()
  @IsString()
  preferredLanguage?: string;

  // Travel interests (optional)
  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  countriesOfInterest?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  travelPurposes?: string[];

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  travelExperiences?: string[];
}