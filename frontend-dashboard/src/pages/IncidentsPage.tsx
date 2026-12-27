import { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, AlertCircle, Clock, CheckCircle2, Search } from 'lucide-react';
import { incidentsApi } from '@/api/endpoints';
import type { IncidentItem, IncidentSummary } from '@/types/api.types';
import StatCard from '@/components/ui/StatCard';

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  OPEN: { label: 'Menunggu (OPEN)', cls: 'badge--red' },
  INVESTIGATING: { label: 'Ditangani', cls: 'badge--orange' },
  RESOLVED: { label: 'Selesai', cls: 'badge--green' },
};

const SEVERITY_BADGE: Record<string, { label: string; cls: string }> = {
  LOW: { label: 'Rendah (LOW)', cls: 'badge--blue' },
  MEDIUM: { label: 'Sedang (MEDIUM)', cls: 'badge--orange' },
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

      <div className="filter-bar">
        <div className="filter-bar__group" style={{ flex: 1, minWidth: '220px' }}>
          <label className="filter-bar__label">Cari Sekolah / Pelapor / Deskripsi</label>
          <div className="search-input-wrap">
            <Search size={15} className="search-icon" />
            <input
              type="text"
              className="form-input form-input--sm search-input"
              placeholder="Nama sekolah, pelapor, atau deskripsi..."
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
            />
          </div>
        </div>
        <div className="filter-bar__group">
          <label className="filter-bar__label">Status</label>
          <select
            className="form-input form-input--sm"
            value={status}
            onChange={(e) => { setStatus(e.target.value); setPage(1); }}
          >
            <option value="">Semua Status</option>
            <option value="OPEN">Menunggu (OPEN)</option>
            <option value="INVESTIGATING">Ditangani</option>
            <option value="RESOLVED">Selesai</option>
          </select>
        </div>
        <div className="filter-bar__group">
          <label className="filter-bar__label">Tingkat</label>
          <select
            className="form-input form-input--sm"
            value={severity}
            onChange={(e) => { setSeverity(e.target.value); setPage(1); }}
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

      {loading ? (
        <div className="loading-box"><div className="spinner" /><p>Memuat laporan insiden...</p></div>
      ) : (
        <>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Sekolah / Pelapor</th>
                  <th>Tingkat</th>
                  <th style={{ textAlign: 'center' }}>Terdampak</th>
                  <th>Deskripsi Insiden</th>
                  <th>Status</th>
                  <th>Tindakan</th>
                </tr>
              </thead>
              <tbody>
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={7} style={{ textAlign: 'center', padding: '3rem', color: 'var(--color-text-3)' }}>
                      Belum ada laporan insiden yang masuk.
                    </td>
                  </tr>
                ) : (
                  records.map((r) => {
                    const st = STATUS_BADGE[r.status] ?? { label: r.status, cls: 'badge--neutral' };
                    const sv = SEVERITY_BADGE[r.severity] ?? { label: r.severity, cls: 'badge--neutral' };
                    const busy = updatingId === r.id;
                    return (
                      <tr key={r.id}>
                        <td>
                          {new Date(r.incidentDate).toLocaleDateString('id-ID', {
                            day: '2-digit',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </td>
                        <td>
                          <strong>{r.school?.name ?? r.sppg?.nama ?? '—'}</strong>
                          <div className="row-sub">Pelapor: {r.reporter?.name ?? '—'}</div>
                        </td>
                        <td><span className={`badge ${sv.cls}`}>{sv.label}</span></td>
                        <td style={{ textAlign: 'center' }}><strong>{r.affectedCount}</strong> siswa</td>
                        <td style={{ maxWidth: 280 }}>{r.description}</td>
                        <td><span className={`badge ${st.cls}`}>{st.label}</span></td>
                        <td>
                          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                            {r.status === 'OPEN' && (
                              <button
                                className="btn btn--ghost btn--sm"
                                disabled={busy}
                                onClick={() => handleStatusChange(r.id, 'INVESTIGATING')}
                              >
                                Tangani
                              </button>
                            )}
                            {r.status !== 'RESOLVED' ? (
                              <button
                                className="btn btn--primary btn--sm"
                                disabled={busy}
                                onClick={() => handleStatusChange(r.id, 'RESOLVED')}
                              >
                                Selesaikan
                              </button>
                            ) : (
                              <span className="row-sub">Sudah selesai</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>

          <div className="table-footer">
            <p className="table-footer__count">Total <strong>{total}</strong> laporan</p>
            {totalPages > 1 && (
              <div className="pagination">
                <button
                  className="btn btn--ghost btn--sm"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  ← Sebelumnya
                </button>
                <span className="pagination__info">{page} / {totalPages}</span>
                <button
                  className="btn btn--ghost btn--sm"
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Berikutnya →
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
