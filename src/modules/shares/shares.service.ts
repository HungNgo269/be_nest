import { Injectable } from '@nestjs/common';
import { Share } from '@prisma/client';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { DatabaseService } from 'src/database/database.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { CreateShareDto } from './dto/create-share.dto';
import { BackendCacheService } from '../cache/backend-cache.service';

@Injectable()
export class SharesService {
  constructor(
    private readonly database: DatabaseService,
    private readonly snowflake: SnowflakeService,
    private readonly logger: MyLoggerService,
    private readonly backendCache: BackendCacheService,
  ) {
    this.logger.setContext(SharesService.name);
  }

  async create(userId: string, shareDto: CreateShareDto): Promise<Share> {
    this.logger.log(
      `Creating share for post ${shareDto.postId} by user ${userId}`,
    );

    const share = await this.database.share.upsert({
      where: {
        userId_postId: {
          userId,
          postId: shareDto.postId,
        },
      },
      create: {
        id: this.snowflake.generate().toString(),
        userId,
        postId: shareDto.postId,
      },
      update: {
        createdAt: new Date(),
      },
    });

    await this.backendCache.invalidatePostsProjection();
    await this.backendCache.invalidateUserProfile(userId);
    return share;
  }
}
