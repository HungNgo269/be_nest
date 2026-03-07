import { v4 as uuidv4 } from 'uuid';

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

export const buildStorageFileKey = (
  prefix: string,
  mimeType?: string,
): string => {
  const extension = extensionFromMimeType(mimeType);
  return extension
    ? `${prefix}/${uuidv4()}.${extension}`
    : `${prefix}/${uuidv4()}`;
};
