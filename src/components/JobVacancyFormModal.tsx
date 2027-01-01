import { useEffect, useState, type FormEvent } from 'react';
import { Maximize2, Minimize2, Trash2, X } from 'lucide-react';
import {
  JOB_CATEGORY_LABELS,
  JOB_STATUS_LABELS,
  JOB_TYPE_LABELS,
  JOB_WORK_MODE_LABELS,
  MAX_JOB_DEADLINE_DAYS,
  formatJobDeadlineId,
  getJobDeadlineBounds,
  isJobExpiredBySystem,
  validateJobVacancyInput,
  type JobCategory,
  type JobEmploymentType,
  type JobStatus,
  type JobVacancyFormInput,
  type JobVacancyRecord,
  type JobWorkMode,
} from '../types/karierku';

interface JobVacancyFormModalProps {
  isOpen: boolean;
  editingJob: JobVacancyRecord | null;
  isSaving: boolean;
  defaultCompanyId?: string;
  defaultCompanyName?: string;
  defaultCompanyLogoUrl?: string;
  canDelete?: boolean;
  onClose: () => void;
  onSubmit: (data: JobVacancyFormInput, existingId?: string) => Promise<void>;
  onDelete?: (jobId: string) => Promise<void>;
}

const DEFAULT_FORM: JobVacancyFormInput = {
  title: '',
  companyName: '',
  category: 'hr_admin',
  employmentType: 'full_time',
  workMode: 'hybrid',
  location: '',
  salaryRange: '',
  deadline: '2027-03-31',
  summary: '',
  requirements: '',
  applyUrl: '',
  applyEmail: '',
  applyWhatsapp: '',
  status: 'aktif',
  isPublished: true,
};

