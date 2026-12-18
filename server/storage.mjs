export function supabaseBucket(client,name='edu-private-pdfs'){
 const store=client.storage.from(name);
 return {async put(key,bytes){const {error}=await store.upload(key,bytes,{contentType:'application/pdf',upsert:false});if(error)throw Error('Não foi possível salvar o PDF no armazenamento privado.');},async get(key){const {data,error}=await store.download(key);if(error){if(Number(error.statusCode||error.status)===404||error.message==='Object not found')return null;throw Error('Não foi possível consultar o PDF privado.');}return data?{arrayBuffer:()=>data.arrayBuffer()}:null;},async delete(key){const {error}=await store.remove([key]);if(error)throw Error('Não foi possível remover o PDF privado.');}};
}
