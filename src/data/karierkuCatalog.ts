import type { InquiryInterest } from '../types/karierku';

export interface CompetencyUnit {
  no: number;
  title: string;
  evidence: string;
}

export interface ProjectServiceRow {
  service: string;
  method: string;
  duration: string;
}

export interface PricingTier {
  label: string;
  originalPrice: string;
  promoPrice: string;
}

export interface FlyerProductItem {
  id: string;
  number: string;
  title: string;
  subtitle: string;
  description: string;
  bulletItems?: { title: string; detail: string }[];
  pricing?: PricingTier[];
  singlePrice?: { original: string; promo: string; note: string };
  competencyUnits?: CompetencyUnit[];
  projectRows?: ProjectServiceRow[];
  metaNotes?: string[];
  flyerImageUrl: string;
  instagramUrl: string;
  interest: InquiryInterest;
  ctaLabel: string;
}

export const HR_CERT_OVERVIEW: FlyerProductItem = {
  id: 'sertifikasi-hr-overview',
  number: 'UTAMA',
  title: 'Sertifikasi Lisensi BNSP 2027',
  subtitle: 'Bimtek (Online) & Sertifikasi BNSP (Offline)',
  description:
    'Program sertifikasi profesi MSDM berlisensi resmi melalui kemitraan bersama BNSP (Badan Nasional Sertifikasi Profesi), ASPHRI (Asosiasi Praktisi Human Resources Indonesia), dan LSP MSDM ASPHRI.',
  pricing: [
    {
      label: 'HR Staff Adm',
      originalPrice: 'Rp.1.950.000',
      promoPrice: 'Rp.1.650.000',
    },
    {
      label: 'HR Kabag',
      originalPrice: 'Rp.2.750.000',
      promoPrice: 'Rp.2.350.000',
    },
    {
      label: 'HR Manager',
      originalPrice: 'Rp.4.125.000',
      promoPrice: 'Rp.3.100.000',
    },
  ],
  metaNotes: [
    'Benefit: Sertifikasi Pelatihan · Sertifikasi BNSP · Materi',
    'Pelaksanaan Bimtek & Ujikom: Tahun 2027 (Promo berlaku sepanjang 2027)',
    'Pendaftaran (Admin): 081235804004',
  ],
  flyerImageUrl: '/assets/aistudio/Kon-HRSerf_2d57ecf5.png',
  instagramUrl:
    'https://www.instagram.com/p/DY-AdTqpNre/?utm_source=ig_web_copy_link&gwpx=MzRlODBiNWFlZA==&avpt=MzRlODBiNWFlZA==',
  interest: 'pelatihan',
  ctaLabel: 'Daftar / Tanya Jadwal',
};

