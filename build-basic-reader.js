// Makes src/basic-core.js.gz: the reading engine as plain JavaScript, for computers that block WebAssembly.
// Only needed again if tesseract.js-core is updated. Takes about a minute.
const fs=require('fs'),os=require('os'),zlib=require('zlib'),path=require('path'),{execFileSync}=require('child_process');
const dir='node_modules/tesseract.js-core/', tmp=path.join(os.tmpdir(),'basic-core.js');
if(!process.env.KEEP||!fs.existsSync(tmp)) execFileSync('node',['node_modules/binaryen/bin/wasm2js',dir+'tesseract-core-lstm.wasm','-O3','--enable-bulk-memory','--enable-nontrapping-float-to-int','--enable-sign-ext','-o',tmp]);
let js=fs.readFileSync(tmp,'utf8').replace(/^import .*$/gm,'').replace(/^export var [\s\S]*$/m,''); const at=js.lastIndexOf('var retasmFunc = asmFunc('); js=js.slice(0,at).replace(/^\s+/gm,'');
// Engine calls that pass 64-bit numbers: which argument is one (it arrives as two halves), and C, which returns one.
const wide={x:4,z:5,A:0,B:0,E:1,M:1};
const glue=fs.readFileSync(dir+'tesseract-core-lstm.js','utf8');
for(const k in wide) if(!new RegExp(`[,{]${k}:function\\([a-z,]*\\)\\{[^}]{0,40}-9007199254740992|[,{]M:function`).test(glue)) throw new Error('The engine changed: check '+k);
const out=`var TesseractCore=(function(){${js}
var hi=0,wide=${JSON.stringify(wide)};
var WebAssembly={RuntimeError:Error,instantiate:function(b,imports){var a=Object.assign({},imports.a);
Object.keys(wide).forEach(function(k){var f=imports.a[k],i=wide[k];a[k]=function(){var v=[].slice.call(arguments);v.splice(i,2,(v[i]>>>0)+v[i+1]*4294967296);return f.apply(null,v)}});
a.C=function(x){var r=BigInt(imports.a.C(x));hi=Number(BigInt.asIntN(32,r>>BigInt(32)));return Number(BigInt.asIntN(32,r))};
return Promise.resolve({instance:{exports:asmFunc({a:a,env:{getTempRet0:function(){return hi},setTempRet0:function(v){hi=v}}})},module:{}})}};
${glue.replace(/if\(typeof exports==="object"[\s\S]*$/,'')}
return TesseractCore})();`;
fs.writeFileSync('src/basic-core.js.gz',zlib.gzipSync(out,{level:9})); console.log('basic-core.js.gz',(fs.statSync('src/basic-core.js.gz').size/1e6).toFixed(1)+' MB, unpacked',(out.length/1e6).toFixed(1)+' MB');
