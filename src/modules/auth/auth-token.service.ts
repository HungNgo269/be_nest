import { ForbiddenException, Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { DatabaseService } from 'src/database/database.service';
import {
  ACCESS_TOKEN_EXPIRES_IN,
  REFRESH_TOKEN_EXPIRES_DAYS,
  REFRESH_TOKEN_EXPIRES_IN,
  REFRESH_TOKEN_RENEW_THRESHOLD_MS,
  UNKNOWN_DEVICE,
} from './constants/auth.constants';
import type { SessionTokens } from './interface/auth-session.interface';

type RefreshTokenCreateWriter = {
  refreshToken: Pick<Prisma.TransactionClient['refreshToken'], 'create'>;
};

type StoredRefreshToken = {
  id: string;
  token: string;
  expiresAt: Date;
  deviceInfo: string | null;
};

@Injectable()
export class AuthTokenService {
  constructor(
    private readonly database: DatabaseService,
    private readonly jwtService: JwtService,
  ) {}

  async issueTokens(userId: string, email: string): Promise<SessionTokens> {
    const [accessToken, refreshToken] = await Promise.all([
      this.signAccessToken(userId, email),
      this.jwtService.signAsync(
        { userId, email },
        {
          secret: process.env.JWT_REFRESH_SECRET as string,
          expiresIn: REFRESH_TOKEN_EXPIRES_IN,
        },
      ),
    ]);

    return {
      accessToken,
      refreshToken,
    };
  }

  async storeRefreshToken(
    writer: RefreshTokenCreateWriter,
    userId: string,
    refreshToken: string,
    userAgent: string,
  ) {
    const hashedRefreshToken = await argon2.hash(refreshToken, {
      type: argon2.argon2id,
    });
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_EXPIRES_DAYS);

    await writer.refreshToken.create({
      data: {
        userId,
        token: hashedRefreshToken,
        expiresAt,
        deviceInfo: userAgent || UNKNOWN_DEVICE,
      },
    });
  }

  async removeAllRefreshTokens(userId: string) {
    await this.database.refreshToken.deleteMany({
      where: { userId },
    });
  }

  async removeSpecificRefreshToken(tokenId: string) {
    await this.database.refreshToken.delete({
      where: { id: tokenId },
    });
  }

  async findRefreshTokenId(
    userId: string,
    refreshToken: string,
  ): Promise<string | null> {
    const matchedToken = await this.findMatchingRefreshToken(
      userId,
      refreshToken,
    );
    return matchedToken?.id ?? null;
  }

  async refreshTokens(userId: string, refreshToken: string) {
    const user = await this.database.user.findUnique({
      where: { id: userId },
    });
    if (!user) {
      throw new ForbiddenException('Access Denied');
    }

    await this.assertRefreshTokenIsValid(refreshToken);

    const matchedToken = await this.findMatchingRefreshToken(
      userId,
      refreshToken,
    );
    if (!matchedToken) {
      throw new ForbiddenException('Access Denied');
    }

    const expiresIn = matchedToken.expiresAt.getTime() - Date.now();

    if (expiresIn < REFRESH_TOKEN_RENEW_THRESHOLD_MS) {
      await this.removeSpecificRefreshToken(matchedToken.id);

      const tokens = await this.issueTokens(user.id, user.email);
      await this.storeRefreshToken(
        this.database,
        user.id,
        tokens.refreshToken,
        matchedToken.deviceInfo ?? UNKNOWN_DEVICE,
      );

      return tokens;
    }

    return {
      accessToken: await this.signAccessToken(user.id, user.email),
      refreshToken: null,
    };
  }

  private async signAccessToken(userId: string, email: string) {
    return this.jwtService.signAsync(
      { userId, email },
      {
        secret: process.env.JWT_ACCESS_SECRET as string,
        expiresIn: ACCESS_TOKEN_EXPIRES_IN,
      },
    );
  }

  private async findMatchingRefreshToken(
    userId: string,
    refreshToken: string,
  ): Promise<StoredRefreshToken | null> {
    const tokensStored = await this.database.refreshToken.findMany({
      where: { userId },
    });

    if (!tokensStored.length) {
      return null;
    }

    return Promise.any(
      tokensStored.map(async (tokenStored) => {
        const isValid = await argon2.verify(tokenStored.token, refreshToken);
        if (isValid) {
          return tokenStored;
        }

        throw new Error('Refresh token mismatch');
      }),
    ).catch(() => null);
  }

  private async assertRefreshTokenIsValid(refreshToken: string) {
    try {
      await this.jwtService.verifyAsync(refreshToken, {
        secret: process.env.JWT_REFRESH_SECRET as string,
      });
    } catch {
      throw new ForbiddenException('Invalid refresh token');
    }
  }
}
