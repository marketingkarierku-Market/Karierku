import { useMemo, useState, type FormEvent } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Download,
  Edit3,
  Eye,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  CUSTOM_FIELD_TYPE_LABELS,
  CUSTOM_FORM_CATEGORIES,
  exportCustomFormSubmissionsCsv,
  formatTimestampId,
  parseCustomFormFields,
  validateCustomFormInput,
  type CustomFieldType,
  type CustomFormCategory,
  type CustomFormField,
  type CustomFormInput,
  type CustomFormRecord,
  type CustomFormSubmissionRecord,
} from '../types/karierku';

interface AdminCustomFormsTabProps {
  forms: CustomFormRecord[];
  formsLoading: boolean;
  submissions: CustomFormSubmissionRecord[];
  submissionsLoading: boolean;
  canWrite: boolean;
  onSaveForm: (data: CustomFormInput, existingId?: string) => Promise<void>;
  onToggleFormActive: (form: CustomFormRecord) => Promise<void>;
  onDeleteForm: (id: string) => Promise<void>;
  onDeleteSubmission: (id: string) => Promise<void>;
  onPreviewForm: (form: CustomFormRecord) => void;
  onNotify: (msg: string) => void;
}

const FIELD_TYPES = Object.keys(CUSTOM_FIELD_TYPE_LABELS) as CustomFieldType[];

function makeBlankField(idx: number): CustomFormField {
  return {
    id: `f-${Date.now().toString(36)}-${idx}`,
    label: '',
    type: 'text',
    required: false,
    placeholder: '',
    options: [],
  };
}

