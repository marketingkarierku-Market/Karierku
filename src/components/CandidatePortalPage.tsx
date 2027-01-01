import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import type { User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { OperationType, db, handleFirestoreError } from '../lib/firebase';
import {
  AlertTriangle,
  ArrowLeft,
  Bookmark,
  Briefcase,
  Building2,
  CalendarClock,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  ExternalLink,
  Eye,
  FileText,
  Lock,
  LogIn,
  LogOut,
  Mail,
  MapPin,
  Maximize2,
  MessageSquare,
  Minimize2,
  Pencil,
  Phone,
  RefreshCw,
  Save,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Sparkles,
  Trash2,
  User as UserIcon,
  UserPlus,
  Video,
  X,
} from 'lucide-react';
import {
  CONSULTING_AND_SOFTWARE,
  HR_CERT_OVERVIEW,
  HR_CERT_SCHEMES,
  HR_SERVICES_OVERVIEW,
} from '../data/karierkuCatalog';
import { ApplicationChatPanel } from './ApplicationChatPanel';
import { CandidateDocumentsTab, CandidatePreferencesTab } from './CandidateDocsAndPrefs';
import { CandidateProfileTab, PersonalInfoDrawer } from './CandidateProfileTab';
import { ChatNotificationBell, type ChatNotificationThread } from './ChatNotificationBell';
import {
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_ORDER,
  CATEGORY_LABELS,
  FORMAT_LABELS,
  JOB_TYPE_LABELS,
  JOB_WORK_MODE_LABELS,
  MEETING_MODE_LABELS,
  MEETING_STATUS_LABELS,
  calcCandidateProfileStrength,
  createEmptyCandidateProfileInput,
  formatChatTimestampId,
  formatDateRangeId,
  formatMeetingDateTimeId,
  formatTimestampId,
  getCompanyInitials,
  getInitials,
  isSafeCandidatePhotoUrl,
  parseCareerHistoryJson,
  parseCertificationsJson,
  parseEducationsJson,
  parseLanguagesJson,
  parseSkillsListJson,
  splitFullName,
  validateCandidateProfileInput,
  validateStrictEmail,
  type ApplicationMessageRecord,
  type CandidateProfileInput,
  type CandidateProfileRecord,
  type CandidateSupportMessageRecord,
  type CmsItemRecord,
  type Event2027Record,
  type InterviewMeetingRecord,
  type JobApplicationRecord,
  type JobVacancyRecord,
  type PendingClaimApplication,
  type SavedJobRecord,
  type TestSubmissionRecord,
} from '../types/karierku';

type PortalTab = 'produk' | 'aktivitas' | 'profil' | 'preferensi' | 'dokumen' | 'verifikasi' | 'visibilitas';
type ActivitySubTab = 'lamaran' | 'tersimpan' | 'loker';

interface CandidatePortalPageProps {
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  isEmployerAccount?: boolean;
  employerCompanyName?: string;
  employerLoading?: boolean;
  initialAuthMode?: 'register' | 'login';
  pendingClaimApp: PendingClaimApplication | null;
  targetJobToApply: JobVacancyRecord | null;
  profile: CandidateProfileRecord | null;
  profileLoading: boolean;
  applications: JobApplicationRecord[];
  applicationsLoading: boolean;
  interviews: InterviewMeetingRecord[];
  testSubmissions: TestSubmissionRecord[];
  savedJobs: SavedJobRecord[];
  activeJobs: JobVacancyRecord[];
  cmsItems?: CmsItemRecord[];
  events2027?: Event2027Record[];
  onBackHome: () => void;
  onOpenAdmin: () => void;
  onOpenEmployerPortal?: () => void;
  onNavigateHomeSection?: (hash: string) => void;
  onRegister: (input: {
    fullName: string;
    email: string;
    phone: string;
    password: string;
  }) => Promise<void>;
  onLogin: (email: string, password: string) => Promise<void>;
  onGoogleSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onResendVerification: () => Promise<void>;
  onRefreshUser: () => Promise<void>;
  onSaveProfile: (input: CandidateProfileInput) => Promise<void>;
  onQuickApplyWithProfile: (job: JobVacancyRecord) => Promise<string>;
  onRemoveSavedJob: (savedId: string) => Promise<void>;
  onClearTargetJob: () => void;
  onOpenTest: (testId: string) => void;
}

const PIPELINE_STEPS = APPLICATION_STATUS_ORDER.filter((s) => s !== 'ditolak');

function formatAuthErrorId(err: unknown): string {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code: unknown }).code)
      : '';
  switch (code) {
    case 'auth/email-already-in-use':
      return 'Email ini sudah terdaftar. Silakan masuk melalui tab Masuk.';
    case 'auth/invalid-email':
      return 'Format alamat email tidak valid.';
    case 'auth/weak-password':
      return 'Password terlalu lemah. Gunakan minimal 6 karakter.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email atau password tidak sesuai. Silakan periksa kembali.';
    case 'auth/too-many-requests':
      return 'Terlalu banyak percobaan. Tunggu beberapa saat lalu coba lagi.';
    case 'auth/operation-not-allowed':
      return 'Login Email/Password belum diaktifkan oleh administrator di Firebase Console (Authentication → Sign-in method → Email/Password). Sementara Anda dapat menggunakan Masuk dengan Google.';
    default:
      return err instanceof Error ? err.message : 'Terjadi kesalahan autentikasi. Silakan coba lagi.';
  }
}

