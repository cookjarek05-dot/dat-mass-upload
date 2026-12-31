const PAGE=process.env.PAGE||'index.html'; // PAGE=fedex/index.html tests the FedEx page
const {chromium}=require('playwright'),fs=require('fs'),http=require('http'),path=require('path'),{execFileSync}=require('child_process'),assert=require('assert');
const T=require('os').tmpdir()+'/dat-tests/',shot=T+'shots/table-1.png';
(async()=>{
 const srv=http.createServer((q,r)=>{r.setHeader('content-type','text/html');fs.createReadStream(PAGE).pipe(r)}).listen(0);const url=`http://localhost:${srv.address().port}/`;
 const b=await chromium.launch(),c=await b.newContext({viewport:{width:1440,height:900},acceptDownloads:true}),p=await c.newPage();const out=[],errs=[];p.on('request',r=>{if(/^http/.test(r.url())&&!r.url().startsWith(url))out.push(r.url())});p.on('pageerror',e=>errs.push(e.message));
 const ok=(n,v)=>{console.log(v?'  ok  ':' FAIL ',n);if(!v)process.exitCode=1};const txt=s=>p.textContent(s);
 await p.goto(url);await p.screenshot({path:T+'ui-start.png'});
 // paste an image with Ctrl+V's event
 await p.evaluate(b64=>{const d=new DataTransfer();d.items.add(new File([Uint8Array.from(atob(b64),c=>c.charCodeAt(0))],'s.png',{type:'image/png'}));dispatchEvent(new ClipboardEvent('paste',{clipboardData:d}))},fs.readFileSync(shot).toString('base64'));
 await p.waitForTimeout(700);await p.screenshot({path:T+'ui-reading.png'});ok('date can be chosen while reading',await p.isVisible('#d-tomorrow'));
 await p.waitForFunction(()=>document.getElementById('reading').hidden,null,{timeout:50000});
 ok('question 1 text',(await txt('#q1'))==='13 loads found. Are any of them Van?');ok('Lockport to Decatur left off',/Lockport, IL to Decatur, IL/.test(await txt('#left')));
 ok('duplicate lane kept',(await p.locator('.load',{hasText:'Aurora, CO'}).count())===2);
 await p.click('#get');ok('no file without a date',(await txt('#sum'))==='Choose a date to finish');
 await p.locator('[id^=van-]').nth(2).check();await p.locator('.load .kind').nth(4).click();ok('two vans ticked',(await p.locator('.load.van').count())===2);
 await p.click('#d-tomorrow');await p.screenshot({path:T+'ui-ready.png'});await p.screenshot({path:T+'ui-ready-full.png',fullPage:true});console.log('      bar:',await txt('#sum'));
 const [d]=await Promise.all([p.waitForEvent('download'),p.click('#get')]);const f=T+'got.csv';await d.saveAs(f);
 const t=new Date();t.setDate(t.getDate()+1);const m=`${t.getMonth()+1}/${t.getDate()}/${t.getFullYear()}`,p2=n=>String(n).padStart(2,0);
 ok('file name '+d.suggestedFilename(),d.suggestedFilename()===`dat_upload_${p2(t.getMonth()+1)}${p2(t.getDate())}${t.getFullYear()}.csv`);
 const sw=[["Riverside","CA","Aurora","CO"],["Atlanta","GA","Tampa","FL"],["Chicago","IL","Indianapolis","IN"],["Topeka","KS","Dallas","TX"],["Riverside","CA","Aurora","CO"],["Baltimore","MD","Harrisburg","PA"],["Memphis","TN","Little Rock","AR"],["Cincinnati","OH","Louisville","KY"],["Las Vegas","NV","Phoenix","AZ"],["McDonough","GA","Charlotte","NC"],["Toledo","OH","Grand Rapids","MI"],["Columbus","OH","St. Louis","MO"],["Newark","NJ","Hazleton","PA"]].map((l,i)=>[...l,i===2||i===4?"V":"PO"]);
 fs.writeFileSync(T+'job.json',JSON.stringify({start:m,end:m,loads:sw}));execFileSync('python3',['-I','test/guide.py',T+'job.json',T+'want.csv']);
 ok('file is byte-for-byte what the guide script makes',fs.readFileSync(f).equals(fs.readFileSync(T+'want.csv')));
 await p.screenshot({path:T+'ui-saved.png'});
 // ready now and notes
 const save=async()=>{const [d]=await Promise.all([p.waitForEvent('download'),p.click('#get')]);await d.saveAs(T+'notes.csv');return require('child_process').execFileSync('python3',['-I','-c','import csv,json,sys;print(json.dumps(list(csv.reader(open(sys.argv[1],newline="",encoding="ascii")))))',T+'notes.csv']).toString()};
 ok('every load has a Ready now box, all empty',(await p.locator('[id^=ready-]').count())===13&&(await p.locator('[id^=ready-]:checked').count())===0);
 await p.locator('.now').nth(0).click();await p.locator('[id^=ready-]').nth(4).check();ok('ticking Ready now leaves Van alone',(await p.locator('.load.ready').count())===2&&(await p.locator('.load.van').count())===2);ok('bar counts them: '+await txt('#sum'),/2 ready now/.test(await txt('#sum')));
 let rows=JSON.parse(await save());ok('READY NOW goes in those two comments only',rows.slice(1).every((r,i)=>r[21]===(i===0||i===4?'READY NOW':''))&&rows.every(r=>r.length===24));
 await p.fill('#notes','Call Rob, 555-0100 \u2014 \u201cno weekends\u201d\nTarps required');await p.screenshot({path:T+'ui-notes.png',fullPage:true});const N='Call Rob, 555-0100 - "no weekends", Tarps required';ok('shows what the comments will say',(await txt('#says')).includes(`READY NOW - ${N}`));
 rows=JSON.parse(await save());ok('notes go on every load, after READY NOW',rows.slice(1).every((r,i)=>r[21]===(i===0||i===4?'READY NOW - ':'')+N)&&rows.length===14&&rows.every(r=>r.length===24));ok('nothing else in the file moved',rows[0][21]==='Comment'&&rows[3][5]==='V'&&rows[5][5]==='V'&&rows[1][15]==='Riverside'&&rows[1][22]==='');
 await p.click('#notes');await p.evaluate(()=>navigator.clipboard?.writeText?.('x').catch(()=>{}));await p.evaluate(()=>{const d=new DataTransfer();d.setData('text/plain','Perris, CA\tAurora, CO');const e=new ClipboardEvent('paste',{clipboardData:d,bubbles:true,cancelable:true});document.getElementById('notes').dispatchEvent(e);window.__took=e.defaultPrevented});ok('pasting words into the notes box stays in the notes box',!(await p.evaluate(()=>window.__took))&&(await p.locator('.load').count())===13);
 await p.fill('#notes','');await p.locator('.now').nth(0).click();await p.locator('.now').nth(4).click();ok('unticking takes it back out',JSON.parse(await save()).slice(1).every(r=>r[21]===''));ok('that file is the same as before',fs.readFileSync(T+'notes.csv').equals(fs.readFileSync(T+'want.csv')));
 await p.locator('[id^=ready-]').nth(1).check();await p.fill('#notes','test');
 // fixing a load, bad typing, dates
 await p.locator('.edit').first().click();await p.fill('.editor input >> nth=1','Nowhereville CO');await p.click('.editor .solid');ok('unknown city is questioned',/isn't in our city list/.test(await txt('.note')));
 await p.fill('.editor input >> nth=1','denver co');await p.screenshot({path:T+'ui-edit.png'});await p.click('.editor .solid');ok('fix applied',/Denver, CO/.test(await p.locator('.load').first().textContent()));
 await p.click('#d-pick');await p.fill('#start','2020-01-01');await p.dispatchEvent('#start','change');ok('past date blocked',/already passed/.test(await txt('#sum')));
 await p.fill('#start','2030-03-04');await p.fill('#end','2030-03-05');await p.dispatchEvent('#end','change');ok('two-day posting',/3\/4\/2030 to 3\/5\/2030/.test(await txt('#sum')));
 await p.click('#again');ok('start over clears, notes too',await p.isHidden('#work')&&(await p.inputValue('#notes'))==='');
 // pasted rows, including a city that cannot be read
 await p.evaluate(()=>{const d=new DataTransfer();d.setData('text/plain','1001234\tPerris, CA\t12/28\tAurora, CO\n1001235\tQqzzkw, GA\t12/28\tTampa, FL\n1001236\tLockport, IL\t12/28\tDecatur, IL\n1001237\tMonroe, OH\t12/28\tDallas, TX');dispatchEvent(new ClipboardEvent('paste',{clipboardData:d}))});
 ok('pasted rows: 3 to post, 1 asks',(await p.locator('.load').count())===3&&(await p.locator('.load.asking').count())===1);ok('blocked until answered',/needs your help/.test(await txt('#sum')));
 await p.locator('.asking input').first().fill('Locust Grove, GA');await p.click('.asking .solid');ok('answered',(await p.locator('.asking').count())===0);
 ok('nothing sent to other sites',!out.length);ok('no page errors',!errs.length);if(errs.length)console.log(errs);await b.close();srv.close();
})().catch(e=>{console.error(e);process.exit(1)});
