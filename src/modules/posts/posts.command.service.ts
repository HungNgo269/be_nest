import { Injectable } from '@nestjs/common';
import { Post } from '@prisma/client';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { DatabaseService } from 'src/database/database.service';
import { BackendCacheService } from '../cache/backend-cache.service';
import { SearchSyncService } from '../search-sync/search-sync.service';
import { StorageService } from '../storage/storage.service';
import { UpdatePostDto } from './dto/update-post.dto';
import {
  CreatePostInput,
  UploadImageInput,
} from './interface/post.interface';

@Injectable()
export class PostsCommandService {
  constructor(
    private readonly database: DatabaseService,
    private readonly snowflake: SnowflakeService,
    private readonly storageService: StorageService,
    private readonly searchSyncService: SearchSyncService,
    private readonly backendCache: BackendCacheService,
  ) {}

  async create(postDto: CreatePostInput): Promise<Post> {
    const id = this.snowflake.generate().toString();

    const created = await this.database.$transaction(async (tx) => {
      const post = await tx.post.create({
        data: {
          id,
          ...postDto,
        },
      });

      await this.searchSyncService.enqueuePostUpsert(tx, {
        id: post.id,
        content: post.content,
        authorId: post.authorId,
        createdAt: post.createdAt,
      });

      return post;
    });

    await this.backendCache.invalidatePostsProjection();
    await this.backendCache.invalidateUserProfile(postDto.authorId);
    await this.backendCache.invalidateSearchPosts();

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

  async update(id: string, updatedPost: UpdatePostDto) {
    const updated = await this.database.$transaction(async (tx) => {
      const post = await tx.post.update({
        where: { id },
        data: updatedPost,
      });

      await this.searchSyncService.enqueuePostUpsert(tx, {
        id: post.id,
        content: post.content,
        authorId: post.authorId,
        createdAt: post.createdAt,
      });

      return post;
    });

    await this.backendCache.invalidatePostsProjection();
    await this.backendCache.invalidateUserProfile(updated.authorId);
    await this.backendCache.invalidateSearchPosts();

    return updated;
  }

  async delete(id: string) {
    const deleted = await this.database.$transaction(async (tx) => {
      const deletedPost = await tx.post.delete({ where: { id } });
      await this.searchSyncService.enqueuePostDelete(tx, id);
      return deletedPost;
    });

    await this.backendCache.invalidatePostsProjection();
    await this.backendCache.invalidateUserProfile(deleted.authorId);
    await this.backendCache.invalidateSearchPosts();

    return deleted;
  }
}
