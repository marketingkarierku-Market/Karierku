import { useMemo, useState, type FormEvent } from 'react';
import {
  Bell,
  Building2,
  CreditCard,
  FileText,
  HelpCircle,
  Mail,
  MapPin,
  MoreVertical,
  Pencil,
  Receipt,
  Search,
  Send,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  validateCompanyBillingInput,
  validateCompanyMemberInput,
  validateStrictEmail,
  type CompanyBillingInput,
  type CompanyBillingRecord,
  type CompanyInvoiceRecord,
  type CompanyMemberInput,
  type CompanyMemberRecord,
  type CompanyRecord,
  type EmployerRole,
} from '../../types/karierku';

function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

// =========================================================================
// 1. PENGATURAN AKUN (Informasi akun + Notifikasi)
// =========================================================================

export function EmployerAccountSettingsView({
  company,
  billing,
  userDisplayName,
  userEmail,
  role,
  canEdit,
  onSaveBilling,
  onSavePersonalName,
  onNavigate,
  onNotify,
}: {
  company: CompanyRecord;
  billing: CompanyBillingRecord | null;
  userDisplayName: string;
  userEmail: string;
  role: EmployerRole;
  canEdit: boolean;
  onSaveBilling: (input: CompanyBillingInput) => Promise<void>;
  onSavePersonalName?: (displayName: string) => Promise<void>;
  onNavigate: (view: string) => void;
  onNotify: (msg: string) => void;
}) {
  const [subTab, setSubTab] = useState<'info' | 'notif'>('info');
  const [editSection, setEditSection] = useState<
    null | 'personal' | 'companyAddress' | 'billingAddress' | 'billingEmail' | 'npwp'
  >(null);
  const [personalName, setPersonalName] = useState(userDisplayName);
  const [formBilling, setFormBilling] = useState<CompanyBillingInput>({
    npwp: billing?.npwp ?? '',
    companyAddress: billing?.companyAddress ?? '',
    billingAddress: billing?.billingAddress ?? '',
    billingEmail: billing?.billingEmail ?? '',
    primaryContactName: billing?.primaryContactName ?? userDisplayName,
    primaryContactEmail: billing?.primaryContactEmail ?? userEmail,
    primaryContactPhone: billing?.primaryContactPhone ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Local notification preferences
  const [notifNewApp, setNotifNewApp] = useState(true);
  const [notifChat, setNotifChat] = useState(true);
  const [notifInvoice, setNotifInvoice] = useState(true);
  const [notifNewsletter, setNotifNewsletter] = useState(false);

  const openEditor = (sec: NonNullable<typeof editSection>) => {
    setError(null);
    setPersonalName(userDisplayName);
    setFormBilling({
      npwp: billing?.npwp ?? '',
      companyAddress: billing?.companyAddress ?? '',
      billingAddress: billing?.billingAddress ?? '',
      billingEmail: billing?.billingEmail ?? '',
      primaryContactName: billing?.primaryContactName ?? userDisplayName,
      primaryContactEmail: billing?.primaryContactEmail ?? userEmail,
      primaryContactPhone: billing?.primaryContactPhone ?? '',
    });
    setEditSection(sec);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (editSection === 'personal') {
        if (personalName.trim().length < 2) {
          setError('Nama tampilan minimal 2 karakter.');
          setSaving(false);
          return;
        }
        if (onSavePersonalName) await onSavePersonalName(personalName.trim());
        onNotify('Informasi pribadi berhasil diperbarui.');
      } else {
        const err = validateCompanyBillingInput(formBilling);
        if (err) {
          setError(err);
          setSaving(false);
          return;
        }
        await onSaveBilling({
          npwp: formBilling.npwp.trim(),
          companyAddress: formBilling.companyAddress.trim(),
          billingAddress: formBilling.billingAddress.trim(),
          billingEmail: formBilling.billingEmail.trim().toLowerCase(),
          primaryContactName: formBilling.primaryContactName.trim(),
          primaryContactEmail: formBilling.primaryContactEmail.trim().toLowerCase(),
          primaryContactPhone: formBilling.primaryContactPhone.trim(),
        });
        onNotify('Informasi perusahaan & penagihan berhasil disimpan (privat).');
      }
      setEditSection(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Pengaturan akun</h1>
      </div>

      <div className="flex items-center gap-6 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setSubTab('info')}
          className={`pb-3 text-sm font-semibold border-b-2 inline-flex items-center gap-2 cursor-pointer ${
            subTab === 'info'
              ? 'border-[#083F70] text-[#083F70]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Users className="w-4 h-4" />
          Informasi akun
        </button>
        <button
          type="button"
          onClick={() => setSubTab('notif')}
          className={`pb-3 text-sm font-semibold border-b-2 inline-flex items-center gap-2 cursor-pointer ${
            subTab === 'notif'
              ? 'border-[#083F70] text-[#083F70]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          <Bell className="w-4 h-4" />
          Notifikasi
        </button>
      </div>

      {subTab === 'info' ? (
        <div className="space-y-8">
          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Informasi pribadi</h2>
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-start justify-between gap-4">
              <div className="space-y-1 text-sm">
                <p className="font-bold text-slate-900">{userDisplayName}</p>
                <p className="text-slate-600">{userEmail}</p>
                <div className="pt-2">
                  <p className="font-semibold text-slate-800">Perizinan</p>
                  <p className="text-xs text-slate-600 mt-0.5">
                    {role === 'admin'
                      ? 'Anda memiliki akun administrator perusahaan.'
                      : role === 'recruiter'
                        ? 'Anda memiliki akses rekruter perusahaan.'
                        : 'Anda memiliki akses hanya-baca (viewer).'}
                  </p>
                </div>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => openEditor('personal')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#083F70] border border-[#083F70]/40 rounded-lg hover:bg-slate-50 cursor-pointer shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Ubah
                </button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Informasi perusahaan</h2>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3 text-sm">
              <div>
                <p className="font-semibold text-slate-800">Nama perusahaan</p>
                <p className="text-slate-700 mt-0.5">{company.name}</p>
              </div>
              <div>
                <p className="font-semibold text-slate-800">Nomor pendaftaran</p>
                <p className="text-slate-700 font-mono tabular-nums mt-0.5">
                  {company.regNumber || 'Belum diisi'}
                </p>
              </div>
              <div>
                <p className="font-semibold text-slate-800">Akun Karierku Perusahaan</p>
                <p className="text-slate-700 font-mono tabular-nums mt-0.5">
                  {company.accountCode}
                </p>
              </div>
              <p className="text-xs text-slate-500 pt-1">
                Untuk mengubah nama resmi perusahaan, silakan{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('contact')}
                  className="underline font-medium text-[#083F70] cursor-pointer"
                >
                  Hubungi kami
                </button>
                .
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-1.5 text-sm">
              <p className="font-semibold text-slate-800">Kontak Utama</p>
              <p className="text-slate-700">{billing?.primaryContactName || userDisplayName}</p>
              <p className="text-[#083F70] underline font-medium">
                {billing?.primaryContactEmail || userEmail}
              </p>
              <p className="text-slate-600">
                Telepon: {billing?.primaryContactPhone || 'Belum diisi'}
              </p>
              <p className="text-xs text-slate-500 pt-1">
                Untuk mengelola kontak utama akun Anda, buka{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('team')}
                  className="underline font-semibold text-[#083F70] cursor-pointer"
                >
                  Tim Anda
                </button>
                . Hanya admin yang dapat menjadi kontak utama.
              </p>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-start justify-between gap-4 text-sm">
              <div>
                <p className="font-semibold text-slate-800">Alamat perusahaan</p>
                <p className="text-slate-700 mt-1 whitespace-pre-line">
                  {billing?.companyAddress || 'Alamat perusahaan belum dilengkapi.'}
                </p>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => openEditor('companyAddress')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#083F70] border border-[#083F70]/40 rounded-lg hover:bg-slate-50 cursor-pointer shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Ubah
                </button>
              )}
            </div>
          </div>

          <div className="space-y-3">
            <h2 className="text-lg font-bold text-slate-900">Informasi penagihan</h2>
            <p className="text-xs text-slate-500">
              Data penagihan &amp; NPWP bersifat privat dan hanya dapat dilihat oleh administrator
              perusahaan Anda serta Super Admin Karierku.
            </p>

            <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-start justify-between gap-4 text-sm">
              <div>
                <p className="font-semibold text-slate-800">Nomor Pokok Wajib Pajak (NPWP)</p>
                <p className="text-slate-700 font-mono tabular-nums mt-1">
                  {billing?.npwp || 'Belum diisi'}
                </p>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => openEditor('npwp')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#083F70] border border-[#083F70]/40 rounded-lg hover:bg-slate-50 cursor-pointer shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Ubah
                </button>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-start justify-between gap-4 text-sm">
              <div>
                <p className="font-semibold text-slate-800">Alamat penagihan</p>
                <p className="text-slate-700 mt-1 whitespace-pre-line">
                  {billing?.billingAddress || 'Sama dengan alamat perusahaan'}
                </p>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => openEditor('billingAddress')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#083F70] border border-[#083F70]/40 rounded-lg hover:bg-slate-50 cursor-pointer shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Ubah
                </button>
              )}
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-5 flex items-start justify-between gap-4 text-sm">
              <div>
                <p className="font-semibold text-slate-800">Email penagihan</p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Semua invoice Karierku Perusahaan akan dikirimkan ke email penagihan Anda.
                </p>
                <p className="text-[#083F70] underline font-medium mt-1.5">
                  {billing?.billingEmail || userEmail}
                </p>
              </div>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => openEditor('billingEmail')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#083F70] border border-[#083F70]/40 rounded-lg hover:bg-slate-50 cursor-pointer shrink-0"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Ubah
                </button>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-100">
          {[
            {
              label: 'Pelamar baru masuk',
              desc: 'Terima notifikasi setiap ada CV pelamar baru yang masuk ke lowongan aktif perusahaan.',
              checked: notifNewApp,
              set: setNotifNewApp,
            },
            {
              label: 'Balasan chat dari kandidat',
              desc: 'Tampilkan lonceng notifikasi real-time untuk pesan baru dari pelamar.',
              checked: notifChat,
              set: setNotifChat,
            },
            {
              label: 'Pengingat faktur & tagihan',
              desc: 'Informasi terbitnya faktur iklan lowongan dan pengingat tanggal jatuh tempo.',
              checked: notifInvoice,
              set: setNotifInvoice,
            },
            {
              label: 'Wawasan pasar & promo Karierku',
              desc: 'Pembaruan bulanan mengenai tren gaji, webinar, dan diskon bundling iklan.',
              checked: notifNewsletter,
              set: setNotifNewsletter,
            },
          ].map((item) => (
            <label key={item.label} className="p-5 flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm font-semibold text-slate-900">{item.label}</p>
                <p className="text-xs text-slate-600 mt-0.5">{item.desc}</p>
              </div>
              <input
                type="checkbox"
                checked={item.checked}
                onChange={(e) => {
                  item.set(e.target.checked);
                  onNotify('Preferensi notifikasi diperbarui.');
                }}
                className="w-5 h-5 accent-[#083F70] shrink-0"
              />
            </label>
          ))}
        </div>
      )}

      {editSection && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55"
          onClick={() => setEditSection(null)}
        >
          <form
            onSubmit={(e) => void handleSave(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">Perbarui Informasi</h3>
              <button type="button" onClick={() => setEditSection(null)} className="p-1 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {error && <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">{error}</div>}

            {editSection === 'personal' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Tampilan</label>
                <input
                  type="text"
                  required
                  value={personalName}
                  onChange={(e) => setPersonalName(e.target.value)}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            )}
            {editSection === 'companyAddress' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat Lengkap Perusahaan</label>
                <textarea
                  rows={3}
                  value={formBilling.companyAddress}
                  onChange={(e) => setFormBilling((p) => ({ ...p, companyAddress: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            )}
            {editSection === 'npwp' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor Pokok Wajib Pajak (NPWP)</label>
                <input
                  type="text"
                  value={formBilling.npwp}
                  onChange={(e) => setFormBilling((p) => ({ ...p, npwp: e.target.value }))}
                  placeholder="Contoh: 414407973414000"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg"
                />
              </div>
            )}
            {editSection === 'billingAddress' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Alamat Penagihan</label>
                <textarea
                  rows={3}
                  placeholder="Kosongkan jika sama dengan alamat perusahaan"
                  value={formBilling.billingAddress}
                  onChange={(e) => setFormBilling((p) => ({ ...p, billingAddress: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            )}
            {editSection === 'billingEmail' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email Penagihan Resmi</label>
                <input
                  type="email"
                  required
                  value={formBilling.billingEmail}
                  onChange={(e) => setFormBilling((p) => ({ ...p, billingEmail: e.target.value }))}
                  placeholder="finance@perusahaan.co.id"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditSection(null)} className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer">
                Batal
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer">
                {saving ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// =========================================================================
// 2. TIM ANDA (Anggota tim + permission pills)
// =========================================================================

export function EmployerTeamView({
  members,
  canManage,
  onSaveMember,
  onDeleteMember,
}: {
  members: CompanyMemberRecord[];
  canManage: boolean;
  onSaveMember: (input: CompanyMemberInput, existingId?: string) => Promise<void>;
  onDeleteMember: (id: string) => Promise<void>;
}) {
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CompanyMemberRecord | null>(null);
  const [form, setForm] = useState<CompanyMemberInput>({
    email: '',
    displayName: '',
    role: 'recruiter',
    isPrimaryContact: false,
    canPostJobs: true,
    canAccessAllJobs: true,
    canViewReports: true,
    canTalentSearch: true,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) => m.displayName.toLowerCase().includes(q) || m.email.toLowerCase().includes(q),
    );
  }, [members, search]);

  const openAdd = () => {
    setEditing(null);
    setError(null);
    setForm({
      email: '',
      displayName: '',
      role: 'recruiter',
      isPrimaryContact: false,
      canPostJobs: true,
      canAccessAllJobs: true,
      canViewReports: true,
      canTalentSearch: true,
    });
    setModalOpen(true);
  };

  const openEdit = (m: CompanyMemberRecord) => {
    setEditing(m);
    setError(null);
    setForm({
      email: m.email,
      displayName: m.displayName,
      role: m.role,
      isPrimaryContact: m.isPrimaryContact,
      canPostJobs: m.canPostJobs,
      canAccessAllJobs: m.canAccessAllJobs,
      canViewReports: m.canViewReports,
      canTalentSearch: m.canTalentSearch,
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const err = validateCompanyMemberInput(form);
    if (err) {
      setError(err);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSaveMember(
        { ...form, email: form.email.trim().toLowerCase(), displayName: form.displayName.trim() },
        editing?.id,
      );
      setModalOpen(false);
    } catch (saveErr) {
      setError(saveErr instanceof Error ? saveErr.message : 'Gagal menyimpan anggota tim.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Tim Anda</h1>
        <p className="text-sm text-slate-600 mt-0.5 tabular-nums">{members.length} anggota tim</p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama atau email"
            className="w-full h-10 pl-9 pr-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
          />
        </div>
        {canManage && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer whitespace-nowrap"
          >
            <UserPlus className="w-4 h-4" />
            Tambah anggota tim
          </button>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 text-xs font-bold text-slate-700 bg-slate-50/70">
              <th className="py-3.5 px-5">Anggota tim</th>
              <th className="py-3.5 px-5">Izin</th>
              <th className="py-3.5 px-5 text-right">Tindakan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {filtered.map((m) => (
              <tr key={m.id} className="hover:bg-slate-50/50">
                <td className="py-4 px-5 align-top">
                  <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                    <span className="px-2 py-0.5 text-[11px] font-semibold bg-sky-50 text-[#083F70] rounded">
                      {m.role === 'admin' ? 'Admin' : m.role === 'recruiter' ? 'Rekruter' : 'Viewer'}
                    </span>
                    {m.isPrimaryContact && (
                      <span className="px-2 py-0.5 text-[11px] font-semibold bg-amber-50 text-amber-800 rounded">
                        Kontak utama
                      </span>
                    )}
                    {m.status === 'invited' && (
                      <span className="px-2 py-0.5 text-[11px] font-semibold bg-slate-100 text-slate-600 rounded">
                        Diundang
                      </span>
                    )}
                  </div>
                  <p className="font-semibold text-slate-900 underline">{m.displayName}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{m.email}</p>
                </td>
                <td className="py-4 px-5 align-top">
                  <div className="flex flex-wrap gap-1.5">
                    {m.canPostJobs && (
                      <span className="px-2.5 py-1 text-[11px] font-medium bg-slate-100 text-slate-700 rounded-md">
                        Pasang lowongan kerja
                      </span>
                    )}
                    {m.canAccessAllJobs && (
                      <span className="px-2.5 py-1 text-[11px] font-medium bg-slate-100 text-slate-700 rounded-md">
                        Akses ke semua lowongan kerja
                      </span>
                    )}
                    {m.canViewReports && (
                      <span className="px-2.5 py-1 text-[11px] font-medium bg-slate-100 text-slate-700 rounded-md">
                        Laporan manajer
                      </span>
                    )}
                    {m.canTalentSearch && (
                      <span className="px-2.5 py-1 text-[11px] font-medium bg-slate-100 text-slate-700 rounded-md">
                        Talent Search
                      </span>
                    )}
                  </div>
                </td>
                <td className="py-4 px-5 align-top text-right whitespace-nowrap">
                  {canManage ? (
                    <div className="inline-flex items-center gap-1">
                      {!m.isPrimaryContact && (
                        <button
                          type="button"
                          onClick={() => void onDeleteMember(m.id)}
                          aria-label={`Hapus ${m.displayName}`}
                          className="p-2 text-slate-500 hover:text-red-600 rounded-lg hover:bg-slate-100 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(m)}
                        aria-label={`Ubah ${m.displayName}`}
                        className="p-2 text-slate-600 hover:text-[#083F70] rounded-lg hover:bg-slate-100 cursor-pointer"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(m)}
                        aria-label="Opsi"
                        className="p-2 text-slate-400 hover:text-slate-700 rounded-lg hover:bg-slate-100 cursor-pointer"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <span className="text-xs text-slate-400">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55"
          onClick={() => setModalOpen(false)}
        >
          <form
            onSubmit={(e) => void handleSubmit(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editing ? 'Ubah Anggota Tim' : 'Tambah Anggota Tim'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {error && <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">{error}</div>}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap *</label>
              <input
                type="text"
                required
                value={form.displayName}
                onChange={(e) => setForm((p) => ({ ...p, displayName: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Email Kerja *</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))}
                placeholder="rekruter@perusahaan.co.id"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Peran</label>
              <select
                value={form.role}
                onChange={(e) => setForm((p) => ({ ...p, role: e.target.value as EmployerRole }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                <option value="admin">Admin</option>
                <option value="recruiter">Rekruter</option>
                <option value="viewer">Viewer (Hanya baca)</option>
              </select>
            </div>
            <div className="space-y-2 pt-1">
              <p className="text-xs font-semibold text-slate-700">Izin Modul</p>
              {[
                { key: 'canPostJobs' as const, label: 'Pasang lowongan kerja' },
                { key: 'canAccessAllJobs' as const, label: 'Akses ke semua lowongan kerja' },
                { key: 'canViewReports' as const, label: 'Laporan manajer' },
                { key: 'canTalentSearch' as const, label: 'Talent Search' },
              ].map((perm) => (
                <label key={perm.key} className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form[perm.key]}
                    onChange={(e) => setForm((p) => ({ ...p, [perm.key]: e.target.checked }))}
                    className="accent-[#083F70]"
                  />
                  {perm.label}
                </label>
              ))}
            </div>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer">
                Batal
              </button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer">
                {saving ? 'Menyimpan...' : 'Simpan Anggota'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// =========================================================================
// 3. FAKTUR TAGIHAN & RIWAYAT FAKTUR
// =========================================================================

export function EmployerInvoicesView({
  mode,
  invoices,
  onNavigate,
}: {
  mode: 'unpaid' | 'history';
  invoices: CompanyInvoiceRecord[];
  onNavigate: (view: string) => void;
}) {
  const rows =
    mode === 'unpaid'
      ? invoices.filter((i) => i.status === 'unpaid')
      : invoices;

  return (
    <div className="max-w-4xl space-y-6">
      <div className="flex items-center gap-2.5">
        {mode === 'unpaid' ? (
          <CreditCard className="w-6 h-6 text-[#083F70]" />
        ) : (
          <Receipt className="w-6 h-6 text-[#083F70]" />
        )}
        <h1 className="text-2xl font-bold text-slate-900">
          {mode === 'unpaid' ? 'Faktur tagihan' : 'Riwayat faktur'}
        </h1>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-300 text-xs font-bold text-slate-800">
              <th className="py-4 px-5">Faktur</th>
              <th className="py-4 px-5">Tanggal jatuh tempo</th>
              {mode === 'history' && <th className="py-4 px-5">Status</th>}
              <th className="py-4 px-5 text-right">Jumlah tagihan</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {rows.length === 0 ? (
              <tr>
                <td colSpan={mode === 'history' ? 4 : 3} className="py-12 px-5 text-center text-sm text-slate-500">
                  {mode === 'unpaid'
                    ? 'Akun ini sudah diperbarui. Tidak ada faktur tagihan.'
                    : 'Belum ada riwayat faktur untuk akun perusahaan ini.'}
                </td>
              </tr>
            ) : (
              rows.map((inv) => (
                <tr key={inv.id} className="hover:bg-slate-50/50">
                  <td className="py-4 px-5">
                    <p className="font-mono font-semibold text-slate-900">{inv.invoiceNumber}</p>
                    <p className="text-xs text-slate-500 mt-0.5">{inv.description}</p>
                  </td>
                  <td className="py-4 px-5 tabular-nums text-slate-700">{inv.dueDate}</td>
                  {mode === 'history' && (
                    <td className="py-4 px-5">
                      <span
                        className={`text-xs font-semibold ${
                          inv.status === 'paid'
                            ? 'text-emerald-700'
                            : inv.status === 'expired'
                              ? 'text-red-700'
                              : 'text-amber-700'
                        }`}
                      >
                        {inv.status === 'paid' ? 'Lunas' : inv.status === 'expired' ? 'Kedaluwarsa' : 'Belum Dibayar'}
                      </span>
                    </td>
                  )}
                  <td className="py-4 px-5 text-right font-mono font-semibold tabular-nums text-slate-900">
                    {formatRupiah(inv.amountIdr)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="text-xs text-slate-600 space-y-1.5">
        <p>Beberapa faktur dan pembayaran mungkin ditampilkan setelah 1 hari kerja.</p>
        <p>
          Tidak dapat menemukan yang Anda cari?{' '}
          <button
            type="button"
            onClick={() => onNavigate('contact')}
            className="underline font-semibold text-[#083F70] cursor-pointer"
          >
            Hubungi kami
          </button>{' '}
          kapan saja.
        </p>
      </div>
    </div>
  );
}

// =========================================================================
// 4. PENCARIAN HARGA IKLAN LOWONGAN
// =========================================================================

export function EmployerAdPricingView({ onNavigateProducts }: { onNavigateProducts: () => void }) {
  const [roleTitle, setRoleTitle] = useState('');
  const [location, setLocation] = useState('');
  const [result, setResult] = useState<null | { basic: number; branded: number; priority: number }>(null);

  const handleCheck = (e: FormEvent) => {
    e.preventDefault();
    const isSenior = /manager|head|director|lead|senior|vp|chief/i.test(roleTitle);
    const isMetro = /jakarta|surabaya|bandung|tangerang|bekasi|depok|bogor|medan|bali/i.test(location);
    const base = 350000 + (isSenior ? 200000 : 0) + (isMetro ? 100000 : 0);
    setResult({
      basic: base,
      branded: base + 250000,
      priority: base + 650000,
    });
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Periksa harga untuk iklan Anda</h1>
        <p className="text-sm text-slate-600 mt-1">
          Harga iklan dapat bervariasi bergantung pada detail lowongan yang diiklankan dan dapat
          berubah dari waktu ke waktu. Untuk informasi selengkapnya tentang jenis dan fitur iklan,
          kunjungi halaman{' '}
          <button
            type="button"
            onClick={onNavigateProducts}
            className="underline font-semibold text-[#083F70] cursor-pointer"
          >
            Produk
          </button>{' '}
          kami.
        </p>
      </div>

      <form onSubmit={handleCheck} className="space-y-4">
        <div>
          <label htmlFor="price-role" className="block text-sm font-semibold text-slate-800 mb-1.5">
            Nama lowongan pekerjaan
          </label>
          <input
            id="price-role"
            type="text"
            required
            value={roleTitle}
            onChange={(e) => setRoleTitle(e.target.value)}
            placeholder="Contoh: HR Manager, Staff Admin, Software Engineer"
            className="w-full h-11 px-3.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
          />
          <p className="text-xs text-slate-500 mt-1">Masukan nama lowongan pekerjaan</p>
        </div>

        <div>
          <label htmlFor="price-loc" className="block text-sm font-semibold text-slate-800 mb-1.5">
            Lokasi <span className="font-normal text-slate-500">(nama daerah atau kode pos)</span>
          </label>
          <div className="relative">
            <MapPin className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              id="price-loc"
              type="text"
              required
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Contoh: Jakarta Selatan, Bekasi, Remote"
              className="w-full h-11 pl-10 pr-3.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
            />
          </div>
        </div>

        <button
          type="submit"
          className="px-5 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer"
        >
          Periksa harga
        </button>
      </form>

      {result && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          {[
            { name: 'Iklan Dasar (Lite)', price: result.basic, desc: 'Tayang 30 hari di Job Portal + ATS terintegrasi.' },
            { name: 'Iklan Branded', price: result.branded, desc: 'Tambahan logo perusahaan, sorotan posisi & banner.' },
            { name: 'Iklan Prioritas', price: result.priority, desc: 'Posisi teratas pencarian + distribusi jaringan Karierku.' },
          ].map((tier) => (
            <div key={tier.name} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
              <p className="text-xs font-bold text-[#083F70]">{tier.name}</p>
              <p className="text-lg font-mono font-bold text-slate-900 tabular-nums">
                {formatRupiah(tier.price)}
              </p>
              <p className="text-xs text-slate-600">{tier.desc}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// =========================================================================
// 5. HUBUNGI KAMI & PENGATURAN APLIKASI
// =========================================================================

export function EmployerSupportView({
  companyName,
  defaultName,
  defaultEmail,
  onSubmitInquiry,
}: {
  companyName: string;
  defaultName: string;
  defaultEmail: string;
  onSubmitInquiry: (input: {
    fullName: string;
    organization: string;
    email: string;
    phone: string;
    message: string;
  }) => Promise<void>;
}) {
  const [name, setName] = useState(defaultName);
  const [email, setEmail] = useState(defaultEmail);
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    const emailErr = validateStrictEmail(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    if (message.trim().length < 10) {
      setError('Mohon jelaskan pertanyaan Anda minimal 10 karakter.');
      return;
    }
    setSending(true);
    try {
      await onSubmitInquiry({
        fullName: name.trim(),
        organization: companyName,
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        message: message.trim(),
      });
      setSent(true);
      setMessage('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim pesan.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 inline-flex items-center gap-2">
          <HelpCircle className="w-6 h-6 text-[#083F70]" />
          Hubungi kami
        </h1>
        <p className="text-sm text-slate-600 mt-1">
          Tim dukungan Karierku siap membantu perubahan nama resmi perusahaan, faktur tagihan,
          bundling iklan, maupun konsultasi rekrutmen.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6">
        {sent ? (
          <div className="py-6 text-center space-y-2">
            <Mail className="w-8 h-8 text-emerald-600 mx-auto" />
            <p className="text-sm font-bold text-slate-900">Pesan Berhasil Terkirim ke Tim Karierku</p>
            <p className="text-xs text-slate-600">Kami akan menindaklanjuti melalui email {email}.</p>
            <button
              type="button"
              onClick={() => setSent(false)}
              className="mt-2 px-4 py-2 text-xs font-semibold text-[#083F70] border border-slate-300 rounded-lg cursor-pointer"
            >
              Kirim Pesan Lain
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            {error && <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">{error}</div>}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Kontak *</label>
                <input type="text" required value={name} onChange={(e) => setName(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Email *</label>
                <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor WhatsApp</label>
              <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0812xxxxxxxx" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Pesan / Kebutuhan *</label>
              <textarea rows={4} required value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Ceritakan kebutuhan rekrutmen, perubahan data legal, atau pertanyaan tagihan..." className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <button type="submit" disabled={sending} className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer">
              <Send className="w-4 h-4" />
              {sending ? 'Mengirim...' : 'Kirim Pesan'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function EmployerAppSettingsView({
  company,
  onNotify,
}: {
  company: CompanyRecord;
  onNotify: (msg: string) => void;
}) {
  const [timezone, setTimezone] = useState('Asia/Jakarta');
  const [autoReplyTemplate, setAutoReplyTemplate] = useState(
    'Terima kasih telah melamar. Tim rekrutmen kami sedang meninjau profil Anda.',
  );

  return (
    <div className="max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Pengaturan Aplikasi</h1>
        <p className="text-sm text-slate-600 mt-1">
          Preferensi operasional portal Karierku Perusahaan untuk <strong>{company.name}</strong>.
        </p>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Zona Waktu Portal</label>
          <select value={timezone} onChange={(e) => setTimezone(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white">
            <option value="Asia/Jakarta">WIB (Asia/Jakarta)</option>
            <option value="Asia/Makassar">WITA (Asia/Makassar)</option>
            <option value="Asia/Jayapura">WIT (Asia/Jayapura)</option>
          </select>
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Template Pesan Konfirmasi Lamaran</label>
          <textarea rows={3} value={autoReplyTemplate} onChange={(e) => setAutoReplyTemplate(e.target.value)} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
        </div>
        <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5">
            <Building2 className="w-3.5 h-3.5" />
            Kode Akun: <strong className="font-mono text-slate-800">{company.accountCode}</strong>
          </span>
          <button
            type="button"
            onClick={() => onNotify('Pengaturan aplikasi perusahaan disimpan.')}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer"
          >
            Simpan Preferensi
          </button>
        </div>
        <p className="text-[11px] text-slate-400 inline-flex items-center gap-1">
          <FileText className="w-3 h-3" /> Perubahan diterapkan pada tampilan browser Anda.
        </p>
      </div>
    </div>
  );
}
