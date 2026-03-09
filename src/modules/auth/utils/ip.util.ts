import type { Request } from 'express';
import { isIP } from 'node:net';

export function normalizeIpAddress(ipAddress?: string | null): string | null {
  if (!ipAddress) return null;

  let value = ipAddress.trim();
  if (!value || value.toLowerCase() === 'unknown') return null;

  // Support values accidentally passed as comma-separated list.
  if (value.includes(',')) {
    value = value.split(',')[0]?.trim() ?? value;
  }

  // RFC 7239 Forwarded header token can be wrapped in quotes.
  if (
    (value.startsWith('"') && value.endsWith('"')) ||
    (value.startsWith("'") && value.endsWith("'"))
  ) {
    value = value.slice(1, -1).trim();
  }

  // Strip IPv6 zone id (e.g. fe80::1%lo0).
  value = value.replace(/%.+$/, '');

  // IPv4-mapped IPv6 address.
  value = value.replace(/^::ffff:/i, '');

  // Bracketed IPv6 with optional port: [2001:db8::1]:443
  if (value.startsWith('[')) {
    const endBracket = value.indexOf(']');
    if (endBracket > 1) {
      value = value.slice(1, endBracket);
    }
  }

  // IPv4 with port: 1.2.3.4:5678
  if (/^\d{1,3}(?:\.\d{1,3}){3}:\d+$/.test(value)) {
    value = value.split(':')[0] ?? value;
  }

  return isIP(value) ? value : null;
}

const parseForwardedHeader = (forwardedHeader: string): string[] => {
  return forwardedHeader
    .split(',')
    .map((entry) => entry.trim())
    .flatMap((entry) => {
      const parts = entry.split(';').map((part) => part.trim());
      const forPart = parts.find((part) =>
        part.toLowerCase().startsWith('for='),
      );
      if (!forPart) return [];
      return [forPart.slice(4)];
    });
};

export function extractClientIp(req: Request): string | null {
  const cfConnectingIp = req.headers['cf-connecting-ip'];
  if (typeof cfConnectingIp === 'string') {
    const parsed = normalizeIpAddress(cfConnectingIp);
    if (parsed) return parsed;
  }

  const trueClientIp = req.headers['true-client-ip'];
  if (typeof trueClientIp === 'string') {
    const parsed = normalizeIpAddress(trueClientIp);
    if (parsed) return parsed;
  }

  const forwarded = req.headers.forwarded;
  if (typeof forwarded === 'string') {
    const candidates = parseForwardedHeader(forwarded);
    for (const candidate of candidates) {
      const parsed = normalizeIpAddress(candidate);
      if (parsed) return parsed;
    }
  }

  const forwardedFor = req.headers['x-forwarded-for'];
  if (typeof forwardedFor === 'string') {
    const candidates = forwardedFor
      .split(',')
      .map((value) => value.trim())
      .filter(Boolean);
    for (const candidate of candidates) {
      const parsed = normalizeIpAddress(candidate);
      if (parsed) return parsed;
    }
  }
  if (Array.isArray(forwardedFor) && forwardedFor.length > 0) {
    for (const value of forwardedFor) {
      const candidates = value
        .split(',')
        .map((item) => item.trim())
        .filter(Boolean);
      for (const candidate of candidates) {
        const parsed = normalizeIpAddress(candidate);
        if (parsed) return parsed;
      }
    }
  }

  const realIp = req.headers['x-real-ip'];
  if (typeof realIp === 'string' && realIp.trim()) {
    const parsed = normalizeIpAddress(realIp);
    if (parsed) return parsed;
  }

  const socketIp = normalizeIpAddress(req.socket?.remoteAddress);
  if (socketIp) return socketIp;

  return normalizeIpAddress(req.ip);
}
