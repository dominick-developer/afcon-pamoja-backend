import { IsString, Length, Matches } from 'class-validator';

export class VerifyOtpDto {
  @IsString()
  @Length(4, 8)
  @Matches(/^\d+$/, { message: 'Code must be numeric' })
  code: string;
}