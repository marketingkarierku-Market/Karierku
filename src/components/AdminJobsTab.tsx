import { useMemo, useState } from 'react';
import {
  Check,
  Database,
  Download,
  Edit3,
  ExternalLink,
  LayoutGrid,
  List,
  Plus,
  Share2,
  Trash2,
  Users,
} from 'lucide-react';
import {
  JOB_CATEGORY_LABELS,
  JOB_STATUS_LABELS,
  JOB_TYPE_LABELS,
  JOB_WORK_MODE_LABELS,
  buildJobBroadcastText,
  exportJobVacanciesCsv,
  formatDateToLocalIso,
  formatJobDeadlineId,
  formatNumberId,
  isJobExpiredBySystem,
  type JobApplicationRecord,
  type JobStatus,
  type JobVacancyRecord,
} from '../types/karierku';

interface AdminJobsTabProps {
  jobs: JobVacancyRecord[];
  applications?: JobApplicationRecord[];
  jobsLoading: boolean;
  isUsingPreviewJobs: boolean;
  canWrite: boolean;
  isSeedingJobs: boolean;
  onSeedBaselineJobs: () => Promise<void>;
  onOpenCreateJob: () => void;
  onOpenEditJob: (job: JobVacancyRecord) => void;
  onToggleJobPublish: (job: JobVacancyRecord) => Promise<void>;
  onUpdateJobStatus: (job: JobVacancyRecord, status: JobStatus) => Promise<void>;
  onDeleteJob: (job: JobVacancyRecord) => Promise<void>;
  onViewPublicPortal: () => void;
  onManageCandidates?: (jobTitle: string) => void;
  onNotify: (msg: string) => void;
}