export function AdminCustomFormsTab({
  forms,
  formsLoading,
  submissions,
  submissionsLoading,
  canWrite,
  onSaveForm,
  onToggleFormActive,
  onDeleteForm,
  onDeleteSubmission,
  onPreviewForm,
  onNotify,
}: AdminCustomFormsTabProps) {
  const [subTab, setSubTab] = useState<'forms' | 'responses'>('forms');
  const [filterFormId, setFilterFormId] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CustomFormRecord | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<CustomFormCategory>('Rekrutmen');
  const [isActive, setIsActive] = useState(true);
  const [fields, setFields] = useState<CustomFormField[]>([makeBlankField(1)]);
  const [optionsDraft, setOptionsDraft] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [selectedSub, setSelectedSub] = useState<CustomFormSubmissionRecord | null>(null);

  const subCounts = useMemo(() => {
    const map = new Map<string, number>();
    submissions.forEach((s) => map.set(s.formId, (map.get(s.formId) ?? 0) + 1));
    return map;
  }, [submissions]);

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return submissions.filter((s) => {
      if (filterFormId !== 'all' && s.formId !== filterFormId) return false;
      if (
        q &&
        !s.respondentName.toLowerCase().includes(q) &&
        !s.respondentEmail.toLowerCase().includes(q) &&
        !s.formTitle.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [submissions, filterFormId, searchQuery]);

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setDescription('');
    setCategory('Rekrutmen');
    setIsActive(true);
    const initial = makeBlankField(1);
    setFields([initial]);
    setOptionsDraft({});
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (form: CustomFormRecord) => {
    setEditing(form);
    setTitle(form.title);
    setDescription(form.description);
    setCategory(form.category);
    setIsActive(form.isActive);
    const parsed = parseCustomFormFields(form.fieldsJson);
    const list = parsed.length > 0 ? parsed : [makeBlankField(1)];
    setFields(list);
    const drafts: Record<string, string> = {};
    list.forEach((f) => {
      drafts[f.id] = f.options.join(', ');
    });
    setOptionsDraft(drafts);
    setFormError(null);
    setModalOpen(true);
  };

  const moveField = (index: number, delta: -1 | 1) => {
    const nextIdx = index + delta;
    if (nextIdx < 0 || nextIdx >= fields.length) return;
    setFields((prev) => {
      const copy = [...prev];
      const temp = copy[index];
      copy[index] = copy[nextIdx];
      copy[nextIdx] = temp;
      return copy;
    });
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    const normalizedFields = fields.map((f) => ({
      ...f,
      label: f.label.trim(),
      placeholder: f.placeholder.trim(),
      options: ['select', 'radio', 'checkbox'].includes(f.type)
        ? (optionsDraft[f.id] ?? f.options.join(', '))
            .split(',')
            .map((s) => s.trim())
            .filter(Boolean)
        : [],
    }));
    const payload: CustomFormInput = {
      title,
      description,
      category,
      fields: normalizedFields,
      isActive,
    };
    const err = validateCustomFormInput(payload);
    if (err) {
      setFormError(err);
      return;
    }
    setIsSaving(true);
    setFormError(null);
    try {
      await onSaveForm(payload, editing?.id);
      setModalOpen(false);
    } catch {
      setFormError('Gagal menyimpan formulir ke Firestore.');
    } finally {
      setIsSaving(false);
    }
  };

  const copyShareLink = (formId: string) => {
    const url = `${window.location.origin}${window.location.pathname}#form/${formId}`;
    navigator.clipboard?.writeText(url).then(
      () => onNotify('Tautan formulir berhasil disalin ke clipboard.'),
      () => onNotify(`Salin tautan ini: ${url}`),
    );
  };

  const handleExportSelectedForm = () => {
    const targetForm = forms.find((f) => f.id === filterFormId);
    if (!targetForm) {
      onNotify('Pilih satu formulir pada filter terlebih dahulu untuk export CSV.');
      return;
    }
    exportCustomFormSubmissionsCsv(
      targetForm.title,
      parseCustomFormFields(targetForm.fieldsJson),
      filteredSubmissions,
    );
  };

  const renderAnswersList = (sub: CustomFormSubmissionRecord) => {
    const formDef = forms.find((f) => f.id === sub.formId);
    const parsedFields = formDef ? parseCustomFormFields(formDef.fieldsJson) : [];
    let ansObj: Record<string, string> = {};
    try {
      const parsed = JSON.parse(sub.answersJson);
      if (parsed && typeof parsed === 'object') ansObj = parsed as Record<string, string>;
    } catch {
      ansObj = {};
    }
    if (parsedFields.length > 0) {
      return (
        <div className="space-y-3">
          {parsedFields.map((f) => (
            <div key={f.id} className="bg-slate-50 border border-slate-200 rounded-lg p-3">
              <p className="text-xs font-semibold text-slate-500">{f.label}</p>
              <p className="text-sm text-slate-900 mt-1 whitespace-pre-wrap">
                {ansObj[f.id] || '—'}
              </p>
            </div>
          ))}
        </div>
      );
    }
    return (
      <div className="space-y-2">
        {Object.entries(ansObj).map(([k, v]) => (
          <div key={k} className="bg-slate-50 border border-slate-200 rounded-lg p-3">
            <p className="text-xs font-semibold text-slate-500">{k}</p>
            <p className="text-sm text-slate-900 mt-1 whitespace-pre-wrap">{String(v || '—')}</p>
          </div>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Form Custom</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Bangun formulir dinamis untuk survei kandidat, feedback pelatihan, atau pendaftaran khusus.
          </p>
        </div>
        {canWrite && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54]"
          >
            <Plus className="w-4 h-4" />
            Buat Formulir
          </button>
        )}
      </div>

      {/* Sub-tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200">
        <button
          type="button"
          onClick={() => setSubTab('forms')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
            subTab === 'forms'
              ? 'border-[#083F70] text-[#083F70]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Daftar Form ({forms.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('responses')}
          className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
            subTab === 'responses'
              ? 'border-[#083F70] text-[#083F70]'
              : 'border-transparent text-slate-500 hover:text-slate-800'
          }`}
        >
          Respons Masuk ({submissions.length})
        </button>
      </div>

      {subTab === 'forms' ? (
        formsLoading ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
            Memuat daftar formulir...
          </div>
        ) : forms.length === 0 ? (
          <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-slate-500 text-sm">
            Belum ada formulir custom. Klik &ldquo;Buat Formulir&rdquo; untuk memulai.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {forms.map((form) => {
              const count = subCounts.get(form.id) ?? 0;
              return (
                <div
                  key={form.id}
                  className="bg-white rounded-xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-[#083F70] bg-blue-50 px-2.5 py-0.5 rounded-md">
                        {form.category}
                      </span>
                      <span
                        className={`text-xs font-semibold px-2 py-0.5 rounded-md ${
                          form.isActive ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                        }`}
                      >
                        {form.isActive ? 'Aktif' : 'Nonaktif'}
                      </span>
                    </div>
                    <h3 className="mt-3 text-base font-bold text-slate-900 line-clamp-2">{form.title}</h3>
                    {form.description && (
                      <p className="mt-1 text-xs text-slate-500 line-clamp-2">{form.description}</p>
                    )}
                    <div className="mt-4 grid grid-cols-2 gap-2 text-center bg-slate-50 rounded-lg p-2.5 border border-slate-100">
                      <div>
                        <p className="text-sm font-bold text-slate-900 tabular-nums">{form.fieldCount}</p>
                        <p className="text-[11px] text-slate-500">Field</p>
                      </div>
                      <div>
                        <p className="text-sm font-bold text-slate-900 tabular-nums">{count}</p>
                        <p className="text-[11px] text-slate-500">Respons</p>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => copyShareLink(form.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#083F70] bg-blue-50 rounded-lg hover:bg-blue-100"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      Salin Link
                    </button>
                    <button
                      type="button"
                      onClick={() => onPreviewForm(form)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 rounded-lg hover:bg-slate-200"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      Preview
                    </button>
                    {canWrite && (
                      <div className="ml-auto flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void onToggleFormActive(form)}
                          className="px-2 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 rounded-lg"
                        >
                          {form.isActive ? 'Tutup' : 'Buka'}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(form)}
                          className="p-1.5 text-slate-500 hover:text-[#083F70] hover:bg-slate-100 rounded-lg"
                          aria-label="Edit formulir"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (window.confirm(`Hapus formulir "${form.title}"?`)) {
                              void onDeleteForm(form.id);
                            }
                          }}
                          className="p-1.5 text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg"
                          aria-label="Hapus formulir"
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
                placeholder="Cari responden atau judul form..."
                className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <select
              value={filterFormId}
              onChange={(e) => setFilterFormId(e.target.value)}
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Semua Formulir</option>
              {forms.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.title}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleExportSelectedForm}
              disabled={filterFormId === 'all' || filteredSubmissions.length === 0}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              Export CSV
            </button>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm text-left">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">Responden</th>
                    <th className="px-4 py-3">Formulir</th>
                    <th className="px-4 py-3">Waktu Kirim</th>
                    <th className="px-4 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {submissionsLoading ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                        Memuat respons masuk...
                      </td>
                    </tr>
                  ) : filteredSubmissions.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-10 text-center text-slate-500">
                        Belum ada respons yang masuk.
                      </td>
                    </tr>
                  ) : (
                    filteredSubmissions.map((sub) => (
                      <tr key={sub.id} className="hover:bg-slate-50">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-slate-900">{sub.respondentName}</p>
                          <p className="text-xs text-slate-500">{sub.respondentEmail || '—'}</p>
                        </td>
                        <td className="px-4 py-3 text-slate-700">{sub.formTitle}</td>
                        <td className="px-4 py-3 text-xs text-slate-500 whitespace-nowrap">
                          {formatTimestampId(sub.createdAt)}
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSelectedSub(sub)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-[#083F70] bg-blue-50 rounded-lg hover:bg-blue-100"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            Lihat
                          </button>
                          {canWrite && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm(`Hapus respons milik ${sub.respondentName}?`)) {
                                  void onDeleteSubmission(sub.id);
                                }
                              }}
                              className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg ml-1"
                              aria-label="Hapus respons"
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

      {/* Builder Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-3xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-white z-10">
              <h3 className="text-lg font-bold text-slate-900">
                {editing ? 'Edit Formulir Custom' : 'Buat Formulir Custom'}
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
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Judul Formulir</label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="cth. Evaluasi Webinar Karier 2027"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kategori</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as CustomFormCategory)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {CUSTOM_FORM_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end pb-2">
                  <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                      className="rounded border-slate-300"
                    />
                    Aktif (menerima respons)
                  </label>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Deskripsi</label>
                  <textarea
                    rows={2}
                    maxLength={600}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="space-y-3 pt-3 border-t border-slate-200">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-slate-900">
                    Struktur Field ({fields.length} / 25)
                  </h4>
                  <button
                    type="button"
                    disabled={fields.length >= 25}
                    onClick={() => setFields((prev) => [...prev, makeBlankField(prev.length + 1)])}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#083F70] bg-blue-50 rounded-lg hover:bg-blue-100 disabled:opacity-50"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Field
                  </button>
                </div>

                {fields.map((f, idx) => (
                  <div key={f.id} className="p-4 rounded-xl border border-slate-200 bg-slate-50 space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#083F70]">Field #{idx + 1}</span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveField(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                          aria-label="Naikkan urutan"
                        >
                          <ArrowUp className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveField(idx, 1)}
                          disabled={idx === fields.length - 1}
                          className="p-1 text-slate-400 hover:text-slate-700 disabled:opacity-30"
                          aria-label="Turunkan urutan"
                        >
                          <ArrowDown className="w-4 h-4" />
                        </button>
                        {fields.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setFields((prev) => prev.filter((_, i) => i !== idx))}
                            className="p-1 text-slate-400 hover:text-rose-600"
                            aria-label="Hapus field"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={f.label}
                        onChange={(e) =>
                          setFields((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, label: e.target.value } : item)),
                          )
                        }
                        placeholder="Label pertanyaan"
                        className="sm:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      />
                      <select
                        value={f.type}
                        onChange={(e) =>
                          setFields((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, type: e.target.value as CustomFieldType } : item,
                            ),
                          )
                        }
                        className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                      >
                        {FIELD_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {CUSTOM_FIELD_TYPE_LABELS[t]}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                      <input
                        type="text"
                        value={f.placeholder}
                        onChange={(e) =>
                          setFields((prev) =>
                            prev.map((item, i) =>
                              i === idx ? { ...item, placeholder: e.target.value } : item,
                            ),
                          )
                        }
                        placeholder="Placeholder (opsional)"
                        className="px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                      />
                      <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                        <input
                          type="checkbox"
                          checked={f.required}
                          onChange={(e) =>
                            setFields((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, required: e.target.checked } : item,
                              ),
                            )
                          }
                          className="rounded border-slate-300"
                        />
                        Wajib diisi
                      </label>
                    </div>
                    {['select', 'radio', 'checkbox'].includes(f.type) && (
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                          Opsi Pilihan (pisahkan dengan koma)
                        </label>
                        <input
                          type="text"
                          value={optionsDraft[f.id] ?? f.options.join(', ')}
                          onChange={(e) =>
                            setOptionsDraft((prev) => ({ ...prev, [f.id]: e.target.value }))
                          }
                          placeholder="cth. Sangat Puas, Puas, Cukup, Kurang"
                          className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg bg-white"
                        />
                      </div>
                    )}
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
                  {isSaving ? 'Menyimpan...' : 'Simpan Formulir'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Response Detail Drawer */}
      {selectedSub && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-end">
          <div className="bg-white w-full max-w-md h-full overflow-y-auto p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <h3 className="text-lg font-bold text-slate-900">{selectedSub.respondentName}</h3>
                <p className="text-xs text-slate-500">
                  {selectedSub.respondentEmail || 'Tanpa email'} · {formatTimestampId(selectedSub.createdAt)}
                </p>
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
            {renderAnswersList(selectedSub)}
          </div>
        </div>
      )}
    </div>
  );
}
