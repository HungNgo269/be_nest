import { Test, TestingModule } from '@nestjs/testing';
import { REDIS_PORT } from 'src/infrastructure/redis/redis.port';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { CacheMetricsService } from './cache-metrics.service';
import { CacheService } from './cache.service';
import { CacheVersionService } from './cache-version.service';

describe('CacheService', () => {
  let service: CacheService;

  const redisMock = {
    isEnabled: jest.fn(),
    get: jest.fn(),
    set: jest.fn(),
    expire: jest.fn(),
    del: jest.fn(),
    incr: jest.fn(),
  };
  const loggerMock = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    delete process.env.CACHE_DISABLED;
    redisMock.isEnabled.mockReturnValue(true);
    redisMock.incr.mockResolvedValue(1);
    redisMock.del.mockResolvedValue(1);

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CacheService,
        CacheVersionService,
        CacheMetricsService,
        { provide: REDIS_PORT, useValue: redisMock },
        { provide: MyLoggerService, useValue: loggerMock },
      ],
    }).compile();

    service = module.get<CacheService>(CacheService);
  });

  it('loads from source and writes to redis on cache miss', async () => {
    const loader = jest.fn().mockResolvedValue({ ok: true });
    redisMock.get.mockResolvedValueOnce(null);

    const result = await service.getOrLoad({
      key: 'sample:key',
      ttlSeconds: 60,
      loader,
    });

    expect(loader).toHaveBeenCalledTimes(1);
    expect(redisMock.set).toHaveBeenCalledWith(
      'cache:sample:key',
      JSON.stringify({ ok: true }),
    );
    expect(redisMock.expire).toHaveBeenCalledWith('cache:sample:key', 60);
    expect(result).toEqual({ ok: true });
  });

  it('returns cached payload and revives date values on cache hit', async () => {
    redisMock.get.mockResolvedValueOnce(
      JSON.stringify({ createdAt: '2026-01-01T00:00:00.000Z' }),
    );

    const result = await service.getOrLoad({
      key: 'sample:key',
      ttlSeconds: 60,
      loader: jest.fn(),
    });

    expect(result).toEqual({
      createdAt: new Date('2026-01-01T00:00:00.000Z'),
    });
  });

  it('bypasses redis completely when CACHE_DISABLED is true', async () => {
    process.env.CACHE_DISABLED = 'true';
    const loader = jest.fn().mockResolvedValue({ ok: true });

    const result = await service.getOrLoad({
      key: 'sample:key',
      ttlSeconds: 60,
      loader,
    });

    expect(redisMock.get).not.toHaveBeenCalled();
    expect(redisMock.set).not.toHaveBeenCalled();
    expect(loader).toHaveBeenCalledTimes(1);
    expect(result).toEqual({ ok: true });
  });
});
