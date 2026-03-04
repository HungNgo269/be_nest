import type { MessageType } from '@prisma/client';

export const MESSAGE_TYPE_VALUES = [
  'TEXT',
  'IMAGE',
  'VIDEO',
  'AUDIO',
  'FILE',
  'LOCATION',
  'SYSTEM',
] as const satisfies readonly MessageType[];

export const DEFAULT_TEXT_MESSAGE_TYPE: MessageType = 'TEXT';
export const DEFAULT_MEDIA_MESSAGE_TYPE: MessageType = 'FILE';
