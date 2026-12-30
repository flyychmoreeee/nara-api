import { Holiday } from '@prisma/client';
import { prisma } from '../lib/prisma';
import { nowWib, parseDateOnly } from '../lib/date';

interface PublicHolidayItem {
  date?: string;
  tanggal?: string;
  holiday_date?: string;
  description?: string;
  keterangan?: string;
  holiday_name?: string;
  is_cuti?: boolean;
  is_national_holiday?: boolean;
}

class HolidayService {
  /**
   * Check if a specific date (YYYY-MM-DD, or today WIB) is an active holiday
   */
  public async isHoliday(date?: string): Promise<boolean> {
    const targetStr = date || nowWib().format('YYYY-MM-DD');
    const targetDate = parseDateOnly(targetStr);

    const count = await prisma.holiday.count({
      where: {
        is_active: true,
        start_date: { lte: targetDate },
        end_date: { gte: targetDate },
      },
    });

    return count > 0;
  }

  /**
   * Get the active holiday details for a specific date (or today WIB)
   */
  public async getHoliday(date?: string): Promise<Holiday | null> {
    const targetStr = date || nowWib().format('YYYY-MM-DD');
    const targetDate = parseDateOnly(targetStr);

    return prisma.holiday.findFirst({
      where: {
        is_active: true,
        start_date: { lte: targetDate },
        end_date: { gte: targetDate },
      },
      orderBy: { start_date: 'asc' },
    });
  }

  /**
   * Sync Indonesian national holidays for a given year from public APIs
   */
  public async syncNationalHolidays(year: number): Promise<Holiday[]> {
    const urls = [
      `https://api-hari-libur.vercel.app/api?year=${year}`,
      `https://dayoffapi.vercel.app/api?year=${year}`,
    ];

    let items: PublicHolidayItem[] = [];

    for (const url of urls) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 10000);
        const res = await fetch(url, { signal: controller.signal });
        clearTimeout(timeout);

        if (!res.ok) continue;

        const body = (await res.json()) as unknown;
        const rawList = Array.isArray(body)
          ? body
          : typeof body === 'object' && body !== null && Array.isArray((body as { data?: unknown }).data)
            ? ((body as { data: unknown[] }).data)
            : [];

        if (rawList.length > 0) {
          items = rawList as PublicHolidayItem[];
          break;
        }
      } catch (err) {
        console.warn(`[HolidayService] Failed to fetch from ${url}:`, err);
      }
    }

    const synced: Holiday[] = [];

    for (const item of items) {
      const dateStr = item.date || item.tanggal || item.holiday_date;
      const name = item.description || item.keterangan || item.holiday_name;
      if (!dateStr || !name) continue;

      const isCuti =
        Boolean(item.is_cuti) || name.toLowerCase().includes('cuti bersama');
      const parsedDate = parseDateOnly(dateStr);

      const existing = await prisma.holiday.findFirst({
        where: {
          name,
          start_date: parsedDate,
          type: 'national',
        },
      });

      const holiday = existing
        ? await prisma.holiday.update({
            where: { id: existing.id },
            data: {
              end_date: parsedDate,
              description: isCuti ? 'Cuti Bersama Nasional' : 'Hari Libur Nasional',
              is_active: true,
            },
          })
        : await prisma.holiday.create({
            data: {
              name,
              start_date: parsedDate,
              end_date: parsedDate,
              type: 'national',
              description: isCuti ? 'Cuti Bersama Nasional' : 'Hari Libur Nasional',
              is_active: true,
            },
          });

      synced.push(holiday);
    }

    return synced;
  }
}

export const holidayService = new HolidayService();
