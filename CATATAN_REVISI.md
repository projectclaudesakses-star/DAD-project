# Catatan Revisi Dashboard Penilaian SE

Log permintaan revisi dan perubahannya. Entri terbaru di atas. Konteks aturan penilaian lengkap: [`docs/CATATAN_PENILAIAN_SE.md`](docs/CATATAN_PENILAIAN_SE.md).

## 4 Des 2026: dashboard mengikuti template 2026–2027

Permintaan:
1. Pendataan s.d. Des 2027.
2. SE bisa berubah area AHASS / MD setiap bulan (sudah diakomodasi di Excel lewat `Mutasi_SE`).
3. Bobot 2026 bisa berbeda dengan bobot 2027.
4. GMB 2026 dinilai berbeda dengan 2027.
5. Revisi dicatat dan bisa dilacak (file ini + `docs/CATATAN_PENILAIAN_SE.md`).

Perubahan:
- `dashboard/sheet-data.js` ditulis ulang mengikuti rumus `Hitung` + `Rekap_SE` versi 2026–2027:
  - Kuartal Q2'26 s.d. Q4'27; Q1'27 dibandingkan dengan Q4'26.
  - Data bulan 2027 dari `Data_AHASS_2027` (kunci No AHASS); status, AHASS LCR dan GMB per tahun; AHASS tanpa baris 2027 = tidak diukur di 2027; kolom GM/GN (mulai/terakhir diukur).
  - SE pemegang per bulan dari `Penugasan_Bulanan` / `AreaSE_Bulanan`; UE/KPB/Part/Oli/NMS dijumlah per bulan sesuai pemegang; item berbasis jumlah AHASS memakai bobot 1/3 per bulan dipegang.
  - Bobot dan kategori per tahun dari `Bobot_KPI` (kategori 2027 boleh diganti/ditambah); item baru 1–3 ikut Overall Score bila bobotnya > 0.
  - GMB 2026: rating ≥ batas tier tertinggi (4,4). GMB 2027: H123 ≥ Pengaturan B119, H23 ≥ B120.
  - Syarat minimal bulan memegang AHASS (Pengaturan B116); MD SE = MD akhir kuartal (MD awal BP dipakai selama masih memegang AHASS di MD itu).
- UI: bobot, kategori dan definisi GMB mengikuti tahun kuartal yang dipilih; jumlah AHASS bisa pecahan; catatan SE pindah MD; default batas bawah overall score = skor sehat (Pengaturan B22 = 60); tab Data & Aturan menampilkan bobot tahun berjalan dan item baru.
- Apps Script: `Code.gs` membaca `Data_AHASS_2027`, `Penugasan_Bulanan`/`AreaSE_Bulanan`, `Bobot_KPI` dan sel Pengaturan baru; halaman versi v5.
- Data cadangan diperbarui dari file `Data_Update_Penilaian_TSSC_SR_Rev_Dec-26.xlsx`.

Verifikasi:
- Q2 & Q3 2026: hasil dashboard sama persis dengan Excel (dihitung ulang LibreOffice) untuk semua 130 SE: MD, jumlah AHASS, 14 skor item, total, bulan memegang AHASS.
- Skenario tiruan (mutasi SE dalam kuartal, pindah MD, data 2027, bobot & kategori 2027 berbeda, item baru, GMB 2027): lihat hasil di bawah.

Belum bisa diuji dengan data asli: Mutasi_SE belum terisi, Data_AHASS_2027 dan hari kerja 2027 masih kosong, UE Nov–Des 2026 belum ada (Q4'26 belum muncul).

## 2–4 Des 2026: revisi tampilan (sebelumnya)

Ringkasan dari riwayat commit:
- Executive Summary: tabel kategori + item (bobot, skor 2 kuartal, growth, jumlah SE naik/turun), radar per item dengan label KPI, judul radar mengikuti slicer (Nasional / Region / MD), keterangan di bawah radar.
- Profil SE: radar item di samping radar kategori, Gap vs Rata-rata MD (naik hijau, turun merah), rekomendasi pendampingan & apresiasi, Pilih SE mengikuti slicer Region & MD; Aturan skor dan Catatan data dihapus.
- Tab Ranking per Region, slicer Region, kuota per region.
- Dashboard terhubung ke Google Sheet; versi Google Apps Script (Web App) dengan pemuatan bertahap.
