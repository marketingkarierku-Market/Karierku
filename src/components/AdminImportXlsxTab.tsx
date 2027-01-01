import { useRef, useState, type ChangeEvent } from 'react';
import * as XLSX from 'xlsx';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import {
  APPLICATION_SOURCES,
  EDUCATION_LEVELS,
  getJobDeadlineBounds,
  validateJobApplicationInput,
  validateJobRequisitionInput,
  validateJobVacancyInput,
  type ApplicationSource,
  type EducationLevel,
  type JobApplicationFormInput,
  type JobCategory,
  type JobEmploymentType,
  type JobRequisitionFormInput,
  type JobStatus,
  type JobVacancyFormInput,
  type JobWorkMode,
  type RequisitionStatus,
} from '../types/karierku';

export type ImportTarget = 'jobs' | 'applications' | 'requisitions';

interface ParsedRow<T> {
  rowNumber: number;
  summary: string;
  data: T;
  error: string | null;
}

interface AdminImportXlsxTabProps {
  canWrite: boolean;
  onImportJobs: (items: JobVacancyFormInput[]) => Promise<number>;
  onImportApplications: (items: JobApplicationFormInput[]) => Promise<number>;
  onImportRequisitions: (items: JobRequisitionFormInput[]) => Promise<number>;
  onNotify: (msg: string) => void;
}

const MAX_IMPORT_ROWS = 50;

const TARGET_LABELS: Record<ImportTarget, { label: string; desc: string; fileName: string }> = {
  jobs: {
    label: 'Lowongan Kerja',
    desc: 'Import daftar posisi loker baru sekaligus ke Job Portal.',
    fileName: 'Template-Import-Lowongan-Karierku.xlsx',
  },
  applications: {
    label: 'Lamaran Kandidat (ATS)',
    desc: 'Import rekap pelamar dari spreadsheet ke pipeline ATS (status awal: Baru).',
    fileName: 'Template-Import-Lamaran-Karierku.xlsx',
  },
  requisitions: {
    label: 'Kebutuhan Rekrutmen',
    desc: 'Import rencana kebutuhan tenaga kerja (headcount) per divisi.',
    fileName: 'Template-Import-Requisition-Karierku.xlsx',
  },
};

function normKey(obj: Record<string, unknown>): Record<string, string> {
  const out: Record<string, string> = {};
  Object.entries(obj).forEach(([k, v]) => {
    const cleanKey = k.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
    out[cleanKey] = String(v ?? '').trim();
  });
  return out;
}

function pick(row: Record<string, string>, aliases: string[], fallback = ''): string {
  for (const a of aliases) {
    const val = row[a.toLowerCase().replace(/[^a-z0-9]/g, '')];
    if (val !== undefined && val !== '') return val;
  }
  return fallback;
}

function parseExcelDate(raw: string): string {
  if (!raw) return '2027-06-30';
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return raw;
  const num = Number(raw);
  if (Number.isFinite(num) && num > 20000 && num < 80000) {
    const date = XLSX.SSF.parse_date_code(num);
    if (date) {
      return `${date.y}-${String(date.m).padStart(2, '0')}-${String(date.d).padStart(2, '0')}`;
    }
  }
  return raw;
}

