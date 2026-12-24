import { IsBoolean, IsEnum, IsOptional, IsString, IsUrl, MaxLength, MinLength } from 'class-validator';

export enum SourceTypeDto {
    OFFICIAL_LEAGUE = 'official_league',
    CLUB = 'club',
    FEDERATION = 'federation',
    MEDIA = 'media',
    ORGANIZER = 'organizer',
    OTHER = 'other',
}

export class CreateDataSourceDto {
    @IsString() @MinLength(2) @MaxLength(150) name: string;
    @IsEnum(SourceTypeDto) sourceType: SourceTypeDto;
    @IsOptional() @IsUrl() url?: string;
    @IsOptional() @IsString() @MaxLength(2000) reliabilityNotes?: string;
}

export class UpdateDataSourceDto {
    @IsOptional() @IsString() @MinLength(2) @MaxLength(150) name?: string;
    @IsOptional() @IsEnum(SourceTypeDto) sourceType?: SourceTypeDto;
    @IsOptional() @IsUrl() url?: string;
    @IsOptional() @IsString() @MaxLength(2000) reliabilityNotes?: string;
    @IsOptional() @IsBoolean() isActive?: boolean;
}