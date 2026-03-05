import {
  Injectable,
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { DatabaseService } from 'src/database/database.service';
import {  OwnershipMetadata } from '../decorators/check-ownership.decorator';
import { CHECK_OWNERSHIP_KEY } from '../constants/owner.constants';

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

    const request = context.switchToHttp().getRequest();
    const user = request.user;
    const resourceId = request.params.id;

    if (!user || !user.id || !resourceId) {
      return false; 
    }

    const { model, ownerField } = metadata;

    const entity = await this.getEntity(model, resourceId);

    if (!entity) {
      throw new NotFoundException(`${model} not found`);
    }

    const ownerFields = Array.isArray(ownerField) ? ownerField : [ownerField];
    let isOwner = false;

    for (const field of ownerFields) {
      const entityOwnerId = this.resolveField(entity, field);
      if (entityOwnerId === user.id) {
        isOwner = true;
        break;
      }
    }

    if (!isOwner) {
      throw new ForbiddenException(`You can only modify your own ${model}`);
    }

    return true;
  }

  private async getEntity(model: string, id: string) {
    switch (model) {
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

  private resolveField(entity: any, path: string): string | undefined {
    return path.split('.').reduce((acc, part) => {
      return acc && acc[part] !== undefined ? acc[part] : undefined;
    }, entity);
  }
}
