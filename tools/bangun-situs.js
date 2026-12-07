/* Robot GitHub Actions: baca Google Sheet (service account) → hitung skor → enkripsi → folder _site untuk GitHub Pages.
 * Env: GOOGLE_SA_JSON, SHEET_ID. Opsional: KELUAR (folder hasil, default _site), PBKDF2_ITER.
 * Sheet "Users": A Username, B Nama, C Peran, D Aktif (Y/N), E Password.
 *   Ketik password baru (teks biasa) di kolom E → robot menggantinya dengan versi terenkripsi (v1$…) di run berikutnya. */
const fs = require('fs'), path = require('path'), crypto = require('crypto');
const ROOT = path.join(__dirname, '..');
const X = require(path.join(ROOT, 'api', 'rpc.js'))._uji; // helper Google + password (sama dengan versi server)
const KELUAR = path.resolve(ROOT, process.env.KELUAR || '_site');
const ITER = +process.env.PBKDF2_ITER || 310000;
const MIN_PASSWORD = 8;

const b64 = b => Buffer.from(b).toString('base64');
const idUser = u => crypto.createHash('sha256').update('dad-user|' + X.norm(u)).digest('hex').slice(0, 32);
function gcm(key, data) {
  const iv = crypto.randomBytes(12), c = crypto.createCipheriv('aes-256-gcm', key, iv);
  const ct = Buffer.concat([c.update(data), c.final(), c.getAuthTag()]); // format WebCrypto: ciphertext + tag
  return { iv: b64(iv), ct: b64(ct) };
}

(async () => {
  const t0 = Date.now();
  if (!process.env.GOOGLE_SA_JSON || !process.env.SHEET_ID) throw new Error('Secret GOOGLE_SA_JSON dan SHEET_ID belum diisi (Settings → Secrets and variables → Actions).');
  await X.meta(); // memastikan sheet Users ada
  const rows = await X.users(true);

  /* 1) password teks biasa → v1 hash (ditulis balik ke sheet) */
  const peringatan = [];
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i], pw = String(r[4] == null ? '' : r[4]);
    if (!X.norm(r[0]) || pw === '' || /^v1\$/.test(pw)) continue;
    if (pw.length < MIN_PASSWORD) { peringatan.push(`baris ${i + 2} (${r[0]}): password kurang dari ${MIN_PASSWORD} karakter, user dilewati`); r[4] = ''; continue; }
    r[4] = X.buatHash(pw);
    await X.tulisNilai('Users!E' + (i + 2), [[r[4]]]);
    console.log(`Password user "${r[0]}" dienkripsi di sheet.`);
  }

  /* 2) data dashboard (perhitungan sama persis dengan versi browser) */
  const gfetch = async (url, opt) => { const tk = await X.gToken(); return fetch(url + '&access_token=' + encodeURIComponent(tk), { ...(opt || {}), headers: { authorization: 'Bearer ' + tk } }); };
  const d = await DadSheet.muat(process.env.SHEET_ID, { fetch: gfetch });
  d.sumber = 'github'; d.dihitung = Date.now();

  /* 3) enkripsi: kunci data acak, dibungkus per user */
  const k = crypto.randomBytes(32), paket = { v: 1, dibuat: Date.now(), iter: ITER, u: {}, ...gcm(k, Buffer.from(JSON.stringify(d))) };
  const dipakai = new Set();
  for (const r of rows) {
    const u = X.norm(r[0]), p = String(r[4] || '').split('$');
    if (!u || !X.aktifV(r[3]) || p.length !== 3 || p[0] !== 'v1') continue;
    if (dipakai.has(u)) { peringatan.push(`username "${u}" dobel, hanya baris pertama dipakai`); continue; }
    dipakai.add(u);
    const s2 = crypto.createHash('sha256').update('dad-kdf|' + p[1]).digest().subarray(0, 16); // tetap selama password tidak berubah → sesi tidak putus tiap pembaruan data
    const ku = crypto.pbkdf2Sync(Buffer.from(p[2], 'utf8'), s2, ITER, 32, 'sha256');
    const w = gcm(ku, Buffer.from(JSON.stringify({ k: b64(k), n: X.teks(r[1], 80) || u })));
    paket.u[idUser(u)] = { s1: p[1], s2: b64(s2), iv: w.iv, wk: w.ct };
  }
  if (!dipakai.size) throw new Error('Belum ada user aktif di sheet Users (isi Username, Nama, Aktif = Y, dan Password).');

  /* 4) folder situs */
  fs.rmSync(KELUAR, { recursive: true, force: true });
  fs.mkdirSync(path.join(KELUAR, 'dashboard'), { recursive: true });
  fs.copyFileSync(path.join(ROOT, 'situs', 'dashboard', 'mapping-performance-se-main-dealer.html'), path.join(KELUAR, 'dashboard', 'mapping-performance-se-main-dealer.html'));
  fs.copyFileSync(path.join(ROOT, 'situs', 'index.html'), path.join(KELUAR, 'index.html'));
  fs.writeFileSync(path.join(KELUAR, 'dashboard', 'data.json'), JSON.stringify(paket));
  fs.writeFileSync(path.join(KELUAR, '.nojekyll'), '');
  fs.writeFileSync(path.join(KELUAR, 'robots.txt'), 'User-agent: *\nDisallow: /\n');

  peringatan.forEach(p => console.log('PERINGATAN: ' + p));
  console.log(`Selesai dalam ${Math.round((Date.now() - t0) / 1000)} detik: ${d.se.length} SE, kuartal ${d.q.join(', ')}, ${dipakai.size} user aktif.`);
})().catch(e => { console.error('GAGAL: ' + (e && e.message || e)); process.exit(1); });
