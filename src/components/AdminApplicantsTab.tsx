import { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, getDocs, limit, query, where } from 'firebase/firestore';
import {
  ArrowRight,
  Briefcase,
  CheckCircle2,
  MapPin,
  RefreshCw,
  Search,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { db } from '../lib/firebase';
import {
  APPLICATION_STATUS_LABELS,
  CANDIDATE_AVAILABILITY_OPTIONS,
  EDUCATION_LEVELS,
  EMPLOYMENT_PREF_OPTIONS,
  JOB_TYPE_LABELS,
  formatTimestampId,
  getInitials,
  isSafeCandidatePhotoUrl,
  parseMonthlySalaryRange,
  parseSkillsListJson,
  parseStringTagsJson,
  type CandidateProfileRecord,
  type EducationLevel,
  type JobApplicationRecord,
  type JobVacancyRecord,
} from '../types/karierku';

interface AdminApplicantsTabProps {
  applications: JobApplicationRecord[];
  jobs?: JobVacancyRecord[];
  isLoading: boolean;
  publicOnly?: boolean;
  onOpenApplication: (appId: string) => void;
}

type SalaryBand = 'all' | 'lt5' | '5to10' | '10to15' | '15to25' | 'gt25' | 'negotiable';

const SALARY_BAND_LABELS: Record<SalaryBand, string> = {
  all: 'Semua Gaji',
  lt5: '< Rp 5 jt',
  '5to10': 'Rp 5 – 10 jt',
  '10to15': 'Rp 10 – 15 jt',
  '15to25': 'Rp 15 – 25 jt',
  gt25: '> Rp 25 jt',
  negotiable: 'Negosiasi / Belum diisi',
};

interface TalentPoolEntry {
  key: string;
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  headline: string;
  photoUrl: string;
  educationLevel: EducationLevel;
  institution: string;
  major: string;
  experienceYears: number;
  skills: string[];
  desiredRoles: string[];
  desiredLocations: string[];
  desiredEmploymentType: string;
  availability: string;
  expectedSalary: string;
  salaryRange: { min: number; max: number } | null;
  openToWork: boolean;
  hasPortalProfile: boolean;
  profile: CandidateProfileRecord | null;
  applications: JobApplicationRecord[];
}

function matchesSalaryBand(entry: TalentPoolEntry, band: SalaryBand): boolean {
  if (band === 'all') return true;
  if (band === 'negotiable') {
    return !entry.salaryRange || entry.expectedSalary.toLowerCase().includes('nego');
  }
  if (!entry.salaryRange) return false;
  const { min, max } = entry.salaryRange;
  if (band === 'lt5') return min < 5_000_000;
  if (band === '5to10') return max >= 5_000_000 && min <= 10_000_000;
  if (band === '10to15') return max >= 10_000_000 && min <= 15_000_000;
  if (band === '15to25') return max >= 15_000_000 && min <= 25_000_000;
  if (band === 'gt25') return max > 25_000_000;
  return true;
}

function jobMatchReason(entry: TalentPoolEntry, job: JobVacancyRecord): 'applied' | 'matched' | null {
  const applied = entry.applications.some(
    (a) =>
      (a.jobId && a.jobId === job.id) ||
      a.jobTitle.trim().toLowerCase() === job.title.trim().toLowerCase(),
  );
  if (applied) return 'applied';

  const jobTokens = job.title
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);
  const roleHaystack = [...entry.desiredRoles, entry.headline, ...entry.skills]
    .join(' ')
    .toLowerCase();
  const roleHit = jobTokens.some((tok) => roleHaystack.includes(tok));

  const jobTypeLabel = JOB_TYPE_LABELS[job.employmentType] || '';
  const typeHit =
    !entry.desiredEmploymentType ||
    entry.desiredEmploymentType.toLowerCase() === jobTypeLabel.toLowerCase();

  const locHaystack = [...entry.desiredLocations, entry.city].join(' ').toLowerCase();
  const jobLocTokens = job.location
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((t) => t.length >= 3);
  const locHit =
    locHaystack.includes('remote') ||
    locHaystack.includes('jabodetabek') ||
    jobLocTokens.some((tok) => locHaystack.includes(tok));

  if (roleHit && (locHit || typeHit)) return 'matched';
  return null;
}

