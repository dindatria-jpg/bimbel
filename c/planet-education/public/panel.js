const byId = id => document.getElementById(id);
const content = byId('content');
const tabs = byId('tabs');
const subtabs = byId('subtabs');
const sidebar = byId('sidebar');
const portalHeading = byId('portal-heading');
const status = byId('status');
const account = byId('account');
const currentDay = () => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
const money = amount => 'Rp '+new Intl.NumberFormat('id-ID').format(amount);
const services = ['Reguler','Privat'];
const states = ['Aktif','Nonaktif'];
const statuses = ['Dijadwalkan','Terlaksana','Dibatalkan'];
const navIconPaths = {
  home:'M3 10.5 12 3l9 7.5M5 9v11a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9',
  people:'M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2M13 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0ZM21 21v-2a4 4 0 0 0-3-3.9M16 3.6a3.5 3.5 0 0 1 0 6.8',
  book:'M12 6a7 7 0 0 0-5-2H3v15h4a7 7 0 0 1 5 2 7 7 0 0 1 5-2h4V4h-4a7 7 0 0 0-5 2Zm0 0v15',
  wallet:'M20 9V7a2 2 0 0 0-2-2H6a3 3 0 0 0 0 6h14M3 8v9a3 3 0 0 0 3 3h12a2 2 0 0 0 2-2v-1m1-6h-5a3 3 0 0 0 0 6h5v-6Zm-5 3h.01',
  settings:'M3 6h5m4 0h9M3 12h10m4 0h4M3 18h5m4 0h9M12 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm5 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Zm-5 6a2 2 0 1 1-4 0 2 2 0 0 1 4 0Z'
};
let portal, data, user, selected='overview';
const isManager=()=>['Owner','Admin'].includes(user.role);
const programOptions=()=>[...data.catalog.programs,...new Set([...data.sessions,...data.grades].map(item=>item.program).filter(program=>!data.catalog.programs.includes(program)))];
const availableSubjects=()=>Array.from(new Set(data.catalog.subjects.filter(item=>item.active).map(item=>item.name)));
const parentName=id=>data.parents?.find(item=>item.id===id)?.name||'Belum dilengkapi';
const input = (name,label,type='text',options={}) => ({name,label,type,...options});
const select = (name,label,options,extra={}) => input(name,label,'select',{options,...extra});
const textareaField = (name,label,required=false) => input(name,label,'textarea',{required});
const named = records => records.map(record=>[record.id,record.name]);
const mentorName = id => data.mentors.find(item=>item.id===id)?.name??'—';
const studentName = id => data.students.find(item=>item.id===id)?.name??'—';
function node(tag, properties={}, ...children) {
  const item = document.createElement(tag);
  Object.assign(item,properties);
  item.append(...children.flat().filter(child=>child!==null&&child!==undefined));
  return item;
}
function action(label, handler, className='outline') {
  const button = node('button',{className,type:'button',textContent:label});
  button.addEventListener('click',handler);
  return button;
}
function navIcon(name) {
  const namespace='http://www.w3.org/2000/svg';
  const svg=document.createElementNS(namespace,'svg');
  const attributes={class:'portal-nav-icon',viewBox:'0 0 24 24',fill:'none',stroke:'currentColor','stroke-width':'1.75','stroke-linecap':'round','stroke-linejoin':'round','aria-hidden':'true',focusable:'false'};
  for(const [key,value] of Object.entries(attributes)) svg.setAttribute(key,value);
  const path=document.createElementNS(namespace,'path');
  path.setAttribute('d',navIconPaths[name]);
  svg.append(path);
  return svg;
}
function notice(message='',success=false) {
  status.textContent=message;
  status.classList.toggle('ok',success);
}
async function request(path,values) {
  const response=await fetch(path,values===undefined?{}:{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(values)});
  const result=await response.json();
  if (!response.ok) throw new Error(result.error||'Permintaan gagal.');
  return result;
}
function box(...children) { return node('section',{className:'panel-box'},...children); }
function field(spec,value) {
  const {name,label,type,options,multiple,required=true,min,max,placeholder,accept,list}=spec;
  let control;
  if (type==='select') {
    control=node('select',{name,multiple:Boolean(multiple),required});
    if (!multiple) control.add(new Option('Pilih '+label.toLowerCase(),''));
    const current=new Set(Array.isArray(value)?value:[value??'']);
    options.forEach(option=>{
      const [key,title]=Array.isArray(option)?option:[option,option];
      control.add(new Option(title,key,false,current.has(key)));
    });
  } else {
    control=node(type==='textarea'?'textarea':'input',{name,required});
    if(type!=='textarea') control.type=type;
    if(type!=='file') control.value=value??'';
    if(min!==undefined) control.min=min;
    if(max!==undefined) control.max=max;
    if(placeholder) control.placeholder=placeholder;
    if(accept) control.accept=accept;
  }
  if(list?.length) {
    const id='suggestions-'+name+'-'+Math.random().toString(36).slice(2);
    control.setAttribute('list',id);
    return node('label',{},label,control,node('datalist',{id},list.map(value=>new Option(value))));
  }
  return node('label',{},label,control);
}
function form(fields, values, submitLabel, submit) {
  const button=node('button',{className:'button',type:'submit',textContent:submitLabel});
  const element=node('form',{},node('div',{className:'panel-row'},fields.map(spec=>field(spec,values[spec.name]))),button);
  if(element.elements.type && fields.some(spec=>spec.name==='value')) {
    const label=element.elements.value.closest('label');
    function formatGrade() {
      const previous=label.querySelector('input,select').value;
      const type=element.elements.type.value;
      const replacement=type==='Huruf'?select('value','Nilai huruf',['A','B+','B','B-','C']):input('value','Nilai 0–100','number',{min:0,max:100,required:type==='Angka'});
      label.replaceChildren(...field(replacement,previous).childNodes);
      label.hidden=type==='Narasi';
      element.elements.note.required=type==='Narasi';
    }
    element.elements.type.addEventListener('change',formatGrade);
    formatGrade();
  }
  element.addEventListener('submit',async event=>{
    event.preventDefault();
    notice();
    button.disabled=true;
    try {
      const raw=new FormData(element);
      const result=Object.fromEntries(raw);
      for(const definition of fields) if(definition.multiple) result[definition.name]=raw.getAll(definition.name);
      await submit(result);
    } catch(error) { notice(error.message); }
    finally { button.disabled=false; }
  });
  return element;
}
function table(columns, rows) {
  if (!rows.length) return node('p',{className:'muted',textContent:'Belum ada data untuk ditampilkan.'});
  const head=node('thead',{},node('tr',{},columns.map(title=>node('th',{scope:'col',textContent:title}))));
  const body=node('tbody',{},rows.map(values=>node('tr',{},values.map(value=>node('td',{},value??'—')))));
  return node('div',{className:'table-wrap'},node('table',{},head,body));
}
function setPage(heading,...children) {
  portalHeading.textContent=heading;
  content.replaceChildren(...children.flat().filter(child=>child!==null&&child!==undefined));
}
async function refresh() {
  portal=await request('/api/panel');
  user=portal.user;
  data=portal.data;
  render();
}
function localLogin(setup) {
  account.replaceChildren(node('a',{href:'/',className:'login-link',textContent:'Beranda'}));
  portalHeading.textContent='Masuk ke portal';
  const login=form([input('email','Email','email'),input('password','Kata sandi','password')],{},'Masuk',async values=>{
    await request('/api/login',values);
    selected='overview';
    await refresh();
    portalHeading.focus();
  });
  login.className='login-form';
  const {email,password}=login.elements;
  email.autocomplete='username';
  password.autocomplete='current-password';
  password.id='login-password';
  const passwordLabel=password.closest('label');
  const toggle=action('Lihat',()=>{
    const visible=password.type==='password';
    password.type=visible?'text':'password';
    toggle.textContent=visible?'Sembunyikan':'Lihat';
  },'login-password-toggle');
  toggle.setAttribute('aria-controls',password.id);
  const passwordRow=node('div',{className:'login-password'});
  password.replaceWith(passwordRow);
  passwordRow.append(password,toggle);
  const label=node('label',{htmlFor:password.id,textContent:'Kata sandi'});
  passwordLabel.replaceWith(node('div',{className:'login-password-field'},label,passwordRow));
  const submit=login.querySelector('[type=submit]');
  let latestSelection=0;
  const labels={admin:'Admin demo',parent:'Orang tua demo',owner:'Pemilik demo',mentor:'Pengajar demo',student:'Siswa demo'};
  const roles=portal.setup?[]:(portal.demoRoles??[]).filter(role=>Object.hasOwn(labels,role));
  const demo=roles.length?node('section',{className:'login-demo'},
    node('h2',{textContent:'Coba akun demo'}),
    node('p',{textContent:'Pilih peran untuk mengisi formulir.'}),
    node('div',{className:'login-demo-grid'},roles.map(role=>action(labels[role],async()=>{
      const selection=++latestSelection;
      submit.disabled=true;
      notice();
      try {
        const values=await request('/api/demo-login',{role});
        if (selection!==latestSelection || !login.isConnected) return;
        email.value=values.email;
        password.value=values.password;
        password.type='password';
        toggle.textContent='Lihat';
        submit.disabled=false;
        submit.focus();
      } catch(error) {
        if (selection===latestSelection && login.isConnected) notice(error.message);
      } finally {
        if (selection===latestSelection) submit.disabled=false;
      }
    },'outline')))
  ):null;
  const card=node('div',{className:'login-card'},
    portalHeading,
    status,login,demo,
    node('p',{className:'login-registration'},'Belum punya akun? ',
      node('a',{href:'/#daftar',className:'login-link',textContent:'Lihat pendaftaran siswa'}))
  );
  content.replaceChildren(card,...setup);
}
function renderLogin() {
  tabs.replaceChildren();
  subtabs.replaceChildren();
  sidebar.hidden=true;
  document.body.classList.toggle('login-page',portal.mode==='local');
  portalHeading.textContent='Portal Planet Education';
  account.replaceChildren();
  const blocks=[];
  if (portal.setup) {
    const fields=[input('key','Kunci penyiapan','password')];
    if (portal.mode==='local') fields.unshift(input('email','Email admin','email'));
    if (portal.mode==='local'||portal.identityEmail) blocks.push(box(node('h2',{textContent:'Buat admin awal'}),form(fields,{},'Aktifkan Admin',async values=>{
      await request('/api/setup',values);
      await refresh();
      notice('Admin awal sudah dibuat.',true);
    })));
  }
  if (portal.mode==='local') {
    localLogin(blocks);
    return;
  }
  if (!portal.identityEmail) blocks.push(box(node('p',{textContent:'Gunakan akun ChatGPT dengan email yang terdaftar di Planet Education.'}),node('a',{href:portal.login,target:'_top',className:'button',textContent:'Masuk dengan ChatGPT'})));
  else if (!portal.setup) blocks.push(box(node('p',{textContent:portal.identityEmail+' belum memiliki akses. Hubungi admin Planet Education.'})));
  setPage('Akses portal',...blocks);
}
function overview() {
  if(user.role==='Owner') { ownerDashboard(); return; }
  const today=currentDay();
  const upcoming=data.sessions.filter(item=>item.status==='Dijadwalkan'&&item.date>=today).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time));
  const activeBills=data.bills.filter(item=>!item.void&&!item.pendingSession&&item.amount>item.payments.reduce((sum,payment)=>sum+payment.amount,0));
  const items=[['Jadwal mendatang',upcoming.length],['Siswa aktif',data.students.filter(item=>item.active).length],['Penilaian',data.grades.length]];
  if(user.role!=='Pengajar') items.push(['Tagihan aktif',activeBills.length]);
  const notifications=[];
  if(isManager()) notifications.push(['Bukti transfer menunggu',activeBills.flatMap(item=>item.transfers??[]).filter(item=>item.status==='Menunggu').length,'bills']);
  if(user.role==='Pengajar') notifications.push(['Absensi belum lengkap',data.sessions.filter(item=>item.date<=today&&item.status!=='Dibatalkan'&&item.studentIds.some(id=>!item.attendance[id])).length,'attendance']);
  if(user.role==='Ortu/Siswa') notifications.push(['Tunggakan',activeBills.filter(item=>!item.draft&&item.due<today).length,'bills']);
  setPage('Ringkasan',metrics(items),box(node('h2',{textContent:'Notifikasi'}),notifications.length?node('div',{className:'actions'},notifications.map(([label,total,target])=>action(label+' · '+total,()=>visit(target)))):node('p',{textContent:'Tidak ada notifikasi.'})),box(node('h2',{textContent:'Jadwal mendatang'}),table(['Tanggal','Waktu','Program','Ruang'],upcoming.slice(0,7).map(item=>[item.date,item.time,item.program,item.room]))));
}
function editor(title,fields,values,collection,id) {
  return box(node('h2',{textContent:title}),form(fields,values,'Simpan',async result=>{
    if (result.proof instanceof File) {
      if (result.proof.size>700000) throw new Error('Bukti bayar maksimal 700 KB.');
      if (result.proof.size) {
        const file=result.proof;
        const bytes=new Uint8Array(await file.arrayBuffer());
        let binary='';
        for(let index=0;index<bytes.length;index+=8192) binary+=String.fromCharCode(...bytes.subarray(index,index+8192));
        result.proof={type:file.type,data:btoa(binary)};
      } else delete result.proof;
    }
    await request('/api/edit',{collection,id,values:result});
    await refresh();
    notice('Data tersimpan.',true);
  }));
}
function editArea() {
  const element=node('div',{className:'editor'});
  return {element,show(card){element.replaceChildren(card);element.scrollIntoView({block:'nearest'});element.querySelector('input,select,textarea')?.focus({preventScroll:true});}};
}
function crud(title,collection,heading,fields,columns,row,format=item=>item) {
  const area=editArea();
  const edit=item=>area.show(editor((item?'Ubah ':'Tambah ')+heading,fields(item),format(item??{}),collection,item?.id));
  setPage(title,action('Tambah '+heading,()=>edit(null),'button'),area.element,box(table([...columns,'Aksi'],data[collection].map(item=>[...row(item),action('Ubah',()=>edit(item))]))));
}
function students() {
  const area=editArea();
  const edit=item=>{
    const providers=data.parents.map(parent=>[parent.id,(parent.name||'Nama belum dilengkapi')+' · '+parent.phone]);
    const fields=[input('name','Nama siswa'),select('level','Jenjang',data.catalog.levels),input('className','Kelas','text',{required:false}),input('school','Sekolah'),select('parent_id','Profil orang tua',providers,{required:false}),select('active','Status',states),select('program','Program',programOptions()),textareaField('needs','Kebutuhan belajar')];
    const packages=data.packages.filter(pack=>pack.active);
    if(!item) fields.push(input('newParentName','Nama orang tua baru','text',{required:false}),input('newParentPhone','Nomor WA orang tua baru','tel',{required:false}),textareaField('newParentAddress','Alamat orang tua baru'),select('packageId','Paket dan aturan pembayaran',packages.map(pack=>[pack.id,packageName(pack)]),{required:false}),input('registered','Tanggal pendaftaran','date',{required:false}),input('override','Harga manual (opsional)','number',{min:0,required:false}));
    area.show(editor(item?'Ubah siswa':'Tambah siswa',fields,{...item,active:item?.active===false?'Nonaktif':'Aktif',registered:currentDay()},'students',item?.id));
  };
  const enroll=item=>{
    const packages=data.packages.filter(pack=>pack.level===item.level&&(pack.active||pack.id===item.plan?.packageId));
    area.show(editor('Aturan pembayaran '+item.name,[
      select('packageId','Paket harga',packages.map(pack=>[pack.id,packageName(pack)])),
      input('registered','Tanggal pendaftaran','date'),
      input('override','Harga manual (opsional)','number',{min:0,required:false})
    ],item.plan?{...item.plan,override:item.plan.amount}:{registered:currentDay()},'enrollment',item.id));
  };
  setPage('Siswa & Orang Tua',node('div',{className:'actions'},action('Tambah siswa',()=>edit(null),'button'),action('Kelola orang tua',()=>visit('parents'))),area.element,box(table(['Nama','Jenjang / Kelas','Sekolah','Orang Tua','Program','Pembayaran','Status','Aksi'],data.students.map(item=>[
    item.name,item.level+' / '+(item.className||'—'),item.school,parentName(item.parent_id),item.program,item.plan?item.plan.rule+' · '+money(item.plan.amount):'Belum diatur',item.active?'Aktif':'Nonaktif',node('div',{className:'actions'},action('Ubah',()=>edit(item)),action('Atur tagihan',()=>enroll(item)))
  ]))));
}
function parents() {
  crud('Data Orang Tua','parents','orang tua',()=>[input('name','Nama orang tua'),input('phone','Nomor WhatsApp','tel'),textareaField('address','Alamat',true)],
    ['Nama','WhatsApp','Alamat','Anak'],item=>[item.name||'Belum dilengkapi',item.phone,item.address||'—',data.students.filter(student=>student.parent_id===item.id).map(student=>student.name).join(', ')||'—']);
}
function mentors() {
  crud('Data Pengajar','mentors','pengajar',item=>[
    input('name','Nama pengajar'),input('contact','Kontak'),input('subjects','Mapel / bidang'),input('levels','Jenjang diajar'),input('availability','Ketersediaan jadwal'),select('active','Status',states),input('effective',item?'Tanggal berlaku tarif baru (opsional)':'Tanggal berlaku tarif awal','date',{required:!item}),select('scheme','Skema tarif',['Per bulan','Per sesi'],{required:!item}),input('regularRate','Tarif bulanan / sesi reguler','number',{min:0,required:!item}),input('privateRate','Tarif sesi privat','number',{min:0,required:false})
  ],['Nama','Kontak','Mapel / Bidang','Jenjang','Ketersediaan','Status','Riwayat tarif'],item=>[item.name,item.contact,item.subjects,item.levels,item.availability,item.active?'Aktif':'Nonaktif',
    node('details',{},node('summary',{textContent:item.rates.length+' tarif'}),...item.rates.slice().sort((a,b)=>b.effective.localeCompare(a.effective)).map(rate=>node('p',{textContent:rate.effective+' · '+rate.scheme+' · '+money(rate.regularRate)+(rate.scheme==='Per sesi'?' / Privat '+money(rate.privateRate):'')})))],
  item=>({...item,active:item.active===false?'Nonaktif':'Aktif',effective:item.id?'':currentDay(),scheme:item.id?'':'Per bulan',regularRate:item.id?'':1000000}));
}
const calendar={view:'Bulan',day:currentDay()};
const localDate=day=>new Date(day+'T00:00:00Z');
const dayKey=date=>date.toISOString().slice(0,10);
const shiftDay=(value,offset)=>{
  const day=localDate(value);
  day.setUTCDate(day.getUTCDate()+offset);
  return dayKey(day);
};
const dateText=(day,options)=>new Intl.DateTimeFormat('id-ID',{timeZone:'UTC',...options}).format(localDate(day));
const monthEnd=month=>dayKey(new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5,7)),0)));
function reportPeriod(values) {
  if(values.period==='Kustom') {
    if(!values.from||!values.to||values.from>values.to) throw new Error('Isi rentang tanggal yang valid.');
    return {from:values.from,to:values.to};
  }
  if(!values.month) throw new Error('Pilih bulan acuan.');
  if(values.period==='Bulanan') return {from:values.month+'-01',to:monthEnd(values.month)};
  const year=values.month.slice(0,4);
  return Number(values.month.slice(5,7))<=6?{from:year+'-01-01',to:year+'-06-30'}:{from:year+'-07-01',to:year+'-12-31'};
}
function attendSession(item,area) {
  const fields=[select('status','Status sesi',statuses),select('mentorAttendance','Kehadiran pengajar',['Hadir','Izin','Sakit','Alpa']),...item.studentIds.map(id=>select(id,studentName(id),['Hadir','Izin','Sakit','Alpa'],{required:false}))];
  area.show(editor('Catat kehadiran '+item.date,fields,{...item.attendance,status:item.status==='Dijadwalkan'?'Terlaksana':item.status,mentorAttendance:item.mentorAttendance??'Hadir'},'attendance',item.id));
}
function schedule() {
  const area=editArea();
  const canCreate=user.role!=='Ortu/Siswa';
  const today=currentDay();
  const holder=node('div',{className:'calendar'});
  const edit=(item,day=calendar.day)=>{
    const selected=new Set(item?.studentIds??[]);
    const roster=isManager()?data.students:data.roster;
    area.show(editor(item?'Ubah atau jadwal ulang':'Tambah jadwal',[
      input('date','Tanggal','date'),input('time','Waktu (WIB)','time'),input('duration','Durasi (menit)','number',{min:1,max:720}),
      select('service','Layanan',services),select('program','Program',programOptions()),input('subject','Mapel','text',{list:availableSubjects(),required:false}),
      ...(isManager()?[select('mentorId','Pengajar',named(data.mentors.filter(person=>person.active||person.id===item?.mentorId)))]:[]),
      input('room','Ruang kelas'),select('studentIds','Siswa',named(roster.filter(person=>person.active!==false||selected.has(person.id))),{multiple:true}),
      ...(item&&isManager()?[select('status','Status sesi',statuses)]:[])
    ],item??{date:day,time:'10:00',duration:60,service:'Reguler',program:'Akademik'},'sessions',item?.id));
  };
  const details=item=>{
    area.show(box(node('h2',{textContent:(item.subject||item.program)+' · '+item.service}),
      node('p',{textContent:item.date+' · '+item.time+' WIB · '+item.duration+' menit · '+item.room}),
      node('p',{textContent:'Pengajar '+mentorName(item.mentorId)+' · '+item.status}),
      node('p',{textContent:'Siswa '+item.studentIds.map(studentName).join(', ')}),
      node('div',{className:'actions'},isManager()?action('Ubah jadwal',()=>edit(item)):null,canCreate?action('Kehadiran',()=>attendSession(item,area)):null)));
  };
  const byDate=new Map();
  for(const session of data.sessions.slice().sort((a,b)=>a.time.localeCompare(b.time))) {
    if(!byDate.has(session.date)) byDate.set(session.date,[]);
    byDate.get(session.date).push(session);
  }
  const eventButton=item=>{
    const type=item.program==='Non-Akademik'||['Sempoa','Tahfidz','Sanggar Melukis'].includes(item.program)?'nonacad':item.service==='Privat'?'private':'regular';
    const category=type==='nonacad'?'Non-Akademik':item.service;
    const brief=item.time+' '+(item.subject||item.program);
    const button=action(brief,()=>details(item),'calendar-event '+type+(item.status==='Dibatalkan'?' cancelled':''));
    button.append(node('small',{textContent:category+' · '+item.status}));
    button.title=item.room;
    return button;
  };
  function move(direction) {
    if(calendar.view==='Bulan') {
      const first=localDate(calendar.day.slice(0,7)+'-01');
      first.setUTCMonth(first.getUTCMonth()+direction);
      calendar.day=dayKey(first);
    } else calendar.day=shiftDay(calendar.day,direction*(calendar.view==='Minggu'?7:1));
    draw(direction<0?'previous':'next');
  }
  function draw(focusKey) {
    const month=calendar.day.slice(0,7);
    const start=calendar.view==='Bulan'?month+'-01':calendar.day;
    const monday=shiftDay(start,-((localDate(start).getUTCDay()+6)%7));
    const title=calendar.view==='Bulan'?dateText(start,{month:'long',year:'numeric'}):calendar.view==='Hari'?dateText(start,{weekday:'long',day:'numeric',month:'long',year:'numeric'}):dateText(monday,{day:'numeric',month:'short'})+' – '+dateText(shiftDay(monday,6),{day:'numeric',month:'short',year:'numeric'});
    const viewButtons=['Bulan','Minggu','Hari'].map(view=>{
      const button=action(view,()=>{calendar.view=view;draw(view);},'chip');
      button.dataset.calendarControl=view;
      button.setAttribute('aria-pressed',String(view===calendar.view));
      return button;
    });
    const previous=action('Sebelumnya',()=>move(-1));
    const reset=action('Hari ini',()=>{calendar.day=today;draw('today');});
    const next=action('Berikutnya',()=>move(1));
    previous.dataset.calendarControl='previous';
    reset.dataset.calendarControl='today';
    next.dataset.calendarControl='next';
    const toolbar=node('div',{className:'calendar-toolbar'},
      node('div',{className:'calendar-period'},previous,reset,next),
      node('h2',{textContent:title}),node('div',{className:'calendar-views'},viewButtons));
    const dayCell=(day,weekly=false)=>{
      const muted=calendar.view==='Bulan'&&!day.startsWith(month);
      const dayLabel=weekly?dateText(day,{weekday:'short',day:'numeric'}):String(Number(day.slice(-2)));
      const chooseDay=()=>{calendar.day=day;if(canCreate) edit(null,day);else{calendar.view='Hari';draw(day);}};
      const dateButton=action(dayLabel,chooseDay,'calendar-date');
      dateButton.dataset.calendarControl=day;
      dateButton.setAttribute('aria-label',(canCreate?'Tambah jadwal ':'Lihat jadwal ')+dateText(day,{weekday:'long',day:'numeric',month:'long',year:'numeric'}));
      if(day===today) dateButton.setAttribute('aria-current','date');
      return node('div',{className:'calendar-day'+(muted?' outside':'')},dateButton,(byDate.get(day)??[]).map(eventButton));
    };
    let grid;
    if(calendar.view==='Bulan') {
      const count=Math.ceil((Number(monthEnd(month).slice(-2))+(localDate(start).getUTCDay()+6)%7)/7)*7;
      grid=node('div',{className:'calendar-grid month-view'},
        ['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(label=>node('span',{className:'calendar-weekday',textContent:label})),
        Array.from({length:count},(_,index)=>dayCell(shiftDay(monday,index))));
    } else {
      const range=calendar.view==='Minggu'?Array.from({length:7},(_,index)=>shiftDay(monday,index)):[start];
      grid=node('div',{className:'calendar-grid '+(range.length===7?'week-view':'day-view')},range.map(day=>dayCell(day,true)));
    }
    const legend=node('div',{className:'calendar-legend'},...[['regular','Reguler'],['private','Privat'],['nonacad','Non-Akademik']].map(([type,label])=>node('span',{className:'calendar-event '+type,textContent:label})));
    const hint=calendar.view==='Hari'?null:node('p',{className:'calendar-scroll-hint',textContent:'Geser kalender untuk melihat tanggal lain.'});
    const scroll=node('div',{className:'calendar-scroll',tabIndex:0,role:'region',ariaLabel:'Kalender kelas'},grid);
    holder.replaceChildren(...[toolbar,hint,scroll,legend].filter(Boolean));
    if(focusKey) holder.querySelector('[data-calendar-control="'+focusKey+'"]')?.focus();
  }
  setPage('Jadwal & Kelas',canCreate?action('Tambah jadwal',()=>edit(null),'button'):null,area.element,holder);
  draw();
}
function attendanceView() {
  const area=editArea();
  const canEdit=user.role!=='Ortu/Siswa';
  const view=node('div',{className:'panel-box'});
  const types=['Kelas','Rekapan'];
  let active='Kelas';
  const switcher=node('div',{className:'actions'},types.map(viewName=>{
    const button=action(viewName,()=>{active=viewName;renderView();},'chip');
    button.dataset.view=viewName;
    return button;
  }));
  function renderView() {
    switcher.querySelectorAll('button').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.view===active)));
    const month=currentDay().slice(0,7);
    const output=node('div',{className:'recap-output'});
    if(active==='Kelas') {
      const rows=data.sessions.filter(item=>item.date<=currentDay()).slice().sort((a,b)=>(b.date+b.time).localeCompare(a.date+a.time)).map(item=>[
        item.date+' '+item.time,item.subject||item.program,item.room,mentorName(item.mentorId),item.mentorAttendance??'—',item.studentIds.map(id=>studentName(id)+' · '+(item.attendance[id]||'Belum diisi')).join(', '),item.status,...(canEdit?[action('Isi absensi',()=>attendSession(item,area))]:[])
      ]);
      view.replaceChildren(table(['Jadwal','Mapel','Ruang','Pengajar','Absensi Pengajar','Absensi Siswa','Status',...(canEdit?['Aksi']:[])],rows));
      return;
    }
    const states=['Hadir','Izin','Sakit','Alpa'];
    const roomOptions=[...new Set(data.sessions.map(item=>item.room))].sort();
    const filter=form([
      input('month','Bulan','month',{required:false}),select('room','Ruang kelas',roomOptions,{required:false}),
      select('mentor','Pengajar',named(data.mentors),{required:false}),select('student','Siswa',named(data.students),{required:false}),select('className','Kelas siswa',[...new Set(data.students.map(item=>item.className).filter(Boolean))].sort(),{required:false})
    ],{month},'Terapkan filter',async values=>show(values));
    function show(values) {
      const sessions=data.sessions.filter(item=>(!values.month||item.date.startsWith(values.month))&&(!values.room||item.room===values.room)&&(!values.mentor||item.mentorId===values.mentor));
      const totals=new Map();
      const teachers=new Map();
      for(const item of sessions) {
        if(item.status==='Dibatalkan') continue;
        const teacher=teachers.get(item.mentorId)??{Hadir:0,Izin:0,Sakit:0,Alpa:0,'Belum diisi':0};
        if(!values.student||item.studentIds.includes(values.student)) teacher[item.mentorAttendance||(item.status==='Terlaksana'?'Hadir':'Belum diisi')]+=1;
        teachers.set(item.mentorId,teacher);
        for(const id of item.studentIds) {
          if(values.student&&id!==values.student || values.className&&data.students.find(student=>student.id===id)?.className!==values.className) continue;
          const counts=totals.get(id)??{Hadir:0,Izin:0,Sakit:0,Alpa:0};
          const status=item.attendance[id];
          if(item.status==='Terlaksana'&&states.includes(status)) counts[status]+=1;
          totals.set(id,counts);
        }
      }
      output.replaceChildren(
        node('h2',{textContent:'Kehadiran siswa'}),
        table(['Siswa',...states],[...totals].map(([id,counts])=>[studentName(id),...states.map(label=>counts[label])])),
        isManager()?node('div',{},node('h2',{textContent:'Kehadiran pengajar'}),table(['Pengajar',...states,'Belum diisi'],[...teachers].map(([id,counts])=>[mentorName(id),...states.map(label=>counts[label]),counts['Belum diisi']]))):null
      );
    }
    show({month});
    view.replaceChildren(filter,output);
  }
  setPage('Absensi & Rekapan',switcher,area.element,view);
  renderView();
}


