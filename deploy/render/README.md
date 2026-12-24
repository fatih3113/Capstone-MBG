# Panduan Deploy Gratis: Hugging Face Gradio (ML) + Render.com (Web & Backend) + Neon (DB)

## 1. Deploy ML Service ke Hugging Face Space (`fatih3113/mbg-ml-service`)
1. Clone repo Space Anda (pakai HTTPS atau SSH):
   ```powershell
   cd ..
   git clone https://huggingface.co/spaces/fatih3113/mbg-ml-service
   ```
2. Jalankan skrip persiapan dari folder `D:\Project-Capstone`:
   ```powershell
   powershell -ExecutionPolicy Bypass -File deploy/hf-ml/prepare-hf-ml.ps1 -TargetDir ..\mbg-ml-service
   ```
3. Push ke Hugging Face Space:
   ```powershell
   cd ..\mbg-ml-service
   git lfs install
   git add .
   git commit -m "feat: deploy ml-service (AKG + RAG + YOLO)"
   git push
   ```
4. Buka **Settings → Variables and secrets** di Space `mbg-ml-service`, lalu isi:
   - `GEMINI_API_KEY` = API key Gemini Anda
   - `AI_BASE_URL` = `https://openrouter.ai/api/v1`
   - `AI_API_KEY` = API key OpenRouter Anda
   - `AI_MODEL` = `openrouter/free`
5. Tunggu Space menjadi **Running**, lalu cek `https://fatih3113-mbg-ml-service.hf.space/health`.

---

## 2. Deploy Dashboard Web + Backend ke Render.com (Gratis, Tanpa Kartu Kredit)
1. Daftar/login di [render.com](https://render.com) menggunakan akun **GitHub**.
2. Klik **New + → Web Service** → pilih repo GitHub `Capstone-MBG`.
3. Isi pengaturan:
   - **Language / Runtime:** `Docker`
   - **Dockerfile Path:** `deploy/render/Dockerfile`
   - **Instance Type:** `Free` (`512 MB RAM`)
   - **Health Check Path:** `/health`
4. Di bagian **Environment Variables**, tambahkan:
   - `DATABASE_URL` = connection string **Direct** Neon Anda (tanpa `-pooler`)
   - `ML_SERVICE_URL` = `https://fatih3113-mbg-ml-service.hf.space`
   - `JWT_SECRET` = string acak panjang
   - `JWT_SECRET_DASHBOARD` = string acak berbeda
   - `GOOGLE_CLIENT_ID` = Web Client ID Google OAuth
   - `ALLOWED_ORIGINS` = `https://<nama-service-render>.onrender.com`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`
5. Klik **Deploy Web Service**.

---

## 3. Build APK Release Flutter
```bash
cd frontend
flutter build apk --release \
  --dart-define=API_BASE_URL=https://<nama-service-render>.onrender.com \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=<GOOGLE_WEB_CLIENT_ID>
```
