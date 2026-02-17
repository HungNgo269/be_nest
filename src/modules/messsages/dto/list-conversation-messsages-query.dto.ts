import { ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, IsOptional, IsString, Max, Min } from 'class-validator';

export class ListConversationMesssagesQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  @ApiPropertyOptional({
    example: 20,
    description: 'Number of messages to return',
    minimum: 1,
    maximum: 100,
  })
  limit?: number;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    example: 'cm4xqf1f10000h3fdbm4w5xq2',
    description: 'Cursor message id for pagination (exclusive)',
  })
  cursor?: string;
}
