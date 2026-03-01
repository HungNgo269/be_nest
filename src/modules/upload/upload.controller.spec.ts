import { Test, TestingModule } from '@nestjs/testing';
import { UploadController } from './upload.controller';
import { StorageService } from '../storage/storage.service';

describe('UploadController', () => {
  let controller: UploadController;
  const storageServiceMock = {
    createPublicUploadUrl: jest.fn(),
    createPrivateUploadUrl: jest.fn(),
    getPrivateViewUrl: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UploadController],
      providers: [{ provide: StorageService, useValue: storageServiceMock }],
    }).compile();

    controller = module.get<UploadController>(UploadController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
