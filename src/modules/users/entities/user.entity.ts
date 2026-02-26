import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import type { Gender } from '@prisma/client';

export class User {
  @ApiProperty({ example: '1234567890123456789' })
  id: string;

  @ApiProperty({ example: 'John Doe' })
  name: string;

  @ApiPropertyOptional({ example: 'john.doe' })
  handle: string | null;

  @ApiProperty({ example: 'user@example.com' })
  email: string;

  @ApiProperty({ example: 'hashedPassword123' })
  password: string;

  @ApiPropertyOptional({ example: 'Software developer and tech enthusiast' })
  bio: string | null;

  @ApiProperty({ enum: ['MALE', 'FEMALE', 'OTHER'], example: 'MALE' })
  gender: Gender;

  @ApiPropertyOptional({ example: 'https://example.com/avatar.jpg' })
  avatarUrl: string | null;

  @ApiPropertyOptional({ example: 10.762622 })
  latitude: number | null;

  @ApiPropertyOptional({ example: 106.660172 })
  longitude: number | null;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}
