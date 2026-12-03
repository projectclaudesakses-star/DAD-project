import json,sys
from openpyxl import Workbook
from openpyxl.styles import PatternFill,Font,Alignment,Border,Side
from openpyxl.utils import get_column_letter as L
from openpyxl.worksheet.datavalidation import DataValidation
import os,re
HERE=os.path.dirname(os.path.abspath(__file__))
HTML=os.path.join(HERE,'..','dashboard','mapping-performance-se-main-dealer.html')
OUT=os.path.join(HERE,'DAD_template_data_dashboard.xlsx')
D=json.loads(re.search(r'const DATA=(\{.*?\});\n',open(HTML,encoding='utf-8').read(),re.S).group(1))
DR=4                      # baris data pertama di semua sheet data
NSE=200                   # kapasitas SE
SQ=5                      # slot kuartal per SE: Q4 tahun lalu + Q1..Q4
RQ_END=DR+NSE*SQ-1        # baris terakhir CALC_SE_Q
RB_END=DR+NSE*12-1        # baris terakhir CALC_SE_BULAN
F='='
END={'INPUT_BULANAN':60003,'CALC_AHASS_Q':30003,'MASTER_AHASS':6003,'MASTER_SE':DR+NSE-1}
fill=lambda c:PatternFill('solid',fgColor=c)
C_IN_H,C_IN='F1C232','FFF2CC'; C_F_H,C_F='9FC5E8','F3F6FA'; C_GRP='1F3864'; C_OUT_H='B6D7A8'
thin=Side(style='thin',color='D0D7E2'); BD=Border(left=thin,right=thin,top=thin,bottom=thin)
wb=Workbook(); wb.remove(wb.active)
KAMUS=[]   # (sheet, kolom, nama, penjelasan)

def hdr(ws,col,grp,name,desc,kind,width=14,gcol=None):
    c=ws.cell(1,col,grp); c.fill=fill(gcol or C_GRP); c.font=Font(bold=True,color='FFFFFF',size=9)
    c=ws.cell(2,col,name); c.fill=fill(C_IN_H if kind=='in' else C_OUT_H if kind=='out' else C_F_H)
    c.font=Font(bold=True,size=10); c.alignment=Alignment(wrap_text=True,vertical='center',horizontal='center'); c.border=BD
    desc=('Rumus: '+desc[1:].lstrip()) if isinstance(desc,str) and desc.startswith('=') else desc
    c=ws.cell(3,col,desc); c.font=Font(italic=True,size=8,color='444444'); c.alignment=Alignment(wrap_text=True,vertical='top'); c.border=BD
    c.fill=fill('FFFBEA' if kind=='in' else 'EEF3FA')
    ws.column_dimensions[L(col)].width=width
def frame(ws,freeze='A4'):
    ws.row_dimensions[2].height=42; ws.row_dimensions[3].height=96; ws.freeze_panes=freeze
def title(ws,t,sub=''):
    ws['A1']=t; ws['A1'].font=Font(bold=True,size=14,color=C_GRP)
    if sub: ws['A2']=sub; ws['A2'].font=Font(italic=True,size=9,color='555555')

# ---------------- PETUNJUK ----------------
ws=wb.create_sheet('PETUNJUK'); ws.column_dimensions['A'].width=4; ws.column_dimensions['B'].width=30; ws.column_dimensions['C'].width=110
title(ws,'Template Data Dashboard Mapping Performance SE – Main Dealer')
rows=[
('','ALUR DATA',''),
('1','MASTER_SE','Daftar SE (SE_ID, nama, MD, region). Sudah terisi 128 SE dari data dashboard saat ini. Tambah SE baru di baris kosong paling bawah (kapasitas 200).'),
('2','MASTER_AHASS','Daftar AHASS: kode, nama, SE pembina, tipe (H123/H23), status aktif (Y/N). Jumlah AHASS aktif per SE = penyebut semua "porsi".'),
('3','INPUT_BULANAN','SATU-SATUNYA sheet yang diisi tiap bulan: 1 baris = 1 AHASS × 1 bulan. Isi kolom kuning A–T, tempel di bawah baris terakhir. Kolom biru U–AE terisi otomatis.'),
('4','CALC_AHASS_Q','Otomatis: rekap per AHASS per kuartal + flag (memenuhi syarat = 1).'),
('5','CALC_SE_Q','Otomatis: per SE per kuartal → 14 skor item → 6 skor kategori → Overall Score → Growth, Status, Kuadran. Setiap langkah ada di kolom sendiri.'),
('6','CALC_SE_BULAN','Otomatis: pencapaian bulanan tertimbang per SE (untuk tren bulanan).'),
('7','OUTPUT_SE_Q / OUTPUT_SE_BULAN','Hasil akhir yang dibaca dashboard (hanya baris yang ada datanya). Jangan diedit.'),
('8','CEK_DATA','Pemeriksaan otomatis: kode AHASS tak dikenal, duplikat, nilai di luar rentang, dll. Pastikan semua OK sebelum dashboard di-refresh.'),
('9','KAMUS_RUMUS','Daftar setiap kolom hitungan: penjelasan + teks rumus aslinya (FORMULATEXT), untuk audit.'),
('','ARTI WARNA',''),
('■ Kuning','Kolom input','Diisi manual / tempel dari sumber data.'),
('■ Biru','Kolom rumus','Jangan diketik manual. Klik sel untuk melihat rumus; baris ke-3 tiap sheet menjelaskan rumusnya dalam kalimat.'),
('■ Hijau','Kolom hasil','Nilai akhir (skor item, kategori, overall, growth) yang dipakai dashboard.'),
('','CARA UPDATE BULANAN',''),
('1','','Pastikan semua AHASS sudah ada di MASTER_AHASS (kode sama persis).'),
('2','','Tempel data bulan baru ke INPUT_BULANAN kolom A–T (kolom A = tanggal 1 bulan tsb, contoh 01/11/2026). Jangan menghapus data bulan sebelumnya: growth membandingkan dengan kuartal lalu.'),
('3','','Untuk Q1, isi juga data Okt–Des tahun sebelumnya agar growth Q1 bisa dihitung.'),
('4','','Buka CEK_DATA → semua status harus OK.'),
('5','','Dashboard membaca OUTPUT_SE_Q & OUTPUT_SE_BULAN (lihat bagian koneksi).'),
('','PARAMETER & BOBOT',''),
('','PARAM, BOBOT, TIER','Semua angka batas, bobot dan tabel tier ada di sini, bukan di dalam rumus. Mengubah di sini otomatis mengubah semua skor.'),
('','ASUMSI YANG PERLU DIKONFIRMASI',''),
('A1','Mech Trained','Rumus pastinya belum jelas → sementara diinput langsung sebagai skor per AHASS (0–100) di INPUT_BULANAN kolom T; skor SE = rata-rata AHASS.'),
('A2','Akurasi NMS','Deviasi per bulan = |Σ UE HP − Σ SDUE| ÷ Σ SDUE di level SE; UE HP = 0 dihitung deviasi 100%; skor dari rata-rata bulan ke-1..3.'),
('A3','Pencapaian bulanan','(20×%UE + 5×%KPB + 5×%Part + 5×%Oli) ÷ 35, tanpa batas atas (tidak di-cap).'),
('A4','AHASS aktif','Jumlah AHASS di MASTER_AHASS dengan Aktif = Y untuk SE tsb (dipakai sebagai penyebut porsi, GMB, Bedah).'),
('A5','LCR / WOS','AHASS dianggap punya data WOS bila kolom FT-FR diisi (0 tetap dihitung). Kosong = tidak ada data WOS.'),
('A6','GMB','Rating yang dipakai = rating bulan ke-3 kuartal.'),
('A7','Item tanpa data','Jika plan = 0 / data kosong, skor item kosong dan tidak ikut rata-rata kategori (rata-rata hanya dari item yang ada).'),
]
r=3
for a,b,c in rows:
    ws.cell(r,1,a); ws.cell(r,2,b); ws.cell(r,3,c); ws.cell(r,3).alignment=Alignment(wrap_text=True,vertical='top')
    if a=='' and c=='': ws.cell(r,2).font=Font(bold=True,color='FFFFFF'); [setattr(ws.cell(r,k),'fill',fill(C_GRP)) for k in (1,2,3)]
    else: ws.cell(r,2).font=Font(bold=True)
    if a=='■ Kuning': ws.cell(r,1).fill=fill(C_IN_H)
    if a=='■ Biru': ws.cell(r,1).fill=fill(C_F_H)
    if a=='■ Hijau': ws.cell(r,1).fill=fill(C_OUT_H)
    r+=1

