import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { MessageSquare, Search, Send } from 'lucide-react';
import {
  formatChatTimestampId,
  getInitials,
  type CandidateProfileRecord,
  type CandidateSupportMessageRecord,
} from '../types/karierku';

function getTsSeconds(ts: unknown): number {
  if (!ts) return 0;
  if (ts instanceof Date) return ts.getTime() / 1000;
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds);
  }
  return 0;
}

export function AdminCandidateChatTab({
  candidateProfiles,
  messages,
  canWrite,
  initialCandidateUid,
  onClearInitialCandidateUid,
  onSendMessage,
  onMarkRead,
}: {
  candidateProfiles: CandidateProfileRecord[];
  messages: CandidateSupportMessageRecord[];
  canWrite: boolean;
  initialCandidateUid?: string | null;
  onClearInitialCandidateUid?: () => void;
  onSendMessage: (
    candidateUid: string,
    candidateName: string,
    candidateEmail: string,
    body: string,
  ) => Promise<void>;
  onMarkRead: (candidateUid: string) => Promise<void>;
}) {
  const [selectedUid, setSelectedUid] = useState<string>('');
  const [search, setSearch] = useState('');
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialCandidateUid) {
      setSelectedUid(initialCandidateUid);
      onClearInitialCandidateUid?.();
    }
  }, [initialCandidateUid, onClearInitialCandidateUid]);

  const threadSummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        candidateUid: string;
        candidateName: string;
        candidateEmail: string;
        latestBody: string;
        latestSec: number;
        unread: number;
        total: number;
      }
    >();

    candidateProfiles.forEach((p) => {
      map.set(p.uid, {
        candidateUid: p.uid,
        candidateName: p.fullName || p.email || 'Pelamar',
        candidateEmail: p.email || '',
        latestBody: 'Belum ada percakapan langsung',
        latestSec: 0,
        unread: 0,
        total: 0,
      });
    });

    messages.forEach((m) => {
      const sec = getTsSeconds(m.createdAt);
      const prev = map.get(m.candidateUid) ?? {
        candidateUid: m.candidateUid,
        candidateName: m.candidateName || 'Pelamar',
        candidateEmail: m.candidateEmail || '',
        latestBody: '',
        latestSec: 0,
        unread: 0,
        total: 0,
      };
      prev.total += 1;
      if (m.senderRole === 'candidate' && !m.isRead) prev.unread += 1;
      if (m.candidateName && (!prev.candidateName || prev.candidateName === 'Pelamar')) {
        prev.candidateName = m.candidateName;
      }
      if (m.candidateEmail && !prev.candidateEmail) {
        prev.candidateEmail = m.candidateEmail;
      }
      if (sec >= prev.latestSec) {
        prev.latestSec = sec;
        prev.latestBody = m.body;
      }
      map.set(m.candidateUid, prev);
    });

    const q = search.trim().toLowerCase();
    return Array.from(map.values())
      .filter((t) => {
        if (!q) return true;
        return (
          t.candidateName.toLowerCase().includes(q) ||
          t.candidateEmail.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        if (b.unread !== a.unread) return b.unread - a.unread;
        if (b.total > 0 !== (a.total > 0)) return b.total > 0 ? 1 : -1;
        return b.latestSec - a.latestSec;
      });
  }, [candidateProfiles, messages, search]);

  useEffect(() => {
    if (!selectedUid && threadSummaries.length > 0) {
      setSelectedUid(threadSummaries[0].candidateUid);
    }
  }, [selectedUid, threadSummaries]);

  const activeThread = useMemo(
    () => threadSummaries.find((t) => t.candidateUid === selectedUid) ?? null,
    [threadSummaries, selectedUid],
  );

  const activeMessages = useMemo(
    () =>
      messages
        .filter((m) => m.candidateUid === selectedUid)
        .sort((a, b) => getTsSeconds(a.createdAt) - getTsSeconds(b.createdAt)),
    [messages, selectedUid],
  );

  useEffect(() => {
    if (selectedUid && activeThread && activeThread.unread > 0) {
      void onMarkRead(selectedUid);
    }
  }, [selectedUid, activeThread, onMarkRead]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeThread || !draft.trim() || !canWrite) return;
    setSending(true);
    try {
      await onSendMessage(
        activeThread.candidateUid,
        activeThread.candidateName,
        activeThread.candidateEmail,
        draft.trim(),
      );
      setDraft('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          Chat Pelamar — Dukungan Langsung Kandidat
        </h2>
        <p className="text-xs text-slate-600 mt-1">
          Pesan dua arah real-time antara Admin Web Karierku dan setiap pelamar Portal Kandidat.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 space-y-2">
            <div className="text-xs font-bold text-slate-700">
              Daftar Pelamar ({threadSummaries.length})
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama atau email pelamar..."
                className="w-full h-8 pl-8 pr-2.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-100 max-h-[460px]">
            {threadSummaries.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">
                Belum ada pelamar terdaftar atau percakapan.
              </p>
            ) : (
              threadSummaries.map((t) => {
                const active = t.candidateUid === selectedUid;
                return (
                  <button
                    key={t.candidateUid}
                    type="button"
                    onClick={() => setSelectedUid(t.candidateUid)}
                    className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-slate-50 cursor-pointer ${
                      active ? 'bg-sky-50/80 border-l-4 border-[#083F70]' : ''
                    }`}
                  >
                    <span className="w-9 h-9 rounded-lg bg-[#083F70]/10 text-[#083F70] text-xs font-bold flex items-center justify-center shrink-0">
                      {getInitials(t.candidateName)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {t.candidateName}
                        </p>
                        {t.unread > 0 && (
                          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-red-600 text-white rounded-full tabular-nums shrink-0">
                            {t.unread}
                          </span>
                        )}
                      </div>
                      {t.candidateEmail && (
                        <p className="text-[10px] text-slate-400 truncate">{t.candidateEmail}</p>
                      )}
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{t.latestBody}</p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        <div className="lg:col-span-8 flex flex-col">
          {!activeThread ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500 p-8">
              Pilih pelamar di sebelah kiri untuk mulai membalas pesan.
            </div>
          ) : (
            <>
              <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-slate-900">{activeThread.candidateName}</p>
                  <p className="text-[11px] text-emerald-700 font-semibold">
                    {activeThread.candidateEmail || 'Terhubung real-time'}
                  </p>
                </div>
              </div>
              <div className="flex-1 p-5 space-y-3 overflow-y-auto bg-slate-50/40 max-h-[420px]">
                {activeMessages.length === 0 ? (
                  <div className="text-center py-12 space-y-2">
                    <MessageSquare className="w-8 h-8 text-slate-300 mx-auto" />
                    <p className="text-xs text-slate-500">
                      Belum ada pesan langsung dengan pelamar ini. Kirim pesan pembuka di bawah.
                    </p>
                  </div>
                ) : (
                  activeMessages.map((m) => {
                    const isAdminMsg = m.senderRole === 'admin';
                    return (
                      <div
                        key={m.id}
                        className={`flex ${isAdminMsg ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-xs space-y-1 ${
                            isAdminMsg
                              ? 'bg-[#083F70] text-white rounded-br-sm'
                              : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                          }`}
                        >
                          <p
                            className={`text-[10px] font-semibold ${
                              isAdminMsg ? 'text-white/75' : 'text-[#083F70]'
                            }`}
                          >
                            {m.senderName} · {isAdminMsg ? 'Admin Karierku' : 'Pelamar'}
                          </p>
                          <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                          <p
                            className={`text-[10px] ${
                              isAdminMsg ? 'text-white/60' : 'text-slate-400'
                            }`}
                          >
                            {formatChatTimestampId(m.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>
              <form
                onSubmit={(e) => void handleSend(e)}
                className="p-4 border-t border-slate-200 bg-white flex items-center gap-2"
              >
                <input
                  type="text"
                  disabled={!canWrite || sending}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder="Tulis balasan ke pelamar..."
                  className="flex-1 h-10 px-3.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                />
                <button
                  type="submit"
                  disabled={!canWrite || sending || !draft.trim()}
                  className="inline-flex items-center gap-1.5 h-10 px-4 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  Kirim
                </button>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
