/* ---------- Zone styles: every Ranger gets one platforming, one combat and one puzzle zone ---------- */
const ZONE_STYLES = {
 atp:['platform','puzzle','combat'], ribosome:['combat','puzzle','platform'], rougher:['combat','puzzle','platform'],
 golgi:['platform','puzzle','combat'], cytoplasm:['combat','puzzle','platform'], membrane:['combat','platform','puzzle'],
 mito:['combat','platform','puzzle'], nucleus:['platform','combat','puzzle'], smoother:['platform','combat','puzzle'],
 lysosome:['combat','puzzle','platform'], dna:['puzzle','combat','platform'], rna:['puzzle','platform','combat'],
 mitosis:['platform','puzzle','combat'], crispr:['puzzle','platform','combat']
};
const STYLE_LABEL={platform:'PLATFORM ZONE',combat:'COMBAT ZONE',puzzle:'PUZZLE ZONE'};
function seeded(seed){let s=(seed*2654435761)>>>0;return ()=>((s=(s*1664525+1013904223)>>>0)/4294967296);}

function newZone(style){return {style,gaps:[],platforms:[],movers:[],hazards:[],walls:[],cells:[],spawns:[],arenas:[],rooms:[],items:[],lock:null};}

/* Platform zone: stairs, ferries over pits, hazard pools, lifts and pit runs, in a shuffled order. */
function buildPlatform(index,route){
 const R=seeded(route*31+index*7+3),w=newZone('platform');
 const kinds=['stairs','ferry','hazard','lift','pits'];
 for(let i=kinds.length-1;i>0;i--){const j=Math.floor(R()*(i+1));[kinds[i],kinds[j]]=[kinds[j],kinds[i]];}
 // capsules sit on the hardest-to-reach spots of the stairs, hazard pool and lift sections
 let x=240;
 for(const kind of kinds){
  w.spawns.push([x+20,Math.floor(R()*3)]);x+=150+Math.round(R()*40);
  if(kind==='stairs'){const d=Math.round(R()*8);w.platforms.push([x,90,252-d],[x+112,90,212-d],[x+226,100,170-d]);w.cells.push(cell(x+276,170-d-28));x+=380;}
  if(kind==='ferry'){const gw=210+Math.round(R()*40);w.gaps.push([x,x+gw]);w.movers.push({kind:'ferry',x0:x+12,x1:x+gw-92,w:80,y:268,speed:58+Math.round(R()*12),t:R()*6});x+=gw;}
  if(kind==='hazard'){const hw=290;w.hazards.push([x,x+hw]);w.platforms.push([x+12,70,250],[x+110,70,234],[x+208,70,250]);w.cells.push(cell(x+145,234-28));x+=hw+20;}
  if(kind==='lift'){w.movers.push({kind:'lift',x:x,w:70,y0:292,y1:150,speed:52,t:0});w.platforms.push([x+76,170,150]);w.cells.push(cell(x+190,150-28));x+=290;}
  if(kind==='pits'){const a=80+Math.round(R()*8),b=86+Math.round(R()*8);w.gaps.push([x,x+a],[x+a+70,x+a+70+b]);x+=a+70+b;}
 }
 w.length=x+420;return w;
}
const cell=(x,y,hidden=false)=>({x:Math.round(x),y:Math.round(y),taken:false,hidden});

/* Combat zone: three lockdown arenas, each with escalating waves. Clearing one drops a molecule. */
function buildCombat(index,route){
 const R=seeded(route*17+index*11+5),w=newZone('combat');
 // story missions can ask for ONE longer lockdown instead of three (COMBAT[id].oneArena = its wave sizes)
 const one=typeof EMBED!=='undefined'&&EMBED&&typeof COMBAT!=='undefined'&&COMBAT[ranger.id]&&COMBAT[ranger.id].oneArena;
 if(one){const a=260,b=a+560;w.platforms.push([a+110,100,236],[a+340,100,228]);
  w.arenas.push({a,b,waves:one.map(n=>Array.from({length:n},()=>Math.floor(R()*3))),wave:-1,state:'idle',delay:0,elite:false});
  for(let k=0;k<3;k++)w.cells.push(cell((a+b)/2-70+k*70,FLOOR-40,true));   // all three capsules appear when it is cleared
  w.length=b+420;if(!shooterSetup(w))setupCombatMode(w);return w;}
 const sizes=[[2,3],[3,3],[3,4]];
 [260,980,1700].forEach((a,i)=>{
  const b=a+560,lift=Math.round(R()*16);
  w.platforms.push([a+100+Math.round(R()*30),100,240-lift],[a+330+Math.round(R()*30),100,240-(16-lift)]);
  w.arenas.push({a,b,waves:sizes[i].map(n=>Array.from({length:n},()=>Math.floor(R()*3))),wave:-1,state:'idle',delay:0,elite:i===2});
  w.cells.push(cell((a+b)/2,FLOOR-40,true));
 });
 w.length=1700+560+420;if(!shooterSetup(w))setupCombatMode(w);return w;
}

/* Puzzle zone: three rooms, each sealed by a biology lock. */
function buildPuzzle(index,route,id){
 const w=newZone('puzzle'),kind=PUZZLE_KIND[id];
 [300,950,1600].forEach((a,r)=>{
  const room={a,b:a+520,r,kind:Array.isArray(kind)?kind[r]:kind,solved:false,mistakes:0,count:0,flash:0,pos:0,meter:0};
  w.walls.push(room.wall={x:room.b,open:false,top:-999});
  w.spawns.push([a-110,r%3]);
  w.cells.push(cell(room.b-40,FLOOR-40,true));
  setupRoom(w,room,id);w.rooms.push(room);
 });
 w.length=1600+520+420;return w;
}

function buildZone(index,route){
 const style=ZONE_STYLES[ranger.id][index];
 const w=style==='platform'?buildPlatform(index,route):style==='combat'?buildCombat(index,route):buildPuzzle(index,route,ranger.id);
 return w;
}

/* ---------- Puzzle content ---------- */
/* each Ranger's three puzzle rooms; a list gives each room its own kind */
const PUZZLE_KIND={ribosome:'sequence',dna:'sequence',rna:'sequence',crispr:'sequence',mitosis:['sequence','carry','sequence'],
 atp:'carry',rougher:'carry',golgi:'carry',cytoplasm:'carry',membrane:'carry',nucleus:'carry',
 mito:['carry','carry','meter'],lysosome:['meter','carry','carry'],smoother:['carry','carry','meter']};
const PAIR={A:'T',T:'A',G:'C',C:'G'},RNA_PAIR={A:'U',T:'A',G:'C',C:'G'},CODON_TRNA={AUG:'UAC',GGC:'CCG',UUU:'AAA',UAA:'STOP'},CODON_AA={AUG:'Met',GGC:'Gly',UUU:'Phe'};
const PHASES=['prophase','metaphase','anaphase','telophase'];
function sequenceConfig(id,r){
 if(id==='dna'&&r>0)return proofConfig(r);if(id==='rna'&&r>0)return spliceConfig(r);
 if(id==='dna'){const t=['TACG','GATTC','CGTAAG'][r];return {template:t,title:'BASE-PAIR BRIDGE',prompt:'Template  '+t.split('').join(' '),answer:t.split('').map(b=>PAIR[b]),options:['A','T','G','C','U'],line:'Build the matching DNA strand',hint:'A pairs with T, and G pairs with C. U belongs to RNA, not DNA.'};}
 if(id==='rna'){const t=['TACG','GCATT','TACGTA'][r];return {template:t,rna:true,title:'TRANSCRIPTION GATE',prompt:'DNA template  '+t.split('').join(' '),answer:t.split('').map(b=>RNA_PAIR[b]),options:['A','U','G','C','T'],line:'Build the mRNA copy',hint:'RNA pairs U with A and has no T. G pairs with C.'};}
 if(id==='ribosome'){const c=[['AUG','GGC'],['AUG','UUU','GGC'],['AUG','GGC','UUU','UAA']][r];return {title:'TRANSLATION BAY',prompt:'mRNA  '+c.join(' '),answer:c.map(x=>CODON_TRNA[x]),options:['UAC','CCG','AAA','STOP','AUG','CAU','GGC'],line:'Send the tRNA that pairs with each codon',hint:'The tRNA anticodon pairs with the codon (A–U, G–C) — it is not a copy of the codon. A stop codon gets the release factor.',codons:c};}
 if(id==='mitosis'){const a=[['metaphase'],['prophase','metaphase','anaphase'],PHASES.slice()][r];return {title:'SPINDLE CONTROL',prompt:r===0?'Find metaphase':'Put the stages in order',answer:a,options:PHASES.slice(),line:r===0?'Hit the cell in metaphase':'Hit the stages in the order they happen',hint:'Prophase → metaphase → anaphase → telophase. Metaphase lines chromosomes up in the middle.',pictures:true};}
 if(id==='crispr'){const guides=[['AUGCCA'],['GCAUUC','CCGAUG'],['UAGCGA','AACGUC']][r];
  const target=g=>g.split('').map(b=>({A:'T',U:'A',G:'C',C:'G'})[b]).join('');
  return {title:'TARGET CHECKPOINT',prompt:'Guide RNA  '+guides.join('  then  '),answer:guides.map((g,i)=>target(g)+'|'+['AGG','TGG','CGG','GGG'][(r+i)%4]),options:null,guides,line:'Pairs with the guide AND sits beside a PAM (N G G)',hint:'The DNA must pair with the guide (A–T, U–A, G–C, C–G) and sit right beside a PAM: any base, then G G. Every base must pair — one mismatch and Cas9 will not cut.'};}
}
/* DNA proofreading: one or two bases in a new strand don't pair. Find them and fix them. */
function proofConfig(r){const tmpl=['TACGGA','GATTCGCA'][r-1],bad=[[[3,'T']],[[1,'G'],[6,'A']]][r-1];
 const pairs=tmpl.split('').map((b,i)=>{const w=bad.find(x=>x[0]===i);return {top:b,bot:w?w[1]:PAIR[b],fix:PAIR[b],bad:!!w};});
 const values=pairs.map((q,i)=>i+':'+q.top+q.bot);
 return {title:'PROOFREADING',proof:pairs,fixed:true,anyOrder:true,values,answer:values.filter((v,i)=>pairs[i].bad),
  okSay:v=>{const q=pairs[+v.split(':')[0]];return 'Fixed: '+q.top+' now pairs with '+q.fix;},
  line:'DNA polymerase proofreads. Hit the pair that breaks the rule.',hint:'A pairs with T, and G pairs with C. Every other pair is a mistake.'};}
/* RNA splicing: cut the introns (they start with GU and end with AG) out of the pre-mRNA. */
function spliceConfig(r){const segs=[[['AUGGCC',0],['GUACAG',1],['GUCCUA',0]],[['AUGCAG',0],['GUUCAG',1],['CCAGUA',0],['GUGAAG',1],['GCUUAA',0]]][r-1];
 const values=segs.map(([q],i)=>i+':'+q);
 return {title:'SPLICING STATION',splice:segs.map(([seq,intron])=>({seq,intron:!!intron})),fixed:true,anyOrder:true,cutAway:true,values,answer:values.filter((v,i)=>segs[i][1]),
  okSay:()=>'Intron cut out — the exons are joined',line:'Cut out the introns: they start with G U and end with A G.',hint:'An intron starts with G U and ends with A G. Exons are kept: they EXit the nucleus and are EXpressed.'};}
/* CRISPR choices: the right target beside a PAM, the right target with no PAM, a one-base mismatch, and a copy of the guide */
function crisprOptions(cfg,step){
 const [right,pam]=cfg.answer[step].split('|'),g=cfg.guides[step],swap={A:'G',G:'A',C:'T',T:'C'},noPam=['ATC','GAT','TCA','CTA'][step%4];
 const copy=g.replace(/U/g,'T');                                  // copies the guide instead of pairing with it
 const k=1+((step*3+right.length)%(right.length-2)),mismatch=right.slice(0,k)+swap[right[k]]+right.slice(k+1); // one base wrong
 return [...new Set([right+'|'+pam,right+'|'+noPam,mismatch+'|'+pam,copy+'|'+pam])];
}
const CARRY={
 atp:r=>({title:'PUMP POWER',line:'Charge ADP into ATP, then spend it at the pump',goal:r+1,
  items:[['adp',90]],machines:[{id:'charger',label:'PHOSPHATE CHARGER',icon:'phosphate',x:230,accept:{adp:{give:'atp',say:'ADP + phosphate → ATP'}},reject:'The charger adds a phosphate to ADP.'},
   {id:'pump',label:'ION PUMP',icon:'ions',x:420,accept:{atp:{count:true,drop:'adp',say:'ATP → ADP + phosphate: the pump runs!'}},reject:'The pump only runs on charged ATP.'}],
  hint:'ATP powers the pump and becomes ADP. Recharge the ADP and use it again.'}),
 rougher:r=>{const sets=[[['ribosomeSig',60]],[['ribosomeSig',40],['ribosomeFree',112]],[['ribosomeSig',40],['ribosomeFree',112],['ribosomeSig',184]]][r];
  const sig=sets.filter(x=>x[0]==='ribosomeSig').length,free=sets.length-sig;
  return {title:'DOCKING BAY',line:'Ribosomes with a signal sequence dock on the ER. The rest stay in the cytosol.',goal:sets.length,items:sets,
  labels:{ribosomeSig:'Ribosome + signal',ribosomeFree:'Ribosome, no signal',vesicleOrange:'ER vesicle'},
  machines:[{id:'dock',label:'ER DOCK',icon:'ribosomeSig',x:250,accept:{ribosomeSig:{give:'vesicleOrange',say:'Signal docks it: the protein threads into the ER, folds, and buds off in a vesicle'}},reject:'No signal sequence, so it can’t dock. This protein is made in the cytosol.'},
   {id:'cyto',label:'CYTOSOL',icon:'ribosomeFree',x:350,need:free,accept:{ribosomeFree:{count:true,consume:true,say:'No signal: this protein is built and used in the cytosol'}},reject:'Ribosomes with a signal sequence go to the ER dock.'},
   {id:'golgi',label:'TO GOLGI',icon:'vesicleGold',x:450,need:sig,accept:{vesicleOrange:{count:true,consume:true,say:'Vesicle shipped to the Golgi'}},reject:'Only ER vesicles go to the Golgi. Dock the ribosome first.'}],
  hint:'Signal sequence → ER dock → vesicle → Golgi. No signal → it stays in the cytosol.'};},
 golgi:r=>{const all=[['digest','Digestive enzymes'],['membraneProtein','Membrane protein'],['vesicleGold','Hormone to secrete']];const items=all.slice(0,r+1);
  return {title:'SORTING CISTERNAE',line:'Send each cargo to the right address',goal:items.length,items:items.map(([k],i)=>[k,40+i*72]),labels:Object.fromEntries(all),
  machines:[{id:'lyso',label:'TO LYSOSOME',icon:'digest',x:250,accept:{digest:{count:true,consume:true,say:'Enzymes delivered to the lysosome'}},reject:'Lysosomes take digestive enzymes.'},
   {id:'mem',label:'TO MEMBRANE',icon:'membraneProtein',x:350,accept:{membraneProtein:{count:true,consume:true,say:'Protein built into the membrane'}},reject:'The membrane takes membrane proteins.'},
   {id:'out',label:'OUT OF CELL',icon:'vesicleGold',x:450,accept:{vesicleGold:{count:true,consume:true,say:'Hormone secreted'}},reject:'Only secreted cargo leaves the cell.'}],
  hint:'Digestive enzymes → lysosome. Membrane proteins → membrane. Hormones → out of the cell.'};},
 cytoplasm:r=>[
  {title:'REACTION SOUP',line:'Reactions happen right here in the cytosol. Bring each molecule to its reaction.',goal:3,drift:true,decor:'soup',
   items:[['glucose',60],['aminoAcid',150],['glucose',240]],labels:{glucose:'Glucose',aminoAcid:'Amino acids'},
   machines:[{id:'gly',label:'GLYCOLYSIS',icon:'enzyme',x:340,need:2,accept:{glucose:{count:true,consume:true,say:'Glucose → 2 pyruvate + 2 ATP, made right here in the cytosol'}},reject:'Glycolysis enzymes split glucose.'},
    {id:'ribo',label:'FREE RIBOSOME',icon:'aminoAcid',x:450,need:1,accept:{aminoAcid:{count:true,consume:true,say:'Amino acids linked into a protein, also in the cytosol'}},reject:'Free ribosomes link amino acids into proteins.'}],
   hint:'The cytosol is where many reactions happen: glycolysis splits glucose, and free ribosomes build proteins.'},
  {title:'SCAFFOLD REPAIR',line:'The cytoskeleton holds organelles in place. Rebuild the broken fibers.',goal:3,decor:'scaffold',
   dispensers:[{x:70,item:'tubulin',label:'TUBULIN'}],
   machines:['mito','golgi','er'].map((o,i)=>({id:'fib'+i,label:'BROKEN FIBER',icon:'tubulin',x:210+i*120,need:1,organelle:o,
    accept:{tubulin:{count:true,consume:true,say:'Microtubule rebuilt: the '+{mito:'mitochondrion',golgi:'Golgi',er:'ER'}[o]+' is anchored again'}},reject:'Fibers are rebuilt from tubulin.'})),
   hint:'Microtubules are built from tubulin. They anchor organelles and give the cell its shape.'},
  {title:'MOTOR HIGHWAY',line:'A motor protein walks a vesicle along a microtubule. Fix the track ahead of it.',goal:2,decor:'highway',motor:{start:16,speed:28},
   dispensers:[{x:110,item:'tubulin',label:'TUBULIN'}],
   machines:[250,400].map((x,i)=>({id:'t'+i,label:'TRACK BREAK',icon:'tubulin',x,need:1,track:true,accept:{tubulin:{count:true,consume:true,say:'Track repaired: the motor protein keeps walking'}},reject:'The track is rebuilt from tubulin.'})),
   hint:'Motor proteins walk along microtubules, carrying vesicles to where they are needed.'}][r],
 mito:r=>[
  {title:'FUEL THE CHAIN',line:'Break pyruvate down in the matrix, then hand its electrons to the transport chain.',goal:2,
   dispensers:[{x:70,item:'pyruvate',label:'PYRUVATE IN'}],labels:{nadh:'NADH'},
   machines:[{id:'krebs',label:'KREBS CYCLE',icon:'pyruvate',x:240,accept:{pyruvate:{give:'nadh',say:'Pyruvate broken down: CO₂ released, electrons loaded onto NADH'}},reject:'The Krebs cycle takes pyruvate.'},
    {id:'etc',label:'TRANSPORT CHAIN',icon:'nadh',x:420,need:2,accept:{nadh:{count:true,say:'NADH hands over electrons: the chain pumps H⁺ ions'}},reject:'The chain takes electrons from NADH. Break pyruvate down first.'}],
   hint:'Pyruvate → Krebs cycle → NADH → electron transport chain.'},
  {title:'LAST STOP: OXYGEN',line:'Electrons need somewhere to go at the end of the chain.',goal:2,
   items:[['nadh',40],['nadh',112]],labels:{nadh:'NADH',o2:'Oxygen (O₂)'},dispensers:[{x:200,item:'o2',label:'O₂ FROM BLOOD'}],
   machines:[{id:'etc',label:'TRANSPORT CHAIN',icon:'nadh',x:330,need:2,accept:{nadh:{count:true,consume:true,after:'o2',wait:'Jammed! With no oxygen at the end, electrons have nowhere to go and the chain stops.',say:'Electrons flow down the chain to O₂, which becomes water. H⁺ pumped!'}},reject:'The chain takes NADH.'},
    {id:'o2',label:'OXYGEN SITE',icon:'o2',x:450,accept:{o2:{say:'O₂ in place: it will take the electrons and become water'}},reject:'This site holds oxygen, the final electron acceptor.'}],
   hint:'Oxygen is the final electron acceptor. Without O₂ the chain stops.'}][r],
 lysosome:r=>{const sets=r===1?[['oldProtein',40],['oldProtein',112]]:[['oldProtein',40],['oldMembrane',100],['oldDNA',160]];
  const made={oldProtein:'aminoAcid',oldMembrane:'fattyAcid',oldDNA:'nucleotide'};
  const dest=[['ribo','RIBOSOME','aminoAcid','Amino acids reused to build new proteins'],['ser','SMOOTH ER','fattyAcid','Fatty acids reused to build new lipids'],['nuc','NUCLEUS','nucleotide','Nucleotides reused to build new DNA and RNA']].slice(0,r===1?1:3);
  return {title:r===1?'DIGEST AND RECYCLE':'RECYCLING CENTER',line:'Digest worn-out parts into building blocks, then send each block where it gets reused.',goal:sets.length,items:sets,
  labels:{oldProtein:'Worn-out protein',oldMembrane:'Old membrane',oldDNA:'Broken DNA',aminoAcid:'Amino acids',fattyAcid:'Fatty acids',nucleotide:'Nucleotides'},
  machines:[{id:'vat',label:'ENZYME VAT',icon:'digest',x:220,accept:{oldProtein:{give:'aminoAcid',say:'Protein digested into amino acids'},oldMembrane:{give:'fattyAcid',say:'Membrane lipids digested into fatty acids'},oldDNA:{give:'nucleotide',say:'DNA digested into nucleotides'}},reject:'That is already a building block. Send it on to be reused.'},
   ...dest.map(([id,label,key,say],i)=>({id,label,icon:key,x:r===1?400:305+i*88,need:sets.filter(x=>made[x[0]]===key).length,accept:{[key]:{count:true,consume:true,say}},reject:'Digest it in the vat first, then send each building block where it is reused.'}))],
  hint:'Proteins → amino acids → ribosome. Lipids → fatty acids → smooth ER. DNA → nucleotides → nucleus.'};},
 smoother:r=>[
  {title:'LIPID WORKSHOP',line:'Build phospholipids from fatty acids, then patch the torn membrane.',goal:2,dispensers:[{x:70,item:'fattyAcid',label:'FATTY ACIDS'}],labels:{phospholipid:'Phospholipid'},
   machines:[{id:'lip',label:'LIPID ENZYMES',icon:'enzyme',x:240,accept:{fattyAcid:{give:'phospholipid',say:'Fatty acids built into a phospholipid'}},reject:'Lipid enzymes build with fatty acids.'},
    {id:'tear',label:'MEMBRANE TEAR',icon:'phospholipid',x:420,need:2,accept:{phospholipid:{count:true,consume:true,say:'Phospholipid patched into the membrane'}},reject:'Raw fatty acids can’t patch a membrane. Build a phospholipid first.'}],
   hint:'The smooth ER builds lipids, like the phospholipids that make up membranes.'},
  {title:'DETOX STATION',line:'Make the toxins water-soluble so they can be flushed out.',goal:2,items:[['toxin',40],['toxin',112]],labels:{toxin:'Toxin',cleanToxin:'Water-soluble waste'},
   machines:[{id:'detox',label:'DETOX ENZYMES',icon:'enzyme',x:260,accept:{toxin:{give:'cleanToxin',say:'Enzymes changed the toxin so it dissolves in water'}},reject:'Detox enzymes take raw toxins.'},
    {id:'flush',label:'FLUSH OUT',icon:'cleanToxin',x:430,need:2,accept:{cleanToxin:{count:true,consume:true,say:'Waste flushed out of the cell'}},reject:'It won’t dissolve in water yet. Run it through the detox enzymes first.'}],
   hint:'Smooth ER enzymes (liver cells have lots) change toxins so they dissolve in water and can be flushed away.'}][r],
 mitosis:r=>({title:'METAPHASE PLATE',line:'Line the duplicated chromosomes up across the middle of the cell.',goal:3,items:[['chromosome',40],['chromosome',100],['chromosome',160]],labels:{chromosome:'Chromosome'},
  machines:[{id:'pole',label:'SPINDLE POLE',icon:'kinetochore',x:250,accept:{},reject:'Not yet. In metaphase the chromosomes line up in the middle first.'},
   {id:'plate',label:'METAPHASE PLATE',icon:'chromosome',x:380,need:3,accept:{chromosome:{count:true,consume:true,say:'Chromosome lined up on the metaphase plate'}},reject:''}],
  hint:'In metaphase the chromosomes line up across the middle, held by spindle fibers from both poles.'}),
 membrane:r=>{const all=[['o2','Oxygen (O₂)'],['glucose','Glucose'],['ions','Na⁺ ions']];const items=all.slice(0,r+1);
  return {title:'PUMP CONTROL',line:'Move each molecule across the right way',goal:items.length,items:items.map(([k],i)=>[k,40+i*72]),labels:Object.fromEntries(all),
  machines:[{id:'bilayer',label:'THROUGH BILAYER',icon:'phospholipid',x:250,accept:{o2:{count:true,consume:true,say:'Small O₂ slips straight through the bilayer'}},reject:'Only small, uncharged molecules pass straight through.'},
   {id:'channel',label:'CARRIER PROTEIN',icon:'glucose',x:350,accept:{glucose:{count:true,consume:true,say:'Glucose crosses through a carrier protein'}},reject:'Carrier proteins move glucose down its gradient.'},
   {id:'pump',label:'ATP PUMP',icon:'atp',x:450,accept:{ions:{count:true,consume:true,say:'The pump spends ATP to move Na⁺ uphill'}},reject:'Pumps move ions against their gradient.'}],
  hint:'O₂ crosses the bilayer, glucose needs a carrier, and Na⁺ is pumped using ATP.'};},
 nucleus:r=>{const all=[['mrna','mRNA'],['dnaHelix','Chromosomal DNA'],['histone','Histones']];const items=all.slice(0,r+1);
  return {title:'PORE CHECKPOINT',line:'Only the right cargo leaves through the pore',goal:items.length,items:items.map(([k],i)=>[k,40+i*72]),labels:Object.fromEntries(all),
  machines:[{id:'pore',label:'NUCLEAR PORE',icon:'mrna',x:300,accept:{mrna:{count:true,consume:true,say:'mRNA exported to the ribosomes'}},reject:'DNA and histones stay inside the nucleus.'},
   {id:'chromatin',label:'CHROMATIN STORE',icon:'histone',x:440,accept:{dnaHelix:{count:true,consume:true,say:'DNA stays safe in the nucleus'},histone:{count:true,consume:true,say:'Histones pack the DNA'}},reject:'mRNA must leave the nucleus to be read.'}],
  hint:'mRNA leaves through nuclear pores. DNA and its histones stay inside.'};}
};
const METER={
 mito:r=>({variant:'gate',title:'ATP TURBINE',line:'Pump H⁺ with the transport chain. A full gradient spins ATP synthase open.',label:'H⁺ GRADIENT',gain:24,leak:[6,7,8][r],cool:1,threshold:[50,60,68][r],pumps:r<2?[70,150]:[70,150,230],high:r===2?[230]:[],
  pumpLabel:'ETC PUMP',hint:'Hit the transport-chain pumps quickly. While H⁺ is high, ATP synthase spins and the door opens.'}),
 lysosome:r=>({variant:'dissolve',title:'ACID CHAMBER',line:'Run the proton pumps until the pH drops to 5. Acid lets the enzymes digest the blockage.',label:'pH',gain:20,leak:[4,5,6][r],cool:1.1,threshold:100,pumps:r===0?[70,170]:[70,170,270],high:r===2?[170]:[],
  pumpLabel:'H⁺ PUMP',hint:'Use every pump in turn. Lysosome enzymes only work in acid (about pH 5).'}),
 smoother:r=>({variant:'lift',title:'CALCIUM LIFT',line:'Release Ca²⁺ from the smooth ER. The muscle fiber contracts and hauls the lift up.',label:'Ca²⁺ LEVEL',gain:28,leak:[9,11,13][r],cool:.6,threshold:0,ledge:[160,140,120][r],pumps:[60],high:[],
  pumpLabel:'RELEASE Ca²⁺',hint:'Stand on the lift and hit the release switch fast. When calcium is pumped back, the muscle relaxes.'})
};
/* answers land in a random spot every time, so students read the choices instead of memorising a position */
function shuffled(list){const o=list.slice();for(let i=o.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[o[i],o[j]]=[o[j],o[i]];}return o;}
function reshuffle(room,avoid){const cfg=room.cfg,opts=cfg.options||crisprOptions(cfg,room.pos),want=cfg.answer[room.pos];
 for(let tries=0;tries<12;tries++){const vals=shuffled(opts);room.switches.forEach((sw,n)=>{sw.value=vals[n];sw.swap=.3;});if(room.switches[avoid]?.value!==want)break;}}
function setupRoom(w,room,id){
 const a=room.a;
 if(room.kind==='sequence'){
  room.cfg=sequenceConfig(id,room.r);
  room.switches=[];
  const cfg=room.cfg,opts=cfg.values||cfg.options||crisprOptions(cfg,0),fixed=cfg.fixed;
  const pic=cfg.pictures,span=fixed?Math.min(130,380/Math.max(1,opts.length-1)):pic?92:cfg.options?Math.min(72,380/(opts.length-1)):110;
  const sw=fixed?(cfg.splice?Math.min(84,span-8):Math.min(46,span-10)):pic?60:cfg.options?40:92;
  // fixed rooms (a strand to proofread, a gene to splice) keep their order; choice rooms are shuffled
  (fixed?opts:shuffled(opts)).forEach((v,n)=>room.switches.push({x:a+70+n*span,value:v,flash:0,good:0,swap:0,w:sw}));
 }
 if(room.kind==='carry'){
  room.cfg=CARRY[id](room.r);
  for(const [key,dx] of room.cfg.items||[])w.items.push({key,x:a+dx,y:FLOOR-14,room:room.r});
  room.machines=room.cfg.machines.map(m=>{const keys=Object.keys(m.accept).filter(k=>m.accept[k].count),fromItems=(room.cfg.items||[]).filter(([k])=>keys.includes(k)).length;
   const sorting=keys.some(k=>m.accept[k].consume);return {...m,x:a+m.x,flash:0,ok:0,bad:0,got:0,need:m.need??(sorting?fromItems:keys.length?room.cfg.goal:0)};});
  room.dispensers=(room.cfg.dispensers||[]).map(d=>({...d,x:a+d.x}));
  // cytosol rooms: loose molecules drift in the gel
  if(room.cfg.drift)w.items.forEach((it,i)=>{if(it.room===room.r)it.drift={home:it.x,ph:i*1.9};});
  // a motor protein that walks a vesicle along the track
  if(room.cfg.motor)room.motor={x:a+room.cfg.motor.start,speed:room.cfg.motor.speed,step:0};
 }
 if(room.kind==='meter'){
  room.cfg=METER[id](room.r);
  room.switches=room.cfg.pumps.map(dx=>({x:a+dx,cool:0,flash:0,high:room.cfg.high.includes(dx)}));
  for(const s of room.switches)if(s.high)w.platforms.push([s.x-45,90,236]);
  if(room.cfg.variant==='lift'){
   room.lift={kind:'muscle',x:room.b-190,w:70,y:FLOOR-6,base:FLOOR-6,top:room.cfg.ledge+4};
   w.movers.push(room.lift);
   room.wall.top=room.cfg.ledge+6; // the wall is a tall cliff: only the ledge on top gets past it
   w.platforms.push([room.b-100,130,room.cfg.ledge]);
   room.switches=[{lift:true,x:room.lift.x+35,cool:0,flash:0}]; // the release lever rides on the lift
  }
 }
}

/* ---------- Runtime ---------- */
function moverSurface(m){return m.kind==='ferry'||m.kind==='lift'||m.kind==='muscle';}
function updateLevel(dt){
 const w=world,p=player;
 for(const m of w.movers){
  const ox=m.x??0,oy=m.y;m.prevY=m.y;
  if(m.kind==='ferry'){m.t+=dt;const span=m.x1-m.x0,period=span/m.speed*2,ph=(m.t%period)/period;m.x=m.x0+(ph<.5?ph*2:2-ph*2)*span;}
  if(m.kind==='lift'){m.t+=dt;const span=m.y0-m.y1,period=span/m.speed*2+1.6,ph=m.t%period,move=span/m.speed;m.y=ph<.8?m.y0:ph<.8+move?m.y0-(ph-.8)*m.speed:ph<1.6+move?m.y1:m.y1+(ph-1.6-move)*m.speed;m.y=clamp(m.y,m.y1,m.y0);}
  if(m.kind==='muscle'){const room=w.rooms.find(r=>r.lift===m);const target=m.base-(m.base-m.top)*clamp(room.meter/100,0,1);m.y+=clamp(target-m.y,-140*dt,140*dt);}
  m.dx=(m.x??0)-ox;m.dy=m.y-oy;
 }
 // hazard pools hurt on contact
 if(p.ground&&p.y>=FLOOR-.5&&p.inv<=0&&p.dodge<=0&&w.hazards.some(([a,b])=>p.x>a+4&&p.x<b-4)){damagePlayer(1,p.x+p.face*20);if(mode==='play'){p.vy=-260;p.ground=false;burst(p.x,FLOOR-4,'#e08cff',8);}}
 w.hudClock=(w.hudClock||0)+dt;if(w.hudClock>.25){w.hudClock=0;updateHUD();}
 if(w.style==='combat')updateArenas(dt);
 if(w.style==='puzzle')for(const room of w.rooms)updateRoom(room,dt);
}
function surfacesAt(x){
 const list=world.platforms.filter(([a,wd])=>x>=a-6&&x<=a+wd+6).map(q=>({y:q[2],prev:q[2]}));
 for(const m of world.movers)if(moverSurface(m)&&x>=m.x-6&&x<=m.x+m.w+6)list.push({y:m.y,prev:m.prevY??m.y,mover:m});
 if(!world.gaps.some(([a,b])=>x>a&&x<b))list.push({y:FLOOR,prev:FLOOR});
 return list.sort((a,b)=>a.y-b.y);
}
function blockByWalls(oldX,x,y){
 for(const wl of world.walls){if(wl.open||y<wl.top)continue;
  if(oldX<=wl.x-14&&x>wl.x-14)x=wl.x-14;else if(oldX>=wl.x+14&&x<wl.x+14)x=wl.x+14;}
 if(world.lock){x=clamp(x,world.lock.a+16,world.lock.b-16);}
 return x;
}
function revealCell(i){const c=world.cells[i];if(c&&c.hidden){c.hidden=false;burst(c.x,c.y,'#9fffea',22);tone(880,.12,'triangle');}}
/* Combat arenas */
function updateArenas(dt){
 const p=player,m=combatMode();
 if(m&&m.tick)m.tick(dt);
 for(const [i,ar] of world.arenas.entries()){
  if(ar.state==='idle'&&p.x>ar.a+90&&p.x<ar.b-60){ar.state='fight';world.lock=ar;ar.delay=.6;toast(m?.custom?'LOCKDOWN':'LOCKDOWN — clear the wave');tone(220,.25,'sawtooth',.03);combatArenaStart(ar);}
  if(ar.state!=='fight')continue;
  combatArenaUpdate(ar,dt);if(ar.state!=='fight'||(m&&m.custom))continue;
  const alive=enemies.some(e=>e.arena===ar&&e.hp>0);
  if(!alive){ar.delay-=dt;if(ar.delay<=0){ar.wave=Math.min(ar.wave+1,ar.waves.length);
   if(ar.wave>=ar.waves.length){if(combatReady(ar))finishArena(ar,i);else if(!ar.waitTold){ar.waitTold=true;toast(m.waitMsg,4);}}
   else{ar.waves[ar.wave].forEach((type,n)=>{const e=makeEnemy(n%2?ar.b-50-n*18:ar.a+50+n*18,type);e.arena=ar;e.drop=-220-n*60;e.face=n%2?-1:1;if(ar.elite&&n===0){e.hp=e.max=e.max+6;e.elite=true;}enemies.push(e);combatSpawned(e,n,ar);});ar.delay=.9;if(ar.wave>0)toast('Wave '+(ar.wave+1)+' of '+ar.waves.length);}
  }}
 }
}
/* Puzzle rooms */
function updateRoom(room,dt){
 room.flash=Math.max(0,room.flash-dt);
 if(room.swapIn>0){room.swapIn-=dt;if(room.swapIn<=0)reshuffle(room,room.swapAvoid);}
 for(const s of room.switches||[]){s.recent=Math.max(0,(s.recent||0)-dt);s.flash=Math.max(0,s.flash-dt);s.good=Math.max(0,(s.good||0)-dt);s.swap=Math.max(0,(s.swap||0)-dt);if(s.cool!==undefined)s.cool=Math.max(0,s.cool-dt);}
 for(const m of room.machines||[]){m.flash=Math.max(0,m.flash-dt);m.ok=Math.max(0,(m.ok||0)-dt);m.bad=Math.max(0,(m.bad||0)-dt);}
 if(!room.entered&&player.x>room.a-20&&player.x<room.b){room.entered=true;toast(room.cfg.line+(room.kind==='carry'?'  (E picks up and uses)':room.kind==='sequence'?'  (punch the right switch)':''));}
 if(room.cfg.drift)for(const it of world.items)if(it.room===room.r&&it.drift){it.x=it.drift.home+Math.sin(clock*.6+it.drift.ph)*38;it.y=FLOOR-14-Math.abs(Math.sin(clock*.8+it.drift.ph))*26;}
 if(room.motor&&!room.solved){const mo=room.motor,gap=room.machines.filter(m=>m.track&&m.got<1).map(m=>m.x).sort((x,y)=>x-y).find(x=>x>mo.x),stop=gap!==undefined?gap-44:room.b-30;
  const was=mo.x;mo.x=Math.min(stop,mo.x+mo.speed*dt);mo.walking=mo.x>was;if(mo.walking)mo.step+=dt;mo.blocked=gap!==undefined&&mo.x>=stop-.5;
  if(mo.x>=room.b-31){burst(mo.x,FLOOR-110,'#ffd36b',18);solveRoom(room);}}
 if(room.kind==='meter'&&!room.solved){
  const c=room.cfg;if(c.variant==='dissolve'&&room.meter>=100){solveRoom(room);return;}room.meter=Math.max(0,room.meter-c.leak*dt);
  if(c.variant==='gate'){room.wall.open=room.meter>=c.threshold;if(player.x>room.b+16)solveRoom(room);}
  if(c.variant==='dissolve'&&room.meter>=100)solveRoom(room);
  if(c.variant==='lift'&&player.x>room.b+16)solveRoom(room);
 }
}
function solveRoom(room){
 if(room.solved)return;room.solved=true;room.wall.open=true;run.score+=Math.max(100,400-room.mistakes*60);
 revealCell(room.r);tone(523,.12,'triangle');setTimeout(()=>tone(784,.18,'triangle'),110);
 toast(room.cfg.title+' unlocked');stamp(room.a+260,'LOCK '+(room.r+1)+' OF 3 COMPLETE');burst(room.wall.x,FLOOR-60,ranger.color,26);shake=3;
}
function roomAt(x){return world.rooms?.find(r=>x>r.a-40&&x<r.b+10&&!r.solved);}
/* Melee and dive kicks also strike puzzle switches. Returns true if a switch was hit. */
function strikeSwitches(x,face,reach){
 const room=roomAt(player.x);if(!room||!room.switches)return false;
 const p=player;let best=null;
 for(const s of room.switches){
  if(s.cut)continue;
  const dx=s.x-p.x,sy=switchBase(room,s);
  if(dx*face<-14||Math.abs(dx)>reach||Math.abs(p.y-sy)>40||s.recent>0)continue;
  if(!best||Math.abs(dx)<Math.abs(best.x-p.x))best=s;
 }
 if(best){best.recent=.45;pressSwitch(room,best);return true;}
 return false;
}
function switchBase(room,s){return s.lift?room.lift.y:s.high?236:FLOOR;}
function pressSwitch(room,s){
 if(room.kind==='meter'){
  if(s.cool>0){toast(room.cfg.pumpLabel+' recharging — use another one');return;}
  s.cool=room.cfg.cool;s.flash=.45;room.meter=Math.min(100,room.meter+room.cfg.gain);tone(300+room.meter*4,.08,'square',.02);burst(s.x,switchBase(room,s)-30,'#9fe8ff',8);return;
 }
 if(room.swapIn>0)return;
 const cfg=room.cfg,want=cfg.answer[room.pos];
 if(cfg.anyOrder){if(s.done)return;
  if(cfg.answer.includes(s.value)){s.done=true;s.good=.9;s.flash=0;if(cfg.cutAway)s.cut=true;room.pos++;tone(520+room.pos*70,.1,'triangle');burst(s.x,FLOOR-34,'#9effc4',14);toast(cfg.okSay?cfg.okSay(s.value):'Correct');
   if(room.pos>=cfg.answer.length)solveRoom(room);}
  else{s.flash=.9;s.good=0;room.mistakes++;room.flash=.6;tone(110,.18,'sawtooth',.03);toast('Not quite — '+cfg.hint);}
  return;}
 if(s.value===want){
  s.good=room.pos+1>=cfg.answer.length?.9:.5;s.flash=0;room.pos++;tone(520+room.pos*70,.1,'triangle');burst(s.x,FLOOR-34,'#9effc4',10);
  if(room.pos>=cfg.answer.length)solveRoom(room);
  else{room.swapIn=.45;room.swapAvoid=room.switches.indexOf(s);}  // the choices scramble once the green check has shown
 }else{
  s.flash=.9;s.good=0;room.mistakes++;room.flash=.6;tone(110,.18,'sawtooth',.03);toast('Not quite — '+cfg.hint);
 }
}
/* Carrying: E picks up, delivers or drops. */
function carryInteract(){
 const p=player,room=roomAt(p.x);
 if(p.carry){
  const m=room?.machines?.find(m=>Math.abs(m.x-p.x)<42);
  if(m){
   const rule=m.accept[p.carry.key];
   if(rule&&rule.count&&m.need&&m.got>=m.need){m.flash=.3;tone(200,.08,'triangle');toast('That one is done — try another station');return true;}
   if(rule&&rule.after&&!room.machines.find(x=>x.id===rule.after)?.got){m.flash=.5;m.bad=.9;m.ok=0;room.mistakes++;tone(110,.18,'sawtooth',.03);toast(rule.wait);return true;}
   if(!rule){m.flash=.5;m.bad=.9;m.ok=0;room.mistakes++;tone(110,.18,'sawtooth',.03);toast('Rejected — '+m.reject);return true;}
   m.flash=.4;m.ok=.9;m.bad=0;tone(620,.1,'triangle');burst(m.x,FLOOR-50,'#9effc4',12);toast(rule.say);
   if(rule.give)p.carry={key:rule.give};else p.carry=null;
   if(rule.drop)world.items.push({key:rule.drop,x:m.x+30,y:FLOOR-14,room:room.r,bounce:.4});
   m.got=(m.got||0)+1;
   if(rule.count){room.count++;if(room.count>=room.cfg.goal&&!room.cfg.motor)solveRoom(room);}
   return true;
  }
  world.items.push({key:p.carry.key,x:p.x+p.face*16,y:FLOOR-14,room:room?room.r:-1});p.carry=null;tone(240,.06,'triangle');return true;
 }
 const item=world.items.find(it=>Math.abs(it.x-p.x)<30);
 if(item){world.items.splice(world.items.indexOf(item),1);p.carry={key:item.key};tone(500,.07,'triangle');toast('Carrying '+itemName(item.key,room)+' — press E at a machine');return true;}
 const d=room?.dispensers?.find(d=>Math.abs(d.x-p.x)<40);
 if(d){p.carry={key:d.item};tone(500,.07,'triangle');toast('Carrying '+itemName(d.item,room));return true;}
 return false;
}
const ITEM_NAMES={adp:'ADP',atp:'ATP',polypeptide:'a new protein chain',vesicleOrange:'a protein vesicle',glucose:'glucose',pyruvate:'pyruvate',tubulin:'tubulin',nadh:'NADH',o2:'oxygen (O₂)',
 aminoAcid:'amino acids',fattyAcid:'fatty acids',nucleotide:'nucleotides',phospholipid:'a phospholipid',cleanToxin:'water-soluble waste',chromosome:'a duplicated chromosome'};
function itemName(key,room){return room?.cfg?.labels?.[key]||ITEM_NAMES[key]||key;}
function puzzleObjective(){
 const room=world.rooms.find(r=>!r.solved);if(!room)return null;
 return 'Lock '+(room.r+1)+'/3';
}

/* ---------- Task feedback ----------
   Every task station reads at a glance: red background = still to do, green = done.
   Every press or delivery flashes the whole box green with a check (right) or red with a cross (wrong),
   and finishing a lock, an arena or a station puts a big banner on screen. */
const FB={ok:'#26b566',okDim:'#145c3a',okEdge:'#b9ffd8',bad:'#d23b57',badDim:'#5c1828',badEdge:'#ffc0cb',wait:'#7a1f33',waitEdge:'#ff7d93'};
function stamp(x,label,color='#9effc4'){(world.stamps||(world.stamps=[])).push({x,label,color,born:clock});}
function drawStamps(){
 for(const m of laterMarks)mark(...m);laterMarks=[];
 for(const st of world.stamps||[]){const age=clock-st.born;if(age>2.8)continue;const pop=Math.min(1,age/.18),fade=age>2.2?1-(age-2.2)/.6:1;
  ctx.save();ctx.font='16px "Press Start 2P", monospace';const w=ctx.measureText(st.label).width+60,x=Math.min(W-w/2-10,Math.max(w/2+10,st.x-camera));ctx.globalAlpha=Math.max(0,fade);ctx.translate(x,128);ctx.scale(.6+.4*pop,.6+.4*pop);
  rect('#04100a',-w/2-4,-26,w+8,44);rect(st.color,-w/2-2,-24,w+4,40);rect('#0a2a1c',-w/2+2,-20,w-4,32);ctx.textAlign='center';ctx.fillStyle='#000';ctx.fillText(st.label,14,6);ctx.fillStyle=st.color;ctx.fillText(st.label,12,4);mark(-w/2+16,-4,true,10);ctx.restore();}
 if(world.stamps)world.stamps=world.stamps.filter(st=>clock-st.born<=2.8);
}
/* a round ✓ or ✗ badge */
let laterMarks=[];function markLater(x,y,ok,r){laterMarks.push([x,y,ok,r]);}
function mark(x,y,ok,r=9){ctx.fillStyle='#04070e';ctx.beginPath();ctx.arc(x+1,y+1,r+1,0,7);ctx.fill();ctx.fillStyle=ok?FB.ok:FB.bad;ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();
 ctx.strokeStyle='#fff';ctx.lineWidth=Math.max(2,r/4);ctx.lineCap='round';ctx.beginPath();if(ok){ctx.moveTo(x-r*.45,y);ctx.lineTo(x-r*.1,y+r*.38);ctx.lineTo(x+r*.48,y-r*.38);}else{ctx.moveTo(x-r*.38,y-r*.38);ctx.lineTo(x+r*.38,y+r*.38);ctx.moveTo(x+r*.38,y-r*.38);ctx.lineTo(x-r*.38,y+r*.38);}ctx.stroke();ctx.lineCap='butt';}
/* ---------- Drawing ---------- */
function drawLevelBack(){
 const w=world;
 for(const [a,b] of w.hazards){if(b<camera||a>camera+W)continue;const x=a-camera;rect('#2b0f33',x,FLOOR-4,b-a,8);rect('#a43cd6',x,FLOOR-6,b-a,3);
  for(let i=0;i<(b-a)/14;i++){const bx=x+7+i*14,by=FLOOR-8-Math.abs(Math.sin(clock*3+i))*5;rect('#e08cff',bx,by,3,3);}
  if(Math.floor(clock*2)%2===0)text('⚠',x+(b-a)/2,FLOOR-14,10,'#ffb3f0','center');}
 for(const m of w.movers){if(m.x+m.w<camera||m.x>camera+W)continue;
  if(m.kind==='muscle'){const room=w.rooms.find(r=>r.lift===m),x=m.x-camera,topY=40;
   // a striated muscle fiber hangs from the ceiling and shortens as calcium rises
   const fiberBottom=topY+30+Math.max(0,(m.y-m.top))*.45;rect('#5a1830',x+m.w/2-9,topY,18,fiberBottom-topY);for(let yy=topY;yy<fiberBottom;yy+=5)rect('#ff8fa8',x+m.w/2-9,yy,18,2);
   ctx.strokeStyle='#d8e6ef';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(x+m.w/2,fiberBottom);ctx.lineTo(x+m.w/2,m.y);ctx.stroke();
   text('MUSCLE FIBER',x+m.w/2,topY-6,8,'#ffc0d0','center');}
  drawMoverPlatform(m);}
 if(w.style==='puzzle')for(const room of w.rooms)drawRoom(room);
 for(const ar of w.arenas)if(ar.state==='fight')for(const x of [ar.a,ar.b]){const sx=x-camera;for(let y=60;y<FLOOR;y+=6){rect(Math.floor(clock*12+y/6)%2?'#ff5d8f':'#ffb3cc',sx-2,y,4,3);}rect('#ff5d8f33',sx-8,60,16,FLOOR-60);}
 for(const it of w.items){const x=it.x-camera;if(x<-30||x>W+30)continue;const icon=moleculeIcon(it.key);ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(icon,Math.round(x-17),Math.round(it.y-17+Math.sin(clock*4+it.x)*2));ctx.restore();
  const room=world.rooms[it.room];const name=room?.cfg?.labels?.[it.key];const lift=name&&world.items.indexOf(it)%2?10:0;if(name)text(name.toUpperCase(),x,it.y-24-lift,7,'#d4fff1','center');
  if(Math.abs(it.x-player.x)<30&&!player.carry)text('E · pick up',x,it.y-(name?34:24),8,'#fff0b2','center');}
}
function drawMoverPlatform(m){const x=m.x-camera,y=m.y;rect('#0a182b',x,y,m.w,14);rect(m.kind==='muscle'?'#ff8fa8':'#ffd36b',x,y,m.w,3);rect('#324b66',x,y+4,m.w,8);
 for(let j=6;j<m.w-6;j+=12)rect('#5b7a91',x+j,y+6,6,2);if(m.kind!=='ferry'){rect('#d8e6ef',x+m.w/2-1,0,0,0);}}
function drawSign(x,y,w,title,lines,color='#7cf7df',bg='#06101ecc'){
 ctx.font='bold 9px monospace';w=Math.max(w,...lines.map(l=>ctx.measureText(l).width+24));
 x-=camera;if(x+w/2<0||x-w/2>W)return;rect(bg,x-w/2,y,w,14+lines.length*12);rect(color,x-w/2,y,w,2);text(title,x,y+11,8,color,'center');
 lines.forEach((l,i)=>text(l,x,y+24+i*12,9,'#e8f6ff','center'));rect('#2f4a63',x-w/2+10,0,2,y);rect('#2f4a63',x+w/2-12,0,2,y);}
function drawRoom(room){
 const cfg=room.cfg,a=room.a;
 // the room's gate
 const gx=room.wall.x-camera;
 if(room.kind==='meter'&&cfg.variant==='lift'){rect('#10263f',gx-14,cfg.ledge+12,28,FLOOR-cfg.ledge-12);for(let y=cfg.ledge+16;y<FLOOR;y+=12)rect('#22405c',gx-12,y,24,5);}
 else if(!room.wall.open){rect('#0d1b2e',gx-10,70,20,FLOOR-70);for(let y=74;y<FLOOR;y+=10)rect(room.flash>0?'#ff6b8a':ranger.color,gx-8,y,16,4);text('LOCKED',gx,64,8,'#ffd887','center');}
 else if(!room.solved){rect('#9effc455',gx-10,70,20,FLOOR-70);if(Math.floor(clock*3)%2)text('OPEN — GO →',gx,64,8,'#9effc4','center');}
 if(room.solved&&!(room.kind==='meter'&&cfg.variant==='lift')){rect(FB.ok,gx-14,64,4,FLOOR-64);rect(FB.ok,gx+10,64,4,FLOOR-64);rect(FB.ok,gx-14,64,28,4);mark(gx,48,true,10);text('OPEN →',gx,FLOOR-8,8,'#b9ffd8','center');}
 if(room.kind==='sequence'){
  drawBoard(room);
  for(const s of room.switches)drawSwitch(s,room);
 }
 if(room.kind==='carry'){
  if(cfg.decor)drawDecor(room);
  drawSign(a+260,70,300,room.solved?'✓ '+cfg.title+' — COMPLETE':cfg.title,[cfg.line,room.solved?'All cargo delivered · gate open →':'Delivered '+room.count+' of '+cfg.goal],room.solved?'#9effc4':'#ff9aab',room.solved?'#0d3a26e6':'#2a0b16dd');
  for(const d of room.dispensers)drawMachine(d.x,d.label,d.item,0,'#2bb5a4');
  for(const m of room.machines)drawMachine(m.x,m.label,m.icon,m.flash,'#7cf7df',m,room.solved);
  if(room.motor)drawMotor(room);
 }
 if(room.kind==='meter'){
  const v=cfg.variant,pct=room.meter/100;
  const label=v==='dissolve'?'pH '+(7.2-2.2*pct).toFixed(1):cfg.label+' '+Math.round(room.meter)+'%';
  const ready=v==='gate'&&room.wall.open;
  drawSign(a+(v==='lift'?175:300),62,v==='lift'?300:320,room.solved?'✓ '+cfg.title+' — COMPLETE':cfg.title,[cfg.line.length>52?cfg.line.slice(0,cfg.line.indexOf('.')+1):cfg.line,room.solved?'Done · path open →':ready?label+' · GATE OPEN — GO!':label],room.solved||ready?'#9effc4':'#ff9aab',room.solved?'#0d3a26e6':ready?'#0d3a26cc':'#2a0b16dd');
  const mx=a+(v==='lift'?175:300)-camera-100;rect('#0b1424',mx,104+12,200,8);rect(room.solved||ready?FB.ok:v==='dissolve'?'#ff7a9a':'#ffd36b',mx+1,104+13,198*pct,6);
  if(v==='gate'){const t=cfg.threshold/100*200;rect('#ffffff',mx+t,112,2,16);text('OPEN',mx+t,138,7,'#ffffff','center');}
  if(v==='dissolve'){rect('#ffffff',mx+198,112,2,16);text('GOAL pH 5',mx+200,138,7,'#ffffff','center');}
  if(v==='gate'&&!room.solved){const gx2=room.wall.x-camera;ctx.save();ctx.translate(gx2,FLOOR-130);ctx.rotate(clock*(room.wall.open?8:.4));for(let k=0;k<6;k++){ctx.rotate(Math.PI/3);rect('#ffbd6d',-2,-22,4,22);}ctx.restore();text('ATP SYNTHASE',gx2,FLOOR-160,8,'#ffd9a8','center');}
  if(v==='dissolve'&&!room.solved){const gx2=room.wall.x-camera,melt=pct;
   // a clog of worn-out organelle debris; it sags and pales as the acid builds
   for(let k=0;k<9;k++){const bx=gx2+((k*37)%3-1)*12,by=FLOOR-14-k*22+melt*k*5,rx=15-k%2*3,ry=9;ctx.fillStyle=k%3===0?'#7a4a2c':k%3===1?'#5c3a2a':'#8a6a50';ctx.globalAlpha=1-melt*.45;ctx.beginPath();ctx.ellipse(bx,by,rx,ry,(k%2?.4:-.3),0,7);ctx.fill();ctx.strokeStyle='#c99a6e';ctx.lineWidth=1;ctx.stroke();ctx.strokeStyle='#3a2216';ctx.beginPath();ctx.moveTo(bx-rx+4,by);for(let q=0;q<4;q++)ctx.lineTo(bx-rx+6+q*(rx-3)/2,by+(q%2?3:-3));ctx.stroke();}
   ctx.globalAlpha=1;text('WORN-OUT DEBRIS',gx2,FLOOR-212,8,'#ffc0d0','center');}
  if(v==='lift'&&!room.solved){const L=room.lift,high=L.y<=L.top+8,lx=room.b-100-camera;
   rect(high?FB.ok:'#ff7d93',lx,cfg.ledge-3,130,3);text(high?'HIGH ENOUGH — JUMP TO THE LEDGE →':'LEDGE · raise the lift to here',lx+65,cfg.ledge-10,8,high?'#b9ffd8':'#ffc0cb','center');
   if(high)rect(FB.ok+'66',L.x-camera-2,L.y-3,L.w+4,5);}
  for(const s of room.switches)drawSwitch(s,room);
 }
}
/* Cytoplasm rooms: the gel, the organelles the cytoskeleton holds, and the motor-protein highway */
function drawOrganelle(kind,x,y){ctx.save();ctx.translate(x,y);ctx.lineJoin='round';
 if(kind==='mito'){ctx.fillStyle='#ff9a4a';ctx.strokeStyle='#5a2a0a';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(0,0,30,15,0,0,7);ctx.fill();ctx.stroke();ctx.strokeStyle='#ffd2a8';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(-22,0);for(let i=0;i<8;i++)ctx.lineTo(-20+i*6,i%2?-8:8);ctx.stroke();}
 if(kind==='golgi'){for(let i=0;i<4;i++){ctx.strokeStyle='#3a2208';ctx.lineWidth=8;ctx.beginPath();ctx.arc(0,26+i*7,32-i*3,-2.4,-.74);ctx.stroke();ctx.strokeStyle=['#ffd36b','#ffb84a','#ff9f43','#ffd36b'][i];ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,26+i*7,32-i*3,-2.4,-.74);ctx.stroke();}}
 if(kind==='er'){for(let i=0;i<4;i++){ctx.strokeStyle='#5a1830';ctx.lineWidth=7;ctx.beginPath();ctx.moveTo(-26,-11+i*7);ctx.bezierCurveTo(-10,-19+i*7,10,-3+i*7,26,-11+i*7);ctx.stroke();ctx.strokeStyle='#ff8fb0';ctx.lineWidth=4;ctx.stroke();}}
 ctx.restore();}
function drawDecor(room){const a=room.a-camera,b=room.b-camera;if(b<0||a>W)return;const d=room.cfg.decor;
 if(d==='soup'){ctx.save();for(let i=0;i<16;i++){const x=a+30+((i*67)%480)+Math.sin(clock*.5+i)*12,y=140+((i*41)%130)+Math.cos(clock*.4+i*2)*8,r=10+(i*7)%16;ctx.fillStyle=i%3?'rgba(124,247,223,.07)':'rgba(255,211,107,.07)';ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();}ctx.restore();
  text('CYTOSOL · the gel where reactions happen',a+260,128,8,'#9fd8cf','center');}
 if(d==='scaffold')for(const m of room.machines){const x=m.x-camera,fixed=m.got>=1,y=FLOOR-148,ox=fixed?0:Math.sin(clock*1.2+m.x)*20,oy=fixed?0:Math.cos(clock*.9+m.x)*9;
  ctx.lineWidth=4;ctx.strokeStyle=fixed?'#3ddc84':'#2d6b4b';
  if(fixed){ctx.beginPath();ctx.moveTo(x,FLOOR-52);ctx.lineTo(x,y+18);ctx.moveTo(x,y-18);ctx.lineTo(x,116);ctx.stroke();for(let yy=122;yy<FLOOR-56;yy+=8)if(yy<y-20||yy>y+20)rect('#9effc4',x-3,yy,6,2);}
  else{ctx.beginPath();ctx.moveTo(x,116);ctx.lineTo(x,138);ctx.lineTo(x+4,144);ctx.moveTo(x,FLOOR-52);ctx.lineTo(x,FLOOR-80);ctx.lineTo(x-4,FLOOR-86);ctx.stroke();}
  ctx.save();ctx.translate(x+ox,y+oy);ctx.rotate(fixed?0:Math.sin(clock+m.x)*.25);drawOrganelle(m.organelle,0,0);ctx.restore();
  text(fixed?'ANCHORED':'DRIFTING!',x,y-30,7,fixed?'#9effc4':(Math.floor(clock*3)%2?'#ffc0cb':'#ff7d93'),'center');}
 if(d==='highway'){const ty=FLOOR-96;for(let x=Math.max(a,0);x<Math.min(b,W);x+=6){const gap=room.machines.some(m=>m.track&&m.got<1&&Math.abs(m.x-camera-x)<22);if(gap)continue;rect(((x-a)/6|0)%2?'#3ddc84':'#9effc4',x,ty,6,4);rect('#1d5a3c',x,ty+4,6,2);}
  for(const m of room.machines)if(m.track&&m.got<1){const x=m.x-camera;text('✕',x,ty+4,10,'#ff7d93','center');ctx.strokeStyle='#ff7d9388';ctx.setLineDash([3,3]);ctx.beginPath();ctx.moveTo(x,ty+10);ctx.lineTo(x,FLOOR-56);ctx.stroke();ctx.setLineDash([]);}
  text('MICROTUBULE TRACK',a+40,ty-50,7,'#9fd8cf','left');}}
function drawMotor(room){const mo=room.motor,x=mo.x-camera,ty=FLOOR-96;if(x<-40||x>W+40)return;const ph=Math.sin(mo.step*9);
 // kinesin: two heads stepping on the track, a stalk, and the vesicle it hauls
 ctx.strokeStyle='#ffd36b';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x-6+ph*5,ty-2);ctx.lineTo(x,ty-14);ctx.lineTo(x+6-ph*5,ty-2);ctx.moveTo(x,ty-14);ctx.lineTo(x,ty-30);ctx.stroke();
 for(const hx of [x-6+ph*5,x+6-ph*5]){ctx.fillStyle='#ffb84a';ctx.beginPath();ctx.arc(hx,ty-2,4,0,7);ctx.fill();}
 ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(moleculeIcon('vesicleGold'),x-17,ty-64);ctx.restore();
 text('MOTOR PROTEIN',x,ty-70,7,'#ffd9a8','center');if(mo.blocked&&Math.floor(clock*3)%2)text('TRACK BROKEN!',x,ty+18,7,'#ff7d93','center');}
/* Sequence puzzles get a picture board: colored bases, codons, chains and stage thumbnails. */
function blocks(seq,cx,y,size=15,gap=2,ghost=false){const n=seq.length,x0=cx-(n*(size+gap)-gap)/2;
 for(let i=0;i<n;i++){const b=seq[i],x=x0+i*(size+gap);if(b==='_'){ctx.strokeStyle='#7d93a8';ctx.setLineDash([2,2]);ctx.strokeRect(Math.round(x)+.5,y+.5,size-1,size-1);ctx.setLineDash([]);continue;}
  rect(BASE_ICON[b]||'#9fb6c8',x,y,size,size);rect('#0b1424',x,y+size-2,size,2);text(b,x+size/2,y+size-4,size-5,'#0b1424','center');}
 return x0;}
function drawBoard(room){
 const cfg=room.cfg,cx=room.a+260-camera,y=64,w=330,h=88;if(cx+w/2<0||cx-w/2>W)return;
 const done=room.solved,wrong=room.flash>0&&!done,color=done?'#9effc4':wrong?'#ffc0cb':'#7cf7df';
 rect('#2f4a63',cx-w/2+12,0,2,y);rect('#2f4a63',cx+w/2-14,0,2,y);
 rect(done?'#0d3a26f0':wrong?'#5c1828f0':'#06101ee6',cx-w/2,y,w,h);rect(color,cx-w/2,y,w,done||wrong?4:2);text(done?'✓ '+cfg.title+' — COMPLETE':wrong?'✗ NOT A MATCH — TRY AGAIN':cfg.title,cx,y+12,8,color,'center');
 const label=(s,yy)=>text(s,cx-w/2+8,yy,8,'#a9c7d8','left');
 if(cfg.template){
  label('TEMPLATE',y+31);blocks(cfg.template,cx+20,y+20);
  const built=cfg.answer.map((b,i)=>i<room.pos?b:'_').join('');label(cfg.rna?'mRNA':'NEW',y+52);const bx=blocks(built,cx+20,y+41);
  if(!done&&Math.floor(clock*3)%2){ctx.strokeStyle='#ffd36b';ctx.lineWidth=2;ctx.strokeRect(Math.round(bx+room.pos*17)-1.5,y+39.5,18,18);ctx.lineWidth=1;}
  for(let i=0;i<cfg.template.length;i++){const x0=cx+20-(cfg.template.length*17-2)/2+i*17+7;rect('#4b6275',x0,y+36,1,4);}
 }else if(cfg.codons){
  label('mRNA',y+31);const n=cfg.codons.length;cfg.codons.forEach((c,i)=>{const gx=cx+20+(i-(n-1)/2)*58;blocks(c,gx,y+20,14,1);if(i===room.pos&&!done){ctx.strokeStyle='#ffd36b';ctx.strokeRect(Math.round(gx-25)+.5,y+18.5,50,18);}});
  label('CHAIN',y+56);cfg.codons.slice(0,room.pos).forEach((c,i)=>{const gx=cx+20+(i-(n-1)/2)*58;if(CODON_AA[c]){ctx.fillStyle='#ffd36b';ctx.beginPath();ctx.arc(gx,y+52,8,0,7);ctx.fill();text(CODON_AA[c],gx,y+55,7,'#2b1d04','center');if(i)rect('#ffd36b',gx-50,y+51,42,2);}else text('RELEASED!',gx,y+55,8,'#9effc4','center');});
 }else if(cfg.guides){
  const step=Math.min(room.pos,cfg.guides.length-1);label('GUIDE RNA',y+31);blocks(cfg.guides[step],cx+30,y+20);if(cfg.guides.length>1)text((done?cfg.guides.length:room.pos+1)+'/'+cfg.guides.length,cx+w/2-10,y+31,8,'#a9c7d8','right');
  label('PAM',y+56);text(done?'All targets cut!':'Cas9 also needs N G G beside it',cx+10,y+56,8,'#e8f6ff','center');blocks('NGG',cx+130,y+45,13,1);
 }else if(cfg.proof){
  label('RULE',y+31);blocks('AT',cx-30,y+20,15,2);text('and',cx+12,y+31,8,'#e8f6ff','center');blocks('GC',cx+52,y+20,15,2);
  label('FIXED',y+56);text(room.pos+' of '+cfg.answer.length+' mismatch'+(cfg.answer.length>1?'es':'')+' repaired',cx+20,y+56,8,done?'#b9ffd8':'#e8f6ff','center');
 }else if(cfg.splice){
  label('INTRON',y+31);blocks('GU',cx-10,y+20,14,1);text('· · ·',cx+28,y+31,9,'#e8f6ff','center');blocks('AG',cx+64,y+20,14,1);
  const msg=cfg.splice.filter((sg,i)=>!room.switches[i]?.cut).map(sg=>sg.seq).join(''),sz=msg.length>24?8:10;label('mRNA',y+56);blocks(msg,cx+24,y+46,sz,1);
 }else if(cfg.pictures){
  label('ORDER',y+40);const n=cfg.answer.length;cfg.answer.forEach((st,i)=>{const gx=cx+20+(i-(n-1)/2)*52;rect('#0b1a2c',gx-22,y+20,44,36);
   if(i<room.pos){ctx.save();ctx.translate(gx,y+38);ctx.scale(.3,.3);dgMitosisCell(ctx,0,0,st,52);ctx.restore();}else text('?',gx,y+43,14,'#ffd36b','center');
   if(i<n-1)text('→',gx+26,y+42,9,'#a9c7d8','center');});
 }
 text(done?'Gate open — keep going →':cfg.line,cx,y+h-10,9,done?'#b9ffd8':'#e8f6ff','center');
}
function drawSwitch(s,room){
 const seq=room.kind==='sequence',good=seq?(s.good>0||!!s.done):s.flash>0,bad=seq&&s.flash>0,done=room.solved;
 const x=s.x-camera+(bad?Math.sin(clock*60)*2*Math.min(1,s.flash*3):0),base=switchBase(room,s),w=s.w||34,h=room.cfg.pictures?52:room.cfg.proof?40:room.cfg.guides?44:30;if(x<-60||x>W+60)return;
 if(s.cut){ctx.strokeStyle='#9effc488';ctx.setLineDash([3,3]);ctx.strokeRect(Math.round(x-w/2)+.5,base-h+4.5,w-1,h-8);ctx.setLineDash([]);text('SPLICED',x,base-h/2-2,7,'#9effc4','center');text('OUT',x,base-h/2+8,7,'#9effc4','center');return;}
 const kept=s.done&&!s.cut;
 const edge=bad?FB.badEdge:good?FB.okEdge:done?FB.ok:s.cool>0?'#4b6275':'#ffd36b',fill=bad?FB.bad:good?FB.ok:done?FB.okDim:s.cool>0?'#16263a':'#1b3550';
 rect(s.swap>0?'#ffffff':edge,x-w/2-2,base-h-8,w+4,h+10);rect('#0b1a2c',x-w/2,base-h-6,w,h+6);rect(s.swap>.15?'#e8f6ff':fill,x-w/2+2,base-h-4,w-4,h+2);
 if(bad||good)markLater(x,base-h-22,good,10);else if(done)markLater(x,base-h-18,true,6);
 if(s.lift){rect('#2f4a63',x-2,base-26,4,26);rect(s.cool>0?'#33485a':'#ff8fa8',x-7,base-36,14,12);text('Ca²⁺',x,base-27,7,'#1b0d14','center');text('Z · '+room.cfg.pumpLabel,x,base+24,8,'#fff0b2','center');return;}
 if(room.kind==='meter'){text(room.cfg.pumpLabel,x,base-h-12,8,'#fff0b2','center');rect(s.cool>0?'#33485a':'#ff8fa8',x-7,base-h+6,14,14);text('Z',x,base-h+17,9,'#1b0d14','center');return;}
 if(room.cfg.proof){const q=room.cfg.proof[+s.value.split(':')[0]],bot=kept?q.fix:q.bot;
  rect(BASE_ICON[q.top],x-11,base-h+1,22,15);text(q.top,x,base-h+13,10,'#0b1424','center');rect('#d8e6ef',x-1,base-h+16,2,4);rect(BASE_ICON[bot],x-11,base-h+20,22,15);text(bot,x,base-h+32,10,'#0b1424','center');return;}
 if(room.cfg.splice){const q=s.value.split(':')[1],n=q.length,bw=Math.min(13,(w-6)/n);for(let i=0;i<n;i++){rect(BASE_ICON[q[i]]||'#ccc',x-n*bw/2+i*bw,base-h+3,bw-1,20);text(q[i],x-n*bw/2+i*bw+bw/2-.5,base-h+17,9,'#0b1424','center');}return;}
 if(room.cfg.guides){const [tg,pam]=s.value.split('|'),n=tg.length,bw=Math.min(13,(w-6)/n);for(let i=0;i<n;i++){rect(BASE_ICON[tg[i]]||'#ccc',x-n*bw/2+i*bw,base-h+2,bw-1,18);text(tg[i],x-n*bw/2+i*bw+bw/2-.5,base-h+15,9,'#0b1424','center');}
  text('PAM',x-26,base-h+34,7,'#c9b0ff','center');for(let i=0;i<3;i++){rect(BASE_ICON[pam[i]]||'#ccc',x-12+i*12,base-h+24,11,13);text(pam[i],x-6.5+i*12,base-h+34,8,'#0b1424','center');}return;}
 if(room.cfg.pictures){ctx.save();ctx.translate(x,base-h/2-2);ctx.scale(.36,.36);dgMitosisCell(ctx,0,0,s.value,52);ctx.restore();return;}
 const v=s.value,col=v.length===1?(BASE_ICON[v]||'#ffd36b'):'#e8f6ff';
 if(v.length===1){rect(col,x-12,base-h+3,24,20);text(v,x,base-h+18,13,'#0b1424','center');}
 else if(v==='STOP'){text('RELEASE',x,base-h+11,8,'#ffb0bd','center');text('FACTOR',x,base-h+21,8,'#ffb0bd','center');}
 else{const n=v.length,bw=Math.min(14,(w-6)/n);for(let i=0;i<n;i++){rect(BASE_ICON[v[i]]||'#ccc',x-n*bw/2+i*bw,base-h+3,bw-1,20);text(v[i],x-n*bw/2+i*bw+bw/2-.5,base-h+17,9,'#0b1424','center');}}
 if(room.cfg.codons&&!good&&!bad)text('tRNA',x,base-h-12,8,'#c9b0ff','center');
}
function drawMachine(x,label,icon,flash,color,st,solved){
 x-=camera;if(x<-50||x>W+50)return;
 const need=st?.need||0,got=st?.got||0,done=need>0&&got>=need,waiting=need>0&&!done&&!solved,ok=st?.ok>0,bad=st?.bad>0;
 if(bad)x+=Math.sin(clock*60)*2*Math.min(1,st.bad*3);
 const edge=bad?FB.badEdge:ok?FB.okEdge:done?FB.ok:waiting?FB.waitEdge:color,fill=bad?FB.bad:ok?FB.ok:done?FB.okDim:waiting?FB.wait:'#1d4c63';
 rect(edge,x-24,FLOOR-50,48,50);rect('#10263f',x-22,FLOOR-48,44,48);rect(fill,x-19,FLOOR-45,38,36);
 const ic=moleculeIcon(icon);ctx.save();ctx.imageSmoothingEnabled=true;ctx.globalAlpha=.9;ctx.drawImage(ic,Math.round(x-17),FLOOR-44);ctx.restore();
 text(label,x,FLOOR-56,8,'#d8ffed','center');
 if(need>0)text(done?'✓ DONE':got+'/'+need,x,FLOOR-2,8,done?'#b9ffd8':'#ffc0cb','center');
 if(ok||bad)markLater(x,FLOOR-80,ok,11);
 else if(done)mark(x+20,FLOOR-48,true,7);
 else if(Math.abs(player.x-(x+camera))<42)text(player.carry?'E · deliver':'E · use',x,FLOOR-68,8,'#fff0b2','center');
}


/* ---------- Combat zones with a job ----------
   Every combat zone keeps its three lockdown arenas, but each Ranger's fight now protects something real:
   reaction stations, a vesicle train, the DNA, an mRNA, a distress beacon, your own electrons.
   Rangers can't be hurt, so nothing here ends the run. If the thing you protect is lost, a soft fail
   rewinds the wave and gives a hint.

   Shared pieces:
   - guards: things enemies go after instead of you. An enemy with a target walks to it and drains its value.
     A guard regains value when nobody is draining it. Most guards trigger a soft fail at zero.
   - softFail: clears the wave, gives the guards some value back, and replays the wave with a hint.
   - each mode can hook: build, start, spawn, kill, hit, speed, update, ready, draw, front, floor, hud. */
const COMBAT={};
function combatMode(){return world&&world.style==='combat'&&world.mode||null;}
function tellOnce(key,msg,sec=4){if(!world.told)world.told={};if(world.told[key])return;world.told[key]=true;toast(msg,sec);}
const guardsIn=ar=>(world.guards||[]).filter(g=>g.arena===ar.index||g.arena==='any');
const nearestGuard=(e,ar)=>{const list=guardsIn(ar).filter(g=>!g.done&&(!g.car||g.car(e.x)));return list.sort((a,b)=>Math.abs(a.x-e.x)-Math.abs(b.x-e.x))[0]||null;};

/* called by buildCombat */
function setupCombatMode(w){const m=COMBAT[ranger.id];if(!m)return;w.mode=m;w.family=m.family;w.guards=[];w.arenas.forEach((ar,i)=>ar.index=i);if(m.build)m.build(w);}

/* an enemy that is going after a guard (returns true when it handled the enemy this frame) */
function combatEnemy(e,dt){
 const m=combatMode();if(!m||!e.target||e.hp<=0)return false;const g=e.target;
 if(g.done){e.target=null;e.siph=false;return false;}
 if(e.hurt>0){e.siph=false;return true;}
 if(e.state==='recover'){e.timer-=dt;if(e.timer>0)return true;e.state='approach';}
 const spot=g.x+(e.side||1)*(g.reach||20),dx=spot-e.x;
 if(Math.abs(dx)>6&&!(e.siph&&Math.abs(dx)<30)){e.siph=false;e.face=dx>0?1:-1;if(enemyStep(e,e.x+e.face*(e.family==='bacteria'?62:56)*dt))e.walk+=dt*9;else e.target=null;}
 else{e.siph=true;e.face=g.x>e.x?1:-1;e.state=Math.floor(e.clock*5)%2?'windup':'active';g.value=Math.max(0,g.value-(m.drain||8)*dt);g.drained=.15;}
 return true;}
/* engine hooks */
function combatHit(sourceX){const m=combatMode();if(m&&m.hit)m.hit(sourceX);}
function combatKill(e){const m=combatMode();if(m&&m.kill)m.kill(e);}
function combatSpeed(){const m=combatMode();return m&&m.speed?m.speed():1;}
function combatHUD(){const m=combatMode();return m&&m.hud?m.hud():'';}
function combatTerminalBlock(){const m=combatMode();return m&&m.terminalBlock?m.terminalBlock():null;}

/* arenas: start, spawn hooks, guards, soft fail and the finish */
function combatArenaStart(ar){const m=combatMode();if(m&&m.start)m.start(ar);}
function combatSpawned(e,n,ar){const m=combatMode();if(!m)return;
 if(m.spawn)m.spawn(e,n,ar);
 // enemies spawn alternately left and right, so thieves are picked in left/right pairs (n = 0,1 then 4,5 ...):
 // both sides of the arena get attacked, and each thief goes for the objective on its own side
 if(m.targetEvery&&!e.target&&n%(2*m.targetEvery)<2){const g=nearestGuard(e,ar);if(g){e.target=g;e.side=e.x<g.x?-1:1;}}}
function combatArenaUpdate(ar,dt){const m=combatMode();if(!m)return;
 for(const g of guardsIn(ar)){
  if(g.fail!==false&&g.value<=0&&!g.done){softFail(ar,m.failMsg||'Protect the objective.');return;}
  g.drained=Math.max(0,(g.drained||0)-dt);if(!g.drained&&!g.done)g.value=Math.min(g.max||100,g.value+(g.regen??3)*dt);}
 if(m.update)m.update(ar,dt);}
function softFail(ar,msg){
 for(const e of enemies)if(e.arena===ar&&e.hp>0){e.hp=0;e.removed=true;e.dead=.3;burst(e.x,e.y-25,'#ffffff',8);}
 if(player.latch)player.latch=null;
 ar.wave=Math.max(-1,ar.wave-1);ar.delay=1.8;run.retries++;
 for(const g of guardsIn(ar))g.value=Math.max(g.value,70);
 const m=combatMode();if(m&&m.rewind)m.rewind(ar);
 world.rewind=1.4;shake=6;tone(180,.4,'sawtooth',.03);toast('◀◀ REWIND — '+msg,5);}
function combatReady(ar){const m=combatMode();return !m||!m.ready||m.ready(ar);}
function finishArena(ar,i){ar.state='done';world.lock=null;if(world.arenas.length===1)world.cells.forEach((c,k)=>revealCell(k));else revealCell(i);stamp((ar.a+ar.b)/2,'ARENA '+(i+1)+' CLEAR');toast('Arena clear — grab the '+CARGO[ranger.id][zone].toLowerCase());tone(660,.2,'triangle');}
function spawnInArena(ar,type,x,n=0){const e=makeEnemy(x,type);e.arena=ar;e.drop=-240-n*50;e.face=x>player.x?-1:1;enemies.push(e);combatSpawned(e,n,ar);return e;}

/* drawing helpers */
function guardBar(x,y,value,label,color,danger){const w=64;x-=camera;rect('#0a1426dd',x-w/2-2,y-2,w+4,9);rect(danger&&Math.floor(clock*6)%2?'#ff5d78':'#26364f',x-w/2,y,w,5);rect(color,x-w/2,y,w*clamp(value/100,0,1),5);text(label,x,y-5,7,'#e8f6ff','center');}
function drawSiphons(){for(const e of enemies){if(!e.siph||e.hp<=0||!e.target)continue;const g=e.target,x1=e.x-camera,y1=e.y-28,x2=g.x-camera,y2=(g.y||FLOOR-30);
 ctx.strokeStyle=Math.floor(clock*10)%2?'#ff5d78':'#ffb0c0';ctx.lineWidth=2;ctx.setLineDash([4,4]);ctx.lineDashOffset=-clock*40;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();ctx.setLineDash([]);ctx.lineDashOffset=0;}}
function drawCombat(){const m=combatMode();if(!m)return;if(m.draw)m.draw();drawSiphons();}
function drawCombatFront(){const m=combatMode();if(!m)return;if(m.front)m.front();
 if(world.rewind>0){world.rewind-=1/60;const k=world.rewind/1.4;ctx.fillStyle='rgba(20,10,40,'+(.35*k)+')';ctx.fillRect(0,0,W,H);for(let y=0;y<H;y+=4){ctx.fillStyle='rgba(255,255,255,'+(.05*k)+')';ctx.fillRect(0,y+(clock*300%4),W,1);}text('◀◀ REWIND',W/2,H/2-30,22,'#ffffff','center');}}

/* ======================= 1. ATP: electron vampires ======================= */
COMBAT.atp={family:'radical',latch:true,
 line:'Free radicals are electron vampires. Each one is missing an electron and steals one from whatever it touches. They drain your energy and slow you down. Beat them to take it back, and grab vitamin C: antioxidants give up an electron so radicals stop stealing.',
 build(w){w.charge=100;w.antiox=[];},
 hit(sx){world.charge=Math.max(0,world.charge-12);for(let i=0;i<8;i++)particles.push({x:player.x,y:player.y-40,vx:(sx-player.x)*1.4+(Math.random()-.5)*40,vy:-30-Math.random()*40,life:.5,max:.5,color:'#7cf7df'});
  tellOnce('drain','A radical stole an electron! Low energy slows you down. Beat radicals to take it back.');},
 kill(e){world.charge=Math.min(100,world.charge+12);for(let i=0;i<8;i++)particles.push({x:e.x,y:e.y-30,vx:(player.x-e.x)*1.6,vy:-60,life:.55,max:.55,color:'#7cf7df'});},
 speed(){return .5+.5*world.charge/100;},
 start(ar){world.antiox.push({x:ar.index%2?ar.a+90:ar.b-90,arena:ar.index,taken:false,t:0});},
 update(ar,dt){const p=player;
  if(ar.wave>=1&&!world.antiox.some(a=>a.arena===ar.index&&a.wave===ar.wave))world.antiox.push({x:clamp(p.x>(ar.a+ar.b)/2?ar.a+100:ar.b-100,ar.a+60,ar.b-60),arena:ar.index,wave:ar.wave,taken:false,t:0});
  for(const a of world.antiox){if(a.taken||a.arena!==ar.index)continue;a.t+=dt;
   if(Math.abs(a.x-p.x)<26&&p.y>FLOOR-60){a.taken=true;world.charge=Math.min(100,world.charge+20);rings.push({x:p.x,y:p.y,life:.38});burst(p.x,p.y-40,'#ffb347',26);tone(880,.2,'triangle');
    for(const e of enemies)if(e.hp>0&&e.arena===ar&&Math.abs(e.x-p.x)<230&&e.drop===0){e.hp=1;damageEnemy(e,9,20);}
    toast('Vitamin C gave up an electron: the radicals nearby are stable and harmless now.',4);}}},
 draw(){for(const a of world.antiox){if(a.taken)continue;const x=a.x-camera,y=FLOOR-26+Math.sin(clock*4)*3;ctx.fillStyle='#ffb34755';ctx.beginPath();ctx.arc(x,y,15,0,7);ctx.fill();ctx.fillStyle='#ff9a1f';ctx.strokeStyle='#5a2a00';ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,10,0,7);ctx.fill();ctx.stroke();text('C',x,y+4,11,'#fff6d8','center');text('VITAMIN C',x,y-20,7,'#ffd9a8','center');}},
 front(){const c=world.charge,x=W/2-90,y=H-24;rect('#0a1426dd',x-4,y-14,188,24);text('ELECTRONS',x,y-3,8,'#9ffcef');rect('#26364f',x+64,y-10,110,8);rect(c<35?(Math.floor(clock*6)%2?'#ff5d78':'#ffb0c0'):'#7cf7df',x+64,y-10,110*c/100,8);if(c<35)text('DRAINED · SLOWED',x+119,y+8,7,'#ffb0c0','center');},
 hud(){return 'Electrons '+Math.round(world.charge)+'%';}};

/* ======================= 3. Rough ER: kidnapped ribosomes ======================= */
COMBAT.rougher={family:'miniphage',
 line:'Virions are kidnapping our ribosomes to build viral proteins, and a factory is useless without its workers! Beat the captors, then lead each freed ribosome back to the ER dock.',
 build(w){w.docks=w.arenas.map((ar,i)=>({x:ar.b-64,arena:i,count:0}));w.freed=[];w.captives=0;},
 spawn(e,n){if(n===0){e.captive=true;world.captives++;}},
 kill(e){if(!e.captive)return;world.freed.push({x:e.x,y:FLOOR-34,arena:e.arena.index,state:'follow',t:0});burst(e.x,e.y-40,'#ffb38a',18);
  tellOnce('freed','Ribosome freed! It follows you. Lead it to the ER dock on the right.');},
 update(ar,dt){const p=player,dock=world.docks[ar.index];let k=0;
  for(const f of world.freed){if(f.arena!==ar.index||f.state!=='follow')continue;k++;f.t+=dt;const tx=p.x-p.face*(34+k*24);f.x+=(tx-f.x)*Math.min(1,dt*3);f.y=FLOOR-34-Math.abs(Math.sin(f.t*7))*8;
   if(Math.abs(f.x-dock.x)<40||Math.abs(p.x-dock.x)<56){f.state='docked';dock.count++;burst(dock.x,FLOOR-60,'#9effc4',20);tone(740,.15,'triangle');toast('Ribosome back on the ER: the factory is making proteins again.');}}},
 ready(ar){return !world.freed.some(f=>f.arena===ar.index&&f.state!=='docked');},
 waitMsg:'Lead the freed ribosomes to the ER dock',
 draw(){for(const d of world.docks){const x=d.x-camera;if(x<-80||x>W+80)continue;
   rect('#3a1424',x-34,FLOOR-70,78,70);rect('#ff8fb0',x-34,FLOOR-70,78,2);for(let i=0;i<4;i++)rect('#5a1e34',x-30+i*20,FLOOR-62,12,58);
   ctx.strokeStyle='#5a1830';ctx.lineWidth=10;for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(x-30,FLOOR-124+i*18);ctx.bezierCurveTo(x-10,FLOOR-136+i*18,x+10,FLOOR-112+i*18,x+40,FLOOR-124+i*18);ctx.stroke();}
   ctx.strokeStyle='#ff8fb0';ctx.lineWidth=6;for(let i=0;i<3;i++){ctx.beginPath();ctx.moveTo(x-30,FLOOR-124+i*18);ctx.bezierCurveTo(x-10,FLOOR-136+i*18,x+10,FLOOR-112+i*18,x+40,FLOOR-124+i*18);ctx.stroke();}
   for(let i=0;i<d.count;i++){ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(moleculeIcon('ribosomeFree'),x-34+i*20,FLOOR-150+(i%2)*10,26,26);ctx.restore();}
   text('ER DOCK',x+5,FLOOR-158,8,'#ffc0d8','center');text('E R',x+5,FLOOR-30,9,'#ffc0d8','center');}
  for(const e of enemies){if(!e.captive||e.hp<=0)continue;const x=e.x-camera,y=e.y-78+Math.sin(clock*5+e.home)*3;ctx.strokeStyle='#d8c09a';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(x,e.y-46);ctx.lineTo(x,y+10);ctx.stroke();ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(moleculeIcon('ribosomeFree'),x-15,y-15,30,30);ctx.restore();if(Math.floor(clock*2)%2)text('HELP!',x,y-18,7,'#ffd9a8','center');}
  for(const f of world.freed){if(f.state!=='follow')continue;const x=f.x-camera;ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(moleculeIcon('ribosomeFree'),x-15,f.y-15,30,30);ctx.restore();}},
 hud(){const back=world.docks.reduce((s,d)=>s+d.count,0);return 'Ribosomes rescued '+back+'/'+Math.max(back,world.captives);}};

/* ======================= 5. Cytoplasm: reaction thieves ======================= */
COMBAT.cytoplasm={family:'miniphage',targetEvery:2,drain:7,
 line:'Viruses are hijacking our chemical reactions like parasites. They clamp onto a reaction station and steal what it makes. Knock them off before a station runs dry.',
 failMsg:'a station ran dry. Knock viruses off the stations before they drain them.',
 build(w){const names=[['GLYCOLYSIS','glucose','Glycolysis splits glucose for energy'],['FREE RIBOSOME','aminoAcid','Free ribosomes build proteins'],['FATTY ACID SYNTHESIS','fattyAcid','Fatty acids for new membranes are built here']];
  w.arenas.forEach((ar,i)=>w.guards.push({x:ar.a+282,y:FLOOR-34,arena:i,value:100,regen:3,label:names[i][0],icon:names[i][1],fact:names[i][2]}));},
 start(ar){const g=guardsIn(ar)[0];if(g)tellOnce('st'+ar.index,g.fact+'. Viruses want to steal its output: protect it!');},
 draw(){for(const g of world.guards){const x=g.x-camera;if(x<-80||x>W+80)continue;const sick=g.value<40;
   rect('#0d2238',x-30,FLOOR-56,60,56);rect(sick?'#ff5d78':'#7cf7df',x-30,FLOOR-56,60,3);rect('#163a54',x-26,FLOOR-50,52,40);
   for(let i=0;i<3;i++){const ph=(clock*1.5+i/3)%1;ctx.globalAlpha=g.value/100;ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(moleculeIcon(g.icon),x-12+ph*30-15,FLOOR-44-ph*30,22,22);ctx.restore();ctx.globalAlpha=1;}
   ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(moleculeIcon('enzyme'),x-14,FLOOR-44,28,28);ctx.restore();
   guardBar(g.x,FLOOR-80,g.value,g.label+' OUTPUT',sick?'#ff9aa8':'#9effc4',sick);}},
 hud(){const ar=world.lock;if(!ar)return '';const g=guardsIn(ar)[0];return g?'Station output '+Math.round(g.value)+'%':'';}};

/* ======================= 6. Membrane: the distress beacon ======================= */
const mainBeacon=ar=>ar.index===world.arenas.length-1;
COMBAT.membrane={family:'miniphage',custom:true,drain:9,oneArena:[1],
 line:'Viruses that could not get through the membrane are piling up outside, and our distress beacon is buried under them. Clear the pad and keep it clear so the beacon can charge.',
 build(w){w.arenas.forEach((ar,i)=>w.guards.push({x:(ar.a+ar.b)/2,y:FLOOR-60,arena:i,value:0,regen:w.arenas.length===1?5.5:13,fail:false,beacon:true,reach:16}));},
 start(ar){ar.spawnT=.4;tellOnce('bcn'+ar.index,!mainBeacon(ar)?'Signal relay '+(ar.index+1)+' of 3. Keep viruses off the pad and it charges by itself.':'The main beacon! Fill it and the cell fires a distress flare for help.',4);},
 update(ar,dt){const g=guardsIn(ar)[0];if(!g)return;
  if(ar.flare!=null){ar.flare+=dt;const t=ar.flare;
   if(!mainBeacon(ar)){if(t>.6){for(const e of enemies)if(e.arena===ar&&e.hp>0){e.hp=1;damageEnemy(e,9,30);}finishArena(ar,ar.index);}return;}
   // the macrophage crawls in and swallows the swarm
   for(const e of enemies)if(e.arena===ar&&e.hp>0&&t>2.4&&macroX(ar)<e.x+40){e.hp=0;e.removed=true;e.dead=.01;e.eaten=1;burst(e.x,e.y-24,'#ffd36b',10);}
   if(t>2.4&&t<2.5)toast('A macrophage answered the distress signal! Macrophages engulf viruses outside the cell.',5);
   if(t>6.4)finishArena(ar,ar.index);return;}
  const alive=enemies.filter(e=>e.arena===ar&&e.hp>0);ar.spawnT-=dt;
  const lvl=world.arenas.length===1?1:ar.index;if(ar.spawnT<=0&&alive.length<3+lvl){const left=Math.random()<.5;spawnInArena(ar,Math.floor(Math.random()*3),left?ar.a+40+Math.random()*60:ar.b-40-Math.random()*60,alive.length);ar.spawnT=2.6-lvl*.4;}
  if(g.value>=100){ar.flare=0;g.done=true;for(const e of enemies)if(e.arena===ar)e.target=null;
   if(!mainBeacon(ar)){rings.push({x:g.x,y:FLOOR,life:.38});burst(g.x,FLOOR-80,'#9effc4',40);tone(980,.3,'triangle');toast('Relay '+(ar.index+1)+' lit! Its signal pulse knocks the viruses back.');}
   else{tone(520,.6,'sawtooth',.03);toast('Beacon charged: the cell fires a chemical distress flare (a chemokine)!',4);}}},
 spawn(e,n){if(n%2===0){const g=guardsIn(e.arena)[0];if(g&&!g.done){e.target=g;e.side=n%4?-1:1;}}},
 draw(){for(const g of world.guards){const x=g.x-camera;if(x<-90||x>W+90)continue;const lit=g.done;
   rect('#2a1440',x-46,FLOOR-8,92,8);rect(lit?'#9effc4':'#ff8fb0',x-46,FLOOR-9,92,2);
   rect('#14233a',x-6,FLOOR-80,12,72);rect(lit?'#9effc4':'#7c8aa8',x-4,FLOOR-78,8,70);
   ctx.fillStyle=lit?'#9effc4':'rgba(255,211,107,'+(.3+.7*g.value/100)+')';ctx.beginPath();ctx.arc(x,FLOOR-88,11+(g.value/100)*4*Math.sin(clock*8)**2,0,7);ctx.fill();
   if(!lit)guardBar(g.x,FLOOR-118,g.value,g.arena<world.arenas.length-1?'RELAY '+(g.arena+1)+' CHARGE':'DISTRESS BEACON',g.drained>0?'#ffb0c0':'#ffd36b',g.drained>0);
   if(!lit&&g.drained>0&&Math.floor(clock*3)%2)text('PAD BLOCKED!',x,FLOOR-132,8,'#ff9aa8','center');}},
 front(){const ar=world.lock;if(!ar||!mainBeacon(ar)||ar.flare==null)return;const t=ar.flare,g=guardsIn(ar)[0],gx=g.x-camera;
  if(t<2.4){const y=FLOOR-90-t*180;ctx.fillStyle='#ffd36b';ctx.beginPath();ctx.arc(gx,y,6,0,7);ctx.fill();for(let i=0;i<6;i++)rect('#ff9a4a',gx-2+(Math.random()-.5)*6,y+8+i*8,3,6);if(t>1.2){ctx.globalAlpha=Math.min(1,(t-1.2)*2)*.5;ctx.fillStyle='#ffd36b';ctx.beginPath();ctx.arc(gx,20,30+(t-1.2)*60,0,7);ctx.fill();ctx.globalAlpha=1;}}
  else drawMacrophage(macroX(ar)-camera,t);},
 hud(){const ar=world.lock;if(!ar)return '';const g=guardsIn(ar)[0];return g?(!mainBeacon(ar)?'Relay ':'Beacon ')+Math.round(g.value)+'%':'';}};
const macroX=ar=>{const t=ar.flare-2.4;return t<2.2?ar.b+200-t*170:t<3?ar.b+200-2.2*170:ar.b+200-2.2*170+(t-3)*260;};
function drawMacrophage(x,t){ctx.save();const R=150,y=FLOOR-90;
 ctx.fillStyle='rgba(255,224,150,.88)';ctx.strokeStyle='#8a5a1a';ctx.lineWidth=4;ctx.beginPath();
 for(let i=0;i<=40;i++){const a=i/40*Math.PI*2,wob=Math.sin(a*5+t*3)*12+(Math.cos(a)<-.5?Math.sin(t*4+a*3)*30:0);ctx.lineTo(x+Math.cos(a)*(R+wob),y+Math.sin(a)*(R*.7+wob));}ctx.closePath();ctx.fill();ctx.stroke();
 ctx.fillStyle='#b07ad8';ctx.strokeStyle='#4a2a6a';ctx.beginPath();ctx.ellipse(x+40,y-10,46,34,.3,0,7);ctx.fill();ctx.stroke();
 for(let i=0;i<7;i++){ctx.fillStyle='#d26a8a';ctx.beginPath();ctx.arc(x-60+i*22,y+40+Math.sin(i*2)*14,6,0,7);ctx.fill();}
 text('MACROPHAGE',x,y-R*.7-14,12,'#fff2c8','center');ctx.restore();}

/* ======================= 4. Golgi: the vesicle train ======================= */
const TRAIN_GAP=36;
COMBAT.golgi={family:'bacteria',targetEvery:2,drain:7,bgSpeed:150,
 line:'The vesicle train is leaving the Golgi, pulled by a motor protein along a microtubule. Bacteria are robbing it! (Some bacteria, like Listeria, really do live inside cells.) Run the roofs, jump the gaps, and knock them off before they pry a vesicle open.',
 failMsg:'bacteria pried a vesicle open. Knock them off the hatches.',
 build(w){w.gaps=[];w.arenas.forEach((ar,i)=>{w.gaps.push([ar.a+262,ar.a+262+TRAIN_GAP]);w.guards.push({x:ar.a+140,y:FLOOR-30,arena:i,value:100,regen:2,hatch:true,cargo:['vesicleOrange','vesicleGold','vesicleOrange'][i]},{x:ar.a+420,y:FLOOR-30,arena:i,value:100,regen:2,hatch:true,cargo:['vesicleGold','vesicleOrange','vesicleGold'][i]});
   if(i<2)w.gaps.push([ar.b+50,ar.b+50+TRAIN_GAP]);});
  w.gaps.push([w.length-300,w.length-300+TRAIN_GAP]);
  for(const g of w.guards){const gap=w.gaps.filter(([a])=>a<g.x).pop(),next=w.gaps.find(([a])=>a>g.x);g.car=x=>x>(gap?gap[1]:0)&&x<(next?next[0]:1e9);}},
 floor(){const segs=[];let from=0;for(const [a,b] of [...world.gaps].sort((x,y)=>x[0]-y[0])){segs.push([from,a]);from=b;}segs.push([from,world.length]);
  for(const [a,b] of segs){const x=a-camera,w=b-a;if(x>W||x+w<0)continue;
   ctx.fillStyle='#2a3a5a';ctx.beginPath();ctx.roundRect?ctx.roundRect(x+2,FLOOR,w-4,46,10):ctx.rect(x+2,FLOOR,w-4,46);ctx.fill();
   rect('#9fd8ff',x+4,FLOOR,w-8,3);rect('#c46a2c',x+4,FLOOR+3,w-8,3);for(let k=24;k<w-24;k+=48){rect('#0d1a2e',x+k,FLOOR+14,26,16);rect('#4aa3ff33',x+k+2,FLOOR+16,22,12);}
   for(let k=30;k<w-20;k+=60){const ph=Math.sin(clock*14+k);ctx.strokeStyle='#ffd36b';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x+k-6+ph*4,H-6);ctx.lineTo(x+k,FLOOR+44);ctx.lineTo(x+k+6-ph*4,H-6);ctx.stroke();}}
  for(let x=-((clock*150+camera)%12);x<W;x+=12){rect(((x+clock*150+camera)/12|0)%2?'#3ddc84':'#9effc4',x,H-6,12,4);}
  for(let i=0;i<10;i++){const y=60+(i*37)%200,x=W-((clock*600+i*170)%(W+200));rect('#ffffff22',x,y,80,1);}},
 draw(){for(const g of world.guards){const x=g.x-camera;if(x<-80||x>W+80)continue;const open=g.value<35;
   ctx.save();ctx.imageSmoothingEnabled=true;ctx.drawImage(moleculeIcon(g.cargo),x-22,FLOOR-48,44,44);ctx.restore();
   rect('#0d1a2e',x-26,FLOOR-6,52,6);rect(open?'#ff5d78':'#9fd8ff',x-26,FLOOR-7,52,2);
   guardBar(g.x,FLOOR-70,g.value,'VESICLE SEAL',open?'#ff9aa8':'#ffd36b',open);}
  rect('#06101ecc',8,H-22,190,13);text('MICROTUBULE TRACK → CELL MEMBRANE',103,H-12,7,'#9effc4','center');},
 hud(){const ar=world.lock;if(!ar)return 'Vesicle train';const gs=guardsIn(ar);return 'Vesicle seals '+gs.map(g=>Math.round(g.value)+'%').join(' · ');}};

/* ======================= 11. DNA: integration siege + UV storm ======================= */
COMBAT.dna={family:'retrovirus',targetEvery:2,drain:7,
 line:'Retroviruses are trying to splice their own genes into our DNA, the way HIV does. Knock them off the integration sites before a viral gene gets written in. Watch the sky later: UV light can fuse two T bases and buckle the DNA.',
 failMsg:'a viral gene was written into the DNA. Knock retroviruses off the integration sites.',
 build(w){w.arenas.forEach((ar,i)=>{w.guards.push({x:ar.a+170,y:FLOOR-6,arena:i,value:100,regen:4,site:true,reach:18});if(i>0)w.guards.push({x:ar.a+400,y:FLOOR-6,arena:i,value:100,regen:4,site:true,reach:18});});w.kinks=[];w.uv=[];},
 start(ar){if(ar.index===2){ar.uvT=2.5;tellOnce('uv','UV storm incoming! UV light fuses neighbouring T bases into a thymine dimer and buckles the DNA. Punch a buckle to repair it.',5);}},
 update(ar,dt){const p=player;
  if(ar.index===2&&ar.wave<ar.waves.length){ar.uvT-=dt;if(ar.uvT<=0&&world.kinks.filter(k=>k.arena===2).length<3){ar.uvT=5.5;world.uv.push({x:clamp(p.x+(Math.random()-.5)*260,ar.a+50,ar.b-50),t:1.1,arena:2});}}
  for(const u of world.uv){u.t-=dt;if(u.t<=0&&!u.hit){u.hit=true;world.kinks.push({x:u.x,arena:u.arena});shake=4;burst(u.x,FLOOR-6,'#c58cff',20);tone(150,.25,'square',.03);}}
  world.uv=world.uv.filter(u=>u.t>-.3);
  const a=p.action;if(a&&a.hit&&!a.kinkChecked&&a.kind!=='shoot'){a.kinkChecked=true;const reach=p.x+p.face*36;const k=world.kinks.find(k=>Math.abs(k.x-reach)<48);if(k){world.kinks.splice(world.kinks.indexOf(k),1);burst(k.x,FLOOR-8,'#9effc4',18);tone(760,.14,'triangle');toast('Repaired! Repair enzymes cut out the fused T T and rebuild that stretch.');}}},
 speed(){return world.kinks.some(k=>Math.abs(k.x-player.x)<30)?.45:1;},
 ready(ar){return !world.kinks.some(k=>k.arena===ar.index);},
 waitMsg:'Punch the buckled DNA to repair the thymine dimers',
 floor(){const y=FLOOR;for(let x=-(camera%24);x<W;x+=24){const wx=x+camera,kink=world.kinks.find(k=>Math.abs(k.x-wx)<22),dy=kink?-8:0;
   rect(['#ff5c6c','#ffd23f','#3ddc84','#4aa3ff'][((wx/24)|0)&3],x+9,y+6+dy,6,26);rect(['#4aa3ff','#3ddc84','#ffd23f','#ff5c6c'][((wx/24)|0)&3],x+9,y+32+dy,6,22);}
  rect('#c9d8ff',0,y,W,6);rect('#6a7fb8',0,y+5,W,2);rect('#c9d8ff',0,H-6,W,6);
  for(const k of world.kinks){const x=k.x-camera;ctx.strokeStyle='#c58cff';ctx.lineWidth=4;ctx.beginPath();ctx.moveTo(x-26,y+2);ctx.lineTo(x-8,y-12);ctx.lineTo(x+8,y-12);ctx.lineTo(x+26,y+2);ctx.stroke();text('T=T',x,y-18,9,Math.floor(clock*4)%2?'#e6c8ff':'#c58cff','center');}},
 draw(){for(const g of world.guards){const x=g.x-camera;if(x<-60||x>W+60)continue;const danger=g.value<40;rect(danger?'#ff5d7866':'#ffd36b44',x-18,FLOOR-2,36,10);text('◆',x,FLOOR+2,10,danger?'#ff5d78':'#ffd36b','center');
   guardBar(g.x,FLOOR-74,100-g.value,'VIRAL GENE INSERTING',danger?'#ff5d78':'#ff9aa8',danger);}
  for(const u of world.uv){if(u.hit)continue;const x=u.x-camera;ctx.fillStyle='rgba(197,140,255,'+(.15+.25*Math.floor(clock*8)%2)+')';ctx.fillRect(x-22,0,44,FLOOR);text('UV!',x,40,10,'#e6c8ff','center');}},
 hud(){const ar=world.lock;if(!ar)return 'DNA bridge';const gs=guardsIn(ar),k=world.kinks.filter(k=>k.arena===ar.index).length;return 'Integration '+Math.round(100-Math.min(...gs.map(g=>g.value)))+'%'+(k?' · Dimers '+k:'');}};

/* ======================= 12. RNA: the poly-A tail run ======================= */
// The escorted mRNA, drawn like a textbook strand: ONE wavy sugar-phosphate backbone with single unpaired bases sticking up
// (A U G C, each with its letter, colors as in the bio-scan diagrams), the 5' cap leading (the ribosome reads 5' to 3', so the
// cap goes in first) and the poly-A tail trailing at the 3' end; the tail shrinks as its value drops.
// The ribosome the mRNA is escorted to: a large subunit on top and a small subunit underneath, the mRNA passing through the
// groove between them (drawn after the strand, so the strand disappears into it), E-P-A tRNA sites in the large subunit,
// and once the message arrives a tRNA in the P site and a new protein chain leaving through the exit tunnel at the top.
function drawRibosome(cx,gy,reading){
 const shape=(parts,fill,edge,shade)=>{ctx.fillStyle=edge;for(const [x,y,rx,ry] of parts){ctx.beginPath();ctx.ellipse(x,y,rx+1.5,ry+1.5,0,0,7);ctx.fill();}
  ctx.fillStyle=fill;for(const [x,y,rx,ry] of parts){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,7);ctx.fill();}
  if(shade){ctx.fillStyle=shade;for(const [x,y,rx,ry] of parts){ctx.beginPath();ctx.ellipse(x,y+ry*.35,rx*.92,ry*.55,0,0,Math.PI);ctx.fill();}}};
 ctx.save();
 // small subunit: a flattened, slightly lumpy body under the groove
 shape([[cx-3,gy+11,25,8],[cx-18,gy+12,9,7],[cx+13,gy+12,10,7]],'#c8435f','#2c0a16','#a8314d');
 // large subunit: a rounded dome over the groove with a central ridge and the exit tunnel at the top
 shape([[cx,gy-32,31,17],[cx-20,gy-25,13,11],[cx+20,gy-25,13,11],[cx-2,gy-46,16,9]],'#e2566f','#2c0a16','#c43f5a');
 ctx.fillStyle='#ff8fa3';for(const [dx,dy,r] of [[-14,-40,2.5],[8,-46,2],[20,-34,2.5],[-24,-30,2],[2,-30,1.8]]){ctx.beginPath();ctx.arc(cx+dx,gy+dy,r,0,7);ctx.fill();}
 ctx.fillStyle='#2c0a16';ctx.beginPath();ctx.ellipse(cx,gy-54,4,2.5,0,0,7);ctx.fill(); // exit tunnel
 // E, P, A tRNA sites along the bottom of the large subunit, right over the codons
 const sites=[-17,0,17];for(const d of sites){ctx.fillStyle='#2c0a16';ctx.fillRect(cx+d-6,gy-34,12,16);ctx.fillStyle='#8f2440';ctx.fillRect(cx+d-5,gy-33,10,15);}
 ['E','P','A'].forEach((l,i)=>text(l,cx+sites[i],gy-37,6,'#ffe0e7','center'));
 if(reading){ // a tRNA docked in the P site and the new protein chain leaving through the exit tunnel
  rect('#2a0d18',cx-3,gy-32,6,16);rect('#b48cff',cx-2,gy-31,4,14);rect('#ffd36b',cx-2,gy-31,4,3);
  const n=1+Math.floor((clock*1.4)%7);const col=['#ffd36b','#7cf7df','#ff9f43','#9effc4','#ffb3c7','#8fb8ff','#ffe08a'];
  for(let i=0;i<n;i++){const ax=cx+Math.sin(i*1.2+clock*1.5)*4,ay=gy-60-i*6;ctx.fillStyle='#1a1030';ctx.beginPath();ctx.arc(ax,ay,3.5,0,7);ctx.fill();ctx.fillStyle=col[i];ctx.beginPath();ctx.arc(ax,ay,2.7,0,7);ctx.fill();}
  text('new protein',cx-12,gy-74,6,'#ffe08a','right');}
 ctx.restore();
 text('RIBOSOME',cx,gy-66-(reading?40:0),9,'#ffd9a8','center');
 text('large subunit',cx-36,gy-46,6,'#ffc2cf','right');text('small subunit',cx-30,gy+22,6,'#ffc2cf','right');
}
function drawMRNA(cx,y,value){
 const BASE={A:'#e8505b',U:'#a86cff',G:'#3fae7a',C:'#3d7bf0'},seq='AUGGCUUAA',step=11,capX=Math.round(cx+62);
 const tail=Math.max(1,Math.round(value/100*9)),n=seq.length+tail,left=capX-8-n*step;
 const wy=(xx)=>y+Math.sin((xx+clock*26)/11)*2.2;
 // backbone
 ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
 for(const [w,c] of [[5,'#2a1650'],[3,'#c9a8ff']]){ctx.strokeStyle=c;ctx.lineWidth=w;ctx.beginPath();for(let xx=left;xx<=capX-6;xx+=2)xx===left?ctx.moveTo(xx,wy(xx)):ctx.lineTo(xx,wy(xx));ctx.stroke();}
 ctx.restore();
 // bases: coding part right behind the cap, poly-A tail after it
 for(let i=0;i<n;i++){const b=i<seq.length?seq[i]:'A',bx=capX-12-i*step,by=wy(bx),tailB=i>=seq.length;
  rect('#f3e6ff',bx-1,by-1,2,2);                              // phosphate/sugar node on the backbone
  rect('#1a1030',bx-5,by-17,10,15);rect(BASE[b],bx-4,by-16,8,13); // the base sticking up from the backbone
  if(tailB)rect('#ffd36b',bx-4,by-16,8,2);                      // tail adenines get a gold top, so the shrinking tail reads at a glance
  text(b,bx,by-6,7,'#ffffff','center');}
 // 5' cap (7-methylguanosine) at the leading end
 const cyy=wy(capX);ctx.fillStyle='#1a1030';ctx.beginPath();ctx.arc(capX,cyy-4,9,0,7);ctx.fill();ctx.fillStyle='#ffb347';ctx.beginPath();ctx.arc(capX,cyy-4,7.5,0,7);ctx.fill();
 text('CAP',capX,cyy-2,6,'#3a1a00','center');
 text("5'",capX+15,cyy+3,7,'#ffe0b0','center');text("3'",left-7,wy(left)+3,7,'#ffe0b0','center');
 text('mRNA',capX-12-((seq.length-1)*step)/2,y-28,8,'#e8f6ff','center');
 if(tail>1)text('poly-A tail',capX-12-(seq.length+(tail-1)/2)*step,y+12,6,'#ffd36b','center');
}

COMBAT.rna={family:'miniphage',targetEvery:2,drain:6,oneArena:[2,3,3,4],
 line:'Escort this mRNA from the nuclear pore to a ribosome. Its poly-A tail is its clock: it shortens over time, and viruses chew it when they reach it. The longer the tail, the longer the message lasts. Keep them off it!',
 failMsg:'the poly-A tail ran out and the mRNA broke down. Keep viruses off the message.',
 build(w){w.mrna={x:120,y:FLOOR-24,arena:'any',value:100,regen:0,fail:false,reach:26,delivered:false,max:100};w.guards.push(w.mrna);w.ribosomeX=w.length-260;},
 tick(dt){this.move(dt);},
 update(ar,dt){const m=world.mrna;if(m.value<=0){m.value=0;softFail(ar,this.failMsg);m.value=70;}},
 rewind(){world.mrna.value=Math.max(world.mrna.value,70);},
 move(dt){const m=world.mrna,p=player;if(m.delivered)return;
  m.value=Math.max(0,m.value-.35*dt);
  const chewed=enemies.some(e=>e.siph&&e.target===m&&e.hp>0);let limit=Math.min(world.ribosomeX,p.x+90);
  for(const ar of world.arenas)if(ar.state!=='done'&&m.x<ar.b)limit=Math.min(limit,ar.state==='fight'?ar.b-70:ar.a+40);
  if(!chewed&&m.x<limit)m.x=Math.min(limit,m.x+42*dt);
  if(m.x>=world.ribosomeX-2){m.delivered=true;m.done=true;burst(m.x,FLOOR-40,'#9effc4',30);tone(880,.3,'triangle');toast('Delivered! The ribosome is reading the mRNA and building its protein.',4);}},
 terminalBlock(){return world.mrna.delivered?null:'Bring the mRNA to the ribosome first';},
 draw(){const m=world.mrna,x=m.x-camera,y=FLOOR-26;
  // nuclear pore at the start, ribosome at the end
  const px=60-camera;if(px>-80){ctx.strokeStyle='#7c4fd0';ctx.lineWidth=12;ctx.beginPath();ctx.arc(px,FLOOR,70,Math.PI,0);ctx.stroke();text('NUCLEAR PORE',px,FLOOR-82,8,'#d8c4ff','center');}
  drawMRNA(x,y,m.value);
  const rx=world.ribosomeX-camera;if(rx<W+80&&rx>-120)drawRibosome(rx+16,y,m.delivered);
  if(!m.delivered)guardBar(m.x,FLOOR-74,m.value,'POLY-A TAIL',m.value<30?'#ff9aa8':'#ffd36b',m.value<30);},
 hud(){return world.mrna.delivered?'mRNA delivered':'Poly-A tail '+Math.round(world.mrna.value)+'%';}};

/* ---------- First-person shooter zones: Ribosome and Mitosis ----------
   A fixed-position first-person view. Targets come toward you from the far end of a tunnel.
   Aim with the mouse, the arrow keys or the touch D-pad; fire with a click, Z / Space, or the B button.
   On a touchscreen, tapping a spot aims and fires there.
   Three stages, each worth one mission capsule; then the station's bio-scan, then the next zone.
   Rangers can't lose: if too much gets through, a soft fail rewinds the stage with a hint.

   Ribosome: read an mRNA on a real codon wheel (center out) to build an interferon missile.
             Each missile loads rockets; run out and you translate another one.
   Mitosis:  a growth switch is stuck ON (an oncogene). Laser the tumor cells, spare the healthy ones. */
const SHOOTERS={};
const SH_HOR=150,SH_GROUND=300;
function shProj(lx,z){const p=clamp(1-z,0,1.2);return {x:320+lx*(30+300*p),y:SH_HOR+(SH_GROUND-SH_HOR)*p,s:.16+1.55*p*p,p};}
function shooterSetup(w){const def=SHOOTERS[ranger.id];if(!def)return false;
 w.arenas=[];w.platforms=[];w.gaps=[];
 w.shooter={def,kind:ranger.id,stage:0,phase:'intro',aim:{x:320,y:190},targets:[],shots:[],fx:[],breaches:0,ammo:0,t:0,mistakes:0,hold:{},beam:null};
 w.mode={line:def.line,hud:()=>shooterHUD()};shooterPointer();def.stageIntro(w.shooter,0);return true;}
function shooterHUD(){const s=world.shooter;if(!s)return '';const N=s.def.stages||3;if(N===1)return s.def.hud?s.def.hud(s):'';return 'Stage '+Math.min(N,s.stage+1)+'/'+N+(s.def.hud?' · '+s.def.hud(s):'');}

/* pointer: aim follows the mouse; a click or a tap fires (or picks on the codon wheel) */
let shPointerOn=false;
function shooterPointer(){if(shPointerOn||!canvas.addEventListener)return;shPointerOn=true;
 const at=e=>{const r=canvas.getBoundingClientRect();return {x:(e.clientX-r.left)/r.width*W,y:(e.clientY-r.top)/r.height*H};};
 canvas.addEventListener('pointermove',e=>{const s=world?.shooter;if(!s||mode!=='play')return;const p=at(e);s.aim.x=p.x;s.aim.y=p.y;s.pointer=true;});
 canvas.addEventListener('pointerdown',e=>{const s=world?.shooter;if(!s||mode!=='play')return;e.preventDefault();const p=at(e);s.aim.x=p.x;s.aim.y=p.y;s.pointer=true;s.held=true;shooterPress(s,true);});
 for(const n of ['pointerup','pointercancel','pointerleave'])canvas.addEventListener(n,()=>{const s=world?.shooter;if(s)s.held=false;});}
function shooterPress(s,byPointer){if(s.phase==='intro'||s.phase==='card'){s.def.begin(s);return;}if(s.phase==='station'){openMissionPuzzle();return;}if(s.def.press)s.def.press(s,byPointer);}

function shooterStep(dt){const s=world.shooter;s.t+=dt;
 if(world.terminal.done){loadZone(zone+1);return;}
 // arrow keys / D-pad move the crosshair (the codon wheel uses them to pick instead)
 if(s.def.control){if(s.phase==='fight')s.def.control(s,dt);}
 else if(!s.def.keysPick||s.phase!=='build'){const mx=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft')),my=Number(keys.has('ArrowDown'))-Number(keys.has('ArrowUp'));if(mx||my){s.pointer=false;s.aim.x=clamp(s.aim.x+mx*330*dt,16,W-16);s.aim.y=clamp(s.aim.y+my*330*dt,30,H-20);}}
 else s.def.keysPick(s,dt);
 if(taps.has('KeyZ')||taps.has('Space')||taps.has('KeyX')||(taps.has('KeyE')&&s.phase==='station'))shooterPress(s,false);
 s.def.update(s,dt);s.hudT=(s.hudT||0)-dt;if(s.hudT<=0){s.hudT=.25;updateHUD();}
 for(const f of s.fx)f.t+=dt;s.fx=s.fx.filter(f=>f.t<f.dur);
 for(const m of particles){m.life-=dt;m.x+=m.vx*dt;m.y+=m.vy*dt;m.vy+=250*dt;}particles=particles.filter(m=>m.life>0);shake=Math.max(0,shake-dt*22);}
function shooterStageClear(s){const N=s.def.stages||3;const c=world.cells[s.stage];if(c&&!c.taken){c.taken=true;c.hidden=false;run.score+=300;const [name,,fact]=MOLECULES[ranger.id][zone];toast(name+' '+(s.stage+1)+'/3 — '+fact,4);}
 if(s.stage+1>=N)for(const r of world.cells)if(r&&!r.taken){r.taken=true;r.hidden=false;run.score+=300;}   // short missions (stages:1) hand over every sample at the end
 tone(660,.2,'triangle');s.stage++;s.targets=[];s.shots=[];s.breaches=0;
 if(s.stage>=N){s.phase='station';toast((N===3?'All three stages clear!':'Line complete!')+' Fire (or press E) to run the station bio-scan.',5);}else{s.phase='card';s.def.stageIntro(s,s.stage);}updateHUD();}
function shooterBreach(s,why){s.breaches++;shake=8;s.fx.push({kind:'flash',t:0,dur:.35,color:'#ff2d55'});tone(110,.25,'sawtooth',.03);
 if(s.breaches>=3){run.retries++;s.def.rewind(s);s.breaches=0;world.rewind=1.4;toast('◀◀ REWIND — '+why,5);}else toast('Breach '+s.breaches+'/3 — '+why,3);updateHUD();}

/* ---------- drawing ---------- */
function shooterBackdrop(rgb){const g=ctx;
 if(environment&&environment.width){const bgW=H*environment.width/environment.height;g.globalAlpha=.4;g.drawImage(environment,(W-bgW)/2,0,bgW,H);g.globalAlpha=1;}
 const grd=g.createRadialGradient(320,SH_HOR,8,320,SH_HOR,430);grd.addColorStop(0,'rgba(8,16,34,.15)');grd.addColorStop(1,'rgba(4,7,18,.9)');g.fillStyle=grd;g.fillRect(0,0,W,H);
 for(let i=0;i<9;i++){const z=1-((i/9+clock*.09)%1),q=shProj(0,z),rw=30+300*q.p+40,rh=(q.y-SH_HOR)+60*q.p+14;g.strokeStyle='rgba('+rgb+','+(.08+.3*q.p)+')';g.lineWidth=1+2*q.p;g.beginPath();g.ellipse(320,SH_HOR+(q.y-SH_HOR)*.35,rw,rh,0,0,7);g.stroke();}
 g.strokeStyle='rgba('+rgb+',.18)';g.lineWidth=1;for(let i=-6;i<=6;i++){g.beginPath();g.moveTo(320,SH_HOR);g.lineTo(320+i*120,H);g.stroke();}}
function shooterCrosshair(s,color){const {x,y}=s.aim,k=1+.15*Math.sin(clock*8);ctx.strokeStyle=color;ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,11*k,0,7);ctx.moveTo(x-20,y);ctx.lineTo(x-7,y);ctx.moveTo(x+7,y);ctx.lineTo(x+20,y);ctx.moveTo(x,y-20);ctx.lineTo(x,y-7);ctx.moveTo(x,y+7);ctx.lineTo(x,y+20);ctx.stroke();rect('#ffffff',x-1,y-1,2,2);}
function shooterDraw(){const s=world.shooter;s.def.draw(s);
 for(const p of particles){ctx.globalAlpha=clamp(p.life/p.max,0,1);rect(p.color,p.x,p.y,3,3);}ctx.globalAlpha=1;
 for(const f of s.fx)if(f.kind==='flash'){ctx.fillStyle=f.color;ctx.globalAlpha=.35*(1-f.t/f.dur);ctx.fillRect(0,0,W,H);ctx.globalAlpha=1;}
 // breaches and stage pips
 if(s.phase!=='build'){rect('#06101ecc',8,H-30,s.def.noBreach?72:206,22);for(let i=0;i<3;i++){ctx.strokeStyle='#9fffea';ctx.lineWidth=2;ctx.beginPath();ctx.arc(22+i*20,H-19,6,0,7);ctx.stroke();if(world.cells[i]?.taken){ctx.fillStyle=ranger.color;ctx.fill();}}
 if(!s.def.noBreach){text('BREACH',92,H-15,8,'#ffb0c0');for(let i=0;i<3;i++)rect(i<s.breaches?'#ff2d55':'#26364f',140+i*22,H-23,16,8);}}
 if(s.phase==='station'){shooterCard([(s.def.stages||3)===3?'ALL THREE STAGES CLEAR':'LINE COMPLETE','Fire, tap or press E to run the station bio-scan.'],'#9effc4');}
 if(world.rewind>0){world.rewind-=1/60;const k=world.rewind/1.4;ctx.fillStyle='rgba(20,10,40,'+(.35*k)+')';ctx.fillRect(0,0,W,H);text('◀◀ REWIND',W/2,H/2-30,22,'#ffffff','center');}}
function shooterCard(lines,color,y=110){const w=Math.max(...lines.map((l,i)=>(i?7.2:10)*l.length))+40,h=30+lines.length*18;rect('#06101ef0',W/2-w/2,y,w,h);rect(color,W/2-w/2,y,w,3);lines.forEach((l,i)=>text(l,W/2,y+26+i*18,i?9:12,i?'#e8f6ff':color,'center'));}
function wrapText(str,max){const out=[''];for(const w of str.split(' ')){if((out.at(-1)+' '+w).trim().length>max)out.push(w);else out[out.length-1]=(out.at(-1)+' '+w).trim();}return out;}

/* ======================= RIBOSOME: codon wheel → interferon missile ======================= */
const AA_LETTERS='FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG';   // the standard genetic code, bases in U C A G order
const AA_NAMES={F:'Phe',L:'Leu',S:'Ser',Y:'Tyr','*':'STOP',C:'Cys',W:'Trp',P:'Pro',H:'His',Q:'Gln',R:'Arg',I:'Ile',M:'Met',T:'Thr',N:'Asn',K:'Lys',V:'Val',A:'Ala',D:'Asp',E:'Glu',G:'Gly'};
const BASES='UCAG';
const WHEEL=(()=>{const codons=[];for(let i=0;i<64;i++)codons.push({codon:BASES[i>>4]+BASES[(i>>2)&3]+BASES[i&3],aa:AA_LETTERS[i]});
 const groups=[];for(let i=0;i<64;i++){const g=groups.at(-1);if(g&&g.aa===codons[i].aa&&(g.start>>2)===(i>>2))g.end=i;else groups.push({start:i,end:i,aa:codons[i].aa});}
 return {codons,groups,aaOf:c=>codons.find(x=>x.codon===c)?.aa};})();
const WH={x:180,y:190,r:[0,24,52,116,164]};   // the 3rd ring gets the most room: 64 letters have to fit around it
const whAng=i=>-Math.PI/2+i*Math.PI*2/64;
function wheelGroupAt(x,y){const dx=x-WH.x,dy=y-WH.y,d=Math.hypot(dx,dy);if(d<WH.r[1]||d>WH.r[4]+6)return -1;let a=Math.atan2(dy,dx)+Math.PI/2;if(a<0)a+=Math.PI*2;const i=Math.floor(a/(Math.PI*2/64))%64;return WHEEL.groups.findIndex(g=>i>=g.start&&i<=g.end);}
const MISSILES=[
 [['AUG','ACU','AAU','AAA','UAA'],['AUG','ACC','AAC','AAG','UGA']],
 [['AUG','ACA','AAU','AAA','UGU','CUU','UAG'],['AUG','ACG','AAC','AAG','UGC','CUC','UAA']],
 [['AUG','ACU','AAC','AAA','UGU','UUA','CUG','CAA','UGA'],['AUG','ACC','AAU','AAG','UGC','CUA','CUU','CAG','UAA']]];
const RIBO_WAVES=[{count:8,every:1.5,speed:.1,zig:0},{count:12,every:1.05,speed:.12,zig:.35},{count:22,wall:true,speed:.055,zig:.15}];
SHOOTERS.ribosome={
 line:'A swarm of virions is massing to swamp the cell! Infected cells really do fight back with a protein called interferon. Read the mRNA on the codon wheel to build an interferon missile, then fire it at the swarm.',
 stageIntro(s,i){s.phase='card';s.card=[['STAGE '+(i+1)+' OF 3',i===2?'THE WAVE: the swarm comes all at once':i===1?'Faster virions, weaving as they come':'Virions incoming'],'Build an interferon missile first: read each codon on the wheel, from the center out.'];s.builds=0;},
 begin(s){s.phase='build';this.newBuild(s);this.spawnWave(s);},
 newBuild(s){const v=MISSILES[s.stage][s.builds%2];s.build={seq:v,pos:0,sel:s.build?.sel??0,wrong:0,chain:[],shake:0,done:0};s.builds++;s.phase='build';},
 spawnWave(s){const w=RIBO_WAVES[s.stage];s.targets=[];s.spawnT=0;s.toSpawn=w.wall?0:w.count;
  if(w.wall)for(let i=0;i<w.count;i++)s.targets.push({lx:-.9+(i%8)*.26+((i>>3)%2)*.12,z:1+((i>>3))*.06,hp:1,ph:i,zig:w.zig,speed:w.speed});},
 rewind(s){this.spawnWave(s);s.ammo=Math.max(s.ammo,6);},
 keysPick(s,dt){const b=s.build;for(const [k,d] of [['ArrowRight',1],['ArrowLeft',-1]]){if(keys.has(k)){s.hold[k]=(s.hold[k]||0)+dt;if(taps.has(k)||s.hold[k]>.35&&(s.hold[k]-.35)%.1<dt){b.sel=(b.sel+d+WHEEL.groups.length)%WHEEL.groups.length;s.pointer=false;tone(500,.03,'square',.01);}}else s.hold[k]=0;}
  for(const [k,d] of [['ArrowDown',1],['ArrowUp',-1]])if(taps.has(k)){const q=(WHEEL.groups[b.sel].start>>4),nq=(q+d+4)%4;b.sel=WHEEL.groups.findIndex(g=>g.start>>4===nq);s.pointer=false;tone(420,.03,'square',.01);}},
 press(s,byPointer){if(s.phase==='build'){const b=s.build;if(b.done)return;
   if(byPointer||s.pointer){const g=wheelGroupAt(s.aim.x,s.aim.y);if(g<0)return;b.sel=g;}
   const want=WHEEL.aaOf(b.seq[b.pos]),got=WHEEL.groups[b.sel].aa;
   if(got===want){b.chain.push(want);b.pos++;b.wrong=0;tone(560+b.pos*60,.08,'triangle');
    if(want==='*'){b.done=.01;tone(880,.3,'triangle');toast('STOP codon: the ribosome releases the finished interferon. Missile loaded!',3);}}
   else{b.wrong++;b.shake=.3;s.mistakes++;tone(110,.15,'sawtooth',.03);const c=b.seq[b.pos];
    toast(b.wrong===1?'Not '+AA_NAMES[got]+'. Start at the center: find the 1st letter, '+c[0]+'.':b.wrong===2?'Inner ring '+c[0]+', then the 2nd letter, '+c[1]+', in the middle ring.':'Then the 3rd letter, '+c[2]+', on the outer ring: '+c+' codes for '+AA_NAMES[want]+'.',4);}
   return;}
  if(s.phase==='fight'){if(s.ammo<=0){toast('Out of interferon! Translate another missile.');return;}s.ammo--;s.shots.push({x0:320,y0:H-30,x1:s.aim.x,y1:s.aim.y,t:0,dur:.22});tone(300,.12,'sawtooth',.02);updateHUD();}},
 update(s,dt){
  if(s.phase==='build'){const b=s.build;b.shake=Math.max(0,b.shake-dt);if(s.pointer){const g=wheelGroupAt(s.aim.x,s.aim.y);if(g>=0)b.sel=g;}
   if(b.done){b.done+=dt;if(b.done>1.3){s.ammo+=12;s.phase='fight';toast('Fire interferon at the virions! (aim and click, or arrows + Z)',3);updateHUD();}}return;}
  if(s.phase!=='fight')return;const w=RIBO_WAVES[s.stage];
  if(s.toSpawn>0){s.spawnT-=dt;if(s.spawnT<=0){s.spawnT=w.every;s.toSpawn--;s.targets.push({lx:(Math.random()*2-1)*.85,z:1,hp:1,ph:Math.random()*6,zig:w.zig,speed:w.speed*(.85+Math.random()*.3)});}}
  for(const t of s.targets){if(t.hp<=0)continue;t.z-=t.speed*dt;t.ph+=dt;t.lx=clamp(t.lx+Math.sin(t.ph*2)*t.zig*dt,-1,1);
   if(t.z<=0){t.hp=0;for(const o of s.targets)o.z=Math.min(1.1,o.z+.25);shooterBreach(s,'virions reached the cell. Hit them while they are far away.');return;}}
  for(const sh of s.shots){sh.t+=dt;if(sh.t>=sh.dur&&!sh.boom){sh.boom=true;s.fx.push({kind:'boom',x:sh.x1,y:sh.y1,t:0,dur:.35});shake=3;tone(90,.15,'square',.03);
    for(const t of s.targets){if(t.hp<=0)continue;const q=shProj(t.lx,t.z),cy=q.y-26*q.s;if(Math.hypot(q.x-sh.x1,cy-sh.y1)<40+22*q.s){t.hp=0;burst(q.x,cy,'#ffd36b',14);run.score+=50;}}}}
  s.shots=s.shots.filter(x=>x.t<x.dur+.05);
  const alive=s.targets.some(t=>t.hp>0);
  if(!alive&&s.toSpawn<=0){shooterStageClear(s);return;}
  if(s.ammo<=0&&!s.shots.length&&alive){this.newBuild(s);toast('Out of interferon: translate another missile. The virions hold back while you work.',4);}},
 hud(s){return s.phase==='build'?'Codon '+Math.min(s.build.pos+1,s.build.seq.length)+'/'+s.build.seq.length:'Interferon ×'+s.ammo;},
 draw(s){shooterBackdrop('255,154,74');
  const order=s.targets.filter(t=>t.hp>0).sort((a,b)=>b.z-a.z);
  for(const t of order){const q=shProj(t.lx,t.z),art=atlases.miniphage?.[Math.floor(t.ph*4)%2];ctx.globalAlpha=Math.min(1,(1-t.z)*3+.2);if(art&&art.width!==undefined){ctx.save();ctx.imageSmoothingEnabled=false;ctx.drawImage(art,q.x-64*q.s,q.y-102*q.s,128*q.s,112*q.s);ctx.restore();}else{ctx.fillStyle='#c58cff';ctx.beginPath();ctx.arc(q.x,q.y-26*q.s,20*q.s,0,7);ctx.fill();}ctx.globalAlpha=1;}
  for(const sh of s.shots){const k=Math.min(1,sh.t/sh.dur),x=lerpN(sh.x0,sh.x1,k),y=lerpN(sh.y0,sh.y1,k)-Math.sin(k*Math.PI)*30;ctx.fillStyle='#ffd36b';ctx.beginPath();ctx.arc(x,y,5*(1.4-k),0,7);ctx.fill();rect('#ff9a4a',x-2,y+4,4,8);}
  for(const f of s.fx)if(f.kind==='boom'){const k=f.t/f.dur;ctx.fillStyle='rgba(255,211,107,'+(1-k)+')';ctx.beginPath();ctx.arc(f.x,f.y,10+50*k,0,7);ctx.fill();ctx.strokeStyle='rgba(255,255,255,'+(1-k)+')';ctx.lineWidth=3;ctx.beginPath();ctx.arc(f.x,f.y,14+60*k,0,7);ctx.stroke();text('IFN',f.x,f.y+4,9,'#3a1d00','center');}
  // the launcher: a ribosome cannon
  const lx=320,ly=H-6;ctx.fillStyle='#ff8a5c';ctx.strokeStyle='#5a1d0c';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(lx,ly,70,34,0,Math.PI,0);ctx.fill();ctx.stroke();ctx.fillStyle='#ffb38a';ctx.beginPath();ctx.ellipse(lx,ly-30,40,22,0,Math.PI,0);ctx.fill();ctx.stroke();
  for(let i=0;i<Math.min(12,s.ammo);i++)rect('#ffd36b',lx-66+i*11,ly-8,8,6);text('INTERFERON ×'+s.ammo,lx,ly-58,9,'#ffe1a8','center');
  if(s.phase==='fight'||s.phase==='station')shooterCrosshair(s,'#ffd36b');
  if(s.phase==='build')this.drawWheel(s);
  if(s.phase==='card')shooterCard(s.card[0],'#ffd36b',96),text(s.card[1],W/2,H-128,9,'#e8f6ff','center'),text('Fire, tap or press Z to start',W/2,H-110,9,'#ffd36b','center');},
 drawWheel(s){const b=s.build,g=ctx,{x,y,r}=WH,sh=b.shake?Math.sin(clock*80)*3:0;
  rect('#050c1aee',0,0,W,H);
  const sel=WHEEL.groups[b.sel],path=new Set();for(let i=sel.start;i<=sel.end;i++)path.add(i);
  const want=b.seq[b.pos],wi=WHEEL.codons.findIndex(c=>c.codon===want),hint=b.wrong;
  const ring=(r0,r1,from,to,fill,stroke)=>{g.beginPath();g.arc(x+sh,y,r1,whAng(from),whAng(to+1));g.arc(x+sh,y,r0,whAng(to+1),whAng(from),true);g.closePath();g.fillStyle=fill;g.fill();g.strokeStyle=stroke;g.lineWidth=1;g.stroke();};
  const baseCol={U:'#c58cff',C:'#4aa3ff',A:'#ff5c6c',G:'#3ddc84'};
  for(let q=0;q<4;q++){const on=[...path].some(i=>i>>4===q),h=hint>=1&&wi>>4===q;ring(r[0]+6,r[1],q*16,q*16+15,on?baseCol[BASES[q]]:h?'#ffd36b':baseCol[BASES[q]]+'66','#06101e');const a=whAng(q*16+8);text(BASES[q],x+sh+Math.cos(a)*15,y+Math.sin(a)*15+4,11,'#ffffff','center');}
  for(let k=0;k<16;k++){const on=[...path].some(i=>i>>2===k),h=hint>=2&&wi>>2===k;ring(r[1],r[2],k*4,k*4+3,on?baseCol[BASES[k&3]]:h?'#ffd36b':baseCol[BASES[k&3]]+'55','#06101e');const a=whAng(k*4+2);text(BASES[k&3],x+sh+Math.cos(a)*38,y+Math.sin(a)*38+3,9,'#ffffff','center');}
  for(let i=0;i<64;i++){const on=path.has(i),h=hint>=3&&i===wi;ring(r[2],r[3],i,i,on?baseCol[BASES[i&3]]:h?'#ffd36b':baseCol[BASES[i&3]]+'44','#06101e');const a=whAng(i+.5);{const rr=on?102:99;g.save();g.translate(x+sh+Math.cos(a)*rr,y+Math.sin(a)*rr);g.rotate(a+(Math.sin(a)>0?-Math.PI/2:Math.PI/2));text(BASES[i&3],0,4,on?12:10,'#ffffff','center');/* upright on the bottom half too */g.restore();}}
  WHEEL.groups.forEach((gr,n)=>{const on=n===b.sel,h=hint>=3&&wi>=gr.start&&wi<=gr.end;ring(r[3],r[4],gr.start,gr.end,on?'#ffd36b':h?'#ffd36b88':gr.aa==='*'?'#5a1424':'#14243a','#06101e');const a=whAng((gr.start+gr.end+1)/2);g.save();g.translate(x+sh+Math.cos(a)*140,y+Math.sin(a)*140);g.rotate(a+(Math.cos(a)<0?Math.PI:0));text(AA_NAMES[gr.aa],0,3,gr.end>gr.start?10:8,on?'#1a1000':gr.aa==='*'?'#ffb0c0':'#e8f6ff','center');g.restore();});
  g.fillStyle='#050c1a';g.beginPath();g.arc(x+sh,y,6,0,7);g.fill();
  // right panel: the mRNA, the growing protein, instructions
  const px=354,Y=58;text('BUILD THE INTERFERON MISSILE',px,Y+40,11,'#ffd36b');text('Stage '+(s.stage+1)+' of 3 · real interferon-β starts M-T-N-K-C-L-L-Q',px,Y+54,8,'#a9c7d8');
  text('mRNA',px,Y+78,9,'#e8f6ff');const cs=Math.min(31,(W-px-52)/b.seq.length);b.seq.forEach((c,i)=>{const cx=px+44+i*cs,cur=i===b.pos;rect(cur?'#ffd36b':i<b.pos?'#26364f':'#14243a',cx-1,Y+66,cs-2,16);text(c,cx+cs/2-1.5,Y+78,cs<29?8:9,cur?'#1a1000':i<b.pos?'#6c88a0':'#e8f6ff','center');});
  if(b.pos<b.seq.length)text('▲',px+44+b.pos*cs+cs/2-2,Y+93,9,'#ffd36b','center');
  text('PROTEIN',px,Y+114,9,'#e8f6ff');const ps=Math.min(30,(W-px-84)/b.seq.length);b.chain.forEach((a,i)=>{const cx=px+70+i*ps;ctx.fillStyle=a==='*'?'#ff5c6c':['#3ddc84','#4aa3ff','#ff9f43','#c58cff'][i%4];ctx.beginPath();ctx.arc(cx,Y+110,Math.min(12,ps/2-1),0,7);ctx.fill();text(a==='*'?'■':AA_NAMES[a],cx,Y+113,ps<28?6:7,'#06101e','center');if(i)rect('#e8f6ff',cx-ps/2-1,Y+109,3,2);});
  const tips=['Read from the CENTER OUT:','1. inner ring = 1st letter','2. middle ring = 2nd letter','3. outer letters = 3rd letter','4. the amino acid is on the rim','A STOP codon finishes the protein.'];tips.forEach((t,i)=>text(t,px,Y+140+i*14,i?9:10,i?'#cfe4f0':'#ffd36b'));
  if(touchUI.on)text('Tap the amino acid on the rim',px,Y+230,8,'#a9c7d8');else{text('Mouse: click the amino acid on the rim',px,Y+226,8,'#a9c7d8');text('Keys: ← → pick · ↑ ↓ jump a quarter · Z confirm',px,Y+238,8,'#a9c7d8');}
  text('Selected: '+AA_NAMES[sel.aa]+'  ('+[...path].map(i=>WHEEL.codons[i].codon).join(', ')+')',px,Y+258,9,'#ffd36b');
  if(b.done){ctx.globalAlpha=Math.min(1,b.done*2);shooterCard(['MISSILE LOADED','Interferon: Met-'+b.chain.filter(a=>a!=='*'&&a!=='M').map(a=>AA_NAMES[a]).join('-')+' (the real protein is 187 amino acids long)'],'#9effc4',150);ctx.globalAlpha=1;}}};
const lerpN=(a,b,t)=>a+(b-a)*t;

/* ======================= MITOSIS: stuck growth switch → tumor cells ======================= */
const TUMOR_STAGES=[
 {tumor:5,healthy:6,divide:0,speed:.06,feature:'nucleus',guide:['TELL THEM APART: THE NUCLEUS','Tumor cells often have a huge, dark nucleus.','Healthy cells have a small, round one.']},
 {tumor:7,healthy:7,divide:11,speed:.07,feature:'shape',guide:['TELL THEM APART: THE SHAPE','Tumor cells are lumpy and irregular, and they pile up.','Healthy cells are smooth and evenly sized.']},
 {tumor:8,healthy:8,divide:6,speed:.08,feature:'all',guide:['OUT OF CONTROL','The stuck switch makes tumor cells divide again and again.','Remove them before they multiply. Spare the healthy cells!']}];
SHOOTERS.mitosis={
 line:'The virus jammed the cell’s growth switch ON. Cells call that an oncogene: like a gas pedal stuck to the floor. Cells are dividing out of control and tumor cells are forming. Laser the tumor cells and spare the healthy ones!',
 stageIntro(s,i){s.phase='card';},
 begin(s){s.phase='fight';this.spawnStage(s);},
 spawnStage(s){const c=TUMOR_STAGES[s.stage];s.targets=[];s.queue=[];for(let i=0;i<c.tumor;i++)s.queue.push(true);for(let i=0;i<c.healthy;i++)s.queue.push(false);s.queue.sort(()=>Math.random()-.5);s.spawnT=0;},
 rewind(s){this.spawnStage(s);},
 makeCell(s,tumor,lx,z){const c=TUMOR_STAGES[s.stage];return {tumor,lx:lx??(Math.random()*2-1)*.85,z:z??1,hp:tumor?2:1,seed:Math.random()*100,ph:Math.random()*6,div:c.divide?c.divide*(.6+Math.random()*.6):0,vx:(Math.random()-.5)*.18,hurt:0,split:0};},
 press(s){if(s.phase!=='fight')return;const t=this.cellAt(s,s.aim.x,s.aim.y);s.beam={x:s.aim.x,y:s.aim.y,t:0};tone(1200,.06,'square',.015);
  if(!t)return;if(t.tumor){t.hp--;t.hurt=.2;burst(...this.center(t),'#c58cff',10);if(t.hp<=0){burst(...this.center(t),'#ffd36b',18);run.score+=60;tone(220,.12,'square',.02);}}
  else{t.hurt=.4;s.mistakes++;run.retries++;tone(110,.2,'sawtooth',.03);toast(this.healthyMsg(s),4);}},
 healthyMsg(s){return ['That cell is healthy: small, round nucleus. Look for the huge, dark one.','That cell is healthy: smooth and evenly shaped. Tumor cells are lumpy.','Healthy cell! Small round nucleus, smooth edge. Spare it.'][s.stage];},
 center(t){const q=shProj(t.lx,t.z);return [q.x,q.y-34*q.s];},
 cellAt(s,x,y){let best=null;for(const t of s.targets){if(t.hp<=0)continue;const q=shProj(t.lx,t.z),[cx,cy]=this.center(t),r=30*q.s;if(Math.hypot(x-cx,y-cy)<r+6&&(!best||t.z<best.z))best=t;}return best;},
 update(s,dt){if(s.beam){s.beam.t+=dt;if(s.beam.t>.12)s.beam=null;}if(s.phase!=='fight')return;const c=TUMOR_STAGES[s.stage];
  if(s.queue.length){s.spawnT-=dt;if(s.spawnT<=0){s.spawnT=1.1;s.targets.push(this.makeCell(s,s.queue.pop()));}}
  for(const t of s.targets){if(t.hp<=0)continue;t.ph+=dt;t.hurt=Math.max(0,t.hurt-dt);
   if(t.tumor){t.z-=c.speed*dt*(1+.3*Math.sin(t.ph*2));t.lx=clamp(t.lx+Math.sin(t.ph*1.3+t.seed)*.05*dt,-1,1);
    if(t.div){t.div-=dt;if(t.div<1)t.split=1-t.div;if(t.div<=0){const live=s.targets.filter(o=>o.hp>0&&o.tumor).length;t.div=c.divide;t.split=0;if(live<14){s.targets.push(this.makeCell(s,true,clamp(t.lx+.16,-1,1),t.z+.03));t.lx=clamp(t.lx-.08,-1,1);tellOnceSh(s,'div','A tumor cell divided again: its growth switch is stuck ON. Get them before they multiply!');}}}
    if(t.z<=0){t.hp=0;for(const o of s.targets)if(o.tumor)o.z=Math.min(1.05,o.z+.2);shooterBreach(s,'tumor cells got through. Spot them early by their features.');return;}}
   else{t.z-=c.speed*.55*dt;t.lx+=t.vx*dt;if(Math.abs(t.lx)>1.05||t.z<=.05)t.hp=0;}}
  const tumors=s.targets.filter(t=>t.hp>0&&t.tumor).length;
  if(tumors>14){run.retries++;this.rewind(s);world.rewind=1.4;toast('◀◀ REWIND — the tumor grew out of control. Remove tumor cells before they divide.',5);return;}
  if(!s.queue.length&&!tumors){shooterStageClear(s);}},
 hud(s){return 'Tumor cells '+s.targets.filter(t=>t.hp>0&&t.tumor).length;},
 drawCell(x,y,r,t,feature,alpha=1){const g=ctx,tumor=t.tumor,odd=tumor&&(feature!=='nucleus'),n=22;g.save();g.globalAlpha=alpha;
  const lobes=t.split>0?[[-r*.45*t.split,1-t.split*.25],[r*.45*t.split,1-t.split*.25]]:[[0,1]];
  for(const [ox,k] of lobes){g.beginPath();for(let i=0;i<=n;i++){const a=i/n*Math.PI*2,wob=odd?(.18*Math.sin(a*3+t.seed)+.12*Math.sin(a*5+t.seed*2)):.03*Math.sin(a*4+t.ph);g.lineTo(x+ox+Math.cos(a)*r*k*(1+wob),y+Math.sin(a)*r*k*(1+wob)*.92);}g.closePath();
   g.fillStyle=t.hurt>0?'#ffffff':tumor?'#d58ab4':'#f6b6cf';g.fill();g.strokeStyle=tumor?'#6a1d4a':'#a0507a';g.lineWidth=Math.max(1,r*.07);g.stroke();
   const nr=r*k*(tumor?.56:.3);g.fillStyle=tumor?'#3a1466':'#8a62d8';g.beginPath();if(tumor){for(let i=0;i<=14;i++){const a=i/14*Math.PI*2,w=1+.12*Math.sin(a*3+t.seed);g.lineTo(x+ox+r*.05+Math.cos(a)*nr*w,y-r*.04+Math.sin(a)*nr*w);}}else g.arc(x+ox,y,nr,0,7);g.fill();
   if(!tumor){g.fillStyle='#c9b0ff';g.beginPath();g.arc(x+ox-nr*.3,y-nr*.3,nr*.25,0,7);g.fill();}else{g.fillStyle='#7a3ab0';g.beginPath();g.arc(x+ox+nr*.2,y-nr*.15,nr*.22,0,7);g.arc(x+ox-nr*.3,y+nr*.25,nr*.16,0,7);g.fill();}}
  g.restore();},
 draw(s){shooterBackdrop('197,140,255');const c=TUMOR_STAGES[Math.min(2,s.stage)];
  const order=s.targets.filter(t=>t.hp>0).sort((a,b)=>b.z-a.z);
  for(const t of order){const q=shProj(t.lx,t.z),[cx,cy]=this.center(t),bob=t.tumor?Math.sin(t.ph*4)*3*q.s:0;ctx.fillStyle='#04070f66';ctx.beginPath();ctx.ellipse(q.x,q.y,26*q.s,6*q.s,0,0,7);ctx.fill();this.drawCell(cx,cy+bob,30*q.s,t,c.feature,Math.min(1,(1-t.z)*3+.25));}
  if(s.beam){const k=1-s.beam.t/.12;ctx.strokeStyle='rgba(124,247,223,'+k+')';ctx.lineWidth=5*k+1;ctx.beginPath();ctx.moveTo(W-70,H-20);ctx.lineTo(s.beam.x,s.beam.y);ctx.stroke();ctx.fillStyle='rgba(255,255,255,'+k+')';ctx.beginPath();ctx.arc(s.beam.x,s.beam.y,8*k+2,0,7);ctx.fill();}
  ctx.fillStyle='#22324a';ctx.strokeStyle='#7cf7df';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(W-110,H);ctx.lineTo(W-80,H-40);ctx.lineTo(W-58,H-36);ctx.lineTo(W-40,H);ctx.closePath();ctx.fill();ctx.stroke();text('LASER',W-75,H-8,8,'#9ffcef','center');
  if(s.phase==='fight'||s.phase==='station')shooterCrosshair(s,'#7cf7df');
  if(s.phase==='card')this.drawGuide(s);},
 drawGuide(s){const c=TUMOR_STAGES[s.stage];rect('#050c1aee',60,40,520,280);rect('#c58cff',60,40,520,3);text('STAGE '+(s.stage+1)+' OF 3 · '+c.guide[0],320,66,11,'#e6c8ff','center');
  const demo=(tumor)=>({tumor,seed:tumor?7:3,ph:clock,hurt:0,split:s.stage===2&&tumor?(clock*.5%1):0});
  this.drawCell(210,160,48,demo(false),c.feature);this.drawCell(430,160,48,demo(true),c.feature);
  text('HEALTHY · SPARE IT',210,232,9,'#9effc4','center');text('TUMOR · LASER IT',430,232,9,'#ff9aa8','center');
  text(c.guide[1],320,262,9,'#e8f6ff','center');text(c.guide[2],320,278,9,'#e8f6ff','center');
  text('Fire, tap or press Z to start',320,304,9,'#c58cff','center');}};
function tellOnceSh(s,key,msg){s.told=s.told||{};if(s.told[key])return;s.told[key]=true;toast(msg,4);}

/* ---------- Shooter polish (1.1): a livelier first-person view ----------
   Shared: drifting molecules in the tunnel, a danger glow when something gets close, score pop-ups, combos.
   Ribosome: a real two-subunit ribosome cannon with the mRNA running through it, interferon missiles drawn as
   bead chains with a trail, pixel explosions, and three virion types:
     virion   one hit
     capsid   armored (stage 2+): the first hit cracks the protein shell, the second destroys it
     carrier  big (stage 3): bursts into three mini-virions when destroyed */
const SHFX={drift:[],t:0};
function shfxDrift(rgb){const g=ctx;SHFX.t+=1/60;
 if(!SHFX.drift.length)for(let i=0;i<26;i++)SHFX.drift.push({a:Math.random()*Math.PI*2,z:Math.random(),k:Math.random()<.5?0:1,sp:.08+Math.random()*.12,r:Math.random()});
 for(const d of SHFX.drift){d.z+=d.sp/60;if(d.z>1){d.z=0;d.a=Math.random()*Math.PI*2;d.k=Math.random()<.5?0:1;d.r=Math.random();}
  const p=d.z*d.z,x=320+Math.cos(d.a)*(20+420*p),y=SH_HOR+Math.sin(d.a)*(12+260*p),s=1+7*p;g.globalAlpha=Math.min(.75,.15+p);
  if(d.k===0){g.fillStyle='rgba('+rgb+',.55)';g.beginPath();g.arc(x,y,s*1.3,0,7);g.fill();g.fillStyle='rgba(255,255,255,.35)';g.beginPath();g.arc(x-s*.4,y-s*.4,s*.45,0,7);g.fill();}
  else{g.strokeStyle='rgba(160,220,255,.5)';g.lineWidth=Math.max(1,s*.35);g.beginPath();for(let j=0;j<4;j++){const xx=x+(j-1.5)*s*1.4;g.lineTo(xx,y+Math.sin(d.r*9+j)*s*.6);}g.stroke();}}
 g.globalAlpha=1;}
function shfxDanger(s){const near=s.targets.reduce((m,t)=>t.hp>0?Math.min(m,t.z):m,1);if(near>.32)return;
 const k=(.32-near)/.32*(.55+.45*Math.sin(clock*14)),g=ctx,grd=g.createRadialGradient(W/2,H/2,H*.35,W/2,H/2,W*.62);
 grd.addColorStop(0,'rgba(255,40,80,0)');grd.addColorStop(1,'rgba(255,40,80,'+(.45*k)+')');g.fillStyle=grd;g.fillRect(0,0,W,H);
 if(Math.sin(clock*7)>0)text('⚠ VIRIONS CLOSE',W/2,52,10,'#ff8fa6','center');}
function shfxPops(s){for(const f of s.fx)if(f.kind==='pop'){const k=f.t/f.dur;ctx.globalAlpha=1-k;text(f.txt,f.x,f.y-24*k,f.big?12:9,f.color||'#fff3b0','center');ctx.globalAlpha=1;}
 if(s.combo>1&&s.comboT>0){const k=Math.min(1,s.comboT);ctx.globalAlpha=k;text('COMBO ×'+s.combo,W-16,58,12,'#ffd36b','right');ctx.globalAlpha=1;}}
function shfxKill(s,x,y,color,pts,add=true){s.combo=(s.comboT>0?s.combo||0:0)+1;s.comboT=2.2;const bonus=s.combo>1?Math.min(5,s.combo)*10:0;run.score+=(add?pts:0)+bonus;
 s.fx.push({kind:'pop',x,y:y-10,t:0,dur:.8,txt:'+'+(pts+bonus),big:s.combo>2});
 burst(x,y,color,18);burst(x,y,'#ffffff',6);s.fx.push({kind:'shock',x,y,t:0,dur:.4});shake=Math.max(shake,4);}

/* the backdrop every shooter shares gets the drifting molecules */
shooterBackdrop=function(rgb){const g=ctx;   // brighter than before: the cell city stays visible behind the tunnel
 if(environment&&environment.width){const bgW=H*environment.width/environment.height;g.globalAlpha=.75;g.drawImage(environment,(W-bgW)/2+Math.sin(clock*.3)*6,0,bgW,H);g.globalAlpha=1;}
 const grd=g.createRadialGradient(320,SH_HOR,8,320,SH_HOR,460);grd.addColorStop(0,'rgba(255,240,200,.12)');grd.addColorStop(.5,'rgba(8,16,34,.25)');grd.addColorStop(1,'rgba(4,7,18,.7)');g.fillStyle=grd;g.fillRect(0,0,W,H);
 for(let i=0;i<9;i++){const z=1-((i/9+clock*.09)%1),q=shProj(0,z),rw=30+300*q.p+40,rh=(q.y-SH_HOR)+60*q.p+14;g.strokeStyle='rgba('+rgb+','+(.1+.35*q.p)+')';g.lineWidth=1+2.5*q.p;g.beginPath();g.ellipse(320,SH_HOR+(q.y-SH_HOR)*.35,rw,rh,0,0,7);g.stroke();}
 g.strokeStyle='rgba('+rgb+',.2)';g.lineWidth=1;for(let i=-6;i<=6;i++){g.beginPath();g.moveTo(320,SH_HOR);g.lineTo(320+i*120,H);g.stroke();}
 shfxDrift(rgb);};
/* bigger targets, so they read from further away */
shProj=function(lx,z){const p=clamp(1-z,0,1.2);return {x:320+lx*(30+300*p),y:SH_HOR+(SH_GROUND-SH_HOR)*p,s:.3+1.5*p*p,p};};
RIBO_WAVES[0].count=10;RIBO_WAVES[0].every=1.1;RIBO_WAVES[1].count=14;RIBO_WAVES[1].every=.8;

/* ---------- Ribosome ---------- */
(function(){const R=SHOOTERS.ribosome,plainPress=R.press;
 /* in the story: translate the missile once, at the start; stages 2 and 3 go straight to the shooting */
 const plainIntro=R.stageIntro,plainBegin=R.begin,story=()=>typeof EMBED!=='undefined'&&!!EMBED;
 R.stageIntro=function(s,i){plainIntro.call(this,s,i);if(story()&&i>0)s.card[1]='Your interferon is loaded, and the ribosome keeps making more. Fire at will!';};
 R.begin=function(s){if(story()&&s.stage>0){s.phase='fight';s.ammo=Math.max(s.ammo,12);this.spawnWave(s);updateHUD();return;}plainBegin.call(this,s);};
 const VKIND=[['virion'],['virion','virion','capsid'],['virion','capsid','carrier','virion']];
 R.spawnOne=function(s,w,extra){const pool=VKIND[s.stage]||VKIND[0],kind=extra?.kind||pool[(Math.random()*pool.length)|0];
  s.targets.push(Object.assign({lx:(Math.random()*2-1)*.85,z:1,ph:Math.random()*6,zig:w.zig,speed:w.speed*(.85+Math.random()*.3),kind,hp:kind==='capsid'||kind==='carrier'?2:1,hit:0,size:kind==='carrier'?1.4:kind==='mini'?.6:1},extra||{}));};
 const plainSpawnWave=R.spawnWave;
 R.spawnWave=function(s){plainSpawnWave.call(this,s);s.targets.forEach((t,i)=>{t.kind=s.stage<2?'virion':i%7===3?'carrier':i%4===1?'capsid':'virion';t.hp=t.kind==='virion'?1:2;t.hit=0;t.size=t.kind==='carrier'?1.4:1;});};
 R.press=function(s,byPointer){const before=s.ammo;plainPress.call(this,s,byPointer);if(s.phase==='fight'&&s.ammo<before){s.recoil=.18;s.muzzle=.12;const sh=s.shots[s.shots.length-1];if(sh){sh.y0=H-60;sh.dur=.3;}}};
 R.update=function(s,dt){
  if(s.phase==='build'){const b=s.build;b.shake=Math.max(0,b.shake-dt);if(s.pointer){const g=wheelGroupAt(s.aim.x,s.aim.y);if(g>=0)b.sel=g;}
   if(b.done){b.done+=dt;if(b.done>1.3){s.ammo+=12;s.phase='fight';toast('Fire interferon at the virions! (aim and click, or arrows + Z)',3);updateHUD();}}return;}
  if(s.phase!=='fight')return;const w=RIBO_WAVES[s.stage];
  s.recoil=Math.max(0,(s.recoil||0)-dt);s.muzzle=Math.max(0,(s.muzzle||0)-dt);s.comboT=Math.max(0,(s.comboT||0)-dt);if(!s.comboT)s.combo=0;
  if(s.toSpawn>0){s.spawnT-=dt;if(s.spawnT<=0){s.spawnT=w.every;s.toSpawn--;this.spawnOne(s,w);}}
  for(const t of s.targets){if(t.hp<=0)continue;t.z-=t.speed*dt;t.ph+=dt;t.hit=Math.max(0,t.hit-dt);t.lx=clamp(t.lx+Math.sin(t.ph*2)*t.zig*dt,-1,1);
   if(t.z<=0){t.hp=0;for(const o of s.targets)o.z=Math.min(1.1,o.z+.25);shooterBreach(s,'virions reached the cell. Hit them while they are far away.');return;}}
  for(const sh of s.shots){sh.t+=dt;if(sh.t<sh.dur&&Math.random()<.9){const k=sh.t/sh.dur,x=lerpN(sh.x0,sh.x1,k),y=lerpN(sh.y0,sh.y1,k)-Math.sin(k*Math.PI)*30;particles.push({x,y,vx:(Math.random()-.5)*30,vy:(Math.random()-.5)*30+20,life:.3,max:.3,color:Math.random()<.5?'#ff3b3b':'#ff8a8a'});}
   if(sh.t>=sh.dur&&!sh.boom){sh.boom=true;s.fx.push({kind:'boom',x:sh.x1,y:sh.y1,t:0,dur:.35});shake=3;tone(90,.15,'square',.03);let hitAny=false;
    for(const t of [...s.targets]){if(t.hp<=0)continue;const q=shProj(t.lx,t.z),cy=q.y-26*q.s*t.size;if(Math.hypot(q.x-sh.x1,cy-sh.y1)<40+22*q.s*t.size){hitAny=true;t.hp--;t.hit=.25;
      if(t.hp>0){burst(q.x,cy,'#9fe8ff',10);tone(700,.06,'square',.02);s.fx.push({kind:'pop',x:q.x,y:cy-20*q.s,t:0,dur:.6,txt:'CRACK!',color:'#9fe8ff'});continue;}
      shfxKill(s,q.x,cy,t.kind==='carrier'?'#ff7ad9':'#ffd36b',t.kind==='carrier'?120:t.kind==='capsid'?80:50);
      if(t.kind==='carrier')for(let i=0;i<3;i++)this.spawnOne(s,w,{kind:'mini',lx:clamp(t.lx+(i-1)*.22,-1,1),z:Math.min(1,t.z+.08),speed:t.speed*1.35,hp:1,size:.6});}}
    if(!hitAny){s.combo=0;s.comboT=0;}}}
  s.shots=s.shots.filter(x=>x.t<x.dur+.05);
  const alive=s.targets.some(t=>t.hp>0);
  if(!alive&&s.toSpawn<=0){shooterStageClear(s);return;}
  if(s.ammo<=0&&!s.shots.length&&alive){if(typeof EMBED!=='undefined'&&EMBED){s.ammo+=12;toast('The ribosome keeps reading that mRNA: 12 more interferon!',2.5);updateHUD();}else{this.newBuild(s);toast('Out of interferon: translate another missile. The virions hold back while you work.',4);}}};
 function drawVirion(t){const q=shProj(t.lx,t.z),sz=q.s*t.size,art=atlases.miniphage?.[Math.floor(t.ph*4)%2],cy=q.y-26*sz,g=ctx;
  g.globalAlpha=Math.min(1,(1-t.z)*2.4+.45);
  // a soft glow under each virion so it reads against the tunnel
  const glow=g.createRadialGradient(q.x,cy,2,q.x,cy,46*sz);glow.addColorStop(0,t.kind==='carrier'?'rgba(255,90,200,.45)':t.kind==='capsid'?'rgba(120,220,255,.4)':'rgba(190,120,255,.35)');glow.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=glow;g.beginPath();g.arc(q.x,cy,46*sz,0,7);g.fill();
  const bob=Math.sin(t.ph*5)*3*sz;
  if(art&&art.width!==undefined){g.save();g.imageSmoothingEnabled=false;g.drawImage(art,q.x-64*sz,q.y-102*sz+bob,128*sz,112*sz);g.restore();}else{g.fillStyle='#c58cff';g.beginPath();g.arc(q.x,cy,20*sz,0,7);g.fill();}
  if(t.kind==='capsid'||t.kind==='carrier'){const col=t.kind==='carrier'?'255,122,217':'159,232,255';  // a ring of protein subunits (capsomeres) around the shell
   for(let i=0;i<10;i++){const a=i/10*Math.PI*2+t.ph*.8,r=30*sz;g.fillStyle='rgba('+col+','+(t.hp>1?.9:.35)+')';g.beginPath();g.arc(q.x+Math.cos(a)*r,cy+bob+Math.sin(a)*r*.9,Math.max(1.5,3.2*sz),0,7);g.fill();}
   if(t.hp===1){g.strokeStyle='rgba(255,255,255,.85)';g.lineWidth=Math.max(1,1.6*sz);g.beginPath();g.moveTo(q.x-14*sz,cy-20*sz);g.lineTo(q.x-3*sz,cy-5*sz);g.lineTo(q.x-9*sz,cy+6*sz);g.lineTo(q.x+5*sz,cy+18*sz);g.stroke();}}
  if(t.hit>0){g.globalAlpha=t.hit/.25*.7;g.fillStyle='#ffffff';g.beginPath();g.arc(q.x,cy+bob,34*sz,0,7);g.fill();}
  g.globalAlpha=1;}
 function drawMissile(sh){const k=Math.min(1,sh.t/sh.dur),x=lerpN(sh.x0,sh.x1,k),y=lerpN(sh.y0,sh.y1,k)-Math.sin(k*Math.PI)*30,s=1.5-k*.9,g=ctx;
  const dx=sh.x1-sh.x0,dy=(sh.y1-sh.y0),L=Math.hypot(dx,dy)||1,ux=dx/L,uy=dy/L,cols=['#ff2d3d','#ff5a5a','#d9142a','#ff8080'];
  for(let i=3;i>=0;i--){const bx=x-ux*i*7*s,by=y-uy*i*7*s;g.fillStyle=cols[i];g.beginPath();g.arc(bx,by,4.2*s,0,7);g.fill();g.fillStyle='rgba(255,255,255,.6)';g.beginPath();g.arc(bx-1.2*s,by-1.2*s,1.4*s,0,7);g.fill();}
  const gl=g.createRadialGradient(x,y,1,x,y,16*s);gl.addColorStop(0,'rgba(255,70,70,.75)');gl.addColorStop(1,'rgba(255,70,70,0)');g.fillStyle=gl;g.beginPath();g.arc(x,y,16*s,0,7);g.fill();}
 function drawCannon(s){const g=ctx,r=(s.recoil||0)/.18,cx=320,base=H-2+r*8;
  // mRNA ribbon threading through the ribosome, scrolling as it is read
  const off=(clock*40)%16,cols=['#ff6b6b','#ffd36b','#6bd3ff','#9dff7a'];
  for(let i=-1;i<19;i++){const x=cx-150+i*16+off,y=base-30+Math.sin((x+clock*60)/40)*3;g.fillStyle=cols[(i+100)%4];g.fillRect(x-5,y-4,10,8);g.fillStyle='rgba(0,0,0,.35)';g.fillRect(x-5,y+2,10,2);}
  g.fillStyle='#3b2a55';g.fillRect(cx-155,base-27,310,3);
  // large subunit
  g.fillStyle='#5a1d0c';g.beginPath();g.ellipse(cx,base,98,48,0,Math.PI,0);g.fill();
  g.fillStyle='#ff8a5c';g.beginPath();g.ellipse(cx,base+2,94,44,0,Math.PI,0);g.fill();
  g.fillStyle='#ffb38a';g.beginPath();g.ellipse(cx-26,base-14,40,16,-.2,Math.PI,0);g.fill();
  g.fillStyle='rgba(90,29,12,.45)';for(let i=0;i<7;i++){g.beginPath();g.arc(cx-70+i*23,base-8-(i%2)*7,4,0,7);g.fill();}
  // small subunit on top, with the exit tunnel as the barrel
  g.fillStyle='#5a1d0c';g.beginPath();g.ellipse(cx,base-40,58,26,0,Math.PI,0);g.fill();
  g.fillStyle='#ffc9a3';g.beginPath();g.ellipse(cx,base-39,54,23,0,Math.PI,0);g.fill();
  g.fillStyle='#ffe1c9';g.beginPath();g.ellipse(cx-14,base-50,22,8,-.2,Math.PI,0);g.fill();
  g.fillStyle='#2a0f05';g.beginPath();g.ellipse(cx,base-60,13,6,0,0,7);g.fill();
  if(s.muzzle>0){const k=s.muzzle/.12,gl=g.createRadialGradient(cx,base-64,2,cx,base-64,40*k+10);gl.addColorStop(0,'rgba(255,255,220,.95)');gl.addColorStop(1,'rgba(255,200,80,0)');g.fillStyle=gl;g.beginPath();g.arc(cx,base-64,40*k+10,0,7);g.fill();}
  // interferon left, as beads on the cannon's rim
  for(let i=0;i<Math.min(12,s.ammo);i++){g.fillStyle='#ff3b3b';g.beginPath();g.arc(cx-66+i*12,base-20,4,0,7);g.fill();g.strokeStyle='#7a4a00';g.lineWidth=1;g.stroke();}
  text('INTERFERON ×'+s.ammo,cx,base-76,9,'#ffe1a8','center');}
 R.draw=function(s){shooterBackdrop('255,154,74');
  const order=s.targets.filter(t=>t.hp>0).sort((a,b)=>b.z-a.z);for(const t of order)drawVirion(t);
  for(const sh of s.shots)if(sh.t<sh.dur)drawMissile(sh);
  for(const f of s.fx){const k=f.t/f.dur;
   if(f.kind==='boom'){ctx.fillStyle='rgba(255,59,59,'+(1-k)+')';ctx.beginPath();ctx.arc(f.x,f.y,10+50*k,0,7);ctx.fill();ctx.strokeStyle='rgba(255,255,255,'+(1-k)+')';ctx.lineWidth=3;ctx.beginPath();ctx.arc(f.x,f.y,14+60*k,0,7);ctx.stroke();text('IFN',f.x,f.y+4,9,'#ffffff','center');}
   if(f.kind==='shock'){ctx.strokeStyle='rgba(255,122,217,'+(1-k)+')';ctx.lineWidth=4*(1-k)+1;ctx.beginPath();ctx.arc(f.x,f.y,8+90*k,0,7);ctx.stroke();
    for(let i=0;i<8;i++){const a=i/8*Math.PI*2,r=10+70*k;rect('rgba(220,200,255,'+(1-k)+')',f.x+Math.cos(a)*r-3,f.y+Math.sin(a)*r-3,6,6);}}}
  if(s.phase==='fight')shfxDanger(s);
  drawCannon(s);
  if(s.phase==='fight'||s.phase==='station')shooterCrosshair(s,'#ffd36b');
  shfxPops(s);
  if(s.phase==='build')this.drawWheel(s);
  if(s.phase==='card')shooterCard(s.card[0],'#ffd36b',96),text(s.card[1],W/2,H-128,9,'#e8f6ff','center'),text('Fire, tap or press Z to start',W/2,H-110,9,'#ffd36b','center');};
})();

/* ---------- The codon wheel, one letter at a time (1.1) ----------
   Reading a codon is three choices, so the wheel asks for them one at a time and zooms in as you go:
     step 0  the whole wheel: pick the 1st letter (a quarter of the inner ring)
     step 1  zoomed into that quarter: pick the 2nd letter (the middle ring)
     step 2  zoomed into that sixteenth: the four codons with their 3rd letters; pick the amino acid on the rim
   A wrong letter explains itself and the wheel stays put. Each right letter zooms in; the amino acid zooms back out
   for the next codon. Keys / D-pad: ← → move, Z (or A) confirms, ↑ goes back a step. Touch: tap the piece you want;
   tap the BACK button to zoom out. */
(function(){const R=SHOOTERS.ribosome;if(!R)return;
 const BASE_COL={U:'#c58cff',C:'#4aa3ff',A:'#ff5c6c',G:'#3ddc84'},CLIPW=346;
 const plainNew=R.newBuild,plainPress=R.press,plainUpdate=R.update;
 R.newBuild=function(s){plainNew.call(this,s);Object.assign(s.build,{step:0,q:0,k:0,view:{z:1,rot:0,fx:WH.x,fy:WH.y,cy:WH.y}});};
 const want=b=>b.seq[b.pos]||'AUG';
 // the view each step zooms to: z = zoom, rot = turn so the chosen piece points up, (fx,fy) = the point that ends up in the middle
 function target(b){if(b.step===0)return {z:1,rot:0,fx:WH.x,fy:WH.y,cy:WH.y};
  const a=b.step===1?whAng(b.q*16+8):whAng(b.q*16+b.k*4+2),rf=b.step===1?86:108,z=b.step===1?1.85:4;
  return {z,rot:-Math.PI/2-a,fx:WH.x+Math.cos(a)*rf,fy:WH.y+Math.sin(a)*rf,cy:b.step===1?212:200};}
 function toWheel(b,x,y){const v=b.view,dx=(x-WH.x)/v.z,dy=(y-v.cy)/v.z,c=Math.cos(-v.rot),sn=Math.sin(-v.rot);return [v.fx+dx*c-dy*sn,v.fy+dx*sn+dy*c];}
 function codonAt(b,x,y){const [wx,wy]=toWheel(b,x,y),dx=wx-WH.x,dy=wy-WH.y;let a=Math.atan2(dy,dx)+Math.PI/2;if(a<0)a+=Math.PI*2;return {i:Math.floor(a/(Math.PI*2/64))%64,d:Math.hypot(dx,dy)};}
 const BACK={x:8,y:326,w:58,h:26};   // H is 360 (engine.js loads after this file)
 // the choices available at this step, as codon-index ranges
 function choices(b){if(b.step===0)return [0,1,2,3].map(q=>({lo:q*16,hi:q*16+15,val:q}));if(b.step===1)return [0,1,2,3].map(k=>({lo:b.q*16+k*4,hi:b.q*16+k*4+3,val:k}));
  const lo=b.q*16+b.k*4;return WHEEL.groups.map((g,n)=>({g,n})).filter(({g})=>g.start>=lo&&g.end<=lo+3).map(({g,n})=>({lo:g.start,hi:g.end,val:n}));}
 function cur(b){return b.step===0?b.q:b.step===1?b.k:b.sel;}
 function setCur(b,v){if(b.step===0)b.q=v;else if(b.step===1)b.k=v;else b.sel=v;}
 function pick(s,b,val){const c=want(b);setCur(b,val);
  if(b.step<2){const letter=BASES[val],need=c[b.step];
   if(letter!==need){b.wrong++;b.shake=.3;s.mistakes++;tone(110,.15,'sawtooth',.03);toast('The '+['1st','2nd'][b.step]+' letter of '+c+' is '+need+', not '+letter+'. '+(b.step===0?'Find '+need+' in the inner ring.':'Find '+need+' in the middle ring.'),3.5);return;}
   b.step++;b.wrong=0;tone(520+b.step*120,.07,'triangle');if(b.step===2){const ch=choices(b);b.sel=ch[0].val;}return;}
  const got=WHEEL.groups[val].aa,need=WHEEL.aaOf(c);
  if(got===need){b.chain.push(need);b.pos++;b.wrong=0;b.step=0;tone(560+b.pos*60,.08,'triangle');
   if(need==='*'){b.done=.01;tone(880,.3,'triangle');toast('STOP codon: the ribosome releases the finished interferon. Missile loaded!',3);}else toast(c+' → '+AA_NAMES[need],1.6);}
  else{b.wrong++;b.shake=.3;s.mistakes++;tone(110,.15,'sawtooth',.03);toast('Look at the 3rd letter, '+c[2]+': '+c+' codes for '+AA_NAMES[need]+'.',3.5);}}
 R.keysPick=function(s,dt){const b=s.build;if(b.done)return;const ch=choices(b),i=Math.max(0,ch.findIndex(c=>c.val===cur(b)));
  for(const [k,d] of [['ArrowRight',1],['ArrowLeft',-1]])if(taps.has(k)){setCur(b,ch[(i+d+ch.length)%ch.length].val);s.pointer=false;tone(500,.03,'square',.01);}
  if(taps.has('ArrowUp')&&b.step>0){b.step--;s.pointer=false;tone(380,.05,'triangle');}};
 R.press=function(s,byPointer){if(s.phase!=='build')return plainPress.call(this,s,byPointer);const b=s.build;if(b.done)return;
  if(byPointer||s.pointer){const {x,y}=s.aim;
   if(b.step>0&&x>=BACK.x&&x<=BACK.x+BACK.w&&y>=BACK.y&&y<=BACK.y+BACK.h){b.step--;tone(380,.05,'triangle');return;}
   if(x>CLIPW)return;const {i,d}=codonAt(b,x,y);if(b.step===0&&(d<4||d>WH.r[4]+8))return;const c=choices(b).find(c=>i>=c.lo&&i<=c.hi);
   if(!c){if(b.step>0){b.step--;tone(380,.05,'triangle');}return;}   // a tap outside the zoomed piece steps back out
   return pick(s,b,c.val);}
  pick(s,b,cur(b));};
 R.update=function(s,dt){if(s.phase==='build'){const b=s.build;b.shake=Math.max(0,b.shake-dt);
   if(s.pointer&&!b.done){const {x,y}=s.aim;if(x<=CLIPW){const {i}=codonAt(b,x,y),c=choices(b).find(c=>i>=c.lo&&i<=c.hi);if(c)setCur(b,c.val);}}
   const t=target(b),v=b.view,k=Math.min(1,dt*7);let dr=t.rot-v.rot;while(dr>Math.PI)dr-=Math.PI*2;while(dr<-Math.PI)dr+=Math.PI*2;
   v.z+=(t.z-v.z)*k;v.rot+=dr*k;v.fx+=(t.fx-v.fx)*k;v.fy+=(t.fy-v.fy)*k;v.cy+=(t.cy-v.cy)*k;
   if(b.done){b.done+=dt;if(b.done>1.3){s.ammo+=12;s.phase='fight';toast('Fire interferon at the virions! (aim and click, or arrows + Z)',3);updateHUD();}}return;}
  return plainUpdate.call(this,s,dt);};
 R.drawWheel=function(s){const b=s.build,g=ctx,v=b.view,sh=b.shake?Math.sin(clock*80)*3:0,c=want(b),r=WH.r,x=WH.x,y=WH.y;
  rect('#050c1aee',0,0,W,H);
  const ch=choices(b),on=ch.find(q=>q.val===cur(b))||ch[0],inStep=i=>b.step===0||(b.step===1?i>>4===b.q:i>>2===b.q*4+b.k);
  g.save();g.beginPath();g.rect(0,0,CLIPW,H);g.clip();g.translate(x+sh,v.cy);g.scale(v.z,v.z);g.rotate(v.rot);g.translate(-v.fx,-v.fy);
  const ring=(r0,r1,from,to,fill)=>{g.beginPath();g.arc(x,y,r1,whAng(from),whAng(to+1));g.arc(x,y,r0,whAng(to+1),whAng(from),true);g.closePath();g.fillStyle=fill;g.fill();g.strokeStyle='#06101e';g.lineWidth=1/v.z;g.stroke();};
  const label=(str,a,rr,size,col,radial)=>{g.save();g.translate(x+Math.cos(a)*rr,y+Math.sin(a)*rr);const sa=a+v.rot;let rot=radial?sa+(Math.sin(sa)>0?-Math.PI/2:Math.PI/2):0;g.rotate(rot-v.rot);text(str,0,size*.4,size,col,'center');g.restore();};
  const dim=i=>inStep(i)?1:.25;
  // ring 1: the 1st letter
  for(let q=0;q<4;q++){const hl=b.step===0?q===on.val:q===b.q;g.globalAlpha=b.step===0||q===b.q?1:.25;ring(r[0]+6,r[1],q*16,q*16+15,hl?BASE_COL[BASES[q]]:BASE_COL[BASES[q]]+'66');label(BASES[q],whAng(q*16+8),15,11,'#ffffff');}
  // ring 2: the 2nd letter
  for(let k=0;k<16;k++){const q=k>>2,hl=(b.step===1&&q===b.q&&(k&3)===on.val)||(b.step===2&&k===b.q*4+b.k);g.globalAlpha=(b.step===0||q===b.q)&&(b.step<2||k===b.q*4+b.k)?1:.25;
   ring(r[1],r[2],k*4,k*4+3,hl?BASE_COL[BASES[k&3]]:BASE_COL[BASES[k&3]]+(b.step>=1&&q===b.q?'99':'55'));label(BASES[k&3],whAng(k*4+2),38,9,'#ffffff');}
  // ring 3: the 3rd letter (64 of them)
  for(let i=0;i<64;i++){const hl=b.step===2&&i>=on.lo&&i<=on.hi;g.globalAlpha=dim(i);ring(r[2],r[3],i,i,hl?BASE_COL[BASES[i&3]]:BASE_COL[BASES[i&3]]+(b.step===2&&inStep(i)?'99':'44'));
   label(BASES[i&3],whAng(i+.5),hl?102:99,hl?12:10,'#ffffff',true);
   }
  // the rim: amino acids
  WHEEL.groups.forEach((gr,n)=>{const hl=b.step===2&&n===on.val,vis=b.step===2?inStep(gr.start):b.step===1?gr.start>>4===b.q:true;g.globalAlpha=vis?1:.25;
   ring(r[3],r[4],gr.start,gr.end,hl?'#ffd36b':gr.aa==='*'?'#5a1424':'#14243a');label(AA_NAMES[gr.aa],whAng((gr.start+gr.end+1)/2),140,gr.end>gr.start?10:8,hl?'#1a1000':gr.aa==='*'?'#ffb0c0':'#e8f6ff',true);});
  g.globalAlpha=1;g.fillStyle='#050c1a';g.beginPath();g.arc(x,y,6,0,7);g.fill();g.restore();
  // the step strip over the wheel: 1st ✓ → 2nd → amino acid
  const done=[b.step>0?c[0]:'?',b.step>1?c[1]:'?'];rect('#06101ee8',72,H-36,214,30);
  ['1st','2nd','3rd + rim'].forEach((t,i)=>{const act=i===b.step,ok=i<b.step,xx=80+i*64;text(t,xx,H-24,7,act?'#ffd36b':ok?'#9effc4':'#6c88a0');text(i<2?(ok?done[i]+' ✓':act?'?':'·'):(act?'on the rim':'·'),xx,H-11,i<2?11:7,act?'#ffffff':ok?'#9effc4':'#6c88a0');});
  if(b.step>0){rect('#14243a',BACK.x,BACK.y,BACK.w,BACK.h);rect('#4aa3ff',BACK.x,BACK.y,3,BACK.h);text('◀ BACK',BACK.x+33,BACK.y+15,8,'#cfe4f0','center');}
  // the right panel
  const px=354,Y=58;text('BUILD THE INTERFERON MISSILE',px,Y+40,11,'#ffd36b');text('Stage '+(s.stage+1)+' of 3 · real interferon-β starts M-T-N-K-C-L-L-Q',px,Y+54,8,'#a9c7d8');
  text('mRNA',px,Y+78,9,'#e8f6ff');const cs=Math.min(31,(W-px-52)/b.seq.length);b.seq.forEach((cd,i)=>{const cx=px+44+i*cs,cu=i===b.pos;rect(cu?'#ffd36b':i<b.pos?'#26364f':'#14243a',cx-1,Y+66,cs-2,16);text(cd,cx+cs/2-1.5,Y+78,cs<29?8:9,cu?'#1a1000':i<b.pos?'#6c88a0':'#e8f6ff','center');});
  if(b.pos<b.seq.length)text('▲',px+44+b.pos*cs+cs/2-2,Y+93,9,'#ffd36b','center');
  text('PROTEIN',px,Y+114,9,'#e8f6ff');const ps=Math.min(30,(W-px-84)/b.seq.length);b.chain.forEach((a,i)=>{const cx=px+70+i*ps;ctx.fillStyle=a==='*'?'#ff5c6c':['#3ddc84','#4aa3ff','#ff9f43','#c58cff'][i%4];ctx.beginPath();ctx.arc(cx,Y+110,Math.min(12,ps/2-1),0,7);ctx.fill();text(a==='*'?'■':AA_NAMES[a],cx,Y+113,ps<28?6:7,'#06101e','center');if(i)rect('#e8f6ff',cx-ps/2-1,Y+109,3,2);});
  // what to do right now, in big letters: the codon with the letter we are on lit up
  text('READ THE CODON',px,Y+148,9,'#a9c7d8');[0,1,2].forEach(i=>{const act=i===b.step||(b.step===2&&i===2),ok=i<b.step;rect(act?'#ffd36b':ok?'#1d4a3a':'#14243a',px+i*34,Y+156,30,30);text(c[i],px+15+i*34,Y+178,16,act?'#1a1000':ok?'#9effc4':'#e8f6ff','center');});
  const step=['Find '+c[0]+' in the INNER ring (the 1st letter).','Now find '+c[1]+' in the MIDDLE ring (the 2nd letter).','Find '+c[2]+' in the OUTER ring, then pick the amino acid on the rim beside it.'][b.step];
  const words=step.split(' ');let line='',ly=Y+204;for(const w of words){if((line+w).length>36){text(line,px,ly,9,'#e8f6ff');ly+=13;line='';}line+=w+' ';}text(line,px,ly,9,'#e8f6ff');
  text(touchUI.on?'Tap the piece you want · BACK zooms out':'← → move · Z confirms · ↑ goes back a step',px,Y+250,8,'#a9c7d8');
  if(b.done){ctx.globalAlpha=Math.min(1,b.done*2);shooterCard(['MISSILE LOADED','Interferon: Met-'+b.chain.filter(a=>a!=='*'&&a!=='M').map(a=>AA_NAMES[a]).join('-')+' (the real protein is 187 amino acids long)'],'#9effc4',150);ctx.globalAlpha=1;}};
})();

/* ---------- Top-down zones: Lysosome, Smooth ER and Mitochondria ----------
   Built on the shooter framework (stages, guide cards, station, rewind) with a top-down control layer:
   arrows / D-pad move, Z (or B) is the action; on a touchscreen, holding a finger on the screen moves toward it.
   - Lysosome: hole.io. Engulf debris to digest it and grow; bigger rival lysosomes can fuse with you.
   - Smooth ER: spray detox enzymes to turn toxic floor clean while bacteria leak more toxins.
   - Mitochondria: defend the circular mtDNA ring from virions trying to hack it. */
function tdInput(s, stopAt = 6) {
 let mx = Number(keys.has('ArrowRight')) - Number(keys.has('ArrowLeft')), my = Number(keys.has('ArrowDown')) - Number(keys.has('ArrowUp'));
 if (s.held && !mx && !my) { const dx = s.aim.x - s.p.x, dy = s.aim.y - s.p.y, d = Math.hypot(dx, dy); if (d > stopAt) { mx = dx / d; my = dy / d; } }
 const l = Math.hypot(mx, my); return l > 0 ? [mx / l, my / l] : [0, 0];
}
function tdRanger(x, y, face, frame, sc, alpha = 1) {
 const art = atlases[ranger.id]?.[frame]; ctx.fillStyle = '#03060c77'; ctx.beginPath(); ctx.ellipse(x, y + 1, 30 * sc, 8 * sc, 0, 0, 7); ctx.fill();
 if (!art || art.width === undefined) return; ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = alpha; ctx.translate(Math.round(x), Math.round(y)); ctx.scale(face * sc, sc); ctx.drawImage(art, -64, -102); ctx.restore();
}
function tdEnemy(id, frame, x, y, face, sc, alpha = 1) {
 const art = atlases[id]?.[frame]; ctx.fillStyle = '#03060c66'; ctx.beginPath(); ctx.ellipse(x, y + 1, 26 * sc, 7 * sc, 0, 0, 7); ctx.fill();
 if (!art || art.width === undefined) { ctx.fillStyle = '#c58cff'; ctx.beginPath(); ctx.arc(x, y - 20 * sc, 18 * sc, 0, 7); ctx.fill(); return; }
 ctx.save(); ctx.imageSmoothingEnabled = false; ctx.globalAlpha = alpha; ctx.translate(Math.round(x), Math.round(y)); ctx.scale(-face * sc, sc); ctx.drawImage(art, -64, -102); ctx.restore();
}
function tdFloor(c0, c1, speck) {
 if (environment && environment.width) { const bgW = H * environment.width / environment.height; ctx.globalAlpha = .28; ctx.drawImage(environment, (W - bgW) / 2, 0, bgW, H); ctx.globalAlpha = 1; }
 const gr = ctx.createRadialGradient(320, 190, 40, 320, 190, 420); gr.addColorStop(0, c0); gr.addColorStop(1, c1); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
 const R = dgSeeded(5); for (let i = 0; i < 140; i++) { ctx.fillStyle = speck; ctx.globalAlpha = .25 + R() * .35; ctx.fillRect(R() * W, R() * H, 1.5, 1.5); } ctx.globalAlpha = 1;
}
function tdGuide(s, color, title, lines, demo) {
 rect('#050c1aee', 60, 40, 520, 280); rect(color, 60, 40, 520, 3); text('STAGE ' + (s.stage + 1) + ' OF 3 · ' + title, 320, 66, 11, color, 'center');
 if (demo) demo();
 lines.forEach((l, i) => text(l, 320, 236 + i * 16, 9, '#e8f6ff', 'center'));
 text('Press Z, tap or click to start', 320, 304, 9, color, 'center');
}
const tdFloat = (s, x, y, msg, color) => s.fx.push({ kind: 'float', x, y, msg, color, t: 0, dur: 1.4 });
function tdFloats(s) { for (const f of s.fx) if (f.kind === 'float') { const k = f.t / f.dur; ctx.globalAlpha = 1 - k; text(f.msg, f.x, f.y - k * 24, 9, f.color, 'center'); ctx.globalAlpha = 1; } }

/* ======================= LYSOSOME: engulf and grow ======================= */
const LYSO_STAGES = [
 { target: 30, rivals: 0, debris: 22, big: 2, mid: 5, guide: ['THE CLEANUP CREW', 'You are a lysosome. Roll over debris to engulf and digest it.', 'Small pieces first: you can only swallow things smaller than you.'] },
 { target: 38, rivals: 2, debris: 24, big: 3, mid: 6, guide: ['OTHER LYSOSOMES', 'Other lysosomes are cleaning up too, and lysosomes can fuse.', 'Bigger than you (red ring)? Stay away. Smaller (green)? You absorb it.'] },
 { target: 46, rivals: 3, debris: 26, big: 5, mid: 7, guide: ['THE BIG CLEANUP', 'Whole dead bacteria are lying around. Grow big enough to digest them.', 'The bigger you get, the slower you move, so plan your route.'] }];
const DEBRIS = [
 [{ key: 'oldProtein', name: 'worn-out protein', made: 'amino acids' }, { key: 'oldDNA', name: 'broken DNA', made: 'nucleotides' }, { key: 'oldMembrane', name: 'old membrane', made: 'fatty acids' }],
 [{ key: 'mito', name: 'worn-out mitochondrion', made: 'recycled parts' }],
 [{ key: 'bacterium', name: 'dead bacterium', made: 'building blocks' }]];
SHOOTERS.lysosome = {
 noBreach: true,
 controls: 'Top-down mode! Move with the arrow keys (or hold a finger on the screen).',
 line: 'Cell death everywhere! Pieces of dead bacteria and worn-out parts litter the cell. You are a lysosome: engulf debris to digest it and grow. Other lysosomes are hungry too, and a bigger one can fuse with you and take half your load.',
 stageIntro(s) { s.phase = 'card'; },
 begin(s) { s.phase = 'fight'; this.setup(s); },
 rewind(s) { this.setup(s); },
 setup(s) {
  const st = LYSO_STAGES[s.stage]; s.p = { x: 320, y: 196, r: 14 + s.stage * 3, face: 1, walk: 0, dash: 0, cool: 0, hurt: 0 }; s.debris = []; s.rivals = [];
  for (let i = 0; i < st.debris; i++) s.debris.push(this.makeDebris(s, i < st.big ? 2 : i < st.big + st.mid ? 1 : 0));
  for (let i = 0; i < st.rivals; i++) s.rivals.push(this.makeRival(s, i));
 },
 makeDebris(s, size) {
  const kinds = DEBRIS[size], k = kinds[Math.floor(Math.random() * kinds.length)], r = [7, 15, 26][size] * (.85 + Math.random() * .3);
  // keep pieces apart, so nothing edible ends up hidden under something too big to eat
  let x, y, tries = 0; do { x = 30 + Math.random() * (W - 60); y = 50 + Math.random() * (H - 90); tries++; } while (tries < 60 && (Math.hypot(x - s.p.x, y - s.p.y) < 70 || (s.debris || []).some(o => !o.eaten && Math.hypot(o.x - x, o.y - y) < o.r + r + 10)));
  return { ...k, size, r, x, y, rot: Math.random() * 6, ph: Math.random() * 6 };
 },
 makeRival(s, i) { const side = i % 4; return { x: [30, W - 30, 320, 320][side], y: [190, 190, 50, H - 30][side], r: 13 + i * 3 + s.stage * 2, tx: 320, ty: 190, t: 0, seed: i, gone: 0 }; },
 control(s, dt) {
  const p = s.p, [mx, my] = tdInput(s, p.r * .6); p.cool = Math.max(0, p.cool - dt); p.dash = Math.max(0, p.dash - dt); p.hurt = Math.max(0, p.hurt - dt);
  const sp = (190 - p.r * 1.6) * 1.5;   // 50% faster than before, with no speed burst
  p.x = clamp(p.x + mx * sp * dt, p.r, W - p.r); p.y = clamp(p.y + my * sp * dt, 34 + p.r, H - 6 - p.r); if (mx) p.face = mx > 0 ? 1 : -1; if (mx || my) p.walk += dt * 9;
 },
 press() {},   // no speed burst any more: the lysosome is just faster
 grow(p, r) { p.r = Math.sqrt(p.r * p.r + r * r * .55); },
 update(s, dt) {
  if (s.phase !== 'fight') return; const p = s.p, st = LYSO_STAGES[s.stage];
  for (const d of s.debris) {
   if (d.eaten) continue; d.ph += dt; const dist = Math.hypot(d.x - p.x, d.y - p.y);
   if (dist < p.r * .9 + d.r * .5 && d.r < p.r * .92) { d.eaten = true; this.grow(p, d.r); tone(300 + d.size * 80, .07, 'triangle'); tdFloat(s, d.x, d.y - 10, '→ ' + d.made, '#ffd0dc'); run.score += 20 * (d.size + 1);
    tellOnceSh(s, 'ate' + d.size, ['Digested! Lysosome enzymes break molecules into building blocks the cell reuses.', 'A worn-out mitochondrion! Digesting your own worn-out parts is called autophagy ("self-eating").', 'A whole dead bacterium, digested. White blood cells use lysosomes this way to destroy bacteria.'][d.size]); }
   else if (dist < p.r + d.r && d.r >= p.r * .92) { tellOnceSh(s, 'big' + d.size, 'Too big to engulf yet. Digest smaller pieces to grow first.'); const a = Math.atan2(p.y - d.y, p.x - d.x); p.x = d.x + Math.cos(a) * (p.r + d.r); p.y = d.y + Math.sin(a) * (p.r + d.r); }
  }
  s.debris = s.debris.filter(d => !d.eaten); while (s.debris.length < st.debris - 4) s.debris.push(this.makeDebris(s, Math.random() < .2 ? 2 : Math.random() < .4 ? 1 : 0));
  // catch-up: if you haven't grown in a while, a few small pieces drift in near you
  p.still = (p.lastR === p.r ? (p.still || 0) + dt : 0); p.lastR = p.r;
  if (p.still > 15) { p.still = 0; for (let i = 0; i < 3; i++) { const a = Math.random() * 6.28, d = p.r + 40 + Math.random() * 40, x = clamp(p.x + Math.cos(a) * d, 30, W - 30), y = clamp(p.y + Math.sin(a) * d, 50, H - 40); s.debris.push({ ...DEBRIS[0][i], size: 0, r: 7, x, y, rot: 0, ph: 0 }); } tellOnceSh(s, 'assist', 'Some small debris drifted in nearby. Grab the small pieces first!'); }
  // never run out of things you can actually eat
  if (s.debris.filter(d => d.r < p.r * .9).length < 4 && s.debris.length < st.debris + 6) s.debris.push(this.makeDebris(s, p.r > 26 ? 1 : 0));
  for (const r of s.rivals) {
   if (r.gone > 0) { r.gone -= dt; if (r.gone <= 0) Object.assign(r, this.makeRival(s, r.seed), { r: 12 + s.stage * 2 }); continue; }
   r.t -= dt; const bigger = r.r > p.r * 1.08;
   if (r.t <= 0) { r.t = 1 + Math.random(); const food = s.debris.filter(d => d.r < r.r * .9).sort((a, b) => Math.hypot(a.x - r.x, a.y - r.y) - Math.hypot(b.x - r.x, b.y - r.y))[0]; const chase = bigger && Math.hypot(p.x - r.x, p.y - r.y) < 170 && Math.random() < .55; r.tx = chase ? p.x : food ? food.x : 60 + Math.random() * 520; r.ty = chase ? p.y : food ? food.y : 60 + Math.random() * 260; }
   const dx = r.tx - r.x, dy = r.ty - r.y, dd = Math.hypot(dx, dy), sp = 92 - r.r * .6; if (dd > 4) { r.x += dx / dd * sp * dt; r.y += dy / dd * sp * dt; }
   for (const d of s.debris) if (!d.eaten && d.r < r.r * .9 && Math.hypot(d.x - r.x, d.y - r.y) < r.r * .85) { d.eaten = true; r.r = Math.min(70, Math.sqrt(r.r * r.r + d.r * d.r * .5)); }
   const touch = Math.hypot(p.x - r.x, p.y - r.y) < (p.r + r.r) * .82;
   if (touch && p.hurt <= 0) {
    if (r.r > p.r * 1.08) { const lost = p.r / Math.SQRT2; r.r = Math.min(70, Math.sqrt(r.r * r.r + (p.r * p.r - lost * lost))); p.r = Math.max(12, lost); p.hurt = 1.6; const a = Math.atan2(p.y - r.y, p.x - r.x); p.x = clamp(p.x + Math.cos(a) * 60, p.r, W - p.r); p.y = clamp(p.y + Math.sin(a) * 60, 34 + p.r, H - 6 - p.r); shake = 6; tone(120, .25, 'sawtooth', .03); run.retries++;
     toast('A bigger lysosome fused with you and took half your load! (Lysosomes really do fuse.) Stay away from red rings.', 4); }
    else if (p.r > r.r * 1.08) { this.grow(p, r.r * 1.1); r.gone = 3; burst(r.x, r.y, '#ff9ab8', 20); tone(700, .15, 'triangle'); tellOnceSh(s, 'fuse', 'You absorbed a smaller lysosome. When lysosomes fuse, their contents combine.'); }
    else { const a = Math.atan2(p.y - r.y, p.x - r.x); p.x += Math.cos(a) * 6; p.y += Math.sin(a) * 6; }
   }
  }
  if (p.r >= st.target) shooterStageClear(s);
 },
 hud(s) { return s.p ? 'Size ' + Math.round(s.p.r) + ' / ' + LYSO_STAGES[Math.min(2, s.stage)].target : ''; },
 drawDebris(d) {
  const g = ctx; if (d.size === 0) { g.save(); g.imageSmoothingEnabled = true; g.translate(d.x, d.y); g.rotate(Math.sin(d.ph) * .2); g.drawImage(moleculeIcon(d.key), -d.r * 1.6, -d.r * 1.6, d.r * 3.2, d.r * 3.2); g.restore(); return; }
  if (d.size === 1) { dgMito(g, d.x, d.y, d.r * 2.6, d.r * 1.1, d.rot, { worn: true }); return; }
  // a dead bacterium: a rod with a cracked wall and leaking contents
  g.save(); g.translate(d.x, d.y); g.rotate(d.rot); dgRect(g, -d.r * 1.25, -d.r * .55, d.r * 2.5, d.r * 1.1, d.r * .55, '#56604a', '#9aa58a', 2);
  dgRect(g, -d.r * 1.05, -d.r * .38, d.r * 2.1, d.r * .76, d.r * .38, '#3c4434'); dgLine(g, [[-d.r * .2, -d.r * .55], [0, -d.r * .1], [-d.r * .3, d.r * .25]], '#1d2318', 2);
  for (let i = 0; i < 5; i++) dgCirc(g, d.r * (.6 + i * .18), d.r * (.5 + Math.sin(i) * .2), 2, '#b8c49a'); g.restore();
 },
 draw(s) {
  tdFloor('#1d3a4a', '#0a1622', '#7ab8c8');
  if (s.phase === 'card') { const st = LYSO_STAGES[s.stage]; tdGuide(s, '#ff9ab8', st.guide[0], st.guide.slice(1), () => { dgLyso(ctx, 230, 150, 26); text('YOU', 230, 196, 9, '#7cf7df', 'center'); this.drawDebris({ size: 0, key: 'oldProtein', r: 9, x: 330, y: 150, ph: 0 }); dgMito(ctx, 410, 150, 40, 17, .2, { worn: true }); this.drawDebris({ size: 2, r: 20, x: 500, y: 150, rot: -.3, ph: 0 }); text('small · medium · big', 415, 196, 9, '#cfe4f0', 'center'); }); return; }
  if (!s.p) return; const p = s.p;
  for (const d of s.debris) this.drawDebris(d);
  for (const r of s.rivals) { if (r.gone > 0) continue; dgLyso(ctx, r.x, r.y, r.r); const big = r.r > p.r * 1.08; ctx.strokeStyle = big ? '#ff5d78' : '#9effc4'; ctx.lineWidth = 2.5; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.arc(r.x, r.y, r.r + 5, 0, 7); ctx.stroke(); ctx.setLineDash([]); text(big ? 'BIGGER!' : 'smaller', r.x, r.y - r.r - 10, 8, big ? '#ffb0c0' : '#c8ffe0', 'center'); }
  // the player: a lysosome with the Ranger riding inside
  ctx.globalAlpha = p.hurt > 0 && Math.floor(clock * 12) % 2 ? .5 : 1; dgLyso(ctx, p.x, p.y, p.r); ctx.strokeStyle = '#7cf7df'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.arc(p.x, p.y, p.r + 3, 0, 7); ctx.stroke();
  tdRanger(p.x, p.y + p.r * .45, p.face, p.dash > 0 ? 11 : [0, 1, 2, 3][Math.floor(p.walk) % 4], clamp(p.r / 70, .22, .55), .95); ctx.globalAlpha = 1;
  if (p.dash > 0) burst(p.x - p.face * p.r, p.y, '#ffd0dc', 1);
  tdFloats(s);
  const st = LYSO_STAGES[Math.min(2, s.stage)], k = clamp(p.r / st.target, 0, 1); rect('#06101ecc', W - 196, H - 30, 188, 22); text('SIZE', W - 188, H - 15, 8, '#ffd0dc'); rect('#26364f', W - 154, H - 23, 138, 8); rect('#ff9ab8', W - 154, H - 23, 138 * k, 8);
 }
};

/* ======================= SMOOTH ER: detox spray ======================= */
const TD_TILE = 20, TD_COLS = 32, TD_ROWS = 15, TD_TOP = 40;
const SER_STAGES = [
 { target: 75, spill: 3, spreaders: 1, seep: .02, hp: 4, guide: ['DETOX', 'Toxins from dead bacteria are spilling across the cell.', 'Hold Z to spray detox enzymes and turn the goo clean.'] },
 { target: 82, spill: 5, spreaders: 2, seep: .03, hp: 5, guide: ['STOP THE LEAKS', 'Dying bacteria keep leaking toxins. Spray them until they break apart.', 'Smooth ER enzymes make toxins dissolve in water so they can be flushed out.'] },
 { target: 88, spill: 7, spreaders: 3, seep: .045, hp: 6, guide: ['LIVER CELL ON OVERTIME', 'Liver cells are packed with smooth ER because they clean the blood.', 'Alcohol and many drugs are broken down the same way.'] }];
SHOOTERS.smoother = {
 noBreach: true,
 controls: 'Top-down mode! Move with the arrow keys and hold Z to spray. On a touchscreen, hold a finger on the goo: you walk to it and spray it.',
 line: 'You step onto the battlefield and the stench of cell death hits you. Toxins from slain bacteria are everywhere. Smooth ER enzymes change toxins so they dissolve in water and can be flushed out. Spray the cell clean!',
 stageIntro(s) { s.phase = 'card'; },
 begin(s) { s.phase = 'fight'; this.setup(s); },
 rewind(s) { this.setup(s); },
 setup(s) {
  const st = SER_STAGES[s.stage]; s.p = { x: 320, y: 200, face: 1, walk: 0, dir: [1, 0], spray: false }; s.tiles = new Float32Array(TD_COLS * TD_ROWS); s.spark = [];
  for (let k = 0; k < st.spill; k++) { const cx = 2 + Math.floor(Math.random() * (TD_COLS - 4)), cy = 1 + Math.floor(Math.random() * (TD_ROWS - 2)), rad = 2 + Math.random() * 2.5; for (let j = 0; j < TD_ROWS; j++) for (let i = 0; i < TD_COLS; i++) if (Math.hypot(i - cx, (j - cy) * 1.3) < rad + Math.random()) s.tiles[j * TD_COLS + i] = 1; }
  s.spreaders = []; for (let i = 0; i < st.spreaders; i++) s.spreaders.push({ x: 60 + Math.random() * 520, y: 70 + Math.random() * 240, hp: st.hp, max: st.hp, tx: 320, ty: 200, t: 0, walk: 0, face: 1, hurt: 0 });
 },
 tileAt(x, y) { const i = Math.floor(x / TD_TILE), j = Math.floor((y - TD_TOP) / TD_TILE); return i >= 0 && j >= 0 && i < TD_COLS && j < TD_ROWS ? j * TD_COLS + i : -1; },
 cleanPct(s) { let c = 0; for (const v of s.tiles) if (v < .05) c++; return c / s.tiles.length * 100; },
 control(s, dt) {
  const p = s.p, [mx, my] = tdInput(s, 64); p.x = clamp(p.x + mx * 140 * dt, 14, W - 14); p.y = clamp(p.y + my * 140 * dt, TD_TOP + 18, H - 8); if (mx || my) { p.walk += dt * 10; if (!s.held) p.dir = [mx, my]; } if (mx) p.face = mx > 0 ? 1 : -1;
  if (s.held) { const dx = s.aim.x - p.x, dy = s.aim.y - (p.y - 26), d = Math.hypot(dx, dy) || 1; p.dir = [dx / d, dy / d]; if (Math.abs(dx) > 4) p.face = dx > 0 ? 1 : -1; }
  p.spray = keys.has('KeyZ') || keys.has('Space') || s.held;
 },
 press() {},
 update(s, dt) {
  if (s.phase !== 'fight' || !s.p) return; const p = s.p, st = SER_STAGES[s.stage];
  // the spray: a cone of enzyme droplets that cleans tiles and hurts the leaking bacteria
  if (p.spray) {
   const ox = p.x + p.dir[0] * 16, oy = p.y - 26 + p.dir[1] * 16, ang = Math.atan2(p.dir[1], p.dir[0]);
   for (let n = 0; n < 3; n++) { const a = ang + (Math.random() - .5) * .5, sp = 220 + Math.random() * 80; s.spark.push({ x: ox, y: oy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: .42 }); }
   for (let j = 0; j < TD_ROWS; j++) for (let i = 0; i < TD_COLS; i++) { const k = j * TD_COLS + i; if (s.tiles[k] <= 0) continue; const tx = i * TD_TILE + 10, ty = TD_TOP + j * TD_TILE + 10, dx = tx - p.x, dy = ty - (p.y - 26), d = Math.hypot(dx, dy); if (d > 124) continue; let da = Math.abs(Math.atan2(dy, dx) - ang); if (da > Math.PI) da = 2 * Math.PI - da; if (da < .42 || d < 34) { s.tiles[k] = Math.max(0, s.tiles[k] - 2.6 * dt); } }
   for (const b of s.spreaders) { if (b.hp <= 0) continue; const dx = b.x - p.x, dy = (b.y - 20) - (p.y - 26), d = Math.hypot(dx, dy); let da = Math.abs(Math.atan2(dy, dx) - ang); if (da > Math.PI) da = 2 * Math.PI - da; if (d < 130 && da < .4) { b.hurt = .1; b.hp -= 2.2 * dt; if (b.hp <= 0) { burst(b.x, b.y - 20, '#9effc4', 24); tone(240, .2, 'square', .02); run.score += 150; tellOnceSh(s, 'leak', 'Leak stopped! Now clean up what it spilled.'); } } }
   if (Math.floor(clock * 8) % 2) tone(900 + Math.random() * 200, .02, 'triangle', .004);
  }
  for (const sp of s.spark) { sp.life -= dt; sp.x += sp.vx * dt; sp.y += sp.vy * dt; } s.spark = s.spark.filter(x => x.life > 0);
  // leaking bacteria wander and leave toxin behind them
  for (const b of s.spreaders) {
   if (b.hp <= 0) continue; b.t -= dt; b.hurt = Math.max(0, b.hurt - dt); if (b.t <= 0) { b.t = 1.5 + Math.random() * 1.5; b.tx = 40 + Math.random() * 560; b.ty = TD_TOP + 30 + Math.random() * 260; }
   const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy); if (d > 3) { b.x += dx / d * 46 * dt; b.y += dy / d * 46 * dt; b.walk += dt * 8; b.face = dx > 0 ? 1 : -1; }
   const k = this.tileAt(b.x, b.y - 4); if (k >= 0) s.tiles[k] = Math.min(1, s.tiles[k] + 1.5 * dt);
   if (Math.random() < dt * .25) { const ci = Math.floor(b.x / TD_TILE), cj = Math.floor((b.y - TD_TOP) / TD_TILE); for (let j = cj - 1; j <= cj + 1; j++) for (let i = ci - 1; i <= ci + 1; i++) if (i >= 0 && j >= 0 && i < TD_COLS && j < TD_ROWS) s.tiles[j * TD_COLS + i] = 1; }
  }
  // toxins slowly seep into clean floor next to them
  if (Math.random() < .5) for (let n = 0; n < 6; n++) { const k = Math.floor(Math.random() * s.tiles.length); if (s.tiles[k] > .6 && Math.random() < st.seep * 20 * dt * 2) { const nb = [k - 1, k + 1, k - TD_COLS, k + TD_COLS][Math.floor(Math.random() * 4)]; if (nb >= 0 && nb < s.tiles.length && s.tiles[nb] < .3) s.tiles[nb] = .5; } }
  s.pct = this.cleanPct(s);
  if (s.pct >= st.target && s.spreaders.every(b => b.hp <= 0)) shooterStageClear(s);
  else if (s.pct >= st.target) tellOnceSh(s, 'stillleak', 'Clean enough, but a bacterium is still leaking. Spray it until it breaks apart.');
 },
 hud(s) { return s.pct !== undefined ? 'Clean ' + Math.round(s.pct) + '%' : ''; },
 draw(s) {
  tdFloor('#173a44', '#0a1622', '#7ab8c8');
  if (s.phase === 'card') { const st = SER_STAGES[s.stage]; tdGuide(s, '#7ff1e2', st.guide[0], st.guide.slice(1), () => { for (let i = 0; i < 5; i++) { rect('#5a2a6a', 200 + i * 22, 130, 20, 20); rect('#7a3a8a', 202 + i * 22, 132, 6, 6); } text('toxin', 255, 168, 9, '#e6c8ff', 'center'); text('→', 320, 145, 18, '#7ff1e2', 'center'); for (let i = 0; i < 5; i++) rect('#1c4a52', 345 + i * 22, 130, 20, 20); text('clean', 400, 168, 9, '#9effc4', 'center'); dgSmoothER(ctx, 250, 186, 140, 30); }); return; }
  if (!s.tiles) return; const p = s.p;
  // clean floor: faint tiles; toxins: overlapping blobs that merge into goo puddles, with bubbles
  for (let j = 0; j < TD_ROWS; j++) for (let i = 0; i < TD_COLS; i++) rect('#13404755', i * TD_TILE, TD_TOP + j * TD_TILE, TD_TILE - 1, TD_TILE - 1);
  const goo = (rad, col) => { ctx.fillStyle = col; ctx.beginPath(); for (let j = 0; j < TD_ROWS; j++) for (let i = 0; i < TD_COLS; i++) { const v = s.tiles[j * TD_COLS + i]; if (v <= .05) continue; const x = i * TD_TILE + 10 + Math.sin(i * 2.1 + j) * 2, y = TD_TOP + j * TD_TILE + 10 + Math.cos(i + j * 1.7) * 2, r = rad * (.55 + .45 * v); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, 7); } ctx.fill(); };
  goo(19, '#1a0824'); goo(16, '#4e2070'); goo(12, '#6e3290'); ctx.save(); ctx.translate(-3, -4); goo(6, '#c58cff55'); ctx.restore(); ctx.save(); ctx.translate(4, 3); goo(3.5, '#a8e05a66'); ctx.restore();
  for (let j = 0; j < TD_ROWS; j++) for (let i = 0; i < TD_COLS; i++) { const v = s.tiles[j * TD_COLS + i]; if (v <= .4 || (i * 7 + j * 3) % 3) continue; const x = i * TD_TILE, y = TD_TOP + j * TD_TILE, b = Math.abs(Math.sin(clock * 2.4 + i * 1.7 + j)); ctx.fillStyle = '#a8e05a'; ctx.globalAlpha = .55 + .4 * b; ctx.beginPath(); ctx.arc(x + 7, y + 8, 2 + b * 1.6, 0, 7); ctx.fill(); ctx.fillStyle = '#d8a8ff'; ctx.beginPath(); ctx.arc(x + 14, y + 13, 1.4 + (1 - b) * 1.4, 0, 7); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.strokeStyle = '#7ff1e255'; ctx.lineWidth = 1; ctx.strokeRect(.5, TD_TOP + .5, W - 1, TD_ROWS * TD_TILE - 1);
  const ents = [...s.spreaders.filter(b => b.hp > 0).map(b => ({ y: b.y, d: () => { tdEnemy('bacteria', Math.floor(b.walk) % 2, b.x, b.y, b.face, .62, b.hurt > 0 ? .6 : 1); rect('#17233c', b.x - 16, b.y - 58, 32, 3); rect('#d0ed8e', b.x - 16, b.y - 58, 32 * b.hp / b.max, 3); if (Math.floor(clock * 2) % 2) text('LEAKING', b.x, b.y - 64, 7, '#e6c8ff', 'center'); } })), { y: p.y, d: () => tdRanger(p.x, p.y, p.face, p.spray ? 13 : (Math.abs(p.walk % 4) > 0 && (keys.size || s.held) ? [1, 2, 3][Math.floor(p.walk) % 3] : 0), .64) }];
  ents.sort((a, b) => a.y - b.y).forEach(e => e.d());
  for (const sp of s.spark) { ctx.globalAlpha = sp.life / .42; rect(Math.random() < .5 ? '#7ff1e2' : '#e8fff8', sp.x, sp.y, 3, 3); } ctx.globalAlpha = 1;
  if (s.held) shooterCrosshair(s, '#7ff1e2');
  const st = SER_STAGES[Math.min(2, s.stage)], k = (s.pct || 0) / 100; rect('#06101ecc', W - 216, H - 30, 208, 22); text('CLEAN', W - 208, H - 15, 8, '#9effc4'); rect('#26364f', W - 166, H - 23, 150, 8); rect('#7ff1e2', W - 166, H - 23, 150 * k, 8); rect('#ffd36b', W - 166 + 150 * st.target / 100, H - 26, 2, 14);
 }
};

/* ======================= MITOCHONDRIA: defend the mtDNA ring ======================= */
const RING = { x: 320, y: 194, rIn: 92, rOut: 152 }, SEGS = 12;
/* one longer stage (stages:1): the virions come faster and faster, then a giant hacker virion as the mini-boss */
const MITO_STAGES = [
 { count: 14, every: [2.4, 1.8], hp: 2, mini: 7, guide: ['DEFEND THE mtDNA RING', 'Mitochondria have their own small, circular DNA: 37 genes, many for ATP.', 'Virions land on it to hack it. Punch them off (Z) before a section turns red.', 'Hold out to the end: a GIANT HACKER virion is coming.'] }];
SHOOTERS.mito = {
 noBreach: true, stages: 1,
 controls: 'Top-down mode! Run around the ring with the arrow keys (or hold a finger on the screen) and punch with Z.',
 line: 'This virus is relentless! It is going after the mitochondria too, trying to hack their DNA so they power the virus instead of the cell. Defend the ring!',
 stageIntro(s) { s.phase = 'card'; },
 begin(s) { s.phase = 'fight'; this.setup(s); },
 rewind(s) { this.setup(s); },
 setup(s) { const st = MITO_STAGES[s.stage] || MITO_STAGES[0]; s.p = { x: RING.x, y: RING.y + (RING.rIn + RING.rOut) / 2, face: 1, walk: 0, act: 0, hit: false }; s.seg = new Array(SEGS).fill(0); s.hacked = new Array(SEGS).fill(false); s.vir = []; s.toSpawn = st.count; s.spawnT = .8; s.mini = st.mini ? 1 : 0; s.escortT = 0; },
 polar(x, y) { return [Math.atan2(y - RING.y, x - RING.x), Math.hypot(x - RING.x, y - RING.y)]; },
 control(s, dt) {
  const p = s.p, [mx, my] = tdInput(s, 30); p.act = Math.max(0, p.act - dt);
  if (p.act <= 0) { p.x += mx * 150 * dt; p.y += my * 150 * dt; if (mx || my) p.walk += dt * 10; if (mx) p.face = mx > 0 ? 1 : -1; }
  const [a, r] = this.polar(p.x, p.y), rc = clamp(r, RING.rIn + 14, RING.rOut - 8); p.x = RING.x + Math.cos(a) * rc; p.y = RING.y + Math.sin(a) * rc;
  if (s.held) { const near = s.vir.find(v => v.state === 'on' && Math.hypot(v.x - p.x, v.y - p.y) < 40); if (near && p.act <= 0) this.press(s); }
 },
 press(s) { const p = s.p; if (s.phase !== 'fight' || p.act > 0) return; p.act = .32; p.hit = false; tone(240, .07, 'triangle');
  // turn toward the nearest virion in reach, so a punch never whiffs behind you
  const t = s.vir.filter(v => v.hp > 0 && v.state !== 'fly' && Math.hypot(v.x - p.x, v.y - p.y) < 56).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0]; if (t && Math.abs(t.x - p.x) > 2) p.face = t.x > p.x ? 1 : -1; },
 update(s, dt) {
  if (s.phase !== 'fight' || !s.p) return; const p = s.p, st = MITO_STAGES[s.stage];
  if (p.act > 0 && !p.hit && p.act < .2) { p.hit = true; for (const v of s.vir) { if (v.hp <= 0 || v.state === 'fly') continue; const dx = v.x - p.x, dy = v.y - p.y; if (Math.hypot(dx, dy) < 50 && dx * p.face > -14) { v.hp--; v.hurt = .2; burst(v.x, v.y - 20, '#d0fff0', 10); shake = 2; const [a, r] = this.polar(v.x, v.y), na = a + (Math.random() < .5 ? -.35 : .35); v.x = RING.x + Math.cos(na) * r; v.y = RING.y + Math.sin(na) * r; v.state = 'off'; v.t = .9; if (v.hp <= 0) { burst(v.x, v.y - 20, '#ffd36b', 18); run.score += 60; tone(150, .14, 'square', .02); } } } }
  const drop = (hp, boss) => { const a = Math.random() * Math.PI * 2, mid = (RING.rIn + RING.rOut) / 2 + (boss ? 0 : (Math.random() - .5) * 30); s.vir.push({ a, x: RING.x + Math.cos(a) * mid, y: RING.y + Math.sin(a) * mid, fly: 1, state: 'fly', hp, max: hp, boss, t: 0, hurt: 0, walk: 0 }); };
  if (s.toSpawn > 0) { s.spawnT -= dt; if (s.spawnT <= 0) { const k = 1 - s.toSpawn / st.count; s.spawnT = st.every[0] + (st.every[1] - st.every[0]) * k; s.toSpawn--; drop(st.hp, false); } }
  else if (s.mini && !s.vir.some(v => v.hp > 0)) { s.mini = 0; drop(st.mini, true); shake = 6; tone(90, .5, 'sawtooth', .04); toast('MINI-BOSS: a GIANT HACKER virion! It takes 7 punches. Keep knocking it off the ring!', 4); }
  const big = s.vir.find(v => v.boss && v.hp > 0);
  if (big && big.state !== 'fly') { s.escortT -= dt; if (s.escortT <= 0) { s.escortT = 4.5; if (s.vir.filter(v => v.hp > 0 && !v.boss).length < 1) drop(st.hp, false); } }
  for (const v of s.vir) {
   if (v.hp <= 0) continue; v.hurt = Math.max(0, v.hurt - dt); v.walk += dt * 6;
   if (v.state === 'fly') { v.fly -= dt * 1.2; if (v.fly <= 0) { v.state = 'on'; shake = 2; burst(v.x, v.y, '#c58cff', 8); } continue; }
   if (v.state === 'off') { v.t -= dt; if (v.t <= 0) v.state = 'on'; continue; }
   const [a] = this.polar(v.x, v.y), k = ((Math.floor(((a + Math.PI * 2) % (Math.PI * 2)) / (Math.PI * 2) * SEGS)) % SEGS + SEGS) % SEGS; v.seg = k;
   if (!s.hacked[k]) { s.seg[k] = Math.min(1, s.seg[k] + (v.boss ? .15 : .11) * dt); if (s.seg[k] >= 1) { s.hacked[k] = true; shake = 5; tone(100, .3, 'sawtooth', .03); toast('A section of the mtDNA was hacked! Its genes now work for the virus.', 3); } }
  }
  for (let k = 0; k < SEGS; k++) if (!s.hacked[k] && !s.vir.some(v => v.hp > 0 && v.state === 'on' && v.seg === k)) s.seg[k] = Math.max(0, s.seg[k] - .07 * dt);
  const hacked = s.hacked.filter(Boolean).length;
  if (hacked >= 4) { run.retries++; world.rewind = 1.4; toast('◀◀ REWIND — the mitochondrion was hacked and now powers the virus. Knock virions off before a section turns fully red.', 5);
   const bossLeft = s.vir.some(v => v.boss && v.hp > 0); s.seg.fill(0); s.hacked.fill(false); s.vir = []; s.spawnT = 1.5;   // the ring is repaired; you lose a little ground, not the whole stage
   if (bossLeft) s.mini = 1; else s.toSpawn = Math.min(st.count, s.toSpawn + 3); return; }
  if (s.toSpawn <= 0 && !s.mini && !s.vir.some(v => v.hp > 0)) { s.fx.push({ kind: 'pop', x: W / 2, y: 120, t: 0, dur: 1.6, txt: 'THE RING IS SAFE!', color: '#ffd2a0', big: true }); shooterStageClear(s); }
 },
 atp(s) { let c = 0; for (let k = 0; k < SEGS; k++) c += s.hacked[k] ? 1 : s.seg[k] * .5; return 1 - c / 4; },
 hud(s) { return s.seg ? (s.toSpawn > 0 ? 'Virions ' + (MITO_STAGES[0].count - s.toSpawn) + '/' + MITO_STAGES[0].count + ' · ' : s.mini || s.vir.some(v => v.boss && v.hp > 0) ? 'Mini-boss · ' : '') + 'Hacked ' + s.hacked.filter(Boolean).length + '/4 · ATP to cell ' + Math.round(clamp(this.atp(s), 0, 1) * 100) + '%' : ''; },
 drawRing(s) {
  const g = ctx, { x, y, rIn, rOut } = RING, mid = (rIn + rOut) / 2;
  // the band: base pairs across the ring between two sugar-phosphate backbones
  g.fillStyle = '#2a1408'; g.beginPath(); g.arc(x, y, rOut + 6, 0, 7); g.arc(x, y, rIn - 6, 0, 7, true); g.fill();
  const N = 96; for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2, k = Math.floor(i / N * SEGS), bad = s.seg ? s.seg[k] : 0, c = ['#ff5c6c', '#ffd23f', '#3ddc84', '#4aa3ff'][i % 4]; g.strokeStyle = c; g.globalAlpha = .55 + .3 * Math.sin(i * .7 + clock); g.lineWidth = 3.4; g.beginPath(); g.moveTo(x + Math.cos(a) * (rIn + 6), y + Math.sin(a) * (rIn + 6)); g.lineTo(x + Math.cos(a) * (rOut - 6), y + Math.sin(a) * (rOut - 6)); g.stroke(); }
  g.globalAlpha = 1;
  for (const [r0, ph] of [[rIn + 4, 0], [rOut - 4, Math.PI]]) { g.strokeStyle = '#c9d8ff'; g.lineWidth = 4; g.beginPath(); for (let i = 0; i <= 160; i++) { const a = i / 160 * Math.PI * 2, rr = r0 + Math.sin(a * 16 + ph) * 1.2; g.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); } g.stroke(); }
  if (s.seg) for (let k = 0; k < SEGS; k++) { const v = s.hacked[k] ? 1 : s.seg[k]; if (v <= 0.01) continue; const a0 = k / SEGS * Math.PI * 2, a1 = (k + 1) / SEGS * Math.PI * 2; g.fillStyle = s.hacked[k] ? 'rgba(255,40,70,' + (.55 + .15 * Math.sin(clock * 6)) + ')' : 'rgba(255,60,90,' + v * .6 + ')'; g.beginPath(); g.arc(x, y, rOut, a0, a1); g.arc(x, y, rIn, a1, a0, true); g.closePath(); g.fill(); if (s.hacked[k]) { const am = (a0 + a1) / 2; text('HACKED', x + Math.cos(am) * mid, y + Math.sin(am) * mid + 3, 7, '#fff', 'center'); } }
  g.strokeStyle = '#06101e'; g.lineWidth = 1; for (let k = 0; k < SEGS; k++) { const a = k / SEGS * Math.PI * 2; g.beginPath(); g.moveTo(x + Math.cos(a) * rIn, y + Math.sin(a) * rIn); g.lineTo(x + Math.cos(a) * rOut, y + Math.sin(a) * rOut); g.stroke(); }
  text('mtDNA', x, y - 12, 12, '#ffd2a0', 'center'); text('circular · 37 genes', x, y + 6, 8, '#d8b090', 'center');
 },
 draw(s) {
  const g = ctx; const gr = g.createRadialGradient(320, 194, 30, 320, 194, 380); gr.addColorStop(0, '#5c230e'); gr.addColorStop(1, '#1a0904'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
  const R = dgSeeded(9); for (let i = 0; i < 160; i++) { g.fillStyle = '#b05a30'; g.globalAlpha = .3 + R() * .4; g.fillRect(R() * W, R() * H, 1.6, 1.6); } g.globalAlpha = 1;
  // cristae folds at the screen edges: we are inside the matrix
  for (let i = 0; i < 8; i++) { const top = i % 2 === 0, x = 30 + i * 82; g.fillStyle = '#f6b46e'; g.globalAlpha = .35; g.beginPath(); g.ellipse(x, top ? 0 : H, 13, 46, 0, 0, 7); g.fill(); g.globalAlpha = 1; }
  this.drawRing(s);
  if (s.phase === 'card') { const st = MITO_STAGES[Math.min(MITO_STAGES.length - 1, s.stage)]; rect('#050c1aee', 70, 64, 500, 168); rect('#ffb470', 70, 64, 500, 3); text(st.guide[0], 320, 90, 11, '#ffd2a0', 'center'); st.guide.slice(1).forEach((l, i) => text(l, 320, 120 + i * 18, 9, '#e8f6ff', 'center')); text('Press Z, tap or click to start', 320, 212, 9, '#ffb470', 'center'); return; }
  if (!s.p) return; const p = s.p;
  const ents = [];
  for (const v of s.vir) { if (v.hp <= 0) continue; if (v.state === 'fly') { const k = v.fly, sx = v.x + Math.cos(v.a) * 140 * k, sy = v.y + Math.sin(v.a) * 140 * k - 120 * k; g.fillStyle = '#00000055'; g.beginPath(); g.ellipse(v.x, v.y, 12 * (1 - k * .5), 4, 0, 0, 7); g.fill(); ents.push({ y: sy, d: () => tdEnemy('miniphage', 3, sx, sy, 1, v.boss ? .9 : .42) }); continue; }
   ents.push({ y: v.y, d: () => { tdEnemy('miniphage', v.state === 'on' ? 2 + Math.floor(v.walk) % 2 : 0, v.x, v.y, v.x < RING.x ? 1 : -1, v.boss ? .9 : .42, v.hurt > 0 ? .5 : 1); if (v.state === 'on') { g.strokeStyle = 'rgba(255,60,90,' + (.5 + .4 * Math.sin(clock * 10)) + ')'; g.lineWidth = 2; g.beginPath(); g.arc(v.x, v.y, v.boss ? 24 : 14, 0, 7); g.stroke(); } } }); }
  ents.push({ y: p.y, d: () => tdRanger(p.x, p.y, p.face, p.act > 0 ? (p.act > .22 ? 4 : p.act > .12 ? 6 : 7) : (keys.size || s.held ? [1, 2, 3][Math.floor(p.walk) % 3] : 0), .48) });
  ents.sort((a, b) => a.y - b.y).forEach(e => e.d());
  const k = clamp(this.atp(s), 0, 1); rect('#06101ecc', W - 236, H - 30, 228, 22); text('ATP →', W - 228, H - 15, 8, '#ffd2a0'); text('CELL', W - 190, H - 15, 8, '#9effc4'); rect('#ff5d78', W - 156, H - 23, 110, 8); rect('#9effc4', W - 156, H - 23, 110 * k, 8); text('VIRUS', W - 42, H - 15, 8, '#ffb0c0');
  if (s.held) shooterCrosshair(s, '#ffd2a0');
 }
};

/* ---------- 1.1 polish for the plainer modes: Mitochondria, Smooth ER, Lysosome (top-down) and Mitosis (shooter) ----------
   Game rules are untouched. What changes is what you see: a real place under your feet instead of a dark floor,
   effects when something is hit or cleaned, score pop-ups and combos (shfxKill / shfxPops from shooterfx.js). */
const TDFX={ves:[],atp:[],fume:[]};
function tdfxSeeded(n){return dgSeeded(n);}
/* ---------- floors ---------- */
function tdfxCytosolFloor(){const g=ctx;   // the lysosome roams the cytoplasm
 if(environment&&environment.width){const bgW=H*environment.width/environment.height;g.globalAlpha=.55;g.drawImage(environment,(W-bgW)/2,0,bgW,H);g.globalAlpha=1;}
 const gr=g.createRadialGradient(320,190,40,320,190,440);gr.addColorStop(0,'rgba(40,90,110,.55)');gr.addColorStop(1,'rgba(8,22,34,.86)');g.fillStyle=gr;g.fillRect(0,0,W,H);
 // rough ER sheets hugging the corners
 for(const [cx,cy,rot] of [[0,40,0],[W,H,Math.PI]]){g.save();g.translate(cx,cy);g.rotate(rot);for(let i=0;i<4;i++){g.strokeStyle='rgba(255,170,120,'+(.32-i*.05)+')';g.lineWidth=7;g.beginPath();for(let a=0;a<=20;a++){const x=a*9,y=20+i*16+Math.sin(a*.6+i)*5;a?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();g.fillStyle='rgba(255,210,170,.45)';for(let a=0;a<20;a+=2)g.fillRect(a*9,20+i*16+Math.sin(a*.6+i)*5-5,3,3);}g.restore();}
 // microtubules: long hollow fibers criss-crossing the cell
 const R=tdfxSeeded(31);for(let i=0;i<5;i++){const x0=R()*W,y0=R()<.5?0:H,x1=R()*W,y1=y0?0:H;g.strokeStyle='rgba(150,220,240,.12)';g.lineWidth=6;g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke();g.strokeStyle='rgba(220,250,255,.14)';g.lineWidth=1.5;g.setLineDash([3,4]);g.beginPath();g.moveTo(x0,y0);g.lineTo(x1,y1);g.stroke();g.setLineDash([]);}
 // drifting transport vesicles
 if(!TDFX.ves.length)for(let i=0;i<9;i++)TDFX.ves.push({x:Math.random()*W,y:40+Math.random()*(H-60),r:4+Math.random()*8,vx:(Math.random()-.5)*14,vy:(Math.random()-.5)*10});
 for(const v of TDFX.ves){v.x+=v.vx/60;v.y+=v.vy/60;if(v.x<-12)v.x=W+12;if(v.x>W+12)v.x=-12;if(v.y<30)v.y=H-10;if(v.y>H-6)v.y=34;g.fillStyle='rgba(180,240,255,.12)';g.beginPath();g.arc(v.x,v.y,v.r,0,7);g.fill();g.strokeStyle='rgba(200,250,255,.45)';g.lineWidth=1.2;g.stroke();}
 const R2=tdfxSeeded(5);for(let i=0;i<110;i++){g.fillStyle='#bfe8f2';g.globalAlpha=.18+R2()*.3;g.fillRect(R2()*W,R2()*H,1.5,1.5);}g.globalAlpha=1;}
function tdfxSerFloor(){const g=ctx;   // inside the smooth ER: a lumen threaded with glossy tubules
 if(environment&&environment.width){const bgW=H*environment.width/environment.height;g.globalAlpha=.45;g.drawImage(environment,(W-bgW)/2,0,bgW,H);g.globalAlpha=1;}
 const gr=g.createRadialGradient(320,190,40,320,190,440);gr.addColorStop(0,'rgba(30,96,104,.62)');gr.addColorStop(1,'rgba(8,26,34,.88)');g.fillStyle=gr;g.fillRect(0,0,W,H);
 const R=tdfxSeeded(17),tube=(pts,w)=>{for(const [lw,col] of [[w+4,'rgba(10,40,48,.7)'],[w,'rgba(80,200,200,.35)'],[w*.35,'rgba(200,255,250,.35)']]){g.strokeStyle=col;g.lineWidth=lw;g.lineCap='round';g.beginPath();pts.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.stroke();}};
 for(let i=0;i<9;i++){let x=R()*W,y=TD_TOP+R()*(H-TD_TOP),a=R()*6.28;const pts=[[x,y]];for(let k=0;k<7;k++){a+=(R()-.5)*1.2;x+=Math.cos(a)*44;y+=Math.sin(a)*30;pts.push([x,y]);}tube(pts,10+R()*6);}
 for(let i=0;i<14;i++){const x=R()*W,y=TD_TOP+R()*(H-TD_TOP);g.fillStyle='rgba(255,230,140,.22)';g.beginPath();g.arc(x,y,3+R()*4,0,7);g.fill();}}  // lipid droplets the smooth ER makes
const tdFloorPlain=tdFloor;
tdFloor=function(c0,c1,speck){if(ranger?.id==='lysosome')return tdfxCytosolFloor();if(ranger?.id==='smoother')return tdfxSerFloor();return tdFloorPlain(c0,c1,speck);};

/* ---------- Lysosome ---------- */
(function(){const L=SHOOTERS.lysosome;if(!L)return;const up=L.update,dr=L.draw;
 L.update=function(s,dt){const before=s.debris?s.debris.slice():[];const rv=s.rivals?s.rivals.map(r=>r.gone):[];up.call(this,s,dt);if(!s.p)return;
  s.comboT=Math.max(0,(s.comboT||0)-dt);if(!s.comboT)s.combo=0;
  for(const d of before)if(d.eaten&&!s.debris.includes(d)){s.combo=(s.comboT>0?s.combo||0:0)+1;s.comboT=1.8;s.fx.push({kind:'digest',x:d.x,y:d.y,r:d.r,t:0,dur:.55,size:d.size});
   if(s.combo>1)run.score+=Math.min(5,s.combo)*5;if(s.combo>=5&&s.combo%5===0){s.fx.push({kind:'pop',x:s.p.x,y:s.p.y-s.p.r-14,t:0,dur:.8,txt:'SPREE ×'+s.combo,big:s.combo>3,color:'#ffd0dc'});}}
  if(s.rivals)s.rivals.forEach((r,i)=>{if(r.gone>0&&!(rv[i]>0))s.fx.push({kind:'shock',x:r.x,y:r.y,t:0,dur:.45});});};
 L.draw=function(s){dr.call(this,s);if(s.phase!=='fight'||!s.p)return;const p=s.p,g=ctx;
  // enzymes swirling inside your lysosome, and a soft glow around it
  const gl=g.createRadialGradient(p.x,p.y,p.r*.8,p.x,p.y,p.r*1.6);gl.addColorStop(0,'rgba(255,150,190,.25)');gl.addColorStop(1,'rgba(255,150,190,0)');g.fillStyle=gl;g.beginPath();g.arc(p.x,p.y,p.r*1.6,0,7);g.fill();
  for(let i=0;i<10;i++){const a=clock*(1.4+i%3*.4)+i*.63,rr=p.r*(.35+.45*((i*37)%10)/10);g.fillStyle=i%2?'rgba(255,230,120,.75)':'rgba(255,120,170,.75)';g.beginPath();g.arc(p.x+Math.cos(a)*rr,p.y+Math.sin(a)*rr*.9,1.6+p.r*.03,0,7);g.fill();}
  for(const f of s.fx){const k=f.t/f.dur;
   if(f.kind==='digest'){const x=lerpN(f.x,p.x,k),y=lerpN(f.y,p.y,k),r=f.r*(1-k);g.globalAlpha=1-k*.6;g.fillStyle=f.size===2?'#b8c49a':f.size===1?'#f6b46e':'#ffd0dc';g.beginPath();g.arc(x,y,Math.max(1,r),0,7);g.fill();
    for(let i=0;i<4;i++){const a=i*1.57+k*8;g.fillStyle='#fff6';g.beginPath();g.arc(x+Math.cos(a)*r*1.3,y+Math.sin(a)*r*1.3,1.5,0,7);g.fill();}g.globalAlpha=1;}
   if(f.kind==='shock'){g.strokeStyle='rgba(255,154,184,'+(1-k)+')';g.lineWidth=4*(1-k)+1;g.beginPath();g.arc(f.x,f.y,10+70*k,0,7);g.stroke();}}
  shfxPops(s);};
})();

/* ---------- Smooth ER ---------- */
(function(){const S=SHOOTERS.smoother;if(!S)return;const up=S.update,dr=S.draw;
 S.update=function(s,dt){const was=s.tiles?Array.from(s.tiles):null,hp=s.spreaders?s.spreaders.map(b=>b.hp):[];up.call(this,s,dt);if(!s.tiles||!was)return;
  s.comboT=Math.max(0,(s.comboT||0)-dt);if(!s.comboT)s.combo=0;
  for(let k=0;k<s.tiles.length;k++)if(was[k]>.05&&s.tiles[k]<=.05){const i=k%TD_COLS,j=(k/TD_COLS)|0;s.fx.push({kind:'sparkle',x:i*TD_TILE+10,y:TD_TOP+j*TD_TILE+10,t:0,dur:.5});}
  s.spreaders.forEach((b,i)=>{if(hp[i]>0&&b.hp<=0)shfxKill(s,b.x,b.y-20,'#9effc4',150,false);});
  // toxic fumes rising off thick goo
  if(Math.random()<.6){const k=(Math.random()*s.tiles.length)|0;if(s.tiles[k]>.6){const i=k%TD_COLS,j=(k/TD_COLS)|0;TDFX.fume.push({x:i*TD_TILE+10,y:TD_TOP+j*TD_TILE+8,t:0,dur:1.4+Math.random()});}}
  for(const f of TDFX.fume)f.t+=dt;TDFX.fume=TDFX.fume.filter(f=>f.t<f.dur);};
 S.draw=function(s){dr.call(this,s);if(s.phase!=='fight'||!s.p)return;const p=s.p,g=ctx;
  for(const f of TDFX.fume){const k=f.t/f.dur;g.fillStyle='rgba(168,224,90,'+(.35*(1-k))+')';g.beginPath();g.arc(f.x+Math.sin(f.t*3+f.x)*4,f.y-k*26,3+k*5,0,7);g.fill();}
  if(p.spray){const ox=p.x+p.dir[0]*16,oy=p.y-26+p.dir[1]*16,ang=Math.atan2(p.dir[1],p.dir[0]),gr=g.createRadialGradient(ox,oy,4,ox,oy,124);gr.addColorStop(0,'rgba(127,241,226,.45)');gr.addColorStop(1,'rgba(127,241,226,0)');g.fillStyle=gr;g.beginPath();g.moveTo(ox,oy);g.arc(ox,oy,124,ang-.42,ang+.42);g.closePath();g.fill();}
  for(const f of s.fx)if(f.kind==='sparkle'){const k=f.t/f.dur;g.strokeStyle='rgba(220,255,250,'+(1-k)+')';g.lineWidth=1.5;const r=3+k*7;g.beginPath();g.moveTo(f.x-r,f.y);g.lineTo(f.x+r,f.y);g.moveTo(f.x,f.y-r);g.lineTo(f.x,f.y+r);g.stroke();}
  else if(f.kind==='shock'){const k=f.t/f.dur;g.strokeStyle='rgba(158,255,196,'+(1-k)+')';g.lineWidth=4*(1-k)+1;g.beginPath();g.arc(f.x,f.y,8+70*k,0,7);g.stroke();}
  shfxPops(s);};
})();

/* ---------- Mitochondria ---------- */
(function(){const M=SHOOTERS.mito;if(!M)return;const up=M.update;
 M.update=function(s,dt){const hp=s.vir?s.vir.map(v=>v.hp):[];up.call(this,s,dt);if(!s.vir)return;s.comboT=Math.max(0,(s.comboT||0)-dt);if(!s.comboT)s.combo=0;
  s.vir.forEach((v,i)=>{if(hp[i]>0&&v.hp<=0)shfxKill(s,v.x,v.y-20,'#ffd36b',60,false);else if(hp[i]>v.hp)s.fx.push({kind:'shock',x:v.x,y:v.y-20,t:0,dur:.3});});
  // the healthy ring keeps sending ATP out to the cell
  if(s.seg&&Math.random()<dt*9){const k=(Math.random()*SEGS)|0;if(!s.hacked[k]&&s.seg[k]<.5){const a=(k+.5)/SEGS*Math.PI*2;TDFX.atp.push({a,r:RING.rOut+6,v:90+Math.random()*60});}}
  for(const q of TDFX.atp)q.r+=q.v*dt;TDFX.atp=TDFX.atp.filter(q=>q.r<420);};
 function cristae(){const g=ctx;
  const gr=g.createRadialGradient(320,194,30,320,194,400);gr.addColorStop(0,'#8a3c18');gr.addColorStop(.6,'#4a1c0a');gr.addColorStop(1,'#1e0904');g.fillStyle=gr;g.fillRect(0,0,W,H);
  // the folded inner membrane: cristae reaching in from the top and bottom, studded with ATP synthase
  for(let i=0;i<9;i++){const top=i%2===0,x=10+i*78,len=110+((i*53)%40),wob=Math.sin(clock*.6+i)*3;
   g.save();g.translate(x+wob,top?-10:H+10);if(!top)g.scale(1,-1);
   g.fillStyle='rgba(246,180,110,.42)';g.strokeStyle='rgba(255,214,160,.8)';g.lineWidth=2.5;g.beginPath();g.moveTo(-15,0);g.bezierCurveTo(-17,len*.6,-10,len,0,len);g.bezierCurveTo(10,len,17,len*.6,15,0);g.closePath();g.fill();g.stroke();
   g.strokeStyle='rgba(120,40,10,.5)';g.lineWidth=1.5;g.beginPath();g.moveTo(-7,4);g.bezierCurveTo(-8,len*.6,-4,len-8,0,len-8);g.bezierCurveTo(4,len-8,8,len*.6,7,4);g.stroke();
   for(let k=1;k<6;k++){const yy=k*len/6.5;for(const sd of [-1,1]){const xx=sd*16;g.strokeStyle='rgba(255,230,190,.7)';g.lineWidth=1.5;g.beginPath();g.moveTo(xx,yy);g.lineTo(xx+sd*6,yy);g.stroke();g.fillStyle='rgba(255,226,120,.85)';g.beginPath();g.arc(xx+sd*9,yy,3,0,7);g.fill();g.fillStyle='rgba(255,255,255,.6)';g.fillRect(xx+sd*9+Math.cos(clock*8+k)*1.5-.5,yy-1,1.5,1.5);}}
   g.restore();}
  // matrix granules and mitochondrial ribosomes
  const R=dgSeeded(9);for(let i=0;i<120;i++){g.fillStyle=R()<.5?'#d08050':'#ffcc88';g.globalAlpha=.25+R()*.35;g.beginPath();g.arc(R()*W,R()*H,.8+R()*1.6,0,7);g.fill();}g.globalAlpha=1;
  // outer membrane framing the screen
  g.strokeStyle='rgba(255,190,130,.5)';g.lineWidth=4;g.strokeRect(4,4,W-8,H-8);g.strokeStyle='rgba(255,190,130,.25)';g.lineWidth=2;g.strokeRect(11,11,W-22,H-22);}
 function halo(s){const g=ctx,{x,y,rIn,rOut}=RING,pulse=.5+.5*Math.sin(clock*2.2),gr=g.createRadialGradient(x,y,rIn-20,x,y,rOut+40);gr.addColorStop(0,'rgba(255,200,120,0)');gr.addColorStop(.55,'rgba(255,200,120,'+(.18+.12*pulse)+')');gr.addColorStop(1,'rgba(255,200,120,0)');g.fillStyle=gr;g.beginPath();g.arc(x,y,rOut+40,0,7);g.fill();
  for(const q of TDFX.atp){const px=x+Math.cos(q.a)*q.r,py=y+Math.sin(q.a)*q.r*.9,al=clamp(1-(q.r-rOut)/260,0,1);g.globalAlpha=al;g.fillStyle='#ffe066';g.beginPath();g.arc(px,py,3,0,7);g.fill();g.fillStyle='#fff';g.fillRect(px-1,py-1,2,2);g.strokeStyle='rgba(255,224,102,.5)';g.lineWidth=2;g.beginPath();g.moveTo(px,py);g.lineTo(px-Math.cos(q.a)*10,py-Math.sin(q.a)*9);g.stroke();}g.globalAlpha=1;}
 M.draw=function(s){const g=ctx;cristae();halo(s);this.drawRing(s);
  if(s.phase==='card'){const st=MITO_STAGES[Math.min(MITO_STAGES.length-1,s.stage)];rect('#050c1aee',70,64,500,168);rect('#ffb470',70,64,500,3);text(st.guide[0],320,90,11,'#ffd2a0','center');st.guide.slice(1).forEach((l,i)=>text(l,320,120+i*18,9,'#e8f6ff','center'));text('Press Z, tap or click to start',320,212,9,'#ffb470','center');return;}
  if(!s.p)return;const p=s.p,ents=[];
  for(const v of s.vir){if(v.hp<=0)continue;
   if(v.state==='fly'){const k=v.fly,sx=v.x+Math.cos(v.a)*140*k,sy=v.y+Math.sin(v.a)*140*k-120*k;g.fillStyle='#00000066';g.beginPath();g.ellipse(v.x,v.y,14*(1-k*.5),5,0,0,7);g.fill();g.strokeStyle='rgba(255,80,110,'+(.6*(1-k))+')';g.lineWidth=1.5;g.beginPath();g.arc(v.x,v.y,10+12*k,0,7);g.stroke();
    ents.push({y:sy,d:()=>{const gl=g.createRadialGradient(sx,sy-20,2,sx,sy-20,30);gl.addColorStop(0,'rgba(190,120,255,.5)');gl.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gl;g.beginPath();g.arc(sx,sy-20,30,0,7);g.fill();tdEnemy('miniphage',3,sx,sy,1,v.boss?1.05:.56);}});continue;}
   ents.push({y:v.y,d:()=>{const gl=g.createRadialGradient(v.x,v.y-18,2,v.x,v.y-18,v.boss?40:28);gl.addColorStop(0,v.state==='on'?'rgba(255,60,90,.45)':'rgba(190,120,255,.35)');gl.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gl;g.beginPath();g.arc(v.x,v.y-18,v.boss?40:28,0,7);g.fill();
    tdEnemy('miniphage',v.state==='on'?2+Math.floor(v.walk)%2:0,v.x,v.y,v.x<RING.x?1:-1,v.boss?1.05:.56,v.hurt>0?.5:1);
    if(v.state==='on'){g.strokeStyle='rgba(255,60,90,'+(.5+.4*Math.sin(clock*10))+')';g.lineWidth=2;g.beginPath();g.arc(v.x,v.y,v.boss?24:14,0,7);g.stroke();for(let i=0;i<3;i++){const a=clock*6+i*2.1;rect('#ff5d78',v.x+Math.cos(a)*9-1,v.y+Math.sin(a)*4-1,2,2);}}
    }});}
  ents.push({y:p.y,d:()=>tdRanger(p.x,p.y,p.face,p.act>0?(p.act>.22?4:p.act>.12?6:7):(keys.size||s.held?[1,2,3][Math.floor(p.walk)%3]:0),.62)});
  ents.sort((a,b)=>a.y-b.y).forEach(e=>e.d());
  if(p.act>.1&&p.act<.24){g.strokeStyle='rgba(255,255,255,.7)';g.lineWidth=3;g.beginPath();g.arc(p.x+p.face*20,p.y-24,22,p.face>0?-1:Math.PI-.6,p.face>0?.6:Math.PI+1);g.stroke();}
  for(const f of s.fx)if(f.kind==='shock'){const k=f.t/f.dur;g.strokeStyle='rgba(255,211,107,'+(1-k)+')';g.lineWidth=4*(1-k)+1;g.beginPath();g.arc(f.x,f.y,8+60*k,0,7);g.stroke();}
  shfxPops(s);
  const big=s.vir.find(v=>v.boss&&v.hp>0&&v.state!=='fly');if(big)arcadeBossBar('GIANT HACKER',big.hp,big.max);
  const k=clamp(this.atp(s),0,1);rect('#06101ecc',W-236,H-30,228,22);text('ATP →',W-228,H-15,8,'#ffd2a0');text('CELL',W-190,H-15,8,'#9effc4');rect('#ff5d78',W-156,H-23,110,8);rect('#9effc4',W-156,H-23,110*k,8);text('VIRUS',W-42,H-15,8,'#ffb0c0');
  if(s.held)shooterCrosshair(s,'#ffd2a0');};
})();

/* ---------- Mitosis (first-person laser) ---------- */
(function(){const X=SHOOTERS.mitosis;if(!X)return;const pr=X.press,up=X.update;
 X.press=function(s,byPointer){const hp=s.targets.map(t=>t.hp);pr.call(this,s,byPointer);if(s.phase!=='fight')return;s.recoil=.15;
  s.targets.forEach((t,i)=>{if(hp[i]>0&&t.hp<=0&&t.tumor){const [x,y]=this.center(t);shfxKill(s,x,y,'#c58cff',60,false);for(let n=0;n<6;n++)s.fx.push({kind:'bleb',x,y,vx:(Math.random()-.5)*120,vy:(Math.random()-.5)*120-40,t:0,dur:.6,r:3+Math.random()*4});}
   else if(hp[i]>t.hp&&t.tumor){const [x,y]=this.center(t);s.fx.push({kind:'pop',x,y:y-14,t:0,dur:.6,txt:'HIT',color:'#e6c8ff'});}
   else if(!t.tumor&&t.hurt>=.39){const [x,y]=this.center(t);s.fx.push({kind:'nope',x,y,t:0,dur:.7});s.combo=0;s.comboT=0;}});};
 X.update=function(s,dt){up.call(this,s,dt);s.recoil=Math.max(0,(s.recoil||0)-dt);s.comboT=Math.max(0,(s.comboT||0)-dt);if(!s.comboT)s.combo=0;for(const f of s.fx)if(f.kind==='bleb'){f.x+=f.vx*dt;f.y+=f.vy*dt;f.vy+=200*dt;}};
 X.draw=function(s){shooterBackdrop('197,140,255');const c=TUMOR_STAGES[Math.min(2,s.stage)],g=ctx;
  const order=s.targets.filter(t=>t.hp>0).sort((a,b)=>b.z-a.z);
  for(const t of order){const q=shProj(t.lx,t.z),[cx,cy]=this.center(t),bob=t.tumor?Math.sin(t.ph*4)*3*q.s:0,r=30*q.s;
   g.fillStyle='#04070f66';g.beginPath();g.ellipse(q.x,q.y,26*q.s,6*q.s,0,0,7);g.fill();
   const gl=g.createRadialGradient(cx,cy,r*.5,cx,cy,r*1.7);gl.addColorStop(0,t.tumor?'rgba(197,140,255,.35)':'rgba(255,190,220,.25)');gl.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gl;g.beginPath();g.arc(cx,cy,r*1.7,0,7);g.fill();
   this.drawCell(cx,cy+bob,r,t,c.feature,Math.min(1,(1-t.z)*2.4+.45));
   // a few organelles inside each cell, so they read as cells and not blobs
   if(r>9){g.globalAlpha=Math.min(1,(1-t.z)*2.4+.45);for(let i=0;i<3;i++){const a=t.seed+i*2.1,rr=r*.62;g.fillStyle=i===0?'#f6b46e':'#ffffffaa';g.beginPath();g.ellipse(cx+Math.cos(a)*rr,cy+bob+Math.sin(a)*rr*.8,r*.11,r*.06,a,0,7);g.fill();}g.globalAlpha=1;}
   if(t.tumor&&t.split>0){g.strokeStyle='rgba(255,120,200,'+(.4+.4*Math.sin(clock*12))+')';g.lineWidth=1.5;g.setLineDash([3,3]);g.beginPath();g.moveTo(cx,cy-r);g.lineTo(cx,cy+r);g.stroke();g.setLineDash([]);}}
  for(const f of s.fx){const k=f.t/f.dur;
   if(f.kind==='bleb'){g.globalAlpha=1-k;g.fillStyle='#d58ab4';g.beginPath();g.arc(f.x,f.y,f.r*(1-k*.5),0,7);g.fill();g.globalAlpha=1;}
   if(f.kind==='shock'){g.strokeStyle='rgba(197,140,255,'+(1-k)+')';g.lineWidth=4*(1-k)+1;g.beginPath();g.arc(f.x,f.y,8+80*k,0,7);g.stroke();}
   if(f.kind==='nope'){g.strokeStyle='rgba(255,60,90,'+(1-k)+')';g.lineWidth=4;g.beginPath();g.moveTo(f.x-12,f.y-12);g.lineTo(f.x+12,f.y+12);g.moveTo(f.x+12,f.y-12);g.lineTo(f.x-12,f.y+12);g.stroke();text('HEALTHY!',f.x,f.y-20-k*10,9,'#ff9aa8','center');}}
  if(s.phase==='fight')shfxDanger(s);
  // the spindle laser: a bundle of fibers from the Ranger's gauntlet
  const gx=W-74,gy=H-26+(s.recoil||0)*30;
  if(s.beam){const k=1-s.beam.t/.12;for(let i=-2;i<=2;i++){g.strokeStyle=i?'rgba(124,247,223,'+(k*.6)+')':'rgba(230,255,250,'+k+')';g.lineWidth=i?2:4*k+1;g.beginPath();g.moveTo(gx+i*3,gy-14);g.quadraticCurveTo((gx+s.beam.x)/2+i*10,(gy+s.beam.y)/2-20,s.beam.x,s.beam.y);g.stroke();}
   const gl=g.createRadialGradient(s.beam.x,s.beam.y,1,s.beam.x,s.beam.y,24);gl.addColorStop(0,'rgba(255,255,255,'+k+')');gl.addColorStop(1,'rgba(124,247,223,0)');g.fillStyle=gl;g.beginPath();g.arc(s.beam.x,s.beam.y,24,0,7);g.fill();}
  g.fillStyle='#e8eef4';g.strokeStyle='#3a4658';g.lineWidth=2;g.beginPath();g.moveTo(gx-40,H+4);g.lineTo(gx-16,gy-10);g.lineTo(gx+16,gy-10);g.lineTo(gx+40,H+4);g.closePath();g.fill();g.stroke();
  g.fillStyle='#ff5fb0';g.fillRect(gx-12,gy-4,24,6);g.fillStyle='#3ddc84';g.beginPath();g.arc(gx,gy+12,6,0,7);g.fill();
  g.fillStyle='rgba(124,247,223,'+(.5+.4*Math.sin(clock*9))+')';g.beginPath();g.arc(gx,gy-14,6,0,7);g.fill();
  if(s.phase==='fight'||s.phase==='station')shooterCrosshair(s,'#7cf7df');
  shfxPops(s);
  if(s.phase==='card')this.drawGuide(s);};
})();

/* ---------- Arcade missions (Organelle Rangers story, 1.1) ----------
   Fast arcade versions of the errand-style missions, used when a mission is played from the story
   (embedded mode). Built on the shooter framework: stage cards, three stages, the station bio-scan.
   Shared pieces:
     · a VIRUS METER that climbs with every mistake and slowly drains; full = the stage rewinds
     · two fast stages, then a MINI-BOSS as stage 3
     · combos and score pop-ups (shfxKill / shfxPops), and a star rating for the whole mission
   ARCADE['<ranger>:<zone>'] = a mission definition (same shape as SHOOTERS entries). */
const ARCADE={};
function arcadeKey(){return ranger.id+':'+zone;}
function arcadeOops(s,amt,why,x,y){s.virus=Math.min(1,(s.virus||0)+amt);s.mistakes=(s.mistakes||0)+1;s.combo=0;s.comboT=0;shake=Math.max(shake,6);
 s.fx.push({kind:'flash',t:0,dur:.3,color:'#ff2d55'});tone(120,.22,'sawtooth',.03);if(x!==undefined)s.fx.push({kind:'pop',x,y,t:0,dur:1,txt:'✗',color:'#ff8fa6',big:true});if(why)toast(why,2.6);
 if(s.virus>=1){run.retries++;s.rewinds=(s.rewinds||0)+1;s.virus=0;world.rewind=1.4;s.def.rewind(s);toast('◀◀ REWIND · The virus meter filled up. Try that stage again!',4);}}
function arcadeGood(s,x,y,color,pts){shfxKill(s,x,y,color,pts);s.virus=Math.max(0,(s.virus||0)-.03);}
function arcadeMeter(s,x=W-180,y=36){const v=s.virus||0,hot=v>.7&&Math.sin(clock*12)>0;rect('#06101ecc',x,y,170,20);text('VIRUS',x+8,y+14,8,hot?'#ffffff':'#ff9aa8');rect('#26364f',x+52,y+6,110,8);rect(hot?'#ff2d55':'#ff5d78',x+52,y+6,110*v,8);}
function arcadeBossBar(name,hp,max){rect('#06101ecc',W/2-130,36,260,22);text(name,W/2,48,8,'#c6ffb0','center');rect('#26364f',W/2-110,51,220,4);rect('#7cff6b',W/2-110,51,220*Math.max(0,hp)/max,4);}
function arcadeStars(s){const m=(s?.mistakes||0)+run.answers.filter(a=>!a.correct).length,r=run.retries||0;return m<=2&&r===0?3:m<=6&&r<=1?2:1;}

/* ---------- Nucleus · PORE PATROL ----------
   Three nuclear pores, three lanes of cargo heading for them. You stand guard at the pores.
   USE exports finished mRNA (it has a 5' cap and a poly-A tail), ATTACK smashes viral RNA,
   BLASTER sends unfinished pre-mRNA (introns still in) and DNA back into the nucleus. DNA never leaves.
   One wave (stages:1), no mini-boss: mRNA and viral RNA first, then pre-mRNA and DNA join in. */
const PORE_LANES=[118,206,294],PORE_X=150,GUARD_X=184;
const PORE_STAGES=[
 {goal:16,every:[2.2,1.3],speed:[40,54],mix:{mrna:.6,viral:.4},mix2:{mrna:.36,viral:.26,pre:.22,dna:.16},mixAt:.3,
  guide:['PORE PATROL · 16 CARGO','Finished mRNA (gold 5′ cap + poly-A tail) → USE sends it out to the ribosomes.','Viral RNA (green, no cap) → ATTACK smashes it.','Unfinished pre-mRNA (grey intron loops) or DNA → BLASTER sends it back.']}];
ARCADE['nucleus:2']={
 noBreach:true,stages:1,
 controls:'Arcade mode! Up and down move you between the three pores (or tap a lane). USE sends finished mRNA out, ATTACK smashes viral RNA, and BLASTER sends unfinished RNA and DNA back.',
 line:'The virus is trying to sneak its RNA out through the nuclear pores. I am the pore patrol: only finished mRNA leaves this nucleus.',
 hud:s=>'Sorted '+(s.done||0)+'/'+PORE_STAGES[0].goal,
 stageIntro(s){s.phase='card';},
 begin(s){s.phase='fight';this.setup(s);},
 rewind(s){this.setup(s);},
 setup(s){const st=PORE_STAGES[0];s.told2=false;s.spawned=0;s.lane=1;s.ly=PORE_LANES[1];s.act=0;s.actKind='';s.cargo=[];s.done=0;s.spawnT=.6;s.t0=s.t;s.virus=s.virus||0;s.lastLane=-1;
  s.boss=st.boss?{hp:14,max:14,lane:0,x:W+60,state:'wait',t:1.5,hurt:0}:null;},
 control(s,dt){const up=taps.has('ArrowUp'),dn=taps.has('ArrowDown');
  if(up)s.lane=Math.max(0,s.lane-1);if(dn)s.lane=Math.min(2,s.lane+1);
  if(s.held&&s.pointer){let best=0;PORE_LANES.forEach((y,i)=>{if(Math.abs(s.aim.y-(y-14))<Math.abs(s.aim.y-(PORE_LANES[best]-14)))best=i;});s.lane=best;}
  s.ly+=(PORE_LANES[s.lane]-s.ly)*Math.min(1,dt*18);
  if(taps.has('KeyE'))this.act(s,'use');if(taps.has('KeyZ'))this.act(s,'attack');if(taps.has('KeyX'))this.act(s,'blast');},
 press(){},
 pick(s){const st=PORE_STAGES[0],late=s.done>=st.goal*st.mixAt,r=Math.random();let a=0;
  if(late&&!s.told2){s.told2=true;toast('New cargo! Pre-mRNA (grey intron loops) and DNA → BLASTER sends them back into the nucleus.',4);}
  for(const [k,v] of Object.entries(late?st.mix2:st.mix)){a+=v;if(r<a)return k;}return 'mrna';},
 front(s){return s.cargo.filter(c=>c.lane===s.lane&&!c.gone&&c.x<GUARD_X+92).sort((a,b)=>a.x-b.x)[0];},
 act(s,kind){if(s.phase!=='fight')return;s.act=.22;s.actKind=kind;
  const y=PORE_LANES[s.lane];
  if(kind==='attack'&&s.boss&&s.boss.state==='charge'&&s.boss.lane===s.lane&&s.boss.x<GUARD_X+150){const b=s.boss;b.hp--;b.hurt=.18;b.x=Math.min(W+40,b.x+26);shake=5;burst(b.x,y-14,'#7cff6b',10);tone(240,.07,'square',.03);
   if(b.hp<=0){b.state='dead';shfxKill(s,b.x,y-14,'#7cff6b',400);s.fx.push({kind:'pop',x:W/2,y:120,t:0,dur:1.6,txt:'THE VIRAL MESSAGE IS DESTROYED!',color:'#c6ffb0',big:true});setTimeout(()=>{if(world.shooter===s&&s.phase==='fight')shooterStageClear(s);},900);}return;}
  const c=this.front(s);if(!c){tone(300,.04,'triangle',.015);return;}
  const right={use:'mrna',attack:'viral',blast:['pre','dna']}[kind];const ok=Array.isArray(right)?right.includes(c.kind):right===c.kind;
  if(ok){c.gone=kind;c.t=0;arcadeGood(s,c.x,y-30,{mrna:'#ffd36b',viral:'#7cff6b',pre:'#cfd8e8',dna:'#8fb8ff'}[c.kind],c.kind==='viral'?60:40);s.done++;
   if(kind==='use')tone(760,.08,'triangle');else if(kind==='blast')tone(520,.08,'square',.02);
   if(s.done>=PORE_STAGES[0].goal)setTimeout(()=>{if(world.shooter===s&&s.phase==='fight')shooterStageClear(s);},500);}
  else{c.gone='bad';c.t=0;arcadeOops(s,.1,{use:{viral:'You exported viral RNA! Green, no cap = virus. ATTACK it.',pre:'Not finished: it still has introns. BLASTER sends it back to be spliced.',dna:'DNA never leaves the nucleus! BLASTER it back.'},attack:{mrna:'That was the cell’s own message! Finished mRNA (cap + tail) → USE.',pre:'Don’t smash the cell’s own RNA. Unfinished → BLASTER.',dna:'Don’t smash the genome! DNA → BLASTER.'},blast:{mrna:'That mRNA was finished (cap + tail). USE to export it.',viral:'Bounced viral RNA comes right back. ATTACK it!'}}[kind][c.kind],c.x,y-30);}},
 update(s,dt){if(s.phase!=='fight')return;const st=PORE_STAGES[0],k=st.goal?Math.min(1,s.done/st.goal):Math.min(1,(s.t-s.t0)/60);
  s.act=Math.max(0,s.act-dt);s.comboT=Math.max(0,(s.comboT||0)-dt);if(!s.comboT)s.combo=0;s.virus=Math.max(0,(s.virus||0)-dt*.03);
  s.spawnT-=dt;if(s.spawnT<=0&&(!st.goal||s.done+s.cargo.filter(c=>!c.gone).length<st.goal+2)){s.spawnT=lerpN(st.every[0],st.every[1],k)*(.8+Math.random()*.4);
   const free=[0,1,2].filter(l=>!s.cargo.some(c=>c.lane===l&&!c.gone&&c.x>W-110));if(!free.length){s.spawnT=.25;}else{let lane=free[(Math.random()*free.length)|0];if(lane===s.lastLane&&free.length>1&&Math.random()<.6)lane=free.find(l=>l!==s.lastLane);s.lastLane=lane;
   s.spawned=(s.spawned||0)+1;s.cargo.push({kind:this.pick(s),lane,x:s.spawned<=2?W-200+s.spawned*60:W+30,v:lerpN(st.speed[0],st.speed[1],k)*(.9+Math.random()*.2),ph:Math.random()*6,gone:'',t:0});}}
  for(const c of s.cargo){c.ph+=dt;if(c.gone){c.t+=dt;if(c.gone==='use')c.x-=260*dt;if(c.gone==='blast')c.x+=320*dt;continue;}
   c.x-=c.v*dt;if(c.x<=PORE_X+6){const y=PORE_LANES[c.lane];
    if(c.kind==='mrna'){c.gone='use';c.t=0;s.combo=0;s.virus=Math.min(1,s.virus+.02);s.fx.push({kind:'pop',x:PORE_X+20,y:y-34,t:0,dur:.8,txt:'unchecked',color:'#ffd9a0'});}
    else{c.gone='leak';c.t=0;arcadeOops(s,c.kind==='viral'?.12:.1,c.kind==='viral'?'Viral RNA slipped out through the pore!':c.kind==='dna'?'DNA leaked out of the nucleus!':'Unfinished RNA slipped out!',PORE_X,y-30);}}}
  s.cargo=s.cargo.filter(c=>!c.gone||c.t<.6);
  const b=s.boss;if(b&&b.state!=='dead'){b.hurt=Math.max(0,b.hurt-dt);
   if(b.state==='wait'){b.t-=dt;if(b.t<=0){b.state='warn';b.t=1.1;b.lane=(Math.random()*3)|0;b.x=W+60;}}
   else if(b.state==='warn'){b.t-=dt;if(b.t<=0){b.state='charge';}}
   else if(b.state==='charge'){b.x-=(35+(1-b.hp/b.max)*20)*dt;if(b.x<=PORE_X+30){arcadeOops(s,.15,'The viral message rammed the pore! Stand in its lane and ATTACK.',PORE_X+30,PORE_LANES[b.lane]-30);b.state='wait';b.t=1.2;b.x=W+60;}}}},
 // the cargo, drawn as the molecules really look: RNA is ONE strand (a backbone with bases on one side),
 // DNA is the double helix. Bases: A green, U red, G blue, C yellow (T purple on DNA).
 drawCargo(c,y){const g=ctx,x=c.x,al=c.gone?Math.max(0,1-c.t/.6):1,yc=y-14+Math.sin(c.ph*6)*1.5,L=104;g.globalAlpha=al;
  c.seq=c.seq||Array.from({length:20},()=>(Math.random()*4)|0);
  const BASE=['#4fd16b','#ff5d5d','#4f8dff','#ffd84a'],bb=(i)=>yc+Math.sin(i*.5+c.ph*4)*2.2;
  const strand=(x0,x1,dark,light)=>{g.lineCap='round';for(const [col,wd] of [[dark,6],[light,3]]){g.strokeStyle=col;g.lineWidth=wd;g.beginPath();for(let xx=x0;xx<=x1;xx+=3){const yy=bb((xx-x)/6);xx===x0?g.moveTo(xx,yy):g.lineTo(xx,yy);}g.stroke();}};
  const peg=(xx,col,len=8)=>{const yy=bb((xx-x)/6);g.strokeStyle='#120a1e';g.lineWidth=4.5;g.beginPath();g.moveTo(xx,yy+2);g.lineTo(xx,yy+len+1);g.stroke();g.strokeStyle=col;g.lineWidth=2.6;g.beginPath();g.moveTo(xx,yy+2);g.lineTo(xx,yy+len);g.stroke();};
  if(c.kind==='dna'){ // the double helix: two backbones winding round each other, base-pair rungs between
   for(let i=0;i<16;i++){const xx=x+6+i*6.2,a=i*.55+c.ph*3,y1=yc+Math.sin(a)*9,y2=yc-Math.sin(a)*9,k=c.seq[i]%4;
    g.strokeStyle=['#4fd16b','#b07cff','#4f8dff','#ffd84a'][k];g.lineWidth=2.6;g.beginPath();g.moveTo(xx,y1);g.lineTo(xx,(y1+y2)/2);g.stroke();g.strokeStyle=['#b07cff','#4fd16b','#ffd84a','#4f8dff'][k];g.beginPath();g.moveTo(xx,(y1+y2)/2);g.lineTo(xx,y2);g.stroke();}
   for(const [ph,dark,light] of [[0,'#1b2a66','#6f9bff'],[Math.PI,'#3b1966','#d0a8ff']])for(const [col,wd] of [[dark,6],[light,3]]){g.strokeStyle=col;g.lineWidth=wd;g.beginPath();for(let i=0;i<=31;i++){const xx=x+6+i*3.1,yy=yc+Math.sin(i*.275+c.ph*3+ph)*9;i?g.lineTo(xx,yy):g.moveTo(xx,yy);}g.stroke();}
   text('DNA',x+56,yc-17,7,'#c9d8ff','center');g.globalAlpha=1;return;}
  if(c.kind==='viral'){ // viral RNA: a green strand with no cap, led by a spiky viral blob
   strand(x+8,x+L,'#123d18','#7dff6a');for(let i=0;i<14;i++)peg(x+14+i*6.4,['#9dff7a','#3ddc84','#c6ff5a','#5aff9e'][c.seq[i]%4]);
   const gl=g.createRadialGradient(x+50,yc,2,x+50,yc,58);gl.addColorStop(0,'rgba(124,255,107,.28)');gl.addColorStop(1,'rgba(124,255,107,0)');g.fillStyle=gl;g.beginPath();g.arc(x+50,yc,58,0,7);g.fill();
   for(let i=0;i<8;i++){const a=i*.785+c.ph*2;g.strokeStyle='#123d18';g.lineWidth=4;g.beginPath();g.moveTo(x+Math.cos(a)*8,yc+Math.sin(a)*8);g.lineTo(x+Math.cos(a)*14,yc+Math.sin(a)*14);g.stroke();g.strokeStyle='#c6ffb0';g.lineWidth=2;g.stroke();g.fillStyle='#e8ffd8';g.beginPath();g.arc(x+Math.cos(a)*14,yc+Math.sin(a)*14,1.8,0,7);g.fill();}
   g.fillStyle='#1f6b33';g.strokeStyle='#0b2410';g.lineWidth=2;g.beginPath();g.arc(x,yc,8.5,0,7);g.fill();g.stroke();g.fillStyle='#3ddc84';g.beginPath();g.arc(x-2,yc-2,3.5,0,7);g.fill();
   rect('#ff2d55',x-4,yc-2,2.5,2.5);rect('#ff2d55',x+1.5,yc-2,2.5,2.5);g.globalAlpha=1;return;}
  // mRNA and pre-mRNA: the 5' cap, the coding strand, then the poly-A tail (finished) or intron loops (unfinished)
  const pre=c.kind==='pre',tail=pre?L:L-30;
  strand(x+6,x+L-(pre?0:2),'#3a2410','#f6e6b8');
  if(pre){ // two introns looped out above the strand: grey bases that still have to be spliced out
   for(const [x0,x1] of [[x+24,x+46],[x+62,x+84]]){const mx=(x0+x1)/2,r=(x1-x0)/2;for(const [col,wd] of [['#2a2f3a',6],['#aab4c6',3]]){g.strokeStyle=col;g.lineWidth=wd;g.beginPath();g.arc(mx,bb((mx-x)/6)-1,r,Math.PI,0);g.stroke();}
    for(let k=1;k<6;k++){const a=Math.PI+k/6*Math.PI,px=mx+Math.cos(a)*r,py=bb((mx-x)/6)-1+Math.sin(a)*r,qx=mx+Math.cos(a)*(r-6),qy=bb((mx-x)/6)-1+Math.sin(a)*(r-6);g.strokeStyle='#c8d0dc';g.lineWidth=2.4;g.beginPath();g.moveTo(px,py);g.lineTo(qx,qy);g.stroke();}}
   for(const xx of [x+14,x+20,x+52,x+58,x+92,x+98])peg(xx,BASE[c.seq[(xx|0)%20]%4]);
   text('introns',x+54,yc-28,6,'#c8d0dc','center');}
  else{for(let i=0;i<11;i++)peg(x+14+i*6.4,BASE[c.seq[i]%4]);
   for(let i=0;i<5;i++)peg(x+tail+4+i*5.5,'#4fd16b',6);   // poly-A tail: a run of identical A's
   text('AAAA',x+tail+15,yc-9,6,'#d9ffe0','center');}
  // the 5' cap: a methylated G, drawn as a gold cap on the front end
  g.fillStyle='#ffd36b';g.strokeStyle='#5a3600';g.lineWidth=2;g.beginPath();g.arc(x+2,yc,7,0,7);g.fill();g.stroke();g.fillStyle='#fff2c4';g.beginPath();g.arc(x,yc-2.5,2.4,0,7);g.fill();
  text("5′",x+2,yc-10,6,'#ffe6a0','center');
  g.globalAlpha=1;},
 draw(s){const g=ctx,st=PORE_STAGES[0];s.cargo=s.cargo||[];s.ly=s.ly??PORE_LANES[1];s.lane=s.lane??1;s.act=s.act||0;
  // nucleoplasm: the painted city dimmed purple, chromatin fibres (DNA wound on nucleosomes) drifting behind, the nucleolus glowing
  if(environment&&environment.width){const bgW=H*environment.width/environment.height;g.globalAlpha=.5;g.drawImage(environment,(W-bgW)/2,0,bgW,H);g.globalAlpha=1;}
  const gr=g.createLinearGradient(0,0,W,0);gr.addColorStop(0,'rgba(18,30,36,.92)');gr.addColorStop(.25,'rgba(24,10,44,.62)');gr.addColorStop(1,'rgba(36,14,60,.55)');g.fillStyle=gr;g.fillRect(0,0,W,H);
  const nl=g.createRadialGradient(W-70,52,6,W-70,52,110);nl.addColorStop(0,'rgba(255,170,90,.32)');nl.addColorStop(.5,'rgba(200,90,160,.14)');nl.addColorStop(1,'rgba(200,90,160,0)');g.fillStyle=nl;g.beginPath();g.arc(W-70,52,110,0,7);g.fill();
  for(let f=0;f<5;f++){const y0=74+f*58,drift=Math.sin(clock*.3+f)*10;g.strokeStyle='rgba(190,134,255,.16)';g.lineWidth=2;g.beginPath();
   for(let xx=PORE_X+20;xx<W+10;xx+=6){const yy=y0+Math.sin(xx*.03+f*2+clock*.4)*10+drift;xx===PORE_X+20?g.moveTo(xx,yy):g.lineTo(xx,yy);}g.stroke();
   for(let xx=PORE_X+40+f*17;xx<W;xx+=44){const yy=y0+Math.sin(xx*.03+f*2+clock*.4)*10+drift;g.fillStyle='rgba(190,134,255,.22)';g.beginPath();g.arc(xx,yy,5,0,7);g.fill();g.strokeStyle='rgba(225,200,255,.22)';g.lineWidth=1;g.beginPath();g.ellipse(xx,yy,6.5,3,.4,0,7);g.stroke();}}
  // the cytoplasm side: a strip of rough ER and ribosomes (big + small subunit) waiting for mRNA
  g.fillStyle='rgba(255,140,90,.10)';g.fillRect(0,0,PORE_X-34,H);
  g.strokeStyle='rgba(255,150,110,.35)';g.lineWidth=5;g.beginPath();for(let yy=0;yy<=H;yy+=6){const xx=14+Math.sin(yy*.05+clock*.5)*5;yy?g.lineTo(xx,yy):g.moveTo(xx,yy);}g.stroke();
  for(let i=0;i<7;i++){const x0=62+(i%2)*28,y0=34+i*48+Math.sin(clock*1.2+i)*3;g.fillStyle='#c9663e';g.strokeStyle='#3a1508';g.lineWidth=1.5;g.beginPath();g.ellipse(x0,y0,11,8,0,0,7);g.fill();g.stroke();g.fillStyle='#f3a77a';g.beginPath();g.ellipse(x0+1,y0-8,8,4.5,0,0,7);g.fill();g.stroke();g.fillStyle='#ffd2b0';g.beginPath();g.arc(x0-3,y0-2,2.4,0,7);g.fill();}
  // cargo lanes: guided tracks with chevrons flowing toward the pores
  PORE_LANES.forEach((y,i)=>{const on=i===s.lane,lg=g.createLinearGradient(PORE_X,0,W,0);lg.addColorStop(0,on?'rgba(124,247,223,.22)':'rgba(190,134,255,.10)');lg.addColorStop(1,on?'rgba(124,247,223,.04)':'rgba(190,134,255,.02)');g.fillStyle=lg;g.fillRect(PORE_X,y-36,W-PORE_X,44);
   g.strokeStyle=on?'rgba(124,247,223,.55)':'rgba(190,134,255,.25)';g.lineWidth=1;for(const yy of [y-36,y+8]){g.beginPath();g.moveTo(PORE_X,yy);g.lineTo(W,yy);g.stroke();}
   for(let k=0;k<9;k++){const xx=W-((clock*40+k*64)%(W-PORE_X))-10,yy=y-14;g.strokeStyle=on?'rgba(124,247,223,.28)':'rgba(190,134,255,.14)';g.lineWidth=2;g.beginPath();g.moveTo(xx+6,yy-6);g.lineTo(xx,yy);g.lineTo(xx+6,yy+6);g.stroke();}
   if(s.boss&&s.boss.state==='warn'&&s.boss.lane===i&&Math.sin(clock*16)>0){g.fillStyle='rgba(255,45,85,.25)';g.fillRect(PORE_X,y-36,W-PORE_X,44);text('⚠',W-24,y-8,14,'#ff8fa6','center');}});
  // the nuclear envelope: TWO lipid bilayers (heads out, tails in) with the space between them, fused round each pore
  const OUT=PORE_X-30,INN=PORE_X-10,gap=(yy)=>PORE_LANES.some(y=>yy>y-38&&yy<y+10);
  g.fillStyle='rgba(120,70,190,.28)';g.fillRect(OUT,0,INN-OUT,H);
  for(const xm of [OUT,INN])for(let yy=2;yy<H;yy+=5){if(gap(yy))continue;const wob=Math.sin(yy*.08+clock)*0.8;
   g.strokeStyle='#7d58b8';g.lineWidth=1;g.beginPath();g.moveTo(xm-4+wob,yy);g.lineTo(xm-1+wob,yy+1);g.moveTo(xm+4+wob,yy);g.lineTo(xm+1+wob,yy+1);g.stroke();
   g.fillStyle='#e2c8ff';g.beginPath();g.arc(xm-5+wob,yy,1.9,0,7);g.arc(xm+5+wob,yy,1.9,0,7);g.fill();}
  // pore complexes: scaffold rings top and bottom, FG-repeat filaments filling the channel, cytoplasmic filaments, the nuclear basket
  PORE_LANES.forEach((y,i)=>{const cy=y-14,on=i===s.lane,cx=(OUT+INN)/2;
   if(on){const pg=g.createRadialGradient(cx,cy,2,cx,cy,34);pg.addColorStop(0,'rgba(124,247,223,.45)');pg.addColorStop(1,'rgba(124,247,223,0)');g.fillStyle=pg;g.beginPath();g.arc(cx,cy,34,0,7);g.fill();}
   g.fillStyle='rgba(6,4,14,.85)';g.fillRect(OUT-6,cy-17,INN-OUT+12,34);
   for(let k=0;k<5;k++){const yy=cy-14+k*7;g.strokeStyle='rgba(255,226,150,.55)';g.lineWidth=1.2;g.beginPath();for(let xx=OUT-4;xx<=INN+4;xx+=2){const w2=Math.sin(xx*.6+clock*6+k)*2;xx===OUT-4?g.moveTo(xx,yy+w2):g.lineTo(xx,yy+w2);}g.stroke();}
   for(const sy of [-1,1]){const by=cy+sy*22;g.fillStyle='#6a4aa8';g.strokeStyle='#1d0f3a';g.lineWidth=1.5;g.beginPath();g.ellipse(cx,by,17,7,0,0,7);g.fill();g.stroke();
    for(let k=0;k<4;k++){g.fillStyle=k%2?'#b99bff':'#d9c4ff';g.beginPath();g.arc(cx-12+k*8,by-1,3.2,0,7);g.fill();}
    g.strokeStyle='rgba(217,196,255,.7)';g.lineWidth=1.5;for(let k=0;k<2;k++){g.beginPath();g.moveTo(OUT-6,by+k*3-1);g.quadraticCurveTo(OUT-16,by+sy*6+Math.sin(clock*2+k)*3,OUT-24,by+sy*10+k*3);g.stroke();}
    g.strokeStyle='rgba(217,196,255,.55)';g.lineWidth=1.3;for(let k=0;k<2;k++){g.beginPath();g.moveTo(INN+6,by-sy*k*3);g.quadraticCurveTo(INN+18,by-sy*4,INN+24,cy+sy*(4+k*3));g.stroke();}}
   g.strokeStyle='rgba(217,196,255,.7)';g.lineWidth=1.5;g.beginPath();g.ellipse(INN+25,cy,3,8,0,0,7);g.stroke();});
  for(const c of s.cargo)this.drawCargo(c,PORE_LANES[c.lane]);
  // the boss: a giant viral RNA strand with a crown of spikes
  const b=s.boss;if(b&&b.state!=='dead'&&b.state!=='wait'&&b.state!=='warn'){const y=PORE_LANES[b.lane];g.globalAlpha=b.hurt>0?.6:1;
   for(let i=0;i<22;i++){const xx=b.x+16+i*9,yy=y-16+Math.sin(i*.6+clock*7)*6;g.fillStyle=i%3?'#3ddc84':'#b6ff9a';g.beginPath();g.arc(xx,yy,6-i*.12,0,7);g.fill();}
   g.fillStyle='#1f6b33';g.beginPath();g.arc(b.x,y-16,15,0,7);g.fill();for(let i=0;i<10;i++){const a=i*.63+clock*3;g.strokeStyle='#c6ffb0';g.lineWidth=3;g.beginPath();g.moveTo(b.x+Math.cos(a)*15,y-16+Math.sin(a)*15);g.lineTo(b.x+Math.cos(a)*23,y-16+Math.sin(a)*23);g.stroke();}
   rect('#ff2d55',b.x-6,y-22,4,4);rect('#ff2d55',b.x+3,y-22,4,4);g.globalAlpha=1;}
  // the Ranger on guard
  const fr=s.act>0?(s.actKind==='attack'?(s.act>.12?4:6):s.actKind==='blast'?6:4):(Math.abs(s.ly-PORE_LANES[s.lane])>3?2:0);
  tdRanger(GUARD_X,s.ly+6,1,fr,.64);
  if(s.act>0){const y=s.ly-16,k=s.act/.22;if(s.actKind==='use'){g.strokeStyle='rgba(255,211,107,'+k+')';g.lineWidth=3;g.beginPath();g.moveTo(GUARD_X-10,y);g.lineTo(PORE_X-20,y);g.stroke();}
   if(s.actKind==='blast'){g.strokeStyle='rgba(143,184,255,'+k+')';g.lineWidth=4;g.beginPath();g.moveTo(GUARD_X+14,y);g.lineTo(GUARD_X+110,y);g.stroke();}
   if(s.actKind==='attack'){g.strokeStyle='rgba(255,255,255,'+k+')';g.lineWidth=3;g.beginPath();g.arc(GUARD_X+20,y,24,-1,1);g.stroke();}}
  for(const f of s.fx)if(f.kind==='shock'){const k=f.t/f.dur;g.strokeStyle='rgba(255,211,107,'+(1-k)+')';g.lineWidth=4*(1-k)+1;g.beginPath();g.arc(f.x,f.y,8+60*k,0,7);g.stroke();}
  arcadeMeter(s);if(b&&b.state!=='dead'&&s.phase==='fight')arcadeBossBar('THE VIRAL MESSAGE',b.hp,b.max);
  if(s.phase==='fight'){rect('#06101ecc',W-180,58,170,18);text(this.hud(s),W-95,71,8,'#e8f6ff','center');}
  // a legend, so nobody has to memorize the colors
  if(s.phase==='fight'){rect('#06101ebb',PORE_X+4,H-26,W-PORE_X-200,20);text('USE: cap + tail · ATTACK: green viral · BLASTER: introns / DNA',PORE_X+12,H-12,7,'#cfe4f0');}
  shfxPops(s);
  if(s.phase==='card')shooterCard(st.guide,'#be86ff',96),text('Tap or press B to start',W/2,H-40,9,'#be86ff','center');}
};

/* ---------- hooking arcade missions into the zone builder (story missions only) ---------- */
function arcadeSetup(w,def){w.arenas=[];w.platforms=[];w.gaps=[];w.spawns=[];w.rooms=[];w.style='combat';w.items=[];
 while(w.cells.length<3)w.cells.push(cell(0,0,true));
 w.shooter={def,kind:ranger.id,stage:0,phase:'intro',aim:{x:320,y:190},targets:[],shots:[],fx:[],breaches:0,ammo:0,t:0,mistakes:0,hold:{},beam:null,virus:0};
 w.mode={line:def.line,hud:()=>shooterHUD()};shooterPointer();def.stageIntro(w.shooter,0);return w;}

/* ---------- Arcade missions, part 2: Rough ER, Golgi, Cytoplasm, DNA ----------
   Same recipe as Pore Patrol: two quick stages that teach the organelle's real job, then a mini-boss.
   Mistakes cost a little on the virus meter and always explain the biology; it drains quickly,
   so a rewind only happens after a long run of mistakes. Educational first, challenging second. */
function arcadeBase(o){return Object.assign({noBreach:true,stageIntro(s){s.phase='card';},begin(s){s.phase='fight';this.setup(s);},rewind(s){this.setup(s);},press(){}},o);}
function arcadeTick(s,dt){s.act=Math.max(0,(s.act||0)-dt);s.comboT=Math.max(0,(s.comboT||0)-dt);if(!s.comboT)s.combo=0;s.virus=Math.max(0,(s.virus||0)-dt*.03);}
function arcadeFrame(s,stages,color,count){const g=ctx;arcadeMeter(s);
 if(s.phase==='fight'&&count){rect('#06101ecc',W-180,58,170,18);text(count,W-95,71,8,'#e8f6ff','center');}
 for(const f of s.fx)if(f.kind==='shock'){const k=f.t/f.dur;g.strokeStyle='rgba(255,211,107,'+(1-k)+')';g.lineWidth=4*(1-k)+1;g.beginPath();g.arc(f.x,f.y,8+60*k,0,7);g.stroke();}
 shfxPops(s);if(s.phase==='card')shooterCard(stages[Math.min(stages.length-1,s.stage)].guide,color,96),text('Tap or press B to start',W/2,H-40,9,color,'center');}
/* one-round missions: the early mix teaches the basics, the second mix (from mixAt of the goal) adds the tricky cargo, with a heads-up */
function arcadePick(s,st,news){const late=st.mix2&&(s.done||0)>=st.goal*st.mixAt;if(late&&!s.toldMix){s.toldMix=true;toast(news,4);}const r=Math.random();let a=0;for(const [k,v] of Object.entries(late?st.mix2:st.mix)){a+=v;if(r<a)return k;}return null;}
function arcadeClear(s){setTimeout(()=>{if(world.shooter===s&&s.phase==='fight')shooterStageClear(s);},600);}
function arcadeMoveX(s,dt,speed,lo,hi){const p=s.p;let mx=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));
 if(!mx&&s.held&&s.pointer&&Math.abs(s.aim.x-p.x)>8)mx=Math.sign(s.aim.x-p.x);p.x=clamp(p.x+mx*speed*dt,lo,hi);if(mx){p.face=mx;p.walk+=dt*10;}return mx;}
function arcadeRanger(s,y,sc=.62){const p=s.p,fr=s.act>0?(s.act>.12?4:6):p.vy&&p.vy!==0&&!p.ground?3:(keys.has('ArrowLeft')||keys.has('ArrowRight')||(s.held&&Math.abs(s.aim.x-p.x)>8))?[1,2,3][Math.floor(p.walk)%3]:0;tdRanger(p.x,y,p.face,fr,sc);}
function arcadeSwing(s,x,y,face){if(s.act>0){const k=s.act/.22;ctx.strokeStyle='rgba(255,255,255,'+k+')';ctx.lineWidth=3;ctx.beginPath();ctx.arc(x+face*16,y,24,face>0?-1:Math.PI-1,face>0?1:Math.PI+1);ctx.stroke();}}
function arcadeBackdrop(tint){const g=ctx;if(environment&&environment.width){const bgW=H*environment.width/environment.height;g.globalAlpha=.6;g.drawImage(environment,(W-bgW)/2,0,bgW,H);g.globalAlpha=1;}g.fillStyle=tint;g.fillRect(0,0,W,H);}

/* ---------- Rough ER · RIBOSOME RESCUE ----------
   The virus has knocked ribosomes off the rough ER. They drift down onto the membrane.
   Walk to one, USE to pick it up, walk to an open translocon channel, USE to dock it: it starts
   threading its new protein into the ER. Stage 2: only ribosomes whose new protein starts with a
   signal sequence (orange ▲) belong on the ER; the rest are free ribosomes → BLASTER them to the cytosol.
   Viral spike proteins → ATTACK. Mini-boss: the Ripper, a claw that pulls docked ribosomes off. */
const RER_FLOOR=250,RER_DOCKS=[110,220,330,440,550];
const RER_STAGES=[   // one longer round (stages:1): plain ribosomes first, then free ribosomes and viral spikes join in
 {goal:14,every:[2.5,1.6],mix:{rib:1},mix2:{rib:.5,free:.28,spike:.22},mixAt:.3,guide:['RIBOSOME RESCUE · DOCK 14','Walk to a fallen ribosome: USE picks it up, USE at an open channel docks it.','Only ribosomes with a signal sequence (orange ▲) dock. No ▲ = free ribosome: BLASTER.','Viral spike proteins: ATTACK.']}];
ARCADE['rougher:0']=arcadeBase({
 stages:1,
 controls:'Arcade mode! Left and right walk along the ER (or hold a finger where you want to go). USE picks up and docks ribosomes, BLASTER sends free ribosomes away, ATTACK smashes viral spikes.',
 line:'The virus is ripping my ribosomes off the membrane. Every one that belongs here goes back on, and its protein goes into the ER.',
 setup(s){const st=RER_STAGES[s.stage];s.p={x:320,face:1,walk:0,carry:null};s.items=[];s.docks=RER_DOCKS.map(x=>({x,rib:null,t:0}));s.done=0;s.spawnT=.5;s.t0=s.t;
  if(s.stage===2)s.docks.forEach((d,i)=>{if(i%2===0)d.rib={kind:'rib'};});
  s.boss=st.boss?{hp:10,max:10,x:330,y:-60,state:'up',t:2,dock:0,hurt:0}:null;},
 near(s){return s.items.filter(i=>i.state==='lying'&&Math.abs(i.x-s.p.x)<34).sort((a,b)=>Math.abs(a.x-s.p.x)-Math.abs(b.x-s.p.x))[0];},
 control(s,dt){arcadeMoveX(s,dt,190,30,W-30);const p=s.p;
  if(taps.has('KeyE')){s.act=.22;
   if(p.carry){const d=s.docks.filter(d=>!d.rib&&Math.abs(d.x-p.x)<40)[0];
    if(!d){toast('Find an open channel (a glowing ring on the membrane) to dock it.',2);return;}
    if(p.carry.kind==='free'){arcadeOops(s,.1,'No signal sequence (no ▲) = a free ribosome. Its protein stays in the cytosol: BLASTER it away.',d.x,RER_FLOOR-40);s.items.push({...p.carry,x:p.x,y:RER_FLOOR-6,state:'lying',t:0});p.carry=null;return;}
    d.rib=p.carry;d.t=0;p.carry=null;s.done++;arcadeGood(s,d.x,RER_FLOOR-40,'#ff9a4a',60);tone(700,.1,'triangle');
    if(RER_STAGES[s.stage].goal&&s.done>=RER_STAGES[s.stage].goal)arcadeClear(s);}
   else{const it=this.near(s);if(!it)return;
    if(it.kind==='spike'){arcadeOops(s,.1,'That’s a viral spike protein, not a ribosome! ATTACK it.',it.x,RER_FLOOR-40);return;}
    it.state='held';p.carry={kind:it.kind};s.items=s.items.filter(i=>i!==it);tone(520,.06,'triangle');}}
  if(taps.has('KeyZ')){s.act=.22;const b=s.boss;
   if(b&&(b.state==='down'||b.state==='pull')&&Math.abs(b.x-p.x)<60){b.hp--;b.hurt=.2;burst(b.x,b.y+20,'#7cff6b',10);tone(240,.07,'square',.03);shake=4;b.hits=(b.hits||0)+1;if(b.hits>=2){b.hits=0;b.state='up';b.t=1.8;}
    if(b.hp<=0){b.state='dead';shfxKill(s,b.x,b.y,'#7cff6b',400);s.fx.push({kind:'pop',x:W/2,y:120,t:0,dur:1.6,txt:'THE RIPPER IS DOWN!',color:'#c6ffb0',big:true});arcadeClear(s);}return;}
   const it=this.near(s);if(!it)return;
   if(it.kind==='spike'){s.items=s.items.filter(i=>i!==it);arcadeGood(s,it.x,RER_FLOOR-20,'#7cff6b',50);}
   else arcadeOops(s,.1,'Don’t smash the cell’s own ribosomes! '+(it.kind==='free'?'No ▲ → BLASTER sends it to the cytosol.':'It has a ▲ signal sequence → USE to dock it.'),it.x,RER_FLOOR-40);}
  if(taps.has('KeyX')){s.act=.22;const it=this.near(s)||(p.carry?{kind:p.carry.kind,x:p.x,carried:true}:null);if(!it)return;
   if(it.kind==='free'){if(it.carried)p.carry=null;else s.items=s.items.filter(i=>i!==it);s.fx.push({kind:'fly',x:it.x,y:RER_FLOOR-12,t:0,dur:.7});arcadeGood(s,it.x,RER_FLOOR-40,'#ffd36b',50);}
   else arcadeOops(s,.1,it.kind==='spike'?'Blasting a spike away just moves the problem. ATTACK it!':'This one has the ▲ signal sequence: it belongs on the ER. USE to dock it.',it.x,RER_FLOOR-40);}},
 pick(s){return arcadePick(s,RER_STAGES[0],'New: free ribosomes (no ▲) → BLASTER, and viral spikes → ATTACK.')||'rib';},
 update(s,dt){if(s.phase!=='fight')return;arcadeTick(s,dt);const st=RER_STAGES[s.stage],k=st.goal?Math.min(1,s.done/st.goal):.5;
  s.spawnT-=dt;if(s.spawnT<=0&&s.items.length<5){s.spawnT=lerpN(st.every[0],st.every[1],k);s.items.push({kind:this.pick(s),x:50+Math.random()*(W-100),y:-20,vy:34+Math.random()*16,ph:Math.random()*6,state:'fall',t:0});}
  for(const it of s.items){it.ph+=dt;if(it.state==='fall'){it.y+=it.vy*dt;it.x+=Math.sin(it.ph*2)*14*dt;if(it.y>=RER_FLOOR-17){it.y=RER_FLOOR-17;it.state='lying';it.t=0;}}
   else{it.t+=dt;if(it.t>9){it.state='gone';if(it.kind==='spike')arcadeOops(s,.08,'A viral spike sank into the ER membrane. ATTACK them sooner.',it.x,RER_FLOOR-40);else{s.virus=Math.min(1,s.virus+.02);s.fx.push({kind:'pop',x:it.x,y:RER_FLOOR-40,t:0,dur:.8,txt:'drifted off',color:'#ffd9a0'});}}}}
  s.items=s.items.filter(i=>i.state!=='gone');
  for(const d of s.docks)if(d.rib){d.t+=dt;if(d.t>6.5){s.fx.push({kind:'pop',x:d.x,y:RER_FLOOR+50,t:0,dur:1,txt:'protein made!',color:'#ffd36b'});run.score+=20;d.rib=null;d.t=0;}}   // a finished ribosome lets go, and the channel opens again
  const b=s.boss;if(b&&b.state!=='dead'){b.hurt=Math.max(0,b.hurt-dt);b.t-=dt;
   if(b.state==='up'){b.y+=(-60-b.y)*dt*3;if(b.t<=0){const full=s.docks.map((d,i)=>d.rib?i:-1).filter(i=>i>=0);b.dock=full.length?full[(Math.random()*full.length)|0]:(Math.random()*5)|0;b.x=RER_DOCKS[b.dock];b.state='down';b.t=1.4;}}
   else if(b.state==='down'){b.y+=(RER_FLOOR-110-b.y)*dt*4;if(b.t<=0){b.state='pull';b.t=1.6;}}
   else if(b.state==='pull'){if(b.t<=0){const d=s.docks[b.dock];if(d.rib){s.items.push({kind:d.rib.kind,x:d.x+(Math.random()<.5?-50:50),y:RER_FLOOR-120,vy:60,ph:0,state:'fall',t:0});d.rib=null;arcadeOops(s,.08,'The Ripper pulled a ribosome off! Re-dock it, and ATTACK the claw when it swoops down.',d.x,RER_FLOOR-60);}b.state='up';b.t=2.2;}}}},
 // a ribosome, ER-style: the small subunit on top, the large subunit underneath (the side that docks onto the ER channel),
 // the mRNA running through the groove between them, and the new protein leaving the large subunit. Ribosomes that belong
 // on the ER make a protein that STARTS with a signal sequence (orange beads, ▲); free ribosomes' proteins have none.
 drawRib(x,y,kind,ph,docked){const g=ctx,lump=(cx,cy,rx,ry,fill,edge)=>{g.fillStyle=edge;g.beginPath();g.ellipse(cx,cy,rx+1.4,ry+1.4,0,0,7);g.fill();g.fillStyle=fill;g.beginPath();g.ellipse(cx,cy,rx,ry,0,0,7);g.fill();};
  // mRNA through the groove (behind the subunits), with a few bases ticking past
  g.strokeStyle='#b48cff';g.lineWidth=2.2;g.beginPath();for(let i=-26;i<=26;i+=2)i===-26?g.moveTo(x+i,y-7+Math.sin((i+ph*30)/6)*1.2):g.lineTo(x+i,y-7+Math.sin((i+ph*30)/6)*1.2);g.stroke();
  const BC=['#e8505b','#a86cff','#3fae7a','#3d7bf0'];for(let i=-24;i<=24;i+=6){const k=((i+((ph*12)|0)*6)%24+24)%24/6|0;g.fillStyle=BC[k];g.fillRect(x+i-1,y-11+Math.sin((i+ph*30)/6)*1.2,2,4);}
  // large subunit (bigger, below the groove) and small subunit (above)
  lump(x,y+3,15,9,'#d94a66','#3a0f1c');lump(x-9,y+5,6,6,'#d94a66','#3a0f1c');lump(x+9,y+5,6,6,'#d94a66','#3a0f1c');
  g.fillStyle='#d94a66';g.beginPath();g.ellipse(x,y+3,15,9,0,0,7);g.fill();g.fillStyle='#ff8fa3';g.beginPath();g.arc(x-6,y,2,0,7);g.arc(x+5,y+5,1.6,0,7);g.fill();
  lump(x-1,y-15,11,6,'#f07a92','#3a0f1c');g.fillStyle='#ffb3c2';g.beginPath();g.arc(x-5,y-17,1.6,0,7);g.fill();
  // the new protein chain: down into the ER when docked, otherwise trailing out to the side
  const n=docked?0:5;for(let i=0;i<n;i++){const sig=kind==='rib'&&i>=n-3,bx=x+17+i*5,by=y+6+Math.sin(ph*4+i)*1.5;g.fillStyle='#1a1030';g.beginPath();g.arc(bx,by,2.8,0,7);g.fill();
   g.fillStyle=sig?'#ff9a1f':['#ffd36b','#7cf7df','#9effc4','#8fb8ff'][i%4];g.beginPath();g.arc(bx,by,2.1,0,7);g.fill();}
  if(kind==='rib'&&!docked){const tx=x+17+(n-1)*5+7,ty=y-2;g.fillStyle='#ff9a1f';g.beginPath();g.moveTo(tx,ty-6);g.lineTo(tx-5,ty+2);g.lineTo(tx+5,ty+2);g.closePath();g.fill();}},
 drawSpike(x,y,ph){const g=ctx;const gl=g.createRadialGradient(x,y-8,2,x,y-8,26);gl.addColorStop(0,'rgba(124,255,107,.32)');gl.addColorStop(1,'rgba(124,255,107,0)');g.fillStyle=gl;g.beginPath();g.arc(x,y-8,26,0,7);g.fill();
  // a viral spike glycoprotein: a stalk with a three-lobed (trimer) head, sugar knobs on top
  g.strokeStyle='#14401f';g.lineWidth=6;g.beginPath();g.moveTo(x,y+9);g.lineTo(x,y-6);g.stroke();g.strokeStyle='#3ddc84';g.lineWidth=4;g.beginPath();g.moveTo(x,y+9);g.lineTo(x,y-6);g.stroke();
  for(let i=0;i<3;i++){const ax=x+(i-1)*6,ay=y-13-(i===1?3:0)+Math.sin(ph*5+i)*1;g.fillStyle='#14401f';g.beginPath();g.ellipse(ax,ay,5,7,(i-1)*.35,0,7);g.fill();g.fillStyle=['#3ddc84','#5ff09a','#2fbf6e'][i];g.beginPath();g.ellipse(ax,ay,4,6,(i-1)*.35,0,7);g.fill();}
  g.fillStyle='#d7ffd0';for(let i=0;i<3;i++){g.beginPath();g.arc(x+(i-1)*6,y-21-(i===1?3:0),1.5,0,7);g.fill();}},
 draw(s){const g=ctx;s.items=s.items||[];s.docks=s.docks||RER_DOCKS.map(x=>({x,rib:null,t:0}));s.p=s.p||{x:320,face:1,walk:0};arcadeBackdrop('rgba(40,14,20,.45)');
  // the ER membrane: ONE phospholipid bilayer (a row of heads on each face, tails meeting in the middle), cytosol above,
  // the ER lumen below; at each dock a translocon channel spans the bilayer
  const MT=RER_FLOOR,MB=RER_FLOOR+16;g.fillStyle='#4a2410';g.fillRect(0,MB,W,H-MB);const lg=g.createLinearGradient(0,MB,0,H);lg.addColorStop(0,'rgba(255,170,90,.32)');lg.addColorStop(1,'rgba(120,50,20,.2)');g.fillStyle=lg;g.fillRect(0,MB,W,H-MB);
  g.fillStyle='rgba(255,200,140,.5)';for(let i=0;i<14;i++){const lx=(i*53+clock*6)%W,ly=MB+28+((i*37)%(H-MB-60));g.beginPath();g.arc(lx,ly,1.4,0,7);g.fill();}
  g.strokeStyle='#e8b25a';g.lineWidth=1.2;for(let x=4;x<W;x+=6){const w=Math.sin(x*.3+clock*2)*.6;g.beginPath();g.moveTo(x-1,MT+3);g.lineTo(x-1+w,MT+8);g.moveTo(x+1,MT+3);g.lineTo(x+1+w,MT+8);g.moveTo(x-1,MB-3);g.lineTo(x-1-w,MB-8);g.moveTo(x+1,MB-3);g.lineTo(x+1-w,MB-8);g.stroke();}
  g.fillStyle='#ff7a9a';for(let x=4;x<W;x+=6){g.beginPath();g.arc(x,MT+1.5,2.6,0,7);g.arc(x,MB-1.5,2.6,0,7);g.fill();}
  g.fillStyle='#ffc2d0';for(let x=4;x<W;x+=6){g.fillRect(x-1,MT,1.5,1.2);g.fillRect(x-1,MB-3,1.5,1.2);}
  for(const d of s.docks){const open=!d.rib,glow=.55+.35*Math.sin(clock*5);
   // translocon: two protein halves spanning the bilayer, the pore between them
   for(const sd of [-1,1]){g.fillStyle='#16304f';g.beginPath();g.ellipse(d.x+sd*7,RER_FLOOR+8,6.5,12,0,0,7);g.fill();g.fillStyle=open?'#4f8fe0':'#3a6fc0';g.beginPath();g.ellipse(d.x+sd*7,RER_FLOOR+8,5,10.5,0,0,7);g.fill();}
   if(open){g.strokeStyle='rgba(124,247,223,'+glow+')';g.lineWidth=2;g.beginPath();g.ellipse(d.x,RER_FLOOR-4,13,4,0,0,7);g.stroke();}
   if(d.rib){this.drawRib(d.x,RER_FLOOR-14,'rib',clock,true);
    // the new protein threads through the channel into the lumen: signal sequence first, then the rest of the chain folding up
    const n=Math.min(16,2+Math.floor(d.t*2.4));for(let i=0;i<n;i++){const t=i/16,bx=d.x+Math.sin(i*.9+clock*1.4)*(3+t*10),by=RER_FLOOR+10+i*4.6-Math.max(0,i-9)*2.6;
     g.fillStyle='#1a1030';g.beginPath();g.arc(bx,by,2.8,0,7);g.fill();g.fillStyle=i>=n-3?'#ff9a1f':['#ffd36b','#7cf7df','#9effc4','#8fb8ff'][i%4];g.beginPath();g.arc(bx,by,2.1,0,7);g.fill();}}}
  text('CYTOSOL',W-60,RER_FLOOR-60,6,'rgba(220,240,255,.5)','center');text('ER LUMEN',W-60,MB+22,6,'rgba(255,220,180,.6)','center');
  for(const it of s.items){const y=it.y;if(it.kind==='spike')this.drawSpike(it.x,y,it.ph);else this.drawRib(it.x,y,it.kind,it.ph);
   if(it.state==='lying'&&it.t>6&&Math.sin(clock*12)>0){g.strokeStyle='#ff8fa6';g.lineWidth=2;g.beginPath();g.arc(it.x,y-4,22,0,7);g.stroke();}}
  const b=s.boss;if(b&&b.state!=='dead'){g.globalAlpha=b.hurt>0?.6:1;g.strokeStyle='#3ddc84';g.lineWidth=6;g.beginPath();g.moveTo(b.x,-10);g.lineTo(b.x,b.y);g.stroke();
   g.fillStyle='#1f6b33';g.beginPath();g.arc(b.x,b.y,18,0,7);g.fill();rect('#ff2d55',b.x-8,b.y-4,5,5);rect('#ff2d55',b.x+4,b.y-4,5,5);
   for(const sd of [-1,1]){g.strokeStyle='#b6ff9a';g.lineWidth=4;g.beginPath();g.moveTo(b.x+sd*10,b.y+10);g.quadraticCurveTo(b.x+sd*30,b.y+30,b.x+sd*14,b.y+(b.state==='pull'?44:52));g.stroke();}
   if(b.state==='down'||b.state==='pull'){g.strokeStyle='rgba(255,45,85,'+(.4+.4*Math.sin(clock*14))+')';g.lineWidth=2;g.beginPath();g.arc(b.x,b.y+10,40,0,7);g.stroke();}g.globalAlpha=1;}
  for(const f of s.fx)if(f.kind==='fly'){const k=f.t/f.dur;g.globalAlpha=1-k;this.drawRib(f.x-k*260,f.y-k*120,'free',clock);g.globalAlpha=1;}
  const p=s.p;arcadeRanger(s,RER_FLOOR+2);if(p.carry)this.drawRib(p.x,RER_FLOOR-80,p.carry.kind,clock);arcadeSwing(s,p.x,RER_FLOOR-30,p.face);
  if(s.phase==='fight'){rect('#06101ebb',84,H-26,W-300,20);text('USE: pick up / dock · BLASTER: no ▲ · ATTACK: spikes'+(s.boss?' · ATTACK the claw':''),92,H-12,7,'#cfe4f0');}
  if(b&&b.state!=='dead'&&s.phase==='fight')arcadeBossBar('THE RIPPER',b.hp,b.max);
  arcadeFrame(s,RER_STAGES,'#ff9a4a','Docked '+(s.done||0)+'/'+RER_STAGES[0].goal);},
 hud:s=>'Docked '+(s.done||0)+'/'+RER_STAGES[0].goal});

/* ---------- Golgi · SHIPPING RUSH ----------
   Vesicles ride a conveyor out of the Golgi. You work the switch: up and down point it at one of
   three destinations. Lysosome enzymes carry a mannose-6-phosphate tag (pink); membrane proteins sit
   in the vesicle's wall (blue channels); secreted proteins float inside it (gold hormone dots).
   Stage 2: viral vesicles (green spikes) → ATTACK them before they ship. Mini-boss: the Mega-Vesicle. */
const GOL_JX=300,GOL_Y=[112,200,288],GOL_NAMES=['LYSOSOME','CELL MEMBRANE','SECRETION'];
const GOL_STAGES=[   // one longer round (stages:1): real packages first, then viral vesicles join in
 {goal:22,every:[2.1,1.25],speed:[60,90],mix:{0:.34,1:.33,2:.33},mix2:{0:.27,1:.27,2:.26,v:.2},mixAt:.3,guide:['SHIPPING RUSH · 22 PACKAGES','Up and down point the switch; each vesicle follows it. Pink tag → lysosome,','blue channels → cell membrane, gold dots → out of the cell (secreted).','Viral vesicles (green spikes) mix in later: ATTACK them before they ship.']}];
ARCADE['golgi:1']=arcadeBase({
 stages:1,
 controls:'Arcade mode! Up and down point the shipping switch (or tap a destination). ATTACK pops viral vesicles before they ship.',
 line:'The virus has been forging my shipping labels. I’m running the switch myself: every vesicle goes where its tag says.',
 setup(s){s.sw=1;s.ves=[];s.done=0;s.spawnT=.4;s.p={x:GOL_JX-34,face:1,walk:0};s.boss=GOL_STAGES[s.stage].boss?{hp:12,max:12,y:20,state:'high',t:2.5,hurt:0,drop:1.5}:null;},
 pick(s){const k=arcadePick(s,GOL_STAGES[0],'Viral vesicles (green spikes) are mixed in now: ATTACK them before they reach the switch!');return k===null?0:k==='v'?'v':+k;},
 control(s,dt){if(taps.has('ArrowUp'))s.sw=Math.max(0,s.sw-1);if(taps.has('ArrowDown'))s.sw=Math.min(2,s.sw+1);
  if(s.held&&s.pointer&&s.aim.x>GOL_JX-40){let best=0;GOL_Y.forEach((y,i)=>{if(Math.abs(s.aim.y-y)<Math.abs(s.aim.y-GOL_Y[best]))best=i;});s.sw=best;}
  if(taps.has('KeyZ')){s.act=.22;const b=s.boss;
   if(b&&b.state==='low'){b.hp--;b.hurt=.2;burst(GOL_JX,b.y+30,'#7cff6b',12);tone(240,.07,'square',.03);shake=4;b.hits=(b.hits||0)+1;if(b.hits>=3){b.hits=0;b.state='high';b.t=2.6;}if(b.hp<=0){b.state='dead';shfxKill(s,GOL_JX,b.y+30,'#7cff6b',400);s.fx.push({kind:'pop',x:W/2,y:120,t:0,dur:1.6,txt:'THE MEGA-VESICLE POPPED!',color:'#c6ffb0',big:true});arcadeClear(s);}return;}
   const inRange=s.ves.filter(v=>!v.gone&&v.lane<0&&v.x<GOL_JX+10&&v.x>GOL_JX-170),v=inRange.filter(v=>v.kind==='v').sort((a,b)=>b.x-a.x)[0]||inRange.sort((a,b)=>b.x-a.x)[0];if(!v)return;   // a viral vesicle in reach is always the one you hit
   if(v.kind==='v'){v.gone='pop';v.t=0;arcadeGood(s,v.x,GOL_Y[1]-20,'#7cff6b',60);s.done++;if(GOL_STAGES[s.stage].goal&&s.done>=GOL_STAGES[s.stage].goal)arcadeClear(s);}
   else{v.gone='pop';v.t=0;arcadeOops(s,.1,'That was a real package! '+['Pink tag = lysosome enzymes.','Blue channels = membrane proteins.','Gold dots = a secreted protein.'][v.kind]+' Point the switch instead.',v.x,GOL_Y[1]-30);}}},
 update(s,dt){if(s.phase!=='fight')return;arcadeTick(s,dt);const st=GOL_STAGES[s.stage],k=st.goal?Math.min(1,s.done/st.goal):.5,sp=lerpN(st.speed[0],st.speed[1],k);
  s.spawnT-=dt;if(s.spawnT<=0&&(!s.ves.length||s.ves[s.ves.length-1].x>70)){s.spawnT=lerpN(st.every[0],st.every[1],k);s.ves.push({kind:this.pick(s),x:-24,y:GOL_Y[1],lane:-1,gone:'',t:0,ph:Math.random()*6});}
  for(const v of s.ves){v.ph+=dt;if(v.gone){v.t+=dt;continue;}
   if(v.lane<0){v.x+=sp*dt;if(v.x>=GOL_JX){v.lane=s.sw;}}
   else{v.x+=sp*1.25*dt;v.y+=(GOL_Y[v.lane]-v.y)*Math.min(1,dt*5);
    if(v.x>=W-40){v.gone='ship';v.t=0;
     if(v.kind==='v')arcadeOops(s,.12,'A viral vesicle shipped out! ATTACK the green ones before the switch.',W-60,v.y-20);
     else if(v.kind===v.lane){arcadeGood(s,W-60,v.y-20,['#ff7ad9','#6bd3ff','#ffd36b'][v.kind],50);s.done++;tone(700+v.kind*80,.08,'triangle');if(st.goal&&s.done>=st.goal)arcadeClear(s);}
     else arcadeOops(s,.1,'Wrong address! '+['Pink tag (mannose-6-phosphate) means lysosome.','Proteins in the vesicle wall go to the cell membrane.','Gold cargo inside is secreted out of the cell.'][v.kind],W-60,v.y-20);}}}
  s.ves=s.ves.filter(v=>!v.gone||v.t<.5);
  const b=s.boss;if(b&&b.state!=='dead'){b.hurt=Math.max(0,b.hurt-dt);b.t-=dt;b.drop-=dt;
   if(b.drop<=0){b.drop=2.6;s.ves.push({kind:'v',x:GOL_JX-120,y:GOL_Y[1],lane:-1,gone:'',t:0,ph:0});}
   if(b.state==='high'){b.y+=(10-b.y)*dt*3;if(b.t<=0){b.state='low';b.t=2.2;}}else if(b.state==='low'){b.y+=(70-b.y)*dt*4;if(b.t<=0){b.state='high';b.t=2.4;}}}},
 drawVes(v){const g=ctx,x=v.x,y=v.y-16,r=14;g.fillStyle='rgba(255,255,255,.12)';g.strokeStyle=v.kind==='v'?'#7cff6b':'#ffe9a8';g.lineWidth=2.5;g.beginPath();g.arc(x,y,r,0,7);g.fill();g.stroke();
  if(v.kind===0){g.fillStyle='#ff7ad9';g.fillRect(x+r-4,y-r-2,10,7);g.fillStyle='#fff';g.fillRect(x+r-1,y-r,3,3);}
  if(v.kind===1)for(let i=0;i<4;i++){const a=i*1.57+.6;g.fillStyle='#6bd3ff';g.save();g.translate(x+Math.cos(a)*r,y+Math.sin(a)*r);g.rotate(a);g.fillRect(-4,-2.5,8,5);g.restore();}
  if(v.kind===2)for(let i=0;i<5;i++){g.fillStyle='#ffd36b';g.beginPath();g.arc(x+Math.cos(i*1.3+v.ph)*6,y+Math.sin(i*1.3+v.ph)*6,2.5,0,7);g.fill();}
  if(v.kind==='v'){for(let i=0;i<8;i++){const a=i*.79+v.ph;g.strokeStyle='#b6ff9a';g.lineWidth=2;g.beginPath();g.moveTo(x+Math.cos(a)*r,y+Math.sin(a)*r);g.lineTo(x+Math.cos(a)*(r+7),y+Math.sin(a)*(r+7));g.stroke();}g.fillStyle='#3ddc8488';g.beginPath();g.arc(x,y,r-3,0,7);g.fill();}},
 draw(s){const g=ctx;s.ves=s.ves||[];s.sw=s.sw??1;s.p=s.p||{x:GOL_JX-34,face:1,walk:0};arcadeBackdrop('rgba(40,32,10,.45)');
  // the Golgi stack on the left: curved, flattened sacs
  for(let i=0;i<5;i++){g.strokeStyle='rgba(255,216,135,'+(.5-i*.06)+')';g.lineWidth=9;g.beginPath();g.arc(-120+i*16,200,170,-.7,.7);g.stroke();}
  // conveyor and the three routes
  g.fillStyle='#3a2f1a';g.fillRect(0,GOL_Y[1]-2,GOL_JX,10);for(let x=(clock*60)%20;x<GOL_JX;x+=20){g.fillStyle='#806a3a';g.fillRect(x,GOL_Y[1],10,4);}
  GOL_Y.forEach((y,i)=>{const on=s.sw===i;g.strokeStyle=on?'#ffd887':'rgba(255,216,135,.3)';g.lineWidth=on?6:4;g.beginPath();g.moveTo(GOL_JX,GOL_Y[1]+3);g.quadraticCurveTo(GOL_JX+60,y+3,GOL_JX+120,y+3);g.lineTo(W-40,y+3);g.stroke();
   const cx=W-26;g.fillStyle=['#ff7ad955','#6bd3ff55','#ffd36b55'][i];g.fillRect(cx-24,y-34,48,44);g.strokeStyle=['#ff7ad9','#6bd3ff','#ffd36b'][i];g.lineWidth=2;g.strokeRect(cx-24,y-34,48,44);
   text(GOL_NAMES[i],W-54,y-40,7,['#ffb0e8','#a9e8ff','#ffe09a'][i],'right');
   if(i===0){g.fillStyle='#ff7ad9';g.fillRect(cx-6,y-18,12,8);}if(i===1)for(let k=0;k<3;k++){g.fillStyle='#6bd3ff';g.fillRect(cx-14+k*10,y-18,6,10);}if(i===2)for(let k=0;k<4;k++){g.fillStyle='#ffd36b';g.beginPath();g.arc(cx-9+k*6,y-12,2.5,0,7);g.fill();}});
  // the switch lever
  g.fillStyle='#ffd887';g.beginPath();g.arc(GOL_JX,GOL_Y[1]+3,9,0,7);g.fill();g.strokeStyle='#ffd887';g.lineWidth=5;g.beginPath();g.moveTo(GOL_JX,GOL_Y[1]+3);g.lineTo(GOL_JX+30,GOL_Y[1]+3+(GOL_Y[s.sw]-GOL_Y[1])*.25);g.stroke();
  for(const v of s.ves){g.globalAlpha=v.gone?Math.max(0,1-v.t/.5):1;this.drawVes(v);g.globalAlpha=1;}
  const b=s.boss;if(b&&b.state!=='dead'){const y=b.y;g.globalAlpha=b.hurt>0?.6:1;g.fillStyle='rgba(61,220,132,.25)';g.strokeStyle='#7cff6b';g.lineWidth=4;g.beginPath();g.arc(GOL_JX,y,34,0,7);g.fill();g.stroke();
   for(let i=0;i<12;i++){const a=i*.52+clock;g.strokeStyle='#b6ff9a';g.lineWidth=3;g.beginPath();g.moveTo(GOL_JX+Math.cos(a)*34,y+Math.sin(a)*34);g.lineTo(GOL_JX+Math.cos(a)*44,y+Math.sin(a)*44);g.stroke();}
   rect('#ff2d55',GOL_JX-10,y-6,6,6);rect('#ff2d55',GOL_JX+5,y-6,6,6);if(b.state==='low'){g.strokeStyle='rgba(255,45,85,'+(.4+.4*Math.sin(clock*14))+')';g.lineWidth=2;g.beginPath();g.arc(GOL_JX,y,54,0,7);g.stroke();}g.globalAlpha=1;}
  s.p.x=GOL_JX-34;tdRanger(s.p.x,GOL_Y[1]+46,1,s.act>0?(s.act>.12?4:6):0,.6);arcadeSwing(s,s.p.x,GOL_Y[1]+10,1);
  if(s.phase==='fight'){rect('#06101ebb',84,H-26,W-300,20);text('Up/down: point the switch · ATTACK: green viral vesicles',92,H-12,7,'#cfe4f0');}
  if(b&&b.state!=='dead'&&s.phase==='fight')arcadeBossBar('THE MEGA-VESICLE',b.hp,b.max);
  arcadeFrame(s,GOL_STAGES,'#ffd887','Shipped '+(s.done||0)+'/'+GOL_STAGES[0].goal);},
 hud:s=>'Shipped '+(s.done||0)+'/'+GOL_STAGES[0].goal});

/* ---------- Cytoplasm · GLYCOLYSIS RELAY ----------
   Glucose moves along an assembly line of four enzyme stations. Stand at a station and do its job:
   1 INVEST: USE twice to add two phosphates (spends 2 ATP)   2 SPLIT: ATTACK splits the 6-carbon sugar in two
   3 HARVEST: BLASTER loads NAD+ → NADH                       4 PAYOFF: JUMP to catch the 4 ATP it releases
   Out come two pyruvate for the mitochondria. Net: 2 ATP, 2 NADH, 2 pyruvate.
   One wave only (stages:1), no mini-boss: the Siphon code below stays but never spawns. */
const GLY_X=[120,250,380,510],GLY_Y=214,GLY_JOB=[['INVEST','KeyE','USE ×2','+2 P (−2 ATP)'],['SPLIT','KeyZ','ATTACK','6C → 3C + 3C'],['HARVEST','KeyX','BLASTER','2 NAD⁺ → 2 NADH'],['PAYOFF','Space','JUMP','+4 ATP']];
const GLY_STAGES=[
 {goal:4,every:[6.5,4.5],guide:['RUN THE LINE · 4 GLUCOSE','Glucose stops at each enzyme station. Stand there and do its job.','INVEST: USE twice · SPLIT: ATTACK · HARVEST: BLASTER · PAYOFF: JUMP']}];
ARCADE['cytoplasm:1']=arcadeBase({
 stages:1,
 controls:'Arcade mode! Left and right move between the enzyme stations (or tap one). Each station tells you its button: USE, ATTACK, BLASTER or JUMP.',
 line:'Glycolysis happens right here in the cytosol. I’m running the line myself: glucose in, pyruvate out, and nothing goes to the virus.',
 setup(s){s.p={x:GLY_X[0],face:1,walk:0,vy:0,y:0,ground:true};s.mol=[];s.done=0;s.spawnT=.5;s.tally={atp:0,nadh:0,pyr:0};s.boss=(GLY_STAGES[s.stage]||{}).boss?{hp:10,max:10,x:560,y:-40,state:'up',t:2.4,hurt:0}:null;},
 station(s){return GLY_X.findIndex(x=>Math.abs(x-s.p.x)<36);},
 control(s,dt){const p=s.p;let mx=Number(keys.has('ArrowRight'))-Number(keys.has('ArrowLeft'));if(!mx&&s.held&&s.pointer&&Math.abs(s.aim.x-p.x)>10)mx=Math.sign(s.aim.x-p.x);
  p.x=clamp(p.x+mx*220*dt,40,W-40);if(mx){p.face=mx;p.walk+=dt*10;}else{const n=GLY_X.reduce((a,x)=>Math.abs(x-p.x)<Math.abs(a-p.x)?x:a,GLY_X[0]);if(Math.abs(n-p.x)<30)p.x+=(n-p.x)*Math.min(1,dt*10);}
  if(!p.ground){p.vy+=900*dt;p.y+=p.vy*dt;if(p.y>=0){p.y=0;p.vy=0;p.ground=true;}}
  for(const [code,kind] of [['KeyE','KeyE'],['KeyZ','KeyZ'],['KeyX','KeyX'],['Space','Space']])if(taps.has(code))this.act(s,kind);},
 act(s,code){const p=s.p;s.act=.22;if(code==='Space'&&p.ground){p.vy=-330;p.ground=false;}
  const b=s.boss;if(code==='KeyZ'&&b&&b.state==='down'&&Math.abs(b.x-p.x)<60){b.hp--;b.hurt=.2;burst(b.x,b.y+30,'#7cff6b',12);tone(240,.07,'square',.03);shake=4;b.state='up';b.t=1.6;
   if(b.hp<=0){b.state='dead';shfxKill(s,b.x,b.y,'#7cff6b',400);s.fx.push({kind:'pop',x:W/2,y:120,t:0,dur:1.6,txt:'THE SIPHON IS SEALED!',color:'#c6ffb0',big:true});arcadeClear(s);}return;}
  const st=this.station(s);if(st<0)return;const m=s.mol.find(m=>m.at===st&&m.wait);if(!m){if(code!=='Space')tone(300,.04,'triangle',.015);return;}
  const need=GLY_JOB[st][1];if(code!==need){arcadeOops(s,.08,'Station '+(st+1)+' is '+GLY_JOB[st][0]+': '+['add phosphates with USE (it spends ATP to energize the sugar).','split the 6-carbon sugar with ATTACK.','load NAD⁺ with BLASTER to capture high-energy electrons.','JUMP to catch the ATP it releases.'][st],GLY_X[st],GLY_Y-70);return;}
  if(st===0){m.p++;tone(600+m.p*80,.06,'triangle');s.tally.atp--;s.fx.push({kind:'pop',x:GLY_X[0],y:GLY_Y-60,t:0,dur:.7,txt:'+P  −ATP',color:'#ffd36b'});if(m.p<2)return;}
  if(st===2){s.tally.nadh+=2;s.fx.push({kind:'pop',x:GLY_X[2],y:GLY_Y-60,t:0,dur:.8,txt:'+2 NADH',color:'#9fe8ff'});}
  if(st===3){s.tally.atp+=4;s.fx.push({kind:'pop',x:GLY_X[3],y:GLY_Y-70,t:0,dur:.8,txt:'+4 ATP',color:'#ffd36b'});for(let i=0;i<6;i++)particles.push({x:GLY_X[3],y:GLY_Y-40,vx:(Math.random()-.5)*160,vy:-120-Math.random()*80,life:.6,max:.6,color:'#ffd36b'});}
  if(st===1)s.fx.push({kind:'pop',x:GLY_X[1],y:GLY_Y-60,t:0,dur:.8,txt:'6C → 3C + 3C',color:'#ffe0f0'});
  m.stage=st+1;m.wait=false;arcadeGood(s,GLY_X[st],GLY_Y-40,['#ffd36b','#ff9ad9','#9fe8ff','#ffd36b'][st],30);},
 update(s,dt){if(s.phase!=='fight'||!GLY_STAGES[s.stage])return;arcadeTick(s,dt);const st=GLY_STAGES[s.stage],k=st.goal?Math.min(1,s.done/st.goal):.5;const p=s.p;
  s.spawnT-=dt;if(s.spawnT<=0&&s.mol.filter(m=>m.stage===0).length<2){s.spawnT=lerpN(st.every[0],st.every[1],k);s.mol.push({x:-20,stage:0,at:-1,wait:false,p:0,ph:0,gone:false,t:0});}
  for(const m of s.mol){m.ph+=dt;if(m.gone){m.t+=dt;m.x+=120*dt;continue;}
   if(m.wait){m.t+=dt;if(m.t>12&&!m.warned){m.warned=true;s.virus=Math.min(1,s.virus+.05);toast('Glucose is piling up at station '+(m.at+1)+' ('+GLY_JOB[m.at][0]+'). Move there!',2.5);}continue;}
   const target=m.stage<4?GLY_X[m.stage]:W+40,ahead=s.mol.filter(o=>o!==m&&!o.gone&&o.x>m.x&&o.x-m.x<44).length;
   if(!ahead)m.x+=70*dt;if(m.stage<4&&m.x>=target){m.x=target;m.at=m.stage;m.wait=true;m.t=0;m.warned=false;}
   if(m.stage===4&&m.x>=W-30){m.gone=true;m.t=0;s.tally.pyr+=2;s.done++;s.fx.push({kind:'pop',x:W-60,y:GLY_Y-50,t:0,dur:.9,txt:'+2 PYRUVATE',color:'#c6ffb0'});tone(820,.1,'triangle');if(st.goal&&s.done>=st.goal)arcadeClear(s);}}
  s.mol=s.mol.filter(m=>!m.gone||m.t<.8);
  const b=s.boss;if(b&&b.state!=='dead'){b.hurt=Math.max(0,b.hurt-dt);b.t-=dt;
   if(b.state==='up'){b.y+=(-40-b.y)*dt*3;if(b.t<=0){const tg=s.mol.filter(m=>m.stage>=3&&!m.gone)[0];b.x=tg?clamp(tg.x,60,W-60):GLY_X[3];b.state='down';b.t=2;}}
   else if(b.state==='down'){b.y+=(GLY_Y-90-b.y)*dt*4;if(b.t<=0){const tg=s.mol.find(m=>!m.gone&&m.stage>=2&&Math.abs(m.x-b.x)<50);if(tg){tg.gone=true;tg.t=0;arcadeOops(s,.08,'The siphon stole sugar for the virus factory! ATTACK it when it reaches down.',b.x,GLY_Y-60);}b.state='up';b.t=2.4;}}}},
 drawMol(m){const g=ctx,x=m.x,y=GLY_Y-22+Math.sin(m.ph*4)*2;
  const hex=(cx,cy,r,col)=>{g.fillStyle=col;g.strokeStyle='#fff8';g.lineWidth=1.5;g.beginPath();for(let i=0;i<6;i++){const a=i*Math.PI/3;g.lineTo(cx+Math.cos(a)*r,cy+Math.sin(a)*r);}g.closePath();g.fill();g.stroke();};
  const P=(cx,cy)=>{g.fillStyle='#ffd36b';g.beginPath();g.arc(cx,cy,4.5,0,7);g.fill();text('P',cx,cy+3,6,'#5a3a00','center');};
  if(m.stage<=1){hex(x,y,13,'#ff9ad9');if(m.p>0)P(x-15,y-10);if(m.p>1)P(x+15,y-10);if(m.stage===1){P(x-15,y-10);P(x+15,y-10);}}
  else{const tri=(cx,cy,col)=>{g.fillStyle=col;g.beginPath();g.moveTo(cx,cy-10);g.lineTo(cx+10,cy+8);g.lineTo(cx-10,cy+8);g.closePath();g.fill();};
   const col=m.stage>=4?'#c6ffb0':m.stage===3?'#9fe8ff':'#ff9ad9';tri(x-12,y,col);tri(x+12,y,col);if(m.stage<4){P(x-12,y-14);P(x+12,y-14);}}},
 draw(s){const g=ctx;s.mol=s.mol||[];s.p=s.p||{x:GLY_X[0],face:1,walk:0,vy:0,y:0,ground:true};s.tally=s.tally||{atp:0,nadh:0,pyr:0};arcadeBackdrop('rgba(8,30,50,.5)');
  // the line
  g.fillStyle='#1d3b55';g.fillRect(0,GLY_Y-4,W,8);for(let x=(clock*40)%24;x<W;x+=24){g.fillStyle='#3b6a8f';g.fillRect(x,GLY_Y-2,12,4);}
  // a mitochondrion at the end, waiting for pyruvate
  g.fillStyle='rgba(255,160,90,.5)';g.beginPath();g.ellipse(W+10,GLY_Y-20,46,70,0,0,7);g.fill();g.strokeStyle='#ffd2a0';g.lineWidth=2;g.stroke();
  GLY_X.forEach((x,i)=>{const busy=s.mol.some(m=>m.at===i&&m.wait&&!m.gone),here=Math.abs(s.p.x-x)<36;
   g.fillStyle=busy?'rgba(255,211,107,.25)':'rgba(124,247,223,.08)';g.fillRect(x-40,GLY_Y-104,80,96);g.strokeStyle=here?'#7cf7df':'rgba(124,247,223,.35)';g.lineWidth=2;g.strokeRect(x-40,GLY_Y-104,80,96);
   text((i+1)+' '+GLY_JOB[i][0],x,GLY_Y-112,8,'#e8f6ff','center');text(GLY_JOB[i][2],x,GLY_Y-92,8,busy&&Math.sin(clock*8)>0?'#ffffff':'#ffd887','center');text(GLY_JOB[i][3],x,GLY_Y+22,7,'#9fc3d8','center');
   g.fillStyle='#4a7fa6';g.beginPath();g.arc(x,GLY_Y-70,12,Math.PI*.15,Math.PI*1.85);g.lineTo(x,GLY_Y-70);g.fill();});
  for(const m of s.mol){g.globalAlpha=m.gone?Math.max(0,1-m.t/.8):1;this.drawMol(m);g.globalAlpha=1;}
  const b=s.boss;if(b&&b.state!=='dead'){g.globalAlpha=b.hurt>0?.6:1;g.strokeStyle='#3ddc84';g.lineWidth=7;g.beginPath();g.moveTo(b.x,-10);g.quadraticCurveTo(b.x+20*Math.sin(clock*3),b.y/2,b.x,b.y);g.stroke();
   g.fillStyle='#1f6b33';g.beginPath();g.arc(b.x,b.y,15,0,7);g.fill();g.fillStyle='#07060c';g.beginPath();g.ellipse(b.x,b.y+12,9,5,0,0,7);g.fill();
   if(b.state==='down'){g.strokeStyle='rgba(255,45,85,'+(.4+.4*Math.sin(clock*14))+')';g.lineWidth=2;g.beginPath();g.arc(b.x,b.y+10,38,0,7);g.stroke();}g.globalAlpha=1;}
  const p=s.p;const fr=s.act>0?(s.act>.12?4:6):!p.ground?3:keys.has('ArrowLeft')||keys.has('ArrowRight')?[1,2,3][Math.floor(p.walk)%3]:0;tdRanger(p.x,GLY_Y+64+p.y,p.face,fr,.6);arcadeSwing(s,p.x,GLY_Y+30+p.y,p.face);
  rect('#06101ecc',10,58,190,20);text('ATP '+(s.tally.atp>=0?'+':'')+s.tally.atp+' · NADH +'+s.tally.nadh+' · PYRUVATE +'+s.tally.pyr,18,72,8,'#ffe9a8');
  if(b&&b.state!=='dead'&&s.phase==='fight')arcadeBossBar('THE SIPHON',b.hp,b.max);
  arcadeFrame(s,GLY_STAGES,'#7cc8ff',s.stage<1?'Glucose done '+(s.done||0)+'/'+GLY_STAGES[0].goal:'');},
 hud:s=>s.stage<1?'Glucose '+(s.done||0)+'/'+GLY_STAGES[0].goal:'Bio-scan'});

/* ---------- DNA · BASE-PAIR BEAT ----------
   The template strand scrolls in. When a base reaches the ring, press the button for its partner:
   A pairs with T, G pairs with C. The four action buttons are the four bases (shown on screen).
   Generous timing: it is about the pairing rule, not reflexes. Mini-boss: the Mutagen, a corrupted
   stretch that comes in fast bursts; every correct pair damages it. */
/* the base diamond sits like a controller's face buttons (Y top, X left, B right, A bottom), so each base is drawn where its
   button is: Y = blaster = G, X = attack = T, B = use = C, A = jump = A. (It used to show C on top, where Y is, but Y types G.) */
const DNA_DIAMOND=[['G',0,-1,'BLASTER','Y'],['T',-1,0,'ATTACK','X'],['C',1,0,'USE','B'],['A',0,1,'JUMP','A']];
const DNA_HIT=150,DNA_Y=150,DNA_KEYS={KeyE:'C',KeyX:'G',KeyZ:'T',Space:'A'},DNA_PAIR={A:'T',T:'A',G:'C',C:'G'},DNA_COL={A:'#3ddc84',T:'#ff5d78',G:'#4aa8ff',C:'#ffc83d'};
/* One long wave (Tom: three waves was too long). The strand speeds up as you go: gap and speed ramp from the first value
   to the second as the pairs fill in. stages:1 hands over all three samples when it is cleared (shooterStageClear). */
const DNA_STAGES=[
 {goal:36,gap:[1.2,.78],speed:[95,138],guide:['MATCH THE PARTNER','When a base reaches the ring, press its partner. A ↔ T, G ↔ C.','The strand speeds up as you copy. Missed one? Keep pairing!']}];
function dnaRamp(s,key){const st=DNA_STAGES[0],k=Math.min(1,(s.done||0)/st.goal);return st[key][0]+(st[key][1]-st[key][0])*k;}
/* where the base diamond sits: bigger on touchscreens, where you tap it directly */
function dnaPad(){const t=document.body.classList.contains('touch');return t?{touch:true,hide:typeof matchMedia==='function'&&matchMedia('(orientation: portrait)').matches,cx:W-84,cy:H-92,sp:48,r:23,hit:30}:{touch:false,cx:W-90,cy:H-96,sp:34,r:16,hit:18};}
ARCADE['dna:0']=arcadeBase({
 stages:1,
 controls:'Arcade mode! When a base reaches the ring, press its partner: A pairs with T, G pairs with C. Each of the four action buttons is a base, shown in the diamond on screen. On a touchscreen, just tap the bases in the diamond.',
 line:'Mitosis is copying broken code. I fix the code first: every base gets its true partner.',
 setup(s){s.notes=[];s.done=0;s.next=.8;s.t0=s.t;s.boss=null;s.hits=[];},
 control(s){for(const [code,b] of Object.entries(DNA_KEYS))if(taps.has(code))this.hit(s,b);
  if(s.held&&s.pointer&&s.tapT!==s.t){/* tapping the on-screen diamond also works */const L=dnaPad(),d=L.hide?null:DNA_DIAMOND.find(([,dx,dy])=>Math.hypot(s.aim.x-(L.cx+dx*L.sp),s.aim.y-(L.cy+dy*L.sp))<L.hit);if(d&&!s.tapLock){s.tapLock=true;this.hit(s,d[0]);}}if(!s.held)s.tapLock=false;},
 hit(s,base){s.act=.15;const n=s.notes.filter(n=>!n.done&&Math.abs(n.x-DNA_HIT)<46).sort((a,b)=>Math.abs(a.x-DNA_HIT)-Math.abs(b.x-DNA_HIT))[0];
  if(!n){tone(300,.04,'triangle',.015);return;}
  if(DNA_PAIR[n.b]===base){n.done='ok';n.got=base;s.done++;arcadeGood(s,DNA_HIT,DNA_Y-40,DNA_COL[base],30);tone({A:523,T:587,G:659,C:784}[base],.09,'triangle');
   const b=s.boss;if(b){b.hp--;b.hurt=.15;if(b.hp<=0){b.dead=true;s.fx.push({kind:'pop',x:W/2,y:110,t:0,dur:1.6,txt:'THE MUTAGEN IS REPAIRED!',color:'#c6ffb0',big:true});shfxKill(s,W/2,DNA_Y,'#7cff6b',400);arcadeClear(s);}}
   else if(s.done>=DNA_STAGES[0].goal)arcadeClear(s);}
  else{n.done='bad';n.got=base;arcadeOops(s,.07,null,DNA_HIT,DNA_Y-40);}}, // no pop-up hint: it covered the bases being read; the red base and ✗ show the miss
 update(s,dt){if(s.phase!=='fight')return;arcadeTick(s,dt);const st=DNA_STAGES[0];if(s.boss&&s.boss.dead)return;
  s.next-=dt;if(s.next<=0&&(!st.goal||s.done<st.goal)){const burstGap=s.boss&&(Math.floor(s.t)%6<2)?.55:1;s.next=dnaRamp(s,'gap')*burstGap;s.notes.push({b:'ATGC'[(Math.random()*4)|0],x:W+20,done:'',t:0});}
  const spd=dnaRamp(s,'speed');for(const n of s.notes){n.x-=spd*dt;if(n.done)n.t+=dt;if(!n.done&&n.x<DNA_HIT-48){n.done='miss';s.virus=Math.min(1,s.virus+.03);s.combo=0;s.fx.push({kind:'pop',x:DNA_HIT-30,y:DNA_Y+50,t:0,dur:.8,txt:n.b+' ↔ '+DNA_PAIR[n.b],color:'#ffd9a0'});}}
  s.notes=s.notes.filter(n=>n.x>-30);
  },
 draw(s){const g=ctx;s.notes=s.notes||[];arcadeBackdrop('rgba(20,16,4,.5)');const b=s.boss;
  if(b&&!b.dead){g.fillStyle='rgba(124,255,107,'+(.05+.05*Math.sin(clock*6))+')';g.fillRect(0,0,W,H);}
  // backbones: template on top, the new strand being built below
  g.strokeStyle='#c9a24a';g.lineWidth=5;g.beginPath();for(let x=0;x<=W;x+=8)g.lineTo(x,DNA_Y-28+Math.sin(x/40+clock)*3);g.stroke();
  g.strokeStyle='#7cf7df88';g.lineWidth=5;g.beginPath();for(let x=0;x<=DNA_HIT;x+=8)g.lineTo(x,DNA_Y+40+Math.sin(x/40+clock)*3);g.stroke();
  // the polymerase ring
  g.strokeStyle='rgba(124,247,223,'+(.6+.3*Math.sin(clock*8))+')';g.lineWidth=4;g.beginPath();g.ellipse(DNA_HIT,DNA_Y+6,34,54,0,0,7);g.stroke();text('POLYMERASE',DNA_HIT,DNA_Y+78,7,'#7cf7df','center');
  for(const n of s.notes){const x=n.x,glitch=b&&!b.dead&&Math.random()<.04?((Math.random()-.5)*6):0;g.globalAlpha=n.done==='miss'?.35:1;
   g.fillStyle=DNA_COL[n.b];g.fillRect(x-9+glitch,DNA_Y-26,18,30);text(n.b,x+glitch,DNA_Y-6,12,'#08101c','center');
   if(n.done==='ok'||n.done==='bad'){g.fillStyle=n.done==='ok'?DNA_COL[n.got]:'#ff2d55';g.fillRect(x-9,DNA_Y+8,18,30);text(n.got,x,DNA_Y+28,12,'#08101c','center');g.strokeStyle=n.done==='ok'?'#ffffff99':'#ff2d55';g.lineWidth=2;g.beginPath();g.moveTo(x,DNA_Y+4);g.lineTo(x,DNA_Y+8);g.stroke();}
   g.globalAlpha=1;}
  // the button diamond: which button is which base
  const L=dnaPad(),cx=L.cx,cy=L.cy;if(!L.hide){DNA_DIAMOND.forEach(([bs,dx,dy,lab,btn])=>{if(typeof PADUI!=='undefined'&&PADUI.on)lab=btn;const x=cx+dx*L.sp,y=cy+dy*L.sp;g.fillStyle=DNA_COL[bs];g.beginPath();g.arc(x,y,L.r,0,7);g.fill();if(L.touch){g.strokeStyle='#ffffffaa';g.lineWidth=2;g.stroke();}text(bs,x,y+(L.touch?7:5),L.touch?18:13,'#08101c','center');if(!L.touch)text(lab,x,y+(dy>0?28:dy<0?-20:28),lab.length===1?10:6,lab.length===1?'#ffd36b':'#cfe4f0','center');});
  text('A ↔ T   G ↔ C',L.touch?cx-L.sp*2-34:cx,L.touch?cy+4:cy+74,9,'#ffe9a8','center');}
  if(b&&!b.dead&&s.phase==='fight')arcadeBossBar('THE MUTAGEN',b.hp,b.max);
  arcadeFrame(s,[DNA_STAGES[0],DNA_STAGES[0],DNA_STAGES[0]],'#ffc83d',s.stage<1?'Pairs '+(s.done||0)+'/'+DNA_STAGES[0].goal:'');},
 hud:s=>s.stage<1?'Pairs '+(s.done||0)+'/'+DNA_STAGES[0].goal:''});

/* ---------- Story bosses: the viral DNA dragon ----------
   Nucleus: drive the dragon out of the genome. Hit its head when it dives low; at half strength it shields
            itself (station on the left); near the end it locks into a beam clash with your blaster, and each
            correct answer pushes your beam forward.
   CRISPR (the finale, unlocked after 7 other Rangers): type a guide RNA to target the dragon's heart and cut it;
            the dragon repairs itself; the Prime Editing exosuit rewrites its target gene, and the dragon turns on
            the virions. Keyboard players type; touchscreen players get a letter wheel. */
const BOSSES = {};
function bossDef() { return world && world.boss && BOSSES[ranger.id] || null; }
function mechOn() { const b = bossDef(); return b && b.mechOn ? b.mechOn() : 0; } // the CRISPR finale's exosuit mech (engine.js drawMech)
var UNLOCK_ALL = typeof location !== 'undefined' && /unlockall/.test(location.search || '');
function clearedOthers() { return new Set(profile.results.map(v => v.ranger).filter(id => id !== 'crispr')).size; }
function crisprLocked() { return !UNLOCK_ALL && clearedOthers() < 7; }

/* ---------- the dragon, drawn straight onto the game canvas ---------- */
const DRAGON_PAL = {
 virus: { a: '#ff4fd8', aD: '#7a1d6a', b: '#c4ff4f', bD: '#4f7a16', jaw: '#2a0f3a', jaw2: '#3d1554', eye: '#ff2266', spike: ['#ff4fd8', '#c4ff4f'] },
 cell: { a: '#ffd36b', aD: '#8a6a1a', b: '#6bf4dc', bD: '#1d6a62', jaw: '#0f2a3a', jaw2: '#163f54', eye: '#6bf4dc', spike: ['#ffd36b', '#6bf4dc'] }};
function drawHelixDragon(pts, t, pal, sc = 1, o = {}) {
 const d = ctx, N = pts.length; if (N < 4) return;
 const body = pts.map((p, i) => { const q = pts[Math.min(N - 1, i + 1)], nx = -(q[1] - p[1]), ny = q[0] - p[0], len = Math.hypot(nx, ny) || 1, taper = 1 - i / N, r = (5 + 17 * taper) * sc * Math.sin(i * .42 - t * 8), depth = Math.cos(i * .42 - t * 8);
  return { x: p[0], y: p[1], ax: p[0] + nx / len * r, ay: p[1] + ny / len * r, bx: p[0] - nx / len * r, by: p[1] - ny / len * r, w: (1.6 + 6 * taper) * sc, depth }; });
 const cutAt = o.cut ? Math.floor(N * .42) : -1, gap = o.cut || 0;
 const off = i => (cutAt >= 0 && i > cutAt ? gap : 0);
 const strand = (side, color, dark) => { for (let i = N - 2; i >= 0; i--) { if (i === cutAt && gap > 2) continue; const p = body[i], q = body[i + 1], front = (side > 0 ? p.depth : -p.depth) > 0, oy = off(i);
  const x1 = side > 0 ? p.ax : p.bx, y1 = (side > 0 ? p.ay : p.by) + oy, x2 = side > 0 ? q.ax : q.bx, y2 = (side > 0 ? q.ay : q.by) + oy;
  d.lineCap = 'round'; d.strokeStyle = '#07020c'; d.lineWidth = p.w + 4; d.beginPath(); d.moveTo(x1, y1); d.lineTo(x2, y2); d.stroke();
  d.strokeStyle = front ? color : dark; d.lineWidth = p.w; d.beginPath(); d.moveTo(x1, y1); d.lineTo(x2, y2); d.stroke();
  if (front && p.w > 4) { d.strokeStyle = '#ffffffaa'; d.lineWidth = 1.4; d.beginPath(); d.moveTo(x1, y1 - p.w * .25); d.lineTo(x2, y2 - p.w * .25); d.stroke(); } } };
 strand(-1, pal.a, pal.aD);
 body.forEach((p, i) => { if (i % 2 || i < 3) return; const oy = off(i); d.lineCap = 'butt'; d.strokeStyle = '#07020c'; d.lineWidth = p.w * .7 + 3; d.beginPath(); d.moveTo(p.ax, p.ay + oy); d.lineTo(p.bx, p.by + oy); d.stroke();
  d.strokeStyle = ['#ff5c6c', '#ffd23f', '#3ddc84', '#4aa3ff'][(i / 2) % 4]; d.lineWidth = p.w * .7; d.beginPath(); d.moveTo(p.ax, p.ay + oy); d.lineTo(p.bx, p.by + oy); d.stroke(); });
 strand(1, pal.b, pal.bD);
 for (let i = 4; i < N - 10; i += 5) { const p = body[i], q = body[i + 1], a = Math.atan2(q.y - p.y, q.x - p.x) - Math.PI / 2, h = 4 + p.w * 1.6, oy = off(i); d.fillStyle = pal.spike[(i / 5) % 2 | 0]; d.strokeStyle = '#07020c'; d.lineWidth = 2;
  d.beginPath(); d.moveTo(p.x + Math.cos(a + 1.2) * 5, p.y + oy + Math.sin(a + 1.2) * 5); d.lineTo(p.x + Math.cos(a) * (h + 18 * sc), p.y + oy + Math.sin(a) * (h + 18 * sc)); d.lineTo(p.x + Math.cos(a - 1.2) * 5, p.y + oy + Math.sin(a - 1.2) * 5); d.closePath(); d.fill(); d.stroke(); }
 // the heart: a glowing knot of code in the chest
 if (o.heart) { const hp = body[Math.floor(N * .42)], pulse = .6 + .4 * Math.sin(t * 6); const g2 = d.createRadialGradient(hp.x, hp.y, 2, hp.x, hp.y, 30 * sc); g2.addColorStop(0, 'rgba(255,255,255,' + pulse + ')'); g2.addColorStop(.3, o.heart + 'cc'); g2.addColorStop(1, o.heart + '00'); d.fillStyle = g2; d.beginPath(); d.arc(hp.x, hp.y, 30 * sc, 0, 7); d.fill(); }
 // the head
 const [hx, hy] = pts[0], [bx, by] = pts[3], a = Math.atan2(hy - by, hx - bx), open = o.open ?? (.5 + .5 * Math.sin(t * 11)), S = 2.3 * sc; d.save(); d.translate(hx, hy); d.rotate(a); if (Math.cos(a) < 0) d.scale(1, -1); d.scale(S, S);
 d.lineJoin = 'round'; d.lineWidth = 1.6; d.strokeStyle = '#07020c';
 d.fillStyle = pal.a; d.beginPath(); d.moveTo(-12, -6); d.lineTo(-34, -20); d.lineTo(-22, -8); d.closePath(); d.fill(); d.stroke();
 d.fillStyle = pal.b; d.beginPath(); d.moveTo(-8, -8); d.lineTo(-30, -28); d.lineTo(-16, -9); d.closePath(); d.fill(); d.stroke();
 d.fillStyle = pal.jaw; d.beginPath(); d.moveTo(-14, 4); d.lineTo(18, 6 + open * 7); d.lineTo(22, 9 + open * 8); d.lineTo(4, 12); d.lineTo(-12, 10); d.closePath(); d.fill(); d.stroke();
 d.fillStyle = '#fff'; for (let k = 0; k < 3; k++) { d.beginPath(); d.moveTo(2 + k * 6, 6 + open * (2 + k * 2)); d.lineTo(5 + k * 6, 1 + open * (2 + k * 2)); d.lineTo(8 + k * 6, 6 + open * (2 + k * 2)); d.fill(); }
 d.fillStyle = pal.jaw2; d.beginPath(); d.moveTo(-16, -9); d.lineTo(6, -11); d.lineTo(26, -4); d.lineTo(28, 1); d.lineTo(-2, 3); d.lineTo(-16, 4); d.closePath(); d.fill(); d.stroke();
 d.strokeStyle = pal.b; d.lineWidth = 1.2; d.beginPath(); d.moveTo(-12, -6); d.lineTo(6, -8); d.lineTo(24, -3); d.stroke(); d.strokeStyle = pal.a; d.beginPath(); d.moveTo(-12, 1); d.lineTo(26, 0); d.stroke();
 d.fillStyle = '#fff'; for (let k = 0; k < 4; k++) { d.beginPath(); d.moveTo(2 + k * 6, 2); d.lineTo(5 + k * 6, 7); d.lineTo(8 + k * 6, 2); d.fill(); }
 const eg = d.createRadialGradient(-2, -5, 0, -2, -5, 8); eg.addColorStop(0, '#ffffffff'); eg.addColorStop(.35, pal.eye + 'ee'); eg.addColorStop(1, pal.eye + '00'); d.fillStyle = eg; d.beginPath(); d.arc(-2, -5, 8, 0, 7); d.fill();
 d.fillStyle = '#fff'; d.beginPath(); d.moveTo(-6, -5); d.lineTo(-2, -7); d.lineTo(3, -5); d.lineTo(-2, -3.5); d.closePath(); d.fill();
 if (o.flash) { d.globalCompositeOperation = 'source-atop'; d.fillStyle = 'rgba(255,255,255,' + o.flash + ')'; d.fillRect(-40, -30, 80, 50); d.globalCompositeOperation = 'source-over'; }
 d.restore();
 if (o.glitch) for (let k = 0; k < 2; k++) { if (Math.random() < .6) continue; const y = Math.floor(hy - 60 + Math.random() * 120), h = 2 + Math.floor(Math.random() * 6); try { d.drawImage(canvas, 0, y * (canvas.height / H), canvas.width, h * (canvas.height / H), (Math.random() - .5) * 18, y, W, h); } catch (_) {} }
}
/* the body trails behind the head: sample its path history every few pixels */
function dragonTrail(e, spacing = 9, n = 52) {
 const pts = [[e.hx - camera, e.hy]]; let acc = 0, prev = e.trail[e.trail.length - 1];
 for (let i = e.trail.length - 2; i >= 0 && pts.length < n; i--) { const p = e.trail[i]; acc += Math.hypot(p[0] - prev[0], p[1] - prev[1]); prev = p; if (acc >= spacing) { acc = 0; pts.push([p[0] - camera, p[1]]); } }
 while (pts.length < n) { const l = pts[pts.length - 1]; pts.push([l[0] + (e.face < 0 ? spacing : -spacing), l[1] + 2]); }
 return pts;
}
function pushTrail(e) { e.trail.push([e.hx, e.hy]); if (e.trail.length > 900) e.trail.splice(0, 300); }
function makeDragon(x) { const e = makeEnemy(x, 3); Object.assign(e, { dragon: true, hx: x, hy: FLOOR - 190, face: -1, trail: [], state: 'fly', timer: 1.6, attackN: 0 }); for (let i = 0; i < 260; i++) e.trail.push([x + 260 - i, FLOOR - 190 + Math.sin(i / 20) * 20]); e.y = e.hy + 45; return e; }

/* boss-only pointer taps (choices in the clash, the letter wheel) */
let bossTapOn = false;
function bossPointer() { if (bossTapOn || !canvas.addEventListener) return; bossTapOn = true;
 canvas.addEventListener('pointerdown', ev => { if (!bossDef() || mode !== 'play') return; const r = canvas.getBoundingClientRect(); world.bossTap = { x: (ev.clientX - r.left) / r.width * W, y: (ev.clientY - r.top) / r.height * H }; }); }

/* ======================= NUCLEUS: drive the dragon out ======================= */
const CLASH_Q = [
 ['Where is the cell’s DNA stored?', 'In the nucleus', 'In the ribosomes'],
 ['What lets mRNA leave the nucleus?', 'Nuclear pores', 'The cell wall'],
 ['The nucleolus builds…', 'Ribosomes', 'Lysosomes'],
 ['Copying DNA into mRNA is called…', 'Transcription', 'Translation'],
 ['The nuclear envelope has…', 'Two membranes', 'One membrane'],
 ['DNA wrapped around proteins is called…', 'Chromatin', 'Cytoplasm'],
 ['Why do only mRNA copies leave?', 'The DNA stays protected', 'DNA is too small'],
 ['What does the nucleus control?', 'Which proteins get made', 'How much glucose exists']];
BOSSES.nucleus = {
 name: 'VIRAL DNA DRAGON',
 lines: () => [['crispr', 'The viral DNA dragon has broken into the nucleus! If it reaches the chromosomes it will write itself into the genome.'], ['nucleus', 'Not in my archive. I’ll hit its head when it dives low. If it shields itself, I’ll use the control station on the left.']],
 setup() { const e = makeDragon(820); enemies.push(e); world.clash = null; bossPointer(); },
 ai(e, dt) {
  pushTrail(e); const p = player; e.timer -= dt; const fast = world.shieldUnlocked ? .75 : 1;
  const go = (tx, ty, sp) => { const dx = tx - e.hx, dy = ty - e.hy, d = Math.hypot(dx, dy); if (d > 1) { const m = Math.min(d, sp * dt); e.hx += dx / d * m; e.hy += dy / d * m; } return d < 4; };
  if (e.hurt <= 0 || e.state === 'ground') {
   if (e.state === 'fly') { const tx = clamp(p.x + Math.sin(e.clock * .6) * 230, 120, world.length - 120); go(tx, FLOOR - 190 + Math.sin(e.clock * 2) * 26, 170); if (e.timer <= 0) { e.attackN++; e.state = e.attackN % 3 === 0 ? 'breathMove' : 'windup'; e.timer = .7 * fast; e.tx = p.x; } }
   else if (e.state === 'windup') { go(e.tx - e.face * 40, FLOOR - 230, 120); if (e.timer <= 0) { e.state = 'dive'; e.tx = p.x; tone(140, .3, 'sawtooth', .03); } }
   else if (e.state === 'dive') { if (go(e.tx, FLOOR - 26, 560)) { e.state = 'ground'; e.timer = 1.6 * fast + .3; shake = 7; burst(e.hx, FLOOR - 4, '#c4ff4f', 22); if (Math.abs(p.x - e.hx) < 56 && p.y > FLOOR - 70) damagePlayer(1, e.hx); } }
   else if (e.state === 'ground') { if (e.timer <= 0) { e.state = 'fly'; e.timer = 2 * fast + Math.random(); } }
   else if (e.state === 'breathMove') { const side = p.x > world.length / 2 ? -1 : 1; e.bx = clamp(p.x + side * 270, 80, world.length - 80); if (go(e.bx, FLOOR - 62, 300)) { e.state = 'breath'; e.timer = .9; e.shots = 0; } }
   else if (e.state === 'breath') { if (e.timer <= 0) { if (e.shots < 3) { const dir = p.x > e.hx ? 1 : -1; bolts.push({ x: e.hx + dir * 30, y: FLOOR - 38, vx: dir * 230, life: 3, enemy: true, damage: 1 }); e.shots++; e.timer = .45; tone(95, .18, 'sawtooth'); } else { e.state = 'fly'; e.timer = 1.8 * fast; } } }
  }
  if (e.state !== 'dive') e.face = p.x > e.hx ? 1 : -1;
  e.x = e.hx; e.y = e.hy + 45;
  if (!world.toldHead && e.state === 'ground') { world.toldHead = true; toast('Its head is down! Punch it before it rises.', 3); }
 },
 hit(e, amount) { // returns true to swallow the hit
  if (world.clash) return true;
  if (world.shieldUnlocked && e.hp - amount <= e.max * .25) { e.hp = e.max * .25; this.startClash(e); return true; }
  return false;
 },
 startClash(e) { const p = player; bolts = []; world.clash = { k: .5, q: 0, sel: 0, order: CLASH_Q.map((_, i) => i).sort(() => Math.random() - .5), wrong: 0, flash: 0, t: 0, won: 0, swap: Math.random() < .5 };
  e.state = 'clash'; e.hx = clamp(p.x + p.face * 280, 90, world.length - 90); e.hy = FLOOR - 60; e.face = p.x > e.hx ? 1 : -1; p.face = e.hx > p.x ? 1 : -1; p.action = null; p.vx = 0;
  tone(60, .8, 'sawtooth', .04); shake = 10; toast('BEAM CLASH! Answer correctly to push your beam forward.', 4); },
 takeover(dt) {
  const c = world.clash; if (!c) return false; const e = enemies[0], p = player; c.t += dt; c.flash = Math.max(0, c.flash - dt); pushTrail(e);
  for (const m of particles) { m.life -= dt; m.x += m.vx * dt; m.y += m.vy * dt; m.vy += 250 * dt; } particles = particles.filter(m => m.life > 0); shake = Math.max(c.won ? 0 : 2.5, shake - dt * 22);
  const camTarget = clamp((p.x + e.hx) / 2 - W / 2, 0, world.length - W); camera += (camTarget - camera) * Math.min(1, dt * 6);
  if (c.won) { c.won += dt; e.hx += e.face * -1 * 0 + (e.hx > p.x ? 1 : -1) * 260 * dt * Math.min(1, c.won); e.hy -= 220 * dt * Math.min(1, c.won); if (c.won > 2.6) { world.clash = null; e.hp = 0; e.dead = .01; world.cleared = true; } return true; }
  c.k = Math.max(0, c.k - .018 * dt);
  const pick = n => { const qi = c.order[c.q % c.order.length], q = CLASH_Q[qi], right = c.swap ? 1 - n : n; if (right === 0) { c.k = Math.min(1, c.k + .16); c.q++; c.swap = Math.random() < .5; c.flash = .35; shake = 9; tone(700, .15, 'square', .03); rumble(.9, 220); burst(this.mid(c, e).x, this.mid(c, e).y, '#9fe8ff', 30);
    if (c.k >= 1) { c.won = .01; tone(1000, .6, 'triangle', .04); burst(e.hx, e.hy, '#ffffff', 60); shake = 14; toast('The dragon is blasted out of the genome! Wounded, it flees… this isn’t over.', 5); run.score += 1000; } }
   else { c.k = Math.max(0, c.k - .1); run.retries++; tone(110, .2, 'sawtooth', .03); toast('Not quite: ' + q[1].toLowerCase() + '. The dragon pushes back!', 3); c.q++; c.swap = Math.random() < .5; } };
  if (taps.has('ArrowLeft') || taps.has('KeyA')) c.sel = 0; if (taps.has('ArrowRight') || taps.has('KeyD')) c.sel = 1;
  if (taps.has('KeyZ') || taps.has('Space') || taps.has('KeyX') || taps.has('KeyE') || taps.has('ArrowUp')) pick(c.sel);
  if (world.bossTap) { const t = world.bossTap; world.bossTap = null; if (t.y > 60 && t.y < 120) pick(t.x < W / 2 ? 0 : 1); }
  if (c.k <= 0) { c.k = .5; run.retries++; world.rewind = 1.2; toast('◀◀ The dragon’s beam reached you! Back to the middle. Read each question carefully.', 4); }
  return true;
 },
 mid(c, e) { const p = player, x0 = p.x + p.face * 40, y0 = p.y - 48, x1 = e.hx - e.face * 30, y1 = e.hy; return { x: x0 + (x1 - x0) * c.k, y: y0 + (y1 - y0) * c.k }; },
 draw() {
  const e = enemies[0]; if (!e || !e.dragon) return; if (e.hp <= 0 && e.dead <= 0) return;
  const pts = dragonTrail(e); drawHelixDragon(pts, clock, DRAGON_PAL.virus, 1, { flash: e.hurt > 0 ? .7 : 0, glitch: true, open: e.state === 'breath' || e.state === 'clash' ? 1 : undefined });
  if (e.state === 'windup' || e.state === 'breathMove') text('!', e.hx - camera, e.hy - 60, 22, '#ffdb8a', 'center');
  if (e.state === 'windup') { ctx.strokeStyle = '#ff5d7888'; ctx.setLineDash([6, 5]); ctx.beginPath(); ctx.moveTo(e.tx - camera, FLOOR); ctx.lineTo(e.tx - camera, FLOOR - 40); ctx.stroke(); ctx.setLineDash([]); }
  if (world.shieldActive && !world.shieldUnlocked) { ctx.strokeStyle = '#75e7ff'; ctx.lineWidth = 3; ctx.globalAlpha = .6 + .3 * Math.sin(clock * 8); ctx.beginPath(); ctx.arc(e.hx - camera, e.hy, 56, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; }
 },
 front() {
  const c = world.clash; if (!c) return; const e = enemies[0], p = player, m = this.mid(c, e), x0 = p.x + p.face * 40 - camera, y0 = p.y - 48, x1 = e.hx - e.face * 30 - camera, y1 = e.hy, mx = m.x - camera;
  if (!c.won) {
   const beam = (xa, ya, xb, yb, col, core) => { for (const [w, a] of [[22, .25], [12, .6], [5, 1]]) { ctx.strokeStyle = a === 1 ? core : col; ctx.globalAlpha = a; ctx.lineWidth = w + Math.sin(clock * 40) * 2; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(xa, ya); ctx.lineTo(xb, yb); ctx.stroke(); } ctx.globalAlpha = 1; ctx.lineCap = 'butt'; };
   beam(x0, y0, mx, m.y, '#48cde8', '#e1ffff'); beam(x1, y1, mx, m.y, '#ff4fd8', '#fff0fb');
   ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(mx, m.y, 2, mx, m.y, 46 + Math.sin(clock * 30) * 6); g.addColorStop(0, '#ffffff'); g.addColorStop(.3, '#c4a8ff'); g.addColorStop(1, '#c4a8ff00'); ctx.fillStyle = g; ctx.fillRect(mx - 60, m.y - 60, 120, 120); ctx.restore();
   for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28, r = 20 + Math.random() * 40; ctx.strokeStyle = Math.random() < .5 ? '#9fe8ff' : '#ff9ad8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(mx, m.y); ctx.lineTo(mx + Math.cos(a) * r, m.y + Math.sin(a) * r); ctx.stroke(); }
   // the anime impact frame on a correct answer
   if (c.flash > 0) { const k = c.flash / .35, inv = Math.floor(c.flash * 20) % 2; ctx.fillStyle = inv ? 'rgba(0,0,0,' + .7 * k + ')' : 'rgba(255,255,255,' + .6 * k + ')'; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.translate(mx, m.y); for (let i = 0; i < 40; i++) { const a = i / 40 * 6.28; ctx.fillStyle = inv ? '#fff' : '#000'; ctx.globalAlpha = k; ctx.beginPath(); ctx.moveTo(Math.cos(a - .02) * 40, Math.sin(a - .02) * 40); ctx.lineTo(Math.cos(a) * 700, Math.sin(a) * 700); ctx.lineTo(Math.cos(a + .02) * 40, Math.sin(a + .02) * 40); ctx.fill(); } ctx.restore(); ctx.globalAlpha = 1; }
   // the power meter and the question
   rect('#06101ef0', 40, 24, 560, 104); rect('#be86ff', 40, 24, 560, 3);
   rect('#2a1440', 60, 40, 520, 10); rect('#48cde8', 60, 40, 520 * c.k, 10); rect('#ff4fd8', 60 + 520 * c.k, 40, 520 * (1 - c.k), 10); rect('#ffffff', 58 + 520 * c.k, 36, 4, 18); text('YOU', 60, 64, 8, '#9fe8ff'); text('DRAGON', 580, 64, 8, '#ff9ad8', 'right');
   const q = CLASH_Q[c.order[c.q % c.order.length]], opts = c.swap ? [q[2], q[1]] : [q[1], q[2]];
   text(q[0], 320, 70, 11, '#ffffff', 'center');
   opts.forEach((o, i) => { const x = i ? 330 : 50, on = c.sel === i; rect(on ? '#be86ff' : '#1a2440', x, 82, 260, 32); rect(on ? '#fff0ff' : '#3a4a70', x, 82, 260, 2); text((i ? '→ ' : '← ') + o, x + 130, 103, 10, on ? '#1a0a2a' : '#e8f6ff', 'center'); });
  }
  if (world.rewind > 0) { world.rewind -= 1 / 60; text('◀◀', W / 2, H / 2, 22, '#ffffff', 'center'); }
 }
};

/* ======================= CRISPR: the finale ======================= */
const PAIR_RNA = { A: 'U', T: 'A', G: 'C', C: 'G' };
const GUIDE_TARGET = 'TACCGGAT', EDIT_NEW = 'ACGTTGCA';
BOSSES.crispr = {
 name: 'VIRAL DNA DRAGON', noBar: true,
 lines: () => [['crispr', 'This virus has had control long enough. The dragon’s heart is a stretch of its own DNA, and Cas9 can cut it.'], ['crispr', 'I need a guide RNA that pairs with the heart’s DNA. Remember: in RNA, U pairs with A.']],
 setup() {
  world.terminal.x = -999; world.terminal.done = true; world.dragonCut = 0; bossPointer();
  const e = makeDragon(760); e.ally = false; e.hp = e.max = 999; world.fin = { phase: 'intro', t: 0, d: e, killed: 0, spawned: 0, spawnT: 0, typed: '', sel: 0, wrong: 0 }; world.finDragon = e;
 },
 wheelOn() { return touchUI.on || (typeof PADUI !== 'undefined' && PADUI.on); },
 // the dragon is not in the enemy list: it flies on its own path
 fly(e, dt, mode) {
  pushTrail(e); e.clock += dt; const p = player;
  if (mode === 'circle') { const tx = camera + 380 + Math.cos(e.clock * .7) * 170, ty = FLOOR - 180 + Math.sin(e.clock * 1.4) * 50; e.hx += (tx - e.hx) * Math.min(1, dt * 1.6); e.hy += (ty - e.hy) * Math.min(1, dt * 1.6); }
  if (mode === 'hold') { const tx = camera + 300, ty = FLOOR - 170 + Math.sin(e.clock * 2) * 10; e.hx += (tx - e.hx) * Math.min(1, dt * 2); e.hy += (ty - e.hy) * Math.min(1, dt * 2); }
  if (mode === 'sweep') { e.sw = (e.sw || 0) + dt; const k = (e.sw % 4.2) / 4.2, dir = Math.floor(e.sw / 4.2) % 2 ? -1 : 1; const x = dir > 0 ? -150 + k * (world.length + 300) : world.length + 150 - k * (world.length + 300); e.hx = x; e.hy = k > .15 && k < .85 ? FLOOR - 40 + Math.sin(k * 20) * 10 : FLOOR - 200;
   for (const v of enemies) if (v.hp > 0 && v.drop === 0 && Math.abs(v.x - e.hx) < 50 && e.hy > FLOOR - 90) { v.hp = 1; damageEnemy(v, 9, 40); burst(v.x, v.y - 30, '#6bf4dc', 16); } }
  e.face = (e.trail.length > 2 ? e.hx - e.trail[e.trail.length - 3][0] : 0) >= 0 ? 1 : -1;
 },
 takeover(dt) {
  const f = world.fin; if (!f) return false; f.t += dt; const e = f.d;
  for (const m of particles) { m.life -= dt; m.x += m.vx * dt; m.y += m.vy * dt; m.vy += 250 * dt; } particles = particles.filter(m => m.life > 0); shake = Math.max(0, shake - dt * 22);
  if (f.phase === 'intro') { this.fly(e, dt, 'circle'); if (f.t > 1.4) this.go('type1'); return true; }
  if (f.phase === 'type1' || f.phase === 'type2') { this.fly(e, dt, 'hold'); this.typing(f); return true; }
  if (f.phase === 'cut') { this.fly(e, dt, 'hold'); world.dragonCut = Math.min(44, f.t > 1.1 ? (f.t - 1.1) * 60 : 0); if (f.t > 1.1 && !f.boom) { f.boom = 1; shake = 12; tone(1200, .3, 'square', .04); burst(this.heart(e).x + camera, this.heart(e).y, '#ffffff', 50); } if (f.t > 3) this.go('regen'); return true; }
  if (f.phase === 'regen') { this.fly(e, dt, 'hold'); world.dragonCut = Math.max(0, 44 - f.t * 18); if (f.t > .3 && !f.told) { f.told = 1; tone(80, .8, 'sawtooth', .04); toast('It’s repairing itself! The cell’s own repair enzymes patched the cut, and a mutation changed the heart’s code. The guide no longer matches!', 6); } if (f.t > 4.2) this.go('auth'); return true; }
  if (f.phase === 'auth') { this.fly(e, dt, 'hold'); if (!f.asked) { f.asked = 1; askQuestion(3, () => { closeQuestion(); this.go('suit'); }); } return true; }
  if (f.phase === 'suit') { this.fly(e, dt, 'hold'); if (f.t > .2 && !f.told2) { f.told2 = 1; tone(440, .5, 'triangle', .04); toast('BATTALIZER: PRIME EDITING EXOSUIT! Cas9 nickase + reverse transcriptase + a pegRNA: it rewrites DNA letters without a double cut.', 6); } if (f.t > 3.4) this.go('type2'); return true; }
  if (f.phase === 'turn') { this.fly(e, dt, 'hold'); if (f.t > .8 && !f.flip) { f.flip = 1; e.ally = true; shake = 10; tone(660, .6, 'triangle', .04); burst(e.hx, e.hy, '#6bf4dc', 60); toast('Its target gene now points at the virus! The dragon fights for the cell!', 5); } if (f.t > 3) this.go('battle'); return true; }
  if (f.phase === 'battle') { this.fly(e, dt, 'sweep'); f.spawnT -= dt;
   if (f.spawned < 16 && f.spawnT <= 0 && enemies.filter(v => v.hp > 0).length < 5) { f.spawnT = 1.2; f.spawned++; const v = makeEnemy(clamp(player.x + (Math.random() < .5 ? -1 : 1) * (180 + Math.random() * 120), 60, world.length - 60), Math.floor(Math.random() * 3)); v.drop = -260; v.fin = true; enemies.push(v); }
   for (const v of enemies) if (v.fin && v.hp <= 0 && !v.counted) { v.counted = true; f.killed++; }
   if (f.killed >= 16 && !world.cleared) { world.cleared = true; toast('The virions are gone. The cell is free!', 5); run.score += 1500; }
   return false; }
  return false;
 },
 go(ph) { const f = world.fin; f.phase = ph; f.t = 0; f.typed = ''; f.wrong = 0; if (ph === 'type1') toast('Build the guide RNA: type the letters that pair with the heart DNA.', 4); if (ph === 'type2') toast('Write the edit: type the pegRNA template that pairs with the NEW DNA.', 4); },
 strand() { const f = world.fin; return f.phase === 'type1' ? GUIDE_TARGET : EDIT_NEW; },
 enter(L) {
  const f = world.fin, want = PAIR_RNA[this.strand()[f.typed.length]];
  if (L === want) { f.typed += L; tone(520 + f.typed.length * 50, .07, 'triangle'); f.bad = 0;
   if (f.typed.length === this.strand().length) { if (f.phase === 'type1') { this.go('cut'); toast('Guide locked on! Cas9 cuts the heart DNA.', 3); } else { this.go('turn'); toast('Edit written: the new DNA letters are copied in and the old ones are flushed out.', 4); } } }
  else { f.wrong++; f.bad = .4; run.retries++; tone(110, .18, 'sawtooth', .03); const b = this.strand()[f.typed.length];
   toast(L === 'T' ? 'RNA has no T. It uses U (uracil) instead.' : f.wrong >= 2 ? b + ' pairs with ' + want + '.' : 'Not ' + L + '. Which RNA letter pairs with ' + b + '? (A–U, T–A, G–C, C–G)', 3); }
 },
 typing(f) {
  f.bad = Math.max(0, (f.bad || 0) - 1 / 60); const L = 'AUGC';
  if (this.wheelOn()) {
   if (taps.has('ArrowLeft')) f.sel = (f.sel + 3) % 4; if (taps.has('ArrowRight')) f.sel = (f.sel + 1) % 4; if (taps.has('ArrowUp')) f.sel = 0; if (taps.has('ArrowDown')) f.sel = 2;
   if (taps.has('KeyZ') || taps.has('Space') || taps.has('KeyE')) this.enter(L[f.sel]);
   if (world.bossTap) { const t = world.bossTap; world.bossTap = null; for (let i = 0; i < 4; i++) { const [x, y] = this.wheelPos(i); if (Math.hypot(t.x - x, t.y - y) < 30) { f.sel = i; this.enter(L[i]); } } }
  }
 },
 wheelPos(i) { const a = -Math.PI / 2 + i * Math.PI / 2; return [320 + Math.cos(a) * 60, 276 + Math.sin(a) * 40]; },
 heart(e) { const pts = dragonTrail(e); const p = pts[Math.floor(pts.length * .42)]; return { x: p[0], y: p[1] }; },
 draw() {
  const f = world.fin; if (!f) return; const e = f.d, ally = e.ally;
  drawHelixDragon(dragonTrail(e), clock, ally ? DRAGON_PAL.cell : DRAGON_PAL.virus, 1, { glitch: !ally, heart: f.phase === 'type1' || f.phase === 'cut' ? '#ff2266' : f.phase === 'regen' ? '#ffd36b' : null, cut: world.dragonCut });
  if (f.phase === 'cut' && f.t < 1.2) { const h = this.heart(e), k = clamp(f.t / 1.1, 0, 1), sx = player.x - camera + (h.x - (player.x - camera)) * k, sy = player.y - 60 + (h.y - (player.y - 60)) * k; dgEll(ctx, sx, sy, 22, 16, 0, '#0f6f69ee', '#6bf4dc', 2.5); dgLine(ctx, [[sx - 14, sy], [sx + 14, sy]], '#a86cff', 3); text('Cas9', sx, sy - 22, 8, '#9ffcef', 'center'); }
  if (f.phase === 'regen') { const h = this.heart(e); for (let i = 0; i < 8; i++) text('ATGC'[(i + Math.floor(clock * 12)) % 4], h.x + Math.sin(clock * 6 + i) * 30, h.y + Math.cos(clock * 5 + i * 2) * 24, 9, '#ffd36b', 'center'); text('REPAIRING…', h.x, h.y - 46, 10, '#ffd36b', 'center'); }
 },
 mechOn() { return ranger && ranger.id === 'crispr' && this.suit() ? (world.fin.phase === 'suit' ? clamp(world.fin.t / .6, 0, 1) : 1) : 0; },
 suit() { const f = world.fin; return f && !['intro', 'type1', 'cut', 'regen', 'auth'].includes(f.phase); },
 front() {
  const f = world.fin; if (!f) return; const p = player, px = p.x - camera;
  if (this.suit()) { // the exosuit: the mech is a sprite (engine.js drawMech); here only the golden aura and caption while it assembles
   const k = f.phase === 'suit' ? clamp(f.t / 2, 0, 1) : 1;
   if (f.phase === 'suit') { ctx.save(); ctx.globalAlpha = 1 - k * .7; const g = ctx.createRadialGradient(px, p.y - 60, 10, px, p.y - 60, 110); g.addColorStop(0, '#ffd36b88'); g.addColorStop(1, '#ffd36b00'); ctx.fillStyle = g; ctx.fillRect(px - 110, p.y - 170, 220, 200); ctx.restore();
    for (let i = 0; i < 3; i++) particles.push({ x: px + camera + (Math.random() - .5) * 90, y: p.y - Math.random() * 140, vx: 0, vy: -60, life: .5, max: .5, color: '#ffd36b' }); text('PRIME EDITING EXOSUIT', px, p.y - 150, 11, '#ffd36b', 'center'); }
  }
  if (f.phase === 'type1' || f.phase === 'type2') this.drawTyping(f);
 },
 drawTyping(f) {
  const s = this.strand(), n = s.length, bw = 34, x0 = 320 - n * bw / 2, shake2 = f.bad > 0 ? Math.sin(clock * 80) * 3 : 0;
  const Y = 34; ctx.save(); ctx.translate(0, Y); rect('#06101ef0', 24, 18, 592, f.phase === 'type1' ? 162 : 182); rect(f.phase === 'type1' ? '#6bf4dc' : '#ffd36b', 24, 18, 592, 3);
  if (f.phase === 'type1') { text('TARGET THE DRAGON’S HEART', 320, 38, 11, '#6bf4dc', 'center'); text('Heart DNA', x0 - 10, 70, 9, '#ff9ad8', 'right'); }
  else { text('PRIME EDIT: REWRITE THE TARGET GENE', 320, 38, 11, '#ffd36b', 'center'); text('Old DNA', x0 - 10, 64, 8, '#a9c7d8', 'right'); dgBases(ctx, 'TGCATCGA', x0 + 4, 54, bw - 8, 16, 8); dgLine(ctx, [[x0, 62], [x0 + n * bw - 4, 62]], '#ff5d78', 2); text('NEW DNA', x0 - 10, 88, 9, '#ffd36b', 'right'); }
  const yT = f.phase === 'type1' ? 56 : 78; dgBases(ctx, s, x0 + 4, yT, bw - 8, 26, 8);
  const yG = yT + 40; text(f.phase === 'type1' ? 'Guide RNA' : 'pegRNA', x0 - 10, yG + 14, 9, '#c9b0ff', 'right');
  for (let i = 0; i < n; i++) { const x = x0 + 4 + i * bw + (i === f.typed.length ? shake2 : 0), L = f.typed[i]; if (L) dgBases(ctx, L, x, yG, bw - 8, 26, 0); else { dgRect(ctx, x, yG, bw - 8, 26, 3, '#102236', i === f.typed.length ? (f.bad > 0 ? '#ff5d78' : '#ffd36b') : '#3a4a70', 1.5, [4, 3]); } if (i === f.typed.length) text('▲', x + (bw - 8) / 2, yG + 40, 9, '#ffd36b', 'center'); }
  const help = f.phase === 'type1' ? 'Pair rule for RNA: A–U, T–A, G–C, C–G.  Cas9 cuts where the guide matches.' : 'The pegRNA carries a template that pairs with the new DNA, the way a guide pairs with its target.';
  text(help, 320, yG + 58, 8, '#cfe4f0', 'center');
  if (!this.wheelOn()) text('Type the letters on your keyboard: A  U  G  C', 320, yG + 72, 8, '#a9c7d8', 'center');
  else if (typeof PADUI !== 'undefined' && PADUI.on) text('D-pad: pick a letter on the wheel · A: enter it', 320, yG + 72, 8, '#a9c7d8', 'center');
  ctx.restore();
  if (this.wheelOn()) { const L = 'AUGC'; for (let i = 0; i < 4; i++) { const [x, y] = this.wheelPos(i), on = f.sel === i; dgCirc(ctx, x, y, 26, on ? '#ffd36b' : BASE_COL[L[i]], '#06101e', 3); text(L[i], x, y + 6, 18, on ? '#1a1000' : '#ffffff', 'center'); } text(typeof PADUI !== 'undefined' && PADUI.on ? 'A' : 'TAP', 320, 280, 8, '#a9c7d8', 'center'); }
 }
};
/* keyboard typing for the finale (captured before the game's own key handling, so C doesn't dodge) */
if (typeof addEventListener === 'function') addEventListener('keydown', ev => {
 const f = world && world.fin; if (mode !== 'play' || !f || !(f.phase === 'type1' || f.phase === 'type2') || ev.repeat) return;
 const m = /^Key([AUGCT])$/.exec(ev.code || ''); if (!m) return; ev.preventDefault(); if (ev.stopImmediatePropagation) ev.stopImmediatePropagation(); BOSSES.crispr.enter(m[1]);
}, true);
