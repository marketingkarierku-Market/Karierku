import {
  KARIERKU_EMAIL,
  KARIERKU_SOCIAL_LINKS,
  KARIERKU_WA_DISPLAY,
  WhatsAppIcon,
  buildWhatsAppUrl,
} from './SocialLinks';

interface FooterProps {
  onNavigate: (sectionId: string) => void;
  onOpenAdmin?: () => void;
  onOpenEmployerPortal?: () => void;
}

export function Footer({ onNavigate, onOpenAdmin, onOpenEmployerPortal }: FooterProps) {
  return (
    <footer className="bg-[#062E54] text-white/80 py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-8">
        <div>
          <img
            src="/assets/aistudio/Logo_Fixed_b71158ef.jpg"
            alt="Karierku"
            referrerPolicy="no-referrer"
            className="h-9 w-auto object-contain rounded-sm"
          />
          <p className="mt-3 text-xs text-white/65 max-w-sm leading-relaxed">
            Portal informasi edukasi pelatihan, seminar, webinar, sertifikasi BNSP, layanan
            konsultan, dan master perencanaan event Karierku untuk tahun 2027.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm">
          {(
            [
              ['job-portal', 'Job Portal'],
              ['program', 'Program'],
              ['produk', 'Produk'],
              ['master-2027', 'Master 2027'],
              ['artikel', 'Blog'],
              ['live-translate', 'Live Translate'],
              ['kemitraan', 'Kemitraan'],
              ['kontak', 'Kontak'],
            ] as const
          ).map(([id, label]) => (
            <a
              key={id}
              href={`#${id}`}
              onClick={(e) => {
                e.preventDefault();
                onNavigate(id);
              }}
              className="hover:text-[#F5A600] transition-colors whitespace-nowrap"
            >
              {label}
            </a>
          ))}
          {onOpenEmployerPortal && (
            <a
              href="#perusahaan"
              onClick={(e) => {
                e.preventDefault();
                onOpenEmployerPortal();
              }}
              className="text-white font-semibold hover:text-[#F5A600] transition-colors whitespace-nowrap"
            >
              Karierku Perusahaan
            </a>
          )}
          {onOpenAdmin && (
            <a
              href="#admin"
              onClick={(e) => {
                e.preventDefault();
                onOpenAdmin();
              }}
              className="text-[#F5A600] font-semibold hover:text-[#FFB71A] transition-colors whitespace-nowrap"
            >
              Admin CMS
            </a>
          )}
        </div>

        {/* Social Media Icons */}
        <div className="flex items-center gap-2.5">
          <a
            href={buildWhatsAppUrl('Halo Karierku, saya ingin menanyakan informasi program 2027.')}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="WhatsApp Karierku"
            className="w-9 h-9 rounded-lg bg-white/10 hover:bg-emerald-600 text-white flex items-center justify-center transition-colors"
          >
            <WhatsAppIcon className="w-4 h-4" />
          </a>
          {KARIERKU_SOCIAL_LINKS.map((social) => {
            const Icon = social.icon;
            return (
              <a
                key={social.id}
                href={social.url}
                target="_blank"
                rel="noopener noreferrer"
                aria-label={`${social.name} Karierku`}
                className="w-9 h-9 rounded-lg bg-white/10 hover:bg-[#F5A600] hover:text-[#062E54] text-white flex items-center justify-center transition-colors"
              >
                <Icon className="w-4 h-4" />
              </a>
            );
          })}
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-8 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs text-white/55">
        <span>© 2027 Karierku. Seluruh hak cipta dilindungi.</span>
        <span>
          WA {KARIERKU_WA_DISPLAY} · {KARIERKU_EMAIL}
        </span>
      </div>
    </footer>
  );
}
