import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { nowWib, parseDateOnly } from '../lib/date';
import { prisma } from '../lib/prisma';
import { parseId, parsePagination } from '../lib/query';
import { errorResponse, paginatedResponse, successResponse } from '../lib/response';
import { serializeHoliday } from '../lib/serializers';
import { asyncHandler } from '../middlewares/asyncHandler';
import { cronAuth } from '../middlewares/cronAuth';
import { holidayService } from '../services/holiday.service';

const router = Router();

const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Format tanggal harus YYYY-MM-DD');

const createSchema = z.object({
  name: z.string().min(1).max(255),
  start_date: dateStr,
  end_date: dateStr.nullable().optional(),
  type: z.enum(['national', 'academic', 'custom']).optional(),
  description: z.string().nullable().optional(),
  is_active: z.boolean().optional(),
});

const updateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  start_date: dateStr.optional(),
  end_date: dateStr.nullable().optional(),
  type: z.enum(['national', 'academic', 'custom']).optional(),
  description: z.string().nullable().optional(),
  is_active: z.boolean().optional(),
});

router.get(
  '/check',
  asyncHandler(async (req, res) => {
    const date = req.query.date ? String(req.query.date) : nowWib().format('YYYY-MM-DD');
    const isHoliday = await holidayService.isHoliday(date);
    const holidayDetails = isHoliday ? await holidayService.getHoliday(date) : null;

    successResponse(res, {
      date,
      is_holiday: isHoliday,
      holiday: holidayDetails ? serializeHoliday(holidayDetails) : null,
    });
  })
);

router.post(
  '/sync',
  cronAuth,
  asyncHandler(async (req, res) => {
    const year = Number(req.body?.year) || nowWib().year();
    const synced = await holidayService.syncNationalHolidays(year);

    successResponse(
      res,
      {
        synced_count: synced.length,
        items: synced.map(serializeHoliday),
      },
      `Berhasil sinkronisasi ${synced.length} hari libur nasional untuk tahun ${year}.`
    );
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const year = req.query.year ? Number(req.query.year) : null;
    const type = req.query.type ? String(req.query.type) : undefined;
    const { page, perPage, skip, take } = parsePagination(req.query);

    const where: Prisma.HolidayWhereInput = {};
    if (year && Number.isInteger(year)) {
      const startOfYear = new Date(Date.UTC(year, 0, 1));
      const endOfYear = new Date(Date.UTC(year, 11, 31));
      where.OR = [
        { start_date: { gte: startOfYear, lte: endOfYear } },
        { end_date: { gte: startOfYear, lte: endOfYear } },
      ];
    }

    if (type) {
      where.type = type;
    }

    const [total, holidays] = await Promise.all([
      prisma.holiday.count({ where }),
      prisma.holiday.findMany({
        where,
        orderBy: { start_date: 'asc' },
        skip,
        take,
      }),
    ]);

    paginatedResponse(res, holidays.map(serializeHoliday), total, page, perPage);
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const validated = createSchema.parse(req.body);
    const endDateStr = validated.end_date || validated.start_date;

    if (endDateStr < validated.start_date) {
      errorResponse(res, 'Validation error', 422, {
        errors: { end_date: ['end_date harus sama atau setelah start_date'] },
      });
      return;
    }

    const holiday = await prisma.holiday.create({
      data: {
        name: validated.name,
        start_date: parseDateOnly(validated.start_date),
        end_date: parseDateOnly(endDateStr),
        type: validated.type ?? 'custom',
        description: validated.description ?? null,
        is_active: validated.is_active ?? true,
      },
    });

    successResponse(res, serializeHoliday(holiday), 'Hari libur berhasil ditambahkan.', 201);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Holiday not found', 404);
      return;
    }

    const holiday = await prisma.holiday.findUnique({ where: { id } });
    if (!holiday) {
      errorResponse(res, 'Holiday not found', 404);
      return;
    }

    successResponse(res, serializeHoliday(holiday));
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Holiday not found', 404);
      return;
    }

    const existing = await prisma.holiday.findUnique({ where: { id } });
    if (!existing) {
      errorResponse(res, 'Holiday not found', 404);
      return;
    }

    const validated = updateSchema.parse(req.body);
    const holiday = await prisma.holiday.update({
      where: { id },
      data: {
        ...(validated.name !== undefined ? { name: validated.name } : {}),
        ...(validated.start_date ? { start_date: parseDateOnly(validated.start_date) } : {}),
        ...(validated.end_date ? { end_date: parseDateOnly(validated.end_date) } : {}),
        ...(validated.type !== undefined ? { type: validated.type } : {}),
        ...(validated.description !== undefined ? { description: validated.description } : {}),
        ...(validated.is_active !== undefined ? { is_active: validated.is_active } : {}),
      },
    });

    successResponse(res, serializeHoliday(holiday), 'Hari libur berhasil diperbarui.');
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Holiday not found', 404);
      return;
    }

    const existing = await prisma.holiday.findUnique({ where: { id } });
    if (!existing) {
      errorResponse(res, 'Holiday not found', 404);
      return;
    }

    await prisma.holiday.delete({ where: { id } });

    successResponse(res, null, 'Hari libur berhasil dihapus.');
  })
);

export default router;
