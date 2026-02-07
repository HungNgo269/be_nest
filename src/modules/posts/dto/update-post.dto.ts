/* eslint-disable @typescript-eslint/no-unsafe-call */
import { CreatePostDto } from './create-post.dto';
import { PartialType } from '@nestjs/swagger';

export class UpdatePostDto extends PartialType(CreatePostDto) {}
