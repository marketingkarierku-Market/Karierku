import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import {
  BellRing,
  BookOpen,
  CheckCheck,
  CheckCircle2,
  Edit3,
  ExternalLink,
  FilePlus2,
  Loader2,
  MessageCircle,
  Plus,
  RefreshCw,
  Rss,
  Trash2,
  X,
} from 'lucide-react';
import {
  ARTICLE_CATEGORIES,
  formatJobDeadlineId,
  slugifyTitle,
  validateCareerArticleInput,
  type ArticleCategory,
  type CareerArticleFormInput,
  type CareerArticleRecord,
} from '../types/karierku';

const DAILY_DRAFT_TARGET = 2;
const CONFIRM_WA_NUMBER = '6281235804004';
const CONFIRM_WA_DISPLAY = '+62 812-3580-4004';
const AUTO_BLOG_ENABLED_KEY = 'karierku_autoblog_enabled_v2';
const AUTO_BLOG_LAST_RUN_KEY = 'karierku_autoblog_last_run_v2';

type SourceMode = 'rss' | 'search';

interface RssNewsItem {
  title: string;
  link: string;
  sourceName: string;
  pubDate: string;
  publishedDate: string;
  topicHint: string;
  suggestedCategory: ArticleCategory;
}

interface AdminBlogTabProps {
  articles: CareerArticleRecord[];
  isLoading: boolean;
  canWrite: boolean;
  onSaveArticle: (data: CareerArticleFormInput, existingId?: string) => Promise<void>;
  onTogglePublish: (article: CareerArticleRecord) => Promise<void>;
  onDeleteArticle: (id: string) => Promise<void>;
  onNotify?: (msg: string) => void;
  appUrl?: string;
}

interface GeneratedDraftResponse {
  articles?: Array<CareerArticleFormInput & { sources?: Array<{ title?: string; url: string }> }>;
  rssItems?: RssNewsItem[];
  code?: string;
  error?: string;
  dateIso?: string;
}

function getTodayWibIso(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function extractFirstSourceUrl(content: string): string {
  const idx = content.indexOf('Sumber Referensi:');
  const haystack = idx >= 0 ? content.slice(idx) : content;
  const match = haystack.match(/https:\/\/[^\s)]+/);
  return match ? match[0] : '';
}

function buildWaConfirmUrl(drafts: CareerArticleRecord[], baseUrl: string): string {
  const cleanBase = baseUrl.trim().replace(/\/+$/, '');
  const adminLink = cleanBase ? `${cleanBase}/#admin` : '';
  const header =
    drafts.length === 1
      ? 'Konfirmasi Draft Artikel Karierku (Menunggu Approve Tayang):'
      : `Konfirmasi ${drafts.length} Draft Artikel Karierku (Menunggu Approve Tayang):`;

  const lines = drafts.slice(0, 8).map((draft, index) => {
    const src = extractFirstSourceUrl(draft.content);
    const parts = [
      `${index + 1}. ${draft.title}`,
      `   Kategori: ${draft.category} | Tanggal: ${formatJobDeadlineId(draft.publishedDate)}`,
    ];
    if (src) parts.push(`   Sumber: ${src}`);
    return parts.join('\n');
  });

  if (drafts.length > 8) {
    lines.push(`...dan ${drafts.length - 8} draft lainnya.`);
  }

  const footer = adminLink
    ? `\nMohon tinjau & klik "Approve & Tayang" di Admin CMS:\n${adminLink}`
    : '\nMohon tinjau & klik "Approve & Tayang" di menu Blog & Artikel Admin CMS.';

  const message = `${header}\n\n${lines.join('\n\n')}\n${footer}`;
  return `https://wa.me/${CONFIRM_WA_NUMBER}?text=${encodeURIComponent(message)}`;
}