# ---------------- PARAM ----------------
ws=wb.create_sheet('PARAM'); title(ws,'PARAMETER PERHITUNGAN','Sel kuning boleh diubah. Semua rumus merujuk ke sel ini (klik rumus → lihat PARAM!C..).')
for i,h in enumerate(['Kode','Parameter','Nilai','Dipakai untuk'],1): hdr(ws,i,'PARAM',h,'', 'in' if i==3 else 'f',[8,42,14,70][i-1])
ws.row_dimensions[3].height=4
P=[('TAHUN','Tahun penilaian',2026,'Menentukan kuartal di CALC_SE_Q (Q4 tahun lalu + Q1–Q4) dan bulan di CALC_SE_BULAN'),
('BATAS','Batas bawah Overall Score',70,'Status & kuadran (≥ batas = di atas batas)'),
('W_GROWTH','Bobot nilai pertumbuhan',0.3,'Item Cluster, Sales Ability, Pit, Mek, ICPD: 30% growth + 70% porsi'),
('W_PORSI','Bobot nilai porsi',0.7,'idem'),
('SALES_MIN','Sales Ability: (Part+Oli) per UE >',100000,'Flag AHASS Sales Ability (Rp per UE)'),
('PROD_MIN','Pit/Mek productivity: UE per unit per hari ≥',8,'Flag Pit & Mek'),
('PROD_MAX','Pit/Mek productivity: UE per unit per hari <',10,'Flag Pit & Mek'),
('ICPD_MIN','ICPD: kontribusi UE ICPD ÷ UE >',0.10,'Flag ICPD'),
('LCR_MIN','LCR: FT-FR per hari ≥',3,'Flag LCR'),
('LCR_HARI','LCR: jumlah hari pembagi (3 bulan)',75,'FT-FR per hari = Σ FT-FR kuartal ÷ nilai ini'),
('GMB_MIN','GMB: rating ≥',4.4,'Flag GMB'),
('BEDAH_MIN','Bedah AHASS: rata-rata bulan ke-2 & ke-3 ≥',0.5,'Flag Bedah'),
('CLUSTER_MIN','Cluster: %Ach UE AHASS ≥',1.0,'Flag Cluster Ach'),
('ZONA','Lebar zona "mendekati batas"',5,'Status: Batas−5 s/d < Batas')]
for i,(k,n,v,d) in enumerate(P):
    rr=DR+i; ws.cell(rr,1,k); ws.cell(rr,2,n); c=ws.cell(rr,3,v); c.fill=fill(C_IN); c.border=BD; ws.cell(rr,4,d)
    if k in('ICPD_MIN','CLUSTER_MIN'): c.number_format='0%'
    elif k=='SALES_MIN': c.number_format='#,##0'
PR={k:f'PARAM!$C${DR+i}' for i,(k,*_) in enumerate(P)}

# ---------------- BOBOT ----------------
ITEMS=[('UE Total','UE',20,'Unit Entry','%Ach UE: Σ aktual ÷ Σ plan kuartal','Tier ACH'),
('Cluster Ach AHASS','Cluster',5,'Unit Entry','#AHASS dengan %Ach UE ≥ 100%, kuartal ini vs lalu','30% growth + 70% porsi (tier PORSI_CLUSTER)'),
('Akurasi NMS','NMS',10,'Unit Entry','Rata-rata deviasi UE HP vs SDUE bulan 1–3','Tier NMS'),
('UE KPB','KPB',5,'Unit Entry','Σ aktual ÷ Σ plan KPB','Tier ACH'),
('Revenue Part','Part',5,'Revenue','Σ aktual ÷ Σ plan revenue part','Tier ACH'),
('Revenue Oli','Oli',5,'Revenue','Σ aktual ÷ Σ plan revenue oli','Tier ACH'),
('Sales Ability','Sales',5,'Revenue','#AHASS (Part+Oli)/UE > Rp100.000, kuartal ini vs lalu','30% growth + 70% porsi (tier PORSI_UMUM)'),
('Cluster Pit Productivity','Pit',5,'Capacity','#AHASS UE/pit/hari 8–<10, bulan ke-3 vs ke-2','30% growth + 70% porsi (tier PORSI_UMUM)'),
('Cluster Mech Productivity','Mek',5,'Capacity','#AHASS UE/mekanik/hari 8–<10, bulan ke-3 vs ke-2','30% growth + 70% porsi (tier PORSI_UMUM)'),
('ICPD','ICPD',5,'Promotion','#AHASS kontribusi ICPD > 10% UE, kuartal ini vs lalu','30% growth + 70% porsi (tier PORSI_UMUM)'),
('AHASS Productivity LCR','LCR',15,'LCR','%AHASS (yang punya data WOS) dengan FT-FR/hari ≥ 3','MIN(100, %×100)'),
('Mech Trained','Training',3,'Quality','Skor input per AHASS (asumsi A1)','Rata-rata skor AHASS'),
('GMB','GMB',6,'Quality','%AHASS rating GMB ≥ 4,4','% × 100'),
('Bedah AHASS','Bedah',6,'Quality','%AHASS rata-rata bedah bln 2–3 ≥ 0,5','% × 100')]
KATS=[('Unit Entry',40,1),('Revenue',15,1),('Quality',15,0),('Capacity',10,1),('Promotion',5,1),('LCR',15,1)]
ws=wb.create_sheet('BOBOT'); title(ws,'BOBOT ITEM & KATEGORI','Sel kuning boleh diubah. Kategori = rata-rata tertimbang item; Overall = rata-rata tertimbang kategori yang Dipakai = 1.')
for i,(h,w) in enumerate([('No',5),('Item',26),('Singkatan',11),('Kategori',13),('Bobot item',11),('Indikator',52),('Aturan skor',40)],1): hdr(ws,i,'ITEM',h,'','in' if h=='Bobot item' else 'f',w)
ws.row_dimensions[3].height=4
for i,(n,s,w,k,ind,at) in enumerate(ITEMS):
    rr=DR+i
    for j,v in enumerate([i+1,n,s,k,w,ind,at],1): ws.cell(rr,j,v).border=BD
    ws.cell(rr,5).fill=fill(C_IN)
