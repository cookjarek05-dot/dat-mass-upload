// Packs everything into index.html: one file that works from any web host, or by double-clicking it.
const fs=require('fs'),zlib=require('zlib'),r=f=>fs.readFileSync(f),t=f=>r(f).toString();
const gz=f=>zlib.gzipSync(r(f),{level:9}).toString('base64'), nm='node_modules/';
const font=w=>`@font-face{font-family:Overpass;font-weight:${w};font-display:swap;src:url(data:font/woff2;base64,${r(`${nm}@fontsource/overpass/files/overpass-latin-${w}-normal.woff2`).toString('base64')}) format("woff2")}`;
const data=(id,s)=>`<script type="text/plain" id="${id}">${s}</script>\n`, safe=s=>s.replace(/<\/script/gi,'<\\/script').replace(/\/\/# sourceMappingURL=.*$/m,'');
const uri=(f,t)=>`data:${t};base64,${r(f).toString('base64')}`, inner=s=>s.replace(/^[\s\S]*?<svg[^>]*>|<\/svg>\s*$/g,'');
const logo=inner(t('src/art/logo.svg')), art=t('src/art/truck.svg')+t('src/art/scenery.svg')+`<g id="hd-shapes">${logo}</g><symbol id="hd" viewBox="0 0 100 100">${logo}</symbol>`;
const stencil=`@font-face{font-family:"Saira Stencil One";font-display:swap;src:url(${uri(nm+'@fontsource/saira-stencil-one/files/saira-stencil-one-latin-400-normal.woff2','font/woff2')}) format("woff2")}`;
const parts={'/*ICONSVG*/':uri('src/art/favicon.svg','image/svg+xml'),'/*ICON48*/':uri('src/art/icon-48.png','image/png'),'/*ICON180*/':uri('src/art/icon-180.png','image/png'),'/*ART*/':art,'/*INTRO*/':'\n'+t('src/intro.js'),'/*FONTS*/':[400,600,700,800].map(font).join('\n')+'\n'+stencil,'/*CSS*/':t('src/style.css'),'/*RULES*/':'\n'+t('src/rules.js'),
 '<!--DATA-->':data('cities',t('src/cities.txt'))+data('big',t('src/big.txt'))+data('ocr-worker',gz(nm+'tesseract.js/dist/worker.min.js'))+data('ocr-core',gz(nm+'tesseract.js-core/tesseract-core-simd-lstm.wasm.js'))+data('ocr-lang',r(nm+'@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz').toString('base64')),
 '/*TESSERACT*/':safe(t(nm+'tesseract.js/dist/tesseract.min.js')),'/*PARSER*/':safe(t('src/parser.js')),'/*READER*/':safe(t('src/reader.js')),'/*APP*/':safe(t('src/app.js'))};
let out=t('src/page.html'); for(const k in parts) out=out.replace(k,()=>parts[k]);
fs.writeFileSync('index.html',out); console.log('index.html',(out.length/1e6).toFixed(1)+' MB');
