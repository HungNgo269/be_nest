export const normalizeHandleSeed = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')
    .trim();

export const buildUniqueHandle = async (
  email: string,
  exists: (handle: string) => Promise<boolean>,
): Promise<string> => {
  const loginName = email.split('@')[0] || '';
  const baseHandle = normalizeHandleSeed(loginName) || 'user';

  let handle = baseHandle;
  let suffix = 1;
  while (await exists(handle)) {
    handle = `${baseHandle}${suffix}`;
    suffix++;
  }

  return handle;
};
