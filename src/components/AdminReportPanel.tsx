import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import {
  CATEGORY_LABELS,
  INQUIRY_STATUS_LABELS,
  INTEREST_LABELS,
  PROGRAM_TYPE_LABELS,
  REGISTRATION_STATUS_LABELS,
  STATUS_LABELS,
  exportEventsCsv,
  exportInquiriesCsv,
  exportRegistrationsCsv,
  exportReportSummaryCsv,
  formatNumberId,
  formatRupiah,
  formatRupiahCompact,
  type Event2027Record,
  type EventCategory,
  type EventStatus,
  type InquiryInterest,
  type InquiryRecord,
  type InquiryStatus,
  type ProgramType,
  type Quarter,
  type RegistrationRecord,
  type RegistrationStatus,
} from '../types/karierku';

interface AdminReportPanelProps {
  events: Event2027Record[];
  registrations: RegistrationRecord[];
  inquiries: InquiryRecord[];
  isUsingPreviewEvents: boolean;
}

const QUARTERS: Quarter[] = ['Q1', 'Q2', 'Q3', 'Q4'];
const CATEGORIES: EventCategory[] = ['pelatihan', 'seminar', 'webinar', 'event'];
const EVENT_STATUSES: EventStatus[] = ['rencana', 'persiapan', 'terjadwal', 'selesai'];
const PROGRAM_TYPES: ProgramType[] = ['sertifikasi_bnsp', 'pelatihan', 'seminar', 'webinar', 'event'];
const REG_STATUSES: RegistrationStatus[] = ['baru', 'terkonfirmasi', 'terdaftar', 'dibatalkan'];
const INQ_INTERESTS: InquiryInterest[] = ['pelatihan', 'seminar', 'webinar', 'event', 'kemitraan'];
const INQ_STATUSES: InquiryStatus[] = ['baru', 'ditinjau', 'dijadwalkan'];

