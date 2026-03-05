import { SetMetadata } from '@nestjs/common';
import { CHECK_OWNERSHIP_KEY } from '../constants/owner.constants';


export interface OwnershipMetadata {
  model: string;
  ownerField: string | string[];
}

export const CheckOwnership = (model: string, ownerField: string | string[]) =>
  SetMetadata(CHECK_OWNERSHIP_KEY, { model, ownerField });
