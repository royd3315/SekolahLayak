# SekolahLayak

Proyek web Rodianto (T0123015) untuk memantau revitalisasi sekolah 3T dan terdampak bencana, menerima laporan kerusakan, serta memperkirakan prioritas renovasi.

## Menjalankan di Windows

Gunakan Node.js 22 LTS terbaru, lalu jalankan dari folder proyek:

```powershell
npm.cmd ci
npm.cmd run setup:db
npm.cmd run dev
```

Buka http://localhost:3000. Saat DATABASE_URL kosong, dasbor memakai sekolah fiktif. Laporan dan foto demo disimpan di browser pengguna.

## Menyiapkan akun, database, penyimpanan foto, dan AI

1. Jalankan `npm.cmd ci` untuk memasang dependensi dan `npm.cmd run setup:db` untuk menghasilkan Prisma Client.
2. Buat database PostgreSQL khusus SekolahLayak. Salin .env.example menjadi .env dan isi DATABASE_URL. Next.js dan Prisma CLI menggunakan konfigurasi yang sama. Simpan berkas ini secara lokal.
3. Jalankan `npm.cmd run db:migrate`. Untuk memasukkan sekolah fiktif ke database pengujian, jalankan `npm.cmd run db:seed`. Isi tabel schools dengan data sekolah yang telah diverifikasi sebelum memakai aplikasi secara operasional.
4. Isi CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, dan CLOUDINARY_API_SECRET. Aplikasi mengunggah foto sebagai aset authenticated lewat API Cloudinary. Saat pelapor membuka foto dari riwayat, server memeriksa kepemilikan laporan sebelum mengambil gambar.
5. Isi GEMINI_API_KEY dari Google AI Studio dan pilih model yang tersedia pada proyek Gemini. Model bawaan adalah gemini-2.5-flash-lite. Jika menggunakan OpenAI, isi OPENAI_API_KEY dan OPENAI_MODEL serta kosongkan GEMINI_API_KEY. Buka aplikasi, daftar dan masuk, lalu kirim laporan dan buka fotonya dari riwayat. Gunakan deskripsi fasilitas tanpa data pribadi ketika meminta estimasi.

Akun menggunakan kata sandi minimal 12 karakter yang disimpan sebagai hash scrypt. Sesi tersimpan di PostgreSQL dan menggunakan cookie HttpOnly. Alamat email digunakan sebagai identitas masuk. Estimator mengirim jenis fasilitas dan deskripsi ke penyedia AI untuk menghasilkan prioritas, alasan, kebutuhan renovasi, dan pemeriksaan lapangan. Foto menerima JPEG, PNG, dan WebP hingga 4 MB.

## Pemeriksaan tugas

| Ketentuan Rodianto | Implementasi |
| --- | --- |
| Dasbor progres revitalisasi | Kartu ringkasan, grafik rata-rata yang dapat dipilih, dan progres per sekolah. |
| Laporan kerusakan dan foto | Formulir, validasi data, penyimpanan PostgreSQL, foto Cloudinary, dan riwayat pribadi. |
| Filter 3T dan terdampak bencana | Filter kategori dan wilayah serta pencarian sekolah. |
| Estimator prioritas dan kebutuhan | Estimator Gemini atau OpenAI dengan sesi yang tervalidasi. |
| Stack | Next.js, TypeScript, Tailwind CSS, shadcn/ui, Prisma 7, PostgreSQL, Cloudinary, dan Vercel AI SDK. |

## Deployment dan pengumpulan

1. Buat proyek PostgreSQL di Neon. Masukkan koneksi pooled ke DATABASE_URL dan koneksi langsung ke DATABASE_DIRECT_URL di .env lokal. Jalankan `npm.cmd run db:migrate`. Di Vercel cukup isi DATABASE_URL untuk runtime. Kedua URL memuat kredensial, sehingga simpan dalam berkas .env atau pengaturan rahasia hosting.
2. Publikasikan kode, lockfile, migrasi, README, dan PROMPT_LOG ke repositori GitHub. Kecualikan .env, node_modules, dan artefak .next.
3. Impor repositori ke Vercel Hobby sebagai proyek Next.js. Isi variabel yang digunakan di pengaturan Environment Variables untuk Production. Perintah build membaca konfigurasi package.json dan menghasilkan Prisma Client sebelum membangun Next.js.
4. Masukkan data sekolah yang sudah diverifikasi sebelum penggunaan operasional. Untuk demonstrasi tugas, `npm.cmd run db:seed` membuat tiga sekolah dengan nama **SD Contoh**; perlakukan sebagai data fiktif walaupun tersimpan di database nyata.
5. Jalankan `npm.cmd run typecheck` dan `npm.cmd run build`. Setelah deployment, coba versi HP dan laptop. Uji grafik, pencarian, filter, pendaftaran, login, logout, laporan dengan foto, tampilan foto dari riwayat, serta estimator AI. Gunakan akun uji dan pastikan akun kedua tidak dapat membuka foto milik akun pertama.
6. Masukkan URL GitHub dan URL produksi yang telah diuji pada pengumpulan tugas. Status sekarang belum memiliki URL publik terverifikasi.

| Aspek rubrik | Bobot | Bukti yang diperiksa |
| --- | ---: | --- |
| Frontend dan UI/UX | 25% | Dasbor, formulir responsif, Tailwind CSS dan shadcn/ui. |
| Backend, database dan autentikasi | 25% | Migrasi database PostgreSQL, login berbasis sesi, laporan dan lampiran per akun. |
| Relevansi isu dan fitur web | 20% | Pemantauan renovasi sekolah, filter wilayah 3T dan bencana, kanal pelaporan fasilitas. |
| Integrasi AI dan interaktivitas | 15% | Estimator prioritas dan kebutuhan renovasi serta grafik wilayah yang dapat dipilih. |
| Deployment dan dokumentasi | 15% | URL produksi, repositori GitHub, README dan PROMPT_LOG. |

`lib/supabase.ts.legacy` dan direktori `supabase` menyimpan kode dan SQL dari implementasi lama. Aplikasi aktif memakai jalur PostgreSQL dan Cloudinary.
