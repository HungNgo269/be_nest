import { Injectable } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import type { Request } from 'express';
import { AUTH_COOKIE_ACCESS_TOKEN } from '../constants/auth.constants';
import type { JwtPayload } from '../interface/request.interface';

const cookieExtractor = (req: Request): string | null => {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-return
  return req.cookies?.[AUTH_COOKIE_ACCESS_TOKEN] || null;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        cookieExtractor,
        ExtractJwt.fromAuthHeaderAsBearerToken(),
      ]),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_ACCESS_SECRET as string,
    });
  }

  validate(payload: JwtPayload) {
    return {
      id: payload.userId,
      userId: payload.userId,
      email: payload.email,
    };
  }
}
