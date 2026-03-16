import { Injectable } from '@nestjs/common';
import {
  GetObjectCommand,
  PutObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v4 as uuidv4 } from 'uuid';
import {
  CreateUploadUrlResult,
  StoragePort,
  UploadFileInput,
} from './storage.port';

const STORAGE_PREFIX = {
  public: 'public',
  private: 'private',
} as const;

const STORAGE_URL_EXPIRES_IN_SECONDS = {
  upload: 300,
  privateView: 3600,
} as const;

const extensionByMimeType: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
};

const extensionFromMimeType = (mimeType?: string): string | null => {
  if (!mimeType) return null;
  const normalized = mimeType.toLowerCase().trim();
  if (extensionByMimeType[normalized]) {
    return extensionByMimeType[normalized];
  }
  const slashIndex = normalized.indexOf('/');
  if (slashIndex === -1) return null;
  const subtype = normalized.slice(slashIndex + 1).split(';')[0];
  if (!subtype) return null;
  return subtype.replace(/[^a-z0-9]+/g, '');
};

const buildStorageFileKey = (prefix: string, mimeType?: string): string => {
  const extension = extensionFromMimeType(mimeType);
  return extension
    ? `${prefix}/${uuidv4()}.${extension}`
    : `${prefix}/${uuidv4()}`;
};

@Injectable()
export class R2StorageAdapter implements StoragePort {
  private readonly s3Client: S3Client;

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

  async getPrivateViewUrl(fileKey: string): Promise<string> {
    const command = new GetObjectCommand({
      Bucket: process.env.R2_BUCKET_PRIVATE,
      Key: fileKey,
    });

    return await getSignedUrl(this.s3Client, command, {
      expiresIn: STORAGE_URL_EXPIRES_IN_SECONDS.privateView,
    });
  }
}
