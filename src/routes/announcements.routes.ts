import { AttachmentType, Prisma } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { nowWib } from '../lib/date';
import { prisma } from '../lib/prisma';
import { parseBool, parseId, parsePagination } from '../lib/query';
import { errorResponse, paginatedResponse, successResponse } from '../lib/response';
import { asyncHandler } from '../middlewares/asyncHandler';
import { uploadAnnouncementMiddleware } from '../middlewares/upload';
import { r2Service } from '../services/r2.service';
import { reminderService } from '../services/reminder.service';

const router = Router();

const booleanField = z.preprocess((val) => {
  if (val === undefined) return undefined;
  const parsed = parseBool(val);
  return parsed !== undefined ? parsed : val;
}, z.boolean().optional());

const optionalUrl = z.preprocess((val) => {
  if (val === '') return null;
  return val;
}, z.string().url('Format action_url harus berupa URL yang valid (https://...)').nullable().optional());

const createSchema = z.object({
  title: z.string().min(1).max(255),
  content: z.string().nullable().optional(),
  action_url: optionalUrl,
  deadline: z.string().nullable().optional(),
  is_active: booleanField,
});

const updateSchema = z.object({
  title: z.string().min(1).max(255).optional(),
  content: z.string().nullable().optional(),
  action_url: optionalUrl,
  deadline: z.string().nullable().optional(),
  is_active: booleanField,
});

function parseDeadline(raw: string | null | undefined): Date | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null || raw.trim() === '') return null;

  const trimmed = raw.trim();
  // If user passes date-only "YYYY-MM-DD", treat as end of that day in WIB (+07:00)
  const normalized = /^\d{4}-\d{2}-\d{2}$/.test(trimmed)
    ? `${trimmed}T23:59:59+07:00`
    : trimmed;

  const parsed = new Date(normalized);
  if (Number.isNaN(parsed.getTime())) {
    throw new z.ZodError([
      {
        code: 'custom',
        path: ['deadline'],
        message: 'Format deadline tidak valid (gunakan YYYY-MM-DD atau ISO 8601)',
      },
    ]);
  }
  return parsed;
}

async function uploadAttachments(files: Express.Multer.File[]) {
  const uploaded: Array<{
    file_url: string;
    file_name: string;
    file_type: AttachmentType;
    mime_type: string;
    file_size: number;
  }> = [];

  for (const file of files) {
    const fileUrl = await r2Service.uploadAnnouncementAttachment(file);
    uploaded.push({
      file_url: fileUrl,
      file_name: file.originalname || 'attachment',
      file_type: file.mimetype === 'application/pdf' ? 'pdf' : 'image',
      mime_type: file.mimetype,
      file_size: file.size,
    });
  }

  return uploaded;
}

router.get(
  '/',
  asyncHandler(async (req, res) => {
    const isActive = parseBool(req.query.is_active);
    const activeOnly = parseBool(req.query.active_only) ?? false;
    const search = req.query.search ? String(req.query.search).trim() : '';
    const { page, perPage, skip, take } = parsePagination(req.query);

    const where: Prisma.AnnouncementWhereInput = {};
    const andConditions: Prisma.AnnouncementWhereInput[] = [];

    if (activeOnly) {
      where.is_active = true;
      const startOfTodayWib = nowWib().startOf('day').toDate();
      andConditions.push({
        OR: [{ deadline: null }, { deadline: { gte: startOfTodayWib } }],
      });
    } else if (isActive !== undefined) {
      where.is_active = isActive;
    }

    if (search) {
      andConditions.push({
        OR: [
          { title: { contains: search, mode: 'insensitive' } },
          { content: { contains: search, mode: 'insensitive' } },
        ],
      });
    }

    if (andConditions.length > 0) {
      where.AND = andConditions;
    }

    const [total, announcements] = await Promise.all([
      prisma.announcement.count({ where }),
      prisma.announcement.findMany({
        where,
        include: {
          attachments: { orderBy: { id: 'asc' } },
        },
        orderBy: [
          { is_active: 'desc' },
          { deadline: { sort: 'asc', nulls: 'last' } },
          { created_at: 'desc' },
        ],
        skip,
        take,
      }),
    ]);

    paginatedResponse(res, announcements, total, page, perPage);
  })
);

