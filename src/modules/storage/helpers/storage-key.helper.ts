import { v4 as uuidv4 } from 'uuid';

export const buildStorageFileKey = (prefix: string): string =>
  `${prefix}/${uuidv4()}`;
