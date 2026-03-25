export interface AuthMetadata {
  ip?: string | null;
  userAgent?: string;
}

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthSafeUser {
  id: string;
  email: string;
  name: string;
  gender: 'MALE' | 'FEMALE' | 'OTHER';
  handle: string | null;
  bio: string | null;
  avatarUrl: string | null;
  latitude: number | null;
  longitude: number | null;
  createdAt: Date;
  updatedAt: Date;
  emailVerifiedAt: Date | null;
}

export interface AuthSessionResult {
  user: AuthSafeUser;
  tokens: SessionTokens;
  otpTriggered: boolean;
}

export interface EmailVerificationTokenPayload {
  userId: string;
  email: string;
  purpose: string;
}

export interface RegisterEmailCodeTokenPayload {
  email: string;
  otp: string;
  purpose: string;
}
