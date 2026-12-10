import { IsIn, IsOptional, IsString, IsUUID, MaxLength } from 'class-validator';

export class UpdateUserStatusDto {
  @IsString() @IsIn(['ACTIVE', 'SUSPENDED', 'DEACTIVATED', 'PENDING'])
  status: string;
  @IsOptional() @IsString() @MaxLength(500)
  reason?: string;
}

export class VerifyBusinessDto {
  @IsString() @IsIn(['VERIFIED', 'REJECTED'])
  status: string;
  @IsOptional() @IsString() @MaxLength(500)
  notes?: string;
}

export class UpdateSettingDto {
  value: any;
}
