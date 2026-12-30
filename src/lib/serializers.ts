import { Gender, Holiday, KasExpense, KasWeek, Lecturer } from '@prisma/client';
import { toDateOnlyString } from './date';

export function getSalutation(gender: Gender | string): string {
  return gender === 'male' ? 'Bapak' : 'Ibu';
}

export function serializeLecturer<T extends Pick<Lecturer, 'gender'>>(
  lecturer: T
): T & { salutation: string } {
  return {
    ...lecturer,
    salutation: getSalutation(lecturer.gender),
  };
}

export function serializeHoliday(holiday: Holiday) {
  return {
    ...holiday,
    start_date: toDateOnlyString(holiday.start_date),
    end_date: toDateOnlyString(holiday.end_date),
  };
}

export function serializeKasWeek<T extends KasWeek>(week: T) {
  return {
    ...week,
    start_date: week.start_date ? toDateOnlyString(week.start_date) : null,
    end_date: week.end_date ? toDateOnlyString(week.end_date) : null,
    due_date: week.due_date ? toDateOnlyString(week.due_date) : null,
  };
}

export function serializeKasExpense(expense: KasExpense) {
  return {
    ...expense,
    expense_date: toDateOnlyString(expense.expense_date),
  };
}
