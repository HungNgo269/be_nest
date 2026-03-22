import {
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { randomInt } from 'node:crypto';
import type { AuthEvent, Prisma } from '@prisma/client';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { DatabaseService } from 'src/database/database.service';
import { OutboxPublisher } from 'src/infrastructure/outbox/publisher/outbox.publisher';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { SearchSyncService } from '../search-sync/search-sync.service';
import {
  ACCESS_TOKEN_EXPIRES_IN,
  EMAIL_VERIFICATION_EXPIRES_IN,
  EMAIL_VERIFICATION_PURPOSE,
  OTP_MAX_EXCLUSIVE,
  OTP_MIN_VALUE,
  REFRESH_TOKEN_EXPIRES_DAYS,
  REFRESH_TOKEN_EXPIRES_IN,
  REFRESH_TOKEN_RENEW_THRESHOLD_MS,
  UNKNOWN_DEVICE,
} from './constants/auth.constants';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { GeoIpService } from './geo-ip.service';
import { buildUniqueHandle } from './helpers/handle.helper';
import type {
  AuthMetadata,
  AuthSessionResult,
  EmailVerificationTokenPayload,
} from './interface/auth-session.interface';
import { normalizeIpAddress } from './utils/ip.util';

@Injectable()
export class AuthService {
  constructor(
    private readonly database: DatabaseService,
    private readonly jwtService: JwtService,
    private readonly snowflake: SnowflakeService,
    private readonly logger: MyLoggerService,
    private readonly geoIpService: GeoIpService,
    private readonly searchSyncService: SearchSyncService,
    private readonly outboxPublisher: OutboxPublisher,
  ) {
    this.logger.setContext(AuthService.name);
  }

  private async logAuthEvent(
    userId: string,
    event: AuthEvent,
    metadata?: AuthMetadata,
  ) {
    const ipAddress = normalizeIpAddress(metadata?.ip);
    const geo = await this.geoIpService.resolveGeoFromIp(ipAddress);

    try {
      await this.database.loginLog.create({
        data: {
          userId,
          event,
          ipAddress,
          ipLat: geo?.ipLat ?? null,
          ipLng: geo?.ipLng ?? null,
          ipCity: geo?.ipCity ?? null,
          ipRegion: geo?.ipRegion ?? null,
          ipCountry: geo?.ipCountry ?? null,
          ipIsp: geo?.ipIsp ?? null,
        },
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown login log error';
      this.logger.warn(
        `Failed to write auth log for user ${userId}: ${message}`,
      );
    }
  }

  private sanitizeUser<T extends { password: string }>(user: T) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _password, ...safeUser } = user;
    return safeUser;
  }

  private async createEmailVerificationToken(userId: string, email: string) {
    return this.jwtService.signAsync(
      {
        userId,
        email,
        purpose: EMAIL_VERIFICATION_PURPOSE,
      },
      {
        secret:
          process.env.JWT_EMAIL_VERIFICATION_SECRET ??
          (process.env.JWT_ACCESS_SECRET as string),
        expiresIn: EMAIL_VERIFICATION_EXPIRES_IN,
      },
    );
  }

  private generateOtpCode() {
    return String(randomInt(OTP_MIN_VALUE, OTP_MAX_EXCLUSIVE));
  }

  private async addRefreshTokenInTx(
    tx: Prisma.TransactionClient,
    userId: string,
    refreshToken: string,
    userAgent: string,
  ) {
    const hashedRefreshToken = await argon2.hash(refreshToken, {
      type: argon2.argon2id,
    });
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_EXPIRES_DAYS);

    await tx.refreshToken.create({
      data: {
        userId,
        token: hashedRefreshToken,
        expiresAt,
        deviceInfo: userAgent || UNKNOWN_DEVICE,
      },
    });
  }

  async register(
    credentials: RegisterDto,
    metadata?: AuthMetadata,
  ): Promise<AuthSessionResult> {
    const { email, password, ...rest } = credentials;
    const authMetadata: AuthMetadata = {
      ip: metadata?.ip,
      userAgent: metadata?.userAgent,
    };

    const existingUser = await this.database.user.findUnique({
      where: { email },
    });
    if (existingUser) {
      throw new BadRequestException('This Email is already used');
    }

    const hashedPassword = await argon2.hash(password, {
      type: argon2.argon2id,
    });

    const id = this.snowflake.generate().toString();

    const handle = await buildUniqueHandle(email, async (candidate) =>
      Boolean(
        await this.database.user.findUnique({ where: { handle: candidate } }),
      ),
    );

    const verificationToken = await this.createEmailVerificationToken(
      id,
      email,
    );
    const tokens = await this.getTokens(id, email);

    const createdUser = await this.database.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          id,
          email,
          password: hashedPassword,
          handle,
          ...rest,
        },
      });

      await this.searchSyncService.enqueueUserUpsert(tx, {
        id: user.id,
        name: user.name,
        handle: user.handle,
        bio: user.bio,
      });

      await this.outboxPublisher.enqueueRegisterVerificationEmail(
        tx,
        user.id,
        user.email,
        verificationToken,
      );

      await this.addRefreshTokenInTx(
        tx,
        user.id,
        tokens.refreshToken,
        authMetadata.userAgent ?? '',
      );

      return user;
    });

    await this.logAuthEvent(createdUser.id, 'REGISTER', authMetadata);

    return {
      user: this.sanitizeUser(createdUser),
      tokens,
      otpTriggered: false,
    };
  }

  async login(
    credentials: LoginDto,
    metadata?: AuthMetadata,
  ): Promise<AuthSessionResult> {
    const { email, password } = credentials;
    const authMetadata: AuthMetadata = {
      ip: metadata?.ip,
      userAgent: metadata?.userAgent,
    };

    const user = await this.database.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException('Wrong credentials');
    }

    const isPasswordValid = await argon2.verify(user.password, password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Wrong credentials');
    }

    if (!user.emailVerifiedAt) {
      throw new ForbiddenException(
        'Please verify your email before logging in',
      );
    }

    const currentIp = normalizeIpAddress(authMetadata.ip);
    const lastLogin = await this.database.loginLog.findFirst({
      where: {
        userId: user.id,
        event: 'LOGIN',
      },
      orderBy: { createdAt: 'desc' },
      select: {
        ipAddress: true,
      },
    });

    const lastIp = normalizeIpAddress(lastLogin?.ipAddress);
    const shouldSendOtp = Boolean(currentIp && lastIp && currentIp !== lastIp);
    const otpCode = shouldSendOtp ? this.generateOtpCode() : null;

    const tokens = await this.getTokens(user.id, user.email);

    await this.database.$transaction(async (tx) => {
      await this.addRefreshTokenInTx(
        tx,
        user.id,
        tokens.refreshToken,
        authMetadata.userAgent ?? '',
      );

      if (shouldSendOtp && otpCode) {
        await this.outboxPublisher.enqueueLoginOtpEmail(
          tx,
          user.id,
          user.email,
          otpCode,
          currentIp,
        );
      }
    });

    await this.logAuthEvent(user.id, 'LOGIN', authMetadata);

    return {
      user: this.sanitizeUser(user),
      tokens,
      otpTriggered: shouldSendOtp,
    };
  }

  async verifyEmailToken(token: string) {
    if (!token) {
      throw new BadRequestException('Verification token is required');
    }

    try {
      const payload =
        await this.jwtService.verifyAsync<EmailVerificationTokenPayload>(
          token,
          {
            secret:
              process.env.JWT_EMAIL_VERIFICATION_SECRET ??
              (process.env.JWT_ACCESS_SECRET as string),
          },
        );

      if (payload.purpose !== EMAIL_VERIFICATION_PURPOSE) {
        throw new BadRequestException('Invalid verification token');
      }

      const user = await this.database.user.findUnique({
        where: {
          id: payload.userId,
        },
      });

      if (!user || user.email !== payload.email) {
        throw new BadRequestException('Invalid verification token');
      }

      if (!user.emailVerifiedAt) {
        await this.database.user.update({
          where: { id: user.id },
          data: {
            emailVerifiedAt: new Date(),
          },
        });
      }

      return {
        message: 'Email verified successfully',
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      throw new BadRequestException('Invalid or expired verification token');
    }
  }

  async logout(credentials: LoginDto) {
    const { email, password } = credentials;

    const user = await this.database.user.findUnique({
      where: { email },
    });

    if (!user) {
      throw new UnauthorizedException('Wrong credentials');
    }

    const isPasswordValid = await argon2.verify(user.password, password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Wrong credentials');
    }

    return this.sanitizeUser(user);
  }

  async validateUser(email: string, password: string) {
    const user = await this.database.user.findUnique({
      where: { email },
    });

    if (!user) {
      return null;
    }

    const isPasswordValid = await argon2.verify(user.password, password);
    if (!isPasswordValid) {
      return null;
    }

    return this.sanitizeUser(user);
  }

  async getTokens(userId: string, email: string) {
    const [accessToken, refreshToken] = await Promise.all([
      this.jwtService.signAsync(
        { userId, email },
        {
          secret: process.env.JWT_ACCESS_SECRET as string,
          expiresIn: ACCESS_TOKEN_EXPIRES_IN,
        },
      ),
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

  async addRefreshTokenInDb(
    userId: string,
    refreshToken: string,
    userAgent: string,
  ) {
    const hashedRefreshToken = await argon2.hash(refreshToken, {
      type: argon2.argon2id,
    });
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + REFRESH_TOKEN_EXPIRES_DAYS);
    await this.database.refreshToken.create({
      data: {
        userId: userId,
        token: hashedRefreshToken,
        expiresAt: expiresAt,
        deviceInfo: userAgent || UNKNOWN_DEVICE,
      },
    });
  }

  async removeRefreshTokenInDb(userId: string) {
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
    const tokensStored = await this.database.refreshToken.findMany({
      where: { userId },
    });

    if (!tokensStored.length) return null;

    const matchedToken = await Promise.any(
      tokensStored.map(async (tokenStored) => {
        const isValid = await argon2.verify(tokenStored.token, refreshToken);
        if (isValid) return tokenStored;
        throw new Error();
      }),
    ).catch(() => null);

    return matchedToken?.id || null;
  }

  async refreshTokens(userId: string, refreshToken: string) {
    const user = await this.database.user.findUnique({
      where: { id: userId },
    });
    if (!user) throw new ForbiddenException('Access Denied');

    const tokensStored = await this.database.refreshToken.findMany({
      where: { userId },
    });

    if (!tokensStored.length) throw new ForbiddenException('Access Denied');

    const matchedToken = await Promise.any(
      tokensStored.map(async (tokenStored) => {
        const isValid = await argon2.verify(tokenStored.token, refreshToken);
        if (isValid) return tokenStored;
        throw new Error();
      }),
    ).catch(() => null);

    if (!matchedToken) throw new ForbiddenException('Access Denied');

    try {
      // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
      const decoded = this.jwtService.decode(refreshToken);

      // eslint-disable-next-line @typescript-eslint/no-unsafe-member-access
      if (!decoded || (decoded.exp && decoded.exp * 1000 < Date.now())) {
        throw new ForbiddenException('Refresh token expired');
      }
    } catch (error) {
      if (error instanceof ForbiddenException) throw error;
      throw new ForbiddenException('Invalid refresh token');
    }

    const now = new Date();
    const expiresIn = matchedToken.expiresAt.getTime() - now.getTime();

    if (expiresIn < REFRESH_TOKEN_RENEW_THRESHOLD_MS) {
      await this.database.refreshToken.delete({
        where: { id: matchedToken.id },
      });

      const tokens = await this.getTokens(user.id, user.email);
      await this.addRefreshTokenInDb(
        user.id,
        tokens.refreshToken,
        matchedToken.deviceInfo ?? UNKNOWN_DEVICE,
      );
      return tokens;
    }

    const payload = { userId: user.id, email: user.email };
    const accessToken = await this.jwtService.signAsync(payload, {
      secret: process.env.JWT_ACCESS_SECRET as string,
      expiresIn: ACCESS_TOKEN_EXPIRES_IN,
    });

    return {
      accessToken,
      refreshToken: null,
    };
  }
}
