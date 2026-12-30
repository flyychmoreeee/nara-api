import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { parseBool, parseId } from '../lib/query';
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

    const where: Prisma.TaskWhereInput = {};
    if (courseId) where.course_id = courseId;

    if (isCompleted !== undefined) {
      where.is_completed = isCompleted;
    } else if (status === 'pending') {
      where.is_completed = false;
    } else if (status === 'completed') {
      where.is_completed = true;
    }

    const tasks = await prisma.task.findMany({
      where,
      include: { course: { include: { semester: true } } },
      orderBy: [
        { is_completed: 'asc' },
        { due_date: { sort: 'asc', nulls: 'last' } },
        { created_at: 'desc' },
      ],
    });

    res.json({ success: true, data: tasks });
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

    res.status(201).json({
      success: true,
      message: 'Task created successfully',
      data: task,
    });
  })
);

router.patch(
  '/:id/toggle-complete',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Task not found' });
      return;
    }

    const existing = await prisma.task.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Task not found' });
      return;
    }

    const task = await prisma.task.update({
      where: { id },
      data: { is_completed: !existing.is_completed },
      include: { course: true },
    });

    res.json({
      success: true,
      message: 'Task status updated successfully',
      data: task,
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Task not found' });
      return;
    }

    const task = await prisma.task.findUnique({
      where: { id },
      include: { course: { include: { semester: true } } },
    });

    if (!task) {
      res.status(404).json({ success: false, message: 'Task not found' });
      return;
    }

    res.json({ success: true, data: task });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Task not found' });
      return;
    }

    const existing = await prisma.task.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Task not found' });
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

    res.json({
      success: true,
      message: 'Task updated successfully',
      data: task,
    });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Task not found' });
      return;
    }

    const existing = await prisma.task.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Task not found' });
      return;
    }

    await prisma.task.delete({ where: { id } });

    res.json({
      success: true,
      message: 'Task deleted successfully',
    });
  })
);

export default router;
