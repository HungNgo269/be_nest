export const MAIL_PORT = Symbol('MAIL_PORT');

export type RegisterVerificationEmailPayload = {
  email: string;
  token: string;
};

export type LoginOtpEmailPayload = {
  email: string;
  otp: string;
  ipAddress: string | null;
};

export interface MailPort {
  sendRegisterVerificationEmail(
    payload: RegisterVerificationEmailPayload,
  ): Promise<void>;
  sendLoginOtpEmail(payload: LoginOtpEmailPayload): Promise<void>;
}
