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
  phone_number: z.string().min(1).max(30),
});

const updateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  gender: z.enum(['male', 'female']).optional(),
  phone_number: z.string().min(1).max(30).optional(),
});

router.get(
  '/',
  asyncHandler(async (_req, res) => {
    const pics = await prisma.coursePic.findMany({
      include: { _count: { select: { schedules: true } } },
      orderBy: { name: 'asc' },
    });

    const data = pics.map(({ _count, ...rest }) => ({
      ...rest,
      schedules_count: _count.schedules,
    }));

    res.json({ success: true, data });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const validated = createSchema.parse(req.body);
    const pic = await prisma.coursePic.create({ data: validated });

    res.status(201).json({
      success: true,
      message: 'Course PIC created successfully',
      data: pic,
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Course PIC not found' });
      return;
    }

    const pic = await prisma.coursePic.findUnique({
      where: { id },
      include: {
        schedules: {
          include: { course: true, lecturer: true },
        },
      },
    });

    if (!pic) {
      res.status(404).json({ success: false, message: 'Course PIC not found' });
      return;
    }

    res.json({
      success: true,
      data: {
        ...pic,
        schedules: pic.schedules.map((s) => ({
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
      res.status(404).json({ success: false, message: 'Course PIC not found' });
      return;
    }

    const existing = await prisma.coursePic.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Course PIC not found' });
      return;
    }

    const validated = updateSchema.parse(req.body);
    const pic = await prisma.coursePic.update({
      where: { id },
      data: validated,
    });

    res.json({
      success: true,
      message: 'Course PIC updated successfully',
      data: pic,
    });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Course PIC not found' });
      return;
    }

    const existing = await prisma.coursePic.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Course PIC not found' });
      return;
    }

    await prisma.coursePic.delete({ where: { id } });

    res.json({
      success: true,
      message: 'Course PIC deleted successfully',
    });
  })
);

export default router;
