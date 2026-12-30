import { prisma } from './prisma';

export function parseId(raw: string | string[] | undefined): number | null {
  const value = Array.isArray(raw) ? raw[0] : raw;
  if (!value) return null;
  const num = Number(value);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

export function parseBool(raw: unknown): boolean | undefined {
  if (raw === undefined || raw === null || raw === '') return undefined;
  if (typeof raw === 'boolean') return raw;
  const s = String(raw).toLowerCase().trim();
  if (s === 'true' || s === '1' || s === 'yes') return true;
  if (s === 'false' || s === '0' || s === 'no') return false;
  return undefined;
}

export function parseIntParam(raw: unknown, fallback: number): number {
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : fallback;
}

export function parsePagination(
  query: { page?: unknown; per_page?: unknown },
  defaultPerPage = 10,
  maxPerPage = 100
): { page: number; perPage: number; skip: number; take: number } {
  const page = parseIntParam(query.page, 1);
  const perPage = Math.min(parseIntParam(query.per_page, defaultPerPage), maxPerPage);
  return {
    page,
    perPage,
    skip: (page - 1) * perPage,
    take: perPage,
  };
}

/**
 * Resolve semester filter from query param `semester_id`:
 * - `semester_id=all` -> undefined (return all semesters)
 * - `semester_id=<id>` -> explicit semester ID
 * - omitted -> defaults to the currently active semester (`is_active: true`)
 */
export async function resolveSemesterFilter(rawSemesterId: unknown): Promise<number | undefined> {
  if (rawSemesterId !== undefined && rawSemesterId !== null && String(rawSemesterId).trim() !== '') {
    const str = String(rawSemesterId).trim().toLowerCase();
    if (str === 'all') {
      return undefined;
    }
    const explicitId = parseId(str);
    if (explicitId) {
      return explicitId;
    }
  }

  const activeSemester = await prisma.semester.findFirst({
    where: { is_active: true },
    select: { id: true },
  });

  return activeSemester?.id;
}
