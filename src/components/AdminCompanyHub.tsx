import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  Briefcase,
  Building2,
  CheckCircle2,
  Clock,
  FileText,
  MessageSquare,
  Search,
  Send,
  ShieldCheck,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { CandidateFullProfileModal } from './CandidateFullProfileModal';
import { buildWhatsAppUrl } from './SocialLinks';
import {
  APPLICATION_STATUS_LABELS,
  COMPANY_PACKAGE_PRESETS,
  COMPANY_PACKAGE_QUOTAS,
  JOB_STATUS_LABELS,
  JOB_TYPE_LABELS,
  countQuotaUsedJobs,
  formatChatTimestampId,
  formatJobDeadlineId,
  formatRupiah,
  formatTimestampId,
  getCompanyInitials,
  getCompanyQuotaLimit,
  getPackagePresetByQuota,
  type CandidateProfileRecord,
  type CompanyMemberRecord,
  type CompanyQuotaRequestRecord,
  type CompanyQuotaRequestStatus,
  type CompanyRecord,
  type CompanyStatus,
  type CompanySupportMessageRecord,
  type EmployerUserRecord,
  type JobApplicationRecord,
  type JobVacancyRecord,
} from '../types/karierku';

function getTsSeconds(ts: unknown): number {
  if (!ts) return 0;
  if (ts instanceof Date) return ts.getTime() / 1000;
  if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
    return Number((ts as { seconds: number }).seconds);
  }
  return 0;
}

const STATUS_BADGE: Record<CompanyStatus, { label: string; cls: string }> = {
  active: { label: 'Aktif / Terverifikasi', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  pending: { label: 'Menunggu Verifikasi', cls: 'bg-amber-50 text-amber-800 border-amber-200' },
  suspended: { label: 'Ditangguhkan', cls: 'bg-red-50 text-red-700 border-red-200' },
};

// =========================================================================
// 0. PLATFORM -> PERUSAHAAN & KLIEN OVERVIEW
// =========================================================================

export function AdminCompanyOverviewTab({
  companies,
  jobs,
  applications,
  quotaRequests,
  supportMessages,
  employerUsers,
  onNavigate,
}: {
  companies: CompanyRecord[];
  jobs: JobVacancyRecord[];
  applications: JobApplicationRecord[];
  quotaRequests: CompanyQuotaRequestRecord[];
  supportMessages: CompanySupportMessageRecord[];
  employerUsers: EmployerUserRecord[];
  onNavigate: (
    tab:
      | 'companies'
      | 'company_jobs'
      | 'company_requests'
      | 'company_reports'
      | 'company_chat'
      | 'company_roles',
  ) => void;
}) {
  const stats = useMemo(() => {
    const active = companies.filter((c) => c.status === 'active').length;
    const pending = companies.filter((c) => c.status === 'pending').length;
    const limitFull = companies.filter((c) => {
      const count = countQuotaUsedJobs(jobs.filter((j) => j.companyId === c.id));
      return count >= getCompanyQuotaLimit(c);
    }).length;
    const pendingReqs = quotaRequests.filter((r) => r.status === 'pending').length;
    const unreadChats = supportMessages.filter(
      (m) => m.senderRole === 'company' && !m.isRead,
    ).length;
    const companyApps = applications.filter((a) => Boolean(a.companyId)).length;
    return { active, pending, limitFull, pendingReqs, unreadChats, companyApps };
  }, [companies, jobs, applications, quotaRequests, supportMessages]);

  const cards = [
    {
      label: 'Total Perusahaan',
      value: companies.length,
      sub: `${stats.active} aktif · ${stats.pending} menunggu verifikasi`,
      target: 'companies' as const,
      icon: Building2,
      accent: 'text-[#083F70] bg-sky-50',
    },
    {
      label: 'Limit/Kuota Posting Habis',
      value: stats.limitFull,
      sub: 'Perlu tindak lanjut penambahan kuota',
      target: 'company_reports' as const,
      icon: AlertTriangle,
      accent: stats.limitFull > 0 ? 'text-red-700 bg-red-50' : 'text-emerald-700 bg-emerald-50',
    },
    {
      label: 'Pengajuan Kuota',
      value: stats.pendingReqs,
      sub: 'Menunggu persetujuan Super Admin',
      target: 'company_requests' as const,
      icon: Clock,
      accent: stats.pendingReqs > 0 ? 'text-amber-800 bg-amber-50' : 'text-slate-600 bg-slate-100',
    },
    {
      label: 'Pesan Chat Masuk',
      value: stats.unreadChats,
      sub: 'Belum dibaca dari Perusahaan',
      target: 'company_chat' as const,
      icon: MessageSquare,
      accent: stats.unreadChats > 0 ? 'text-red-700 bg-red-50' : 'text-slate-600 bg-slate-100',
    },
    {
      label: 'Total CV Perusahaan',
      value: stats.companyApps,
      sub: `Dari ${jobs.filter((j) => Boolean(j.companyId)).length} loker mitra`,
      target: 'company_reports' as const,
      icon: FileText,
      accent: 'text-[#083F70] bg-sky-50',
    },
    {
      label: 'Akses Pengguna Aktif',
      value: employerUsers.length,
      sub: 'Akun login Portal Perusahaan',
      target: 'company_roles' as const,
      icon: Users,
      accent: 'text-emerald-700 bg-emerald-50',
    },
  ];

  const menuShortcuts = [
    {
      id: 'companies' as const,
      title: 'Perusahaan',
      desc: 'Kelola daftar perusahaan mitra, atur kuota job portal, dan lihat faktur.',
    },
    {
      id: 'company_jobs' as const,
      title: 'Informasi Loker',
      desc: 'Pantau jumlah lowongan aktif, draf, dan ditutup pada setiap perusahaan.',
    },
    {
      id: 'company_requests' as const,
      title: 'Pengajuan Kuota',
      desc: 'Tinjau, setujui, atau tolak pengajuan penambahan limit posting lowongan.',
    },
    {
      id: 'company_reports' as const,
      title: 'Laporan Perusahaan',
      desc: 'Pantau perusahaan aktif, habis kuota, jumlah pelamar, dan seluruh CV masuk.',
    },
    {
      id: 'company_chat' as const,
      title: 'Hubungi Kami (Chat)',
      desc: 'Real-time chat dua arah langsung dengan admin masing-masing perusahaan.',
    },
    {
      id: 'company_roles' as const,
      title: 'Role / Akses & Verifikasi',
      desc: 'Verifikasi perusahaan baru sebelum boleh posting loker & pantau akses tim.',
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          Ringkasan Perusahaan &amp; Klien
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Pusat kendali Super Admin untuk memantau seluruh perusahaan mitra Karierku, kuota posting
          lowongan, pengajuan, verifikasi akun, komunikasi real-time, dan seluruh CV masuk.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.target)}
              className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-[#083F70]/50 transition-colors cursor-pointer space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-600">{card.label}</span>
                <span className={`w-9 h-9 rounded-lg flex items-center justify-center ${card.accent}`}>
                  <Icon className="w-4 h-4" />
                </span>
              </div>
              <p className="text-3xl font-bold font-mono tabular-nums text-slate-900">
                {card.value}
              </p>
              <p className="text-xs text-slate-500">{card.sub}</p>
            </button>
          );
        })}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
        <h3 className="text-base font-bold text-slate-900">Akses Cepat Pengelolaan</h3>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {menuShortcuts.map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onNavigate(m.id)}
              className="text-left p-4 rounded-xl border border-slate-200 hover:border-[#083F70] hover:bg-slate-50 transition-colors cursor-pointer flex flex-col justify-between gap-2"
            >
              <div>
                <p className="text-sm font-bold text-slate-900">{m.title}</p>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">{m.desc}</p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#083F70]">
                Buka Menu <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// =========================================================================
