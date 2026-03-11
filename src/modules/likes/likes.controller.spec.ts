import { Test, TestingModule } from '@nestjs/testing';
import { LikesController } from './likes.controller';
import { LikesService } from './likes.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { IsOwnerGuard } from 'src/common/guards/is-owner.guard';
import { DatabaseService } from 'src/database/database.service';

describe('LikesController', () => {
  let controller: LikesController;
  const serviceMock = {
    create: jest.fn(),
    findAll: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    deleteByPostAndUser: jest.fn(),
    delete: jest.fn(),
  };
  const loggerMock = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [LikesController],
      providers: [
        {
          provide: LikesService,
          useValue: serviceMock,
        },
        {
          provide: MyLoggerService,
          useValue: loggerMock,
        },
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

    controller = module.get<LikesController>(LikesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
