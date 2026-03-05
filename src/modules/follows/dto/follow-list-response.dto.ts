import { ApiProperty } from '@nestjs/swagger';

export class FollowListResponseDto {
  @ApiProperty({ example: '1234567890', description: 'User ID' })
  id: string;

  @ApiProperty({
    example: 'john_doe',
    description: 'User handle',
    nullable: true,
  })
  handle: string | null;

  @ApiProperty({ example: 'John Doe', description: 'Display name' })
  name: string;

  @ApiProperty({
    example: 'https://cdn.example.com/avatar.jpg',
    nullable: true,
  })
  avatarUrl: string | null;

  @ApiProperty({
    example: true,
    description: 'Whether the viewer is following this user',
  })
  isFollowing: boolean;
}
