'use strict';
const $ = id => document.getElementById(id);
const canvas=$('game'), ctx=canvas.getContext('2d',{alpha:false});
const W=640,H=360,FLOOR=302;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const makeCanvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
const keys=new Set(), taps=new Set(), atlases={}, portraits={};
let selected=1, mode='loading', ranger=RANGERS[1], player, zone=0, world, enemies=[],bolts=[],particles=[],pickups=[];
let camera=0, clock=0, hitStop=0, shake=0, comboCount=0, comboTimer=0, toastTimer=0;
let dialog=[], dialogDone, run=null, last=0, accumulator=0, muted=false, audioContext;
let storageOK=true, profile={name:'',results:[],checkpoint:null};
try { const saved=JSON.parse(localStorage.getItem('organelle-patrol-v3')); if(saved&&Array.isArray(saved.results))profile={...profile,...saved}; }catch(e){storageOK=false}
function save(){try{localStorage.setItem('organelle-patrol-v3',JSON.stringify(profile));}catch(e){storageOK=false} $('saveNote').textContent=storageOK?'Progress saves in this browser. Export a copy of your results for class.':'Browser saving is unavailable. Export your results before closing the game.';}
function tone(freq,duration=.08,shape='square',volume=.025){
 if(muted)return;
 try{audioContext ||= new (window.AudioContext||window.webkitAudioContext)();if(audioContext.state==='suspended')audioContext.resume();
 const o=audioContext.createOscillator(),g=audioContext.createGain();o.type=shape;o.frequency.setValueAtTime(freq,audioContext.currentTime);o.frequency.exponentialRampToValueAtTime(Math.max(40,freq*.45),audioContext.currentTime+duration);g.gain.setValueAtTime(volume,audioContext.currentTime);g.gain.exponentialRampToValueAtTime(.001,audioContext.currentTime+duration);o.connect(g);g.connect(audioContext.destination);o.start();o.stop(audioContext.currentTime+duration);}catch(e){}
}
function readImage(src){return new Promise((resolve,reject)=>{const image=new Image();image.onload=()=>resolve(image);image.onerror=reject;image.src=src;});}
function cleanCell(image,sx,sy,sw,sh,slate=false){
 const c=makeCanvas(sw,sh),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(image,sx,sy,sw,sh,0,0,sw,sh);
 const data=g.getImageData(0,0,sw,sh),p=data.data,seen=new Uint8Array(sw*sh),stack=[];
 const background=i=>{const a=p[i*4+3],r=p[i*4],v=p[i*4+1],b=p[i*4+2];return a<150||(slate?r>=45&&r<95&&v>=60&&v<118&&b>=90&&b<160&&b-v>18&&v-r>4:Math.min(r,v,b)>195&&Math.max(r,v,b)-Math.min(r,v,b)<28);};
 function enqueue(i){if(!seen[i]&&background(i)){seen[i]=1;stack.push(i);}}
 for(let x=0;x<sw;x++){enqueue(x);enqueue((sh-1)*sw+x)}for(let y=0;y<sh;y++){enqueue(y*sw);enqueue(y*sw+sw-1)}
 for(let k=0;k<stack.length;k++){const i=stack[k];p[i*4+3]=0;const x=i%sw,y=Math.floor(i/sw);if(x)enqueue(i-1);if(x<sw-1)enqueue(i+1);if(y)enqueue(i-sw);if(y<sh-1)enqueue(i+sw)}
 // Keep the connected character silhouette; discard detached atlas noise.
 const labels=new Int32Array(sw*sh);let largest=0,largestSize=0,label=0;
 for(let i=0;i<sw*sh;i++){
  if(labels[i]||p[i*4+3]<150)continue;
  label++;const component=[i];labels[i]=label;
  for(let k=0;k<component.length;k++){
   const at=component[k],x=at%sw,y=Math.floor(at/sw);
   for(const next of [x>0?at-1:-1,x<sw-1?at+1:-1,y>0?at-sw:-1,y<sh-1?at+sw:-1]){
    if(next>=0&&!labels[next]&&p[next*4+3]>=150){labels[next]=label;component.push(next);}
   }
  }
  if(component.length>largestSize){largest=label;largestSize=component.length;}
 }
 let minX=sw,minY=sh,maxX=0,maxY=0;
 for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
  const i=y*sw+x;
  if(labels[i]!==largest||p[i*4+3]<150||x<2||x>=sw-2||y<2||y>=sh-2)p[i*4+3]=0;
  else{minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}
 }

 g.putImageData(data,0,0);
 return {canvas:c,bounds:[minX,minY,maxX,maxY]};
}
/* Sprites arrive pre-cut (tools/bake_sprites.py): 128 x 112 frames, feet at (64,102). Loading them only draws images,
   never reads canvas pixels, because some browsers (Edge on Xbox) return blank pixel data and every character vanished. */
async function loadAtlas(id,cols,rows,height){
 const image=await readImage(ASSETS[id+'-sheet']);
 if(image.width===cols*128&&image.height===rows*112){atlases[id]=Array.from({length:cols*rows},(_,i)=>{const out=makeCanvas(128,112);out.getContext('2d').drawImage(image,(i%cols)*128,Math.floor(i/cols)*112,128,112,0,0,128,112);return out;});return;}
 const sw=Math.floor(image.width/cols),sh=Math.floor(image.height/rows),raw=[];
 for(let i=0;i<cols*rows;i++)raw.push(cleanCell(image,(i%cols)*sw,Math.floor(i/cols)*sh,sw,sh));
 const baselineHeight=Math.max(1,raw[0].bounds[3]-raw[0].bounds[1]+1),scale=height/baselineHeight;
 atlases[id]=raw.map(({canvas:cell,bounds},i)=>{
 const out=makeCanvas(128,112),g=out.getContext('2d');g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';
 const base=bounds[3]+1;g.drawImage(cell,64-sw*scale/2,102-base*scale,sw*scale,sh*scale);return out;
 });
}
async function loadPortrait(id){
 const image=await readImage(ASSETS[id+'-approved']);
 if(image.width===120&&image.height===160){const out=makeCanvas(120,160);out.getContext('2d').drawImage(image,0,0);portraits[id]=out;return;}const cell=cleanCell(image,0,0,image.width,image.height,true);
 const [x,y,right,bottom]=cell.bounds;const out=makeCanvas(120,160),g=out.getContext('2d');
 const scale=145/Math.max(1,bottom-y);g.drawImage(cell.canvas,60-(x+right)*scale/2,8-y*scale,image.width*scale,image.height*scale);portraits[id]=out;
}
let environment;
const environments={};
function filtered(art,filter){const c=makeCanvas(art.width,art.height),g=c.getContext('2d');g.filter=filter;g.drawImage(art,0,0);return c;}
/* Enemy families. Each one fights differently. Until its own sprite sheet is added (src/packed/<family>-sheet.png,
   4 columns x 3 rows like bacteria-sheet.png), it borrows the bacteria art with a color shift as a stand-in. */
const ENEMY_FAMILY={atp:'radical',ribosome:'misfolded',rougher:'misfolded',golgi:'misfolded',cytoplasm:'bacteria',membrane:'bacteria',mito:'radical',nucleus:'retrovirus',smoother:'radical',lysosome:'bacteria',dna:'retrovirus',rna:'retrovirus',mitosis:'mutant',crispr:'miniphage'};
const FAMILY={
 bacteria:{name:'Bacteria',height:48,speed:1,hp:0,tip:'Bacteria have broken in. Combo them down.'},
 retrovirus:{name:'Retroviruses',height:46,speed:1,hp:0,placeholder:'hue-rotate(150deg) saturate(1.3)',tip:'Retroviruses latch on and drain your health. Attack or dodge (C) to shake them off.'},
 mutant:{name:'Mutated cells',height:50,speed:1.05,hp:1,placeholder:'hue-rotate(230deg) saturate(1.4)',tip:'Mutated cells split in two when wounded. Finish them with big hits like kicks and dive kicks.'},
 misfolded:{name:'Misfolded proteins',height:52,speed:.62,hp:3,placeholder:'hue-rotate(300deg) saturate(.8) brightness(.95)',tip:'Misfolded proteins are slow and tough, and they clump together if you leave them side by side.'},
 radical:{name:'Free radicals',height:40,speed:1.6,hp:-2,placeholder:'hue-rotate(60deg) saturate(1.6) brightness(1.15)',tip:'Free radicals are fast and erratic, and some float. Dive kicks knock floaters down.'},
 miniphage:{name:'Mini-phages',height:46,speed:1,hp:0,placeholder:'hue-rotate(110deg) saturate(.6) brightness(1.2)',tip:'Mini-phages leap at you. Dodge (C) as they come down.'}
};
async function load(){
 document.fonts?.load('16px "Press Start 2P"').catch(()=>{});
 let count=0;const total=RANGERS.length+2;
 for(const r of RANGERS){await Promise.all([loadAtlas(r.id,4,4,74),loadPortrait(r.id)]);$('loadProgress').textContent=++count+'/'+total;}
 await loadAtlas('bacteria',4,3,48);$('loadProgress').textContent=++count+'/'+total;
 for(const [family,info] of Object.entries(FAMILY)){if(family==='bacteria')continue;if(ASSETS[family+'-sheet'])await loadAtlas(family,4,3,info.height);else atlases[family]=atlases.bacteria.map(c=>filtered(c,info.placeholder));}
 await loadAtlas('phage',4,2,104);if(ASSETS['crisprmech-sheet']){const im=await readImage(ASSETS['crisprmech-sheet']);atlases.crisprmech=Array.from({length:16},(_,i)=>{const o=makeCanvas(192,168);o.getContext('2d').drawImage(im,(i%4)*192,Math.floor(i/4)*168,192,168,0,0,192,168);return o;});}if(ASSETS['phagefib-sheet'])await loadAtlas('phagefib',4,2,104);for(const name of ['environment','archive','membranes'])environments[name]=await readImage(ASSETS[name]);
 environment=environments.environment;
 $('loading').hidden=true;$('student').value=profile.name;buildRoster();selectRanger(selected);save();if(introSeen()||/nointro/.test(location.search))showTitle();else showIntroGate();last=performance.now();requestAnimationFrame(tick);
}
/* head-and-shoulders crop of a Ranger's portrait for the select grid (falls back to the idle sprite) */
const mugs={};
function mugshot(id){
 if(mugs[id])return mugs[id];const out=makeCanvas(160,160),g=out.getContext('2d'),src=portraits[id];
 const mm=typeof SPRITE_META!=='undefined'&&SPRITE_META.mug[id];
 if(src&&mm){const w=74;g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(src,mm[0]-w/2,mm[1]-4,w,w,0,0,160,160);}
 else if(src&&src.getContext){const d=src.getContext('2d').getImageData(0,0,src.width,src.height).data;let top=src.height,xs=0,n=0;
  for(let y=0;y<src.height&&top===src.height;y++)for(let x=0;x<src.width;x++)if(d[(y*src.width+x)*4+3]>40){top=y;break;}
  for(let y=top;y<top+18&&y<src.height;y++)for(let x=0;x<src.width;x++)if(d[(y*src.width+x)*4+3]>40){xs+=x;n++;}
  const cx=n?xs/n:src.width/2,w=74;g.imageSmoothingEnabled=true;g.imageSmoothingQuality='high';g.drawImage(src,cx-w/2,top-4,w,w,0,0,160,160);}
 else{g.imageSmoothingEnabled=false;g.drawImage(atlases[id][0],-16,-6,192,168);}
 return mugs[id]=out;
}
function buildRoster(){
 $('roster').replaceChildren();RANGERS.forEach((r,i)=>{const b=document.createElement('button');b.className='ranger';b.style.setProperty('--color',r.color);b.setAttribute('aria-label','Select '+r.name+' Ranger');
 const art=mugshot(r.id);
 const title=document.createElement('strong'),SHORT={'Cell Membrane':'Membrane',Mitochondria:'Mito'};const full=document.createElement('span'),short=document.createElement('span');full.className='full';short.className='short';full.textContent=r.name;short.textContent=SHORT[r.name]||r.name;title.append(full,short);const sub=document.createElement('small');const done=profile.results.some(v=>v.ranger===r.id),locked=r.id==='crispr'&&crisprLocked();sub.textContent=done?'Mission cleared ✓':locked?'🔒 Clear 7 Rangers ('+clearedOthers()+'/7)':r.role;if(locked)b.classList.add('locked');
 b.append(art,title,sub);if(done){const st=document.createElement('span');st.className='star';st.textContent='★';st.setAttribute('aria-label','cleared');b.append(st);}if(locked){const st=document.createElement('span');st.className='star lock';st.textContent='🔒 '+clearedOthers()+'/7';st.setAttribute('aria-label','locked');b.append(st);}b.onclick=()=>{selectRanger(i);tone(520,.05,'square');};$('roster').append(b);});
}
/* teacher override: with the locked CRISPR Ranger selected, press Start Mission 5 times quickly (or B 5 times) unlocks the finale
   until the page is reloaded. Nothing is saved, so students on another device are not affected. */
let knocks=[];function teacherKnock(){if(!crisprLocked())return;const t=performance.now();knocks=knocks.filter(k=>t-k<3000);knocks.push(t);
 if(knocks.length>=5){knocks=[];UNLOCK_ALL=true;tone(660,.12,'triangle');setTimeout(()=>tone(990,.2,'triangle'),120);buildRoster();selectRanger(RANGERS.findIndex(r=>r.id==='crispr'));$('selectedStory').textContent='✓ Teacher override: the CRISPR finale is unlocked until you reload the page.';}}
