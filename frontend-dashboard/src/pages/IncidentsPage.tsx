import { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, AlertCircle, Clock, CheckCircle2, Search } from 'lucide-react';
import { incidentsApi } from '@/api/endpoints';
import type { IncidentItem, IncidentSummary } from '@/types/api.types';
import StatCard from '@/components/ui/StatCard';

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  OPEN: { label: 'Menunggu (OPEN)', cls: 'badge--red' },
  INVESTIGATING: { label: 'Ditangani', cls: 'badge--amber' },
  RESOLVED: { label: 'Selesai', cls: 'badge--green' },
};

const SEVERITY_BADGE: Record<string, { label: string; cls: string }> = {
  LOW: { label: 'Rendah (LOW)', cls: 'badge--blue' },
  MEDIUM: { label: 'Sedang (MEDIUM)', cls: 'badge--amber' },
  HIGH: { label: 'Tinggi (HIGH)', cls: 'badge--red' },
  CRITICAL: { label: 'Kritis (CRITICAL)', cls: 'badge--red' },
};

export default function IncidentsPage() {
  const [records, setRecords] = useState<IncidentItem[]>([]);
  const [summary, setSummary] = useState<IncidentSummary | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [severity, setSeverity] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const LIMIT = 20;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        search: search || undefined,
        status: status || undefined,
        severity: severity || undefined,
      };
      const [sumRes, listRes] = await Promise.all([
        incidentsApi.summary(params),
        incidentsApi.list({ ...params, page, limit: LIMIT }),
      ]);
      setSummary(sumRes.data.data);
      setRecords(listRes.data.data.records);
      setTotal(listRes.data.data.total);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Gagal memuat laporan insiden');
    } finally {
      setLoading(false);
    }
  }, [search, status, severity, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleStatusChange = async (
    id: string,
    nextStatus: 'OPEN' | 'INVESTIGATING' | 'RESOLVED',
  ) => {
    setUpdatingId(id);
    setError('');
    try {
      await incidentsApi.updateStatus(id, nextStatus);
      await load();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Gagal memperbarui status insiden');
    } finally {
      setUpdatingId(null);
    }
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1 className="page__title">Laporan Insiden Keamanan Pangan</h1>
          <p className="page__subtitle">
            Laporan insiden & keluhan keamanan pangan yang dikirim oleh PIC Sekolah
          </p>
        </div>
      </div>

      {summary && (
        <div className="stat-grid">
          <StatCard
            label="Total Insiden"
            value={summary.total}
            sub={`${summary.totalAffected} siswa terdampak`}
            icon={<ShieldAlert size={22} />}
            color="blue"
          />
          <StatCard
            label="Menunggu (OPEN)"
            value={summary.open}
            sub="Belum ditindaklanjuti"
            icon={<AlertCircle size={22} />}
            color="red"
          />
          <StatCard
            label="Sedang Ditangani"
            value={summary.investigating}
            sub="Dalam proses investigasi"
            icon={<Clock size={22} />}
            color="orange"
          />
          <StatCard
            label="Selesai"
            value={summary.resolved}
            sub="Sudah dituntaskan"
            icon={<CheckCircle2 size={22} />}
            color="green"
          />
        </div>
      )}

      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="filter-bar">
          <div className="filter-bar__search">
            <Search size={16} />
            <input
              type="text"
              placeholder="Cari sekolah, pelapor, atau deskripsi insiden..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
          <select
            className="form-input"
            value={status}
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}
            style={{ width: 'auto', minWidth: 160 }}
          >
            <option value="">Semua Status</option>
            <option value="OPEN">Menunggu (OPEN)</option>
            <option value="INVESTIGATING">Ditangani</option>
            <option value="RESOLVED">Selesai</option>
          </select>
          <select
            className="form-input"
            value={severity}
            onChange={(e) => { setSeverity(e.target.value); setPage(1); }}
            style={{ width: 'auto', minWidth: 160 }}
          >
            <option value="">Semua Tingkat</option>
            <option value="LOW">Rendah (LOW)</option>
            <option value="MEDIUM">Sedang (MEDIUM)</option>
            <option value="HIGH">Tinggi (HIGH)</option>
            <option value="CRITICAL">Kritis (CRITICAL)</option>
          </select>
        </div>
      </div>

      {error && <div className="alert alert--error">{error}</div>}

      <div className="card">
        {loading ? (
          <div className="loading-state">Memuat laporan insiden...</div>
        ) : records.length === 0 ? (
          <div className="empty-state">
            <ShieldAlert size={36} />
            <p>Belum ada laporan insiden yang masuk.</p>
          </div>
        ) : (
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Sekolah / Pelapor</th>
                  <th>Tingkat</th>
                  <th>Terdampak</th>
                  <th>Deskripsi Insiden</th>
                  <th>Status</th>
                  <th>Tindakan</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => {
                  const st = STATUS_BADGE[r.status] ?? { label: r.status, cls: 'badge--gray' };
                  const sv = SEVERITY_BADGE[r.severity] ?? { label: r.severity, cls: 'badge--gray' };
                  const busy = updatingId === r.id;
                  return (
                    <tr key={r.id}>
                      <td>{new Date(r.incidentDate).toLocaleDateString('id-ID', { dateStyle: 'medium' })}</td>
                      <td>
                        <strong>{r.school?.name ?? r.sppg?.nama ?? '—'}</strong>
                        <div className="text-muted" style={{ fontSize: 12 }}>
                          Pelapor: {r.reporter?.name ?? '—'}
                        </div>
                      </td>
                      <td><span className={`badge ${sv.cls}`}>{sv.label}</span></td>
                      <td>{r.affectedCount} siswa</td>
                      <td style={{ maxWidth: 280 }}>{r.description}</td>
                      <td><span className={`badge ${st.cls}`}>{st.label}</span></td>
                      <td>
                        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                          {r.status === 'OPEN' && (
                            <button
                              className="btn btn--ghost"
                              style={{ padding: '4px 10px', fontSize: 12 }}
                              disabled={busy}
                              onClick={() => handleStatusChange(r.id, 'INVESTIGATING')}
                            >
                              Tangani
                            </button>
                          )}
                          {r.status !== 'RESOLVED' && (
                            <button
                              className="btn btn--primary"
                              style={{ padding: '4px 10px', fontSize: 12 }}
                              disabled={busy}
                              onClick={() => handleStatusChange(r.id, 'RESOLVED')}
                            >
                              Selesaikan
                            </button>
                          )}
                          {r.status === 'RESOLVED' && (
                            <span className="text-muted" style={{ fontSize: 12 }}>Sudah selesai</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="pagination">
            <button
              className="btn btn--ghost"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              Sebelumnya
            </button>
            <span>Halaman {page} dari {totalPages}</span>
            <button
              className="btn btn--ghost"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
            >
              Berikutnya
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
