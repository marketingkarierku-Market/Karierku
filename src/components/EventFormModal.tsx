import { useEffect, useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import {
  CATEGORY_LABELS,
  FORMAT_LABELS,
  STATUS_LABELS,
  getQuarterFromMonth,
  validateEventInput,
  type Event2027Record,
  type EventCategory,
  type EventFormat,
  type EventFormInput,
  type EventStatus,
} from '../types/karierku';

interface EventFormModalProps {
  isOpen: boolean;
  editingEvent: Event2027Record | null;
  isAdmin: boolean;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (data: EventFormInput, existingId?: string) => Promise<void>;
}

const DEFAULT_FORM: EventFormInput = {
  title: '',
  category: 'pelatihan',
  format: 'hybrid',
  quarter: 'Q1',
  month: 1,
  dateStart: '2027-01-15',
  dateEnd: '2027-01-15',
  location: '',
  speakerOrPartner: '',
  picName: '',
  targetAudience: '',
  targetAttendees: 150,
  budgetIdr: 25000000,
  status: 'rencana',
  summary: '',
  isPublished: true,
};

export function EventFormModal({
  isOpen,
  editingEvent,
  isAdmin,
  isSaving,
  onClose,
  onSubmit,
}: EventFormModalProps) {
  const [form, setForm] = useState<EventFormInput>(DEFAULT_FORM);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setErrorMsg(null);
    if (editingEvent) {
      setForm({
        title: editingEvent.title,
        category: editingEvent.category,
        format: editingEvent.format,
        quarter: editingEvent.quarter,
        month: editingEvent.month,
        dateStart: editingEvent.dateStart,
        dateEnd: editingEvent.dateEnd,
        location: editingEvent.location,
        speakerOrPartner: editingEvent.speakerOrPartner,
        picName: editingEvent.picName,
        targetAudience: editingEvent.targetAudience,
        targetAttendees: editingEvent.targetAttendees,
        budgetIdr: editingEvent.budgetIdr,
        status: editingEvent.status,
        summary: editingEvent.summary,
        isPublished: editingEvent.isPublished,
      });
    } else {
      setForm(DEFAULT_FORM);
    }
  }, [isOpen, editingEvent]);

  if (!isOpen) return null;

  const isTerminalLocked = editingEvent?.status === 'selesai' && !isAdmin;

  const handleDateStartChange = (value: string) => {
    const match = /^2027-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.exec(value);
    const derivedMonth = match ? Number(match[1]) : form.month;
    const derivedQuarter = getQuarterFromMonth(derivedMonth);
    setForm((prev) => ({
      ...prev,
      dateStart: value,
      dateEnd: prev.dateEnd < value ? value : prev.dateEnd,
      month: derivedMonth,
      quarter: derivedQuarter,
    }));
  };

  const handleFormSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (isTerminalLocked) {
      setErrorMsg('Agenda yang sudah selesai hanya dapat diubah oleh administrator.');
      return;
    }

    const validationError = validateEventInput(form);
    if (validationError) {
      setErrorMsg(validationError);
      return;
    }

    setErrorMsg(null);
    try {
      await onSubmit(
        {
          ...form,
          title: form.title.trim(),
          location: form.location.trim(),
          speakerOrPartner: form.speakerOrPartner.trim(),
          picName: form.picName.trim(),
          targetAudience: form.targetAudience.trim(),
          summary: form.summary.trim(),
        },
        editingEvent?.isPreviewOnly ? undefined : editingEvent?.id,
      );
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan agenda event.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
    >
      <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 id="event-modal-title" className="text-lg font-bold text-slate-900">
              {editingEvent && !editingEvent.isPreviewOnly
                ? 'Ubah Agenda Event 2027'
                : 'Tambah Agenda Event 2027'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Bulan dan kuartal dihitung otomatis dari tanggal mulai tahun 2027.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors cursor-pointer"
            aria-label="Tutup dialog"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="overflow-y-auto px-6 py-5 space-y-4">
          {errorMsg && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
              {errorMsg}
            </div>
          )}

          {isTerminalLocked && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-sm text-amber-800">
              Agenda ini berstatus Selesai dan terkunci untuk mencegah perubahan tanpa akses admin.
            </div>
          )}

          <div>
            <label htmlFor="ev-title" className="block text-xs font-semibold text-slate-700 mb-1">
              Judul Program / Event *
            </label>
            <input
              id="ev-title"
              type="text"
              required
              maxLength={140}
              disabled={isTerminalLocked}
              value={form.title}
              onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="Contoh: Webinar Strategi Karier Digital 2027"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/30 focus:border-[#083F70] disabled:bg-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="ev-category" className="block text-xs font-semibold text-slate-700 mb-1">
                Kategori *
              </label>
              <select
                id="ev-category"
                disabled={isTerminalLocked}
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value as EventCategory }))}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#083F70]/30 focus:border-[#083F70] disabled:bg-slate-100"
              >
                {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ev-format" className="block text-xs font-semibold text-slate-700 mb-1">
                Format *
              </label>
              <select
                id="ev-format"
                disabled={isTerminalLocked}
                value={form.format}
                onChange={(e) => setForm((p) => ({ ...p, format: e.target.value as EventFormat }))}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#083F70]/30 focus:border-[#083F70] disabled:bg-slate-100"
              >
                {Object.entries(FORMAT_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ev-status" className="block text-xs font-semibold text-slate-700 mb-1">
                Status Perencanaan *
              </label>
              <select
                id="ev-status"
                disabled={isTerminalLocked}
                value={form.status}
                onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as EventStatus }))}
                className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#083F70]/30 focus:border-[#083F70] disabled:bg-slate-100"
              >
                {Object.entries(STATUS_LABELS).map(([k, label]) => (
                  <option key={k} value={k}>
                    {label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="ev-start" className="block text-xs font-semibold text-slate-700 mb-1">
                Tanggal Mulai (2027) *
              </label>
              <input
                id="ev-start"
                type="date"
                required
                min="2027-01-01"
                max="2027-12-31"
                disabled={isTerminalLocked}
                value={form.dateStart}
                onChange={(e) => handleDateStartChange(e.target.value)}
                className="w-full px-3 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/30 focus:border-[#083F70] disabled:bg-slate-100"
              />
            </div>

            <div>
              <label htmlFor="ev-end" className="block text-xs font-semibold text-slate-700 mb-1">
                Tanggal Selesai (2027) *
              </label>
              <input
                id="ev-end"
                type="date"
                required
                min="2027-01-01"
                max="2027-12-31"
                disabled={isTerminalLocked}
                value={form.dateEnd}
                onChange={(e) => setForm((p) => ({ ...p, dateEnd: e.target.value }))}
                className="w-full px-3 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/30 focus:border-[#083F70] disabled:bg-slate-100"
              />
            </div>

            <div className="flex flex-col justify-end">
              <div className="px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm font-mono tabular-nums text-slate-700">
                Kuartal {form.quarter} · Bulan {form.month}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ev-location" className="block text-xs font-semibold text-slate-700 mb-1">
                Lokasi / Platform *
              </label>
              <input
                id="ev-location"
                type="text"
                required
                maxLength={160}
                disabled={isTerminalLocked}
                value={form.location}
                onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                placeholder="Jakarta / Zoom Webinar"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/30 focus:border-[#083F70] disabled:bg-slate-100"
              />
            </div>

            <div>
              <label htmlFor="ev-pic" className="block text-xs font-semibold text-slate-700 mb-1">
                PIC Karierku *
              </label>
              <input
                id="ev-pic"
                type="text"
                required
                maxLength={100}
                disabled={isTerminalLocked}
                value={form.picName}
                onChange={(e) => setForm((p) => ({ ...p, picName: e.target.value }))}
                placeholder="Nama penanggung jawab"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/30 focus:border-[#083F70] disabled:bg-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ev-speaker" className="block text-xs font-semibold text-slate-700 mb-1">
                Pembicara / Mitra
              </label>
              <input
                id="ev-speaker"
                type="text"
                maxLength={160}
                disabled={isTerminalLocked}
                value={form.speakerOrPartner}
                onChange={(e) => setForm((p) => ({ ...p, speakerOrPartner: e.target.value }))}
                placeholder="Nama mentor, narasumber, atau mitra"
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/30 focus:border-[#083F70] disabled:bg-slate-100"
              />
            </div>

            <div>
              <label htmlFor="ev-audience" className="block text-xs font-semibold text-slate-700 mb-1">
                Segmen Target Peserta *
              </label>
              <input
                id="ev-audience"
                type="text"
                required
                maxLength={160}
                disabled={isTerminalLocked}
                value={form.targetAudience}
                onChange={(e) => setForm((p) => ({ ...p, targetAudience: e.target.value }))}
                placeholder="Fresh graduate, HR, mahasiswa, dll."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/30 focus:border-[#083F70] disabled:bg-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="ev-attendees" className="block text-xs font-semibold text-slate-700 mb-1">
                Target Jumlah Peserta *
              </label>
              <input
                id="ev-attendees"
                type="number"
                required
                min={1}
                max={100000}
                step={1}
                disabled={isTerminalLocked}
                value={form.targetAttendees}
                onChange={(e) =>
                  setForm((p) => ({ ...p, targetAttendees: Math.max(0, Number.parseInt(e.target.value || '0', 10)) }))
                }
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/30 focus:border-[#083F70] disabled:bg-slate-100"
              />
            </div>

            <div>
              <label htmlFor="ev-budget" className="block text-xs font-semibold text-slate-700 mb-1">
                Estimasi Biaya (IDR) *
              </label>
              <input
                id="ev-budget"
                type="number"
                required
                min={0}
                max={10000000000}
                step={100000}
                disabled={isTerminalLocked}
                value={form.budgetIdr}
                onChange={(e) =>
                  setForm((p) => ({ ...p, budgetIdr: Math.max(0, Number.parseInt(e.target.value || '0', 10)) }))
                }
                className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/30 focus:border-[#083F70] disabled:bg-slate-100"
              />
            </div>
          </div>

          <div>
            <label htmlFor="ev-summary" className="block text-xs font-semibold text-slate-700 mb-1">
              Ringkasan &amp; Tujuan Program
            </label>
            <textarea
              id="ev-summary"
              rows={3}
              maxLength={600}
              disabled={isTerminalLocked}
              value={form.summary}
              onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
              placeholder="Deskripsikan pokok bahasan, output pembelajaran, atau agenda utama..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/30 focus:border-[#083F70] disabled:bg-slate-100"
            />
            <p className="mt-1 text-right text-xs text-slate-400 font-mono tabular-nums">
              {form.summary.length}/600
            </p>
          </div>

          <label className="flex items-start gap-3 p-3 bg-slate-50 border border-slate-200 rounded-lg cursor-pointer">
            <input
              type="checkbox"
              checked={form.isPublished}
              disabled={isTerminalLocked}
              onChange={(e) => setForm((p) => ({ ...p, isPublished: e.target.checked }))}
              className="mt-0.5 w-4 h-4 accent-[#083F70]"
            />
            <span className="text-xs text-slate-700 leading-relaxed">
              <strong className="font-semibold text-slate-900">Tampilkan di kalender publik</strong>
              {' '}— Pengunjung landing page dapat melihat agenda ini. Nonaktifkan jika masih berupa
              draft internal tim.
            </span>
          </label>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSaving || isTerminalLocked}
              className="px-5 py-2 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-50 transition-colors cursor-pointer"
            >
              {isSaving ? 'Menyimpan...' : 'Simpan Agenda'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
