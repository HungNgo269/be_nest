import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { normalizeIpAddress } from './utils/ip.util';

type GeoIpPayload = {
  latitude?: string;
  longitude?: string;
  city?: string;
  state_prov?: string;
  country_code2?: string;
  isp?: string;
};

export type ResolvedGeo = {
  ipLat: Prisma.Decimal | null;
  ipLng: Prisma.Decimal | null;
  ipCity: string | null;
  ipRegion: string | null;
  ipCountry: string | null;
  ipIsp: string | null;
};

@Injectable()
export class GeoIpService {
  async resolveGeoFromIp(
    ipAddress?: string | null,
  ): Promise<ResolvedGeo | null> {
    const apiKey = process.env.IP_GEOLOCATION_API_KEY;
    const normalizedIp = normalizeIpAddress(ipAddress);

    if (!apiKey || !normalizedIp) {
      return null;
    }

    const url = new URL('https://api.ipgeolocation.io/ipgeo');
    url.searchParams.set('apiKey', apiKey);
    url.searchParams.set('ip', normalizedIp);

    try {
      const response = await fetch(url.toString(), {
        signal: AbortSignal.timeout(3000),
      });
      if (!response.ok) {
        return null;
      }

      const data: unknown = await response.json();
      const payload = data as GeoIpPayload;
      const latitude = Number(payload.latitude);
      const longitude = Number(payload.longitude);

      return {
        ipLat:
          Number.isFinite(latitude) && Math.abs(latitude) <= 90
            ? new Prisma.Decimal(latitude)
            : null,
        ipLng:
          Number.isFinite(longitude) && Math.abs(longitude) <= 180
            ? new Prisma.Decimal(longitude)
            : null,
        ipCity: payload.city ?? null,
        ipRegion: payload.state_prov ?? null,
        ipCountry: payload.country_code2 ?? null,
        ipIsp: payload.isp ?? null,
      };
    } catch {
      return null;
    }
  }
}
