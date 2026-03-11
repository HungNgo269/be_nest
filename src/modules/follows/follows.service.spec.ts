import { Test, TestingModule } from '@nestjs/testing';
import { FollowsService } from './follows.service';
import { DatabaseService } from 'src/database/database.service';
import { SnowflakeService } from 'src/common/snowflake/snowflake.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { NotificationsService } from '../notifications/notifications.service';

describe('FollowsService', () => {
  let service: FollowsService;
  const databaseMock = {
    follow: {
      findUnique: jest.fn(),
      create: jest.fn(),
      delete: jest.fn(),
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
        FollowsService,
        { provide: DatabaseService, useValue: databaseMock },
        { provide: SnowflakeService, useValue: { generate: () => BigInt(1) } },
        { provide: MyLoggerService, useValue: loggerMock },
        { provide: NotificationsService, useValue: notificationsMock },
      ],
    }).compile();

    service = module.get<FollowsService>(FollowsService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
