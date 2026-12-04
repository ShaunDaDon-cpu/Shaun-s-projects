const { chromium } = require('playwright'); const http=require('http'),fs=require('fs'),path=require('path');
const ROOT=__dirname; // usage: node render-cover.js ["?text=0"] out.png
const T={'.js':'text/javascript','.html':'text/html','.woff2':'font/woff2'};
const srv=http.createServer((q,r)=>{const p=path.join(ROOT,decodeURIComponent(q.url.split('?')[0]));if(!fs.existsSync(p)||fs.statSync(p).isDirectory()){r.writeHead(404);return r.end();}r.writeHead(200,{'Content-Type':T[path.extname(p)]||'application/octet-stream'});fs.createReadStream(p).pipe(r);}).listen(0,async()=>{
 const b=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader']}); const pg=await b.newPage();
 pg.on('pageerror',e=>console.log('ERR',e.message)); await pg.goto(`http://localhost:${srv.address().port}/${process.env.PAGE||"bob-cover.html"}${process.argv[2]||""}`); await pg.waitForFunction('window.done',null,{timeout:120000});
 
 const u=await pg.evaluate(()=>window.png); fs.writeFileSync(process.argv[3],Buffer.from(u.split(',')[1],'base64'));
 await b.close(); srv.close();});
