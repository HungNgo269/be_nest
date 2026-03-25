import {
  Inject,
  Injectable,
  UnauthorizedException,
  BadRequestException,
  ForbiddenException,
  HttpException,
  HttpStatus,
} from '@nestjs/common';
import * as argon2 from 'argon2';
import { randomInt } from 'node:crypto';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { DatabaseService } from 'src/database/database.service';
import { MAIL_PORT } from 'src/infrastructure/mail/mail.port';
import type { MailPort } from 'src/infrastructure/mail/mail.port';
import { OutboxPublisher } from 'src/infrastructure/outbox/publisher/outbox.publisher';
import { REDIS_PORT } from 'src/infrastructure/redis/redis.port';
import type { RedisPort } from 'src/infrastructure/redis/redis.port';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { SearchSyncService } from '../search-sync/search-sync.service';
import { OTP_MAX_EXCLUSIVE, OTP_MIN_VALUE } from './constants/auth.constants';
import { LoginDto } from './dto/login.dto';
import { RequestRegisterCodeDto } from './dto/request-register-code.dto';
import { RegisterDto } from './dto/register.dto';
import { buildUniqueHandle } from './helpers/handle.helper';
import type {
  AuthMetadata,
  AuthSafeUser,
  AuthSessionResult,
} from './interface/auth-session.interface';
import { normalizeIpAddress } from './utils/ip.util';
import { AuthAuditService } from './auth-audit.service';
import { AuthTokenService } from './auth-token.service';
import { AuthVerificationService } from './auth-verification.service';

@Injectable()
export class AuthService {
  private readonly registerCodeCooldownMs = 60 * 1000;
  private readonly registerCodeCooldownStore = new Map<string, number>();

  constructor(
    private readonly database: DatabaseService,
    private readonly snowflake: SnowflakeService,
    private readonly logger: MyLoggerService,
    private readonly searchSyncService: SearchSyncService,
    private readonly outboxPublisher: OutboxPublisher,
    private readonly authAuditService: AuthAuditService,
    private readonly authTokenService: AuthTokenService,
    private readonly authVerificationService: AuthVerificationService,
    @Inject(MAIL_PORT)
    private readonly mailer: MailPort,
    @Inject(REDIS_PORT)
    private readonly redis: RedisPort,
  ) {
    this.logger.setContext(AuthService.name);
  }

  private sanitizeUser<T extends { password: string }>(user: T) {
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { password: _password, ...safeUser } = user;
    return safeUser;
  }

  private generateOtpCode() {
    return String(randomInt(OTP_MIN_VALUE, OTP_MAX_EXCLUSIVE));
  }

  async requestRegisterEmailCode({ email }: RequestRegisterCodeDto) {
    await this.ensureRegisterCodeCooldownElapsed(email);

    const existingUser = await this.database.user.findUnique({
      where: { email },
    });
    if (existingUser) {
      throw new BadRequestException('This Email is already used');
    }

    const { otp, verificationToken } =
      await this.authVerificationService.createRegisterEmailCode(email);

    await this.mailer.sendRegisterCodeEmail({
      email,
      otp,
    });

    await this.markRegisterCodeRequested(email);

    return {
      message: 'Verification code sent to your email.',
      verificationToken,
    };
  }

