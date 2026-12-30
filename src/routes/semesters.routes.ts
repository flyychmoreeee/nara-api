import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { parseId, parsePagination } from '../lib/query';
import { errorResponse, paginatedResponse, successResponse } from '../lib/response';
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
  asyncHandler(async (req, res) => {
    const { page, perPage, skip, take } = parsePagination(req.query);

    const [total, semesters] = await Promise.all([
      prisma.semester.count(),
      prisma.semester.findMany({
        include: { _count: { select: { courses: true } } },
        orderBy: { created_at: 'desc' },
        skip,
        take,
      }),
    ]);

    const items = semesters.map(({ _count, ...rest }) => ({
      ...rest,
      courses_count: _count.courses,
    }));

    paginatedResponse(res, items, total, page, perPage);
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

    successResponse(res, semester, 'Semester created successfully', 201);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Semester not found', 404);
      return;
    }

    const semester = await prisma.semester.findUnique({
      where: { id },
      include: { courses: true },
    });

    if (!semester) {
      errorResponse(res, 'Semester not found', 404);
      return;
    }

    successResponse(res, semester);
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Semester not found', 404);
      return;
    }

    const existing = await prisma.semester.findUnique({ where: { id } });
    if (!existing) {
      errorResponse(res, 'Semester not found', 404);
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

    successResponse(res, semester, 'Semester updated successfully');
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Semester not found', 404);
      return;
    }

    const existing = await prisma.semester.findUnique({ where: { id } });
    if (!existing) {
      errorResponse(res, 'Semester not found', 404);
      return;
    }

    await prisma.semester.delete({ where: { id } });

    successResponse(res, null, 'Semester deleted successfully');
  })
);

export default router;
