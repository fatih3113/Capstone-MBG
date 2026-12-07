export interface Roi {
  x: number;
  y: number;
  w: number;
  h: number;
} // koordinat normal 0..1

export type DetectedFoodGroup = 'nasi' | 'lauk' | 'sayur' | 'buah' | 'kosong';

export const DETECTED_GROUP_LABELS: Record<DetectedFoodGroup, string> = {
  nasi: 'Nasi',
  lauk: 'Lauk',
  sayur: 'Sayur',
  buah: 'Buah',
  kosong: 'Kosong',
};

export const WORK_WIDTH = 640;
const MIN_THRESHOLD = 22;      // lantai threshold agar noise pada sekat kosong tidak dianggap makanan
const MIN_SEPARABILITY = 0.42; // di bawah ini histogram dianggap unimodal -> pakai lantai, bukan Otsu

// Precompute LUT sRGB -> linear (D65) untuk konversi CIE Lab cepat
const SRGB_TO_LINEAR = new Float32Array(256);
for (let i = 0; i < 256; i++) {
  const c = i / 255;
  SRGB_TO_LINEAR[i] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

const labF = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116);

// ── 1. Akuisisi ────────────────────────────────────────────────────────
export function loadImageData(
  file: Blob,
  forceSize?: { w: number; h: number },
): Promise<ImageData> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, WORK_WIDTH / img.naturalWidth);
      const w = forceSize?.w ?? Math.round(img.naturalWidth * scale);
      const h = forceSize?.h ?? Math.round(img.naturalHeight * scale);
      const canvas = document.createElement('canvas');
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        URL.revokeObjectURL(url);
        reject(new Error('Canvas tidak didukung browser'));
        return;
      }
      ctx.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(ctx.getImageData(0, 0, w, h));
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Gagal membaca file gambar'));
    };
    img.src = url;
  });
}

// ── 2. Grayscale (luminance ITU-R BT.601) & Ruang Warna CIE Lab / HSV ───
export function toGray(img: ImageData): Uint8ClampedArray {
  const out = new Uint8ClampedArray(img.width * img.height);
  const d = img.data;
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    out[p] = 0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2];
  }
  return out;
}

function splitChannels(img: ImageData): [Uint8ClampedArray, Uint8ClampedArray, Uint8ClampedArray] {
  const n = img.width * img.height;
  const r = new Uint8ClampedArray(n);
  const g = new Uint8ClampedArray(n);
  const b = new Uint8ClampedArray(n);
  for (let i = 0, p = 0; p < n; i += 4, p++) {
    r[p] = img.data[i];
    g[p] = img.data[i + 1];
    b[p] = img.data[i + 2];
  }
  return [r, g, b];
}

function rgbChannelsToLab(
  r: Uint8ClampedArray,
  g: Uint8ClampedArray,
  b: Uint8ClampedArray,
): { L: Float32Array; a: Float32Array; bLab: Float32Array } {
  const n = r.length;
  const L = new Float32Array(n);
  const a = new Float32Array(n);
  const bLab = new Float32Array(n);

  for (let p = 0; p < n; p++) {
    const rl = SRGB_TO_LINEAR[r[p]];
    const gl = SRGB_TO_LINEAR[g[p]];
    const bl = SRGB_TO_LINEAR[b[p]];

    const x = (0.4124564 * rl + 0.3575761 * gl + 0.1804375 * bl) / 0.95047;
    const y = 0.2126729 * rl + 0.7151522 * gl + 0.0721750 * bl;
    const z = (0.0193339 * rl + 0.1191920 * gl + 0.9503041 * bl) / 1.08883;

    const fx = labF(x);
    const fy = labF(y);
    const fz = labF(z);

    L[p] = 116 * fy - 16;
    a[p] = 500 * (fx - fy);
    bLab[p] = 200 * (fy - fz);
  }
  return { L, a, bLab };
}

function rgbToHsv(r: number, g: number, b: number): { h: number; s: number; v: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return { h, s, v: max };
}