router.post(
  '/',
  uploadAnnouncementMiddleware.array('attachments', 5),
  asyncHandler(async (req, res) => {
    const validated = createSchema.parse(req.body);
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    const uploadedAttachments = files.length > 0 ? await uploadAttachments(files) : [];

    const announcement = await prisma.announcement.create({
      data: {
        title: validated.title,
        content: validated.content ?? null,
        action_url: validated.action_url ?? null,
        deadline: parseDeadline(validated.deadline) ?? null,
        is_active: validated.is_active ?? true,
        ...(uploadedAttachments.length > 0
          ? { attachments: { create: uploadedAttachments } }
          : {}),
      },
      include: {
        attachments: { orderBy: { id: 'asc' } },
      },
    });

    successResponse(res, announcement, 'Announcement created successfully', 201);
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Announcement not found', 404);
      return;
    }

    const announcement = await prisma.announcement.findUnique({
      where: { id },
      include: {
        attachments: { orderBy: { id: 'asc' } },
      },
    });

    if (!announcement) {
      errorResponse(res, 'Announcement not found', 404);
      return;
    }

    successResponse(res, announcement);
  })
);

const handleUpdateAnnouncement = asyncHandler(async (req, res) => {
  const id = parseId(req.params.id);
  if (!id) {
    errorResponse(res, 'Announcement not found', 404);
    return;
  }

  const existing = await prisma.announcement.findUnique({ where: { id } });
  if (!existing) {
    errorResponse(res, 'Announcement not found', 404);
    return;
  }

  const validated = updateSchema.parse(req.body);
  const deadline = parseDeadline(validated.deadline);
  const files = (req.files as Express.Multer.File[] | undefined) ?? [];
  const uploadedAttachments = files.length > 0 ? await uploadAttachments(files) : [];

  const announcement = await prisma.announcement.update({
    where: { id },
    data: {
      ...(validated.title !== undefined ? { title: validated.title } : {}),
      ...(validated.content !== undefined ? { content: validated.content } : {}),
      ...(validated.action_url !== undefined ? { action_url: validated.action_url } : {}),
      ...(deadline !== undefined ? { deadline } : {}),
      ...(validated.is_active !== undefined ? { is_active: validated.is_active } : {}),
      ...(uploadedAttachments.length > 0
        ? { attachments: { create: uploadedAttachments } }
        : {}),
    },
    include: {
      attachments: { orderBy: { id: 'asc' } },
    },
  });

  successResponse(res, announcement, 'Announcement updated successfully');
});

// Support both PUT and POST (for multipart/form-data compatibility)
router.put('/:id', uploadAnnouncementMiddleware.array('attachments', 5), handleUpdateAnnouncement);
router.post('/:id', uploadAnnouncementMiddleware.array('attachments', 5), handleUpdateAnnouncement);

router.delete(
  '/:id/attachments/:attachmentId',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    const attachmentId = parseId(req.params.attachmentId);
    if (!id || !attachmentId) {
      errorResponse(res, 'Attachment not found', 404);
      return;
    }

    const attachment = await prisma.announcementAttachment.findFirst({
      where: { id: attachmentId, announcement_id: id },
    });

    if (!attachment) {
      errorResponse(res, 'Attachment not found', 404);
      return;
    }

    await r2Service.deleteFile(attachment.file_url);
    await prisma.announcementAttachment.delete({ where: { id: attachmentId } });

    successResponse(res, null, 'Attachment deleted successfully');
  })
);

router.post(
  '/:id/broadcast',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Announcement not found', 404);
      return;
    }

    const announcement = await prisma.announcement.findUnique({
      where: { id },
      include: {
        attachments: { orderBy: { id: 'asc' } },
      },
    });

    if (!announcement) {
      errorResponse(res, 'Announcement not found', 404);
      return;
    }

    const dryRun = parseBool(req.body?.dry_run) ?? false;
    const group = req.body?.group ? String(req.body.group) : undefined;
    const result = await reminderService.broadcastAnnouncement(announcement, dryRun, group);

    if (result.status === 'failed') {
      errorResponse(res, 'Failed to broadcast announcement', 502, result);
      return;
    }

    successResponse(res, result, 'Announcement broadcast processed');
  })
);

router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const id = parseId(req.params.id);
    if (!id) {
      errorResponse(res, 'Announcement not found', 404);
      return;
    }

    const existing = await prisma.announcement.findUnique({
      where: { id },
      include: { attachments: true },
    });

    if (!existing) {
      errorResponse(res, 'Announcement not found', 404);
      return;
    }

    for (const att of existing.attachments) {
      await r2Service.deleteFile(att.file_url);
    }

    await prisma.announcement.delete({ where: { id } });

    successResponse(res, null, 'Announcement deleted successfully');
  })
);

export default router;
