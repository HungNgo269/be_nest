import { Test, TestingModule } from '@nestjs/testing';
import { FriendsService } from './friends.service';
import { DatabaseService } from 'src/database/database.service';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { NotificationsService } from '../notifications/notifications.service';

describe('FriendsService', () => {
  let service: FriendsService;
  const databaseMock = {
    friendship: {
      findMany: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      delete: jest.fn(),
    },
    follow: {
      findMany: jest.fn(),
    },
  };
  const loggerMock = {
    log: jest.fn(),
  };
  const notificationsMock = {
    createAndDispatch: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        FriendsService,
        { provide: DatabaseService, useValue: databaseMock },
        { provide: SnowflakeService, useValue: { generate: () => BigInt(1) } },
        { provide: MyLoggerService, useValue: loggerMock },
        { provide: NotificationsService, useValue: notificationsMock },
      ],
    }).compile();

    service = module.get<FriendsService>(FriendsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
