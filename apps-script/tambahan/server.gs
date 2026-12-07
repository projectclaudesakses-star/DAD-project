/** @OnlyCurrentDoc */
/**
 * Dashboard Mapping Performance SE Main Dealer — Web App Google Apps Script dengan login.
 * Tempel file ini di Ekstensi → Apps Script dari spreadsheet "Data Penilaian TSSC SR".
 * Deploy: Execute as = Me, Who has access = Anyone. Spreadsheet tetap Restricted (tidak dibagikan).
 * Semua data hanya dikirim ke browser setelah login (token sesi). Aktivitas dicatat di sheet Log_Akses.
 * Perhitungan skor dijalankan di server (kode DadSheet di bagian bawah file ini) dan hasilnya disimpan
 * di cache, sehingga browser hanya menerima hasil akhir (±200 KB), bukan seluruh data mentah.
 * FILE INI DIBUAT OTOMATIS oleh apps-script/build.py dari tambahan/server.gs + dashboard/sheet-data.js.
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
