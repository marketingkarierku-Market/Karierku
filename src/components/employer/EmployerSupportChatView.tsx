import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { HelpCircle, MessageSquare, Send } from 'lucide-react';
import {
  formatChatTimestampId,
  type CompanySupportMessageRecord,
} from '../../types/karierku';

function getTsSeconds(ts: unknown): number {
  if (!ts) return 0;
  if (ts instanceof Date) return ts.getTime() / 1000;
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds);
  }
  return 0;
}

export function EmployerSupportChatView({
  companyName,
  messages,
  onSendMessage,
  onMarkRead,
}: {
  companyName: string;
  messages: CompanySupportMessageRecord[];
  onSendMessage: (body: string) => Promise<void>;
  onMarkRead: () => Promise<void>;
}) {
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const sortedMessages = useMemo(
    () => [...messages].sort((a, b) => getTsSeconds(a.createdAt) - getTsSeconds(b.createdAt)),
    [messages],
  );

  const unreadFromAdmin = useMemo(
    () => messages.filter((m) => m.senderRole === 'admin' && !m.isRead).length,
    [messages],
  );

  useEffect(() => {
    if (unreadFromAdmin > 0) {
      void onMarkRead();
    }
  }, [unreadFromAdmin, onMarkRead]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [sortedMessages.length]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setError(null);
    setSending(true);
    try {
      await onSendMessage(text);
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim pesan.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-4xl space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 inline-flex items-center gap-2">
          <HelpCircle className="w-6 h-6 text-[#083F70]" />
          Hubungi kami — Live Chat Admin Karierku
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Terhubung langsung secara real-time dengan tim Admin Web Karierku untuk verifikasi akun,
          pengajuan kuota posting lowongan, faktur tagihan, maupun bantuan teknis.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col min-h-[500px]">
        <div className="px-5 py-3.5 bg-[#083F70] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-lg bg-[#F5A600] text-[#062E54] flex items-center justify-center shrink-0">
              <MessageSquare className="w-4 h-4" />
            </span>
            <div>
              <p className="text-sm font-bold">Tim Admin Web Karierku</p>
              <p className="text-[11px] text-white/80">
                Saluran resmi real-time untuk <strong>{companyName}</strong>
              </p>
            </div>
          </div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold bg-emerald-500/20 text-emerald-100 border border-emerald-400/30 px-2.5 py-1 rounded-full">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-300" />
            Online
          </span>
        </div>

        <div className="flex-1 p-5 space-y-3 overflow-y-auto bg-slate-50/50 max-h-[420px]">
          {sortedMessages.length === 0 ? (
            <div className="text-center py-12 space-y-2">
              <MessageSquare className="w-9 h-9 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-700">
                Belum ada percakapan dengan Admin Karierku
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Kirim pesan pertama Anda di bawah ini—tim kami akan langsung melihat dan membalas
                secara real-time.
              </p>
            </div>
          ) : (
            sortedMessages.map((m) => {
              const isMine = m.senderRole === 'company';
              return (
                <div
                  key={m.id}
                  className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-xs space-y-1 ${
                      isMine
                        ? 'bg-[#083F70] text-white rounded-br-sm'
                        : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm shadow-xs'
                    }`}
                  >
                    <p
                      className={`text-[10px] font-semibold ${
                        isMine ? 'text-white/75' : 'text-[#083F70]'
                      }`}
                    >
                      {m.senderName} · {isMine ? 'Perusahaan' : 'Admin Karierku'}
                    </p>
                    <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                    <p className={`text-[10px] ${isMine ? 'text-white/60' : 'text-slate-400'}`}>
                      {formatChatTimestampId(m.createdAt)}
                    </p>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </div>

        {error && (
          <div className="px-4 py-2 bg-red-50 border-t border-red-200 text-xs text-red-700">
            {error}
          </div>
        )}

        <form
          onSubmit={(e) => void handleSend(e)}
          className="p-4 border-t border-slate-200 bg-white flex items-center gap-2"
        >
          <input
            type="text"
            value={draft}
            disabled={sending}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Tulis pesan untuk Admin Web Karierku..."
            className="flex-1 h-11 px-4 text-sm border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="inline-flex items-center gap-1.5 h-11 px-5 text-xs font-semibold text-white bg-[#083F70] rounded-xl hover:bg-[#062E54] disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Send className="w-4 h-4" />
            {sending ? 'Mengirim...' : 'Kirim'}
          </button>
        </form>
      </div>
    </div>
  );
}
