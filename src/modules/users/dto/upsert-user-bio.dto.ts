import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class UpsertUserBioDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  @ApiProperty({
    example: 'I am a full-stack developer who loves NestJS and Next.js.',
    description: 'User biography',
    maxLength: 500,
  })
  bio: string;
}
