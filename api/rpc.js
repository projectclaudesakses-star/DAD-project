/* Server dashboard (Vercel Function): login, sesi, data dashboard, pencatatan aktivitas, kelola user.
 * Google Sheet tetap Restricted: dibaca/ditulis memakai service account (dibagikan sebagai Editor).
 * Variabel lingkungan (Vercel → Settings → Environment Variables):
 *   GOOGLE_SA_JSON   isi file kunci JSON service account (seluruh isi file)
 *   SHEET_ID         ID Google Sheet
 *   SESSION_SECRET   teks acak panjang (min. 32 karakter) untuk menandatangani sesi
 *   ADMIN_USER / ADMIN_PASSWORD  (opsional) admin cadangan yang selalu bisa login
 */
const crypto = require('crypto');
require('../dashboard/sheet-data.js'); // → globalThis.DadSheet (perhitungan skor, sama dengan versi browser)
let waitUntil = p => p.catch(() => {});
try { waitUntil = require('@vercel/functions').waitUntil; } catch (e) { /* lokal / tanpa paket */ }

const SHEET_USER = 'Users', SHEET_LOG = 'Log_Akses';
const KOLOM_USER = ['Username', 'Nama', 'Peran (admin/user)', 'Aktif (Y/N)', 'Password (ketik password baru di sini; otomatis dienkripsi)', 'Dibuat', 'Login terakhir', 'Jumlah login', 'Gagal berturut', 'Dikunci sampai'];
const KOLOM_LOG = ['Waktu', 'Username', 'Nama', 'Aktivitas', 'Detail', 'Perangkat', 'Sesi'];
const SESI_MS = 12 * 3600e3, MAKS_GAGAL = 5, KUNCI_MS = 15 * 60e3, SIMPAN_LOG_HARI = 365, MIN_PASSWORD = 8;
const DATA_SEGAR_MS = 10 * 60e3, DATA_BASI_MS = 24 * 3600e3, USER_CACHE_MS = 60e3;

const env = k => { const v = process.env[k]; if (!v) throw new Error('Pengaturan server belum lengkap: ' + k); return v; };
const b64u = b => Buffer.from(b).toString('base64').replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const teks = (x, n) => String(x == null ? '' : x).replace(/[\r\n\t]+/g, ' ').trim().slice(0, n || 200);
const norm = u => teks(u, 100).toLowerCase();
const aktifV = v => /^(y|ya|yes|1|true|aktif)$/i.test(String(v).trim());
const peranV = v => /admin/i.test(String(v)) ? 'admin' : 'user';
const alatV = p => { p = teks(p, 20); return /^(HP|Tablet|Laptop\/PC)$/.test(p) ? p : 'Lainnya'; };

