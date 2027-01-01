import { useEffect, useRef, useState } from 'react';
import { RotateCcw, X, ZoomIn, ZoomOut } from 'lucide-react';
import { getInitials } from '../types/karierku';

interface CandidateAvatarHoverZoomProps {
  photoUrl: string;
  fullName: string;
  onOpenLightbox: () => void;
}

export function CandidateAvatarHoverZoom({
  photoUrl,
  fullName,
  onOpenLightbox,
}: CandidateAvatarHoverZoomProps) {
  const [hovered, setHovered] = useState(false);
  const [origin, setOrigin] = useState<{ x: number; y: number }>({ x: 50, y: 50 });

  const handleMouseMove = (e: React.MouseEvent<HTMLButtonElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(0, Math.min(100, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(0, Math.min(100, ((e.clientY - rect.top) / rect.height) * 100));
    setOrigin({ x, y });
  };

  if (!photoUrl) {
    return (
      <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#062E54] text-white text-xl font-bold flex items-center justify-center border-2 border-white/80 shadow-sm shrink-0">
        <span>{getInitials(fullName)}</span>
      </div>
    );
  }

  return (
    <div className="relative shrink-0">
      <button
        type="button"
        onClick={onOpenLightbox}
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onMouseMove={handleMouseMove}
        title="Arahkan kursor untuk zoom otomatis, atau klik untuk perbesar foto"
        aria-label={`Perbesar foto profil ${fullName}`}
        className="group relative block w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#062E54] border-2 border-white/85 shadow-sm overflow-hidden cursor-zoom-in focus:outline-none focus-visible:ring-2 focus-visible:ring-[#F5A600]"
      >
        <img
          src={photoUrl}
          alt={fullName}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover transition-transform duration-150 ease-out group-hover:scale-150"
          style={hovered ? { transformOrigin: `${origin.x}% ${origin.y}%` } : undefined}
        />
        <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-slate-950/65 text-white text-[9px] font-semibold py-0.5 flex items-center justify-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
          <ZoomIn className="w-2.5 h-2.5" />
          Zoom
        </span>
      </button>

      {/* Product-photo style auto-zoom loupe card shown on hover (desktop) */}
      {hovered && (
        <div
          aria-hidden="true"
          className="hidden sm:block pointer-events-none fixed sm:absolute left-0 sm:left-full top-full sm:top-0 mt-2 sm:mt-0 sm:ml-3 z-50 w-60 h-60 rounded-2xl bg-slate-950 border-2 border-white shadow-2xl overflow-hidden"
        >
          <img
            src={photoUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover"
            style={{
              transform: 'scale(2.4)',
              transformOrigin: `${origin.x}% ${origin.y}%`,
            }}
          />
          <div className="absolute inset-x-0 bottom-0 px-2.5 py-1.5 bg-gradient-to-t from-slate-950/85 via-slate-950/45 to-transparent text-[10px] font-semibold text-white flex items-center justify-between">
            <span>Auto-zoom 2,4×</span>
            <span className="text-[#F5A600]">Klik untuk mode penuh</span>
          </div>
        </div>
      )}
    </div>
  );
}

interface CandidatePhotoLightboxProps {
  open: boolean;
  photoUrl: string;
  fullName: string;
  onClose: () => void;
}

export function CandidatePhotoLightbox({
  open,
  photoUrl,
  fullName,
  onClose,
}: CandidatePhotoLightboxProps) {
  const [scale, setScale] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);
  const [isDragging, setIsDragging] = useState(false);

  useEffect(() => {
    if (!open) return;
    setScale(1);
    setOffset({ x: 0, y: 0 });
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === '+' || e.key === '=') {
        setScale((s) => Math.min(4, Number((s + 0.25).toFixed(2))));
      } else if (e.key === '-') {
        setScale((s) => {
          const next = Math.max(1, Number((s - 0.25).toFixed(2)));
          if (next === 1) setOffset({ x: 0, y: 0 });
          return next;
        });
      } else if (e.key === '0') {
        setScale(1);
        setOffset({ x: 0, y: 0 });
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [open, onClose]);

  if (!open || !photoUrl) return null;

  const zoomIn = () => setScale((s) => Math.min(4, Number((s + 0.25).toFixed(2))));
  const zoomOut = () =>
    setScale((s) => {
      const next = Math.max(1, Number((s - 0.25).toFixed(2)));
      if (next === 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  const resetZoom = () => {
    setScale(1);
    setOffset({ x: 0, y: 0 });
  };

  const handleWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    e.preventDefault();
    const delta = e.deltaY < 0 ? 0.2 : -0.2;
    setScale((s) => {
      const next = Math.max(1, Math.min(4, Number((s + delta).toFixed(2))));
      if (next === 1) setOffset({ x: 0, y: 0 });
      return next;
    });
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (scale <= 1) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setIsDragging(true);
    dragStartRef.current = { x: e.clientX, y: e.clientY, origX: offset.x, origY: offset.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragStartRef.current || scale <= 1) return;
    setOffset({
      x: dragStartRef.current.origX + (e.clientX - dragStartRef.current.x),
      y: dragStartRef.current.origY + (e.clientY - dragStartRef.current.y),
    });
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    dragStartRef.current = null;
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex flex-col bg-slate-950/92 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label={`Zoom foto profil ${fullName}`}
    >
      {/* Top Toolbar */}
      <div className="px-4 sm:px-6 py-3 bg-slate-900/90 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
        <div className="min-w-0">
          <p className="text-sm font-bold text-white truncate">{fullName}</p>
          <p className="text-[11px] text-slate-300">
            Scroll mouse atau gunakan tombol +/- untuk zoom detail · Geser foto saat diperbesar
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={zoomOut}
            disabled={scale <= 1}
            aria-label="Perkecil foto"
            className="p-2 text-white bg-white/10 hover:bg-white/20 disabled:opacity-40 rounded-lg cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <span className="min-w-[52px] text-center text-xs font-bold text-white tabular-nums">
            {Math.round(scale * 100)}%
          </span>
          <button
            type="button"
            onClick={zoomIn}
            disabled={scale >= 4}
            aria-label="Perbesar foto"
            className="p-2 text-white bg-white/10 hover:bg-white/20 disabled:opacity-40 rounded-lg cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={resetZoom}
            aria-label="Reset zoom foto"
            title="Reset zoom (100%)"
            className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 rounded-lg cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup tampilan foto"
            className="ml-1 p-2 text-white/80 hover:text-white hover:bg-white/15 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* Interactive Zoom Canvas */}
      <div
        onWheel={handleWheel}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className={`flex-1 flex items-center justify-center overflow-hidden p-4 select-none ${
          scale > 1 ? (isDragging ? 'cursor-grabbing' : 'cursor-grab') : 'cursor-zoom-in'
        }`}
      >
        <img
          src={photoUrl}
          alt={fullName}
          referrerPolicy="no-referrer"
          draggable={false}
          onDoubleClick={() => {
            if (scale > 1) resetZoom();
            else setScale(2.5);
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (scale === 1) setScale(2);
          }}
          style={{
            transform: `translate(${offset.x}px, ${offset.y}px) scale(${scale})`,
            transition: isDragging ? 'none' : 'transform 160ms ease-out',
          }}
          className="max-w-[90vw] max-h-[82vh] rounded-2xl shadow-2xl object-contain"
        />
      </div>
    </div>
  );
}