function grades() {
  const area=editArea();
  const canEdit=user.role!=='Ortu/Siswa';
  const edit=item=>area.show(editor(item?'Ubah nilai':'Tambah nilai',[
    select('studentId','Siswa',named(data.students)),
    ...(isManager()?[select('mentorId','Pengajar',named(data.mentors))]:[]),
    select('program','Program',programOptions()),input('subject','Mapel / bidang','text',{list:availableSubjects()}),input('date','Tanggal','date'),select('type','Format penilaian',['Angka','Huruf','Narasi']),
    input('value','Nilai','text',{required:false}),textareaField('note','Catatan pengajar')
  ],item??{date:currentDay(),program:'Akademik',type:'Angka'},'grades',item?.id));
  const output=box();
  const report=form([
    select('student','Siswa',named(data.students),{required:false}),select('program','Program',programOptions(),{required:false}),input('subject','Mapel / bidang','text',{required:false}),
    input('month','Bulan','month',{required:false}),input('from','Tanggal awal','date',{required:false}),input('to','Tanggal akhir','date',{required:false})
  ],{},'Terapkan filter',async filter=>show(filter));
  function show(filter={}) {
    if(filter.from && filter.to && filter.from>filter.to) throw new Error('Tanggal awal harus sebelum tanggal akhir.');
    const rows=data.grades.filter(item=>
      (!filter.student||item.studentId===filter.student) && (!filter.program||item.program===filter.program) &&
      (!filter.subject||item.subject.toLowerCase().includes(filter.subject.trim().toLowerCase())) &&
      (!filter.month||item.date.startsWith(filter.month)) && (!filter.from||item.date>=filter.from) && (!filter.to||item.date<=filter.to)
    ).sort((a,b)=>b.date.localeCompare(a.date)).map(item=>[item.date,studentName(item.studentId),item.program,item.subject,item.type,String(item.value||item.value===0?item.value:'—'),item.note||'—',...(canEdit?[action('Ubah',()=>edit(item))]:[])]);
    output.replaceChildren(table(['Tanggal','Siswa','Program','Mapel / Bidang','Format','Nilai','Catatan',...(canEdit?['Aksi']:[])],rows));
  }
  show();
  const downloadForm=form([
    select('student','Siswa',named(data.students)),
    select('period','Periode',['Bulanan','Semester','Kustom']),
    input('month','Bulan acuan','month',{required:false}),
    input('from','Tanggal awal kustom','date',{required:false}),
    input('to','Tanggal akhir kustom','date',{required:false})
  ],{student:data.students.length===1?data.students[0].id:'',period:'Bulanan',month:currentDay().slice(0,7)},'Download PDF',async values=>{
    const params=new URLSearchParams(reportPeriod(values));
    params.set('student',values.student);
    location.assign('/api/report.pdf?'+params);
  });
  setPage('Penilaian & Rapor',canEdit?action('Tambah nilai',()=>edit(null),'button'):null,area.element,box(node('h2',{textContent:'Filter riwayat progres'}),report,action('Bersihkan filter',()=>{report.reset();show();})),box(node('h2',{textContent:'Unduh rapor siswa'}),downloadForm),output);
}
function packageName(item) {
  return [item.program,item.level,item.service,item.rule,money(item.amount)].join(' · ');
}
const proofField=()=>input('proof','Bukti transfer, maks. 700 KB','file',{required:false,accept:'image/jpeg,image/png,image/webp,application/pdf'});
function bills() {
  const area=editArea();
  const admin=isManager();
  const edit=item=>area.show(editor(item?'Ubah tagihan manual':'Buat tagihan manual',[
    select('studentId','Siswa',named(data.students)),select('service','Layanan',services),input('units','Jumlah bulan / sesi','number',{min:1,max:120}),
    input('unit','Tarif satuan','number',{min:0,required:false}),input('due','Jatuh tempo','date'),input('description','Keterangan')
  ],item??{units:1,service:'Reguler',due:currentDay()},'bills',item?.id));
  const payment=(item,remaining)=>area.show(editor(admin?'Catat pembayaran':'Unggah bukti transfer',[
    input('date','Tanggal transfer','date'),input('amount','Nominal','number',{min:1,max:remaining}),
    {...proofField(),required:!admin},textareaField('note','Catatan')
  ],{date:currentDay(),amount:remaining},admin?'payment':'transfer',item.id));
  const review=(bill,transfer)=>{
    const binding=node('input',{type:'hidden',name:'transferId',value:transfer.id});
    const card=editor('Verifikasi transfer '+money(transfer.amount),[
      select('decision','Keputusan',['Diterima','Ditolak']),textareaField('note','Catatan verifikasi')
    ],{decision:'Diterima'},'review',bill.id);
    card.querySelector('form').append(binding);
    card.prepend(node('a',{href:'/api/proof/'+transfer.proof,textContent:'Unduh bukti transfer'}));
    area.show(card);
  };
  const records=data.bills.filter(item=>!item.void).slice().sort((a,b)=>b.due.localeCompare(a.due)).map(item=>{
    const total=item.payments.reduce((sum,record)=>sum+record.amount,0);
    const balance=item.amount-total;
    const pending=(item.transfers??[]).some(transfer=>transfer.status==='Menunggu');
    const label=item.pendingSession?'Draf · menunggu sesi':balance===0?'Lunas':pending?'Verifikasi transfer':!item.draft&&item.due<currentDay()?'Tunggakan':item.draft?'Draf sesi':total?'Dibayar sebagian':'Belum dibayar';
    const payments=node('details',{},node('summary',{textContent:item.payments.length+' pembayaran, '+(item.transfers??[]).length+' bukti'}),
      ...item.payments.map(record=>node('p',{},record.date+' · '+money(record.amount)+(record.note?' · '+record.note:''),admin&&record.proof?node('a',{href:'/api/proof/'+record.proof,textContent:' · Unduh bukti'}):null)),
      ...(item.transfers??[]).map(record=>node('p',{},record.date+' · '+money(record.amount)+' · '+record.status+(record.reviewNote?' · '+record.reviewNote:''),admin&&record.status==='Menunggu'?action('Verifikasi',()=>review(item,record)):null))
    );
    const parent=data.parents?.find(person=>person.id===data.students.find(student=>student.id===item.studentId)?.parent_id);
    let number=parent?.phone.replace(/[^0-9]/g,'')??'';
    if(number.startsWith('0')) number='62'+number.slice(1);
    const message='Halo '+(parent?.name||'Bapak/Ibu')+', pengingat tagihan '+data.profile.name+' untuk '+studentName(item.studentId)+' ('+item.description+'), sisa '+money(balance)+', jatuh tempo '+item.due+'.';
    return [studentName(item.studentId),item.description,item.due,money(item.amount),money(balance),label,payments,
      node('div',{className:'actions'},
        admin&&!item.autoKey?action('Ubah',()=>edit(item)):null,
        balance&&!item.pendingSession&&!pending?action(admin?'Catat bayar':'Unggah bukti',()=>payment(item,balance)):null,
        admin&&balance&&!item.pendingSession&&/^62\d{8,14}$/.test(number)?node('a',{className:'outline',href:'https://wa.me/'+number+'?text='+encodeURIComponent(message),target:'_blank',rel:'noopener noreferrer',textContent:'Pengingat WA'}):null
      )
    ];
  });
  setPage('Tagihan & Pembayaran',admin?action('Buat tagihan manual',()=>edit(null),'button'):null,area.element,box(table(['Siswa','Keterangan','Jatuh Tempo','Total','Sisa','Status','Riwayat','Aksi'],records)));
}
function expenses() {
  crud('Pengeluaran Operasional','expenses','pengeluaran',()=>[
    input('date','Tanggal','date'),input('category','Kategori','text',{list:['Listrik','ATK','Gaji Admin','Perbaikan Gedung','Lainnya']}),
    input('description','Keterangan'),input('amount','Nominal','number',{min:1})
  ],['Tanggal','Kategori','Keterangan','Nominal'],item=>[item.date,item.category,item.description,money(item.amount)],item=>({...item,date:item.date??currentDay()}));
}
function packages() {
  crud('Paket Harga & Aturan Bayar','packages','paket harga',()=>[
    select('program','Program',data.catalog.programs),select('level','Jenjang',data.catalog.levels),select('service','Layanan',services),
    select('rule','Aturan pembayaran',['Per sesi','Per bulan']),input('amount','Harga paket','number',{min:0}),select('active','Status',states)
  ],['Program','Jenjang','Layanan','Aturan bayar','Harga','Status'],item=>[item.program,item.level,item.service,item.rule,money(item.amount),item.active?'Aktif':'Nonaktif'],item=>({...item,active:item.active===false?'Nonaktif':'Aktif'}));
}
function metrics(items) {
  return node('dl',{className:'metrics'},items.map(([title,value])=>node('div',{className:'metric'},node('dt',{textContent:title}),node('dd',{textContent:value}))));
}
function ownerDashboard() {
  const output=node('section',{className:'owner-output'});
  let requestId=0;
  async function load(month) {
    const id=++requestId;
    const report=await request('/api/finance?month='+encodeURIComponent(month));
    if(id!==requestId||!output.isConnected) return;
    const largest=Math.max(report.revenue,report.outflow,1);
    const chart=box(node('h2',{textContent:'Pendapatan dan pengeluaran'}),node('div',{className:'finance-chart'},
      ...[['Pendapatan',report.revenue,'income'],['Pengeluaran + fee',report.outflow,'outflow']].map(([label,value,type])=>node('div',{className:'chart-row'},
        node('div',{className:'chart-label'},node('strong',{textContent:label}),node('span',{textContent:money(value)})),
        node('meter',{className:type,min:0,max:largest,value,'ariaLabel':label+' '+money(value)})
      ))));
    const exportLinks=node('div',{className:'actions'},...['xlsx','pdf'].map(format=>node('a',{
      className:'button outline',href:'/api/finance/download?month='+encodeURIComponent(month)+'&format='+format,textContent:'Ekspor '+(format==='xlsx'?'Excel':'PDF')
    })));
    const notificationCount=data.bills.flatMap(item=>item.transfers??[]).filter(transfer=>transfer.status==='Menunggu').length;
    output.replaceChildren(metrics([['Pendapatan',money(report.revenue)],['Pengeluaran + fee',money(report.outflow)],['Selisih',money(report.balance)],['Siswa aktif',report.active]]),chart,
      box(node('h2',{textContent:'Notifikasi'}),action('Bukti transfer menunggu · '+notificationCount,()=>visit('bills'))),
      box(node('h2',{textContent:'Tunggakan aktif'}),table(['Siswa','Jatuh tempo','Keterangan','Sisa'],report.overdue.map(item=>[item.student,item.date,item.description,money(item.amount)]))),
      exportLinks);
  }
  const month=currentDay().slice(0,7);
  setPage('Ringkasan Pemilik',box(form([input('month','Periode laporan','month')],{month},'Terapkan',values=>load(values.month))),output);
  load(month).catch(error=>notice(error.message));
}


