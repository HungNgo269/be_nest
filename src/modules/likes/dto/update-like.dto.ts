/* eslint-disable @typescript-eslint/no-unsafe-call */
import { CreateLikeDto } from './create-like.dto';
import { PartialType } from '@nestjs/swagger';

export class UpdateLikeDto extends PartialType(CreateLikeDto) {}
