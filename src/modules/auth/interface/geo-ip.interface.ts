import type { Prisma } from '@prisma/client';

export interface GeoIpPayload {
  latitude?: string;
  longitude?: string;
  city?: string;
  state_prov?: string;
  country_code2?: string;
  isp?: string;
}

export interface ResolvedGeo {
  ipLat: Prisma.Decimal | null;
  ipLng: Prisma.Decimal | null;
  ipCity: string | null;
  ipRegion: string | null;
  ipCountry: string | null;
  ipIsp: string | null;
}
