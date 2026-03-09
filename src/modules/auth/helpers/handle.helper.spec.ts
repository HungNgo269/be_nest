import { buildUniqueHandle, normalizeHandleSeed } from './handle.helper';

describe('handle.helper', () => {
  it('normalizes text to lowercase ascii without accents', () => {
    expect(normalizeHandleSeed('Nguyễn Văn.A')).toBe('nguyenvana');
  });

  it('builds unique handle from email login name', async () => {
    const handle = await buildUniqueHandle(
      'john@example.com',
      async () => false,
    );
    expect(handle).toBe('john');
  });

  it('adds numeric suffix when handle already exists', async () => {
    const existing = new Set(['john', 'john1']);
    const handle = await buildUniqueHandle(
      'john@example.com',
      async (candidate) => existing.has(candidate),
    );
    expect(handle).toBe('john2');
  });
});
