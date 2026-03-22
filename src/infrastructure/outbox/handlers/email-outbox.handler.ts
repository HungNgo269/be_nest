import { Inject, Injectable } from '@nestjs/common';
import { OutboxEvent, OutboxEventType, OutboxTopic } from '@prisma/client';
import type {
  EmailLoginOtpPayload,
  EmailRegisterPayload,
} from '../interface/outbox.interface';
import { MAIL_PORT } from 'src/infrastructure/mail/mail.port';
import type { MailPort } from 'src/infrastructure/mail/mail.port';
import type { OutboxTopicHandler } from './outbox-topic-handler.interface';

@Injectable()
export class EmailOutboxHandler implements OutboxTopicHandler {
  constructor(
    @Inject(MAIL_PORT)
    private readonly mailer: MailPort,
  ) {}

  supports(topic: OutboxTopic) {
    return topic === OutboxTopic.EMAIL;
  }

  async handle(entry: OutboxEvent) {
    if (entry.eventType === OutboxEventType.EMAIL_REGISTER_OTP) {
      const payload = this.assertRegisterEmailPayload(entry.payload, entry.id);
      await this.mailer.sendRegisterVerificationEmail(payload);
      return;
    }

    if (
      entry.eventType === OutboxEventType.EMAIL_LOGIN_OTP ||
      entry.eventType === OutboxEventType.EMAIL_NEW_IP_LOGIN_ALERT
    ) {
      const payload = this.assertLoginOtpPayload(entry.payload, entry.id);
      await this.mailer.sendLoginOtpEmail(payload);
      return;
    }

    throw new Error(`Unsupported email outbox event type: ${entry.eventType}`);
  }

  private assertRegisterEmailPayload(
    payload: unknown,
    eventId: string,
  ): EmailRegisterPayload {
    if (!this.isRecord(payload)) {
      throw new Error(
        `Missing register email payload in outbox event ${eventId}`,
      );
    }

    const email = payload.email;
    const token = payload.token;

    if (typeof email !== 'string' || typeof token !== 'string') {
      throw new Error(
        `Invalid register email payload in outbox event ${eventId}`,
      );
    }

    return {
      email,
      token,
    };
  }

  private assertLoginOtpPayload(
    payload: unknown,
    eventId: string,
  ): EmailLoginOtpPayload {
    if (!this.isRecord(payload)) {
      throw new Error(`Missing login OTP payload in outbox event ${eventId}`);
    }

    const email = payload.email;
    const otp = payload.otp;
    const ipAddress = payload.ipAddress;

    if (typeof email !== 'string' || typeof otp !== 'string') {
      throw new Error(`Invalid login OTP payload in outbox event ${eventId}`);
    }

    if (
      ipAddress !== null &&
      ipAddress !== undefined &&
      typeof ipAddress !== 'string'
    ) {
      throw new Error(`Invalid login OTP ipAddress in outbox event ${eventId}`);
    }

    return {
      email,
      otp,
      ipAddress: ipAddress ?? null,
    };
  }

  private isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null;
  }
}
