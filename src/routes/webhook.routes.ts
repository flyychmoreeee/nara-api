import { Router } from 'express';
import { successResponse } from '../lib/response';
import { asyncHandler } from '../middlewares/asyncHandler';
import { FonnteWebhookPayload, whatsAppCommandHandler } from '../services/whatsappCommand.service';

const router = Router();

router.get('/fonnte', (_req, res) => {
  successResponse(res, { status: 'active' }, 'NARA Fonnte webhook endpoint is active and ready.');
});

router.post(
  '/fonnte',
  asyncHandler(async (req, res) => {
    const payload = (req.body ?? {}) as FonnteWebhookPayload;

    console.info('[WhatsApp Webhook] Received:', {
      sender: payload.sender ?? null,
      from: payload.from ?? null,
      message: payload.message ?? null,
      member: payload.member ?? null,
      name: payload.name ?? null,
    });

    const result = await whatsAppCommandHandler.handle(payload);

    successResponse(res, result);
  })
);

export default router;
