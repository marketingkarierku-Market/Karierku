import { useState } from 'react';
import { Menu, ShieldCheck, X } from 'lucide-react';

interface NavbarProps {
  onNavigate: (sectionId: string) => void;
  onOpenAdmin?: () => void;
  onOpenEmployerPortal?: () => void;
  loginLabel?: string;
  showEmployerButton?: boolean;
}

const NAV_LINKS = [
  { id: 'job-portal', label: 'Job Portal' },
  { id: 'program', label: 'Program' },
  { id: 'produk', label: 'Produk' },
  { id: 'master-2027', label: 'Master 2027' },
  { id: 'artikel', label: 'Blog' },
  { id: 'live-translate', label: 'Live Translate' },
  { id: 'kemitraan', label: 'Kemitraan' },
] as const;

export function Navbar({
  onNavigate,
  onOpenAdmin,
  onOpenEmployerPortal,
  loginLabel = 'Login',
  showEmployerButton = true,
}: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLinkClick = (sectionId: string) => {
    setMenuOpen(false);
    onNavigate(sectionId);
  };

  const handleAdminClick = () => {
    setMenuOpen(false);
    if (onOpenAdmin) {
      onOpenAdmin();
    } else {
      window.location.hash = 'admin';
    }
  };

  const handleEmployerClick = () => {
    setMenuOpen(false);
    if (onOpenEmployerPortal) {
      onOpenEmployerPortal();
    } else {
      window.location.hash = 'perusahaan';
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-[#083F70]/95 backdrop-blur-sm border-b border-white/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Single-line brand mark */}
        <a
          href="#beranda"
          onClick={(e) => {
            e.preventDefault();
            handleLinkClick('beranda');
          }}
          className="flex items-center shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5A600] rounded-md"
          aria-label="Beranda Karierku"
        >
          <img
            src="/assets/aistudio/Logo_Fixed_b71158ef.jpg"
            alt="Karierku"
            referrerPolicy="no-referrer"
            className="h-9 w-auto object-contain rounded-sm"
          />
        </a>

        {/* Zone 2: Concise single-line nav links */}
        <nav
          aria-label="Navigasi utama"
          className="hidden md:flex items-center gap-4 lg:gap-6 text-sm font-medium text-white/85"
        >
          {NAV_LINKS.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick(link.id);
              }}
              className="whitespace-nowrap shrink-0 py-1 border-b border-transparent hover:text-white hover:border-[#F5A600] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5A600] rounded-sm"
            >
              {link.label}
            </a>
          ))}
        </nav>

        {/* Zone 3: Primary actions */}
        <div className="flex items-center gap-3 shrink-0">
          {showEmployerButton && (
            <button
              type="button"
              onClick={handleEmployerClick}
              className="hidden xl:inline-flex items-center justify-center px-3 py-2 text-xs font-semibold text-white/90 hover:text-[#F5A600] border border-white/25 rounded-lg hover:bg-white/10 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5A600]"
            >
              Perusahaan
            </button>
          )}
          <button
            type="button"
            onClick={handleAdminClick}
            className="hidden sm:inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            <ShieldCheck className="w-4 h-4" />
            {loginLabel}
          </button>

          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            className="md:hidden inline-flex items-center justify-center w-10 h-10 text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F5A600]"
            aria-label={menuOpen ? 'Tutup menu' : 'Buka menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="md:hidden bg-[#062E54] border-t border-white/10 px-4 py-3 space-y-1">
          {NAV_LINKS.map((link) => (
            <a
              key={link.id}
              href={`#${link.id}`}
              onClick={(e) => {
                e.preventDefault();
                handleLinkClick(link.id);
              }}
              className="block px-3 py-2.5 text-sm font-medium text-white/90 hover:text-white hover:bg-white/10 rounded-lg transition-colors"
            >
              {link.label}
            </a>
          ))}
          {showEmployerButton && (
            <button
              type="button"
              onClick={handleEmployerClick}
              className="w-full mt-2 inline-flex items-center justify-center px-4 py-2.5 text-sm font-semibold text-white border border-white/25 rounded-lg hover:bg-white/10 transition-colors cursor-pointer"
            >
              Portal Perusahaan
            </button>
          )}
          <button
            type="button"
            onClick={handleAdminClick}
            className="w-full mt-2 inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] transition-colors cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            {loginLabel}
          </button>
        </div>
      )}
    </header>
  );
}
