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
   /* rincian komponen skor per item (untuk halaman Penilaian per Item) */
   const gpD=(prev,cur,porsi,full,tbl)=>{if(porsi==null)return null;const o={p:prev,c:cur,full,po:porsi};if(prev===0&&cur===0){o.x='nol';return o}if(P15(cur)===P15(full)){o.x='penuh';return o}
    o.g=prev===0?1:cur/prev-1;o.sg=o.g<=0?0:lookup(o.g,TB.GR);o.sp=porsi<=0?0:lookup(porsi,tbl);return o};
   const det={1:gpD(K_,L_,clPo,F,TB.PCL),2:{dev},6:gpD(saP,saC,saC/F,F,TB.PU),7:gpD(pi2,pi3,pi3/F,F,TB.PU),8:gpD(me2,me3,me3/F,F,TB.PU),9:gpD(icP,icC,icC/F,F,TB.PU),
    10:pct?{p:lcP,c:lcC,full:lcA,po:lcPo,pct:1}:gpD(lcP,lcC,lcPo,lcA,TB.PU),11:{n:trN,cnt},12:{n:gmN,ok:each(o=>o.gmbL),cnt,pct},13:{cnt,pct,sum:each(o=>o.bedL)}};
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
    pindah:md0&&md&&md0!==md?1:0,det,
    raw:{ue:[G_,H_,ueR],cl:[K_,L_,clPo],ak:[R],kpb:[kp,ka,kpR],part:[pp,pa,paR],oil:[op,oa,oiR],
     sa:[saP,saC,saC/F],pit:[pi2,pi3,pi3/F],mek:[me2,me3,me3/F],icpd:[icP,icC,icC/F],lcr:[lcP,lcC,lcA,lcPo]}};
   if(reg==null)reg=A[(M[2][0]!=null?M[2]:M[1][0]!=null?M[1]:M[0])[0]].reg;
  }
  if(!Object.keys(d).length)continue;
  const ab=achBln(s.kode);for(const k in d)d[k].ach=ab;
  out.se.push({n:s.kode,reg,d});
 }
 const yAkhir=kuartal.length?(kuartal[kuartal.length-1]<=4?0:1):0;
 out.bobot=TH[yAkhir].w;out.param={...P,planM3,pct,bedMin,minBln,gmb27:g27};out.tb=TB; /* tabel skor (Pengaturan) untuk keterangan rumus */
 /* data mentah per AHASS untuk checker (hanya AHASS yang dinilai di salah satu kuartal) */
 const KOL=['uep','uea','nms','kpbp','kpba','partp','parta','oilp','oila','icpd','lcr','pit','mek','bed'];
 const mentah=(x,c,m)=>{const v=m<=12?x.r[c+m-1]:x.r7?x.r7[c+m-13]:'';if(v==null||txt(v)==='')return null;return typeof v==='number'?v:(num(v)!=null?num(v):txt(v))};
 out.ahass=[];
 A.forEach((x,i)=>{const qs=kuartal.filter(q=>perQ[q].H[i]);if(!qs.length)return;
  const v={};for(const k of KOL)v[k]=Array.from({length:bln},(_,m)=>mentah(x,C[k],m+1));
  const qv={};for(const q of qs){const y=q<=4?0:1,b8=(q-1)%4+1,row=y?x.r7:x.r,o=perQ[q].H[i];
   const sm=f=>f.reduce((t,v)=>t+v,0),rasio=(a_,p_)=>p_>0?a_/p_:null,ua=sm(o.uea);
   const pv=[rasio(ua,sm(o.uep)),o.clC,o.excl!==0?'excl':(ua>0&&sm(o.nms)>0?Math.abs(1-sm(o.nms)/ua):null),rasio(sm(o.kpba),sm(o.kpbp)),rasio(sm(o.parta),sm(o.partp)),rasio(sm(o.oila),sm(o.oilp)),
    o.saC,o.pit3,o.mek3,o.icC,o.lcF?o.lcC:'nonlcr',o.tr,o.gmb,o.bedL];
   const b6=(q-1)*3+1,icS=[0,1,2].reduce((t,i)=>t+V(x,C.icpd,b6+i),0);
   pv.push(o.clP,o.saP,o.icP,o.lcP,o.pit2,o.mek2,o.gmbL,sm(o.uep),ua,icS,x.lcrF[y]); /* 14..24: flag kuartal lalu/bln-2, GMB memenuhi, Σ plan/aktual UE, Σ ICPD, AHASS LCR */
   /* skor item per AHASS (rumus sama dengan level SE, dengan 1 AHASS = populasi 1) */
   const sk=r=>r==null?null:lookup(r,TB.ACH),rr=(a_,p_)=>p_>0?a_/p_:null;
   const dv=[0,1,2].map(j=>o.excl!==0||o.uea[j]===0||o.nms[j]===0?null:Math.abs(1-o.nms[j]/o.uea[j])).filter(v=>v!=null),nD=dv.length?dv.reduce((t,v)=>t+v,0)/dv.length:null;
   const g1=(a_,b_,tb)=>gp(a_,b_,b_,1,tb),pctA=pct;
   const ai=[sk(rr(ua,sm(o.uep))),g1(o.clP,o.clC,TB.PCL),nD==null?null:lookup(nD,TB.NMS),sk(rr(sm(o.kpba),sm(o.kpbp))),sk(rr(sm(o.parta),sm(o.partp))),sk(rr(sm(o.oila),sm(o.oilp))),
    g1(o.saP,o.saC,TB.PU),g1(o.pit2,o.pit3,TB.PU),g1(o.mek2,o.mek3,TB.PU),g1(o.icP,o.icC,TB.PU),
    !o.lcF?null:(pctA?Math.min(100,100*o.lcC):g1(o.lcP,o.lcC,TB.PU)),o.tr!=null&&o.tr>=0?o.tr:null,
    o.gmb==null?null:(pctA?100*o.gmbL:o.gmb),pctA?100*o.bedL:o.bedS];
   const W=TH[y].w,tot=r6(ai.reduce((t,v,i2)=>t+(v||0)*W[i2],0)/100);
   const sc={it:ai,tot,dev:o.excl!==0?'excl':nD,kp:[sm(o.kpbp),sm(o.kpba)],pa:[sm(o.partp),sm(o.parta)],oi:[sm(o.oilp),sm(o.oila)],gm:o.gmb==null?null:o.gmbL};
   qv[qLabel(q)]={st:o.st,se:o.hold,p:pv,s:sc,k:['ut','t2','t3','gmb'].map(c=>{const z=row?row[C[c]+b8-1]:'';return z==null||txt(z)===''?null:(typeof z==='number'?z:txt(z))})}}
  out.ahass.push({k:x.k,n:txt(x.r[1]),md:x.md,reg:x.reg,v,q:qv})});
 /* AHASS aktif tanpa SE pada bulan terakhir data */
 out.tanpaSE=bln?A.filter(x=>{const y=bln<=12?0:1,st=x.st[y];return !(st==='Resigned'||st==='Belum aktif'||st==='Tidak diukur')&&diukur(x,bln)&&!x.se[bln-1]}).length:0;
 return out;
}
G.DadSheet={muat,bangun,susun,SHEET_ID,REQ};
})(typeof window!=='undefined'?window:globalThis);
