import type { Request } from 'express';

export type MaybeAuthRequest = Request & { user?: { userId: string } };

export interface UploadedImageFile {
  buffer: Buffer;
  mimetype: string;
}
