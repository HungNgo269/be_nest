import { Test, TestingModule } from '@nestjs/testing';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';

describe('AuthController', () => {
  let controller: AuthController;
  const authServiceMock = {
    requestRegisterEmailCode: jest.fn(),
    register: jest.fn(),
    login: jest.fn(),
    logout: jest.fn(),
    refreshTokens: jest.fn(),
    getTokens: jest.fn(),
    addRefreshTokenInDb: jest.fn(),
    findRefreshTokenId: jest.fn(),
    removeSpecificRefreshToken: jest.fn(),
    removeRefreshTokenInDb: jest.fn(),
  };
  const loggerMock = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: authServiceMock },
        { provide: MyLoggerService, useValue: loggerMock },
      ],
    }).compile();

    controller = module.get<AuthController>(AuthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });
});
