# Spesifikasi Produk dan Desain Sistem Planet Education

Acuan pengembangan dan UAT untuk landing page serta portal bimbel. Spesifikasi ini melanjutkan PRD v2.1 dengan alur operasional, kontrak API, rancangan Database keuangan, dan draf copywriting harga. Portal demo berjalan di Laragon dengan SQLite. Acuan tarif komersial dan kebijakan operasional yang belum disetujui diberi tanda **[PERLU KONFIRMASI KLIEN]**.

## Ruang lingkup produk

| Area | Hasil yang dibutuhkan |
|---|---|
| Landing page | Calon siswa memahami pilihan program, melihat informasi biaya, dan menghubungi admin melalui WhatsApp. Pengguna terdaftar dapat menemukan tombol Masuk dari header. |
| Master Data | Admin mengelola siswa, orang tua, pengajar, program, jenjang, layanan, mapel, dan paket harga. Satu orang tua dapat terhubung ke beberapa siswa. |
| Akademik | Admin dan pengajar mengelola jadwal sesuai kewenangan. Absensi dan penilaian menghasilkan rekapan dan rapor untuk siswa yang berhak. |
| Keuangan | Admin mengelola tagihan, bukti transfer, fee pengajar, serta pengeluaran. Owner melihat ringkasan dan mengekspor laporan. |
| Pengaturan | Owner dan Admin mengelola profil bimbel dan akun sesuai batas peran. Akun demo tersedia pada instalasi lokal yang mengaktifkannya. |

## Navigasi dan hak akses

Sidebar desktop dan bottom navigation mobile memakai kelompok yang sama sesuai peran. Submenu muncul di dalam kelompok aktif. Tombol **Masuk** pada header landing page menuju `/panel`.

| Menu | Owner | Admin | Pengajar | Orang tua | Siswa |
|---|---|---|---|---|---|
| Dashboard | Ringkasan bisnis, tunggakan, bukti menunggu, ekspor | Ringkasan operasional dan bukti menunggu | Ringkasan jadwal dan absensi kelas sendiri | Ringkasan anak tertaut | Ringkasan sendiri |
| Master Data | Kelola | Kelola | Daftar minimal siswa aktif untuk membuat jadwal | — | — |
| Akademik | Jadwal, koreksi, rekapan, nilai, dan rapor seluruh kelas | Sama seperti Owner | Buat jadwal sendiri, isi absensi dan nilai kelas sendiri, serta lihat rapor sesuai lingkup | Jadwal, absensi, dan rapor anak tertaut | Jadwal, absensi, dan rapor sendiri |
| Keuangan | Tagihan, paket, fee, pengeluaran, laporan, dan ekspor | Tagihan, paket, fee, dan pengeluaran | Estimasi fee sendiri | Tagihan dan unggah bukti untuk anak tertaut | Tagihan dan unggah bukti untuk diri sendiri |
| Pengaturan | Profil, tarif publik, dan akses sesuai batas Owner | Profil, tarif publik, dan akun operasional | — | — | — |

Akun orang tua dan siswa sama-sama berperan `Ortu/Siswa` pada API saat ini. `linkType=parent` membatasi akses melalui `student.parent_id`. `linkType=student` membatasi akses ke satu ID siswa. Server menerapkan batas yang sama pada tampilan, perubahan data, dan unduhan. Akses ke berkas bukti transfer tersedia untuk Owner dan Admin. Perubahan peran Owner dan penonaktifan akun sendiri dibatasi oleh server.

## Alur pendaftaran dan Master Data

1. Calon siswa memilih jenjang, layanan, dan program di landing page. Form membuka draf pesan WhatsApp. Pengunjung meninjau dan mengirim pesan dari WhatsApp.
2. Admin memeriksa apakah profil orang tua sudah ada, lalu menautkan siswa ke profil yang dipilih atau membuat profil baru. Profil orang tua memuat nama, nomor WhatsApp, dan alamat. Profil siswa memuat identitas, jenjang, sekolah, kelas, program, dan status aktif.
3. Admin memilih paket aktif berdasarkan program, jenjang, layanan, dan aturan bayar. Saat ini profil dapat disimpan dengan status pembayaran **Belum diatur**, lalu paket dipilih melalui **Atur tagihan**. Aturan **Per sesi** atau **Per bulan** berasal dari paket yang dipilih. Admin dapat mengisi tarif manual, termasuk nol apabila memang disetujui.
4. Sistem menyimpan tanggal pendaftaran, identitas paket, program, layanan, aturan bayar, dan nominal yang berlaku untuk siswa. Nominal tagihan yang sudah aktif tetap mengikuti snapshot saat dibuat. Draf awal yang masih menunggu sesi dapat mengikuti perubahan tarif pendaftaran.
5. Admin membuat akun portal dan menautkan email ke profil pengajar, orang tua, atau siswa. Pada Laragon, kredensial login lokal dibuat melalui CLI sesuai README.

