import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsBoolean, IsOptional, IsString, Max, Min } from 'class-validator';

export class ListConversationsQueryDto {
  @IsOptional()
  @Min(1)
  @Max(100)
  @ApiPropertyOptional({
    example: 20,
    description: 'Number of conversations to return (max 100)',
  })
  limit?: number;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    example: 'cm4xqf1f10000h3fdbm4w5xq2',
    description: 'Conversation id to use as pagination cursor',
  })
  cursor?: string;

  @IsOptional()
  @IsBoolean()
  @Type(() => Boolean)
  @ApiPropertyOptional({
    example: false,
    description: 'Include archived conversations',
  })
  includeArchived?: boolean;
}
