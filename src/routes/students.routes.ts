import { Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { prisma } from '../lib/prisma';
import { parseBool, parseId, parseIntParam } from '../lib/query';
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
    const page = parseIntParam(req.query.page, 1);
    const perPage = parseIntParam(req.query.per_page, 10);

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
        skip: (page - 1) * perPage,
        take: perPage,
      }),
    ]);

    res.json({
      success: true,
      data: students,
      pagination: {
        current_page: page,
        last_page: Math.max(1, Math.ceil(total / perPage)),
        per_page: perPage,
        total,
      },
    });
  })
);

router.post(
  '/',
  asyncHandler(async (req, res) => {
    const validated = createSchema.parse(req.body);
    const student = await prisma.student.create({ data: validated });

    res.status(201).json({
      success: true,
      message: 'Student created successfully',
      data: student,
    });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Student not found' });
      return;
    }

    const student = await prisma.student.findUnique({ where: { id } });
    if (!student) {
      res.status(404).json({ success: false, message: 'Student not found' });
      return;
    }

    res.json({ success: true, data: student });
  })
);

router.put(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Student not found' });
      return;
    }

    const existing = await prisma.student.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Student not found' });
      return;
    }

    const validated = updateSchema.parse(req.body);
    const student = await prisma.student.update({
      where: { id },
      data: validated,
    });

    res.json({
      success: true,
      message: 'Student updated successfully',
      data: student,
    });
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Student not found' });
      return;
    }

    const existing = await prisma.student.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Student not found' });
      return;
    }

    await prisma.student.delete({ where: { id } });

    res.json({
      success: true,
      message: 'Student deleted successfully',
    });
  })
);

export default router;
