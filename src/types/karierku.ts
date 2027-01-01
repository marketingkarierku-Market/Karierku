export type EventCategory = 'pelatihan' | 'seminar' | 'webinar' | 'event';
export type EventFormat = 'offline' | 'online' | 'hybrid';
export type Quarter = 'Q1' | 'Q2' | 'Q3' | 'Q4';
export type EventStatus = 'rencana' | 'persiapan' | 'terjadwal' | 'selesai';
export type InquiryInterest = EventCategory | 'kemitraan';
export type InquiryQuarter = Quarter | 'fleksibel';
export type InquiryStatus = 'baru' | 'ditinjau' | 'dijadwalkan';
export type ProgramType = 'sertifikasi_bnsp' | EventCategory;
export type RegistrationStatus = 'baru' | 'terkonfirmasi' | 'terdaftar' | 'dibatalkan';
export type AdminRole = 'super_admin' | 'editor' | 'viewer';
export type CmsSection = 'bnsp_overview' | 'bnsp_scheme' | 'hr_services' | 'consulting_software';
export type JobCategory =
  | 'hr_admin'
  | 'it_digital'
  | 'sales_marketing'
  | 'finance'
  | 'operations'
  | 'engineering'
  | 'lainnya';
export type JobEmploymentType =
  | 'full_time'
  | 'part_time'
  | 'contract'
  | 'internship'
  | 'freelance';
export type JobWorkMode = 'onsite' | 'remote' | 'hybrid';
export type JobStatus = 'aktif' | 'draft' | 'ditutup';

export interface AdminRecord {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
  createdAt?: unknown;
}

export interface AdminFormInput {
  uid: string;
  email: string;
  displayName: string;
  role: AdminRole;
}

export interface CmsItemRecord {
  id: string;
  section: CmsSection;
  displayOrder: number;
  numberLabel: string;
  title: string;
  subtitle: string;
  description: string;
  promoPrice: string;
  originalPrice: string;
  flyerImageUrl: string;
  instagramUrl: string;
  interest: InquiryInterest;
  ctaLabel: string;
  isPublished: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CmsItemFormInput {
  section: CmsSection;
  displayOrder: number;
  numberLabel: string;
  title: string;
  subtitle: string;
  description: string;
  promoPrice: string;
  originalPrice: string;
  flyerImageUrl: string;
  instagramUrl: string;
  interest: InquiryInterest;
  ctaLabel: string;
  isPublished: boolean;
}

export interface Event2027Record {
  id: string;
  ownerId: string;
  title: string;
  category: EventCategory;
  format: EventFormat;
  quarter: Quarter;
  month: number;
  dateStart: string;
  dateEnd: string;
  location: string;
  speakerOrPartner: string;
  picName: string;
  targetAudience: string;
  targetAttendees: number;
  budgetIdr: number;
  status: EventStatus;
  summary: string;
  isPublished: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
  isPreviewOnly?: boolean;
}

export interface EventFormInput {
  title: string;
  category: EventCategory;
  format: EventFormat;
  quarter: Quarter;
  month: number;
  dateStart: string;
  dateEnd: string;
  location: string;
  speakerOrPartner: string;
  picName: string;
  targetAudience: string;
  targetAttendees: number;
  budgetIdr: number;
  status: EventStatus;
  summary: string;
  isPublished: boolean;
}

export interface InquiryRecord {
  id: string;
  fullName: string;
  organization: string;
  email: string;
  phone: string;
  interestType: InquiryInterest;
  preferredQuarter: InquiryQuarter;
  message: string;
  status: InquiryStatus;
  createdAt?: unknown;
}

export interface InquiryFormInput {
  fullName: string;
  organization: string;
  email: string;
  phone: string;
  interestType: InquiryInterest;
  preferredQuarter: InquiryQuarter;
  message: string;
}

export interface RegistrationRecord {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  organization: string;
  programType: ProgramType;
  selectedPackage: string;
  eventId: string;
  attendanceMode: EventFormat;
  participantCount: number;
  preferredSchedule: string;
  notes: string;
  status: RegistrationStatus;
  createdAt?: unknown;
}

export interface RegistrationFormInput {
  fullName: string;
  email: string;
  phone: string;
  organization: string;
  programType: ProgramType;
  selectedPackage: string;
  eventId: string;
  attendanceMode: EventFormat;
  participantCount: number;
  preferredSchedule: string;
  notes: string;
}

export interface JobVacancyRecord {
  id: string;
  ownerId: string;
  title: string;
  companyName: string;
  category: JobCategory;
  employmentType: JobEmploymentType;
  workMode: JobWorkMode;
  location: string;
  salaryRange: string;
  deadline: string;
  summary: string;
  requirements: string;
  applyUrl: string;
  applyEmail: string;
  applyWhatsapp: string;
  status: JobStatus;
  isPublished: boolean;
  companyId?: string;
  companyLogoUrl?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
  isPreviewOnly?: boolean;
}

export interface JobVacancyFormInput {
  title: string;
  companyName: string;
  category: JobCategory;
  employmentType: JobEmploymentType;
  workMode: JobWorkMode;
  location: string;
  salaryRange: string;
  deadline: string;
  summary: string;
  requirements: string;
  applyUrl: string;
  applyEmail: string;
  applyWhatsapp: string;
  status: JobStatus;
  isPublished: boolean;
  companyId?: string;
  companyLogoUrl?: string;
}

// Validation constraints synchronized verbatim with firebase-blueprint.json & firestore.rules
export const BLUEPRINT_LIMITS = {
  idRegex: /^[a-zA-Z0-9_\-]+$/,
  date2027Regex: /^2027-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/,
  emailRegex: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  titleMin: 3,
  titleMax: 140,
  locationMin: 2,
  locationMax: 160,
  speakerMax: 160,
  picMin: 2,
  picMax: 100,
  audienceMin: 2,
  audienceMax: 160,
  attendeesMin: 1,
  attendeesMax: 100000,
  budgetMin: 0,
  budgetMax: 10000000000,
  summaryMax: 600,
  fullNameMin: 2,
  fullNameMax: 120,
  organizationMin: 2,
  organizationMax: 140,
  emailMin: 5,
  emailMax: 160,
  phoneMax: 32,
  phoneMin: 6,
  messageMin: 10,
  messageMax: 1000,
  packageMin: 3,
  packageMax: 160,
  scheduleMax: 120,
  notesMax: 600,
  participantCountMin: 1,
  participantCountMax: 500,
  cmsNumberLabelMax: 24,
  cmsTitleMin: 2,
  cmsTitleMax: 140,
  cmsSubtitleMax: 200,
  cmsDescriptionMax: 1000,
  cmsPriceMax: 60,
  cmsUrlMax: 500,
  cmsCtaMax: 60,
  cmsOrderMin: 0,
  cmsOrderMax: 1000,
  safeAssetUrlRegex: /^$|^\/assets\/[^\s]+$|^https:\/\/[^\s]+$/,
  safeHttpsUrlRegex: /^$|^https:\/\/[^\s]+$/,
  jobDeadlineRegex: /^20[2-3][0-9]-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/,
  jobWhatsappRegex: /^$|^[0-9+\-\s()]+$/,
  jobTitleMin: 3,
  jobTitleMax: 140,
  jobCompanyMin: 2,
  jobCompanyMax: 140,
  jobLocationMin: 2,
  jobLocationMax: 120,
  jobSalaryMax: 80,
  jobSummaryMin: 10,
  jobSummaryMax: 1200,
  jobRequirementsMax: 1200,
  jobUrlMax: 500,
  jobEmailMax: 160,
  jobWhatsappMax: 32,
} as const;

export const ADMIN_EMAIL = 'marketingkarierku@gmail.com';

export const ADMIN_ROLE_LABELS: Record<AdminRole, string> = {
  super_admin: 'Super Admin',
  editor: 'Editor Konten & Event',
  viewer: 'Viewer Laporan',
};

export const ADMIN_ROLE_DESCRIPTIONS: Record<AdminRole, string> = {
  super_admin: 'Akses penuh: kelola tim & peran admin, menu CMS, jadwal 2027, pendaftar, pesan, dan ekspor laporan.',
  editor: 'Kelola menu CMS, tambah/ubah jadwal Master 2027, perbarui status pendaftar & pesan, serta ekspor laporan.',
  viewer: 'Hanya baca: akses dashboard laporan database, tabel event, pendaftar, pesan, dan ekspor CSV/PDF.',
};

export const CMS_SECTION_LABELS: Record<CmsSection, string> = {
  bnsp_overview: 'Ringkasan Sertifikasi BNSP',
  bnsp_scheme: 'Skema Sertifikasi HR (BNSP)',
  hr_services: 'Solusi HR Terintegrasi',
  consulting_software: 'Konsultan & Software',
};

export const CATEGORY_LABELS: Record<EventCategory, string> = {
  pelatihan: 'Pelatihan',
  seminar: 'Seminar',
  webinar: 'Webinar',
  event: 'Event',
};

export const FORMAT_LABELS: Record<EventFormat, string> = {
  offline: 'Offline',
  online: 'Online',
  hybrid: 'Hybrid',
};

export const STATUS_LABELS: Record<EventStatus, string> = {
  rencana: 'Rencana',
  persiapan: 'Persiapan',
  terjadwal: 'Terjadwal',
  selesai: 'Selesai',
};

export const INQUIRY_STATUS_LABELS: Record<InquiryStatus, string> = {
  baru: 'Baru',
  ditinjau: 'Ditinjau',
  dijadwalkan: 'Dijadwalkan',
};

export const INTEREST_LABELS: Record<InquiryInterest, string> = {
  pelatihan: 'Pelatihan',
  seminar: 'Seminar',
  webinar: 'Webinar',
  event: 'Event',
  kemitraan: 'Kemitraan',
};

export const PROGRAM_TYPE_LABELS: Record<ProgramType, string> = {
  sertifikasi_bnsp: 'Sertifikasi BNSP 2027',
  pelatihan: 'Pelatihan / Bootcamp',
  seminar: 'Seminar',
  webinar: 'Webinar',
  event: 'Event / Summit',
};

export const REGISTRATION_STATUS_LABELS: Record<RegistrationStatus, string> = {
  baru: 'Baru',
  terkonfirmasi: 'Terkonfirmasi',
  terdaftar: 'Terdaftar',
  dibatalkan: 'Dibatalkan',
};

export const JOB_CATEGORY_LABELS: Record<JobCategory, string> = {
  hr_admin: 'HR & Administrasi',
  it_digital: 'IT & Digital',
  sales_marketing: 'Sales & Marketing',
  finance: 'Keuangan & Pajak',
  operations: 'Operasional & Event',
  engineering: 'Teknik & Produksi',
  lainnya: 'Lainnya',
};

export const JOB_TYPE_LABELS: Record<JobEmploymentType, string> = {
  full_time: 'Full-Time',
  part_time: 'Part-Time',
  contract: 'Kontrak',
  internship: 'Magang',
  freelance: 'Freelance',
};

export const JOB_WORK_MODE_LABELS: Record<JobWorkMode, string> = {
  onsite: 'Onsite (WFO)',
  remote: 'Remote (WFH)',
  hybrid: 'Hybrid',
};

export const JOB_STATUS_LABELS: Record<JobStatus, string> = {
  aktif: 'Aktif',
  draft: 'Draft',
  ditutup: 'Ditutup',
};

export const MONTH_NAMES_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
] as const;

export const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
] as const;

export function getQuarterFromMonth(month: number): Quarter {
  if (month <= 3) return 'Q1';
  if (month <= 6) return 'Q2';
  if (month <= 9) return 'Q3';
  return 'Q4';
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(amount);
}

export function formatRupiahCompact(amount: number): string {
  if (amount >= 1_000_000_000) {
    return `Rp ${(amount / 1_000_000_000).toFixed(1).replace('.', ',')} M`;
  }
  if (amount >= 1_000_000) {
    return `Rp ${Math.round(amount / 1_000_000)} Jt`;
  }
  return formatRupiah(amount);
}

export function formatNumberId(value: number): string {
  return new Intl.NumberFormat('id-ID').format(value);
}

export function formatDateRangeId(dateStart: string, dateEnd: string): string {
  if (!BLUEPRINT_LIMITS.date2027Regex.test(dateStart)) return dateStart;
  const [, m1, d1] = dateStart.split('-').map(Number);
  const startMonth = MONTH_SHORT_ID[m1 - 1];
  if (!BLUEPRINT_LIMITS.date2027Regex.test(dateEnd) || dateStart === dateEnd) {
    return `${d1} ${startMonth} 2027`;
  }
  const [, m2, d2] = dateEnd.split('-').map(Number);
  const endMonth = MONTH_SHORT_ID[m2 - 1];
  if (m1 === m2) {
    return `${d1}–${d2} ${startMonth} 2027`;
  }
  return `${d1} ${startMonth} – ${d2} ${endMonth} 2027`;
}

