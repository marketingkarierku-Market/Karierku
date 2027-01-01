import { useEffect, useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Briefcase,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardList,
  ExternalLink,
  Inbox,
  Info,
  LayoutDashboard,
  PanelLeftOpen,
  Sparkles,
  TrendingDown,
  Users,
} from 'lucide-react';
import { AdminApplicantsTab } from '../AdminApplicantsTab';
import { AdminApplicationsTab } from '../AdminApplicationsTab';
import { AdminJobsTab } from '../AdminJobsTab';
import { AdminMeetingsTab } from '../AdminMeetingsTab';
import { AdminRecruitmentDashboard } from '../AdminRecruitmentDashboard';
import { AdminRequisitionsTab } from '../AdminRequisitionsTab';
import { AdminTurnoverTab } from '../AdminTurnoverTab';
import {
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_ORDER,
  countQuotaUsedJobs,
  formatRupiah,
  getEffectiveCompanyPackage,
  parsePackageDurationMonths,
  type ApplicationStatus,
  type CompanyMemberRecord,
  type CompanyRecord,
  type InterviewMeetingFormInput,
  type InterviewMeetingRecord,
  type JobApplicationRecord,
  type JobRequisitionFormInput,
  type JobRequisitionRecord,
  type JobVacancyFormInput,
  type JobVacancyRecord,
  type MeetingStatus,
  type PsychotestRecord,
  type TurnoverFormInput,
  type TurnoverRecord,
} from '../../types/karierku';

const CHART_COLORS = ['#083F70', '#0E5696', '#F5A600', '#16A34A', '#64748B', '#DC2626'];

function toDateFromFirestore(ts: unknown): Date {
  if (ts instanceof Date) return ts;
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'toDate' in ts &&
    typeof (ts as { toDate: unknown }).toDate === 'function'
  ) {
    return (ts as { toDate: () => Date }).toDate();
  }
  if (typeof ts === 'string' || typeof ts === 'number') {
    const parsed = new Date(ts);
    if (!Number.isNaN(parsed.getTime())) return parsed;
  }
  return new Date();
}