export function AdminApplicantsTab({
  applications,
  jobs = [],
  isLoading,
  publicOnly = false,
  onOpenApplication,
}: AdminApplicantsTabProps) {
  const [profiles, setProfiles] = useState<CandidateProfileRecord[]>([]);
  const [profilesLoading, setProfilesLoading] = useState(false);

  // Talent Search filters
  const [search, setSearch] = useState('');
  const [jobFilterId, setJobFilterId] = useState('all');
  const [roleFilter, setRoleFilter] = useState('all');
  const [availabilityFilter, setAvailabilityFilter] = useState('all');
  const [empTypeFilter, setEmpTypeFilter] = useState('all');
  const [locationFilter, setLocationFilter] = useState('all');
  const [salaryFilter, setSalaryFilter] = useState<SalaryBand>('all');
  const [eduFilter, setEduFilter] = useState<EducationLevel | 'all'>('all');
  const [selected, setSelected] = useState<TalentPoolEntry | null>(null);

  const loadProfiles = useCallback(async () => {
    setProfilesLoading(true);
    try {
      const q = publicOnly
        ? query(
            collection(db, 'candidateProfiles'),
            where('visibility', '==', 'public'),
            limit(250),
          )
        : query(collection(db, 'candidateProfiles'), limit(250));
      const snap = await getDocs(q);
      const list: CandidateProfileRecord[] = snap.docs.map((d) => ({
        ...(d.data() as Omit<CandidateProfileRecord, 'uid'>),
        uid: d.id,
      }));
      setProfiles(list);
    } catch (err) {
      console.warn('Gagal memuat profil Portal Pelamar untuk Talent Pool:', err);
    } finally {
      setProfilesLoading(false);
    }
  }, [publicOnly]);

  useEffect(() => {
    void loadProfiles();
  }, [loadProfiles]);

  const openJobs = useMemo(
    () => jobs.filter((j) => j.status === 'aktif').sort((a, b) => a.title.localeCompare(b.title)),
    [jobs],
  );

  // Merge applications AND Portal Pelamar profiles into one unified Talent Pool
  const applicants = useMemo<TalentPoolEntry[]>(() => {
    const map = new Map<string, TalentPoolEntry>();

    // Seed from Portal Pelamar profiles first so even candidates without applications appear
    profiles.forEach((pf) => {
      const key = pf.email.trim().toLowerCase() || pf.uid;
      const photoUrl = pf.photoUrl && isSafeCandidatePhotoUrl(pf.photoUrl) ? pf.photoUrl : '';
      const rawPhone = pf.phone?.trim() || '';
      const phone = rawPhone
        ? rawPhone.startsWith('+')
          ? rawPhone
          : pf.phoneCountryCode
            ? `${pf.phoneCountryCode} ${rawPhone}`
            : rawPhone
        : '';
      const desiredRoles = parseStringTagsJson(pf.desiredRolesJson, pf.desiredRole);
      const desiredLocations = parseStringTagsJson(pf.desiredLocationsJson, pf.desiredLocation);
      const skills = parseSkillsListJson(pf.skillsListJson, pf.skills);

      map.set(key, {
        key,
        uid: pf.uid,
        fullName: pf.fullName,
        email: pf.email,
        phone,
        city: pf.city,
        headline: pf.headline,
        photoUrl,
        educationLevel: pf.educationLevel,
        institution: pf.institution,
        major: pf.major,
        experienceYears: pf.experienceYears,
        skills,
        desiredRoles,
        desiredLocations,
        desiredEmploymentType: pf.desiredEmploymentType,
        availability: pf.availability,
        expectedSalary: pf.expectedSalary,
        salaryRange: parseMonthlySalaryRange(pf.expectedSalary),
        openToWork: Boolean(pf.openToWork),
        hasPortalProfile: true,
        profile: pf,
        applications: [],
      });
    });

    // Merge every job application (link by email or candidateUid)
    applications.forEach((app) => {
      const emailKey = app.email.trim().toLowerCase();
      let existing = map.get(emailKey);
      if (!existing && app.candidateUid) {
        existing = Array.from(map.values()).find((e) => e.uid === app.candidateUid);
      }

      if (existing) {
        existing.applications.push(app);
        if (!existing.phone && app.phone) existing.phone = app.phone;
        if (!existing.city && app.city) existing.city = app.city;
        if (!existing.institution && app.institution) existing.institution = app.institution;
        if (!existing.major && app.major) existing.major = app.major;
        if (existing.experienceYears === 0 && app.experienceYears > 0) {
          existing.experienceYears = app.experienceYears;
        }
        if (existing.skills.length === 0 && app.skills) {
          existing.skills = parseSkillsListJson('', app.skills);
        }
      } else {
        map.set(emailKey || app.id, {
          key: emailKey || app.id,
          uid: app.candidateUid || '',
          fullName: app.fullName,
          email: app.email,
          phone: app.phone,
          city: app.city,
          headline: '',
          photoUrl: '',
          educationLevel: app.educationLevel,
          institution: app.institution,
          major: app.major,
          experienceYears: app.experienceYears,
          skills: parseSkillsListJson('', app.skills),
          desiredRoles: [],
          desiredLocations: [],
          desiredEmploymentType: '',
          availability: '',
          expectedSalary: '',
          salaryRange: null,
          openToWork: true,
          hasPortalProfile: false,
          profile: null,
          applications: [app],
        });
      }
    });

    return Array.from(map.values()).sort((a, b) => a.fullName.localeCompare(b.fullName));
  }, [applications, profiles]);

  // Dynamic filter dropdown options from live candidates & open jobs
  const roleOptions = useMemo(() => {
    const set = new Set<string>();
    applicants.forEach((ap) => ap.desiredRoles.forEach((r) => set.add(r)));
    openJobs.forEach((j) => set.add(j.title));
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [applicants, openJobs]);

  const locationOptions = useMemo(() => {
    const set = new Set<string>();
    applicants.forEach((ap) => {
      ap.desiredLocations.forEach((loc) => set.add(loc));
      if (ap.city.trim()) set.add(ap.city.trim());
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [applicants]);

  const selectedJob = useMemo(
    () => (jobFilterId !== 'all' ? openJobs.find((j) => j.id === jobFilterId) ?? null : null),
    [jobFilterId, openJobs],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return applicants
      .map((ap) => ({
        entry: ap,
        jobMatch: selectedJob ? jobMatchReason(ap, selectedJob) : null,
      }))
      .filter(({ entry: ap, jobMatch }) => {
        if (selectedJob && !jobMatch) return false;
        if (eduFilter !== 'all' && ap.educationLevel !== eduFilter) return false;
        if (
          availabilityFilter !== 'all' &&
          ap.availability.toLowerCase() !== availabilityFilter.toLowerCase()
        ) {
          return false;
        }
        if (
          empTypeFilter !== 'all' &&
          ap.desiredEmploymentType.toLowerCase() !== empTypeFilter.toLowerCase()
        ) {
          return false;
        }
        if (roleFilter !== 'all') {
          const rf = roleFilter.toLowerCase();
          const hit =
            ap.desiredRoles.some((r) => r.toLowerCase().includes(rf) || rf.includes(r.toLowerCase())) ||
            ap.headline.toLowerCase().includes(rf) ||
            ap.applications.some((a) => a.jobTitle.toLowerCase().includes(rf));
          if (!hit) return false;
        }
        if (locationFilter !== 'all') {
          const lf = locationFilter.toLowerCase();
          const hit =
            ap.desiredLocations.some((l) => l.toLowerCase().includes(lf) || lf.includes(l.toLowerCase())) ||
            ap.city.toLowerCase().includes(lf);
          if (!hit) return false;
        }
        if (!matchesSalaryBand(ap, salaryFilter)) return false;

        if (!q) return true;
        const haystack = [
          ap.fullName,
          ap.email,
          ap.phone,
          ap.city,
          ap.headline,
          ap.institution,
          ap.major,
          ap.expectedSalary,
          ap.availability,
          ap.desiredEmploymentType,
          ...ap.skills,
          ...ap.desiredRoles,
          ...ap.desiredLocations,
          ...ap.applications.map((a) => a.jobTitle),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.includes(q);
      });
  }, [
    applicants,
    selectedJob,
    search,
    eduFilter,
    availabilityFilter,
    empTypeFilter,
    roleFilter,
    locationFilter,
    salaryFilter,
  ]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    jobFilterId !== 'all' ||
    roleFilter !== 'all' ||
    availabilityFilter !== 'all' ||
    empTypeFilter !== 'all' ||
    locationFilter !== 'all' ||
    salaryFilter !== 'all' ||
    eduFilter !== 'all';

  const resetFilters = () => {
    setSearch('');
    setJobFilterId('all');
    setRoleFilter('all');
    setAvailabilityFilter('all');
    setEmpTypeFilter('all');
    setLocationFilter('all');
    setSalaryFilter('all');
    setEduFilter('all');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Pelamar &amp; Talent Pool (Talent Search)
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Database terpadu seluruh kandidat ({applicants.length} pelamar unik dari{' '}
            {applications.length} lamaran &amp; {profiles.length} profil Portal Pelamar) dengan
            filter preferensi dan pencocokan loker aktif.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadProfiles()}
          disabled={profilesLoading}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 cursor-pointer shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${profilesLoading ? 'animate-spin' : ''}`} />
          Segarkan Talent Pool
        </button>
      </div>

      {/* Comprehensive Talent Search Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[240px]">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama, keahlian, peran diminati, kota, jurusan, atau email..."
              className="w-full pl-9 pr-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
            />
          </div>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="px-3 py-2 text-xs font-semibold text-red-600 bg-red-50 border border-red-200 rounded-lg hover:bg-red-100 cursor-pointer"
            >
              Reset Filter
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div>
            <label htmlFor="tp-job" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Loker Terkait (Sedang Dibuka)
            </label>
            <select
              id="tp-job"
              value={jobFilterId}
              onChange={(e) => setJobFilterId(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
            >
              <option value="all">Semua Pelamar (All)</option>
              {openJobs.map((job) => (
                <option key={job.id} value={job.id}>
                  {job.title} — {job.location}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tp-role" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Peran / Posisi Diminati
            </label>
            <select
              id="tp-role"
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
            >
              <option value="all">Semua Peran</option>
              {roleOptions.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tp-avail" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Ketersediaan Mulai Kerja
            </label>
            <select
              id="tp-avail"
              value={availabilityFilter}
              onChange={(e) => setAvailabilityFilter(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
            >
              <option value="all">Semua Ketersediaan</option>
              {CANDIDATE_AVAILABILITY_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tp-type" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Tipe Pekerjaan
            </label>
            <select
              id="tp-type"
              value={empTypeFilter}
              onChange={(e) => setEmpTypeFilter(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
            >
              <option value="all">Semua Tipe Kerja</option>
              {EMPLOYMENT_PREF_OPTIONS.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tp-loc" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Lokasi Kerja / Domisili
            </label>
            <select
              id="tp-loc"
              value={locationFilter}
              onChange={(e) => setLocationFilter(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
            >
              <option value="all">Semua Lokasi</option>
              {locationOptions.map((loc) => (
                <option key={loc} value={loc}>
                  {loc}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tp-salary" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Ekspektasi Gaji Bulanan
            </label>
            <select
              id="tp-salary"
              value={salaryFilter}
              onChange={(e) => setSalaryFilter(e.target.value as SalaryBand)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
            >
              {(Object.keys(SALARY_BAND_LABELS) as SalaryBand[]).map((band) => (
                <option key={band} value={band}>
                  {SALARY_BAND_LABELS[band]}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="tp-edu" className="block text-[11px] font-semibold text-slate-600 mb-1">
              Pendidikan Terakhir
            </label>
            <select
              id="tp-edu"
              value={eduFilter}
              onChange={(e) => setEduFilter(e.target.value as EducationLevel | 'all')}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg"
            >
              <option value="all">Semua Pendidikan</option>
              {EDUCATION_LEVELS.map((lv) => (
                <option key={lv} value={lv}>
                  {lv}
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-end">
            <div className="w-full px-3 py-2 bg-[#083F70]/5 border border-[#083F70]/15 rounded-lg text-[11px] text-[#083F70] font-medium tabular-nums">
              Menampilkan <strong>{filtered.length}</strong> dari {applicants.length} kandidat
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {isLoading && profilesLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat database pelamar...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Users className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-800">Belum ada kandidat sesuai filter</p>
            <p className="text-xs text-slate-500">
              Longgarkan salah satu filter di atas atau klik Reset Filter untuk melihat seluruh
              pelamar.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[960px] text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-5">Kandidat</th>
                  <th className="py-3 px-4">Kontak</th>
                  <th className="py-3 px-4">Preferensi Karier</th>
                  <th className="py-3 px-4">Pendidikan &amp; Pengalaman</th>
                  <th className="py-3 px-4 text-right">Lamaran</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map(({ entry: ap, jobMatch }) => (
                  <tr key={ap.key} className="hover:bg-slate-50/70">
                    <td className="py-3.5 px-5 align-top">
                      <div className="flex items-start gap-3">
                        <div className="w-9 h-9 rounded-full bg-[#083F70]/10 text-[#083F70] text-xs font-bold flex items-center justify-center shrink-0 overflow-hidden border border-slate-200">
                          {ap.photoUrl ? (
                            <img
                              src={ap.photoUrl}
                              alt={ap.fullName}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            getInitials(ap.fullName)
                          )}
                        </div>
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="font-semibold text-slate-900">{ap.fullName}</p>
                            {ap.hasPortalProfile && (
                              <span className="text-[10px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                                Portal
                              </span>
                            )}
                            {jobMatch === 'applied' && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-white bg-[#083F70] px-1.5 py-0.5 rounded">
                                <CheckCircle2 className="w-2.5 h-2.5" />
                                Melamar Loker
                              </span>
                            )}
                            {jobMatch === 'matched' && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-[#8A5B00] bg-amber-50 border border-amber-200 px-1.5 py-0.5 rounded">
                                <Sparkles className="w-2.5 h-2.5" />
                                Cocok Preferensi
                              </span>
                            )}
                          </div>
                          {ap.headline && (
                            <p className="text-[11px] text-slate-600 line-clamp-1">{ap.headline}</p>
                          )}
                          <p className="text-[11px] text-slate-500 inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {ap.city || 'Domisili tidak diisi'}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top text-slate-700">
                      <p className="break-all">{ap.email}</p>
                      <p className="text-slate-500 font-mono tabular-nums mt-0.5">
                        {ap.phone || '—'}
                      </p>
                    </td>

                    <td className="py-3.5 px-4 align-top space-y-1 max-w-[260px]">
                      {ap.desiredRoles.length > 0 ? (
                        <div className="flex flex-wrap gap-1">
                          {ap.desiredRoles.slice(0, 3).map((r) => (
                            <span
                              key={r}
                              className="px-2 py-0.5 text-[10px] font-medium bg-[#083F70]/5 text-[#083F70] border border-[#083F70]/15 rounded"
                            >
                              {r}
                            </span>
                          ))}
                          {ap.desiredRoles.length > 3 && (
                            <span className="text-[10px] text-slate-500">
                              +{ap.desiredRoles.length - 3}
                            </span>
                          )}
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-400">Peran belum diatur</p>
                      )}
                      <div className="text-[11px] text-slate-600 space-y-0.5">
                        {ap.desiredLocations.length > 0 && (
                          <p className="truncate">Lokasi: {ap.desiredLocations.join(', ')}</p>
                        )}
                        {(ap.desiredEmploymentType || ap.availability) && (
                          <p className="truncate">
                            {[ap.desiredEmploymentType, ap.availability].filter(Boolean).join(' · ')}
                          </p>
                        )}
                        {ap.expectedSalary && (
                          <p className="font-semibold text-slate-800 truncate">
                            Gaji: {ap.expectedSalary}
                          </p>
                        )}
                      </div>
                    </td>

                    <td className="py-3.5 px-4 align-top text-slate-700">
                      <p className="font-medium">
                        {ap.educationLevel}
                        {ap.major ? ` · ${ap.major}` : ''}
                      </p>
                      <p className="text-slate-500 mt-0.5 tabular-nums">
                        {ap.experienceYears} thn pengalaman
                        {ap.institution ? ` · ${ap.institution}` : ''}
                      </p>
                    </td>

                    <td className="py-3.5 px-4 align-top text-right font-mono tabular-nums font-semibold text-slate-900">
                      {ap.applications.length} lamaran
                    </td>

                    <td className="py-3.5 px-5 align-top text-right">
                      <button
                        type="button"
                        onClick={() => setSelected(ap)}
                        className="text-[#083F70] font-semibold hover:underline cursor-pointer"
                      >
                        Detail
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Applicant Detail Modal */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          onClick={() => setSelected(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[88vh] overflow-y-auto bg-white rounded-2xl border border-slate-200 p-6 space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div className="flex items-start gap-3.5 min-w-0">
                <div className="w-14 h-14 rounded-xl bg-[#083F70] text-white text-lg font-bold flex items-center justify-center overflow-hidden shrink-0">
                  {selected.photoUrl ? (
                    <img
                      src={selected.photoUrl}
                      alt={selected.fullName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    getInitials(selected.fullName)
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-lg font-bold text-slate-900">{selected.fullName}</h3>
                  {selected.headline && (
                    <p className="text-xs text-slate-600 mt-0.5">{selected.headline}</p>
                  )}
                  <p className="text-xs text-slate-500 mt-1 break-all">
                    {selected.email} · {selected.phone || '—'} · {selected.city || '—'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelected(null)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
                aria-label="Tutup detail pelamar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Preferensi Karier */}
            <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3 text-xs">
              <p className="font-bold text-slate-900 inline-flex items-center gap-1.5">
                <Briefcase className="w-3.5 h-3.5 text-[#083F70]" />
                Preferensi Karier
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <p className="text-slate-500">Peran Diminati</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {selected.desiredRoles.length > 0 ? selected.desiredRoles.join(', ') : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Lokasi Preferensi</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {selected.desiredLocations.length > 0
                      ? selected.desiredLocations.join(', ')
                      : '—'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Tipe Pekerjaan</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {selected.desiredEmploymentType || '—'}
                  </p>
                </div>
                <div>
                  <p className="text-slate-500">Ketersediaan Mulai Kerja</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {selected.availability || '—'}
                  </p>
                </div>
                <div className="sm:col-span-2">
                  <p className="text-slate-500">Ekspektasi Gaji Bulanan</p>
                  <p className="font-semibold text-slate-900 mt-0.5">
                    {selected.expectedSalary || '—'}
                  </p>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <p className="text-slate-500">Pendidikan</p>
                <p className="font-semibold text-slate-900 mt-0.5">{selected.educationLevel}</p>
              </div>
              <div>
                <p className="text-slate-500">Pengalaman</p>
                <p className="font-semibold text-slate-900 mt-0.5 tabular-nums">
                  {selected.experienceYears} tahun
                </p>
              </div>
              <div className="col-span-2">
                <p className="text-slate-500">Institusi &amp; Jurusan</p>
                <p className="font-semibold text-slate-900 mt-0.5">
                  {[selected.institution, selected.major].filter(Boolean).join(' · ') || '—'}
                </p>
              </div>
              {selected.skills.length > 0 && (
                <div className="col-span-2">
                  <p className="text-slate-500 mb-1.5">Keahlian</p>
                  <div className="flex flex-wrap gap-1.5">
                    {selected.skills.map((s) => (
                      <span
                        key={s}
                        className="px-2.5 py-0.5 bg-slate-100 border border-slate-200 rounded text-[11px] font-medium text-slate-800"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold text-slate-700">
                Riwayat Lamaran ({selected.applications.length})
              </h4>
              {selected.applications.length === 0 ? (
                <p className="text-xs text-slate-500 p-3 bg-slate-50 border border-slate-200 rounded-xl">
                  Kandidat ini terdaftar di Portal Pelamar dan belum melamar ke posisi tertentu.
                </p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {selected.applications.map((app) => (
                    <button
                      key={app.id}
                      type="button"
                      onClick={() => {
                        setSelected(null);
                        onOpenApplication(app.id);
                      }}
                      className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 hover:bg-slate-50 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {app.jobTitle}
                        </p>
                        <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          {app.applicationNumber} · {formatTimestampId(app.createdAt)} ·{' '}
                          {APPLICATION_STATUS_LABELS[app.status]}
                        </p>
                      </div>
                      <ArrowRight className="w-4 h-4 text-[#083F70] shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