function buildDraftFromRssItem(item: RssNewsItem, todayIso: string): CareerArticleFormInput {
  const dateCompact = todayIso.replace(/-/g, '');
  const slug = `${slugifyTitle(item.title).slice(0, 110)}-${dateCompact}`.slice(0, 150);
  const title = item.title.slice(0, 155);
  const excerpt = `Sorotan terbaru dari ${item.sourceName}: ${item.title}. Simak poin penting dan relevansinya bagi perkembangan karier serta dunia kerja Anda.`.slice(
    0,
    315,
  );
  const content = [
    `Perkembangan terbaru seputar ${item.topicHint.toLowerCase()} kembali menjadi perhatian para pencari kerja dan praktisi SDM. Berdasarkan laporan ${item.sourceName} yang dipublikasikan pada ${formatJobDeadlineId(item.publishedDate)}, topik "${item.title}" memberikan gambaran penting mengenai dinamika dunia kerja saat ini.`,
    `Bagi profesional dan pejuang karier, mengikuti kabar industri dari sumber resmi membantu Anda memetakan kebutuhan kompetensi terbaru, memperbarui CV agar relevan dengan standar perusahaan, serta mempersiapkan strategi wawancara yang lebih matang.`,
    `Sebelum artikel ini ditayangkan ke halaman publik, tim Redaksi Karierku dapat menambahkan sudut pandang, tips praktis, atau informasi program pelatihan & sertifikasi HR yang berkaitan dengan topik ini melalui tombol Ubah.`,
    `Sumber Referensi:\n- ${item.sourceName}: ${item.link}`,
  ].join('\n\n');

  return {
    title,
    slug: slug.length >= 2 ? slug : `artikel-rss-${dateCompact}`,
    category: item.suggestedCategory,
    excerpt,
    content: content.slice(0, 11900),
    author: 'Redaksi Karierku (Auto-Draft RSS)',
    coverImageUrl: '',
    publishedDate: todayIso,
    isPublished: false,
  };
}

function makeDefaultArticle(): CareerArticleFormInput {
  return {
    title: '',
    slug: '',
    category: 'Tips Karier',
    excerpt: '',
    content: '',
    author: 'Karierku Team',
    coverImageUrl: '',
    publishedDate: getTodayWibIso(),
    isPublished: false,
  };
}

