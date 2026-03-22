import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { DatabaseService } from 'src/database/database.service';
import { JwtService } from '@nestjs/jwt';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import * as argon2 from 'argon2';
import { GeoIpService } from './geo-ip.service';
import { SearchSyncService } from '../search-sync/search-sync.service';
import { OutboxPublisher } from 'src/infrastructure/outbox/publisher/outbox.publisher';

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
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    loginLog: {
      create: jest.fn(),
      findFirst: jest.fn(),
    },
    refreshToken: {
      findMany: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
      deleteMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const jwtMock = {
    signAsync: jest.fn(),
    decode: jest.fn(),
    verifyAsync: jest.fn(),
  };
  const loggerMock = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };
  const geoIpServiceMock = {
    resolveGeoFromIp: jest.fn(),
  };
  const searchSyncMock = {
    enqueueUserUpsert: jest.fn(),
  };
  const outboxPublisherMock = {
    enqueueRegisterVerificationEmail: jest.fn(),
    enqueueLoginOtpEmail: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    databaseMock.$transaction.mockImplementation(async (callback) =>
      callback(databaseMock),
    );
    jwtMock.signAsync.mockResolvedValue('token');

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: DatabaseService, useValue: databaseMock },
        { provide: JwtService, useValue: jwtMock },
        { provide: SnowflakeService, useValue: { generate: () => BigInt(1) } },
        { provide: MyLoggerService, useValue: loggerMock },
        { provide: GeoIpService, useValue: geoIpServiceMock },
        { provide: SearchSyncService, useValue: searchSyncMock },
        { provide: OutboxPublisher, useValue: outboxPublisherMock },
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

  it('throws ForbiddenException when refresh token does not match stored token', async () => {
    databaseMock.user.findUnique.mockResolvedValueOnce({
      id: 'u1',
      email: 'john@example.com',
      password: 'hashed',
    });
    databaseMock.refreshToken.findMany.mockResolvedValueOnce([
      {
        id: 'rt1',
        token: 'hashed-rt',
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        deviceInfo: 'Chrome',
      },
    ]);
    (argon2.verify as jest.Mock).mockResolvedValueOnce(false);

    await expect(
      service.refreshTokens('u1', 'invalid-rt'),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  it('creates handle from email login name with lowercase and no accents', async () => {
    databaseMock.user.findUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(null);
    (argon2.hash as jest.Mock).mockResolvedValue('hashed-pass');
    databaseMock.user.create.mockResolvedValueOnce({
      id: '1',
      email: 'Nguyễn.Văn@example.com',
      handle: 'nguyenvan',
      password: 'hashed-pass',
      name: 'Any Name',
      gender: 'MALE',
      bio: null,
      avatarUrl: null,
      latitude: null,
      longitude: null,
      emailVerifiedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await service.register({
      name: 'Any Name',
      email: 'Nguyễn.Văn@example.com',
      gender: 'MALE',
      password: 'password123',
    });

    expect(databaseMock.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({
          handle: 'nguyenvan',
        }),
      }),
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
      emailVerifiedAt: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await service.register({
      name: 'John Name',
      email: 'john@example.com',
      gender: 'MALE',
      password: 'password123',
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
