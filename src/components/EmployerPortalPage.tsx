import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Briefcase,
  Building2,
  CheckCircle2,
  ChevronDown,
  ClipboardList,
  Copy,
  CreditCard,
  Edit3,
  FileText,
  HelpCircle,
  Home,
  Image as ImageIcon,
  LayoutDashboard,
  LogOut,
  MailCheck,
  Maximize2,
  Menu,
  MessageSquare,
  Minimize2,
  Plus,
  Receipt,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Tag,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { AdminApplicantsTab } from './AdminApplicantsTab';
import {
  ChatNotificationBell,
  type ChatNotificationThread,
} from './ChatNotificationBell';
import { JobVacancyFormModal } from './JobVacancyFormModal';
import {
  EmployerAccountSettingsView,
  EmployerAppSettingsView,
  EmployerAdPricingView,
  EmployerInvoicesView,
  EmployerTeamView,
} from './employer/EmployerAccountViews';
import { EmployerSupportChatView } from './employer/EmployerSupportChatView';
import { EmployerAuthScreen } from './employer/EmployerAuthScreen';
import {
  EmployerBrandsView,
  EmployerCompanyProfileView,
} from './employer/EmployerCompanyProfileAndBrands';
import {
  EmployerHiringAdviceView,
  EmployerMarketInsightsView,
  EmployerProductsView,
} from './employer/EmployerProductsAndInsights';
import {
  EmployerAnalyticsView,
  EmployerReportsAndAtsView,
  type EmployerReportTab,
} from './employer/EmployerReportsAndAnalytics';
import {
  COMPANY_PACKAGE_PRESETS,
  COMPANY_PACKAGE_QUOTAS,
  JOB_STATUS_LABELS,
  JOB_TYPE_LABELS,
  countQuotaUsedJobs,
  formatDateToLocalIso,
  formatJobDeadlineId,
  formatRupiah,
  getCompanyInitials,
  getCompanyQuotaLimit,
  getEffectiveCompanyPackage,
  getJobDeadlineBounds,
  getPackagePresetByQuota,
  isJobExpiredBySystem,
  type CareerArticleRecord,
  type CmsItemRecord,
  type CompanyBillingInput,
  type CompanyBillingRecord,
  type CompanyBrandInput,
  type CompanyBrandRecord,
  type CompanyFormInput,
  type CompanyInvoiceRecord,
  type CompanyMemberInput,
  type CompanyMemberRecord,
  type CompanyQuotaRequestRecord,
  type CompanyRecord,
  type CompanySupportMessageRecord,
  type EmployerUserRecord,
  type Event2027Record,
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
} from '../types/karierku';

type EmployerNavView =
  | 'home'
  | 'jobs'
  | 'talent_search'
  | 'products'
  | 'hiring_advice'
  | 'market_insights'
  | 'analytics'
  | 'ats_reports'
  | 'account'
  | 'team'
  | 'invoices_unpaid'
  | 'invoices_history'
  | 'company_profile'
  | 'brands'
  | 'ad_pricing'
  | 'contact'
  | 'app_settings';

const VALID_EMPLOYER_VIEWS: readonly EmployerNavView[] = [
  'home',
  'jobs',
  'talent_search',
  'products',
  'hiring_advice',
  'market_insights',
  'analytics',
  'ats_reports',
  'account',
  'team',
  'invoices_unpaid',
  'invoices_history',
  'company_profile',
  'brands',
  'ad_pricing',
  'contact',
  'app_settings',
];

const VALID_JOBS_SUBS = ['open', 'expired', 'draft', 'previous'] as const;
const VALID_TALENT_SUBS = ['basic', 'matches'] as const;
const VALID_ANALYTICS_SUBS = ['overview', 'ads', 'talent'] as const;
const VALID_REPORT_TABS: readonly EmployerReportTab[] = [
  'dashboard',
  'requisitions',
  'turnover',
  'jobs',
  'applications',
  'applicants',
  'rap',
];

interface EmployerHashState {
  view: EmployerNavView;
  jobsSubTab: 'open' | 'expired' | 'draft' | 'previous';
  talentSubTab: 'basic' | 'matches';
  analyticsSubTab: 'overview' | 'ads' | 'talent';
  reportTab: EmployerReportTab;
  productsCat: string;
  adviceCat: string;
  insightsCat: string;
}

function parseEmployerHashState(rawHash: string): EmployerHashState {
  const base: EmployerHashState = {
    view: 'home',
    jobsSubTab: 'open',
    talentSubTab: 'basic',
    analyticsSubTab: 'overview',
    reportTab: 'dashboard',
    productsCat: 'Semua Produk',
    adviceCat: 'Semua',
    insightsCat: 'Semua',
  };
  if (!rawHash.startsWith('#perusahaan/')) return base;
  const parts = rawHash.slice('#perusahaan/'.length).split('/');
  const rawView = decodeURIComponent(parts[0] || '') as EmployerNavView;
  const rawSub = parts[1] ? decodeURIComponent(parts[1]) : '';
  if (!VALID_EMPLOYER_VIEWS.includes(rawView)) return base;
  base.view = rawView;
  if (rawView === 'jobs' && (VALID_JOBS_SUBS as readonly string[]).includes(rawSub)) {
    base.jobsSubTab = rawSub as EmployerHashState['jobsSubTab'];
  } else if (rawView === 'talent_search' && (VALID_TALENT_SUBS as readonly string[]).includes(rawSub)) {
    base.talentSubTab = rawSub as EmployerHashState['talentSubTab'];
  } else if (rawView === 'analytics' && (VALID_ANALYTICS_SUBS as readonly string[]).includes(rawSub)) {
    base.analyticsSubTab = rawSub as EmployerHashState['analyticsSubTab'];
  } else if (rawView === 'ats_reports' && (VALID_REPORT_TABS as readonly string[]).includes(rawSub)) {
    base.reportTab = rawSub as EmployerReportTab;
  } else if (rawView === 'products' && rawSub) {
    base.productsCat = rawSub;
  } else if (rawView === 'hiring_advice' && rawSub) {
    base.adviceCat = rawSub;
  } else if (rawView === 'market_insights' && rawSub) {
    base.insightsCat = rawSub;
  }
  return base;
}

function buildEmployerHash(view: EmployerNavView, sub?: string): string {
  if (view === 'home' && !sub) return '#perusahaan';
  if (sub) return `#perusahaan/${view}/${encodeURIComponent(sub)}`;
  return `#perusahaan/${view}`;
}

