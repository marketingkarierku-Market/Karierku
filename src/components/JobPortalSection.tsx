import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  ArrowUpRight,
  Bookmark,
  Building2,
  Check,
  CheckCircle2,
  MapPin,
  Maximize2,
  Minimize2,
  Minus,
  Plus,
  Search,
  Send,
  Share2,
  UserPlus,
  X,
} from 'lucide-react';
import {
  APPLICATION_SOURCES,
  EDUCATION_LEVELS,
  JOB_CATEGORY_LABELS,
  JOB_TYPE_LABELS,
  JOB_WORK_MODE_LABELS,
  buildJobBroadcastText,
  formatDateToLocalIso,
  formatJobDeadlineId,
  getCompanyInitials,
  isJobExpiredBySystem,
  validateJobApplicationInput,
  validateStrictEmail,
  type ApplicationSource,
  type CompanyRecord,
  type EducationLevel,
  type JobApplicationFormInput,
  type JobCategory,
  type JobEmploymentType,
  type JobVacancyRecord,
  type JobWorkMode,
  type PendingClaimApplication,
} from '../types/karierku';

interface JobPortalSectionProps {
  jobs: JobVacancyRecord[];
  companies?: CompanyRecord[];
  isLoading: boolean;
  isUsingPreviewJobs: boolean;
  errorMessage: string | null;
  savedJobIds?: Set<string>;
  onOpenAdmin: () => void;
  onOpenEmployerPortal?: () => void;
  onSubmitJobInquiry: () => void;
  onSubmitApplication: (
    input: JobApplicationFormInput,
  ) => Promise<{ applicationId: string; applicationNumber: string }>;
  onOpenCandidatePortal: (job?: JobVacancyRecord) => void;
  onOpenCandidateRegister: (claim: PendingClaimApplication) => void;
  onToggleSaveJob?: (job: JobVacancyRecord) => Promise<void>;
  onNotify: (msg: string) => void;
}

const JOB_CATEGORIES: JobCategory[] = [
  'hr_admin',
  'it_digital',
  'sales_marketing',
  'finance',
  'operations',
  'engineering',
  'lainnya',
];

const WORK_MODE_OPTIONS: { id: JobWorkMode | 'all'; label: string }[] = [
  { id: 'all', label: 'Semua Sistem' },
  { id: 'onsite', label: 'Onsite' },
  { id: 'hybrid', label: 'Hybrid' },
  { id: 'remote', label: 'Remote' },
];

interface EmptyAppForm {
  fullName: string;
  email: string;
  phone: string;
  city: string;
  educationLevel: EducationLevel;
  institution: string;
  major: string;
  graduationYear: string;
  gpa: string;
  experienceYears: string;
  skills: string;
  cvUrl: string;
  portfolioUrl: string;
  coverNote: string;
  source: ApplicationSource;
}

const INITIAL_APP_FORM: EmptyAppForm = {
  fullName: '',
  email: '',
  phone: '',
  city: '',
  educationLevel: 'D4/S1',
  institution: '',
  major: '',
  graduationYear: '',
  gpa: '',
  experienceYears: '0',
  skills: '',
  cvUrl: '',
  portfolioUrl: '',
  coverNote: '',
  source: 'Website Karierku',
};