Katalog awal mencakup Akademik dan Non-Akademik, layanan Reguler dan Privat, serta jenjang TK, SD, SMP, SMK/SMA, dan Umum. Mapel terhubung ke program. Gunakan pilihan mapel aktif pada desain formulir. Saat ini jadwal dan penilaian menyimpan nama mapel sebagai teks, sehingga perubahan nama katalog perlu mempertahankan isi histori.

Validasi paket saat ini memeriksa jenjang, status aktif, dan pembatasan perubahan pendaftaran yang sudah tersimpan. Pada desain lanjutan, filter pilihan paket berdasarkan jenjang dan program siswa, lalu validasi keduanya di server. Paket yang salah program dapat menyebabkan sesi siswa tidak memenuhi syarat penagihan.

## Jadwal absensi dan rapor

### Kalender kelas

1. Pengguna memilih tampilan Bulan, Minggu, atau Hari. Reguler memakai biru, Privat memakai ungu, dan Non-Akademik memakai oranye. Tampilkan label program atau layanan agar warna memiliki padanan teks.
2. Klik tanggal untuk membuka formulir. Owner dan Admin memilih pengajar. Pengajar hanya dapat membuat jadwal atas namanya sendiri. Form memuat tanggal, waktu mulai, durasi, ruang, program, layanan, mapel, dan daftar siswa.
3. Server memeriksa irisan waktu pada tanggal yang sama untuk pengajar, ruang, dan siswa. Dua kelas yang bersambungan tepat pada waktu selesai dapat disimpan. Jadwal batal dikecualikan dari pemeriksaan. Sesi harus selesai pada tanggal yang sama dalam WIB.
4. Admin mengubah jadwal atau membatalkan sesi. Perubahan detail sesi yang telah terlaksana memerlukan koreksi status melalui Absensi terlebih dahulu. Konflik pengajar, ruang, atau siswa menghasilkan HTTP `409` dan formulir menyediakan kesempatan memperbaiki pilihan.

### Absensi dan rekapan

1. Setelah waktu kelas berakhir, pengajar mengisi status kehadiran siswa pada jadwal sendiri. Status yang tersedia adalah **Hadir**, **Izin**, **Sakit**, dan **Alpa**. Entri kosong menunjukkan absensi belum diisi.
2. Owner atau Admin dapat mengoreksi status sesi dan mencatat kehadiran pengajar. Sesi terlaksana dengan pengajar hadir masuk perhitungan fee. Siswa hadir pada sesi yang memenuhi paket dapat memicu draf tagihan.
3. Akademik → Absensi → Rekapan menyediakan filter bulan, ruang kelas, kelas siswa, pengajar, dan siswa. Ringkasan menampilkan total per status. Rekapan pengajar juga menampilkan sesi dengan absensi yang belum diisi.
4. Jika absensi dikoreksi setelah pembayaran atau saat bukti transfer menunggu, simpan histori kegiatan dan tampilkan kasus untuk penanganan admin. Kebijakan penyesuaian transaksi tersebut tercantum pada bagian keputusan klien.

### Penilaian dan rapor

| Format | Kontrol UI | Validasi |
|---|---|---|
| Angka | Input numerik | Bilangan bulat 0–100 |
| Huruf | Dropdown | A, B+, B, B-, atau C |
| Catatan pengajar | Text area | Narasi wajib dalam mode Narasi. Catatan tambahan tersedia pada mode angka dan huruf. |

Pengajar memilih siswa yang tercantum pada jadwalnya untuk program terkait. Rapor memakai rentang tanggal inklusif untuk periode bulanan, semester, atau kustom. Pilihan semester saat ini menggunakan Januari–Juni atau Juli–Desember dari bulan acuan. PDF berisi kop lembaga, identitas siswa, periode, nilai, narasi, dan rekapan absensi. Nama penandatangan berasal dari Profil Bimbel bila diisi. Salinan untuk orang tua dan siswa memakai watermark. Watermark menandai salinan dan otorisasi unduhan tetap dilakukan oleh server.

## Aturan keuangan

### Penerbitan tagihan

