import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { SnowflakeModule } from 'src/common/snowflake/snowflake.module';
import { DatabaseModule } from 'src/database/database.module';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { StorageModule } from '../storage/storage.module';
import { SearchSyncModule } from '../search-sync/search-sync.module';
import { BackendCacheModule } from '../cache/cache.module';
import { UsersCommandService } from './users.command.service';
import { UsersQueryService } from './users.query.service';

@Module({
  imports: [
    SnowflakeModule,
    DatabaseModule,
    LoggerModule,
    SearchSyncModule,
    StorageModule,
    BackendCacheModule,
  ],
  controllers: [UsersController],
  providers: [
    UsersService,
    UsersQueryService,
    UsersCommandService,
    OptionalJwtAuthGuard,
  ],
})
export class UsersModule {}
