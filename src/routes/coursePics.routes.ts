import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { parseId, parsePagination } from '../lib/query';
import { errorResponse, paginatedResponse, successResponse } from '../lib/response';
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
  asyncHandler(async (req, res) => {
    const { page, perPage, skip, take } = parsePagination(req.query);

    const [total, pics] = await Promise.all([
      prisma.coursePic.count(),
      prisma.coursePic.findMany({
        include: { _count: { select: { schedules: true } } },
        orderBy: { name: 'asc' },
        skip,
        take,
      }),
    ]);

    const items = pics.map(({ _count, ...rest }) => ({
      ...rest,
      schedules_count: _count.schedules,
    }));

    paginatedResponse(res, items, total, page, perPage);
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const validated = createSchema.parse(req.body);
    const pic = await prisma.coursePic.create({ data: validated });

    successResponse(res, pic, 'Course PIC created successfully', 201);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Course PIC not found', 404);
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
      errorResponse(res, 'Course PIC not found', 404);
      return;
    }

    successResponse(res, {
      ...pic,
      schedules: pic.schedules.map((s) => ({
        ...s,
        lecturer: s.lecturer ? serializeLecturer(s.lecturer) : null,
      })),
    });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Course PIC not found', 404);
      return;
    }

    const existing = await prisma.coursePic.findUnique({ where: { id } });
    if (!existing) {
      errorResponse(res, 'Course PIC not found', 404);
      return;
    }

    const validated = updateSchema.parse(req.body);
    const pic = await prisma.coursePic.update({
      where: { id },
      data: validated,
    });

    successResponse(res, pic, 'Course PIC updated successfully');
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Course PIC not found', 404);
      return;
    }

    const existing = await prisma.coursePic.findUnique({ where: { id } });
    if (!existing) {
      errorResponse(res, 'Course PIC not found', 404);
      return;
    }

    await prisma.coursePic.delete({ where: { id } });

    successResponse(res, null, 'Course PIC deleted successfully');
  })
);

export default router;
