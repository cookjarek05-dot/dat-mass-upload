// Draws the Home Depot style sign (orange square, white stencil lettering on the diagonal) as plain shapes.
// To use an official logo file instead, replace src/home-depot/art/logo.svg with it (keep it square) and run: npm run build
const fs=require('fs'),ot=require('opentype.js'),{decompress}=require('wawoff2');
decompress(fs.readFileSync('node_modules/@fontsource/stardos-stencil/files/stardos-stencil-latin-700-normal.woff2')).then(u=>{const b=Buffer.from(u);
const f=ot.parse(b.buffer.slice(b.byteOffset,b.byteOffset+b.length));
// text, height of the capitals, distance down the diagonal, width along it (all in a 100 x 100 square)
const lines=[['THE',14.6,36.2,39],['HOME',23.4,58.4,85],['DEPOT',15.6,82.2,62]];
const S=Math.SQRT2; let d='';
for(const [t,h,v,w] of lines){ const p=f.getPath(t,0,0,100),bb=p.getBoundingBox(),kx=w/(bb.x2-bb.x1),ky=h/(bb.y2-bb.y1);
  const base=v-50*S+h/2+12.3, x0=-w/2; const q=(x,y)=>{const a=x0+(x-bb.x1)*kx,c=base+(y-bb.y2)*ky;return `${(50+(a+c)/S).toFixed(2)} ${(50+(c-a)/S).toFixed(2)}`};
  for(const c of p.commands) d+=c.type==='Z'?'Z':c.type+(c.x1!==undefined?q(c.x1,c.y1)+' ':'')+(c.x2!==undefined?q(c.x2,c.y2)+' ':'')+q(c.x,c.y); }
fs.writeFileSync('src/home-depot/art/logo.svg',`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#f96302" d="M0 0h100v100H0z"/><path fill="#fff" stroke="#fff" stroke-width="1.1" stroke-linejoin="round" d="${d}"/></svg>\n`);
console.log('logo.svg',fs.statSync('src/home-depot/art/logo.svg').size,'bytes');
});
