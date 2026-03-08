import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { DatabaseService } from 'src/database/database.service';
import { OwnershipMetadata } from '../decorators/check-ownership.decorator';
import { CHECK_OWNERSHIP_KEY } from '../constants/owner.constants';

type OwnerGuardRequest = Request<
  {
    id?: string;
  },
  unknown,
  unknown,
  unknown
> & {
  user?: {
    id?: string;
  };
};

@Injectable()
export class IsOwnerGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private database: DatabaseService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const metadata = this.reflector.get<OwnershipMetadata>(
      CHECK_OWNERSHIP_KEY,
      context.getHandler(),
    );

    if (!metadata) {
      return true;
    }

    const request = context.switchToHttp().getRequest<OwnerGuardRequest>();
    const user = request.user;
    const resourceId = request.params.id;

    if (!user?.id || !resourceId) {
      return false;
    }

    const { model, ownerField } = metadata;
    const entity = await this.getEntity(model, resourceId);

    if (!entity) {
      throw new NotFoundException(`${model} not found`);
    }

    const ownerFields = Array.isArray(ownerField) ? ownerField : [ownerField];

    for (const field of ownerFields) {
      const entityOwnerId = this.resolveField(entity, field);
      if (entityOwnerId === user.id) {
        return true;
      }
    }

    throw new ForbiddenException(`You can only modify your own ${model}`);
  }

  private async getEntity(model: string, id: string): Promise<unknown> {
    switch (model) {
      case 'user':
        return this.database.user.findUnique({ where: { id } });
      case 'post':
        return this.database.post.findUnique({ where: { id } });
      case 'comment':
        return this.database.comment.findUnique({
          where: { id },
          include: { post: { select: { authorId: true } } },
        });
      case 'message':
        return this.database.message.findUnique({ where: { id } });
      case 'like':
        return this.database.like.findUnique({ where: { id } });
      default:
        return null;
    }
  }

  private resolveField(entity: unknown, path: string): string | undefined {
    const value = path.split('.').reduce<unknown>((acc, part) => {
      if (!acc || typeof acc !== 'object') {
        return undefined;
      }

      const record = acc as Record<string, unknown>;
      return record[part];
    }, entity);

    return typeof value === 'string' ? value : undefined;
  }
}
