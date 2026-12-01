import { useEffect, useState } from 'react';
import { nutritionReportsApi } from '@/api/endpoints';
import type { NutritionReport, NutritionStats } from '@/types/api.types';
import StatCard from '@/components/ui/StatCard';
import { downloadCsv } from '@/api/client';
import { Download, Info, CheckCircle2, AlertCircle, AlertTriangle, UtensilsCrossed } from 'lucide-react';

const SASARAN_FILTER_OPTIONS = [
  { id: '', label: 'Semua Sasaran' },
  { id: 'balita', label: 'Balita (1-3 th)' },
  { id: 'tk_paud', label: 'TK/PAUD (4-6 th)' },
  { id: 'sd_1_3', label: 'MI/SD Kelas 1-3' },
  { id: 'sd_4_6', label: 'MI/SD Kelas 4-6' },
  { id: 'smp_mts', label: 'SMP/MTs' },
  { id: 'sma_smk', label: 'MA/SMA/SMK' },
  { id: 'ibu_hamil', label: 'Ibu Hamil' },
  { id: 'ibu_menyusui', label: 'Ibu Menyusui' },
];

export default function NutritionPage() {
  const [stats, setStats] = useState<NutritionStats | null>(null);
  const [records, setRecords] = useState<NutritionReport[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [sasaran, setSasaran] = useState('');
  const LIMIT = 15;

  const load = async () => {
    setIsLoading(true);
    setError('');
    try {
      const [statsRes, listRes] = await Promise.all([
        nutritionReportsApi.stats({ startDate: startDate || undefined, endDate: endDate || undefined }),
        nutritionReportsApi.list({
          startDate: startDate || undefined,
          endDate: endDate || undefined,
          akgTarget: sasaran || undefined,
          page,
          limit: LIMIT,
        }),
      ]);
      setStats(statsRes.data.data);
      setRecords(listRes.data.data.records);
      setTotal(listRes.data.data.total);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Gagal memuat data laporan gizi menu');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { load(); }, [startDate, endDate, sasaran, page]);

  const handleExport = () => {
    const params: Record<string, string> = {};
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    downloadCsv('/nutrition-reports/export', 'laporan_gizi_menu_mbg.csv', params);
  };

  const totalPages = Math.ceil(total / LIMIT);

  const renderStatusBadge = (status: string) => {
    switch (status) {
      case 'dalam_rentang':
      case 'terpenuhi':
        return <span className="badge badge--green">Sesuai Target</span>;
      case 'di_bawah':
        return <span className="badge badge--yellow">Di Bawah Target</span>;
      case 'di_atas':
        return <span className="badge badge--red">Di Atas Target</span>;
      default:
        return <span className="badge badge--gray">{status}</span>;
    }
  };

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1 className="page__title">Laporan Gizi Menu MBG</h1>
          <p className="page__subtitle">Evaluasi pemenuhan target AKG per makan (30-35% AKG Harian) per sekolah dan tanggal</p>
        </div>
        <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
          <input
            id="nutrition-start-date" type="date"
            className="form-input form-input--sm" value={startDate}
            onChange={(e) => { setStartDate(e.target.value); setPage(1); }}
          />
          <span>s/d</span>
          <input
            id="nutrition-end-date" type="date"
            className="form-input form-input--sm" value={endDate}
            onChange={(e) => { setEndDate(e.target.value); setPage(1); }}
          />
          <button id="nutrition-export-btn" className="btn btn--secondary" onClick={handleExport}>
            <Download size={16} /> CSV
          </button>
        </div>
      </div>

      {/* Pemberitahuan Resmi Permenkes */}
      <div className="alert alert--info" style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
        <Info size={18} style={{ marginTop: 2, flexShrink: 0 }} />
        <span>
          <strong>Pemberitahuan Resmi:</strong> Status berlaku untuk satu kali makan MBG (30-35% AKG harian Permenkes 28/2019),
          bukan kecukupan gizi seharian. Nilai gizi dihitung berdasarkan porsi gram makanan yang disusun oleh Admin SPPG.
        </span>
      </div>

      {error && <div className="alert alert--error">{error}</div>}

      {/* Stats cards */}
      {stats && (
        <div className="stat-grid">
          <StatCard label="Total Jadwal Menu" value={stats.totalMenusScheduled ?? stats.totalScans ?? 0} color="blue" />
          <StatCard label="Memenuhi Target" value={`${stats.persentaseMemenuhiTarget ?? 100}%`} color="green" />
          <StatCard label="Rata-rata Kalori" value={`${stats.avgCalories} kkal`} color="orange" />
          <StatCard label="Rata-rata Protein" value={`${stats.avgProtein} g`} color="purple" />
          <StatCard label="Rata-rata Karbo" value={`${stats.avgCarbs} g`} color="red" />
        </div>
      )}

      {/* Filter Sasaran */}
      <div className="filter-bar">
        <select
          id="nutrition-akg-filter"
          className="form-input form-input--sm"
          value={sasaran}
          onChange={(e) => { setSasaran(e.target.value); setPage(1); }}
        >
          {SASARAN_FILTER_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>{opt.label}</option>
          ))}
        </select>
      </div>

      {/* Table Laporan Gizi Menu */}
      <div className="table-card">
        {isLoading ? (
          <div className="loading-state"><div className="spinner" /></div>
        ) : (
          <>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Sekolah / Lembaga</th>
                    <th>Jenjang</th>
                    <th>Sasaran AKG</th>
                    <th>Total Energi</th>
                    <th>Status Energi</th>
                    <th>Kriteria Terpenuhi</th>
                    <th>Komposisi Menu Makanan</th>
                  </tr>
                </thead>
                <tbody>
                  {records.length === 0 ? (
                    <tr>
                      <td colSpan={8} style={{ textAlign: 'center', color: '#6b7280', padding: 24 }}>
                        Belum ada data menu untuk rentang tanggal atau sasaran ini.
                      </td>
                    </tr>
                  ) : records.map((r) => (
                    <tr key={r.id}>
                      <td>{r.date} ({r.dayName})</td>
                      <td><strong>{r.school.name}</strong></td>
                      <td>{r.school.level ?? '—'}</td>
                      <td>{r.sasaranLabel}</td>
                      <td><strong>{r.nutrition.calories} kkal</strong></td>
                      <td>{renderStatusBadge(r.statusEnergi)}</td>
                      <td>
                        <span className={`badge ${r.kriteriaTerpenuhi >= 6 ? 'badge--green' : r.kriteriaTerpenuhi >= 4 ? 'badge--yellow' : 'badge--red'}`}>
                          {r.kriteriaTerpenuhi} / 7
                        </span>
                      </td>
                      <td>
                        {r.foods && r.foods.length > 0
                          ? r.foods.map((f) => `${f.name} (${f.portionGram}g)`).join(' + ')
                          : '—'
                        }
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="pagination">
              <span>Total: {total} jadwal menu terdaftar · Target 30-35% AKG Harian</span>
              <div className="pagination__controls">
                <button
                  className="btn btn--ghost btn--sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >‹</button>
                <span>{page} / {totalPages || 1}</span>
                <button
                  className="btn btn--ghost btn--sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >›</button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
