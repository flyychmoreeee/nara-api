import { Course, DayOfWeek, Prisma, Task } from '@prisma/client';
import { env } from '../config/env';
import { prisma } from '../lib/prisma';
import {
  formatIndo,
  getDayOfWeekEn,
  nowWib,
  parseDateOnly,
  toWib,
  translateDayToIndo,
} from '../lib/date';
import { getSalutation } from '../lib/serializers';
import { fonnteService } from './fonnte.service';
import { holidayService } from './holiday.service';

type TaskWithCourse = Task & { course: Course | null };

class ReminderService {
  /**
   * Send H-1 afternoon reminder (at 16:00 WIB) to course PICs for tomorrow's scheduled classes
   */
  public async sendDMinusOneReminders(
    dryRun = false,
    customDay?: string,
    ignoreHoliday = false
  ): Promise<Record<string, unknown>[]> {
    const tomorrow = nowWib().add(1, 'day');
    const targetDateStr = tomorrow.format('YYYY-MM-DD');
    const targetDateObj = parseDateOnly(targetDateStr);
    const targetDayName = (customDay ? customDay.toLowerCase() : getDayOfWeekEn(tomorrow)) as DayOfWeek;

    if (!ignoreHoliday && (await holidayService.isHoliday(targetDateStr))) {
      const holiday = await holidayService.getHoliday(targetDateStr);
      console.info(
        `[Reminder] D-1 skipped: Tomorrow (${targetDateStr}) is a holiday (${holiday?.name ?? 'Hari Libur'}).`
      );
      return [];
    }

    const activeSemester = await prisma.semester.findFirst({
      where: { is_active: true },
    });

    const schedules = await prisma.schedule.findMany({
      where: {
        is_active: true,
        day: targetDayName,
        ...(activeSemester ? { course: { semester_id: activeSemester.id } } : {}),
      },
      include: { course: true, lecturer: true, course_pic: true },
    });

    const results: Record<string, unknown>[] = [];
    const dayIndo = translateDayToIndo(targetDayName);

    for (const schedule of schedules) {
      const pic = schedule.course_pic;
      const lecturer = schedule.lecturer;
      const course = schedule.course;

      if (!pic || !pic.phone_number) {
        results.push({
          schedule_id: schedule.id,
          course: course?.name ?? '-',
          status: 'skipped',
          reason: 'No Course PIC or phone number assigned',
        });
        continue;
      }

      const alreadySent = await prisma.reminderLog.findFirst({
        where: {
          schedule_id: schedule.id,
          type: 'd_minus_1',
          reminder_date: targetDateObj,
          status: 'sent',
        },
      });

      if (alreadySent && !dryRun) {
        results.push({
          schedule_id: schedule.id,
          course: course.name,
          status: 'skipped',
          reason: 'Already sent for target date',
        });
        continue;
      }

      const lecturerSalutation = lecturer ? getSalutation(lecturer.gender) : 'Bapak/Ibu';
      const lecturerName = lecturer?.name ?? 'Dosen Pengampu';
      const lecturerPhone = lecturer?.phone_number ?? '-';
      const startTime = schedule.start_time.slice(0, 5);
      const endTime = schedule.end_time.slice(0, 5);

      const message =
        `Selamat sore ${pic.name},\n\n` +
        `Jangan lupa untuk menghubungi ${lecturerSalutation} ${lecturerName} bahwa besok (${dayIndo}) akan ada perkuliahan:\n\n` +
        `📚 ${course.name}\n` +
        `⏰ Pukul: ${startTime} - ${endTime} WIB\n` +
        `📞 Nomor Dosen: ${lecturerPhone}\n\n` +
        `Mohon konfirmasi kesediaan beliau ya!\n\n` +
        `— Pesan ini dikirim otomatis.`;

      if (dryRun) {
        results.push({
          schedule_id: schedule.id,
          pic: pic.name,
          target_phone: pic.phone_number,
          target_day: targetDayName,
          target_date: targetDateStr,
          status: 'dry_run',
          message,
        });
        continue;
      }

      const sendResult = await fonnteService.sendMessage(pic.phone_number, message);
      const status = sendResult.status === 'sent' ? 'sent' : 'failed';

      await prisma.reminderLog.create({
        data: {
          schedule_id: schedule.id,
          type: 'd_minus_1',
          reminder_date: targetDateObj,
          target_phone: pic.phone_number,
          status,
          message,
          response_payload: (sendResult.data ?? {
            error: sendResult.message,
          }) as Prisma.InputJsonValue,
          sent_at: status === 'sent' ? new Date() : null,
        },
      });

      results.push({
        schedule_id: schedule.id,
        pic: pic.name,
        target_phone: pic.phone_number,
        target_day: targetDayName,
        target_date: targetDateStr,
        status,
        response: sendResult,
      });
    }

    return results;
  }

