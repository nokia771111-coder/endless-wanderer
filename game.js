'use strict';
const by=id=>document.getElementById(id);
const canvas=by('world'),ctx=canvas.getContext('2d'),mini=by('mini').getContext('2d');
const W=744,H=416, LIMIT=4, saveKey='endless-wanderer-v1';
const keys=new Set(), joy={x:0,y:0,id:null};
let s=null, room=null, screen='', last=0, clock=0, notice=0, autosave=0, activeFx=[], projectiles=[];
let sound={volume:.35,mute:false},audio=null,beat=0,trackTime=0;
const rand=n=>Math.floor(Math.random()*n), clamp=(n,a,b)=>Math.max(a,Math.min(n,b)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const shuffle=a=>{const b=[...a];for(let i=b.length-1;i>0;i--){const j=rand(i+1);[b[i],b[j]]=[b[j],b[i]];}return b;};
function option(label,fn){const b=document.createElement('button');b.textContent=label;b.onclick=()=>{wakeAudio();fn();};return b;}
function menu(kind,title,body,actions){
 screen=kind;by('title').textContent=title;by('content').replaceChildren();by('actions').replaceChildren();
 if(typeof body==='string'){const p=document.createElement('p');p.textContent=body;by('content').append(p);}else if(body)by('content').append(body);
 for(const [label,fn] of actions)by('actions').append(option(label,fn));
 by('overlay').hidden=false;keys.clear();resetStick();
}
function closeMenu(){screen='';by('overlay').hidden=true;}
function flash(msg){by('notice').textContent=msg;notice=3.7;}
function readSave(){
 try{const data=JSON.parse(localStorage.getItem(saveKey));return data?.s&&JOBS[data.s.job]&&data?.room?data:null;}catch{return null;}
}
function save(){
 if(!s||!room)return;
 try{localStorage.setItem(saveKey,JSON.stringify({s,room}));}catch{flash('瀏覽器無法保存進度；請使用允許本機存檔的瀏覽器。');}
}
try{sound={...sound,...JSON.parse(localStorage.getItem(saveKey+'-audio'))};}catch{}
function wakeAudio(){try{audio??=new (window.AudioContext||window.webkitAudioContext)();if(audio.state==='suspended')audio.resume().catch(()=>{});}catch{}}
function tone(freq,duration=.12,gain=.12,type='triangle',offset=0){
 if(!audio||sound.mute||!sound.volume)return;
 const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime+offset;
 o.type=type;o.frequency.value=freq;g.gain.setValueAtTime(gain*sound.volume,t);g.gain.exponentialRampToValueAtTime(.001,t+duration);
 o.connect(g).connect(audio.destination);o.start(t);o.stop(t+duration);
}
function music(dt){
 if(!audio||!s)return;
 trackTime-=dt;if(trackTime>0)return;
 const boss=room.enemies.some(e=>e.boss&&e.hp>0);
 const scale=boss?[110,131,110,156,104,123,104,147]:[[147,185,220,247,220,185,165,196],[131,165,196,220,196,165,147,175],[110,131,165,147,110,131,175,165],[98,117,147,156,98,117,131,147]][s.zone];
 const note=scale[(beat++)%scale.length];trackTime=boss?.21:.42;
 tone(note,.25,.068,'triangle');if(beat%2===1)tone(note*2,.15,.038,'square',.07);
}
function settings(back){
 const div=document.createElement('div'),label=document.createElement('label'),range=document.createElement('input');
 range.type='range';range.min=0;range.max=100;range.value=Math.round(sound.volume*100);label.append('音量 ',range);
 const write=()=>{try{localStorage.setItem(saveKey+'-audio',JSON.stringify(sound));}catch{}};
 range.oninput=()=>{sound.volume=Number(range.value)/100;write();tone(330);};
 const mute=option(sound.mute?'解除靜音':'靜音',()=>{sound.mute=!sound.mute;write();mute.textContent=sound.mute?'解除靜音':'靜音';});
 div.append(label,mute);menu('settings','音效設定',div,[['返回',back]]);
}
function home(){
 const cached=readSave();
 menu('home','無盡旅人', '晨鐘已沉默三年。你在村莊醒來，不記得自己的名字，只握著一枚斷裂的鐘印。',[
 ['開始新遊戲',()=>chooseJob(Boolean(cached))],...(cached?[['繼續遊戲',()=>restore(cached)]]:[]),['遊戲設定',()=>settings(home)]]);
}
function chooseJob(hasSave){
 const description='戰士：生命與防禦最高，旋風斬橫掃四周。\n法師：遠距離火彈，火焰爆破在目標周圍炸開。\n刺客：快攻、高暴擊，瞬影突襲穿越戰線。';
 menu('jobs','選擇職業',description,[...Object.keys(JOBS).map(job=>[job,()=>{
  if(hasSave){menu('confirm','開始新旅程？','這會覆蓋目前的冒險存檔。',[['確認開始',()=>newGame(job)],['返回',()=>chooseJob(true)]]);}else newGame(job);
 }]),['返回',home]]);
}
function stats(){
 const j=JOBS[s.job],u=s.up;const r={hp:j.hp+u.hp,mp:j.mp,atk:j.atk+u.atk,def:j.def,crit:j.crit+u.crit,mov:j.mov,haste:u.haste,cool:u.cool};
 for(const g of Object.values(s.equip)) if(g)r[g.stat]+=g.value;
 r.crit=Math.min(.85,r.crit);return r;
}
function newGame(job){
 s={job,zone:0,stage:0,lv:1,xp:0,gold:35,hp:JOBS[job].hp,mp:JOBS[job].mp,x:86,y:163,faceX:1,faceY:0,
  up:{atk:0,hp:0,crit:0,haste:0,cool:0},bag:[],equip:{},pot:[4,3,0],quest:false,marks:0,ach:{},kills:0,deaths:0,earned:0,chests:0,time:0,cleared:[],claimed:{},bounty:[false,false,false,false],finished:false,dead:false,pending:0,offers:[],a:0,k:0,d:0,ifr:0,dash:0};
 enter(0,0);story('醒來的清晨','你在晨鐘村醒來。長老認得你手上的碎片，卻只說：「去森林找回第一枚鐘印。在那之前，先準備好行囊。」');
}
function restore(data){
 s=data.s;room=data.room;activeFx=[];projectiles=[];closeMenu();
 if(s.finished)ending();else if(s.dead)deathMenu();else if(s.pending)levelMenu();
}
function story(title,body,after=closeMenu){menu('story',title,body,[['繼續',after]]);}
function makeRoom(zone,stage){
 const world=WORLDS[zone],boss=stage===LIMIT;
 const props=zone===0?[{x:75,y:59,w:53,h:30,kind:'house'},{x:226,y:54,w:60,h:29,kind:'house'},{x:361,y:54,w:65,h:29,kind:'house'},{x:108,y:255,w:57,h:28,kind:'house'},{x:490,y:257,w:112,h:46,kind:'water'}]:[
  {x:172,y:57,w:48,h:35,kind:zone===1?'tree':'wall'},{x:315,y:302,w:52,h:33,kind:zone===1?'tree':'wall'},
  {x:557,y:65,w:67,h:33,kind:zone===1?'water':'wall'},{x:573,y:298,w:49,h:34,kind:zone===1?'tree':'wall'}];
 if(zone&&stage%2===1)props.push({x:419,y:253,w:93,h:24,kind:zone===1?'water':'wall'});
 if(zone&&stage%3===2)props.push({x:205,y:343,w:108,h:32,kind:zone===1?'tree':'wall'});
 const hidden=zone===2&&!boss?{x:330,y:67,w:54,h:22,kind:'secret'}:null;
 if(hidden)props.push(hidden);
 const enemies=[];
 if(zone){
  if(boss)enemies.push(enemy(world.boss,473,203,true,0));
  else for(let i=0;i<7+zone+stage;i++){
   const col=i%4,row=Math.floor(i/4);
   let x=239+col*105+rand(40),y=116+row*70+rand(22);
   while(props.some(p=>x>p.x-10&&x<p.x+p.w+10&&y>p.y-10&&y<p.y+p.h+10))y-=35;
   enemies.push(enemy(world.mobs[(i+stage)%3],x,y,false,stage));
  }
 }
 const chests=zone?(boss?[{x:510,y:148,locked:true},{x:660,y:290,locked:true}]:[
  {x:119,y:334},{x:673,y:68,locked:true},{x:hidden?357:678,y:hidden?78:342,secret:true,locked:!hidden}]):[];
 const noRewards=s.cleared.includes(zone+':'+stage);
 if(noRewards)for(const c of chests)c.open=true;
 const claimed=s.claimed?.[zone+':'+stage];
 if(claimed)for(const i of claimed.chests)if(chests[i])chests[i].open=true;
 enemies.forEach((e,i)=>{e.id=i;});
 return {enemies,props,chests,hidden,noRewards,opened:false,traps:zone>=2?[{x:306,y:202},{x:547,y:221},{x:630,y:145}]:[],gateX:700,gateY:203};
}
function enemy(name,x,y,boss,stage){
 const [hp,atk,speed,color,type]=MONSTERS[name];
 const max=hp+(boss?0:stage*4);return {name,x,y,hp:max,max,atk,speed,color,type,boss,wait:.5+Math.random(),tell:0,hit:0,dead:0,pattern:0};
}
function enter(zone,stage){
 s.zone=zone;s.stage=stage;s.x=zone?55:86;s.y=zone?203:163;
 s.a=s.k=s.d=s.ifr=s.dash=0;
 room=makeRoom(zone,stage);activeFx=[];projectiles=[];closeMenu();save();
}
function openGate(){return room.enemies.every(e=>e.hp<=0);}
function nearest(items,range){
 return items.filter(e=>dist(e,s)<=range).sort((a,b)=>dist(a,s)-dist(b,s))[0];
}
function elder(){
 if(!s.quest){
  s.quest=true;save();story('任務｜找回鐘印','消滅三區守門者，收回三枚鐘印。可走到東側森林入口，或按「進入森林」。');
 }else story('晨鐘村長老','森林有三種魔物。武器商人可以補齊裝備，旅店免費恢復。');
}
function forestGate(){
 s.quest=true;
 enter(1,0);
}
function atVillageGate(){return s.x>=680&&Math.abs(s.y-203)<=45;}
function interact(){
 if(!s||screen)return;
 if(!s.zone){
  const n=nearest(NPCS.map(([name,x,y])=>({name,x,y})),38);
  if(n?.name==='長老')elder();
  else if(n?.name==='武器商人')shop('gear');
  else if(n?.name==='道具商人')shop('items');
  else if(n?.name==='旅店'){s.hp=stats().hp;s.mp=stats().mp;save();flash('生命與魔力完全恢復。');}
  else if(n?.name==='森林入口'||atVillageGate())forestGate();
  else flash('靠近村民或入口，再按互動。');
  return;
 }
 if(room.hidden&&!room.opened&&dist(s,{x:room.hidden.x+27,y:room.hidden.y+11})<37){
  room.opened=true;save();tone(420);flash('暗牆移開了，露出一條藏寶通道。');return;
 }
 const c=nearest(room.chests.filter(c=>!c.open&&(!room.hidden||!c.secret||room.opened)),24);
 if(c){
  if(c.locked&&!openGate()){flash('擊敗這一區的魔物才能打開寶箱。');return;}
  c.open=true;claims().chests.push(room.chests.indexOf(c));s.chests++;if(s.chests>=10)award('chests');grantGold(8+s.zone*4);
  loot(Math.min(4,s.zone+(s.stage===LIMIT?1:0)),true);
  if(s.zone>=2){s.pot[0]++;}
  save();tone(660);return;
 }
 if(dist(s,{x:room.gateX,y:room.gateY})<36){
  if(!openGate()){flash('出口封閉：擊敗剩餘魔物。');return;}
  if(s.stage<LIMIT){enter(s.zone,s.stage+1);return;}
  if(s.zone<3){
   const next=s.zone+1;s.hp=Math.min(stats().hp,s.hp+50);s.mp=stats().mp;s.pot[0]+=2;
   enter(next,0);story(WORLDS[next].name,'鐘印為你打開道路。接下來的敵人更快，也更擅長從遠處攻擊。');return;
  }
  s.finished=true;save();ending();return;
 }
 flash('靠近寶箱、暗牆或東側出口再互動。');
}
function claims(){
 s.claimed??={};
 return s.claimed[s.zone+':'+s.stage]??={chests:[],enemies:[]};
}
function grantGold(n){s.gold+=n;s.earned+=n;}
function award(id){if(s.ach[id])return;s.ach[id]=true;flash('成就：'+ACH.find(a=>a[0]===id)[1]);}
function gear(slot,rarity){
 const stat=['atk','def','mov','crit'][slot],value=[[4,7,11,15,21],[2,3,5,7,10],[4,7,10,14,19],[.04,.07,.11,.16,.23]][slot][rarity];
 return {slot,rarity,stat,value,name:GEAR[slot]};
}
function addGear(g){s.bag.push(g);if(g.rarity===4)award('legend');}
function loot(tier,guaranteed=false){
 if(guaranteed||Math.random()<.23){
  const rarity=guaranteed?(tier===4&&Math.random()<.4?4:Math.max(0,tier-1)+rand(tier?2:1)):rand(tier+1);
  const g=gear(rand(4),rarity);addGear(g);flash('取得 '+RARITY[rarity][0]+'・'+g.name);
 }else if(Math.random()<.28){const i=rand(3);s.pot[i]++;flash('拾取 '+['生命藥水','魔力藥水','強化晶石'][i]);tone(530);}
}
function bar(text,el){const p=document.createElement('div');p.className='line';p.textContent=text;el.append(p);return p;}
function itemName(g){return RARITY[g.rarity][0]+'・'+g.name+'｜'+SLOTS[g.slot]+' · '+g.stat.toUpperCase()+' +'+(g.stat==='crit'?Math.round(g.value*100)+'%':g.value);}
function inventory(){
 const view=document.createElement('div'),a=stats();
 bar('Lv '+s.lv+' '+s.job+'｜HP '+Math.ceil(s.hp)+'/'+a.hp+' · MP '+Math.floor(s.mp)+'/'+a.mp+' · EXP '+s.xp+'/'+need(),view);
 bar('ATK '+a.atk+' · DEF '+a.def+' · CRIT '+Math.round(a.crit*100)+'% · MOV '+a.mov+' · 金幣 '+s.gold,view);
 for(const [i,slot] of SLOTS.entries()){
  const g=s.equip[i],row=bar(slot+'：'+(g?itemName(g):'未裝備'),view);
  if(g){row.style.color=RARITY[g.rarity][1];row.append(option('卸下',()=>{s.bag.push(g);delete s.equip[i];save();inventory();}));}
 }
 for(const [i,g] of s.bag.entries()){
  const row=bar(itemName(g),view);row.style.color=RARITY[g.rarity][1];
  row.append(option('裝備',()=>{const old=s.equip[g.slot];s.bag.splice(i,1);if(old)s.bag.push(old);s.equip[g.slot]=g;save();inventory();}));
 }
 for(const [i,label] of ['生命藥水','魔力藥水','強化晶石'].entries()){
  const row=bar(label+' ×'+s.pot[i],view);
  const b=option('使用',()=>{useItem(i);inventory();});b.disabled=!s.pot[i];row.append(b);
 }
 bar('任務道具：鐘印 '+s.marks+'／3',view);
 menu('bag','背包與角色屬性',view,[['返回',closeMenu]]);
}
function useItem(i){
 if(!s.pot[i]){flash('道具已用完。');return;}
 const a=stats();
 if((i===0&&s.hp>=a.hp)||(i===1&&s.mp>=a.mp)){flash('目前已滿，不消耗道具。');return;}
 s.pot[i]--;
 if(i===0)s.hp=Math.min(a.hp,s.hp+Math.ceil(a.hp*.58));
 if(i===1)s.mp=Math.min(a.mp,s.mp+Math.ceil(a.mp*.65));
 if(i===2)s.up.atk+=2;
 tone(560,.2);flash(['使用生命藥水','使用魔力藥水','強化晶石：永久 ATK +2（本輪）'][i]);save();
}
function shop(kind){
 const view=document.createElement('div');bar('持有金幣：'+s.gold,view);
 function sale(label,cost,deliver){
  const row=bar(label+'｜'+cost+' 金幣',view);
  const b=option('購買',()=>{if(s.gold<cost)return;s.gold-=cost;deliver();tone(510);save();shop(kind);});b.disabled=s.gold<cost;row.append(b);
 }
 if(kind==='gear')for(let i=0;i<4;i++){const g=gear(i,1);sale(itemName(g),[24,22,18,18][i],()=>addGear(g));}
 else ['生命藥水','魔力藥水','強化晶石'].forEach((label,i)=>sale(label,[8,8,26][i],()=>s.pot[i]++));
 menu('shop',kind==='gear'?'武器商人':'道具商人',view,[['離開',closeMenu]]);
}
function quests(){
 const view=document.createElement('div');
 bar('主線：'+(s.quest?'收集鐘印 '+s.marks+'／3':'進入迷霧森林，尋找第一枚鐘印'),view);
 if(s.zone)bar('本區剩餘魔物：'+room.enemies.filter(e=>e.hp>0).length+'・清空後開啟東側出口',view);
 for(const [id,label] of ACH)bar((s.ach[id]?'已達成｜':'未達成｜')+label+(id==='chests'?' '+Math.min(s.chests,10)+'/10':''),view);
 menu('quest','任務與成就',view,[['返回',closeMenu]]);
}
function pause(){menu('pause','旅程暫停','進度已儲存在這個瀏覽器。',[['繼續冒險',closeMenu],['遊戲設定',()=>settings(pause)],['返回首頁',()=>{save();home();}]]);save();}
function ending(){
 const view=document.createElement('div');bar(WORLDS[3].memory,view);
 const seconds=Math.floor(s.time);
 for(const text of ['遊玩時間：'+Math.floor(seconds/60)+' 分 '+seconds%60+' 秒','擊殺魔物：'+s.kills,'死亡次數：'+s.deaths,'取得金幣：'+s.earned,'最終等級：Lv '+s.lv,'成就：'+Object.keys(s.ach).length+'／'+ACH.length])bar(text,view);
 menu('ending','結局｜黎明的鐘聲',view,[['返回首頁',home],['再踏上旅程',()=>chooseJob(true)]]);
}
function deathMenu(){
 menu('dead','旅程在此中斷','重新挑戰本區。裝備、成長與死亡統計保留；已領獎勵的區域不會再次掉落。',[
 ['重新挑戰',()=>{s.dead=false;s.hp=stats().hp;s.mp=stats().mp;s.pot[0]=Math.max(2,s.pot[0]);enter(s.zone,s.stage);if(s.pending)levelMenu();}],['返回首頁',home]]);
}
function need(){return 24+7*(s.lv-1);}
function levelMenu(){
 if(!s.pending){closeMenu();return;}
 if(!s.offers.length)s.offers=shuffle(UPGRADES.map((_,i)=>i)).slice(0,3);
 save();menu('level','升級至 Lv '+s.lv,'選一項能力，這次旅程會保留。',s.offers.map(i=>[UPGRADES[i][0],()=>{
  const [,key,value]=UPGRADES[i];if(key==='heal')s.hp=Math.min(stats().hp,s.hp+Math.ceil(stats().hp*value));else{s.up[key]+=value;if(key==='hp')s.hp+=value;}
  s.pending--;s.offers=[];save();levelMenu();
 }]));
}
function move(o,dx,dy){
 function free(x,y){return x>12&&x<W-12&&y>18&&y<H-10&&!room.props.some(p=>!(room.opened&&p.kind==='secret')&&x>p.x-5&&x<p.x+p.w+5&&y>p.y-4&&y<p.y+p.h+5);}
 if(free(o.x+dx,o.y))o.x+=dx;if(free(o.x,o.y+dy))o.y+=dy;
}
function effect(x,y,color,r=18,label=''){activeFx.push({x,y,color,r,label,t:.45});}
function hit(e,n,critical=false){
 if(e.hp<=0)return;
 e.hp=Math.max(0,e.hp-n);e.hit=.16;effect(e.x,e.y-22,critical?'#ffd36b':'#fff3cf',0,(critical?'暴擊 ':'')+n);
 if(e.hp)return;
 e.dead=.42;effect(e.x,e.y,e.color,18);s.kills++;award('first');
 const id=s.zone+':'+s.stage;
 if(!room.noRewards&&!claims().enemies.includes(e.id)){claims().enemies.push(e.id);grantGold(e.boss?65:3+s.zone);s.xp+=e.boss?58:5+s.zone;loot(Math.min(4,s.zone+(e.boss?1:0)),e.boss);}
 while(s.xp>=need()){s.xp-=need();s.lv++;s.pending++;s.mp=Math.min(stats().mp,s.mp+16);s.hp=Math.min(stats().hp,s.hp+8);}
 if(openGate()&&!s.cleared.includes(id)){
  s.cleared.push(id);s.pot[0]++;if(s.stage===LIMIT){s.marks++;if(s.zone===1)award('forest');if(s.zone===3)award('final');}
 }
 if(openGate()&&e.boss&&!s.bounty[s.zone]){
  s.bounty[s.zone]=true;save();story('記憶碎片｜'+e.name,WORLDS[s.zone].memory,()=>{if(s.pending)levelMenu();else closeMenu();});return;
 }
 if(s.pending){tone(587,.25);tone(784,.3,.13,'triangle',.14);levelMenu();}
 else save();
}
function hurt(n){
 if(s.ifr>0||s.dead)return;
 const damage=Math.max(2,n-stats().def);s.hp=Math.max(0,s.hp-damage);s.ifr=.45;
 effect(s.x,s.y-16,'#ff807c',0,'−'+damage);tone(96,.21,.19,'sawtooth');
 if(!s.hp){s.dead=true;s.deaths++;save();deathMenu();}
}
function attack(skill){
 if(!s.zone){flash('村莊是安全區。');return;}
 const a=stats(),j=JOBS[s.job],alive=room.enemies.filter(e=>e.hp>0);
 function strike(e,power){const critical=Math.random()<a.crit;hit(e,Math.round(a.atk*power*(critical?1.75:1)),critical);}
 if(skill){
  if(s.k>0)return;
  if(s.mp<14){flash('魔力不足。');return;}
  s.mp-=14;s.k=3.8*Math.max(.34,1-a.cool);s.a=Math.max(s.a,.18);
  const target=nearest(alive,120);
  if(s.job==='刺客'){
   const angle=target?Math.atan2(target.y-s.y,target.x-s.x):Math.atan2(s.faceY,s.faceX);
   s.ifr=.48;
   const dashStep=target?clamp(dist(s,target)-5,0,72)/8:8;
   for(let i=0;i<8;i++)move(s,Math.cos(angle)*dashStep,Math.sin(angle)*dashStep);
   effect(s.x,s.y,'#fbc58b',34);
   for(const e of alive.filter(e=>dist(s,e)<39))strike(e,1.75);
  }else{
   const center=s.job==='法師'&&target?target:s,r=s.job==='法師'?53:49;
   effect(center.x,center.y,'#ffab66',r);
   for(const e of alive.filter(e=>dist(e,center)<r))strike(e,1.64);
  }
  tone(196,.32,.2,'sawtooth');return;
 }
 if(s.a>0)return;
 s.a=j.rate/(1+a.haste);tone(s.job==='法師'?440:160,.09,.13,'square');
 const target=nearest(alive,j.reach);
 if(s.job==='法師'){
  const angle=target?Math.atan2(target.y-s.y,target.x-s.x):Math.atan2(s.faceY,s.faceX);
  projectiles.push({x:s.x,y:s.y,dx:Math.cos(angle)*245,dy:Math.sin(angle)*245,t:.45,enemy:false,strike:e=>strike(e,1)});
 }else{
  effect(s.x+s.faceX*10,s.y+s.faceY*10,'#fae0a1',16);
  if(target)strike(target,1);
 }
}
function action(key){
 if(screen)return;
 if(key==='j'||key==='k')attack(key==='k');
 if(key===' '&&s.d<=0){s.d=1.05;s.dash=.19;s.ifr=.25;tone(250,.09);}
 if(key==='e')interact();
 if(key==='b')inventory();
 if(key==='q'||key==='m')useItem(key==='q'?0:1);
}
function ai(e,dt){
 if(e.hp<=0){e.dead=Math.max(0,e.dead-dt);return;}
 e.hit=Math.max(0,e.hit-dt);e.wait-=dt;
 const d=dist(s,e),phase=e.hp/e.max;
 if(e.tell>0){
  e.tell-=dt;
  if(e.tell<=0){
   if(e.pattern===2){
    for(let i=0;i<8;i++){const a=i*Math.PI/4+clock;projectiles.push({x:e.x,y:e.y,dx:Math.cos(a)*115,dy:Math.sin(a)*115,t:3,enemy:true,power:e.atk});}
   }else if(dist(s,{x:e.tx,y:e.ty})<e.radius)hurt(e.atk+(e.boss?3:0));
   effect(e.tx,e.ty,e.boss?'#ff805b':'#eb9a7b',e.radius);
   e.wait=e.boss?(phase<.35?.63:1.05):.95;
  }
  return;
 }
 const ranged=e.type==='mage',range=e.boss?125:ranged?104:21;
 if(d<range&&e.wait<=0){
  e.pattern=e.boss?(phase<.35?rand(3):phase<.68?rand(2):0):0;
  e.radius=e.boss?(e.pattern===1?67:e.pattern===2?29:43):ranged?25:17;
  e.tx=e.pattern===1||e.pattern===2?e.x:s.x;e.ty=e.pattern===1||e.pattern===2?e.y:s.y;
  e.tell=e.boss?(phase<.35?.54:.79):ranged?.62:.33;
  if(e.boss)tone(78,.33,.18,'square');
 }else if(d<205&&d>(ranged?68:14)){
  const dx=(s.x-e.x)/d,dy=(s.y-e.y)/d,v=e.speed*(e.boss&&phase<.35?1.45:1),x=e.x,y=e.y;
  move(e,dx*v*dt,dy*v*dt);
  if(Math.hypot(e.x-x,e.y-y)<v*dt*.25)move(e,-dy*v*dt,dx*v*dt);
 }
 for(const other of room.enemies){
  if(other===e||other.hp<=0)continue;
  const gap=dist(e,other);
  if(gap>0&&gap<14)move(e,(e.x-other.x)/gap*dt*19,(e.y-other.y)/gap*dt*19);
 }
}
function update(dt){
 if(notice>0&&(notice-=dt)<=0)by('notice').textContent='';
 if(!s||screen)return;
 clock+=dt;s.time+=dt;music(dt);
 for(const k of ['a','k','d','ifr','dash'])s[k]=Math.max(0,s[k]-dt);
 const a=stats();
 let x=(keys.has('d')||keys.has('arrowright')?1:0)-(keys.has('a')||keys.has('arrowleft')?1:0)+joy.x;
 let y=(keys.has('s')||keys.has('arrowdown')?1:0)-(keys.has('w')||keys.has('arrowup')?1:0)+joy.y;
 const norm=Math.hypot(x,y);
 if(norm>.1&&!s.dash){x/=Math.max(1,norm);y/=Math.max(1,norm);s.faceX=x;s.faceY=y;}
 if(s.dash){x=s.faceX*3.45;y=s.faceY*3.45;}
 move(s,x*a.mov*dt,y*a.mov*dt);s.walk=Math.hypot(x,y)>0.1;
 if(!s.zone&&s.walk&&atVillageGate()){forestGate();return;}
 s.mp=Math.min(a.mp,s.mp+dt*(s.zone?2.0:10));
 if(keys.has('j'))attack(false);
 if(screen)return;
 for(const e of room.enemies){ai(e,dt);if(screen)return;}
 for(const p of projectiles){
  p.x+=p.dx*dt;p.y+=p.dy*dt;p.t-=dt;
  if(p.enemy){if(dist(s,p)<10){hurt(p.power);p.t=0;}}
  else{
   const e=room.enemies.find(e=>e.hp>0&&dist(e,p)<(e.boss?17:9));
   if(e){p.strike(e);p.t=0;}
  }
  if(screen)break;
 }
 projectiles=projectiles.filter(p=>p.t>0);
 if(!screen&&room.traps.some(t=>dist(s,t)<13)&&Math.sin(clock*2.2)>.45)hurt(19+s.zone);
 activeFx=activeFx.filter(e=>(e.t-=dt)>0);
 if((autosave+=dt)>5){autosave=0;save();}
}
function draw(){
 ctx.fillStyle='#182523';ctx.fillRect(0,0,480,270);
 const villageAction=by('village-action');
 villageAction.hidden=!s||s.zone!==0||Boolean(screen);
 const villageLabel='進入森林';
 if(villageAction.textContent!==villageLabel)villageAction.textContent=villageLabel;
 if(!s||!room){titleScene(ctx,performance.now()/1000);return;}
 const cameraX=Math.round(clamp(s.x-240,0,W-480)),cameraY=Math.round(clamp(s.y-135,0,H-270));
 ctx.save();ctx.translate(-cameraX,-cameraY);
 for(let y=Math.floor(cameraY/16)*16;y<cameraY+270;y+=16)for(let x=Math.floor(cameraX/16)*16;x<cameraX+480;x+=16)tile(ctx,x,y,s.zone,x+y*11,clock);
 for(const p of room.props)if(!(room.opened&&p.kind==='secret'))prop(ctx,p,s.zone,clock);
 if(s.zone>=2)for(const t of room.traps){
  ctx.fillStyle=Math.sin(clock*2.2)>.45?'#ee9678':'#8b6471';
  for(let i=0;i<3;i++){ctx.fillRect(t.x-8+i*7,t.y-2,3,6);ctx.fillRect(t.x-7+i*7,t.y-5,1,3);}
 }
 for(const c of room.chests)if(!room.hidden||!c.secret||room.opened)chestArt(ctx,c.x,c.y,c.open);
 const gate=openGate();
 ctx.fillStyle=gate?'#8cc695':'#a97474';ctx.fillRect(695,183,16,39);ctx.fillStyle='#243137';ctx.fillRect(699,188,8,35);
 for(const y of [148,255]){
  ctx.fillStyle='#62443d';ctx.fillRect(718,y,4,19);ctx.fillStyle='#e57e45';ctx.fillRect(716,y-6-(Math.floor(clock*9)%3),8,8);
  ctx.fillStyle='#ffd479';ctx.fillRect(719,y-4,3,6);
 }
 if(!s.zone)for(const [name,x,y] of NPCS){
  if(name!=='森林入口')sprite(ctx,'hero',x,y,'#cf9c71',1,0);
  ctx.font='10px sans-serif';ctx.textAlign='center';ctx.fillStyle='#fff0c7';ctx.fillText(name,x,y-15);
 }
 for(const e of room.enemies)if(e.tell>0){
  ctx.beginPath();ctx.arc(e.tx,e.ty,e.radius,0,Math.PI*2);ctx.fillStyle='#ff583650';ctx.fill();
  ctx.strokeStyle='#ffa275';ctx.setLineDash([3,3]);ctx.stroke();ctx.setLineDash([]);
 }
 const actors=[...room.enemies,{...s,hero:true}].sort((a,b)=>a.y-b.y);
 for(const e of actors){
  if(e.hero){
   if(e.ifr<=0||Math.floor(clock*21)%2===0)sprite(ctx,'hero',e.x,e.y,JOBS[e.job].color,2,e.walk?clock:0,false,e.a>.13);
   continue;
  }
  if(e.hp<=0&&!e.dead)continue;
  ctx.globalAlpha=e.hp>0?1:e.dead/.42;
  sprite(ctx,e.type,e.x,e.y,e.color,e.boss?3:1,e.hp>0?clock:0,e.hit>0,e.tell>0);
  ctx.globalAlpha=1;
  if(e.hp>0&&(e.boss||e.hp<e.max)){
   const width=e.boss?44:20,y=e.y-(e.boss?36:14);
   ctx.fillStyle='#29212e';ctx.fillRect(e.x-width/2,y,width,3);
   ctx.fillStyle='#eb9273';ctx.fillRect(e.x-width/2,y,width*e.hp/e.max,3);
  }
 }
 for(const p of projectiles){ctx.fillStyle=p.enemy?'#ec82db':'#ffc974';ctx.fillRect(p.x-2,p.y-2,5,5);ctx.fillStyle='#fff4b3';ctx.fillRect(p.x,p.y,2,2);}
 for(const f of activeFx){
  ctx.globalAlpha=Math.min(1,f.t*4);ctx.fillStyle=f.color;
  if(f.label){ctx.textAlign='center';ctx.font='bold 11px sans-serif';ctx.fillText(f.label,f.x,f.y-(.45-f.t)*27);}
  else for(let i=0;i<10;i++){const a=i*Math.PI/5,r=f.r*(1-f.t*.9);ctx.fillRect(f.x+Math.cos(a)*r,f.y+Math.sin(a)*r,3,2);}
 }
 ctx.restore();ctx.globalAlpha=1;
 mini.clearRect(0,0,82,49);
 const dot=(x,y,color,n=2)=>{mini.fillStyle=color;mini.fillRect(x/W*80,y/H*47,n,n);};
 for(const o of room.props)if(!(room.opened&&o.kind==='secret'))dot(o.x,o.y,'#68837b',4);
 for(const e of room.enemies)if(e.hp>0)dot(e.x,e.y,'#dd7e74',e.boss?4:2);
 for(const c of room.chests)if(!c.open&&(!c.secret||room.opened))dot(c.x,c.y,'#dfbc72');
 dot(700,203,gate?'#a3e891':'#bd7580',4);dot(s.x,s.y,'#fff6ca',3);
 const a=stats(),left=room.enemies.filter(e=>e.hp>0).length;
 by('hud').textContent=WORLDS[s.zone].name+(s.zone?' · '+(s.stage===LIMIT?'首領':(s.stage+1)+'/'+LIMIT)+' · 魔物 '+left:'')+'\nLv '+s.lv+' ｜ HP '+Math.ceil(s.hp)+'/'+a.hp+' ｜ MP '+Math.floor(s.mp)+'/'+a.mp+'\n金幣 '+s.gold+' ｜ 藥水 '+s.pot[0]+' ｜ 技能 '+(s.k>0?s.k.toFixed(1)+' 秒':'可用');
}
function frame(now){const dt=Math.min(.034,(now-last)/1000)||0;last=now;update(dt);draw();requestAnimationFrame(frame);}
window.addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();
 if(e.target instanceof HTMLInputElement)return;
 if(k==='escape'&&s){if(screen==='pause'||['bag','quest','shop'].includes(screen))closeMenu();else if(!screen)pause();return;}
 if(!s||screen)return;
 if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(k))e.preventDefault();
 keys.add(k);if(!e.repeat)action(k);
});
window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
window.addEventListener('blur',()=>{keys.clear();resetStick();});
window.addEventListener('pagehide',save);
document.addEventListener('visibilitychange',()=>{if(document.hidden){keys.clear();resetStick();save();}});
function resetStick(){joy.id=null;joy.x=joy.y=0;by('knob').style.transform='';}
const stick=by('stick');
function steer(e){
 const r=stick.getBoundingClientRect(),x=e.clientX-r.x-r.width/2,y=e.clientY-r.y-r.height/2,m=Math.max(30,Math.hypot(x,y));
 joy.x=x/m;joy.y=y/m;by('knob').style.transform='translate('+(joy.x*21)+'px,'+(joy.y*21)+'px)';
}
stick.onpointerdown=e=>{if(screen||joy.id!==null)return;e.preventDefault();joy.id=e.pointerId;stick.setPointerCapture(e.pointerId);steer(e);};
stick.onpointermove=e=>{if(e.pointerId===joy.id)steer(e);};
stick.onlostpointercapture=stick.onpointercancel=stick.onpointerup=e=>{if(e.pointerId===joy.id)resetStick();};
for(const b of document.querySelectorAll('[data-key]')){
 b.onpointerdown=e=>{if(!s||screen)return;e.preventDefault();b.setPointerCapture(e.pointerId);const k=b.dataset.key;keys.add(k);action(k);};
 b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>keys.delete(b.dataset.key);
}
by('village-action').onclick=()=>{if(s&&!screen&&!s.zone){wakeAudio();forestGate();}};
by('bag').onclick=()=>{if(s&&!screen)inventory();};
by('quest').onclick=()=>{if(s&&!screen)quests();};
by('pause').onclick=()=>{if(s&&!screen)pause();};
home();requestAnimationFrame(frame);
