import { Prisma } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { cacheGet, cacheSet } from '../lib/cache';
import { formatIndo, nowWib, toDateOnlyString } from '../lib/date';

const CACHE_LAST_SYNCED = 'kas_spreadsheet_last_synced_at';
const CACHE_LAST_STATUS = 'kas_spreadsheet_last_status';

export interface SpreadsheetSyncResult {
  success: boolean;
  message: string;
  synced_at?: string;
  status_code?: number;
  data?: unknown;
  error_detail?: unknown;
}

class KasSpreadsheetService {
  /**
   * Build structured payload representing complete class treasury state
   */
  public async buildPayload() {
    // 1. Overall financial stats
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

    // Active week
    const activeWeek =
      (await prisma.kasWeek.findFirst({
        where: { type: 'routine', is_active: true },
      })) ??
      (await prisma.kasWeek.findFirst({
        where: { type: 'routine' },
        orderBy: [{ year: 'desc' }, { month: 'desc' }, { week: 'desc' }],
      }));

    const activeWeekData = activeWeek
      ? {
          id: activeWeek.id,
          title: activeWeek.title,
          amount: activeWeek.amount,
        }
      : null;

    // 2. Fetch all expenses
    const rawExpenses = await prisma.kasExpense.findMany({
      orderBy: [{ expense_date: 'desc' }, { id: 'desc' }],
    });

    const expenses = rawExpenses.map((item, index) => {
      const rawDate = toDateOnlyString(item.expense_date);
      const formattedDate = formatIndo(rawDate, 'DD/MM/YYYY');

      return {
        no: index + 1,
        id: item.id,
        date: rawDate,
        formatted_date: formattedDate,
        title: item.title,
        amount: item.amount,
        notes: item.notes || '-',
        receipt_url: item.receipt_image || null,
      };
    });

    // 3. Fetch all weeks in chronological order
    const rawWeeks = await prisma.kasWeek.findMany();
    const weeks = rawWeeks.sort((a, b) => {
      return (
        (a.year ?? 0) - (b.year ?? 0) ||
        (a.month ?? 0) - (b.month ?? 0) ||
        (a.week ?? 0) - (b.week ?? 0) ||
        a.id - b.id
      );
    });

    const weekIds = weeks.map((w) => w.id);

    // 4. Fetch all active students
    const students = await prisma.student.findMany({
      where: { is_active: true },
      orderBy: { attendance_number: 'asc' },
    });

    // 5. Fetch all paid payments for these weeks
    const payments =
      weekIds.length > 0
        ? await prisma.kasPayment.findMany({
            where: {
              kas_week_id: { in: weekIds },
              status: 'paid',
            },
          })
        : [];

    const paymentMap = new Map<
      string,
      { is_paid: true; payment_method: string; amount_paid: number; paid_at: string | null }
    >();

    for (const p of payments) {
      paymentMap.set(`${p.student_id}:${p.kas_week_id}`, {
        is_paid: true,
        payment_method: p.payment_method || 'cash',
        amount_paid: p.amount_paid,
        paid_at: p.paid_at ? p.paid_at.toISOString() : null,
      });
    }

    // 6. Build matrix
    let allPaidCount = 0;
    let arrearsStudentsCount = 0;
    let doubleArrearsCount = 0;
    let totalArrearsAllStudents = 0;

    const studentMatrix = students.map((student) => {
      const weekStatuses: Record<
        number,
        { week_id: number; is_paid: boolean; label: string; method: string | null }
      > = {};
      const unpaidWeekTitles: string[] = [];
      let unpaidCount = 0;
      let totalArrears = 0;

      for (const w of weeks) {
        const paymentInfo = paymentMap.get(`${student.id}:${w.id}`);
        const isPaid = Boolean(paymentInfo);

        weekStatuses[w.id] = {
          week_id: w.id,
          is_paid: isPaid,
          label: isPaid ? 'LUNAS' : 'BELUM',
          method: isPaid ? (paymentInfo?.payment_method ?? 'cash') : null,
        };

        if (!isPaid) {
          unpaidCount++;
          totalArrears += w.amount;
          unpaidWeekTitles.push(w.title);
        }
      }

      let statusLabel: string;
      if (unpaidCount === 0) {
        statusLabel = 'LUNAS ✅';
        allPaidCount++;
      } else if (unpaidCount === 1) {
        statusLabel = 'BELUM BAYAR (1x)';
        arrearsStudentsCount++;
      } else if (unpaidCount === 2) {
        statusLabel = 'DOUBLE (2x) ⚠️';
        arrearsStudentsCount++;
        doubleArrearsCount++;
      } else {
        statusLabel = `NUNGGAK (${unpaidCount}x) 🚨`;
        arrearsStudentsCount++;
        doubleArrearsCount++;
      }

      totalArrearsAllStudents += totalArrears;

      return {
        id: student.id,
        attendance_number: student.attendance_number,
        name: student.name,
        nickname: student.nickname || student.name,
        weeks: weekStatuses,
        unpaid_count: unpaidCount,
        total_arrears: totalArrears,
        status_label: statusLabel,
        unpaid_weeks_text: unpaidWeekTitles.length > 0 ? unpaidWeekTitles.join(', ') : '-',
      };
    });

    // 7. Format weeks metadata
    const weeksFormatted = weeks.map((w) => ({
      id: w.id,
      title: w.title,
      type: w.type,
      amount: w.amount,
      week: w.week,
      month: w.month,
      year: w.year,
    }));

    return {
      secret: env.kasSpreadsheet.secret,
      generated_at: `${formatIndo(nowWib(), 'DD MMMM YYYY, HH:mm')} WIB`,
      summary: {
        balance,
        total_income: totalIncome,
        total_cash_income: totalCashIncome,
        total_qris_income: totalQrisIncome,
        total_expense: totalExpense,
        total_students: students.length,
        all_paid_students_count: allPaidCount,
        arrears_students_count: arrearsStudentsCount,
        double_arrears_count: doubleArrearsCount,
        total_arrears_amount: totalArrearsAllStudents,
        active_week: activeWeekData,
      },
      expenses,
      weeks: weeksFormatted,
      students: studentMatrix,
    };
  }

