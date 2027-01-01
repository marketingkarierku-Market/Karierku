import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  Download,
  Handshake,
  Mail,
  Send,
  Trash2,
  Users,
} from 'lucide-react';
import { HR_CERT_SCHEMES } from '../data/karierkuCatalog';
import {
  FORMAT_LABELS,
  INQUIRY_STATUS_LABELS,
  INTEREST_LABELS,
  PROGRAM_TYPE_LABELS,
  REGISTRATION_STATUS_LABELS,
  exportRegistrationsCsv,
  formatDateRangeId,
  formatNumberId,
  validateInquiryInput,
  validateRegistrationInput,
  type Event2027Record,
  type EventFormat,
  type InquiryFormInput,
  type InquiryInterest,
  type InquiryQuarter,
  type InquiryRecord,
  type InquiryStatus,
  type ProgramType,
  type RegistrationFormInput,
  type RegistrationRecord,
  type RegistrationStatus,
} from '../types/karierku';

export type FormTab = 'peserta' | 'kemitraan';

export interface ConsultationPrefill {
  tab?: FormTab;
  topic: string;
  interest: InquiryInterest;
  programType?: ProgramType;
  selectedPackage?: string;
  eventId?: string;
  attendanceMode?: EventFormat;
  preferredSchedule?: string;
  nonce: number;
}

interface PartnershipSectionProps {
  events: Event2027Record[];
  isAdmin: boolean;
  inquiries: InquiryRecord[];
  inquiriesLoading: boolean;
  registrations: RegistrationRecord[];
  registrationsLoading: boolean;
  prefillRequest?: ConsultationPrefill | null;
  onSubmitInquiry: (data: InquiryFormInput) => Promise<void>;
  onUpdateInquiryStatus: (id: string, status: InquiryStatus) => Promise<void>;
  onDeleteInquiry: (id: string) => Promise<void>;
  onSubmitRegistration: (data: RegistrationFormInput) => Promise<void>;
  onUpdateRegistrationStatus: (id: string, status: RegistrationStatus) => Promise<void>;
  onDeleteRegistration: (id: string) => Promise<void>;
}

const DEFAULT_INQUIRY: InquiryFormInput = {
  fullName: '',
  organization: '',
  email: '',
  phone: '',
  interestType: 'kemitraan',
  preferredQuarter: 'Q2',
  message: '',
};

const CUSTOM_PACKAGE_VALUE = '__custom__';

const BNSP_OPTIONS = HR_CERT_SCHEMES.map((s) => ({
  id: s.id,
  label: `${s.title} (${s.singlePrice?.promo ?? 'Promo 2027'})`,
  schedule: 'Bimtek Online & Ujikom Offline 2027',
  mode: 'hybrid' as EventFormat,
}));

function buildDefaultRegistration(): RegistrationFormInput {
  return {
    fullName: '',
    email: '',
    phone: '',
    organization: '',
    programType: 'sertifikasi_bnsp',
    selectedPackage: BNSP_OPTIONS[0]?.label ?? '',
    eventId: '',
    attendanceMode: 'hybrid',
    participantCount: 1,
    preferredSchedule: 'Q1 2027 (Bimtek Online & Ujikom Offline)',
    notes: '',
  };
}

