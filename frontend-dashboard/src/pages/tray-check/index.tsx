import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { akgApi, distributionApi, foodsApi } from '@/api/endpoints';
import type { DistributionRecord, FoodItem, MenuAssessmentResult } from '@/types/api.types';
import { analyzeTray, loadImageData, roiCoverage, type AnalysisResult, type CompartmentPcdStats, type Roi, } from '@/lib/imageProcessing';
import { AkgAssessmentPanel } from '@/pages/distribution/AkgAssessmentPanel';
import { defaultSasaranFromLevel, fmtDate } from '@/pages/distribution/types';
import {
  Camera, CheckCircle2, AlertTriangle, Info, Plus, RotateCcw,
  Ruler, ScanLine, UploadCloud, X, Layers, Sparkles, Wand2,
} from 'lucide-react';
import {
  buildCompartments, DEFAULT_GRAMS_BY_GROUP, evaluateCompartment,
  pickBestFoodForGroup, PRESETS, SASARAN_OPTIONS, summarizeTray,
  type Compartment, type GapStatus,
} from './prediction';

const ROI_COLORS = ['#ef4444', '#3b82f6', '#f59e0b', '#10b981', '#8b5cf6', '#ec4899', '#14b8a6'];
const r1 = (n: number) => Math.round(n * 10) / 10;

type StepKey = keyof AnalysisResult['steps'];
const STEP_TABS: Array<{ key: StepKey; label: string }> = [
  { key: 'overlay', label: 'Overlay' },
  { key: 'original', label: 'Asli' },
  { key: 'gray', label: 'Grayscale' },
  { key: 'blur', label: 'Blur 5×5' },
  { key: 'edges', label: 'Tepi Sobel' },
  { key: 'diff', label: 'Selisih Lab' },
  { key: 'binary', label: 'Biner Otsu' },
  { key: 'clean', label: 'Morfologi' },
];

const gapBadge = (status: GapStatus) => {
  switch (status) {
    case 'tepat':
      return <span className="badge badge--green">Tepat Standar</span>;
    case 'mendekati':
      return <span className="badge badge--blue">Mendekati (Sesuai)</span>;
    case 'kurang':
      return <span className="badge badge--yellow">Kurang</span>;
    case 'berlebih':
      return <span className="badge badge--red">Berlebih</span>;
  }
};

// ── Komponen kecil: menampilkan ImageData ke canvas ────────────────────
function PixelCanvas({ image }: { image: ImageData | null }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = cv.current;
    if (!c || !image) return;
    c.width = image.width;
    c.height = image.height;
    c.getContext('2d')?.putImageData(image, 0, 0);
  }, [image]);
  return <canvas ref={cv} style={{ width: '100%', height: 'auto', display: 'block', borderRadius: 6 }} />;
}

// ── Komponen kecil: Histogram Otsu per sekat ───────────────────────────
function OtsuHistogramCanvas({ stats }: { stats: CompartmentPcdStats }) {
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const c = cv.current;
    if (!c) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    const w = c.width;
    const h = c.height;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#f8fafc';
    ctx.fillRect(0, 0, w, h);

    // Kelompokkan 256 bin menjadi 64 bar agar jelas dibaca
    const bins = 64;
    const grouped = new Array<number>(bins).fill(0);
    for (let i = 0; i < 256; i++) {
      grouped[i >> 2] += stats.histogram[i] || 0;
    }
    const maxVal = Math.max(1, ...grouped);
    const barW = w / bins;

    for (let b = 0; b < bins; b++) {
      const binMid = b * 4 + 2;
      const barH = (grouped[b] / maxVal) * (h - 14);
      ctx.fillStyle = binMid > stats.threshold ? '#10b981' : '#94a3b8';
      ctx.fillRect(b * barW, h - barH, Math.max(1, barW - 1), barH);
    }

    // Garis merah threshold Otsu
    const tx = (stats.threshold / 255) * w;
    ctx.strokeStyle = '#ef4444';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(tx, 0);
    ctx.lineTo(tx, h);
    ctx.stroke();

    ctx.fillStyle = '#ef4444';
    ctx.font = 'bold 10px sans-serif';
    ctx.fillText(`T=${stats.threshold}`, Math.min(w - 36, tx + 3), 11);
  }, [stats]);

  return (
    <canvas
      ref={cv}
      width={320}
      height={84}
      style={{ width: '100%', height: 84, borderRadius: 6, border: '1px solid #e2e8f0', display: 'block' }}
    />
  );
}