export function validateEventInput(input: EventFormInput): string | null {
  const title = input.title.trim();
  if (title.length < BLUEPRINT_LIMITS.titleMin || title.length > BLUEPRINT_LIMITS.titleMax) {
    return `Judul event harus ${BLUEPRINT_LIMITS.titleMin}–${BLUEPRINT_LIMITS.titleMax} karakter.`;
  }
  if (!BLUEPRINT_LIMITS.date2027Regex.test(input.dateStart)) {
    return 'Tanggal mulai harus berada di tahun 2027 (format YYYY-MM-DD).';
  }
  if (!BLUEPRINT_LIMITS.date2027Regex.test(input.dateEnd)) {
    return 'Tanggal selesai harus berada di tahun 2027 (format YYYY-MM-DD).';
  }
  if (input.dateStart > input.dateEnd) {
    return 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.';
  }
  const loc = input.location.trim();
  if (loc.length < BLUEPRINT_LIMITS.locationMin || loc.length > BLUEPRINT_LIMITS.locationMax) {
    return `Lokasi/platform harus ${BLUEPRINT_LIMITS.locationMin}–${BLUEPRINT_LIMITS.locationMax} karakter.`;
  }
  if (input.speakerOrPartner.trim().length > BLUEPRINT_LIMITS.speakerMax) {
    return `Pembicara/mitra maksimal ${BLUEPRINT_LIMITS.speakerMax} karakter.`;
  }
  const pic = input.picName.trim();
  if (pic.length < BLUEPRINT_LIMITS.picMin || pic.length > BLUEPRINT_LIMITS.picMax) {
    return `Nama PIC harus ${BLUEPRINT_LIMITS.picMin}–${BLUEPRINT_LIMITS.picMax} karakter.`;
  }
  const audience = input.targetAudience.trim();
  if (audience.length < BLUEPRINT_LIMITS.audienceMin || audience.length > BLUEPRINT_LIMITS.audienceMax) {
    return `Target peserta harus ${BLUEPRINT_LIMITS.audienceMin}–${BLUEPRINT_LIMITS.audienceMax} karakter.`;
  }
  if (
    !Number.isInteger(input.targetAttendees) ||
    input.targetAttendees < BLUEPRINT_LIMITS.attendeesMin ||
    input.targetAttendees > BLUEPRINT_LIMITS.attendeesMax
  ) {
    return `Jumlah target peserta harus bilangan bulat ${BLUEPRINT_LIMITS.attendeesMin}–${formatNumberId(BLUEPRINT_LIMITS.attendeesMax)}.`;
  }
  if (
    !Number.isInteger(input.budgetIdr) ||
    input.budgetIdr < BLUEPRINT_LIMITS.budgetMin ||
    input.budgetIdr > BLUEPRINT_LIMITS.budgetMax
  ) {
    return 'Estimasi biaya harus bilangan bulat tidak negatif (maksimal Rp 10 miliar).';
  }
  if (input.summary.trim().length > BLUEPRINT_LIMITS.summaryMax) {
    return `Ringkasan maksimal ${BLUEPRINT_LIMITS.summaryMax} karakter.`;
  }
  return null;
}

export function validateInquiryInput(input: InquiryFormInput): string | null {
  if (
    input.fullName.trim().length < BLUEPRINT_LIMITS.fullNameMin ||
    input.fullName.trim().length > BLUEPRINT_LIMITS.fullNameMax
  ) {
    return 'Nama lengkap wajib diisi (2–120 karakter).';
  }
  if (
    input.organization.trim().length < BLUEPRINT_LIMITS.organizationMin ||
    input.organization.trim().length > BLUEPRINT_LIMITS.organizationMax
  ) {
    return 'Instansi / perusahaan wajib diisi (2–140 karakter).';
  }
  const emailErr = validateStrictEmail(input.email);
  if (emailErr) {
    return emailErr;
  }
  if (input.phone.trim().length > BLUEPRINT_LIMITS.phoneMax) {
    return 'Nomor telepon terlalu panjang (maksimal 32 karakter).';
  }
  if (
    input.message.trim().length < BLUEPRINT_LIMITS.messageMin ||
    input.message.trim().length > BLUEPRINT_LIMITS.messageMax
  ) {
    return 'Pesan atau rincian usulan minimal 10 karakter (maksimal 1.000 karakter).';
  }
  return null;
}

export function validateRegistrationInput(input: RegistrationFormInput): string | null {
  if (
    input.fullName.trim().length < BLUEPRINT_LIMITS.fullNameMin ||
    input.fullName.trim().length > BLUEPRINT_LIMITS.fullNameMax
  ) {
    return 'Nama lengkap peserta wajib diisi (2–120 karakter).';
  }
  const emailErr = validateStrictEmail(input.email);
  if (emailErr) {
    return emailErr;
  }
  const phone = input.phone.trim();
  if (phone.length < BLUEPRINT_LIMITS.phoneMin || phone.length > BLUEPRINT_LIMITS.phoneMax) {
    return 'Nomor WhatsApp / telepon wajib diisi (6–32 karakter).';
  }
  if (input.organization.trim().length > BLUEPRINT_LIMITS.organizationMax) {
    return 'Nama instansi/perusahaan maksimal 140 karakter.';
  }
  const pkg = input.selectedPackage.trim();
  if (pkg.length < BLUEPRINT_LIMITS.packageMin || pkg.length > BLUEPRINT_LIMITS.packageMax) {
    return 'Pilih atau tuliskan paket pelatihan/seminar/event yang ingin diikuti.';
  }
  if (
    !Number.isInteger(input.participantCount) ||
    input.participantCount < BLUEPRINT_LIMITS.participantCountMin ||
    input.participantCount > BLUEPRINT_LIMITS.participantCountMax
  ) {
    return 'Jumlah peserta harus bilangan bulat antara 1 sampai 500.';
  }
  if (input.preferredSchedule.trim().length > BLUEPRINT_LIMITS.scheduleMax) {
    return 'Jadwal pilihan maksimal 120 karakter.';
  }
  if (input.notes.trim().length > BLUEPRINT_LIMITS.notesMax) {
    return 'Catatan tambahan maksimal 600 karakter.';
  }
  return null;
}