function downloadTemplate(target: ImportTarget) {
  let rows: Record<string, string | number>[] = [];
  if (target === 'jobs') {
    rows = [
      {
        title: 'HR Recruitment Specialist',
        companyName: 'PT Contoh Mitra Indonesia',
        category: 'hr_admin',
        employmentType: 'full_time',
        workMode: 'hybrid',
        location: 'Jakarta Selatan',
        salaryRange: 'Rp 7 - 10 juta',
        deadline: '2027-06-30',
        summary: 'Mengelola end-to-end proses rekrutmen, sourcing kandidat, dan koordinasi interview.',
        requirements: 'S1 Psikologi/SDM\nPengalaman min 2 tahun\nKomunikasi baik',
        applyUrl: 'https://contoh.co.id/karir',
        applyEmail: 'hr@contoh.co.id',
        applyWhatsapp: '081234567890',
        status: 'aktif',
      },
    ];
  } else if (target === 'applications') {
    rows = [
      {
        fullName: 'Contoh Kandidat',
        email: 'kandidat@contoh.id',
        phone: '081234567890',
        city: 'Bandung',
        jobTitle: 'HR Recruitment Specialist',
        companyName: 'PT Contoh Mitra Indonesia',
        educationLevel: 'D4/S1',
        institution: 'Universitas Contoh',
        major: 'Psikologi',
        graduationYear: '2025',
        gpa: '3.60',
        experienceYears: 1,
        skills: 'Interviewing, Sourcing, Excel',
        cvUrl: 'https://drive.google.com/contoh-cv',
        portfolioUrl: '',
        coverNote: 'Tertarik berkontribusi sebagai tim rekrutmen.',
        source: 'Website Karierku',
      },
    ];
  } else {
    rows = [
      {
        code: 'REQ-2027-101',
        title: 'Staff Administrasi HR',
        division: 'HCGA & HR',
        subUnit: 'Recruitment',
        picName: 'Karierku Team',
        source: 'Website Karierku',
        targetHeadcount: 2,
        fulfilledCount: 0,
        status: 'open',
        year: 2027,
        month: 3,
        deadline: '2027-04-30',
        notes: 'Kebutuhan Q1 2027',
      },
    ];
  }
  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Data');
  XLSX.writeFile(wb, TARGET_LABELS[target].fileName);
}

const VALID_JOB_CATS: JobCategory[] = [
  'hr_admin', 'it_digital', 'sales_marketing', 'finance', 'operations', 'engineering', 'lainnya',
];
const VALID_EMP_TYPES: JobEmploymentType[] = [
  'full_time', 'part_time', 'contract', 'internship', 'freelance',
];
const VALID_WORK_MODES: JobWorkMode[] = ['onsite', 'remote', 'hybrid'];
const VALID_JOB_STATUSES: JobStatus[] = ['aktif', 'draft', 'ditutup'];
const VALID_REQ_STATUSES: RequisitionStatus[] = ['open', 'on_progress', 'fulfilled'];

