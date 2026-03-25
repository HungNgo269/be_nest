import { Injectable } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import type {
  LoginOtpEmailPayload,
  MailPort,
  RegisterCodeEmailPayload,
  RegisterVerificationEmailPayload,
} from './mail.port';

@Injectable()
export class NodemailerMailAdapter implements MailPort {
  private readonly smtpPort = Number(process.env.SMTP_PORT ?? 465);
  private readonly smtpUser = process.env.SMTP_USER?.trim();
  private readonly smtpPass = process.env.SMTP_PASS?.replace(/\s+/g, '');
  private readonly mailFrom =
    process.env.MAIL_FROM?.trim() || this.smtpUser || undefined;
  private readonly apiBaseUrl = this.resolveApiBaseUrl();
  private readonly transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST?.trim(),
    port: this.smtpPort,
    secure: this.smtpPort === 465,
    auth: {
      user: this.smtpUser,
      pass: this.smtpPass,
    },
  });

  constructor(private readonly logger: MyLoggerService) {
    this.logger.setContext(NodemailerMailAdapter.name);

    if (!this.smtpUser || !this.smtpPass) {
      this.logger.warn(
        'SMTP credentials are missing or invalid. Email delivery will fail.',
      );
    }

    if (this.mailFrom && this.smtpUser && this.mailFrom !== this.smtpUser) {
      this.logger.warn(
        `MAIL_FROM (${this.mailFrom}) differs from SMTP_USER (${this.smtpUser}). Some SMTP providers may reject the message.`,
      );
    }

    if (
      process.env.APP_URL &&
      !process.env.API_BASE_URL &&
      !process.env.PUBLIC_API_BASE_URL
    ) {
      this.logger.warn(
        'APP_URL is set but API_BASE_URL is not. Verification emails will default to the backend API origin.',
      );
    }
  }

  async sendRegisterVerificationEmail(
    payload: RegisterVerificationEmailPayload,
  ) {
    const link = `${this.apiBaseUrl}/auth/verify-email?token=${encodeURIComponent(payload.token)}`;

    await this.transporter.sendMail({
      from: this.mailFrom,
      to: payload.email,
      subject: 'Verify your account',
      html: `<p>You recently created an account.</p>
<p>Please verify your email with the link below:</p>
<p><a href="${link}">${link}</a></p>
<p>This link expires in 24 hours.</p>`,
    });
    this.logger.log(`Sent register verification email to ${payload.email}`);
  }

  async sendRegisterCodeEmail(payload: RegisterCodeEmailPayload) {
    await this.transporter.sendMail({
      from: this.mailFrom,
      to: payload.email,
      subject: 'Your sign-up verification code',
      html: `<p>You are creating a new account.</p>
<p>Enter the verification code below to continue:</p>
<p><strong style="font-size:24px">${payload.otp}</strong></p>
<p>This code expires in 10 minutes.</p>`,
    });
    this.logger.log(`Sent register code email to ${payload.email}`);
  }

  async sendLoginOtpEmail(payload: LoginOtpEmailPayload) {
    const ipLine = payload.ipAddress
      ? `<p>New login IP address: <strong>${payload.ipAddress}</strong></p>`
      : '';
    await this.transporter.sendMail({
      from: this.mailFrom,
      to: payload.email,
      subject: 'Your login verification code',
      html: `<p>We detected a login attempt from a new IP address.</p>
${ipLine}
<p>Your verification code is: <strong style="font-size:24px">${payload.otp}</strong></p>
<p>This code expires in 5 minutes.</p>`,
    });
    this.logger.log(`Sent login OTP email to ${payload.email}`);
  }

  private resolveApiBaseUrl() {
    const configuredBaseUrl =
      process.env.PUBLIC_API_BASE_URL?.trim() ||
      process.env.API_BASE_URL?.trim();

    if (configuredBaseUrl) {
      return configuredBaseUrl.replace(/\/+$/, '');
    }

    const port = process.env.PORT?.trim() || '3001';
    return `http://localhost:${port}/api`;
  }
}
