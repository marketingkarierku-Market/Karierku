import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { ArrowLeft, CheckCircle2, Send } from 'lucide-react';
import {
  parseCustomFormFields,
  type CustomFormRecord,
} from '../types/karierku';

interface PublicFormRunnerProps {
  form: CustomFormRecord | null;
  isLoading: boolean;
  onBack: () => void;
  onSubmit: (payload: {
    formId: string;
    formTitle: string;
    respondentName: string;
    respondentEmail: string;
    answersJson: string;
  }) => Promise<void>;
}

export function PublicFormRunner({
  form,
  isLoading,
  onBack,
  onSubmit,
}: PublicFormRunnerProps) {
  const fields = useMemo(
    () => (form ? parseCustomFormFields(form.fieldsJson) : []),
    [form],
  );
  const [respondentName, setRespondentName] = useState('');
  const [respondentEmail, setRespondentEmail] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [multiAnswers, setMultiAnswers] = useState<Record<string, string[]>>({});
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  useEffect(() => {
    setAnswers({});
    setMultiAnswers({});
    setError(null);
    setDone(false);
  }, [form?.id]);

  const toggleCheckbox = (fieldId: string, option: string) => {
    setMultiAnswers((prev) => {
      const curr = prev[fieldId] ?? [];
      const next = curr.includes(option)
        ? curr.filter((x) => x !== option)
        : [...curr, option];
      return { ...prev, [fieldId]: next };
    });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!form) return;
    if (respondentName.trim().length < 2) {
      setError('Nama responden minimal 2 karakter.');
      return;
    }
    if (
      respondentEmail.trim() !== '' &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(respondentEmail.trim())
    ) {
      setError('Format email tidak valid.');
      return;
    }

    const compiled: Record<string, string> = {};
    for (const f of fields) {
      const val =
        f.type === 'checkbox'
          ? (multiAnswers[f.id] ?? []).join(', ')
          : (answers[f.id] ?? '').trim();
      if (f.required && !val) {
        setError(`Pertanyaan "${f.label}" wajib diisi.`);
        return;
      }
      compiled[f.id] = val;
    }

    const serialized = JSON.stringify(compiled);
    if (serialized.length > 16000) {
      setError('Total jawaban melebihi batas ukuran penyimpanan.');
      return;
    }

    setError(null);
    setIsSubmitting(true);
    try {
      await onSubmit({
        formId: form.id,
        formTitle: form.title,
        respondentName: respondentName.trim(),
        respondentEmail: respondentEmail.trim(),
        answersJson: serialized,
      });
      setDone(true);
    } catch {
      setError('Gagal mengirim formulir. Silakan coba kembali.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 py-10 px-4">
      <div className="max-w-2xl mx-auto space-y-6">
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
            Memuat formulir...
          </div>
        ) : !form || !form.isActive ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
            <h1 className="text-xl font-bold text-slate-900">Formulir Tidak Tersedia</h1>
            <p className="text-sm text-slate-500">
              Tautan formulir ini sudah ditutup atau tidak ditemukan.
            </p>
          </div>
        ) : done ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center space-y-4">
            <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" />
            <h2 className="text-2xl font-bold text-slate-900">Respons Berhasil Terkirim</h2>
            <p className="text-sm text-slate-600">
              Terima kasih, <strong>{respondentName}</strong>. Jawaban Anda untuk{' '}
              <strong>{form.title}</strong> telah kami simpan.
            </p>
          </div>
        ) : (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
            <div className="bg-[#083F70] text-white p-6">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#F5A600]">
                {form.category}
              </p>
              <h1 className="text-xl font-bold mt-1">{form.title}</h1>
              {form.description && (
                <p className="text-sm text-blue-100 mt-2">{form.description}</p>
              )}
            </div>

            <form onSubmit={handleSubmit} className="p-6 space-y-5">
              {error && (
                <div className="p-3 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pb-4 border-b border-slate-200">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Lengkap *
                  </label>
                  <input
                    type="text"
                    value={respondentName}
                    onChange={(e) => setRespondentName(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Email (opsional)
                  </label>
                  <input
                    type="email"
                    value={respondentEmail}
                    onChange={(e) => setRespondentEmail(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {fields.map((f) => (
                <div key={f.id}>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    {f.label} {f.required && <span className="text-rose-600">*</span>}
                  </label>
                  {f.type === 'textarea' ? (
                    <textarea
                      rows={3}
                      value={answers[f.id] ?? ''}
                      onChange={(e) => setAnswers((p) => ({ ...p, [f.id]: e.target.value }))}
                      placeholder={f.placeholder}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  ) : f.type === 'select' ? (
                    <select
                      value={answers[f.id] ?? ''}
                      onChange={(e) => setAnswers((p) => ({ ...p, [f.id]: e.target.value }))}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                    >
                      <option value="">-- Pilih --</option>
                      {f.options.map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
                  ) : f.type === 'radio' ? (
                    <div className="space-y-2">
                      {f.options.map((opt) => (
                        <label key={opt} className="flex items-center gap-2 text-sm text-slate-700">
                          <input
                            type="radio"
                            name={f.id}
                            checked={(answers[f.id] ?? '') === opt}
                            onChange={() => setAnswers((p) => ({ ...p, [f.id]: opt }))}
                          />
                          {opt}
                        </label>
                      ))}
                    </div>
                  ) : f.type === 'checkbox' ? (
                    <div className="space-y-2">
                      {f.options.map((opt) => (
                        <label key={opt} className="flex items-center gap-2 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={(multiAnswers[f.id] ?? []).includes(opt)}
                            onChange={() => toggleCheckbox(f.id, opt)}
                            className="rounded border-slate-300"
                          />
                          {opt}
                        </label>
                      ))}
                    </div>
                  ) : (
                    <input
                      type={f.type}
                      value={answers[f.id] ?? ''}
                      onChange={(e) => setAnswers((p) => ({ ...p, [f.id]: e.target.value }))}
                      placeholder={f.placeholder}
                      className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    />
                  )}
                </div>
              ))}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full inline-flex items-center justify-center gap-2 py-3 text-sm font-bold text-white bg-[#083F70] rounded-xl hover:bg-[#062E54] disabled:opacity-60"
              >
                <Send className="w-4 h-4" />
                {isSubmitting ? 'Mengirim...' : 'Kirim Formulir'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
