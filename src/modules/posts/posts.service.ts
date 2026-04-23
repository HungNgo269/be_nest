import { Injectable } from '@nestjs/common';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { PostsCommandService } from './posts.command.service';
import { PostsQueryService } from './posts.query.service';
import {
  FeedPostsParams,
  UploadImageInput,
} from './interface/post.interface';
import { UpdatePostDto } from './dto/update-post.dto';

@Injectable()
export class PostsService {
  constructor(
    private readonly postsQueryService: PostsQueryService,
    private readonly postsCommandService: PostsCommandService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(PostsService.name);
  }

  create(postDto: Parameters<PostsCommandService['create']>[0]) {
    this.logger.log('Creating post');
    return this.postsCommandService.create(postDto);
  }

  createWithPublicMedia(
    authorId: string,
    content: string,
    files: UploadImageInput[],
  ) {
    this.logger.log(`Creating post with media for author ${authorId}`);
    return this.postsCommandService.createWithPublicMedia(
      authorId,
      content,
      files,
    );
  }

  findAll(params?: FeedPostsParams & { authorId?: string; viewerId?: string }) {
    this.logger.log('Finding posts feed');
    return this.postsQueryService.findAll(params);
  }

  findOne(id: string, viewerId?: string) {
    this.logger.log(`Finding post ${id}`);
    return this.postsQueryService.findOne(id, viewerId);
  }

  update(id: string, updatedPost: UpdatePostDto) {
    this.logger.log(`Updating post ${id}`);
    return this.postsCommandService.update(id, updatedPost);
  }

  delete(id: string) {
    this.logger.log(`Deleting post ${id}`);
    return this.postsCommandService.delete(id);
  }
}
