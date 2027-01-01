import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  Briefcase,
  Building2,
  Check,
  CreditCard,
  FileText,
  Globe,
  MapPin,
  Plus,
  Receipt,
  Save,
  Search,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import {
  COMPANY_PACKAGE_PRESETS,
  COMPANY_PACKAGE_QUOTAS,
  countQuotaUsedJobs,
  getCompanyInitials,
  getEffectiveCompanyPackage,
  getPackagePresetByQuota,
  type CompanyBillingRecord,
  type CompanyInvoiceRecord,
  type CompanyInvoiceStatus,
  type CompanyMemberRecord,
  type CompanyRecord,
  type CompanyStatus,
  type JobApplicationRecord,
  type JobVacancyRecord,
} from '../types/karierku';

interface CompanyRowDraft {
  jobQuotaLimit: number;
  packageDuration: string;
  packageBenefit: string;
  packagePriceIdr: number;
  unitPriceIdr: number;
  status: CompanyStatus;
}

interface AdminCompaniesTabProps {
  companies: CompanyRecord[];
  billingMap: Record<string, CompanyBillingRecord>;
  members: CompanyMemberRecord[];
  invoices: CompanyInvoiceRecord[];
  jobs: JobVacancyRecord[];
  applications: JobApplicationRecord[];
  isLoading: boolean;
  canWrite: boolean;
  isSuperAdmin?: boolean;
  onUpdateCompanyStatus: (companyId: string, status: CompanyStatus) => Promise<void>;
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
  onSaveInvoice: (input: {
    companyId: string;
    invoiceNumber: string;
    description: string;
    dueDate: string;
    amountIdr: number;
    status: CompanyInvoiceStatus;
  }, existingId?: string) => Promise<void>;
  onOpenApplicationsForCompany: (company: CompanyRecord) => void;
}

const STATUS_LABELS: Record<CompanyStatus, string> = {
  active: 'Aktif',
  pending: 'Menunggu Verifikasi',
  suspended: 'Ditangguhkan',
};

const STATUS_STYLES: Record<CompanyStatus, string> = {
  active: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  suspended: 'bg-red-50 text-red-700 border-red-200',
};

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

function buildRowDraft(c: CompanyRecord): CompanyRowDraft {
  const pkg = getEffectiveCompanyPackage(c);
  return {
    jobQuotaLimit: pkg.quotaLimit,
    packageDuration: pkg.duration,
    packageBenefit: pkg.benefit,
    packagePriceIdr: pkg.priceIdr,
    unitPriceIdr: pkg.unitPriceIdr,
    status: c.status,
  };
}

