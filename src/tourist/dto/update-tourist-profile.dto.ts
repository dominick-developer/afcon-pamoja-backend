import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateTouristProfileDto {
    @IsOptional() @IsString() @MaxLength(100)
    firstName?: string;

    @IsOptional() @IsString() @MaxLength(100)
    middleName?: string;

    @IsOptional() @IsString() @MaxLength(100)
    lastName?: string;

    @IsOptional() @IsDateString()
    dateOfBirth?: string;

    @IsOptional() @IsString()
    gender?: string;

    @IsOptional() @IsString() @MaxLength(2)
    nationality?: string;

    @IsOptional() @IsString() @MaxLength(2)
    countryOfResidence?: string;

    @IsOptional() @IsString()
    profilePhoto?: string;

    @IsOptional() @IsString()
    preferredLanguage?: string;
}