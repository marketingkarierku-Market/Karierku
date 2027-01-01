import http from "http";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import express from "express";
import dotenv from "dotenv";
import { WebSocketServer, WebSocket } from "ws";
import { GoogleGenAI, Modality } from "@google/genai";
import type { LiveServerMessage } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

// Dedicated module-scope Live API client using v1beta (required for BidiGenerateContent).
const liveAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

// Standard client for Interactions API (daily career blog draft generation with Google Search grounding).
const textAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      "User-Agent": "aistudio-build",
    },
  },
});

const ARTICLE_CATEGORIES = [
  "Tips Karier",
  "CV & Interview",
  "Dunia Kerja",
  "Sertifikasi HR",
  "Berita Karierku",
] as const;

type AllowedArticleCategory = (typeof ARTICLE_CATEGORIES)[number];

interface GroundedCitation {
  url: string;
  title?: string;
}

interface RawGeneratedArticle {
  title?: unknown;
  slug?: unknown;
  category?: unknown;
  excerpt?: unknown;
  content?: unknown;
  sources?: unknown;
}

interface SanitizedDraftArticle {
  title: string;
  slug: string;
  category: AllowedArticleCategory;
  excerpt: string;
  content: string;
  author: string;
  coverImageUrl: string;
  publishedDate: string;
  isPublished: false;
  sources: GroundedCitation[];
}

function getTodayWibIso(): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function slugifyText(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 110);
  return cleaned.length >= 2 ? cleaned : `artikel-karier-${Date.now()}`;
}

function isSafeHttpsUrl(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  const trimmed = raw.trim();
  if (!trimmed.startsWith("https://") || trimmed.length > 500) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:";
  } catch {
    return false;
  }
}

function parseJsonArrayFromModelText(text: string): RawGeneratedArticle[] {
  const trimmed = text.trim();
  const withoutFence = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  const tryParse = (candidate: string): RawGeneratedArticle[] | null => {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (Array.isArray(parsed)) return parsed as RawGeneratedArticle[];
      if (
        parsed &&
        typeof parsed === "object" &&
        "articles" in parsed &&
        Array.isArray((parsed as { articles: unknown }).articles)
      ) {
        return (parsed as { articles: RawGeneratedArticle[] }).articles;
      }
      return null;
    } catch {
      return null;
    }
  };

  const direct = tryParse(withoutFence);
  if (direct) return direct;

  const firstBracket = withoutFence.indexOf("[");
  const lastBracket = withoutFence.lastIndexOf("]");
  if (firstBracket !== -1 && lastBracket > firstBracket) {
    const sliced = withoutFence.slice(firstBracket, lastBracket + 1);
    const extracted = tryParse(sliced);
    if (extracted) return extracted;
  }

  return [];
}

function extractCitationsFromInteraction(interaction: {
  steps?: Array<{
    type?: string;
    content?: Array<{
      type?: string;
      annotations?: Array<{ type?: string; url?: string; title?: string }>;
    }>;
  }>;
}): GroundedCitation[] {
  const seen = new Set<string>();
  const results: GroundedCitation[] = [];
  for (const step of interaction.steps ?? []) {
    if (step.type === "model_output") {
      for (const block of step.content ?? []) {
        if (block.type === "text") {
          for (const ann of block.annotations ?? []) {
            if (ann.type === "url_citation" && isSafeHttpsUrl(ann.url) && !seen.has(ann.url)) {
              seen.add(ann.url);
              results.push({
                url: ann.url.trim(),
                title: typeof ann.title === "string" ? ann.title.trim().slice(0, 120) : undefined,
              });
            }
          }
        }
      }
    }
  }
  return results;
}

const ALLOWED_LANGUAGES = new Set<string>([
  "id",
  "en",
  "ja",
  "zh",
  "ar",
  "ko",
  "fr",
  "de",
  "es",
  "ms",
  "nl",
  "pt",
  "hi",
  "vi",
  "th",
]);

