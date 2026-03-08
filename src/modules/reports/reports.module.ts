import { Module } from '@nestjs/common';
import { SnowflakeModule } from 'src/common/snowflake/snowflake.module';
import { DatabaseModule } from 'src/database/database.module';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { ReportsController } from './reports.controller';
import { ReportPostsService } from './services/report-posts.service';
import { ReportCommentsService } from './services/report-comments.service';

@Module({
  imports: [SnowflakeModule, DatabaseModule, LoggerModule],
  controllers: [ReportsController],
  providers: [ReportPostsService, ReportCommentsService],
})
export class ReportsModule {}