export function CandidatePortalPage({
  user,
  authReady,
  isAdmin,
  isEmployerAccount = false,
  employerCompanyName = '',
  employerLoading = false,
  initialAuthMode = 'register',
  pendingClaimApp,
  targetJobToApply,
  profile,
  profileLoading,
  applications,
  applicationsLoading,
  interviews,
  testSubmissions,
  savedJobs,
  activeJobs,
  cmsItems = [],
  events2027 = [],
  onBackHome,
  onOpenAdmin,
  onOpenEmployerPortal,
  onNavigateHomeSection,
  onRegister,
  onLogin,
  onGoogleSignIn,
  onSignOut,
  onResendVerification,
  onRefreshUser,
  onSaveProfile,
  onQuickApplyWithProfile,
  onRemoveSavedJob,
  onClearTargetJob,
  onOpenTest,
}: CandidatePortalPageProps) {
  const [authMode, setAuthMode] = useState<'register' | 'login'>(
    pendingClaimApp ? 'register' : initialAuthMode,
  );
  const [regName, setRegName] = useState(pendingClaimApp?.fullName ?? '');
  const [regEmail, setRegEmail] = useState(pendingClaimApp?.email ?? '');
  const [regPhone, setRegPhone] = useState(pendingClaimApp?.phone ?? '');
  const [regPassword, setRegPassword] = useState('');
  const [regPasswordConfirm, setRegPasswordConfirm] = useState('');

  const [loginEmail, setLoginEmail] = useState(pendingClaimApp?.email ?? '');
  const [loginPassword, setLoginPassword] = useState('');

  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<PortalTab>('aktivitas');
  const [activitySubTab, setActivitySubTab] = useState<ActivitySubTab>('lamaran');
  const [expandedChatAppId, setExpandedChatAppId] = useState<string | null>(null);
  const [candidateMessages, setCandidateMessages] = useState<ApplicationMessageRecord[]>([]);
  const [candidateSupportMessages, setCandidateSupportMessages] = useState<CandidateSupportMessageRecord[]>([]);
  const [chatHubOpen, setChatHubOpen] = useState(false);
  const [chatHubMaximized, setChatHubMaximized] = useState(false);
  const [chatHubSelectedKey, setChatHubSelectedKey] = useState<string>('');
  const [chatHubSearch, setChatHubSearch] = useState('');
  const [adminChatDraft, setAdminChatDraft] = useState('');
  const [adminChatSending, setAdminChatSending] = useState(false);
  const [adminChatError, setAdminChatError] = useState<string | null>(null);
  const adminChatBottomRef = useRef<HTMLDivElement | null>(null);
  const [applyingJobId, setApplyingJobId] = useState<string | null>(null);
  const [appliedBanner, setAppliedBanner] = useState<string | null>(null);

  const [draft, setDraft] = useState<CandidateProfileInput>(() =>
    createEmptyCandidateProfileInput(
      user?.displayName ?? pendingClaimApp?.fullName ?? '',
      user?.email ?? pendingClaimApp?.email ?? '',
      pendingClaimApp?.phone ?? '',
    ),
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSavedNotice, setProfileSavedNotice] = useState<string | null>(null);
  const [resendingEmail, setResendingEmail] = useState(false);
  const [personalInfoOpen, setPersonalInfoOpen] = useState(false);

  useEffect(() => {
    if (pendingClaimApp) {
      setAuthMode('register');
      setRegName((curr) => curr || pendingClaimApp.fullName);
      setRegEmail((curr) => curr || pendingClaimApp.email);
      setRegPhone((curr) => curr || pendingClaimApp.phone);
      setLoginEmail((curr) => curr || pendingClaimApp.email);
    }
  }, [pendingClaimApp]);

  useEffect(() => {
    if (profile) {
      const sp = splitFullName(profile.fullName);
      setDraft({
        fullName: profile.fullName,
        firstName: profile.firstName ?? sp.firstName,
        lastName: profile.lastName ?? sp.lastName,
        email: profile.email,
        phone: profile.phone,
        phoneCountryCode: profile.phoneCountryCode ?? '+62',
        photoUrl: profile.photoUrl ?? '',
        city: profile.city,
        headline: profile.headline,
        bio: profile.bio,
        educationLevel: profile.educationLevel,
        institution: profile.institution,
        major: profile.major,
        graduationYear: profile.graduationYear,
        gpa: profile.gpa,
        experienceYears: profile.experienceYears,
        experienceSummary: profile.experienceSummary,
        skills: profile.skills,
        certifications: profile.certifications,
        cvUrl: profile.cvUrl,
        portfolioUrl: profile.portfolioUrl,
        linkedinUrl: profile.linkedinUrl,
        referencesText: profile.referencesText,
        availability: profile.availability,
        desiredRole: profile.desiredRole,
        desiredEmploymentType: profile.desiredEmploymentType,
        desiredLocation: profile.desiredLocation,
        expectedSalary: profile.expectedSalary,
        visibility: profile.visibility,
        openToWork: profile.openToWork,
        careerHistoryJson: profile.careerHistoryJson ?? '[]',
        educationsJson: profile.educationsJson ?? '[]',
        certificationsJson: profile.certificationsJson ?? '[]',
        skillsListJson: profile.skillsListJson ?? '[]',
        languagesJson: profile.languagesJson ?? '[]',
        instagramUrl: profile.instagramUrl ?? '',
        facebookUrl: profile.facebookUrl ?? '',
        otherSocialUrl: profile.otherSocialUrl ?? '',
        desiredRolesJson: profile.desiredRolesJson ?? '[]',
        desiredLocationsJson: profile.desiredLocationsJson ?? '[]',
      });
    } else if (user) {
      const base = createEmptyCandidateProfileInput(
        user.displayName ?? pendingClaimApp?.fullName ?? '',
        user.email ?? pendingClaimApp?.email ?? '',
        pendingClaimApp?.phone ?? '',
      );
      if (user.photoURL && isSafeCandidatePhotoUrl(user.photoURL)) {
        base.photoUrl = user.photoURL;
      }
      setDraft(base);
    }
  }, [profile, user, pendingClaimApp]);

  const strength = useMemo(() => calcCandidateProfileStrength(draft), [draft]);

  const appliedJobIds = useMemo(
    () => new Set(applications.map((a) => a.jobId || a.jobTitle.toLowerCase())),
    [applications],
  );

  // Real-time unread HR replies listener for candidate notification bell (owner-scoped single-field query)
  useEffect(() => {
    if (!user?.uid) {
      setCandidateMessages([]);
      return;
    }
    const q = query(
      collection(db, 'applicationMessages'),
      where('candidateUid', '==', user.uid),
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
        setCandidateMessages(list);
      },
      () => {
        // Silently ignore transient bell listener errors
      },
    );
    return () => unsubscribe();
  }, [user?.uid]);

  // Real-time Admin Web Karierku direct support chat listener for candidate
  useEffect(() => {
    if (!user?.uid) {
      setCandidateSupportMessages([]);
      return;
    }
    const q = query(
      collection(db, 'candidateSupportMessages'),
      where('candidateUid', '==', user.uid),
      limit(100),
    );
    const unsubscribe = onSnapshot(
      q,
      (snap) => {
        const list: CandidateSupportMessageRecord[] = [];
        snap.forEach((docSnap) => {
          list.push({
            ...(docSnap.data() as Omit<CandidateSupportMessageRecord, 'id'>),
            id: docSnap.id,
          });
        });
        setCandidateSupportMessages(list);
      },
      () => {
        // Silently ignore transient listener errors
      },
    );
    return () => unsubscribe();
  }, [user?.uid]);

  const {
    unreadByAppId,
    latestByAppId,
    totalUnreadHrChats,
    unreadAdminSupportCount,
    totalUnreadAllChats,
    unreadHeaderThreads,
    sortedAdminMessages,
  } = useMemo(() => {
    const appById = new Map(applications.map((a) => [a.id, a]));
    const countMap: Record<string, number> = {};
    const latestMap: Record<string, { body: string; sec: number; createdAt: unknown }> = {};
    const threadMap = new Map<string, ChatNotificationThread & { latestSec: number }>();
    let hrTotal = 0;

    const getSec = (ts: unknown): number => {
      if (!ts) return 0;
      if (ts instanceof Date) return ts.getTime() / 1000;
      if (typeof ts === 'object' && ts !== null && 'seconds' in ts) {
        return Number((ts as { seconds: number }).seconds);
      }
      return 0;
    };

    candidateMessages.forEach((msg) => {
      const sec = getSec(msg.createdAt);
      const prevLatest = latestMap[msg.applicationId];
      if (!prevLatest || sec >= prevLatest.sec) {
        latestMap[msg.applicationId] = { body: msg.body, sec, createdAt: msg.createdAt };
      }
      if (msg.senderRole !== 'admin' || msg.isRead) return;
      hrTotal += 1;
      countMap[msg.applicationId] = (countMap[msg.applicationId] ?? 0) + 1;
      const app = appById.get(msg.applicationId);
      const existing = threadMap.get(msg.applicationId);
      const isStatus = msg.senderName === 'Pembaruan Status Lamaran';
      if (!existing) {
        threadMap.set(msg.applicationId, {
          applicationId: msg.applicationId,
          title: msg.senderName || 'Tim HR Perusahaan',
          subtitle: app ? `${app.jobTitle} · ${app.companyName}` : 'Pembaruan Lamaran Anda',
          latestMessage: msg.body,
          latestCreatedAt: msg.createdAt,
          latestSec: sec,
          unreadCount: 1,
          isStatusUpdate: isStatus,
        });
      } else {
        existing.unreadCount += 1;
        if (sec >= existing.latestSec) {
          existing.title = msg.senderName || existing.title;
          existing.latestMessage = msg.body;
          existing.latestCreatedAt = msg.createdAt;
          existing.latestSec = sec;
          existing.isStatusUpdate = isStatus;
        }
      }
    });

    const sortedAdmin = [...candidateSupportMessages].sort(
      (a, b) => getSec(a.createdAt) - getSec(b.createdAt),
    );
    let adminUnread = 0;
    let latestAdminMsg: CandidateSupportMessageRecord | null = null;
    let latestAdminSec = 0;
    sortedAdmin.forEach((m) => {
      if (m.senderRole === 'admin' && !m.isRead) {
        adminUnread += 1;
        const sec = getSec(m.createdAt);
        if (!latestAdminMsg || sec >= latestAdminSec) {
          latestAdminMsg = m;
          latestAdminSec = sec;
        }
      }
    });

    if (adminUnread > 0 && latestAdminMsg) {
      const m = latestAdminMsg as CandidateSupportMessageRecord;
      threadMap.set('__admin_support__', {
        applicationId: '__admin_support__',
        title: m.senderName || 'Admin Web Karierku',
        subtitle: 'Admin Web Karierku → Pelamar',
        latestMessage: m.body,
        latestCreatedAt: m.createdAt,
        latestSec: latestAdminSec,
        unreadCount: adminUnread,
      });
    }

    const threads = Array.from(threadMap.values()).sort((a, b) => b.latestSec - a.latestSec);
    return {
      unreadByAppId: countMap,
      latestByAppId: latestMap,
      totalUnreadHrChats: hrTotal,
      unreadAdminSupportCount: adminUnread,
      totalUnreadAllChats: hrTotal + adminUnread,
      unreadHeaderThreads: threads,
      sortedAdminMessages: sortedAdmin,
    };
  }, [candidateMessages, candidateSupportMessages, applications]);

  const sortedHubApplications = useMemo(() => {
    const q = chatHubSearch.trim().toLowerCase();
    return [...applications]
      .filter((app) => {
        if (!q) return true;
        return (
          app.companyName.toLowerCase().includes(q) ||
          app.jobTitle.toLowerCase().includes(q) ||
          app.applicationNumber.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const ua = unreadByAppId[a.id] ?? 0;
        const ub = unreadByAppId[b.id] ?? 0;
        if (ub !== ua) return ub - ua;
        const sa = latestByAppId[a.id]?.sec ?? 0;
        const sb = latestByAppId[b.id]?.sec ?? 0;
        return sb - sa;
      });
  }, [applications, chatHubSearch, unreadByAppId, latestByAppId]);

  const openUnifiedChatHub = (targetKey?: string) => {
    if (targetKey) {
      setChatHubSelectedKey(targetKey);
    } else if (!chatHubSelectedKey) {
      if (unreadHeaderThreads.length > 0) {
        setChatHubSelectedKey(unreadHeaderThreads[0].applicationId);
      } else if (applications.length > 0) {
        setChatHubSelectedKey(applications[0].id);
      } else {
        setChatHubSelectedKey('__admin_support__');
      }
    }
    setChatHubOpen(true);
  };

  const handleOpenChatFromBell = (threadId: string) => {
    openUnifiedChatHub(threadId);
    if (threadId !== '__admin_support__') {
      setExpandedChatAppId(threadId);
    }
  };

  // Mark Admin Web Karierku replies as read when candidate views the Admin support tab in Unified Chat Hub
  useEffect(() => {
    if (!chatHubOpen || chatHubSelectedKey !== '__admin_support__' || !user?.uid) return;
    const unread = candidateSupportMessages.filter(
      (m) => m.senderRole === 'admin' && !m.isRead,
    );
    if (unread.length === 0) return;
    const batch = writeBatch(db);
    unread.slice(0, 40).forEach((m) => {
      batch.update(doc(db, 'candidateSupportMessages', m.id), { isRead: true });
    });
    void batch.commit().catch(() => {
      // ignore transient error
    });
  }, [chatHubOpen, chatHubSelectedKey, candidateSupportMessages, user?.uid]);

  useEffect(() => {
    if (chatHubOpen && chatHubSelectedKey === '__admin_support__') {
      adminChatBottomRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatHubOpen, chatHubSelectedKey, sortedAdminMessages.length]);

  const handleSendCandidateSupport = async (e: FormEvent) => {
    e.preventDefault();
    const text = adminChatDraft.trim();
    if (!text || !user?.uid || adminChatSending) return;
    const senderDisplayName =
      (profile?.fullName || user.displayName || user.email || 'Pelamar').trim().slice(0, 120);
    const emailClean = (user.email || profile?.email || '').trim().toLowerCase().slice(0, 160);
    const msgId = `csup-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    setAdminChatSending(true);
    setAdminChatError(null);
    try {
      await setDoc(doc(db, 'candidateSupportMessages', msgId), {
        candidateUid: user.uid,
        candidateName: senderDisplayName.length >= 2 ? senderDisplayName : 'Pelamar Karierku',
        candidateEmail: emailClean,
        senderRole: 'candidate',
        senderUid: user.uid,
        senderName: senderDisplayName.length >= 2 ? senderDisplayName : 'Pelamar Karierku',
        body: text.slice(0, 1500),
        isRead: false,
        createdAt: serverTimestamp(),
      });
      setAdminChatDraft('');
    } catch (err) {
      setAdminChatError('Gagal mengirim pesan ke Admin Web Karierku. Silakan coba lagi.');
      try {
        handleFirestoreError(err, OperationType.CREATE, `candidateSupportMessages/${msgId}`);
      } catch {
        // logged
      }
    } finally {
      setAdminChatSending(false);
    }
  };

  const handleRegisterSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    if (regName.trim().length < 2) {
      setAuthError('Nama lengkap minimal 2 karakter.');
      return;
    }
    const emailErr = validateStrictEmail(regEmail);
    if (emailErr) {
      setAuthError(emailErr);
      return;
    }
    if (regPhone.trim().length < 6) {
      setAuthError('Masukkan nomor telepon / WhatsApp yang valid.');
      return;
    }
    if (regPassword.length < 6) {
      setAuthError('Password minimal 6 karakter.');
      return;
    }
    if (regPassword !== regPasswordConfirm) {
      setAuthError('Konfirmasi password tidak cocok.');
      return;
    }

    setAuthSubmitting(true);
    try {
      await onRegister({
        fullName: regName.trim(),
        email: regEmail.trim().toLowerCase(),
        phone: regPhone.trim(),
        password: regPassword,
      });
    } catch (err) {
      setAuthError(formatAuthErrorId(err));
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleLoginSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const emailErr = validateStrictEmail(loginEmail);
    if (emailErr) {
      setAuthError(emailErr);
      return;
    }
    if (!loginPassword) {
      setAuthError('Password wajib diisi.');
      return;
    }
    setAuthSubmitting(true);
    try {
      await onLogin(loginEmail.trim().toLowerCase(), loginPassword);
    } catch (err) {
      setAuthError(formatAuthErrorId(err));
    } finally {
      setAuthSubmitting(false);
    }
  };

  const persistProfileDirect = async (next: CandidateProfileInput) => {
    setProfileError(null);
    setProfileSavedNotice(null);
    const sp = splitFullName(next.fullName);
    const cleaned: CandidateProfileInput = {
      ...next,
      fullName: next.fullName.trim(),
      firstName: (next.firstName ?? sp.firstName).trim().slice(0, 60),
      lastName: (next.lastName ?? sp.lastName).trim().slice(0, 60),
      email: (user?.email ?? next.email).trim().toLowerCase(),
      phone: next.phone.trim(),
      phoneCountryCode: (next.phoneCountryCode ?? '+62').trim() || '+62',
      photoUrl: (next.photoUrl ?? '').trim(),
      city: next.city.trim(),
      headline: next.headline.trim(),
      bio: next.bio.trim(),
      institution: next.institution.trim(),
      major: next.major.trim(),
      graduationYear: next.graduationYear.trim(),
      gpa: next.gpa.trim(),
      experienceYears: Math.max(0, Math.min(50, Math.trunc(Number(next.experienceYears) || 0))),
      experienceSummary: next.experienceSummary.trim(),
      skills: next.skills.trim(),
      certifications: next.certifications.trim(),
      cvUrl: next.cvUrl.trim(),
      portfolioUrl: next.portfolioUrl.trim(),
      linkedinUrl: next.linkedinUrl.trim(),
      referencesText: next.referencesText.trim(),
      availability: next.availability.trim(),
      desiredRole: next.desiredRole.trim(),
      desiredEmploymentType: next.desiredEmploymentType.trim(),
      desiredLocation: next.desiredLocation.trim(),
      expectedSalary: next.expectedSalary.trim(),
      careerHistoryJson: next.careerHistoryJson ?? '[]',
      educationsJson: next.educationsJson ?? '[]',
      certificationsJson: next.certificationsJson ?? '[]',
      skillsListJson: next.skillsListJson ?? '[]',
      languagesJson: next.languagesJson ?? '[]',
      instagramUrl: (next.instagramUrl ?? '').trim(),
      facebookUrl: (next.facebookUrl ?? '').trim(),
      otherSocialUrl: (next.otherSocialUrl ?? '').trim(),
      desiredRolesJson: next.desiredRolesJson ?? '[]',
      desiredLocationsJson: next.desiredLocationsJson ?? '[]',
    };
    const err = validateCandidateProfileInput(cleaned);
    if (err) {
      setProfileError(err);
      throw new Error(err);
    }
    setSavingProfile(true);
    try {
      await onSaveProfile(cleaned);
      setDraft(cleaned);
      setProfileSavedNotice('Profil kandidat berhasil disimpan.');
      window.setTimeout(() => setProfileSavedNotice(null), 3200);
    } catch (saveErr) {
      const msg =
        saveErr instanceof Error ? saveErr.message : 'Gagal menyimpan profil kandidat.';
      setProfileError(msg);
      throw saveErr;
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveProfileSubmit = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await persistProfileDirect(draft);
    } catch {
      // error already shown in profileError
    }
  };

  const handleOneClickApply = async (job: JobVacancyRecord) => {
    if (applyingJobId) return;
    setApplyingJobId(job.id);
    setAppliedBanner(null);
    try {
      const appNumber = await onQuickApplyWithProfile(job);
      setAppliedBanner(
        `Lamaran ke "${job.title}" di ${job.companyName} berhasil dikirim (${appNumber}).`,
      );
      if (targetJobToApply?.id === job.id) {
        onClearTargetJob();
      }
      setActiveTab('aktivitas');
      setActivitySubTab('lamaran');
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : 'Gagal mengirim lamaran cepat.',
      );
    } finally {
      setApplyingJobId(null);
    }
  };

  const handleResend = async () => {
    setResendingEmail(true);
    try {
      await onResendVerification();
    } finally {
      setResendingEmail(false);
    }
  };

  if (!authReady || (user && !isAdmin && employerLoading)) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <p className="text-sm font-medium text-slate-600">Memuat Portal Kandidat Karierku...</p>
      </div>
    );
  }

  // --- Shared Top Header ---
  const renderHeader = () => (
    <header className="sticky top-0 z-30 bg-[#083F70] text-white border-b border-white/10">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/assets/aistudio/Logo_Fixed_b71158ef.jpg"
            alt="Karierku"
            referrerPolicy="no-referrer"
            className="h-8 w-auto object-contain rounded-sm shrink-0"
          />
          <span className="text-sm font-semibold text-white/95 truncate">
            Portal Kandidat · Lamar Online
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {user && !isEmployerAccount && (
            <>
              <ChatNotificationBell
                threads={unreadHeaderThreads}
                totalUnread={totalUnreadAllChats}
                variant="dark"
                headerTitle="Notifikasi & Pesan"
                emptyText="Belum ada pesan atau pembaruan status baru."
                onSelectThread={handleOpenChatFromBell}
              />
              <button
                type="button"
                onClick={() => openUnifiedChatHub()}
                aria-label={`Chat Perusahaan & Admin${totalUnreadAllChats > 0 ? ` (${totalUnreadAllChats} belum dibaca)` : ''}`}
                className="relative inline-flex items-center gap-1.5 h-9 px-3 rounded-lg border border-white/25 text-white text-xs font-semibold hover:bg-white/10 transition-colors cursor-pointer shrink-0"
              >
                <MessageSquare className="w-4 h-4" />
                <span className="hidden sm:inline">Chat</span>
                {totalUnreadAllChats > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums ring-2 ring-white">
                    {totalUnreadAllChats > 99 ? '99+' : totalUnreadAllChats}
                  </span>
                )}
              </button>
            </>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenAdmin}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] cursor-pointer whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Panel Admin CMS
            </button>
          )}
          <button
            type="button"
            onClick={onBackHome}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white border border-white/25 rounded-lg hover:bg-white/10 cursor-pointer whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Kembali ke Website</span>
            <span className="sm:hidden">Beranda</span>
          </button>
        </div>
      </div>
    </header>
  );

  // --- SIGNED OUT: STEP 1 REGISTER / LOGIN ---
  if (!user) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        {renderHeader()}

        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div className="w-full max-w-4xl grid grid-cols-1 lg:grid-cols-12 bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
            {/* Left Karierku Steps Overview */}
            <aside className="lg:col-span-5 bg-[#062E54] text-white p-6 sm:p-8 flex flex-col justify-between gap-8">
              <div>
                <p className="text-xs font-semibold text-[#F5A600] tracking-wide uppercase">
                  Alur Lamar Online Karierku
                </p>
                <h1 className="mt-2 text-2xl font-bold leading-tight">
                  Satu Akun untuk Memantau Seluruh Proses Rekrutmen Anda
                </h1>
                <p className="mt-3 text-xs text-white/80 leading-relaxed">
                  Daftar sekali untuk melengkapi profil karier, memantau status lamaran secara
                  real-time, menerima undangan interview &amp; psikotes, serta berdiskusi langsung
                  dengan tim HR melalui chatbox terpadu.
                </p>

                <ol className="mt-6 space-y-4 text-xs">
                  <li className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-[#F5A600] text-[#062E54] font-bold flex items-center justify-center shrink-0">
                      1
                    </span>
                    <div>
                      <p className="font-semibold text-white">Registrasi Akun Pelamar</p>
                      <p className="text-white/70 mt-0.5">
                        Nama lengkap, email aktif, nomor telepon, dan password.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-white/15 text-white font-bold flex items-center justify-center shrink-0">
                      2
                    </span>
                    <div>
                      <p className="font-semibold text-white">Lengkapi Profil &amp; Dokumen</p>
                      <p className="text-white/70 mt-0.5">
                        Data pendidikan, pengalaman, keahlian, CV utama, preferensi gaji, dan
                        visibilitas profil.
                      </p>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded-full bg-white/15 text-white font-bold flex items-center justify-center shrink-0">
                      3
                    </span>
                    <div>
                      <p className="font-semibold text-white">Interview, Psikotes &amp; Chat HR</p>
                      <p className="text-white/70 mt-0.5">
                        Seluruh jadwal interview online/offline, psikotes, dan pesan rekrutmen
                        terintegrasi di portal ini.
                      </p>
                    </div>
                  </li>
                </ol>
              </div>

              <div className="pt-5 border-t border-white/15 text-xs space-y-2.5">
                <p className="text-white/70">Akses peran lainnya di ekosistem Karierku:</p>
                <div className="flex flex-col gap-2">
                  {onOpenEmployerPortal && (
                    <button
                      type="button"
                      onClick={onOpenEmployerPortal}
                      className="inline-flex items-center gap-1.5 font-semibold text-white hover:text-[#F5A600] cursor-pointer text-left"
                    >
                      <Building2 className="w-4 h-4 text-[#F5A600]" />
                      Masuk sebagai Perusahaan (Rekruter)
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onOpenAdmin}
                    className="inline-flex items-center gap-1.5 font-semibold text-[#F5A600] hover:underline cursor-pointer text-left"
                  >
                    <ShieldCheck className="w-4 h-4" />
                    Masuk sebagai Tim HR / Admin CMS
                  </button>
                </div>
              </div>
            </aside>

            {/* Right Auth Form */}
            <section className="lg:col-span-7 p-6 sm:p-8">
              {pendingClaimApp && (
                <div className="mb-5 p-3.5 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-900">
                  <p className="font-bold">
                    Hubungkan Lamaran Cepat Anda ({pendingClaimApp.applicationNumber})
                  </p>
                  <p className="mt-1 leading-relaxed">
                    Daftarkan akun dengan email <strong>{pendingClaimApp.email}</strong> agar
                    lamaran posisi <strong>{pendingClaimApp.jobTitle}</strong> di{' '}
                    <strong>{pendingClaimApp.companyName}</strong> langsung tersambung ke dashboard
                    status &amp; chatbox Anda.
                  </p>
                </div>
              )}

              {targetJobToApply && !pendingClaimApp && (
                <div className="mb-5 p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-700">
                  <p className="font-semibold text-[#083F70]">
                    Melamar Online: {targetJobToApply.title}
                  </p>
                  <p className="mt-0.5">
                    {targetJobToApply.companyName} · Silakan daftar atau masuk terlebih dahulu
                    untuk melanjutkan lamaran.
                  </p>
                </div>
              )}

              {/* Auth Mode Switch */}
              <div className="flex border-b border-slate-200 mb-6">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('register');
                    setAuthError(null);
                  }}
                  className={`flex-1 pb-3 text-sm font-semibold border-b-2 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    authMode === 'register'
                      ? 'border-[#083F70] text-[#083F70]'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <UserPlus className="w-4 h-4" />
                  Daftar Akun
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setAuthError(null);
                  }}
                  className={`flex-1 pb-3 text-sm font-semibold border-b-2 inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                    authMode === 'login'
                      ? 'border-[#083F70] text-[#083F70]'
                      : 'border-transparent text-slate-500 hover:text-slate-800'
                  }`}
                >
                  <LogIn className="w-4 h-4" />
                  Masuk
                </button>
              </div>

              {authError && (
                <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700 leading-relaxed">
                  {authError}
                </div>
              )}

              {authMode === 'register' ? (
                <form onSubmit={(e) => void handleRegisterSubmit(e)} className="space-y-4">
                  <div>
                    <label htmlFor="cand-reg-name" className="block text-xs font-semibold text-slate-700 mb-1">
                      Nama Lengkap *
                    </label>
                    <input
                      id="cand-reg-name"
                      type="text"
                      required
                      maxLength={120}
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Sesuai KTP / CV Anda"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="cand-reg-email" className="block text-xs font-semibold text-slate-700 mb-1">
                        Email Aktif *
                      </label>
                      <input
                        id="cand-reg-email"
                        type="email"
                        required
                        maxLength={160}
                        value={regEmail}
                        onChange={(e) => setRegEmail(e.target.value)}
                        placeholder="nama@email.com"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                      />
                    </div>
                    <div>
                      <label htmlFor="cand-reg-phone" className="block text-xs font-semibold text-slate-700 mb-1">
                        Nomor Telepon / WA *
                      </label>
                      <input
                        id="cand-reg-phone"
                        type="tel"
                        required
                        maxLength={32}
                        value={regPhone}
                        onChange={(e) => setRegPhone(e.target.value)}
                        placeholder="0812xxxxxxxx"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="cand-reg-pass" className="block text-xs font-semibold text-slate-700 mb-1">
                        Buat Password *
                      </label>
                      <input
                        id="cand-reg-pass"
                        type="password"
                        required
                        minLength={6}
                        value={regPassword}
                        onChange={(e) => setRegPassword(e.target.value)}
                        placeholder="Minimal 6 karakter"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                      />
                    </div>
                    <div>
                      <label htmlFor="cand-reg-pass2" className="block text-xs font-semibold text-slate-700 mb-1">
                        Ulangi Password *
                      </label>
                      <input
                        id="cand-reg-pass2"
                        type="password"
                        required
                        minLength={6}
                        value={regPasswordConfirm}
                        onChange={(e) => setRegPasswordConfirm(e.target.value)}
                        placeholder="Ketik ulang password"
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
                  >
                    {authSubmitting ? 'Mendaftarkan Akun...' : 'Daftar & Masuk Portal Kandidat'}
                  </button>
                </form>
              ) : (
                <form onSubmit={(e) => void handleLoginSubmit(e)} className="space-y-4">
                  <div>
                    <label htmlFor="cand-login-email" className="block text-xs font-semibold text-slate-700 mb-1">
                      Email *
                    </label>
                    <input
                      id="cand-login-email"
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="nama@email.com"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                    />
                  </div>
                  <div>
                    <label htmlFor="cand-login-pass" className="block text-xs font-semibold text-slate-700 mb-1">
                      Password *
                    </label>
                    <input
                      id="cand-login-pass"
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="Masukkan password Anda"
                      className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={authSubmitting}
                    className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
                  >
                    {authSubmitting ? 'Memeriksa Akun...' : 'Masuk ke Portal Kandidat'}
                  </button>
                </form>
              )}

              <div className="my-5 flex items-center gap-3">
                <span className="h-px flex-1 bg-slate-200" />
                <span className="text-[11px] text-slate-400 font-medium">atau masuk cepat dengan</span>
                <span className="h-px flex-1 bg-slate-200" />
              </div>

              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  void onGoogleSignIn().catch((err) => {
                    setAuthError(formatAuthErrorId(err));
                  });
                }}
                className="w-full py-2.5 px-4 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <Lock className="w-4 h-4 text-[#083F70]" />
                Lanjutkan dengan Akun Google
              </button>
            </section>
          </div>
        </main>
      </div>
    );
  }

  // --- STRICT ROLE SEPARATION: BLOCK COMPANY ACCOUNTS FROM ENTERING CANDIDATE PORTAL ---
  if (isEmployerAccount && !isAdmin) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col">
        {renderHeader()}

        <main className="flex-1 flex items-center justify-center p-4 sm:p-8">
          <div className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl shadow-sm p-6 sm:p-8 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-[#083F70]/10 text-[#083F70] flex items-center justify-center mb-5">
              <Building2 className="w-7 h-7" />
            </div>
            <h1 className="text-xl font-bold text-slate-900">
              Akun Terdaftar sebagai Perusahaan
            </h1>
            <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
              Akun <span className="font-semibold text-slate-900">{user.email}</span> terdaftar
              sebagai <span className="font-semibold text-slate-900">Pengelola Akun Perusahaan</span>
              {employerCompanyName ? ` (${employerCompanyName})` : ''}. Hak akses Perusahaan dan
              Pelamar/Kandidat dipisahkan sehingga akun ini tidak dapat masuk otomatis ke Portal
              Kandidat.
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              {onOpenEmployerPortal && (
                <button
                  type="button"
                  onClick={onOpenEmployerPortal}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer"
                >
                  <Building2 className="w-4 h-4" />
                  Buka Portal Perusahaan
                </button>
              )}
              <button
                type="button"
                onClick={() => void onSignOut()}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Keluar &amp; Masuk dengan Akun Pelamar
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="mt-1 text-xs font-semibold text-slate-500 hover:text-[#083F70] cursor-pointer"
              >
                Kembali ke Website Utama
              </button>
            </div>
          </div>
        </main>
      </div>
    );
  }

  // --- SIGNED IN: STEP 2 (PROFILE) & STEP 3 (ACTIVITY, INTERVIEWS, PSYCHOTEST, CHAT) ---
  const displayName = draft.fullName || user.displayName || user.email || 'Kandidat';
  const hasPhoto = isSafeCandidatePhotoUrl(draft.photoUrl);
  const checklist = [
    { label: 'Nama lengkap & nomor telepon aktif', ok: draft.fullName.trim().length >= 2 && draft.phone.trim().length >= 6 },
    { label: 'Foto profil pelamar', ok: hasPhoto },
    { label: 'Headline profesi & lokasi rumah', ok: draft.headline.trim().length >= 4 && draft.city.trim().length >= 2 },
    { label: 'Ringkasan pribadi (min. 20 karakter)', ok: draft.bio.trim().length >= 20 },
    { label: 'Riwayat karier / pengalaman kerja', ok: parseCareerHistoryJson(draft.careerHistoryJson).length > 0 || draft.experienceSummary.trim().length >= 15 || draft.experienceYears > 0 },
    { label: 'Informasi pendidikan', ok: parseEducationsJson(draft.educationsJson, draft).length > 0 || (draft.institution.trim().length >= 2 && draft.major.trim().length >= 2) },
    { label: 'Lisensi, sertifikasi, seminar atau pelatihan', ok: parseCertificationsJson(draft.certificationsJson).length > 0 || draft.certifications.trim().length >= 3 },
    { label: 'Keahlian utama', ok: parseSkillsListJson(draft.skillsListJson, draft.skills).length > 0 || draft.skills.trim().length >= 3 },
    { label: 'Bahasa yang dikuasai', ok: parseLanguagesJson(draft.languagesJson).length > 0 },
    { label: 'Tautan CV utama (HTTPS) atau preferensi posisi', ok: draft.cvUrl.trim().startsWith('https://') || draft.desiredRole.trim().length >= 2 },
  ];

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {renderHeader()}

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-6">
        {/* Profile Header Card — Name & details sit cleanly below the dark navy banner */}
        <section className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="h-24 sm:h-28 bg-[#062E54] relative overflow-hidden">
            <div className="absolute -right-8 -top-10 w-48 h-48 rounded-full bg-[#F5A600]/25" />
            <div className="absolute right-28 -bottom-16 w-36 h-36 rounded-full bg-[#083F70]" />
          </div>

          <div className="px-5 sm:px-8 pb-6 relative">
            {/* Avatar overlapping banner bottom edge + Top-right Edit pencil on white area */}
            <div className="flex items-end justify-between gap-4 -mt-12 mb-3 sm:mb-4 relative z-10">
              <button
                type="button"
                onClick={() => setPersonalInfoOpen(true)}
                aria-label="Perbarui foto profil"
                title="Perbarui foto profil"
                className="group relative w-24 h-24 rounded-2xl bg-[#083F70] text-white text-2xl font-bold flex items-center justify-center border-4 border-white shadow-md shrink-0 overflow-hidden cursor-pointer"
              >
                {hasPhoto ? (
                  <img
                    src={draft.photoUrl}
                    alt={displayName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{getInitials(displayName)}</span>
                )}
                <span className="absolute inset-0 bg-slate-900/55 opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity flex flex-col items-center justify-center gap-0.5 text-white">
                  <Camera className="w-5 h-5" />
                  <span className="text-[10px] font-semibold">Perbarui foto</span>
                </span>
              </button>

              <button
                type="button"
                onClick={() => setPersonalInfoOpen(true)}
                aria-label="Ubah info pribadi"
                title="Ubah info pribadi"
                className="mb-1 p-2 text-slate-600 hover:text-[#083F70] hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
              >
                <Pencil className="w-4 h-4" />
              </button>
            </div>

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-xl sm:text-2xl font-bold text-slate-900 break-words leading-tight">
                    {displayName}
                  </h1>
                  {draft.openToWork && (
                    <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-md">
                      Terbuka untuk Kerja
                    </span>
                  )}
                </div>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  {draft.headline || 'Lengkapi headline profesi Anda agar mudah dikenali tim HR'}
                </p>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    {draft.city || 'Lokasi belum diisi'}
                  </span>
                  <span className="inline-flex items-center gap-1.5 break-all">
                    <Mail className="w-3.5 h-3.5 text-slate-400" />
                    {user.email}
                  </span>
                  {draft.phone && (
                    <span className="inline-flex items-center gap-1.5">
                      <Phone className="w-3.5 h-3.5 text-slate-400" />
                      {draft.phone.startsWith('+')
                        ? draft.phone
                        : `${draft.phoneCountryCode || '+62'} ${draft.phone}`}
                    </span>
                  )}
                  {draft.linkedinUrl.startsWith('https://') && (
                    <a
                      href={draft.linkedinUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#083F70] hover:underline break-all"
                    >
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                      Profil LinkedIn
                    </a>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0 md:mr-8">
                <button
                  type="button"
                  onClick={() => setPersonalInfoOpen(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#083F70] bg-slate-50 border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Ubah info pribadi
                </button>

                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Keluar
                </button>
              </div>
            </div>

            {/* Navigation Tabs */}
            <nav
              aria-label="Menu Portal Kandidat"
              className="mt-6 -mb-6 flex items-center gap-1 overflow-x-auto border-t border-slate-100 pt-1"
            >
              {(
                [
                  { id: 'produk', label: 'Produk & Layanan', icon: Sparkles },
                  { id: 'aktivitas', label: 'Aktivitas & Lamaran', icon: Briefcase },
                  { id: 'profil', label: 'Profil', icon: UserIcon },
                  { id: 'preferensi', label: 'Preferensi', icon: Settings },
                  { id: 'dokumen', label: 'Dokumen', icon: FileText },
                  { id: 'verifikasi', label: 'Verifikasi', icon: ShieldCheck },
                  { id: 'visibilitas', label: 'Visibilitas', icon: Eye },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = activeTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setActiveTab(t.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-3 text-xs font-semibold border-b-2 transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'border-[#083F70] text-[#083F70]'
                        : 'border-transparent text-slate-500 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {t.label}
                  </button>
                );
              })}
            </nav>
          </div>
        </section>

        {/* Quick 1-Click Apply Banner if user navigated from a specific job */}
        {targetJobToApply && (
          <section className="p-4 sm:p-5 bg-amber-50 border border-amber-200 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-bold text-amber-900">
                Lanjutkan Lamar Online: {targetJobToApply.title}
              </p>
              <p className="text-xs text-amber-800">
                {targetJobToApply.companyName} · {targetJobToApply.location}. Data profil Anda (
                {strength.percent}% lengkap) akan langsung dikirim ke tim HR.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab('profil')}
                className="px-3.5 py-2 text-xs font-semibold text-amber-900 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 cursor-pointer"
              >
                Lengkapi Profil Dulu
              </button>
              <button
                type="button"
                disabled={applyingJobId === targetJobToApply.id}
                onClick={() => void handleOneClickApply(targetJobToApply)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                {applyingJobId === targetJobToApply.id ? 'Mengirim...' : 'Kirim Lamaran 1-Klik'}
              </button>
              <button
                type="button"
                onClick={onClearTargetJob}
                className="text-xs text-amber-800 hover:underline px-2 cursor-pointer"
              >
                Batal
              </button>
            </div>
          </section>
        )}

        {appliedBanner && (
          <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{appliedBanner}</span>
          </div>
        )}

        {profileError && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
            {profileError}
          </div>
        )}

        {profileSavedNotice && (
          <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {profileSavedNotice}
          </div>
        )}

        {/* Persistent Email Verification Banner for unverified Email/Password accounts */}
        {!user.emailVerified && (
          <section className="p-4 bg-amber-50 border border-amber-300 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-amber-900">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Email Anda Belum Diverifikasi ({user.email})</p>
                <p className="mt-0.5 text-amber-800">
                  Buka tautan verifikasi di kotak masuk / folder spam email Anda agar notifikasi
                  interview dan seleksi berjalan lancar.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={resendingEmail}
                onClick={() => void handleResend()}
                className="px-3 py-1.5 text-xs font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {resendingEmail ? 'Mengirim...' : 'Kirim Ulang Verifikasi'}
              </button>
              <button
                type="button"
                onClick={() => void onRefreshUser()}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-amber-900 bg-white border border-amber-300 rounded-lg hover:bg-amber-100 cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Sudah Verifikasi
              </button>
            </div>
          </section>
        )}

        {/* TAB 0: PRODUK & LAYANAN KARIERKU (Placed BEFORE Aktivitas & Lamaran) */}
        {activeTab === 'produk' && (() => {
          const publishedCms = cmsItems.filter((c) => c.isPublished);
          const publishedEvents = events2027.filter((ev) => ev.isPublished);
          const fallbackProducts = [
            HR_CERT_OVERVIEW,
            ...HR_CERT_SCHEMES,
            HR_SERVICES_OVERVIEW,
            ...CONSULTING_AND_SOFTWARE,
          ];
          const displayProducts =
            publishedCms.length > 0
              ? publishedCms.map((c) => ({
                  id: c.id,
                  label: c.numberLabel || 'PROGRAM',
                  title: c.title,
                  subtitle: c.subtitle,
                  description: c.description,
                  promoPrice: c.promoPrice,
                  originalPrice: c.originalPrice,
                  flyerImageUrl: c.flyerImageUrl,
                  ctaLabel: c.ctaLabel || 'Lihat & Daftar',
                }))
              : fallbackProducts.map((p) => ({
                  id: p.id,
                  label: p.number,
                  title: p.title,
                  subtitle: p.subtitle,
                  description: p.description,
                  promoPrice: p.singlePrice?.promo || p.pricing?.[0]?.promoPrice || '',
                  originalPrice: p.singlePrice?.original || p.pricing?.[0]?.originalPrice || '',
                  flyerImageUrl: p.flyerImageUrl,
                  ctaLabel: p.ctaLabel || 'Lihat & Daftar',
                }));

          return (
            <section className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-[#083F70]">
                    Katalog Resmi Karierku
                  </p>
                  <h2 className="mt-1 text-xl font-bold text-slate-900">
                    Produk, Sertifikasi BNSP &amp; Event 2027
                  </h2>
                  <p className="mt-1 text-xs text-slate-600 max-w-2xl">
                    Tingkatkan daya saing karier Anda melalui program sertifikasi profesi resmi,
                    pelatihan HR, serta webinar &amp; seminar Karierku 2027.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onNavigateHomeSection ? onNavigateHomeSection('#produk-layanan') : onBackHome()
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] cursor-pointer whitespace-nowrap shrink-0"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Buka Katalog di Website Utama
                </button>
              </div>

              {publishedEvents.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-slate-900">
                    Agenda Event &amp; Webinar Karierku 2027 ({publishedEvents.length})
                  </h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {publishedEvents.map((ev) => (
                      <article
                        key={ev.id}
                        className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                      >
                        <div>
                          <div className="flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500">
                            <span className="font-semibold text-[#083F70]">
                              {CATEGORY_LABELS[ev.category]}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{FORMAT_LABELS[ev.format]}</span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">{ev.quarter}</span>
                          </div>
                          <h4 className="mt-1.5 text-sm font-bold text-slate-900 leading-snug">
                            {ev.title}
                          </h4>
                          <p className="mt-1 text-xs text-slate-600 tabular-nums">
                            {formatDateRangeId(ev.dateStart, ev.dateEnd)} · {ev.location}
                          </p>
                          {ev.summary && (
                            <p className="mt-2 text-xs text-slate-600 line-clamp-2 leading-relaxed">
                              {ev.summary}
                            </p>
                          )}
                        </div>
                        <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                          <span className="text-xs font-mono font-semibold text-emerald-700 tabular-nums">
                            {ev.budgetIdr === 0 ? 'GRATIS / Free' : `Target ${ev.targetAttendees} peserta`}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              onNavigateHomeSection
                                ? onNavigateHomeSection('#kalender-2027')
                                : onBackHome()
                            }
                            className="text-xs font-semibold text-[#083F70] hover:underline cursor-pointer whitespace-nowrap"
                          >
                            Daftar Event →
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-slate-900">
                  Produk &amp; Program Pelatihan Unggulan ({displayProducts.length})
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {displayProducts.map((item) => (
                    <article
                      key={item.id}
                      className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between"
                    >
                      {item.flyerImageUrl && (
                        <div className="h-40 bg-slate-100 overflow-hidden border-b border-slate-100">
                          <img
                            src={item.flyerImageUrl}
                            alt={item.title}
                            className="w-full h-full object-cover object-top"
                          />
                        </div>
                      )}
                      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                        <div>
                          <p className="text-[11px] font-semibold text-[#083F70]">
                            {item.label}
                          </p>
                          <h4 className="mt-1 text-sm font-bold text-slate-900 leading-snug">
                            {item.title}
                          </h4>
                          {item.subtitle && (
                            <p className="mt-0.5 text-xs text-slate-500">{item.subtitle}</p>
                          )}
                          {item.description && (
                            <p className="mt-2 text-xs text-slate-600 line-clamp-3 leading-relaxed">
                              {item.description}
                            </p>
                          )}
                        </div>
                        <div className="pt-3 border-t border-slate-100 flex items-end justify-between gap-2">
                          <div className="min-w-0">
                            {item.originalPrice && (
                              <p className="text-[11px] text-slate-400 line-through tabular-nums">
                                {item.originalPrice}
                              </p>
                            )}
                            <p className="text-xs font-mono font-bold text-[#083F70] tabular-nums">
                              {item.promoPrice || 'Hubungi Tim Karierku'}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              onNavigateHomeSection
                                ? onNavigateHomeSection('#produk-layanan')
                                : onBackHome()
                            }
                            className="px-3 py-1.5 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer whitespace-nowrap shrink-0"
                          >
                            {item.ctaLabel}
                          </button>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              </div>
            </section>
          );
        })()}

        {/* TAB 1: AKTIVITAS & LAMARAN */}
        {activeTab === 'aktivitas' && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActivitySubTab('lamaran')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg border cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                  activitySubTab === 'lamaran'
                    ? 'bg-[#083F70] text-white border-[#083F70]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                <span>Lamaran Kerja ({applications.length})</span>
                {totalUnreadHrChats > 0 && (
                  <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                    {totalUnreadHrChats > 99 ? '99+' : totalUnreadHrChats}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={() => setActivitySubTab('tersimpan')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                  activitySubTab === 'tersimpan'
                    ? 'bg-[#083F70] text-white border-[#083F70]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Tersimpan ({savedJobs.length})
              </button>
              <button
                type="button"
                onClick={() => setActivitySubTab('loker')}
                className={`px-4 py-2 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                  activitySubTab === 'loker'
                    ? 'bg-[#083F70] text-white border-[#083F70]'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                Lowongan Aktif ({activeJobs.length})
              </button>
            </div>

            {activitySubTab === 'lamaran' && (
              <div className="space-y-4">
                {applicationsLoading ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
                    Memuat status lamaran Anda...
                  </div>
                ) : applications.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
                    <Briefcase className="w-8 h-8 text-slate-400 mx-auto" />
                    <p className="text-sm font-bold text-slate-800">Belum Ada Lamaran Tercatat</p>
                    <p className="text-xs text-slate-600 max-w-md mx-auto">
                      Lengkapi profil Anda lalu lamar posisi aktif langsung dari portal ini untuk
                      memantau progres seleksi, interview, psikotes, dan chat bersama HR.
                    </p>
                    <button
                      type="button"
                      onClick={() => setActivitySubTab('loker')}
                      className="px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer"
                    >
                      Lihat Lowongan Aktif
                    </button>
                  </div>
                ) : (
                  applications.map((app) => {
                    const appInterviews = interviews.filter(
                      (m) => m.applicationId === app.id || m.jobTitle === app.jobTitle,
                    );
                    const appSubmissions = testSubmissions.filter(
                      (s) =>
                        (app.assignedTestId && s.testId === app.assignedTestId) ||
                        s.applicationNumber === app.applicationNumber,
                    );
                    const isRejected = app.status === 'ditolak';
                    const currentStepIdx =
                      app.status === 'ditolak'
                        ? -1
                        : PIPELINE_STEPS.indexOf(app.status);
                    const chatOpen = expandedChatAppId === app.id;
                    const unreadHrCount = unreadByAppId[app.id] ?? 0;

                    return (
                      <article
                        key={app.id}
                        id={`cand-app-${app.id}`}
                        className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-[11px] font-mono text-slate-500">
                              {app.applicationNumber} · Dilamar {formatTimestampId(app.createdAt)}
                            </p>
                            <h3 className="mt-1 text-base font-bold text-slate-900">
                              {app.jobTitle}
                            </h3>
                            <p className="text-xs text-slate-600">{app.companyName}</p>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <span
                              className={`px-3 py-1 text-xs font-bold rounded-md ${
                                isRejected
                                  ? 'bg-red-50 text-red-700 border border-red-200'
                                  : app.status === 'diterima'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-[#083F70]/10 text-[#083F70]'
                              }`}
                            >
                              {APPLICATION_STATUS_LABELS[app.status]}
                            </span>

                            <button
                              type="button"
                              onClick={() =>
                                setExpandedChatAppId(chatOpen ? null : app.id)
                              }
                              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                                chatOpen
                                  ? 'bg-[#F5A600] text-[#062E54] border-[#F5A600]'
                                  : 'bg-white text-[#083F70] border-[#083F70]/30 hover:bg-slate-50'
                              }`}
                            >
                              <MessageSquare className="w-3.5 h-3.5" />
                              <span>{chatOpen ? 'Tutup Chat HR' : 'Chat HR'}</span>
                              {unreadHrCount > 0 && !chatOpen && (
                                <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                                  {unreadHrCount > 99 ? '99+' : unreadHrCount}
                                </span>
                              )}
                            </button>
                          </div>
                        </div>

                        {/* Status Stepper */}
                        {!isRejected && (
                          <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 pt-1">
                            {PIPELINE_STEPS.map((st, idx) => {
                              const done = idx <= currentStepIdx;
                              return (
                                <div key={st} className="space-y-1">
                                  <div
                                    className={`h-1.5 rounded-full ${
                                      done ? 'bg-[#083F70]' : 'bg-slate-200'
                                    }`}
                                  />
                                  <p
                                    className={`text-[10px] truncate ${
                                      idx === currentStepIdx
                                        ? 'font-bold text-[#083F70]'
                                        : done
                                          ? 'text-slate-600'
                                          : 'text-slate-400'
                                    }`}
                                  >
                                    {APPLICATION_STATUS_LABELS[st]}
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Linked Interview Invitations */}
                        {appInterviews.length > 0 && (
                          <div className="space-y-2 pt-2 border-t border-slate-100">
                            <p className="text-xs font-bold text-slate-800 inline-flex items-center gap-1.5">
                              <CalendarClock className="w-4 h-4 text-[#083F70]" />
                              Undangan Interview ({appInterviews.length})
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                              {appInterviews.map((mtg) => (
                                <div
                                  key={mtg.id}
                                  className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs space-y-1.5"
                                >
                                  <div className="flex items-start justify-between gap-2">
                                    <p className="font-bold text-slate-900">{mtg.title}</p>
                                    <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-white border border-slate-200 text-[#083F70] shrink-0">
                                      {MEETING_STATUS_LABELS[mtg.status]}
                                    </span>
                                  </div>
                                  <p className="text-slate-600">
                                    {formatMeetingDateTimeId(mtg.scheduledAt)} ·{' '}
                                    {MEETING_MODE_LABELS[mtg.mode]}
                                  </p>
                                  {mtg.meetingLinkOrLocation.startsWith('https://') ? (
                                    <a
                                      href={mtg.meetingLinkOrLocation}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-flex items-center gap-1 font-semibold text-[#083F70] hover:underline"
                                    >
                                      <Video className="w-3.5 h-3.5" />
                                      Buka Tautan Meeting
                                      <ExternalLink className="w-3 h-3" />
                                    </a>
                                  ) : (
                                    <p className="text-slate-700 font-medium">
                                      Lokasi: {mtg.meetingLinkOrLocation}
                                    </p>
                                  )}
                                  {mtg.notes && (
                                    <p className="text-[11px] text-slate-500">{mtg.notes}</p>
                                  )}
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Linked Psychotest Invitation */}
                        {(app.assignedTestId || appSubmissions.length > 0) && (
                          <div className="p-3.5 bg-amber-50/70 border border-amber-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                            <div className="flex items-start gap-2.5">
                              <ClipboardCheck className="w-4 h-4 text-[#083F70] mt-0.5 shrink-0" />
                              <div>
                                <p className="font-bold text-slate-900">
                                  Psikotes: {app.assignedTestTitle || appSubmissions[0]?.testTitle}
                                </p>
                                {appSubmissions.length > 0 ? (
                                  <p className="text-emerald-700 font-semibold mt-0.5">
                                    Selesai dikerjakan · Skor {appSubmissions[0].autoScore}/
                                    {appSubmissions[0].maxScore} (
                                    {appSubmissions[0].passed ? 'Memenuhi Standar' : 'Ditinjau HR'})
                                  </p>
                                ) : (
                                  <p className="text-slate-600 mt-0.5">
                                    Silakan kerjakan psikotes online langsung dari sistem Karierku.
                                  </p>
                                )}
                              </div>
                            </div>
                            {app.assignedTestId && (
                              <button
                                type="button"
                                onClick={() => onOpenTest(app.assignedTestId!)}
                                className="px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer shrink-0"
                              >
                                {appSubmissions.length > 0 ? 'Buka Ulang Test' : 'Kerjakan Psikotes'}
                              </button>
                            )}
                          </div>
                        )}

                        {/* Real-time 2-Way Chatbox */}
                        {chatOpen && (
                          <div className="pt-2">
                            <ApplicationChatPanel
                              applicationId={app.id}
                              candidateUid={user.uid}
                              companyId={app.companyId}
                              senderRole="candidate"
                              senderName={displayName}
                              counterpartyLabel={`Chat HR — ${app.jobTitle} (${app.companyName})`}
                            />
                          </div>
                        )}
                      </article>
                    );
                  })
                )}
              </div>
            )}

            {activitySubTab === 'tersimpan' && (
              <div className="space-y-3">
                {savedJobs.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-xs text-slate-500">
                    <Bookmark className="w-7 h-7 text-slate-400 mx-auto mb-2" />
                    Belum ada lowongan yang disimpan. Klik ikon simpan pada daftar lowongan di
                    halaman Job Portal.
                  </div>
                ) : (
                  savedJobs.map((sj) => {
                    const matched = activeJobs.find((j) => j.id === sj.jobId);
                    const alreadyApplied =
                      appliedJobIds.has(sj.jobId) || appliedJobIds.has(sj.jobTitle.toLowerCase());
                    return (
                      <div
                        key={sj.id}
                        className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">{sj.jobTitle}</h3>
                          <p className="text-xs text-slate-600">
                            {sj.companyName} · {sj.location}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {matched && !alreadyApplied && (
                            <button
                              type="button"
                              disabled={applyingJobId === matched.id}
                              onClick={() => void handleOneClickApply(matched)}
                              className="px-3.5 py-2 text-xs font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] cursor-pointer"
                            >
                              {applyingJobId === matched.id ? 'Mengirim...' : 'Lamar 1-Klik'}
                            </button>
                          )}
                          {alreadyApplied && (
                            <span className="text-xs font-semibold text-emerald-700 px-2">
                              Sudah Dilamar
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => void onRemoveSavedJob(sj.id)}
                            className="p-2 text-slate-400 hover:text-red-600 rounded-lg border border-slate-200 cursor-pointer"
                            aria-label="Hapus dari tersimpan"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )}

            {activitySubTab === 'loker' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {activeJobs.map((job) => {
                  const alreadyApplied =
                    appliedJobIds.has(job.id) || appliedJobIds.has(job.title.toLowerCase());
                  return (
                    <div
                      key={job.id}
                      className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                    >
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{job.title}</h3>
                        <p className="text-xs text-slate-600 mt-0.5">
                          {job.companyName} · {job.location}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-1">
                          {JOB_TYPE_LABELS[job.employmentType]} ·{' '}
                          {JOB_WORK_MODE_LABELS[job.workMode]}
                        </p>
                      </div>
                      <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-100">
                        <span className="text-[11px] font-mono text-slate-600">
                          {job.salaryRange || 'Kompetitif'}
                        </span>
                        {alreadyApplied ? (
                          <span className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            Sudah Dilamar
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={applyingJobId === job.id}
                            onClick={() => void handleOneClickApply(job)}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
                          >
                            <Send className="w-3.5 h-3.5" />
                            {applyingJobId === job.id ? 'Mengirim...' : 'Lamar 1-Klik'}
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* TAB 2: PROFIL (6 STRUCTURED SECTIONS WITH SLIDE-OVER DRAWERS) */}
        {activeTab === 'profil' && (
          <CandidateProfileTab
            draft={draft}
            applicationsCount={applications.length}
            interviewsCount={interviews.length}
            unreadHrChatsCount={totalUnreadHrChats}
            onSaveProfile={persistProfileDirect}
            onJumpToActivity={() => {
              setActiveTab('aktivitas');
              setActivitySubTab('lamaran');
            }}
            onJumpToVisibility={() => setActiveTab('visibilitas')}
          />
        )}

        {/* TAB 3–4 & 6: PROFILE FORM SECTIONS */}
        {(activeTab === 'preferensi' ||
          activeTab === 'dokumen' ||
          activeTab === 'visibilitas') && (
          <form
            onSubmit={(e) => void handleSaveProfileSubmit(e)}
            className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 space-y-6"
          >
            {profileLoading && (
              <p className="text-xs text-slate-500">Memuat data profil tersimpan...</p>
            )}

            {activeTab === 'preferensi' && (
              <CandidatePreferencesTab draft={draft} setDraft={setDraft} />
            )}

            {activeTab === 'dokumen' && (
              <CandidateDocumentsTab
                uid={user.uid}
                draft={draft}
                setDraft={setDraft}
                onNotify={(msg) => {
                  setProfileSavedNotice(msg);
                  window.setTimeout(() => setProfileSavedNotice(null), 3200);
                }}
              />
            )}

            {activeTab === 'visibilitas' && (
              <div className="space-y-5">
                <div>
                  <h2 className="text-lg font-bold text-slate-900">Visibilitas Profil &amp; Status Kerja</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Atur siapa saja yang dapat melihat profil Anda di ekosistem rekrutmen Karierku.
                  </p>
                </div>

                <div className="space-y-3">
                  <label className="flex items-start gap-3 p-4 border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50">
                    <input
                      type="radio"
                      name="visibility"
                      checked={draft.visibility === 'public'}
                      onChange={() => setDraft((p) => ({ ...p, visibility: 'public' }))}
                      className="mt-1"
                    />
                    <div className="text-xs">
                      <p className="font-bold text-slate-900">Standar — Terlihat oleh Tim HR Terverifikasi</p>
                      <p className="text-slate-600 mt-0.5">
                        Profil Anda dapat dipertimbangkan untuk peluang kerja baru yang sesuai
                        dengan keahlian Anda.
                      </p>
                    </div>
                  </label>
                  <label className="flex items-start gap-3 p-4 border border-slate-200 rounded-xl cursor-pointer hover:bg-slate-50">
                    <input
                      type="radio"
                      name="visibility"
                      checked={draft.visibility === 'apply_only'}
                      onChange={() => setDraft((p) => ({ ...p, visibility: 'apply_only' }))}
                      className="mt-1"
                    />
                    <div className="text-xs">
                      <p className="font-bold text-slate-900">Privat — Hanya untuk Lowongan yang Saya Lamar</p>
                      <p className="text-slate-600 mt-0.5">
                        Profil Anda hanya tampil bagi tim HR pada posisi yang Anda lamar secara
                        langsung.
                      </p>
                    </div>
                  </label>
                </div>

                <label className="flex items-center justify-between gap-4 p-4 bg-slate-50 border border-slate-200 rounded-xl cursor-pointer">
                  <div className="text-xs">
                    <p className="font-bold text-slate-900">Tandai &quot;Terbuka untuk Kerja&quot;</p>
                    <p className="text-slate-600 mt-0.5">
                      Menunjukkan bahwa Anda siap dihubungi untuk peluang interview baru.
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={draft.openToWork}
                    onChange={(e) => setDraft((p) => ({ ...p, openToWork: e.target.checked }))}
                    className="w-5 h-5 accent-[#083F70]"
                  />
                </label>
              </div>
            )}

            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                type="submit"
                disabled={savingProfile}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {savingProfile ? 'Menyimpan...' : 'Simpan Perubahan Profil'}
              </button>
            </div>
          </form>
        )}

        {/* TAB 5: VERIFIKASI */}
        {activeTab === 'verifikasi' && (
          <section className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-8 space-y-6">
            <div>
              <h2 className="text-lg font-bold text-slate-900">Verifikasi Akun &amp; Kesiapan Profil</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Email terverifikasi memastikan Anda selalu menerima pembaruan resmi dari tim
                rekrutmen Karierku.
              </p>
            </div>

            <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <ShieldCheck
                  className={`w-5 h-5 mt-0.5 shrink-0 ${
                    user.emailVerified ? 'text-emerald-600' : 'text-amber-600'
                  }`}
                />
                <div className="text-xs">
                  <p className="font-bold text-slate-900">
                    {user.emailVerified
                      ? 'Alamat Email Terverifikasi'
                      : 'Alamat Email Belum Diverifikasi'}
                  </p>
                  <p className="text-slate-600 mt-0.5">{user.email}</p>
                </div>
              </div>
              {!user.emailVerified && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={resendingEmail}
                    onClick={() => void handleResend()}
                    className="px-3.5 py-2 text-xs font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] disabled:opacity-60 cursor-pointer"
                  >
                    {resendingEmail ? 'Mengirim...' : 'Kirim Ulang Verifikasi'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void onRefreshUser()}
                    className="inline-flex items-center gap-1 px-3 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Segarkan
                  </button>
                </div>
              )}
            </div>

            <div className="space-y-2.5">
              <h3 className="text-sm font-bold text-slate-900">
                Daftar Kelengkapan Profil ({strength.completedCount}/{strength.totalCount})
              </h3>
              <ul className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                {checklist.map((item) => (
                  <li
                    key={item.label}
                    className="px-4 py-3 text-xs flex items-center justify-between gap-3 bg-white"
                  >
                    <span className={item.ok ? 'text-slate-800 font-medium' : 'text-slate-500'}>
                      {item.label}
                    </span>
                    <span
                      className={`text-[11px] font-semibold shrink-0 ${
                        item.ok ? 'text-emerald-700' : 'text-amber-700'
                      }`}
                    >
                      {item.ok ? 'Lengkap' : 'Belum diisi'}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}
      </main>

      {/* Header Slide-Over Drawer: Ubah info pribadi & Perbarui foto */}
      <PersonalInfoDrawer
        open={personalInfoOpen}
        draft={draft}
        userEmail={user.email ?? draft.email}
        onClose={() => setPersonalInfoOpen(false)}
        onSave={persistProfileDirect}
      />

      {/* Unified Multi-Company & Admin Web Karierku Chat Hub */}
      {chatHubOpen && (() => {
        const selectedHubApp =
          applications.find((a) => a.id === chatHubSelectedKey) ?? null;
        const showAdminThread =
          !chatHubSearch.trim() ||
          'admin web karierku'.includes(chatHubSearch.trim().toLowerCase()) ||
          'bantuan sistem'.includes(chatHubSearch.trim().toLowerCase());
        const latestAdminSupportMsg = sortedAdminMessages[sortedAdminMessages.length - 1] ?? null;

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Pusat Chat Perusahaan dan Admin Karierku"
            onClick={() => setChatHubOpen(false)}
            className={`fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 ${
              chatHubMaximized ? 'p-0' : 'p-4'
            }`}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className={`bg-white flex flex-col overflow-hidden transition-all duration-150 ${
                chatHubMaximized
                  ? 'w-screen h-screen rounded-none border-0 shadow-none'
                  : 'w-full max-w-5xl h-[82vh] max-h-[760px] rounded-2xl border border-slate-200 shadow-2xl'
              }`}
            >
              {/* Hub Top Bar */}
              <div className="px-5 py-3.5 bg-[#083F70] text-white flex items-center justify-between gap-4 shrink-0">
                <div className="flex items-center gap-2.5 min-w-0">
                  <MessageSquare className="w-5 h-5 text-[#F5A600] shrink-0" />
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold truncate">
                      Pusat Chat Pelamar — Gabungan Semua Perusahaan &amp; Admin Karierku
                    </h2>
                    <p className="text-[11px] text-white/75 truncate">
                      {applications.length} lamaran perusahaan aktif · terhubung real-time
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setChatHubMaximized(false)}
                    disabled={!chatHubMaximized}
                    title="Minimize (ukuran popup)"
                    aria-label="Minimize ke ukuran popup"
                    className={`p-1.5 rounded-lg transition-colors ${
                      !chatHubMaximized
                        ? 'text-[#F5A600] bg-white/15 cursor-default'
                        : 'text-white/80 hover:bg-white/10 cursor-pointer'
                    }`}
                  >
                    <Minimize2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setChatHubMaximized(true)}
                    disabled={chatHubMaximized}
                    title="Maximize (tampilan layar penuh)"
                    aria-label="Maximize ke tampilan layar penuh"
                    className={`p-1.5 rounded-lg transition-colors ${
                      chatHubMaximized
                        ? 'text-[#F5A600] bg-white/15 cursor-default'
                        : 'text-white/80 hover:bg-white/10 cursor-pointer'
                    }`}
                  >
                    <Maximize2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setChatHubOpen(false)}
                    aria-label="Tutup Pusat Chat"
                    className="p-1.5 text-white/85 hover:bg-white/10 rounded-lg cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {/* Split-Pane Inbox */}
              <div className="flex-1 min-h-0 grid grid-cols-1 md:grid-cols-12">
                {/* Left Thread List */}
                <aside className="md:col-span-4 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col min-h-0 bg-slate-50/40">
                  <div className="p-3 border-b border-slate-200 bg-white">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        type="search"
                        value={chatHubSearch}
                        onChange={(e) => setChatHubSearch(e.target.value)}
                        placeholder="Cari perusahaan, posisi, atau Admin..."
                        className="w-full h-9 pl-8 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                      />
                    </div>
                  </div>

                  <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
                    {showAdminThread && (
                      <button
                        type="button"
                        onClick={() => setChatHubSelectedKey('__admin_support__')}
                        className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-slate-50 cursor-pointer transition-colors ${
                          chatHubSelectedKey === '__admin_support__'
                            ? 'bg-amber-50/70 border-l-4 border-[#F5A600]'
                            : ''
                        }`}
                      >
                        <span className="w-9 h-9 rounded-lg bg-[#083F70] text-[#F5A600] flex items-center justify-center shrink-0">
                          <ShieldCheck className="w-4 h-4" />
                        </span>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <p className="text-xs font-bold text-slate-900 truncate">
                              Admin Web Karierku
                            </p>
                            {unreadAdminSupportCount > 0 && (
                              <span className="px-1.5 py-0.5 text-[10px] font-bold bg-red-600 text-white rounded-full tabular-nums shrink-0">
                                {unreadAdminSupportCount}
                              </span>
                            )}
                          </div>
                          <p className="text-[11px] text-[#083F70] font-medium truncate">
                            Pemilik System · Bantuan Pelamar
                          </p>
                          <p className="text-[11px] text-slate-500 truncate mt-0.5">
                            {latestAdminSupportMsg
                              ? latestAdminSupportMsg.body
                              : 'Hubungi admin platform secara real-time'}
                          </p>
                        </div>
                      </button>
                    )}

                    <div className="px-4 py-2 bg-slate-100/80 text-[10px] font-bold uppercase tracking-wider text-slate-500">
                      Perusahaan yang Dilamar ({sortedHubApplications.length})
                    </div>

                    {sortedHubApplications.length === 0 ? (
                      <p className="p-5 text-xs text-slate-500 text-center">
                        {applications.length === 0
                          ? 'Belum ada lamaran kerja. Lamar lowongan terlebih dahulu untuk chat dengan HR perusahaan.'
                          : 'Tidak ada perusahaan atau posisi yang cocok dengan pencarian.'}
                      </p>
                    ) : (
                      sortedHubApplications.map((app) => {
                        const active = chatHubSelectedKey === app.id;
                        const unread = unreadByAppId[app.id] ?? 0;
                        const latest = latestByAppId[app.id];
                        return (
                          <button
                            key={app.id}
                            type="button"
                            onClick={() => setChatHubSelectedKey(app.id)}
                            className={`w-full text-left px-4 py-3 flex items-start gap-3 hover:bg-slate-50 cursor-pointer transition-colors ${
                              active ? 'bg-sky-50/80 border-l-4 border-[#083F70]' : ''
                            }`}
                          >
                            <span className="w-9 h-9 rounded-lg bg-[#083F70]/10 text-[#083F70] text-xs font-bold flex items-center justify-center shrink-0">
                              {getCompanyInitials(app.companyName)}
                            </span>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <p className="text-xs font-bold text-slate-900 truncate">
                                  {app.companyName}
                                </p>
                                {unread > 0 && (
                                  <span className="px-1.5 py-0.5 text-[10px] font-bold bg-red-600 text-white rounded-full tabular-nums shrink-0">
                                    {unread}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] font-medium text-[#083F70] truncate">
                                {app.jobTitle} · {APPLICATION_STATUS_LABELS[app.status]}
                              </p>
                              <p className="text-[11px] text-slate-500 truncate mt-0.5">
                                {latest
                                  ? latest.body
                                  : `Kode ${app.applicationNumber} · Belum ada pesan`}
                              </p>
                            </div>
                          </button>
                        );
                      })
                    )}
                  </div>
                </aside>

                {/* Right Conversation Area */}
                <section className="md:col-span-8 flex flex-col min-h-0 bg-white">
                  {chatHubSelectedKey === '__admin_support__' ? (
                    <>
                      <div className="px-5 py-3.5 border-b border-slate-200 bg-slate-50 flex items-center justify-between gap-3 shrink-0">
                        <div>
                          <p className="text-sm font-bold text-slate-900">
                            Admin Web Karierku (Pemilik System)
                          </p>
                          <p className="text-[11px] text-emerald-700 font-semibold">
                            Bantuan Langsung Portal Pelamar · Real-time
                          </p>
                        </div>
                      </div>

                      <div className="flex-1 p-4 sm:p-5 space-y-3 overflow-y-auto bg-slate-50/40">
                        {sortedAdminMessages.length === 0 ? (
                          <div className="text-center py-12 space-y-2">
                            <MessageSquare className="w-8 h-8 text-slate-300 mx-auto" />
                            <p className="text-xs font-semibold text-slate-700">
                              Belum ada percakapan dengan Admin Web Karierku
                            </p>
                            <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
                              Tanyakan kendala akun, verifikasi, atau informasi lowongan kerja kepada
                              Admin Karierku di bawah ini.
                            </p>
                          </div>
                        ) : (
                          sortedAdminMessages.map((m) => {
                            const isMine = m.senderRole === 'candidate';
                            return (
                              <div
                                key={m.id}
                                className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                              >
                                <div
                                  className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-xs space-y-1 ${
                                    isMine
                                      ? 'bg-[#083F70] text-white rounded-br-sm'
                                      : 'bg-white border border-slate-200 text-slate-800 rounded-bl-sm'
                                  }`}
                                >
                                  <p
                                    className={`text-[10px] font-semibold ${
                                      isMine ? 'text-[#F5A600]' : 'text-[#083F70]'
                                    }`}
                                  >
                                    {m.senderName} ·{' '}
                                    {isMine ? 'Pelamar' : 'Admin Web Karierku'}
                                  </p>
                                  <p className="whitespace-pre-wrap leading-relaxed">{m.body}</p>
                                  <p
                                    className={`text-[10px] ${
                                      isMine ? 'text-white/60' : 'text-slate-400'
                                    }`}
                                  >
                                    {formatChatTimestampId(m.createdAt)}
                                  </p>
                                </div>
                              </div>
                            );
                          })
                        )}
                        <div ref={adminChatBottomRef} />
                      </div>

                      {adminChatError && (
                        <div className="px-4 py-2 bg-red-50 border-t border-red-200 text-xs text-red-700">
                          {adminChatError}
                        </div>
                      )}

                      <form
                        onSubmit={(e) => void handleSendCandidateSupport(e)}
                        className="p-3.5 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0"
                      >
                        <input
                          type="text"
                          value={adminChatDraft}
                          maxLength={1500}
                          disabled={adminChatSending}
                          onChange={(e) => setAdminChatDraft(e.target.value)}
                          placeholder="Tulis pesan untuk Admin Web Karierku..."
                          className="flex-1 h-10 px-3.5 text-xs bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
                        />
                        <button
                          type="submit"
                          disabled={adminChatSending || !adminChatDraft.trim()}
                          className="inline-flex items-center gap-1.5 h-10 px-4 text-xs font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] disabled:opacity-50 cursor-pointer shrink-0"
                        >
                          <Send className="w-3.5 h-3.5" />
                          {adminChatSending ? 'Mengirim...' : 'Kirim'}
                        </button>
                      </form>
                    </>
                  ) : selectedHubApp ? (
                    <div className="flex-1 flex flex-col min-h-0 p-4 overflow-y-auto space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                        <div>
                          <h3 className="text-sm font-bold text-slate-900">
                            {selectedHubApp.companyName}
                          </h3>
                          <p className="text-xs text-slate-600">
                            {selectedHubApp.jobTitle} · {selectedHubApp.applicationNumber}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setChatHubOpen(false);
                            setActiveTab('aktivitas');
                            setActivitySubTab('lamaran');
                            setExpandedChatAppId(selectedHubApp.id);
                            window.setTimeout(() => {
                              document
                                .getElementById(`cand-app-${selectedHubApp.id}`)
                                ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
                            }, 80);
                          }}
                          className="text-xs font-semibold text-[#083F70] hover:underline cursor-pointer"
                        >
                          Lihat Detail Lamaran →
                        </button>
                      </div>
                      <ApplicationChatPanel
                        applicationId={selectedHubApp.id}
                        candidateUid={user.uid}
                        companyId={selectedHubApp.companyId}
                        senderRole="candidate"
                        senderName={displayName}
                        counterpartyLabel={`Chat HR — ${selectedHubApp.jobTitle} (${selectedHubApp.companyName})`}
                      />
                    </div>
                  ) : (
                    <div className="flex-1 flex items-center justify-center p-8 text-center text-xs text-slate-500">
                      Pilih percakapan perusahaan atau Admin Web Karierku di sebelah kiri untuk mulai berkomunikasi.
                    </div>
                  )}
                </section>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
