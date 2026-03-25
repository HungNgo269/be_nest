import { Module } from '@nestjs/common';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { JwtStrategy } from './strategies/jwt.strategy';
import { JwtAuthGuard } from './guards/jwt-auth.guard';
import { RefreshTokenStrategy } from './strategies/refresh.strategy';
import { DatabaseModule } from 'src/database/database.module';
import { LoggerModule } from 'src/my-logger/my-logger.module';
import { ThrottlerModule } from '@nestjs/throttler';
import { GeoIpService } from './geo-ip.service';
import { SearchSyncModule } from '../search-sync/search-sync.module';
import { InfrastructureMailModule } from 'src/infrastructure/mail/mail.module';
import { InfrastructureOutboxModule } from 'src/infrastructure/outbox/outbox.module';
import { InfrastructureRedisModule } from 'src/infrastructure/redis/redis.module';
import { AuthAuditService } from './auth-audit.service';
import { AuthTokenService } from './auth-token.service';
import { AuthVerificationService } from './auth-verification.service';

@Module({
  imports: [
    PassportModule,
    JwtModule.register({
      secret: process.env.JWT_ACCESS_SECRET,
      signOptions: { expiresIn: '15m' },
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60000,
        limit: 10,
      },
    ]),
    DatabaseModule,
    LoggerModule,
    SearchSyncModule,
    InfrastructureMailModule,
    InfrastructureRedisModule,
    InfrastructureOutboxModule,
  ],
  controllers: [AuthController],
  providers: [
    AuthService,
    AuthAuditService,
    AuthTokenService,
    AuthVerificationService,
    GeoIpService,
    JwtStrategy,
    JwtAuthGuard,
    RefreshTokenStrategy,
  ],
})
export class AuthModule {}
