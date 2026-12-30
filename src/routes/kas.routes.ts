import { KasWeekType, PaymentMethod, PaymentStatus, Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { parseDateOnly } from '../lib/date';
import { prisma } from '../lib/prisma';
import { parseId, parseIntParam } from '../lib/query';
import { serializeKasExpense, serializeKasWeek } from '../lib/serializers';
import { asyncHandler } from '../middlewares/asyncHandler';
import { uploadReceiptMiddleware } from '../middlewares/upload';
import { kasSpreadsheetService } from '../services/kasSpreadsheet.service';
import { r2Service } from '../services/r2.service';

const router = Router();

// ---------------------------------------------------------------------------
// Kas Overview & Matrix & Payments
// ---------------------------------------------------------------------------

router.get(
  '/overview',
  asyncHandler(async (_req, res) => {
    const [incomeAgg, cashAgg, qrisAgg, expenseAgg] = await Promise.all([
      prisma.kasPayment.aggregate({
        where: { status: 'paid' },
        _sum: { amount_paid: true },
      }),
      prisma.kasPayment.aggregate({
        where: { status: 'paid', payment_method: 'cash' },
        _sum: { amount_paid: true },
      }),
      prisma.kasPayment.aggregate({
        where: { status: 'paid', payment_method: 'qris' },
        _sum: { amount_paid: true },
      }),
      prisma.kasExpense.aggregate({
        _sum: { amount: true },
      }),
    ]);

    const totalIncome = incomeAgg._sum.amount_paid ?? 0;
    const totalCashIncome = cashAgg._sum.amount_paid ?? 0;
    const totalQrisIncome = qrisAgg._sum.amount_paid ?? 0;
    const totalExpense = expenseAgg._sum.amount ?? 0;
    const balance = totalIncome - totalExpense;

    const activeWeek =
      (await prisma.kasWeek.findFirst({
        where: { type: 'routine', is_active: true },
      })) ??
      (await prisma.kasWeek.findFirst({
        where: { type: 'routine' },
        orderBy: [{ year: 'desc' }, { month: 'desc' }, { week: 'desc' }],
      }));

    let activeWeekStats: Record<string, unknown> | null = null;
    if (activeWeek) {
      const [totalActiveStudents, paidPayments] = await Promise.all([
        prisma.student.count({ where: { is_active: true } }),
        prisma.kasPayment.findMany({
          where: { kas_week_id: activeWeek.id, status: 'paid' },
        }),
      ]);

      const paidCount = paidPayments.length;
      const cashCount = paidPayments.filter((p) => p.payment_method === 'cash').length;
      const qrisCount = paidPayments.filter((p) => p.payment_method === 'qris').length;

      activeWeekStats = {
        id: activeWeek.id,
        title: activeWeek.title,
        amount: activeWeek.amount,
        total_students: totalActiveStudents,
        paid_count: paidCount,
        unpaid_count: Math.max(0, totalActiveStudents - paidCount),
        cash_count: cashCount,
        qris_count: qrisCount,
        collected: paidCount * activeWeek.amount,
        collected_cash: cashCount * activeWeek.amount,
        collected_qris: qrisCount * activeWeek.amount,
      };
    }

    const recentExpenses = await prisma.kasExpense.findMany({
      orderBy: [{ expense_date: 'desc' }, { id: 'desc' }],
      take: 5,
    });

    res.json({
      success: true,
      data: {
        balance,
        total_income: totalIncome,
        total_cash_income: totalCashIncome,
        total_qris_income: totalQrisIncome,
        total_expense: totalExpense,
        active_week: activeWeekStats,
        recent_expenses: recentExpenses.map(serializeKasExpense),
      },
    });
  })
);

router.get(
  '/matrix',
  asyncHandler(async (req, res) => {
    const type = req.query.type ? String(req.query.type) : undefined;
    const year = req.query.year ? Number(req.query.year) : null;
    const month = req.query.month ? Number(req.query.month) : null;
    const limitWeeks = parseIntParam(req.query.limit_weeks, 25);

    const where: Prisma.KasWeekWhereInput = {};
    if (type === 'routine' || type === 'incidental') {
      where.type = type;
    }

    const andConditions: Prisma.KasWeekWhereInput[] = [];
    if (year && Number.isInteger(year)) {
      andConditions.push({ OR: [{ year }, { year: null }] });
    }
    if (month && Number.isInteger(month)) {
      andConditions.push({ OR: [{ month }, { month: null }] });
    }
    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    const rawWeeks = await prisma.kasWeek.findMany({ where });
    const weeks = rawWeeks
      .sort(
        (a, b) =>
          (a.year ?? 0) - (b.year ?? 0) ||
          (a.month ?? 0) - (b.month ?? 0) ||
          (a.week ?? 0) - (b.week ?? 0) ||
          a.id - b.id
      )
      .slice(0, limitWeeks);

    const weekIds = weeks.map((w) => w.id);

    const [students, payments] = await Promise.all([
      prisma.student.findMany({
        where: { is_active: true },
        orderBy: { attendance_number: 'asc' },
      }),
      weekIds.length > 0
        ? prisma.kasPayment.findMany({
            where: { kas_week_id: { in: weekIds }, status: 'paid' },
          })
        : Promise.resolve([]),
    ]);

    const paymentMap = new Map<string, { is_paid: true; payment_method: PaymentMethod }>();
    for (const p of payments) {
      paymentMap.set(`${p.student_id}:${p.kas_week_id}`, {
        is_paid: true,
        payment_method: p.payment_method,
      });
    }

    const matrix = students.map((student) => {
      let unpaidCount = 0;
      let totalArrears = 0;

      const weekStatuses = weeks.map((w) => {
        const info = paymentMap.get(`${student.id}:${w.id}`);
        const isPaid = Boolean(info);
        if (!isPaid) {
          unpaidCount++;
          totalArrears += w.amount;
        }
        return {
          week_id: w.id,
          week_title: w.title,
          is_paid: isPaid,
          payment_method: isPaid ? (info?.payment_method ?? 'cash') : null,
        };
      });

      return {
        id: student.id,
        attendance_number: student.attendance_number,
        name: student.name,
        nickname: student.nickname,
        weeks: weekStatuses,
        unpaid_weeks_count: unpaidCount,
        total_arrears: totalArrears,
      };
    });

    res.json({
      success: true,
      weeks: weeks.map(serializeKasWeek),
      students: matrix,
    });
  })
);

const togglePaymentSchema = z.object({
  student_id: z.coerce.number().int().positive(),
  kas_week_id: z.coerce.number().int().positive(),
  payment_method: z.enum(['cash', 'qris']).nullable().optional(),
  status: z.enum(['paid', 'unpaid']).nullable().optional(),
  notes: z.string().max(255).nullable().optional(),
});

router.post(
  '/toggle-payment',
  asyncHandler(async (req, res) => {
    const validated = togglePaymentSchema.parse(req.body);

    const [student, week] = await Promise.all([
      prisma.student.findUnique({ where: { id: validated.student_id } }),
      prisma.kasWeek.findUnique({ where: { id: validated.kas_week_id } }),
    ]);

    if (!student) {
      res.status(422).json({ success: false, message: 'Student not found' });
      return;
    }
    if (!week) {
      res.status(422).json({ success: false, message: 'Kas week not found' });
      return;
    }

    const existing = await prisma.kasPayment.findUnique({
      where: {
        student_id_kas_week_id: {
          student_id: validated.student_id,
          kas_week_id: validated.kas_week_id,
        },
      },
    });

    const desiredStatus = validated.status ?? undefined;
    const paymentMethod = validated.payment_method ?? undefined;

    let payment;
    let message: string;

    if (existing) {
      const newStatus: PaymentStatus =
        desiredStatus ?? (existing.status === 'paid' ? 'unpaid' : 'paid');

      if (newStatus === 'unpaid') {
        payment = await prisma.kasPayment.update({
          where: { id: existing.id },
          data: { status: 'unpaid', paid_at: null },
        });
        message = 'Pembayaran dibatalkan (Belum Bayar)';
      } else {
        payment = await prisma.kasPayment.update({
          where: { id: existing.id },
          data: {
            status: 'paid',
            paid_at: existing.paid_at ?? new Date(),
            amount_paid: week.amount,
            payment_method: paymentMethod ?? existing.payment_method ?? 'cash',
            notes: validated.notes !== undefined ? validated.notes : existing.notes,
          },
        });
        message = 'Pembayaran berhasil dicatat (Lunas)';
      }
    } else {
      const isPaid = (desiredStatus ?? 'paid') === 'paid';
      payment = await prisma.kasPayment.create({
        data: {
          student_id: validated.student_id,
          kas_week_id: validated.kas_week_id,
          amount_paid: isPaid ? week.amount : 0,
          status: isPaid ? 'paid' : 'unpaid',
          paid_at: isPaid ? new Date() : null,
          payment_method: paymentMethod ?? 'cash',
          notes: validated.notes ?? null,
        },
      });
      message = isPaid
        ? 'Pembayaran berhasil dicatat (Lunas)'
        : 'Status pembayaran disetel Belum Bayar';
    }

    await kasSpreadsheetService.syncQuietly();

    res.json({
      success: true,
      message,
      data: {
        student_id: payment.student_id,
        kas_week_id: payment.kas_week_id,
        status: payment.status,
        is_paid: payment.status === 'paid',
        payment_method: payment.payment_method,
        paid_at: payment.paid_at,
        amount_paid: payment.amount_paid,
        notes: payment.notes,
      },
    });
  })
);

router.get(
  '/weeks/:weekId/students',
  asyncHandler(async (req, res) => {
    const weekId = parseId(req.params.weekId);
    if (!weekId) {
      res.status(404).json({ success: false, message: 'Kas week not found' });
      return;
    }

    const week = await prisma.kasWeek.findUnique({ where: { id: weekId } });
    if (!week) {
      res.status(404).json({ success: false, message: 'Kas week not found' });
      return;
    }

    const search = req.query.search ? String(req.query.search).trim() : '';
    const studentWhere: Prisma.StudentWhereInput = { is_active: true };
    if (search) {
      const numericSearch = Number(search);
      studentWhere.OR = [
        { name: { contains: search, mode: 'insensitive' } },
        { nickname: { contains: search, mode: 'insensitive' } },
        ...(Number.isInteger(numericSearch) ? [{ attendance_number: numericSearch }] : []),
      ];
    }

    const [students, payments] = await Promise.all([
      prisma.student.findMany({
        where: studentWhere,
        orderBy: { attendance_number: 'asc' },
      }),
      prisma.kasPayment.findMany({ where: { kas_week_id: weekId } }),
    ]);

    const paymentByStudent = new Map(payments.map((p) => [p.student_id, p]));

    const studentList = students.map((student) => {
      const payment = paymentByStudent.get(student.id);
      const isPaid = Boolean(payment && payment.status === 'paid');
      return {
        id: student.id,
        attendance_number: student.attendance_number,
        name: student.name,
        nickname: student.nickname,
        is_paid: isPaid,
        status: isPaid ? 'paid' : 'unpaid',
        payment_method: isPaid ? (payment?.payment_method ?? 'cash') : null,
        amount_paid: isPaid ? (payment?.amount_paid ?? 0) : 0,
        paid_at: isPaid ? (payment?.paid_at ?? null) : null,
        notes: payment?.notes ?? null,
      };
    });

    const totalStudents = students.length;
    const paidStudents = studentList.filter((s) => s.is_paid);
    const paidCount = paidStudents.length;
    const unpaidCount = totalStudents - paidCount;
    const cashCount = paidStudents.filter((s) => s.payment_method === 'cash').length;
    const qrisCount = paidStudents.filter((s) => s.payment_method === 'qris').length;
    const totalCollected = paidCount * week.amount;
    const targetAmount = totalStudents * week.amount;

    res.json({
      success: true,
      week: serializeKasWeek(week),
      stats: {
        total_students: totalStudents,
        paid_count: paidCount,
        unpaid_count: unpaidCount,
        cash_count: cashCount,
        qris_count: qrisCount,
        total_collected: totalCollected,
        total_cash: cashCount * week.amount,
        total_qris: qrisCount * week.amount,
        target_amount: targetAmount,
        collection_percentage:
          targetAmount > 0 ? Math.round((totalCollected / targetAmount) * 1000) / 10 : 0,
      },
      data: studentList,
    });
  })
);

// ---------------------------------------------------------------------------
// Kas Weeks CRUD
// ---------------------------------------------------------------------------

const kasWeekBaseSchema = z.object({
  title: z.string().min(1).max(255),
  type: z.enum(['routine', 'incidental']).optional(),
  description: z.string().nullable().optional(),
  week: z.coerce.number().int().min(1).max(5).nullable().optional(),
  month: z.coerce.number().int().min(1).max(12).nullable().optional(),
  year: z.coerce.number().int().min(2020).max(2100).nullable().optional(),
  amount: z.coerce.number().int().min(0).optional(),
  start_date: z.string().nullable().optional(),
  end_date: z.string().nullable().optional(),
  due_date: z.string().nullable().optional(),
  is_active: z.boolean().optional(),
});

router.get(
  '/weeks',
  asyncHandler(async (req, res) => {
    const type = req.query.type ? String(req.query.type) : undefined;
    const year = req.query.year ? Number(req.query.year) : null;
    const month = req.query.month ? Number(req.query.month) : null;

    const where: Prisma.KasWeekWhereInput = {};
    if (type === 'routine' || type === 'incidental') {
      where.type = type;
    }

    const andConditions: Prisma.KasWeekWhereInput[] = [];
    if (year && Number.isInteger(year)) {
      andConditions.push({ OR: [{ year }, { year: null }] });
    }
    if (month && Number.isInteger(month)) {
      andConditions.push({ OR: [{ month }, { month: null }] });
    }
    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    const rawWeeks = await prisma.kasWeek.findMany({
      where,
      include: {
        payments: {
          where: { status: 'paid' },
          select: { amount_paid: true },
        },
      },
    });

    const sorted = rawWeeks.sort(
      (a, b) =>
        (b.year ?? 0) - (a.year ?? 0) ||
        (b.month ?? 0) - (a.month ?? 0) ||
        (b.week ?? 0) - (a.week ?? 0) ||
        b.id - a.id
    );

    const data = sorted.map(({ payments, ...week }) => ({
      ...serializeKasWeek(week),
      paid_count: payments.length,
      total_collected: payments.reduce((sum, p) => sum + p.amount_paid, 0),
    }));

    res.json({ success: true, data });
  })
);

router.post(
  '/weeks',
  asyncHandler(async (req, res) => {
    const validated = kasWeekBaseSchema.parse(req.body);
    const type: KasWeekType = validated.type ?? 'routine';

    if (type === 'routine' && (!validated.week || !validated.month || !validated.year)) {
      res.status(422).json({
        success: false,
        message: 'Validation error',
        errors: {
          week: ['week, month, dan year wajib diisi untuk tipe routine'],
        },
      });
      return;
    }

    if (validated.is_active) {
      await prisma.kasWeek.updateMany({
        where: { type, is_active: true },
        data: { is_active: false },
      });
    }

    const week = await prisma.kasWeek.create({
      data: {
        title: validated.title,
        type,
        description: validated.description ?? null,
        week: validated.week ?? null,
        month: validated.month ?? null,
        year: validated.year ?? null,
        amount: validated.amount ?? 5000,
        start_date: validated.start_date ? parseDateOnly(validated.start_date) : null,
        end_date: validated.end_date ? parseDateOnly(validated.end_date) : null,
        due_date: validated.due_date ? parseDateOnly(validated.due_date) : null,
        is_active: validated.is_active ?? true,
      },
    });

    await kasSpreadsheetService.syncQuietly();

    res.status(201).json({
      success: true,
      message: `${week.type === 'incidental' ? 'Iuran khusus' : 'Kas week'} created successfully`,
      data: serializeKasWeek(week),
    });
  })
);

router.get(
  '/weeks/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Kas week not found' });
      return;
    }

    const week = await prisma.kasWeek.findUnique({ where: { id } });
    if (!week) {
      res.status(404).json({ success: false, message: 'Kas week not found' });
      return;
    }

    res.json({ success: true, data: serializeKasWeek(week) });
  })
);