| Kejadian | Aturan |
|---|---|
| Daftar paket bulanan | Invoice pertama jatuh tempo pada tanggal pendaftaran. Periode selanjutnya memakai tanggal asal pendaftaran. Jika hari tersebut tidak tersedia, gunakan hari terakhir bulan itu. Contoh untuk tahun nonkabisat, 31 Januari → 28 Februari → 31 Maret. |
| Sinkronisasi periode | Sistem mengejar periode jatuh tempo dengan satu kunci per pendaftaran dan indeks periode. Implementasi saat ini hanya menerbitkan tagihan untuk siswa aktif saat sinkronisasi dan tetap memajukan indeks pada siswa nonaktif. |
| Daftar paket per sesi | Buat draf awal pada tanggal pendaftaran dengan status menunggu sesi. Draf awal tersedia bagi pengelola. |
| Sesi terlaksana | Kehadiran **Hadir** memicu tagihan jika program dan layanan cocok dengan paket serta sesi berlangsung sejak tanggal pendaftaran. Sesi pertama yang diproses menautkan draf awal dan mempertahankan tanggal tagihan awal. Sesi berikutnya membuat satu draf per siswa per sesi. |
| Koreksi kehadiran | Sistem dapat membatalkan draf sesi bila siswa kemudian tercatat tidak hadir dan belum ada pembayaran atau bukti menunggu. Penyimpanan absensi berulang mempertahankan satu tagihan untuk kunci yang sama. |
| Tagihan manual | Pengelola mengisi siswa, layanan, tarif satuan, kuantitas, keterangan, dan jatuh tempo. Tagihan yang sudah menerima pembayaran tidak bisa diturunkan di bawah total yang telah dibayar. |

Draf sesi yang sudah memiliki sesi dapat dilihat dan dibayar oleh keluarga pada implementasi saat ini. Pembayaran pertama mengubah draf menjadi tagihan aktif. Draf dikecualikan dari tunggakan. Semantik penerbitan draf dan tunggakan untuk paket per sesi perlu keputusan klien sebelum dipakai pada transaksi riil.

### Bukti transfer dan pembayaran

1. Keluarga memilih tagihan dalam lingkupnya dan mengisi tanggal serta nominal transfer. Bukti memakai PDF, JPEG, PNG, atau WebP dengan batas 700.000 byte. Server memvalidasi format aktual berkas.
2. Sistem menyimpan bukti berstatus **Menunggu** dan membatasi satu bukti menunggu per tagihan. Daftar tagihan menampilkan total pembayaran yang telah dicatat, sisa, dan status verifikasi.
3. Owner atau Admin membuka bukti dan memilih **Diterima** atau **Ditolak**. Penolakan membutuhkan catatan. Penerimaan mencatat pembayaran dan memperbarui status verifikasi dalam satu perubahan Database.
4. Server menghitung ulang sisa tagihan ketika verifikasi. Persetujuan yang sama dua kali ditolak. Pembayaran manual oleh pengelola tetap tersedia dan memakai pembatasan nominal yang sama.
5. Pengingat WhatsApp membuka draf pesan yang dapat ditinjau pengelola. Aksi kirim dilakukan di WhatsApp.

### Fee pengajar dan laporan Owner

| Komponen | Perhitungan |
|---|---|
| Fee per sesi | Jumlahkan tarif yang berlaku pada tanggal setiap sesi terlaksana dengan mentor hadir. Tarif Reguler dan Privat dapat berbeda. |
| Fee bulanan | Gunakan tarif tetap yang berlaku pada akhir bulan. Jika skema berubah ke bulanan di tengah periode, kode saat ini menjumlahkan fee dari sesi berhak pada skema lama dengan tarif bulanan akhir bulan. |
| Pendapatan | Jumlah pembayaran tercatat dengan tanggal pembayaran dalam bulan pilihan. Bukti yang masih menunggu belum masuk pendapatan. |
| Pengeluaran operasional | Jumlah pengeluaran berstatus tercatat pada bulan pilihan, menurut kategori dan tanggal transaksi. |
| Selisih laporan | Pendapatan dikurangi pengeluaran operasional dan estimasi fee. Estimasi fee berasal dari perhitungan sesi dan tarif, sehingga total pengeluaran laporan menggabungkan biaya yang dicatat dan estimasi. |
| Tunggakan aktif | Jumlah sisa tagihan aktif yang telah lewat jatuh tempo pada saat laporan dibuka. Angka ini memakai tanggal hari ini. |
| Siswa aktif | Jumlah profil siswa berstatus aktif saat laporan dibuka. |
| Ekspor | Owner mengunduh PDF atau XLSX menggunakan bulan yang sama dengan dashboard. |

## Data model dan desain Database

### Penyimpanan yang dipakai saat ini

SQLite untuk Laragon dan D1 untuk deployment Sites memakai struktur berikut. Kedua adapter menyediakan transaksi penyimpanan dengan pemeriksaan `revision`.

