import {getDocumentProxy} from 'unpdf';
export async function readPdfText(input){
 let pdf,timer;try{
  const work=async()=>{pdf=await getDocumentProxy(new Uint8Array(input),{isEvalSupported:false,useSystemFonts:false,disableFontFace:true,maxImageSize:4194304,verbosity:0});
   if(pdf.numPages>200)return {text:'',status:'limit',pages:pdf.numPages};
   const pages=[];let length=0;
   for(let i=1;i<=pdf.numPages;i++){const page=await pdf.getPage(i),content=await page.getTextContent();let text='';for(const item of content.items)if('str'in item)text+=item.str+(item.hasEOL?'\n':' ');text=text.trim();length+=text.length;if(length>500000)return {text:'',status:'limit',pages:pdf.numPages};if(text)pages.push(`[Página ${i}]\n${text}`);page.cleanup();}
   return {text:pages.join('\n\n'),status:!pages.length?'empty':pages.length<pdf.numPages?'partial':'ready',pages:pdf.numPages};};
  return await Promise.race([work(),new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('PDF timeout')),15000);})]);
 }catch(error){return {text:'',status:error?.name==='PasswordException'?'encrypted':'failed',pages:0};}
 finally{clearTimeout(timer);try{await pdf?.destroy();}catch{}}
}
