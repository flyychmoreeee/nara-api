import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { parseId } from '../lib/query';
import { serializeLecturer } from '../lib/serializers';
import { asyncHandler } from '../middlewares/asyncHandler';

const router = Router();

const createSchema = z.object({
  name: z.string().min(1).max(255),
  gender: z.enum(['male', 'female']),
  phone_number: z.string().max(30).nullable().optional(),
});

const updateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  gender: z.enum(['male', 'female']).optional(),
  phone_number: z.string().max(30).nullable().optional(),
});

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const lecturers = await prisma.lecturer.findMany({
      include: { _count: { select: { schedules: true } } },
      orderBy: { name: 'asc' },
    });

    const data = lecturers.map(({ _count, ...rest }) => ({
      ...serializeLecturer(rest),
      schedules_count: _count.schedules,
    }));

    res.json({ success: true, data });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const validated = createSchema.parse(req.body);
    const lecturer = await prisma.lecturer.create({ data: validated });

    res.status(201).json({
      success: true,
      message: 'Lecturer created successfully',
      data: serializeLecturer(lecturer),
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Lecturer not found' });
      return;
    }

    const lecturer = await prisma.lecturer.findUnique({
      where: { id },
      include: {
        schedules: {
          include: { course: true, course_pic: true },
        },
      },
    });

    if (!lecturer) {
      res.status(404).json({ success: false, message: 'Lecturer not found' });
      return;
    }

    res.json({ success: true, data: serializeLecturer(lecturer) });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Lecturer not found' });
      return;
    }

    const existing = await prisma.lecturer.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Lecturer not found' });
      return;
    }

    const validated = updateSchema.parse(req.body);
    const lecturer = await prisma.lecturer.update({
      where: { id },
      data: validated,
    });

    res.json({
      success: true,
      message: 'Lecturer updated successfully',
      data: serializeLecturer(lecturer),
    });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Lecturer not found' });
      return;
    }

    const existing = await prisma.lecturer.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Lecturer not found' });
      return;
    }

    await prisma.lecturer.delete({ where: { id } });

    res.json({
      success: true,
      message: 'Lecturer deleted successfully',
    });
  })
);

export default router;
