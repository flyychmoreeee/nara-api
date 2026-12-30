import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { parseId } from '../lib/query';
import { serializeLecturer } from '../lib/serializers';
import { asyncHandler } from '../middlewares/asyncHandler';

const router = Router();

const createSchema = z.object({
  semester_id: z.coerce.number().int().positive(),
  code: z.string().min(1).max(50),
  name: z.string().min(1).max(255),
  credits: z.coerce.number().int().min(1).max(10).optional(),
  hours: z.coerce.number().int().min(1).max(20).optional(),
});

const updateSchema = z.object({
  semester_id: z.coerce.number().int().positive().optional(),
  code: z.string().min(1).max(50).optional(),
  name: z.string().min(1).max(255).optional(),
  credits: z.coerce.number().int().min(1).max(10).optional(),
  hours: z.coerce.number().int().min(1).max(20).optional(),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const semesterId = req.query.semester_id ? parseId(String(req.query.semester_id)) : null;

    const courses = await prisma.course.findMany({
      where: semesterId ? { semester_id: semesterId } : undefined,
      include: { semester: true },
      orderBy: { code: 'asc' },
    });

    res.json({ success: true, data: courses });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const validated = createSchema.parse(req.body);
    const course = await prisma.course.create({
      data: validated,
      include: { semester: true },
    });

    res.status(201).json({
      success: true,
      message: 'Course created successfully',
      data: course,
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Course not found' });
      return;
    }

    const course = await prisma.course.findUnique({
      where: { id },
      include: {
        semester: true,
        schedules: {
          include: { lecturer: true, course_pic: true },
        },
      },
    });

    if (!course) {
      res.status(404).json({ success: false, message: 'Course not found' });
      return;
    }

    res.json({
      success: true,
      data: {
        ...course,
        schedules: course.schedules.map((s) => ({
          ...s,
          lecturer: s.lecturer ? serializeLecturer(s.lecturer) : null,
        })),
      },
    });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Course not found' });
      return;
    }

    const existing = await prisma.course.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Course not found' });
      return;
    }

    const validated = updateSchema.parse(req.body);
    const course = await prisma.course.update({
      where: { id },
      data: validated,
      include: { semester: true },
    });

    res.json({
      success: true,
      message: 'Course updated successfully',
      data: course,
    });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Course not found' });
      return;
    }

    const existing = await prisma.course.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Course not found' });
      return;
    }

    await prisma.course.delete({ where: { id } });

    res.json({
      success: true,
      message: 'Course deleted successfully',
    });
  })
);

export default router;