IW={ITEMS[i][1]:f'BOBOT!$E${DR+i}' for i in range(14)}
KR0=DR+14+3   # baris header tabel kategori
for i,h in enumerate(['No','Kategori','Bobot kategori','Dipakai (1/0)','Σ bobot item','Cek'],1):
    c=ws.cell(KR0,i,h); c.font=Font(bold=True); c.fill=fill(C_IN_H if h in('Bobot kategori','Dipakai (1/0)') else C_F_H); c.border=BD
for i,(k,w,d) in enumerate(KATS):
    rr=KR0+1+i
    ws.cell(rr,1,i+1); ws.cell(rr,2,k); ws.cell(rr,3,w).fill=fill(C_IN); ws.cell(rr,4,d).fill=fill(C_IN)
    ws.cell(rr,5,F+f'SUMIF($D${DR}:$D${DR+13},B{rr},$E${DR}:$E${DR+13})')
    ws.cell(rr,6,F+f'IF(E{rr}=C{rr},"OK","Σ bobot item ≠ bobot kategori")')
    for j in range(1,7): ws.cell(rr,j).border=BD
KW={k:(f'BOBOT!$C${KR0+1+i}',f'BOBOT!$D${KR0+1+i}') for i,(k,_,_) in enumerate(KATS)}
ws.cell(KR0+8,2,'Catatan: Quality saat ini Dipakai = 0 (data belum lengkap) → tidak masuk Overall Score, tetapi skornya tetap dihitung.').font=Font(italic=True,size=9)

# ---------------- TIER ----------------
ws=wb.create_sheet('TIER'); title(ws,'TABEL TIER SKOR','Dibaca dengan VLOOKUP(nilai; tabel; 2; TRUE) = cari batas bawah terbesar yang ≤ nilai. Sel kuning boleh diubah (urut naik).')
TB=[('ACH',1,'%Ach (aktual ÷ plan)',[(0,50),(0.75,75),(0.85,85),(0.95,95),(1,100),(1.03,103)],'0%'),
('PORSI_CLUSTER',4,'Porsi AHASS (Cluster)',[(0,25),(0.5,50),(0.75,75),(1,100)],'0%'),
('PORSI_UMUM',7,'Porsi AHASS (Sales/Pit/Mek/ICPD)',[(0,25),(0.2,50),(0.35,75),(0.5,100)],'0%'),
('GROWTH',10,'%Growth jumlah AHASS (> 0)',[(0,25),(0.1,50),(0.25,75),(0.5,100)],'0%'),
('NMS',13,'Rata-rata deviasi NMS',[(0,100),(0.02,75),(0.05,50),(0.1,25)],'0%')]
TR={}
for nm,c0,lab,rows_,fmt in TB:
    c=ws.cell(3,c0,nm); c.font=Font(bold=True,color='FFFFFF'); c.fill=fill(C_GRP); ws.cell(3,c0+1).fill=fill(C_GRP)
    ws.cell(DR,c0,'Batas bawah').font=Font(bold=True); ws.cell(DR,c0+1,'Skor').font=Font(bold=True)
    for i,(a,b) in enumerate(rows_):
        x=ws.cell(DR+1+i,c0,a); x.fill=fill(C_IN); x.number_format=fmt; x.border=BD
        y=ws.cell(DR+1+i,c0+1,b); y.fill=fill(C_IN); y.border=BD
    ws.cell(DR+2+len(rows_),c0,lab).font=Font(italic=True,size=8)
    TR[nm]=f'TIER!${L(c0)}${DR+1}:${L(c0+1)}${DR+len(rows_)}'
    ws.column_dimensions[L(c0)].width=13; ws.column_dimensions[L(c0+1)].width=8; ws.column_dimensions[L(c0+2)].width=3
notes=['Contoh ACH: 96% → batas bawah terbesar ≤ 96% adalah 95% → skor 95. 74% → 0% → skor 50.',
'GROWTH: dipakai hanya bila growth > 0. Growth ≤ 0 → skor 0. Porsi ≥ 100% → skor growth langsung 100. Kuartal lalu = 0 → 100 bila kini > 0.',
'NMS: deviasi 1,5% → 100; 3% → 75; 7% → 50; ≥10% → 25.']
for i,n in enumerate(notes): ws.cell(14+i,1,n).font=Font(size=9)

# ---------------- MASTER_SE ----------------
ws=wb.create_sheet('MASTER_SE')
for i,(h,d,w) in enumerate([('SE_ID','Kode unik SE (bebas, mis. SE001). Dipakai di MASTER_AHASS.',10),('Nama SE','',30),('Main Dealer','',16),('Region','1 / 2 / 3',8)],1):
    hdr(ws,i,'MASTER SE',h,d,'in',w)
frame(ws)
for i,s in enumerate(D['se']):
    q=next(iter(s['d'].values())); rr=DR+i
    for j,v in enumerate([f'SE{i+1:03d}',s['n'],D['md'][q['md']],s['reg']],1): ws.cell(rr,j,v).fill=fill(C_IN)

# ---------------- MASTER_AHASS ----------------
ws=wb.create_sheet('MASTER_AHASS')
MA=[('Kode AHASS','Kode unik AHASS (teks). Harus sama persis dengan kode di INPUT_BULANAN.','in',13),
('Nama AHASS','','in',28),('SE_ID','SE pembina (pilih dari MASTER_SE).','in',10),('Tipe','H123 / H23','in',8),
('Aktif','Y = dihitung sebagai AHASS aktif SE (penyebut porsi).','in',8),
('Nama SE','= VLOOKUP(SE_ID; MASTER_SE; 2)','f',26),('Main Dealer','= VLOOKUP(SE_ID; MASTER_SE; 3)','f',14),('Region','= VLOOKUP(SE_ID; MASTER_SE; 4)','f',8)]
for i,(h,d,k,w) in enumerate(MA,1): hdr(ws,i,'INPUT' if k=='in' else 'OTOMATIS',h,d,k,w)
frame(ws)
for j,cn in ((6,2),(7,3),(8,4)):
    ws.cell(DR,j,F+f'ARRAYFORMULA(IF($C${DR}:$C="",,IFERROR(VLOOKUP($C${DR}:$C,MASTER_SE!$A${DR}:$D,{cn},FALSE),"#SE TIDAK ADA")))')
    KAMUS.append(('MASTER_AHASS',L(j),MA[j-1][0],MA[j-1][1]))

