/** @OnlyCurrentDoc */
/**
 * Dashboard Mapping Performance SE Main Dealer — Web App Google Apps Script.
 * Tempel file ini di Ekstensi → Apps Script dari spreadsheet "Data Penilaian TSSC SR".
 * Data_AHASS dikirim bertahap (per BAGIAN baris) supaya tidak melebihi batas ukuran google.script.run.
 */
var RENTANG = {
  se:     ['Rekap_SE',   'A6:C205'],
  opsi:   ['Pengaturan', 'B12:B13'],
  batas:  ['Pengaturan', 'B16:B23'],
  bobot:  ['Pengaturan', 'B26:B39'],
  tabel:  ['Pengaturan', 'A45:B97'],
  metode: ['Pengaturan', 'B103:B103'],
  bedah:  ['Pengaturan', 'B104:B104'],
  hari:   ['Pengaturan', 'F7:F18']
};
var AHASS_SHEET = 'Data_AHASS', AHASS_BARIS_AWAL = 5, AHASS_KOLOM = 194; // A..GL
var BAGIAN = 600; // baris AHASS per panggilan

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Mapping Performance SE Main Dealer')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }
function sheet_(nama) {
  var sh = ss_().getSheetByName(nama);
  if (!sh) throw new Error('Sheet "' + nama + '" tidak ditemukan.');
  return sh;
}
function bersih_(v) { // tanggal/objek → teks, sisanya apa adanya
  return v.map(function (r) { return r.map(function (x) { return x instanceof Date ? x.toISOString() : x; }); });
}

/** Panggilan 1: Pengaturan, daftar SE, dan jumlah baris Data_AHASS. */
function ambilInfo() {
  try {
    var out = {};
    Object.keys(RENTANG).forEach(function (k) { out[k] = bersih_(sheet_(RENTANG[k][0]).getRange(RENTANG[k][1]).getValues()); });
    var sh = sheet_(AHASS_SHEET);
    out.barisAhass = Math.max(0, sh.getLastRow() - AHASS_BARIS_AWAL + 1);
    out.bagian = BAGIAN;
    return JSON.stringify(out);
  } catch (e) { return JSON.stringify({ error: 'ambilInfo: ' + e.message }); }
}

/** Panggilan 2..n: sebagian baris Data_AHASS (hanya baris yang Nama AHASS-nya terisi). */
function ambilAhass(mulai, jumlah) {
  try {
    var sh = sheet_(AHASS_SHEET);
    var akhir = Math.min(sh.getLastRow(), AHASS_BARIS_AWAL + mulai + jumlah - 1);
    var n = akhir - (AHASS_BARIS_AWAL + mulai) + 1;
    if (n <= 0) return '[]';
    var v = sh.getRange(AHASS_BARIS_AWAL + mulai, 1, n, AHASS_KOLOM).getValues()
      .filter(function (x) { return String(x[1]).trim() !== ''; });
    return JSON.stringify(bersih_(v));
  } catch (e) { return JSON.stringify({ error: 'ambilAhass: ' + e.message }); }
}

/** Jalankan dari editor untuk mengecek: lihat Execution log. */
function cekData() {
  var info = JSON.parse(ambilInfo());
  if (info.error) { Logger.log('GAGAL ' + info.error); return; }
  var total = 0, ukuran = 0;
  for (var i = 0; i < info.barisAhass; i += info.bagian) {
    var t = ambilAhass(i, info.bagian), d = JSON.parse(t);
    if (d.error) { Logger.log('GAGAL ' + d.error); return; }
    total += d.length; ukuran = Math.max(ukuran, t.length);
  }
  Logger.log('OK. Baris AHASS terisi: ' + total + ', baris SE: ' + info.se.filter(function (r) { return r[0] !== ''; }).length +
             ', bagian terbesar: ' + Math.round(ukuran / 1024) + ' KB');
}