// ── 3. Gaussian Blur 5x5 (kernel separabel [1 4 6 4 1] / 16) ───────────
const K = [1, 4, 6, 4, 1];
export function gaussianBlur(src: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const tmp = new Float32Array(w * h);
  const out = new Uint8ClampedArray(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let k = -2; k <= 2; k++) {
        s += src[y * w + Math.min(w - 1, Math.max(0, x + k))] * K[k + 2];
      }
      tmp[y * w + x] = s / 16;
    }
  }
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let s = 0;
      for (let k = -2; k <= 2; k++) {
        s += tmp[Math.min(h - 1, Math.max(0, y + k)) * w + x] * K[k + 2];
      }
      out[y * w + x] = Math.round(s / 16);
    }
  }
  return out;
}

// ── 4. Deteksi Tepi Sobel 3x3 (indikator tekstur makanan) ──────────────
export function sobelEdges(gray: Uint8ClampedArray, w: number, h: number): Uint8ClampedArray {
  const out = new Uint8ClampedArray(w * h);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const p = y * w + x;
      const tl = gray[p - w - 1], tc = gray[p - w], tr = gray[p - w + 1];
      const ml = gray[p - 1],                      mr = gray[p + 1];
      const bl = gray[p + w - 1], bc = gray[p + w], br = gray[p + w + 1];

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      out[p] = Math.min(255, Math.round((Math.abs(gx) + Math.abs(gy)) * 0.35));
    }
  }
  return out;
}

// ── 5. Thresholding Otsu ───────────────────────────────────────────────
export function otsuThreshold(values: ArrayLike<number>): {
  threshold: number;
  separability: number;
  histogram: number[];
} {
  const hist = new Array<number>(256).fill(0);
  for (let i = 0; i < values.length; i++) hist[values[i]]++;
  const total = values.length;
  if (total === 0) return { threshold: 255, separability: 0, histogram: hist };

  let sumAll = 0;
  let sumSq = 0;
  for (let t = 0; t < 256; t++) {
    sumAll += t * hist[t];
    sumSq += t * t * hist[t];
  }
  const mean = sumAll / total;
  const totalVar = sumSq / total - mean * mean;

  let wB = 0;
  let sumB = 0;
  let best = 0;
  let threshold = 0;
  for (let t = 0; t < 256; t++) {
    wB += hist[t];
    if (wB === 0) continue;
    const wF = total - wB;
    if (wF === 0) break;
    sumB += t * hist[t];
    const mB = sumB / wB;
    const mF = (sumAll - sumB) / wF;
    const between = wB * wF * (mB - mF) * (mB - mF);
    if (between > best) {
      best = between;
      threshold = t;
    }
  }
  // eta = varians antar-kelas / varians total (0..1). Rendah = histogram unimodal (sekat kosong atau penuh).
  const separability = totalVar > 0 ? best / (total * total) / totalVar : 0;
  return { threshold, separability, histogram: hist };
}

// ── 6. Morfologi (elemen penstruktur 3x3) ──────────────────────────────
function morph(mask: Uint8Array, w: number, h: number, erode: boolean): Uint8Array {
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      let v = erode ? 1 : 0;
      scan: for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx;
          const yy = y + dy;
          const m = xx < 0 || yy < 0 || xx >= w || yy >= h ? 0 : mask[yy * w + xx];
          if (erode && !m) {
            v = 0;
            break scan;
          }
          if (!erode && m) {
            v = 1;
            break scan;
          }
        }
      }
      out[y * w + x] = v;
    }
  }
  return out;
}

const opening = (m: Uint8Array, w: number, h: number) => morph(morph(m, w, h, true), w, h, false);
const closing = (m: Uint8Array, w: number, h: number) => morph(morph(m, w, h, false), w, h, true);