router.put(
  '/weeks/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Kas week not found' });
      return;
    }

    const existing = await prisma.kasWeek.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Kas week not found' });
      return;
    }

    const validated = kasWeekBaseSchema.partial().parse(req.body);
    const type: KasWeekType = validated.type ?? existing.type;

    if (validated.is_active) {
      await prisma.kasWeek.updateMany({
        where: { type, is_active: true, id: { not: id } },
        data: { is_active: false },
      });
    }

    const week = await prisma.kasWeek.update({
      where: { id },
      data: {
        ...(validated.title !== undefined ? { title: validated.title } : {}),
        ...(validated.type !== undefined ? { type: validated.type } : {}),
        ...(validated.description !== undefined ? { description: validated.description } : {}),
        ...(validated.week !== undefined ? { week: validated.week } : {}),
        ...(validated.month !== undefined ? { month: validated.month } : {}),
        ...(validated.year !== undefined ? { year: validated.year } : {}),
        ...(validated.amount !== undefined ? { amount: validated.amount } : {}),
        ...(validated.start_date !== undefined
          ? { start_date: validated.start_date ? parseDateOnly(validated.start_date) : null }
          : {}),
        ...(validated.end_date !== undefined
          ? { end_date: validated.end_date ? parseDateOnly(validated.end_date) : null }
          : {}),
        ...(validated.due_date !== undefined
          ? { due_date: validated.due_date ? parseDateOnly(validated.due_date) : null }
          : {}),
        ...(validated.is_active !== undefined ? { is_active: validated.is_active } : {}),
      },
    });

    await kasSpreadsheetService.syncQuietly();

    res.json({
      success: true,
      message: 'Kas week updated successfully',
      data: serializeKasWeek(week),
    });
  })
);

