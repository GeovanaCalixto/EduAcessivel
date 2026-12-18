import { getDatabase } from '@netlify/database';
import { getStore } from '@netlify/blobs';
import worker from '../generated/worker.mjs';
import { databaseAdapter, bucketAdapter } from '../lib/storage.mjs';
import { readPdfText } from '../lib/pdf-text.mjs';
export default async function(request){
  try{
    const url=new URL(request.url);
    url.pathname=url.pathname.replace(/^\/\.netlify\/functions\/api\/?/,'/api/');
    const forwarded=new Request(url,request);
    return await worker.fetch(forwarded,{DB:databaseAdapter(getDatabase()),BUCKET:bucketAdapter(getStore({name:'edu-private-pdfs',consistency:'strong'})),READ_PDF:readPdfText,GROQ_API_KEY:process.env.GROQ_API_KEY,EDU_AI_MODEL:process.env.EDU_AI_MODEL});
  }catch{return Response.json({error:'O serviço está temporariamente indisponível. Tente novamente em instantes.'},{status:503,headers:{'Cache-Control':'no-store'}});}
}