export function AdminBlogTab({
  articles,
  isLoading,
  canWrite,
  onSaveArticle,
  onTogglePublish,
  onDeleteArticle,
  onNotify,
  appUrl = '',
}: AdminBlogTabProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ArticleCategory | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'draft' | 'published'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<CareerArticleFormInput>(makeDefaultArticle);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Auto-draft & Free RSS state
  const [sourceMode, setSourceMode] = useState<SourceMode>('rss');
  const [autoEnabled, setAutoEnabled] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem(AUTO_BLOG_ENABLED_KEY);
      return saved === 'true';
    } catch {
      return false;
    }
  });
  const [isGenerating, setIsGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [genSuccess, setGenSuccess] = useState<string | null>(null);
  const [lastCreatedDrafts, setLastCreatedDrafts] = useState<CareerArticleRecord[]>([]);
  const [approvingAll, setApprovingAll] = useState(false);
  const [approvingId, setApprovingId] = useState<string | null>(null);

  // Free RSS headlines state (0 API quota)
  const [rssItems, setRssItems] = useState<RssNewsItem[]>([]);
  const [rssLoading, setRssLoading] = useState(false);
  const [rssError, setRssError] = useState<string | null>(null);
  const [savingRssLink, setSavingRssLink] = useState<string | null>(null);
  const [showRssList, setShowRssList] = useState(true);
  const autoCheckDoneRef = useRef(false);
  const rssInitialFetchRef = useRef(false);

  const todayIso = getTodayWibIso();
  const effectiveBaseUrl = useMemo(() => {
    if (appUrl && appUrl.startsWith('https://')) return appUrl;
    if (typeof window !== 'undefined' && window.location.origin.startsWith('http')) {
      return window.location.origin;
    }
    return '';
  }, [appUrl]);

  const todayArticles = useMemo(
    () => articles.filter((a) => a.publishedDate === todayIso),
    [articles, todayIso],
  );
  const remainingToday = Math.max(0, DAILY_DRAFT_TARGET - todayArticles.length);

  const pendingDrafts = useMemo(
    () =>
      articles
        .filter((a) => !a.isPublished)
        .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate)),
    [articles],
  );

  const existingTitleSet = useMemo(
    () => new Set(articles.map((a) => a.title.trim().toLowerCase())),
    [articles],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return articles.filter((a) => {
      if (categoryFilter !== 'all' && a.category !== categoryFilter) return false;
      if (statusFilter === 'draft' && a.isPublished) return false;
      if (statusFilter === 'published' && !a.isPublished) return false;
      if (!q) return true;
      return (
        a.title.toLowerCase().includes(q) ||
        a.excerpt.toLowerCase().includes(q) ||
        a.author.toLowerCase().includes(q)
      );
    });
  }, [articles, search, categoryFilter, statusFilter]);

  const handleToggleAutoEnabled = (checked: boolean) => {
    setAutoEnabled(checked);
    try {
      window.localStorage.setItem(AUTO_BLOG_ENABLED_KEY, String(checked));
    } catch {
      // ignore storage errors
    }
  };

  const loadRssPreview = useCallback(async () => {
    setRssLoading(true);
    setRssError(null);
    try {
      const res = await fetch('/api/blog/rss-preview');
      const data = (await res.json().catch(() => ({}))) as {
        items?: RssNewsItem[];
        error?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memuat daftar berita RSS.');
      }
      setRssItems(Array.isArray(data.items) ? data.items : []);
    } catch (error) {
      setRssError(
        error instanceof Error ? error.message : 'Gagal mengambil daftar berita RSS gratis.',
      );
    } finally {
      setRssLoading(false);
    }
  }, []);

  // Muat berita RSS gratis secara otomatis saat tab dibuka (0 kuota Gemini API)
  useEffect(() => {
    if (rssInitialFetchRef.current) return;
    rssInitialFetchRef.current = true;
    void loadRssPreview();
  }, [loadRssPreview]);

  const handleSaveRssAsDraft = async (item: RssNewsItem) => {
    if (!canWrite || savingRssLink) return;
    setSavingRssLink(item.link);
    setGenError(null);
    try {
      const draftPayload = buildDraftFromRssItem(item, todayIso);
      const err = validateCareerArticleInput(draftPayload);
      if (err) {
        throw new Error(err);
      }
      await onSaveArticle(draftPayload);
      const record: CareerArticleRecord = { id: draftPayload.slug, ...draftPayload };
      setLastCreatedDrafts((prev) => [record, ...prev.slice(0, 4)]);
      const msg = `Draft dari RSS "${item.sourceName}" berhasil disimpan (0 kuota API).`;
      setGenSuccess(msg);
      onNotify?.(msg);
    } catch (error) {
      setGenError(
        error instanceof Error ? error.message : 'Gagal menyimpan berita RSS ke Draft.',
      );
    } finally {
      setSavingRssLink(null);
    }
  };

  const generateDrafts = useCallback(
    async (requestedCount: number, isAutoTrigger = false) => {
      if (!canWrite || isGenerating) return;
      const count = Math.min(DAILY_DRAFT_TARGET, Math.max(1, requestedCount));
      setIsGenerating(true);
      setGenError(null);
      setGenSuccess(null);

      try {
        const res = await fetch('/api/blog/generate-daily', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            count,
            sourceMode,
            existingTitles: articles.slice(0, 40).map((a) => a.title),
          }),
        });

        const data = (await res.json().catch(() => ({}))) as GeneratedDraftResponse;
        if (Array.isArray(data.rssItems) && data.rssItems.length > 0) {
          setRssItems(data.rssItems);
          setShowRssList(true);
        }

        if (!res.ok) {
          throw new Error(data.error || `Gagal membuat draft otomatis (HTTP ${res.status}).`);
        }

        const items = Array.isArray(data.articles) ? data.articles : [];
        if (items.length === 0) {
          throw new Error('Tidak ada draft artikel yang diterima dari server.');
        }

        const createdRecords: CareerArticleRecord[] = [];
        for (const item of items) {
          const cleanPayload: CareerArticleFormInput = {
            title: String(item.title ?? '').trim(),
            slug: (
              String(item.slug ?? '').trim() || slugifyTitle(String(item.title ?? ''))
            ).toLowerCase(),
            category: ARTICLE_CATEGORIES.includes(item.category) ? item.category : 'Dunia Kerja',
            excerpt: String(item.excerpt ?? '').trim(),
            content: String(item.content ?? '').trim(),
            author: String(item.author ?? 'Redaksi Karierku (Auto-Draft RSS)').trim(),
            coverImageUrl: '',
            publishedDate: item.publishedDate || todayIso,
            // Selalu masuk ke Draft terlebih dahulu untuk tinjauan & approval admin
            isPublished: false,
          };

          const validationErr = validateCareerArticleInput(cleanPayload);
          if (validationErr) continue;

          await onSaveArticle(cleanPayload);
          createdRecords.push({
            id: cleanPayload.slug,
            ...cleanPayload,
          });
        }

        if (createdRecords.length === 0) {
          throw new Error('Semua draft gagal lolos validasi format artikel.');
        }

        try {
          window.localStorage.setItem(AUTO_BLOG_LAST_RUN_KEY, todayIso);
        } catch {
          // ignore storage errors
        }

        setLastCreatedDrafts(createdRecords);
        const msg = isAutoTrigger
          ? `Auto-Draft harian selesai: ${createdRecords.length} artikel baru masuk ke Draft menunggu Approve & Tayang.`
          : `${createdRecords.length} artikel baru berhasil dirangkum sebagai Draft & siap dikonfirmasi via WA.`;
        setGenSuccess(msg);
        onNotify?.(msg);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Gagal membuat draft artikel harian.';
        setGenError(message);
        if (isAutoTrigger) {
          try {
            window.localStorage.setItem(AUTO_BLOG_LAST_RUN_KEY, todayIso);
          } catch {
            // ignore storage errors
          }
        }
      } finally {
        setIsGenerating(false);
      }
    },
    [articles, canWrite, isGenerating, onNotify, onSaveArticle, sourceMode, todayIso],
  );

  // Opsional: otomatis rangkum AI 1x/hari saat toggle diaktifkan
  useEffect(() => {
    if (autoCheckDoneRef.current || isLoading || !canWrite || !autoEnabled) return;
    autoCheckDoneRef.current = true;

    let lastRun = '';
    try {
      lastRun = window.localStorage.getItem(AUTO_BLOG_LAST_RUN_KEY) ?? '';
    } catch {
      lastRun = '';
    }

    if (lastRun !== todayIso && remainingToday > 0) {
      void generateDrafts(remainingToday, true);
    }
  }, [autoEnabled, canWrite, generateDrafts, isLoading, remainingToday, todayIso]);

  const handleApproveAllDrafts = async () => {
    if (!canWrite || pendingDrafts.length === 0 || approvingAll) return;
    setApprovingAll(true);
    try {
      for (const draft of pendingDrafts) {
        await onTogglePublish(draft);
      }
      setLastCreatedDrafts([]);
      onNotify?.(`${pendingDrafts.length} draft artikel berhasil di-approve & tayang ke website.`);
    } finally {
      setApprovingAll(false);
    }
  };

  const handleApproveSingle = async (article: CareerArticleRecord) => {
    if (!canWrite || approvingId) return;
    setApprovingId(article.id);
    try {
      await onTogglePublish(article);
      if (!article.isPublished) {
        setLastCreatedDrafts((prev) => prev.filter((d) => d.slug !== article.slug));
      }
    } finally {
      setApprovingId(null);
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setForm(makeDefaultArticle());
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (article: CareerArticleRecord) => {
    setEditingId(article.id);
    setForm({
      title: article.title,
      slug: article.slug,
      category: article.category,
      excerpt: article.excerpt,
      content: article.content,
      author: article.author,
      coverImageUrl: article.coverImageUrl,
      publishedDate: article.publishedDate,
      isPublished: article.isPublished,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned: CareerArticleFormInput = {
      ...form,
      title: form.title.trim(),
      slug: (form.slug.trim() || slugifyTitle(form.title)).toLowerCase(),
      excerpt: form.excerpt.trim(),
      content: form.content.trim(),
      author: form.author.trim(),
      coverImageUrl: form.coverImageUrl.trim(),
    };
    const err = validateCareerArticleInput(cleaned);
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      await onSaveArticle(cleaned, editingId ?? undefined);
      setModalOpen(false);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Gagal menyimpan artikel.');
    } finally {
      setSaving(false);
    }
  };

  const waBulkConfirmUrl = useMemo(
    () =>
      buildWaConfirmUrl(
        pendingDrafts.length > 0 ? pendingDrafts : lastCreatedDrafts,
        effectiveBaseUrl,
      ),
    [effectiveBaseUrl, lastCreatedDrafts, pendingDrafts],
  );

  const progressPct = Math.min(100, Math.round((todayArticles.length / DAILY_DRAFT_TARGET) * 100));

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Blog &amp; Artikel Karier
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Ambil berita karier terbaru via <strong className="text-slate-800">RSS Gratis</strong>{' '}
            (hemat kuota) dan kurasi Draft sebelum tayang di website publik.
          </p>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Buat Artikel Manual
          </button>
        )}
      </div>

      {/* Notifikasi Sistem: Draft Menunggu Approve & Tayang */}
      {pendingDrafts.length > 0 && (
        <div
          role="status"
          className="bg-amber-50 border border-amber-300 rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#F5A600]/20 text-[#8A5B00] flex items-center justify-center shrink-0 mt-0.5">
              <BellRing className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-1">
              <p className="text-sm font-bold text-slate-900">
                {pendingDrafts.length} Draft Artikel Menunggu Konfirmasi &amp; Approve Tayang
              </p>
              <p className="text-xs text-slate-700 leading-relaxed">
                Seluruh artikel otomatis masuk ke status <strong>Draft</strong> terlebih dahulu agar
                Anda dapat memeriksa isi &amp; sumber referensi sebelum tayang ke publik.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <a
              href={waBulkConfirmUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#15803D] rounded-lg hover:bg-[#166534] transition-colors whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Konfirmasi WA ({CONFIRM_WA_DISPLAY})
            </a>
            {canWrite && (
              <button
                type="button"
                disabled={approvingAll}
                onClick={() => void handleApproveAllDrafts()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#062E54] bg-[#F5A600] rounded-lg hover:bg-[#FFB71A] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {approvingAll ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCheck className="w-3.5 h-3.5" />
                )}
                {approvingAll
                  ? 'Menayangkan...'
                  : `Approve & Tayang Semua (${pendingDrafts.length})`}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Panel Auto-Draft Harian (RSS Gratis Hemat Kuota) */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Sumber &amp; Auto-Draft Harian (Target {DAILY_DRAFT_TARGET} Artikel/Hari)
              </h3>
              <span className="text-xs font-semibold text-[#083F70] tabular-nums">
                {todayArticles.length} / {DAILY_DRAFT_TARGET} hari ini
              </span>
            </div>
            <p className="text-xs text-slate-600 leading-relaxed">
              Mode default <strong>RSS Gratis (Hemat Kuota)</strong> mengambil berita langsung dari
              feed karier, HR &amp; lowongan kerja Indonesia tanpa memakai kuota Google Search
              Grounding.
            </p>
            <div className="w-full max-w-xs h-1.5 bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full transition-all duration-300 ${
                  todayArticles.length >= DAILY_DRAFT_TARGET ? 'bg-emerald-600' : 'bg-[#083F70]'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>

          {canWrite && (
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <select
                aria-label="Pilih mode sumber artikel"
                value={sourceMode}
                onChange={(e) => setSourceMode(e.target.value as SourceMode)}
                className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg text-slate-800"
              >
                <option value="rss">RSS Gratis (Hemat Kuota)</option>
                <option value="search">Google Search Live (Billing)</option>
              </select>

              <button
                type="button"
                disabled={isGenerating}
                onClick={() => void generateDrafts(remainingToday > 0 ? remainingToday : 1, false)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                {isGenerating ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" />
                )}
                {isGenerating
                  ? 'Merangkum Draft...'
                  : remainingToday > 0
                    ? `Rangkum ${remainingToday} Draft (${sourceMode === 'rss' ? 'RSS' : 'Search'})`
                    : `Tambah 1 Draft (${sourceMode === 'rss' ? 'RSS' : 'Search'})`}
              </button>
            </div>
          )}
        </div>

        {canWrite && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={autoEnabled}
                onChange={(e) => handleToggleAutoEnabled(e.target.checked)}
                className="rounded border-slate-300"
              />
              Otomatis rangkum via AI saat tab dibuka (1x/hari bila kuota tersedia)
            </label>
            <button
              type="button"
              onClick={() => setShowRssList((v) => !v)}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#083F70] hover:underline cursor-pointer"
            >
              <Rss className="w-3.5 h-3.5" />
              {showRssList ? 'Sembunyikan Daftar Berita RSS' : 'Lihat Daftar Berita RSS Gratis'}
            </button>
          </div>
        )}

        {genError && (
          <div className="p-3 bg-amber-50 border border-amber-300 rounded-lg text-xs text-amber-900 leading-relaxed">
            {genError}
          </div>
        )}

        {genSuccess && (
          <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-emerald-800">
            <span>{genSuccess}</span>
            <a
              href={waBulkConfirmUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 font-semibold text-[#15803D] underline whitespace-nowrap"
            >
              <MessageCircle className="w-3.5 h-3.5" />
              Kirim Konfirmasi ke WA
            </a>
          </div>
        )}

        {/* Daftar Berita RSS Gratis (100% tanpa kuota API) */}
        {showRssList && (
          <div className="border-t border-slate-100 pt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-900">
                <Rss className="w-3.5 h-3.5 text-[#083F70]" />
                Berita Karier &amp; Lowongan Kerja Terbaru (Gratis — 0 Kuota API)
              </div>
              <button
                type="button"
                disabled={rssLoading}
                onClick={() => void loadRssPreview()}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#083F70] hover:underline disabled:opacity-60 cursor-pointer"
              >
                <RefreshCw className={`w-3 h-3 ${rssLoading ? 'animate-spin' : ''}`} />
                Muat Ulang RSS
              </button>
            </div>

            {rssError && (
              <p className="text-xs text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                {rssError}
              </p>
            )}

            {rssLoading && rssItems.length === 0 ? (
              <p className="text-xs text-slate-500 py-3">Memuat berita terbaru dari RSS...</p>
            ) : rssItems.length === 0 ? (
              <p className="text-xs text-slate-500 py-2">Belum ada item RSS yang dimuat.</p>
            ) : (
              <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg overflow-hidden">
                {rssItems.slice(0, 8).map((item) => {
                  const alreadySaved = existingTitleSet.has(item.title.trim().toLowerCase());
                  const isSavingThis = savingRssLink === item.link;

                  return (
                    <div
                      key={item.link}
                      className="p-3 bg-slate-50/60 hover:bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0 space-y-0.5">
                        <a
                          href={item.link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-xs font-semibold text-slate-900 hover:text-[#083F70] inline-flex items-center gap-1 leading-snug"
                        >
                          <span className="line-clamp-1">{item.title}</span>
                          <ExternalLink className="w-3 h-3 shrink-0 text-slate-400" />
                        </a>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {item.sourceName} · {formatJobDeadlineId(item.publishedDate)} ·{' '}
                          {item.topicHint}
                        </p>
                      </div>

                      {canWrite && (
                        <button
                          type="button"
                          disabled={alreadySaved || isSavingThis}
                          onClick={() => void handleSaveRssAsDraft(item)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold rounded-md whitespace-nowrap shrink-0 ${
                            alreadySaved
                              ? 'bg-slate-200 text-slate-500 cursor-default'
                              : 'bg-white text-[#083F70] border border-[#083F70]/30 hover:bg-[#083F70] hover:text-white cursor-pointer'
                          }`}
                        >
                          {isSavingThis ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <FilePlus2 className="w-3 h-3" />
                          )}
                          {alreadySaved ? 'Sudah di Draft/Terbit' : 'Jadikan Draft'}
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari judul, ringkasan, atau penulis..."
          className="flex-1 min-w-[220px] px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
        />
        <select
          aria-label="Filter status artikel"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'draft' | 'published')}
          className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg"
        >
          <option value="all">Semua Status ({articles.length})</option>
          <option value="draft">Draft Menunggu Approve ({pendingDrafts.length})</option>
          <option value="published">Terbit ({articles.length - pendingDrafts.length})</option>
        </select>
        <select
          aria-label="Filter kategori artikel"
          value={categoryFilter}
          onChange={(e) => setCategoryFilter(e.target.value as ArticleCategory | 'all')}
          className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg"
        >
          <option value="all">Semua Kategori</option>
          {ARTICLE_CATEGORIES.map((cat) => (
            <option key={cat} value={cat}>
              {cat}
            </option>
          ))}
        </select>
      </div>

      {/* Article Cards */}
      {isLoading ? (
        <div className="p-8 text-center text-sm text-slate-500 bg-white border border-slate-200 rounded-xl">
          Memuat artikel...
        </div>
      ) : filtered.length === 0 ? (
        <div className="p-10 text-center space-y-2 bg-white border border-slate-200 rounded-xl">
          <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
          <p className="text-sm font-semibold text-slate-800">Belum ada artikel</p>
          <p className="text-xs text-slate-500">
            Klik <strong>Jadikan Draft</strong> pada berita RSS di atas atau{' '}
            <strong>Buat Artikel Manual</strong> untuk mulai mengisi Blog Karierku.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((article) => {
            const isDraft = !article.isPublished;
            const isAutoDraft = article.author.includes('Auto-Draft');
            const singleWaUrl = buildWaConfirmUrl([article], effectiveBaseUrl);
            const busy = approvingId === article.id || approvingAll;

            return (
              <article
                key={article.id}
                className={`bg-white rounded-xl overflow-hidden flex flex-col justify-between border ${
                  isDraft ? 'border-amber-300' : 'border-slate-200'
                }`}
              >
                <div>
                  {article.coverImageUrl ? (
                    <img
                      src={article.coverImageUrl}
                      alt={article.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-36 object-cover border-b border-slate-100"
                    />
                  ) : (
                    <div className={`h-2 ${isDraft ? 'bg-[#F5A600]' : 'bg-[#083F70]'}`} />
                  )}
                  <div className="p-4 space-y-2">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-semibold text-[#083F70]">{article.category}</span>
                      <span
                        className={`font-semibold ${
                          isDraft ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {isDraft ? 'Draft · Menunggu Approve' : 'Terbit'}
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900 leading-snug line-clamp-2">
                      {article.title}
                    </h3>
                    <p className="text-xs text-slate-600 line-clamp-2">{article.excerpt}</p>
                    <p className="text-[11px] text-slate-400 tabular-nums">
                      {isAutoDraft
                        ? article.author.includes('RSS')
                          ? 'Auto-Draft RSS'
                          : 'Auto-Draft'
                        : article.author}{' '}
                      · {formatJobDeadlineId(article.publishedDate)}
                    </p>
                  </div>
                </div>

                {canWrite && (
                  <div className="px-4 py-3 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="inline-flex items-center gap-2">
                      {isDraft ? (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleApproveSingle(article)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-emerald-700 rounded-md hover:bg-emerald-800 disabled:opacity-60 cursor-pointer whitespace-nowrap"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve &amp; Tayang
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void handleApproveSingle(article)}
                          className="font-semibold text-slate-700 hover:text-[#083F70] cursor-pointer whitespace-nowrap"
                        >
                          Jadikan Draft
                        </button>
                      )}
                    </div>

                    <div className="inline-flex items-center gap-2.5">
                      {isDraft && (
                        <a
                          href={singleWaUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-[#15803D] font-semibold hover:underline whitespace-nowrap"
                          title={`Konfirmasi via WhatsApp ke ${CONFIRM_WA_DISPLAY}`}
                        >
                          <MessageCircle className="w-3.5 h-3.5" />
                          WA
                        </a>
                      )}
                      <button
                        type="button"
                        onClick={() => openEdit(article)}
                        className="inline-flex items-center gap-1 text-[#083F70] font-semibold hover:underline cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Ubah
                      </button>
                      {confirmDeleteId === article.id ? (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              void onDeleteArticle(article.id);
                              setConfirmDeleteId(null);
                            }}
                            className="text-red-600 font-semibold hover:underline cursor-pointer"
                          >
                            Hapus
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(null)}
                            className="text-slate-500 hover:underline cursor-pointer"
                          >
                            Batal
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(article.id)}
                          className="text-slate-400 hover:text-red-600 cursor-pointer"
                          aria-label={`Hapus ${article.title}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Modal */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? 'Ubah Artikel' : 'Buat Artikel Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={(e) => void handleSubmit(e)} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Judul Artikel *
                </label>
                <input
                  type="text"
                  required
                  value={form.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setForm((p) => ({
                      ...p,
                      title: nextTitle,
                      slug: editingId ? p.slug : slugifyTitle(nextTitle),
                    }));
                  }}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Slug URL *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.slug}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, slug: e.target.value.toLowerCase() }))
                    }
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kategori *
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, category: e.target.value as ArticleCategory }))
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {ARTICLE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Penulis *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.author}
                    onChange={(e) => setForm((p) => ({ ...p, author: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Tanggal Terbit *
                  </label>
                  <input
                    type="date"
                    required
                    value={form.publishedDate}
                    onChange={(e) => setForm((p) => ({ ...p, publishedDate: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  URL Gambar Sampul (opsional)
                </label>
                <input
                  type="text"
                  placeholder="https://... atau /assets/..."
                  value={form.coverImageUrl}
                  onChange={(e) => setForm((p) => ({ ...p, coverImageUrl: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ringkasan Singkat *
                </label>
                <textarea
                  rows={2}
                  required
                  maxLength={320}
                  value={form.excerpt}
                  onChange={(e) => setForm((p) => ({ ...p, excerpt: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Isi Artikel * (pisahkan paragraf dengan baris kosong)
                </label>
                <textarea
                  rows={7}
                  required
                  maxLength={12000}
                  value={form.content}
                  onChange={(e) => setForm((p) => ({ ...p, content: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg resize-y"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.isPublished}
                  onChange={(e) => setForm((p) => ({ ...p, isPublished: e.target.checked }))}
                  className="rounded border-slate-300"
                />
                Langsung terbitkan artikel ke website publik
              </label>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-2.5">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60 cursor-pointer"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Artikel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
