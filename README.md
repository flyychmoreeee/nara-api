# NARA Academic Assistant API (Express + TypeScript)

Versi Express.js + TypeScript dari NARA Academic Assistant API, siap di-deploy ke **Vercel Serverless** dengan **Supabase PostgreSQL** dan **Cloudflare R2** (untuk bukti nota kas).

## Tech Stack
- **Express.js + TypeScript** (strict mode)
- **Prisma ORM** + **Supabase PostgreSQL**
- **Cloudflare R2** (`@aws-sdk/client-s3`) untuk upload/hapus gambar `receipt_image`
- **Zod** untuk validasi request
- **Day.js** dengan timezone `Asia/Jakarta` (WIB)
- **Swagger UI** di `/api/documentation` (dilindungi Basic Auth)

## Setup Lokal

1. Salin `.env.example` menjadi `.env` dan isi kredensial Supabase, Cloudflare R2, Fonnte, dan Google Spreadsheet:
   ```bash
   cp .env.example .env
   ```
2. Generate Prisma Client dan push schema ke Supabase PostgreSQL:
   ```bash
   npm run db:generate
   npm run db:push
   ```
3. Jalankan server development:
   ```bash
   npm run dev
   ```

## Konfigurasi Supabase PostgreSQL
Di Supabase Dashboard → **Connect → ORMs → Prisma**:
- `DATABASE_URL`: gunakan **Transaction Pooler** (port `6543`) dengan `?pgbouncer=true&connection_limit=1`
- `DIRECT_URL`: gunakan **Direct Connection** (port `5432`) untuk `prisma db push` / `prisma migrate`

## Konfigurasi Cloudflare R2 (Bukti Nota Kas)
1. Buat bucket di Cloudflare R2 (misal `nara-receipts`).
2. Aktifkan **Public Development URL** (`https://pub-xxxx.r2.dev`) atau custom domain, lalu masukkan ke `R2_PUBLIC_URL`.
3. Buat **R2 API Token** (Object Read & Write untuk bucket tersebut), lalu isi `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, dan `R2_SECRET_ACCESS_KEY`.

## Deploy ke Vercel
1. Push folder ini ke GitHub dan import di Vercel (atau jalankan `vercel` CLI).
2. Masukkan semua environment variables dari `.env.example` ke **Vercel Project Settings → Environment Variables**.
3. Pastikan Build Command di Vercel adalah `npm run build` (sudah otomatis menjalankan `prisma generate && tsc`).

## Setup Cron Jobs (Gratis via cron-job.org)
Karena Vercel Hobby hanya mendukung cron 1x/hari, gunakan **cron-job.org** untuk menembak endpoint berikut dengan header `Authorization: Bearer <CRON_SECRET>` (jika `CRON_SECRET` diisi):

| Tugas | Method & Endpoint | Jadwal (WIB / Asia/Jakarta) |
|---|---|---|
| Morning Reminder (Senin) | `POST /api/reminders/trigger-morning` | Senin, `05:00` |
| H-1 Afternoon Reminder | `POST /api/reminders/trigger-d-minus-one` | Senin–Jumat, `16:00` |
| Pre-class Reminder (H-1 Jam) | `POST /api/reminders/trigger-preclass` | Setiap 5 menit (atau 1 menit) |
| Daily Task Reminder | `POST /api/reminders/trigger-daily-tasks` | Setiap hari, `18:00` |
| Sync Hari Libur Nasional | `POST /api/holidays/sync` | Tanggal 1 setiap bulan, `00:05` |
