import { Module } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { SnowflakeModule } from 'src/common/snowflake/snowflake.module';
import { DatabaseModule } from 'src/database/database.module';
import { LoggerModule } from 'src/my-logger/my-logger.module';

@Module({
  imports: [SnowflakeModule, DatabaseModule, LoggerModule],
  controllers: [UsersController],
  providers: [UsersService],
})
export class UsersModule {}
