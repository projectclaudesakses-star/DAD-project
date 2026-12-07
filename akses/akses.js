/* ===== Versi login (Vercel / Apps Script): login, pemuat data, pencatatan aktivitas, tab Pemakaian (admin) =====
   Transport: window.__RPC(fn,args) → Promise<teks JSON> (Vercel), atau google.script.run (Apps Script). */
(function(){
 const VERSI='v7';
 const tanda=(t,merah)=>{const el=$('sumber');if(el){el.textContent=t;el.classList.toggle('cad',!!merah)}};
 const gagal=x=>{const m=String(x&&x.message||x);SUMBER.pesan=m;tanda(`Gagal memuat data [${VERSI}]: `+m,true);
   const g=$('galat');if(g){g.hidden=false;g.innerHTML='<p><b>Data spreadsheet gagal dimuat (versi halaman: '+VERSI+').</b> Pesan: '+esc(m)+'</p>'+(window.__PETUNJUK||'<p>Cek: Deploy → Manage deployments → Edit → Version: New version; Execute as: Me; Who has access: Anyone. Di spreadsheet jalankan menu Dashboard → Cek data dashboard.</p>')}};
 const rpc=window.__RPC||((fn,a)=>new Promise((ok,ng)=>{google.script.run.withSuccessHandler(ok).withFailureHandler(e=>ng(e instanceof Error?e:new Error(String(e&&e.message||e||'tanpa pesan')))) [fn](...a)}));
 const run=(fn,...a)=>rpc(fn,a).then(t=>{const d=typeof t==='string'?JSON.parse(t):t;if(d&&d.error)throw new Error(d.error);return d});
 const simpan={get(){try{return localStorage.getItem('dad-token')}catch(x){return null}},set(t){try{localStorage.setItem('dad-token',t)}catch(x){}},hapus(){try{localStorage.removeItem('dad-token')}catch(x){}}};
 const alat=(()=>{const u=navigator.userAgent||'';return /iPad|Tablet/i.test(u)||(/Android/i.test(u)&&!/Mobile/i.test(u))?'Tablet':/Mobi|iPhone|Android/i.test(u)?'HP':'Laptop/PC'})();
 const habis=e=>/SESI_HABIS/.test(String(e&&e.message||e));
 let AK=null,dataSiap=false,dihapus=false;

 /* ---------- login ---------- */
 function tampilLogin(pesan){
  $('login').hidden=false;document.body.classList.add('terkunci');
  $('lg-form').hidden=dihapus;$('lg-keluar').hidden=!dihapus;
  $('lg-err').textContent=pesan||'';$('lg-btn').disabled=false;$('lg-btn').textContent='Masuk';
  if(!dihapus)setTimeout(()=>{try{($('lg-u').value?$('lg-p'):$('lg-u')).focus()}catch(x){}},60)}
 function tutupLogin(){$('login').hidden=true;document.body.classList.remove('terkunci');$('lg-p').value=''}
 function pasangAkun(){
  $('akun').hidden=false;$('akun-n').textContent=AK.nama+(AK.peran==='admin'?' (admin)':'');
  $('nav-pakai').hidden=AK.peran!=='admin';
  if(AK.url){$('lg-lagi').href=AK.url}}
 $('lg-lihat').addEventListener('click',()=>{const p=$('lg-p');p.type=p.type==='password'?'text':'password';$('lg-lihat').textContent=p.type==='password'?'Lihat':'Sembunyikan'});
 $('lg-form').addEventListener('submit',async e=>{
  e.preventDefault();const u=$('lg-u').value.trim(),p=$('lg-p').value;
  if(!u||!p){$('lg-err').textContent='Isi username dan password.';return}
  $('lg-btn').disabled=true;$('lg-btn').textContent='Memeriksa…';$('lg-err').textContent='';
  try{const r=await run('masuk',u,p,alat);AK=r;simpan.set(r.token);tutupLogin();lanjut()}
  catch(x){$('lg-err').textContent=String(x.message||x);$('lg-btn').disabled=false;$('lg-btn').textContent='Masuk';$('lg-p').select()}});
 $('lg-lagi').addEventListener('click',e=>{if($('lg-lagi').getAttribute('href')==='#'){e.preventDefault();location.reload()}});
 $('keluar').addEventListener('click',async()=>{
  const t=AK&&AK.token;kirim();AK=null;simpan.hapus();
  /* hapus data dari halaman supaya tidak terbaca setelah keluar */
  dihapus=true;try{D=null}catch(x){}document.querySelectorAll('section.tab').forEach(s=>{s.innerHTML=''});
  $('akun').hidden=true;$('nav-pakai').hidden=true;tanda('Sudah keluar');tampilLogin('');
  if(t){try{await run('keluar',t,alat)}catch(x){}}});

 /* ---------- data ---------- */
 async function muatData(){
  tanda(`Memuat data… [${VERSI}]`);
  const d=await run('ambilData',AK.token,false);
  SUMBER.waktu=new Date(d.dihitung||Date.now()).toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  terapkan(d);jalankan(d);dataSiap=true;catat('buka tab',NAMA_TAB[S.tab]||S.tab)}
 async function lanjut(){
  pasangAkun();
  if(dataSiap){render();return}
  try{await muatData()}catch(x){if(habis(x)){AK=null;simpan.hapus();tampilLogin('Sesi berakhir, silakan masuk lagi.')}else gagal(x)}}

 /* ---------- pencatatan aktivitas ---------- */
 const NAMA_TAB={ringkasan:'Executive Summary',mapping:'Mapping SE',ranking:'Ranking SE Nasional',rankreg:'Ranking per Region',profil:'Profil SE',aturan:'Data & Bobot',pemakaian:'Pemakaian'};
 const antre=[];let gerak=Date.now();
 function catat(akt,detail){if(!AK)return;antre.push([Date.now(),akt,String(detail||'').slice(0,200)]);if(antre.length>=20)kirim()}
 function kirim(){if(!AK||!antre.length)return;const b=antre.splice(0,60);
  run('catat',AK.token,b,alat).catch(e=>{if(habis(e)&&AK){AK=null;simpan.hapus();tampilLogin('Sesi berakhir, silakan masuk lagi.')}})}
 setInterval(kirim,10000);window.addEventListener('pagehide',kirim);
 document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')kirim()});
 ['pointerdown','keydown','scroll','touchstart'].forEach(ev=>document.addEventListener(ev,()=>{gerak=Date.now()},{passive:true,capture:true}));
 setInterval(()=>{if(document.visibilityState==='visible'&&Date.now()-gerak<10*60000)catat('aktif','')},10*60000);
 const seDipilih=()=>{const o=$('es-se');return o&&o.selectedOptions&&o.selectedOptions[0]?o.selectedOptions[0].text:''};
 document.addEventListener('click',e=>{if(!dataSiap)return;
  const a=e.target.closest('a[data-tab]');if(a)catat('buka tab',NAMA_TAB[a.dataset.tab]||a.dataset.tab);
  if(e.target.closest('[data-es]'))setTimeout(()=>catat('lihat SE',seDipilih()),80)},true);
 const tunda={};const LABEL={'f-reg':'Region','f-md':'Main Dealer','f-q':'Kuartal','f-th':'Batas bawah','es-se':'SE'};
 document.addEventListener('change',e=>{const id=e.target&&e.target.id;if(!dataSiap||!LABEL[id])return;
  clearTimeout(tunda[id]);tunda[id]=setTimeout(()=>{const o=e.target.selectedOptions&&e.target.selectedOptions[0];const v=o?o.text:e.target.value;
   if(id==='es-se')catat('lihat SE',v);else catat('filter',LABEL[id]+': '+v)},1500)},true);

 /* ---------- tab Pemakaian (admin) ---------- */
 const PK={hari:30,d:null,muat:false,err:'',waktu:''};
 const TGL=t=>new Date(t).toLocaleString('id-ID',{day:'numeric',month:'short',year:'2-digit',hour:'2-digit',minute:'2-digit'});
 const durasi=ms=>{const m=Math.round(ms/60000);return m<60?m+' mnt':Math.floor(m/60)+' j '+(m%60)+' mnt'};
 const hariKey=t=>{const d=new Date(t);return d.getFullYear()*10000+(d.getMonth()+1)*100+d.getDate()};
 function muatPakai(){PK.muat=true;PK.err='';
  run('ambilPemakaian',AK.token,365).then(d=>{PK.d=d;PK.waktu=new Date().toLocaleTimeString('id-ID',{hour:'2-digit',minute:'2-digit'})})
   .catch(e=>{PK.err=String(e.message||e);if(habis(e)){AK=null;simpan.hapus();tampilLogin('Sesi berakhir, silakan masuk lagi.')}})
   .finally(()=>{PK.muat=false;if(S.tab==='pemakaian')vPakai()})}
 function grafik(buk){ /* buk: [{l,login,user}] — batang = jumlah login, garis = user unik */
  const W=760,H=230,pl=34,pr=10,pt=14,pb=34,n=buk.length,mx=Math.max(1,...buk.map(b=>Math.max(b.login,b.user)));
  const sx=i=>pl+(W-pl-pr)*(i+.5)/n,bw=Math.max(3,Math.min(34,(W-pl-pr)/n*.62)),sy=v=>pt+(H-pt-pb)*(1-v/mx);
  const tk=[0,Math.round(mx/2),mx].filter((v,i,a)=>a.indexOf(v)===i);
  const lw=Math.ceil(n/12);
  let g=tk.map(v=>`<line x1="${pl}" x2="${W-pr}" y1="${sy(v)}" y2="${sy(v)}" stroke="var(--line)"/><text x="${pl-6}" y="${sy(v)+4}" text-anchor="end" font-size="11" fill="var(--muted)">${v}</text>`).join('');
  g+=buk.map((b,i)=>`<rect x="${sx(i)-bw/2}" y="${sy(b.login)}" width="${bw}" height="${Math.max(0,H-pb-sy(b.login))}" rx="2" fill="var(--brand)"><title>${esc(b.l)}: ${b.login} login, ${b.user} user</title></rect>`+(i%lw===0?`<text x="${sx(i)}" y="${H-pb+15}" text-anchor="middle" font-size="11" fill="var(--muted)">${esc(b.s||b.l)}</text>`:'')).join('');
  g+=`<polyline fill="none" stroke="var(--s2)" stroke-width="2" points="${buk.map((b,i)=>sx(i)+','+sy(b.user)).join(' ')}"/>`+buk.map((b,i)=>`<circle cx="${sx(i)}" cy="${sy(b.user)}" r="3" fill="var(--s2)"><title>${esc(b.l)}: ${b.user} user</title></circle>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="pk-svg" role="img" aria-label="Tren login dan user aktif">${g}</svg>
   <div class="pk-leg"><span><i style="background:var(--brand)"></i>Jumlah login</span><span><i class="ln" style="background:var(--s2)"></i>User unik yang aktif</span></div>`}
 function batang(rows,maks){return rows.map(([l,v,ket])=>`<div class="pk-bar"><span class="na" title="${esc(l)}">${esc(l)}</span><span class="tr"><i style="width:${maks?Math.max(2,100*v/maks):0}%"></i></span><span class="v">${v}${ket?` <small>${esc(ket)}</small>`:''}</span></div>`).join('')}
 function vPakai(){
  const el=$('pk');if(!el)return;
  if(!AK||AK.peran!=='admin'){el.innerHTML='<p class="sub">Tab ini khusus admin.</p>';return}
  if(!PK.d){if(!PK.muat)muatPakai();el.innerHTML=PK.err?`<div class="banner"><p>Gagal memuat catatan pemakaian: ${esc(PK.err)}</p></div>`:'<p class="sub">Memuat catatan pemakaian…</p>';return}
  const now=PK.d.sekarang||Date.now(),dari=now-PK.hari*864e5;
  const L=PK.d.log.filter(r=>r[0]>=dari),U=PK.d.users;
  const login=L.filter(r=>r[3]==='login'),gagalL=L.filter(r=>r[3]==='login gagal'||r[3]==='login diblokir');
  const nyata=L.filter(r=>r[6]); /* aktivitas user yang berhasil login */
  /* sesi */
  const SS={};nyata.forEach(r=>{const s=SS[r[6]]||(SS[r[6]]={u:r[1],a:r[0],b:r[0],alat:r[5]});s.a=Math.min(s.a,r[0]);s.b=Math.max(s.b,r[0])});
  const sesi=Object.values(SS),durS=s=>Math.max(60000,s.b-s.a+60000);
  const totDur=sesi.reduce((t,s)=>t+durS(s),0);
  const uAktif=new Set(nyata.map(r=>r[1].toLowerCase()));
  const terdaftar=U.filter(u=>u[3]);
  /* tren */
  const buk=[];const satuan=PK.hari<=31?'hari':PK.hari<=120?'minggu':'bulan';
  const awalHari=t=>{const d=new Date(t);d.setHours(0,0,0,0);return d};
  if(satuan==='hari'){for(let i=PK.hari-1;i>=0;i--){const d=awalHari(now-i*864e5);buk.push({a:+d,b:+d+864e5,l:d.toLocaleDateString('id-ID',{day:'numeric',month:'short'}),s:d.getDate()+''})}}
  else if(satuan==='minggu'){let d=awalHari(now);d.setDate(d.getDate()-((d.getDay()+6)%7));const w=[];while(+d>dari-7*864e5){w.unshift(+d);d=new Date(+d-7*864e5)}
   w.forEach(a=>{const x=new Date(a);buk.push({a,b:a+7*864e5,l:'Minggu '+x.toLocaleDateString('id-ID',{day:'numeric',month:'short'}),s:x.toLocaleDateString('id-ID',{day:'numeric',month:'short'})})})}
  else{const d=new Date(now);d.setDate(1);d.setHours(0,0,0,0);for(let i=11;i>=0;i--){const a=new Date(d.getFullYear(),d.getMonth()-i,1),b=new Date(d.getFullYear(),d.getMonth()-i+1,1);buk.push({a:+a,b:+b,l:a.toLocaleDateString('id-ID',{month:'long',year:'numeric'}),s:a.toLocaleDateString('id-ID',{month:'short'})})}}
  buk.forEach(b=>{const r=nyata.filter(x=>x[0]>=b.a&&x[0]<b.b);b.login=r.filter(x=>x[3]==='login').length;b.user=new Set(r.map(x=>x[1].toLowerCase())).size});
  /* per user */
  const per={};U.forEach(u=>{per[u[0].toLowerCase()]={u:u[0],n:u[1],p:u[2],akt:u[3],last:u[4],login:0,hari:new Set(),dur:0,tab:{}}});
  nyata.forEach(r=>{const k=r[1].toLowerCase();const o=per[k]||(per[k]={u:r[1],n:r[2],p:'-',akt:0,last:null,login:0,hari:new Set(),dur:0,tab:{}});
   if(r[3]==='login'){o.login++;o.last=Math.max(o.last||0,r[0])}o.hari.add(hariKey(r[0]));if(r[3]==='buka tab')o.tab[r[4]]=(o.tab[r[4]]||0)+1});
  sesi.forEach(s=>{const o=per[s.u.toLowerCase()];if(o)o.dur+=durS(s)});
  const daftar=Object.values(per).sort((a,b)=>b.login-a.login||b.dur-a.dur||(b.last||0)-(a.last||0));
  const favorit=o=>{const e=Object.entries(o.tab).sort((a,b)=>b[1]-a[1])[0];return e?e[0]:'–'};
  /* tab & SE */
  const hitung=(arr,f)=>{const m={};arr.forEach(r=>{const k=f(r);if(k)m[k]=(m[k]||0)+1});return Object.entries(m).sort((a,b)=>b[1]-a[1])};
  const tabs=hitung(nyata.filter(r=>r[3]==='buka tab'),r=>r[4]);
  const seLihat=hitung(nyata.filter(r=>r[3]==='lihat SE'),r=>r[4]).slice(0,10);
  const flt=hitung(nyata.filter(r=>r[3]==='filter'),r=>r[4].split(':')[0]);
  const jam=new Array(24).fill(0);nyata.forEach(r=>{if(r[3]!=='aktif')jam[new Date(r[0]).getHours()]++});
  const HARI=['Min','Sen','Sel','Rab','Kam','Jum','Sab'],hr=new Array(7).fill(0);login.forEach(r=>{hr[new Date(r[0]).getDay()]++});
  const alatS=hitung(sesi,s=>s.alat);
  const mxJ=Math.max(1,...jam);
  const pil=[[7,'7 hari'],[30,'30 hari'],[90,'90 hari'],[365,'12 bulan']].map(([v,t])=>`<button type="button" data-pk-hari="${v}" class="${PK.hari===v?'on':''}">${t}</button>`).join('');
  el.innerHTML=`<div class="pk-top"><div><h2>Pemakaian dashboard</h2><p class="sub">Dicatat dari setiap login. Waktu sesuai jam perangkat Anda. Diperbarui ${esc(PK.waktu)}.</p></div>
   <div class="pk-pil" role="group" aria-label="Periode">${pil}<button type="button" data-pk-ulang>Muat ulang</button>${window.__KELOLA?'<button type="button" data-pk-data title="Hitung ulang dashboard dari Google Sheet sekarang">Perbarui data dashboard</button>':''}</div></div>
  <div class="tiles">${tile('User aktif',uAktif.size,`dari ${terdaftar.length} user terdaftar aktif`)}${tile('Jumlah login',login.length,`${PK.hari} hari terakhir`)}${tile('Rata-rata lama sesi',sesi.length?durasi(totDur/sesi.length):'–',`${sesi.length} sesi`)}${tile('Login gagal',gagalL.length,gagalL.length?'lihat rincian di bawah':'tidak ada')}</div>
  <div class="panel pk-sec"><h2>Tren per ${satuan}</h2>${buk.some(b=>b.login||b.user)?grafik(buk):'<p class="sub">Belum ada aktivitas pada periode ini.</p>'}</div>
  <div class="panel pk-sec"><h2>Aktivitas per user</h2><p class="sub">Lama pemakaian = dari login sampai aktivitas terakhir di sesi itu (perkiraan).</p><div class="box"><table><thead><tr><th>Nama</th><th>Username</th><th>Peran</th><th class="pk-n">Login</th><th class="pk-n">Hari aktif</th><th class="pk-n">Total lama</th><th>Tab paling sering</th><th>Login terakhir</th></tr></thead><tbody>
   ${daftar.map(o=>`<tr${o.akt?'':' class="pk-non"'}><td>${esc(o.n||o.u)}${o.akt?'':' <small>(nonaktif)</small>'}</td><td>${esc(o.u)}</td><td>${esc(o.p)}</td><td class="pk-n">${o.login}</td><td class="pk-n">${o.hari.size}</td><td class="pk-n">${o.dur?durasi(o.dur):'–'}</td><td>${esc(favorit(o))}</td><td>${o.last?esc(TGL(o.last)):'<span class="pk-belum">Belum pernah login</span>'}</td></tr>`).join('')}
  </tbody></table></div></div>
  <div class="pk-grid">
   <div class="panel pk-sec"><h2>Tab yang dibuka</h2>${tabs.length?batang(tabs.map(([k,v])=>[k,v]),tabs[0][1]):'<p class="sub">Belum ada.</p>'}</div>
   <div class="panel pk-sec"><h2>SE yang paling sering dilihat</h2>${seLihat.length?batang(seLihat,seLihat[0][1]):'<p class="sub">Belum ada.</p>'}</div>
   <div class="panel pk-sec"><h2>Filter yang dipakai</h2>${flt.length?batang(flt,flt[0][1]):'<p class="sub">Belum ada.</p>'}</div>
   <div class="panel pk-sec"><h2>Perangkat (per sesi)</h2>${alatS.length?batang(alatS.map(([k,v])=>[k,v,Math.round(100*v/sesi.length)+'%']),alatS[0][1]):'<p class="sub">Belum ada.</p>'}</div>
   <div class="panel pk-sec"><h2>Jam tersibuk</h2><div class="pk-jam">${jam.map((v,h)=>`<span title="Pukul ${h}.00–${h}.59: ${v} aktivitas"><i style="height:${v?Math.max(4,100*v/mxJ):0}%"></i><b>${h%3===0?h:''}</b></span>`).join('')}</div></div>
   <div class="panel pk-sec"><h2>Login per hari</h2>${batang(HARI.map((h,i)=>[h,hr[i]]).slice(1).concat([[HARI[0],hr[0]]]),Math.max(...hr))}</div>
  </div>
  <div class="panel pk-sec"><h2>Login gagal</h2>${gagalL.length?`<div class="box"><table><thead><tr><th>Waktu</th><th>Username dicoba</th><th>Keterangan</th><th>Perangkat</th></tr></thead><tbody>${gagalL.slice(-30).reverse().map(r=>`<tr><td>${esc(TGL(r[0]))}</td><td>${esc(r[1])}</td><td>${esc(r[4])}</td><td>${esc(r[5])}</td></tr>`).join('')}</tbody></table></div><p class="sub">Menampilkan maksimal 30 terakhir. Banyak percobaan pada username yang sama bisa berarti ada yang mencoba menebak password.</p>`:'<p class="sub">Tidak ada login gagal pada periode ini.</p>'}</div>${window.__KELOLA?kelolaHtml(U):''}`}
 function kelolaHtml(U){
  return `<div class="panel pk-sec" id="pk-kelola"><h2>Kelola user</h2><p class="sub">Tambah user, reset password, ubah peran, atau nonaktifkan. Perubahan berlaku paling lambat 1 menit. Sampaikan password ke user secara pribadi.</p>
   <form id="pk-baru" class="pk-form" autocomplete="off"><input name="u" placeholder="username (mis. budi.s)" required><input name="n" placeholder="Nama lengkap" required><select name="p"><option value="user">user</option><option value="admin">admin</option></select><input name="pw" type="text" placeholder="Password (min. 8 karakter)" required><button type="submit">Tambah user</button></form>
   <p id="pk-kmsg" class="pk-kmsg" role="status"></p>
   <div class="box"><table><thead><tr><th>Nama</th><th>Username</th><th>Peran</th><th>Status</th><th>Aksi</th></tr></thead><tbody>
   ${U.map(u=>`<tr${u[3]?'':' class="pk-non"'}><td>${esc(u[1])}</td><td>${esc(u[0])}</td><td>${esc(u[2])}</td><td>${u[3]?'Aktif':'Nonaktif'}</td><td class="pk-aksi"><button type="button" data-ku="${esc(u[0])}" data-aksi="reset">Reset password</button><button type="button" data-ku="${esc(u[0])}" data-aksi="peran" data-nilai="${u[2]==='admin'?'user':'admin'}">Jadikan ${u[2]==='admin'?'user':'admin'}</button><button type="button" data-ku="${esc(u[0])}" data-aksi="aktif" data-nilai="${u[3]?0:1}">${u[3]?'Nonaktifkan':'Aktifkan'}</button></td></tr>`).join('')}
   </tbody></table></div></div>`}
 const pesanK=(t,ok)=>{const m=$('pk-kmsg');if(m){m.textContent=t;m.classList.toggle('ok',!!ok)}};
 async function simpanU(o,ket){try{await run('simpanUser',AK.token,o);PK.d=null;vPakai();setTimeout(()=>pesanK(ket,true),900)}catch(x){pesanK('Gagal: '+(x.message||x))}}
 document.addEventListener('submit',e=>{if(e.target.id!=='pk-baru')return;e.preventDefault();const f=e.target;
  simpanU({username:f.u.value.trim(),nama:f.n.value.trim(),peran:f.p.value,password:f.pw.value,aktif:1,baru:1},`User "${f.u.value.trim()}" dibuat.`)});
 document.addEventListener('click',async e=>{
  const k=e.target.closest('[data-aksi]');
  if(k){const u=k.dataset.ku,a=k.dataset.aksi;
   if(a==='reset'){const pw=prompt(`Password baru untuk "${u}" (minimal 8 karakter):`);if(pw==null)return;simpanU({username:u,password:pw},`Password "${u}" direset.`)}
   else if(a==='peran')simpanU({username:u,peran:k.dataset.nilai},`Peran "${u}" diubah.`);
   else if(a==='aktif'){if(k.dataset.nilai==='0'&&!confirm(`Nonaktifkan "${u}"? User ini tidak bisa login lagi.`))return;simpanU({username:u,aktif:+k.dataset.nilai},`Status "${u}" diubah.`)}
   return}
  const b=e.target.closest('[data-pk-data]');
  if(b){b.disabled=true;b.textContent='Menghitung ulang…';try{await run('ambilData',AK.token,true);location.reload()}catch(x){b.disabled=false;b.textContent='Perbarui data dashboard';alert('Gagal: '+(x.message||x))}}});
 VIEW.pemakaian=vPakai;
 document.addEventListener('click',e=>{const a=e.target.closest('a[data-tab]');if(a){const b=document.querySelector('header .bar');if(b)b.hidden=a.dataset.tab==='pemakaian'}},true);
 document.addEventListener('click',e=>{const b=e.target.closest('[data-pk-hari]');if(b){PK.hari=+b.dataset.pkHari;vPakai();return}
  if(e.target.closest('[data-pk-ulang]')){PK.d=null;vPakai()}});

 /* ---------- mulai ---------- */
 (async()=>{
  if((window.__galatAwal||[]).length){gagal('kode halaman error: '+window.__galatAwal.join(' | '));return}
  if(!window.__RPC&&!(window.google&&google.script&&google.script.run)){gagal('halaman ini harus dibuka dari link Web App Apps Script (/exec)');return}
  const t=simpan.get();
  if(t){tanda('Memeriksa sesi…');try{const r=await run('cekSesi',t);AK={...r,token:t};lanjut();return}catch(x){simpan.hapus()}}
  tanda('Silakan masuk');tampilLogin('')})();
})();
