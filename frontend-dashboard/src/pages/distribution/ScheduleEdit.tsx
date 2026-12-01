import { useState, useEffect, useRef } from 'react';
import { distributionApi, akgApi } from '@/api/endpoints';
import type { DistributionRecord, School, FoodOption, MenuAssessmentResult } from '@/types/api.types';
import { X, Check, Plus, Trash2, Camera, ImageOff, ChevronDown, ChevronUp, SlidersHorizontal, AlertCircle } from 'lucide-react';
import type { ScheduleForm, FormItem, ItemNutrition } from './types';
import { defaultSasaranFromLevel, emptyNutrition } from './types';
import { AkgAssessmentPanel } from './AkgAssessmentPanel';

interface ScheduleEditProps {
  record: DistributionRecord;
  schools: School[];
  foods: FoodOption[];
  onSuccess: () => void;
  onClose: () => void;
}

const SASARAN_OPTIONS = [
  { id: 'balita', label: 'Balita (1-3 th)' },
  { id: 'tk_paud', label: 'TK/PAUD (4-6 th)' },
  { id: 'sd_1_3', label: 'MI/SD Kelas 1-3' },
  { id: 'sd_4_6', label: 'MI/SD Kelas 4-6' },
  { id: 'smp_mts', label: 'SMP/MTs' },
  { id: 'sma_smk', label: 'MA/SMA/SMK' },
  { id: 'ibu_hamil_t1', label: 'Ibu Hamil Trimester 1' },
  { id: 'ibu_hamil_t2', label: 'Ibu Hamil Trimester 2' },
  { id: 'ibu_hamil_t3', label: 'Ibu Hamil Trimester 3' },
  { id: 'ibu_menyusui_0_6', label: 'Ibu Menyusui 0-6 Bulan' },
  { id: 'ibu_menyusui_7_12', label: 'Ibu Menyusui 7-12 Bulan' },
];

