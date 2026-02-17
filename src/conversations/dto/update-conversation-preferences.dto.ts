import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';

export class UpdateConversationPreferencesDto {
  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({
    example: true,
    description: 'Mute notifications for this conversation',
  })
  isMuted?: boolean;

  @IsOptional()
  @IsBoolean()
  @ApiPropertyOptional({
    example: false,
    description: 'Archive this conversation for the current user',
  })
  isArchived?: boolean;
}
