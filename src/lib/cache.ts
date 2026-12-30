import { Prisma } from '@prisma/client';
import { prisma } from './prisma';

export async function cacheGet<T>(key: string): Promise<T | null> {
  try {
    const row = await prisma.kvCache.findUnique({ where: { key } });
    if (!row) return null;

    if (row.expires_at && row.expires_at.getTime() <= Date.now()) {
      await prisma.kvCache.delete({ where: { key } }).catch(() => undefined);
      return null;
    }

    return row.value as T;
  } catch (err) {
    console.warn(`[Cache] Failed to read key "${key}":`, err);
    return null;
  }
}

export async function cacheSet(
  key: string,
  value: Prisma.InputJsonValue,
  expiresAt?: Date | null
): Promise<void> {
  try {
    await prisma.kvCache.upsert({
      where: { key },
      create: {
        key,
        value,
        expires_at: expiresAt ?? null,
      },
      update: {
        value,
        expires_at: expiresAt ?? null,
      },
    });
  } catch (err) {
    console.warn(`[Cache] Failed to write key "${key}":`, err);
  }
}
