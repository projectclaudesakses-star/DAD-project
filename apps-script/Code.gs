/** @OnlyCurrentDoc */
/**
 * Dashboard Mapping Performance SE Main Dealer — Web App Google Apps Script.
 * Tempel file ini di Ekstensi → Apps Script dari spreadsheet "Data Penilaian TSSC SR".
 * Rentang yang dibaca sama dengan versi GitHub (lihat dashboard/sheet-data.js).
 */
var RENTANG = {
  ahass:  ['Data_AHASS', 'A5:GL4604'],
  se:     ['Rekap_SE',   'A6:C205'],
  opsi:   ['Pengaturan', 'B12:B13'],
  batas:  ['Pengaturan', 'B16:B23'],
  bobot:  ['Pengaturan', 'B26:B39'],
  tabel:  ['Pengaturan', 'A45:B97'],
  metode: ['Pengaturan', 'B103:B103'],
  bedah:  ['Pengaturan', 'B104:B104'],
  hari:   ['Pengaturan', 'F7:F18']
};

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Mapping Performance SE Main Dealer')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Dipanggil dari halaman (google.script.run.ambilData). */
function ambilData() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var out = {};
  Object.keys(RENTANG).forEach(function (k) {
    var r = RENTANG[k];
    var sh = ss.getSheetByName(r[0]);
    if (!sh) throw new Error('Sheet "' + r[0] + '" tidak ditemukan.');
    var v = sh.getRange(r[1]).getValues();
    if (k === 'ahass') v = v.filter(function (x) { return String(x[1]).trim() !== ''; }); // hanya baris AHASS yang terisi
    out[k] = v;
  });
  return JSON.stringify(out); // dikirim sebagai teks: lebih cepat untuk data besar
}

/** Opsional: jalankan dari editor untuk mengecek data terbaca. */
function cekData() {
  var d = JSON.parse(ambilData());
  Logger.log('Baris AHASS: ' + d.ahass.length + ', baris SE: ' + d.se.length);
}
