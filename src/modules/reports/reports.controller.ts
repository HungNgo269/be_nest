import { Body, Controller, Post, Req } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { Authenticated } from 'src/common/decorators/authenticated.decorator';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import type { RequestWithUser } from '../auth/interface/request.interface';
import { CreateReportDto } from './dto/create-report.dto';
import { BadRequestException } from '@nestjs/common';
import { ReportCommentsService } from './services/report-comments.service';
import { ReportPostsService } from './services/report-posts.service';

@ApiTags('Reports')
@SkipThrottle()
@Controller('reports')
export class ReportsController {
  constructor(
    private readonly reportPostsService: ReportPostsService,
    private readonly reportCommentsService: ReportCommentsService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(ReportsController.name);
  }

  @Authenticated()
  @ApiOperation({ summary: 'Create report for a post or comment' })
  @ApiResponse({ status: 201, description: 'Report submitted' })
  @Post()
  create(
    @Req() req: RequestWithUser,
    @Body() createReportDto: CreateReportDto,
  ) {
    this.logger.log(
      `POST /reports reporterId=${req.user.userId} postId=${createReportDto.postId ?? ''} commentId=${createReportDto.commentId ?? ''}`,
    );
    const hasPostTarget = Boolean(createReportDto.postId);
    const hasCommentTarget = Boolean(createReportDto.commentId);

    if (hasPostTarget === hasCommentTarget) {
      throw new BadRequestException(
        'Provide exactly one target: postId or commentId',
      );
    }

    if (createReportDto.postId) {
      return this.reportPostsService.create({
        reporterId: req.user.userId,
        postId: createReportDto.postId,
        text: createReportDto.text,
      });
    }

    return this.reportCommentsService.create({
      reporterId: req.user.userId,
      commentId: createReportDto.commentId as string,
      text: createReportDto.text,
    });
  }
}
