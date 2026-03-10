import { Redis } from '@upstash/redis';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { RedisService } from './redis.service';

jest.mock('@upstash/redis', () => ({
  Redis: jest.fn().mockImplementation(() => ({})),
}));

describe('RedisService', () => {
  const loggerMock: Pick<MyLoggerService, 'setContext' | 'warn'> = {
    setContext: jest.fn(),
    warn: jest.fn(),
  };

  const previousUrl = process.env.UPSTASH_REDIS_REST_URL;
  const previousToken = process.env.UPSTASH_REDIS_REST_TOKEN;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env.UPSTASH_REDIS_REST_URL = previousUrl;
    process.env.UPSTASH_REDIS_REST_TOKEN = previousToken;
  });

  afterAll(() => {
    process.env.UPSTASH_REDIS_REST_URL = previousUrl;
    process.env.UPSTASH_REDIS_REST_TOKEN = previousToken;
  });

  it('returns disabled state when redis env is missing', () => {
    delete process.env.UPSTASH_REDIS_REST_URL;
    delete process.env.UPSTASH_REDIS_REST_TOKEN;

    const service = new RedisService(loggerMock as MyLoggerService);

    expect(service.isEnabled()).toBe(false);
    expect(service.getClient()).toBeNull();
    expect(loggerMock.warn).toHaveBeenCalledTimes(1);
    expect(Redis).not.toHaveBeenCalled();
  });

  it('builds redis client when env exists', () => {
    process.env.UPSTASH_REDIS_REST_URL = 'https://test.upstash.io';
    process.env.UPSTASH_REDIS_REST_TOKEN = 'token';

    const service = new RedisService(loggerMock as MyLoggerService);

    expect(service.isEnabled()).toBe(true);
    expect(service.getClient()).not.toBeNull();
    expect(Redis).toHaveBeenCalledWith({
      url: 'https://test.upstash.io',
      token: 'token',
    });
  });
});
