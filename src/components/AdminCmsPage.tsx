import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import { collection, limit, onSnapshot, query, where } from 'firebase/firestore';
import { db } from '../lib/firebase';
import {
  ArrowLeft,
  BarChart3,
  BellRing,
  BookOpen,
  Briefcase,
  Building2,
  CalendarClock,
  CalendarDays,
  Check,
  ClipboardCheck,
  ClipboardList,
  Copy,
  Database,
  Download,
  Edit3,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FormInput,
  Handshake,
  Layers,
  LayoutDashboard,
  Lock,
  LogIn,
  LogOut,
  Menu,
  MessageSquare,
  PanelLeftOpen,
  Plus,
  Settings,
  ShieldCheck,
  Trash2,
  TrendingDown,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { AdminApplicantsTab } from './AdminApplicantsTab';
import { AdminApplicationsTab } from './AdminApplicationsTab';
import { AdminBlogTab } from './AdminBlogTab';
import { AdminCandidateChatTab } from './AdminCandidateChatTab';
import { AdminCompaniesTab } from './AdminCompaniesTab';
import {
  AdminCompanyChatTab,
  AdminCompanyJobsTab,
  AdminCompanyOverviewTab,
  AdminCompanyReportsTab,
  AdminCompanyRequestsTab,
  AdminCompanyRolesTab,
} from './AdminCompanyHub';
import { AdminCustomFormsTab } from './AdminCustomFormsTab';
import { AdminImportXlsxTab } from './AdminImportXlsxTab';
import { AdminJobsTab } from './AdminJobsTab';
import { AdminMeetingsTab } from './AdminMeetingsTab';
import { AdminPsychotestsTab } from './AdminPsychotestsTab';
import { AdminRecruitmentDashboard } from './AdminRecruitmentDashboard';
import { AdminReportPanel } from './AdminReportPanel';
import { AdminRequisitionsTab } from './AdminRequisitionsTab';
import { AdminSettingsTab } from './AdminSettingsTab';
import { AdminTurnoverTab } from './AdminTurnoverTab';
import {
  ChatNotificationBell,
  type ChatNotificationThread,
  type NotificationActivityItem,
} from './ChatNotificationBell';
import { WhatsAppIcon, buildWhatsAppUrl } from './SocialLinks';
import {
  ADMIN_EMAIL,
  ADMIN_ROLE_DESCRIPTIONS,
  ADMIN_ROLE_LABELS,
  APPLICATION_STATUS_LABELS,
  CATEGORY_LABELS,
  CMS_SECTION_LABELS,
  FORMAT_LABELS,
  INQUIRY_STATUS_LABELS,
  INTEREST_LABELS,
  PROGRAM_TYPE_LABELS,
  REGISTRATION_STATUS_LABELS,
  STATUS_LABELS,
  exportEventsCsv,
  exportInquiriesCsv,
  exportRegistrationsCsv,
  formatDateRangeId,
  formatNumberId,
  formatRupiah,
  validateAdminInput,
  validateCmsItemInput,
  type AdminFormInput,
  type AdminRecord,
  type AdminRole,
  type ApplicationMessageRecord,
  type ApplicationStatus,
  type AppSettingsRecord,
  type CareerArticleFormInput,
  type CareerArticleRecord,
  type CmsItemFormInput,
  type CmsItemRecord,
  type CmsSection,
  type CandidateProfileRecord,
  type CandidateSupportMessageRecord,
  type CompanyBillingRecord,
  type CompanyInvoiceRecord,
  type CompanyInvoiceStatus,
  type CompanyMemberRecord,
  type CompanyQuotaRequestRecord,
  type CompanyQuotaRequestStatus,
  type CompanyRecord,
  type CompanyStatus,
  type CompanySupportMessageRecord,
  type EmployerUserRecord,
  type CustomFormInput,
  type CustomFormRecord,
  type CustomFormSubmissionRecord,
  type Event2027Record,
  type EventStatus,
  type InquiryInterest,
  type InquiryRecord,
  type InquiryStatus,
  type InterviewMeetingFormInput,
  type InterviewMeetingRecord,
  type JobApplicationFormInput,
  type JobApplicationRecord,
  type JobRequisitionFormInput,
  type JobRequisitionRecord,
  type JobStatus,
  type JobVacancyFormInput,
  type JobVacancyRecord,
  type MeetingStatus,
  type ProgramType,
  type PsychotestFormInput,
  type PsychotestRecord,
  type RegistrationRecord,
  type RegistrationStatus,
  type TestSubmissionRecord,
  type TurnoverFormInput,
  type TurnoverRecord,
} from '../types/karierku';

export type AdminTab =
  | 'company_overview'
  | 'laporan'
  | 'recruitment_dashboard'
  | 'companies'
  | 'company_jobs'
  | 'company_requests'
  | 'company_reports'
  | 'company_chat'
  | 'company_roles'
  | 'requisitions'
  | 'turnover'
  | 'import_xlsx'
  | 'jobs'
  | 'applications'
  | 'candidate_chat'
  | 'applicants'
  | 'meetings'
  | 'psychotests'
  | 'custom_forms'
  | 'events'
  | 'registrations'
  | 'inquiries'
  | 'blog'
  | 'cms'
  | 'admins'
  | 'settings';

interface AdminCmsPageProps {
  user: User | null;
  authReady: boolean;
  adminRole: AdminRole | null;
  events: Event2027Record[];
  isUsingPreviewEvents: boolean;
  registrations: RegistrationRecord[];
  registrationsLoading: boolean;
  inquiries: InquiryRecord[];
  inquiriesLoading: boolean;
  cmsItems: CmsItemRecord[];
  cmsLoading: boolean;
  adminList: AdminRecord[];
  adminListLoading: boolean;
  isSeedingEvents: boolean;
  isSeedingCms: boolean;
  missingS1WebinarCount?: number;
  isSeedingWebinars?: boolean;
  legacyTemplateCount?: number;
  isDeletingLegacy?: boolean;
  onExitAdmin: () => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSeedBaselineEvents: () => Promise<void>;
  onSeedS1Webinars?: () => Promise<void>;
  onDeleteLegacyTemplates?: () => Promise<void>;
  onOpenCreateEvent: () => void;
  onOpenEditEvent: (ev: Event2027Record) => void;
  onUpdateEventStatus: (ev: Event2027Record, status: EventStatus) => Promise<void>;
  onDeleteEvent: (ev: Event2027Record) => Promise<void>;
  onUpdateRegistrationStatus: (id: string, status: RegistrationStatus) => Promise<void>;
  onDeleteRegistration: (id: string) => Promise<void>;
  onUpdateInquiryStatus: (id: string, status: InquiryStatus) => Promise<void>;
  onDeleteInquiry: (id: string) => Promise<void>;
  onSeedCmsBaseline: () => Promise<void>;
  onSaveCmsItem: (data: CmsItemFormInput, existingId?: string) => Promise<void>;
  onToggleCmsPublish: (item: CmsItemRecord) => Promise<void>;
  onDeleteCmsItem: (id: string) => Promise<void>;
  onSaveAdminRecord: (data: AdminFormInput) => Promise<void>;
  onDeleteAdminRecord: (uid: string) => Promise<void>;
  jobs: JobVacancyRecord[];
  jobsLoading: boolean;
  isUsingPreviewJobs: boolean;
  isSeedingJobs: boolean;
  onSeedBaselineJobs: () => Promise<void>;
  onOpenCreateJob: () => void;
  onOpenEditJob: (job: JobVacancyRecord) => void;
  onToggleJobPublish: (job: JobVacancyRecord) => Promise<void>;
  onUpdateJobStatus: (job: JobVacancyRecord, status: JobStatus) => Promise<void>;
  onDeleteJob: (job: JobVacancyRecord) => Promise<void>;
  onViewPublicJobPortal: () => void;
  // New ATM Recruitment, ATS, Blog & Settings props
  initialTab?: AdminTab;
  applications: JobApplicationRecord[];
  applicationsLoading: boolean;
  onUpdateApplication: (
    id: string,
    patch: Partial<Pick<JobApplicationRecord, 'status' | 'score' | 'isFavorite' | 'notes'>>,
  ) => Promise<void>;
  onAssignTest?: (
    applicationId: string,
    testId: string,
    testTitle: string,
    moveToPsikotes: boolean,
  ) => Promise<void>;
  onDeleteApplication: (id: string) => Promise<void>;
  requisitions: JobRequisitionRecord[];
  requisitionsLoading: boolean;
  onSaveRequisition: (data: JobRequisitionFormInput, existingId?: string) => Promise<void>;
  onDeleteRequisition: (id: string) => Promise<void>;
  meetings: InterviewMeetingRecord[];
  meetingsLoading: boolean;
  onSaveMeeting: (data: InterviewMeetingFormInput, existingId?: string) => Promise<void>;
  onUpdateMeetingStatus: (id: string, status: MeetingStatus) => Promise<void>;
  onDeleteMeeting: (id: string) => Promise<void>;
  articles: CareerArticleRecord[];
  articlesLoading: boolean;
  onSaveArticle: (data: CareerArticleFormInput, existingId?: string) => Promise<void>;
  onToggleArticlePublish: (article: CareerArticleRecord) => Promise<void>;
  onDeleteArticle: (id: string) => Promise<void>;
  appSettings: AppSettingsRecord;
  onSaveAppSettings: (data: Omit<AppSettingsRecord, 'updatedAt'>) => Promise<void>;
  // Phase 2: Turnover, Psychotests, Custom Forms, Import XLSX
  turnoverRecords: TurnoverRecord[];
  turnoverLoading: boolean;
  onSaveTurnover: (data: TurnoverFormInput, existingId?: string) => Promise<void>;
  onDeleteTurnover: (id: string) => Promise<void>;
  psychotests: PsychotestRecord[];
  psychotestsLoading: boolean;
  testSubmissions: TestSubmissionRecord[];
  testSubmissionsLoading: boolean;
  onSavePsychotest: (data: PsychotestFormInput, existingId?: string) => Promise<void>;
  onTogglePsychotestActive: (test: PsychotestRecord) => Promise<void>;
  onDeletePsychotest: (id: string) => Promise<void>;
  onUpdateTestSubmissionNotes: (id: string, reviewerNotes: string) => Promise<void>;
  onDeleteTestSubmission: (id: string) => Promise<void>;
  onPreviewTest: (test: PsychotestRecord) => void;
  customForms: CustomFormRecord[];
  customFormsLoading: boolean;
  customFormSubmissions: CustomFormSubmissionRecord[];
  customFormSubmissionsLoading: boolean;
  onSaveCustomForm: (data: CustomFormInput, existingId?: string) => Promise<void>;
  onToggleCustomFormActive: (form: CustomFormRecord) => Promise<void>;
  onDeleteCustomForm: (id: string) => Promise<void>;
  onDeleteCustomFormSubmission: (id: string) => Promise<void>;
  onPreviewForm: (form: CustomFormRecord) => void;
  onImportJobs: (items: JobVacancyFormInput[]) => Promise<number>;
  onImportApplications: (items: JobApplicationFormInput[]) => Promise<number>;
  onImportRequisitions: (items: JobRequisitionFormInput[]) => Promise<number>;
  companies?: CompanyRecord[];
  companyBillingMap?: Record<string, CompanyBillingRecord>;
  companyMembers?: CompanyMemberRecord[];
  companyInvoices?: CompanyInvoiceRecord[];
  employerUsers?: EmployerUserRecord[];
  candidateProfiles?: CandidateProfileRecord[];
  companyQuotaRequests?: CompanyQuotaRequestRecord[];
  companySupportMessages?: CompanySupportMessageRecord[];
  candidateSupportMessages?: CandidateSupportMessageRecord[];
  companiesLoading?: boolean;
  onUpdateCompanyStatus?: (companyId: string, status: CompanyStatus) => Promise<void>;
  onUpdateCompanyQuota?: (companyId: string, jobQuotaLimit: number) => Promise<void>;
  onSaveCompanyPackage?: (
    companyId: string,
    input: {
      jobQuotaLimit: number;
      packageDuration: string;
      packageBenefit: string;
      packagePriceIdr: number;
      unitPriceIdr: number;
      status: CompanyStatus;
    },
  ) => Promise<void>;
  onVerifyCompany?: (companyId: string, status: CompanyStatus, note: string) => Promise<void>;
  onReviewQuotaRequest?: (
    req: CompanyQuotaRequestRecord,
    status: Exclude<CompanyQuotaRequestStatus, 'pending'>,
    adminNote: string,
    approvedLimit?: number,
  ) => Promise<void>;
  onSendAdminSupportMessage?: (companyId: string, companyName: string, body: string) => Promise<void>;
  onMarkAdminSupportRead?: (companyId: string) => Promise<void>;
  onSendAdminCandidateSupportMessage?: (
    candidateUid: string,
    candidateName: string,
    candidateEmail: string,
    body: string,
  ) => Promise<void>;
  onMarkAdminCandidateSupportRead?: (candidateUid: string) => Promise<void>;
  onSaveCompanyInvoice?: (
    input: {
      companyId: string;
      invoiceNumber: string;
      description: string;
      dueDate: string;
      amountIdr: number;
      status: CompanyInvoiceStatus;
    },
    existingId?: string,
  ) => Promise<void>;
  onNotify: (msg: string) => void;
}

const DEFAULT_CMS_FORM: CmsItemFormInput = {
  section: 'consulting_software',
  displayOrder: 10,
  numberLabel: '06.',
  title: '',
  subtitle: '',
  description: '',
  promoPrice: '',
  originalPrice: '',
  flyerImageUrl: '',
  instagramUrl: '',
  interest: 'kemitraan',
  ctaLabel: 'Tanya Program',
  isPublished: true,
};

const DEFAULT_ADMIN_FORM: AdminFormInput = {
  uid: '',
  email: '',
  displayName: '',
  role: 'editor',
};

const NAV_GROUPS: {
  label: string;
  items: { id: AdminTab; label: string; icon: typeof BarChart3 }[];
}[] = [
  {
    label: 'Platform',
    items: [
      { id: 'company_overview', label: 'Perusahaan & Klien', icon: Building2 },
      { id: 'recruitment_dashboard', label: 'Dashboard Rekrutmen', icon: LayoutDashboard },
      { id: 'laporan', label: 'Ringkasan & Laporan', icon: BarChart3 },
    ],
  },
  {
    label: 'Perusahaan & Klien',
    items: [
      { id: 'companies', label: 'Perusahaan', icon: Building2 },
      { id: 'company_jobs', label: 'Informasi Loker', icon: Briefcase },
      { id: 'company_requests', label: 'Pengajuan', icon: ClipboardList },
      { id: 'company_reports', label: 'Laporan Perusahaan', icon: BarChart3 },
      { id: 'company_chat', label: 'Hubungi Kami', icon: MessageSquare },
      { id: 'company_roles', label: 'Role / Akses', icon: ShieldCheck },
    ],
  },
  {
    label: 'Rekrutmen & ATS',
    items: [
      { id: 'requisitions', label: 'Kebutuhan Rekrutmen', icon: ClipboardList },
      { id: 'turnover', label: 'Turnover & Retensi', icon: TrendingDown },
      { id: 'import_xlsx', label: 'Import XLSX / CSV', icon: FileSpreadsheet },
      { id: 'jobs', label: 'Lowongan Kerja', icon: Briefcase },
      { id: 'applications', label: 'Lamaran (ATS)', icon: FileText },
      { id: 'candidate_chat', label: 'Chat Pelamar', icon: MessageSquare },
      { id: 'applicants', label: 'Pelamar (Talent Pool)', icon: UserCheck },
      { id: 'meetings', label: 'Meetings & Interview', icon: CalendarClock },
      { id: 'psychotests', label: 'Bank Test / Psikotes', icon: ClipboardCheck },
      { id: 'custom_forms', label: 'Form Custom', icon: FormInput },
    ],
  },
  {
    label: 'Program & Konten',
    items: [
      { id: 'events', label: 'Master Event 2027', icon: CalendarDays },
      { id: 'registrations', label: 'Pendaftar Peserta', icon: Users },
      { id: 'inquiries', label: 'Kemitraan & Pesan', icon: Handshake },
      { id: 'blog', label: 'Blog & Artikel', icon: BookOpen },
      { id: 'cms', label: 'CMS Menu & Produk', icon: Layers },
    ],
  },
  {
    label: 'Pengaturan',
    items: [
      { id: 'admins', label: 'Peran & Akses Admin', icon: ShieldCheck },
      { id: 'settings', label: 'Pengaturan Aplikasi', icon: Settings },
    ],
  },
];

const NAV_ITEMS = NAV_GROUPS.flatMap((g) => g.items);

export function AdminCmsPage({
  user,
  authReady,
  adminRole,
  events,
  isUsingPreviewEvents,
  registrations,
  registrationsLoading,
  inquiries,
  inquiriesLoading,
  cmsItems,
  cmsLoading,
  adminList,
  adminListLoading,
  isSeedingEvents,
  isSeedingCms,
  missingS1WebinarCount = 0,
  isSeedingWebinars = false,
  legacyTemplateCount = 0,
  isDeletingLegacy = false,
  onExitAdmin,
  onSignIn,
  onSignOut,
  onSeedBaselineEvents,
  onSeedS1Webinars,
  onDeleteLegacyTemplates,
  onOpenCreateEvent,
  onOpenEditEvent,
  onUpdateEventStatus,
  onDeleteEvent,
  onUpdateRegistrationStatus,
  onDeleteRegistration,
  onUpdateInquiryStatus,
  onDeleteInquiry,
  onSeedCmsBaseline,
  onSaveCmsItem,
  onToggleCmsPublish,
  onDeleteCmsItem,
  onSaveAdminRecord,
  onDeleteAdminRecord,
  jobs,
  jobsLoading,
  isUsingPreviewJobs,
  isSeedingJobs,
  onSeedBaselineJobs,
  onOpenCreateJob,
  onOpenEditJob,
  onToggleJobPublish,
  onUpdateJobStatus,
  onDeleteJob,
  onViewPublicJobPortal,
  initialTab = 'recruitment_dashboard',
  applications,
  applicationsLoading,
  onUpdateApplication,
  onAssignTest,
  onDeleteApplication,
  requisitions,
  requisitionsLoading,
  onSaveRequisition,
  onDeleteRequisition,
  meetings,
  meetingsLoading,
  onSaveMeeting,
  onUpdateMeetingStatus,
  onDeleteMeeting,
  articles,
  articlesLoading,
  onSaveArticle,
  onToggleArticlePublish,
  onDeleteArticle,
  appSettings,
  onSaveAppSettings,
  turnoverRecords,
  turnoverLoading,
  onSaveTurnover,
  onDeleteTurnover,
  psychotests,
  psychotestsLoading,
  testSubmissions,
  testSubmissionsLoading,
  onSavePsychotest,
  onTogglePsychotestActive,
  onDeletePsychotest,
  onUpdateTestSubmissionNotes,
  onDeleteTestSubmission,
  onPreviewTest,
  customForms,
  customFormsLoading,
  customFormSubmissions,
  customFormSubmissionsLoading,
  onSaveCustomForm,
  onToggleCustomFormActive,
  onDeleteCustomForm,
  onDeleteCustomFormSubmission,
  onPreviewForm,
  onImportJobs,
  onImportApplications,
  onImportRequisitions,
  companies = [],
  companyBillingMap = {},
  companyMembers = [],
  companyInvoices = [],
  employerUsers = [],
  candidateProfiles = [],
  companyQuotaRequests = [],
  companySupportMessages = [],
  candidateSupportMessages = [],
  companiesLoading = false,
  onUpdateCompanyStatus,
  onUpdateCompanyQuota,
  onSaveCompanyPackage,
  onVerifyCompany,
  onReviewQuotaRequest,
  onSendAdminSupportMessage,
  onMarkAdminSupportRead,
  onSendAdminCandidateSupportMessage,
  onMarkAdminCandidateSupportRead,
  onSaveCompanyInvoice,
  onNotify,
}: AdminCmsPageProps) {
  const [activeTab, setActiveTab] = useState<AdminTab>(initialTab);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);

  // Cross-tab ATS linking states
  const [atsJobFilter, setAtsJobFilter] = useState<string>('all');
  const [atsStatusFilter, setAtsStatusFilter] = useState<ApplicationStatus | 'all'>('all');
  const [atsSelectedAppId, setAtsSelectedAppId] = useState<string | null>(null);
  const [atsInitialDetailTab, setAtsInitialDetailTab] = useState<
    'profil' | 'cv' | 'nilai' | 'chat' | null
  >(null);
  const [incomingCandidateMessages, setIncomingCandidateMessages] = useState<
    ApplicationMessageRecord[]
  >([]);
  const [initialSupportCompanyId, setInitialSupportCompanyId] = useState<string | null>(null);
  const [initialSupportCandidateUid, setInitialSupportCandidateUid] = useState<string | null>(null);
  const [meetingPrefillCandidate, setMeetingPrefillCandidate] =
    useState<JobApplicationRecord | null>(null);

  // Filters & search
  const [eventSearch, setEventSearch] = useState('');
  const [regSearch, setRegSearch] = useState('');
  const [regStatusFilter, setRegStatusFilter] = useState<RegistrationStatus | 'all'>('all');
  const [regProgramFilter, setRegProgramFilter] = useState<ProgramType | 'all'>('all');
  const [inqSearch, setInqSearch] = useState('');
  const [inqStatusFilter, setInqStatusFilter] = useState<InquiryStatus | 'all'>('all');

  // Inline delete confirms
  const [confirmDeleteEventId, setConfirmDeleteEventId] = useState<string | null>(null);
  const [confirmDeleteRegId, setConfirmDeleteRegId] = useState<string | null>(null);
  const [confirmDeleteInqId, setConfirmDeleteInqId] = useState<string | null>(null);
  const [confirmDeleteCmsId, setConfirmDeleteCmsId] = useState<string | null>(null);
  const [confirmDeleteAdminUid, setConfirmDeleteAdminUid] = useState<string | null>(null);

  // CMS Item Form Modal state
  const [cmsModalOpen, setCmsModalOpen] = useState(false);
  const [editingCmsId, setEditingCmsId] = useState<string | null>(null);
  const [cmsForm, setCmsForm] = useState<CmsItemFormInput>(DEFAULT_CMS_FORM);
  const [cmsFormError, setCmsFormError] = useState<string | null>(null);
  const [cmsSaving, setCmsSaving] = useState(false);

  // Admin Role Form state
  const [adminForm, setAdminForm] = useState<AdminFormInput>(DEFAULT_ADMIN_FORM);
  const [adminFormError, setAdminFormError] = useState<string | null>(null);
  const [adminSaving, setAdminSaving] = useState(false);

  const canWrite = adminRole === 'super_admin' || adminRole === 'editor';
  const canManageAdmins = adminRole === 'super_admin';

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? 'Dashboard';

  const pendingDraftArticleCount = useMemo(
    () => articles.filter((a) => !a.isPublished).length,
    [articles],
  );
  const pendingCompanyCount = useMemo(
    () => companies.filter((c) => c.status === 'pending').length,
    [companies],
  );
  const pendingQuotaReqCount = useMemo(
    () => companyQuotaRequests.filter((r) => r.status === 'pending').length,
    [companyQuotaRequests],
  );
  const unreadCompanySupportCount = useMemo(
    () => companySupportMessages.filter((m) => m.senderRole === 'company' && !m.isRead).length,
    [companySupportMessages],
  );
  const unreadCandidateSupportCount = useMemo(
    () => candidateSupportMessages.filter((m) => m.senderRole === 'candidate' && !m.isRead).length,
    [candidateSupportMessages],
  );

  // Real-time global incoming chat listener for Admin notification bell (single-field query, no composite index needed)
  useEffect(() => {
    if (!user || !adminRole) {
      setIncomingCandidateMessages([]);
      return;
    }
    const q = query(
      collection(db, 'applicationMessages'),
      where('senderRole', '==', 'candidate'),
      limit(100),
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: ApplicationMessageRecord[] = [];
        snap.forEach((docSnap) => {
          list.push({
            ...(docSnap.data() as Omit<ApplicationMessageRecord, 'id'>),
            id: docSnap.id,
          });
        });
        setIncomingCandidateMessages(list);
      },
      () => {
        // Silently ignore transient listener errors on top bar bell
      },
    );
    return () => unsubscribe();
  }, [user, adminRole]);

  const { unreadByAppId, totalUnreadChats, totalBellUnread, unreadChatThreads } = useMemo(() => {
    const appById = new Map(applications.map((a) => [a.id, a]));
    const countMap: Record<string, number> = {};
    const threadMap = new Map<string, ChatNotificationThread & { latestSec: number }>();
    let totalAppUnread = 0;
    let totalAllUnread = 0;

    const getSec = (ts: unknown): number => {
      if (!ts) return 0;
      if (ts instanceof Date) return ts.getTime() / 1000;
      if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
        return Number((ts as { seconds: number }).seconds);
      }
      return 0;
    };

    // 1. Pelamar -> Lowongan / ATS
    incomingCandidateMessages.forEach((msg) => {
      if (msg.isRead) return;
      totalAppUnread += 1;
      totalAllUnread += 1;
      countMap[msg.applicationId] = (countMap[msg.applicationId] ?? 0) + 1;
      const app = appById.get(msg.applicationId);
      const sec = getSec(msg.createdAt);
      const key = `app:${msg.applicationId}`;
      const existing = threadMap.get(key);
      if (!existing) {
        threadMap.set(key, {
          applicationId: key,
          title: app?.fullName || msg.senderName || 'Kandidat',
          subtitle: app
            ? `Pelamar · ${app.jobTitle} (${app.companyName})`
            : 'Pelamar · Lamaran Kandidat',
          latestMessage: msg.body,
          latestCreatedAt: msg.createdAt,
          latestSec: sec,
          unreadCount: 1,
        });
      } else {
        existing.unreadCount += 1;
        if (sec >= existing.latestSec) {
          existing.latestMessage = msg.body;
          existing.latestCreatedAt = msg.createdAt;
          existing.latestSec = sec;
        }
      }
    });

    // 2. Pelamar -> Web Admin Karierku (Chat langsung)
    candidateSupportMessages.forEach((msg) => {
      if (msg.senderRole !== 'candidate' || msg.isRead) return;
      totalAllUnread += 1;
      const sec = getSec(msg.createdAt);
      const key = `candidate_support:${msg.candidateUid}`;
      const existing = threadMap.get(key);
      if (!existing) {
        threadMap.set(key, {
          applicationId: key,
          title: msg.candidateName || msg.senderName || 'Pelamar',
          subtitle: 'Pelamar → Admin Web Karierku',
          latestMessage: msg.body,
          latestCreatedAt: msg.createdAt,
          latestSec: sec,
          unreadCount: 1,
        });
      } else {
        existing.unreadCount += 1;
        if (sec >= existing.latestSec) {
          existing.latestMessage = msg.body;
          existing.latestCreatedAt = msg.createdAt;
          existing.latestSec = sec;
        }
      }
    });

    // 3. Perusahaan -> Admin Web Karierku ('Pemilik System')
    companySupportMessages.forEach((msg) => {
      if (msg.senderRole !== 'company' || msg.isRead) return;
      totalAllUnread += 1;
      const sec = getSec(msg.createdAt);
      const key = `company_support:${msg.companyId}`;
      const existing = threadMap.get(key);
      if (!existing) {
        threadMap.set(key, {
          applicationId: key,
          title: msg.companyName || 'Perusahaan',
          subtitle: 'Perusahaan → Admin Web Karierku',
          latestMessage: msg.body,
          latestCreatedAt: msg.createdAt,
          latestSec: sec,
          unreadCount: 1,
        });
      } else {
        existing.unreadCount += 1;
        if (sec >= existing.latestSec) {
          existing.latestMessage = msg.body;
          existing.latestCreatedAt = msg.createdAt;
          existing.latestSec = sec;
        }
      }
    });

    const threads = Array.from(threadMap.values()).sort((a, b) => b.latestSec - a.latestSec);
    return {
      unreadByAppId: countMap,
      totalUnreadChats: totalAppUnread,
      totalBellUnread: totalAllUnread,
      unreadChatThreads: threads,
    };
  }, [incomingCandidateMessages, candidateSupportMessages, companySupportMessages, applications]);

  const recentStatusActivities = useMemo<NotificationActivityItem[]>(() => {
    const getSec = (ts: unknown): number => {
      if (!ts) return 0;
      if (ts instanceof Date) return ts.getTime() / 1000;
      if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
        return Number((ts as { seconds: number }).seconds);
      }
      return 0;
    };
    return [...applications]
      .filter((app) => Boolean(app.updatedAt || app.createdAt))
      .sort(
        (a, b) =>
          getSec(b.updatedAt || b.createdAt) - getSec(a.updatedAt || a.createdAt),
      )
      .slice(0, 8)
      .map((app) => ({
        id: `act-${app.id}-${app.status}`,
        applicationId: app.id,
        title: app.fullName,
        statusLabel: APPLICATION_STATUS_LABELS[app.status] || app.status,
        subtitle: app.jobTitle,
        updatedAt: app.updatedAt || app.createdAt,
      }));
  }, [applications]);

  const handleOpenChatFromBell = (threadKey: string) => {
    if (threadKey.startsWith('company_support:')) {
      const companyId = threadKey.slice('company_support:'.length);
      setInitialSupportCompanyId(companyId);
      setActiveTab('company_chat');
      return;
    }
    if (threadKey.startsWith('candidate_support:')) {
      const candidateUid = threadKey.slice('candidate_support:'.length);
      setInitialSupportCandidateUid(candidateUid);
      setActiveTab('candidate_chat');
      return;
    }
    const appId = threadKey.startsWith('app:') ? threadKey.slice('app:'.length) : threadKey;
    setAtsSelectedAppId(appId);
    setAtsInitialDetailTab('chat');
    setActiveTab('applications');
  };

  const handleOpenActivityFromBell = (applicationId: string) => {
    setAtsSelectedAppId(applicationId);
    setAtsInitialDetailTab('profil');
    setActiveTab('applications');
  };

  const filteredEvents = useMemo(() => {
    const q = eventSearch.trim().toLowerCase();
    return events.filter((ev) => {
      if (!q) return true;
      return (
        ev.title.toLowerCase().includes(q) ||
        ev.location.toLowerCase().includes(q) ||
        ev.picName.toLowerCase().includes(q) ||
        ev.quarter.toLowerCase().includes(q)
      );
    });
  }, [events, eventSearch]);

  const filteredRegs = useMemo(() => {
    const q = regSearch.trim().toLowerCase();
    return registrations.filter((r) => {
      if (regStatusFilter !== 'all' && r.status !== regStatusFilter) return false;
      if (regProgramFilter !== 'all' && r.programType !== regProgramFilter) return false;
      if (!q) return true;
      return (
        r.fullName.toLowerCase().includes(q) ||
        r.email.toLowerCase().includes(q) ||
        r.phone.toLowerCase().includes(q) ||
        r.selectedPackage.toLowerCase().includes(q) ||
        r.organization.toLowerCase().includes(q)
      );
    });
  }, [registrations, regSearch, regStatusFilter, regProgramFilter]);

  const filteredInqs = useMemo(() => {
    const q = inqSearch.trim().toLowerCase();
    return inquiries.filter((i) => {
      if (inqStatusFilter !== 'all' && i.status !== inqStatusFilter) return false;
      if (!q) return true;
      return (
        i.fullName.toLowerCase().includes(q) ||
        i.organization.toLowerCase().includes(q) ||
        i.email.toLowerCase().includes(q) ||
        i.message.toLowerCase().includes(q)
      );
    });
  }, [inquiries, inqSearch, inqStatusFilter]);

  const sortedCmsItems = useMemo(
    () => [...cmsItems].sort((a, b) => a.displayOrder - b.displayOrder),
    [cmsItems],
  );

  const openCreateCms = () => {
    setEditingCmsId(null);
    setCmsForm({
      ...DEFAULT_CMS_FORM,
      displayOrder: sortedCmsItems.length + 1,
    });
    setCmsFormError(null);
    setCmsModalOpen(true);
  };

  const openEditCms = (item: CmsItemRecord) => {
    setEditingCmsId(item.id);
    setCmsForm({
      section: item.section,
      displayOrder: item.displayOrder,
      numberLabel: item.numberLabel,
      title: item.title,
      subtitle: item.subtitle,
      description: item.description,
      promoPrice: item.promoPrice,
      originalPrice: item.originalPrice,
      flyerImageUrl: item.flyerImageUrl,
      instagramUrl: item.instagramUrl,
      interest: item.interest,
      ctaLabel: item.ctaLabel,
      isPublished: item.isPublished,
    });
    setCmsFormError(null);
    setCmsModalOpen(true);
  };

  const handleSubmitCms = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned: CmsItemFormInput = {
      ...cmsForm,
      numberLabel: cmsForm.numberLabel.trim(),
      title: cmsForm.title.trim(),
      subtitle: cmsForm.subtitle.trim(),
      description: cmsForm.description.trim(),
      promoPrice: cmsForm.promoPrice.trim(),
      originalPrice: cmsForm.originalPrice.trim(),
      flyerImageUrl: cmsForm.flyerImageUrl.trim(),
      instagramUrl: cmsForm.instagramUrl.trim(),
      ctaLabel: cmsForm.ctaLabel.trim(),
      displayOrder: Number.parseInt(String(cmsForm.displayOrder), 10) || 0,
    };
    const err = validateCmsItemInput(cleaned);
    if (err) {
      setCmsFormError(err);
      return;
    }
    setCmsFormError(null);
    setCmsSaving(true);
    try {
      await onSaveCmsItem(cleaned, editingCmsId ?? undefined);
      setCmsModalOpen(false);
    } catch (error) {
      setCmsFormError(error instanceof Error ? error.message : 'Gagal menyimpan menu CMS.');
    } finally {
      setCmsSaving(false);
    }
  };

  const handleSubmitAdmin = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned: AdminFormInput = {
      uid: adminForm.uid.trim(),
      email: adminForm.email.trim(),
      displayName: adminForm.displayName.trim(),
      role: adminForm.role,
    };
    const err = validateAdminInput(cleaned);
    if (err) {
      setAdminFormError(err);
      return;
    }
    setAdminFormError(null);
    setAdminSaving(true);
    try {
      await onSaveAdminRecord(cleaned);
      setAdminForm(DEFAULT_ADMIN_FORM);
    } catch (error) {
      setAdminFormError(error instanceof Error ? error.message : 'Gagal menyimpan peran admin.');
    } finally {
      setAdminSaving(false);
    }
  };

  const handleCopyUid = async () => {
    if (!user?.uid) return;
    try {
      await navigator.clipboard.writeText(user.uid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2400);
    } catch {
      // clipboard fallback omitted
    }
  };

  // --- LOGIN / ACCESS GATE ---
  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-sm font-medium text-slate-600">Memeriksa sesi dan hak akses CMS...</div>
      </div>
    );
  }

  if (!user || !adminRole) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        <header className="bg-[#083F70] text-white border-b border-white/10">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <img
                src="/assets/aistudio/Logo_Fixed_b71158ef.jpg"
                alt="Karierku"
                referrerPolicy="no-referrer"
                className="h-8 w-auto object-contain rounded-sm"
              />
              <span className="text-sm font-semibold text-white/90 whitespace-nowrap">
                Web Admin &amp; CMS
              </span>
            </div>
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white border border-white/25 rounded-lg hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali ke Website
            </button>
          </div>
        </header>

        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="p-6 sm:p-8 border-b border-slate-100">
              <div className="w-11 h-11 rounded-xl bg-[#083F70]/10 text-[#083F70] flex items-center justify-center">
                <Lock className="w-5 h-5" />
              </div>
              <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900">
                {!user
                  ? 'Masuk ke Panel Web Admin / CMS Karierku'
                  : 'Akun Anda Belum Memiliki Peran Akses'}
              </h1>
              <p className="mt-2 text-sm text-slate-600 leading-relaxed">
                {!user
                  ? 'Gunakan akun Google resmi tim Karierku untuk masuk ke halaman CMS, mengelola menu produk, Master Event 2027, data pendaftar, dan laporan database.'
                  : `Anda masuk sebagai ${user.email}, namun UID akun ini belum terdaftar dalam daftar peran admin Karierku.`}
              </p>

              {!user ? (
                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => void onSignIn()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] transition-colors cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    Masuk dengan Google
                  </button>
                  <button
                    type="button"
                    onClick={onExitAdmin}
                    className="px-4 py-2.5 text-sm font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    Lihat Website Publik
                  </button>
                </div>
              ) : (
                <div className="mt-6 space-y-4">
                  <div className="bg-slate-50 border border-slate-200 rounded-xl p-4">
                    <p className="text-xs font-semibold text-slate-600">
                      Kirimkan Firebase UID berikut kepada Super Admin ({ADMIN_EMAIL}):
                    </p>
                    <div className="mt-2 flex items-center gap-2">
                      <code className="flex-1 px-3 py-2 text-xs font-mono bg-white border border-slate-200 rounded-lg text-slate-900 break-all">
                        {user.uid}
                      </code>
                      <button
                        type="button"
                        onClick={() => void handleCopyUid()}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#083F70] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {copiedUid ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedUid ? 'Disalin' : 'Salin UID'}
                      </button>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void onSignOut()}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    Keluar &amp; Ganti Akun Google
                  </button>
                </div>
              )}
            </div>

            <div className="p-6 sm:p-8 bg-slate-50/70">
              <p className="text-xs font-semibold text-slate-700">
                Pembagian Peran &amp; Hak Akses (Roles) Karierku CMS
              </p>
              <div className="mt-4 divide-y divide-slate-200 text-xs">
                {(['super_admin', 'editor', 'viewer'] as AdminRole[]).map((role) => (
                  <div key={role} className="py-2.5 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-4">
                    <span className="font-semibold text-[#083F70] sm:w-44 shrink-0">
                      {ADMIN_ROLE_LABELS[role]}
                    </span>
                    <span className="text-slate-600 leading-relaxed">
                      {ADMIN_ROLE_DESCRIPTIONS[role]}
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-4 text-xs text-slate-500">
                Akun Super Admin utama: <strong className="text-slate-700">{ADMIN_EMAIL}</strong>
              </p>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 bg-[#062E54] text-white border-r border-white/10 print:hidden">
        <div className="h-16 px-5 flex items-center gap-3 border-b border-white/10 shrink-0">
          <img
            src="/assets/aistudio/Logo_Fixed_b71158ef.jpg"
            alt="Karierku"
            referrerPolicy="no-referrer"
            className="h-8 w-auto object-contain rounded-sm"
          />
          <span className="text-xs font-semibold text-[#F5A600] whitespace-nowrap">
            Admin Karierku
          </span>
        </div>

        <nav aria-label="Menu Admin CMS" className="flex-1 px-3 py-4 space-y-5 overflow-y-auto">
          {NAV_GROUPS.map((group) => (
            <div key={group.label} className="space-y-1">
              <p className="px-3.5 text-[10px] font-bold uppercase tracking-wider text-white/45">
                {group.label}
              </p>
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setActiveTab(item.id)}
                    className={`w-full flex items-center gap-3 px-3.5 py-2 text-[13px] font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                      active
                        ? 'bg-[#F5A600] text-[#062E54] font-semibold'
                        : 'text-white/80 hover:bg-white/10 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span className="truncate flex-1 text-left">{item.label}</span>
                    {item.id === 'blog' && pendingDraftArticleCount > 0 && (
                      <span
                        className={`text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums shrink-0 ${
                          active
                            ? 'bg-[#062E54] text-[#F5A600]'
                            : 'bg-[#F5A600] text-[#062E54]'
                        }`}
                      >
                        {pendingDraftArticleCount}
                      </span>
                    )}
                    {item.id === 'applications' && totalUnreadChats > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-600 text-white tabular-nums shrink-0">
                        {totalUnreadChats > 99 ? '99+' : totalUnreadChats}
                      </span>
                    )}
                    {item.id === 'candidate_chat' && unreadCandidateSupportCount > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-600 text-white tabular-nums shrink-0">
                        {unreadCandidateSupportCount > 99 ? '99+' : unreadCandidateSupportCount}
                      </span>
                    )}
                    {item.id === 'company_requests' && pendingQuotaReqCount > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#F5A600] text-[#062E54] tabular-nums shrink-0">
                        {pendingQuotaReqCount}
                      </span>
                    )}
                    {item.id === 'company_chat' && unreadCompanySupportCount > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-600 text-white tabular-nums shrink-0">
                        {unreadCompanySupportCount > 99 ? '99+' : unreadCompanySupportCount}
                      </span>
                    )}
                    {item.id === 'company_roles' && pendingCompanyCount > 0 && (
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-400 text-[#062E54] tabular-nums shrink-0">
                        {pendingCompanyCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="p-4 border-t border-white/10 space-y-3 shrink-0">
          <div className="text-xs">
            <p className="font-semibold text-white truncate">{user.displayName || user.email}</p>
            <p className="text-white/65 truncate">{user.email}</p>
            <p className="mt-1 text-[#F5A600] font-semibold">{ADMIN_ROLE_LABELS[adminRole]}</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExitAdmin}
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Website
            </button>
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white/85 hover:text-white bg-white/5 hover:bg-white/15 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
              title="Keluar akun"
            >
              <LogOut className="w-3.5 h-3.5" />
              Keluar
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex print:hidden">
          <div
            className="fixed inset-0 bg-slate-900/50"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-[#062E54] text-white flex flex-col z-10">
            <div className="h-16 px-4 flex items-center justify-between border-b border-white/10">
              <span className="text-sm font-bold text-[#F5A600]">Karierku Admin Karierku</span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="w-9 h-9 rounded-lg flex items-center justify-center hover:bg-white/10 cursor-pointer"
                aria-label="Tutup menu"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-4 overflow-y-auto">
              {NAV_GROUPS.map((group) => (
                <div key={group.label} className="space-y-1">
                  <p className="px-3 text-[10px] font-bold uppercase tracking-wider text-white/45">
                    {group.label}
                  </p>
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const active = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(item.id);
                          setSidebarOpen(false);
                        }}
                        className={`w-full flex items-center gap-3 px-3.5 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                          active
                            ? 'bg-[#F5A600] text-[#062E54] font-semibold'
                            : 'text-white/80 hover:bg-white/10 hover:text-white'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span className="flex-1 text-left">{item.label}</span>
                        {item.id === 'blog' && pendingDraftArticleCount > 0 && (
                          <span
                            className={`text-[10px] font-bold px-1.5 py-0.5 rounded tabular-nums shrink-0 ${
                              active
                                ? 'bg-[#062E54] text-[#F5A600]'
                                : 'bg-[#F5A600] text-[#062E54]'
                            }`}
                          >
                            {pendingDraftArticleCount}
                          </span>
                        )}
                        {item.id === 'applications' && totalUnreadChats > 0 && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-600 text-white tabular-nums shrink-0">
                            {totalUnreadChats > 99 ? '99+' : totalUnreadChats}
                          </span>
                        )}
                        {item.id === 'candidate_chat' && unreadCandidateSupportCount > 0 && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-600 text-white tabular-nums shrink-0">
                            {unreadCandidateSupportCount > 99 ? '99+' : unreadCandidateSupportCount}
                          </span>
                        )}
                        {item.id === 'company_requests' && pendingQuotaReqCount > 0 && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-[#F5A600] text-[#062E54] tabular-nums shrink-0">
                            {pendingQuotaReqCount}
                          </span>
                        )}
                        {item.id === 'company_chat' && unreadCompanySupportCount > 0 && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-red-600 text-white tabular-nums shrink-0">
                            {unreadCompanySupportCount > 99 ? '99+' : unreadCompanySupportCount}
                          </span>
                        )}
                        {item.id === 'company_roles' && pendingCompanyCount > 0 && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-amber-400 text-[#062E54] tabular-nums shrink-0">
                            {pendingCompanyCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </nav>
            <div className="p-4 border-t border-white/10 space-y-2 text-xs">
              <p className="font-semibold text-white truncate">{user.email}</p>
              <p className="text-[#F5A600] font-semibold">{ADMIN_ROLE_LABELS[adminRole]}</p>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={onExitAdmin}
                  className="flex-1 py-2 bg-white/10 rounded-lg font-semibold cursor-pointer"
                >
                  Website
                </button>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="flex-1 py-2 bg-white/5 rounded-lg font-semibold cursor-pointer"
                >
                  Keluar
                </button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 print:hidden">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen((p) => !p)}
              className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
              aria-label="Toggle Navigation Menu"
              title="Toggle Navigation Menu"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden inline-flex items-center justify-center w-9 h-9 rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 cursor-pointer shrink-0"
              aria-label="Buka menu Admin CMS"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="text-slate-400 hidden sm:inline">Admin Karierku /</span>
              <span className="font-semibold text-slate-900 truncate">{activeNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <ChatNotificationBell
              threads={unreadChatThreads}
              activityItems={recentStatusActivities}
              totalUnread={totalBellUnread}
              variant="light"
              headerTitle="Notifikasi & Chat"
              emptyText="Belum ada pesan atau aktivitas status terbaru."
              onSelectThread={handleOpenChatFromBell}
              onSelectActivity={handleOpenActivityFromBell}
            />
            {pendingDraftArticleCount > 0 && activeTab !== 'blog' && (
              <button
                type="button"
                onClick={() => setActiveTab('blog')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#8A5B00] bg-amber-50 border border-amber-300 rounded-lg hover:bg-amber-100 transition-colors cursor-pointer whitespace-nowrap"
              >
                <BellRing className="w-3.5 h-3.5" />
                {pendingDraftArticleCount} Draft Blog
              </button>
            )}
            <span className="hidden md:inline text-xs font-medium text-slate-500">
              Peran: <strong className="text-[#083F70]">{ADMIN_ROLE_LABELS[adminRole]}</strong>
            </span>
            <button
              type="button"
              onClick={onExitAdmin}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Lihat Website
            </button>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {!canWrite && activeTab !== 'laporan' && (
            <div className="mb-5 p-3.5 bg-slate-100 border border-slate-200 rounded-xl text-xs text-slate-700">
              Mode <strong className="font-semibold">Viewer Laporan (Hanya Baca)</strong> aktif.
              Anda dapat memantau data dan mengunduh laporan CSV/PDF, namun tidak dapat mengubah atau
              menghapus data.
            </div>
          )}

          {/* TAB: DASHBOARD REKRUTMEN & ATS */}
          {activeTab === 'recruitment_dashboard' && (
            <AdminRecruitmentDashboard
              jobs={jobs}
              applications={applications}
              requisitions={requisitions}
              meetings={meetings}
              onNavigateTab={(t) => setActiveTab(t)}
              onOpenApplicationsWithStatus={(status) => {
                setAtsStatusFilter(status);
                setActiveTab('applications');
              }}
              onSelectApplication={(appId) => {
                setAtsSelectedAppId(appId);
                setActiveTab('applications');
              }}
            />
          )}

          {/* TAB: KEBUTUHAN REKRUTMEN */}
          {activeTab === 'requisitions' && (
            <AdminRequisitionsTab
              requisitions={requisitions}
              isLoading={requisitionsLoading}
              canWrite={canWrite}
              onSaveRequisition={onSaveRequisition}
              onDeleteRequisition={onDeleteRequisition}
            />
          )}

          {/* TAB 1: LAPORAN DATABASE */}
          {activeTab === 'laporan' && (
            <AdminReportPanel
              events={events}
              registrations={registrations}
              inquiries={inquiries}
              isUsingPreviewEvents={isUsingPreviewEvents}
            />
          )}

          {/* TAB: JOB PORTAL (LOWONGAN KERJA) */}
          {activeTab === 'jobs' && (
            <AdminJobsTab
              jobs={jobs}
              applications={applications}
              jobsLoading={jobsLoading}
              isUsingPreviewJobs={isUsingPreviewJobs}
              canWrite={canWrite}
              isSeedingJobs={isSeedingJobs}
              onSeedBaselineJobs={onSeedBaselineJobs}
              onOpenCreateJob={onOpenCreateJob}
              onOpenEditJob={onOpenEditJob}
              onToggleJobPublish={onToggleJobPublish}
              onUpdateJobStatus={onUpdateJobStatus}
              onDeleteJob={onDeleteJob}
              onViewPublicPortal={onViewPublicJobPortal}
              onManageCandidates={(jobTitle) => {
                setAtsJobFilter(jobTitle);
                setActiveTab('applications');
              }}
              onNotify={onNotify}
            />
          )}

          {/* TAB: LAMARAN (SPLIT-VIEW ATS) */}
          {activeTab === 'applications' && (
            <AdminApplicationsTab
              applications={applications}
              psychotests={psychotests}
              adminDisplayName={user.displayName || user.email || 'Tim HR Karierku'}
              isLoading={applicationsLoading}
              canWrite={canWrite}
              initialJobFilter={atsJobFilter}
              initialStatusFilter={atsStatusFilter}
              initialSelectedAppId={atsSelectedAppId}
              initialDetailTab={atsInitialDetailTab}
              unreadByAppId={unreadByAppId}
              onClearInitialFilters={() => {
                setAtsJobFilter('all');
                setAtsStatusFilter('all');
                setAtsSelectedAppId(null);
                setAtsInitialDetailTab(null);
              }}
              onUpdateApplication={onUpdateApplication}
              onAssignTest={onAssignTest}
              onDeleteApplication={onDeleteApplication}
              onScheduleInterview={(app) => {
                setMeetingPrefillCandidate(app);
                setActiveTab('meetings');
              }}
            />
          )}

          {/* TAB: PELAMAR (TALENT POOL) */}
          {activeTab === 'applicants' && (
            <AdminApplicantsTab
              applications={applications}
              jobs={jobs}
              isLoading={applicationsLoading}
              onOpenApplication={(appId) => {
                setAtsSelectedAppId(appId);
                setActiveTab('applications');
              }}
            />
          )}

          {/* TAB: MEETINGS & INTERVIEW */}
          {activeTab === 'meetings' && (
            <AdminMeetingsTab
              meetings={meetings}
              isLoading={meetingsLoading}
              canWrite={canWrite}
              prefillCandidate={meetingPrefillCandidate}
              onClearPrefill={() => setMeetingPrefillCandidate(null)}
              onSaveMeeting={onSaveMeeting}
              onUpdateMeetingStatus={onUpdateMeetingStatus}
              onDeleteMeeting={onDeleteMeeting}
            />
          )}

          {/* TAB: BLOG & ARTIKEL */}
          {activeTab === 'blog' && (
            <AdminBlogTab
              articles={articles}
              isLoading={articlesLoading}
              canWrite={canWrite}
              onSaveArticle={onSaveArticle}
              onTogglePublish={onToggleArticlePublish}
              onDeleteArticle={onDeleteArticle}
              onNotify={onNotify}
              appUrl={appSettings.appUrl}
            />
          )}

          {/* TAB: PENGATURAN APLIKASI */}
          {activeTab === 'settings' && (
            <AdminSettingsTab
              settings={appSettings}
              canManageSettings={canManageAdmins}
              companies={companies}
              employerUsers={employerUsers}
              companyMembers={companyMembers}
              candidateProfiles={candidateProfiles}
              onSaveSettings={onSaveAppSettings}
              onOpenTalentPool={() => setActiveTab('applicants')}
            />
          )}

          {/* TAB: PLATFORM -> PERUSAHAAN & KLIEN OVERVIEW */}
          {activeTab === 'company_overview' && (
            <AdminCompanyOverviewTab
              companies={companies}
              jobs={jobs}
              applications={applications}
              quotaRequests={companyQuotaRequests}
              supportMessages={companySupportMessages}
              employerUsers={employerUsers}
              onNavigate={(tab) => setActiveTab(tab)}
            />
          )}

          {/* TAB: PERUSAHAAN & KLIEN */}
          {activeTab === 'companies' && (
            <AdminCompaniesTab
              companies={companies}
              billingMap={companyBillingMap}
              members={companyMembers}
              invoices={companyInvoices}
              jobs={jobs}
              applications={applications}
              isLoading={companiesLoading}
              canWrite={canWrite}
              isSuperAdmin={canManageAdmins}
              onUpdateCompanyStatus={
                onUpdateCompanyStatus ?? (async () => {})
              }
              onUpdateCompanyQuota={onUpdateCompanyQuota}
              onSaveCompanyPackage={onSaveCompanyPackage}
              onSaveInvoice={
                onSaveCompanyInvoice ?? (async () => {})
              }
              onOpenApplicationsForCompany={(company) => {
                setAtsJobFilter('all');
                setAtsStatusFilter('all');
                setActiveTab('company_reports');
                onNotify(`Menampilkan laporan & seluruh CV untuk ${company.name}.`);
              }}
            />
          )}

          {/* TAB: PERUSAHAAN -> INFORMASI LOKER */}
          {activeTab === 'company_jobs' && (
            <AdminCompanyJobsTab
              companies={companies}
              jobs={jobs}
              applications={applications}
            />
          )}

          {/* TAB: PERUSAHAAN -> PENGAJUAN KUOTA */}
          {activeTab === 'company_requests' && (
            <AdminCompanyRequestsTab
              requests={companyQuotaRequests}
              isSuperAdmin={canManageAdmins}
              onReviewRequest={onReviewQuotaRequest ?? (async () => {})}
            />
          )}

          {/* TAB: PERUSAHAAN -> LAPORAN PERUSAHAAN & SEMUA CV */}
          {activeTab === 'company_reports' && (
            <AdminCompanyReportsTab
              companies={companies}
              jobs={jobs}
              applications={applications}
              candidateProfiles={candidateProfiles}
              canWrite={canWrite}
              onOpenChatForApplication={(appId) => {
                setAtsSelectedAppId(appId);
                setAtsInitialDetailTab('chat');
                setActiveTab('applications');
              }}
            />
          )}

          {/* TAB: PERUSAHAAN -> HUBUNGI KAMI REAL-TIME CHAT */}
          {activeTab === 'company_chat' && (
            <AdminCompanyChatTab
              companies={companies}
              messages={companySupportMessages}
              canWrite={canWrite}
              initialCompanyId={initialSupportCompanyId}
              onClearInitialCompanyId={() => setInitialSupportCompanyId(null)}
              onSendMessage={onSendAdminSupportMessage ?? (async () => {})}
              onMarkRead={onMarkAdminSupportRead ?? (async () => {})}
            />
          )}

          {/* TAB: CHAT LANGSUNG PELAMAR -> ADMIN WEB KARIERKU */}
          {activeTab === 'candidate_chat' && (
            <AdminCandidateChatTab
              candidateProfiles={candidateProfiles}
              messages={candidateSupportMessages}
              canWrite={canWrite}
              initialCandidateUid={initialSupportCandidateUid}
              onClearInitialCandidateUid={() => setInitialSupportCandidateUid(null)}
              onSendMessage={onSendAdminCandidateSupportMessage ?? (async () => {})}
              onMarkRead={onMarkAdminCandidateSupportRead ?? (async () => {})}
            />
          )}

          {/* TAB: PERUSAHAAN -> ROLE / AKSES & VERIFIKASI */}
          {activeTab === 'company_roles' && (
            <AdminCompanyRolesTab
              companies={companies}
              employerUsers={employerUsers}
              members={companyMembers}
              isSuperAdmin={canManageAdmins}
              onVerifyCompany={onVerifyCompany ?? (async () => {})}
            />
          )}

          {/* TAB: TURNOVER & RETENSI */}
          {activeTab === 'turnover' && (
            <AdminTurnoverTab
              records={turnoverRecords}
              isLoading={turnoverLoading}
              canWrite={canWrite}
              onSave={onSaveTurnover}
              onDelete={onDeleteTurnover}
            />
          )}

          {/* TAB: IMPORT XLSX */}
          {activeTab === 'import_xlsx' && (
            <AdminImportXlsxTab
              canWrite={canWrite}
              onImportJobs={onImportJobs}
              onImportApplications={onImportApplications}
              onImportRequisitions={onImportRequisitions}
              onNotify={onNotify}
            />
          )}

          {/* TAB: BANK TEST / PSIKOTES */}
          {activeTab === 'psychotests' && (
            <AdminPsychotestsTab
              tests={psychotests}
              testsLoading={psychotestsLoading}
              submissions={testSubmissions}
              submissionsLoading={testSubmissionsLoading}
              canWrite={canWrite}
              onSaveTest={onSavePsychotest}
              onToggleTestActive={onTogglePsychotestActive}
              onDeleteTest={onDeletePsychotest}
              onUpdateSubmissionNotes={onUpdateTestSubmissionNotes}
              onDeleteSubmission={onDeleteTestSubmission}
              onPreviewTest={onPreviewTest}
              onNotify={onNotify}
            />
          )}

          {/* TAB: FORM CUSTOM */}
          {activeTab === 'custom_forms' && (
            <AdminCustomFormsTab
              forms={customForms}
              formsLoading={customFormsLoading}
              submissions={customFormSubmissions}
              submissionsLoading={customFormSubmissionsLoading}
              canWrite={canWrite}
              onSaveForm={onSaveCustomForm}
              onToggleFormActive={onToggleCustomFormActive}
              onDeleteForm={onDeleteCustomForm}
              onDeleteSubmission={onDeleteCustomFormSubmission}
              onPreviewForm={onPreviewForm}
              onNotify={onNotify}
            />
          )}

          {/* TAB 2: MASTER EVENT 2027 */}
          {activeTab === 'events' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                    Master Event 2027
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Kelola seluruh jadwal pelatihan, seminar, webinar, dan event tahun 2027.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => exportEventsCsv(filteredEvents)}
                    disabled={filteredEvents.length === 0}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Ekspor CSV
                  </button>
                  {canWrite && isUsingPreviewEvents && (
                    <button
                      type="button"
                      disabled={isSeedingEvents}
                      onClick={() => void onSeedBaselineEvents()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                    >
                      <Database className="w-3.5 h-3.5" />
                      {isSeedingEvents ? 'Menyimpan...' : `Simpan ${events.length} Agenda Awal`}
                    </button>
                  )}
                  {canWrite && legacyTemplateCount > 0 && onDeleteLegacyTemplates && (
                    <button
                      type="button"
                      disabled={isDeletingLegacy}
                      onClick={() => void onDeleteLegacyTemplates()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      {isDeletingLegacy
                        ? 'Menghapus...'
                        : `Hapus ${legacyTemplateCount} Template Lama`}
                    </button>
                  )}
                  {canWrite && !isUsingPreviewEvents && missingS1WebinarCount > 0 && onSeedS1Webinars && (
                    <button
                      type="button"
                      disabled={isSeedingWebinars}
                      onClick={() => void onSeedS1Webinars()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                    >
                      <Database className="w-3.5 h-3.5" />
                      {isSeedingWebinars
                        ? 'Menyimpan...'
                        : `Simpan ${missingS1WebinarCount} Webinar S1`}
                    </button>
                  )}
                  {canWrite && (
                    <button
                      type="button"
                      onClick={onOpenCreateEvent}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Event
                    </button>
                  )}
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <input
                  type="search"
                  value={eventSearch}
                  onChange={(e) => setEventSearch(e.target.value)}
                  placeholder="Cari judul event, kota, kuartal, atau PIC..."
                  className="w-full max-w-md px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                />
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[900px] text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                        <th className="py-3 px-5">Jadwal</th>
                        <th className="py-3 px-4">Program &amp; Lokasi</th>
                        <th className="py-3 px-4">PIC</th>
                        <th className="py-3 px-4 text-right">Target</th>
                        <th className="py-3 px-4 text-right">Biaya</th>
                        <th className="py-3 px-4">Status</th>
                        <th className="py-3 px-5 text-right">Aksi</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {filteredEvents.map((ev) => (
                        <tr key={ev.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-5 whitespace-nowrap">
                            <p className="font-mono font-semibold text-slate-900">{ev.quarter}</p>
                            <p className="text-slate-500">{formatDateRangeId(ev.dateStart, ev.dateEnd)}</p>
                          </td>
                          <td className="py-3 px-4">
                            <p className="font-semibold text-slate-900">{ev.title}</p>
                            <p className="text-slate-500 mt-0.5">
                              {CATEGORY_LABELS[ev.category]} · {FORMAT_LABELS[ev.format]} · {ev.location}
                              {ev.isPreviewOnly ? ' · Pratinjau' : ''}
                            </p>
                          </td>
                          <td className="py-3 px-4 text-slate-700">{ev.picName}</td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                            {formatNumberId(ev.targetAttendees)}
                          </td>
                          <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 font-medium">
                            {ev.budgetIdr === 0 ? (
                              <span className="font-semibold text-emerald-700">FREE</span>
                            ) : (
                              formatRupiah(ev.budgetIdr)
                            )}
                          </td>
                          <td className="py-3 px-4">
                            {canWrite && !ev.isPreviewOnly ? (
                              <select
                                aria-label={`Ubah status ${ev.title}`}
                                value={ev.status}
                                onChange={(e) =>
                                  void onUpdateEventStatus(ev, e.target.value as EventStatus)
                                }
                                className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white text-slate-800"
                              >
                                {(['rencana', 'persiapan', 'terjadwal', 'selesai'] as EventStatus[]).map(
                                  (st) => (
                                    <option key={st} value={st}>
                                      {STATUS_LABELS[st]}
                                    </option>
                                  ),
                                )}
                              </select>
                            ) : (
                              <span className="text-slate-700">{STATUS_LABELS[ev.status]}</span>
                            )}
                          </td>
                          <td className="py-3 px-5 text-right whitespace-nowrap">
                            {canWrite && !ev.isPreviewOnly ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  onClick={() => onOpenEditEvent(ev)}
                                  className="text-slate-600 hover:text-[#083F70] font-semibold cursor-pointer"
                                >
                                  Ubah
                                </button>
                                {confirmDeleteEventId === ev.id ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        void onDeleteEvent(ev);
                                        setConfirmDeleteEventId(null);
                                      }}
                                      className="text-red-600 font-semibold hover:underline cursor-pointer"
                                    >
                                      Hapus
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteEventId(null)}
                                      className="text-slate-500 hover:underline cursor-pointer"
                                    >
                                      Batal
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteEventId(ev.id)}
                                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                                    aria-label={`Hapus ${ev.title}`}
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
              </div>
            </div>
          )}

          {/* TAB 3: PENDAFTAR PESERTA */}
          {activeTab === 'registrations' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                    Database Pendaftar Peserta
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {registrations.length} pengajuan pendaftaran tersimpan di Firestore (dilindungi PII).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => exportRegistrationsCsv(filteredRegs)}
                  disabled={filteredRegs.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Ekspor CSV Pendaftar
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
                <input
                  type="search"
                  value={regSearch}
                  onChange={(e) => setRegSearch(e.target.value)}
                  placeholder="Cari nama, email, WA, instansi, atau paket..."
                  className="flex-1 min-w-[220px] px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                />
                <select
                  aria-label="Filter program pendaftar"
                  value={regProgramFilter}
                  onChange={(e) => setRegProgramFilter(e.target.value as ProgramType | 'all')}
                  className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg"
                >
                  <option value="all">Semua Program</option>
                  {(['sertifikasi_bnsp', 'pelatihan', 'seminar', 'webinar', 'event'] as ProgramType[]).map(
                    (pt) => (
                      <option key={pt} value={pt}>
                        {PROGRAM_TYPE_LABELS[pt]}
                      </option>
                    ),
                  )}
                </select>
                <select
                  aria-label="Filter status pendaftar"
                  value={regStatusFilter}
                  onChange={(e) => setRegStatusFilter(e.target.value as RegistrationStatus | 'all')}
                  className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg"
                >
                  <option value="all">Semua Status</option>
                  {(['baru', 'terkonfirmasi', 'terdaftar', 'dibatalkan'] as RegistrationStatus[]).map(
                    (st) => (
                      <option key={st} value={st}>
                        {REGISTRATION_STATUS_LABELS[st]}
                      </option>
                    ),
                  )}
                </select>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                {registrationsLoading ? (
                  <div className="p-8 text-center text-sm text-slate-500">Memuat data pendaftar...</div>
                ) : filteredRegs.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    Belum ada data pendaftar yang sesuai filter.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[920px] text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                          <th className="py-3 px-5">Peserta &amp; Kontak</th>
                          <th className="py-3 px-4">Program &amp; Paket</th>
                          <th className="py-3 px-4 text-right">Jml</th>
                          <th className="py-3 px-4">Jadwal</th>
                          <th className="py-3 px-4">Status</th>
                          <th className="py-3 px-5 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredRegs.map((reg) => (
                          <tr key={reg.id} className="hover:bg-slate-50/70 align-top">
                            <td className="py-3 px-5">
                              <p className="font-semibold text-slate-900">{reg.fullName}</p>
                              <p className="text-slate-500 mt-0.5">
                                {reg.email} · {reg.phone}
                              </p>
                              {reg.organization && (
                                <p className="text-slate-500">{reg.organization}</p>
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-semibold text-slate-900">{reg.selectedPackage}</p>
                              <p className="text-slate-500 mt-0.5">
                                {PROGRAM_TYPE_LABELS[reg.programType]} · {FORMAT_LABELS[reg.attendanceMode]}
                              </p>
                              {reg.notes && <p className="text-slate-500 mt-1 italic">{reg.notes}</p>}
                            </td>
                            <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                              {reg.participantCount}
                            </td>
                            <td className="py-3 px-4 text-slate-600">{reg.preferredSchedule || '—'}</td>
                            <td className="py-3 px-4">
                              {canWrite ? (
                                <select
                                  aria-label={`Ubah status ${reg.fullName}`}
                                  value={reg.status}
                                  onChange={(e) =>
                                    void onUpdateRegistrationStatus(
                                      reg.id,
                                      e.target.value as RegistrationStatus,
                                    )
                                  }
                                  className="px-2 py-1 text-xs border border-slate-300 rounded-md bg-white text-slate-800"
                                >
                                  {(
                                    ['baru', 'terkonfirmasi', 'terdaftar', 'dibatalkan'] as RegistrationStatus[]
                                  ).map((st) => (
                                    <option key={st} value={st}>
                                      {REGISTRATION_STATUS_LABELS[st]}
                                    </option>
                                  ))}
                                </select>
                              ) : (
                                <span className="text-slate-700">
                                  {REGISTRATION_STATUS_LABELS[reg.status]}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-5 text-right whitespace-nowrap">
                              {canWrite ? (
                                confirmDeleteRegId === reg.id ? (
                                  <div className="inline-flex items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => {
                                        void onDeleteRegistration(reg.id);
                                        setConfirmDeleteRegId(null);
                                      }}
                                      className="text-red-600 font-semibold hover:underline cursor-pointer"
                                    >
                                      Hapus
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteRegId(null)}
                                      className="text-slate-500 hover:underline cursor-pointer"
                                    >
                                      Batal
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteRegId(reg.id)}
                                    className="text-slate-400 hover:text-red-600 cursor-pointer"
                                    aria-label={`Hapus pendaftar ${reg.fullName}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )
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
            </div>
          )}

          {/* TAB 4: KEMITRAAN & PESAN KONTAK */}
          {activeTab === 'inquiries' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                    Kemitraan &amp; Pesan Kontak
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    {inquiries.length} pesan masuk dari form Kemitraan dan Hubungi Kami.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => exportInquiriesCsv(filteredInqs)}
                  disabled={filteredInqs.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                >
                  <Download className="w-3.5 h-3.5" />
                  Ekspor CSV Pesan
                </button>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
                <input
                  type="search"
                  value={inqSearch}
                  onChange={(e) => setInqSearch(e.target.value)}
                  placeholder="Cari pengirim, instansi, email, atau isi pesan..."
                  className="flex-1 min-w-[220px] px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                />
                <select
                  aria-label="Filter status pesan"
                  value={inqStatusFilter}
                  onChange={(e) => setInqStatusFilter(e.target.value as InquiryStatus | 'all')}
                  className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg"
                >
                  <option value="all">Semua Status</option>
                  {(['baru', 'ditinjau', 'dijadwalkan'] as InquiryStatus[]).map((st) => (
                    <option key={st} value={st}>
                      {INQUIRY_STATUS_LABELS[st]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                {inquiriesLoading ? (
                  <div className="p-8 text-center text-sm text-slate-500">Memuat pesan masuk...</div>
                ) : filteredInqs.length === 0 ? (
                  <div className="p-8 text-center text-sm text-slate-500">
                    Belum ada pesan kemitraan atau kontak yang sesuai filter.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100">
                    {filteredInqs.map((inq) => (
                      <div key={inq.id} className="p-5 flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
                            <span className="font-semibold text-slate-900">{inq.fullName}</span>
                            <span className="text-slate-400">·</span>
                            <span className="text-slate-600">{inq.organization}</span>
                            <span className="text-slate-400">·</span>
                            <span className="text-xs font-medium text-[#083F70]">
                              {INTEREST_LABELS[inq.interestType]} ({inq.preferredQuarter})
                            </span>
                          </div>
                          <p className="text-xs text-slate-500">
                            {inq.email}
                            {inq.phone ? ` · ${inq.phone}` : ''}
                          </p>
                          <p className="text-sm text-slate-700 leading-relaxed max-w-3xl">
                            {inq.message}
                          </p>
                        </div>

                        <div className="flex items-center gap-2.5 shrink-0">
                          <a
                            href={buildWhatsAppUrl(
                              `Halo ${inq.fullName}, terima kasih telah menghubungi Karierku terkait ${INTEREST_LABELS[inq.interestType]}.`,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100 transition-colors whitespace-nowrap"
                          >
                            <WhatsAppIcon className="w-3.5 h-3.5" />
                            WA
                          </a>

                          {canWrite ? (
                            <>
                              <select
                                aria-label={`Ubah status pesan ${inq.fullName}`}
                                value={inq.status}
                                onChange={(e) =>
                                  void onUpdateInquiryStatus(
                                    inq.id,
                                    e.target.value as InquiryStatus,
                                  )
                                }
                                className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-lg bg-white text-slate-800"
                              >
                                {(['baru', 'ditinjau', 'dijadwalkan'] as InquiryStatus[]).map((st) => (
                                  <option key={st} value={st}>
                                    {INQUIRY_STATUS_LABELS[st]}
                                  </option>
                                ))}
                              </select>
                              {confirmDeleteInqId === inq.id ? (
                                <div className="inline-flex items-center gap-1.5 text-xs">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void onDeleteInquiry(inq.id);
                                      setConfirmDeleteInqId(null);
                                    }}
                                    className="text-red-600 font-semibold hover:underline cursor-pointer"
                                  >
                                    Hapus
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteInqId(null)}
                                    className="text-slate-500 hover:underline cursor-pointer"
                                  >
                                    Batal
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteInqId(inq.id)}
                                  className="text-slate-400 hover:text-red-600 cursor-pointer p-1"
                                  aria-label={`Hapus pesan ${inq.fullName}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              )}
                            </>
                          ) : (
                            <span className="text-xs font-medium text-slate-600">
                              {INQUIRY_STATUS_LABELS[inq.status]}
                            </span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: CMS MENU & PRODUK */}
          {activeTab === 'cms' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                    CMS Menu &amp; Produk Website
                  </h2>
                  <p className="mt-1 text-sm text-slate-600">
                    Atur konten judul, deskripsi, harga promo, gambar flyer, tautan Instagram, dan
                    status tayang pada menu Produk &amp; Layanan.
                  </p>
                </div>
                {canWrite && (
                  <div className="flex flex-wrap items-center gap-2.5">
                    {cmsItems.length === 0 && (
                      <button
                        type="button"
                        disabled={isSeedingCms}
                        onClick={() => void onSeedCmsBaseline()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                      >
                        <Database className="w-3.5 h-3.5" />
                        {isSeedingCms ? 'Menyinkronkan...' : 'Impor 10 Katalog Awal'}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={openCreateCms}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Menu CMS
                    </button>
                  </div>
                )}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                {cmsLoading ? (
                  <div className="p-8 text-center text-sm text-slate-500">Memuat data CMS...</div>
                ) : sortedCmsItems.length === 0 ? (
                  <div className="p-8 text-center space-y-3">
                    <p className="text-sm text-slate-600">
                      Koleksi CMS di Firestore masih kosong. Halaman publik saat ini menampilkan 10
                      katalog bawaan dari flyer resmi Anda.
                    </p>
                    {canWrite && (
                      <button
                        type="button"
                        disabled={isSeedingCms}
                        onClick={() => void onSeedCmsBaseline()}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] cursor-pointer"
                      >
                        <Database className="w-4 h-4" />
                        {isSeedingCms ? 'Menyinkronkan...' : 'Impor 10 Katalog Awal ke Firestore'}
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse min-w-[860px] text-xs">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                          <th className="py-3 px-5">Urut</th>
                          <th className="py-3 px-4">Menu &amp; Keterangan</th>
                          <th className="py-3 px-4">Bagian Website</th>
                          <th className="py-3 px-4">Harga Promo</th>
                          <th className="py-3 px-4">Status Tayang</th>
                          <th className="py-3 px-5 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {sortedCmsItems.map((item) => (
                          <tr key={item.id} className="hover:bg-slate-50/70 align-top">
                            <td className="py-3 px-5 font-mono tabular-nums text-slate-600">
                              {item.displayOrder}
                            </td>
                            <td className="py-3 px-4">
                              <p className="font-semibold text-slate-900">{item.title}</p>
                              <p className="text-slate-500 mt-0.5 line-clamp-2 max-w-md">
                                {item.subtitle || item.description}
                              </p>
                            </td>
                            <td className="py-3 px-4 text-slate-600">
                              {CMS_SECTION_LABELS[item.section]}
                            </td>
                            <td className="py-3 px-4 font-mono tabular-nums text-slate-800">
                              {item.promoPrice || '—'}
                            </td>
                            <td className="py-3 px-4">
                              {canWrite ? (
                                <button
                                  type="button"
                                  onClick={() => void onToggleCmsPublish(item)}
                                  className={`px-2.5 py-1 text-xs font-semibold rounded-md border cursor-pointer transition-colors ${
                                    item.isPublished
                                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700 hover:bg-emerald-100'
                                      : 'bg-slate-100 border-slate-200 text-slate-600 hover:bg-slate-200'
                                  }`}
                                >
                                  {item.isPublished ? 'Tayang' : 'Disembunyikan'}
                                </button>
                              ) : (
                                <span className="text-slate-700">
                                  {item.isPublished ? 'Tayang' : 'Disembunyikan'}
                                </span>
                              )}
                            </td>
                            <td className="py-3 px-5 text-right whitespace-nowrap">
                              {canWrite ? (
                                <div className="inline-flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => openEditCms(item)}
                                    className="inline-flex items-center gap-1 text-[#083F70] font-semibold hover:underline cursor-pointer"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                    Ubah
                                  </button>
                                  {confirmDeleteCmsId === item.id ? (
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => {
                                          void onDeleteCmsItem(item.id);
                                          setConfirmDeleteCmsId(null);
                                        }}
                                        className="text-red-600 font-semibold hover:underline cursor-pointer"
                                      >
                                        Hapus
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteCmsId(null)}
                                        className="text-slate-500 hover:underline cursor-pointer"
                                      >
                                        Batal
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteCmsId(item.id)}
                                      className="text-slate-400 hover:text-red-600 cursor-pointer"
                                      aria-label={`Hapus ${item.title}`}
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
            </div>
          )}

          {/* TAB 6: PERAN & AKSES ADMIN */}
          {activeTab === 'admins' && (
            <div className="space-y-6">
              <div>
                <h2 className="text-2xl font-bold tracking-tight text-slate-900">
                  Peran &amp; Akses Admin (RBAC)
                </h2>
                <p className="mt-1 text-sm text-slate-600">
                  Atur anggota tim Karierku yang diizinkan mengakses halaman CMS beserta tingkat
                  hak aksesnya.
                </p>
              </div>

              {/* Permission Matrix */}
              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-6 py-4 border-b border-slate-200">
                  <h3 className="text-base font-bold text-slate-900">Matriks Hak Akses</h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[640px] text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                        <th className="py-3 px-5">Modul / Fitur</th>
                        <th className="py-3 px-4 text-center">Super Admin</th>
                        <th className="py-3 px-4 text-center">Editor Konten</th>
                        <th className="py-3 px-4 text-center">Viewer Laporan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {[
                        ['Lihat Laporan Database & Ekspor CSV/PDF', 'Ya', 'Ya', 'Ya'],
                        ['Lihat Data Pendaftar & Pesan Kontak', 'Ya', 'Ya', 'Ya'],
                        ['Posting / Ubah / Tayangkan Loker (Job Portal)', 'Ya', 'Ya', 'Tidak'],
                        ['Tambah / Ubah / Hapus Master Event 2027', 'Ya', 'Ya', 'Tidak'],
                        ['Tambah / Ubah / Hapus Menu CMS & Produk', 'Ya', 'Ya', 'Tidak'],
                        ['Ubah Status Pendaftar & Pesan Kemitraan', 'Ya', 'Ya', 'Tidak'],
                        ['Tambah / Ubah / Cabut Akses Admin & Peran', 'Ya', 'Tidak', 'Tidak'],
                      ].map(([feat, sa, ed, vw]) => (
                        <tr key={feat}>
                          <td className="py-3 px-5 font-medium text-slate-800">{feat}</td>
                          <td className="py-3 px-4 text-center font-semibold text-emerald-700">{sa}</td>
                          <td
                            className={`py-3 px-4 text-center font-semibold ${
                              ed === 'Ya' ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {ed}
                          </td>
                          <td
                            className={`py-3 px-4 text-center font-semibold ${
                              vw === 'Ya' ? 'text-emerald-700' : 'text-slate-400'
                            }`}
                          >
                            {vw}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                {/* Active Admin List */}
                <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-6 py-4 border-b border-slate-200">
                    <h3 className="text-base font-bold text-slate-900">Daftar Akun Terdaftar</h3>
                  </div>
                  <div className="divide-y divide-slate-100 text-xs">
                    {/* Primary Super Admin (hardcoded safety anchor matching firestore.rules) */}
                    <div className="px-6 py-4 flex items-center justify-between gap-4 bg-slate-50/60">
                      <div className="min-w-0">
                        <p className="font-semibold text-slate-900">Super Admin Utama Karierku</p>
                        <p className="text-slate-500">{ADMIN_EMAIL}</p>
                        <p className="text-slate-400 mt-0.5">Akses permanen pemilik sistem</p>
                      </div>
                      <span className="font-semibold text-[#083F70] whitespace-nowrap">
                        Super Admin
                      </span>
                    </div>

                    {adminListLoading ? (
                      <div className="p-6 text-center text-slate-500">Memuat daftar admin...</div>
                    ) : adminList.length === 0 ? (
                      <div className="p-6 text-center text-slate-500">
                        Belum ada anggota tim tambahan yang didaftarkan.
                      </div>
                    ) : (
                      adminList.map((adm) => (
                        <div
                          key={adm.uid}
                          className="px-6 py-4 flex items-center justify-between gap-4"
                        >
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate">
                              {adm.displayName}
                            </p>
                            <p className="text-slate-500 truncate">{adm.email}</p>
                            <p className="font-mono text-[11px] text-slate-400 truncate">
                              UID: {adm.uid}
                            </p>
                          </div>
                          <div className="flex items-center gap-3 shrink-0">
                            <span className="font-semibold text-[#083F70] whitespace-nowrap">
                              {ADMIN_ROLE_LABELS[adm.role] ?? adm.role}
                            </span>
                            {canManageAdmins && (
                              confirmDeleteAdminUid === adm.uid ? (
                                <div className="inline-flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      void onDeleteAdminRecord(adm.uid);
                                      setConfirmDeleteAdminUid(null);
                                    }}
                                    className="text-red-600 font-semibold hover:underline cursor-pointer"
                                  >
                                    Cabut
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteAdminUid(null)}
                                    className="text-slate-500 hover:underline cursor-pointer"
                                  >
                                    Batal
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteAdminUid(adm.uid)}
                                  className="text-slate-400 hover:text-red-600 cursor-pointer"
                                  aria-label={`Cabut akses ${adm.email}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Add/Update Admin Form */}
                <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-6">
                  <h3 className="text-base font-bold text-slate-900">Tambah / Ubah Akses Tim</h3>
                  <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                    Minta anggota tim login Google satu kali di halaman <code>/#admin</code> lalu
                    kirimkan Firebase UID yang tampil pada layar mereka.
                  </p>

                  {canManageAdmins ? (
                    <form onSubmit={(e) => void handleSubmitAdmin(e)} className="mt-4 space-y-3.5">
                      {adminFormError && (
                        <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                          {adminFormError}
                        </div>
                      )}
                      <div>
                        <label htmlFor="adm-uid" className="block text-xs font-semibold text-slate-700 mb-1">
                          Firebase UID *
                        </label>
                        <input
                          id="adm-uid"
                          type="text"
                          required
                          value={adminForm.uid}
                          onChange={(e) => setAdminForm((p) => ({ ...p, uid: e.target.value }))}
                          placeholder="Contoh: xYz123Abc..."
                          className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                        />
                      </div>
                      <div>
                        <label htmlFor="adm-name" className="block text-xs font-semibold text-slate-700 mb-1">
                          Nama Lengkap *
                        </label>
                        <input
                          id="adm-name"
                          type="text"
                          required
                          value={adminForm.displayName}
                          onChange={(e) =>
                            setAdminForm((p) => ({ ...p, displayName: e.target.value }))
                          }
                          placeholder="Nama anggota tim"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                        />
                      </div>
                      <div>
                        <label htmlFor="adm-email" className="block text-xs font-semibold text-slate-700 mb-1">
                          Email Google *
                        </label>
                        <input
                          id="adm-email"
                          type="email"
                          required
                          value={adminForm.email}
                          onChange={(e) => setAdminForm((p) => ({ ...p, email: e.target.value }))}
                          placeholder="nama@gmail.com"
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                        />
                      </div>
                      <div>
                        <label htmlFor="adm-role" className="block text-xs font-semibold text-slate-700 mb-1">
                          Peran Hak Akses *
                        </label>
                        <select
                          id="adm-role"
                          value={adminForm.role}
                          onChange={(e) =>
                            setAdminForm((p) => ({ ...p, role: e.target.value as AdminRole }))
                          }
                          className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                        >
                          <option value="super_admin">Super Admin (Akses Penuh)</option>
                          <option value="editor">Editor Konten &amp; Event</option>
                          <option value="viewer">Viewer Laporan (Hanya Baca)</option>
                        </select>
                      </div>
                      <button
                        type="submit"
                        disabled={adminSaving}
                        className="w-full py-2.5 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 transition-colors cursor-pointer"
                      >
                        {adminSaving ? 'Menyimpan...' : 'Simpan Akses Admin'}
                      </button>
                    </form>
                  ) : (
                    <div className="mt-4 p-4 bg-slate-50 border border-slate-200 rounded-lg text-xs text-slate-600">
                      Hanya <strong>Super Admin</strong> yang dapat menambah, mengubah peran, atau
                      mencabut akses admin tim.
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* CMS Item Create / Edit Modal */}
      {cmsModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cms-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 print:hidden"
        >
          <div className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-slate-200">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 sticky top-0 bg-white">
              <h3 id="cms-modal-title" className="text-lg font-bold text-slate-900">
                {editingCmsId ? 'Ubah Item Menu CMS' : 'Tambah Item Menu CMS'}
              </h3>
              <button
                type="button"
                onClick={() => setCmsModalOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="Tutup modal CMS"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={(e) => void handleSubmitCms(e)} className="p-6 space-y-4">
              {cmsFormError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                  {cmsFormError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="cms-section" className="block text-xs font-semibold text-slate-700 mb-1">
                    Bagian Menu Website *
                  </label>
                  <select
                    id="cms-section"
                    value={cmsForm.section}
                    onChange={(e) =>
                      setCmsForm((p) => ({ ...p, section: e.target.value as CmsSection }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {Object.entries(CMS_SECTION_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="cms-order" className="block text-xs font-semibold text-slate-700 mb-1">
                    Urutan *
                  </label>
                  <input
                    id="cms-order"
                    type="number"
                    min={0}
                    max={1000}
                    value={cmsForm.displayOrder}
                    onChange={(e) =>
                      setCmsForm((p) => ({
                        ...p,
                        displayOrder: Math.max(0, Number.parseInt(e.target.value || '0', 10)),
                      }))
                    }
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label htmlFor="cms-num" className="block text-xs font-semibold text-slate-700 mb-1">
                    Label Nomor
                  </label>
                  <input
                    id="cms-num"
                    type="text"
                    maxLength={24}
                    value={cmsForm.numberLabel}
                    onChange={(e) => setCmsForm((p) => ({ ...p, numberLabel: e.target.value }))}
                    placeholder="01."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label htmlFor="cms-title" className="block text-xs font-semibold text-slate-700 mb-1">
                    Judul Menu / Produk *
                  </label>
                  <input
                    id="cms-title"
                    type="text"
                    required
                    maxLength={140}
                    value={cmsForm.title}
                    onChange={(e) => setCmsForm((p) => ({ ...p, title: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cms-subtitle" className="block text-xs font-semibold text-slate-700 mb-1">
                  Subjudul
                </label>
                <input
                  id="cms-subtitle"
                  type="text"
                  maxLength={200}
                  value={cmsForm.subtitle}
                  onChange={(e) => setCmsForm((p) => ({ ...p, subtitle: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label htmlFor="cms-desc" className="block text-xs font-semibold text-slate-700 mb-1">
                  Keterangan / Deskripsi
                </label>
                <textarea
                  id="cms-desc"
                  rows={3}
                  maxLength={1000}
                  value={cmsForm.description}
                  onChange={(e) => setCmsForm((p) => ({ ...p, description: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg resize-y"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cms-orig" className="block text-xs font-semibold text-slate-700 mb-1">
                    Harga Normal (opsional)
                  </label>
                  <input
                    id="cms-orig"
                    type="text"
                    maxLength={60}
                    value={cmsForm.originalPrice}
                    onChange={(e) => setCmsForm((p) => ({ ...p, originalPrice: e.target.value }))}
                    placeholder="Rp.1.950.000"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="cms-promo" className="block text-xs font-semibold text-slate-700 mb-1">
                    Harga Promo (opsional)
                  </label>
                  <input
                    id="cms-promo"
                    type="text"
                    maxLength={60}
                    value={cmsForm.promoPrice}
                    onChange={(e) => setCmsForm((p) => ({ ...p, promoPrice: e.target.value }))}
                    placeholder="Rp.1.650.000"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cms-img" className="block text-xs font-semibold text-slate-700 mb-1">
                    URL Gambar Flyer / Brosur
                  </label>
                  <input
                    id="cms-img"
                    type="text"
                    maxLength={500}
                    value={cmsForm.flyerImageUrl}
                    onChange={(e) => setCmsForm((p) => ({ ...p, flyerImageUrl: e.target.value }))}
                    placeholder="/assets/aistudio/... atau https://..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label htmlFor="cms-ig" className="block text-xs font-semibold text-slate-700 mb-1">
                    Tautan Instagram
                  </label>
                  <input
                    id="cms-ig"
                    type="url"
                    maxLength={500}
                    value={cmsForm.instagramUrl}
                    onChange={(e) => setCmsForm((p) => ({ ...p, instagramUrl: e.target.value }))}
                    placeholder="https://www.instagram.com/p/..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cms-interest" className="block text-xs font-semibold text-slate-700 mb-1">
                    Kategori Konsultasi
                  </label>
                  <select
                    id="cms-interest"
                    value={cmsForm.interest}
                    onChange={(e) =>
                      setCmsForm((p) => ({ ...p, interest: e.target.value as InquiryInterest }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {Object.entries(INTEREST_LABELS).map(([k, label]) => (
                      <option key={k} value={k}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="cms-cta" className="block text-xs font-semibold text-slate-700 mb-1">
                    Label Tombol
                  </label>
                  <input
                    id="cms-cta"
                    type="text"
                    maxLength={60}
                    value={cmsForm.ctaLabel}
                    onChange={(e) => setCmsForm((p) => ({ ...p, ctaLabel: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={cmsForm.isPublished}
                  onChange={(e) => setCmsForm((p) => ({ ...p, isPublished: e.target.checked }))}
                  className="rounded border-slate-300"
                />
                Tampilkan menu ini di halaman publik website
              </label>

              <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setCmsModalOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={cmsSaving}
                  className="px-5 py-2 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
                >
                  {cmsSaving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
