import { useState } from 'react';
import {
  ArrowUpRight,
  Award,
  ChevronDown,
  ChevronUp,
  Instagram,
  Maximize2,
  MessageSquare,
  Phone,
  X,
} from 'lucide-react';
import {
  CONSULTING_AND_SOFTWARE,
  HR_CERT_OVERVIEW,
  HR_CERT_SCHEMES,
  HR_SERVICES_OVERVIEW,
  type FlyerProductItem,
} from '../data/karierkuCatalog';
import type { CmsItemRecord, InquiryInterest } from '../types/karierku';

interface ProductsServicesSectionProps {
  cmsItems?: CmsItemRecord[];
  onRequestConsultation: (topic: string, interest: InquiryInterest) => void;
  onRegisterScheme?: (schemeLabel: string) => void;
}

function mergeCmsOverlay(
  base: FlyerProductItem,
  overlay: CmsItemRecord | undefined,
): FlyerProductItem {
  if (!overlay) return base;
  return {
    ...base,
    number: overlay.numberLabel || base.number,
    title: overlay.title || base.title,
    subtitle: overlay.subtitle || base.subtitle,
    description: overlay.description || base.description,
    flyerImageUrl: overlay.flyerImageUrl || base.flyerImageUrl,
    instagramUrl: overlay.instagramUrl || base.instagramUrl,
    interest: overlay.interest || base.interest,
    ctaLabel: overlay.ctaLabel || base.ctaLabel,
    singlePrice:
      base.singlePrice && (overlay.promoPrice || overlay.originalPrice)
        ? {
            ...base.singlePrice,
            promo: overlay.promoPrice || base.singlePrice.promo,
            original: overlay.originalPrice || base.singlePrice.original,
          }
        : base.singlePrice,
  };
}

interface FlyerBlockProps {
  item: FlyerProductItem;
  onExpand: (item: FlyerProductItem) => void;
  heightClass?: string;
}

