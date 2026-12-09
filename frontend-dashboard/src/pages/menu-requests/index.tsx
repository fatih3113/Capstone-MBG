import { useEffect, useState } from 'react';
import { menuRequestsApi } from '@/api/endpoints';
import type { MenuRequest, GroupedMenuRequest } from '@/types/api.types';
import { downloadCsv } from '@/api/client';
import { Download, Search, Layers, List, Eye } from 'lucide-react';
import { STATUSES, STATUS_LABELS } from './types';
import MenuRequestList from './MenuRequestList';
import MenuRequestUpdateStatus from './MenuRequestUpdateStatus';

export default function MenuRequestsPage() {
  const [records, setRecords]         = useState<MenuRequest[]>([]);
  const [grouped, setGrouped]         = useState<GroupedMenuRequest[]>([]);
  const [total, setTotal]             = useState(0);
  const [page, setPage]               = useState(1);
  const [isLoading, setIsLoading]     = useState(true);
  const [error, setError]             = useState('');
  const [activeTab, setActiveTab]     = useState<'summary' | 'detail'>('summary');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch]           = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [startDate, setStartDate]     = useState('');
  const [endDate, setEndDate]         = useState('');

  // Filter & pagination tab Ringkasan per Menu
  const [summarySearch, setSummarySearch] = useState('');
  const [minVotes, setMinVotes] = useState<number>(1);
  const [onlyPendingSummary, setOnlyPendingSummary] = useState(false);
  const [summarySort, setSummarySort] = useState<'votes_desc' | 'name_asc'>('votes_desc');
  const [summaryPage, setSummaryPage] = useState(1);

  // Modal state (satuan atau massal per nama menu)
  const [selectedRequest, setSelectedRequest] = useState<MenuRequest | null>(null);
  const [selectedGroup, setSelectedGroup]     = useState<GroupedMenuRequest | null>(null);

  const LIMIT = 15;
  const SUMMARY_LIMIT = 15;

  const load = async () => {
    setIsLoading(true); setError('');
    try {
      const [listRes, groupedRes] = await Promise.all([
        menuRequestsApi.list({ status: statusFilter || undefined, search: search || undefined, startDate: startDate || undefined, endDate: endDate || undefined, page, limit: LIMIT }),
        menuRequestsApi.grouped(),
      ]);
      setRecords(listRes.data.data.records);
      setTotal(listRes.data.data.total);
      setGrouped(groupedRes.data.data);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Gagal memuat data');
    } finally { setIsLoading(false); }
  };

  useEffect(() => { load(); }, [statusFilter, search, startDate, endDate, page]);

  const handleExport = () => {
    const params: Record<string, string> = {};
    if (startDate) params.startDate = startDate;
    if (endDate) params.endDate = endDate;
    downloadCsv('/menu-requests/export', 'menu_requests.csv', params);
  };

  const inspectMenuPengusul = (menuName: string) => {
    setSearchInput(menuName);
    setSearch(menuName);
    setStatusFilter('');
    setPage(1);
    setActiveTab('detail');
  };

  const totalPages = Math.ceil(total / LIMIT);

  const filteredGrouped = grouped
    .filter((g) => {
      if (g.count < minVotes) return false;
      if (onlyPendingSummary && (g.pendingCount ?? 0) === 0) return false;
      if (summarySearch.trim()) {
        return g.menuName.toLowerCase().includes(summarySearch.trim().toLowerCase());
      }
      return true;
    })
    .sort((a, b) =>
      summarySort === 'votes_desc'
        ? b.count - a.count
        : a.menuName.localeCompare(b.menuName, 'id'),
    );

  const summaryTotalPages = Math.max(1, Math.ceil(filteredGrouped.length / SUMMARY_LIMIT));
  const safeSummaryPage = Math.min(summaryPage, summaryTotalPages);
  const paginatedGrouped = filteredGrouped.slice(
    (safeSummaryPage - 1) * SUMMARY_LIMIT,
    safeSummaryPage * SUMMARY_LIMIT,
  );

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1 className="page__title">Usulan Menu Siswa</h1>
          <p className="page__subtitle">Usulan aktif 7 hari terakhir — kelompokkan usulan populer dan tindaklanjuti sekaligus agar antrean tetap ringkas</p>
        </div>
        <button id="menu-requests-export-btn" className="btn btn--secondary" onClick={handleExport}>
          <Download size={16} /> Ekspor CSV
        </button>
      </div>

      {error && <div className="alert alert--error">{error}</div>}

      {/* Top grouped chips */}
      {grouped.length > 0 && (
        <div className="table-card" style={{ marginBottom: 20 }}>
          <h2 className="table-card__title">Usulan Terpopuler</h2>
          <div className="tag-cloud">
            {grouped.slice(0, 10).map((g) => (
              <button
                key={g.menuName}
                type="button"
                className="tag"
                style={{ border: 'none', cursor: 'pointer' }}
                title={`Klik untuk melihat semua pengusul "${g.menuName}"`}
                onClick={() => inspectMenuPengusul(g.menuName)}
              >
                {g.menuName} <strong>({g.count})</strong>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Tabs: Ringkasan per Menu vs Daftar Detail */}
      <div className="tab-bar" style={{ marginBottom: 16 }}>
        <button
          id="tab-menu-summary"
          type="button"
          className={`tab-bar__tab ${activeTab === 'summary' ? 'tab-bar__tab--active' : ''}`}
          onClick={() => setActiveTab('summary')}
        >
          <Layers size={16} /> Ringkasan per Menu ({grouped.length})
        </button>
        <button
          id="tab-menu-detail"
          type="button"
          className={`tab-bar__tab ${activeTab === 'detail' ? 'tab-bar__tab--active' : ''}`}
          onClick={() => setActiveTab('detail')}
        >
          <List size={16} /> Daftar Detail Siswa ({total})
        </button>
      </div>

      {activeTab === 'summary' && (
        <div className="filter-bar">
          <button
            type="button"
            className={`btn btn--sm ${onlyPendingSummary ? 'btn--primary' : 'btn--ghost'}`}
            onClick={() => {
              setOnlyPendingSummary((v) => !v);
              setSummaryPage(1);
            }}
          >
            Perlu Ditinjau
          </button>
          <select
            id="menu-summary-min-votes"
            className="form-input form-input--sm"
            value={minVotes}
            onChange={(e) => {
              setMinVotes(Number(e.target.value));
              setSummaryPage(1);
            }}
          >
            <option value={1}>Semua Dukungan (≥ 1)</option>
            <option value={3}>Minimal 3 Dukungan</option>
            <option value={5}>Minimal 5 Dukungan</option>
            <option value={10}>Minimal 10 Dukungan</option>
          </select>
          <select
            id="menu-summary-sort"
            className="form-input form-input--sm"
            value={summarySort}
            onChange={(e) => {
              setSummarySort(e.target.value as 'votes_desc' | 'name_asc');
              setSummaryPage(1);
            }}
          >
            <option value="votes_desc">Dukungan Terbanyak</option>
            <option value="name_asc">Nama Menu (A-Z)</option>
          </select>
          <div className="search-box">
            <Search size={16} />
            <input
              id="menu-summary-search"
              type="text"
              placeholder="Cari menu usulan..."
              className="form-input form-input--sm"
              value={summarySearch}
              onChange={(e) => {
                setSummarySearch(e.target.value);
                setSummaryPage(1);
              }}
            />
          </div>
          {(minVotes > 1 || onlyPendingSummary || summarySearch || summarySort !== 'votes_desc') && (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => {
                setMinVotes(1);
                setOnlyPendingSummary(false);
                setSummarySearch('');
                setSummarySort('votes_desc');
                setSummaryPage(1);
              }}
            >
              Reset
            </button>
          )}
        </div>
      )}

      {activeTab === 'detail' && (
        <div className="filter-bar">
          <button
            type="button"
            className={`btn btn--sm ${statusFilter === 'received' ? 'btn--primary' : 'btn--ghost'}`}
            onClick={() => { setStatusFilter(statusFilter === 'received' ? '' : 'received'); setPage(1); }}
          >
            Perlu Ditinjau
          </button>
          <select id="menu-requests-status-filter" className="form-input form-input--sm"
            value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}>
            <option value="">Semua Status</option>
            {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
          </select>
          <div className="search-box">
            <Search size={16} />
            <input
              id="menu-requests-search"
              type="text" placeholder="Cari nama menu..."
              className="form-input form-input--sm" value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { setSearch(searchInput); setPage(1); } }}
            />
          </div>
          <button
            type="button"
            className="btn btn--ghost btn--sm"
            onClick={() => { setSearch(searchInput); setPage(1); }}
          >
            Cari
          </button>
          <input type="date" className="form-input form-input--sm" value={startDate}
            onChange={(e) => { setStartDate(e.target.value); setPage(1); }} />
          <input type="date" className="form-input form-input--sm" value={endDate}
            onChange={(e) => { setEndDate(e.target.value); setPage(1); }} />
          {(statusFilter || search || startDate || endDate) && (
            <button
              type="button"
              className="btn btn--ghost btn--sm"
              onClick={() => {
                setStatusFilter(''); setSearch(''); setSearchInput('');
                setStartDate(''); setEndDate(''); setPage(1);
              }}
            >
              Reset
            </button>
          )}
        </div>
      )}

      {/* Content */}
      <div className="table-card">
        {isLoading ? (
          <div className="loading-state"><div className="spinner" /></div>
        ) : activeTab === 'summary' ? (
          <>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th style={{ width: 52 }}>No</th>
                  <th>Menu Diusulkan</th>
                  <th>Total Pengusul</th>
                  <th>Ringkasan Status</th>
                  <th style={{ width: 230, textAlign: 'center' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {paginatedGrouped.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: '#6b7280' }}>
                      {grouped.length === 0
                        ? 'Belum ada usulan menu siswa'
                        : 'Tidak ada usulan yang cocok dengan filter'}
                    </td>
                  </tr>
                ) : paginatedGrouped.map((g, idx) => (
                  <tr key={g.menuName}>
                    <td>{(safeSummaryPage - 1) * SUMMARY_LIMIT + idx + 1}</td>
                    <td><strong>{g.menuName}</strong></td>
                    <td>
                      <span className="badge badge--info">{g.count} siswa</span>
                    </td>
                    <td>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                        {(g.pendingCount ?? 0) > 0 && (
                          <span className="badge badge--received">{g.pendingCount} Diterima</span>
                        )}
                        {(g.reviewingCount ?? 0) > 0 && (
                          <span className="badge badge--reviewing">{g.reviewingCount} Ditinjau</span>
                        )}
                        {(g.consideredCount ?? 0) > 0 && (
                          <span className="badge badge--considered">{g.consideredCount} Dipertimbangkan</span>
                        )}
                        {(g.approvedCount ?? 0) > 0 && (
                          <span className="badge badge--approved">{g.approvedCount} Disetujui</span>
                        )}
                        {(g.rejectedCount ?? 0) > 0 && (
                          <span className="badge badge--rejected">{g.rejectedCount} Ditolak</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div style={{ display: 'flex', gap: 6, justifyContent: 'center' }}>
                        <button
                          type="button"
                          className="btn btn--ghost btn--sm"
                          onClick={() => inspectMenuPengusul(g.menuName)}
                        >
                          <Eye size={14} /> Lihat
                        </button>
                        <button
                          type="button"
                          className="btn btn--primary btn--sm"
                          onClick={() => setSelectedGroup(g)}
                        >
                          Update Semua
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {summaryTotalPages > 1 && (
            <div className="pagination" style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span style={{ fontSize: 13, color: '#6b7280' }}>
                Halaman {safeSummaryPage} dari {summaryTotalPages} ({filteredGrouped.length} menu)
              </span>
              <div style={{ display: 'flex', gap: 8 }}>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  disabled={safeSummaryPage <= 1}
                  onClick={() => setSummaryPage((p) => Math.max(1, p - 1))}
                >
                  Sebelumnya
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  disabled={safeSummaryPage >= summaryTotalPages}
                  onClick={() => setSummaryPage((p) => Math.min(summaryTotalPages, p + 1))}
                >
                  Berikutnya
                </button>
              </div>
            </div>
          )}
          </>
        ) : (
          <MenuRequestList
            records={records} total={total} page={page} totalPages={totalPages}
            onUpdateStatus={(r) => setSelectedRequest(r)}
            onPageChange={setPage}
          />
        )}
      </div>

      {/* Update Status Modal (satuan atau massal) */}
      {(selectedRequest || selectedGroup) && (
        <MenuRequestUpdateStatus
          request={selectedRequest ?? undefined}
          bulkGroup={selectedGroup ?? undefined}
          onSuccess={() => {
            setSelectedRequest(null);
            setSelectedGroup(null);
            load();
          }}
          onClose={() => {
            setSelectedRequest(null);
            setSelectedGroup(null);
          }}
        />
      )}
    </div>
  );
}
