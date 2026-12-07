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
# 3) pemuat data + login + pencatatan: google.script.run (tambahan/akses.*), bukan fetch ke Google Sheet publik
T=os.path.join(H,'tambahan')
baca=lambda f:open(os.path.join(T,f),encoding='utf-8').read()
a=html.index('(async()=>{let d;');b=html.index('})();',a)+5
html=html[:a]+baca('akses.js').replace('</script','<\\/script')+html[b:]
rep('</style>',baca('akses.css')+'</style>')
rep('<span class="hdr-r">','<span class="hdr-r"><span id="akun" class="akun" hidden><span id="akun-n"></span><button type="button" id="keluar">Keluar</button></span>')
rep('<a data-tab="profil">Profil SE</a>','<a data-tab="profil">Profil SE</a><a data-tab="pemakaian" id="nav-pakai" hidden>Pemakaian</a>')
rep(' <section class="tab" id="t-aturan">',' <section class="tab" id="t-pemakaian"><div id="pk"></div></section>\n <section class="tab" id="t-aturan">')
rep('<body>\n','<body>\n'+baca('akses.html'))
rep("`Google Sheet · ${SUMBER.waktu}`","`Spreadsheet · ${SUMBER.waktu}`")
rep("else t.push(`<p>• Data langsung dari Google Sheet, dimuat","else t.push(`<p>• Data langsung dari spreadsheet (Apps Script), dimuat")
html=html.replace('"Sumber: Google Sheet \\"Data Penilaian TSSC SR\\" — ','"Sumber: spreadsheet \\"Data Penilaian TSSC SR\\" (dibaca oleh Apps Script) — ')
html=html.replace(' Data dibaca setiap kali dashboard dibuka.',' Data dibaca setiap kali dashboard dibuka; spreadsheet tidak perlu dibagikan publik.')
open(os.path.join(H,'Index.html'),'w',encoding='utf-8').write(html)
print('Index.html',len(html),'byte')