export function AdminImportXlsxTab({
  canWrite,
  onImportJobs,
  onImportApplications,
  onImportRequisitions,
  onNotify,
}: AdminImportXlsxTabProps) {
  const [target, setTarget] = useState<ImportTarget>('jobs');
  const [fileName, setFileName] = useState<string | null>(null);
  const [parsedJobs, setParsedJobs] = useState<ParsedRow<JobVacancyFormInput>[]>([]);
  const [parsedApps, setParsedApps] = useState<ParsedRow<JobApplicationFormInput>[]>([]);
  const [parsedReqs, setParsedReqs] = useState<ParsedRow<JobRequisitionFormInput>[]>([]);
  const [parseError, setParseError] = useState<string | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const [lastResult, setLastResult] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetPreview = () => {
    setFileName(null);
    setParsedJobs([]);
    setParsedApps([]);
    setParsedReqs([]);
    setParseError(null);
    setLastResult(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleTargetChange = (next: ImportTarget) => {
    setTarget(next);
    resetPreview();
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    setLastResult(null);

    if (file.size > 5 * 1024 * 1024) {
      setParseError('Ukuran file maksimal 5 MB.');
      return;
    }

    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.SheetNames[0];
      if (!firstSheet) {
        setParseError('File spreadsheet tidak memiliki sheet.');
        return;
      }
      const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(workbook.Sheets[firstSheet], {
        defval: '',
      });
      if (rawRows.length === 0) {
        setParseError('Tidak ditemukan baris data di sheet pertama.');
        return;
      }
      if (rawRows.length > MAX_IMPORT_ROWS) {
        setParseError(
          `Maksimal ${MAX_IMPORT_ROWS} baris per sekali import agar aman terhadap kuota Firestore. File ini berisi ${rawRows.length} baris.`,
        );
        return;
      }

      setFileName(file.name);

      if (target === 'jobs') {
        const mapped = rawRows.map((raw, idx): ParsedRow<JobVacancyFormInput> => {
          const r = normKey(raw);
          const catRaw = pick(r, ['category', 'kategori'], 'lainnya') as JobCategory;
          const empRaw = pick(r, ['employmentType', 'tipekerja', 'tipe'], 'full_time') as JobEmploymentType;
          const modeRaw = pick(r, ['workMode', 'sistemkerja', 'sistem'], 'onsite') as JobWorkMode;
          const statusRaw = pick(r, ['status'], 'aktif') as JobStatus;
          const data: JobVacancyFormInput = {
            title: pick(r, ['title', 'posisi', 'judul']).slice(0, 140),
            companyName: pick(r, ['companyName', 'perusahaan', 'company']).slice(0, 140),
            category: VALID_JOB_CATS.includes(catRaw) ? catRaw : 'lainnya',
            employmentType: VALID_EMP_TYPES.includes(empRaw) ? empRaw : 'full_time',
            workMode: VALID_WORK_MODES.includes(modeRaw) ? modeRaw : 'onsite',
            location: pick(r, ['location', 'lokasi', 'kota']).slice(0, 120),
            salaryRange: pick(r, ['salaryRange', 'gaji', 'salary']).slice(0, 80),
            deadline: parseExcelDate(pick(r, ['deadline', 'batasakhir'])),
            summary: pick(r, ['summary', 'ringkasan', 'deskripsi']).slice(0, 1200),
            requirements: pick(r, ['requirements', 'kualifikasi', 'syarat']).slice(0, 1200),
            applyUrl: pick(r, ['applyUrl', 'linklamaran', 'url']).slice(0, 500),
            applyEmail: pick(r, ['applyEmail', 'emailhr', 'email']).slice(0, 160),
            applyWhatsapp: pick(r, ['applyWhatsapp', 'whatsapp', 'wa']).slice(0, 32),
            status: VALID_JOB_STATUSES.includes(statusRaw) ? statusRaw : 'aktif',
            isPublished: statusRaw !== 'draft',
          };
          return {
            rowNumber: idx + 2,
            summary: `${data.title || '(kosong)'} — ${data.companyName || '(tanpa perusahaan)'}`,
            data,
            error: validateJobVacancyInput(data, getJobDeadlineBounds()),
          };
        });
        setParsedJobs(mapped);
      } else if (target === 'applications') {
        const mapped = rawRows.map((raw, idx): ParsedRow<JobApplicationFormInput> => {
          const r = normKey(raw);
          const eduRaw = pick(r, ['educationLevel', 'pendidikan'], 'D4/S1') as EducationLevel;
          const srcRaw = pick(r, ['source', 'sumber'], 'Website Karierku') as ApplicationSource;
          const expNum = Math.max(0, Math.min(50, Math.trunc(Number(pick(r, ['experienceYears', 'pengalaman'], '0')) || 0)));
          const data: JobApplicationFormInput = {
            jobId: '',
            jobTitle: pick(r, ['jobTitle', 'posisi', 'lowongan']).slice(0, 140),
            companyName: pick(r, ['companyName', 'perusahaan', 'company'], 'Karierku Partner').slice(0, 140),
            fullName: pick(r, ['fullName', 'nama', 'namalengkap']).slice(0, 120),
            email: pick(r, ['email']).slice(0, 160),
            phone: pick(r, ['phone', 'telepon', 'whatsapp', 'wa']).slice(0, 32),
            city: pick(r, ['city', 'kota', 'domisili']).slice(0, 100),
            educationLevel: EDUCATION_LEVELS.includes(eduRaw) ? eduRaw : 'D4/S1',
            institution: pick(r, ['institution', 'kampus', 'universitas', 'sekolah']).slice(0, 140),
            major: pick(r, ['major', 'jurusan']).slice(0, 120),
            graduationYear: pick(r, ['graduationYear', 'tahunlulus']).slice(0, 4),
            gpa: pick(r, ['gpa', 'ipk']).slice(0, 12),
            experienceYears: expNum,
            skills: pick(r, ['skills', 'keahlian']).slice(0, 300),
            cvUrl: pick(r, ['cvUrl', 'cv', 'linkcv']).slice(0, 500),
            portfolioUrl: pick(r, ['portfolioUrl', 'portfolio', 'linkedin']).slice(0, 500),
            coverNote: pick(r, ['coverNote', 'catatan']).slice(0, 1000),
            source: APPLICATION_SOURCES.includes(srcRaw) ? srcRaw : 'Website Karierku',
          };
          return {
            rowNumber: idx + 2,
            summary: `${data.fullName || '(kosong)'} — ${data.jobTitle || '(tanpa posisi)'}`,
            data,
            error: validateJobApplicationInput(data),
          };
        });
        setParsedApps(mapped);
      } else {
        const mapped = rawRows.map((raw, idx): ParsedRow<JobRequisitionFormInput> => {
          const r = normKey(raw);
          const statusRaw = pick(r, ['status'], 'open') as RequisitionStatus;
          const data: JobRequisitionFormInput = {
            code: pick(r, ['code', 'kode'], `REQ-2027-${String(idx + 1).padStart(3, '0')}`).toUpperCase().slice(0, 40),
            title: pick(r, ['title', 'posisi', 'jabatan']).slice(0, 140),
            division: pick(r, ['division', 'divisi']).slice(0, 100),
            subUnit: pick(r, ['subUnit', 'unit', 'tim']).slice(0, 100),
            picName: pick(r, ['picName', 'pic'], 'Karierku Team').slice(0, 100),
            source: pick(r, ['source', 'sumber'], 'Website Karierku').slice(0, 80),
            targetHeadcount: Math.max(1, Math.trunc(Number(pick(r, ['targetHeadcount', 'target'], '1')) || 1)),
            fulfilledCount: Math.max(0, Math.trunc(Number(pick(r, ['fulfilledCount', 'terpenuhi'], '0')) || 0)),
            status: VALID_REQ_STATUSES.includes(statusRaw) ? statusRaw : 'open',
            year: Math.trunc(Number(pick(r, ['year', 'tahun'], '2027')) || 2027),
            month: Math.trunc(Number(pick(r, ['month', 'bulan'], '1')) || 1),
            deadline: parseExcelDate(pick(r, ['deadline', 'targettanggal'])),
            notes: pick(r, ['notes', 'catatan']).slice(0, 800),
          };
          return {
            rowNumber: idx + 2,
            summary: `${data.code} — ${data.title || '(kosong)'} (${data.division || '-'})`,
            data,
            error: validateJobRequisitionInput(data),
          };
        });
        setParsedReqs(mapped);
      }
    } catch {
      setParseError('Gagal membaca file spreadsheet. Pastikan format file .xlsx, .xls, atau .csv valid.');
    }
  };

  const currentRows = target === 'jobs' ? parsedJobs : target === 'applications' ? parsedApps : parsedReqs;
  const validCount = currentRows.filter((r) => !r.error).length;
  const errorCount = currentRows.length - validCount;

  const handleConfirmImport = async () => {
    if (!canWrite || validCount === 0) return;
    setIsImporting(true);
    setParseError(null);
    try {
      let saved = 0;
      if (target === 'jobs') {
        saved = await onImportJobs(parsedJobs.filter((r) => !r.error).map((r) => r.data));
      } else if (target === 'applications') {
        saved = await onImportApplications(parsedApps.filter((r) => !r.error).map((r) => r.data));
      } else {
        saved = await onImportRequisitions(parsedReqs.filter((r) => !r.error).map((r) => r.data));
      }
      setLastResult(`${saved} baris valid berhasil diimport ke Firestore.`);
      onNotify(`${saved} data ${TARGET_LABELS[target].label} berhasil diimport.`);
      setParsedJobs([]);
      setParsedApps([]);
      setParsedReqs([]);
      setFileName(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch {
      setParseError('Terjadi kendala saat menyimpan batch import ke Firestore.');
    } finally {
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Import Recruitment XLSX / CSV</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          Unggah file Excel (.xlsx/.xls) atau CSV untuk memasukkan banyak data sekaligus dengan validasi otomatis (maks. {MAX_IMPORT_ROWS} baris/batch).
        </p>
      </div>

      {/* Target selector cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {(Object.keys(TARGET_LABELS) as ImportTarget[]).map((key) => {
          const active = target === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleTargetChange(key)}
              className={`text-left p-4 rounded-xl border transition-all ${
                active
                  ? 'border-[#083F70] bg-blue-50/60 ring-1 ring-[#083F70]'
                  : 'border-slate-200 bg-white hover:border-slate-300'
              }`}
            >
              <div className="flex items-center gap-2">
                <FileSpreadsheet className={`w-5 h-5 ${active ? 'text-[#083F70]' : 'text-slate-400'}`} />
                <span className="text-sm font-bold text-slate-900">{TARGET_LABELS[key].label}</span>
              </div>
              <p className="text-xs text-slate-600 mt-2">{TARGET_LABELS[key].desc}</p>
            </button>
          );
        })}
      </div>

      {/* Upload & template card */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              1. Unduh Template &amp; Pilih File ({TARGET_LABELS[target].label})
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              File diproses langsung di browser Anda sebelum dikirim ke Firestore.
            </p>
          </div>
          <button
            type="button"
            onClick={() => downloadTemplate(target)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#083F70] bg-blue-50 border border-blue-200 rounded-lg hover:bg-blue-100"
          >
            <Download className="w-4 h-4" />
            Unduh Template .xlsx
          </button>
        </div>

        <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 rounded-xl p-8 cursor-pointer hover:border-[#083F70] hover:bg-slate-50 transition-colors">
          <Upload className="w-8 h-8 text-slate-400 mb-2" />
          <span className="text-sm font-semibold text-slate-700">
            {fileName ? `File dipilih: ${fileName}` : 'Klik untuk memilih file .xlsx, .xls, atau .csv'}
          </span>
          <span className="text-xs text-slate-500 mt-1">Maksimal 5 MB · {MAX_IMPORT_ROWS} baris per upload</span>
          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={(e) => void handleFileChange(e)}
            disabled={!canWrite || isImporting}
            className="sr-only"
          />
        </label>

        {!canWrite && (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3">
            Akun dengan peran Viewer tidak memiliki izin untuk mengimport data. Hubungi Super Admin untuk akses Editor.
          </p>
        )}

        {parseError && (
          <div className="flex items-start gap-2 p-3 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{parseError}</span>
          </div>
        )}

        {lastResult && (
          <div className="flex items-start gap-2 p-3 text-sm text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg">
            <CheckCircle2 className="w-4 h-4 mt-0.5 shrink-0" />
            <span>{lastResult}</span>
          </div>
        )}
      </div>

      {/* Preview Table */}
      {currentRows.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-5 py-4 border-b border-slate-200 bg-slate-50">
            <div className="flex items-center gap-3 text-sm">
              <span className="font-bold text-slate-900">2. Preview Validasi</span>
              <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md tabular-nums">
                {validCount} Valid
              </span>
              {errorCount > 0 && (
                <span className="text-xs font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-md tabular-nums">
                  {errorCount} Error
                </span>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={resetPreview}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-slate-600 border border-slate-300 bg-white rounded-lg hover:bg-slate-50"
              >
                <X className="w-3.5 h-3.5" />
                Batal
              </button>
              <button
                type="button"
                disabled={!canWrite || validCount === 0 || isImporting}
                onClick={() => void handleConfirmImport()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-50"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                {isImporting ? 'Mengimport...' : `Import ${validCount} Baris Valid`}
              </button>
            </div>
          </div>

          <div className="overflow-x-auto max-h-96">
            <table className="w-full text-sm text-left">
              <thead className="bg-white border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase sticky top-0">
                <tr>
                  <th className="px-4 py-2.5 w-16">Baris</th>
                  <th className="px-4 py-2.5">Ringkasan Data</th>
                  <th className="px-4 py-2.5">Status Validasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {currentRows.map((row) => (
                  <tr key={row.rowNumber} className={row.error ? 'bg-rose-50/40' : ''}>
                    <td className="px-4 py-2.5 text-xs font-mono text-slate-500">#{row.rowNumber}</td>
                    <td className="px-4 py-2.5 text-slate-800 font-medium">{row.summary}</td>
                    <td className="px-4 py-2.5 text-xs">
                      {row.error ? (
                        <span className="inline-flex items-center gap-1 text-rose-700 font-medium">
                          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                          {row.error}
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          Siap diimport
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
