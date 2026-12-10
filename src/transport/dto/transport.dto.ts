import { IsInt, IsOptional, IsString, IsUUID, Min } from 'class-validator';

export class CreateTransportRequestDto {
  @IsUUID() providerId: string;
  @IsString() pickupLocation: string;
  @IsString() destinationLocation: string;
  @IsString() pickupAt: string; // ISO
  @IsInt() @Min(1) passengers: number;
  @IsOptional() @IsString() notes?: string;
}
