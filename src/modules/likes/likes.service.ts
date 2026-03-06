import { Injectable, NotFoundException } from '@nestjs/common';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { DatabaseService } from 'src/database/database.service';
import { UpdateLikeDto } from './dto/update-like.dto';
import { Like } from '@prisma/client';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import type { CreateLikeInput } from './interface/like.interface';

@Injectable()
export class LikesService {
  constructor(
    private readonly database: DatabaseService,
    private readonly snowflake: SnowflakeService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(LikesService.name);
  }

  async create(likeDto: CreateLikeInput): Promise<Like> {
    const id = this.snowflake.generate().toString();
    this.logger.log(`Creating like ${id}`);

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

    return like;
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
}
