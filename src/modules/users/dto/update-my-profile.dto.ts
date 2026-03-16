import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateMyProfileDto {
  @IsString()
  @IsOptional()
  @MaxLength(100)
  @ApiPropertyOptional({ example: 'John Doe', description: 'User name' })
  name?: string;

  @IsEmail()
  @IsOptional()
  @ApiPropertyOptional({
    example: 'user@example.com',
    description: 'User email',
  })
  email?: string;

  @IsEnum(['MALE', 'FEMALE'], {
    message: 'Gender not valid',
  })
  @IsOptional()
  @ApiPropertyOptional({
    enum: ['MALE', 'FEMALE'],
    example: 'MALE',
    description: 'User gender',
  })
  gender?: 'MALE' | 'FEMALE';

  @IsString()
  @IsOptional()
  @MaxLength(500)
  @ApiPropertyOptional({
    example: 'I like books and coffee.',
    description: 'User bio',
  })
  bio?: string;
}
