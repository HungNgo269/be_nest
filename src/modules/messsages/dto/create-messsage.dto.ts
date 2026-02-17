import { ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';
import type { MessageType } from '@prisma/client';
import { MESSAGE_TYPE_VALUES } from '../constants/message-type.constants';

export class CreateMesssageDto {
  @IsOptional()
  @IsString()
  @MaxLength(4000)
  @ApiPropertyOptional({
    example: 'Hey, are you free tonight?',
    description: 'Text content of the message',
  })
  content?: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  @ApiPropertyOptional({
    example: ['private/messages/conversation-id/abc123.jpg'],
    description:
      'Private media object keys (or URLs) associated with this message',
  })
  mediaUrls?: string[];

  @IsOptional()
  @IsIn(MESSAGE_TYPE_VALUES)
  @ApiPropertyOptional({
    enum: MESSAGE_TYPE_VALUES,
    example: 'TEXT',
    description: 'Message type',
  })
  messageType?: MessageType;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    example: 'cm4xqf1f10000h3fdbm4w5xq2',
    description: 'Message id this message replies to',
  })
  replyToId?: string;
}
