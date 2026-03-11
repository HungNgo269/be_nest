import { Test, TestingModule } from '@nestjs/testing';
import { SharesController } from './shares.controller';
import { SharesService } from './shares.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';

describe('SharesController', () => {
  let controller: SharesController;
  const serviceMock = {
    create: jest.fn(),
  };
  const loggerMock = {
    setContext: jest.fn(),
    log: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [SharesController],
      providers: [
        { provide: SharesService, useValue: serviceMock },
        { provide: MyLoggerService, useValue: loggerMock },
      ],
    }).compile();

    controller = module.get<SharesController>(SharesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('calls service.create with current user id and payload', async () => {
    serviceMock.create.mockResolvedValueOnce({
      id: '1',
      userId: 'u1',
      postId: 'p1',
    });
    const req = { user: { userId: 'u1' } } as any;
    const payload = { postId: 'p1' };

    const result = await controller.create(req, payload);

    expect(serviceMock.create).toHaveBeenCalledWith('u1', payload);
    expect(result).toEqual({ id: '1', userId: 'u1', postId: 'p1' });
  });
});
