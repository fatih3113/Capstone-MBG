import { useState } from 'react';
import { foodsApi } from '@/api/endpoints';
import { useAuth } from '@/hooks/useAuth';
import { X, Check } from 'lucide-react';
import { emptyFoodForm } from './types';
import type { FoodForm } from './types';
import FoodFormFields from './FoodFormFields';

interface FoodCreateProps {
  categories: string[];
  onSuccess: () => void;
  onClose: () => void;
}

export default function FoodCreate({ categories, onSuccess, onClose }: FoodCreateProps) {
  const { user, isSppgAdmin } = useAuth();
  const [form, setForm] = useState<FoodForm>(emptyFoodForm());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSave = async () => {
    if (!form.name.trim() || !form.category) { setError('Nama dan kategori wajib diisi.'); return; }
    setSaving(true); setError('');
    try {
      const body = {
        name: form.name,
        category: form.category,
        description: form.description || null,
        isActive: form.isActive,
        nutrition: isSppgAdmin ? undefined : form.nutrition,
      };
      const res = await foodsApi.create(body as Parameters<typeof foodsApi.create>[0]);
      if (!res.data.success) { setError(res.data.message); setSaving(false); return; }
      onSuccess();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Gagal menyimpan.');
    } finally { setSaving(false); }
  };

  const modalTitle = isSppgAdmin ? 'Tambah Menu Makanan SPPG' : 'Tambah Menu Master MBG';

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal--lg" onClick={(e) => e.stopPropagation()} role="dialog">
        <div className="modal__header">
          <h2 className="modal__title">{modalTitle}</h2>
          <button className="modal__close" onClick={onClose}><X size={20} /></button>
        </div>
        <div className="modal__body">
          {isSppgAdmin && (
            <div className="alert alert--info" style={{ marginBottom: '.75rem', fontSize: '0.82rem' }}>
              Menu ini akan tersimpan sebagai menu milik <strong>{user?.sppgName ?? 'SPPG Anda'}</strong> dan dapat dipilih saat membuat Jadwal Distribusi MBG.
            </div>
          )}
          {error && <div className="alert alert--error" style={{ marginBottom: '.75rem' }}>{error}</div>}
          <FoodFormFields form={form} setForm={setForm} categories={categories} hideNutrition={isSppgAdmin} />
        </div>
        <div className="modal__footer">
          <button className="btn btn--ghost" onClick={onClose} disabled={saving}>Batal</button>
          <button id="food-modal-save" className="btn btn--primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Menyimpan...' : <><Check size={16} /> Simpan</>}
          </button>
        </div>
      </div>
    </div>
  );
}
