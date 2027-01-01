import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { CalendarClock, Edit3, ExternalLink, Plus, Trash2, Video, X } from 'lucide-react';
import {
  MEETING_MODE_LABELS,
  MEETING_STATUS_LABELS,
  formatMeetingDateTimeId,
  validateInterviewMeetingInput,
  type InterviewMeetingFormInput,
  type InterviewMeetingRecord,
  type JobApplicationRecord,
  type MeetingMode,
  type MeetingStatus,
} from '../types/karierku';

interface AdminMeetingsTabProps {
  meetings: InterviewMeetingRecord[];
  isLoading: boolean;
  canWrite: boolean;
  prefillCandidate?: JobApplicationRecord | null;
  onClearPrefill: () => void;
  onSaveMeeting: (data: InterviewMeetingFormInput, existingId?: string) => Promise<void>;
  onUpdateMeetingStatus: (id: string, status: MeetingStatus) => Promise<void>;
  onDeleteMeeting: (id: string) => Promise<void>;
}

const DEFAULT_MEETING_FORM: InterviewMeetingFormInput = {
  applicationId: '',
  candidateName: '',
  jobTitle: '',
  title: 'Interview HR',
  scheduledAt: '2027-01-25T10:00',
  mode: 'online',
  meetingLinkOrLocation: '',
  participants: 'Karierku HR Team',
  status: 'dijadwalkan',
  notes: '',
};

