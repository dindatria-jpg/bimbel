import { createServer } from 'node:http';
import { randomBytes, createHmac, scryptSync, timingSafeEqual } from 'node:crypto';
import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { DatabaseSync } from 'node:sqlite';
import { api, headers } from './core.js';
import { stateSelect, parentUpsert, studentUpsert } from './v21.js';

mkdirSync('.data',{recursive:true});
function secret(name) {
  const path='.data/'+name;
  if (!existsSync(path)) {
    try { writeFileSync(path,randomBytes(32).toString('base64url'),{flag:'wx',mode:0o600}); }
    catch(error) { if(error.code!=='EEXIST') throw error; }
  }
  return readFileSync(path,'utf8').trim();
}
const usersFile='.data/local-users.json';
const accounts=()=>existsSync(usersFile)?JSON.parse(readFileSync(usersFile,'utf8')):{};
const hash=(password,salt)=>scryptSync(password,salt,48).toString('hex');
if (process.argv[2]==='account') {
  const email=process.argv[3]?.trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Masukkan alamat email yang valid.');
  const users=accounts();
  const password=randomBytes(18).toString('base64url');
  const salt=randomBytes(16).toString('hex');
  users[email]={salt,digest:hash(password,salt)};
  writeFileSync(usersFile,JSON.stringify(users),{mode:0o600});
  console.log('Sandi lokal untuk '+email+': '+password);
  process.exit(0);
}
const dataKey=process.env.DATA_KEY || secret('encryption-key');
const sessionKey=secret('session-key');
const setupKey=secret('setup-key');
const sign=value=>createHmac('sha256',sessionKey).update(value).digest('base64url');
const equal=(a,b)=>typeof a==='string' && a.length===b.length && timingSafeEqual(Buffer.from(a),Buffer.from(b));
const demoFile='.data/demo-login.json';
const demoRoles=['admin','parent','owner','mentor','student'];
const demoTokens=new Map();
const isLocalHost=url=>['127.0.0.1','localhost'].includes(url.hostname);
function demoAccounts(url) {
  if (!isLocalHost(url) || !existsSync(demoFile)) return {};
  const configured=JSON.parse(readFileSync(demoFile,'utf8'));
  const local=accounts();
  return Object.fromEntries(demoRoles
    .map(role=>[role,configured[role]])
    .filter(([,email])=>typeof email==='string' && Object.hasOwn(local,email)));
}
const db=new DatabaseSync('.data/planet.sqlite');
db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;');
db.exec("CREATE TABLE IF NOT EXISTS planet_state (id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL, payload TEXT NOT NULL); INSERT OR IGNORE INTO planet_state VALUES (1,0,''); CREATE TABLE IF NOT EXISTS planet_proof (id TEXT PRIMARY KEY,payload TEXT NOT NULL);");
db.exec('CREATE TABLE IF NOT EXISTS planet_parent(id TEXT PRIMARY KEY,payload TEXT NOT NULL); CREATE TABLE IF NOT EXISTS planet_student(id TEXT PRIMARY KEY,parent_id TEXT REFERENCES planet_parent(id),payload TEXT NOT NULL); CREATE INDEX IF NOT EXISTS planet_student_parent_idx ON planet_student(parent_id);');
const store={
  read:()=>db.prepare(stateSelect).get(),
  write(revision,payload,receipt,records) {
    db.exec('BEGIN IMMEDIATE');
    try {
      db.prepare(parentUpsert).run(records.parents,revision);
      db.prepare(studentUpsert).run(records.students,revision);
      const changed=db.prepare('UPDATE planet_state SET revision=revision+1,payload=? WHERE id=1 AND revision=?').run(payload,revision).changes===1;
      if (changed && receipt) db.prepare('INSERT INTO planet_proof VALUES (?,?)').run(receipt.id,receipt.payload);
      db.exec('COMMIT');
      return changed;
    } catch(error) {
      db.exec('ROLLBACK');
      throw error;
    }
  },
  readProof:id=>db.prepare('SELECT payload FROM planet_proof WHERE id=?').get(id)?.payload
};
const settings={
  dataKey,setupKey,mode:'local',login:null,
  demoRoles:request=>Object.keys(demoAccounts(new URL(request.url))),
  identity(request) {
    const cookie=request.headers.get('cookie')?.match(/(?:^|; )planet_session=([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)/);
    if (!cookie || !equal(cookie[2],sign(cookie[1]))) return null;
    const {email,expires,credential}=JSON.parse(Buffer.from(cookie[1],'base64url').toString('utf8'));
    return expires>Date.now() && accounts()[email] && sign(accounts()[email].digest)===credential ? {id:email,email} : null;
  }
};
const allowedFiles=new Set(['index.html','panel.html','style.css','main.js','panel.js',...['gedung','logo','galeri','prestasi','privat','reguler','teknologi','usia-dini'].map(name=>'assets/'+name+'.webp')]);
const contentTypes={html:'text/html; charset=utf-8',css:'text/css; charset=utf-8',js:'application/javascript; charset=utf-8',webp:'image/webp'};
async function processRequest(request) {
  const url=new URL(request.url);
  const path=url.pathname;
  if (['/api/login','/api/logout','/api/demo-login'].includes(path)) {
    if (request.method!=='POST' || request.headers.get('origin')!==url.origin || !request.headers.get('content-type')?.startsWith('application/json')) return Response.json({error:'Permintaan tidak diizinkan.'},{status:403});
    const options='; HttpOnly; SameSite=Strict; Path=/'+(url.protocol==='https:'?'; Secure':'');
    if (path.endsWith('logout')) return Response.json({ok:true},{headers:{'set-cookie':'planet_session=; Max-Age=0'+options}});
    const body=await request.json();
    if (path==='/api/demo-login') {
      const available=demoAccounts(url);
      const role=body.role;
      const responseHeaders={'cache-control':'no-store'};
      if (typeof role!=='string' || !Object.hasOwn(available,role)) return Response.json({error:'Akun demo tidak tersedia.'},{status:404,headers:responseHeaders});
      const now=Date.now();
      for (const [key,token] of demoTokens) if (token.expires<=now) demoTokens.delete(key);
      if (demoTokens.size>=500) return Response.json({error:'Terlalu banyak permintaan. Coba lagi dalam beberapa menit.'},{status:429,headers:responseHeaders});
      const email=available[role];
      const password='demo-'+randomBytes(24).toString('base64url');
      demoTokens.set(password,{email,role,digest:accounts()[email].digest,expires:now+5*60000});
      return Response.json({email,password},{headers:responseHeaders});
    }
    const {email:address,password}=body;
    const email=String(address??'').trim().toLowerCase();
    const users=accounts();
    const user=Object.hasOwn(users,email)?users[email]:null;
    const demo=demoTokens.get(password);
    const validDemo=user && demo && demo.email===email && demo.digest===user.digest &&
      demo.expires>Date.now() && demoAccounts(url)[demo.role]===email;
    if (validDemo) demoTokens.delete(password);
    else {
      const digest=hash(String(password??'').slice(0,256),user?.salt??'unknown-account');
      if (!user || !equal(digest,user.digest)) return Response.json({error:'Email atau sandi tidak sesuai.'},{status:401});
    }
    const payload=Buffer.from(JSON.stringify({email,credential:sign(user.digest),expires:Date.now()+8*3600000})).toString('base64url');
    return Response.json({ok:true},{headers:{'set-cookie':'planet_session='+payload+'.'+sign(payload)+'; Max-Age=28800'+options,'cache-control':'no-store'}});
  }
  if (path.startsWith('/api/')) return api(request,store,settings);
  const file=path==='/'?'index.html':path==='/panel'||path==='/panel/'?'panel.html':path.slice(1);
  if (!['GET','HEAD'].includes(request.method)) return new Response('Method not allowed',{status:405});
  if (!allowedFiles.has(file)) return new Response('Halaman tidak ditemukan.',{status:404});
  return new Response(request.method==='HEAD'?null:await readFile('public/'+file),{headers:{...headers,'content-type':contentTypes[file.split('.').at(-1)]}});
}
const port=Number(process.env.PORT||4173);
createServer(async (incoming,outgoing)=>{
  try {
    let size=0;
    const chunks=[];
    for await (const chunk of incoming) {
      size+=chunk.length;
      if (size>1080000) { outgoing.writeHead(413);outgoing.end();return; }
      chunks.push(chunk);
    }
    const request=new Request('http://'+incoming.headers.host+incoming.url,{method:incoming.method,headers:incoming.headers,...size&&{body:Buffer.concat(chunks)}});
    const response=await processRequest(request);
    outgoing.writeHead(response.status,Object.fromEntries(response.headers));
    outgoing.end(Buffer.from(await response.arrayBuffer()));
  } catch(error) {
    outgoing.writeHead(error instanceof SyntaxError?400:500);
    outgoing.end('Permintaan tidak dapat diproses.');
  }
}).listen(port,'127.0.0.1',()=>console.log('Planet Education: http://127.0.0.1:'+port));
