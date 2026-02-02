import { Test, TestingModule } from '@nestjs/testing';
import { DatabaseService } from './database.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';

describe('DatabaseService', () => {
  let service: DatabaseService;
  const loggerMock = {
    setContext: () => {},
    log: () => {},
    warn: () => {},
    error: () => {},
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DatabaseService,
        { provide: MyLoggerService, useValue: loggerMock },
      ],
    }).compile();

    service = module.get<DatabaseService>(DatabaseService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
