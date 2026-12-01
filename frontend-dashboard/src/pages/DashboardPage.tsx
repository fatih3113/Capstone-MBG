import { useEffect, useState } from 'react';
import {
  BarChart, Bar, PieChart, Pie, Cell,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { dashboardApi } from '@/api/endpoints';
import { useAuth } from '@/hooks/useAuth';
import type { DashboardOverview } from '@/types/api.types';
import StatCard from '@/components/ui/StatCard';
import {
  ClipboardList, Star, MessageSquare, TrendingUp, HeartPulse, Users, Building2,
  CalendarCheck, UtensilsCrossed,
} from 'lucide-react';

const COLORS = ['#6366f1', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6'];
const STATUS_LABELS: Record<string, string> = {
  received: 'Diterima', reviewing: 'Ditinjau', considered: 'Dipertimbangkan',
  approved: 'Disetujui', rejected: 'Ditolak',
  habis: 'Habis', sebagian: 'Sebagian', hampir_tidak: 'Hampir Tidak',
  tidak_diisi: 'Tdk Diisi',
};

function fmt(d: string) {
  return new Date(d).toLocaleDateString('id-ID', {
    day: '2-digit', month: 'short', year: 'numeric',
  });
}

export default function DashboardPage() {
  const { user, isSppgAdmin } = useAuth();
  const [data, setData] = useState<DashboardOverview | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const load = async () => {
    setIsLoading(true);
    setError('');
    try {
      const res = await dashboardApi.overview({ startDate: startDate || undefined, endDate: endDate || undefined });
      setData(res.data.data);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Gagal memuat data dashboard');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const totalMenus = data?.summary.totalMenusScheduled ?? data?.summary.totalScans ?? 0;
  const targetPct = data?.summary.menusMeetingTargetPct ?? 100;

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1 className="page__title">{isSppgAdmin ? `Dashboard ${user?.sppgName ?? 'SPPG'}` : 'Dashboard MBG'}</h1>
          <p className="page__subtitle">
            {isSppgAdmin
              ? 'Ringkasan menu makanan dan sekolah binaan SPPG Anda'
              : 'Ringkasan data program Makan Bergizi Gratis'}
          </p>
        </div>
        {/* Filter tanggal */}
        <div className="date-filter">
          <input id="dashboard-start-date" type="date" className="form-input form-input--sm"
            value={startDate} onChange={(e) => setStartDate(e.target.value)} />
          <span>s/d</span>
          <input id="dashboard-end-date" type="date" className="form-input form-input--sm"
            value={endDate} onChange={(e) => setEndDate(e.target.value)} />
          <button id="dashboard-filter-btn" className="btn btn--secondary btn--sm" onClick={load}>
            Filter
          </button>
          {(startDate || endDate) && (
            <button className="btn btn--ghost btn--sm" onClick={() => { setStartDate(''); setEndDate(''); }}>
              Reset
            </button>
          )}
        </div>
      </div>

      {error && <div className="alert alert--error">{error}</div>}

      {isLoading ? (
        <div className="loading-state"><div className="spinner" /><p>Memuat data...</p></div>
      ) : data ? (
        <>
          {/* Stat Cards */}
          <div className="stat-grid">
            <StatCard label="Jadwal Menu MBG" value={totalMenus} color="blue" icon={<CalendarCheck size={20} />} />
            <StatCard label="Memenuhi Target AKG" value={`${targetPct}%`} color="green" icon={<UtensilsCrossed size={20} />} />
            <StatCard label="Rating Makanan" value={data.summary.totalFoodRatings} color="purple" icon={<Star size={20} />} />
            <StatCard label="Feedback Siswa" value={data.summary.totalFeedbacks} color="orange" icon={<MessageSquare size={20} />} />
            <StatCard
              label="Rata-rata Rating"
              value={data.summary.avgFoodRating ? `${data.summary.avgFoodRating} ⭐` : '—'}
              color="red"
              icon={<TrendingUp size={20} />}
            />
          </div>

          {/* Ringkasan per Lembaga: Sekolah & Posyandu */}
          {data.institutionSummary && (
            <>
              <h2 className="chart-card__title" style={{ margin: '1.5rem 0 .75rem' }}>
                Cakupan Lembaga Sekolah & Posyandu
              </h2>
              <div className="stat-grid">
                <StatCard label="Jumlah Sekolah" value={data.institutionSummary.sekolah.institutions}
                  color="blue" icon={<Building2 size={20} />} />
                <StatCard label="Pengguna Sekolah" value={data.institutionSummary.sekolah.users}
                  color="green" icon={<Users size={20} />} />
                <StatCard label="Jadwal Menu Sekolah" value={data.institutionSummary.sekolah.menus ?? data.institutionSummary.sekolah.scans ?? 0}
                  color="purple" icon={<CalendarCheck size={20} />} />
                <StatCard label="Jumlah Posyandu" value={data.institutionSummary.posyandu.institutions}
                  color="orange" icon={<Building2 size={20} />} />
                <StatCard label="Peserta Posyandu" value={data.institutionSummary.posyandu.users}
                  color="red" icon={<HeartPulse size={20} />} />
                <StatCard label="Jadwal Menu Posyandu" value={data.institutionSummary.posyandu.menus ?? data.institutionSummary.posyandu.scans ?? 0}
                  color="purple" icon={<CalendarCheck size={20} />} />
              </div>
            </>
          )}

          {/* Charts row */}
          <div className="chart-grid">
            {/* Status Usulan Menu */}
            <div className="chart-card">
              <h2 className="chart-card__title">Status Usulan Menu Siswa</h2>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={data.menuRequestsByStatus.map((s) => ({ name: STATUS_LABELS[s.status] ?? s.status, value: s.count }))}
                    cx="50%" cy="50%" outerRadius={80}
                    dataKey="value" label={({ name, value }) => `${name}: ${value}`}
                  >
                    {data.menuRequestsByStatus.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>

            {/* Status Konsumsi */}
            <div className="chart-card">
              <h2 className="chart-card__title">Status Konsumsi Siswa *</h2>
              <ResponsiveContainer width="100%" height={220}>
                <PieChart>
                  <Pie
                    data={data.consumptionSummary.map((s) => ({ name: STATUS_LABELS[s.status] ?? s.status, value: s.count }))}
                    cx="50%" cy="50%" outerRadius={80}
                    dataKey="value"
                  >
                    {data.consumptionSummary.map((_, i) => (
                      <Cell key={i} fill={COLORS[i % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                  <Legend />
                </PieChart>
              </ResponsiveContainer>
              <p className="chart-card__note">* Berdasarkan laporan mandiri siswa</p>
            </div>

            {/* Top Makanan Favorit */}
            <div className="chart-card chart-card--wide">
              <h2 className="chart-card__title">Top Makanan Terbanyak Disukai</h2>
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={data.topFavorites} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" />
                  <XAxis type="number" />
                  <YAxis type="category" dataKey="foodName" width={110} />
                  <Tooltip formatter={(v: number) => [`${v} suara`, 'Total Dukungan']} />
                  <Bar dataKey="voteCount" fill="#6366f1" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Recent Menus Section */}
          <div className="table-card">
            <h2 className="table-card__title">10 Jadwal Menu MBG Terbaru</h2>
            <p className="table-card__note disclaimer">
              ℹ Status AKG resmi dievaluasi terhadap standar satu kali makan MBG (30-35% AKG Harian Permenkes 28/2019).
            </p>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tanggal</th>
                    <th>Sekolah / Lembaga</th>
                    <th>Sasaran AKG</th>
                    <th>Total Energi</th>
                    <th>Status Energi AKG</th>
                    <th>Komposisi Menu Makanan</th>
                  </tr>
                </thead>
                <tbody>
                  {data.recentMenus && data.recentMenus.length > 0 ? (
                    data.recentMenus.map((m) => (
                      <tr key={m.id}>
                        <td>{fmt(m.date)} ({m.dayName})</td>
                        <td>{m.school.name}</td>
                        <td>{m.sasaranLabel}</td>
                        <td>{m.nutrition.calories} kkal</td>
                        <td>
                          {m.statusEnergi === 'dalam_rentang' ? (
                            <span className="badge badge--green">Sesuai Target</span>
                          ) : m.statusEnergi === 'di_bawah' ? (
                            <span className="badge badge--yellow">Di Bawah Target</span>
                          ) : (
                            <span className="badge badge--red">Di Atas Target</span>
                          )}
                        </td>
                        <td>{m.foods.join(', ') || '—'}</td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} style={{ textAlign: 'center', color: '#64748b', padding: '16px' }}>
                        Belum ada jadwal menu MBG terdaftar.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : null}
    </div>
  );
}