export function PartnershipSection({
  events,
  isAdmin,
  inquiries,
  inquiriesLoading,
  registrations,
  registrationsLoading,
  prefillRequest,
  onSubmitInquiry,
  onUpdateInquiryStatus,
  onDeleteInquiry,
  onSubmitRegistration,
  onUpdateRegistrationStatus,
  onDeleteRegistration,
}: PartnershipSectionProps) {
  const [activeTab, setActiveTab] = useState<FormTab>('peserta');
  const [adminInboxTab, setAdminInboxTab] = useState<'peserta' | 'kemitraan'>('peserta');

  // Inquiry form state
  const [inquiryForm, setInquiryForm] = useState<InquiryFormInput>(DEFAULT_INQUIRY);
  const [isSubmittingInquiry, setIsSubmittingInquiry] = useState(false);
  const [inquiryError, setInquiryError] = useState<string | null>(null);
  const [inquirySuccess, setInquirySuccess] = useState(false);

  // Registration form state
  const [regForm, setRegForm] = useState<RegistrationFormInput>(buildDefaultRegistration);
  const [useCustomPackage, setUseCustomPackage] = useState(false);
  const [isSubmittingReg, setIsSubmittingReg] = useState(false);
  const [regError, setRegError] = useState<string | null>(null);
  const [regSuccessPkg, setRegSuccessPkg] = useState<string | null>(null);

  const packageChoices = useMemo(() => {
    if (regForm.programType === 'sertifikasi_bnsp') {
      return BNSP_OPTIONS;
    }
    return events
      .filter((ev) => ev.category === regForm.programType)
      .sort((a, b) => a.dateStart.localeCompare(b.dateStart))
      .map((ev) => ({
        id: ev.id,
        label: ev.title,
        schedule: `${ev.quarter} · ${formatDateRangeId(ev.dateStart, ev.dateEnd)}`,
        mode: ev.format,
      }));
  }, [regForm.programType, events]);

  useEffect(() => {
    if (!prefillRequest) return;

    if (prefillRequest.tab === 'peserta' && prefillRequest.programType) {
      setActiveTab('peserta');
      setRegSuccessPkg(null);
      setRegError(null);
      setUseCustomPackage(false);
      setRegForm((prev) => ({
        ...prev,
        programType: prefillRequest.programType as ProgramType,
        selectedPackage: prefillRequest.selectedPackage || prefillRequest.topic,
        eventId: prefillRequest.eventId ?? '',
        attendanceMode: prefillRequest.attendanceMode ?? prev.attendanceMode,
        preferredSchedule: prefillRequest.preferredSchedule ?? prev.preferredSchedule,
      }));
    } else {
      setActiveTab('kemitraan');
      setInquirySuccess(false);
      setInquiryError(null);
      setInquiryForm((prev) => ({
        ...prev,
        interestType: prefillRequest.interest,
        message: `Halo tim Karierku, saya ingin menanyakan informasi lebih lanjut mengenai ${prefillRequest.topic}.`,
      }));
    }
  }, [prefillRequest]);

  const handleProgramTypeChange = (nextType: ProgramType) => {
    setRegSuccessPkg(null);
    if (nextType === 'sertifikasi_bnsp') {
      setUseCustomPackage(false);
      setRegForm((prev) => ({
        ...prev,
        programType: nextType,
        selectedPackage: BNSP_OPTIONS[0]?.label ?? '',
        eventId: '',
        attendanceMode: 'hybrid',
        preferredSchedule: 'Q1 2027 (Bimtek Online & Ujikom Offline)',
      }));
      return;
    }

    const matching = events
      .filter((ev) => ev.category === nextType)
      .sort((a, b) => a.dateStart.localeCompare(b.dateStart));

    if (matching.length > 0) {
      const first = matching[0];
      setUseCustomPackage(false);
      setRegForm((prev) => ({
        ...prev,
        programType: nextType,
        selectedPackage: first.title,
        eventId: first.id,
        attendanceMode: first.format,
        preferredSchedule: `${first.quarter} · ${formatDateRangeId(first.dateStart, first.dateEnd)}`,
      }));
    } else {
      setUseCustomPackage(true);
      setRegForm((prev) => ({
        ...prev,
        programType: nextType,
        selectedPackage: '',
        eventId: '',
      }));
    }
  };

  const handleSelectPackage = (value: string) => {
    if (value === CUSTOM_PACKAGE_VALUE) {
      setUseCustomPackage(true);
      setRegForm((prev) => ({ ...prev, selectedPackage: '', eventId: '' }));
      return;
    }
    setUseCustomPackage(false);
    const chosen = packageChoices.find((opt) => opt.label === value);
    setRegForm((prev) => ({
      ...prev,
      selectedPackage: value,
      eventId: chosen && regForm.programType !== 'sertifikasi_bnsp' ? chosen.id : '',
      attendanceMode: chosen?.mode ?? prev.attendanceMode,
      preferredSchedule: chosen?.schedule ?? prev.preferredSchedule,
    }));
  };

  const handleRegistrationSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setRegSuccessPkg(null);

    const validationError = validateRegistrationInput(regForm);
    if (validationError) {
      setRegError(validationError);
      return;
    }

    setRegError(null);
    setIsSubmittingReg(true);
    try {
      const sanitized: RegistrationFormInput = {
        fullName: regForm.fullName.trim(),
        email: regForm.email.trim(),
        phone: regForm.phone.trim(),
        organization: regForm.organization.trim(),
        programType: regForm.programType,
        selectedPackage: regForm.selectedPackage.trim(),
        eventId: regForm.eventId.trim(),
        attendanceMode: regForm.attendanceMode,
        participantCount: regForm.participantCount,
        preferredSchedule: regForm.preferredSchedule.trim(),
        notes: regForm.notes.trim(),
      };
      await onSubmitRegistration(sanitized);
      setRegSuccessPkg(sanitized.selectedPackage);
      setRegForm(buildDefaultRegistration());
      setUseCustomPackage(false);
    } catch (err) {
      setRegError(err instanceof Error ? err.message : 'Gagal mengirim pendaftaran peserta.');
    } finally {
      setIsSubmittingReg(false);
    }
  };

  const handleInquirySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setInquirySuccess(false);

    const validationError = validateInquiryInput(inquiryForm);
    if (validationError) {
      setInquiryError(validationError);
      return;
    }

    setInquiryError(null);
    setIsSubmittingInquiry(true);
    try {
      await onSubmitInquiry({
        fullName: inquiryForm.fullName.trim(),
        organization: inquiryForm.organization.trim(),
        email: inquiryForm.email.trim(),
        phone: inquiryForm.phone.trim(),
        interestType: inquiryForm.interestType,
        preferredQuarter: inquiryForm.preferredQuarter,
        message: inquiryForm.message.trim(),
      });
      setInquiryForm(DEFAULT_INQUIRY);
      setInquirySuccess(true);
    } catch (err) {
      setInquiryError(err instanceof Error ? err.message : 'Gagal mengirim usulan event.');
    } finally {
      setIsSubmittingInquiry(false);
    }
  };

  const totalRegisteredSeats = registrations.reduce((acc, r) => acc + r.participantCount, 0);

  return (
    <section id="kemitraan" className="py-16 lg:py-20 bg-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Left Context */}
          <div className="lg:col-span-5">
            <p className="text-sm font-medium text-[#083F70]">Pendaftaran &amp; Kemitraan</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Daftar program pilihan atau ajukan kolaborasi 2027
            </h2>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              Pilih paket Sertifikasi BNSP, Pelatihan, Seminar, Webinar, maupun Event 2027 yang
              ingin diikuti — atau beralih ke tab Kemitraan untuk mengusulkan program bersama
              Karierku.
            </p>

            {/* Quick Mode Info */}
            <div className="mt-6 space-y-3 text-sm">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="font-semibold text-slate-900">Untuk Peserta (Individu / Tim)</p>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Gunakan tab <strong>Pendaftaran Peserta</strong> untuk memilih skema BNSP atau
                  agenda 2027 beserta mode kehadiran dan jumlah peserta.
                </p>
              </div>
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <p className="font-semibold text-slate-900">Untuk Perusahaan, Kampus &amp; Mitra</p>
                <p className="mt-1 text-xs text-slate-600 leading-relaxed">
                  Gunakan tab <strong>Kemitraan &amp; Usulan Event</strong> untuk penawaran
                  konsultasi, in-house training, software, atau kerja sama narasumber.
                </p>
              </div>
            </div>

            <div className="mt-7 pt-6 border-t border-slate-200 space-y-2.5 text-sm text-slate-700">
              <div className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#083F70]" />
                <span>marketingkarierku@gmail.com</span>
              </div>
              <p className="text-xs text-slate-600 font-mono tabular-nums">
                Admin WhatsApp: 081235804004 · @Karierkuofficial · Karierku.com
              </p>
              <p className="text-xs text-slate-500 leading-relaxed">
                Seluruh data pendaftar dan pengajuan disimpan privat dan hanya dapat diakses oleh
                tim admin Karierku.
              </p>
            </div>
          </div>

          {/* Right Tabbed Form Card */}
          <div className="lg:col-span-7 bg-slate-50 border border-slate-200 rounded-2xl p-6 sm:p-8">
            {/* Segmented Tab Switcher */}
            <div
              role="tablist"
              aria-label="Pilih jenis formulir"
              className="grid grid-cols-2 gap-1.5 p-1 bg-slate-200/70 rounded-xl mb-6"
            >
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'peserta'}
                onClick={() => setActiveTab('peserta')}
                className={`inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'peserta'
                    ? 'bg-[#083F70] text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <Users className="w-4 h-4 shrink-0" />
                Pendaftaran Peserta
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={activeTab === 'kemitraan'}
                onClick={() => setActiveTab('kemitraan')}
                className={`inline-flex items-center justify-center gap-2 px-3 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'kemitraan'
                    ? 'bg-[#083F70] text-white shadow-xs'
                    : 'text-slate-700 hover:text-slate-900'
                }`}
              >
                <Handshake className="w-4 h-4 shrink-0" />
                Kemitraan &amp; Event
              </button>
            </div>

            {/* TAB 1: FORM PENDAFTARAN PESERTA */}
            {activeTab === 'peserta' && (
              <div>
                {regSuccessPkg && (
                  <div className="mb-5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3 text-sm text-emerald-800">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Pendaftaran Anda berhasil dicatat</p>
                      <p className="mt-0.5 text-emerald-700 leading-relaxed">
                        Paket pilihan: <strong>{regSuccessPkg}</strong>. Tim admin Karierku
                        (081235804004) akan menghubungi Anda melalui WhatsApp atau email untuk
                        konfirmasi jadwal dan pembayaran.
                      </p>
                    </div>
                  </div>
                )}

                {regError && (
                  <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                    {regError}
                  </div>
                )}

                <form onSubmit={handleRegistrationSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="reg-program-type"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Jenis Program *
                      </label>
                      <select
                        id="reg-program-type"
                        value={regForm.programType}
                        onChange={(e) => handleProgramTypeChange(e.target.value as ProgramType)}
                        className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                      >
                        {Object.entries(PROGRAM_TYPE_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="reg-mode"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Mode Kehadiran *
                      </label>
                      <select
                        id="reg-mode"
                        value={regForm.attendanceMode}
                        onChange={(e) =>
                          setRegForm((p) => ({
                            ...p,
                            attendanceMode: e.target.value as EventFormat,
                          }))
                        }
                        className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                      >
                        {Object.entries(FORMAT_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-package"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Pilih Paket Pelatihan / Sertifikasi / Event *
                    </label>
                    <select
                      id="reg-package"
                      value={useCustomPackage ? CUSTOM_PACKAGE_VALUE : regForm.selectedPackage}
                      onChange={(e) => handleSelectPackage(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                    >
                      {packageChoices.map((opt) => (
                        <option key={opt.id} value={opt.label}>
                          {opt.label}
                        </option>
                      ))}
                      <option value={CUSTOM_PACKAGE_VALUE}>
                        Paket / topik lainnya (tulis manual)...
                      </option>
                    </select>

                    {useCustomPackage && (
                      <input
                        type="text"
                        required
                        maxLength={160}
                        value={regForm.selectedPackage}
                        onChange={(e) =>
                          setRegForm((p) => ({ ...p, selectedPackage: e.target.value }))
                        }
                        placeholder="Tuliskan nama paket atau topik pelatihan yang diminati"
                        className="mt-2.5 w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="reg-name"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Nama Lengkap Peserta *
                      </label>
                      <input
                        id="reg-name"
                        type="text"
                        required
                        maxLength={120}
                        value={regForm.fullName}
                        onChange={(e) => setRegForm((p) => ({ ...p, fullName: e.target.value }))}
                        placeholder="Nama lengkap sesuai sertifikat"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reg-phone"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Nomor WhatsApp *
                      </label>
                      <input
                        id="reg-phone"
                        type="tel"
                        required
                        minLength={6}
                        maxLength={32}
                        value={regForm.phone}
                        onChange={(e) => setRegForm((p) => ({ ...p, phone: e.target.value }))}
                        placeholder="08xxxxxxxxxx"
                        className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="reg-email"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Alamat Email *
                      </label>
                      <input
                        id="reg-email"
                        type="email"
                        required
                        maxLength={160}
                        value={regForm.email}
                        onChange={(e) => setRegForm((p) => ({ ...p, email: e.target.value }))}
                        placeholder="peserta@email.com"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="reg-org"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Instansi / Perusahaan / Kampus
                      </label>
                      <input
                        id="reg-org"
                        type="text"
                        maxLength={140}
                        value={regForm.organization}
                        onChange={(e) =>
                          setRegForm((p) => ({ ...p, organization: e.target.value }))
                        }
                        placeholder="Opsional (umum / nama instansi)"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label
                        htmlFor="reg-count"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Jumlah Peserta *
                      </label>
                      <input
                        id="reg-count"
                        type="number"
                        required
                        min={1}
                        max={500}
                        step={1}
                        value={regForm.participantCount}
                        onChange={(e) =>
                          setRegForm((p) => ({
                            ...p,
                            participantCount: Math.max(
                              1,
                              Number.parseInt(e.target.value || '1', 10),
                            ),
                          }))
                        }
                        className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label
                        htmlFor="reg-schedule"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Preferensi Jadwal / Batch 2027
                      </label>
                      <input
                        id="reg-schedule"
                        type="text"
                        maxLength={120}
                        value={regForm.preferredSchedule}
                        onChange={(e) =>
                          setRegForm((p) => ({ ...p, preferredSchedule: e.target.value }))
                        }
                        placeholder="Contoh: Q1 2027 / Batch Februari"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="reg-notes"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Catatan Tambahan
                    </label>
                    <textarea
                      id="reg-notes"
                      rows={3}
                      maxLength={600}
                      value={regForm.notes}
                      onChange={(e) => setRegForm((p) => ({ ...p, notes: e.target.value }))}
                      placeholder="Kebutuhan invoice perusahaan, pertanyaan jadwal, atau permintaan khusus..."
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                    />
                  </div>

                  <div className="pt-2 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-slate-500">
                      Status awal tercatat sebagai <strong>Baru</strong> hingga dikonfirmasi admin.
                    </span>
                    <button
                      type="submit"
                      disabled={isSubmittingReg}
                      className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <ClipboardList className="w-4 h-4" />
                      {isSubmittingReg ? 'Mengirim...' : 'Kirim Pendaftaran'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* TAB 2: FORM KEMITRAAN & USULAN EVENT */}
            {activeTab === 'kemitraan' && (
              <div>
                {inquirySuccess && (
                  <div className="mb-5 p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3 text-sm text-emerald-800">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">Usulan event berhasil dikirim</p>
                      <p className="mt-0.5 text-emerald-700">
                        Tim Karierku telah menerima data pengajuan Anda dan akan meninjau kecocokan
                        jadwal pada kalender 2027.
                      </p>
                    </div>
                  </div>
                )}

                {inquiryError && (
                  <div className="mb-5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
                    {inquiryError}
                  </div>
                )}

                <form onSubmit={handleInquirySubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="inq-name"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Nama Lengkap *
                      </label>
                      <input
                        id="inq-name"
                        type="text"
                        required
                        maxLength={120}
                        value={inquiryForm.fullName}
                        onChange={(e) =>
                          setInquiryForm((p) => ({ ...p, fullName: e.target.value }))
                        }
                        placeholder="Nama Anda"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="inq-org"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Instansi / Perusahaan *
                      </label>
                      <input
                        id="inq-org"
                        type="text"
                        required
                        maxLength={140}
                        value={inquiryForm.organization}
                        onChange={(e) =>
                          setInquiryForm((p) => ({ ...p, organization: e.target.value }))
                        }
                        placeholder="Nama organisasi atau kampus"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="inq-email"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Alamat Email *
                      </label>
                      <input
                        id="inq-email"
                        type="email"
                        required
                        maxLength={160}
                        value={inquiryForm.email}
                        onChange={(e) =>
                          setInquiryForm((p) => ({ ...p, email: e.target.value }))
                        }
                        placeholder="nama@instansi.com"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="inq-phone"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        WhatsApp / Telepon
                      </label>
                      <input
                        id="inq-phone"
                        type="tel"
                        maxLength={32}
                        value={inquiryForm.phone}
                        onChange={(e) =>
                          setInquiryForm((p) => ({ ...p, phone: e.target.value }))
                        }
                        placeholder="08xxxxxxxxxx"
                        className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label
                        htmlFor="inq-interest"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Jenis Kolaborasi *
                      </label>
                      <select
                        id="inq-interest"
                        value={inquiryForm.interestType}
                        onChange={(e) =>
                          setInquiryForm((p) => ({
                            ...p,
                            interestType: e.target.value as InquiryInterest,
                          }))
                        }
                        className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                      >
                        {Object.entries(INTEREST_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="inq-quarter"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Target Kuartal 2027 *
                      </label>
                      <select
                        id="inq-quarter"
                        value={inquiryForm.preferredQuarter}
                        onChange={(e) =>
                          setInquiryForm((p) => ({
                            ...p,
                            preferredQuarter: e.target.value as InquiryQuarter,
                          }))
                        }
                        className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                      >
                        <option value="Q1">Q1 (Jan–Mar 2027)</option>
                        <option value="Q2">Q2 (Apr–Jun 2027)</option>
                        <option value="Q3">Q3 (Jul–Sep 2027)</option>
                        <option value="Q4">Q4 (Okt–Des 2027)</option>
                        <option value="fleksibel">Fleksibel</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="inq-msg"
                      className="block text-xs font-semibold text-slate-700 mb-1"
                    >
                      Ringkasan Usulan / Kebutuhan *
                    </label>
                    <textarea
                      id="inq-msg"
                      required
                      rows={4}
                      minLength={10}
                      maxLength={1000}
                      value={inquiryForm.message}
                      onChange={(e) =>
                        setInquiryForm((p) => ({ ...p, message: e.target.value }))
                      }
                      placeholder="Jelaskan topik, estimasi jumlah peserta, kota pelaksanaan, atau bentuk dukungan yang diharapkan..."
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
                    />
                    <p className="mt-1 text-right text-xs text-slate-400 font-mono tabular-nums">
                      {inquiryForm.message.length}/1000
                    </p>
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      disabled={isSubmittingInquiry}
                      className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Send className="w-4 h-4" />
                      {isSubmittingInquiry ? 'Mengirim...' : 'Kirim Pengajuan Event'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        </div>

        {/* Admin-Only Private Inbox: Pendaftar Peserta + Pengajuan Kemitraan */}
        {isAdmin && (
          <div className="mt-14 pt-10 border-t border-slate-200">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h3 className="text-xl font-bold text-slate-900">
                  Kotak Masuk Admin Karierku
                </h3>
                <p className="mt-1 text-sm text-slate-500">
                  Data pribadi peserta dan pengajuan kemitraan hanya terlihat oleh admin
                  terverifikasi.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setAdminInboxTab('peserta')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      adminInboxTab === 'peserta'
                        ? 'bg-white text-[#083F70] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Pendaftar Peserta ({registrations.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setAdminInboxTab('kemitraan')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      adminInboxTab === 'kemitraan'
                        ? 'bg-white text-[#083F70] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Kemitraan ({inquiries.length})
                  </button>
                </div>

                {adminInboxTab === 'peserta' && registrations.length > 0 && (
                  <button
                    type="button"
                    onClick={() => exportRegistrationsCsv(registrations)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Unduh CSV Pendaftar
                  </button>
                )}
              </div>
            </div>

            {adminInboxTab === 'peserta' ? (
              <div className="mt-4">
                <p className="text-xs text-slate-500 font-mono tabular-nums mb-3">
                  Total akumulasi kursi terdaftar: {formatNumberId(totalRegisteredSeats)} peserta
                </p>
                {registrationsLoading ? (
                  <div className="p-8 bg-slate-50 border border-slate-200 rounded-xl text-center text-sm text-slate-500">
                    Memuat daftar pendaftar...
                  </div>
                ) : registrations.length === 0 ? (
                  <div className="p-8 bg-slate-50 border border-slate-200 rounded-xl text-center text-sm text-slate-500">
                    Belum ada pendaftaran peserta yang masuk.
                  </div>
                ) : (
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse text-xs min-w-[820px]">
                        <thead>
                          <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                            <th className="py-3 px-4">Peserta &amp; Kontak</th>
                            <th className="py-3 px-4">Program &amp; Paket</th>
                            <th className="py-3 px-4">Mode &amp; Jadwal</th>
                            <th className="py-3 px-4 text-right">Jml</th>
                            <th className="py-3 px-4">Status</th>
                            <th className="py-3 px-4 text-right">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {registrations.map((r) => (
                            <tr key={r.id} className="align-top hover:bg-slate-50/70">
                              <td className="py-3.5 px-4">
                                <div className="font-semibold text-slate-900">{r.fullName}</div>
                                <div className="mt-0.5 text-slate-500 font-mono">
                                  {r.phone} · {r.email}
                                </div>
                                {r.organization && (
                                  <div className="mt-0.5 text-slate-500">{r.organization}</div>
                                )}
                              </td>
                              <td className="py-3.5 px-4 max-w-xs">
                                <div className="text-slate-500">
                                  {PROGRAM_TYPE_LABELS[r.programType]}
                                </div>
                                <div className="mt-0.5 font-semibold text-slate-900">
                                  {r.selectedPackage}
                                </div>
                                {r.notes && (
                                  <div className="mt-1 text-slate-500">{r.notes}</div>
                                )}
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap text-slate-600">
                                <div>{FORMAT_LABELS[r.attendanceMode]}</div>
                                <div className="mt-0.5 text-slate-500">
                                  {r.preferredSchedule || 'Menyesuaikan jadwal'}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 text-right font-mono font-semibold text-slate-900 tabular-nums whitespace-nowrap">
                                {formatNumberId(r.participantCount)}
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <select
                                  aria-label={`Ubah status pendaftar ${r.fullName}`}
                                  value={r.status}
                                  onChange={(e) =>
                                    void onUpdateRegistrationStatus(
                                      r.id,
                                      e.target.value as RegistrationStatus,
                                    )
                                  }
                                  className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-slate-800 focus:outline-none focus:border-[#083F70]"
                                >
                                  {Object.entries(REGISTRATION_STATUS_LABELS).map(([k, label]) => (
                                    <option key={k} value={k}>
                                      {label}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="py-3.5 px-4 text-right whitespace-nowrap">
                                <button
                                  type="button"
                                  onClick={() => void onDeleteRegistration(r.id)}
                                  className="p-1.5 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                                  aria-label={`Hapus pendaftaran ${r.fullName}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="mt-4">
                {inquiriesLoading ? (
                  <div className="p-8 bg-slate-50 border border-slate-200 rounded-xl text-center text-sm text-slate-500">
                    Memuat pengajuan masuk...
                  </div>
                ) : inquiries.length === 0 ? (
                  <div className="p-8 bg-slate-50 border border-slate-200 rounded-xl text-center text-sm text-slate-500">
                    Belum ada pengajuan event atau kemitraan yang masuk.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {inquiries.map((inq) => (
                      <div
                        key={inq.id}
                        className="bg-slate-50 border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-4"
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                            <span>
                              {INTEREST_LABELS[inq.interestType]} · Target {inq.preferredQuarter}
                            </span>
                            <button
                              type="button"
                              onClick={() => void onDeleteInquiry(inq.id)}
                              className="p-1 text-slate-400 hover:text-red-600 rounded cursor-pointer"
                              aria-label={`Hapus pengajuan ${inq.fullName}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <h4 className="mt-1 text-sm font-bold text-slate-900">
                            {inq.fullName} — {inq.organization}
                          </h4>
                          <p className="mt-0.5 text-xs text-slate-500 font-mono">
                            {inq.email}
                            {inq.phone ? ` · ${inq.phone}` : ''}
                          </p>
                          <p className="mt-3 text-sm text-slate-700 leading-relaxed whitespace-pre-wrap">
                            {inq.message}
                          </p>
                        </div>

                        <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-3">
                          <span className="text-xs text-slate-500">Status Tinjauan</span>
                          <select
                            aria-label={`Ubah status pengajuan ${inq.fullName}`}
                            value={inq.status}
                            onChange={(e) =>
                              void onUpdateInquiryStatus(inq.id, e.target.value as InquiryStatus)
                            }
                            className="text-xs font-medium bg-white border border-slate-200 rounded-md px-2.5 py-1.5 text-slate-800 focus:outline-none focus:border-[#083F70]"
                          >
                            {Object.entries(INQUIRY_STATUS_LABELS).map(([k, label]) => (
                              <option key={k} value={k}>
                                {label}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
