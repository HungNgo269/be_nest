import { Injectable } from '@nestjs/common';
import * as nodemailer from 'nodemailer';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import type {
  LoginOtpEmailPayload,
  MailPort,
  RegisterVerificationEmailPayload,
} from './mail.port';

@Injectable()
export class NodemailerMailAdapter implements MailPort {
  private readonly transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT ?? 465),
    secure: true,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });

  constructor(private readonly logger: MyLoggerService) {
    this.logger.setContext(NodemailerMailAdapter.name);
  }

  async sendRegisterVerificationEmail(
    payload: RegisterVerificationEmailPayload,
  ) {
    const appUrl = process.env.APP_URL ?? 'http://localhost:3001';
    const normalizedAppUrl = appUrl.replace(/\/+$/, '');
    const link = `${normalizedAppUrl}/api/auth/verify-email?token=${encodeURIComponent(payload.token)}`;

    await this.transporter.sendMail({
      from: process.env.MAIL_FROM,
      to: payload.email,
      subject: 'Xac nhan tai khoan',
      html: `<p>Ban vua dang ky tai khoan.</p>
<p>Vui long xac nhan email bang link sau:</p>
<p><a href="${link}">${link}</a></p>
<p>Link het han sau 24 gio.</p>`,
    });
    this.logger.log(`Sent register verification email to ${payload.email}`);
  }

  async sendLoginOtpEmail(payload: LoginOtpEmailPayload) {
    const ipLine = payload.ipAddress
      ? `<p>Dia chi IP dang nhap moi: <strong>${payload.ipAddress}</strong></p>`
      : '';
    await this.transporter.sendMail({
      from: process.env.MAIL_FROM,
      to: payload.email,
      subject: 'Ma OTP xac nhan dang nhap',
      html: `<p>He thong phat hien dang nhap tu IP moi.</p>
${ipLine}
<p>Ma OTP cua ban la: <strong style="font-size:24px">${payload.otp}</strong></p>
<p>Ma OTP het han sau 5 phut.</p>`,
    });
    this.logger.log(`Sent login OTP email to ${payload.email}`);
  }
}
