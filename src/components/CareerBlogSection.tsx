import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, BookOpen, Calendar, User, X } from 'lucide-react';
import {
  ARTICLE_CATEGORIES,
  formatJobDeadlineId,
  type ArticleCategory,
  type CareerArticleRecord,
} from '../types/karierku';

interface CareerBlogSectionProps {
  articles: CareerArticleRecord[];
  isLoading: boolean;
  onOpenAdminBlog?: () => void;
}

export function CareerBlogSection({
  articles,
  isLoading,
  onOpenAdminBlog,
}: CareerBlogSectionProps) {
  const [selectedCategory, setSelectedCategory] = useState<ArticleCategory | 'all'>('all');
  const [activeArticle, setActiveArticle] = useState<CareerArticleRecord | null>(null);

  const publishedArticles = useMemo(
    () =>
      articles
        .filter((a) => a.isPublished)
        .sort((a, b) => b.publishedDate.localeCompare(a.publishedDate)),
    [articles],
  );

  const filteredArticles = useMemo(() => {
    if (selectedCategory === 'all') return publishedArticles;
    return publishedArticles.filter((a) => a.category === selectedCategory);
  }, [publishedArticles, selectedCategory]);

  useEffect(() => {
    if (!activeArticle) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActiveArticle(null);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [activeArticle]);

  return (
    <section
      id="artikel"
      className="py-16 lg:py-20 bg-white border-b border-slate-200"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-[#083F70]">Wawasan &amp; Edukasi Karier</p>
            <h2 className="mt-2 text-3xl sm:text-4xl font-bold tracking-tight text-slate-900">
              Blog &amp; Artikel Karierku
            </h2>
            <p className="mt-3 text-base text-slate-600 leading-relaxed">
              Panduan praktis seputar CV, interview, strategi melamar kerja, dan sertifikasi HR
              yang dipublikasikan langsung melalui Admin CMS.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 overflow-x-auto max-w-full">
            <button
              type="button"
              onClick={() => setSelectedCategory('all')}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                selectedCategory === 'all'
                  ? 'bg-[#083F70] text-white border-[#083F70]'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              Semua ({publishedArticles.length})
            </button>
            {ARTICLE_CATEGORIES.map((cat) => {
              const count = publishedArticles.filter((a) => a.category === cat).length;
              if (count === 0) return null;
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-[#083F70] text-white border-[#083F70]'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>
        </div>

        {isLoading ? (
          <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-64 bg-slate-100 rounded-xl animate-pulse" />
            ))}
          </div>
        ) : publishedArticles.length === 0 ? (
          <div className="mt-10 bg-slate-50 border border-slate-200 rounded-2xl p-10 text-center space-y-3">
            <BookOpen className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-base font-semibold text-slate-900">
              Artikel karier sedang disiapkan
            </p>
            <p className="text-sm text-slate-600 max-w-md mx-auto">
              Tim Karierku dapat menambahkan dan menerbitkan artikel terbaru langsung dari menu
              Blog &amp; Artikel di Admin CMS.
            </p>
            {onOpenAdminBlog && (
              <button
                type="button"
                onClick={onOpenAdminBlog}
                className="mt-2 px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer"
              >
                Kelola Artikel di Admin CMS
              </button>
            )}
          </div>
        ) : filteredArticles.length === 0 ? (
          <div className="mt-10 bg-slate-50 border border-slate-200 rounded-xl p-8 text-center">
            <p className="text-sm text-slate-600">
              Belum ada artikel dalam kategori <strong>{selectedCategory}</strong>.
            </p>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredArticles.map((article) => (
              <article
                key={article.id}
                onClick={() => setActiveArticle(article)}
                className="group bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col cursor-pointer hover:border-[#083F70]/50 transition-colors"
              >
                {article.coverImageUrl ? (
                  <div className="aspect-[16/9] bg-slate-100 overflow-hidden">
                    <img
                      src={article.coverImageUrl}
                      alt={article.title}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
                    />
                  </div>
                ) : (
                  <div className="h-2 bg-[#083F70]" />
                )}

                <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                      <span className="font-semibold text-[#083F70]">{article.category}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {formatJobDeadlineId(article.publishedDate)}
                      </span>
                    </div>
                    <h3 className="mt-2 text-lg font-bold text-slate-900 leading-snug group-hover:text-[#083F70] transition-colors">
                      {article.title}
                    </h3>
                    <p className="mt-2 text-sm text-slate-600 leading-relaxed line-clamp-3">
                      {article.excerpt}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
                    <span className="text-slate-500 truncate">{article.author}</span>
                    <span className="inline-flex items-center gap-1 font-semibold text-[#083F70] whitespace-nowrap shrink-0">
                      Baca
                      <ArrowUpRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Article Reader Modal */}
      {activeArticle && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="article-reader-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55"
          onClick={() => setActiveArticle(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] flex flex-col bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-start justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#083F70]">{activeArticle.category}</p>
                <h3
                  id="article-reader-title"
                  className="mt-1 text-xl sm:text-2xl font-bold text-slate-900 leading-snug"
                >
                  {activeArticle.title}
                </h3>
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                  <span className="inline-flex items-center gap-1.5">
                    <User className="w-3.5 h-3.5" />
                    {activeArticle.author}
                  </span>
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Calendar className="w-3.5 h-3.5" />
                    {formatJobDeadlineId(activeArticle.publishedDate)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setActiveArticle(null)}
                aria-label="Tutup artikel"
                className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 hover:bg-slate-100 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {activeArticle.coverImageUrl && (
                <img
                  src={activeArticle.coverImageUrl}
                  alt={activeArticle.title}
                  referrerPolicy="no-referrer"
                  className="w-full max-h-72 object-cover rounded-xl border border-slate-200"
                />
              )}
              <p className="text-base font-medium text-slate-700 leading-relaxed border-l-4 border-[#F5A600] pl-4">
                {activeArticle.excerpt}
              </p>
              <div className="space-y-4 text-sm sm:text-base text-slate-700 leading-relaxed">
                {activeArticle.content
                  .split(/\n{2,}/)
                  .map((para) => para.trim())
                  .filter(Boolean)
                  .map((para, idx) => {
                    const isSourceBlock = para.startsWith('Sumber Referensi:');
                    return (
                      <p
                        key={idx}
                        className={`whitespace-pre-line ${
                          isSourceBlock
                            ? 'text-xs sm:text-sm bg-slate-50 border border-slate-200 rounded-xl p-4 text-slate-600'
                            : ''
                        }`}
                      >
                        {para.split(/(https:\/\/[^\s)]+)/g).map((part, partIdx) =>
                          part.startsWith('https://') ? (
                            <a
                              key={partIdx}
                              href={part}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-[#083F70] underline break-all hover:text-[#062E54]"
                            >
                              {part}
                            </a>
                          ) : (
                            part
                          ),
                        )}
                      </p>
                    );
                  })}
              </div>
            </div>

            <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setActiveArticle(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 hover:text-slate-900 cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
