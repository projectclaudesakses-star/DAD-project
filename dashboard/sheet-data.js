/* Memuat data dari Google Spreadsheet "Data Penilaian TSSC SR" dan menghitung skor
   untuk SEMUA kuartal dengan rumus yang sama seperti sheet Hitung + Rekap_SE.
   (Rekap_SE di spreadsheet hanya menampilkan satu kuartal; dashboard butuh beberapa.)
   Syarat: spreadsheet dibagikan "Siapa saja yang memiliki link: Pelihat". */
(function(G){
'use strict';
const SHEET_ID='1tkQOjZKx0pyC1-21l7nUYMkuRAY5ltDf6HyWUPOgd2E';
/* Rentang yang dibaca. Setiap rentang dipilih supaya satu kolom berisi satu jenis nilai
   (angka atau teks), karena endpoint CSV Google mengosongkan jenis minoritas. */
const REQ={
 ahass:['Data_AHASS','A5:GL4604','select * where B is not null'],
 se:['Rekap_SE','A6:C205','select * where A is not null'],
 opsi:['Pengaturan','B12:B13'], batas:['Pengaturan','B16:B23'], bobot:['Pengaturan','B26:B39'],
 tabel:['Pengaturan','A45:B97'], metode:['Pengaturan','B103:B103'], bedah:['Pengaturan','B104:B104'], hari:['Pengaturan','F7:F18']};

function csv(t){const R=[];let r=[],v='',q=false;for(let i=0;i<t.length;i++){const c=t[i];
 if(q){if(c==='"'){if(t[i+1]==='"'){v+='"';i++}else q=false}else v+=c}
 else if(c==='"')q=true;else if(c===','){r.push(v);v=''}else if(c==='\n'){r.push(v);R.push(r);r=[];v=''}else if(c!=='\r')v+=c}
 if(v!==''||r.length){r.push(v);R.push(r)}return R}
const num=s=>{if(s==null)return null;s=String(s).trim();if(s==='')return null;let p=1;if(s.endsWith('%')){p=.01;s=s.slice(0,-1)}
 s=s.replace(/,/g,'');const n=Number(s);return isFinite(n)?n*p:null};
const N=s=>num(s)||0;
const BLN=['Jan','Feb','Mar','Apr','Mei','Jun','Jul','Agu','Sep','Okt','Nov','Des'];

async function muat(id){
 id=id||SHEET_ID;
 const url=(sh,r,q)=>`https://docs.google.com/spreadsheets/d/${id}/gviz/tq?tqx=out:csv&headers=0&sheet=${encodeURIComponent(sh)}&range=${r}`+(q?`&tq=${encodeURIComponent(q)}`:'');
 const ent=await Promise.all(Object.entries(REQ).map(async([k,[sh,r,q]])=>{
  const res=await fetch(url(sh,r,q),{cache:'no-store'});
  if(!res.ok)throw new Error(`Gagal membaca sheet ${sh} (${res.status}). Pastikan spreadsheet dibagikan "Siapa saja yang memiliki link".`);
  const t=await res.text();if(/^\s*\x3c/.test(t))throw new Error('Spreadsheet belum bisa dibaca publik. Bagikan: Siapa saja yang memiliki link → Pelihat.');
  return [k,t]}));
 return bangun(Object.fromEntries(ent));
}

/* tabel: baris CSV dari Pengaturan A45:B97 → tabel skor */
function tabelSkor(rows){
 const blok=(a,b)=>{const o=[];for(let i=a;i<=b;i++){const r=rows[i-45]||[];let x=num(r[0]);const y=num(r[1]);if(y==null)continue;if(x==null)x=-1e99;o.push([x,y])}return o};
 return {ACH:blok(45,50),NMS:blok(53,56),GR:blok(59,62),PCL:blok(65,68),PU:blok(71,74),TRU:blok(77,80),TTL:blok(83,86),GMB:blok(89,92),BED:blok(95,97)};
}
const lookup=(x,t)=>{let r=null;for(const[a,b]of t)if(x>=a)r=b;return r}; /* LOOKUP Sheets: batas terbesar ≤ x */

function bangun(raw){
 const T={};for(const k in raw)T[k]=Array.isArray(raw[k])?raw[k].map(r=>r.map(v=>v==null?'':v)):csv(raw[k]); /* teks CSV (GitHub) atau array nilai (Apps Script) */
 const txt=v=>String(v==null?'':v).trim();
 const opsi=T.opsi.map(r=>txt(r[0]));
 const gmbTeks=opsi[1]!=='Tidak';
 const planM3=opsi[0]!=='Tidak';
 const b=T.batas.map(r=>num(r[0]));
 const P={sales:b[0],pmin:b[1],pmax:b[2],icpd:b[3],lcrMin:b[4],lcrHari:b[5],sehat:b[6],rentang:b[7]};
 const W=T.bobot.map(r=>N(r[0])); /* 14 item, urutan = Rekap_SE (UE, Cluster, NMS, KPB, Part, Oli, Sales, Pit, Mek, ICPD, LCR, Training, GMB, Bedah) */
 const TB=tabelSkor(T.tabel);
 const pct=(txt((T.metode[0]||[])[0])||'Persentase AHASS')==='Persentase AHASS';
 const bedMin=num((T.bedah[0]||[])[0]);const gmbMax=Math.max(...TB.GMB.map(x=>x[1]));
 const HK=Array.from({length:12},(_,i)=>N((T.hari[i]||[])[0]));

 /* --- AHASS --- */
 const B12=(r,c)=>Array.from({length:12},(_,i)=>num(r[c+i]));
 const A=[];
 for(const r of T.ahass){
  if(r.every(v=>v===''||v==null))continue;
  if(txt(r[0])===''&&txt(r[1])==='')continue;
  const st=txt(r[5]);
  A.push({kode:txt(r[6]),md:txt(r[3]),reg:num(r[2]),st,aktif:st!=='Resigned'&&st!=='Belum aktif',lcrF:N(r[7]),excl:N(r[192]),
   uep:B12(r,8),uea:B12(r,20),nms:B12(r,32),kpbp:B12(r,44),kpba:B12(r,56),partp:B12(r,68),parta:B12(r,80),oilp:B12(r,92),oila:B12(r,104),
   icpd:B12(r,116),lcr:B12(r,128),pit:B12(r,140),mek:B12(r,152),bed:B12(r,164),
   ut:[176,177,178,179].map(c=>num(r[c])),t2:[180,181,182,183].map(c=>num(r[c])),t3:[184,185,186,187].map(c=>num(r[c])),gmb:[188,189,190,191].map(c=>r[c])});
 }
 const sum=(a,i,n)=>{let s=0;for(let k=0;k<n;k++)s+=a[i+k]||0;return s};

 /* bulan yang sudah terisi (nasional UE aktual > 0) */
 let bln=0;for(let m=0;m<12;m++){if(A.reduce((s,x)=>s+(x.uea[m]||0),0)>0)bln=m+1;else break}
 const kuartal=[];for(let q=2;q<=4;q++)if(bln>=3*q)kuartal.push(q);

 function hitungAhass(x,q){
  const b0=3*(q-1),p0=b0-3;
  const E=sum(x.uep,b0,3),F=sum(x.uea,b0,3),Gp=sum(x.uep,p0,3),H=sum(x.uea,p0,3);
  const pl=a=>(a[b0]||0)+(a[b0+1]||0)+(planM3?(a[b0+2]||0):0);
  const cl=(p,a)=>p===0&&a===0?0:p===0?1:a/p>=1?1:0;
  const prod=(arr,ue,m)=>{const u=arr[m]||0,h=HK[m]||0;if(u===0||h===0)return 0;const v=ue/u/h;return v>=P.pmin&&v<P.pmax?1:0};
  const M2=x.uea[b0+1]||0,M3=x.uea[b0+2]||0;
  const o={E,F,Gp,H,
   nms:[0,1,2].map(i=>x.nms[b0+i]||0),ue:[0,1,2].map(i=>x.uea[b0+i]||0),
   kpbp:pl(x.kpbp),kpba:sum(x.kpba,b0,3),partp:pl(x.partp),parta:sum(x.parta,b0,3),oilp:pl(x.oilp),oila:sum(x.oila,b0,3),
   clP:cl(Gp,H),clC:cl(E,F),
   saP:H===0?0:(sum(x.parta,p0,3)+sum(x.oila,p0,3))/H>=P.sales?1:0,saC:F===0?0:(sum(x.parta,b0,3)+sum(x.oila,b0,3))/F>=P.sales?1:0,
   pit2:prod(x.pit,M2,b0+1),pit3:prod(x.pit,M3,b0+2),mek2:prod(x.mek,M2,b0+1),mek3:prod(x.mek,M3,b0+2),
   icP:H===0?0:sum(x.icpd,p0,3)/H>=P.icpd?1:0,icC:F===0?0:sum(x.icpd,b0,3)/F>=P.icpd?1:0,
   lcP:sum(x.lcr,p0,3)/P.lcrHari>=P.lcrMin?1:0,lcC:sum(x.lcr,b0,3)/P.lcrHari>=P.lcrMin?1:0};
  /* Mech Trained */
  const mk=x.mek[b0+2]||0,ut=x.ut[q-1],t2=x.t2[q-1],t3=x.t3[q-1];
  if(mk===0||ut==null||t2==null||t3==null)o.tr=null;
  else{const u=ut/mk,tu=TB.TRU;const s1=u<=tu[0][0]?tu[0][1]:u<=tu[1][0]?tu[1][1]:u<=tu[2][0]?tu[2][1]:tu[3][1];const s2=lookup((t2+t3)/mk,TB.TTL);o.tr=s2==null?null:.5*s1+.5*s2}
  /* GMB */
  /* GMB: angka dibaca langsung; teks mengikuti Pengaturan B13 (sama seperti Hitung kolom AI) */
  const gv=x.gmb[q-1],gs=txt(gv);let g=null,g100=false;
  if(typeof gv==='number')g=gv;else if(/^-?\d+(\.\d+)?$/.test(gs))g=+gs;
  else if(gs!==''){if(!gmbTeks)g100=true;else if(/^\d[.,]\d{1,4}$/.test(gs))g=+gs.replace(',','.')}
  o.gmb=g100?100:g==null?null:lookup(g,TB.GMB);o.gmbL=o.gmb==null?0:o.gmb>=gmbMax?1:0;
  /* Bedah */
  const bv=[x.bed[b0+1],x.bed[b0+2]].filter(v=>v!=null);
  if(!bv.length){o.bedL=0;o.bedS=0}else{const av=bv.reduce((s,v)=>s+v,0)/bv.length;o.bedL=av>=bedMin?1:0;o.bedS=lookup(av,TB.BED)}
  return o;
 }
 const gp=(prev,cur,porsi,a,tbl)=>{if(porsi==null)return null;if(prev===0&&cur===0)return 0;if(cur===a)return 100;
  const g=prev===0?1:cur/prev-1;return .3*(g<=0?0:lookup(g,TB.GR))+.7*(porsi<=0?0:lookup(porsi,tbl))};

 /* --- SE --- */
 const SE=T.se.filter(r=>txt(r[0])).map(r=>({kode:txt(r[0]),md:txt(r[1]),reg:num(r[2])}));
 const mdList=[];for(const s of SE)if(s.md&&mdList.indexOf(s.md)<0)mdList.push(s.md);
 const qLabel=q=>`Q${q}'26`;
 const out={md:mdList,q:kuartal.map(qLabel),bln,se:[],sumber:'sheet'};
 const perQ={};for(const q of kuartal)perQ[q]=A.map(x=>x.aktif?hitungAhass(x,q):null);

 /* pencapaian bulanan tertimbang per SE (UE, KPB, Part, Oli; bobot item) */
 const wB=[W[0],W[3],W[4],W[5]];
 function achBln(kode){const r=[];for(let m=0;m<bln;m++){let s=0,t=0;
  const add=(p,a,w)=>{if(p>0){s+=w*a/p;t+=w}};
  let up=0,ua=0,kp=0,ka=0,pp=0,pa=0,op=0,oa=0;
  A.forEach(x=>{if(!x.aktif||x.kode!==kode)return;up+=x.uep[m]||0;ua+=x.uea[m]||0;kp+=x.kpbp[m]||0;ka+=x.kpba[m]||0;pp+=x.partp[m]||0;pa+=x.parta[m]||0;op+=x.oilp[m]||0;oa+=x.oila[m]||0});
  add(up,ua,wB[0]);add(kp,ka,wB[1]);add(pp,pa,wB[2]);add(op,oa,wB[3]);r.push(t?Math.round(s/t*10000)/100:null)}return r}

 const KATI=[[0,1,2,3],[4,5,6],[11,12,13],[7,8],[9],[10]]; /* indeks item Rekap_SE per kategori dashboard */
 for(const s of SE){
  const d={};let reg=s.reg;
  for(const q of kuartal){
   const H=perQ[q];
   const rows=[],rowsMd=[];
   A.forEach((x,i)=>{if(!x.aktif||x.kode!==s.kode)return;rows.push(H[i]);if(x.md===s.md)rowsMd.push(x)});
   const a=rowsMd.length;if(!a)continue;
   const h123=rowsMd.filter(x=>x.st==='H123').length,h23=rowsMd.filter(x=>x.st==='H23').length;
   const S=k=>rows.reduce((t,o)=>t+(o[k]||0),0);
   const ach=(p,v)=>p?v/p:null,sk=r=>r==null?null:lookup(r,TB.ACH);
   const G_=S('E'),H_=S('F'),ueR=ach(G_,H_);
   const K_=S('clP'),L_=S('clC'),clPo=L_/a;
   /* NMS: AHASS dikecualikan tidak ikut */
   const dev=[0,1,2].map(i=>{let n=0,u=0;A.forEach((x,j)=>{if(!x.aktif||x.kode!==s.kode||x.excl!==0)return;n+=H[j].nms[i];u+=H[j].ue[i]});return u===0||n===0?null:Math.abs(1-n/u)});
   const dv=dev.filter(v=>v!=null),R=dv.length?dv.reduce((t,v)=>t+v,0)/dv.length:null;
   const kpR=ach(S('kpbp'),S('kpba')),paR=ach(S('partp'),S('parta')),oiR=ach(S('oilp'),S('oila'));
   const saP=S('saP'),saC=S('saC'),pi2=S('pit2'),pi3=S('pit3'),me2=S('mek2'),me3=S('mek3'),icP=S('icP'),icC=S('icC');
   const lcP=S('lcP'),lcC=S('lcC');let lcA=0;A.forEach(x=>{if(x.aktif&&x.kode===s.kode)lcA+=x.lcrF});
   const lcPo=lcA?lcC/lcA:null;
   const trv=rows.map(o=>o.tr).filter(v=>v!=null);
   const gmbAda=rows.some(o=>o.gmb!=null&&o.gmb>=0);
   const it=[
    sk(ueR), gp(K_,L_,clPo,a,TB.PCL), R==null?null:lookup(R,TB.NMS), sk(kpR), sk(paR), sk(oiR),
    gp(saP,saC,saC/a,a,TB.PU), gp(pi2,pi3,pi3/a,a,TB.PU), gp(me2,me3,me3/a,a,TB.PU), gp(icP,icC,icC/a,a,TB.PU),
    lcPo==null?null:(pct?Math.min(100,100*lcPo):gp(lcP,lcC,lcPo,lcA,TB.PU)),
    trv.length?trv.reduce((t,v)=>t+v,0)/trv.length:null,
    pct?(gmbAda?100*rows.reduce((t,o)=>t+o.gmbL,0)/rows.length:null):(()=>{const v=rows.map(o=>o.gmb).filter(v=>v!=null);return v.length?v.reduce((t,x)=>t+x,0)/v.length:null})(),
    pct?100*rows.reduce((t,o)=>t+o.bedL,0)/rows.length:rows.reduce((t,o)=>t+o.bedS,0)/rows.length];
   /* urutan item dashboard = urutan Rekap_SE */
   const cat=KATI.map(ix=>{let x=0,t=0;for(const i of ix){if(it[i]==null)return null;x+=it[i]*W[i];t+=W[i]}return t?x/t:null});
   const ok=it.every(v=>v!=null);
   d[qLabel(q)]={md:mdList.indexOf(s.md),h123,h23,a,it,cat,
    total:ok?Math.round(it.reduce((t,v,i)=>t+v*W[i],0)/100*1e6)/1e6:null,
    raw:{ue:[G_,H_,ueR],cl:[K_,L_,clPo],ak:[R],kpb:[S('kpbp'),S('kpba'),kpR],part:[S('partp'),S('parta'),paR],oil:[S('oilp'),S('oila'),oiR],
     sa:[saP,saC,saC/a],pit:[pi2,pi3,pi3/a],mek:[me2,me3,me3/a],icpd:[icP,icC,icC/a],lcr:[lcP,lcC,lcA,lcPo]}};
   if(reg==null)reg=rowsMd[0].reg;
  }
  if(!Object.keys(d).length)continue;
  const ab=achBln(s.kode);for(const k in d)d[k].ach=ab;
  out.se.push({n:s.kode,reg,d});
 }
 out.bobot=W;out.param={...P,planM3,pct,bedMin};
 out.tanpaSE=A.filter(x=>x.aktif&&!x.kode).length;
 return out;
}
G.DadSheet={muat,bangun,SHEET_ID,REQ};
})(typeof window!=='undefined'?window:globalThis);
