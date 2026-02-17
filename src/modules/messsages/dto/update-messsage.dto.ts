import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { CreateMesssageDto } from './create-messsage.dto';

export class UpdateMesssageDto extends PartialType(CreateMesssageDto) {
  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    example: 'cm4xqf1f10000h3fdbm4w5xq2',
    description: 'Message id this message replies to. Omit to keep current.',
  })
  replyToId?: string;
}