const ALLOWED_VOICES = new Set<string>([
  "Kore",
  "Zephyr",
  "Puck",
  "Charon",
  "Fenrir",
  "Aoede",
]);

interface ClientAudioMessage {
  audio?: string;
}

function sendJson(ws: WebSocket, payload: Record<string, unknown>): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

interface RssNewsItem {
  title: string;
  link: string;
  sourceName: string;
  pubDate: string;
  publishedDate: string;
  topicHint: string;
  suggestedCategory: AllowedArticleCategory;
}

const RSS_FEEDS: ReadonlyArray<{
  topicHint: string;
  suggestedCategory: AllowedArticleCategory;
  url: string;
}> = [
  {
    topicHint: "Karier, Kompetensi & Sertifikasi HR",
    suggestedCategory: "Tips Karier",
    url: "https://news.google.com/rss/search?q=karier+OR+kompetensi+OR+%22sertifikasi+HR%22+OR+BNSP+Indonesia&hl=id&gl=ID&ceid=ID:id",
  },
  {
    topicHint: "Lowongan Kerja & Rekrutmen",
    suggestedCategory: "Dunia Kerja",
    url: "https://news.google.com/rss/search?q=%22lowongan+kerja%22+OR+rekrutmen+OR+%22job+fair%22+Indonesia&hl=id&gl=ID&ceid=ID:id",
  },
  {
    topicHint: "CV, Interview & Dunia Kerja",
    suggestedCategory: "CV & Interview",
    url: "https://news.google.com/rss/search?q=%22dunia+kerja%22+OR+%22tips+interview%22+OR+%22tips+CV%22+OR+kemnaker&hl=id&gl=ID&ceid=ID:id",
  },
];

function decodeXmlEntities(raw: string): string {
  return raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&#(\d+);/g, (_m, code: string) => {
      const n = Number.parseInt(code, 10);
      return Number.isFinite(n) && n > 0 && n < 1114112 ? String.fromCodePoint(n) : "";
    })
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function extractXmlTag(block: string, tag: string): string {
  const regex = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, "i");
  const match = block.match(regex);
  return match ? decodeXmlEntities(match[1]) : "";
}

function parseRssPubDateToIso(pubDate: string, fallbackIso: string): string {
  if (!pubDate) return fallbackIso;
  const parsed = new Date(pubDate);
  if (Number.isNaN(parsed.getTime())) return fallbackIso;
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Jakarta",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(parsed);
  } catch {
    return parsed.toISOString().slice(0, 10);
  }
}

