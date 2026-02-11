import { Injectable } from '@nestjs/common';
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { v4 as uuidv4 } from 'uuid';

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

  async createPublicUploadUrl(contentType: string) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call
    const fileKey = `public/${uuidv4()}`;
    const command = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_PUBLIC,
      Key: fileKey,
      ContentType: contentType,
    });
    const uploadUrl = await getSignedUrl(this.s3Client, command, {
      expiresIn: 300,
    });

    const publicUrl = `${process.env.R2_PUBLIC_DOMAIN}/${fileKey}`;

    return { uploadUrl, publicUrl, fileKey };
  }

  async createPrivateUploadUrl(contentType: string) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-call
    const fileKey = `private/${uuidv4()}`;

    const command = new PutObjectCommand({
      Bucket: process.env.R2_BUCKET_PRIVATE,
      Key: fileKey,
      ContentType: contentType,
    });

    const uploadUrl = await getSignedUrl(this.s3Client, command, {
      expiresIn: 300,
    });

    return { uploadUrl, fileKey };
  }

  async getPrivateViewUrl(fileKey: string) {
    const command = new GetObjectCommand({
      Bucket: process.env.R2_BUCKET_PRIVATE,
      Key: fileKey,
    });

    return await getSignedUrl(this.s3Client, command, { expiresIn: 3600 });
  }
}
