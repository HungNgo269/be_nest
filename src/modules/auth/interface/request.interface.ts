import { Request } from 'express';

export interface JwtPayload {
  userId: string;
  email: string;
}

export interface RefreshTokenPayload extends JwtPayload {
  refreshToken: string;
}

export interface RequestWithUser extends Request {
  user: JwtPayload;
}

export interface RequestWithRefreshToken extends Request {
  user: RefreshTokenPayload;
}