function formatDateShortId(date: Date): string {
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function EmployerAnalyticsView({
  company,
  members = [],
  jobs,
  applications,
  meetings,
  defaultSubTab = 'overview',
  controlledSubTab,
  onChangeSubTab,
  onNavigateView,
  onRequestUpgradeQuota,
}: {
  company: CompanyRecord;
  members?: CompanyMemberRecord[];
  jobs: JobVacancyRecord[];
  applications: JobApplicationRecord[];
  meetings: InterviewMeetingRecord[];
  defaultSubTab?: 'overview' | 'ads' | 'talent';
  controlledSubTab?: 'overview' | 'ads' | 'talent';
  onChangeSubTab?: (tab: 'overview' | 'ads' | 'talent') => void;
  onNavigateView?: (view: string) => void;
  onRequestUpgradeQuota?: () => void;
}) {
  const [internalSubTab, setInternalSubTab] = useState<'overview' | 'ads' | 'talent'>(defaultSubTab);
  const subTab = controlledSubTab ?? internalSubTab;
  const setSubTab = (next: 'overview' | 'ads' | 'talent') => {
    setInternalSubTab(next);
    onChangeSubTab?.(next);
  };
  const [periodFilter, setPeriodFilter] = useState<'current' | 'all'>('current');
  const [hierarchyFilter, setHierarchyFilter] = useState<'all' | 'active' | 'draft' | 'closed'>('all');
  const [userFilter, setUserFilter] = useState<string>('all');
  const [benefitsExpanded, setBenefitsExpanded] = useState(true);

  useEffect(() => {
    setInternalSubTab(controlledSubTab ?? defaultSubTab);
  }, [defaultSubTab, controlledSubTab]);

  const pkg = useMemo(() => getEffectiveCompanyPackage(company), [company]);

  const contractDates = useMemo(() => {
    const parseIsoOrFallback = (iso: string | undefined, fallback: Date) => {
      if (iso && /^20[2-3][0-9]-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.test(iso)) {
        const [y, m, d] = iso.split('-').map(Number);
        return new Date(y, m - 1, d);
      }
      return fallback;
    };
    const start = parseIsoOrFallback(pkg.packageStartDate, toDateFromFirestore(company.createdAt));
    if (pkg.packageEndDate) {
      const end = parseIsoOrFallback(pkg.packageEndDate, new Date(start.getTime()));
      return {
        startLabel: formatDateShortId(start),
        endLabel: formatDateShortId(end),
      };
    }
    const months = parsePackageDurationMonths(pkg.duration);
    const end = new Date(start.getTime());
    end.setMonth(end.getMonth() + months);
    return {
      startLabel: formatDateShortId(start),
      endLabel: formatDateShortId(end),
    };
  }, [company.createdAt, pkg.duration, pkg.packageStartDate, pkg.packageEndDate]);

  const filteredJobs = useMemo(() => {
    return jobs.filter((j) => {
      if (hierarchyFilter === 'active' && !(j.status === 'aktif' && j.isPublished)) return false;
      if (hierarchyFilter === 'draft' && j.status !== 'draft') return false;
      if (hierarchyFilter === 'closed' && j.status !== 'ditutup') return false;
      return true;
    });
  }, [jobs, hierarchyFilter]);

  const totalPostedCount = countQuotaUsedJobs(jobs);
  const filteredPostedCount =
    hierarchyFilter === 'draft' ? filteredJobs.length : countQuotaUsedJobs(filteredJobs);
  const remainingQuota = Math.max(0, pkg.quotaLimit - totalPostedCount);
  const usedPercent =
    pkg.quotaLimit > 0 ? Math.min(100, Math.round((totalPostedCount / pkg.quotaLimit) * 100)) : 0;
  const remainingPackageValue =
    pkg.unitPriceIdr > 0 ? remainingQuota * pkg.unitPriceIdr : 0;
  const estimatedUsedValue =
    pkg.unitPriceIdr > 0 ? Math.min(pkg.priceIdr, totalPostedCount * pkg.unitPriceIdr) : 0;

  const benefitLower = pkg.benefit.toLowerCase();
  const hasPsychotesBenefit = benefitLower.includes('psikotes');
  const hasTalentSearchBenefit = benefitLower.includes('talent search');

  const stageData = useMemo(
    () =>
      APPLICATION_STATUS_ORDER.map((st) => ({
        name: APPLICATION_STATUS_LABELS[st],
        count: applications.filter((a) => a.status === st).length,
      })).filter((d) => d.count > 0),
    [applications],
  );

  const jobAppsData = useMemo(
    () =>
      filteredJobs.slice(0, 8).map((j) => ({
        name: j.title.length > 20 ? `${j.title.slice(0, 20)}…` : j.title,
        pelamar: applications.filter((a) => a.jobId === j.id || a.jobTitle === j.title).length,
      })),
    [filteredJobs, applications],
  );

  const sourceData = useMemo(() => {
    const map = new Map<string, number>();
    applications.forEach((a) => map.set(a.source, (map.get(a.source) ?? 0) + 1));
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [applications]);

  const activeAds = jobs.filter((j) => j.status === 'aktif' && j.isPublished).length;
  const draftAds = jobs.filter((j) => j.status === 'draft').length;
  const hiredCount = applications.filter((a) => a.status === 'diterima').length;
  const shortlistCount = applications.filter((a) =>
    ['shortlist', 'interview_hr', 'psikotes', 'interview_user', 'offering', 'diterima'].includes(a.status),
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {subTab === 'overview' ? 'Ikhtisar' : 'Analitik Rekrutmen'}
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {subTab === 'overview'
              ? `Ringkasan kontrak Limit/Kuota Posting, manfaat paket, dan aktivitas rekrutmen ${company.name}.`
              : 'Ringkasan performa iklan lowongan, corong kandidat, dan sumber pelamar khusus perusahaan Anda.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'overview' as const, label: 'Ikhtisar' },
            { id: 'ads' as const, label: 'Penggunaan iklan' },
            { id: 'talent' as const, label: 'Penggunaan pencarian bakat' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
                subTab === t.id
                  ? 'bg-[#083F70] text-white'
                  : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {subTab === 'overview' && (
        <div className="space-y-6">
          {/* Two-column layout matching reference Ikhtisar */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Main Card (8 cols) */}
            <div className="lg:col-span-8 bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-6 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-100">
                <p className="text-xs text-slate-500">
                  Terakhir diperbarui hari ini · {company.name}
                </p>
                <span className="text-[11px] font-semibold text-[#083F70] bg-sky-50 border border-sky-200 px-2.5 py-0.5 rounded-md">
                  Paket {pkg.quotaLimit} Limit/Kuota Posting
                </span>
              </div>

              {/* Filter Grid */}
              <div className="space-y-3">
                <h2 className="text-sm font-bold text-slate-900">Filter</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                  <div>
                    <label
                      htmlFor="ikhtisar-period"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Periode kontrak
                    </label>
                    <select
                      id="ikhtisar-period"
                      value={periodFilter}
                      onChange={(e) => setPeriodFilter(e.target.value as 'current' | 'all')}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/20"
                    >
                      <option value="current">
                        {contractDates.startLabel} sampai {contractDates.endLabel}
                      </option>
                      <option value="all">Semua periode kontrak</option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="ikhtisar-contract"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Nama kontrak
                    </label>
                    <select
                      id="ikhtisar-contract"
                      defaultValue="active"
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/20"
                    >
                      <option value="active">
                        Paket {pkg.quotaLimit} Kuota — {pkg.benefit}
                      </option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="ikhtisar-hierarchy"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Hierarki akun
                    </label>
                    <select
                      id="ikhtisar-hierarchy"
                      value={hierarchyFilter}
                      onChange={(e) =>
                        setHierarchyFilter(e.target.value as 'all' | 'active' | 'draft' | 'closed')
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/20"
                    >
                      <option value="all">Semua iklan ({jobs.length})</option>
                      <option value="active">Iklan Aktif ({activeAds})</option>
                      <option value="draft">Iklan Draf ({draftAds})</option>
                      <option value="closed">
                        Iklan Ditutup ({jobs.filter((j) => j.status === 'ditutup').length})
                      </option>
                    </select>
                  </div>

                  <div>
                    <label
                      htmlFor="ikhtisar-user"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Pengguna
                    </label>
                    <select
                      id="ikhtisar-user"
                      value={userFilter}
                      onChange={(e) => setUserFilter(e.target.value)}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/20"
                    >
                      <option value="all">Semua pengguna ({Math.max(1, members.length)})</option>
                      {members.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.displayName || m.email}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              {/* Ringkasan Jumlah Posting vs Limit/Kuota Posting */}
              <div className="space-y-3">
                <div>
                  <h2 className="text-base font-bold text-slate-900">
                    Ringkasan Penggunaan Kuota Posting
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Perbandingan Jumlah Posting terhadap Limit/Kuota Posting pada kontrak aktif Karierku Anda
                  </p>
                </div>

                <div className="border border-slate-200 rounded-xl p-5 space-y-3 bg-white">
                  <div className="flex items-center justify-between gap-2">
                    <span className="w-8 h-8 rounded-lg bg-[#083F70]/10 text-[#083F70] flex items-center justify-center">
                      <Briefcase className="w-4 h-4" />
                    </span>
                    <span className="text-xs font-semibold text-slate-500 tabular-nums">
                      Nilai Paket:{' '}
                      <strong className="text-slate-900">
                        {pkg.priceIdr > 0 ? formatRupiah(pkg.priceIdr) : 'Trial / Gratis'}
                      </strong>
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
                    <span>Jumlah Posting vs Limit/Kuota Posting</span>
                    <Info className="w-3.5 h-3.5 text-slate-400" />
                  </div>

                  <div className="flex flex-wrap items-baseline gap-3">
                    <p className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-slate-900">
                      {filteredPostedCount} / {pkg.quotaLimit}
                    </p>
                    <span className="text-xs text-slate-500">
                      posting terpakai · sisa <strong className="text-[#083F70]">{remainingQuota}</strong> kuota
                    </span>
                    {onNavigateView && (
                      <button
                        type="button"
                        onClick={() => onNavigateView('jobs')}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-[#083F70] hover:underline cursor-pointer"
                      >
                        Selengkapnya
                        <ExternalLink className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </div>

                <div className="bg-sky-50 border border-sky-200 rounded-xl px-4 py-3 text-xs text-slate-700 flex items-start gap-2.5">
                  <Info className="w-4 h-4 text-[#083F70] shrink-0 mt-0.5" />
                  <span>
                    Kontrak aktif Anda memiliki <strong>{pkg.quotaLimit} Limit/Kuota Posting</strong>{' '}
                    selama <strong>{pkg.duration}</strong>
                    {pkg.unitPriceIdr > 0
                      ? ` dengan harga satuan ${formatRupiah(pkg.unitPriceIdr)} per posting.`
                      : '.'}{' '}
                    Estimasi nilai kuota terpakai saat ini:{' '}
                    <strong>{formatRupiah(estimatedUsedValue)}</strong> (sisa nilai kuota{' '}
                    <strong>{formatRupiah(remainingPackageValue)}</strong>).
                  </span>
                </div>
              </div>

              {/* Alokasi Penggunaan (Jumlah Posting vs Limit/Kuota Posting) */}
              <div className="space-y-3 pt-2 border-t border-slate-100">
                <div>
                  <h2 className="text-base font-bold text-slate-900">Alokasi penggunaan</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Rincian perbandingan Jumlah Posting vs Limit/Kuota Posting dan hasil pelamar Anda
                  </p>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  {[
                    { label: 'Jumlah Posting', value: `${filteredPostedCount}`, accent: 'text-[#083F70]' },
                    { label: 'Limit/Kuota Posting', value: `${pkg.quotaLimit}`, accent: 'text-slate-900' },
                    { label: 'Sisa Kuota', value: `${remainingQuota}`, accent: 'text-emerald-700' },
                    {
                      label: 'Harga Satuan',
                      value: pkg.unitPriceIdr > 0 ? formatRupiah(pkg.unitPriceIdr) : 'Trial',
                      accent: 'text-slate-900',
                    },
                  ].map((item) => (
                    <div
                      key={item.label}
                      className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl"
                    >
                      <p className="text-[11px] text-slate-500">{item.label}</p>
                      <p className={`mt-1 text-base font-bold font-mono tabular-nums ${item.accent}`}>
                        {item.value}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-700">
                      Rasio Penggunaan Kuota ({totalPostedCount} dari {pkg.quotaLimit} posting)
                    </span>
                    <span className="font-mono font-bold text-[#083F70] tabular-nums">
                      {usedPercent}% terpakai
                    </span>
                  </div>
                  <div className="h-2.5 w-full bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#083F70] rounded-full transition-all"
                      style={{ width: `${usedPercent}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Right Sidebar Cards (4 cols) */}
            <aside className="lg:col-span-4 space-y-5">
              {/* Card 1: Kontrak Karierku Anda */}
              <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs">
                <div className="p-5 space-y-4">
                  <div className="text-center">
                    <h2 className="text-base font-bold text-slate-900">Kontrak Karierku Anda</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Paket {pkg.quotaLimit} Limit/Kuota Posting · {pkg.duration}
                    </p>
                  </div>

                  <div>
                    <p className="text-xs text-slate-600">Tersisa:</p>
                    <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                      {remainingQuota} posting
                    </p>
                    <div className="mt-1.5 flex items-center justify-between text-xs text-slate-600 tabular-nums">
                      <span>dari {pkg.quotaLimit} Limit/Kuota Posting</span>
                      <span className="font-semibold text-slate-800">{usedPercent}% terpakai</span>
                    </div>
                    <div className="mt-2 h-2.5 w-full bg-slate-200 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#083F70] rounded-full"
                        style={{ width: `${usedPercent}%` }}
                      />
                    </div>
                  </div>

                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-4 grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <p className="text-slate-500">Jumlah Posting:</p>
                      <p className="font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                        {totalPostedCount} / {pkg.quotaLimit}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Durasi berjalan:</p>
                      <p className="font-bold text-slate-900 mt-0.5">{pkg.duration}</p>
                    </div>
                    <div>
                      <p className="text-slate-500">Harga Paket:</p>
                      <p className="font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                        {pkg.priceIdr > 0 ? formatRupiah(pkg.priceIdr) : 'Trial / Gratis'}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Harga Satuan:</p>
                      <p className="font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                        {pkg.unitPriceIdr > 0 ? formatRupiah(pkg.unitPriceIdr) : '—'}
                      </p>
                    </div>
                    <div className="col-span-2 pt-1 border-t border-slate-200/80">
                      <p className="text-slate-500">Berlaku hingga:</p>
                      <p className="font-bold text-slate-900 mt-0.5">{contractDates.endLabel}</p>
                    </div>
                  </div>
                </div>

                {/* Accordion Manfaat Paket */}
                <div className="border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setBenefitsExpanded((p) => !p)}
                    className="w-full px-5 py-3.5 flex items-center justify-between text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                  >
                    <span>Manfaat Paket Anda</span>
                    {benefitsExpanded ? (
                      <ChevronUp className="w-4 h-4 text-slate-500" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-slate-500" />
                    )}
                  </button>
                  {benefitsExpanded && (
                    <div className="px-5 pb-4 space-y-2 text-xs text-slate-700 border-t border-slate-100 pt-3">
                      <p className="font-semibold text-[#083F70]">{pkg.benefit}</p>
                      <ul className="space-y-1.5 text-[11px] text-slate-600">
                        <li className="flex items-center gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span>{pkg.quotaLimit} slot Limit/Kuota Posting lowongan</span>
                        </li>
                        <li className="flex items-center gap-2">
                          <CheckCircle2
                            className={`w-3.5 h-3.5 shrink-0 ${
                              hasPsychotesBenefit ? 'text-emerald-600' : 'text-slate-300'
                            }`}
                          />
                          <span className={hasPsychotesBenefit ? '' : 'text-slate-400'}>
                            Alat Psikotes Online ({hasPsychotesBenefit ? 'Termasuk' : 'Paket 60+'})
                          </span>
                        </li>
                        <li className="flex items-center gap-2">
                          <CheckCircle2
                            className={`w-3.5 h-3.5 shrink-0 ${
                              hasTalentSearchBenefit ? 'text-emerald-600' : 'text-slate-300'
                            }`}
                          />
                          <span className={hasTalentSearchBenefit ? '' : 'text-slate-400'}>
                            Talent Search ({hasTalentSearchBenefit ? 'Termasuk' : 'Paket 100'})
                          </span>
                        </li>
                      </ul>
                    </div>
                  )}
                </div>
              </div>

              {/* Card 2: Penggunaan pencarian bakat */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 shadow-xs">
                <h2 className="text-base font-bold text-slate-900 text-center">
                  Penggunaan pencarian bakat
                </h2>
                <div>
                  <p className="text-xs text-slate-600">Akses &amp; aktivitas interview:</p>
                  <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-0.5">
                    {meetings.length}
                  </p>
                  <div className="mt-1 flex items-center justify-between text-xs text-slate-500">
                    <span>
                      {hasTalentSearchBenefit
                        ? 'Talent Search penuh aktif'
                        : 'Talent Search dasar & pelamar'}
                    </span>
                    <span className="font-mono tabular-nums">
                      {applications.length} pelamar
                    </span>
                  </div>
                  <div className="mt-2 h-2 w-full bg-slate-200 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#F5A600] rounded-full"
                      style={{
                        width: `${
                          applications.length > 0
                            ? Math.min(100, Math.round((meetings.length / applications.length) * 100))
                            : 0
                        }%`,
                      }}
                    />
                  </div>
                </div>
                <div className="text-center pt-1">
                  {onNavigateView && (
                    <button
                      type="button"
                      onClick={() => onNavigateView('talent_search')}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#083F70] hover:underline cursor-pointer"
                    >
                      Selengkapnya
                      <ExternalLink className="w-3 h-3" />
                    </button>
                  )}
                </div>
              </div>

              {/* Card 3: Optimalkan rekrutmen di Karierku */}
              <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3 text-center shadow-xs">
                <div className="w-9 h-9 rounded-xl bg-[#F5A600]/15 text-[#083F70] flex items-center justify-center mx-auto">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h2 className="text-base font-bold text-slate-900">
                  Makin untung dengan Karierku
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Ingin tambah paket 25–100 Limit/Kuota Posting? Sisa kuota Anda otomatis terakumulasi
                  dengan durasi hingga 1 tahun sejak aktivasi.
                </p>
                <div className="flex flex-col gap-2 pt-1">
                  {onRequestUpgradeQuota && (
                    <button
                      type="button"
                      onClick={onRequestUpgradeQuota}
                      className="w-full py-2 px-3 text-xs font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] cursor-pointer"
                    >
                      Ajukan Tambah / Upgrade Kuota
                    </button>
                  )}
                  {onNavigateView && (
                    <button
                      type="button"
                      onClick={() => onNavigateView('contact')}
                      className="w-full py-2 px-3 text-xs font-semibold text-[#083F70] bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
                    >
                      Hubungi Admin Karierku
                    </button>
                  )}
                </div>
              </div>
            </aside>
          </div>

          {/* Pipeline & Source Breakdown below Ikhtisar */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-sm font-bold text-slate-900 mb-4">Distribusi Tahapan Pelamar</h2>
              {stageData.length === 0 ? (
                <p className="text-xs text-slate-500 py-12 text-center">Belum ada data pelamar masuk.</p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={stageData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#083F70" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5">
              <h2 className="text-sm font-bold text-slate-900 mb-4">Sumber Masuk Pelamar</h2>
              {sourceData.length === 0 ? (
                <p className="text-xs text-slate-500 py-12 text-center">Belum ada data sumber pelamar.</p>
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie data={sourceData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={85} label>
                        {sourceData.map((_, idx) => (
                          <Cell key={idx} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {subTab !== 'overview' && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            { label: 'Iklan Aktif', value: activeAds },
            { label: 'Total Pelamar Masuk', value: applications.length },
            { label: 'Shortlist / Proses', value: shortlistCount },
            { label: 'Kandidat Diterima', value: hiredCount },
          ].map((k) => (
            <div key={k.label} className="bg-white border border-slate-200 rounded-xl p-5">
              <p className="text-xs text-slate-500">{k.label}</p>
              <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">{k.value}</p>
            </div>
          ))}
        </div>
      )}

      {subTab === 'ads' && (
        <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">Performa Iklan Lowongan per Posisi</h2>
            <span className="text-xs text-slate-500 tabular-nums">
              {activeAds} aktif · {draftAds} draf · {jobs.filter((j) => j.status === 'ditutup').length} ditutup
            </span>
          </div>
          {jobAppsData.length === 0 ? (
            <p className="text-xs text-slate-500 py-10 text-center">Belum ada lowongan yang dipasang.</p>
          ) : (
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={jobAppsData} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis type="number" allowDecimals={false} tick={{ fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={140} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="pelamar" fill="#F5A600" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      )}

      {subTab === 'talent' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3 text-sm">
          <h2 className="font-bold text-slate-900">Ringkasan Penggunaan Pencarian Bakat &amp; Interview</h2>
          <p className="text-xs text-slate-600">
            Total sesi interview yang telah dijadwalkan perusahaan Anda:{' '}
            <strong className="font-mono text-slate-900">{meetings.length}</strong> sesi (
            {meetings.filter((m) => m.status === 'dijadwalkan').length} terjadwal,{' '}
            {meetings.filter((m) => m.status === 'selesai').length} selesai).
          </p>
          <p className="text-xs text-slate-600">
            Gunakan menu <strong>Pencarian Kandidat</strong> untuk menjelajahi kandidat berstatus
            Terbuka untuk Kerja (visibilitas publik) di ekosistem Karierku.
          </p>
        </div>
      )}
    </div>
  );
}

export type EmployerReportTab =
  | 'dashboard'
  | 'requisitions'
  | 'turnover'
  | 'jobs'
  | 'applications'
  | 'applicants'
  | 'rap';

export function EmployerReportsAndAtsView({
  companyId,
  companyName,
  displayName,
  canWrite,
  jobs,
  applications,
  requisitions,
  turnoverRecords,
  meetings,
  psychotests,
  unreadByAppId,
  totalUnreadChats,
  initialSelectedAppId,
  initialDetailTab,
  onClearInitialSelection,
  isLoading,
  onSaveJob,
  onDeleteJob,
  onUpdateApplication,
  onAssignTest,
  onDeleteApplication,
  onSaveRequisition,
  onDeleteRequisition,
  onSaveTurnover,
  onDeleteTurnover,
  onSaveMeeting,
  onUpdateMeetingStatus,
  onDeleteMeeting,
  controlledTab,
  onChangeTab,
  onOpenCreateJob,
  onOpenEditJob,
  onViewPublicPortal,
  onNotify,
}: {
  companyId: string;
  companyName: string;
  displayName: string;
  canWrite: boolean;
  jobs: JobVacancyRecord[];
  applications: JobApplicationRecord[];
  requisitions: JobRequisitionRecord[];
  turnoverRecords: TurnoverRecord[];
  meetings: InterviewMeetingRecord[];
  psychotests: PsychotestRecord[];
  unreadByAppId: Record<string, number>;
  totalUnreadChats?: number;
  initialSelectedAppId?: string | null;
  initialDetailTab?: 'profil' | 'cv' | 'nilai' | 'chat' | null;
  onClearInitialSelection?: () => void;
  isLoading: boolean;
  onSaveJob: (input: JobVacancyFormInput, existingId?: string) => Promise<void>;
  onDeleteJob: (id: string) => Promise<void>;
  onUpdateApplication: (
    id: string,
    patch: Partial<Pick<JobApplicationRecord, 'status' | 'score' | 'isFavorite' | 'notes'>>,
  ) => Promise<void>;
  onAssignTest: (
    applicationId: string,
    testId: string,
    testTitle: string,
    moveToPsikotes: boolean,
  ) => Promise<void>;
  onDeleteApplication: (id: string) => Promise<void>;
  onSaveRequisition: (data: JobRequisitionFormInput, existingId?: string) => Promise<void>;
  onDeleteRequisition: (id: string) => Promise<void>;
  onSaveTurnover: (data: TurnoverFormInput, existingId?: string) => Promise<void>;
  onDeleteTurnover: (id: string) => Promise<void>;
  onSaveMeeting: (data: InterviewMeetingFormInput, existingId?: string) => Promise<void>;
  onUpdateMeetingStatus: (id: string, status: MeetingStatus) => Promise<void>;
  onDeleteMeeting: (id: string) => Promise<void>;
  controlledTab?: EmployerReportTab;
  onChangeTab?: (tab: EmployerReportTab) => void;
  onOpenCreateJob?: () => void;
  onOpenEditJob?: (job: JobVacancyRecord) => void;
  onViewPublicPortal?: () => void;
  onNotify: (msg: string) => void;
}) {
  const [internalTab, setInternalTab] = useState<EmployerReportTab>(controlledTab ?? 'dashboard');
  const tab = controlledTab ?? internalTab;
  const setTab = (next: EmployerReportTab) => {
    setInternalTab(next);
    onChangeTab?.(next);
  };
  useEffect(() => {
    if (controlledTab) setInternalTab(controlledTab);
  }, [controlledTab]);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [selectedAppId, setSelectedAppId] = useState<string | null>(initialSelectedAppId ?? null);
  const [selectedDetailTab, setSelectedDetailTab] = useState<'profil' | 'cv' | 'nilai' | 'chat' | null>(
    initialDetailTab ?? null,
  );
  useEffect(() => {
    if (initialSelectedAppId) {
      setSelectedAppId(initialSelectedAppId);
      setSelectedDetailTab(initialDetailTab ?? 'chat');
      setInternalTab('applications');
    }
  }, [initialSelectedAppId, initialDetailTab]);
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | 'all'>('all');
  const [prefillCandidate, setPrefillCandidate] = useState<JobApplicationRecord | null>(null);

  const reportTabs: { id: EmployerReportTab; label: string; icon: typeof LayoutDashboard; badge?: number }[] = [
    { id: 'dashboard', label: 'Dashboard KPI Recruiter', icon: LayoutDashboard },
    { id: 'requisitions', label: 'Kebutuhan Rekrutmen', icon: ClipboardList },
    { id: 'turnover', label: 'Turnover & Retensi', icon: TrendingDown },
    { id: 'jobs', label: 'Lowongan Kerja', icon: Briefcase, badge: jobs.length },
    { id: 'applications', label: 'Kandidat Pelamar ATS', icon: Inbox, badge: applications.length },
    { id: 'applicants', label: 'Pelamar Talent Pool', icon: Users },
    { id: 'rap', label: 'RAP (Activity Process)', icon: CalendarClock, badge: meetings.length },
  ];

  const activeLabel = reportTabs.find((t) => t.id === tab)?.label ?? 'Dashboard KPI Recruiter';

  return (
    <div className="flex flex-col lg:flex-row gap-5 items-start">
      {/* Left Sidebar matching Admin Web Karierku */}
      <aside className="w-full lg:w-64 lg:sticky lg:top-20 shrink-0 bg-[#062E54] text-white rounded-2xl overflow-hidden border border-white/10 shadow-sm">
        <div className="px-4 py-3.5 border-b border-white/10 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[10px] font-bold uppercase tracking-wider text-[#F5A600]">
              ATS &amp; Laporan Recruiter
            </p>
            <p className="text-xs font-semibold text-white truncate mt-0.5">{companyName}</p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen((p) => !p)}
              className="inline-flex items-center justify-center w-8 h-8 rounded-lg bg-white/10 hover:bg-white/20 text-white cursor-pointer"
              aria-label="Toggle Navigation Menu"
              title="Toggle Navigation Menu"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((p) => !p)}
              className="lg:hidden px-2.5 py-1 text-[11px] font-semibold bg-white/10 rounded-lg cursor-pointer shrink-0"
            >
              {mobileNavOpen ? 'Tutup' : 'Menu'}
            </button>
          </div>
        </div>

        <nav
          aria-label="Menu ATS dan Laporan Recruiter"
          className={`${mobileNavOpen ? 'block' : 'hidden'} lg:block p-2.5 space-y-1`}
        >
          {reportTabs.map((t, idx) => {
            const Icon = t.icon;
            const active = tab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  setTab(t.id);
                  setMobileNavOpen(false);
                }}
                className={`w-full flex items-center gap-2.5 px-3 py-2.5 text-xs font-medium rounded-xl transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#F5A600] text-[#062E54] font-semibold'
                    : 'text-white/80 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="flex-1 text-left truncate">
                  {idx + 1}. {t.label}
                </span>
                {t.id === 'applications' && typeof totalUnreadChats === 'number' && totalUnreadChats > 0 && (
                  <span
                    className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-600 text-white tabular-nums shrink-0"
                    title="Chat pelamar belum dibaca"
                  >
                    {totalUnreadChats > 99 ? '99+' : totalUnreadChats}
                  </span>
                )}
                {typeof t.badge === 'number' && t.badge > 0 && (
                  <span
                    className={`text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums shrink-0 ${
                      active ? 'bg-[#062E54] text-[#F5A600]' : 'bg-white/15 text-white'
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
          <div className="pt-2.5 mt-2 border-t border-white/10 px-2 pb-1">
            <p className="text-[10px] leading-relaxed text-white/55">
              Data terisolasi khusus untuk perusahaan Anda. Super Admin Karierku tetap dapat
              memantau seluruh aktivitas rekrutmen.
            </p>
          </div>
        </nav>
      </aside>

      {/* Content Area */}
      <div className="flex-1 min-w-0 w-full space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-200">
          <div>
            <p className="text-[11px] font-semibold text-[#083F70]">ATS &amp; Laporan /</p>
            <h1 className="text-xl font-bold text-slate-900">{activeLabel}</h1>
          </div>
          <span className="text-xs text-slate-500">
            Perusahaan: <strong className="text-slate-800">{companyName}</strong>
          </span>
        </div>

      {tab === 'dashboard' && (
        <AdminRecruitmentDashboard
          jobs={jobs}
          applications={applications}
          requisitions={requisitions}
          meetings={meetings}
          onNavigateTab={(t) => {
            if (t === 'meetings') setTab('rap');
            else setTab(t);
          }}
          onOpenApplicationsWithStatus={(st) => {
            setStatusFilter(st);
            setTab('applications');
          }}
          onSelectApplication={(appId) => {
            setSelectedAppId(appId);
            setTab('applications');
          }}
        />
      )}

      {tab === 'requisitions' && (
        <AdminRequisitionsTab
          requisitions={requisitions}
          isLoading={isLoading}
          canWrite={canWrite}
          onSaveRequisition={(data, existingId) =>
            onSaveRequisition({ ...data, companyId }, existingId)
          }
          onDeleteRequisition={onDeleteRequisition}
        />
      )}

      {tab === 'turnover' && (
        <AdminTurnoverTab
          records={turnoverRecords}
          isLoading={isLoading}
          canWrite={canWrite}
          onSave={(data, existingId) => onSaveTurnover({ ...data, companyId }, existingId)}
          onDelete={onDeleteTurnover}
        />
      )}

      {tab === 'jobs' && (
        <AdminJobsTab
          jobs={jobs}
          applications={applications}
          jobsLoading={isLoading}
          isUsingPreviewJobs={false}
          canWrite={canWrite}
          isSeedingJobs={false}
          onSeedBaselineJobs={async () => {
            onNotify('Gunakan tombol "Buat iklan lowongan" untuk memasang loker baru perusahaan.');
          }}
          onOpenCreateJob={() =>
            onOpenCreateJob
              ? onOpenCreateJob()
              : onNotify('Gunakan tombol "Buat iklan lowongan" di menu Lowongan Kerja.')
          }
          onOpenEditJob={(job) =>
            onOpenEditJob
              ? onOpenEditJob(job)
              : onNotify('Buka tab Lowongan Kerja untuk mengubah iklan.')
          }
          onToggleJobPublish={(job) =>
            onSaveJob(
              {
                title: job.title,
                companyName: job.companyName,
                category: job.category,
                employmentType: job.employmentType,
                workMode: job.workMode,
                location: job.location,
                salaryRange: job.salaryRange,
                deadline: job.deadline,
                summary: job.summary,
                requirements: job.requirements,
                applyUrl: job.applyUrl,
                applyEmail: job.applyEmail,
                applyWhatsapp: job.applyWhatsapp,
                status: job.status,
                isPublished: !job.isPublished,
                companyId: job.companyId || companyId,
                companyLogoUrl: job.companyLogoUrl || '',
              },
              job.id,
            )
          }
          onUpdateJobStatus={(job, status) =>
            onSaveJob(
              {
                title: job.title,
                companyName: job.companyName,
                category: job.category,
                employmentType: job.employmentType,
                workMode: job.workMode,
                location: job.location,
                salaryRange: job.salaryRange,
                deadline: job.deadline,
                summary: job.summary,
                requirements: job.requirements,
                applyUrl: job.applyUrl,
                applyEmail: job.applyEmail,
                applyWhatsapp: job.applyWhatsapp,
                status,
                isPublished: job.isPublished,
                companyId: job.companyId || companyId,
                companyLogoUrl: job.companyLogoUrl || '',
              },
              job.id,
            )
          }
          onDeleteJob={(job) => onDeleteJob(job.id)}
          onViewPublicPortal={() =>
            onViewPublicPortal
              ? onViewPublicPortal()
              : onNotify('Lowongan aktif otomatis tampil pada Job Portal website utama.')
          }
          onManageCandidates={() => setTab('applications')}
          onNotify={onNotify}
        />
      )}

      {tab === 'applications' && (
        <AdminApplicationsTab
          applications={applications}
          psychotests={psychotests}
          adminDisplayName={displayName}
          isLoading={isLoading}
          canWrite={canWrite}
          initialStatusFilter={statusFilter}
          initialSelectedAppId={selectedAppId}
          initialDetailTab={selectedDetailTab}
          fallbackCompanyId={companyId}
          unreadByAppId={unreadByAppId}
          onClearInitialFilters={() => {
            setStatusFilter('all');
            setSelectedAppId(null);
            setSelectedDetailTab(null);
            onClearInitialSelection?.();
          }}
          onUpdateApplication={onUpdateApplication}
          onAssignTest={onAssignTest}
          onScheduleInterview={(app) => {
            setPrefillCandidate(app);
            setTab('rap');
          }}
          onDeleteApplication={onDeleteApplication}
        />
      )}

      {tab === 'applicants' && (
        <AdminApplicantsTab
          applications={applications}
          jobs={jobs}
          isLoading={isLoading}
          publicOnly={true}
          onOpenApplication={(appId) => {
            setSelectedAppId(appId);
            setTab('applications');
          }}
        />
      )}

      {tab === 'rap' && (
        <AdminMeetingsTab
          meetings={meetings}
          isLoading={isLoading}
          canWrite={canWrite}
          prefillCandidate={prefillCandidate}
          onClearPrefill={() => setPrefillCandidate(null)}
          onSaveMeeting={(data, existingId) =>
            onSaveMeeting({ ...data, companyId }, existingId)
          }
          onUpdateMeetingStatus={onUpdateMeetingStatus}
          onDeleteMeeting={onDeleteMeeting}
        />
      )}
      </div>
    </div>
  );
}
