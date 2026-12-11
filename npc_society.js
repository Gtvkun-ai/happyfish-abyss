'use strict';
// Living Society: compact persistent rosters, daily deterministic events, no background fish AI.
(() => {
 const CAP=18, HISTORY=24, RESERVE=3, CASH_CAP=6000;
 const day=()=>Math.max(1,Math.floor(world.dayCount||1));
 const clampN=(v,a,b)=>Math.max(a,Math.min(b,v));
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const safe=()=>!!window.FishEconomy?.active()&&FishEconomy.ready()&&!FishEconomy.restoring()&&!FishEconomy.isVisiting?.()&&!window.isRaidEvent?.();
 const name=id=>Civilization.NPCS.find(n=>n.id===id)?.name||'Cư dân';
 const available=id=>id!=='nyx'||world.dayFloat<.25||world.dayFloat>=.75;
 const rep=id=>clampN(Number(Civilization.state().rep[id])||0,0,100);
 const addRep=(id,v)=>{const s=Civilization.state();s.rep[id]=Math.min(100,rep(id)+v);};
 const hash=(...args)=>{let h=2166136261;for(const c of args.join(':')){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}h^=h>>>16;h=Math.imul(h,0x7feb352d);h^=h>>>15;h=Math.imul(h,0x846ca68b);return ((h^h>>>16)>>>0)/4294967296;};
 const fmt=v=>FishEconomy.fmt(v);
 const count=()=>world.fishes.filter(f=>f.hp>0&&!f.isBoss&&!f.isKeeper&&!f.isArenaNpc).length;
 const distressed=()=>FishEconomy.account().cash<180||count()<=2;
 const status=n=>n.roster.length<=4||n.cash<90?'Khủng hoảng':n.roster.length<=7||n.cash<230?'Khó khăn':n.roster.length>=10&&n.cash>=900?'Thịnh vượng':'Ổn định';
 const needy=n=>['Khủng hoảng','Khó khăn'].includes(status(n));
 const units=r=>r.reduce((s,f)=>s+54+f.lv*28+Math.min(8,f.gen)*8+(f.tint?22:0),0);
 function compact(f,key){return {key,speciesId:f.speciesId,lv:f.lv,gen:Math.min(20,f.gen),tint:f.tint?{label:f.tint.label,rgb:[...f.tint.rgb]}:null};}
 function society(){return Civilization.state().society||null;}
 function init(){
  const c=Civilization.state();if(c.society?.version===1&&c.society.npcs)return c.society;
  const s={version:1,seed:Math.floor(Math.random()*0x7fffffff),day:day(),next:1,npcs:{},news:[]};
  for(const n of Civilization.NPCS){const base=NpcTanks.buildTankSpec(n.id,true);if(!base.fishes.length)return null;
   const roster=base.fishes.map(f=>compact(f,s.next++));s.npcs[n.id]={cash:Math.min(CASH_CAP,Math.round(260+base.power*.28)),roster,askDay:0,aidDay:0,helpDay:0,offer:null,last:'Đang chăm sóc bể cá.'};
  }c.society=s;return s;
 }
 const get=id=>society()?.npcs?.[id]||null;
 function power(id,base){const n=get(id);return n?Math.max(50,Math.round(base.power*units(n.roster)/Math.max(1,units(base.fishes)))):base.power;}
 function news(s,d,id,msg){s.npcs[id].last=msg;s.news.unshift({day:d,id,text:msg});s.news.length=Math.min(HISTORY,s.news.length);}
 function append(s,n,f){if(n.roster.length>=CAP)return false;n.roster.push(compact(f,s.next++));return true;}
 function remove(n,key){const i=n.roster.findIndex(f=>f.key===key);if(i<0)return null;const f=n.roster.splice(i,1)[0];if(n.offer?.key===key)n.offer=null;return f;}
 function spare(n,rare=false){if(n.roster.length<=RESERVE)return null;const a=[...n.roster].filter(f=>f.key!==n.offer?.key).sort((a,b)=>b.lv-a.lv||Number(!!b.tint)-Number(!!a.tint)||b.gen-a.gen);a.shift();return rare?a.find(f=>f.tint||f.lv>=3)||a[0]:a[a.length-1];}
 function raid(s,d,id,base,roll){const n=s.npcs[id],p=power(id,base),boss=Math.max(350,base.playerPower*(.85+roll('boss')*.65));const chance=clampN(p/(p+boss),.08,.92),r=roll('fight');
  if(r<chance){const prize=Math.round(100+boss*.10);n.cash=Math.min(CASH_CAP,n.cash+prize);news(s,d,id,`Đánh bại boss, nhận ${prize} xu chiến lợi phẩm.`);return 'win';}
  const heavy=r>chance+(1-chance)*.52;const loss=Math.min(n.roster.length-1,Math.max(1,Math.floor(n.roster.length*(heavy ? .55 : .22))));
  for(let i=0;i<loss;i++){const idx=Math.floor(roll('loss',i)*n.roster.length);remove(n,n.roster[idx].key);}
  n.cash=Math.max(0,n.cash-Math.round(n.cash*(heavy ? .55 : .20)));news(s,d,id,`Bị boss tấn công, mất ${loss} cá và một phần tài sản.`);return heavy?'heavy':'light';
 }
 function simulate(s,d){
  const ns=Civilization.NPCS, bases=Object.fromEntries(ns.map(n=>[n.id,NpcTanks.buildTankSpec(n.id,true)]));
  const random=(id,...parts)=>hash(s.seed,d,id,...parts);
  // Modest routine growth. A crisis heals even if the player never visits.
  for(const npc of ns){const n=s.npcs[npc.id],r=(...x)=>random(npc.id,...x),base=bases[npc.id];
   if(n.offer&&n.offer.until<d)n.offer=null;
   n.cash=clampN(n.cash+Math.round(12+n.roster.length*3+r('income')*45),0,CASH_CAP);
   const target=Math.min(CAP,base.fishes.length+2);
   if(n.roster.length<target&&r('breed')<(n.roster.length<=4 ? .78 : .32)){
    const source=n.roster[Math.floor(r('parent')*n.roster.length)]||base.fishes[0];
    append(s,n,{...source,lv:Math.max(1,source.lv-1),gen:Math.min(20,source.gen+1)});
   }
  }
  // Only one or two external events each game day, rather than 14 notifications.
  const order=[...ns].sort((a,b)=>random(a.id,'order')-random(b.id,'order'));
  for(const npc of order.slice(0,random('world','count')<.35 ? 2 : 1)){
   const id=npc.id,n=s.npcs[id],r=(...x)=>random(id,...x),base=bases[id],v=r('event');
   if(v<.45){raid(s,d,id,base,r);}
   else if(v<.72){const f=base.fishes[Math.floor(r('newfish')*base.fishes.length)];if(f)append(s,n,f);n.cash=Math.min(CASH_CAP,n.cash+80);news(s,d,id,'Một mùa cá giống bội thu, bể đang phát triển tốt.');}
   else{n.cash=Math.max(0,n.cash-90);news(s,d,id,'Phải chi tiền sửa chữa bể sau biến động biển.');}
  }
  // One autonomous NPC-to-NPC transfer per day at most.
  const poor=order.find(x=>needy(s.npcs[x.id]));
  const rich=poor&&order.find(x=>x.id!==poor.id&&s.npcs[x.id].cash>=450&&spare(s.npcs[x.id]));
  if(poor&&rich&&random('world','aid')<.55){const a=s.npcs[rich.id],b=s.npcs[poor.id],f=spare(a);if(b.roster.length<CAP&&f){remove(a,f.key);b.roster.push(f);}a.cash-=70;b.cash=Math.min(CASH_CAP,b.cash+70);news(s,d,poor.id,`${name(rich.id)} đã gửi cá giống và 70 xu giúp phục hồi.`);a.last=`Vừa hỗ trợ ${name(poor.id)}.`;}
  // Spontaneous gift offers are actual reserved fish, not generated on claim.
  const donor=order.find(x=>{const n=s.npcs[x.id];return rep(x.id)>=25&&!needy(n)&&!n.offer&&d>=n.askDay&&spare(n,true)&&random(x.id,'gift')<(distressed() ? .55 : .20);});
  if(donor){const n=s.npcs[donor.id],f=spare(n,rep(donor.id)>=55);n.offer={key:f.key,until:d+3};news(s,d,donor.id,distressed()?'Muốn gửi cá giúp bạn khôi phục bể.':'Có một món quà cá giống dành cho bạn.');}
 }
 function tick(){if(!safe())return false;const existing=society();if(existing&&day()<=existing.day)return false;if(!Object.keys(SPECIES).length)return false;const existed=!!existing,s=init();if(!s)return false;const d=day();if(d<=s.day){if(!existed)FishEconomy.save();return !existed;}
  // Prevent unbounded work if an old save jumps hundreds of days.
  for(let t=Math.max(s.day+1,d-11);t<=d;t++)simulate(s,t);s.day=d;FishEconomy.save();NpcTanks.refreshSociety?.();return true;
 }
 function summary(id){const n=get(id);return n?{status:status(n),cash:n.cash,count:n.roster.length,last:n.last,offer:!!n.offer}:null;}
 function roster(id){return get(id)?.roster||null;}
 function finish(msg){FishEconomy.notice(msg);FishEconomy.save();NpcTanks.refreshSociety?.();NpcTanks.socialReply?.(msg);Civilization.render(true);return true;}
 function reject(msg){FishEconomy.notice(msg);NpcTanks.socialReply?.(msg);return false;}
 function action(id){if(!safe())return reject('Tạm khóa tương tác khi Raid hoặc đang xem bể người khác.');if(!available(id))return reject('Nyx chỉ tiếp khách ban đêm.');tick();return get(id)||false;}
 function giftRecord(f){if(f.record)return f.record;const p=SPECIES[f.speciesId]?.profile;if(!p)return null;const genes=createFishGenes(null,null,p);if(f.tint){genes.tint=[...f.tint.rgb];genes.colorLabel=f.tint.label;}
  return {id:f.speciesId,name:p.vi.replace(/[<>]/g,'').slice(0,24),gender:Math.random()<.5?'F':'M',growth:1,level:f.lv,hp:Math.max(1,p.hp),maxHp:Math.max(1,p.hp),genes,age:0,kills:0,exp:EVO_TIERS[f.lv-1].exp,generation:f.gen};}
 function receive(id,n,f){if(n.roster.length<=RESERVE)return reject('NPC cần giữ lại cá giống để phục hồi.');if(!f||!FishEconomy.canAdd(f.speciesId))return reject('Bể không đủ chỗ; cá vẫn ở lại với NPC.');const rec=giftRecord(f);if(!rec)return reject('Cá không còn khả dụng.');const oldOffer=n.offer,oldDay=n.askDay;remove(n,f.key);n.askDay=day()+3;
  const imported=FishEconomy.importFishJson(rec);if(!imported){n.roster.push(f);n.offer=oldOffer;n.askDay=oldDay;return reject('Chưa nhận được cá. Hãy thử lại.');}
  imported.originNpc=id;news(society(),day(),id,`Đã gửi ${SPECIES[f.speciesId].profile.vi} cho bạn.`);return finish(`${name(id)} tặng bạn ${SPECIES[f.speciesId].profile.vi}!`);
 }
 function askFish(id){const n=action(id);if(!n)return false;if(n.offer)return receive(id,n,n.roster.find(f=>f.key===n.offer.key));if(day()<n.askDay)return reject('Hãy để NPC có thời gian chăm sóc đàn cá.');if(rep(id)<15||needy(n)||n.roster.length<=RESERVE)return reject('NPC chưa đủ thân thiết hoặc đang thiếu cá.');
  const f=spare(n,rep(id)>=65);if(!f)return reject('NPC không có cá dư.');if(!FishEconomy.canAdd(f.speciesId))return reject('Bể không đủ chỗ.');
  const chance=clampN(.26+rep(id)*.006-(Civilization.NPCS.find(x=>x.id===id)?.aggro||0)*.12,0,.9);
  if(hash(society().seed,id,day(),'ask')>=chance){n.askDay=day()+2;FishEconomy.save();NpcTanks.refreshSociety?.();return reject(`${name(id)} muốn giữ lại đàn cá hôm nay.`);}return receive(id,n,f);
 }
 function askAid(id){const n=action(id);if(!n)return false;const s=society();if(!distressed()||rep(id)<35||day()<n.aidDay||day()<(s.aidDay||0)||n.cash<300||needy(n))return reject('Cứu trợ chỉ dành cho lúc khó khăn, từ NPC đủ thân và có khả năng giúp.');const amount=Math.min(180,Math.floor(n.cash*.25));n.cash-=amount;n.aidDay=day()+6;s.aidDay=day()+3;FishEconomy.credit(amount,`${name(id)} cứu trợ`);news(s,day(),id,`Gửi bạn ${amount} xu để làm lại.`);return finish(`${name(id)} hỗ trợ ${fmt(amount)}.`);}
 function donateCash(id){const n=action(id);if(!n)return false;if(day()<n.helpDay||!needy(n))return reject('NPC chưa cần cứu trợ hoặc bạn đã hỗ trợ hôm nay.');if(!FishEconomy.spend(100,`Hỗ trợ ${name(id)}`))return false;n.cash=Math.min(CASH_CAP,n.cash+100);n.helpDay=day()+1;addRep(id,7);news(society(),day(),id,'Được bạn hỗ trợ 100 xu.');return finish(`${name(id)} cảm ơn bạn · +7 thiện cảm.`);}
 function giftCandidates(){return world.fishes.filter(f=>f.hp>0&&!f.favorite&&!f.isBoss&&!f.isKeeper&&!f.isArenaNpc&&!f.kingCrown&&!Civilization.titleFor(f).length);}
 function donateFish(id,uid){const n=action(id);if(!n)return false;const f=giftCandidates().find(x=>x.uid===Number(uid));if(!f||n.roster.length>=CAP||day()<n.helpDay)return reject('Không thể tặng cá này hoặc NPC đã nhận hỗ trợ hôm nay.');
  return FishEconomy.isVisiting?.()?false:hfConfirm(`Tặng ${f.name} cho ${name(id)}?\nCá sẽ rời bể của bạn.`,()=>{const current=action(id),live=giftCandidates().find(x=>x.uid===Number(uid));if(current!==n||!live||n.roster.length>=CAP||day()<n.helpDay)return reject('Trạng thái đã thay đổi.');const record=FishEconomy.validateTradeFish(FishEconomy.serializeFish(live));if(!record)return reject('Dữ liệu cá không phù hợp.');const item={key:society().next++,speciesId:record.id,lv:record.level,gen:Math.min(20,record.generation),tint:record.genes.colorLabel?{label:record.genes.colorLabel,rgb:record.genes.tint.slice()}:null,record};const wasNeedy=needy(n);n.roster.push(item);if(!FishEconomy.escrowRemoveFish(live.uid,'được tặng cho '+name(id))){n.roster.pop();return reject('Không chuyển được cá.');}n.helpDay=day()+1;const gain=wasNeedy?10:6;addRep(id,gain);news(society(),day(),id,`Được bạn tặng ${SPECIES[item.speciesId].profile.vi}.`);return finish(`${name(id)} cảm ơn bạn · +${gain} thiện cảm.`);},{title:'Tặng cá cho NPC',okText:'Tặng cá'});
 }
 function feed(id){const n=get(id);if(n)n.cash=Math.min(CASH_CAP,n.cash+20);}
 function panel(id){const n=get(id);if(!n)return '';const d=day(),s=society(),disabled=!safe()||!available(id),off=n.offer&&n.roster.find(f=>f.key===n.offer.key),candidates=giftCandidates();const canGift=!disabled&&n.roster.length<CAP&&d>=n.helpDay;const btn=(label,fn,ok)=>`<button type="button" class="hf-btn hf-btn-blue hf-btn-sm" ${ok?'':'disabled'} onclick="${fn}">${label}</button>`;
  return `<section class="civ-social"><div class="civ-row"><b>${esc(status(n))} · ♡ ${rep(id)}/100</b><small>${n.roster.length} cá · ${fmt(n.cash)}</small></div><small>${esc(n.last)}</small>${off?`<div class="civ-social-offer"><b>🎁 Quà dành cho bạn: ${esc(SPECIES[off.speciesId]?.profile?.vi)} · Lv.${off.lv}${off.tint?' · '+esc(off.tint.label):''}</b><small>Giữ đến ngày ${n.offer.until}.</small></div>`:''}<div class="civ-social-actions">${btn(off?'🎁 Nhận quà':'🐟 Xin cá giống',`NpcSociety.askFish('${id}')`,!disabled&&((!!off&&n.roster.length>RESERVE)||d>=n.askDay&&rep(id)>=15&&!needy(n)&&n.roster.length>RESERVE))}${btn('🤝 Xin cứu trợ',`NpcSociety.askAid('${id}')`,!disabled&&distressed()&&rep(id)>=35&&d>=n.aidDay&&d>=(s.aidDay||0)&&n.cash>=300&&!needy(n))}${btn('💰 Hỗ trợ 100 xu',`NpcSociety.donateCash('${id}')`,!disabled&&needy(n)&&d>=n.helpDay&&FishEconomy.account().cash>=100)}</div><div class="civ-social-actions"><select id="npcGiftFish" aria-label="Chọn cá muốn tặng" ${canGift&&candidates.length?'':'disabled'}>${candidates.length?candidates.map(f=>`<option value="${f.uid}">${esc(f.name)} · ${esc(f.p.vi)} · Lv.${f.level||1}</option>`).join(''):'<option>Không có cá phù hợp</option>'}</select>${btn('Tặng cá',`NpcSociety.donateFish('${id}',document.getElementById('npcGiftFish').value)`,canGift&&candidates.length)}</div><small>NPC tự hồi phục; hỗ trợ là tùy chọn. Xin cá có hồi chiêu; quà lấy từ đàn cá thật.</small></section>`;
 }
 function bulletin(){const s=society();if(!s||!s.news.length)return '';return `<section class="civ-card civ-social-news"><b>🌊 Tin cư dân</b>${s.news.slice(0,4).map(e=>`<small>N${e.day} · <b>${esc(name(e.id))}</b> — ${esc(e.text)}</small>`).join('')}</section>`;}
 function valid(s){
  if(s==null)return true;
  const integer=(v,min,max)=>Number.isSafeInteger(v)&&v>=min&&v<=max;
  const text=v=>typeof v==='string'&&v.length<=300&&!/[<>]/.test(v);
  if(s.version!==1||!integer(s.seed,0,0x7fffffff)||!integer(s.day,1,1e9)||!integer(s.next,1,1e9)||!s.npcs||Object.keys(s.npcs).length!==Civilization.NPCS.length||!Array.isArray(s.news)||s.news.length>HISTORY||!integer(s.aidDay??0,0,1e9))return false;
  const keys=new Set();
  for(const {id} of Civilization.NPCS){const n=s.npcs[id];if(!n||!integer(n.cash,0,CASH_CAP)||!Array.isArray(n.roster)||n.roster.length<1||n.roster.length>CAP||!text(n.last)||!['askDay','aidDay','helpDay'].every(k=>integer(n[k],0,1e9)))return false;
   for(const f of n.roster){if(!f||!integer(f.key,1,s.next-1)||keys.has(f.key)||!Object.prototype.hasOwnProperty.call(SPECIES,f.speciesId)||!integer(f.lv,1,5)||!integer(f.gen,0,20))return false;keys.add(f.key);
    if(f.tint&&(!text(f.tint.label)||!Array.isArray(f.tint.rgb)||f.tint.rgb.length!==3||!f.tint.rgb.every(x=>Number.isFinite(x)&&x>=0&&x<=3)))return false;
    if(f.record&&(!FishEconomy.validateTradeFish(f.record)||f.record.id!==f.speciesId||f.record.level!==f.lv))return false;
   }
   if(n.offer&&(!integer(n.offer.until,1,1e9)||!n.roster.some(f=>f.key===n.offer.key)))return false;
  }
  return s.news.every(e=>e&&integer(e.day,1,1e9)&&Civilization.NPCS.some(n=>n.id===e.id)&&text(e.text));
 }
 window.NpcSociety={valid,tick,summary,roster,power,askFish,askAid,donateCash,donateFish,feed,panel,bulletin};
})();
