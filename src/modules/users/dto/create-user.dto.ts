import { IsEmail, IsEnum, IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateUserDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'John Doe', description: 'User name' })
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
  @IsNotEmpty()
  @ApiProperty({ example: 'password123', description: 'User password' })
  password: string;
}
