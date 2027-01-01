import { useEffect, useRef, useState } from 'react';
import JSZip from 'jszip';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import {
  AlertCircle,
  Download,
  ExternalLink,
  FileText,
  Maximize2,
  Minimize2,
  Presentation,
  RotateCcw,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { formatFileSizeId, type CandidateResumeRecord } from '../types/karierku';
import { resolveResumeDataUrl, triggerDownloadDataUrl } from './CandidateDocsAndPrefs';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export interface PreviewTarget {
  kind: 'resume' | 'external';
  title: string;
  resume?: CandidateResumeRecord;
  ownerUid?: string;
  externalUrl?: string;
}

type DocxBlock =
  | { type: 'heading'; level: number; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'table'; rows: string[][] };

interface PptxSlide {
  number: number;
  title: string;
  lines: string[];
  tables: string[][][];
}

type ParsedPreviewState =
  | { mode: 'loading' }
  | { mode: 'pdf'; bytes: Uint8Array; dataUrl: string }
  | { mode: 'docx'; blocks: DocxBlock[]; dataUrl: string }
  | { mode: 'pptx'; slides: PptxSlide[]; dataUrl: string }
  | { mode: 'text'; text: string; isRtf: boolean; dataUrl: string }
  | { mode: 'external_iframe'; embedUrl: string; originalUrl: string }
  | { mode: 'unsupported'; reason: string; dataUrl?: string }
  | { mode: 'error'; message: string };

interface PdfCanvasViewerProps {
  bytes: Uint8Array;
  zoom: number;
  onPageCount?: (count: number) => void;
  onDownload?: () => void;
}

function PdfCanvasViewer({ bytes, zoom, onPageCount, onDownload }: PdfCanvasViewerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [pdfDoc, setPdfDoc] = useState<pdfjsLib.PDFDocumentProxy | null>(null);
  const [pageCount, setPageCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setPdfDoc(null);
    setPageCount(0);

    const task = pdfjsLib.getDocument({ data: bytes.slice() });
    task.promise
      .then((doc) => {
        if (!active) {
          return;
        }
        setPdfDoc(doc);
        setPageCount(doc.numPages);
        onPageCount?.(doc.numPages);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error
            ? `Gagal membaca PDF: ${err.message}`
            : 'Gagal membaca file PDF. Silakan gunakan tombol Unduh.',
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      void task.destroy();
    };
  }, [bytes]);

  useEffect(() => {
    if (!pdfDoc || !containerRef.current) return;
    let cancelled = false;
    const renderTasks: pdfjsLib.RenderTask[] = [];
    const container = containerRef.current;
    container.replaceChildren();
    setRendering(true);

    const renderAll = async () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const baseContainerWidth = Math.max(320, Math.min(container.clientWidth - 32, 920));

      for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum += 1) {
        if (cancelled) return;
        const page = await pdfDoc.getPage(pageNum);
        if (cancelled) return;

        const naturalViewport = page.getViewport({ scale: 1 });
        const fitScale = baseContainerWidth / naturalViewport.width;
        const displayScale = Math.max(0.4, fitScale * zoom);
        const viewport = page.getViewport({ scale: displayScale * dpr });

        const wrapper = document.createElement('div');
        wrapper.className = 'mx-auto bg-white shadow-md rounded-lg overflow-hidden border border-slate-200';
        wrapper.style.width = `${Math.floor(viewport.width / dpr)}px`;

        const label = document.createElement('div');
        label.className =
          'px-3 py-1 bg-slate-50 border-b border-slate-200 text-[10px] font-semibold text-slate-500 flex items-center justify-between';
        label.textContent = `Halaman ${pageNum} dari ${pdfDoc.numPages}`;

        const canvas = document.createElement('canvas');
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        canvas.style.width = `${Math.floor(viewport.width / dpr)}px`;
        canvas.style.height = `${Math.floor(viewport.height / dpr)}px`;
        canvas.style.display = 'block';

        wrapper.appendChild(label);
        wrapper.appendChild(canvas);
        container.appendChild(wrapper);

        const renderTask = page.render({ canvas, viewport });
        renderTasks.push(renderTask);
        try {
          await renderTask.promise;
        } catch (err) {
          if (cancelled) return;
          const isCancel =
            err instanceof Error && err.name === 'RenderingCancelledException';
          if (!isCancel) {
            throw err;
          }
        }
      }
    };

    void renderAll()
      .catch((err) => {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? `Gagal menampilkan halaman PDF: ${err.message}`
              : 'Gagal menampilkan halaman PDF.',
          );
        }
      })
      .finally(() => {
        if (!cancelled) setRendering(false);
      });

    return () => {
      cancelled = true;
      renderTasks.forEach((t) => {
        try {
          t.cancel();
        } catch {
          // ignore
        }
      });
    };
  }, [pdfDoc, zoom]);

  if (error) {
    return (
      <div className="h-full flex items-center justify-center p-6">
        <div className="max-w-md bg-white border border-red-200 rounded-2xl p-6 text-center space-y-3 shadow-sm">
          <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
          <p className="text-sm font-bold text-slate-900">Tidak Dapat Merender PDF</p>
          <p className="text-xs text-slate-600 leading-relaxed">{error}</p>
          {onDownload && (
            <button
              type="button"
              onClick={onDownload}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Unduh PDF
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-6 space-y-4 min-h-full">
      {(loading || rendering) && (
        <div className="text-center text-[11px] font-medium text-slate-500 py-1">
          {loading
            ? 'Menyiapkan dokumen PDF...'
            : `Merender ${pageCount} halaman PDF (${Math.round(zoom * 100)}%)...`}
        </div>
      )}
      <div ref={containerRef} className="space-y-4 overflow-x-auto pb-4" />
    </div>
  );
}

function base64DataUrlToUint8Array(dataUrl: string): Uint8Array {
  const idx = dataUrl.indexOf(';base64,');
  if (idx < 0) throw new Error('Data dokumen tidak berformat base64 yang valid.');
  const raw = dataUrl.slice(idx + 8);
  const binary = atob(raw);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function getElementsByLocalName(parent: Document | Element, localName: string): Element[] {
  const out: Element[] = [];
  const all = parent.getElementsByTagName('*');
  for (let i = 0; i < all.length; i += 1) {
    if (all[i].localName === localName) {
      out.push(all[i]);
    }
  }
  return out;
}

function extractDocxParagraphText(pEl: Element): string {
  const parts: string[] = [];
  const nodes = pEl.getElementsByTagName('*');
  for (let i = 0; i < nodes.length; i += 1) {
    const node = nodes[i];
    if (node.localName === 't' && node.textContent) {
      parts.push(node.textContent);
    } else if (node.localName === 'tab') {
      parts.push('\t');
    } else if (node.localName === 'br' || node.localName === 'cr') {
      parts.push('\n');
    }
  }
  return parts.join('').replace(/\s+\n/g, '\n').trim();
}

async function parseDocxToBlocks(bytes: Uint8Array): Promise<DocxBlock[]> {
  const zip = await JSZip.loadAsync(bytes);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('Struktur file DOCX tidak lengkap (document.xml tidak ditemukan).');
  }
  const xmlText = await docFile.async('text');
  const xmlDoc = new DOMParser().parseFromString(xmlText, 'application/xml');
  const body = getElementsByLocalName(xmlDoc, 'body')[0];
  if (!body) return [];

  const blocks: DocxBlock[] = [];
  for (let i = 0; i < body.children.length; i += 1) {
    const child = body.children[i];
    if (child.localName === 'p') {
      const text = extractDocxParagraphText(child);
      if (!text) continue;
      const pStyle = getElementsByLocalName(child, 'pStyle')[0];
      const styleVal = pStyle?.getAttribute('w:val') ?? pStyle?.getAttribute('val') ?? '';
      const headingMatch = /^Heading([1-6])$/i.exec(styleVal);
      if (headingMatch) {
        blocks.push({ type: 'heading', level: Number(headingMatch[1]), text });
      } else if (/^Title$/i.test(styleVal)) {
        blocks.push({ type: 'heading', level: 1, text });
      } else {
        blocks.push({ type: 'paragraph', text });
      }
    } else if (child.localName === 'tbl') {
      const rowEls = Array.from(child.children).filter((el) => el.localName === 'tr');
      const rows = rowEls.map((tr) =>
        Array.from(tr.children)
          .filter((el) => el.localName === 'tc')
          .map((tc) =>
            Array.from(tc.children)
              .filter((el) => el.localName === 'p')
              .map(extractDocxParagraphText)
              .filter(Boolean)
              .join('\n'),
          ),
      );
      if (rows.length > 0) {
        blocks.push({ type: 'table', rows });
      }
    }
  }
  return blocks;
}

async function parsePptxToSlides(bytes: Uint8Array): Promise<PptxSlide[]> {
  const zip = await JSZip.loadAsync(bytes);
  const slidePaths = Object.keys(zip.files)
    .filter((name) => /^ppt\/slides\/slide\d+\.xml$/i.test(name))
    .sort((a, b) => {
      const na = Number(/slide(\d+)\.xml/i.exec(a)?.[1] ?? 0);
      const nb = Number(/slide(\d+)\.xml/i.exec(b)?.[1] ?? 0);
      return na - nb;
    });

  const slides: PptxSlide[] = [];
  for (const path of slidePaths) {
    const file = zip.file(path);
    if (!file) continue;
    const xmlText = await file.async('text');
    const xmlDoc = new DOMParser().parseFromString(xmlText, 'application/xml');
    const number = Number(/slide(\d+)\.xml/i.exec(path)?.[1] ?? slides.length + 1);

    const tables: string[][][] = [];
    const tblEls = getElementsByLocalName(xmlDoc, 'tbl');
    const tableElementSet = new Set<Element>(tblEls);

    for (const tbl of tblEls) {
      const rows = Array.from(tbl.children)
        .filter((el) => el.localName === 'tr')
        .map((tr) =>
          Array.from(tr.children)
            .filter((el) => el.localName === 'tc')
            .map((tc) =>
              getElementsByLocalName(tc, 't')
                .map((t) => t.textContent ?? '')
                .join('')
                .trim(),
            ),
        );
      if (rows.length > 0) tables.push(rows);
    }

    const lines: string[] = [];
    const pEls = getElementsByLocalName(xmlDoc, 'p');
    for (const p of pEls) {
      let insideTable = false;
      let parent = p.parentElement;
      while (parent) {
        if (tableElementSet.has(parent)) {
          insideTable = true;
          break;
        }
        parent = parent.parentElement;
      }
      if (insideTable) continue;
      const text = getElementsByLocalName(p, 't')
        .map((t) => t.textContent ?? '')
        .join('')
        .trim();
      if (text) lines.push(text);
    }

    slides.push({
      number,
      title: lines[0] ?? `Slide ${number}`,
      lines: lines.slice(1),
      tables,
    });
  }
  return slides;
}

function stripRtfBasic(raw: string): string {
  return raw
    .replace(/\\par[d]?/gi, '\n')
    .replace(/\\tab/gi, '\t')
    .replace(/\\'([0-9a-fA-F]{2})/g, (_, hex: string) => {
      try {
        return String.fromCharCode(parseInt(hex, 16));
      } catch {
        return '';
      }
    })
    .replace(/\{\\[^{}]*\}/g, '')
    .replace(/\\[a-zA-Z]+-?\d* ?/g, '')
    .replace(/[{}]/g, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function toEmbeddableExternalUrl(url: string): string | null {
  const clean = url.trim();
  if (!clean.startsWith('https://')) return null;
  const gdriveFileMatch = /https:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/.exec(clean);
  if (gdriveFileMatch) {
    return `https://drive.google.com/file/d/${gdriveFileMatch[1]}/preview`;
  }
  const gdriveOpenMatch = /https:\/\/drive\.google\.com\/open\?id=([a-zA-Z0-9_-]+)/.exec(clean);
  if (gdriveOpenMatch) {
    return `https://drive.google.com/file/d/${gdriveOpenMatch[1]}/preview`;
  }
  const gdocsMatch = /https:\/\/docs\.google\.com\/(document|presentation|spreadsheets)\/d\/([a-zA-Z0-9_-]+)/.exec(clean);
  if (gdocsMatch) {
    return `https://docs.google.com/${gdocsMatch[1]}/d/${gdocsMatch[2]}/preview`;
  }
  if (/\.pdf(\?.*)?$/i.test(clean)) {
    return clean;
  }
  return null;
}

interface ResumePreviewModalProps {
  target: PreviewTarget | null;
  onClose: () => void;
}

export function ResumePreviewModal({ target, onClose }: ResumePreviewModalProps) {
  const [state, setState] = useState<ParsedPreviewState>({ mode: 'loading' });
  const [isMaximized, setIsMaximized] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [pdfPages, setPdfPages] = useState(0);

  useEffect(() => {
    if (!target) return;
    setIsMaximized(false);
    setZoom(1);
    setPdfPages(0);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown, true);
    return () => window.removeEventListener('keydown', onKeyDown, true);
  }, [target, onClose]);

  useEffect(() => {
    if (!target) return;
    let active = true;
    let objectUrlToRevoke: string | null = null;

    setState({ mode: 'loading' });

    const run = async () => {
      if (target.kind === 'external' && target.externalUrl) {
        const embedUrl = toEmbeddableExternalUrl(target.externalUrl);
        if (embedUrl) {
          if (active) {
            setState({ mode: 'external_iframe', embedUrl, originalUrl: target.externalUrl });
          }
        } else if (active) {
          setState({
            mode: 'unsupported',
            reason:
              'Tautan eksternal ini tidak dapat ditampilkan langsung di dalam frame browser. Silakan buka tautan aslinya di tab baru.',
          });
        }
        return;
      }

      if (!target.resume || !target.ownerUid) {
        if (active) setState({ mode: 'error', message: 'Data dokumen tidak lengkap.' });
        return;
      }

      const cv = target.resume;
      const dataUrl = await resolveResumeDataUrl(target.ownerUid, cv);
      if (!active) return;

      const bytes = base64DataUrlToUint8Array(dataUrl);
      const lowerName = cv.fileName.toLowerCase();
      const mime = cv.mimeType.toLowerCase();

      if (mime === 'application/pdf' || lowerName.endsWith('.pdf')) {
        setState({ mode: 'pdf', bytes, dataUrl });
        return;
      }

      if (
        mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
        lowerName.endsWith('.docx')
      ) {
        const blocks = await parseDocxToBlocks(bytes);
        if (!active) return;
        setState({ mode: 'docx', blocks, dataUrl });
        return;
      }

      if (
        mime === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' ||
        lowerName.endsWith('.pptx')
      ) {
        const slides = await parsePptxToSlides(bytes);
        if (!active) return;
        setState({ mode: 'pptx', slides, dataUrl });
        return;
      }

      if (
        mime === 'text/plain' ||
        mime === 'application/rtf' ||
        mime === 'text/rtf' ||
        lowerName.endsWith('.txt') ||
        lowerName.endsWith('.rtf')
      ) {
        const rawText = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
        const isRtf = mime.includes('rtf') || lowerName.endsWith('.rtf');
        setState({
          mode: 'text',
          text: isRtf ? stripRtfBasic(rawText) : rawText,
          isRtf,
          dataUrl,
        });
        return;
      }

      if (
        mime === 'application/msword' ||
        mime === 'application/vnd.ms-powerpoint' ||
        lowerName.endsWith('.doc') ||
        lowerName.endsWith('.ppt')
      ) {
        setState({
          mode: 'unsupported',
          dataUrl,
          reason:
            'Format Office lawas (.doc / .ppt versi 97–2003) tidak dapat dirender langsung di browser. Silakan klik tombol Unduh untuk membukanya dengan Microsoft Office / LibreOffice, atau minta pelamar mengunggah format PDF, DOCX, atau PPTX.',
        });
        return;
      }

      setState({
        mode: 'unsupported',
        dataUrl,
        reason: 'Format file ini belum mendukung preview langsung. Silakan unduh untuk membukanya.',
      });
    };

    void run().catch((err) => {
      if (active) {
        setState({
          mode: 'error',
          message:
            err instanceof Error ? err.message : 'Gagal memuat preview dokumen. Silakan unduh file.',
        });
      }
    });

    return () => {
      active = false;
      if (objectUrlToRevoke) {
        URL.revokeObjectURL(objectUrlToRevoke);
      }
    };
  }, [target]);

  if (!target) return null;

  const canZoomContent =
    state.mode === 'pdf' ||
    state.mode === 'docx' ||
    state.mode === 'pptx' ||
    state.mode === 'text';

  const handleDownload = () => {
    if (target.resume && 'dataUrl' in state && state.dataUrl) {
      triggerDownloadDataUrl(state.dataUrl, target.resume.fileName, target.resume.mimeType);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-[65] flex items-center justify-center ${
        isMaximized ? 'p-0' : 'p-3 sm:p-6'
      }`}
      role="dialog"
      aria-modal="true"
      aria-label={`Preview dokumen ${target.title}`}
    >
      <div
        className="fixed inset-0 bg-slate-950/65 backdrop-blur-[1px]"
        onClick={onClose}
        aria-hidden="true"
      />

      <div
        className={`relative z-10 bg-white shadow-2xl flex flex-col overflow-hidden transition-all duration-150 ${
          isMaximized
            ? 'w-screen h-screen rounded-none'
            : 'w-full max-w-4xl h-[88vh] rounded-2xl'
        }`}
      >
        {/* Header */}
        <header className="px-4 sm:px-5 py-3 bg-[#083F70] text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-white/15 flex items-center justify-center shrink-0">
              {state.mode === 'pptx' ? (
                <Presentation className="w-4 h-4 text-[#F5A600]" />
              ) : (
                <FileText className="w-4 h-4 text-[#F5A600]" />
              )}
            </div>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-bold truncate">{target.title}</p>
              <p className="text-[10px] text-white/75 truncate">
                {target.resume
                  ? `${formatFileSizeId(target.resume.sizeBytes)}${
                      state.mode === 'pdf' && pdfPages > 0 ? ` · ${pdfPages} halaman` : ''
                    } · Mode Review Dokumen`
                  : 'Tautan Eksternal · Mode Review'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {canZoomContent && (
              <div className="flex items-center gap-1 mr-1 px-1.5 py-1 bg-white/10 rounded-lg">
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.max(0.75, Number((z - 0.15).toFixed(2))))}
                  aria-label="Perkecil teks"
                  className="p-1 text-white/85 hover:text-white hover:bg-white/10 rounded cursor-pointer"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="min-w-[40px] text-center text-[11px] font-semibold tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoom((z) => Math.min(1.75, Number((z + 0.15).toFixed(2))))}
                  aria-label="Perbesar teks"
                  className="p-1 text-white/85 hover:text-white hover:bg-white/10 rounded cursor-pointer"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  aria-label="Reset zoom dokumen"
                  title="Reset zoom"
                  className="p-1 text-white/85 hover:text-white hover:bg-white/10 rounded cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
              </div>
            )}

            {target.resume && 'dataUrl' in state && state.dataUrl && (
              <button
                type="button"
                onClick={handleDownload}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#062E54] bg-[#F5A600] hover:bg-[#FFB71A] rounded-lg cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Unduh</span>
              </button>
            )}

            {target.externalUrl && target.externalUrl.startsWith('https://') && (
              <a
                href={target.externalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-[#062E54] bg-[#F5A600] hover:bg-[#FFB71A] rounded-lg"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Buka Asli</span>
              </a>
            )}

            <button
              type="button"
              onClick={() => setIsMaximized((m) => !m)}
              title={isMaximized ? 'Perkecil (Popup)' : 'Perbesar (Layar Penuh)'}
              aria-label={isMaximized ? 'Perkecil jendela preview' : 'Perbesar jendela preview'}
              className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer"
            >
              {isMaximized ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup preview dokumen"
              className="p-2 text-white/80 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Body */}
        <div className="flex-1 overflow-auto bg-slate-100">
          {state.mode === 'loading' && (
            <div className="h-full flex items-center justify-center p-6 text-xs text-slate-600">
              Memuat preview dokumen...
            </div>
          )}

          {state.mode === 'pdf' && (
            <PdfCanvasViewer
              bytes={state.bytes}
              zoom={zoom}
              onPageCount={setPdfPages}
              onDownload={handleDownload}
            />
          )}

          {state.mode === 'external_iframe' && (
            <iframe
              src={state.embedUrl}
              title={`Preview Tautan ${target.title}`}
              className="w-full h-full border-0 bg-white"
              sandbox="allow-scripts allow-same-origin allow-popups"
            />
          )}

          {state.mode === 'docx' && (
            <div className="p-4 sm:p-8 flex justify-center">
              <article
                className="w-full max-w-3xl bg-white border border-slate-200 rounded-xl shadow-sm p-6 sm:p-10 space-y-3 text-slate-800 origin-top"
                style={{ fontSize: `${Math.round(zoom * 14)}px`, lineHeight: 1.65 }}
              >
                {state.blocks.length === 0 ? (
                  <p className="text-sm text-slate-500 italic">
                    Tidak ada teks yang dapat diekstrak dari dokumen Word ini. Silakan klik Unduh
                    untuk membuka tampilan aslinya.
                  </p>
                ) : (
                  state.blocks.map((block, idx) => {
                    if (block.type === 'heading') {
                      const cls =
                        block.level <= 1
                          ? 'text-[1.45em] font-bold text-[#083F70] pt-2 pb-1 border-b border-slate-200'
                          : block.level === 2
                            ? 'text-[1.2em] font-bold text-slate-900 pt-2'
                            : 'text-[1.05em] font-bold text-slate-900 pt-1';
                      return (
                        <h3 key={idx} className={cls}>
                          {block.text}
                        </h3>
                      );
                    }
                    if (block.type === 'table') {
                      return (
                        <div key={idx} className="overflow-x-auto py-1">
                          <table className="w-full border-collapse text-[0.92em]">
                            <tbody>
                              {block.rows.map((row, rIdx) => (
                                <tr key={rIdx} className={rIdx === 0 ? 'bg-slate-50 font-semibold' : ''}>
                                  {row.map((cell, cIdx) => (
                                    <td
                                      key={cIdx}
                                      className="border border-slate-300 px-3 py-1.5 align-top whitespace-pre-line"
                                    >
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      );
                    }
                    return (
                      <p key={idx} className="whitespace-pre-line">
                        {block.text}
                      </p>
                    );
                  })
                )}
              </article>
            </div>
          )}

          {state.mode === 'pptx' && (
            <div className="p-4 sm:p-6 space-y-5 max-w-4xl mx-auto">
              {state.slides.length === 0 ? (
                <div className="p-8 bg-white rounded-xl border border-slate-200 text-center text-sm text-slate-500">
                  Tidak ada teks slide yang ditemukan pada presentasi ini. Silakan unduh file untuk
                  melihat tampilan visual penuh.
                </div>
              ) : (
                state.slides.map((slide) => (
                  <section
                    key={slide.number}
                    className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden"
                    style={{ fontSize: `${Math.round(zoom * 14)}px` }}
                  >
                    <div className="px-5 py-2.5 bg-[#083F70]/5 border-b border-slate-200 flex items-center justify-between">
                      <span className="text-[11px] font-bold text-[#083F70] uppercase tracking-wide">
                        Slide {slide.number}
                      </span>
                      <span className="text-[10px] text-slate-500">
                        {state.slides.length} slide
                      </span>
                    </div>
                    <div className="p-5 sm:p-7 space-y-3">
                      <h3 className="text-[1.25em] font-bold text-slate-900 leading-snug">
                        {slide.title}
                      </h3>
                      {slide.lines.length > 0 && (
                        <ul className="space-y-1.5 list-disc pl-5 text-slate-700 leading-relaxed">
                          {slide.lines.map((line, i) => (
                            <li key={i}>{line}</li>
                          ))}
                        </ul>
                      )}
                      {slide.tables.map((tbl, tIdx) => (
                        <div key={tIdx} className="overflow-x-auto pt-1">
                          <table className="w-full border-collapse text-[0.9em]">
                            <tbody>
                              {tbl.map((row, rIdx) => (
                                <tr key={rIdx} className={rIdx === 0 ? 'bg-slate-50 font-semibold' : ''}>
                                  {row.map((cell, cIdx) => (
                                    <td key={cIdx} className="border border-slate-300 px-3 py-1.5">
                                      {cell}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ))}
                    </div>
                  </section>
                ))
              )}
            </div>
          )}

          {state.mode === 'text' && (
            <div className="p-4 sm:p-8 flex justify-center">
              <pre
                className="w-full max-w-3xl bg-white border border-slate-200 rounded-xl shadow-sm p-6 sm:p-8 text-slate-800 whitespace-pre-wrap font-sans leading-relaxed"
                style={{ fontSize: `${Math.round(zoom * 14)}px` }}
              >
                {state.text || '(Dokumen kosong)'}
              </pre>
            </div>
          )}

          {state.mode === 'unsupported' && (
            <div className="h-full flex items-center justify-center p-6">
              <div className="max-w-md bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-4 shadow-sm">
                <AlertCircle className="w-9 h-9 text-amber-600 mx-auto" />
                <div className="space-y-1.5">
                  <p className="text-sm font-bold text-slate-900">Preview Langsung Belum Tersedia</p>
                  <p className="text-xs text-slate-600 leading-relaxed">{state.reason}</p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {state.dataUrl && target.resume && (
                    <button
                      type="button"
                      onClick={handleDownload}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      Unduh File
                    </button>
                  )}
                  {target.externalUrl && target.externalUrl.startsWith('https://') && (
                    <a
                      href={target.externalUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54]"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      Buka Tautan Asli
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}

          {state.mode === 'error' && (
            <div className="h-full flex items-center justify-center p-6">
              <div className="max-w-md bg-red-50 border border-red-200 rounded-2xl p-6 text-center space-y-2">
                <AlertCircle className="w-8 h-8 text-red-600 mx-auto" />
                <p className="text-sm font-bold text-red-900">Gagal Membuka Preview</p>
                <p className="text-xs text-red-700 leading-relaxed">{state.message}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
