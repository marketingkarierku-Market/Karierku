import { useEffect, useRef, useState } from 'react';
import { Bell, ClipboardCheck, MessageSquare } from 'lucide-react';
import { formatChatTimestampId } from '../types/karierku';

export interface ChatNotificationThread {
  applicationId: string;
  title: string;
  subtitle: string;
  latestMessage: string;
  latestCreatedAt: unknown;
  unreadCount: number;
  isStatusUpdate?: boolean;
}

export interface NotificationActivityItem {
  id: string;
  applicationId: string;
  title: string;
  statusLabel: string;
  subtitle: string;
  updatedAt: unknown;
}

interface ChatNotificationBellProps {
  threads: ChatNotificationThread[];
  activityItems?: NotificationActivityItem[];
  totalUnread: number;
  variant?: 'light' | 'dark';
  headerTitle?: string;
  emptyText?: string;
  onSelectThread: (applicationId: string) => void;
  onSelectActivity?: (applicationId: string) => void;
}

export function ChatNotificationBell({
  threads,
  activityItems = [],
  totalUnread,
  variant = 'light',
  headerTitle = 'Notifikasi Chat',
  emptyText = 'Semua pesan sudah dibaca.',
  onSelectThread,
  onSelectActivity,
}: ChatNotificationBellProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  const badgeLabel = totalUnread > 99 ? '99+' : String(totalUnread);

  return (
    <div ref={containerRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label={`${headerTitle}${totalUnread > 0 ? ` (${totalUnread} belum dibaca)` : ''}`}
        aria-expanded={open}
        className={`relative inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors cursor-pointer ${
          variant === 'dark'
            ? 'border-white/25 text-white hover:bg-white/10'
            : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
        }`}
      >
        <Bell className="w-4 h-4" />
        {totalUnread > 0 && (
          <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums ring-2 ring-white">
            {badgeLabel}
          </span>
        )}
      </button>

      {open && (
        <div
          role="menu"
          className="absolute right-0 mt-2 w-80 sm:w-96 max-w-[calc(100vw-2rem)] bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-50 text-slate-900"
        >
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-2">
            <span className="text-xs font-bold text-slate-900">{headerTitle}</span>
            <span
              className={`text-[11px] font-semibold tabular-nums ${
                totalUnread > 0 ? 'text-red-600' : 'text-emerald-700'
              }`}
            >
              {totalUnread > 0 ? `${totalUnread} belum dibaca` : 'Terbaca semua'}
            </span>
          </div>

          <div className="max-h-96 overflow-y-auto">
            {threads.length === 0 && activityItems.length === 0 ? (
              <div className="p-6 text-center space-y-1.5">
                <MessageSquare className="w-6 h-6 text-slate-300 mx-auto" />
                <p className="text-xs text-slate-500">{emptyText}</p>
              </div>
            ) : (
              <>
                {threads.length > 0 && (
                  <div className="divide-y divide-slate-100">
                    {threads.map((thread) => (
                      <button
                        key={thread.applicationId}
                        type="button"
                        onClick={() => {
                          setOpen(false);
                          onSelectThread(thread.applicationId);
                        }}
                        className="w-full px-4 py-3 text-left hover:bg-slate-50 transition-colors cursor-pointer flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-slate-900 truncate inline-flex items-center gap-1.5">
                              {thread.isStatusUpdate && (
                                <ClipboardCheck className="w-3.5 h-3.5 text-[#8A5B00] shrink-0" />
                              )}
                              <span className="truncate">{thread.title}</span>
                            </p>
                            <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                              {formatChatTimestampId(thread.latestCreatedAt)}
                            </span>
                          </div>
                          <p className="text-[11px] text-[#083F70] font-medium truncate">
                            {thread.subtitle}
                          </p>
                          <p className="text-xs text-slate-600 line-clamp-2 leading-snug">
                            {thread.latestMessage}
                          </p>
                        </div>
                        <span
                          className={`mt-1 min-w-[20px] h-5 px-1.5 rounded-full text-white text-[10px] font-bold flex items-center justify-center tabular-nums shrink-0 ${
                            thread.isStatusUpdate ? 'bg-[#083F70]' : 'bg-[#15803D]'
                          }`}
                        >
                          {thread.unreadCount > 99 ? '99+' : thread.unreadCount}
                        </span>
                      </button>
                    ))}
                  </div>
                )}

                {activityItems.length > 0 && (
                  <div className={threads.length > 0 ? 'border-t border-slate-200' : ''}>
                    <div className="px-4 py-2 bg-slate-50/80 border-b border-slate-100">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                        Aktivitas Status Pelamar Terbaru
                      </span>
                    </div>
                    <div className="divide-y divide-slate-100">
                      {activityItems.map((item) => (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setOpen(false);
                            if (onSelectActivity) {
                              onSelectActivity(item.applicationId);
                            } else {
                              onSelectThread(item.applicationId);
                            }
                          }}
                          className="w-full px-4 py-2.5 text-left hover:bg-slate-50 transition-colors cursor-pointer flex items-start gap-2.5"
                        >
                          <ClipboardCheck className="w-3.5 h-3.5 text-[#083F70] shrink-0 mt-0.5" />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <p className="text-xs font-semibold text-slate-900 truncate">
                                {item.title}
                              </p>
                              <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                                {formatChatTimestampId(item.updatedAt)}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-600 truncate">
                              Status: <strong className="text-[#083F70]">{item.statusLabel}</strong> ·{' '}
                              {item.subtitle}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
