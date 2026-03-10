import { Injectable, NotFoundException } from '@nestjs/common';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { DatabaseService } from 'src/database/database.service';
import { UpdateLikeDto } from './dto/update-like.dto';
import { Like, Prisma } from '@prisma/client';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import type { CreateLikeInput } from './interface/like.interface';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class LikesService {
  constructor(
    private readonly database: DatabaseService,
    private readonly snowflake: SnowflakeService,
    private readonly logger: MyLoggerService,
    private readonly notificationsService: NotificationsService,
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
    return this.database.like.findMany({
      where: {
        postId: postId ?? undefined,
        userId: userId ?? undefined,
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    this.logger.log(`Finding like ${id}`);
    const like = await this.database.like.findUnique({ where: { id } });
    if (!like) {
      this.logger.warn(`Like not found: ${id}`);
      throw new NotFoundException('Like not found');
    }
    return like;
  }

  async update(id: string, requestUserId: string, updatedLike: UpdateLikeDto) {
    void requestUserId;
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

      return like;
    }

    return this.database.like.update({
      where: { id },
      data: updatedLike,
    });
  }

  async delete(id: string, requestUserId: string) {
    void requestUserId;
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

    return existingLikes[0];
  }
}