export function AdminReportPanel({
  events,
  registrations,
  inquiries,
  isUsingPreviewEvents,
}: AdminReportPanelProps) {
  const [quarterFilter, setQuarterFilter] = useState<Quarter | 'all'>('all');
  const [categoryFilter, setCategoryFilter] = useState<EventCategory | 'all'>('all');

  const filteredEvents = useMemo(() => {
    return events.filter((ev) => {
      if (quarterFilter !== 'all' && ev.quarter !== quarterFilter) return false;
      if (categoryFilter !== 'all' && ev.category !== categoryFilter) return false;
      return true;
    });
  }, [events, quarterFilter, categoryFilter]);

  const totalTargetAttendees = useMemo(
    () => filteredEvents.reduce((sum, ev) => sum + ev.targetAttendees, 0),
    [filteredEvents],
  );
  const totalBudgetIdr = useMemo(
    () => filteredEvents.reduce((sum, ev) => sum + ev.budgetIdr, 0),
    [filteredEvents],
  );
  const publishedEventsCount = useMemo(
    () => filteredEvents.filter((ev) => ev.isPublished).length,
    [filteredEvents],
  );

  const totalRegSeats = useMemo(
    () => registrations.reduce((sum, r) => sum + r.participantCount, 0),
    [registrations],
  );
  const confirmedRegSeats = useMemo(
    () =>
      registrations
        .filter((r) => r.status === 'terkonfirmasi' || r.status === 'terdaftar')
        .reduce((sum, r) => sum + r.participantCount, 0),
    [registrations],
  );
  const newInquiriesCount = useMemo(
    () => inquiries.filter((i) => i.status === 'baru').length,
    [inquiries],
  );

  const quarterRows = useMemo(() => {
    return QUARTERS.map((q) => {
      const items = filteredEvents.filter((ev) => ev.quarter === q);
      return {
        quarter: q,
        count: items.length,
        attendees: items.reduce((s, ev) => s + ev.targetAttendees, 0),
        budget: items.reduce((s, ev) => s + ev.budgetIdr, 0),
      };
    });
  }, [filteredEvents]);

  const maxQuarterBudget = Math.max(1, ...quarterRows.map((r) => r.budget));

  const categoryRows = useMemo(() => {
    return CATEGORIES.map((cat) => {
      const items = filteredEvents.filter((ev) => ev.category === cat);
      return {
        category: cat,
        label: CATEGORY_LABELS[cat],
        count: items.length,
        attendees: items.reduce((s, ev) => s + ev.targetAttendees, 0),
        budget: items.reduce((s, ev) => s + ev.budgetIdr, 0),
      };
    });
  }, [filteredEvents]);

  const maxCategoryCount = Math.max(1, ...categoryRows.map((r) => r.count));

  const eventStatusRows = useMemo(() => {
    const total = Math.max(1, filteredEvents.length);
    return EVENT_STATUSES.map((st) => {
      const count = filteredEvents.filter((ev) => ev.status === st).length;
      return {
        status: st,
        label: STATUS_LABELS[st],
        count,
        pct: Math.round((count / total) * 100),
      };
    });
  }, [filteredEvents]);

  const regByProgramRows = useMemo(() => {
    return PROGRAM_TYPES.map((pt) => {
      const items = registrations.filter((r) => r.programType === pt);
      return {
        programType: pt,
        label: PROGRAM_TYPE_LABELS[pt],
        submissions: items.length,
        seats: items.reduce((s, r) => s + r.participantCount, 0),
      };
    });
  }, [registrations]);

  const maxRegSeats = Math.max(1, ...regByProgramRows.map((r) => r.seats));

  const regByStatusRows = useMemo(() => {
    return REG_STATUSES.map((st) => {
      const items = registrations.filter((r) => r.status === st);
      return {
        status: st,
        label: REGISTRATION_STATUS_LABELS[st],
        submissions: items.length,
        seats: items.reduce((s, r) => s + r.participantCount, 0),
      };
    });
  }, [registrations]);

  const inqByInterestRows = useMemo(() => {
    return INQ_INTERESTS.map((key) => ({
      key,
      label: INTEREST_LABELS[key],
      count: inquiries.filter((i) => i.interestType === key).length,
    }));
  }, [inquiries]);

  const maxInqCount = Math.max(1, ...inqByInterestRows.map((r) => r.count));

  const inqByStatusRows = useMemo(() => {
    return INQ_STATUSES.map((st) => ({
      status: st,
      label: INQUIRY_STATUS_LABELS[st],
      count: inquiries.filter((i) => i.status === st).length,
    }));
  }, [inquiries]);

  const generatedDate = new Date().toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  return (
    <div className="space-y-6">
      {/* Header & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Laporan Database Karierku 2027
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Ringkasan real-time seluruh data kalender event, pendaftar peserta, dan pesan kemitraan
            · Diperbarui {generatedDate}
            {isUsingPreviewEvents ? ' · Menggunakan pratinjau baseline event' : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 print:hidden">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Printer className="w-4 h-4" />
            Cetak / PDF
          </button>
          <button
            type="button"
            onClick={() => exportReportSummaryCsv(filteredEvents, registrations, inquiries)}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Download className="w-4 h-4" />
            Unduh Ringkasan CSV
          </button>
        </div>
      </div>

      {/* Filters for Event Metrics */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex flex-wrap items-center gap-3 print:hidden">
        <span className="text-xs font-semibold text-slate-600">Filter Laporan Event:</span>
        <select
          aria-label="Filter kuartal laporan"
          value={quarterFilter}
          onChange={(e) => setQuarterFilter(e.target.value as Quarter | 'all')}
          className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
        >
          <option value="all">Semua Kuartal (Q1–Q4)</option>
          {QUARTERS.map((q) => (
            <option key={q} value={q}>
              Kuartal {q}
            </option>
          ))}
        </select>

        <select
          aria-label="Filter kategori laporan"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as EventCategory | 'all')}
          className="px-3 py-1.5 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
        >
          <option value="all">Semua Kategori</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {CATEGORY_LABELS[c]}
            </option>
          ))}
        </select>

        {(quarterFilter !== 'all' || categoryFilter !== 'all') && (
          <button
            type="button"
            onClick={() => {
              setQuarterFilter('all');
              setCategoryFilter('all');
            }}
            className="text-xs font-semibold text-[#083F70] hover:underline cursor-pointer"
          >
            Reset Filter
          </button>
        )}
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Agenda Event 2027</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatNumberId(filteredEvents.length)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {publishedEventsCount} publik · Target {formatNumberId(totalTargetAttendees)} peserta
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Total Estimasi Biaya</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-[#083F70]">
            {formatRupiahCompact(totalBudgetIdr)}
          </p>
          <p className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {formatRupiah(totalBudgetIdr)}
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Pendaftar Peserta</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatNumberId(totalRegSeats)} <span className="text-sm font-sans font-medium text-slate-500">kursi</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {registrations.length} pengajuan · {formatNumberId(confirmedRegSeats)} terkonfirmasi/terdaftar
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500">Kemitraan &amp; Pesan Masuk</p>
          <p className="mt-2 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {formatNumberId(inquiries.length)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {newInquiriesCount} pesan berstatus baru menunggu tinjauan
          </p>
        </div>
      </div>

      {/* Report Grid: Events by Quarter & Category */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900">Distribusi Biaya &amp; Agenda per Kuartal</h3>
              <p className="text-xs text-slate-500 mt-0.5">Akumulasi kalender Master Event 2027</p>
            </div>
            <button
              type="button"
              onClick={() => exportEventsCsv(filteredEvents)}
              disabled={filteredEvents.length === 0}
              className="text-xs font-semibold text-[#083F70] hover:underline disabled:opacity-40 cursor-pointer print:hidden whitespace-nowrap"
            >
              CSV Event
            </button>
          </div>

          <div className="mt-5 space-y-4">
            {quarterRows.map((row) => {
              const widthPct = row.budget === 0 ? 0 : Math.max(4, Math.round((row.budget / maxQuarterBudget) * 100));
              return (
                <div key={row.quarter}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-semibold text-slate-900">
                      {row.quarter}{' '}
                      <span className="text-xs font-normal text-slate-500 tabular-nums">
                        · {row.count} agenda · {formatNumberId(row.attendees)} peserta
                      </span>
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#083F70] tabular-nums whitespace-nowrap">
                      {formatRupiahCompact(row.budget)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#083F70] rounded-full"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="pb-4 border-b border-slate-100">
            <h3 className="text-base font-bold text-slate-900">Komposisi Kategori &amp; Status Event</h3>
            <p className="text-xs text-slate-500 mt-0.5">Perbandingan volume program berdasarkan jenis</p>
          </div>

          <div className="mt-5 space-y-3.5">
            {categoryRows.map((row) => {
              const widthPct = row.count === 0 ? 0 : Math.max(6, Math.round((row.count / maxCategoryCount) * 100));
              return (
                <div key={row.category}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium text-slate-800">{row.label}</span>
                    <span className="font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {row.count} agenda · {formatNumberId(row.attendees)} peserta · {formatRupiahCompact(row.budget)}
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#F5A600] rounded-full"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-4 gap-3">
            {eventStatusRows.map((st) => (
              <div key={st.status}>
                <p className="text-xs text-slate-500">{st.label}</p>
                <p className="mt-0.5 text-lg font-bold font-mono tabular-nums text-slate-900">
                  {st.count} <span className="text-xs font-normal text-slate-400">({st.pct}%)</span>
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Report Grid: Registrations & Inquiries */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900">Laporan Pendaftar Peserta</h3>
              <p className="text-xs text-slate-500 mt-0.5">Rekapitulasi berdasarkan paket dan status verifikasi</p>
            </div>
            <button
              type="button"
              onClick={() => exportRegistrationsCsv(registrations)}
              disabled={registrations.length === 0}
              className="text-xs font-semibold text-[#083F70] hover:underline disabled:opacity-40 cursor-pointer print:hidden whitespace-nowrap"
            >
              CSV Pendaftar
            </button>
          </div>

          <div className="mt-5 space-y-3.5">
            {regByProgramRows.map((row) => {
              const widthPct = row.seats === 0 ? 0 : Math.max(5, Math.round((row.seats / maxRegSeats) * 100));
              return (
                <div key={row.programType}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium text-slate-800">{row.label}</span>
                    <span className="font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {row.submissions} form · {formatNumberId(row.seats)} peserta
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-emerald-600 rounded-full"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-500 border-b border-slate-100">
                  <th className="py-2 font-semibold">Status Pendaftar</th>
                  <th className="py-2 text-right font-semibold">Pengajuan</th>
                  <th className="py-2 text-right font-semibold">Jumlah Peserta</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {regByStatusRows.map((row) => (
                  <tr key={row.status}>
                    <td className="py-2 text-slate-800 font-medium">{row.label}</td>
                    <td className="py-2 text-right font-mono tabular-nums text-slate-700">{row.submissions}</td>
                    <td className="py-2 text-right font-mono tabular-nums text-slate-900 font-semibold">
                      {formatNumberId(row.seats)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6">
          <div className="flex items-baseline justify-between gap-2 pb-4 border-b border-slate-100">
            <div>
              <h3 className="text-base font-bold text-slate-900">Laporan Kemitraan &amp; Pesan Kontak</h3>
              <p className="text-xs text-slate-500 mt-0.5">Sebaran topik kolaborasi dan tindak lanjut tim</p>
            </div>
            <button
              type="button"
              onClick={() => exportInquiriesCsv(inquiries)}
              disabled={inquiries.length === 0}
              className="text-xs font-semibold text-[#083F70] hover:underline disabled:opacity-40 cursor-pointer print:hidden whitespace-nowrap"
            >
              CSV Pesan
            </button>
          </div>

          <div className="mt-5 space-y-3.5">
            {inqByInterestRows.map((row) => {
              const widthPct = row.count === 0 ? 0 : Math.max(6, Math.round((row.count / maxInqCount) * 100));
              return (
                <div key={row.key}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-medium text-slate-800">{row.label}</span>
                    <span className="font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {row.count} pesan
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-[#0E5696] rounded-full"
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-6 pt-4 border-t border-slate-100 grid grid-cols-3 gap-4">
            {inqByStatusRows.map((row) => (
              <div key={row.status}>
                <p className="text-xs text-slate-500">{row.label}</p>
                <p className="mt-1 text-xl font-bold font-mono tabular-nums text-slate-900">
                  {row.count}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Detailed Printable Financial & Operational Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">Tabel Rekapitulasi Agenda &amp; Biaya 2027</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Menampilkan {filteredEvents.length} agenda sesuai filter laporan aktif
            </p>
          </div>
          <p className="text-sm font-bold font-mono tabular-nums text-[#083F70]">
            Total: {formatRupiah(totalBudgetIdr)}
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px] text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                <th className="py-3 px-5">Kuartal</th>
                <th className="py-3 px-4">Program</th>
                <th className="py-3 px-4">Kategori</th>
                <th className="py-3 px-4">PIC</th>
                <th className="py-3 px-4 text-right">Target Peserta</th>
                <th className="py-3 px-4 text-right">Estimasi Biaya</th>
                <th className="py-3 px-5">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 px-5 text-center text-slate-500">
                    Tidak ada agenda yang sesuai filter laporan saat ini.
                  </td>
                </tr>
              ) : (
                filteredEvents.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5 font-mono font-semibold text-slate-700">{ev.quarter}</td>
                    <td className="py-3 px-4 font-semibold text-slate-900">{ev.title}</td>
                    <td className="py-3 px-4 text-slate-600">{CATEGORY_LABELS[ev.category]}</td>
                    <td className="py-3 px-4 text-slate-600">{ev.picName}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {formatNumberId(ev.targetAttendees)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      {ev.budgetIdr === 0 ? (
                        <span className="font-semibold text-emerald-700">FREE</span>
                      ) : (
                        formatRupiah(ev.budgetIdr)
                      )}
                    </td>
                    <td className="py-3 px-5 text-slate-700">{STATUS_LABELS[ev.status]}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