| Tabel fisik | Struktur dan isi |
|---|---|
| `planet_state` | `id` tetap 1, `revision`, `payload` terenkripsi. Mencakup akun portal, pengajar, jadwal, penilaian, katalog, paket, tagihan, pembayaran, pengeluaran, dan pengaturan. |
| `planet_parent` | `id` sebagai primary key dan `payload` terenkripsi untuk profil orang tua. |
| `planet_student` | `id`, `parent_id` sebagai foreign key yang dapat kosong untuk data lama, dan `payload` terenkripsi untuk profil serta aturan bayar siswa. Index tersedia pada `parent_id`. |
| `planet_proof` | `id` dan `payload` terenkripsi untuk konten dan tipe berkas bukti pembayaran. |

Kredensial lokal tersimpan terpisah sebagai hash dengan salt. Penulisan profil, tagihan, dan bukti menggunakan transaksi atau batch adapter yang sama. Jika dua perubahan membaca revisi yang sama, perubahan yang kalah menerima `409`.

### Relasi logis portal

| Entitas | Field utama | Relasi dan batas data |
|---|---|---|
| Orang tua | `id`, nama, WhatsApp, alamat | Satu profil dapat ditautkan ke beberapa siswa. |
| Siswa | `id`, `parent_id`, nama, jenjang, sekolah, kelas, program, status | Satu profil orang tua per siswa. Aturan bayar tertaut ke siswa. |
| Pengajar | `id`, nama, kontak, mapel, jenjang, ketersediaan, status | Satu pengajar memiliki beberapa sesi dan beberapa versi tarif. |
| Program dan mapel | Kunci program, ID mapel, nama mapel, status | Satu program memiliki beberapa mapel. Jenjang dan layanan dipilih dari katalog yang sesuai. |
| Sesi kelas | `id`, `mentorId`, tanggal, waktu, durasi, ruang, program, layanan, mapel, status | Satu pengajar per sesi. Sesi dapat memuat beberapa siswa melalui `studentIds`. |
| Kehadiran | ID sesi, ID peserta, status | Satu status per siswa per sesi. Status pengajar tersimpan pada sesi. |
| Penilaian | `id`, `studentId`, `mentorId`, program, mapel, tanggal, format, nilai, catatan | Satu record mengacu pada satu siswa dan satu pengajar. Rapor dirakit dari penilaian dan sesi dalam periode terpilih. |
| Akun | `id`, email, peran, status, `recordId`, `linkType` | Email unik. Akun nonpengelola mengacu pada profil yang sesuai dengan peran. |

### Rancangan tabel keuangan untuk pengembangan lanjutan

Desain relasional berikut ditujukan untuk pencarian dan rekonsiliasi transaksi. Pakai UUID dalam `TEXT`, nilai rupiah dalam `INTEGER`, tanggal bisnis ISO `YYYY-MM-DD` dalam WIB, dan timestamp audit dalam UTC. Biarkan relasi siswa dan orang tua merujuk ke tabel yang sudah ada. Pertahankan enkripsi untuk berkas bukti dan metadata pribadi yang perlu dilindungi. Kebijakan detail penyimpanan dan retensi tercantum pada bagian keputusan klien.

| Tabel | Kolom utama | Constraint dan index |
|---|---|---|
| `price_packages` | `id`, `program_key`, `level_key`, `service`, `billing_rule`, `amount`, `active` | Satu paket aktif per kombinasi program, jenjang, layanan, dan aturan. `amount >= 0`. |
| `billing_enrollments` | `id`, `student_id`, `package_id`, `registered_on`, `program_key`, `service`, `billing_rule`, `agreed_amount`, `next_month_index` | FK siswa dan paket. Satu aturan berjalan per siswa sesuai cakupan v2.1. Simpan nilai kesepakatan sebagai snapshot. |
| `invoices` | `id`, `student_id`, `enrollment_id` opsional, `session_id` opsional, `auto_key` opsional, `source`, `due_on`, `unit_amount`, `quantity`, `amount`, `state`, `description` | `UNIQUE(auto_key)` untuk tagihan otomatis. Index `(student_id, due_on)` dan `(state, due_on)`. `quantity > 0`, `amount = unit_amount × quantity`. |
| `transfer_submissions` | `id`, `invoice_id`, `proof_id`, `amount`, `transferred_on`, `state`, `submitted_by`, `reviewed_by`, `reviewed_at`, `review_note` | FK invoice dan `planet_proof`. Partial unique index pada `invoice_id` untuk status `PENDING`. Nominal positif. Index `(state, transferred_on)`. |
| `payments` | `id`, `invoice_id`, `transfer_id` opsional, `proof_id` opsional untuk pembayaran manual, `paid_on`, `amount`, `recorded_by`, `recorded_at`, `note` | FK invoice, bukti, dan transfer bila tersedia. `UNIQUE(transfer_id)` untuk satu hasil pembayaran per bukti yang disetujui. Index `(invoice_id, paid_on)` dan `(paid_on)`. Nominal positif. |
| `mentor_fee_rates` | `id`, `mentor_id`, `effective_on`, `scheme`, `regular_amount`, `private_amount` | `UNIQUE(mentor_id, effective_on)`. Tarif nonnegatif. Riwayat dibaca menurut tanggal mengajar atau akhir bulan. |
| `operating_expenses` | `id`, `spent_on`, `category`, `description`, `amount`, `recorded_by`, `updated_at` | Nominal positif. Index `(spent_on, category)`. |
| `finance_audit_events` | `id`, `entity_type`, `entity_id`, `action`, `actor_id`, `occurred_at`, `details` | Index `(entity_type, entity_id, occurred_at)`. Catat penerbitan dan pembatalan invoice, keputusan verifikasi, koreksi transaksi, dan perubahan tarif. |

