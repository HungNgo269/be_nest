import { Injectable, NotFoundException } from '@nestjs/common';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { DatabaseService } from 'src/database/database.service';
import { CreateCommentDto } from './dto/create-comment.dto';
import { UpdateCommentDto } from './dto/update-comment.dto';
import { Comment } from '@prisma/client';
import { MyLoggerService } from 'src/my-logger/my-logger.service';

@Injectable()
export class CommentsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly snowflake: SnowflakeService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(CommentsService.name);
  }

  async create(commentDto: CreateCommentDto): Promise<Comment> {
    const id = this.snowflake.generate().toString();
    this.logger.log(`Creating comment ${id}`);

    return this.database.comment.create({
      data: {
        id: id,
        ...commentDto,
      },
    });
  }

  findAll(postId?: string, authorId?: string) {
    const where =
      postId || authorId
        ? {
            ...(postId ? { postId } : {}),
            ...(authorId ? { authorId } : {}),
          }
        : undefined;

    return this.database.comment.findMany({
      where,
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    this.logger.log(`Finding comment ${id}`);
    const comment = await this.database.comment.findUnique({ where: { id } });
    if (!comment) {
      this.logger.warn(`Comment not found: ${id}`);
      throw new NotFoundException('Comment not found');
    }
    return comment;
  }

  async update(id: string, updatedComment: UpdateCommentDto) {
    this.logger.log(`Updating comment ${id}`);
    try {
      return await this.database.comment.update({
        where: { id },
        data: updatedComment,
      });
    } catch {
      this.logger.warn(`Comment not found: ${id}`);
      throw new NotFoundException('Comment not found');
    }
  }

  async delete(id: string) {
    this.logger.log(`Deleting comment ${id}`);
    try {
      return await this.database.comment.delete({ where: { id } });
    } catch {
      this.logger.warn(`Comment not found: ${id}`);
      throw new NotFoundException('Comment not found');
    }
  }
}
