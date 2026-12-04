const reportEncoder=new TextEncoder();
const numberFormat=new Intl.NumberFormat('id-ID');
const attendanceLabels=['Hadir','Izin','Sakit','Alpa'];
const amountLabel=amount=>'Rp '+numberFormat.format(amount);
const xmlEscape=value=>String(value).replace(/[<>&"']/g,character=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[character]));
function download(body,type,file) {
  return new Response(body,{headers:{
    'content-type':type,'content-disposition':'attachment; filename="'+file+'"',
    'cache-control':'private, no-store','x-content-type-options':'nosniff'
  }});
}
function latin(value) {
  return String(value).replace(/[–—]/g,'-').replace(/[\u2018\u2019]/g,"'").replace(/[\u201c\u201d]/g,'"').normalize('NFKC').replace(/[^\x20-\x7e\xa0-\xff\n]/g,'?');
}
function pdfText(value) {
  return '['+Array.from(latin(value).replace(/\n/g,' '),symbol=>symbol.charCodeAt().toString(16).padStart(2,'0')).join('').replace(/^(.+)$/,'<$1>')+'] TJ';
}
function wrapped(value,width) {
  const lines=[];
  for(const paragraph of latin(value).split('\n')) {
    let remaining=paragraph.trim();
    while(remaining.length>width) {
      const whitespace=remaining.lastIndexOf(' ',width);
      const split=whitespace>0?whitespace:width;
      lines.push(remaining.slice(0,split));
      remaining=remaining.slice(split).trimStart();
    }
    if(remaining) lines.push(remaining);
  }
  return lines;
}
function pdfDocument({profile,title,subtitle,sections,watermark=false,signature=false}) {
  const width=595,height=842;
  const pages=[];
  let line, y;
  const text=(x,y,size,value,font='F1')=>line.push('BT /'+font+' '+size+' Tf 1 0 0 1 '+x+' '+y+' Tm '+pdfText(value)+' ET');
  const color=value=>line.push(value+' rg');
  const rectangle=(x,y,w,h)=>line.push([x,y,w,h].join(' ')+' re f');
  function newPage() {
    line=[];
    pages.push(line);
    if(watermark) {
      line.push('q 0.87 0.89 0.96 rg 0.88 0.47 -0.47 0.88 145 274 cm');
      text(0,0,44,'SALINAN RAPOR','F2');
      line.push('Q');
    }
    color('0.06 0.09 0.39');
    rectangle(0,725,width,117);
    color('1 1 1');
    text(47,803,21,profile.name,'F2');
    [profile.address,'WhatsApp +'+profile.phone].flatMap(item=>wrapped(item,94)).slice(0,3).forEach((value,index)=>text(47,782-13*index,9,value));
    text(47,741,15,title,'F2');
    color('0.13 0.17 0.31');
    y=702;
    wrapped(subtitle,77).forEach(value=>{ text(47,y,11,value); y-=16; });
    y-=13;
  }
  function sectionHeader(value) {
    color('0.90 0.93 0.99');
    rectangle(47,y-5,501,21);
    color('0.10 0.16 0.49');
    text(56,y+2,11,value,'F2');
    y-=25;
  }
  newPage();
  for(const group of sections) {
    if(y<104) newPage();
    sectionHeader(group.title);
    for(const item of group.rows) {
      const heading=wrapped(item[0],73);
      const details=wrapped(item[1]??'',88);
      if(y-15*(Math.min(heading.length,3)+(details.length?1:0))<69) {
        newPage();
        sectionHeader(group.title+' (lanjutan)');
      }
      let offset=0;
      const rows=[...heading.map(value=>({value,bold:true})),...details.map(value=>({value,bold:false}))];
      while(offset<rows.length) {
        if(y<69) { newPage(); sectionHeader(group.title+' (lanjutan)'); }
        const row=rows[offset++];
        color('0.13 0.17 0.31');
        text(row.bold?48:59,y,row.bold?11:10,row.value,row.bold?'F2':'F1');
        y-=15;
      }
      y-=8;
    }
    y-=10;
  }
  if(signature && profile.signer) {
    if(y<155) newPage();
    color('0.13 0.17 0.31');
    text(340,y-8,10,'Penanggung Jawab Planet Education');
    text(340,y-66,11,profile.signer,'F2');
    y-=80;
  }
  const objects=['','<< /Type /Catalog /Pages 2 0 R >>','',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'];
  const kids=[];
  pages.forEach((commands,index)=>{
    commands.push('0.72 0.76 0.86 rg 47 51 501 0.7 re f','0.29 0.33 0.48 rg');
    commands.push('BT /F1 9 Tf 1 0 0 1 47 34 Tm '+pdfText(profile.name)+' ET');
    commands.push('BT /F1 9 Tf 1 0 0 1 456 34 Tm '+pdfText('Halaman '+(index+1)+' / '+pages.length)+' ET');
    const content=commands.join('\n')+'\n';
    const id=objects.length;
    kids.push(id+' 0 R');
    objects.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+width+' '+height+'] /Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents '+(id+1)+' 0 R >>');
    objects.push('<< /Length '+content.length+' >>\nstream\n'+content+'endstream');
  });
  objects[2]='<< /Type /Pages /Count '+kids.length+' /Kids ['+kids.join(' ')+'] >>';
  let output='%PDF-1.4\n';
  const offsets=['0000000000 65535 f \n'];
  objects.slice(1).forEach((value,index)=>{
    offsets.push(String(output.length).padStart(10,'0')+' 00000 n \n');
    output+=(index+1)+' 0 obj\n'+value+'\nendobj\n';
  });
  const start=output.length;
  output+='xref\n0 '+offsets.length+'\n'+offsets.join('')+'trailer\n<< /Size '+offsets.length+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n';
  return reportEncoder.encode(output);
}
export function reportDownload({student,from,to,grades,sessions,profile,watermark}) {
  const totals=Object.fromEntries(attendanceLabels.map(status=>[status,sessions.filter(item=>item.attendance[student.id]===status).length]));
  const gradeRows=grades.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(item=>[
    item.subject+' | '+item.date+' | '+item.program,
    (item.type==='Narasi'?'':item.type+': '+item.value)+(item.note?(item.type==='Narasi'?'':'\n')+item.note:'')
  ]);
  const bytes=pdfDocument({profile,title:'Rapor Perkembangan Belajar',
    subtitle:student.name+' | '+student.level+(student.className?' | '+student.className:'')+'\nPeriode '+from+' sampai '+to,
    sections:[
      {title:'Rekapan Kehadiran',rows:[[attendanceLabels.map(status=>status+': '+totals[status]).join('   |   ')]]},
      {title:'Penilaian per Mata Pelajaran',rows:gradeRows.length?gradeRows:[['Belum ada penilaian pada periode ini.']]}
    ],signature:true,watermark});
  return download(bytes,'application/pdf','rapor-'+from+'-'+to+'.pdf');
}
function crc32(bytes) {
  let crc=0xffffffff;
  for (const byte of bytes) {
    crc^=byte;
    for(let index=0;index<8;index+=1) crc=(crc>>>1)^((crc&1)?0xedb88320:0);
  }
  return (crc^0xffffffff)>>>0;
}
function zip(files) {
  const chunks=[],directory=[];
  let offset=0, directorySize=0;
  for(const [name,content] of Object.entries(files)) {
    const path=reportEncoder.encode(name);
    const body=reportEncoder.encode(content);
    const local=new Uint8Array(30+path.length);
    const central=new Uint8Array(46+path.length);
    const l=new DataView(local.buffer), c=new DataView(central.buffer);
    l.setUint32(0,0x04034b50,true); l.setUint16(4,20,true);
    c.setUint32(0,0x02014b50,true); c.setUint16(4,20,true); c.setUint16(6,20,true);
    const checksum=crc32(body);
    l.setUint32(14,checksum,true); l.setUint32(18,body.length,true); l.setUint32(22,body.length,true); l.setUint16(26,path.length,true);
    c.setUint32(16,checksum,true); c.setUint32(20,body.length,true); c.setUint32(24,body.length,true); c.setUint16(28,path.length,true); c.setUint32(42,offset,true);
    local.set(path,30); central.set(path,46);
    chunks.push(local,body); directory.push(central);
    offset+=local.length+body.length; directorySize+=central.length;
  }
  const end=new Uint8Array(22), e=new DataView(end.buffer);
  e.setUint32(0,0x06054b50,true); e.setUint16(8,directory.length,true); e.setUint16(10,directory.length,true); e.setUint32(12,directorySize,true); e.setUint32(16,offset,true);
  const result=new Uint8Array(offset+directorySize+22);
  let cursor=0;
  for (const chunk of [...chunks,...directory,end]) { result.set(chunk,cursor); cursor+=chunk.length; }
  return result;
}
function spreadsheet(sheets) {
  const main='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const pkg='http://schemas.openxmlformats.org/package/2006/relationships';
  const names=Object.keys(sheets);
  const relationship=(id,type,target)=>'<Relationship Id="'+id+'" Type="'+rel+'/'+type+'" Target="'+target+'"/>';
  const files={
    '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+names.map((_,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>',
    '_rels/.rels':'<Relationships xmlns="'+pkg+'">'+relationship('rId1','officeDocument','xl/workbook.xml')+'</Relationships>',
    'xl/_rels/workbook.xml.rels':'<Relationships xmlns="'+pkg+'">'+names.map((_,i)=>relationship('rId'+(i+1),'worksheet','worksheets/sheet'+(i+1)+'.xml')).join('')+'</Relationships>',
    'xl/workbook.xml':'<workbook xmlns="'+main+'" xmlns:r="'+rel+'"><sheets>'+names.map((name,i)=>'<sheet name="'+xmlEscape(name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>'
  };
  names.forEach((name,index)=>{
    const rows=sheets[name].map((row,position)=>'<row r="'+(position+1)+'">'+row.map((value,column)=>{
      const id=String.fromCharCode(65+column)+(position+1);
      return typeof value==='number'?'<c r="'+id+'"><v>'+value+'</v></c>':'<c r="'+id+'" t="inlineStr"><is><t xml:space="preserve">'+xmlEscape(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'')+'</t></is></c>';
    }).join('')+'</row>').join('');
    files['xl/worksheets/sheet'+(index+1)+'.xml']='<worksheet xmlns="'+main+'"><cols><col min="1" max="1" width="24" customWidth="1"/><col min="2" max="4" width="30" customWidth="1"/></cols><sheetData>'+rows+'</sheetData></worksheet>';
  });
  return zip(files);
}
export function financeDownload(report,profile,format) {
  const {month,income,expenses,fees,overdue,revenue,outflow,balance,active}=report;
  if(format==='xlsx') return download(spreadsheet({
    Ringkasan:[['Periode',month],['Pendapatan',revenue],['Pengeluaran dan fee',outflow],['Selisih',balance],['Siswa aktif',active]],
    Pendapatan:[['Tanggal','Siswa','Keterangan','Nominal'],...income.map(item=>[item.date,item.student,item.description,item.amount])],
    Pengeluaran:[['Tanggal','Kategori','Keterangan','Nominal'],...expenses.map(item=>[item.date,item.category,item.description,item.amount])],
    'Fee Pengajar':[['Pengajar','Skema','Sesi','Nominal'],...fees.map(item=>[item.name,item.scheme,item.sessions,item.total])],
    Tunggakan:[['Jatuh tempo','Siswa','Keterangan','Sisa'],...overdue.map(item=>[item.date,item.student,item.description,item.amount])]
  }),'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet','keuangan-'+month+'.xlsx');
  const groups=[
    ['Pendapatan',income.map(item=>[item.student+' | '+amountLabel(item.amount),item.date+' | '+item.description])],
    ['Pengeluaran Operasional',expenses.map(item=>[item.category+' | '+amountLabel(item.amount),item.date+' | '+item.description])],
    ['Fee Pengajar',fees.map(item=>[item.name+' | '+amountLabel(item.total),item.scheme+' | '+item.sessions+' sesi'])],
    ['Tunggakan Aktif',overdue.map(item=>[item.student+' | '+amountLabel(item.amount),item.date+' | '+item.description])]
  ];
  const bytes=pdfDocument({profile,title:'Laporan Keuangan',subtitle:'Periode '+month,sections:[
    {title:'Ringkasan',rows:[['Pendapatan: '+amountLabel(revenue)],['Pengeluaran dan fee: '+amountLabel(outflow)],['Selisih: '+amountLabel(balance)],['Siswa aktif: '+active]]},
    ...groups.map(([title,rows])=>({title,rows:rows.length?rows:[['Belum ada data.']]}))
  ]});
  return download(bytes,'application/pdf','keuangan-'+month+'.pdf');
}

