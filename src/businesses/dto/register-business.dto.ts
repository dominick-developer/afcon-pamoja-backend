import {
  IsEmail,
  IsEnum,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  IsUrl,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';

export enum ProviderTypeDto {
  ACCOMMODATION = 'ACCOMMODATION',
  TOURISM = 'TOURISM',
  TOUR_GUIDE = 'TOUR_GUIDE',
  TRANSPORT = 'TRANSPORT',
  CAR_RENTAL = 'CAR_RENTAL',
  TRAVEL_AGENCY = 'TRAVEL_AGENCY',
  EVENT_ORGANIZER = 'EVENT_ORGANIZER',
  OTHER = 'OTHER',
}

export class RegisterBusinessDto {
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  registrationNumber?: string;

  @IsString()
  @MinLength(2)
  @MaxLength(2)
  countryCode: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @Matches(/^\+[1-9]\d{6,14}$/)
  phone?: string;

  @IsOptional()
  @IsEmail()
  email?: string;

  @IsOptional()
  @IsEnum(ProviderTypeDto)
  providerType?: ProviderTypeDto;

  @IsOptional()
  @IsString({ each: true })
  categoryIds?: string[];
}

export class UpdateBusinessDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  registrationNumber?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  description?: string;

  @IsOptional()
  @IsUrl()
  logoUrl?: string;

  @IsOptional()
  @IsUrl()
  coverUrl?: string;

  @IsOptional()
  @IsString({ each: true })
  categoryIds?: string[];

  @IsOptional()
  @IsInt()
  @Min(1900)
  @Max(new Date().getFullYear())
  yearEstablished?: number;

  @IsOptional()
  @IsEnum(ProviderTypeDto)
  providerType?: ProviderTypeDto;

  @IsOptional()
  @IsObject()
  providerDetails?: Record<string, unknown>;

  @IsOptional()
  location?: {
    countryId: string;
    cityId?: string;
    address: string;
    latitude?: number;
    longitude?: number;
  };

  @IsOptional()
  contact?: {
    phone?: string;
    email?: string;
    website?: string;
    whatsapp?: string;
  };

  @IsOptional()
  hours?: Array<{
    dayOfWeek: number;
    openingTime: string;
    closingTime: string;
  }>;

  @IsOptional()
  coverageAreas?: string[];
}