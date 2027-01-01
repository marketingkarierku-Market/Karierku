import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, Clock, Send } from 'lucide-react';
import {
  parsePsychotestQuestions,
  type PsychotestRecord,
} from '../types/karierku';

interface PublicTestRunnerProps {
  test: PsychotestRecord | null;
  isLoading: boolean;
  defaultCandidateName?: string;
  defaultCandidateEmail?: string;
  defaultApplicationNumber?: string;
  onBack: () => void;
  onSubmit: (payload: {
    testId: string;
    testTitle: string;
    candidateName: string;
    candidateEmail: string;
    applicationNumber: string;
    answersJson: string;
    autoScore: number;
    maxScore: number;
    passed: boolean;
    durationSeconds: number;
  }) => Promise<void>;
}

const LETTERS = ['A', 'B', 'C', 'D'] as const;

export function PublicTestRunner({
  test,
  isLoading,
  defaultCandidateName = '',
  defaultCandidateEmail = '',
  defaultApplicationNumber = '',
  onBack,
  onSubmit,
}: PublicTestRunnerProps) {
  const questions = useMemo(
    () => (test ? parsePsychotestQuestions(test.questionsJson) : []),
    [test],
  );
  const [step, setStep] = useState<'intro' | 'running' | 'done'>('intro');
  const [candidateName, setCandidateName] = useState(defaultCandidateName);
  const [candidateEmail, setCandidateEmail] = useState(defaultCandidateEmail);
  const [applicationNumber, setApplicationNumber] = useState(defaultApplicationNumber);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [result, setResult] = useState<{ score: number; maxScore: number; passed: boolean } | null>(null);
  const startTimeRef = useRef<number>(0);
  const submitQuizRef = useRef<(() => Promise<void>) | null>(null);

  useEffect(() => {
    setStep('intro');
    setAnswers({});
    setResult(null);
    setError(null);
  }, [test?.id]);

  useEffect(() => {
    if (defaultCandidateName) setCandidateName((curr) => curr || defaultCandidateName);
    if (defaultCandidateEmail) setCandidateEmail((curr) => curr || defaultCandidateEmail);
    if (defaultApplicationNumber) setApplicationNumber((curr) => curr || defaultApplicationNumber);
  }, [defaultCandidateName, defaultCandidateEmail, defaultApplicationNumber]);

  const submitQuiz = async () => {
    if (!test || isSubmitting || step === 'done') return;
    setIsSubmitting(true);
    setError(null);
    const maxWeight = questions.reduce((acc, q) => acc + q.weight, 0) || 1;
    let earnedWeight = 0;
    const summary: Record<string, string> = {};
    questions.forEach((q, idx) => {
      const picked = answers[q.id];
      const isCorrect = picked === q.correctIndex;
      if (isCorrect) earnedWeight += q.weight;
      summary[`Q${idx + 1}`] =
        picked !== undefined
          ? `${LETTERS[picked] ?? '?'} (${isCorrect ? 'Benar' : 'Salah'})`
          : 'Kosong';
    });
    const normalizedScore = Math.round((earnedWeight / maxWeight) * 100);
    const passed = normalizedScore >= test.passingScore;
    const elapsed = Math.max(
      1,
      Math.min(21600, Math.round((Date.now() - startTimeRef.current) / 1000)),
    );
    try {
      await onSubmit({
        testId: test.id,
        testTitle: test.title,
        candidateName: candidateName.trim(),
        candidateEmail: candidateEmail.trim(),
        applicationNumber: applicationNumber.trim().toUpperCase(),
        answersJson: JSON.stringify(summary).slice(0, 8000),
        autoScore: normalizedScore,
        maxScore: 100,
        passed,
        durationSeconds: elapsed,
      });
      setResult({ score: normalizedScore, maxScore: 100, passed });
      setStep('done');
    } catch {
      setError('Gagal mengirim jawaban. Pastikan koneksi stabil dan coba kembali.');
    } finally {
      setIsSubmitting(false);
    }
  };

  submitQuizRef.current = submitQuiz;

  useEffect(() => {
    if (step !== 'running' || !test) return;
    const id = window.setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(id);
          void submitQuizRef.current?.();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [step, test]);

  const handleStart = (e: FormEvent) => {
    e.preventDefault();
    if (!test) return;
    if (candidateName.trim().length < 2) {
      setError('Nama lengkap minimal 2 karakter.');
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(candidateEmail.trim())) {
      setError('Format email tidak valid.');
      return;
    }
    if (
      applicationNumber.trim() !== '' &&
      !/^APP-[0-9]{8}-[A-Z0-9]{4,8}$/.test(applicationNumber.trim().toUpperCase())
    ) {
      setError('Format nomor lamaran harus APP-YYYYMMDD-XXXX (atau kosongkan jika tidak ada).');
      return;
    }
    setError(null);
    startTimeRef.current = Date.now();
    setSecondsLeft(test.durationMinutes * 60);
    setStep('running');
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="max-w-3xl mx-auto space-y-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#083F70] hover:underline"
        >
          <ArrowLeft className="w-4 h-4" />
          Kembali
        </button>

        {isLoading ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-slate-500">
            Memuat paket psikotes...
          </div>
        ) : !test || !test.isActive ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
            <h1 className="text-xl font-bold text-slate-900">Paket Test Tidak Tersedia</h1>
            <p className="text-sm text-slate-500">
              Tautan psikotes ini mungkin sudah ditutup atau tidak ditemukan.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-[#083F70] text-white p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-[#F5A600]">
                  {test.category}
                </p>
                <h1 className="text-xl font-bold mt-1">{test.title}</h1>
              </div>
              {step === 'running' && (
                <div className="inline-flex items-center gap-2 bg-white/10 px-4 py-2 rounded-xl font-mono text-lg font-bold tabular-nums">
                  <Clock className="w-5 h-5 text-[#F5A600]" />
                  {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
                </div>
              )}
            </div>

            {step === 'intro' && (
              <form onSubmit={handleStart} className="p-6 space-y-5">
                {test.description && (
                  <p className="text-sm text-slate-600 leading-relaxed">{test.description}</p>
                )}
                <div className="grid grid-cols-3 gap-3 text-center bg-slate-50 p-4 rounded-xl border border-slate-200">
                  <div>
                    <p className="text-lg font-bold text-slate-900 tabular-nums">{questions.length}</p>
                    <p className="text-xs text-slate-500">Total Soal</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-slate-900 tabular-nums">{test.durationMinutes} mnt</p>
                    <p className="text-xs text-slate-500">Batas Waktu</p>
                  </div>
                  <div>
                    <p className="text-lg font-bold text-slate-900 tabular-nums">{test.passingScore}</p>
                    <p className="text-xs text-slate-500">Passing Score</p>
                  </div>
                </div>

                {error && (
                  <div className="p-3 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
                    {error}
                  </div>
                )}

                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap *</label>
                    <input
                      type="text"
                      value={candidateName}
                      onChange={(e) => setCandidateName(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Email Aktif *</label>
                    <input
                      type="email"
                      value={candidateEmail}
                      onChange={(e) => setCandidateEmail(e.target.value)}
                      className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg"
                      required
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nomor Lamaran (opsional)
                    </label>
                    <input
                      type="text"
                      value={applicationNumber}
                      onChange={(e) => setApplicationNumber(e.target.value)}
                      placeholder="cth. APP-20270115-AB12"
                      className="w-full px-3 py-2.5 text-sm border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full py-3 text-sm font-bold text-white bg-[#083F70] rounded-xl hover:bg-[#062E54]"
                >
                  Mulai Mengerjakan Test
                </button>
              </form>
            )}

            {step === 'running' && (
              <div className="p-6 space-y-6">
                {error && (
                  <div className="p-3 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
                    {error}
                  </div>
                )}
                {questions.map((q, qIdx) => (
                  <div key={q.id} className="p-5 rounded-xl border border-slate-200 space-y-3">
                    <p className="text-sm font-bold text-slate-900">
                      {qIdx + 1}. {q.prompt}
                    </p>
                    <div className="space-y-2">
                      {q.options.map((opt, oIdx) => {
                        const selected = answers[q.id] === oIdx;
                        return (
                          <button
                            key={oIdx}
                            type="button"
                            onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                            className={`w-full text-left px-4 py-2.5 rounded-lg border text-sm transition-colors flex items-center gap-3 ${
                              selected
                                ? 'border-[#083F70] bg-blue-50 text-[#083F70] font-semibold'
                                : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                            }`}
                          >
                            <span className="font-bold">{LETTERS[oIdx]}.</span>
                            <span>{opt}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                ))}
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void submitQuiz()}
                  className="w-full inline-flex items-center justify-center gap-2 py-3 text-sm font-bold text-white bg-[#083F70] rounded-xl hover:bg-[#062E54] disabled:opacity-60"
                >
                  <Send className="w-4 h-4" />
                  {isSubmitting ? 'Mengirim Jawaban...' : 'Selesai & Kirim Jawaban'}
                </button>
              </div>
            )}

            {step === 'done' && result && (
              <div className="p-10 text-center space-y-4">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
                <h2 className="text-2xl font-bold text-slate-900">Jawaban Berhasil Dikirim</h2>
                <p className="text-sm text-slate-600">
                  Terima kasih, <strong>{candidateName}</strong>. Hasil evaluasi otomatis Anda telah dicatat oleh tim rekrutmen Karierku.
                </p>
                <div className="inline-flex flex-col items-center bg-slate-50 border border-slate-200 rounded-2xl px-8 py-5 mt-2">
                  <span className="text-xs font-semibold text-slate-500 uppercase">Skor Pilihan Ganda</span>
                  <span className="text-4xl font-bold text-[#083F70] tabular-nums mt-1">
                    {result.score} <span className="text-lg text-slate-400">/ {result.maxScore}</span>
                  </span>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
