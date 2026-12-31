// Every way to get a screenshot in, using the real clipboard and real key presses. Needs the table shot (node test/run.js table).
const PAGE=process.env.PAGE||'index.html'; // PAGE=fedex/index.html tests the FedEx page
const {chromium}=require('playwright'),fs=require('fs'),http=require('http');const T=require('os').tmpdir()+'/dat-tests/',shot=T+'shots/table-1.png',b64=fs.readFileSync(shot).toString('base64');
(async()=>{
 const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');fs.createReadStream(PAGE).pipe(r)}).listen(0);const url=`http://localhost:${srv.address().port}/`;
 const b=await chromium.launch();const ok=(n,v)=>{console.log(v?'  ok  ':' FAIL ',n);if(!v)process.exitCode=1};
 const page=async(opt={},perms=['clipboard-read','clipboard-write'])=>{const c=await b.newContext({viewport:{width:1366,height:768},...opt});await c.grantPermissions(perms,{origin:url});const p=await c.newPage();p.files=0;p.errs=[];p.on('filechooser',()=>p.files++);p.on('pageerror',e=>p.errs.push(e.message));await p.goto(url);return p};
 const copy=(p,what)=>p.evaluate(async([what,b64])=>{const items=what==='image'?{'image/png':new Blob([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],{type:'image/png'})}:{'text/plain':new Blob([what],{type:'text/plain'})};await navigator.clipboard.write([new ClipboardItem(items)])},[what,b64]);
 const found=async p=>{await p.waitForFunction(()=>!document.getElementById('work').hidden&&document.getElementById('reading').hidden,null,{timeout:60000});return p.textContent('#q1')};
 const GOOD='13 loads found. Are any of them Van?';const inside=p=>p.waitForFunction(()=>Intro.done,null,{timeout:20000});
 let p=await page();
 // the way most people will do it
 ok('opening screen shows first',await p.isVisible('#open')&&!(await p.isVisible('#paste')));
 const t=Date.now();await p.click('#open');await inside(p);const took=Date.now()-t;ok(`Open plays the animation, then the upload page (${(took/1000).toFixed(1)}s)`,took>2500&&took<9000&&await p.isVisible('#paste')&&(await p.locator('#splash').count())===0);
 await copy(p,'image');await p.click('.how');await p.click('#paste');await p.waitForTimeout(300);
 ok('clicking the paste box does not open the file window',p.files===0);ok('clicking the paste box selects it',await p.evaluate(()=>document.activeElement.id==='paste'));ok('it says it is ready',await p.isVisible('.big .on'));
 for(const [n,x,y] of [['corner',30,30],['picture',.5,.2],['words',.5,.45]]){const r=await p.locator('#paste').boundingBox();await p.mouse.click(r.x+(x<1?x*r.width:x),r.y+(y<1?y*r.height:y));await p.waitForTimeout(120);ok(`clicking the ${n} of the box is the same`,p.files===0&&await p.evaluate(()=>document.activeElement.id==='paste'))}
 await p.keyboard.type('hello');ok('typing leaves nothing in the box',(await p.textContent('#paste'))==='');
 await p.keyboard.press('Control+V');ok('click, then Ctrl+V reads the screenshot',(await found(p))===GOOD);
 await p.keyboard.press('Control+V');await p.waitForTimeout(400);await found(p);ok('pasting a second screenshot adds it',(await p.locator('.shot').count())===2);ok('no page errors',!p.errs.length);await p.context().close();
 // the other ways, each in its own window
 await Promise.all([
  (async()=>{const p=await page();await copy(p,'image');await p.evaluate(()=>Intro.skip());await p.keyboard.press('Control+V');ok('Ctrl+V without clicking anything',(await found(p))===GOOD);await p.context().close()})(),
  (async()=>{const p=await page();await copy(p,'image');await p.keyboard.press('Control+V');ok('Ctrl+V on the opening screen goes straight in',(await found(p))===GOOD);await p.context().close()})(),
  (async()=>{const p=await page();await copy(p,'image');await p.evaluate(()=>Intro.skip());await p.waitForTimeout(1300);await p.click('#pastebtn');ok('"Paste it for me" button',(await found(p))===GOOD&&p.files===0);await p.context().close()})(),
 ]);
 p=await page();await p.evaluate(()=>Intro.skip());await p.waitForTimeout(1300);
 let [fc]=await Promise.all([p.waitForEvent('filechooser'),p.click('.pick .solid')]);await fc.setFiles(shot);ok('Choose a file opens the file window and reads it',(await found(p))===GOOD);
 await p.click('#again');await p.waitForTimeout(200);ok('Start over puts you back in the paste box',await p.evaluate(()=>document.activeElement.id==='paste'));
 await p.evaluate(b64=>{const d=new DataTransfer();d.items.add(new File([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],'s.png',{type:'image/png'}));for(const e of ['dragenter','dragover','drop'])document.getElementById('paste').dispatchEvent(new DragEvent(e,{dataTransfer:d,bubbles:true,cancelable:true}))},b64);ok('dragging a picture onto the box',(await found(p))===GOOD);
 await p.click('#again');await copy(p,'Perris, CA\tAurora, CO\nMonroe, OH\tDallas, TX');await p.click('#paste');await p.keyboard.press('Control+V');await p.waitForTimeout(200);ok('pasting rows of text still works',(await p.locator('.load').count())===2);
 await p.click('#again');await copy(p,' ');await p.click('#paste');await p.keyboard.press('Control+V');await p.waitForTimeout(200);ok('nothing copied: says to take the screenshot first (Ctrl+V)',/no picture to paste/.test(await p.textContent('#error')));
 await p.click('#pastebtn');await p.waitForTimeout(300);ok('nothing copied: same message from the button',/no picture to paste/.test(await p.textContent('#error')));await p.screenshot({path:T+'ui-nopic.png'});await p.context().close();
 p=await page({},[]);await p.evaluate(()=>Intro.skip());await p.evaluate(()=>{navigator.clipboard.read=()=>Promise.reject(new DOMException('no','NotAllowedError'))});await p.waitForTimeout(1300);await p.click('#pastebtn');await p.waitForTimeout(200);ok('browser blocks the button: says to use Ctrl+V',/Click the box and press Ctrl\+V/.test(await p.textContent('#error')));await p.context().close();
 // opening screen: keyboard, skipping, reduced motion, resizing half way
 p=await page();await p.keyboard.press('Enter');await p.waitForTimeout(500);ok('Enter opens it too',await p.evaluate(()=>Intro.time>0&&!Intro.done));await p.keyboard.press('Escape');await p.waitForTimeout(100);ok('any key skips the animation',await p.evaluate(()=>Intro.done));await p.context().close();
 p=await page();await p.click('#open');await p.waitForTimeout(700);await p.mouse.click(200,200);await p.waitForTimeout(100);ok('a click skips the animation',await p.evaluate(()=>Intro.done)&&p.files===0);await p.context().close();
 p=await page();await p.click('#open');await p.waitForTimeout(500);await p.setViewportSize({width:900,height:700});await p.waitForTimeout(300);ok('changing the window size half way is safe',await p.evaluate(()=>Intro.done)&&await p.isVisible('#paste')&&!p.errs.length);await p.context().close();
 p=await page({reducedMotion:'reduce'});await p.click('#open');await p.waitForTimeout(700);ok('no animation for people who turn motion off',await p.evaluate(()=>Intro.done)&&await p.isVisible('#paste'));await p.context().close();
 const {defaultBrowserType,...phone}=require('playwright').devices['iPhone 13'];p=await page(phone);await p.evaluate(()=>Intro.skip());await p.waitForTimeout(1300);ok('phone: offers the button, not Ctrl+V',await p.isVisible('#pastebtn')&&await p.isVisible('.big .touch')&&!(await p.isVisible('.big .off')));
 await p.setInputFiles('#file',shot);await found(p);ok('phone: loads left off are still marked',await p.isVisible('.pin.off'));ok('phone: page does not slide sideways',await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await p.context().close();
 await b.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
