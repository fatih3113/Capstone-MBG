import { useState, useEffect } from 'react';
import { schoolsApi, sppgApi } from '@/api/endpoints';
import type { SchoolItem } from '@/types/api.types';
import { X, Check } from 'lucide-react';
import RegionCombobox from '@/components/ui/RegionCombobox';
import { useAllKabupaten } from '@/hooks/useIndonesiaRegions';
import { LEVELS } from './types';
import type { SchoolForm } from './types';
import type { SppgItem } from '@/types/api.types';

interface SchoolEditProps {
  school: SchoolItem;
  onSuccess: () => void;
  onClose: () => void;
}

export default function SchoolEdit({ school, onSuccess, onClose }: SchoolEditProps) {
  const [form, setForm] = useState<SchoolForm>({
    name: school.name,
    level: school.level,
    address: school.address ?? '',
    city: school.city ?? '',
    sppgId: school.sppgId ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [sppgOptions, setSppgOptions] = useState<SppgItem[]>([]);
  const { kabupatenList, loading: loadingKab, apiFailed: kabApiFailed } = useAllKabupaten();

  useEffect(() => {
    sppgApi.list({ isActive: 'true', limit: 100 })
      .then((r) => { if (r.data.success) setSppgOptions(r.data.data.records); })
      .catch(() => {});
  }, []);

  const handleSave = async () => {
    if (!form.name.trim() || !form.level) { setError('Nama dan jenjang wajib diisi.'); return; }
    setSaving(true); setError('');
    try {
      const body = {
        name: form.name, level: form.level,
        address: form.address || undefined,
        city: form.city || undefined,
        sppgId: form.sppgId || null,
      };
      const res = await schoolsApi.update(school.id, body);
      if (!res.data.success) { setError(res.data.message); setSaving(false); return; }
      onSuccess();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Gagal menyimpan.');
    } finally { setSaving(false); }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" onClick={(e) => e.stopPropagation()} role="dialog">
        <div className="modal__header">
          <h2 className="modal__title">Edit: {school.name}</h2>
          <button className="modal__close" onClick={onClose}><X size={20} /></button>
        </div>
        <div className="modal__body">
          {error && <div className="alert alert--error" style={{ marginBottom: '.75rem' }}>{error}</div>}

          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="sch-name">Nama Sekolah / Lembaga *</label>
              <input id="sch-name" className="form-input" value={form.name} placeholder="cth. SDN 01 Jakarta"
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="sch-level">Jenjang / Tipe *</label>
              <select id="sch-level" className="form-input" value={form.level}
                onChange={(e) => setForm({ ...form, level: e.target.value })}>
                <option value="">— Pilih —</option>
                {LEVELS.map((l) => <option key={l} value={l}>{l}</option>)}
              </select>
            </div>
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="sch-addr">Alamat</label>
            <textarea id="sch-addr" className="form-input" rows={2} value={form.address}
              placeholder="Opsional" style={{ resize: 'vertical' }}
              onChange={(e) => setForm({ ...form, address: e.target.value })} />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="sch-city">Kota / Kabupaten</label>
            {kabApiFailed && kabupatenList.length === 0 ? (
              <input id="sch-city" className="form-input" value={form.city} placeholder="cth. Kabupaten Brebes"
                onChange={(e) => setForm({ ...form, city: e.target.value })} />
            ) : (
              <RegionCombobox
                id="sch-city"
                value={form.city}
                options={kabupatenList}
                placeholder={loadingKab ? 'Memuat daftar kabupaten/kota...' : 'Ketik / pilih Kota / Kabupaten'}
                disabled={loadingKab}
                onChange={(val) => setForm({ ...form, city: val })}
              />
            )}
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="sch-sppg">SPPG (opsional)</label>
            {school.sppg && (
              <p style={{ fontSize: '.8rem', color: 'hsl(142,71%,38%)', marginBottom: '.35rem' }}>
                ✓ Terhubung ke: {school.sppg.nama} ({school.sppg.kabupatenKota})
              </p>
            )}
            <select id="sch-sppg" className="form-input" value={form.sppgId}
              onChange={(e) => setForm({ ...form, sppgId: e.target.value })}>
              <option value="">— Tidak terhubung ke SPPG —</option>
              {sppgOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama} — {s.kabupatenKota}, {s.provinsi}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="modal__footer">
          <button className="btn btn--ghost" onClick={onClose} disabled={saving}>Batal</button>
          <button id="school-modal-save" className="btn btn--primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Menyimpan...' : <><Check size={16} /> Simpan</>}
          </button>
        </div>
      </div>
    </div>
  );
}
