import { Injectable, ForbiddenException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { Request } from 'express';
import { AUTH_COOKIE_REFRESH_TOKEN } from '../constants/auth.constants';

@Injectable()
export class RefreshTokenStrategy extends PassportStrategy(
  Strategy,
  'jwt-refresh',
) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (req: Request) => {
          let token = null;
          if (req && req.cookies) {
            // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
            token = req.cookies[AUTH_COOKIE_REFRESH_TOKEN];
          }
          return token;
        },
      ]),
      secretOrKey: process.env.JWT_REFRESH_SECRET as string,
      passReqToCallback: true,
    });
  }

  validate(req: Request, payload: any) {
    // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
    const refreshToken = req.cookies[AUTH_COOKIE_REFRESH_TOKEN];
    if (!refreshToken) throw new ForbiddenException('Refresh token malformed');
    // eslint-disable-next-line @typescript-eslint/no-unsafe-return
    return {
      ...payload,
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      refreshToken,
    };
  }
}
