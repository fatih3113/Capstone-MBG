import os
import json
import logging
from typing import List, Optional, Dict, Any
import numpy as np
import pandas as pd
import joblib
from fastapi import FastAPI, File, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from app.rag import generate_rag_answer
from app.ompreng_detector import count_ompreng_from_bytes

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("ml-service")

app = FastAPI(
    title="MBG Nutrition ML Service",
    description="Layanan Machine Learning evaluasi AKG menu MBG (7 status gizi)",
    version="2.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Paths
BASE_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(BASE_DIR, "models")
MODEL_PATH = os.path.join(MODELS_DIR, "model_akg_semua_status.pkl")
META_PATH = os.path.join(MODELS_DIR, "metadata_model.json")

# Load model dict (berisi 7 classifier Pipeline)
models_dict: Dict[str, Any] = {}
metadata: Dict[str, Any] = {}

if os.path.exists(MODEL_PATH):
    try:
        models_dict = joblib.load(MODEL_PATH)
        if os.path.exists(META_PATH):
            with open(META_PATH, "r", encoding="utf-8") as f:
                metadata = json.load(f)
        logger.info(f"Model ML dimuat. Keys: {list(models_dict.keys())}")
    except Exception as e:
        logger.error(f"Gagal memuat model ML: {e}")
else:
    logger.warning(f"File model tidak ditemukan: {MODEL_PATH}")

# ─── Mapping Sasaran ─────────────────────────────────────────────────────────
# Kategori valid untuk OHE dalam model: balita, ibu_hamil_rata, ibu_menyusui_rata,
# sd_1_3, sd_4_6_rata, sma_rata, smp_rata, tk_paud
SASARAN_MAP: Dict[str, str] = {
    # Sudah dalam format yang dikenal model — langsung pakai
    'balita': 'balita',
    'tk_paud': 'tk_paud',
    'sd_1_3': 'sd_1_3',
    'sd_4_6': 'sd_4_6_rata',
    'sd_4_6_rata': 'sd_4_6_rata',
    'smp_mts': 'smp_rata',
    'smp_rata': 'smp_rata',
    'sma_smk': 'sma_rata',
    'sma_rata': 'sma_rata',
    'ibu_hamil': 'ibu_hamil_rata',
    'ibu_hamil_t1': 'ibu_hamil_rata',
    'ibu_hamil_t2': 'ibu_hamil_rata',
    'ibu_hamil_t3': 'ibu_hamil_rata',
    'ibu_hamil_rata': 'ibu_hamil_rata',
    'ibu_menyusui': 'ibu_menyusui_rata',
    'ibu_menyusui_0_6': 'ibu_menyusui_rata',
    'ibu_menyusui_7_12': 'ibu_menyusui_rata',
    'ibu_menyusui_rata': 'ibu_menyusui_rata',
}

TARGET_COLUMNS = [
    'sasaran_id', 'protein_g', 'lemak_g', 'karbohidrat_g',
    'serat_g', 'kalsium_mg', 'besi_mg'
]

TARGET_NAMES = [
    'status_energi', 'status_protein', 'status_lemak', 'status_karbohidrat',
    'status_serat', 'status_kalsium', 'status_besi'
]

def map_sasaran_id(sasaran: str) -> str:
    s = sasaran.lower().strip()
    if s in SASARAN_MAP:
        return SASARAN_MAP[s]
    # Fallback partial match
    if s.startswith("ibu_hamil"):
        return 'ibu_hamil_rata'
    if s.startswith("ibu_menyusui"):
        return 'ibu_menyusui_rata'
    if s.startswith("sd_4_6"):
        return 'sd_4_6_rata'
    if s.startswith("smp"):
        return 'smp_rata'
    if s.startswith("sma"):
        return 'sma_rata'
    # Default ke smp_rata
    logger.warning(f"Sasaran '{sasaran}' tidak dikenali, default ke smp_rata")
    return 'smp_rata'

# ─── Pydantic Schemas ────────────────────────────────────────────────────────

class PredictStatusRequest(BaseModel):
    sasaran: str
    energi_kkal: Optional[float] = Field(default=None, ge=0)  # opsional, dihitung jika tidak ada
    protein_g: float = Field(..., ge=0)
    lemak_g: float = Field(..., ge=0)
    karbohidrat_g: float = Field(..., ge=0)
    serat_g: float = Field(default=0.0, ge=0)
    kalsium_mg: float = Field(default=0.0, ge=0)
    besi_mg: float = Field(default=0.0, ge=0)

class PredictStatusResponse(BaseModel):
    status_energi: str
    status_protein: str
    status_lemak: str
    status_karbohidrat: str
    status_serat: str
    status_kalsium: str
    status_besi: str
    model_available: bool
    catatan: str

# ─── Endpoints ──────────────────────────────────────────────────────────────

@app.get("/health")
def health_check():
    return {
        "status": "ok",
        "model_available": bool(models_dict),
        "model_keys": list(models_dict.keys()) if models_dict else [],
        "model_metadata": metadata
    }

@app.post("/predict-status", response_model=PredictStatusResponse)
def predict_status(req: PredictStatusRequest):
    if not models_dict:
        return PredictStatusResponse(
            status_energi="belum_dapat_dinilai",
            status_protein="belum_dapat_dinilai",
            status_lemak="belum_dapat_dinilai",
            status_karbohidrat="belum_dapat_dinilai",
            status_serat="belum_dapat_dinilai",
            status_kalsium="belum_dapat_dinilai",
            status_besi="belum_dapat_dinilai",
            model_available=False,
            catatan="Model ML tidak tersedia. Pastikan file model sudah dimuat."
        )

    sasaran_id = map_sasaran_id(req.sasaran)

    # Estimasi energi_kkal jika tidak disediakan (4 kcal/g protein & karbohidrat, 9 kcal/g lemak)
    energi_kkal = req.energi_kkal if req.energi_kkal is not None else (
        req.protein_g * 4.0 + req.lemak_g * 9.0 + req.karbohidrat_g * 4.0
    )

    # Pool semua nilai yang mungkin dibutuhkan model
    all_values: Dict[str, Any] = {
        'sasaran_id': sasaran_id,
        'energi_kkal': energi_kkal,
        'protein_g': req.protein_g,
        'lemak_g': req.lemak_g,
        'karbohidrat_g': req.karbohidrat_g,
        'serat_g': req.serat_g,
        'kalsium_mg': req.kalsium_mg,
        'besi_mg': req.besi_mg,
    }

    results: Dict[str, str] = {}
    errors: List[str] = []

    for target_name in TARGET_NAMES:
        clf_info = models_dict.get(target_name)
        if clf_info is None:
            results[target_name] = "belum_dapat_dinilai"
            errors.append(f"Tidak ada model untuk {target_name}")
            continue
        # Ambil Pipeline dari nested dict (tiap entry punya key 'model')
        clf = clf_info['model'] if isinstance(clf_info, dict) else clf_info
        fitur_angka: list = clf_info.get('fitur_angka', []) if isinstance(clf_info, dict) else []
        label_list: list = clf_info.get('label', []) if isinstance(clf_info, dict) else []
        # Kolom yang dibutuhkan: sasaran_id (kategorikal) + fitur_angka
        cols_needed = ['sasaran_id'] + fitur_angka
        try:
            row_data = {c: all_values[c] for c in cols_needed if c in all_values}
            input_df = pd.DataFrame([row_data], columns=[c for c in cols_needed if c in all_values])
            pred_raw = clf.predict(input_df)[0]
            # Decode: jika output numerik (index), petakan ke label string
            if label_list and str(pred_raw).lstrip('-').isdigit():
                idx = int(pred_raw)
                pred_label = label_list[idx] if 0 <= idx < len(label_list) else str(pred_raw)
            else:
                pred_label = str(pred_raw)
            results[target_name] = pred_label
        except Exception as e:
            results[target_name] = "belum_dapat_dinilai"
            errors.append(f"Error prediksi {target_name}: {e}")
            logger.error(f"Prediction error for {target_name}: {e}")

    catatan = "Penilaian Machine Learning sebagai penilai kedua (pembanding). Keputusan resmi mengacu Aturan AKG."
    if errors:
        catatan += f" Peringatan: {'; '.join(errors)}"

    return PredictStatusResponse(
        status_energi=results.get("status_energi", "belum_dapat_dinilai"),
        status_protein=results.get("status_protein", "belum_dapat_dinilai"),
        status_lemak=results.get("status_lemak", "belum_dapat_dinilai"),
        status_karbohidrat=results.get("status_karbohidrat", "belum_dapat_dinilai"),
        status_serat=results.get("status_serat", "belum_dapat_dinilai"),
        status_kalsium=results.get("status_kalsium", "belum_dapat_dinilai"),
        status_besi=results.get("status_besi", "belum_dapat_dinilai"),
        model_available=True,
        catatan=catatan,
    )


class ChatMessageItem(BaseModel):
    role: str = Field(..., description="user | assistant")
    content: str = Field(..., min_length=1, max_length=2000)


class ChatRequest(BaseModel):
    message: str = Field(..., min_length=1, max_length=2000)
    history: Optional[List[ChatMessageItem]] = None
    user_context: Optional[Dict[str, Any]] = None


class ChatResponse(BaseModel):
    answer: str
    sources: List[str]
    retrieval_mode: str
    model: str
    tools_used: List[str] = []
    pending_actions: List[Dict[str, Any]] = []


@app.post("/chat", response_model=ChatResponse)
async def chat_rag(request: ChatRequest):
    """Chatbot RAG seputar program MBG, AKG, gizi seimbang, dan alergi makanan."""
    try:
        history_list = (
            [{"role": m.role, "content": m.content} for m in request.history]
            if request.history
            else None
        )
        result = generate_rag_answer(
            message=request.message,
            history=history_list,
            user_context=request.user_context,
        )
        return ChatResponse(**result)
    except Exception as exc:
        logger.error(f"Error pada /chat RAG: {exc}")
        raise HTTPException(status_code=503, detail=str(exc))


@app.post("/predict/count-ompreng")
async def predict_count_ompreng(
    file: UploadFile = File(...),
    conf: float = Query(default=0.35, ge=0.1, le=0.95),
):
    """Menghitung jumlah ompreng dari foto menggunakan model YOLO lokal (best.pt)."""
    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="File gambar kosong.")
    try:
        return count_ompreng_from_bytes(content, conf_threshold=conf)
    except FileNotFoundError as exc:
        raise HTTPException(status_code=503, detail=str(exc))
    except Exception as exc:
        logger.error(f"Error pada /predict/count-ompreng: {exc}")
        raise HTTPException(status_code=500, detail=f"Gagal memproses gambar ompreng: {exc}")
