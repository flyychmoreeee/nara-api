import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { parseBool, parseId, parsePagination, resolveSemesterFilter } from '../lib/query';
import { errorResponse, paginatedResponse, successResponse } from '../lib/response';
import { asyncHandler } from '../middlewares/asyncHandler';

const router = Router();

const createSchema = z.object({
  course_id: z.coerce.number().int().positive(),
  title: z.string().min(1).max(255),
  description: z.string().nullable().optional(),
  due_date: z.string().nullable().optional(),
  is_completed: z.boolean().optional(),
});

const updateSchema = z.object({
  course_id: z.coerce.number().int().positive().optional(),
  title: z.string().min(1).max(255).optional(),
  description: z.string().nullable().optional(),
  due_date: z.string().nullable().optional(),
  is_completed: z.boolean().optional(),
});

function parseDueDate(raw: string | null | undefined): Date | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null || raw === '') return null;
  const parsed = new Date(raw);
  if (Number.isNaN(parsed.getTime())) {
    throw new z.ZodError([
      {
        code: 'custom',
        path: ['due_date'],
        message: 'Format due_date tidak valid',
      },
    ]);
  }
  return parsed;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const courseId = req.query.course_id ? parseId(String(req.query.course_id)) : null;
    const isCompleted = parseBool(req.query.is_completed);
    const status = req.query.status ? String(req.query.status) : undefined;
    const { page, perPage, skip, take } = parsePagination(req.query);

    const where: Prisma.TaskWhereInput = {};
    if (courseId) {
      where.course_id = courseId;
    } else {
      const semesterId = await resolveSemesterFilter(req.query.semester_id);
      if (semesterId) {
        where.course = { semester_id: semesterId };
      }
    }

    if (isCompleted !== undefined) {
      where.is_completed = isCompleted;
    } else if (status === 'pending') {
      where.is_completed = false;
    } else if (status === 'completed') {
      where.is_completed = true;
    }

    const [total, tasks] = await Promise.all([
      prisma.task.count({ where }),
      prisma.task.findMany({
        where,
        include: { course: { include: { semester: true } } },
        orderBy: [
          { is_completed: 'asc' },
          { due_date: { sort: 'asc', nulls: 'last' } },
          { created_at: 'desc' },
        ],
        skip,
        take,
      }),
    ]);

    paginatedResponse(res, tasks, total, page, perPage);
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const validated = createSchema.parse(req.body);
    const task = await prisma.task.create({
      data: {
        course_id: validated.course_id,
        title: validated.title,
        description: validated.description ?? null,
        due_date: parseDueDate(validated.due_date) ?? null,
        is_completed: validated.is_completed ?? false,
      },
      include: { course: true },
    });

    successResponse(res, task, 'Task created successfully', 201);
  })
);

router.patch(
  '/:id/toggle-complete',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Task not found', 404);
      return;
    }

    const existing = await prisma.task.findUnique({ where: { id } });
    if (!existing) {
      errorResponse(res, 'Task not found', 404);
      return;
    }

    const task = await prisma.task.update({
      where: { id },
      data: { is_completed: !existing.is_completed },
      include: { course: true },
    });

    successResponse(res, task, 'Task status updated successfully');
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Task not found', 404);
      return;
    }

    const task = await prisma.task.findUnique({
      where: { id },
      include: { course: { include: { semester: true } } },
    });

    if (!task) {
      errorResponse(res, 'Task not found', 404);
      return;
    }

    successResponse(res, task);
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Task not found', 404);
      return;
    }

    const existing = await prisma.task.findUnique({ where: { id } });
    if (!existing) {
      errorResponse(res, 'Task not found', 404);
      return;
    }

    const validated = updateSchema.parse(req.body);
    const dueDate = parseDueDate(validated.due_date);

    const task = await prisma.task.update({
      where: { id },
      data: {
        ...(validated.course_id !== undefined ? { course_id: validated.course_id } : {}),
        ...(validated.title !== undefined ? { title: validated.title } : {}),
        ...(validated.description !== undefined ? { description: validated.description } : {}),
        ...(dueDate !== undefined ? { due_date: dueDate } : {}),
        ...(validated.is_completed !== undefined ? { is_completed: validated.is_completed } : {}),
      },
      include: { course: true },
    });

    successResponse(res, task, 'Task updated successfully');
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Task not found', 404);
      return;
    }

    const existing = await prisma.task.findUnique({ where: { id } });
    if (!existing) {
      errorResponse(res, 'Task not found', 404);
      return;
    }

    await prisma.task.delete({ where: { id } });

    successResponse(res, null, 'Task deleted successfully');
  })
);

export default router;