router.delete(
  '/weeks/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Kas week not found' });
      return;
    }

    const existing = await prisma.kasWeek.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Kas week not found' });
      return;
    }

    await prisma.kasWeek.delete({ where: { id } });
    await kasSpreadsheetService.syncQuietly();

    res.json({
      success: true,
      message: 'Kas week deleted successfully',
    });
  })
);

// ---------------------------------------------------------------------------
// Kas Expenses CRUD (with Cloudflare R2 Receipt Upload)
// ---------------------------------------------------------------------------

const createExpenseSchema = z.object({
  title: z.string().min(1).max(255),
  amount: z.coerce.number().int().min(1),
  expense_date: z.string().regex(/^\d{4}-\d{2}-\d{2}/, 'Format expense_date harus YYYY-MM-DD'),
  notes: z.string().nullable().optional(),
});

const updateExpenseSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  amount: z.coerce.number().int().min(1).optional(),
  expense_date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}/, 'Format expense_date harus YYYY-MM-DD')
    .optional(),
  notes: z.string().nullable().optional(),
});

router.get(
  '/expenses',
  asyncHandler(async (req, res) => {
    const search = req.query.search ? String(req.query.search).trim() : '';
    const year = req.query.year ? Number(req.query.year) : null;
    const month = req.query.month ? Number(req.query.month) : null;
    const page = parseIntParam(req.query.page, 1);
    const perPage = parseIntParam(req.query.per_page, 10);

    const where: Prisma.KasExpenseWhereInput = {};
    if (search) {
      where.OR = [
        { title: { contains: search, mode: 'insensitive' } },
        { notes: { contains: search, mode: 'insensitive' } },
      ];
    }

    if (year && Number.isInteger(year)) {
      const startMonth = month && month >= 1 && month <= 12 ? month - 1 : 0;
      const endMonth = month && month >= 1 && month <= 12 ? month : 12;
      where.expense_date = {
        gte: new Date(Date.UTC(year, startMonth, 1)),
        lt: new Date(Date.UTC(year, endMonth, 1)),
      };
    }

    const [total, expenses] = await Promise.all([
      prisma.kasExpense.count({ where }),
      prisma.kasExpense.findMany({
        where,
        orderBy: [{ expense_date: 'desc' }, { id: 'desc' }],
        skip: (page - 1) * perPage,
        take: perPage,
      }),
    ]);

    res.json({
      success: true,
      data: expenses.map(serializeKasExpense),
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
  '/expenses',
  uploadReceiptMiddleware.single('receipt_image'),
  asyncHandler(async (req, res) => {
    const validated = createExpenseSchema.parse(req.body);

    let receiptUrl: string | null = null;
    if (req.file) {
      receiptUrl = await r2Service.uploadReceipt(req.file);
    }

    const expense = await prisma.kasExpense.create({
      data: {
        title: validated.title,
        amount: validated.amount,
        expense_date: parseDateOnly(validated.expense_date),
        receipt_image: receiptUrl,
        notes: validated.notes ?? null,
      },
    });

    await kasSpreadsheetService.syncQuietly();

    res.status(201).json({
      success: true,
      message: 'Expense created successfully',
      data: serializeKasExpense(expense),
    });
  })
);

router.get(
  '/expenses/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Expense not found' });
      return;
    }

    const expense = await prisma.kasExpense.findUnique({ where: { id } });
    if (!expense) {
      res.status(404).json({ success: false, message: 'Expense not found' });
      return;
    }

    res.json({ success: true, data: serializeKasExpense(expense) });
  })
);

