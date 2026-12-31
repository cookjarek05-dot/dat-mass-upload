// Opens the page the way restricted work computers do and adds a screenshot. It must read it, or let the person type the loads in. Never stuck.
// node test/blocked.js [case...]   Needs the table shot (node test/run.js table). "jitless" takes about 90 seconds.
const PAGE=process.env.PAGE||'index.html'; // PAGE=fedex/index.html tests the FedEx page
const {chromium}=require('playwright'),fs=require('fs'),http=require('http');const html=require('path').resolve(PAGE),only=process.argv.slice(2),at='/'+PAGE.replace('index.html',''),shot=require('os').tmpdir()+'/dat-tests/shots/table-1.png';
const page0=fs.readFileSync(html);const csp=v=>({'content-security-policy':v});
const C={
 normal:{},
 jitless:{args:['--js-flags=--jitless']},                       // Edge "enhance your security" / hardened browsers
 nowasm:{init:"delete window.WebAssembly; const W=Worker; window.Worker=class extends W{constructor(u,o){super(URL.createObjectURL(new Blob(['delete self.WebAssembly;importScripts('+JSON.stringify(String(u))+')'])),o)}}"},
 nosimd:{args:['--js-flags=--no-experimental-wasm-simd','--disable-features=WebAssemblySimd'],init:''},
 nounzip:{init:'delete window.DecompressionStream'},             // older browser
 noworker:{init:"window.Worker=class{constructor(){throw new DOMException('Access to the script is denied','SecurityError')}}"},
 cspworker:{headers:csp("default-src 'self' 'unsafe-inline' 'unsafe-eval' data:; img-src * blob: data:; worker-src 'none'")},   // security gateway blocks background scripts
 cspblob:{headers:csp("default-src 'self' 'unsafe-inline' data:; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; img-src * blob: data:")},
 cspwasm:{headers:csp("default-src 'self' 'unsafe-inline' data:; script-src 'self' 'unsafe-inline' blob:; worker-src blob:; img-src * blob: data:")},
 deadworker:{init:"window.Worker=class extends EventTarget{postMessage(){} terminate(){}}"},    // background script starts, never answers
 nobitmap:{init:"window.createImageBitmap=()=>Promise.reject(new DOMException('The source image could not be decoded.','InvalidStateError'))"},
 notype:{file:{name:'Screenshot 2026-12-31.png',mimeType:''}},   // Windows doesn't know what a .png is
 oddtype:{file:{name:'Screenshot.png',mimeType:'application/octet-stream'}},
 noise:{init:"const g=CanvasRenderingContext2D.prototype.getImageData;CanvasRenderingContext2D.prototype.getImageData=function(...a){const d=g.apply(this,a);for(let i=0;i<d.data.length;i++)d.data[i]=Math.random()*256;return d};const b=HTMLCanvasElement.prototype.toBlob;"}, // privacy tools scramble pictures
 sandbox:{sandbox:true},                                         // opened inside an email / Teams / SharePoint preview
 old:{init:"delete Array.prototype.findLast;delete Array.prototype.at;delete Object.groupBy"},
};
(async()=>{for(const n of only.length?only:Object.keys(C)){const c=C[n];const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');if(q.url==='/frame'){return r.end('<iframe style="width:100%;height:95vh" sandbox="allow-scripts allow-downloads" src="'+at+'"></iframe>')}if(q.url!==at&&fs.existsSync(process.cwd()+q.url)){r.setHeader('content-type',q.url.endsWith('.js')?'text/javascript':'application/octet-stream');for(const k in c.headers||{})r.setHeader(k,c.headers[k]);return r.end(fs.readFileSync(process.cwd()+q.url))}if(q.url!==at){r.statusCode=404;return r.end()}for(const k in c.headers||{})r.setHeader(k,c.headers[k]);r.end(page0)}).listen(0);
 const b=await chromium.launch({args:c.args||[]});const x=await b.newContext({viewport:{width:1366,height:768}}),p=await x.newPage();const errs=[];p.on('console',m=>m.type()==='error'&&errs.push(m.text().slice(0,150)));p.on('pageerror',e=>errs.push('PAGE '+e.message.slice(0,150)));
 try{if(c.init)await x.addInitScript(c.init);await p.goto(`http://localhost:${srv.address().port}/${c.sandbox?'frame':at.slice(1)}`);const f=c.sandbox?p.frames()[1]:p;await f.waitForSelector('#file',{state:'attached'});await p.waitForTimeout(300);const t=Date.now();
 const buf=fs.readFileSync(shot);await f.locator('#file').setInputFiles(c.file?{...c.file,buffer:buf}:shot);
 let state='STUCK FOREVER';const lim=n==='jitless'?240000:60000;while(Date.now()-t<lim){const s=await f.evaluate(()=>({busy:!document.getElementById('reading').hidden,err:(document.getElementById('errtext')||document.getElementById('error')).textContent,n:document.querySelectorAll('.load').length,q:document.getElementById('q1').textContent,how:(typeof Reader!=='undefined')?Reader.how:null}));if(!s.busy&&(s.err||s.n)){state=s.n?`${s.n} loads${s.how?' ['+s.how+']':''}${s.err?' + '+s.err:''}`:`ERROR: ${s.err}`;break}await p.waitForTimeout(250)}
 const want=n==='noise'?0:14, right=await f.evaluate(()=>window.__loads?.().filter(l=>!l.ask).length).catch(()=>-1);const good=right===want&&!state.startsWith('STUCK')&&!state.startsWith('ERROR');if(!good)process.exitCode=1;console.log(good?'  ok  ':' FAIL ',n.padEnd(11),`${((Date.now()-t)/1000).toFixed(1)}s`,state,`(${right} read)`,errs.length?'| '+[...new Set(errs)].slice(0,2).join(' ; '):'')}catch(e){process.exitCode=1;console.log(' FAIL ',n.padEnd(11),'TEST PROBLEM',e.message.split('\n')[0],errs[0]||'')}
 await b.close();srv.close()}})();
