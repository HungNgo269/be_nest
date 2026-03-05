import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  ArrayNotEmpty,
  IsArray,
  IsBoolean,
  IsOptional,
  IsString,
  MaxLength,
} from 'class-validator';

export class CreateConversationDto {
  @IsArray()
  @ArrayNotEmpty()
  @IsString({ each: true })
  @ApiProperty({
    example: ['user-123', 'user-456'],
    description: 'User ids to include in the conversation (excluding self)',
  })
  participantIds!: string[];

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({
    example: false,
    description: 'Whether the conversation is a group chat',
  })
  isGroup?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  @ApiPropertyOptional({
    example: 'Weekend plans',
    description: 'Group name (only for group conversations)',
  })
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @ApiPropertyOptional({
    example: 'private/conversations/group-123/avatar.png',
    description: 'Group avatar url or storage key',
  })
  avatarUrl?: string;
}
