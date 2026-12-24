import {
    ArrayMaxSize, ArrayMinSize, IsArray, IsOptional,
    IsString, IsUUID, MaxLength, MinLength,
} from 'class-validator';

export class FanRegistrationDto {
    @IsString() @MinLength(2) @MaxLength(2)
    countryCode: string;

    @IsArray() @ArrayMinSize(1) @ArrayMaxSize(20)
    @IsUUID('4', { each: true })
    teamIds: string[];

    @IsOptional() @IsString() @MinLength(2) @MaxLength(150)
    displayName?: string;

    @IsOptional() @IsArray() @ArrayMaxSize(20)
    @IsString({ each: true })
    interests?: string[];
}