import { applyDecorators, UseGuards } from '@nestjs/common';
import { IsOwnerGuard } from '../guards/is-owner.guard';
import { CheckOwnership } from './check-ownership.decorator';

export const OwnerProtected = (model: string, ownerField: string | string[]) =>
  applyDecorators(UseGuards(IsOwnerGuard), CheckOwnership(model, ownerField));
