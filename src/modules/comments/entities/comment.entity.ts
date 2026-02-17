import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class Comment {
  @ApiProperty({ example: '1234567890123456789' })
  id: string;

  @ApiProperty({ example: 'This is a great post!' })
  content: string;

  @ApiProperty({ example: '9876543210987654321' })
  postId: string;

  @ApiProperty({ example: '1122334455667788990' })
  authorId: string;

  @ApiPropertyOptional({ example: '5566778899001122334' })
  parentId: string | null;

  @ApiProperty()
  createdAt: Date;
}
