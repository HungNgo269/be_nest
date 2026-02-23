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

  findAll(authorId?: string) {
    return this.database.post.findMany({
      where: authorId ? { authorId } : undefined,
      orderBy: { createdAt: 'desc' },
    });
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
