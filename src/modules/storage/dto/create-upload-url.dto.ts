import { ApiProperty } from '@nestjs/swagger';
import { IsMimeType, IsNotEmpty, IsString, MaxLength } from 'class-validator';

export class CreateUploadUrlDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @IsMimeType()
  @ApiProperty({
    example: 'image/jpeg',
    description: 'MIME type of the file to upload',
  })
  contentType: string;
}