function selectRanger(i){selected=i;showcaseClock=0;ranger=RANGERS[i];const ms=$('missionSelect');if(ms.style){ms.style.setProperty('--rc',ranger.color);if(!ms.dataset.bg&&typeof ASSETS!=='undefined'){ms.dataset.bg=1;ms.style.setProperty('--selbg','url('+ASSETS.environment+')');}}
 const route=$('selRoute');if(route&&route.replaceChildren)route.replaceChildren(...(ranger.zones||[]).map(z=>{const li=document.createElement('li');li.textContent=z;return li;}));
 const cleared=new Set(profile.results.map(v=>v.ranger)).size;if($('selCount'))$('selCount').textContent=cleared+'/'+RANGERS.length+' CLEARED';$('selectedName').textContent=ranger.name+' Ranger';$('selectedRole').textContent=ranger.role.toUpperCase();$('selectedStory').textContent=ranger.id==='crispr'&&crisprLocked()?'🔒 THE FINAL BATTLE. Clear 7 other Rangers’ missions to unlock it ('+clearedOthers()+'/7 cleared so far).':ranger.intro;
 const g=$('selectedArt').getContext('2d');g.clearRect(0,0,300,280);g.imageSmoothingEnabled=false;g.drawImage(atlases[ranger.id][0],-10,-4,320,280);
 [...$('roster').children].forEach((b,j)=>{b.classList.toggle('selected',i===j);b.setAttribute('aria-pressed',String(i===j));});if(typeof fitSelect==='function')try{fitSelect();if(PADUI.on)$('roster').children[i]?.scrollIntoView?.({block:'nearest'});}catch(_){}$('resume').hidden=profile.checkpoint?.id!==ranger.id;
}
function showModal(tag,title,text,actions=[]){$('panel').classList.toggle('scan',false);$('overlay').classList.toggle('full',false);$('modalText').hidden=false;$('modalTag').textContent=tag;$('modalTitle').textContent=title;$('modalText').textContent=text;$('choices').replaceChildren();$('modalActions').replaceChildren();for(const [label,fn]of actions){const b=document.createElement('button');b.textContent=label;b.onclick=fn;$('modalActions').append(b)}$('overlay').hidden=false;keys.clear();taps.clear();}
function talk(lines,done){mode='dialog';dialog=lines.slice();dialogDone=done;$('speech').hidden=false;keys.clear();taps.clear();nextLine()}
/* Story text types out letter by letter. Enter / Continue first finishes the line, then advances. */
let typing=null;
function renderTyping(){const t=typing,n=Math.floor(t.shown);$('lineShown').textContent=t.text.slice(0,n);$('lineRest').textContent=t.text.slice(n);$('next').textContent=n<t.text.length?'Skip ▸▸':'Continue ↵';}
function typeStep(dt){
 const t=typing;if(!t||t.shown>=t.text.length)return;
 if(t.wait>0){t.wait-=dt;return;}
 const before=Math.floor(t.shown);t.shown=Math.min(t.text.length,t.shown+dt*52);const now=Math.floor(t.shown);
 if(now>before){const ch=t.text[now-1];if('.!?'.includes(ch)&&t.text[now]===' ')t.wait=.2;else if(',;:—'.includes(ch))t.wait=.08;
  if(/\S/.test(ch)&&++t.count%2===0)tone(t.pitch+(t.count%3)*40,.025,'triangle',.012);renderTyping();}
}
function nextLine(){if(mode!=='dialog')return;if(typing&&typing.shown<typing.text.length){typing.shown=typing.text.length;typing.wait=0;renderTyping();return;}if(!dialog.length){typing=null;$('speech').hidden=true;dialogDone();canvas.focus();return;}const [id,raw]=dialog.shift(),text=keyWords(raw);$('speaker').textContent=id==='phage'?'PHAGE':((RANGERS.find(r=>r.id===id)?.name||'CRISPR')+' RANGER').toUpperCase();typing={text,shown:0,wait:.12,count:0,pitch:id==='phage'?260:id==='crispr'?560:680};$('line').setAttribute('aria-label',text);renderTyping();const g=$('portrait').getContext('2d');g.fillStyle='#203953';g.fillRect(0,0,72,88);g.imageSmoothingEnabled=false;if(portraits[id])g.drawImage(portraits[id],27,0,70,68,0,0,72,88);else g.drawImage(atlases.phage[0],30,0,66,66,0,0,72,88);}
function startMission(resume=false){
 if(ranger.id==='crispr'&&crisprLocked()){teacherKnock();if(crisprLocked()){tone(110,.2,'sawtooth',.03);$('selectedStory').textContent='🔒 Locked: clear 7 other Rangers first ('+clearedOthers()+'/7). CRISPR’s mission is the final battle.';}return;}
 profile.name=$('student').value.trim();const cp=resume&&profile.checkpoint?.id===ranger.id?profile.checkpoint:null;
 run=cp?.run?structuredClone(cp.run):{id:Date.now(),seconds:0,answers:[],retries:0,score:0};
 $('missionSelect').hidden=true;$('screen').hidden=false;$('controls').hidden=false;$('mobile').hidden=false;document.body?.classList?.add('playing');$('pause').hidden=false;loadZone(cp?cp.zone:0);tone(520,.15,'triangle');
}
function makeWorld(index){
 const boss=index===3,route=RANGERS.findIndex(r=>r.id===ranger.id);
 const w=boss?{...newZone('boss'),length:1100,platforms:[[280,110,235],[700,110,235]]}:buildZone(index,route);
 return Object.assign(w,{terminal:{x:boss?170:w.length-180,done:false},boss,cleared:false,shieldUnlocked:false,shieldActive:false});
}
function loadZone(index){
 zone=index;world=makeWorld(index);
 environment=environments[['nucleus','dna','rna','mitosis','crispr'].includes(ranger.id)?'archive':['atp','membrane','mito','golgi','smoother','lysosome'].includes(ranger.id)?'membranes':'environment'];player={x:90,y:FLOOR,vx:0,vy:0,face:1,hp:10,energy:6,ground:true,coyote:.1,jumpBuffer:0,action:null,inv:0,dodge:0,dodgeCool:0,energyClock:0,runClock:0,chain:0,combo:0,queue:false,carry:null,ride:null,latch:null};
 enemies=[];if(world.boss){if(bossDef())bossDef().setup();else enemies.push(makeEnemy(790,3));}else for(const [x,type] of world.spawns)enemies.push(makeEnemy(x,type));
 camera=0;bolts=[];particles=[];pickups=[];ghosts=[];rings=[];hitStop=0;shake=0;comboCount=0;comboTimer=0;$('overlay').hidden=true;$('speech').hidden=true;
 profile.checkpoint={id:ranger.id,zone,run:structuredClone(run)};save();
 const intro=world.boss?ranger.boss:ranger.tasks[zone][0]+'. '+(zone===0?ranger.intro:'The next station is in '+ranger.zones[zone]+'.');
 const molecule=CARGO[ranger.id][zone]?.toLowerCase();
 const styleLine={platform:'The route ahead is broken. Ride the moving platforms, stay out of the toxic pools, and grab the three '+molecule+' molecules.',
  combat:(world.mode?world.mode.line+' ':'Phage forces are massing here. ')+'Every arena you clear frees a '+molecule+' molecule.',
  puzzle:'Three gates are sealed with biology locks. Solve each one to free a '+molecule+' molecule.'}[world.style];
 const lines=world.boss&&bossDef()?bossDef().lines():[['crispr',intro],[ranger.id,world.boss?'At half strength he will raise a shield. I’ll use the control station on the left to disable it, then finish the fight.':styleLine]];
 if(world.style==='puzzle')lines.push([ranger.id,world.rooms[0].cfg.line.replace(/\.$/,'')+'. '+(world.rooms[0].kind==='carry'?'E picks things up and uses machines.':world.rooms[0].kind==='sequence'?'I hit the switches with punches, kicks or dive kicks.':'I hit the switches with punches or kicks.')]);
 if(world.shooter)lines.push(['crispr',world.shooter.def.controls||'First-person mode! Aim with the mouse or the arrow keys and fire with a click or Z. On a touchscreen, just tap where you want to fire.']);
 else if(zone===0)lines.push(['crispr','Z chains two punches into a kick. Press Z in the air to slam down with a dive kick. X draws your blaster and C dodges. Press E at the station when you have all three molecules.']);
 if(zone===0&&!world.boss&&!world.shooter)lines.push(['crispr',FAMILY[ENEMY_FAMILY[ranger.id]].tip]);
 talk(lines,()=>mode='play');updateHUD();
}
function makeEnemy(x,type){const family=type===3?'phage':(world&&world.family)||ENEMY_FAMILY[ranger.id]||'bacteria',info=FAMILY[family],hp=type===3?70:Math.max(3,5+type*2+(info?.hp||0));return {x,y:FLOOR,home:x,type,family,hp,max:hp,face:-1,state:'approach',timer:.4+(x%5)*.1,clock:0,hurt:0,dead:0,attackCount:0,hit:false,walk:0,scale:1,drop:0,lift:0};}
/* on touch screens, key names in messages become the on-screen button names */
function touchWords(t){return t.replace(/First-person mode! Aim with the mouse or the arrow keys and fire with a click or Z\. On a touchscreen, just tap where you want to fire\./,'First-person mode! Tap where you want to fire.')
 .replace(/Top-down mode! Move with the arrow keys \(or hold a finger on the screen\)\./,'Top-down mode! Hold a finger where you want to go.').replace(/Move with the arrow keys and hold Z to spray\. On a touchscreen, hold a finger on the goo: you walk to it and spray it\./,'Hold a finger on the goo: you walk to it and spray it.')
 .replace(/Run around the ring with the arrow keys \(or hold a finger on the screen\) and punch with Z\./,'Hold a finger where you want to run; you punch virions automatically.').replace(/ Z gives a burst of speed\./,' Tap B for a burst of speed.')
 .replace(/\(aim and click, or arrows \+ Z\)/,'(tap where you want to fire)').replace(/Fire, tap or press E to run/g,'Tap to run').replace(/Fire \(or press E\)/g,'Tap').replace(/Fire, tap or press [EZ]/g,'Tap').replace(/Press Z, tap or click/g,'Tap')
 .replace(/Mouse: click the amino acid on the rim/,'Tap the amino acid on the rim').replace(/Keys: ← → pick · ↑ ↓ jump a quarter · Z confirm/,'Tap an amino acid on the rim to add it').replace(/Type the letters on your keyboard: /,'Tap the letters: ')
 .replace(/\bZ chains/g,'B chains').replace(/([Pp])ress Z\b/g,'$1ress B').replace(/\bC dodges/g,'L dodges').replace(/\(C\)/g,'(L)').replace(/\b([Pp])ress E\b/g,'$1ress USE').replace(/\[E\]/g,'[USE]').replace(/^E · /,'USE · ').replace(/ — press E at/g,' — press USE at').replace(/the arrow keys/g,'the D-pad');}
function keyWords(t){if(typeof PADUI!=='undefined'&&PADUI.on)return padWords(t);if(!touchUI.on)return t;return touchWords(t);}
function toast(text,seconds=2.8){text=keyWords(text);$('toast').textContent=text;$('toast').hidden=false;toastTimer=seconds;}
function updateHUD(){if(!player)return;$('rangerName').textContent=ranger.name.toUpperCase();$('health').firstElementChild.style.width=player.hp*10+'%';$('health').setAttribute('aria-valuenow',player.hp);$('energy').textContent='BLASTER '+Math.floor(player.energy)+'/6';const count=world.cells.filter(c=>c.taken).length;const cm=combatHUD(),extra=world.lock?(world.mode?.custom?'LOCKDOWN':'LOCKDOWN · wave '+Math.max(1,Math.min(world.lock.waves.length,world.lock.wave+1))+'/'+world.lock.waves.length)+(cm?' · '+cm:''):world.style==='puzzle'?puzzleObjective():cm||null;$('objective').textContent=world.boss?(world.shieldActive&&!world.shieldUnlocked?(bossDef()?'DRAGON':'PHAGE')+' SHIELD · Left station [E]':(bossDef()?bossDef().name:'PHAGE')+' · Final encounter'):ranger.zones[zone]+' · '+(world.terminal.done?'Reach the exit':extra&&count<3?extra+' · '+CARGO[ranger.id][zone]+' '+count+'/3':count<3?CARGO[ranger.id][zone]+' '+count+'/3':'Activate station [E]');}
function burst(x,y,color,count=12){for(let i=0;i<count;i++){const a=Math.random()*Math.PI*2,s=30+Math.random()*120;particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s-40,life:.25+Math.random()*.25,max:.5,color});}}
function attack(kind){if(player.dodge>0||player.inv>.68)return;if(player.action){if(kind==='melee')player.queue=true;return;}if(kind==='shoot'&&player.energy<1){toast('Blaster recharging — melee restores energy');return;}
 if(kind==='melee'){player.combo=player.chain>0?player.combo%3+1:1;player.action={kind:player.combo===3?'kick':'punch',time:0,duration:player.combo===3?.5:.34,hit:false};player.queue=false;}
 else{player.action={kind:'shoot',time:0,duration:.48,hit:false};player.energy-=1;updateHUD();}
}
/* Dive kick: press Z (attack) in the air. A short tuck, then a steep diagonal kick.
   Hitting an enemy bounces the Ranger back up; hitting the floor sends out a small shockwave. */
