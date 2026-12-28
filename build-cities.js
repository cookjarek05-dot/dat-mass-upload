// Merges two open city datasets into a compact "ST:City|City|..." list, one state per line.
const fs=require('fs');const {codes}=require('zipcodes/lib/codes.js');const more=require('all-the-cities');
const ok=new Set("AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY".split(" "));
const by={};
const caps=s=>(s.match(/[A-Z]/g)||[]).length;
const add=(st,c)=>{ if(!ok.has(st))return; c=c.trim().replace(/\s+/g,' '); if(!/^[A-Za-z][A-Za-z .'\-]*$/.test(c))return;
  const k=c.toLowerCase(); const m=by[st]??=new Map(); if(!m.has(k)||caps(c)>caps(m.get(k)))m.set(k,c); };
for(const z of Object.values(codes)) add(z.state,z.city);
for(const c of more) if(c.country==='US') add(c.adminCode,c.name);
for(const [c,s] of [['City of Industry','CA'],['Industry','CA'],['City of Commerce','CA'],['Fort Worth','TX']]) add(s,c);
fs.writeFileSync('src/cities.txt',Object.keys(by).sort().map(s=>s+':'+[...by[s].values()].sort().join('|')).join('\n'));
let n=0;for(const s in by)n+=by[s].size;console.log(Object.keys(by).length,'states',n,'cities',fs.statSync('src/cities.txt').size,'bytes');

const big=more.filter(c=>c.country==='US'&&c.population>=20000&&ok.has(c.adminCode)).sort((a,b)=>b.population-a.population).map(c=>c.name+', '+c.adminCode).filter(c=>/^[A-Za-z .'\-]+, [A-Z]{2}$/.test(c));
fs.writeFileSync('src/big.txt',[...new Set(big)].join('|'));console.log(big.length,'larger cities');