const handleUpdateExpense = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    res.status(404).json({ success: false, message: 'Expense not found' });
    return;
  }

  const existing = await prisma.kasExpense.findUnique({ where: { id } });
  if (!existing) {
    res.status(404).json({ success: false, message: 'Expense not found' });
    return;
  }

  const validated = updateExpenseSchema.parse(req.body);
  let receiptUrl: string | undefined;

  if (req.file) {
    receiptUrl = await r2Service.uploadReceipt(req.file);
    if (existing.receipt_image) {
      await r2Service.deleteReceipt(existing.receipt_image);
    }
  }

  const expense = await prisma.kasExpense.update({
    where: { id },
    data: {
      ...(validated.title !== undefined ? { title: validated.title } : {}),
      ...(validated.amount !== undefined ? { amount: validated.amount } : {}),
      ...(validated.expense_date ? { expense_date: parseDateOnly(validated.expense_date) } : {}),
      ...(validated.notes !== undefined ? { notes: validated.notes } : {}),
      ...(receiptUrl !== undefined ? { receipt_image: receiptUrl } : {}),
    },
  });

  await kasSpreadsheetService.syncQuietly();

  res.json({
    success: true,
    message: 'Expense updated successfully',
    data: serializeKasExpense(expense),
  });
});

// Support both PUT and POST (for multipart/form-data with _method=PUT compatibility)
router.put('/expenses/:id', uploadReceiptMiddleware.single('receipt_image'), handleUpdateExpense);
router.post('/expenses/:id', uploadReceiptMiddleware.single('receipt_image'), handleUpdateExpense);

