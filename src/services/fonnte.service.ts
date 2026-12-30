import { env } from '../config/env';

export interface FonnteSendResult {
  success: boolean;
  status: 'sent' | 'failed';
  message: string;
  data: Record<string, unknown> | null;
}

class FonnteService {
  /**
   * Format phone number to standard international format (e.g. 081234 -> 6281234)
   */
  public formatPhoneNumber(phone: string): string {
    const trimmed = phone.trim();
    if (trimmed.includes('@g.us')) {
      return trimmed;
    }

    let cleaned = trimmed.replace(/[^0-9]/g, '');
    if (cleaned.startsWith('08')) {
      cleaned = '628' + cleaned.slice(2);
    } else if (cleaned.startsWith('8')) {
      cleaned = '628' + cleaned.slice(1);
    }

    return cleaned;
  }

  /**
   * Send WhatsApp message via Fonnte API
   */
  public async sendMessage(target: string, message: string): Promise<FonnteSendResult> {
    if (!env.fonnte.token) {
      console.warn('[Fonnte] FONNTE_TOKEN is not configured in .env');
      return {
        success: false,
        status: 'failed',
        message: 'Fonnte token is not configured in .env',
        data: null,
      };
    }

    const formattedTarget = this.formatPhoneNumber(target);

    try {
      const formBody = new URLSearchParams({
        target: formattedTarget,
        message,
        countryCode: '62',
      });

      const response = await fetch(env.fonnte.url, {
        method: 'POST',
        headers: {
          Authorization: env.fonnte.token,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: formBody.toString(),
      });

      const result = (await response.json().catch(() => null)) as Record<string, unknown> | null;

      if (response.ok && result && result.status === true) {
        return {
          success: true,
          status: 'sent',
          message: 'Message sent successfully',
          data: result,
        };
      }

      const reason =
        (typeof result?.reason === 'string' && result.reason) ||
        (typeof result?.message === 'string' && result.message) ||
        'Failed to send message via Fonnte';

      return {
        success: false,
        status: 'failed',
        message: reason,
        data: result,
      };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : String(err);
      console.error('[Fonnte] Send message error:', errorMsg, { target: formattedTarget });
      return {
        success: false,
        status: 'failed',
        message: errorMsg,
        data: null,
      };
    }
  }
}

export const fonnteService = new FonnteService();
