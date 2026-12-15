# 📋 MBG Nutrition API — Dokumentasi Lengkap

Dokumentasi ini mencakup endpoint yang digunakan oleh sistem **MBG Nutrition** (Mobile Flutter, Web Dashboard Admin & SPPG, serta Machine Learning Service).

> **Tech Stack:** Express.js (Mobile Backend) · NestJS (Dashboard Backend) · FastAPI (ML Service) · Prisma · PostgreSQL · JWT · Scikit-Learn

---

## 🌐 Base URL

| Layanan | Base URL | Keterangan |
|---------|----------|------------|
| **Backend Mobile** | `http://localhost:3000/api/v1` | Autentikasi siswa/guru, profil, notifikasi, laporan menu |
| **Backend Dashboard** | `http://localhost:4000/api/v1` | Manajemen distribusi, Mesin Aturan AKG, SPPG, evaluasi gizi |
| **ML Service** | `http://localhost:8000` | Penilai sekunder (pembanding) & generator saran kombinasi menu |

---

## 📦 Format Response

### ✅ Success
```json
{
  "success": true,
  "message": "Pesan berhasil",
  "data": {}
}
```

### ❌ Error
```json
{
  "success": false,
  "message": "Pesan error",
  "statusCode": 400
}
```

---

## 🔑 Authentication Header

Endpoint yang memerlukan autentikasi harus menyertakan header:
```http
Authorization: Bearer {token}
```

---

## 1. Autentikasi Pengguna & SPPG (Backend Mobile)

### 1.1 Registrasi Pengguna
- **POST** `/auth/register/send-otp` — Body: `{ "email" }`. Mengirim kode OTP 6 digit ke email pada Langkah 1 registrasi dan mengembalikan `otp_token`.
- **POST** `/auth/register/verify-otp` — Body: `{ "email", "code", "otp_token" }`. Memverifikasi kode OTP 6 digit dan mengembalikan `verification_token`.
- **POST** `/auth/register` — Mendukung registrasi 4 tahap dengan `verification_token` (dari Langkah 1), kode SPPG (`sppg_code`), instansi baru (sekolah/posyandu), serta riwayat alergi makanan.

### 1.2 Login Pengguna
- **POST** `/auth/login`
- Respons menyertakan `token`, `user` (snake_case), dan `profile_complete` (`boolean`).
- Jika akun terdaftar via Google tanpa password lokal, endpoint menolak dengan pesan `"Akun ini terdaftar dengan Google. Gunakan tombol Lanjutkan dengan Google."`.

### 1.3 Login / Register dengan Google
- **POST** `/auth/google`
- **Body:** `{ "id_token": "<Google ID Token>" }`
- Backend memverifikasi token langsung ke server Google (`OAuth2Client.verifyIdToken`, `audience = GOOGLE_CLIENT_ID`, `email_verified = true`).
- Jika `google_id` sudah ada -> login; jika `email` sudah ada tanpa `google_id` -> menautkan `google_id` ke akun tersebut; jika belum ada -> membuat akun baru (`role: "student"`, `auth_provider: "google"`, `account_status: "ACTIVE"`).
- Menolak role admin (`admin`, `BGN_ADMIN`, `SPPG_ADMIN`) dan akun non-`ACTIVE`.
- **Response:** `{ "token", "user", "is_new_user": boolean, "profile_complete": boolean }`.

### 1.4 Lengkapi Data Akun Google
- **POST** `/auth/google/complete` *(memerlukan header `Authorization: Bearer {token}`)*
- **Body:** `name`, `gender` (`L` | `P`), `age`, `sppg_code`, `school_id` atau `new_institution`, `class` (opsional), `allergies`, `allergy_other`, `allergy_filled`.
- Menggunakan ulang validasi SPPG, lembaga baru, dan alergi dari alur registrasi. Mengembalikan `user` terbaru dan `profile_complete: true`.

### 1.5 Lupa Password & Reset Password
- **POST** `/auth/forgot-password` — Body: `{ "email" }`. Mengirim kode verifikasi 6 digit via email SMTP (berlaku 15 menit) untuk akun lokal aktif; membalas pesan netral tanpa membuat token untuk akun Google atau email yang tidak terdaftar.
- **POST** `/auth/reset-password` — Body: `{ "email", "code", "new_password" }`. Memverifikasi kode 6 digit dan memperbarui password baru.

### 1.6 Cek SPPG Berdasarkan Kode
- **GET** `/sppg/by-code/:code`
- Digunakan saat pendaftaran untuk validasi kode SPPG unit pelayanan gizi.

### 1.7 Chatbot RAG MBG & Gizi
- **POST** `/chat` *(memerlukan header `Authorization: Bearer {token}`)*
- **Body:** `{ "message": "...", "history": [{ "role": "user|assistant", "content": "..." }] }`
- Backend mengambil konteks profil alergi & menu MBG hari ini pengguna, lalu meneruskan ke `ml-service` (`POST /chat`) yang melakukan retrieval vektor (`gemini-embedding-001`) pada knowledge base MBG/AKG/Isi Piringku/Alergi dan menghasilkan jawaban via Gemini (`gemini-3.5-flash-lite`).
- **Response:** `{ "answer", "sources": [...], "retrieval_mode", "model" }`.

