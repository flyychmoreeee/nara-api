import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import { cacheGet, cacheSet } from '../lib/cache';
import { formatIndo, formatRupiah, getDayOfWeekEn, nowWib } from '../lib/date';
import { getSalutation } from '../lib/serializers';
import { fonnteService } from './fonnte.service';
import { holidayService } from './holiday.service';
import { kasSpreadsheetService } from './kasSpreadsheet.service';
import { reminderService } from './reminder.service';

export interface FonnteWebhookPayload {
  message?: string;
  sender?: string;
  from?: string;
  name?: string;
  member?: string;
  device?: string;
  [key: string]: unknown;
}

class WhatsAppCommandHandler {
  public async handle(payload: FonnteWebhookPayload): Promise<Record<string, unknown>> {
    const messageText = String(payload.message ?? '').trim();
    const sender = String(payload.sender ?? payload.from ?? '').trim();
    const senderName = String(payload.name ?? 'Teman').trim();

    if (!messageText || !sender) {
      return { handled: false, reason: 'Empty message or sender' };
    }

    if (!messageText.startsWith('!') && !messageText.startsWith('/')) {
      return { handled: false, reason: 'Not a command trigger' };
    }

    // Validate allowed WhatsApp Group
    const allowedGroup = env.fonnte.allowedGroupId;
    if (allowedGroup) {
      const cleanAllowed = allowedGroup.trim().replace('@g.us', '');
      const cleanSender = sender.replace('@g.us', '');
      const cleanFrom = String(payload.from ?? '').trim().replace('@g.us', '');

      const isMatch =
        cleanSender === cleanAllowed ||
        cleanFrom === cleanAllowed ||
        sender.includes(cleanAllowed);

      if (!isMatch) {
        return {
          handled: false,
          reason: `Sender ${sender} is not the authorized group`,
        };
      }
    }

    // Daily rate limiting stored in PostgreSQL kv_cache
    const todayWib = nowWib();
    const todayStr = todayWib.format('YYYY-MM-DD');
    const cacheKey = `whatsapp_cmd_limit:${sender}:${todayStr}`;
    const dailyLimit = env.fonnte.dailyCommandLimit;
    const currentCount = (await cacheGet<number>(cacheKey)) ?? 0;

    if (currentCount >= dailyLimit) {
      const quotaMessage =
        `⚠️ *Kuota Command Harian Habis*\n\n` +
        `Maaf ${senderName}, kuota penggunaan command bot untuk grup ini sudah mencapai batas harian (${dailyLimit}/${dailyLimit}).\n\n` +
        `Command akan dapat digunakan kembali besok! 🙏`;

      await fonnteService.sendMessage(sender, quotaMessage);

      return {
        handled: true,
        status: 'rate_limited',
        message: 'Daily limit exceeded',
      };
    }

    const normalizedCommand = messageText.replace(/\s+/g, ' ').trim().toLowerCase();
    let responseMessage: string | null = null;

    if (normalizedCommand === '!tugas' || normalizedCommand === '/tugas') {
      responseMessage = await this.handleTasksCommand();
    } else if (
      normalizedCommand === '!jadwal' ||
      normalizedCommand === '/jadwal' ||
      normalizedCommand === '!jadwal hari ini' ||
      normalizedCommand === '/jadwal hari ini'
    ) {
      responseMessage = await this.handleScheduleCommand('today');
    } else if (
      normalizedCommand === '!jadwal besok' ||
      normalizedCommand === '/jadwal besok'
    ) {
      responseMessage = await this.handleScheduleCommand('tomorrow');
    } else if (
      normalizedCommand === '!dosen' ||
      normalizedCommand === '/dosen' ||
      normalizedCommand === '!pic' ||
      normalizedCommand === '/pic'
    ) {
      responseMessage = await this.handleLecturersCommand();
    } else if (normalizedCommand === '!kas' || normalizedCommand === '/kas') {
      responseMessage = await this.handleKasCommand();
    } else if (
      normalizedCommand === '!info' ||
      normalizedCommand === '/info' ||
      normalizedCommand === '!pengumuman' ||
      normalizedCommand === '/pengumuman'
    ) {
      responseMessage = await this.handleAnnouncementsCommand();
    } else if (
      normalizedCommand === '!help' ||
      normalizedCommand === '/help' ||
      normalizedCommand === '!menu' ||
      normalizedCommand === '/menu'
    ) {
      responseMessage = this.handleHelpCommand(currentCount + 1, dailyLimit);
    }

    if (responseMessage === null) {
      return { handled: false, reason: 'Unknown command' };
    }

    const endOfDay = todayWib.endOf('day').toDate();
    await cacheSet(cacheKey, currentCount + 1, endOfDay);

    const sendResult = await fonnteService.sendMessage(sender, responseMessage);

    return {
      handled: true,
      status: sendResult.status,
      command: normalizedCommand,
      reply_message: responseMessage,
      response: sendResult,
    };
  }

