import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { StorageService } from '../storage/storage.service';

@Controller('upload')
export class UploadController {
  constructor(private readonly storageService: StorageService) {}

  @Post('public-presigned-url')
  async getPublicUrl(@Body() body: { contentType: string }) {
    return this.storageService.createPublicUploadUrl(body.contentType);
  }

  @Post('private-presigned-url')
  async getPrivateUrl(@Body() body: { contentType: string }) {
    return this.storageService.createPrivateUploadUrl(body.contentType);
  }

  @Get('view-private/:key')
  async getViewUrl(@Param('key') key: string) {
    const url = await this.storageService.getPrivateViewUrl(key);
    return { url };
  }
}
