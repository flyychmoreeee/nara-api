import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { parseBool, parseId, parsePagination } from '../lib/query';
import { errorResponse, paginatedResponse, successResponse } from '../lib/response';
import { asyncHandler } from '../middlewares/asyncHandler';

const router = Router();

const createSchema = z.object({
  attendance_number: z.coerce.number().int().min(1),
  name: z.string().min(1).max(255),
  nickname: z.string().min(1).max(100),
  is_active: z.boolean().optional(),
});

const updateSchema = z.object({
  attendance_number: z.coerce.number().int().min(1).optional(),
  name: z.string().min(1).max(255).optional(),
  nickname: z.string().min(1).max(100).optional(),
  is_active: z.boolean().optional(),
});

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const isActive = parseBool(req.query.is_active);
    const search = req.query.search ? String(req.query.search).trim() : '';
    const { page, perPage, skip, take } = parsePagination(req.query);

    const where: Prisma.StudentWhereInput = {};
    if (isActive !== undefined) {
      where.is_active = isActive;
    }

    if (search) {
      const numericSearch = Number(search);
      where.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { nickname: { contains: search, mode: 'insensitive' } },
        ...(Number.isInteger(numericSearch) ? [{ attendance_number: numericSearch }] : []),
      ];
    }

    const [total, students] = await Promise.all([
      prisma.student.count({ where }),
      prisma.student.findMany({
        where,
        orderBy: { attendance_number: 'asc' },
        skip,
        take,
      }),
    ]);

    paginatedResponse(res, students, total, page, perPage);
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const validated = createSchema.parse(req.body);
    const student = await prisma.student.create({ data: validated });

    successResponse(res, student, 'Student created successfully', 201);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Student not found', 404);
      return;
    }

    const student = await prisma.student.findUnique({ where: { id } });
    if (!student) {
      errorResponse(res, 'Student not found', 404);
      return;
    }

    successResponse(res, student);
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Student not found', 404);
      return;
    }

    const existing = await prisma.student.findUnique({ where: { id } });
    if (!existing) {
      errorResponse(res, 'Student not found', 404);
      return;
    }

    const validated = updateSchema.parse(req.body);
    const student = await prisma.student.update({
      where: { id },
      data: validated,
    });

    successResponse(res, student, 'Student updated successfully');
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Student not found', 404);
      return;
    }

    const existing = await prisma.student.findUnique({ where: { id } });
    if (!existing) {
      errorResponse(res, 'Student not found', 404);
      return;
    }

    await prisma.student.delete({ where: { id } });

    successResponse(res, null, 'Student deleted successfully');
  })
);

export default router;
