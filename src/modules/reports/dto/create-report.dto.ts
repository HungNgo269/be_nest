import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, ValidateIf } from 'class-validator';

export class CreateReportDto {
  @ValidateIf((dto: CreateReportDto) => !dto.commentId)
  @IsString()
  @IsNotEmpty()
  @ApiPropertyOptional({
    example: 'post-id-uuid',
    description: 'ID of the reported post',
  })
  postId?: string;

  @ValidateIf((dto: CreateReportDto) => !dto.postId)
  @IsString()
  @IsNotEmpty()
  @ApiPropertyOptional({
    example: 'comment-id-uuid',
    description: 'ID of the reported comment',
  })
  commentId?: string;

  @IsOptional()
  @IsString()
  @ApiPropertyOptional({
    example: 'Spam content',
    description: 'Optional report reason text',
  })
  text?: string;
}
