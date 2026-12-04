# Catatan Penilaian Service Engineer (SE) Main Dealer Honda

Kondisi terkini per 4 Desember 2026. Konteks untuk Claude Code: simpan di repo (misalnya `docs/CATATAN_PENILAIAN_SE.md`) atau salin bagian yang perlu ke `CLAUDE.md`.

---

## 1. Ringkasan

- **Tujuan:** menilai kinerja Service Engineer (SE) Main Dealer (MD) per kuartal. Nilai SE adalah gabungan data AHASS (bengkel) yang dibinanya.
- **File kerja:** `Template_Penilaian_SE_2026_2027_v6.xlsx` (sekitar 15,8 MB).
  - Data Jan 2026 – Des 2027.
  - Kuartal yang bisa dinilai: Q2 2026 – Q4 2027.
- **Dasar bobot:** poster "SE MD Competition 2026": 6 kategori, 14 item.
- **Dashboard "Mapping Performance SE Main Dealer":**
  - Artifact: https://claude.ai/artifact/1vUeU62ywU3ZeWy724Z2HM (privat).
  - Repo: `projectclaudesakses-star/DAD-project` (private, branch `main`), file `dashboard/mapping-performance-se-main-dealer.html`.
  - Slicer: Main Dealer, Batas Bawah Overall Score, Kuartal Q2'26 s.d. Q4'27.
  - Data dashboard belum diselaraskan dengan file kerja (lihat bagian 8).

## 2. Struktur workbook

| Sheet | Peran | Catatan |
|---|---|---|
| Petunjuk (tersembunyi) | Panduan pengisian | |
| Pengaturan (tersembunyi) | Semua parameter | Lihat tabel sel di bawah |
| Bobot_KPI | Bobot & kategori 2026/2027, item baru | Sel kuning = input |
| Data_AHASS | Daftar AHASS + data 2026 (Jan–Des) | Rincian kolom di bawah |
| Data_AHASS_2027 | Data 2027 | Kolom sama dengan Data_AHASS; kunci = No AHASS |
| Mutasi_SE | Log perpindahan SE (input) | Baris 6–1005 |
| Penugasan_Bulanan | SE pemegang tiap AHASS, Jan 2026–Des 2027 (D:AA) | Otomatis |
| Rekap_SE | Skor per SE (baris 6–205) | Rincian kolom di bawah |
| Rekap_Kategori | Skor & kontribusi per kategori | D:K skor, L:S kontribusi, T total, U kategori, V selisih cek |
| Ranking, Rekap_MD (tersembunyi) | Peringkat & rekap per MD | Rekap_MD J–P = AHASS tanpa SE |
| Arsip_Kuartal, Rekap_Tahunan (tersembunyi) | Arsip nilai per kuartal & rata-rata tahunan | 8 blok × 200 baris; tahun dipilih di Rekap_Tahunan E3 |
| Cek_Data | 32 pemeriksaan (baris 5–36) | OK / Periksa / Info |
| Hitung | Perhitungan per AHASS untuk kuartal dinilai (baris 5–4604) | Lihat kolom kunci di bawah |
| Checker | UE per MD vs Rekap AP (2026) | Buatan pengguna |

**Kolom identitas Data_AHASS:**

| Kolom | Isi |
|---|---|
| A | No AHASS |
| B | Nama |
| C | Region |
| D | MD |
| E | District |
| F | Status 2026 (H123 / H23 / Resigned / Belum aktif) |
| G | Kode SE awal (per Jan 2026, jangan ditimpa) |
| H | AHASS LCR |
| I:GJ | Data bulanan & kuartalan |
| GK / GL | Pengecualian NMS (1/0) / alasan |

**Rekap_SE:**

| Kolom | Isi |
|---|---|
| A | Kode SE (input) |
| B | MD akhir kuartal (otomatis) |
| BP | MD awal (input) |
| BI | Total |
| BJ / BK | Rank |
| BL | Kategori |
| BQ | Pindah MD / Area berubah |
| BR | Bulan memegang AHASS |
| BS:CD | Item baru |

**Data_AHASS_2027:**
- Status (F) dan AHASS LCR (H) kosong = sama dengan 2026.
- Kode SE awal Jan 2027 (G) kosong = lanjut dari Des 2026.
- GM / GN = mulai / terakhir diukur.
- GO:JH = data Item baru 1–3.

