import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';

@Injectable()
export class NonEmptyParamPipe implements PipeTransform<string, string> {
  transform(value: string): string {
    const normalized = value?.trim();
    if (!normalized) {
      throw new BadRequestException('Invalid route parameter');
    }

    return normalized;
  }
}
