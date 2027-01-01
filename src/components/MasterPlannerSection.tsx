import { useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CalendarRange,
  CheckCircle2,
  Clock,
  Download,
  Edit3,
  FileSpreadsheet,
  LayoutGrid,
  List,
  LogIn,
  LogOut,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  CATEGORY_LABELS,
  FORMAT_LABELS,
  MONTH_NAMES_ID,
  STATUS_LABELS,
  exportEventsCsv,
  formatDateRangeId,
  formatNumberId,
  formatRupiah,
  formatRupiahCompact,
  type Event2027Record,
  type EventCategory,
  type EventFormat,
  type EventStatus,
  type Quarter,
} from '../types/karierku';

type ViewMode = 'tabel' | 'kuartal' | 'kalender';

interface MasterPlannerSectionProps {
  events: Event2027Record[];
  isLoading: boolean;
  isUsingPreviewData: boolean;
  errorMessage: string | null;
  user: User | null;
  isAdmin: boolean;
  canWriteEvents?: boolean;
  authReady: boolean;
  isSeeding: boolean;
  missingS1WebinarCount?: number;
  isSeedingWebinars?: boolean;
  legacyTemplateCount?: number;
  isDeletingLegacy?: boolean;
  filterCategory: EventCategory | 'all';
  filterQuarter: Quarter | 'all';
  filterStatus: EventStatus | 'all';
  filterFormat: EventFormat | 'all';
  onFilterCategoryChange: (value: EventCategory | 'all') => void;
  onFilterQuarterChange: (value: Quarter | 'all') => void;
  onFilterStatusChange: (value: EventStatus | 'all') => void;
  onFilterFormatChange: (value: EventFormat | 'all') => void;
  onSignIn: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onSeedBaseline: () => Promise<void>;
  onSeedS1Webinars?: () => Promise<void>;
  onDeleteLegacyTemplates?: () => Promise<void>;
  onOpenCreate: () => void;
  onOpenEdit: (event: Event2027Record) => void;
  onDeleteEvent: (event: Event2027Record) => Promise<void>;
  onOpenAdmin?: () => void;
  onUpdateStatus: (event: Event2027Record, nextStatus: EventStatus) => Promise<void>;
  onRegisterEvent: (event: Event2027Record) => void;
}

const STATUS_STYLE: Record<EventStatus, { text: string; icon: typeof Clock }> = {
  rencana: { text: 'text-slate-600', icon: Clock },
  persiapan: { text: 'text-[#B47800]', icon: Sparkles },
  terjadwal: { text: 'text-[#083F70]', icon: CalendarRange },
  selesai: { text: 'text-emerald-700', icon: CheckCircle2 },
};