function FlyerImageBlock({ item, onExpand, heightClass = 'max-h-[420px]' }: FlyerBlockProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-slate-50 overflow-hidden">
      <div className="px-3.5 py-2 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
        <span className="text-xs font-semibold text-slate-700">Flyer / Brosur Resmi</span>
        <button
          type="button"
          onClick={() => onExpand(item)}
          className="inline-flex items-center gap-1 text-xs font-semibold text-[#083F70] hover:text-[#0E5696] transition-colors cursor-pointer whitespace-nowrap"
          aria-label={`Perbesar brosur ${item.title}`}
        >
          <Maximize2 className="w-3.5 h-3.5" />
          Perbesar
        </button>
      </div>
      <button
        type="button"
        onClick={() => onExpand(item)}
        className="w-full p-2.5 bg-slate-100/70 hover:bg-slate-100 transition-colors flex items-center justify-center cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#083F70]"
        aria-label={`Buka brosur lengkap ${item.title}`}
      >
        <img
          src={item.flyerImageUrl}
          alt={`Brosur resmi ${item.title}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          className={`w-full ${heightClass} object-contain rounded-lg bg-white`}
        />
      </button>
    </div>
  );
}

export function ProductsServicesSection({
  cmsItems = [],
  onRequestConsultation,
  onRegisterScheme,
}: ProductsServicesSectionProps) {
  const [expandedItem, setExpandedItem] = useState<FlyerProductItem | null>(null);
  const [openUnitTables, setOpenUnitTables] = useState<Record<string, boolean>>({});

  const cmsMap = new Map<string, CmsItemRecord>();
  cmsItems.forEach((c) => cmsMap.set(c.id, c));

  const isVisible = (id: string): boolean => {
    const match = cmsMap.get(id);
    return match ? match.isPublished : true;
  };

  const resolvedOverview = mergeCmsOverlay(HR_CERT_OVERVIEW, cmsMap.get(HR_CERT_OVERVIEW.id));
  const resolvedSchemes = HR_CERT_SCHEMES.filter((s) => isVisible(s.id)).map((s) =>
    mergeCmsOverlay(s, cmsMap.get(s.id)),
  );
  const resolvedHrServices = mergeCmsOverlay(
    HR_SERVICES_OVERVIEW,
    cmsMap.get(HR_SERVICES_OVERVIEW.id),
  );

  const builtInIds = new Set<string>([
    HR_CERT_OVERVIEW.id,
    ...HR_CERT_SCHEMES.map((s) => s.id),
    HR_SERVICES_OVERVIEW.id,
    ...CONSULTING_AND_SOFTWARE.map((c) => c.id),
  ]);

  const customCmsProducts: FlyerProductItem[] = cmsItems
    .filter((c) => !builtInIds.has(c.id) && c.isPublished)
    .sort((a, b) => a.displayOrder - b.displayOrder)
    .map((c) => ({
      id: c.id,
      number: c.numberLabel || '•',
      title: c.title,
      subtitle: c.subtitle,
      description: c.description,
      singlePrice:
        c.promoPrice || c.originalPrice
          ? {
              original: c.originalPrice,
              promo: c.promoPrice,
              note: 'Informasi promo dari Admin CMS',
            }
          : undefined,
      flyerImageUrl: c.flyerImageUrl || '/assets/aistudio/Kon-SERVICE_2fa85e24.png',
      instagramUrl: c.instagramUrl || 'https://www.instagram.com/karierkuofficial/',
      interest: c.interest,
      ctaLabel: c.ctaLabel || 'Tanya Program',
    }));

  const resolvedConsulting = [
    ...CONSULTING_AND_SOFTWARE.filter((c) => isVisible(c.id)).map((c) =>
      mergeCmsOverlay(c, cmsMap.get(c.id)),
    ),
    ...customCmsProducts,
  ];

  const toggleUnitTable = (id: string) => {
    setOpenUnitTables((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  return (
    <section id="produk" className="py-16 lg:py-20 bg-slate-50 border-b border-slate-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Heading */}
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-[#083F70]">Produk &amp; Layanan Karierku</p>
          <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
            Sertifikasi BNSP 2027, layanan konsultan, dan software perusahaan
          </h2>
          <p className="mt-3 text-base text-slate-600 leading-relaxed">
            Setiap layanan disusun sesuai isi brosur resmi: keterangan lengkap dan harga promo,
            gambar flyer yang dapat diperbesar, serta tautan langsung menuju postingan Instagram
            Karierku.
          </p>
        </div>

        {/* 1. SERTIFIKASI LISENSI BNSP 2027 — OVERVIEW */}
        <div className="mt-10 bg-white border border-slate-200 rounded-2xl overflow-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12">
            {/* Step 1: Keterangan */}
            <div className="lg:col-span-7 bg-[#083F70] text-white p-6 sm:p-8 flex flex-col justify-between gap-6">
              <div>
                <div className="flex items-center gap-2 text-xs font-medium text-[#F5A600]">
                  <Award className="w-4 h-4 shrink-0" />
                  <span>{resolvedOverview.subtitle}</span>
                </div>
                <h3 className="mt-3 text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  {resolvedOverview.title}
                </h3>
                <p className="mt-3 text-sm sm:text-base text-white/85 leading-relaxed max-w-xl">
                  {resolvedOverview.description}
                </p>

                {/* Promo Pricing Table */}
                <div className="mt-6 rounded-xl border border-white/15 bg-[#062E54] overflow-hidden">
                  <div className="px-4 py-2.5 border-b border-white/10 text-xs font-semibold text-[#F5A600]">
                    Harga Promo Sertifikasi BNSP 2027
                  </div>
                  <div className="divide-y divide-white/10">
                    {HR_CERT_OVERVIEW.pricing?.map((tier) => (
                      <div
                        key={tier.label}
                        className="px-4 py-3 flex items-center justify-between gap-4 text-sm"
                      >
                        <span className="font-semibold text-white">{tier.label}</span>
                        <div className="flex items-baseline gap-3 font-mono tabular-nums whitespace-nowrap">
                          <span className="text-xs text-white/50 line-through">
                            {tier.originalPrice}
                          </span>
                          <span className="text-base font-bold text-[#F5A600]">
                            {tier.promoPrice}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <ul className="mt-5 space-y-1.5 text-xs sm:text-sm text-white/80">
                  {HR_CERT_OVERVIEW.metaNotes?.map((note) => (
                    <li key={note} className="flex items-start gap-2.5">
                      <span className="mt-2 w-1.5 h-1.5 rounded-full bg-[#F5A600] shrink-0" />
                      <span>{note}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Step 3: Link IG & CTA */}
              <div className="pt-5 border-t border-white/15 flex flex-wrap items-center gap-3">
                <a
                  href={HR_CERT_OVERVIEW.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] transition-colors whitespace-nowrap"
                >
                  <Instagram className="w-4 h-4" />
                  Buka di Instagram
                  <ArrowUpRight className="w-4 h-4" />
                </a>
                <a
                  href="https://wa.me/6281235804004"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white border border-white/25 rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap"
                >
                  <Phone className="w-4 h-4" />
                  Admin 081235804004
                </a>
                <button
                  type="button"
                  onClick={() => {
                    if (onRegisterScheme) {
                      onRegisterScheme(
                        `${HR_CERT_SCHEMES[0].title} (${HR_CERT_SCHEMES[0].singlePrice?.promo ?? 'Promo 2027'})`,
                      );
                    } else {
                      onRequestConsultation(HR_CERT_OVERVIEW.title, HR_CERT_OVERVIEW.interest);
                    }
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white/90 hover:text-[#F5A600] transition-colors cursor-pointer whitespace-nowrap"
                >
                  <MessageSquare className="w-4 h-4" />
                  {resolvedOverview.ctaLabel}
                </button>
              </div>
            </div>

            {/* Step 2: Flyer Image */}
            <div className="lg:col-span-5 p-6 sm:p-8 bg-slate-50 flex flex-col justify-center">
              <FlyerImageBlock
                item={resolvedOverview}
                onExpand={setExpandedItem}
                heightClass="max-h-[480px]"
              />
            </div>
          </div>

          {/* 3 SKEMA SERTIFIKASI HR */}
          <div className="border-t border-slate-200 grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
            {resolvedSchemes.map((scheme) => {
              const isTableOpen = Boolean(openUnitTables[scheme.id]);
              const unitCount = scheme.competencyUnits?.length ?? 0;

              return (
                <article key={scheme.id} className="p-6 flex flex-col gap-5 bg-white">
                  {/* Step 1: Keterangan */}
                  <div className="flex-1 flex flex-col">
                    <div className="text-xs text-slate-500">
                      <span className="font-mono font-semibold text-[#083F70] tabular-nums">
                        {scheme.number}
                      </span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span>{unitCount} Unit Kompetensi BNSP</span>
                    </div>

                    <h4 className="mt-2 text-lg font-bold text-slate-900 tracking-tight">
                      {scheme.title}
                    </h4>
                    <p className="mt-0.5 text-xs font-medium text-[#083F70]">{scheme.subtitle}</p>

                    <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">
                      {scheme.description}
                    </p>

                    {scheme.singlePrice && (
                      <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <div className="flex items-baseline justify-between gap-2 font-mono tabular-nums">
                          <span className="text-xs text-slate-400 line-through">
                            {scheme.singlePrice.original}
                          </span>
                          <span className="text-lg font-bold text-[#083F70]">
                            {scheme.singlePrice.promo}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-slate-500">{scheme.singlePrice.note}</p>
                      </div>
                    )}

                    {/* Expandable Competency Units Table */}
                    {scheme.competencyUnits && (
                      <div className="mt-4">
                        <button
                          type="button"
                          onClick={() => toggleUnitTable(scheme.id)}
                          className="w-full px-3.5 py-2 text-xs font-semibold text-[#083F70] bg-[#083F70]/[0.05] hover:bg-[#083F70]/[0.09] rounded-lg flex items-center justify-between transition-colors cursor-pointer"
                          aria-expanded={isTableOpen}
                        >
                          <span>
                            {isTableOpen
                              ? `Sembunyikan ${unitCount} Unit Kompetensi`
                              : `Lihat ${unitCount} Unit Kompetensi & Evidence`}
                          </span>
                          {isTableOpen ? (
                            <ChevronUp className="w-4 h-4 shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 shrink-0" />
                          )}
                        </button>

                        {isTableOpen && (
                          <div className="mt-2.5 max-h-60 overflow-y-auto border border-slate-200 rounded-lg divide-y divide-slate-100 text-xs">
                            {scheme.competencyUnits.map((unit) => (
                              <div key={unit.no} className="p-2.5 bg-white">
                                <div className="font-semibold text-slate-900">
                                  <span className="font-mono text-[#083F70] mr-1.5 tabular-nums">
                                    {unit.no}.
                                  </span>
                                  {unit.title}
                                </div>
                                <div className="mt-0.5 text-slate-500">
                                  Evidence: {unit.evidence}
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Step 2: Flyer / Brosur Asli */}
                  <FlyerImageBlock
                    item={scheme}
                    onExpand={setExpandedItem}
                    heightClass="max-h-[420px]"
                  />

                  {/* Step 3: Link Menuju Instagram */}
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <a
                      href={scheme.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-semibold text-[#083F70] hover:text-[#0E5696] transition-colors whitespace-nowrap"
                    >
                      <Instagram className="w-3.5 h-3.5" />
                      Buka di Instagram
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        if (onRegisterScheme) {
                          onRegisterScheme(
                            `${scheme.title} (${scheme.singlePrice?.promo ?? 'Promo 2027'})`,
                          );
                        } else {
                          onRequestConsultation(
                            `Sertifikasi BNSP — ${scheme.title}`,
                            scheme.interest,
                          );
                        }
                      }}
                      className="font-semibold text-slate-700 hover:text-slate-900 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {scheme.ctaLabel}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {/* 2. INFORMASI LAYANAN HR TERINTEGRASI (OVERVIEW PRODUK LAINNYA) */}
        <div className="mt-14 bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Step 1: Keterangan */}
          <div className="lg:col-span-7 space-y-5">
            <div>
              <p className="text-xs font-medium text-[#083F70]">{resolvedHrServices.subtitle}</p>
              <h3 className="mt-1.5 text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
                {resolvedHrServices.title}
              </h3>
              <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed">
                {resolvedHrServices.description}
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {HR_SERVICES_OVERVIEW.bulletItems?.map((b) => (
                <div key={b.title} className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                  <p className="text-sm font-bold text-slate-900">{b.title}</p>
                  <p className="mt-1 text-xs text-slate-600 leading-relaxed">{b.detail}</p>
                </div>
              ))}
            </div>

            {HR_SERVICES_OVERVIEW.metaNotes?.map((note) => (
              <p key={note} className="text-xs text-slate-500">
                {note}
              </p>
            ))}

            {/* Step 3: Link IG */}
            <div className="pt-2 flex flex-wrap items-center gap-3">
              <a
                href={resolvedHrServices.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] transition-colors whitespace-nowrap"
              >
                <Instagram className="w-4 h-4" />
                Buka di Instagram
                <ArrowUpRight className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={() =>
                  onRequestConsultation(resolvedHrServices.title, resolvedHrServices.interest)
                }
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#083F70] border border-[#083F70]/30 rounded-lg hover:bg-[#083F70]/5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {resolvedHrServices.ctaLabel}
              </button>
            </div>
          </div>

          {/* Step 2: Flyer */}
          <div className="lg:col-span-5">
            <FlyerImageBlock
              item={resolvedHrServices}
              onExpand={setExpandedItem}
              heightClass="max-h-[500px]"
            />
          </div>
        </div>

        {/* 3. DETAIL 5 PAKET KONSULTAN & SOFTWARE / SYSTEM */}
        <div className="mt-8 space-y-6">
          {resolvedConsulting.map((item, idx) => {
            const reverseDesktop = idx % 2 === 1;

            return (
              <article
                key={item.id}
                className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
              >
                {/* Step 1: Keterangan */}
                <div
                  className={`lg:col-span-7 flex flex-col justify-between gap-5 ${
                    reverseDesktop ? 'lg:order-2' : ''
                  }`}
                >
                  <div>
                    <div className="text-xs text-slate-500">
                      <span className="font-mono font-semibold text-[#083F70] tabular-nums">
                        {item.number}
                      </span>
                      <span className="mx-1.5" aria-hidden="true">
                        ·
                      </span>
                      <span>{item.subtitle}</span>
                    </div>

                    <h3 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
                      {item.title}
                    </h3>

                    <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed">
                      {item.description}
                    </p>

                    {/* Structured Table for HR Consultant */}
                    {item.projectRows && (
                      <div className="mt-5 border border-slate-200 rounded-xl overflow-hidden">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left border-collapse text-xs min-w-[480px]">
                            <thead>
                              <tr className="bg-[#083F70] text-white">
                                <th className="py-2.5 px-3 font-semibold">Project Consultant</th>
                                <th className="py-2.5 px-3 font-semibold">Metode</th>
                                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">
                                  Durasi
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              {item.projectRows.map((row) => (
                                <tr key={row.service} className="align-top odd:bg-white even:bg-slate-50/70">
                                  <td className="py-2.5 px-3 font-semibold text-slate-900">
                                    {row.service}
                                  </td>
                                  <td className="py-2.5 px-3 text-slate-600 leading-relaxed">
                                    {row.method}
                                  </td>
                                  <td className="py-2.5 px-3 font-mono text-[#083F70] whitespace-nowrap">
                                    {row.duration}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      </div>
                    )}

                    {/* Structured Bullets for Financial, IT, Legal, Software */}
                    {item.bulletItems && (
                      <div className="mt-5 space-y-2.5">
                        {item.bulletItems.map((b) => (
                          <div
                            key={b.title}
                            className="p-3.5 rounded-xl bg-slate-50 border border-slate-200"
                          >
                            <p className="text-sm font-bold text-slate-900">{b.title}</p>
                            <p className="mt-0.5 text-xs sm:text-sm text-slate-600 leading-relaxed">
                              {b.detail}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {item.metaNotes && (
                      <div className="mt-4 space-y-1 text-xs text-slate-500">
                        {item.metaNotes.map((note) => (
                          <p key={note}>{note}</p>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Step 3: Link Menuju Instagram */}
                  <div className="pt-4 border-t border-slate-100 flex flex-wrap items-center gap-3">
                    <a
                      href={item.instagramUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] transition-colors whitespace-nowrap"
                    >
                      <Instagram className="w-4 h-4" />
                      Buka di Instagram
                      <ArrowUpRight className="w-4 h-4" />
                    </a>
                    <button
                      type="button"
                      onClick={() => onRequestConsultation(item.title, item.interest)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#083F70] border border-[#083F70]/30 rounded-lg hover:bg-[#083F70]/5 transition-colors cursor-pointer whitespace-nowrap"
                    >
                      {item.ctaLabel}
                    </button>
                  </div>
                </div>

                {/* Step 2: Flyer / Brosur Asli */}
                <div className={`lg:col-span-5 ${reverseDesktop ? 'lg:order-1' : ''}`}>
                  <FlyerImageBlock
                    item={item}
                    onExpand={setExpandedItem}
                    heightClass="max-h-[520px]"
                  />
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Modal Lightbox Pratinjau Flyer Penuh */}
      {expandedItem && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/75 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="flyer-modal-title"
          onClick={() => setExpandedItem(null)}
        >
          <div
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-3xl max-h-[92vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-slate-500 truncate">{expandedItem.subtitle}</p>
                <h3 id="flyer-modal-title" className="text-lg font-bold text-slate-900 truncate">
                  {expandedItem.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setExpandedItem(null)}
                className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 cursor-pointer shrink-0"
                aria-label="Tutup pratinjau brosur"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="overflow-y-auto p-5 bg-slate-100 flex items-center justify-center">
              <img
                src={expandedItem.flyerImageUrl}
                alt={`Brosur lengkap ${expandedItem.title}`}
                referrerPolicy="no-referrer"
                className="w-full max-h-[68vh] object-contain rounded-lg bg-white"
              />
            </div>

            <div className="px-6 py-4 border-t border-slate-200 bg-white flex flex-wrap items-center justify-between gap-3">
              <a
                href={expandedItem.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] transition-colors whitespace-nowrap"
              >
                <Instagram className="w-4 h-4" />
                Buka Postingan di Instagram
                <ArrowUpRight className="w-4 h-4" />
              </a>
              <button
                type="button"
                onClick={() => {
                  const topic = expandedItem.title;
                  const interest = expandedItem.interest;
                  setExpandedItem(null);
                  onRequestConsultation(topic, interest);
                }}
                className="px-4 py-2.5 text-sm font-semibold text-[#083F70] border border-[#083F70]/30 rounded-lg hover:bg-[#083F70]/5 transition-colors cursor-pointer whitespace-nowrap"
              >
                {expandedItem.ctaLabel}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