function CompanyLogoBadge({
  companyName,
  logoUrl,
  size = 'md',
}: {
  companyName: string;
  logoUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  const dim = size === 'sm' ? 'w-9 h-9 text-xs' : size === 'lg' ? 'w-12 h-12 text-sm' : 'w-11 h-11 text-xs';
  if (logoUrl && /^https:\/\/|^data:image\/(png|jpe?g|webp);base64,/i.test(logoUrl)) {
    return (
      <div
        className={`${dim} rounded-lg bg-white border border-slate-200 overflow-hidden flex items-center justify-center shrink-0`}
      >
        <img
          src={logoUrl}
          alt={`Logo ${companyName}`}
          className="w-full h-full object-contain p-0.5"
        />
      </div>
    );
  }
  return (
    <div
      aria-hidden="true"
      className={`${dim} rounded-lg bg-[#083F70]/10 border border-[#083F70]/20 text-[#083F70] font-bold flex items-center justify-center shrink-0 select-none`}
    >
      {getCompanyInitials(companyName)}
    </div>
  );
}

export function JobPortalSection({
  jobs,
  companies = [],
  isLoading,
  isUsingPreviewJobs,
  errorMessage,
  savedJobIds,
  onOpenAdmin,
  onOpenEmployerPortal,
  onSubmitJobInquiry,
  onSubmitApplication,
  onOpenCandidatePortal,
  onOpenCandidateRegister,
  onToggleSaveJob,
  onNotify,
}: JobPortalSectionProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<JobCategory | 'all'>('all');
  const [workModeFilter, setWorkModeFilter] = useState<JobWorkMode | 'all'>('all');
  const [typeFilter, setTypeFilter] = useState<JobEmploymentType | 'all'>('all');
  const [selectedJob, setSelectedJob] = useState<JobVacancyRecord | null>(null);
  const [windowMode, setWindowMode] = useState<'popup' | 'maximized' | 'minimized'>('popup');
  const [modalTab, setModalTab] = useState<'detail' | 'apply'>('detail');
  const [appForm, setAppForm] = useState<EmptyAppForm>(INITIAL_APP_FORM);
  const [appEmailTouched, setAppEmailTouched] = useState(false);
  const [appError, setAppError] = useState<string | null>(null);
  const [appSubmitting, setAppSubmitting] = useState(false);
  const [submittedClaim, setSubmittedClaim] = useState<PendingClaimApplication | null>(null);
  const [copiedJobId, setCopiedJobId] = useState<string | null>(null);

  const companyById = useMemo(() => {
    const map = new Map<string, CompanyRecord>();
    for (const c of companies) map.set(c.id, c);
    return map;
  }, [companies]);

  const companyByName = useMemo(() => {
    const map = new Map<string, CompanyRecord>();
    for (const c of companies) map.set(c.name.trim().toLowerCase(), c);
    return map;
  }, [companies]);

  const resolveJobLogoUrl = (job: JobVacancyRecord): string => {
    if (job.companyLogoUrl) return job.companyLogoUrl;
    if (job.companyId && companyById.get(job.companyId)?.logoUrl) {
      return companyById.get(job.companyId)!.logoUrl;
    }
    return companyByName.get(job.companyName.trim().toLowerCase())?.logoUrl || '';
  };

  const inlineEmailError = appEmailTouched || appForm.email.trim().length > 0
    ? validateStrictEmail(appForm.email)
    : null;

  const openJobModal = (job: JobVacancyRecord, tab: 'detail' | 'apply' = 'detail') => {
    setSelectedJob(job);
    setWindowMode('popup');
    setModalTab(tab);
    setAppError(null);
    setAppEmailTouched(false);
    setSubmittedClaim(null);
  };

  const handleApplySubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!selectedJob) return;
    const expNum = Number.parseInt(appForm.experienceYears || '0', 10);
    const payload: JobApplicationFormInput = {
      jobId: selectedJob.isPreviewOnly ? '' : selectedJob.id,
      jobTitle: selectedJob.title,
      companyName: selectedJob.companyName,
      companyId: selectedJob.companyId || '',
      fullName: appForm.fullName.trim(),
      email: appForm.email.trim().toLowerCase(),
      phone: appForm.phone.trim(),
      city: appForm.city.trim(),
      educationLevel: appForm.educationLevel,
      institution: appForm.institution.trim(),
      major: appForm.major.trim(),
      graduationYear: appForm.graduationYear.trim(),
      gpa: appForm.gpa.trim(),
      experienceYears: Number.isNaN(expNum) ? 0 : Math.max(0, Math.min(50, expNum)),
      skills: appForm.skills.trim(),
      cvUrl: appForm.cvUrl.trim(),
      portfolioUrl: appForm.portfolioUrl.trim(),
      coverNote: appForm.coverNote.trim(),
      source: appForm.source,
    };

    setAppEmailTouched(true);
    const err = validateJobApplicationInput(payload);
    if (err) {
      setAppError(err);
      return;
    }

    setAppError(null);
    setAppSubmitting(true);
    try {
      const { applicationId, applicationNumber } = await onSubmitApplication(payload);
      setSubmittedClaim({
        id: applicationId,
        applicationNumber,
        fullName: payload.fullName,
        email: payload.email,
        phone: payload.phone,
        jobTitle: payload.jobTitle,
        companyName: payload.companyName,
      });
      setAppForm(INITIAL_APP_FORM);
    } catch (submitErr) {
      setAppError(
        submitErr instanceof Error
          ? submitErr.message
          : 'Gagal mengirim lamaran. Silakan periksa data Anda dan coba lagi.',
      );
    } finally {
      setAppSubmitting(false);
    }
  };

  // Only show active, published, and non-expired job postings on the public portal
  const todayIso = formatDateToLocalIso(new Date());
  const publicJobs = useMemo(
    () =>
      jobs.filter(
        (job) =>
          job.isPublished &&
          job.status === 'aktif' &&
          (Boolean(job.isPreviewOnly) || !isJobExpiredBySystem(job, todayIso)),
      ),
    [jobs, todayIso],
  );

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return publicJobs.filter((job) => {
      if (categoryFilter !== 'all' && job.category !== categoryFilter) return false;
      if (workModeFilter !== 'all' && job.workMode !== workModeFilter) return false;
      if (typeFilter !== 'all' && job.employmentType !== typeFilter) return false;
      if (!q) return true;
      return (
        job.title.toLowerCase().includes(q) ||
        job.companyName.toLowerCase().includes(q) ||
        job.location.toLowerCase().includes(q) ||
        JOB_CATEGORY_LABELS[job.category].toLowerCase().includes(q)
      );
    });
  }, [publicJobs, searchQuery, categoryFilter, workModeFilter, typeFilter]);

  const companyCount = useMemo(
    () => new Set(publicJobs.map((j) => j.companyName.trim().toLowerCase())).size,
    [publicJobs],
  );

  const remoteHybridCount = useMemo(
    () => publicJobs.filter((j) => j.workMode === 'remote' || j.workMode === 'hybrid').length,
    [publicJobs],
  );

  useEffect(() => {
    if (!selectedJob || windowMode === 'minimized') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setSelectedJob(null);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [selectedJob, windowMode]);

  const handleCopyShareText = async (job: JobVacancyRecord) => {
    try {
      await navigator.clipboard.writeText(buildJobBroadcastText(job));
      setCopiedJobId(job.id);
      onNotify(`Info lowongan "${job.title}" disalin dan siap dibagikan.`);
      window.setTimeout(() => {
        setCopiedJobId((curr) => (curr === job.id ? null : curr));
      }, 2400);
    } catch {
      onNotify('Tidak dapat menyalin otomatis. Silakan salin detail dari modal lowongan.');
    }
  };

  const requirementsList = useMemo(() => {
    if (!selectedJob?.requirements.trim()) return [];
    return selectedJob.requirements
      .split('\n')
      .map((line) => line.replace(/^[-•*]\s*/, '').trim())
      .filter(Boolean);
  }, [selectedJob]);

  return (
    <section
      id="job-portal"
      className="py-16 lg:py-20 bg-slate-50 border-b border-slate-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#083F70]">Job Portal Karierku</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Informasi lowongan kerja terbaru &amp; terverifikasi
            </h2>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              Jelajahi peluang karier dari perusahaan mitra yang dipublikasikan langsung melalui
              Admin CMS Karierku. Setiap lowongan dapat langsung dilamar dan dibagikan ke jejaring
              Anda.
            </p>
            <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 tabular-nums">
              <span className="font-semibold text-slate-800">{publicJobs.length} loker aktif</span>
              <span aria-hidden="true">·</span>
              <span>{companyCount} perusahaan membuka posisi</span>
              <span aria-hidden="true">·</span>
              <span>{remoteHybridCount} posisi Remote / Hybrid</span>
              {isUsingPreviewJobs && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#083F70] font-medium">
                    Menampilkan pratinjau loker awal
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onSubmitJobInquiry}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-800 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              Ajukan Loker Perusahaan
            </button>
            <button
              type="button"
              onClick={onOpenEmployerPortal || onOpenAdmin}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" />
              {onOpenEmployerPortal ? 'Posting Loker (Perusahaan)' : 'Posting Loker (Admin)'}
            </button>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="mt-8 bg-white border border-slate-200 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search
              aria-hidden="true"
              className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari posisi, nama perusahaan, atau kota..."
              aria-label="Cari lowongan kerja"
              className="w-full h-10 pl-10 pr-3.5 text-sm bg-slate-50 border border-slate-300 rounded-lg text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Filter kategori lowongan"
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as JobCategory | 'all')}
              className="h-10 px-3 text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
            >
              <option value="all">Semua Bidang</option>
              {JOB_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {JOB_CATEGORY_LABELS[cat]}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter tipe pekerjaan"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as JobEmploymentType | 'all')}
              className="h-10 px-3 text-xs font-medium bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
            >
              <option value="all">Semua Tipe</option>
              {(
                ['full_time', 'part_time', 'contract', 'internship', 'freelance'] as JobEmploymentType[]
              ).map((tp) => (
                <option key={tp} value={tp}>
                  {JOB_TYPE_LABELS[tp]}
                </option>
              ))}
            </select>

            <div
              role="tablist"
              aria-label="Filter sistem kerja"
              className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto max-w-full"
            >
              {WORK_MODE_OPTIONS.map((opt) => {
                const active = workModeFilter === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setWorkModeFilter(opt.id)}
                    className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-white text-[#083F70] shadow-xs font-semibold'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Error / Loading / Empty / Job Cards Grid */}
        {errorMessage && (
          <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
            {errorMessage}
          </div>
        )}

        {isLoading ? (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-5">
            {[1, 2, 3, 4].map((skeleton) => (
              <div
                key={skeleton}
                className="bg-white border border-slate-200 rounded-xl p-6 h-48 animate-pulse"
              />
            ))}
          </div>
        ) : filteredJobs.length === 0 ? (
          <div className="mt-8 bg-white border border-slate-200 rounded-xl p-10 text-center">
            <p className="text-base font-semibold text-slate-900">
              Tidak ada lowongan yang sesuai pencarian
            </p>
            <p className="mt-1.5 text-sm text-slate-600">
              Coba ubah kata kunci, bidang pekerjaan, atau tampilkan semua sistem kerja.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCategoryFilter('all');
                setWorkModeFilter('all');
                setTypeFilter('all');
              }}
              className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] transition-colors cursor-pointer"
            >
              Reset Filter Loker
            </button>
          </div>
        ) : (
          <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredJobs.map((job) => (
              <article
                key={job.id}
                onClick={() => openJobModal(job, 'detail')}
                className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-5 cursor-pointer hover:border-[#083F70]/50 transition-colors"
              >
                <div className="flex items-start gap-3.5">
                  <CompanyLogoBadge
                    companyName={job.companyName}
                    logoUrl={resolveJobLogoUrl(job)}
                    size="md"
                  />
                  <div className="min-w-0 flex-1">
                    {/* Quiet unboxed metadata line (zero pills) */}
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                      <span className="font-semibold text-[#083F70]">
                        {JOB_CATEGORY_LABELS[job.category]}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{JOB_TYPE_LABELS[job.employmentType]}</span>
                      <span aria-hidden="true">·</span>
                      <span>{JOB_WORK_MODE_LABELS[job.workMode]}</span>
                    </div>

                    <h3 className="mt-1.5 text-xl font-bold text-slate-900 leading-snug">
                      {job.title}
                    </h3>

                    <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-slate-600">
                      <span className="inline-flex items-center gap-1.5 font-medium text-slate-800">
                        <Building2 className="w-4 h-4 text-slate-400 shrink-0" />
                        {job.companyName}
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-slate-400 shrink-0" />
                        {job.location}
                      </span>
                    </div>
                  </div>
                </div>

                  <p className="mt-3 text-sm text-slate-600 leading-relaxed line-clamp-2">
                    {job.summary}
                  </p>

                <div className="pt-4 border-t border-slate-100 flex flex-wrap items-end justify-between gap-4">
                  <div className="text-xs">
                    <p className="font-mono font-semibold text-slate-900 tabular-nums">
                      {job.salaryRange || 'Gaji dibicarakan saat wawancara'}
                    </p>
                    <p className="text-slate-500 mt-0.5 tabular-nums">
                      Batas akhir: {formatJobDeadlineId(job.deadline)}
                    </p>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleCopyShareText(job);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-[#083F70] transition-colors cursor-pointer whitespace-nowrap"
                      title="Salin info loker untuk dibagikan"
                    >
                      {copiedJobId === job.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" />
                          <span className="text-emerald-700">Disalin</span>
                        </>
                      ) : (
                        <>
                          <Share2 className="w-3.5 h-3.5" />
                          Bagikan
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openJobModal(job, 'apply');
                      }}
                      className="inline-flex items-center gap-1 text-sm font-semibold text-[#083F70] hover:text-[#0E5696] transition-colors cursor-pointer whitespace-nowrap"
                    >
                      Detail &amp; Lamar
                      <ArrowUpRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Accessible Job Detail & Direct Apply Modal (with Minimize & Maximize) */}
      {selectedJob && windowMode === 'minimized' && (
        <div className="fixed bottom-4 right-4 z-50 w-80 max-w-[calc(100vw-2rem)] bg-[#083F70] text-white rounded-xl shadow-2xl border border-white/15 p-3 flex items-center gap-3">
          <CompanyLogoBadge
            companyName={selectedJob.companyName}
            logoUrl={resolveJobLogoUrl(selectedJob)}
            size="sm"
          />
          <button
            type="button"
            onClick={() => setWindowMode('popup')}
            className="min-w-0 flex-1 text-left cursor-pointer"
          >
            <p className="text-xs font-bold truncate">{selectedJob.title}</p>
            <p className="text-[11px] text-white/75 truncate">{selectedJob.companyName}</p>
          </button>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setWindowMode('popup')}
              title="Pulihkan jendela popup"
              aria-label="Pulihkan jendela"
              className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-white/15 cursor-pointer"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setSelectedJob(null)}
              title="Tutup"
              aria-label="Tutup detail lowongan"
              className="w-7 h-7 rounded-md flex items-center justify-center hover:bg-white/15 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {selectedJob && windowMode !== 'minimized' && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="job-detail-title"
          className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-900/55 ${
            windowMode === 'maximized' ? 'p-0 sm:p-2' : 'p-4'
          }`}
          onClick={() => setSelectedJob(null)}
        >
          <div
            className={`flex flex-col bg-white border border-slate-200 overflow-hidden shadow-xl transition-all ${
              windowMode === 'maximized'
                ? 'w-full h-full sm:rounded-xl max-w-none max-h-none'
                : 'w-full max-w-2xl max-h-[90vh] rounded-2xl'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-5 border-b border-slate-200 bg-[#083F70] text-white flex items-start justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-x-2 text-xs text-white/80">
                  <span className="font-semibold text-[#F5A600]">
                    {JOB_CATEGORY_LABELS[selectedJob.category]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{JOB_TYPE_LABELS[selectedJob.employmentType]}</span>
                  <span aria-hidden="true">·</span>
                  <span>{JOB_WORK_MODE_LABELS[selectedJob.workMode]}</span>
                </div>
                <h3
                  id="job-detail-title"
                  className="mt-1.5 text-xl sm:text-2xl font-bold leading-snug"
                >
                  {selectedJob.title}
                </h3>
                <div className="mt-2.5 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-lg bg-white overflow-hidden flex items-center justify-center shrink-0 border border-white/25">
                    {resolveJobLogoUrl(selectedJob) ? (
                      <img
                        src={resolveJobLogoUrl(selectedJob)}
                        alt={`Logo ${selectedJob.companyName}`}
                        className="w-full h-full object-contain p-0.5"
                      />
                    ) : (
                      <span className="text-xs font-bold text-[#083F70]">
                        {getCompanyInitials(selectedJob.companyName)}
                      </span>
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-white truncate">
                      {selectedJob.companyName}
                    </p>
                    <p className="text-xs text-white/80 truncate flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      {selectedJob.location}
                    </p>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => setWindowMode('minimized')}
                  title="Minimize jendela"
                  aria-label="Minimize detail lowongan"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white/85 hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setWindowMode((prev) => (prev === 'maximized' ? 'popup' : 'maximized'))
                  }
                  title={windowMode === 'maximized' ? 'Kembali ke ukuran popup' : 'Maximize layar penuh'}
                  aria-label={windowMode === 'maximized' ? 'Restore ukuran popup' : 'Maximize detail lowongan'}
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white/85 hover:bg-white/15 transition-colors cursor-pointer"
                >
                  {windowMode === 'maximized' ? (
                    <Minimize2 className="w-4 h-4" />
                  ) : (
                    <Maximize2 className="w-4 h-4" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedJob(null)}
                  aria-label="Tutup detail lowongan"
                  className="w-8 h-8 rounded-lg flex items-center justify-center text-white/85 hover:bg-white/15 transition-colors cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            {/* Modal Tabs */}
            <div className="px-6 bg-slate-50 border-b border-slate-200 flex items-center gap-6 shrink-0">
              <button
                type="button"
                onClick={() => setModalTab('detail')}
                className={`py-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                  modalTab === 'detail'
                    ? 'border-[#083F70] text-[#083F70]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                Detail Lowongan
              </button>
              <button
                type="button"
                onClick={() => setModalTab('apply')}
                className={`py-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
                  modalTab === 'apply'
                    ? 'border-[#F5A600] text-[#083F70]'
                    : 'border-transparent text-slate-500 hover:text-slate-800'
                }`}
              >
                Lamar Langsung di Karierku
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-6">
              {modalTab === 'detail' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-5 border-b border-slate-100 text-sm">
                    <div>
                      <p className="text-xs text-slate-500">Estimasi Kompensasi</p>
                      <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                        {selectedJob.salaryRange || 'Dibicarakan saat wawancara'}
                      </p>
                    </div>
                    <div>
                      <p className="text-xs text-slate-500">Batas Akhir Lamaran</p>
                      <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                        {formatJobDeadlineId(selectedJob.deadline)}
                      </p>
                    </div>
                  </div>

                  <div>
                    <h4 className="text-sm font-bold text-slate-900 mb-2">Deskripsi Pekerjaan</h4>
                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                      {selectedJob.summary}
                    </p>
                  </div>

                  {requirementsList.length > 0 && (
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 mb-2.5">Kualifikasi Utama</h4>
                      <ul className="space-y-2 text-sm text-slate-700">
                        {requirementsList.map((req, idx) => (
                          <li key={idx} className="flex items-start gap-2.5">
                            <Check className="w-4 h-4 text-[#083F70] shrink-0 mt-0.5" />
                            <span>{req}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  <div className="pt-4 border-t border-slate-100">
                    <h4 className="text-sm font-bold text-slate-900 mb-3">Kanal Lamaran Resmi</h4>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setModalTab('apply')}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Send className="w-4 h-4" />
                        Lamar via Karierku ATS
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const target = selectedJob;
                          setSelectedJob(null);
                          onOpenCandidatePortal(target);
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <UserPlus className="w-4 h-4" />
                        Lamar Online
                      </button>

                      {onToggleSaveJob && !selectedJob.isPreviewOnly && (
                        <button
                          type="button"
                          onClick={() => void onToggleSaveJob(selectedJob)}
                          className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-sm font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                            savedJobIds?.has(selectedJob.id)
                              ? 'bg-amber-50 text-[#083F70] border-[#F5A600]'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <Bookmark
                            className={`w-4 h-4 ${
                              savedJobIds?.has(selectedJob.id) ? 'fill-[#F5A600] text-[#F5A600]' : ''
                            }`}
                          />
                          {savedJobIds?.has(selectedJob.id) ? 'Tersimpan' : 'Simpan'}
                        </button>
                      )}
                    </div>
                    <p className="mt-2.5 text-xs text-slate-500">
                      Seluruh proses seleksi, undangan interview online/offline, psikotes, dan
                      komunikasi HR terintegrasi langsung di aplikasi Karierku.
                    </p>
                  </div>
                </>
              ) : submittedClaim ? (
                <div className="py-5 text-center space-y-4">
                  <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                  <div>
                    <h4 className="text-xl font-bold text-slate-900">
                      Lamaran Berhasil Terkirim
                    </h4>
                    <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
                      Data lamaran Anda untuk posisi <strong>{selectedJob.title}</strong> di{' '}
                      <strong>{selectedJob.companyName}</strong> telah masuk ke sistem seleksi
                      Karierku.
                    </p>
                  </div>
                  <div className="inline-block px-5 py-3 bg-slate-50 border border-slate-200 rounded-xl">
                    <p className="text-xs text-slate-500">Nomor Referensi Lamaran</p>
                    <p className="mt-0.5 font-mono text-lg font-bold text-[#083F70] tabular-nums">
                      {submittedClaim.applicationNumber}
                    </p>
                  </div>

                  {/* Popup CTA to immediately register Lamar Online account */}
                  <div className="max-w-md mx-auto p-4 bg-amber-50 border border-amber-200 rounded-xl text-left space-y-3">
                    <div className="flex items-start gap-2.5">
                      <UserPlus className="w-5 h-5 text-[#083F70] shrink-0 mt-0.5" />
                      <div className="text-xs text-slate-800 space-y-1">
                        <p className="font-bold text-[#083F70]">
                          Segera Buat Akun &quot;Lamar Online&quot;
                        </p>
                        <p className="leading-relaxed text-slate-700">
                          Registrasi sekarang dengan email <strong>{submittedClaim.email}</strong>{' '}
                          agar Anda dapat memantau status lamaran ini, menerima undangan interview
                          online/offline, mengerjakan psikotes, dan chat langsung dengan tim HR.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        const claim = submittedClaim;
                        setSelectedJob(null);
                        onOpenCandidateRegister(claim);
                      }}
                      className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-bold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      Registrasi Akun Lamar Online Sekarang
                    </button>
                  </div>

                  <div>
                    <button
                      type="button"
                      onClick={() => setSelectedJob(null)}
                      className="px-5 py-2 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                    >
                      Nanti Saja &amp; Tutup
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={(e) => void handleApplySubmit(e)} className="space-y-4">
                  <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
                    Formulir ini terhubung langsung ke panel seleksi (ATS) Admin Karierku. Data
                    pribadi Anda hanya dapat diakses oleh tim rekrutmen terverifikasi.
                  </p>

                  {appError && (
                    <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                      {appError}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="app-name" className="block text-xs font-semibold text-slate-700 mb-1">
                        Nama Lengkap *
                      </label>
                      <input
                        id="app-name"
                        type="text"
                        required
                        maxLength={120}
                        value={appForm.fullName}
                        onChange={(e) => setAppForm((p) => ({ ...p, fullName: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                      />
                    </div>
                    <div>
                      <label htmlFor="app-email" className="block text-xs font-semibold text-slate-700 mb-1">
                        Email Aktif *
                      </label>
                      <input
                        id="app-email"
                        type="email"
                        required
                        maxLength={160}
                        placeholder="nama@domain.com"
                        value={appForm.email}
                        onBlur={() => setAppEmailTouched(true)}
                        onChange={(e) => setAppForm((p) => ({ ...p, email: e.target.value }))}
                        className={`w-full px-3 py-2 text-sm border rounded-lg focus:outline-none focus:ring-2 ${
                          inlineEmailError
                            ? 'border-red-400 focus:ring-red-200'
                            : 'border-slate-300 focus:ring-[#083F70]/25'
                        }`}
                      />
                      {inlineEmailError && (
                        <p className="mt-1 text-[11px] text-red-600">{inlineEmailError}</p>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label htmlFor="app-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                        WhatsApp / Telepon *
                      </label>
                      <input
                        id="app-phone"
                        type="tel"
                        required
                        maxLength={32}
                        value={appForm.phone}
                        onChange={(e) => setAppForm((p) => ({ ...p, phone: e.target.value }))}
                        placeholder="0812xxxxxxxx"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                      />
                    </div>
                    <div>
                      <label htmlFor="app-city" className="block text-xs font-semibold text-slate-700 mb-1">
                        Kota Domisili
                      </label>
                      <input
                        id="app-city"
                        type="text"
                        maxLength={100}
                        value={appForm.city}
                        onChange={(e) => setAppForm((p) => ({ ...p, city: e.target.value }))}
                        placeholder="Jakarta / Surabaya"
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                      />
                    </div>
                    <div>
                      <label htmlFor="app-source" className="block text-xs font-semibold text-slate-700 mb-1">
                        Sumber Info Loker
                      </label>
                      <select
                        id="app-source"
                        value={appForm.source}
                        onChange={(e) =>
                          setAppForm((p) => ({ ...p, source: e.target.value as ApplicationSource }))
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        {APPLICATION_SOURCES.map((src) => (
                          <option key={src} value={src}>
                            {src}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div>
                      <label htmlFor="app-edu" className="block text-xs font-semibold text-slate-700 mb-1">
                        Pendidikan *
                      </label>
                      <select
                        id="app-edu"
                        value={appForm.educationLevel}
                        onChange={(e) =>
                          setAppForm((p) => ({
                            ...p,
                            educationLevel: e.target.value as EducationLevel,
                          }))
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        {EDUCATION_LEVELS.map((lv) => (
                          <option key={lv} value={lv}>
                            {lv}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-2">
                      <label htmlFor="app-inst" className="block text-xs font-semibold text-slate-700 mb-1">
                        Universitas / Sekolah
                      </label>
                      <input
                        id="app-inst"
                        type="text"
                        maxLength={140}
                        value={appForm.institution}
                        onChange={(e) => setAppForm((p) => ({ ...p, institution: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="app-exp" className="block text-xs font-semibold text-slate-700 mb-1">
                        Pengalaman (Thn)
                      </label>
                      <input
                        id="app-exp"
                        type="number"
                        min={0}
                        max={50}
                        value={appForm.experienceYears}
                        onChange={(e) =>
                          setAppForm((p) => ({ ...p, experienceYears: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="sm:col-span-1">
                      <label htmlFor="app-major" className="block text-xs font-semibold text-slate-700 mb-1">
                        Jurusan
                      </label>
                      <input
                        id="app-major"
                        type="text"
                        maxLength={120}
                        value={appForm.major}
                        onChange={(e) => setAppForm((p) => ({ ...p, major: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="app-grad" className="block text-xs font-semibold text-slate-700 mb-1">
                        Tahun Lulus
                      </label>
                      <input
                        id="app-grad"
                        type="text"
                        maxLength={4}
                        placeholder="2026"
                        value={appForm.graduationYear}
                        onChange={(e) =>
                          setAppForm((p) => ({ ...p, graduationYear: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="app-gpa" className="block text-xs font-semibold text-slate-700 mb-1">
                        IPK / Nilai
                      </label>
                      <input
                        id="app-gpa"
                        type="text"
                        maxLength={12}
                        placeholder="3.65"
                        value={appForm.gpa}
                        onChange={(e) => setAppForm((p) => ({ ...p, gpa: e.target.value }))}
                        className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="app-skills" className="block text-xs font-semibold text-slate-700 mb-1">
                      Keahlian Utama (pisahkan dengan koma)
                    </label>
                    <input
                      id="app-skills"
                      type="text"
                      maxLength={300}
                      placeholder="Excel, Recruitment, Komunikasi, Desain..."
                      value={appForm.skills}
                      onChange={(e) => setAppForm((p) => ({ ...p, skills: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="app-cv" className="block text-xs font-semibold text-slate-700 mb-1">
                        Tautan CV (Google Drive / HTTPS)
                      </label>
                      <input
                        id="app-cv"
                        type="url"
                        maxLength={500}
                        placeholder="https://drive.google.com/..."
                        value={appForm.cvUrl}
                        onChange={(e) => setAppForm((p) => ({ ...p, cvUrl: e.target.value }))}
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                    <div>
                      <label htmlFor="app-port" className="block text-xs font-semibold text-slate-700 mb-1">
                        Tautan LinkedIn / Portofolio
                      </label>
                      <input
                        id="app-port"
                        type="url"
                        maxLength={500}
                        placeholder="https://linkedin.com/in/..."
                        value={appForm.portfolioUrl}
                        onChange={(e) =>
                          setAppForm((p) => ({ ...p, portfolioUrl: e.target.value }))
                        }
                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="app-note" className="block text-xs font-semibold text-slate-700 mb-1">
                      Ringkasan Diri / Motivasi
                    </label>
                    <textarea
                      id="app-note"
                      rows={3}
                      maxLength={1000}
                      placeholder="Ceritakan singkat mengapa Anda cocok untuk posisi ini..."
                      value={appForm.coverNote}
                      onChange={(e) => setAppForm((p) => ({ ...p, coverNote: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg resize-y"
                    />
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setModalTab('detail')}
                      className="px-4 py-2.5 text-sm font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      Kembali
                    </button>
                    <button
                      type="submit"
                      disabled={appSubmitting}
                      className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                      {appSubmitting ? 'Mengirim...' : 'Kirim Lamaran'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3 shrink-0">
              <button
                type="button"
                onClick={() => void handleCopyShareText(selectedJob)}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#083F70] bg-white border border-slate-300 rounded-lg hover:bg-slate-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                {copiedJobId === selectedJob.id ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-600" />
                    Teks Siar Tersalin
                  </>
                ) : (
                  <>
                    <Share2 className="w-3.5 h-3.5" />
                    Salin &amp; Bagikan Info Loker
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setSelectedJob(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
