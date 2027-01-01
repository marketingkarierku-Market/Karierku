import { ArrowUpRight, BookOpen, Building2, MonitorPlay, Users } from 'lucide-react';
import type { Event2027Record, EventCategory } from '../types/karierku';
import { formatNumberId } from '../types/karierku';

interface ProgramsSectionProps {
  events: Event2027Record[];
  onFilterByCategory: (category: EventCategory) => void;
}

interface PillarConfig {
  number: string;
  key: EventCategory;
  title: string;
  subtitle: string;
  description: string;
  outcomes: string;
  spanClass: string;
  icon: typeof BookOpen;
}

const PILLARS: PillarConfig[] = [
  {
    number: '01.',
    key: 'pelatihan',
    title: 'Pelatihan & Bootcamp Intensif',
    subtitle: 'Offline & Hybrid · Kelas Terarah',
    description:
      'Program peningkatan kompetensi teknis dan manajerial dengan kurikulum berbasis praktik, studi kasus industri, serta evaluasi portofolio langsung oleh mentor Karierku.',
    outcomes: 'Kesiapan kerja, sertifikasi keterampilan, dan simulasi proyek nyata',
    spanClass: 'lg:col-span-7',
    icon: BookOpen,
  },
  {
    number: '02.',
    key: 'seminar',
    title: 'Seminar & Forum Industri',
    subtitle: 'Setengah Hari · Panel Praktisi',
    description:
      'Pertemuan strategis bagi HR, pimpinan tim, dan mahasiswa untuk membahas tren pasar kerja, retensi talenta, dan kebijakan pengembangan SDM.',
    outcomes: 'Jejaring profesional dan wawasan pasar tenaga kerja terkini',
    spanClass: 'lg:col-span-5',
    icon: Users,
  },
  {
    number: '03.',
    key: 'webinar',
    title: 'Webinar Nasional & Global',
    subtitle: 'Online · Skala Ribuan Peserta',
    description:
      'Sesi edukasi daring interaktif lintas kota dan negara yang terintegrasi dengan penerjemah suara langsung agar materi pembicara asing tetap mudah diikuti.',
    outcomes: 'Jangkauan peserta luas dengan biaya produksi efisien',
    spanClass: 'lg:col-span-5',
    icon: MonitorPlay,
  },
  {
    number: '04.',
    key: 'event',
    title: 'Summit, Roadshow & Event Mitra',
    subtitle: 'Campus & Corporate Showcase',
    description:
      'Agenda unggulan berskala besar seperti Indonesia Career Summit dan rangkaian kunjungan kampus yang mempertemukan pencari kerja langsung dengan perusahaan mitra.',
    outcomes: 'Eksposur merek Karierku, kemitraan strategis, dan akuisisi talenta',
    spanClass: 'lg:col-span-7',
    icon: Building2,
  },
];

export function ProgramsSection({ events, onFilterByCategory }: ProgramsSectionProps) {
  return (
    <section id="program" className="py-16 lg:py-20 bg-white border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-[#083F70]">Pilar Edukasi Karierku</p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            Empat format program yang saling terhubung sepanjang 2027
          </h2>
          <p className="mt-3 text-base text-slate-600 leading-relaxed">
            Setiap kategori dirancang dengan sasaran peserta, format pelaksanaan, dan indikator
            keberhasilan yang jelas agar tim dapat mengalokasikan sumber daya secara terukur.
          </p>
        </div>

        {/* Asymmetric Bento Grid */}
        <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-5">
          {PILLARS.map((pillar) => {
            const Icon = pillar.icon;
            const matchingEvents = events.filter((e) => e.category === pillar.key);
            const targetSum = matchingEvents.reduce((acc, e) => acc + e.targetAttendees, 0);

            return (
              <div
                key={pillar.key}
                className={`${pillar.spanClass} bg-slate-50 border border-slate-200 rounded-2xl p-6 sm:p-8 flex flex-col justify-between transition-colors hover:border-[#083F70]/40`}
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <span className="font-mono text-sm font-semibold text-[#083F70] tabular-nums">
                        {pillar.number}
                      </span>
                      <span className="text-xs text-slate-500">{pillar.subtitle}</span>
                    </div>
                    <div className="w-9 h-9 rounded-lg bg-white border border-slate-200 flex items-center justify-center text-[#083F70] shrink-0">
                      <Icon className="w-4 h-4" />
                    </div>
                  </div>

                  <h3 className="mt-4 text-xl font-bold text-slate-900 tracking-tight">
                    {pillar.title}
                  </h3>
                  <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                    {pillar.description}
                  </p>
                </div>

                <div className="mt-6 pt-5 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
                  <div className="text-xs text-slate-600">
                    <span className="font-semibold text-slate-800 tabular-nums">
                      {matchingEvents.length} agenda
                    </span>
                    <span className="mx-2 text-slate-400" aria-hidden="true">
                      ·
                    </span>
                    <span className="tabular-nums">
                      Target {formatNumberId(targetSum)} peserta
                    </span>
                    <div className="mt-1 text-slate-500">{pillar.outcomes}</div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onFilterByCategory(pillar.key)}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#083F70] hover:text-[#0E5696] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#083F70] rounded-sm"
                  >
                    Lihat di Master 2027
                    <ArrowUpRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Adjacent Proof / Operational Readiness Strip */}
        <div className="mt-10 pt-8 border-t border-slate-200 grid grid-cols-1 md:grid-cols-3 gap-6 text-sm">
          <div>
            <p className="font-semibold text-slate-900">Terjadwal di 6 Kota &amp; Daring</p>
            <p className="mt-1 text-slate-600 leading-relaxed">
              Jakarta, Bandung, Surabaya, Malang, Yogyakarta, Medan, serta jangkauan webinar
              nasional tanpa batas wilayah.
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-900">Standar Pelacakan Terpadu</p>
            <p className="mt-1 text-slate-600 leading-relaxed">
              Setiap program tercatat mulai dari tahap Rencana, Persiapan, Terjadwal, hingga
              Selesai lengkap dengan PIC dan biaya.
            </p>
          </div>
          <div>
            <p className="font-semibold text-slate-900">Siap Pembicara Internasional</p>
            <p className="mt-1 text-slate-600 leading-relaxed">
              Dukungan penerjemahan suara langsung multibahasa langsung dari situs ini untuk sesi
              tanya jawab lintas negara.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