Nilai `state` invoice yang diusulkan adalah `PENDING_SESSION`, `DRAFT`, `ISSUED`, dan `VOID`. Status pembayaran parsial, lunas, dan terlambat dihitung dari nominal, pembayaran tercatat, serta jatuh tempo. Kunci `student_id`, `package_id`, `enrollment_id`, dan `invoice_id` memakai FK ketika tabel dirilis. Sementara pengajar, akun, dan jadwal masih berada pada `planet_state`, referensi ke entitas tersebut divalidasi dalam transaksi aplikasi.

Draf awal per sesi memakai kunci `<enrollment>:initial`. Ketika ditautkan ke sesi, transaksi memperbarui kunci menjadi `<enrollment>:session:<session>`. Invoice bulanan memakai `<enrollment>:month:<index>`. Persetujuan transfer harus memeriksa status `PENDING`, hitung saldo, masukkan pembayaran, ubah status, serta catat audit dalam satu transaksi. Pembatalan atau perubahan finansial setelah pembayaran memerlukan kebijakan yang disetujui sebelum implementasi.

### Urutan migrasi ke tabel keuangan

1. Buat backup konsisten Database dan kunci enkripsi. Uji pemulihan pada salinan terenkripsi.
2. Tambah tabel dan constraint, lalu migrasikan data dari snapshot dengan ID, kunci tagihan otomatis, tanggal transaksi, dan referensi bukti yang sama. Pertahankan penanda untuk data historis yang belum memiliki identitas pelaku.
3. Pada salinan, bandingkan jumlah record, saldo per invoice, referensi bukti, total bulanan, fee, dan total tunggakan terhadap versi aktif. Uji migrasi berulang memakai kunci yang sama.
4. Jalankan cutover dalam jendela tanpa penulisan. Alihkan pembacaan dan penulisan bersama setelah rekonsiliasi lulus. Tetapkan titik rollback sebelum akses tulis dibuka kembali. Jika rollback diperlukan setelah operasi baru tercatat, rekonsiliasi transaksi baru terlebih dahulu.

## Kontrak API saat ini

| Method dan route | Akses | Input dan keluaran |
|---|---|---|
| `GET /api/prices`, `GET /api/profile` | Publik | Data rentang tarif serta nama, alamat, dan telepon bisnis yang ditampilkan di landing page. |
| `GET /api/panel` | Publik untuk status sesi, terautentikasi untuk data portal | Status login dan setup bagi pengunjung. Pengguna aktif menerima profil akun dan data yang diizinkan. |
| `POST /api/setup` | Penyiapan awal | Kunci setup, serta email untuk Laragon. Membuat Owner awal jika Database belum memiliki akun portal. |
| `POST /api/login`, `POST /api/logout` | Mode lokal | Email dan sandi untuk login. Login dan logout mengatur cookie sesi. |
| `POST /api/demo-login` | Mode lokal dengan konfigurasi demo | `role` mengembalikan email akun demo dan sandi sementara sekali pakai. Sandi biasa tetap diproses melalui login lokal. |
| `POST /api/edit` | Sesuai koleksi dan lingkup peran | `collection`, `values`, serta `id` jika memperbarui record. Koleksi mencakup akun, profil, siswa, orang tua, pengajar, katalog, paket, jadwal, absensi, nilai, tagihan, pembayaran, transfer, verifikasi, dan pengeluaran. |
| `POST /api/billing/sync` | Mengandalkan pembatasan lingkungan dan pemeriksaan Origin saat ini | Menggunakan tanggal WIB sistem dan mengembalikan status serta tanggal. Isi permintaan tidak menentukan jam, nominal, atau tanggal penerbitan. |
| `GET /api/fees?month=YYYY-MM` | Owner, Admin, Pengajar | Rekap fee bulanan. Pengajar hanya menerima fee miliknya. |
| `GET /api/finance?month=YYYY-MM` | Owner | Ringkasan, pengeluaran, fee, tunggakan aktif, dan penerimaan pembayaran. |
| `GET /api/finance/download?month=YYYY-MM&format=pdf` | Owner | Unduhan PDF. Gunakan `format=xlsx` untuk Excel. |
| `GET /api/report.pdf?student=<id>&from=<tanggal>&to=<tanggal>` | Pengguna dengan akses ke siswa terkait | PDF rapor dalam rentang tanggal inklusif. |
| `GET /api/proof/<id>` | Owner dan Admin | Berkas bukti yang dirujuk oleh tagihan. |

