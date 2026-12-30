import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { nowWib, parseDateOnly } from '../lib/date';
import { prisma } from '../lib/prisma';
import { parseId } from '../lib/query';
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

    res.json({
      success: true,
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

    res.json({
      success: true,
      message: `Berhasil sinkronisasi ${synced.length} hari libur nasional untuk tahun ${year}.`,
      synced_count: synced.length,
      data: synced.map(serializeHoliday),
    });
  })
);

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const year = req.query.year ? Number(req.query.year) : null;
    const type = req.query.type ? String(req.query.type) : undefined;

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

    const holidays = await prisma.holiday.findMany({
      where,
      orderBy: { start_date: 'asc' },
    });

    res.json({
      success: true,
      data: holidays.map(serializeHoliday),
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const validated = createSchema.parse(req.body);
    const endDateStr = validated.end_date || validated.start_date;

    if (endDateStr < validated.start_date) {
      res.status(422).json({
        success: false,
        message: 'Validation error',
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

    res.status(201).json({
      success: true,
      message: 'Hari libur berhasil ditambahkan.',
      data: serializeHoliday(holiday),
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Holiday not found' });
      return;
    }

    const holiday = await prisma.holiday.findUnique({ where: { id } });
    if (!holiday) {
      res.status(404).json({ success: false, message: 'Holiday not found' });
      return;
    }

    res.json({ success: true, data: serializeHoliday(holiday) });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Holiday not found' });
      return;
    }

    const existing = await prisma.holiday.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Holiday not found' });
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

    res.json({
      success: true,
      message: 'Hari libur berhasil diperbarui.',
      data: serializeHoliday(holiday),
    });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Holiday not found' });
      return;
    }

    const existing = await prisma.holiday.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Holiday not found' });
      return;
    }

    await prisma.holiday.delete({ where: { id } });

    res.json({
      success: true,
      message: 'Hari libur berhasil dihapus.',
    });
  })
);

export default router;
