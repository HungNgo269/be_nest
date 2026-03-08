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

type CommentReportUpsertArgs = {
  where: {
    reporterId_commentId: {
      reporterId: string;
      commentId: string;
    };
  };
  create: {
    id: string;
    reporterId: string;
    commentId: string;
    text: string | null;
  };
  update: {
    text: string | null;
  };
};

type ReportDelegate = {
  upsert(args: CommentReportUpsertArgs): Promise<ReportRecord>;
};

type CreateCommentReportInput = {
  reporterId: string;
  commentId: string;
  text?: string;
};

@Injectable()
export class ReportCommentsService {
  constructor(
    private readonly database: DatabaseService,
    private readonly snowflake: SnowflakeService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(ReportCommentsService.name);
  }

  async create(reportDto: CreateCommentReportInput): Promise<ReportRecord> {
    const comment = await this.database.comment.findUnique({
      where: { id: reportDto.commentId },
      select: { id: true },
    });
    if (!comment) {
      throw new NotFoundException('Comment not found');
    }

    const normalizedText = reportDto.text?.trim();
    const data = {
      reporterId: reportDto.reporterId,
      commentId: reportDto.commentId,
      text: normalizedText ? normalizedText : null,
    };

    this.logger.log(
      `Creating report for comment ${reportDto.commentId} by user ${reportDto.reporterId}`,
    );

    const reportDelegate = (
      this.database as unknown as { report: ReportDelegate }
    ).report;

    return reportDelegate.upsert({
      where: {
        reporterId_commentId: {
          reporterId: reportDto.reporterId,
          commentId: reportDto.commentId,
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
