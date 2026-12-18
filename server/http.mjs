import http from 'node:http';import {Readable} from 'node:stream';
export function createAppServer(worker,env,{origin,health=async()=>true}={}){
 const base=new URL(origin);if(process.env.NODE_ENV==='production'&&base.protocol!=='https:')throw Error('APP_ORIGIN precisa usar HTTPS.');
 return http.createServer(async(req,res)=>{try{
  if(req.url==='/healthz'){const ok=await health();res.writeHead(ok?200:503,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({ok:!!ok}));return;}
  const url=new URL(req.url,base);if(url.origin!==base.origin){res.writeHead(400);res.end('Endereço inválido.');return;}
  const headers=new Headers();for(const [key,value]of Object.entries(req.headers))if(value!==undefined&&!['host','connection','transfer-encoding','content-length'].includes(key))headers.set(key,Array.isArray(value)?value.join(','):value);
  const request=new Request(url,{method:req.method,headers,...(!['GET','HEAD'].includes(req.method)?{body:Readable.toWeb(req),duplex:'half'}:{})});
  const response=await worker.fetch(request,env);res.writeHead(response.status,Object.fromEntries(response.headers));if(req.method==='HEAD'||!response.body){res.end();return;}Readable.fromWeb(response.body).on('error',()=>res.destroy()).pipe(res);
 }catch{if(!res.headersSent){res.writeHead(503,{'Content-Type':'application/json','Cache-Control':'no-store'});res.end(JSON.stringify({error:'O serviço está temporariamente indisponível. Tente novamente.'}));}else res.destroy();}});
}
