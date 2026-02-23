import { IsArray, IsNotEmpty, IsOptional, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreatePostDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    example: 'This is a post content',
    description: 'The content of the post',
  })
  content: string;

  @IsArray()
  @IsString({ each: true })
  @IsOptional()
  @ApiProperty({
    example: ['http://example.com/image.jpg'],
    description: 'List of media URLs',
    required: false,
  })
  mediaUrls?: string[];

  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    example: 'author-id-uuid',
    description: 'The ID of the author',
  })
  authorId: string;
}