/* ---------- Google: token service account ---------- */
let TOKEN = null;
async function gToken() {
  if (TOKEN && TOKEN.exp > Date.now() + 120e3) return TOKEN.t;
  let sa; try { sa = JSON.parse(env('GOOGLE_SA_JSON')); } catch (e) { throw new Error('GOOGLE_SA_JSON bukan JSON yang valid (tempel seluruh isi file kunci).'); }
  const now = Math.floor(Date.now() / 1000);
  const h = b64u(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const c = b64u(JSON.stringify({ iss: sa.client_email, scope: 'https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/drive.readonly', aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const sig = b64u(crypto.createSign('RSA-SHA256').update(h + '.' + c).sign(sa.private_key));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: 'grant_type=' + encodeURIComponent('urn:ietf:params:oauth:grant-type:jwt-bearer') + '&assertion=' + h + '.' + c + '.' + sig });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) throw new Error('Login Google service account gagal: ' + (j.error_description || j.error || r.status));
  TOKEN = { t: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return TOKEN.t;
}
const SHEETS = () => 'https://sheets.googleapis.com/v4/spreadsheets/' + env('SHEET_ID');
async function gApi(url, opt) {
  opt = opt || {};
  const r = await fetch(url, { ...opt, headers: { ...(opt.headers || {}), authorization: 'Bearer ' + await gToken(), ...(opt.body ? { 'content-type': 'application/json' } : {}) } });
  const t = await r.text();
  if (!r.ok) {
    let m = t; try { m = JSON.parse(t).error.message; } catch (e) { }
    if (r.status === 403 || r.status === 404) m += ' — pastikan Google Sheet dibagikan ke email service account sebagai Editor.';
    throw new Error('Google Sheets ' + r.status + ': ' + teks(m, 300));
  }
  return t ? JSON.parse(t) : {};
}
const rng = r => encodeURIComponent(r);
const ambilNilai = async r => (await gApi(SHEETS() + '/values/' + rng(r) + '?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER')).values || [];
const tulisNilai = (r, v) => gApi(SHEETS() + '/values/' + rng(r) + '?valueInputOption=RAW', { method: 'PUT', body: JSON.stringify({ values: v }) });
const tambahNilai = (r, v) => gApi(SHEETS() + '/values/' + rng(r) + ':append?valueInputOption=RAW&insertDataOption=INSERT_ROWS', { method: 'POST', body: JSON.stringify({ values: v }) });
const ubahSheet = req => gApi(SHEETS() + ':batchUpdate', { method: 'POST', body: JSON.stringify({ requests: req }) });

/* Info spreadsheet (zona waktu, id sheet) + buat sheet Users/Log_Akses bila belum ada. */
let META = null;
async function meta() {
  if (META && META.t > Date.now() - 600e3) return META;
  const m = await gApi(SHEETS() + '?fields=properties.timeZone,sheets.properties(sheetId,title)');
  const id = {}; (m.sheets || []).forEach(s => { id[s.properties.title] = s.properties.sheetId; });
  for (const [nama, kolom, tgl] of [[SHEET_USER, KOLOM_USER, [5, 6, 9]], [SHEET_LOG, KOLOM_LOG, [0]]]) {
    if (id[nama] != null) continue;
    const r = await ubahSheet([{ addSheet: { properties: { title: nama, gridProperties: { frozenRowCount: 1 } } } }]);
    const sid = r.replies[0].addSheet.properties.sheetId; id[nama] = sid;
    await tulisNilai(nama + '!A1', [kolom]);
    await ubahSheet(tgl.map(c => ({ repeatCell: { range: { sheetId: sid, startRowIndex: 1, startColumnIndex: c, endColumnIndex: c + 1 }, cell: { userEnteredFormat: { numberFormat: { type: 'DATE_TIME', pattern: 'yyyy-mm-dd hh:mm:ss' } } }, fields: 'userEnteredFormat.numberFormat' } })).concat([
      { repeatCell: { range: { sheetId: sid, startRowIndex: 0, endRowIndex: 1 }, cell: { userEnteredFormat: { textFormat: { bold: true } } }, fields: 'userEnteredFormat.textFormat.bold' } }]));
  }
  META = { tz: (m.properties && m.properties.timeZone) || 'Asia/Jakarta', id, t: Date.now() };
  return META;
}
/* Tanggal di sheet = nomor seri dalam zona waktu spreadsheet. */
function selisihTz(tz, ms) {
  const p = {}; new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })
    .formatToParts(new Date(ms)).forEach(x => { p[x.type] = +x.value; });
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000;
}
const keSeri = (ms, tz) => (ms + selisihTz(tz, ms)) / 864e5 + 25569;
const dariSeri = (v, tz) => {
  if (typeof v === 'number' && isFinite(v) && v > 0) { const kira = (v - 25569) * 864e5; return Math.round(kira - selisihTz(tz, kira)); }
  const t = Date.parse(v); return isFinite(t) ? t : null;
};