export default function ScheduleEdit({ record, schools, foods, onSuccess, onClose }: ScheduleEditProps) {
  const school = schools.find((s) => s.id === record.schoolId) ||
                 schools.find((s) => s.id === record.school?.id) ||
                 schools.find((s) => s.name === record.school.name);
  const initialSasaran = record.sasaran || defaultSasaranFromLevel(school?.level);

  const initialItems = record.items && record.items.length > 0
    ? record.items.map((it) => {
        const food = foods.find((fd) => fd.id === it.foodId) || it.food;
        let nutr: ItemNutrition = emptyNutrition();
        if (food?.nutrition) {
          nutr = {
            calories: Number(food.nutrition.calories || 0),
            protein: Number(food.nutrition.protein || 0),
            carbs: Number(food.nutrition.carbs || 0),
            fat: Number(food.nutrition.fat || 0),
            fiber: Number(food.nutrition.fiber || 0),
            calcium: Number(food.nutrition.calcium || 0),
            iron: Number(food.nutrition.iron || 0),
          };
        }
        return {
          foodId: it.foodId,
          portionGram: it.portionGram || 100,
          nutrition: nutr,
        };
      })
    : record.foods.map((f) => {
        const food = foods.find((fd) => fd.name === f.name);
        let nutr: ItemNutrition = emptyNutrition();
        if (food?.nutrition) {
          nutr = {
            calories: Number(food.nutrition.calories || 0),
            protein: Number(food.nutrition.protein || 0),
            carbs: Number(food.nutrition.carbs || 0),
            fat: Number(food.nutrition.fat || 0),
            fiber: Number(food.nutrition.fiber || 0),
            calcium: Number(food.nutrition.calcium || 0),
            iron: Number(food.nutrition.iron || 0),
          };
        }
        return {
          foodId: food?.id ?? '',
          portionGram: f.portionGram || 100,
          nutrition: nutr,
        };
      });

  const [form, setForm] = useState<ScheduleForm>({
    schoolId: record.schoolId || record.school?.id || school?.id || '',
    sasaran: initialSasaran,
    date: record.date,
    items: initialItems,
  });

  const [gender, setGender] = useState<'laki-laki' | 'perempuan'>('laki-laki');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Live AKG Assessment State
  const [assessment, setAssessment] = useState<MenuAssessmentResult | null>(null);
  const [assessing, setAssessing] = useState(false);
  const [assessError, setAssessError] = useState<string | null>(null);

  // State untuk foto menu MBG (tampilkan foto lama jika ada, bisa diganti)
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(record.imageUrl ?? null);
  const photoInputRef = useRef<HTMLInputElement>(null);

  const groupedFoods = foods.reduce<Record<string, FoodOption[]>>((acc, f) => {
    (acc[f.category] ??= []).push(f);
    return acc;
  }, {});

  // State untuk expand form gizi per item
  const [expandedNutr, setExpandedNutr] = useState<Record<number, boolean>>({});

  const toggleExpand = (idx: number) => {
    setExpandedNutr((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleSchoolChange = (schoolId: string) => {
    const selectedSchool = schools.find((s) => s.id === schoolId);
    const autoSasaran = defaultSasaranFromLevel(selectedSchool?.level);
    setForm({
      ...form,
      schoolId,
      sasaran: autoSasaran,
    });
  };

  const handleFoodSelect = (idx: number, foodId: string) => {
    const selectedFood = foods.find((f) => f.id === foodId);
    let nutr: ItemNutrition = emptyNutrition();
    let hasNutr = false;

    if (selectedFood?.nutrition) {
      nutr = {
        calories: Number(selectedFood.nutrition.calories || 0),
        protein: Number(selectedFood.nutrition.protein || 0),
        carbs: Number(selectedFood.nutrition.carbs || 0),
        fat: Number(selectedFood.nutrition.fat || 0),
        fiber: Number(selectedFood.nutrition.fiber || 0),
        calcium: Number(selectedFood.nutrition.calcium || 0),
        iron: Number(selectedFood.nutrition.iron || 0),
      };
      if (nutr.calories > 0 || nutr.protein > 0) {
        hasNutr = true;
      }
    }

    const items = [...form.items];
    items[idx] = {
      ...items[idx],
      foodId,
      nutrition: nutr,
    };
    setForm({ ...form, items });

    // Jika belum punya nutrisi atau nutrisinya 0, otomatis buka expand gizi agar SPPG langsung mengisinya
    if (foodId && !hasNutr) {
      setExpandedNutr((prev) => ({ ...prev, [idx]: true }));
    }
  };

  const setItemNutrition = (idx: number, key: keyof ItemNutrition, val: number) => {
    const items = [...form.items];
    const curNutr = items[idx].nutrition || emptyNutrition();
    items[idx] = {
      ...items[idx],
      nutrition: {
        ...curNutr,
        [key]: Math.max(0, val),
      },
    };
    setForm({ ...form, items });
  };

  const setItem = (idx: number, key: keyof FormItem, val: string | number) => {
    const items = [...form.items];
    items[idx] = { ...items[idx], [key]: val };
    setForm({ ...form, items });
  };
  const addItem = () => setForm({ ...form, items: [...form.items, { foodId: '', portionGram: 100, nutrition: emptyNutrition() }] });
  const removeItem = (idx: number) => setForm({ ...form, items: form.items.filter((_, i) => i !== idx) });

  // Auto calculate AKG
  useEffect(() => {
    const validItems = form.items.filter((i) => i.foodId && i.portionGram > 0);
    if (!form.sasaran || validItems.length === 0) {
      setAssessment(null);
      setAssessError(null);
      return;
    }

    const timer = setTimeout(async () => {
      setAssessing(true);
      setAssessError(null);
      try {
        const res = await akgApi.assessMenu({
          sasaran: form.sasaran,
          jenisKelamin: gender,
          items: validItems,
        });
        if (res.data.success && res.data.data) {
          setAssessment(res.data.data);
        }
      } catch (err: any) {
        setAssessError(err?.response?.data?.message || 'Gagal menghitung evaluasi AKG.');
      } finally {
        setAssessing(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [form.sasaran, gender, form.items]);

  const handleSave = async () => {
    if (!form.schoolId || !form.date) {
      setError('Sekolah dan tanggal wajib diisi.');
      return;
    }
    if (form.items.length === 0) {
      setError('Minimal tambahkan 1 jenis makanan.');
      return;
    }
    if (form.items.some((i) => !i.foodId)) {
      setError('Semua baris makanan harus dipilih jenis makanannya.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const res = await distributionApi.updateSchedule(record.id, form);
      if (!res.data.success) {
        setError(res.data.message || 'Gagal menyimpan jadwal.');
        setSaving(false);
        return;
      }

      // Upload foto baru jika dipilih
      if (photoFile) {
        try { await distributionApi.uploadMenuPhoto(record.id, photoFile); } catch { /* lanjutkan */ }
      }

      onSuccess();
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Gagal menyimpan jadwal.');
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPhotoFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setPhotoPreview(reader.result as string);
    reader.readAsDataURL(file);
  };

  const isGenderRelevant = !['ibu_hamil_t1', 'ibu_hamil_t2', 'ibu_hamil_t3', 'ibu_menyusui_0_6', 'ibu_menyusui_7_12'].includes(form.sasaran);

  return (
    <div
      className="modal-overlay"
      onClick={onClose}
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1000,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '16px',
        overflowY: 'auto',
      }}
    >
      <div
        className="modal modal--lg"
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        style={{
          width: '100%',
          maxWidth: '720px',
          maxHeight: '90vh',
          display: 'flex',
          flexDirection: 'column',
          backgroundColor: '#fff',
          borderRadius: '16px',
          boxShadow: '0 20px 40px rgba(0,0,0,0.2)',
          overflow: 'hidden',
          margin: 'auto',
        }}
      >
        <div
          className="modal__header"
          style={{
            padding: '16px 20px',
            borderBottom: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexShrink: 0,
          }}
        >
          <h2 className="modal__title" style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
            Edit Jadwal Distribusi MBG
          </h2>
          <button className="modal__close" onClick={onClose} aria-label="Tutup" style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}>
            <X size={20} />
          </button>
        </div>

        <div
          className="modal__body"
          style={{
            padding: '20px',
            overflowY: 'auto',
            flex: '1 1 auto',
            minHeight: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: '16px',
          }}
        >
          {error && <div className="alert alert--error" style={{ marginBottom: '1rem' }}>{error}</div>}

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12, flexShrink: 0 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="sched-school">Lembaga / Sekolah *</label>
              <select id="sched-school" className="form-input" value={form.schoolId}
                onChange={(e) => handleSchoolChange(e.target.value)}>
                <option value="">— Pilih lembaga / sekolah —</option>
                {schools.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.level})</option>)}
              </select>
            </div>

            <div className="form-group">
              <label className="form-label" htmlFor="sched-date">Tanggal Distribusi *</label>
              <input id="sched-date" type="date" className="form-input" value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })} />
            </div>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: isGenderRelevant ? '1fr 140px' : '1fr', gap: 12, flexShrink: 0 }}>
            <div className="form-group">
              <label className="form-label" htmlFor="sched-sasaran">Sasaran Target AKG *</label>
              <select id="sched-sasaran" className="form-input" value={form.sasaran}
                onChange={(e) => setForm({ ...form, sasaran: e.target.value })}>
                {SASARAN_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>{opt.label}</option>
                ))}
              </select>
            </div>

            {isGenderRelevant && (
              <div className="form-group">
                <label className="form-label">Jenis Kelamin</label>
                <select className="form-input" value={gender} onChange={(e) => setGender(e.target.value as any)}>
                  <option value="laki-laki">Laki-laki</option>
                  <option value="perempuan">Perempuan</option>
                </select>
              </div>
            )}
          </div>

          <div className="form-group" style={{ flexShrink: 0 }}>
            <label className="form-label">Komposisi Menu Makanan & Porsi Gram *</label>
            <div className="menu-items-list">
              {form.items.map((item, idx) => {
                const selectedFood = foods.find((f) => f.id === item.foodId);
                const isExpanded = !!expandedNutr[idx];
                const nutr = item.nutrition || emptyNutrition();
                const isNutrEmpty = item.foodId && nutr.calories === 0 && nutr.protein === 0;

                return (
                  <div
                    key={idx}
                    style={{
                      border: '1px solid #e2e8f0',
                      borderRadius: '8px',
                      padding: '10px 12px',
                      marginBottom: '10px',
                      background: '#fff',
                      boxShadow: '0 1px 2px rgba(0,0,0,0.03)',
                    }}
                  >
                    <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                      <select
                        className="form-input"
                        style={{ flex: '1 1 200px', minWidth: '180px' }}
                        value={item.foodId}
                        onChange={(e) => handleFoodSelect(idx, e.target.value)}
                      >
                        <option value="">— Pilih makanan —</option>
                        {Object.entries(groupedFoods).map(([cat, fs]) => (
                          <optgroup key={cat} label={cat}>
                            {fs.map((f) => (
                              <option key={f.id} value={f.id}>
                                {f.name} {!f.nutrition ? '(Gizi diatur di sini)' : ''}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>

                      <div className="portion-input" style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        <input
                          type="number"
                          className="form-input"
                          value={item.portionGram}
                          min={10}
                          max={600}
                          step={5}
                          onChange={(e) => setItem(idx, 'portionGram', +e.target.value)}
                          style={{ width: '85px' }}
                          title="Porsi Makanan dalam Gram"
                        />
                        <span className="unit-label" style={{ fontSize: 12, color: '#64748b' }}>g</span>
                      </div>

                      {/* Tombol Toggle Komponen Gizi */}
                      {item.foodId && (
                        <button
                          type="button"
                          onClick={() => toggleExpand(idx)}
                          className={`btn btn--sm ${isNutrEmpty ? 'btn--warning' : 'btn--ghost'}`}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 5,
                            fontSize: '0.78rem',
                            padding: '6px 10px',
                            borderColor: isNutrEmpty ? '#f59e0b' : '#cbd5e1',
                            color: isNutrEmpty ? '#b45309' : '#334155',
                            background: isNutrEmpty ? '#fef3c7' : '#f8fafc',
                          }}
                          title="Klik untuk melihat atau mengatur komponen gizi hidangan"
                        >
                          {isNutrEmpty ? (
                            <>
                              <AlertCircle size={14} color="#d97706" />
                              <span>Isi Gizi</span>
                            </>
                          ) : (
                            <>
                              <SlidersHorizontal size={13} color="#475569" />
                              <span>{nutr.calories} kkal · P: {nutr.protein}g · S: {nutr.fiber || 0}g</span>
                            </>
                          )}
                          {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                        </button>
                      )}

                      <button
                        className="icon-btn icon-btn--danger"
                        onClick={() => removeItem(idx)}
                        disabled={form.items.length <= 1}
                        title="Hapus item"
                        type="button"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>

                    {/* Section Input Komponen Gizi (Accordion) */}
                    {item.foodId && isExpanded && (
                      <div
                        style={{
                          marginTop: 10,
                          padding: '10px 12px',
                          background: '#f8fafc',
                          borderRadius: '6px',
                          border: '1px solid #e2e8f0',
                        }}
                      >
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, flexWrap: 'wrap', gap: 4 }}>
                          <span style={{ fontSize: '0.78rem', fontWeight: 600, color: '#334155' }}>
                            Komponen Gizi ({selectedFood?.name}) — Nilai per 100 gram:
                          </span>
                          <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                            Faktor porsi: <strong>{((item.portionGram || 100) / 100).toFixed(2)}x</strong>
                          </span>
                        </div>

                        <div
                          style={{
                            display: 'grid',
                            gridTemplateColumns: 'repeat(auto-fit, minmax(105px, 1fr))',
                            gap: '8px',
                          }}
                        >
                          <div>
                            <label style={{ display: 'block', fontSize: '0.72rem', color: '#475569', marginBottom: 2 }}>
                              Kalori (kkal) *
                            </label>
                            <input
                              type="number"
                              className="form-input"
                              style={{ padding: '4px 8px', fontSize: '0.8rem' }}
                              min={0}
                              step={1}
                              value={nutr.calories || ''}
                              onChange={(e) => setItemNutrition(idx, 'calories', +e.target.value)}
                              placeholder="0"
                            />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.72rem', color: '#475569', marginBottom: 2 }}>
                              Protein (g) *
                            </label>
                            <input
                              type="number"
                              className="form-input"
                              style={{ padding: '4px 8px', fontSize: '0.8rem' }}
                              min={0}
                              step={0.1}
                              value={nutr.protein || ''}
                              onChange={(e) => setItemNutrition(idx, 'protein', +e.target.value)}
                              placeholder="0"
                            />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.72rem', color: '#475569', marginBottom: 2 }}>
                              Karbohidrat (g)
                            </label>
                            <input
                              type="number"
                              className="form-input"
                              style={{ padding: '4px 8px', fontSize: '0.8rem' }}
                              min={0}
                              step={0.1}
                              value={nutr.carbs || ''}
                              onChange={(e) => setItemNutrition(idx, 'carbs', +e.target.value)}
                              placeholder="0"
                            />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.72rem', color: '#475569', marginBottom: 2 }}>
                              Lemak (g)
                            </label>
                            <input
                              type="number"
                              className="form-input"
                              style={{ padding: '4px 8px', fontSize: '0.8rem' }}
                              min={0}
                              step={0.1}
                              value={nutr.fat || ''}
                              onChange={(e) => setItemNutrition(idx, 'fat', +e.target.value)}
                              placeholder="0"
                            />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.72rem', color: '#475569', marginBottom: 2 }}>
                              Serat (g)
                            </label>
                            <input
                              type="number"
                              className="form-input"
                              style={{ padding: '4px 8px', fontSize: '0.8rem' }}
                              min={0}
                              step={0.1}
                              value={nutr.fiber || ''}
                              onChange={(e) => setItemNutrition(idx, 'fiber', +e.target.value)}
                              placeholder="0"
                            />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.72rem', color: '#475569', marginBottom: 2 }}>
                              Kalsium (mg)
                            </label>
                            <input
                              type="number"
                              className="form-input"
                              style={{ padding: '4px 8px', fontSize: '0.8rem' }}
                              min={0}
                              step={1}
                              value={nutr.calcium || ''}
                              onChange={(e) => setItemNutrition(idx, 'calcium', +e.target.value)}
                              placeholder="0"
                            />
                          </div>
                          <div>
                            <label style={{ display: 'block', fontSize: '0.72rem', color: '#475569', marginBottom: 2 }}>
                              Zat Besi (mg)
                            </label>
                            <input
                              type="number"
                              className="form-input"
                              style={{ padding: '4px 8px', fontSize: '0.8rem' }}
                              min={0}
                              step={0.1}
                              value={nutr.iron || ''}
                              onChange={(e) => setItemNutrition(idx, 'iron', +e.target.value)}
                              placeholder="0"
                            />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
              <button className="btn btn--ghost btn--sm" type="button" onClick={addItem}>
                <Plus size={14} /> Tambah Makanan
              </button>
            </div>
          </div>

          {/* Panel Gizi & Status AKG Realtime */}
          <AkgAssessmentPanel
            assessment={assessment}
            loading={assessing}
            error={assessError}
          />

          {/* Upload Foto Menu MBG */}
          <div className="form-group" style={{ flexShrink: 0 }}>
            <label className="form-label">
              Foto Menu MBG{' '}
              <span style={{ fontWeight: 400, color: 'var(--color-text-3)' }}>(opsional, maks. 5 MB)</span>
            </label>
            <input
              ref={photoInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              style={{ display: 'none' }}
              onChange={handlePhotoChange}
            />
            {photoPreview ? (
              <div style={{ position: 'relative' }}>
                <img
                  src={photoPreview}
                  alt="Preview foto menu"
                  style={{
                    width: '100%', maxHeight: 180, objectFit: 'cover',
                    borderRadius: 10, border: '2px solid var(--color-border)', display: 'block',
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    setPhotoFile(null);
                    setPhotoPreview(null);
                    if (photoInputRef.current) photoInputRef.current.value = '';
                  }}
                  style={{
                    position: 'absolute', top: 6, right: 6,
                    background: 'rgba(239,68,68,0.9)', border: 'none', borderRadius: '50%',
                    width: 28, height: 28, display: 'flex', alignItems: 'center',
                    justifyContent: 'center', cursor: 'pointer', color: '#fff',
                  }}
                  title="Hapus foto"
                >
                  <ImageOff size={14} />
                </button>
                <button
                  type="button"
                  className="btn btn--ghost btn--sm"
                  onClick={() => photoInputRef.current?.click()}
                  style={{ marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}
                >
                  <Camera size={14} /> Ganti Foto
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => photoInputRef.current?.click()}
                style={{
                  width: '100%', padding: '20px 0',
                  border: '2px dashed var(--color-border)',
                  borderRadius: 10, background: 'var(--color-bg)',
                  cursor: 'pointer', display: 'flex', flexDirection: 'column',
                  alignItems: 'center', gap: 8, color: 'var(--color-text-3)',
                  transition: 'border-color .15s',
                }}
                onMouseOver={e => (e.currentTarget.style.borderColor = 'var(--color-primary)')}
                onMouseOut={e => (e.currentTarget.style.borderColor = 'var(--color-border)')}
              >
                <Camera size={28} />
                <span style={{ fontSize: 13 }}>Klik untuk unggah foto menu MBG</span>
                <span style={{ fontSize: 11 }}>JPG, PNG, atau WEBP</span>
              </button>
            )}
          </div>
        </div>
        <div
          className="modal__footer"
          style={{
            padding: '14px 20px',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            flexDirection: 'column',
            gap: '10px',
            flexShrink: 0,
            backgroundColor: '#fff',
          }}
        >
          {error && (
            <div className="alert alert--error" style={{ margin: 0, width: '100%', fontSize: '13px' }}>
              {error}
            </div>
          )}
          <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', width: '100%' }}>
            <button className="btn btn--ghost" onClick={onClose} disabled={saving}>Batal</button>
            <button id="modal-save-btn" className="btn btn--primary" onClick={handleSave} disabled={saving}>
              {saving ? 'Menyimpan...' : <><Check size={16} /> Simpan Perubahan</>}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
