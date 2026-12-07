/* ===== Versi GitHub Pages: login per user + data terenkripsi (data.json dibuat robot GitHub Actions) =====
   data.json = { v, dibuat, iter, u:{ id:{ s1, s2, iv, wk } }, iv, ct }
   - id  = SHA-256("dad-user|" + username) (username tidak tersimpan terbuka)
   - kunci user = PBKDF2-SHA256(hash password v1, s2, iter) → AES-256-GCM, membuka wk → { k, n } (kunci data + nama)
   - data dashboard = AES-256-GCM(k) atas JSON hasil perhitungan */
(function(){
 const tanda=(t,merah)=>{const el=$('sumber');if(el){el.textContent=t;el.classList.toggle('cad',!!merah)}};
 const gagal=x=>{const m=String(x&&x.message||x);tanda('Gagal memuat data: '+m,true);const g=$('galat');if(g){g.hidden=false;g.innerHTML='<p><b>Data gagal dimuat.</b> '+esc(m)+'</p>'}};
 const te=new TextEncoder(),td=new TextDecoder();
 const b64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 const keB64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
 const sha=async b=>new Uint8Array(await crypto.subtle.digest('SHA-256',b));
 const hex=b=>[...b].map(x=>x.toString(16).padStart(2,'0')).join('');
 const norm=u=>String(u||'').replace(/[\r\n\t]+/g,' ').trim().slice(0,100).toLowerCase();
 const idUser=async u=>hex(await sha(te.encode('dad-user|'+norm(u)))).slice(0,32);
 async function hashV1(pw,salt){ /* sama dengan server: sha256(salt|pw), lalu 300× sha256(d + salt) */
  let d=await sha(te.encode(salt+'|'+pw));const sb=te.encode(salt);
  for(let i=0;i<300;i++){const c=new Uint8Array(d.length+sb.length);c.set(d);c.set(sb,d.length);d=await sha(c)}
  return keB64(d)}
 const aes=(raw,pakai)=>crypto.subtle.importKey('raw',raw,'AES-GCM',true,pakai);
 const buka=async(key,iv,ct)=>new Uint8Array(await crypto.subtle.decrypt({name:'AES-GCM',iv:b64(iv)},key,b64(ct)));
 const SIMPAN='dad-sesi';
 const sesi={get(){try{const o=JSON.parse(sessionStorage.getItem(SIMPAN)||'null');return o&&o.e>Date.now()?o:null}catch(x){return null}},
  set(o){try{sessionStorage.setItem(SIMPAN,JSON.stringify({...o,e:Date.now()+12*3600e3}))}catch(x){}},hapus(){try{sessionStorage.removeItem(SIMPAN)}catch(x){}}};
 let PAKET=null,dihapus=false;
 async function paket(){
  if(PAKET)return PAKET;
  tanda('Memuat…');
  const r=await fetch('data.json?t='+Date.now(),{cache:'no-store'});
  if(!r.ok)throw new Error('data.json tidak ditemukan ('+r.status+'). Jalankan workflow "Perbarui dashboard" di tab Actions GitHub.');
  return PAKET=await r.json()}
 /* buka data memakai kunci user (raw base64) → objek data */
 async function bukaData(P,id,kunciUser){
  const e=P.u[id];if(!e)return null;
  let isi;try{isi=JSON.parse(td.decode(await buka(await aes(b64(kunciUser),['decrypt']),e.iv,e.wk)))}catch(x){return null}
  const d=JSON.parse(td.decode(await buka(await aes(b64(isi.k),['decrypt']),P.iv,P.ct)));
  return {d,nama:isi.n}}
 async function masuk(u,pw){
  const P=await paket(),id=await idUser(u),e=P.u[id];
  if(!e||!pw)return null;
  const v1=await hashV1(pw,e.s1);
  const bahan=await crypto.subtle.importKey('raw',te.encode(v1),'PBKDF2',false,['deriveBits']);
  const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:b64(e.s2),iterations:P.iter},bahan,256);
  const ku=keB64(bits),h=await bukaData(P,id,ku);
  if(!h)return null;
  sesi.set({id,k:ku,n:h.nama});return h}
 function tampilkan(h){
  $('login').hidden=true;document.body.classList.remove('terkunci');$('lg-p').value='';
  $('akun').hidden=false;$('akun-n').textContent=h.nama;
  const d=h.d;SUMBER.waktu=new Date(d.dihitung||PAKET.dibuat).toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  terapkan(d);jalankan(d)}
 function tampilLogin(pesan){
  $('login').hidden=false;document.body.classList.add('terkunci');
  $('lg-form').hidden=dihapus;$('lg-keluar').hidden=!dihapus;
  $('lg-err').textContent=pesan||'';$('lg-btn').disabled=false;$('lg-btn').textContent='Masuk';
  if(!dihapus)setTimeout(()=>{try{($('lg-u').value?$('lg-p'):$('lg-u')).focus()}catch(x){}},60)}
 $('lg-lihat').addEventListener('click',()=>{const p=$('lg-p');p.type=p.type==='password'?'text':'password';$('lg-lihat').textContent=p.type==='password'?'Lihat':'Sembunyikan'});
 $('lg-form').addEventListener('submit',async e=>{
  e.preventDefault();const u=$('lg-u').value.trim(),p=$('lg-p').value;
  if(!u||!p){$('lg-err').textContent='Isi username dan password.';return}
  $('lg-btn').disabled=true;$('lg-btn').textContent='Memeriksa…';$('lg-err').textContent='';
  try{const h=await masuk(u,p);if(!h){tampilLogin('Username atau password salah.');$('lg-p').select();return}tampilkan(h)}
  catch(x){tampilLogin(String(x.message||x))}});
 $('lg-lagi').href=location.pathname;
 $('keluar').addEventListener('click',()=>{
  sesi.hapus();dihapus=true;try{D=null}catch(x){}PAKET=null;
  document.querySelectorAll('section.tab').forEach(s=>{s.innerHTML=''});
  $('akun').hidden=true;tanda('Sudah keluar');tampilLogin('')});
 (async()=>{
  if(!(window.crypto&&crypto.subtle)){gagal('browser tidak mendukung enkripsi (buka lewat https dengan browser terbaru)');return}
  const s=sesi.get();
  if(s){try{const P=await paket(),h=await bukaData(P,s.id,s.k);if(h){h.nama=s.n||h.nama;tampilkan(h);return}}catch(x){}sesi.hapus()}
  try{await paket();tanda('Silakan masuk')}catch(x){gagal(x);return}
  tampilLogin('')})();
})();
