// Poor-quality versions of the screens. What matters: nothing wrong goes through without the page asking or flagging it.
const PAGE=process.env.PAGE||'index.html'; // PAGE=fedex/index.html tests the FedEx page
const {chromium}=require('playwright'),fs=require('fs'),path=require('path');const mocks=require('./mocks.js');const S=require('os').tmpdir()+'/dat-tests/shots/';
(async()=>{const b=await chromium.launch(),p=await b.newPage();await p.goto('file://'+path.resolve(PAGE));
 for(const [n,how] of JSON.parse(process.argv[2])){const b64=fs.readFileSync(`${S}${n}-1.png`).toString('base64');
  const f=await p.evaluate(async([b64,how])=>{const i=new Image();i.src='data:image/png;base64,'+b64;await i.decode();const k=how==='shrunk'?0.72:1,c=document.createElement('canvas');c.width=i.width*k;c.height=i.height*k;const g=c.getContext('2d');g.imageSmoothingQuality='high';if(how==='blurry')g.filter='blur(0.7px)';g.drawImage(i,0,0,c.width,c.height);return c.toDataURL('image/jpeg',how==='jpeg'?0.35:0.85).split(',')[1]},[b64,how]);
  fs.writeFileSync(`${S}${n}-${how}.jpg`,Buffer.from(f,'base64'));await p.evaluate(()=>{if(!document.getElementById('again').hidden)document.getElementById('again').click()});
  await p.setInputFiles('#file',`${S}${n}-${how}.jpg`);await p.waitForFunction(()=>document.getElementById('reading').hidden,null,{timeout:50000});
  const g=await p.evaluate(()=>window.__loads()),warn=await p.evaluate(()=>!document.getElementById('unsure').hidden),e=mocks[n].exp.map(e=>`${e[0]}, ${e[1]} > ${e[2]}, ${e[3]}`);
  const wrong=g.filter((x,i)=>x.t!==e[i]&&!x.ask);console.log(`${n} ${how}: ${g.filter((x,i)=>x.t===e[i]).length}/${e.length} right, asks ${g.filter(x=>x.ask).length}, flagged ${g.filter(x=>x.fixed).length}, found ${g.length}${warn?', WARNS':''} | wrong without asking: ${wrong.length} ${wrong.map(x=>x.t+(x.fixed?' (flagged)':'')).join('; ')}`)}
 await b.close()})();
