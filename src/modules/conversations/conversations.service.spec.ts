import { Test, TestingModule } from '@nestjs/testing';
import { ConversationsService } from './conversations.service';
import { DatabaseService } from 'src/database/database.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { CacheService } from 'src/infrastructure/cache/cache.service';
import { BackendCacheService } from '../cache/backend-cache.service';
import { ConversationAccessService } from './conversation-access.service';
import { ConversationCacheService } from './conversation-cache.service';
import { ConversationsCommandService } from './conversations.command.service';
import { ConversationsQueryService } from './conversations.query.service';

describe('ConversationsService', () => {
  let service: ConversationsService;
  const databaseMock = {
    conversation: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    conversationParticipant: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
      createMany: jest.fn(),
    },
    message: {
      findUnique: jest.fn(),
    },
    user: {
      findMany: jest.fn(),
    },
    $transaction: jest.fn(),
  };
  const loggerMock = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
  };
  const cacheMock = {
    getOrLoad: jest.fn(),
    createKey: jest.fn(),
  };
  const backendCacheMock = {
    invalidateConversationLists: jest.fn(),
    invalidateConversationDetail: jest.fn(),
    getConversationListNamespace: jest.fn().mockReturnValue('conversations:list'),
    getConversationDetailNamespace: jest
      .fn()
      .mockReturnValue('conversations:detail'),
  };

  beforeEach(async () => {
    cacheMock.getOrLoad.mockImplementation(({ loader }) => loader());
    cacheMock.createKey.mockImplementation(
      (scope: string, input?: unknown) => `${scope}:${JSON.stringify(input)}`,
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConversationsService,
        ConversationsQueryService,
        ConversationsCommandService,
        ConversationAccessService,
        ConversationCacheService,
        { provide: DatabaseService, useValue: databaseMock },
        { provide: MyLoggerService, useValue: loggerMock },
        { provide: SnowflakeService, useValue: { generate: () => BigInt(1) } },
        { provide: CacheService, useValue: cacheMock },
        { provide: BackendCacheService, useValue: backendCacheMock },
      ],
    }).compile();

    service = module.get<ConversationsService>(ConversationsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