export function JobVacancyFormModal({
  isOpen,
  editingJob,
  isSaving,
  defaultCompanyId,
  defaultCompanyName,
  defaultCompanyLogoUrl,
  canDelete = true,
  onClose,
  onSubmit,
  onDelete,
}: JobVacancyFormModalProps) {
  const [form, setForm] = useState<JobVacancyFormInput>(DEFAULT_FORM);
  const [error, setError] = useState<string | null>(null);
  const [isMaximized, setIsMaximized] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const deadlineBounds = getJobDeadlineBounds(
    editingJob && editingJob.status !== 'draft' ? editingJob.createdAt : undefined,
  );
  const isExpiredEditingJob = Boolean(editingJob && isJobExpiredBySystem(editingJob));

  useEffect(() => {
    if (!isOpen) return;
    setIsMaximized(false);
    setConfirmDelete(false);
    setIsDeleting(false);
    const bounds = getJobDeadlineBounds(
      editingJob && editingJob.status !== 'draft' ? editingJob.createdAt : undefined,
    );
    if (editingJob) {
      const normalizedDeadline =
        editingJob.status === 'draft' &&
        (!editingJob.deadline ||
          editingJob.deadline < bounds.minDate ||
          editingJob.deadline > bounds.maxDate)
          ? bounds.maxDate
          : editingJob.deadline;
      setForm({
        title: editingJob.title,
        companyName: editingJob.companyName,
        category: editingJob.category,
        employmentType: editingJob.employmentType,
        workMode: editingJob.workMode,
        location: editingJob.location,
        salaryRange: editingJob.salaryRange,
        deadline: normalizedDeadline,
        summary: editingJob.summary,
        requirements: editingJob.requirements,
        applyUrl: editingJob.applyUrl,
        applyEmail: editingJob.applyEmail,
        applyWhatsapp: editingJob.applyWhatsapp,
        status: editingJob.status,
        isPublished: editingJob.isPublished,
        companyId: editingJob.companyId ?? defaultCompanyId,
        companyLogoUrl: editingJob.companyLogoUrl ?? defaultCompanyLogoUrl,
      });
    } else {
      setForm({
        ...DEFAULT_FORM,
        deadline: bounds.maxDate,
        companyName: defaultCompanyName ?? '',
        companyId: defaultCompanyId,
        companyLogoUrl: defaultCompanyLogoUrl,
      });
    }
    setError(null);
  }, [isOpen, editingJob, defaultCompanyId, defaultCompanyName, defaultCompanyLogoUrl]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned: JobVacancyFormInput = {
      title: form.title.trim(),
      companyName: form.companyName.trim(),
      category: form.category,
      employmentType: form.employmentType,
      workMode: form.workMode,
      location: form.location.trim(),
      salaryRange: form.salaryRange.trim(),
      deadline: form.deadline.trim(),
      summary: form.summary.trim(),
      requirements: form.requirements.trim(),
      applyUrl: form.applyUrl.trim(),
      applyEmail: form.applyEmail.trim(),
      applyWhatsapp: form.applyWhatsapp.trim(),
      status: form.status,
      isPublished: form.isPublished,
      companyId: form.companyId ?? defaultCompanyId ?? '',
      companyLogoUrl: form.companyLogoUrl ?? defaultCompanyLogoUrl ?? '',
    };

    if (isExpiredEditingJob && cleaned.status === 'aktif') {
      setError(
        'Lowongan ini sudah kadaluwarsa setelah 30 hari tayang dan tidak dapat dilanjutkan lagi. Gunakan tombol Salin untuk membuat lowongan baru.',
      );
      return;
    }

    const validationError = validateJobVacancyInput(cleaned, deadlineBounds);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    try {
      await onSubmit(cleaned, editingJob?.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan lowongan kerja.');
    }
  };

  const handleConfirmDelete = async () => {
    if (!editingJob || !onDelete) return;
    setIsDeleting(true);
    setError(null);
    try {
      await onDelete(editingJob.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus lowongan kerja.');
    } finally {
      setIsDeleting(false);
      setConfirmDelete(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="job-form-modal-title"
      className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 print:hidden ${
        isMaximized ? 'p-0' : 'p-4'
      }`}
    >
      <div
        className={`bg-white flex flex-col overflow-hidden transition-all duration-150 ${
          isMaximized
            ? 'w-screen h-screen max-w-none max-h-none rounded-none border-0 shadow-none'
            : 'w-full max-w-2xl max-h-[90vh] rounded-2xl border border-slate-200 shadow-xl'
        }`}
      >
        <div className="sticky top-0 z-10 px-6 py-4 bg-white border-b border-slate-200 shrink-0">
          <div
            className={`${
              isMaximized ? 'max-w-5xl mx-auto' : ''
            } flex items-center justify-between gap-4`}
          >
            <div>
              <h3 id="job-form-modal-title" className="text-lg font-bold text-slate-900">
                {editingJob ? 'Ubah Lowongan Kerja' : 'Posting Lowongan Kerja Baru'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Informasi berstatus Aktif &amp; Tayang Publik langsung muncul di Job Portal website.
              </p>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setIsMaximized(false)}
                disabled={!isMaximized}
                title="Minimize (ukuran popup)"
                aria-label="Minimize ke ukuran popup"
                className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#083F70]/30 ${
                  !isMaximized
                    ? 'text-[#083F70] bg-sky-50 cursor-default'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer'
                }`}
              >
                <Minimize2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setIsMaximized(true)}
                disabled={isMaximized}
                title="Maximize (tampilan layar penuh)"
                aria-label="Maximize ke tampilan layar penuh"
                className={`w-9 h-9 rounded-lg flex items-center justify-center transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#083F70]/30 ${
                  isMaximized
                    ? 'text-[#083F70] bg-sky-50 cursor-default'
                    : 'text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer'
                }`}
              >
                <Maximize2 className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onClose}
                title="Tutup form lowongan"
                aria-label="Tutup form lowongan"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:text-slate-800 hover:bg-slate-100 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-[#083F70]/30"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className={`${isMaximized ? 'max-w-5xl mx-auto px-6 py-6 sm:px-8 sm:py-8' : 'p-6'} space-y-4`}
          >
          {isExpiredEditingJob && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900">
              <strong>Lowongan Kadaluwarsa (H+1 setelah 30 hari tayang):</strong> Info loker ini
              sudah berakhir otomatis dan tidak dapat diajukan lanjutkan sebagai loker aktif.
              Gunakan tombol <strong>Salin</strong> untuk memposting ulang dengan periode baru.
            </div>
          )}
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="job-title" className="block text-xs font-semibold text-slate-700 mb-1">
                Judul Posisi / Lowongan *
              </label>
              <input
                id="job-title"
                type="text"
                required
                value={form.title}
                onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                placeholder="Contoh: HR Generalist Specialist"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
              />
            </div>

            <div>
              <label htmlFor="job-company" className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Perusahaan *
              </label>
              <input
                id="job-company"
                type="text"
                required
                value={form.companyName}
                onChange={(e) => setForm((p) => ({ ...p, companyName: e.target.value }))}
                placeholder="Contoh: PT Maju Bersama"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="job-category" className="block text-xs font-semibold text-slate-700 mb-1">
                Bidang / Kategori
              </label>
              <select
                id="job-category"
                value={form.category}
                onChange={(e) => setForm((p) => ({ ...p, category: e.target.value as JobCategory }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
              >
                {(Object.keys(JOB_CATEGORY_LABELS) as JobCategory[]).map((key) => (
                  <option key={key} value={key}>
                    {JOB_CATEGORY_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="job-type" className="block text-xs font-semibold text-slate-700 mb-1">
                Tipe Kontrak
              </label>
              <select
                id="job-type"
                value={form.employmentType}
                onChange={(e) =>
                  setForm((p) => ({ ...p, employmentType: e.target.value as JobEmploymentType }))
                }
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
              >
                {(Object.keys(JOB_TYPE_LABELS) as JobEmploymentType[]).map((key) => (
                  <option key={key} value={key}>
                    {JOB_TYPE_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="job-workmode" className="block text-xs font-semibold text-slate-700 mb-1">
                Sistem Kerja
              </label>
              <select
                id="job-workmode"
                value={form.workMode}
                onChange={(e) => setForm((p) => ({ ...p, workMode: e.target.value as JobWorkMode }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
              >
                {(Object.keys(JOB_WORK_MODE_LABELS) as JobWorkMode[]).map((key) => (
                  <option key={key} value={key}>
                    {JOB_WORK_MODE_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="job-location" className="block text-xs font-semibold text-slate-700 mb-1">
                Lokasi Kerja *
              </label>
              <input
                id="job-location"
                type="text"
                required
                value={form.location}
                onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
                placeholder="Jakarta Selatan / Remote"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
              />
            </div>

            <div>
              <label htmlFor="job-salary" className="block text-xs font-semibold text-slate-700 mb-1">
                Rentang Gaji (Opsional)
              </label>
              <input
                id="job-salary"
                type="text"
                value={form.salaryRange}
                onChange={(e) => setForm((p) => ({ ...p, salaryRange: e.target.value }))}
                placeholder="Rp 7–10 Jt / bln"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
              />
            </div>

            <div>
              <label htmlFor="job-deadline" className="block text-xs font-semibold text-slate-700 mb-1">
                Batas Akhir Lamaran *
              </label>
              <input
                id="job-deadline"
                type="date"
                required
                min={deadlineBounds.minDate}
                max={deadlineBounds.maxDate}
                value={form.deadline}
                onChange={(e) => setForm((p) => ({ ...p, deadline: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
              />
              <p className="mt-1 text-[11px] text-slate-500">
                Maksimal H+{MAX_JOB_DEADLINE_DAYS} ({formatJobDeadlineId(deadlineBounds.minDate)} –{' '}
                {formatJobDeadlineId(deadlineBounds.maxDate)}). Tanggal setelah hari ke-{MAX_JOB_DEADLINE_DAYS} tidak dapat dipilih.
              </p>
            </div>
          </div>

          <div>
            <label htmlFor="job-summary" className="block text-xs font-semibold text-slate-700 mb-1">
              Ringkasan &amp; Tanggung Jawab Utama *
            </label>
            <textarea
              id="job-summary"
              required
              rows={3}
              value={form.summary}
              onChange={(e) => setForm((p) => ({ ...p, summary: e.target.value }))}
              placeholder="Jelaskan peran utama dan lingkup pekerjaan posisi ini..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
            />
          </div>

          <div>
            <label htmlFor="job-req" className="block text-xs font-semibold text-slate-700 mb-1">
              Kualifikasi Utama (1 poin per baris)
            </label>
            <textarea
              id="job-req"
              rows={4}
              value={form.requirements}
              onChange={(e) => setForm((p) => ({ ...p, requirements: e.target.value }))}
              placeholder={'Minimal S1 bidang terkait\nPengalaman 2 tahun di posisi serupa\nKomunikatif dan teliti'}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
            />
          </div>

          <div className="pt-2 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-800 mb-3">
              Kanal Lamaran (Isi minimal satu)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="job-url" className="block text-xs text-slate-600 mb-1">
                  Link Lamaran (https://)
                </label>
                <input
                  id="job-url"
                  type="url"
                  value={form.applyUrl}
                  onChange={(e) => setForm((p) => ({ ...p, applyUrl: e.target.value }))}
                  placeholder="https://forms.gle/..."
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                />
              </div>

              <div>
                <label htmlFor="job-email" className="block text-xs text-slate-600 mb-1">
                  Email HR
                </label>
                <input
                  id="job-email"
                  type="email"
                  value={form.applyEmail}
                  onChange={(e) => setForm((p) => ({ ...p, applyEmail: e.target.value }))}
                  placeholder="hr@perusahaan.co.id"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                />
              </div>

              <div>
                <label htmlFor="job-wa" className="block text-xs text-slate-600 mb-1">
                  WhatsApp HR
                </label>
                <input
                  id="job-wa"
                  type="tel"
                  value={form.applyWhatsapp}
                  onChange={(e) => setForm((p) => ({ ...p, applyWhatsapp: e.target.value }))}
                  placeholder="081235804004"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg tabular-nums focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4">
              <div>
                <label htmlFor="job-status" className="text-xs font-semibold text-slate-700 mr-2">
                  Status:
                </label>
                <select
                  id="job-status"
                  value={form.status}
                  onChange={(e) => setForm((p) => ({ ...p, status: e.target.value as JobStatus }))}
                  className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white"
                >
                  {(['aktif', 'draft', 'ditutup'] as JobStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {JOB_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isPublished}
                  onChange={(e) => setForm((p) => ({ ...p, isPublished: e.target.checked }))}
                  className="w-4 h-4 accent-[#083F70]"
                />
                Tayangkan ke Website Publik
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {editingJob && onDelete && canDelete && (
                confirmDelete ? (
                  <div className="inline-flex items-center gap-1.5 bg-red-50 border border-red-200 rounded-lg px-2 py-1">
                    <span className="text-[11px] font-semibold text-red-700 px-1">Hapus loker?</span>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => void handleConfirmDelete()}
                      className="px-2.5 py-1 text-xs font-semibold text-white bg-red-600 rounded-md hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                    >
                      {isDeleting ? 'Menghapus...' : 'Ya, Hapus'}
                    </button>
                    <button
                      type="button"
                      disabled={isDeleting}
                      onClick={() => setConfirmDelete(false)}
                      className="px-2 py-1 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Tidak
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={isSaving || isDeleting}
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-60 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                )
              )}
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSaving || isDeleting}
                className="px-5 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
              >
                {isSaving ? 'Menyimpan...' : editingJob ? 'Simpan Perubahan' : 'Posting Lowongan'}
              </button>
            </div>
          </div>
          </form>
        </div>
      </div>
    </div>
  );
}
