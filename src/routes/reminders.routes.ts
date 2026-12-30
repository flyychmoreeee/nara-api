import { Prisma, ReminderStatus } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { parseDateOnly, toDateOnlyString } from '../lib/date';
import { prisma } from '../lib/prisma';
import { parseBool, parsePagination } from '../lib/query';
import { errorResponse, paginatedResponse, successResponse } from '../lib/response';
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

    if (!response.success) {
      errorResponse(res, response.message, 502, response.data ?? null);
      return;
    }

    successResponse(res, response.data ?? null, response.message);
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

    successResponse(
      res,
      { total: results.length, items: results },
      'H-1 afternoon reminders processed'
    );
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

    successResponse(
      res,
      { total: results.length, items: results },
      'Morning reminders processed'
    );
  })
);

router.post(
  '/trigger-preclass',
  cronAuth,
  asyncHandler(async (req, res) => {
    const dryRun = parseBool(req.body?.dry_run) ?? false;
    const ignoreHoliday = parseBool(req.body?.ignore_holiday) ?? false;

    const results = await reminderService.sendPreclassReminders(dryRun, ignoreHoliday);

    successResponse(
      res,
      { total: results.length, items: results },
      'Pre-class reminders processed'
    );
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

    if (result.status === 'failed') {
      errorResponse(res, 'Daily task reminder failed', 502, result);
      return;
    }

    successResponse(res, result, 'Daily task reminder processed');
  })
);

router.post(
  '/trigger-announcements',
  cronAuth,
  asyncHandler(async (req, res) => {
    const dryRun = parseBool(req.body?.dry_run) ?? false;
    const group = req.body?.group ? String(req.body.group) : undefined;
    const force = parseBool(req.body?.force) ?? false;

    const result = await reminderService.sendDailyAnnouncementReminder(dryRun, group, force);

    if (result.status === 'failed') {
      errorResponse(res, 'Daily announcement reminder failed', 502, result);
      return;
    }

    successResponse(res, result, 'Daily announcement reminder processed');
  })
);

router.get(
  '/logs',
  asyncHandler(async (req, res) => {
    const type = req.query.type ? String(req.query.type) : undefined;
    const status = req.query.status ? String(req.query.status) : undefined;
    const date = req.query.date ? String(req.query.date) : undefined;
    const { page, perPage, skip, take } = parsePagination(req.query, 20);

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
        skip,
        take,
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

    paginatedResponse(res, items, total, page, perPage);
  })
);

export default router;
