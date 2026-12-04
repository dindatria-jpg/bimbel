import { jakartaDay, paidTotal, managers, parentRole, legacyLevels, migrateV21, studentScope, programKind, monthlyBills, sessionBills, v21Edit, financialSummary } from './v21.js';
import { reportDownload, financeDownload } from './reports.js';
export const defaultPrices = [
  ['TK',150000,250000,50000,75000], ['SD',200000,350000,60000,100000],
  ['SMP',300000,450000,80000,125000], ['Umum (SMA)',400000,600000,100000,150000]
].map(([level,regularMin,regularMax,privateMin,privateMax]) => ({level,regularMin,regularMax,privateMin,privateMax}));
export const services = ['Reguler','Privat'];
const legacyPrograms = ['Sempoa','Tahfidz','Sanggar Melukis'];
const attendance = ['Hadir','Izin','Sakit','Alpa'];
const encoder = new TextEncoder();
const decoder = new TextDecoder();
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
const security = {
  'x-content-type-options':'nosniff','referrer-policy':'strict-origin-when-cross-origin',
  'content-security-policy':"default-src 'self'; img-src 'self' data:; frame-src https://maps.google.com; frame-ancestors 'self'; form-action 'self'; base-uri 'none'",
  'permissions-policy':'camera=(), microphone=(), geolocation=()'
};
export const headers = security;
const json = (data, status = 200) => Response.json(data, {status,headers:{...security,'cache-control':'no-store'}});
class InputError extends Error {
  constructor(message,status=400) { super(message); this.status=status; }
}
export function demand(condition,message,status) {
  if (!condition) throw new InputError(message,status);
}
export function field(value,name,limit=180,required=true) {
  demand(typeof value === 'string' && value.trim().length <= limit && (!required || value.trim()), name+' tidak valid.');
  return value.trim();
}
export function choice(value,list,name) { demand(list.includes(value), name+' tidak valid.'); return value; }
export function integer(value,min,max,name) {
  demand(value !== '' && value !== null && Number.isSafeInteger(Number(value)) && Number(value)>=min && Number(value)<=max,name+' tidak valid.');
  return Number(value);
}
export function date(value,name) {
  demand(typeof value === 'string' && datePattern.test(value) && !Number.isNaN(Date.parse(value)) && new Date(value).toISOString().slice(0,10) === value, name+' tidak valid.');
  return value;
}
function email(value) {
  const result = field(value,'Email',254).toLowerCase();
  demand(/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(result),'Email tidak valid.');
  return result;
}
export function lookup(records,id,name) {
  const result = records.find(record => record.id === id);
  demand(result,name+' tidak ditemukan.');
  return result;
}
const b64 = bytes => btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join(''));
const bytes = value => Uint8Array.from(atob(value), char => char.charCodeAt(0));
async function cryptKey(secret) {
  if (!secret || secret.length < 32) throw new Error('DATA_KEY is missing');
  return crypto.subtle.importKey('raw',await crypto.subtle.digest('SHA-256',encoder.encode(secret)),{name:'AES-GCM'},false,['encrypt','decrypt']);
}
async function encrypt(key,data) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt({name:'AES-GCM',iv},key,encoder.encode(JSON.stringify(data)));
  return b64(iv)+'.'+b64(new Uint8Array(cipher));
}
async function decrypt(key,payload) {
  const [iv,cipher] = payload.split('.');
  return JSON.parse(decoder.decode(await crypto.subtle.decrypt({name:'AES-GCM',iv:bytes(iv)},key,bytes(cipher))));
}
async function loadState(key,stored) {
  const state=stored.payload?await decrypt(key,stored.payload):initial();
  if(state.version===21 && !Array.isArray(state.students)) {
    const decode=column=>Promise.all(JSON.parse(column||'[]').map(value=>decrypt(key,value)));
    [state.parents,state.students]=await Promise.all([decode(stored.parents),decode(stored.students)]);
  }
  return state;
}
async function persistState(store,key,revision,state,receipt=null) {
  const {parents,students,...snapshot}=state;
  const encode=items=>Promise.all(items.map(async item=>({
    id:item.id,parentId:item.parent_id||null,payload:await encrypt(key,item)
  })));
  const [parentRows,studentRows,payload]=await Promise.all([encode(parents),encode(students),encrypt(key,snapshot)]);
  return store.write(revision,payload,receipt,{parents:JSON.stringify(parentRows),students:JSON.stringify(studentRows)});
}
const initial = () => ({accounts:[],students:[],mentors:[],sessions:[],grades:[],bills:[],prices:defaultPrices});
const toMinutes = value => Number(value.slice(0,2))*60+Number(value.slice(3,5));
const overlaps = (a,b) => toMinutes(a.time)<toMinutes(b.time)+b.duration && toMinutes(b.time)<toMinutes(a.time)+a.duration;
function checkSchedule(state, data, id) {
  demand(data.status==='Dibatalkan' || !state.sessions.some(item=>item.id!==id && item.status!=='Dibatalkan' && item.date===data.date && overlaps(item,data) && (item.mentorId===data.mentorId || item.room.toLowerCase()===data.room.toLowerCase() || item.studentIds.some(studentId=>data.studentIds.includes(studentId)))),'Jadwal bentrok dengan pengajar, ruang, atau siswa.',409);
}
const rateAt = (mentor,day) => mentor.rates.filter(rate=>rate.effective<=day).sort((a,b)=>b.effective.localeCompare(a.effective))[0];
export function monthlyFees(state,period) {
  return state.mentors.flatMap(mentor => {
    const monthEnd = new Date(Date.UTC(Number(period.slice(0,4)),Number(period.slice(5,7)),0)).toISOString().slice(0,10);
    const rate = rateAt(mentor,monthEnd);
    const sessions = state.sessions.filter(item=>item.mentorId===mentor.id && item.date.startsWith(period) && item.status==='Terlaksana' && (item.mentorAttendance??'Hadir')==='Hadir');
    if (!rate || (!mentor.active && !sessions.length)) return [];
    const sessionFees = sessions.reduce((total,item)=>{
      const historical = rateAt(mentor,item.date);
      return historical?.scheme==='Per sesi' ? total+(item.service==='Privat' ? historical.privateRate : historical.regularRate) : total;
    },0);
    return [{mentorId:mentor.id,name:mentor.name,scheme:rate.scheme,sessions:sessions.length,total:sessionFees+(rate.scheme==='Per bulan'?rate.regularRate:0)}];
  });
}
function forRole(state,user) {
  if (managers(user)) return state;
  const mentor = user.role==='Pengajar';
  const studentIds=studentScope(state,user);
  const sessions=state.sessions.filter(item=>mentor?item.mentorId===user.recordId:item.studentIds.some(id=>studentIds.has(id)));
  const roster=({id,name,level})=>({id,name,level});
  return {
    sessions:mentor?sessions:sessions.map(item=>{
      const ids=item.studentIds.filter(id=>studentIds.has(id));
      return {...item,studentIds:ids,attendance:Object.fromEntries(ids.map(id=>[id,item.attendance[id]]))};
    }),
    students:state.students.filter(item=>studentIds.has(item.id)).map(({id,name,level,school,program,active,className})=>({id,name,level,school,program,active,className})),
    roster:mentor?state.students.filter(item=>item.active).map(roster):[],
    mentors:state.mentors.filter(item=>mentor?item.id===user.recordId:sessions.some(session=>session.mentorId===item.id)).map(({id,name})=>({id,name})),
    grades:state.grades.filter(item=>studentIds.has(item.studentId) && (!mentor || item.mentorId===user.recordId)),
    bills:mentor?[]:state.bills.filter(item=>studentIds.has(item.studentId) && !item.void && !item.pendingSession).map(({payments,transfers,...item})=>({...item,
      payments:payments.map(({proof,...payment})=>({...payment,proof:Boolean(proof)})),
      transfers:(transfers??[]).map(({proof,...transfer})=>({...transfer,proof:Boolean(proof)}))
    })),
    catalog:state.catalog,profile:state.profile
  };
}
function update(state,user,input,proof) {
  const { collection, values:v, id } = input;
  demand(v && typeof v==='object' && !Array.isArray(v),'Data tidak valid.');
  const admin = managers(user);
  const mentor = user.role==='Pengajar';
  if (v21Edit(state,user,input,proof)) return;
  const programs=[...state.catalog.programs,...legacyPrograms];
  if (collection==='attendance') {
    const item=lookup(state.sessions,id,'Jadwal');
    demand(admin || mentor && item.mentorId===user.recordId,'Akses ditolak.',403);
    const status=choice(v.status,['Dijadwalkan','Terlaksana','Dibatalkan'],'Status sesi');
    checkSchedule(state,{...item,status},id);
    const time=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date());
    demand(!mentor || item.date<jakartaDay() || item.date===jakartaDay() && toMinutes(time)>=toMinutes(item.time)+item.duration,'Kehadiran diisi setelah kelas berlangsung.');
    item.status=status;
    item.mentorAttendance=choice(v.mentorAttendance??'Hadir',attendance,'Kehadiran pengajar');
    item.attendance=Object.fromEntries(item.studentIds.map(studentId=>[studentId,choice(v[studentId]??'', ['',...attendance],'Kehadiran')]));
    sessionBills(state,item);
    return;
  }
  if (collection==='payment') {
    demand(admin,'Akses ditolak.',403);
    const bill=lookup(state.bills,id,'Tagihan');
    demand(!bill.void && !bill.pendingSession,'Tagihan ini belum aktif.');
    const remaining=bill.amount-paidTotal(bill);
    bill.payments.push({id:crypto.randomUUID(),date:date(v.date,'Tanggal bayar'),amount:integer(v.amount,1,remaining,'Nominal pembayaran'),note:field(v.note??'','Catatan',300,false),proof:proof?.id??null});
    bill.draft=false;
    return;
  }
  if (collection==='prices') {
    demand(admin,'Akses ditolak.',403);
    const item=state.prices.find(price=>price.level===id);
    demand(item,'Jenjang tidak valid.');
    item.regularMin=integer(v.regularMin,0,100000000,'Reguler minimum');
    item.regularMax=integer(v.regularMax,item.regularMin,100000000,'Reguler maksimum');
    item.privateMin=integer(v.privateMin,0,100000000,'Privat minimum');
    item.privateMax=integer(v.privateMax,item.privateMin,100000000,'Privat maksimum');
    return;
  }
  demand(['students','mentors','sessions','grades','bills','accounts'].includes(collection),'Jenis data tidak valid.');
  demand(admin || mentor && ['grades','sessions'].includes(collection),'Akses ditolak.',403);
  const records=state[collection];
  const previous=id ? lookup(records,id,'Data') : null;
  let data;
  switch(collection) {
    case 'students': {
      let parentId=v.parent_id||previous?.parent_id||'';
      if(v.newParentName || v.newParentPhone || v.newParentAddress) {
        demand(!parentId,'Pilih profil tersimpan atau isi profil orang tua baru.');
        v21Edit(state,user,{collection:'parents',values:{name:v.newParentName,phone:v.newParentPhone,address:v.newParentAddress}});
        parentId=state.parents.at(-1).id;
      }
      if(parentId) lookup(state.parents,parentId,'Orang tua');
      else demand(previous || v.parent,'Pilih profil orang tua atau isi profil baru.');
      const level=choice(v.level==='Umum (SMA)'?'SMK/SMA':v.level,state.catalog.levels,'Jenjang');
      data={name:field(v.name,'Nama'),level,className:field(v.className??'','Kelas',60,false),school:field(v.school,'Sekolah'),parent_id:parentId,active:v.active==='Aktif',program:choice(v.program,programs,'Program'),needs:field(v.needs??'','Kebutuhan belajar',1000,false)};
      if(!parentId && v.parent) {
        const phone=field(v.parent,'Kontak orang tua');
        const linked=state.parents.find(item=>item.phone===phone)??{id:crypto.randomUUID(),name:'',phone,address:''};
        if(!state.parents.includes(linked)) state.parents.push(linked);
        data.parent_id=linked.id;
      }
      if(v.packageId) {
        const student=previous??{id:crypto.randomUUID(),...data};
        if(!previous) records.push(student);
        else Object.assign(student,data);
        v21Edit(state,user,{collection:'enrollment',id:student.id,values:v});
        return;
      }
      break;
    }
    case 'mentors': {
      data={name:field(v.name,'Nama'),contact:field(v.contact,'Kontak'),subjects:field(v.subjects,'Mapel'),levels:field(v.levels,'Jenjang'),availability:field(v.availability,'Ketersediaan'),active:v.active==='Aktif',rates:[...(previous?.rates??[])]};
      if (v.effective) {
        const effective=date(v.effective,'Tanggal berlaku');
        demand(!data.rates.some(rate=>rate.effective===effective),'Tarif pada tanggal ini sudah tercatat.');
        const scheme=choice(v.scheme,['Per bulan','Per sesi'],'Skema');
        const regularRate=integer(v.regularRate,0,100000000,'Tarif');
        const privateRate=scheme==='Per sesi' ? integer(v.privateRate,0,100000000,'Tarif privat') : regularRate;
        data.rates.push({effective,scheme,regularRate,privateRate});
      }
      demand(data.rates.length,'Masukkan tarif awal pengajar.');
      break;
    }
    case 'sessions': {
      demand(!mentor || !previous,'Pengajar hanya dapat menambah jadwal untuk dirinya. Hubungi admin untuk perubahan.',403);
      const teacher=lookup(state.mentors,mentor?user.recordId:v.mentorId,'Pengajar');
      demand(teacher.active || previous?.mentorId===teacher.id,'Pengajar nonaktif.');
      demand(Array.isArray(v.studentIds) && v.studentIds.length,'Pilih minimal satu siswa.');
      const studentIds=[...new Set(v.studentIds)];
      studentIds.forEach(studentId=>{
        const student=lookup(state.students,studentId,'Siswa');
        demand(student.active || previous?.studentIds.includes(studentId),'Siswa nonaktif.');
      });
      demand(typeof v.time==='string' && timePattern.test(v.time),'Waktu tidak valid.');
      data={date:date(v.date,'Tanggal'),time:v.time,duration:integer(v.duration,1,720,'Durasi'),service:choice(v.service,services,'Layanan'),program:choice(v.program,programs,'Program'),mentorId:teacher.id,room:field(v.room,'Ruang'),studentIds,subject:field(v.subject??'','Mapel',180,false),status:choice(admin&&v.status?v.status:previous?.status??'Dijadwalkan',['Dijadwalkan','Terlaksana','Dibatalkan'],'Status sesi'),mentorAttendance:previous?.mentorAttendance,attendance:Object.fromEntries(studentIds.map(studentId=>[studentId,previous?.attendance[studentId]??'']))};
      if(previous?.status==='Terlaksana') demand(data.status==='Terlaksana' && ['date','time','duration','service','program','mentorId','room','subject'].every(key=>(previous[key]??'')===data[key]) && JSON.stringify(previous.studentIds)===JSON.stringify(data.studentIds),'Selesaikan koreksi status di Absensi sebelum menjadwal ulang sesi terlaksana.');
      demand(toMinutes(data.time)+data.duration<=1440,'Sesi harus selesai pada tanggal yang sama.');
      checkSchedule(state,data,id);
      break;
    }
    case 'grades': {
      const teacherId=mentor?user.recordId:v.mentorId;
      lookup(state.mentors,teacherId,'Pengajar');
      lookup(state.students,v.studentId,'Siswa');
      demand(!mentor || (!previous || previous.mentorId===teacherId) && state.sessions.some(item=>item.mentorId===teacherId && item.studentIds.includes(v.studentId) && programKind(item.program)===programKind(v.program) && item.status!=='Dibatalkan'),'Siswa dan program harus sesuai jadwal pengajar.',403);
      const type=choice(v.type,['Angka','Huruf','Narasi'],'Format nilai');
      const note=field(v.note??'','Catatan pengajar',2000,type==='Narasi');
      data={studentId:v.studentId,mentorId:teacherId,program:choice(v.program,programs,'Program'),subject:field(v.subject,'Mapel/bidang'),date:date(v.date,'Tanggal'),type,value:type==='Angka'?integer(v.value,0,100,'Nilai'):type==='Huruf'?choice(v.value,['A','B+','B','B-','C'],'Nilai'):'',note};
      break;
    }
    case 'bills': {
      const student=lookup(state.students,v.studentId,'Siswa');
      demand(!previous || previous.studentId===student.id,'Siswa pada tagihan yang sudah dibuat tidak dapat diubah.');
      const service=choice(v.service,services,'Layanan');
      const level=previous?.level??student.level;
      demand(!previous?.autoKey,'Tagihan otomatis mengikuti aturan pendaftaran.');
      const price=state.prices.find(item=>item.level===(['SMK/SMA','Umum'].includes(level)?legacyLevels.at(-1):level));
      const min=price?(service==='Reguler'?price.regularMin:price.privateMin):0;
      const unit=v.unit==='' || v.unit==null ? min : integer(v.unit,0,100000000,'Tarif satuan');
      const units=integer(v.units,1,120,'Jumlah');
      const payments=previous?.payments??[];
      demand(unit*units>=payments.reduce((total,payment)=>total+payment.amount,0),'Total tagihan di bawah jumlah yang sudah dibayar.');
      data={studentId:student.id,level,service,unit,units,amount:unit*units,due:date(v.due,'Jatuh tempo'),description:field(v.description,'Keterangan'),payments,transfers:previous?.transfers??[]};
      break;
    }
    case 'accounts': {
      const address=email(v.email);
      const role=choice(v.role,user.role==='Owner'?['Owner','Admin','Pengajar','Ortu/Siswa']:['Admin','Pengajar','Ortu/Siswa'],'Peran');
      demand(previous?.role!=='Owner' || user.role==='Owner' && previous.id===user.id && role==='Owner','Hanya pemilik dapat mengelola akun Owner.',403);
      demand(role!=='Owner' || previous?.id===user.id,'Peran Owner melekat pada akun pemilik.',403);
      demand(!records.some(item=>item.email===address && item.id!==id),'Email sudah terdaftar.');
      demand(!previous || previous.id!==user.id || (role===user.role && address===user.email && v.active==='Aktif'),'Akun admin Anda sendiri tidak dapat dinonaktifkan atau diubah perannya.');
      const linkType=role==='Ortu/Siswa'?choice(v.linkType??'student',['parent','student'],'Jenis profil'):null;
      if (role==='Pengajar' || linkType) lookup(role==='Pengajar'?state.mentors:linkType==='parent'?state.parents:state.students,v.recordId,'Profil tertaut');
      data={email:address,role,recordId:role==='Pengajar'||linkType?v.recordId:'',linkType,active:v.active==='Aktif',identity:previous?.email===address?previous.identity:null};
      break;
    }
  }
  if (previous) Object.assign(previous,data);
  else records.push({id:crypto.randomUUID(),...data});
}
function proofFrom(value) {
  if (!value) return null;
  demand(typeof value.data==='string' && value.data.length<=1000000 && /^[A-Za-z0-9+/]+={0,2}$/.test(value.data),'Bukti bayar maksimal 700 KB.');
  const type=choice(value.type,['image/jpeg','image/png','image/webp','application/pdf'],'Jenis bukti bayar');
  const raw=bytes(value.data);
  const prefix=String.fromCharCode(...raw.subarray(0,12));
  const matches=type==='application/pdf'?prefix.startsWith('%PDF-'):type==='image/png'?prefix.startsWith('\x89PNG\r\n\x1a\n'):type==='image/jpeg'?raw[0]===255&&raw[1]===216&&raw[2]===255:prefix.startsWith('RIFF')&&prefix.endsWith('WEBP');
  demand(matches && raw.length<=700000,'Format atau ukuran bukti bayar tidak sesuai.');
  return {id:crypto.randomUUID(),type,data:value.data};
}
async function equal(a,b) {
  if (typeof a!=='string' || typeof b!=='string') return false;
  const [first,second]=await Promise.all([a,b].map(value=>crypto.subtle.digest('SHA-256',encoder.encode(value))));
  return new Uint8Array(first).reduce((difference,element,index)=>difference|(element^new Uint8Array(second)[index]),0)===0;
}
export async function api(request,store,settings) {
  const url=new URL(request.url);
  const route=url.pathname;
  try {
    if (route==='/api/prices' && request.method==='GET' && !settings.dataKey) return json(defaultPrices);
    if (request.method==='POST') {
      demand(request.headers.get('origin')===url.origin,'Asal permintaan tidak diizinkan.',403);
      demand(request.headers.get('content-type')?.startsWith('application/json'),'Format permintaan tidak valid.',415);
    }
    const key=await cryptKey(settings.dataKey);
    let stored=await store.read();
    let state=await loadState(key,stored);
    for(let retry=0;;retry+=1) {
      const migrated=migrateV21(state);
      const due=monthlyBills(state);
      if(!migrated && !due) break;
      if(await persistState(store,key,stored.revision,state)) {
        stored={revision:stored.revision+1};
        break;
      }
      demand(retry<3,'Data berubah. Muat ulang halaman.',409);
      stored=await store.read();
      state=await loadState(key,stored);
    }
    if (route==='/api/billing/sync' && request.method==='POST') return json({ok:true,date:jakartaDay()});
    if (route==='/api/prices' && request.method==='GET') return json(state.prices);
    if (route==='/api/profile' && request.method==='GET') {
      const {name,address,phone}=state.profile;
      return json({name,address,phone});
    }
    const identity=await settings.identity(request);
    const user=identity && state.accounts.find(item=>item.active && item.email===identity.email && (!item.identity || item.identity===identity.id));
    if (route==='/api/panel' && request.method==='GET') {
      if (!user) return json({login:settings.login,setup:state.accounts.length===0,mode:settings.mode,identityEmail:identity?.email??null,demoRoles:settings.demoRoles?.(request)});
      return json({user:{email:user.email,role:user.role,recordId:user.recordId,linkType:user.linkType},data:forRole(state,user),mode:settings.mode,logout:settings.logout});
    }
    if (route==='/api/setup' && request.method==='POST') {
      demand(!state.accounts.length,'Admin awal sudah dibuat.',409);
      const input=await request.json();
      demand(await equal(input.key,settings.setupKey),'Kunci penyiapan tidak sesuai.',403);
      demand(settings.mode==='local' || identity,'Masuk dengan akun ChatGPT terlebih dahulu.',401);
      const id=crypto.randomUUID();
      state.accounts.push({id,email:identity?.email??email(input.email),active:true,role:'Owner',recordId:'',identity:identity?.id??null});
      demand(await persistState(store,key,stored.revision,state),'Data berubah. Muat ulang halaman.',409);
      return json({ok:true});
    }
    demand(user,'Akses portal belum diberikan.',403);
    if (route==='/api/fees' && request.method==='GET') {
      demand(managers(user)||user.role==='Pengajar','Akses ditolak.',403);
      const period=url.searchParams.get('month');
      date(period+'-01','Bulan');
      return json(monthlyFees(state,period).filter(item=>managers(user)||item.mentorId===user.recordId));
    }
    if (route.startsWith('/api/finance') && request.method==='GET') {
      demand(user.role==='Owner','Akses ditolak.',403);
      const period=url.searchParams.get('month');
      date(period+'-01','Bulan');
      const report=financialSummary(state,period);
      if(route==='/api/finance') return json(report);
      const format=choice(url.searchParams.get('format'),['pdf','xlsx'],'Format laporan');
      return financeDownload(report,state.profile,format);
    }
    if (route==='/api/report.pdf' && request.method==='GET') {
      const studentId=url.searchParams.get('student');
      demand(studentScope(state,user).has(studentId),'Akses rapor ditolak.',403);
      const from=date(url.searchParams.get('from'),'Awal periode');
      const to=date(url.searchParams.get('to'),'Akhir periode');
      demand(from<=to,'Rentang tanggal tidak valid.');
      const student=lookup(state.students,studentId,'Siswa');
      const mentor=user.role==='Pengajar';
      const grades=state.grades.filter(item=>item.studentId===studentId && item.date>=from && item.date<=to && (!mentor||item.mentorId===user.recordId));
      const sessions=state.sessions.filter(item=>item.studentIds.includes(studentId) && item.date>=from && item.date<=to && item.status==='Terlaksana' && (!mentor||item.mentorId===user.recordId));
      return reportDownload({student,from,to,grades,sessions,profile:state.profile,watermark:parentRole(user)});
    }
    if (route.startsWith('/api/proof/') && request.method==='GET') {
      demand(managers(user),'Akses ditolak.',403);
      const id=route.split('/').at(-1);
      demand(state.bills.some(bill=>[...bill.payments,...(bill.transfers??[])].some(payment=>payment.proof===id)),'Bukti tidak ditemukan.',404);
      const item=await decrypt(key,await store.readProof(id));
      return new Response(bytes(item.data),{headers:{...security,'content-type':item.type,'content-disposition':'attachment','cache-control':'no-store'}});
    }
    if (route==='/api/edit' && request.method==='POST') {
      const raw=await request.text();
      demand(raw.length<=1030000,'Permintaan terlalu besar.',413);
      const input=JSON.parse(raw);
      const proof=input.values?.proof && (input.collection==='payment' && managers(user) || input.collection==='transfer' && parentRole(user)) ? proofFrom(input.values.proof) : null;
      update(state,user,input,proof);
      if (identity && !user.identity) user.identity=identity.id;
      const receipt=proof ? {id:proof.id,payload:await encrypt(key,proof)} : null;
      demand(await persistState(store,key,stored.revision,state,receipt),'Data berubah. Muat ulang lalu coba lagi.',409);
      return json({ok:true});
    }
    return json({error:'Halaman tidak ditemukan.'},404);
  } catch(error) {
    if (error instanceof InputError || error instanceof SyntaxError) return json({error:error instanceof SyntaxError?'Data permintaan tidak valid.':error.message},error.status??400);
    console.error('Planet Education API:',error.message);
    return json({error:'Layanan sementara tidak tersedia.'},503);
  }
}
