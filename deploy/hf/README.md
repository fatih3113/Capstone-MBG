# Panduan Deploy Gratis (Hugging Face Spaces + Neon PostgreSQL)

Konfigurasi di folder ini menggabungkan **Dashboard Web (`frontend-dashboard`)**, **Backend Mobile (`backend`)**, **Backend Dashboard (`backend-dashboard`)**, dan **ML Service (`ml-service`: AKG + RAG + YOLO `best.pt`)** ke dalam **1 container Docker gratis (16 GB RAM)** di Hugging Face Spaces, sedangkan database PostgreSQL memakai **Neon** (atau Supabase).

---

## 1. Siapkan Database PostgreSQL Gratis (Neon)
1. Daftar di [neon.tech](https://neon.tech) (gratis tanpa kartu kredit) lalu buat project baru.
2. Salin connection string `DATABASE_URL` (format `postgresql://user:pass@ep-xxx.neon.tech/neondb?sslmode=require`).
3. Jalankan skema awal dan migrasi dari terminal lokal Anda:
   ```bash
   psql "<DATABASE_URL>" -f db/init.sql
   psql "<DATABASE_URL>" -f db/02_sppg_workflow.sql
   psql "<DATABASE_URL>" -f db/manual_migration_add_google_auth.sql
   psql "<DATABASE_URL>" -f db/manual_migration_add_ompreng_logs.sql
   ```
   *(Atau jalankan langsung via `npx prisma db execute` dari folder `backend`.)*

---

## 2. Siapkan Hugging Face Space (Docker)
1. Buka [huggingface.co/spaces](https://huggingface.co/spaces) → **Create new Space**:
   - **SDK:** pilih **Docker** → **Blank**.
   - **Hardware:** **CPU basic (2 vCPU, 16 GB RAM) — Free**.
2. Hugging Face Spaces membaca `Dockerfile` di root repo Space. Ada dua cara push:
   - **Cara A (Clone Space repo & salin isi repo):**
     Salin isi repo ini ke clone repo Space (pastikan `deploy/hf/Dockerfile` disalin ke `Dockerfile` di root repo Space), lalu `git push`.
   - **Cara B (Dari branch khusus `hf-deploy`):**
     ```bash
     cp deploy/hf/Dockerfile Dockerfile
     git add Dockerfile && git commit -m "chore: root Dockerfile untuk HF Space"
     git push https://huggingface.co/spaces/<username>/<nama-space> HEAD:main
     ```
     *(Tambahkan `README.md` HF Space frontmatter `sdk: docker`, `app_port: 7860` jika diminta oleh Hugging Face).*

3. Buka tab **Settings → Variables and secrets** pada Space Anda, lalu tambahkan **Secrets** berikut:
   - `DATABASE_URL` = connection string Neon Anda
   - `JWT_SECRET` = string acak panjang untuk backend mobile
   - `JWT_SECRET_DASHBOARD` = string acak berbeda untuk backend dashboard
   - `GEMINI_API_KEY` = API key Gemini untuk chatbot RAG (dan embedding)
   - *(Opsional untuk rotasi/multi-provider via 9Router/OpenRouter)* `AI_BASE_URL`, `AI_API_KEY`, `AI_MODEL`
   - `GOOGLE_CLIENT_ID` = Web Client ID Google OAuth Anda
   - `ALLOWED_ORIGINS` = `https://<username>-<nama-space>.hf.space`
   - `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` = kredensial SMTP untuk OTP & lupa password

4. Setelah status Space menjadi **Running**, buka URL Space Anda:
   - Dashboard Web: `https://<username>-<nama-space>.hf.space/`
   - Health check API Mobile: `https://<username>-<nama-space>.hf.space/health`

---

## 3. Build Aplikasi Mobile Flutter untuk Production
Saat membangun APK/AAB release, arahkan `API_BASE_URL` ke URL Hugging Face Space Anda:

```bash
cd frontend
flutter build apk --release \
  --dart-define=API_BASE_URL=https://<username>-<nama-space>.hf.space \
  --dart-define=GOOGLE_SERVER_CLIENT_ID=<GOOGLE_WEB_CLIENT_ID>
```
*(Jangan lupa daftarkan SHA-1 release keystore di Google Cloud Console agar Login Google tetap berjalan pada APK release.)*
