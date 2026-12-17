import { useState } from 'react';
import { AlertTriangle, Trash2, X } from 'lucide-react';
import { usersApi } from '@/api/endpoints';
import type { UserItem } from '@/types/api.types';

interface UserDeleteProps {
  user: UserItem;
  onSuccess: () => void;
  onClose: () => void;
}

export default function UserDelete({ user, onSuccess, onClose }: UserDeleteProps) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState('');

  const handleDelete = async () => {
    setDeleting(true);
    setError('');
    try {
      const res = await usersApi.delete(user.id);
      if (!res.data.success) {
        setError(res.data.message);
        setDeleting(false);
        return;
      }
      onSuccess();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Gagal menghapus pengguna.');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal--sm" onClick={(e) => e.stopPropagation()} role="dialog">
        <div className="modal__header">
          <h2 className="modal__title">Hapus Pengguna</h2>
          <button className="modal__close" onClick={onClose} aria-label="Tutup">
            <X size={20} />
          </button>
        </div>
        <div className="modal__body">
          {error && (
            <div className="alert alert--error" style={{ marginBottom: '.75rem' }}>
              {error}
            </div>
          )}
          <div className="delete-confirm">
            <AlertTriangle size={36} color="#ef4444" />
            <p>
              Hapus akun <strong>{user.name}</strong> ({user.email})?
            </p>
            <p className="delete-confirm__sub">
              Akun beserta riwayat feedback, rating, dan usulan menunya akan dihapus permanen.
            </p>
          </div>
        </div>
        <div className="modal__footer">
          <button className="btn btn--ghost" onClick={onClose} disabled={deleting}>
            Batal
          </button>
          <button className="btn btn--danger" onClick={handleDelete} disabled={deleting}>
            {deleting ? 'Menghapus...' : <><Trash2 size={15} /> Hapus</>}
          </button>
        </div>
      </div>
    </div>
  );
}
