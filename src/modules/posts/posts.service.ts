import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { DatabaseService } from 'src/database/database.service';
import { CreatePostDto } from './dto/create-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { Post } from '@prisma/client';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { FeedPostsParams, FeedPostsResponse } from './type/post.type';

@Injectable()
export class PostsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly snowflake: SnowflakeService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(PostsService.name);
  }

  async create(postDto: CreatePostDto): Promise<Post> {
    const id = this.snowflake.generate().toString();
    this.logger.log(`Creating post ${id}`);

    return this.database.post.create({
      data: {
        id: id,
        ...postDto,
      },
    });
  }

  async findAll(
    params?: FeedPostsParams & { authorId?: string; viewerId?: string },
  ): Promise<FeedPostsResponse> {
    const page = Math.max(1, Math.floor(params?.page ?? 1));
    const limit = Math.min(20, Math.max(1, Math.floor(params?.limit ?? 5)));
    const skip = (page - 1) * limit;
    const where = params?.authorId ? { authorId: params.authorId } : undefined;

    const [posts, totalPosts] = await this.database.$transaction([
      this.database.post.findMany({
        where,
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
              avatarUrl: true,
              gender: true,
            },
          },
          _count: {
            select: { likes: true, comments: true, shares: true },
          },
        },
      }),
      this.database.post.count({ where }),
    ]);

    const likedPostIds = new Set<string>();
    if (params?.viewerId && posts.length > 0) {
      const likes = await this.database.like.findMany({
        where: {
          userId: params.viewerId,
          postId: { in: posts.map((p) => p.id) },
        },
        select: { postId: true },
      });
      for (const like of likes) {
        likedPostIds.add(like.postId);
      }
    }

    return {
      posts: posts.map((post) => ({
        id: post.id,
        content: post.content,
        mediaUrls: post.mediaUrls,
        createdAt: post.createdAt,
        author: post.author,
        commentsCount: post._count.comments,
        likesCount: post._count.likes,
        sharesCount: post._count.shares,
        likedByMe: likedPostIds.has(post.id),
      })),
      pagination: {
        page,
        limit,
        hasMore: skip + posts.length < totalPosts,
        totalPosts,
      },
    };
  }

  async findOne(id: string) {
    this.logger.log(`Finding post ${id}`);
    const post = await this.database.post.findUnique({ where: { id } });
    if (!post) {
      this.logger.warn(`Post not found: ${id}`);
      throw new NotFoundException('Post not found');
    }
    return post;
  }

  async update(id: string, requestUserId: string, updatedPost: UpdatePostDto) {
    this.logger.log(`Updating post ${id}`);
    const existingPost = await this.database.post.findUnique({
      where: { id },
    });
    if (!existingPost) {
      this.logger.warn(`Post not found: ${id}`);
      throw new NotFoundException('Post not found');
    }

    if (existingPost.authorId !== requestUserId) {
      throw new ForbiddenException('You can only update your own post');
    }

    return this.database.post.update({
      where: { id },
      data: updatedPost,
    });
  }

  async delete(id: string, requestUserId: string) {
    this.logger.log(`Deleting post ${id}`);
    const existingPost = await this.database.post.findUnique({
      where: { id },
    });
    if (!existingPost) {
      this.logger.warn(`Post not found: ${id}`);
      throw new NotFoundException('Post not found');
    }

    if (existingPost.authorId !== requestUserId) {
      throw new ForbiddenException('You can only delete your own post');
    }

    return this.database.post.delete({ where: { id } });
  }
}