  /**
   * Send current kas data to Google Apps Script Webhook
   */
  public async sync(webhookUrl?: string): Promise<SpreadsheetSyncResult> {
    const url = webhookUrl || env.kasSpreadsheet.webhookUrl;
    const sevenDaysLater = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    const thirtyDaysLater = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    if (!url) {
      const msg =
        'Google Spreadsheet Webhook URL belum dikonfigurasi di .env (KAS_SPREADSHEET_WEBHOOK_URL)';
      console.warn(`[KasSpreadsheet] ${msg}`);
      await cacheSet(
        CACHE_LAST_STATUS,
        {
          success: false,
          message: msg,
          time: new Date().toISOString(),
        },
        sevenDaysLater
      );
      return { success: false, message: msg };
    }

    const payload = await this.buildPayload();

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 35000);

      const response = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
        redirect: 'follow',
        signal: controller.signal,
      });
      clearTimeout(timeout);

      const rawText = await response.text();
      let responseData: unknown;
      try {
        responseData = JSON.parse(rawText);
      } catch {
        responseData = { raw: rawText };
      }

      if (response.ok) {
        const nowIso = new Date().toISOString();
        await Promise.all([
          cacheSet(CACHE_LAST_SYNCED, nowIso, thirtyDaysLater),
          cacheSet(
            CACHE_LAST_STATUS,
            {
              success: true,
              message: 'Spreadsheet berhasil disinkronkan',
              time: nowIso,
              response: responseData as Prisma.InputJsonValue,
            },
            sevenDaysLater
          ),
        ]);

        return {
          success: true,
          message: 'Spreadsheet berhasil disinkronkan',
          synced_at: `${formatIndo(nowWib(), 'DD MMMM YYYY, HH:mm:ss')} WIB`,
          data: responseData,
        };
      }

      const errorMsg = `Gagal sinkronisasi ke Spreadsheet (HTTP ${response.status})`;
      await cacheSet(
        CACHE_LAST_STATUS,
        {
          success: false,
          message: errorMsg,
          status_code: response.status,
          time: new Date().toISOString(),
        },
        sevenDaysLater
      );

      return {
        success: false,
        message: errorMsg,
        status_code: response.status,
        error_detail: responseData,
      };
    } catch (err) {
      const errorMsg = `Koneksi ke Google Spreadsheet gagal: ${err instanceof Error ? err.message : String(err)}`;
      console.error(`[KasSpreadsheet] ${errorMsg}`);
      await cacheSet(
        CACHE_LAST_STATUS,
        {
          success: false,
          message: errorMsg,
          time: new Date().toISOString(),
        },
        sevenDaysLater
      );
      return { success: false, message: errorMsg };
    }
  }

  /**
   * Run auto-sync safely on Vercel Serverless (awaits without throwing so serverless doesn't kill it mid-flight)
   */
  public async syncQuietly(): Promise<void> {
    if (!env.kasSpreadsheet.autoSync || !env.kasSpreadsheet.webhookUrl) {
      return;
    }

    try {
      await this.sync();
    } catch (err) {
      console.warn('[KasSpreadsheet] Quiet sync failed:', err);
    }
  }

  /**
   * Get current spreadsheet integration status
   */
  public async getStatus() {
    const [lastSynced, lastStatus] = await Promise.all([
      cacheGet<string>(CACHE_LAST_SYNCED),
      cacheGet<Record<string, unknown>>(CACHE_LAST_STATUS),
    ]);

    return {
      is_configured: Boolean(env.kasSpreadsheet.webhookUrl),
      webhook_url_preview: env.kasSpreadsheet.webhookUrl
        ? `${env.kasSpreadsheet.webhookUrl.slice(0, 40)}...`
        : null,
      public_url: env.kasSpreadsheet.publicUrl || null,
      auto_sync: env.kasSpreadsheet.autoSync,
      last_synced_at: lastSynced
        ? `${formatIndo(lastSynced, 'DD MMMM YYYY, HH:mm:ss')} WIB`
        : null,
      last_status: lastStatus,
    };
  }
}

export const kasSpreadsheetService = new KasSpreadsheetService();
