import { Injectable } from '@nestjs/common';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  STORAGE_PREFIX,
  STORAGE_URL_EXPIRES_IN_SECONDS,
} from './constants/storage.constants';
import { buildStorageFileKey } from './helpers/storage-key.helper';
import type {
  CreateUploadUrlResult,
  PrivateViewUrlResult,
} from './interface/storage.interface';

type UploadFileInput = {
  buffer: Buffer;
  mimetype: string;
};

@Injectable()
export class StorageService {
  private s3Client: S3Client;

  constructor() {
    this.s3Client = new S3Client({
      region: 'auto',
      endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`,
      credentials: {
        accessKeyId: process.env.R2_ACCESS_KEY_ID ?? '',
        secretAccessKey: process.env.R2_SECRET_ACCESS_KEY ?? '',
      },
    });
  }

  async createPublicUploadUrl(
    contentType: string,
  ): Promise<CreateUploadUrlResult> {
    const fileKey = buildStorageFileKey(STORAGE_PREFIX.public, contentType);
    const command = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_PUBLIC,
      Key: fileKey,
      ContentType: contentType,
    });
    const uploadUrl = await getSignedUrl(this.s3Client, command, {
      expiresIn: STORAGE_URL_EXPIRES_IN_SECONDS.upload,
    });

    const publicUrl = `${process.env.R2_PUBLIC_DOMAIN}/${fileKey}`;

    return { uploadUrl, publicUrl, fileKey };
  }

  async uploadPublicFile(file: UploadFileInput): Promise<string> {
    const fileKey = buildStorageFileKey(STORAGE_PREFIX.public, file.mimetype);

    const command = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_PUBLIC,
      Key: fileKey,
      Body: file.buffer,
      ContentType: file.mimetype,
    });

    await this.s3Client.send(command);

    return `${process.env.R2_PUBLIC_DOMAIN}/${fileKey}`;
  }

  async createPrivateUploadUrl(
    contentType: string,
  ): Promise<CreateUploadUrlResult> {
    const fileKey = buildStorageFileKey(STORAGE_PREFIX.private, contentType);

    const command = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_PRIVATE,
      Key: fileKey,
      ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(this.s3Client, command, {
      expiresIn: STORAGE_URL_EXPIRES_IN_SECONDS.upload,
    });

    return { uploadUrl, fileKey };
  }

  async getPrivateViewUrl(
    fileKey: string,
  ): Promise<PrivateViewUrlResult['url']> {
    const command = new GetObjectCommand({
      Bucket: process.env.R2_BUCKET_PRIVATE,
      Key: fileKey,
    });

    return await getSignedUrl(this.s3Client, command, {
      expiresIn: STORAGE_URL_EXPIRES_IN_SECONDS.privateView,
    });
  }
}
