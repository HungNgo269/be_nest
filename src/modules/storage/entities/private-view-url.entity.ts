import { ApiProperty } from '@nestjs/swagger';

export class PrivateViewUrlEntity {
  @ApiProperty({
    example: 'https://example.r2.cloudflarestorage.com/...signed...',
  })
  url: string;
}
