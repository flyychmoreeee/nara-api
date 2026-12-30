import { Router } from 'express';
import { asyncHandler } from '../middlewares/asyncHandler';
import { FonnteWebhookPayload, whatsAppCommandHandler } from '../services/whatsappCommand.service';

const router = Router();

router.get('/fonnte', (_req, res) => {
  res.json({
    status: true,
    message: 'NARA Fonnte webhook endpoint is active and ready.',
  });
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

    const responsePayload: Record<string, unknown> = {
      success: true,
      data: result,
    };

    if (typeof result.reply_message === 'string' && result.reply_message.length > 0) {
      responsePayload.reply = result.reply_message;
    }

    res.json(responsePayload);
  })
);

export default router;
