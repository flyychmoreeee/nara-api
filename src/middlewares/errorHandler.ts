import { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import multer from 'multer';
import { ZodError } from 'zod';
import { errorResponse } from '../lib/response';

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof ZodError) {
    const errors: Record<string, string[]> = {};
    for (const issue of err.issues) {
      const key = issue.path.join('.') || '_root';
      if (!errors[key]) errors[key] = [];
      errors[key].push(issue.message);
    }

    errorResponse(res, 'Validation error', 422, { errors });
    return;
  }

  if (err instanceof multer.MulterError) {
    const msg =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran file melebihi batas maksimal yang diizinkan'
        : err.code === 'LIMIT_FILE_COUNT'
          ? 'Jumlah file melebihi batas maksimal (maks 5 file)'
          : err.message;
    errorResponse(res, msg, 422);
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      errorResponse(res, 'Data sudah ada (duplicate unique constraint)', 422, err.meta ?? null);
      return;
    }
    if (err.code === 'P2003') {
      errorResponse(res, 'Relasi foreign key tidak valid', 422, err.meta ?? null);
      return;
    }
    if (err.code === 'P2025') {
      errorResponse(res, 'Resource not found', 404);
      return;
    }
  }

  if (err instanceof Error && err.message.startsWith('INVALID_FILE_TYPE:')) {
    errorResponse(res, err.message.replace('INVALID_FILE_TYPE:', '').trim(), 422);
    return;
  }

  console.error('[Unhandled Error]', err);
  errorResponse(res, err instanceof Error ? err.message : 'Internal server error', 500);
}