Validasi input menghasilkan `400`. Kredensial lokal salah menghasilkan `401`. Akses ditolak menghasilkan `403`. Konflik jadwal, revisi, atau verifikasi menghasilkan `409`. Pada UI, tampilkan pesan di sekitar aksi dan pertahankan data isian saat penyimpanan gagal. Penulisan JSON memakai pemeriksaan Origin. Endpoint rekonsiliasi terjadwal memerlukan autentikasi service atau pembatasan privat yang terverifikasi sebelum dipakai lintas jaringan.

## Kebutuhan operasional

- Batasi portal demo ke lingkungan lokal dengan data fiktif. Pada lingkungan produksi, uji otorisasi API, penggunaan HTTPS, dan cookie sesi. Simpan kunci enkripsi dan kredensial melalui penyimpanan yang dilindungi.
- Cadangkan Database dengan metode yang menghasilkan snapshot konsisten dan simpan kunci pemulihan secara terpisah. Uji pemulihan profil, bukti transfer, dan akses laporan pada salinan.
- Pantau kegagalan sinkronisasi dan konflik penyimpanan. Log mencatat waktu, jenis operasi, hasil, serta ID korelasi bila tersedia. Hindari pencatatan sandi, bukti pembayaran, dan isi rapor dalam log operasional.

## Standar desain UI dan kode

### Tata letak tipografi dan warna

- Susun setiap layar berdasarkan tugas utama. Gunakan kolom tunggal untuk form, tabel untuk data yang perlu dibandingkan, dan kalender untuk jadwal. Hindari susunan tiga kolom kartu bento atau kartu fitur kecuali kebutuhan layar menyatakannya.
- Bedakan judul halaman, judul bagian, label, dan isi melalui ukuran, bobot, dan spasi. Sisakan ruang antarbagian yang cukup untuk memisahkan kelompok informasi.
- Pakai palet netral atau monokromatik dengan paling banyak satu warna aksen untuk tindakan dan navigasi. Hindari gradien ungu-biru dan efek glow neon berlebihan. Ukur kontras setiap teks terhadap latar aktualnya dengan batas minimum 4.5:1, termasuk teks tombol, label, dan pesan error.
- Gunakan warna kalender sesuai kategori yang ditetapkan PRD. Warna kategori berfungsi sebagai penanda data. Tampilkan label teks kategori dan status secara langsung.

### Mikro-kopi dan aksesibilitas

- Gunakan label yang menjelaskan aksi atau hasil, misalnya **Simpan jadwal**, **Unggah bukti transfer**, dan **Unduh rapor PDF**. Untuk kegagalan, sebutkan penyebab dan tindakan yang dapat dilakukan, misalnya **Ruang sudah terpakai pada jam ini. Pilih waktu atau ruang lain.**
- Pilih elemen HTML sesuai fungsi, seperti `button` untuk aksi, `a` untuk navigasi, serta `label` yang terhubung dengan input. Gunakan ARIA untuk menyampaikan nama atau status yang belum tersedia dari elemen HTML.
- Pastikan fokus keyboard terlihat, urutan tab mengikuti urutan tugas, dan umpan balik penyimpanan dapat dibaca pembaca layar. Uji login, navigasi, kalender, dan tagihan pada desktop dan mobile.

### Kualitas kode dan pemeriksaan perubahan

- Tempatkan aturan bisnis dan validasi server pada modul yang sudah menangani fungsi tersebut. Gunakan ulang komponen atau helper yang sesuai dan buat abstraksi baru jika ada tanggung jawab yang jelas.
- Gunakan nama fungsi dan variabel yang menjelaskan maksudnya. Batasi komentar pada alasan keputusan, aturan bisnis yang sulit disimpulkan dari kode, dan efek samping yang perlu diketahui pemelihara.
- Sebelum perubahan diterima, periksa kontras, akses keyboard, label formulir, pesan kegagalan, dan alur utama fitur. Jalankan pemeriksaan kode dan build proyek.

