import { IsBoolean, IsObject, IsOptional } from 'class-validator';

export class UpdateNotificationPreferencesDto {
    @IsOptional() @IsBoolean() MATCH_REMINDER?: boolean;
    @IsOptional() @IsBoolean() MATCH_GOAL?: boolean;
    @IsOptional() @IsBoolean() MATCH_FINISHED?: boolean;
    @IsOptional() @IsBoolean() COMMUNITY?: boolean;
    @IsOptional() @IsBoolean() NEWS?: boolean;
}