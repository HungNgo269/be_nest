export const STORAGE_PREFIX = {
  public: 'public',
  private: 'private',
} as const;

export const STORAGE_URL_EXPIRES_IN_SECONDS = {
  upload: 300,
  privateView: 3600,
} as const;
