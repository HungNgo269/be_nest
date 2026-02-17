import { Test, TestingModule } from '@nestjs/testing';
import { DatabaseService } from 'src/database/database.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { MesssagesService } from './messsages.service';

describe('MesssagesService', () => {
  let service: MesssagesService;
  const databaseMock = {
    conversationParticipant: {
      findUnique: jest.fn(),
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

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MesssagesService,
        {
          provide: DatabaseService,
          useValue: databaseMock,
        },
        {
          provide: MyLoggerService,
          useValue: loggerMock,
        },
      ],
    }).compile();

    service = module.get<MesssagesService>(MesssagesService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
