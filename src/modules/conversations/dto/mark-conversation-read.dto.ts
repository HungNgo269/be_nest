import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString } from 'class-validator';

export class MarkConversationReadDto {
  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    example: 'cm4xqf1f10000h3fdbm4w5xq2',
    description: 'Last read message id',
  })
  lastReadMessageId?: string;
}
