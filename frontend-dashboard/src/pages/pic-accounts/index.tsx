import { useCallback, useEffect, useState } from 'react';
import { Check, Eye, EyeOff, Pencil, Plus, Search, ShieldCheck, Trash2, X } from 'lucide-react';
import { picAccountsApi, schoolsApi } from '@/api/endpoints';
import type { PicAccountItem, SchoolItem } from '@/types/api.types';

export default function PicAccountsPage() {
  const [records, setRecords] = useState<PicAccountItem[]>([]);
  const [schools, setSchools] = useState<SchoolItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [selected, setSelected] = useState<PicAccountItem | null>(null);
  const [deleting, setDeleting] = useState<PicAccountItem | null>(null);

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [schoolId, setSchoolId] = useState('');
  const [accountStatus, setAccountStatus] = useState<'ACTIVE' | 'REJECTED'>('ACTIVE');
  const [saving, setSaving] = useState(false);
  const [formErr, setFormErr] = useState('');

  const LIMIT = 15;

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await picAccountsApi.list({
        search: search || undefined,
        page,
        limit: LIMIT,
      });
      setRecords(res.data.data.records);
      setTotal(res.data.data.total);
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Gagal memuat data PIC Sekolah');
    } finally {
      setLoading(false);
    }
  }, [search, page]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    schoolsApi
      .list({ type: 'sekolah', limit: 100 })
      .then((r) => {
        if (r.data.success) setSchools(r.data.data.records);
      })
      .catch(() => {});
  }, []);

  const openCreate = () => {
    setSelected(null);
    setName('');
    setEmail('');
    setPassword('');
    setShowPassword(false);
    setSchoolId('');
    setAccountStatus('ACTIVE');
    setFormErr('');
    setModalMode('create');
  };

  const openEdit = (item: PicAccountItem) => {
    setSelected(item);
    setName(item.name);
    setEmail(item.email);
    setPassword('');
    setShowPassword(false);
    setSchoolId(item.schoolId ?? '');
    setAccountStatus(item.accountStatus === 'REJECTED' ? 'REJECTED' : 'ACTIVE');
    setFormErr('');
    setModalMode('edit');
  };

  const handleSave = async () => {
    if (name.trim().length < 2) {
      setFormErr('Nama PIC minimal 2 karakter.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setFormErr('Format email tidak valid.');
      return;
    }
    if (!schoolId) {
      setFormErr('Sekolah wajib dipilih.');
      return;
    }
    if (modalMode === 'create' && password.length < 6) {
      setFormErr('Password minimal 6 karakter.');
      return;
    }
    if (modalMode === 'edit' && password && password.length < 6) {
      setFormErr('Password baru minimal 6 karakter.');
      return;
    }

    setSaving(true);
    setFormErr('');
    try {
      if (modalMode === 'create') {
        await picAccountsApi.create({
          name: name.trim(),
          email: email.trim(),
          password,
          schoolId,
        });
      } else if (modalMode === 'edit' && selected) {
        await picAccountsApi.update(selected.id, {
          name: name.trim(),
          email: email.trim(),
          ...(password ? { password } : {}),
          schoolId,
          accountStatus,
        });
      }
      setModalMode(null);
      load();
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      setFormErr(Array.isArray(msg) ? msg[0] : (msg ?? 'Gagal menyimpan akun PIC.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setSaving(true);
    try {
      await picAccountsApi.delete(deleting.id);
      setDeleting(null);
      load();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Gagal menghapus akun PIC.');
      setDeleting(null);
    } finally {
      setSaving(false);
    }
  };

  const totalPages = Math.ceil(total / LIMIT);

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1 className="page__title">Akun PIC Sekolah</h1>
          <p className="page__subtitle">
            Kelola akun petugas sekolah yang mencatat penerimaan & pengembalian ompreng di aplikasi mobile
          </p>
        </div>
        <button className="btn btn--primary" onClick={openCreate}>
          <Plus size={16} /> Tambah PIC Sekolah
        </button>
      </div>

      <div className="filter-bar">
        <div className="filter-bar__group" style={{ flex: 1, minWidth: '220px' }}>
          <label className="filter-bar__label">Cari PIC / Sekolah</label>
          <div className="search-input-wrap">
            <Search size={15} className="search-icon" />
            <input
              className="form-input form-input--sm search-input"
              placeholder="Nama, email, atau nama sekolah..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>
      </div>

      {error && <div className="alert alert--error">{error}</div>}

      {loading ? (
        <div className="loading-box"><div className="spinner" /><p>Memuat akun PIC Sekolah...</p></div>
      ) : (
        <>
          <div className="table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>PIC Sekolah</th>
                  <th>Sekolah Ditugaskan</th>
                  <th>SPPG</th>
                  <th>Status</th>
                  <th style={{ textAlign: 'center', width: '92px' }}>Aksi</th>
                </tr>
              </thead>
              <tbody>
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '3rem', color: 'var(--color-text-3)' }}>
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '.75rem' }}>
                        <ShieldCheck size={32} />
                        <span>Belum ada akun PIC Sekolah.</span>
                      </div>
                    </td>
                  </tr>
                ) : (
                  records.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <strong>{item.name}</strong>
                        <div className="row-sub">{item.email}</div>
                      </td>
                      <td>
                        <strong>{item.school?.name ?? '—'}</strong>
                        <div className="row-sub">{item.school?.level ?? ''}</div>
                      </td>
                      <td>{item.sppg?.nama ?? '—'}</td>
                      <td>
                        <span className={`badge ${item.accountStatus === 'ACTIVE' ? 'badge--green' : 'badge--red'}`}>
                          {item.accountStatus === 'ACTIVE' ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </td>
                      <td>
                        <div className="row-actions">
                          <button className="icon-btn" title="Edit PIC" onClick={() => openEdit(item)}>
                            <Pencil size={15} />
                          </button>
                          <button className="icon-btn icon-btn--danger" title="Hapus PIC" onClick={() => setDeleting(item)}>
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          <div className="table-footer">
            <p className="table-footer__count">Total <strong>{total}</strong> akun PIC</p>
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

      {modalMode && (
        <div className="modal-overlay" onClick={() => setModalMode(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog">
            <div className="modal__header">
              <h2 className="modal__title">
                {modalMode === 'create' ? 'Tambah Akun PIC Sekolah' : 'Edit Akun PIC Sekolah'}
              </h2>
              <button className="modal__close" onClick={() => setModalMode(null)}><X size={20} /></button>
            </div>
            <div className="modal__body">
              {formErr && <div className="alert alert--error" style={{ marginBottom: '.75rem' }}>{formErr}</div>}

              <div className="form-group">
                <label className="form-label">Nama Petugas / PIC *</label>
                <input className="form-input" value={name} onChange={(e) => setName(e.target.value)} placeholder="cth. Ibu Siti Aminah" />
              </div>

              <div className="form-group">
                <label className="form-label">Email Login Mobile *</label>
                <input type="email" className="form-input" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="pic.sdn01@sekolah.id" />
              </div>

              <div className="form-group">
                <label className="form-label">
                  {modalMode === 'create' ? 'Password *' : 'Password Baru (opsional)'}
                </label>
                <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    className="form-input"
                    style={{ paddingRight: '2.5rem' }}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={modalMode === 'create' ? 'Minimal 6 karakter' : 'Kosongkan jika tidak diubah'}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                    style={{
                      position: 'absolute',
                      right: '0.6rem',
                      background: 'none',
                      border: 'none',
                      cursor: 'pointer',
                      color: 'var(--color-text-3, #64748b)',
                      display: 'flex',
                      alignItems: 'center',
                      padding: 4,
                    }}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className="form-group">
                <label className="form-label">Sekolah Ditugaskan *</label>
                <select className="form-input" value={schoolId} onChange={(e) => setSchoolId(e.target.value)}>
                  <option value="">— Pilih Sekolah —</option>
                  {schools.map((s) => (
                    <option key={s.id} value={s.id}>{s.name} ({s.level})</option>
                  ))}
                </select>
              </div>

              {modalMode === 'edit' && (
                <div className="form-group">
                  <label className="form-label">Status Akun</label>
                  <select className="form-input" value={accountStatus} onChange={(e) => setAccountStatus(e.target.value as 'ACTIVE' | 'REJECTED')}>
                    <option value="ACTIVE">Aktif</option>
                    <option value="REJECTED">Nonaktif</option>
                  </select>
                </div>
              )}
            </div>
            <div className="modal__footer">
              <button className="btn btn--ghost" onClick={() => setModalMode(null)} disabled={saving}>Batal</button>
              <button className="btn btn--primary" onClick={handleSave} disabled={saving}>
                {saving ? 'Menyimpan...' : <><Check size={15} /> Simpan</>}
              </button>
            </div>
          </div>
        </div>
      )}

      {deleting && (
        <div className="modal-overlay" onClick={() => setDeleting(null)}>
          <div className="modal modal--sm" onClick={(e) => e.stopPropagation()} role="dialog">
            <div className="modal__header">
              <h2 className="modal__title">Hapus Akun PIC</h2>
              <button className="modal__close" onClick={() => setDeleting(null)}><X size={20} /></button>
            </div>
            <div className="modal__body">
              <p>Hapus akun PIC <strong>{deleting.name}</strong> ({deleting.email})?</p>
            </div>
            <div className="modal__footer">
              <button className="btn btn--ghost" onClick={() => setDeleting(null)} disabled={saving}>Batal</button>
              <button className="btn btn--danger" onClick={handleDelete} disabled={saving}>
                {saving ? 'Menghapus...' : <><Trash2 size={15} /> Hapus</>}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