export const HR_CERT_SCHEMES: FlyerProductItem[] = [
  {
    id: 'skema-hr-staff',
    number: '01.',
    title: 'Skema HR Staff / Admin',
    subtitle: 'Staff Sumber Daya Manusia (CHRO — Certified Human Resources Officer)',
    description:
      'Sertifikasi BNSP untuk tingkat staf/admin sumber daya manusia yang mencakup 4 unit kompetensi inti dan bukti portofolio (evidence) operasional MSDM.',
    singlePrice: {
      original: 'Rp.1.950.000',
      promo: 'Rp.1.650.000',
      note: 'Promo berlaku — 2027 · Admin 081235804004',
    },
    competencyUnits: [
      { no: 1, title: 'Menyusun Uraian Jabatan', evidence: 'Uraian Jabatan (job desc)' },
      {
        no: 2,
        title: 'Melakukan Administrasi Jaminan Sosial',
        evidence: 'Form Jaminan Sosial yang telah terisi',
      },
      {
        no: 3,
        title: 'Melakukan Administrasi Pengupahan',
        evidence: 'SOP Pengupahan; Data perhitungan upah pekerja',
      },
      {
        no: 4,
        title: 'Melakukan Administrasi Penerapan Kebijakan MSDM',
        evidence: 'Penerapan salah satu 9 pilar MSDM',
      },
    ],
    metaNotes: ['Mitra: BNSP · ASPHRI · LSP MSDM ASPHRI'],
    flyerImageUrl: '/assets/aistudio/Skema_HR_Staff_d83146b4.png',
    instagramUrl:
      'https://www.instagram.com/p/DY7b9YAJiuC/?utm_source=ig_web_copy_link&lqvp=MzRlODBiNWFlZA==&avpt=MzRlODBiNWFlZA==',
    interest: 'pelatihan',
    ctaLabel: 'Daftar Skema Staff',
  },
  {
    id: 'skema-hr-kabag',
    number: '02.',
    title: 'Skema Kabag / Asisten Manager',
    subtitle: 'Certified Human Resources Supervisor',
    description:
      'Sertifikasi BNSP untuk tingkat kepala bagian/asisten manajer HR yang mencakup 10 unit kompetensi dan evidence pengelolaan tim serta hubungan industrial.',
    singlePrice: {
      original: 'Rp.2.750.000',
      promo: 'Rp.2.350.000',
      note: 'Promo berlaku — 2027 · Admin 081235804004',
    },
    competencyUnits: [
      { no: 1, title: 'Menyusun Uraian Jabatan', evidence: 'SOP Penyusunan Uraian Jabatan' },
      {
        no: 2,
        title: 'Menyusun Standar Internasional Prosedur (SOP) MSDM',
        evidence: 'Struktur, Fungsi & Peran Dalam Organisasi, Sistem Mutu',
      },
      {
        no: 3,
        title: 'Mengelola Proses Perumusan Indikator Kinerja Individu',
        evidence:
          'Visi, Misi, Nilai-Nilai Organisasi, Sasaran dan Strategi Organisasi dan Strategi-strategi inisiatif',
      },
      {
        no: 4,
        title: 'Menyusun Kebutuhan Pembelajaran dan Pengembangan',
        evidence: 'Menyusun Program Pelatihan',
      },
      { no: 5, title: 'Melakukan Proses Rekrutmen', evidence: 'Menyusun Rencana Rekrutmen' },
      {
        no: 6,
        title: 'Menyusun Sistem Remunerasi',
        evidence:
          'Ketentuan/Peraturan Normatif terkait Remunerasi Pekerja & Struktur skala upah Organisasi',
      },
      {
        no: 7,
        title: 'Melaksanakan Kegiatan Pembelajaran dan Pengembangan',
        evidence: 'Dokumentasi Hasil Pelaksanaan Kegiatan Pembelajaran dan Pengembangan',
      },
      { no: 8, title: 'Membuat Kesepakatan Kerja', evidence: 'Perjanjian Kerja' },
      {
        no: 9,
        title: 'Menangani Keluhan Pekerja',
        evidence: 'Rekomendasi Penyelesaian Keluhan Pekerja',
      },
      {
        no: 10,
        title: 'Mengelola Proses Pelaksanaan Tindakan Disiplin',
        evidence: 'Peraturan Perusahaan/Perjanjian Kerja Bersama',
      },
    ],
    metaNotes: ['Mitra: BNSP · ASPHRI · LSP MSDM ASPHRI'],
    flyerImageUrl: '/assets/aistudio/Skema_HR_Kabag_d1c1faa0.png',
    instagramUrl:
      'https://www.instagram.com/p/DY7c689pE9S/?utm_source=ig_web_copy_link&dmpr=MzRlODBiNWFlZA==&avpt=MzRlODBiNWFlZA==',
    interest: 'pelatihan',
    ctaLabel: 'Daftar Skema Kabag',
  },
  {
    id: 'skema-hr-manager',
    number: '03.',
    title: 'Skema HR Manager',
    subtitle: 'Certified Human Resources Manager',
    description:
      'Sertifikasi BNSP untuk tingkat manajer sumber daya manusia yang mencakup 15 unit kompetensi strategis mulai dari grading jabatan hingga program suksesi.',
    singlePrice: {
      original: 'Rp.4.125.000',
      promo: 'Rp.3.100.000',
      note: 'Promo berlaku — 2027 · Admin 081235804004',
    },
    competencyUnits: [
      { no: 1, title: 'Menyusun Uraian Jabatan', evidence: 'Job Description' },
      {
        no: 2,
        title: 'Melaksanakan analisis beban kerja',
        evidence: 'Laporan Hasil Analisis Beban Kerja (dari salah satu jabatan)',
      },
      {
        no: 3,
        title: 'Menyusun standar Operasional prosedur (SOP) MSDM',
        evidence: 'SOP MSDM (salah satu dari 9 pilar MSDM)',
      },
      { no: 4, title: 'Menyusun Grading jabatan', evidence: 'Struktur dan skala upah' },
      {
        no: 5,
        title: 'Mengelola Proses Perumusan Indikator Kinerja Individu',
        evidence: 'Key Performance Indikator (KPI)',
      },
      {
        no: 6,
        title: 'Menyusun Kebutuhan Pembelajaran dan Pengembangan',
        evidence: 'TNA; Program Pelatihan',
      },
      {
        no: 7,
        title: 'Merumuskan Strategi dan Kebijakan MSDM',
        evidence: 'Strategi kebijakan MSDM atau Program Kerja',
      },
      {
        no: 8,
        title: 'Merumuskan Proses Bisnis serta Tugas dan Fungsi Organisasi',
        evidence: 'Alur proses bisnis organisasi',
      },
      { no: 9, title: 'Menyusun Kebutuhan SDM', evidence: 'Man Power Planning (MPP)' },
      { no: 10, title: 'Menyusun Sistem Remunerasi', evidence: 'Struktur dan Skala Upah' },
      {
        no: 11,
        title: 'Menentukan Upah Kerja',
        evidence: 'Laporan Analisa SK Regulator tentang UMP; Salary Adjustment Report',
      },
      {
        no: 12,
        title: 'Merancang Program Pembelajaran dan Pengembangan',
        evidence: 'TNA; Training Matriks',
      },
      {
        no: 13,
        title: 'Menyusun Peraturan Perusahaan dan/atau PKB',
        evidence: 'PP atau PKB yang telah disahkan Disnaker',
      },
      {
        no: 14,
        title: 'Membangun Komunikasi Organisasi yang Efektif',
        evidence: 'MOM; Media Komunikasi (misal: email, dll)',
      },
      { no: 15, title: 'Mengelola Program Sukesi', evidence: 'Succession Plan (Program Sukses)' },
    ],
    metaNotes: ['Mitra: BNSP · ASPHRI · LSP MSDM ASPHRI'],
    flyerImageUrl: '/assets/aistudio/Skema_HR_Manager_17e99f8a.png',
    instagramUrl:
      'https://www.instagram.com/p/DY7ddIjJ7PZ/?utm_source=ig_web_copy_link&hvrq=MzRlODBiNWFlZA==&avpt=MzRlODBiNWFlZA==',
    interest: 'pelatihan',
    ctaLabel: 'Daftar Skema Manager',
  },
];

