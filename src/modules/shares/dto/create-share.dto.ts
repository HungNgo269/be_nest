import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class CreateShareDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    example: 'post-id-uuid',
    description: 'ID of the post to share',
  })
  postId: string;
}
