export const STORAGE_PORT = Symbol('STORAGE_PORT');

export type UploadFileInput = {
  buffer: Buffer;
  mimetype: string;
};

export type CreateUploadUrlResult = {
  uploadUrl: string;
  fileKey: string;
  publicUrl?: string;
};

export interface StoragePort {
  createPublicUploadUrl(contentType: string): Promise<CreateUploadUrlResult>;
  uploadPublicFile(file: UploadFileInput): Promise<string>;
  createPrivateUploadUrl(contentType: string): Promise<CreateUploadUrlResult>;
  getPrivateViewUrl(fileKey: string): Promise<string>;
}
