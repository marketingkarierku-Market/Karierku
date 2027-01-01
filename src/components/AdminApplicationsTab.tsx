import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, getDoc, getDocs, limit, orderBy, query, where } from 'firebase/firestore';
import {
  Award,
  Briefcase,
  CalendarPlus,
  ClipboardCheck,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  GraduationCap,
  Mail,
  MapPin,
  MessageSquare,
  Save,
  Search,
  Star,
  Trash2,
  UserCheck,
  XCircle,
} from 'lucide-react';
import { db } from '../lib/firebase';
import { ApplicationChatPanel } from './ApplicationChatPanel';
import { resolveResumeDataUrl, triggerDownloadDataUrl } from './CandidateDocsAndPrefs';
import { CandidateFullProfileModal } from './CandidateFullProfileModal';
import { ResumePreviewModal, type PreviewTarget } from './ResumePreviewModal';
import { WhatsAppIcon } from './SocialLinks';
import {
  APPLICATION_STATUS_LABELS,
  APPLICATION_STATUS_ORDER,
  RESUME_MAX_COUNT,
  calcCandidateProfileStrength,
  exportApplicationsCsv,
  formatChatTimestampId,
  formatFileSizeId,
  formatTimestampId,
  getInitials,
  isSafeCandidatePhotoUrl,
  parseCareerHistoryJson,
  parseCertificationsJson,
  parseEducationsJson,
  parseLanguagesJson,
  parseSkillsListJson,
  type ApplicationStatus,
  type CandidateProfileRecord,
  type CandidateResumeRecord,
  type JobApplicationRecord,
  type PsychotestRecord,
} from '../types/karierku';

interface AdminApplicationsTabProps {
  applications: JobApplicationRecord[];
  psychotests?: PsychotestRecord[];
  adminDisplayName?: string;
  isLoading: boolean;
  canWrite: boolean;
  initialJobFilter?: string;
  initialStatusFilter?: ApplicationStatus | 'all';
  initialSelectedAppId?: string | null;
  initialDetailTab?: 'profil' | 'cv' | 'nilai' | 'chat' | null;
  fallbackCompanyId?: string;
  unreadByAppId?: Record<string, number>;
  onClearInitialFilters: () => void;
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
  onScheduleInterview: (app: JobApplicationRecord) => void;
}

function waLinkForCandidate(phone: string, fullName: string, jobTitle: string, companyName: string): string {
  const digits = phone.replace(/\D/g, '');
  const normalized = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
  const msg = `Halo ${fullName}, terima kasih telah melamar posisi ${jobTitle} di ${companyName} melalui Karierku Job Portal. Kami ingin menindaklanjuti lamaran Anda.`;
  return `https://wa.me/${normalized}?text=${encodeURIComponent(msg)}`;
}

function getProfileKey(app: JobApplicationRecord): string {
  return app.candidateUid?.trim() || app.email.trim().toLowerCase();
}

function formatDisplayPhone(
  profile: CandidateProfileRecord | null,
  app: JobApplicationRecord,
): string {
  const raw = profile?.phone?.trim() || app.phone?.trim() || '';
  if (!raw) return '—';
  if (raw.startsWith('+')) return raw;
  return profile?.phoneCountryCode ? `${profile.phoneCountryCode} ${raw}` : raw;
}

