import * as argon2 from 'argon2';
import type { Argon2Api } from '../interface/argon2.interface';

// Keep all argon2 typing in one place in case editor/type-service resolution
// temporarily degrades and marks the imported symbol as an error type.
const argon2Api = argon2 as unknown as Argon2Api;

export function hashSecret(value: string): Promise<string> {
  return argon2Api.hash(value, {
    type: argon2Api.argon2id,
  });
}

export function verifySecret(digest: string, value: string): Promise<boolean> {
  return argon2Api.verify(digest, value);
}
