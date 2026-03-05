import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import { STORAGE_PREFIX } from '../constants/storage.constants';

@Injectable()
export class PrivateFileKeyPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    if (!value || typeof value !== 'string') {
      throw new BadRequestException('Invalid file key');
    }

    const decodedKey = decodeURIComponent(value).trim();
    if (!decodedKey.startsWith(`${STORAGE_PREFIX.private}/`)) {
      throw new BadRequestException('File key must be in private namespace');
    }

    return decodedKey;
  }
}
