import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from './users.controller';
import { MyLoggerService } from 'src/my-logger/my-logger.service';

describe('UsersController', () => {
  let controller: UsersController;
  const loggerMock = {
    setContext: () => {},
    log: () => {},
    warn: () => {},
    error: () => {},
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: MyLoggerService, useValue: loggerMock }],
    }).compile();

    controller = module.get<UsersController>(UsersController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