function prices() {
  const area=editArea();
  const fields=[
    input('regularMin','Reguler minimum','number',{min:0}),input('regularMax','Reguler maksimum','number',{min:0}),
    input('privateMin','Privat minimum','number',{min:0}),input('privateMax','Privat maksimum','number',{min:0})
  ];
  setPage('Harga per Jenjang',node('p',{className:'muted',textContent:'Tarif ini digunakan saat membuat tagihan dan ditampilkan sebagai estimasi di landing page.'}),area.element,box(table(['Jenjang','Reguler / bulan','Privat / sesi','Aksi'],data.prices.map(item=>[
    item.level,money(item.regularMin)+' – '+money(item.regularMax),money(item.privateMin)+' – '+money(item.privateMax),
    action('Ubah',()=>area.show(editor('Ubah tarif '+item.level,fields,item,'prices',item.level)))
  ]))));
}
function fees() {
  const output=box();
  let version=0;
  async function load(month) {
    const current=++version;
    const rows=await request('/api/fees?month='+encodeURIComponent(month));
    if(current!==version || !output.isConnected) return;
    output.replaceChildren(table(['Pengajar','Skema akhir bulan','Sesi terlaksana','Total fee'],rows.map(row=>[row.name,row.scheme,row.sessions,money(row.total)])));
  }
  const month=currentDay().slice(0,7);
  setPage(user.role==='Pengajar'?'Estimasi Fee Saya':'Fee Pengajar',box(form([input('month','Bulan laporan','month')],{month},'Lihat fee',values=>load(values.month))),output);
  load(month).catch(error=>notice(error.message));
}
function catalog() {
  const catalogArea=editArea();
  const subjectArea=editArea();
  const kindLabels={programs:'Program',levels:'Jenjang'};
  const addKind=kind=>catalogArea.show(editor('Tambah '+kindLabels[kind].toLowerCase(),[
    input('name','Nama'),select('kind','Kategori',[[kind,kindLabels[kind]]])
  ],{kind},'catalog'));
  const editSubject=item=>subjectArea.show(editor(item?'Ubah mapel':'Tambah mapel',[
    select('program','Program',data.catalog.programs),input('name','Nama mapel'),select('active','Status',states)
  ],{...item,active:item?.active===false?'Nonaktif':'Aktif'},'subjects',item?.id));
  setPage('Program, Jenjang & Mapel',node('div',{className:'panel-row'},...Object.entries(kindLabels).map(([kind,label])=>box(
    node('h2',{textContent:label}),node('p',{textContent:data.catalog[kind].join(' · ')}),action('Tambah '+label.toLowerCase(),()=>addKind(kind))
  ))),catalogArea.element,box(node('h2',{textContent:'Mata pelajaran'}),action('Tambah mapel',()=>editSubject(null),'button'),subjectArea.element,
    table(['Program','Mata pelajaran','Status','Aksi'],data.catalog.subjects.map(item=>[item.program,item.name,item.active?'Aktif':'Nonaktif',action('Ubah',()=>editSubject(item))]))));
}
function accounts() {
  const labels={Owner:'Owner',Admin:'Admin',Pengajar:'Pengajar','Ortu/Siswa':'Ortu/Siswa'};
  crud('Hak Akses','accounts','akun',item=>[
    input('email','Email','email'),select('role','Peran',item?.role==='Owner'?['Owner']:['Admin','Pengajar','Ortu/Siswa']),
    select('linkType','Jenis profil orang tua / siswa',[['parent','Orang tua (seluruh anak)'],['student','Siswa (akun pribadi)']],{required:false}),
    select('recordId','Profil tertaut',[...data.parents.map(item=>[item.id,'Orang tua · '+(item.name||item.phone)]),...data.students.map(item=>[item.id,'Siswa · '+item.name]),...data.mentors.map(item=>[item.id,'Pengajar · '+item.name])],{required:false}),
    select('active','Status',states)
  ],['Email','Peran','Profil','Status'],item=>[item.email,labels[item.role],item.role==='Pengajar'?mentorName(item.recordId):item.linkType==='parent'?parentName(item.recordId):studentName(item.recordId),item.active?'Aktif':'Nonaktif'],item=>({...item,active:item.active===false?'Nonaktif':'Aktif'}));
}
function profile() {
  setPage('Profil Bimbel',editor('Identitas dan kop rapor',[
    input('name','Nama bimbel'),textareaField('address','Alamat',true),input('phone','Nomor WhatsApp (awalan 62)','tel'),input('signer','Nama penanggung jawab untuk tanda tangan','text',{required:false})
  ],data.profile,'profile'));
}
function visit(view) {
  selected=view;
  notice();
  render();
  portalHeading.focus();
}
function render() {
  if(!user) { renderLogin(); return; }
  document.body.classList.remove('login-page');
  subtabs.before(portalHeading);
  content.before(status);
  sidebar.hidden=false;
  account.replaceChildren(node('span',{className:'portal-account-email',textContent:user.email+' · '+user.role+' '}));
  if(portal.mode==='local') account.append(action('Keluar',async()=>{
    try { await request('/api/logout',{}); await refresh(); notice(); }
    catch(error) {notice(error.message);}
  }));
  if(portal.logout) account.append(node('a',{className:'outline',href:portal.logout,target:'_top',textContent:'Keluar'}));
  const groups=[
    {name:'Dashboard',icon:'home',views:[['overview','Ringkasan',overview]]},
    ...(isManager()?[{name:'Master Data',icon:'people',views:[['students','Siswa',students],['parents','Orang Tua',parents],['mentors','Pengajar',mentors],['catalog','Program & Mapel',catalog]]}]:[]),
    {name:'Akademik',icon:'book',views:[['schedule','Jadwal',schedule],['attendance','Absensi',attendanceView],['grades','Rapor',grades]]},
    {name:'Keuangan',icon:'wallet',views:isManager()?[['bills','Tagihan',bills],['packages','Paket Harga',packages],['fees','Fee Mentor',fees],['expenses','Pengeluaran',expenses]]:user.role==='Pengajar'?[['fees','Fee Saya',fees]]:[['bills','Tagihan',bills]]},
    ...(isManager()?[{name:'Pengaturan',icon:'settings',views:[['accounts','Hak Akses',accounts],['profile','Profil Bimbel',profile],['prices','Harga Landing',prices]]}]:[])
  ];
  const group=groups.find(group=>group.views.some(([id])=>id===selected))??groups[0];
  const active=group.views.find(([id])=>id===selected)??group.views[0];
  selected=active[0];
  tabs.replaceChildren(...groups.map(entry=>{
    const button=action(entry.name,()=>visit(entry.views[0][0]),'portal-nav-button');
    button.prepend(navIcon(entry.icon));
    if(entry===group) button.setAttribute('aria-current','page');
    return button;
  }));
  subtabs.replaceChildren(...(group.views.length>1?group.views.map(([key,label])=>{
    const button=action(label,()=>visit(key),'chip');
    button.setAttribute('aria-pressed',String(key===selected));
    return button;
  }):[]));
  active[2]();
}


refresh().catch(error=>{content.replaceChildren();notice(error.message);});
