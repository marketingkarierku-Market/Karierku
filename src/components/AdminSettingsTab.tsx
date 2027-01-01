import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  Briefcase,
  Database,
  Save,
  Search,
  Settings,
  ShieldAlert,
  Users,
} from 'lucide-react';
import {
  formatTimestampId,
  type AppSettingsRecord,
  type AppTimezone,
  type CandidateProfileRecord,
  type CompanyMemberRecord,
  type CompanyRecord,
  type EmployerUserRecord,
} from '../types/karierku';

interface AdminSettingsTabProps {
  settings: AppSettingsRecord;
  canManageSettings: boolean;
  companies?: CompanyRecord[];
  employerUsers?: EmployerUserRecord[];
  companyMembers?: CompanyMemberRecord[];
  candidateProfiles?: CandidateProfileRecord[];
  onSaveSettings: (data: Omit<AppSettingsRecord, 'updatedAt'>) => Promise<void>;
  onOpenTalentPool?: () => void;
}

type SettingsSubTab = 'app' | 'company_users' | 'candidates_db';

export function AdminSettingsTab({
  settings,
  canManageSettings,
  companies = [],
  employerUsers = [],
  companyMembers = [],
  candidateProfiles = [],
  onSaveSettings,
  onOpenTalentPool,
}: AdminSettingsTabProps) {
  const [subTab, setSubTab] = useState<SettingsSubTab>('app');
  const [form, setForm] = useState<Omit<AppSettingsRecord, 'updatedAt'>>({
    appName: settings.appName,
    appUrl: settings.appUrl,
    timezone: settings.timezone,
    defaultWhatsapp: settings.defaultWhatsapp,
    defaultEmail: settings.defaultEmail,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [empSearch, setEmpSearch] = useState('');
  const [candSearch, setCandSearch] = useState('');
  const [visFilter, setVisFilter] = useState<'all' | 'public' | 'private'>('all');

  useEffect(() => {
    setForm({
      appName: settings.appName,
      appUrl: settings.appUrl,
      timezone: settings.timezone,
      defaultWhatsapp: settings.defaultWhatsapp,
      defaultEmail: settings.defaultEmail,
    });
  }, [settings]);

  const companyNameMap = useMemo(
    () => new Map(companies.map((c) => [c.id, c])),
    [companies],
  );

  const filteredEmployerUsers = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    return employerUsers.filter((eu) => {
      if (!q) return true;
      const compName = (companyNameMap.get(eu.companyId)?.name || '').toLowerCase();
      return (
        eu.displayName.toLowerCase().includes(q) ||
        eu.email.toLowerCase().includes(q) ||
        eu.role.toLowerCase().includes(q) ||
        compName.includes(q)
      );
    });
  }, [employerUsers, empSearch, companyNameMap]);

  const filteredCandidates = useMemo(() => {
    const q = candSearch.trim().toLowerCase();
    return candidateProfiles.filter((cp) => {
      if (visFilter === 'public' && cp.visibility !== 'public') return false;
      if (visFilter === 'private' && cp.visibility === 'public') return false;
      if (!q) return true;
      return (
        cp.fullName.toLowerCase().includes(q) ||
        cp.email.toLowerCase().includes(q) ||
        (cp.city || '').toLowerCase().includes(q) ||
        (cp.headline || '').toLowerCase().includes(q)
      );
    });
  }, [candidateProfiles, candSearch, visFilter]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canManageSettings) return;
    if (form.appName.trim().length < 2) {
      setError('Nama aplikasi minimal 2 karakter.');
      return;
    }
    if (form.appUrl.trim() && !form.appUrl.trim().startsWith('https://')) {
      setError('URL aplikasi harus kosong atau diawali https://.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await onSaveSettings({
        appName: form.appName.trim(),
        appUrl: form.appUrl.trim(),
        timezone: form.timezone,
        defaultWhatsapp: form.defaultWhatsapp.trim(),
        defaultEmail: form.defaultEmail.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">
          Pengaturan Aplikasi &amp; Database Ekosistem
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Konfigurasi portal publik Karierku, pantau total akses pengguna aktif seluruh Perusahaan,
          dan lihat seluruh database pelamar yang terdaftar di website.
        </p>
      </div>

      {/* Sub-navigation tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {[
          { id: 'app' as const, label: 'Konfigurasi Aplikasi', icon: Settings },
          {
            id: 'company_users' as const,
            label: `Akses Pengguna Perusahaan (${employerUsers.length})`,
            icon: Briefcase,
          },
          {
            id: 'candidates_db' as const,
            label: `Database Pelamar Website (${candidateProfiles.length})`,
            icon: Database,
          },
        ].map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                active
                  ? 'bg-[#083F70] text-white'
                  : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {subTab === 'app' && (
        <div className="space-y-6 max-w-3xl">
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
          >
            {error && (
              <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="set-name" className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Aplikasi *
                </label>
                <input
                  id="set-name"
                  type="text"
                  required
                  disabled={!canManageSettings}
                  value={form.appName}
                  onChange={(e) => setForm((p) => ({ ...p, appName: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
                />
              </div>

              <div>
                <label htmlFor="set-tz" className="block text-xs font-semibold text-slate-700 mb-1">
                  Zona Waktu
                </label>
                <select
                  id="set-tz"
                  disabled={!canManageSettings}
                  value={form.timezone}
                  onChange={(e) => setForm((p) => ({ ...p, timezone: e.target.value as AppTimezone }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-100"
                >
                  <option value="Asia/Jakarta">WIB — Asia/Jakarta</option>
                  <option value="Asia/Makassar">WITA — Asia/Makassar</option>
                  <option value="Asia/Jayapura">WIT — Asia/Jayapura</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="set-url" className="block text-xs font-semibold text-slate-700 mb-1">
                URL Website Publik (HTTPS)
              </label>
              <input
                id="set-url"
                type="url"
                disabled={!canManageSettings}
                placeholder="https://karierku.id"
                value={form.appUrl}
                onChange={(e) => setForm((p) => ({ ...p, appUrl: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="set-wa" className="block text-xs font-semibold text-slate-700 mb-1">
                  WhatsApp Rekrutmen Default
                </label>
                <input
                  id="set-wa"
                  type="text"
                  disabled={!canManageSettings}
                  placeholder="081235804004"
                  value={form.defaultWhatsapp}
                  onChange={(e) => setForm((p) => ({ ...p, defaultWhatsapp: e.target.value }))}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-100"
                />
              </div>
              <div>
                <label htmlFor="set-email" className="block text-xs font-semibold text-slate-700 mb-1">
                  Email Rekrutmen Default
                </label>
                <input
                  id="set-email"
                  type="email"
                  disabled={!canManageSettings}
                  placeholder="hr@karierku.id"
                  value={form.defaultEmail}
                  onChange={(e) => setForm((p) => ({ ...p, defaultEmail: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-100"
                />
              </div>
            </div>

            {canManageSettings ? (
              <div className="pt-3 border-t border-slate-100 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Menyimpan...' : 'Simpan Pengaturan'}
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-500 pt-2 border-t border-slate-100">
                Hanya <strong>Super Admin</strong> yang dapat memperbarui pengaturan global portal.
              </p>
            )}
          </form>

          <div className="bg-slate-50 border border-slate-200 rounded-xl p-5 flex items-start gap-3">
            <ShieldAlert className="w-5 h-5 text-[#083F70] shrink-0 mt-0.5" />
            <div className="text-xs text-slate-700 leading-relaxed space-y-1.5">
              <p className="font-bold text-slate-900">
                Catatan Keamanan Integrasi Server (Email SMTP, Zoom OAuth &amp; WhatsApp API)
              </p>
              <p>
                Demi menjaga keamanan kredensial, kata sandi SMTP, Zoom Client Secret, dan token
                WhatsApp Gateway <strong>tidak disimpan di browser atau Firestore publik</strong>.
                Pengaturan tersebut sebaiknya dipasang sebagai variabel lingkungan rahasia (secret env)
                di backend server saat fitur pengiriman otomatis diaktifkan.
              </p>
            </div>
          </div>
        </div>
      )}

      {subTab === 'company_users' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Total Akun Login Perusahaan</p>
              <p className="text-2xl font-bold font-mono text-[#083F70] mt-1">{employerUsers.length}</p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Admin Perusahaan</p>
              <p className="text-2xl font-bold font-mono text-slate-900 mt-1">
                {employerUsers.filter((e) => e.role === 'admin').length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Rekruter Perusahaan</p>
              <p className="text-2xl font-bold font-mono text-slate-900 mt-1">
                {employerUsers.filter((e) => e.role === 'recruiter').length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Total Anggota Tim</p>
              <p className="text-2xl font-bold font-mono text-emerald-700 mt-1">{companyMembers.length}</p>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4">
            <div className="relative max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={empSearch}
                onChange={(e) => setEmpSearch(e.target.value)}
                placeholder="Cari nama, email, peran, atau nama perusahaan..."
                className="w-full h-9 pl-9 pr-3 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-700">
                  <th className="py-3 px-4">Nama Pengguna</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Perusahaan</th>
                  <th className="py-3 px-4">Status Perusahaan</th>
                  <th className="py-3 px-4">Peran</th>
                  <th className="py-3 px-4">Terdaftar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredEmployerUsers.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-slate-500">
                      Belum ada pengguna perusahaan ditemukan.
                    </td>
                  </tr>
                ) : (
                  filteredEmployerUsers.map((eu) => {
                    const comp = companyNameMap.get(eu.companyId);
                    return (
                      <tr key={eu.uid} className="hover:bg-slate-50/60">
                        <td className="py-3 px-4 font-semibold text-slate-900">{eu.displayName}</td>
                        <td className="py-3 px-4 text-slate-600">{eu.email}</td>
                        <td className="py-3 px-4 font-medium text-[#083F70]">
                          {comp?.name || eu.companyId}
                        </td>
                        <td className="py-3 px-4">
                          <span
                            className={`px-2 py-0.5 rounded font-semibold ${
                              comp?.status === 'active'
                                ? 'bg-emerald-50 text-emerald-700'
                                : comp?.status === 'pending'
                                  ? 'bg-amber-50 text-amber-800'
                                  : 'bg-red-50 text-red-700'
                            }`}
                          >
                            {comp?.status === 'active'
                              ? 'Aktif'
                              : comp?.status === 'pending'
                                ? 'Menunggu Verifikasi'
                                : comp?.status || '—'}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-700 font-semibold rounded">
                            {eu.role}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-slate-500">{formatTimestampId(eu.createdAt)}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {subTab === 'candidates_db' && (
        <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Total Pelamar Terdaftar</p>
              <p className="text-2xl font-bold font-mono text-[#083F70] mt-1">
                {candidateProfiles.length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4">
              <p className="text-xs text-slate-500">Profil Publik (Terbuka)</p>
              <p className="text-2xl font-bold font-mono text-emerald-700 mt-1">
                {candidateProfiles.filter((c) => c.visibility === 'public').length}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-xl p-4 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs text-slate-500">Profil Privat</p>
                <p className="text-2xl font-bold font-mono text-slate-700 mt-1">
                  {candidateProfiles.filter((c) => c.visibility !== 'public').length}
                </p>
              </div>
              {onOpenTalentPool && (
                <button
                  type="button"
                  onClick={onOpenTalentPool}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold bg-[#083F70] text-white rounded-lg cursor-pointer"
                >
                  <Users className="w-3.5 h-3.5" />
                  Buka Talent Pool
                </button>
              )}
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={candSearch}
                onChange={(e) => setCandSearch(e.target.value)}
                placeholder="Cari nama pelamar, email, kota, atau headline..."
                className="w-full h-9 pl-9 pr-3 text-xs border border-slate-300 rounded-lg"
              />
            </div>
            <select
              value={visFilter}
              onChange={(e) => setVisFilter(e.target.value as 'all' | 'public' | 'private')}
              className="h-9 px-3 text-xs border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Semua Visibilitas</option>
              <option value="public">Publik (Open to Work)</option>
              <option value="private">Privat</option>
            </select>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-bold text-slate-700">
                  <th className="py-3 px-4">Nama Lengkap</th>
                  <th className="py-3 px-4">Email &amp; Kontak</th>
                  <th className="py-3 px-4">Kota</th>
                  <th className="py-3 px-4">Headline / Pendidikan</th>
                  <th className="py-3 px-4">Visibilitas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredCandidates.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-8 text-center text-slate-500">
                      Belum ada akun pelamar terdaftar.
                    </td>
                  </tr>
                ) : (
                  filteredCandidates.map((cp) => (
                    <tr key={cp.uid} className="hover:bg-slate-50/60">
                      <td className="py-3 px-4 font-semibold text-slate-900">{cp.fullName}</td>
                      <td className="py-3 px-4 text-slate-600">
                        <p>{cp.email}</p>
                        {cp.phone && <p className="text-[11px] text-slate-400">{cp.phone}</p>}
                      </td>
                      <td className="py-3 px-4 text-slate-700">{cp.city || '—'}</td>
                      <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                        {cp.headline || `${cp.educationLevel || ''} ${cp.major || ''}`.trim() || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`px-2 py-0.5 rounded font-semibold ${
                            cp.visibility === 'public'
                              ? 'bg-emerald-50 text-emerald-700'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {cp.visibility === 'public' ? 'Publik' : 'Privat'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
