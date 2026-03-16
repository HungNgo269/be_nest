import { Inject, Injectable } from '@nestjs/common';
import {
  STORAGE_PORT,
  UploadFileInput,
} from 'src/infrastructure/storage/storage.port';
import type { StoragePort } from 'src/infrastructure/storage/storage.port';
import type {
  CreateUploadUrlResult,
  PrivateViewUrlResult,
} from './interface/storage.interface';

@Injectable()
export class StorageService {
  constructor(@Inject(STORAGE_PORT) private readonly storage: StoragePort) {}

  async createPublicUploadUrl(
    contentType: string,
  ): Promise<CreateUploadUrlResult> {
    return this.storage.createPublicUploadUrl(contentType);
  }

  async uploadPublicFile(file: UploadFileInput): Promise<string> {
    return this.storage.uploadPublicFile(file);
  }

  async createPrivateUploadUrl(
    contentType: string,
  ): Promise<CreateUploadUrlResult> {
    return this.storage.createPrivateUploadUrl(contentType);
  }

  async getPrivateViewUrl(
    fileKey: string,
  ): Promise<PrivateViewUrlResult['url']> {
    return this.storage.getPrivateViewUrl(fileKey);
  }
}
