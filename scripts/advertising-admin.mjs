// Loopback-only owner console; no API keys, SaaS, or public database writes.
import {createServer} from 'node:http';
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readAdvertising} from './advertising-release.mjs';
import {readStore,saveStore,validateStore,publicExport,reportTotals} from './advertising-admin-store.mjs';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const dir=path.resolve(process.env.JCONNECT_AD_PRIVATE_DIR||path.join(os.homedir(),'.jconnect-advertising'));
if(dir===root||dir.startsWith(root+path.sep))throw Error('Private data directory must be outside the repository');
const port=Number(process.env.JCONNECT_AD_ADMIN_PORT||4199);
const host='127.0.0.1';
const origin='http://'+host+':'+port;
const csrf=randomBytes(32).toString('hex');
const {config,slugs}=await readAdvertising(root);
async function loadForEditing() {
  const saved=await readStore(dir);
  // A pre-existing overlap must not prevent reading or backing up the ledger.
  return validateStore(saved,slugs,config.house,saved);
}
function metricsSummary(rows) {
  try{return {totals:reportTotals(rows)};}
  catch(error){return {totals:[],metricsError:error.message};}
}
const send=(res,status,data,type='application/json; charset=utf-8')=>{
  res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self' data:; form-action 'none'; frame-ancestors 'none'; base-uri 'none'"});
  res.end(typeof data==='string'?data:JSON.stringify(data));
};
let writeQueue=Promise.resolve();
createServer(async(req,res)=>{
  try {
    if(req.headers.host!==host+':'+port)return send(res,403,{error:'Invalid host'});
    const url=new URL(req.url,origin);
    if(url.pathname==='/'&&req.method==='GET') {
      const html=await readFile(path.join(root,'tools/advertising/index.html'),'utf8');
      return send(res,200,html.replace('__CSRF__',csrf),'text/html; charset=utf-8');
    }
    const assets={'/metrics.mjs':['metrics.mjs','text/javascript; charset=utf-8'],'/admin.js':['admin.js','text/javascript; charset=utf-8'],'/admin.css':['admin.css','text/css; charset=utf-8']};
    if(req.method==='GET'&&assets[url.pathname]) {
      const [file,type]=assets[url.pathname];return send(res,200,await readFile(path.join(root,'tools/advertising',file),'utf8'),type);
    }
    if(req.headers['x-jconnect-admin']!==csrf || (req.headers.origin&&req.headers.origin!==origin))return send(res,403,{error:'Invalid session'});
    if(req.method==='GET'&&url.pathname==='/api/data') {
      const store=await loadForEditing();
      return send(res,200,{store,slugs,house:config.house,...metricsSummary(store.reports)});
    }
    if(req.method==='POST'&&url.pathname==='/api/save') {
      if(req.headers.origin!==origin)return send(res,403,{error:'Invalid origin'});
      const chunks=[];let size=0;
      for await(const chunk of req){size+=chunk.length;if(size>2*1024*1024)return send(res,413,{error:'File too large'});chunks.push(chunk);}
      const store=JSON.parse(Buffer.concat(chunks).toString());
      const task=writeQueue.then(async()=>{
        validateStore(store,slugs,config.house,await readStore(dir));
        await saveStore(dir,store);
      });
      writeQueue=task.catch(()=>{});await task;
      return send(res,200,{ok:true,...metricsSummary(store.reports)});
    }
    if(req.method==='GET'&&url.pathname==='/api/public-export') {
      const store=await loadForEditing();
      return send(res,200,publicExport(store,slugs,config.house));
    }
    return send(res,404,{error:'Not found'});
  }catch(error){return send(res,400,{error:error.message});}
}).listen(port,host,()=>console.log('Private advertising console: '+origin+' (data: '+dir+')'));