export function AdminJobsTab({
  jobs,
  applications = [],
  jobsLoading,
  isUsingPreviewJobs,
  canWrite,
  isSeedingJobs,
  onSeedBaselineJobs,
  onOpenCreateJob,
  onOpenEditJob,
  onToggleJobPublish,
  onUpdateJobStatus,
  onDeleteJob,
  onViewPublicPortal,
  onManageCandidates,
  onNotify,
}: AdminJobsTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<JobStatus | 'all'>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const applicantStatsByJob = useMemo(() => {
    const map = new Map<
      string,
      { total: number; baru: number; direview: number; diterima: number }
    >();
    applications.forEach((app) => {
      const key = app.jobTitle.trim().toLowerCase();
      const curr = map.get(key) ?? { total: 0, baru: 0, direview: 0, diterima: 0 };
      curr.total += 1;
      if (app.status === 'baru') curr.baru += 1;
      else if (app.status === 'diterima') curr.diterima += 1;
      else if (app.status !== 'ditolak') curr.direview += 1;
      map.set(key, curr);
    });
    return map;
  }, [applications]);

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((job) => {
      if (statusFilter !== 'all' && job.status !== statusFilter) return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.companyName.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q) ||
        JOB_CATEGORY_LABELS[job.category].toLowerCase().includes(q)
      );
    });
  }, [jobs, search, statusFilter]);

  const livePublicCount = useMemo(
    () => jobs.filter((j) => j.isPublished && j.status === 'aktif').length,
    [jobs],
  );
  const draftCount = useMemo(
    () => jobs.filter((j) => j.status === 'draft' || !j.isPublished).length,
    [jobs],
  );
  const closedCount = useMemo(
    () => jobs.filter((j) => j.status === 'ditutup').length,
    [jobs],
  );
  const previewCount = useMemo(
    () => jobs.filter((j) => j.isPreviewOnly).length,
    [jobs],
  );
  const savedCount = jobs.length - previewCount;

  const handleCopyBroadcast = async (job: JobVacancyRecord) => {
    try {
      await navigator.clipboard.writeText(buildJobBroadcastText(job));
      setCopiedId(job.id);
      onNotify(`Teks siar loker "${job.title}" berhasil disalin.`);
      window.setTimeout(() => {
        setCopiedId((curr) => (curr === job.id ? null : curr));
      }, 2400);
    } catch {
      onNotify('Gagal menyalin teks siar secara otomatis.');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Job Portal &amp; Lowongan Kerja
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Posting lowongan terbaru dari perusahaan mitra atau tim Karierku agar langsung tayang ke
            menu <strong className="text-slate-800">Job Portal</strong> website publik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onViewPublicPortal}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Pratinjau Publik
          </button>

          <button
            type="button"
            onClick={() => exportJobVacanciesCsv(filteredJobs)}
            disabled={filteredJobs.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Ekspor CSV
          </button>

          {canWrite && (isUsingPreviewJobs || previewCount > 0) && (
            <button
              type="button"
              disabled={isSeedingJobs}
              onClick={() => void onSeedBaselineJobs()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Database className="w-3.5 h-3.5" />
              {isSeedingJobs ? 'Menyimpan...' : `Impor ${previewCount || 6} Loker Contoh`}
            </button>
          )}

          {canWrite && (
            <button
              type="button"
              onClick={onOpenCreateJob}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Posting Lowongan
            </button>
          )}
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Total Lowongan</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatNumberId(jobs.length)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {isUsingPreviewJobs
              ? 'Data pratinjau awal'
              : previewCount > 0
                ? `${formatNumberId(savedCount)} tersimpan · ${formatNumberId(previewCount)} contoh`
                : 'Tersimpan di Firestore'}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Tayang di Publik</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {formatNumberId(livePublicCount)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Status aktif &amp; dipublikasikan</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Draft / Disembunyikan</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatNumberId(draftCount)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Belum tampil ke pengunjung</p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Ditutup</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-600">
            {formatNumberId(closedCount)}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Arsip rekrutmen selesai</p>
        </div>
      </div>

      {/* Filters & View Switch */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari judul posisi, perusahaan, kota, atau kategori..."
          className="flex-1 min-w-[220px] px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
        />
        <select
          aria-label="Filter status lowongan"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as JobStatus | 'all')}
          className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg"
        >
          <option value="all">Semua Status</option>
          {(['aktif', 'draft', 'ditutup'] as JobStatus[]).map((st) => (
            <option key={st} value={st}>
              {JOB_STATUS_LABELS[st]}
            </option>
          ))}
        </select>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('cards')}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              viewMode === 'cards' ? 'bg-white text-[#083F70] shadow-xs' : 'text-slate-600'
            }`}
            aria-label="Tampilan kartu"
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Kartu
          </button>
          <button
            type="button"
            onClick={() => setViewMode('table')}
            className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
              viewMode === 'table' ? 'bg-white text-[#083F70] shadow-xs' : 'text-slate-600'
            }`}
            aria-label="Tampilan tabel"
          >
            <List className="w-3.5 h-3.5" />
            Tabel
          </button>
        </div>
      </div>

      {/* Cards or Data Table */}
      {jobsLoading ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-sm text-slate-500">
          Memuat data lowongan kerja...
        </div>
      ) : filteredJobs.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-8 text-center space-y-3">
          <p className="text-sm text-slate-600">
            Belum ada lowongan kerja yang sesuai filter saat ini.
          </p>
          {canWrite && (
            <button
              type="button"
              onClick={onOpenCreateJob}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Posting Lowongan Pertama
            </button>
          )}
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredJobs.map((job) => {
            const stats = applicantStatsByJob.get(job.title.trim().toLowerCase()) ?? {
              total: 0,
              baru: 0,
              direview: 0,
              diterima: 0,
            };
            return (
              <article
                key={job.id}
                className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-base font-bold text-slate-900 truncate">{job.title}</h3>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {job.companyName} · {JOB_TYPE_LABELS[job.employmentType]} · {job.location}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                        {JOB_CATEGORY_LABELS[job.category]} · s/d {formatJobDeadlineId(job.deadline)}
                      </p>
                    </div>
                    <span
                      className={`text-xs font-semibold shrink-0 whitespace-nowrap ${
                        isJobExpiredBySystem(job, formatDateToLocalIso(new Date()))
                          ? 'text-red-600'
                          : job.isPublished && job.status === 'aktif'
                            ? 'text-emerald-700'
                            : 'text-slate-500'
                      }`}
                    >
                      {isJobExpiredBySystem(job, formatDateToLocalIso(new Date()))
                        ? 'Kadaluwarsa'
                        : job.isPublished && job.status === 'aktif'
                          ? 'Aktif'
                          : JOB_STATUS_LABELS[job.status]}
                    </span>
                  </div>

                  {/* 4 per-job applicant stat boxes */}
                  <div className="mt-4 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                    <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-lg">
                      <p className="text-[10px] font-medium text-slate-500">Total Pelamar</p>
                      <p className="mt-0.5 text-lg font-bold font-mono tabular-nums text-slate-900">
                        {stats.total}
                      </p>
                    </div>
                    <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-lg">
                      <p className="text-[10px] font-medium text-slate-500">Menunggu</p>
                      <p className="mt-0.5 text-lg font-bold font-mono tabular-nums text-amber-700">
                        {stats.baru}
                      </p>
                    </div>
                    <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-lg">
                      <p className="text-[10px] font-medium text-slate-500">Direview</p>
                      <p className="mt-0.5 text-lg font-bold font-mono tabular-nums text-[#083F70]">
                        {stats.direview}
                      </p>
                    </div>
                    <div className="p-2.5 bg-slate-50 border border-slate-100 rounded-lg">
                      <p className="text-[10px] font-medium text-slate-500">Diterima</p>
                      <p className="mt-0.5 text-lg font-bold font-mono tabular-nums text-emerald-700">
                        {stats.diterima}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2">
                    {onManageCandidates && (
                      <button
                        type="button"
                        onClick={() => onManageCandidates(job.title)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer whitespace-nowrap"
                      >
                        <Users className="w-3.5 h-3.5" />
                        Kelola Kandidat
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopyBroadcast(job)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200 cursor-pointer whitespace-nowrap"
                    >
                      {copiedId === job.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          Disalin
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3.5 h-3.5" />
                          Siarkan
                        </>
                      )}
                    </button>
                  </div>

                  {canWrite && !job.isPreviewOnly && (
                    <div className="inline-flex items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => void onToggleJobPublish(job)}
                        className="font-semibold text-slate-600 hover:text-[#083F70] cursor-pointer"
                      >
                        {job.isPublished ? 'Sembunyikan' : 'Tayangkan'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onOpenEditJob(job)}
                        className="font-semibold text-[#083F70] hover:underline cursor-pointer"
                      >
                        Ubah
                      </button>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[960px] text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-5">Posisi &amp; Perusahaan</th>
                  <th className="py-3 px-4">Kategori &amp; Format</th>
                  <th className="py-3 px-4">Lokasi &amp; Batas</th>
                  <th className="py-3 px-4 text-right">Pelamar</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Publikasi</th>
                  <th className="py-3 px-5 text-right">Aksi &amp; Siar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredJobs.map((job) => {
                  const stats = applicantStatsByJob.get(job.title.trim().toLowerCase()) ?? {
                    total: 0,
                    baru: 0,
                    direview: 0,
                    diterima: 0,
                  };
                  return (
                    <tr key={job.id} className="hover:bg-slate-50/70 align-top">
                      <td className="py-3 px-5">
                        <p className="font-semibold text-slate-900">{job.title}</p>
                        <p className="text-slate-500 mt-0.5">
                          {job.companyName}
                          {job.isPreviewOnly ? ' · Pratinjau' : ''}
                        </p>
                        {job.salaryRange && (
                          <p className="font-mono text-[11px] text-slate-600 mt-0.5 tabular-nums">
                            {job.salaryRange}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        <p className="font-medium">{JOB_CATEGORY_LABELS[job.category]}</p>
                        <p className="text-slate-500 mt-0.5">
                          {JOB_TYPE_LABELS[job.employmentType]} · {JOB_WORK_MODE_LABELS[job.workMode]}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                        <p>{job.location}</p>
                        <p className="text-slate-500 mt-0.5 tabular-nums">
                          s/d {formatJobDeadlineId(job.deadline)}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        {onManageCandidates ? (
                          <button
                            type="button"
                            onClick={() => onManageCandidates(job.title)}
                            className="font-semibold text-[#083F70] hover:underline cursor-pointer"
                          >
                            {stats.total} pelamar
                          </button>
                        ) : (
                          <span>{stats.total}</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {canWrite && !job.isPreviewOnly ? (
                          <select
                            aria-label={`Ubah status ${job.title}`}
                            value={job.status}
                            onChange={(e) =>
                              void onUpdateJobStatus(job, e.target.value as JobStatus)
                            }
                            className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white text-slate-800"
                          >
                            {(['aktif', 'draft', 'ditutup'] as JobStatus[]).map((st) => (
                              <option key={st} value={st}>
                                {JOB_STATUS_LABELS[st]}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-slate-700">{JOB_STATUS_LABELS[job.status]}</span>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        {canWrite && !job.isPreviewOnly ? (
                          <button
                            type="button"
                            onClick={() => void onToggleJobPublish(job)}
                            className={`px-2.5 py-1 text-xs font-semibold rounded-md border cursor-pointer transition-colors whitespace-nowrap ${
                              job.isPublished && job.status === 'aktif'
                                ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                                : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                            }`}
                          >
                            {job.isPublished ? 'Tayang' : 'Disembunyikan'}
                          </button>
                        ) : (
                          <span className="text-slate-600">
                            {job.isPublished ? 'Tayang' : 'Disembunyikan'}
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => void handleCopyBroadcast(job)}
                            title="Salin teks siar WhatsApp / Media Sosial"
                            className="inline-flex items-center gap-1 text-slate-600 hover:text-[#083F70] font-semibold cursor-pointer"
                          >
                            {copiedId === job.id ? (
                              <>
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                                <span className="text-emerald-700">Disalin</span>
                              </>
                            ) : (
                              <>
                                <Share2 className="w-3.5 h-3.5" />
                                Siarkan
                              </>
                            )}
                          </button>

                          {canWrite && !job.isPreviewOnly && (
                            <>
                              <button
                                type="button"
                                onClick={() => onOpenEditJob(job)}
                                className="inline-flex items-center gap-1 text-[#083F70] font-semibold hover:underline cursor-pointer"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                Ubah
                              </button>

                              {confirmDeleteId === job.id ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void onDeleteJob(job);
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
                                  onClick={() => setConfirmDeleteId(job.id)}
                                  className="text-slate-400 hover:text-red-600 cursor-pointer"
                                  aria-label={`Hapus ${job.title}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
