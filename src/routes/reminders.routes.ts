import { Prisma, ReminderStatus } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { parseDateOnly, toDateOnlyString } from '../lib/date';
import { prisma } from '../lib/prisma';
import { parseBool, parseIntParam } from '../lib/query';
import { serializeLecturer } from '../lib/serializers';
import { asyncHandler } from '../middlewares/asyncHandler';
import { cronAuth } from '../middlewares/cronAuth';
import { fonnteService } from '../services/fonnte.service';
import { reminderService } from '../services/reminder.service';

const router = Router();

const testWhatsappSchema = z.object({
  phone_number: z.string().min(1).max(30),
  message: z.string().nullable().optional(),
});

router.post(
  '/test-whatsapp',
  asyncHandler(async (req, res) => {
    const validated = testWhatsappSchema.parse(req.body);
    const message =
      validated.message ||
      'Halo! Ini adalah pesan pengujian WhatsApp dari NARA Assistant. Sistem berjalan normal! 🚀';

    const response = await fonnteService.sendMessage(validated.phone_number, message);

    res.json({
      success: response.success,
      message: response.message,
      data: response.data,
    });
  })
);

router.post(
  '/trigger-d-minus-one',
  cronAuth,
  asyncHandler(async (req, res) => {
    const dryRun = parseBool(req.body?.dry_run) ?? false;
    const ignoreHoliday = parseBool(req.body?.ignore_holiday) ?? false;
    const day = req.body?.day ? String(req.body.day) : undefined;

    const results = await reminderService.sendDMinusOneReminders(dryRun, day, ignoreHoliday);

    res.json({
      success: true,
      message: 'H-1 afternoon reminders processed',
      total: results.length,
      data: results,
    });
  })
);

router.post(
  '/trigger-morning',
  cronAuth,
  asyncHandler(async (req, res) => {
    const dryRun = parseBool(req.body?.dry_run) ?? false;
    const ignoreHoliday = parseBool(req.body?.ignore_holiday) ?? false;
    const day = req.body?.day ? String(req.body.day) : undefined;

    const results = await reminderService.sendMorningReminders(dryRun, day, ignoreHoliday);

    res.json({
      success: true,
      message: 'Morning reminders processed',
      total: results.length,
      data: results,
    });
  })
);

router.post(
  '/trigger-preclass',
  cronAuth,
  asyncHandler(async (req, res) => {
    const dryRun = parseBool(req.body?.dry_run) ?? false;
    const ignoreHoliday = parseBool(req.body?.ignore_holiday) ?? false;

    const results = await reminderService.sendPreclassReminders(dryRun, ignoreHoliday);

    res.json({
      success: true,
      message: 'Pre-class reminders processed',
      total: results.length,
      data: results,
    });
  })
);

router.post(
  '/trigger-daily-tasks',
  cronAuth,
  asyncHandler(async (req, res) => {
    const dryRun = parseBool(req.body?.dry_run) ?? false;
    const group = req.body?.group ? String(req.body.group) : undefined;
    const force = parseBool(req.body?.force) ?? false;
    const skipEmpty = parseBool(req.body?.skip_empty) ?? false;

    const result = await reminderService.sendDailyTaskReminder(dryRun, group, force, skipEmpty);

    res.json({
      success: result.status !== 'failed',
      message: 'Daily task reminder processed',
      data: result,
    });
  })
);

router.get(
  '/logs',
  asyncHandler(async (req, res) => {
    const type = req.query.type ? String(req.query.type) : undefined;
    const status = req.query.status ? String(req.query.status) : undefined;
    const date = req.query.date ? String(req.query.date) : undefined;
    const page = parseIntParam(req.query.page, 1);
    const perPage = parseIntParam(req.query.per_page, 20);

    const where: Prisma.ReminderLogWhereInput = {};
    if (type) where.type = type;
    if (status === 'sent' || status === 'failed' || status === 'pending') {
      where.status = status as ReminderStatus;
    }
    if (date && /^\d{4}-\d{2}-\d{2}$/.test(date)) {
      where.reminder_date = parseDateOnly(date);
    }

    const [total, logs] = await Promise.all([
      prisma.reminderLog.count({ where }),
      prisma.reminderLog.findMany({
        where,
        include: {
          schedule: {
            include: { course: true, lecturer: true, course_pic: true },
          },
        },
        orderBy: { id: 'desc' },
        skip: (page - 1) * perPage,
        take: perPage,
      }),
    ]);

    const items = logs.map((log) => ({
      ...log,
      reminder_date: toDateOnlyString(log.reminder_date),
      schedule: log.schedule
        ? {
            ...log.schedule,
            lecturer: log.schedule.lecturer ? serializeLecturer(log.schedule.lecturer) : null,
          }
        : null,
    }));

    res.json({
      success: true,
      data: {
        current_page: page,
        data: items,
        last_page: Math.max(1, Math.ceil(total / perPage)),
        per_page: perPage,
        total,
      },
    });
  })
);

export default router;
