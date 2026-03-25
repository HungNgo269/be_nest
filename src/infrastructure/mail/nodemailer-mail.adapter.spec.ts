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
  const originalApiBaseUrl = process.env.API_BASE_URL;
  const originalPublicApiBaseUrl = process.env.PUBLIC_API_BASE_URL;
  const originalMailFrom = process.env.MAIL_FROM;
  const originalSmtpPort = process.env.SMTP_PORT;
  const originalSmtpUser = process.env.SMTP_USER;
  const originalSmtpPass = process.env.SMTP_PASS;
  const originalPort = process.env.PORT;

  const createService = async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        NodemailerMailAdapter,
        { provide: MyLoggerService, useValue: loggerMock },
      ],
    }).compile();

    return module.get<NodemailerMailAdapter>(NodemailerMailAdapter);
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    (nodemailer.createTransport as jest.Mock).mockReturnValue({
      sendMail: mockSendMail,
    });

    process.env.SMTP_PORT = '465';
    process.env.SMTP_USER = 'smtp-user@example.com';
    process.env.SMTP_PASS = 'app password with spaces';
    process.env.PORT = '3001';

    service = await createService();
    process.env.MAIL_FROM = 'noreply@example.com';
  });

  afterEach(() => {
    if (originalAppUrl === undefined) {
      delete process.env.APP_URL;
    } else {
      process.env.APP_URL = originalAppUrl;
    }

    if (originalApiBaseUrl === undefined) {
      delete process.env.API_BASE_URL;
    } else {
      process.env.API_BASE_URL = originalApiBaseUrl;
    }

    if (originalPublicApiBaseUrl === undefined) {
      delete process.env.PUBLIC_API_BASE_URL;
    } else {
      process.env.PUBLIC_API_BASE_URL = originalPublicApiBaseUrl;
    }

    if (originalMailFrom === undefined) {
      delete process.env.MAIL_FROM;
    } else {
      process.env.MAIL_FROM = originalMailFrom;
    }

    if (originalSmtpPort === undefined) {
      delete process.env.SMTP_PORT;
    } else {
      process.env.SMTP_PORT = originalSmtpPort;
    }

    if (originalSmtpUser === undefined) {
      delete process.env.SMTP_USER;
    } else {
      process.env.SMTP_USER = originalSmtpUser;
    }

    if (originalSmtpPass === undefined) {
      delete process.env.SMTP_PASS;
    } else {
      process.env.SMTP_PASS = originalSmtpPass;
    }

    if (originalPort === undefined) {
      delete process.env.PORT;
    } else {
      process.env.PORT = originalPort;
    }
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('builds verification link from API_BASE_URL without trailing slash', async () => {
    process.env.API_BASE_URL = 'https://api.example.com/api';
    service = await createService();

    await service.sendRegisterVerificationEmail({
      email: 'john@example.com',
      token: 'abc123',
    });

    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        html: expect.stringContaining(
          'https://api.example.com/api/auth/verify-email?token=abc123',
        ),
      }),
    );
  });

  it('normalizes API_BASE_URL when trailing slash is present', async () => {
    process.env.API_BASE_URL = 'https://api.example.com/api/';
    service = await createService();

    await service.sendRegisterVerificationEmail({
      email: 'john@example.com',
      token: 'abc123',
    });

    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        html: expect.stringContaining(
          'https://api.example.com/api/auth/verify-email?token=abc123',
        ),
      }),
    );
  });

  it('falls back to backend API origin when API_BASE_URL is not set', async () => {
    delete process.env.APP_URL;
    delete process.env.API_BASE_URL;
    delete process.env.PUBLIC_API_BASE_URL;
    service = await createService();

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
        subject: 'Your login verification code',
        html: expect.stringContaining('123456'),
      }),
    );
  });

  it('creates the nodemailer transporter', () => {
    const createTransportMock = nodemailer.createTransport as jest.Mock;
    expect(createTransportMock).toHaveBeenCalledTimes(1);
    expect(createTransportMock).toHaveBeenCalledWith(
      expect.objectContaining({
        port: 465,
        secure: true,
        auth: {
          user: 'smtp-user@example.com',
          pass: 'apppasswordwithspaces',
        },
      }),
    );
  });

  it('sends register code email with otp content', async () => {
    await service.sendRegisterCodeEmail({
      email: 'john@example.com',
      otp: '654321',
    });

    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        to: 'john@example.com',
        subject: 'Your sign-up verification code',
        html: expect.stringContaining('654321'),
      }),
    );
  });

  it('uses STARTTLS style transport when SMTP_PORT is not 465', async () => {
    process.env.SMTP_PORT = '587';
    await createService();

    expect(nodemailer.createTransport).toHaveBeenLastCalledWith(
      expect.objectContaining({
        port: 587,
        secure: false,
      }),
    );
  });

  it('falls back to SMTP_USER when MAIL_FROM is missing', async () => {
    delete process.env.MAIL_FROM;
    service = await createService();

    await service.sendLoginOtpEmail({
      email: 'john@example.com',
      otp: '123456',
      ipAddress: null,
    });

    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'smtp-user@example.com',
      }),
    );
  });
});