export function AdminCompaniesTab({
  companies,
  billingMap,
  members,
  invoices,
  jobs,
  applications,
  isLoading,
  canWrite,
  isSuperAdmin = false,
  onUpdateCompanyStatus,
  onUpdateCompanyQuota,
  onSaveCompanyPackage,
  onSaveInvoice,
  onOpenApplicationsForCompany,
}: AdminCompaniesTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<CompanyStatus | 'all'>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [rowDrafts, setRowDrafts] = useState<Record<string, CompanyRowDraft>>({});
  const [savingRowId, setSavingRowId] = useState<string | null>(null);
  const [savedRowId, setSavedRowId] = useState<string | null>(null);
  const [rowSaveError, setRowSaveError] = useState<string | null>(null);
  const [invoiceModalOpen, setInvoiceModalOpen] = useState(false);
  const [invNumber, setInvNumber] = useState('');
  const [invDesc, setInvDesc] = useState('');
  const [invDueDate, setInvDueDate] = useState('2027-02-28');
  const [invAmount, setInvAmount] = useState('350000');
  const [invStatus, setInvStatus] = useState<CompanyInvoiceStatus>('unpaid');
  const [savingInv, setSavingInv] = useState(false);
  const [invError, setInvError] = useState<string | null>(null);
  const syncedSnapshotRef = useRef<Record<string, CompanyRowDraft>>({});

  useEffect(() => {
    setRowDrafts((prev) => {
      const next: Record<string, CompanyRowDraft> = {};
      const nextSnapshots: Record<string, CompanyRowDraft> = {};
      companies.forEach((c) => {
        const fresh = buildRowDraft(c);
        nextSnapshots[c.id] = fresh;
        const prevDraft = prev[c.id];
        const prevSnap = syncedSnapshotRef.current[c.id];
        const wasClean =
          !prevDraft ||
          !prevSnap ||
          (prevDraft.jobQuotaLimit === prevSnap.jobQuotaLimit &&
            prevDraft.packageDuration === prevSnap.packageDuration &&
            prevDraft.packageBenefit === prevSnap.packageBenefit &&
            prevDraft.packagePriceIdr === prevSnap.packagePriceIdr &&
            prevDraft.unitPriceIdr === prevSnap.unitPriceIdr &&
            prevDraft.status === prevSnap.status);
        next[c.id] = wasClean ? fresh : prevDraft;
      });
      syncedSnapshotRef.current = nextSnapshots;
      return next;
    });
  }, [companies]);

  const updateRowDraft = (company: CompanyRecord, patch: Partial<CompanyRowDraft>) => {
    setRowSaveError(null);
    setRowDrafts((prev) => ({
      ...prev,
      [company.id]: {
        ...(prev[company.id] ?? buildRowDraft(company)),
        ...patch,
      },
    }));
  };

  const handleSelectPackageQuota = (company: CompanyRecord, nextQuota: number) => {
    const preset = getPackagePresetByQuota(nextQuota);
    if (preset) {
      updateRowDraft(company, {
        jobQuotaLimit: preset.quotaLimit,
        packageDuration: preset.duration,
        packageBenefit: preset.benefit,
        packagePriceIdr: preset.priceIdr,
        unitPriceIdr: preset.unitPriceIdr,
      });
    } else {
      updateRowDraft(company, {
        jobQuotaLimit: nextQuota,
      });
    }
  };

  const handleSaveRow = async (company: CompanyRecord) => {
    const draft = rowDrafts[company.id] ?? buildRowDraft(company);
    setSavingRowId(company.id);
    setRowSaveError(null);
    try {
      if (onSaveCompanyPackage) {
        await onSaveCompanyPackage(company.id, draft);
      } else {
        if (onUpdateCompanyQuota) {
          await onUpdateCompanyQuota(company.id, draft.jobQuotaLimit);
        }
        if (draft.status !== company.status) {
          await onUpdateCompanyStatus(company.id, draft.status);
        }
      }
      setSavedRowId(company.id);
      window.setTimeout(() => {
        setSavedRowId((curr) => (curr === company.id ? null : curr));
      }, 2500);
    } catch (err) {
      setRowSaveError(
        err instanceof Error ? err.message : 'Gagal menyimpan perubahan paket dan status perusahaan.',
      );
    } finally {
      setSavingRowId(null);
    }
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return companies.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (!q) return true;
      const b = billingMap[c.id];
      return (
        c.name.toLowerCase().includes(q) ||
        c.accountCode.toLowerCase().includes(q) ||
        c.industry.toLowerCase().includes(q) ||
        c.hqLocation.toLowerCase().includes(q) ||
        (b?.billingEmail || '').toLowerCase().includes(q) ||
        (b?.npwp || '').toLowerCase().includes(q)
      );
    });
  }, [companies, statusFilter, search, billingMap]);

  const selected = useMemo(
    () => companies.find((c) => c.id === selectedId) ?? null,
    [companies, selectedId],
  );

  const selectedPackage = useMemo(
    () => (selected ? getEffectiveCompanyPackage(selected) : null),
    [selected],
  );

  const selectedBilling = selected ? billingMap[selected.id] ?? null : null;
  const selectedMembers = useMemo(
    () => (selected ? members.filter((m) => m.companyId === selected.id) : []),
    [selected, members],
  );
  const selectedInvoices = useMemo(
    () => (selected ? invoices.filter((i) => i.companyId === selected.id) : []),
    [selected, invoices],
  );
  const selectedJobs = useMemo(
    () => (selected ? jobs.filter((j) => j.companyId === selected.id) : []),
    [selected, jobs],
  );
  const selectedApps = useMemo(
    () =>
      selected
        ? applications.filter(
            (a) =>
              a.companyId === selected.id ||
              (a.companyName && a.companyName.toLowerCase() === selected.name.toLowerCase()),
          )
        : [],
    [selected, applications],
  );

  const openNewInvoice = () => {
    if (!selected) return;
    const pkg = getEffectiveCompanyPackage(selected);
    setInvError(null);
    setInvNumber(`INV-${new Date().getFullYear()}-${String(invoices.length + 1).padStart(4, '0')}`);
    setInvDesc(`Paket ${pkg.quotaLimit} Limit/Kuota Posting (${pkg.duration}) — ${selected.name}`);
    setInvDueDate('2027-02-28');
    setInvAmount(String(pkg.priceIdr > 0 ? pkg.priceIdr : 3750000));
    setInvStatus('unpaid');
    setInvoiceModalOpen(true);
  };

  const handleSubmitInvoice = async (e: FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const amountNum = Number(invAmount);
    if (!invNumber.trim()) {
      setInvError('Nomor faktur wajib diisi.');
      return;
    }
    if (!Number.isFinite(amountNum) || amountNum < 0) {
      setInvError('Nominal tagihan tidak valid.');
      return;
    }
    setSavingInv(true);
    setInvError(null);
    try {
      await onSaveInvoice({
        companyId: selected.id,
        invoiceNumber: invNumber.trim(),
        description: invDesc.trim(),
        dueDate: invDueDate,
        amountIdr: Math.round(amountNum),
        status: invStatus,
      });
      setInvoiceModalOpen(false);
    } catch (err) {
      setInvError(err instanceof Error ? err.message : 'Gagal membuat faktur.');
    } finally {
      setSavingInv(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Perusahaan &amp; Klien Rekrutmen</h2>
          <p className="text-xs text-slate-600 mt-1">
            Super Admin memiliki akses penuh atas paket Limit/Kuota Posting (Trial 5 Free, 25, 45, 60, 85, 100),
            durasi aktif, benefit, harga paket otomatis, verifikasi status, dan seluruh CV pelamar yang masuk.
          </p>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-600 tabular-nums">
          <span className="px-2.5 py-1 bg-white border border-slate-200 rounded-lg font-semibold">
            {companies.length} Perusahaan
          </span>
          <span className="px-2.5 py-1 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg font-semibold">
            {companies.filter((c) => c.status === 'active').length} Aktif
          </span>
          <span className="px-2.5 py-1 bg-amber-50 border border-amber-200 text-amber-800 rounded-lg font-semibold">
            {companies.filter((c) => c.status === 'pending').length} Menunggu
          </span>
        </div>
      </div>

      {/* Package Criteria Reference Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
        <p className="text-xs font-bold text-[#083F70]">
          Daftar Paket Limit/Kuota Posting Resmi Karierku
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-2.5 text-xs">
          {[...COMPANY_PACKAGE_QUOTAS].reverse().map((q) => {
            const p = COMPANY_PACKAGE_PRESETS[q];
            const isFree = p.priceIdr === 0;
            return (
              <div
                key={q}
                className={`p-2.5 border rounded-lg space-y-0.5 ${
                  isFree
                    ? 'bg-emerald-50/50 border-emerald-200'
                    : 'bg-slate-50 border-slate-200'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-[#083F70] font-mono">
                    {p.quotaLimit} Kuota{isFree ? ' (Trial)' : ''}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-600">{p.duration}</span>
                </div>
                <p className={`font-mono font-bold tabular-nums ${isFree ? 'text-emerald-700' : 'text-slate-900'}`}>
                  {isFree ? 'Free / Gratis' : formatRupiah(p.priceIdr)}
                </p>
                <p className="text-[11px] text-slate-500 tabular-nums">
                  {isFree ? 'Tidak Berbayar (Rp 0)' : `Satuan ${formatRupiah(p.unitPriceIdr)}`}
                </p>
                <p className="text-[11px] text-slate-700 pt-0.5 leading-snug">{p.benefit}</p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama PT, kode akun, industri, lokasi, email penagihan, atau NPWP..."
            className="w-full h-10 pl-9 pr-3 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as CompanyStatus | 'all')}
          className="h-10 px-3 text-sm border border-slate-300 rounded-lg bg-white"
        >
          <option value="all">Semua Status</option>
          <option value="active">Aktif</option>
          <option value="pending">Menunggu Verifikasi</option>
          <option value="suspended">Ditangguhkan</option>
        </select>
      </div>

      {rowSaveError && (
        <div className="p-3 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">
          {rowSaveError}
        </div>
      )}

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        {isLoading ? (
          <div className="p-10 text-center text-sm text-slate-500">Memuat data perusahaan...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Building2 className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-800">Belum ada perusahaan terdaftar</p>
            <p className="text-xs text-slate-500">
              Mitra perusahaan dapat mendaftar mandiri melalui portal{' '}
              <strong>#perusahaan</strong>.
            </p>
          </div>
        ) : (
          <table className="w-full text-left border-collapse min-w-[1160px]">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-bold text-slate-700">
                <th className="py-3.5 px-4">Perusahaan</th>
                <th className="py-3.5 px-3">Kode Akun</th>
                <th className="py-3.5 px-3">Limit/Kuota Posting</th>
                <th className="py-3.5 px-3">Durasi/Waktu</th>
                <th className="py-3.5 px-3">Benefit</th>
                <th className="py-3.5 px-3">Harga</th>
                <th className="py-3.5 px-3">CV Masuk</th>
                <th className="py-3.5 px-3">Status</th>
                <th className="py-3.5 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filtered.map((c) => {
                const cJobs = countQuotaUsedJobs(jobs.filter((j) => j.companyId === c.id));
                const baseline = buildRowDraft(c);
                const draft = rowDrafts[c.id] ?? baseline;
                const quotaLimit = draft.jobQuotaLimit;
                const quotaFull = quotaLimit > 0 && cJobs >= quotaLimit;
                const pct = quotaLimit > 0 ? Math.min(100, Math.round((cJobs / quotaLimit) * 100)) : 100;
                const cApps = applications.filter(
                  (a) =>
                    a.companyId === c.id ||
                    (a.companyName && a.companyName.toLowerCase() === c.name.toLowerCase()),
                ).length;

                const isDirty =
                  draft.jobQuotaLimit !== baseline.jobQuotaLimit ||
                  draft.packageDuration !== baseline.packageDuration ||
                  draft.packageBenefit !== baseline.packageBenefit ||
                  draft.packagePriceIdr !== baseline.packagePriceIdr ||
                  draft.unitPriceIdr !== baseline.unitPriceIdr ||
                  draft.status !== baseline.status;
                const isSavingThis = savingRowId === c.id;
                const isSavedThis = savedRowId === c.id;

                return (
                  <tr key={c.id} className="hover:bg-slate-50/70 align-top">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                          {c.logoUrl ? (
                            <img
                              src={c.logoUrl}
                              alt={`Logo ${c.name}`}
                              className="w-full h-full object-contain p-0.5"
                            />
                          ) : (
                            <span className="text-xs font-bold text-[#083F70]">
                              {getCompanyInitials(c.name)}
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-bold text-slate-900 truncate">{c.name}</p>
                          <p className="text-xs text-slate-500 truncate">
                            {c.industry || 'Industri belum diisi'}
                            {c.hqLocation ? ` · ${c.hqLocation}` : ''}
                          </p>
                        </div>
                      </div>
                    </td>

                    <td className="py-3.5 px-3 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                      {c.accountCode}
                    </td>

                    {/* Limit/Kuota Posting */}
                    <td className="py-3.5 px-3 min-w-[155px]">
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs tabular-nums">
                          <span className={quotaFull ? 'font-bold text-red-600' : 'font-semibold text-slate-900'}>
                            {cJobs} / {quotaLimit}
                          </span>
                          <span className="text-[10px] text-slate-500">{pct}%</span>
                        </div>
                        <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${quotaFull ? 'bg-red-500' : pct >= 80 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        {isSuperAdmin ? (
                          <select
                            aria-label={`Limit/Kuota Posting ${c.name}`}
                            value={draft.jobQuotaLimit}
                            onChange={(e) => handleSelectPackageQuota(c, Number(e.target.value))}
                            className="w-full px-2 py-1 text-xs font-mono font-semibold border border-slate-300 rounded-lg bg-white text-slate-900 cursor-pointer"
                          >
                            {![5, 25, 45, 60, 85, 100].includes(draft.jobQuotaLimit) && (
                              <option value={draft.jobQuotaLimit}>
                                {draft.jobQuotaLimit} ({draft.jobQuotaLimit > 100 ? 'Akumulasi' : 'Custom'})
                              </option>
                            )}
                            {COMPANY_PACKAGE_QUOTAS.map((q) => (
                              <option key={q} value={q}>
                                {q === 5 ? '5 Kuota (Trial Free)' : `${q} Kuota Posting`}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <span className="text-[11px] font-mono text-slate-600">
                            Paket {quotaLimit}
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Durasi/Waktu (Otomatis dari Paket) */}
                    <td className="py-3.5 px-3 min-w-[110px]">
                      <span className="inline-block px-2.5 py-1 text-xs font-semibold text-slate-800 bg-slate-50 border border-slate-200 rounded-lg whitespace-nowrap">
                        {draft.packageDuration}
                      </span>
                    </td>

                    {/* Benefit (Otomatis dari Paket) */}
                    <td className="py-3.5 px-3 min-w-[180px] max-w-[230px]">
                      <p className="text-xs text-slate-700 leading-snug bg-slate-50 border border-slate-200/80 rounded-lg px-2.5 py-1.5">
                        {draft.packageBenefit}
                      </p>
                    </td>

                    {/* Harga (Otomatis dari Paket) */}
                    <td className="py-3.5 px-3 min-w-[140px] whitespace-nowrap">
                      <p
                        className={`font-mono text-xs font-bold tabular-nums ${
                          draft.packagePriceIdr === 0 ? 'text-emerald-700' : 'text-slate-900'
                        }`}
                      >
                        {draft.packagePriceIdr > 0 ? formatRupiah(draft.packagePriceIdr) : 'Free / Gratis'}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 tabular-nums mt-0.5">
                        {draft.unitPriceIdr > 0
                          ? `Satuan ${formatRupiah(draft.unitPriceIdr)}`
                          : 'Tidak Berbayar (Rp 0)'}
                      </p>
                    </td>

                    {/* CV Masuk */}
                    <td className="py-3.5 px-3 text-xs tabular-nums whitespace-nowrap">
                      <span className="font-semibold text-[#083F70]">{cApps}</span> CV
                    </td>

                    {/* Status */}
                    <td className="py-3.5 px-3">
                      {isSuperAdmin ? (
                        <select
                          aria-label={`Status ${c.name}`}
                          value={draft.status}
                          onChange={(e) =>
                            updateRowDraft(c, { status: e.target.value as CompanyStatus })
                          }
                          className={`px-2.5 py-1.5 text-xs font-semibold border rounded-lg cursor-pointer ${STATUS_STYLES[draft.status]}`}
                        >
                          <option value="active">Aktif</option>
                          <option value="pending">Menunggu Verifikasi</option>
                          <option value="suspended">Ditangguhkan</option>
                        </select>
                      ) : (
                        <span
                          className={`inline-block px-2.5 py-1 text-xs font-semibold border rounded-lg ${STATUS_STYLES[c.status]}`}
                        >
                          {STATUS_LABELS[c.status]}
                        </span>
                      )}
                    </td>

                    {/* Aksi + Button Simpan paling pojok */}
                    <td className="py-3.5 px-4 text-right whitespace-nowrap">
                      <div className="inline-flex items-center justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedId(c.id)}
                          className="px-3 py-1.5 text-xs font-semibold text-[#083F70] border border-[#083F70]/35 rounded-lg hover:bg-slate-50 cursor-pointer"
                        >
                          Detail &amp; Faktur
                        </button>
                        {isSuperAdmin && (
                          <button
                            type="button"
                            disabled={isSavingThis}
                            onClick={() => void handleSaveRow(c)}
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer disabled:opacity-60 ${
                              isSavedThis
                                ? 'bg-emerald-600 text-white'
                                : isDirty
                                  ? 'bg-[#F5A600] text-[#062E54] hover:bg-[#FFB71A] shadow-xs'
                                  : 'bg-[#083F70] text-white hover:bg-[#062E54]'
                            }`}
                          >
                            {isSavedThis ? (
                              <>
                                <Check className="w-3.5 h-3.5" />
                                Tersimpan
                              </>
                            ) : (
                              <>
                                <Save className="w-3.5 h-3.5" />
                                {isSavingThis ? 'Menyimpan...' : 'Simpan'}
                              </>
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Company Detail Drawer */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedId(null)}
          className="fixed inset-0 z-50 flex justify-end bg-slate-900/50"
        >
          <aside
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl bg-white h-full overflow-y-auto shadow-2xl border-l border-slate-200 flex flex-col"
          >
            <div className="sticky top-0 z-10 bg-[#083F70] text-white px-6 py-4 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 rounded-lg bg-white overflow-hidden flex items-center justify-center shrink-0">
                  {selected.logoUrl ? (
                    <img
                      src={selected.logoUrl}
                      alt={selected.name}
                      className="w-full h-full object-contain p-0.5"
                    />
                  ) : (
                    <span className="text-xs font-bold text-[#083F70]">
                      {getCompanyInitials(selected.name)}
                    </span>
                  )}
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold truncate">{selected.name}</h3>
                  <p className="text-xs text-white/75 font-mono">
                    Akun: {selected.accountCode} · {STATUS_LABELS[selected.status]}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="p-2 rounded-lg hover:bg-white/10 cursor-pointer"
                aria-label="Tutup detail perusahaan"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-6 flex-1">
              {/* Quick metrics */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                  <p className="text-[11px] text-slate-500">Limit/Kuota Posting</p>
                  <p className="text-lg font-bold font-mono text-slate-900 tabular-nums">
                    {countQuotaUsedJobs(selectedJobs)} / {selectedPackage?.quotaLimit ?? 0}
                  </p>
                </div>
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                  <p className="text-[11px] text-slate-500">CV Masuk</p>
                  <p className="text-lg font-bold font-mono text-[#083F70] tabular-nums">
                    {selectedApps.length}
                  </p>
                </div>
                <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl">
                  <p className="text-[11px] text-slate-500">Anggota Tim</p>
                  <p className="text-lg font-bold font-mono text-slate-900 tabular-nums">
                    {selectedMembers.length}
                  </p>
                </div>
              </div>

              {selectedPackage && (
                <section className="border border-sky-200 bg-sky-50/50 rounded-xl p-4 space-y-2 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="font-bold text-slate-900 text-sm">
                      Paket Aktif: {selectedPackage.quotaLimit} Limit/Kuota Posting
                    </h4>
                    {selectedPackage.packageEndDate && (
                      <span className="text-[11px] font-semibold text-[#083F70]">
                        Berlaku {selectedPackage.packageStartDate || '—'} s/d {selectedPackage.packageEndDate}
                      </span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
                    <div>
                      <span className="text-slate-500 block">Durasi/Waktu</span>
                      <span className="font-semibold text-slate-900">{selectedPackage.duration}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Harga Paket</span>
                      <span className="font-mono font-bold text-slate-900 tabular-nums">
                        {selectedPackage.priceIdr > 0 ? formatRupiah(selectedPackage.priceIdr) : 'Trial'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Harga Satuan</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {selectedPackage.unitPriceIdr > 0 ? formatRupiah(selectedPackage.unitPriceIdr) : '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Benefit</span>
                      <span className="font-semibold text-[#083F70]">{selectedPackage.benefit}</span>
                    </div>
                  </div>
                </section>
              )}

              <button
                type="button"
                onClick={() => {
                  onOpenApplicationsForCompany(selected);
                  setSelectedId(null);
                }}
                className="w-full py-2.5 px-4 bg-[#083F70] text-white text-sm font-semibold rounded-xl hover:bg-[#062E54] cursor-pointer inline-flex items-center justify-center gap-2"
              >
                <FileText className="w-4 h-4" />
                Lihat Seluruh CV Pelamar Perusahaan Ini ({selectedApps.length})
              </button>

              {/* Public profile info */}
              <section className="border border-slate-200 rounded-xl p-4 space-y-2 text-xs">
                <h4 className="font-bold text-slate-900 inline-flex items-center gap-1.5 text-sm">
                  <Building2 className="w-4 h-4 text-[#083F70]" />
                  Profil Publik Perusahaan
                </h4>
                <div className="grid grid-cols-2 gap-2 text-slate-700 pt-1">
                  <div>
                    <span className="text-slate-500 block">NIB / No. Pendaftaran</span>
                    <span className="font-mono">{selected.regNumber || '—'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500 block">Industri</span>
                    <span>{selected.industry || '—'}</span>
                  </div>
                  <div className="inline-flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-slate-400" />
                    <span>{selected.hqLocation || '—'}</span>
                  </div>
                  <div className="inline-flex items-center gap-1">
                    <Globe className="w-3.5 h-3.5 text-slate-400" />
                    <span>{selected.website || '—'}</span>
                  </div>
                </div>
                {selected.description && (
                  <p className="text-slate-600 pt-2 border-t border-slate-100 leading-relaxed">
                    {selected.description}
                  </p>
                )}
              </section>

              {/* Private billing & NPWP */}
              <section className="border border-amber-200 bg-amber-50/40 rounded-xl p-4 space-y-2 text-xs">
                <h4 className="font-bold text-slate-900 inline-flex items-center gap-1.5 text-sm">
                  <ShieldCheck className="w-4 h-4 text-amber-700" />
                  Informasi Penagihan &amp; Legal (Privat)
                </h4>
                {selectedBilling ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-slate-700 pt-1">
                    <div>
                      <span className="text-slate-500 block">NPWP</span>
                      <span className="font-mono font-semibold">{selectedBilling.npwp || '—'}</span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Email Penagihan</span>
                      <span className="font-medium text-[#083F70]">
                        {selectedBilling.billingEmail || '—'}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Kontak Utama</span>
                      <span>
                        {selectedBilling.primaryContactName || '—'} (
                        {selectedBilling.primaryContactPhone || '—'})
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block">Email Kontak Utama</span>
                      <span>{selectedBilling.primaryContactEmail || '—'}</span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-slate-500 block">Alamat Perusahaan</span>
                      <span>{selectedBilling.companyAddress || '—'}</span>
                    </div>
                    <div className="sm:col-span-2">
                      <span className="text-slate-500 block">Alamat Penagihan</span>
                      <span>{selectedBilling.billingAddress || 'Sama dengan alamat perusahaan'}</span>
                    </div>
                  </div>
                ) : (
                  <p className="text-slate-500">Data penagihan belum diisi oleh perusahaan.</p>
                )}
              </section>

              {/* Team */}
              <section className="border border-slate-200 rounded-xl p-4 space-y-2.5">
                <h4 className="font-bold text-slate-900 inline-flex items-center gap-1.5 text-sm">
                  <Users className="w-4 h-4 text-[#083F70]" />
                  Tim Rekruter ({selectedMembers.length})
                </h4>
                {selectedMembers.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada anggota tim terdaftar.</p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs">
                    {selectedMembers.map((m) => (
                      <div key={m.id} className="py-2 flex items-center justify-between gap-2">
                        <div>
                          <p className="font-semibold text-slate-900">{m.displayName}</p>
                          <p className="text-slate-500">{m.email}</p>
                        </div>
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-semibold rounded">
                          {m.role}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Posted Jobs */}
              <section className="border border-slate-200 rounded-xl p-4 space-y-2.5">
                <h4 className="font-bold text-slate-900 inline-flex items-center gap-1.5 text-sm">
                  <Briefcase className="w-4 h-4 text-[#083F70]" />
                  Lowongan Kerja Terposting ({selectedJobs.length})
                </h4>
                {selectedJobs.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada lowongan dari perusahaan ini.</p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs">
                    {selectedJobs.map((j) => (
                      <div key={j.id} className="py-2 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-900 truncate">{j.title}</p>
                          <p className="text-slate-500">{j.location}</p>
                        </div>
                        <span className="px-2 py-0.5 bg-sky-50 text-[#083F70] font-semibold rounded">
                          {j.status}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              {/* Invoices */}
              <section className="border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h4 className="font-bold text-slate-900 inline-flex items-center gap-1.5 text-sm">
                    <Receipt className="w-4 h-4 text-[#083F70]" />
                    Faktur &amp; Tagihan ({selectedInvoices.length})
                  </h4>
                  {canWrite && (
                    <button
                      type="button"
                      onClick={openNewInvoice}
                      className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Buat Faktur
                    </button>
                  )}
                </div>
                {selectedInvoices.length === 0 ? (
                  <p className="text-xs text-slate-500">Belum ada faktur untuk perusahaan ini.</p>
                ) : (
                  <div className="divide-y divide-slate-100 text-xs">
                    {selectedInvoices.map((inv) => (
                      <div key={inv.id} className="py-2.5 flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-mono font-bold text-slate-900">{inv.invoiceNumber}</p>
                          <p className="text-slate-500">
                            {inv.description} · Jatuh tempo: {inv.dueDate}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-slate-900 tabular-nums">
                            {formatRupiah(inv.amountIdr)}
                          </span>
                          {canWrite ? (
                            <select
                              value={inv.status}
                              onChange={(e) =>
                                void onSaveInvoice(
                                  {
                                    companyId: inv.companyId,
                                    invoiceNumber: inv.invoiceNumber,
                                    description: inv.description,
                                    dueDate: inv.dueDate,
                                    amountIdr: inv.amountIdr,
                                    status: e.target.value as CompanyInvoiceStatus,
                                  },
                                  inv.id,
                                )
                              }
                              className="px-2 py-1 text-[11px] font-semibold border border-slate-300 rounded bg-white"
                            >
                              <option value="unpaid">Belum Dibayar</option>
                              <option value="paid">Lunas</option>
                              <option value="expired">Kedaluwarsa</option>
                            </select>
                          ) : (
                            <span className="text-[11px] font-semibold">{inv.status}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </aside>
        </div>
      )}

      {/* Create Invoice Modal */}
      {invoiceModalOpen && selected && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setInvoiceModalOpen(false)}
          className="fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-900/55"
        >
          <form
            onSubmit={(e) => void handleSubmitInvoice(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
                <CreditCard className="w-4 h-4 text-[#083F70]" />
                Terbitkan Faktur Baru
              </h3>
              <button
                type="button"
                onClick={() => setInvoiceModalOpen(false)}
                className="p-1 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            {invError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                {invError}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor Faktur *</label>
              <input
                type="text"
                required
                value={invNumber}
                onChange={(e) => setInvNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Deskripsi</label>
              <input
                type="text"
                value={invDesc}
                onChange={(e) => setInvDesc(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nominal (IDR) *</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={invAmount}
                  onChange={(e) => setInvAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Jatuh Tempo *</label>
                <input
                  type="date"
                  required
                  value={invDueDate}
                  onChange={(e) => setInvDueDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Status Awal</label>
              <select
                value={invStatus}
                onChange={(e) => setInvStatus(e.target.value as CompanyInvoiceStatus)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="unpaid">Belum Dibayar</option>
                <option value="paid">Lunas</option>
              </select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setInvoiceModalOpen(false)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingInv}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
              >
                {savingInv ? 'Menyimpan...' : 'Terbitkan Faktur'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
