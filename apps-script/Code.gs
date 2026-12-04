/** @OnlyCurrentDoc */
/**
 * Dashboard Mapping Performance SE Main Dealer — Web App Google Apps Script.
 * Tempel file ini di Ekstensi → Apps Script dari spreadsheet "Data Penilaian TSSC SR".
 * Data_AHASS, Data_AHASS_2027 dan Penugasan/AreaSE_Bulanan dikirim bertahap (per BAGIAN baris)
 * supaya tidak melebihi batas ukuran google.script.run. Versi 2026-2027 (bobot per tahun, mutasi SE bulanan).
 */
var RENTANG = {
  opsi:   ['Pengaturan', 'B12:B13'],
  batas:  ['Pengaturan', 'B16:B23'],
  tabel:  ['Pengaturan', 'A45:B97'],
  metode: ['Pengaturan', 'B103:B103'],
  bedah:  ['Pengaturan', 'B104:B104'],
  minbln: ['Pengaturan', 'B116:B116'],
  gmb27:  ['Pengaturan', 'B119:B120'],
  hari:   ['Pengaturan', 'F7:F30'],
  blnlbl: ['Pengaturan', 'E7:E30'],
  bkA:    ['Bobot_KPI', 'A5:B22'],
  bkD:    ['Bobot_KPI', 'D5:D22'],
  bkI:    ['Bobot_KPI', 'I5:I22'],
  bkJ:    ['Bobot_KPI', 'J5:J22'],
  bkL:    ['Bobot_KPI', 'L20:L22'],
  bkM:    ['Bobot_KPI', 'M20:M22'],
  bkK1:   ['Bobot_KPI', 'A27:A34'],
  bkK2:   ['Bobot_KPI', 'I27:I34']
};
/* Sheet besar dikirim bertahap. Baris data mulai baris 5; hanya baris yang No AHASS (kolom A) terisi. */
var BESAR = {
  ahass: { sheet: ['Data_AHASS'], kolom: 194 },                           // A..GL (data 2026)
  a27:   { sheet: ['Data_AHASS_2027'], kolom: 268 },                      // A..JH (data 2027 + item baru)
  area:  { sheet: ['Penugasan_Bulanan', 'AreaSE_Bulanan'], kolom: 27 }    // A..AA (SE pemegang per bulan)
};
var BARIS_AWAL = 5;
var BAGIAN = 500; // baris per panggilan

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Mapping Performance SE Main Dealer')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function sheet_(nama) {
  var daftar = [].concat(nama);
  for (var i = 0; i < daftar.length; i++) { var sh = ss_().getSheetByName(daftar[i]); if (sh) return sh; }
  throw new Error('Sheet "' + daftar.join('" / "') + '" tidak ditemukan.');
}
function bersih_(v) { // tanggal/objek → teks, sisanya apa adanya
  return v.map(function (r) { return r.map(function (x) { return x instanceof Date ? x.toISOString() : x; }); });
}

/** Panggilan 1: Pengaturan, Bobot_KPI, daftar SE, dan jumlah baris sheet besar. */
function ambilInfo() {
  try {
    var out = {};
    Object.keys(RENTANG).forEach(function (k) { out[k] = bersih_(sheet_(RENTANG[k][0]).getRange(RENTANG[k][1]).getValues()); });
    // Rekap_SE: A Kode SE, B MD akhir kuartal, C Region, BP MD awal
    out.se = bersih_(sheet_('Rekap_SE').getRange('A6:BP205').getValues()
      .filter(function (r) { return String(r[0]).trim() !== ''; })
      .map(function (r) { return [r[0], r[1], r[2], r[67]]; }));
    out.baris = {};
    Object.keys(BESAR).forEach(function (k) { out.baris[k] = Math.max(0, sheet_(BESAR[k].sheet).getLastRow() - BARIS_AWAL + 1); });
    out.bagian = BAGIAN;
    return JSON.stringify(out);
  } catch (e) { return JSON.stringify({ error: 'ambilInfo: ' + e.message }); }
}

/** Panggilan 2..n: sebagian baris sheet besar (kunci: ahass / a27 / area). */
function ambilBaris(kunci, mulai, jumlah) {
  try {
    var b = BESAR[kunci]; if (!b) throw new Error('kunci tidak dikenal: ' + kunci);
    var sh = sheet_(b.sheet);
    var akhir = Math.min(sh.getLastRow(), BARIS_AWAL + mulai + jumlah - 1);
    var n = akhir - (BARIS_AWAL + mulai) + 1;
    if (n <= 0) return '[]';
    var v = sh.getRange(BARIS_AWAL + mulai, 1, n, Math.min(b.kolom, sh.getMaxColumns())).getValues()
      .filter(function (x) { return String(x[0]).trim() !== ''; });
    return JSON.stringify(bersih_(v));
  } catch (e) { return JSON.stringify({ error: 'ambilBaris ' + kunci + ': ' + e.message }); }
}
function ambilAhass(mulai, jumlah) { return ambilBaris('ahass', mulai, jumlah); } // kompatibel versi lama

/** Jalankan dari editor untuk mengecek: lihat Execution log. */
function cekData() {
  var info = JSON.parse(ambilInfo());
  if (info.error) { Logger.log('GAGAL ' + info.error); return; }
  var pesan = [];
  Object.keys(BESAR).forEach(function (k) {
    var total = 0, ukuran = 0;
    for (var i = 0; i < info.baris[k]; i += info.bagian) {
      var t = ambilBaris(k, i, info.bagian), d = JSON.parse(t);
      if (d.error) { throw new Error(d.error); }
      total += d.length; ukuran = Math.max(ukuran, t.length);
    }
    pesan.push(k + ': ' + total + ' baris (bagian terbesar ' + Math.round(ukuran / 1024) + ' KB)');
  });
  Logger.log('OK. ' + pesan.join('; ') + '; SE: ' + info.se.length);
}
