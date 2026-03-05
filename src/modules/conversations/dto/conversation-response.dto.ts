import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ConversationParticipantResponseDto {
  @ApiProperty({
    example: 'user-123',
    description: 'Participant user id',
  })
  userId!: string;

  @ApiPropertyOptional({
    example: 'message-123',
    description: 'Last read message id',
    nullable: true,
  })
  lastReadMessageId?: string | null;

  @ApiPropertyOptional({
    example: '2026-03-06T10:15:30.000Z',
    description: 'Last read timestamp',
    nullable: true,
  })
  lastReadAt?: Date | null;

  @ApiProperty({
    example: '2026-03-06T10:00:00.000Z',
    description: 'When user joined the conversation',
  })
  joinedAt!: Date;

  @ApiPropertyOptional({
    example: null,
    description: 'When user left the conversation',
    nullable: true,
  })
  leftAt?: Date | null;
}

export class ConversationMessagePreviewResponseDto {
  @ApiProperty({
    example: 'msg-123',
    description: 'Message id',
  })
  id!: string;

  @ApiProperty({
    example: 'conversation-123',
    description: 'Conversation id',
  })
  conversationId!: string;

  @ApiProperty({
    example: 'user-123',
    description: 'Sender user id',
  })
  senderId!: string;

  @ApiPropertyOptional({
    example: 'Hello there',
    nullable: true,
  })
  content?: string | null;

  @ApiProperty({
    example: ['private/messages/msg-123/image.png'],
    type: [String],
  })
  mediaUrls!: string[];

  @ApiProperty({
    example: 'TEXT',
    description: 'Message type',
  })
  messageType!: string;

  @ApiPropertyOptional({
    example: null,
    nullable: true,
  })
  replyToId?: string | null;

  @ApiProperty({
    example: false,
  })
  isEdited!: boolean;

  @ApiProperty({
    example: false,
  })
  isDeleted!: boolean;

  @ApiProperty({
    example: '2026-03-06T10:15:30.000Z',
  })
  createdAt!: Date;

  @ApiProperty({
    example: '2026-03-06T10:15:30.000Z',
  })
  updatedAt!: Date;
}

export class ConversationListItemResponseDto {
  @ApiProperty({
    example: 'conversation-123',
    description: 'Conversation id',
  })
  id!: string;

  @ApiProperty({
    example: false,
    description: 'Whether this is a group conversation',
  })
  isGroup!: boolean;

  @ApiPropertyOptional({
    example: 'Weekend plans',
    nullable: true,
  })
  name?: string | null;

  @ApiPropertyOptional({
    example: 'private/conversations/group-123/avatar.png',
    nullable: true,
  })
  avatarUrl?: string | null;

  @ApiProperty({
    type: [ConversationParticipantResponseDto],
    description: 'Conversation participants',
  })
  participants!: ConversationParticipantResponseDto[];

  @ApiProperty({
    type: [ConversationMessagePreviewResponseDto],
    description: 'Latest message preview (max 1 item with current query)',
  })
  messages!: ConversationMessagePreviewResponseDto[];

  @ApiProperty({
    example: '2026-03-06T10:00:00.000Z',
  })
  createdAt!: Date;

  @ApiProperty({
    example: '2026-03-06T10:15:30.000Z',
  })
  updatedAt!: Date;
}

export class ConversationDetailResponseDto extends ConversationListItemResponseDto {}

export class ConversationParticipantReadStateResponseDto {
  @ApiProperty({
    example: 'participant-123',
  })
  id!: string;

  @ApiProperty({
    example: 'conversation-123',
  })
  conversationId!: string;

  @ApiProperty({
    example: 'user-123',
  })
  userId!: string;

  @ApiPropertyOptional({
    example: 'msg-123',
    nullable: true,
  })
  lastReadMessageId?: string | null;

  @ApiPropertyOptional({
    example: '2026-03-06T10:15:30.000Z',
    nullable: true,
  })
  lastReadAt?: Date | null;

  @ApiProperty({
    example: '2026-03-06T10:00:00.000Z',
  })
  joinedAt!: Date;

  @ApiPropertyOptional({
    example: null,
    nullable: true,
  })
  leftAt?: Date | null;
}

export class LeaveConversationResponseDto {
  @ApiProperty({
    example: true,
  })
  success!: boolean;
}
