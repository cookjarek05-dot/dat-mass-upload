// node test/real.js <image> <out.png>  : runs one real screenshot through the page and prints what it found
const PAGE=process.env.PAGE||'index.html'; // PAGE=fedex/index.html tests the FedEx page
const {chromium}=require('playwright'),path=require('path');
(async()=>{const [f,o]=process.argv.slice(2);const b=await chromium.launch(),p=await b.newPage({viewport:{width:1440,height:900}});await p.goto('file://'+path.resolve(PAGE));const t=Date.now();
 await p.setInputFiles('#file',f);await p.waitForFunction(()=>document.getElementById('reading').hidden,null,{timeout:45000});
 console.log(((Date.now()-t)/1000).toFixed(1)+'s',await p.textContent('#q1'),'| warning shown:',await p.isVisible('#unsure'),'|',await p.textContent('#error'));
 for(const x of await p.evaluate(()=>window.__loads()))console.log('  ',x.t,x.ask?'(asks)':'',x.fixed?'(please check)':'');
 await p.click('#d-today');await p.screenshot({path:o});const [d]=await Promise.all([p.waitForEvent('download'),p.click('#get')]);console.log(d.suggestedFilename());console.log(require('fs').readFileSync(await d.path(),'utf8').split('\r\n').slice(1).join('\n'));await b.close()})();
