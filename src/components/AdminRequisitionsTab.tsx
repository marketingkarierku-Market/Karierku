import { useMemo, useState, type FormEvent } from 'react';
import { Briefcase, Edit3, Plus, Trash2, X } from 'lucide-react';
import {
  APPLICATION_SOURCES,
  MONTH_SHORT_ID,
  REQUISITION_STATUS_LABELS,
  formatJobDeadlineId,
  validateJobRequisitionInput,
  type JobRequisitionFormInput,
  type JobRequisitionRecord,
  type RequisitionStatus,
} from '../types/karierku';

interface AdminRequisitionsTabProps {
  requisitions: JobRequisitionRecord[];
  isLoading: boolean;
  canWrite: boolean;
  onSaveRequisition: (data: JobRequisitionFormInput, existingId?: string) => Promise<void>;
  onDeleteRequisition: (id: string) => Promise<void>;
}

function makeDefaultForm(): JobRequisitionFormInput {
  const year = 2027;
  const rand = String(Math.floor(100 + Math.random() * 900));
  return {
    code: `REQ-${year}-${rand}`,
    title: '',
    division: '',
    subUnit: '',
    picName: 'Karierku Team',
    source: 'Website Karierku',
    targetHeadcount: 1,
    fulfilledCount: 0,
    status: 'open',
    year,
    month: 1,
    deadline: '2027-03-31',
    notes: '',
  };
}