// ── 7. Pelabelan komponen terhubung (4-connectivity) ───────────────────
function removeSmallBlobs(mask: Uint8Array, w: number, h: number, minArea: number): Uint8Array {
  const out = new Uint8Array(mask);
  const seen = new Uint8Array(w * h);
  const stack: number[] = [];
  for (let start = 0; start < mask.length; start++) {
    if (!mask[start] || seen[start]) continue;
    const comp: number[] = [];
    stack.push(start);
    seen[start] = 1;
    while (stack.length) {
      const p = stack.pop() as number;
      comp.push(p);
      const x = p % w;
      const y = (p / w) | 0;
      if (x > 0 && mask[p - 1] && !seen[p - 1]) {
        seen[p - 1] = 1;
        stack.push(p - 1);
      }
      if (x < w - 1 && mask[p + 1] && !seen[p + 1]) {
        seen[p + 1] = 1;
        stack.push(p + 1);
      }
      if (y > 0 && mask[p - w] && !seen[p - w]) {
        seen[p - w] = 1;
        stack.push(p - w);
      }
      if (y < h - 1 && mask[p + w] && !seen[p + w]) {
        seen[p + w] = 1;
        stack.push(p + w);
      }
    }
    if (comp.length < minArea) {
      for (const p of comp) out[p] = 0;
    }
  }
  return out;
}

// ── Util tampilan ──────────────────────────────────────────────────────
export function grayToImageData(g: ArrayLike<number>, w: number, h: number, scale = 1): ImageData {
  const img = new ImageData(w, h);
  for (let p = 0; p < w * h; p++) {
    const v = Math.min(255, g[p] * scale);
    img.data[p * 4] = img.data[p * 4 + 1] = img.data[p * 4 + 2] = v;
    img.data[p * 4 + 3] = 255;
  }
  return img;
}

function overlayImage(src: ImageData, mask: Uint8Array): ImageData {
  const { width: w, height: h } = src;
  const out = new ImageData(new Uint8ClampedArray(src.data), w, h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (!mask[p]) continue;
      const isEdge =
        x === 0 || y === 0 || x === w - 1 || y === h - 1 ||
        !mask[p - 1] || !mask[p + 1] || !mask[p - w] || !mask[p + w];
      if (isEdge) {
        out.data[p * 4] = 34;
        out.data[p * 4 + 1] = 211;
        out.data[p * 4 + 2] = 94;
      } else {
        out.data[p * 4] = out.data[p * 4] * 0.55;
        out.data[p * 4 + 1] = Math.min(255, out.data[p * 4 + 1] * 0.55 + 115);
        out.data[p * 4 + 2] = out.data[p * 4 + 2] * 0.55;
      }
    }
  }
  return out;
}

const inRoi = (x: number, y: number, w: number, h: number, r: Roi) =>
  x >= r.x * w && x < (r.x + r.w) * w && y >= r.y * h && y < (r.y + r.h) * h;

function median(arr: number[]): number {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b);
  return s[s.length >> 1];
}

