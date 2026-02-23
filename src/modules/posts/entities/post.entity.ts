import { ApiProperty } from '@nestjs/swagger';

export class Post {
  @ApiProperty({ example: '1234567890123456789' })
  id: string;

  @ApiProperty({ example: 'This is a post content about my day!' })
  content: string;

  @ApiProperty({
    example: [
      'https://example.com/image1.jpg',
      'https://example.com/image2.jpg',
    ],
    type: [String],
  })
  mediaUrls: string[];

  @ApiProperty({ example: 42 })
  likesCount: number;

  @ApiProperty({ example: '9876543210987654321' })
  authorId: string;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty()
  updatedAt: Date;
}
