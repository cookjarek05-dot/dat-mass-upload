const PAGE=process.env.PAGE||'index.html'; // PAGE=fedex/index.html tests the FedEx page
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');const mocks=require('./mocks.js');
(async()=>{
 const dir=require('os').tmpdir()+'/dat-tests/shots';fs.mkdirSync(dir,{recursive:true});
 const b=await chromium.launch(), only=process.argv.slice(2);let bad=0;
 const page=await b.newPage();const errs=[];if(process.env.BASIC)await page.addInitScript('delete window.WebAssembly'); // BASIC=1: the reader locked-down computers get
page.on('pageerror',e=>errs.push(e.message));page.on('request',r=>{if(/^http/.test(r.url()))errs.push('network: '+r.url())});
 await page.goto('file://'+path.resolve(PAGE));
 for(const [n,m] of Object.entries(mocks)) for(const dpr of [1,1.5]){ if(only.length&&!only.includes(n))continue;
  const c=await b.newContext({deviceScaleFactor:dpr,viewport:{width:m.w,height:300}}),p=await c.newPage();await p.setContent(m.html);const f=`${dir}/${n}-${dpr}.png`;await p.screenshot({path:f,fullPage:true});await c.close();
  await page.evaluate(()=>{if(!document.getElementById('again').hidden)document.getElementById('again').click()});
  const t=Date.now();await page.setInputFiles('#file',f);await page.waitForFunction(()=>document.getElementById('reading').hidden,null,{timeout:120000});
  const got=await page.evaluate(()=>window.__loads());
  const exp=m.exp.map(e=>`${e[0]}, ${e[1]} > ${e[2]}, ${e[3]}`),g=got.map(x=>x.t);
  const miss=exp.filter((e,i)=>g[i]!==e).length+Math.max(0,g.length-exp.length);bad+=miss;
  console.log(`${n} @${dpr}x  ${exp.length-exp.filter((e,i)=>g[i]!==e).length}/${exp.length} right, found ${g.length}, asks about ${got.filter(x=>x.ask).length}${await page.evaluate(()=>document.getElementById('unsure').hidden)?'':', WARNS to check'}, corrected ${got.filter(x=>x.fixed).length}, ${((Date.now()-t)/1000).toFixed(1)}s`);
  exp.slice(0,g.length?99:0).forEach((e,i)=>{if(g[i]!==e)console.log('   want',e,'| got',g[i],got[i]?.ask?'(asks)':'(SILENT)')});
 }
 if(errs.length)console.log('page problems:',[...new Set(errs)]);await b.close();console.log(bad?`${bad} misses`:'ALL RIGHT');
})();
