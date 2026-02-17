import { Test, TestingModule } from '@nestjs/testing';
import { MesssagesController } from './messsages.controller';
import { MesssagesService } from './messsages.service';

describe('MesssagesController', () => {
  let controller: MesssagesController;
  const serviceMock = {
    create: jest.fn(),
    findConversationMessages: jest.fn(),
    findOne: jest.fn(),
    update: jest.fn(),
    remove: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [MesssagesController],
      providers: [
        {
          provide: MesssagesService,
          useValue: serviceMock,
        },
      ],
    }).compile();

    controller = module.get<MesssagesController>(MesssagesController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
