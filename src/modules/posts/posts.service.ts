import { Injectable, NotFoundException } from '@nestjs/common';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { DatabaseService } from 'src/database/database.service';
import { UpdatePostDto } from './dto/update-post.dto';
import { Post } from '@prisma/client';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import {
  CreatePostInput,
  FeedPostsParams,
  FeedPostsResponse,
  UploadImageInput,
} from './interface/post.interface';
import { StorageService } from '../storage/storage.service';
import { ElasticsearchService } from '../elasticsearch/elasticsearch.service';

const POSTS_INDEX = 'posts';

@Injectable()
export class PostsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly snowflake: SnowflakeService,
    private readonly storageService: StorageService,
    private readonly elasticsearchService: ElasticsearchService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(PostsService.name);
  }

  async create(postDto: CreatePostInput): Promise<Post> {
    const id = this.snowflake.generate().toString();
    this.logger.log(`Creating post ${id}`);
    const created = await this.database.post.create({
      data: {
        id: id,
        ...postDto,
      },
    });

    await this.syncPostToSearch(created);
    return created;
  }

  async createWithPublicMedia(
    authorId: string,
    content: string,
    files: UploadImageInput[],
  ): Promise<Post> {
    const mediaUrls =
      files.length > 0
        ? await Promise.all(
            files.map((file) => this.storageService.uploadPublicFile(file)),
          )
        : [];

    return this.create({
      authorId,
      content,
      mediaUrls,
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

  async findOne(id: string, viewerId?: string) {
    this.logger.log(`Finding post ${id}`);
    const post = await this.database.post.findUnique({
      where: { id },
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
    });
    if (!post) {
      this.logger.warn(`Post not found: ${id}`);
      throw new NotFoundException('Post not found');
    }

    const likedByMe = viewerId
      ? !!(await this.database.like.findUnique({
          where: {
            userId_postId: {
              userId: viewerId,
              postId: id,
            },
          },
          select: { id: true },
        }))
      : false;

    return {
      id: post.id,
      content: post.content,
      mediaUrls: post.mediaUrls,
      createdAt: post.createdAt,
      author: post.author,
      commentsCount: post._count.comments,
      likesCount: post._count.likes,
      sharesCount: post._count.shares,
      likedByMe,
    };
  }

  async update(id: string, requestUserId: string, updatedPost: UpdatePostDto) {
    void requestUserId;
    this.logger.log(`Updating post ${id}`);
    const updated = await this.database.post.update({
      where: { id },
      data: updatedPost,
    });

    await this.syncPostToSearch(updated);
    return updated;
  }

  async delete(id: string, requestUserId: string) {
    void requestUserId;
    this.logger.log(`Deleting post ${id}`);
    const deleted = await this.database.post.delete({ where: { id } });
    await this.removePostFromSearch(id);
    return deleted;
  }

  private async syncPostToSearch(post: Pick<Post, 'id' | 'content' | 'authorId' | 'createdAt'>) {
    try {
      await this.elasticsearchService.indexDocument(POSTS_INDEX, post.id, {
        id: post.id,
        content: post.content,
        authorId: post.authorId,
        author_id: post.authorId,
        createdAt: post.createdAt.toISOString(),
        created_at: post.createdAt.toISOString(),
      });
    } catch (error) {
      this.logger.warn(
        `Post ${post.id} saved to database but failed to sync to Elasticsearch: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }

  private async removePostFromSearch(postId: string) {
    try {
      await this.elasticsearchService.deleteDocument(POSTS_INDEX, postId);
    } catch (error) {
      this.logger.warn(
        `Post ${postId} deleted from database but failed to remove from Elasticsearch: ${error instanceof Error ? error.message : 'Unknown error'}`,
      );
    }
  }
}
