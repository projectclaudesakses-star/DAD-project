# DAD Project

## Dashboard Mapping Performance SE Main Dealer

File: [`dashboard/mapping-performance-se-main-dealer.html`](dashboard/mapping-performance-se-main-dealer.html) + [`dashboard/sheet-data.js`](dashboard/sheet-data.js)

Dashboard membaca langsung Google Sheet "Data Penilaian TSSC SR" (template penilaian SE 2026–2027) dan menghitung skor semua kuartal dengan rumus yang sama seperti sheet `Hitung` + `Rekap_SE`. Bila sheet gagal dibaca, dashboard memakai data cadangan yang tertanam di HTML.

- Versi GitHub Pages: spreadsheet harus dibagikan "Siapa saja yang memiliki link: Pelihat".
- Versi Apps Script (spreadsheet tetap privat): [`apps-script/Code.gs`](apps-script/Code.gs) + [`apps-script/Index.html`](apps-script/Index.html). `Index.html` dibuat oleh `python3 apps-script/build.py` dari berkas dashboard.

Isi:
- Slicer: Region, Main Dealer, Batas bawah overall score (default = skor sehat di Pengaturan B22), Kuartal Q2'26 s.d. Q4'27 (kuartal aktif bila 3 bulannya sudah ada UE aktual).
- Tab: Executive Summary, Mapping SE, Ranking SE, Ranking per Region, Profil SE, Data & Aturan.

Aturan yang diikuti (detail: [`docs/CATATAN_PENILAIAN_SE.md`](docs/CATATAN_PENILAIAN_SE.md)):
- SE pemegang AHASS dibaca per bulan dari `Penugasan_Bulanan` / `AreaSE_Bulanan` (hasil `Mutasi_SE`); item berbasis jumlah AHASS memakai bobot 1/3 per bulan dipegang.
- Bobot & kategori per tahun dari `Bobot_KPI` (2026: kolom A–D, 2027: kolom I–J); item baru 1–3 ikut Overall Score bila bobotnya > 0.
- GMB 2026: rating ≥ 4,4; GMB 2027: H123 ≥ Pengaturan B119, H23 ≥ B120.
- Data 2027 dari `Data_AHASS_2027` (dicocokkan lewat No AHASS).

Riwayat perubahan: [`CATATAN_REVISI.md`](CATATAN_REVISI.md).
