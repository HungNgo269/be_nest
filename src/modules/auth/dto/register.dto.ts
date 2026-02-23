import {
  IsEmail,
  IsEnum,
  IsNotEmpty,
  IsString,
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
}
