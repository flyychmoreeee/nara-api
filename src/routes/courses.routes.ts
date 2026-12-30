import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { parseId, parsePagination, resolveSemesterFilter } from '../lib/query';
import { errorResponse, paginatedResponse, successResponse } from '../lib/response';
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
    const semesterId = await resolveSemesterFilter(req.query.semester_id);
    const { page, perPage, skip, take } = parsePagination(req.query);
    const where = semesterId ? { semester_id: semesterId } : undefined;

    const [total, courses] = await Promise.all([
      prisma.course.count({ where }),
      prisma.course.findMany({
        where,
        include: { semester: true },
        orderBy: { code: 'asc' },
        skip,
        take,
      }),
    ]);

    paginatedResponse(res, courses, total, page, perPage);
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

    successResponse(res, course, 'Course created successfully', 201);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Course not found', 404);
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
      errorResponse(res, 'Course not found', 404);
      return;
    }

    successResponse(res, {
      ...course,
      schedules: course.schedules.map((s) => ({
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
      errorResponse(res, 'Course not found', 404);
      return;
    }

    const existing = await prisma.course.findUnique({ where: { id } });
    if (!existing) {
      errorResponse(res, 'Course not found', 404);
      return;
    }

    const validated = updateSchema.parse(req.body);
    const course = await prisma.course.update({
      where: { id },
      data: validated,
      include: { semester: true },
    });

    successResponse(res, course, 'Course updated successfully');
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Course not found', 404);
      return;
    }

    const existing = await prisma.course.findUnique({ where: { id } });
    if (!existing) {
      errorResponse(res, 'Course not found', 404);
      return;
    }

    await prisma.course.delete({ where: { id } });

    successResponse(res, null, 'Course deleted successfully');
  })
);

export default router;
