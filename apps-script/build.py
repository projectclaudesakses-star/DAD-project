"""Membuat apps-script/Index.html dari dashboard versi GitHub.
Jalankan ulang setiap kali dashboard/mapping-performance-se-main-dealer.html atau sheet-data.js diubah."""
import os,re
H=os.path.dirname(os.path.abspath(__file__))
html=open(os.path.join(H,'..','dashboard','mapping-performance-se-main-dealer.html'),encoding='utf-8').read()
js=open(os.path.join(H,'..','dashboard','sheet-data.js'),encoding='utf-8').read()
def rep(a,b):
    global html
    assert html.count(a)==1,a[:80]; html=html.replace(a,b)
# 1) sheet-data.js ditanam langsung (Apps Script tidak menyajikan file .js terpisah)
# sheet-data.js digabung ke blok script utama (satu blok saja) + penangkap galat sejak awal
js_aman=js.replace('</script','<\\/script')
import re as _re; html=_re.sub(r'<script src="sheet-data\.js(\?v=\d+)?"></script><script>',lambda m:'<script>\n'+js_aman+'\n',html,count=1)
rep('</head>','<script>window.__galatAwal=[];window.addEventListener("error",function(e){window.__galatAwal.push((e.message||"")+(e.lineno?" (baris "+e.lineno+")":""))});</script>\n</head>')
# 2) data cadangan tidak dipakai: sheet dibaca langsung oleh script pemilik
i=html.index('const DATA_CADANGAN=');j=html.index('\n',i)
html=html[:i]+'const DATA_CADANGAN=null; /* versi Apps Script: tidak ada data cadangan */'+html[j:]
# 3) pemuat data: google.script.run, bukan fetch ke Google Sheet publik
a=html.index('(async()=>{let d;');b=html.index('})();',a)+5
html=html[:a]+"""(function(){
 const tanda=(t,merah)=>{const el=$('sumber');if(el){el.textContent=t;el.classList.toggle('cad',!!merah)}};
 const gagal=x=>{const m=String(x&&x.message||x);SUMBER.pesan=m;tanda('Gagal memuat data [v5]: '+m,true);
   const g=$('galat');if(g){g.hidden=false;g.innerHTML='<p><b>Data spreadsheet gagal dimuat (versi halaman: v5).</b> Pesan: '+esc(m)+'</p><p>Cek: Deploy → Manage deployments → Edit → Version: New version; Execute as: Me; jalankan fungsi cekData di editor Apps Script lalu lihat Execution log.</p>'}};
 if(!window.DadSheet){gagal('kode perhitungan tidak termuat'+((window.__galatAwal||[]).length?': '+window.__galatAwal.join(' | '):''));return}
 if(!(window.google&&google.script&&google.script.run)){gagal('halaman ini harus dibuka dari link Web App Apps Script (/exec)');return}
 const panggil=(fn,...a)=>new Promise((ok,ng)=>{google.script.run.withSuccessHandler(t=>{try{const d=JSON.parse(t);if(d&&d.error)ng(new Error(d.error));else ok(d)}catch(x){ng(x)}}).withFailureHandler(e=>ng(e instanceof Error?e:new Error(String(e&&e.message||e||'tanpa pesan')))) [fn](...a)});
 (async()=>{try{
  tanda('Memuat pengaturan… [v5]');
  const info=await panggil('ambilInfo');
  const parts=[];for(const k of ['ahass','a27','area'])for(let i=0;i<info.baris[k];i+=info.bagian)parts.push([k,i]);
  let selesai=0;tanda(`Memuat data AHASS… 0/${parts.length}`);
  const hasil={ahass:[],a27:[],area:[]};
  for(let i=0;i<parts.length;i+=3){ /* maks. 3 panggilan bersamaan */
   const grup=await Promise.all(parts.slice(i,i+3).map(([k,m])=>panggil('ambilBaris',k,m,info.bagian).then(r=>{selesai++;tanda(`Memuat data AHASS… ${selesai}/${parts.length}`);return [k,r]})));
   grup.forEach(([k,r])=>hasil[k].push(...r))}
  const raw={...info,...hasil};delete raw.baris;delete raw.bagian;
  const d=DadSheet.bangun(raw);d.sumber='apps-script';
  if(!d.se.length)throw new Error('Tidak ada SE yang bisa dihitung (cek Rekap_SE kolom A, Data_AHASS dan Penugasan/AreaSE_Bulanan).');
  SUMBER.waktu=new Date().toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
  terapkan(d);jalankan(d)}catch(x){gagal(x)}})();
})();"""+html[b:]
rep("`Google Sheet · ${SUMBER.waktu}`","`Spreadsheet · ${SUMBER.waktu}`")
rep("else t.push(`<p>• Data langsung dari Google Sheet, dimuat","else t.push(`<p>• Data langsung dari spreadsheet (Apps Script), dimuat")
html=html.replace('"Sumber: Google Sheet \\"Data Penilaian TSSC SR\\" — ','"Sumber: spreadsheet \\"Data Penilaian TSSC SR\\" (dibaca oleh Apps Script) — ')
html=html.replace(' Data dibaca setiap kali dashboard dibuka.',' Data dibaca setiap kali dashboard dibuka; spreadsheet tidak perlu dibagikan publik.')
open(os.path.join(H,'Index.html'),'w',encoding='utf-8').write(html)
print('Index.html',len(html),'byte')
