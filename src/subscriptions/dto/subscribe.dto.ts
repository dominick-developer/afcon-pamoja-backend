import { IsUUID } from 'class-validator';
export class SubscribeDto {
  @IsUUID() businessId: string;
  @IsUUID() planId: string;
}
