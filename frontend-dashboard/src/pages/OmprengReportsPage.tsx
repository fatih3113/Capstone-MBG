import { useCallback, useEffect, useState } from 'react';
import { Download, PackageCheck, RotateCcw, AlertTriangle, CheckCircle2, Search } from 'lucide-react';
import { omprengReportsApi } from '@/api/endpoints';
import { downloadCsv } from '@/api/client';
import type { OmprengReportItem, OmprengReportSummary } from '@/types/api.types';
import StatCard from '@/components/ui/StatCard';

const STATUS_BADGE: Record<string, { label: string; cls: string }> = {
  RECEIVED: { label: 'Diterima', cls: 'badge--blue' },
  RETURNED: { label: 'Lengkap Kembali', cls: 'badge--green' },
  DISCREPANCY: { label: 'Ada Selisih/Rusak', cls: 'badge--red' },
};

export default function OmprengReportsPage() {
  const [records, setRecords] = useState<OmprengReportItem[]>([]);
  const [summary, setSummary] = useState<OmprengReportSummary | null>(null);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const LIMIT = 20;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = {
        search: search || undefined,
        status: status || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      };
      const [sumRes, listRes] = await Promise.all([
        omprengReportsApi.summary(params),
        omprengReportsApi.list({ ...params, page, limit: LIMIT }),
      ]);
      setSummary(sumRes.data.data);
      setRecords(listRes.data.data.records);
      setTotal(listRes.data.data.total);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Gagal memuat laporan ompreng');
    } finally {
      setLoading(false);
    }
  }, [search, status, startDate, endDate, page]);

  useEffect(() => {
    load();
  }, [load]);

  const handleExport = () => {
    const params: Record<string, string> = {};
    if (search) params.search = search;
    if (status) params.status = status;
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    downloadCsv('/ompreng-reports/export', 'laporan_ompreng_mbg.csv', params);
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1 className="page__title">Laporan Ompreng Sekolah</h1>
          <p className="page__subtitle">
            Rekapitulasi ompreng datang dan dikembalikan berdasarkan laporan PIC Sekolah
          </p>
        </div>
        <button className="btn btn--primary" onClick={handleExport}>
          <Download size={16} /> Ekspor CSV
        </button>
      </div>

      {summary && (
        <div className="stat-grid">
          <StatCard
            label="Total Diterima"
            value={summary.totalReceived}
            sub={`${summary.totalLogs} laporan tercatat`}
            icon={<PackageCheck size={22} />}
            color="blue"
          />
          <StatCard
            label="Total Dikembalikan"
            value={summary.totalReturned}
            sub={`Tingkat kembali ${summary.returnRate}%`}
            icon={<RotateCcw size={22} />}
            color="green"
          />
          <StatCard
            label="Rusak"
            value={summary.totalDamaged}
            icon={<AlertTriangle size={22} />}
            color="orange"
          />
          <StatCard
            label="Hilang / Selisih"
            value={summary.totalMissing}
            icon={<CheckCircle2 size={22} />}
            color="purple"
          />
        </div>
      )}

      <div className="filter-bar">
        <div className="filter-bar__group" style={{ flex: 1, minWidth: '180px' }}>
          <label className="filter-bar__label">Cari Sekolah / PIC</label>
          <div className="search-input-wrap">
            <Search size={15} className="search-icon" />
            <input
              className="form-input form-input--sm search-input"
              placeholder="Nama sekolah atau PIC..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>
        <div className="filter-bar__group">
          <label className="filter-bar__label">Status</label>
          <select
            className="form-input form-input--sm"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setPage(1);
            }}
          >
            <option value="">Semua</option>
            <option value="RECEIVED">Baru Diterima</option>
            <option value="RETURNED">Lengkap Kembali</option>
            <option value="DISCREPANCY">Ada Selisih/Rusak</option>
          </select>
        </div>
        <div className="filter-bar__group">
          <label className="filter-bar__label">Dari Tanggal</label>
          <input
            type="date"
            className="form-input form-input--sm"
            value={startDate}
            onChange={(e) => {
              setStartDate(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="filter-bar__group">
          <label className="filter-bar__label">Sampai</label>
          <input
            type="date"
            className="form-input form-input--sm"
            value={endDate}
            onChange={(e) => {
              setEndDate(e.target.value);
              setPage(1);
            }}
          />
        </div>
      </div>

      {error && <div className="alert alert--error">{error}</div>}

      {loading ? (
        <div className="loading-box"><div className="spinner" /><p>Memuat laporan ompreng...</p></div>
      ) : (
        <>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Tanggal</th>
                  <th>Sekolah</th>
                  <th>PIC Sekolah</th>
                  <th style={{ textAlign: 'center' }}>Diterima</th>
                  <th>Kondisi Makanan</th>
                  <th style={{ textAlign: 'center' }}>Dikembalikan</th>
                  <th style={{ textAlign: 'center' }}>Rusak / Hilang</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '3rem', color: 'var(--color-text-3)' }}>
                      Belum ada catatan ompreng dari PIC Sekolah.
                    </td>
                  </tr>
                ) : (
                  records.map((r) => {
                    const st = STATUS_BADGE[r.status] ?? { label: r.status, cls: 'badge--neutral' };
                    return (
                      <tr key={r.id}>
                        <td>{new Date(r.date).toLocaleDateString('id-ID', { day: '2-digit', month: 'short', year: 'numeric' })}</td>
                        <td>
                          <strong>{r.school?.name ?? '—'}</strong>
                          <div className="row-sub">{r.sppg?.nama ?? r.school?.level ?? ''}</div>
                        </td>
                        <td>
                          {r.picUser?.name ?? '—'}
                          <div className="row-sub">{r.picUser?.email ?? ''}</div>
                        </td>
                        <td style={{ textAlign: 'center' }}><strong>{r.receivedCount}</strong></td>
                        <td>
                          <span className={`badge ${r.foodCondition === 'BAIK' ? 'badge--green' : 'badge--orange'}`}>
                            {r.foodCondition === 'BAIK' ? 'Baik' : 'Bermasalah'}
                          </span>
                          {r.receivedNotes && <div className="row-sub">{r.receivedNotes}</div>}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          {r.returnedCount !== null ? <strong>{r.returnedCount}</strong> : '—'}
                        </td>
                        <td style={{ textAlign: 'center' }}>
                          {r.damagedCount + r.missingCount > 0 ? (
                            <span style={{ color: '#dc2626', fontWeight: 600 }}>
                              {r.damagedCount} rusak / {r.missingCount} hilang
                            </span>
                          ) : (
                            '0'
                          )}
                          {r.returnedNotes && <div className="row-sub">{r.returnedNotes}</div>}
                        </td>
                        <td><span className={`badge ${st.cls}`}>{st.label}</span></td>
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
                <button className="btn btn--ghost btn--sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                  ← Sebelumnya
                </button>
                <span className="pagination__info">{page} / {totalPages}</span>
                <button className="btn btn--ghost btn--sm" disabled={page >= totalPages} onClick={() => setPage(page + 1)}>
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
