'use strict';
// Visual and challenge layer: collision maps and movement stay in the main game.
const polishStyle = document.createElement('style');
polishStyle.textContent = `
.challenge-row{display:flex;gap:8px;justify-content:center;margin:18px 0 4px}
.challenge{padding:8px 11px;border:1px solid #6c969755;border-radius:10px;color:#8aa7a7;font-size:12px}
.challenge.earned{color:#f9e3a2;border-color:#dabe6980;background:#bca75418}
#runGoal{font-size:11px;color:#bce6df;margin-left:9px}
`;
document.head.appendChild(polishStyle);
Save.data.medals = Save.data.medals || {};
const goal = document.createElement('span'); goal.id='runGoal';
$('timer').parentElement.appendChild(goal);
const challenges = document.createElement('div'); challenges.className='challenge-row';
document.querySelector('.win-grade').after(challenges);

const oldUpdate = Level.prototype.update;
Level.prototype.update = function(dt) {
  if (!this.feedback) this.feedback=[];
  for(const f of this.feedback) f.life-=dt;
  this.feedback=this.feedback.filter(f=>f.life>0);
  const before=this.gems.filter(g=>g.got).length;
  const previouslyCollected=new Set(this.gems.filter(g=>g.got));
  oldUpdate.call(this,dt);
  const got=this.gems.filter(g=>g.got).length;
  if(got>before){
    for(const g of this.gems.filter(g=>g.got&&!previouslyCollected.has(g))){
      const team=this.lastGemKind && this.lastGemKind!==g.kind;
      this.lastGemKind=g.kind;
      this.feedback.push({x:g.x,y:g.y,text:team?'Great teamwork!':'+1 crystal',color:team?'#ffe4a0':g.kind==='fire'?'#ffc18a':'#a1eaff',life:1.5});
    }
    if(got===this.gems.length){
      UI.toast('Every crystal collected! Bring both heroes home.',2600);
      for(const d of this.doors)this.burst(d.x+d.w/2,d.y,'#ffe4a0',18,95,true);
    }
  }
};
const oldHud=UI.hud;
UI.hud=function(level){
  oldHud.call(this,level);
  const sd=Save.seasonData();
  const best=sd.times && sd.times[level.index];
  goal.textContent=`${level.deaths===0?'✦ Clean run':'↻ '+level.deaths} · Par ${fmtTime(level.def.par)}${best?' · Best '+fmtTime(best):''}`;
};
const oldComplete=Game.levelComplete;
Game.levelComplete=function(level){
  // Ignore a delayed win callback if the player already restarted or changed level.
  if(this.level!==level||this.state!=='play')return;
  const sd=Save.seasonData();
  sd.medals=sd.medals||{};
  const earned=[level.gems.every(g=>g.got),level.deaths===0,level.time<=level.def.par];
  const prev=sd.medals[level.index]||[];
  if(!level.assisted)sd.medals[level.index]=earned.map((e,i)=>e||!!prev[i]);
  challenges.innerHTML=['◆ Crystal collector','✦ Flawless team','◷ Beat the par'].map((label,i)=>`<span class="challenge ${earned[i]?'earned':''}">${earned[i]?'✓ ':''}${label}</span>`).join('');
  oldComplete.call(this,level);
};
const oldReset=Save.reset;
Save.reset=function(){oldReset.call(this);this.data.medals={};this.save()};

Game.showConnections=false;
const hintButton=document.createElement('button');
hintButton.textContent='?';hintButton.title='Show switch connections (H)';
hintButton.setAttribute('aria-label','Show switch connections');hintButton.setAttribute('aria-pressed','false');
$('btnRestart').before(hintButton);
hintButton.onclick=()=>{
  Game.showConnections=!Game.showConnections;
  hintButton.setAttribute('aria-pressed',String(Game.showConnections));
  hintButton.style.color=Game.showConnections?'#ffe3a0':'';
  UI.toast(Game.showConnections?'Follow the dotted lines from switches to platforms.':'Connections hidden',1800);
};
const oldOnKey=Game.onKey;
Game.onKey=function(code){if(code==='KeyH'&&this.state==='play')hintButton.click();else oldOnKey.call(this,code)};
Render.connections=function(level){
  if(!Game.showConnections||Game.state!=='play')return;
  ctx.save();ctx.lineWidth=2;ctx.setLineDash([4,7]);
  ctx.lineDashOffset=motionPreference.matches?0:-this.t*15;
  for(const control of [...level.buttons,...level.levers,...(level.timers||[]),...(level.sensors||[]),...(level.rings||[])]){
    const x=control.x+T/2,y=control.y+T/2;
    ctx.strokeStyle=level.trigger(control.id)?'#acf7bfaa':'#ffdd9488';
    const targets=[...level.plats,...(level.fans||[]),...(level.mirrors||[]),...(level.frosts||[]),...(level.emitters||[]),...(level.springs||[]),...(level.bridges||[]),...(level.belts||[]),...(level.gpads||[]),...(level.cannons||[]),...(level.currents||[]),...(level.barriers||[]),...(level.phases||[])];
    for(const platform of targets.filter(p=>p.id&&(p.id===control.id||p.id.split(/[&|]/).includes(control.id)))){
      const px=platform.x+(platform.w||T)/2,py=platform.y+(platform.h||T)/2;
      ctx.beginPath();ctx.moveTo(x,y);ctx.bezierCurveTo(x,y-50,px,py-50,px,py);ctx.stroke();
      ctx.beginPath();ctx.arc(px,py,8,0,Math.PI*2);ctx.stroke();
    }
  }
  ctx.restore();
};
