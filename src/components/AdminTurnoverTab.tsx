import { useMemo, useState, type FormEvent } from 'react';
import {
  Download,
  Edit3,
  Plus,
  Trash2,
  TrendingDown,
  TrendingUp,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  MONTH_NAMES_ID,
  MONTH_SHORT_ID,
  calcRetentionRate,
  calcTurnoverRate,
  exportTurnoverCsv,
  formatNumberId,
  validateTurnoverInput,
  type TurnoverFormInput,
  type TurnoverRecord,
} from '../types/karierku';

interface AdminTurnoverTabProps {
  records: TurnoverRecord[];
  isLoading: boolean;
  canWrite: boolean;
  onSave: (data: TurnoverFormInput, existingId?: string) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const DEFAULT_FORM: TurnoverFormInput = {
  year: 2027,
  month: 1,
  division: '',
  headcountStart: 20,
  newHires: 2,
  resignations: 1,
  headcountEnd: 21,
  voluntaryCount: 1,
  involuntaryCount: 0,
  topReason: '',
  notes: '',
};

export function AdminTurnoverTab({
  records,
  isLoading,
  canWrite,
  onSave,
  onDelete,
}: AdminTurnoverTabProps) {
  const [filterYear, setFilterYear] = useState<string>('all');
  const [filterDivision, setFilterDivision] = useState<string>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TurnoverRecord | null>(null);
  const [form, setForm] = useState<TurnoverFormInput>(DEFAULT_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const years = useMemo(() => {
    const set = new Set<number>(records.map((r) => r.year));
    return Array.from(set).sort((a, b) => b - a);
  }, [records]);

  const divisions = useMemo(() => {
    const set = new Set<string>(records.map((r) => r.division).filter(Boolean));
    return Array.from(set).sort();
  }, [records]);

  const filtered = useMemo(() => {
    return records
      .filter((r) => {
        if (filterYear !== 'all' && String(r.year) !== filterYear) return false;
        if (filterDivision !== 'all' && r.division !== filterDivision) return false;
        return true;
      })
      .sort((a, b) => b.year - a.year || b.month - a.month || a.division.localeCompare(b.division));
  }, [records, filterYear, filterDivision]);

  const stats = useMemo(() => {
    if (filtered.length === 0) {
      return {
        avgHeadcount: 0,
        totalNewHires: 0,
        totalExits: 0,
        voluntary: 0,
        involuntary: 0,
        turnoverRate: 0,
        retentionRate: 100,
      };
    }
    const sumStart = filtered.reduce((acc, r) => acc + r.headcountStart, 0);
    const sumEnd = filtered.reduce((acc, r) => acc + r.headcountEnd, 0);
    const totalNewHires = filtered.reduce((acc, r) => acc + r.newHires, 0);
    const totalExits = filtered.reduce((acc, r) => acc + r.resignations, 0);
    const voluntary = filtered.reduce((acc, r) => acc + r.voluntaryCount, 0);
    const involuntary = filtered.reduce((acc, r) => acc + r.involuntaryCount, 0);
    const avgHc = (sumStart + sumEnd) / 2;
    const turnoverRate = avgHc > 0 ? Number(((totalExits / avgHc) * 100).toFixed(1)) : 0;
    const retentionRate = Number(Math.max(0, Math.min(100, 100 - turnoverRate)).toFixed(1));
    return {
      avgHeadcount: Math.round(avgHc / filtered.length),
      totalNewHires,
      totalExits,
      voluntary,
      involuntary,
      turnoverRate,
      retentionRate,
    };
  }, [filtered]);

  const monthlyChartData = useMemo(() => {
    const map = new Map<
      string,
      { label: string; sortKey: number; start: number; end: number; exits: number; hires: number }
    >();
    filtered.forEach((r) => {
      const key = `${r.year}-${String(r.month).padStart(2, '0')}`;
      const existing = map.get(key) ?? {
        label: `${MONTH_SHORT_ID[r.month - 1] ?? r.month} ${String(r.year).slice(-2)}`,
        sortKey: r.year * 100 + r.month,
        start: 0,
        end: 0,
        exits: 0,
        hires: 0,
      };
      existing.start += r.headcountStart;
      existing.end += r.headcountEnd;
      existing.exits += r.resignations;
      existing.hires += r.newHires;
      map.set(key, existing);
    });
    return Array.from(map.values())
      .sort((a, b) => a.sortKey - b.sortKey)
      .map((item) => {
        const avg = (item.start + item.end) / 2;
        const tRate = avg > 0 ? Number(((item.exits / avg) * 100).toFixed(1)) : 0;
        return {
          name: item.label,
          turnover: tRate,
          retensi: Number(Math.max(0, Math.min(100, 100 - tRate)).toFixed(1)),
          keluar: item.exits,
          masuk: item.hires,
        };
      });
  }, [filtered]);

  const divisionChartData = useMemo(() => {
    const map = new Map<string, { division: string; voluntary: number; involuntary: number }>();
    filtered.forEach((r) => {
      const existing = map.get(r.division) ?? {
        division: r.division,
        voluntary: 0,
        involuntary: 0,
      };
      existing.voluntary += r.voluntaryCount;
      existing.involuntary += r.involuntaryCount;
      map.set(r.division, existing);
    });
    return Array.from(map.values())
      .sort((a, b) => b.voluntary + b.involuntary - (a.voluntary + a.involuntary))
      .slice(0, 8);
  }, [filtered]);

  const openCreate = () => {
    setEditing(null);
    setForm(DEFAULT_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEdit = (rec: TurnoverRecord) => {
    setEditing(rec);
    setForm({
      year: rec.year,
      month: rec.month,
      division: rec.division,
      headcountStart: rec.headcountStart,
      newHires: rec.newHires,
      resignations: rec.resignations,
      headcountEnd: rec.headcountEnd,
      voluntaryCount: rec.voluntaryCount,
      involuntaryCount: rec.involuntaryCount,
      topReason: rec.topReason,
      notes: rec.notes,
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const err = validateTurnoverInput(form);
    if (err) {
      setFormError(err);
      return;
    }
    setIsSaving(true);
    setFormError(null);
    try {
      await onSave(form, editing?.id);
      setModalOpen(false);
    } catch {
      setFormError('Gagal menyimpan data turnover ke Firestore.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Turnover &amp; Retensi Karyawan</h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Pantau rasio keluar-masuk karyawan, retensi per divisi, dan alasan pengunduran diri.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportTurnoverCsv(filtered)}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          {canWrite && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#083F70] rounded-lg hover:bg-[#062E54]"
            >
              <Plus className="w-4 h-4" />
              Catat Periode
            </button>
          )}
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3 bg-white p-4 rounded-xl border border-slate-200">
        <select
          value={filterYear}
          onChange={(e) => setFilterYear(e.target.value)}
          aria-label="Filter tahun"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
        >
          <option value="all">Semua Tahun</option>
          {years.map((y) => (
            <option key={y} value={String(y)}>
              {y}
            </option>
          ))}
        </select>
        <select
          value={filterDivision}
          onChange={(e) => setFilterDivision(e.target.value)}
          aria-label="Filter divisi"
          className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700"
        >
          <option value="all">Semua Divisi</option>
          {divisions.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
        <span className="text-xs text-slate-500 ml-auto tabular-nums">
          {filtered.length} catatan periode
        </span>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-[#083F70] p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Rata-rata Headcount</span>
            <Users className="w-4 h-4 text-[#083F70]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {formatNumberId(stats.avgHeadcount)}
          </p>
          <p className="mt-1 text-xs text-slate-500">+{formatNumberId(stats.totalNewHires)} karyawan baru</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-[#F5A600] p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Turnover Rate</span>
            <TrendingDown className="w-4 h-4 text-[#F5A600]" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{stats.turnoverRate}%</p>
          <p className="mt-1 text-xs text-slate-500">
            {formatNumberId(stats.totalExits)} keluar periode terpilih
          </p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-[#083F70] p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Retention Rate</span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">{stats.retentionRate}%</p>
          <p className="mt-1 text-xs text-slate-500">Persentase karyawan bertahan</p>
        </div>
        <div className="bg-white rounded-xl border border-slate-200 border-t-4 border-t-[#F5A600] p-4">
          <div className="flex items-center justify-between text-slate-500 text-xs font-medium">
            <span>Voluntary / Involuntary</span>
            <UserMinus className="w-4 h-4 text-slate-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 tabular-nums">
            {stats.voluntary} / {stats.involuntary}
          </p>
          <p className="mt-1 text-xs text-slate-500">Resign sukarela vs non-sukarela</p>
        </div>
      </div>

      {/* Charts */}
      {monthlyChartData.length > 0 && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-900">Tren Turnover &amp; Retensi (%)</h3>
            <p className="text-xs text-slate-500 mb-4">Perbandingan persentase bulanan</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlyChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                  <YAxis unit="%" tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="retensi" name="Retensi (%)" stroke="#083F70" strokeWidth={2.5} />
                  <Line type="monotone" dataKey="turnover" name="Turnover (%)" stroke="#F5A600" strokeWidth={2.5} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5">
            <h3 className="text-sm font-bold text-slate-900">Exit per Divisi</h3>
            <p className="text-xs text-slate-500 mb-4">Voluntary vs Involuntary exit</p>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={divisionChartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="division" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                  <Tooltip />
                  <Legend />
                  <Bar dataKey="voluntary" name="Voluntary" stackId="a" fill="#F5A600" radius={[0, 0, 0, 0]} />
                  <Bar dataKey="involuntary" name="Involuntary" stackId="a" fill="#083F70" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600 uppercase">
              <tr>
                <th className="px-4 py-3">Periode</th>
                <th className="px-4 py-3">Divisi</th>
                <th className="px-4 py-3 text-right">Awal</th>
                <th className="px-4 py-3 text-right">Masuk</th>
                <th className="px-4 py-3 text-right">Keluar (V/I)</th>
                <th className="px-4 py-3 text-right">Akhir</th>
                <th className="px-4 py-3 text-right">Turnover</th>
                <th className="px-4 py-3 text-right">Retensi</th>
                <th className="px-4 py-3">Alasan Utama</th>
                {canWrite && <th className="px-4 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {isLoading ? (
                <tr>
                  <td colSpan={canWrite ? 10 : 9} className="px-4 py-10 text-center text-slate-500">
                    Memuat data turnover &amp; retensi...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={canWrite ? 10 : 9} className="px-4 py-10 text-center text-slate-500">
                    Belum ada catatan turnover &amp; retensi. Klik &ldquo;Catat Periode&rdquo; untuk mulai mencatat.
                  </td>
                </tr>
              ) : (
                filtered.map((rec) => {
                  const tRate = calcTurnoverRate(rec);
                  const rRate = calcRetentionRate(rec);
                  return (
                    <tr key={rec.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3 font-medium text-slate-900 whitespace-nowrap">
                        {MONTH_NAMES_ID[rec.month - 1] ?? rec.month} {rec.year}
                      </td>
                      <td className="px-4 py-3 text-slate-700">{rec.division}</td>
                      <td className="px-4 py-3 text-right tabular-nums">{rec.headcountStart}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-emerald-700">+{rec.newHires}</td>
                      <td className="px-4 py-3 text-right tabular-nums text-rose-700">
                        {rec.resignations}{' '}
                        <span className="text-xs text-slate-400">
                          ({rec.voluntaryCount}/{rec.involuntaryCount})
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-medium">{rec.headcountEnd}</td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-amber-700">
                        {tRate}%
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums font-semibold text-[#083F70]">
                        {rRate}%
                      </td>
                      <td className="px-4 py-3 text-slate-600 max-w-[200px] truncate" title={rec.topReason}>
                        {rec.topReason || '—'}
                      </td>
                      {canWrite && (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => openEdit(rec)}
                            aria-label="Edit catatan"
                            className="p-1.5 text-slate-500 hover:text-[#083F70] rounded-lg hover:bg-slate-100"
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Hapus data turnover ${rec.division} (${rec.month}/${rec.year})?`)) {
                                void onDelete(rec.id);
                              }
                            }}
                            aria-label="Hapus catatan"
                            className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-rose-50 ml-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      )}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 sticky top-0 bg-white">
              <h3 className="text-lg font-bold text-slate-900">
                {editing ? 'Edit Catatan Turnover' : 'Catat Turnover & Retensi'}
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
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && (
                <div className="p-3 text-sm text-rose-700 bg-rose-50 border border-rose-200 rounded-lg">
                  {formError}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Tahun</label>
                  <input
                    type="number"
                    min={2020}
                    max={2035}
                    value={form.year}
                    onChange={(e) => setForm((f) => ({ ...f, year: Number(e.target.value) }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Bulan</label>
                  <select
                    value={form.month}
                    onChange={(e) => setForm((f) => ({ ...f, month: Number(e.target.value) }))}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                  >
                    {MONTH_NAMES_ID.map((m, idx) => (
                      <option key={m} value={idx + 1}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Divisi</label>
                  <input
                    type="text"
                    value={form.division}
                    onChange={(e) => setForm((f) => ({ ...f, division: e.target.value }))}
                    placeholder="cth. Operasional"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Headcount Awal</label>
                  <input
                    type="number"
                    min={0}
                    value={form.headcountStart}
                    onChange={(e) => {
                      const v = Math.max(0, Math.trunc(Number(e.target.value) || 0));
                      setForm((f) => ({
                        ...f,
                        headcountStart: v,
                        headcountEnd: Math.max(0, v + f.newHires - f.resignations),
                      }));
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Karyawan Baru</label>
                  <input
                    type="number"
                    min={0}
                    value={form.newHires}
                    onChange={(e) => {
                      const v = Math.max(0, Math.trunc(Number(e.target.value) || 0));
                      setForm((f) => ({
                        ...f,
                        newHires: v,
                        headcountEnd: Math.max(0, f.headcountStart + v - f.resignations),
                      }));
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Total Keluar</label>
                  <input
                    type="number"
                    min={0}
                    value={form.resignations}
                    onChange={(e) => {
                      const v = Math.max(0, Math.trunc(Number(e.target.value) || 0));
                      setForm((f) => ({
                        ...f,
                        resignations: v,
                        headcountEnd: Math.max(0, f.headcountStart + f.newHires - v),
                      }));
                    }}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Voluntary</label>
                  <input
                    type="number"
                    min={0}
                    value={form.voluntaryCount}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        voluntaryCount: Math.max(0, Math.trunc(Number(e.target.value) || 0)),
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Involuntary</label>
                  <input
                    type="number"
                    min={0}
                    value={form.involuntaryCount}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        involuntaryCount: Math.max(0, Math.trunc(Number(e.target.value) || 0)),
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Headcount Akhir</label>
                  <input
                    type="number"
                    min={0}
                    value={form.headcountEnd}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        headcountEnd: Math.max(0, Math.trunc(Number(e.target.value) || 0)),
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-slate-50"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Alasan Utama Exit</label>
                <input
                  type="text"
                  maxLength={160}
                  value={form.topReason}
                  onChange={(e) => setForm((f) => ({ ...f, topReason: e.target.value }))}
                  placeholder="cth. Peluang karier baru, kompensasi, relokasi"
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Catatan Retensi</label>
                <textarea
                  rows={2}
                  maxLength={800}
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-slate-200">
                <p className="text-xs text-slate-500 tabular-nums">
                  Estimasi Turnover: <strong>{calcTurnoverRate(form)}%</strong> · Retensi:{' '}
                  <strong>{calcRetentionRate(form)}%</strong>
                </p>
                <div className="flex items-center gap-2">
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
                    {isSaving ? 'Menyimpan...' : 'Simpan'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
