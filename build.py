"""Membuat versi login dari dashboard/mapping-performance-se-main-dealer.html:
  situs/                       → GitHub Pages (data terenkripsi dibuat robot: tools/bangun-situs.js, .github/workflows)
  public/index.html            → Vercel (server: api/rpc.js)
  apps-script/Index.html, Code.gs → Google Apps Script (server: apps-script/tambahan/server.gs)
Jalankan ulang setiap kali dashboard/*.html, dashboard/sheet-data.js atau akses/* diubah:  python3 build.py"""
import os,re
H=os.path.dirname(os.path.abspath(__file__))
baca=lambda *p:open(os.path.join(H,*p),encoding='utf-8').read()
def tulis(isi,*p):
    f=os.path.join(H,*p);os.makedirs(os.path.dirname(f),exist_ok=True);open(f,'w',encoding='utf-8').write(isi);print(os.path.join(*p),len(isi),'byte')
ASLI=baca('dashboard','mapping-performance-se-main-dealer.html');JS=baca('dashboard','sheet-data.js')

def halaman(target):
    html=ASLI
    def rep(a,b):
        nonlocal html
        assert html.count(a)==1,a[:80]; html=html.replace(a,b)
    # 1) perhitungan (sheet-data.js) dijalankan di server, tidak dikirim ke browser
    html,n=re.subn(r'<script src="sheet-data\.js(\?v=\d+)?"></script><script>','<script>\n',html,count=1);assert n==1
    rep('</head>','<script>window.__galatAwal=[];window.addEventListener("error",function(e){window.__galatAwal.push((e.message||"")+(e.lineno?" (baris "+e.lineno+")":""))});</script>\n</head>')
    # 2) tanpa data cadangan: data hanya dikirim server setelah login
    i=html.index('const DATA_CADANGAN=');j=html.index('\n',i)
    html=html[:i]+'const DATA_CADANGAN=null; /* versi login: tidak ada data di halaman */'+html[j:]
    # 3) login + pemuat data + pencatatan (akses/*)
    a=html.index('(async()=>{let d;');b=html.index('})();',a)+5
    html=html[:a]+baca('akses','statik.js' if target=='statik' else 'akses.js').replace('</script','<\\/script')+html[b:]
    rep('</style>',baca('akses','akses.css')+'</style>')
    rep('<span class="hdr-r">','<span class="hdr-r"><span id="akun" class="akun" hidden><span id="akun-n"></span><button type="button" id="keluar">Keluar</button></span>')
    if target!='statik':
        rep('<a data-tab="profil">Profil SE</a>','<a data-tab="profil">Profil SE</a><a data-tab="pemakaian" id="nav-pakai" hidden>Pemakaian</a>')
        rep(' <section class="tab" id="t-aturan">',' <section class="tab" id="t-pemakaian"><div id="pk"></div></section>\n <section class="tab" id="t-aturan">')
    login=baca('akses','akses.html')
    if target=='statik': login=login.replace('<p class="lg-note">Penggunaan dashboard dicatat untuk keperluan internal.</p>','<p class="lg-note">Data terenkripsi; hanya bisa dibuka dengan akun yang terdaftar.</p>')
    rep('<body>\n','<body>\n'+login)
    rep("`Google Sheet · ${SUMBER.waktu}`","`Spreadsheet · ${SUMBER.waktu}`")
    nama={'vercel':'server','statik':'robot GitHub'}.get(target,'Apps Script')
    rep("else t.push(`<p>• Data langsung dari Google Sheet, dimuat","else t.push(`<p>• Data langsung dari spreadsheet (dibaca "+nama+"), dimuat")
    html=html.replace('"Sumber: Google Sheet \\"Data Penilaian TSSC SR\\" — ','"Sumber: spreadsheet \\"Data Penilaian TSSC SR\\" (dibaca '+nama+') — ')
    html=html.replace(' Data dibaca setiap kali dashboard dibuka.',' Data diperbarui otomatis dari spreadsheet; spreadsheet tidak perlu dibagikan publik.')
    if target=='statik':
        rep("`Spreadsheet · ${SUMBER.waktu}`","`Google Sheet · diperbarui ${SUMBER.waktu}`")
        rep('</head>','<meta name="robots" content="noindex,nofollow">\n</head>')
    if target=='vercel':
        rep('</head>','''<meta name="robots" content="noindex,nofollow">
<script>window.__KELOLA=1;window.__PETUNJUK='<p>Cek pengaturan Vercel (Environment Variables) dan pastikan Google Sheet dibagikan ke email service account sebagai Editor.</p>';
window.__RPC=function(fn,a){return fetch('/api/rpc',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({fn:fn,a:a}),keepalive:fn==='catat'||fn==='keluar',credentials:'same-origin'}).then(function(r){return r.text()})};</script>
</head>''')
    return html

tulis(halaman('statik'),'situs','dashboard','mapping-performance-se-main-dealer.html')
tulis(baca('index.html'),'situs','index.html')
tulis(halaman('vercel'),'public','index.html')
tulis(halaman('apps-script'),'apps-script','Index.html')
gs=baca('apps-script','tambahan','server.gs')
tulis(gs.rstrip()+'\n\n/* ===== Perhitungan skor (salinan dashboard/sheet-data.js) ===== */\n'+JS,'apps-script','Code.gs')
