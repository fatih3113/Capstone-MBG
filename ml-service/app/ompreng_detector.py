import base64
import io
import logging
import os
from typing import Any, Dict, List, Optional

from PIL import Image

logger = logging.getLogger("ml-service.ompreng")

APP_DIR = os.path.dirname(os.path.abspath(__file__))
MODELS_DIR = os.path.join(APP_DIR, "models")
OMP_MODEL_PATH = os.path.join(MODELS_DIR, "best.pt")

_yolo_model: Optional[Any] = None
_model_error: Optional[str] = None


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


def count_ompreng_from_bytes(
    image_bytes: bytes,
    conf_threshold: float = 0.35,
    include_annotated: bool = True,
) -> Dict[str, Any]:
    """Menjalankan deteksi YOLO lokal pada foto ompreng dan mengembalikan jumlah serta bounding box."""
    model = _get_model()

    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    device = os.getenv("YOLO_DEVICE", "cpu")
    results = model.predict(source=img, conf=conf_threshold, device=device, verbose=False)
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
        pil_out.save(buf, format="JPEG", quality=82)
        annotated_base64 = base64.b64encode(buf.getvalue()).decode("ascii")

    avg_conf = round(sum(confs) / len(confs), 4) if confs else 0.0

    return {
        "count": len(detections),
        "avg_confidence": avg_conf,
        "detections": detections,
        "annotated_image_base64": annotated_base64,
        "model_path": "models/best.pt",
    }
