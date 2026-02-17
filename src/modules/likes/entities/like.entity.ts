import { ApiProperty } from '@nestjs/swagger';

export class Like {
  @ApiProperty({ example: '1234567890123456789' })
  id: string;

  @ApiProperty({ example: '9876543210987654321' })
  userId: string;

  @ApiProperty({ example: '1122334455667788990' })
  postId: string;

  @ApiProperty()
  createdAt: Date;
}
