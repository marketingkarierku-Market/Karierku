import { useMemo, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Clock,
  Copy,
  Edit3,
  Eye,
  Play,
  Plus,
  Search,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import {
  PSYCHOTEST_CATEGORIES,
  formatTimestampId,
  parsePsychotestQuestions,
  validatePsychotestInput,
  type PsychotestCategory,
  type PsychotestFormInput,
  type PsychotestQuestion,
  type PsychotestRecord,
  type TestSubmissionRecord,
} from '../types/karierku';

interface AdminPsychotestsTabProps {
  tests: PsychotestRecord[];
  testsLoading: boolean;
  submissions: TestSubmissionRecord[];
  submissionsLoading: boolean;
  canWrite: boolean;
  onSaveTest: (data: PsychotestFormInput, existingId?: string) => Promise<void>;
  onToggleTestActive: (test: PsychotestRecord) => Promise<void>;
  onDeleteTest: (id: string) => Promise<void>;
  onUpdateSubmissionNotes: (id: string, reviewerNotes: string) => Promise<void>;
  onDeleteSubmission: (id: string) => Promise<void>;
  onPreviewTest: (test: PsychotestRecord) => void;
  onNotify: (msg: string) => void;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

function makeBlankQuestion(index: number): PsychotestQuestion {
  return {
    id: `q-${Date.now().toString(36)}-${index}`,
    prompt: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    weight: 1,
  };
}

export function AdminPsychotestsTab({
  tests,
  testsLoading,
  submissions,
  submissionsLoading,
  canWrite,
  onSaveTest,
  onToggleTestActive,
  onDeleteTest,
  onUpdateSubmissionNotes,
  onDeleteSubmission,
  onPreviewTest,
  onNotify,
}: AdminPsychotestsTabProps) {
  const [subTab, setSubTab] = useState<'packages' | 'results'>('packages');
  const [searchQuery, setSearchQuery] = useState('');
  const [filterTestId, setFilterTestId] = useState('all');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<PsychotestRecord | null>(null);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<PsychotestCategory>('Logika & Numerik');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [passingScore, setPassingScore] = useState(70);
  const [isActive, setIsActive] = useState(true);
  const [questions, setQuestions] = useState<PsychotestQuestion[]>([makeBlankQuestion(1)]);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [selectedSub, setSelectedSub] = useState<TestSubmissionRecord | null>(null);
  const [reviewerNoteDraft, setReviewerNoteDraft] = useState('');
  const [savingNote, setSavingNote] = useState(false);

  const submissionCounts = useMemo(() => {
    const map = new Map<string, number>();
    submissions.forEach((s) => map.set(s.testId, (map.get(s.testId) ?? 0) + 1));
    return map;
  }, [submissions]);

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((s) => {
      if (filterTestId !== 'all' && s.testId !== filterTestId) return false;
      if (
        q &&
        !s.candidateName.toLowerCase().includes(q) &&
        !s.candidateEmail.toLowerCase().includes(q) &&
        !s.testTitle.toLowerCase().includes(q) &&
        !s.applicationNumber.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [submissions, filterTestId, searchQuery]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setCategory('Logika & Numerik');
    setDescription('');
    setDurationMinutes(15);
    setPassingScore(70);
    setIsActive(true);
    setQuestions([makeBlankQuestion(1)]);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (t: PsychotestRecord) => {
    setEditing(t);
    setTitle(t.title);
    setCategory(t.category);
    setDescription(t.description);
    setDurationMinutes(t.durationMinutes);
    setPassingScore(t.passingScore);
    setIsActive(t.isActive);
    const parsed = parsePsychotestQuestions(t.questionsJson);
    setQuestions(parsed.length > 0 ? parsed : [makeBlankQuestion(1)]);
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const payload: PsychotestFormInput = {
      title,
      category,
      description,
      durationMinutes,
      passingScore,
      questions,
      isActive,
    };
    const err = validatePsychotestInput(payload);
    if (err) {
      setFormError(err);
      return;
    }
    setIsSaving(true);
    setFormError(null);
    try {
      await onSaveTest(payload, editing?.id);
      setModalOpen(false);
    } catch {
      setFormError('Gagal menyimpan paket test ke Firestore.');
    } finally {
      setIsSaving(false);
    }
  };

  const copyShareLink = (testId: string) => {
    const url = `${window.location.origin}${window.location.pathname}#test/${testId}`;
    navigator.clipboard?.writeText(url).then(
      () => onNotify('Tautan psikotes berhasil disalin ke clipboard.'),
      () => onNotify(`Salin tautan ini: ${url}`),
    );
  };

  const handleSaveReviewerNote = async () => {
    if (!selectedSub) return;
    setSavingNote(true);
    try {
      await onUpdateSubmissionNotes(selectedSub.id, reviewerNoteDraft.trim());
      setSelectedSub({ ...selectedSub, reviewerNotes: reviewerNoteDraft.trim() });
    } finally {
      setSavingNote(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Bank Test &amp; Psikotes</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Buat paket soal pilihan ganda, bagikan tautan ke kandidat, dan tinjau skor otomatis.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54]"
          >
            <Plus className="w-4 h-4" />
            Buat Paket Test
          </button>
        )}
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setSubTab('packages')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
            subTab === 'packages'
              ? 'border-[#083F70] text-[#083F70]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Paket Soal ({tests.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('results')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
            subTab === 'results'
              ? 'border-[#083F70] text-[#083F70]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Hasil Peserta ({submissions.length})
        </button>
      </div>

      {subTab === 'packages' ? (
        testsLoading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
            Memuat daftar paket test...
          </div>
        ) : tests.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
            Belum ada paket psikotes. Klik &ldquo;Buat Paket Test&rdquo; untuk menyusun bank soal pertama.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {tests.map((t) => {
              const count = submissionCounts.get(t.id) ?? 0;
              return (
                <div
                  key={t.id}
                  className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-[#083F70] bg-blue-50 px-2.5 py-0.5 rounded-md">
                        {t.category}
                      </span>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-md ${
                          t.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {t.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-bold text-slate-900 line-clamp-2">{t.title}</h3>
                    {t.description && (
                      <p className="mt-1 text-xs text-slate-500 line-clamp-2">{t.description}</p>
                    )}
                    <div className="mt-4 grid grid-cols-3 gap-2 text-center bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                      <div>
                        <p className="text-sm font-bold text-slate-900 tabular-nums">{t.questionCount}</p>
                        <p className="text-[11px] text-slate-500">Soal</p>
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900 tabular-nums">{t.durationMinutes}m</p>
                        <p className="text-[11px] text-slate-500">Durasi</p>
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900 tabular-nums">{count}</p>
                        <p className="text-[11px] text-slate-500">Peserta</p>
                      </div>
                    </div>
                    <p className="mt-2 text-xs text-slate-500 flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" />
                      Passing Score: <strong className="text-slate-800">{t.passingScore}</strong>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => copyShareLink(t.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#083F70] bg-blue-50 rounded-lg hover:bg-blue-100"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Salin Link
                    </button>
                    <button
                      type="button"
                      onClick={() => onPreviewTest(t)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
                    >
                      <Play className="w-3.5 h-3.5" />
                      Uji Coba
                    </button>
                    {canWrite && (
                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void onToggleTestActive(t)}
                          className="px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                          title={t.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        >
                          {t.isActive ? 'Nonaktifkan' : 'Aktifkan'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(t)}
                          className="p-1.5 text-slate-500 hover:text-[#083F70] hover:bg-slate-100 rounded-lg"
                          aria-label="Edit test"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Hapus paket test "${t.title}"?`)) {
                              void onDeleteTest(t.id);
                            }
                          }}
                          className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                          aria-label="Hapus test"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3 bg-white p-4 rounded-xl border border-slate-200">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama, email, atau nomor lamaran..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <select
              value={filterTestId}
              onChange={(e) => setFilterTestId(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Semua Paket Test</option>
              {tests.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.title}
                </option>
              ))}
            </select>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">Peserta</th>
                    <th className="px-4 py-3">Paket Test</th>
                    <th className="px-4 py-3 text-right">Skor</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Waktu Kirim</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {submissionsLoading ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                        Memuat hasil peserta...
                      </td>
                    </tr>
                  ) : filteredSubmissions.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                        Belum ada peserta yang mengerjakan psikotes.
                      </td>
                    </tr>
                  ) : (
                    filteredSubmissions.map((sub) => (
                      <tr key={sub.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{sub.candidateName}</p>
                          <p className="text-xs text-slate-500">
                            {sub.candidateEmail}
                            {sub.applicationNumber ? ` · ${sub.applicationNumber}` : ''}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{sub.testTitle}</td>
                        <td className="px-4 py-3 text-right font-bold tabular-nums text-slate-900">
                          {sub.autoScore} / {sub.maxScore}
                        </td>
                        <td className="px-4 py-3">
                          {sub.passed ? (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Lulus
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700 bg-rose-50 px-2 py-0.5 rounded-md">
                              <XCircle className="w-3.5 h-3.5" />
                              Belum Lulus
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                          {formatTimestampId(sub.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedSub(sub);
                              setReviewerNoteDraft(sub.reviewerNotes);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#083F70] bg-blue-50 rounded-lg hover:bg-blue-100"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Detail
                          </button>
                          {canWrite && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Hapus hasil test milik ${sub.candidateName}?`)) {
                                  void onDeleteSubmission(sub.id);
                                }
                              }}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg ml-1"
                              aria-label="Hapus hasil"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Package Builder Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
              <h3 className="text-lg font-bold text-slate-900">
                {editing ? 'Edit Paket Psikotes' : 'Buat Paket Psikotes Baru'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                aria-label="Tutup modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSave} className="p-6 space-y-5">
              {formError && (
                <div className="p-3 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
                  {formError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Judul Paket Test</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="cth. Tes Logika Dasar & Ketelitian 2027"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kategori</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as PsychotestCategory)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {PSYCHOTEST_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Durasi (menit)</label>
                    <input
                      type="number"
                      min={1}
                      max={180}
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Passing Score</label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={passingScore}
                      onChange={(e) => setPassingScore(Number(e.target.value))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Petunjuk / Deskripsi</label>
                  <textarea
                    rows={2}
                    maxLength={600}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Instruksi singkat pengerjaan bagi kandidat..."
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                <input
                  type="checkbox"
                  checked={isActive}
                  onChange={(e) => setIsActive(e.target.checked)}
                  className="rounded border-slate-300"
                />
                Aktifkan tautan agar kandidat dapat mengerjakan test ini
              </label>

              {/* Questions Builder */}
              <div className="space-y-3 pt-3 border-t border-slate-200">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900">
                    Daftar Soal ({questions.length} / 30)
                  </h4>
                  <button
                    type="button"
                    disabled={questions.length >= 30}
                    onClick={() => setQuestions((prev) => [...prev, makeBlankQuestion(prev.length + 1)])}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#083F70] bg-blue-50 rounded-lg hover:bg-blue-100 disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Soal
                  </button>
                </div>

                {questions.map((q, qIdx) => (
                  <div key={q.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#083F70]">Soal #{qIdx + 1}</span>
                      <div className="flex items-center gap-2">
                        <label className="text-xs text-slate-600 flex items-center gap-1">
                          Bobot:
                          <input
                            type="number"
                            min={1}
                            max={20}
                            value={q.weight}
                            onChange={(e) => {
                              const w = Math.max(1, Math.min(20, Math.trunc(Number(e.target.value) || 1)));
                              setQuestions((prev) =>
                                prev.map((item, i) => (i === qIdx ? { ...item, weight: w } : item)),
                              );
                            }}
                            className="w-14 px-2 py-1 text-xs border border-slate-300 rounded bg-white"
                          />
                        </label>
                        {questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setQuestions((prev) => prev.filter((_, i) => i !== qIdx))}
                            className="p-1 text-slate-400 hover:text-rose-600"
                            aria-label="Hapus soal"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    <input
                      type="text"
                      value={q.prompt}
                      onChange={(e) =>
                        setQuestions((prev) =>
                          prev.map((item, i) => (i === qIdx ? { ...item, prompt: e.target.value } : item)),
                        )
                      }
                      placeholder="Tuliskan pertanyaan..."
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    />
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {q.options.map((opt, oIdx) => (
                        <div key={oIdx} className="flex items-center gap-2">
                          <input
                            type="radio"
                            name={`correct-${q.id}`}
                            checked={q.correctIndex === oIdx}
                            onChange={() =>
                              setQuestions((prev) =>
                                prev.map((item, i) =>
                                  i === qIdx ? { ...item, correctIndex: oIdx as 0 | 1 | 2 | 3 } : item,
                                ),
                              )
                            }
                            title={`Tandai opsi ${OPTION_LETTERS[oIdx]} sebagai jawaban benar`}
                          />
                          <span className="text-xs font-bold text-slate-500 w-4">
                            {OPTION_LETTERS[oIdx]}
                          </span>
                          <input
                            type="text"
                            value={opt}
                            onChange={(e) =>
                              setQuestions((prev) =>
                                prev.map((item, i) => {
                                  if (i !== qIdx) return item;
                                  const nextOpts = [...item.options] as [string, string, string, string];
                                  nextOpts[oIdx] = e.target.value;
                                  return { ...item, options: nextOpts };
                                }),
                              )
                            }
                            placeholder={`Opsi ${OPTION_LETTERS[oIdx]}`}
                            className="flex-1 px-2.5 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                          />
                        </div>
                      ))}
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Pilih tombol bulat di sebelah kiri opsi untuk menandai kunci jawaban benar.
                    </p>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60"
                >
                  {isSaving ? 'Menyimpan...' : 'Simpan Paket Test'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Submission Detail Drawer */}
      {selectedSub && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-end">
          <div className="bg-white w-full max-w-md h-full overflow-y-auto p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{selectedSub.candidateName}</h3>
                <p className="text-xs text-slate-500">{selectedSub.candidateEmail}</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSub(null)}
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg"
                aria-label="Tutup detail"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <p className="text-xs text-slate-500">Skor Otomatis</p>
                <p className="text-xl font-bold text-slate-900 tabular-nums">
                  {selectedSub.autoScore} / {selectedSub.maxScore}
                </p>
              </div>
              <div className="bg-slate-50 p-3 rounded-lg border border-slate-200">
                <p className="text-xs text-slate-500">Durasi</p>
                <p className="text-xl font-bold text-slate-900 tabular-nums">
                  {Math.floor(selectedSub.durationSeconds / 60)}m {selectedSub.durationSeconds % 60}d
                </p>
              </div>
            </div>

            <div>
              <h4 className="text-xs font-bold text-slate-700 uppercase mb-2">Ringkasan Jawaban</h4>
              <pre className="p-3 text-xs bg-slate-50 border border-slate-200 rounded-lg overflow-x-auto whitespace-pre-wrap text-slate-700">
                {selectedSub.answersJson}
              </pre>
            </div>

            <div className="space-y-2">
              <label className="block text-xs font-bold text-slate-700 uppercase">Catatan Reviewer HR</label>
              <textarea
                rows={4}
                maxLength={800}
                value={reviewerNoteDraft}
                onChange={(e) => setReviewerNoteDraft(e.target.value)}
                disabled={!canWrite}
                placeholder="Tambahkan evaluasi kualitatif hasil psikotes..."
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
              {canWrite && (
                <button
                  type="button"
                  onClick={() => void handleSaveReviewerNote()}
                  disabled={savingNote}
                  className="px-4 py-2 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] disabled:opacity-60"
                >
                  {savingNote ? 'Menyimpan...' : 'Simpan Catatan'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
