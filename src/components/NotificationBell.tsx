import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, Bell, CheckCircle2, Info, X } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { AppNotification, buildTraineeNotifications, NotificationTone } from '../utils/notifications';
import { formatIndonesianDate, getCurrentTimeWIB, getTodayDateString } from '../utils/dateUtils';

const jakartaDateOf = (timestamp: number): string => {
  if (!timestamp) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Jakarta',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(timestamp));
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
};

const toneClasses: Record<NotificationTone, string> = {
  danger: 'bg-[#FCF3F6] text-[#B84469]',
  warning: 'bg-amber-50 text-amber-600',
  info: 'bg-[#EEF5FA] text-[#4C83B5]',
};

const NotificationIcon: React.FC<{ tone: NotificationTone }> = ({ tone }) => {
  if (tone === 'info') return <Info className="h-3.5 w-3.5" />;
  return <AlertTriangle className="h-3.5 w-3.5" />;
};

export const NotificationBell: React.FC = () => {
  const {
    currentUser,
    leaveRequests,
    dailyReports,
    missionSubmissions,
    attendanceRecords,
    schedules,
    settings,
    setActiveTab,
  } = useApp();

  const [open, setOpen] = useState(false);
  const [nowTime, setNowTime] = useState(getCurrentTimeWIB());
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNowTime(getCurrentTimeWIB()), 60_000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!open) return;
    const handlePointerDown = (event: MouseEvent) => {
      if (!wrapperRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const today = getTodayDateString();

  const notifications = useMemo<AppNotification[]>(() => {
    if (currentUser.role === 'trainee') {
      const traineeSchedules = schedules.filter(schedule => (schedule.audience || 'peserta') !== 'mentor');
      const all = buildTraineeNotifications({
        userId: currentUser.id,
        leaveRequests,
        dailyReports,
        missionSubmissions,
        attendanceRecords,
        schedules: traineeSchedules,
        settings,
        today,
        nowTime,
      });
      // Hanya notifikasi yang relevan hari ini: agenda/check-out hari ini
      // atau item yang baru diperbarui hari ini. Pengingat "Besok" tidak
      // dihitung meski timestamp-nya dibuat saat ini.
      return all.filter(notification =>
        notification.dateLabel === 'Hari ini' ||
        (notification.dateLabel !== 'Besok' && jakartaDateOf(notification.timestamp) === today)
      );
    }

    const items: AppNotification[] = [];
    const push = (
      id: string,
      title: string,
      message: string,
      tone: NotificationTone,
      tab: string
    ) => {
      items.push({
        id,
        title,
        message,
        tone,
        tab,
        dateLabel: 'Hari ini',
        timestamp: Date.now() - items.length,
      });
    };

    if (currentUser.role === 'admin') {
      const pendingMentorAttendance = attendanceRecords.filter(record =>
        String(record.date).slice(0, 10) === today &&
        record.userRole === 'mentor' &&
        record.verificationStatus === 'pending'
      );
      if (pendingMentorAttendance.length) {
        push(
          'pending-mentor-attendance',
          `${pendingMentorAttendance.length} presensi mentor menunggu verifikasi`,
          'Buka menu Verifikasi Mentor untuk memeriksa presensi instruktur hari ini.',
          'warning',
          'verifikasi-mentor'
        );
      }
    }

    const pendingLeaves = leaveRequests.filter(request => request.status === 'pending');
    if (pendingLeaves.length) {
      push(
        'pending-leaves',
        `${pendingLeaves.length} permohonan izin menunggu verifikasi`,
        currentUser.role === 'mentor'
          ? 'Tinjau pengajuan izin peserta binaan Anda.'
          : 'Tinjau pengajuan izin yang masuk.',
        'warning',
        'izin'
      );
    }

    const pendingReports = dailyReports.filter(report => report.status === 'pending');
    if (pendingReports.length) {
      push(
        'pending-reports',
        `${pendingReports.length} laporan harian menunggu review`,
        'Periksa laporan harian peserta dan berikan catatan bila perlu.',
        'info',
        'laporan-harian'
      );
    }

    if (currentUser.role === 'mentor') {
      const pendingSubmissions = missionSubmissions.filter(submission => submission.status === 'pending');
      if (pendingSubmissions.length) {
        push(
          'pending-submissions',
          `${pendingSubmissions.length} tugas misi menunggu validasi`,
          'Validasi tugas yang dikumpulkan peserta agar poin dapat diberikan.',
          'info',
          'misi'
        );
      }
    }

    const todayAgenda = schedules
      .filter(schedule => schedule.date === today)
      .filter(schedule => {
        const audience = schedule.audience || 'semua';
        return currentUser.role === 'mentor'
          ? audience === 'mentor' || audience === 'semua'
          : true;
      })
      .filter(schedule => (schedule.endTime || schedule.startTime || '23:59') >= nowTime)
      .sort((a, b) => a.startTime.localeCompare(b.startTime))
      .slice(0, 2);

    todayAgenda.forEach(schedule => {
      push(
        `agenda-${schedule.id}`,
        `Agenda hari ini: ${schedule.title}`,
        `Pukul ${schedule.startTime} WIB${schedule.location ? ` di ${schedule.location}` : ''}.`,
        'info',
        'jadwal'
      );
    });

    return items.sort((a, b) => b.timestamp - a.timestamp);
  }, [
    attendanceRecords,
    currentUser.id,
    currentUser.role,
    dailyReports,
    leaveRequests,
    missionSubmissions,
    nowTime,
    schedules,
    settings,
    today,
  ]);

  const count = notifications.length;

  const handleOpenNotification = (notification: AppNotification) => {
    setOpen(false);
    setActiveTab(notification.tab);
  };

  return (
    <div ref={wrapperRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen(previous => !previous)}
        aria-label="Notifikasi hari ini"
        aria-expanded={open}
        title="Notifikasi hari ini"
        className={`relative flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border bg-white shadow-xs transition hover:bg-[#EAF2F8] ${
          open ? 'border-[#4C83B5] text-[#28618F]' : 'border-[#E4EAF0] text-[#123B59]'
        }`}
      >
        <Bell className="h-[18px] w-[18px]" />
        {count > 0 && (
          <span className="absolute -right-1.5 -top-1.5 flex min-w-[18px] items-center justify-center rounded-full bg-rose-500 px-1 py-0.5 text-[10px] font-bold leading-none text-white shadow-sm">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute left-0 z-[60] mt-2 w-[min(340px,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-[#E4EAF0] bg-white shadow-2xl sm:left-auto sm:right-0">
          <div className="flex items-start justify-between gap-3 border-b border-[#E4EAF0] bg-[#F8FAFB] px-4 py-3">
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#123B59]">Notifikasi Hari Ini</p>
              <p className="mt-0.5 truncate text-[10px] text-[#6F7F8D]">
                {formatIndonesianDate(today)}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Tutup notifikasi"
              className="cursor-pointer rounded-lg p-1 text-[#6F7F8D] transition hover:bg-[#EAF2F8] hover:text-[#123B59]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {count === 0 ? (
            <div className="flex flex-col items-center gap-2 px-5 py-8 text-center">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#E7F6EE] text-[#1F7A4D]">
                <CheckCircle2 className="h-5 w-5" />
              </span>
              <p className="text-xs font-bold text-[#123B59]">Tidak ada notifikasi hari ini</p>
              <p className="text-[11px] leading-relaxed text-[#6F7F8D]">
                Semua aktivitas dan tindak lanjut Anda sudah tertangani.
              </p>
            </div>
          ) : (
            <div className="max-h-[360px] divide-y divide-[#E4EAF0] overflow-y-auto">
              {notifications.map(notification => (
                <button
                  key={notification.id}
                  type="button"
                  onClick={() => handleOpenNotification(notification)}
                  className="flex w-full cursor-pointer items-start gap-3 px-4 py-3 text-left transition hover:bg-[#F8FAFB]"
                >
                  <span className={`mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full ${toneClasses[notification.tone]}`}>
                    <NotificationIcon tone={notification.tone} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs font-bold leading-snug text-[#123B59]">
                      {notification.title}
                    </span>
                    <span className="mt-0.5 block text-[11px] leading-relaxed text-[#6F7F8D]">
                      {notification.message}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          )}

          {count > 0 && (
            <div className="border-t border-[#E4EAF0] bg-[#F8FAFB] px-4 py-2.5">
              <p className="text-[10px] font-semibold text-[#6F7F8D]">
                Klik notifikasi untuk membuka halaman terkait.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