**Penugasan_Bulanan:** AB = SE awal 2027, AC = titik mulai Jan 2027.

**Blok data per bulan (12 kolom per metrik, sama di 2026 dan 2027):**

| Kolom awal | Metrik |
|---|---|
| I | UE plan |
| U | UE aktual |
| AG | NMS |
| AS | KPB plan |
| BE | KPB aktual |
| BQ | Part plan |
| CC | Part aktual |
| CO | Oli plan |
| DA | Oli aktual |
| DM | ICPD |
| DY | LCR |
| EK | Pit |
| EW | Mekanik |
| FI | Bedah |

**Blok kuartalan (4 kolom per metrik):**

| Kolom awal | Metrik |
|---|---|
| FU | Mekanik belum training |
| FY | TTL2 |
| GC | TTL3 |
| GG | Rating GMB |

**Pengaturan:**

| Sel | Isi | Nilai sekarang |
|---|---|---|
| B4 | Kuartal dinilai | dropdown Q2 2026 … Q4 2027 |
| B10 | Tahun dinilai | 1 = 2026, 2 = 2027 (otomatis) |
| B12 | Plan bulan ke-3 ikut dihitung | Ya |
| B13 | Rating GMB teks dibaca sebagai angka | Ya |
| B16 | Batas Sales Ability per UE | Rp 100.000 |
| B17 / B18 | Produktivitas pit/mekanik | 8 sampai <10 UE/hari |
| B19 | Batas ICPD | 10% |
| B20 / B21 | LCR | 3 unit/hari, pembagi 75 hari |
| B22 | Skor sehat minimal | 60 |
| B23 | Rentang "Perhatian" | 10 poin |
| B26:B40 | Bobot item tahun dinilai | otomatis dari Bobot_KPI |
| B100 | Minimal kuartal untuk ranking tahunan | 2 |
| B103 | Metode GMB/Bedah/LCR | Persentase AHASS |
| B104 | Batas Bedah | 0,5 |
| B105 | Batas GMB 2026 | 4,4 |
| B108 | Bulan dikunci (tutup buku) | Belum ada |
| B116 | Minimal bulan memegang AHASS agar SE dinilai | 1 |
| B119 / B120 | GMB 2027: H123 / H23 | 4,7 / 4,5 |
| E7:F30 | Hari kerja Jan 2026 – Des 2027 | 2027 belum diisi |

**Kolom kunci Hitung:**

| Kolom | Isi |
|---|---|
| A | No AHASS |
| B | SE bulan ke-3 |
| C | MD |
| D | Aktif di kuartal |
| E–H | UE plan/aktual (kini & pembanding) |
| I–N | NMS & UE per bulan |
| O–T | KPB/Part/Oli |
| U/V | UE ≥ 100% |
| W/X | Sales Ability |
| Y–AB | Pit/mekanik |
| AC/AD | ICPD |
| AE/AF | LCR |
| AH | Training |
| AI | Skor tier GMB |
| AJ | Skor Bedah |
| AK | Status tahun dinilai |
| AL | Dikecualikan dari NMS |
| AM | GMB lolos |
| AO:AQ | SE pemegang bulan ke-1..3 |
| AR:BL | Plan/aktual per bulan |
| BM | Baris di Data_AHASS_2027 |
| BX:CO | Item baru |
| CP | Rating GMB angka |
| CQ | Batas rating GMB AHASS itu |

## 3. Aturan penilaian

### Bobot

Bobot 2026 ada di Bobot_KPI A–E dan bobot 2027 di I–J. Bobot 2027 saat ini sama dengan 2026. Bobot 0 berarti item tidak dinilai.

| Kategori | Item | Bobot | Kolom skor Rekap_SE |
|---|---|---|---|
| Unit Entry (40) | UE Total | 20 | J |
| | UE KPB | 5 | W |
| | Akurasi NMS | 10 | S |
| | Cluster Ach AHASS | 5 | N |
| Revenue (15) | Revenue Part | 5 | AA |
| | Revenue Oli | 5 | AE |
| | Sales Ability | 5 | AI |
| Quality (15) | Mech Trained | 3 | BA |
| | GMB | 6 | BB |
| | Bedah AHASS | 6 | BC |
| Capacity (10) | Cluster Pit Productivity | 5 | AM |
| | Cluster Mech Productivity | 5 | AQ |
| Promotion (5) | ICPD | 5 | AU |
| LCR (15) | AHASS Productivity LCR | 15 | AZ |
| – | Item baru 1–3 (khusus 2027, belum aktif) | 0 | BV, BZ, CD |

