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
rep('<script src="sheet-data.js"></script>','<script>\n'+js+'\n</script>')
# 2) data cadangan tidak dipakai: sheet dibaca langsung oleh script pemilik
i=html.index('const DATA_CADANGAN=');j=html.index('\n',i)
html=html[:i]+'const DATA_CADANGAN=null; /* versi Apps Script: tidak ada data cadangan */'+html[j:]
# 3) pemuat data: google.script.run, bukan fetch ke Google Sheet publik
a=html.index('(async()=>{let d;');b=html.index('})();',a)+5
html=html[:a]+"""(function(){
 const gagal=x=>{SUMBER.pesan=String(x&&x.message||x);const el=$('sumber');if(el){el.textContent='Gagal memuat data';el.classList.add('cad')}galat(new Error('Data spreadsheet gagal dimuat: '+SUMBER.pesan))};
 if(!(window.google&&google.script&&google.script.run)){gagal('halaman ini harus dibuka dari link Web App Apps Script');return}
 google.script.run.withSuccessHandler(t=>{try{const d=DadSheet.bangun(JSON.parse(t));d.sumber='apps-script';
   SUMBER.waktu=new Date().toLocaleString('id-ID',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});terapkan(d);jalankan(d)}catch(x){gagal(x)}})
  .withFailureHandler(gagal).ambilData();
})();"""+html[b:]
rep("`Google Sheet · ${SUMBER.waktu}`","`Spreadsheet · ${SUMBER.waktu}`")
rep("else t.push(`<p>• Data langsung dari Google Sheet, dimuat","else t.push(`<p>• Data langsung dari spreadsheet (Apps Script), dimuat")
html=html.replace('"Sumber: Google Sheet \\"Data Penilaian TSSC SR\\" — ','"Sumber: spreadsheet \\"Data Penilaian TSSC SR\\" (dibaca oleh Apps Script) — ')
html=html.replace(' Data dibaca setiap kali dashboard dibuka.',' Data dibaca setiap kali dashboard dibuka; spreadsheet tidak perlu dibagikan publik.')
open(os.path.join(H,'Index.html'),'w',encoding='utf-8').write(html)
print('Index.html',len(html),'byte')