# ---------------- INPUT_BULANAN ----------------
ws=wb.create_sheet('INPUT_BULANAN')
IN=[('A','Periode','Tanggal 1 bulan data (mis. 01/07/2026).','in',11,'mmm yyyy'),
('B','Kode AHASS','Harus ada di MASTER_AHASS.','in',12,'@'),
('C','UE Plan','Target unit entry bulan ini','in',10,'#,##0'),('D','UE Aktual','','in',10,'#,##0'),
('E','UE KPB Plan','','in',10,'#,##0'),('F','UE KPB Aktual','','in',10,'#,##0'),
('G','Rev Part Plan (Rp)','','in',14,'#,##0'),('H','Rev Part Aktual (Rp)','','in',14,'#,##0'),
('I','Rev Oli Plan (Rp)','','in',14,'#,##0'),('J','Rev Oli Aktual (Rp)','','in',14,'#,##0'),
('K','UE HP (NMS)','UE tercatat di HP/NMS bulan ini','in',10,'#,##0'),('L','SDUE','UE sistem (SDUE) bulan ini','in',10,'#,##0'),
('M','Jumlah Pit','','in',8,'0'),('N','Jumlah Mekanik','','in',9,'0'),('O','Hari Kerja','Hari kerja AHASS bulan ini','in',8,'0'),
('P','UE ICPD','','in',9,'#,##0'),('Q','FT-FR LCR','Σ FT-FR bulan ini dari WOS. KOSONGKAN bila AHASS tidak punya data WOS.','in',9,'#,##0'),
('R','Rating GMB','0–5. Yang dipakai = rating bulan ke-3 kuartal.','in',8,'0.0'),
('S','Bedah AHASS','1 = ada aktivitas pengecatan/pembersihan tampak depan, 0 = tidak (sumber Motion).','in',8,'0'),
('T','Skor Mech Trained','0–100 per AHASS (asumsi A1, lihat PETUNJUK). Boleh kosong.','in',9,'0.0')]
FORM=[('U','Nama AHASS','= VLOOKUP(Kode; MASTER_AHASS; 2)',f'IF(B{DR}:B="",,IFERROR(VLOOKUP(B{DR}:B,MASTER_AHASS!$A${DR}:$C,2,FALSE),"#KODE TIDAK ADA"))',22,'@'),
('V','SE_ID','= VLOOKUP(Kode; MASTER_AHASS; 3) → SE pembina',f'IF(B{DR}:B="",,IFERROR(VLOOKUP(B{DR}:B,MASTER_AHASS!$A${DR}:$C,3,FALSE),"#KODE TIDAK ADA"))',9,'@'),
('W','Kuartal','= TAHUN & "-Q" & ROUNDUP(BULAN/3)',f'IF(B{DR}:B="",,YEAR(A{DR}:A)&"-Q"&ROUNDUP(MONTH(A{DR}:A)/3,0))',9,'@'),
('X','Bulan ke- (dlm kuartal)','= MOD(BULAN−1; 3) + 1 → 1, 2, 3',f'IF(B{DR}:B="",,MOD(MONTH(A{DR}:A)-1,3)+1)',7,'0'),
('Y','UE / Pit / Hari','= UE Aktual ÷ Jumlah Pit ÷ Hari Kerja',f'IF(B{DR}:B="",,IFERROR(D{DR}:D/M{DR}:M/O{DR}:O,0))',8,'0.00'),
('Z','Flag Pit','1 bila PARAM PROD_MIN ≤ UE/Pit/Hari < PROD_MAX',f'IF(B{DR}:B="",,IF((Y{DR}:Y>={PR["PROD_MIN"]})*(Y{DR}:Y<{PR["PROD_MAX"]}),1,0))',6,'0'),
('AA','UE / Mekanik / Hari','= UE Aktual ÷ Jumlah Mekanik ÷ Hari Kerja',f'IF(B{DR}:B="",,IFERROR(D{DR}:D/N{DR}:N/O{DR}:O,0))',8,'0.00'),
('AB','Flag Mek','1 bila PROD_MIN ≤ UE/Mek/Hari < PROD_MAX',f'IF(B{DR}:B="",,IF((AA{DR}:AA>={PR["PROD_MIN"]})*(AA{DR}:AA<{PR["PROD_MAX"]}),1,0))',6,'0'),
('AC','GMB bulan ke-3','= Rating GMB bila Bulan ke- = 3, selain itu 0',f'IF(B{DR}:B="",,IF(X{DR}:X=3,R{DR}:R*1,0))',7,'0.0'),
('AD','Bedah bln 2–3','= Bedah bila Bulan ke- ≥ 2, selain itu 0',f'IF(B{DR}:B="",,IF(X{DR}:X>=2,S{DR}:S*1,0))',7,'0'),
('AE','Ada data WOS','1 bila FT-FR diisi (termasuk 0)',f'IF(B{DR}:B="",,IF(Q{DR}:Q="",0,1))',7,'0')]
for c,h,d,k,w,fm in IN: hdr(ws,ws[c+'1'].column,'INPUT (isi / tempel)',h,d,k,w,gcol='7F6000')
for c,h,d,f,w,fm in FORM:
    col=ws[c+'1'].column; hdr(ws,col,'OTOMATIS (jangan diisi)',h,d,'f',w)
    ws.cell(DR,col,F+'ARRAYFORMULA('+f+')'); KAMUS.append(('INPUT_BULANAN',c,h,d))
frame(ws,'C4')
INF={c:fm for c,h,d,k,w,fm in IN}; INF.update({c:fm for c,h,d,f,w,fm in FORM})
dv=DataValidation(type='whole',operator='between',formula1='0',formula2='1',allow_blank=True); dv.add('S4:S50000'); ws.add_data_validation(dv)
dv=DataValidation(type='decimal',operator='between',formula1='0',formula2='5',allow_blank=True); dv.add('R4:R50000'); ws.add_data_validation(dv)

# ---------------- CALC_AHASS_Q ----------------
ws=wb.create_sheet('CALC_AHASS_Q')
QH=[('A','Kode AHASS','QUERY: dikelompokkan per Kode AHASS + SE_ID + Kuartal dari INPUT_BULANAN','@'),('B','SE_ID','','@'),('C','Kuartal','','@'),
('D','Σ UE Plan','SUM kolom C INPUT','#,##0'),('E','Σ UE Aktual','SUM kolom D','#,##0'),('F','Σ Rev Part Akt','SUM kolom H','#,##0'),
('G','Σ Rev Oli Akt','SUM kolom J','#,##0'),('H','Σ UE ICPD','SUM kolom P','#,##0'),('I','Σ FT-FR','SUM kolom Q','#,##0'),
('J','Ada WOS','MAX kolom AE (1 bila ada FT-FR di salah satu bulan)','0'),('K','Rating GMB bln-3','MAX kolom AC','0.0'),
('L','Σ Bedah bln 2–3','SUM kolom AD','0'),('M','Skor Mech Trained','AVG kolom T','0.0'),('N','Jml bulan data','COUNT baris','0')]
QF=[('O','%Ach UE AHASS','= Σ UE Aktual ÷ Σ UE Plan','IFERROR(E{r}:E/D{r}:D,0)','0.0%'),
('P','Flag Cluster','1 bila %Ach UE ≥ PARAM CLUSTER_MIN',f'IF(O{{r}}:O>={PR["CLUSTER_MIN"]},1,0)','0'),
('Q','(Part+Oli) per UE','= (Σ Part + Σ Oli) ÷ Σ UE Aktual','IFERROR((F{r}:F+G{r}:G)/E{r}:E,0)','#,##0'),
('R','Flag Sales Ability','1 bila (Part+Oli)/UE > PARAM SALES_MIN',f'IF(Q{{r}}:Q>{PR["SALES_MIN"]},1,0)','0'),
('S','%Kontribusi ICPD','= Σ UE ICPD ÷ Σ UE Aktual','IFERROR(H{r}:H/E{r}:E,0)','0.0%'),
('T','Flag ICPD','1 bila %ICPD > PARAM ICPD_MIN',f'IF(S{{r}}:S>{PR["ICPD_MIN"]},1,0)','0'),
('U','FT-FR per hari','= Σ FT-FR ÷ PARAM LCR_HARI',f'N(I{{r}}:I)/{PR["LCR_HARI"]}'.replace('N(I{r}:I)','I{r}:I*1'),'0.00'),
('V','Flag LCR','1 bila Ada WOS = 1 dan FT-FR/hari ≥ PARAM LCR_MIN',f'IF((J{{r}}:J=1)*(U{{r}}:U>={PR["LCR_MIN"]}),1,0)','0'),
('W','Flag GMB','1 bila Rating GMB bln-3 ≥ PARAM GMB_MIN',f'IF(K{{r}}:K>={PR["GMB_MIN"]},1,0)','0'),
('X','Rata-rata Bedah bln 2–3','= Σ Bedah bln 2–3 ÷ 2','L{r}:L/2','0.00'),
('Y','Flag Bedah','1 bila rata-rata ≥ PARAM BEDAH_MIN',f'IF(X{{r}}:X>={PR["BEDAH_MIN"]},1,0)','0')]
for c,h,d,fm in QH: hdr(ws,ws[c+'1'].column,'REKAP (QUERY)',h,d,'f',11)
for c,h,d,f,fm in QF: hdr(ws,ws[c+'1'].column,'FLAG (1 = memenuhi)',h,d,'f',11)
q=("select B, V, W, sum(C), sum(D), sum(H), sum(J), sum(P), sum(Q), max(AE), max(AC), sum(AD), avg(T), count(X) "
   "where X is not null group by B, V, W label "+", ".join(f"{a} ''" for a in ['sum(C)','sum(D)','sum(H)','sum(J)','sum(P)','sum(Q)','max(AE)','max(AC)','sum(AD)','avg(T)','count(X)']))