async function fetchCareerRssItems(excludeTitles: string[] = []): Promise<RssNewsItem[]> {
  const todayIso = getTodayWibIso();
  const excludedLower = new Set(excludeTitles.map((t) => t.toLowerCase().trim()));
  const seenTitles = new Set<string>();
  const collected: RssNewsItem[] = [];

  await Promise.all(
    RSS_FEEDS.map(async (feed) => {
      try {
        const response = await fetch(feed.url, {
          signal: AbortSignal.timeout(7000),
          headers: {
            "User-Agent": "Mozilla/5.0 (compatible; KarierkuBlogBot/1.0)",
            Accept: "application/rss+xml, application/xml, text/xml;q=0.9",
          },
        });
        if (!response.ok) return;
        const xml = await response.text();
        const itemMatches = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? [];

        let taken = 0;
        for (const itemXml of itemMatches) {
          if (taken >= 8) break;
          const rawTitle = extractXmlTag(itemXml, "title");
          const rawLink = extractXmlTag(itemXml, "link");
          const rawSource = extractXmlTag(itemXml, "source");
          const rawPubDate = extractXmlTag(itemXml, "pubDate");

          if (!rawTitle || !isSafeHttpsUrl(rawLink)) continue;

          // Google News titles often end with " - Nama Media"
          const cleanedTitle = rawSource
            ? rawTitle.replace(new RegExp(`\\s*-\\s*${rawSource.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"), "").trim()
            : rawTitle;
          const titleKey = cleanedTitle.toLowerCase();
          if (
            cleanedTitle.length < 15 ||
            seenTitles.has(titleKey) ||
            excludedLower.has(titleKey) ||
            /\[?hoaks\]?|\[?hoax\]?|cek fakta|disinformasi|misinformasi|salah:/i.test(cleanedTitle)
          ) {
            continue;
          }

          seenTitles.add(titleKey);
          collected.push({
            title: cleanedTitle.slice(0, 150),
            link: rawLink.trim(),
            sourceName: (rawSource || "Sumber Berita Resmi").slice(0, 80),
            pubDate: rawPubDate,
            publishedDate: parseRssPubDateToIso(rawPubDate, todayIso),
            topicHint: feed.topicHint,
            suggestedCategory: feed.suggestedCategory,
          });
          taken += 1;
        }
      } catch {
        // Ignore single feed failure so remaining feeds still succeed.
      }
    }),
  );

  // Sort newest first, interleaving topics naturally by date.
  collected.sort((a, b) => b.publishedDate.localeCompare(a.publishedDate));
  return collected.slice(0, 18);
}

function isQuotaError(error: unknown): boolean {
  const errObj = error as { status?: number; message?: string };
  const msg = String(errObj?.message ?? "");
  return errObj?.status === 429 || /\b429\b|quota|RESOURCE_EXHAUSTED|rate[- ]?limit/i.test(msg);
}

function sanitizeGeneratedArticles(
  parsedItems: RawGeneratedArticle[],
  count: number,
  todayIso: string,
  fallbackCitations: GroundedCitation[],
  authorLabel: string,
): SanitizedDraftArticle[] {
  const dateCompact = todayIso.replace(/-/g, "");
  const usedSlugs = new Set<string>();
  const articles: SanitizedDraftArticle[] = [];

  for (const item of parsedItems.slice(0, count)) {
    const title = typeof item.title === "string" ? item.title.trim().slice(0, 155) : "";
    const excerptRaw = typeof item.excerpt === "string" ? item.excerpt.trim() : "";
    const contentRaw =
      typeof item.content === "string" ? item.content.trim().replace(/\*\*/g, "") : "";

    if (title.length < 3 || contentRaw.length < 20) continue;

    const baseSlug = slugifyText(
      typeof item.slug === "string" && item.slug.trim() ? item.slug : title,
    );
    let slug = `${baseSlug}-${dateCompact}`.slice(0, 150);
    let counter = 2;
    while (usedSlugs.has(slug)) {
      slug = `${baseSlug}-${dateCompact}-${counter}`.slice(0, 155);
      counter += 1;
    }
    usedSlugs.add(slug);

    const rawCategory = typeof item.category === "string" ? item.category.trim() : "";
    const category: AllowedArticleCategory = (
      ARTICLE_CATEGORIES as readonly string[]
    ).includes(rawCategory)
      ? (rawCategory as AllowedArticleCategory)
      : "Dunia Kerja";

    const itemSources: GroundedCitation[] = [];
    const seenSrc = new Set<string>();
    if (Array.isArray(item.sources)) {
      for (const src of item.sources) {
        if (src && typeof src === "object" && isSafeHttpsUrl((src as { url?: unknown }).url)) {
          const url = ((src as { url: string }).url).trim();
          if (!seenSrc.has(url)) {
            seenSrc.add(url);
            const srcTitle =
              typeof (src as { title?: unknown }).title === "string"
                ? ((src as { title: string }).title).trim().slice(0, 100)
                : undefined;
            itemSources.push({ url, title: srcTitle });
          }
        }
      }
    }
    if (itemSources.length === 0 && fallbackCitations.length > 0) {
      for (const c of fallbackCitations.slice(0, 2)) {
        if (!seenSrc.has(c.url)) {
          seenSrc.add(c.url);
          itemSources.push(c);
        }
      }
    }

    const sourcesBlock =
      itemSources.length > 0
        ? `\n\nSumber Referensi:\n${itemSources
            .map((s) => `- ${s.title ? `${s.title}: ` : ""}${s.url}`)
            .join("\n")}`
        : "";

    const content = `${contentRaw}${sourcesBlock}`.slice(0, 11900);
    const excerpt =
      excerptRaw.length >= 10
        ? excerptRaw.slice(0, 315)
        : contentRaw.replace(/\s+/g, " ").slice(0, 220);

    articles.push({
      title,
      slug,
      category,
      excerpt,
      content,
      author: authorLabel,
      coverImageUrl: "",
      publishedDate: todayIso,
      isPublished: false,
      sources: itemSources,
    });
  }

  return articles;
}

  app.get("/api/health", (_req, res) => {
    res.json({
      ok: true,
      liveTranslateAvailable: Boolean(process.env.GEMINI_API_KEY),
      autoBlogAvailable: Boolean(process.env.GEMINI_API_KEY),
      rssFeedAvailable: true,
    });
  });

  // Free live RSS news fetcher (zero Gemini API quota used).
  app.get("/api/blog/rss-preview", async (_req, res) => {
    try {
      const items = await fetchCareerRssItems();
      res.json({
        items,
        dateIso: getTodayWibIso(),
        fetchedAt: new Date().toISOString(),
      });
    } catch {
      res.status(502).json({
        error: "Gagal mengambil daftar berita RSS karier saat ini. Silakan coba lagi.",
      });
    }
  });

  app.post("/api/blog/generate-daily", async (req, res) => {
    const body = (req.body ?? {}) as {
      count?: unknown;
      existingTitles?: unknown;
      sourceMode?: unknown;
    };
    const rawCount = Number(body.count);
    const count = Number.isFinite(rawCount) ? Math.min(2, Math.max(1, Math.round(rawCount))) : 2;
    const sourceMode: "rss" | "search" = body.sourceMode === "search" ? "search" : "rss";
    const existingTitles = Array.isArray(body.existingTitles)
      ? body.existingTitles
          .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
          .slice(0, 40)
          .map((t) => t.trim().slice(0, 140))
      : [];

    const todayIso = getTodayWibIso();
    const excludeList =
      existingTitles.length > 0
        ? `\nHindari topik/judul yang sudah ada berikut:\n- ${existingTitles.join("\n- ")}\n`
        : "";

    // Always prefetch free RSS items in RSS mode so we can summarize without Google Search quota
    // AND return real headlines to the UI if Gemini hits 429 quota limits.
    const rssItems = sourceMode === "rss" ? await fetchCareerRssItems(existingTitles) : [];

    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({
        error: "GEMINI_API_KEY belum dikonfigurasi pada server. Anda tetap dapat menyimpan Draft langsung dari daftar RSS gratis di bawah.",
        code: "MISSING_KEY",
        rssItems,
      });
      return;
    }

    if (sourceMode === "rss" && rssItems.length === 0) {
      res.status(502).json({
        error: "Sumber RSS karier sedang tidak dapat diakses sementara. Silakan coba beberapa saat lagi.",
        rssItems: [],
      });
      return;
    }

    const rssContextBlock =
      sourceMode === "rss"
        ? rssItems
            .slice(0, 10)
            .map(
              (item, idx) =>
                `${idx + 1}. [${item.topicHint}] ${item.title}\n   Media: ${item.sourceName} | Tanggal: ${item.publishedDate}\n   URL: ${item.link}`,
            )
            .join("\n")
        : "";

    const prompt =
      sourceMode === "rss"
        ? [
            `Hari ini tanggal ${todayIso} (WIB). Berikut adalah daftar berita karier, kompetensi HR, dan lowongan kerja terbaru yang diambil langsung dari RSS berita Indonesia:`,
            rssContextBlock,
            `Pilih ${count} berita paling relevan dan berbeda topik dari daftar di atas.${excludeList}`,
            `Tulis ulang menjadi ${count} artikel original bergaya editorial Karierku dalam Bahasa Indonesia profesional (bukan salin-tempel).`,
            count === 2
              ? `Usahakan artikel 1 membahas peningkatan karier/kompetensi/HR dan artikel 2 membahas dunia kerja/rekrutmen/lowongan kerja.`
              : `Berikan sudut pandang praktis yang bermanfaat bagi pejuang karier atau praktisi HR.`,
            `Aturan wajib:\n- Gunakan HANYA URL sumber asli dari daftar RSS di atas pada array "sources" (jangan mengarang URL baru).\n- Setiap artikel minimal 4 paragraf rapi & edukatif (pisahkan paragraf dengan \\n\\n).\n- "category" WAJIB salah satu persis dari: "Tips Karier", "CV & Interview", "Dunia Kerja", "Sertifikasi HR", "Berita Karierku".\n- "title" 30-110 karakter.\n- "excerpt" 80-260 karakter.\n- "content" 600-3500 karakter (jangan sertakan tag HTML atau Markdown bold **).`,
            `Keluarkan HANYA JSON array valid tanpa teks pengantar/penutup:\n[{"title":"...","slug":"...","category":"Tips Karier","excerpt":"...","content":"Paragraf 1\\n\\nParagraf 2...","sources":[{"title":"Nama Media","url":"https://..."}]}]`,
          ].join("\n\n")
        : [
            `Hari ini tanggal ${todayIso} (WIB). Gunakan Google Search untuk mencari berita, riset, dan informasi terbaru dari sumber terpercaya Indonesia maupun global (misalnya Kemnaker, BNSP, Kompas Karier, CNBC Indonesia, Detik, Antara, LinkedIn News, Jobstreet/Glints Blog, WEF, ILO, dan portal rekrutmen resmi).`,
            `Buatkan tepat ${count} artikel original dalam Bahasa Indonesia profesional untuk portal Karierku (platform karier, sertifikasi HR, & informasi lowongan kerja).`,
            count === 2
              ? `Pembagian topik wajib:\n1. Artikel pertama: peningkatan karier, kompetensi profesional, produktivitas, CV/interview, atau sertifikasi HR.\n2. Artikel kedua: tren pasar kerja, strategi pejuang karier, atau informasi terkini seputar lowongan kerja / rekrutmen.`
              : `Pilih satu topik paling relevan seputar peningkatan karier, kompetensi profesional, pejuang karier, atau informasi terkini lowongan kerja.`,
            excludeList,
            `Aturan penulisan:\n- Tulis ulang dengan gaya editorial Karierku yang orisinal (bukan salin-tempel).\n- Setiap artikel minimal 4 paragraf informatif, praktis, dan rapi (pisahkan paragraf dengan \\n\\n).\n- Sertakan minimal 1-2 sumber asli https:// pada array "sources" untuk masing-masing artikel.\n- "category" WAJIB salah satu persis dari: "Tips Karier", "CV & Interview", "Dunia Kerja", "Sertifikasi HR", "Berita Karierku".\n- "title" 30-110 karakter.\n- "excerpt" 80-260 karakter.\n- "content" 600-4000 karakter (jangan sertakan tag HTML atau Markdown bold **).`,
            `Keluarkan HANYA JSON array valid tanpa teks pengantar/penutup dengan struktur:\n[{"title":"...","slug":"...","category":"Tips Karier","excerpt":"...","content":"Paragraf 1\\n\\nParagraf 2...","sources":[{"title":"Nama Sumber","url":"https://..."}]}]`,
          ].join("\n\n");

    try {
      const interaction = await textAi.interactions.create({
        model: "gemini-helium",
        input: prompt,
        ...(sourceMode === "search" ? { tools: [{ type: "google_search" }] } : {}),
        store: false,
      });

      const rawText = interaction.output_text ?? "";
      const groundedCitations: GroundedCitation[] =
        sourceMode === "search"
          ? extractCitationsFromInteraction(
              interaction as {
                steps?: Array<{
                  type?: string;
                  content?: Array<{
                    type?: string;
                    annotations?: Array<{ type?: string; url?: string; title?: string }>;
                  }>;
                }>;
              },
            )
          : rssItems.slice(0, 2).map((item) => ({ url: item.link, title: item.sourceName }));

      const parsedItems = parseJsonArrayFromModelText(rawText);
      if (parsedItems.length === 0) {
        res.status(502).json({
          error: "Format hasil rangkuman belum valid. Silakan coba lagi atau simpan Draft langsung dari daftar RSS gratis di bawah.",
          rssItems,
        });
        return;
      }

      const authorLabel =
        sourceMode === "rss"
          ? "Redaksi Karierku (Auto-Draft RSS)"
          : "Redaksi Karierku (Auto-Draft)";
      const articles = sanitizeGeneratedArticles(
        parsedItems,
        count,
        todayIso,
        groundedCitations,
        authorLabel,
      );

      if (articles.length === 0) {
        res.status(502).json({
          error: "Draft artikel yang dihasilkan belum memenuhi kriteria konten. Silakan coba lagi.",
          rssItems,
        });
        return;
      }

      res.json({
        articles,
        citations: groundedCitations,
        rssItems,
        sourceMode,
        dateIso: todayIso,
        generatedAt: new Date().toISOString(),
      });
    } catch (error: unknown) {
      if (isQuotaError(error)) {
        res.status(429).json({
          code: "QUOTA_EXCEEDED",
          error:
            sourceMode === "search"
              ? "Kuota Google Search Grounding di API key saat ini penuh (429). Beralihlah ke mode RSS Gratis (Hemat Kuota) atau simpan Draft langsung dari berita RSS."
              : "Kuota gratis Gemini API sedang penuh sementara (429). Tunggu beberapa menit/besok, atau simpan Draft langsung dari daftar berita RSS gratis di bawah (0 kuota API).",
          rssItems: rssItems.length > 0 ? rssItems : await fetchCareerRssItems(existingTitles),
        });
        return;
      }

      const errObj = error as { status?: number; message?: string };
      const status = typeof errObj?.status === "number" ? errObj.status : 500;
      const message =
        error instanceof Error ? error.message : "Gagal menghubungi layanan rangkuman artikel.";
      res.status(status >= 400 && status < 600 ? status : 500).json({
        error: `Gagal membuat draft artikel otomatis: ${message}`,
        rssItems,
      });
    }
  });

  const server = http.createServer(app);

  // WebSocket bridge for real-time speech-to-speech translation via gemini-4-live-translate.
  const wss = new WebSocketServer({ noServer: true });

  server.on("upgrade", (request, socket, head) => {
    try {
      const requestUrl = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
      if (requestUrl.pathname !== "/ws/live-translate") {
        return;
      }
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit("connection", ws, request);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on("connection", (clientWs: WebSocket, request: http.IncomingMessage) => {
    const requestUrl = new URL(request.url ?? "/", `http://${request.headers.host ?? "localhost"}`);
    const rawTarget = (requestUrl.searchParams.get("targetLanguage") ?? "en").toLowerCase();
    const targetLanguageCode = ALLOWED_LANGUAGES.has(rawTarget) ? rawTarget : "en";

    const rawVoice = requestUrl.searchParams.get("voice") ?? "";
    const voiceName = ALLOWED_VOICES.has(rawVoice) ? rawVoice : "";

    const echoTargetLanguage = requestUrl.searchParams.get("echoTargetLanguage") === "true";

    if (!process.env.GEMINI_API_KEY) {
      sendJson(clientWs, {
        type: "error",
        message: "GEMINI_API_KEY belum dikonfigurasi pada server. Silakan periksa panel Settings > Secrets.",
      });
      clientWs.close(1011, "Missing API key");
      return;
    }

    let isClosed = false;
    let activeSession: { sendRealtimeInput: (params: { audio: { data: string; mimeType: string } }) => void; close: () => void } | null = null;

    const liveConfig = {
      responseModalities: [Modality.AUDIO],
      inputAudioTranscription: {},
      outputAudioTranscription: {},
      translationConfig: {
        targetLanguageCode,
        echoTargetLanguage,
      },
      ...(voiceName
        ? {
            speechConfig: {
              voiceConfig: {
                prebuiltVoiceConfig: { voiceName },
              },
            },
          }
        : {}),
    };

    const sessionPromise = liveAi.live
      .connect({
        model: "gemini-4-live-translate",
        config: liveConfig,
        callbacks: {
          onopen: () => {
            if (!isClosed) {
              sendJson(clientWs, {
                type: "ready",
                targetLanguageCode,
                voiceName: voiceName || "mirror",
              });
            }
          },
          onmessage: (message: LiveServerMessage) => {
            if (isClosed) return;
            const content = message.serverContent;
            if (!content) return;

            if (content.inputTranscription?.text) {
              sendJson(clientWs, {
                type: "transcript",
                inputTranscript: content.inputTranscription.text,
              });
            }
            if (content.outputTranscription?.text) {
              sendJson(clientWs, {
                type: "transcript",
                outputTranscript: content.outputTranscription.text,
              });
            }
            if (content.interrupted) {
              sendJson(clientWs, {
                type: "interrupted",
                interrupted: true,
              });
            }
            if (content.turnComplete) {
              sendJson(clientWs, {
                type: "turnComplete",
                turnComplete: true,
              });
            }
            const parts = content.modelTurn?.parts ?? [];
            for (const part of parts) {
              if (part.inlineData?.data) {
                sendJson(clientWs, {
                  type: "audio",
                  audio: part.inlineData.data,
                });
              }
            }
          },
          onerror: (event: { message?: string }) => {
            if (isClosed) return;
            sendJson(clientWs, {
              type: "error",
              message: event?.message || "Terjadi gangguan pada koneksi penerjemahan langsung.",
            });
          },
          onclose: (event: { code?: number; reason?: string }) => {
            if (isClosed) return;
            sendJson(clientWs, {
              type: "closed",
              code: event?.code ?? 1000,
              reason: event?.reason ?? "Sesi berakhir",
            });
            isClosed = true;
            if (clientWs.readyState === WebSocket.OPEN) {
              clientWs.close(1000, "Upstream closed");
            }
          },
        },
      })
      .then((session) => {
        activeSession = session;
        if (isClosed) {
          try {
            session.close();
          } catch {
            // ignore close error on torn-down session
          }
        }
        return session;
      })
      .catch((error: unknown) => {
        const errorMessage =
          error instanceof Error ? error.message : "Gagal membuka sesi Gemini Live Translate.";
        sendJson(clientWs, {
          type: "error",
          message: errorMessage,
        });
        isClosed = true;
        if (clientWs.readyState === WebSocket.OPEN) {
          clientWs.close(1011, "Upstream connect failed");
        }
        return null;
      });

    clientWs.on("message", (raw: WebSocket.RawData) => {
      if (isClosed) return;
      let parsed: ClientAudioMessage;
      try {
        parsed = JSON.parse(raw.toString()) as ClientAudioMessage;
      } catch {
        return;
      }
      if (!parsed.audio || typeof parsed.audio !== "string") {
        return;
      }
      // Guard against oversized payloads (~1MB cap per chunk).
      if (parsed.audio.length > 512000) {
        return;
      }
      void sessionPromise.then((session) => {
        if (!session || isClosed) return;
        try {
          session.sendRealtimeInput({
            audio: {
              data: parsed.audio as string,
              mimeType: "audio/pcm;rate=16000",
            },
          });
        } catch {
          sendJson(clientWs, {
            type: "error",
            message: "Gagal mengirim aliran audio ke penerjemah langsung.",
          });
        }
      });
    });

    const cleanup = (): void => {
      if (isClosed) return;
      isClosed = true;
      if (activeSession) {
        try {
          activeSession.close();
        } catch {
          // ignore close errors
        }
        activeSession = null;
      }
    };

    clientWs.on("close", cleanup);
    clientWs.on("error", cleanup);
  });

  if (process.env.NODE_ENV !== "production") {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  server.listen(PORT, HOST, () => {
    console.log(`Karierku server running on http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