// ── Klasifikasi Posisi-Independen Kategori Makanan (HSV + CIE Lab + Tekstur) ──
function classifyRegionPixels(params: {
  fgPixels: number;
  coverage: number;
  meanL: number;
  meanC: number;
  riceHits: number;
  greenHits: number;
  fruitHits: number;
  meatHits: number;
}): {
  detectedGroup: DetectedFoodGroup;
  detectedLabel: string;
  confidence: number;
  colorCue: string;
} {
  const { fgPixels, coverage, meanL, meanC, riceHits, greenHits, fruitHits, meatHits } = params;

  if (coverage < 0.04 || fgPixels < 30) {
    return {
      detectedGroup: 'kosong',
      detectedLabel: DETECTED_GROUP_LABELS.kosong,
      confidence: 95,
      colorCue: 'Area foreground < 4%',
    };
  }

  const rRatio = riceHits / fgPixels;
  const gRatio = greenHits / fgPixels;
  const fRatio = fruitHits / fgPixels;
  const mRatio = meatHits / fgPixels;

  // Skor gabungan tiap kategori makanan MBG
  const scores: Record<Exclude<DetectedFoodGroup, 'kosong'>, number> = {
    nasi: rRatio * 1.15 + (meanL > 66 && meanC < 22 ? 0.28 : 0),
    sayur: gRatio * 1.25,
    buah: fRatio * 1.15 + (meanL > 54 && meanC > 26 && gRatio < 0.25 ? 0.15 : 0),
    lauk: mRatio * 1.1 + (meanL < 55 && gRatio < 0.25 ? 0.15 : 0),
  };

  const ordered = (Object.entries(scores) as Array<[Exclude<DetectedFoodGroup, 'kosong'>, number]>)
    .sort((a, b) => b[1] - a[1]);

  const [bestGroup, bestScore] = ordered[0];
  const sumScores = ordered.reduce((acc, [, v]) => acc + Math.max(0, v), 0) || 1;
  const confidence = Math.min(98, Math.max(45, Math.round((bestScore / sumScores) * 100)));

  const cueParts: string[] = [`L*=${Math.round(meanL)}`, `C*=${Math.round(meanC)}`];
  if (rRatio >= 0.35) cueParts.push('putih/terang bertekstur');
  else if (gRatio >= 0.3) cueParts.push('hijau dominan');
  else if (fRatio >= 0.3) cueParts.push('cerah hangat (buah)');
  else if (mRatio >= 0.3) cueParts.push('cokelat/gelap (lauk)');

  return {
    detectedGroup: bestGroup,
    detectedLabel: DETECTED_GROUP_LABELS[bestGroup],
    confidence,
    colorCue: cueParts.join(' · '),
  };
}

// ── Pipeline utama ─────────────────────────────────────────────────────
export interface CompartmentPcdStats {
  threshold: number;
  otsuRaw: number;
  separability: number;
  usedOtsu: boolean;
  coverage: number;
  fgPixels: number;
  totalPixels: number;
  meanIntensity: number;
  edgeDensity: number;
  histogram: number[];
  detectedGroup: DetectedFoodGroup;
  detectedLabel: string;
  confidence: number;
  colorCue: string;
}

export interface AnalysisResult {
  w: number;
  h: number;
  thresholds: number[]; // threshold Otsu tiap sekat
  roiStats: CompartmentPcdStats[];
  background: 'referensi' | 'tepi-sekat';
  mask: Uint8Array;
  steps: {
    original: ImageData;
    gray: ImageData;
    blur: ImageData;
    edges: ImageData;
    diff: ImageData;
    binary: ImageData;
    clean: ImageData;
    overlay: ImageData;
  };
}

/**
 * Pipeline Pengolahan Citra Digital (PCD) untuk deteksi area & kategori makanan pada ompreng MBG.
 * Menggunakan CIE Lab terkompresi logaritmik + tekstur Sobel + Otsu per-ROI + Morfologi + CCL + Klasifikasi HSV/Lab.
 *
 * @param work foto ompreng berisi makanan
 * @param ref  (opsional) foto ompreng kosong, posisi kamera sama. Akurasi terbaik.
 * @param rois sekat-sekat ompreng
 */
