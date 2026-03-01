import { ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';
import { CreateMessageDto } from './create-message.dto';

export class UpdateMessageDto extends PartialType(CreateMessageDto) {
  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    example: 'cm4xqf1f10000h3fdbm4w5xq2',
    description: 'Message id this message replies to. Omit to keep current.',
  })
  replyToId?: string;
}