const DIVE_TUCK=.12;let ghosts=[],rings=[];
function diveKick(){const p=player;if(p.action||p.dodge>0||p.inv>.68)return;p.action={kind:'dive',time:0,duration:Infinity,hit:false};p.queue=false;tone(300,.08,'triangle');}
function updateDive(p,dt){
 const a=p.action;a.time+=dt;if(a.time<DIVE_TUCK)return;
 if(!a.whoosh){a.whoosh=true;tone(620,.16,'sawtooth',.018);}
 a.trail=(a.trail||0)+dt;if(a.trail>.025){a.trail=0;ghosts.push({x:p.x,y:p.y,face:p.face,life:.2});}
 if(Math.random()<.6)particles.push({x:p.x-p.face*(10+Math.random()*30),y:p.y-20-Math.random()*50,vx:-p.face*120,vy:-200,life:.12,max:.12,color:'#e9fff8'});
 const footX=p.x+p.face*29,footY=p.y-2;
 const room=roomAt(p.x);if(room?.switches)for(const s of room.switches){const top=switchBase(room,s)-30;if(Math.abs(s.x-footX)<28&&footY>top-6&&footY<top+30){pressSwitch(room,s);hitStop=.05;p.vy=-300;p.vx=-p.face*60;p.action=null;p.chain=.5;return;}}
 for(const e of enemies){
  if(e.hp<=0)continue;const boss=e.type===3;
  if(Math.abs(e.x-footX)<(boss?46:32)&&footY>e.y-(boss?102:50)&&footY<e.y+6){
   damageEnemy(e,5,36);hitStop=.07;shake=5;burst(footX,footY-6,'#fff4c2',16);
   p.vy=-330;p.vx=-p.face*70;p.action=null;p.chain=.5;p.energy=Math.min(6,p.energy+.5);tone(140,.12,'square',.03);updateHUD();return;
  }
 }
 if(p.ground){
  for(const e of enemies)if(e.hp>0&&Math.abs(e.x-p.x)<72&&Math.abs(e.y-p.y)<24)damageEnemy(e,2,24);
  rings.push({x:p.x+p.face*18,y:p.y,life:.38});shake=Math.max(shake,5);if(typeof rumble==='function')rumble(.35,90);burst(p.x+p.face*18,p.y-4,'#9fe8ff',14);tone(70,.18,'sawtooth',.035);
  p.vx=0;p.action={kind:'land',time:0,duration:.2,hit:true};
 }
}
function damageEnemy(e,amount,knock=14){
 if(e.hp<=0)return;
 if(e.dragon&&bossDef()?.hit?.(e,amount))return;
 if(e.type===3&&!world.shieldUnlocked){
  if(world.shieldActive){toast('Shield active — use the left station [E]');return;}
  if(e.hp-amount<=e.max/2){
   e.hp=e.max/2;world.shieldActive=true;bolts=[];
   toast((e.dragon?'Dragon':'Phage')+' shield online — restore the left control station');updateHUD();return;
  }
 }
 e.hp=Math.max(0,e.hp-amount);e.hurt=.16;e.siph=false;if(e.latched)releaseLatch(e);
 if(e.family==='mutant'&&!e.child&&e.hp>0&&e.hp<=e.max/2)splitMutant(e);if(e.type!==3){enemyStep(e,e.x+player.face*knock);e.state='recover';e.timer=.3;}
 burst(e.x,e.y-(e.type===3?55:27),'#d0fff0',e.hp?10:24);hitStop=.045;shake=e.type===3?3:2;comboCount++;comboTimer=1.6;run.score+=amount*10;tone(e.hp?120:75,.09,'sawtooth');
  if(e.hp===0){combatKill(e);e.dead=.5;if(e.type!==3&&!e.removed)pickups.push({x:e.x,y:FLOOR-20,kind:'energy',life:16});else{world.cleared=true;bolts=[];toast('Phage defeated — the cell is recovering');}}
}
function splitMutant(e){
 e.child=true;e.max=Math.ceil(e.max/2);e.hp=Math.min(e.hp,e.max);e.scale=.74;
 const twin={...e,x:clamp(e.x+player.face*24,35,world.length-35),face:-e.face,timer:.5,state:'recover',hurt:.2};enemies.push(twin);
 burst(e.x,e.y-20,'#c58cff',16);if(!world.splitTold){world.splitTold=true;toast('The mutated cell divided — finish them fast!');}
}
function releaseLatch(e){e.latched=false;if(player.latch===e)player.latch=null;e.x=clamp(e.x-player.face*44,35,world.length-35);e.y=FLOOR;e.state='recover';e.timer=.9;e.hurt=.25;burst(player.x,player.y-30,'#a8ffd9',10);}
function damagePlayer(amount,sourceX){if(player.inv>0||player.dodge>0||mode!=='play')return;/* Rangers are invincible: learning, not reflexes, decides the mission. A hit still flashes and pushes back. */combatHit(sourceX);if(typeof rumble==='function')rumble(.55,140);player.inv=.85;player.action=null;player.queue=false;player.vx=(player.x<sourceX?-1:1)*110;shake=4;burst(player.x,player.y-35,'#ff7999');tone(90,.12,'sawtooth');updateHUD();}
function terminal(){
 if(world.terminal.done||Math.abs(player.x-world.terminal.x)>70){if(world.style==='puzzle'&&!world.boss)carryInteract();return;}
 if(world.boss){
  if(!world.shieldActive){toast('The shield controls will activate at half boss health');return;}
  openMissionPuzzle(true);return;
 }
 if(world.cells.some(c=>!c.taken)){toast('Collect the three mission capsules first');return;}
 const block=combatTerminalBlock();if(block){toast(block);return;}
 openMissionPuzzle();
}
function finishMission(){askQuestion(4,correct=>complete(correct));}
function complete(correct){
 const result={name:profile.name||'Player',ranger:ranger.id,mission:ranger.title,date:new Date().toISOString(),seconds:Math.round(run.seconds),score:run.score+(correct?500:0),retries:run.retries,answers:run.answers};
 if(!profile.results.some(r=>r.runId===run.id))profile.results.push({...result,runId:run.id});profile.checkpoint=null;save();mode='complete';
 showModal('MISSION COMPLETE',ranger.name+' Ranger restored the route',ranger.tasks.map(t=>t[4]).join(' '),[['Choose next Ranger',goHome],['Export results',exportResults],['Replay mission',()=>startMission()]]);
}
function goHome(){mode='select';keys.clear();taps.clear();$('screen').hidden=true;$('controls').hidden=true;$('mobile').hidden=true;document.body?.classList?.remove('playing');$('pause').hidden=true;$('missionSelect').hidden=false;buildRoster();selectRanger(selected);}
function exportResults(){
 const rows=[['Student','Ranger','Mission','Completed','Seconds','Score','Retries','Question','Answer','Correct']];for(const result of profile.results){for(const answer of result.answers)rows.push([result.name,RANGERS.find(r=>r.id===result.ranger)?.name||result.ranger,result.mission,result.date,result.seconds,result.score,result.retries,answer.question,answer.answer,answer.correct?'Yes':'No']);}
 const quote=v=>'"'+String(v).replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';const blob=new Blob(['\ufeff'+rows.map(r=>r.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='Organelle-Rangers-results.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function pause(){if(mode==='play'){mode='pause';showModal('PAUSED',ranger.title,'Take a breather. Your current zone will wait.',[['Resume',()=>{$('overlay').hidden=true;mode='play';canvas.focus();}],['Restart zone',()=>loadZone(zone)],['Choose a Ranger',goHome]]);}else if(mode==='pause'){$('overlay').hidden=true;mode='play';canvas.focus();}}
function surfaces(x){/* kept for older callers */const list=world.platforms.filter(([a,w])=>x>=a-6&&x<=a+w+6).map(p=>p[2]);if(!world.gaps.some(([a,b])=>x>a&&x<b))list.push(FLOOR);return list.sort((a,b)=>a-b);}
function step(dt){
 if(mode!=='play')return;
 run.seconds+=dt;clock+=dt;if(hitStop>0){hitStop-=dt;return;}
 const p=player;for(const key of ['inv','dodge','dodgeCool','chain','coyote','jumpBuffer'])p[key]=Math.max(0,p[key]-dt);
 if(comboTimer>0)comboTimer-=dt;else comboCount=0;
 if(toastTimer>0){toastTimer-=dt;if(toastTimer<=0)$('toast').hidden=true;}
 if(world.shooter){shooterStep(dt);taps.clear();return;}
 {const bd=bossDef();if(bd&&bd.takeover&&bd.takeover(dt)){taps.clear();updateHUD();return;}}
 if(p.ground)p.coyote=.1;
 if(taps.has('ArrowUp')||taps.has('Space'))p.jumpBuffer=.12;
 if(p.jumpBuffer&&p.coyote){p.vy=-420;p.ground=false;p.coyote=0;p.jumpBuffer=0;tone(360,.09,'triangle');}
 if(taps.has('KeyZ')){if(!p.ground)diveKick();else attack('melee');}if(taps.has('KeyX'))attack('shoot');
 if(taps.has('KeyC')&&!p.dodgeCool&&!p.action){if(p.latch)releaseLatch(p.latch);p.dodge=.24;p.dodgeCool=.8;burst(p.x,p.y-10,'#8effeb',5);tone(260,.08,'triangle');}
 if(taps.has('KeyE'))terminal();if(mode!=='play')return;
 const direction=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'));
 if(direction&&!p.action&&!p.dodge)p.face=direction;
 updateLevel(dt);if(mode!=='play')return;
 if(p.ground&&p.ride){p.x+=p.ride.dx||0;p.y+=p.ride.dy||0;}
 const diving=p.action?.kind==='dive';
 if(diving){if(p.action.time<DIVE_TUCK){p.vx=0;p.vy=-40;}else{p.vx=p.face*270;p.vy=660;}}
 else{const target=(p.dodge?p.face*360:direction*(p.action?30:152))*(p.latch?.55:1)*combatSpeed();const acceleration=p.ground?1500:700;p.vx+=clamp(target-p.vx,-acceleration*dt,acceleration*dt);}
 const oldX=p.x;p.x=blockByWalls(oldX,clamp(p.x+p.vx*dt,20,world.length-25),p.y);p.runClock+=Math.abs(p.vx)*dt/16;
 const oldY=p.y;if(!diving)p.vy+=950*dt;p.y+=p.vy*dt;p.ground=false;
 p.ride=null;for(const s of surfacesAt(p.x))if(p.vy>=0&&oldY<=Math.max(s.y,s.prev)+.5&&p.y>=s.y){p.y=s.y;p.vy=0;p.ground=true;p.ride=s.mover||null;break;}
 if(p.y>H+90){p.inv=0;damagePlayer(2,p.x);if(mode!=='play')return;const gap=world.gaps.find(([a,b])=>p.x>a-30&&p.x<b+30);p.x=gap?gap[0]-35:90;p.y=FLOOR;p.vy=0;p.inv=1;}
 p.energyClock+=dt;if(p.energyClock>=2){p.energyClock=0;p.energy=Math.min(6,p.energy+.5);updateHUD();}
 if(p.action?.kind==='dive')updateDive(p,dt);
 else if(p.action){const a=p.action;a.time+=dt;const contact=a.kind==='shoot'?.2:a.kind==='kick'?.2:.14;
  if(!a.hit&&a.time>=contact){a.hit=true;if(a.kind==='shoot'){bolts.push({x:p.x+p.face*40,y:p.y-48,vx:p.face*500,life:1.2,enemy:false,damage:3});tone(800,.12,'sawtooth');}
   else{tone(a.kind==='kick'?170:240,.07,'triangle');if(p.latch)releaseLatch(p.latch);strikeSwitches(p.x,p.face,a.kind==='kick'?80:62);for(const e of enemies)if(e.hp>0&&(e.x-p.x)*p.face>-15&&Math.abs(e.x-p.x)<(a.kind==='kick'?87:68)&&Math.abs(e.y-p.y)<65){damageEnemy(e,a.kind==='kick'?4:2,a.kind==='kick'?32:12);p.energy=Math.min(6,p.energy+.25);}updateHUD();}}
  if(a.time>=a.duration){const queued=p.queue;p.action=null;p.chain=.5;if(queued)attack('melee');}
 }
 for(const e of enemies)updateEnemy(e,dt);
 for(const b of bolts){const before=b.x;b.x+=b.vx*dt;b.life-=dt;if(b.enemy){if(p.x>=Math.min(before,b.x)-11&&p.x<=Math.max(before,b.x)+11&&Math.abs(b.y-(p.y-35))<30){damagePlayer(b.damage,p.x-Math.sign(b.vx));b.life=0;}}
 else for(const e of enemies)if(e.hp>0&&e.x>=Math.min(before,b.x)-20&&e.x<=Math.max(before,b.x)+20&&Math.abs(b.y-(e.y-(e.type===3?55:25)))<(e.type===3?52:33)){damageEnemy(e,b.damage,9);b.life=0;break;}}
 bolts=bolts.filter(b=>b.life>0);
 for(const cell of world.cells)if(!cell.taken&&!cell.hidden&&Math.abs(cell.x-p.x)<26&&Math.abs(cell.y-(p.y-30))<44){cell.taken=true;burst(cell.x,cell.y,ranger.color,15);run.score+=100;tone(620,.13,'triangle');updateHUD();const n=world.cells.filter(c=>c.taken).length,[name,,fact]=MOLECULES[ranger.id][zone];toast(name+' '+n+'/3 — '+fact,n===1?5:3);}
 for(const item of pickups){item.life-=dt;if(Math.abs(item.x-p.x)<25&&Math.abs(item.y-(p.y-20))<45){if(item.kind==='health')p.hp=Math.min(10,p.hp+2);else p.energy=Math.min(6,p.energy+2);item.life=0;tone(480,.09,'triangle');updateHUD();}}
 pickups=pickups.filter(p=>p.life>0);
 for(const m of particles){m.life-=dt;m.x+=m.vx*dt;m.y+=m.vy*dt;m.vy+=250*dt;}particles=particles.filter(m=>m.life>0);for(const g of ghosts)g.life-=dt;ghosts=ghosts.filter(g=>g.life>0);for(const r of rings)r.life-=dt;rings=rings.filter(r=>r.life>0);shake=Math.max(0,shake-dt*22);
 const camTarget=world.lock?clamp((world.lock.a+world.lock.b)/2-W/2,0,world.length-W):clamp(p.x-W*.38,0,world.length-W);camera+=(camTarget-camera)*Math.min(1,dt*8);
 if(world.boss&&world.cleared&&enemies.every(e=>e.dead<=0)){finishMission();return;}
 if(!world.boss&&p.x>world.length-65){if(world.terminal.done)loadZone(zone+1);else if(toastTimer<=0)toast('Restore the station before leaving this zone');}
}
function enemyStep(e,nx){if(world.gaps.some(([a,b])=>nx>a-18&&nx<b+18))return false;for(const w of world.walls)if(!w.open&&(e.x-w.x)*(nx-w.x)<=0)return false;if(e.arena)nx=clamp(nx,e.arena.a+20,e.arena.b-20);e.x=clamp(nx,35,world.length-35);return true;}
function updateEnemy(e,dt){
 e.clock+=dt;e.hurt=Math.max(0,e.hurt-dt);if(e.hp<=0){e.dead=Math.max(0,e.dead-dt);return;}
 if(e.dragon){bossDef()?.ai?.(e,dt);return;}
 if(e.drop<0){e.drop=Math.min(0,e.drop+520*dt);e.y=FLOOR+e.drop;if(!e.drop){burst(e.x,FLOOR-6,'#d0fff0',10);shake=Math.max(shake,2);}return;}
 if(combatEnemy(e,dt))return;
 const fam=FAMILY[e.family]||{};
 if(e.latched){const p=player;e.x=p.x-p.face*10;e.y=p.y;e.drain=(e.drain||0)+dt;if(e.drain>1.5){e.drain=0;p.inv=0;damagePlayer(1,e.x);}return;}
 if(e.family==='radical'&&e.type!==2){e.y=FLOOR-18-Math.round(Math.sin(e.clock*3.3+e.home)*10+10);}
 if(e.family==='misfolded'&&!e.merged){const o=enemies.find(o=>o!==e&&o.family==='misfolded'&&o.hp>0&&!o.merged&&Math.abs(o.x-e.x)<34);
  if(o){e.mergeT=(e.mergeT||0)+dt;if(e.mergeT>1.3){e.hp+=o.hp;e.max+=o.max;e.merged=true;e.scale=1.28;o.hp=0;o.removed=true;o.dead=.01;burst(e.x,e.y-30,'#ffb3e0',20);toast('Misfolded proteins clumped together!');}}else e.mergeT=0;}
 if(e.family==='miniphage'&&e.type!==1){
  if(e.air){e.x=enemyStep(e,e.x+e.hopVx*dt)?e.x:e.x;e.vy+=950*dt;e.lift+=e.vy*dt;if(e.lift>=0){e.lift=0;e.air=false;e.timer=.9;e.state='recover';burst(e.x,FLOOR-4,'#d0fff0',8);if(Math.abs(e.x-player.x)<38&&Math.abs(player.y-FLOOR)<30)damagePlayer(1,e.x);}e.y=FLOOR+e.lift;return;}
  const dx=player.x-e.x;if(e.state==='approach'&&e.timer<=0&&Math.abs(dx)<260&&Math.abs(dx)>30&&Math.abs(e.x-player.x)<W*.8){e.air=true;e.vy=-360;e.lift=-1;e.hopVx=Math.sign(dx)*Math.min(170,Math.abs(dx)/0.76);e.face=Math.sign(dx)||1;tone(420,.08,'triangle',.015);return;}
 }
 if(Math.abs(e.x-player.x)>W*.8)return;e.timer-=dt;const dx=player.x-e.x,dist=Math.abs(dx);if(e.state==='approach')e.face=dx>=0?1:-1;
 if(e.hurt>0)return;
 const boss=e.type===3;
 if(e.state==='approach'){
  const range=e.type===1?240:boss?170:62;
  if(dist>range){const jitter=e.family==='radical'?Math.sin(e.clock*7+e.home)*.9:0;const nx=e.x+(e.face+jitter)*(boss?47:e.type===2?68:48)*(fam.speed||1)*dt;if(enemyStep(e,nx))e.walk+=dt*9*(fam.speed||1);}
  if(dist<range+30&&e.timer<=0){e.state='windup';e.timer=boss?.7:.48;e.hit=false;e.attackCount++;e.attack=boss?(e.attackCount%3===0?'blast':'slam'):e.type===1?'spit':e.type===2?'charge':'claw';}
 }else if(e.state==='windup'&&e.timer<=0){e.state='active';e.timer=e.attack==='charge'?.38:.22;
  if(e.attack==='blast'||e.attack==='spit'){bolts.push({x:e.x+e.face*35,y:e.y-(boss?49:29),vx:e.face*(boss?250:165),life:2.5,enemy:true,damage:boss?2:1});if(boss&&e.hp<35)bolts.push({x:e.x+e.face*35,y:e.y-90,vx:e.face*220,life:2.5,enemy:true,damage:1});tone(95,.18,'sawtooth');}
 }else if(e.state==='active'){
  if(e.attack==='charge'){enemyStep(e,e.x+e.face*210*(e.family==='misfolded'?.7:1)*dt);}
  if(!e.hit&&e.attack!=='spit'&&e.attack!=='blast'&&Math.abs(e.x-player.x)<(boss?125:55)&&Math.abs(e.y-player.y)<(boss?50:40)){const could=player.inv<=0&&player.dodge<=0;damagePlayer(boss?2:1,e.x);e.hit=true;
   if(could&&(e.family==='retrovirus'||combatMode()?.latch)&&e.type===0&&!player.latch&&mode==='play'){e.latched=true;player.latch=e;e.drain=0;toast('A '+(e.family==='radical'?'free radical':'retrovirus')+' latched on — attack or dodge to shake it off!');}}
  if(e.timer<=0){e.state='recover';e.timer=boss?1.1:.65;}
 }else if(e.state==='recover'&&e.timer<=0){e.state='approach';e.timer=boss?.65:.35;}
}
function frameForPlayer(){const p=player;if(p.inv>.68)return 15;if(p.dodge>0)return 11;if(p.action){const a=p.action,t=a.time/a.duration;
 if(a.kind==='dive')return a.time<DIVE_TUCK?11:9;
 if(a.kind==='land')return 10;
 if(a.kind==='shoot')return t<.28?12:t<.42?13:t<.7?14:13;
 if(a.kind==='kick')return t<.32?8:t<.7?9:10;
 return t<.22?4:t<.41?5:t<.7?6:7;
 }if(!p.ground)return 11;if(Math.abs(p.vx)>15)return [1,2,3,2][Math.floor(p.runClock)%4];return 0;}
function frameForEnemy(e){if(e.type!==3&&(e.air||e.latched))return e.type*4+3;if(e.type===3){if(e.hp<=0)return 7;if(e.hurt>0)return 6;if(e.state==='windup')return e.attack==='blast'?4:2;if(e.state==='active')return e.attack==='blast'?5:3;return Math.floor(e.walk)%2;}return e.type*4+(e.state==='windup'?2:e.state==='active'?3:Math.floor(e.walk)%2);}
function rect(color,x,y,w,h){ctx.fillStyle=color;ctx.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));}
function text(value,x,y,size=10,color='#e8fff5',align='left'){if(typeof PADUI!=='undefined'&&PADUI.on&&typeof value==='string'&&/press|Press|Hold|Keys:|Mouse:|^E · |keyboard|arrow keys/.test(value))value=padWords(value);else if(touchUI.on&&typeof value==='string'&&/press|Press|Keys:|Mouse:|^E · |keyboard|arrow keys|\[E\]|tap or/.test(value))value=touchWords(value);ctx.font='bold '+size+'px monospace';ctx.textAlign=align;ctx.fillStyle='#081120';ctx.fillText(value,x+1,y+1);ctx.fillStyle=color;ctx.fillText(value,x,y);}
function drawSprite(id,index,x,y,face=1,alpha=1,rot=0,scale=1){const art=atlases[id]?.[index];if(!art)return;ctx.save();ctx.translate(Math.round(x-camera),Math.round(y));ctx.scale(face*scale,scale);if(rot){ctx.translate(0,DIVE_DROP-38);ctx.rotate(rot);ctx.translate(0,38);}ctx.globalAlpha=alpha;ctx.drawImage(art,-64,-102);ctx.restore();}
const DIVE_ANGLE=.72,DIVE_DROP=9;
/* the CRISPR finale's Prime Editing exosuit mech (baked/crisprmech-sheet.png: 192 x 168 frames, feet at 96,158, Ranger frame order) */
function drawMech(index,x,y,face,alpha,k){const art=atlases.crisprmech?.[index];if(!art)return;ctx.save();ctx.translate(Math.round(x-camera),Math.round(y));ctx.scale(face,1);ctx.globalAlpha=alpha*k;ctx.drawImage(art,-96,-158);ctx.restore();}
function drawPlatform(x,y,w,base=false){x-=camera;rect('#0a182b',x,y,w,base?60:18);rect('#6ecbbf',x,y,w,3);rect('#a8fbe1',x+2,y,w-4,1);rect('#324b66',x,y+4,w,base?48:12);rect('#17283e',x,y+13,w,3);
 for(let j=0;j<w;j+=32){rect('#52788a',x+j+3,y+6,23,2);rect('#0f1f34',x+j+28,y+5,2,base?42:10);rect('#93d5c5',x+j+8,y+10,2,2);if(base){rect('#243c56',x+j+4,y+20,21,22);rect('#405e75',x+j+6,y+22,18,1);rect('#547b84',x+j+10,y+39,9,2);}}
 if(!base){rect('#42657d',x+7,y+17,5,12);rect('#42657d',x+w-12,y+17,5,12);}}
