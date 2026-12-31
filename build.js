// Packs each account's page into one file that works from any web host, or by double-clicking it.
// Home Depot goes to index.html, FedEx to fedex/index.html. Both use the same reader, parser and page code in src/.
const fs=require('fs'),zlib=require('zlib'),r=f=>fs.readFileSync(f),t=f=>r(f).toString();
const gz=f=>zlib.gzipSync(r(f),{level:9}).toString('base64'), nm='node_modules/', LIVE='https://cookjarek05-dot.github.io/dat-mass-upload/';
const uri=(f,t)=>`data:${t};base64,${r(f).toString('base64')}`, inner=s=>s.replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g,'');
const font=(name,pack,w,extra='')=>`@font-face{font-family:${name};${w?`font-weight:${w};`:''}${extra}font-display:swap;src:url(${uri(nm+'@fontsource/'+pack,'font/woff2')}) format("woff2")}`;
const data=(id,s)=>`<script type="text/plain" id="${id}">${s}</script>\n`, safe=s=>s.replace(/<\/script/gi,'<\\/script').replace(/\/\/# sourceMappingURL=.*$/m,'');
const body=[400,600,700,800].map(w=>font('Overpass',`overpass/files/overpass-latin-${w}-normal.woff2`,w)).join('\n');
const ACCOUNTS=[
 {dir:'home-depot',name:'Home Depot',out:'',font:font('"Saira Stencil One"','saira-stencil-one/files/saira-stencil-one-latin-400-normal.woff2'),badge:'0 0 100 100'},
 {dir:'fedex',name:'FedEx',out:'fedex/',font:font('Jost','jost/files/jost-latin-800-normal.woff2',800)+'\n'+font('Jost','jost/files/jost-latin-800-italic.woff2',800,'font-style:italic;'),badge:'7.39 8.42 6.96 6.96'},
];
const heavy=data('cities',t('src/cities.txt'))+data('big',t('src/big.txt'))+data('ocr-core',gz(nm+'tesseract.js-core/tesseract-core-simd-lstm.wasm.js'))+data('ocr-lang',r(nm+'@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz').toString('base64'));
for(const a of ACCOUNTS){ const at=f=>`src/${a.dir}/${f}`, have=f=>fs.existsSync(at(f))?t(at(f)):''; if(process.argv[2]&&process.argv[2]!==a.dir) continue;
 const slot={SITE:LIVE+a.out}; for(const [,k,v] of t(at('parts.html')).matchAll(/<!--@(\w+)-->\n?([\s\S]*?)\n(?=<!--@|$)/g)) slot[k]=v;
 let page=t('src/page.html'); for(let i=0;i<2;i++) page=page.replace(/\{\{(\w+)\}\}/g,(m,k)=>{ if(!(k in slot)) throw new Error(`${a.dir}/parts.html has no ${k}`); return slot[k]; });
 const logo=inner(t(at('art/logo.svg'))), art=fs.readdirSync(at('art')).filter(f=>f.endsWith('.svg')&&!/^(logo|favicon|label)/.test(f)).sort().reverse().map(f=>t(at('art/'+f))).join('')+`<g id="badge-shapes">${logo}</g><symbol id="badge" viewBox="${a.badge}"${a.out&&' overflow="visible"'}>${logo}</symbol>`;
 const css=t('src/style.css').replace('/*OPENING*/',()=>have('opening.css').trimEnd())+have('theme.css').replace(/url\(art\/([\w-]+\.svg)\)/g,(m,f)=>`url(${uri(at('art/'+f),'image/svg+xml')})`);
 const code=['reader.js','engine.js','app.js','parser.js'].map(f=>t('src/'+f)), version=require('crypto').createHash('sha256').update([...code,t(at('rules.js')),t(at('intro.js')),page,css,art].join('')).digest('hex').slice(0,7);
 const parts={'/*ICONSVG*/':uri(at('art/favicon.svg'),'image/svg+xml'),'/*ICON48*/':uri(at('art/icon-48.png'),'image/png'),'/*ICON180*/':uri(at('art/icon-180.png'),'image/png'),'/*ART*/':art,'/*INTRO*/':'\n'+t(at('intro.js')),'/*FONTS*/':body+'\n'+a.font,'/*CSS*/':css,'/*RULES*/':'\n'+t(at('rules.js')),'<!--DATA-->':heavy,
  '/*UNZIP*/':safe(t(nm+'fflate/umd/index.js')),'/*PARSER*/':safe(t('src/parser.js')),'/*READER*/':`const PAGE_VERSION = "${version}", ACCOUNT = "${a.name}", LIVE_SITE = "${slot.SITE}", BASIC_AT = "${a.out&&'../'}basic-reader.js";\n`+safe(t('src/engine.js'))+safe(t('src/reader.js')),'/*APP*/':safe(t('src/app.js'))};
 for(const k in parts) page=page.replace(k,()=>parts[k]);
 if(a.out) fs.mkdirSync(a.out,{recursive:true});
 fs.writeFileSync(a.out+'index.html',page); fs.writeFileSync(a.out+'version.txt',version+'\n'); // open pages compare themselves with this
 console.log(a.out+'index.html',(page.length/1e6).toFixed(1)+' MB');
}
// The slower reader for computers that block the fast one. Only those computers download it. Both pages share it.
fs.writeFileSync('basic-reader.js',`self.BASIC_READER=["${r('src/basic-core.js.gz').toString('base64')}","${r('src/basic-lang.gz').toString('base64')}"];\n`);
