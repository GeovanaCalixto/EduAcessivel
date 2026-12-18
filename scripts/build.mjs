import fs from 'node:fs';
const assets={};for(const file of fs.readdirSync('public'))assets[file]=fs.readFileSync('public/'+file).toString('base64');
let routes=fs.readFileSync('worker/routes.js','utf8');
routes=routes.replace('return serveAsset(req.request);','{response=serveAsset(req.request);return;}');
routes=routes.replace('res.end(Buffer.from(f.content))',"res.end(await (await env.BUCKET.get(f.content))?.arrayBuffer() ?? null)").replace('res.end(Buffer.from(file.content))',"res.end(await (await env.BUCKET.get(file.content))?.arrayBuffer() ?? null)");
const output='const ASSETS='+JSON.stringify(assets)+';\n'+fs.readFileSync('worker/calculator.js','utf8')+'\n'+fs.readFileSync('worker/runtime.js','utf8').replace('// ROUTES',fs.readFileSync('worker/library.js','utf8')+'\n'+routes);
fs.mkdirSync('dist/server',{recursive:true});fs.mkdirSync('dist/.openai',{recursive:true});
fs.writeFileSync('dist/server/index.js',output);fs.copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
console.log('Built cloud Worker with '+Object.keys(assets).length+' assets.');
