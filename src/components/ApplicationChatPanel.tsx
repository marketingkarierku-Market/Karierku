import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { Check, CheckCheck, ClipboardCheck, MessageSquare, Send, ShieldCheck } from 'lucide-react';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  formatChatTimestampId,
  type ApplicationMessageRecord,
} from '../types/karierku';

interface ApplicationChatPanelProps {
  applicationId: string;
  candidateUid: string;
  companyId?: string;
  senderRole: 'admin' | 'candidate';
  senderName: string;
  canSend?: boolean;
  counterpartyLabel?: string;
}

interface ChatMessageItem extends ApplicationMessageRecord {
  hasPendingWrites?: boolean;
}

function getSeconds(ts: unknown): number {
  if (!ts) return Number.MAX_SAFE_INTEGER;
  if (ts instanceof Date) return ts.getTime() / 1000;
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds);
  }
  return Number.MAX_SAFE_INTEGER;
}

function createMessageId(): string {
  const rand = Math.random().toString(36).slice(2, 9);
  return `msg-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

export function ApplicationChatPanel({
  applicationId,
  candidateUid,
  companyId,
  senderRole,
  senderName,
  canSend = true,
  counterpartyLabel,
}: ApplicationChatPanelProps) {
  const [messages, setMessages] = useState<ChatMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);
  const markedReadIdsRef = useRef<Set<string>>(new Set());

  const isLinkedToAccount = Boolean(candidateUid.trim());

  // Reset mark-as-read guard when switching conversation
  useEffect(() => {
    markedReadIdsRef.current = new Set();
  }, [applicationId]);

  useEffect(() => {
    if (!applicationId || !isLinkedToAccount) {
      setMessages([]);
      setLoading(false);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    const constraints =
      senderRole === 'candidate'
        ? [
            where('applicationId', '==', applicationId),
            where('candidateUid', '==', candidateUid),
            limit(50),
          ]
        : companyId
          ? [
              where('applicationId', '==', applicationId),
              where('companyId', '==', companyId),
              limit(50),
            ]
          : [where('applicationId', '==', applicationId), limit(50)];

    const q = query(collection(db, 'applicationMessages'), ...constraints);

    const unsubscribe = onSnapshot(
      q,
      { includeMetadataChanges: true },
      (snap) => {
        const list: ChatMessageItem[] = [];
        snap.forEach((docSnap) => {
          list.push({
            ...(docSnap.data() as Omit<ApplicationMessageRecord, 'id'>),
            id: docSnap.id,
            hasPendingWrites: docSnap.metadata.hasPendingWrites,
          });
        });
        list.sort((a, b) => getSeconds(a.createdAt) - getSeconds(b.createdAt));
        setMessages(list);
        setLoading(false);
      },
      (err) => {
        setLoading(false);
        setError('Tidak dapat memuat pesan saat ini. Pastikan koneksi dan akses akun sesuai.');
        try {
          handleFirestoreError(err, OperationType.LIST, 'applicationMessages');
        } catch {
          // logged
        }
      },
    );

    return () => unsubscribe();
  }, [applicationId, candidateUid, companyId, senderRole, isLinkedToAccount]);

  // Auto mark incoming unread messages as read (recipient only; guarded against duplicate writes)
  useEffect(() => {
    if (!isLinkedToAccount || messages.length === 0) return;
    // Viewer-only admin shouldn't attempt write operations
    if (senderRole === 'admin' && !canSend) return;

    const unreadIncoming = messages.filter(
      (msg) =>
        msg.senderRole !== senderRole &&
        !msg.isRead &&
        !msg.hasPendingWrites &&
        !markedReadIdsRef.current.has(msg.id),
    );

    if (unreadIncoming.length === 0) return;

    unreadIncoming.forEach((msg) => {
      markedReadIdsRef.current.add(msg.id);
      void updateDoc(doc(db, 'applicationMessages', msg.id), {
        isRead: true,
        readAt: serverTimestamp(),
      }).catch(() => {
        // Allow retry if transient error occurs
        markedReadIdsRef.current.delete(msg.id);
      });
    });
  }, [messages, senderRole, canSend, isLinkedToAccount]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    const body = draft.trim();
    if (!body || !canSend || !isLinkedToAccount || sending) return;

    const msgId = createMessageId();
    setSending(true);
    setError(null);
    try {
      await setDoc(doc(db, 'applicationMessages', msgId), {
        applicationId,
        candidateUid,
        ...(companyId ? { companyId } : {}),
        senderRole,
        senderName:
          senderName.trim().slice(0, 120) ||
          (senderRole === 'admin' ? 'Tim HR Karierku' : 'Pelamar'),
        body: body.slice(0, 1200),
        isRead: false,
        createdAt: serverTimestamp(),
      });
      setDraft('');
    } catch (err) {
      setError('Gagal mengirim pesan. Silakan coba lagi.');
      try {
        handleFirestoreError(err, OperationType.CREATE, `applicationMessages/${msgId}`);
      } catch {
        // logged
      }
    } finally {
      setSending(false);
    }
  };

  if (!isLinkedToAccount) {
    return (
      <div className="p-5 bg-slate-50 border border-slate-200 rounded-xl text-center space-y-2">
        <MessageSquare className="w-7 h-7 text-slate-400 mx-auto" />
        <p className="text-sm font-semibold text-slate-800">
          Chatbox Menunggu Aktivasi Akun Kandidat
        </p>
        <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
          Lamaran ini masuk melalui formulir cepat tanpa akun. Setelah pelamar mendaftar dan
          menautkan akun <strong>Lamar Online</strong> dengan email yang sama, ruang chat dua arah
          ini otomatis aktif.
        </p>
      </div>
    );
  }

  return (
    <div className="border border-slate-200 rounded-xl overflow-hidden bg-white flex flex-col">
      <div className="px-4 py-3 bg-[#083F70]/5 border-b border-slate-200 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <MessageSquare className="w-4 h-4 text-[#083F70] shrink-0" />
          <span className="text-xs font-bold text-[#083F70] truncate">
            {counterpartyLabel ||
              (senderRole === 'admin' ? 'Chat dengan Kandidat' : 'Chat dengan Tim HR Karierku')}
          </span>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] text-emerald-700 font-medium shrink-0">
          <ShieldCheck className="w-3.5 h-3.5" />
          Real-time
        </span>
      </div>

      <div className="p-4 space-y-3 max-h-72 min-h-[180px] overflow-y-auto bg-slate-50/60">
        {loading ? (
          <p className="text-xs text-slate-500 text-center py-8">Memuat percakapan...</p>
        ) : messages.length === 0 ? (
          <p className="text-xs text-slate-500 text-center py-8">
            Belum ada pesan. Mulai percakapan terkait undangan interview, psikotes, atau tindak
            lanjut lamaran di sini.
          </p>
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderRole === senderRole;
            const isPending = Boolean(msg.hasPendingWrites || !msg.createdAt);
            const isRead = Boolean(msg.isRead);
            const isStatusUpdate = msg.senderName === 'Pembaruan Status Lamaran';

            if (isStatusUpdate) {
              return (
                <div key={msg.id} className="flex flex-col items-center">
                  <div className="w-full max-w-[95%] rounded-xl px-3.5 py-2.5 text-xs bg-amber-50 border border-amber-200 text-slate-800 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[10px] font-bold text-[#083F70]">
                        <ClipboardCheck className="w-3.5 h-3.5 text-[#8A5B00]" />
                        Pembaruan Status Lamaran
                      </span>
                      <span className="text-[10px] text-slate-500 tabular-nums shrink-0 inline-flex items-center gap-1">
                        {formatChatTimestampId(msg.createdAt)}
                        {isMine &&
                          (isPending ? (
                            <Check className="w-3 h-3 text-slate-400" />
                          ) : isRead ? (
                            <CheckCheck className="w-3 h-3 text-emerald-600" />
                          ) : (
                            <CheckCheck className="w-3 h-3 text-slate-400" />
                          ))}
                      </span>
                    </div>
                    <p className="whitespace-pre-line break-words text-[11px] leading-relaxed text-slate-700">
                      {msg.body}
                    </p>
                  </div>
                </div>
              );
            }

            return (
              <div
                key={msg.id}
                className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed ${
                    isMine
                      ? 'bg-[#083F70] text-white rounded-br-sm'
                      : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                  }`}
                >
                  <p
                    className={`text-[10px] font-semibold mb-0.5 ${
                      isMine ? 'text-[#F5A600]' : 'text-[#083F70]'
                    }`}
                  >
                    {msg.senderName} · {msg.senderRole === 'admin' ? 'HR / Recruiter' : 'Kandidat'}
                  </p>
                  <p className="whitespace-pre-line break-words">{msg.body}</p>
                </div>

                <div className="flex items-center gap-1 mt-1 px-1">
                  <span className="text-[10px] text-slate-400 tabular-nums">
                    {formatChatTimestampId(msg.createdAt)}
                  </span>
                  {isMine && (
                    <span
                      className="inline-flex items-center"
                      title={
                        isPending
                          ? 'Mengirim...'
                          : isRead
                            ? 'Sudah dibaca'
                            : 'Terkirim, belum dibaca'
                      }
                      aria-label={
                        isPending
                          ? 'Mengirim'
                          : isRead
                            ? 'Sudah dibaca'
                            : 'Terkirim, belum dibaca'
                      }
                    >
                      {isPending ? (
                        <Check className="w-3.5 h-3.5 text-slate-400" />
                      ) : isRead ? (
                        <CheckCheck className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <CheckCheck className="w-3.5 h-3.5 text-slate-400" />
                      )}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {error && (
        <div className="px-4 py-2 bg-red-50 border-t border-red-200 text-[11px] text-red-700">
          {error}
        </div>
      )}

      {canSend ? (
        <form
          onSubmit={(e) => void handleSend(e)}
          className="p-3 bg-white border-t border-slate-200 flex items-center gap-2"
        >
          <input
            type="text"
            value={draft}
            maxLength={1200}
            onChange={(e) => setDraft(e.target.value)}
            placeholder={
              senderRole === 'admin'
                ? 'Kirim pesan, jadwal interview, atau instruksi psikotes...'
                : 'Tulis balasan untuk tim HR...'
            }
            className="flex-1 px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
          />
          <button
            type="submit"
            disabled={sending || !draft.trim()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] disabled:opacity-50 cursor-pointer shrink-0"
          >
            <Send className="w-3.5 h-3.5" />
            Kirim
          </button>
        </form>
      ) : (
        <div className="px-4 py-2.5 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-500">
          Mode hanya baca — Anda tidak memiliki izin mengirim pesan.
        </div>
      )}
    </div>
  );
}
