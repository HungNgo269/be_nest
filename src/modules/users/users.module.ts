import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { SnowflakeModule } from 'src/common/snowflake/snowflake.module';
import { DatabaseModule } from 'src/database/database.module';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { OptionalJwtAuthGuard } from '../auth/guards/optional-jwt-auth.guard';
import { ElasticsearchModule } from '../elasticsearch/elasticsearch.module';

@Module({
  imports: [SnowflakeModule, DatabaseModule, LoggerModule, ElasticsearchModule],
  controllers: [UsersController],
  providers: [UsersService, OptionalJwtAuthGuard],
})
export class UsersModule {}
