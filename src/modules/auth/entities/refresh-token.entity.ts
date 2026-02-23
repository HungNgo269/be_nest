import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RefreshToken {
  @ApiProperty({ example: '1234567890123456789' })
  id: string;

  @ApiProperty({ example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...' })
  token: string;

  @ApiProperty({ example: '9876543210987654321' })
  userId: string;

  @ApiProperty()
  expiresAt: Date;

  @ApiProperty()
  createdAt: Date;

  @ApiPropertyOptional({
    example: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)...',
  })
  deviceInfo: string | null;
}
