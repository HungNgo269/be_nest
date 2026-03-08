import { Injectable, NotFoundException } from '@nestjs/common';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { DatabaseService } from 'src/database/database.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';

type ReportRecord = {
  id: string;
  reporterId: string;
  postId: string | null;
  commentId: string | null;
  text: string | null;
  createdAt: Date;
  updatedAt: Date;
};

type PostReportUpsertArgs = {
  where: {
    reporterId_postId: {
      reporterId: string;
      postId: string;
    };
  };
  create: {
    id: string;
    reporterId: string;
    postId: string;
    text: string | null;
  };
  update: {
    text: string | null;
  };
};

type ReportDelegate = {
  upsert(args: PostReportUpsertArgs): Promise<ReportRecord>;
};

type CreatePostReportInput = {
  reporterId: string;
  postId: string;
  text?: string;
};

@Injectable()
export class ReportPostsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly snowflake: SnowflakeService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(ReportPostsService.name);
  }

  async create(reportDto: CreatePostReportInput): Promise<ReportRecord> {
    const post = await this.database.post.findUnique({
      where: { id: reportDto.postId },
      select: { id: true },
    });
    if (!post) {
      throw new NotFoundException('Post not found');
    }

    const normalizedText = reportDto.text?.trim();
    const data = {
      reporterId: reportDto.reporterId,
      postId: reportDto.postId,
      text: normalizedText ? normalizedText : null,
    };

    this.logger.log(
      `Creating report for post ${reportDto.postId} by user ${reportDto.reporterId}`,
    );

    const reportDelegate = (
      this.database as unknown as { report: ReportDelegate }
    ).report;

    return reportDelegate.upsert({
      where: {
        reporterId_postId: {
          reporterId: reportDto.reporterId,
          postId: reportDto.postId,
        },
      },
      create: {
        id: this.snowflake.generate().toString(),
        ...data,
      },
      update: {
        text: data.text,
      },
    });
  }
}
