import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  ArrowRight,
  Award,
  Briefcase,
  Camera,
  ChevronDown,
  ChevronUp,
  Eye,
  Globe,
  GraduationCap,
  Pencil,
  Plus,
  Settings,
  Sparkles,
  Trash2,
  TrendingUp,
  Upload,
  X,
} from 'lucide-react';
import {
  CERTIFICATION_KINDS,
  LANGUAGE_PROFICIENCIES,
  MONTH_SHORT_ID,
  PHONE_COUNTRY_CODES,
  calcCandidateProfileStrength,
  formatMonthYearRangeId,
  isSafeCandidatePhotoUrl,
  makeProfileItemId,
  parseCareerHistoryJson,
  parseCertificationsJson,
  parseEducationsJson,
  parseLanguagesJson,
  parseSkillsListJson,
  splitFullName,
  type CandidateCareerItem,
  type CandidateCertificationItem,
  type CandidateEducationItem,
  type CandidateLanguageItem,
  type CandidateProfileInput,
  type CertificationKind,
  type LanguageProficiency,
} from '../types/karierku';

// --- Shared Slide-Over Drawer ---
export function ProfileSlideDrawer({
  open,
  title,
  subtitle,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label={title}
    >
      <div
        className="fixed inset-0 bg-slate-900/45 transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />
      <aside className="relative z-10 w-full max-w-md bg-white h-full shadow-2xl flex flex-col">
        <div className="flex items-start justify-between gap-3 px-6 py-5 border-b border-slate-200 shrink-0">
          <div className="min-w-0">
            <h2 className="text-xl font-bold text-slate-900 leading-tight">{title}</h2>
            {subtitle && <p className="text-xs text-slate-500 mt-1 leading-relaxed">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel"
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
      </aside>
    </div>
  );
}

// --- Client-side Avatar Compression (160x160 JPEG <= 32KB) ---
export async function compressAvatarFile(file: File): Promise<string> {
  if (!['image/jpeg', 'image/jpg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Gunakan format foto JPG, PNG, atau WebP.');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ukuran file foto maksimal 10 MB sebelum dikompresi.');
  }

  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      el.src = objectUrl;
    });

    const size = 160;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Browser tidak mendukung pemrosesan gambar.');

    // White background so transparent PNGs look crisp
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, size, size);

    const minDim = Math.min(img.naturalWidth || img.width, img.naturalHeight || img.height);
    const sx = ((img.naturalWidth || img.width) - minDim) / 2;
    const sy = ((img.naturalHeight || img.height) - minDim) / 2;
    ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);

    const qualities = [0.8, 0.68, 0.55, 0.42, 0.3];
    for (const q of qualities) {
      const dataUrl = canvas.toDataURL('image/jpeg', q);
      if (dataUrl.length <= 32000) return dataUrl;
    }

    // Fallback smaller dimensions if image is very noisy
    canvas.width = 120;
    canvas.height = 120;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, 120, 120);
    ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, 120, 120);
    const fallbackUrl = canvas.toDataURL('image/jpeg', 0.62);
    if (fallbackUrl.length <= 34000) return fallbackUrl;

    throw new Error('Foto terlalu besar untuk disimpan. Coba gunakan gambar lain.');
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

const YEARS = Array.from({ length: 60 }, (_, i) => String(new Date().getFullYear() + 5 - i));
const MONTHS = MONTH_SHORT_ID.map((label, idx) => ({
  value: String(idx + 1).padStart(2, '0'),
  label,
}));

function PrivacyReminderNote() {
  return (
    <p className="text-[11px] text-slate-500 leading-relaxed bg-slate-50 border border-slate-200 rounded-lg px-3 py-2.5">
      Jaga diri Anda. Jangan sertakan informasi pribadi sensitif seperti nomor KTP/identitas,
      kesehatan, ras, agama, atau data keuangan.
    </p>
  );
}

