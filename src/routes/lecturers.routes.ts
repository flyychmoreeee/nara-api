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
  phone_number: z.string().max(30).nullable().optional(),
});

const updateSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  gender: z.enum(['male', 'female']).optional(),
  phone_number: z.string().max(30).nullable().optional(),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const { page, perPage, skip, take } = parsePagination(req.query);

    const [total, lecturers] = await Promise.all([
      prisma.lecturer.count(),
      prisma.lecturer.findMany({
        include: { _count: { select: { schedules: true } } },
        orderBy: { name: 'asc' },
        skip,
        take,
      }),
    ]);

    const items = lecturers.map(({ _count, ...rest }) => ({
      ...serializeLecturer(rest),
      schedules_count: _count.schedules,
    }));

    paginatedResponse(res, items, total, page, perPage);
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const validated = createSchema.parse(req.body);
    const lecturer = await prisma.lecturer.create({ data: validated });

    successResponse(res, serializeLecturer(lecturer), 'Lecturer created successfully', 201);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Lecturer not found', 404);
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
      errorResponse(res, 'Lecturer not found', 404);
      return;
    }

    successResponse(res, serializeLecturer(lecturer));
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Lecturer not found', 404);
      return;
    }

    const existing = await prisma.lecturer.findUnique({ where: { id } });
    if (!existing) {
      errorResponse(res, 'Lecturer not found', 404);
      return;
    }

    const validated = updateSchema.parse(req.body);
    const lecturer = await prisma.lecturer.update({
      where: { id },
      data: validated,
    });

    successResponse(res, serializeLecturer(lecturer), 'Lecturer updated successfully');
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Lecturer not found', 404);
      return;
    }

    const existing = await prisma.lecturer.findUnique({
      where: { id },
      include: { _count: { select: { schedules: true } } },
    });
    if (!existing) {
      errorResponse(res, 'Lecturer not found', 404);
      return;
    }

    if (existing._count.schedules > 0) {
      errorResponse(
        res,
        'Dosen tidak dapat dihapus karena masih terhubung dengan riwayat jadwal.',
        409
      );
      return;
    }

    await prisma.lecturer.delete({ where: { id } });

    successResponse(res, null, 'Lecturer deleted successfully');
  })
);

export default router;
