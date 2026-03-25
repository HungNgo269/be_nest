import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsString,
  Length,
  MinLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class RegisterDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'John Doe', description: 'User full name' })
  name: string;
  @IsEmail()
  @ApiProperty({ example: 'user@example.com', description: 'User email' })
  email: string;
  @IsEnum(['MALE', 'FEMALE'], {
    message: 'Gender not valid',
  })
  @ApiProperty({
    enum: ['MALE', 'FEMALE'],
    example: 'MALE',
    description: 'User gender',
  })
  gender: 'MALE' | 'FEMALE';
  @IsString()
  @MinLength(6, { message: 'Password length at least 6 characters' })
  @ApiProperty({
    example: 'password123',
    description: 'User password',
    minLength: 6,
  })
  password: string;

  @IsString()
  @Length(6, 6, { message: 'Verification code must be 6 characters' })
  @ApiProperty({
    example: '123456',
    description: 'Email verification code sent before registration',
    minLength: 6,
    maxLength: 6,
  })
  emailVerificationCode: string;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    example: 'jwt-verification-token',
    description: 'Short-lived verification token returned by request-code API',
  })
  emailVerificationToken: string;
}