  public async handleTasksCommand(): Promise<string> {
    const activeSemester = await prisma.semester.findFirst({
      where: { is_active: true },
    });

    const tasks = await prisma.task.findMany({
      where: {
        is_completed: false,
        ...(activeSemester ? { course: { semester_id: activeSemester.id } } : {}),
      },
      include: { course: true },
      orderBy: [{ due_date: 'asc' }],
    });

    return reminderService.formatTasksListMessage(tasks, false);
  }

  public async handleScheduleCommand(dayTarget: 'today' | 'tomorrow' = 'today'): Promise<string> {
    const date = dayTarget === 'tomorrow' ? nowWib().add(1, 'day') : nowWib();
    const dayNameEn = getDayOfWeekEn(date);
    const formattedDate = formatIndo(date, 'dddd, DD MMMM YYYY');
    const targetLabel = dayTarget === 'tomorrow' ? 'BESOK' : 'HARI INI';

    const dateStr = date.format('YYYY-MM-DD');
    if (await holidayService.isHoliday(dateStr)) {
      const holiday = await holidayService.getHoliday(dateStr);
      const holidayName = holiday?.name ?? 'Hari Libur Nasional';
      return (
        `🏖️ *JADWAL KULIAH ${targetLabel}*\n` +
        `📅 ${formattedDate}\n\n` +
        `Hari ini libur: *${holidayName}*.\nTidak ada perkuliahan, selamat beristirahat! 🌴`
      );
    }

    const activeSemester = await prisma.semester.findFirst({
      where: { is_active: true },
    });

    const schedules = await prisma.schedule.findMany({
      where: {
        is_active: true,
        day: dayNameEn,
        ...(activeSemester ? { course: { semester_id: activeSemester.id } } : {}),
      },
      include: { course: true, lecturer: true, course_pic: true },
      orderBy: { start_time: 'asc' },
    });

    if (schedules.length === 0) {
      return (
        `🗓️ *JADWAL KULIAH ${targetLabel}*\n` +
        `📅 ${formattedDate}\n\n` +
        `Tidak ada jadwal perkuliahan untuk hari ini. Enjoy your day!`
      );
    }

    const targetTitle = dayTarget === 'tomorrow' ? 'Besok' : 'Hari Ini';
    let message = `🗓️ *Jadwal kuliah ${targetTitle}*\n📅 ${formattedDate}\n\n`;

    schedules.forEach((schedule, idx) => {
      const startTime = schedule.start_time.slice(0, 5);
      const endTime = schedule.end_time.slice(0, 5);
      const lecturerName = schedule.lecturer
        ? `${getSalutation(schedule.lecturer.gender)} ${schedule.lecturer.name}`
        : '-';
      const picName = schedule.course_pic?.name ?? '-';

      message +=
        `${idx + 1}. *${schedule.course.name}*\n` +
        `   • *Pukul:* ${startTime} - ${endTime} WIB\n` +
        `   • *Dosen:* ${lecturerName}\n` +
        `   • *PJ:* ${picName}\n\n`;
    });

    return message.trim();
  }

