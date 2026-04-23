export const CACHE_KEY_PREFIX = 'cache';
export const CACHE_VERSION_PREFIX = `${CACHE_KEY_PREFIX}:version`;
export const DEFAULT_CACHE_NAMESPACE_VERSION = 0;
export const CACHE_TTL_SECONDS = {
  posts: 60,
  userProfiles: 90,
  search: 120,
} as const;
