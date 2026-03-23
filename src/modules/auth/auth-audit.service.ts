import { Injectable } from '@nestjs/common';
import type { AuthEvent } from '@prisma/client';
import { DatabaseService } from 'src/database/database.service';
import { MyLoggerService } from 'src/my-logger/my-logger.service';
import type { AuthMetadata } from './interface/auth-session.interface';
import { GeoIpService } from './geo-ip.service';
import { normalizeIpAddress } from './utils/ip.util';

@Injectable()
export class AuthAuditService {
  constructor(
    private readonly database: DatabaseService,
    private readonly geoIpService: GeoIpService,
    private readonly logger: MyLoggerService,
  ) {
    this.logger.setContext(AuthAuditService.name);
  }

  async logAuthEvent(
    userId: string,
    event: AuthEvent,
    metadata?: AuthMetadata,
  ) {
    const ipAddress = normalizeIpAddress(metadata?.ip);
    const geo = await this.geoIpService.resolveGeoFromIp(ipAddress);

    try {
      await this.database.loginLog.create({
        data: {
          userId,
          event,
          ipAddress,
          ipLat: geo?.ipLat ?? null,
          ipLng: geo?.ipLng ?? null,
          ipCity: geo?.ipCity ?? null,
          ipRegion: geo?.ipRegion ?? null,
          ipCountry: geo?.ipCountry ?? null,
          ipIsp: geo?.ipIsp ?? null,
        },
      });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unknown login log error';
      this.logger.warn(
        `Failed to write auth log for user ${userId}: ${message}`,
      );
    }
  }
}