// --- Personal Info & Avatar Drawer (Triggered from Profile Header) ---
export function PersonalInfoDrawer({
  open,
  draft,
  userEmail,
  onClose,
  onSave,
}: {
  open: boolean;
  draft: CandidateProfileInput;
  userEmail: string;
  onClose: () => void;
  onSave: (next: CandidateProfileInput) => Promise<void>;
}) {
  const split = useMemo(() => splitFullName(draft.fullName), [draft.fullName]);
  const [firstName, setFirstName] = useState(draft.firstName || split.firstName);
  const [lastName, setLastName] = useState(draft.lastName || split.lastName);
  const [headline, setHeadline] = useState(draft.headline);
  const [city, setCity] = useState(draft.city);
  const [phoneCountryCode, setPhoneCountryCode] = useState(draft.phoneCountryCode || '+62');
  const [phone, setPhone] = useState(draft.phone);
  const [photoUrl, setPhotoUrl] = useState(draft.photoUrl || '');
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const sp = splitFullName(draft.fullName);
    setFirstName(draft.firstName || sp.firstName);
    setLastName(draft.lastName || sp.lastName);
    setHeadline(draft.headline);
    setCity(draft.city);
    setPhoneCountryCode(draft.phoneCountryCode || '+62');
    setPhone(draft.phone);
    setPhotoUrl(draft.photoUrl || '');
    setShowUrlInput(false);
    setError(null);
  }, [open, draft]);

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    setError(null);
    setUploading(true);
    try {
      const dataUrl = await compressAvatarFile(file);
      setPhotoUrl(dataUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses foto profil.');
    } finally {
      setUploading(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const f = firstName.trim();
    const l = lastName.trim();
    const combined = [f, l].filter(Boolean).join(' ').slice(0, 120);
    if (combined.length < 2) {
      setError('Nama depan wajib diisi (minimal 2 karakter).');
      return;
    }
    const cleanPhone = phone.trim();
    if (cleanPhone && !/^[0-9+\-\s()]+$/.test(cleanPhone)) {
      setError('Nomor telepon hanya boleh berisi angka, spasi, +, -, atau tanda kurung.');
      return;
    }
    const cleanPhoto = photoUrl.trim();
    if (cleanPhoto && !isSafeCandidatePhotoUrl(cleanPhoto)) {
      setError('Foto profil harus berupa unggahan JPG/PNG/WebP atau tautan https:// yang valid.');
      return;
    }

    setSaving(true);
    try {
      await onSave({
        ...draft,
        firstName: f.slice(0, 60),
        lastName: l.slice(0, 60),
        fullName: combined,
        headline: headline.trim().slice(0, 140),
        city: city.trim().slice(0, 100),
        phoneCountryCode: phoneCountryCode || '+62',
        phone: cleanPhone.slice(0, 32),
        photoUrl: cleanPhoto,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan info pribadi.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ProfileSlideDrawer open={open} title="Ubah info pribadi" onClose={onClose}>
      <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
            {error}
          </div>
        )}

        {/* Photo Uploader */}
        <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
          <p className="text-xs font-bold text-slate-800">Foto profil pelamar</p>
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-xl bg-[#083F70] text-white overflow-hidden flex items-center justify-center shrink-0 border border-slate-200">
              {isSafeCandidatePhotoUrl(photoUrl) ? (
                <img
                  src={photoUrl}
                  alt="Pratinjau foto profil"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Camera className="w-6 h-6 text-white/80" />
              )}
            </div>
            <div className="space-y-1.5 min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="hidden"
                  onChange={(e) => void handleFileChange(e.target.files?.[0] ?? null)}
                />
                <button
                  type="button"
                  disabled={uploading}
                  onClick={() => fileRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" />
                  {uploading ? 'Memproses...' : 'Perbarui foto'}
                </button>
                {photoUrl && (
                  <button
                    type="button"
                    onClick={() => setPhotoUrl('')}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Hapus
                  </button>
                )}
              </div>
              <p className="text-[11px] text-slate-500">
                JPG, PNG, atau WebP (otomatis dioptimalkan).{' '}
                <button
                  type="button"
                  onClick={() => setShowUrlInput((v) => !v)}
                  className="text-[#083F70] font-semibold hover:underline cursor-pointer"
                >
                  {showUrlInput ? 'Tutup tautan' : 'Atau pakai URL HTTPS'}
                </button>
              </p>
            </div>
          </div>
          {showUrlInput && (
            <input
              type="url"
              value={photoUrl.startsWith('data:') ? '' : photoUrl}
              onChange={(e) => setPhotoUrl(e.target.value)}
              placeholder="https://contoh.com/foto-profil.jpg"
              className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
            />
          )}
        </div>

        {/* Name Split */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label htmlFor="pi-first" className="block text-xs font-bold text-slate-800 mb-1.5">
              Nama depan
            </label>
            <input
              id="pi-first"
              type="text"
              required
              maxLength={60}
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              placeholder="Nama depan"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
            />
          </div>
          <div>
            <label htmlFor="pi-last" className="block text-xs font-bold text-slate-800 mb-1.5">
              Nama belakang
            </label>
            <input
              id="pi-last"
              type="text"
              maxLength={60}
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              placeholder="Nama belakang / gelar"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
            />
          </div>
        </div>

        <div>
          <label htmlFor="pi-headline" className="block text-xs font-bold text-slate-800 mb-1.5">
            Headline profesi <span className="font-normal text-slate-500">(opsional)</span>
          </label>
          <input
            id="pi-headline"
            type="text"
            maxLength={140}
            value={headline}
            onChange={(e) => setHeadline(e.target.value)}
            placeholder="Contoh: HR Generalist | Rekrutmen & Pengembangan SDM"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
          />
        </div>

        <div>
          <label htmlFor="pi-city" className="block text-xs font-bold text-slate-800 mb-1.5">
            Lokasi rumah
          </label>
          <input
            id="pi-city"
            type="text"
            maxLength={100}
            value={city}
            onChange={(e) => setCity(e.target.value)}
            placeholder="Contoh: Jakarta Raya"
            className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
          />
        </div>

        <div>
          <label htmlFor="pi-phone" className="block text-xs font-bold text-slate-800 mb-1.5">
            Nomor telepon <span className="font-normal text-slate-500">(direkomendasikan)</span>
          </label>
          <div className="grid grid-cols-12 gap-2.5">
            <select
              aria-label="Kode negara"
              value={phoneCountryCode}
              onChange={(e) => setPhoneCountryCode(e.target.value)}
              className="col-span-5 px-2.5 py-2.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
            >
              {PHONE_COUNTRY_CODES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
            <div className="col-span-7 flex items-center border border-slate-300 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-[#083F70]/25">
              <span className="px-2.5 py-2.5 text-xs font-mono text-slate-500 bg-slate-50 border-r border-slate-200 shrink-0">
                {phoneCountryCode}
              </span>
              <input
                id="pi-phone"
                type="tel"
                maxLength={32}
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="812xxxxxxx"
                className="w-full px-3 py-2.5 text-sm focus:outline-none"
              />
            </div>
          </div>
        </div>

        <div className="pt-2 border-t border-slate-100">
          <p className="text-xs font-bold text-slate-800">Alamat email</p>
          <p className="text-sm text-slate-700 mt-1 break-all">{userEmail}</p>
          <p className="text-[11px] text-slate-500 mt-0.5">
            Email terhubung dengan akun login Karierku Anda.
          </p>
        </div>

        <div className="pt-3 flex items-center gap-3">
          <button
            type="submit"
            disabled={saving || uploading}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
          >
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 text-sm font-semibold text-[#083F70] hover:bg-slate-100 rounded-lg cursor-pointer"
          >
            Batal
          </button>
        </div>
      </form>
    </ProfileSlideDrawer>
  );
}

// --- Active Drawer Type for the 6 Profile Sections ---
type SectionDrawerState =
  | { type: 'none' }
  | { type: 'bio' }
  | { type: 'career'; item: CandidateCareerItem | null }
  | { type: 'education'; item: CandidateEducationItem | null }
  | { type: 'certification'; item: CandidateCertificationItem | null }
  | { type: 'skills' }
  | { type: 'language'; item: CandidateLanguageItem | null };

interface CandidateProfileTabProps {
  draft: CandidateProfileInput;
  applicationsCount: number;
  interviewsCount: number;
  unreadHrChatsCount: number;
  onSaveProfile: (next: CandidateProfileInput) => Promise<void>;
  onJumpToActivity: () => void;
  onJumpToVisibility: () => void;
}

export function CandidateProfileTab({
  draft,
  applicationsCount,
  interviewsCount,
  unreadHrChatsCount,
  onSaveProfile,
  onJumpToActivity,
  onJumpToVisibility,
}: CandidateProfileTabProps) {
  const [drawer, setDrawer] = useState<SectionDrawerState>({ type: 'none' });
  const [expandedCareerIds, setExpandedCareerIds] = useState<Record<string, boolean>>({});
  const [expandedCertIds, setExpandedCertIds] = useState<Record<string, boolean>>({});
  const [drawerSaving, setDrawerSaving] = useState(false);
  const [drawerError, setDrawerError] = useState<string | null>(null);

  // Parsed structured lists
  const careers = useMemo(() => parseCareerHistoryJson(draft.careerHistoryJson), [draft.careerHistoryJson]);
  const educations = useMemo(
    () => parseEducationsJson(draft.educationsJson, draft),
    [draft.educationsJson, draft],
  );
  const certifications = useMemo(
    () => parseCertificationsJson(draft.certificationsJson),
    [draft.certificationsJson],
  );
  const skills = useMemo(
    () => parseSkillsListJson(draft.skillsListJson, draft.skills),
    [draft.skillsListJson, draft.skills],
  );
  const languages = useMemo(() => parseLanguagesJson(draft.languagesJson), [draft.languagesJson]);
  const strength = useMemo(() => calcCandidateProfileStrength(draft), [draft]);

  // --- Form states per drawer ---
  const [bioText, setBioText] = useState('');
  const [carForm, setCarForm] = useState<CandidateCareerItem>({
    id: '',
    title: '',
    company: '',
    startMonth: '',
    startYear: '',
    endMonth: '',
    endYear: '',
    isCurrent: false,
    description: '',
  });
  const [eduForm, setEduForm] = useState<CandidateEducationItem>({
    id: '',
    qualification: '',
    institution: '',
    isCompleted: true,
    completionYear: '',
    highlights: '',
  });
  const [certForm, setCertForm] = useState<CandidateCertificationItem>({
    id: '',
    name: '',
    kind: 'Sertifikasi',
    issuer: '',
    issueMonth: '',
    issueYear: '',
    expiryMonth: '',
    expiryYear: '',
    noExpiry: false,
    description: '',
  });
  const [skillsDraft, setSkillsDraft] = useState<string[]>([]);
  const [skillInput, setSkillInput] = useState('');
  const [langForm, setLangForm] = useState<CandidateLanguageItem>({
    id: '',
    name: '',
    proficiency: 'Menengah',
  });

  const openDrawer = (next: SectionDrawerState) => {
    setDrawerError(null);
    if (next.type === 'bio') {
      setBioText(draft.bio);
    } else if (next.type === 'career') {
      setCarForm(
        next.item
          ? { ...next.item }
          : {
              id: makeProfileItemId('car'),
              title: '',
              company: '',
              startMonth: '',
              startYear: '',
              endMonth: '',
              endYear: '',
              isCurrent: false,
              description: '',
            },
      );
    } else if (next.type === 'education') {
      setEduForm(
        next.item
          ? { ...next.item }
          : {
              id: makeProfileItemId('edu'),
              qualification: '',
              institution: '',
              isCompleted: true,
              completionYear: '',
              highlights: '',
            },
      );
    } else if (next.type === 'certification') {
      setCertForm(
        next.item
          ? { ...next.item }
          : {
              id: makeProfileItemId('cert'),
              name: '',
              kind: 'Sertifikasi',
              issuer: '',
              issueMonth: '',
              issueYear: '',
              expiryMonth: '',
              expiryYear: '',
              noExpiry: false,
              description: '',
            },
      );
    } else if (next.type === 'skills') {
      setSkillsDraft([...skills]);
      setSkillInput('');
    } else if (next.type === 'language') {
      setLangForm(
        next.item
          ? { ...next.item }
          : {
              id: makeProfileItemId('lang'),
              name: '',
              proficiency: 'Menengah',
            },
      );
    }
    setDrawer(next);
  };

  const closeDrawer = () => {
    if (drawerSaving) return;
    setDrawer({ type: 'none' });
    setDrawerError(null);
  };

  const persistUpdate = async (patch: Partial<CandidateProfileInput>) => {
    setDrawerSaving(true);
    setDrawerError(null);
    try {
      await onSaveProfile({ ...draft, ...patch });
      setDrawer({ type: 'none' });
    } catch (err) {
      setDrawerError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan profil.');
    } finally {
      setDrawerSaving(false);
    }
  };

  // --- Save handlers ---
  const handleSaveBio = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned = bioText.trim().slice(0, 1500);
    await persistUpdate({ bio: cleaned });
  };

  const buildCareerSyncPatch = (nextList: CandidateCareerItem[]): Partial<CandidateProfileInput> => {
    const serialized = JSON.stringify(nextList);
    if (serialized.length > 20000) {
      throw new Error('Data riwayat karier terlalu panjang. Ringkas sebagian deskripsi.');
    }
    const summaryText = nextList
      .slice(0, 6)
      .map((c) => {
        const { rangeText } = formatMonthYearRangeId(
          c.startMonth,
          c.startYear,
          c.endMonth,
          c.endYear,
          c.isCurrent,
        );
        return `${rangeText ? `${rangeText} · ` : ''}${c.title}${c.company ? ` di ${c.company}` : ''}`;
      })
      .join('\n')
      .slice(0, 2000);
    return {
      careerHistoryJson: serialized,
      experienceSummary: summaryText || draft.experienceSummary,
    };
  };

  const handleSaveCareer = async (e: FormEvent) => {
    e.preventDefault();
    if (carForm.title.trim().length < 2) {
      setDrawerError('Posisi pekerjaan wajib diisi (minimal 2 karakter).');
      return;
    }
    if (carForm.company.trim().length < 2) {
      setDrawerError('Nama perusahaan wajib diisi (minimal 2 karakter).');
      return;
    }
    const item: CandidateCareerItem = {
      ...carForm,
      title: carForm.title.trim().slice(0, 120),
      company: carForm.company.trim().slice(0, 120),
      endMonth: carForm.isCurrent ? '' : carForm.endMonth,
      endYear: carForm.isCurrent ? '' : carForm.endYear,
      description: carForm.description.trim().slice(0, 1500),
    };
    const exists = careers.some((c) => c.id === item.id);
    const nextList = exists
      ? careers.map((c) => (c.id === item.id ? item : c))
      : [item, ...careers];
    if (nextList.length > 30) {
      setDrawerError('Maksimal 30 riwayat karier.');
      return;
    }
    try {
      await persistUpdate(buildCareerSyncPatch(nextList));
    } catch (err) {
      setDrawerError(err instanceof Error ? err.message : 'Gagal menyimpan riwayat karier.');
    }
  };

  const handleDeleteCareer = async () => {
    if (drawer.type !== 'career' || !drawer.item) return;
    const nextList = careers.filter((c) => c.id !== drawer.item!.id);
    await persistUpdate({
      careerHistoryJson: JSON.stringify(nextList),
      experienceSummary: nextList.length
        ? nextList
            .slice(0, 6)
            .map((c) => `${c.title}${c.company ? ` di ${c.company}` : ''}`)
            .join('\n')
            .slice(0, 2000)
        : '',
    });
  };

  const handleSaveEducation = async (e: FormEvent) => {
    e.preventDefault();
    if (eduForm.qualification.trim().length < 2) {
      setDrawerError('Kursus atau kualifikasi wajib diisi.');
      return;
    }
    if (eduForm.institution.trim().length < 2) {
      setDrawerError('Nama lembaga / universitas wajib diisi.');
      return;
    }
    const item: CandidateEducationItem = {
      ...eduForm,
      qualification: eduForm.qualification.trim().slice(0, 140),
      institution: eduForm.institution.trim().slice(0, 140),
      completionYear: eduForm.isCompleted ? eduForm.completionYear : '',
      highlights: eduForm.highlights.trim().slice(0, 800),
    };
    const exists = educations.some((x) => x.id === item.id);
    const nextList = exists
      ? educations.map((x) => (x.id === item.id ? item : x))
      : [item, ...educations];
    if (nextList.length > 15) {
      setDrawerError('Maksimal 15 entri pendidikan.');
      return;
    }
    const serialized = JSON.stringify(nextList);
    if (serialized.length > 10000) {
      setDrawerError('Data pendidikan melebihi batas penyimpanan.');
      return;
    }
    const primary = nextList[0];
    await persistUpdate({
      educationsJson: serialized,
      institution: primary?.institution ?? '',
      graduationYear:
        primary?.completionYear && /^[0-9]{4}$/.test(primary.completionYear)
          ? primary.completionYear
          : draft.graduationYear,
    });
  };

  const handleDeleteEducation = async () => {
    if (drawer.type !== 'education' || !drawer.item) return;
    const nextList = educations.filter((x) => x.id !== drawer.item!.id);
    const primary = nextList[0];
    await persistUpdate({
      educationsJson: JSON.stringify(nextList),
      institution: primary?.institution ?? '',
      major: primary ? draft.major : '',
    });
  };

  const handleSaveCertification = async (e: FormEvent) => {
    e.preventDefault();
    if (certForm.name.trim().length < 2) {
      setDrawerError('Nama lisensi, sertifikat, seminar, atau pelatihan wajib diisi.');
      return;
    }
    const item: CandidateCertificationItem = {
      ...certForm,
      name: certForm.name.trim().slice(0, 140),
      issuer: certForm.issuer.trim().slice(0, 140),
      expiryMonth: certForm.noExpiry ? '' : certForm.expiryMonth,
      expiryYear: certForm.noExpiry ? '' : certForm.expiryYear,
      description: certForm.description.trim().slice(0, 800),
    };
    const exists = certifications.some((x) => x.id === item.id);
    const nextList = exists
      ? certifications.map((x) => (x.id === item.id ? item : x))
      : [item, ...certifications];
    if (nextList.length > 30) {
      setDrawerError('Maksimal 30 lisensi & sertifikasi.');
      return;
    }
    const serialized = JSON.stringify(nextList);
    if (serialized.length > 15000) {
      setDrawerError('Data lisensi & sertifikasi melebihi batas penyimpanan.');
      return;
    }
    const summaryText = nextList
      .slice(0, 6)
      .map((x) => `${x.name}${x.issuer ? ` (${x.issuer})` : ''}`)
      .join(', ')
      .slice(0, 500);
    await persistUpdate({
      certificationsJson: serialized,
      certifications: summaryText,
    });
  };

  const handleDeleteCertification = async () => {
    if (drawer.type !== 'certification' || !drawer.item) return;
    const nextList = certifications.filter((x) => x.id !== drawer.item!.id);
    const summaryText = nextList
      .slice(0, 6)
      .map((x) => `${x.name}${x.issuer ? ` (${x.issuer})` : ''}`)
      .join(', ')
      .slice(0, 500);
    await persistUpdate({
      certificationsJson: JSON.stringify(nextList),
      certifications: summaryText,
    });
  };

  const handleAddSkillChip = () => {
    const raw = skillInput.trim();
    if (!raw) return;
    const parts = raw
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const existingLower = new Set(skillsDraft.map((s) => s.toLowerCase()));
    const next = [...skillsDraft];
    for (const p of parts) {
      if (next.length >= 50) break;
      if (p.length <= 60 && !existingLower.has(p.toLowerCase())) {
        existingLower.add(p.toLowerCase());
        next.push(p);
      }
    }
    setSkillsDraft(next);
    setSkillInput('');
  };

  const handleSaveSkills = async (e: FormEvent) => {
    e.preventDefault();
    let finalSkills = [...skillsDraft];
    const pending = skillInput.trim();
    if (pending && finalSkills.length < 50) {
      const lower = new Set(finalSkills.map((s) => s.toLowerCase()));
      if (!lower.has(pending.toLowerCase())) finalSkills.push(pending.slice(0, 60));
    }
    const serialized = JSON.stringify(finalSkills);
    if (serialized.length > 4000) {
      setDrawerError('Daftar keahlian melebihi batas penyimpanan.');
      return;
    }
    await persistUpdate({
      skillsListJson: serialized,
      skills: finalSkills.join(', ').slice(0, 400),
    });
  };

  const handleSaveLanguage = async (e: FormEvent) => {
    e.preventDefault();
    const cleanName = langForm.name.trim().slice(0, 60);
    if (cleanName.length < 2) {
      setDrawerError('Nama bahasa wajib diisi.');
      return;
    }
    const item: CandidateLanguageItem = {
      ...langForm,
      name: cleanName,
    };
    const exists = languages.some((x) => x.id === item.id);
    const nextList = exists
      ? languages.map((x) => (x.id === item.id ? item : x))
      : [...languages, item];
    if (nextList.length > 20) {
      setDrawerError('Maksimal 20 bahasa.');
      return;
    }
    const serialized = JSON.stringify(nextList);
    if (serialized.length > 4000) {
      setDrawerError('Daftar bahasa melebihi batas penyimpanan.');
      return;
    }
    await persistUpdate({ languagesJson: serialized });
  };

  const handleDeleteLanguage = async () => {
    if (drawer.type !== 'language' || !drawer.item) return;
    const nextList = languages.filter((x) => x.id !== drawer.item!.id);
    await persistUpdate({ languagesJson: JSON.stringify(nextList) });
  };

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT MAIN COLUMN: 6 PROFILE SECTIONS */}
        <div className="lg:col-span-8 space-y-6">
          {/* 1. Ringkasan Pribadi */}
          <section className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Ringkasan pribadi</h2>
            <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 relative">
              <button
                type="button"
                onClick={() => openDrawer({ type: 'bio' })}
                aria-label="Ubah ringkasan pribadi"
                title="Ubah ringkasan pribadi"
                className="absolute top-4 right-4 p-2 text-slate-500 hover:text-[#083F70] hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
              >
                <Pencil className="w-4 h-4" />
              </button>
              {draft.bio.trim() ? (
                <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line pr-9">
                  {draft.bio}
                </p>
              ) : (
                <div className="pr-9 space-y-2">
                  <p className="text-sm text-slate-500 leading-relaxed">
                    Belum ada ringkasan pribadi. Tambahkan rangkuman singkat pengalaman, kekuatan
                    utama, dan ambisi karier Anda agar menarik perhatian tim HR.
                  </p>
                  <button
                    type="button"
                    onClick={() => openDrawer({ type: 'bio' })}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#083F70] hover:underline cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah ringkasan pribadi
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* 2. Riwayat Karier */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">Riwayat karier</h2>
              <button
                type="button"
                onClick={() => openDrawer({ type: 'career', item: null })}
                className="text-sm font-semibold text-[#083F70] hover:underline cursor-pointer inline-flex items-center gap-1"
              >
                Tambah
              </button>
            </div>

            {careers.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-3">
                {draft.experienceSummary.trim() ? (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="space-y-1">
                        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wide">
                          Ringkasan Pengalaman Sebelumnya
                        </p>
                        <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
                          {draft.experienceSummary}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openDrawer({ type: 'career', item: null })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#083F70] border border-[#083F70]/30 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Jabatan Terstruktur
                    </button>
                  </>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <Briefcase className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
                      <p className="text-sm text-slate-500">
                        Tambahkan pengalaman kerja Anda (Karir 1, Karir 2, dan seterusnya) agar HR
                        dapat memahami rekam jejak Anda secara lengkap.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openDrawer({ type: 'career', item: null })}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Jabatan
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {careers.map((item) => {
                  const { rangeText, durationText } = formatMonthYearRangeId(
                    item.startMonth,
                    item.startYear,
                    item.endMonth,
                    item.endYear,
                    item.isCurrent,
                  );
                  const isLong = item.description.length > 180;
                  const expanded = Boolean(expandedCareerIds[item.id]);
                  return (
                    <article
                      key={item.id}
                      className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 relative"
                    >
                      <button
                        type="button"
                        onClick={() => openDrawer({ type: 'career', item })}
                        aria-label={`Ubah jabatan ${item.title}`}
                        title="Ubah / Hapus jabatan"
                        className="absolute top-4 right-4 p-2 text-slate-500 hover:text-[#083F70] hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>

                      <div className="pr-9 space-y-1">
                        <h3 className="text-base font-bold text-slate-900">{item.title}</h3>
                        <p className="text-sm font-medium text-slate-700">{item.company}</p>
                        {(rangeText || durationText) && (
                          <p className="text-xs text-slate-500">
                            {rangeText}
                            {rangeText && durationText ? ' ' : ''}
                            {durationText ? `(${durationText})` : ''}
                          </p>
                        )}
                      </div>

                      {item.description.trim() && (
                        <div className="mt-3 space-y-1.5">
                          <p
                            className={`text-sm text-slate-600 whitespace-pre-line leading-relaxed ${
                              !expanded && isLong ? 'line-clamp-3' : ''
                            }`}
                          >
                            {item.description}
                          </p>
                          {isLong && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCareerIds((prev) => ({
                                  ...prev,
                                  [item.id]: !prev[item.id],
                                }))
                              }
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#083F70] hover:underline cursor-pointer"
                            >
                              {expanded ? (
                                <>
                                  Lebih sedikit <ChevronUp className="w-3.5 h-3.5" />
                                </>
                              ) : (
                                <>
                                  Lebih banyak <ChevronDown className="w-3.5 h-3.5" />
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* 3. Informasi Pendidikan */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">Pendidikan</h2>
              <button
                type="button"
                onClick={() => openDrawer({ type: 'education', item: null })}
                className="text-sm font-semibold text-[#083F70] hover:underline cursor-pointer"
              >
                Tambah
              </button>
            </div>

            {educations.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <GraduationCap className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
                  <p className="text-sm text-slate-500">
                    Tambahkan riwayat pendidikan formal atau kursus kualifikasi Anda.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openDrawer({ type: 'education', item: null })}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Pendidikan
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {educations.map((edu) => (
                  <article
                    key={edu.id}
                    className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 relative"
                  >
                    <button
                      type="button"
                      onClick={() => openDrawer({ type: 'education', item: edu })}
                      aria-label={`Ubah pendidikan ${edu.qualification}`}
                      title="Ubah / Hapus pendidikan"
                      className="absolute top-4 right-4 p-2 text-slate-500 hover:text-[#083F70] hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <div className="pr-9 space-y-1">
                      <h3 className="text-base font-bold text-slate-900">{edu.qualification}</h3>
                      <p className="text-sm font-medium text-slate-700">{edu.institution}</p>
                      <p className="text-xs text-slate-500">
                        {edu.isCompleted
                          ? edu.completionYear
                            ? `Selesai ${edu.completionYear}`
                            : 'Kualifikasi selesai'
                          : 'Sedang menempuh'}
                      </p>
                      {edu.highlights.trim() && (
                        <p className="pt-2 text-sm text-slate-600 whitespace-pre-line leading-relaxed">
                          {edu.highlights}
                        </p>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          {/* 4. Lisensi & Sertifikasi (Seminar, Training/Pelatihan) */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-bold text-slate-900">Lisensi &amp; sertifikasi</h2>
                <p className="text-xs text-slate-500">
                  Mencakup sertifikasi profesi, lisensi, seminar, serta training/pelatihan.
                </p>
              </div>
              <button
                type="button"
                onClick={() => openDrawer({ type: 'certification', item: null })}
                className="text-sm font-semibold text-[#083F70] hover:underline cursor-pointer shrink-0"
              >
                Tambah
              </button>
            </div>

            {certifications.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-3">
                {draft.certifications.trim() ? (
                  <>
                    <p className="text-sm text-slate-700 whitespace-pre-line">
                      {draft.certifications}
                    </p>
                    <button
                      type="button"
                      onClick={() => openDrawer({ type: 'certification', item: null })}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#083F70] border border-[#083F70]/30 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Sertifikat / Seminar / Training
                    </button>
                  </>
                ) : (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <Award className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
                      <p className="text-sm text-slate-500">
                        Tunjukkan sertifikasi BNSP, lisensi, seminar, atau pelatihan yang pernah
                        Anda ikuti.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => openDrawer({ type: 'certification', item: null })}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] shrink-0 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Lisensi
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {certifications.map((cert) => {
                  const { rangeText } = formatMonthYearRangeId(
                    cert.issueMonth,
                    cert.issueYear,
                    cert.expiryMonth,
                    cert.expiryYear,
                    cert.noExpiry,
                  );
                  const isLong = cert.description.length > 160;
                  const expanded = Boolean(expandedCertIds[cert.id]);
                  return (
                    <article
                      key={cert.id}
                      className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 relative"
                    >
                      <button
                        type="button"
                        onClick={() => openDrawer({ type: 'certification', item: cert })}
                        aria-label={`Ubah ${cert.name}`}
                        title="Ubah / Hapus lisensi & sertifikasi"
                        className="absolute top-4 right-4 p-2 text-slate-500 hover:text-[#083F70] hover:bg-slate-100 rounded-lg cursor-pointer transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>

                      <div className="pr-9 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900">{cert.name}</h3>
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200">
                            {cert.kind}
                          </span>
                        </div>
                        {cert.issuer && (
                          <p className="text-sm font-medium text-slate-700">{cert.issuer}</p>
                        )}
                        {rangeText && <p className="text-xs text-slate-500">{rangeText}</p>}
                      </div>

                      {cert.description.trim() && (
                        <div className="mt-3 space-y-1.5">
                          <p
                            className={`text-sm text-slate-600 whitespace-pre-line leading-relaxed ${
                              !expanded && isLong ? 'line-clamp-3' : ''
                            }`}
                          >
                            {cert.description}
                          </p>
                          {isLong && (
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedCertIds((prev) => ({
                                  ...prev,
                                  [cert.id]: !prev[cert.id],
                                }))
                              }
                              className="inline-flex items-center gap-1 text-xs font-semibold text-[#083F70] hover:underline cursor-pointer"
                            >
                              {expanded ? (
                                <>
                                  Lebih sedikit <ChevronUp className="w-3.5 h-3.5" />
                                </>
                              ) : (
                                <>
                                  Lebih banyak <ChevronDown className="w-3.5 h-3.5" />
                                </>
                              )}
                            </button>
                          )}
                        </div>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {/* 5. Keahlian */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">Keahlian</h2>
              <button
                type="button"
                onClick={() => openDrawer({ type: 'skills' })}
                className="text-sm font-semibold text-[#083F70] hover:underline cursor-pointer"
              >
                {skills.length > 0 ? 'Ubah / Tambah' : 'Tambah'}
              </button>
            </div>

            {skills.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Sparkles className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
                  <p className="text-sm text-slate-500">
                    Tambahkan hingga 50 keahlian agar profil Anda mudah ditemukan oleh tim HR.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openDrawer({ type: 'skills' })}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Keahlian
                </button>
              </div>
            ) : (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-3">
                <div className="flex flex-wrap gap-2">
                  {skills.map((skill) => (
                    <button
                      key={skill}
                      type="button"
                      onClick={() => openDrawer({ type: 'skills' })}
                      title="Klik untuk ubah atau hapus keahlian"
                      className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-lg transition-colors cursor-pointer"
                    >
                      {skill}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-slate-500">{skills.length}/50 keahlian ditambahkan</p>
              </div>
            )}
          </section>

          {/* 6. Bahasa */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold text-slate-900">Bahasa</h2>
              <button
                type="button"
                onClick={() => openDrawer({ type: 'language', item: null })}
                className="text-sm font-semibold text-[#083F70] hover:underline cursor-pointer"
              >
                Tambah
              </button>
            </div>

            {languages.length === 0 ? (
              <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-3">
                  <Globe className="w-5 h-5 text-slate-400 mt-0.5 shrink-0" />
                  <p className="text-sm text-slate-500">
                    Tambahkan bahasa yang Anda kuasai (contoh: Bahasa Indonesia, English).
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => openDrawer({ type: 'language', item: null })}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] shrink-0 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Bahasa
                </button>
              </div>
            ) : (
              <div className="space-y-2.5">
                {languages.map((lang) => (
                  <button
                    key={lang.id}
                    type="button"
                    onClick={() => openDrawer({ type: 'language', item: lang })}
                    className="w-full bg-white border border-slate-200 hover:border-[#083F70]/40 rounded-2xl px-5 py-4 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer"
                  >
                    <div>
                      <p className="text-sm font-bold text-slate-900">{lang.name}</p>
                      <p className="text-xs text-slate-500 mt-0.5">{lang.proficiency}</p>
                    </div>
                    <Pencil className="w-4 h-4 text-slate-500 shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT SIDEBAR: ACTIVITY, VISIBILITY, PROFILE STRENGTH */}
        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-20">
          {/* Aktivitas Profil */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <TrendingUp className="w-4 h-4 text-[#083F70]" />
                <span>Aktivitas profil</span>
              </div>
              <button
                type="button"
                onClick={onJumpToActivity}
                aria-label="Lihat aktivitas lamaran"
                className="p-1 text-slate-500 hover:text-[#083F70] rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <p className="text-2xl font-bold text-slate-900 tabular-nums">
                  {applicationsCount}
                </p>
                <p className="text-[11px] text-slate-500 leading-tight mt-0.5">Lamaran dikirim</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-slate-900 tabular-nums">{interviewsCount}</p>
                <p className="text-[11px] text-slate-500 leading-tight mt-0.5">Undangan meet</p>
              </div>
              <div>
                <p className="text-2xl font-bold text-[#083F70] tabular-nums">
                  {unreadHrChatsCount}
                </p>
                <p className="text-[11px] text-slate-500 leading-tight mt-0.5">Pesan HR baru</p>
              </div>
            </div>
          </div>

          {/* Visibilitas Profil */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <Eye className="w-4 h-4 text-[#083F70]" />
                <span>Visibilitas profil</span>
              </div>
              <button
                type="button"
                onClick={onJumpToVisibility}
                aria-label="Atur visibilitas profil"
                className="p-1 text-slate-500 hover:text-[#083F70] rounded-lg hover:bg-slate-100 cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-slate-600">
              Profilmu berstatus{' '}
              <strong className="text-slate-900">
                {draft.visibility === 'public' ? 'publik (terlihat HR)' : 'privat (hanya lamar)'}
              </strong>
              .
            </p>
          </div>

          {/* Kekuatan Profil */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-slate-900">Kekuatan profil</h3>
              <span className="text-xs font-mono font-bold text-[#083F70] tabular-nums">
                {strength.percent}%
              </span>
            </div>
            <div className="h-2.5 bg-slate-200 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  strength.percent >= 80
                    ? 'bg-emerald-600'
                    : strength.percent >= 50
                      ? 'bg-[#083F70]'
                      : 'bg-[#F5A600]'
                }`}
                style={{ width: `${strength.percent}%` }}
              />
            </div>
            <div>
              <p className="text-base font-bold text-slate-900">{strength.label}</p>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                {strength.completedCount} dari {strength.totalCount} bagian utama terisi. Profil
                lengkap membantu tim HR memahami pengalaman dan keahlian Anda.
              </p>
            </div>
          </div>
        </aside>
      </div>

      {/* --- DRAWER 1: RINGKASAN PRIBADI --- */}
      <ProfileSlideDrawer
        open={drawer.type === 'bio'}
        title="Ubah ringkasan pribadi"
        onClose={closeDrawer}
      >
        <form onSubmit={(e) => void handleSaveBio(e)} className="space-y-4">
          {drawerError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {drawerError}
            </div>
          )}
          <div>
            <label htmlFor="dr-bio" className="block text-sm font-bold text-slate-900">
              Ringkasan
            </label>
            <p className="text-xs text-slate-500 mt-0.5 mb-2">
              Tunjukkan pengalaman unik, ambisi, dan kelebihan Anda.
            </p>
            <textarea
              id="dr-bio"
              rows={8}
              maxLength={1500}
              value={bioText}
              onChange={(e) => setBioText(e.target.value)}
              placeholder="Tuliskan profil profesional singkat Anda..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 resize-y"
            />
            <p className="text-[11px] text-slate-500 text-right mt-1 tabular-nums">
              {1500 - bioText.length} karakter tersisa
            </p>
          </div>
          <PrivacyReminderNote />
          <div className="pt-2 flex items-center gap-3">
            <button
              type="submit"
              disabled={drawerSaving}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
            >
              {drawerSaving ? 'Menyimpan...' : 'Simpan'}
            </button>
            <button
              type="button"
              onClick={closeDrawer}
              className="px-4 py-2.5 text-sm font-semibold text-[#083F70] hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              Batal
            </button>
          </div>
        </form>
      </ProfileSlideDrawer>

      {/* --- DRAWER 2: TAMBAH / UBAH JABATAN --- */}
      <ProfileSlideDrawer
        open={drawer.type === 'career'}
        title={drawer.type === 'career' && drawer.item ? 'Ubah jabatan' : 'Tambah jabatan'}
        onClose={closeDrawer}
      >
        <form onSubmit={(e) => void handleSaveCareer(e)} className="space-y-4">
          {drawerError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {drawerError}
            </div>
          )}
          <div>
            <label htmlFor="dr-car-title" className="block text-xs font-bold text-slate-800 mb-1.5">
              Posisi pekerjaan
            </label>
            <input
              id="dr-car-title"
              type="text"
              required
              maxLength={120}
              value={carForm.title}
              onChange={(e) => setCarForm((p) => ({ ...p, title: e.target.value }))}
              placeholder="Contoh: HR Generalist / Manager"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
            />
          </div>
          <div>
            <label htmlFor="dr-car-comp" className="block text-xs font-bold text-slate-800 mb-1.5">
              Nama perusahaan
            </label>
            <input
              id="dr-car-comp"
              type="text"
              required
              maxLength={120}
              value={carForm.company}
              onChange={(e) => setCarForm((p) => ({ ...p, company: e.target.value }))}
              placeholder="Contoh: PT Nusantara Talenta Sejahtera"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
            />
          </div>

          <div>
            <p className="text-xs font-bold text-slate-800 mb-1.5">Mulai</p>
            <div className="grid grid-cols-2 gap-2.5">
              <select
                aria-label="Bulan mulai"
                value={carForm.startMonth}
                onChange={(e) => setCarForm((p) => ({ ...p, startMonth: e.target.value }))}
                className="px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
              >
                <option value="">Bulan</option>
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Tahun mulai"
                value={carForm.startYear}
                onChange={(e) => setCarForm((p) => ({ ...p, startYear: e.target.value }))}
                className="px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
              >
                <option value="">Tahun</option>
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {!carForm.isCurrent && (
            <div>
              <p className="text-xs font-bold text-slate-800 mb-1.5">Berakhir</p>
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  aria-label="Bulan berakhir"
                  value={carForm.endMonth}
                  onChange={(e) => setCarForm((p) => ({ ...p, endMonth: e.target.value }))}
                  className="px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="">Bulan</option>
                  {MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Tahun berakhir"
                  value={carForm.endYear}
                  onChange={(e) => setCarForm((p) => ({ ...p, endYear: e.target.value }))}
                  className="px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="">Tahun</option>
                  {YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={carForm.isCurrent}
              onChange={(e) => setCarForm((p) => ({ ...p, isCurrent: e.target.checked }))}
              className="w-4 h-4 accent-[#083F70]"
            />
            Masih dalam jabatan ini
          </label>

          <div>
            <label htmlFor="dr-car-desc" className="block text-xs font-bold text-slate-800 mb-1">
              Deskripsi <span className="font-normal text-slate-500">(direkomendasikan)</span>
            </label>
            <p className="text-[11px] text-slate-500 mb-1.5">
              Deskripsikan tanggung jawab, keahlian, dan pencapaian kamu.
            </p>
            <textarea
              id="dr-car-desc"
              rows={5}
              maxLength={1500}
              value={carForm.description}
              onChange={(e) => setCarForm((p) => ({ ...p, description: e.target.value }))}
              placeholder="• Mengelola rekrutmen end-to-end..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 resize-y"
            />
          </div>

          <PrivacyReminderNote />

          <div className="pt-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={drawerSaving}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
              >
                {drawerSaving ? 'Menyimpan...' : 'Simpan'}
              </button>
              <button
                type="button"
                onClick={closeDrawer}
                className="px-4 py-2.5 text-sm font-semibold text-[#083F70] hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Batal
              </button>
            </div>
            {drawer.type === 'career' && drawer.item && (
              <button
                type="button"
                disabled={drawerSaving}
                onClick={() => void handleDeleteCareer()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Hapus
              </button>
            )}
          </div>
        </form>
      </ProfileSlideDrawer>

      {/* --- DRAWER 3: TAMBAH / UBAH PENDIDIKAN --- */}
      <ProfileSlideDrawer
        open={drawer.type === 'education'}
        title={drawer.type === 'education' && drawer.item ? 'Ubah pendidikan' : 'Tambah pendidikan'}
        onClose={closeDrawer}
      >
        <form onSubmit={(e) => void handleSaveEducation(e)} className="space-y-4">
          {drawerError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {drawerError}
            </div>
          )}
          <div>
            <label htmlFor="dr-edu-qual" className="block text-xs font-bold text-slate-800 mb-1.5">
              Kursus atau kualifikasi
            </label>
            <input
              id="dr-edu-qual"
              type="text"
              required
              maxLength={140}
              value={eduForm.qualification}
              onChange={(e) => setEduForm((p) => ({ ...p, qualification: e.target.value }))}
              placeholder="Contoh: Master of Management (M.M.)"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
            />
          </div>
          <div>
            <label htmlFor="dr-edu-inst" className="block text-xs font-bold text-slate-800 mb-1.5">
              Lembaga
            </label>
            <input
              id="dr-edu-inst"
              type="text"
              required
              maxLength={140}
              value={eduForm.institution}
              onChange={(e) => setEduForm((p) => ({ ...p, institution: e.target.value }))}
              placeholder="Contoh: Universitas Indonesia"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
            />
          </div>

          <label className="flex items-center gap-2.5 text-xs font-semibold text-slate-800 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={eduForm.isCompleted}
              onChange={(e) => setEduForm((p) => ({ ...p, isCompleted: e.target.checked }))}
              className="w-4 h-4 accent-[#083F70]"
            />
            Kualifikasi selesai
          </label>

          {eduForm.isCompleted && (
            <div>
              <label htmlFor="dr-edu-year" className="block text-xs font-bold text-slate-800 mb-1.5">
                Selesai <span className="font-normal text-slate-500">(opsional)</span>
              </label>
              <select
                id="dr-edu-year"
                value={eduForm.completionYear}
                onChange={(e) => setEduForm((p) => ({ ...p, completionYear: e.target.value }))}
                className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
              >
                <option value="">Pilih tahun lulus</option>
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label htmlFor="dr-edu-hl" className="block text-xs font-bold text-slate-800 mb-1">
              Poin penting kursus <span className="font-normal text-slate-500">(opsional)</span>
            </label>
            <p className="text-[11px] text-slate-500 mb-1.5">
              Tambahkan kegiatan, proyek, penghargaan, IPK, atau pencapaian selama masa studi.
            </p>
            <textarea
              id="dr-edu-hl"
              rows={4}
              maxLength={800}
              value={eduForm.highlights}
              onChange={(e) => setEduForm((p) => ({ ...p, highlights: e.target.value }))}
              placeholder="Contoh: IPK 3.75, Ketua BEM, Tugas Akhir tentang..."
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 resize-y"
            />
          </div>

          <PrivacyReminderNote />

          <div className="pt-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={drawerSaving}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
              >
                {drawerSaving ? 'Menyimpan...' : 'Simpan'}
              </button>
              <button
                type="button"
                onClick={closeDrawer}
                className="px-4 py-2.5 text-sm font-semibold text-[#083F70] hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Batal
              </button>
            </div>
            {drawer.type === 'education' && drawer.item && (
              <button
                type="button"
                disabled={drawerSaving}
                onClick={() => void handleDeleteEducation()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Hapus
              </button>
            )}
          </div>
        </form>
      </ProfileSlideDrawer>

      {/* --- DRAWER 4: LISENSI & SERTIFIKASI (SEMINAR, TRAINING/PELATIHAN) --- */}
      <ProfileSlideDrawer
        open={drawer.type === 'certification'}
        title={
          drawer.type === 'certification' && drawer.item
            ? 'Ubah lisensi atau sertifikasi'
            : 'Tambah lisensi atau sertifikasi'
        }
        subtitle="Tunjukkan lisensi, sertifikat, seminar, pelatihan, keanggotaan, dan akreditasi Anda."
        onClose={closeDrawer}
      >
        <form onSubmit={(e) => void handleSaveCertification(e)} className="space-y-4">
          {drawerError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {drawerError}
            </div>
          )}
          <div>
            <label htmlFor="dr-cert-kind" className="block text-xs font-bold text-slate-800 mb-1.5">
              Jenis
            </label>
            <select
              id="dr-cert-kind"
              value={certForm.kind}
              onChange={(e) =>
                setCertForm((p) => ({ ...p, kind: e.target.value as CertificationKind }))
              }
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
            >
              {CERTIFICATION_KINDS.map((k) => (
                <option key={k} value={k}>
                  {k}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="dr-cert-name" className="block text-xs font-bold text-slate-800 mb-1.5">
              Nama lisensi, sertifikasi, seminar, atau pelatihan
            </label>
            <input
              id="dr-cert-name"
              type="text"
              required
              maxLength={140}
              value={certForm.name}
              onChange={(e) => setCertForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="cth. Certified Human Capital General Manager / Webinar HR"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
            />
          </div>
          <div>
            <label htmlFor="dr-cert-org" className="block text-xs font-bold text-slate-800 mb-1.5">
              Organisasi penerbit <span className="font-normal text-slate-500">(opsional)</span>
            </label>
            <input
              id="dr-cert-org"
              type="text"
              maxLength={140}
              value={certForm.issuer}
              onChange={(e) => setCertForm((p) => ({ ...p, issuer: e.target.value }))}
              placeholder="cth. BNSP / Karierku Indonesia"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
            />
          </div>

          <div>
            <p className="text-xs font-bold text-slate-800 mb-1.5">
              Tanggal diterbitkan <span className="font-normal text-slate-500">(opsional)</span>
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <select
                aria-label="Bulan terbit"
                value={certForm.issueMonth}
                onChange={(e) => setCertForm((p) => ({ ...p, issueMonth: e.target.value }))}
                className="px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
              >
                <option value="">Bulan</option>
                {MONTHS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Tahun terbit"
                value={certForm.issueYear}
                onChange={(e) => setCertForm((p) => ({ ...p, issueYear: e.target.value }))}
                className="px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
              >
                <option value="">Tahun</option>
                {YEARS.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-bold text-slate-800">
                Tanggal kedaluwarsa{' '}
                <span className="font-normal text-slate-500">(direkomendasikan)</span>
              </p>
              <label className="flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={certForm.noExpiry}
                  onChange={(e) => setCertForm((p) => ({ ...p, noExpiry: e.target.checked }))}
                  className="w-4 h-4 accent-[#083F70]"
                />
                Tidak kedaluwarsa
              </label>
            </div>
            {!certForm.noExpiry && (
              <div className="grid grid-cols-2 gap-2.5">
                <select
                  aria-label="Bulan kedaluwarsa"
                  value={certForm.expiryMonth}
                  onChange={(e) => setCertForm((p) => ({ ...p, expiryMonth: e.target.value }))}
                  className="px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="">Bulan</option>
                  {MONTHS.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Tahun kedaluwarsa"
                  value={certForm.expiryYear}
                  onChange={(e) => setCertForm((p) => ({ ...p, expiryYear: e.target.value }))}
                  className="px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="">Tahun</option>
                  {YEARS.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="dr-cert-desc" className="block text-xs font-bold text-slate-800 mb-1">
              Deskripsi <span className="font-normal text-slate-500">(opsional)</span>
            </label>
            <p className="text-[11px] text-slate-500 mb-1.5">
              Jelaskan kredensial ini secara singkat atau cantumkan nomor/URL sertifikat.
            </p>
            <textarea
              id="dr-cert-desc"
              rows={4}
              maxLength={800}
              value={certForm.description}
              onChange={(e) => setCertForm((p) => ({ ...p, description: e.target.value }))}
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 resize-y"
            />
          </div>

          <PrivacyReminderNote />

          <div className="pt-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={drawerSaving}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
              >
                {drawerSaving ? 'Menyimpan...' : 'Simpan'}
              </button>
              <button
                type="button"
                onClick={closeDrawer}
                className="px-4 py-2.5 text-sm font-semibold text-[#083F70] hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Batal
              </button>
            </div>
            {drawer.type === 'certification' && drawer.item && (
              <button
                type="button"
                disabled={drawerSaving}
                onClick={() => void handleDeleteCertification()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Hapus
              </button>
            )}
          </div>
        </form>
      </ProfileSlideDrawer>

      {/* --- DRAWER 5: KEAHLIAN (CHIPS + REMOVE X + MAX 50) --- */}
      <ProfileSlideDrawer
        open={drawer.type === 'skills'}
        title="Ubah keahlian"
        subtitle="Bantu perusahaan menemukan Anda dengan menampilkan semua keahlian Anda."
        onClose={closeDrawer}
      >
        <form onSubmit={(e) => void handleSaveSkills(e)} className="space-y-5">
          {drawerError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {drawerError}
            </div>
          )}

          <div>
            <label htmlFor="dr-skill-in" className="block text-xs font-bold text-slate-800 mb-1.5">
              Tambah keahlian baru
            </label>
            <div className="flex gap-2">
              <input
                id="dr-skill-in"
                type="text"
                maxLength={60}
                value={skillInput}
                onChange={(e) => setSkillInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddSkillChip();
                  }
                }}
                placeholder="cth. Membangun tim"
                className="flex-1 px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
              />
              <button
                type="button"
                disabled={skillsDraft.length >= 50 || !skillInput.trim()}
                onClick={handleAddSkillChip}
                className="px-4 py-2.5 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-50 cursor-pointer shrink-0"
              >
                Tambah
              </button>
            </div>
            <p className="text-[11px] text-slate-500 mt-1">
              Klik Tambah atau tekan Enter (bisa pisahkan dengan koma).
            </p>
          </div>

          <div className="space-y-2.5">
            <p className="text-xs font-bold text-slate-800">
              Keahlian yang ditambahkan{' '}
              <span className="font-normal text-slate-500">({skillsDraft.length}/50)</span>
            </p>
            {skillsDraft.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">Belum ada keahlian ditambahkan.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {skillsDraft.map((skill) => (
                  <span
                    key={skill}
                    className="inline-flex items-center gap-1.5 pl-3 pr-2 py-1.5 text-xs font-medium text-slate-800 bg-white border border-slate-300 rounded-full"
                  >
                    <span>{skill}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setSkillsDraft((prev) => prev.filter((item) => item !== skill))
                      }
                      aria-label={`Hapus ${skill}`}
                      className="p-0.5 text-slate-400 hover:text-red-600 rounded-full cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                ))}
              </div>
            )}
          </div>

          <div className="pt-2 flex items-center gap-3">
            <button
              type="submit"
              disabled={drawerSaving}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
            >
              {drawerSaving ? 'Menyimpan...' : 'Simpan'}
            </button>
            <button
              type="button"
              onClick={closeDrawer}
              className="px-4 py-2.5 text-sm font-semibold text-[#083F70] hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              Batal
            </button>
          </div>
        </form>
      </ProfileSlideDrawer>

      {/* --- DRAWER 6: TAMBAH / UBAH / HAPUS BAHASA --- */}
      <ProfileSlideDrawer
        open={drawer.type === 'language'}
        title={drawer.type === 'language' && drawer.item ? 'Ubah bahasa' : 'Tambah bahasa'}
        onClose={closeDrawer}
      >
        <form onSubmit={(e) => void handleSaveLanguage(e)} className="space-y-4">
          {drawerError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
              {drawerError}
            </div>
          )}
          <div>
            <label htmlFor="dr-lang-name" className="block text-xs font-bold text-slate-800 mb-1.5">
              Bahasa
            </label>
            <input
              id="dr-lang-name"
              type="text"
              required
              maxLength={60}
              value={langForm.name}
              onChange={(e) => setLangForm((p) => ({ ...p, name: e.target.value }))}
              placeholder="cth. Bahasa Inggris, Mandarin, Jerman"
              className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
            />
          </div>
          <div>
            <label htmlFor="dr-lang-prof" className="block text-xs font-bold text-slate-800 mb-1.5">
              Tingkat kemahiran
            </label>
            <select
              id="dr-lang-prof"
              value={langForm.proficiency}
              onChange={(e) =>
                setLangForm((p) => ({ ...p, proficiency: e.target.value as LanguageProficiency }))
              }
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
            >
              {LANGUAGE_PROFICIENCIES.map((lv) => (
                <option key={lv} value={lv}>
                  {lv}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-2 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={drawerSaving}
                className="px-5 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
              >
                {drawerSaving ? 'Menyimpan...' : 'Simpan'}
              </button>
              <button
                type="button"
                onClick={closeDrawer}
                className="px-4 py-2.5 text-sm font-semibold text-[#083F70] hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Batal
              </button>
            </div>
            {drawer.type === 'language' && drawer.item && (
              <button
                type="button"
                disabled={drawerSaving}
                onClick={() => void handleDeleteLanguage()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 rounded-lg cursor-pointer"
              >
                <Trash2 className="w-4 h-4" />
                Hapus
              </button>
            )}
          </div>
        </form>
      </ProfileSlideDrawer>
    </>
  );
}
