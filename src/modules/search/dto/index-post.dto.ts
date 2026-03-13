import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsOptional, IsString, MaxLength } from 'class-validator';

export class IndexPostDto {
  @IsString()
  @ApiProperty({ example: 'post_123', description: 'Post id' })
  id: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  @ApiPropertyOptional({
    example: 'Announcement',
    description: 'Optional title used for richer search',
  })
  title?: string;

  @IsString()
  @ApiProperty({
    example: 'Hello everyone, this is my first post',
    description: 'Post content',
  })
  content: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({ example: 'user_1', description: 'Author id' })
  authorId?: string;

  @IsOptional()
  @IsDateString()
  @ApiPropertyOptional({
    example: '2026-03-11T11:00:00.000Z',
    description: 'Post created timestamp',
  })
  createdAt?: string;
}
