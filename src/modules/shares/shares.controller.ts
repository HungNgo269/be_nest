import {
  Body,
  Controller,
  Post,
  Req,
  UseGuards,
  ValidationPipe,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOperation,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { RequestWithUser } from '../auth/interface/request.interface';
import { CreateShareDto } from './dto/create-share.dto';
import { SharesService } from './shares.service';

@ApiTags('Shares')
@SkipThrottle()
@Controller('shares')
export class SharesController {
  constructor(
    private readonly sharesService: SharesService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(SharesController.name);
  }

  @ApiBearerAuth()
  @UseGuards(JwtAuthGuard)
  @ApiOperation({ summary: 'Share a post to current user profile' })
  @ApiResponse({ status: 201, description: 'Post shared' })
  @Post()
  create(
    @Req() req: RequestWithUser,
    @Body(ValidationPipe) createShareDto: CreateShareDto,
  ) {
    this.logger.log(`POST /shares postId=${createShareDto.postId}`);
    return this.sharesService.create(req.user.userId, createShareDto);
  }
}
