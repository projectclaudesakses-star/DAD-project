/** @OnlyCurrentDoc */
/**
 * Dashboard Mapping Performance SE Main Dealer — Web App Google Apps Script dengan login.
 * Tempel file ini di Ekstensi → Apps Script dari spreadsheet "Data Penilaian TSSC SR".
 * Deploy: Execute as = Me, Who has access = Anyone. Spreadsheet tetap Restricted (tidak dibagikan).
 * Semua data hanya dikirim ke browser setelah login (token sesi). Aktivitas dicatat di sheet Log_Akses.
 * Perhitungan skor dijalankan di server (kode DadSheet di bagian bawah file ini) dan hasilnya disimpan
 * di cache, sehingga browser hanya menerima hasil akhir (±200 KB), bukan seluruh data mentah.
 * FILE INI DIBUAT OTOMATIS oleh build.py dari tambahan/server.gs + dashboard/sheet-data.js.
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

/* ---------- Login & pencatatan ---------- */
var SHEET_USER = 'Users';
var SHEET_LOG = 'Log_Akses';
var KOLOM_USER = ['Username', 'Nama', 'Peran (admin/user)', 'Aktif (Y/N)', 'Password (terenkripsi, jangan diubah)', 'Dibuat', 'Login terakhir', 'Jumlah login'];
var KOLOM_LOG = ['Waktu', 'Username', 'Nama', 'Aktivitas', 'Detail', 'Perangkat', 'Sesi'];
var SESI_DETIK = 6 * 3600;     // sesi berlaku 6 jam sejak aktivitas terakhir
var MAKS_GAGAL = 5;            // salah password berturut-turut sebelum dikunci
var KUNCI_MENIT = 15;          // lama dikunci
var SIMPAN_LOG_HARI = 365;     // log lebih tua dari ini dihapus otomatis
var MIN_PASSWORD = 8;
var CACHE_DETIK = 3600;       // hasil perhitungan disimpan 1 jam (atau sampai sheet diedit / menu Perbarui)
var CACHE_POTONG = 90000;     // batas ukuran satu nilai cache (maks. 100 KB)

function doGet() {
  return HtmlService.createHtmlOutputFromFile('Index')
    .setTitle('Mapping Performance SE Main Dealer')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/** Menu "Dashboard" di spreadsheet (khusus pemilik/editor spreadsheet). */
function onOpen() {
  SpreadsheetApp.getUi().createMenu('Dashboard')
    .addItem('1. Siapkan sheet Users & Log_Akses', 'siapkanSheet')
    .addItem('2. Tambah user / reset password', 'tambahUser')
    .addSeparator()
    .addItem('Perbarui data dashboard sekarang', 'perbaruiData')
    .addItem('Cek data dashboard', 'cekData')
    .addToUi();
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
function json_(o) { return JSON.stringify(o); }
function teks_(x, n) { return String(x == null ? '' : x).replace(/[\r\n\t]+/g, ' ').trim().slice(0, n || 200); }
function norm_(u) { return teks_(u, 100).toLowerCase(); }
function aktif_(v) { return /^(y|ya|yes|1|true|aktif)$/i.test(String(v).trim()); }
function peran_(v) { return /admin/i.test(String(v)) ? 'admin' : 'user'; }
function perangkat_(p) { p = teks_(p, 20); return /^(HP|Tablet|Laptop\/PC)$/.test(p) ? p : 'Lainnya'; }

/* Password: SHA-256 berulang dengan salt acak per user. Disimpan "v1$salt$hash". */
function hash_(pw, salt) {
  var d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + '|' + pw, Utilities.Charset.UTF_8);
  var sb = Utilities.newBlob(salt).getBytes();
  for (var i = 0; i < 300; i++) d = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, d.concat(sb));
  return Utilities.base64Encode(d);
}
function buatHash_(pw) { var salt = Utilities.getUuid().replace(/-/g, ''); return 'v1$' + salt + '$' + hash_(pw, salt); }
function cocok_(pw, simpan) {
  var p = String(simpan || '').split('$');
  if (p.length !== 3 || p[0] !== 'v1') return false;
  return hash_(pw, p[1]) === p[2];
}

function sheetUser_(buat) {
  var sh = ss_().getSheetByName(SHEET_USER);
  if (!sh && buat) {
    sh = ss_().insertSheet(SHEET_USER);
    sh.getRange(1, 1, 1, KOLOM_USER.length).setValues([KOLOM_USER]).setFontWeight('bold');
    sh.setFrozenRows(1);
  }
  return sh;
}
function sheetLog_() {
  var sh = ss_().getSheetByName(SHEET_LOG);
  if (!sh) {
    sh = ss_().insertSheet(SHEET_LOG);
    sh.getRange(1, 1, 1, KOLOM_LOG.length).setValues([KOLOM_LOG]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('yyyy-mm-dd hh:mm:ss');
  }
  return sh;
}
function users_() {
  var sh = sheetUser_(false);
  if (!sh || sh.getLastRow() < 2) return { sh: sh, rows: [] };
  return { sh: sh, rows: sh.getRange(2, 1, sh.getLastRow() - 1, KOLOM_USER.length).getValues() };
}
function cariUser_(rows, u) {
  u = norm_(u);
  for (var i = 0; i < rows.length; i++) if (norm_(rows[i][0]) === u && u !== '') return i;
  return -1;
}
function catatLog_(rows) {
  if (!rows.length) return;
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var sh = sheetLog_();
    sh.getRange(sh.getLastRow() + 1, 1, rows.length, KOLOM_LOG.length).setValues(rows);
  } finally { lock.releaseLock(); }
}

/** Cek token: sesi harus ada di cache dan user masih aktif. Memperpanjang masa sesi. */
function sesi_(token) {
  token = teks_(token, 100);
  var cache = CacheService.getScriptCache();
  var t = token ? cache.get('sesi:' + token) : null;
  if (!t) throw new Error('SESI_HABIS');
  var s = JSON.parse(t);
  var us = users_(), i = cariUser_(us.rows, s.u);
  if (i < 0 || !aktif_(us.rows[i][3])) { cache.remove('sesi:' + token); throw new Error('SESI_HABIS'); }
  s.p = peran_(us.rows[i][2]); s.n = teks_(us.rows[i][1], 80) || s.u;
  cache.put('sesi:' + token, JSON.stringify(s), SESI_DETIK);
  return s;
}
function url_() { try { return ScriptApp.getService().getUrl(); } catch (e) { return ''; } }
function profil_(s) { return { nama: s.n, peran: s.p, username: s.u, sesi: s.s, url: url_() }; }