ws.cell(DR,1,F+f'QUERY(INPUT_BULANAN!A{DR}:AE,"{q}",0)')
KAMUS.append(('CALC_AHASS_Q','A:N','Rekap AHASS × kuartal','QUERY group by Kode AHASS, SE_ID, Kuartal'))
for c,h,d,f,fm in QF:
    ws.cell(DR,ws[c+'1'].column,F+f'ARRAYFORMULA(IF(A{DR}:A="",,{f.format(r=DR)}))'); KAMUS.append(('CALC_AHASS_Q',c,h,d))
frame(ws,'D4')
AQF={c:fm for c,h,d,fm in QH}; AQF.update({c:fm for c,h,d,f,fm in QF})

# ---------------- CALC_SE_Q ----------------
ws=wb.create_sheet('CALC_SE_Q')
COLS=[]  # (key, grp, header, desc, formula_template, fmt, kind)
def add(key,grp,h,d,f,fmt='0.0',kind='f'): COLS.append((key,grp,h,d,f,fmt,kind))
IB='INPUT_BULANAN!'
def S_in(col,extra=''): return f'SUMIFS({IB}${col}${DR}:${col},{IB}$V${DR}:$V,[se],{IB}$W${DR}:$W,[kq]{extra})'
AQ='CALC_AHASS_Q!'
def C_aq(flag,q='[kq]'): return f'COUNTIFS({AQ}$B${DR}:$B,[se],{AQ}$C${DR}:$C,{q},{AQ}${flag}${DR}:${flag},1)'
G=lambda x:f'IF([akt]<>1,"",{x})'
add('se','IDENTITAS','SE_ID','= SE ke-n dari MASTER_SE (n = INT((baris−4)/5)+1); 5 baris per SE',f'IFERROR(IF(INDEX(MASTER_SE!$A${DR}:$A,INT((ROW()-{DR})/{SQ})+1)="","",INDEX(MASTER_SE!$A${DR}:$A,INT((ROW()-{DR})/{SQ})+1)),"")','@')
add('nama','IDENTITAS','Nama SE','VLOOKUP SE_ID ke MASTER_SE',f'IF([se]="","",VLOOKUP([se],MASTER_SE!$A${DR}:$D,2,FALSE))','@')
add('md','IDENTITAS','Main Dealer','VLOOKUP SE_ID ke MASTER_SE',f'IF([se]="","",VLOOKUP([se],MASTER_SE!$A${DR}:$D,3,FALSE))','@')
add('reg','IDENTITAS','Region','VLOOKUP SE_ID ke MASTER_SE',f'IF([se]="","",VLOOKUP([se],MASTER_SE!$A${DR}:$D,4,FALSE))','0')
add('kq','IDENTITAS','Kuartal','Slot 0 = Q4 tahun lalu, slot 1–4 = Q1–Q4 PARAM TAHUN',f'IF([se]="","",IF(MOD(ROW()-{DR},{SQ})=0,({PR["TAHUN"]}-1)&"-Q4",{PR["TAHUN"]}&"-Q"&MOD(ROW()-{DR},{SQ})))','@')
add('lab','IDENTITAS','Label','Format dashboard, mis. Q3\'26','IF([se]="","","Q"&RIGHT([kq],1)&"\'"&MID([kq],3,2))','@')
add('kql','IDENTITAS','Kuartal lalu','Kuartal sebelumnya (Q1 → Q4 tahun lalu)','IF([se]="","",IF(RIGHT([kq],1)="1",(LEFT([kq],4)-1)&"-Q4",LEFT([kq],4)&"-Q"&(RIGHT([kq],1)-1)))','@')
add('key','IDENTITAS','Kunci','SE_ID|Kuartal (untuk mencari Overall kuartal lalu)','IF([se]="","",[se]&"|"&[kq])','@')
add('uep','UNIT ENTRY','UE Plan','Σ UE Plan INPUT (SE & kuartal ini)','IF([se]="","",'+S_in('C')+')','#,##0')
add('akt','IDENTITAS','Ada data (1/0)','1 bila Σ UE Plan > 0. Baris 0 dikosongkan & tidak masuk OUTPUT','IF(N([uep])>0,1,0)','0')
add('h123','AHASS','H123 aktif','COUNTIFS MASTER_AHASS: SE_ID, Tipe=H123, Aktif=Y',G(f'COUNTIFS(MASTER_AHASS!$C${DR}:$C,[se],MASTER_AHASS!$D${DR}:$D,"H123",MASTER_AHASS!$E${DR}:$E,"Y")'),'0')
add('h23','AHASS','H23 aktif','COUNTIFS MASTER_AHASS: SE_ID, Tipe=H23, Aktif=Y',G(f'COUNTIFS(MASTER_AHASS!$C${DR}:$C,[se],MASTER_AHASS!$D${DR}:$D,"H23",MASTER_AHASS!$E${DR}:$E,"Y")'),'0')
add('a','AHASS','AHASS aktif (a)','COUNTIFS MASTER_AHASS: SE_ID, Aktif=Y. Penyebut semua porsi',G(f'COUNTIFS(MASTER_AHASS!$C${DR}:$C,[se],MASTER_AHASS!$E${DR}:$E,"Y")'),'0')
def ach(k,nm,cp,ca,grp):
    if k!='ue': add(k+'p',grp,nm+' Plan','Σ Plan INPUT kolom '+cp,G(S_in(cp)),'#,##0')
    add(k+'a',grp,nm+' Aktual','Σ Aktual INPUT kolom '+ca,G(S_in(ca)),'#,##0')
    add(k+'r',grp,'%Ach '+nm,'= Aktual ÷ Plan (kosong bila plan 0)',G(f'IF(N([{k}p])=0,"",[{k}a]/[{k}p])'),'0.0%')
    add('S_'+k,grp,'SKOR '+nm,'VLOOKUP(%Ach; TIER ACH)',G(f'IF([{k}r]="","",VLOOKUP([{k}r],{TR["ACH"]},2,TRUE))'),'0.0','out')
