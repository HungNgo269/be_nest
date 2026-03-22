import { Injectable } from '@nestjs/common';
import { OutboxEventType, OutboxTopic, Prisma } from '@prisma/client';
import type {
  EmailLoginOtpPayload,
  EmailRegisterPayload,
  OutboxEventWriter,
} from '../interface/outbox.interface';

@Injectable()
export class OutboxPublisher {
  async enqueueRegisterVerificationEmail(
    tx: OutboxEventWriter,
    userId: string,
    email: string,
    token: string,
  ) {
    const payload: Prisma.InputJsonObject & EmailRegisterPayload = {
      email,
      token,
    };

    await tx.outboxEvent.create({
      data: {
        topic: OutboxTopic.EMAIL,
        eventType: OutboxEventType.EMAIL_REGISTER_OTP,
        aggregateType: null,
        aggregateId: userId,
        payload,
      },
    });
  }

  async enqueueLoginOtpEmail(
    tx: OutboxEventWriter,
    userId: string,
    email: string,
    otp: string,
    ipAddress: string | null,
  ) {
    const payload: Prisma.InputJsonObject & EmailLoginOtpPayload = {
      email,
      otp,
      ipAddress,
    };

    await tx.outboxEvent.create({
      data: {
        topic: OutboxTopic.EMAIL,
        eventType: OutboxEventType.EMAIL_LOGIN_OTP,
        aggregateType: null,
        aggregateId: userId,
        payload,
      },
    });
  }
}
