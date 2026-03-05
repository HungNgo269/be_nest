import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../../database/database.service';
import { UserListResponseDto } from '../users/dto/user-list.dto';

@Injectable()
export class FriendsService {
  constructor(private readonly database: DatabaseService) {}

  async getFriends(userId: string, viewerId?: string): Promise<UserListResponseDto[]> {
    const friendships = await this.database.friendship.findMany({
      where: {
        status: 'ACCEPTED',
        OR: [{ senderId: userId }, { receiverId: userId }],
      },
      include: {
        sender: {
          select: { id: true, handle: true, name: true, avatarUrl: true },
        },
        receiver: {
          select: { id: true, handle: true, name: true, avatarUrl: true },
        },
      },
      orderBy: { createdAt: 'desc' },
    });

    const friendIds = friendships.map((f) =>
      f.senderId === userId ? f.receiverId : f.senderId,
    );

    const viewerFollowsList = viewerId
      ? await this.database.follow.findMany({
          where: {
            followerId: viewerId,
            followingId: { in: friendIds },
          },
        })
      : [];

    const followingSet = new Set(viewerFollowsList.map((f) => f.followingId));

    return friendships.map((f) => {
      const friend = f.senderId === userId ? f.receiver : f.sender;
      return {
        id: friend.id,
        handle: friend.handle,
        name: friend.name,
        avatarUrl: friend.avatarUrl,
        isFollowing: followingSet.has(friend.id),
      };
    });
  }
}