  /**
   * Send morning reminder (05:00 WIB) to all course PICs whose courses are scheduled today
   */
  public async sendMorningReminders(
    dryRun = false,
    customDay?: string,
    ignoreHoliday = false
  ): Promise<Record<string, unknown>[]> {
    const today = nowWib();
    const todayDateStr = today.format('YYYY-MM-DD');
    const todayDateObj = parseDateOnly(todayDateStr);
    const todayName = (customDay ? customDay.toLowerCase() : getDayOfWeekEn(today)) as DayOfWeek;

    if (!ignoreHoliday && (await holidayService.isHoliday(todayDateStr))) {
      const holiday = await holidayService.getHoliday(todayDateStr);
      console.info(
        `[Reminder] Morning skipped: Today (${todayDateStr}) is a holiday (${holiday?.name ?? 'Hari Libur'}).`
      );
      return [];
    }

    const activeSemester = await prisma.semester.findFirst({
      where: { is_active: true },
    });

    const schedules = await prisma.schedule.findMany({
      where: {
        is_active: true,
        day: todayName,
        ...(activeSemester ? { course: { semester_id: activeSemester.id } } : {}),
      },
      include: { course: true, lecturer: true, course_pic: true },
    });

    const results: Record<string, unknown>[] = [];

    for (const schedule of schedules) {
      const pic = schedule.course_pic;
      const lecturer = schedule.lecturer;
      const course = schedule.course;

      if (!pic || !pic.phone_number) {
        results.push({
          schedule_id: schedule.id,
          course: course?.name ?? '-',
          status: 'skipped',
          reason: 'No Course PIC or phone number assigned',
        });
        continue;
      }

      const alreadySent = await prisma.reminderLog.findFirst({
        where: {
          schedule_id: schedule.id,
          type: 'morning',
          reminder_date: todayDateObj,
          status: 'sent',
        },
      });

      if (alreadySent && !dryRun) {
        results.push({
          schedule_id: schedule.id,
          course: course.name,
          status: 'skipped',
          reason: 'Already sent today',
        });
        continue;
      }

      const lecturerSalutation = lecturer ? getSalutation(lecturer.gender) : 'Bapak/Ibu';
      const lecturerName = lecturer?.name ?? 'Dosen Pengampu';
      const lecturerPhone = lecturer?.phone_number ?? '-';
      const startTime = schedule.start_time.slice(0, 5);
      const endTime = schedule.end_time.slice(0, 5);

      const message =
        `Selamat pagi ${pic.name},\n\n` +
        `Jangan lupa untuk menghubungi ${lecturerSalutation} ${lecturerName} bahwa hari ini akan ada mata kuliah:\n\n` +
        `📚 ${course.name}\n` +
        `⏰ Pukul: ${startTime} - ${endTime} WIB\n` +
        `📞 Nomor Dosen: ${lecturerPhone}\n\n` +
        `Jangan lupa ya!\n\n` +
        `— Pesan ini dikirim otomatis.`;

      if (dryRun) {
        results.push({
          schedule_id: schedule.id,
          pic: pic.name,
          target_phone: pic.phone_number,
          status: 'dry_run',
          message,
        });
        continue;
      }

      const sendResult = await fonnteService.sendMessage(pic.phone_number, message);
      const status = sendResult.status === 'sent' ? 'sent' : 'failed';

      await prisma.reminderLog.create({
        data: {
          schedule_id: schedule.id,
          type: 'morning',
          reminder_date: todayDateObj,
          target_phone: pic.phone_number,
          status,
          message,
          response_payload: (sendResult.data ?? {
            error: sendResult.message,
          }) as Prisma.InputJsonValue,
          sent_at: status === 'sent' ? new Date() : null,
        },
      });

      results.push({
        schedule_id: schedule.id,
        pic: pic.name,
        target_phone: pic.phone_number,
        status,
        response: sendResult,
      });
    }

    return results;
  }

