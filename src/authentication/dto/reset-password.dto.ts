import { IsEmail, IsString, Length, Matches, MinLength } from 'class-validator';

export class ResetPasswordDto {
    @IsEmail()
    email: string;

    @IsString()
    @Length(6, 6)
    @Matches(/^\d+$/, { message: 'Code must be numeric' })
    code: string;

    @IsString()
    @MinLength(8)
    password: string;
}