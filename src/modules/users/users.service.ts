import { Injectable, NotFoundException } from '@nestjs/common';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { DatabaseService } from 'src/database/database.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { Gender, User } from '@prisma/client';
import { MyLoggerService } from 'src/my-logger/my-logger.service';

export type UserProfileFeedParams = {
  page?: number;
  limit?: number;
  viewerId?: string;
};

export type UserProfileFeedResponse = {
  user: {
    id: string;
    handle: string | null;
    name: string;
    email: string;
    gender: string;
    avatarUrl: string | null;
  };
  posts: Array<{
    id: string;
    content: string;
    mediaUrls: string[];
    createdAt: Date;
    author: {
      id: string;
      name: string;
      email: string;
    };
    comments: Array<{
      id: string;
      content: string;
      createdAt: Date;
      author: {
        id: string;
        name: string;
        email: string;
      };
    }>;
    likesCount: number;
    likedByMe: boolean;
  }>;
  pagination: {
    page: number;
    limit: number;
    hasMore: boolean;
    totalPosts: number;
  };
};

@Injectable()
export class UsersService {
  constructor(
    private readonly database: DatabaseService,
    private readonly snowflake: SnowflakeService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(UsersService.name);
  }

  async create(userDto: CreateUserDto): Promise<User> {
    const id = this.snowflake.generate().toString();
    this.logger.log(`Creating user ${id}`);

    return this.database.user.create({
      data: {
        id: id,
        ...userDto,
      },
    });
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
      return await this.database.user.update({
        where: { id },
        data: updatedUser,
      });
    } catch {
      this.logger.warn(`User not found: ${id}`);
      throw new NotFoundException('User not found');
    }
  }

  async delete(id: string) {
    this.logger.log(`Deleting user ${id}`);
    try {
      return await this.database.user.delete({ where: { id } });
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
      },
    });

    if (!user) {
      this.logger.warn(`User not found: ${userId}`);
      throw new NotFoundException('User not found');
    }

    const skip = (page - 1) * limit;
    const [posts, totalPosts] = await this.database.$transaction([
      this.database.post.findMany({
        where: { authorId: userId },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
        include: {
          author: {
            select: {
              id: true,
              handle: true,
              name: true,
              email: true,
            },
          },
          comments: {
            orderBy: { createdAt: 'asc' },
            include: {
              author: {
                select: {
                  id: true,
                  handle: true,
                  name: true,
                  email: true,
                },
              },
            },
          },
          _count: {
            select: {
              likes: true,
            },
          },
        },
      }),
      this.database.post.count({
        where: { authorId: userId },
      }),
    ]);

    const likedByMeByPostId = new Set<string>();
    if (params?.viewerId && posts.length > 0) {
      const likes = await this.database.like.findMany({
        where: {
          userId: params.viewerId,
          postId: { in: posts.map((post) => post.id) },
        },
        select: {
          postId: true,
        },
      });
      for (const like of likes) {
        likedByMeByPostId.add(like.postId);
      }
    }

    return {
      user: {
        id: user.id,
        handle: user.handle,
        name: user.name,
        email: user.email,
        gender: user.gender,
        avatarUrl: user.avatarUrl,
      },
      posts: posts.map((post) => ({
        id: post.id,
        content: post.content,
        mediaUrls: post.mediaUrls,
        createdAt: post.createdAt,
        author: post.author,
        comments: post.comments.map((comment) => ({
          id: comment.id,
          content: comment.content,
          createdAt: comment.createdAt,
          author: comment.author,
        })),
        likesCount: post._count.likes,
        likedByMe: likedByMeByPostId.has(post.id),
      })),
      pagination: {
        page,
        limit,
        hasMore: skip + posts.length < totalPosts,
        totalPosts,
      },
    };
  }
}