export function analyzeTray(work: ImageData, ref: ImageData | null, rois: Roi[]): AnalysisResult {
  const { width: w, height: h } = work;
  const n = w * h;
  const gray = toGray(work);
  const grayBlur = gaussianBlur(gray, w, h);
  const edges = sobelEdges(grayBlur, w, h);
  const edgesSmooth = gaussianBlur(edges, w, h);

  // Blur per kanal warna, lalu konversi ke ruang CIE Lab untuk jarak warna perseptual
  const [r, g, b] = splitChannels(work).map((c) => gaussianBlur(c, w, h));
  const workLab = rgbChannelsToLab(r, g, b);
  const diff = new Uint8ClampedArray(n);
  let background: AnalysisResult['background'];

  if (ref) {
    const [r2, g2, b2] = splitChannels(ref).map((c) => gaussianBlur(c, w, h));
    const refLab = rgbChannelsToLab(r2, g2, b2);
    for (let p = 0; p < n; p++) {
      const dL = Math.max(0, Math.abs(workLab.L[p] - refLab.L[p]) - 5);
      const da = workLab.a[p] - refLab.a[p];
      const db = workLab.bLab[p] - refLab.bLab[p];
      const dC = Math.max(0, Math.hypot(da, db) - 3);
      const tClean = Math.max(0, edgesSmooth[p] - 3);

      const cScore = 44 * Math.log1p(dC * 0.4);
      const lScore = 24 * Math.log1p(dL * 0.35);
      const tScore = 28 * Math.log1p(tClean * 0.3);
      diff[p] = Math.min(255, Math.round(cScore + lScore + tScore));
    }
    background = 'referensi';
  } else {
    // Tanpa foto kosong: estimasi warna latar Lab dari piksel sela-sela pembatas sekat
    const bx0 = Math.max(0, Math.min(...rois.map((q) => q.x)) - 0.03);
    const bx1 = Math.min(1, Math.max(...rois.map((q) => q.x + q.w)) + 0.03);
    const by0 = Math.max(0, Math.min(...rois.map((q) => q.y)) - 0.03);
    const by1 = Math.min(1, Math.max(...rois.map((q) => q.y + q.h)) + 0.03);
    const sL: number[] = [];
    const sa: number[] = [];
    const sb: number[] = [];
    for (let y = Math.floor(by0 * h); y < by1 * h; y += 2) {
      for (let x = Math.floor(bx0 * w); x < bx1 * w; x += 2) {
        if (rois.some((q) => inRoi(x, y, w, h, q))) continue;
        const p = y * w + x;
        sL.push(workLab.L[p]);
        sa.push(workLab.a[p]);
        sb.push(workLab.bLab[p]);
      }
    }
    if (sL.length < 200) {
      for (let p = 0; p < n; p += 7) {
        sL.push(workLab.L[p]);
        sa.push(workLab.a[p]);
        sb.push(workLab.bLab[p]);
      }
    }
    const mL = median(sL);
    const ma = median(sa);
    const mb = median(sb);

    for (let p = 0; p < n; p++) {
      const L = workLab.L[p];
      const C = Math.hypot(workLab.a[p], workLab.bLab[p]);
      const dL = Math.max(0, Math.abs(L - mL) - 6);
      const dC = Math.max(0, Math.hypot(workLab.a[p] - ma, workLab.bLab[p] - mb) - 3.5);
      const tClean = Math.max(0, edgesSmooth[p] - 3);

      // Kompresi logaritmik mencegah warna neon/hijau terang menenggelamkan nasi putih & buah pucat
      const cScore = 44 * Math.log1p(dC * 0.4);
      const lScore = 24 * Math.log1p(dL * 0.35);
      const tScore = 28 * Math.log1p(tClean * 0.3);

      // Penguat khusus untuk nasi putih (terang, saturasi rendah, bertekstur) & lauk gelap (ayam kecap/bakar)
      const riceBoost = L > 66 && C < 24 && edgesSmooth[p] >= 4 ? 26 : 0;
      const darkBoost = L < 32 && L < mL - 18 ? 20 : 0;

      diff[p] = Math.min(255, Math.round(0.95 * cScore + 0.85 * lScore + 0.75 * tScore + riceBoost + darkBoost));
    }
    background = 'tepi-sekat';
  }

  // Thresholding Otsu PER SEKAT
  const binary = new Uint8Array(n);
  const rawStats = rois.map((q) => {
    const x0 = Math.floor(q.x * w);
    const x1 = Math.min(w, Math.ceil((q.x + q.w) * w));
    const y0 = Math.floor(q.y * h);
    const y1 = Math.min(h, Math.ceil((q.y + q.h) * h));
    const vals: number[] = [];
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        vals.push(diff[y * w + x]);
      }
    }
    const { threshold: otsuRaw, separability, histogram } = otsuThreshold(vals);
    const usedOtsu = separability >= MIN_SEPARABILITY;
    const t = usedOtsu ? Math.max(otsuRaw, MIN_THRESHOLD) : MIN_THRESHOLD;
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (diff[y * w + x] > t) binary[y * w + x] = 1;
      }
    }
    return { t, otsuRaw, separability, usedOtsu, histogram, x0, x1, y0, y1 };
  });

  const cleaned = removeSmallBlobs(closing(opening(binary, w, h), w, h), w, h, Math.round(n * 0.002));

  // Hitung metrik akhir + klasifikasi jenis makanan per ROI
  const roiStats: CompartmentPcdStats[] = rawStats.map((s) => {
    let fgPixels = 0;
    let totalPixels = 0;
    let sumGray = 0;
    let sumEdge = 0;
    let sumL = 0;
    let sumC = 0;
    let riceHits = 0;
    let greenHits = 0;
    let fruitHits = 0;
    let meatHits = 0;

    for (let y = s.y0; y < s.y1; y++) {
      for (let x = s.x0; x < s.x1; x++) {
        totalPixels++;
        const p = y * w + x;
        if (!cleaned[p]) continue;

        fgPixels++;
        sumGray += gray[p];
        sumEdge += edges[p];

        const L = workLab.L[p];
        const a = workLab.a[p];
        const bVal = workLab.bLab[p];
        const C = Math.hypot(a, bVal);
        sumL += L;
        sumC += C;

        const { h: hue, s: sat, v: val } = rgbToHsv(r[p], g[p], b[p]);

        if (sat < 0.24 && val > 0.58 && L > 64 && C < 25) {
          riceHits++;
        } else if (hue >= 62 && hue <= 168 && sat > 0.16 && a < -4) {
          greenHits++;
        } else if (((hue >= 10 && hue <= 62) || hue >= 330 || hue < 10) && sat > 0.24 && val > 0.52 && L > 50) {
          fruitHits++;
        } else if ((L < 58 && a > 0 && bVal > 2) || val < 0.44) {
          meatHits++;
        }
      }
    }

    const coverage = totalPixels ? fgPixels / totalPixels : 0;
    const meanL = fgPixels ? sumL / fgPixels : 0;
    const meanC = fgPixels ? sumC / fgPixels : 0;
    const cls = classifyRegionPixels({
      fgPixels,
      coverage,
      meanL,
      meanC,
      riceHits,
      greenHits,
      fruitHits,
      meatHits,
    });

    return {
      threshold: s.t,
      otsuRaw: s.otsuRaw,
      separability: s.separability,
      usedOtsu: s.usedOtsu,
      coverage,
      fgPixels,
      totalPixels,
      meanIntensity: fgPixels ? sumGray / fgPixels : 0,
      edgeDensity: fgPixels ? sumEdge / fgPixels : 0,
      histogram: s.histogram,
      ...cls,
    };
  });

  return {
    w,
    h,
    thresholds: roiStats.map((s) => s.threshold),
    roiStats,
    background,
    mask: cleaned,
    steps: {
      original: work,
      gray: grayToImageData(gray, w, h),
      blur: grayToImageData(grayBlur, w, h),
      edges: grayToImageData(edges, w, h, 2),
      diff: grayToImageData(diff, w, h, 1.5),
      binary: grayToImageData(binary, w, h, 255),
      clean: grayToImageData(cleaned, w, h, 255),
      overlay: overlayImage(work, cleaned),
    },
  };
}

// ── 8. Luas area makanan pada satu sekat (0..1) ────────────────────────
export function roiCoverage(mask: Uint8Array, w: number, h: number, roi: Roi): number {
  let fg = 0;
  let total = 0;
  for (let y = Math.floor(roi.y * h); y < Math.min(h, Math.ceil((roi.y + roi.h) * h)); y++) {
    for (let x = Math.floor(roi.x * w); x < Math.min(w, Math.ceil((roi.x + roi.w) * w)); x++) {
      total++;
      if (mask[y * w + x]) fg++;
    }
  }
  return total ? fg / total : 0;
}
