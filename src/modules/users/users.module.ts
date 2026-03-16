import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { SnowflakeModule } from 'src/common/snowflake/snowflake.module';
import { DatabaseModule } from 'src/database/database.module';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { ElasticsearchModule } from '../elasticsearch/elasticsearch.module';
import { StorageModule } from '../storage/storage.module';

@Module({
  imports: [
    SnowflakeModule,
    DatabaseModule,
    LoggerModule,
    ElasticsearchModule,
    StorageModule,
  ],
  controllers: [UsersController],
  providers: [UsersService, OptionalJwtAuthGuard],
})
export class UsersModule {}
