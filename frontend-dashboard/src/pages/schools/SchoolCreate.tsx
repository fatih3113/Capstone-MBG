import { useState, useEffect } from 'react';
import { schoolsApi, sppgApi } from '@/api/endpoints';
import { X, Check } from 'lucide-react';
import RegionCombobox from '@/components/ui/RegionCombobox';
import { useAllKabupaten } from '@/hooks/useIndonesiaRegions';
import { SEKOLAH_LEVELS, POSYANDU_LEVELS, emptySchoolForm } from './types';
import type { SchoolForm } from './types';
import type { SppgItem, InstitutionType } from '@/types/api.types';

interface SchoolCreateProps {
  type: InstitutionType;
  onSuccess: () => void;
  onClose: () => void;
}

export default function SchoolCreate({ type, onSuccess, onClose }: SchoolCreateProps) {
  const isPosyandu = type === 'posyandu';
  const label = isPosyandu ? 'Posyandu' : 'Sekolah';
  const levelOptions = isPosyandu ? POSYANDU_LEVELS : SEKOLAH_LEVELS;

  const [form, setForm] = useState<SchoolForm>({
    ...emptySchoolForm(),
    level: isPosyandu ? 'Posyandu' : '',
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
        sppgId: form.sppgId || undefined,
      };
      const res = await schoolsApi.create(body);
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
          <h2 className="modal__title">Tambah {label}</h2>
          <button className="modal__close" onClick={onClose}><X size={20} /></button>
        </div>
        <div className="modal__body">
          {error && <div className="alert alert--error" style={{ marginBottom: '.75rem' }}>{error}</div>}

          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="sch-name">Nama {label} *</label>
              <input id="sch-name" className="form-input" value={form.name}
                placeholder={isPosyandu ? 'cth. Posyandu Melati 01' : 'cth. SDN 01 Jakarta'}
                onChange={(e) => setForm({ ...form, name: e.target.value })} />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="sch-level">{isPosyandu ? 'Tipe *' : 'Jenjang *'}</label>
              <select id="sch-level" className="form-input" value={form.level}
                disabled={isPosyandu}
                onChange={(e) => setForm({ ...form, level: e.target.value })}>
                <option value="">— Pilih —</option>
                {levelOptions.map((l) => <option key={l} value={l}>{l}</option>)}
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