import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { MessageType } from '@prisma/client';
import { MESSAGE_TYPE_VALUES } from '../constants/message-type.constants';

export class Messsage {
  @ApiProperty({ example: '1234567890123456789' })
  id: string;

  @ApiProperty({ example: '9876543210987654321' })
  conversationId: string;

  @ApiProperty({ example: '123456789012345678' })
  senderId: string;

  @ApiPropertyOptional({ example: 'Hello' })
  content: string | null;

  @ApiProperty({
    example: ['private/messages/9876543210987654321/file-1.jpg'],
    type: [String],
  })
  mediaUrls: string[];

  @ApiProperty({ enum: MESSAGE_TYPE_VALUES, example: 'TEXT' })
  messageType: MessageType;

  @ApiPropertyOptional({ example: '1122334455667788990' })
  replyToId: string | null;

  @ApiProperty({ example: false })
  isEdited: boolean;

  @ApiProperty({ example: false })
  isDeleted: boolean;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}
