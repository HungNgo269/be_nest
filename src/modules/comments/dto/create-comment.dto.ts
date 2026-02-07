import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateCommentDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'This is a comment', description: 'Content of the comment' })
  content: string;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'post-id-uuid', description: 'ID of the post' })
  postId: string;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'author-id-uuid', description: 'ID of the author' })
  authorId: string;
}