export const HR_SERVICES_OVERVIEW: FlyerProductItem = {
  id: 'informasi-layanan-hr',
  number: 'KATALOG',
  title: 'Informasi Layanan — Solusi HR Terintegrasi',
  subtitle: 'Building Great People · Building Stronger Future',
  description:
    'Solusi HR terintegrasi untuk meningkatkan kinerja, kompetensi, dan daya saing SDM Anda. Fokus kami: People · Process · Performance · Profit.',
  bulletItems: [
    {
      title: '01. Online Psikotes',
      detail: 'Seleksi lebih akurat, cepat dan berbasis psikologi.',
    },
    {
      title: '02. Skala & Struktur Upah',
      detail: 'Struktur kompensasi adil, kompetitif dan sesuai regulasi.',
    },
    {
      title: '03. Inhouse Softskill (Full Cycle)',
      detail: 'Pengembangan softskill komprehensif untuk kinerja optimal.',
    },
    {
      title: '04. Talent Management System',
      detail: 'Kelola talenta terbaik untuk pertumbuhan berkelanjutan.',
    },
    {
      title: '05. Performance Management System',
      detail: 'Sistem penilaian kinerja terukur, objektif dan berorientasi hasil.',
    },
    {
      title: '06. Training (Kompetensi / Softskill)',
      detail: 'Tingkatkan kompetensi dan softskill sesuai kebutuhan organisasi.',
    },
    {
      title: '07. Termination Management',
      detail: 'Kelola proses akhir hubungan kerja secara profesional dan sesuai regulasi.',
    },
  ],
  metaNotes: ['People Development · Talent Management · Performance Excellence · Admin: 081235804004'],
  flyerImageUrl: '/assets/aistudio/Kon-HR_Services_fd4db114.png',
  instagramUrl:
    'https://www.instagram.com/p/DY9_6sUpJke/?utm_source=ig_web_copy_link&bqrl=MzRlODBiNWFlZA==&avpt=MzRlODBiNWFlZA==',
  interest: 'kemitraan',
  ctaLabel: 'Diskusikan Kebutuhan HR',
};

