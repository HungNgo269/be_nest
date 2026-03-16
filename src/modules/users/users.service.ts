import { Injectable, NotFoundException } from '@nestjs/common';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { DatabaseService } from 'src/database/database.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { UpdateMyProfileDto } from './dto/update-my-profile.dto';
import { Gender, User } from '@prisma/client';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import {
  UserProfileFeedParams,
  UserProfileFeedResponse,
} from './interface/user.apiInterface';
import { ProfileTimelineItem } from './interface/user.interface';
import { StorageService } from '../storage/storage.service';
import { SearchSyncService } from '../search-sync/search-sync.service';

@Injectable()
export class UsersService {
  constructor(
    private readonly database: DatabaseService,
    private readonly snowflake: SnowflakeService,
    private readonly storageService: StorageService,
    private readonly searchSyncService: SearchSyncService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(UsersService.name);
  }

  async create(userDto: CreateUserDto): Promise<User> {
    const id = this.snowflake.generate().toString();
    this.logger.log(`Creating user ${id}`);
    const created = await this.database.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          id: id,
          ...userDto,
        },
      });

      await this.searchSyncService.enqueueUserUpsert(tx, {
        id: user.id,
        name: user.name,
        handle: user.handle,
        bio: user.bio,
      });

      return user;
    });
    return created;
  }

  findAll(genderInput?: string) {
    const gender = genderInput?.toUpperCase() as Gender | undefined;

    return this.database.user.findMany({
      where: gender ? { gender } : undefined,
    });
  }

  async findOne(id: string) {
    this.logger.log(`Finding user ${id}`);
    const user = await this.database.user.findFirst({
      where: {
        OR: [{ id }, { handle: id }],
      },
    });
    if (!user) {
      this.logger.warn(`User not found: ${id}`);
      throw new NotFoundException('User not found');
    }
    return user;
  }

  async update(id: string, updatedUser: UpdateUserDto) {
    this.logger.log(`Updating user ${id}`);
    try {
      return await this.database.$transaction(async (tx) => {
        const updated = await tx.user.update({
          where: { id },
          data: updatedUser,
        });

        await this.searchSyncService.enqueueUserUpsert(tx, {
          id: updated.id,
          name: updated.name,
          handle: updated.handle,
          bio: updated.bio,
        });

        return updated;
      });
    } catch {
      this.logger.warn(`User not found: ${id}`);
      throw new NotFoundException('User not found');
    }
  }

  async updateProfileInfo(id: string, profile: UpdateMyProfileDto) {
    this.logger.log(`Updating user profile info ${id}`);

    const payload: UpdateUserDto = {};
    if (typeof profile.name === 'string') {
      payload.name = profile.name.trim();
    }
    if (typeof profile.email === 'string') {
      payload.email = profile.email.trim();
    }
    if (typeof profile.gender === 'string') {
      payload.gender = profile.gender;
    }
    if (typeof profile.bio === 'string') {
      payload.bio = profile.bio.trim();
    }

    return this.update(id, payload);
  }

  async updateAvatar(id: string, avatar: { buffer: Buffer; mimetype: string }) {
    this.logger.log(`Updating user avatar ${id}`);

    const avatarUrl = await this.storageService.uploadPublicFile({
      buffer: avatar.buffer,
      mimetype: avatar.mimetype,
    });

    return this.update(id, { avatarUrl });
  }

  async deleteAvatar(id: string) {
    this.logger.log(`Deleting user avatar ${id}`);
    try {
      return await this.database.$transaction(async (tx) => {
        const updated = await tx.user.update({
          where: { id },
          data: { avatarUrl: null },
        });

        await this.searchSyncService.enqueueUserUpsert(tx, {
          id: updated.id,
          name: updated.name,
          handle: updated.handle,
          bio: updated.bio,
        });

        return updated;
      });
    } catch {
      this.logger.warn(`User not found: ${id}`);
      throw new NotFoundException('User not found');
    }
  }

  async delete(id: string) {
    this.logger.log(`Deleting user ${id}`);
    try {
      return await this.database.$transaction(async (tx) => {
        const deleted = await tx.user.delete({ where: { id } });
        await this.searchSyncService.enqueueUserDelete(tx, id);
        return deleted;
      });
    } catch {
      this.logger.warn(`User not found: ${id}`);
      throw new NotFoundException('User not found');
    }
  }

  async findProfileWithPosts(
    userId: string,
    params?: UserProfileFeedParams,
  ): Promise<UserProfileFeedResponse> {
    const page = Math.max(1, Math.floor(params?.page ?? 1));
    const limit = Math.min(20, Math.max(1, Math.floor(params?.limit ?? 5)));

    const user = await this.database.user.findFirst({
      where: {
        OR: [{ id: userId }, { handle: userId }],
      },
      select: {
        id: true,
        handle: true,
        name: true,
        email: true,
        gender: true,
        avatarUrl: true,
        bio: true,
        _count: {
          select: { followers: true, following: true },
        },
      },
    });

    if (!user) {
      this.logger.warn(`User not found: ${userId}`);
      throw new NotFoundException('User not found');
    }

    const skip = (page - 1) * limit;

    const [posts, shares] = await this.database.$transaction([
      this.database.post.findMany({
        where: { authorId: user.id },
        orderBy: { createdAt: 'desc' },
        include: {
          author: {
            select: {
              id: true,
              handle: true,
              name: true,
              email: true,
              avatarUrl: true,
            },
          },
          _count: {
            select: { likes: true, comments: true, shares: true },
          },
        },
      }),
      this.database.share.findMany({
        where: { userId: user.id },
        orderBy: { createdAt: 'desc' },
        include: {
          post: {
            include: {
              author: {
                select: {
                  id: true,
                  handle: true,
                  name: true,
                  email: true,
                  avatarUrl: true,
                },
              },
              _count: {
                select: { likes: true, comments: true, shares: true },
              },
            },
          },
        },
      }),
    ]);

    const mappedPosts: ProfileTimelineItem[] = posts.map((post) => ({
      id: post.id,
      content: post.content,
      mediaUrls: post.mediaUrls,
      createdAt: post.createdAt,
      author: post.author,
      commentsCount: post._count.comments,
      likesCount: post._count.likes,
      sharesCount: post._count.shares,
      targetPostId: post.id,
      sortAt: post.createdAt,
    }));

    const mappedShares: ProfileTimelineItem[] = shares.map((share) => ({
      id: share.id,
      sourcePostId: share.post.id,
      content: share.post.content,
      mediaUrls: share.post.mediaUrls,
      createdAt: share.createdAt,
      sharedAt: share.createdAt,
      sharedBy: {
        id: user.id,
        handle: user.handle,
        name: user.name,
        email: user.email,
        avatarUrl: user.avatarUrl,
      },
      author: share.post.author,
      commentsCount: share.post._count.comments,
      likesCount: share.post._count.likes,
      sharesCount: share.post._count.shares,
      targetPostId: share.post.id,
      sortAt: share.createdAt,
    }));

    const timeline = [...mappedPosts, ...mappedShares].sort(
      (a, b) => b.sortAt.getTime() - a.sortAt.getTime(),
    );
    const totalPosts = timeline.length;
    const paginatedItems = timeline.slice(skip, skip + limit);

    const likedByMeByPostId = new Set<string>();
    if (params?.viewerId && paginatedItems.length > 0) {
      const likes = await this.database.like.findMany({
        where: {
          userId: params.viewerId,
          postId: { in: paginatedItems.map((post) => post.targetPostId) },
        },
        select: {
          postId: true,
        },
      });
      for (const like of likes) {
        likedByMeByPostId.add(like.postId);
      }
    }

    let isFollowing = false;
    if (params?.viewerId && params.viewerId !== user.id) {
      const followRecord = await this.database.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: params.viewerId,
            followingId: user.id,
          },
        },
      });
      if (followRecord) {
        isFollowing = true;
      }
    }

    let friendshipStatus:
      | 'NONE'
      | 'PENDING_SENT'
      | 'PENDING_RECEIVED'
      | 'ACCEPTED' = 'NONE';
    if (params?.viewerId && params.viewerId !== user.id) {
      const friendship = await this.database.friendship.findFirst({
        where: {
          OR: [
            { senderId: params.viewerId, receiverId: user.id },
            { senderId: user.id, receiverId: params.viewerId },
          ],
        },
      });
      if (friendship) {
        if (friendship.status === 'ACCEPTED') {
          friendshipStatus = 'ACCEPTED';
        } else if (friendship.status === 'PENDING') {
          friendshipStatus =
            friendship.senderId === params.viewerId
              ? 'PENDING_SENT'
              : 'PENDING_RECEIVED';
        }
      }
    }

    const friendsCount = await this.database.friendship.count({
      where: {
        status: 'ACCEPTED',
        OR: [{ senderId: user.id }, { receiverId: user.id }],
      },
    });

    return {
      user: {
        id: user.id,
        handle: user.handle,
        name: user.name,
        email: user.email,
        gender: user.gender,
        avatarUrl: user.avatarUrl,
        bio: user.bio,
        friendsCount,
        followersCount: user._count?.followers || 0,
        followingCount: user._count?.following || 0,
        isFollowing,
        friendshipStatus,
      },
      posts: paginatedItems.map((post) => ({
        id: post.id,
        sourcePostId: post.sourcePostId,
        content: post.content,
        mediaUrls: post.mediaUrls,
        createdAt: post.createdAt,
        sharedAt: post.sharedAt,
        sharedBy: post.sharedBy,
        author: post.author,
        commentsCount: post.commentsCount,
        likesCount: post.likesCount,
        sharesCount: post.sharesCount,
        likedByMe: likedByMeByPostId.has(post.targetPostId),
      })),
      pagination: {
        page,
        limit,
        hasMore: skip + paginatedItems.length < totalPosts,
        totalPosts,
      },
    };
  }
}
