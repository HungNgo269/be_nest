export interface Argon2Api {
  argon2id: number;
  hash: (password: string, options?: { type?: number }) => Promise<string>;
  verify: (digest: string, password: string) => Promise<boolean>;
}
