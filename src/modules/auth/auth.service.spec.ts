import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import * as argon2 from 'argon2';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { DatabaseService } from 'src/database/database.service';
import { MAIL_PORT } from 'src/infrastructure/mail/mail.port';
import { OutboxPublisher } from 'src/infrastructure/outbox/publisher/outbox.publisher';
import { REDIS_PORT } from 'src/infrastructure/redis/redis.port';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { SearchSyncService } from '../search-sync/search-sync.service';
import { AuthAuditService } from './auth-audit.service';
import { AuthService } from './auth.service';
import { AuthTokenService } from './auth-token.service';
import { AuthVerificationService } from './auth-verification.service';

jest.mock('argon2', () => ({
  verify: jest.fn(),
  hash: jest.fn(),
  argon2id: 2,
}));

describe('AuthService', () => {
  let service: AuthService;

  const databaseMock = {
    user: {
      findUnique: jest.fn(),
      create: jest.fn(),
    },
    loginLog: {
      findFirst: jest.fn(),
    },
    $transaction: jest.fn(),
  };

  const loggerMock = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  const searchSyncMock = {
    enqueueUserUpsert: jest.fn(),
  };

  const outboxPublisherMock = {
    enqueueRegisterVerificationEmail: jest.fn(),
    enqueueLoginOtpEmail: jest.fn(),
  };

  const authAuditMock = {
    logAuthEvent: jest.fn(),
  };

  const authTokenMock = {
    issueTokens: jest.fn(),
    storeRefreshToken: jest.fn(),
    removeAllRefreshTokens: jest.fn(),
    removeSpecificRefreshToken: jest.fn(),
    findRefreshTokenId: jest.fn(),
    refreshTokens: jest.fn(),
  };

  const authVerificationMock = {
    createRegisterEmailCode: jest.fn(),
    verifyRegisterEmailCode: jest.fn(),
    createEmailVerificationToken: jest.fn(),
    verifyEmailToken: jest.fn(),
  };

  const mailerMock = {
    sendRegisterCodeEmail: jest.fn(),
  };

  const redisMock = {
    isEnabled: jest.fn(),
    incr: jest.fn(),
    expire: jest.fn(),
    set: jest.fn(),
    get: jest.fn(),
    lrem: jest.fn(),
    lpush: jest.fn(),
    ltrim: jest.fn(),
    hincrby: jest.fn(),
    hset: jest.fn(),
    sadd: jest.fn(),
    lrange: jest.fn(),
    hgetall: jest.fn(),
    smembers: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    redisMock.isEnabled.mockReturnValue(true);
    redisMock.get.mockResolvedValue(null);
    redisMock.set.mockResolvedValue(undefined);
    redisMock.expire.mockResolvedValue(undefined);

    databaseMock.$transaction.mockImplementation(async (callback) =>
      callback({
        user: databaseMock.user,
        refreshToken: { create: jest.fn() },
      }),
    );
    authTokenMock.issueTokens.mockResolvedValue({
      accessToken: 'access-token',
      refreshToken: 'refresh-token',
    });
    authVerificationMock.createRegisterEmailCode.mockResolvedValue({
      otp: '123456',
      verificationToken: 'register-verification-token',
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: DatabaseService, useValue: databaseMock },
        { provide: SnowflakeService, useValue: { generate: () => BigInt(1) } },
        { provide: MyLoggerService, useValue: loggerMock },
        { provide: SearchSyncService, useValue: searchSyncMock },
        { provide: OutboxPublisher, useValue: outboxPublisherMock },
        { provide: AuthAuditService, useValue: authAuditMock },
        { provide: AuthTokenService, useValue: authTokenMock },
        { provide: AuthVerificationService, useValue: authVerificationMock },
        { provide: MAIL_PORT, useValue: mailerMock },
        { provide: REDIS_PORT, useValue: redisMock },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('throws UnauthorizedException when login password is invalid', async () => {
    databaseMock.user.findUnique.mockResolvedValueOnce({
      id: 'u1',
      email: 'john@example.com',
      password: 'hashed',
      emailVerifiedAt: new Date(),
    });
    (argon2.verify as jest.Mock).mockResolvedValueOnce(false);

    await expect(
      service.login({ email: 'john@example.com', password: 'wrong-pass' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('sends register code before account creation', async () => {
    databaseMock.user.findUnique.mockResolvedValueOnce(null);

    await expect(
      service.requestRegisterEmailCode({ email: 'john@example.com' }),
    ).resolves.toEqual({
      message: 'Verification code sent to your email.',
      verificationToken: 'register-verification-token',
    });

    expect(authVerificationMock.createRegisterEmailCode).toHaveBeenCalledWith(
      'john@example.com',
    );
    expect(mailerMock.sendRegisterCodeEmail).toHaveBeenCalledWith({
      email: 'john@example.com',
      otp: '123456',
    });
    expect(redisMock.set).toHaveBeenCalled();
    expect(redisMock.expire).toHaveBeenCalledWith(
      'auth:register-code-cooldown:john@example.com',
      60,
    );
  });

  it('blocks repeated register code requests within 60 seconds', async () => {
    redisMock.get.mockResolvedValueOnce(String(Date.now()));

    await expect(
      service.requestRegisterEmailCode({ email: 'john@example.com' }),
    ).rejects.toThrow('Please wait');

    expect(databaseMock.user.findUnique).not.toHaveBeenCalled();
    expect(mailerMock.sendRegisterCodeEmail).not.toHaveBeenCalled();
  });

  it('delegates refresh token renewal to AuthTokenService', async () => {
    authTokenMock.refreshTokens.mockRejectedValueOnce(
      new ForbiddenException('Access Denied'),
    );

    await expect(
      service.refreshTokens('u1', 'invalid-rt'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(authTokenMock.refreshTokens).toHaveBeenCalledWith(
      'u1',
      'invalid-rt',
    );
  });

  it('creates handle from email login name with lowercase and no accents', async () => {
    databaseMock.user.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    (argon2.hash as jest.Mock).mockResolvedValue('hashed-pass');
    databaseMock.user.create.mockResolvedValueOnce({
      id: '1',
      email: 'Nguyá»…n.VÄƒn@example.com',
      handle: 'nguyenvan',
      password: 'hashed-pass',
      name: 'Any Name',
      gender: 'MALE',
      bio: null,
      avatarUrl: null,
      latitude: null,
      longitude: null,
      emailVerifiedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await service.register({
      name: 'Any Name',
      email: 'Nguyá»…n.VÄƒn@example.com',
      gender: 'MALE',
      password: 'password123',
      emailVerificationCode: '123456',
      emailVerificationToken: 'verification-token',
    });

    expect(authVerificationMock.verifyRegisterEmailCode).toHaveBeenCalledWith(
      'Nguyá»…n.VÄƒn@example.com',
      '123456',
      'verification-token',
    );
    expect(databaseMock.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          handle: 'nguyanvan',
          emailVerifiedAt: expect.any(Date),
        }),
      }),
    );
    expect(authAuditMock.logAuthEvent).toHaveBeenCalledWith(
      '1',
      'REGISTER',
      expect.any(Object),
    );
  });

  it('adds numeric suffix when generated handle already exists', async () => {
    databaseMock.user.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ id: 'u-existing', handle: 'john' })
      .mockResolvedValueOnce(null);
    (argon2.hash as jest.Mock).mockResolvedValue('hashed-pass');
    databaseMock.user.create.mockResolvedValueOnce({
      id: '1',
      email: 'john@example.com',
      handle: 'john1',
      password: 'hashed-pass',
      name: 'John Name',
      gender: 'MALE',
      bio: null,
      avatarUrl: null,
      latitude: null,
      longitude: null,
      emailVerifiedAt: new Date(),
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await service.register({
      name: 'John Name',
      email: 'john@example.com',
      gender: 'MALE',
      password: 'password123',
      emailVerificationCode: '123456',
      emailVerificationToken: 'verification-token',
    });

    expect(databaseMock.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          handle: 'john1',
        }),
      }),
    );
  });
});