  async register(
    credentials: RegisterDto,
    metadata?: AuthMetadata,
  ): Promise<{ user: AuthSafeUser }> {
    const {
      email,
      password,
      emailVerificationCode,
      emailVerificationToken,
      ...rest
    } = credentials;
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

    await this.authVerificationService.verifyRegisterEmailCode(
      email,
      emailVerificationCode,
      emailVerificationToken,
    );

    const hashedPassword = await argon2.hash(password, {
      type: argon2.argon2id,
    });

    const id = this.snowflake.generate().toString();

    const handle = await buildUniqueHandle(email, async (candidate) =>
      Boolean(
        await this.database.user.findUnique({ where: { handle: candidate } }),
      ),
    );

    const createdUser = await this.database.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          id,
          email,
          password: hashedPassword,
          handle,
          emailVerifiedAt: new Date(),
          ...rest,
        },
      });

      await this.searchSyncService.enqueueUserUpsert(tx, {
        id: user.id,
        name: user.name,
        handle: user.handle,
        bio: user.bio,
      });

      return user;
    });

    await this.authAuditService.logAuthEvent(
      createdUser.id,
      'REGISTER',
      authMetadata,
    );

    return { user: this.sanitizeUser(createdUser) };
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

    const tokens = await this.authTokenService.issueTokens(user.id, user.email);

    await this.database.$transaction(async (tx) => {
      await this.authTokenService.storeRefreshToken(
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

    await this.authAuditService.logAuthEvent(user.id, 'LOGIN', authMetadata);

    return {
      user: this.sanitizeUser(user),
      tokens,
      otpTriggered: shouldSendOtp,
    };
  }

  async verifyEmailToken(token: string) {
    return this.authVerificationService.verifyEmailToken(token);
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
    return this.authTokenService.issueTokens(userId, email);
  }

  async addRefreshTokenInDb(
    userId: string,
    refreshToken: string,
    userAgent: string,
  ) {
    await this.authTokenService.storeRefreshToken(
      this.database,
      userId,
      refreshToken,
      userAgent,
    );
  }

  async removeRefreshTokenInDb(userId: string) {
    await this.authTokenService.removeAllRefreshTokens(userId);
  }

  async removeSpecificRefreshToken(tokenId: string) {
    await this.authTokenService.removeSpecificRefreshToken(tokenId);
  }

  async findRefreshTokenId(
    userId: string,
    refreshToken: string,
  ): Promise<string | null> {
    return this.authTokenService.findRefreshTokenId(userId, refreshToken);
  }

  async refreshTokens(userId: string, refreshToken: string) {
    return this.authTokenService.refreshTokens(userId, refreshToken);
  }

  private buildRegisterCodeCooldownKey(email: string) {
    return `auth:register-code-cooldown:${email.trim().toLowerCase()}`;
  }

  private async ensureRegisterCodeCooldownElapsed(email: string) {
    const now = Date.now();
    const key = this.buildRegisterCodeCooldownKey(email);

    if (this.redis.isEnabled()) {
      const lastRequestedAt = await this.redis.get<string | number>(key);
      const lastRequestedAtMs = Number(lastRequestedAt);

      if (
        Number.isFinite(lastRequestedAtMs) &&
        now - lastRequestedAtMs < this.registerCodeCooldownMs
      ) {
        const waitSeconds = Math.ceil(
          (this.registerCodeCooldownMs - (now - lastRequestedAtMs)) / 1000,
        );
        throw new HttpException(
          `Please wait ${waitSeconds}s before requesting another code`,
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      return;
    }

    const lastRequestedAtMs = this.registerCodeCooldownStore.get(key);
    if (
      typeof lastRequestedAtMs === 'number' &&
      now - lastRequestedAtMs < this.registerCodeCooldownMs
    ) {
      const waitSeconds = Math.ceil(
        (this.registerCodeCooldownMs - (now - lastRequestedAtMs)) / 1000,
      );
      throw new HttpException(
        `Please wait ${waitSeconds}s before requesting another code`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    if (
      typeof lastRequestedAtMs === 'number' &&
      now - lastRequestedAtMs >= this.registerCodeCooldownMs
    ) {
      this.registerCodeCooldownStore.delete(key);
    }
  }

  private async markRegisterCodeRequested(email: string) {
    const now = Date.now();
    const key = this.buildRegisterCodeCooldownKey(email);

    if (this.redis.isEnabled()) {
      await this.redis.set(key, String(now));
      await this.redis.expire(key, this.registerCodeCooldownMs / 1000);
      return;
    }

    this.registerCodeCooldownStore.set(key, now);
  }
}
