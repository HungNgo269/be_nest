import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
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

    if (commentDto.parentId) {
      await this.assertValidParent(commentDto.parentId, commentDto.postId);
    }

    return this.database.comment.create({
      data: {
        id: id,
        ...commentDto,
      },
    });
  }

  findAll(
    postId?: string,
    authorId?: string,
    parentId?: string,
    includeReplies = false,
    skip?: number,
    take?: number,
  ) {
    const effectiveParentId =
      includeReplies && parentId === undefined ? null : parentId;

    return this.database.comment.findMany({
      where: {
        postId: postId ?? undefined,
        authorId: authorId ?? undefined,
        parentId:
          effectiveParentId === undefined ? undefined : effectiveParentId,
      },
      orderBy: { createdAt: 'asc' },
      skip,
      take,
      include: {
        author: {
          select: {
            id: true,
            handle: true,
            name: true,
            email: true,
            avatarUrl: true,
            gender: true,
          },
        },
        _count: {
          select: { replies: true },
        },
        ...(includeReplies
          ? {
              replies: {
                orderBy: { createdAt: 'asc' as const },
                take: 3,
                include: {
                  author: {
                    select: {
                      id: true,
                      handle: true,
                      name: true,
                      email: true,
                      avatarUrl: true,
                      gender: true,
                    },
                  },
                },
              },
            }
          : {}),
      },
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

  async update(
    id: string,
    requestUserId: string,
    updatedComment: UpdateCommentDto,
  ) {
    this.logger.log(`Updating comment ${id}`);
    const existingComment = await this.database.comment.findUnique({
      where: { id },
    });
    if (!existingComment) {
      this.logger.warn(`Comment not found: ${id}`);
      throw new NotFoundException('Comment not found');
    }
    if (existingComment.authorId !== requestUserId) {
      throw new ForbiddenException('You can only update your own comment');
    }

    const nextPostId = updatedComment.postId ?? existingComment.postId;
    const nextParentId = updatedComment.parentId ?? existingComment.parentId;

    if (nextParentId) {
      await this.assertValidParent(nextParentId, nextPostId, id);
    }

    return this.database.comment.update({
      where: { id },
      data: updatedComment,
    });
  }

  async delete(id: string, requestUserId: string) {
    this.logger.log(`Deleting comment ${id}`);
    const existingComment = await this.database.comment.findUnique({
      where: { id },
      include: {
        post: {
          select: {
            authorId: true,
          },
        },
      },
    });
    if (!existingComment) {
      this.logger.warn(`Comment not found: ${id}`);
      throw new NotFoundException('Comment not found');
    }
    const isPostOwner = existingComment.post.authorId === requestUserId;
    if (!isPostOwner) {
      throw new ForbiddenException(
        'You can only delete comments on your own posts',
      );
    }
    return this.database.comment.delete({ where: { id } });
  }

  private async assertValidParent(
    parentId: string,
    postId: string,
    commentId?: string,
  ) {
    if (commentId && parentId === commentId) {
      throw new BadRequestException('Cannot reply to itself');
    }

    const parent = await this.database.comment.findUnique({
      where: { id: parentId },
    });
    if (!parent) {
      throw new NotFoundException('Parent comment not found');
    }
    if (parent.parentId) {
      throw new BadRequestException('Cannot reply to a reply');
    }
    if (parent.postId !== postId) {
      throw new BadRequestException(
        'Parent comment belongs to a different post',
      );
    }
  }
}
