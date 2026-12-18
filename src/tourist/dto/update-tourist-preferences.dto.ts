import {
    IsArray,
    IsBoolean,
    IsInt,
    IsOptional,
    IsString,
    Min,
} from 'class-validator';

export class UpdateTouristPreferencesDto {
    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    accommodationPreferences?: string[];

    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    transportPreferences?: string[];

    @IsOptional()
    @IsInt()
    @Min(0)
    budgetMin?: number;

    @IsOptional()
    @IsInt()
    @Min(0)
    budgetMax?: number;

    @IsOptional()
    @IsString()
    currency?: string;

    @IsOptional()
    @IsString()
    accessibilityRequirements?: string;

    @IsOptional()
    @IsBoolean()
    familyOrGroupTravel?: boolean;
}