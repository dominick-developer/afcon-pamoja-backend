import { IsInt, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class CreateBookingDto {
  @IsUUID() unitId: string;
  @IsString() startDate: string; // YYYY-MM-DD
  @IsString() endDate: string;
  @IsInt() @Min(1) guests: number;
  @IsOptional() @IsString() guestName?: string;
  @IsOptional() @IsString() guestPhone?: string;
  @IsOptional() @IsString() notes?: string;
}
