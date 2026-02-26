import { Injectable, ExecutionContext } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/**
 * Like JwtAuthGuard, but does NOT reject unauthenticated requests.
 * If a valid JWT is present, `req.user` is populated.
 * If not, the request proceeds with `req.user = undefined`.
 */
@Injectable()
export class OptionalJwtAuthGuard extends AuthGuard('jwt') {
  canActivate(context: ExecutionContext) {
    return super.canActivate(context);
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  handleRequest<TUser = any>(err: any, user: any, _info: any): TUser {
    // Don't throw on missing/invalid token — just return undefined
    if (err || !user) {
      return undefined as any;
    }
    return user as TUser;
  }
}
