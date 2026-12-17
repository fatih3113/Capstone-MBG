import { useEffect, useState } from 'react';
import { Check, X } from 'lucide-react';
import { schoolsApi, sppgApi, usersApi } from '@/api/endpoints';
import { useAuth } from '@/hooks/useAuth';
import type {
  InstitutionType,
  SchoolItem,
  SppgItem,
  UserItem,
} from '@/types/api.types';
import { ALLERGY_LABEL, LEVELS } from './types';

interface UserFormModalProps {
  mode: 'create' | 'edit';
  type: InstitutionType;
  user?: UserItem;
  onSuccess: () => void;
  onClose: () => void;
}

const ALLERGY_KEYS = Object.keys(ALLERGY_LABEL);

export default function UserFormModal({
  mode,
  type,
  user,
  onSuccess,
  onClose,
}: UserFormModalProps) {
  const { isSuperAdmin } = useAuth();
  const isPosyandu = type === 'posyandu';
  const isEdit = mode === 'edit';

  const [name, setName] = useState(user?.name ?? '');
  const [email, setEmail] = useState(user?.email ?? '');
  const [password, setPassword] = useState('');
  const [gender, setGender] = useState<'L' | 'P' | ''>(user?.gender ?? '');
  const [age, setAge] = useState(user?.age ? String(user.age) : '');
  const [className, setClassName] = useState(user?.className ?? '');
  const [schoolLevel, setSchoolLevel] = useState(
    user?.schoolLevel ?? (isPosyandu ? 'Posyandu' : ''),
  );
  const [schoolId, setSchoolId] = useState(user?.school?.id ?? '');
  const [sppgId, setSppgId] = useState(user?.sppg?.id ?? '');
  const [allergies, setAllergies] = useState<string[]>(user?.allergies ?? []);
  const [allergyOther, setAllergyOther] = useState(user?.allergyOther ?? '');

  const [schools, setSchools] = useState<SchoolItem[]>([]);
  const [sppgOptions, setSppgOptions] = useState<SppgItem[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    schoolsApi
      .list({ type, limit: 100 })
      .then((r) => {
        if (r.data.success) setSchools(r.data.data.records);
      })
      .catch(() => {});

    if (isSuperAdmin) {
      sppgApi
        .list({ isActive: 'true', limit: 100 })
        .then((r) => {
          if (r.data.success) setSppgOptions(r.data.data.records);
        })
        .catch(() => {});
    }
  }, [type, isSuperAdmin]);

  const toggleAllergy = (key: string) => {
    setAllergies((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  };

  const handleSchoolChange = (nextSchoolId: string) => {
    setSchoolId(nextSchoolId);
    const chosen = schools.find((s) => s.id === nextSchoolId);
    if (chosen) {
      setSchoolLevel(chosen.level);
      if (isSuperAdmin && chosen.sppgId) {
        setSppgId(chosen.sppgId);
      }
    }
  };

  const handleSave = async () => {
    if (name.trim().length < 2) {
      setError('Nama pengguna minimal 2 karakter.');
      return;
    }
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) {
      setError('Format email tidak valid.');
      return;
    }
    if (!isEdit && password.length < 6) {
      setError('Password minimal 6 karakter.');
      return;
    }
    if (isEdit && password && password.length < 6) {
      setError('Password baru minimal 6 karakter.');
      return;
    }

    const parsedAge = age.trim() ? Number(age.trim()) : undefined;
    if (parsedAge !== undefined && (!Number.isInteger(parsedAge) || parsedAge < 1 || parsedAge > 120)) {
      setError('Umur harus berupa angka 1 - 120.');
      return;
    }

    setSaving(true);
    setError('');
    try {
      const hasLainnya = allergies.includes('lainnya');
      if (isEdit && user) {
        const res = await usersApi.update(user.id, {
          name: name.trim(),
          email: email.trim(),
          ...(password ? { password } : {}),
          gender,
          age: parsedAge ?? null,
          className: className.trim(),
          schoolLevel: isPosyandu ? 'Posyandu' : schoolLevel,
          schoolId: schoolId || null,
          ...(isSuperAdmin ? { sppgId: sppgId || null } : {}),
          allergies,
          allergyOther: hasLainnya ? allergyOther.trim() : '',
        });
        if (!res.data.success) {
          setError(res.data.message);
          return;
        }
      } else {
        const res = await usersApi.create({
          name: name.trim(),
          email: email.trim(),
          password,
          ...(gender ? { gender } : {}),
          ...(parsedAge !== undefined ? { age: parsedAge } : {}),
          ...(className.trim() ? { className: className.trim() } : {}),
          schoolLevel: isPosyandu ? 'Posyandu' : schoolLevel || undefined,
          ...(schoolId ? { schoolId } : {}),
          ...(isSuperAdmin && sppgId ? { sppgId } : {}),
          allergies,
          ...(hasLainnya && allergyOther.trim() ? { allergyOther: allergyOther.trim() } : {}),
        });
        if (!res.data.success) {
          setError(res.data.message);
          return;
        }
      }
      onSuccess();
    } catch (err: any) {
      const msg = err?.response?.data?.message;
      setError(Array.isArray(msg) ? msg[0] : (msg ?? 'Gagal menyimpan data pengguna.'));
    } finally {
      setSaving(false);
    }
  };

  const titleLabel = isPosyandu ? 'Peserta Posyandu' : 'Siswa';

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal modal--lg" onClick={(e) => e.stopPropagation()} role="dialog">
        <div className="modal__header">
          <h2 className="modal__title">
            {isEdit ? `Edit ${titleLabel}` : `Tambah ${titleLabel}`}
          </h2>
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

          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="usr-name">Nama Lengkap *</label>
              <input
                id="usr-name"
                className="form-input"
                value={name}
                placeholder="Nama lengkap"
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="usr-email">Email *</label>
              <input
                id="usr-email"
                type="email"
                className="form-input"
                value={email}
                placeholder="email@contoh.com"
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label" htmlFor="usr-pass">
                {isEdit ? 'Password Baru (opsional)' : 'Password *'}
              </label>
              <input
                id="usr-pass"
                type="password"
                className="form-input"
                value={password}
                placeholder={isEdit ? 'Kosongkan jika tidak diubah' : 'Minimal 6 karakter'}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="usr-school">
                {isPosyandu ? 'Posyandu' : 'Sekolah'}
              </label>
              <select
                id="usr-school"
                className="form-input"
                value={schoolId}
                onChange={(e) => handleSchoolChange(e.target.value)}
              >
                <option value="">— Pilih {isPosyandu ? 'Posyandu' : 'Sekolah'} —</option>
                {schools.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.level})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="form-row-2">
            {!isPosyandu && (
              <div className="form-group">
                <label className="form-label" htmlFor="usr-level">Jenjang</label>
                <select
                  id="usr-level"
                  className="form-input"
                  value={schoolLevel}
                  onChange={(e) => setSchoolLevel(e.target.value)}
                >
                  <option value="">— Pilih Jenjang —</option>
                  {LEVELS.map((l) => (
                    <option key={l} value={l}>{l}</option>
                  ))}
                </select>
              </div>
            )}
            <div className="form-group">
              <label className="form-label" htmlFor="usr-class">
                {isPosyandu ? 'Kelompok / Kategori' : 'Kelas'}
              </label>
              <input
                id="usr-class"
                className="form-input"
                value={className}
                placeholder={isPosyandu ? 'cth. Balita / Ibu Hamil' : 'cth. 5A'}
                onChange={(e) => setClassName(e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="usr-gender">Jenis Kelamin</label>
              <select
                id="usr-gender"
                className="form-input"
                value={gender}
                onChange={(e) => setGender(e.target.value as 'L' | 'P' | '')}
              >
                <option value="">— Pilih —</option>
                <option value="L">Laki-laki</option>
                <option value="P">Perempuan</option>
              </select>
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="usr-age">Umur (tahun)</label>
              <input
                id="usr-age"
                type="number"
                min={1}
                max={120}
                className="form-input"
                value={age}
                placeholder="cth. 10"
                onChange={(e) => setAge(e.target.value)}
              />
            </div>
          </div>

          {isSuperAdmin && (
            <div className="form-group">
              <label className="form-label" htmlFor="usr-sppg">Wilayah SPPG</label>
              <select
                id="usr-sppg"
                className="form-input"
                value={sppgId}
                onChange={(e) => setSppgId(e.target.value)}
              >
                <option value="">— Opsional / Ikuti Lembaga —</option>
                {sppgOptions.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.nama} ({sp.kabupatenKota})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="form-group" style={{ marginTop: '.25rem' }}>
            <label className="form-label">Alergi Makanan</label>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '.5rem' }}>
              {ALLERGY_KEYS.map((key) => {
                const active = allergies.includes(key);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => toggleAllergy(key)}
                    className={`btn btn--sm ${active ? 'btn--primary' : 'btn--ghost'}`}
                  >
                    {ALLERGY_LABEL[key]}
                  </button>
                );
              })}
            </div>
            {allergies.includes('lainnya') && (
              <input
                className="form-input"
                style={{ marginTop: '.5rem' }}
                value={allergyOther}
                placeholder="Sebutkan alergi lainnya..."
                onChange={(e) => setAllergyOther(e.target.value)}
              />
            )}
          </div>
        </div>

        <div className="modal__footer">
          <button className="btn btn--ghost" onClick={onClose} disabled={saving}>
            Batal
          </button>
          <button className="btn btn--primary" onClick={handleSave} disabled={saving}>
            {saving ? 'Menyimpan...' : <><Check size={15} /> {isEdit ? 'Simpan Perubahan' : 'Tambah'}</>}
          </button>
        </div>
      </div>
    </div>
  );
}
