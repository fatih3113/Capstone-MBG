import os

# Matikan Gradio SSR agar tidak bentrok port 7860 dengan Uvicorn di Hugging Face Spaces
os.environ["GRADIO_SSR_MODE"] = "false"

import gradio as gr
import uvicorn
from app.main import app as fastapi_app

try:
    import spaces
except ImportError:
    class _DummySpaces:
        @staticmethod
        def GPU(*args, **kwargs):
            def decorator(fn):
                return fn
            return decorator
    spaces = _DummySpaces()


@spaces.GPU(duration=60)
def gpu_ping() -> str:
    return "ZeroGPU & ML Service aktif."


with gr.Blocks(title="MBG Nutrition ML Service") as demo:
    gr.Markdown(
        """
        # 🍱 MBG Nutrition ML Service
        Layanan Machine Learning untuk platform **Makan Bergizi Gratis (MBG)** aktif.

        ### Endpoint API Aktif:
        - `GET /health` — Health check layanan
        - `POST /predict` — Prediksi kecukupan gizi & AKG (7 status)
        - `POST /rag/chat` — Chatbot RAG Gizi & MBG
        - `POST /ompreng/detect` — Deteksi & hitung jumlah ompreng (YOLO)
        """
    )
    btn = gr.Button("Cek Status ZeroGPU")
    out = gr.Textbox(label="Status")
    btn.click(fn=gpu_ping, outputs=out)


combined_app = gr.mount_gradio_app(fastapi_app, demo, path="/", ssr_mode=False)

if __name__ == "__main__":
    port = int(os.getenv("PORT", "7860"))
    uvicorn.run(combined_app, host="0.0.0.0", port=port)
