import { DayOfWeek } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { normalizeTime } from '../lib/date';
import { prisma } from '../lib/prisma';
import { parseBool, parseId } from '../lib/query';
import { serializeLecturer } from '../lib/serializers';
import { asyncHandler } from '../middlewares/asyncHandler';

const router = Router();

const DAY_ORDER: Record<DayOfWeek, number> = {
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
  sunday: 7,
};

const dayEnum = z.enum([
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
]);

const timeRegex = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

const createSchema = z.object({
  course_id: z.coerce.number().int().positive(),
  lecturer_id: z.coerce.number().int().positive(),
  course_pic_id: z.coerce.number().int().positive().nullable().optional(),
  day: dayEnum,
  start_time: z.string().regex(timeRegex, 'Format waktu harus HH:mm atau HH:mm:ss'),
  end_time: z.string().regex(timeRegex, 'Format waktu harus HH:mm atau HH:mm:ss'),
  room: z.string().max(100).nullable().optional(),
  is_active: z.boolean().optional(),
});

const updateSchema = z.object({
  course_id: z.coerce.number().int().positive().optional(),
  lecturer_id: z.coerce.number().int().positive().optional(),
  course_pic_id: z.coerce.number().int().positive().nullable().optional(),
  day: dayEnum.optional(),
  start_time: z.string().regex(timeRegex, 'Format waktu harus HH:mm atau HH:mm:ss').optional(),
  end_time: z.string().regex(timeRegex, 'Format waktu harus HH:mm atau HH:mm:ss').optional(),
  room: z.string().max(100).nullable().optional(),
  is_active: z.boolean().optional(),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const dayRaw = req.query.day ? String(req.query.day).toLowerCase() : undefined;
    const semesterId = req.query.semester_id ? parseId(String(req.query.semester_id)) : null;
    const isActive = parseBool(req.query.is_active);

    const schedules = await prisma.schedule.findMany({
      where: {
        ...(dayRaw && dayRaw in DAY_ORDER ? { day: dayRaw as DayOfWeek } : {}),
        ...(semesterId ? { course: { semester_id: semesterId } } : {}),
        ...(isActive !== undefined ? { is_active: isActive } : {}),
      },
      include: {
        course: { include: { semester: true } },
        lecturer: true,
        course_pic: true,
      },
    });

    schedules.sort((a, b) => {
      return DAY_ORDER[a.day] - DAY_ORDER[b.day] || a.start_time.localeCompare(b.start_time);
    });

    const data = schedules.map((s) => ({
      ...s,
      lecturer: s.lecturer ? serializeLecturer(s.lecturer) : null,
    }));

    res.json({ success: true, data });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const validated = createSchema.parse(req.body);
    const schedule = await prisma.schedule.create({
      data: {
        ...validated,
        start_time: normalizeTime(validated.start_time),
        end_time: normalizeTime(validated.end_time),
      },
      include: {
        course: { include: { semester: true } },
        lecturer: true,
        course_pic: true,
      },
    });

    res.status(201).json({
      success: true,
      message: 'Schedule created successfully',
      data: {
        ...schedule,
        lecturer: schedule.lecturer ? serializeLecturer(schedule.lecturer) : null,
      },
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Schedule not found' });
      return;
    }

    const schedule = await prisma.schedule.findUnique({
      where: { id },
      include: {
        course: { include: { semester: true } },
        lecturer: true,
        course_pic: true,
      },
    });

    if (!schedule) {
      res.status(404).json({ success: false, message: 'Schedule not found' });
      return;
    }

    res.json({
      success: true,
      data: {
        ...schedule,
        lecturer: schedule.lecturer ? serializeLecturer(schedule.lecturer) : null,
      },
    });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Schedule not found' });
      return;
    }

    const existing = await prisma.schedule.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Schedule not found' });
      return;
    }

    const validated = updateSchema.parse(req.body);
    const schedule = await prisma.schedule.update({
      where: { id },
      data: {
        ...validated,
        ...(validated.start_time ? { start_time: normalizeTime(validated.start_time) } : {}),
        ...(validated.end_time ? { end_time: normalizeTime(validated.end_time) } : {}),
      },
      include: {
        course: { include: { semester: true } },
        lecturer: true,
        course_pic: true,
      },
    });

    res.json({
      success: true,
      message: 'Schedule updated successfully',
      data: {
        ...schedule,
        lecturer: schedule.lecturer ? serializeLecturer(schedule.lecturer) : null,
      },
    });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Schedule not found' });
      return;
    }

    const existing = await prisma.schedule.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Schedule not found' });
      return;
    }

    await prisma.schedule.delete({ where: { id } });

    res.json({
      success: true,
      message: 'Schedule deleted successfully',
    });
  })
);

export default router;
