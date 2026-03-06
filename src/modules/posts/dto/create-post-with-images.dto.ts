import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

export class CreatePostWithImagesDto {
  @IsString()
  @IsNotEmpty()
  @ApiProperty({
    example: 'Weekend trip with friends',
    description: 'The content of the post',
  })
  content: string;
}
