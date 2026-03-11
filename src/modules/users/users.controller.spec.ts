import { Test, TestingModule } from '@nestjs/testing';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { IsOwnerGuard } from 'src/common/guards/is-owner.guard';
import { DatabaseService } from 'src/database/database.service';

describe('UsersController', () => {
  let controller: UsersController;
  const usersServiceMock = {
    findAll: jest.fn(),
    findOne: jest.fn(),
    findProfileWithPosts: jest.fn(),
    create: jest.fn(),
    update: jest.fn(),
    delete: jest.fn(),
  };
  const loggerMock = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [
        { provide: UsersService, useValue: usersServiceMock },
        { provide: MyLoggerService, useValue: loggerMock },
        {
          provide: IsOwnerGuard,
          useValue: { canActivate: jest.fn().mockReturnValue(true) },
        },
        {
          provide: DatabaseService,
          useValue: {},
        },
      ],
    }).compile();

    controller = module.get<UsersController>(UsersController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