export function MasterPlannerSection({
  events,
  isLoading,
  isUsingPreviewData,
  errorMessage,
  user,
  isAdmin,
  canWriteEvents = false,
  authReady,
  isSeeding,
  missingS1WebinarCount = 0,
  isSeedingWebinars = false,
  legacyTemplateCount = 0,
  isDeletingLegacy = false,
  filterCategory,
  filterQuarter,
  filterStatus,
  filterFormat,
  onFilterCategoryChange,
  onFilterQuarterChange,
  onFilterStatusChange,
  onFilterFormatChange,
  onSignIn,
  onSignOut,
  onSeedBaseline,
  onSeedS1Webinars,
  onDeleteLegacyTemplates,
  onOpenCreate,
  onOpenEdit,
  onDeleteEvent,
  onOpenAdmin,
  onUpdateStatus,
  onRegisterEvent,
}: MasterPlannerSectionProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('tabel');
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<Event2027Record | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const filteredEvents = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return [...events]
      .filter((ev) => {
        if (filterCategory !== 'all' && ev.category !== filterCategory) return false;
        if (filterQuarter !== 'all' && ev.quarter !== filterQuarter) return false;
        if (filterStatus !== 'all' && ev.status !== filterStatus) return false;
        if (filterFormat !== 'all' && ev.format !== filterFormat) return false;
        if (q) {
          const haystack = `${ev.title} ${ev.location} ${ev.speakerOrPartner} ${ev.picName} ${ev.targetAudience}`.toLowerCase();
          if (!haystack.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => a.dateStart.localeCompare(b.dateStart));
  }, [events, filterCategory, filterQuarter, filterStatus, filterFormat, searchQuery]);

  const filteredSummary = useMemo(() => {
    const attendees = filteredEvents.reduce((acc, ev) => acc + ev.targetAttendees, 0);
    const budget = filteredEvents.reduce((acc, ev) => acc + ev.budgetIdr, 0);
    return { count: filteredEvents.length, attendees, budget };
  }, [filteredEvents]);

  const canModifyEvent = (ev: Event2027Record): boolean => {
    if (!user || ev.isPreviewOnly || !canWriteEvents) return false;
    if (isAdmin) return true;
    return ev.ownerId === user.uid && ev.status !== 'selesai';
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    onFilterCategoryChange('all');
    onFilterQuarterChange('all');
    onFilterStatusChange('all');
    onFilterFormatChange('all');
  };

  const hasActiveFilter =
    searchQuery.trim() !== '' ||
    filterCategory !== 'all' ||
    filterQuarter !== 'all' ||
    filterStatus !== 'all' ||
    filterFormat !== 'all';

  const handleConfirmDelete = async () => {
    if (!confirmDelete) return;
    setDeletingId(confirmDelete.id);
    try {
      await onDeleteEvent(confirmDelete);
      setConfirmDelete(null);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <section id="master-2027" className="py-16 lg:py-20 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Heading + Auth Toolbar */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#083F70]">Master Perencanaan 2027</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Jadwal induk pelatihan, seminar, webinar &amp; event
            </h2>
            <p className="mt-2.5 text-base text-slate-600 leading-relaxed">
              Tinjau seluruh agenda tahun 2027 dalam format tabel, peta kuartal, atau kalender
              bulanan. Masuk dengan akun Google untuk menambah, memperbarui status, dan menyimpan
              rencana ke database tim Karierku.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {authReady && !user && (
              <button
                type="button"
                onClick={() => void onSignIn()}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#083F70] bg-white border border-[#083F70]/30 rounded-lg hover:bg-[#083F70]/5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <LogIn className="w-4 h-4" />
                Masuk dengan Google
              </button>
            )}

            {user && (
              <div className="flex items-center gap-3 bg-white border border-slate-200 rounded-lg px-3.5 py-2 text-xs">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 truncate max-w-[180px]">
                    {user.displayName || user.email}
                  </p>
                  <p className="text-slate-500">
                    {isAdmin ? 'Admin Karierku' : 'Kontributor Event'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void onSignOut()}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  title="Keluar akun"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Keluar
                </button>
              </div>
            )}

            {onOpenAdmin && (
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#083F70] bg-white border border-[#083F70]/30 rounded-lg hover:bg-[#083F70]/5 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="w-4 h-4" />
                Admin CMS &amp; Laporan
              </button>
            )}

            <button
              type="button"
              onClick={() => exportEventsCsv(filteredEvents)}
              disabled={filteredEvents.length === 0}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-4 h-4" />
              Unduh CSV
            </button>

            {canWriteEvents && (
              <button
                type="button"
                onClick={onOpenCreate}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Plus className="w-4 h-4" />
                Tambah Event
              </button>
            )}
          </div>
        </div>

        {/* Baseline preview banner (only when Firestore has 0 persisted docs) */}
        {isUsingPreviewData && (
          <div className="mt-6 p-4 bg-[#FFF7E5] border border-[#F5A600]/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-sm text-[#6E4900] leading-relaxed">
              <strong className="font-semibold text-[#4D3300]">
                Pratinjau Baseline Karierku 2027.
              </strong>{' '}
              Database Anda masih kosong, sehingga {events.length} agenda referensi sedang ditampilkan.{' '}
              {user
                ? `Klik tombol di samping untuk menyimpan ${events.length} agenda awal ini ke Firestore agar dapat langsung diedit.`
                : 'Masuk dengan akun Google untuk mulai menyimpan rencana tim ke database.'}
            </div>
            {user && (
              <button
                type="button"
                disabled={isSeeding}
                onClick={() => void onSeedBaseline()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4" />
                {isSeeding ? 'Menyimpan...' : 'Simpan Rencana Awal'}
              </button>
            )}
          </div>
        )}

        {/* Explicit sync banner when DB already has prior events but new S1 2027 webinars are not yet saved */}
        {!isUsingPreviewData && missingS1WebinarCount > 0 && (
          <div className="mt-6 p-4 bg-[#FFF7E5] border border-[#F5A600]/40 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-sm text-[#6E4900] leading-relaxed">
              <strong className="font-semibold text-[#4D3300]">
                Jadwal Baru: Webinar Semester 1 2027.
              </strong>{' '}
              Sebanyak {missingS1WebinarCount} sesi Webinar Semester 1 2027 (FREE, kuota 35 peserta/sesi, PIC Karierku Team) saat ini ditampilkan sebagai pratinjau di Master 2027.{' '}
              {canWriteEvents
                ? 'Simpan ke Firestore agar dapat diubah status dan diedit langsung.'
                : 'Admin atau Editor dapat menyimpan jadwal ini ke Firestore.'}
            </div>
            {canWriteEvents && onSeedS1Webinars && (
              <button
                type="button"
                disabled={isSeedingWebinars}
                onClick={() => void onSeedS1Webinars()}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileSpreadsheet className="w-4 h-4" />
                {isSeedingWebinars ? 'Menyimpan...' : `Simpan ${missingS1WebinarCount} Webinar S1`}
              </button>
            )}
          </div>
        )}

        {/* Explicit admin cleanup banner if old template docs are still stored in Firestore */}
        {canWriteEvents && legacyTemplateCount > 0 && onDeleteLegacyTemplates && (
          <div className="mt-4 p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="text-sm text-slate-700 leading-relaxed">
              Ditemukan <strong className="font-semibold text-slate-900">{legacyTemplateCount} agenda template lama</strong> di Firestore (sudah disembunyikan dari tampilan publik). Hapus permanen jika tidak lagi digunakan.
            </div>
            <button
              type="button"
              disabled={isDeletingLegacy}
              onClick={() => void onDeleteLegacyTemplates()}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 disabled:opacity-60 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {isDeletingLegacy ? 'Menghapus...' : `Hapus ${legacyTemplateCount} Template Lama`}
            </button>
          </div>
        )}

        {errorMessage && (
          <div className="mt-6 p-4 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
            {errorMessage}
          </div>
        )}

        {/* Controls & Filters Toolbar */}
        <div className="mt-8 bg-slate-50 border border-slate-200 rounded-2xl p-4 sm:p-5 space-y-4">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            {/* Search Input */}
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari judul, kota, pembicara, atau PIC..."
                className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25 focus:border-[#083F70]"
              />
            </div>

            {/* Segmented View Mode Switch */}
            <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start lg:self-auto">
              {(
                [
                  { id: 'tabel', label: 'Daftar Tabel', icon: List },
                  { id: 'kuartal', label: 'Kuartal', icon: LayoutGrid },
                  { id: 'kalender', label: 'Kalender', icon: CalendarRange },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = viewMode === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setViewMode(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-white text-[#083F70] shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-3 border-t border-slate-100">
            <select
              aria-label="Filter kategori"
              value={filterCategory}
              onChange={(e) => onFilterCategoryChange(e.target.value as EventCategory | 'all')}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#083F70]"
            >
              <option value="all">Semua Kategori</option>
              {Object.entries(CATEGORY_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter kuartal"
              value={filterQuarter}
              onChange={(e) => onFilterQuarterChange(e.target.value as Quarter | 'all')}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#083F70]"
            >
              <option value="all">Semua Kuartal</option>
              <option value="Q1">Q1 (Jan–Mar)</option>
              <option value="Q2">Q2 (Apr–Jun)</option>
              <option value="Q3">Q3 (Jul–Sep)</option>
              <option value="Q4">Q4 (Okt–Des)</option>
            </select>

            <select
              aria-label="Filter status"
              value={filterStatus}
              onChange={(e) => onFilterStatusChange(e.target.value as EventStatus | 'all')}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#083F70]"
            >
              <option value="all">Semua Status</option>
              {Object.entries(STATUS_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter format"
              value={filterFormat}
              onChange={(e) => onFilterFormatChange(e.target.value as EventFormat | 'all')}
              className="px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#083F70]"
            >
              <option value="all">Semua Format</option>
              {Object.entries(FORMAT_LABELS).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>

            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-2.5 py-1.5 text-xs font-semibold text-[#083F70] hover:underline cursor-pointer"
              >
                Reset Filter
              </button>
            )}

            <div className="ml-auto text-xs text-slate-500 font-mono tabular-nums">
              {filteredSummary.count} agenda · {formatNumberId(filteredSummary.attendees)} peserta ·{' '}
              {filteredSummary.budget === 0 ? (
                <span className="font-semibold text-emerald-700">FREE</span>
              ) : (
                formatRupiahCompact(filteredSummary.budget)
              )}
            </div>
          </div>
        </div>

        {/* Loading State */}
        {isLoading && (
          <div className="mt-6 bg-white border border-slate-200 rounded-2xl p-12 text-center text-sm text-slate-500">
            Memuat kalender master 2027...
          </div>
        )}

        {/* Empty State */}
        {!isLoading && filteredEvents.length === 0 && (
          <div className="mt-6 bg-white border border-slate-200 rounded-2xl p-12 text-center">
            <p className="text-base font-semibold text-slate-900">
              Tidak ada agenda yang sesuai filter
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Ubah kata kunci pencarian atau reset filter untuk menampilkan seluruh jadwal 2027.
            </p>
            {hasActiveFilter && (
              <button
                type="button"
                onClick={resetAllFilters}
                className="mt-4 px-4 py-2 text-sm font-semibold text-[#083F70] border border-[#083F70]/30 rounded-lg hover:bg-[#083F70]/5 transition-colors cursor-pointer"
              >
                Reset Filter
              </button>
            )}
          </div>
        )}

        {/* View Mode: Daftar Tabel */}
        {!isLoading && filteredEvents.length > 0 && viewMode === 'tabel' && (
          <div className="mt-6 bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[920px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3.5 px-5">Jadwal</th>
                    <th className="py-3.5 px-4">Program &amp; Lokasi</th>
                    <th className="py-3.5 px-4">PIC</th>
                    <th className="py-3.5 px-4 text-right">Target</th>
                    <th className="py-3.5 px-4 text-right">Biaya</th>
                    <th className="py-3.5 px-4">Status</th>
                    <th className="py-3.5 px-5 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredEvents.map((ev) => {
                    const StatusIcon = STATUS_STYLE[ev.status].icon;
                    const editable = canModifyEvent(ev);

                    return (
                      <tr key={ev.id} className="hover:bg-slate-50/70 transition-colors align-top">
                        <td className="py-4 px-5 whitespace-nowrap">
                          <div className="font-mono text-xs font-semibold text-[#083F70] tabular-nums">
                            {ev.quarter} · {MONTH_NAMES_ID[ev.month - 1]}
                          </div>
                          <div className="mt-0.5 font-mono text-xs text-slate-500 tabular-nums">
                            {formatDateRangeId(ev.dateStart, ev.dateEnd)}
                          </div>
                        </td>

                        <td className="py-4 px-4 max-w-md">
                          <div className="text-xs text-slate-500">
                            {CATEGORY_LABELS[ev.category]} · {FORMAT_LABELS[ev.format]}
                            {!ev.isPublished && (
                              <>
                                {' '}
                                · <span className="font-medium text-amber-700">Draft</span>
                              </>
                            )}
                          </div>
                          <div className="mt-0.5 font-semibold text-slate-900 leading-snug">
                            {ev.title}
                          </div>
                          <div className="mt-1 text-xs text-slate-500 leading-relaxed">
                            {ev.location}
                            {ev.speakerOrPartner ? ` · ${ev.speakerOrPartner}` : ''}
                          </div>
                        </td>

                        <td className="py-4 px-4 whitespace-nowrap text-xs text-slate-700">
                          {ev.picName}
                        </td>

                        <td className="py-4 px-4 whitespace-nowrap text-right font-mono text-xs text-slate-800 tabular-nums">
                          {formatNumberId(ev.targetAttendees)}
                        </td>

                        <td className="py-4 px-4 whitespace-nowrap text-right font-mono text-xs text-slate-800 tabular-nums">
                          {ev.budgetIdr === 0 ? (
                            <span className="font-semibold text-emerald-700">FREE</span>
                          ) : (
                            formatRupiah(ev.budgetIdr)
                          )}
                        </td>

                        <td className="py-4 px-4 whitespace-nowrap">
                          {editable ? (
                            <select
                              aria-label={`Ubah status ${ev.title}`}
                              value={ev.status}
                              onChange={(e) => void onUpdateStatus(ev, e.target.value as EventStatus)}
                              className="text-xs font-medium bg-slate-50 border border-slate-200 rounded-md px-2 py-1 text-slate-800 focus:outline-none focus:border-[#083F70]"
                            >
                              {Object.entries(STATUS_LABELS).map(([k, label]) => (
                                <option key={k} value={k}>
                                  {label}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span
                              className={`inline-flex items-center gap-1.5 text-xs font-medium ${STATUS_STYLE[ev.status].text}`}
                            >
                              <StatusIcon className="w-3.5 h-3.5" />
                              {STATUS_LABELS[ev.status]}
                            </span>
                          )}
                        </td>

                        <td className="py-4 px-5 whitespace-nowrap text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => onRegisterEvent(ev)}
                              className="px-2.5 py-1.5 text-xs font-semibold text-[#083F70] bg-[#083F70]/[0.06] hover:bg-[#083F70]/[0.12] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                            >
                              Daftar
                            </button>
                            {editable && (
                              <>
                                <button
                                  type="button"
                                  onClick={() => onOpenEdit(ev)}
                                  className="p-2 text-slate-500 hover:text-[#083F70] hover:bg-slate-100 rounded-lg transition-colors cursor-pointer"
                                  aria-label={`Edit ${ev.title}`}
                                >
                                  <Edit3 className="w-4 h-4" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDelete(ev)}
                                  className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors cursor-pointer"
                                  aria-label={`Hapus ${ev.title}`}
                                >
                                  <Trash2 className="w-4 h-4" />
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* View Mode: Peta Kuartal */}
        {!isLoading && filteredEvents.length > 0 && viewMode === 'kuartal' && (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-5">
            {(['Q1', 'Q2', 'Q3', 'Q4'] as Quarter[]).map((q) => {
              const items = filteredEvents.filter((ev) => ev.quarter === q);
              const qAttendees = items.reduce((acc, ev) => acc + ev.targetAttendees, 0);
              const qBudget = items.reduce((acc, ev) => acc + ev.budgetIdr, 0);

              return (
                <div
                  key={q}
                  className="bg-white border border-slate-200 rounded-2xl p-5 flex flex-col"
                >
                  <div className="pb-4 border-b border-slate-100 flex items-baseline justify-between gap-2">
                    <h3 className="text-lg font-bold text-[#083F70]">{q} 2027</h3>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {items.length} agenda
                    </span>
                  </div>
                  <div className="mt-2 text-xs text-slate-500 font-mono tabular-nums">
                    {formatNumberId(qAttendees)} peserta
                    {items.length > 0 && (
                      <>
                        {' · '}
                        {qBudget === 0 ? (
                          <span className="font-semibold text-emerald-700">FREE</span>
                        ) : (
                          formatRupiahCompact(qBudget)
                        )}
                      </>
                    )}
                  </div>

                  <div className="mt-4 space-y-4 flex-1">
                    {items.length === 0 ? (
                      <p className="text-xs text-slate-400 py-6 text-center">
                        Belum ada agenda pada kuartal ini.
                      </p>
                    ) : (
                      items.map((ev) => {
                        const StatusIcon = STATUS_STYLE[ev.status].icon;
                        const editable = canModifyEvent(ev);
                        return (
                          <div
                            key={ev.id}
                            className="pb-4 border-b border-slate-100 last:border-b-0 last:pb-0"
                          >
                            <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                              <span className="font-mono tabular-nums">
                                {formatDateRangeId(ev.dateStart, ev.dateEnd)}
                              </span>
                              <span className={`inline-flex items-center gap-1 font-medium ${STATUS_STYLE[ev.status].text}`}>
                                <StatusIcon className="w-3 h-3" />
                                {STATUS_LABELS[ev.status]}
                              </span>
                            </div>
                            <h4 className="mt-1 text-sm font-semibold text-slate-900 leading-snug">
                              {ev.title}
                            </h4>
                            <p className="mt-1 text-xs text-slate-500">
                              {CATEGORY_LABELS[ev.category]} · {FORMAT_LABELS[ev.format]} ·{' '}
                              {ev.location}
                            </p>
                            <div className="mt-2 flex items-center justify-between gap-2 text-xs">
                              <span className="font-mono text-slate-600 tabular-nums">
                                {formatNumberId(ev.targetAttendees)} peserta
                                {ev.budgetIdr === 0 ? (
                                  <>
                                    {' · '}
                                    <span className="font-semibold text-emerald-700">FREE</span>
                                  </>
                                ) : null}
                              </span>
                              <div className="inline-flex items-center gap-2.5">
                                <button
                                  type="button"
                                  onClick={() => onRegisterEvent(ev)}
                                  className="text-[#083F70] font-semibold hover:underline cursor-pointer"
                                >
                                  Daftar
                                </button>
                                {editable && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenEdit(ev)}
                                    className="text-slate-600 font-semibold hover:underline cursor-pointer"
                                  >
                                    Edit
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* View Mode: Kalender Tahunan 12 Bulan */}
        {!isLoading && filteredEvents.length > 0 && viewMode === 'kalender' && (
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {MONTH_NAMES_ID.map((monthName, idx) => {
              const monthNum = idx + 1;
              const items = filteredEvents.filter((ev) => ev.month === monthNum);
              return (
                <div
                  key={monthName}
                  className={`rounded-xl border p-4 ${
                    items.length > 0
                      ? 'bg-white border-slate-200'
                      : 'bg-slate-50/70 border-slate-200/70'
                  }`}
                >
                  <div className="flex items-baseline justify-between pb-2.5 border-b border-slate-100">
                    <span className="text-sm font-bold text-slate-900">{monthName}</span>
                    <span className="font-mono text-xs text-slate-500 tabular-nums">
                      {items.length} event
                    </span>
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {items.length === 0 ? (
                      <p className="text-xs text-slate-400">Slot tersedia 2027</p>
                    ) : (
                      items.map((ev) => (
                        <div key={ev.id} className="text-xs">
                          <div className="font-mono text-slate-500 tabular-nums">
                            {ev.dateStart.slice(8, 10)} {monthName.slice(0, 3)} ·{' '}
                            {CATEGORY_LABELS[ev.category]}
                          </div>
                          <button
                            type="button"
                            onClick={() => (canModifyEvent(ev) ? onOpenEdit(ev) : undefined)}
                            className={`mt-0.5 text-left font-semibold text-slate-800 leading-snug ${
                              canModifyEvent(ev) ? 'hover:text-[#083F70] cursor-pointer' : 'cursor-default'
                            }`}
                          >
                            {ev.title}
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Inline Delete Confirmation Modal */}
      {confirmDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-modal-title"
        >
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6">
            <h3 id="delete-modal-title" className="text-lg font-bold text-slate-900">
              Hapus agenda event?
            </h3>
            <p className="mt-2 text-sm text-slate-600 leading-relaxed">
              Agenda <strong className="text-slate-900">{confirmDelete.title}</strong> akan dihapus
              permanen dari kalender master 2027.
            </p>
            <div className="mt-6 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100 rounded-lg cursor-pointer"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingId === confirmDelete.id}
                onClick={() => void handleConfirmDelete()}
                className="px-4 py-2 text-sm font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                {deletingId === confirmDelete.id ? 'Menghapus...' : 'Ya, Hapus'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
