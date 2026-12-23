# STAR5000 · Audit fitur dan uji tampilan

Acuan audit ini adalah PRD dan contoh HTML yang dikirim, delapan tangkapan SAP2000, laporan bug, serta revisi terakhir untuk menghapus langkah pemeriksaan SNI. Desain pada halaman lama JenryApps masih bisa dipakai sebagai pembanding. [Prototipe lokal](STAR5000-Prototype.html) menyimulasikan alur klik. Angka pada tabel contoh berasal dari model referensi. Diagram di prototipe adalah ilustrasi. Gunakan aplikasi desktop untuk memasukkan nilai bebas, menyelesaikan model dan menulis berkas.

## Cakupan

| Kebutuhan | Status | Temuan |
|---|---|---|
| F1 · Input dan pembaruan | Sebagian | Model mengikuti perubahan. Analisis dijalankan lewat F5 atau Run Analysis. Edit dan undo membuang hasil lama. |
| F2 · Analisis portal | Ada | Rangka 3D elastis, enam derajat kebebasan per joint, kekakuan langsung, faktorisasi LU. |
| F3 · Kombinasi | Ada | Empat kombinasi awal pada contoh empat lantai. Edit Combinations mendukung tambah, duplikat, ganti nama, hapus, faktor negatif, dan pemilihan aktif. Hanya penjumlahan linier. |
| F4 · Berat sendiri | Ada | Berlaku pada balok dan kolom sesuai multiplier pola beban. Periksa asumsi saat membandingkan dengan HTML. |
| F5–F7 · Kapasitas dan DCR | Diganti sesuai revisi | Langkah 5, IPC, tabel dan laporan aktif berisi gaya dan tegangan. Modul dan tes desain historis terpisah di core. |
| F8 · Visualisasi | Sebagian | Extrude, garis, tumpuan, label, beban, deformasi berskala dan diagram berwarna bertanda. Deformasi ditampilkan sebagai kurva sumbu batang dengan rangka referensi. |
| F9 · Hasil | Ada | Enam gaya lokal, reaksi, perpindahan, rentang tegangan normal dan hasil tiap kombinasi. ID mengikuti model C, BX dan BY. |
| F10 · Validasi | Ada | Preflight sebelum solve, termasuk referensi pola, faktor dan tumpuan. Keseimbangan global diperiksa tiap kombinasi. |
| Platform | Berbeda | Aplikasi Tauri Windows, minimum 1180 × 720, bahasa Inggris, tema terang. Demo HTML awal memiliki lingkup tampilan lain. |

## Perbandingan dengan tangkapan SAP2000

- **Dashboard, tampak atas dan depan** — Template empat lantai memakai bentang X 7 + 7 m, Y 5 + 5 m dan tinggi 4 × 4,2 m. Ada 45 joint dan 84 batang. Grid, Top, Front, dua elevasi dan Split tersedia. Pelat merah dan balok anak di tengah bentang pada gambar acuan belum dimodelkan dalam template. Menambahkan bidang berwarna saja dapat memberi kesan keliru bahwa pelat ikut menerima beban.
- **Grid** — Input berbasis jarak. Belum ada tabel ordinat bebas dengan opsi tiap garis seperti pada referensi. Regenerasi mengganti penugasan dan beban batang. Baca konfirmasi sebelum menerapkan.
- **Material dan penampang** — Ada preset dan dimensi custom WF/H, RHS/SHS, CHS, kanal dan siku. Properti lanjutan seperti Fye/Fue, Tee, profil ganda, joist dan Auto Select belum setara dengan dialog SAP.
- **Pembebanan** — Beban joint, merata dan trapesium empat stasiun dengan jarak relatif. Tambah, ganti dan hapus tersedia. Jarak absolut dari ujung I belum tersedia. Panah menunjukkan contoh arah beban yang dimasukkan sebelum faktor kombinasi. Panah berimpit bisa berasal dari beberapa pola. Periksa nilai pada input.
- **VisualDeform** — Pilih kombinasi, komponen, skala, bidang isi dan label puncak. Lihat nilai stasiun di Excel. Cakupan tegangan saat ini sebatas tegangan normal elastis. Tegangan geser, von Mises, envelope bertingkat dan analisis shell belum tersedia.
- **Data SAP** — Contoh .sdb adalah basis data biner SAP2000 v25. Aplikasi menggunakan subset teks .s2k dan .$2k untuk impor. Belum ada perbandingan hasil independen dengan file .sdb, sehingga toleransi 5% belum terbukti.

## Masukan tambahan dari lima gambar

