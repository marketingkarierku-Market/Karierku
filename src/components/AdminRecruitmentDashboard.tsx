import { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, ArrowUpRight, FileText } from 'lucide-react';
import {
  APPLICATION_SOURCES,
  APPLICATION_STATUS_LABELS,
  MONTH_SHORT_ID,
  formatNumberId,
  formatTimestampId,
  type ApplicationSource,
  type ApplicationStatus,
  type InterviewMeetingRecord,
  type JobApplicationRecord,
  type JobRequisitionRecord,
  type JobVacancyRecord,
} from '../types/karierku';

interface AdminRecruitmentDashboardProps {
  jobs: JobVacancyRecord[];
  applications: JobApplicationRecord[];
  requisitions: JobRequisitionRecord[];
  meetings: InterviewMeetingRecord[];
  onNavigateTab: (tab: 'applications' | 'requisitions' | 'jobs' | 'meetings') => void;
  onOpenApplicationsWithStatus?: (status: ApplicationStatus | 'all') => void;
  onSelectApplication: (appId: string) => void;
}

const STATUS_TEXT_COLOR: Record<string, string> = {
  baru: 'text-slate-600',
  direview: 'text-[#083F70]',
  shortlist: 'text-[#083F70]',
  interview_hr: 'text-amber-700',
  psikotes: 'text-amber-700',
  interview_user: 'text-amber-700',
  offering: 'text-emerald-700',
  diterima: 'text-emerald-700 font-semibold',
  ditolak: 'text-red-600',
};

function getCreatedMonthIndex(ts: unknown): number | null {
  if (!ts) return null;
  let d: Date | null = null;
  if (ts instanceof Date) d = ts;
  else if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: unknown }).toDate === 'function') {
    d = (ts as { toDate: () => Date }).toDate();
  } else if (typeof ts === 'string' || typeof ts === 'number') {
    const parsed = new Date(ts);
    if (!Number.isNaN(parsed.getTime())) d = parsed;
  }
  return d ? d.getMonth() : null;
}

