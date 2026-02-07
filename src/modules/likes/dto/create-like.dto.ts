import { IsNotEmpty, IsString } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';

export class CreateLikeDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'user-id-uuid', description: 'ID of the user' })
  userId: string;

  @IsString()
  @IsNotEmpty()
  @ApiProperty({ example: 'post-id-uuid', description: 'ID of the post' })
  postId: string;
}
