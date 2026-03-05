import { ApiProperty } from '@nestjs/swagger';

export class UserListResponseDto {
  @ApiProperty({ example: '1234567890', description: 'User ID' })
  id: string;

  @ApiProperty({
    example: 'john_doe',
    nullable: true,
    description: 'User handle',
  })
  handle: string | null;

  @ApiProperty({ example: 'John Doe', description: 'Display name' })
  name: string;

  @ApiProperty({
    example: 'https://cdn.example.com/avatar.jpg',
    nullable: true,
    description: 'Avatar URL',
  })
  avatarUrl: string | null;

  @ApiProperty({
    example: true,
    description: 'Whether viewer follows this user',
  })
  isFollowing: boolean;
}
