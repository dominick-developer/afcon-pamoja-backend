import {
  ArrayMaxSize, IsArray, IsEnum, IsOptional, IsString,
  IsUrl, MaxLength, MinLength,
} from 'class-validator';

export enum NewsCategoryDto {
  FOOTBALL = 'football',
  COMMUNITY = 'community',
  BUSINESS = 'business',
  EVENT = 'event',
  GENERAL = 'general',
}

// ─────── Partner DTOs ───────

export class CreatePartnerDto {
  @IsString() @MinLength(2) @MaxLength(150) name: string;
  @IsOptional() @IsString() @MaxLength(100) slug?: string;
  @IsOptional() @IsUrl() logoUrl?: string;
  @IsOptional() @IsUrl() websiteUrl?: string;
  @IsOptional() @IsString() @MaxLength(255) contactEmail?: string;
  @IsOptional() @IsString() @MaxLength(150) contractRef?: string;
}

export class UpdatePartnerDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(150) name?: string;
  @IsOptional() @IsUrl() logoUrl?: string;
  @IsOptional() @IsUrl() websiteUrl?: string;
  @IsOptional() @IsString() @MaxLength(255) contactEmail?: string;
  @IsOptional() @IsEnum(['pending', 'active', 'suspended']) status?: string;
  @IsOptional() @IsString() @MaxLength(150) contractRef?: string;
}

// ─────── Article DTOs ───────

export class SubmitArticleDto {
  @IsString() @MinLength(5) @MaxLength(255) title: string;
  @IsOptional() @IsString() @MaxLength(2000) summary?: string;
  @IsString() @MinLength(20) body: string;
  @IsOptional() @IsUrl() coverUrl?: string;
  @IsOptional() @IsEnum(NewsCategoryDto) category?: NewsCategoryDto;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @IsString({ each: true }) tags?: string[];
  @IsOptional() @IsUrl() sourceUrl?: string;
}

export class AdminCreateArticleDto extends SubmitArticleDto {
  @IsOptional() @IsString() @MaxLength(255) attribution?: string;
  @IsOptional() @IsString() @MaxLength(255) slug?: string;
}

export class UpdateArticleDto {
  @IsOptional() @IsString() @MinLength(5) @MaxLength(255) title?: string;
  @IsOptional() @IsString() @MaxLength(2000) summary?: string;
  @IsOptional() @IsString() @MinLength(20) body?: string;
  @IsOptional() @IsUrl() coverUrl?: string;
  @IsOptional() @IsEnum(NewsCategoryDto) category?: NewsCategoryDto;
  @IsOptional() @IsArray() @ArrayMaxSize(10) @IsString({ each: true }) tags?: string[];
  @IsOptional() @IsUrl() sourceUrl?: string;
}

export class RejectArticleDto {
  @IsString() @MinLength(3) @MaxLength(500) reason: string;
}