- **Kategori 2027** bisa diganti nama atau ditambah, maksimal 8. Daftarnya ada di Bobot_KPI baris 27–34.
- **Item baru** ada di baris 20–22. Cara nilainya salah satu dari:
  - "Pencapaian (aktual / plan)", memakai tabel tier UE.
  - "Persentase AHASS (aktual ≥ batas)".

### Cara hitung item
- **UE Total, KPB, Part, Oli:**
  - Σ aktual ÷ Σ plan 3 bulan.
  - Skor: ≥103% → 103; ≥100% → 100; ≥95% → 95; ≥85% → 85; ≥75% → 75; lainnya → 50.
- **Akurasi NMS:**
  - Deviasi = rata-rata 3 bulan dari |1 − ΣNMS ÷ ΣUE|.
  - Skor: <2% → 100; <5% → 75; <10% → 50; lainnya → 25.
  - NMS 0 dihitung deviasi penuh. AHASS dengan GK = 1 tidak ikut dihitung.
- **Cluster Ach AHASS:**
  - Skor = 0,3 × skor pertumbuhan + 0,7 × skor porsi. Yang dihitung adalah jumlah AHASS dengan UE ≥ 100%.
  - Skor pertumbuhan: 0 → 25; 10% → 50; 25% → 75; 50% → 100.
  - Skor porsi: 0 → 25; 50% → 50; 75% → 75; 100% → 100.
  - Bila semua AHASS mencapai, skor = 100.
- **Sales Ability, Pit, Mekanik, ICPD:**
  - Skor = 0,3 × skor pertumbuhan + 0,7 × skor porsi AHASS yang memenuhi.
  - Skor porsi: 0 → 25; 20% → 50; 35% → 75; 50% → 100.
  - Syarat memenuhi:
    - Sales Ability: (Part + Oli) ÷ UE ≥ Rp 100.000.
    - Pit/mekanik: 8 ≤ UE ÷ jumlah ÷ hari kerja < 10 (bulan ke-3 vs bulan ke-2).
    - ICPD: ICPD ÷ UE ≥ 10%.
- **LCR:** % AHASS LCR yang memenuhi Σ LCR 3 bulan ÷ 75 ≥ 3, × 100.
- **Mech Trained:**
  - Skor per AHASS = 50% skor porsi belum training + 50% skor porsi TTL 2+3. Lalu dirata-rata per SE.
  - Porsi belum training: 0 → 100; ≤25% → 75; ≤50% → 50; lainnya → 25.
  - Porsi TTL 2+3: 0 → 25; 10% → 50; 25% → 75; 50% → 100.
- **GMB:** % AHASS yang memenuhi × 100. AHASS tanpa rating = tidak memenuhi.
  - 2026: semua AHASS ≥ 4,4.
  - 2027: H123 ≥ 4,7, H23 ≥ 4,5.
- **Bedah AHASS:** % AHASS dengan rata-rata bulan ke-2 & ke-3 ≥ 0,5, × 100.
- **Total:** Σ (skor × bobot tahun dinilai) ÷ 100. Hanya item berbobot > 0 yang wajib terisi.
- **Kategori hasil:**
  - Sehat: ≥ 60.
  - Perhatian: ≥ 50.
  - Perlu didampingi: di bawah 50.
  - Status lain: Belum lengkap, Tidak ada AHASS, Tidak dinilai (memegang AHASS < N bulan).
- **Rekap_Kategori:** skor kategori = Σ skor item × bobot ÷ bobot kategori. Kontribusi = skor kategori × bobot kategori ÷ 100.

### Kondisi khusus
- **AHASS tanpa SE:** tidak masuk skor SE mana pun; dilaporkan di Rekap_MD.
- **Perpindahan SE / MD (Mutasi_SE):**
  - Isi No AHASS **atau** SE asal (untuk memindah seluruh area), SE baru (kosong = tanpa SE), dan bulan berlaku.
  - Cut-off per bulan: bulan sebelum tanggal berlaku tetap milik SE lama.
  - Mutasi per AHASS mengalahkan mutasi per SE. Mutasi yang berlaku pada bulan yang sudah dikunci (B108) ditolak.
