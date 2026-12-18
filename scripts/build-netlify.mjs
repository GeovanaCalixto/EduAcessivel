import fs from 'node:fs';
const routes=fs.readFileSync('worker/routes.js','utf8').replace('return serveAsset(req.request);','{response=serveAsset(req.request);return;}').replace('res.end(Buffer.from(f.content))',"res.end(await (await env.BUCKET.get(f.content))?.arrayBuffer() ?? null)").replace('res.end(Buffer.from(file.content))',"res.end(await (await env.BUCKET.get(file.content))?.arrayBuffer() ?? null)");
const runtime='const ASSETS={};\n'+fs.readFileSync('worker/calculator.js','utf8')+'\n'+fs.readFileSync('worker/runtime.js','utf8').replace('// ROUTES',fs.readFileSync('worker/library.js','utf8')+'\n'+routes);
fs.mkdirSync('netlify/generated',{recursive:true});
fs.writeFileSync('netlify/generated/worker.mjs',runtime);
console.log('Netlify API generated; secrets remain runtime-only.');
