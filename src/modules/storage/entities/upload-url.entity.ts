import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class UploadUrlEntity {
  @ApiProperty({
    example: 'https://example.r2.cloudflarestorage.com/...signed...',
  })
  uploadUrl: string;

  @ApiProperty({ example: 'public/7d8ab5d2-4151-490f-a01c-0a8fc0af8326' })
  fileKey: string;

  @ApiPropertyOptional({
    example:
      'https://cdn.example.com/public/7d8ab5d2-4151-490f-a01c-0a8fc0af8326',
  })
  publicUrl?: string;
}
