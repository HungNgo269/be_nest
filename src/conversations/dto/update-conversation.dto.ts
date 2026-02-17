import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';

export class UpdateConversationDto {
  @IsOptional()
  @IsString()
  @MaxLength(120)
  @ApiPropertyOptional({
    example: 'New group name',
    description: 'Updated group name',
  })
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  @ApiPropertyOptional({
    example: 'private/conversations/group-123/new-avatar.png',
    description: 'Updated group avatar url or storage key',
  })
  avatarUrl?: string;
}