/* ---------- Password (sama dengan versi Apps Script: v1$salt$hash) ---------- */
function hashPw(pw, salt) {
  let d = crypto.createHash('sha256').update(Buffer.from(salt + '|' + pw, 'utf8')).digest();
  const sb = Buffer.from(salt, 'utf8');
  for (let i = 0; i < 300; i++) d = crypto.createHash('sha256').update(Buffer.concat([d, sb])).digest();
  return d.toString('base64');
}
const buatHash = pw => { const salt = crypto.randomUUID().replace(/-/g, ''); return 'v1$' + salt + '$' + hashPw(pw, salt); };
function cocokPw(pw, simpan) {
  const p = String(simpan || '').split('$');
  if (p.length !== 3 || p[0] !== 'v1') return false;
  const a = Buffer.from(hashPw(pw, p[1])), b = Buffer.from(p[2]);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
const samaTeks = (a, b) => { const x = crypto.createHash('sha256').update(String(a)).digest(), y = crypto.createHash('sha256').update(String(b)).digest(); return crypto.timingSafeEqual(x, y); };

/* ---------- Sesi: token bertanda tangan (HMAC), berlaku 12 jam ---------- */
function rahasia() { const s = env('SESSION_SECRET'); if (s.length < 32) throw new Error('SESSION_SECRET minimal 32 karakter.'); return s; }
const tanda = p => b64u(crypto.createHmac('sha256', rahasia()).update(p).digest());
function buatToken(u, s) { const p = b64u(JSON.stringify({ u, s, e: Date.now() + SESI_MS })); return p + '.' + tanda(p); }
function bacaToken(t) {
  const [p, g] = String(t || '').split('.');
  if (!p || !g) return null;
  const a = Buffer.from(tanda(p)), b = Buffer.from(g);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { const o = JSON.parse(Buffer.from(p.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString()); return o.e > Date.now() ? o : null; } catch (e) { return null; }
}

/* ---------- User ---------- */
let USERS = null;
async function users(paksa) {
  if (!paksa && USERS && USERS.t > Date.now() - USER_CACHE_MS) return USERS.rows;
  await meta();
  const v = await ambilNilai(SHEET_USER + '!A2:J');
  USERS = { rows: v.map(r => { const o = r.slice(0, 10); while (o.length < 10) o.push(''); return o; }), t: Date.now() };
  return USERS.rows;
}
const cari = (rows, u) => { u = norm(u); return u ? rows.findIndex(r => norm(r[0]) === u) : -1; };
const adminCadangan = () => process.env.ADMIN_USER && process.env.ADMIN_PASSWORD ? norm(process.env.ADMIN_USER) : null;
async function sesi(token) {
  const o = bacaToken(token);
  if (!o) throw new Error('SESI_HABIS');
  if (adminCadangan() && o.u === adminCadangan()) return { u: o.u, n: 'Administrator', p: 'admin', s: o.s };
  const rows = await users(), i = cari(rows, o.u);
  if (i < 0 || !aktifV(rows[i][3])) throw new Error('SESI_HABIS');
  return { u: teks(rows[i][0], 100), n: teks(rows[i][1], 80) || o.u, p: peranV(rows[i][2]), s: o.s };
}
const profil = s => ({ nama: s.n, peran: s.p, username: s.u, sesi: s.s, url: '/' });
async function catatLog(rows) { if (rows.length) { const m = await meta(); await tambahNilai(SHEET_LOG + '!A:G', rows.map(r => [keSeri(r[0], m.tz)].concat(r.slice(1)))); } }

const GAGAL_LOKAL = new Map(); // username tak terdaftar (per instance)
async function masuk(username, password, perangkat) {
  const u = norm(username), pw = String(password == null ? '' : password).slice(0, 200), alat = alatV(perangkat), now = Date.now();
  if (!u || !pw) return { error: 'Isi username dan password.' };
  const adm = adminCadangan();
  if (adm && u === adm && samaTeks(pw, process.env.ADMIN_PASSWORD)) {
    const s = { u, n: 'Administrator', p: 'admin', s: crypto.randomBytes(4).toString('hex') };
    await catatLog([[now, u, s.n, 'login', 'admin cadangan', alat, s.s]]);
    return { ...profil(s), token: buatToken(u, s.s) };
  }
  const m = await meta(), rows = await users(true), i = cari(rows, u), r = i >= 0 ? rows[i] : null;
  const lokal = GAGAL_LOKAL.get(u);
  const kunci = r ? dariSeri(r[9], m.tz) : (lokal && lokal.n >= MAKS_GAGAL ? lokal.t + KUNCI_MS : null);
  if (kunci && kunci > now) {
    await catatLog([[now, u, r ? teks(r[1], 80) : '', 'login diblokir', 'terlalu banyak percobaan', alat, '']]);
    return { error: 'Terlalu banyak percobaan. Coba lagi ' + Math.ceil((kunci - now) / 60e3) + ' menit lagi.' };
  }
  const sebab = !r ? 'username tidak terdaftar' : !aktifV(r[3]) ? 'user nonaktif' : !cocokPw(pw, r[4]) ? 'password salah' : '';
  if (sebab) {
    if (r) { const g = (+r[8] || 0) + 1; await tulisNilai(SHEET_USER + '!I' + (i + 2) + ':J' + (i + 2), [[g >= MAKS_GAGAL ? 0 : g, g >= MAKS_GAGAL ? keSeri(now + KUNCI_MS, m.tz) : '']]); }
    else { const l = lokal && now - lokal.t < KUNCI_MS ? lokal : { n: 0, t: now }; l.n++; l.t = now; GAGAL_LOKAL.set(u, l); }
    await catatLog([[now, u, r ? teks(r[1], 80) : '', 'login gagal', sebab, alat, '']]);
    await new Promise(z => setTimeout(z, 500));
    return { error: 'Username atau password salah.' };
  }
  const s = { u: teks(r[0], 100), n: teks(r[1], 80) || teks(r[0], 100), p: peranV(r[2]), s: crypto.randomBytes(4).toString('hex') };
  await tulisNilai(SHEET_USER + '!G' + (i + 2) + ':J' + (i + 2), [[keSeri(now, m.tz), (+r[7] || 0) + 1, 0, '']]);
  await catatLog([[now, s.u, s.n, 'login', '', alat, s.s]]);
  return { ...profil(s), token: buatToken(norm(s.u), s.s) };
}

/* ---------- Data dashboard: dihitung di server, disimpan di memori ---------- */
let DATA = null, PROSES = null;
async function hitung() {
  const gfetch = async (url, opt) => {
    const tk = await gToken();
    return fetch(url + '&access_token=' + encodeURIComponent(tk), { ...(opt || {}), headers: { authorization: 'Bearer ' + tk } });
  };
  let d;
  try { d = await DadSheet.muat(env('SHEET_ID'), { fetch: gfetch }); }
  catch (e) { throw new Error(String(e.message || e).replace(/Pastikan spreadsheet dibagikan[^.]*\./, 'Pastikan Google Sheet dibagikan ke email service account.')); }
  d.sumber = 'server'; d.dihitung = Date.now();
  DATA = { s: JSON.stringify(d), t: Date.now() };
  return DATA.s;
}
function dataJson(paksa) {
  const umur = DATA ? Date.now() - DATA.t : Infinity;
  const mulai = () => PROSES || (PROSES = hitung().finally(() => { PROSES = null; }));
  if (!paksa && umur < DATA_SEGAR_MS) return DATA.s;
  if (!paksa && umur < DATA_BASI_MS) { waitUntil(mulai()); return DATA.s; } // kirim yang ada, perbarui di belakang
  return mulai();
}

/* ---------- Fungsi yang bisa dipanggil halaman ---------- */
const FN = {
  masuk,
  async cekSesi(token) { return profil(await sesi(token)); },
  async keluar(token, perangkat) { const s = await sesi(token); await catatLog([[Date.now(), s.u, s.n, 'logout', '', alatV(perangkat), s.s]]); return { ok: 1 }; },
  async ambilData(token, perbarui) { const s = await sesi(token); return await dataJson(!!perbarui && s.p === 'admin'); },
  async catat(token, kejadian, perangkat) {
    const s = await sesi(token), now = Date.now(), alat = alatV(perangkat), izin = { 'buka tab': 1, filter: 1, 'lihat SE': 1, aktif: 1 };
    const rows = [].concat(kejadian || []).slice(0, 60).filter(k => k && izin[k[1]]).map(k => {
      let t = +k[0]; if (!(Math.abs(now - t) < 3600e3)) t = now;
      return [t, s.u, s.n, k[1], teks(k[2], 200), alat, s.s];
    });
    await catatLog(rows); return { ok: 1 };
  },
  async ambilPemakaian(token, hari) {
    const s = await sesi(token); if (s.p !== 'admin') throw new Error('Khusus admin.');
    const m = await meta(), now = Date.now(), batas = now - Math.min(+hari || 365, SIMPAN_LOG_HARI) * 864e5, batasSimpan = now - SIMPAN_LOG_HARI * 864e5;
    const v = await ambilNilai(SHEET_LOG + '!A2:G');
    let lama = 0; while (lama < v.length && (dariSeri(v[lama][0], m.tz) || 0) < batasSimpan) lama++;
    if (lama > 0) waitUntil(ubahSheet([{ deleteDimension: { range: { sheetId: m.id[SHEET_LOG], dimension: 'ROWS', startIndex: 1, endIndex: 1 + lama } } }]));
    const log = [];
    for (let i = lama; i < v.length; i++) { const r = v[i], t = dariSeri(r[0], m.tz); if (t && t >= batas) log.push([t, teks(r[1], 100), teks(r[2], 80), teks(r[3], 30), teks(r[4], 200), teks(r[5], 20), teks(r[6], 20)]); }
    const us = (await users(true)).filter(r => norm(r[0])).map(r => [teks(r[0], 100), teks(r[1], 80), peranV(r[2]), aktifV(r[3]) ? 1 : 0, dariSeri(r[6], m.tz), +r[7] || 0]);
    return { log, users: us, sekarang: now };
  },
  async simpanUser(token, o) {
    const s = await sesi(token); if (s.p !== 'admin') throw new Error('Khusus admin.');
    o = o || {};
    const u = norm(o.username), m = await meta();
    if (!/^[a-z0-9._-]{3,40}$/.test(u)) throw new Error('Username hanya huruf kecil, angka, titik, minus, garis bawah (3–40 karakter).');
    if (o.password != null && String(o.password).length < MIN_PASSWORD) throw new Error('Password minimal ' + MIN_PASSWORD + ' karakter.');
    if (adminCadangan() === u) throw new Error('Username ini dipakai admin cadangan.');
    const rows = await users(true), i = cari(rows, u);
    if (o.baru) {
      if (i >= 0) throw new Error('Username sudah ada.');
      if (!o.password) throw new Error('Isi password.');
      await tambahNilai(SHEET_USER + '!A:J', [[u, teks(o.nama, 80) || u, peranV(o.peran), 'Y', buatHash(String(o.password)), keSeri(Date.now(), m.tz), '', 0, 0, '']]);
    } else {
      if (i < 0) throw new Error('User tidak ditemukan.');
      if (norm(rows[i][0]) === norm(s.u) && ((o.aktif != null && !+o.aktif) || (o.peran && peranV(o.peran) !== 'admin'))) throw new Error('Tidak bisa menonaktifkan / menurunkan peran akun Anda sendiri.');
      const r = rows[i].slice(0, 5);
      if (o.nama) r[1] = teks(o.nama, 80);
      if (o.peran) r[2] = peranV(o.peran);
      if (o.aktif != null) r[3] = +o.aktif ? 'Y' : 'N';
      if (o.password) r[4] = buatHash(String(o.password));
      await tulisNilai(SHEET_USER + '!A' + (i + 2) + ':E' + (i + 2), [r]);
      if (o.password || (o.aktif != null && +o.aktif)) await tulisNilai(SHEET_USER + '!I' + (i + 2) + ':J' + (i + 2), [[0, '']]);
    }
    USERS = null;
    await catatLog([[Date.now(), s.u, s.n, 'kelola user', (o.baru ? 'tambah ' : 'ubah ') + u, 'Lainnya', s.s]]);
    return { ok: 1 };
  }
};

module.exports = async (req, res) => {
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  if (req.method !== 'POST') { res.statusCode = 405; return res.end(JSON.stringify({ error: 'POST saja' })); }
  let body = req.body;
  try { if (typeof body === 'string') body = JSON.parse(body); } catch (e) { body = null; }
  const fn = body && FN[body.fn] ? body.fn : null, a = body && Array.isArray(body.a) ? body.a : [];
  if (!fn) { res.statusCode = 400; return res.end(JSON.stringify({ error: 'fungsi tidak dikenal' })); }
  try {
    const out = await FN[fn](...a);
    res.end(typeof out === 'string' ? out : JSON.stringify(out));
  } catch (e) {
    const m = String(e && e.message || e);
    if (m !== 'SESI_HABIS') console.error(fn, m);
    res.end(JSON.stringify({ error: m }));
  }
};
module.exports._uji = { FN, hashPw, cocokPw, buatHash, bacaToken, buatToken, keSeri, dariSeri, gToken, ambilNilai, tulisNilai, meta, users, aktifV, peranV, norm, teks, reset: () => { TOKEN = null; META = null; USERS = null; DATA = null; GAGAL_LOKAL.clear(); } };