export function AdminRequisitionsTab({
  requisitions,
  isLoading,
  canWrite,
  onSaveRequisition,
  onDeleteRequisition,
}: AdminRequisitionsTabProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<RequisitionStatus | 'all'>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<JobRequisitionFormInput>(makeDefaultForm);
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return requisitions.filter((r) => {
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (!q) return true;
      return (
        r.code.toLowerCase().includes(q) ||
        r.title.toLowerCase().includes(q) ||
        r.division.toLowerCase().includes(q) ||
        r.picName.toLowerCase().includes(q)
      );
    });
  }, [requisitions, search, statusFilter]);

  const totals = useMemo(() => {
    const target = requisitions.reduce((acc, r) => acc + r.targetHeadcount, 0);
    const fulfilled = requisitions.reduce((acc, r) => acc + r.fulfilledCount, 0);
    return { target, fulfilled, pct: target > 0 ? Math.round((fulfilled / target) * 100) : 0 };
  }, [requisitions]);

  const openCreate = () => {
    setEditingId(null);
    setForm(makeDefaultForm());
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (req: JobRequisitionRecord) => {
    setEditingId(req.id);
    setForm({
      code: req.code,
      title: req.title,
      division: req.division,
      subUnit: req.subUnit,
      picName: req.picName,
      source: req.source,
      targetHeadcount: req.targetHeadcount,
      fulfilledCount: req.fulfilledCount,
      status: req.status,
      year: req.year,
      month: req.month,
      deadline: req.deadline,
      notes: req.notes,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const cleaned: JobRequisitionFormInput = {
      ...form,
      code: form.code.trim().toUpperCase(),
      title: form.title.trim(),
      division: form.division.trim(),
      subUnit: form.subUnit.trim(),
      picName: form.picName.trim(),
      source: form.source.trim(),
      notes: form.notes.trim(),
      targetHeadcount: Number.parseInt(String(form.targetHeadcount), 10) || 1,
      fulfilledCount: Number.parseInt(String(form.fulfilledCount), 10) || 0,
      year: Number.parseInt(String(form.year), 10) || 2027,
      month: Number.parseInt(String(form.month), 10) || 1,
    };
    const err = validateJobRequisitionInput(cleaned);
    if (err) {
      setFormError(err);
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      await onSaveRequisition(cleaned, editingId ?? undefined);
      setModalOpen(false);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'Gagal menyimpan requisition.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Kebutuhan Rekrutmen (Requisitions)
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Pantau kuota headcount per divisi, PIC rekrutmen, dan progres pemenuhan kandidat.
          </p>
        </div>

        {canWrite && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Requisition Baru
          </button>
        )}
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Total Requisition</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-slate-900">
            {requisitions.length}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Target vs Terpenuhi</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-[#083F70]">
            {totals.fulfilled} <span className="text-base text-slate-400">/ {totals.target}</span>
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <p className="text-xs font-medium text-slate-500">Rata-rata Pemenuhan</p>
          <p className="mt-1 text-2xl font-bold font-mono tabular-nums text-emerald-700">
            {totals.pct}%
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center gap-3">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari kode REQ, posisi, divisi, atau PIC..."
          className="flex-1 min-w-[220px] px-3.5 py-2 text-sm bg-slate-50 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#083F70]/25"
        />
        <select
          aria-label="Filter status requisition"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as RequisitionStatus | 'all')}
          className="px-3 py-2 text-xs bg-slate-50 border border-slate-300 rounded-lg"
        >
          <option value="all">Semua Status</option>
          {(['open', 'on_progress', 'fulfilled'] as RequisitionStatus[]).map((st) => (
            <option key={st} value={st}>
              {REQUISITION_STATUS_LABELS[st]}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-sm text-slate-500">Memuat kebutuhan rekrutmen...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Briefcase className="w-8 h-8 text-slate-400 mx-auto" />
            <p className="text-sm font-semibold text-slate-800">Belum ada data requisition</p>
            <p className="text-xs text-slate-500">
              Tambahkan kebutuhan headcount baru untuk mulai melacak pemenuhan di Dashboard Rekrutmen.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[900px] text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                  <th className="py-3 px-5">Requisition</th>
                  <th className="py-3 px-4">Organisasi</th>
                  <th className="py-3 px-4">PIC / Sumber</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 w-48">Pemenuhan</th>
                  <th className="py-3 px-5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((req) => {
                  const pct =
                    req.targetHeadcount > 0
                      ? Math.min(100, Math.round((req.fulfilledCount / req.targetHeadcount) * 100))
                      : 0;
                  return (
                    <tr key={req.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-5">
                        <p className="font-semibold text-slate-900">{req.title}</p>
                        <p className="text-[11px] font-mono text-slate-500 mt-0.5 tabular-nums">
                          {req.code} · {MONTH_SHORT_ID[req.month - 1] ?? req.month} {req.year} · s/d{' '}
                          {formatJobDeadlineId(req.deadline)}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        <p className="font-medium">{req.division}</p>
                        {req.subUnit && <p className="text-slate-500">{req.subUnit}</p>}
                      </td>
                      <td className="py-3 px-4 text-slate-700">
                        <p>{req.picName}</p>
                        <p className="text-slate-500">{req.source || '—'}</p>
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-semibold ${
                            req.status === 'fulfilled'
                              ? 'text-emerald-700'
                              : req.status === 'on_progress'
                                ? 'text-amber-700'
                                : 'text-[#083F70]'
                          }`}
                        >
                          {REQUISITION_STATUS_LABELS[req.status]}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="flex items-center justify-between text-[11px] font-mono tabular-nums mb-1">
                          <span className="font-semibold text-slate-800">
                            {req.fulfilledCount} / {req.targetHeadcount}
                          </span>
                          <span className="text-slate-500">{pct}%</span>
                        </div>
                        <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              pct >= 100 ? 'bg-emerald-600' : 'bg-[#F5A600]'
                            }`}
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </td>
                      <td className="py-3 px-5 text-right whitespace-nowrap">
                        {canWrite ? (
                          <div className="inline-flex items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => openEdit(req)}
                              className="inline-flex items-center gap-1 text-[#083F70] font-semibold hover:underline cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              Ubah
                            </button>
                            {confirmDeleteId === req.id ? (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => {
                                    void onDeleteRequisition(req.id);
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
                                onClick={() => setConfirmDeleteId(req.id)}
                                className="text-slate-400 hover:text-red-600 cursor-pointer"
                                aria-label={`Hapus ${req.code}`}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal Form */}
      {modalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full max-w-xl max-h-[90vh] overflow-y-auto bg-white rounded-2xl border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {editingId ? 'Ubah Kebutuhan Rekrutmen' : 'Requisition Baru'}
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

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Kode *</label>
                  <input
                    type="text"
                    required
                    value={form.code}
                    onChange={(e) => setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Posisi yang Dibutuhkan *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Divisi *</label>
                  <input
                    type="text"
                    required
                    placeholder="HR & GA / Marketing / IT"
                    value={form.division}
                    onChange={(e) => setForm((p) => ({ ...p, division: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Sub-Unit</label>
                  <input
                    type="text"
                    value={form.subUnit}
                    onChange={(e) => setForm((p) => ({ ...p, subUnit: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">PIC *</label>
                  <input
                    type="text"
                    required
                    value={form.picName}
                    onChange={(e) => setForm((p) => ({ ...p, picName: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Sumber Utama</label>
                  <select
                    value={form.source}
                    onChange={(e) => setForm((p) => ({ ...p, source: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {APPLICATION_SOURCES.map((src) => (
                      <option key={src} value={src}>
                        {src}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Target HC *</label>
                  <input
                    type="number"
                    min={1}
                    max={1000}
                    value={form.targetHeadcount}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, targetHeadcount: Number(e.target.value) || 1 }))
                    }
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Terpenuhi</label>
                  <input
                    type="number"
                    min={0}
                    max={1000}
                    value={form.fulfilledCount}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, fulfilledCount: Number(e.target.value) || 0 }))
                    }
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Status</label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((p) => ({ ...p, status: e.target.value as RequisitionStatus }))
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="open">Open</option>
                    <option value="on_progress">On Progress</option>
                    <option value="fulfilled">Fulfilled</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Deadline *</label>
                  <input
                    type="date"
                    required
                    value={form.deadline}
                    onChange={(e) => setForm((p) => ({ ...p, deadline: e.target.value }))}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan</label>
                <textarea
                  rows={2}
                  maxLength={800}
                  value={form.notes}
                  onChange={(e) => setForm((p) => ({ ...p, notes: e.target.value }))}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>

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
                  {saving ? 'Menyimpan...' : 'Simpan Requisition'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
