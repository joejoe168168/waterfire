// Re-record Season 4 clears after editing a room: node qa-season4-record.cjs 6   (or 6-10, or nothing for all)
// Follows the steps in qa-season4-plans.cjs with the movement planner, then rewrites qa-season4-routes.js.
'use strict';
const fs = require('node:fs'), path = require('node:path');
const Q = require('./qa-season4-lib.cjs'), plans = require('./qa-season4-plans.cjs');
const { T, search, tick, open, SEASON4_LEVELS: LEVELS } = Q;
const enc=t=>{const c=a=>a?(a.dir||0)+1+(a.jump?3:0):1;const s=t.map(a=>String.fromCharCode(97+c(a&&a.fire)*6+c(a&&a.water)));let o='',i=0;while(i<s.length){let j=i;while(s[j]===s[i])j++;o+=s[i]+(j-i>1?j-i:'');i=j}return o};
function dump(lv){const g=lv.grid.map(r=>r.slice());for(const[k,c]of[['fire','F'],['water','W']]){const p=lv[k];const x=Math.floor((p.x+13)/T),y=Math.floor((p.y+45)/T);if(g[y])g[y][x]=c}
 for(const p of lv.plats)for(let i=0;i<p.wT;i++){const y=Math.floor(p.y/T),x=Math.floor(p.x/T)+i;if(g[y]&&g[y][x]=='.')g[y][x]='-'}
 for(const b of lv.boxes){const y=Math.floor((b.y+17)/T),x=Math.floor((b.x+17)/T);if(g[y])g[y][x]='B'}
 for(const q of lv.gems)if(!q.got)g[Math.floor(q.y/T)][Math.floor(q.x/T)]=q.kind[0]=='f'?'r':q.kind=='white'?'*':'b';
 return '    '+[...Array(32)].map((_,i)=>i%10).join('')+'\n'+g.map((r,y)=>String(y).padStart(3)+' '+r.join('')).join('\n')+'\n'+`F(${((lv.fire.x+13)/T).toFixed(2)},${((lv.fire.y+46)/T).toFixed(2)}) W(${((lv.water.x+13)/T).toFixed(2)},${((lv.water.y+46)/T).toFixed(2)}) t=${lv.time.toFixed(1)} braz=${lv.braziers.map(b=>+b.on)} plants=${lv.plants.map(b=>+b.on)} boil=${lv.kettles.map(k=>k.boil.toFixed(1)+(k.full?'f':''))} coils=${lv.coils.map(c=>+c.on)} deaths=${lv.deaths}`}