- **Agregasi bila SE pindah:**
  - Item jumlah (UE, KPB, Part, Oli, NMS): dijumlah per bulan sesuai pemegang.
  - Item berbasis jumlah AHASS: bobot 1/3 per bulan dipegang. Pertumbuhan dibandingkan pada AHASS yang sama.
- **MD di Rekap_SE:** MD akhir kuartal. MD awal (BP) tetap dipakai selama SE masih memegang AHASS di MD itu.
- **SE resign:** catat lewat Mutasi_SE.
- **SE baru:** tambah baris di Rekap_SE kolom A.
- **AHASS baru 2027:** identitas di baris kosong bawah Data_AHASS dengan status 2026 = Belum aktif; datanya di Data_AHASS_2027.
- **Arsip:** hasil tiap kuartal disimpan sebagai nilai di Arsip_Kuartal. Rekap_Tahunan merata-ratakan skor kuartal per SE.

## 4. Data terkini

**Cakupan data 2026:**

| Metrik | Bulan terisi |
|---|---|
| UE plan/aktual, NMS, KPB/Part/Oli aktual, ICPD, Pit, Mekanik | Jan–Okt |
| KPB/Part/Oli plan | Jan–Des |
| LCR | Jan–Nov |
| Training & GMB | Q1–Q4, 4.092 AHASS (semua rating GMB = 4,8) |
| Bedah AHASS | 0 / kosong semua |

- **AHASS:** 4.093 terdaftar; 3.623 aktif (H123 1.624, H23 1.999); 470 Resigned.
- **SE:** 130 baris di Rekap_SE, terdiri dari 127 SE nyata dan 3 kode placeholder: TANPA SE, TIDAK ADA SE, SE N/A.
- **MD (30):** ANPER, ASMO BALI, ASMO BKL, ASMO JATENG, ASMO JKT, ASMO KALBAR, ASMO KALTIM 1, ASMO KALTIM 2, ASMO NTB, ASMO PAPUA, ASMO SULSEL, ASMO SUMSEL, ASMO YGY, ASP, CDN ACEH, CDN APL, CDN ML, DAM, DAW, HPM, ITC, MA, MPM MLG, MPM SBY, MPM TL, MSK, SSP, TDM, TRIO, WMS.
- **Belum terisi:**
  - Mutasi_SE.
  - Data_AHASS_2027 (baru berisi daftar AHASS).
  - Hari kerja 2027.

### Hasil kuartal 2026

| | Q2 2026 | Q3 2026 |
|---|---|---|
| SE dinilai | 127 | 127 |
| Rata-rata / median | 62,26 / 62,92 | 61,27 / 61,60 |
| Min – maks | 44,77 – 76,23 | 44,35 – 76,50 |
| Sehat / Perhatian / Perlu didampingi | 84 / 40 / 3 | 74 / 51 / 2 |
| Belum lengkap | 3 (kode placeholder) | 3 |
| Tertinggi | RIO NURMAN (TDM) 76,23; IGO RELINDO (TDM) 75,72; JUWITA SOFIYANTI (TDM) 75,41 | SULAIMAN (ASP) 76,50; TRIDOYO AFIT (TDM) 74,25; JUWITA SOFIYANTI (TDM) 72,97 |
| Terendah | RIO DIAO (DAW) 44,77; ADI SUTRISNO (TRIO) 47,25; TAUFIK RAMADHAN (ASMO BKL) 47,64 | TAUFIK RAMADHAN (ASMO BKL) 44,35; I MADE SUKARTA (ASMO BALI) 49,20; RIO DIAO (DAW) 50,77 |

**Rata-rata skor kategori:**

| Kategori | Q2 2026 | Q3 2026 |
|---|---|---|
| Unit Entry | 83,0 | 81,0 |
| Revenue | 87,1 | 85,7 |
| Quality | 52,5 | 52,5 |
| Capacity | 35,8 | 32,0 |
| Promotion | 59,2 | 60,3 |
| LCR | 9,6 | 11,8 |

**Rata-rata skor item Q3 2026:**

