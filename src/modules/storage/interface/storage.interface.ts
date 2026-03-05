export interface CreateUploadUrlResult {
  uploadUrl: string;
  fileKey: string;
  publicUrl?: string;
}

export interface PrivateViewUrlResult {
  url: string;
}