class Fail extends Error{}
function player(i,verbose){
  const lv=open(i),trace=[];
  const run=t=>{for(const a of t){tick(lv,a);trace.push(a);if(lv.deaths)throw new Fail('death\n'+dump(lv));if(lv.done)return}};
  const at=(k,x,y,tol)=>l=>{const p=l[k];return p.onGround&&Math.abs((p.x+13)/T-x)<tol&&(y===undefined||Math.abs((p.y+46)/T-y)<.3)};
  const plan=(k,x,y,o)=>{o=o||{};const goal=typeof x==='function'?x:at(k,x,y,o.tol||.2);const t0=Date.now();const r=search(lv,k,goal,{limit:o.limit||2500,worldKey:o.world});if(verbose)console.log(`   ${k} ${typeof x==='function'?'cond':x+','+y} ${r?r.length+'t':'NONE'} ${search.states} states ${Date.now()-t0}ms`);if(!r)throw new Fail(`${k} cannot reach ${x},${y}\n`+dump(lv));return r};
  const api={lv,trace,T,dump:()=>console.log(dump(lv)),
    f:(x,y,o)=>run(plan('fire',x,y,o)),w:(x,y,o)=>run(plan('water',x,y,o)),
    both:(a,b)=>{const A=plan('fire',...a),B=plan('water',...b);const n=Math.max(A.length,B.length);run(Array.from({length:n},(_,i)=>({fire:A[i]&&A[i].fire,water:B[i]&&B[i].water})))},
    wait:n=>run(Array(n).fill(null)),
    until:(c,n=1500)=>{for(let j=0;j<n;j++){if(lv.done||c(lv))return;run([null])}throw new Fail('until timed out '+c+'\n'+dump(lv))},
    hold:(a,n)=>run(Array(n).fill(a)),
    burn:(x,y,o)=>{const c=lv.thornAt.get(x+','+y);run(plan('fire',l=>l.thornAt.get(x+','+y).state>0,0,o));api.until(()=>c.state===2);api.wait(30)},
    melt:(n,o)=>{const b=lv.iceblocks[n];const t=plan('fire',l=>l.iceblocks[n].heat>0,0,o);run(t);const p=lv.fire;const dir=p.x+13<b.x?1:p.x+13>b.x+b.w?-1:0;for(let j=0;j<90&&!b.melted;j++)run([{fire:{dir}}])},
    grow:(n,o)=>{run(plan('water',l=>l.plants[n].on,0,o));api.leaf(n)},
    wilt:(n,o)=>{run(plan('fire',l=>!l.plants[n].on,0,o));api.fold(n)},
    light:(n,o)=>run(plan('fire',l=>l.braziers[n].on&&l.fire.onGround,0,o)),
    douse:(n,o)=>run(plan('water',l=>!l.braziers[n].on&&l.water.onGround,0,o)),
    gem:(k,x,y,o)=>{const j=lv.gems.findIndex(g=>Math.floor(g.x/T)===x&&Math.floor(g.y/T)===y);if(j<0)throw new Fail('no gem at '+x+','+y);run(plan(k,l=>l.gems[j].got&&l[k].onGround,0,o))},
    gate:(n)=>{const g=lv.plats.filter(p=>p.gate)[n];const a=g.y;api.until(()=>Math.hypot(g.x-g.bx,g.y-g.by)<1)},
    shut:(n)=>{const g=lv.plats.filter(p=>p.gate)[n];api.until(()=>Math.hypot(g.x-g.ax,g.y-g.ay)<1)},
    boil:(n,o)=>run(plan('fire',l=>l.kettles[n].boil>0&&l.fire.onGround,0,o)),
    fill:(n,o)=>run(plan('water',l=>l.kettles[n].full&&l.water.onGround,0,o)),
    push:(k,n,x)=>{const b=lv.boxes[n];const o=lv.boxes.filter(b=>b.orb)[n]||b;const c=()=>(o.x+17)/T;const dir=Math.sign(x-c());const oi=lv.boxes.indexOf(o);run(plan(k,l=>{const q=l.boxes[oi],p=l[k];return p.onGround&&Math.abs((p.x+13)/T-(q.x+17)/T+dir*1.05)<.25&&Math.abs(p.y+46-q.y-34)<9},0));for(let j=0;j<900&&(x-c())*dir>.05&&!(o.y/T>16.9&&Math.abs(c()-x)<.3);j++)run([{[k]:{dir}}]);if((x-c())*dir>.3)throw new Fail('push stuck at '+c()+'\n'+dump(lv))},
    leaf:n=>api.until(l=>Math.abs(l.plants[n].slab.y-l.plants[n].slab.by)<1),
    fold:n=>api.until(l=>Math.abs(l.plants[n].slab.y-l.plants[n].slab.ay)<1)};
  return api;
}

const file = path.join(__dirname, 'qa-season4-routes.js'), routes = require(file);
const [lo, hi = lo] = (process.argv[2] || '1-' + LEVELS.length).split('-').map(Number);
let failed = 0;
for (let i = lo - 1; i < hi; i++) {
  try {
    const p = player(i); plans[i](p); p.wait(10);
    const missed = p.lv.gems.filter(g => !g.got).length;
    if (!p.lv.done || missed) throw new Fail((p.lv.done ? 'missed ' + missed + ' crystals' : 'doors not both occupied') + '\n' + dump(p.lv));
    routes[i] = enc(p.trace); console.log(`S4-${i + 1} ${LEVELS[i].name}: ${p.lv.time.toFixed(1)}s`);
  } catch (e) { failed++; console.error(`S4-${i + 1} ${LEVELS[i].name}: ${e instanceof Fail ? e.message : e.stack}`); }
}
const head = fs.readFileSync(file, 'utf8').split('module.exports')[0];
fs.writeFileSync(file, head + 'module.exports = [\n' + routes.map((r, i) => `  /* ${i + 1} ${LEVELS[i].name} */\n  '${r}'`).join(',\n') + '\n];\n');
if (failed) process.exit(1);
