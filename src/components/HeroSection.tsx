import { ArrowDownRight, CalendarDays, Languages } from 'lucide-react';
import {
  CATEGORY_LABELS,
  formatNumberId,
  type Event2027Record,
  type EventCategory,
  type Quarter,
} from '../types/karierku';

interface HeroSectionProps {
  events: Event2027Record[];
  isUsingPreviewData: boolean;
  onNavigate: (sectionId: string) => void;
  onSelectQuarter: (quarter: Quarter) => void;
}

const QUARTERS: { key: Quarter; range: string }[] = [
  { key: 'Q1', range: 'Jan–Mar 2027' },
  { key: 'Q2', range: 'Apr–Jun 2027' },
  { key: 'Q3', range: 'Jul–Sep 2027' },
  { key: 'Q4', range: 'Okt–Des 2027' },
];

export function HeroSection({
  events,
  isUsingPreviewData,
  onNavigate,
  onSelectQuarter,
}: HeroSectionProps) {
  const totalEvents = events.length;
  const totalAttendees = events.reduce((acc, ev) => acc + ev.targetAttendees, 0);

  const quarterCounts = QUARTERS.map(({ key, range }) => {
    const items = events.filter((ev) => ev.quarter === key);
    const attendees = items.reduce((acc, ev) => acc + ev.targetAttendees, 0);
    return { key, range, count: items.length, attendees };
  });

  const activeQuarters = quarterCounts.filter((q) => q.count > 0).length;
  const cumulativeQuarterSummary = quarterCounts
    .map((q) => `${q.key}: ${formatNumberId(q.count)}`)
    .join(' · ');

  const maxCount = Math.max(1, ...quarterCounts.map((q) => q.count));

  const categoryBreakdown: { key: EventCategory; count: number }[] = (
    ['pelatihan', 'seminar', 'webinar', 'event'] as EventCategory[]
  ).map((cat) => ({
    key: cat,
    count: events.filter((ev) => ev.category === cat).length,
  }));

  return (
    <section id="beranda" className="bg-[#083F70] text-white">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 pb-10 lg:pt-16 lg:pb-14">
        {/* Main Split */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
          {/* Left Copy Column */}
          <div className="lg:col-span-7 flex flex-col justify-center">
            <p className="text-sm font-medium text-[#F5A600] tracking-wide">
              Karierku Edukasi &amp; Event · Kalender Master 2027
            </p>

            <h1 className="mt-4 text-[clamp(2.25rem,4vw,3.6rem)] font-bold leading-[1.08] tracking-tight text-white">
              Rencana pelatihan, seminar, webinar, dan event Karierku 2027 dalam satu master.
            </h1>

            <p className="mt-5 text-base sm:text-lg text-white/80 leading-relaxed max-w-2xl">
              Susun jadwal kuartalan, pantau target peserta, PIC pelaksana,
              hingga dukungan penerjemahan suara langsung untuk sesi pembicara internasional.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => onNavigate('master-2027')}
                className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <CalendarDays className="w-4 h-4" />
                Kelola Master 2027
              </button>

              <button
                type="button"
                onClick={() => onNavigate('live-translate')}
                className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white border border-white/25 rounded-lg hover:bg-white/10 transition-colors cursor-pointer whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5A600]"
              >
                <Languages className="w-4 h-4" />
                Buka Live Translate
              </button>
            </div>

            <div className="mt-7 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-white/65">
              {categoryBreakdown.map((item, idx) => (
                <span key={item.key} className="inline-flex items-center gap-3 tabular-nums">
                  {idx > 0 && <span aria-hidden="true">·</span>}
                  <span>
                    {item.count} {CATEGORY_LABELS[item.key]}
                  </span>
                </span>
              ))}
              {isUsingPreviewData && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-[#F5A600]/90">Menampilkan pratinjau baseline 2027</span>
                </>
              )}
            </div>
          </div>

          {/* Right Focal Anchor: Official Logo + Live 2027 Quarter Distribution */}
          <div className="lg:col-span-5 flex flex-col justify-between bg-[#062E54] border border-white/12 rounded-2xl p-6 sm:p-7">
            <div className="flex items-center justify-between gap-4 pb-5 border-b border-white/10">
              <img
                src="/assets/aistudio/Logo_Fixed_b71158ef.jpg"
                alt="Identitas resmi Karierku"
                referrerPolicy="no-referrer"
                className="h-11 w-auto object-contain rounded-sm"
              />
              <span className="font-mono text-xs text-white/65 tabular-nums whitespace-nowrap">
                Tahun Buku 2027
              </span>
            </div>

            <div className="py-5 space-y-4 flex-1 flex flex-col justify-center">
              <p className="text-xs font-medium text-white/70">
                Distribusi agenda per kuartal (klik untuk memfilter)
              </p>

              <div className="space-y-3">
                {quarterCounts.map((q) => {
                  const widthPct = q.count === 0 ? 0 : Math.max(10, Math.round((q.count / maxCount) * 100));
                  return (
                    <button
                      key={q.key}
                      type="button"
                      onClick={() => onSelectQuarter(q.key)}
                      className="w-full text-left group cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5A600] rounded-lg p-1.5 -mx-1.5 hover:bg-white/5 transition-colors"
                    >
                      <div className="flex items-baseline justify-between gap-2 text-sm">
                        <span className="font-semibold text-white group-hover:text-[#F5A600] transition-colors">
                          {q.key}{' '}
                          <span className="font-normal text-xs text-white/60">· {q.range}</span>
                        </span>
                        <span className="font-mono text-xs text-white/80 tabular-nums whitespace-nowrap">
                          {q.count} agenda · {formatNumberId(q.attendees)} peserta
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full bg-white/10 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#F5A600] rounded-full transition-transform origin-left duration-300"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs text-white/70">
              <span>Diperbarui langsung dari Master 2027</span>
              <button
                type="button"
                onClick={() => onNavigate('master-2027')}
                className="inline-flex items-center gap-1 text-[#F5A600] font-semibold hover:text-[#FFB71A] cursor-pointer whitespace-nowrap"
              >
                Lihat rincian
                <ArrowDownRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Full-Width 3-Column KPI Strip below the Hero Split */}
        <div className="mt-10 pt-8 border-t border-white/15 grid grid-cols-1 sm:grid-cols-3 gap-6 lg:gap-8">
          <div>
            <p className="text-xs text-white/65">Total Agenda 2027</p>
            <p className="mt-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">
              {formatNumberId(totalEvents)}
            </p>
            <p className="mt-1 text-xs text-white/60">Program lintas kategori</p>
          </div>

          <div>
            <p className="text-xs text-white/65">Target Peserta</p>
            <p className="mt-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-white">
              {formatNumberId(totalAttendees)}
            </p>
            <p className="mt-1 text-xs text-white/60">Akumulasi Jan–Des 2027</p>
          </div>

          <div>
            <p className="text-xs text-white/65">Kuartal Aktif</p>
            <p className="mt-1 text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[#F5A600]">
              {activeQuarters} / 4
            </p>
            <p className="mt-1 text-xs text-white/60 font-mono tabular-nums">
              Akumulasi · {cumulativeQuarterSummary}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