ach('ue','UE','C','D','UNIT ENTRY')
# cluster
def gp(k,nm,grp,cur,prev,tier,dcur,dprev):
    add(k+'n',grp,f'{nm}: jml kini',dcur,G(cur),'0')
    add(k+'l',grp,f'{nm}: jml lalu',dprev,G(prev),'0')
    add(k+'po',grp,f'{nm}: porsi','= jml kini ÷ AHASS aktif',G(f'IFERROR([{k}n]/[a],0)'),'0.0%')
    add(k+'g',grp,f'{nm}: %growth','= kini ÷ lalu − 1 (kosong bila lalu 0)',G(f'IF([{k}l]=0,"",[{k}n]/[{k}l]-1)'),'0.0%')
    add(k+'sg',grp,f'{nm}: skor growth','Porsi ≥100% → 100; lalu=0 → 100 bila kini>0 else 0; growth ≤0 → 0; selain itu VLOOKUP TIER GROWTH',
        G(f'IF([{k}po]>=1,100,IF([{k}l]=0,IF([{k}n]>0,100,0),IF([{k}n]/[{k}l]-1<=0,0,VLOOKUP([{k}n]/[{k}l]-1,{TR["GROWTH"]},2,TRUE))))'),'0')
    add(k+'sp',grp,f'{nm}: skor porsi',f'VLOOKUP(porsi; TIER {tier})',G(f'VLOOKUP([{k}po],{TR[tier]},2,TRUE)'),'0')
    add('S_'+k,grp,f'SKOR {nm}','= 0 bila jml kini 0; selain itu W_GROWTH×skor growth + W_PORSI×skor porsi',
        G(f'IF([{k}n]=0,0,{PR["W_GROWTH"]}*[{k}sg]+{PR["W_PORSI"]}*[{k}sp])'),'0.0','out')
gp('cl','Cluster','UNIT ENTRY',C_aq('P'),C_aq('P','[kql]'),'PORSI_CLUSTER','COUNTIFS CALC_AHASS_Q Flag Cluster=1, kuartal ini','idem, kuartal lalu')
# NMS
for m in (1,2,3):
    hp=f'SUMIFS({IB}$K${DR}:$K,{IB}$V${DR}:$V,[se],{IB}$W${DR}:$W,[kq],{IB}$X${DR}:$X,{m})'
    sd=f'SUMIFS({IB}$L${DR}:$L,{IB}$V${DR}:$V,[se],{IB}$W${DR}:$W,[kq],{IB}$X${DR}:$X,{m})'
    add(f'nms{m}','UNIT ENTRY',f'Deviasi NMS bln-{m}','= |Σ UE HP − Σ SDUE| ÷ Σ SDUE bulan ke-'+str(m)+'; UE HP = 0 → 100%',G(f'IF({hp}=0,1,IFERROR(ABS({hp}-{sd})/{sd},1))'),'0.0%')
add('nmsr','UNIT ENTRY','Rata-rata deviasi NMS','= AVERAGE(bln-1..3)',G('AVERAGE([nms1],[nms2],[nms3])'),'0.0%')
add('S_nms','UNIT ENTRY','SKOR Akurasi NMS','VLOOKUP(rata-rata deviasi; TIER NMS)',G(f'VLOOKUP([nmsr],{TR["NMS"]},2,TRUE)'),'0.0','out')
ach('kpb','KPB','E','F','UNIT ENTRY')
ach('part','Rev Part','G','H','REVENUE'); ach('oli','Rev Oli','I','J','REVENUE')
gp('sa','Sales Ability','REVENUE',C_aq('R'),C_aq('R','[kql]'),'PORSI_UMUM','COUNTIFS CALC_AHASS_Q Flag Sales=1, kuartal ini','idem, kuartal lalu')
def cin(flag,b): return f'COUNTIFS({IB}$V${DR}:$V,[se],{IB}$W${DR}:$W,[kq],{IB}$X${DR}:$X,{b},{IB}${flag}${DR}:${flag},1)'
gp('pit','Pit Prod','CAPACITY',cin('Z',3),cin('Z',2),'PORSI_UMUM','COUNTIFS INPUT Flag Pit=1, bulan ke-3','idem, bulan ke-2 (kuartal sama)')
gp('mek','Mech Prod','CAPACITY',cin('AB',3),cin('AB',2),'PORSI_UMUM','COUNTIFS INPUT Flag Mek=1, bulan ke-3','idem, bulan ke-2 (kuartal sama)')
gp('ic','ICPD','PROMOTION',C_aq('T'),C_aq('T','[kql]'),'PORSI_UMUM','COUNTIFS CALC_AHASS_Q Flag ICPD=1, kuartal ini','idem, kuartal lalu')
add('lw','LCR','LCR: AHASS ada WOS','COUNTIFS CALC_AHASS_Q Ada WOS=1',G(C_aq('J')),'0')
add('lp','LCR','LCR: AHASS produktif','COUNTIFS CALC_AHASS_Q Flag LCR=1',G(C_aq('V')),'0')
add('S_lcr','LCR','SKOR LCR','= MIN(100; produktif ÷ ada WOS × 100); 0 bila tak ada WOS',G('IF([lw]=0,0,MIN(100,[lp]/[lw]*100))'),'0.0','out')
add('S_tr','QUALITY','SKOR Mech Trained','AVERAGEIFS skor Mech Trained AHASS (asumsi A1); kosong bila tak ada data',G(f'IFERROR(AVERAGEIFS({AQ}$M${DR}:$M,{AQ}$B${DR}:$B,[se],{AQ}$C${DR}:$C,[kq]),"")'),'0.0','out')
add('gn','QUALITY','GMB: jml AHASS ≥ batas','COUNTIFS CALC_AHASS_Q Flag GMB=1',G(C_aq('W')),'0')
add('S_gmb','QUALITY','SKOR GMB','= jml ÷ AHASS aktif × 100',G('IFERROR([gn]/[a]*100,0)'),'0.0','out')
add('bn','QUALITY','Bedah: jml AHASS aktif bedah','COUNTIFS CALC_AHASS_Q Flag Bedah=1',G(C_aq('Y')),'0')
add('S_bd','QUALITY','SKOR Bedah AHASS','= jml ÷ AHASS aktif × 100',G('IFERROR([bn]/[a]*100,0)'),'0.0','out')
ORDER=['S_ue','S_cl','S_nms','S_kpb','S_part','S_oli','S_sa','S_pit','S_mek','S_ic','S_lcr','S_tr','S_gmb','S_bd']
SHORT=[it[1] for it in ITEMS]
for i,k in enumerate(ORDER):
    add(f'it{i+1}','SKOR ITEM (ringkas)',f'IT{i+1:02d} {ITEMS[i][0]}','Salinan skor item di atas (urutan = BOBOT)',f'[{k}]','0.0','out')
for kat,_,_ in KATS:
    its=[i for i,it in enumerate(ITEMS) if it[3]==kat]
    num='+'.join(f'N([it{i+1}])*{IW[SHORT[i]]}' for i in its)
    den='+'.join(f'ISNUMBER([it{i+1}])*{IW[SHORT[i]]}' for i in its)
    add('k_'+kat.replace(' ',''),'SKOR KATEGORI',f'KAT {kat}','Rata-rata tertimbang item kategori ini (bobot BOBOT!E; item kosong tidak dihitung): '+', '.join(SHORT[i] for i in its),
        G(f'IFERROR(({num})/({den}),"")'),'0.0','out')