export function AdminMeetingsTab({
  meetings,
  isLoading,
  canWrite,
  prefillCandidate,
  onClearPrefill,
  onSaveMeeting,
  onUpdateMeetingStatus,
  onDeleteMeeting,
}: AdminMeetingsTabProps) {
  const [tab, setTab] = useState<'all' | 'upcoming' | 'done'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<InterviewMeetingFormInput>(DEFAULT_MEETING_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (prefillCandidate) {
      setEditingId(null);
      setForm({
        ...DEFAULT_MEETING_FORM,
        applicationId: prefillCandidate.id,
        candidateName: prefillCandidate.fullName,
        jobTitle: prefillCandidate.jobTitle,
        title: `Interview HR — ${prefillCandidate.fullName}`,
      });
      setFormError(null);
      setModalOpen(true);
      onClearPrefill();
    }
  }, [prefillCandidate, onClearPrefill]);

  const filtered = useMemo(() => {
    const sorted = [...meetings].sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
    if (tab === 'upcoming') return sorted.filter((m) => m.status === 'dijadwalkan');
    if (tab === 'done') return sorted.filter((m) => m.status !== 'dijadwalkan');
    return sorted;
  }, [meetings, tab]);

  const openCreate = () => {
    setEditingId(null);
    setForm(DEFAULT_MEETING_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (m: InterviewMeetingRecord) => {
    setEditingId(m.id);
    setForm({
      applicationId: m.applicationId,
      candidateName: m.candidateName,
      jobTitle: m.jobTitle,
      title: m.title,
      scheduledAt: m.scheduledAt,
      mode: m.mode,
      meetingLinkOrLocation: m.meetingLinkOrLocation,
      participants: m.participants,
      status: m.status,
      notes: m.notes,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned: InterviewMeetingFormInput = {
      ...form,
      candidateName: form.candidateName.trim(),
      jobTitle: form.jobTitle.trim(),
      title: form.title.trim(),
      meetingLinkOrLocation: form.meetingLinkOrLocation.trim(),
      participants: form.participants.trim(),
      notes: form.notes.trim(),
    };
    const err = validateInterviewMeetingInput(cleaned);
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      await onSaveMeeting(cleaned, editingId ?? undefined);
      setModalOpen(false);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Gagal menyimpan jadwal meeting.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Meetings &amp; Jadwal Interview
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Atur sesi interview HR, user, atau psikotes online/offline untuk kandidat di pipeline ATS.
          </p>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Buat Meeting
          </button>
        )}
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit text-xs">
        {(
          [
            { id: 'all', label: `Semua (${meetings.length})` },
            {
              id: 'upcoming',
              label: `Yang Akan Datang (${meetings.filter((m) => m.status === 'dijadwalkan').length})`,
            },
            {
              id: 'done',
              label: `Selesai / Batal (${meetings.filter((m) => m.status !== 'dijadwalkan').length})`,
            },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3 py-1.5 font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
              tab === t.id ? 'bg-white text-[#083F70] shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat jadwal meeting...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <CalendarClock className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-800">Belum ada jadwal meeting</p>
            <p className="text-xs text-slate-500">
              Jadwalkan interview baru atau klik tombol <strong>Meet</strong> langsung dari detail kandidat di menu Lamaran.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[880px] text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-5">Tanggal &amp; Waktu</th>
                  <th className="py-3 px-4">Detail Meeting</th>
                  <th className="py-3 px-4">Partisipan</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((m) => (
                  <tr key={m.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3 px-5 whitespace-nowrap">
                      <p className="font-semibold text-slate-900 tabular-nums">
                        {formatMeetingDateTimeId(m.scheduledAt)}
                      </p>
                      <p className="text-slate-500 mt-0.5 inline-flex items-center gap-1">
                        <Video className="w-3.5 h-3.5" />
                        {MEETING_MODE_LABELS[m.mode]}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-slate-900">{m.title}</p>
                      <p className="text-slate-600 mt-0.5">
                        {m.candidateName} · {m.jobTitle}
                      </p>
                      {m.meetingLinkOrLocation.startsWith('https://') ? (
                        <a
                          href={m.meetingLinkOrLocation}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#083F70] font-medium hover:underline mt-1"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Buka Link Meeting
                        </a>
                      ) : (
                        <p className="text-slate-500 mt-0.5">{m.meetingLinkOrLocation}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-700">{m.participants || '—'}</td>
                    <td className="py-3 px-4">
                      {canWrite ? (
                        <select
                          aria-label={`Ubah status ${m.title}`}
                          value={m.status}
                          onChange={(e) =>
                            void onUpdateMeetingStatus(m.id, e.target.value as MeetingStatus)
                          }
                          className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white"
                        >
                          {(['dijadwalkan', 'selesai', 'dibatalkan'] as MeetingStatus[]).map((st) => (
                            <option key={st} value={st}>
                              {MEETING_STATUS_LABELS[st]}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <span className="text-slate-700">{MEETING_STATUS_LABELS[m.status]}</span>
                      )}
                    </td>
                    <td className="py-3 px-5 text-right whitespace-nowrap">
                      {canWrite ? (
                        <div className="inline-flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => openEdit(m)}
                            className="inline-flex items-center gap-1 text-[#083F70] font-semibold hover:underline cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                            Ubah
                          </button>
                          {confirmDeleteId === m.id ? (
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  void onDeleteMeeting(m.id);
                                  setConfirmDeleteId(null);
                                }}
                                className="text-red-600 font-semibold hover:underline cursor-pointer"
                              >
                                Hapus
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(null)}
                                className="text-slate-500 hover:underline cursor-pointer"
                              >
                                Batal
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(m.id)}
                              className="text-slate-400 hover:text-red-600 cursor-pointer"
                              aria-label={`Hapus ${m.title}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? 'Ubah Jadwal Meeting' : 'Buat Meeting Interview'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Judul Sesi Meeting *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Kandidat *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.candidateName}
                    onChange={(e) => setForm((p) => ({ ...p, candidateName: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Posisi Dilamar *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.jobTitle}
                    onChange={(e) => setForm((p) => ({ ...p, jobTitle: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal &amp; Jam *
                  </label>
                  <input
                    type="datetime-local"
                    required
                    value={form.scheduledAt}
                    onChange={(e) => setForm((p) => ({ ...p, scheduledAt: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Mode *</label>
                  <select
                    value={form.mode}
                    onChange={(e) => setForm((p) => ({ ...p, mode: e.target.value as MeetingMode }))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="online">Online (Video Call)</option>
                    <option value="offline">Offline (Tatap Muka)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Link Zoom / Google Meet atau Lokasi Ruangan *
                </label>
                <input
                  type="text"
                  required
                  placeholder="https://meet.google.com/... atau Ruang Meeting Lt. 2"
                  value={form.meetingLinkOrLocation}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, meetingLinkOrLocation: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Interviewer / Partisipan
                  </label>
                  <input
                    type="text"
                    value={form.participants}
                    onChange={(e) => setForm((p) => ({ ...p, participants: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, status: e.target.value as MeetingStatus }))
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="dijadwalkan">Dijadwalkan</option>
                    <option value="selesai">Selesai</option>
                    <option value="dibatalkan">Dibatalkan</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan</label>
                <textarea
                  rows={2}
                  maxLength={800}
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Meeting'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