---

## 2. Menu MBG & Makanan

### 2.1 Menu MBG Hari Ini
- **GET** `/mbg-menu/today`
- Mengambil menu MBG hari ini untuk sekolah/SPPG pengguna beserta nilai gizi per makanan.

### 2.2 Menu Mingguan
- **GET** `/mbg-menu`
- Jadwal menu MBG Senin - Jumat sekolah pengguna.

### 2.3 Detail Makanan & Kandungan Gizi
- **GET** `/foods/:id`
- Mengambil detail makanan dan kandungan gizi per 100 gram dari tabel `nutrition`.

---

## 3. Mesin Aturan AKG & Rekomendasi Menu (Backend Dashboard)

### 3.1 Daftar Target AKG Resmi (Permenkes 28/2019)
- **GET** `/akg/targets`
- **Akses:** Admin SPPG & Super Admin.
- Mengembalikan 17 baris acuan target sasaran (balita s.d. ibu menyusui) dengan batas minimum dan maksimum untuk satu kali makan (30-35% AKG harian).

### 3.2 Penilaian Menu Realtime (Assess Menu)
- **POST** `/menus/assess`
- **Body:**
  ```json
  {
    "sasaran": "smp_mts",
    "jenisKelamin": "laki-laki",
    "items": [
      { "foodId": "uuid-food-1", "portionGram": 150 },
      { "foodId": "uuid-food-2", "portionGram": 100 }
    ]
  }
  ```
- **Response:**
  - `targetPerMakan`: Batas min-max energi, protein, lemak, karbo, serat, kalsium, besi.
  - `statusKriteria`: Status tiap zat (`di_bawah`, `dalam_rentang`, `di_atas`, `terpenuhi`, atau `belum_dapat_dinilai` jika data mikronutrisi belum lengkap).
  - `jumlahKriteriaTerpenuhi`: Jumlah kriteria yang lolos (0-7).
  - `hasilMl`: Status pembanding Machine Learning (`statusEnergiPembanding`, `selisihDenganAturan`, dan `keterangan`). Jika ML mati, menampilkan `"Model tidak tersedia"` tanpa merusak hasil aturan resmi.

### 3.3 Saran Kombinasi Menu (Recommend Menu)
- **POST** `/menus/recommend`
- **Body:**
  ```json
  {
    "sasaran": "sma_smk",
    "schoolId": "uuid-school",
    "tanggal": "2026-11-25",
    "limit": 5
  }
  ```
- **Alur Kerja:**
  1. Mengambil makanan aktif yang diizinkan (milik SPPG tersebut + menu master MBG).
  2. Memeriksa riwayat menu sekolah 3 hari terakhir untuk mencegah pengulangan lauk.
  3. Mengambil agregat rating & kepuasan siswa dari database.
  4. Meneruskan ke `ml-service` untuk penyusunan kombinasi dan ranking.
  5. Mengembalikan 5 kartu menu teratas lengkap dengan zat gizi dan alasan Bahasa Indonesia.

---

## 4. Machine Learning Service (FastAPI)

### 4.1 Prediksi Status Energi Pembanding
- **POST** `/predict-status`
- **Body:**
  ```json
  {
    "sasaran": "smp_mts",
    "protein_g": 25.5,
    "lemak_g": 20.0,
    "karbohidrat_g": 95.0
  }
  ```
- **Response:**
  ```json
  {
    "status_pembanding": "dalam_rentang",
    "prediksi_regresi": 1.02,
    "kelas": 1,
    "catatan": "Penilaian Machine Learning sebagai penilai kedua (pembanding) berbasis model regresi linier."
  }
  ```

### 4.2 Generator Rekomendasi Menu
- **POST** `/recommend-menu`
- Menyusun kombinasi makanan seimbang, mengevaluasi aturan AKG, dan meranking berdasarkan kepuasan siswa serta variasi.

---

## 5. Laporan & Masukan Siswa (Feedback & Requests)

### 5.1 Permintaan Usulan Menu Siswa
- **POST** `/reports/menu-requests`
- **GET** `/reports/menu-requests/my`

### 5.2 Rating & Masukan Rasa Makanan
- **POST** `/reports/food-ratings`
- **POST** `/reports/food-feedbacks`
- **GET** `/reports/food-feedbacks/my`

---

## 6. Dashboard Manajemen Distribusi MBG

### 6.1 Jadwal Distribusi
- **GET** `/distribution/schedules`
- **POST** `/distribution/schedule`: Membuat jadwal menu disertai kolom sasaran target AKG.
- **PUT** `/distribution/schedule/:id`: Memperbarui menu dan sasaran target AKG.
- **DELETE** `/distribution/schedule/:id`: Menghapus jadwal.

### 6.2 Laporan Gizi Distribusi (Pengganti Laporan Scan)
- **GET** `/nutrition-reports`: Laporan evaluasi gizi jadwal menu MBG per sekolah dan tanggal.
- **GET** `/nutrition-reports/export`: Ekspor CSV rekapitulasi gizi menu terjadwal.