// 2. INFORMASI LOKER (PER PERUSAHAAN)
// =========================================================================

export function AdminCompanyJobsTab({
  companies,
  jobs,
  applications,
}: {
  companies: CompanyRecord[];
  jobs: JobVacancyRecord[];
  applications: JobApplicationRecord[];
}) {
  const [selectedCompanyId, setSelectedCompanyId] = useState<string>('all');
  const [search, setSearch] = useState('');

  const companyById = useMemo(() => new Map(companies.map((c) => [c.id, c])), [companies]);

  const companyRows = useMemo(
    () =>
      companies.map((c) => {
        const list = jobs.filter((j) => j.companyId === c.id);
        const aktif = list.filter((j) => j.status === 'aktif').length;
        const draft = list.filter((j) => j.status === 'draft').length;
        const ditutup = list.filter((j) => j.status === 'ditutup').length;
        const quota = getCompanyQuotaLimit(c);
        return { company: c, total: list.length, aktif, draft, ditutup, quota };
      }),
    [companies, jobs],
  );

  const filteredJobs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return jobs.filter((j) => {
      if (selectedCompanyId === 'internal' && j.companyId) return false;
      if (selectedCompanyId !== 'all' && selectedCompanyId !== 'internal' && j.companyId !== selectedCompanyId) {
        return false;
      }
      if (!q) return true;
      return (
        j.title.toLowerCase().includes(q) ||
        j.companyName.toLowerCase().includes(q) ||
        j.location.toLowerCase().includes(q)
      );
    });
  }, [jobs, selectedCompanyId, search]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Informasi Loker per Perusahaan</h2>
        <p className="text-xs text-slate-600 mt-1">
          Pantau jumlah lowongan yang sudah diposting masing-masing perusahaan dibandingkan batas
          kuota job portal mereka.
        </p>
      </div>

      {/* Per-company summary cards */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
              <th className="py-3 px-4">Perusahaan</th>
              <th className="py-3 px-4 text-center">Aktif</th>
              <th className="py-3 px-4 text-center">Draf</th>
              <th className="py-3 px-4 text-center">Ditutup</th>
              <th className="py-3 px-4 text-center">Total / Kuota</th>
              <th className="py-3 px-4 text-right">Filter</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {companyRows.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-8 text-center text-slate-500">
                  Belum ada perusahaan terdaftar.
                </td>
              </tr>
            ) : (
              companyRows.map(({ company, total, aktif, draft, ditutup, quota }) => {
                const full = quota > 0 && total >= quota;
                return (
                  <tr key={company.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4 font-semibold text-slate-900">{company.name}</td>
                    <td className="py-3 px-4 text-center font-mono text-emerald-700 font-semibold">{aktif}</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-600">{draft}</td>
                    <td className="py-3 px-4 text-center font-mono text-slate-500">{ditutup}</td>
                    <td className="py-3 px-4 text-center font-mono">
                      <span className={full ? 'text-red-600 font-bold' : 'text-[#083F70] font-semibold'}>
                        {total} / {quota}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => setSelectedCompanyId(company.id)}
                        className="text-[#083F70] font-semibold hover:underline cursor-pointer"
                      >
                        Lihat Loker
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Filters & Job Table */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari judul posisi, nama perusahaan, atau lokasi..."
            className="w-full h-10 pl-9 pr-3 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <select
          value={selectedCompanyId}
          onChange={(e) => setSelectedCompanyId(e.target.value)}
          className="h-10 px-3 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="all">Semua Perusahaan ({jobs.length})</option>
          <option value="internal">Internal Karierku Admin</option>
          {companies.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
              <th className="py-3 px-4">Posisi Lowongan</th>
              <th className="py-3 px-4">Perusahaan</th>
              <th className="py-3 px-4">Lokasi &amp; Tipe</th>
              <th className="py-3 px-4">Pelamar</th>
              <th className="py-3 px-4">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {filteredJobs.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-500">
                  Tidak ada lowongan pada filter ini.
                </td>
              </tr>
            ) : (
              filteredJobs.map((job) => {
                const count = applications.filter(
                  (a) => a.jobId === job.id || a.jobTitle === job.title,
                ).length;
                const comp = job.companyId ? companyById.get(job.companyId) : null;
                return (
                  <tr key={job.id} className="hover:bg-slate-50/60">
                    <td className="py-3 px-4">
                      <p className="font-bold text-slate-900">{job.title}</p>
                      <p className="text-[11px] text-slate-500">
                        Batas: {formatJobDeadlineId(job.deadline)}
                      </p>
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-800">{comp?.name || job.companyName}</p>
                      {!job.companyId && (
                        <span className="text-[10px] text-slate-500">Admin Web Karierku</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-slate-600">
                      {job.location} · {JOB_TYPE_LABELS[job.employmentType]}
                    </td>
                    <td className="py-3 px-4 font-mono font-bold text-[#083F70]">{count} CV</td>
                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded bg-sky-50 text-[#083F70] font-semibold">
                        {JOB_STATUS_LABELS[job.status]}
                      </span>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// =========================================================================
// 3. PENGAJUAN (LIMIT / KUOTA POSTING JOB)
// =========================================================================

export function AdminCompanyRequestsTab({
  requests,
  isSuperAdmin,
  onReviewRequest,
}: {
  requests: CompanyQuotaRequestRecord[];
  isSuperAdmin: boolean;
  onReviewRequest: (
    req: CompanyQuotaRequestRecord,
    status: Exclude<CompanyQuotaRequestStatus, 'pending'>,
    adminNote: string,
    approvedLimit?: number,
  ) => Promise<void>;
}) {
  const [statusFilter, setStatusFilter] = useState<CompanyQuotaRequestStatus | 'all'>('all');
  const [activeReq, setActiveReq] = useState<CompanyQuotaRequestRecord | null>(null);
  const [limitDraft, setLimitDraft] = useState('10');
  const [noteDraft, setNoteDraft] = useState('');
  const [busy, setBusy] = useState(false);

  const sorted = useMemo(
    () =>
      [...requests]
        .filter((r) => (statusFilter === 'all' ? true : r.status === statusFilter))
        .sort((a, b) => getTsSeconds(b.createdAt) - getTsSeconds(a.createdAt)),
    [requests, statusFilter],
  );

  const handleAction = async (status: 'approved' | 'rejected') => {
    if (!activeReq) return;
    setBusy(true);
    try {
      await onReviewRequest(
        activeReq,
        status,
        noteDraft,
        status === 'approved' ? Number(limitDraft) || activeReq.requestedLimit : undefined,
      );
      setActiveReq(null);
      setNoteDraft('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Pengajuan Limit &amp; Kuota Posting</h2>
          <p className="text-xs text-slate-600 mt-1">
            Tinjau permintaan penambahan kuota lowongan dari perusahaan. Saat disetujui, kuota
            perusahaan akan diperbarui secara otomatis.
          </p>
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as CompanyQuotaRequestStatus | 'all')}
          className="h-9 px-3 text-xs border border-slate-300 rounded-lg bg-white"
        >
          <option value="all">Semua ({requests.length})</option>
          <option value="pending">
            Menunggu ({requests.filter((r) => r.status === 'pending').length})
          </option>
          <option value="approved">Disetujui</option>
          <option value="rejected">Ditolak</option>
        </select>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        {sorted.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Belum ada pengajuan penambahan kuota dari perusahaan.
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
                <th className="py-3 px-4">Perusahaan</th>
                <th className="py-3 px-4">Kuota</th>
                <th className="py-3 px-4">Alasan Pengajuan</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {sorted.map((req) => (
                <tr key={req.id} className="hover:bg-slate-50/60">
                  <td className="py-3.5 px-4">
                    <p className="font-bold text-slate-900">{req.companyName}</p>
                    <p className="text-slate-500">Oleh: {req.requestedByName}</p>
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    {(() => {
                      const preset = getPackagePresetByQuota(
                        req.requestedPackageQuota || req.addedQuota || 0,
                      );
                      return (
                        <div className="space-y-0.5">
                          <p className="font-mono">
                            {req.addedQuota ? (
                              <>
                                {req.currentLimit} +{' '}
                                <span className="font-bold text-emerald-700">{req.addedQuota}</span> →{' '}
                                <strong className="text-[#083F70]">{req.requestedLimit}</strong> loker
                              </>
                            ) : (
                              <>
                                {req.currentLimit} →{' '}
                                <strong className="text-[#083F70]">{req.requestedLimit}</strong> loker
                              </>
                            )}
                          </p>
                          {preset && (
                            <p className="text-[11px] text-slate-600">
                              Paket {preset.quotaLimit}{preset.priceIdr === 0 ? ' (Trial)' : ''} ·{' '}
                              {preset.duration} ·{' '}
                              {preset.priceIdr === 0 ? 'Free / Gratis' : formatRupiah(preset.priceIdr)}
                            </p>
                          )}
                        </div>
                      );
                    })()}
                  </td>
                  <td className="py-3.5 px-4 max-w-xs text-slate-700">
                    <p>{req.reason}</p>
                    {req.adminNote && (
                      <p className="text-[11px] text-slate-500 mt-1">
                        Catatan Admin: {req.adminNote}
                      </p>
                    )}
                  </td>
                  <td className="py-3.5 px-4">
                    <span
                      className={`px-2 py-0.5 font-semibold rounded border ${
                        req.status === 'approved'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : req.status === 'rejected'
                            ? 'bg-red-50 text-red-700 border-red-200'
                            : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {req.status === 'approved'
                        ? 'Disetujui'
                        : req.status === 'rejected'
                          ? 'Ditolak'
                          : 'Menunggu'}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    {req.status === 'pending' && isSuperAdmin ? (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveReq(req);
                          setLimitDraft(String(req.requestedLimit));
                          setNoteDraft('');
                        }}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#083F70] text-white rounded-lg hover:bg-[#062E54] cursor-pointer"
                      >
                        Tinjau
                      </button>
                    ) : (
                      <span className="text-slate-400">
                        {req.reviewedBy || '—'}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {activeReq && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setActiveReq(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Tinjau Pengajuan Kuota</h3>
              <button
                type="button"
                onClick={() => setActiveReq(null)}
                className="p-1 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3.5 bg-slate-50 rounded-xl text-xs space-y-1.5 border border-slate-200">
              <p className="font-bold text-slate-900">{activeReq.companyName}</p>
              {(() => {
                const addAmt = activeReq.addedQuota;
                const preset = getPackagePresetByQuota(
                  activeReq.requestedPackageQuota || addAmt || 0,
                );
                return (
                  <>
                    <p className="text-slate-600">
                      {addAmt ? (
                        <>
                          Kuota saat ini <strong>{activeReq.currentLimit}</strong> + Paket baru{' '}
                          <strong className="text-emerald-700">+{addAmt}</strong> → Total akumulasi:{' '}
                          <strong className="text-[#083F70]">{activeReq.requestedLimit}</strong> loker
                        </>
                      ) : (
                        <>
                          Kuota saat ini: <strong>{activeReq.currentLimit}</strong> → Diajukan:{' '}
                          <strong>{activeReq.requestedLimit}</strong> loker
                        </>
                      )}
                    </p>
                    {preset && (
                      <p className="text-[11px] text-[#083F70] font-medium">
                        Paket Baru: {preset.quotaLimit} Kuota ({preset.duration} ·{' '}
                        {preset.priceIdr === 0 ? 'Free / Gratis (Rp 0)' : formatRupiah(preset.priceIdr)}) —{' '}
                        {preset.benefit}
                      </p>
                    )}
                    <p className="text-[11px] text-slate-500">
                      Durasi kontrak mengikuti paket terbaru (maksimal 1 tahun sejak persetujuan).
                    </p>
                  </>
                );
              })()}
              <p className="text-slate-700 pt-1">&ldquo;{activeReq.reason}&rdquo;</p>
            </div>
            <div className="space-y-1.5">
              <label className="block text-xs font-semibold text-slate-700">
                Paket yang Disetujui (Total Limit Terhitung Otomatis)
              </label>
              <select
                value={limitDraft}
                onChange={(e) => setLimitDraft(e.target.value)}
                className="w-full px-3 py-2 text-xs font-semibold border border-slate-300 rounded-lg bg-white text-slate-900"
              >
                <option value={String(activeReq.requestedLimit)}>
                  Sesuai Pengajuan: Total {activeReq.requestedLimit} loker
                </option>
                {COMPANY_PACKAGE_QUOTAS.map((q) => {
                  const p = COMPANY_PACKAGE_PRESETS[q];
                  const nextTotal = activeReq.currentLimit + q;
                  return (
                    <option key={q} value={String(nextTotal)}>
                      Tambah Paket {q} Kuota ({p.priceIdr === 0 ? 'Trial Free' : formatRupiah(p.priceIdr)}) → Total {nextTotal} loker
                    </option>
                  );
                })}
              </select>
              <p className="text-[11px] text-slate-500">
                Total limit aktif setelah disetujui:{' '}
                <strong className="font-mono text-[#083F70]">{limitDraft} loker</strong>
              </p>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Catatan Admin (Opsional)
              </label>
              <textarea
                rows={3}
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Contoh: Disetujui sesuai paket berlangganan Q1 2027..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAction('rejected')}
                className="inline-flex items-center gap-1 px-4 py-2 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-60 cursor-pointer"
              >
                <XCircle className="w-3.5 h-3.5" />
                Tolak
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleAction('approved')}
                className="inline-flex items-center gap-1 px-4 py-2 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Setujui &amp; Perbarui Kuota
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// =========================================================================
// 4. LAPORAN PERUSAHAAN (Aktif, Limit Habis, Pelamar & Seluruh CV Masuk)
// =========================================================================

export function AdminCompanyReportsTab({
  companies,
  jobs,
  applications,
  candidateProfiles,
  canWrite,
  onOpenChatForApplication,
}: {
  companies: CompanyRecord[];
  jobs: JobVacancyRecord[];
  applications: JobApplicationRecord[];
  candidateProfiles: CandidateProfileRecord[];
  canWrite: boolean;
  onOpenChatForApplication: (appId: string) => void;
}) {
  const [filter, setFilter] = useState<'all' | 'active' | 'limit_full' | 'pending'>('all');
  const [selectedCompany, setSelectedCompany] = useState<CompanyRecord | null>(null);
  const [previewApp, setPreviewApp] = useState<JobApplicationRecord | null>(null);

  const profileByUid = useMemo(
    () => new Map(candidateProfiles.map((p) => [p.uid, p])),
    [candidateProfiles],
  );
  const profileByEmail = useMemo(
    () => new Map(candidateProfiles.map((p) => [p.email.trim().toLowerCase(), p])),
    [candidateProfiles],
  );

  const rows = useMemo(
    () =>
      companies.map((c) => {
        const cJobs = jobs.filter((j) => j.companyId === c.id);
        const usedJobCount = countQuotaUsedJobs(cJobs);
        const cApps = applications.filter(
          (a) =>
            a.companyId === c.id ||
            (a.companyName && a.companyName.toLowerCase() === c.name.toLowerCase()),
        );
        const quota = getCompanyQuotaLimit(c);
        const limitFull = quota > 0 && usedJobCount >= quota;
        return { company: c, jobCount: usedJobCount, appCount: cApps.length, quota, limitFull, apps: cApps };
      }),
    [companies, jobs, applications],
  );

  const filtered = useMemo(
    () =>
      rows.filter((r) => {
        if (filter === 'active') return r.company.status === 'active';
        if (filter === 'limit_full') return r.limitFull;
        if (filter === 'pending') return r.company.status === 'pending';
        return true;
      }),
    [rows, filter],
  );

  const activeCount = rows.filter((r) => r.company.status === 'active').length;
  const limitFullCount = rows.filter((r) => r.limitFull).length;
  const totalCompanyApps = rows.reduce((sum, r) => sum + r.appCount, 0);

  const selectedRow = selectedCompany
    ? rows.find((r) => r.company.id === selectedCompany.id) ?? null
    : null;

  const previewProfile = previewApp
    ? (previewApp.candidateUid ? profileByUid.get(previewApp.candidateUid) : null) ||
      profileByEmail.get(previewApp.email.trim().toLowerCase()) ||
      null
    : null;

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Laporan Perusahaan &amp; Seluruh CV Masuk</h2>
        <p className="text-xs text-slate-600 mt-1">
          Super Admin dapat memantau perusahaan aktif, perusahaan yang kuota lokernya habis, jumlah
          pelamar, dan membuka seluruh CV yang masuk ke setiap perusahaan.
        </p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Total Perusahaan', value: companies.length, color: 'text-slate-900' },
          { label: 'Perusahaan Aktif', value: activeCount, color: 'text-emerald-700' },
          { label: 'Habis Limit / Kuota', value: limitFullCount, color: 'text-red-600' },
          { label: 'Total CV Masuk', value: totalCompanyApps, color: 'text-[#083F70]' },
        ].map((k) => (
          <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-4">
            <p className="text-xs text-slate-500">{k.label}</p>
            <p className={`mt-1 text-2xl font-bold font-mono tabular-nums ${k.color}`}>{k.value}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {[
          { id: 'all' as const, label: 'Semua' },
          { id: 'active' as const, label: 'Aktif' },
          { id: 'limit_full' as const, label: `Habis Kuota (${limitFullCount})` },
          { id: 'pending' as const, label: 'Menunggu Verifikasi' },
        ].map((btn) => (
          <button
            key={btn.id}
            type="button"
            onClick={() => setFilter(btn.id)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              filter === btn.id
                ? 'bg-[#083F70] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
              <th className="py-3 px-4">Perusahaan</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Posting / Limit Kuota</th>
              <th className="py-3 px-4">Total Pelamar</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-xs">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-500">
                  Tidak ada perusahaan pada kategori ini.
                </td>
              </tr>
            ) : (
              filtered.map((row) => (
                <tr key={row.company.id} className="hover:bg-slate-50/60">
                  <td className="py-3.5 px-4">
                    <p className="font-bold text-slate-900">{row.company.name}</p>
                    <p className="text-slate-500 font-mono">{row.company.accountCode}</p>
                  </td>
                  <td className="py-3.5 px-4">
                    <span className={`px-2 py-0.5 font-semibold rounded border ${STATUS_BADGE[row.company.status].cls}`}>
                      {STATUS_BADGE[row.company.status].label}
                    </span>
                  </td>
                  <td className="py-3.5 px-4 font-mono">
                    <span className={row.limitFull ? 'text-red-600 font-bold' : 'text-slate-900 font-semibold'}>
                      {row.jobCount} / {row.quota}
                    </span>
                    {row.limitFull && (
                      <span className="ml-2 text-[10px] font-sans font-bold text-red-600">
                        HABIS
                      </span>
                    )}
                  </td>
                  <td className="py-3.5 px-4 font-mono font-bold text-[#083F70]">
                    {row.appCount} CV
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => setSelectedCompany(row.company)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer"
                    >
                      <BarChart3 className="w-3.5 h-3.5" />
                      Lihat Semua CV ({row.appCount})
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* All CVs Drawer for selected company */}
      {selectedRow && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedCompany(null)}
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/50"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white h-full overflow-y-auto shadow-2xl border-l border-slate-200 flex flex-col"
          >
            <div className="sticky top-0 z-10 bg-[#083F70] text-white px-6 py-4 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold">CV Pelamar — {selectedRow.company.name}</h3>
                <p className="text-xs text-white/75">
                  {selectedRow.appCount} lamaran masuk · Kuota {selectedRow.jobCount}/{selectedRow.quota}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedCompany(null)}
                className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3 flex-1">
              {selectedRow.apps.length === 0 ? (
                <p className="text-sm text-slate-500 text-center py-12">
                  Belum ada CV pelamar yang masuk ke perusahaan ini.
                </p>
              ) : (
                selectedRow.apps.map((app) => (
                  <div
                    key={app.id}
                    className="p-4 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 text-sm">{app.fullName}</p>
                      <p className="text-xs text-slate-600">{app.jobTitle}</p>
                      <p className="text-[11px] text-slate-500">
                        {app.email} · {app.city || 'Kota —'} · {APPLICATION_STATUS_LABELS[app.status]}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {app.cvUrl && (
                        <a
                          href={app.cvUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="px-2.5 py-1.5 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                        >
                          Link CV
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => setPreviewApp(app)}
                        className="px-3 py-1.5 text-xs font-semibold bg-[#083F70] text-white rounded-lg hover:bg-[#062E54] cursor-pointer"
                      >
                        Buka Profil &amp; CV
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </aside>
        </div>
      )}

      {previewApp && (
        <CandidateFullProfileModal
          open={Boolean(previewApp)}
          application={previewApp}
          profile={previewProfile}
          profileLoading={false}
          canWrite={canWrite}
          waHref={buildWhatsAppUrl(`Halo ${previewApp.fullName}, terkait lamaran ${previewApp.jobTitle}`)}
          onClose={() => setPreviewApp(null)}
          onRefresh={() => {}}
          onOpenChat={() => {
            const id = previewApp.id;
            setPreviewApp(null);
            setSelectedCompany(null);
            onOpenChatForApplication(id);
          }}
          onScheduleInterview={() => setPreviewApp(null)}
        />
      )}
    </div>
  );
}

// =========================================================================
// 5. HUBUNGI KAMI (REAL-TIME CHAT PERUSAHAAN <-> ADMIN WEB KARIERKU)
// =========================================================================

export function AdminCompanyChatTab({
  companies,
  messages,
  canWrite,
  initialCompanyId = null,
  onClearInitialCompanyId,
  onSendMessage,
  onMarkRead,
}: {
  companies: CompanyRecord[];
  messages: CompanySupportMessageRecord[];
  canWrite: boolean;
  initialCompanyId?: string | null;
  onClearInitialCompanyId?: () => void;
  onSendMessage: (companyId: string, companyName: string, body: string) => Promise<void>;
  onMarkRead: (companyId: string) => Promise<void>;
}) {
  const [selectedCompanyId, setSelectedCompanyId] = useState<string | null>(
    initialCompanyId ?? companies[0]?.id ?? null,
  );
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (initialCompanyId) {
      setSelectedCompanyId(initialCompanyId);
      onClearInitialCompanyId?.();
    }
  }, [initialCompanyId, onClearInitialCompanyId]);

  const threadSummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        companyId: string;
        companyName: string;
        latestBody: string;
        latestSec: number;
        unread: number;
        total: number;
      }
    >();
    companies.forEach((c) => {
      map.set(c.id, {
        companyId: c.id,
        companyName: c.name,
        latestBody: 'Belum ada percakapan',
        latestSec: 0,
        unread: 0,
        total: 0,
      });
    });
    messages.forEach((m) => {
      const sec = getTsSeconds(m.createdAt);
      const prev = map.get(m.companyId) ?? {
        companyId: m.companyId,
        companyName: m.companyName,
        latestBody: '',
        latestSec: 0,
        unread: 0,
        total: 0,
      };
      prev.total += 1;
      if (m.senderRole === 'company' && !m.isRead) prev.unread += 1;
      if (sec >= prev.latestSec) {
        prev.latestSec = sec;
        prev.latestBody = m.body;
      }
      map.set(m.companyId, prev);
    });
    return Array.from(map.values()).sort((a, b) => {
      if (b.unread !== a.unread) return b.unread - a.unread;
      return b.latestSec - a.latestSec;
    });
  }, [companies, messages]);

  useEffect(() => {
    if (!selectedCompanyId && threadSummaries.length > 0) {
      setSelectedCompanyId(threadSummaries[0].companyId);
    }
  }, [selectedCompanyId, threadSummaries]);

  const activeThread = useMemo(
    () => threadSummaries.find((t) => t.companyId === selectedCompanyId) ?? null,
    [threadSummaries, selectedCompanyId],
  );

  const activeMessages = useMemo(
    () =>
      messages
        .filter((m) => m.companyId === selectedCompanyId)
        .sort((a, b) => getTsSeconds(a.createdAt) - getTsSeconds(b.createdAt)),
    [messages, selectedCompanyId],
  );

  useEffect(() => {
    if (selectedCompanyId && activeThread && activeThread.unread > 0) {
      void onMarkRead(selectedCompanyId);
    }
  }, [selectedCompanyId, activeThread, onMarkRead]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length]);

  const handleSend = async (e: FormEvent) => {
    e.preventDefault();
    if (!activeThread || !draft.trim() || !canWrite) return;
    setSending(true);
    try {
      await onSendMessage(activeThread.companyId, activeThread.companyName, draft.trim());
      setDraft('');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Hubungi Kami — Real-Time Chat Perusahaan</h2>
        <p className="text-xs text-slate-600 mt-1">
          Pesan dua arah real-time antara Admin Web Karierku dan setiap perusahaan mitra.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 min-h-[540px]">
        {/* Thread list */}
        <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-200 flex flex-col">
          <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 text-xs font-bold text-slate-700">
            Daftar Perusahaan ({threadSummaries.length})
          </div>
          <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
            {threadSummaries.length === 0 ? (
              <p className="p-6 text-xs text-slate-500 text-center">Belum ada perusahaan.</p>
            ) : (
              threadSummaries.map((t) => {
                const active = t.companyId === selectedCompanyId;
                return (
                  <button
                    key={t.companyId}
                    type="button"
                    onClick={() => setSelectedCompanyId(t.companyId)}
                    className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-slate-50 cursor-pointer ${
                      active ? 'bg-sky-50/80 border-l-4 border-[#083F70]' : ''
                    }`}
                  >
                    <span className="w-9 h-9 rounded-lg bg-[#083F70]/10 text-[#083F70] text-xs font-bold flex items-center justify-center shrink-0">
                      {getCompanyInitials(t.companyName)}
                    </span>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-bold text-slate-900 truncate">
                          {t.companyName}
                        </p>
                        {t.unread > 0 && (
                          <span className="px-1.5 py-0.5 text-[10px] font-bold bg-red-600 text-white rounded-full tabular-nums">
                            {t.unread}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate mt-0.5">{t.latestBody}</p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Active chat thread */}
        <div className="lg:col-span-8 flex flex-col">
          {!activeThread ? (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500 p-8">
              Pilih perusahaan di sebelah kiri untuk mulai membalas pesan.
            </div>
          ) : (
            <>
              <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                <div>
                  <p className="text-sm font-bold text-slate-900">{activeThread.companyName}</p>
                  <p className="text-[11px] text-emerald-700 font-semibold">Terhubung real-time</p>
                </div>
              </div>
              <div className="flex-1 p-5 space-y-3 overflow-y-auto bg-slate-50/40 max-h-[420px]">
                {activeMessages.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-12">
                    Belum ada pesan dengan perusahaan ini. Kirim sapaan pembuka di bawah.
                  </p>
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
                          <p className={`text-[10px] font-semibold ${isAdminMsg ? 'text-white/75' : 'text-[#083F70]'}`}>
                            {m.senderName} · {isAdminMsg ? 'Admin Karierku' : 'Perusahaan'}
                          </p>
                          <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                          <p className={`text-[10px] ${isAdminMsg ? 'text-white/60' : 'text-slate-400'}`}>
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
                  placeholder="Tulis balasan ke perusahaan..."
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

// =========================================================================
// 6. ROLE / AKSES & VERIFIKASI PERUSAHAAN
// =========================================================================

export function AdminCompanyRolesTab({
  companies,
  employerUsers,
  members,
  isSuperAdmin,
  onVerifyCompany,
}: {
  companies: CompanyRecord[];
  employerUsers: EmployerUserRecord[];
  members: CompanyMemberRecord[];
  isSuperAdmin: boolean;
  onVerifyCompany: (companyId: string, status: CompanyStatus, note: string) => Promise<void>;
}) {
  const [noteById, setNoteById] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const companyNameMap = useMemo(() => new Map(companies.map((c) => [c.id, c.name])), [companies]);

  const sortedCompanies = useMemo(() => {
    const rank: Record<CompanyStatus, number> = { pending: 0, suspended: 1, active: 2 };
    return [...companies].sort((a, b) => rank[a.status] - rank[b.status]);
  }, [companies]);

  const handleSetStatus = async (c: CompanyRecord, status: CompanyStatus) => {
    setBusyId(c.id);
    try {
      await onVerifyCompany(c.id, status, noteById[c.id] ?? c.verificationNote ?? '');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">
          Role / Akses &amp; Verifikasi Perusahaan
        </h2>
        <p className="text-xs text-slate-600 mt-1">
          Perusahaan yang baru bergabung <strong>wajib diverifikasi oleh tim Karierku</strong>{' '}
          sebelum dapat memposting informasi lowongan kerja di website utama.
        </p>
      </div>

      {/* Verification queue */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 inline-flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#083F70]" />
            Verifikasi Legal &amp; Aktivasi Perusahaan ({companies.length})
          </h3>
          <span className="text-xs font-semibold text-amber-800">
            {companies.filter((c) => c.status === 'pending').length} Menunggu Verifikasi
          </span>
        </div>
        <div className="divide-y divide-slate-100">
          {sortedCompanies.length === 0 ? (
            <p className="p-8 text-center text-sm text-slate-500">Belum ada perusahaan terdaftar.</p>
          ) : (
            sortedCompanies.map((c) => (
              <div key={c.id} className="p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold text-slate-900 text-sm">{c.name}</p>
                    <span className={`px-2 py-0.5 text-[11px] font-semibold rounded border ${STATUS_BADGE[c.status].cls}`}>
                      {STATUS_BADGE[c.status].label}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600">
                    Kode: <span className="font-mono">{c.accountCode}</span> · Industri:{' '}
                    {c.industry || '—'} · NIB: <span className="font-mono">{c.regNumber || '—'}</span>
                  </p>
                  {c.verifiedBy && (
                    <p className="text-[11px] text-slate-500">
                      Diverifikasi oleh: {c.verifiedBy}{' '}
                      {c.verificationNote ? `· "${c.verificationNote}"` : ''}
                    </p>
                  )}
                </div>

                {isSuperAdmin && (
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
                    <input
                      type="text"
                      value={noteById[c.id] ?? c.verificationNote ?? ''}
                      onChange={(e) => setNoteById((p) => ({ ...p, [c.id]: e.target.value }))}
                      placeholder="Catatan verifikasi..."
                      className="h-9 px-3 text-xs border border-slate-300 rounded-lg sm:w-52"
                    />
                    {c.status !== 'active' && (
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => void handleSetStatus(c, 'active')}
                        className="h-9 px-3.5 text-xs font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 disabled:opacity-60 cursor-pointer"
                      >
                        Verifikasi &amp; Aktifkan
                      </button>
                    )}
                    {c.status === 'active' && (
                      <button
                        type="button"
                        disabled={busyId === c.id}
                        onClick={() => void handleSetStatus(c, 'suspended')}
                        className="h-9 px-3.5 text-xs font-semibold text-red-700 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 disabled:opacity-60 cursor-pointer"
                      >
                        Tangguhkan
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Active Company Users */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900 inline-flex items-center gap-2">
            <Briefcase className="w-4 h-4 text-[#083F70]" />
            Pengguna / Akses Aktif Seluruh Perusahaan ({employerUsers.length})
          </h3>
          <span className="text-xs text-slate-500">
            {members.length} total anggota tim tercatat
          </span>
        </div>
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-slate-200 text-slate-600 font-semibold">
              <th className="py-3 px-4">Nama</th>
              <th className="py-3 px-4">Email Login</th>
              <th className="py-3 px-4">Perusahaan</th>
              <th className="py-3 px-4">Peran</th>
              <th className="py-3 px-4">Terdaftar</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {employerUsers.length === 0 ? (
              <tr>
                <td colSpan={5} className="py-8 text-center text-slate-500">
                  Belum ada akun pengguna perusahaan terdaftar.
                </td>
              </tr>
            ) : (
              employerUsers.map((eu) => (
                <tr key={eu.uid} className="hover:bg-slate-50/60">
                  <td className="py-3 px-4 font-semibold text-slate-900">{eu.displayName}</td>
                  <td className="py-3 px-4 text-slate-600">{eu.email}</td>
                  <td className="py-3 px-4 font-medium text-[#083F70]">
                    {companyNameMap.get(eu.companyId) || eu.companyId}
                  </td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-semibold rounded">
                      {eu.role}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-slate-500">{formatTimestampId(eu.createdAt)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
