import {
    IsEnum, IsOptional, IsString, IsUrl, MaxLength, MinLength,
} from 'class-validator';

export enum TeamRepRoleDto {
    OWNER = 'owner',
    EDITOR = 'editor',
    ANALYST = 'analyst',
}

export class ApplyTeamRepDto {
    @IsString() @MinLength(2) @MaxLength(500)
    justification: string;
}

export class SubmitAnnouncementDto {
    @IsString() @MinLength(3) @MaxLength(255)
    title: string;
    @IsString() @MinLength(10) @MaxLength(5000)
    body: string;
    @IsOptional() @IsUrl()
    coverUrl?: string;
}

export class InviteStaffDto {
    @IsString() @MinLength(5) @MaxLength(255)
    email: string;
    @IsEnum(TeamRepRoleDto)
    role: TeamRepRoleDto;
}

export class UpdateStaffRoleDto {
    @IsEnum(TeamRepRoleDto)
    role: TeamRepRoleDto;
}

export class RejectApplicationDto {
    @IsString() @MinLength(3) @MaxLength(500)
    reason: string;
}