## Landing page dan copywriting harga

### Struktur dan perilaku

| Bagian | Isi atau aksi |
|---|---|
| Header | Logo, navigasi program dan biaya, tombol Masuk, serta akses pendaftaran. Pada layar sempit, tombol Masuk tetap tersedia di header. |
| Hero | Identitas Planet Education sebagai bimbel di Klaten, manfaat pendampingan, CTA Daftar Sekarang, dan tautan Lihat Program. |
| Program dan metode | Kartu layanan Reguler dan Privat, pilihan program, serta penjelasan cara belajar. Gunakan nama mapel dan program yang sudah diverifikasi. |
| Galeri dan prestasi | Foto dan keterangan yang sudah diizinkan untuk penggunaan publik. Tanggal, nama penghargaan, dan klaim prestasi harus dapat diverifikasi. |
| Biaya | Tabel dengan jenjang, estimasi Reguler per bulan, serta estimasi Privat per sesi. Jika tarif belum disetujui, gunakan CTA konsultasi biaya pada versi publik. |
| Pendaftaran dan kontak | Form nama, jenjang, layanan, program, serta tombol WhatsApp. Footer menampilkan kontak resmi, lokasi, jam operasional, dan tautan portal. |

### Draf copywriting harga

**Judul**  
Biaya belajar sesuai jenjang

**Pengantar**  
Pilih kelas Reguler atau Privat sesuai kebutuhan belajar. Hubungi admin Planet Education untuk mengetahui biaya, jadwal, dan ketersediaan kelas.

| Jenjang | Reguler per bulan | Privat per sesi |
|---|---|---|
| TK | [PERLU KONFIRMASI KLIEN] | [PERLU KONFIRMASI KLIEN] |
| SD | [PERLU KONFIRMASI KLIEN] | [PERLU KONFIRMASI KLIEN] |
| SMP | [PERLU KONFIRMASI KLIEN] | [PERLU KONFIRMASI KLIEN] |
| SMK/SMA | [PERLU KONFIRMASI KLIEN] | [PERLU KONFIRMASI KLIEN] |
| Umum | [PERLU KONFIRMASI KLIEN] | [PERLU KONFIRMASI KLIEN] |

**CTA**  
Tanyakan Biaya via WhatsApp

**Pesan awal WhatsApp**  
Halo Admin Planet Education. Saya ingin menanyakan biaya dan jadwal kelas untuk jenjang [jenjang], layanan [Reguler/Privat], dan program [program].

Rilis publik menggunakan tarif yang telah disetujui. Label lama `Umum (SMA)` pada sumber tarif publik perlu pemetaan eksplisit ke jenjang portal SMK/SMA dan Umum. Jika ada pengecualian tarif untuk suatu program, tampilkan satuan bayar serta cakupannya bersama nominal.

## Kriteria penerimaan dan skenario UAT

| ID | Skenario | Hasil yang harus diverifikasi |
|---|---|---|
| UAT-01 | Masuk dari beranda desktop dan mobile | Tombol Masuk menuju portal. Email dan sandi dapat diisi manual. Lima peran demo dapat dipilih pada Laragon yang mengaktifkannya. Sandi demo gagal saat dipakai ulang. |
| UAT-02 | Dua siswa memakai profil orang tua yang sama | Orang tua melihat kedua siswa. Akun siswa hanya menerima profil sendiri. Percobaan membuka rapor siswa lain langsung lewat URL menghasilkan `403`. |
| UAT-03 | Paket bulanan berawal pada hari ke-31 | Jatuh tempo mengikuti aturan akhir bulan dan kembali ke hari ke-31 jika tersedia. Dua sinkronisasi periode yang sama menghasilkan satu invoice. |
| UAT-04 | Simpan absensi sesi yang sama dua kali | Tepat satu draf untuk siswa hadir dengan paket yang sesuai. Siswa Izin, Sakit, atau Alpa tidak memicu draf. |
| UAT-05 | Coba jadwal tumpang tindih dan waktu bersambungan | Irisan waktu dengan pengajar, ruang, atau siswa yang sama menghasilkan `409`. Kelas berikutnya bisa dimulai tepat ketika kelas sebelumnya berakhir. |
| UAT-06 | Unggah bukti untuk pembayaran sebagian | Sebelum disetujui, pendapatan tetap sama. Setelah diterima, saldo berkurang sebesar nominal yang disetujui. Nominal di atas saldo ditolak. Dua persetujuan serentak menghasilkan maksimum satu pembayaran. |
| UAT-07 | Tarif mentor berubah pada tanggal berbeda | Fee sesi memakai tarif pada tanggal kelas. Pengajar hanya melihat fee sendiri. Sesi tanpa kehadiran pengajar tidak menambah fee per sesi. |
| UAT-08 | Buat nilai angka, huruf, dan narasi | Nilai 0 dan 100 diterima. Angka di luar rentang dan huruf di luar pilihan ditolak. Narasi masuk ke PDF periode yang dipilih. |
| UAT-09 | Buka rekapan absensi dengan beberapa filter | Total Hadir, Izin, Sakit, dan Alpa sama dengan data sesi terlaksana yang memenuhi filter. |
| UAT-10 | Rekonsiliasi dashboard dengan ekspor | PDF dan XLSX memakai bulan yang sama dengan dashboard. Owner dapat mengunduh. Akses API laporan Owner oleh Admin menghasilkan `403`. |
| UAT-11 | Simulasikan API tarif publik tidak tersedia | Landing page tetap menyediakan jalur konsultasi biaya dan tidak menampilkan angka yang belum disetujui sebagai tarif resmi. |
| UAT-12 | Pulihkan backup pada instalasi terpisah | Profil dan bukti bisa dibaca dengan kunci yang sesuai. Jumlah siswa, saldo invoice, dan status bukti cocok dengan hasil sebelum backup. |