/** Login dari halaman dashboard. */
function masuk(username, password, perangkat) {
  try {
    var u = norm_(username), pw = String(password == null ? '' : password).slice(0, 200), alat = perangkat_(perangkat);
    if (!u || !pw) return json_({ error: 'Isi username dan password.' });
    var cache = CacheService.getScriptCache(), kunci = 'gagal:' + u, gagal = +(cache.get(kunci) || 0);
    if (gagal >= MAKS_GAGAL) {
      catatLog_([[new Date(), u, '', 'login diblokir', 'terlalu banyak percobaan', alat, '']]);
      return json_({ error: 'Terlalu banyak percobaan. Coba lagi ' + KUNCI_MENIT + ' menit lagi.' });
    }
    var us = users_(), i = cariUser_(us.rows, u), r = i >= 0 ? us.rows[i] : null;
    var sebab = !r ? 'username tidak terdaftar' : !aktif_(r[3]) ? 'user nonaktif' : !cocok_(pw, r[4]) ? 'password salah' : '';
    if (sebab) {
      cache.put(kunci, String(gagal + 1), KUNCI_MENIT * 60);
      catatLog_([[new Date(), u, r ? teks_(r[1], 80) : '', 'login gagal', sebab, alat, '']]);
      Utilities.sleep(500);
      return json_({ error: 'Username atau password salah.' });
    }
    cache.remove(kunci);
    var token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
    var s = { u: teks_(r[0], 100), n: teks_(r[1], 80) || teks_(r[0], 100), p: peran_(r[2]), s: token.slice(0, 8) };
    cache.put('sesi:' + token, JSON.stringify(s), SESI_DETIK);
    us.sh.getRange(i + 2, 7, 1, 2).setValues([[new Date(), (+r[7] || 0) + 1]]);
    catatLog_([[new Date(), s.u, s.n, 'login', '', alat, s.s]]);
    var p = profil_(s); p.token = token;
    return json_(p);
  } catch (e) { return json_({ error: 'masuk: ' + e.message }); }
}
function cekSesi(token) {
  try { return json_(profil_(sesi_(token))); } catch (e) { return json_({ error: e.message }); }
}
function keluar(token, perangkat) {
  try {
    var s = sesi_(token);
    CacheService.getScriptCache().remove('sesi:' + teks_(token, 100));
    catatLog_([[new Date(), s.u, s.n, 'logout', '', perangkat_(perangkat), s.s]]);
    return json_({ ok: 1 });
  } catch (e) { return json_({ error: e.message }); }
}
/** Aktivitas dari browser: daftar [waktu ms, aktivitas, detail]. */
function catat(token, kejadian, perangkat) {
  try {
    var s = sesi_(token), now = Date.now(), alat = perangkat_(perangkat);
    var izin = { 'buka tab': 1, 'filter': 1, 'lihat SE': 1, 'aktif': 1 };
    var rows = [].concat(kejadian || []).slice(0, 60).filter(function (k) { return k && izin[k[1]]; }).map(function (k) {
      var t = +k[0]; if (!(Math.abs(now - t) < 3600 * 1000)) t = now;
      return [new Date(t), s.u, s.n, k[1], teks_(k[2], 200), alat, s.s];
    });
    catatLog_(rows);
    return json_({ ok: 1 });
  } catch (e) { return json_({ error: e.message }); }
}
/** Khusus admin: isi Log_Akses (maks. hari terakhir) dan daftar user. Log lama dibersihkan. */
function ambilPemakaian(token, hari) {
  try {
    var s = sesi_(token);
    if (s.p !== 'admin') throw new Error('Khusus admin.');
    var sh = sheetLog_(), n = sh.getLastRow() - 1, log = [];
    var batasSimpan = Date.now() - SIMPAN_LOG_HARI * 864e5;
    var batas = Date.now() - Math.min(+hari || 365, SIMPAN_LOG_HARI) * 864e5;
    if (n > 0) {
      var v = sh.getRange(2, 1, n, KOLOM_LOG.length).getValues(), lama = 0;
      while (lama < v.length && v[lama][0] instanceof Date && v[lama][0].getTime() < batasSimpan) lama++;
      if (lama > 0) {
        var lock = LockService.getScriptLock(); lock.waitLock(10000);
        try { sh.deleteRows(2, lama); } finally { lock.releaseLock(); }
      }
      for (var i = lama; i < v.length; i++) {
        var t = v[i][0] instanceof Date ? v[i][0].getTime() : Date.parse(v[i][0]);
        if (t >= batas) log.push([t, teks_(v[i][1], 100), teks_(v[i][2], 80), teks_(v[i][3], 30), teks_(v[i][4], 200), teks_(v[i][5], 20), teks_(v[i][6], 20)]);
      }
    }
    var users = users_().rows.filter(function (r) { return norm_(r[0]); }).map(function (r) {
      return [teks_(r[0], 100), teks_(r[1], 80), peran_(r[2]), aktif_(r[3]) ? 1 : 0, r[6] instanceof Date ? r[6].getTime() : null, +r[7] || 0];
    });
    return json_({ log: log, users: users, sekarang: Date.now() });
  } catch (e) { return json_({ error: e.message }); }
}

