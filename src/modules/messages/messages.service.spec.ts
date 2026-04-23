import { Test, TestingModule } from '@nestjs/testing';
import { DatabaseService } from 'src/database/database.service';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { CacheService } from 'src/infrastructure/cache/cache.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { BackendCacheService } from '../cache/backend-cache.service';
import { ConversationAccessService } from '../conversations/conversation-access.service';
import { ConversationCacheService } from '../conversations/conversation-cache.service';
import { MessagesCommandService } from './messages.command.service';
import { MessagesQueryService } from './messages.query.service';
import { MessagesService } from './messages.service';

describe('MessagesService', () => {
  let service: MessagesService;
  const databaseMock = {
    conversationParticipant: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
    },
    conversation: {
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    message: {
      create: jest.fn(),
      findUnique: jest.fn(),
      findMany: jest.fn(),
      update: jest.fn(),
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
    invalidateConversationMessages: jest.fn(),
    invalidateConversationDetail: jest.fn(),
    invalidateConversationLists: jest.fn(),
    invalidateMessageDetail: jest.fn(),
    getConversationMessagesNamespace: jest.fn().mockReturnValue('messages:list'),
    getMessageDetailNamespace: jest.fn().mockReturnValue('messages:detail'),
  };

  beforeEach(async () => {
    cacheMock.getOrLoad.mockImplementation(({ loader }) => loader());
    cacheMock.createKey.mockImplementation(
      (scope: string, input?: unknown) => `${scope}:${JSON.stringify(input)}`,
    );
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MessagesService,
        MessagesQueryService,
        MessagesCommandService,
        ConversationAccessService,
        ConversationCacheService,
        {
          provide: DatabaseService,
          useValue: databaseMock,
        },
        {
          provide: MyLoggerService,
          useValue: loggerMock,
        },
        {
          provide: SnowflakeService,
          useValue: { generate: () => BigInt(1) },
        },
        {
          provide: CacheService,
          useValue: cacheMock,
        },
        {
          provide: BackendCacheService,
          useValue: backendCacheMock,
        },
      ],
    }).compile();

    service = module.get<MessagesService>(MessagesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