num='+'.join(f'N([k_{k.replace(" ","")}])*{KW[k][0]}*{KW[k][1]}' for k,_,_ in KATS)
den='+'.join(f'ISNUMBER([k_{k.replace(" ","")}])*{KW[k][0]}*{KW[k][1]}' for k,_,_ in KATS)
add('ov','HASIL','OVERALL SCORE','Σ(skor kategori × bobot × Dipakai) ÷ Σ(bobot × Dipakai)',G(f'IFERROR(({num})/({den}),"")'),'0.0','out')
add('ovl','HASIL','Overall kuartal lalu','INDEX/MATCH Kunci SE_ID|Kuartal lalu',G(f'IFERROR(INDEX($[ov:col]${DR}:$[ov:col]${RQ_END},MATCH([se]&"|"&[kql],$[key:col]${DR}:$[key:col]${RQ_END},0)),"")'),'0.0')
add('gr','HASIL','GROWTH','= Overall − Overall kuartal lalu',G('IF(OR([ov]="",[ovl]=""),"",[ov]-[ovl])'),'+0.0;-0.0;0.0','out')
B=PR['BATAS']; Z=PR['ZONA']
add('st','HASIL','Status','Overall (dibulatkan 1 desimal) dibanding PARAM BATAS dan BATAS − ZONA',
    G(f'IF([ov]="","",IF(ROUND([ov],1)>={B},"≥ Batas",IF(ROUND([ov],1)>={B}-{Z},"Mendekati batas","Jauh di bawah batas")))'),'@','out')
add('kd','HASIL','Kuadran','Skor ≥ batas & growth ≥ 0 = Unggul; ≥ batas & < 0 = Waspada; < batas & ≥ 0 = Membaik; < batas & < 0 = Prioritas',
    G(f'IF(OR([ov]="",[gr]=""),"",IF(ROUND([ov],1)>={B},IF(ROUND([gr],1)>=0,"Unggul","Waspada"),IF(ROUND([gr],1)>=0,"Membaik","Prioritas")))'),'@','out')
POS={c[0]:i+1 for i,c in enumerate(COLS)}
import re
def render(f,r):
    f=re.sub(r'\[(\w+):col\]',lambda m:L(POS[m.group(1)]),f)
    return re.sub(r'\[(\w+)\]',lambda m:f'{L(POS[m.group(1)])}{r}',f)
GC={'IDENTITAS':'1F3864','AHASS':'38761D','UNIT ENTRY':'0B5394','REVENUE':'741B47','CAPACITY':'B45F06','PROMOTION':'674EA7','LCR':'134F5C','QUALITY':'7F6000','SKOR ITEM (ringkas)':'274E13','SKOR KATEGORI':'274E13','HASIL':'990000'}
for key,grp,h,d,f,fmt,kind in COLS:
    col=POS[key]; hdr(ws,col,grp,h,d,kind,9 if key not in('nama',) else 24,gcol=GC[grp])
    KAMUS.append(('CALC_SE_Q',L(col),h,d))
frame(ws,'C4')
for r in range(DR,RQ_END+1):
    for key,grp,h,d,f,fmt,kind in COLS:
        c=ws.cell(r,POS[key],F+render(f,r)); c.number_format=fmt
        if kind=='out': c.fill=fill('EAF4E4')
QCOL={k:L(v) for k,v in POS.items()}
NQ=len(COLS)

# ---------------- CALC_SE_BULAN ----------------
ws=wb.create_sheet('CALC_SE_BULAN')
BC=[]
def badd(key,h,d,f,fmt,kind='f'): BC.append((key,h,d,f,fmt,kind))
badd('se','SE_ID','SE ke-n MASTER_SE (12 baris per SE)',f'IFERROR(IF(INDEX(MASTER_SE!$A${DR}:$A,INT((ROW()-{DR})/12)+1)="","",INDEX(MASTER_SE!$A${DR}:$A,INT((ROW()-{DR})/12)+1)),"")','@')
badd('nama','Nama SE','VLOOKUP MASTER_SE',f'IF([se]="","",VLOOKUP([se],MASTER_SE!$A${DR}:$D,2,FALSE))','@')
badd('md','Main Dealer','VLOOKUP MASTER_SE',f'IF([se]="","",VLOOKUP([se],MASTER_SE!$A${DR}:$D,3,FALSE))','@')
badd('reg','Region','VLOOKUP MASTER_SE',f'IF([se]="","",VLOOKUP([se],MASTER_SE!$A${DR}:$D,4,FALSE))','0')
badd('bl','Bulan','DATE(PARAM TAHUN; bulan 1–12; 1)',f'IF([se]="","",DATE({PR["TAHUN"]},MOD(ROW()-{DR},12)+1,1))','mmm yyyy')
def sb(c): return f'SUMIFS({IB}${c}${DR}:${c},{IB}$V${DR}:$V,[se],{IB}$A${DR}:$A,[bl])'
for k,nm,cp,ca in [('ue','UE','C','D'),('kpb','KPB','E','F'),('part','Part','G','H'),('oli','Oli','I','J')]:
    badd(k+'p',nm+' Plan','Σ plan INPUT bulan ini',f'IF([se]="","",{sb(cp)})','#,##0')
    badd(k+'a',nm+' Aktual','Σ aktual INPUT bulan ini',f'IF([se]="","",{sb(ca)})','#,##0')
    badd(k+'r','%Ach '+nm,'= Aktual ÷ Plan',f'IF(N([{k}p])=0,"",[{k}a]/[{k}p])','0.0%')
badd('akt','Ada data (1/0)','1 bila UE Plan > 0','IF(N([uep])>0,1,0)','0')
w=[IW['UE'],IW['KPB'],IW['Part'],IW['Oli']]
badd('ach','PENCAPAIAN TERTIMBANG (%)','= (bUE×%UE + bKPB×%KPB + bPart×%Part + bOli×%Oli) ÷ Σ bobot × 100 (bobot dari BOBOT; tanpa cap)',
     f'IF([akt]<>1,"",IFERROR(({w[0]}*[uer]+{w[1]}*[kpbr]+{w[2]}*[partr]+{w[3]}*[olir])/({w[0]}+{w[1]}+{w[2]}+{w[3]})*100,""))','0.00','out')
BPOS={c[0]:i+1 for i,c in enumerate(BC)}
def brender(f,r): return re.sub(r'\[(\w+)\]',lambda m:f'{L(BPOS[m.group(1)])}{r}',f)
for key,h,d,f,fmt,kind in BC:
    hdr(ws,BPOS[key],'BULANAN',h,d,kind,11 if key!='nama' else 24); KAMUS.append(('CALC_SE_BULAN',L(BPOS[key]),h,d))
frame(ws,'C4')
for r in range(DR,RB_END+1):
    for key,h,d,f,fmt,kind in BC:
        c=ws.cell(r,BPOS[key],F+brender(f,r)); c.number_format=fmt
NB=len(BC)