/* ---------- Data dashboard (butuh login) ---------- */
function info_() {
  var out = {};
  Object.keys(RENTANG).forEach(function (k) { out[k] = bersih_(sheet_(RENTANG[k][0]).getRange(RENTANG[k][1]).getValues()); });
  // Rekap_SE: A Kode SE, B MD akhir kuartal, C Region, BP MD awal
  out.se = bersih_(sheet_('Rekap_SE').getRange('A6:BP205').getValues()
    .filter(function (r) { return String(r[0]).trim() !== ''; })
    .map(function (r) { return [r[0], r[1], r[2], r[67]]; }));
  out.baris = {};
  Object.keys(BESAR).forEach(function (k) { out.baris[k] = Math.max(0, sheet_(BESAR[k].sheet).getLastRow() - BARIS_AWAL + 1); });
  out.bagian = BAGIAN;
  return out;
}
function baris_(kunci, mulai, jumlah, semua) {
  var b = BESAR[kunci]; if (!b) throw new Error('kunci tidak dikenal: ' + kunci);
  mulai = Math.max(0, Math.floor(+mulai || 0)); jumlah = Math.max(1, Math.floor(+jumlah || BAGIAN)); if (!semua) jumlah = Math.min(BAGIAN, jumlah);
  var sh = sheet_(b.sheet);
  var akhir = Math.min(sh.getLastRow(), BARIS_AWAL + mulai + jumlah - 1);
  var n = akhir - (BARIS_AWAL + mulai) + 1;
  if (n <= 0) return [];
  return bersih_(sh.getRange(BARIS_AWAL + mulai, 1, n, Math.min(b.kolom, sh.getMaxColumns())).getValues()
    .filter(function (x) { return String(x[0]).trim() !== ''; }));
}
/** Semua sheet → input perhitungan (bentuk sama dengan yang dulu dikirim ke browser). */
function bacaSemua_() {
  var raw = info_();
  Object.keys(BESAR).forEach(function (k) { raw[k] = baris_(k, 0, raw.baris[k], true); });
  delete raw.baris; delete raw.bagian;
  return raw;
}
function hapusCache_() { CacheService.getScriptCache().remove('data:n'); }
function bacaCache_() {
  var c = CacheService.getScriptCache(), n = +(c.get('data:n') || 0);
  if (!n) return null;
  var keys = []; for (var i = 0; i < n; i++) keys.push('data:' + i);
  var v = c.getAll(keys), out = '';
  for (var j = 0; j < n; j++) { if (v[keys[j]] == null) return null; out += v[keys[j]]; }
  return out;
}
/** Hasil perhitungan (JSON). Dari cache bila ada; kalau tidak, hitung ulang dari sheet lalu simpan. */
function dataJson_(paksa) {
  if (!paksa) { var ada = bacaCache_(); if (ada) return ada; }
  var lock = LockService.getScriptLock(); lock.waitLock(60000);
  try {
    if (!paksa) { var ada2 = bacaCache_(); if (ada2) return ada2; } // sudah dihitung oleh permintaan lain
    var d = DadSheet.bangun(bacaSemua_());
    if (!d.se.length) throw new Error('Tidak ada SE yang bisa dihitung (cek Rekap_SE kolom A, Data_AHASS dan Penugasan/AreaSE_Bulanan).');
    d.sumber = 'apps-script'; d.dihitung = Date.now();
    var s = JSON.stringify(d), c = CacheService.getScriptCache(), isi = {}, n = 0;
    for (var i = 0; i < s.length; i += CACHE_POTONG) isi['data:' + (n++)] = s.slice(i, i + CACHE_POTONG);
    try { c.putAll(isi, CACHE_DETIK); c.put('data:n', String(n), CACHE_DETIK); } catch (e) { /* cache penuh: tetap kirim hasil */ }
    return s;
  } finally { lock.releaseLock(); }
}
/** Dipanggil halaman dashboard setelah login. perbarui=true (khusus admin) menghitung ulang dari sheet. */
function ambilData(token, perbarui) {
  try {
    var s = sesi_(token);
    return dataJson_(!!perbarui && s.p === 'admin');
  } catch (e) { return json_({ error: e.message === 'SESI_HABIS' ? e.message : 'ambilData: ' + e.message }); }
}
/** Edit manual di sheet data → cache dibuang supaya dashboard memakai data terbaru. */
function onEdit(e) {
  try {
    var n = e && e.range && e.range.getSheet().getName();
    if (n !== SHEET_USER && n !== SHEET_LOG) hapusCache_();
  } catch (x) {}
}

/* ---------- Menu spreadsheet (hanya bisa dijalankan dari spreadsheet, bukan dari halaman web) ---------- */
function siapkanSheet() {
  var ui = SpreadsheetApp.getUi();
  var su = sheetUser_(true); sheetLog_();
  su.getRange('E:E').setFontColor('#999999');
  ui.alert('Sheet "' + SHEET_USER + '" dan "' + SHEET_LOG + '" siap.\n\nLangkah berikutnya: menu Dashboard → "2. Tambah user / reset password" untuk membuat user admin pertama.');
}
function tambahUser() {
  var ui = SpreadsheetApp.getUi();
  var tanya = function (judul, pesan) {
    var r = ui.prompt(judul, pesan, ui.ButtonSet.OK_CANCEL);
    if (r.getSelectedButton() !== ui.Button.OK) throw new Error('BATAL');
    return r.getResponseText().trim();
  };
  try {
    var u = norm_(tanya('Tambah user / reset password', 'Username (huruf kecil, tanpa spasi, mis. budi.s):'));
    if (!/^[a-z0-9._-]{3,40}$/.test(u)) { ui.alert('Username hanya boleh huruf, angka, titik, minus, garis bawah (3-40 karakter).'); return; }
    var su = sheetUser_(true), us = users_(), i = cariUser_(us.rows, u), ada = i >= 0;
    var nama = tanya('Nama', (ada ? 'User sudah ada (' + us.rows[i][1] + '). Kosongkan untuk tetap. ' : '') + 'Nama lengkap:');
    var peran = tanya('Peran', 'Ketik "admin" (bisa melihat tab Pemakaian) atau "user":' + (ada ? ' (kosongkan untuk tetap ' + peran_(us.rows[i][2]) + ')' : ''));
    var pw = tanya('Password', 'Password baru (minimal ' + MIN_PASSWORD + ' karakter). Sampaikan ke user secara pribadi:');
    if (pw.length < MIN_PASSWORD) { ui.alert('Password terlalu pendek (minimal ' + MIN_PASSWORD + ' karakter). Tidak ada yang diubah.'); return; }
    var h = buatHash_(pw);
    if (ada) {
      var r = us.rows[i];
      su.getRange(i + 2, 1, 1, 5).setValues([[r[0], nama || r[1], peran ? peran_(peran) : peran_(r[2]), 'Y', h]]);
    } else {
      su.appendRow([u, nama || u, peran_(peran), 'Y', h, new Date(), '', 0]);
    }
    CacheService.getScriptCache().remove('gagal:' + u);
    ui.alert((ada ? 'Password user "' + u + '" direset' : 'User "' + u + '" dibuat') + '.\n\nUntuk menonaktifkan user: ubah kolom "Aktif" menjadi N di sheet ' + SHEET_USER + '.');
  } catch (e) { if (e.message !== 'BATAL') ui.alert('Gagal: ' + e.message); }
}
function perbaruiData() {
  var ui = SpreadsheetApp.getUi();
  try {
    var t = Date.now(), d = JSON.parse(dataJson_(true));
    ui.alert('Data dashboard diperbarui dalam ' + Math.round((Date.now() - t) / 100) / 10 + ' detik.\n\nKuartal: ' + d.q.join(', ') + '\nSE: ' + d.se.length + '\n\nJalankan menu ini setiap selesai mengganti/impor data bulanan.');
  } catch (e) { ui.alert('GAGAL: ' + e.message); }
}
function cekData() {
  var ui = SpreadsheetApp.getUi();
  try {
    var info = info_(), pesan = [];
    Object.keys(BESAR).forEach(function (k) {
      var total = 0, ukuran = 0;
      for (var i = 0; i < info.baris[k]; i += info.bagian) {
        var d = baris_(k, i, info.bagian); total += d.length; ukuran = Math.max(ukuran, JSON.stringify(d).length);
      }
      pesan.push(k + ': ' + total + ' baris (bagian terbesar ' + Math.round(ukuran / 1024) + ' KB)');
    });
    ui.alert('Data OK\n\n' + pesan.join('\n') + '\nSE: ' + info.se.length + '\nUser terdaftar: ' + users_().rows.length);
  } catch (e) { ui.alert('GAGAL: ' + e.message); }
}

