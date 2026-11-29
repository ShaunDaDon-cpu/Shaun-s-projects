// usage: node tools/stills.js out_dir t1 t2 ...   (times in seconds) -> half-size PNG stills
const {chromium}=require('playwright'); const fs=require('fs');
(async()=>{
  const [outDir,...times]=process.argv.slice(2); fs.mkdirSync(outDir,{recursive:true});
  const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
  const p=await b.newPage({viewport:{width:400,height:700}});
  p.on('console',m=>{ if(m.type()==='error'||m.type()==='warning') console.log('C>',m.text().slice(0,300)); });
  p.on('pageerror',e=>console.log('PAGEERR',e.message));
  await p.goto('http://localhost:8124/src/film.html');
  await p.waitForFunction('window.ready||window.loadError',null,{timeout:120000});
  const err=await p.evaluate('window.loadError'); if(err){console.log(err);process.exit(1);}
  console.log('TOTAL',await p.evaluate('window.TOTAL'));
  for(const t of times){ const d=await p.evaluate(t=>window.renderTime(+t),t); fs.writeFileSync(`${outDir}/t${(+t).toFixed(2).padStart(6,'0')}.jpg`,Buffer.from(d.split(',')[1],'base64')); }
  await b.close();
})();