export function AdminRecruitmentDashboard({
  jobs,
  applications,
  requisitions,
  meetings,
  onNavigateTab,
  onOpenApplicationsWithStatus,
  onSelectApplication,
}: AdminRecruitmentDashboardProps) {
  const openApplications = (status: ApplicationStatus | 'all' = 'all') => {
    if (onOpenApplicationsWithStatus) {
      onOpenApplicationsWithStatus(status);
    } else {
      onNavigateTab('applications');
    }
  };
  const [divisionFilter, setDivisionFilter] = useState<string>('all');
  const [sourceFilter, setSourceFilter] = useState<ApplicationSource | 'all'>('all');

  const divisions = useMemo(
    () => Array.from(new Set(requisitions.map((r) => r.division))).sort(),
    [requisitions],
  );

  const filteredReqs = useMemo(
    () =>
      divisionFilter === 'all'
        ? requisitions
        : requisitions.filter((r) => r.division === divisionFilter),
    [requisitions, divisionFilter],
  );

  const filteredApps = useMemo(
    () =>
      sourceFilter === 'all'
        ? applications
        : applications.filter((a) => a.source === sourceFilter),
    [applications, sourceFilter],
  );

  const kpis = useMemo(() => {
    const hcApproved = filteredReqs.reduce((acc, r) => acc + r.targetHeadcount, 0);
    const hcFulfilled = filteredReqs.reduce((acc, r) => acc + r.fulfilledCount, 0);
    const fulfillmentPct = hcApproved > 0 ? Math.round((hcFulfilled / hcApproved) * 100) : 0;
    const totalApps = filteredApps.length;
    const hired = filteredApps.filter((a) => a.status === 'diterima').length;
    const offeringOrHired = filteredApps.filter(
      (a) => a.status === 'offering' || a.status === 'diterima',
    ).length;
    const offerAcceptPct = offeringOrHired > 0 ? Math.round((hired / offeringOrHired) * 100) : 0;
    const reviewed = filteredApps.filter((a) => a.status !== 'baru').length;
    const reviewPct = totalApps > 0 ? Math.round((reviewed / totalApps) * 100) : 0;
    const activeJobs = jobs.filter((j) => j.isPublished && j.status === 'aktif').length;
    const upcomingMeetings = meetings.filter((m) => m.status === 'dijadwalkan').length;

    return {
      hcApproved,
      hcFulfilled,
      fulfillmentPct,
      totalApps,
      hired,
      offerAcceptPct,
      reviewPct,
      activeJobs,
      upcomingMeetings,
    };
  }, [filteredReqs, filteredApps, jobs, meetings]);

  const divisionChartData = useMemo(() => {
    const map = new Map<string, { divisi: string; Approved: number; Hired: number }>();
    filteredReqs.forEach((r) => {
      const curr = map.get(r.division) ?? { divisi: r.division, Approved: 0, Hired: 0 };
      curr.Approved += r.targetHeadcount;
      curr.Hired += r.fulfilledCount;
      map.set(r.division, curr);
    });
    return Array.from(map.values());
  }, [filteredReqs]);

  const funnelChartData = useMemo(() => {
    const stages = [
      { key: 'baru', label: 'Lamaran' },
      { key: 'shortlist', label: 'Shortlist' },
      { key: 'interview_hr', label: 'Int. HR' },
      { key: 'psikotes', label: 'Psikotes' },
      { key: 'interview_user', label: 'Int. User' },
      { key: 'offering', label: 'Offering' },
      { key: 'diterima', label: 'Hired' },
    ];
    return stages.map((st, idx) => {
      if (idx === 0) return { stage: st.label, Kandidat: filteredApps.length };
      const order: Record<string, number> = {
        baru: 0,
        direview: 1,
        shortlist: 2,
        interview_hr: 3,
        psikotes: 4,
        interview_user: 5,
        offering: 6,
        diterima: 7,
        ditolak: -1,
      };
      const targetOrder = order[st.key] ?? 0;
      const count = filteredApps.filter((a) => (order[a.status] ?? -1) >= targetOrder).length;
      return { stage: st.label, Kandidat: count };
    });
  }, [filteredApps]);

  const monthlyTrendData = useMemo(() => {
    const buckets = MONTH_SHORT_ID.map((label) => ({ bulan: label, Lamaran: 0, Hired: 0 }));
    filteredApps.forEach((a) => {
      const mIdx = getCreatedMonthIndex(a.createdAt);
      if (mIdx !== null && buckets[mIdx]) {
        buckets[mIdx].Lamaran += 1;
        if (a.status === 'diterima') buckets[mIdx].Hired += 1;
      }
    });
    return buckets;
  }, [filteredApps]);

  const sourceChartData = useMemo(() => {
    const map = new Map<string, { sumber: string; Lamaran: number; Hired: number }>();
    filteredApps.forEach((a) => {
      const curr = map.get(a.source) ?? { sumber: a.source, Lamaran: 0, Hired: 0 };
      curr.Lamaran += 1;
      if (a.status === 'diterima') curr.Hired += 1;
      map.set(a.source, curr);
    });
    return Array.from(map.values()).sort((a, b) => b.Lamaran - a.Lamaran);
  }, [filteredApps]);

  const latestApps = useMemo(() => filteredApps.slice(0, 9), [filteredApps]);

  return (
    <div className="space-y-6">
      {/* Header & Filters */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Dashboard Rekrutmen &amp; ATS
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Ringkasan real-time pemenuhan headcount, pipeline kandidat, dan konversi sumber pelamar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <select
            aria-label="Filter divisi"
            value={divisionFilter}
            onChange={(e) => setDivisionFilter(e.target.value)}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-800"
          >
            <option value="all">Semua Divisi</option>
            {divisions.map((div) => (
              <option key={div} value={div}>
                {div}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter sumber kandidat"
            value={sourceFilter}
            onChange={(e) => setSourceFilter(e.target.value as ApplicationSource | 'all')}
            className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 rounded-lg text-slate-800"
          >
            <option value="all">Semua Sumber</option>
            {APPLICATION_SOURCES.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* KPI Grid (6 clickable metrics, Karierku Amber/Navy/Emerald top accent) */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4">
        <button
          type="button"
          onClick={() => onNavigateTab('requisitions')}
          title="Buka Kebutuhan Rekrutmen"
          className="group text-left bg-white border border-slate-200 border-t-4 border-t-[#F5A600] rounded-xl p-4 hover:border-[#F5A600] hover:shadow-sm transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#083F70]/40"
        >
          <div className="flex items-center justify-between gap-1">
            <p className="text-xs font-medium text-slate-500 group-hover:text-slate-800 transition-colors">
              HC Disetujui
            </p>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#083F70] transition-colors shrink-0" />
          </div>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatNumberId(kpis.hcApproved)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 group-hover:text-[#083F70] transition-colors">
            {kpis.hcFulfilled} terpenuhi
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigateTab('requisitions')}
          title="Lihat target & pemenuhan di Kebutuhan Rekrutmen"
          className="group text-left bg-white border border-slate-200 border-t-4 border-t-[#083F70] rounded-xl p-4 hover:border-[#083F70] hover:shadow-sm transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#083F70]/40"
        >
          <div className="flex items-center justify-between gap-1">
            <p className="text-xs font-medium text-slate-500 group-hover:text-slate-800 transition-colors">
              Pemenuhan (%)
            </p>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#083F70] transition-colors shrink-0" />
          </div>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#083F70]">
            {kpis.fulfillmentPct}%
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 group-hover:text-[#083F70] transition-colors">
            Target requisition
          </p>
        </button>

        <button
          type="button"
          onClick={() => openApplications('all')}
          title="Buka seluruh lamaran di Lamaran (ATS)"
          className="group text-left bg-white border border-slate-200 border-t-4 border-t-[#F5A600] rounded-xl p-4 hover:border-[#F5A600] hover:shadow-sm transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#083F70]/40"
        >
          <div className="flex items-center justify-between gap-1">
            <p className="text-xs font-medium text-slate-500 group-hover:text-slate-800 transition-colors">
              Total Lamaran
            </p>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#083F70] transition-colors shrink-0" />
          </div>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatNumberId(kpis.totalApps)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 group-hover:text-[#083F70] transition-colors">
            {kpis.reviewPct}% sudah direview
          </p>
        </button>

        <button
          type="button"
          onClick={() => openApplications('diterima')}
          title="Filter kandidat berstatus Diterima di ATS"
          className="group text-left bg-white border border-slate-200 border-t-4 border-t-emerald-600 rounded-xl p-4 hover:border-emerald-600 hover:shadow-sm transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600/40"
        >
          <div className="flex items-center justify-between gap-1">
            <p className="text-xs font-medium text-slate-500 group-hover:text-slate-800 transition-colors">
              Kandidat Diterima
            </p>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-emerald-700 transition-colors shrink-0" />
          </div>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {formatNumberId(kpis.hired)}
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 group-hover:text-emerald-700 transition-colors">
            Status hired di ATS
          </p>
        </button>

        <button
          type="button"
          onClick={() => openApplications('offering')}
          title="Filter kandidat tahap Offering di ATS"
          className="group text-left bg-white border border-slate-200 border-t-4 border-t-[#083F70] rounded-xl p-4 hover:border-[#083F70] hover:shadow-sm transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#083F70]/40"
        >
          <div className="flex items-center justify-between gap-1">
            <p className="text-xs font-medium text-slate-500 group-hover:text-slate-800 transition-colors">
              Offer Acceptance
            </p>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#083F70] transition-colors shrink-0" />
          </div>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {kpis.offerAcceptPct}%
          </p>
          <p className="mt-0.5 text-[11px] text-slate-500 group-hover:text-[#083F70] transition-colors">
            Hired vs Offering
          </p>
        </button>

        <div className="group bg-white border border-slate-200 border-t-4 border-t-[#F5A600] rounded-xl p-4 hover:border-[#F5A600] hover:shadow-sm transition-all">
          <button
            type="button"
            onClick={() => onNavigateTab('jobs')}
            title="Buka Lowongan Kerja"
            className="w-full flex items-center justify-between gap-1 text-left cursor-pointer"
          >
            <p className="text-xs font-medium text-slate-500 group-hover:text-slate-800 transition-colors">
              Loker &amp; Interview
            </p>
            <ArrowUpRight className="w-3.5 h-3.5 text-slate-300 group-hover:text-[#083F70] transition-colors shrink-0" />
          </button>
          <div className="mt-1 flex items-baseline gap-1.5 font-mono tabular-nums">
            <button
              type="button"
              onClick={() => onNavigateTab('jobs')}
              title="Lihat Lowongan Kerja tayang"
              className="text-2xl font-bold text-slate-900 hover:text-[#083F70] hover:underline cursor-pointer"
            >
              {kpis.activeJobs}
            </button>
            <span className="text-sm font-normal text-slate-400">/</span>
            <button
              type="button"
              onClick={() => onNavigateTab('meetings')}
              title="Lihat jadwal Meetings & Interview aktif"
              className="text-lg font-semibold text-slate-500 hover:text-[#083F70] hover:underline cursor-pointer"
            >
              {kpis.upcomingMeetings}
            </button>
          </div>
          <div className="mt-0.5 flex items-center gap-1 text-[11px] text-slate-500">
            <button
              type="button"
              onClick={() => onNavigateTab('jobs')}
              className="hover:text-[#083F70] hover:underline cursor-pointer"
            >
              Tayang
            </button>
            <span aria-hidden="true">/</span>
            <button
              type="button"
              onClick={() => onNavigateTab('meetings')}
              className="hover:text-[#083F70] hover:underline cursor-pointer"
            >
              Meet aktif
            </button>
          </div>
        </div>
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Pemenuhan per Divisi</h3>
              <p className="text-xs text-slate-500">Target disetujui vs sudah terpenuhi</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('requisitions')}
              className="text-xs font-semibold text-[#083F70] hover:underline cursor-pointer"
            >
              Kebutuhan
            </button>
          </div>
          {divisionChartData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500 bg-slate-50 rounded-lg">
              Belum ada data requisition. Tambahkan kebutuhan rekrutmen terlebih dahulu.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={divisionChartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="divisi" tick={{ fontSize: 11, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Bar dataKey="Approved" fill="#083F70" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Hired" fill="#F5A600" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="flex items-center justify-between gap-2 mb-4">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Recruitment Funnel</h3>
              <p className="text-xs text-slate-500">Akumulasi kandidat per tahapan seleksi</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('applications')}
              className="text-xs font-semibold text-[#083F70] hover:underline cursor-pointer"
            >
              Buka ATS
            </button>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={funnelChartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="stage" tick={{ fontSize: 10, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="Kandidat" fill="#F5A600" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-slate-900">Tren Lamaran &amp; Hired</h3>
            <p className="text-xs text-slate-500">Distribusi berdasarkan bulan masuk lamaran</p>
          </div>
          <div className="h-56 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlyTrendData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="bulan" tick={{ fontSize: 11, fill: '#475569' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="Lamaran"
                  stroke="#083F70"
                  fill="#083F70"
                  fillOpacity={0.12}
                  strokeWidth={2}
                />
                <Area
                  type="monotone"
                  dataKey="Hired"
                  stroke="#F5A600"
                  fill="#F5A600"
                  fillOpacity={0.18}
                  strokeWidth={2}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h3 className="text-sm font-bold text-slate-900">Konversi Sumber Kandidat</h3>
            <p className="text-xs text-slate-500">Volume lamaran dan jumlah hired per kanal</p>
          </div>
          {sourceChartData.length === 0 ? (
            <div className="h-56 flex items-center justify-center text-xs text-slate-500 bg-slate-50 rounded-lg">
              Data sumber akan muncul otomatis saat pelamar mengirim lamaran.
            </div>
          ) : (
            <div className="h-56 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={sourceChartData} margin={{ top: 4, right: 8, left: -16, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="sumber" tick={{ fontSize: 10, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
                  <Tooltip />
                  <Bar dataKey="Lamaran" fill="#083F70" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="Hired" fill="#F5A600" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* Latest Applications Grid */}
      <div className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-[#083F70]" />
            <div>
              <h3 className="text-sm font-bold text-slate-900">Lamaran Terbaru</h3>
              <p className="text-xs text-slate-500">Aktivitas terbaru dari pipeline kandidat</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('applications')}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
          >
            Lihat Semua
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {latestApps.length === 0 ? (
          <p className="text-xs text-slate-500 py-6 text-center bg-slate-50 rounded-lg">
            Belum ada lamaran masuk. Kandidat dapat melamar langsung melalui menu{' '}
            <strong>Job Portal</strong> di website publik.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
            {latestApps.map((app) => (
              <button
                key={app.id}
                type="button"
                onClick={() => onSelectApplication(app.id)}
                className="text-left p-4 bg-white border border-slate-200 rounded-xl hover:border-[#083F70]/50 transition-colors flex items-start justify-between gap-3 cursor-pointer"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-slate-900 truncate">{app.fullName}</p>
                  <p className="text-xs text-slate-600 truncate mt-0.5">{app.jobTitle}</p>
                  <p className="text-[11px] text-slate-400 mt-1 tabular-nums">
                    {formatTimestampId(app.createdAt)} · {app.source}
                  </p>
                </div>
                <span
                  className={`text-xs font-semibold shrink-0 whitespace-nowrap ${
                    STATUS_TEXT_COLOR[app.status] ?? 'text-slate-600'
                  }`}
                >
                  {APPLICATION_STATUS_LABELS[app.status]}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
