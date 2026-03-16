import { Test, TestingModule } from '@nestjs/testing';
import { STORAGE_PORT } from 'src/infrastructure/storage/storage.port';
import { StorageService } from './storage.service';

describe('StorageService', () => {
  let service: StorageService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        StorageService,
        {
          provide: STORAGE_PORT,
          useValue: {
            createPublicUploadUrl: jest.fn(),
            uploadPublicFile: jest.fn(),
            createPrivateUploadUrl: jest.fn(),
            getPrivateViewUrl: jest.fn(),
          },
        },
      ],
    }).compile();

    service = module.get<StorageService>(StorageService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
