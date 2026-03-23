import { BadRequestException, Injectable } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DatabaseService } from 'src/database/database.service';
import {
  EMAIL_VERIFICATION_EXPIRES_IN,
  EMAIL_VERIFICATION_PURPOSE,
} from './constants/auth.constants';
import type { EmailVerificationTokenPayload } from './interface/auth-session.interface';

@Injectable()
export class AuthVerificationService {
  constructor(
    private readonly database: DatabaseService,
    private readonly jwtService: JwtService,
  ) {}

  createEmailVerificationToken(userId: string, email: string) {
    return this.jwtService.signAsync(
      {
        userId,
        email,
        purpose: EMAIL_VERIFICATION_PURPOSE,
      },
      {
        secret:
          process.env.JWT_EMAIL_VERIFICATION_SECRET ??
          (process.env.JWT_ACCESS_SECRET as string),
        expiresIn: EMAIL_VERIFICATION_EXPIRES_IN,
      },
    );
  }

  async verifyEmailToken(token: string) {
    if (!token) {
      throw new BadRequestException('Verification token is required');
    }

    try {
      const payload =
        await this.jwtService.verifyAsync<EmailVerificationTokenPayload>(
          token,
          {
            secret:
              process.env.JWT_EMAIL_VERIFICATION_SECRET ??
              (process.env.JWT_ACCESS_SECRET as string),
          },
        );

      if (payload.purpose !== EMAIL_VERIFICATION_PURPOSE) {
        throw new BadRequestException('Invalid verification token');
      }

      const user = await this.database.user.findUnique({
        where: {
          id: payload.userId,
        },
      });

      if (!user || user.email !== payload.email) {
        throw new BadRequestException('Invalid verification token');
      }

      if (!user.emailVerifiedAt) {
        await this.database.user.update({
          where: { id: user.id },
          data: {
            emailVerifiedAt: new Date(),
          },
        });
      }

      return {
        message: 'Email verified successfully',
      };
    } catch (error) {
      if (error instanceof BadRequestException) {
        throw error;
      }

      throw new BadRequestException('Invalid or expired verification token');
    }
  }
}
