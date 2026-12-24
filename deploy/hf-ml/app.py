import os
import gradio as gr
import uvicorn
from app.main import app as fastapi_app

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

combined_app = gr.mount_gradio_app(fastapi_app, demo, path="/")

if __name__ == "__main__":
    port = int(os.getenv("PORT", "7860"))
    uvicorn.run(combined_app, host="0.0.0.0", port=port)