function draw(){
 if(!world||$('screen').hidden)return;ctx.imageSmoothingEnabled=false;ctx.save();ctx.clearRect(0,0,W,H);if(shake)ctx.translate(Math.round((Math.random()-.5)*shake),Math.round((Math.random()-.5)*shake));
 if(world.shooter){shooterDraw();ctx.restore();return;}
 const bgW=H*environment.width/environment.height,offset=(camera*.26+zone*220+(world.mode?.bgSpeed||0)*clock)%bgW;ctx.drawImage(environment,-offset,0,bgW,H);ctx.drawImage(environment,bgW-offset,0,bgW,H);rect('#07152655',0,0,W,H);
 // Fine drifting motes give depth without changing the collision surface.
 for(let i=0;i<24;i++){const x=((i*79-clock*(4+i%3)-camera*.12)%W+W)%W,y=70+(i*47)%210;rect(i%3?'#80d8d755':'#f9d98a77',x,y,1,1);}
 if(world.mode?.floor)world.mode.floor();else{let from=0;for(const [a,b]of [...world.gaps,[world.length,world.length]]){if(a>camera&&from<camera+W)drawPlatform(Math.max(from,Math.floor(camera/32)*32),FLOOR,Math.min(a,camera+W+32)-Math.max(from,Math.floor(camera/32)*32),true);from=b;}}
 for(const [x,w,y]of world.platforms)if(x+w>camera&&x<camera+W)drawPlatform(x,y,w);
 drawLevelBack();drawCombat();if(world.boss)bossDef()?.draw?.();
 world.cells.forEach((cell,i)=>{if(cell.taken||cell.hidden)return;const x=cell.x-camera,y=cell.y+Math.sin(clock*3+cell.x)*3;if(x<-40||x>W+40)return;const [name,icon]=MOLECULES[ranger.id][zone];
  ctx.fillStyle='#7cf7df22';ctx.beginPath();ctx.arc(x,y,17,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#9fffea';ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,17+Math.sin(clock*4)*1.5,0,Math.PI*2);ctx.stroke();
  ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(moleculeIcon(icon,i),Math.round(x-17),Math.round(y-17));ctx.restore();text(name.toUpperCase(),x,y-24,8,'#d4fff1','center');});
 if(world.terminal){const t=world.terminal,x=t.x-camera,have=world.cells.filter(c=>c.taken).length,ready=!t.done&&(world.boss?world.shieldActive:have>=3),near=Math.abs(player.x-t.x)<80;
  // station screen: red = not ready, flashing amber = ready to use, green = done
  const scr=t.done?FB.ok:ready?(Math.floor(clock*3)%2?'#ffd36b':'#c98a1e'):FB.bad;
  rect(t.done?FB.okEdge:ready?'#ffe9a8':FB.badEdge,x-24,FLOOR-55,48,55);rect('#10263f',x-21,FLOOR-52,42,52);rect(scr,x-17,FLOOR-47,34,25);rect('#0b1a2c',x-13,FLOOR-43,26,16);for(let i=0;i<3;i++)rect(t.done?'#b8ffe0':ready?'#fff0b2':'#ffc0cb',x-10,FLOOR-40+i*5,19-i*3,2);rect('#ffd887',x-6,FLOOR-15,12,4);
  if(t.done)mark(x,FLOOR-70,true,10);
  else if(ready)text('E · '+(world.boss?'Shield control':MISSION_STYLES[ranger.id][0]),x,FLOOR-65,10,'#fff0b2','center');
  else if(near||!world.boss)text(world.boss?'SHIELD LOCKED':'NEEDS '+have+'/3',x,FLOOR-65,9,'#ffc0cb','center');}
 if(!world.boss){const x=world.length-48-camera;rect('#11273d',x-23,FLOOR-100,46,100);rect(world.terminal.done?'#8bffe2':'#586c87',x-20,FLOOR-97,40,3);rect('#46798b',x-20,FLOOR-94,3,94);rect('#46798b',x+17,FLOOR-94,3,94);rect(world.terminal.done?'#78edce55':'#ff819833',x-16,FLOOR-90,32,90);text('EXIT',x,FLOOR-106,10,'#d8ffed','center');text(world.terminal.done?'OPEN →':'LOCKED',x,FLOOR-118,8,world.terminal.done?'#9effc4':'#ffc0cb','center');}
 for(const item of pickups){const x=item.x-camera,y=item.y+Math.sin(clock*5)*2;rect(item.kind==='health'?'#ff9faa':'#8deaff',x-5,y-5,10,10);rect('#fff7e6',x-1,y-3,2,6);if(item.kind==='health')rect('#fff7e6',x-3,y-1,6,2);}
 for(const e of enemies)if(!e.dragon&&(e.hp>0||e.dead>0)&&Math.abs(e.x-camera-W/2)<W/2+140){ctx.fillStyle='#08132488';ctx.beginPath();ctx.ellipse(e.x-camera,(e.lift||e.y<FLOOR-4?FLOOR:e.y)+2,(e.type===3?30:23)*(e.scale||1),5,0,0,7);ctx.fill();if(e.drop<0){ctx.globalAlpha=.6;rect('#ff5d8f',e.x-camera-1,0,2,e.y-20);ctx.globalAlpha=1;}drawSprite(e.type===3?'phage':e.family,frameForEnemy(e),e.x,e.y,-e.face,e.hp?1:Math.min(1,e.dead*3),0,e.scale||1);if(e.latched)text('LATCHED',e.x-camera,e.y-62,8,'#a8ffd9','center');
 if(e.type===3&&world.shieldActive&&!world.shieldUnlocked){ctx.strokeStyle='#75e7ff';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(e.x-camera,e.y-55,50,63,0,0,Math.PI*2);ctx.stroke();}
 if(e.state==='windup')text('!',e.x-camera,e.y-(e.type===3?115:65),19,'#ffdb8a','center');if(e.type!==3&&e.hp<e.max){rect('#17233c',e.x-camera-18,e.y-59,36,3);rect('#d0ed8e',e.x-camera-18,e.y-59,36*e.hp/e.max,3);}}
 ctx.fillStyle='#08132488';ctx.beginPath();ctx.ellipse(player.x-camera,Math.min(player.y+2,FLOOR+2),22,4,0,0,7);ctx.fill();for(const r of rings){const k=1-r.life/.38;ctx.globalAlpha=r.life/.38;ctx.strokeStyle='#bff4ff';ctx.lineWidth=3-k*2;ctx.beginPath();ctx.ellipse(r.x-camera,r.y+1,18+k*74,4+k*9,0,0,Math.PI*2);ctx.stroke();}ctx.globalAlpha=1;
 for(const g of ghosts)drawSprite(ranger.id,9,g.x,g.y,g.face,g.life/.2*.32,DIVE_ANGLE);
 const diving=player.action?.kind==='dive'&&player.action.time>=DIVE_TUCK,mech=typeof mechOn==='function'?mechOn():0,pa=player.inv>0&&Math.floor(clock*16)%2?.55:1;if(mech)drawMech(frameForPlayer(),player.x,player.y,player.face,pa,mech);if(mech<1)drawSprite(ranger.id,frameForPlayer(),player.x,player.y,player.face,pa*(1-mech),diving?DIVE_ANGLE:0);
 if(player.carry){ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(moleculeIcon(player.carry.key),Math.round(player.x-camera-17),Math.round(player.y-112+Math.sin(clock*6)*2));ctx.restore();}
 for(const b of bolts){const x=b.x-camera;rect(b.enemy?'#ee6fb7':'#48cde8',x-Math.sign(b.vx)*17,b.y-3,18,6);rect(b.enemy?'#ffd0ec':'#e1ffff',x-Math.sign(b.vx)*12,b.y-1,14,2);}
 for(const p of particles){ctx.globalAlpha=clamp(p.life/p.max,0,1);rect(p.color,p.x-camera,p.y,3,3);}ctx.globalAlpha=1;
 drawStamps();drawCombatFront();if(world.boss)bossDef()?.front?.();
 if(comboCount>1)text(comboCount+' HIT',W-18,86,15,'#ffe1a1','right');
 if(world.boss&&!bossDef()?.noBar&&enemies[0]){const boss=enemies[0];rect('#10172a',150,H-29,340,15);rect('#b63d73',154,H-25,332*boss.hp/boss.max,7);text(bossDef()?.name||'PHAGE',W/2,H-34,10,'#ffc0d8','center');}
 ctx.restore();
}
/* ---------- Title screen ---------- */
const TITLE_FONT='"Press Start 2P", ui-monospace, monospace';
let titleClock=0;const tctx=$('titleArt').getContext('2d');
function tinted(art,color){const c=makeCanvas(art.width,art.height),g=c.getContext('2d');g.drawImage(art,0,0);g.globalCompositeOperation='source-atop';g.fillStyle=color;g.fillRect(0,0,c.width,c.height);return c;}
let phageShadow=null;
function logoLayer(t){
 const c=makeCanvas(640,200),g=c.getContext('2d');g.textAlign='center';g.textBaseline='alphabetic';
 g.font='44px '+TITLE_FONT;g.lineJoin='round';
 // chunky outline, drop shadow, then a two-tone gold fill
 g.lineWidth=12;g.strokeStyle='#120a24';g.strokeText('RANGERS',323,118);g.strokeText('RANGERS',320,115);
 g.lineWidth=5;g.strokeStyle='#ff5d8f';g.strokeText('RANGERS',320,115);
 const fill=g.createLinearGradient(0,78,0,116);fill.addColorStop(0,'#fff6c9');fill.addColorStop(.48,'#ffd35e');fill.addColorStop(.52,'#ffb02e');fill.addColorStop(1,'#ff8a3d');
 g.fillStyle=fill;g.fillText('RANGERS',320,115);
 // a light sweep that crosses the word every few seconds
 const sweep=((t%4.2)/1.3)*900-150;g.save();g.globalCompositeOperation='source-atop';const band=g.createLinearGradient(sweep-40,0,sweep+40,0);band.addColorStop(0,'#fff0');band.addColorStop(.5,'#fffd');band.addColorStop(1,'#fff0');g.fillStyle=band;g.fillRect(0,70,640,60);g.restore();
 g.font='16px '+TITLE_FONT;g.lineWidth=6;g.strokeStyle='#071225';g.strokeText('ORGANELLE',320,60);g.fillStyle='#8ff7e0';g.fillText('ORGANELLE',320,60);
 // CELL RESCUE ribbon
 g.save();g.translate(320,148);g.rotate(-.035);g.fillStyle='#08142a';g.fillRect(-112,-14,230,32);
 const rib=g.createLinearGradient(0,-16,0,16);rib.addColorStop(0,'#ff7fae');rib.addColorStop(1,'#d93a74');g.fillStyle=rib;g.beginPath();g.moveTo(-118,-16);g.lineTo(118,-16);g.lineTo(108,0);g.lineTo(118,16);g.lineTo(-118,16);g.lineTo(-108,0);g.closePath();g.fill();
 g.fillStyle='#fff';g.font='14px '+TITLE_FONT;g.textBaseline='middle';g.fillText('CELL RESCUE',0,2);g.restore();
 return c;
}
function drawTitle(dt){
 titleClock+=dt;const t=titleClock,g=tctx;g.imageSmoothingEnabled=false;
 const bg=environments.environment,bgW=360*bg.width/bg.height,off=(t*14)%bgW;
 g.drawImage(bg,-off,0,bgW,360);g.drawImage(bg,bgW-off,0,bgW,360);
 const shade=g.createLinearGradient(0,0,0,360);shade.addColorStop(0,'#050a1cf2');shade.addColorStop(.55,'#0a1530b0');shade.addColorStop(1,'#050a1ce0');g.fillStyle=shade;g.fillRect(0,0,640,360);
 // Phage looms behind the logo
 phageShadow ||= tinted(atlases.phage[0],'#3a1758');
 g.save();g.globalAlpha=.8;g.shadowColor='#c23cff';g.shadowBlur=10+6*Math.sin(t*2.2);g.translate(470,250+Math.sin(t*.9)*6);g.scale(-2.3,2.3);g.drawImage(phageShadow,-64,-102);g.restore();
 // drifting motes
 for(let i=0;i<40;i++){const x=((i*97-t*(6+i%5*3))%640+640)%640,y=(i*53+Math.sin(t+i)*8)%300;g.fillStyle=i%4?'#7ff5df66':'#ffd88799';g.fillRect(x,y,i%7?1:2,i%7?1:2);}
 g.drawImage(logoLayer(t),0,4);
 // the floor and the Ranger parade chasing two bacteria
 const floorY=330;g.fillStyle='#0a182b';g.fillRect(0,floorY,640,30);g.fillStyle='#6ecbbf';g.fillRect(0,floorY,640,3);g.fillStyle='#a8fbe1';g.fillRect(0,floorY,640,1);
 for(let x=-((t*90)%32);x<640;x+=32){g.fillStyle='#52788a';g.fillRect(x+3,floorY+6,23,2);g.fillStyle='#0f1f34';g.fillRect(x+28,floorY+5,2,22);}
 const spacing=96,loop=(RANGERS.length+6)*spacing;
 const runner=(id,frame,slot,lift=0,scale=1,flip=1)=>{const x=((slot*spacing+t*78)%loop)-120;if(x<-90||x>730)return;const art=atlases[id]?.[frame];if(!art)return;
  g.fillStyle='#04091488';g.beginPath();g.ellipse(x,floorY+2,20,4,0,0,7);g.fill();g.save();g.translate(x,floorY-lift);g.scale(scale*flip,scale);g.drawImage(art,-64,-102);g.restore();};
 const step=Math.floor(t*10);
 runner('bacteria',4+step%2,RANGERS.length+2.2,0,1,-1);runner('bacteria',(step+1)%2,RANGERS.length+1,0,1,-1);
 RANGERS.forEach((r,i)=>{const hop=(Math.floor(t/2.2)+i)%7===0;const phase=(t*10+i*1.7);
  runner(r.id,hop?11:[1,2,3,2][Math.floor(phase)%4],RANGERS.length-1-i,hop?Math.abs(Math.sin((t%2.2)/2.2*Math.PI))*26:0,1);});
 // scanlines
 g.fillStyle='#0000001c';for(let y=0;y<360;y+=3)g.fillRect(0,y,640,1);
}
function showTitle(){mode='title';$('intro')&&($('intro').hidden=true);$('title').hidden=false;$('missionSelect').hidden=true;titleClock=0;$('startBtn').focus();}
function leaveTitle(){$('title').hidden=true;$('howPanel').hidden=true;$('missionSelect').hidden=false;mode='select';tone(660,.1,'triangle');setTimeout(()=>tone(990,.14,'triangle'),90);selectRanger(selected);}
/* ---------- Ranger select: the chosen Ranger shows off its moves ---------- */
let showcaseClock=0;
function drawShowcase(dt){
 showcaseClock+=dt;const t=showcaseClock%4.4,g=$('selectedArt').getContext('2d');g.clearRect(0,0,300,280);
 const glow=g.createRadialGradient(150,200,6,150,175,100);glow.addColorStop(0,ranger.color+'66');glow.addColorStop(1,ranger.color+'00');g.fillStyle=glow;g.fillRect(0,0,300,280);
 g.fillStyle='#04091499';g.beginPath();g.ellipse(150,258,70,10,0,0,7);g.fill();g.strokeStyle=ranger.color+'aa';g.lineWidth=2;g.beginPath();g.ellipse(150,258,80,12,0,0,7);g.stroke();
 const seq=[[2.2,0],[2.32,4],[2.44,5],[2.56,6],[2.68,7],[2.82,8],[3.1,9],[3.24,10],[3.42,12],[3.56,13],[3.8,14],[3.9,13]];
 let frame=0;for(const [end,f]of seq)if(t<end){frame=t<2.2?0:f;break;}
 const bob=frame===0?Math.round(Math.sin(showcaseClock*3)*2):0;
 g.imageSmoothingEnabled=false;g.drawImage(atlases[ranger.id][frame],-10,-4+bob+(frame?0:0),320,280);
}
let shownMode='';function tick(now){if(mode!==shownMode&&document.body?.dataset){shownMode=mode;document.body.dataset.mode=mode;}const dt=Math.min((now-last)/1000,.06);last=now;if(mode==='title')drawTitle(dt);else if(mode==='intro')drawIntro(Math.min(dt,.05));else if(mode==='select'&&!$('missionSelect').hidden)drawShowcase(dt);if(mode==='dialog')typeStep(dt);if(mode==='play'){accumulator+=dt;while(accumulator>=1/60&&mode==='play'){step(1/60);taps.clear();accumulator-=1/60;}}else{accumulator=0;taps.clear();}draw();requestAnimationFrame(tick);}
function keyDown(code){if(!keys.has(code))taps.add(code);keys.add(code);}
addEventListener('keydown',e=>{if(e.target instanceof HTMLInputElement)return;
 if(mode==='intro'){e.preventDefault();if(!e.repeat)endIntro();return;}
 if(mode==='introGate'&&(e.code==='Enter'||e.code==='Space')){e.preventDefault();if(!e.repeat)startIntro();return;}
 if(mode==='title'&&(e.code==='Enter'||e.code==='Space')){e.preventDefault();if(!e.repeat)leaveTitle();return;}
 if(mode==='select'&&!$('missionSelect').hidden){const cols=getComputedStyle($('roster')).gridTemplateColumns.split(' ').length||7,mv={ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols}[e.code];
  if(mv!==undefined){e.preventDefault();const n=selected+mv;if(n>=0&&n<RANGERS.length){selectRanger(n);tone(520,.05,'square');$('roster').children[n]?.focus?.({preventScroll:true});}return;}
  if((e.code==='Enter'||e.code==='Space')&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();if(!e.repeat)startMission();return;}
  if(e.code==='KeyB'&&ranger?.id==='crispr'&&!e.repeat){teacherKnock();return;}
  if(e.code==='Escape'){e.preventDefault();showTitle();return;}}
 if(e.code==='Escape'){e.preventDefault();if(!e.repeat)pause();return;}
 if((e.code==='Enter'||e.code==='Space')&&mode==='dialog'){e.preventDefault();if(!e.repeat)nextLine();return;}
 if((mode==='task'||mode==='quiz')&&activeQuestion){const n=/^(Digit|Numpad)([1-4])$/.exec(e.code);if(n&&!activeQuestion.solved){e.preventDefault();$('answers').children[+n[2]-1]?.click();return;}}
 if(mode!=='play')return;if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Space','KeyA','KeyD','KeyS','KeyZ','KeyX','KeyC','KeyE'].includes(e.code)){e.preventDefault();keyDown(e.code);}});
addEventListener('keyup',e=>keys.delete(e.code));addEventListener('blur',()=>{keys.clear();taps.clear();if(mode==='play')pause();});document.addEventListener('visibilitychange',()=>{if(document.hidden&&mode==='play')pause();});
for(const button of document.querySelectorAll('[data-key]')){button.addEventListener('pointerdown',e=>{e.preventDefault();button.setPointerCapture(e.pointerId);button.classList.add('on');if(button.dataset.key==='Space'&&mode==='dialog'){nextLine();return;}keyDown(button.dataset.key);});for(const name of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(name,()=>{button.classList.remove('on');keys.delete(button.dataset.key);});}
/* ---- GBA-style touch controls ----
   The pad appears on phones and tablets (and as soon as anyone touches the screen); a real key press
   hands the screen back to the keyboard hints. The D-pad reads the thumb's angle, so diagonals work
   (B in the air is the dive kick; up jumps, like A). */
var touchUI={on:false};
function setTouch(on){if(touchUI.on===on)return;touchUI.on=on;document.body?.classList?.toggle('touch',on);}
setTouch(typeof matchMedia==='function'&&matchMedia('(hover: none) and (pointer: coarse)').matches);
addEventListener('pointerdown',e=>{if(e.pointerType==='touch')setTouch(true);},true);
addEventListener('keydown',e=>{if(e.isTrusted&&!e.repeat&&e.key&&e.key.length>0)setTouch(false);},true);
(function(){const pad=$('dpad');if(!pad||!pad.querySelector)return;const dirs={ArrowUp:pad.querySelector('.du'),ArrowDown:pad.querySelector('.dd'),ArrowLeft:pad.querySelector('.dl'),ArrowRight:pad.querySelector('.dr')};let held=new Set(),id=null;
 function set(next){for(const k of held)if(!next.has(k)){keys.delete(k);dirs[k].classList.remove('on');}for(const k of next)if(!held.has(k)){keyDown(k);dirs[k].classList.add('on');}held=next;}
 function read(e){const r=pad.getBoundingClientRect(),x=e.clientX-(r.left+r.width/2),y=e.clientY-(r.top+r.height/2),next=new Set();if(Math.hypot(x,y)<r.width*.12)return set(next);
  const a=Math.atan2(y,x)*180/Math.PI; // 8 directions, 45 degrees each
  if(a>-157.5&&a<-22.5)next.add('ArrowUp');if(a>22.5&&a<157.5)next.add('ArrowDown');if(a>112.5||a<-112.5)next.add('ArrowLeft');if(a>-67.5&&a<67.5)next.add('ArrowRight');set(next);}
 pad.addEventListener('pointerdown',e=>{e.preventDefault();id=e.pointerId;pad.setPointerCapture(id);read(e);});
 pad.addEventListener('pointermove',e=>{if(e.pointerId===id)read(e);});
 for(const n of ['pointerup','pointercancel','lostpointercapture'])pad.addEventListener(n,e=>{if(e.pointerId===id){id=null;set(new Set());}});
 $('padStart').addEventListener('pointerdown',e=>{e.preventDefault();if(mode==='play')pause();else if(mode==='pause'&&!$('overlay').hidden){$('overlay').hidden=true;mode='play';}});
})();
$('next').onclick=nextLine;$('startBtn').onclick=leaveTitle;$('introBtn').onclick=startIntro;$('playIntro').onclick=startIntro;$('skipGate').onclick=()=>{try{localStorage.setItem('cell-rescue-intro-seen','1');}catch(e){}endIntro();};$('skipIntro').onclick=endIntro;$('introArt').onclick=()=>{if(mode==='intro')endIntro();};$('howBtn').onclick=()=>{$('howPanel').hidden=!$('howPanel').hidden;};$('toTitle').onclick=showTitle;$('pause').onclick=pause;$('launch').onclick=()=>startMission();$('resume').onclick=()=>startMission(true);$('export').onclick=exportResults;$('student').onchange=()=>{profile.name=$('student').value.trim();save();};$('sound').onclick=()=>{muted=!muted;$('sound').textContent=muted?'Sound off':'Sound on';};
load().catch(error=>{$('loading').textContent='Artwork could not load. Reopen the downloaded HTML file to try again.';console.error(error);});

/* ================= Game controllers (Xbox, PlayStation, Switch Pro: any "standard" pad) =================
   Browsers hide a controller until a button is pressed, then report it through the Gamepad API; we poll every
   frame. The keyboard and the controller work side by side, and the hints follow whichever was used last.

   Side-scroller:  stick / D-pad move · A jump · X attack (dive kick in the air) · Y blaster · B use / pick up
                   RB or LB dodge · Menu pause   (the four face buttons are the whole game; the key panel shows them)
   First-person, top-down, codon wheel, beam clash, letter wheel:  stick / D-pad aim or move or pick · A (or RT) fire / act
   Menus and pop-ups:  stick / D-pad choose · A select · B back
   Teacher override: on the locked CRISPR card, press A five times quickly.
   Inside Organelle Rangers' story the mission runs in a frame. Some browsers only hand the controller to the page
   that holds the frame, so when this page sees none it reads the controller through that page instead. */
const PADUI = (() => {
 // Edge on Xbox: ask for real controller input instead of the browsing cursor (ignored by other browsers)
 try { if (typeof navigator !== 'undefined') navigator.gamepadInputEmulation = 'gamepad'; } catch (_) {}
 const B = { A: 0, B: 1, X: 2, Y: 3, LB: 4, RB: 5, LT: 6, RT: 7, VIEW: 8, MENU: 9, UP: 12, DOWN: 13, LEFT: 14, RIGHT: 15 };
 const S = { on: false, held: new Set(), prev: {}, dirPrev: {}, repeat: {}, index: -1, fake: null };
 const btn = (gp, i) => { const b = gp.buttons[i]; return !!b && (b.pressed || b.value > .5); };
 const key = (code) => { const k = { Enter: 'Enter', Escape: 'Escape', Space: ' ' }[code] || code; if (typeof dispatchEvent === 'function' && typeof KeyboardEvent === 'function') dispatchEvent(new KeyboardEvent('keydown', { code, key: k, bubbles: true, cancelable: true })); };
 function setOn(v) { if (S.on === v) return; S.on = v; document.body?.classList?.toggle('pad', v); if (v && typeof setTouch === 'function') setTouch(false); fitSelect(); keyPanel(context()); }
 // the controller key (#padControls): the side-scroller's four face buttons, or aim-and-fire for the aiming missions
 const KEYS = { side: [['ls', 'STICK', 'Move'], ['a', 'A', 'Jump'], ['x', 'X', 'Attack'], ['y', 'Y', 'Blaster'], ['b', 'B', 'Use'], ['rb', 'RB', 'Dodge'], ['ls', '☰', 'Pause']],
  arcade: [['ls', 'STICK', 'Move'], ['a', 'A', 'Jump'], ['x', 'X', 'Attack'], ['y', 'Y', 'Blaster'], ['b', 'B', 'Use'], ['ls', '☰', 'Pause']],
  aim: [['ls', 'STICK', 'Aim'], ['a', 'A', 'Fire'], ['b', 'B', 'Use'], ['ls', '☰', 'Pause']] };
 // the same panel for keyboard players when the mission runs inside Organelle Rangers (nowhere else on screen says which key is USE)
 const KB = { side: [['ls', '← →', 'Move'], ['ls', '↑/SPACE', 'Jump'], ['ls', 'Z', 'Attack'], ['ls', 'X', 'Blaster'], ['ls', 'E', 'Use'], ['ls', 'C', 'Dodge'], ['ls', 'ESC', 'Pause']],
  arcade: [['ls', 'ARROWS', 'Move'], ['ls', 'SPACE', 'Jump'], ['ls', 'Z', 'Attack'], ['ls', 'X', 'Blaster'], ['ls', 'E', 'Use'], ['ls', 'ESC', 'Pause']],
  aim: [['ls', 'ARROWS', 'Aim'], ['ls', 'MOUSE', 'Aim'], ['ls', 'Z/SPACE', 'Fire'], ['ls', 'E', 'Use'], ['ls', 'ESC', 'Pause']] };
 function keyPanel(ctx) { const el = typeof $ === 'function' && $('padControls'); if (!el) return; const id = KEYS[ctx] ? ctx : 'side', kb = !S.on, list = (kb ? KB : KEYS)[id];
  if (el.dataset.k === id + kb) return; el.dataset.k = id + kb; el.classList.toggle('kbd', kb); el.innerHTML = `<div class="pkT">${kb ? 'KEYBOARD' : 'CONTROLLER'}</div>` + list.map(([c, b, w]) => `<span><b class="pb ${c}">${b}</b>${w}</span>`).join(''); }
 if (typeof addEventListener === 'function') {
  addEventListener('keydown', e => { if (e.isTrusted) setOn(false); }, true);
  addEventListener('pointerdown', e => { if (e.isTrusted) setOn(false); }, true);
  addEventListener('gamepadconnected', () => { if (typeof toast === 'function' && mode === 'play') toast('Controller connected'); });
 }
 function pick() {
  if (S.fake) return S.fake;
  for (const nav of navs()) {
   let list = []; try { list = nav.getGamepads ? [...nav.getGamepads()] : []; } catch (_) {}
   if (!list.some(gp => gp && gp.connected)) continue;
   if (S.index >= 0 && list[S.index] && list[S.index].connected) return list[S.index];
   for (const gp of list) if (gp && gp.connected && gp.buttons.some(b => b.pressed)) { S.index = gp.index; return gp; }
   for (const gp of list) if (gp && gp.connected) return gp;
  }
  return null;
 }
 // this page's controllers first, then the page holding the frame (same site only; a foreign page throws and is skipped)
 function navs() { const out = []; if (typeof navigator !== 'undefined') out.push(navigator);
  try { if (typeof parent !== 'undefined' && parent !== self && parent.navigator) out.push(parent.navigator); } catch (_) {} return out; }
 // what the controller drives right now
 function context() {
  if (typeof mode === 'undefined') return 'menu';
  if (mode === 'play' && !$('overlay')?.hidden) return 'overlay';
  if (mode !== 'play') return $('overlay') && !$('overlay').hidden ? 'overlay' : mode;
  // the arcade missions (Pore Patrol, Ribosome Rescue, Shipping Rush, glycolysis, base pairing) use the same four
  // face buttons as the side-scroller, plus up and down; only the first-person shooters aim and fire
  if (world?.shooter) return typeof ARCADE !== 'undefined' && Object.values(ARCADE).includes(world.shooter.def) ? 'arcade' : 'aim';
  const f = world?.fin; if (world?.clash || (f && (f.phase === 'type1' || f.phase === 'type2'))) return 'aim';
  return 'side';
 }
 // the held-key set the game reads every frame
 function hold(want) { for (const k of [...S.held]) if (!want.has(k)) { keys.delete(k); S.held.delete(k); } for (const k of want) if (!S.held.has(k)) { keyDown(k); S.held.add(k); } }
 // the button the controller has chosen in a pop-up. It is marked with a class and kept here rather than read back from
 // keyboard focus: inside the story's frame on Xbox the frame never gets the browser's focus (the controller is read
 // through the outer page), so :focus never showed and the first press of down skipped the first answer
 function choose(b) { if (S.sel && S.sel !== b) S.sel.classList.remove('padsel'); S.sel = b; if (!b) return; b.classList.add('padsel'); try { b.focus({ preventScroll: true }); } catch (_) {} try { b.scrollIntoView({ block: 'nearest' }); } catch (_) {} }
 const chosen = (list) => list.includes(S.sel) ? S.sel : list.includes(document.activeElement) ? document.activeElement : null;
 // move the choice between the visible buttons of a pop-up, by direction
 function moveFocus(dx, dy) {
  const box = $('overlay'); if (!box || !box.querySelectorAll) return;
  const list = [...box.querySelectorAll('button')].filter(b => b.offsetParent !== null && !b.disabled); if (!list.length) return;
  const cur = chosen(list);
  if (!cur) { choose(list.find(b => b.closest('#answers')) || list[0]); return; }
  const r = cur.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2; let best = null, bd = 1e9;
  for (const b of list) { if (b === cur) continue; const q = b.getBoundingClientRect(), x = q.left + q.width / 2 - cx, y = q.top + q.height / 2 - cy; const along = x * dx + y * dy; if (along <= 4) continue; const side = Math.abs(x * dy - y * dx), d = along + side * 2.2; if (d < bd) { bd = d; best = b; } }
  // nothing that way (the answers sit side by side): up/down and left/right then step through the list in order
  if (!best && (dx || dy)) { const i = list.indexOf(cur), j = i + ((dy || dx) > 0 ? 1 : -1); if (j >= 0 && j < list.length) best = list[j]; }
  choose(best || cur);
 }
 let kbCtx = null;
 function poll() {
  if (!S.on) { const c = context(); if (c !== kbCtx) { kbCtx = c; keyPanel(c); } } // keyboard players: keep the key panel on the current mission type
  const gp = pick(); if (!gp) return;
  const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0, dz = .45;
  const dir = { up: btn(gp, B.UP) || ay < -dz, down: btn(gp, B.DOWN) || ay > dz, left: btn(gp, B.LEFT) || ax < -dz, right: btn(gp, B.RIGHT) || ax > dz };
  // pads the browser doesn't recognise often report the D-pad as one "hat" axis (axis 9: -1 = up, then clockwise in 2/7 steps)
  const hat = gp.mapping !== 'standard' && gp.axes.length > 9 ? gp.axes[9] : 2, hk = (hat + 1) * 3.5, h = Math.round(hk);
  if (h >= 0 && h <= 7 && Math.abs(hk - h) < .15) { if (h === 7 || h <= 1) dir.up = true; if (h >= 1 && h <= 3) dir.right = true; if (h >= 3 && h <= 5) dir.down = true; if (h >= 5 && h <= 7) dir.left = true; }
  const now = {}; for (const k in B) now[k] = btn(gp, B[k]);
  if (Object.values(now).some(Boolean) || Object.values(dir).some(Boolean)) setOn(true);
  if (!S.on) { S.prev = now; S.dirPrev = dir; return; }
  const ctx = context(), t = performance.now();
  // a button still held from the previous screen (the A that closed a dialog) is ignored until it is released
  if (ctx !== S.ctx) { S.ctx = ctx; S.block = new Set(Object.keys(now).filter(k => now[k] && S.prev[k])); keyPanel(ctx); }
  const raw = { ...now }; for (const k of [...(S.block || [])]) { if (!now[k]) S.block.delete(k); else now[k] = false; }
  const edge = k => now[k] && !S.prev[k], dEdge = k => dir[k] && !S.dirPrev[k];
  const rep = k => { if (dEdge(k)) { S.repeat[k] = t + 380; return true; } if (dir[k] && t >= S.repeat[k]) { S.repeat[k] = t + 150; return true; } return false; };
  if (ctx === 'side' || ctx === 'aim' || ctx === 'arcade') {
   const want = new Set();
   if (dir.left) want.add('ArrowLeft'); if (dir.right) want.add('ArrowRight');
   if (ctx === 'arcade') { if (dir.up) want.add('ArrowUp'); if (dir.down) want.add('ArrowDown'); }
   if (ctx === 'aim') { if (dir.up) want.add('ArrowUp'); if (dir.down) want.add('ArrowDown'); if (now.A || now.RT) want.add('KeyZ'); if (now.B || now.RB || now.LB) want.add('KeyE'); }
   else { if (now.A) want.add('Space'); if (now.X) want.add('KeyZ'); if (now.Y || now.RT) want.add('KeyX'); if (now.B || now.LT) want.add('KeyE'); if (now.RB || now.LB) want.add('KeyC'); }
   hold(want);
   if (edge('MENU') || edge('VIEW')) key('Escape');
  } else {
   hold(new Set());
   if (ctx === 'overlay') {
    if (rep('up')) moveFocus(0, -1); if (rep('down')) moveFocus(0, 1); if (rep('left')) moveFocus(-1, 0); if (rep('right')) moveFocus(1, 0);
    if (edge('A')) { const el = S.sel && S.sel.isConnected && S.sel.offsetParent !== null ? S.sel : document.activeElement; if (el && el.tagName === 'BUTTON' && $('overlay').contains(el)) el.click(); else moveFocus(0, 1); }
    if (edge('B') || edge('MENU')) { if (mode === 'pause') key('Escape'); }
   } else if (ctx === 'dialog') { if (edge('A') || edge('X') || edge('B')) key('Space'); if (edge('MENU')) key('Escape'); }
   else if (ctx === 'select') { for (const [d, code] of [['up', 'ArrowUp'], ['down', 'ArrowDown'], ['left', 'ArrowLeft'], ['right', 'ArrowRight']]) if (rep(d)) key(code); if (edge('A') || edge('MENU')) key('Enter'); if (edge('B')) key('Escape'); }
   else if (ctx === 'intro') { if (edge('A') || edge('B') || edge('MENU')) key('Escape'); }
   else if (ctx === 'introGate') { if (edge('A') || edge('MENU')) key('Enter'); if (edge('B')) $('skipGate')?.click(); }
   else if (ctx === 'title') { if (edge('A') || edge('MENU')) key('Enter'); if (edge('Y')) $('introBtn')?.click(); }
  }
  // the first question of a pop-up gets focus, so A works without moving first
  if (ctx === 'overlay' && !(S.sel && S.sel.isConnected && S.sel.offsetParent !== null && !S.sel.disabled && $('overlay').contains(S.sel))) { S.sel?.classList.remove('padsel'); S.sel = null; moveFocus(0, 0); }
  S.prev = raw; S.dirPrev = dir;
 }
 S.poll = poll;
 if (typeof requestAnimationFrame === 'function') (function loop() { try { poll(); } catch (_) {} requestAnimationFrame(loop); })();
 // a short buzz on hits and big moments (pads that support it)
 S.rumble = (strong, ms = 120) => { if (!S.on || strong <= 0) return; const gp = pick(), v = gp && gp.vibrationActuator; if (!v || !v.playEffect) return; try { v.playEffect('dual-rumble', { duration: ms, strongMagnitude: Math.min(1, strong), weakMagnitude: Math.min(1, strong * .7) }).catch(() => {}); } catch (_) {} };
 return S;
})();
const rumble = (s, ms) => { try { PADUI.rumble(s, ms); } catch (_) {} };
/* button names in messages, when the controller is in use */
function padWords(t) {
 const arcade = !!(world?.shooter && typeof ARCADE !== 'undefined' && Object.values(ARCADE).includes(world.shooter.def)), aim = !arcade && !!(world?.shooter || world?.clash || world?.fin);
 t = t.replace(/with the mouse or the arrow keys and fire with a click or Z\. On a touchscreen, just tap where you want to fire\./, 'with the left stick and fire with A.')
  .replace(/\(aim and click, or arrows \+ Z\)/, '(aim with the stick, fire with A)').replace(/ ?On a touchscreen,[^.!]*[.!]/g, '').replace(/ \(or hold a finger on the screen\)/g, '')
  .replace(/the arrow keys/g, 'the left stick').replace(/Keys:/g, 'D-pad:').replace(/Mouse: click the amino acid on the rim/, 'Stick: pick an amino acid · A confirms')
  .replace(/\bX draws/g, 'Y draws').replace(/\bC dodges/g, 'RB dodges').replace(/\(C\)/g, '(RB)').replace(/\b([Pp])ress E\b/g, '$1ress B').replace(/\bE picks/g, 'B picks').replace(/\(E /g, '(B ').replace(/\[E\]/g, '[B]').replace(/^E · /, 'B · ')
  .replace(/Press Z, tap or click/g, 'Press A').replace(/Fire, tap or press Z/g, 'Press A').replace(/Fire \(or press E\)/g, 'Press A').replace(/Fire, tap or press E/g, 'Press A').replace(/Fire, tap or press E to run/g, 'Press A to run');
 return t.replace(/\bZ\b/g, aim ? 'A' : 'X');
}

/* With a controller there is no way to scroll, so the Ranger select screen shrinks just enough to fit the screen
   (on Xbox it was a few pixels too tall). Keyboard and touch players keep the normal size. */
function fitSelect() {
 const ms = typeof $ === 'function' && $('missionSelect'); if (!ms || !ms.style || typeof innerHeight === 'undefined') return;
 ms.style.zoom = ''; if (!PADUI.on || ms.hidden) return;
 let z = 1;
 for (let k = 0; k < 4; k++) { const over = document.documentElement.scrollHeight - innerHeight; if (over <= 0) break; const h = ms.getBoundingClientRect().height; if (h <= 0) break; z = Math.max(.55, z * (h - over - 14) / h); ms.style.zoom = String(z); }
 scrollTo(0, 0);
}
if (typeof addEventListener === 'function') addEventListener('resize', () => { try { fitSelect(); } catch (_) {} });


/* ================= Animated intro: "The Phage That Broke the Rules" =================
   Drawn live from the game's own sprites (no video file). About 86 seconds, skippable at any time.
   Plays once on a student's first visit (after a click, so sound can play) and from the title's
   WATCH INTRO button. Scenes are on one timeline (seconds); each scene draws itself from its own clock. */
const INTRO_LEN=86;
let introClock=0,introShake=0,introFlash=0,introFlashColor='#fff',introDrone=null,introSfxDone=new Set(),introParts=[];
const ictx=$('introArt')?.getContext?.('2d');
const IW=640,IH=360,IFLOOR=318;

/* ---------- small drawing helpers ---------- */
function ispr(id,frame,x,y,scale=1,face=1,o={}){const art=atlases[id]?.[frame];if(!art)return;const g=ictx;g.save();g.translate(Math.round(x),Math.round(y));
 if(o.rot)g.rotate(o.rot);g.scale(face*scale,scale);g.globalAlpha=o.alpha??1;g.imageSmoothingEnabled=!!o.smooth;g.imageSmoothingQuality='high';
 const src=o.tint?introTint(id,frame,o.tint):art;g.drawImage(src,-64,-102);g.restore();}
const introTints={};
function introTint(id,frame,color){const k=id+frame+color;return introTints[k]||(introTints[k]=tinted(atlases[id][frame],color));}
function ishadow(x,w=26,y=IFLOOR){const g=ictx;g.fillStyle='#02050c88';g.beginPath();g.ellipse(x,y+2,w,w*.18,0,0,7);g.fill();}
function ibg(name,off=0,dark=0,tint=null){const g=ictx,bg=environments[name];if(!bg)return;const bw=IH*bg.width/bg.height,x=-(((off%bw)+bw)%bw);
 g.imageSmoothingEnabled=false;g.drawImage(bg,x,0,bw,IH);g.drawImage(bg,x+bw,0,bw,IH);
 if(tint){g.fillStyle=tint;g.fillRect(0,0,IW,IH);}if(dark){g.fillStyle='rgba(3,6,16,'+dark+')';g.fillRect(0,0,IW,IH);}}
function ifloor(color='#6ecbbf',scroll=0){const g=ictx;g.fillStyle='#0a182b';g.fillRect(0,IFLOOR,IW,IH-IFLOOR);g.fillStyle=color;g.fillRect(0,IFLOOR,IW,3);
 for(let x=-((scroll%32)+32)%32;x<IW;x+=32){g.fillStyle='#52788a';g.fillRect(x+3,IFLOOR+8,23,2);g.fillStyle='#0f1f34';g.fillRect(x+28,IFLOOR+6,2,30);}}
const ease=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2,clamp01=v=>Math.max(0,Math.min(1,v)),lerp=(a,b,t)=>a+(b-a)*t,seg=(t,a,b)=>clamp01((t-a)/(b-a));
function ipart(x,y,vx,vy,life,color,size=2,grav=0){introParts.push({x,y,vx,vy,life,max:life,color,size,grav});}
function iburst(x,y,color,n=16,speed=160){for(let i=0;i<n;i++){const a=Math.random()*Math.PI*2,s=speed*(.3+Math.random()*.7);ipart(x,y,Math.cos(a)*s,Math.sin(a)*s,.3+Math.random()*.4,color,2+Math.random()*2,200);}}
function idust(x,n=18){for(let i=0;i<n;i++)ipart(x+(Math.random()-.5)*60,IFLOOR,(Math.random()-.5)*260,-40-Math.random()*90,.5+Math.random()*.5,'#9fb6c8',3,120);}

/* ---------- sound: built from tones and noise, so nothing to download ---------- */
function inoise(dur=.3,vol=.2,freq=900,type='lowpass'){if(muted)return;try{audioContext ||= new (window.AudioContext||window.webkitAudioContext)();const a=audioContext,n=Math.floor(a.sampleRate*dur),buf=a.createBuffer(1,n,a.sampleRate),d=buf.getChannelData(0);
 for(let i=0;i<n;i++)d[i]=(Math.random()*2-1)*Math.pow(1-i/n,2);const s=a.createBufferSource(),f=a.createBiquadFilter(),g=a.createGain();s.buffer=buf;f.type=type;f.frequency.value=freq;g.gain.value=vol;s.connect(f);f.connect(g);g.connect(a.destination);s.start();}catch(e){}}
const ISFX={
 boom(){inoise(.9,.35,260);tone(70,.7,'sine',.14);},
 clang(){inoise(.25,.18,3000,'highpass');tone(1900,.45,'square',.035);tone(2850,.35,'triangle',.04);},
 whoosh(){inoise(.35,.12,1400,'bandpass');},
 glitch(){for(let i=0;i<6;i++)setTimeout(()=>tone(200+Math.random()*1400,.04,'square',.018),i*45);},
 alarm(){for(let i=0;i<4;i++){setTimeout(()=>tone(880,.22,'square',.03),i*500);setTimeout(()=>tone(620,.22,'square',.03),i*500+250);}},
 blip(f=660){tone(f,.09,'square',.03);setTimeout(()=>tone(f*1.5,.11,'triangle',.03),70);},
 slam(){inoise(.5,.3,500);tone(110,.5,'sawtooth',.06);setTimeout(()=>tone(220,.6,'triangle',.05),120);},
 ignite(){tone(300,.5,'sawtooth',.03);setTimeout(()=>tone(600,.6,'triangle',.035),120);inoise(.4,.08,2500,'highpass');},
};
function introDroneStart(){if(muted||introDrone)return;try{audioContext ||= new (window.AudioContext||window.webkitAudioContext)();const a=audioContext;if(a.state==='suspended')a.resume();
 const g=a.createGain();g.gain.value=0;g.gain.linearRampToValueAtTime(.035,a.currentTime+2);g.connect(a.destination);
 const o1=a.createOscillator(),o2=a.createOscillator(),f=a.createBiquadFilter();o1.type='sawtooth';o2.type='sine';o1.frequency.value=55;o2.frequency.value=82.4;f.type='lowpass';f.frequency.value=220;
 o1.connect(f);o2.connect(f);f.connect(g);o1.start();o2.start();introDrone={g,o1,o2,f};}catch(e){}}
function introDroneSet(freq,cut,vol=.035){if(!introDrone)return;const a=audioContext,t=a.currentTime;introDrone.o1.frequency.linearRampToValueAtTime(freq,t+1.2);introDrone.o2.frequency.linearRampToValueAtTime(freq*1.498,t+1.2);introDrone.f.frequency.linearRampToValueAtTime(cut,t+1.2);introDrone.g.gain.linearRampToValueAtTime(vol,t+.6);}
function introDroneStop(){if(!introDrone)return;try{const a=audioContext;introDrone.g.gain.linearRampToValueAtTime(0,a.currentTime+.4);const d=introDrone;setTimeout(()=>{d.o1.stop();d.o2.stop();},500);}catch(e){}introDrone=null;}
/* sound cues: [time, name, ...args] — each fires once */
const ICUES=[[0.2,'drone',55,200],[17,'drone',73.4,420],[23.4,'whoosh'],[26.4,'boom'],[26.4,'drone',41.2,180,.05],[34,'glitch'],[34.6,'whoosh'],[35.8,'glitch'],[37.2,'glitch'],[38,'boom'],
 [44,'drone',49,260,.03],[47.5,'ignite'],[48.6,'whoosh'],[49.45,'clang'],[52.6,'whoosh'],[53.5,'boom'],[54,'drone',36.7,140,.03],[58,'alarm'],[58,'drone',61.7,300,.04],
 ...Array.from({length:14},(_,i)=>[64+i*.6,'blip',440+i*40]),[72.4,'drone',82.4,600,.045],[81,'slam'],[81,'drone',110,900,.03]];
function introCues(t){for(const c of ICUES){const key=c.join();if(t>=c[0]&&!introSfxDone.has(key)){introSfxDone.add(key);if(c[1]==='drone'){introDroneStart();introDroneSet(c[2],c[3],c[4]);}else ISFX[c[1]]?.(c[2]);}}}

/* ---------- captions ---------- */
const ICAPS=[
 [0.6,5.2,'','Outside the cell, a bacterial colony drifts in the dark, and phages hunt it.'],
 [5.2,10,'','Phages are viruses that infect only bacteria. But one of them was born different.'],
 [10,15,'','A random mutation reshaped the tail fibres it uses to grip a cell. Now it could grip ours.'],
 [15.3,19,'','Inside every cell is a city that never sleeps.'],
 [19,23,'','Every organelle has a job, and the city lives because they do them.'],
 [27.4,31.8,'THE PHAGE','Bacteria were never enough for me.'],
 [32.6,38,'','It injected its DNA, and the city’s own machines began building more phages.'],
 [39.4,43.8,'THE PHAGE','Your city builds for ME now.'],
 [45.2,48.2,'CRISPR RANGER','Then I’ll cut you out of it.'],
 [50.4,52.5,'THE PHAGE','…Cute.'],
 [54.4,58,'','Even the bacteria’s own defence could not stop it alone.'],
 [58.4,63.8,'NUCLEUS RANGER','Archive to all Rangers: the cell is under attack. Cell Protocol, NOW!'],
 [72.8,77,'','Fourteen Rangers. Fourteen jobs. Do your job, and the city fights back.'],
 [77.3,81,'THE PHAGE','Then come and find me… if you can.'],
];
const ISPEAKER={'THE PHAGE':'#ff9a5a','CRISPR RANGER':'#6bf4dc','NUCLEUS RANGER':'#be86ff'};
function introCaption(t){const c=ICAPS.find(c=>t>=c[0]&&t<c[1]);if(!c)return;const g=ictx,[t0,t1,who,line]=c,shown=line.slice(0,Math.floor((t-t0)*48)),fade=Math.min(1,(t1-t)*4);
 // on a small screen (a phone held upright) the words are drawn bigger so they stay readable
 const k=Math.min(1.5,Math.max(1,520/(g.canvas.clientWidth||640))),m=k>1?14:40,fs=Math.round(15*k),lh=Math.round(17*k),lab=Math.round(8*k);
 g.save();g.globalAlpha=fade;g.font='bold '+fs+'px system-ui, sans-serif';
 const words=shown.split(' '),lines=[''];for(const w of words){const test=(lines.at(-1)+' '+w).trim();if(g.measureText(test).width>IW-2*m-30)lines.push(w);else lines[lines.length-1]=test;}
 const full=[''];for(const w of line.split(' ')){const test=(full.at(-1)+' '+w).trim();if(g.measureText(test).width>IW-2*m-30)full.push(w);else full[full.length-1]=test;}
 const n=Math.min(3,full.length),h=(who?lab+12:8)+n*lh+6,y=IH-12-h;
 g.fillStyle='#030814dd';g.fillRect(m,y,IW-2*m,h);g.fillStyle=who?ISPEAKER[who]:'#7cf7df';g.fillRect(m,y,3,h);
 if(who){g.font=lab+'px "Press Start 2P", monospace';g.fillStyle=ISPEAKER[who];g.textAlign='left';g.fillText(who,m+12,y+5+lab);}
 g.font='bold '+fs+'px system-ui, sans-serif';g.fillStyle='#eef6ff';g.textAlign='left';
 lines.slice(0,3).forEach((l,i)=>g.fillText(l,m+12,y+(who?lab+12:6)+lh*(i+1)-4));g.restore();}

/* ---------- scene 1: the colony (0-15) ---------- */
function sceneColony(t){const g=ictx;
 const sky=g.createRadialGradient(470,170,10,470,170,520);sky.addColorStop(0,'#162a3e');sky.addColorStop(1,'#03060e');g.fillStyle=sky;g.fillRect(0,0,IW,IH);
 for(let i=0;i<70;i++){const x=(i*137+t*(4+i%3*3))%IW,y=(i*71)%IH;g.fillStyle=i%5?'#7ff5df44':'#ffd88766';g.fillRect(x,y,1,1);}
 // the cell city: a huge glowing membrane wall on the left
 const wallX=lerp(-40,30,seg(t,8,15));g.fillStyle='#3a1d4a';g.beginPath();g.moveTo(-200,0);g.lineTo(wallX+Math.sin(t)*4,0);for(let y=0;y<=IH;y+=20)g.lineTo(wallX+Math.sin(y*.05+t*1.5)*8,y);g.lineTo(-200,IH);g.fill();
 g.strokeStyle='#ff89bd';g.lineWidth=3;g.beginPath();for(let y=0;y<=IH;y+=10)g.lineTo(wallX+Math.sin(y*.05+t*1.5)*8,y);g.stroke();g.lineWidth=1;
 if(t>8){g.save();g.globalAlpha=seg(t,8,10);g.font='8px "Press Start 2P", monospace';g.fillStyle='#ffb3d2';g.textAlign='left';g.fillText('CELL CITY',wallX+16,40);g.restore();}
 // the colony: bacteria drifting, mini-phages clinging to them
 const cam=t*6;
 for(let i=0;i<7;i++){const bx=330+i*58-cam*(.4+i%3*.1)+((i*37)%40),by=120+((i*83)%160)+Math.sin(t*1.2+i)*6;
  ispr('bacteria',i%2,bx,by,1.05,i%2?1:-1,{alpha:.95});
  if(i%2===0&&t<10)ispr('miniphage',4+Math.floor(t*4+i)%2,bx+8,by-40,.6,-1);}
 // the one that was born different
 const rise=ease(seg(t,5.6,9)),px=500,py=lerp(420,250,rise);
 if(t>5.6){g.save();g.shadowColor='#c23cff';g.shadowBlur=18;const pf=t<12?0:2;ispr('phage',pf,px,py,1.3,1);g.restore();
  // the mutated tail fibres glitch with green light: his own fibres light up (they pass behind his legs, so the glow does too)
  if(t>10){const k=Math.floor(t*14)%3,col=['#b6ff4f','#ff4fd8','#4ff0ff'][k],on=seg(t,10,10.4);g.save();g.globalAlpha=on;g.globalCompositeOperation='lighter';
   g.shadowColor=col;g.shadowBlur=10;ispr('phagefib',pf,px+(k-1),py,1.3,1,{tint:col});g.shadowBlur=0;ispr('phagefib',pf,px,py,1.3,1,{tint:'#ffffff',alpha:.3*on});
   g.restore();if(Math.random()<.25)ipart(px+(Math.random()<.5?-1:1)*(22+Math.random()*30),py-50+Math.random()*40,0,-30,.4,'#b6ff4f',2);}}
 if(t>12.5){g.save();g.globalAlpha=seg(t,12.5,13.5)*(.5+.5*Math.sin(t*10));g.font='8px "Press Start 2P", monospace';g.fillStyle='#b6ff4f';g.textAlign='center';g.fillText('MUTATION: NEW HOST',px,py-120);g.restore();}
 // turns toward the city
 if(t>13.2){g.fillStyle='rgba(255,40,80,'+(seg(t,13.2,15)*.25)+')';g.fillRect(0,0,IW,IH);}
}
/* ---------- scene 2: Cell City (15-23) ---------- */
function sceneCity(t){const g=ictx,lt=t-15;ibg('environment',lt*22,.15);ifloor('#6ecbbf',lt*60);
 // Rangers at work: running deliveries across the street
 const crew=[['atp',0],['ribosome',1.6],['golgi',3],['mito',4.3],['rna',5.5]];
 crew.forEach(([id,d],i)=>{const x=-60+(lt-d)*150;if(x<-70||x>IW+70)return;ishadow(x);ispr(id,[1,2,3,2][Math.floor(lt*10+i)%4],x,IFLOOR,1.3,1);
  const ic=moleculeIcon(['atp','polypeptide','vesicleGold','phosphate','nucleotide'][i]);if(ic)g.drawImage(ic,x-14,IFLOOR-128+Math.sin(lt*8)*2,28,28);});
 for(let i=0;i<10;i++){const x=(i*91+lt*30)%IW,y=60+(i*47)%120+Math.sin(lt+i)*10;g.fillStyle=['#62e28e66','#ffd77766','#78a8ff66'][i%3];g.beginPath();g.arc(x,y,3,0,7);g.fill();}
 if(lt>7){g.fillStyle='rgba(20,0,10,'+seg(lt,7,8)*.5+')';g.fillRect(0,0,IW,IH);}
}
/* ---------- scene 3: the breach (23-32) ---------- */
function sceneBreach(t){const g=ictx,lt=t-23;ibg('membranes',lt*4,.35);
 // alarm wash
 const pulse=.5+.5*Math.sin(lt*6);g.fillStyle='rgba(255,30,60,'+(lt>3.4?.12+.1*pulse:0)+')';g.fillRect(0,0,IW,IH);ifloor('#ff6b8a');
 // shadow grows, then the Phage drops in
 const fall=seg(lt,.6,3.4),py=lerp(-140,IFLOOR,fall*fall),px=400;
 if(lt>.2&&lt<3.4){g.fillStyle='rgba(0,0,0,'+(.2+fall*.4)+')';g.beginPath();g.ellipse(px,IFLOOR+3,30+fall*30,6,0,0,7);g.fill();}
 if(lt>.6){if(lt<3.4){g.save();g.globalAlpha=.4;for(let i=1;i<5;i++)ispr('phage',0,px,py-i*26,1.6,1,{alpha:.25,tint:'#ff9a5a'});g.restore();ispr('phage',0,px,py,1.6,1);}
  else{ishadow(px,46);ispr('phage',lt<4.6?3:lt<5.4?7:0,px,IFLOOR,1.6,1);}}
 if(lt>=3.4&&!introSfxDone.has('breachfx')){introSfxDone.add('breachfx');introShake=14;idust(px,30);iburst(px,IFLOOR-10,'#ff9a5a',20,220);}
 // cracks in the floor
 if(lt>3.4){g.strokeStyle='#ff9a5acc';g.lineWidth=2;for(let i=0;i<5;i++){g.beginPath();g.moveTo(px,IFLOOR+2);let x=px,y=IFLOOR+2;for(let k=0;k<4;k++){x+=(i-2)*14+Math.sin(i*3+k)*8;y+=6;g.lineTo(x,y);}g.stroke();}g.lineWidth=1;}
}
/* ---------- the glitching double-helix dragon (viral DNA) ---------- */
const dragonLayer=typeof document!=='undefined'?makeCanvas(IW,IH):null;
function dragonPath(u){// head path: out of the Phage's hand, a loop across the sky, then a dive into the city
 const P=[[452,196],[380,90],[200,60],[80,140],[170,230],[330,150],[250,60],[120,90],[60,260]];const n=P.length-1,s=clamp01(u)*n,i=Math.min(n-1,Math.floor(s)),f=s-i;
 const p0=P[Math.max(0,i-1)],p1=P[i],p2=P[i+1],p3=P[Math.min(n,i+2)];const c=(a,b,c2,d)=>.5*((2*b)+(-a+c2)*f+(2*a-5*b+4*c2-d)*f*f+(-a+3*b-3*c2+d)*f*f*f);
 return [c(p0[0],p1[0],p2[0],p3[0]),c(p0[1],p1[1],p2[1],p3[1])];}
function drawDragon(t,u){if(!dragonLayer)return;const d=dragonLayer.getContext('2d');d.clearRect(0,0,IW,IH);
 const N=64,pts=[];for(let i=0;i<N;i++)pts.push(dragonPath(u-i*.0085));
 // each body point: the two strands twist around the spine; the body thins toward the tail
 const body=pts.map((p,i)=>{const q=pts[Math.min(N-1,i+1)],nx=-(q[1]-p[1]),ny=q[0]-p[0],len=Math.hypot(nx,ny)||1,taper=1-i/N,r=(5+17*taper)*Math.sin(i*.42-t*8),depth=Math.cos(i*.42-t*8);
  return {x:p[0],y:p[1],ax:p[0]+nx/len*r,ay:p[1]+ny/len*r,bx:p[0]-nx/len*r,by:p[1]-ny/len*r,w:1.6+6*taper,depth};});
 const strand=(side,color,dark)=>{for(let i=N-2;i>=0;i--){const p=body[i],q=body[i+1],front=(side>0?p.depth:-p.depth)>0;
   const x1=side>0?p.ax:p.bx,y1=side>0?p.ay:p.by,x2=side>0?q.ax:q.bx,y2=side>0?q.ay:q.by;
   d.lineCap='round';d.strokeStyle='#07020c';d.lineWidth=p.w+4;d.beginPath();d.moveTo(x1,y1);d.lineTo(x2,y2);d.stroke();
   d.strokeStyle=front?color:dark;d.lineWidth=p.w;d.beginPath();d.moveTo(x1,y1);d.lineTo(x2,y2);d.stroke();
   if(front&&p.w>4){d.strokeStyle='#ffffffaa';d.lineWidth=1.4;d.beginPath();d.moveTo(x1,y1-p.w*.25);d.lineTo(x2,y2-p.w*.25);d.stroke();}}};
 // back strand, then base-pair rungs (the game's A/T/G/C colours), then the front strand
 strand(-1,'#ff4fd8','#7a1d6a');
 body.forEach((p,i)=>{if(i%2||i<3)return;d.lineCap='butt';d.strokeStyle='#07020c';d.lineWidth=p.w*.7+3;d.beginPath();d.moveTo(p.ax,p.ay);d.lineTo(p.bx,p.by);d.stroke();
  d.strokeStyle=['#ff5c6c','#ffd23f','#3ddc84','#4aa3ff'][(i/2)%4];d.lineWidth=p.w*.7;d.beginPath();d.moveTo(p.ax,p.ay);d.lineTo(p.bx,p.by);d.stroke();});
 strand(1,'#c4ff4f','#4f7a16');
 // dorsal spikes: torn data shards along the spine
 for(let i=4;i<N-10;i+=5){const p=body[i],q=body[i+1],a=Math.atan2(q.y-p.y,q.x-p.x)-Math.PI/2,h=4+p.w*1.6;d.fillStyle=i%10?'#ff4fd8':'#c4ff4f';d.strokeStyle='#07020c';d.lineWidth=2;
  d.beginPath();d.moveTo(p.x+Math.cos(a+1.2)*5,p.y+Math.sin(a+1.2)*5);d.lineTo(p.x+Math.cos(a)*(h+18),p.y+Math.sin(a)*(h+18));d.lineTo(p.x+Math.cos(a-1.2)*5,p.y+Math.sin(a-1.2)*5);d.closePath();d.fill();d.stroke();}
 // the head: long angular jaws, fangs, swept-back horns made of the two strands, one glowing eye
 const [hx,hy]=pts[0],[bx,by]=pts[3],a=Math.atan2(hy-by,hx-bx),open=.5+.5*Math.sin(t*11),S=2.3;d.save();d.translate(hx,hy);d.rotate(a);d.scale(S,S);
 d.lineJoin='round';d.lineWidth=1.6;d.strokeStyle='#07020c';
 d.fillStyle='#ff4fd8';d.beginPath();d.moveTo(-12,-6);d.lineTo(-34,-20);d.lineTo(-22,-8);d.closePath();d.fill();d.stroke();// horns
 d.fillStyle='#c4ff4f';d.beginPath();d.moveTo(-8,-8);d.lineTo(-30,-28);d.lineTo(-16,-9);d.closePath();d.fill();d.stroke();
 d.fillStyle='#2a0f3a';d.beginPath();d.moveTo(-14,4);d.lineTo(18,6+open*7);d.lineTo(22,9+open*8);d.lineTo(4,12);d.lineTo(-12,10);d.closePath();d.fill();d.stroke();// lower jaw
 d.fillStyle='#fff';for(let k=0;k<3;k++){d.beginPath();d.moveTo(2+k*6,6+open*(2+k*2));d.lineTo(5+k*6,1+open*(2+k*2));d.lineTo(8+k*6,6+open*(2+k*2));d.fill();}// lower fangs
 d.fillStyle='#3d1554';d.beginPath();d.moveTo(-16,-9);d.lineTo(6,-11);d.lineTo(26,-4);d.lineTo(28,1);d.lineTo(-2,3);d.lineTo(-16,4);d.closePath();d.fill();d.stroke();// upper jaw
 d.strokeStyle='#c4ff4f';d.lineWidth=1.2;d.beginPath();d.moveTo(-12,-6);d.lineTo(6,-8);d.lineTo(24,-3);d.stroke();d.strokeStyle='#ff4fd8';d.beginPath();d.moveTo(-12,1);d.lineTo(26,0);d.stroke();
 d.fillStyle='#fff';for(let k=0;k<4;k++){d.beginPath();d.moveTo(2+k*6,2);d.lineTo(5+k*6,7);d.lineTo(8+k*6,2);d.fill();}// upper fangs
 const eg=d.createRadialGradient(-2,-5,0,-2,-5,8);eg.addColorStop(0,'#ffffffff');eg.addColorStop(.35,'#ff2266ee');eg.addColorStop(1,'#ff226600');d.fillStyle=eg;d.beginPath();d.arc(-2,-5,8,0,7);d.fill();
 d.fillStyle='#fff';d.beginPath();d.moveTo(-6,-5);d.lineTo(-2,-7);d.lineTo(3,-5);d.lineTo(-2,-3.5);d.closePath();d.fill();
 d.restore();
 // stray code bits shed from the tail
 for(let i=0;i<10;i++){const p=body[N-1-((i*5)%20)];d.fillStyle=i%2?'#c4ff4f':'#ff4fd8';d.font='8px "Press Start 2P", monospace';d.fillText('ATGC'[(i+Math.floor(t*10))%4],p.x+Math.sin(t*7+i)*18,p.y+Math.cos(t*5+i*2)*18);}
 // composite with an RGB split and torn horizontal slices
 const g=ictx;g.save();g.globalCompositeOperation='lighter';g.globalAlpha=.55;g.drawImage(introTintCanvas(dragonLayer,'#ff0040'),-3,0);g.drawImage(introTintCanvas(dragonLayer,'#00e5ff'),3,0);g.restore();
 g.drawImage(dragonLayer,0,0);
 for(let k=0;k<5;k++){if(Math.random()<.5)continue;const y=Math.floor(Math.random()*IH),h=2+Math.floor(Math.random()*10),dx=(Math.random()-.5)*26;g.drawImage(dragonLayer,0,y,IW,h,dx,y,IW,h);}
 if(Math.random()<.08)ISFX.glitch();}
const _tintC=typeof document!=='undefined'?makeCanvas(IW,IH):null;
function introTintCanvas(src,color){const c=_tintC,g=c.getContext('2d');g.clearRect(0,0,IW,IH);g.drawImage(src,0,0);g.globalCompositeOperation='source-atop';g.fillStyle=color;g.fillRect(0,0,IW,IH);g.globalCompositeOperation='source-over';return c;}
/* ---------- scene 4: the hijack (32-44) ---------- */
function sceneHijack(t){const g=ictx,lt=t-32;ibg('environment',80+lt*3,.35);
 // the city's factories turn red as the viral DNA takes over
 const taken=seg(lt,5.5,8);if(taken){g.fillStyle='rgba(255,20,70,'+(taken*.28*(.7+.3*Math.sin(lt*14)))+')';g.fillRect(0,0,IW,IFLOOR);
  for(let i=0;i<8;i++){const x=40+i*76,h=40+((i*53)%60);g.fillStyle='rgba(255,60,90,'+taken*(.5+.5*Math.sin(lt*10+i))+')';g.fillRect(x,IFLOOR-h-90,18,6);}}
 ifloor(taken>.5?'#ff6b8a':'#6ecbbf');
 const px=520;ishadow(px,46);
 const frame=lt<1?0:lt<2.2?4:lt<5.6?5:0;ispr('phage',frame,px,IFLOOR,1.6,1);
 if(lt>1&&lt<2.4){g.save();g.globalCompositeOperation='lighter';const r=10+Math.sin(lt*30)*3+seg(lt,1,2.2)*14;const gr=g.createRadialGradient(px-40,IFLOOR-118,1,px-40,IFLOOR-118,r*2);gr.addColorStop(0,'#ffffffee');gr.addColorStop(.4,'#c4ff4fcc');gr.addColorStop(1,'#c4ff4f00');g.fillStyle=gr;g.beginPath();g.arc(px-40,IFLOOR-118,r*2,0,7);g.fill();g.restore();}
 // the dragon flies from 2.2 to 6.4 seconds
 if(lt>2.2&&lt<7.4)drawDragon(t,seg(lt,2.2,6.4));
 if(lt>6&&!introSfxDone.has('dive')){introSfxDone.add('dive');introShake=10;iburst(60,IFLOOR-60,'#c4ff4f',30,260);iburst(60,IFLOOR-60,'#ff4fd8',30,220);}
 // what the hijacked city now builds
 const army=[['miniphage',4,120,6.4],['miniphage',4,200,6.8],['radical',0,270,7.3],['miniphage',4,330,7.6],['mutant',0,160,8],['miniphage',4,400,8.3],['radical',0,80,8.7],['mutant',0,250,9]];
 for(const [id,f,x,at] of army){if(lt<at)continue;const pop=ease(seg(lt,at,at+.35));ispr(id,f+Math.floor(lt*6)%2,x,IFLOOR,.8*pop+.01,-1);if(lt-at<.05)iburst(x,IFLOOR-20,'#ff4fd8',8,120);}
}
/* ---------- the Cas9 sword ---------- */
function drawSword(x,y,angle,len,glow=1,W=1){const g=ictx;g.save();g.translate(x,y);g.rotate(angle);g.scale(1,W);
 g.fillStyle='#2b3550';g.fillRect(-10,-3,10,6);g.fillStyle='#ffd23f';g.fillRect(-2,-9,4,18);// hilt and guard
 g.globalCompositeOperation='lighter';const gr=g.createLinearGradient(0,0,len,0);gr.addColorStop(0,'#6bf4dcff');gr.addColorStop(1,'#6bf4dc55');
 g.shadowColor='#6bf4dc';g.shadowBlur=14*glow;g.fillStyle=gr;g.beginPath();g.moveTo(2,-5);g.lineTo(len,-1.5);g.lineTo(len+8,0);g.lineTo(len,1.5);g.lineTo(2,5);g.closePath();g.fill();
 g.shadowBlur=0;g.fillStyle='#ffffffcc';g.fillRect(4,-1,len-4,2);
 // the guide RNA wound along the blade
 g.strokeStyle='#b47cff';g.lineWidth=1.5;g.beginPath();for(let s=4;s<len;s+=2)g.lineTo(s,Math.sin(s*.35+introClock*12)*3.5);g.stroke();g.restore();}
/* ---------- scene 5: the valiant strike (44-58) ---------- */
function sceneValiant(t){const g=ictx,lt=t-44;ibg('environment',120,.45,'rgba(255,20,70,.12)');ifloor('#ff6b8a');
 const px=470,impact=lt>=5.45&&lt<5.85,close=lt>=5.85&&lt<8.6;
 // background crowd of hijack spawn
 for(let i=0;i<4;i++)ispr('miniphage',Math.floor(lt*5+i)%2,560+i*30,IFLOOR,.7,-1,{alpha:.7});
 if(impact){introImpact(lt-5.45);return;}
 if(close){introPinch(lt-5.85);return;}
 // CRISPR runs in, speaks, ignites the sword, leaps and strikes
 let cx,cy=IFLOOR,frame=0,face=1,sword=null;
 if(lt<1.2){cx=lerp(-50,210,seg(lt,0,1.2));frame=[1,2,3,2][Math.floor(lt*12)%4];}
 else if(lt<4.6){cx=210;frame=lt>3.5?4:0;if(lt>3.5){const grow=ease(seg(lt,3.5,4.2));sword={a:-1.1,len:4+grow*62};}}
 else if(lt<5.45){const u=seg(lt,4.6,5.3);cx=lerp(210,px-58,u);cy=IFLOOR-Math.sin(u*Math.PI)*120+(u>.9?0:0);frame=u<.75?11:6;sword={a:u<.75?-2.3:lerp(-2.3,.6,seg(u,.75,1)),len:66};}
 else if(lt<9.6){// thrown back after the pinch
  const u=seg(lt,8.6,9.6);cx=lerp(px-58,120,ease(u));cy=IFLOOR-Math.sin(u*Math.PI)*70;frame=15;}
 else{cx=120;frame=lt<10.4?11:15;}
 const hand=introHand('crispr',frame);
 if(lt>=8.6&&lt<9.6)ispr('crispr',15,cx,cy,1.6,1,{rot:-u2(lt)*6});
 else{ishadow(cx,30);ispr('crispr',frame,cx,cy,1.6,face);}
 if(sword)drawSword(cx+hand[0]*1.6,cy+hand[1]*1.6,sword.a,sword.len);
 if(lt>=8.6&&lt<8.75)for(let i=0;i<20;i++)ipart(px-60,IFLOOR-150,(Math.random()-.5)*400,(Math.random()-.5)*300,.6,'#6bf4dc',3,300);// the blade shatters
 if(lt>=9.6&&!introSfxDone.has('land')){introSfxDone.add('land');idust(120,14);introShake=6;}
 // the Phage: raises a hand at the last moment, then turns away
 ishadow(px,46);const pf=lt<5.1?0:lt<9?2:lt<10.5?0:1;ispr('phage',pf,lt>10.5?px+(lt-10.5)*60:px,IFLOOR,1.6,lt>10.5?-1:1);
 if(lt>10){g.fillStyle='rgba(0,0,0,'+seg(lt,10,14)*.5+')';g.fillRect(0,0,IW,IH);}
}
function u2(lt){return seg(lt,8.6,9.6);}
/* the anime impact frame: hard black/white flashes, speed lines, silhouettes, the blade meeting two fingers */
function introImpact(k){const g=ictx,phase=Math.floor(k/.1)%4,inv=phase%2===1,ink=inv?'#fff':'#000',paper=inv?'#000':'#fff';
 g.fillStyle=paper;g.fillRect(0,0,IW,IH);
 const fx=400,fy=130;g.save();g.translate(fx,fy);for(let i=0;i<72;i++){const a=i*Math.PI*2/72+((i*7)%5)*.02,r1=34+((i*31)%70),w=.01+((i*13)%5)*.006;g.fillStyle=i%9===0?'#ff1e3c':ink;g.beginPath();g.moveTo(Math.cos(a-w)*r1,Math.sin(a-w)*r1);g.lineTo(Math.cos(a)*900,Math.sin(a)*900);g.lineTo(Math.cos(a+w)*r1,Math.sin(a+w)*r1);g.fill();}g.restore();
 // the Phage, hand raised; CRISPR mid-swing, blade down onto that hand
 ispr('phage',2,476,IFLOOR+16,1.9,1,{tint:ink});ispr('crispr',6,250,IFLOOR-40,1.9,1,{tint:ink});
 const ph=introTop('phage',2),ch=introHand('crispr',6),cx=476+ph[0]*1.9,cy=IFLOOR+16+ph[1]*1.9,hx=250+ch[0]*1.9,hy=IFLOOR-40+ch[1]*1.9,ang=Math.atan2(cy-hy,cx-hx),len=Math.hypot(cx-hx,cy-hy);
 g.save();g.translate(hx,hy);g.rotate(ang);g.fillStyle=ink;g.beginPath();g.moveTo(-6,-9);g.lineTo(len,-6);g.lineTo(len+10,0);g.lineTo(len,6);g.lineTo(-6,9);g.fill();
 g.fillStyle=inv?'#ff1e3c':paper;g.beginPath();g.moveTo(4,-3);g.lineTo(len,-2);g.lineTo(len+4,0);g.lineTo(len,2);g.lineTo(4,3);g.fill();g.restore();
 // the contact point: a starburst
 g.save();g.translate(cx,cy);g.fillStyle=inv?'#ff1e3c':'#fff';g.strokeStyle=ink;g.lineWidth=3;g.beginPath();for(let i=0;i<16;i++){const r=i%2?10:26+((i*7)%3)*6,a=i*Math.PI/8+k*4;g.lineTo(Math.cos(a)*r,Math.sin(a)*r);}g.closePath();g.fill();g.stroke();g.restore();}
/* close-up, after the Doomsday shot: two raised fingers stop the blade dead, lightning everywhere; then his visor */
function introPinch(k){const g=ictx;
 const shake=k<.35?(1-k/.35)*8:k<1.2?1.2:0,sx=(Math.random()-.5)*shake,sy=(Math.random()-.5)*shake;
 // cold blue night, soft out-of-focus lights
 const bg=g.createLinearGradient(0,0,IW,0);bg.addColorStop(0,'#0b2a44');bg.addColorStop(.45,'#123a5c');bg.addColorStop(1,'#050d1a');g.fillStyle=bg;g.fillRect(0,0,IW,IH);
 for(let i=0;i<14;i++){const x=(i*173)%IW,y=60+(i*67)%230,r=6+(i*7)%14;const bk=g.createRadialGradient(x,y,0,x,y,r);bk.addColorStop(0,'rgba(140,200,255,.18)');bk.addColorStop(1,'rgba(140,200,255,0)');g.fillStyle=bk;g.fillRect(x-r,y-r,2*r,2*r);}
 const push=1+Math.min(k,2.75)*.035;g.save();g.translate(sx,sy);g.translate(322,166);g.scale(push,push);g.translate(-322,-166);
 // the Phage in profile on the right, facing the blade, half in shadow
 const top=introTop('phage',0),S=7.2,hx=560,hy=150;g.save();try{g.filter='blur(1.2px) brightness(.7)';}catch(e){}
 ispr('phage',0,hx-top[0]*S,hy-(top[1]+8)*S,S,1);try{g.filter='none';}catch(e){}g.restore();
 const shade=g.createLinearGradient(470,0,IW,0);shade.addColorStop(0,'rgba(5,13,26,0)');shade.addColorStop(1,'rgba(5,13,26,.75)');g.fillStyle=shade;g.fillRect(470,0,IW-470,IH);
 // the blade, swung in from the left, stopped at the fingertips
 const cx=322,cy=166,A=-.06,L=380;drawSword(cx-Math.cos(A)*L,cy-Math.sin(A)*L,A,L-8,1.7,3);
 g.save();g.translate(327,166);g.scale(1.7,1.7);g.translate(-327,-166);
 // the hand, upright: forearm and cuff, palm side-on, two fingers straight up, the rest curled
 const out='#04070d',glove='#20232c',lit='#5f7c99',fin=(x1,y1,x2,y2,w,col)=>{g.lineCap='round';g.strokeStyle=out;g.lineWidth=w+5;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();g.strokeStyle=col;g.lineWidth=w;g.beginPath();g.moveTo(x1,y1);g.lineTo(x2,y2);g.stroke();};
 const poly=(pts,fill)=>{g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fillStyle=fill;g.strokeStyle=out;g.lineWidth=3;g.lineJoin='round';g.fill();g.stroke();};
 poly([[322,262],[378,258],[392,IH+10],[312,IH+10]],'#6e3e1d');g.fillStyle='#ffd23f';g.fillRect(328,280,5,IH-280);g.fillStyle='#93552a';g.fillRect(352,272,14,IH-272);// sleeve
 poly([[318,240],[380,236],[382,264],[320,268]],'#ffd23f');g.fillStyle='#c48f12';g.fillRect(322,256,58,8);// cuff
 fin(358,196,374,182,13,glove);fin(374,182,370,200,12,glove);fin(364,206,378,196,12,glove);fin(378,196,372,214,11,glove);// curled ring and little fingers
 poly([[324,190],[368,186],[378,212],[374,240],[322,242],[318,214]],glove);// palm, side-on
 g.fillStyle='#343846';g.beginPath();g.ellipse(352,214,16,20,0,0,7);g.fill();
 fin(344,192,346,130,12,'#2a2d38');// middle finger, just behind
 fin(334,194,334,138,13,glove);// index finger, in front
 fin(326,236,332,206,13,glove);fin(332,206,340,196,11,glove);// thumb folded across
 // cold light from the blade along the finger pads and knuckles
 g.strokeStyle='rgba(180,250,255,.95)';g.lineWidth=2.5;g.beginPath();g.moveTo(327,140);g.lineTo(327,192);g.moveTo(319,214);g.lineTo(321,238);g.stroke();
 g.strokeStyle=lit;g.lineWidth=2;g.beginPath();g.moveTo(340,140);g.lineTo(340,188);g.stroke();g.restore();
 // the contact: a bloom and forked lightning crawling out of it
 g.save();g.globalCompositeOperation='lighter';const bl=g.createRadialGradient(cx,cy,0,cx,cy,90+Math.sin(k*50)*8);bl.addColorStop(0,'rgba(255,255,255,.85)');bl.addColorStop(.14,'rgba(140,240,255,.55)');bl.addColorStop(1,'rgba(60,160,255,0)');g.fillStyle=bl;g.fillRect(cx-110,cy-110,220,220);
 const bolt=(x,y,a,len,w,depth)=>{g.lineWidth=w;g.beginPath();g.moveTo(x,y);let px=x,py=y;const n=6;for(let i=1;i<=n;i++){const t=i/n,jit=(Math.random()-.5)*len*.35;px=x+Math.cos(a)*len*t-Math.sin(a)*jit;py=y+Math.sin(a)*len*t+Math.cos(a)*jit;g.lineTo(px,py);if(depth&&Math.random()<.35)bolt(px,py,a+(Math.random()-.5)*1.6,len*.45,w*.6,depth-1);}g.stroke();};
 for(let i=0;i<7;i++){const a=Math.PI+(Math.random()-.5)*3.6;g.strokeStyle=i%3?'rgba(170,240,255,.9)':'#ffffff';g.shadowColor='#7fe8ff';g.shadowBlur=10;bolt(cx,cy,a,60+Math.random()*110,2.4,1);}
 g.shadowBlur=0;g.restore();
 g.restore();
 // wide letterbox, like the trailer's middle panel
 g.fillStyle='#000';g.fillRect(0,0,IW,52);g.fillRect(0,IH-52,IW,52);}
/* ---------- scene 6: the alarm (58-64) ---------- */
function sceneAlarm(t){const g=ictx,lt=t-58;ibg('archive',lt*6,.3);
 const sweep=lt*3;g.save();g.globalCompositeOperation='lighter';for(const s of [0,Math.PI]){const a=sweep+s,gr=g.createRadialGradient(320,40,0,320,40,500);gr.addColorStop(0,'rgba(255,40,70,.5)');gr.addColorStop(1,'rgba(255,40,70,0)');g.fillStyle=gr;g.beginPath();g.moveTo(320,40);g.arc(320,40,500,a-.3,a+.3);g.fill();}g.restore();
 g.fillStyle='rgba(255,30,60,'+(.08+.08*Math.sin(lt*12))+')';g.fillRect(0,0,IW,IH);ifloor('#be86ff');
 ishadow(320,34);ispr('nucleus',lt<1.2?0:lt<1.6?5:6,320,IFLOOR,2,1);
 const on=Math.floor(lt*4)%2;g.fillStyle='#14040ae6';g.fillRect(150,26,340,36);g.fillStyle=on?'#ff2d55':'#ffd23f';g.fillRect(150,26,340,3);g.fillRect(150,59,340,3);
 for(let x=150;x<490;x+=24){g.fillStyle=on?'#ff2d5533':'#ffd23f22';g.fillRect(x,30,12,28);}
 g.font='14px "Press Start 2P", monospace';g.textAlign='center';g.fillStyle=on?'#ff5d78':'#ffe1e6';g.fillText('CELL PROTOCOL',320,51);}
/* ---------- scene 7: roll call (64-72.4) ---------- */
function sceneRoll(t){const g=ictx,lt=t-64,i=Math.min(13,Math.floor(lt/.6)),k=(lt-i*.6)/.6,r=RANGERS[i];
 g.fillStyle='#050a1c';g.fillRect(0,0,IW,IH);
 // diagonal colour slash
 const slide=ease(clamp01(k*3)),band=()=>{g.beginPath();g.moveTo(0,70);g.lineTo(IW,30);g.lineTo(IW,250);g.lineTo(0,290);g.fill();};
 if(i>0&&slide<1){g.fillStyle=RANGERS[i-1].color;band();g.fillStyle='#ffffff22';for(let y=40;y<300;y+=6)g.fillRect(0,y,IW,2);}
 g.save();g.translate(lerp(-IW,0,slide),0);g.fillStyle=r.color;g.beginPath();g.moveTo(0,70);g.lineTo(IW,30);g.lineTo(IW,250);g.lineTo(0,290);g.fill();
 g.fillStyle='#ffffff22';for(let y=40;y<300;y+=6)g.fillRect(0,y,IW,2);g.restore();
 // previous Rangers as a strip of small faces
 for(let j=0;j<i;j++){const art=atlases[RANGERS[j].id]?.[0];if(art){g.save();g.globalAlpha=.8;g.drawImage(art,10+j*44,IH-58,48,42);g.restore();}}
 const drop=ease(clamp01(k*2.6)),y=lerp(-60,250,drop),frame=k<.35?11:(i%2?9:6);
 ispr(r.id,frame,200,y,2.2,1);
 g.save();g.globalAlpha=clamp01(k*5-.6);g.translate((1-ease(clamp01(k*4-.5)))*40,0);g.font='22px "Press Start 2P", monospace';g.textAlign='left';const name=r.name.toUpperCase();
 g.lineWidth=6;g.strokeStyle='#050a1c';g.strokeText(name,300,150);g.fillStyle='#fff';g.fillText(name,300,150);
 let rs=9;g.font=rs+'px "Press Start 2P", monospace';while(rs>6&&g.measureText(r.role.toUpperCase()).width>IW-320){rs--;g.font=rs+'px "Press Start 2P", monospace';}g.fillStyle='#050a1c';g.fillText(r.role.toUpperCase(),302,176);g.restore();
 if(k<.1){g.fillStyle='rgba(255,255,255,'+(1-k*10)*.6+')';g.fillRect(0,0,IW,IH);}}
/* ---------- scene 8: the stand (72.4-81) ---------- */
function sceneStand(t){const g=ictx,lt=t-72.4;ibg('environment',200+Math.max(0,lt-6.6)*120,.1,'rgba(255,190,90,.08)');
 // the Phage fades into the dark on the right
 if(lt>4.6){const a=1-seg(lt,6.6,8.6);g.save();g.globalAlpha=a*.85;g.shadowColor='#c23cff';g.shadowBlur=16;ispr('phage',0,560+seg(lt,4.6,8.6)*40,IFLOOR-20,1.8-seg(lt,6.6,8.6)*.6,1,{tint:'#2a0f3a'});g.restore();}
 ifloor('#9effc4',Math.max(0,lt-6.6)*240);
 const charge=lt>6.6;
 RANGERS.forEach((r,i)=>{const row=i%2,x=40+i*38+(charge?(lt-6.6)*260:0)+(row?14:0),y=IFLOOR-(row?14:0);if(x>IW+60)return;
  const f=charge?[1,2,3,2][Math.floor(lt*12+i)%4]:(r.id==='crispr'?(lt<1.4?11:0):0);ishadow(x,18,y);ispr(r.id,f,x,y,1.1,1);});
 if(lt<.2){g.fillStyle='rgba(255,255,255,'+(1-lt*5)+')';g.fillRect(0,0,IW,IH);}}
/* ---------- scene 9: title (81-86) ---------- */
function sceneTitle(t){const g=ictx,lt=t-81;ibg('environment',lt*14,.6);
 const s=lt<.35?lerp(2.6,1,ease(lt/.35)):1;g.save();g.translate(IW/2,110);g.scale(s,s);g.translate(-IW/2,-110);g.drawImage(logoLayer(t),0,10);g.restore();
 if(lt<.35&&!introSfxDone.has('titleshake')){}
 if(lt>=.35&&!introSfxDone.has('titleshake')){introSfxDone.add('titleshake');introShake=12;introFlash=.5;introFlashColor='#fff';}
 if(lt>1.2&&Math.floor(lt*2.5)%2){g.font='14px "Press Start 2P", monospace';g.textAlign='center';g.fillStyle='#ffd35e';g.fillText('CHOOSE YOUR RANGER',IW/2,280);}}

const ISCENES=[[0,15,sceneColony],[15,23,sceneCity],[23,32,sceneBreach],[32,44,sceneHijack],[44,58,sceneValiant],[58,64,sceneAlarm],[64,72.4,sceneRoll],[72.4,81,sceneStand],[81,INTRO_LEN,sceneTitle]];
/* where each Ranger's fist is in a frame, found once from the sprite itself */
const introHands={};
function introHand(id,frame){const k=id+frame;if(introHands[k])return introHands[k];if(typeof SPRITE_META!=='undefined'&&SPRITE_META.hand[k])return introHands[k]=SPRITE_META.hand[k];const art=atlases[id]?.[frame];if(!art)return [10,-50];
 const d=art.getContext?.('2d')?.getImageData?.(0,0,128,112)?.data;if(!d||!d.length)return introHands[k]=[10,-50];let best=[10,-50],bx=-1;for(let y=30;y<75;y++)for(let x=127;x>=0;x--){if(d[(y*128+x)*4+3]>60){if(x>bx){bx=x;best=[x-64,y-102];}break;}}return introHands[k]=best;}

function introTop(id,frame){const k='top'+id+frame;if(introHands[k])return introHands[k];if(typeof SPRITE_META!=='undefined'&&SPRITE_META.top[id+frame])return introHands[k]=SPRITE_META.top[id+frame];const art=atlases[id]?.[frame];
 const d=art?.getContext?.('2d')?.getImageData?.(0,0,128,112)?.data;if(!d||!d.length)return introHands[k]=[-10,-98];
 for(let y=0;y<112;y++)for(let x=0;x<128;x++)if(d[(y*128+x)*4+3]>60)return introHands[k]=[x-64,y-102+4];return introHands[k]=[-10,-98];}
function drawIntro(dt){if(!ictx)return;introClock+=dt;const t=introClock;introCues(t);
 if(t>=INTRO_LEN){endIntro();return;}
 const g=ictx;g.save();if(introShake>0){g.translate((Math.random()-.5)*introShake,(Math.random()-.5)*introShake);introShake=Math.max(0,introShake-dt*30);}
 const sc=ISCENES.find(s=>t>=s[0]&&t<s[1]);sc?.[2](t);
 // particles
 introParts=introParts.filter(p=>(p.life-=dt)>0);for(const p of introParts){p.vy+=p.grav*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;g.globalAlpha=clamp01(p.life/p.max);g.fillStyle=p.color;g.fillRect(p.x,p.y,p.size,p.size);}g.globalAlpha=1;
 g.restore();
 // fade between scenes
 for(const [a,b] of ISCENES){const near=Math.min(Math.abs(t-a),Math.abs(t-b));if(near<.25&&a!==44){g.fillStyle='rgba(0,0,0,'+(1-near/.25)+')';g.fillRect(0,0,IW,IH);}}
 if(introFlash>0){g.globalAlpha=Math.min(1,introFlash*2);g.fillStyle=introFlashColor;g.fillRect(0,0,IW,IH);g.globalAlpha=1;introFlash-=dt;}
 // cinematic bars and captions
 g.fillStyle='#000';g.fillRect(0,0,IW,14);g.fillRect(0,IH-8,IW,8);introCaption(t);
 g.fillStyle='#0000001c';for(let y=0;y<IH;y+=3)g.fillRect(0,y,IW,1);}

function startIntro(){$('title').hidden=true;$('missionSelect').hidden=true;$('intro').hidden=false;$('introGate').hidden=true;$('skipIntro').hidden=false;
 introClock=0;introShake=0;introFlash=0;introParts=[];introSfxDone=new Set();mode='intro';try{localStorage.setItem('cell-rescue-intro-seen','1');}catch(e){}$('skipIntro').focus?.();}
function endIntro(){introDroneStop();$('intro').hidden=true;mode='title';showTitle();}
function showIntroGate(){$('title').hidden=true;$('missionSelect').hidden=true;$('intro').hidden=false;$('introGate').hidden=false;$('skipIntro').hidden=true;mode='introGate';
 // a still from the intro behind the buttons
 if(ictx){introClock=26;sceneBreach(26.6);ictx.fillStyle='#000a';ictx.fillRect(0,0,IW,IH);}}
function introSeen(){try{return localStorage.getItem('cell-rescue-intro-seen')==='1';}catch(e){return true;}}

