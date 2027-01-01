import { useEffect, useRef, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import {
  Check,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Globe,
  Instagram,
  Linkedin,
  Plus,
  Share2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { db } from '../lib/firebase';
import { ResumePreviewModal, type PreviewTarget } from './ResumePreviewModal';
import {
  CANDIDATE_AVAILABILITY_OPTIONS,
  EMPLOYMENT_PREF_OPTIONS,
  RESUME_CHUNK_CHAR_SIZE,
  RESUME_INLINE_MAX_BYTES,
  RESUME_MAX_BYTES,
  RESUME_MAX_CHUNKS,
  RESUME_MAX_COUNT,
  formatChatTimestampId,
  formatFileSizeId,
  inferResumeMimeType,
  parseStringTagsJson,
  type CandidateProfileInput,
  type CandidateResumeRecord,
} from '../types/karierku';

const ROLE_SUGGESTIONS = [
  'HR Generalist',
  'Recruitment Specialist',
  'Admin HR & GA',
  'Account Executive',
  'Business Development',
  'Digital Marketing',
  'Software Engineer',
  'Finance & Accounting',
  'Customer Service',
  'Project Manager',
];

const LOCATION_SUGGESTIONS = [
  'Jakarta',
  'Jabodetabek',
  'Bekasi',
  'Tangerang',
  'Depok',
  'Bogor',
  'Bandung',
  'Surabaya',
  'Hybrid',
  'Remote',
];

const SALARY_PRESETS = [
  'Rp 4.000.000 – Rp 6.000.000',
  'Rp 6.000.000 – Rp 8.000.000',
  'Rp 8.000.000 – Rp 12.000.000',
  'Rp 12.000.000 – Rp 18.000.000',
  'Rp 18.000.000 – Rp 25.000.000',
  'Di atas Rp 25.000.000',
  'Negosiasi',
];

interface TagEditorProps {
  id: string;
  label: string;
  description: string;
  placeholder: string;
  values: string[];
  suggestions: string[];
  maxTags?: number;
  onChange: (next: string[]) => void;
}

function PreferenceTagEditor({
  id,
  label,
  description,
  placeholder,
  values,
  suggestions,
  maxTags = 12,
  onChange,
}: TagEditorProps) {
  const [inputValue, setInputValue] = useState('');

  const addTag = (raw: string) => {
    const clean = raw.trim().slice(0, 50);
    if (!clean || values.length >= maxTags) return;
    if (values.some((v) => v.toLowerCase() === clean.toLowerCase())) {
      setInputValue('');
      return;
    }
    onChange([...values, clean]);
    setInputValue('');
  };

  const removeTag = (target: string) => {
    onChange(values.filter((v) => v !== target));
  };

  const availableSuggestions = suggestions.filter(
    (s) => !values.some((v) => v.toLowerCase() === s.toLowerCase()),
  );

  return (
    <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3">
      <div>
        <label htmlFor={id} className="block text-xs font-bold text-slate-900">
          {label}
        </label>
        <p className="text-[11px] text-slate-500 mt-0.5">{description}</p>
      </div>

      <div className="flex items-center gap-2">
        <input
          id={id}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              addTag(inputValue);
            }
          }}
          placeholder={placeholder}
          className="flex-1 min-w-0 px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
        />
        <button
          type="button"
          onClick={() => addTag(inputValue)}
          disabled={!inputValue.trim() || values.length >= maxTags}
          className="inline-flex items-center gap-1 px-3.5 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-50 cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          Tambah
        </button>
      </div>

      {values.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {values.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => removeTag(item)}
              title="Klik untuk menghapus"
              className="group inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#083F70] bg-white border border-[#083F70]/25 rounded-lg hover:bg-red-50 hover:border-red-200 hover:text-red-700 transition-colors cursor-pointer"
            >
              <span>{item}</span>
              <X className="w-3 h-3 opacity-70 group-hover:opacity-100" />
            </button>
          ))}
        </div>
      )}

      {availableSuggestions.length > 0 && (
        <div className="space-y-1.5 pt-1">
          <p className="text-[10px] font-semibold text-slate-500 uppercase tracking-wide">
            Saran cepat (klik untuk menambahkan)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {availableSuggestions.slice(0, 8).map((sug) => (
              <button
                key={sug}
                type="button"
                onClick={() => addTag(sug)}
                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] text-slate-700 bg-white border border-slate-200 rounded-md hover:border-[#083F70] hover:text-[#083F70] cursor-pointer"
              >
                <Plus className="w-3 h-3" />
                {sug}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

interface CandidatePreferencesTabProps {
  draft: CandidateProfileInput;
  setDraft: React.Dispatch<React.SetStateAction<CandidateProfileInput>>;
}

export function CandidatePreferencesTab({ draft, setDraft }: CandidatePreferencesTabProps) {
  const roleTags = parseStringTagsJson(draft.desiredRolesJson, draft.desiredRole);
  const locationTags = parseStringTagsJson(draft.desiredLocationsJson, draft.desiredLocation);

  const updateRoleTags = (next: string[]) => {
    setDraft((p) => ({
      ...p,
      desiredRolesJson: JSON.stringify(next).slice(0, 4000),
      desiredRole: next.join(', ').slice(0, 140),
    }));
  };

  const updateLocationTags = (next: string[]) => {
    setDraft((p) => ({
      ...p,
      desiredLocationsJson: JSON.stringify(next).slice(0, 4000),
      desiredLocation: next.join(', ').slice(0, 120),
    }));
  };

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Preferensi Karier</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Bantu tim HR menemukan profil Anda lebih akurat pada fitur Talent Search &amp; lowongan
          yang sedang dibuka.
        </p>
      </div>

      <PreferenceTagEditor
        id="pf-role-tags"
        label="Posisi / Peran yang Diminati"
        description="Tambahkan beberapa peran/posisi yang sesuai minat karier Anda. Klik tag untuk menghapus."
        placeholder="Ketik posisi lalu tekan Enter (mis. HR Generalist)"
        values={roleTags}
        suggestions={ROLE_SUGGESTIONS}
        onChange={updateRoleTags}
      />

      <PreferenceTagEditor
        id="pf-loc-tags"
        label="Lokasi Kerja Preferensi"
        description="Tambahkan kota, wilayah, atau sistem kerja (Hybrid/Remote) yang Anda harapkan."
        placeholder="Ketik lokasi lalu tekan Enter (mis. Jakarta)"
        values={locationTags}
        suggestions={LOCATION_SUGGESTIONS}
        onChange={updateLocationTags}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div>
          <label htmlFor="pf-avail" className="block text-xs font-semibold text-slate-700 mb-1">
            Ketersediaan Mulai Kerja
          </label>
          <select
            id="pf-avail"
            value={draft.availability}
            onChange={(e) => setDraft((p) => ({ ...p, availability: e.target.value }))}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {CANDIDATE_AVAILABILITY_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="pf-emp-type" className="block text-xs font-semibold text-slate-700 mb-1">
            Tipe Pekerjaan Pilihan
          </label>
          <select
            id="pf-emp-type"
            value={draft.desiredEmploymentType}
            onChange={(e) =>
              setDraft((p) => ({ ...p, desiredEmploymentType: e.target.value }))
            }
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {EMPLOYMENT_PREF_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-2 space-y-2">
          <label htmlFor="pf-salary" className="block text-xs font-semibold text-slate-700">
            Ekspektasi Gaji Bulanan
          </label>
          <input
            id="pf-salary"
            type="text"
            maxLength={80}
            value={draft.expectedSalary}
            onChange={(e) => setDraft((p) => ({ ...p, expectedSalary: e.target.value }))}
            placeholder="Contoh: Rp 7.000.000 – Rp 9.000.000"
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
          />
          <div className="flex flex-wrap gap-1.5">
            {SALARY_PRESETS.map((preset) => {
              const active = draft.expectedSalary.trim() === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => setDraft((p) => ({ ...p, expectedSalary: preset }))}
                  className={`px-2.5 py-1 text-[11px] rounded-md border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#083F70] text-white border-[#083F70]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#083F70]'
                  }`}
                >
                  {preset}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

interface CandidateDocumentsTabProps {
  uid: string;
  draft: CandidateProfileInput;
  setDraft: React.Dispatch<React.SetStateAction<CandidateProfileInput>>;
  onNotify?: (msg: string) => void;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Gagal membaca file dari perangkat.'));
    reader.readAsDataURL(file);
  });
}

export async function resolveResumeDataUrl(
  uid: string,
  resume: CandidateResumeRecord,
): Promise<string> {
  if (resume.dataUrl && resume.dataUrl.trim() !== '') {
    return resume.dataUrl;
  }
  const chunkSnap = await getDocs(
    query(
      collection(db, 'candidateProfiles', uid, 'resumes', resume.id, 'chunks'),
      orderBy('index', 'asc'),
      limit(10),
    ),
  );
  if (chunkSnap.empty) {
    throw new Error('Isi dokumen CV tidak ditemukan atau telah dihapus.');
  }
  const joined = chunkSnap.docs
    .map((d) => {
      const data = d.data() as { data?: unknown };
      return typeof data.data === 'string' ? data.data : '';
    })
    .join('');
  if (!joined) {
    throw new Error('Data dokumen CV tidak valid.');
  }
  return `data:${resume.mimeType};base64,${joined}`;
}

export function triggerDownloadDataUrl(dataUrl: string, fileName: string, mimeType?: string): void {
  const base64Idx = dataUrl.indexOf(';base64,');
  if (base64Idx >= 0) {
    try {
      const headerMime = dataUrl.slice(5, base64Idx) || mimeType || 'application/octet-stream';
      const rawBase64 = dataUrl.slice(base64Idx + 8);
      const binary = atob(rawBase64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i += 1) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: headerMime });
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = fileName;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
      return;
    } catch {
      // Fall back to direct data URL download below
    }
  }
  const link = document.createElement('a');
  link.href = dataUrl;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export function CandidateDocumentsTab({
  uid,
  draft,
  setDraft,
  onNotify,
}: CandidateDocumentsTabProps) {
  const [resumes, setResumes] = useState<CandidateResumeRecord[]>([]);
  const [resumesLoading, setResumesLoading] = useState(true);
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [previewTarget, setPreviewTarget] = useState<PreviewTarget | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadResumes = async () => {
    if (!uid) return;
    setResumesLoading(true);
    try {
      const snap = await getDocs(
        query(
          collection(db, 'candidateProfiles', uid, 'resumes'),
          orderBy('createdAt', 'desc'),
          limit(RESUME_MAX_COUNT),
        ),
      );
      const list: CandidateResumeRecord[] = snap.docs.map((d) => ({
        ...(d.data() as Omit<CandidateResumeRecord, 'id'>),
        id: d.id,
      }));
      setResumes(list);
    } catch (err) {
      console.warn('Gagal memuat daftar CV/resume:', err);
    } finally {
      setResumesLoading(false);
    }
  };

  useEffect(() => {
    void loadResumes();
  }, [uid]);

  const handleFileUpload = async (file: File | null | undefined) => {
    if (!file || !uid) return;
    setUploadError(null);

    if (resumes.length >= RESUME_MAX_COUNT) {
      setUploadError(`Maksimal ${RESUME_MAX_COUNT} dokumen resume tersimpan.`);
      return;
    }

    const mimeType = inferResumeMimeType(file);
    if (!mimeType) {
      setUploadError('Format file belum didukung. Gunakan PDF, DOC, DOCX, PPT, PPTX, TXT, atau RTF.');
      return;
    }

    if (file.size <= 0 || file.size > RESUME_MAX_BYTES) {
      setUploadError(
        `Ukuran file maksimal ${formatFileSizeId(RESUME_MAX_BYTES)} untuk unggah langsung. ` +
          'Untuk file lebih besar, silakan tempel tautan Google Drive / PDF HTTPS pada bagian Tautan CV Utama.',
      );
      return;
    }

    setUploading(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      let finalDataUrl = dataUrl;
      if (!dataUrl.startsWith(`data:${mimeType};base64,`)) {
        // Normalize data URL header in case browser reported empty/different MIME
        const base64Idx = dataUrl.indexOf(';base64,');
        if (base64Idx < 0) {
          throw new Error('Gagal memproses file resume.');
        }
        finalDataUrl = `data:${mimeType}${dataUrl.slice(base64Idx)}`;
      }
      const savedResume = await saveResumeDoc(file, mimeType, finalDataUrl);
      setUploadModalOpen(false);
      await loadResumes();
      onNotify?.(`Resume "${file.name}" berhasil diunggah.`);
      setPreviewTarget({
        kind: 'resume',
        title: savedResume.fileName,
        resume: savedResume,
        ownerUid: uid,
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Gagal mengunggah dokumen.');
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const saveResumeDoc = async (
    file: File,
    mimeType: string,
    dataUrl: string,
  ): Promise<CandidateResumeRecord> => {
    const safeId = `cv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
    const safeFileName = file.name.trim().slice(0, 200) || 'CV_Kandidat.pdf';
    const isDefault = resumes.length === 0;
    const parentRef = doc(db, 'candidateProfiles', uid, 'resumes', safeId);

    const storeInline = file.size <= RESUME_INLINE_MAX_BYTES && dataUrl.length <= 700000;
    if (storeInline) {
      await setDoc(parentRef, {
        uid,
        fileName: safeFileName,
        mimeType,
        sizeBytes: file.size,
        dataUrl,
        chunkCount: 0,
        isDefault,
        createdAt: serverTimestamp(),
      });
      return {
        id: safeId,
        uid,
        fileName: safeFileName,
        mimeType,
        sizeBytes: file.size,
        dataUrl,
        chunkCount: 0,
        isDefault,
      };
    }

    const base64Idx = dataUrl.indexOf(';base64,');
    if (base64Idx < 0) {
      throw new Error('Gagal memproses isi base64 file resume.');
    }
    const rawBase64 = dataUrl.slice(base64Idx + 8);
    const chunks: string[] = [];
    for (let i = 0; i < rawBase64.length; i += RESUME_CHUNK_CHAR_SIZE) {
      chunks.push(rawBase64.slice(i, i + RESUME_CHUNK_CHAR_SIZE));
    }
    if (chunks.length === 0 || chunks.length > RESUME_MAX_CHUNKS) {
      throw new Error(
        `Ukuran file melebihi batas penyimpanan langsung (${formatFileSizeId(RESUME_MAX_BYTES)}). ` +
          'Silakan gunakan tautan Google Drive / PDF HTTPS.',
      );
    }

    await setDoc(parentRef, {
      uid,
      fileName: safeFileName,
      mimeType,
      sizeBytes: file.size,
      dataUrl: '',
      chunkCount: chunks.length,
      isDefault,
      createdAt: serverTimestamp(),
    });

    const writtenChunkIds: string[] = [];
    try {
      for (let i = 0; i < chunks.length; i += 1) {
        const chunkId = `chunk-${i}`;
        await setDoc(doc(db, 'candidateProfiles', uid, 'resumes', safeId, 'chunks', chunkId), {
          uid,
          index: i,
          data: chunks[i],
          createdAt: serverTimestamp(),
        });
        writtenChunkIds.push(chunkId);
      }
    } catch (err) {
      await Promise.allSettled([
        ...writtenChunkIds.map((chunkId) =>
          deleteDoc(doc(db, 'candidateProfiles', uid, 'resumes', safeId, 'chunks', chunkId)),
        ),
        deleteDoc(parentRef),
      ]);
      throw err instanceof Error
        ? err
        : new Error('Gagal mengunggah seluruh bagian dokumen CV.');
    }

    return {
      id: safeId,
      uid,
      fileName: safeFileName,
      mimeType,
      sizeBytes: file.size,
      dataUrl,
      chunkCount: chunks.length,
      isDefault,
    };
  };

  const handleSetDefault = async (target: CandidateResumeRecord) => {
    if (!uid || target.isDefault) return;
    setActionError(null);
    try {
      await Promise.all(
        resumes
          .filter((r) => r.id === target.id || r.isDefault)
          .map((r) =>
            updateDoc(doc(db, 'candidateProfiles', uid, 'resumes', r.id), {
              isDefault: r.id === target.id,
            }),
          ),
      );
      await loadResumes();
      onNotify?.(`"${target.fileName}" dijadikan CV utama.`);
    } catch (err) {
      console.warn('Gagal mengatur CV default:', err);
      setActionError('Gagal memperbarui CV utama. Silakan coba lagi.');
    }
  };

  const handleDownloadResume = async (target: CandidateResumeRecord) => {
    if (!uid) return;
    setActionError(null);
    setDownloadingId(target.id);
    try {
      const resolvedUrl = await resolveResumeDataUrl(uid, target);
      triggerDownloadDataUrl(resolvedUrl, target.fileName, target.mimeType);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gagal mengunduh dokumen CV. Silakan coba lagi.',
      );
    } finally {
      setDownloadingId(null);
    }
  };

  const handleDeleteResume = async (target: CandidateResumeRecord) => {
    if (!uid) return;
    setActionError(null);
    try {
      if ((target.chunkCount ?? 0) > 0 || !target.dataUrl) {
        const chunkSnap = await getDocs(
          collection(db, 'candidateProfiles', uid, 'resumes', target.id, 'chunks'),
        );
        if (!chunkSnap.empty) {
          await Promise.all(chunkSnap.docs.map((d) => deleteDoc(d.ref)));
        }
      }
      await deleteDoc(doc(db, 'candidateProfiles', uid, 'resumes', target.id));
      await loadResumes();
      onNotify?.(`Resume "${target.fileName}" dihapus.`);
    } catch (err) {
      console.warn('Gagal menghapus resume:', err);
      setActionError('Gagal menghapus dokumen CV. Silakan coba lagi.');
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-slate-900">Dokumen, CV &amp; Media Sosial</h2>
        <p className="text-xs text-slate-500 mt-0.5">
          Unggah CV/resume langsung dari perangkat Anda, simpan tautan cadangan, dan tambahkan
          tautan media sosial (opsional).
        </p>
      </div>

      {/* CV / Resume Upload Section matching screenshot 3 & 4 */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">CV &amp; Resume</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              CV utamamu dapat dilihat &amp; diunduh oleh tim HR Karierku saat proses seleksi.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setUploadError(null);
              setUploadModalOpen(true);
            }}
            className="text-xs font-bold text-[#083F70] hover:underline inline-flex items-center gap-1 cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            Tambah
          </button>
        </div>

        {resumesLoading ? (
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-500">
            Memuat dokumen CV tersimpan...
          </div>
        ) : resumes.length === 0 ? (
          <div className="p-6 border border-dashed border-slate-300 rounded-xl bg-slate-50/70 text-center space-y-2.5">
            <FileText className="w-7 h-7 text-slate-400 mx-auto" />
            <p className="text-xs font-semibold text-slate-700">Belum ada file CV yang diunggah</p>
            <p className="text-[11px] text-slate-500 max-w-sm mx-auto">
              Format diterima: PDF, DOC, DOCX, PPT, PPTX, TXT, atau RTF (maksimal{' '}
              {formatFileSizeId(RESUME_MAX_BYTES)} per file).
            </p>
            <button
              type="button"
              onClick={() => {
                setUploadError(null);
                setUploadModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              Unggah CV / Resume
            </button>
          </div>
        ) : (
          <div className="space-y-2.5">
            {resumes.map((cv) => (
              <div
                key={cv.id}
                className="p-4 bg-white border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-lg bg-[#083F70]/10 text-[#083F70] flex items-center justify-center shrink-0">
                    <FileText className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 space-y-0.5">
                    {cv.isDefault && (
                      <span className="inline-block text-[10px] font-bold text-[#083F70] bg-slate-100 border border-slate-200 px-2 py-0.5 rounded">
                        Default
                      </span>
                    )}
                    <p className="text-sm font-bold text-slate-900 truncate">{cv.fileName}</p>
                    <p className="text-[11px] text-slate-500">
                      {formatFileSizeId(cv.sizeBytes)} · Ditambahkan{' '}
                      {formatChatTimestampId(cv.createdAt)}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {!cv.isDefault && (
                    <button
                      type="button"
                      onClick={() => void handleSetDefault(cv)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 bg-slate-50 border border-slate-200 rounded-lg hover:bg-slate-100 cursor-pointer"
                    >
                      <Check className="w-3 h-3" />
                      Jadikan Default
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setPreviewTarget({
                        kind: 'resume',
                        title: cv.fileName,
                        resume: cv,
                        ownerUid: uid,
                      })
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer"
                  >
                    <Eye className="w-3 h-3" />
                    Preview
                  </button>
                  <button
                    type="button"
                    disabled={downloadingId === cv.id}
                    onClick={() => void handleDownloadResume(cv)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#083F70] bg-white border border-[#083F70]/30 rounded-lg hover:bg-slate-50 disabled:opacity-60 cursor-pointer"
                  >
                    <Download className="w-3 h-3" />
                    {downloadingId === cv.id ? 'Mengunduh...' : 'Unduh'}
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDeleteResume(cv)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-red-600 bg-white border border-red-200 rounded-lg hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    Hapus
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        {actionError && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
            {actionError}
          </div>
        )}
      </div>

      {/* External CV URL (fallback for >1 MB files) */}
      <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
        <label htmlFor="pf-cv" className="block text-xs font-bold text-slate-800">
          Tautan CV Utama (Google Drive / PDF HTTPS — Opsional)
        </label>
        <p className="text-[11px] text-slate-500">
          Gunakan kolom ini jika ukuran file CV lebih dari {formatFileSizeId(RESUME_MAX_BYTES)}.
        </p>
        <input
          id="pf-cv"
          type="url"
          maxLength={500}
          value={draft.cvUrl}
          onChange={(e) => setDraft((p) => ({ ...p, cvUrl: e.target.value }))}
          placeholder="https://drive.google.com/file/d/..."
          className="w-full px-3.5 py-2 text-sm bg-white border border-slate-300 rounded-lg"
        />
        {draft.cvUrl.startsWith('https://') && (
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() =>
                setPreviewTarget({
                  kind: 'external',
                  title: 'Pratinjau Tautan CV Utama',
                  externalUrl: draft.cvUrl,
                })
              }
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#083F70] bg-white border border-[#083F70]/35 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              <Eye className="w-3 h-3" />
              Preview
            </button>
            <a
              href={draft.cvUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#083F70] hover:underline"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Buka Tautan Asli
            </a>
          </div>
        )}
      </div>

      {/* Social Media Links (Optional) */}
      <div className="pt-2 border-t border-slate-100 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-slate-900">
            Tautan Media Sosial &amp; Portofolio (Opsional)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Tidak wajib diisi. Tambahkan jika ingin memperkuat profil profesional Anda.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label
              htmlFor="pf-linkedin"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1"
            >
              <Linkedin className="w-3.5 h-3.5 text-[#083F70]" />
              1. LinkedIn (HTTPS)
            </label>
            <input
              id="pf-linkedin"
              type="url"
              maxLength={500}
              value={draft.linkedinUrl}
              onChange={(e) => setDraft((p) => ({ ...p, linkedinUrl: e.target.value }))}
              placeholder="https://linkedin.com/in/..."
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label
              htmlFor="pf-instagram"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1"
            >
              <Instagram className="w-3.5 h-3.5 text-[#083F70]" />
              2. Instagram (HTTPS)
            </label>
            <input
              id="pf-instagram"
              type="url"
              maxLength={500}
              value={draft.instagramUrl ?? ''}
              onChange={(e) => setDraft((p) => ({ ...p, instagramUrl: e.target.value }))}
              placeholder="https://instagram.com/..."
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label
              htmlFor="pf-facebook"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1"
            >
              <Share2 className="w-3.5 h-3.5 text-[#083F70]" />
              3. Facebook (HTTPS)
            </label>
            <input
              id="pf-facebook"
              type="url"
              maxLength={500}
              value={draft.facebookUrl ?? ''}
              onChange={(e) => setDraft((p) => ({ ...p, facebookUrl: e.target.value }))}
              placeholder="https://facebook.com/..."
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label
              htmlFor="pf-other-social"
              className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 mb-1"
            >
              <Globe className="w-3.5 h-3.5 text-[#083F70]" />
              4. Lainnya (X / TikTok / Website)
            </label>
            <input
              id="pf-other-social"
              type="url"
              maxLength={500}
              value={draft.otherSocialUrl ?? ''}
              onChange={(e) => setDraft((p) => ({ ...p, otherSocialUrl: e.target.value }))}
              placeholder="https://..."
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>

          <div className="sm:col-span-2">
            <label htmlFor="pf-port" className="block text-xs font-semibold text-slate-700 mb-1">
              Tautan Portofolio / GitHub / Behance (HTTPS — Opsional)
            </label>
            <input
              id="pf-port"
              type="url"
              maxLength={500}
              value={draft.portfolioUrl}
              onChange={(e) => setDraft((p) => ({ ...p, portfolioUrl: e.target.value }))}
              placeholder="https://..."
              className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </div>

      {/* Referensi */}
      <div className="pt-2 border-t border-slate-100">
        <label htmlFor="pf-ref" className="block text-xs font-bold text-slate-900 mb-1">
          Referensi Profesional (Opsional)
        </label>
        <p className="text-[11px] text-slate-500 mb-2">
          Lamaranmu akan lebih kuat dengan referensi atasan atau rekan kerja sebelumnya.
        </p>
        <textarea
          id="pf-ref"
          rows={3}
          maxLength={600}
          value={draft.referencesText}
          onChange={(e) => setDraft((p) => ({ ...p, referencesText: e.target.value }))}
          placeholder="Contoh: Nama atasan sebelumnya, jabatan, instansi, dan kontak referensi..."
          className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg resize-y"
        />
      </div>

      {/* Upload Resume Modal matching Screenshot 4 */}
      {uploadModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55"
          role="dialog"
          aria-modal="true"
          aria-label="Tambah resume"
          onClick={() => !uploading && setUploadModalOpen(false)}
        >
          <div
            className="w-full max-w-lg bg-white rounded-2xl shadow-2xl p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Tambah resume</h3>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Tambahkan hingga {RESUME_MAX_COUNT} resume. Jenis file yang diterima: pdf, doc,
                  docx, ppt, pptx, txt, dan rtf (batas {formatFileSizeId(RESUME_MAX_BYTES)} untuk
                  unggah langsung).
                </p>
              </div>
              <button
                type="button"
                disabled={uploading}
                onClick={() => setUploadModalOpen(false)}
                aria-label="Tutup popup unggah resume"
                className="p-1.5 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                void handleFileUpload(e.dataTransfer.files?.[0]);
              }}
              className={`border-2 border-dashed rounded-xl px-6 py-10 text-center space-y-3 transition-colors ${
                isDragging
                  ? 'border-[#083F70] bg-[#083F70]/5'
                  : 'border-slate-300 bg-slate-50/70'
              }`}
            >
              <div className="w-12 h-12 rounded-xl bg-[#083F70]/10 text-[#083F70] flex items-center justify-center mx-auto">
                <Upload className="w-6 h-6" />
              </div>
              <p className="text-xs sm:text-sm text-slate-600">
                Untuk menambahkan resume, geser dan lepas di sini atau cukup telusuri file.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.rtf"
                className="hidden"
                onChange={(e) => void handleFileUpload(e.target.files?.[0])}
              />
              <button
                type="button"
                disabled={uploading}
                onClick={() => fileInputRef.current?.click()}
                className="px-5 py-2.5 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-50 cursor-pointer"
              >
                {uploading ? 'Mengunggah...' : 'Telusuri'}
              </button>
            </div>

            {uploadError && (
              <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                {uploadError}
              </div>
            )}

            <p className="text-[11px] text-slate-500 leading-relaxed">
              Jaga diri Anda. Jangan sertakan informasi sensitif seperti kata sandi atau nomor
              rekening dalam dokumen Anda.
            </p>
          </div>
        </div>
      )}
      {/* In-app CV / Resume Preview Modal */}
      <ResumePreviewModal
        target={previewTarget}
        onClose={() => setPreviewTarget(null)}
      />
    </div>
  );
}
