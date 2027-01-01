import { useCallback, useEffect, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { AdminCmsPage, type AdminTab } from './components/AdminCmsPage';
import { CandidatePortalPage } from './components/CandidatePortalPage';
import { CareerBlogSection } from './components/CareerBlogSection';
import { ContactSection } from './components/ContactSection';
import { EmployerPortalPage } from './components/EmployerPortalPage';
import { ErrorBoundary } from './components/ErrorBoundary';
import { EventFormModal } from './components/EventFormModal';
import { Footer } from './components/Footer';
import { HeroSection } from './components/HeroSection';
import { JobPortalSection } from './components/JobPortalSection';
import { JobVacancyFormModal } from './components/JobVacancyFormModal';
import { LiveTranslateSection } from './components/LiveTranslateSection';
import { MasterPlannerSection } from './components/MasterPlannerSection';
import { Navbar } from './components/Navbar';
import { PartnershipSection, type ConsultationPrefill } from './components/PartnershipSection';
import { ProductsServicesSection } from './components/ProductsServicesSection';
import { ProgramsSection } from './components/ProgramsSection';
import { PublicFormRunner } from './components/PublicFormRunner';
import { PublicTestRunner } from './components/PublicTestRunner';
import { WhatsAppIcon, buildWhatsAppUrl } from './components/SocialLinks';
import {
  BASELINE_EVENTS_2027,
  LEGACY_TEMPLATE_EVENT_IDS,
  WEBINAR_S1_2027,
} from './data/baseline2027';
import { BASELINE_CMS_ITEMS } from './data/cmsBaseline';
import { BASELINE_JOB_VACANCIES } from './data/baselineJobs';
import {
  OperationType,
  auth,
  db,
  googleProvider,
  handleFirestoreError,
} from './lib/firebase';
import {
  ADMIN_EMAIL,
  APPLICATION_STATUS_LABELS,
  createEmptyCandidateProfileInput,
  formatDateRangeId,
  generateApplicationNumber,
  type AdminFormInput,
  type AdminRecord,
  type AdminRole,
  type AppSettingsRecord,
  type CandidateProfileInput,
  type CandidateProfileRecord,
  type CandidateSupportMessageRecord,
  type CareerArticleFormInput,
  type CareerArticleRecord,
  type CmsItemFormInput,
  type CmsItemRecord,
  type CompanyBillingInput,
  type CompanyBillingRecord,
  type CompanyBrandInput,
  type CompanyBrandRecord,
  type CompanyFormInput,
  type CompanyInvoiceRecord,
  type CompanyInvoiceStatus,
  DEFAULT_COMPANY_JOB_QUOTA,
  computeAccumulatedPackageWindow,
  countQuotaUsedJobs,
  getCompanyQuotaLimit,
  getEffectiveCompanyPackage,
  getJobDeadlineBounds,
  getPackagePresetByQuota,
  isJobExpiredBySystem,
  mergeAccumulatedBenefit,
  validateJobVacancyInput,
  type CompanyMemberInput,
  type CompanyMemberRecord,
  type CompanyQuotaRequestRecord,
  type CompanyQuotaRequestStatus,
  type CompanyRecord,
  type CompanyStatus,
  type CompanySupportMessageRecord,
  type CompanySupportSenderRole,
  type CustomFormInput,
  type CustomFormRecord,
  type CustomFormSubmissionRecord,
  type EmployerUserRecord,
  type ApplicationMessageRecord,
  type Event2027Record,
  type EventCategory,
  type EventFormat,
  type EventFormInput,
  type EventStatus,
  type InquiryFormInput,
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
  type PendingClaimApplication,
  type PsychotestFormInput,
  type PsychotestRecord,
  type Quarter,
  type RegistrationFormInput,
  type RegistrationRecord,
  type SavedJobRecord,
  type TestSubmissionRecord,
  type TurnoverFormInput,
  type TurnoverRecord,
  type RegistrationStatus,
} from './types/karierku';

const DEFAULT_APP_SETTINGS: AppSettingsRecord = {
  appName: 'Karierku Job Portal & CMS',
  appUrl: '',
  timezone: 'Asia/Jakarta',
  defaultWhatsapp: '081235804004',
  defaultEmail: 'marketingkarierku@gmail.com',
};

function createSafeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${rand}`.replace(/[^a-zA-Z0-9_-]/g, '');
}

function parseRouteHash(): { route: 'public' | 'admin' | 'kandidat' | 'perusahaan' | 'test' | 'form'; resourceId: string | null } {
  if (typeof window === 'undefined') return { route: 'public', resourceId: null };
  const h = window.location.hash;
  if (h === '#admin') return { route: 'admin', resourceId: null };
  if (h === '#kandidat') return { route: 'kandidat', resourceId: null };
  if (h === '#perusahaan' || h.startsWith('#perusahaan/')) return { route: 'perusahaan', resourceId: null };
  if (h.startsWith('#test/')) {
    const id = h.slice(6).replace(/[^a-zA-Z0-9_-]/g, '');
    return id ? { route: 'test', resourceId: id } : { route: 'public', resourceId: null };
  }
  if (h.startsWith('#form/')) {
    const id = h.slice(6).replace(/[^a-zA-Z0-9_-]/g, '');
    return id ? { route: 'form', resourceId: id } : { route: 'public', resourceId: null };
  }
  return { route: 'public', resourceId: null };
}

function KarierkuApp() {
  const [route, setRoute] = useState<'public' | 'admin' | 'kandidat' | 'perusahaan' | 'test' | 'form'>(
    () => parseRouteHash().route,
  );
  const [activeResourceId, setActiveResourceId] = useState<string | null>(
    () => parseRouteHash().resourceId,
  );
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [adminRole, setAdminRole] = useState<AdminRole | null>(null);
  const isAdmin = adminRole !== null;
  const canWriteCms = adminRole === 'super_admin' || adminRole === 'editor';

  const [dbEvents, setDbEvents] = useState<Event2027Record[]>([]);
  const [eventsLoading, setEventsLoading] = useState(true);
  const [eventsError, setEventsError] = useState<string | null>(null);

  const [inquiries, setInquiries] = useState<InquiryRecord[]>([]);
  const [inquiriesLoading, setInquiriesLoading] = useState(false);

  const [registrations, setRegistrations] = useState<RegistrationRecord[]>([]);
  const [registrationsLoading, setRegistrationsLoading] = useState(false);

  const [cmsItems, setCmsItems] = useState<CmsItemRecord[]>([]);
  const [cmsLoading, setCmsLoading] = useState(false);
  const [isSeedingCms, setIsSeedingCms] = useState(false);

  const [adminList, setAdminList] = useState<AdminRecord[]>([]);
  const [adminListLoading, setAdminListLoading] = useState(false);

  const [dbJobs, setDbJobs] = useState<JobVacancyRecord[]>([]);
  const [jobsLoading, setJobsLoading] = useState(true);
  const [jobsError, setJobsError] = useState<string | null>(null);
  const [jobModalOpen, setJobModalOpen] = useState(false);
  const [editingJob, setEditingJob] = useState<JobVacancyRecord | null>(null);
  const [isSavingJob, setIsSavingJob] = useState(false);
  const [isSeedingJobs, setIsSeedingJobs] = useState(false);

  const [adminInitialTab, setAdminInitialTab] = useState<AdminTab>('recruitment_dashboard');

  const [applications, setApplications] = useState<JobApplicationRecord[]>([]);
  const [applicationsLoading, setApplicationsLoading] = useState(false);

  const [requisitions, setRequisitions] = useState<JobRequisitionRecord[]>([]);
  const [requisitionsLoading, setRequisitionsLoading] = useState(false);

  const [meetings, setMeetings] = useState<InterviewMeetingRecord[]>([]);
  const [meetingsLoading, setMeetingsLoading] = useState(false);

  const [articles, setArticles] = useState<CareerArticleRecord[]>([]);
  const [articlesLoading, setArticlesLoading] = useState(true);

  const [appSettings, setAppSettings] = useState<AppSettingsRecord>(DEFAULT_APP_SETTINGS);

  const [turnoverRecords, setTurnoverRecords] = useState<TurnoverRecord[]>([]);
  const [turnoverLoading, setTurnoverLoading] = useState(false);

  const [psychotests, setPsychotests] = useState<PsychotestRecord[]>([]);
  const [psychotestsLoading, setPsychotestsLoading] = useState(false);
  const [testSubmissions, setTestSubmissions] = useState<TestSubmissionRecord[]>([]);
  const [testSubmissionsLoading, setTestSubmissionsLoading] = useState(false);
  const [publicTest, setPublicTest] = useState<PsychotestRecord | null>(null);
  const [publicTestLoading, setPublicTestLoading] = useState(false);

  const [customForms, setCustomForms] = useState<CustomFormRecord[]>([]);
  const [customFormsLoading, setCustomFormsLoading] = useState(false);
  const [customFormSubmissions, setCustomFormSubmissions] = useState<CustomFormSubmissionRecord[]>([]);
  const [customFormSubmissionsLoading, setCustomFormSubmissionsLoading] = useState(false);
  const [publicForm, setPublicForm] = useState<CustomFormRecord | null>(null);
  const [publicFormLoading, setPublicFormLoading] = useState(false);

  const [filterCategory, setFilterCategory] = useState<EventCategory | 'all'>('all');
  const [filterQuarter, setFilterQuarter] = useState<Quarter | 'all'>('all');
  const [filterStatus, setFilterStatus] = useState<EventStatus | 'all'>('all');
  const [filterFormat, setFilterFormat] = useState<EventFormat | 'all'>('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<Event2027Record | null>(null);
  const [isSavingEvent, setIsSavingEvent] = useState(false);
  const [isSeeding, setIsSeeding] = useState(false);
  const [isSeedingWebinars, setIsSeedingWebinars] = useState(false);
  const [isDeletingLegacy, setIsDeletingLegacy] = useState(false);

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [prefillRequest, setPrefillRequest] = useState<ConsultationPrefill | null>(null);

  // Candidate Portal ("Lamar Online") states
  const [candidateAuthIntent, setCandidateAuthIntent] = useState<'register' | 'login'>('register');
  const [pendingClaimApp, setPendingClaimApp] = useState<PendingClaimApplication | null>(null);
  const [targetJobToApply, setTargetJobToApply] = useState<JobVacancyRecord | null>(null);
  const [candidateProfile, setCandidateProfile] = useState<CandidateProfileRecord | null>(null);
  const [candidateProfileLoading, setCandidateProfileLoading] = useState(false);
  const [candidateApplications, setCandidateApplications] = useState<JobApplicationRecord[]>([]);
  const [candidateApplicationsLoading, setCandidateApplicationsLoading] = useState(false);
  const [candidateInterviews, setCandidateInterviews] = useState<InterviewMeetingRecord[]>([]);
  const [candidateTestSubs, setCandidateTestSubs] = useState<TestSubmissionRecord[]>([]);
  const [savedJobs, setSavedJobs] = useState<SavedJobRecord[]>([]);
  const [, setAuthRefreshTick] = useState(0);

  // Multi-tenant Employer / Perusahaan Portal states
  const [publicCompanies, setPublicCompanies] = useState<CompanyRecord[]>([]);
  const [allCompanies, setAllCompanies] = useState<CompanyRecord[]>([]);
  const [allCompaniesLoading, setAllCompaniesLoading] = useState(false);
  const [allCompanyBillingMap, setAllCompanyBillingMap] = useState<Record<string, CompanyBillingRecord>>({});
  const [allCompanyMembers, setAllCompanyMembers] = useState<CompanyMemberRecord[]>([]);
  const [allCompanyInvoices, setAllCompanyInvoices] = useState<CompanyInvoiceRecord[]>([]);
  const [allEmployerUsers, setAllEmployerUsers] = useState<EmployerUserRecord[]>([]);
  const [allCandidateProfiles, setAllCandidateProfiles] = useState<CandidateProfileRecord[]>([]);
  const [allQuotaRequests, setAllQuotaRequests] = useState<CompanyQuotaRequestRecord[]>([]);
  const [allSupportMessages, setAllSupportMessages] = useState<CompanySupportMessageRecord[]>([]);
  const [allCandidateSupportMessages, setAllCandidateSupportMessages] = useState<
    CandidateSupportMessageRecord[]
  >([]);

  const [employerUser, setEmployerUser] = useState<EmployerUserRecord | null>(null);
  const [employerCompany, setEmployerCompany] = useState<CompanyRecord | null>(null);
  const [employerBilling, setEmployerBilling] = useState<CompanyBillingRecord | null>(null);
  const [employerMembers, setEmployerMembers] = useState<CompanyMemberRecord[]>([]);
  const [employerBrands, setEmployerBrands] = useState<CompanyBrandRecord[]>([]);
  const [employerInvoices, setEmployerInvoices] = useState<CompanyInvoiceRecord[]>([]);
  const [employerQuotaRequests, setEmployerQuotaRequests] = useState<CompanyQuotaRequestRecord[]>([]);
  const [employerSupportMessages, setEmployerSupportMessages] = useState<CompanySupportMessageRecord[]>([]);
  const [employerJobs, setEmployerJobs] = useState<JobVacancyRecord[]>([]);
  const [employerApplications, setEmployerApplications] = useState<JobApplicationRecord[]>([]);
  const [employerRequisitions, setEmployerRequisitions] = useState<JobRequisitionRecord[]>([]);
  const [employerTurnover, setEmployerTurnover] = useState<TurnoverRecord[]>([]);
  const [employerMeetings, setEmployerMeetings] = useState<InterviewMeetingRecord[]>([]);
  const [employerIncomingMessages, setEmployerIncomingMessages] = useState<ApplicationMessageRecord[]>([]);
  const [employerLoading, setEmployerLoading] = useState(false);
  const [employerCheckedUid, setEmployerCheckedUid] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3600);
  }, []);

  // Sync #admin, #kandidat, #test/<id>, #form/<id> hash routing with browser back/forward
  useEffect(() => {
    const syncHash = () => {
      const next = parseRouteHash();
      setRoute(next.route);
      setActiveResourceId(next.resourceId);
    };
    window.addEventListener('hashchange', syncHash);
    return () => window.removeEventListener('hashchange', syncHash);
  }, []);

  const openAdminPage = useCallback((tab?: AdminTab) => {
    setAdminInitialTab(typeof tab === 'string' ? tab : 'recruitment_dashboard');
    window.location.hash = 'admin';
    setRoute('admin');
    setActiveResourceId(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openCandidatePortal = useCallback((opts?: { job?: JobVacancyRecord; claim?: PendingClaimApplication; mode?: 'register' | 'login' }) => {
    if (opts?.job) setTargetJobToApply(opts.job);
    if (opts?.claim) setPendingClaimApp(opts.claim);
    if (opts?.mode) setCandidateAuthIntent(opts.mode);
    window.location.hash = 'kandidat';
    setRoute('kandidat');
    setActiveResourceId(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openEmployerPortal = useCallback(() => {
    window.location.hash = 'perusahaan';
    setRoute('perusahaan');
    setActiveResourceId(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const exitAdminPage = useCallback(() => {
    if (
      window.location.hash === '#admin' ||
      window.location.hash === '#kandidat' ||
      window.location.hash === '#perusahaan' ||
      window.location.hash.startsWith('#perusahaan/') ||
      window.location.hash.startsWith('#test/') ||
      window.location.hash.startsWith('#form/')
    ) {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    }
    setRoute('public');
    setActiveResourceId(null);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const returnFromRunner = useCallback(() => {
    if (isAdmin) {
      openAdminPage(route === 'test' ? 'psychotests' : 'custom_forms');
    } else if (user && route === 'test') {
      openCandidatePortal();
    } else {
      exitAdminPage();
    }
  }, [isAdmin, user, openAdminPage, openCandidatePortal, exitAdminPage, route]);

  // Auth readiness & verified RBAC role lookup
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (!nextUser) {
        setAdminRole(null);
        setAuthReady(true);
        return;
      }

      if (nextUser.emailVerified && nextUser.email === ADMIN_EMAIL) {
        setAdminRole('super_admin');
        setAuthReady(true);
        return;
      }

      if (nextUser.emailVerified) {
        try {
          const adminDoc = await getDoc(doc(db, 'admins', nextUser.uid));
          if (adminDoc.exists()) {
            const roleVal = adminDoc.data().role;
            if (roleVal === 'super_admin' || roleVal === 'editor' || roleVal === 'viewer') {
              setAdminRole(roleVal);
            } else {
              setAdminRole('viewer');
            }
          } else {
            setAdminRole(null);
          }
        } catch {
          setAdminRole(null);
        }
      } else {
        setAdminRole(null);
      }
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Load 2027 events respecting Firestore security rule query boundaries
  const loadEvents = useCallback(async (currentUser: User | null, adminFlag: boolean) => {
    setEventsLoading(true);
    setEventsError(null);
    const colPath = 'events2027';

    try {
      const merged = new Map<string, Event2027Record>();

      if (currentUser && adminFlag) {
        const snap = await getDocs(query(collection(db, colPath), limit(100)));
        snap.forEach((docSnap) => {
          merged.set(docSnap.id, {
            ...(docSnap.data() as Omit<Event2027Record, 'id'>),
            id: docSnap.id,
          });
        });
      } else {
        const publicSnap = await getDocs(
          query(collection(db, colPath), where('isPublished', '==', true), limit(100)),
        );
        publicSnap.forEach((docSnap) => {
          merged.set(docSnap.id, {
            ...(docSnap.data() as Omit<Event2027Record, 'id'>),
            id: docSnap.id,
          });
        });

        if (currentUser) {
          const ownedSnap = await getDocs(
            query(collection(db, colPath), where('ownerId', '==', currentUser.uid), limit(100)),
          );
          ownedSnap.forEach((docSnap) => {
            merged.set(docSnap.id, {
              ...(docSnap.data() as Omit<Event2027Record, 'id'>),
              id: docSnap.id,
            });
          });
        }
      }

      const sorted = Array.from(merged.values()).sort((a, b) =>
        a.dateStart.localeCompare(b.dateStart),
      );
      setDbEvents(sorted);
    } catch (error) {
      setEventsError('Gagal memuat data kalender 2027 dari Firestore.');
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch {
        // already logged structured error info
      }
    } finally {
      setEventsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadEvents(user, isAdmin);
  }, [authReady, user, isAdmin, loadEvents]);

  // Public-safe active companies loader (branding/logos only — NEVER billing/NPWP)
  useEffect(() => {
    const q = query(collection(db, 'companies'), where('status', '==', 'active'), limit(100));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CompanyRecord[] = [];
        snap.forEach((docSnap) => {
          list.push({ ...(docSnap.data() as Omit<CompanyRecord, 'id'>), id: docSnap.id });
        });
        setPublicCompanies(list);
      },
      () => {
        // ignore transient read error on public logos
      },
    );
    return () => unsub();
  }, []);

  // Load ALL companies, private billing/NPWP, members, invoices, employerUsers, quotaRequests & candidateProfiles for Admin CMS
  const loadAdminCompaniesData = useCallback(async (adminFlag: boolean) => {
    if (!adminFlag) {
      setAllCompanies([]);
      setAllCompanyBillingMap({});
      setAllCompanyMembers([]);
      setAllCompanyInvoices([]);
      setAllEmployerUsers([]);
      setAllCandidateProfiles([]);
      setAllQuotaRequests([]);
      return;
    }
    setAllCompaniesLoading(true);
    try {
      const [compSnap, billSnap, memSnap, invSnap, empSnap, qReqSnap, candSnap] = await Promise.all([
        getDocs(query(collection(db, 'companies'), limit(100))),
        getDocs(query(collection(db, 'companyBilling'), limit(100))),
        getDocs(query(collection(db, 'companyMembers'), limit(200))),
        getDocs(query(collection(db, 'companyInvoices'), limit(200))),
        getDocs(query(collection(db, 'employerUsers'), limit(300))),
        getDocs(query(collection(db, 'companyQuotaRequests'), limit(200))),
        getDocs(query(collection(db, 'candidateProfiles'), limit(300))),
      ]);
      const comps: CompanyRecord[] = [];
      compSnap.forEach((d) => comps.push({ ...(d.data() as Omit<CompanyRecord, 'id'>), id: d.id }));
      setAllCompanies(comps.sort((a, b) => a.name.localeCompare(b.name)));

      const bMap: Record<string, CompanyBillingRecord> = {};
      billSnap.forEach((d) => {
        bMap[d.id] = d.data() as CompanyBillingRecord;
      });
      setAllCompanyBillingMap(bMap);

      const mems: CompanyMemberRecord[] = [];
      memSnap.forEach((d) => mems.push({ ...(d.data() as Omit<CompanyMemberRecord, 'id'>), id: d.id }));
      setAllCompanyMembers(mems);

      const invs: CompanyInvoiceRecord[] = [];
      invSnap.forEach((d) => invs.push({ ...(d.data() as Omit<CompanyInvoiceRecord, 'id'>), id: d.id }));
      setAllCompanyInvoices(invs);

      const emps: EmployerUserRecord[] = [];
      empSnap.forEach((d) => emps.push(d.data() as EmployerUserRecord));
      setAllEmployerUsers(emps);

      const qReqs: CompanyQuotaRequestRecord[] = [];
      qReqSnap.forEach((d) =>
        qReqs.push({ ...(d.data() as Omit<CompanyQuotaRequestRecord, 'id'>), id: d.id }),
      );
      setAllQuotaRequests(qReqs);

      const cands: CandidateProfileRecord[] = [];
      candSnap.forEach((d) =>
        cands.push({ ...(d.data() as Omit<CandidateProfileRecord, 'uid'>), uid: d.id }),
      );
      setAllCandidateProfiles(cands);
    } catch (err) {
      console.warn('Gagal memuat data perusahaan untuk Admin CMS:', err);
    } finally {
      setAllCompaniesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadAdminCompaniesData(isAdmin);
  }, [authReady, isAdmin, loadAdminCompaniesData]);

  // Tenant-scoped Employer Portal loader
  const loadEmployerData = useCallback(async (currentUser: User | null) => {
    if (!currentUser) {
      setEmployerUser(null);
      setEmployerCompany(null);
      setEmployerBilling(null);
      setEmployerMembers([]);
      setEmployerBrands([]);
      setEmployerInvoices([]);
      setEmployerQuotaRequests([]);
      setEmployerSupportMessages([]);
      setEmployerJobs([]);
      setEmployerApplications([]);
      setEmployerRequisitions([]);
      setEmployerTurnover([]);
      setEmployerMeetings([]);
      setEmployerIncomingMessages([]);
      setEmployerCheckedUid(null);
      return;
    }
    setEmployerLoading(true);
    try {
      const empUserSnap = await getDoc(doc(db, 'employerUsers', currentUser.uid));
      if (!empUserSnap.exists()) {
        setEmployerUser(null);
        setEmployerCompany(null);
        setEmployerBilling(null);
        setEmployerMembers([]);
        setEmployerBrands([]);
        setEmployerInvoices([]);
        setEmployerQuotaRequests([]);
        setEmployerJobs([]);
        setEmployerApplications([]);
        setEmployerRequisitions([]);
        setEmployerTurnover([]);
        setEmployerMeetings([]);
        return;
      }
      const empRec = empUserSnap.data() as EmployerUserRecord;
      setEmployerUser(empRec);
      const cid = empRec.companyId;

      const [
        compSnap,
        billSnap,
        memSnap,
        brandSnap,
        invSnap,
        qReqSnap,
        jobSnap,
        appSnap,
        reqSnap,
        turnSnap,
        meetSnap,
      ] = await Promise.all([
        getDoc(doc(db, 'companies', cid)),
        getDoc(doc(db, 'companyBilling', cid)),
        getDocs(query(collection(db, 'companyMembers'), where('companyId', '==', cid), limit(100))),
        getDocs(query(collection(db, 'companyBrands'), where('companyId', '==', cid), limit(50))),
        getDocs(query(collection(db, 'companyInvoices'), where('companyId', '==', cid), limit(100))),
        getDocs(query(collection(db, 'companyQuotaRequests'), where('companyId', '==', cid), limit(50))),
        getDocs(query(collection(db, 'jobVacancies'), where('companyId', '==', cid), limit(100))),
        getDocs(query(collection(db, 'jobApplications'), where('companyId', '==', cid), limit(200))),
        getDocs(query(collection(db, 'jobRequisitions'), where('companyId', '==', cid), limit(100))),
        getDocs(query(collection(db, 'turnoverRecords'), where('companyId', '==', cid), limit(100))),
        getDocs(query(collection(db, 'interviews'), where('companyId', '==', cid), limit(100))),
      ]);

      setEmployerCompany(
        compSnap.exists()
          ? { ...(compSnap.data() as Omit<CompanyRecord, 'id'>), id: compSnap.id }
          : null,
      );
      setEmployerBilling(
        billSnap.exists() ? (billSnap.data() as CompanyBillingRecord) : null,
      );

      const mems: CompanyMemberRecord[] = [];
      memSnap.forEach((d) => mems.push({ ...(d.data() as Omit<CompanyMemberRecord, 'id'>), id: d.id }));
      setEmployerMembers(mems);

      const brs: CompanyBrandRecord[] = [];
      brandSnap.forEach((d) => brs.push({ ...(d.data() as Omit<CompanyBrandRecord, 'id'>), id: d.id }));
      setEmployerBrands(brs);

      const invs: CompanyInvoiceRecord[] = [];
      invSnap.forEach((d) => invs.push({ ...(d.data() as Omit<CompanyInvoiceRecord, 'id'>), id: d.id }));
      setEmployerInvoices(invs);

      const qReqs: CompanyQuotaRequestRecord[] = [];
      qReqSnap.forEach((d) =>
        qReqs.push({ ...(d.data() as Omit<CompanyQuotaRequestRecord, 'id'>), id: d.id }),
      );
      setEmployerQuotaRequests(qReqs);

      const jbs: JobVacancyRecord[] = [];
      jobSnap.forEach((d) => jbs.push({ ...(d.data() as Omit<JobVacancyRecord, 'id'>), id: d.id }));
      setEmployerJobs(jbs);

      const apps: JobApplicationRecord[] = [];
      appSnap.forEach((d) => apps.push({ ...(d.data() as Omit<JobApplicationRecord, 'id'>), id: d.id }));
      setEmployerApplications(apps);

      const reqs: JobRequisitionRecord[] = [];
      reqSnap.forEach((d) => reqs.push({ ...(d.data() as Omit<JobRequisitionRecord, 'id'>), id: d.id }));
      setEmployerRequisitions(reqs);

      const turns: TurnoverRecord[] = [];
      turnSnap.forEach((d) => turns.push({ ...(d.data() as Omit<TurnoverRecord, 'id'>), id: d.id }));
      setEmployerTurnover(turns);

      const meets: InterviewMeetingRecord[] = [];
      meetSnap.forEach((d) => meets.push({ ...(d.data() as Omit<InterviewMeetingRecord, 'id'>), id: d.id }));
      setEmployerMeetings(meets);
    } catch (err) {
      console.warn('Gagal memuat data Portal Perusahaan:', err);
    } finally {
      setEmployerCheckedUid(currentUser.uid);
      setEmployerLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadEmployerData(user);
  }, [authReady, user, loadEmployerData]);

  // Tenant-scoped real-time unread chat messages for Employer notification bell
  useEffect(() => {
    if (!user || !employerUser?.companyId) {
      setEmployerIncomingMessages([]);
      return;
    }
    const q = query(
      collection(db, 'applicationMessages'),
      where('companyId', '==', employerUser.companyId),
      limit(100),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: ApplicationMessageRecord[] = [];
        snap.forEach((d) => {
          const data = d.data() as Omit<ApplicationMessageRecord, 'id'>;
          if (data.senderRole === 'candidate') {
            list.push({ ...data, id: d.id });
          }
        });
        setEmployerIncomingMessages(list);
      },
      () => {
        // ignore transient listener errors
      },
    );
    return () => unsub();
  }, [user, employerUser?.companyId]);

  // Real-time two-way support chat: Admin hears all companies
  useEffect(() => {
    if (!authReady || !user || !isAdmin) {
      setAllSupportMessages([]);
      return;
    }
    const q = query(collection(db, 'companySupportMessages'), limit(250));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CompanySupportMessageRecord[] = [];
        snap.forEach((d) => {
          list.push({ ...(d.data() as Omit<CompanySupportMessageRecord, 'id'>), id: d.id });
        });
        setAllSupportMessages(list);
      },
      () => {
        // ignore transient listener error
      },
    );
    return () => unsub();
  }, [authReady, user, isAdmin]);

  // Real-time direct support chat: Admin hears all candidates
  useEffect(() => {
    if (!authReady || !user || !isAdmin) {
      setAllCandidateSupportMessages([]);
      return;
    }
    const q = query(collection(db, 'candidateSupportMessages'), limit(250));
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CandidateSupportMessageRecord[] = [];
        snap.forEach((d) => {
          list.push({ ...(d.data() as Omit<CandidateSupportMessageRecord, 'id'>), id: d.id });
        });
        setAllCandidateSupportMessages(list);
      },
      () => {
        // ignore transient listener error
      },
    );
    return () => unsub();
  }, [authReady, user, isAdmin]);

  // Real-time two-way support chat: Company hears its own thread
  useEffect(() => {
    if (!authReady || !user || !employerUser?.companyId) {
      setEmployerSupportMessages([]);
      return;
    }
    const q = query(
      collection(db, 'companySupportMessages'),
      where('companyId', '==', employerUser.companyId),
      limit(150),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const list: CompanySupportMessageRecord[] = [];
        snap.forEach((d) => {
          list.push({ ...(d.data() as Omit<CompanySupportMessageRecord, 'id'>), id: d.id });
        });
        setEmployerSupportMessages(list);
      },
      () => {
        // ignore transient listener error
      },
    );
    return () => unsub();
  }, [authReady, user, employerUser?.companyId]);

  // Load private inquiries exclusively for verified admins
  const loadInquiries = useCallback(async (adminFlag: boolean) => {
    if (!adminFlag) {
      setInquiries([]);
      return;
    }
    setInquiriesLoading(true);
    const colPath = 'inquiries';
    try {
      const snap = await getDocs(query(collection(db, colPath), limit(50)));
      const list: InquiryRecord[] = [];
      snap.forEach((docSnap) => {
        list.push({
          ...(docSnap.data() as Omit<InquiryRecord, 'id'>),
          id: docSnap.id,
        });
      });
      setInquiries(list);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch {
        // logged
      }
    } finally {
      setInquiriesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadInquiries(isAdmin);
  }, [authReady, isAdmin, loadInquiries]);

  // Load private participant registrations exclusively for verified admins
  const loadRegistrations = useCallback(async (adminFlag: boolean) => {
    if (!adminFlag) {
      setRegistrations([]);
      return;
    }
    setRegistrationsLoading(true);
    const colPath = 'registrations';
    try {
      const snap = await getDocs(query(collection(db, colPath), limit(100)));
      const list: RegistrationRecord[] = [];
      snap.forEach((docSnap) => {
        list.push({
          ...(docSnap.data() as Omit<RegistrationRecord, 'id'>),
          id: docSnap.id,
        });
      });
      setRegistrations(list);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch {
        // logged
      }
    } finally {
      setRegistrationsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadRegistrations(isAdmin);
  }, [authReady, isAdmin, loadRegistrations]);

  // Load CMS menu items (published only for public, all for admin roles)
  const loadCmsItems = useCallback(async (adminFlag: boolean) => {
    setCmsLoading(true);
    const colPath = 'cmsItems';
    try {
      const q = adminFlag
        ? query(collection(db, colPath), limit(100))
        : query(collection(db, colPath), where('isPublished', '==', true), limit(100));
      const snap = await getDocs(q);
      const list: CmsItemRecord[] = [];
      snap.forEach((docSnap) => {
        list.push({
          ...(docSnap.data() as Omit<CmsItemRecord, 'id'>),
          id: docSnap.id,
        });
      });
      list.sort((a, b) => a.displayOrder - b.displayOrder);
      setCmsItems(list);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch {
        // logged
      }
    } finally {
      setCmsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadCmsItems(isAdmin);
  }, [authReady, isAdmin, loadCmsItems]);

  // Load Admin team registry exclusively for admin roles
  const loadAdminList = useCallback(async (adminFlag: boolean) => {
    if (!adminFlag) {
      setAdminList([]);
      return;
    }
    setAdminListLoading(true);
    const colPath = 'admins';
    try {
      const snap = await getDocs(query(collection(db, colPath), limit(50)));
      const list: AdminRecord[] = [];
      snap.forEach((docSnap) => {
        const d = docSnap.data();
        list.push({
          uid: docSnap.id,
          email: String(d.email ?? ''),
          displayName: String(d.displayName ?? ''),
          role:
            d.role === 'super_admin' || d.role === 'editor' || d.role === 'viewer'
              ? d.role
              : 'viewer',
          createdAt: d.createdAt,
        });
      });
      setAdminList(list);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch {
        // logged
      }
    } finally {
      setAdminListLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadAdminList(isAdmin);
  }, [authReady, isAdmin, loadAdminList]);

  // Load Job Portal vacancies respecting Firestore security rule query boundaries
  const loadJobs = useCallback(async (currentUser: User | null, adminFlag: boolean) => {
    setJobsLoading(true);
    setJobsError(null);
    const colPath = 'jobVacancies';

    try {
      const merged = new Map<string, JobVacancyRecord>();

      if (currentUser && adminFlag) {
        const snap = await getDocs(query(collection(db, colPath), limit(100)));
        snap.forEach((docSnap) => {
          merged.set(docSnap.id, {
            ...(docSnap.data() as Omit<JobVacancyRecord, 'id'>),
            id: docSnap.id,
          });
        });
      } else {
        const publicSnap = await getDocs(
          query(
            collection(db, colPath),
            where('isPublished', '==', true),
            where('status', '==', 'aktif'),
            limit(100),
          ),
        );
        publicSnap.forEach((docSnap) => {
          merged.set(docSnap.id, {
            ...(docSnap.data() as Omit<JobVacancyRecord, 'id'>),
            id: docSnap.id,
          });
        });

        if (currentUser) {
          const ownedSnap = await getDocs(
            query(collection(db, colPath), where('ownerId', '==', currentUser.uid), limit(100)),
          );
          ownedSnap.forEach((docSnap) => {
            merged.set(docSnap.id, {
              ...(docSnap.data() as Omit<JobVacancyRecord, 'id'>),
              id: docSnap.id,
            });
          });
        }
      }

      const sorted = Array.from(merged.values()).sort((a, b) =>
        a.deadline.localeCompare(b.deadline),
      );
      setDbJobs(sorted);
    } catch (error) {
      setJobsError('Gagal memuat informasi lowongan kerja dari Firestore.');
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch {
        // already logged structured error info
      }
    } finally {
      setJobsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadJobs(user, isAdmin);
  }, [authReady, user, isAdmin, loadJobs]);

  // Load candidate ATS applications exclusively for verified admins
  const loadApplications = useCallback(async (adminFlag: boolean) => {
    if (!adminFlag) {
      setApplications([]);
      return;
    }
    setApplicationsLoading(true);
    const colPath = 'jobApplications';
    try {
      const snap = await getDocs(query(collection(db, colPath), limit(100)));
      const list: JobApplicationRecord[] = [];
      snap.forEach((docSnap) => {
        list.push({
          ...(docSnap.data() as Omit<JobApplicationRecord, 'id'>),
          id: docSnap.id,
        });
      });
      list.sort((a, b) => {
        const aSec =
          a.createdAt && typeof a.createdAt === 'object' && 'seconds' in a.createdAt
            ? Number((a.createdAt as { seconds: number }).seconds)
            : 0;
        const bSec =
          b.createdAt && typeof b.createdAt === 'object' && 'seconds' in b.createdAt
            ? Number((b.createdAt as { seconds: number }).seconds)
            : 0;
        return bSec - aSec || b.applicationNumber.localeCompare(a.applicationNumber);
      });
      setApplications(list);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch {
        // logged
      }
    } finally {
      setApplicationsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadApplications(isAdmin);
  }, [authReady, isAdmin, loadApplications]);

  // Load headcount requisitions exclusively for verified admins
  const loadRequisitions = useCallback(async (adminFlag: boolean) => {
    if (!adminFlag) {
      setRequisitions([]);
      return;
    }
    setRequisitionsLoading(true);
    const colPath = 'jobRequisitions';
    try {
      const snap = await getDocs(query(collection(db, colPath), limit(100)));
      const list: JobRequisitionRecord[] = [];
      snap.forEach((docSnap) => {
        list.push({
          ...(docSnap.data() as Omit<JobRequisitionRecord, 'id'>),
          id: docSnap.id,
        });
      });
      list.sort((a, b) => a.deadline.localeCompare(b.deadline));
      setRequisitions(list);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch {
        // logged
      }
    } finally {
      setRequisitionsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadRequisitions(isAdmin);
  }, [authReady, isAdmin, loadRequisitions]);

  // Load interview meetings exclusively for verified admins
  const loadMeetings = useCallback(async (adminFlag: boolean) => {
    if (!adminFlag) {
      setMeetings([]);
      return;
    }
    setMeetingsLoading(true);
    const colPath = 'interviews';
    try {
      const snap = await getDocs(query(collection(db, colPath), limit(100)));
      const list: InterviewMeetingRecord[] = [];
      snap.forEach((docSnap) => {
        list.push({
          ...(docSnap.data() as Omit<InterviewMeetingRecord, 'id'>),
          id: docSnap.id,
        });
      });
      list.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
      setMeetings(list);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch {
        // logged
      }
    } finally {
      setMeetingsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadMeetings(isAdmin);
  }, [authReady, isAdmin, loadMeetings]);

  // Load career blog articles (published only for public, all for admin)
  const loadArticles = useCallback(async (adminFlag: boolean) => {
    setArticlesLoading(true);
    const colPath = 'careerArticles';
    try {
      const q = adminFlag
        ? query(collection(db, colPath), limit(50))
        : query(collection(db, colPath), where('isPublished', '==', true), limit(50));
      const snap = await getDocs(q);
      const list: CareerArticleRecord[] = [];
      snap.forEach((docSnap) => {
        list.push({
          ...(docSnap.data() as Omit<CareerArticleRecord, 'id'>),
          id: docSnap.id,
        });
      });
      list.sort((a, b) => b.publishedDate.localeCompare(a.publishedDate));
      setArticles(list);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch {
        // logged
      }
    } finally {
      setArticlesLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadArticles(isAdmin);
  }, [authReady, isAdmin, loadArticles]);

  // Load non-secret public portal settings
  const loadAppSettings = useCallback(async () => {
    const docPath = 'appSettings/public';
    try {
      const snap = await getDoc(doc(db, 'appSettings', 'public'));
      if (snap.exists()) {
        const d = snap.data() as Partial<AppSettingsRecord>;
        setAppSettings({
          appName: d.appName || DEFAULT_APP_SETTINGS.appName,
          appUrl: d.appUrl ?? '',
          timezone:
            d.timezone === 'Asia/Jakarta' ||
            d.timezone === 'Asia/Makassar' ||
            d.timezone === 'Asia/Jayapura'
              ? d.timezone
              : DEFAULT_APP_SETTINGS.timezone,
          defaultWhatsapp: d.defaultWhatsapp ?? DEFAULT_APP_SETTINGS.defaultWhatsapp,
          defaultEmail: d.defaultEmail ?? DEFAULT_APP_SETTINGS.defaultEmail,
          updatedAt: d.updatedAt,
        });
      }
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.GET, docPath);
      } catch {
        // keep defaults cleanly
      }
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadAppSettings();
  }, [authReady, loadAppSettings]);

  // Phase 2 Loaders: Turnover, Psychotests, Test Submissions, Custom Forms, Form Submissions
  const loadTurnover = useCallback(async (adminFlag: boolean) => {
    if (!adminFlag) {
      setTurnoverRecords([]);
      return;
    }
    setTurnoverLoading(true);
    const colPath = 'turnoverRecords';
    try {
      const snap = await getDocs(query(collection(db, colPath), limit(100)));
      const list: TurnoverRecord[] = [];
      snap.forEach((docSnap) => {
        list.push({ ...(docSnap.data() as Omit<TurnoverRecord, 'id'>), id: docSnap.id });
      });
      setTurnoverRecords(list);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch {
        // logged
      }
    } finally {
      setTurnoverLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadTurnover(isAdmin);
  }, [authReady, isAdmin, loadTurnover]);

  const loadPsychotests = useCallback(async (adminFlag: boolean) => {
    setPsychotestsLoading(true);
    const colPath = 'psychotests';
    try {
      const q = adminFlag
        ? query(collection(db, colPath), limit(50))
        : query(collection(db, colPath), where('isActive', '==', true), limit(50));
      const snap = await getDocs(q);
      const list: PsychotestRecord[] = [];
      snap.forEach((docSnap) => {
        list.push({ ...(docSnap.data() as Omit<PsychotestRecord, 'id'>), id: docSnap.id });
      });
      setPsychotests(list);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch {
        // logged
      }
    } finally {
      setPsychotestsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadPsychotests(isAdmin);
  }, [authReady, isAdmin, loadPsychotests]);

  const loadTestSubmissions = useCallback(async (adminFlag: boolean) => {
    if (!adminFlag) {
      setTestSubmissions([]);
      return;
    }
    setTestSubmissionsLoading(true);
    const colPath = 'testSubmissions';
    try {
      const snap = await getDocs(query(collection(db, colPath), limit(100)));
      const list: TestSubmissionRecord[] = [];
      snap.forEach((docSnap) => {
        list.push({ ...(docSnap.data() as Omit<TestSubmissionRecord, 'id'>), id: docSnap.id });
      });
      setTestSubmissions(list);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch {
        // logged
      }
    } finally {
      setTestSubmissionsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadTestSubmissions(isAdmin);
  }, [authReady, isAdmin, loadTestSubmissions]);

  const loadCustomForms = useCallback(async (adminFlag: boolean) => {
    setCustomFormsLoading(true);
    const colPath = 'customForms';
    try {
      const q = adminFlag
        ? query(collection(db, colPath), limit(50))
        : query(collection(db, colPath), where('isActive', '==', true), limit(50));
      const snap = await getDocs(q);
      const list: CustomFormRecord[] = [];
      snap.forEach((docSnap) => {
        list.push({ ...(docSnap.data() as Omit<CustomFormRecord, 'id'>), id: docSnap.id });
      });
      setCustomForms(list);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch {
        // logged
      }
    } finally {
      setCustomFormsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadCustomForms(isAdmin);
  }, [authReady, isAdmin, loadCustomForms]);

  const loadCustomFormSubmissions = useCallback(async (adminFlag: boolean) => {
    if (!adminFlag) {
      setCustomFormSubmissions([]);
      return;
    }
    setCustomFormSubmissionsLoading(true);
    const colPath = 'customFormSubmissions';
    try {
      const snap = await getDocs(query(collection(db, colPath), limit(100)));
      const list: CustomFormSubmissionRecord[] = [];
      snap.forEach((docSnap) => {
        list.push({ ...(docSnap.data() as Omit<CustomFormSubmissionRecord, 'id'>), id: docSnap.id });
      });
      setCustomFormSubmissions(list);
    } catch (error) {
      try {
        handleFirestoreError(error, OperationType.LIST, colPath);
      } catch {
        // logged
      }
    } finally {
      setCustomFormSubmissionsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadCustomFormSubmissions(isAdmin);
  }, [authReady, isAdmin, loadCustomFormSubmissions]);

  // Direct fetch for sharable #test/<id> and #form/<id> links
  useEffect(() => {
    if (route !== 'test' || !activeResourceId) {
      setPublicTest(null);
      return;
    }
    const existing = psychotests.find((t) => t.id === activeResourceId);
    if (existing) {
      setPublicTest(existing);
      setPublicTestLoading(false);
      return;
    }
    let cancelled = false;
    setPublicTestLoading(true);
    void (async () => {
      try {
        const snap = await getDoc(doc(db, 'psychotests', activeResourceId));
        if (!cancelled) {
          setPublicTest(
            snap.exists()
              ? { ...(snap.data() as Omit<PsychotestRecord, 'id'>), id: snap.id }
              : null,
          );
        }
      } catch {
        if (!cancelled) setPublicTest(null);
      } finally {
        if (!cancelled) setPublicTestLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [route, activeResourceId, psychotests]);

  useEffect(() => {
    if (route !== 'form' || !activeResourceId) {
      setPublicForm(null);
      return;
    }
    const existing = customForms.find((f) => f.id === activeResourceId);
    if (existing) {
      setPublicForm(existing);
      setPublicFormLoading(false);
      return;
    }
    let cancelled = false;
    setPublicFormLoading(true);
    void (async () => {
      try {
        const snap = await getDoc(doc(db, 'customForms', activeResourceId));
        if (!cancelled) {
          setPublicForm(
            snap.exists()
              ? { ...(snap.data() as Omit<CustomFormRecord, 'id'>), id: snap.id }
              : null,
          );
        }
      } catch {
        if (!cancelled) setPublicForm(null);
      } finally {
        if (!cancelled) setPublicFormLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [route, activeResourceId, customForms]);

  const isUsingPreviewJobs = !jobsLoading && dbJobs.length === 0;
  const missingBaselineJobs =
    !isUsingPreviewJobs && !jobsLoading
      ? BASELINE_JOB_VACANCIES.filter((item) => !dbJobs.some((j) => j.id === item.id))
      : [];
  const displayJobs: JobVacancyRecord[] = isUsingPreviewJobs
    ? BASELINE_JOB_VACANCIES
    : missingBaselineJobs.length > 0
      ? [...dbJobs, ...missingBaselineJobs]
      : dbJobs;

  const legacyTemplateEventsInDb = !eventsLoading
    ? dbEvents.filter((ev) => LEGACY_TEMPLATE_EVENT_IDS.includes(ev.id))
    : [];
  const activeDbEvents = dbEvents.filter((ev) => !LEGACY_TEMPLATE_EVENT_IDS.includes(ev.id));

  const isUsingPreviewData = !eventsLoading && activeDbEvents.length === 0;
  const missingS1Webinars =
    !isUsingPreviewData && !eventsLoading
      ? WEBINAR_S1_2027.filter((w) => !activeDbEvents.some((ev) => ev.id === w.id))
      : [];
  const displayEvents: Event2027Record[] = isUsingPreviewData
    ? BASELINE_EVENTS_2027
    : missingS1Webinars.length > 0
      ? [...activeDbEvents, ...missingS1Webinars].sort((a, b) => a.dateStart.localeCompare(b.dateStart))
      : activeDbEvents;

  const handleNavigate = useCallback((sectionId: string) => {
    const target = document.getElementById(sectionId);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }, []);

  const handleSelectQuarterFromHero = useCallback(
    (quarter: Quarter) => {
      setFilterQuarter(quarter);
      handleNavigate('master-2027');
    },
    [handleNavigate],
  );

  const handleFilterByCategory = useCallback(
    (category: EventCategory) => {
      setFilterCategory(category);
      handleNavigate('master-2027');
    },
    [handleNavigate],
  );

  const handleRequestConsultation = useCallback(
    (topic: string, interest: InquiryInterest) => {
      setPrefillRequest({ tab: 'kemitraan', topic, interest, nonce: Date.now() });
      handleNavigate('kemitraan');
    },
    [handleNavigate],
  );

  const handleRegisterBnspScheme = useCallback(
    (schemeLabel: string) => {
      setPrefillRequest({
        tab: 'peserta',
        topic: schemeLabel,
        interest: 'pelatihan',
        programType: 'sertifikasi_bnsp',
        selectedPackage: schemeLabel,
        eventId: '',
        attendanceMode: 'hybrid',
        preferredSchedule: 'Bimtek Online & Ujikom Offline 2027',
        nonce: Date.now(),
      });
      handleNavigate('kemitraan');
    },
    [handleNavigate],
  );

  const handleRegisterEvent = useCallback(
    (ev: Event2027Record) => {
      setPrefillRequest({
        tab: 'peserta',
        topic: ev.title,
        interest: ev.category,
        programType: ev.category,
        selectedPackage: ev.title,
        eventId: ev.isPreviewOnly ? '' : ev.id,
        attendanceMode: ev.format,
        preferredSchedule: `${ev.quarter} · ${formatDateRangeId(ev.dateStart, ev.dateEnd)}`,
        nonce: Date.now(),
      });
      handleNavigate('kemitraan');
    },
    [handleNavigate],
  );

  // Load Candidate Portal data strictly scoped to current authenticated UID
  const loadCandidateData = useCallback(async (currentUser: User | null) => {
    if (!currentUser) {
      setCandidateProfile(null);
      setCandidateApplications([]);
      setCandidateInterviews([]);
      setCandidateTestSubs([]);
      setSavedJobs([]);
      return;
    }
    const uid = currentUser.uid;
    setCandidateProfileLoading(true);
    setCandidateApplicationsLoading(true);
    try {
      const [profileSnap, appSnap, mtgSnap, tsubSnap, savedSnap] = await Promise.all([
        getDoc(doc(db, 'candidateProfiles', uid)).catch(() => null),
        getDocs(query(collection(db, 'jobApplications'), where('candidateUid', '==', uid), limit(50))).catch(() => null),
        getDocs(query(collection(db, 'interviews'), where('candidateUid', '==', uid), limit(50))).catch(() => null),
        getDocs(query(collection(db, 'testSubmissions'), where('candidateUid', '==', uid), limit(50))).catch(() => null),
        getDocs(query(collection(db, 'savedJobs'), where('uid', '==', uid), limit(50))).catch(() => null),
      ]);

      if (profileSnap && profileSnap.exists()) {
        setCandidateProfile(profileSnap.data() as CandidateProfileRecord);
      } else {
        setCandidateProfile(null);
      }

      if (appSnap) {
        const apps: JobApplicationRecord[] = [];
        appSnap.forEach((d) => {
          apps.push({ ...(d.data() as Omit<JobApplicationRecord, 'id'>), id: d.id });
        });
        apps.sort((a, b) => b.applicationNumber.localeCompare(a.applicationNumber));
        setCandidateApplications(apps);
      }

      if (mtgSnap) {
        const mtgs: InterviewMeetingRecord[] = [];
        mtgSnap.forEach((d) => {
          mtgs.push({ ...(d.data() as Omit<InterviewMeetingRecord, 'id'>), id: d.id });
        });
        mtgs.sort((a, b) => a.scheduledAt.localeCompare(b.scheduledAt));
        setCandidateInterviews(mtgs);
      }

      if (tsubSnap) {
        const subs: TestSubmissionRecord[] = [];
        tsubSnap.forEach((d) => {
          subs.push({ ...(d.data() as Omit<TestSubmissionRecord, 'id'>), id: d.id });
        });
        setCandidateTestSubs(subs);
      }

      if (savedSnap) {
        const saved: SavedJobRecord[] = [];
        savedSnap.forEach((d) => {
          saved.push({ ...(d.data() as Omit<SavedJobRecord, 'id'>), id: d.id });
        });
        setSavedJobs(saved);
      }
    } finally {
      setCandidateProfileLoading(false);
      setCandidateApplicationsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authReady) return;
    void loadCandidateData(user);
  }, [authReady, user, loadCandidateData]);

  const handleSignIn = useCallback(async () => {
    try {
      const cred = await signInWithPopup(auth, googleProvider);
      if (
        pendingClaimApp &&
        cred.user.email &&
        pendingClaimApp.email.toLowerCase() === cred.user.email.toLowerCase()
      ) {
        try {
          await updateDoc(doc(db, 'jobApplications', pendingClaimApp.id), {
            candidateUid: cred.user.uid,
            updatedAt: serverTimestamp(),
          });
          setPendingClaimApp(null);
          showToast(`Lamaran ${pendingClaimApp.applicationNumber} berhasil dihubungkan ke akun Anda.`);
          return;
        } catch {
          // leave normal login message if already claimed
        }
      }
      showToast('Berhasil masuk dengan akun Google.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk akun Google.';
      if (!msg.includes('popup-closed-by-user')) {
        showToast('Login dibatalkan atau gagal. Silakan coba kembali.');
      }
    }
  }, [pendingClaimApp, showToast]);

  const handleCandidateGoogleSignIn = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    const isSuperAdminEmail = cred.user.emailVerified && cred.user.email === ADMIN_EMAIL;
    if (!isSuperAdminEmail) {
      try {
        const empSnap = await getDoc(doc(db, 'employerUsers', cred.user.uid));
        if (empSnap.exists()) {
          await signOut(auth);
          setEmployerUser(null);
          setEmployerCheckedUid(null);
          const msg =
            'Akun Google ini terdaftar sebagai Pengelola Akun Perusahaan. Akun Perusahaan dan Pelamar terpisah — silakan masuk melalui Portal Perusahaan atau gunakan akun Pelamar yang berbeda.';
          showToast(msg);
          throw new Error(msg);
        }
      } catch (err) {
        if (err instanceof Error && err.message.includes('Pengelola Akun Perusahaan')) {
          throw err;
        }
      }
    }
    if (
      pendingClaimApp &&
      cred.user.email &&
      pendingClaimApp.email.toLowerCase() === cred.user.email.toLowerCase()
    ) {
      try {
        await updateDoc(doc(db, 'jobApplications', pendingClaimApp.id), {
          candidateUid: cred.user.uid,
          updatedAt: serverTimestamp(),
        });
        setPendingClaimApp(null);
        showToast(`Lamaran ${pendingClaimApp.applicationNumber} berhasil dihubungkan ke akun Anda.`);
        return;
      } catch {
        // leave normal login message if already claimed
      }
    }
    showToast('Berhasil masuk dengan akun Google.');
  }, [pendingClaimApp, showToast]);

  const handleCandidateRegister = useCallback(
    async (input: { fullName: string; email: string; phone: string; password: string }) => {
      const cleanEmail = input.email.trim().toLowerCase();
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, input.password);
      await updateProfile(cred.user, { displayName: input.fullName.trim() }).catch(() => undefined);
      await sendEmailVerification(cred.user).catch(() => undefined);

      const baseProfile = createEmptyCandidateProfileInput(
        input.fullName.trim(),
        cleanEmail,
        input.phone.trim(),
      );
      await setDoc(doc(db, 'candidateProfiles', cred.user.uid), {
        uid: cred.user.uid,
        ...baseProfile,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (pendingClaimApp && pendingClaimApp.email.toLowerCase() === cleanEmail) {
        try {
          await updateDoc(doc(db, 'jobApplications', pendingClaimApp.id), {
            candidateUid: cred.user.uid,
            updatedAt: serverTimestamp(),
          });
          showToast(
            `Akun dibuat & lamaran ${pendingClaimApp.applicationNumber} langsung terhubung!`,
          );
          setPendingClaimApp(null);
        } catch {
          showToast('Akun berhasil dibuat. Silakan cek email verifikasi Anda.');
        }
      } else {
        showToast('Registrasi berhasil! Silakan lengkapi profil Anda.');
      }
      await loadCandidateData(cred.user);
    },
    [pendingClaimApp, loadCandidateData, showToast],
  );

  const handleCandidateLogin = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      const cred = await signInWithEmailAndPassword(auth, cleanEmail, password);
      const isSuperAdminEmail = cred.user.emailVerified && cred.user.email === ADMIN_EMAIL;
      if (!isSuperAdminEmail) {
        try {
          const empSnap = await getDoc(doc(db, 'employerUsers', cred.user.uid));
          if (empSnap.exists()) {
            await signOut(auth);
            setEmployerUser(null);
            setEmployerCheckedUid(null);
            throw new Error(
              'Email ini terdaftar sebagai Pengelola Akun Perusahaan. Akun Perusahaan dan Pelamar terpisah — silakan masuk melalui Portal Perusahaan atau gunakan email Pelamar yang berbeda.',
            );
          }
        } catch (err) {
          if (err instanceof Error && err.message.includes('Pengelola Akun Perusahaan')) {
            throw err;
          }
        }
      }
      if (pendingClaimApp && pendingClaimApp.email.toLowerCase() === cleanEmail) {
        try {
          await updateDoc(doc(db, 'jobApplications', pendingClaimApp.id), {
            candidateUid: cred.user.uid,
            updatedAt: serverTimestamp(),
          });
          showToast(`Lamaran ${pendingClaimApp.applicationNumber} berhasil dihubungkan.`);
          setPendingClaimApp(null);
        } catch {
          // ignore if already linked
        }
      } else {
        showToast('Berhasil masuk ke Portal Kandidat.');
      }
      await loadCandidateData(cred.user);
    },
    [pendingClaimApp, loadCandidateData, showToast],
  );

  const handleResendVerification = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      await sendEmailVerification(auth.currentUser);
      showToast('Email verifikasi telah dikirim ulang. Periksa kotak masuk atau spam.');
    } catch {
      showToast('Tunggu beberapa saat sebelum mengirim ulang email verifikasi.');
    }
  }, [showToast]);

  const handleRefreshUser = useCallback(async () => {
    if (!auth.currentUser) return;
    try {
      await auth.currentUser.reload();
      await auth.currentUser.getIdToken(true).catch(() => undefined);
      setUser(auth.currentUser);
      setAuthRefreshTick((n) => n + 1);
      if (auth.currentUser.emailVerified) {
        await loadEmployerData(auth.currentUser);
      }
      showToast(
        auth.currentUser.emailVerified
          ? 'Email Anda sudah terverifikasi! Seluruh fitur Portal kini aktif.'
          : 'Email belum terverifikasi. Silakan klik tautan pada email Anda.',
      );
    } catch {
      showToast('Gagal menyegarkan status verifikasi.');
    }
  }, [loadEmployerData, showToast]);

  const handleSaveCandidateProfile = useCallback(
    async (input: CandidateProfileInput) => {
      if (!user) throw new Error('Silakan masuk terlebih dahulu.');
      const ref = doc(db, 'candidateProfiles', user.uid);
      const docPath = `candidateProfiles/${user.uid}`;
      try {
        if (candidateProfile) {
          await updateDoc(ref, {
            ...input,
            uid: user.uid,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(ref, {
            ...input,
            uid: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
        await loadCandidateData(user);
        showToast('Profil kandidat tersimpan.');
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, docPath);
        throw error;
      }
    },
    [user, candidateProfile, loadCandidateData, showToast],
  );

  const handleSignOut = useCallback(async () => {
    await signOut(auth);
    setAdminRole(null);
    setInquiries([]);
    setRegistrations([]);
    setAdminList([]);
    setApplications([]);
    setRequisitions([]);
    setMeetings([]);
    setTurnoverRecords([]);
    setTestSubmissions([]);
    setCustomFormSubmissions([]);
    setCandidateProfile(null);
    setCandidateApplications([]);
    setCandidateInterviews([]);
    setCandidateTestSubs([]);
    setSavedJobs([]);
    setEmployerUser(null);
    setEmployerCompany(null);
    setEmployerBilling(null);
    setEmployerMembers([]);
    setEmployerBrands([]);
    setEmployerInvoices([]);
    setEmployerJobs([]);
    setEmployerApplications([]);
    setEmployerRequisitions([]);
    setEmployerTurnover([]);
    setEmployerMeetings([]);
    setEmployerIncomingMessages([]);
    setEmployerCheckedUid(null);
    showToast('Anda telah keluar dari akun.');
  }, [showToast]);

  const handleSeedBaseline = useCallback(async () => {
    if (!user) return;
    setIsSeeding(true);
    const colPath = 'events2027';
    try {
      const batch = writeBatch(db);
      for (const item of BASELINE_EVENTS_2027) {
        const docRef = doc(db, colPath, item.id);
        batch.set(docRef, {
          ownerId: user.uid,
          title: item.title,
          category: item.category,
          format: item.format,
          quarter: item.quarter,
          month: item.month,
          dateStart: item.dateStart,
          dateEnd: item.dateEnd,
          location: item.location,
          speakerOrPartner: item.speakerOrPartner,
          picName: item.picName,
          targetAudience: item.targetAudience,
          targetAttendees: item.targetAttendees,
          budgetIdr: item.budgetIdr,
          status: item.status,
          summary: item.summary,
          isPublished: item.isPublished,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await loadEvents(user, isAdmin);
      showToast(`${BASELINE_EVENTS_2027.length} agenda baseline 2027 berhasil disimpan ke Firestore.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, colPath);
    } finally {
      setIsSeeding(false);
    }
  }, [user, isAdmin, loadEvents, showToast]);

  const handleSeedS1Webinars = useCallback(async () => {
    if (!user || !canWriteCms) return;
    const toSave = WEBINAR_S1_2027.filter((w) => !dbEvents.some((ev) => ev.id === w.id));
    if (toSave.length === 0) {
      showToast('Seluruh 12 Webinar Semester 1 2027 sudah tersimpan di Firestore.');
      return;
    }
    setIsSeedingWebinars(true);
    const colPath = 'events2027';
    try {
      const batch = writeBatch(db);
      for (const item of toSave) {
        const docRef = doc(db, colPath, item.id);
        batch.set(docRef, {
          ownerId: user.uid,
          title: item.title,
          category: item.category,
          format: item.format,
          quarter: item.quarter,
          month: item.month,
          dateStart: item.dateStart,
          dateEnd: item.dateEnd,
          location: item.location,
          speakerOrPartner: item.speakerOrPartner,
          picName: item.picName,
          targetAudience: item.targetAudience,
          targetAttendees: item.targetAttendees,
          budgetIdr: item.budgetIdr,
          status: item.status,
          summary: item.summary,
          isPublished: item.isPublished,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await loadEvents(user, isAdmin);
      showToast(`${toSave.length} jadwal Webinar Semester 1 2027 berhasil disimpan ke Firestore.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, colPath);
    } finally {
      setIsSeedingWebinars(false);
    }
  }, [user, canWriteCms, dbEvents, isAdmin, loadEvents, showToast]);

  const handleDeleteLegacyTemplates = useCallback(async () => {
    if (!user || !canWriteCms) return;
    const toDelete = dbEvents.filter((ev) => LEGACY_TEMPLATE_EVENT_IDS.includes(ev.id));
    if (toDelete.length === 0) return;
    setIsDeletingLegacy(true);
    const colPath = 'events2027';
    try {
      const batch = writeBatch(db);
      for (const item of toDelete) {
        batch.delete(doc(db, colPath, item.id));
      }
      await batch.commit();
      await loadEvents(user, isAdmin);
      showToast(`${toDelete.length} agenda template lama berhasil dihapus permanen dari Firestore.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, colPath);
    } finally {
      setIsDeletingLegacy(false);
    }
  }, [user, canWriteCms, dbEvents, isAdmin, loadEvents, showToast]);

  const handleSaveEvent = useCallback(
    async (data: EventFormInput, existingId?: string) => {
      if (!user) {
        throw new Error('Silakan masuk dengan akun Google terlebih dahulu.');
      }
      setIsSavingEvent(true);
      const docId = existingId || createSafeId('evt2027');
      const docPath = `events2027/${docId}`;

      try {
        if (existingId) {
          await updateDoc(doc(db, 'events2027', existingId), {
            title: data.title,
            category: data.category,
            format: data.format,
            quarter: data.quarter,
            month: data.month,
            dateStart: data.dateStart,
            dateEnd: data.dateEnd,
            location: data.location,
            speakerOrPartner: data.speakerOrPartner,
            picName: data.picName,
            targetAudience: data.targetAudience,
            targetAttendees: data.targetAttendees,
            budgetIdr: data.budgetIdr,
            status: data.status,
            summary: data.summary,
            isPublished: data.isPublished,
            updatedAt: serverTimestamp(),
          });
          showToast('Perubahan agenda 2027 tersimpan.');
        } else {
          await setDoc(doc(db, 'events2027', docId), {
            ownerId: user.uid,
            title: data.title,
            category: data.category,
            format: data.format,
            quarter: data.quarter,
            month: data.month,
            dateStart: data.dateStart,
            dateEnd: data.dateEnd,
            location: data.location,
            speakerOrPartner: data.speakerOrPartner,
            picName: data.picName,
            targetAudience: data.targetAudience,
            targetAttendees: data.targetAttendees,
            budgetIdr: data.budgetIdr,
            status: data.status,
            summary: data.summary,
            isPublished: data.isPublished,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          showToast('Agenda baru 2027 berhasil ditambahkan.');
        }
        await loadEvents(user, isAdmin);
      } catch (error) {
        handleFirestoreError(
          error,
          existingId ? OperationType.UPDATE : OperationType.CREATE,
          docPath,
        );
      } finally {
        setIsSavingEvent(false);
      }
    },
    [user, isAdmin, loadEvents, showToast],
  );

  const handleUpdateEventStatus = useCallback(
    async (ev: Event2027Record, nextStatus: EventStatus) => {
      if (!user || ev.isPreviewOnly) return;
      const docPath = `events2027/${ev.id}`;
      try {
        await updateDoc(doc(db, 'events2027', ev.id), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        await loadEvents(user, isAdmin);
        showToast(`Status "${ev.title}" diperbarui.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [user, isAdmin, loadEvents, showToast],
  );

  const handleDeleteEvent = useCallback(
    async (ev: Event2027Record) => {
      if (!user || ev.isPreviewOnly) return;
      const docPath = `events2027/${ev.id}`;
      try {
        await deleteDoc(doc(db, 'events2027', ev.id));
        await loadEvents(user, isAdmin);
        showToast('Agenda berhasil dihapus.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    },
    [user, isAdmin, loadEvents, showToast],
  );

  const handleSubmitInquiry = useCallback(
    async (data: InquiryFormInput) => {
      const inquiryId = createSafeId('inq');
      const docPath = `inquiries/${inquiryId}`;
      try {
        await setDoc(doc(db, 'inquiries', inquiryId), {
          fullName: data.fullName,
          organization: data.organization,
          email: data.email,
          phone: data.phone,
          interestType: data.interestType,
          preferredQuarter: data.preferredQuarter,
          message: data.message,
          status: 'baru',
          createdAt: serverTimestamp(),
        });
        if (isAdmin) {
          await loadInquiries(true);
        }
        showToast('Pengajuan kolaborasi berhasil dikirim.');
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, docPath);
      }
    },
    [isAdmin, loadInquiries, showToast],
  );

  const handleUpdateInquiryStatus = useCallback(
    async (id: string, status: InquiryStatus) => {
      const docPath = `inquiries/${id}`;
      try {
        await updateDoc(doc(db, 'inquiries', id), { status });
        await loadInquiries(isAdmin);
        showToast('Status pengajuan diperbarui.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [isAdmin, loadInquiries, showToast],
  );

  const handleDeleteInquiry = useCallback(
    async (id: string) => {
      const docPath = `inquiries/${id}`;
      try {
        await deleteDoc(doc(db, 'inquiries', id));
        await loadInquiries(isAdmin);
        showToast('Pengajuan berhasil dihapus.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    },
    [isAdmin, loadInquiries, showToast],
  );

  const handleSubmitRegistration = useCallback(
    async (data: RegistrationFormInput) => {
      const registrationId = createSafeId('reg');
      const docPath = `registrations/${registrationId}`;
      try {
        await setDoc(doc(db, 'registrations', registrationId), {
          fullName: data.fullName,
          email: data.email,
          phone: data.phone,
          organization: data.organization,
          programType: data.programType,
          selectedPackage: data.selectedPackage,
          eventId: data.eventId,
          attendanceMode: data.attendanceMode,
          participantCount: data.participantCount,
          preferredSchedule: data.preferredSchedule,
          notes: data.notes,
          status: 'baru',
          createdAt: serverTimestamp(),
        });
        if (isAdmin) {
          await loadRegistrations(true);
        }
        showToast('Pendaftaran peserta berhasil dikirim.');
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, docPath);
      }
    },
    [isAdmin, loadRegistrations, showToast],
  );

  const handleUpdateRegistrationStatus = useCallback(
    async (id: string, status: RegistrationStatus) => {
      const docPath = `registrations/${id}`;
      try {
        await updateDoc(doc(db, 'registrations', id), { status });
        await loadRegistrations(isAdmin);
        showToast('Status pendaftar diperbarui.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [isAdmin, loadRegistrations, showToast],
  );

  const handleDeleteRegistration = useCallback(
    async (id: string) => {
      const docPath = `registrations/${id}`;
      try {
        await deleteDoc(doc(db, 'registrations', id));
        await loadRegistrations(isAdmin);
        showToast('Data pendaftar dihapus.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    },
    [isAdmin, loadRegistrations, showToast],
  );

  const handleSeedCmsBaseline = useCallback(async () => {
    if (!canWriteCms) return;
    setIsSeedingCms(true);
    const colPath = 'cmsItems';
    try {
      const batch = writeBatch(db);
      for (const item of BASELINE_CMS_ITEMS) {
        const docRef = doc(db, colPath, item.id);
        batch.set(docRef, {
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
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await loadCmsItems(isAdmin);
      showToast('10 katalog awal berhasil disinkronkan ke CMS.');
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, colPath);
    } finally {
      setIsSeedingCms(false);
    }
  }, [canWriteCms, isAdmin, loadCmsItems, showToast]);

  const handleSaveCmsItem = useCallback(
    async (data: CmsItemFormInput, existingId?: string) => {
      if (!canWriteCms) return;
      const docId = existingId || createSafeId('cms');
      const docPath = `cmsItems/${docId}`;
      try {
        if (existingId) {
          await updateDoc(doc(db, 'cmsItems', existingId), {
            ...data,
            updatedAt: serverTimestamp(),
          });
          showToast('Menu CMS berhasil diperbarui.');
        } else {
          await setDoc(doc(db, 'cmsItems', docId), {
            ...data,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          showToast('Menu CMS baru berhasil ditambahkan.');
        }
        await loadCmsItems(isAdmin);
      } catch (error) {
        handleFirestoreError(
          error,
          existingId ? OperationType.UPDATE : OperationType.CREATE,
          docPath,
        );
      }
    },
    [canWriteCms, isAdmin, loadCmsItems, showToast],
  );

  const handleToggleCmsPublish = useCallback(
    async (item: CmsItemRecord) => {
      if (!canWriteCms) return;
      const docPath = `cmsItems/${item.id}`;
      try {
        await updateDoc(doc(db, 'cmsItems', item.id), {
          isPublished: !item.isPublished,
          updatedAt: serverTimestamp(),
        });
        await loadCmsItems(isAdmin);
        showToast(
          !item.isPublished ? 'Menu CMS ditayangkan ke publik.' : 'Menu CMS disembunyikan.',
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadCmsItems, showToast],
  );

  const handleDeleteCmsItem = useCallback(
    async (id: string) => {
      if (!canWriteCms) return;
      const docPath = `cmsItems/${id}`;
      try {
        await deleteDoc(doc(db, 'cmsItems', id));
        await loadCmsItems(isAdmin);
        showToast('Item menu CMS dihapus.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadCmsItems, showToast],
  );

  const handleSaveAdminRecord = useCallback(
    async (data: AdminFormInput) => {
      if (adminRole !== 'super_admin') return;
      const docPath = `admins/${data.uid}`;
      const existing = adminList.find((a) => a.uid === data.uid);
      try {
        if (existing) {
          await updateDoc(doc(db, 'admins', data.uid), {
            email: data.email,
            displayName: data.displayName,
            role: data.role,
          });
          showToast('Peran admin berhasil diperbarui.');
        } else {
          await setDoc(doc(db, 'admins', data.uid), {
            email: data.email,
            displayName: data.displayName,
            role: data.role,
            createdAt: serverTimestamp(),
          });
          showToast('Akses admin tim berhasil ditambahkan.');
        }
        await loadAdminList(true);
      } catch (error) {
        handleFirestoreError(
          error,
          existing ? OperationType.UPDATE : OperationType.CREATE,
          docPath,
        );
      }
    },
    [adminRole, adminList, loadAdminList, showToast],
  );

  const handleDeleteAdminRecord = useCallback(
    async (uid: string) => {
      if (adminRole !== 'super_admin') return;
      const docPath = `admins/${uid}`;
      try {
        await deleteDoc(doc(db, 'admins', uid));
        await loadAdminList(true);
        showToast('Akses admin berhasil dicabut.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    },
    [adminRole, loadAdminList, showToast],
  );

  const handleSeedJobsBaseline = useCallback(async () => {
    if (!user || !canWriteCms) return;
    const toSeed = BASELINE_JOB_VACANCIES.filter(
      (item) => !dbJobs.some((j) => j.id === item.id),
    );
    if (toSeed.length === 0) {
      showToast('Seluruh 6 contoh lowongan kerja sudah tersimpan di Firestore.');
      return;
    }
    setIsSeedingJobs(true);
    const colPath = 'jobVacancies';
    try {
      const batch = writeBatch(db);
      for (const item of toSeed) {
        const docRef = doc(db, colPath, item.id);
        batch.set(docRef, {
          ownerId: user.uid,
          title: item.title,
          companyName: item.companyName,
          category: item.category,
          employmentType: item.employmentType,
          workMode: item.workMode,
          location: item.location,
          salaryRange: item.salaryRange,
          deadline: item.deadline,
          summary: item.summary,
          requirements: item.requirements,
          applyUrl: item.applyUrl,
          applyEmail: item.applyEmail,
          applyWhatsapp: item.applyWhatsapp,
          status: item.status,
          isPublished: item.isPublished,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await batch.commit();
      await loadJobs(user, isAdmin);
      showToast(`${toSeed.length} contoh lowongan kerja berhasil disimpan ke Firestore.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, colPath);
    } finally {
      setIsSeedingJobs(false);
    }
  }, [user, canWriteCms, isAdmin, dbJobs, loadJobs, showToast]);

  const handleSaveJob = useCallback(
    async (data: JobVacancyFormInput, existingId?: string) => {
      if (!user || !canWriteCms) {
        throw new Error('Silakan masuk dengan akun Admin/Editor terlebih dahulu.');
      }
      const existingJob = existingId ? dbJobs.find((j) => j.id === existingId) : undefined;
      const deadlineBounds = getJobDeadlineBounds(
        existingJob && existingJob.status !== 'draft' ? existingJob.createdAt : undefined,
      );
      if (!existingJob || data.deadline !== existingJob.deadline) {
        const validationErr = validateJobVacancyInput(data, deadlineBounds);
        if (validationErr) {
          throw new Error(validationErr);
        }
      }
      setIsSavingJob(true);
      const docId = existingId || createSafeId('job');
      const docPath = `jobVacancies/${docId}`;
      try {
        if (existingId) {
          await updateDoc(doc(db, 'jobVacancies', existingId), {
            title: data.title,
            companyName: data.companyName,
            category: data.category,
            employmentType: data.employmentType,
            workMode: data.workMode,
            location: data.location,
            salaryRange: data.salaryRange,
            deadline: data.deadline,
            summary: data.summary,
            requirements: data.requirements,
            applyUrl: data.applyUrl,
            applyEmail: data.applyEmail,
            applyWhatsapp: data.applyWhatsapp,
            status: data.status,
            isPublished: data.isPublished,
            ...(data.companyId !== undefined ? { companyId: data.companyId } : {}),
            ...(data.companyLogoUrl !== undefined ? { companyLogoUrl: data.companyLogoUrl } : {}),
            updatedAt: serverTimestamp(),
          });
          showToast('Lowongan kerja berhasil diperbarui.');
        } else {
          await setDoc(doc(db, 'jobVacancies', docId), {
            ownerId: user.uid,
            title: data.title,
            companyName: data.companyName,
            category: data.category,
            employmentType: data.employmentType,
            workMode: data.workMode,
            location: data.location,
            salaryRange: data.salaryRange,
            deadline: data.deadline,
            summary: data.summary,
            requirements: data.requirements,
            applyUrl: data.applyUrl,
            applyEmail: data.applyEmail,
            applyWhatsapp: data.applyWhatsapp,
            status: data.status,
            isPublished: data.isPublished,
            ...(data.companyId ? { companyId: data.companyId } : {}),
            ...(data.companyLogoUrl ? { companyLogoUrl: data.companyLogoUrl } : {}),
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          showToast('Lowongan kerja baru berhasil diposting.');
        }
        await loadJobs(user, isAdmin);
      } catch (error) {
        handleFirestoreError(
          error,
          existingId ? OperationType.UPDATE : OperationType.CREATE,
          docPath,
        );
      } finally {
        setIsSavingJob(false);
      }
    },
    [user, canWriteCms, isAdmin, dbJobs, loadJobs, showToast],
  );

  const handleToggleJobPublish = useCallback(
    async (job: JobVacancyRecord) => {
      if (!user || !canWriteCms || job.isPreviewOnly) return;
      const docPath = `jobVacancies/${job.id}`;
      try {
        await updateDoc(doc(db, 'jobVacancies', job.id), {
          isPublished: !job.isPublished,
          updatedAt: serverTimestamp(),
        });
        await loadJobs(user, isAdmin);
        showToast(
          !job.isPublished
            ? `Lowongan "${job.title}" ditayangkan ke publik.`
            : `Lowongan "${job.title}" disembunyikan dari publik.`,
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [user, canWriteCms, isAdmin, loadJobs, showToast],
  );

  const handleUpdateJobStatus = useCallback(
    async (job: JobVacancyRecord, nextStatus: JobStatus) => {
      if (!user || !canWriteCms || job.isPreviewOnly) return;
      const docPath = `jobVacancies/${job.id}`;
      try {
        await updateDoc(doc(db, 'jobVacancies', job.id), {
          status: nextStatus,
          updatedAt: serverTimestamp(),
        });
        await loadJobs(user, isAdmin);
        showToast(`Status lowongan "${job.title}" diperbarui.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [user, canWriteCms, isAdmin, loadJobs, showToast],
  );

  const handleDeleteJob = useCallback(
    async (job: JobVacancyRecord) => {
      if (!user || !canWriteCms || job.isPreviewOnly) return;
      const docPath = `jobVacancies/${job.id}`;
      try {
        await deleteDoc(doc(db, 'jobVacancies', job.id));
        await loadJobs(user, isAdmin);
        showToast('Lowongan kerja dihapus.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    },
    [user, canWriteCms, isAdmin, loadJobs, showToast],
  );

  const handleViewPublicJobPortal = useCallback(() => {
    exitAdminPage();
    window.setTimeout(() => {
      handleNavigate('job-portal');
    }, 80);
  }, [exitAdminPage, handleNavigate]);

  const handleRequestJobInquiry = useCallback(() => {
    handleRequestConsultation(
      'Publikasi Lowongan Kerja Perusahaan di Job Portal Karierku',
      'kemitraan',
    );
  }, [handleRequestConsultation]);

  const handleSubmitApplication = useCallback(
    async (
      input: JobApplicationFormInput,
    ): Promise<{ applicationId: string; applicationNumber: string }> => {
      const applicationId = createSafeId('app');
      const applicationNumber = generateApplicationNumber();
      const docPath = `jobApplications/${applicationId}`;
      const cleanEmail = input.email.trim().toLowerCase();
      const linkedJob = input.jobId ? dbJobs.find((j) => j.id === input.jobId) : undefined;
      const resolvedCompanyId = (input.companyId || linkedJob?.companyId || '').trim();
      try {
        await setDoc(doc(db, 'jobApplications', applicationId), {
          applicationNumber,
          jobId: input.jobId.trim(),
          jobTitle: input.jobTitle.trim(),
          companyName: input.companyName.trim(),
          ...(resolvedCompanyId ? { companyId: resolvedCompanyId } : {}),
          fullName: input.fullName.trim(),
          email: cleanEmail,
          phone: input.phone.trim(),
          city: input.city.trim(),
          educationLevel: input.educationLevel,
          institution: input.institution.trim(),
          major: input.major.trim(),
          graduationYear: input.graduationYear.trim(),
          gpa: input.gpa.trim(),
          experienceYears: Math.max(0, Math.min(50, Math.trunc(input.experienceYears || 0))),
          skills: input.skills.trim(),
          cvUrl: input.cvUrl.trim(),
          portfolioUrl: input.portfolioUrl.trim(),
          coverNote: input.coverNote.trim(),
          source: input.source,
          status: 'baru',
          score: 0,
          isFavorite: false,
          notes: '',
          candidateUid: user ? user.uid : '',
          assignedTestId: '',
          assignedTestTitle: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        if (isAdmin) {
          await loadApplications(true);
        }
        if (user) {
          await loadCandidateData(user);
        }
        showToast(`Lamaran berhasil dikirim (${applicationNumber}).`);
        return { applicationId, applicationNumber };
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, docPath);
        throw error;
      }
    },
    [user, isAdmin, dbJobs, loadApplications, loadCandidateData, showToast],
  );

  const handleQuickApplyWithProfile = useCallback(
    async (job: JobVacancyRecord): Promise<string> => {
      if (!user) throw new Error('Silakan masuk ke akun Lamar Online terlebih dahulu.');
      const fullName = candidateProfile?.fullName || user.displayName || '';
      const email = (candidateProfile?.email || user.email || '').trim().toLowerCase();
      const phone = candidateProfile?.phone || '000000';
      if (fullName.trim().length < 2) {
        throw new Error('Lengkapi nama lengkap Anda pada tab Profil terlebih dahulu.');
      }
      if (phone.trim().length < 6) {
        throw new Error('Lengkapi nomor telepon/WA pada tab Profil sebelum melamar.');
      }
      const res = await handleSubmitApplication({
        jobId: job.isPreviewOnly ? '' : job.id,
        jobTitle: job.title,
        companyName: job.companyName,
        companyId: job.companyId || '',
        fullName,
        email,
        phone,
        city: candidateProfile?.city ?? '',
        educationLevel: candidateProfile?.educationLevel ?? 'D4/S1',
        institution: candidateProfile?.institution ?? '',
        major: candidateProfile?.major ?? '',
        graduationYear: candidateProfile?.graduationYear ?? '',
        gpa: candidateProfile?.gpa ?? '',
        experienceYears: candidateProfile?.experienceYears ?? 0,
        skills: candidateProfile?.skills ?? '',
        cvUrl: candidateProfile?.cvUrl ?? '',
        portfolioUrl: candidateProfile?.portfolioUrl || candidateProfile?.linkedinUrl || '',
        coverNote: (candidateProfile?.bio || candidateProfile?.experienceSummary || '').slice(0, 1000),
        source: 'Website Karierku',
      });
      return res.applicationNumber;
    },
    [user, candidateProfile, handleSubmitApplication],
  );

  const handleToggleSaveJob = useCallback(
    async (job: JobVacancyRecord) => {
      if (!user) {
        openCandidatePortal({ job, mode: 'register' });
        showToast('Daftar / masuk terlebih dahulu untuk menyimpan lowongan.');
        return;
      }
      if (employerUser && !isAdmin) {
        showToast(
          'Akun Perusahaan tidak dapat menyimpan lowongan sebagai Pelamar. Gunakan akun Pelamar yang terpisah.',
        );
        return;
      }
      const existing = savedJobs.find((s) => s.jobId === job.id);
      if (existing) {
        await deleteDoc(doc(db, 'savedJobs', existing.id));
        await loadCandidateData(user);
        showToast('Lowongan dihapus dari daftar tersimpan.');
        return;
      }
      const savedId = createSafeId('sav');
      await setDoc(doc(db, 'savedJobs', savedId), {
        uid: user.uid,
        jobId: job.id,
        jobTitle: job.title.slice(0, 140),
        companyName: job.companyName.slice(0, 140),
        location: job.location.slice(0, 120),
        createdAt: serverTimestamp(),
      });
      await loadCandidateData(user);
      showToast(`"${job.title}" disimpan ke Portal Kandidat.`);
    },
    [user, employerUser, isAdmin, savedJobs, openCandidatePortal, loadCandidateData, showToast],
  );

  const handleRemoveSavedJob = useCallback(
    async (savedId: string) => {
      if (!user) return;
      await deleteDoc(doc(db, 'savedJobs', savedId));
      await loadCandidateData(user);
      showToast('Lowongan dihapus dari tersimpan.');
    },
    [user, loadCandidateData, showToast],
  );

  const handleAssignTestToApplication = useCallback(
    async (
      applicationId: string,
      testId: string,
      testTitle: string,
      moveToPsikotes: boolean,
    ) => {
      if (!canWriteCms) return;
      const docPath = `jobApplications/${applicationId}`;
      try {
        await updateDoc(doc(db, 'jobApplications', applicationId), {
          assignedTestId: testId,
          assignedTestTitle: testTitle.slice(0, 140),
          ...(moveToPsikotes ? { status: 'psikotes' } : {}),
          updatedAt: serverTimestamp(),
        });
        await loadApplications(isAdmin);
        showToast(`Undangan psikotes "${testTitle}" dikirim ke kandidat.`);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadApplications, showToast],
  );

  const handleUpdateApplication = useCallback(
    async (
      id: string,
      patch: Partial<Pick<JobApplicationRecord, 'status' | 'score' | 'isFavorite' | 'notes'>>,
    ) => {
      if (!canWriteCms) return;
      const docPath = `jobApplications/${id}`;
      const prevApp = applications.find((a) => a.id === id) ?? null;
      const isStatusChange = Boolean(
        patch.status && prevApp && patch.status !== prevApp.status,
      );

      try {
        await updateDoc(doc(db, 'jobApplications', id), {
          ...patch,
          updatedAt: serverTimestamp(),
        });

        let notifiedCandidate = false;
        if (isStatusChange && prevApp && patch.status) {
          let targetCandidateUid = prevApp.candidateUid?.trim() || '';
          if (!targetCandidateUid && prevApp.email.trim()) {
            try {
              const profileSnap = await getDocs(
                query(
                  collection(db, 'candidateProfiles'),
                  where('email', '==', prevApp.email.trim().toLowerCase()),
                  limit(1),
                ),
              );
              const firstProfile = profileSnap.docs[0];
              if (firstProfile) {
                targetCandidateUid = firstProfile.id;
              }
            } catch {
              // ignore fallback lookup errors
            }
          }

          if (targetCandidateUid) {
            const msgId = createSafeId('msg');
            const prevLabel = APPLICATION_STATUS_LABELS[prevApp.status] || prevApp.status;
            const nextLabel = APPLICATION_STATUS_LABELS[patch.status] || patch.status;
            const bodyText =
              `Status lamaran Anda untuk posisi ${prevApp.jobTitle} (${prevApp.applicationNumber}) ` +
              `telah diperbarui dari "${prevLabel}" menjadi "${nextLabel}".`;

            try {
              await setDoc(doc(db, 'applicationMessages', msgId), {
                applicationId: id,
                candidateUid: targetCandidateUid,
                ...(prevApp.companyId ? { companyId: prevApp.companyId } : {}),
                senderRole: 'admin',
                senderName: 'Pembaruan Status Lamaran',
                body: bodyText.slice(0, 1200),
                isRead: false,
                createdAt: serverTimestamp(),
              });
              notifiedCandidate = true;
            } catch (notifErr) {
              console.warn('Gagal mengirim notifikasi status lamaran:', notifErr);
            }
          }
        }

        await loadApplications(isAdmin);
        if (isStatusChange && patch.status) {
          const nextLabel = APPLICATION_STATUS_LABELS[patch.status] || patch.status;
          showToast(
            notifiedCandidate
              ? `Status lamaran disimpan (${nextLabel}) & masuk notifikasi pelamar.`
              : `Status lamaran disimpan menjadi "${nextLabel}".`,
          );
        } else {
          showToast('Data kandidat berhasil diperbarui.');
        }
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [applications, canWriteCms, isAdmin, loadApplications, showToast],
  );

  const handleDeleteApplication = useCallback(
    async (id: string) => {
      if (!canWriteCms) return;
      const docPath = `jobApplications/${id}`;
      try {
        await deleteDoc(doc(db, 'jobApplications', id));
        await loadApplications(isAdmin);
        showToast('Data lamaran berhasil dihapus.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadApplications, showToast],
  );

  const handleSaveRequisition = useCallback(
    async (data: JobRequisitionFormInput, existingId?: string) => {
      if (!canWriteCms) return;
      const docId = existingId || createSafeId('req');
      const docPath = `jobRequisitions/${docId}`;
      const payload = {
        code: data.code.trim().toUpperCase(),
        title: data.title.trim(),
        division: data.division.trim(),
        subUnit: data.subUnit.trim(),
        picName: data.picName.trim(),
        source: data.source.trim(),
        targetHeadcount: data.targetHeadcount,
        fulfilledCount: data.fulfilledCount,
        status: data.status,
        year: data.year,
        month: data.month,
        deadline: data.deadline,
        notes: data.notes.trim(),
      };
      try {
        if (existingId) {
          await updateDoc(doc(db, 'jobRequisitions', existingId), {
            ...payload,
            updatedAt: serverTimestamp(),
          });
          showToast('Kebutuhan rekrutmen diperbarui.');
        } else {
          await setDoc(doc(db, 'jobRequisitions', docId), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          showToast('Kebutuhan rekrutmen baru ditambahkan.');
        }
        await loadRequisitions(isAdmin);
      } catch (error) {
        handleFirestoreError(
          error,
          existingId ? OperationType.UPDATE : OperationType.CREATE,
          docPath,
        );
      }
    },
    [canWriteCms, isAdmin, loadRequisitions, showToast],
  );

  const handleDeleteRequisition = useCallback(
    async (id: string) => {
      if (!canWriteCms) return;
      const docPath = `jobRequisitions/${id}`;
      try {
        await deleteDoc(doc(db, 'jobRequisitions', id));
        await loadRequisitions(isAdmin);
        showToast('Kebutuhan rekrutmen dihapus.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadRequisitions, showToast],
  );

  const handleSaveMeeting = useCallback(
    async (data: InterviewMeetingFormInput, existingId?: string) => {
      if (!canWriteCms) return;
      const docId = existingId || createSafeId('mtg');
      const docPath = `interviews/${docId}`;
      const matchedApp = data.applicationId
        ? applications.find((a) => a.id === data.applicationId)
        : undefined;
      const resolvedCandidateUid = data.candidateUid ?? matchedApp?.candidateUid ?? '';
      const payload = {
        applicationId: data.applicationId.trim(),
        candidateName: data.candidateName.trim(),
        jobTitle: data.jobTitle.trim(),
        title: data.title.trim(),
        scheduledAt: data.scheduledAt.trim(),
        mode: data.mode,
        meetingLinkOrLocation: data.meetingLinkOrLocation.trim(),
        participants: data.participants.trim(),
        status: data.status,
        notes: data.notes.trim(),
        candidateUid: resolvedCandidateUid,
      };
      try {
        if (existingId) {
          await updateDoc(doc(db, 'interviews', existingId), {
            ...payload,
            updatedAt: serverTimestamp(),
          });
          showToast('Jadwal meeting/interview diperbarui.');
        } else {
          await setDoc(doc(db, 'interviews', docId), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          showToast('Jadwal meeting/interview berhasil dibuat.');
        }
        await loadMeetings(isAdmin);
      } catch (error) {
        handleFirestoreError(
          error,
          existingId ? OperationType.UPDATE : OperationType.CREATE,
          docPath,
        );
      }
    },
    [canWriteCms, isAdmin, applications, loadMeetings, showToast],
  );

  const handleUpdateMeetingStatus = useCallback(
    async (id: string, status: MeetingStatus) => {
      if (!canWriteCms) return;
      const docPath = `interviews/${id}`;
      try {
        await updateDoc(doc(db, 'interviews', id), {
          status,
          updatedAt: serverTimestamp(),
        });
        await loadMeetings(isAdmin);
        showToast('Status jadwal interview diperbarui.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadMeetings, showToast],
  );

  const handleDeleteMeeting = useCallback(
    async (id: string) => {
      if (!canWriteCms) return;
      const docPath = `interviews/${id}`;
      try {
        await deleteDoc(doc(db, 'interviews', id));
        await loadMeetings(isAdmin);
        showToast('Jadwal meeting dihapus.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadMeetings, showToast],
  );

  const handleSaveArticle = useCallback(
    async (data: CareerArticleFormInput, existingId?: string) => {
      if (!canWriteCms) return;
      const docId = existingId || createSafeId('art');
      const docPath = `careerArticles/${docId}`;
      const payload = {
        title: data.title.trim(),
        slug: data.slug.trim(),
        category: data.category,
        excerpt: data.excerpt.trim(),
        content: data.content.trim(),
        author: data.author.trim(),
        coverImageUrl: data.coverImageUrl.trim(),
        publishedDate: data.publishedDate,
        isPublished: data.isPublished,
      };
      try {
        if (existingId) {
          await updateDoc(doc(db, 'careerArticles', existingId), {
            ...payload,
            updatedAt: serverTimestamp(),
          });
          showToast('Artikel karier berhasil diperbarui.');
        } else {
          await setDoc(doc(db, 'careerArticles', docId), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          showToast('Artikel karier baru berhasil diterbitkan.');
        }
        await loadArticles(isAdmin);
      } catch (error) {
        handleFirestoreError(
          error,
          existingId ? OperationType.UPDATE : OperationType.CREATE,
          docPath,
        );
      }
    },
    [canWriteCms, isAdmin, loadArticles, showToast],
  );

  const handleToggleArticlePublish = useCallback(
    async (article: CareerArticleRecord) => {
      if (!canWriteCms) return;
      const docPath = `careerArticles/${article.id}`;
      try {
        await updateDoc(doc(db, 'careerArticles', article.id), {
          isPublished: !article.isPublished,
          updatedAt: serverTimestamp(),
        });
        await loadArticles(isAdmin);
        showToast(
          !article.isPublished
            ? 'Artikel ditayangkan ke website publik.'
            : 'Artikel dikembalikan ke draft.',
        );
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadArticles, showToast],
  );

  const handleDeleteArticle = useCallback(
    async (id: string) => {
      if (!canWriteCms) return;
      const docPath = `careerArticles/${id}`;
      try {
        await deleteDoc(doc(db, 'careerArticles', id));
        await loadArticles(isAdmin);
        showToast('Artikel berhasil dihapus.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadArticles, showToast],
  );

  const handleSaveAppSettings = useCallback(
    async (data: Omit<AppSettingsRecord, 'updatedAt'>) => {
      if (adminRole !== 'super_admin') return;
      const docPath = 'appSettings/public';
      try {
        await setDoc(doc(db, 'appSettings', 'public'), {
          appName: data.appName.trim(),
          appUrl: data.appUrl.trim(),
          timezone: data.timezone,
          defaultWhatsapp: data.defaultWhatsapp.trim(),
          defaultEmail: data.defaultEmail.trim(),
          updatedAt: serverTimestamp(),
        });
        await loadAppSettings();
        showToast('Pengaturan aplikasi berhasil disimpan.');
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, docPath);
      }
    },
    [adminRole, loadAppSettings, showToast],
  );

  // --- Phase 2 Handlers: Turnover, Psychotests, Custom Forms, Batch Import ---
  const handleSaveTurnover = useCallback(
    async (data: TurnoverFormInput, existingId?: string) => {
      if (!canWriteCms) return;
      const docId = existingId || createSafeId('tnv');
      const docPath = `turnoverRecords/${docId}`;
      const payload = {
        year: data.year,
        month: data.month,
        division: data.division.trim(),
        headcountStart: data.headcountStart,
        newHires: data.newHires,
        resignations: data.resignations,
        headcountEnd: data.headcountEnd,
        voluntaryCount: data.voluntaryCount,
        involuntaryCount: data.involuntaryCount,
        topReason: data.topReason.trim(),
        notes: data.notes.trim(),
      };
      try {
        if (existingId) {
          await updateDoc(doc(db, 'turnoverRecords', existingId), {
            ...payload,
            updatedAt: serverTimestamp(),
          });
          showToast('Catatan turnover diperbarui.');
        } else {
          await setDoc(doc(db, 'turnoverRecords', docId), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          showToast('Catatan turnover baru disimpan.');
        }
        await loadTurnover(isAdmin);
      } catch (error) {
        handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadTurnover, showToast],
  );

  const handleDeleteTurnover = useCallback(
    async (id: string) => {
      if (!canWriteCms) return;
      const docPath = `turnoverRecords/${id}`;
      try {
        await deleteDoc(doc(db, 'turnoverRecords', id));
        await loadTurnover(isAdmin);
        showToast('Catatan turnover dihapus.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadTurnover, showToast],
  );

  const handleSavePsychotest = useCallback(
    async (data: PsychotestFormInput, existingId?: string) => {
      if (!canWriteCms) return;
      const docId = existingId || createSafeId('tst');
      const docPath = `psychotests/${docId}`;
      const payload = {
        title: data.title.trim(),
        category: data.category,
        description: data.description.trim(),
        durationMinutes: data.durationMinutes,
        passingScore: data.passingScore,
        questionsJson: JSON.stringify(data.questions),
        questionCount: data.questions.length,
        isActive: data.isActive,
      };
      try {
        if (existingId) {
          await updateDoc(doc(db, 'psychotests', existingId), {
            ...payload,
            updatedAt: serverTimestamp(),
          });
          showToast('Paket psikotes diperbarui.');
        } else {
          await setDoc(doc(db, 'psychotests', docId), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          showToast('Paket psikotes baru dibuat.');
        }
        await loadPsychotests(isAdmin);
      } catch (error) {
        handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadPsychotests, showToast],
  );

  const handleTogglePsychotestActive = useCallback(
    async (test: PsychotestRecord) => {
      if (!canWriteCms) return;
      const docPath = `psychotests/${test.id}`;
      try {
        await updateDoc(doc(db, 'psychotests', test.id), {
          isActive: !test.isActive,
          updatedAt: serverTimestamp(),
        });
        await loadPsychotests(isAdmin);
        showToast(test.isActive ? 'Paket test dinonaktifkan.' : 'Paket test diaktifkan.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadPsychotests, showToast],
  );

  const handleDeletePsychotest = useCallback(
    async (id: string) => {
      if (!canWriteCms) return;
      const docPath = `psychotests/${id}`;
      try {
        await deleteDoc(doc(db, 'psychotests', id));
        await loadPsychotests(isAdmin);
        showToast('Paket test dihapus.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadPsychotests, showToast],
  );

  const handleSubmitTestResult = useCallback(
    async (payload: {
      testId: string;
      testTitle: string;
      candidateName: string;
      candidateEmail: string;
      applicationNumber: string;
      answersJson: string;
      autoScore: number;
      maxScore: number;
      passed: boolean;
      durationSeconds: number;
    }) => {
      const subId = createSafeId('tsub');
      const docPath = `testSubmissions/${subId}`;
      try {
        await setDoc(doc(db, 'testSubmissions', subId), {
          ...payload,
          candidateUid: user ? user.uid : '',
          reviewerNotes: '',
          createdAt: serverTimestamp(),
        });
        if (isAdmin) await loadTestSubmissions(true);
        if (user) await loadCandidateData(user);
        showToast('Hasil psikotes berhasil disimpan.');
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, docPath);
        throw error;
      }
    },
    [user, isAdmin, loadTestSubmissions, loadCandidateData, showToast],
  );

  const handleUpdateTestSubmissionNotes = useCallback(
    async (id: string, reviewerNotes: string) => {
      if (!canWriteCms) return;
      const docPath = `testSubmissions/${id}`;
      try {
        await updateDoc(doc(db, 'testSubmissions', id), { reviewerNotes });
        await loadTestSubmissions(isAdmin);
        showToast('Catatan reviewer disimpan.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadTestSubmissions, showToast],
  );

  const handleDeleteTestSubmission = useCallback(
    async (id: string) => {
      if (!canWriteCms) return;
      const docPath = `testSubmissions/${id}`;
      try {
        await deleteDoc(doc(db, 'testSubmissions', id));
        await loadTestSubmissions(isAdmin);
        showToast('Hasil peserta dihapus.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadTestSubmissions, showToast],
  );

  const handleSaveCustomForm = useCallback(
    async (data: CustomFormInput, existingId?: string) => {
      if (!canWriteCms) return;
      const docId = existingId || createSafeId('frm');
      const docPath = `customForms/${docId}`;
      const payload = {
        title: data.title.trim(),
        description: data.description.trim(),
        category: data.category,
        fieldsJson: JSON.stringify(data.fields),
        fieldCount: data.fields.length,
        isActive: data.isActive,
      };
      try {
        if (existingId) {
          await updateDoc(doc(db, 'customForms', existingId), {
            ...payload,
            updatedAt: serverTimestamp(),
          });
          showToast('Formulir custom diperbarui.');
        } else {
          await setDoc(doc(db, 'customForms', docId), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
          showToast('Formulir custom baru dibuat.');
        }
        await loadCustomForms(isAdmin);
      } catch (error) {
        handleFirestoreError(error, existingId ? OperationType.UPDATE : OperationType.CREATE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadCustomForms, showToast],
  );

  const handleToggleCustomFormActive = useCallback(
    async (form: CustomFormRecord) => {
      if (!canWriteCms) return;
      const docPath = `customForms/${form.id}`;
      try {
        await updateDoc(doc(db, 'customForms', form.id), {
          isActive: !form.isActive,
          updatedAt: serverTimestamp(),
        });
        await loadCustomForms(isAdmin);
        showToast(form.isActive ? 'Formulir ditutup.' : 'Formulir dibuka kembali.');
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadCustomForms, showToast],
  );

  const handleDeleteCustomForm = useCallback(
    async (id: string) => {
      if (!canWriteCms) return;
      const docPath = `customForms/${id}`;
      try {
        await deleteDoc(doc(db, 'customForms', id));
        await loadCustomForms(isAdmin);
        showToast('Formulir dihapus.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadCustomForms, showToast],
  );

  const handleSubmitCustomForm = useCallback(
    async (payload: {
      formId: string;
      formTitle: string;
      respondentName: string;
      respondentEmail: string;
      answersJson: string;
    }) => {
      const subId = createSafeId('fsub');
      const docPath = `customFormSubmissions/${subId}`;
      try {
        await setDoc(doc(db, 'customFormSubmissions', subId), {
          ...payload,
          createdAt: serverTimestamp(),
        });
        if (isAdmin) await loadCustomFormSubmissions(true);
        showToast('Respons formulir berhasil terkirim.');
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, docPath);
        throw error;
      }
    },
    [isAdmin, loadCustomFormSubmissions, showToast],
  );

  const handleDeleteCustomFormSubmission = useCallback(
    async (id: string) => {
      if (!canWriteCms) return;
      const docPath = `customFormSubmissions/${id}`;
      try {
        await deleteDoc(doc(db, 'customFormSubmissions', id));
        await loadCustomFormSubmissions(isAdmin);
        showToast('Respons formulir dihapus.');
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, docPath);
      }
    },
    [canWriteCms, isAdmin, loadCustomFormSubmissions, showToast],
  );

  const handleImportJobs = useCallback(
    async (items: JobVacancyFormInput[]): Promise<number> => {
      if (!user || !canWriteCms || items.length === 0) return 0;
      const colPath = 'jobVacancies';
      const batch = writeBatch(db);
      items.slice(0, 50).forEach((data) => {
        const ref = doc(db, colPath, createSafeId('job'));
        batch.set(ref, {
          ownerId: user.uid,
          title: data.title.trim(),
          companyName: data.companyName.trim(),
          category: data.category,
          employmentType: data.employmentType,
          workMode: data.workMode,
          location: data.location.trim(),
          salaryRange: data.salaryRange.trim(),
          deadline: data.deadline,
          summary: data.summary.trim(),
          requirements: data.requirements.trim(),
          applyUrl: data.applyUrl.trim(),
          applyEmail: data.applyEmail.trim(),
          applyWhatsapp: data.applyWhatsapp.trim(),
          status: data.status,
          isPublished: data.isPublished,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      try {
        await batch.commit();
        await loadJobs(user, isAdmin);
        return Math.min(items.length, 50);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, colPath);
        throw error;
      }
    },
    [user, canWriteCms, isAdmin, loadJobs],
  );

  const handleImportApplications = useCallback(
    async (items: JobApplicationFormInput[]): Promise<number> => {
      if (!canWriteCms || items.length === 0) return 0;
      const colPath = 'jobApplications';
      const batch = writeBatch(db);
      items.slice(0, 50).forEach((input) => {
        const ref = doc(db, colPath, createSafeId('app'));
        batch.set(ref, {
          applicationNumber: generateApplicationNumber(),
          jobId: input.jobId.trim(),
          jobTitle: input.jobTitle.trim(),
          companyName: input.companyName.trim(),
          fullName: input.fullName.trim(),
          email: input.email.trim(),
          phone: input.phone.trim(),
          city: input.city.trim(),
          educationLevel: input.educationLevel,
          institution: input.institution.trim(),
          major: input.major.trim(),
          graduationYear: input.graduationYear.trim(),
          gpa: input.gpa.trim(),
          experienceYears: Math.max(0, Math.min(50, Math.trunc(input.experienceYears || 0))),
          skills: input.skills.trim(),
          cvUrl: input.cvUrl.trim(),
          portfolioUrl: input.portfolioUrl.trim(),
          coverNote: input.coverNote.trim(),
          source: input.source,
          status: 'baru',
          score: 0,
          isFavorite: false,
          notes: '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      try {
        await batch.commit();
        await loadApplications(isAdmin);
        return Math.min(items.length, 50);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, colPath);
        throw error;
      }
    },
    [canWriteCms, isAdmin, loadApplications],
  );

  const handleImportRequisitions = useCallback(
    async (items: JobRequisitionFormInput[]): Promise<number> => {
      if (!canWriteCms || items.length === 0) return 0;
      const colPath = 'jobRequisitions';
      const batch = writeBatch(db);
      items.slice(0, 50).forEach((data) => {
        const ref = doc(db, colPath, createSafeId('req'));
        batch.set(ref, {
          code: data.code.trim().toUpperCase(),
          title: data.title.trim(),
          division: data.division.trim(),
          subUnit: data.subUnit.trim(),
          picName: data.picName.trim(),
          source: data.source.trim(),
          targetHeadcount: data.targetHeadcount,
          fulfilledCount: data.fulfilledCount,
          status: data.status,
          year: data.year,
          month: data.month,
          deadline: data.deadline,
          notes: data.notes.trim(),
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      try {
        await batch.commit();
        await loadRequisitions(isAdmin);
        return Math.min(items.length, 50);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, colPath);
        throw error;
      }
    },
    [canWriteCms, isAdmin, loadRequisitions],
  );

  const handlePreviewTest = useCallback((test: PsychotestRecord) => {
    setPublicTest(test);
    setActiveResourceId(test.id);
    window.location.hash = `test/${test.id}`;
    setRoute('test');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const handlePreviewForm = useCallback((form: CustomFormRecord) => {
    setPublicForm(form);
    setActiveResourceId(form.id);
    window.location.hash = `form/${form.id}`;
    setRoute('form');
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  // -------------------------------------------------------------------------
  // MULTI-TENANT EMPLOYER / PERUSAHAAN HANDLERS
  // -------------------------------------------------------------------------
  const createCompanyBundle = useCallback(
    async (
      targetUser: User,
      input: { companyName: string; fullName: string; phone: string },
    ) => {
      const companyId = createSafeId('comp');
      const memberId = createSafeId('mem');
      const accountCode = String(Math.floor(10000000 + Math.random() * 89999999));
      const cleanEmail = (targetUser.email || '').trim().toLowerCase();
      const cleanName = input.fullName.trim();
      const cleanCompany = input.companyName.trim();

      const batch = writeBatch(db);
      batch.set(doc(db, 'companies', companyId), {
        ownerUid: targetUser.uid,
        name: cleanCompany,
        accountCode,
        regNumber: '',
        logoUrl: '',
        bannerUrl: '',
        industry: '',
        specialization: '',
        size: '',
        hqLocation: '',
        website: '',
        tagline: '',
        description: '',
        mission: '',
        highlights: '',
        awards: '',
        culture: '',
        benefits: '',
        galleryUrlsJson: '[]',
        status: isAdmin ? 'active' : 'pending',
        jobQuotaLimit: DEFAULT_COMPANY_JOB_QUOTA,
        verificationNote: '',
        verifiedBy: isAdmin ? (targetUser.email ?? '') : '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'companyBilling', companyId), {
        companyId,
        npwp: '',
        companyAddress: '',
        billingAddress: '',
        billingEmail: cleanEmail,
        primaryContactName: cleanName,
        primaryContactEmail: cleanEmail,
        primaryContactPhone: input.phone.trim(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'employerUsers', targetUser.uid), {
        uid: targetUser.uid,
        companyId,
        email: cleanEmail,
        displayName: cleanName,
        role: 'admin',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      batch.set(doc(db, 'companyMembers', memberId), {
        companyId,
        uid: targetUser.uid,
        email: cleanEmail,
        displayName: cleanName,
        role: 'admin',
        isPrimaryContact: true,
        canPostJobs: true,
        canAccessAllJobs: true,
        canViewReports: true,
        canTalentSearch: true,
        status: 'active',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await batch.commit();
      await loadEmployerData(targetUser);
      if (isAdmin) {
        await loadAdminCompaniesData(true);
      }
    },
    [isAdmin, loadEmployerData, loadAdminCompaniesData],
  );

  const handleEmployerRegister = useCallback(
    async (input: {
      companyName: string;
      fullName: string;
      email: string;
      phone: string;
      password: string;
    }) => {
      const cred = await createUserWithEmailAndPassword(auth, input.email, input.password);
      await updateProfile(cred.user, { displayName: input.fullName }).catch(() => undefined);
      await createCompanyBundle(cred.user, {
        companyName: input.companyName,
        fullName: input.fullName,
        phone: input.phone,
      });
      try {
        await sendEmailVerification(cred.user);
        showToast('Akun perusahaan terdaftar! Cek email Anda untuk tautan verifikasi.');
      } catch {
        showToast('Akun perusahaan terdaftar! Silakan kirim ulang email verifikasi dari banner.');
      }
    },
    [createCompanyBundle, showToast],
  );

  const handleEmployerLogin = useCallback(
    async (email: string, password: string) => {
      const cred = await signInWithEmailAndPassword(auth, email, password);
      await cred.user.getIdToken(true).catch(() => undefined);
      await loadEmployerData(cred.user);
      showToast('Berhasil masuk ke Portal Karierku Perusahaan.');
    },
    [loadEmployerData, showToast],
  );

  const handleCreateCompanyForExistingUser = useCallback(
    async (input: { companyName: string; fullName: string; phone: string }) => {
      if (!user) throw new Error('Silakan masuk terlebih dahulu.');
      await createCompanyBundle(user, input);
      showToast('Profil perusahaan berhasil diaktifkan!');
    },
    [user, createCompanyBundle, showToast],
  );

  const syncJobsLogoForCompany = useCallback(async (companyId: string, logoUrl: string) => {
    const qSnap = await getDocs(
      query(collection(db, 'jobVacancies'), where('companyId', '==', companyId), limit(100)),
    );
    if (qSnap.empty) return;
    const batch = writeBatch(db);
    qSnap.forEach((docSnap) => {
      batch.update(docSnap.ref, {
        companyLogoUrl: logoUrl,
        updatedAt: serverTimestamp(),
      });
    });
    await batch.commit();
  }, []);

  const ensureEmployerWriteReady = useCallback(
    async (requireAdminRole: boolean): Promise<{ tokenEmailVerified: boolean }> => {
      if (!user || !employerCompany) {
        throw new Error('Akun perusahaan belum siap. Silakan masuk ulang ke Portal Perusahaan.');
      }
      let tokenResult = await user.getIdTokenResult().catch(() => null);
      if (!tokenResult?.claims?.email_verified && !isAdmin) {
        tokenResult = await user.getIdTokenResult(true).catch(() => null);
      }
      const tokenEmailVerified = Boolean(tokenResult?.claims?.email_verified);
      if (!tokenEmailVerified && !isAdmin) {
        throw new Error(
          `Email akun perusahaan (${user.email ?? ''}) belum terverifikasi di token keamanan Firebase. Klik tautan verifikasi pada email Anda, tekan "Sudah Verifikasi" pada banner kuning, atau keluar lalu masuk ulang.`,
        );
      }
      if (!isAdmin) {
        const role = employerUser?.role;
        const allowed = requireAdminRole
          ? role === 'admin'
          : role === 'admin' || role === 'recruiter';
        if (!allowed) {
          throw new Error(
            `Peran akun perusahaan Anda saat ini (${role ?? 'tidak terdaftar'}) tidak memiliki izin untuk aksi ini. Dibutuhkan peran ${requireAdminRole ? 'Admin' : 'Admin/Rekruter'}.`,
          );
        }
      }
      return { tokenEmailVerified };
    },
    [user, employerCompany, employerUser, isAdmin],
  );

  const rethrowEmployerWriteError = useCallback(
    (err: unknown, actionLabel: string, tokenEmailVerified: boolean, extra?: Record<string, unknown>): never => {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code === 'permission-denied') {
        const diag = {
          action: actionLabel,
          code,
          email: user?.email ?? null,
          emailVerifiedState: user?.emailVerified ?? false,
          emailVerifiedToken: tokenEmailVerified,
          isAdmin,
          adminRole,
          employerRole: employerUser?.role ?? null,
          employerCompanyId: employerUser?.companyId ?? null,
          companyId: employerCompany?.id ?? null,
          companyStatus: employerCompany?.status ?? null,
          companyOwnerMatch: employerCompany ? employerCompany.ownerUid === user?.uid : null,
          ...extra,
        };
        console.error(`Employer write permission-denied (${actionLabel}):`, diag);
        throw new Error(
          `Akses ditolak Firestore saat ${actionLabel} (verified=${String(tokenEmailVerified)}, role=${employerUser?.role ?? 'none'}, isAdmin=${String(isAdmin)}, compMatch=${String(employerUser?.companyId === employerCompany?.id)}, ownerMatch=${String(employerCompany?.ownerUid === user?.uid)}). Silakan refresh halaman atau kirim screenshot pesan ini.`,
        );
      }
      throw err instanceof Error ? err : new Error(`Gagal ${actionLabel}.`);
    },
    [user, isAdmin, adminRole, employerUser, employerCompany],
  );

  const handleSaveEmployerCompany = useCallback(
    async (input: CompanyFormInput, syncJobsLogo = false) => {
      if (!user || !employerCompany) throw new Error('Akun perusahaan belum siap.');
      const { tokenEmailVerified } = await ensureEmployerWriteReady(true);
      try {
        await updateDoc(doc(db, 'companies', employerCompany.id), {
          name: input.name.trim(),
          regNumber: input.regNumber.trim(),
          logoUrl: input.logoUrl,
          bannerUrl: input.bannerUrl,
          industry: input.industry,
          specialization: input.specialization.trim(),
          size: input.size,
          hqLocation: input.hqLocation.trim(),
          website: input.website.trim(),
          tagline: input.tagline.trim(),
          description: input.description.trim(),
          mission: input.mission.trim(),
          highlights: input.highlights.trim(),
          awards: input.awards.trim(),
          culture: input.culture.trim(),
          benefits: input.benefits.trim(),
          galleryUrlsJson: input.galleryUrlsJson || '[]',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        rethrowEmployerWriteError(err, 'menyimpan profil perusahaan', tokenEmailVerified, {
          logoLen: input.logoUrl.length,
          bannerLen: input.bannerUrl.length,
          website: input.website.trim(),
        });
      }
      if (syncJobsLogo && input.logoUrl !== employerCompany.logoUrl) {
        try {
          await syncJobsLogoForCompany(employerCompany.id, input.logoUrl);
          await loadJobs(user, isAdmin);
        } catch (err) {
          rethrowEmployerWriteError(err, 'menyinkronkan logo ke lowongan', tokenEmailVerified);
        }
      }
      await loadEmployerData(user);
    },
    [
      user,
      employerCompany,
      isAdmin,
      ensureEmployerWriteReady,
      rethrowEmployerWriteError,
      syncJobsLogoForCompany,
      loadJobs,
      loadEmployerData,
    ],
  );

  const handleApplyDefaultCompanyLogo = useCallback(
    async (logoUrl: string) => {
      if (!user || !employerCompany) return;
      const { tokenEmailVerified } = await ensureEmployerWriteReady(true);
      try {
        await updateDoc(doc(db, 'companies', employerCompany.id), {
          logoUrl,
          updatedAt: serverTimestamp(),
        });
        await syncJobsLogoForCompany(employerCompany.id, logoUrl);
      } catch (err) {
        rethrowEmployerWriteError(err, 'menerapkan logo utama', tokenEmailVerified, {
          logoLen: logoUrl.length,
        });
      }
      await loadJobs(user, isAdmin);
      await loadEmployerData(user);
      showToast('Logo utama disinkronkan ke seluruh lowongan perusahaan Anda.');
    },
    [
      user,
      employerCompany,
      isAdmin,
      ensureEmployerWriteReady,
      rethrowEmployerWriteError,
      syncJobsLogoForCompany,
      loadJobs,
      loadEmployerData,
      showToast,
    ],
  );

  const handleSaveEmployerBilling = useCallback(
    async (input: CompanyBillingInput) => {
      if (!user || !employerCompany) throw new Error('Akun perusahaan belum siap.');
      const { tokenEmailVerified } = await ensureEmployerWriteReady(true);
      try {
        await setDoc(doc(db, 'companyBilling', employerCompany.id), {
          companyId: employerCompany.id,
          npwp: input.npwp.trim(),
          companyAddress: input.companyAddress.trim(),
          billingAddress: input.billingAddress.trim(),
          billingEmail: input.billingEmail.trim().toLowerCase(),
          primaryContactName: input.primaryContactName.trim(),
          primaryContactEmail: input.primaryContactEmail.trim().toLowerCase(),
          primaryContactPhone: input.primaryContactPhone.trim(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        rethrowEmployerWriteError(err, 'menyimpan pengaturan penagihan', tokenEmailVerified);
      }
      await loadEmployerData(user);
    },
    [user, employerCompany, ensureEmployerWriteReady, rethrowEmployerWriteError, loadEmployerData],
  );

  const handleSaveEmployerPersonalName = useCallback(
    async (displayName: string) => {
      if (!user || !employerUser) return;
      const { tokenEmailVerified } = await ensureEmployerWriteReady(true);
      try {
        await updateDoc(doc(db, 'employerUsers', user.uid), {
          displayName,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        rethrowEmployerWriteError(err, 'menyimpan nama pribadi', tokenEmailVerified);
      }
      await loadEmployerData(user);
    },
    [user, employerUser, ensureEmployerWriteReady, rethrowEmployerWriteError, loadEmployerData],
  );

  const handleSaveEmployerMember = useCallback(
    async (input: CompanyMemberInput, existingId?: string) => {
      if (!user || !employerCompany) return;
      const { tokenEmailVerified } = await ensureEmployerWriteReady(true);
      const memberId = existingId || createSafeId('mem');
      try {
        if (existingId) {
          await updateDoc(doc(db, 'companyMembers', existingId), {
            email: input.email.trim().toLowerCase(),
            displayName: input.displayName.trim(),
            role: input.role,
            isPrimaryContact: input.isPrimaryContact,
            canPostJobs: input.canPostJobs,
            canAccessAllJobs: input.canAccessAllJobs,
            canViewReports: input.canViewReports,
            canTalentSearch: input.canTalentSearch,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'companyMembers', memberId), {
            companyId: employerCompany.id,
            uid: '',
            email: input.email.trim().toLowerCase(),
            displayName: input.displayName.trim(),
            role: input.role,
            isPrimaryContact: input.isPrimaryContact,
            canPostJobs: input.canPostJobs,
            canAccessAllJobs: input.canAccessAllJobs,
            canViewReports: input.canViewReports,
            canTalentSearch: input.canTalentSearch,
            status: 'invited',
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        rethrowEmployerWriteError(err, 'menyimpan anggota tim', tokenEmailVerified);
      }
      await loadEmployerData(user);
      showToast('Data anggota tim berhasil disimpan.');
    },
    [
      user,
      employerCompany,
      ensureEmployerWriteReady,
      rethrowEmployerWriteError,
      loadEmployerData,
      showToast,
    ],
  );

  const handleDeleteEmployerMember = useCallback(
    async (id: string) => {
      if (!user) return;
      const { tokenEmailVerified } = await ensureEmployerWriteReady(true);
      try {
        await deleteDoc(doc(db, 'companyMembers', id));
      } catch (err) {
        rethrowEmployerWriteError(err, 'menghapus anggota tim', tokenEmailVerified);
      }
      await loadEmployerData(user);
      showToast('Anggota tim dihapus.');
    },
    [user, ensureEmployerWriteReady, rethrowEmployerWriteError, loadEmployerData, showToast],
  );

  const handleSaveEmployerBrand = useCallback(
    async (input: CompanyBrandInput, existingId?: string) => {
      if (!user || !employerCompany) return;
      const { tokenEmailVerified } = await ensureEmployerWriteReady(true);
      const brandId = existingId || createSafeId('brd');
      try {
        if (existingId) {
          await updateDoc(doc(db, 'companyBrands', existingId), {
            name: input.name.trim(),
            code: input.code.trim(),
            logoUrl: input.logoUrl,
            coverImageUrl: input.coverImageUrl,
            isDefault: input.isDefault,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'companyBrands', brandId), {
            companyId: employerCompany.id,
            name: input.name.trim(),
            code: input.code.trim(),
            logoUrl: input.logoUrl,
            coverImageUrl: input.coverImageUrl,
            isDefault: input.isDefault,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        rethrowEmployerWriteError(err, 'menyimpan merk & logo', tokenEmailVerified, {
          logoLen: input.logoUrl.length,
          coverLen: input.coverImageUrl.length,
        });
      }
      await loadEmployerData(user);
      showToast('Kartu logo & merk tersimpan.');
    },
    [
      user,
      employerCompany,
      ensureEmployerWriteReady,
      rethrowEmployerWriteError,
      loadEmployerData,
      showToast,
    ],
  );

  const handleDeleteEmployerBrand = useCallback(
    async (id: string) => {
      if (!user) return;
      const { tokenEmailVerified } = await ensureEmployerWriteReady(true);
      try {
        await deleteDoc(doc(db, 'companyBrands', id));
      } catch (err) {
        rethrowEmployerWriteError(err, 'menghapus merk', tokenEmailVerified);
      }
      await loadEmployerData(user);
      showToast('Merk dihapus.');
    },
    [user, ensureEmployerWriteReady, rethrowEmployerWriteError, loadEmployerData, showToast],
  );

  const handleEmployerSaveJob = useCallback(
    async (data: JobVacancyFormInput, existingId?: string) => {
      if (!user || !employerCompany) throw new Error('Silakan masuk sebagai perusahaan.');

      // Pastikan klaim token JWT (bukan hanya state lokal) sudah email_verified
      let tokenResult = await user.getIdTokenResult().catch(() => null);
      if (!tokenResult?.claims?.email_verified && !isAdmin) {
        tokenResult = await user.getIdTokenResult(true).catch(() => null);
      }
      const tokenEmailVerified = Boolean(tokenResult?.claims?.email_verified);
      if (!tokenEmailVerified && !isAdmin) {
        throw new Error(
          `Token verifikasi email perusahaan (${user.email ?? ''}) belum aktif. Silakan klik tautan verifikasi pada email Anda, tekan "Sudah Verifikasi", atau keluar lalu masuk ulang.`,
        );
      }

      if (!isAdmin && (!employerUser || (employerUser.role !== 'admin' && employerUser.role !== 'recruiter'))) {
        throw new Error(
          `Peran akun perusahaan Anda saat ini (${employerUser?.role ?? 'tidak terdaftar'}) tidak memiliki izin untuk memposting lowongan. Gunakan akun Admin/Rekruter perusahaan.`,
        );
      }

      if (!isAdmin) {
        if (employerCompany.status !== 'active' && (!existingId || data.status !== 'draft')) {
          throw new Error(
            employerCompany.status === 'pending'
              ? 'Akun perusahaan Anda masih menunggu verifikasi oleh tim Karierku sebelum dapat memposting lowongan. Hubungi kami melalui menu Hubungi Kami untuk percepatan verifikasi.'
              : 'Akun perusahaan Anda sedang ditangguhkan oleh tim Karierku. Silakan hubungi Admin Karierku melalui menu Hubungi Kami.',
          );
        }
        if (data.status !== 'draft') {
          const quotaLimit = getCompanyQuotaLimit(employerCompany);
          const usedWithoutCurrent = countQuotaUsedJobs(
            employerJobs.filter((j) => j.id !== existingId),
          );
          if (usedWithoutCurrent >= quotaLimit) {
            throw new Error(
              `Kuota posting lowongan aktif perusahaan Anda telah habis (${usedWithoutCurrent}/${quotaLimit}). Ajukan penambahan kuota melalui tombol "Ajukan Tambah Limit/Kuota".`,
            );
          }
        }
      }

      const docId = existingId || createSafeId('job');
      const logoUrl = (data.companyLogoUrl || employerCompany.logoUrl || '').trim();
      const applyUrl = (data.applyUrl || '').trim();
      const applyEmail = (data.applyEmail || '').trim();
      const applyWhatsapp = (data.applyWhatsapp || '').trim();
      const deadline = (data.deadline || '').trim();

      const existingJob = existingId ? employerJobs.find((j) => j.id === existingId) : undefined;
      if (existingJob && isJobExpiredBySystem(existingJob) && data.status === 'aktif') {
        throw new Error(
          'Lowongan ini sudah kadaluwarsa setelah 30 hari tayang (H+1) dan tidak dapat diajukan lanjutkan. Gunakan tombol Salin untuk membuat lowongan baru.',
        );
      }
      const deadlineBounds = getJobDeadlineBounds(
        existingJob && existingJob.status !== 'draft' ? existingJob.createdAt : undefined,
      );
      if (!existingJob || deadline !== existingJob.deadline) {
        const validationErr = validateJobVacancyInput(
          {
            ...data,
            companyName: data.companyName || employerCompany.name,
            deadline,
            applyUrl,
            applyEmail,
            applyWhatsapp,
          },
          deadlineBounds,
        );
        if (validationErr) {
          throw new Error(validationErr);
        }
      }

      // Validasi awal selaras dengan firestore.rules agar penyebab error jelas
      const safeLogoRegex = /^$|^https:\/\/[^\s]+$|^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;
      if (logoUrl.length > 65000 || !safeLogoRegex.test(logoUrl)) {
        throw new Error(
          `Logo perusahaan tidak memenuhi format keamanan (panjang ${logoUrl.length} karakter). Perbarui logo di Profil Perusahaan (PNG/JPG/WebP ≤ 62 KB atau tautan https:// tanpa spasi).`,
        );
      }
      if (applyUrl && (applyUrl.length > 500 || !/^https:\/\/[^\s]+$/.test(applyUrl))) {
        throw new Error('Link Lamaran harus diawali https:// tanpa spasi (maksimal 500 karakter).');
      }
      if (applyEmail && (applyEmail.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(applyEmail))) {
        throw new Error('Format Email HR penerima lamaran tidak valid.');
      }
      if (applyWhatsapp && (applyWhatsapp.length > 32 || !/^[0-9+\-\s()]+$/.test(applyWhatsapp))) {
        throw new Error('Nomor WhatsApp HR hanya boleh berisi angka, +, -, spasi, atau tanda kurung.');
      }

      const payload = {
        title: data.title,
        companyName: data.companyName || employerCompany.name,
        companyId: employerCompany.id,
        companyLogoUrl: logoUrl,
        category: data.category,
        employmentType: data.employmentType,
        workMode: data.workMode,
        location: data.location,
        salaryRange: data.salaryRange,
        deadline,
        summary: data.summary,
        requirements: data.requirements,
        applyUrl,
        applyEmail,
        applyWhatsapp,
        status: data.status,
        isPublished: data.isPublished,
      };
      try {
        if (existingId) {
          await updateDoc(doc(db, 'jobVacancies', existingId), {
            ...payload,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'jobVacancies', docId), {
            ...payload,
            ownerId: user.uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        const code =
          typeof err === 'object' && err !== null && 'code' in err
            ? String((err as { code: unknown }).code)
            : '';
        if (code === 'permission-denied') {
          const diag = {
            op: existingId ? 'update' : 'create',
            docId,
            uid: user.uid,
            emailVerifiedState: user.emailVerified,
            emailVerifiedToken: tokenEmailVerified,
            isAdmin,
            employerRole: employerUser?.role ?? null,
            employerCompanyId: employerUser?.companyId ?? null,
            companyId: employerCompany.id,
            logoLen: logoUrl.length,
            logoPrefix: logoUrl.slice(0, 32),
            summaryLen: data.summary.length,
            reqLen: data.requirements.length,
            applyUrlLen: applyUrl.length,
            deadline,
          };
          console.error('Employer save job permission-denied diag:', diag);
          throw new Error(
            `Akses ditolak oleh Firestore (tokenVerified=${String(tokenEmailVerified)}, role=${employerUser?.role ?? 'none'}, isAdmin=${String(isAdmin)}, companyMatch=${String(employerUser?.companyId === employerCompany.id)}, logoLen=${logoUrl.length}, summaryLen=${data.summary.length}, applyUrl=${applyUrl ? 'isi' : 'kosong'}). Pastikan halaman sudah di-refresh dan akun sudah terverifikasi.`,
          );
        }
        throw err;
      }
      await Promise.all([loadEmployerData(user), loadJobs(user, isAdmin)]);
      showToast(existingId ? 'Lowongan perusahaan diperbarui.' : 'Lowongan baru berhasil diposting.');
    },
    [user, employerUser, employerCompany, employerJobs, isAdmin, loadEmployerData, loadJobs, showToast],
  );

  const handleEmployerDeleteJob = useCallback(
    async (id: string) => {
      if (!user) return;
      const { tokenEmailVerified } = await ensureEmployerWriteReady(false);
      try {
        await deleteDoc(doc(db, 'jobVacancies', id));
      } catch (err) {
        rethrowEmployerWriteError(err, 'menghapus lowongan', tokenEmailVerified);
      }
      await Promise.all([loadEmployerData(user), loadJobs(user, isAdmin)]);
      showToast('Lowongan dihapus.');
    },
    [
      user,
      isAdmin,
      ensureEmployerWriteReady,
      rethrowEmployerWriteError,
      loadEmployerData,
      loadJobs,
      showToast,
    ],
  );

  const handleEmployerUpdateApplication = useCallback(
    async (
      id: string,
      patch: Partial<Pick<JobApplicationRecord, 'status' | 'score' | 'isFavorite' | 'notes'>>,
    ) => {
      if (!user || !employerCompany) return;
      const { tokenEmailVerified } = await ensureEmployerWriteReady(false);
      const prevApp = employerApplications.find((a) => a.id === id) ?? null;
      const isStatusChange = Boolean(patch.status && prevApp && patch.status !== prevApp.status);
      try {
        await updateDoc(doc(db, 'jobApplications', id), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        rethrowEmployerWriteError(err, 'memperbarui status lamaran', tokenEmailVerified);
      }
      if (isStatusChange && prevApp && patch.status && prevApp.candidateUid) {
        const msgId = createSafeId('msg');
        const prevLabel = APPLICATION_STATUS_LABELS[prevApp.status] || prevApp.status;
        const nextLabel = APPLICATION_STATUS_LABELS[patch.status] || patch.status;
        const bodyText =
          `Status lamaran Anda di ${employerCompany.name} untuk posisi ${prevApp.jobTitle} (${prevApp.applicationNumber}) ` +
          `diperbarui dari "${prevLabel}" menjadi "${nextLabel}".`;
        await setDoc(doc(db, 'applicationMessages', msgId), {
          applicationId: id,
          candidateUid: prevApp.candidateUid,
          companyId: employerCompany.id,
          senderRole: 'admin',
          senderName: 'Pembaruan Status Lamaran',
          body: bodyText.slice(0, 1200),
          isRead: false,
          createdAt: serverTimestamp(),
        }).catch(() => undefined);
      }
      await loadEmployerData(user);
      showToast('Status & evaluasi kandidat tersimpan.');
    },
    [
      user,
      employerCompany,
      employerApplications,
      ensureEmployerWriteReady,
      rethrowEmployerWriteError,
      loadEmployerData,
      showToast,
    ],
  );

  const handleEmployerAssignTest = useCallback(
    async (applicationId: string, testId: string, testTitle: string, moveToPsikotes: boolean) => {
      if (!user) return;
      const { tokenEmailVerified } = await ensureEmployerWriteReady(false);
      try {
        await updateDoc(doc(db, 'jobApplications', applicationId), {
          assignedTestId: testId,
          assignedTestTitle: testTitle.slice(0, 140),
          ...(moveToPsikotes ? { status: 'psikotes' } : {}),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        rethrowEmployerWriteError(err, 'mengirim undangan psikotes', tokenEmailVerified);
      }
      await loadEmployerData(user);
      showToast(`Undangan psikotes "${testTitle}" dikirim ke kandidat.`);
    },
    [user, ensureEmployerWriteReady, rethrowEmployerWriteError, loadEmployerData, showToast],
  );

  const handleEmployerSaveRequisition = useCallback(
    async (data: JobRequisitionFormInput, existingId?: string) => {
      if (!user || !employerCompany) return;
      const { tokenEmailVerified } = await ensureEmployerWriteReady(false);
      const docId = existingId || createSafeId('req');
      const payload = { ...data, companyId: employerCompany.id };
      try {
        if (existingId) {
          await updateDoc(doc(db, 'jobRequisitions', existingId), {
            ...payload,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'jobRequisitions', docId), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        rethrowEmployerWriteError(err, 'menyimpan kebutuhan rekrutmen', tokenEmailVerified);
      }
      await loadEmployerData(user);
      showToast('Data kebutuhan rekrutmen tersimpan.');
    },
    [
      user,
      employerCompany,
      ensureEmployerWriteReady,
      rethrowEmployerWriteError,
      loadEmployerData,
      showToast,
    ],
  );

  const handleEmployerDeleteRequisition = useCallback(
    async (id: string) => {
      if (!user) return;
      const { tokenEmailVerified } = await ensureEmployerWriteReady(false);
      try {
        await deleteDoc(doc(db, 'jobRequisitions', id));
      } catch (err) {
        rethrowEmployerWriteError(err, 'menghapus kebutuhan rekrutmen', tokenEmailVerified);
      }
      await loadEmployerData(user);
      showToast('Kebutuhan rekrutmen dihapus.');
    },
    [user, ensureEmployerWriteReady, rethrowEmployerWriteError, loadEmployerData, showToast],
  );

  const handleEmployerSaveTurnover = useCallback(
    async (data: TurnoverFormInput, existingId?: string) => {
      if (!user || !employerCompany) return;
      const { tokenEmailVerified } = await ensureEmployerWriteReady(false);
      const docId = existingId || createSafeId('trn');
      const payload = { ...data, companyId: employerCompany.id };
      try {
        if (existingId) {
          await updateDoc(doc(db, 'turnoverRecords', existingId), {
            ...payload,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'turnoverRecords', docId), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        rethrowEmployerWriteError(err, 'menyimpan data turnover', tokenEmailVerified);
      }
      await loadEmployerData(user);
      showToast('Data turnover tersimpan.');
    },
    [
      user,
      employerCompany,
      ensureEmployerWriteReady,
      rethrowEmployerWriteError,
      loadEmployerData,
      showToast,
    ],
  );

  const handleEmployerDeleteTurnover = useCallback(
    async (id: string) => {
      if (!user) return;
      const { tokenEmailVerified } = await ensureEmployerWriteReady(false);
      try {
        await deleteDoc(doc(db, 'turnoverRecords', id));
      } catch (err) {
        rethrowEmployerWriteError(err, 'menghapus data turnover', tokenEmailVerified);
      }
      await loadEmployerData(user);
      showToast('Data turnover dihapus.');
    },
    [user, ensureEmployerWriteReady, rethrowEmployerWriteError, loadEmployerData, showToast],
  );

  const handleEmployerSaveMeeting = useCallback(
    async (data: InterviewMeetingFormInput, existingId?: string) => {
      if (!user || !employerCompany) return;
      const { tokenEmailVerified } = await ensureEmployerWriteReady(false);
      const docId = existingId || createSafeId('mtg');
      const payload = { ...data, companyId: employerCompany.id };
      try {
        if (existingId) {
          await updateDoc(doc(db, 'interviews', existingId), {
            ...payload,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'interviews', docId), {
            ...payload,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        rethrowEmployerWriteError(err, 'menyimpan jadwal interview', tokenEmailVerified);
      }
      await loadEmployerData(user);
      showToast('Jadwal interview tersimpan.');
    },
    [
      user,
      employerCompany,
      ensureEmployerWriteReady,
      rethrowEmployerWriteError,
      loadEmployerData,
      showToast,
    ],
  );

  const handleEmployerUpdateMeetingStatus = useCallback(
    async (id: string, status: MeetingStatus) => {
      if (!user) return;
      const { tokenEmailVerified } = await ensureEmployerWriteReady(false);
      try {
        await updateDoc(doc(db, 'interviews', id), { status, updatedAt: serverTimestamp() });
      } catch (err) {
        rethrowEmployerWriteError(err, 'memperbarui status meeting', tokenEmailVerified);
      }
      await loadEmployerData(user);
      showToast('Status meeting diperbarui.');
    },
    [user, ensureEmployerWriteReady, rethrowEmployerWriteError, loadEmployerData, showToast],
  );

  const handleEmployerDeleteMeeting = useCallback(
    async (id: string) => {
      if (!user) return;
      const { tokenEmailVerified } = await ensureEmployerWriteReady(false);
      try {
        await deleteDoc(doc(db, 'interviews', id));
      } catch (err) {
        rethrowEmployerWriteError(err, 'menghapus jadwal meeting', tokenEmailVerified);
      }
      await loadEmployerData(user);
      showToast('Jadwal meeting dihapus.');
    },
    [user, ensureEmployerWriteReady, rethrowEmployerWriteError, loadEmployerData, showToast],
  );

  const handleUpdateCompanyStatus = useCallback(
    async (companyId: string, status: CompanyStatus) => {
      if (!canWriteCms) return;
      await updateDoc(doc(db, 'companies', companyId), {
        status,
        updatedAt: serverTimestamp(),
      });
      await loadAdminCompaniesData(isAdmin);
      showToast('Status perusahaan diperbarui.');
    },
    [canWriteCms, isAdmin, loadAdminCompaniesData, showToast],
  );

  const handleSaveCompanyInvoice = useCallback(
    async (
      input: {
        companyId: string;
        invoiceNumber: string;
        description: string;
        dueDate: string;
        amountIdr: number;
        status: CompanyInvoiceStatus;
      },
      existingId?: string,
    ) => {
      if (!canWriteCms) return;
      const today = new Date().toISOString().slice(0, 10);
      const docId = existingId || createSafeId('inv');
      if (existingId) {
        await updateDoc(doc(db, 'companyInvoices', existingId), {
          companyId: input.companyId,
          invoiceNumber: input.invoiceNumber,
          description: input.description,
          dueDate: input.dueDate,
          amountIdr: input.amountIdr,
          status: input.status,
          paidAt: input.status === 'paid' ? today : '',
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'companyInvoices', docId), {
          companyId: input.companyId,
          invoiceNumber: input.invoiceNumber,
          description: input.description,
          dueDate: input.dueDate,
          amountIdr: input.amountIdr,
          status: input.status,
          issuedAt: today,
          paidAt: input.status === 'paid' ? today : '',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
      await loadAdminCompaniesData(isAdmin);
      showToast(existingId ? 'Status faktur diperbarui.' : 'Faktur baru berhasil diterbitkan.');
    },
    [canWriteCms, isAdmin, loadAdminCompaniesData, showToast],
  );

  const handleUpdateCompanyQuota = useCallback(
    async (companyId: string, jobQuotaLimit: number) => {
      if (adminRole !== 'super_admin') {
        throw new Error('Hanya Super Admin yang dapat mengubah kuota posting lowongan perusahaan.');
      }
      const safeLimit = Math.max(0, Math.min(10000, Math.round(jobQuotaLimit)));
      const preset = getPackagePresetByQuota(safeLimit);
      const win = preset
        ? computeAccumulatedPackageWindow(undefined, preset.duration)
        : null;
      await updateDoc(doc(db, 'companies', companyId), {
        jobQuotaLimit: safeLimit,
        ...(preset && win
          ? {
              packageDuration: preset.duration,
              packageBenefit: preset.benefit,
              packagePriceIdr: preset.priceIdr,
              unitPriceIdr: preset.unitPriceIdr,
              packageStartDate: win.startDate,
              packageEndDate: win.endDate,
            }
          : {}),
        updatedAt: serverTimestamp(),
      });
      await loadAdminCompaniesData(isAdmin);
      showToast(`Limit/Kuota Posting diperbarui menjadi ${safeLimit}.`);
    },
    [adminRole, isAdmin, loadAdminCompaniesData, showToast],
  );

  const handleSaveCompanyPackageAndStatus = useCallback(
    async (
      companyId: string,
      input: {
        jobQuotaLimit: number;
        packageDuration: string;
        packageBenefit: string;
        packagePriceIdr: number;
        unitPriceIdr: number;
        status: CompanyStatus;
      },
    ) => {
      if (adminRole !== 'super_admin') {
        throw new Error('Hanya Super Admin yang dapat menyimpan paket, limit/kuota, dan status perusahaan.');
      }
      const safeLimit = Math.max(0, Math.min(10000, Math.round(input.jobQuotaLimit)));
      const safePrice = Math.max(0, Math.min(1_000_000_000, Math.round(input.packagePriceIdr)));
      const safeUnitPrice = Math.max(0, Math.min(100_000_000, Math.round(input.unitPriceIdr)));
      const safeDuration = input.packageDuration.trim().slice(0, 40);
      const existing = allCompanies.find((c) => c.id === companyId);
      const needsWindowReset =
        !existing?.packageStartDate ||
        !existing?.packageEndDate ||
        (existing.packageDuration ?? '') !== safeDuration;
      const win = needsWindowReset
        ? computeAccumulatedPackageWindow(undefined, safeDuration)
        : null;
      await updateDoc(doc(db, 'companies', companyId), {
        jobQuotaLimit: safeLimit,
        packageDuration: safeDuration,
        packageBenefit: input.packageBenefit.trim().slice(0, 240),
        packagePriceIdr: safePrice,
        unitPriceIdr: safeUnitPrice,
        status: input.status,
        ...(win
          ? {
              packageStartDate: win.startDate,
              packageEndDate: win.endDate,
            }
          : {}),
        updatedAt: serverTimestamp(),
      });
      await loadAdminCompaniesData(isAdmin);
      showToast(`Pengaturan paket (${safeLimit} kuota) & status perusahaan berhasil disimpan.`);
    },
    [adminRole, allCompanies, isAdmin, loadAdminCompaniesData, showToast],
  );

  const handleVerifyCompany = useCallback(
    async (companyId: string, status: CompanyStatus, verificationNote: string) => {
      if (adminRole !== 'super_admin') {
        throw new Error('Hanya Super Admin yang dapat memverifikasi status perusahaan.');
      }
      await updateDoc(doc(db, 'companies', companyId), {
        status,
        verificationNote: verificationNote.trim().slice(0, 400),
        verifiedBy: (user?.email || 'Super Admin').slice(0, 160),
        updatedAt: serverTimestamp(),
      });
      await loadAdminCompaniesData(isAdmin);
      showToast(
        status === 'active'
          ? 'Perusahaan berhasil diverifikasi & diaktifkan.'
          : status === 'suspended'
            ? 'Status perusahaan diubah menjadi ditangguhkan.'
            : 'Status perusahaan dikembalikan ke menunggu verifikasi.',
      );
    },
    [adminRole, user?.email, isAdmin, loadAdminCompaniesData, showToast],
  );

  const handleSubmitQuotaRequest = useCallback(
    async (input: {
      requestedLimit: number;
      addedQuota?: number;
      requestedPackageQuota?: number;
      reason: string;
    }) => {
      if (!user || !employerCompany || !employerUser) {
        throw new Error('Silakan masuk sebagai akun perusahaan terlebih dahulu.');
      }
      if (employerUser.role !== 'admin' && employerUser.role !== 'recruiter') {
        throw new Error('Hanya Admin atau Rekruter perusahaan yang dapat mengajukan tambah kuota.');
      }
      const reqId = createSafeId('qreq');
      const currentLimit = getCompanyQuotaLimit(employerCompany);
      const resolvedAdded =
        typeof input.addedQuota === 'number' && Number.isFinite(input.addedQuota)
          ? Math.max(1, Math.min(1000, Math.round(input.addedQuota)))
          : Math.max(1, Math.min(1000, Math.round(input.requestedLimit - currentLimit)));
      const requestedLimit = Math.max(1, Math.min(10000, currentLimit + resolvedAdded));
      const requestedPackageQuota =
        typeof input.requestedPackageQuota === 'number' && Number.isFinite(input.requestedPackageQuota)
          ? Math.max(0, Math.min(1000, Math.round(input.requestedPackageQuota)))
          : (getPackagePresetByQuota(resolvedAdded)?.quotaLimit ?? 0);
      const reason = input.reason.trim().slice(0, 600);
      if (reason.length < 5) {
        throw new Error('Mohon tuliskan alasan pengajuan minimal 5 karakter.');
      }
      await setDoc(doc(db, 'companyQuotaRequests', reqId), {
        companyId: employerCompany.id,
        companyName: employerCompany.name.slice(0, 140),
        requestedByUid: user.uid,
        requestedByName: (employerUser.displayName || user.displayName || user.email || 'Admin Perusahaan').slice(0, 120),
        currentLimit,
        requestedLimit,
        addedQuota: resolvedAdded,
        requestedPackageQuota,
        reason,
        status: 'pending',
        adminNote: '',
        reviewedBy: '',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await loadEmployerData(user);
      showToast(
        `Pengajuan akumulasi +${resolvedAdded} kuota (total ${requestedLimit} loker) berhasil dikirim ke Admin Karierku.`,
      );
    },
    [user, employerCompany, employerUser, loadEmployerData, showToast],
  );

  const handleReviewQuotaRequest = useCallback(
    async (
      req: CompanyQuotaRequestRecord,
      status: Exclude<CompanyQuotaRequestStatus, 'pending'>,
      adminNote: string,
      approvedLimit?: number,
    ) => {
      if (adminRole !== 'super_admin') {
        throw new Error('Hanya Super Admin yang dapat menyetujui atau menolak pengajuan kuota.');
      }
      let targetCompany = allCompanies.find((c) => c.id === req.companyId) ?? null;
      if (!targetCompany) {
        const snap = await getDoc(doc(db, 'companies', req.companyId));
        if (snap.exists()) {
          targetCompany = { id: snap.id, ...(snap.data() as Omit<CompanyRecord, 'id'>) };
        }
      }
      const currentPkg = getEffectiveCompanyPackage(targetCompany);
      const defaultTotalLimit = req.addedQuota
        ? currentPkg.quotaLimit + req.addedQuota
        : req.requestedLimit;
      const finalLimit = Math.max(
        1,
        Math.min(10000, Math.round(approvedLimit ?? defaultTotalLimit)),
      );
      const batch = writeBatch(db);
      batch.update(doc(db, 'companyQuotaRequests', req.id), {
        status,
        adminNote: adminNote.trim().slice(0, 400),
        reviewedBy: (user?.email || 'Super Admin').slice(0, 160),
        updatedAt: serverTimestamp(),
      });
      if (status === 'approved') {
        const addedQuota =
          req.requestedPackageQuota ||
          req.addedQuota ||
          Math.max(0, finalLimit - currentPkg.quotaLimit);
        const preset =
          getPackagePresetByQuota(addedQuota) ?? getPackagePresetByQuota(finalLimit);
        if (preset) {
          const win = computeAccumulatedPackageWindow(
            targetCompany?.packageEndDate,
            preset.duration,
          );
          const mergedBenefit = mergeAccumulatedBenefit(
            currentPkg.benefit,
            preset.benefit,
            preset.duration,
          );
          const isAccumulatedTopUp =
            finalLimit > currentPkg.quotaLimit && currentPkg.quotaLimit > 0;
          const nextPriceIdr = isAccumulatedTopUp
            ? Math.min(1_000_000_000, currentPkg.priceIdr + preset.priceIdr)
            : preset.priceIdr;
          const nextUnitPriceIdr =
            isAccumulatedTopUp && finalLimit > 0
              ? Math.round(nextPriceIdr / finalLimit)
              : preset.unitPriceIdr;
          batch.update(doc(db, 'companies', req.companyId), {
            jobQuotaLimit: finalLimit,
            packageDuration: preset.duration,
            packageBenefit: mergedBenefit,
            packagePriceIdr: nextPriceIdr,
            unitPriceIdr: nextUnitPriceIdr,
            packageStartDate: win.startDate,
            packageEndDate: win.endDate,
            updatedAt: serverTimestamp(),
          });
        } else {
          const win = computeAccumulatedPackageWindow(
            targetCompany?.packageEndDate,
            currentPkg.duration,
          );
          batch.update(doc(db, 'companies', req.companyId), {
            jobQuotaLimit: finalLimit,
            packageStartDate: win.startDate,
            packageEndDate: win.endDate,
            updatedAt: serverTimestamp(),
          });
        }
      }
      await batch.commit();
      await loadAdminCompaniesData(isAdmin);
      showToast(
        status === 'approved'
          ? `Pengajuan disetujui. Kuota ${req.companyName} terakumulasi menjadi ${finalLimit} loker.`
          : `Pengajuan kuota ${req.companyName} ditolak.`,
      );
    },
    [adminRole, allCompanies, user?.email, isAdmin, loadAdminCompaniesData, showToast],
  );

  const handleSendCompanySupportMessage = useCallback(
    async (params: {
      companyId: string;
      companyName: string;
      senderRole: CompanySupportSenderRole;
      body: string;
    }) => {
      if (!user) throw new Error('Silakan masuk terlebih dahulu.');
      const text = params.body.trim();
      if (!text) return;
      const msgId = createSafeId('csup');
      const senderName =
        params.senderRole === 'admin'
          ? (user.displayName || 'Admin Web Karierku').slice(0, 120)
          : (employerUser?.displayName || user.displayName || user.email || 'Admin Perusahaan').slice(0, 120);
      await setDoc(doc(db, 'companySupportMessages', msgId), {
        companyId: params.companyId,
        companyName: params.companyName.slice(0, 140),
        senderRole: params.senderRole,
        senderUid: user.uid,
        senderName,
        body: text.slice(0, 1500),
        isRead: false,
        createdAt: serverTimestamp(),
      });
    },
    [user, employerUser?.displayName],
  );

  const handleMarkCompanySupportRead = useCallback(
    async (companyId: string, unreadFromRole: CompanySupportSenderRole) => {
      const source = unreadFromRole === 'company' ? allSupportMessages : employerSupportMessages;
      const targets = source.filter(
        (m) => m.companyId === companyId && m.senderRole === unreadFromRole && !m.isRead,
      );
      if (targets.length === 0) return;
      const batch = writeBatch(db);
      targets.slice(0, 40).forEach((m) => {
        batch.update(doc(db, 'companySupportMessages', m.id), { isRead: true });
      });
      await batch.commit().catch(() => {
        // ignore transient mark-read failure
      });
    },
    [allSupportMessages, employerSupportMessages],
  );

  const handleSendCandidateSupportMessage = useCallback(
    async (params: {
      candidateUid: string;
      candidateName: string;
      candidateEmail: string;
      body: string;
    }) => {
      if (!user) throw new Error('Silakan masuk terlebih dahulu.');
      const text = params.body.trim();
      if (!text) return;
      const msgId = createSafeId('candsp');
      await setDoc(doc(db, 'candidateSupportMessages', msgId), {
        candidateUid: params.candidateUid,
        candidateName: params.candidateName.slice(0, 120) || 'Pelamar',
        candidateEmail: params.candidateEmail.slice(0, 160),
        senderRole: 'admin',
        senderUid: user.uid,
        senderName: (user.displayName || 'Admin Web Karierku').slice(0, 120),
        body: text.slice(0, 1500),
        isRead: false,
        createdAt: serverTimestamp(),
      });
    },
    [user],
  );

  const handleMarkCandidateSupportRead = useCallback(
    async (candidateUid: string) => {
      const targets = allCandidateSupportMessages.filter(
        (m) => m.candidateUid === candidateUid && m.senderRole === 'candidate' && !m.isRead,
      );
      if (targets.length === 0) return;
      const batch = writeBatch(db);
      targets.slice(0, 40).forEach((m) => {
        batch.update(doc(db, 'candidateSupportMessages', m.id), { isRead: true });
      });
      await batch.commit().catch(() => {
        // ignore transient mark-read failure
      });
    },
    [allCandidateSupportMessages],
  );

  if (route === 'perusahaan') {
    const empUnreadByAppId: Record<string, number> = {};
    const empAppMap = new Map(employerApplications.map((a) => [a.id, a]));
    const empThreadMap = new Map<
      string,
      {
        applicationId: string;
        title: string;
        subtitle: string;
        latestMessage: string;
        latestCreatedAt: unknown;
        latestSec: number;
        unreadCount: number;
      }
    >();
    const getTsSec = (ts: unknown): number => {
      if (!ts) return 0;
      if (ts instanceof Date) return ts.getTime() / 1000;
      if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
        return Number((ts as { seconds: number }).seconds);
      }
      return 0;
    };
    let empTotalUnread = 0;
    employerIncomingMessages.forEach((m) => {
      if (m.isRead === true) return;
      empUnreadByAppId[m.applicationId] = (empUnreadByAppId[m.applicationId] ?? 0) + 1;
      empTotalUnread += 1;
      const app = empAppMap.get(m.applicationId);
      const sec = getTsSec(m.createdAt);
      const prev = empThreadMap.get(m.applicationId);
      if (!prev) {
        empThreadMap.set(m.applicationId, {
          applicationId: m.applicationId,
          title: app?.fullName || m.senderName || 'Kandidat',
          subtitle: app
            ? `Pelamar · ${app.jobTitle || app.applicationNumber}`
            : 'Pelamar → Perusahaan',
          latestMessage: m.body.slice(0, 80),
          latestCreatedAt: m.createdAt,
          latestSec: sec,
          unreadCount: 1,
        });
      } else {
        prev.unreadCount += 1;
        if (sec >= prev.latestSec) {
          prev.latestSec = sec;
          prev.latestMessage = m.body.slice(0, 80);
          prev.latestCreatedAt = m.createdAt;
        }
      }
    });

    employerSupportMessages.forEach((m) => {
      if (m.senderRole !== 'admin' || m.isRead === true) return;
      empTotalUnread += 1;
      const sec = getTsSec(m.createdAt);
      const prev = empThreadMap.get('__admin_support__');
      if (!prev) {
        empThreadMap.set('__admin_support__', {
          applicationId: '__admin_support__',
          title: 'Admin Web Karierku',
          subtitle: 'Web Admin Karierku → Perusahaan',
          latestMessage: m.body.slice(0, 80),
          latestCreatedAt: m.createdAt,
          latestSec: sec,
          unreadCount: 1,
        });
      } else {
        prev.unreadCount += 1;
        if (sec >= prev.latestSec) {
          prev.latestSec = sec;
          prev.latestMessage = m.body.slice(0, 80);
          prev.latestCreatedAt = m.createdAt;
        }
      }
    });

    const empSortedThreads = Array.from(empThreadMap.values())
      .sort((a, b) => b.latestSec - a.latestSec)
      .map(({ latestSec: _sec, ...rest }) => rest);

    return (
      <>
        <EmployerPortalPage
          user={user}
          authReady={authReady}
          isAdmin={isAdmin}
          company={employerCompany}
          billing={employerBilling}
          employerUser={employerUser}
          members={employerMembers}
          brands={employerBrands}
          invoices={employerInvoices}
          quotaRequests={employerQuotaRequests}
          supportMessages={employerSupportMessages}
          jobs={employerJobs}
          applications={employerApplications}
          requisitions={employerRequisitions}
          turnoverRecords={employerTurnover}
          meetings={employerMeetings}
          psychotests={psychotests}
          cmsItems={cmsItems}
          events2027={displayEvents}
          careerArticles={articles}
          unreadByAppId={empUnreadByAppId}
          unreadThreads={empSortedThreads}
          totalUnread={empTotalUnread}
          isLoading={employerLoading}
          onBackHome={exitAdminPage}
          onOpenCandidatePortal={() => openCandidatePortal({ mode: 'login' })}
          onOpenAdmin={() => openAdminPage('recruitment_dashboard')}
          onLogin={handleEmployerLogin}
          onRegister={handleEmployerRegister}
          onCreateCompanyForExistingUser={handleCreateCompanyForExistingUser}
          onGoogleSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onResendVerification={handleResendVerification}
          onRefreshUser={handleRefreshUser}
          onSaveCompany={handleSaveEmployerCompany}
          onApplyDefaultLogo={handleApplyDefaultCompanyLogo}
          onSaveBilling={handleSaveEmployerBilling}
          onSavePersonalName={handleSaveEmployerPersonalName}
          onSaveMember={handleSaveEmployerMember}
          onDeleteMember={handleDeleteEmployerMember}
          onSaveBrand={handleSaveEmployerBrand}
          onDeleteBrand={handleDeleteEmployerBrand}
          onSaveJob={handleEmployerSaveJob}
          onDeleteJob={handleEmployerDeleteJob}
          onUpdateApplication={handleEmployerUpdateApplication}
          onAssignTest={handleEmployerAssignTest}
          onDeleteApplication={async () => {
            showToast('Penghapusan permanen CV hanya dapat dilakukan oleh Super Admin Karierku.');
          }}
          onSaveRequisition={handleEmployerSaveRequisition}
          onDeleteRequisition={handleEmployerDeleteRequisition}
          onSaveTurnover={handleEmployerSaveTurnover}
          onDeleteTurnover={handleEmployerDeleteTurnover}
          onSaveMeeting={handleEmployerSaveMeeting}
          onUpdateMeetingStatus={handleEmployerUpdateMeetingStatus}
          onDeleteMeeting={handleEmployerDeleteMeeting}
          onSubmitQuotaRequest={handleSubmitQuotaRequest}
          onSendSupportMessage={async (body) => {
            if (!employerCompany) return;
            await handleSendCompanySupportMessage({
              companyId: employerCompany.id,
              companyName: employerCompany.name,
              senderRole: 'company',
              body,
            });
          }}
          onMarkSupportRead={async () => {
            if (!employerCompany) return;
            await handleMarkCompanySupportRead(employerCompany.id, 'admin');
          }}
          onSubmitSupportInquiry={async (inq) => {
            await handleSubmitInquiry({
              fullName: inq.fullName,
              organization: inq.organization,
              email: inq.email,
              phone: inq.phone,
              interestType: 'kemitraan',
              preferredQuarter: 'fleksibel',
              message: `[Portal Perusahaan] ${inq.message}`,
            });
          }}
          onNotify={showToast}
        />
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 px-4 py-3 bg-[#062E54] text-white text-sm font-medium rounded-xl border border-white/15 shadow-lg max-w-sm"
          >
            {toastMessage}
          </div>
        )}
      </>
    );
  }

  if (route === 'kandidat') {
    const activePublicJobs = displayJobs.filter((j) => j.isPublished && j.status === 'aktif');
    return (
      <>
        <CandidatePortalPage
          user={user}
          authReady={authReady}
          isAdmin={isAdmin}
          isEmployerAccount={Boolean(employerUser) && !isAdmin}
          employerCompanyName={employerCompany?.name || ''}
          employerLoading={Boolean(user) && !isAdmin && (employerLoading || employerCheckedUid !== user?.uid)}
          initialAuthMode={candidateAuthIntent}
          pendingClaimApp={pendingClaimApp}
          targetJobToApply={targetJobToApply}
          profile={candidateProfile}
          profileLoading={candidateProfileLoading}
          applications={candidateApplications}
          applicationsLoading={candidateApplicationsLoading}
          interviews={candidateInterviews}
          testSubmissions={candidateTestSubs}
          savedJobs={savedJobs}
          activeJobs={activePublicJobs}
          cmsItems={cmsItems}
          events2027={displayEvents}
          onBackHome={exitAdminPage}
          onOpenAdmin={() => openAdminPage('recruitment_dashboard')}
          onOpenEmployerPortal={openEmployerPortal}
          onNavigateHomeSection={(hash) => {
            exitAdminPage();
            const target = hash.replace(/^#/, '');
            if (target) {
              window.setTimeout(() => handleNavigate(target), 80);
            }
          }}
          onRegister={handleCandidateRegister}
          onLogin={handleCandidateLogin}
          onGoogleSignIn={handleCandidateGoogleSignIn}
          onSignOut={handleSignOut}
          onResendVerification={handleResendVerification}
          onRefreshUser={handleRefreshUser}
          onSaveProfile={handleSaveCandidateProfile}
          onQuickApplyWithProfile={handleQuickApplyWithProfile}
          onRemoveSavedJob={handleRemoveSavedJob}
          onClearTargetJob={() => setTargetJobToApply(null)}
          onOpenTest={(testId) => {
            setActiveResourceId(testId);
            window.location.hash = `test/${testId}`;
            setRoute('test');
            window.scrollTo({ top: 0, behavior: 'auto' });
          }}
        />
        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 px-4 py-3 bg-[#062E54] text-white text-sm font-medium rounded-xl border border-white/15 shadow-lg max-w-sm"
          >
            {toastMessage}
          </div>
        )}
      </>
    );
  }

  if (route === 'test') {
    return (
      <PublicTestRunner
        test={publicTest}
        isLoading={publicTestLoading}
        defaultCandidateName={candidateProfile?.fullName || user?.displayName || ''}
        defaultCandidateEmail={candidateProfile?.email || user?.email || ''}
        defaultApplicationNumber={candidateApplications[0]?.applicationNumber || ''}
        onBack={returnFromRunner}
        onSubmit={handleSubmitTestResult}
      />
    );
  }

  if (route === 'form') {
    return (
      <PublicFormRunner
        form={publicForm}
        isLoading={publicFormLoading}
        onBack={returnFromRunner}
        onSubmit={handleSubmitCustomForm}
      />
    );
  }

  if (route === 'admin') {
    return (
      <>
        <AdminCmsPage
          user={user}
          authReady={authReady}
          adminRole={adminRole}
          initialTab={adminInitialTab}
          events={displayEvents}
          isUsingPreviewEvents={isUsingPreviewData}
          registrations={registrations}
          registrationsLoading={registrationsLoading}
          inquiries={inquiries}
          inquiriesLoading={inquiriesLoading}
          cmsItems={cmsItems}
          cmsLoading={cmsLoading}
          adminList={adminList}
          adminListLoading={adminListLoading}
          isSeedingEvents={isSeeding}
          isSeedingCms={isSeedingCms}
          missingS1WebinarCount={missingS1Webinars.length}
          isSeedingWebinars={isSeedingWebinars}
          onSeedS1Webinars={handleSeedS1Webinars}
          legacyTemplateCount={legacyTemplateEventsInDb.length}
          isDeletingLegacy={isDeletingLegacy}
          onDeleteLegacyTemplates={handleDeleteLegacyTemplates}
          onExitAdmin={exitAdminPage}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onSeedBaselineEvents={handleSeedBaseline}
          onOpenCreateEvent={() => {
            setEditingEvent(null);
            setModalOpen(true);
          }}
          onOpenEditEvent={(ev) => {
            setEditingEvent(ev);
            setModalOpen(true);
          }}
          onUpdateEventStatus={handleUpdateEventStatus}
          onDeleteEvent={handleDeleteEvent}
          onUpdateRegistrationStatus={handleUpdateRegistrationStatus}
          onDeleteRegistration={handleDeleteRegistration}
          onUpdateInquiryStatus={handleUpdateInquiryStatus}
          onDeleteInquiry={handleDeleteInquiry}
          onSeedCmsBaseline={handleSeedCmsBaseline}
          onSaveCmsItem={handleSaveCmsItem}
          onToggleCmsPublish={handleToggleCmsPublish}
          onDeleteCmsItem={handleDeleteCmsItem}
          onSaveAdminRecord={handleSaveAdminRecord}
          onDeleteAdminRecord={handleDeleteAdminRecord}
          jobs={displayJobs}
          jobsLoading={jobsLoading}
          isUsingPreviewJobs={isUsingPreviewJobs}
          isSeedingJobs={isSeedingJobs}
          onSeedBaselineJobs={handleSeedJobsBaseline}
          onOpenCreateJob={() => {
            setEditingJob(null);
            setJobModalOpen(true);
          }}
          onOpenEditJob={(job) => {
            setEditingJob(job);
            setJobModalOpen(true);
          }}
          onToggleJobPublish={handleToggleJobPublish}
          onUpdateJobStatus={handleUpdateJobStatus}
          onDeleteJob={handleDeleteJob}
          onViewPublicJobPortal={handleViewPublicJobPortal}
          applications={applications}
          applicationsLoading={applicationsLoading}
          onUpdateApplication={handleUpdateApplication}
          onAssignTest={handleAssignTestToApplication}
          onDeleteApplication={handleDeleteApplication}
          requisitions={requisitions}
          requisitionsLoading={requisitionsLoading}
          onSaveRequisition={handleSaveRequisition}
          onDeleteRequisition={handleDeleteRequisition}
          meetings={meetings}
          meetingsLoading={meetingsLoading}
          onSaveMeeting={handleSaveMeeting}
          onUpdateMeetingStatus={handleUpdateMeetingStatus}
          onDeleteMeeting={handleDeleteMeeting}
          articles={articles}
          articlesLoading={articlesLoading}
          onSaveArticle={handleSaveArticle}
          onToggleArticlePublish={handleToggleArticlePublish}
          onDeleteArticle={handleDeleteArticle}
          appSettings={appSettings}
          onSaveAppSettings={handleSaveAppSettings}
          turnoverRecords={turnoverRecords}
          turnoverLoading={turnoverLoading}
          onSaveTurnover={handleSaveTurnover}
          onDeleteTurnover={handleDeleteTurnover}
          psychotests={psychotests}
          psychotestsLoading={psychotestsLoading}
          testSubmissions={testSubmissions}
          testSubmissionsLoading={testSubmissionsLoading}
          onSavePsychotest={handleSavePsychotest}
          onTogglePsychotestActive={handleTogglePsychotestActive}
          onDeletePsychotest={handleDeletePsychotest}
          onUpdateTestSubmissionNotes={handleUpdateTestSubmissionNotes}
          onDeleteTestSubmission={handleDeleteTestSubmission}
          onPreviewTest={handlePreviewTest}
          customForms={customForms}
          customFormsLoading={customFormsLoading}
          customFormSubmissions={customFormSubmissions}
          customFormSubmissionsLoading={customFormSubmissionsLoading}
          onSaveCustomForm={handleSaveCustomForm}
          onToggleCustomFormActive={handleToggleCustomFormActive}
          onDeleteCustomForm={handleDeleteCustomForm}
          onDeleteCustomFormSubmission={handleDeleteCustomFormSubmission}
          onPreviewForm={handlePreviewForm}
          onImportJobs={handleImportJobs}
          onImportApplications={handleImportApplications}
          onImportRequisitions={handleImportRequisitions}
          companies={allCompanies}
          companyBillingMap={allCompanyBillingMap}
          companyMembers={allCompanyMembers}
          companyInvoices={allCompanyInvoices}
          employerUsers={allEmployerUsers}
          candidateProfiles={allCandidateProfiles}
          companyQuotaRequests={allQuotaRequests}
          companySupportMessages={allSupportMessages}
          candidateSupportMessages={allCandidateSupportMessages}
          companiesLoading={allCompaniesLoading}
          onUpdateCompanyStatus={handleUpdateCompanyStatus}
          onUpdateCompanyQuota={handleUpdateCompanyQuota}
          onSaveCompanyPackage={handleSaveCompanyPackageAndStatus}
          onVerifyCompany={handleVerifyCompany}
          onReviewQuotaRequest={handleReviewQuotaRequest}
          onSendAdminSupportMessage={async (companyId, companyName, body) => {
            await handleSendCompanySupportMessage({
              companyId,
              companyName,
              senderRole: 'admin',
              body,
            });
          }}
          onMarkAdminSupportRead={async (companyId) => {
            await handleMarkCompanySupportRead(companyId, 'company');
          }}
          onSendAdminCandidateSupportMessage={async (
            candidateUid,
            candidateName,
            candidateEmail,
            body,
          ) => {
            await handleSendCandidateSupportMessage({
              candidateUid,
              candidateName,
              candidateEmail,
              body,
            });
          }}
          onMarkAdminCandidateSupportRead={handleMarkCandidateSupportRead}
          onSaveCompanyInvoice={handleSaveCompanyInvoice}
          onNotify={showToast}
        />

        <EventFormModal
          isOpen={modalOpen}
          editingEvent={editingEvent}
          isAdmin={canWriteCms}
          isSaving={isSavingEvent}
          onClose={() => setModalOpen(false)}
          onSubmit={handleSaveEvent}
        />

        <JobVacancyFormModal
          isOpen={jobModalOpen}
          editingJob={editingJob}
          isSaving={isSavingJob}
          onClose={() => setJobModalOpen(false)}
          onSubmit={handleSaveJob}
        />

        {toastMessage && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-5 right-5 z-50 px-4 py-3 bg-[#062E54] text-white text-sm font-medium rounded-xl border border-white/15 shadow-lg max-w-sm print:hidden"
          >
            {toastMessage}
          </div>
        )}
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      <Navbar
        onNavigate={handleNavigate}
        onOpenEmployerPortal={openEmployerPortal}
        showEmployerButton={!(employerUser && !isAdmin)}
        loginLabel={isAdmin ? 'Admin CMS' : employerUser ? 'Portal Perusahaan' : 'Login'}
        onOpenAdmin={() => {
          if (isAdmin) {
            openAdminPage('recruitment_dashboard');
          } else if (employerUser) {
            openEmployerPortal();
          } else {
            openCandidatePortal({ mode: 'login' });
          }
        }}
      />

      <main className="flex-1">
        <HeroSection
          events={displayEvents}
          isUsingPreviewData={isUsingPreviewData}
          onNavigate={handleNavigate}
          onSelectQuarter={handleSelectQuarterFromHero}
        />

        <JobPortalSection
          jobs={displayJobs}
          companies={publicCompanies}
          isLoading={jobsLoading}
          isUsingPreviewJobs={isUsingPreviewJobs}
          errorMessage={jobsError}
          savedJobIds={new Set(savedJobs.map((s) => s.jobId))}
          onOpenAdmin={() => openAdminPage('jobs')}
          onOpenEmployerPortal={openEmployerPortal}
          onSubmitJobInquiry={handleRequestJobInquiry}
          onSubmitApplication={handleSubmitApplication}
          onOpenCandidatePortal={(job) => openCandidatePortal({ job, mode: 'register' })}
          onOpenCandidateRegister={(claim) => openCandidatePortal({ claim, mode: 'register' })}
          onToggleSaveJob={handleToggleSaveJob}
          onNotify={showToast}
        />

        <ProgramsSection
          events={displayEvents}
          onFilterByCategory={handleFilterByCategory}
        />

        <ProductsServicesSection
          cmsItems={cmsItems}
          onRequestConsultation={handleRequestConsultation}
          onRegisterScheme={handleRegisterBnspScheme}
        />

        <MasterPlannerSection
          events={displayEvents}
          isLoading={eventsLoading}
          isUsingPreviewData={isUsingPreviewData}
          errorMessage={eventsError}
          user={user}
          isAdmin={isAdmin}
          canWriteEvents={canWriteCms}
          authReady={authReady}
          isSeeding={isSeeding}
          missingS1WebinarCount={missingS1Webinars.length}
          isSeedingWebinars={isSeedingWebinars}
          onSeedS1Webinars={handleSeedS1Webinars}
          legacyTemplateCount={legacyTemplateEventsInDb.length}
          isDeletingLegacy={isDeletingLegacy}
          onDeleteLegacyTemplates={handleDeleteLegacyTemplates}
          filterCategory={filterCategory}
          filterQuarter={filterQuarter}
          filterStatus={filterStatus}
          filterFormat={filterFormat}
          onFilterCategoryChange={setFilterCategory}
          onFilterQuarterChange={setFilterQuarter}
          onFilterStatusChange={setFilterStatus}
          onFilterFormatChange={setFilterFormat}
          onSignIn={handleSignIn}
          onSignOut={handleSignOut}
          onSeedBaseline={handleSeedBaseline}
          onOpenCreate={() => {
            setEditingEvent(null);
            setModalOpen(true);
          }}
          onOpenEdit={(ev) => {
            setEditingEvent(ev);
            setModalOpen(true);
          }}
          onDeleteEvent={handleDeleteEvent}
          onOpenAdmin={() => openAdminPage('events')}
          onUpdateStatus={handleUpdateEventStatus}
          onRegisterEvent={handleRegisterEvent}
        />

        <LiveTranslateSection />

        <PartnershipSection
          events={displayEvents}
          isAdmin={canWriteCms}
          inquiries={inquiries}
          inquiriesLoading={inquiriesLoading}
          registrations={registrations}
          registrationsLoading={registrationsLoading}
          prefillRequest={prefillRequest}
          onSubmitInquiry={handleSubmitInquiry}
          onUpdateInquiryStatus={handleUpdateInquiryStatus}
          onDeleteInquiry={handleDeleteInquiry}
          onSubmitRegistration={handleSubmitRegistration}
          onUpdateRegistrationStatus={handleUpdateRegistrationStatus}
          onDeleteRegistration={handleDeleteRegistration}
        />

        <CareerBlogSection
          articles={articles}
          isLoading={articlesLoading}
          onOpenAdminBlog={() => openAdminPage('blog')}
        />

        <ContactSection onSubmitInquiry={handleSubmitInquiry} />
      </main>

      <Footer
        onNavigate={handleNavigate}
        onOpenEmployerPortal={openEmployerPortal}
        onOpenAdmin={() => openAdminPage('recruitment_dashboard')}
      />

      <EventFormModal
        isOpen={modalOpen}
        editingEvent={editingEvent}
        isAdmin={canWriteCms}
        isSaving={isSavingEvent}
        onClose={() => setModalOpen(false)}
        onSubmit={handleSaveEvent}
      />

      {/* Compact Floating WhatsApp Shortcut */}
      <a
        href={buildWhatsAppUrl(
          'Halo Karierku, saya ingin menanyakan informasi program dan event 2027.',
        )}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Hubungi Karierku melalui WhatsApp"
        title="Chat WhatsApp Karierku (081235804004)"
        className="fixed bottom-5 right-5 z-40 w-13 h-13 rounded-full bg-emerald-600 text-white shadow-lg hover:bg-emerald-700 hover:scale-105 transition-transform flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-emerald-600"
      >
        <WhatsAppIcon className="w-7 h-7" />
      </a>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 right-5 z-50 px-4 py-3 bg-[#062E54] text-white text-sm font-medium rounded-xl border border-white/15 shadow-lg max-w-sm"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <KarierkuApp />
    </ErrorBoundary>
  );
}
