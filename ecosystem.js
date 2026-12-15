'use strict';
// Living Ecosystem: bounded, persistent ecology on top of existing utility AI.
(() => {
  const LIMIT=140, PERSONAL=14, INTERVAL=2;
  const clampN=(v,a,b)=>Math.max(a,Math.min(b,v));
  const num=(v,d=0)=>Number.isFinite(v)?v:d;
  const clean=v=>String(v??'').replace(/[<>]/g,'').slice(0,160);
  const d=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  const normal=f=>f&&!f.isBoss&&!f.isKeeper;
  const enabled=()=>world.everyday?.enabled!==false;
  const name=f=>clean(f.name||f.p?.vi||'Cá')+' (#'+f.uid+')';
  const clock=()=>({day:world.dayCount,time:Math.floor(world.dayFloat*1440)%1440,at:Math.floor(world.timeSec)});
  function state(){return world.ecosystem||(world.ecosystem={journal:[],lines:{},communities:{}});}
  const fieldGoals=[
    {id:'hatch', icon:'🐣', title:'Mầm sống', hint:'Để một cá con nở trong bể.'},
    {id:'bond', icon:'🤝', title:'Bạn khác loài', hint:'Nuôi các loài tương thích và để chúng hình thành mối quan hệ.'},
    {id:'community', icon:'🪸', title:'Cùng chung mái', hint:'Để ít nhất 3 cá thuộc 2 loài cùng định cư tại một nơi.'},
    {id:'generation', icon:'🧬', title:'Ba thế hệ', hint:'Gây giống để một dòng cá đạt F3.'},
  ];
  const fieldIds=new Set(fieldGoals.map(g=>g.id));
  const journalIds={birth:'hatch',bond:'bond',community:'community'};
  function fieldEligible(){return !world.live?.active&&!window.FishEconomy?.isVisiting?.();}
  function pin(s,id,e){
    if(!fieldEligible())return;
    const observations=s.fieldNotes||(s.fieldNotes={});
    if(!Object.hasOwn(observations,id))observations[id]={day:e.day,text:clean(e.text)};
  }
  function fieldBackfill(s){
    for(const e of s.journal){
      if(Object.hasOwn(journalIds,e.kind))pin(s,journalIds[e.kind],e);
      if(e.kind==='birth'&&/ · F(?:[3-9]|[1-9]\d+) · dòng #/.test(e.text))pin(s,'generation',e);
    }
    if(!s.fieldNotes?.generation){
      const line=Object.values(s.lines).find(v=>v.max>=3);
      if(line)pin(s,'generation',{day:null,text:line.label+' · F'+line.max+' (ghi nhận từ save cũ).'});
    }
    return s.fieldNotes||{};
  }
  function fieldCard(s){
    const notes=fieldBackfill(s);
    const count=fieldGoals.filter(g=>Object.hasOwn(notes,g.id)).length;
    return `<section class="field-card"><div class="field-hero"><h3>Sổ khám phá</h3><p>${count}/${fieldGoals.length} dấu mốc · Không hết hạn</p></div><ul>${fieldGoals.map(g=>{
      const e=notes[g.id];
      return `<li><strong>${g.icon} ${g.title}</strong><small>${e?`✓ ${e.day===null?'':'Ngày '+e.day+' · '}${esc(e.text)}`:g.hint}</small></li>`;
    }).join('')}</ul></section>`;
  }
  function mind(f){return f.ecoMind||(f.ecoMind={bonds:{},memories:[],history:[],home:null,bad:0,sleep:false,restDebt:0});}
  function record(kind,msg,fish=[],global=true){const e={...clock(),kind,text:clean(msg)};if(global){const s=state(),j=s.journal;if(Object.hasOwn(journalIds,kind)){if(!s.fieldNotes&&j.length)fieldBackfill(s);pin(s,journalIds[kind],e);}j.push(e);if(j.length>LIMIT)j.splice(0,j.length-LIMIT);}for(const f of fish.filter(normal)){const h=mind(f).history;h.push(e);if(h.length>PERSONAL)h.shift();}}
  const trait=(f,t)=>hasTrait(f,t);
  const safe=f=>normal(f)&&!f.onDryRock&&!f.postSpawn&&!f.isFrenzy&&f.hp/f.maxHp>.6&&f.hunger>58&&!f.memory?.alarm;
  const peaceful=f=>!hunter(f)&&!trait(f,'finNip');
  // Specific compatible roles only: predators never become harmless through proximity.
  function role(a,b){if(a.id===b.id||!peaceful(a)||!peaceful(b))return null;
    if(trait(a,'doctorFish')!==trait(b,'doctorFish'))return 'doctor';
    if((trait(a,'shrimpCleaner')||trait(a,'sandSifter'))!== (trait(b,'shrimpCleaner')||trait(b,'sandSifter')))return 'cleaner';
    if((a.p.group==='fighter'&&b.p.group==='prey')||(b.p.group==='fighter'&&a.p.group==='prey'))return 'guard';
    if(speciesProfile(a).school&&speciesProfile(b).school)return 'school';
    return null;
  }
  const roleLabel={doctor:'Cộng sinh bác sĩ',cleaner:'Bạn dọn đáy',guard:'Bảo hộ',school:'Đàn hỗn hợp'};
  function trimBonds(f,ids){const o=mind(f).bonds;for(const k of Object.keys(o))if(!ids.has(+k)||o[k].score<=0)delete o[k];for(const k of Object.keys(o).sort((a,b)=>o[b].score-o[a].score).slice(6))delete o[k];}
  function bond(a,b,r,amount){const x=mind(a).bonds,y=mind(b).bonds;const old=Math.min(x[b.uid]?.score||0,y[a.uid]?.score||0),v=clampN(old+amount,0,100);x[b.uid]={role:r,score:v};y[a.uid]={role:r,score:v};for(const o of [x,y])for(const k of Object.keys(o).sort((a,b)=>o[b].score-o[a].score).slice(6))delete o[k];if(old<48&&v>=48)record('bond',`${name(a)} và ${name(b)} hình thành quan hệ ${roleLabel[r].toLowerCase()}.`,[a,b]);}
  function heal(a,b){window.EcoDynamics?.heal(a,b);if(!enabled()||!normal(a)||!normal(b)||a===b)return;const r=role(a,b);if(r==='doctor')bond(a,b,r,16);}
  function hurt(v,a){window.EcoDynamics?.hurt(v,a);if(!normal(v)||!normal(a))return;const m=mind(v),other=mind(a);delete m.bonds[a.uid];delete other.bonds[v.uid];}
  // Long-term danger locations extend the existing short memory, with a small per-tier budget.
  function remember(f,kind,x,y,amount){if(!enabled()||!normal(f)||kind!=='danger'||speciesProfile(f).tier<3)return;const m=mind(f),now=world.timeSec;let q=m.memories.find(q=>q.map===world.bgId&&d(q,{x,y})<145);if(q&&now-q.last<5)return;if(!q){q={x,y,map:world.bgId,weight:0,last:now};m.memories.push(q);}const old=q.weight;q.weight=clampN(q.weight+Math.max(.4,amount*.65),0,4);q.last=now;m.memories.sort((a,b)=>b.last-a.last);m.memories.length=Math.min(m.memories.length,speciesProfile(f).tier);if(old<2&&q.weight>=2)record('memory',`${name(f)} ghi nhớ vùng nguy hiểm.`,[f]);}
  function risk(f,x,y){if(!enabled())return 0;return (f.ecoMind?.memories||[]).reduce((v,q)=>v+(q.map===world.bgId?Math.max(0,1-d(q,{x,y})/240)*q.weight*Math.max(0,1-(world.timeSec-q.last)/900):0),0);}
  function point(f,x,y){const r=fishRadius(f),q=nearestFree(x,y,r);return q&&!blocked(q.x,q.y,r)?q:null;}
  function habitats(f){const floor=world.h-SAND_H-18,zone=f.p.zone,style=speciesProfile(f).style;let out=[];const add=(key,x,y,label)=>{const p=point(f,x,y);if(p)out.push({...p,key,label,map:world.bgId});};
    const wantsCave=!window.EcoDynamics?.has(f,'open')&&(['territory','cave','caveNip','sonar','night'].includes(style)||(f.p.group==='fighter'&&zone!=='surface'));
    for(const k of world.kelps.filter(k=>k.hp>30&&(zone==='surface'?k.surface:!k.surface)).sort((a,b)=>Math.abs(a.x-f.x)-Math.abs(b.x-f.x)).filter((k,i)=>i<6||mind(f).home?.key==='reef:'+Math.round(k.x/100)))add('reef:'+Math.round(k.x/100),k.x,zone==='bottom'||isCrawler(f)?floor-16:k.y-kelpHeight(k)*.48,'Rạn '+Math.round(k.x/100));
    if(zone!=='surface'&&!isCrawler(f)&&wantsCave)for(const [i,c] of world.caves.entries())if(fishRadius(f)<=c.maxRadius&&(c.ownerUid==null||c.ownerUid===f.uid))add('cave:'+i,c.x,c.y,'Hang '+(i+1));
    for(let i=0;i<5;i++){const x=world.w*(.1+i*.2),y=zone==='surface'?WATER_TOP+110:zone==='bottom'||isCrawler(f)?floor-20:WATER_TOP+(floor-WATER_TOP)*.48;add('water:'+zone+':'+i,x,y,['Tây','Tây giữa','Trung tâm','Đông giữa','Đông'][i]);}
    if(['territory','cave','caveNip','sonar'].includes(style)&&world.caves[f.homeCaveIdx]){const c=world.caves[f.homeCaveIdx];add('cave:'+f.homeCaveIdx,c.x,c.y,'Hang '+(f.homeCaveIdx+1));}return out;
  }
  function quality(f,p){const e=sampleEnv(p.x,p.y);return e.o2*.85-risk(f,p.x,p.y)*22-(trait(f,'coldLover')?Math.max(0,e.temp-25)*10:0)-(e.nh3>50?(e.nh3-50)*.3:0);}
  function pickHome(f,candidates,counts,old){const style=speciesProfile(f).style;return candidates.filter(p=>!old||p.key!==old.key).sort((a,b)=>score(b)-score(a))[0]||null;function score(p){const reef=p.key.startsWith('reef'),cave=p.key.startsWith('cave');return quality(f,p)-d(f,p)*.045-Math.max(0,(counts[p.key]||0)-5)*12+(reef&&['kelp','shrimp','algae','doctor'].includes(style)?28:0)+(cave&&['territory','cave','caveNip','sonar'].includes(style)?65:0);}}
  function schedule(f){const style=speciesProfile(f).style;const night=window.EcoDynamics?.nightActive(f)??(trait(f,'nocturnal')||trait(f,'blindSonar')||style==='night');const offset=((f.uid%7)-3)*.22;return {night,start:(night?9:22)+offset,end:(night?15:4.5)+offset};}
  function resting(f){const h=world.dayFloat*24,s=schedule(f);return s.start<s.end?h>=s.start&&h<s.end:h>=s.start||h<s.end;}
  let next=0,last=-1,map=null;
  function scan(){if(!enabled()||window.isRaidEvent?.())return;const now=world.timeSec;if(now<last||map!==world.bgId){next=0;map=world.bgId;}last=now;if(now<next)return;next=now+INTERVAL;
    const fs=world.fishes.filter(normal),ids=new Set(fs.map(f=>f.uid)),counts={};
    for(const f of fs){const m=mind(f);trimBonds(f,ids);m.memories=m.memories.filter(q=>now-q.last<900);if(m.home?.map===world.bgId)counts[m.home.key]=(counts[m.home.key]||0)+1;}
    for(const f of fs){const m=mind(f),p=speciesProfile(f);if(p.tier>=2){const old=m.home;
      let caveOwnedByOther=false,caveInvalidForSpecies=false;
      if(old?.key?.startsWith('cave:')){const cIdx=Number(old.key.split(':')[1]);const cv=world.caves[cIdx];if(!cv||(cv.ownerUid!=null&&cv.ownerUid!==f.uid))caveOwnedByOther=true;if(!['territory','cave','caveNip','sonar','night'].includes(p.style)&&f.p.group!=='fighter')caveInvalidForSpecies=true;}
      const valid=old&&old.map===world.bgId&&!blocked(old.x,old.y,fishRadius(f))&&!caveOwnedByOther&&!caveInvalidForSpecies;const poor=valid&&(quality(f,old)<18||risk(f,old.x,old.y)>2.6);m.bad=poor?m.bad+INTERVAL:0;if(!valid||m.bad>=12){const cs=habitats(f),q=pickHome(f,cs,counts,valid?old:null);if(q&&(!valid||quality(f,q)>quality(f,old)+10)){if(valid)counts[old.key]=Math.max(0,(counts[old.key]||1)-1);m.home=q;counts[q.key]=(counts[q.key]||0)+1;m.bad=0;if(old&&old.map===world.bgId&&old.key!==q.key)record('migration',`${name(f)} rời ${old.label} đến ${q.label}.`,[f]);}else if(!valid)m.home=null;}}
      if(!safe(f)||p.tier<2)continue;for(const o of fs){if(o.uid<=f.uid||!safe(o)||speciesProfile(o).tier<2||d(f,o)>180)continue;const r=role(f,o);if(r&&lineClear(f.x,f.y,o.x,o.y,0))bond(f,o,r,r==='doctor'?2:5);}}
    for(const f of fs){const m=mind(f);trimBonds(f,ids);for(const [uid,b] of Object.entries(m.bonds)){const o=fs.find(o=>o.uid===+uid);if(o&&d(f,o)>650)b.score=Math.max(0,b.score-.3);}}
    // A community requires actual residents near the same physical home for several scans.
    const groups={};for(const f of fs){const h=mind(f).home;if(h&&h.map===world.bgId&&d(f,h)<260&&peaceful(f)){(groups[h.key]||(groups[h.key]=[])).push(f);}}
    const s=state();for(const [key,group] of Object.entries(groups)){const k=world.bgId+':'+key;if(group.length<3||new Set(group.map(f=>f.id)).size<2)continue;const c=s.communities[k]||(s.communities[k]={seen:0,formed:false});c.seen++;if(c.seen>=3&&!c.formed){c.formed=true;record('community',`${group.length} cư dân thuộc ${new Set(group.map(f=>f.id)).size} loài lập cộng đồng ở ${mind(group[0]).home.label}.`,group.slice(0,6));}}
    for(const [k,c] of Object.entries(s.communities)){if(!k.startsWith(world.bgId+':')||!groups[k.slice(world.bgId.length+1)]||groups[k.slice(world.bgId.length+1)].length<3||new Set(groups[k.slice(world.bgId.length+1)].map(f=>f.id)).size<2)c.seen=0;}for(const k of Object.keys(s.communities).slice(0,Math.max(0,Object.keys(s.communities).length-100)))delete s.communities[k];
    const live=new Map();for(const f of fs){const a=live.get(f.lineage)||{count:0,max:0,label:f.p.vi};a.count++;a.max=Math.max(a.max,f.generation);live.set(f.lineage,a);}for(const e of world.eggs){const k=e.parent.lineage,a=live.get(k)||{count:0,max:0,label:SPECIES[e.id]?.profile?.vi||'Cá'};a.count++;live.set(k,a);}
    for(const [k,a] of live){const old=s.lines[k];if(old?.gone)record('lineage',`Dòng #${k} (${a.label}) xuất hiện trở lại.`);s.lines[k]={max:Math.max(old?.max||0,a.max),label:a.label,gone:false};}
    for(const [k,a] of Object.entries(s.lines))if(!a.gone&&!live.has(+k)){a.gone=true;record('lineage',`Dòng #${k} (${a.label}) không còn cá hoặc trứng trong bể.`);}
    const keys=Object.keys(s.lines);for(const k of keys.filter(k=>s.lines[k].gone).slice(0,Math.max(0,keys.length-250)))delete s.lines[k];
  }
  function choices(f,others,offer,ctx){if(!enabled()||!normal(f)||!safe(f)||ctx.threat||ctx.hungry||f.wounded||f.exhausted||f.ichTimer>0||f.venomTimer>0||window.isMajorDangerEvent?.()||window.isRaidEvent?.())return;const m=mind(f),p=speciesProfile(f),h=m.home;if(p.tier<2)return;
    if(resting(f)&&f.hunger>85&&!f.everyday?.foraging&&!isCrawler(f)&&!trait(f,'shrimpCleaner')&&!trait(f,'spawningFrenzy')&&h&&h.map===world.bgId&&risk(f,h.x,h.y)<2&&sampleEnv(h.x,h.y).o2>35&&!(f.motherUid&&world.timeSec<f.nurseryUntil)&&!world.eggs.some(e=>speciesEggCare(f)&&(e.parent.uid===f.uid||e.mate.uid===f.uid))){
      const q=point(f,h.x+((f.uid%7)-3)*26,h.y+((f.uid%3)-1)*20);
      if(q){
        const distQ=d(f,q);
        if(distQ<=48)m.atSleepSpot=true;
        else if(distQ>110)m.atSleepSpot=false;
        offer(m.atSleepSpot?'snooze':'home',76,q);
      }
      return;
    }
    m.atSleepSpot=false;
    if(peaceful(f)&&!isCrawler(f)){if(f.p.group==='fighter'){const ward=others.find(o=>m.bonds[o.uid]?.role==='guard'&&m.bonds[o.uid].score>=48&&o.memory?.alarm&&d(f,o)<300);const attacker=ward&&others.find(o=>o.uid===ward.memory.alarm.uid&&o.id!==f.id&&d(f,o)<260&&fishSize(o)<fishSize(f)*1.2);if(attacker){offer('bodyguard',106,attacker);return;}}const partner=others.filter(o=>safe(o)&&m.bonds[o.uid]?.score>=48&&role(f,o)&&d(f,o)<650).sort((a,b)=>m.bonds[b.uid].score-m.bonds[a.uid].score)[0];if(partner){const b=m.bonds[partner.uid],wasB=ctx.oldIntent==='buddy',minD=wasB?68:140;if(d(f,partner)>minD&&d(f,partner)<500&&(f.uid>partner.uid||trait(f,'shrimpCleaner'))&&b.role!=='doctor'){const q=point(f,partner.x-partner.facing*85,partner.y+((f.uid%3)-1)*30);if(q)offer('buddy',47+(wasB?6:0),q);}}}
    const nowSec=world.timeSec||0;
    const distH=h?d(f,h):0;
    const openSwimmer=['school','surface','hardy','sentinel','rival','stalk'].includes(p.style);
    const maxRoam=openSwimmer?1150:720;
    const stopDist=openSwimmer?240:170;
    if(m.ecoHomeBack&&(!h||distH<stopDist||h.map!==world.bgId)){m.ecoHomeBack=false;m.ecoHomeCd=nowSec+(openSwimmer?75:45);}
    const wantEcoHome=h&&h.map===world.bgId&&(m.ecoHomeBack?distH>=stopDist:(distH>maxRoam&&nowSec>=(m.ecoHomeCd||0)))&&risk(f,h.x,h.y)<2&&sampleEnv(h.x,h.y).o2>35&&f.hunger>72&&!isCrawler(f)&&!['salmon','cave','caveNip','sonar','territory','doctor','shore'].includes(p.style);
    if(wantEcoHome){m.ecoHomeBack=true;offer('home',openSwimmer?26:33,h);}
  }
  // Record only actual sleep onset after movement has selected a safe rest mode.
  function activity(f,mode,target){if(!normal(f)||!enabled())return;const m=mind(f),sleep=mode==='snooze'&&resting(f)&&m.home&&target&&d(f,target)<65&&d(m.home,target)<85;if(sleep&&!m.sleep){m.sleep=true;m.sleepAt=world.timeSec;if(m.lastSleepDay!==world.dayCount){m.lastSleepDay=world.dayCount;record('sleep',`${name(f)} nghỉ tại ${m.home.label}.`,[f],false);}}else if(!sleep&&m.sleep){m.sleep=false;if(world.timeSec-m.sleepAt>=3)record('sleep',`${name(f)} thức dậy.`,[f],false);}}
  function inherited(parent,mate){const gene=k=>clampN((num(parent?.genes?.[k],1)+num(mate?.genes?.[k],1))/2+(Math.random()-.5)*((parent?.genes?.[k]!=null||mate?.genes?.[k]!=null) ? .10 : .16),.8,1.2);return {oxygenGene:gene('oxygenGene'),pollutionGene:gene('pollutionGene')};}
  const tolerance=(f,k)=>clampN(num(f.genes?.[k],1),.8,1.2);
  function cost(f){return 1+((tolerance(f,'oxygenGene')-1)+(tolerance(f,'pollutionGene')-1))*.25;}
  function hatch(f){if(!normal(f))return;const s=state(),k=f.lineage,old=s.lines[k],g=f.generation;const milestone=!old||g>old.max;const text=`${name(f)} nở · F${g} · dòng #${k}${[...f.genes.mutations,...(window.EcoDynamics?.labels(f)||[])].length?' · '+[...f.genes.mutations,...(window.EcoDynamics?.labels(f)||[])].join(', '):''}.`;record('birth',text,[f],milestone||f.genes.mutations.length>0||!!window.EcoDynamics?.labels(f).length);if(g>=3)pin(s,'generation',{...clock(),text});s.lines[k]={max:Math.max(old?.max||0,g),label:f.p.vi,gone:false};for(const p of world.fishes)if(p.uid===f.motherUid||p.uid===f.ecoParents?.[0]||p.uid===f.ecoParents?.[1])record('birth',`Có con mới: ${name(f)}.`,[p],false);}
  function lost(v,killer,reason){window.EcoDynamics?.lost(v,killer);if(!normal(v))return;const action=killer?'bị '+name(killer)+' hạ':reason==='được bán khỏi bể'||reason==='bị Noir tịch thu'?reason:'chết do '+clean(reason||'nguyên nhân không rõ');record('loss',`${name(v)} ${action}.`,[],true);for(const f of world.fishes){if(f===v||!normal(f))continue;const m=mind(f),b=m.bonds[v.uid];if((b?.score||0)>=48||f.lineage===v.lineage){record('loss',`${name(f)} mất ${name(v)}.`,[f],false);if(killer&&normal(killer))remember(f,'danger',v.x,v.y,3);}delete m.bonds[v.uid];}}
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function info(f){const m=f.ecoMind;if(!m)return '';const b=Object.entries(m.bonds).filter(([,b])=>b.score>=48).sort((a,b)=>b[1].score-a[1].score)[0],peer=b&&world.fishes.find(o=>o.uid===+b[0]);return `<div class="ecosystem-info"><b>🌿 Đời sống dài hạn</b><small>${m.home?'Nhà: '+esc(m.home.label):'Chưa định cư'} · ${m.sleep?'Đang ngủ':schedule(f).night?'Hoạt động đêm':'Hoạt động ngày'}</small><small>${peer?esc(roleLabel[b[1].role])+': '+esc(peer.name)+' ('+Math.round(b[1].score)+'%)':'Chưa có quan hệ liên loài bền vững'} · ${m.memories.length} ký ức nguy hiểm</small><small>Gen O₂ ${Math.round(tolerance(f,'oxygenGene')*100)}% · Gen chịu bẩn ${Math.round(tolerance(f,'pollutionGene')*100)}%</small><button type="button" onclick="Ecosystem.open(${f.uid})">Xem lịch sử cá thể</button></div>`;}
  const labels={bond:'🤝',community:'🪸',migration:'🌊',memory:'🧠',birth:'🐣',loss:'🍂',lineage:'🧬',sleep:'💤',dynamics:'⚓'};
  function open(uid){const el=document.getElementById('ecosystemPanel'),body=document.getElementById('ecosystemJournal'),f=world.fishes.find(f=>f.uid===uid);document.getElementById('ecosystemTitle').textContent=f?'Lịch sử · '+f.name:'Biên niên sử đại dương';const s=state(),j=f?mind(f).history:s.journal;document.getElementById('ecosystemFieldNotes').innerHTML=f?'':fieldCard(s);body.innerHTML=j.length?j.slice().reverse().map(e=>`<article><small>N${e.day} · ${String(Math.floor(e.time/60)).padStart(2,'0')}:${String(e.time%60).padStart(2,'0')}</small><div>${labels[e.kind]||'•'} ${esc(e.text)}</div></article>`).join(''):'<p>Chưa có sự kiện đáng nhớ. Hãy để bể tự sinh hoạt.</p>';if(!el.open)el.showModal();}
  function valid(s,fish){
    const object=v=>v&&typeof v==='object'&&!Array.isArray(v)&&!(v instanceof Map);
    const event=e=>object(e)&&typeof e.text==='string'&&e.text.length<=160&&Number.isFinite(e.day)&&Number.isFinite(e.time)&&Number.isFinite(e.at)&&typeof e.kind==='string';
    if(s!=null&&(!object(s)||!Array.isArray(s.journal)||s.journal.length>LIMIT||!s.journal.every(event)||!object(s.lines)||Object.keys(s.lines).length>400||!Object.values(s.lines).every(v=>object(v)&&Number.isFinite(v.max)&&typeof v.label==='string')||!object(s.communities)||Object.keys(s.communities).length>100||!Object.values(s.communities).every(v=>object(v)&&Number.isFinite(v.seen))))return false;
    if(s?.fieldNotes!=null&&(!object(s.fieldNotes)||!Object.entries(s.fieldNotes).every(([id,e])=>fieldIds.has(id)&&object(e)&&(e.day===null||Number.isSafeInteger(e.day)&&e.day>=0)&&typeof e.text==='string'&&e.text.length<=160)))return false;
    for(const f of fish){for(const k of ['oxygenGene','pollutionGene'])if(f.genes?.[k]!=null&&(!Number.isFinite(f.genes[k])||f.genes[k]<.8||f.genes[k]>1.2))return false;const m=f.ecoMind;if(m==null)continue;if(!object(m)||!object(m.bonds)||Object.keys(m.bonds).length>6||!Object.values(m.bonds).every(b=>object(b)&&Object.hasOwn(roleLabel,b.role)&&Number.isFinite(b.score)&&b.score>=0&&b.score<=100)||!Array.isArray(m.memories)||m.memories.length>5||!m.memories.every(q=>object(q)&&[q.x,q.y,q.weight,q.last].every(Number.isFinite)&&typeof q.map==='string')||!Array.isArray(m.history)||m.history.length>PERSONAL||!m.history.every(event)||!Number.isFinite(m.bad)||(m.home!=null&&(!object(m.home)||![m.home.x,m.home.y].every(Number.isFinite)||typeof m.home.key!=='string'||typeof m.home.label!=='string'||typeof m.home.map!=='string')))return false;}return true;
  }
  function reset(clear=false){next=0;last=-1;map=null;if(clear)delete world.ecosystem;}
  window.Ecosystem={recordExternal:record,scan,choices,activity,remember,risk,hurt,heal,inherited,tolerance,cost,hatch,lost,info,open,reset,valid};
})();
