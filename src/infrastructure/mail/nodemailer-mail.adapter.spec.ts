import { Test, TestingModule } from '@nestjs/testing';
import * as nodemailer from 'nodemailer';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import { NodemailerMailAdapter } from './nodemailer-mail.adapter';

const mockSendMail = jest.fn();

jest.mock('nodemailer', () => ({
  createTransport: jest.fn(() => ({
    sendMail: mockSendMail,
  })),
}));

describe('NodemailerMailAdapter', () => {
  let service: NodemailerMailAdapter;

  const loggerMock = {
    setContext: jest.fn(),
    log: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  };

  const originalAppUrl = process.env.APP_URL;
  const originalMailFrom = process.env.MAIL_FROM;

  beforeEach(async () => {
    jest.clearAllMocks();
    (nodemailer.createTransport as jest.Mock).mockReturnValue({
      sendMail: mockSendMail,
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NodemailerMailAdapter,
        { provide: MyLoggerService, useValue: loggerMock },
      ],
    }).compile();

    service = module.get<NodemailerMailAdapter>(NodemailerMailAdapter);
    process.env.MAIL_FROM = 'noreply@example.com';
  });

  afterEach(() => {
    if (originalAppUrl === undefined) {
      delete process.env.APP_URL;
    } else {
      process.env.APP_URL = originalAppUrl;
    }

    if (originalMailFrom === undefined) {
      delete process.env.MAIL_FROM;
    } else {
      process.env.MAIL_FROM = originalMailFrom;
    }
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('builds verification link from APP_URL without trailing slash', async () => {
    process.env.APP_URL = 'https://example.com';

    await service.sendRegisterVerificationEmail({
      email: 'john@example.com',
      token: 'abc123',
    });

    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        html: expect.stringContaining(
          'https://example.com/api/auth/verify-email?token=abc123',
        ),
      }),
    );
  });

  it('normalizes APP_URL when trailing slash is present', async () => {
    process.env.APP_URL = 'https://example.com/';

    await service.sendRegisterVerificationEmail({
      email: 'john@example.com',
      token: 'abc123',
    });

    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        html: expect.stringContaining(
          'https://example.com/api/auth/verify-email?token=abc123',
        ),
      }),
    );
  });

  it('falls back to localhost when APP_URL is not set', async () => {
    delete process.env.APP_URL;

    await service.sendRegisterVerificationEmail({
      email: 'john@example.com',
      token: 'abc123',
    });

    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        html: expect.stringContaining(
          'http://localhost:3001/api/auth/verify-email?token=abc123',
        ),
      }),
    );
  });

  it('sends login OTP email without changing its behavior', async () => {
    await service.sendLoginOtpEmail({
      email: 'john@example.com',
      otp: '123456',
      ipAddress: '1.2.3.4',
    });

    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'john@example.com',
        subject: 'Ma OTP xac nhan dang nhap',
        html: expect.stringContaining('123456'),
      }),
    );
  });

  it('creates the nodemailer transporter', () => {
    const createTransportMock = nodemailer.createTransport as jest.Mock;
    expect(createTransportMock).toHaveBeenCalledTimes(1);
  });
});
