import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { parseId } from '../lib/query';
import { asyncHandler } from '../middlewares/asyncHandler';

const router = Router();

const createSchema = z.object({
  name: z.string().min(1).max(255),
  is_active: z.boolean().optional(),
});

const updateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  is_active: z.boolean().optional(),
});

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const semesters = await prisma.semester.findMany({
      include: { _count: { select: { courses: true } } },
      orderBy: { created_at: 'desc' },
    });

    const data = semesters.map(({ _count, ...rest }) => ({
      ...rest,
      courses_count: _count.courses,
    }));

    res.json({ success: true, data });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const validated = createSchema.parse(req.body);

    if (validated.is_active) {
      await prisma.semester.updateMany({
        where: { is_active: true },
        data: { is_active: false },
      });
    }

    const semester = await prisma.semester.create({
      data: validated,
    });

    res.status(201).json({
      success: true,
      message: 'Semester created successfully',
      data: semester,
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Semester not found' });
      return;
    }

    const semester = await prisma.semester.findUnique({
      where: { id },
      include: { courses: true },
    });

    if (!semester) {
      res.status(404).json({ success: false, message: 'Semester not found' });
      return;
    }

    res.json({ success: true, data: semester });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Semester not found' });
      return;
    }

    const existing = await prisma.semester.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Semester not found' });
      return;
    }

    const validated = updateSchema.parse(req.body);

    if (validated.is_active === true) {
      await prisma.semester.updateMany({
        where: { id: { not: id }, is_active: true },
        data: { is_active: false },
      });
    }

    const semester = await prisma.semester.update({
      where: { id },
      data: validated,
    });

    res.json({
      success: true,
      message: 'Semester updated successfully',
      data: semester,
    });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Semester not found' });
      return;
    }

    const existing = await prisma.semester.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Semester not found' });
      return;
    }

    await prisma.semester.delete({ where: { id } });

    res.json({
      success: true,
      message: 'Semester deleted successfully',
    });
  })
);

export default router;