  /**
   * Send pre-class reminder (approx 50–65 minutes before class starts)
   */
  public async sendPreclassReminders(
    dryRun = false,
    ignoreHoliday = false
  ): Promise<Record<string, unknown>[]> {
    const currentWib = nowWib();
    const todayDateStr = currentWib.format('YYYY-MM-DD');
    const todayDateObj = parseDateOnly(todayDateStr);
    const todayName = getDayOfWeekEn(currentWib);

    if (!ignoreHoliday && (await holidayService.isHoliday(todayDateStr))) {
      const holiday = await holidayService.getHoliday(todayDateStr);
      console.info(
        `[Reminder] Pre-class skipped: Today (${todayDateStr}) is a holiday (${holiday?.name ?? 'Hari Libur'}).`
      );
      return [];
    }

    const activeSemester = await prisma.semester.findFirst({
      where: { is_active: true },
    });

    const schedules = await prisma.schedule.findMany({
      where: {
        is_active: true,
        day: todayName,
        ...(activeSemester ? { course: { semester_id: activeSemester.id } } : {}),
      },
      include: { course: true, lecturer: true, course_pic: true },
    });

    const results: Record<string, unknown>[] = [];
    const currentMinutesOfDay = currentWib.hour() * 60 + currentWib.minute();

    for (const schedule of schedules) {
      const pic = schedule.course_pic;
      const lecturer = schedule.lecturer;
      const course = schedule.course;

      if (!pic || !pic.phone_number) continue;

      const [startH, startM] = schedule.start_time.split(':').map(Number);
      const classStartMinutes = startH * 60 + startM;
      const diffInMinutes = classStartMinutes - currentMinutesOfDay;

      if (!dryRun && (diffInMinutes < 50 || diffInMinutes > 65)) {
        continue;
      }

      const alreadySent = await prisma.reminderLog.findFirst({
        where: {
          schedule_id: schedule.id,
          type: 'pre_class',
          reminder_date: todayDateObj,
          status: 'sent',
        },
      });

      if (alreadySent && !dryRun) continue;

      const lecturerSalutation = lecturer ? getSalutation(lecturer.gender) : 'Bapak/Ibu';
      const lecturerName = lecturer?.name ?? 'Dosen Pengampu';
      const lecturerPhone = lecturer?.phone_number ?? '-';
      const startTime = schedule.start_time.slice(0, 5);

      const message =
        `Halo ${pic.name},\n\n` +
        `🔔 Pengingat: 1 jam lagi (pukul ${startTime} WIB) mata kuliah ${course.name} akan dimulai.\n` +
        `Pastikan sudah mengabari ${lecturerSalutation} ${lecturerName} (${lecturerPhone}) ya!\n\n` +
        `— Pesan ini dikirim otomatis.`;

      if (dryRun) {
        results.push({
          schedule_id: schedule.id,
          pic: pic.name,
          target_phone: pic.phone_number,
          status: 'dry_run',
          diff_minutes: diffInMinutes,
          message,
        });
        continue;
      }

      const sendResult = await fonnteService.sendMessage(pic.phone_number, message);
      const status = sendResult.status === 'sent' ? 'sent' : 'failed';

      await prisma.reminderLog.create({
        data: {
          schedule_id: schedule.id,
          type: 'pre_class',
          reminder_date: todayDateObj,
          target_phone: pic.phone_number,
          status,
          message,
          response_payload: (sendResult.data ?? {
            error: sendResult.message,
          }) as Prisma.InputJsonValue,
          sent_at: status === 'sent' ? new Date() : null,
        },
      });

      results.push({
        schedule_id: schedule.id,
        pic: pic.name,
        target_phone: pic.phone_number,
        status,
        response: sendResult,
      });
    }

    return results;
  }