# ---------------- OUTPUT ----------------
for nm,src,n,end,akt in [('OUTPUT_SE_Q','CALC_SE_Q',NQ,RQ_END,QCOL['akt']),('OUTPUT_SE_BULAN','CALC_SE_BULAN',NB,RB_END,L(BPOS['akt']))]:
    ws=wb.create_sheet(nm); last=L(n)
    ws['A1']=F+f'ARRAYFORMULA({src}!A2:{last}2)'
    ws['A2']=F+f'IFERROR(FILTER({src}!A{DR}:{last}{end},{src}!{akt}{DR}:{akt}{end}=1),"(belum ada data)")'
    for c in range(1,n+1): ws.cell(1,c).fill=fill(C_OUT_H); ws.cell(1,c).font=Font(bold=True,size=9)
    ws.freeze_panes='C2'
    KAMUS.append((nm,'A1/A2','Ekspor ke dashboard',f'Header = baris 2 {src}; data = FILTER baris {src} dengan Ada data = 1'))

# ---------------- CEK_DATA ----------------
ws=wb.create_sheet('CEK_DATA'); title(ws,'PEMERIKSAAN DATA','Semua Status harus OK sebelum dashboard di-refresh.')
for i,(h,w) in enumerate([('No',5),('Pemeriksaan',60),('Hasil',16),('Status',10)],1): hdr(ws,i,'CEK',h,'','f',w)
ws.row_dimensions[3].height=4
IBr=lambda c:f'INPUT_BULANAN!{c}{DR}:{c}'
CK=[('Jumlah baris data di INPUT_BULANAN',f'COUNTA({IBr("B")})','info'),
('Bulan yang sudah terisi',f'IFERROR(TEXTJOIN(", ",TRUE,ARRAYFORMULA(TEXT(SORT(UNIQUE(FILTER({IBr("A")},{IBr("B")}<>""))),"mmm yy"))),"-")','info'),
('Baris dengan Kode AHASS tidak ada di MASTER_AHASS',f'COUNTIF({IBr("V")},"#KODE TIDAK ADA")','zero'),
('Baris dengan Periode kosong',f'COUNTIFS({IBr("B")},"<>",{IBr("A")},"")','zero'),
('Baris duplikat (Kode AHASS + bulan sama)',f'IFERROR(COUNTA({IBr("B")})-COUNTUNIQUE(FILTER({IBr("B")}&"|"&TEXT({IBr("A")},"yyyymm"),{IBr("B")}<>"")),0)','zero'),
('Baris dengan UE Plan kosong / 0',f'COUNTIFS({IBr("B")},"<>",{IBr("C")},0)+COUNTIFS({IBr("B")},"<>",{IBr("C")},"")','zero'),
('Rating GMB di luar 0–5',f'COUNTIF({IBr("R")},">5")+COUNTIF({IBr("R")},"<0")','zero'),
('Bedah AHASS selain 0/1',f'COUNTIFS({IBr("B")},"<>",{IBr("S")},"<>0",{IBr("S")},"<>1",{IBr("S")},"<>")','zero'),
('AHASS di MASTER_AHASS dengan SE_ID tidak dikenal',f'COUNTIF(MASTER_AHASS!F{DR}:F,"#SE TIDAK ADA")','zero'),
('Kode AHASS ganda di MASTER_AHASS',f'IFERROR(COUNTA(MASTER_AHASS!A{DR}:A)-COUNTUNIQUE(MASTER_AHASS!A{DR}:A),0)','zero'),
('SE (dengan data) yang tidak punya AHASS aktif',f'COUNTIFS(CALC_SE_Q!{QCOL["akt"]}{DR}:{QCOL["akt"]}{RQ_END},1,CALC_SE_Q!{QCOL["a"]}{DR}:{QCOL["a"]}{RQ_END},0)','zero'),
('Σ bobot item = bobot kategori (BOBOT)',f'COUNTIF(BOBOT!F{KR0+1}:F{KR0+6},"<>OK")','zero'),
('Jumlah SE × kuartal yang ada datanya',f'COUNTIF(CALC_SE_Q!{QCOL["akt"]}{DR}:{QCOL["akt"]}{RQ_END},1)','info'),
('Jumlah SE di MASTER_SE (kapasitas 200)',f'COUNTA(MASTER_SE!A{DR}:A)','cap')]
for i,(n,f,t) in enumerate(CK):
    rr=DR+i; ws.cell(rr,1,i+1); ws.cell(rr,2,n); ws.cell(rr,3,F+f)
    ws.cell(rr,4,F+(f'IF(C{rr}=0,"OK","CEK")' if t=='zero' else f'IF(C{rr}<=200,"OK","Tambah kapasitas")' if t=='cap' else '"info"'))
    for j in range(1,5): ws.cell(rr,j).border=BD

# ---------------- KAMUS_RUMUS ----------------
ws=wb.create_sheet('KAMUS_RUMUS'); title(ws,'KAMUS RUMUS','Teks rumus diambil langsung dari sel (FORMULATEXT), jadi selalu sama dengan rumus yang berlaku.')
for i,(h,w) in enumerate([('Sheet',16),('Kolom',7),('Nama kolom',26),('Penjelasan',60),('Rumus (baris data pertama)',120)],1): hdr(ws,i,'KAMUS',h,'','f',w)
ws.row_dimensions[3].height=4
for i,(s,c,h,d) in enumerate(KAMUS):
    rr=DR+i; ws.cell(rr,1,s); ws.cell(rr,2,c); ws.cell(rr,3,h); ws.cell(rr,4,('Rumus: '+d[1:].lstrip()) if d.startswith('=') else d).alignment=Alignment(wrap_text=True,vertical='top')
    ref=c.split(':')[0].split('/')[0]
    ref=ref if any(ch.isdigit() for ch in ref) else f'{ref}{DR}'
    ws.cell(rr,5,F+f'IFERROR(FORMULATEXT({s}!{ref}),"")').alignment=Alignment(wrap_text=True,vertical='top')
import re as _re
pat=_re.compile(r"((?:([A-Z_]+)!)?(\$?[A-Z]{1,2}\$?4):(\$?)([A-Z]{1,2}))(?![\$0-9A-Z])")
def bound(f,cur):
    def rep(m):
        sh=m.group(2) or cur
        if sh not in END: raise Exception('no END for '+sh+' in '+f[:120])
        return m.group(1)+'$'+str(END[sh])
    return pat.sub(rep,f)
for ws in wb.worksheets:
    for row in ws.iter_rows():
        for c in row:
            if isinstance(c.value,str) and c.value.startswith('='): c.value=bound(c.value,ws.title)
# perluas grid supaya ARRAYFORMULA/QUERY/FILTER punya ruang
for sh,r,cn in [('INPUT_BULANAN',60003,31),('CALC_AHASS_Q',30003,25),('MASTER_AHASS',6003,8),('OUTPUT_SE_Q',1003,NQ),('OUTPUT_SE_BULAN',2403,NB),('MASTER_SE',DR+NSE-1,4)]:
    wb[sh].cell(r,cn).number_format='General'; wb[sh].cell(r,cn).value=None
    from openpyxl.styles import Font as _F; wb[sh].cell(r,cn).font=_F(size=10)
for r in range(DR,60004): wb['INPUT_BULANAN'].cell(r,2).number_format='@'; wb['INPUT_BULANAN'].cell(r,1).number_format='mmm yyyy'
for r in range(DR,6004): wb['MASTER_AHASS'].cell(r,1).number_format='@'
for r in range(2,2404): wb['OUTPUT_SE_BULAN'].cell(r,5).number_format='yyyy-mm-dd'
wb.save(OUT)
print('ok',NQ,NB,len(KAMUS))
