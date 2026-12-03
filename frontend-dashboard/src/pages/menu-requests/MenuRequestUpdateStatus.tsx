import { useState } from 'react';
import { X, Check } from 'lucide-react';
import { menuRequestsApi } from '@/api/endpoints';
import type { GroupedMenuRequest, MenuRequest, MenuRequestStatus } from '@/types/api.types';
import { STATUSES, STATUS_LABELS } from './types';

interface MenuRequestUpdateStatusProps {
  request?: MenuRequest;
  bulkGroup?: GroupedMenuRequest;
  onSuccess: () => void;
  onClose: () => void;
}

export default function MenuRequestUpdateStatus({
  request,
  bulkGroup,
  onSuccess,
  onClose,
}: MenuRequestUpdateStatusProps) {
  const isBulk = Boolean(bulkGroup && !request);
  const [newStatus, setNewStatus] = useState<MenuRequestStatus>(
    (request?.status as MenuRequestStatus) ?? 'considered',
  );
  const [adminNote, setAdminNote] = useState(request?.adminNote ?? '');
  const [onlyPending, setOnlyPending] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    setIsSaving(true);
    setError('');
    try {
      if (isBulk && bulkGroup) {
        await menuRequestsApi.bulkUpdateStatus(bulkGroup.menuName, newStatus, adminNote, onlyPending);
      } else if (request) {
        await menuRequestsApi.updateStatus(request.id, newStatus, adminNote);
      }
      onSuccess();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Gagal menyimpan status');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal--sm" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()} role="dialog" aria-modal="true">
        <div className="modal__header">
          <h2 className="modal__title">
            {isBulk ? 'Update Status Massal' : 'Update Status Usulan'}
          </h2>
          <button type="button" className="modal__close" onClick={onClose} aria-label="Tutup">
            <X size={20} />
          </button>
        </div>

        <div className="modal__body">
          {error && <div className="alert alert--error" role="alert">{error}</div>}

          <div
            style={{
              padding: '0.75rem 1rem',
              borderRadius: 10,
              background: 'var(--color-bg)',
              border: '1px solid var(--color-border)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.25rem',
            }}
          >
            {isBulk && bulkGroup ? (
              <>
                <span style={{ fontSize: '0.78rem', color: 'var(--color-text-3)', fontWeight: 600 }}>
                  Ringkasan Usulan Menu ({bulkGroup.count} pengusul)
                </span>
                <strong style={{ fontSize: '0.98rem', color: 'var(--color-text)' }}>
                  {bulkGroup.menuName}
                </strong>
                <span style={{ fontSize: '0.84rem', color: 'var(--color-text-2)' }}>
                  {bulkGroup.pendingCount ?? 0} berstatus Diterima (baru)
                </span>
              </>
            ) : request ? (
              <>
                <span style={{ fontSize: '0.78rem', color: 'var(--color-text-3)', fontWeight: 600 }}>
                  Usulan dari {request.user.name}{request.user.schoolLevel ? ` (${request.user.schoolLevel})` : ''}
                </span>
                <strong style={{ fontSize: '0.98rem', color: 'var(--color-text)' }}>{request.menuName}</strong>
                {request.reason && (
                  <span style={{ fontSize: '0.84rem', color: 'var(--color-text-2)' }}>
                    Alasan: {request.reason}
                  </span>
                )}
              </>
            ) : null}
          </div>

          <div className="form-group">
            <label htmlFor="modal-status-select" className="form-label">Status Baru</label>
            <select
              id="modal-status-select"
              className="form-input"
              value={newStatus}
              onChange={(e) => setNewStatus(e.target.value as MenuRequestStatus)}
            >
              {STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}
            </select>
          </div>

          {isBulk && (
            <label
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem',
                fontSize: '0.86rem',
                color: 'var(--color-text-2)',
                cursor: 'pointer',
              }}
            >
              <input
                type="checkbox"
                checked={onlyPending}
                onChange={(e) => setOnlyPending(e.target.checked)}
              />
              Hanya perbarui usulan yang masih berstatus &quot;Diterima&quot;
            </label>
          )}

          <div className="form-group">
            <label htmlFor="modal-admin-note" className="form-label">Catatan Admin (opsional)</label>
            <textarea
              id="modal-admin-note"
              className="form-input"
              rows={3}
              value={adminNote}
              onChange={(e) => setAdminNote(e.target.value)}
              placeholder="Contoh: Akan dipertimbangkan untuk menu bulan depan"
              style={{ resize: 'vertical' }}
            />
          </div>
        </div>

        <div className="modal__footer">
          <button type="button" className="btn btn--ghost" onClick={onClose} disabled={isSaving}>
            Batal
          </button>
          <button id="modal-save-btn" type="button" className="btn btn--primary" onClick={handleSave} disabled={isSaving}>
            {isSaving ? 'Menyimpan...' : <><Check size={16} /> {isBulk ? 'Simpan untuk Semua' : 'Simpan'}</>}
          </button>
        </div>
      </div>
    </div>
  );
}
