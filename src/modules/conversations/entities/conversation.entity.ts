import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ConversationParticipantEntity {
  @ApiProperty({
    example: 'user-123',
    description: 'Participant user id',
  })
  userId!: string;

  @ApiPropertyOptional({
    example: '2026-03-05T10:15:30.000Z',
    description: 'Last read message id',
    nullable: true,
  })
  lastReadMessageId?: string | null;

  @ApiPropertyOptional({
    example: '2026-03-05T10:15:30.000Z',
    description: 'Last read timestamp',
    nullable: true,
  })
  lastReadAt?: Date | null;

  @ApiProperty({
    example: '2026-03-05T10:00:00.000Z',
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

export class ConversationEntity {
  @ApiProperty({
    example: 'cm4xqf1f10000h3fdbm4w5xq2',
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
    type: [ConversationParticipantEntity],
    description: 'Current and past participants',
  })
  participants!: ConversationParticipantEntity[];

  @ApiProperty({
    example: '2026-03-05T10:00:00.000Z',
  })
  createdAt!: Date;

  @ApiProperty({
    example: '2026-03-05T10:15:30.000Z',
  })
  updatedAt!: Date;
}