| Item | Skor |
|---|---|
| UE Total | 95,5 |
| Cluster | 35,6 |
| NMS | 70,1 |
| KPB | 89,6 |
| Part | 91,1 |
| Oli | 99,4 |
| Sales Ability | 65,1 |
| Pit | 29,4 |
| Mekanik | 34,6 |
| ICPD | 60,3 |
| LCR | 11,8 |
| Mech Trained | 62,5 |
| GMB | 100 |
| Bedah | 0 |

**Cek_Data:** semua OK kecuali yang berikut.

| Baris | Temuan | Q2 2026 | Q3 2026 |
|---|---|---|---|
| 12 | AHASS ber-UE dengan NMS kosong | 17 | 15 |
| 15 | SE belum lengkap (placeholder) | 3 | 3 |
| 20 (Info) | AHASS dengan NMS 0 di semua bulan | 17 | – |

## 5. Asumsi yang dipakai (belum dikonfirmasi)
1. Data_AHASS G = Kode SE per Januari 2026.
2. Cut-off per bulan.
3. Item berbasis jumlah AHASS memakai bobot 1/3 per bulan dipegang.
4. Kode placeholder SE tetap diperlakukan sebagai SE.
5. Data 2027 yang kosong mengikuti 2026 / Des 2026.
6. Item baru hanya berlaku di 2027.
7. LCR dihitung sebagai % AHASS tanpa komponen pertumbuhan.
8. "8–10" pada pit/mekanik dibaca 8 sampai <10.
9. AHASS tanpa rating GMB = tidak memenuhi.

## 6. Catatan teknis untuk Claude Code
- **Edit file terakhir dari pengguna.** Pengguna mengubah file sendiri (data, sheet Checker, B22, sheet yang disembunyikan).
- **openpyxl membuang format bersyarat x14 di sheet Checker** (10 aturan containsText). Setelah menyimpan, sisipkan ulang blok `<extLst>` dari XML sheet asli tepat sebelum `</worksheet>`.
- **Tautan berkas luar di Data_AHASS CC5:CC40** ("Recap Bank Data AHASS Nasional - Oct 2026.xlsx") tidak dihitung LibreOffice. Biarkan apa adanya.
- **118 `#N/A` di Data_AHASS kolom E** (District) berasal dari sumber, bukan galat rumus.
- **Hitung ulang dengan LibreOffice** (`recalc.py`) butuh sekitar 4–5 menit per kuartal. Pakai timeout 580 detik dan uji satu kuartal per perintah.
- **Fungsi Excel:** pakai fungsi era Excel 2007 saja (LOOKUP, SUMIFS, COUNTIFS, SUMPRODUCT, INDEX/MATCH). Jangan XLOOKUP/FILTER/UNIQUE/LET.
- **Kapasitas:**
  - Data_AHASS / Hitung / Penugasan: 4.600 baris (baris 5–4604).
  - Rekap_SE: 200 SE.
  - Mutasi_SE: 1.000 baris.
  - Arsip: 8 kuartal.
- **Jangan hapus baris di Rekap_SE.** Arsip, Ranking dan Rekap_MD merujuk baris tetap. Kosongkan kolom A saja.
- **Cara uji:**
  - Regresi: angka Q2 & Q3 2026 harus tetap sama.
  - Skenario: isi data/mutasi tiruan, lalu bandingkan dengan implementasi Python yang ditulis terpisah dari aturan.
- **Belum diuji di Microsoft Excel**, baru di LibreOffice. File diset hitung ulang penuh saat dibuka.

## 7. Pekerjaan lanjutan
1. **Perbarui dashboard ke data file kerja:**
   - skor penuh termasuk Quality;
   - skor sehat 60;
   - data Juni yang sudah dibetulkan.
   Setelah itu push ulang ke GitHub.
2. **Lengkapi data Bedah AHASS.** Saat ini 0 semua, sehingga setiap SE kehilangan 6 poin.
3. **Isi data Nov–Des 2026** untuk Q4 2026 dan sebagai pembanding Q1 2027.
4. **Siapkan 2027:**
   - hari kerja (Pengaturan F19:F30);
   - Data_AHASS_2027;
   - bobot/kategori 2027 bila berubah;
   - mutasi atau Kode SE awal 2027.
5. **Tentukan perlakuan kode placeholder SE** di ranking.
6. **Buat versi 2027 sheet Checker** bila diperlukan.