- Jika balok dan kolom memakai SEC-H250 yang sama, generator menyimpan satu definisi. Saat membukanya kembali, pembaca .star5 menyatukan duplikat identik. Dua definisi berbeda dengan ID sama tetap harus diperiksa.
- Frame Sections di Explorer hanya menampilkan penampang yang digunakan. Project sections di editor tetap memuat semua definisi, ID, dan jumlah batang. Mengganti penampang tidak menghapus data lama.
- Pilih **Show Forces/Stresses → Frame colors · |S11| / Fy**. Setiap batang mendapat warna dari nilai absolut S11 terbesar di semua stasiunnya dibagi Fy material batang, untuk kombinasi aktif. Arahkan kursor atau pilih batang untuk melihat rasionya. Klik lagi untuk kembali ke warna peran batang.
- Ambang visual mengikuti permintaan pada gambar. Biru di bawah 0,50, hijau mulai 0,50 hingga di bawah 0,70, jingga mulai 0,70 hingga 1,00, merah di atas 1,00. Abu-abu berarti tidak tersedia. Nilai tepat 1,00 sudah mencapai Fy. Rasio ini tidak memeriksa tekuk atau kapasitas desain. Lihat [AISC bab E tentang tekuk](https://www.aisc.org/globalassets/aisc/publications/standards/a360-16-spec-and-commentary_june-2018.pdf#page=93).
- Gambar Contoh menunjukkan kontur mesh lokal dan grafik respons siklik. Solver rangka linier saat ini menghasilkan respons pada stasiun sepanjang batang. Warna menunjukkan nilai puncak per batang. Model shell, plastisitas dan riwayat pembebanan siklik belum tersedia.

## Cara membaca hasil

N/A adalah gaya aksial dibagi luas. Untuk penampang simetris persegi panjang atau I, rentang S11 memakai N/A ditambah dan dikurangi jumlah nilai absolut M3/Sx dan M2/Sy pada **stasiun yang sama**. Untuk pipa bundar, amplitudo memakai resultan kedua komponen lentur. Kanal dan siku hanya menampilkan nilai aksial. Positif berarti tarik dan negatif berarti tekan. Rentang merupakan ekstrem sampel sepanjang batang. Puncak antarstasiun bisa berbeda. Nilai PASS pada kartu keseimbangan hanya menyatakan perbandingan gaya dan reaksi. Kekuatan, stabilitas dan kelayakan konstruksi memerlukan pemeriksaan terpisah oleh insinyur struktur.

Rujukan konvensi dan tampilan ada di [manual CSI](https://docs.csiamerica.com/manuals/sap2000/CSiRefer.pdf#page=166), [dialog Forces/Stresses CSI](https://docs.csiamerica.com/help-files/sap/Menus/Display/Show_Forces_Stresses/Show_Forces_Stresses_Frames_Cables_Tendons.htm) dan [mekanika bahan Clemson](https://www.clemson.edu/cecas/departments/me/academics/graduate/qualifying_exams/media/solid_mechanics/solid-2.pdf#page=5).

## Pemeriksaan ulang

1. Jalankan `cargo test --locked -p star5000-core`, `node --experimental-strip-types --test tests/extrusion.test.mjs` dan `npm.cmd run build`. Tes ekspor ada di `src-tauri/src/adapters/report_exporter.rs`.
2. Buka 4-Story, ganti Extrude ke garis lalu kembalikan. Periksa ujung X, Y dan Z. Ulangi pada 1-Story. Coba gizmo, Front, Split, serta ukuran minimum.
3. Tambah Service wind dengan DEAD 1 dan WX -0.6. Simpan proyek, buka ulang, jalankan F5, lalu pilih Show Forces/Stresses. Bandingkan S11 min dan max dengan Excel. Edit faktor dan pastikan hasil lama hilang.
4. Ekspor PDF lewat menu dan panel hasil. Periksa nama proyek, lima kombinasi, faktor, tabel gaya dan footer halaman. Coba Cancel dan lokasi yang tidak dapat ditulis. Tes browser memakai data Rust dengan pengganti IPC. Tes generator menulis berkas asli. Dialog simpan WebView2 perlu diuji terpisah di Windows.

## Distribusi Windows

Untuk distribusi umum, gunakan penandatanganan Authenticode tepercaya dengan timestamp pada binary dan installer, atau pertimbangkan MSIX melalui Microsoft Store. Reputasi SmartScreen bisa berubah untuk setiap build. Jangan mematikan Defender. Lihat [panduan SmartScreen](https://learn.microsoft.com/en-us/windows/apps/package-and-deploy/smartscreen-reputation), [opsi Microsoft Store](https://learn.microsoft.com/windows/apps/package-and-deploy/code-signing-options) dan [konfigurasi Tauri](https://v2.tauri.app/distribute/sign/windows/).
