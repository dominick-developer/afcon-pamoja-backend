import {
    IsArray,
    IsDateString,
    IsOptional,
    IsString,
    MaxLength,
} from 'class-validator';

export class CreateTravelPlanDto {
    @IsString()
    @MaxLength(200)
    planName: string;

    @IsOptional()
    @IsDateString()
    startDate?: string;

    @IsOptional()
    @IsDateString()
    endDate?: string;

    @IsOptional()
    @IsString()
    notes?: string;

    @IsOptional()
    @IsArray()
    @IsString({ each: true })
    destinationIds?: string[];
}

export class UpdateTravelPlanDto {
    @IsOptional() @IsString() @MaxLength(200)
    planName?: string;

    @IsOptional() @IsDateString()
    startDate?: string;

    @IsOptional() @IsDateString()
    endDate?: string;

    @IsOptional() @IsString()
    notes?: string;

    @IsOptional() @IsString()
    travelStatus?: string;
}