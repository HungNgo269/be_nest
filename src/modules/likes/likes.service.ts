import { Injectable, NotFoundException } from '@nestjs/common';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { CACHE_TTL_SECONDS } from 'src/infrastructure/cache/cache.constants';
import { CacheService } from 'src/infrastructure/cache/cache.service';
import { DatabaseService } from 'src/database/database.service';
import { UpdateLikeDto } from './dto/update-like.dto';
import { Like, Prisma } from '@prisma/client';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import type { CreateLikeInput } from './interface/like.interface';
import { NotificationsService } from '../notifications/notifications.service';
import { BackendCacheService } from '../cache/backend-cache.service';

@Injectable()
export class LikesService {
  constructor(
    private readonly database: DatabaseService,
    private readonly snowflake: SnowflakeService,
    private readonly cache: CacheService,
    private readonly logger: MyLoggerService,
    private readonly notificationsService: NotificationsService,
    private readonly backendCache: BackendCacheService,
  ) {
    this.logger.setContext(LikesService.name);
  }

  async create(likeDto: CreateLikeInput): Promise<Like> {
    const post = await this.database.post.findUnique({
      where: { id: likeDto.postId },
      select: { id: true, authorId: true },
    });
    if (!post) {
      throw new NotFoundException('Post not found');
    }

    const existingLike = await this.database.like.findUnique({
      where: {
        userId_postId: {
          userId: likeDto.userId,
          postId: likeDto.postId,
        },
      },
    });
    if (existingLike) {
      return existingLike;
    }

    const id = this.snowflake.generate().toString();
    this.logger.log(`Creating like ${id}`);

    try {
      const [like] = await this.database.$transaction([
        this.database.like.create({
          data: {
            id: id,
            ...likeDto,
          },
        }),
        this.database.post.update({
          where: { id: likeDto.postId },
          data: { likesCount: { increment: 1 } },
        }),
      ]);

      if (post.authorId !== likeDto.userId) {
        await this.notificationsService.createAndDispatch({
          userId: post.authorId,
          type: 'LIKE',
          actorId: likeDto.userId,
          referenceId: post.id,
          message: 'liked your post',
        });
      }

      await this.backendCache.invalidateLikes();
      await this.backendCache.invalidatePostsProjection();
      return like;
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        const like = await this.database.like.findUnique({
          where: {
            userId_postId: {
              userId: likeDto.userId,
              postId: likeDto.postId,
            },
          },
        });
        if (like) {
          return like;
        }
      }
      throw error;
    }
  }

  findAll(postId?: string, userId?: string) {
    return this.cache.getOrLoad({
      key: this.cache.createKey('likes:list', {
        postId: postId ?? null,
        userId: userId ?? null,
      }),
      ttlSeconds: CACHE_TTL_SECONDS.posts,
      namespaces: [this.backendCache.getLikesNamespace()],
      metricName: 'likes:list',
      loader: () =>
        this.database.like.findMany({
          where: {
            postId: postId ?? undefined,
            userId: userId ?? undefined,
          },
          orderBy: { createdAt: 'desc' },
        }),
    });
  }

  async findOne(id: string) {
    this.logger.log(`Finding like ${id}`);
    const like = await this.cache.getOrLoad({
      key: this.cache.createKey('likes:detail', { id }),
      ttlSeconds: CACHE_TTL_SECONDS.posts,
      namespaces: [this.backendCache.getLikesNamespace()],
      metricName: 'likes:detail',
      loader: () => this.database.like.findUnique({ where: { id } }),
    });
    if (!like) {
      this.logger.warn(`Like not found: ${id}`);
      throw new NotFoundException('Like not found');
    }
    return like;
  }

  async update(id: string, updatedLike: UpdateLikeDto) {
    this.logger.log(`Updating like ${id}`);
    const existingLike = await this.database.like.findUnique({ where: { id } });
    if (!existingLike) {
      this.logger.warn(`Like not found: ${id}`);
      throw new NotFoundException('Like not found');
    }

    const shouldMove =
      updatedLike.postId && updatedLike.postId !== existingLike.postId;

    if (shouldMove && updatedLike.postId) {
      const [like] = await this.database.$transaction([
        this.database.like.update({
          where: { id },
          data: updatedLike,
        }),
        this.database.post.update({
          where: { id: existingLike.postId },
          data: { likesCount: { decrement: 1 } },
        }),
        this.database.post.update({
          where: { id: updatedLike.postId },
          data: { likesCount: { increment: 1 } },
        }),
      ]);

      await this.backendCache.invalidateLikes();
      await this.backendCache.invalidatePostsProjection();
      return like;
    }

    const updated = await this.database.like.update({
      where: { id },
      data: updatedLike,
    });
    await this.backendCache.invalidateLikes();
    return updated;
  }

  async delete(id: string) {
    this.logger.log(`Deleting like ${id}`);
    const existingLike = await this.database.like.findUnique({ where: { id } });
    if (!existingLike) {
      this.logger.warn(`Like not found: ${id}`);
      throw new NotFoundException('Like not found');
    }

    const [like] = await this.database.$transaction([
      this.database.like.delete({ where: { id } }),
      this.database.post.update({
        where: { id: existingLike.postId },
        data: { likesCount: { decrement: 1 } },
      }),
    ]);

    await this.backendCache.invalidateLikes();
    await this.backendCache.invalidatePostsProjection();
    return like;
  }

  async deleteByPostAndUser(postId: string, userId: string) {
    this.logger.log(`Deleting like by post ${postId} for user ${userId}`);
    const existingLikes = await this.database.like.findMany({
      where: { postId, userId },
      orderBy: { createdAt: 'desc' },
    });

    if (existingLikes.length === 0) {
      return null;
    }

    await this.database.$transaction([
      this.database.like.deleteMany({
        where: { postId, userId },
      }),
      this.database.post.update({
        where: { id: postId },
        data: { likesCount: { decrement: existingLikes.length } },
      }),
    ]);

    await this.backendCache.invalidateLikes();
    await this.backendCache.invalidatePostsProjection();
    return existingLikes[0];
  }
}