// ── Halaman Utama ──────────────────────────────────────────────────────
export default function TrayCheckPage() {
  const [foods, setFoods] = useState<FoodItem[]>([]);
  const [schedules, setSchedules] = useState<DistributionRecord[]>([]);
  const [selectedScheduleId, setSelectedScheduleId] = useState('');
  const [sasaran, setSasaran] = useState('sd_1_3');

  const [tolerance, setTolerance] = useState(10); // gap prediksi ±10%
  const [normalizeWithinGap, setNormalizeWithinGap] = useState(true);
  const [autoDetect, setAutoDetect] = useState(true);
  const [presetKey, setPresetKey] = useState('grid4');
  const [comps, setComps] = useState<Compartment[]>(() => buildCompartments('grid4'));
  const [selectedCompIdx, setSelectedCompIdx] = useState(0);
  const [activeStep, setActiveStep] = useState<StepKey>('overlay');

  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [work, setWork] = useState<ImageData | null>(null);
  const [ref, setRef] = useState<ImageData | null>(null);
  const [analysis, setAnalysis] = useState<AnalysisResult | null>(null);
  const [calib, setCalib] = useState<Record<string, number>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  // State evaluasi AKG resmi + ML pembanding
  const [akgResult, setAkgResult] = useState<MenuAssessmentResult | null>(null);
  const [akgLoading, setAkgLoading] = useState(false);
  const [akgError, setAkgError] = useState<string | null>(null);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const box = useRef<HTMLDivElement>(null);
  const compsRef = useRef<Compartment[]>(comps);
  compsRef.current = comps;
  const autoDetectRef = useRef(autoDetect);
  autoDetectRef.current = autoDetect;

  const drag = useRef<{
    id: string;
    mode: 'move' | 'resize';
    sx: number;
    sy: number;
    roi: Roi;
    moved: boolean;
  } | null>(null);

  useEffect(() => {
    foodsApi.list({ isActive: 'true', limit: 200 })
      .then((r) => setFoods(r.data.data.records))
      .catch(() => setError('Gagal memuat daftar makanan'));

    distributionApi.timeline({ limit: 30 })
      .then((r) => setSchedules(r.data.data.records))
      .catch(() => { /* jadwal distribusi bersifat opsional */ });
  }, []);

  // Gabungkan daftar makanan dari master + makanan yang menempel pada jadwal distribusi
  const foodMap = useMemo(() => {
    const map = new Map<string, FoodItem>();
    foods.forEach((f) => map.set(f.id, f));
    schedules.forEach((s) => {
      s.items?.forEach((item) => {
        if (item.food && !map.has(item.foodId)) {
          map.set(item.foodId, {
            id: item.foodId,
            name: item.food.name,
            category: item.food.category,
            description: null,
            imageUrl: null,
            isActive: true,
            nutrition: item.food.nutrition ?? null,
          });
        }
      });
    });
    return map;
  }, [foods, schedules]);

  const foodOptions = useMemo(
    () => Array.from(foodMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'id')),
    [foodMap],
  );
  const foodOptionsRef = useRef<FoodItem[]>(foodOptions);
  foodOptionsRef.current = foodOptions;

  // Terapkan hasil auto-deteksi posisi-independen ke daftar sekat
  const applyAutoClassification = (
    cs: Compartment[],
    res: AnalysisResult,
    forceAll: boolean,
  ): Compartment[] => {
    const usedIds = new Set<string>();
    cs.forEach((c) => {
      if (c.manualOverride && !forceAll && c.foodId) usedIds.add(c.foodId);
    });

    return cs.map((c, idx) => {
      if (c.manualOverride && !forceAll) return c;
      const stat = res.roiStats[idx];
      if (!stat) return c;

      const bestFood = pickBestFoodForGroup(stat.detectedGroup, foodOptionsRef.current, usedIds);
      if (bestFood) usedIds.add(bestFood.id);

      const defaultGram = bestFood?.nutrition?.portionGram && bestFood.nutrition.portionGram > 0
        ? Math.round(bestFood.nutrition.portionGram)
        : DEFAULT_GRAMS_BY_GROUP[stat.detectedGroup];

      return {
        ...c,
        label: stat.detectedLabel,
        foodId: bestFood?.id ?? '',
        standardGram: defaultGram,
        manualOverride: false,
      };
    });
  };

  // ── Akuisisi & analisis PCD ──────────────────────────────────────────
  const run = useCallback((
    w: ImageData | null,
    rf: ImageData | null,
    cs: Compartment[],
    options?: { forceAutoDetect?: boolean },
  ) => {
    if (!w || cs.length === 0) return;
    setBusy(true);
    setTimeout(() => {
      try {
        const res = analyzeTray(w, rf, cs.map((c) => c.roi));
        setAnalysis(res);
        if (options?.forceAutoDetect || autoDetectRef.current) {
          setComps((prev) => {
            const base = prev.length === cs.length ? cs : prev;
            return applyAutoClassification(base, res, Boolean(options?.forceAutoDetect));
          });
        }
        setError('');
      } catch {
        setError('Pengolahan citra gagal. Coba foto lain.');
      } finally {
        setBusy(false);
      }
    }, 20);
  }, []);

  // Jika daftar makanan baru selesai dimuat setelah foto sudah dianalisis, padankan foodId otomatis
  useEffect(() => {
    if (!analysis || !autoDetect || foodOptions.length === 0) return;
    setComps((prev) => {
      const needsFoodFill = prev.some((c, i) => !c.manualOverride && !c.foodId && analysis.roiStats[i]?.detectedGroup !== 'kosong');
      if (!needsFoodFill) return prev;
      return applyAutoClassification(prev, analysis, false);
    });
  }, [foodOptions, analysis, autoDetect]);

  const onPickPhoto = async (file?: File) => {
    if (!file) return;
    try {
      const img = await loadImageData(file);
      setPhotoFile(file);
      setWork(img);
      setRef(null);
      setCalib({});
      setNotice('');
      setAkgResult(null);
      const resetOverrides = autoDetect ? comps.map((c) => ({ ...c, manualOverride: false })) : comps;
      if (autoDetect) setComps(resetOverrides);
      run(img, null, resetOverrides, { forceAutoDetect: autoDetect });
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Gagal memuat foto');
    }
  };

  const onPickReference = async (file?: File) => {
    if (!file || !work) return;
    try {
      const img = await loadImageData(file, { w: work.width, h: work.height });
      setRef(img);
      run(work, img, comps);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : 'Gagal memuat foto referensi');
    }
  };

  const changePreset = (key: string) => {
    setPresetKey(key);
    const cs = buildCompartments(key);
    setComps(cs);
    setCalib({});
    setSelectedCompIdx(0);
    run(work, ref, cs);
  };

  // Muat item & sasaran otomatis dari Jadwal Distribusi pra-kirim
  const onSelectSchedule = (scheduleId: string) => {
    setSelectedScheduleId(scheduleId);
    setNotice('');
    setAkgResult(null);
    if (!scheduleId) return;

    const rec = schedules.find((s) => s.id === scheduleId);
    if (!rec) return;

    const rawSasaran = rec.sasaran || defaultSasaranFromLevel(rec.school?.level);
    setSasaran(rawSasaran === 'sd_4_6' ? 'sd_1_3' : rawSasaran);
    setAutoDetect(false);

    const items = rec.items ?? [];
    if (items.length === 0) return;

    const targetPreset = items.length >= 5 ? 'mbg5' : 'grid4';
    const baseComps = buildCompartments(targetPreset);

    const nextComps: Compartment[] = items.map((item, idx) => {
      const template = baseComps[idx] ?? {
        id: `${targetPreset}-${idx}`,
        label: `Sekat ${idx + 1}`,
        roi: { x: 0.1 + (idx % 3) * 0.25, y: 0.1 + Math.floor(idx / 3) * 0.3, w: 0.28, h: 0.28 },
        foodId: '',
        standardGram: 100,
      };
      return {
        ...template,
        id: `sched-${rec.id}-${idx}`,
        label: item.food?.name ? item.food.name.split(' ')[0] : template.label,
        foodId: item.foodId,
        standardGram: item.portionGram || template.standardGram,
        manualOverride: true,
      };
    });

    setPresetKey(targetPreset);
    setComps(nextComps);
    setCalib({});
    setSelectedCompIdx(0);
    run(work, ref, nextComps);
  };

  const patchComp = (id: string, patch: Partial<Compartment>) =>
    setComps((cs) => cs.map((c) => (c.id === id ? { ...c, ...patch } : c)));

  const onFoodChange = (comp: Compartment, foodId: string) => {
    const f = foodMap.get(foodId);
    const defaultPortion = f?.nutrition?.portionGram && f.nutrition.portionGram > 0
      ? Math.round(f.nutrition.portionGram)
      : comp.standardGram;
    patchComp(comp.id, { foodId, standardGram: defaultPortion, manualOverride: true });
  };

  const addComp = () => {
    const id = `custom-${Date.now()}`;
    const next = [
      ...comps,
      { id, label: `Sekat ${comps.length + 1}`, roi: { x: 0.3, y: 0.3, w: 0.25, h: 0.25 }, foodId: '', standardGram: 50 },
    ];
    setComps(next);
    setSelectedCompIdx(next.length - 1);
    run(work, ref, next);
  };

  const removeComp = (id: string) => {
    const next = comps.filter((c) => c.id !== id);
    setComps(next);
    setSelectedCompIdx((idx) => Math.max(0, Math.min(idx, next.length - 1)));
    run(work, ref, next);
  };

  // ── Geser / ubah ukuran kotak sekat di atas foto ─────────────────────
  const startDrag = (e: React.PointerEvent, c: Compartment, idx: number, mode: 'move' | 'resize') => {
    e.stopPropagation();
    setSelectedCompIdx(idx);
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { id: c.id, mode, sx: e.clientX, sy: e.clientY, roi: c.roi, moved: false };
  };

  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    const el = box.current;
    if (!d || !el) return;
    const rect = el.getBoundingClientRect();
    const dx = (e.clientX - d.sx) / rect.width;
    const dy = (e.clientY - d.sy) / rect.height;
    if (Math.abs(dx) > 0.002 || Math.abs(dy) > 0.002) d.moved = true;

    const r = d.roi;
    const next: Roi = d.mode === 'move'
      ? { ...r, x: Math.min(1 - r.w, Math.max(0, r.x + dx)), y: Math.min(1 - r.h, Math.max(0, r.y + dy)) }
      : { ...r, w: Math.min(1 - r.x, Math.max(0.05, r.w + dx)), h: Math.min(1 - r.y, Math.max(0.05, r.h + dy)) };
    patchComp(d.id, { roi: next });
  };

  const endDrag = () => {
    if (drag.current?.moved) {
      run(work, ref, compsRef.current);
    }
    drag.current = null;
  };

  // ── Evaluasi Prediksi + Gap Toleransi per sekat ──────────────────────
  const rows = useMemo(() => comps.map((c) => {
    const food = c.foodId ? foodMap.get(c.foodId) : undefined;
    const nutrition = food?.nutrition ?? null;
    const coverage = analysis ? roiCoverage(analysis.mask, analysis.w, analysis.h, c.roi) : null;
    return evaluateCompartment({
      comp: c,
      coverage,
      calibCoverage: calib[c.id],
      nutrition,
      tolerancePct: tolerance,
      normalizeWithinGap,
    });
  }), [comps, foodMap, analysis, calib, tolerance, normalizeWithinGap]);

  const activeRows = useMemo(() => rows.filter((r) => Boolean(r.comp.foodId)), [rows]);
  const summary = useMemo(() => summarizeTray(activeRows), [activeRows]);

  const calibrate = () => {
    if (!analysis) return;
    const next: Record<string, number> = {};
    comps.forEach((c) => {
      const cov = roiCoverage(analysis.mask, analysis.w, analysis.h, c.roi);
      if (cov > 0.05) next[c.id] = cov;
    });
    setCalib(next);
  };

  // ── Evaluasi AKG Resmi + ML menggunakan gramasi terhitung (pasca-gap) ─
  const assessAkg = async () => {
    const validItems = activeRows
      .filter((r) => r.comp.foodId && (r.countedGram ?? r.comp.standardGram) > 0)
      .map((r) => ({
        foodId: r.comp.foodId,
        portionGram: Math.max(1, Math.round(r.countedGram ?? r.comp.standardGram)),
      }));

    if (validItems.length === 0) {
      setAkgError('Pilih minimal 1 makanan dan lakukan analisis foto terlebih dahulu.');
      return;
    }

    setAkgLoading(true);
    setAkgError(null);
    try {
      const res = await akgApi.assessMenu({ sasaran, items: validItems });
      setAkgResult(res.data.data);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      setAkgError(msg ?? 'Gagal mengevaluasi aturan AKG pada server.');
    } finally {
      setAkgLoading(false);
    }
  };

  const uploadQcPhoto = async () => {
    if (!selectedScheduleId || !photoFile) return;
    setUploadingPhoto(true);
    setError('');
    setNotice('');
    try {
      await distributionApi.uploadMenuPhoto(selectedScheduleId, photoFile);
      setNotice('Foto ompreng pra-distribusi berhasil disimpan ke jadwal distribusi.');
    } catch {
      setError('Gagal mengunggah foto ke jadwal distribusi.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  // ── Tampilan kartu keputusan ─────────────────────────────────────────
  const decision = !summary.assessedCount
    ? {
        bg: '#f1f5f9',
        fg: '#475569',
        title: 'Belum dinilai',
        sub: work ? 'Pilih makanan pada tiap sekat untuk menghitung prediksi & gap' : 'Ambil foto ompreng sebelum distribusi',
      }
    : summary.isLayak
      ? {
          bg: '#dcfce7',
          fg: '#166534',
          title: 'Layak Distribusi',
          sub: summary.nearCount > 0
            ? `${summary.exactCount} tepat standar, ${summary.nearCount} mendekati standar (gap ±${tolerance}% → dihitung standar)`
            : `${summary.assessedCount} sekat sesuai porsi standar`,
        }
      : {
          bg: '#fef9c3',
          fg: '#854d0e',
          title: 'Perlu Penyesuaian Porsi',
          sub: `${summary.underCount} kurang & ${summary.overCount} berlebih di luar gap ±${tolerance}%`,
        };

  const selectedStats = analysis?.roiStats[selectedCompIdx] ?? null;
  const selectedComp = comps[selectedCompIdx] ?? null;
  const displayedImage = analysis ? analysis.steps[activeStep] : work;

  return (
    <div className="page">
      <div className="page__header">
        <div>
          <h1 className="page__title">Cek Pra-Distribusi Ompreng MBG</h1>
          <p className="page__subtitle">
            Prediksi porsi & gizi pada ompreng.
            Porsi yang mendekati standar dalam gap ±{tolerance}% {normalizeWithinGap ? 'dihitung sesuai standar' : 'ditandai layak'}.
          </p>
        </div>
      </div>

      {error && <div className="alert alert--error" style={{ marginBottom: 12 }}>{error}</div>}
      {notice && <div className="alert alert--info" style={{ marginBottom: 12 }}>{notice}</div>}

      {/* Bar Integrasi Jadwal Distribusi & Sasaran AKG */}
      <div className="table-card" style={{ marginBottom: 16, display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'end' }}>
        <div style={{ flex: '2 1 280px' }}>
          <label className="form-label" htmlFor="tray-schedule">Jadwal Distribusi (Opsional — Pra-Distribusi)</label>
          <select
            id="tray-schedule"
            className="form-input form-input--sm"
            value={selectedScheduleId}
            onChange={(e) => onSelectSchedule(e.target.value)}
          >
            <option value="">— Mode Bebas (pilih makanan manual) —</option>
            {schedules.map((s) => (
              <option key={s.id} value={s.id}>
                {fmtDate(s.date)} · {s.school?.name} ({s.foods.map((f) => `${f.name} ${f.portionGram}g`).join(', ')})
              </option>
            ))}
          </select>
        </div>
        <div style={{ flex: '1 1 200px' }}>
          <label className="form-label" htmlFor="tray-sasaran">Sasaran AKG (Permenkes 28/2019)</label>
          <select
            id="tray-sasaran"
            className="form-input form-input--sm"
            value={sasaran}
            onChange={(e) => setSasaran(e.target.value)}
          >
            {SASARAN_OPTIONS.map((o) => (
              <option key={o.id} value={o.id}>{o.label}</option>
            ))}
          </select>
        </div>
        {selectedScheduleId && photoFile && (
          <button className="btn btn--secondary btn--sm" onClick={uploadQcPhoto} disabled={uploadingPhoto}>
            <UploadCloud size={15} /> {uploadingPhoto ? 'Mengunggah...' : 'Simpan Foto Bukti QC'}
          </button>
        )}
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(360px,1fr))', gap: 16, alignItems: 'start' }}>
        {/* Kiri: Foto + Tahapan PCD + ROI */}
        <div className="table-card">
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 12, alignItems: 'center' }}>
            <label className="btn btn--primary" style={{ cursor: 'pointer' }}>
              <Camera size={16} /> Ambil / pilih foto
              <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => onPickPhoto(e.target.files?.[0])} />
            </label>
            <select className="form-input form-input--sm" style={{ width: 'auto' }} value={presetKey} onChange={(e) => changePreset(e.target.value)} aria-label="Tata letak sekat">
              {Object.entries(PRESETS).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
            </select>
            <button className="btn btn--ghost btn--sm" onClick={addComp}><Plus size={14} /> Tambah sekat</button>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 12, color: '#334155', cursor: 'pointer', marginLeft: 'auto' }} title="Deteksi kategori Nasi/Sayur/Buah/Lauk secara otomatis di posisi mana pun">
              <input
                type="checkbox"
                checked={autoDetect}
                onChange={(e) => setAutoDetect(e.target.checked)}
              />
              <span>Auto-Deteksi Posisi</span>
            </label>
          </div>

          {/* Tab Visualisasi Pipeline PCD */}
          {analysis && (
            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginBottom: 10 }}>
              {STEP_TABS.map((t) => (
                <button
                  key={t.key}
                  className={`btn btn--sm ${activeStep === t.key ? 'btn--secondary' : 'btn--ghost'}`}
                  onClick={() => setActiveStep(t.key)}
                  style={{ fontSize: 11, padding: '4px 8px' }}
                >
                  {t.label}
                </button>
              ))}
            </div>
          )}

          {!work ? (
            <label
              style={{
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                gap: 8,
                padding: '48px 24px',
                textAlign: 'center',
                color: '#64748b',
                border: '2px dashed #cbd5e1',
                borderRadius: 10,
                background: '#f8fafc',
                cursor: 'pointer',
              }}
            >
              <Camera size={28} color="#6366f1" />
              <span style={{ fontWeight: 600, color: '#334155', fontSize: 14 }}>
                Klik di sini untuk ambil atau unggah foto ompreng
              </span>
              <span style={{ fontSize: 12 }}>
                Posisi makanan bebas (nasi/lauk/sayur/buah akan dideteksi otomatis per sekat saat foto diunggah).
              </span>
              <input type="file" accept="image/*" capture="environment" hidden onChange={(e) => onPickPhoto(e.target.files?.[0])} />
            </label>
          ) : (
            <>
              <div
                ref={box}
                onPointerMove={onMove}
                onPointerUp={endDrag}
                onPointerCancel={endDrag}
                style={{ position: 'relative', touchAction: 'none', userSelect: 'none' }}
              >
                <PixelCanvas image={displayedImage} />
                {comps.map((c, i) => {
                  const active = i === selectedCompIdx;
                  const color = ROI_COLORS[i % ROI_COLORS.length];
                  return (
                    <div
                      key={c.id}
                      onPointerDown={(e) => startDrag(e, c, i, 'move')}
                      style={{
                        position: 'absolute',
                        cursor: 'move',
                        touchAction: 'none',
                        left: `${c.roi.x * 100}%`,
                        top: `${c.roi.y * 100}%`,
                        width: `${c.roi.w * 100}%`,
                        height: `${c.roi.h * 100}%`,
                        border: `${active ? 3 : 2}px solid ${color}`,
                        boxShadow: active ? `0 0 0 2px rgba(255,255,255,0.8)` : 'none',
                        borderRadius: 4,
                        boxSizing: 'border-box',
                      }}
                    >
                      <span style={{ position: 'absolute', top: 2, left: 2, fontSize: 11, fontWeight: 700, color: '#fff', background: color, padding: '1px 5px', borderRadius: 3 }}>
                        {c.label}
                      </span>
                      <div
                        onPointerDown={(e) => startDrag(e, c, i, 'resize')}
                        style={{ position: 'absolute', right: -2, bottom: -2, width: 16, height: 16, cursor: 'nwse-resize', background: color, borderRadius: '4px 0 4px 0', touchAction: 'none' }}
                      />
                    </div>
                  );
                })}
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 8, flexWrap: 'wrap' }}>
                <p style={{ fontSize: 12, color: '#64748b', margin: 0 }}>
                  Geser kotak ke tiap sekat & tarik sudut kanan bawah. Area hijau = segmentasi makanan.
                </p>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                  <button
                    className="btn btn--ghost btn--sm"
                    onClick={() => run(work, ref, comps, { forceAutoDetect: true })}
                    disabled={busy}
                    title="Reset koreksi manual & deteksi otomatis kategori tiap sekat"
                  >
                    <Wand2 size={14} /> Deteksi Ulang Otomatis
                  </button>
                  <button className="btn btn--secondary btn--sm" onClick={() => run(work, ref, comps)} disabled={busy}>
                    <RotateCcw size={14} /> {busy ? 'Memproses...' : 'Analisis ulang'}
                  </button>
                </div>
              </div>

              {/* Diagnostik Pengolahan Citra Digital (Histogram & Otsu per sekat) */}
              {analysis && selectedStats && selectedComp && (
                <div style={{ marginTop: 14, padding: 12, background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, gap: 8, flexWrap: 'wrap' }}>
                    <span style={{ fontSize: 12, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 6, color: '#1e293b' }}>
                      <Layers size={14} /> Diagnostik PCD — Sekat "{selectedComp.label}"
                    </span>
                    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                      <span className="badge badge--purple">
                        PCD: {selectedStats.detectedLabel} ({selectedStats.confidence}%)
                      </span>
                      <span className="badge badge--neutral">
                        {selectedStats.usedOtsu ? `Otsu Aktif (T=${selectedStats.threshold})` : `Lantai Noise (T=${selectedStats.threshold})`}
                      </span>
                    </div>
                  </div>
                  <OtsuHistogramCanvas stats={selectedStats} />
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8, marginTop: 8, fontSize: 11, color: '#475569' }}>
                    <div><strong>Separabilitas η:</strong><br />{(selectedStats.separability * 100).toFixed(1)}%</div>
                    <div><strong>Luas Area:</strong><br />{(selectedStats.coverage * 100).toFixed(1)}%</div>
                    <div><strong>Tekstur Sobel:</strong><br />{selectedStats.edgeDensity.toFixed(1)}</div>
                    <div><strong>Ciri Warna:</strong><br />{selectedStats.colorCue}</div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Kanan: Keputusan + Hasil Prediksi & Gap + Ringkasan Gizi */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ background: decision.bg, color: decision.fg, borderRadius: 12, padding: '14px 18px' }}>
            <div style={{ fontSize: 12, fontWeight: 600 }}>Keputusan Pra-Distribusi (Prediksi Gap ±{tolerance}%)</div>
            <div style={{ fontSize: 26, fontWeight: 700, display: 'flex', alignItems: 'center', gap: 8, margin: '2px 0' }}>
              {summary.assessedCount > 0 && (summary.isLayak ? <CheckCircle2 size={24} /> : <AlertTriangle size={24} />)}
              {decision.title}
            </div>
            <div style={{ fontSize: 13 }}>{decision.sub}</div>
          </div>

          {/* Daftar Prediksi & Gap per Sekat */}
          <div className="table-card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <div className="table-card__title" style={{ margin: 0 }}>Prediksi & Gap per Sekat</div>
              <span style={{ fontSize: 11, color: '#64748b' }}>Klik baris untuk lihat histogram PCD</span>
            </div>

            {rows.length === 0 && <p style={{ color: '#64748b', fontSize: 13 }}>Belum ada sekat. Klik "Tambah sekat".</p>}

            {rows.map((r, i) => {
              const { comp, coverage, predictedGram, countedGram, devPct, normalizedToStandard, gapStatus, predictedMacro, countedMacro, standardMacro } = r;
              const isSelected = i === selectedCompIdx;
              const hasFood = Boolean(comp.foodId);
              const missingNutrition = hasFood && !standardMacro;

              return (
                <div
                  key={comp.id}
                  onClick={() => setSelectedCompIdx(i)}
                  style={{
                    padding: '10px 8px',
                    borderTop: i ? '1px solid #e2e8f0' : 'none',
                    background: isSelected ? '#f8fafc' : 'transparent',
                    borderRadius: 6,
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'nowrap' }}>
                    <span style={{ width: 10, height: 10, borderRadius: 2, flexShrink: 0, background: ROI_COLORS[i % ROI_COLORS.length] }} />
                    <input
                      className="form-input form-input--sm"
                      style={{ width: 78, flexShrink: 0 }}
                      value={comp.label}
                      onChange={(e) => patchComp(comp.id, { label: e.target.value, manualOverride: true })}
                      aria-label="Nama sekat"
                    />
                    <select
                      className="form-input form-input--sm"
                      style={{ flex: 1, minWidth: 110 }}
                      value={comp.foodId}
                      onChange={(e) => onFoodChange(comp, e.target.value)}
                      aria-label={`Makanan sekat ${comp.label}`}
                    >
                      <option value="">- pilih makanan -</option>
                      {foodOptions.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}{!f.nutrition ? ' (tanpa data gizi)' : ''}
                        </option>
                      ))}
                    </select>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                      <input
                        className="form-input form-input--sm"
                        type="number"
                        min={1}
                        style={{ width: 58, textAlign: 'right' }}
                        value={comp.standardGram}
                        onChange={(e) => patchComp(comp.id, { standardGram: Math.max(1, Number(e.target.value) || 1), manualOverride: true })}
                        aria-label={`Standar gram ${comp.label}`}
                      />
                      <span style={{ fontSize: 11, color: '#64748b' }}>g</span>
                    </div>
                    <button
                      className="btn btn--ghost btn--sm"
                      style={{ flexShrink: 0, padding: '4px 6px' }}
                      onClick={(e) => { e.stopPropagation(); removeComp(comp.id); }}
                      aria-label={`Hapus sekat ${comp.label}`}
                      title="Hapus sekat"
                    >
                      <X size={14} />
                    </button>
                  </div>

                  {/* Baris detail Prediksi vs Gap vs Terhitung */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginTop: 6, paddingLeft: 18, flexWrap: 'wrap', fontSize: 12 }}>
                    <div style={{ color: '#475569' }}>
                      {coverage == null ? (
                        <span style={{ color: '#94a3b8' }}>Menunggu foto ompreng</span>
                      ) : (
                        <>
                          <span>Prediksi: <strong>{Math.round(predictedGram ?? 0)} g</strong></span>
                          {predictedMacro && <span> ({Math.round(predictedMacro.calories)} kkal)</span>}
                          {devPct != null && (
                            <span style={{ color: Math.abs(devPct) <= tolerance ? '#0369a1' : '#b45309', marginLeft: 6 }}>
                              gap {devPct > 0 ? '+' : ''}{r1(devPct)}%
                            </span>
                          )}
                          <span style={{ color: '#94a3b8', marginLeft: 6 }}>· area {(coverage * 100).toFixed(0)}%</span>
                          {analysis?.roiStats[i] && (
                            <span style={{ color: '#6d28d9', marginLeft: 6 }}>
                              · PCD: {analysis.roiStats[i].detectedLabel} ({analysis.roiStats[i].confidence}%)
                            </span>
                          )}
                          {normalizedToStandard && (
                            <div style={{ color: '#1d4ed8', fontSize: 11, marginTop: 2 }}>
                              → Terhitung sesuai standar: <strong>{comp.standardGram} g</strong>
                              {countedMacro && ` (${Math.round(countedMacro.calories)} kkal)`}
                            </div>
                          )}
                          {!normalizedToStandard && countedGram != null && hasFood && gapStatus !== 'tepat' && (
                            <div style={{ color: '#64748b', fontSize: 11, marginTop: 2 }}>
                              → Terhitung: <strong>{Math.round(countedGram)} g</strong>
                              {countedMacro && ` (${Math.round(countedMacro.calories)} kkal)`}
                            </div>
                          )}
                          {missingNutrition && (
                            <div style={{ color: '#b45309', fontSize: 11 }}>Data gizi master belum diisi (penilaian berbasis gramasi).</div>
                          )}
                        </>
                      )}
                    </div>
                    <div>
                      {hasFood && gapStatus ? gapBadge(gapStatus) : <span className="badge badge--gray">{hasFood ? '-' : 'Opsional'}</span>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Ringkasan Total Gizi Ompreng (Prediksi Mentah vs Terhitung Pasca-Gap vs Standar) */}
          {summary.standardTotal.calories > 0 && (
            <div className="table-card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, gap: 8, flexWrap: 'wrap' }}>
                <div className="table-card__title" style={{ margin: 0 }}>Ringkasan Gizi Ompreng</div>
                <button className="btn btn--primary btn--sm" onClick={assessAkg} disabled={akgLoading}>
                  <Sparkles size={14} /> {akgLoading ? 'Menilai AKG...' : 'Evaluasi AKG Resmi + ML'}
                </button>
              </div>
              <div style={{ overflowX: 'auto' }}>
                <table className="table" style={{ fontSize: 12, marginBottom: 0 }}>
                  <thead>
                    <tr>
                      <th>Komponen</th>
                      <th>Prediksi Citra</th>
                      <th>Terhitung (Gap)</th>
                      <th>Standar Menu</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><strong>Energi</strong></td>
                      <td>{analysis ? `${Math.round(summary.predictedTotal.calories)} kkal` : '-'}</td>
                      <td><strong>{analysis ? `${Math.round(summary.countedTotal.calories)} kkal` : '-'}</strong></td>
                      <td>{Math.round(summary.standardTotal.calories)} kkal</td>
                    </tr>
                    <tr>
                      <td>Protein</td>
                      <td>{analysis ? `${r1(summary.predictedTotal.protein)} g` : '-'}</td>
                      <td><strong>{analysis ? `${r1(summary.countedTotal.protein)} g` : '-'}</strong></td>
                      <td>{r1(summary.standardTotal.protein)} g</td>
                    </tr>
                    <tr>
                      <td>Karbohidrat</td>
                      <td>{analysis ? `${r1(summary.predictedTotal.carbs)} g` : '-'}</td>
                      <td><strong>{analysis ? `${r1(summary.countedTotal.carbs)} g` : '-'}</strong></td>
                      <td>{r1(summary.standardTotal.carbs)} g</td>
                    </tr>
                    <tr>
                      <td>Lemak</td>
                      <td>{analysis ? `${r1(summary.predictedTotal.fat)} g` : '-'}</td>
                      <td><strong>{analysis ? `${r1(summary.countedTotal.fat)} g` : '-'}</strong></td>
                      <td>{r1(summary.standardTotal.fat)} g</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Panel Evaluasi AKG Permenkes 28/2019 + ML Service */}
      {(akgLoading || akgError || akgResult) && (
        <AkgAssessmentPanel assessment={akgResult} loading={akgLoading} error={akgError} />
      )}

      {/* Pengaturan & Kalibrasi */}
      <details className="table-card" style={{ marginTop: 16 }}>
        <summary style={{ cursor: 'pointer', fontWeight: 700, fontSize: 15 }}>Pengaturan Gap Toleransi & Kalibrasi Citra</summary>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))', gap: 20, marginTop: 14 }}>
          <div>
            <label className="form-label" htmlFor="tray-tol">Batas Gap Toleransi Prediksi: ±{tolerance}%</label>
            <input
              id="tray-tol"
              type="range"
              min={0}
              max={25}
              step={1}
              value={tolerance}
              style={{ width: '100%' }}
              onChange={(e) => setTolerance(Number(e.target.value))}
            />
            <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, marginTop: 6, cursor: 'pointer' }}>
              <input
                type="checkbox"
                checked={normalizeWithinGap}
                onChange={(e) => setNormalizeWithinGap(e.target.checked)}
              />
              <span>Hitung porsi yang mendekati (dalam gap) sesuai standar penuh</span>
            </label>
            <p style={{ fontSize: 12, color: '#64748b', marginTop: 6 }}>
              Contoh: standar nasi 150 g (200 kkal), prediksi citra 138 g (−8%, masih dalam gap ±10%). Sistem menganggapnya mendekati dan menghitungnya 150 g (200 kkal).
            </p>

            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
              <label className="btn btn--ghost btn--sm" style={{ cursor: 'pointer', opacity: work ? 1 : 0.5 }} title="Foto ompreng kosong dari posisi kamera yang sama">
                <ScanLine size={14} /> {ref ? 'Ganti foto ompreng kosong' : 'Foto ompreng kosong'}
                <input type="file" accept="image/*" hidden disabled={!work} onChange={(e) => onPickReference(e.target.files?.[0])} />
              </label>
              <button className="btn btn--ghost btn--sm" onClick={calibrate} disabled={!analysis} title="Anggap kondisi ompreng pada foto ini sebagai porsi standar 100%">
                <Ruler size={14} /> Kalibrasi: foto ini = porsi standar
              </button>
              {Object.keys(calib).length > 0 && (
                <button className="btn btn--ghost btn--sm" onClick={() => setCalib({})}>Reset kalibrasi</button>
              )}
            </div>
            {analysis && (
              <p style={{ fontSize: 12, color: '#64748b', marginTop: 8, display: 'flex', gap: 6 }}>
                <Info size={14} style={{ flexShrink: 0, marginTop: 1 }} />
                <span>
                  Model latar: <strong>{analysis.background === 'referensi' ? 'foto ompreng kosong (CIE Lab)' : 'CIE Lab tepi sekat + Sobel'}</strong>
                  {Object.keys(calib).length > 0 && ', terkalibrasi'}.
                </span>
              </p>
            )}
          </div>

          <div>
            <div className="form-label" style={{ marginBottom: 6 }}>Porsi standar per sekat (gram)</div>
            {comps.map((c) => (
              <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                <span style={{ flex: 1, fontSize: 13 }}>{c.label}</span>
                <input
                  className="form-input form-input--sm"
                  type="number"
                  min={1}
                  style={{ width: 90 }}
                  value={c.standardGram}
                  onChange={(e) => patchComp(c.id, { standardGram: Math.max(1, Number(e.target.value) || 1) })}
                  aria-label={`Porsi standar ${c.label}`}
                />
              </div>
            ))}
          </div>
        </div>
      </details>
    </div>
  );
}
