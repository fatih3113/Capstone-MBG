import base64
import io
import json
import logging
import os
import re
from typing import Any, Dict, List, Optional

import requests
from PIL import Image

logger = logging.getLogger("ml-service.ompreng")

APP_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(APP_DIR, "models")
OMP_MODEL_PATH = os.path.join(MODELS_DIR, "best.pt")

_yolo_model: Optional[Any] = None
_model_error: Optional[str] = None
_http = requests.Session()


def _get_model():
    global _yolo_model, _model_error
    if _yolo_model is not None:
        return _yolo_model
    if not os.path.exists(OMP_MODEL_PATH):
        _model_error = f"Model YOLO ompreng tidak ditemukan di {OMP_MODEL_PATH}"
        raise FileNotFoundError(_model_error)

    from ultralytics import YOLO

    _yolo_model = YOLO(OMP_MODEL_PATH)
    logger.info(f"Model YOLO ompreng dimuat dari {OMP_MODEL_PATH}. Names: {_yolo_model.names}")
    return _yolo_model


def _count_with_gemini_vision(img: Image.Image) -> Optional[int]:
    """Hitung jumlah ompreng via Gemini Vision API (gambar dikompres max 768px agar hemat token)."""
    api_key = os.getenv("GEMINI_API_KEY", "").strip()
    if not api_key:
        return None

    thumb = img.copy()
    thumb.thumbnail((768, 768))
    buf = io.BytesIO()
    thumb.save(buf, format="JPEG", quality=75)
    b64_img = base64.b64encode(buf.getvalue()).decode("ascii")

    model_name = os.getenv(
        "GEMINI_VISION_MODEL",
        os.getenv("GEMINI_MODEL", "gemini-3.5-flash-lite"),
    ).strip()
    url = f"https://generativelanguage.googleapis.com/v1beta/models/{model_name}:generateContent?key={api_key}"
    prompt = (
        "Hitung jumlah ompreng (wadah makan stainless steel) yang terlihat pada foto ini "
        "secara teliti dari paling atas sampai paling bawah. Setiap 1 tingkat/susunan ompreng dihitung 1, "
        "jangan menghitung 1 ompreng dua kali. "
        'Balas HANYA dengan JSON valid persis seperti ini tanpa teks lain: {"count": <angka_bulat>}'
    )
    payload = {
        "contents": [
            {
                "parts": [
                    {"text": prompt},
                    {"inline_data": {"mime_type": "image/jpeg", "data": b64_img}},
                ]
            }
        ],
        "generationConfig": {"temperature": 0.1, "maxOutputTokens": 256},
    }
    try:
        resp = _http.post(url, json=payload, timeout=8)
        if resp.status_code != 200:
            logger.warning(f"Gemini Vision status {resp.status_code}: {resp.text[:180]}")
            return None
        data = resp.json()
        parts = data.get("candidates", [{}])[0].get("content", {}).get("parts", [])
        text = "".join(p.get("text", "") for p in parts).strip()
        match = re.search(r"\{.*\}", text, re.DOTALL)
        if match:
            parsed = json.loads(match.group(0))
            val = int(parsed.get("count"))
            return max(0, val)
        digits = re.search(r"\b(\d+)\b", text)
        if digits:
            return max(0, int(digits.group(1)))
    except Exception as exc:
        logger.warning(f"Gemini Vision fallback gagal: {exc}")
    return None


def count_ompreng_from_bytes(
    image_bytes: bytes,
    conf_threshold: float = 0.35,
    include_annotated: bool = True,
) -> Dict[str, Any]:
    """Menjalankan deteksi YOLO lokal + Smart Hybrid Gemini Vision saat hasil YOLO kosong/ragu."""
    model = _get_model()

    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    # Perkecil foto resolusi tinggi dari kamera HP agar inferensi CPU & encoding JPEG jauh lebih cepat
    if max(img.size) > 960:
        img.thumbnail((960, 960), Image.Resampling.BILINEAR)
    device = os.getenv("YOLO_DEVICE", "cpu")
    results = model.predict(
        source=img,
        conf=conf_threshold,
        iou=0.45,
        imgsz=640,
        device=device,
        verbose=False,
    )
    res = results[0]

    detections: List[Dict[str, Any]] = []
    confs: List[float] = []
    names = res.names or {}

    if res.boxes is not None and len(res.boxes) > 0:
        for box in res.boxes:
            cls_id = int(box.cls[0].item())
            conf = float(box.conf[0].item())
            xyxy = [round(float(v), 1) for v in box.xyxy[0].tolist()]
            label = str(names.get(cls_id, cls_id))
            detections.append(
                {
                    "label": label,
                    "confidence": round(conf, 4),
                    "bbox": xyxy,
                }
            )
            confs.append(conf)

    annotated_base64: Optional[str] = None
    if include_annotated:
        plotted = res.plot()  # BGR numpy array
        # Konversi BGR ke RGB untuk PIL
        rgb = plotted[:, :, ::-1]
        pil_out = Image.fromarray(rgb)
        buf = io.BytesIO()
        pil_out.save(buf, format="JPEG", quality=72)
        annotated_base64 = base64.b64encode(buf.getvalue()).decode("ascii")

    avg_conf = round(sum(confs) / len(confs), 4) if confs else 0.0
    final_count = len(detections)
    source = "yolo"

    # Smart Hybrid: panggil Gemini Vision jika YOLO kosong atau confidence rata-rata < 0.85
    if final_count == 0 or avg_conf < 0.85:
        vision_count = _count_with_gemini_vision(img)
        if vision_count is not None and vision_count > 0:
            final_count = vision_count
            if avg_conf == 0.0:
                avg_conf = 0.85
            source = "yolo+vision"

    return {
        "count": final_count,
        "avg_confidence": avg_conf,
        "detections": detections,
        "annotated_image_base64": annotated_base64,
        "model_path": "models/best.pt",
        "detection_source": source,
    }