export function AdminApplicationsTab({
  applications,
  psychotests = [],
  adminDisplayName = 'Tim HR Karierku',
  isLoading,
  canWrite,
  initialJobFilter = 'all',
  initialStatusFilter = 'all',
  initialSelectedAppId = null,
  initialDetailTab = null,
  fallbackCompanyId = '',
  unreadByAppId = {},
  onClearInitialFilters,
  onUpdateApplication,
  onAssignTest,
  onDeleteApplication,
  onScheduleInterview,
}: AdminApplicationsTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ApplicationStatus | 'all'>(initialStatusFilter);
  const [jobFilter, setJobFilter] = useState<string>(initialJobFilter);
  const [onlyFavorites, setOnlyFavorites] = useState(false);
  const [onlyUnreviewed, setOnlyUnreviewed] = useState(false);
  const [onlyWithExperience, setOnlyWithExperience] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(initialSelectedAppId);
  const [detailTab, setDetailTab] = useState<'profil' | 'cv' | 'nilai' | 'chat'>('profil');

  const [scoreDraft, setScoreDraft] = useState('0');
  const [notesDraft, setNotesDraft] = useState('');
  const [selectedTestId, setSelectedTestId] = useState('');
  const [statusDraft, setStatusDraft] = useState<ApplicationStatus>('baru');
  const [savingStatus, setSavingStatus] = useState(false);
  const [assigningTest, setAssigningTest] = useState(false);
  const [savingEval, setSavingEval] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [profileCache, setProfileCache] = useState<Record<string, CandidateProfileRecord | null>>({});
  const [loadingProfileKey, setLoadingProfileKey] = useState<string | null>(null);
  const [fullProfileOpen, setFullProfileOpen] = useState(false);
  const [resumes, setResumes] = useState<CandidateResumeRecord[]>([]);
  const [resumesLoading, setResumesLoading] = useState(false);
  const [downloadingResumeId, setDownloadingResumeId] = useState<string | null>(null);
  const [resumeDownloadError, setResumeDownloadError] = useState<string | null>(null);
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);
  const profileCacheRef = useRef<Record<string, CandidateProfileRecord | null>>({});

  useEffect(() => {
    if (initialJobFilter && initialJobFilter !== 'all') {
      setJobFilter(initialJobFilter);
      onClearInitialFilters();
    }
  }, [initialJobFilter, onClearInitialFilters]);

  useEffect(() => {
    if (initialStatusFilter && initialStatusFilter !== 'all') {
      setStatusFilter(initialStatusFilter);
      onClearInitialFilters();
    }
  }, [initialStatusFilter, onClearInitialFilters]);

  useEffect(() => {
    if (initialSelectedAppId) {
      setSelectedId(initialSelectedAppId);
      onClearInitialFilters();
    }
  }, [initialSelectedAppId, onClearInitialFilters]);

  useEffect(() => {
    if (initialDetailTab) {
      setDetailTab(initialDetailTab);
      onClearInitialFilters();
    }
  }, [initialDetailTab, onClearInitialFilters]);

  const jobOptions = useMemo(
    () => Array.from(new Set(applications.map((a) => a.jobTitle))).sort(),
    [applications],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applications.filter((app) => {
      if (onlyFavorites && !app.isFavorite) return false;
      if (onlyUnreviewed && app.status !== 'baru') return false;
      if (onlyWithExperience && app.experienceYears <= 0) return false;
      if (statusFilter !== 'all' && app.status !== statusFilter) return false;
      if (jobFilter !== 'all' && app.jobTitle !== jobFilter) return false;
      if (!q) return true;
      return (
        app.fullName.toLowerCase().includes(q) ||
        app.email.toLowerCase().includes(q) ||
        app.jobTitle.toLowerCase().includes(q) ||
        app.applicationNumber.toLowerCase().includes(q) ||
        app.skills.toLowerCase().includes(q) ||
        app.major.toLowerCase().includes(q)
      );
    });
  }, [applications, search, statusFilter, jobFilter, onlyFavorites, onlyUnreviewed, onlyWithExperience]);

  const selectedApp = useMemo(
    () => filtered.find((a) => a.id === selectedId) ?? filtered[0] ?? null,
    [filtered, selectedId],
  );

  const fetchCandidateProfile = useCallback(
    async (app: JobApplicationRecord, force = false) => {
      const key = getProfileKey(app);
      if (!key) return;
      if (!force && Object.prototype.hasOwnProperty.call(profileCacheRef.current, key)) {
        return;
      }

      setLoadingProfileKey(key);
      let found: CandidateProfileRecord | null = null;
      try {
        const uid = app.candidateUid?.trim();
        if (uid) {
          const directSnap = await getDoc(doc(db, 'candidateProfiles', uid));
          if (directSnap.exists()) {
            const data = directSnap.data() as Omit<CandidateProfileRecord, 'uid'>;
            found = { ...data, uid: directSnap.id };
          }
        }
        if (!found && app.email.trim()) {
          const normalizedEmail = app.email.trim().toLowerCase();
          const emailSnap = await getDocs(
            query(
              collection(db, 'candidateProfiles'),
              where('email', '==', normalizedEmail),
              limit(1),
            ),
          );
          const firstDoc = emailSnap.docs[0];
          if (firstDoc) {
            const data = firstDoc.data() as Omit<CandidateProfileRecord, 'uid'>;
            found = { ...data, uid: firstDoc.id };
          }
        }
      } catch (err) {
        console.warn('Gagal memuat profil Portal Pelamar:', err);
      } finally {
        profileCacheRef.current[key] = found;
        setProfileCache((prev) => ({ ...prev, [key]: found }));
        setLoadingProfileKey((current) => (current === key ? null : current));
      }
    },
    [],
  );

  useEffect(() => {
    if (selectedApp) {
      setScoreDraft(String(selectedApp.score ?? 0));
      setNotesDraft(selectedApp.notes ?? '');
      setSelectedTestId(selectedApp.assignedTestId ?? '');
      setStatusDraft(selectedApp.status);
      void fetchCandidateProfile(selectedApp);
    } else {
      setFullProfileOpen(false);
    }
  }, [
    selectedApp?.id,
    selectedApp?.status,
    selectedApp?.score,
    selectedApp?.notes,
    selectedApp?.assignedTestId,
    fetchCandidateProfile,
  ]);

  const handleSaveStatus = async () => {
    if (!selectedApp || !canWrite || savingStatus || statusDraft === selectedApp.status) return;
    setSavingStatus(true);
    try {
      await onUpdateApplication(selectedApp.id, { status: statusDraft });
    } finally {
      setSavingStatus(false);
    }
  };

  const hasUnsavedStatus = Boolean(selectedApp && statusDraft !== selectedApp.status);

  const selectedProfileKey = selectedApp ? getProfileKey(selectedApp) : '';
  const selectedProfile = selectedProfileKey ? (profileCache[selectedProfileKey] ?? null) : null;
  const selectedProfileLoading = Boolean(selectedProfileKey && loadingProfileKey === selectedProfileKey);
  const resumeOwnerUid = selectedProfile?.uid || selectedApp?.candidateUid || '';

  useEffect(() => {
    setPreviewTarget(null);
    setResumeDownloadError(null);
    if (!selectedApp || !resumeOwnerUid) {
      setResumes([]);
      setResumesLoading(false);
      return;
    }
    let active = true;
    setResumesLoading(true);
    void getDocs(
      query(
        collection(db, 'candidateProfiles', resumeOwnerUid, 'resumes'),
        orderBy('createdAt', 'desc'),
        limit(RESUME_MAX_COUNT),
      ),
    )
      .then((snap) => {
        if (!active) return;
        const list: CandidateResumeRecord[] = snap.docs.map((d) => ({
          ...(d.data() as Omit<CandidateResumeRecord, 'id'>),
          id: d.id,
        }));
        setResumes(list);
      })
      .catch(() => {
        if (active) setResumes([]);
      })
      .finally(() => {
        if (active) setResumesLoading(false);
      });

    return () => {
      active = false;
    };
  }, [selectedApp?.id, resumeOwnerUid]);

  const handleDownloadResume = async (cv: CandidateResumeRecord) => {
    if (!resumeOwnerUid) return;
    setResumeDownloadError(null);
    setDownloadingResumeId(cv.id);
    try {
      const resolvedUrl = await resolveResumeDataUrl(resumeOwnerUid, cv);
      triggerDownloadDataUrl(resolvedUrl, cv.fileName, cv.mimeType);
    } catch (err) {
      setResumeDownloadError(
        err instanceof Error ? err.message : 'Gagal mengunduh file CV. Silakan coba lagi.',
      );
    } finally {
      setDownloadingResumeId(null);
    }
  };

  const selectedSummary = useMemo(() => {
    if (!selectedApp) return null;
    const photoUrl =
      selectedProfile?.photoUrl && isSafeCandidatePhotoUrl(selectedProfile.photoUrl)
        ? selectedProfile.photoUrl
        : '';
    const strength = selectedProfile ? calcCandidateProfileStrength(selectedProfile) : null;
    const careers = parseCareerHistoryJson(selectedProfile?.careerHistoryJson);
    const educations = parseEducationsJson(
      selectedProfile?.educationsJson,
      selectedProfile ?? {
        educationLevel: selectedApp.educationLevel,
        institution: selectedApp.institution,
        major: selectedApp.major,
        graduationYear: selectedApp.graduationYear,
        gpa: selectedApp.gpa,
      },
    );
    const certifications = parseCertificationsJson(selectedProfile?.certificationsJson);
    const skills = parseSkillsListJson(
      selectedProfile?.skillsListJson,
      selectedProfile?.skills || selectedApp.skills,
    );
    const languages = parseLanguagesJson(selectedProfile?.languagesJson);

    return {
      photoUrl,
      strength,
      careers,
      educations,
      certifications,
      skills,
      languages,
      fullName: selectedProfile?.fullName || selectedApp.fullName,
      email: selectedProfile?.email || selectedApp.email,
      city: selectedProfile?.city || selectedApp.city,
      phoneDisplay: formatDisplayPhone(selectedProfile, selectedApp),
      bio: selectedProfile?.bio?.trim() || '',
      headline: selectedProfile?.headline?.trim() || '',
      experienceYears: selectedProfile?.experienceYears ?? selectedApp.experienceYears,
      educationLevel: selectedProfile?.educationLevel || selectedApp.educationLevel,
      institution: selectedProfile?.institution || selectedApp.institution,
      major: selectedProfile?.major || selectedApp.major,
      graduationYear: selectedProfile?.graduationYear || selectedApp.graduationYear,
      gpa: selectedProfile?.gpa || selectedApp.gpa,
    };
  }, [selectedApp, selectedProfile]);

  const handleAssignPsychotest = async () => {
    if (!selectedApp || !canWrite || !onAssignTest || !selectedTestId) return;
    const found = psychotests.find((t) => t.id === selectedTestId);
    if (!found) return;
    setAssigningTest(true);
    try {
      await onAssignTest(selectedApp.id, found.id, found.title, true);
    } finally {
      setAssigningTest(false);
    }
  };

  const handleSaveEvaluation = async () => {
    if (!selectedApp || !canWrite) return;
    const numeric = Number.parseInt(scoreDraft || '0', 10);
    const bounded = Number.isNaN(numeric) ? 0 : Math.max(0, Math.min(100, numeric));
    setSavingEval(true);
    try {
      await onUpdateApplication(selectedApp.id, {
        score: bounded,
        notes: notesDraft.trim().slice(0, 1000),
      });
    } finally {
      setSavingEval(false);
    }
  };

  const resetFilters = () => {
    setSearch('');
    setStatusFilter('all');
    setJobFilter('all');
    setOnlyFavorites(false);
    setOnlyUnreviewed(false);
    setOnlyWithExperience(false);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Lamaran &amp; Seleksi Kandidat (ATS)
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Tampilan terpadu untuk menyaring pelamar, memberi nilai, mengatur status seleksi, dan
            menjadwalkan interview.
          </p>
        </div>
        <button
          type="button"
          onClick={() => exportApplicationsCsv(filtered)}
          disabled={filtered.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer whitespace-nowrap"
        >
          <Download className="w-3.5 h-3.5" />
          Ekspor CSV ({filtered.length})
        </button>
      </div>

      {/* 3-Pane Split View ATS */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* Left Filter Panel */}
        <aside className="xl:col-span-3 bg-white border border-slate-200 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold text-slate-900 uppercase tracking-wider">Filter</h3>
            <button
              type="button"
              onClick={resetFilters}
              className="text-xs font-semibold text-[#083F70] hover:underline cursor-pointer"
            >
              Reset
            </button>
          </div>

          <div className="space-y-2.5 text-xs text-slate-700">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyFavorites}
                onChange={(e) => setOnlyFavorites(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Tampilkan Favorit</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyUnreviewed}
                onChange={(e) => setOnlyUnreviewed(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Belum Direview (Baru)</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={onlyWithExperience}
                onChange={(e) => setOnlyWithExperience(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Memiliki Pengalaman (&gt; 0 thn)</span>
            </label>
          </div>

          <div className="pt-3 border-t border-slate-100 space-y-3">
            <div>
              <label htmlFor="ats-status-filter" className="block text-xs font-semibold text-slate-600 mb-1">
                Status Pipeline
              </label>
              <select
                id="ats-status-filter"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as ApplicationStatus | 'all')}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg"
              >
                <option value="all">Semua Status</option>
                {APPLICATION_STATUS_ORDER.map((st) => (
                  <option key={st} value={st}>
                    {APPLICATION_STATUS_LABELS[st]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="ats-job-filter" className="block text-xs font-semibold text-slate-600 mb-1">
                Posisi Dilamar
              </label>
              <select
                id="ats-job-filter"
                value={jobFilter}
                onChange={(e) => setJobFilter(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg"
              >
                <option value="all">Semua Posisi</option>
                {jobOptions.map((jt) => (
                  <option key={jt} value={jt}>
                    {jt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="pt-3 border-t border-slate-100 text-xs text-slate-500 tabular-nums">
            Menampilkan <strong className="text-slate-900">{filtered.length}</strong> dari{' '}
            {applications.length} lamaran
          </div>
        </aside>

        {/* Center Candidate List */}
        <section className="xl:col-span-4 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="p-3 border-b border-slate-200 bg-slate-50">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari nama, keahlian, nomor APP..."
                className="w-full pl-9 pr-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
              />
            </div>
          </div>

          {isLoading ? (
            <div className="p-8 text-center text-xs text-slate-500">Memuat daftar lamaran...</div>
          ) : filtered.length === 0 ? (
            <div className="p-8 text-center space-y-2">
              <FileText className="w-7 h-7 text-slate-400 mx-auto" />
              <p className="text-xs font-semibold text-slate-700">Tidak ada lamaran cocok</p>
              <p className="text-[11px] text-slate-500">
                Ubah filter atau tunggu kandidat melamar dari Job Portal.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-100 max-h-[680px] overflow-y-auto">
              {filtered.map((app) => {
                const active = selectedApp?.id === app.id;
                const unreadCount = unreadByAppId[app.id] ?? 0;
                const cachedProfile = profileCache[getProfileKey(app)];
                const rowPhotoUrl =
                  cachedProfile?.photoUrl && isSafeCandidatePhotoUrl(cachedProfile.photoUrl)
                    ? cachedProfile.photoUrl
                    : '';
                return (
                  <button
                    key={app.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(app.id);
                      setFullProfileOpen(false);
                    }}
                    className={`w-full text-left p-4 flex items-start gap-3 transition-colors cursor-pointer ${
                      active ? 'bg-[#083F70]/5 border-l-4 border-l-[#083F70]' : 'hover:bg-slate-50 border-l-4 border-l-transparent'
                    }`}
                  >
                    <div className="relative w-9 h-9 rounded-full bg-[#083F70] text-white text-xs font-bold flex items-center justify-center shrink-0">
                      {rowPhotoUrl ? (
                        <img
                          src={rowPhotoUrl}
                          alt={app.fullName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full rounded-full object-cover"
                        />
                      ) : (
                        getInitials(app.fullName)
                      )}
                      {unreadCount > 0 && (
                        <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums ring-2 ring-white">
                          {unreadCount > 99 ? '99+' : unreadCount}
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-semibold text-slate-900 truncate">
                          {app.fullName}
                        </p>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {unreadCount > 0 && (
                            <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-[#15803D] bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded tabular-nums">
                              <MessageSquare className="w-2.5 h-2.5" />
                              {unreadCount}
                            </span>
                          )}
                          {app.isFavorite && (
                            <Star className="w-3.5 h-3.5 text-[#F5A600] fill-[#F5A600] shrink-0" />
                          )}
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 truncate mt-0.5">{app.jobTitle}</p>
                      <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-500 tabular-nums">
                        <span className="font-semibold text-[#083F70]">
                          {APPLICATION_STATUS_LABELS[app.status]}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{formatTimestampId(app.createdAt)}</span>
                        {app.score > 0 && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono font-semibold text-emerald-700">
                              Skor {app.score}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Detail Panel */}
        <section className="xl:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
          {!selectedApp ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Pilih kandidat dari daftar untuk melihat profil lengkap, CV, dan catatan evaluasi.
            </div>
          ) : (
            <div>
              {/* Header */}
              <div className="p-5 border-b border-slate-200 bg-slate-50/80 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-full bg-[#083F70] text-white text-sm font-bold flex items-center justify-center overflow-hidden shrink-0 border border-slate-200">
                      {selectedSummary?.photoUrl ? (
                        <img
                          src={selectedSummary.photoUrl}
                          alt={selectedSummary.fullName}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        getInitials(selectedSummary?.fullName || selectedApp.fullName)
                      )}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-lg font-bold text-slate-900 truncate">
                        {selectedSummary?.fullName || selectedApp.fullName}
                      </h3>
                      <p className="text-xs text-slate-600 truncate">
                        {selectedApp.jobTitle} · {selectedApp.companyName}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 mt-0.5 tabular-nums">
                        {selectedApp.applicationNumber} · {formatTimestampId(selectedApp.createdAt)}
                      </p>
                    </div>
                  </div>

                  {canWrite && (
                    <button
                      type="button"
                      onClick={() =>
                        void onUpdateApplication(selectedApp.id, {
                          isFavorite: !selectedApp.isFavorite,
                        })
                      }
                      aria-label="Tandai kandidat favorit"
                      className="p-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 cursor-pointer shrink-0"
                    >
                      <Star
                        className={`w-4 h-4 ${
                          selectedApp.isFavorite
                            ? 'text-[#F5A600] fill-[#F5A600]'
                            : 'text-slate-400'
                        }`}
                      />
                    </button>
                  )}
                </div>

                {/* Quick Actions Bar */}
                <div className="flex flex-wrap items-center gap-2">
                  {canWrite ? (
                    <select
                      aria-label="Ubah status lamaran"
                      value={statusDraft}
                      onChange={(e) => setStatusDraft(e.target.value as ApplicationStatus)}
                      className={`px-3 py-1.5 text-xs font-semibold bg-white border rounded-lg text-[#083F70] ${
                        hasUnsavedStatus ? 'border-[#F5A600] ring-2 ring-[#F5A600]/30' : 'border-slate-300'
                      }`}
                    >
                      {APPLICATION_STATUS_ORDER.map((st) => (
                        <option key={st} value={st}>
                          {APPLICATION_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <span className="text-xs font-semibold text-[#083F70]">
                      {APPLICATION_STATUS_LABELS[selectedApp.status]}
                    </span>
                  )}

                  {canWrite && (
                    <>
                      <button
                        type="button"
                        onClick={() => onScheduleInterview(selectedApp)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer"
                      >
                        <CalendarPlus className="w-3.5 h-3.5" />
                        Meet
                      </button>

                      <button
                        type="button"
                        onClick={() => setDetailTab('nilai')}
                        className="px-3 py-1.5 text-xs font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] cursor-pointer"
                      >
                        Nilai ({selectedApp.score})
                      </button>

                      <button
                        type="button"
                        onClick={() => setDetailTab('chat')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#083F70] bg-white border border-[#083F70]/30 rounded-lg hover:bg-slate-50 cursor-pointer"
                      >
                        <MessageSquare className="w-3.5 h-3.5" />
                        Chat
                        {(unreadByAppId[selectedApp.id] ?? 0) > 0 && (
                          <span className="ml-0.5 min-w-[16px] h-4 px-1 rounded-full bg-red-600 text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                            {unreadByAppId[selectedApp.id]}
                          </span>
                        )}
                      </button>

                      {selectedApp.status !== 'ditolak' && (
                        <button
                          type="button"
                          onClick={() =>
                            void onUpdateApplication(selectedApp.id, { status: 'ditolak' })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50 cursor-pointer"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Tolak
                        </button>
                      )}
                    </>
                  )}

                  <a
                    href={waLinkForCandidate(
                      selectedApp.phone,
                      selectedApp.fullName,
                      selectedApp.jobTitle,
                      selectedApp.companyName,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg hover:bg-emerald-100"
                  >
                    <WhatsAppIcon className="w-3.5 h-3.5" />
                    WA
                  </a>

                  {canWrite && (
                    <button
                      type="button"
                      disabled={!hasUnsavedStatus || savingStatus}
                      onClick={() => void handleSaveStatus()}
                      className={`inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        hasUnsavedStatus
                          ? 'bg-[#083F70] text-white hover:bg-[#062E54] cursor-pointer shadow-xs'
                          : 'bg-slate-100 text-slate-400 border border-slate-200 cursor-not-allowed'
                      }`}
                    >
                      <Save className="w-3.5 h-3.5" />
                      {savingStatus ? 'Menyimpan...' : 'Simpan Status'}
                    </button>
                  )}
                </div>
              </div>

              {/* Detail Tabs */}
              <div className="px-5 border-b border-slate-200 flex items-center gap-5 text-xs overflow-x-auto">
                {(
                  [
                    { id: 'profil', label: 'Profil' },
                    { id: 'cv', label: 'CV & Tautan' },
                    { id: 'nilai', label: 'Evaluasi & Psikotes' },
                    { id: 'chat', label: 'Chat Kandidat' },
                  ] as const
                ).map((t) => {
                  const selectedUnread =
                    t.id === 'chat' ? (unreadByAppId[selectedApp.id] ?? 0) : 0;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setDetailTab(t.id)}
                      className={`py-3 font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                        detailTab === t.id
                          ? 'border-[#083F70] text-[#083F70]'
                          : 'border-transparent text-slate-500 hover:text-slate-800'
                      }`}
                    >
                      <span>{t.label}</span>
                      {selectedUnread > 0 && (
                        <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-red-600 text-white text-[10px] font-bold inline-flex items-center justify-center tabular-nums">
                          {selectedUnread}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Detail Content */}
              <div className="p-5 space-y-5 text-xs">
                {detailTab === 'profil' && selectedSummary && (
                  <>
                    {selectedProfileLoading && !selectedProfile ? (
                      <div className="px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-[11px] text-slate-500">
                        Memeriksa kelengkapan profil dari Portal Pelamar...
                      </div>
                    ) : selectedProfile && selectedSummary.strength ? (
                      <div className="px-3.5 py-2.5 bg-emerald-50 border border-emerald-200 rounded-lg flex flex-wrap items-center justify-between gap-2 text-[11px] text-emerald-900">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          <UserCheck className="w-3.5 h-3.5 text-emerald-700" />
                          Terhubung Portal Pelamar · {selectedSummary.strength.percent}% Lengkap
                        </span>
                        {selectedSummary.headline && (
                          <span className="text-emerald-800 truncate max-w-full">
                            {selectedSummary.headline}
                          </span>
                        )}
                      </div>
                    ) : null}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <p className="text-slate-500">Email</p>
                        <a
                          href={`mailto:${selectedSummary.email}`}
                          className="mt-0.5 inline-flex items-center gap-1 font-medium text-[#083F70] hover:underline break-all"
                        >
                          <Mail className="w-3.5 h-3.5 shrink-0" />
                          {selectedSummary.email}
                        </a>
                      </div>
                      <div>
                        <p className="text-slate-500">Telepon / WhatsApp</p>
                        <p className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
                          {selectedSummary.phoneDisplay}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Kota Domisili</p>
                        <p className="mt-0.5 inline-flex items-center gap-1 text-slate-900 font-medium">
                          <MapPin className="w-3.5 h-3.5 text-slate-400" />
                          {selectedSummary.city || '—'}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Sumber Lamaran</p>
                        <p className="mt-0.5 font-semibold text-slate-900">{selectedApp.source}</p>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-slate-100 grid grid-cols-2 gap-4">
                      <div>
                        <p className="text-slate-500">Pendidikan Terakhir</p>
                        <p className="mt-0.5 font-semibold text-slate-900">
                          {selectedSummary.educationLevel}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Pengalaman Kerja</p>
                        <p className="mt-0.5 font-semibold text-slate-900 tabular-nums">
                          {selectedSummary.experienceYears} tahun
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-500">Institusi</p>
                        <p className="mt-0.5 text-slate-900">{selectedSummary.institution || '—'}</p>
                      </div>
                      <div>
                        <p className="text-slate-500">Jurusan / Thn Lulus / IPK</p>
                        <p className="mt-0.5 text-slate-900 tabular-nums">
                          {[
                            selectedSummary.major,
                            selectedSummary.graduationYear,
                            selectedSummary.gpa,
                          ]
                            .filter(Boolean)
                            .join(' · ') || '—'}
                        </p>
                      </div>
                    </div>

                    {selectedProfile && (
                      <div className="pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                          <p className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                            <Briefcase className="w-3 h-3 text-[#083F70]" />
                            Karier
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
                            {selectedSummary.careers.length}
                          </p>
                        </div>
                        <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                          <p className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                            <GraduationCap className="w-3 h-3 text-[#083F70]" />
                            Pendidikan
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
                            {selectedSummary.educations.length}
                          </p>
                        </div>
                        <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                          <p className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                            <Award className="w-3 h-3 text-[#083F70]" />
                            Sertifikasi
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
                            {selectedSummary.certifications.length}
                          </p>
                        </div>
                        <div className="p-2.5 bg-slate-50 border border-slate-200 rounded-lg">
                          <p className="inline-flex items-center gap-1 text-[10px] text-slate-500">
                            <Globe className="w-3 h-3 text-[#083F70]" />
                            Bahasa
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-slate-900 tabular-nums">
                            {selectedSummary.languages.length}
                          </p>
                        </div>
                      </div>
                    )}

                    {selectedSummary.skills.length > 0 && (
                      <div className="pt-4 border-t border-slate-100">
                        <p className="text-slate-500 mb-2">Keahlian</p>
                        <div className="flex flex-wrap gap-1.5">
                          {selectedSummary.skills.slice(0, 12).map((skill) => (
                            <span
                              key={skill}
                              className="px-2.5 py-1 text-[11px] font-medium text-slate-800 bg-slate-100 border border-slate-200 rounded-md"
                            >
                              {skill}
                            </span>
                          ))}
                          {selectedSummary.skills.length > 12 && (
                            <span className="px-2 py-1 text-[11px] text-slate-500">
                              +{selectedSummary.skills.length - 12} lainnya
                            </span>
                          )}
                        </div>
                      </div>
                    )}

                    {(selectedSummary.bio || selectedApp.coverNote) && (
                      <div className="pt-4 border-t border-slate-100">
                        <p className="text-slate-500 mb-1.5">
                          {selectedSummary.bio ? 'Ringkasan Pribadi' : 'Ringkasan Diri / Motivasi'}
                        </p>
                        <p className="text-slate-800 leading-relaxed whitespace-pre-line line-clamp-5">
                          {selectedSummary.bio || selectedApp.coverNote}
                        </p>
                      </div>
                    )}

                    <div className="pt-4 border-t border-slate-100 flex items-center justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          setFullProfileOpen(true);
                          if (!selectedProfile) {
                            void fetchCandidateProfile(selectedApp, true);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer shadow-xs"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        Informasi lengkap
                      </button>
                    </div>
                  </>
                )}

                {detailTab === 'cv' && (() => {
                  const effectiveCvUrl = (selectedProfile?.cvUrl || selectedApp.cvUrl || '').trim();
                  const effectivePortfolioUrl = (
                    selectedProfile?.portfolioUrl ||
                    selectedApp.portfolioUrl ||
                    ''
                  ).trim();
                  const linkedinUrl = (selectedProfile?.linkedinUrl || '').trim();
                  const instagramUrl = (selectedProfile?.instagramUrl || '').trim();
                  const facebookUrl = (selectedProfile?.facebookUrl || '').trim();
                  const otherSocialUrl = (selectedProfile?.otherSocialUrl || '').trim();
                  const referencesText = (selectedProfile?.referencesText || '').trim();

                  return (
                    <div className="space-y-4">
                      {/* 1. Uploaded CV / Resume files synced from Portal Pelamar Tab Dokumen */}
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-bold text-slate-800">
                            File CV / Resume Terunggah ({resumes.length})
                          </p>
                          {resumes.length > 0 && (
                            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                              Siap Preview &amp; Unduh
                            </span>
                          )}
                        </div>

                        {resumesLoading ? (
                          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-500">
                            Memuat file CV kandidat dari Portal Pelamar...
                          </div>
                        ) : resumes.length > 0 ? (
                          <div className="space-y-2">
                            {resumes.map((cv) => (
                              <div
                                key={cv.id}
                                className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <div className="flex items-center gap-2">
                                    <FileText className="w-4 h-4 text-[#083F70] shrink-0" />
                                    <p className="font-bold text-slate-900 truncate">
                                      {cv.fileName}
                                    </p>
                                    {cv.isDefault && (
                                      <span className="text-[10px] font-bold text-[#083F70] bg-white border border-slate-300 px-1.5 py-0.5 rounded shrink-0">
                                        Default
                                      </span>
                                    )}
                                  </div>
                                  <p className="text-[11px] text-slate-500 mt-0.5">
                                    {formatFileSizeId(cv.sizeBytes)} ·{' '}
                                    {formatChatTimestampId(cv.createdAt)}
                                  </p>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setPreviewTarget({
                                        kind: 'resume',
                                        title: cv.fileName,
                                        resume: cv,
                                        ownerUid: resumeOwnerUid,
                                      })
                                    }
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-[#083F70] bg-white border border-[#083F70]/35 rounded-lg hover:bg-slate-100 cursor-pointer shrink-0"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    Preview
                                  </button>
                                  <button
                                    type="button"
                                    disabled={downloadingResumeId === cv.id}
                                    onClick={() => void handleDownloadResume(cv)}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer shrink-0"
                                  >
                                    <Download className="w-3.5 h-3.5" />
                                    {downloadingResumeId === cv.id ? 'Mengunduh...' : 'Unduh'}
                                  </button>
                                </div>
                              </div>
                            ))}
                            {resumeDownloadError && (
                              <div className="p-2.5 rounded-lg bg-red-50 border border-red-200 text-[11px] text-red-700">
                                {resumeDownloadError}
                              </div>
                            )}
                          </div>
                        ) : (
                          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-slate-500">
                            Belum ada file CV yang diunggah dari perangkat pada Tab Dokumen Portal
                            Pelamar.
                          </div>
                        )}
                      </div>

                      {/* 2. Tautan CV Utama (Google Drive / HTTPS) */}
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                        <p className="font-bold text-slate-800">
                          Tautan CV Utama (Google Drive / HTTPS)
                        </p>
                        {effectiveCvUrl.startsWith('https://') ? (
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <a
                              href={effectiveCvUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-[#083F70] font-semibold hover:underline break-all min-w-0"
                            >
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                              {effectiveCvUrl}
                            </a>
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewTarget({
                                  kind: 'external',
                                  title: `CV Utama — ${selectedSummary?.fullName || selectedApp.fullName}`,
                                  externalUrl: effectiveCvUrl,
                                })
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#083F70] bg-white border border-[#083F70]/35 rounded-lg hover:bg-slate-100 cursor-pointer shrink-0"
                            >
                              <Eye className="w-3 h-3" />
                              Preview
                            </button>
                          </div>
                        ) : effectiveCvUrl ? (
                          <a
                            href={effectiveCvUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-[#083F70] font-semibold hover:underline break-all"
                          >
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            {effectiveCvUrl}
                          </a>
                        ) : (
                          <p className="text-slate-500">Kandidat belum menyertakan tautan CV.</p>
                        )}
                      </div>

                      {/* 3. Social Media Links synced from Portal Pelamar Tab Dokumen */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {[
                          { label: '1. LinkedIn', url: linkedinUrl },
                          { label: '2. Instagram', url: instagramUrl },
                          { label: '3. Facebook', url: facebookUrl },
                          { label: '4. Lainnya', url: otherSocialUrl },
                        ].map((soc) => (
                          <div
                            key={soc.label}
                            className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl space-y-1"
                          >
                            <p className="text-[11px] font-bold text-slate-700">{soc.label}</p>
                            {soc.url.startsWith('https://') ? (
                              <a
                                href={soc.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold text-[#083F70] hover:underline break-all"
                              >
                                <ExternalLink className="w-3 h-3 shrink-0" />
                                {soc.url}
                              </a>
                            ) : (
                              <p className="text-slate-400">Tidak diisi</p>
                            )}
                          </div>
                        ))}
                      </div>

                      {/* 4. Portofolio */}
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                        <p className="font-bold text-slate-800">Tautan Portofolio</p>
                        {effectivePortfolioUrl ? (
                          <a
                            href={effectivePortfolioUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 text-[#083F70] font-semibold hover:underline break-all"
                          >
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            {effectivePortfolioUrl}
                          </a>
                        ) : (
                          <p className="text-slate-500">Tidak ada tautan portofolio.</p>
                        )}
                      </div>

                      {/* 5. Referensi Profesional */}
                      {referencesText && (
                        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                          <p className="font-bold text-slate-800">Referensi Profesional</p>
                          <p className="text-slate-700 leading-relaxed whitespace-pre-line">
                            {referencesText}
                          </p>
                        </div>
                      )}
                    </div>
                  );
                })()}

                {detailTab === 'nilai' && (
                  <div className="space-y-5">
                    {onAssignTest && (
                      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2.5">
                        <div className="flex items-center gap-2">
                          <ClipboardCheck className="w-4 h-4 text-[#083F70]" />
                          <p className="font-bold text-slate-800">Undang Psikotes Online</p>
                        </div>
                        {selectedApp.assignedTestTitle && (
                          <p className="text-[11px] text-emerald-700 font-semibold">
                            Ditugaskan: {selectedApp.assignedTestTitle}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-2">
                          <select
                            aria-label="Pilih paket psikotes"
                            disabled={!canWrite}
                            value={selectedTestId}
                            onChange={(e) => setSelectedTestId(e.target.value)}
                            className="flex-1 min-w-[180px] px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg disabled:bg-slate-100"
                          >
                            <option value="">Pilih paket test / psikotes...</option>
                            {psychotests
                              .filter((t) => t.isActive)
                              .map((t) => (
                                <option key={t.id} value={t.id}>
                                  {t.title} ({t.durationMinutes} mnt)
                                </option>
                              ))}
                          </select>
                          {canWrite && (
                            <button
                              type="button"
                              disabled={!selectedTestId || assigningTest}
                              onClick={() => void handleAssignPsychotest()}
                              className="px-3.5 py-2 text-xs font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] disabled:opacity-50 cursor-pointer shrink-0"
                            >
                              {assigningTest ? 'Mengirim...' : 'Kirim Undangan Test'}
                            </button>
                          )}
                        </div>
                        <p className="text-[11px] text-slate-500">
                          Undangan akan langsung muncul di akun Portal Kandidat &amp; status otomatis
                          berubah ke <strong>Psikotes</strong>.
                        </p>
                      </div>
                    )}

                    <div>
                      <label htmlFor="eval-score" className="block font-semibold text-slate-700 mb-1">
                        Nilai Akhir Kandidat (0–100)
                      </label>
                      <input
                        id="eval-score"
                        type="number"
                        min={0}
                        max={100}
                        disabled={!canWrite}
                        value={scoreDraft}
                        onChange={(e) => setScoreDraft(e.target.value)}
                        className="w-32 px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg disabled:bg-slate-100"
                      />
                    </div>
                    <div>
                      <label htmlFor="eval-notes" className="block font-semibold text-slate-700 mb-1">
                        Catatan Recruiter / Hasil Interview
                      </label>
                      <textarea
                        id="eval-notes"
                        rows={5}
                        maxLength={1000}
                        disabled={!canWrite}
                        value={notesDraft}
                        onChange={(e) => setNotesDraft(e.target.value)}
                        placeholder="Tuliskan kekuatan, catatan psikotes, ekspektasi gaji, atau alasan keputusan..."
                        className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg resize-y disabled:bg-slate-100"
                      />
                    </div>
                    {canWrite && (
                      <div className="flex items-center justify-between gap-3">
                        <button
                          type="button"
                          disabled={savingEval}
                          onClick={() => void handleSaveEvaluation()}
                          className="px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
                        >
                          {savingEval ? 'Menyimpan...' : 'Simpan Evaluasi'}
                        </button>

                        {confirmDeleteId === selectedApp.id ? (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                void onDeleteApplication(selectedApp.id);
                                setConfirmDeleteId(null);
                              }}
                              className="text-red-600 font-semibold hover:underline cursor-pointer"
                            >
                              Ya, Hapus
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
                            onClick={() => setConfirmDeleteId(selectedApp.id)}
                            className="inline-flex items-center gap-1 text-slate-400 hover:text-red-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Hapus Lamaran
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {detailTab === 'chat' && (
                  <ApplicationChatPanel
                    applicationId={selectedApp.id}
                    candidateUid={selectedApp.candidateUid ?? ''}
                    companyId={selectedApp.companyId || fallbackCompanyId}
                    senderRole="admin"
                    senderName={adminDisplayName}
                    canSend={canWrite}
                    counterpartyLabel={`Chat dengan ${selectedApp.fullName}`}
                  />
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {selectedApp && (
        <CandidateFullProfileModal
          open={fullProfileOpen}
          application={selectedApp}
          profile={selectedProfile}
          profileLoading={selectedProfileLoading}
          canWrite={canWrite}
          waHref={waLinkForCandidate(
            selectedProfile?.phone || selectedApp.phone,
            selectedProfile?.fullName || selectedApp.fullName,
            selectedApp.jobTitle,
            selectedApp.companyName,
          )}
          onClose={() => setFullProfileOpen(false)}
          onRefresh={() => void fetchCandidateProfile(selectedApp, true)}
          onOpenChat={() => setDetailTab('chat')}
          onScheduleInterview={() => onScheduleInterview(selectedApp)}
        />
      )}

      <ResumePreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
}
