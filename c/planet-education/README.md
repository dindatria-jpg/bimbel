# Planet Education

Landing page berbahasa Indonesia untuk Planet Education di Klaten dan portal untuk admin, pengajar, serta orang tua atau siswa.

## Jalankan di komputer lokal

Gunakan Node.js 24 atau lebih baru. Dari direktori proyek, jalankan:

```powershell
npm start
```

Buka http://127.0.0.1:4173. Portal tersedia di http://127.0.0.1:4173/panel. Server lokal hanya mendengarkan koneksi loopback. Pada peluncuran pertama, server membuat database SQLite dan kunci di direktori `.data`.

Untuk menyiapkan akun admin lokal, jalankan perintah berikut di terminal lain:

```powershell
node local.js account admin@example.com
```

Perintah tersebut mencetak sandi lokal baru. Buka portal, isi email admin dan kunci dari `.data/setup-key` pada formulir **Buat admin awal**, lalu masuk dengan sandi yang dicetak. Tambahkan akun pengajar dan orang tua lewat menu **Akses**, tautkan ke profilnya, lalu jalankan perintah akun lokal dengan email terkait untuk membuat sandi lokal. Menjalankan ulang perintah untuk email yang sama mengganti sandinya dan mengakhiri sesi lama.

Simpan cadangan SQLite beserta kunci enkripsi. Cadangkan database ketika server berhenti atau gunakan mekanisme pencadangan SQLite. File `.data` berisi data runtime dan kunci. Simpan di lokasi yang aksesnya dibatasi.

### Tombol akun demo lokal

Untuk instalasi demo, buat `.data/demo-login.json` dengan objek yang memetakan jenis akun `owner`, `admin`, `mentor`, `parent`, dan `student` ke email akun lokal demo yang sudah dibuat. Masukkan hanya akun yang boleh dicoba oleh siapa pun yang bisa membuka portal di komputer itu. Tombol demo tersedia melalui `127.0.0.1` atau `localhost` dan mengisi sandi sementara yang berlaku lima menit untuk satu kali masuk. Hapus file pengaturan tersebut untuk menonaktifkan tombol demo.

## ChatGPT Sites

`npm run build` menghasilkan Worker di `dist/server/index.js`. D1 menyimpan data terenkripsi menggunakan `DATA_KEY` yang dikonfigurasi sebagai secret. ChatGPT Sites menyediakan identitas login. Portal membutuhkan email yang terdaftar serta peran yang sesuai.

Buka `/panel` menggunakan akun ChatGPT pemilik dan masukkan kunci dari file lokal `.hosted-setup-key` untuk membuat akun Owner awal. Kunci tersebut hanya berlaku hingga admin awal dibuat. Admin dapat memberikan akses kepada akun lain melalui menu **Akses**. Akses di tingkat hosting juga harus mengizinkan akun tersebut sebelum mereka bisa membuka situs.

## Penggunaan

- Pendaftaran menyiapkan pesan WhatsApp dengan pilihan jenjang dan layanan. Pengunjung meninjau dan mengirim pesan di WhatsApp.
- Harga awal adalah estimasi PRD. Admin dapat mengubah rentang per jenjang. Tagihan menggunakan tarif satuan dikali jumlah bulan atau sesi. Jika tarif satuan dikosongkan, sistem memakai batas bawah.
- Tagihan mencatat beberapa pembayaran, sisa pembayaran, dan jatuh tempo. Bukti bayar dapat diunggah oleh admin sebagai PDF, JPEG, PNG, atau WebP hingga 700 KB.
- Tarif pengajar memiliki tanggal mulai berlaku dan riwayat. Per sesi dihitung dari sesi berstatus **Terlaksana** dan tarif pada tanggal sesi. Tarif bulanan memakai skema dan tarif yang berlaku pada akhir bulan. Jika skema berubah dalam bulan yang sama, sesi pada masa skema per sesi dan tarif bulanan akhir bulan dijumlahkan.
- Jadwal menggunakan WIB. Bentrok divalidasi berdasarkan durasi, pengajar, ruang, dan siswa. Kehadiran dicatat per siswa. Rapor dapat difilter per siswa, program, mapel, bulan, dan rentang tanggal.
- Kapasitas kelas, biaya tambahan, dan kebijakan jadwal pengganti menunggu keputusan Planet Education. Harga perlu divalidasi sebelum digunakan untuk tagihan riil. Tautan Facebook membuka pencarian nama lembaga karena URL halaman resminya belum diberikan.


## Pembaruan v2.1

- Admin pertama dari v2.0 otomatis menjadi Owner, dengan akses operasional lama dan ringkasan keuangan tambahan. Akses login yang ada tetap berlaku. Akun Ortu/Siswa lama tetap terbatas pada siswa yang semula ditautkan. Admin dapat menautkan ulang akun orang tua ke profil keluarga jika perlu.
- Profil orang tua v2.0 dikelompokkan berdasarkan nomor kontak. Lengkapi nama dan alamatnya melalui Master Data. Hubungan siswa dan orang tua memakai foreign key, sementara isi profil tetap terenkripsi. Data tanpa profil orang tua tetap dapat dibuka dan dilengkapi.
- Paket awal memakai tarif minimum estimasi v2.0. Pilih program, jenjang, layanan, dan aturan pembayaran paket saat mendaftar. Tarif manual mengganti nominal yang disalin dari paket. Perubahan tarif pendaftaran berlaku untuk tagihan mendatang. Tagihan yang sudah dibuat mempertahankan nominalnya.
- Per bulan mengikuti tanggal pendaftaran dan memakai hari terakhir jika tanggal tersebut tidak ada di bulan berikutnya. Sinkronisasi mencatat tagihan yang jatuh tempo dan mengejar periode yang terlewat. Sites dapat menjalankannya tanpa membuka portal melalui POST /api/billing/sync pada situs privat. Endpoint tidak menerima tanggal atau nominal dari pemanggil dan tidak mengembalikan data siswa. Per sesi membuat draf pada tanggal pendaftaran, lalu menautkannya ke sesi pertama yang dihadiri. Kehadiran berikutnya membuat satu draf per sesi. Kas masuk dicatat saat admin menerima bukti transfer atau memasukkan pembayaran.
- Tunggakan Owner menampilkan invoice aktif yang telah lewat jatuh tempo. Grafik bulanan menggunakan penerimaan aktual, biaya operasional, dan fee mentor untuk periode yang dipilih. Ekspor menghasilkan berkas PDF dan XLSX.
- Rapor PDF memiliki kop, periode, nilai, narasi, dan rekapan absensi. Nama penanggung jawab bisa diatur di Profil Bimbel. Unduhan akun Ortu/Siswa memuat watermark salinan.