interface EmployerPortalPageProps {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  company: CompanyRecord | null;
  billing: CompanyBillingRecord | null;
  employerUser: EmployerUserRecord | null;
  members: CompanyMemberRecord[];
  brands: CompanyBrandRecord[];
  invoices: CompanyInvoiceRecord[];
  quotaRequests?: CompanyQuotaRequestRecord[];
  supportMessages?: CompanySupportMessageRecord[];
  jobs: JobVacancyRecord[];
  applications: JobApplicationRecord[];
  requisitions: JobRequisitionRecord[];
  turnoverRecords: TurnoverRecord[];
  meetings: InterviewMeetingRecord[];
  psychotests: PsychotestRecord[];
  cmsItems: CmsItemRecord[];
  events2027: Event2027Record[];
  careerArticles: CareerArticleRecord[];
  unreadByAppId: Record<string, number>;
  unreadThreads: ChatNotificationThread[];
  totalUnread: number;
  isLoading: boolean;
  onBackHome: () => void;
  onOpenCandidatePortal: () => void;
  onOpenAdmin: () => void;
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (input: {
    companyName: string;
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<void>;
  onCreateCompanyForExistingUser: (input: {
    companyName: string;
    fullName: string;
    phone: string;
  }) => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onResendVerification: () => Promise<void>;
  onRefreshUser: () => Promise<void>;
  onSaveCompany: (input: CompanyFormInput, syncJobsLogo?: boolean) => Promise<void>;
  onApplyDefaultLogo: (logoUrl: string) => Promise<void>;
  onSaveBilling: (input: CompanyBillingInput) => Promise<void>;
  onSavePersonalName: (displayName: string) => Promise<void>;
  onSaveMember: (input: CompanyMemberInput, existingId?: string) => Promise<void>;
  onDeleteMember: (id: string) => Promise<void>;
  onSaveBrand: (input: CompanyBrandInput, existingId?: string) => Promise<void>;
  onDeleteBrand: (id: string) => Promise<void>;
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
  onSubmitQuotaRequest?: (input: {
    requestedLimit: number;
    addedQuota?: number;
    requestedPackageQuota?: number;
    reason: string;
  }) => Promise<void>;
  onSendSupportMessage?: (body: string) => Promise<void>;
  onMarkSupportRead?: () => Promise<void>;
  onSubmitSupportInquiry: (input: {
    fullName: string;
    organization: string;
    email: string;
    phone: string;
    message: string;
  }) => Promise<void>;
  onNotify: (msg: string) => void;
}

const PRIMARY_NAV: { id: EmployerNavView; label: string; icon: typeof Home }[] = [
  { id: 'home', label: 'Beranda', icon: Home },
  { id: 'jobs', label: 'Lowongan Kerja', icon: Briefcase },
  { id: 'talent_search', label: 'Pencarian Kandidat', icon: Search },
  { id: 'products', label: 'Produk', icon: Sparkles },
  { id: 'hiring_advice', label: 'Saran Perekrutan', icon: FileText },
  { id: 'market_insights', label: 'Wawasan Pasar', icon: TrendingUp },
  { id: 'analytics', label: 'Analitik', icon: BarChart3 },
  { id: 'ats_reports', label: 'ATS & Laporan', icon: ClipboardList },
];

export function EmployerPortalPage({
  user,
  authReady,
  isAdmin,
  company,
  billing,
  employerUser,
  members,
  brands,
  invoices,
  quotaRequests = [],
  supportMessages = [],
  jobs,
  applications,
  requisitions,
  turnoverRecords,
  meetings,
  psychotests,
  cmsItems,
  events2027,
  careerArticles,
  unreadByAppId,
  unreadThreads,
  totalUnread,
  isLoading,
  onBackHome,
  onOpenCandidatePortal,
  onOpenAdmin,
  onLogin,
  onRegister,
  onCreateCompanyForExistingUser,
  onGoogleSignIn,
  onSignOut,
  onResendVerification,
  onRefreshUser,
  onSaveCompany,
  onApplyDefaultLogo,
  onSaveBilling,
  onSavePersonalName,
  onSaveMember,
  onDeleteMember,
  onSaveBrand,
  onDeleteBrand,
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
  onSubmitQuotaRequest,
  onSendSupportMessage,
  onMarkSupportRead,
  onSubmitSupportInquiry: _onSubmitSupportInquiry,
  onNotify,
}: EmployerPortalPageProps) {
  const initialHashState =
    typeof window !== 'undefined' ? parseEmployerHashState(window.location.hash) : parseEmployerHashState('#perusahaan');
  const [view, setView] = useState<EmployerNavView>(initialHashState.view);
  const [jobsSubTab, setJobsSubTab] = useState<'open' | 'expired' | 'draft' | 'previous'>(
    initialHashState.jobsSubTab,
  );
  const [talentSubTab, setTalentSubTab] = useState<'basic' | 'matches'>(initialHashState.talentSubTab);
  const [analyticsSubTab, setAnalyticsSubTab] = useState<'overview' | 'ads' | 'talent'>(
    initialHashState.analyticsSubTab,
  );
  const [reportTab, setReportTab] = useState<EmployerReportTab>(initialHashState.reportTab);
  const [productsCat, setProductsCat] = useState<string>(initialHashState.productsCat);
  const [adviceCat, setAdviceCat] = useState<string>(initialHashState.adviceCat);
  const [insightsCat, setInsightsCat] = useState<string>(initialHashState.insightsCat);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<JobVacancyRecord | null>(null);
  const [savingJob, setSavingJob] = useState(false);
  const [confirmDeleteJobId, setConfirmDeleteJobId] = useState<string | null>(null);
  const [deletingJobId, setDeletingJobId] = useState<string | null>(null);
  const [verifyingBusy, setVerifyingBusy] = useState(false);
  const [quotaModalOpen, setQuotaModalOpen] = useState(false);
  const [quotaModalMaximized, setQuotaModalMaximized] = useState(false);
  const [quotaReqAdd, setQuotaReqAdd] = useState('85');
  const [quotaReqReason, setQuotaReqReason] = useState('');
  const [quotaReqError, setQuotaReqError] = useState<string | null>(null);
  const [quotaReqSaving, setQuotaReqSaving] = useState(false);
  const [pendingChatAppId, setPendingChatAppId] = useState<string | null>(null);

  // Sync browser Back / Forward inside #perusahaan/* without leaving Job Portal Perusahaan
  useEffect(() => {
    const syncFromHash = () => {
      const h = window.location.hash;
      if (h !== '#perusahaan' && !h.startsWith('#perusahaan/')) return;
      const parsed = parseEmployerHashState(h);
      setView(parsed.view);
      setJobsSubTab(parsed.jobsSubTab);
      setTalentSubTab(parsed.talentSubTab);
      setAnalyticsSubTab(parsed.analyticsSubTab);
      setReportTab(parsed.reportTab);
      setProductsCat(parsed.productsCat);
      setAdviceCat(parsed.adviceCat);
      setInsightsCat(parsed.insightsCat);
      setDropdownOpen(false);
      setMobileMenuOpen(false);
    };
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  // Onboarding form for signed-in user without company record yet (e.g. Google Sign-In)
  const [onboardCompany, setOnboardCompany] = useState('');
  const [onboardName, setOnboardName] = useState(user?.displayName || '');
  const [onboardPhone, setOnboardPhone] = useState('');
  const [onboardError, setOnboardError] = useState<string | null>(null);
  const [onboarding, setOnboarding] = useState(false);

  const canWrite =
    Boolean(user?.emailVerified) &&
    (isAdmin || employerUser?.role === 'admin' || employerUser?.role === 'recruiter');
  const canManageTeam =
    Boolean(user?.emailVerified) && (isAdmin || employerUser?.role === 'admin');
  const isCompanyVerified = isAdmin || company?.status === 'active';
  const effectivePackage = getEffectiveCompanyPackage(company);
  const quotaLimit = getCompanyQuotaLimit(company);
  const quotaUsed = countQuotaUsedJobs(jobs);
  const quotaRemaining = Math.max(0, quotaLimit - quotaUsed);
  const quotaFull = quotaLimit > 0 && quotaUsed >= quotaLimit;
  const openQuotaRequestModal = () => {
    const defaultPackage = COMPANY_PACKAGE_QUOTAS.find((q) => q > quotaLimit) ?? 85;
    setQuotaReqAdd(String(defaultPackage));
    setQuotaReqReason('');
    setQuotaReqError(null);
    setQuotaModalMaximized(false);
    setQuotaModalOpen(true);
  };
  const unreadAdminSupport = supportMessages.filter(
    (m) => m.senderRole === 'admin' && !m.isRead,
  ).length;
  const totalUnreadApplicantChats = useMemo(
    () => Object.values(unreadByAppId).reduce((sum, count) => sum + count, 0),
    [unreadByAppId],
  );

  const todayIso = formatDateToLocalIso(new Date());

  const categorizedJobs = useMemo(() => {
    const open = jobs.filter(
      (j) => j.status === 'aktif' && !isJobExpiredBySystem(j, todayIso),
    );
    const expired = jobs.filter((j) => isJobExpiredBySystem(j, todayIso));
    const draft = jobs.filter((j) => j.status === 'draft');
    return { open, expired, draft };
  }, [jobs, todayIso]);

  const appsByJobKey = useMemo(() => {
    const map = new Map<string, number>();
    applications.forEach((a) => {
      const key = a.jobId || a.jobTitle;
      map.set(key, (map.get(key) ?? 0) + 1);
    });
    return map;
  }, [applications]);

  const openCreateJob = () => {
    if (!isCompanyVerified) {
      onNotify(
        company?.status === 'suspended'
          ? 'Akun perusahaan sedang ditangguhkan. Silakan hubungi Admin Karierku melalui Hubungi kami.'
          : 'Perusahaan Anda sedang menunggu verifikasi tim Karierku sebelum dapat memposting lowongan.',
      );
      return;
    }
    if (!isAdmin && quotaFull) {
      openQuotaRequestModal();
      return;
    }
    setEditingJob(null);
    setJobModalOpen(true);
  };

  const handleSubmitQuotaModal = async (e: FormEvent) => {
    e.preventDefault();
    if (!onSubmitQuotaRequest) return;
    setQuotaReqError(null);
    const addedNum = Math.round(Number(quotaReqAdd) || 0);
    if (addedNum < 1 || addedNum > 1000) {
      setQuotaReqError('Jumlah kuota paket yang ditambahkan harus antara 1 sampai 1.000.');
      return;
    }
    if (quotaReqReason.trim().length < 5) {
      setQuotaReqError('Jelaskan kebutuhan penambahan kuota minimal 5 karakter.');
      return;
    }
    const preset = getPackagePresetByQuota(addedNum);
    setQuotaReqSaving(true);
    try {
      await onSubmitQuotaRequest({
        addedQuota: addedNum,
        requestedPackageQuota: preset?.quotaLimit ?? 0,
        requestedLimit: Math.min(10000, quotaLimit + addedNum),
        reason: quotaReqReason.trim(),
      });
      setQuotaModalOpen(false);
    } catch (err) {
      setQuotaReqError(err instanceof Error ? err.message : 'Gagal mengirim pengajuan.');
    } finally {
      setQuotaReqSaving(false);
    }
  };

  const openEditJob = (job: JobVacancyRecord) => {
    setEditingJob(job);
    setJobModalOpen(true);
  };

  const handleCopyJobAsDraft = async (job: JobVacancyRecord) => {
    if (!company || !canWrite) {
      onNotify('Verifikasi email & pastikan akun memiliki izin menulis untuk menyalin lowongan.');
      return;
    }
    const { minDate, maxDate } = getJobDeadlineBounds();
    const safeDeadline =
      job.deadline && job.deadline >= minDate && job.deadline <= maxDate
        ? job.deadline
        : maxDate;
    try {
      await onSaveJob({
        title: `${job.title} (Salinan)`,
        companyName: company.name,
        category: job.category,
        employmentType: job.employmentType,
        workMode: job.workMode,
        location: job.location,
        salaryRange: job.salaryRange,
        deadline: safeDeadline,
        summary: job.summary,
        requirements: job.requirements,
        applyUrl: job.applyUrl,
        applyEmail: job.applyEmail,
        applyWhatsapp: job.applyWhatsapp,
        status: 'draft',
        isPublished: false,
        companyId: company.id,
        companyLogoUrl: company.logoUrl || '',
      });
      onNotify('Lowongan berhasil disalin sebagai draf baru.');
      navigate('jobs', 'draft');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menyalin lowongan.');
    }
  };

  const handleSaveJobWrapped = async (data: JobVacancyFormInput, existingId?: string) => {
    if (!company) return;
    setSavingJob(true);
    try {
      await onSaveJob(
        {
          ...data,
          companyId: company.id,
          companyName: data.companyName || company.name,
          companyLogoUrl: data.companyLogoUrl || company.logoUrl || '',
        },
        existingId,
      );
      setJobModalOpen(false);
    } finally {
      setSavingJob(false);
    }
  };

  const handleDeleteJobWrapped = async (jobId: string) => {
    setDeletingJobId(jobId);
    try {
      await onDeleteJob(jobId);
      setConfirmDeleteJobId(null);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Gagal menghapus lowongan.');
    } finally {
      setDeletingJobId(null);
    }
  };

  const handleOnboardingSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setOnboardError(null);
    if (onboardCompany.trim().length < 2) {
      setOnboardError('Nama perusahaan wajib diisi (minimal 2 karakter).');
      return;
    }
    if ((onboardName.trim() || user?.displayName || '').trim().length < 2) {
      setOnboardError('Nama lengkap penanggung jawab wajib diisi.');
      return;
    }
    setOnboarding(true);
    try {
      await onCreateCompanyForExistingUser({
        companyName: onboardCompany.trim(),
        fullName: (onboardName.trim() || user?.displayName || '').trim(),
        phone: onboardPhone.trim(),
      });
    } catch (err) {
      setOnboardError(err instanceof Error ? err.message : 'Gagal membuat profil perusahaan.');
    } finally {
      setOnboarding(false);
    }
  };

  const navigate = (next: string, sub?: string, scrollToTop = true) => {
    const nextView = (VALID_EMPLOYER_VIEWS.includes(next as EmployerNavView)
      ? next
      : 'home') as EmployerNavView;
    const prevView = view;

    if (nextView === 'jobs') {
      const targetSub = (VALID_JOBS_SUBS as readonly string[]).includes(sub || '')
        ? (sub as EmployerHashState['jobsSubTab'])
        : nextView === prevView
          ? jobsSubTab
          : 'open';
      setJobsSubTab(targetSub);
      const nextHash = buildEmployerHash('jobs', targetSub);
      if (window.location.hash !== nextHash) window.location.hash = nextHash;
    } else if (nextView === 'talent_search') {
      const targetSub = (VALID_TALENT_SUBS as readonly string[]).includes(sub || '')
        ? (sub as EmployerHashState['talentSubTab'])
        : nextView === prevView
          ? talentSubTab
          : 'basic';
      setTalentSubTab(targetSub);
      const nextHash = buildEmployerHash('talent_search', targetSub);
      if (window.location.hash !== nextHash) window.location.hash = nextHash;
    } else if (nextView === 'analytics') {
      const targetSub = (VALID_ANALYTICS_SUBS as readonly string[]).includes(sub || '')
        ? (sub as EmployerHashState['analyticsSubTab'])
        : nextView === prevView
          ? analyticsSubTab
          : 'overview';
      setAnalyticsSubTab(targetSub);
      const nextHash = buildEmployerHash('analytics', targetSub);
      if (window.location.hash !== nextHash) window.location.hash = nextHash;
    } else if (nextView === 'ats_reports') {
      const targetSub = (VALID_REPORT_TABS as readonly string[]).includes(sub || '')
        ? (sub as EmployerReportTab)
        : nextView === prevView
          ? reportTab
          : 'dashboard';
      setReportTab(targetSub);
      const nextHash = buildEmployerHash('ats_reports', targetSub);
      if (window.location.hash !== nextHash) window.location.hash = nextHash;
    } else if (nextView === 'products') {
      const targetSub = sub ?? (nextView === prevView ? productsCat : 'Semua Produk');
      setProductsCat(targetSub);
      const nextHash = buildEmployerHash(
        'products',
        targetSub === 'Semua Produk' ? undefined : targetSub,
      );
      if (window.location.hash !== nextHash) window.location.hash = nextHash;
    } else if (nextView === 'hiring_advice') {
      const targetSub = sub ?? (nextView === prevView ? adviceCat : 'Semua');
      setAdviceCat(targetSub);
      const nextHash = buildEmployerHash(
        'hiring_advice',
        targetSub === 'Semua' ? undefined : targetSub,
      );
      if (window.location.hash !== nextHash) window.location.hash = nextHash;
    } else if (nextView === 'market_insights') {
      const targetSub = sub ?? (nextView === prevView ? insightsCat : 'Semua');
      setInsightsCat(targetSub);
      const nextHash = buildEmployerHash(
        'market_insights',
        targetSub === 'Semua' ? undefined : targetSub,
      );
      if (window.location.hash !== nextHash) window.location.hash = nextHash;
    } else {
      const nextHash = buildEmployerHash(nextView);
      if (window.location.hash !== nextHash) window.location.hash = nextHash;
    }

    setView(nextView);
    setDropdownOpen(false);
    setMobileMenuOpen(false);
    if (scrollToTop) {
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6 text-sm text-slate-500">
        Memuat Portal Karierku Perusahaan...
      </div>
    );
  }

  if (!user) {
    return (
      <EmployerAuthScreen
        onBackHome={onBackHome}
        onOpenCandidatePortal={onOpenCandidatePortal}
        onOpenAdmin={onOpenAdmin}
        onLogin={onLogin}
        onRegister={onRegister}
        onGoogleSignIn={onGoogleSignIn}
      />
    );
  }

  if (!employerUser || !company) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="sticky top-0 z-30 bg-[#083F70] text-white border-b border-white/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/Logo_Fixed_b71158ef.jpg"
                alt="Karierku"
                referrerPolicy="no-referrer"
                className="h-8 w-auto object-contain rounded-sm"
              />
              <span className="text-sm font-semibold">
                Karierku <span className="text-[#F5A600] font-normal">perusahaan</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              {isAdmin && (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="px-3 py-1.5 text-xs font-semibold bg-[#F5A600] text-[#062E54] rounded-lg cursor-pointer"
                >
                  Super Admin CMS
                </button>
              )}
              <button
                type="button"
                onClick={onBackHome}
                className="px-3 py-1.5 text-xs font-semibold border border-white/25 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                Website
              </button>
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="px-3 py-1.5 text-xs font-semibold border border-white/25 rounded-lg hover:bg-white/10 cursor-pointer"
              >
                Keluar
              </button>
            </div>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <form
            onSubmit={(e) => void handleOnboardingSubmit(e)}
            className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5"
          >
            <div className="flex items-start gap-3">
              <div className="w-11 h-11 rounded-xl bg-[#083F70]/10 text-[#083F70] flex items-center justify-center shrink-0">
                <Building2 className="w-6 h-6" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  Lengkapi Profil Perusahaan Anda
                </h1>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Akun <strong>{user.email}</strong> belum terhubung ke profil perusahaan mitra.
                  Daftarkan nama perusahaan untuk mulai memasang lowongan &amp; mengelola kandidat.
                </p>
              </div>
            </div>

            {onboardError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                {onboardError}
              </div>
            )}

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Resmi Perusahaan *
                </label>
                <input
                  type="text"
                  required
                  value={onboardCompany}
                  onChange={(e) => setOnboardCompany(e.target.value)}
                  placeholder="PT Contoh Sejahtera Indonesia"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Penanggung Jawab *
                  </label>
                  <input
                    type="text"
                    required
                    value={onboardName}
                    onChange={(e) => setOnboardName(e.target.value)}
                    placeholder="HR / Rekruter"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nomor Telepon / WA
                  </label>
                  <input
                    type="tel"
                    value={onboardPhone}
                    onChange={(e) => setOnboardPhone(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                  />
                </div>
              </div>
            </div>

            <button
              type="submit"
              disabled={onboarding}
              className="w-full py-2.5 px-4 bg-[#083F70] text-white text-sm font-semibold rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
            >
              {onboarding ? 'Menyiapkan Ruang Kerja...' : 'Aktifkan Karierku Perusahaan'}
            </button>
          </form>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Navbar */}
      <header className="sticky top-0 z-40 bg-[#083F70] text-white border-b border-white/10">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Logo */}
          <button
            type="button"
            onClick={() => navigate('home')}
            className="flex items-center gap-2.5 shrink-0 cursor-pointer"
          >
            <img
              src="/assets/aistudio/Logo_Fixed_b71158ef.jpg"
              alt="Karierku"
              referrerPolicy="no-referrer"
              className="h-8 w-auto object-contain rounded-sm"
            />
            <span className="text-sm font-bold text-white whitespace-nowrap hidden sm:inline">
              Karierku <span className="text-[#F5A600] font-normal">perusahaan</span>
            </span>
          </button>

          {/* Desktop Primary Navigation (scrollable safely to prevent overlap with right controls) */}
          <nav className="hidden xl:flex items-center gap-1 flex-1 min-w-0 justify-center overflow-x-auto no-scrollbar px-2">
            {PRIMARY_NAV.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#F5A600] text-[#062E54]'
                      : 'text-white/85 hover:text-white hover:bg-white/10'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Right controls */}
          <div className="flex items-center gap-2.5 shrink-0">
            <ChatNotificationBell
              threads={unreadThreads}
              totalUnread={totalUnread}
              variant="dark"
              headerTitle="Notifikasi & Chat"
              onSelectThread={(threadId) => {
                if (threadId === '__admin_support__') {
                  navigate('contact');
                } else {
                  setPendingChatAppId(threadId);
                  navigate('ats_reports', 'applications');
                }
              }}
            />

            <button
              type="button"
              onClick={() => {
                setPendingChatAppId(null);
                navigate('ats_reports', 'applications');
              }}
              aria-label={`Chat Kandidat & Admin${totalUnread > 0 ? ` (${totalUnread} belum dibaca)` : ''}`}
              className="relative inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-white/25 text-white text-xs font-semibold hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            >
              <MessageSquare className="w-4 h-4" />
              <span className="hidden sm:inline">Chat</span>
              {totalUnread > 0 && (
                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums ring-2 ring-white">
                  {totalUnread > 99 ? '99+' : totalUnread}
                </span>
              )}
            </button>

            {/* Company dropdown menu */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setDropdownOpen((p) => !p)}
                className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 cursor-pointer max-w-[200px]"
              >
                <span className="w-7 h-7 rounded bg-white text-[#083F70] text-[10px] font-bold flex items-center justify-center overflow-hidden shrink-0">
                  {company.logoUrl ? (
                    <img
                      src={company.logoUrl}
                      alt={company.name}
                      className="w-full h-full object-contain p-0.5"
                    />
                  ) : (
                    getCompanyInitials(company.name)
                  )}
                </span>
                <span className="text-xs font-semibold truncate hidden md:inline">
                  {company.name}
                </span>
                <ChevronDown className="w-3.5 h-3.5 shrink-0" />
              </button>

              {dropdownOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setDropdownOpen(false)}
                  />
                  <div className="absolute right-0 mt-2 w-64 bg-white text-slate-800 rounded-xl shadow-xl border border-slate-200 py-2 z-50 text-xs">
                    <div className="px-4 py-2.5 border-b border-slate-100">
                      <p className="font-bold text-slate-900 truncate">{company.name}</p>
                      <p className="text-[11px] font-mono text-slate-500">{company.accountCode}</p>
                      <p className="text-[11px] text-slate-600 truncate mt-0.5">
                        {employerUser.displayName || user.email}
                      </p>
                    </div>
                    {[
                      { id: 'account', label: 'Pengaturan akun', icon: Settings },
                      { id: 'team', label: 'Tim Anda', icon: Users },
                      { id: 'invoices_unpaid', label: 'Faktur tagihan', icon: CreditCard },
                      { id: 'invoices_history', label: 'Riwayat faktur', icon: Receipt },
                      { id: 'company_profile', label: 'Profil Perusahaan', icon: Building2 },
                      { id: 'brands', label: 'Logo dan Merk', icon: ImageIcon },
                      { id: 'ad_pricing', label: 'Pencarian harga iklan lowongan', icon: Tag },
                      { id: 'contact', label: 'Hubungi kami', icon: HelpCircle },
                      { id: 'app_settings', label: 'Pengaturan Aplikasi', icon: Settings },
                    ].map((opt) => {
                      const Icon = opt.icon;
                      return (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => navigate(opt.id)}
                          className="w-full px-4 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                        >
                          <Icon className="w-3.5 h-3.5 text-slate-500" />
                          <span className="flex-1">{opt.label}</span>
                          {opt.id === 'contact' && unreadAdminSupport > 0 && (
                            <span className="px-1.5 py-0.5 text-[10px] font-bold bg-red-600 text-white rounded-full">
                              {unreadAdminSupport}
                            </span>
                          )}
                        </button>
                      );
                    })}
                    <div className="border-t border-slate-100 mt-1 pt-1">
                      <button
                        type="button"
                        onClick={onBackHome}
                        className="w-full px-4 py-2 text-left hover:bg-slate-50 flex items-center gap-2.5 cursor-pointer"
                      >
                        <ArrowLeft className="w-3.5 h-3.5 text-slate-500" />
                        <span>Kembali ke Website Utama</span>
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={onOpenAdmin}
                          className="w-full px-4 py-2 text-left hover:bg-amber-50 text-amber-800 font-semibold flex items-center gap-2.5 cursor-pointer"
                        >
                          <ShieldCheck className="w-3.5 h-3.5" />
                          <span>Kembali ke Super Admin CMS</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => void onSignOut()}
                        className="w-full px-4 py-2 text-left hover:bg-red-50 text-red-700 font-semibold flex items-center gap-2.5 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Keluar</span>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((p) => !p)}
              className="xl:hidden w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer"
              aria-label="Menu portal perusahaan"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile drawer menu */}
        {mobileMenuOpen && (
          <div className="xl:hidden bg-[#062E54] border-t border-white/10 px-4 py-3 space-y-1">
            {PRIMARY_NAV.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                    active ? 'bg-[#F5A600] text-[#062E54]' : 'text-white/85 hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  {item.label}
                </button>
              );
            })}
          </div>
        )}
      </header>

      {/* Email Verification Persistent Banner */}
      {!user.emailVerified && (
        <div className="bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-3">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <p>
                <strong>Verifikasi email Anda ({user.email})</strong> terlebih dahulu agar dapat
                memasang lowongan, mengelola CV pelamar, dan memperbarui profil perusahaan secara
                penuh.
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={verifyingBusy}
                onClick={async () => {
                  setVerifyingBusy(true);
                  try {
                    await onResendVerification();
                  } finally {
                    setVerifyingBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 font-semibold bg-amber-600 text-white rounded-lg hover:bg-amber-700 disabled:opacity-60 cursor-pointer"
              >
                <MailCheck className="w-3.5 h-3.5" />
                Kirim Ulang Verifikasi
              </button>
              <button
                type="button"
                disabled={verifyingBusy}
                onClick={async () => {
                  setVerifyingBusy(true);
                  try {
                    await onRefreshUser();
                  } finally {
                    setVerifyingBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1 px-3 py-1.5 font-semibold bg-white border border-amber-300 text-amber-900 rounded-lg hover:bg-amber-100 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Sudah Verifikasi
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Company Verification Gate Banner */}
      {company.status !== 'active' && (
        <div
          className={`border-b px-4 sm:px-6 py-3 ${
            company.status === 'pending'
              ? 'bg-sky-50 border-sky-200 text-sky-950'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-[#083F70]" />
              <p>
                {company.status === 'pending' ? (
                  <>
                    <strong>Akun perusahaan sedang menunggu verifikasi tim Karierku.</strong> Anda
                    sudah dapat melengkapi Profil Perusahaan dan berkonsultasi via Live Chat, namun
                    posting lowongan baru akan dibuka setelah verifikasi disetujui.
                  </>
                ) : (
                  <>
                    <strong>Akun perusahaan sedang ditangguhkan sementara.</strong> Silakan hubungi
                    Admin Web Karierku melalui menu Hubungi kami untuk informasi lebih lanjut.
                  </>
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('contact')}
              className="px-3 py-1.5 font-semibold bg-[#083F70] text-white rounded-lg hover:bg-[#062E54] cursor-pointer whitespace-nowrap shrink-0"
            >
              Chat Admin Karierku
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {view === 'home' && (
          <div className="space-y-8">
            <div className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
              <div className="flex items-start gap-4">
                <div className="w-16 h-16 rounded-xl bg-slate-50 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                  {company.logoUrl ? (
                    <img
                      src={company.logoUrl}
                      alt={company.name}
                      className="w-full h-full object-contain p-1"
                    />
                  ) : (
                    <span className="text-lg font-bold text-[#083F70]">
                      {getCompanyInitials(company.name)}
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-xs font-semibold text-[#083F70]">
                    Selamat datang di Karierku Perusahaan
                  </p>
                  <h1 className="text-2xl font-bold text-slate-900 mt-0.5">{company.name}</h1>
                  <p className="text-xs text-slate-600 mt-1">
                    Kode Akun: <span className="font-mono font-semibold">{company.accountCode}</span>{' '}
                    · {company.status === 'active' ? 'Akun Aktif' : 'Menunggu Verifikasi'} ·{' '}
                    <button
                      type="button"
                      onClick={() => navigate('analytics')}
                      className="font-semibold text-[#083F70] hover:underline cursor-pointer"
                    >
                      Paket {effectivePackage.quotaLimit} Limit/Kuota ({quotaUsed}/{effectivePackage.quotaLimit} terpakai)
                    </button>
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={openCreateJob}
                  disabled={!canWrite}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] disabled:opacity-50 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Buat iklan lowongan
                </button>
                <button
                  type="button"
                  onClick={() => navigate('analytics')}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer"
                >
                  <LayoutDashboard className="w-4 h-4" />
                  Ikhtisar Paket
                </button>
              </div>
            </div>

            {/* KPIs */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                {
                  label: 'Lowongan Aktif',
                  value: categorizedJobs.open.length,
                  onClick: () => navigate('jobs', 'open'),
                },
                {
                  label: 'Total CV Masuk',
                  value: applications.length,
                  onClick: () => navigate('ats_reports', 'applications'),
                },
                {
                  label: 'Dalam Proses / Shortlist',
                  value: applications.filter((a) =>
                    ['shortlist', 'interview_hr', 'psikotes', 'interview_user', 'offering'].includes(
                      a.status,
                    ),
                  ).length,
                  onClick: () => navigate('ats_reports', 'applications'),
                },
                {
                  label: 'Jadwal Interview',
                  value: meetings.filter((m) => m.status === 'dijadwalkan').length,
                  onClick: () => navigate('ats_reports', 'rap'),
                },
              ].map((kpi) => (
                <button
                  key={kpi.label}
                  type="button"
                  onClick={kpi.onClick}
                  className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-[#083F70]/50 transition-colors cursor-pointer"
                >
                  <p className="text-xs text-slate-500">{kpi.label}</p>
                  <p className="mt-1.5 text-2xl font-bold font-mono tabular-nums text-slate-900">
                    {kpi.value}
                  </p>
                </button>
              ))}
            </div>

            {/* Recent ads table */}
            <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between gap-4">
                <h2 className="text-base font-bold text-slate-900">Iklan Lowongan Terbaru</h2>
                <button
                  type="button"
                  onClick={() => navigate('jobs')}
                  className="text-xs font-semibold text-[#083F70] hover:underline cursor-pointer"
                >
                  Kelola Semua ({jobs.length}) →
                </button>
              </div>
              {jobs.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <Briefcase className="w-8 h-8 text-slate-300 mx-auto" />
                  <p className="text-sm font-semibold text-slate-800">
                    Belum ada lowongan kerja yang dipasang
                  </p>
                  <p className="text-xs text-slate-500">
                    Klik &quot;Buat iklan lowongan&quot; untuk langsung menayangkan posisi di Job
                    Portal Karierku.
                  </p>
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
                        <th className="py-3 px-6">Posisi</th>
                        <th className="py-3 px-4">Lokasi</th>
                        <th className="py-3 px-4">Pelamar</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-6 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {jobs.slice(0, 6).map((j) => {
                        const count = appsByJobKey.get(j.id) ?? appsByJobKey.get(j.title) ?? 0;
                        const isExpired = isJobExpiredBySystem(j, todayIso);
                        const statusLabel =
                          j.status === 'draft'
                            ? 'Draft'
                            : isExpired
                              ? 'Kadaluwarsa'
                              : JOB_STATUS_LABELS[j.status];
                        const statusBadgeClass =
                          j.status === 'draft'
                            ? 'bg-slate-100 text-slate-700 border-slate-200'
                            : isExpired
                              ? 'bg-red-50 text-red-700 border-red-200'
                              : 'bg-emerald-50 text-emerald-700 border-emerald-200';
                        return (
                          <tr key={j.id} className="hover:bg-slate-50/60">
                            <td className="py-3.5 px-6">
                              <p className="font-bold text-slate-900">{j.title}</p>
                              <p className="text-xs text-slate-500">
                                {JOB_TYPE_LABELS[j.employmentType]} · Batas{' '}
                                {formatJobDeadlineId(j.deadline)}
                              </p>
                            </td>
                            <td className="py-3.5 px-4 text-xs text-slate-700">{j.location}</td>
                            <td className="py-3.5 px-4 font-mono text-xs font-bold text-[#083F70] tabular-nums">
                              {count} CV
                            </td>
                            <td className="py-3.5 px-4">
                              <span
                                className={`inline-block px-2 py-0.5 text-[11px] font-semibold rounded border ${statusBadgeClass}`}
                              >
                                {statusLabel}
                              </span>
                            </td>
                            <td className="py-3.5 px-6 text-right whitespace-nowrap">
                              <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => void handleCopyJobAsDraft(j)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                                >
                                  <Copy className="w-3 h-3" />
                                  Salin
                                </button>
                                <button
                                  type="button"
                                  disabled={!canWrite || isExpired}
                                  onClick={() => openEditJob(j)}
                                  title={
                                    isExpired
                                      ? 'Lowongan sudah kadaluwarsa setelah 30 hari tayang (H+1) dan tidak dapat diajukan lanjutkan.'
                                      : 'Lanjutkan pengelolaan atau penayangan lowongan'
                                  }
                                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded-lg ${
                                    isExpired || !canWrite
                                      ? 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                                      : 'text-white bg-[#083F70] hover:bg-[#062E54] cursor-pointer'
                                  }`}
                                >
                                  Lanjutkan
                                </button>
                                {canWrite && (
                                  <button
                                    type="button"
                                    onClick={() => openEditJob(j)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold text-[#083F70] border border-[#083F70]/35 rounded-lg hover:bg-sky-50 cursor-pointer"
                                  >
                                    <Edit3 className="w-3 h-3" />
                                    Edit
                                  </button>
                                )}
                                {canWrite &&
                                  (confirmDeleteJobId === j.id ? (
                                    <div className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded-lg px-1.5 py-0.5">
                                      <button
                                        type="button"
                                        disabled={deletingJobId === j.id}
                                        onClick={() => void handleDeleteJobWrapped(j.id)}
                                        className="px-2 py-0.5 text-[11px] font-semibold bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                                      >
                                        {deletingJobId === j.id ? 'Menghapus...' : 'Ya, Hapus'}
                                      </button>
                                      <button
                                        type="button"
                                        disabled={deletingJobId === j.id}
                                        onClick={() => setConfirmDeleteJobId(null)}
                                        className="px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                                      >
                                        Batal
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteJobId(j.id)}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-red-200 bg-red-50 text-red-700 rounded-lg hover:bg-red-100 cursor-pointer"
                                    >
                                      <Trash2 className="w-3 h-3" />
                                      Hapus
                                    </button>
                                  ))}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {view === 'jobs' && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-bold text-slate-900">Lowongan Kerja Perusahaan</h1>
                <p className="text-sm text-slate-600 mt-1">
                  Kelola iklan lowongan aktif, kedaluwarsa, draf, dan riwayat pelamar Anda.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={openQuotaRequestModal}
                  className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-semibold text-[#083F70] bg-white border border-[#083F70]/35 rounded-lg hover:bg-sky-50 cursor-pointer"
                >
                  Ajukan Tambah Limit/Kuota ({quotaUsed}/{quotaLimit})
                </button>
                <button
                  type="button"
                  disabled={!canWrite || !isCompanyVerified}
                  onClick={openCreateJob}
                  className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] disabled:opacity-50 cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  {quotaFull ? 'Limit/Kuota Habis — Ajukan' : 'Buat iklan lowongan'}
                </button>
              </div>
            </div>

            {/* Quota Meter & Recent Requests */}
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex-1 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-700">Limit/Kuota Posting</span>
                  <span className={`font-mono font-bold ${quotaFull ? 'text-red-600' : 'text-[#083F70]'}`}>
                    {quotaUsed} / {quotaLimit} posting (sisa {quotaRemaining})
                  </span>
                </div>
                <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full ${quotaFull ? 'bg-red-500' : 'bg-[#083F70]'}`}
                    style={{ width: `${quotaLimit > 0 ? Math.min(100, Math.round((quotaUsed / quotaLimit) * 100)) : 100}%` }}
                  />
                </div>
              </div>
              {quotaRequests.filter((r) => r.status === 'pending').length > 0 && (
                <span className="px-3 py-1.5 text-xs font-semibold bg-amber-50 text-amber-800 border border-amber-200 rounded-lg shrink-0">
                  {quotaRequests.filter((r) => r.status === 'pending').length} pengajuan menunggu review
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
              {[
                { id: 'open' as const, label: `Buka (${categorizedJobs.open.length})` },
                { id: 'expired' as const, label: `Kedaluwarsa (${categorizedJobs.expired.length})` },
                { id: 'draft' as const, label: `Draf (${categorizedJobs.draft.length})` },
                { id: 'previous' as const, label: `Pelamar sebelumnya (${applications.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => navigate('jobs', t.id, false)}
                  className={`px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                    jobsSubTab === t.id
                      ? 'bg-[#083F70] text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {jobsSubTab === 'previous' ? (
              <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
                {applications.length === 0 ? (
                  <p className="p-10 text-center text-sm text-slate-500">
                    Belum ada pelamar masuk pada lowongan perusahaan Anda.
                  </p>
                ) : (
                  <table className="w-full text-left border-collapse text-sm">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-xs font-bold text-slate-700">
                        <th className="py-3 px-4">Kandidat</th>
                        <th className="py-3 px-4">Posisi Dilamar</th>
                        <th className="py-3 px-4">Lokasi</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-4 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {applications.map((a) => (
                        <tr key={a.id} className="hover:bg-slate-50/50">
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900">{a.fullName}</p>
                            <p className="text-xs text-slate-500">{a.email}</p>
                          </td>
                          <td className="py-3 px-4 text-xs text-slate-700">{a.jobTitle}</td>
                          <td className="py-3 px-4 text-xs text-slate-600">{a.city || '—'}</td>
                          <td className="py-3 px-4 text-xs font-semibold text-[#083F70]">
                            {a.status}
                          </td>
                          <td className="py-3 px-4 text-right">
                            <button
                              type="button"
                              onClick={() => navigate('ats_reports')}
                              className="text-xs font-semibold text-[#083F70] hover:underline cursor-pointer"
                            >
                              Tinjau di ATS →
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            ) : (
              (() => {
                const list =
                  jobsSubTab === 'open'
                    ? categorizedJobs.open
                    : jobsSubTab === 'expired'
                      ? categorizedJobs.expired
                      : categorizedJobs.draft;
                if (list.length === 0) {
                  return (
                    <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-sm text-slate-500">
                      Tidak ada lowongan pada kategori ini.
                    </div>
                  );
                }
                return (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {list.map((job) => {
                      const count = appsByJobKey.get(job.id) ?? appsByJobKey.get(job.title) ?? 0;
                      return (
                        <article
                          key={job.id}
                          className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                        >
                          <div className="space-y-1.5">
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="text-base font-bold text-slate-900">{job.title}</h3>
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded shrink-0 ${
                                  isJobExpiredBySystem(job, todayIso)
                                    ? 'bg-red-50 text-red-700 border border-red-200'
                                    : job.status === 'draft'
                                      ? 'bg-slate-100 text-slate-700'
                                      : 'bg-sky-50 text-[#083F70]'
                                }`}
                              >
                                {isJobExpiredBySystem(job, todayIso)
                                  ? 'Kadaluwarsa'
                                  : JOB_STATUS_LABELS[job.status]}
                              </span>
                            </div>
                            <p className="text-xs text-slate-600">
                              {job.location} · {JOB_TYPE_LABELS[job.employmentType]} · Batas{' '}
                              {formatJobDeadlineId(job.deadline)}
                            </p>
                            <p className="text-xs font-mono font-semibold text-[#083F70]">
                              {count} pelamar masuk
                            </p>
                          </div>
                          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => navigate('ats_reports')}
                              className="text-xs font-semibold text-[#083F70] hover:underline cursor-pointer"
                            >
                              Lihat Pelamar →
                            </button>
                            <div className="flex flex-wrap items-center gap-2">
                              {canWrite && (
                                confirmDeleteJobId === job.id ? (
                                  <div className="inline-flex items-center gap-1 bg-red-50 border border-red-200 rounded-lg px-1.5 py-0.5">
                                    <button
                                      type="button"
                                      disabled={deletingJobId === job.id}
                                      onClick={() => void handleDeleteJobWrapped(job.id)}
                                      className="px-2 py-0.5 text-[11px] font-semibold bg-red-600 text-white rounded hover:bg-red-700 disabled:opacity-60 cursor-pointer"
                                    >
                                      {deletingJobId === job.id ? 'Menghapus...' : 'Ya, Hapus'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={deletingJobId === job.id}
                                      onClick={() => setConfirmDeleteJobId(null)}
                                      className="px-1.5 py-0.5 text-[11px] font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
                                    >
                                      Batal
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteJobId(job.id)}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold border border-red-200 bg-red-50 text-red-700 rounded-lg hover:bg-red-100 cursor-pointer"
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    Hapus
                                  </button>
                                )
                              )}
                              <button
                                type="button"
                                onClick={() => void handleCopyJobAsDraft(job)}
                                className="px-2.5 py-1 text-xs font-semibold border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 cursor-pointer"
                              >
                                Salin
                              </button>
                              {canWrite && (
                                <button
                                  type="button"
                                  onClick={() => openEditJob(job)}
                                  className="px-3 py-1 text-xs font-semibold bg-[#083F70] text-white rounded-lg hover:bg-[#062E54] cursor-pointer"
                                >
                                  Edit
                                </button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                );
              })()
            )}
          </div>
        )}

        {view === 'talent_search' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">Pencarian Kandidat</h1>
              <p className="text-sm text-slate-600 mt-1">
                Jelajahi kandidat dengan visibilitas publik (Terbuka untuk Kerja) di ekosistem
                Karierku.
              </p>
            </div>
            <div className="flex items-center gap-2 border-b border-slate-200 pb-3">
              <button
                type="button"
                onClick={() => navigate('talent_search', 'basic', false)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                  talentSubTab === 'basic'
                    ? 'bg-[#083F70] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Basic Talent Search
              </button>
              <button
                type="button"
                onClick={() => navigate('talent_search', 'matches', false)}
                className={`px-3.5 py-2 text-xs font-semibold rounded-lg cursor-pointer ${
                  talentSubTab === 'matches'
                    ? 'bg-[#083F70] text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
                }`}
              >
                Candidate Matches
              </button>
            </div>
            {talentSubTab === 'basic' ? (
              <AdminApplicantsTab
                applications={applications}
                jobs={jobs}
                isLoading={isLoading}
                publicOnly={true}
                onOpenApplication={() => navigate('ats_reports')}
              />
            ) : (
              <div className="space-y-4">
                <div className="bg-sky-50 border border-sky-200 rounded-xl p-4 text-xs text-slate-700 flex items-start gap-2.5">
                  <CheckCircle2 className="w-4 h-4 text-[#083F70] shrink-0 mt-0.5" />
                  <span>
                    Candidate Matches menampilkan ringkasan pelamar yang telah melamar ke lowongan
                    aktif Anda serta kandidat publik yang sesuai. Gunakan Basic Talent Search untuk
                    filter mendalam berdasarkan peran, lokasi, tipe kerja, dan ekspektasi gaji.
                  </span>
                </div>
                <AdminApplicantsTab
                  applications={applications}
                  jobs={categorizedJobs.open}
                  isLoading={isLoading}
                  publicOnly={true}
                  onOpenApplication={() => navigate('ats_reports')}
                />
              </div>
            )}
          </div>
        )}

        {view === 'products' && (
          <EmployerProductsView
            cmsItems={cmsItems}
            events2027={events2027}
            controlledSubCat={productsCat}
            onChangeSubCat={(cat) => navigate('products', cat, false)}
            onOpenInquiry={() => navigate('contact')}
            onNavigateTab={navigate}
          />
        )}

        {view === 'hiring_advice' && (
          <EmployerHiringAdviceView
            controlledCat={adviceCat}
            onChangeCat={(cat) => navigate('hiring_advice', cat, false)}
          />
        )}

        {view === 'market_insights' && (
          <EmployerMarketInsightsView
            articles={careerArticles}
            controlledCat={insightsCat}
            onChangeCat={(cat) => navigate('market_insights', cat, false)}
          />
        )}

        {view === 'analytics' && (
          <EmployerAnalyticsView
            company={company}
            members={members}
            jobs={jobs}
            applications={applications}
            meetings={meetings}
            defaultSubTab="overview"
            controlledSubTab={analyticsSubTab}
            onChangeSubTab={(tab) => navigate('analytics', tab, false)}
            onNavigateView={navigate}
            onRequestUpgradeQuota={openQuotaRequestModal}
          />
        )}

        {view === 'ats_reports' && (
          <EmployerReportsAndAtsView
            companyId={company.id}
            companyName={company.name}
            displayName={employerUser.displayName || user.displayName || user.email || 'Rekruter'}
            canWrite={canWrite}
            jobs={jobs}
            applications={applications}
            requisitions={requisitions}
            turnoverRecords={turnoverRecords}
            meetings={meetings}
            psychotests={psychotests}
            unreadByAppId={unreadByAppId}
            totalUnreadChats={totalUnreadApplicantChats}
            initialSelectedAppId={pendingChatAppId}
            initialDetailTab={pendingChatAppId ? 'chat' : null}
            onClearInitialSelection={() => setPendingChatAppId(null)}
            isLoading={isLoading}
            controlledTab={reportTab}
            onChangeTab={(tab) => navigate('ats_reports', tab, false)}
            onSaveJob={onSaveJob}
            onDeleteJob={onDeleteJob}
            onUpdateApplication={onUpdateApplication}
            onAssignTest={onAssignTest}
            onDeleteApplication={onDeleteApplication}
            onSaveRequisition={onSaveRequisition}
            onDeleteRequisition={onDeleteRequisition}
            onSaveTurnover={onSaveTurnover}
            onDeleteTurnover={onDeleteTurnover}
            onSaveMeeting={onSaveMeeting}
            onUpdateMeetingStatus={onUpdateMeetingStatus}
            onDeleteMeeting={onDeleteMeeting}
            onOpenCreateJob={openCreateJob}
            onOpenEditJob={openEditJob}
            onViewPublicPortal={onBackHome}
            onNotify={onNotify}
          />
        )}

        {view === 'account' && (
          <EmployerAccountSettingsView
            company={company}
            billing={billing}
            userDisplayName={employerUser.displayName || user.displayName || 'Administrator'}
            userEmail={user.email || ''}
            role={employerUser.role}
            canEdit={canManageTeam}
            onSaveBilling={onSaveBilling}
            onSavePersonalName={onSavePersonalName}
            onNavigate={navigate}
            onNotify={onNotify}
          />
        )}

        {view === 'team' && (
          <EmployerTeamView
            members={members}
            canManage={canManageTeam}
            onSaveMember={onSaveMember}
            onDeleteMember={onDeleteMember}
          />
        )}

        {view === 'invoices_unpaid' && (
          <EmployerInvoicesView mode="unpaid" invoices={invoices} onNavigate={navigate} />
        )}

        {view === 'invoices_history' && (
          <EmployerInvoicesView mode="history" invoices={invoices} onNavigate={navigate} />
        )}

        {view === 'company_profile' && (
          <EmployerCompanyProfileView
            company={company}
            canEdit={canManageTeam}
            onSaveCompany={onSaveCompany}
          />
        )}

        {view === 'brands' && (
          <EmployerBrandsView
            company={company}
            brands={brands}
            canEdit={canManageTeam}
            onSaveBrand={onSaveBrand}
            onDeleteBrand={onDeleteBrand}
            onApplyDefaultLogo={onApplyDefaultLogo}
          />
        )}

        {view === 'ad_pricing' && (
          <EmployerAdPricingView onNavigateProducts={() => navigate('products')} />
        )}

        {view === 'contact' && (
          <EmployerSupportChatView
            companyName={company.name}
            messages={supportMessages}
            onSendMessage={onSendSupportMessage ?? (async () => {})}
            onMarkRead={onMarkSupportRead ?? (async () => {})}
          />
        )}

        {view === 'app_settings' && (
          <EmployerAppSettingsView company={company} onNotify={onNotify} />
        )}
      </main>

      {/* Quota Increase Request Modal */}
      {quotaModalOpen && (() => {
        const parsedAdd = Math.max(0, Math.min(1000, Math.round(Number(quotaReqAdd) || 0)));
        const selectedPreset = getPackagePresetByQuota(parsedAdd);
        const projectedTotalLimit = quotaLimit + parsedAdd;
        const projectedRemaining = quotaRemaining + parsedAdd;
        return (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setQuotaModalOpen(false)}
          className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 ${
            quotaModalMaximized ? 'p-0' : 'p-4'
          }`}
        >
          <form
            onSubmit={(e) => void handleSubmitQuotaModal(e)}
            onClick={(e) => e.stopPropagation()}
            className={`bg-white flex flex-col overflow-hidden transition-all duration-150 ${
              quotaModalMaximized
                ? 'w-screen h-screen max-w-none max-h-none rounded-none border-0 shadow-none'
                : 'w-full max-w-lg max-h-[92vh] rounded-2xl border border-slate-200 shadow-xl'
            }`}
          >
            <div className="px-6 py-4 border-b border-slate-200 bg-white shrink-0">
              <div className={`${quotaModalMaximized ? 'max-w-4xl mx-auto' : ''} flex items-center justify-between gap-4`}>
                <h3 className="text-base font-bold text-slate-900">Ajukan Tambah / Akumulasi Paket Kuota</h3>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setQuotaModalMaximized(false)}
                    disabled={!quotaModalMaximized}
                    title="Minimize (ukuran popup)"
                    aria-label="Minimize ke ukuran popup"
                    className={`p-1.5 rounded-lg transition-colors ${
                      !quotaModalMaximized
                        ? 'text-[#083F70] bg-sky-50 cursor-default'
                        : 'text-slate-500 hover:bg-slate-100 cursor-pointer'
                    }`}
                  >
                    <Minimize2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuotaModalMaximized(true)}
                    disabled={quotaModalMaximized}
                    title="Maximize (tampilan layar penuh)"
                    aria-label="Maximize ke tampilan layar penuh"
                    className={`p-1.5 rounded-lg transition-colors ${
                      quotaModalMaximized
                        ? 'text-[#083F70] bg-sky-50 cursor-default'
                        : 'text-slate-500 hover:bg-slate-100 cursor-pointer'
                    }`}
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setQuotaModalOpen(false)}
                    aria-label="Tutup pengajuan kuota"
                    className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto">
              <div className={`${quotaModalMaximized ? 'max-w-4xl mx-auto px-6 py-6 sm:px-8' : 'p-6'} space-y-4`}>
            <p className="text-xs text-slate-600 leading-relaxed">
              Anda dapat membeli paket baru kapan saja tanpa menunggu kuota saat ini habis. Sisa kuota aktif Anda tetap tersimpan dan dijumlahkan otomatis (<strong>Sisa + Kuota Paket Baru</strong>), sedangkan masa berlaku kontrak mengikuti paket terbaru (maksimal 1 tahun sejak aktivasi).
            </p>
            {quotaReqError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                {quotaReqError}
              </div>
            )}
            <div className="space-y-2">
              <label className="block text-xs font-semibold text-slate-700">
                Pilih Paket Penuh yang Dibeli / Ditambahkan *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {COMPANY_PACKAGE_QUOTAS.map((q) => {
                  const p = COMPANY_PACKAGE_PRESETS[q];
                  const active = parsedAdd === q;
                  const isFree = p.priceIdr === 0;
                  return (
                    <button
                      key={q}
                      type="button"
                      onClick={() => setQuotaReqAdd(String(q))}
                      className={`p-2.5 text-left rounded-xl border transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#083F70] text-white border-[#083F70]'
                          : isFree
                            ? 'bg-emerald-50/60 text-slate-800 border-emerald-200 hover:bg-emerald-50'
                            : 'bg-slate-50 text-slate-800 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs font-bold">
                        <span>+{q} Kuota{isFree ? ' (Trial)' : ''}</span>
                        <span className={active ? 'text-[#F5A600]' : 'text-[#083F70]'}>
                          {p.duration}
                        </span>
                      </div>
                      <p className={`text-[11px] font-mono mt-0.5 ${active ? 'text-white/90' : isFree ? 'text-emerald-700 font-semibold' : 'text-slate-700'}`}>
                        {isFree ? 'Free / Tidak Berbayar (Rp 0)' : `${formatRupiah(p.priceIdr)} · Satuan ${formatRupiah(p.unitPriceIdr)}`}
                      </p>
                      <p className={`text-[10px] mt-0.5 line-clamp-1 ${active ? 'text-white/80' : 'text-slate-500'}`}>
                        {p.benefit}
                      </p>
                    </button>
                  );
                })}
              </div>
              <p className="text-[11px] text-slate-500">
                Seluruh detail kuota, harga, benefit, dan durasi terisi otomatis sesuai paket pilihan Anda.
              </p>
            </div>

            <div className="p-3.5 bg-sky-50 border border-sky-200 rounded-xl text-xs space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Sisa kuota saat ini:</span>
                <span className="font-mono font-semibold text-slate-900">
                  {quotaRemaining} posting ({quotaUsed}/{quotaLimit})
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-slate-600">Tambahan paket dipilih:</span>
                <span className="font-mono font-bold text-emerald-700">
                  +{parsedAdd} kuota ({selectedPreset?.priceIdr === 0 ? 'Free / Gratis' : selectedPreset ? formatRupiah(selectedPreset.priceIdr) : 'Otomatis'})
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1 border-t border-sky-200/80">
                <span className="font-bold text-slate-800">Total Sisa Kuota Setelah Disetujui:</span>
                <span className="font-mono font-bold text-[#083F70]">
                  {projectedRemaining} posting (Limit {projectedTotalLimit})
                </span>
              </div>
              <p className="text-[11px] text-slate-600 pt-0.5">
                Durasi kontrak aktif:{' '}
                <strong>
                  {selectedPreset
                    ? `${selectedPreset.duration} sejak disetujui (maks. 1 tahun)`
                    : 'Mengikuti paket terbaru (maks. 1 tahun)'}
                </strong>
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Alasan / Kebutuhan Rekrutmen *
              </label>
              <textarea
                rows={3}
                required
                value={quotaReqReason}
                onChange={(e) => setQuotaReqReason(e.target.value)}
                placeholder="Contoh: Pembelian paket 85 kuota penuh untuk rekrutmen divisi baru..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            {quotaRequests.length > 0 && (
              <div className="pt-2 border-t border-slate-100 space-y-1.5 max-h-28 overflow-y-auto">
                <p className="text-[11px] font-bold text-slate-600">Riwayat Pengajuan Terakhir</p>
                {quotaRequests.slice(0, 3).map((r) => (
                  <div key={r.id} className="text-[11px] flex items-center justify-between gap-2 text-slate-600">
                    <span>
                      {r.addedQuota
                        ? `+${r.addedQuota} kuota (${r.currentLimit} → ${r.requestedLimit} loker)`
                        : `${r.currentLimit} → ${r.requestedLimit} loker`}
                    </span>
                    <span className="font-semibold">
                      {r.status === 'approved'
                        ? 'Disetujui'
                        : r.status === 'rejected'
                          ? 'Ditolak'
                          : 'Menunggu'}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setQuotaModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={quotaReqSaving}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
              >
                {quotaReqSaving ? 'Mengirim...' : 'Kirim Pengajuan'}
              </button>
            </div>
            </div>
            </div>
          </form>
        </div>
        );
      })()}

      <JobVacancyFormModal
        isOpen={jobModalOpen}
        editingJob={editingJob}
        isSaving={savingJob}
        defaultCompanyId={company.id}
        defaultCompanyName={company.name}
        defaultCompanyLogoUrl={company.logoUrl}
        canDelete={canWrite}
        onClose={() => setJobModalOpen(false)}
        onSubmit={handleSaveJobWrapped}
        onDelete={onDeleteJob}
      />
    </div>
  );
}
