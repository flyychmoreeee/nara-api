import dayjs, { Dayjs } from 'dayjs';
import utc from 'dayjs/plugin/utc';
import timezone from 'dayjs/plugin/timezone';
import 'dayjs/locale/id';
import { DayOfWeek } from '@prisma/client';

dayjs.extend(utc);
dayjs.extend(timezone);

export const WIB_TZ = 'Asia/Jakarta';

export function nowWib(): Dayjs {
  return dayjs().tz(WIB_TZ);
}

export function toWib(date: Date | string): Dayjs {
  return dayjs(date).tz(WIB_TZ);
}

export function toDateOnlyString(date: Date | string | Dayjs): string {
  if (dayjs.isDayjs(date)) {
    return date.format('YYYY-MM-DD');
  }
  if (date instanceof Date) {
    // Date columns from Postgres come back as midnight UTC
    return dayjs.utc(date).format('YYYY-MM-DD');
  }
  return dayjs(date).format('YYYY-MM-DD');
}

/**
 * Parse a YYYY-MM-DD string into a UTC midnight Date for Prisma @db.Date columns
 */
export function parseDateOnly(dateStr: string): Date {
  const [year, month, day] = dateStr.slice(0, 10).split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

export function getDayOfWeekEn(d: Dayjs): DayOfWeek {
  const days: DayOfWeek[] = [
    'sunday',
    'monday',
    'tuesday',
    'wednesday',
    'thursday',
    'friday',
    'saturday',
  ];
  return days[d.day()];
}

const DAY_INDO_MAP: Record<string, string> = {
  monday: 'Senin',
  tuesday: 'Selasa',
  wednesday: 'Rabu',
  thursday: 'Kamis',
  friday: 'Jumat',
  saturday: 'Sabtu',
  sunday: 'Minggu',
};

export function translateDayToIndo(day: string): string {
  return DAY_INDO_MAP[day.toLowerCase()] ?? day;
}

export function formatIndo(d: Dayjs | Date | string, pattern: string): string {
  const instance = dayjs.isDayjs(d) ? d : dayjs(d).tz(WIB_TZ);
  return instance.locale('id').format(pattern);
}

export function normalizeTime(time: string): string {
  const trimmed = time.trim();
  if (/^\d{2}:\d{2}$/.test(trimmed)) {
    return `${trimmed}:00`;
  }
  return trimmed;
}

export function formatRupiah(amount: number): string {
  return 'Rp ' + new Intl.NumberFormat('id-ID').format(Math.trunc(amount));
}

export { dayjs };