export const CONSULTING_AND_SOFTWARE: FlyerProductItem[] = [
  {
    id: 'hr-consultant',
    number: '01.',
    title: 'HR Consultant — Paket Layanan SDM',
    subtitle: 'Praktis Aplikatif · Berdampak Terukur · Ahli Berpengalaman 15+ Tahun',
    description:
      'Solusi konsultan dan pelatihan SDM yang tepat untuk kinerja unggul dan perusahaan berdaya saing. Kami juga melayani project consultant SDM lainnya sesuai kebutuhan perusahaan.',
    projectRows: [
      { service: 'Online Psikotes', method: 'Psikotes Online', duration: 'Sesuai kebutuhan' },
      {
        service: 'Skala & Struktur Upah',
        method: 'Dua Titik; Point Factor',
        duration: '2 s.d 4 bulan',
      },
      {
        service: 'Inhouse Softskill (Full Cycle)',
        method: 'Berfokus kepada perubahan perilaku',
        duration: '3 bulan',
      },
      {
        service: 'Talent Management System',
        method: 'Learning Concept & Managerial Skill Model',
        duration: '4 bulan',
      },
      {
        service: 'Performance Management System',
        method: 'Balanced Scorecard',
        duration: '1 tahun',
      },
      {
        service: 'Training (Kompetensi Softskill)',
        method:
          'Peningkatan kompetensi (Knowledge, Skill, Attitude): kompetensi dasar, generic, kompetensi dan assessment',
        duration: 'Half & full day pelatihan',
      },
      {
        service: 'Termination Management',
        method: 'Penyelesaian permasalahan hubungan industrial (Industrial Relation)',
        duration: 'Project',
      },
    ],
    metaNotes: ['Expert · Trusted · Impactful · Admin: 081235804004'],
    flyerImageUrl: '/assets/aistudio/Kon-SERVICE_2fa85e24.png',
    instagramUrl:
      'https://www.instagram.com/p/DY-AzEXJIcR/?utm_source=ig_web_copy_link&jplx=MzRlODBiNWFlZA==&avpt=MzRlODBiNWFlZA==',
    interest: 'kemitraan',
    ctaLabel: 'Minta Proposal HR',
  },
  {
    id: 'financial-consultant',
    number: '02.',
    title: 'Konsultan Financial',
    subtitle: 'Layanan Corporate Finance',
    description:
      'Layanan Corporate Finance yang membantu perusahaan menata, merapikan praktik, dan mengimplementasikan strategi keuangan untuk keputusan bisnis yang lebih baik dan tepat.',
    bulletItems: [
      {
        title: 'Fusi & Akuisisi',
        detail:
          'Membantu perusahaan menentukan strategi pertumbuhan melalui M&A, integrasi, dan penilaian bisnis.',
      },
      {
        title: 'Strategi Investasi',
        detail:
          'Memberi rekomendasi investasi terbaik dan strategi pertumbuhan berdasarkan analisis mendalam.',
      },
      {
        title: 'Analisis & Penilaian',
        detail:
          'Melakukan analisis menyeluruh untuk mendukung keputusan yang lebih akurat dan tepat.',
      },
      {
        title: 'Pengelolaan Risiko',
        detail:
          'Mengidentifikasi dan mengelola risiko keuangan agar perusahaan tetap stabil dan aman.',
      },
      {
        title: 'Valuasi & Startup',
        detail:
          'Menentukan nilai perusahaan dan mendukung pertumbuhan bisnis yang berkelanjutan.',
      },
    ],
    metaNotes: ['Kontak: 081235804004 · @Karierkuofficial · Karierku.com'],
    flyerImageUrl: '/assets/aistudio/Kon-FIN_6e36ede8.png',
    instagramUrl:
      'https://www.instagram.com/p/DZFauMPJcmh/?utm_source=ig_web_copy_link&jplx=MzRlODBiNWFlZA==&avpt=MzRlODBiNWFlZA==',
    interest: 'kemitraan',
    ctaLabel: 'Konsultasi Keuangan',
  },
  {
    id: 'it-consultant',
    number: '03.',
    title: 'IT Consultant — Transformasi Digital',
    subtitle: 'Solusi IT untuk Bisnis Masa Depan · Pengalaman 10+ Tahun',
    description:
      'Kami IT Team Karierku menjadi mitra bisnis Anda dalam membangun digitalisasi — dari konvensional ke digital secara terencana dan efisien.',
    bulletItems: [
      {
        title: 'Mitra Strategis IT',
        detail: 'Pendampingan penuh dari ide hingga eksekusi.',
      },
      {
        title: 'Pembuatan Software Kustom',
        detail: 'Sistem yang dibuat khusus untuk kebutuhan bisnis Anda.',
      },
      {
        title: 'Rekomendasi Sistem Matang',
        detail: 'Persiapan transformasi yang terencana dan efisien.',
      },
    ],
    metaNotes: ['Konsultasi GRATIS lewat DM @Karierkuofficial · Pengalaman 10+ Tahun'],
    flyerImageUrl: '/assets/aistudio/Kon-IT_a91d0f9b.png',
    instagramUrl:
      'https://www.instagram.com/p/DZBgJx2yijC/?utm_source=ig_web_copy_link&fqnt=MzRlODBiNWFlZA==&avpt=MzRlODBiNWFlZA==',
    interest: 'kemitraan',
    ctaLabel: 'Konsultasi IT',
  },
  {
    id: 'legal-consultant',
    number: '04.',
    title: 'Layanan Konsultasi Hukum',
    subtitle: 'Solusi Hukum Prima · PFP (Prima Farah Persada & Partners)',
    description:
      'Layanan hukum profesional (UU No. 18 Tahun 2003), Est. 2016 dengan 250+ kasus selesai. Cakupan layanan: Korporasi (Business), Pidana (Criminal), Perdata (Civil), Keluarga (Family), HKI (IPR), Perbankan (Banking), Ketenagakerjaan (Labor), dll.',
    bulletItems: [
      {
        title: 'Non-Litigasi (Luar Pengadilan)',
        detail: 'Negosiasi & mediasi, serta konsultasi korporasi.',
      },
      {
        title: 'Litigasi (Dalam Pengadilan)',
        detail: 'Beracara di pengadilan dan penyelesaian sengketa hukum.',
      },
      {
        title: 'Kewajiban Sosial (Pro Bono)',
        detail: 'Bantuan hukum cuma-cuma bagi yang kurang mampu.',
      },
    ],
    metaNotes: [
      'Konsultasi awal online tersedia (untuk tindakan formal butuh advokat resmi) · 081235804004',
    ],
    flyerImageUrl: '/assets/aistudio/Kon-LAW_5da4efcd.png',
    instagramUrl:
      'https://www.instagram.com/p/DZBgTVhJKVs/?utm_source=ig_web_copy_link&fqnt=MzRlODBiNWFlZA==&avpt=MzRlODBiNWFlZA==',
    interest: 'kemitraan',
    ctaLabel: 'Konsultasi Hukum',
  },
  {
    id: 'software-system',
    number: '05.',
    title: 'Software / System Karierku',
    subtitle: 'Materi Product Karierku (System / Software)',
    description:
      'Produk teknologi Karierku dirancang untuk mendukung perusahaan bekerja lebih efisien, terstruktur, dan berbasis data.',
    bulletItems: [
      {
        title: 'Psikotes Online',
        detail:
          'Solusi tes psikologi online yang praktis untuk rekrutmen, promosi, dan pengembangan karyawan di berbagai industri.',
      },
      {
        title: 'KPI / Performance Review System',
        detail:
          'Sistem untuk membantu perusahaan mengelola KPI dan penilaian kinerja karyawan secara terstruktur, objektif, dan berbasis evaluasi realtime.',
      },
      {
        title: 'LMS (Learning Management System)',
        detail:
          'Platform pembelajaran online untuk pelatihan, pengembangan kompetensi, dan manajemen kelas yang fleksibel dan efisien.',
      },
      {
        title: 'Payroll System',
        detail:
          'Sistem penggajian yang membantu perusahaan mengelola data karyawan dan proses payroll secara akurat dan otomatis.',
      },
    ],
    metaNotes: ['Kontak: 081235804004 · @Karierkuofficial · Karierku.com'],
    flyerImageUrl: '/assets/aistudio/Kon-SOFT_48184926.png',
    instagramUrl:
      'https://www.instagram.com/p/DZFbLCqJlyr/?utm_source=ig_web_copy_link&hvrq=MzRlODBiNWFlZA==&avpt=MzRlODBiNWFlZA==',
    interest: 'kemitraan',
    ctaLabel: 'Minta Demo Software',
  },
];