router.delete(
  '/expenses/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      res.status(404).json({ success: false, message: 'Expense not found' });
      return;
    }

    const existing = await prisma.kasExpense.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ success: false, message: 'Expense not found' });
      return;
    }

    if (existing.receipt_image) {
      await r2Service.deleteReceipt(existing.receipt_image);
    }

    await prisma.kasExpense.delete({ where: { id } });
    await kasSpreadsheetService.syncQuietly();

    res.json({
      success: true,
      message: 'Expense deleted successfully',
    });
  })
);

// ---------------------------------------------------------------------------
// Google Spreadsheet Integration
// ---------------------------------------------------------------------------

router.get(
  '/spreadsheet/status',
  asyncHandler(async (_req, res) => {
    const status = await kasSpreadsheetService.getStatus();
    res.json({ success: true, data: status });
  })
);

router.get(
  '/spreadsheet/payload',
  asyncHandler(async (_req, res) => {
    const payload = await kasSpreadsheetService.buildPayload();
    res.json({ success: true, data: payload });
  })
);

router.post(
  '/spreadsheet/sync',
  asyncHandler(async (req, res) => {
    const webhookUrl = req.body?.webhook_url ? String(req.body.webhook_url) : undefined;
    const result = await kasSpreadsheetService.sync(webhookUrl);

    if (!result.success) {
      res.status(422).json({
        success: false,
        message: result.message || 'Sinkronisasi ke Google Spreadsheet gagal',
        error_detail: result.error_detail ?? null,
      });
      return;
    }

    res.json({
      success: true,
      message: result.message,
      synced_at: result.synced_at ?? new Date().toISOString(),
      data: result.data ?? null,
    });
  })
);

export default router;
