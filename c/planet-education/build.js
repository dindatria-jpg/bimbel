import { readFileSync, writeFileSync, readdirSync, mkdirSync, copyFileSync } from 'node:fs';
const contentTypes={html:'text/html; charset=utf-8',js:'application/javascript; charset=utf-8',css:'text/css; charset=utf-8',webp:'image/webp'};
const pageFiles=['index.html','panel.html','style.css','main.js','panel.js'];
const images=readdirSync('public/assets').map(file=>'assets/'+file);
const assets=Object.fromEntries([...pageFiles,...images].map(file=>['/'+file,[contentTypes[file.split('.').at(-1)],readFileSync('public/'+file).toString('base64')]]));
const core=['v21.js','reports.js','core.js'].map(file=>readFileSync(file,'utf8').replace(/^import .*;\s*$/gm,'').replace(/^export /gm,'')).join('\n');
const worker=readFileSync('worker.js','utf8');
mkdirSync('dist/server',{recursive:true});
mkdirSync('dist/.openai',{recursive:true});
copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
writeFileSync('dist/server/index.js',core+'\nconst assets = '+JSON.stringify(assets)+';\n'+`
function asset(path, method) {
  const key=path==='/'?'/index.html':path==='/panel'||path==='/panel/'?'/panel.html':path;
  if (method!=='GET' && method!=='HEAD') return new Response('Method not allowed',{status:405});
  const value=Object.hasOwn(assets,key) && assets[key];
  if (!value) return new Response('Halaman tidak ditemukan.',{status:404});
  return new Response(method==='HEAD'?null:bytes(value[1]),{headers:{...headers,'content-type':value[0],'cache-control':key.startsWith('/assets/')?'public, max-age=86400':'no-cache'}});
}
`+worker);