/* ===== Perhitungan skor (salinan dashboard/sheet-data.js) ===== */
/* Memuat data dari Google Spreadsheet "Data Penilaian TSSC SR" (template 2026-2027) dan menghitung
   skor SE untuk SEMUA kuartal (Q2 2026 s.d. Q4 2027) dengan rumus yang sama seperti sheet Hitung + Rekap_SE.
   (Rekap_SE di spreadsheet hanya menampilkan satu kuartal; dashboard butuh beberapa.)
   - SE pemegang AHASS dibaca per bulan dari AreaSE_Bulanan / Penugasan_Bulanan (hasil Mutasi_SE).
   - Bobot & kategori per tahun dari Bobot_KPI (2026: kolom A-D, 2027: kolom I-J).
   - GMB 2026: rating >= batas tier tertinggi; GMB 2027: batas per jenis AHASS (Pengaturan B119/B120).
   Syarat versi GitHub: spreadsheet dibagikan "Siapa saja yang memiliki link: Pelihat". */
(function(G){
'use strict';
const SHEET_ID='1pMRyKHDFJPqyg6V0Eyv3pTNPzjHQ0GJC9mQPQ6f7oBA';
/* Rentang yang dibaca. Setiap rentang dipilih supaya satu kolom berisi satu jenis nilai
   (angka atau teks), karena endpoint CSV Google mengosongkan jenis minoritas. */
const REQ={
 ahass:['Data_AHASS','A5:GL','select * where A is not null'],
 a27:['Data_AHASS_2027','A5:JH','select * where A is not null'],
 area:[['AreaSE_Bulanan','Penugasan_Bulanan'],'A5:AA','select * where A is not null'],
 se:['Rekap_SE','A6:BP205','select A,B,C,BP where A is not null'],
 opsi:['Pengaturan','B12:B13'], batas:['Pengaturan','B16:B23'],
 metode:['Pengaturan','B103:B103'], bedah:['Pengaturan','B104:B104'], minbln:['Pengaturan','B116:B116'], gmb27:['Pengaturan','B119:B120'],
 /* Endpoint gviz membuang baris yang kosong seluruhnya. Rentang di bawah dipilih supaya setiap baris punya isi
    (label bulan, nama item), lalu dipecah lagi; tabel skor dibaca per blok. */
 hariLbl:['Pengaturan','E7:F30'], bk:['Bobot_KPI','A5:J22'], bkLM:['Bobot_KPI','L20:M22'], bkK:['Bobot_KPI','A27:I34'],
 t45:['Pengaturan','A45:B50'],t53:['Pengaturan','A53:B56'],t59:['Pengaturan','A59:B62'],t65:['Pengaturan','A65:B68'],t71:['Pengaturan','A71:B74'],
 t77:['Pengaturan','A77:B80'],t83:['Pengaturan','A83:B86'],t89:['Pengaturan','A89:B92'],t95:['Pengaturan','A95:B97']};
/* hasil REQ → bentuk masukan bangun() (sama dengan yang dikirim Apps Script) */
function susun(g){
 const kol=(m,c)=>m.map(r=>[r[c]]),o={};
 for(const k of ['ahass','a27','area','se','opsi','batas','metode','bedah','minbln','gmb27'])o[k]=g[k];
 o.blnlbl=kol(g.hariLbl,0);o.hari=kol(g.hariLbl,1);
 o.bkA=g.bk.map(r=>[r[0],r[1]]);o.bkD=kol(g.bk,3);o.bkI=kol(g.bk,8);o.bkJ=kol(g.bk,9);
 o.bkL=kol(g.bkLM,0);o.bkM=kol(g.bkLM,1);o.bkK1=kol(g.bkK,0);o.bkK2=kol(g.bkK,8);
 o.tabel=Array.from({length:53},()=>['','']);
 for(const k in g)if(/^t\d+$/.test(k)){const a=+k.slice(1);g[k].forEach((r,i)=>{o.tabel[a-45+i]=[r[0],r[1]]})}
 return o;
}

function csv(t){const R=[];let r=[],v='',q=false;for(let i=0;i<t.length;i++){const c=t[i];
 if(q){if(c==='"'){if(t[i+1]==='"'){v+='"';i++}else q=false}else v+=c}
 else if(c==='"')q=true;else if(c===','){r.push(v);v=''}else if(c==='\n'){r.push(v);R.push(r);r=[];v=''}else if(c!=='\r')v+=c}
 if(v!==''||r.length){r.push(v);R.push(r)}return R}
const num=s=>{if(s==null)return null;if(typeof s==='number')return isFinite(s)?s:null;if(s instanceof Date)return null;s=String(s).trim();if(s==='')return null;let p=1;if(s.endsWith('%')){p=.01;s=s.slice(0,-1)}
 if(/^-?\d+,\d+$/.test(s)&&!/^-?\d{1,3},\d{3}$/.test(s))s=s.replace(',','.'); /* koma desimal (format Indonesia), mis. "0,5" */
 s=s.replace(/,/g,'');const n=Number(s);return isFinite(n)?n*p:null};
const N=s=>num(s)||0;
const BLN=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];

/* Respons gviz JSON → array nilai mentah (angka tidak dibulatkan seperti di CSV) */
function gviz(t,sh){
 const i=t.indexOf('setResponse(');if(i<0)throw new Error('Spreadsheet belum bisa dibaca publik. Bagikan: Siapa saja yang memiliki link → Pelihat.');
 const j=JSON.parse(t.slice(i+12,t.lastIndexOf(')')));
 if(j.status==='error')throw new Error(`Gagal membaca sheet ${sh}: `+((j.errors||[]).map(e=>e.detailed_message||e.message).join('; ')||'galat'));
 const tb=j.table||{rows:[]},nc=(tb.cols||[]).length;
 return tb.rows.map(r=>{const c=r.c||[],o=[];for(let k=0;k<nc;k++){const x=c[k];let v=x==null||x.v==null?'':x.v;
  if(typeof v==='string'&&/^Date\(/.test(v)){const d=v.slice(5,-1).split(',').map(Number);v=new Date(d[0],d[1],d[2]||1)}
  o.push(v)}return o});
}
async function muat(id,opsi){ /* opsi.fetch: fetch pengganti (mis. server dengan token Google) */
 id=id||SHEET_ID;const ff=(opsi&&opsi.fetch)||fetch;
 const url=(sh,r,q)=>`https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:json&headers=0&sheet=${encodeURIComponent(sh)}&range=${r}`+(q?`&tq=${encodeURIComponent(q)}`:'');
 const ambil=async(sh,r,q)=>{const res=await ff(url(sh,r,q),{cache:'no-store'});
  if(!res.ok)throw new Error(`Gagal membaca sheet ${sh} (${res.status}). Pastikan spreadsheet dibagikan "Siapa saja yang memiliki link".`);
  return gviz(await res.text(),sh)};
 /* Catatan: nama sheet yang tidak ada TIDAK menghasilkan galat di endpoint ini (Google mengirim sheet pertama).
    Untuk sheet yang namanya bisa berbeda, semua nama dicoba dan dipilih yang No AHASS-nya cocok dengan Data_AHASS. */
 const ent=await Promise.all(Object.entries(REQ).map(async([k,[sh,r,q]])=>{
  if(!Array.isArray(sh))return [k,await ambil(sh,r,q)];
  return [k,await Promise.all(sh.map(s=>ambil(s,r,q).catch(()=>null)))]}));
 const raw=Object.fromEntries(ent);
 const kunci=m=>new Set(m.map(x=>{const n=num(x[0]);return n!=null?String(n):String(x[0]==null?'':x[0]).trim()}).filter(Boolean));
 const kA=kunci(raw.ahass);
 for(const[k,[sh]]of Object.entries(REQ)){if(!Array.isArray(sh))continue;
  let best=-1,skor=0;raw[k].forEach((m,i)=>{if(!m)return;let n=0;for(const x of kunci(m))if(kA.has(x))n++;if(n>skor){skor=n;best=i}});
  if(best<0)throw new Error(`Sheet ${sh.join(' / ')} tidak ditemukan atau No AHASS-nya tidak cocok dengan Data_AHASS.`);
  raw[k]=raw[k][best]}
 const d=bangun(susun(raw));
 if(!d.se.length)throw new Error('Sheet terbaca, tetapi tidak ada SE yang bisa dihitung (cek Rekap_SE kolom A dan sheet AreaSE_Bulanan).');
 return d;
}

/* tabel: baris dari Pengaturan A45:B97 → tabel skor */
function tabelSkor(rows){
 const blok=(a,b)=>{const o=[];for(let i=a;i<=b;i++){const r=rows[i-45]||[];let x=num(r[0]);const y=num(r[1]);if(y==null)continue;if(x==null)x=-1e99;o.push([x,y])}return o};
 return {ACH:blok(45,50),NMS:blok(53,56),GR:blok(59,62),PCL:blok(65,68),PU:blok(71,74),TRU:blok(77,80),TTL:blok(83,86),GMB:blok(89,92),BED:blok(95,97)};
}
const P15=v=>typeof v==='number'&&isFinite(v)&&v!==0?+v.toPrecision(15):v; /* spreadsheet membandingkan angka dengan 15 digit */
const lookup=(x,t)=>{x=P15(x);let r=null;for(const[a,b]of t)if(x>=a)r=b;return r}; /* LOOKUP Sheets: batas terbesar ≤ x */

/* Kolom (indeks 0) blok bulanan di Data_AHASS / Data_AHASS_2027 */
const C={uep:8,uea:20,nms:32,kpbp:44,kpba:56,partp:68,parta:80,oilp:92,oila:104,icpd:116,lcr:128,pit:140,mek:152,bed:164,
 ut:176,t2:180,t3:184,gmb:188,excl:192,mulai:194,akhir:195,b1p:196,b1a:208,b2p:220,b2a:232,b3p:244,b3a:256};
/* Baris Bobot_KPI (5..22) untuk 14 item urutan dashboard:
   UE, Cluster, NMS, KPB, Part, Oli, Sales, Pit, Mek, ICPD, LCR, Training, GMB, Bedah */
const BK_ROW=[5,8,7,6,9,10,11,15,16,17,18,12,13,14];

function bangun(raw,opsiUji){
 const T={};for(const k in raw)T[k]=Array.isArray(raw[k])?raw[k].map(r=>r.map(v=>v==null?'':v)):csv(raw[k]); /* teks CSV (GitHub) atau array nilai (Apps Script) */
 const txt=v=>v instanceof Date?v.toISOString():String(v==null?'':v).trim();
 const sel=(k,i=0,j=0)=>((T[k]||[])[i]||[])[j];
 const opsi=[0,1].map(i=>txt(sel('opsi',i)));
 const planM3=opsi[0]==='Ya',gmbTeks=opsi[1]==='Ya';
 const b=[0,1,2,3,4,5,6,7].map(i=>num(sel('batas',i)));
 const P={sales:b[0],pmin:b[1],pmax:b[2],icpd:b[3],lcrMin:b[4],lcrHari:b[5],sehat:b[6],rentang:b[7]};
 const TB=tabelSkor(T.tabel);
 const pct=(txt(sel('metode'))||'Persentase AHASS')==='Persentase AHASS';
 const bedMin=num(sel('bedah'));const gmbMax=Math.max(...TB.GMB.map(x=>x[1]));
 const minBln=N(sel('minbln'));
 const g27={H123:num(sel('gmb27',0)),H23:num(sel('gmb27',1))};
 const HK=Array.from({length:24},(_,i)=>N(sel('hari',i)));
 const lbl=Array.from({length:24},(_,i)=>txt(sel('blnlbl',i)));

 /* --- Bobot & kategori per tahun --- */
 const bkRow=(k,r)=>((T[k]||[])[r-5]||[]);
 const katList=k=>(T[k]||[]).map(r=>txt(r[0])).filter(s=>s&&s!=='-');
 const TH=[0,1].map(y=>{
  const cK=y?'bkI':'bkA',wK=y?'bkJ':'bkD';
  const kl=katList(y?'bkK2':'bkK1');
  const ki=r=>{const n=txt(bkRow(cK,r)[0]);if(!n||n==='-')return -1;let i=kl.indexOf(n);if(i<0){kl.push(n);i=kl.length-1}return i};
  const w=BK_ROW.map(r=>N(bkRow(wK,r)[0])),k=BK_ROW.map(ki);
  const wb=[20,21,22].map(r=>N(bkRow(wK,r)[0])),kb=[20,21,22].map(ki);
  const nb=[20,21,22].map(r=>txt(bkRow('bkA',r)[1])||('Item baru '+(r-19)));
  const kw=kl.map((_,c)=>w.reduce((s,v,i)=>s+(k[i]===c?v:0),0)+wb.reduce((s,v,i)=>s+(kb[i]===c?v:0),0));
  return {kat:kl,w,k,wb,kb,nb,kw}});
 const baruCara=[0,1,2].map(i=>/^Persentase/.test(txt(sel('bkL',i))));
 const baruBatas=[0,1,2].map(i=>N(sel('bkM',i)));

 /* --- AHASS (Data_AHASS) + baris 2027 + penugasan bulanan --- */
 const key=v=>{const n=num(v);return n!=null?String(n):txt(v)};
 const R27={};for(const r of T.a27){const k=key(r[0]);if(k&&!(k in R27))R27[k]=r}
 const AR={};for(const r of T.area){const k=key(r[0]);if(k&&!(k in AR))AR[k]=r}
 const blnIdx=v=>{ /* label bulan 2027 (GM/GN) → posisi 13..24, null bila tidak cocok */
  if(v instanceof Date){const y=v.getFullYear(),m=v.getMonth();return y===2027?13+m:null}
  const s=txt(v);if(!s)return undefined;for(let i=12;i<24;i++)if(lbl[i]&&lbl[i]===s)return i+1;return null};
 const A=[];
 T.ahass.forEach(r=>{
  if(txt(r[0])==='')return;
  const k=key(r[0]),r7=R27[k]||null,ar=AR[k]||[];
  let bn=13,bo=24;
  if(r7){const a=blnIdx(r7[C.mulai]),z=blnIdx(r7[C.akhir]);bn=a==null?13:a;bo=z==null?24:z}
  const st26=txt(r[5]),st27=!r7?'Tidak diukur':txt(r7[5])===''?st26:txt(r7[5]);
  A.push({r,r7,k,md:txt(r[3]),reg:num(r[2]),bn,bo,
   st:[st26,st27],
   lcrF:[N(r[7]),!r7?0:txt(r7[7])===''?N(r[7]):N(r7[7])],
   excl:[N(r[C.excl]),r7?N(r7[C.excl]):0],
   se:Array.from({length:24},(_,m)=>txt(ar[3+m]))});
 });
 /* nilai bulanan m (1..24) kolom blok c (sama seperti N(INDEX(...))) */
 const V=(x,c,m)=>m<=12?N(x.r[c+m-1]):x.r7?N(x.r7[c+m-13]):0;
 const Vn=(x,c,m)=>{const v=m<=12?x.r[c+m-1]:x.r7?x.r7[c+m-13]:'';return typeof v==='number'?v:num(v)}; /* ISNUMBER */
 const diukur=(x,m)=>m<=12||(m>=x.bn&&m<=x.bo);

 /* bulan yang sudah terisi (nasional UE aktual > 0) */
 let bln=0;for(let m=1;m<=24;m++){let s=0;for(const x of A)s+=V(x,C.uea,m);if(s>0)bln=m;else break}
 const kuartal=[];for(let q=2;q<=8;q++)if(bln>=3*q||(opsiUji&&opsiUji.semua))kuartal.push(q); /* opsiUji.semua: hitung semua kuartal (untuk uji) */
 const qLabel=q=>`Q${(q-1)%4+1}'${q<=4?26:27}`;

 function hitungAhass(x,q){
  const b6=(q-1)*3+1,b7=b6-3,y=q<=4?0:1,b8=(q-1)%4+1;
  const st=x.st[y];
  const D=(st==='Resigned'||st==='Belum aktif'||st==='Tidak diukur')?0:[0,1,2].some(i=>diukur(x,b6+i))?1:0;
  if(!D)return null;
  const o={st,hold:[0,1,2].map(i=>diukur(x,b6+i)?x.se[b6+i-1]:'')};
  const s3=(c,m0,m3=true)=>V(x,c,m0)+V(x,c,m0+1)+(m3?V(x,c,m0+2):0);
  const E=s3(C.uep,b6),F=s3(C.uea,b6),Gp=s3(C.uep,b7),H=s3(C.uea,b7);
  o.uep=[0,1,2].map(i=>V(x,C.uep,b6+i));o.uea=[0,1,2].map(i=>V(x,C.uea,b6+i));o.nms=[0,1,2].map(i=>V(x,C.nms,b6+i));
  const pl=(c,i)=>i<2||planM3?V(x,c,b6+i):0;
  o.kpbp=[0,1,2].map(i=>pl(C.kpbp,i));o.kpba=[0,1,2].map(i=>V(x,C.kpba,b6+i));
  o.partp=[0,1,2].map(i=>pl(C.partp,i));o.parta=[0,1,2].map(i=>V(x,C.parta,b6+i));
  o.oilp=[0,1,2].map(i=>pl(C.oilp,i));o.oila=[0,1,2].map(i=>V(x,C.oila,b6+i));
  const cl=(p,a)=>p===0&&a===0?0:p===0?1:P15(a/p)>=1?1:0;
  o.clP=cl(Gp,H);o.clC=cl(E,F);
  o.saP=H===0?0:P15((s3(C.parta,b7)+s3(C.oila,b7))/H)>=P.sales?1:0;
  o.saC=F===0?0:P15((s3(C.parta,b6)+s3(C.oila,b6))/F)>=P.sales?1:0;
  const prod=(c,i)=>{const m=b6+i,u=V(x,c,m),h=HK[m-1]||0;if(u===0||h===0)return 0;const v=P15(o.uea[i]/u/h);return v>=P.pmin&&v<P.pmax?1:0};
  o.pit2=prod(C.pit,1);o.pit3=prod(C.pit,2);o.mek2=prod(C.mek,1);o.mek3=prod(C.mek,2);
  o.icP=H===0?0:P15(s3(C.icpd,b7)/H)>=P.icpd?1:0;o.icC=F===0?0:P15(s3(C.icpd,b6)/F)>=P.icpd?1:0;
  o.lcP=P15(s3(C.lcr,b7)/P.lcrHari)>=P.lcrMin?1:0;o.lcC=P15(s3(C.lcr,b6)/P.lcrHari)>=P.lcrMin?1:0;
  o.lcF=x.lcrF[y];o.excl=x.excl[y];
  /* kolom kuartalan (training, GMB) dari sheet tahun dinilai */
  const rowY=y?x.r7:x.r;const kq=c=>{if(!rowY)return '';const v=rowY[c+b8-1];return v==null?'':v};
  /* Mech Trained */
  const mk=V(x,C.mek,b6+2),ut=num(kq(C.ut)),t2=num(kq(C.t2)),t3=num(kq(C.t3));
  if(mk===0||ut==null||t2==null||t3==null)o.tr=null;
  else{const u=ut/mk,tu=TB.TRU;const s1=u<=tu[0][0]?tu[0][1]:u<=tu[1][0]?tu[1][1]:u<=tu[2][0]?tu[2][1]:tu[3][1];const s2=lookup((t2+t3)/mk,TB.TTL);o.tr=s2==null?null:.5*s1+.5*s2}
  /* GMB: AI (skor tier) & CP (rating angka) */
  const gv=kq(C.gmb),gs=txt(gv);let g=null,isNum=false,cp=null;
  if(gs===''){o.gmb=null}
  else{
   if(typeof gv==='number'){g=gv;isNum=true}else if(/^-?\d+(\.\d+)?$/.test(gs)&&!Array.isArray(raw.ahass)){g=+gs;isNum=true}
   if(isNum){o.gmb=lookup(g,TB.GMB);cp=g}
   else if(!gmbTeks){o.gmb=100;cp=99}
   else{let t=null;if(gs.length===1)t=num(gs);else if(gs[1]===','||gs[1]==='.'){const a=num(gs[0]),d=gs.slice(2,6);const dn=/^\d+$/.test(d)?+d:null;if(a!=null&&dn!=null)t=a+dn/Math.pow(10,d.length)}
    o.gmb=t==null?null:lookup(t,TB.GMB);cp=t}
  }
  if(o.gmb==null)o.gmbL=0;
  else if(y===0)o.gmbL=o.gmb>=gmbMax?1:0;
  else{const bt=st==='H23'?g27.H23:g27.H123;o.gmbL=cp!=null&&bt!=null&&cp>=bt?1:0}
  /* Bedah: % AHASS = rata-rata 3 bulan nilai bedah per AHASS (aturan 4 Des 2026); skor tier (rumus lama) tetap bln 2-3 */
  const bv=[Vn(x,C.bed,b6+1),Vn(x,C.bed,b6+2)].filter(v=>v!=null);
  o.bedL=[0,1,2].reduce((t,i)=>{const v=Vn(x,C.bed,b6+i);return t+(v==null?0:v)},0)/3;
  o.bedS=bv.length?lookup(bv.reduce((s,v)=>s+v,0)/bv.length,TB.BED):0;
  /* item baru (hanya bulan 2027) */
  o.baru=[[C.b1p,C.b1a],[C.b2p,C.b2a],[C.b3p,C.b3a]].map(([cp_,ca])=>({p:[0,1,2].map(i=>b6+i<=12?0:V(x,cp_,b6+i)),a:[0,1,2].map(i=>b6+i<=12?0:V(x,ca,b6+i))}));
  return o;
 }
 const gp=(prev,cur,porsi,full,tbl)=>{if(porsi==null)return null;if(prev===0&&cur===0)return 0;if(P15(cur)===P15(full))return 100;
  const g=prev===0?1:cur/prev-1;return .3*(g<=0?0:lookup(g,TB.GR))+.7*(porsi<=0?0:lookup(porsi,tbl))};

 /* --- SE --- */
 const SE=T.se.filter(r=>txt(r[0])).map(r=>({kode:txt(r[0]),mdB:txt(r[1]),reg:num(r[2]),bp:txt(r[3])}));
 const mdList=[];const addMd=m=>{if(m&&mdList.indexOf(m)<0)mdList.push(m);return mdList.indexOf(m)};
 for(const s of SE)addMd(s.bp||s.mdB);
 const out={md:mdList,q:kuartal.map(qLabel),bln,se:[],sumber:'sheet',
  th:TH.map((t,y)=>({tahun:2026+y,kat:t.kat,kw:t.kw,w:t.w,k:t.k,wb:t.wb,kb:t.kb,nb:t.nb})),qth:{}};

 /* per kuartal: hasil per AHASS + indeks pemegang per SE per bulan */
 const perQ={};
 for(const q of kuartal){
  const H=A.map(x=>hitungAhass(x,q));
  const by={};H.forEach((o,i)=>{if(!o)return;o.hold.forEach((s,j)=>{if(!s)return;(by[s]||(by[s]=[[],[],[]]))[j].push(i)})});
  perQ[q]={H,by};out.qth[qLabel(q)]=q<=4?0:1;
 }

 /* pencapaian bulanan tertimbang per SE (UE, KPB, Part, Oli; bobot item tahun bulan itu) */
 const pemegang=(x,m)=>{const y=m<=12?0:1,st=x.st[y];if(st==='Resigned'||st==='Belum aktif'||st==='Tidak diukur'||!diukur(x,m))return '';return x.se[m-1]};
 const achIdx={};for(let m=1;m<=bln;m++)A.forEach((x,i)=>{const s=pemegang(x,m);if(!s)return;((achIdx[s]||(achIdx[s]={}))[m]||(achIdx[s][m]=[])).push(i)});
 function achBln(kode){const r=[];for(let m=1;m<=bln;m++){const W=TH[m<=12?0:1].w,wB=[W[0],W[3],W[4],W[5]];let s=0,t=0;
  const add=(p,a,w)=>{if(p>0){s+=w*a/p;t+=w}};
  let up=0,ua=0,kp=0,ka=0,pp=0,pa=0,op=0,oa=0;
  for(const i of ((achIdx[kode]||{})[m]||[])){const x=A[i];up+=V(x,C.uep,m);ua+=V(x,C.uea,m);kp+=V(x,C.kpbp,m);ka+=V(x,C.kpba,m);pp+=V(x,C.partp,m);pa+=V(x,C.parta,m);op+=V(x,C.oilp,m);oa+=V(x,C.oila,m)}
  add(up,ua,wB[0]);add(kp,ka,wB[1]);add(pp,pa,wB[2]);add(op,oa,wB[3]);r.push(t?Math.round(s/t*10000)/100:null)}return r}

 const r6=v=>Math.round(v*1e6)/1e6;
 for(const s of SE){
  const d={};let reg=s.reg;
  for(const q of kuartal){
   const {H,by}=perQ[q],y=q<=4?0:1,th=TH[y];
   const M=by[s.kode]||[[],[],[]];
   const cnt=M[0].length+M[1].length+M[2].length;if(!cnt)continue;
   const F=cnt/3;
   const each=f=>{let t=0;M.forEach((ix,j)=>{for(const i of ix)t+=f(H[i],j,i)});return t};
   const cntIf=f=>each((o,j)=>f(o,j)?1:0);
   const h123=cntIf(o=>o.st==='H123')/3,h23=cntIf(o=>o.st==='H23')/3;
   const ach=(p,v)=>p?v/p:null,sk=r=>r==null?null:lookup(r,TB.ACH);
   const G_=each((o,j)=>o.uep[j]),H_=each((o,j)=>o.uea[j]),ueR=ach(G_,H_);
   const K_=each(o=>o.clP)/3,L_=each(o=>o.clC)/3,clPo=L_/F;
   /* NMS per bulan: AHASS dikecualikan (GK=1) tidak ikut */
   const dev=[0,1,2].map(j=>{let n=0,u=0;for(const i of M[j]){const o=H[i];if(o.excl!==0)continue;n+=o.nms[j];u+=o.uea[j]}return u===0||n===0?null:Math.abs(1-n/u)});
   const dv=dev.filter(v=>v!=null),R=dv.length?dv.reduce((t,v)=>t+v,0)/dv.length:null;
   const kp=each((o,j)=>o.kpbp[j]),ka=each((o,j)=>o.kpba[j]),pp=each((o,j)=>o.partp[j]),pa=each((o,j)=>o.parta[j]),op=each((o,j)=>o.oilp[j]),oa=each((o,j)=>o.oila[j]);
   const kpR=ach(kp,ka),paR=ach(pp,pa),oiR=ach(op,oa);
   const S3=k=>each(o=>o[k])/3;
   const saP=S3('saP'),saC=S3('saC'),pi2=S3('pit2'),pi3=S3('pit3'),me2=S3('mek2'),me3=S3('mek3'),icP=S3('icP'),icC=S3('icC');
   const lcP=S3('lcP'),lcC=S3('lcC'),lcA=S3('lcF');
   const lcPo=lcA?lcC/lcA:null;
   const trN=cntIf(o=>o.tr!=null&&o.tr>=0),trS=each(o=>o.tr!=null&&o.tr>=0?o.tr:0);
   const gmN=cntIf(o=>o.gmb!=null&&o.gmb>=0),gmS=each(o=>o.gmb!=null&&o.gmb>=0?o.gmb:0);
   const it=[
    sk(ueR), gp(K_,L_,clPo,F,TB.PCL), R==null?null:lookup(R,TB.NMS), sk(kpR), sk(paR), sk(oiR),
    gp(saP,saC,saC/F,F,TB.PU), gp(pi2,pi3,pi3/F,F,TB.PU), gp(me2,me3,me3/F,F,TB.PU), gp(icP,icC,icC/F,F,TB.PU),
    lcPo==null?null:(pct?Math.min(100,100*lcPo):gp(lcP,lcC,lcPo,lcA,TB.PU)),
    trN?trS/trN:null,
    pct?(gmN?100*each(o=>o.gmbL)/cnt:null):(gmN?gmS/gmN:null),
    pct?100*each(o=>o.bedL)/cnt:each(o=>o.bedS)/cnt];
   /* item baru 1-3 (dihitung bila bobot tahun ini > 0) */
   const baru=[0,1,2].map(n=>{if(!(th.wb[n]>0))return null;
    let pl,ac;if(baruCara[n]){pl=F;ac=cntIf((o,j)=>o.baru[n].a[j]>=baruBatas[n])/3}else{pl=each((o,j)=>o.baru[n].p[j]);ac=each((o,j)=>o.baru[n].a[j])}
    if(!pl)return null;const r=ac/pl;return baruCara[n]?Math.min(100,100*r):lookup(r,TB.ACH)});
   const cat=th.kat.map((_,c)=>{let x=0,t=0;
    for(let i=0;i<14;i++)if(th.k[i]===c&&th.w[i]>0){if(it[i]==null)return null;x+=it[i]*th.w[i];t+=th.w[i]}
    for(let i=0;i<3;i++)if(th.kb[i]===c&&th.wb[i]>0){if(baru[i]==null)return null;x+=baru[i]*th.wb[i];t+=th.wb[i]}
    return t?x/t:null});
   const br=M.filter(ix=>ix.length).length;
   const kurang=it.some((v,i)=>th.w[i]>0&&v==null)||baru.some((v,i)=>th.wb[i]>0&&v==null);
   const total=br<minBln||kurang?null:r6((it.reduce((t,v,i)=>t+(v||0)*th.w[i],0)+baru.reduce((t,v,i)=>t+(v||0)*th.wb[i],0))/100);
   /* MD akhir kuartal (Rekap_SE kolom B) */
   const mdOf=j=>M[j].length?A[M[j][0]].md:'';
   let md=s.bp&&M[2].some(i=>A[i].md===s.bp)?s.bp:(mdOf(2)||mdOf(1)||mdOf(0)||s.bp);
   const md0=s.bp&&M[0].some(i=>A[i].md===s.bp)?s.bp:mdOf(0);
   const r4=v=>v==null?null:Math.round(v*1e4)/1e4;
   d[qLabel(q)]={md:addMd(md),h123:r4(h123),h23:r4(h23),a:r4(F),br,th:y,it,baru,cat,total,
    pindah:md0&&md&&md0!==md?1:0,
    raw:{ue:[G_,H_,ueR],cl:[K_,L_,clPo],ak:[R],kpb:[kp,ka,kpR],part:[pp,pa,paR],oil:[op,oa,oiR],
     sa:[saP,saC,saC/F],pit:[pi2,pi3,pi3/F],mek:[me2,me3,me3/F],icpd:[icP,icC,icC/F],lcr:[lcP,lcC,lcA,lcPo]}};
   if(reg==null)reg=A[(M[2][0]!=null?M[2]:M[1][0]!=null?M[1]:M[0])[0]].reg;
  }
  if(!Object.keys(d).length)continue;
  const ab=achBln(s.kode);for(const k in d)d[k].ach=ab;
  out.se.push({n:s.kode,reg,d});
 }
 const yAkhir=kuartal.length?(kuartal[kuartal.length-1]<=4?0:1):0;
 out.bobot=TH[yAkhir].w;out.param={...P,planM3,pct,bedMin,minBln,gmb27:g27};
 /* AHASS aktif tanpa SE pada bulan terakhir data */
 out.tanpaSE=bln?A.filter(x=>{const y=bln<=12?0:1,st=x.st[y];return !(st==='Resigned'||st==='Belum aktif'||st==='Tidak diukur')&&diukur(x,bln)&&!x.se[bln-1]}).length:0;
 return out;
}
G.DadSheet={muat,bangun,susun,SHEET_ID,REQ};
})(typeof window!=='undefined'?window:globalThis);
