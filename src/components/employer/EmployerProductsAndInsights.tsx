import { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Calendar,
  FileText,
  Megaphone,
  Search,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import {
  CONSULTING_AND_SOFTWARE,
  HR_CERT_OVERVIEW,
  HR_CERT_SCHEMES,
  HR_SERVICES_OVERVIEW,
} from '../../data/karierkuCatalog';
import {
  CATEGORY_LABELS,
  FORMAT_LABELS,
  formatDateRangeId,
  type CareerArticleRecord,
  type CmsItemRecord,
  type Event2027Record,
} from '../../types/karierku';

const PRODUCT_SUBCATEGORIES = [
  'Semua Produk',
  'Apa yang baru',
  'Iklan lowongan',
  'Diskon',
  'Manajemen Kandidat',
  'Pencarian Kandidat',
  'Layanan Branding Perusahaan',
  'Profil Perusahaan',
  'Rekrutmen Berbasis AI',
] as const;

export function EmployerProductsView({
  cmsItems,
  events2027,
  onOpenInquiry,
  onNavigateTab,
  controlledSubCat,
  onChangeSubCat,
}: {
  cmsItems: CmsItemRecord[];
  events2027: Event2027Record[];
  onOpenInquiry: () => void;
  onNavigateTab: (tab: string) => void;
  controlledSubCat?: string;
  onChangeSubCat?: (cat: string) => void;
}) {
  const [internalSubCat, setInternalSubCat] = useState<string>('Semua Produk');
  const subCat = controlledSubCat || internalSubCat;
  const setSubCat = (next: string) => {
    setInternalSubCat(next);
    onChangeSubCat?.(next);
  };

  const publishedCms = cmsItems.filter((c) => c.isPublished);
  const publishedEvents = events2027.filter((e) => e.isPublished);

  const employerSuites = [
    {
      category: 'Iklan lowongan',
      title: 'Iklan Lowongan Standar & Prioritas',
      desc: 'Tayangkan posisi aktif perusahaan Anda di Job Portal Karierku selama 30 hari penuh dengan integrasi ATS dan pelacakan pelamar.',
      price: 'Mulai Rp 350.000 / iklan',
      action: () => onNavigateTab('jobs'),
      cta: 'Pasang Lowongan',
    },
    {
      category: 'Diskon',
      title: 'Paket Rekrutmen Bundling 2027',
      desc: 'Hemat hingga 30% untuk pembelian 5–10 slot iklan lowongan sekaligus dengan dukungan branding perusahaan.',
      price: 'Diskon s/d 30%',
      action: onOpenInquiry,
      cta: 'Minta Penawaran',
    },
    {
      category: 'Manajemen Kandidat',
      title: 'Karierku ATS & 7 Laporan Recruiter',
      desc: 'Kelola alur seleksi mulai dari Baru, Review, Shortlist, Interview, Psikotes, Offering hingga Diterima dengan notifikasi chat real-time.',
      price: 'Termasuk di Portal Perusahaan',
      action: () => onNavigateTab('ats_reports'),
      cta: 'Buka ATS & Laporan',
    },
    {
      category: 'Pencarian Kandidat',
      title: 'Basic Talent Search & Candidate Matches',
      desc: 'Cari kandidat potensial dari Talent Pool berdasarkan peran, lokasi, tipe kerja, pendidikan, dan ekspektasi gaji.',
      price: 'Akses Kandidat Publik',
      action: () => onNavigateTab('talent_search'),
      cta: 'Cari Kandidat',
    },
    {
      category: 'Layanan Branding Perusahaan',
      title: 'Layanan Branding & Logo di Job Portal',
      desc: 'Perkuat daya tarik perusahaan Anda di mata talenta dengan banner khusus, logo di setiap kartu lowongan, dan galeri budaya kerja.',
      price: 'Tersedia di Logo dan Merk',
      action: () => onNavigateTab('brands'),
      cta: 'Atur Logo & Merk',
    },
    {
      category: 'Profil Perusahaan',
      title: 'Halaman Profil Perusahaan Resmi',
      desc: 'Tampilkan visi, misi, tunjangan, penghargaan, dan lingkungan kerja Anda agar kandidat mengenal perusahaan lebih dekat.',
      price: 'Gratis untuk Mitra Aktif',
      action: () => onNavigateTab('company_profile'),
      cta: 'Kelola Profil',
    },
    {
      category: 'Rekrutmen Berbasis AI',
      title: 'Rekomendasi Kandidat & Matching Cerdas',
      desc: 'Filter kecocokan otomatis antara kebutuhan loker aktif Anda dengan profil pelamar yang tersedia di Karierku.',
      price: 'Segera Hadir / Beta',
      action: () => onNavigateTab('talent_search'),
      cta: 'Lihat Matches',
    },
    {
      category: 'Apa yang baru',
      title: 'Agenda Master Event & Webinar Karierku 2027',
      desc: 'Ikuti rangkaian pelatihan, seminar HR, dan webinar strategis sepanjang tahun 2027 bersama praktisi nasional.',
      price: `${publishedEvents.length} agenda aktif`,
      action: onOpenInquiry,
      cta: 'Tanya Jadwal Event',
    },
  ];

  const filteredSuites =
    subCat === 'Semua Produk'
      ? employerSuites
      : employerSuites.filter((s) => s.category === subCat);

  const fallbackCatalog = [
    HR_CERT_OVERVIEW,
    ...HR_CERT_SCHEMES,
    HR_SERVICES_OVERVIEW,
    ...CONSULTING_AND_SOFTWARE,
  ];

  const catalogCards =
    publishedCms.length > 0
      ? publishedCms.map((c) => ({
          id: c.id,
          label: c.numberLabel || 'PROGRAM',
          title: c.title,
          subtitle: c.subtitle,
          description: c.description,
          promoPrice: c.promoPrice,
          flyerImageUrl: c.flyerImageUrl,
        }))
      : fallbackCatalog.map((p) => ({
          id: p.id,
          label: p.number,
          title: p.title,
          subtitle: p.subtitle,
          description: p.description,
          promoPrice: p.singlePrice?.promo || p.pricing?.[0]?.promoPrice || '',
          flyerImageUrl: p.flyerImageUrl,
        }));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Produk &amp; Solusi Karierku</h1>
        <p className="text-sm text-slate-600 mt-1">
          Layanan lengkap rekrutmen, branding perusahaan, pelatihan HR, sertifikasi BNSP, dan agenda
          event Karierku 2027.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-3">
        {PRODUCT_SUBCATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => setSubCat(cat)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
              subCat === cat
                ? 'bg-[#083F70] text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredSuites.map((item) => (
          <article
            key={item.title}
            className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <p className="text-[11px] font-semibold text-[#083F70] inline-flex items-center gap-1">
                <Sparkles className="w-3.5 h-3.5 text-[#F5A600]" />
                {item.category}
              </p>
              <h3 className="mt-1.5 text-base font-bold text-slate-900">{item.title}</h3>
              <p className="mt-2 text-xs text-slate-600 leading-relaxed">{item.desc}</p>
            </div>
            <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
              <span className="text-xs font-mono font-semibold text-slate-800">{item.price}</span>
              <button
                type="button"
                onClick={item.action}
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#083F70] hover:underline cursor-pointer whitespace-nowrap"
              >
                {item.cta}
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </article>
        ))}
      </div>

      {publishedEvents.length > 0 && (
        <div className="space-y-3 pt-2">
          <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#083F70]" />
            Event &amp; Webinar Karierku 2027 ({publishedEvents.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {publishedEvents.map((ev) => (
              <article key={ev.id} className="bg-white border border-slate-200 rounded-xl p-4 space-y-2">
                <p className="text-[11px] text-slate-500">
                  <span className="font-semibold text-[#083F70]">{CATEGORY_LABELS[ev.category]}</span> ·{' '}
                  {FORMAT_LABELS[ev.format]} · {ev.quarter}
                </p>
                <h3 className="text-sm font-bold text-slate-900">{ev.title}</h3>
                <p className="text-xs text-slate-600 tabular-nums">
                  {formatDateRangeId(ev.dateStart, ev.dateEnd)} · {ev.location}
                </p>
                <div className="pt-2 flex items-center justify-between border-t border-slate-100">
                  <span className="text-xs font-mono font-semibold text-emerald-700">
                    {ev.budgetIdr === 0 ? 'GRATIS' : `Target ${ev.targetAttendees} peserta`}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenInquiry}
                    className="text-xs font-semibold text-[#083F70] hover:underline cursor-pointer"
                  >
                    Daftar / Info →
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}

      <div className="space-y-3 pt-2">
        <h2 className="text-base font-bold text-slate-900 inline-flex items-center gap-2">
          <Megaphone className="w-4 h-4 text-[#083F70]" />
          Katalog Sertifikasi BNSP &amp; Jasa Konsultasi HR ({catalogCards.length})
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {catalogCards.map((c) => (
            <article key={c.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between">
              {c.flyerImageUrl && (
                <div className="h-36 bg-slate-100 border-b border-slate-100 overflow-hidden">
                  <img src={c.flyerImageUrl} alt={c.title} className="w-full h-full object-cover object-top" />
                </div>
              )}
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold text-[#083F70]">{c.label}</p>
                  <h3 className="mt-1 text-sm font-bold text-slate-900">{c.title}</h3>
                  {c.subtitle && <p className="text-xs text-slate-500 mt-0.5">{c.subtitle}</p>}
                  <p className="text-xs text-slate-600 mt-2 line-clamp-2">{c.description}</p>
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-xs font-mono font-bold text-[#083F70]">
                    {c.promoPrice || 'Hubungi Kami'}
                  </span>
                  <button
                    type="button"
                    onClick={onOpenInquiry}
                    className="text-xs font-semibold text-[#083F70] hover:underline cursor-pointer"
                  >
                    Konsultasi →
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}

const HIRING_ADVICE_GUIDES = [
  {
    category: 'Menarik Kandidat',
    title: 'Cara Menulis Deskripsi Lowongan Kerja yang Menarik Talenta Terbaik',
    summary:
      'Cantumkan tanggung jawab utama secara ringkas, ekspektasi gaji transparan, budaya kerja, dan benefit nyata agar konversi pelamar meningkat hingga 2× lipat.',
    points: [
      'Gunakan judul posisi standar industri yang mudah ditemukan di pencarian.',
      'Pisahkan kualifikasi wajib (must-have) dan nilai tambah (nice-to-have).',
      'Lengkapi logo & halaman Profil Perusahaan agar kandidat merasa yakin melamar.',
    ],
  },
  {
    category: 'Proses Rekrutmen',
    title: 'Struktur Wawancara Berbasis Kompetensi (STAR Method)',
    summary:
      'Gunakan panduan pertanyaan terstruktur agar penilaian kandidat objektif dan konsisten di seluruh pewawancara HR maupun User.',
    points: [
      'Situation & Task: gali konteks tantangan nyata yang pernah dihadapi.',
      'Action: fokus pada peran spesifik dan keputusan kandidat sendiri.',
      'Result: minta indikator keberhasilan atau pembelajaran terukur.',
    ],
  },
  {
    category: 'Keterlibatan Karyawan',
    title: 'Strategi Onboarding 90 Hari Pertama untuk Menekan Turnover',
    summary:
      'Karyawan baru yang mendapatkan kejelasan target dan pendampingan di 90 hari pertama memiliki tingkat retensi jauh lebih tinggi.',
    points: [
      'Siapkan akses kerja, jadwal pengenalan tim, dan buddy sebelum hari pertama.',
      'Tetapkan sasaran 30-60-90 hari yang realistis dan terukur.',
      'Lakukan sesi check-in ringan pada akhir minggu kedua dan bulan pertama.',
    ],
  },
  {
    category: 'Bagaimana',
    title: 'Panduan Menggunakan Karierku ATS & Talent Search Secara Optimal',
    summary:
      'Percepat waktu pengisian posisi (time-to-hire) dengan mengombinasikan iklan lowongan aktif, filter Talent Pool, dan update status otomatis ke kandidat.',
    points: [
      'Tinjau pelamar baru setiap 48 jam dan pindahkan status ke Direview/Shortlist.',
      'Klik "Simpan Status" agar kandidat otomatis menerima notifikasi di lonceng & chat.',
      'Gunakan fitur Basic Talent Search untuk menghubungi kandidat yang berstatus Terbuka untuk Kerja.',
    ],
  },
];

export function EmployerHiringAdviceView({
  controlledCat,
  onChangeCat,
}: {
  controlledCat?: string;
  onChangeCat?: (cat: string) => void;
} = {}) {
  const [internalCat, setInternalCat] = useState<string>('Semua');
  const cat = controlledCat || internalCat;
  const setCat = (next: string) => {
    setInternalCat(next);
    onChangeCat?.(next);
  };
  const cats = ['Semua', 'Menarik Kandidat', 'Proses Rekrutmen', 'Keterlibatan Karyawan', 'Bagaimana'];
  const filtered = cat === 'Semua' ? HIRING_ADVICE_GUIDES : HIRING_ADVICE_GUIDES.filter((g) => g.category === cat);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Saran Perekrutan</h1>
        <p className="text-sm text-slate-600 mt-1">
          Panduan praktis bagi HR dan pemilik bisnis untuk menarik, menyeleksi, dan mempertahankan
          talenta terbaik di Indonesia.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {cats.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              cat === c
                ? 'bg-[#083F70] text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {filtered.map((guide) => (
          <article key={guide.title} className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
            <p className="text-xs font-semibold text-[#083F70] inline-flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              {guide.category}
            </p>
            <h2 className="text-lg font-bold text-slate-900 leading-snug">{guide.title}</h2>
            <p className="text-xs text-slate-600 leading-relaxed">{guide.summary}</p>
            <ul className="pt-2 border-t border-slate-100 space-y-1.5 text-xs text-slate-700 list-disc pl-4">
              {guide.points.map((pt) => (
                <li key={pt}>{pt}</li>
              ))}
            </ul>
          </article>
        ))}
      </div>
    </div>
  );
}

export function EmployerMarketInsightsView({
  articles,
  controlledCat,
  onChangeCat,
}: {
  articles: CareerArticleRecord[];
  controlledCat?: string;
  onChangeCat?: (cat: string) => void;
}) {
  const [internalCat, setInternalCat] = useState<string>('Semua');
  const cat = controlledCat || internalCat;
  const setCat = (next: string) => {
    setInternalCat(next);
    onChangeCat?.(next);
  };
  const [search, setSearch] = useState('');
  const [selectedArticle, setSelectedArticle] = useState<CareerArticleRecord | null>(null);

  const insightCats = [
    'Semua',
    'Tren Ketenagakerjaan dan Gaji',
    'Talent Attraction Lab',
    'Wawasan Tenaga Kerja',
    'Laporan',
  ];

  const published = useMemo(() => articles.filter((a) => a.isPublished), [articles]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return published.filter((a) => {
      if (q && !a.title.toLowerCase().includes(q) && !a.excerpt.toLowerCase().includes(q)) {
        return false;
      }
      if (cat === 'Semua') return true;
      if (cat === 'Tren Ketenagakerjaan dan Gaji') return a.category === 'Dunia Kerja';
      if (cat === 'Talent Attraction Lab') return a.category === 'Tips Karier' || a.category === 'CV & Interview';
      if (cat === 'Wawasan Tenaga Kerja') return a.category === 'Sertifikasi HR' || a.category === 'Berita Karierku';
      return true;
    });
  }, [published, search, cat]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Wawasan Pasar</h1>
          <p className="text-sm text-slate-600 mt-1">
            Artikel ketenagakerjaan, riset gaji, dan berita Karierku yang disinkronkan langsung dari
            Blog &amp; Artikel website utama.
          </p>
        </div>
        <div className="relative w-full sm:w-64">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari artikel wawasan..."
            className="w-full h-9 pl-9 pr-3 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3">
        {insightCats.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => setCat(c)}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg cursor-pointer ${
              cat === c
                ? 'bg-[#083F70] text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {c}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <TrendingUp className="w-7 h-7 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-800">Belum ada artikel pada kategori ini</p>
          <p className="text-xs text-slate-500">Artikel baru dari Admin CMS Karierku akan muncul otomatis di sini.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((art) => (
            <article
              key={art.id}
              onClick={() => setSelectedArticle(art)}
              className="bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col justify-between cursor-pointer hover:border-[#083F70]/50 transition-colors"
            >
              {art.coverImageUrl && (
                <div className="h-36 bg-slate-100 overflow-hidden">
                  <img src={art.coverImageUrl} alt={art.title} className="w-full h-full object-cover" />
                </div>
              )}
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-[11px] font-semibold text-[#083F70]">{art.category}</p>
                  <h3 className="mt-1 text-sm font-bold text-slate-900 line-clamp-2">{art.title}</h3>
                  <p className="mt-1.5 text-xs text-slate-600 line-clamp-2">{art.excerpt}</p>
                </div>
                <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
                  <span>{art.author}</span>
                  <span className="tabular-nums">{art.publishedDate}</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {selectedArticle && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setSelectedArticle(null)}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl max-h-[85vh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-3">
              <div>
                <p className="text-xs font-semibold text-[#083F70]">{selectedArticle.category}</p>
                <h2 className="mt-1 text-xl font-bold text-slate-900">{selectedArticle.title}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  {selectedArticle.author} · {selectedArticle.publishedDate}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedArticle(null)}
                className="px-3 py-1 text-xs font-semibold text-slate-600 border border-slate-200 rounded-lg hover:bg-slate-50 cursor-pointer"
              >
                Tutup
              </button>
            </div>
            <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed">
              {selectedArticle.content}
            </p>
            <div className="pt-3 border-t border-slate-100 flex items-center gap-2 text-xs text-slate-500">
              <FileText className="w-3.5 h-3.5" />
              Sumber: Blog &amp; Wawasan Karierku
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
