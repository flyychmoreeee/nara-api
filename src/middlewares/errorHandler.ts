import { NextFunction, Request, Response } from 'express';
import { Prisma } from '@prisma/client';
import multer from 'multer';
import { ZodError } from 'zod';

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

    res.status(422).json({
      success: false,
      message: 'Validation error',
      errors,
    });
    return;
  }

  if (err instanceof multer.MulterError) {
    const msg =
      err.code === 'LIMIT_FILE_SIZE'
        ? 'Ukuran file gambar maksimal 2MB'
        : err.message;
    res.status(422).json({
      success: false,
      message: msg,
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (err.code === 'P2002') {
      res.status(422).json({
        success: false,
        message: 'Data sudah ada (duplicate unique constraint)',
        meta: err.meta,
      });
      return;
    }
    if (err.code === 'P2003') {
      res.status(422).json({
        success: false,
        message: 'Relasi foreign key tidak valid',
        meta: err.meta,
      });
      return;
    }
    if (err.code === 'P2025') {
      res.status(404).json({
        success: false,
        message: 'Resource not found',
      });
      return;
    }
  }

  if (err instanceof Error && err.message.startsWith('INVALID_FILE_TYPE:')) {
    res.status(422).json({
      success: false,
      message: err.message.replace('INVALID_FILE_TYPE:', '').trim(),
    });
    return;
  }

  console.error('[Unhandled Error]', err);
  res.status(500).json({
    success: false,
    message: err instanceof Error ? err.message : 'Internal server error',
  });
}