  public async handleLecturersCommand(): Promise<string> {
    const activeSemester = await prisma.semester.findFirst({
      where: { is_active: true },
    });

    const courses = await prisma.course.findMany({
      where: activeSemester ? { semester_id: activeSemester.id } : undefined,
      include: {
        schedules: {
          include: { lecturer: true, course_pic: true },
        },
      },
      orderBy: { name: 'asc' },
    });

    if (courses.length === 0) {
      return 'Belum ada data mata kuliah dan dosen yang terdaftar.';
    }

    let message = '👨‍🏫 *Daftar Dosen & PJ Mata Kuliah*\n\n';

    courses.forEach((course, idx) => {
      const lecturerMap = new Map<number, string>();
      const picMap = new Map<number, string>();

      for (const s of course.schedules) {
        if (s.lecturer) {
          lecturerMap.set(
            s.lecturer.id,
            `${getSalutation(s.lecturer.gender)} ${s.lecturer.name} (${s.lecturer.phone_number || '-'})`
          );
        }
        if (s.course_pic) {
          picMap.set(s.course_pic.id, s.course_pic.name);
        }
      }

      const lecturerInfo =
        lecturerMap.size > 0 ? Array.from(lecturerMap.values()).join(', ') : '-';
      const picInfo = picMap.size > 0 ? Array.from(picMap.values()).join(', ') : '-';

      message +=
        `${idx + 1}. *${course.name}*\n` +
        `   • *Dosen:* ${lecturerInfo}\n` +
        `   • *PJ:* ${picInfo}\n\n`;
    });

    return message.trim();
  }

  public async handleKasCommand(): Promise<string> {
    const payload = await kasSpreadsheetService.buildPayload();
    const summary = payload.summary;

    const balance = formatRupiah(summary.balance);
    const income = formatRupiah(summary.total_income);
    const expense = formatRupiah(summary.total_expense);
    const publicUrl = env.kasSpreadsheet.publicUrl;

    let message =
      `💰 *LAPORAN KEUANGAN KAS KELAS*\n` +
      `📅 Per ${payload.generated_at}\n\n` +
      `• *Saldo Kas Saat Ini:* ${balance}\n` +
      `• *Total Pemasukan:* ${income}\n` +
      `• *Total Pengeluaran:* ${expense}\n\n` +
      `👥 *Status Pembayaran Siswa:*\n` +
      `• Lunas: ${summary.all_paid_students_count} Siswa\n` +
      `• Belum Lunas: ${summary.arrears_students_count} Siswa`;

    if (summary.double_arrears_count > 0) {
      message += ` (Double/Nunggak > 1: ${summary.double_arrears_count} Siswa)`;
    }

    if (publicUrl) {
      message += `\n\n🔗 *Cek Rekap & Status Kamu di Google Spreadsheet:*\n${publicUrl}`;
    }

    message += `\n\n_Catatan: Silakan cek spreadsheet untuk rincian nota pengeluaran dan status iuran masing-masing siswa!_`;

    return message.trim();
  }

  public async handleAnnouncementsCommand(): Promise<string> {
    const announcements = await reminderService.getActiveAnnouncements();
    return reminderService.formatAnnouncementsMessage(announcements, false);
  }

  public handleHelpCommand(currentUsage: number, dailyLimit: number): string {
    const remaining = Math.max(0, dailyLimit - currentUsage);

    return (
      `*1E-SIB ACADEMIC ASSISTANT*\n\n` +
      `Halo! Berikut daftar perintah yang bisa kamu gunakan:\n\n` +
      `• *!tugas* : Cek daftar tugas aktif per mata kuliah\n` +
      `• *!info* : Cek pengumuman & info penting kelas beserta lampirannya\n` +
      `• *!jadwal* : Cek jadwal perkuliahan hari ini\n` +
      `• *!jadwal besok* : Cek jadwal perkuliahan esok hari\n` +
      `• *!dosen* : Cek daftar kontak dosen & PJ mata kuliah\n` +
      `• *!kas* : Cek laporan kas kelas & link spreadsheet\n` +
      `• *!help* : Menampilkan panduan bot ini\n\n` +
      `*Status Kuota Grup Hari Ini:*\n` +
      `Penggunaan: ${currentUsage}/${dailyLimit} kali (Sisa: ${remaining}x)\n\n` +
      `—\n_1E-SIB Academic Assistant siap membantu perkuliahan kelasmu!_`
    );
  }
}

export const whatsAppCommandHandler = new WhatsAppCommandHandler();
