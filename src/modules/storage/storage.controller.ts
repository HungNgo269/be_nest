import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiOperation, ApiResponse, ApiTags } from '@nestjs/swagger';
import { CreateUploadUrlDto } from './dto/create-upload-url.dto';
import { PrivateViewUrlEntity } from './entities/private-view-url.entity';
import { UploadUrlEntity } from './entities/upload-url.entity';
import { PrivateFileKeyPipe } from './pipes/private-file-key.pipe';
import { StorageService } from './storage.service';

@ApiTags('Storage')
@Controller(['storage', 'upload'])
export class StorageController {
  constructor(private readonly storageService: StorageService) {}

  @ApiOperation({ summary: 'Create presigned URL for public upload' })
  @ApiResponse({ status: 201, type: UploadUrlEntity })
  @Post('public-presigned-url')
  async getPublicUploadUrl(@Body() dto: CreateUploadUrlDto) {
    return this.storageService.createPublicUploadUrl(dto.contentType);
  }

  @ApiOperation({ summary: 'Create presigned URL for private upload' })
  @ApiResponse({ status: 201, type: UploadUrlEntity })
  @Post('private-presigned-url')
  async getPrivateUploadUrl(@Body() dto: CreateUploadUrlDto) {
    return this.storageService.createPrivateUploadUrl(dto.contentType);
  }

  @ApiOperation({ summary: 'Get signed URL to view a private object' })
  @ApiResponse({ status: 200, type: PrivateViewUrlEntity })
  @Get('view-private/:key')
  async getPrivateViewUrl(
    @Param('key', PrivateFileKeyPipe) key: string,
  ): Promise<PrivateViewUrlEntity> {
    const url = await this.storageService.getPrivateViewUrl(key);
    return { url };
  }
}