## Prioritas pengembangan

| Urutan | Pekerjaan | Kondisi selesai |
|---|---|---|
| 1 | Finalisasi tarif, satuan bayar, dan kebijakan tagihan | Keputusan klien tercatat dan dipakai pada paket internal serta copywriting publik. |
| 2 | Tegaskan siklus tagihan sesi dan koreksi transaksi | Status, jatuh tempo, penagihan, dan penanganan transaksi yang dibayar diuji dengan data demo. |
| 3 | Selaraskan katalog dan landing page | Jenjang publik sesuai katalog yang disetujui. Tampilan cadangan tetap menampilkan informasi biaya yang telah disetujui atau CTA konsultasi. |
| 4 | Siapkan rekonsiliasi operasional | Jadwal sinkronisasi, monitoring kegagalan, backup dan restore, serta akses endpoint internal telah diuji pada lingkungan target. |
| 5 | Pindahkan data ke struktur relasional bila dibutuhkan | Rekonsiliasi Database dan regresi API lulus pada salinan. Audit finansial dapat ditelusuri per tagihan. |

## Keputusan klien

| Topik | Keputusan yang dibutuhkan |
|---|---|
| Tarif dan paket | [PERLU KONFIRMASI KLIEN] Tarif, cakupan program, satuan bayar, biaya tambahan, diskon, dan jenjang Umum. |
| Tagihan bulanan | [PERLU KONFIRMASI KLIEN] Tegaskan penggunaan tanggal pendaftaran atau tanggal 1, serta perlakuan tagihan ketika siswa nonaktif, aktif kembali, atau berganti paket. v2.1 menggunakan tanggal pendaftaran. |
| Tagihan per sesi | [PERLU KONFIRMASI KLIEN] Perlu penerbitan manual atau otomatis setelah absensi, jatuh tempo sesi pertama, dan kapan draf masuk tunggakan. |
| Koreksi dan pengembalian | [PERLU KONFIRMASI KLIEN] Mekanisme koreksi invoice yang sudah dibayar, bukti menunggu, pembayaran ganda, refund, dan persetujuan penyesuaian. |
| Fee | [PERLU KONFIRMASI KLIEN] Perlakuan perubahan skema di tengah bulan, prorata, dan pemotongan saat alpa. |
| Operasional akademik | [PERLU KONFIRMASI KLIEN] Kapasitas, aturan kelas pengganti, batas waktu koreksi absensi, serta definisi semester jika berbeda dari periode kalender. |
| Dokumen dan konten | [PERLU KONFIRMASI KLIEN] Nama penandatangan, bentuk pengesahan rapor, dan verifikasi kontak, jadwal layanan, tautan media sosial resmi, serta klaim prestasi. |
| Operasi produksi | [PERLU KONFIRMASI KLIEN] Jadwal sinkronisasi dan pemilik operasional, kebijakan akses, retensi data, serta target pemulihan backup. |

## Acuan teknis proyek

- [Panduan instalasi dan perilaku v2.1](../README.md)
- [API, validasi, dan hak akses](../core.js)
- [Aturan pendaftaran, invoice, dan laporan](../v21.js)
- [Migrasi database awal](../drizzle/0000_initial.sql) dan [relasi siswa–orang tua](../drizzle/0001_student_parent.sql)
- [Landing page](../public/index.html), [alur pendaftaran](../public/main.js), dan [portal](../public/panel.js)
