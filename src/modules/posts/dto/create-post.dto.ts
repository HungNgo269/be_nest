import {
  IsArray,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreatePostDto {
  @IsOptional()
  @IsString()
  @MaxLength(240)
  @ApiProperty({
    example: 'This is a post content',
    description: 'The content of the post',
    required: false,
  })
  content?: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  @ApiProperty({
    example: ['http://example.com/image.jpg'],
    description: 'List of media URLs',
    required: false,
  })
  mediaUrls?: string[];
}