  /**
   * Format list of tasks into neat WhatsApp markdown message
   */
  public formatTasksListMessage(tasks: TaskWithCourse[], isReminder = false): string {
    if (tasks.length === 0) {
      return (
        `🎉 *TIDAK ADA TUGAS*\n\n` +
        `Yeay!, saat ini belum ada tugas/PR yang tercatat aktif! Tetap semangat ya!`
      );
    }

    const now = nowWib();
    const todayDateStr = formatIndo(now, 'dddd, DD MMMM YYYY');
    const headerTitle = isReminder ? 'REMINDER TUGAS KELAS 1E-SIB' : 'Daftar tugas kelas 1E-SIB';
    const subHeader = isReminder ? '⏰ _Pengingat Otomatis Harian (Pukul 18:00 WIB)_\n' : '';

    let message =
      `📋 *${headerTitle}*\n` +
      subHeader +
      `📅 _${todayDateStr}_\n` +
      `━━━━━━━━━━━━━━━━━━━━\n`;

    const grouped = new Map<string, TaskWithCourse[]>();
    for (const task of tasks) {
      const courseName = task.course?.name ?? 'Lainnya';
      const list = grouped.get(courseName) ?? [];
      list.push(task);
      grouped.set(courseName, list);
    }

    let courseIndex = 0;
    for (const [courseName, courseTasks] of grouped.entries()) {
      if (courseIndex > 0) {
        message += '\n────────────────────\n';
      }

      message += `\n📚 *${courseName}*\n`;

      let taskIndex = 1;
      for (const task of courseTasks) {
        const description = (task.description ?? '').trim();
        let deadlineStr = '-';
        let statusBadge = '';

        if (task.due_date) {
          const due = toWib(task.due_date);
          deadlineStr = `${formatIndo(due, 'DD MMM YYYY, HH:mm')} WIB`;

          if (due.isBefore(now)) {
            statusBadge = ' ⚠️ _(Lewat)_';
          } else if (due.format('YYYY-MM-DD') === now.format('YYYY-MM-DD')) {
            statusBadge = ' 🔥 _(Hari Ini!)_';
          } else if (due.format('YYYY-MM-DD') === now.add(1, 'day').format('YYYY-MM-DD')) {
            statusBadge = ' ⏳ _(Besok)_';
          } else {
            const diffInDays = Math.ceil(due.diff(now, 'day', true));
            if (diffInDays > 0 && diffInDays <= 7) {
              statusBadge = ` 🗓️ _(${diffInDays} hari lagi)_`;
            }
          }
        }

        message += `\n${taskIndex}. *${task.title}*\n   • *Deadline:* ${deadlineStr}${statusBadge}\n`;

        if (description && description !== '-') {
          message += `   • *Deskripsi:* ${description}\n`;
        }

        taskIndex++;
      }

      courseIndex++;
    }

    message +=
      `\n━━━━━━━━━━━━━━━━━━━━\n` +
      `💡 _Yuk cicil tugasnya dari sekarang biar tidak menumpuk!_`;

    return message.trim();
  }

  /**
   * Send daily task reminder (at 18:00 WIB) to the class WhatsApp group
   */
  public async sendDailyTaskReminder(
    dryRun = false,
    targetGroup?: string,
    force = false,
    skipIfEmpty = false
  ): Promise<Record<string, unknown>> {
    const group = targetGroup || env.fonnte.allowedGroupId;

    if (!group) {
      console.warn('[Reminder] Daily task skipped: FONNTE_ALLOWED_GROUP_ID is not configured');
      return {
        status: 'skipped',
        reason: 'No WhatsApp group ID configured',
      };
    }

    const todayDateStr = nowWib().format('YYYY-MM-DD');
    const todayDateObj = parseDateOnly(todayDateStr);

    if (!force && !dryRun) {
      const alreadySent = await prisma.reminderLog.findFirst({
        where: {
          type: 'daily_task',
          reminder_date: todayDateObj,
          status: 'sent',
        },
      });

      if (alreadySent) {
        return {
          status: 'skipped',
          group,
          reason: 'Already sent today',
        };
      }
    }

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

    if (tasks.length === 0 && skipIfEmpty) {
      return {
        status: 'skipped',
        group,
        reason: 'No pending tasks to remind',
      };
    }

    const message = this.formatTasksListMessage(tasks, true);

    if (dryRun) {
      return {
        status: 'dry_run',
        group,
        target_date: todayDateStr,
        task_count: tasks.length,
        message,
      };
    }

    const sendResult = await fonnteService.sendMessage(group, message);
    const status = sendResult.status === 'sent' ? 'sent' : 'failed';

    await prisma.reminderLog.create({
      data: {
        schedule_id: null,
        type: 'daily_task',
        reminder_date: todayDateObj,
        target_phone: group,
        status,
        message,
        response_payload: (sendResult.data ?? {
          error: sendResult.message ?? 'Unknown error',
        }) as Prisma.InputJsonValue,
        sent_at: status === 'sent' ? new Date() : null,
      },
    });

    return {
      status,
      group,
      target_date: todayDateStr,
      task_count: tasks.length,
      message,
      response: sendResult,
    };
  }
}

export const reminderService = new ReminderService();
