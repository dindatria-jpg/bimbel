import { demand, field, choice, integer, date, lookup, services, monthlyFees } from './core.js';
export const jakartaDay = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export const paidTotal = bill => bill.payments.reduce((sum,item)=>sum+item.amount,0);
export const managers = user => ['Admin','Owner'].includes(user.role);
export const parentRole = user => user.role==='Ortu/Siswa';
export const legacyLevels = ['TK','SD','SMP','Umum (SMA)'];
export const stateSelect="SELECT revision, payload, (SELECT json_group_array(payload) FROM planet_parent) AS parents, (SELECT json_group_array(payload) FROM planet_student) AS students FROM planet_state WHERE id=1";
export const parentUpsert="INSERT INTO planet_parent(id,payload) SELECT json_extract(value,'$.id'),json_extract(value,'$.payload') FROM json_each(?) WHERE EXISTS (SELECT 1 FROM planet_state WHERE id=1 AND revision=?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload";
export const studentUpsert="INSERT INTO planet_student(id,parent_id,payload) SELECT json_extract(value,'$.id'),json_extract(value,'$.parentId'),json_extract(value,'$.payload') FROM json_each(?) WHERE EXISTS (SELECT 1 FROM planet_state WHERE id=1 AND revision=?) ON CONFLICT(id) DO UPDATE SET parent_id=excluded.parent_id,payload=excluded.payload";
const defaultSubjects = [
  ['Akademik','Matematika'],['Akademik','IPA'],['Akademik','Bahasa Inggris'],['Akademik','Bahasa Indonesia'],
  ['Non-Akademik','Sempoa'],['Non-Akademik','Tahfidz'],['Non-Akademik','Melukis'],['Non-Akademik','Motorik']
];
export const profileDefaults = {
  name:'Planet Education',
  address:'Perum Citra Indah Gang 5 J5, Krapyak, Merbung, Klaten Selatan, Jawa Tengah 57424',
  phone:'6287875959229',
  signer:''
};
export function migrateV21(state) {
  if (state.version===21) return false;
  state.version=21;
  state.parents=[];
  state.expenses=[];
  state.profile={...profileDefaults};
  state.catalog={
    programs:['Akademik','Non-Akademik'],
    levels:['TK','SD','SMP','SMK/SMA','Umum'],
    subjects:defaultSubjects.map(([program,name])=>({id:crypto.randomUUID(),program,name,active:true}))
  };
  state.packages=state.prices.flatMap(price=>[
    {id:crypto.randomUUID(),program:'Akademik',level:price.level==='Umum (SMA)'?'SMK/SMA':price.level,service:'Reguler',rule:'Per bulan',amount:price.regularMin,active:true},
    {id:crypto.randomUUID(),program:'Akademik',level:price.level==='Umum (SMA)'?'SMK/SMA':price.level,service:'Privat',rule:'Per sesi',amount:price.privateMin,active:true}
  ]);
  const owner=state.accounts.find(item=>item.active && item.role==='Admin');
  if (owner) owner.role='Owner';
  for (const item of state.students) {
    const contact=item.parent?.trim();
    if (contact) {
      let parent=state.parents.find(parent=>parent.phone===contact);
      if (!parent) {
        parent={id:crypto.randomUUID(),name:'',phone:contact,address:''};
        state.parents.push(parent);
      }
      item.parent_id=parent.id;
    }
    if (item.level==='Umum (SMA)') item.level='SMK/SMA';
  }
  for (const item of state.accounts) {
    if (item.role==='Ortu/Siswa') item.linkType='student';
  }
  return true;
}
export function studentScope(state,user) {
  if (managers(user)) return new Set(state.students.map(item=>item.id));
  if (parentRole(user)) return new Set(state.students.filter(item=>user.linkType==='parent'?item.parent_id===user.recordId:item.id===user.recordId).map(item=>item.id));
  return new Set(state.sessions.filter(item=>item.mentorId===user.recordId).flatMap(item=>item.studentIds));
}
export const programKind = program => ['Sempoa','Tahfidz','Sanggar Melukis'].includes(program)?'Non-Akademik':program;
function periodDate(registration,offset) {
  const [year,month,day]=registration.split('-').map(Number);
  const end=new Date(Date.UTC(year,month+offset,0)).getUTCDate();
  return new Date(Date.UTC(year,month+offset-1,Math.min(day,end))).toISOString().slice(0,10);
}
function enrollmentBill(student,due,key,extra={}) {
  const plan=student.plan;
  return {id:crypto.randomUUID(),studentId:student.id,level:student.level,service:plan.service,
    unit:plan.amount,units:1,amount:plan.amount,due,description:plan.program+' · '+plan.rule,
    payments:[],transfers:[],autoKey:key,...extra};
}
export function monthlyBills(state,today=jakartaDay()) {
  let changed=false;
  for (const student of state.students) {
    const plan=student.plan;
    if (!plan || plan.rule!=='Per bulan') continue;
    let index=plan.nextMonth??0;
    let due=periodDate(plan.registered,index);
    while (due<=today) {
      const key=plan.id+':month:'+index;
      if (student.active && !state.bills.some(bill=>bill.autoKey===key)) state.bills.push(enrollmentBill(student,due,key));
      index+=1;
      due=periodDate(plan.registered,index);
      changed=true;
    }
    if (index!==(plan.nextMonth??0)) plan.nextMonth=index;
  }
  return changed;
}
export function sessionBills(state,session) {
  for (const studentId of session.studentIds) {
    const student=state.students.find(item=>item.id===studentId);
    const plan=student?.plan;
    if (!plan || plan.rule!=='Per sesi' || plan.service!==session.service || plan.program!==programKind(session.program) || session.date<plan.registered) continue;
    const key=plan.id+':session:'+session.id;
    const matching=state.bills.find(bill=>bill.autoKey===key);
    const attended=session.status==='Terlaksana' && session.attendance[studentId]==='Hadir';
    if (!attended) {
      if (matching && !matching.payments.length && !(matching.transfers??[]).some(transfer=>transfer.status==='Menunggu')) matching.void=true;
      continue;
    }
    if(matching) { matching.void=false; continue; }
    const first=state.bills.find(bill=>bill.autoKey===plan.id+':initial');
    if(first) Object.assign(first,{autoKey:key,sessionId:session.id,draft:true,pendingSession:false,void:false});
    else state.bills.push(enrollmentBill(student,session.date,key,{sessionId:session.id,draft:true}));
  }
}
export function v21Edit(state,user,input,receipt) {
  const {collection,id,values:v}=input;
  if (!['parents','packages','subjects','catalog','profile','expenses','transfer','review','enrollment'].includes(collection)) return false;
  demand(v && typeof v==='object','Data tidak valid.');
  const admin=managers(user);
  if(collection==='transfer') {
    demand(parentRole(user),'Akses ditolak.',403);
    const bill=lookup(state.bills,id,'Tagihan');
    demand(studentScope(state,user).has(bill.studentId) && !bill.void && !bill.pendingSession,'Tagihan tidak tersedia.',403);
    demand(receipt,'Unggah bukti transfer.');
    const transfers=bill.transfers??=[];
    demand(!transfers.some(item=>item.status==='Menunggu'),'Bukti sebelumnya masih diverifikasi.',409);
    transfers.push({id:crypto.randomUUID(),proof:receipt.id,amount:integer(v.amount,1,bill.amount-paidTotal(bill),'Nominal transfer'),date:date(v.date,'Tanggal transfer'),note:field(v.note??'','Catatan',300,false),status:'Menunggu'});
    return true;
  }
  demand(admin,'Akses ditolak.',403);
  if(collection==='review') {
    const bill=lookup(state.bills,id,'Tagihan');
    const transfer=lookup(bill.transfers??[],v.transferId,'Bukti transfer');
    demand(transfer.status==='Menunggu','Bukti sudah diverifikasi.',409);
    const decision=choice(v.decision,['Diterima','Ditolak'],'Keputusan');
    const note=field(v.note??'','Catatan verifikasi',300,decision==='Ditolak');
    if(decision==='Diterima') {
      demand(!bill.void && transfer.amount<=bill.amount-paidTotal(bill),'Nominal melebihi sisa tagihan.');
      bill.payments.push({id:crypto.randomUUID(),date:transfer.date,amount:transfer.amount,note:note||transfer.note,proof:transfer.proof});
      bill.draft=false;
    }
    Object.assign(transfer,{status:decision,reviewNote:note});
    return true;
  }
  if(collection==='profile') {
    const phone=field(v.phone,'WhatsApp',24).replace(/[^0-9]/g,'');
    demand(/^62\d{8,14}$/.test(phone),'Masukkan nomor WhatsApp dengan awalan 62.');
    state.profile={name:field(v.name,'Nama bimbel'),address:field(v.address,'Alamat',250),phone,signer:field(v.signer??'','Penandatangan',120,false)};
    return true;
  }
  if(collection==='catalog') {
    const key=choice(v.kind,['levels','programs'],'Kategori');
    const name=field(v.name,'Nama',60);
    demand(!state.catalog[key].some(item=>item.toLowerCase()===name.toLowerCase()),'Nama sudah tercatat.');
    state.catalog[key].push(name);
    return true;
  }
  if(collection==='enrollment') {
    const student=lookup(state.students,id,'Siswa');
    const item=lookup(state.packages,v.packageId,'Paket harga');
    demand(student.active && (item.active || student.plan?.packageId===item.id) && item.level===student.level,'Paket tidak sesuai dengan jenjang siswa atau tidak aktif.');
    const unchanged=student.plan && student.plan.packageId===item.id && student.plan.registered===v.registered;
    demand(!student.plan || unchanged,'Pendaftaran sudah memiliki paket dan tanggal tetap.');
    const registered=date(v.registered,'Tanggal pendaftaran');
    demand(registered<=jakartaDay(),'Tanggal pendaftaran belum tiba.');
    const amount=v.override===''||v.override==null?item.amount:integer(v.override,0,100000000,'Harga manual');
    const previous=student.plan;
    const plan={id:previous?.id??crypto.randomUUID(),packageId:item.id,registered,program:previous?.program??item.program,service:previous?.service??item.service,rule:previous?.rule??item.rule,amount,nextMonth:previous?.nextMonth??0};
    student.plan=plan;
    if(plan.rule==='Per sesi' && !previous) state.bills.push(enrollmentBill(student,registered,plan.id+':initial',{draft:true,pendingSession:true}));
    if(plan.rule==='Per bulan') monthlyBills(state);
    if(previous) {
      const first=state.bills.find(bill=>bill.autoKey===plan.id+':initial' && bill.pendingSession);
      if(first) Object.assign(first,{unit:amount,amount});
    }
    return true;
  }
  let records, value;
  if(collection==='parents') {
    records=state.parents;
    value={name:field(v.name,'Nama orang tua'),phone:field(v.phone,'Nomor WhatsApp',50),address:field(v.address,'Alamat',300)};
  } else if(collection==='packages') {
    records=state.packages;
    value={program:choice(v.program,state.catalog.programs,'Program'),level:choice(v.level,state.catalog.levels,'Jenjang'),service:choice(v.service,services,'Layanan'),rule:choice(v.rule,['Per sesi','Per bulan'],'Aturan pembayaran'),amount:integer(v.amount,0,100000000,'Harga paket'),active:choice(v.active,['Aktif','Nonaktif'],'Status')==='Aktif'};
    demand(!value.active || !records.some(item=>item.id!==id && item.active && ['program','level','service','rule'].every(key=>item[key]===value[key])),'Paket aktif untuk kombinasi ini sudah ada.');
  } else if(collection==='subjects') {
    records=state.catalog.subjects;
    value={program:choice(v.program,state.catalog.programs,'Program'),name:field(v.name,'Nama mapel'),active:v.active==='Aktif'};
    demand(!records.some(item=>item.id!==id && item.program===value.program && item.name.toLowerCase()===value.name.toLowerCase()),'Mapel sudah ada.');
  } else {
    records=state.expenses;
    value={date:date(v.date,'Tanggal'),category:field(v.category,'Kategori',90),description:field(v.description,'Keterangan',250),amount:integer(v.amount,1,1000000000,'Jumlah pengeluaran')};
  }
  if(id) Object.assign(lookup(records,id,'Data'),value);
  else records.push({id:crypto.randomUUID(),...value});
  return true;
}
export function financialSummary(state,month) {
  const income=state.bills.flatMap(bill=>bill.payments.filter(payment=>payment.date.startsWith(month)).map(payment=>({student:state.students.find(item=>item.id===bill.studentId)?.name??'',date:payment.date,description:bill.description,amount:payment.amount})));
  const expenses=state.expenses.filter(item=>item.date.startsWith(month));
  const fees=monthlyFees(state,month);
  const overdue=state.bills.filter(item=>!item.void && !item.pendingSession && !item.draft && item.due<jakartaDay() && item.amount>paidTotal(item))
    .map(item=>({student:state.students.find(student=>student.id===item.studentId)?.name??'',date:item.due,description:item.description,amount:item.amount-paidTotal(item)}));
  const revenue=income.reduce((total,item)=>total+item.amount,0);
  const outflow=expenses.reduce((total,item)=>total+item.amount,0)+fees.reduce((total,item)=>total+item.total,0);
  return {month,income,expenses,fees,overdue,revenue,outflow,balance:revenue-outflow,active:state.students.filter(item=>item.active).length};
}

