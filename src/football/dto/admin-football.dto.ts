import {
    IsEnum, IsInt, IsISO8601, IsNotEmpty, IsOptional,
    IsString, IsUrl, IsUUID, Max, MaxLength, Min, MinLength,
} from 'class-validator';

export enum TeamTypeDto {
    CLUB = 'CLUB',
    NATIONAL = 'NATIONAL',
}

export enum MatchStatusDto {
    SCHEDULED = 'SCHEDULED',
    LIVE = 'LIVE',
    HALFTIME = 'HALFTIME',
    FINISHED = 'FINISHED',
    POSTPONED = 'POSTPONED',
    CANCELLED = 'CANCELLED',
}

export class CreateTeamDto {
    @IsString() @MinLength(2) @MaxLength(150) name: string;
    @IsOptional() @IsString() @MaxLength(3) code?: string;
    @IsOptional() @IsUUID() countryId?: string;
    @IsOptional() @IsUrl() logoUrl?: string;
    @IsEnum(TeamTypeDto) teamType: TeamTypeDto;
    @IsOptional() @IsString() @MaxLength(2000) description?: string;
    @IsOptional() @IsUUID() sourceId?: string;
}

export class UpdateTeamDto {
    @IsOptional() @IsString() @MinLength(2) @MaxLength(150) name?: string;
    @IsOptional() @IsString() @MaxLength(3) code?: string;
    @IsOptional() @IsUUID() countryId?: string;
    @IsOptional() @IsUrl() logoUrl?: string;
    @IsOptional() @IsEnum(TeamTypeDto) teamType?: TeamTypeDto;
    @IsOptional() @IsString() @MaxLength(2000) description?: string;
}

export class VerifyTeamDto {
    @IsEnum(['verified', 'rejected', 'pending'])
    status: 'verified' | 'rejected' | 'pending';
    @IsOptional() @IsString() @MaxLength(500) reason?: string;
}

export class CreateMatchDto {
    @IsUUID() tournamentId: string;
    @IsOptional() @IsUUID() seasonId?: string;
    @IsOptional() @IsUUID() stageId?: string;
    @IsUUID() homeTeamId: string;
    @IsUUID() awayTeamId: string;
    @IsOptional() @IsUUID() venueId?: string;
    @IsISO8601() kickoffAt: string;
    @IsOptional() @IsString() @MaxLength(50) round?: string;
    @IsOptional() @IsString() @MaxLength(200) sourceReference?: string;
    @IsOptional() @IsUUID() sourceId?: string;
}

export class UpdateMatchMetaDto {
    @IsOptional() @IsUUID() venueId?: string;
    @IsOptional() @IsISO8601() kickoffAt?: string;
    @IsOptional() @IsString() @MaxLength(50) round?: string;
    @IsOptional() @IsUUID() stageId?: string;
    @IsOptional() @IsUUID() seasonId?: string;
}

export class UpdateScoreDto {
    @IsInt() @Min(0) @Max(99) homeScore: number;
    @IsInt() @Min(0) @Max(99) awayScore: number;
    @IsOptional() @IsUUID() sourceId?: string;
    @IsOptional() @IsString() @MaxLength(200) sourceReference?: string;
}

export class UpdateMatchStatusDto {
    @IsEnum(MatchStatusDto) status: MatchStatusDto;
    @IsOptional() @IsUUID() sourceId?: string;
    @IsOptional() @IsString() @MaxLength(200) sourceReference?: string;
}

export class CreateMatchEventDto {
    @IsEnum(['GOAL', 'OWN_GOAL', 'YELLOW_CARD', 'RED_CARD', 'SUBSTITUTION', 'PENALTY_MISSED', 'OTHER'])
    eventType: string;
    @IsInt() @Min(1) @Max(130) minute: number;
    @IsUUID() teamId: string;
    @IsOptional() @IsUUID() playerId?: string;
    @IsOptional() @IsString() @MaxLength(150) playerName?: string;
    @IsOptional() @IsString() @MaxLength(1000) detail?: string;
    @IsOptional() @IsString() @MaxLength(200) sourceReference?: string;
    @IsOptional() @IsUUID() sourceId?: string;
}

export class UpdateMatchEventDto {
    @IsOptional() @IsEnum(['GOAL', 'OWN_GOAL', 'YELLOW_CARD', 'RED_CARD', 'SUBSTITUTION', 'PENALTY_MISSED', 'OTHER'])
    eventType?: string;
    @IsOptional() @IsInt() @Min(1) @Max(130) minute?: number;
    @IsOptional() @IsUUID() teamId?: string;
    @IsOptional() @IsUUID() playerId?: string;
    @IsOptional() @IsString() @MaxLength(150) playerName?: string;
    @IsOptional() @IsString() @MaxLength(1000) detail?: string;
}

export class RejectChangeLogDto {
    @IsString() @IsNotEmpty() @MaxLength(500) reason: string;
}