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

  handleRequest<TUser>(
    err: unknown,
    user: TUser | null | false,
  ): TUser | undefined {
    // Don't throw on missing/invalid token; just return undefined.
    if (err || !user) {
      return undefined;
    }
    return user;
  }
}
