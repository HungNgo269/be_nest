import { Test, TestingModule } from '@nestjs/testing';
import { ConversationsService } from './conversations.service';
import { DatabaseService } from 'src/database/database.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';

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

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ConversationsService,
        { provide: DatabaseService, useValue: databaseMock },
        { provide: MyLoggerService, useValue: loggerMock },
        { provide: SnowflakeService, useValue: { generate: () => BigInt(1) } },
      ],
    }).compile();

    service = module.get<ConversationsService>(ConversationsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
