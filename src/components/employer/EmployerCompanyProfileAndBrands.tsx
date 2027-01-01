import { useState, type ChangeEvent, type FormEvent } from 'react';
import {
  Building2,
  CheckCircle2,
  Globe,
  ImagePlus,
  MapPin,
  Pencil,
  Plus,
  Save,
  Star,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  COMPANY_INDUSTRY_OPTIONS,
  COMPANY_SIZE_OPTIONS,
  getCompanyInitials,
  validateCompanyBrandInput,
  validateCompanyInput,
  type CompanyBrandInput,
  type CompanyBrandRecord,
  type CompanyFormInput,
  type CompanyRecord,
} from '../../types/karierku';

async function compressImageFileToDataUrl(
  file: File,
  maxWidth: number,
  maxChars: number,
): Promise<string> {
  if (!/^image\/(png|jpe?g|webp)$/i.test(file.type)) {
    throw new Error('Format gambar harus PNG, JPG, atau WebP.');
  }
  const raw = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error('File gambar tidak valid.'));
    el.src = raw;
  });

  const scale = img.width > maxWidth ? maxWidth / img.width : 1;
  const w = Math.max(1, Math.round(img.width * scale));
  const h = Math.max(1, Math.round(img.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Browser tidak mendukung kompresi gambar.');
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(img, 0, 0, w, h);

  let quality = 0.85;
  let dataUrl = canvas.toDataURL('image/webp', quality);
  while (dataUrl.length > maxChars && quality > 0.35) {
    quality -= 0.1;
    dataUrl = canvas.toDataURL('image/jpeg', quality);
  }
  if (dataUrl.length > maxChars) {
    throw new Error('Ukuran gambar terlalu besar setelah kompresi. Gunakan gambar lebih kecil.');
  }
  return dataUrl;
}

// =========================================================================
// 1. PROFIL PERUSAHAAN
// =========================================================================

export function EmployerCompanyProfileView({
  company,
  canEdit,
  onSaveCompany,
}: {
  company: CompanyRecord;
  canEdit: boolean;
  onSaveCompany: (input: CompanyFormInput, syncJobsLogo?: boolean) => Promise<void>;
}) {
  const [form, setForm] = useState<CompanyFormInput>({
    name: company.name,
    regNumber: company.regNumber,
    logoUrl: company.logoUrl,
    bannerUrl: company.bannerUrl,
    industry: company.industry,
    specialization: company.specialization,
    size: company.size,
    hqLocation: company.hqLocation,
    website: company.website,
    tagline: company.tagline,
    description: company.description,
    mission: company.mission,
    highlights: company.highlights,
    awards: company.awards,
    culture: company.culture,
    benefits: company.benefits,
    galleryUrlsJson: company.galleryUrlsJson || '[]',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedMsg, setSavedMsg] = useState<string | null>(null);

  const handleUploadLogo = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 320, 62000);
      setForm((p) => ({ ...p, logoUrl: dataUrl }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses logo.');
    }
    e.target.value = '';
  };

  const handleUploadBanner = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(file, 960, 86000);
      setForm((p) => ({ ...p, bannerUrl: dataUrl }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memproses banner.');
    }
    e.target.value = '';
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSavedMsg(null);
    const err = validateCompanyInput(form);
    if (err) {
      setError(err);
      return;
    }
    setSaving(true);
    try {
      await onSaveCompany(form, true);
      setSavedMsg('Profil Perusahaan & logo berhasil diperbarui dan disinkronkan ke lowongan aktif.');
      window.setTimeout(() => setSavedMsg(null), 3500);
    } catch (saveErr) {
      setError(saveErr instanceof Error ? saveErr.message : 'Gagal menyimpan profil perusahaan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Profil Perusahaan</h1>
        <p className="text-sm text-slate-600 mt-1">
          Lengkapi tampilan publik perusahaan Anda. Logo yang diunggah otomatis tampil pada setiap
          kartu dan detail lowongan kerja Anda di website utama Karierku.
        </p>
      </div>

      {/* Live Preview Card */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="h-32 sm:h-40 bg-[#062E54] relative overflow-hidden">
          {form.bannerUrl ? (
            <img src={form.bannerUrl} alt="Banner Perusahaan" className="w-full h-full object-cover" />
          ) : (
            <>
              <div className="absolute -right-8 -top-10 w-52 h-52 rounded-full bg-[#F5A600]/20" />
              <div className="absolute right-32 -bottom-16 w-40 h-40 rounded-full bg-[#083F70]" />
            </>
          )}
          {canEdit && (
            <label className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-900 bg-white/95 rounded-lg shadow cursor-pointer hover:bg-white">
              <ImagePlus className="w-3.5 h-3.5" />
              Ubah Banner
              <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void handleUploadBanner(e)} className="hidden" />
            </label>
          )}
        </div>
        <div className="px-6 pb-5">
          <div className="flex flex-wrap items-end justify-between gap-4 -mt-10 relative z-10 mb-3">
            <div className="flex items-end gap-4">
              <div className="w-20 h-20 rounded-xl bg-white border-4 border-white shadow-md overflow-hidden flex items-center justify-center shrink-0">
                {form.logoUrl ? (
                  <img src={form.logoUrl} alt={`Logo ${form.name}`} className="w-full h-full object-contain p-1" />
                ) : (
                  <span className="text-lg font-bold text-[#083F70]">{getCompanyInitials(form.name)}</span>
                )}
              </div>
              {canEdit && (
                <label className="mb-1 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#083F70] bg-slate-50 border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" />
                  Unggah Logo
                  <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void handleUploadLogo(e)} className="hidden" />
                </label>
              )}
            </div>
          </div>
          <h2 className="text-xl font-bold text-slate-900">{form.name}</h2>
          {form.tagline && <p className="text-sm text-slate-600 mt-0.5">{form.tagline}</p>}
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
            {form.industry && (
              <span className="inline-flex items-center gap-1">
                <Building2 className="w-3.5 h-3.5" />
                {form.industry}
              </span>
            )}
            {form.size && (
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" />
                {form.size}
              </span>
            )}
            {form.hqLocation && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5" />
                {form.hqLocation}
              </span>
            )}
            {form.website && (
              <span className="inline-flex items-center gap-1 text-[#083F70]">
                <Globe className="w-3.5 h-3.5" />
                {form.website}
              </span>
            )}
          </div>
        </div>
      </div>

      {error && <div className="p-3.5 bg-red-50 border border-red-200 rounded-xl text-xs text-red-700">{error}</div>}
      {savedMsg && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-xl text-xs font-semibold text-emerald-800 flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          {savedMsg}
        </div>
      )}

      <form onSubmit={(e) => void handleSubmit(e)} className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Perusahaan *</label>
            <input type="text" required disabled={!canEdit} value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Nomor Pendaftaran / NIB</label>
            <input type="text" disabled={!canEdit} value={form.regNumber} onChange={(e) => setForm((p) => ({ ...p, regNumber: e.target.value }))} className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg disabled:bg-slate-50" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Industri</label>
            <select disabled={!canEdit} value={form.industry} onChange={(e) => setForm((p) => ({ ...p, industry: e.target.value }))} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-50">
              <option value="">Pilih Industri</option>
              {COMPANY_INDUSTRY_OPTIONS.map((ind) => (
                <option key={ind} value={ind}>{ind}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Ukuran Perusahaan</label>
            <select disabled={!canEdit} value={form.size} onChange={(e) => setForm((p) => ({ ...p, size: e.target.value }))} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white disabled:bg-slate-50">
              <option value="">Pilih Skala Karyawan</option>
              {COMPANY_SIZE_OPTIONS.map((sz) => (
                <option key={sz} value={sz}>{sz}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Spesialisasi</label>
            <input type="text" disabled={!canEdit} value={form.specialization} onChange={(e) => setForm((p) => ({ ...p, specialization: e.target.value }))} placeholder="Contoh: Herbal, Distribusi Nasional" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Lokasi Kantor Pusat</label>
            <input type="text" disabled={!canEdit} value={form.hqLocation} onChange={(e) => setForm((p) => ({ ...p, hqLocation: e.target.value }))} placeholder="Cikarang / Jakarta Selatan" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Website Resmi (HTTPS)</label>
            <input type="url" disabled={!canEdit} value={form.website} onChange={(e) => setForm((p) => ({ ...p, website: e.target.value }))} placeholder="https://www.perusahaan.co.id" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tagline Singkat</label>
            <input type="text" disabled={!canEdit} value={form.tagline} onChange={(e) => setForm((p) => ({ ...p, tagline: e.target.value }))} placeholder="Kalimat singkat yang mewakili nilai perusahaan" className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Tentang Perusahaan</label>
          <textarea rows={4} disabled={!canEdit} value={form.description} onChange={(e) => setForm((p) => ({ ...p, description: e.target.value }))} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50" />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Visi &amp; Misi</label>
            <textarea rows={3} disabled={!canEdit} value={form.mission} onChange={(e) => setForm((p) => ({ ...p, mission: e.target.value }))} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Sorotan &amp; Pencapaian</label>
            <textarea rows={3} disabled={!canEdit} value={form.highlights} onChange={(e) => setForm((p) => ({ ...p, highlights: e.target.value }))} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Budaya Kerja</label>
            <textarea rows={3} disabled={!canEdit} value={form.culture} onChange={(e) => setForm((p) => ({ ...p, culture: e.target.value }))} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">Tunjangan &amp; Fasilitas</label>
            <textarea rows={3} disabled={!canEdit} value={form.benefits} onChange={(e) => setForm((p) => ({ ...p, benefits: e.target.value }))} placeholder="BPJS, bonus tahunan, WFH/hybrid, pelatihan..." className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50" />
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-slate-700 mb-1">Penghargaan</label>
          <input type="text" disabled={!canEdit} value={form.awards} onChange={(e) => setForm((p) => ({ ...p, awards: e.target.value }))} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg disabled:bg-slate-50" />
        </div>

        {canEdit && (
          <div className="flex justify-end pt-2 border-t border-slate-100">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
            >
              <Save className="w-4 h-4" />
              {saving ? 'Menyimpan...' : 'Simpan Profil Perusahaan'}
            </button>
          </div>
        )}
      </form>
    </div>
  );
}

// =========================================================================
// 2. LOGO DAN MERK (Brand Cards + Sync default logo to Job Portal)
// =========================================================================

export function EmployerBrandsView({
  company,
  brands,
  canEdit,
  onSaveBrand,
  onDeleteBrand,
  onApplyDefaultLogo,
}: {
  company: CompanyRecord;
  brands: CompanyBrandRecord[];
  canEdit: boolean;
  onSaveBrand: (input: CompanyBrandInput, existingId?: string) => Promise<void>;
  onDeleteBrand: (id: string) => Promise<void>;
  onApplyDefaultLogo: (logoUrl: string) => Promise<void>;
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CompanyBrandRecord | null>(null);
  const [form, setForm] = useState<CompanyBrandInput>({
    name: '',
    code: '',
    logoUrl: '',
    coverImageUrl: '',
    isDefault: false,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openAdd = () => {
    setEditing(null);
    setError(null);
    setForm({
      name: company.name,
      code: '',
      logoUrl: '',
      coverImageUrl: '',
      isDefault: brands.length === 0,
    });
    setModalOpen(true);
  };

  const openEdit = (b: CompanyBrandRecord) => {
    setEditing(b);
    setError(null);
    setForm({
      name: b.name,
      code: b.code,
      logoUrl: b.logoUrl,
      coverImageUrl: b.coverImageUrl,
      isDefault: b.isDefault,
    });
    setModalOpen(true);
  };

  const handleUpload = async (e: ChangeEvent<HTMLInputElement>, field: 'logoUrl' | 'coverImageUrl') => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    try {
      const dataUrl = await compressImageFileToDataUrl(
        file,
        field === 'logoUrl' ? 320 : 840,
        field === 'logoUrl' ? 62000 : 86000,
      );
      setForm((p) => ({ ...p, [field]: dataUrl }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat gambar.');
    }
    e.target.value = '';
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const err = validateCompanyBrandInput(form);
    if (err) {
      setError(err);
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSaveBrand(form, editing?.id);
      if (form.isDefault && form.logoUrl) {
        await onApplyDefaultLogo(form.logoUrl);
      }
      setModalOpen(false);
    } catch (saveErr) {
      setError(saveErr instanceof Error ? saveErr.message : 'Gagal menyimpan merk.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Logo dan Merk</h1>
          <p className="text-sm text-slate-600 mt-1">
            Kelola logo resmi dan gambar sampul untuk lowongan kerja Anda. Logo utama otomatis
            tampil di sebelah nama PT pada website Job Portal Karierku.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={openAdd}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Buat Merk Baru
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {brands.length === 0 ? (
          <div className="md:col-span-2 lg:col-span-3 bg-white border border-dashed border-slate-300 rounded-2xl p-10 text-center space-y-3">
            <ImagePlus className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-800">Belum ada kartu merk tambahan</p>
            <p className="text-xs text-slate-500">
              Tambahkan logo &amp; sampul perusahaan agar setiap iklan lowongan terlihat profesional
              dan mudah dikenali pelamar.
            </p>
          </div>
        ) : (
          brands.map((b) => (
            <article key={b.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between">
              <div className="h-28 bg-[#083F70]/10 relative overflow-hidden">
                {b.coverImageUrl ? (
                  <img src={b.coverImageUrl} alt={b.name} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full bg-gradient-to-br from-[#083F70] to-[#062E54]" />
                )}
                {b.isDefault && (
                  <span className="absolute top-2.5 left-2.5 inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-bold bg-[#F5A600] text-[#062E54] rounded">
                    <Star className="w-3 h-3 fill-current" />
                    Logo Utama
                  </span>
                )}
              </div>
              <div className="p-4 space-y-3 flex-1 flex flex-col justify-between">
                <div className="flex items-center gap-3 -mt-9 relative z-10">
                  <div className="w-14 h-14 rounded-lg bg-white border-2 border-white shadow overflow-hidden flex items-center justify-center shrink-0">
                    {b.logoUrl ? (
                      <img src={b.logoUrl} alt={`Logo ${b.name}`} className="w-full h-full object-contain p-0.5" />
                    ) : (
                      <span className="text-xs font-bold text-[#083F70]">{getCompanyInitials(b.name)}</span>
                    )}
                  </div>
                  <div className="pt-5 min-w-0">
                    <h3 className="text-sm font-bold text-slate-900 truncate">{b.name}</h3>
                    <p className="text-xs text-slate-500 font-mono">{b.code || 'BRAND'}</p>
                  </div>
                </div>
                {canEdit && (
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => b.logoUrl && void onApplyDefaultLogo(b.logoUrl)}
                      disabled={!b.logoUrl}
                      className="text-xs font-semibold text-[#083F70] hover:underline disabled:text-slate-400 cursor-pointer"
                    >
                      Pakai ke Semua Loker
                    </button>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => openEdit(b)} className="p-1.5 text-slate-600 hover:bg-slate-100 rounded cursor-pointer">
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button type="button" onClick={() => void onDeleteBrand(b.id)} className="p-1.5 text-slate-500 hover:text-red-600 hover:bg-slate-100 rounded cursor-pointer">
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </article>
          ))
        )}
      </div>

      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setModalOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55"
        >
          <form
            onSubmit={(e) => void handleSubmit(e)}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editing ? 'Ubah Merk / Logo' : 'Buat Merk / Logo Baru'}
              </h3>
              <button type="button" onClick={() => setModalOpen(false)} className="p-1 text-slate-500 hover:bg-slate-100 rounded-lg cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            {error && <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">{error}</div>}
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Merk / Unit Usaha *</label>
              <input type="text" required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg" />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Kode Merk</label>
              <input type="text" value={form.code} onChange={(e) => setForm((p) => ({ ...p, code: e.target.value }))} placeholder="Contoh: BR-01" className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="border border-dashed border-slate-300 rounded-xl p-3 text-center cursor-pointer hover:bg-slate-50">
                <span className="text-xs font-semibold text-[#083F70] block">Unggah Logo</span>
                <span className="text-[10px] text-slate-500">{form.logoUrl ? 'Logo siap' : 'PNG/JPG/WebP'}</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void handleUpload(e, 'logoUrl')} className="hidden" />
              </label>
              <label className="border border-dashed border-slate-300 rounded-xl p-3 text-center cursor-pointer hover:bg-slate-50">
                <span className="text-xs font-semibold text-[#083F70] block">Unggah Sampul</span>
                <span className="text-[10px] text-slate-500">{form.coverImageUrl ? 'Sampul siap' : 'PNG/JPG/WebP'}</span>
                <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => void handleUpload(e, 'coverImageUrl')} className="hidden" />
              </label>
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input type="checkbox" checked={form.isDefault} onChange={(e) => setForm((p) => ({ ...p, isDefault: e.target.checked }))} className="accent-[#083F70]" />
              Jadikan logo utama (otomatis disinkronkan ke seluruh lowongan perusahaan)
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setModalOpen(false)} className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg cursor-pointer">Batal</button>
              <button type="submit" disabled={saving} className="px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer">
                {saving ? 'Menyimpan...' : 'Simpan Merk'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
