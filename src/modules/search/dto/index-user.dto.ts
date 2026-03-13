import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class IndexUserDto {
  @IsString()
  @ApiProperty({ example: 'user_123', description: 'User id' })
  id: string;

  @IsString()
  @MaxLength(120)
  @ApiProperty({ example: 'John Doe', description: 'Display name' })
  name: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  @ApiPropertyOptional({
    example: 'john.doe',
    description: 'Primary username/handle',
  })
  handle?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  @ApiPropertyOptional({
    example: 'john_doe',
    description: 'Optional username alias',
  })
  username?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @ApiPropertyOptional({
    example: 'I like backend and distributed systems',
    description: 'User bio',
  })
  bio?: string;
}