export function exportRegistrationsCsv(registrations: RegistrationRecord[]): void {
  const headers = [
    'ID',
    'Nama Peserta',
    'Email',
    'WhatsApp / Telepon',
    'Instansi / Kampus',
    'Kategori Program',
    'Paket Pilihan',
    'Mode Kehadiran',
    'Jumlah Peserta',
    'Jadwal Pilihan',
    'Status',
    'Catatan',
  ];

  const rows = registrations.map((r) => [
    r.id,
    r.fullName,
    r.email,
    r.phone,
    r.organization,
    PROGRAM_TYPE_LABELS[r.programType],
    r.selectedPackage,
    FORMAT_LABELS[r.attendanceMode],
    r.participantCount,
    r.preferredSchedule,
    REGISTRATION_STATUS_LABELS[r.status],
    r.notes,
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
      .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Karierku-Pendaftar-Peserta-2027.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function escapeCsvCell(value: string | number | boolean): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function exportEventsCsv(events: Event2027Record[]): void {
  const headers = [
    'ID',
    'Judul Program',
    'Kategori',
    'Format',
    'Kuartal',
    'Bulan',
    'Tanggal Mulai',
    'Tanggal Selesai',
    'Lokasi / Platform',
    'Pembicara / Mitra',
    'PIC Karierku',
    'Segmen Peserta',
    'Target Peserta',
    'Estimasi Biaya (IDR)',
    'Status',
    'Publikasi',
    'Ringkasan',
  ];

  const rows = events.map((ev) => [
    ev.id,
    ev.title,
    CATEGORY_LABELS[ev.category],
    FORMAT_LABELS[ev.format],
    ev.quarter,
    MONTH_NAMES_ID[ev.month - 1] ?? ev.month,
    ev.dateStart,
    ev.dateEnd,
    ev.location,
    ev.speakerOrPartner,
    ev.picName,
    ev.targetAudience,
    ev.targetAttendees,
    ev.budgetIdr,
    STATUS_LABELS[ev.status],
    ev.isPublished ? 'Publik' : 'Draft',
    ev.summary,
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
      .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Karierku-Master-Event-2027.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function validateAdminInput(input: AdminFormInput): string | null {
  const uid = input.uid.trim();
  if (!uid || uid.length > 128 || !BLUEPRINT_LIMITS.idRegex.test(uid)) {
    return 'UID Firebase wajib valid (huruf, angka, _ atau -, maksimal 128 karakter).';
  }
  const emailErr = validateStrictEmail(input.email);
  if (emailErr) {
    return `Email admin tidak valid: ${emailErr}`;
  }
  const name = input.displayName.trim();
  if (name.length < BLUEPRINT_LIMITS.fullNameMin || name.length > BLUEPRINT_LIMITS.fullNameMax) {
    return 'Nama tampilan admin wajib diisi (2–120 karakter).';
  }
  if (!['super_admin', 'editor', 'viewer'].includes(input.role)) {
    return 'Peran akses admin tidak valid.';
  }
  return null;
}

export function validateCmsItemInput(input: CmsItemFormInput): string | null {
  const title = input.title.trim();
  if (title.length < BLUEPRINT_LIMITS.cmsTitleMin || title.length > BLUEPRINT_LIMITS.cmsTitleMax) {
    return 'Judul menu/produk wajib diisi (2–140 karakter).';
  }
  if (input.numberLabel.trim().length > BLUEPRINT_LIMITS.cmsNumberLabelMax) {
    return 'Label nomor maksimal 24 karakter.';
  }
  if (input.subtitle.trim().length > BLUEPRINT_LIMITS.cmsSubtitleMax) {
    return 'Subjudul maksimal 200 karakter.';
  }
  if (input.description.trim().length > BLUEPRINT_LIMITS.cmsDescriptionMax) {
    return 'Deskripsi maksimal 1.000 karakter.';
  }
  if (
    input.promoPrice.trim().length > BLUEPRINT_LIMITS.cmsPriceMax ||
    input.originalPrice.trim().length > BLUEPRINT_LIMITS.cmsPriceMax
  ) {
    return 'Teks harga maksimal 60 karakter.';
  }
  const imgUrl = input.flyerImageUrl.trim();
  if (
    imgUrl.length > BLUEPRINT_LIMITS.cmsUrlMax ||
    !BLUEPRINT_LIMITS.safeAssetUrlRegex.test(imgUrl)
  ) {
    return 'URL gambar flyer harus kosong, diawali /assets/, atau https://.';
  }
  const igUrl = input.instagramUrl.trim();
  if (
    igUrl.length > BLUEPRINT_LIMITS.cmsUrlMax ||
    !BLUEPRINT_LIMITS.safeHttpsUrlRegex.test(igUrl)
  ) {
    return 'URL Instagram harus kosong atau diawali https://.';
  }
  if (input.ctaLabel.trim().length > BLUEPRINT_LIMITS.cmsCtaMax) {
    return 'Label tombol maksimal 60 karakter.';
  }
  if (
    !Number.isInteger(input.displayOrder) ||
    input.displayOrder < BLUEPRINT_LIMITS.cmsOrderMin ||
    input.displayOrder > BLUEPRINT_LIMITS.cmsOrderMax
  ) {
    return 'Urutan tampil harus bilangan bulat antara 0 dan 1.000.';
  }
  return null;
}

export function exportInquiriesCsv(inquiries: InquiryRecord[]): void {
  const headers = [
    'ID',
    'Nama Lengkap',
    'Instansi / Perusahaan',
    'Email',
    'Telepon / WA',
    'Topik / Layanan',
    'Kuartal Pilihan',
    'Status',
    'Pesan',
  ];

  const rows = inquiries.map((inq) => [
    inq.id,
    inq.fullName,
    inq.organization,
    inq.email,
    inq.phone,
    INTEREST_LABELS[inq.interestType],
    inq.preferredQuarter,
    INQUIRY_STATUS_LABELS[inq.status],
    inq.message,
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
      .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Karierku-Kemitraan-Pesan-2027.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportReportSummaryCsv(
  events: Event2027Record[],
  registrations: RegistrationRecord[],
  inquiries: InquiryRecord[],
): void {
  const totalBudget = events.reduce((acc, ev) => acc + ev.budgetIdr, 0);
  const totalTarget = events.reduce((acc, ev) => acc + ev.targetAttendees, 0);
  const totalRegisteredSeats = registrations.reduce((acc, r) => acc + r.participantCount, 0);

  const lines: (string | number)[][] = [
    ['LAPORAN DATABASE KARIERKU 2027'],
    ['Bagian', 'Indikator', 'Nilai'],
    ['Ringkasan Utama', 'Total Agenda Event 2027', events.length],
    ['Ringkasan Utama', 'Total Target Peserta Event', totalTarget],
    ['Ringkasan Utama', 'Total Estimasi Biaya (IDR)', totalBudget],
    ['Ringkasan Utama', 'Total Pengajuan Pendaftaran', registrations.length],
    ['Ringkasan Utama', 'Total Kursi Peserta Terdaftar', totalRegisteredSeats],
    ['Ringkasan Utama', 'Total Pesan & Kemitraan', inquiries.length],
    [],
    ['EVENT PER KUARTAL', 'Jumlah Agenda', 'Target Peserta', 'Estimasi Biaya (IDR)'],
  ];

  (['Q1', 'Q2', 'Q3', 'Q4'] as Quarter[]).forEach((q) => {
    const qEvents = events.filter((ev) => ev.quarter === q);
    lines.push([
      q,
      qEvents.length,
      qEvents.reduce((acc, ev) => acc + ev.targetAttendees, 0),
      qEvents.reduce((acc, ev) => acc + ev.budgetIdr, 0),
    ]);
  });

  lines.push([]);
  lines.push(['PENDAFTAR PER STATUS', 'Jumlah Pengajuan', 'Total Peserta']);
  (['baru', 'terkonfirmasi', 'terdaftar', 'dibatalkan'] as RegistrationStatus[]).forEach((st) => {
    const matched = registrations.filter((r) => r.status === st);
    lines.push([
      REGISTRATION_STATUS_LABELS[st],
      matched.length,
      matched.reduce((acc, r) => acc + r.participantCount, 0),
    ]);
  });

  lines.push([]);
  lines.push(['KEMITRAAN & PESAN PER STATUS', 'Jumlah Pesan']);
  (['baru', 'ditinjau', 'dijadwalkan'] as InquiryStatus[]).forEach((st) => {
    lines.push([INQUIRY_STATUS_LABELS[st], inquiries.filter((i) => i.status === st).length]);
  });

  const csvContent =
    '\uFEFF' + lines.map((row) => row.map((cell) => escapeCsvCell(cell)).join(',')).join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Karierku-Laporan-Database-2027.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export const MAX_JOB_DEADLINE_DAYS = 30;

export function formatDateToLocalIso(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDaysToIsoDate(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, (m || 1) - 1, d || 1);
  dt.setDate(dt.getDate() + days);
  return formatDateToLocalIso(dt);
}

export function resolveJobSubmissionDate(ts: unknown): Date | null {
  if (!ts) return null;
  if (ts instanceof Date) return Number.isNaN(ts.getTime()) ? null : ts;
  if (
    typeof ts === 'object' &&
    ts !== null &&
    'toDate' in ts &&
    typeof (ts as { toDate: unknown }).toDate === 'function'
  ) {
    const parsed = (ts as { toDate: () => Date }).toDate();
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  if (typeof ts === 'string' || typeof ts === 'number') {
    const parsed = new Date(ts);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

export function getJobDeadlineBounds(createdAt?: unknown): {
  minDate: string;
  maxDate: string;
} {
  const base = resolveJobSubmissionDate(createdAt) ?? new Date();
  const minDate = formatDateToLocalIso(base);
  const maxDate = addDaysToIsoDate(minDate, MAX_JOB_DEADLINE_DAYS);
  return { minDate, maxDate };
}

export function isJobConsumingQuota(job: Pick<JobVacancyRecord, 'status'>): boolean {
  return job.status !== 'draft';
}

export function countQuotaUsedJobs(jobs: ReadonlyArray<Pick<JobVacancyRecord, 'status'>>): number {
  return jobs.filter(isJobConsumingQuota).length;
}

export function getJobEffectiveExpiryDate(
  job: Pick<JobVacancyRecord, 'deadline' | 'createdAt' | 'status'>,
): string {
  const createdDate = resolveJobSubmissionDate(job.createdAt);
  const maxFromCreated = createdDate
    ? addDaysToIsoDate(formatDateToLocalIso(createdDate), MAX_JOB_DEADLINE_DAYS)
    : '';
  const deadline = (job.deadline || '').trim();
  if (deadline && maxFromCreated) {
    return deadline < maxFromCreated ? deadline : maxFromCreated;
  }
  return deadline || maxFromCreated;
}

export function isJobExpiredBySystem(
  job: Pick<JobVacancyRecord, 'deadline' | 'createdAt' | 'status'>,
  todayIso: string = formatDateToLocalIso(new Date()),
): boolean {
  if (job.status === 'ditutup') return true;
  if (job.status !== 'aktif') return false;
  const effectiveExpiry = getJobEffectiveExpiryDate(job);
  return Boolean(effectiveExpiry && todayIso > effectiveExpiry);
}

export function formatJobDeadlineId(dateIso: string): string {
  if (!BLUEPRINT_LIMITS.jobDeadlineRegex.test(dateIso)) return dateIso || 'Fleksibel';
  const [y, m, d] = dateIso.split('-').map(Number);
  return `${d} ${MONTH_SHORT_ID[m - 1] ?? m} ${y}`;
}

export function validateJobVacancyInput(
  input: JobVacancyFormInput,
  deadlineBounds?: { minDate: string; maxDate: string },
): string | null {
  const title = input.title.trim();
  if (title.length < BLUEPRINT_LIMITS.jobTitleMin || title.length > BLUEPRINT_LIMITS.jobTitleMax) {
    return `Judul posisi harus ${BLUEPRINT_LIMITS.jobTitleMin}–${BLUEPRINT_LIMITS.jobTitleMax} karakter.`;
  }
  const company = input.companyName.trim();
  if (company.length < BLUEPRINT_LIMITS.jobCompanyMin || company.length > BLUEPRINT_LIMITS.jobCompanyMax) {
    return `Nama perusahaan harus ${BLUEPRINT_LIMITS.jobCompanyMin}–${BLUEPRINT_LIMITS.jobCompanyMax} karakter.`;
  }
  const location = input.location.trim();
  if (location.length < BLUEPRINT_LIMITS.jobLocationMin || location.length > BLUEPRINT_LIMITS.jobLocationMax) {
    return `Lokasi kerja harus ${BLUEPRINT_LIMITS.jobLocationMin}–${BLUEPRINT_LIMITS.jobLocationMax} karakter.`;
  }
  if (input.salaryRange.trim().length > BLUEPRINT_LIMITS.jobSalaryMax) {
    return `Rentang gaji maksimal ${BLUEPRINT_LIMITS.jobSalaryMax} karakter.`;
  }
  if (!BLUEPRINT_LIMITS.jobDeadlineRegex.test(input.deadline)) {
    return 'Batas akhir lamaran wajib berformat YYYY-MM-DD (tahun 2020–2039).';
  }
  if (deadlineBounds) {
    if (input.deadline < deadlineBounds.minDate || input.deadline > deadlineBounds.maxDate) {
      return `Batas akhir lamaran maksimal H+${MAX_JOB_DEADLINE_DAYS} (${formatJobDeadlineId(deadlineBounds.minDate)} s/d ${formatJobDeadlineId(deadlineBounds.maxDate)}). Tanggal setelah hari ke-${MAX_JOB_DEADLINE_DAYS} tidak dapat dipilih.`;
    }
  }
  const summary = input.summary.trim();
  if (summary.length < BLUEPRINT_LIMITS.jobSummaryMin || summary.length > BLUEPRINT_LIMITS.jobSummaryMax) {
    return `Ringkasan pekerjaan minimal ${BLUEPRINT_LIMITS.jobSummaryMin} karakter (maksimal ${BLUEPRINT_LIMITS.jobSummaryMax}).`;
  }
  if (input.requirements.trim().length > BLUEPRINT_LIMITS.jobRequirementsMax) {
    return `Kualifikasi maksimal ${BLUEPRINT_LIMITS.jobRequirementsMax} karakter.`;
  }
  const applyUrl = input.applyUrl.trim();
  if (applyUrl.length > BLUEPRINT_LIMITS.jobUrlMax || !BLUEPRINT_LIMITS.safeHttpsUrlRegex.test(applyUrl)) {
    return 'Tautan lamaran harus kosong atau diawali https://.';
  }
  const applyEmail = input.applyEmail.trim();
  if (
    applyEmail.length > BLUEPRINT_LIMITS.jobEmailMax ||
    (applyEmail !== '' && validateStrictEmail(applyEmail) !== null)
  ) {
    return 'Format email HR penerima lamaran tidak valid.';
  }
  const applyWa = input.applyWhatsapp.trim();
  if (applyWa.length > BLUEPRINT_LIMITS.jobWhatsappMax || !BLUEPRINT_LIMITS.jobWhatsappRegex.test(applyWa)) {
    return 'Nomor WhatsApp HR hanya boleh berisi angka, +, -, spasi, atau tanda kurung.';
  }
  if (!applyUrl && !applyEmail && !applyWa) {
    return 'Isi minimal satu kanal lamaran (Link HTTPS, Email HR, atau WhatsApp HR).';
  }
  return null;
}

export function buildJobBroadcastText(job: JobVacancyRecord): string {
  const lines = [
    `INFO LOWONGAN KERJA — KARIERKU JOB PORTAL`,
    ``,
    `Posisi: ${job.title}`,
    `Perusahaan: ${job.companyName}`,
    `Kategori: ${JOB_CATEGORY_LABELS[job.category]}`,
    `Tipe & Sistem: ${JOB_TYPE_LABELS[job.employmentType]} · ${JOB_WORK_MODE_LABELS[job.workMode]}`,
    `Lokasi: ${job.location}`,
  ];
  if (job.salaryRange.trim()) {
    lines.push(`Estimasi Gaji: ${job.salaryRange.trim()}`);
  }
  lines.push(`Batas Akhir: ${formatJobDeadlineId(job.deadline)}`);
  lines.push(``);
  lines.push(job.summary.trim());
  if (job.applyUrl) lines.push(`\nLamar Online: ${job.applyUrl}`);
  if (job.applyEmail) lines.push(`Email HR: ${job.applyEmail}`);
  if (job.applyWhatsapp) lines.push(`WhatsApp HR: ${job.applyWhatsapp}`);
  lines.push(`\nLihat info loker terbaru lainnya di Website Karierku (#job-portal).`);
  return lines.join('\n');
}

export function exportJobVacanciesCsv(jobs: JobVacancyRecord[]): void {
  const headers = [
    'ID',
    'Posisi',
    'Perusahaan',
    'Kategori',
    'Tipe Kerja',
    'Sistem Kerja',
    'Lokasi',
    'Rentang Gaji',
    'Batas Akhir',
    'Status',
    'Tayang Publik',
    'Link Lamaran',
    'Email HR',
    'WhatsApp HR',
  ];

  const rows = jobs.map((j) => [
    j.id,
    j.title,
    j.companyName,
    JOB_CATEGORY_LABELS[j.category],
    JOB_TYPE_LABELS[j.employmentType],
    JOB_WORK_MODE_LABELS[j.workMode],
    j.location,
    j.salaryRange,
    j.deadline,
    JOB_STATUS_LABELS[j.status],
    j.isPublished ? 'Publik' : 'Draft',
    j.applyUrl,
    j.applyEmail,
    j.applyWhatsapp,
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
      .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Karierku-Job-Portal-Loker.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// --- ATM Recruitment & ATS Module Types ---

export type ApplicationStatus =
  | 'baru'
  | 'direview'
  | 'shortlist'
  | 'interview_hr'
  | 'psikotes'
  | 'interview_user'
  | 'offering'
  | 'diterima'
  | 'ditolak';

export type EducationLevel = 'SMA/SMK' | 'D3' | 'D4/S1' | 'S2' | 'S3' | 'Lainnya';

export type ApplicationSource =
  | 'Website Karierku'
  | 'LinkedIn'
  | 'Instagram'
  | 'WhatsApp'
  | 'Referral'
  | 'Kampus'
  | 'Job Fair'
  | 'Lainnya';

export type RequisitionStatus = 'open' | 'on_progress' | 'fulfilled';
export type MeetingMode = 'online' | 'offline';
export type MeetingStatus = 'dijadwalkan' | 'selesai' | 'dibatalkan';
export type ArticleCategory =
  | 'Tips Karier'
  | 'CV & Interview'
  | 'Dunia Kerja'
  | 'Sertifikasi HR'
  | 'Berita Karierku';
export type AppTimezone = 'Asia/Jakarta' | 'Asia/Makassar' | 'Asia/Jayapura';

export interface JobApplicationRecord {
  id: string;
  applicationNumber: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  educationLevel: EducationLevel;
  institution: string;
  major: string;
  graduationYear: string;
  gpa: string;
  experienceYears: number;
  skills: string;
  cvUrl: string;
  portfolioUrl: string;
  coverNote: string;
  source: ApplicationSource;
  status: ApplicationStatus;
  score: number;
  isFavorite: boolean;
  notes: string;
  candidateUid?: string;
  companyId?: string;
  assignedTestId?: string;
  assignedTestTitle?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JobApplicationFormInput {
  jobId: string;
  jobTitle: string;
  companyName: string;
  companyId?: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  educationLevel: EducationLevel;
  institution: string;
  major: string;
  graduationYear: string;
  gpa: string;
  experienceYears: number;
  skills: string;
  cvUrl: string;
  portfolioUrl: string;
  coverNote: string;
  source: ApplicationSource;
}

export interface JobRequisitionRecord {
  id: string;
  code: string;
  title: string;
  division: string;
  subUnit: string;
  picName: string;
  source: string;
  targetHeadcount: number;
  fulfilledCount: number;
  status: RequisitionStatus;
  year: number;
  month: number;
  deadline: string;
  notes: string;
  companyId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JobRequisitionFormInput {
  code: string;
  title: string;
  division: string;
  subUnit: string;
  picName: string;
  source: string;
  targetHeadcount: number;
  fulfilledCount: number;
  status: RequisitionStatus;
  year: number;
  month: number;
  deadline: string;
  notes: string;
  companyId?: string;
}

export interface InterviewMeetingRecord {
  id: string;
  applicationId: string;
  candidateName: string;
  jobTitle: string;
  title: string;
  scheduledAt: string;
  mode: MeetingMode;
  meetingLinkOrLocation: string;
  participants: string;
  status: MeetingStatus;
  notes: string;
  candidateUid?: string;
  companyId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface InterviewMeetingFormInput {
  applicationId: string;
  candidateName: string;
  jobTitle: string;
  title: string;
  scheduledAt: string;
  mode: MeetingMode;
  meetingLinkOrLocation: string;
  participants: string;
  status: MeetingStatus;
  notes: string;
  candidateUid?: string;
  companyId?: string;
}

export interface CareerArticleRecord {
  id: string;
  title: string;
  slug: string;
  category: ArticleCategory;
  excerpt: string;
  content: string;
  author: string;
  coverImageUrl: string;
  publishedDate: string;
  isPublished: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
  isPreviewOnly?: boolean;
}

export interface CareerArticleFormInput {
  title: string;
  slug: string;
  category: ArticleCategory;
  excerpt: string;
  content: string;
  author: string;
  coverImageUrl: string;
  publishedDate: string;
  isPublished: boolean;
}

export interface AppSettingsRecord {
  appName: string;
  appUrl: string;
  timezone: AppTimezone;
  defaultWhatsapp: string;
  defaultEmail: string;
  updatedAt?: unknown;
}

export const APPLICATION_STATUS_ORDER: ApplicationStatus[] = [
  'baru',
  'direview',
  'shortlist',
  'interview_hr',
  'psikotes',
  'interview_user',
  'offering',
  'diterima',
  'ditolak',
];

export const APPLICATION_STATUS_LABELS: Record<ApplicationStatus, string> = {
  baru: 'Baru',
  direview: 'Direview',
  shortlist: 'Shortlist',
  interview_hr: 'Interview HR',
  psikotes: 'Psikotes',
  interview_user: 'Interview User',
  offering: 'Offering',
  diterima: 'Diterima',
  ditolak: 'Ditolak',
};

export const EDUCATION_LEVELS: EducationLevel[] = [
  'SMA/SMK',
  'D3',
  'D4/S1',
  'S2',
  'S3',
  'Lainnya',
];

export const APPLICATION_SOURCES: ApplicationSource[] = [
  'Website Karierku',
  'LinkedIn',
  'Instagram',
  'WhatsApp',
  'Referral',
  'Kampus',
  'Job Fair',
  'Lainnya',
];

export const REQUISITION_STATUS_LABELS: Record<RequisitionStatus, string> = {
  open: 'Open',
  on_progress: 'On Progress',
  fulfilled: 'Fulfilled',
};

export const MEETING_MODE_LABELS: Record<MeetingMode, string> = {
  online: 'Online (Video Call)',
  offline: 'Offline (Tatap Muka)',
};

export const MEETING_STATUS_LABELS: Record<MeetingStatus, string> = {
  dijadwalkan: 'Dijadwalkan',
  selesai: 'Selesai',
  dibatalkan: 'Dibatalkan',
};

export const ARTICLE_CATEGORIES: ArticleCategory[] = [
  'Tips Karier',
  'CV & Interview',
  'Dunia Kerja',
  'Sertifikasi HR',
  'Berita Karierku',
];

export function generateApplicationNumber(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let suffix = '';
  for (let i = 0; i < 4; i += 1) {
    suffix += chars[Math.floor(Math.random() * chars.length)];
  }
  return `APP-${y}${m}${d}-${suffix}`;
}

export function slugifyTitle(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 120);
}

export function formatTimestampId(ts: unknown): string {
  if (!ts) return '—';
  let date: Date | null = null;
  if (ts instanceof Date) {
    date = ts;
  } else if (typeof ts === 'object' && ts !== null && 'toDate' in ts && typeof (ts as { toDate: unknown }).toDate === 'function') {
    date = (ts as { toDate: () => Date }).toDate();
  } else if (typeof ts === 'string' || typeof ts === 'number') {
    const parsed = new Date(ts);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  }
  if (!date) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatMeetingDateTimeId(isoLocal: string): string {
  if (!isoLocal) return '—';
  const parsed = new Date(isoLocal);
  if (Number.isNaN(parsed.getTime())) return isoLocal;
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}

export function getInitials(fullName: string): string {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function validateJobApplicationInput(input: JobApplicationFormInput): string | null {
  if (input.fullName.trim().length < 2 || input.fullName.trim().length > 120) {
    return 'Nama lengkap wajib diisi (2–120 karakter).';
  }
  const emailErr = validateStrictEmail(input.email);
  if (emailErr) {
    return emailErr;
  }
  const phone = input.phone.trim();
  if (
    phone.length < 6 ||
    phone.length > 32 ||
    !BLUEPRINT_LIMITS.jobWhatsappRegex.test(phone)
  ) {
    return 'Nomor WhatsApp/telepon wajib valid (6–32 karakter, hanya angka/+/spasi/-).';
  }
  if (input.city.trim().length > 100) {
    return 'Nama kota maksimal 100 karakter.';
  }
  if (input.institution.trim().length > 140) {
    return 'Nama institusi maksimal 140 karakter.';
  }
  if (input.major.trim().length > 120) {
    return 'Nama jurusan maksimal 120 karakter.';
  }
  const gradYear = input.graduationYear.trim();
  if (gradYear && !/^[0-9]{4}$/.test(gradYear)) {
    return 'Tahun lulus harus 4 digit angka (contoh: 2026).';
  }
  if (input.gpa.trim().length > 12) {
    return 'IPK / nilai akhir maksimal 12 karakter.';
  }
  if (
    !Number.isInteger(input.experienceYears) ||
    input.experienceYears < 0 ||
    input.experienceYears > 50
  ) {
    return 'Pengalaman kerja harus bilangan bulat 0–50 tahun.';
  }
  if (input.skills.trim().length > 300) {
    return 'Daftar keahlian maksimal 300 karakter.';
  }
  const cvUrl = input.cvUrl.trim();
  if (cvUrl.length > 500 || !BLUEPRINT_LIMITS.safeHttpsUrlRegex.test(cvUrl)) {
    return 'Tautan CV harus kosong atau diawali https:// (misal Google Drive).';
  }
  const portfolioUrl = input.portfolioUrl.trim();
  if (portfolioUrl.length > 500 || !BLUEPRINT_LIMITS.safeHttpsUrlRegex.test(portfolioUrl)) {
    return 'Tautan portofolio/LinkedIn harus kosong atau diawali https://.';
  }
  if (input.coverNote.trim().length > 1000) {
    return 'Catatan perkenalan maksimal 1.000 karakter.';
  }
  return null;
}

export function validateJobRequisitionInput(input: JobRequisitionFormInput): string | null {
  const code = input.code.trim().toUpperCase();
  if (code.length < 3 || code.length > 40 || !/^[A-Z0-9\-]+$/.test(code)) {
    return 'Kode requisition harus 3–40 karakter (huruf kapital, angka, tanda -).';
  }
  if (input.title.trim().length < 3 || input.title.trim().length > 140) {
    return 'Judul posisi harus 3–140 karakter.';
  }
  if (input.division.trim().length < 2 || input.division.trim().length > 100) {
    return 'Nama divisi harus 2–100 karakter.';
  }
  if (input.picName.trim().length < 2 || input.picName.trim().length > 100) {
    return 'Nama PIC harus 2–100 karakter.';
  }
  if (
    !Number.isInteger(input.targetHeadcount) ||
    input.targetHeadcount < 1 ||
    input.targetHeadcount > 1000
  ) {
    return 'Target headcount harus bilangan bulat 1–1.000.';
  }
  if (
    !Number.isInteger(input.fulfilledCount) ||
    input.fulfilledCount < 0 ||
    input.fulfilledCount > 1000
  ) {
    return 'Jumlah terpenuhi harus bilangan bulat 0–1.000.';
  }
  if (!BLUEPRINT_LIMITS.jobDeadlineRegex.test(input.deadline)) {
    return 'Target tanggal pemenuhan harus berformat YYYY-MM-DD.';
  }
  if (input.notes.trim().length > 800) {
    return 'Catatan maksimal 800 karakter.';
  }
  return null;
}

export function validateInterviewMeetingInput(input: InterviewMeetingFormInput): string | null {
  if (input.candidateName.trim().length < 2 || input.candidateName.trim().length > 120) {
    return 'Nama kandidat wajib diisi (2–120 karakter).';
  }
  if (input.jobTitle.trim().length < 2 || input.jobTitle.trim().length > 140) {
    return 'Posisi wajib diisi (2–140 karakter).';
  }
  if (input.title.trim().length < 3 || input.title.trim().length > 140) {
    return 'Judul sesi meeting wajib diisi (3–140 karakter).';
  }
  if (!/^20[2-3][0-9]-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])T([01][0-9]|2[0-3]):[0-5][0-9]$/.test(input.scheduledAt)) {
    return 'Tanggal & jam meeting wajib diisi dengan lengkap.';
  }
  if (input.meetingLinkOrLocation.trim().length < 2 || input.meetingLinkOrLocation.trim().length > 300) {
    return 'Tautan meeting atau lokasi ruangan wajib diisi (2–300 karakter).';
  }
  if (input.participants.trim().length > 300) {
    return 'Daftar partisipan maksimal 300 karakter.';
  }
  if (input.notes.trim().length > 800) {
    return 'Catatan meeting maksimal 800 karakter.';
  }
  return null;
}

export function validateCareerArticleInput(input: CareerArticleFormInput): string | null {
  if (input.title.trim().length < 3 || input.title.trim().length > 160) {
    return 'Judul artikel harus 3–160 karakter.';
  }
  const slug = input.slug.trim().toLowerCase();
  if (slug.length < 2 || slug.length > 160 || !/^[a-z0-9\-]+$/.test(slug)) {
    return 'Slug artikel hanya boleh huruf kecil, angka, dan tanda hubung (-).';
  }
  if (input.excerpt.trim().length < 10 || input.excerpt.trim().length > 320) {
    return 'Ringkasan artikel harus 10–320 karakter.';
  }
  if (input.content.trim().length < 20 || input.content.trim().length > 12000) {
    return 'Isi artikel minimal 20 karakter (maksimal 12.000 karakter).';
  }
  if (input.author.trim().length < 2 || input.author.trim().length > 100) {
    return 'Nama penulis harus 2–100 karakter.';
  }
  const cover = input.coverImageUrl.trim();
  if (cover.length > 500 || !BLUEPRINT_LIMITS.safeAssetUrlRegex.test(cover)) {
    return 'URL sampul harus kosong, /assets/..., atau diawali https://.';
  }
  if (!BLUEPRINT_LIMITS.jobDeadlineRegex.test(input.publishedDate)) {
    return 'Tanggal terbit harus berformat YYYY-MM-DD.';
  }
  return null;
}

export function exportApplicationsCsv(applications: JobApplicationRecord[]): void {
  const headers = [
    'Nomor Lamaran',
    'Nama Kandidat',
    'Email',
    'WhatsApp / Telepon',
    'Kota',
    'Posisi Dilamar',
    'Perusahaan',
    'Pendidikan',
    'Institusi',
    'Jurusan',
    'Tahun Lulus',
    'IPK',
    'Pengalaman (Thn)',
    'Keahlian',
    'Sumber',
    'Status Pipeline',
    'Skor',
    'Favorit',
    'Link CV',
    'Link Portofolio',
    'Catatan Recruiter',
  ];

  const rows = applications.map((a) => [
    a.applicationNumber,
    a.fullName,
    a.email,
    a.phone,
    a.city,
    a.jobTitle,
    a.companyName,
    a.educationLevel,
    a.institution,
    a.major,
    a.graduationYear,
    a.gpa,
    a.experienceYears,
    a.skills,
    a.source,
    APPLICATION_STATUS_LABELS[a.status],
    a.score,
    a.isFavorite ? 'Ya' : 'Tidak',
    a.cvUrl,
    a.portfolioUrl,
    a.notes,
  ]);

  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
      .join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Karierku-ATS-Lamaran-Kandidat.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// --- Phase 2: Turnover & Retensi, Bank Test / Psikotes, Form Custom ---

export interface TurnoverRecord {
  id: string;
  year: number;
  month: number;
  division: string;
  headcountStart: number;
  newHires: number;
  resignations: number;
  headcountEnd: number;
  voluntaryCount: number;
  involuntaryCount: number;
  topReason: string;
  notes: string;
  companyId?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TurnoverFormInput {
  year: number;
  month: number;
  division: string;
  headcountStart: number;
  newHires: number;
  resignations: number;
  headcountEnd: number;
  voluntaryCount: number;
  involuntaryCount: number;
  topReason: string;
  notes: string;
  companyId?: string;
}

export function calcTurnoverRate(rec: Pick<TurnoverRecord, 'headcountStart' | 'headcountEnd' | 'resignations'>): number {
  const avg = (rec.headcountStart + rec.headcountEnd) / 2;
  if (avg <= 0) return 0;
  return Number(((rec.resignations / avg) * 100).toFixed(1));
}

export function calcRetentionRate(rec: Pick<TurnoverRecord, 'headcountStart' | 'headcountEnd' | 'resignations'>): number {
  const rate = 100 - calcTurnoverRate(rec);
  return Number(Math.max(0, Math.min(100, rate)).toFixed(1));
}

export function validateTurnoverInput(input: TurnoverFormInput): string | null {
  if (!Number.isInteger(input.year) || input.year < 2020 || input.year > 2035) {
    return 'Tahun laporan harus antara 2020–2035.';
  }
  if (!Number.isInteger(input.month) || input.month < 1 || input.month > 12) {
    return 'Bulan laporan harus antara 1–12.';
  }
  const div = input.division.trim();
  if (div.length < 2 || div.length > 100) {
    return 'Nama divisi wajib diisi (2–100 karakter).';
  }
  const nums = [
    input.headcountStart,
    input.newHires,
    input.resignations,
    input.headcountEnd,
    input.voluntaryCount,
    input.involuntaryCount,
  ];
  if (nums.some((n) => !Number.isInteger(n) || n < 0 || n > 100000)) {
    return 'Seluruh angka karyawan harus bilangan bulat 0–100.000.';
  }
  if (input.voluntaryCount + input.involuntaryCount > input.resignations) {
    return 'Jumlah Voluntary + Involuntary tidak boleh melebihi total karyawan keluar.';
  }
  if (input.topReason.trim().length > 160) {
    return 'Alasan utama maksimal 160 karakter.';
  }
  if (input.notes.trim().length > 800) {
    return 'Catatan maksimal 800 karakter.';
  }
  return null;
}

export function exportTurnoverCsv(records: TurnoverRecord[]): void {
  const headers = [
    'Tahun',
    'Bulan',
    'Divisi',
    'Headcount Awal',
    'Karyawan Baru',
    'Total Keluar',
    'Voluntary',
    'Involuntary',
    'Headcount Akhir',
    'Turnover Rate (%)',
    'Retention Rate (%)',
    'Alasan Utama',
    'Catatan',
  ];
  const rows = records.map((r) => [
    r.year,
    MONTH_NAMES_ID[r.month - 1] ?? r.month,
    r.division,
    r.headcountStart,
    r.newHires,
    r.resignations,
    r.voluntaryCount,
    r.involuntaryCount,
    r.headcountEnd,
    calcTurnoverRate(r),
    calcRetentionRate(r),
    r.topReason,
    r.notes,
  ]);
  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
      .join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'Karierku-Turnover-Retensi.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// --- Psychotest / Bank Test ---

export type PsychotestCategory =
  | 'Kepribadian'
  | 'Logika & Numerik'
  | 'Verbal'
  | 'Kompetensi HR'
  | 'Umum';

export const PSYCHOTEST_CATEGORIES: PsychotestCategory[] = [
  'Kepribadian',
  'Logika & Numerik',
  'Verbal',
  'Kompetensi HR',
  'Umum',
];

export interface PsychotestQuestion {
  id: string;
  prompt: string;
  options: [string, string, string, string];
  correctIndex: 0 | 1 | 2 | 3;
  weight: number;
}

export interface PsychotestRecord {
  id: string;
  title: string;
  category: PsychotestCategory;
  description: string;
  durationMinutes: number;
  passingScore: number;
  questionsJson: string;
  questionCount: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface PsychotestFormInput {
  title: string;
  category: PsychotestCategory;
  description: string;
  durationMinutes: number;
  passingScore: number;
  questions: PsychotestQuestion[];
  isActive: boolean;
}

export interface TestSubmissionRecord {
  id: string;
  testId: string;
  testTitle: string;
  candidateName: string;
  candidateEmail: string;
  applicationNumber: string;
  answersJson: string;
  autoScore: number;
  maxScore: number;
  passed: boolean;
  durationSeconds: number;
  reviewerNotes: string;
  candidateUid?: string;
  createdAt?: unknown;
}

export function parsePsychotestQuestions(json: string): PsychotestQuestion[] {
  try {
    const raw = JSON.parse(json);
    if (!Array.isArray(raw)) return [];
    return raw
      .filter((item) => item && typeof item === 'object' && typeof item.prompt === 'string')
      .slice(0, 30)
      .map((item, idx) => {
        const opts = Array.isArray(item.options) ? item.options : ['', '', '', ''];
        const normalizedOpts: [string, string, string, string] = [
          String(opts[0] ?? ''),
          String(opts[1] ?? ''),
          String(opts[2] ?? ''),
          String(opts[3] ?? ''),
        ];
        const cIdx = Number(item.correctIndex);
        return {
          id: typeof item.id === 'string' && item.id ? item.id : `q-${idx + 1}`,
          prompt: String(item.prompt ?? ''),
          options: normalizedOpts,
          correctIndex: (cIdx >= 0 && cIdx <= 3 ? cIdx : 0) as 0 | 1 | 2 | 3,
          weight: Math.max(1, Math.min(20, Math.trunc(Number(item.weight) || 1))),
        };
      });
  } catch {
    return [];
  }
}

export function validatePsychotestInput(input: PsychotestFormInput): string | null {
  const title = input.title.trim();
  if (title.length < 3 || title.length > 140) {
    return 'Judul paket test harus 3–140 karakter.';
  }
  if (!PSYCHOTEST_CATEGORIES.includes(input.category)) {
    return 'Kategori test tidak valid.';
  }
  if (input.description.trim().length > 600) {
    return 'Deskripsi maksimal 600 karakter.';
  }
  if (!Number.isInteger(input.durationMinutes) || input.durationMinutes < 1 || input.durationMinutes > 180) {
    return 'Durasi harus 1–180 menit.';
  }
  if (!Number.isInteger(input.passingScore) || input.passingScore < 0 || input.passingScore > 100) {
    return 'Passing score harus 0–100.';
  }
  if (input.questions.length < 1 || input.questions.length > 30) {
    return 'Tambahkan 1–30 soal pilihan ganda.';
  }
  for (let i = 0; i < input.questions.length; i++) {
    const q = input.questions[i];
    if (!q.prompt.trim()) return `Pertanyaan soal #${i + 1} wajib diisi.`;
    if (q.options.some((opt) => !opt.trim())) {
      return `Semua 4 opsi jawaban pada soal #${i + 1} wajib diisi.`;
    }
  }
  const serialized = JSON.stringify(input.questions);
  if (serialized.length > 20000) {
    return 'Total ukuran teks soal melebihi batas penyimpanan (20.000 karakter).';
  }
  return null;
}

// --- Custom Forms ---

export type CustomFormCategory =
  | 'Rekrutmen'
  | 'Feedback'
  | 'Event & Webinar'
  | 'Survei'
  | 'Lainnya';

export const CUSTOM_FORM_CATEGORIES: CustomFormCategory[] = [
  'Rekrutmen',
  'Feedback',
  'Event & Webinar',
  'Survei',
  'Lainnya',
];

export type CustomFieldType =
  | 'text'
  | 'textarea'
  | 'email'
  | 'tel'
  | 'number'
  | 'date'
  | 'select'
  | 'radio'
  | 'checkbox';

export const CUSTOM_FIELD_TYPE_LABELS: Record<CustomFieldType, string> = {
  text: 'Teks Singkat',
  textarea: 'Paragraf',
  email: 'Email',
  tel: 'Telepon / WA',
  number: 'Angka',
  date: 'Tanggal',
  select: 'Dropdown',
  radio: 'Pilihan Tunggal',
  checkbox: 'Kotak Centang (Multi)',
};

export interface CustomFormField {
  id: string;
  label: string;
  type: CustomFieldType;
  required: boolean;
  placeholder: string;
  options: string[];
}

export interface CustomFormRecord {
  id: string;
  title: string;
  description: string;
  category: CustomFormCategory;
  fieldsJson: string;
  fieldCount: number;
  isActive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomFormInput {
  title: string;
  description: string;
  category: CustomFormCategory;
  fields: CustomFormField[];
  isActive: boolean;
}

export interface CustomFormSubmissionRecord {
  id: string;
  formId: string;
  formTitle: string;
  respondentName: string;
  respondentEmail: string;
  answersJson: string;
  createdAt?: unknown;
}

export function parseCustomFormFields(json: string): CustomFormField[] {
  try {
    const raw = JSON.parse(json);
    if (!Array.isArray(raw)) return [];
    const validTypes = Object.keys(CUSTOM_FIELD_TYPE_LABELS) as CustomFieldType[];
    return raw
      .filter((item) => item && typeof item === 'object' && typeof item.label === 'string')
      .slice(0, 25)
      .map((item, idx) => ({
        id: typeof item.id === 'string' && item.id ? item.id : `f-${idx + 1}`,
        label: String(item.label ?? ''),
        type: validTypes.includes(item.type) ? item.type : 'text',
        required: Boolean(item.required),
        placeholder: String(item.placeholder ?? ''),
        options: Array.isArray(item.options)
          ? item.options.map((o: unknown) => String(o ?? '').trim()).filter(Boolean)
          : [],
      }));
  } catch {
    return [];
  }
}

export function validateCustomFormInput(input: CustomFormInput): string | null {
  const title = input.title.trim();
  if (title.length < 3 || title.length > 140) {
    return 'Judul formulir harus 3–140 karakter.';
  }
  if (!CUSTOM_FORM_CATEGORIES.includes(input.category)) {
    return 'Kategori formulir tidak valid.';
  }
  if (input.description.trim().length > 600) {
    return 'Deskripsi maksimal 600 karakter.';
  }
  if (input.fields.length < 1 || input.fields.length > 25) {
    return 'Tambahkan minimal 1 field (maksimal 25 field).';
  }
  for (let i = 0; i < input.fields.length; i++) {
    const f = input.fields[i];
    if (!f.label.trim()) return `Label field #${i + 1} wajib diisi.`;
    if (['select', 'radio', 'checkbox'].includes(f.type) && f.options.length < 1) {
      return `Field "${f.label}" memerlukan minimal 1 opsi pilihan.`;
    }
  }
  const serialized = JSON.stringify(input.fields);
  if (serialized.length > 16000) {
    return 'Konfigurasi formulir melebihi batas ukuran (16.000 karakter).';
  }
  return null;
}

export function exportCustomFormSubmissionsCsv(
  formTitle: string,
  fields: CustomFormField[],
  submissions: CustomFormSubmissionRecord[],
): void {
  const headers = [
    'Nama Responden',
    'Email',
    'Waktu Kirim',
    ...fields.map((f) => f.label),
  ];
  const rows = submissions.map((s) => {
    let ans: Record<string, string> = {};
    try {
      const parsed = JSON.parse(s.answersJson);
      if (parsed && typeof parsed === 'object') ans = parsed as Record<string, string>;
    } catch {
      ans = {};
    }
    return [
      s.respondentName,
      s.respondentEmail,
      formatTimestampId(s.createdAt),
      ...fields.map((f) => ans[f.id] ?? ans[f.label] ?? ''),
    ];
  });
  const csvContent =
    '\uFEFF' +
    [headers, ...rows]
      .map((row) => row.map((cell) => escapeCsvCell(cell)).join(','))
      .join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Karierku-Respons-${slugifyTitle(formTitle) || 'form'}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

// --- Phase 3: Candidate Portal ("Lamar Online"), Real-Time Chatbox & Saved Jobs ---

export type CandidateVisibility = 'public' | 'apply_only';

export type CertificationKind = 'Sertifikasi' | 'Lisensi' | 'Seminar' | 'Training/Pelatihan';
export type LanguageProficiency = 'Dasar' | 'Menengah' | 'Fasih' | 'Bahasa Ibu';

export interface CandidateCareerItem {
  id: string;
  title: string;
  company: string;
  startMonth: string; // '01'..'12' or ''
  startYear: string;  // '2024' or ''
  endMonth: string;   // '01'..'12' or ''
  endYear: string;    // '2026' or ''
  isCurrent: boolean;
  description: string;
}

export interface CandidateEducationItem {
  id: string;
  qualification: string;
  institution: string;
  isCompleted: boolean;
  completionYear: string;
  highlights: string;
}

export interface CandidateCertificationItem {
  id: string;
  name: string;
  kind: CertificationKind;
  issuer: string;
  issueMonth: string;
  issueYear: string;
  expiryMonth: string;
  expiryYear: string;
  noExpiry: boolean;
  description: string;
}

export interface CandidateLanguageItem {
  id: string;
  name: string;
  proficiency: LanguageProficiency;
}

export const CERTIFICATION_KINDS: CertificationKind[] = [
  'Sertifikasi',
  'Lisensi',
  'Seminar',
  'Training/Pelatihan',
];

export const LANGUAGE_PROFICIENCIES: LanguageProficiency[] = [
  'Dasar',
  'Menengah',
  'Fasih',
  'Bahasa Ibu',
];

export const PHONE_COUNTRY_CODES = [
  { code: '+62', label: 'Indonesia (+62)' },
  { code: '+65', label: 'Singapura (+65)' },
  { code: '+60', label: 'Malaysia (+60)' },
  { code: '+61', label: 'Australia (+61)' },
  { code: '+81', label: 'Jepang (+81)' },
  { code: '+1', label: 'Amerika Serikat (+1)' },
] as const;

export const SAFE_PHOTO_URL_REGEX =
  /^$|^https:\/\/|^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;

export function isSafeCandidatePhotoUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  return url.length <= 35000 && SAFE_PHOTO_URL_REGEX.test(url) && url.trim() !== '';
}

export interface CandidateProfileRecord {
  uid: string;
  fullName: string;
  email: string;
  phone: string;
  city: string;
  headline: string;
  bio: string;
  educationLevel: EducationLevel;
  institution: string;
  major: string;
  graduationYear: string;
  gpa: string;
  experienceYears: number;
  experienceSummary: string;
  skills: string;
  certifications: string;
  cvUrl: string;
  portfolioUrl: string;
  linkedinUrl: string;
  referencesText: string;
  availability: string;
  desiredRole: string;
  desiredEmploymentType: string;
  desiredLocation: string;
  expectedSalary: string;
  visibility: CandidateVisibility;
  openToWork: boolean;
  firstName?: string;
  lastName?: string;
  phoneCountryCode?: string;
  photoUrl?: string;
  careerHistoryJson?: string;
  educationsJson?: string;
  certificationsJson?: string;
  skillsListJson?: string;
  languagesJson?: string;
  instagramUrl?: string;
  facebookUrl?: string;
  otherSocialUrl?: string;
  desiredRolesJson?: string;
  desiredLocationsJson?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CandidateResumeRecord {
  id: string;
  uid: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  dataUrl: string;
  chunkCount?: number;
  isDefault: boolean;
  createdAt?: unknown;
}

export const RESUME_MAX_BYTES = 1048576; // 1 MB
export const RESUME_INLINE_MAX_BYTES = 512000; // 500 KB inline threshold
export const RESUME_CHUNK_CHAR_SIZE = 450000; // ~450 KB base64 per chunk (max 4 chunks for 1 MB)
export const RESUME_MAX_CHUNKS = 4;
export const RESUME_MAX_COUNT = 10;
export const ALLOWED_RESUME_MIME_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-powerpoint',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'text/plain',
  'application/rtf',
  'text/rtf',
] as const;

export function inferResumeMimeType(file: File): string | null {
  if ((ALLOWED_RESUME_MIME_TYPES as readonly string[]).includes(file.type)) {
    return file.type;
  }
  const lower = file.name.toLowerCase();
  if (lower.endsWith('.pdf')) return 'application/pdf';
  if (lower.endsWith('.docx')) {
    return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  }
  if (lower.endsWith('.doc')) return 'application/msword';
  if (lower.endsWith('.pptx')) {
    return 'application/vnd.openxmlformats-officedocument.presentationml.presentation';
  }
  if (lower.endsWith('.ppt')) return 'application/vnd.ms-powerpoint';
  if (lower.endsWith('.txt')) return 'text/plain';
  if (lower.endsWith('.rtf')) return 'application/rtf';
  return null;
}

export function formatFileSizeId(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1).replace('.', ',')} KB`;
  const mb = bytes / (1024 * 1024);
  if (Number.isInteger(mb)) return `${mb} MB`;
  return `${mb.toFixed(2).replace('.', ',')} MB`;
}

export function parseStringTagsJson(raw?: string, fallbackCsv?: string): string[] {
  if (raw && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        const cleaned = parsed
          .map((item) => (typeof item === 'string' ? item.trim() : ''))
          .filter(Boolean);
        if (cleaned.length > 0) return Array.from(new Set(cleaned));
      }
    } catch {
      // fall through to fallback CSV
    }
  }
  if (fallbackCsv && fallbackCsv.trim()) {
    return Array.from(
      new Set(
        fallbackCsv
          .split(/[,;/\n]+/)
          .map((s) => s.trim())
          .filter(Boolean),
      ),
    );
  }
  return [];
}

export function parseMonthlySalaryRange(raw?: string): { min: number; max: number } | null {
  if (!raw || !raw.trim()) return null;
  const text = raw.toLowerCase();
  const matches = Array.from(text.matchAll(/(\d+(?:[.,]\d{3})*(?:[.,]\d+)?)\s*(jt|juta|m|rb|ribu)?/g));
  const values: number[] = [];
  for (const m of matches) {
    let numStr = m[1];
    const unit = m[2] || '';
    if (unit === 'jt' || unit === 'juta' || unit === 'm') {
      const normalized = numStr.replace(/\./g, '').replace(',', '.');
      const v = Number.parseFloat(normalized);
      if (!Number.isNaN(v) && v > 0) values.push(v * 1_000_000);
    } else if (unit === 'rb' || unit === 'ribu') {
      const normalized = numStr.replace(/\./g, '').replace(',', '.');
      const v = Number.parseFloat(normalized);
      if (!Number.isNaN(v) && v > 0) values.push(v * 1_000);
    } else {
      const digitsOnly = numStr.replace(/[.,]/g, '');
      const v = Number.parseInt(digitsOnly, 10);
      if (!Number.isNaN(v)) {
        if (v >= 100_000) values.push(v);
        else if (v >= 1 && v <= 200) values.push(v * 1_000_000);
      }
    }
  }
  if (values.length === 0) return null;
  return {
    min: Math.min(...values),
    max: Math.max(...values),
  };
}

export type CandidateProfileInput = Omit<CandidateProfileRecord, 'uid' | 'createdAt' | 'updatedAt'>;

export interface ApplicationMessageRecord {
  id: string;
  applicationId: string;
  candidateUid: string;
  companyId?: string;
  senderRole: 'admin' | 'candidate';
  senderName: string;
  body: string;
  isRead?: boolean;
  readAt?: unknown;
  createdAt?: unknown;
}

export interface SavedJobRecord {
  id: string;
  uid: string;
  jobId: string;
  jobTitle: string;
  companyName: string;
  location: string;
  createdAt?: unknown;
}

export interface PendingClaimApplication {
  id: string;
  applicationNumber: string;
  fullName: string;
  email: string;
  phone: string;
  jobTitle: string;
  companyName: string;
}

export const EMPLOYMENT_PREF_OPTIONS = [
  'Full-Time',
  'Part-Time',
  'Kontrak',
  'Magang',
  'Freelance',
  'Fleksibel',
] as const;

export const CANDIDATE_AVAILABILITY_OPTIONS = [
  'Siap bergabung segera',
  '1 bulan notice',
  '2 minggu notice',
  '2 bulan notice',
  'Fleksibel / Sedang menjajaki',
] as const;

export function makeProfileItemId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function splitFullName(fullName: string): { firstName: string; lastName: string } {
  const cleaned = fullName.trim().replace(/\s+/g, ' ');
  if (!cleaned) return { firstName: '', lastName: '' };
  const idx = cleaned.indexOf(' ');
  if (idx === -1) return { firstName: cleaned.slice(0, 60), lastName: '' };
  return {
    firstName: cleaned.slice(0, idx).slice(0, 60),
    lastName: cleaned.slice(idx + 1).slice(0, 60),
  };
}

export function parseCareerHistoryJson(raw?: string): CandidateCareerItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x === 'object' && typeof x.title === 'string')
      .slice(0, 30)
      .map((x, i) => ({
        id: typeof x.id === 'string' && x.id ? x.id : `car-${i + 1}`,
        title: String(x.title ?? '').slice(0, 120),
        company: String(x.company ?? '').slice(0, 120),
        startMonth: String(x.startMonth ?? '').slice(0, 2),
        startYear: String(x.startYear ?? '').slice(0, 4),
        endMonth: String(x.endMonth ?? '').slice(0, 2),
        endYear: String(x.endYear ?? '').slice(0, 4),
        isCurrent: Boolean(x.isCurrent),
        description: String(x.description ?? '').slice(0, 1500),
      }));
  } catch {
    return [];
  }
}

export function parseEducationsJson(
  raw?: string,
  legacy?: { institution?: string; major?: string; graduationYear?: string; gpa?: string; educationLevel?: string },
): CandidateEducationItem[] {
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((x) => x && typeof x === 'object' && typeof x.qualification === 'string')
          .slice(0, 15)
          .map((x, i) => ({
            id: typeof x.id === 'string' && x.id ? x.id : `edu-${i + 1}`,
            qualification: String(x.qualification ?? '').slice(0, 140),
            institution: String(x.institution ?? '').slice(0, 140),
            isCompleted: x.isCompleted !== false,
            completionYear: String(x.completionYear ?? '').slice(0, 4),
            highlights: String(x.highlights ?? '').slice(0, 800),
          }));
      }
    } catch {
      // fall through to legacy
    }
  }
  if (legacy && (legacy.institution?.trim() || legacy.major?.trim())) {
    const qual = [legacy.educationLevel, legacy.major].filter(Boolean).join(' · ').trim() || 'Pendidikan';
    return [
      {
        id: 'edu-legacy-1',
        qualification: qual.slice(0, 140),
        institution: (legacy.institution ?? '').trim().slice(0, 140),
        isCompleted: Boolean(legacy.graduationYear?.trim()),
        completionYear: (legacy.graduationYear ?? '').trim().slice(0, 4),
        highlights: legacy.gpa?.trim() ? `IPK / Nilai: ${legacy.gpa.trim()}` : '',
      },
    ];
  }
  return [];
}

export function parseCertificationsJson(raw?: string): CandidateCertificationItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x === 'object' && typeof x.name === 'string')
      .slice(0, 30)
      .map((x, i) => {
        const kind = CERTIFICATION_KINDS.includes(x.kind) ? x.kind : 'Sertifikasi';
        return {
          id: typeof x.id === 'string' && x.id ? x.id : `cert-${i + 1}`,
          name: String(x.name ?? '').slice(0, 140),
          kind,
          issuer: String(x.issuer ?? '').slice(0, 140),
          issueMonth: String(x.issueMonth ?? '').slice(0, 2),
          issueYear: String(x.issueYear ?? '').slice(0, 4),
          expiryMonth: String(x.expiryMonth ?? '').slice(0, 2),
          expiryYear: String(x.expiryYear ?? '').slice(0, 4),
          noExpiry: Boolean(x.noExpiry),
          description: String(x.description ?? '').slice(0, 800),
        };
      });
  } catch {
    return [];
  }
}

export function parseSkillsListJson(raw?: string, legacySkills?: string): string[] {
  if (raw) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed
          .map((s) => String(s ?? '').trim())
          .filter(Boolean)
          .slice(0, 50);
      }
    } catch {
      // fall through
    }
  }
  if (legacySkills && legacySkills.trim()) {
    return legacySkills
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
      .slice(0, 50);
  }
  return [];
}

export function parseLanguagesJson(raw?: string): CandidateLanguageItem[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((x) => x && typeof x === 'object' && typeof x.name === 'string')
      .slice(0, 20)
      .map((x, i) => {
        const prof = LANGUAGE_PROFICIENCIES.includes(x.proficiency) ? x.proficiency : 'Menengah';
        return {
          id: typeof x.id === 'string' && x.id ? x.id : `lang-${i + 1}`,
          name: String(x.name ?? '').trim().slice(0, 60),
          proficiency: prof,
        };
      })
      .filter((x) => x.name.length > 0);
  } catch {
    return [];
  }
}

export function formatMonthYearRangeId(
  startMonth: string,
  startYear: string,
  endMonth: string,
  endYear: string,
  isCurrent: boolean,
): { rangeText: string; durationText: string } {
  const mLabel = (mm: string): string => {
    const idx = Number.parseInt(mm, 10) - 1;
    return idx >= 0 && idx < 12 ? MONTH_SHORT_ID[idx] : '';
  };
  const startLabel = [mLabel(startMonth), startYear].filter(Boolean).join(' ');
  const endLabel = isCurrent
    ? 'Saat ini'
    : [mLabel(endMonth), endYear].filter(Boolean).join(' ');

  let rangeText = '';
  if (startLabel && endLabel) rangeText = `${startLabel} - ${endLabel}`;
  else rangeText = startLabel || endLabel;

  let durationText = '';
  const sy = Number.parseInt(startYear, 10);
  if (sy >= 1960 && sy <= 2040) {
    const sm = Math.max(1, Math.min(12, Number.parseInt(startMonth, 10) || 1));
    const now = new Date();
    const ey = isCurrent ? now.getFullYear() : Number.parseInt(endYear, 10);
    const em = isCurrent
      ? now.getMonth() + 1
      : Math.max(1, Math.min(12, Number.parseInt(endMonth, 10) || 12));
    if (ey >= sy && ey <= 2040) {
      const totalMonths = (ey - sy) * 12 + (em - sm) + 1;
      if (totalMonths > 0) {
        const yrs = Math.floor(totalMonths / 12);
        const mos = totalMonths % 12;
        const parts: string[] = [];
        if (yrs > 0) parts.push(`${yrs} tahun`);
        if (mos > 0) parts.push(`${mos} bulan`);
        durationText = parts.join(' ');
      }
    }
  }
  return { rangeText, durationText };
}

export function createEmptyCandidateProfileInput(
  fullName = '',
  email = '',
  phone = '',
): CandidateProfileInput {
  const split = splitFullName(fullName);
  return {
    fullName: fullName.trim(),
    firstName: split.firstName,
    lastName: split.lastName,
    email: email.trim().toLowerCase(),
    phone: phone.trim(),
    phoneCountryCode: '+62',
    photoUrl: '',
    city: '',
    headline: '',
    bio: '',
    educationLevel: 'D4/S1',
    institution: '',
    major: '',
    graduationYear: '',
    gpa: '',
    experienceYears: 0,
    experienceSummary: '',
    skills: '',
    certifications: '',
    cvUrl: '',
    portfolioUrl: '',
    linkedinUrl: '',
    referencesText: '',
    availability: 'Siap bergabung segera',
    desiredRole: '',
    desiredEmploymentType: 'Full-Time',
    desiredLocation: '',
    expectedSalary: '',
    visibility: 'public',
    openToWork: true,
    careerHistoryJson: '[]',
    educationsJson: '[]',
    certificationsJson: '[]',
    skillsListJson: '[]',
    languagesJson: '[]',
    instagramUrl: '',
    facebookUrl: '',
    otherSocialUrl: '',
    desiredRolesJson: '[]',
    desiredLocationsJson: '[]',
  };
}

export function calcCandidateProfileStrength(profile: CandidateProfileInput | CandidateProfileRecord): {
  percent: number;
  label: string;
  completedCount: number;
  totalCount: number;
} {
  const careers = parseCareerHistoryJson(profile.careerHistoryJson);
  const edus = parseEducationsJson(profile.educationsJson, profile);
  const certs = parseCertificationsJson(profile.certificationsJson);
  const skills = parseSkillsListJson(profile.skillsListJson, profile.skills);
  const langs = parseLanguagesJson(profile.languagesJson);

  const checks = [
    profile.fullName.trim().length >= 2 && profile.phone.trim().length >= 6,
    isSafeCandidatePhotoUrl(profile.photoUrl),
    profile.city.trim().length >= 2 && profile.headline.trim().length >= 4,
    profile.bio.trim().length >= 20,
    careers.length > 0 || profile.experienceSummary.trim().length >= 15 || profile.experienceYears > 0,
    edus.length > 0 || (profile.institution.trim().length >= 2 && profile.major.trim().length >= 2),
    certs.length > 0 || profile.certifications.trim().length >= 3,
    skills.length > 0 || profile.skills.trim().length >= 3,
    langs.length > 0,
    profile.cvUrl.trim().startsWith('https://') || profile.desiredRole.trim().length >= 2,
  ];
  const completedCount = checks.filter(Boolean).length;
  const totalCount = checks.length;
  const percent = Math.round((completedCount / totalCount) * 100);
  const label =
    percent >= 90
      ? 'Sangat Lengkap'
      : percent >= 70
        ? 'Bagus!'
        : percent >= 40
          ? 'Cukup'
          : 'Perlu Dilengkapi';
  return { percent, label, completedCount, totalCount };
}

export function validateCandidateProfileInput(input: CandidateProfileInput): string | null {
  if (input.fullName.trim().length < 2 || input.fullName.trim().length > 120) {
    return 'Nama lengkap wajib diisi (2–120 karakter).';
  }
  const emailErr = validateStrictEmail(input.email);
  if (emailErr) {
    return emailErr;
  }
  const phone = input.phone.trim();
  if (phone.length > 32 || (phone !== '' && !BLUEPRINT_LIMITS.jobWhatsappRegex.test(phone))) {
    return 'Nomor telepon hanya boleh berisi angka, +, -, spasi, atau tanda kurung (maks 32 karakter).';
  }
  if ((input.firstName ?? '').length > 60) return 'Nama depan maksimal 60 karakter.';
  if ((input.lastName ?? '').length > 60) return 'Nama belakang maksimal 60 karakter.';
  const pCode = (input.phoneCountryCode ?? '').trim();
  if (pCode !== '' && (pCode.length > 10 || !/^\+[0-9]{1,5}$/.test(pCode))) {
    return 'Kode negara telepon tidak valid.';
  }
  const photo = (input.photoUrl ?? '').trim();
  if (photo !== '' && (photo.length > 35000 || !SAFE_PHOTO_URL_REGEX.test(photo))) {
    return 'Format foto profil tidak valid atau ukuran melebihi batas (gunakan JPG/PNG/WebP atau tautan HTTPS).';
  }
  if (input.city.trim().length > 100) return 'Kota domisili maksimal 100 karakter.';
  if (input.headline.trim().length > 140) return 'Headline profesi maksimal 140 karakter.';
  if (input.bio.trim().length > 1500) return 'Ringkasan diri maksimal 1.500 karakter.';
  if (input.institution.trim().length > 140) return 'Nama institusi maksimal 140 karakter.';
  if (input.major.trim().length > 120) return 'Jurusan maksimal 120 karakter.';
  const grad = input.graduationYear.trim();
  if (grad && !/^[0-9]{4}$/.test(grad)) {
    return 'Tahun lulus harus 4 digit angka (contoh: 2026).';
  }
  if (input.gpa.trim().length > 12) return 'IPK maksimal 12 karakter.';
  if (
    !Number.isInteger(input.experienceYears) ||
    input.experienceYears < 0 ||
    input.experienceYears > 50
  ) {
    return 'Lama pengalaman kerja harus bilangan bulat 0–50 tahun.';
  }
  if (input.experienceSummary.trim().length > 2000) {
    return 'Ringkasan pengalaman maksimal 2.000 karakter.';
  }
  if (input.skills.trim().length > 400) return 'Daftar keahlian maksimal 400 karakter.';
  if (input.certifications.trim().length > 500) return 'Sertifikasi maksimal 500 karakter.';
  if ((input.careerHistoryJson ?? '').length > 20000) {
    return 'Riwayat karier melebihi batas penyimpanan (maks 20.000 karakter).';
  }
  if ((input.educationsJson ?? '').length > 10000) {
    return 'Daftar pendidikan melebihi batas penyimpanan (maks 10.000 karakter).';
  }
  if ((input.certificationsJson ?? '').length > 15000) {
    return 'Daftar lisensi & sertifikasi melebihi batas penyimpanan (maks 15.000 karakter).';
  }
  if ((input.skillsListJson ?? '').length > 4000) {
    return 'Daftar keahlian melebihi batas penyimpanan (maks 4.000 karakter).';
  }
  if ((input.languagesJson ?? '').length > 4000) {
    return 'Daftar bahasa melebihi batas penyimpanan (maks 4.000 karakter).';
  }
  const cv = input.cvUrl.trim();
  if (cv.length > 500 || !BLUEPRINT_LIMITS.safeHttpsUrlRegex.test(cv)) {
    return 'Tautan CV utama harus kosong atau diawali https://.';
  }
  const port = input.portfolioUrl.trim();
  if (port.length > 500 || !BLUEPRINT_LIMITS.safeHttpsUrlRegex.test(port)) {
    return 'Tautan portofolio harus kosong atau diawali https://.';
  }
  const li = input.linkedinUrl.trim();
  if (li.length > 500 || !BLUEPRINT_LIMITS.safeHttpsUrlRegex.test(li)) {
    return 'Tautan LinkedIn harus kosong atau diawali https://.';
  }
  const ig = (input.instagramUrl ?? '').trim();
  if (ig.length > 500 || !BLUEPRINT_LIMITS.safeHttpsUrlRegex.test(ig)) {
    return 'Tautan Instagram harus kosong atau diawali https://.';
  }
  const fb = (input.facebookUrl ?? '').trim();
  if (fb.length > 500 || !BLUEPRINT_LIMITS.safeHttpsUrlRegex.test(fb)) {
    return 'Tautan Facebook harus kosong atau diawali https://.';
  }
  const otherSoc = (input.otherSocialUrl ?? '').trim();
  if (otherSoc.length > 500 || !BLUEPRINT_LIMITS.safeHttpsUrlRegex.test(otherSoc)) {
    return 'Tautan sosial media lainnya harus kosong atau diawali https://.';
  }
  if ((input.desiredRolesJson ?? '').length > 4000) {
    return 'Daftar peran yang diminati melebihi batas penyimpanan.';
  }
  if ((input.desiredLocationsJson ?? '').length > 4000) {
    return 'Daftar lokasi kerja preferensi melebihi batas penyimpanan.';
  }
  if (input.referencesText.trim().length > 600) return 'Referensi maksimal 600 karakter.';
  if (input.availability.trim().length > 60) return 'Ketersediaan maksimal 60 karakter.';
  if (input.desiredRole.trim().length > 140) return 'Posisi yang diminati maksimal 140 karakter.';
  if (input.desiredEmploymentType.trim().length > 60) return 'Tipe kerja maksimal 60 karakter.';
  if (input.desiredLocation.trim().length > 120) return 'Lokasi preferensi maksimal 120 karakter.';
  if (input.expectedSalary.trim().length > 80) return 'Ekspektasi gaji maksimal 80 karakter.';
  return null;
}

export function formatChatTimestampId(ts: unknown): string {
  if (!ts) return 'Baru saja';
  let date: Date | null = null;
  if (ts instanceof Date) {
    date = ts;
  } else if (
    typeof ts === 'object' &&
    ts !== null &&
    'toDate' in ts &&
    typeof (ts as { toDate: unknown }).toDate === 'function'
  ) {
    date = (ts as { toDate: () => Date }).toDate();
  } else if (typeof ts === 'string' || typeof ts === 'number') {
    const parsed = new Date(ts);
    if (!Number.isNaN(parsed.getTime())) date = parsed;
  }
  if (!date) return 'Baru saja';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

// ============================================================
// STRICT EMAIL VALIDATION (Shared across Auth, Forms & Billing)
// ============================================================

const STRICT_EMAIL_REGEX =
  /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;

const COMMON_EMAIL_DOMAIN_TYPOS: Record<string, string> = {
  'gmial.com': 'gmail.com',
  'gmai.com': 'gmail.com',
  'gamil.com': 'gmail.com',
  'gnail.com': 'gmail.com',
  'gmail.co': 'gmail.com',
  'gmail.con': 'gmail.com',
  'yaho.com': 'yahoo.com',
  'yahoo.con': 'yahoo.com',
  'yhoo.com': 'yahoo.com',
  'outlok.com': 'outlook.com',
  'hotmal.com': 'hotmail.com',
  'hotmail.con': 'hotmail.com',
};

export function validateStrictEmail(rawEmail: string): string | null {
  const email = rawEmail.trim();
  if (!email) return 'Alamat email wajib diisi.';
  if (email.length < 6 || email.length > 160) {
    return 'Panjang alamat email harus 6–160 karakter.';
  }
  if (/\s/.test(email)) {
    return 'Alamat email tidak boleh mengandung spasi.';
  }
  if (email.includes('..')) {
    return 'Alamat email tidak boleh mengandung titik ganda (..).';
  }
  if (!STRICT_EMAIL_REGEX.test(email)) {
    return 'Format email tidak valid (contoh: nama@perusahaan.co.id).';
  }
  const atIndex = email.indexOf('@');
  const local = email.slice(0, atIndex);
  const domain = email.slice(atIndex + 1).toLowerCase();
  if (local.length === 0 || local.length > 64) {
    return 'Bagian sebelum @ pada email terlalu panjang atau kosong.';
  }
  if (local.startsWith('.') || local.endsWith('.')) {
    return 'Bagian sebelum @ tidak boleh diawali atau diakhiri titik.';
  }
  const labels = domain.split('.');
  if (labels.length < 2) {
    return 'Domain email wajib memiliki ekstensi yang valid (contoh: .com / .co.id).';
  }
  for (const label of labels) {
    if (!label || label.startsWith('-') || label.endsWith('-')) {
      return 'Format domain email tidak valid.';
    }
  }
  const tld = labels[labels.length - 1];
  if (!/^[a-z]{2,18}$/.test(tld)) {
    return 'Ekstensi domain email (TLD) minimal 2 huruf dan harus valid.';
  }
  if (COMMON_EMAIL_DOMAIN_TYPOS[domain]) {
    return `Domain "${domain}" terlihat salah ketik. Maksud Anda "${COMMON_EMAIL_DOMAIN_TYPOS[domain]}"?`;
  }
  return null;
}

// ============================================================
// MULTI-TENANT PERUSAHAAN / EMPLOYER PORTAL TYPES & VALIDATORS
// ============================================================

export type EmployerRole = 'admin' | 'recruiter' | 'viewer';
export type CompanyStatus = 'active' | 'pending' | 'suspended';
export type CompanyMemberStatus = 'active' | 'invited';
export type CompanyInvoiceStatus = 'unpaid' | 'paid' | 'expired';

export const COMPANY_SIZE_OPTIONS = [
  '1–10 karyawan',
  '11–50 karyawan',
  '51–200 karyawan',
  '201–500 karyawan',
  '501–1.000 karyawan',
  '1.001–5.000 karyawan',
  '5.000+ karyawan',
] as const;

export const COMPANY_INDUSTRY_OPTIONS = [
  'Manufaktur & Produksi',
  'FMCG & Ritel',
  'Teknologi & IT',
  'Perbankan & Keuangan',
  'Farmasi & Kesehatan',
  'Logistik & Distribusi',
  'Konstruksi & Properti',
  'Pendidikan & Pelatihan',
  'Perhotelan & Pariwisata',
  'Energi & Pertambangan',
  'Telekomunikasi & Media',
  'Konsultansi & Jasa Profesional',
  'Agribisnis',
  'Lainnya',
] as const;

export const DEFAULT_COMPANY_JOB_QUOTA = 5;

export type CompanyPackageQuota = 5 | 25 | 45 | 60 | 85 | 100;

export const COMPANY_PACKAGE_QUOTAS: readonly CompanyPackageQuota[] = [
  5, 25, 45, 60, 85, 100,
] as const;

export const COMPANY_DURATION_OPTIONS = ['3 bulan', '4 bulan', '6 bulan', '1 tahun'] as const;

export interface CompanyPackagePreset {
  quotaLimit: CompanyPackageQuota;
  priceIdr: number;
  unitPriceIdr: number;
  duration: string;
  benefit: string;
}

export const COMPANY_PACKAGE_PRESETS: Record<CompanyPackageQuota, CompanyPackagePreset> = {
  100: {
    quotaLimit: 100,
    priceIdr: 5_500_000,
    unitPriceIdr: 55_000,
    duration: '1 tahun',
    benefit: 'Alat Psikotes, Talent Search, dan 1 tahun',
  },
  85: {
    quotaLimit: 85,
    priceIdr: 4_500_000,
    unitPriceIdr: 53_000,
    duration: '1 tahun',
    benefit: 'Alat Psikotes dan 1 tahun',
  },
  60: {
    quotaLimit: 60,
    priceIdr: 3_750_000,
    unitPriceIdr: 62_500,
    duration: '6 bulan',
    benefit: 'Alat Psikotes dan 6 bulan',
  },
  45: {
    quotaLimit: 45,
    priceIdr: 3_250_000,
    unitPriceIdr: 73_000,
    duration: '6 bulan',
    benefit: 'Durasi 6 bulan',
  },
  25: {
    quotaLimit: 25,
    priceIdr: 2_500_000,
    unitPriceIdr: 100_000,
    duration: '4 bulan',
    benefit: 'Durasi 4 bulan',
  },
  5: {
    quotaLimit: 5,
    priceIdr: 0,
    unitPriceIdr: 0,
    duration: '3 bulan',
    benefit: 'Trial / Percobaan (Free / Tidak Berbayar)',
  },
};

export interface EffectiveCompanyPackage {
  quotaLimit: number;
  duration: string;
  benefit: string;
  priceIdr: number;
  unitPriceIdr: number;
  packageStartDate?: string;
  packageEndDate?: string;
}

export function parsePackageDurationMonths(duration: string): number {
  const lower = duration.toLowerCase();
  if (lower.includes('tahun')) {
    const yrs = Number.parseInt(lower.replace(/\D/g, ''), 10) || 1;
    return Math.min(12, Math.max(1, yrs * 12));
  }
  const months = Number.parseInt(lower.replace(/\D/g, ''), 10);
  if (Number.isFinite(months) && months > 0) {
    return Math.min(12, months);
  }
  return 6;
}

function addMonthsIsoDate(baseDate: Date, months: number): string {
  const d = new Date(Date.UTC(baseDate.getUTCFullYear(), baseDate.getUTCMonth(), baseDate.getUTCDate()));
  d.setUTCMonth(d.getUTCMonth() + months);
  return d.toISOString().slice(0, 10);
}

/**
 * Computes new active contract window for full-package top-up / renewal:
 * Duration follows the newly activated package (max 1 year / 12 months from activation,
 * never stacking e.g. 6 months + 1 year = 18 months). If an existing contract already ends
 * further in the future (still <= 1 year from activation), the farther date is kept.
 */
export function computeAccumulatedPackageWindow(
  existingEndDate: string | undefined,
  newDuration: string,
  activationDate: Date = new Date(),
): { startDate: string; endDate: string } {
  const startDate = activationDate.toISOString().slice(0, 10);
  const cappedMonths = Math.min(12, Math.max(1, parsePackageDurationMonths(newDuration)));
  const candidateEnd = addMonthsIsoDate(activationDate, cappedMonths);
  const maxAllowedEnd = addMonthsIsoDate(activationDate, 12);

  if (
    existingEndDate &&
    /^20[2-3][0-9]-(0[1-9]|1[0-2])-(0[1-9]|[12][0-9]|3[01])$/.test(existingEndDate) &&
    existingEndDate > candidateEnd
  ) {
    return {
      startDate,
      endDate: existingEndDate > maxAllowedEnd ? maxAllowedEnd : existingEndDate,
    };
  }

  return { startDate, endDate: candidateEnd };
}

export function mergeAccumulatedBenefit(
  existingBenefit: string,
  newPackageBenefit: string,
  newDuration: string,
): string {
  const combinedLower = `${existingBenefit} ${newPackageBenefit}`.toLowerCase();
  const hasPsychotes = combinedLower.includes('psikotes');
  const hasTalentSearch = combinedLower.includes('talent search');
  const tools: string[] = [];
  if (hasPsychotes) tools.push('Alat Psikotes');
  if (hasTalentSearch) tools.push('Talent Search');
  if (tools.length === 0) {
    return newPackageBenefit || `Durasi ${newDuration}`;
  }
  if (tools.length === 1) {
    return `${tools[0]} dan ${newDuration}`;
  }
  return `${tools.join(', ')}, dan ${newDuration}`;
}

export function getPackagePresetByQuota(quota: number): CompanyPackagePreset | null {
  if (
    quota === 5 ||
    quota === 25 ||
    quota === 45 ||
    quota === 60 ||
    quota === 85 ||
    quota === 100
  ) {
    return COMPANY_PACKAGE_PRESETS[quota];
  }
  return null;
}

export function getEffectiveCompanyPackage(
  company:
    | Partial<
        Pick<
          CompanyRecord,
          | 'name'
          | 'jobQuotaLimit'
          | 'packageDuration'
          | 'packageBenefit'
          | 'packagePriceIdr'
          | 'unitPriceIdr'
          | 'packageStartDate'
          | 'packageEndDate'
        >
      >
    | null
    | undefined,
): EffectiveCompanyPackage {
  const isBekasiPropertindo = Boolean(
    company?.name && company.name.toLowerCase().includes('bekasi propertindo'),
  );
  const rawQuota =
    typeof company?.jobQuotaLimit === 'number' &&
    Number.isFinite(company.jobQuotaLimit) &&
    company.jobQuotaLimit >= 0
      ? company.jobQuotaLimit
      : undefined;

  const effectiveQuota =
    isBekasiPropertindo &&
    (rawQuota === undefined || rawQuota <= DEFAULT_COMPANY_JOB_QUOTA) &&
    !company?.packagePriceIdr
      ? 60
      : rawQuota ?? DEFAULT_COMPANY_JOB_QUOTA;

  const preset = getPackagePresetByQuota(effectiveQuota);
  const duration = company?.packageDuration?.trim() || preset?.duration || '3 bulan';
  const benefit =
    company?.packageBenefit?.trim() ||
    preset?.benefit ||
    (effectiveQuota <= DEFAULT_COMPANY_JOB_QUOTA ? 'Paket Uji Coba / Trial' : `Durasi ${duration}`);
  const priceIdr =
    typeof company?.packagePriceIdr === 'number' && Number.isFinite(company.packagePriceIdr)
      ? company.packagePriceIdr
      : preset?.priceIdr ?? 0;
  const unitPriceIdr =
    typeof company?.unitPriceIdr === 'number' && Number.isFinite(company.unitPriceIdr)
      ? company.unitPriceIdr
      : preset?.unitPriceIdr ??
        (effectiveQuota > 0 && priceIdr > 0 ? Math.round(priceIdr / effectiveQuota) : 0);

  return {
    quotaLimit: effectiveQuota,
    duration,
    benefit,
    priceIdr,
    unitPriceIdr,
    packageStartDate: company?.packageStartDate || undefined,
    packageEndDate: company?.packageEndDate || undefined,
  };
}

export function getCompanyQuotaLimit(
  company:
    | Partial<
        Pick<
          CompanyRecord,
          | 'name'
          | 'jobQuotaLimit'
          | 'packageDuration'
          | 'packageBenefit'
          | 'packagePriceIdr'
          | 'unitPriceIdr'
          | 'packageStartDate'
          | 'packageEndDate'
        >
      >
    | null
    | undefined,
): number {
  return getEffectiveCompanyPackage(company).quotaLimit;
}

export interface CompanyRecord {
  id: string;
  ownerUid: string;
  name: string;
  accountCode: string;
  regNumber: string;
  logoUrl: string;
  bannerUrl: string;
  industry: string;
  specialization: string;
  size: string;
  hqLocation: string;
  website: string;
  tagline: string;
  description: string;
  mission: string;
  highlights: string;
  awards: string;
  culture: string;
  benefits: string;
  galleryUrlsJson: string;
  status: CompanyStatus;
  jobQuotaLimit?: number;
  packageDuration?: string;
  packageBenefit?: string;
  packagePriceIdr?: number;
  unitPriceIdr?: number;
  packageStartDate?: string;
  packageEndDate?: string;
  verificationNote?: string;
  verifiedBy?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CompanyQuotaRequestStatus = 'pending' | 'approved' | 'rejected';

export interface CompanyQuotaRequestRecord {
  id: string;
  companyId: string;
  companyName: string;
  requestedByUid: string;
  requestedByName: string;
  currentLimit: number;
  requestedLimit: number;
  addedQuota?: number;
  requestedPackageQuota?: number;
  reason: string;
  status: CompanyQuotaRequestStatus;
  adminNote: string;
  reviewedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CompanySupportSenderRole = 'company' | 'admin';

export interface CompanySupportMessageRecord {
  id: string;
  companyId: string;
  companyName: string;
  senderRole: CompanySupportSenderRole;
  senderUid: string;
  senderName: string;
  body: string;
  isRead: boolean;
  createdAt?: unknown;
}

export type CandidateSupportSenderRole = 'candidate' | 'admin';

export interface CandidateSupportMessageRecord {
  id: string;
  candidateUid: string;
  candidateName: string;
  candidateEmail: string;
  senderRole: CandidateSupportSenderRole;
  senderUid: string;
  senderName: string;
  body: string;
  isRead: boolean;
  createdAt?: unknown;
}

export interface CompanyFormInput {
  name: string;
  regNumber: string;
  logoUrl: string;
  bannerUrl: string;
  industry: string;
  specialization: string;
  size: string;
  hqLocation: string;
  website: string;
  tagline: string;
  description: string;
  mission: string;
  highlights: string;
  awards: string;
  culture: string;
  benefits: string;
  galleryUrlsJson: string;
}

export interface CompanyBillingRecord {
  companyId: string;
  npwp: string;
  companyAddress: string;
  billingAddress: string;
  billingEmail: string;
  primaryContactName: string;
  primaryContactEmail: string;
  primaryContactPhone: string;
  updatedAt?: unknown;
}

export interface CompanyBillingInput {
  npwp: string;
  companyAddress: string;
  billingAddress: string;
  billingEmail: string;
  primaryContactName: string;
  primaryContactEmail: string;
  primaryContactPhone: string;
}

export interface EmployerUserRecord {
  uid: string;
  companyId: string;
  email: string;
  displayName: string;
  role: EmployerRole;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CompanyMemberRecord {
  id: string;
  companyId: string;
  uid: string;
  email: string;
  displayName: string;
  role: EmployerRole;
  isPrimaryContact: boolean;
  canPostJobs: boolean;
  canAccessAllJobs: boolean;
  canViewReports: boolean;
  canTalentSearch: boolean;
  status: CompanyMemberStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CompanyMemberInput {
  email: string;
  displayName: string;
  role: EmployerRole;
  isPrimaryContact: boolean;
  canPostJobs: boolean;
  canAccessAllJobs: boolean;
  canViewReports: boolean;
  canTalentSearch: boolean;
}

export interface CompanyBrandRecord {
  id: string;
  companyId: string;
  name: string;
  code: string;
  logoUrl: string;
  coverImageUrl: string;
  isDefault: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CompanyBrandInput {
  name: string;
  code: string;
  logoUrl: string;
  coverImageUrl: string;
  isDefault: boolean;
}

export interface CompanyInvoiceRecord {
  id: string;
  companyId: string;
  invoiceNumber: string;
  description: string;
  dueDate: string;
  amountIdr: number;
  status: CompanyInvoiceStatus;
  issuedAt: string;
  paidAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export function isSafeImageDataOrHttpsUrl(url: string, maxLen = 65000): boolean {
  const trimmed = (url ?? '').trim();
  if (!trimmed) return true;
  if (trimmed.length > maxLen) return false;
  return (
    /^https:\/\/[^\s]+$/i.test(trimmed) ||
    /^data:image\/(png|jpe?g|webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)
  );
}

export function getCompanyInitials(companyName: string): string {
  const cleaned = companyName
    .replace(/\b(PT|CV|UD|TBK|INDONESIA|PERSERO)\b\.?/gi, ' ')
    .trim();
  const parts = (cleaned || companyName).split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'PR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export function validateCompanyInput(input: CompanyFormInput): string | null {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 140) {
    return 'Nama perusahaan wajib diisi (2–140 karakter).';
  }
  if (input.regNumber.trim().length > 60) return 'Nomor pendaftaran maksimal 60 karakter.';
  if (!isSafeImageDataOrHttpsUrl(input.logoUrl, 65000)) {
    return 'Format logo perusahaan tidak valid atau terlalu besar (gunakan JPG/PNG/WebP atau tautan HTTPS).';
  }
  if (!isSafeImageDataOrHttpsUrl(input.bannerUrl, 90000)) {
    return 'Format banner perusahaan tidak valid atau terlalu besar.';
  }
  if (input.industry.trim().length > 80) return 'Industri maksimal 80 karakter.';
  if (input.specialization.trim().length > 120) return 'Spesialisasi maksimal 120 karakter.';
  if (input.size.trim().length > 60) return 'Ukuran perusahaan maksimal 60 karakter.';
  if (input.hqLocation.trim().length > 140) return 'Lokasi kantor pusat maksimal 140 karakter.';
  const web = input.website.trim();
  if (web && (web.length > 300 || !BLUEPRINT_LIMITS.safeHttpsUrlRegex.test(web))) {
    return 'Website perusahaan harus kosong atau diawali https://.';
  }
  if (input.tagline.trim().length > 180) return 'Tagline maksimal 180 karakter.';
  if (input.description.trim().length > 2500) return 'Deskripsi perusahaan maksimal 2.500 karakter.';
  if (input.mission.trim().length > 1000) return 'Misi perusahaan maksimal 1.000 karakter.';
  if (input.highlights.trim().length > 1500) return 'Sorotan perusahaan maksimal 1.500 karakter.';
  if (input.awards.trim().length > 1000) return 'Penghargaan maksimal 1.000 karakter.';
  if (input.culture.trim().length > 1500) return 'Budaya kerja maksimal 1.500 karakter.';
  if (input.benefits.trim().length > 1500) return 'Tunjangan & fasilitas maksimal 1.500 karakter.';
  if ((input.galleryUrlsJson ?? '').length > 5000) return 'Daftar galeri terlalu panjang.';
  return null;
}

export function validateCompanyBillingInput(input: CompanyBillingInput): string | null {
  if (input.npwp.trim().length > 40) return 'NPWP maksimal 40 karakter.';
  if (input.companyAddress.trim().length > 400) return 'Alamat perusahaan maksimal 400 karakter.';
  if (input.billingAddress.trim().length > 400) return 'Alamat penagihan maksimal 400 karakter.';
  const billingEmail = input.billingEmail.trim();
  if (billingEmail) {
    const err = validateStrictEmail(billingEmail);
    if (err) return `Email penagihan tidak valid: ${err}`;
  }
  if (input.primaryContactName.trim().length > 120) {
    return 'Nama kontak utama maksimal 120 karakter.';
  }
  const pcEmail = input.primaryContactEmail.trim();
  if (pcEmail) {
    const err = validateStrictEmail(pcEmail);
    if (err) return `Email kontak utama tidak valid: ${err}`;
  }
  const phone = input.primaryContactPhone.trim();
  if (phone && (phone.length > 32 || !BLUEPRINT_LIMITS.jobWhatsappRegex.test(phone))) {
    return 'Nomor telepon kontak utama tidak valid.';
  }
  return null;
}

export function validateCompanyMemberInput(input: CompanyMemberInput): string | null {
  const emailErr = validateStrictEmail(input.email);
  if (emailErr) return emailErr;
  const name = input.displayName.trim();
  if (name.length < 2 || name.length > 120) {
    return 'Nama anggota tim wajib diisi (2–120 karakter).';
  }
  if (!['admin', 'recruiter', 'viewer'].includes(input.role)) {
    return 'Peran anggota tim tidak valid.';
  }
  return null;
}

export function validateCompanyBrandInput(input: CompanyBrandInput): string | null {
  const name = input.name.trim();
  if (name.length < 2 || name.length > 120) {
    return 'Nama merk/brand wajib diisi (2–120 karakter).';
  }
  if (input.code.trim().length > 40) return 'Kode merk maksimal 40 karakter.';
  if (!isSafeImageDataOrHttpsUrl(input.logoUrl, 65000)) {
    return 'Format logo merk tidak valid atau terlalu besar.';
  }
  if (!isSafeImageDataOrHttpsUrl(input.coverImageUrl, 90000)) {
    return 'Format gambar sampul merk tidak valid atau terlalu besar.';
  }
  return null;
}

