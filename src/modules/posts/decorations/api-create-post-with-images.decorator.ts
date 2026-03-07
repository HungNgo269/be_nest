import {
  BadRequestException,
  UseInterceptors,
  applyDecorators,
} from '@nestjs/common';
import { FilesInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes } from '@nestjs/swagger';
import {
  MAX_POST_MEDIA_FILES,
  MAX_POST_MEDIA_SIZE_BYTES,
} from '../constants/posts-upload.constants';

export const ApiCreatePostWithImages = () =>
  applyDecorators(
    ApiConsumes('multipart/form-data'),
    ApiBody({
      schema: {
        type: 'object',
        required: ['content'],
        properties: {
          content: { type: 'string', example: 'My new post with photos' },
          images: {
            type: 'array',
            items: { type: 'string', format: 'binary' },
          },
        },
      },
    }),
    UseInterceptors(
      FilesInterceptor('images', MAX_POST_MEDIA_FILES, {
        limits: { fileSize: MAX_POST_MEDIA_SIZE_BYTES },
        fileFilter: (_req, file, callback) => {
          if (!file.mimetype.startsWith('image/')) {
            callback(
              new BadRequestException('Only image files are allowed'),
              false,
            );
            return;
          }

          callback(null, true);
        },
      }),
    ),
  );
