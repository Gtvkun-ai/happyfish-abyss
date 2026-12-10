'use strict';
// Tides of Life: deterministic calendar, individual breeding stock and fictional debt.
(() => {
 const active=()=>!!window.FishEconomy?.active();
 const day=()=>Math.max(1,Math.floor(world.dayCount||1));
 const hash=n=>{const x=Math.sin(n*91.731+17.39)*43758.5453;return x-Math.floor(x);};
 const neutral={name:'Nắng đẹp',icon:'☀️',temp:0,light:1,o2:0,flow:1,egg:1,tint:'transparent',tip:'Ánh sáng ổn định.'};
 const skies=[{...neutral,temp:.4,o2:.12,tip:'Nước ấm nhẹ, rong quang hợp tốt.'},
 {name:'Mưa',icon:'🌧️',temp:-1,light:.78,o2:.12,flow:1.2,egg:1,tint:'rgba(72,105,140,.12)',tip:'Nước mát, ánh sáng dịu, dòng nhẹ.'},
 {name:'Âm u',icon:'☁️',temp:-.5,light:.62,o2:-.12,flow:1,egg:1,tint:'rgba(39,54,83,.20)',tip:'Quang hợp yếu hơn.'},
 {name:'Bão biển',icon:'⛈️',temp:-1.5,light:.45,o2:-.2,flow:1.75,egg:.85,tint:'rgba(26,33,70,.28)',tip:'Dòng chảy mạnh, trứng ấp chậm, ít O₂.'},
 {name:'Hải lưu ấm',icon:'🌊',temp:.8,light:.95,o2:.3,flow:1.4,egg:1.08,tint:'rgba(34,130,136,.09)',tip:'Dòng nước giàu O₂, ấp nhanh hơn.'},
 {name:'Đêm trăng sáng',icon:'🌕',temp:0,light:1,o2:0,flow:1,egg:1.20,tint:'rgba(93,110,189,.11)',tip:'Trứng ấp nhanh 20%; ánh trăng khi đêm.'}];
 function forecast(d=day()){return d===1?skies[0]:skies[Math.floor(hash(d*3+2)*skies.length)];}
 let skyDay=-1,sky=neutral;function weather(){const d=day();if(d!==skyDay){skyDay=d;sky=forecast(d);}return sky;}
 const dayLength=()=>active()?360:72;
 const temperature=()=>weather().temp+(window.LivingSeasons?.factors().temp??0);
 const half=()=>((world.dayFloat||0)>=.5?1:0);
 const shift=()=>day()*2+half();
 function state(a){let s=a.tides;if(!s||typeof s!=='object'||Array.isArray(s)){s=a.tides={stockDay:day(),stockHalf:half(),bought:[],bmBought:[],debt:null,loans:0,defaults:0};}
  const curDay=day(),curHalf=half();
  if(s.stockDay!==curDay){s.stockDay=curDay;s.stockHalf=0;s.bought=[];s.bmBought=[];}
  s.bought=Array.isArray(s.bought)?s.bought.filter(v=>Number.isInteger(v)&&v>=0&&v<8):[];
  s.bmBought=Array.isArray(s.bmBought)?s.bmBought.filter(v=>v===0||v===1):[];
  return s;}
 function miraMul(group,r){
  if(group==='predator')return 2.20+r*.40;
  if(group==='fighter'||group==='bottom')return 1.70+r*.30;
  return 1.30+r*.20;
 }
 function offers(a){
  const s=state(a),k=day();
  const byGroup=gs=>Object.keys(SPECIES).map(Number).filter(id=>gs.includes(SPECIES[id].profile.group)).sort((x,y)=>x-y);
  const preys=byGroup(['prey']),supBot=byGroup(['support','bottom']),fighters=byGroup(['fighter']),rarePool=byGroup(['predator','fighter','bottom']);
  const pick=(arr,salt,avoid=[])=>{const f=arr.filter(id=>!avoid.includes(id));const p=f.length?f:arr;return p[Math.floor(hash(k*salt+3)*p.length)];};
  const p0=pick(preys,5);
  const p1=pick(supBot,11,[p0]);
  const p2=pick(fighters,19,[p0,p1]);
  const p3=pick(rarePool,29,[p0,p1,p2]);
  return [p0,p1,p2,p3].filter(Boolean).map((id,i)=>{
   const base=FishEconomy.price(id),grp=SPECIES[id].profile.group;
   const r=hash(k*17+i*7);
   return {i,id,gender:hash(k*23+i*11)>.5?'F':'M',speed:Math.round((1.08+hash(k*31+i)*.22)*100)/100,immune:Math.round((1.12+hash(k*47+i)*.27)*100)/100,courage:Math.round((.55+hash(k*13+i)*.35)*100)/100,price:Math.ceil(base*miraMul(grp,r)/5)*5,bought:s.bought.includes(i)};
  });
 }
 const isBlackMarketOpen=(d=day())=>d>=2&&(d-2)%3===0;
 const nextBlackMarketDay=(d=day())=>d<2?2:(isBlackMarketOpen(d)?d:d+(3-((d-2)%3)));
 function blackOffers(a){
  if(!isBlackMarketOpen())return [];
  const s=state(a),d=day(),all=Object.keys(SPECIES).map(Number).sort((x,y)=>x-y);
  const elite=all.filter(id=>['predator','fighter'].includes(SPECIES[id].profile.group));
  const exotic=all.filter(id=>['bottom','support','predator'].includes(SPECIES[id].profile.group));
  const id0=(elite.length?elite:all)[Math.floor(hash(d*19+3)*(elite.length||all.length))];
  const pool1=exotic.filter(id=>id!==id0);
  const id1=(pool1.length?pool1:(exotic.length?exotic:all))[Math.floor(hash(d*29+7)*(pool1.length||exotic.length||all.length))];
  return [id0,id1].filter(Boolean).map((id,i)=>{
   const tint=(typeof RARE_TINTS!=='undefined'&&RARE_TINTS.length)?RARE_TINTS[Math.floor(hash(d*41+i*11)*RARE_TINTS.length)]:{label:'Hắc Kim',rgb:[1.15,1.05,.72]};
   const base=FishEconomy.price(id);
   return {i,id,tint,gender:hash(d*53+i)>.5?'F':'M',size:Math.round((1.12+hash(d*61+i)*.12)*100)/100,speed:Math.round((1.18+hash(d*67+i)*.14)*100)/100,immune:Math.round((1.30+hash(d*71+i)*.15)*100)/100,courage:Math.round((.72+hash(d*73+i)*.23)*100)/100,price:Math.ceil(base*(i===0?3.45:3.05)/5)*5,bought:s.bmBought.includes(i)};
  });
 }
 function applyBlackMarket(f,o){
  f.gender=o.gender;f.genes.sizeGene=Math.max(f.genes.sizeGene,o.size);f.genes.speedGene=Math.max(f.genes.speedGene,o.speed);f.genes.immuneGene=Math.max(f.genes.immuneGene,o.immune);f.genes.courageGene=Math.max(f.genes.courageGene||.5,o.courage);f.speedMul=f.genes.speedGene;
  if(o.tint){f.genes.colorLabel=o.tint.label;f.genes.tint=[...o.tint.rgb];f.genes.mutations=[...new Set([...(f.genes.mutations||[]),'Chợ đen · '+o.tint.label])];}
  f.breedCd=Math.min(f.breedCd,12);
  window.grantFishExp?.(f,85,true);
  f.maxHp=f.p.hp*f.growth*f.genes.sizeGene*(window.getEvoTier?getEvoTier(f.level).hpMul:1)*(window.nativeHpMul?nativeHpMul(f.generation):1);
  f.hp=f.maxHp;
 }
 function apply(f,o){f.gender=o.gender;f.genes.speedGene=o.speed;f.genes.immuneGene=o.immune;f.genes.courageGene=o.courage;f.speedMul=o.speed;f.breedCd=Math.min(f.breedCd,10);}
 const RATE=.25,MAX_LOAN=2000,INVEST_AMTS=[1000,3000];
 function valid(s){if(s==null)return true;if(typeof s!=='object'||Array.isArray(s)||!Array.isArray(s.bought)||s.bought.length>8||s.bought.some(i=>!Number.isInteger(i)||i<0||i>7)||new Set(s.bought).size!==s.bought.length||(s.stockHalf!=null&&s.stockHalf!==0&&s.stockHalf!==1)||(s.bmBought!=null&&(!Array.isArray(s.bmBought)||s.bmBought.length>2||s.bmBought.some(i=>i!==0&&i!==1)||new Set(s.bmBought).size!==s.bmBought.length))||![s.stockDay,s.loans,s.defaults].every(n=>Number.isSafeInteger(n)&&n>=0))return false;const d=s.debt;const debtOk=d===null||!!d&&[d.principal,d.balance,d.start,d.due,d.lastInterest,d.lastCollect].every(Number.isSafeInteger)&&[500,1000,2000].includes(d.principal)&&d.balance>0&&d.balance<=d.principal*3&&d.start>=1&&d.due===d.start+2&&d.lastInterest>=d.start&&d.lastCollect>=0;const v=s.voyage;const voyOk=v==null||!!v&&[v.amount,v.start,v.due].every(Number.isSafeInteger)&&INVEST_AMTS.includes(v.amount)&&v.start>=1&&v.due===v.start+2;return debtOk&&voyOk;}
 function borrow(a,n){if(![500,1000,MAX_LOAN].includes(n)||state(a).debt||a.cash+n>1e12)return false;const s=state(a),d=day();s.debt={principal:n,balance:n,start:d,due:d+2,lastInterest:d,lastCollect:0};a.cash+=n;s.loans++;return true;}
 function invest(a,n){const s=state(a);if(!INVEST_AMTS.includes(n)||s.debt||s.voyage||a.cash<n)return false;const d=day();a.cash-=n;a.spent+=n;s.voyage={amount:n,start:d,due:d+2};return true;}
 function claimInvest(a){const s=state(a),v=s.voyage;if(!v||day()<v.due)return null;const storm=weather().name==='Bão biển';const r=hash(v.start*73+v.due*31+v.amount*.013+(s.loans||0)*11);let pct=0,tag='Hòa vốn';if(r<(storm?.18:.10)){pct=-.10;tag='Đụng hải tặc (-10%)';}else if(r<(storm?.38:.28)){pct=0;tag='Sóng gió · hòa vốn (0%)';}else{pct=Math.round((.15+((r-.28)/.72)*.20)*100)/100;tag=`Trúng mánh (+${Math.round(pct*100)}%)`;}const payout=Math.max(0,Math.round(v.amount*(1+pct)));const delta=payout-v.amount;a.cash+=payout;if(delta>0)a.earned+=delta;s.voyage=null;return {amount:v.amount,payout,delta,pct,tag};}
 function reduce(a,n){const s=state(a);if(!s.debt||!Number.isFinite(n)||n<=0)return 0;const paid=Math.min(s.debt.balance,Math.floor(n));s.debt.balance-=paid;if(s.debt.balance<=0)s.debt=null;return paid;}
 function repay(a,n){if(!Number.isFinite(n)||n<=0)return 0;const paid=reduce(a,Math.min(a.cash,n));a.cash-=paid;a.spent+=paid;return paid;}
 function accrue(a){const d=state(a).debt,today=day();if(!d||today<=d.lastInterest)return 0;const old=d.balance;d.balance=Math.min(d.principal*3,d.balance+Math.ceil(d.principal*RATE)*(today-d.lastInterest));d.lastInterest=today;return d.balance-old;}
 function collect(a,seize,notify){const s=state(a),d=s.debt,today=day();if(!d||today<d.due||d.lastCollect===today||world.eventState?.active&&isRaidEvent())return false;d.lastCollect=today;s.defaults++;const paid=repay(a,Math.max(0,a.cash-100));if(paid)notify('Noir đã thu '+FishEconomy.fmt(paid)+' tiền quá hạn.');if(s.debt){const eligible=world.fishes.filter(f=>!f.isBoss&&!f.isKeeper);const nonFav=eligible.filter(f=>!f.favorite);const pool=nonFav.length?nonFav:eligible;const f=pool.sort((x,y)=>FishEconomy.sellPrice(y)-FishEconomy.sellPrice(x))[0];if(f){const val=FishEconomy.sellPrice(f);if(seize(f)){const paid=reduce(a,val);if(val>paid){a.cash+=val-paid;a.earned+=val-paid;}notify('Noir tịch thu '+f.p.vi+' · trừ '+FishEconomy.fmt(paid)+' nợ.');}}}return true;}
 function advice(a){const s=state(a);if(s.debt&&day()>=s.debt.due)return 'Noir đang đòi nợ. Bán bớt cá trước khi mất cá quý nhé.';if(world.nh3>55)return 'Nước đục quá, em thay nước trước khi mua thêm cá nhé.';if(world.o2<38)return 'Bể thiếu O₂. Chị khuyên em giảm tải hoặc bật sục khí.';if(!world.fishes.length)return 'Mình bắt đầu lại với một cặp dễ nuôi nhé.';if(world.fishes.filter(f=>f.p.group==='predator').length>world.fishes.length*.35)return 'Nhiều cá săn mồi quá. Em nhớ dự trữ thức ăn và bảo vệ cá con.';if(world.disaster.cooldown<60)return 'Biến cố sắp tới, giữ lại ít vốn phòng khi phải chữa bể.';return 'Chị bày 4 cá giống lẻ mỗi ngày (đổi hàng lúc 00:00). Muốn ghép cặp xịn hãy canh ngày sau, lặn tàu ngầm hoặc lên Chợ Cá Online!';}
 let shopKey='',debtKey='';
 const el=id=>document.getElementById(id);
 function ui(a){if(!active())return;const s=state(a),d=s.debt,w=weather();if(el('tideWeather'))el('tideWeather').textContent=w.icon+' '+w.name+' · Mai: '+forecast(day()+1).icon;
  const bmOpen=isBlackMarketOpen(), v=s.voyage, vReady=!!(v&&day()>=v.due);
  const badge=el('tideDebtBadge');
  if(badge){badge.textContent=d?'Nợ '+FishEconomy.fmt(d.balance):(vReady?'Noir · Nhận lãi!':(bmOpen?'Noir · Chợ Đen!':'Noir'));badge.classList.toggle('has-bm',!d&&(vReady||bmOpen));}
  if(el('tideShop')?.open){const list=offers(a),key=JSON.stringify([day(),s.bought,a.cash,a.ecoPets||[],a.ecoPetLevels||null,a.ecoPetRevive||null,advice(a),world.fishes.length,world.eggs.length,Math.floor(FishEconomy.capacity())]);if(shopKey!==key){shopKey=key;el('tideStock').innerHTML=`<p class="tide-say">${advice(a)}</p><small>Ngày ${day()} · ${w.icon} ${w.name}. Mai: ${forecast(day()+1).name}. ${w.tip}</small><h3>Hàng gây giống hôm nay · 4 con lẻ</h3><div class="tide-stock">${list.map(o=>`<article><img src="${SPECIES[o.id].iconUrl}" alt=""><div><b>${SPECIES[o.id].profile.vi} ${o.gender==='M'?'♂ Đực':'♀ Cái'}</b><small>Tốc ${Math.round(o.speed*100)}% · Kháng ${Math.round(o.immune*100)}% · Dũng cảm ${Math.round(o.courage*100)}%</small><button class="hf-btn hf-btn-green" onclick="FishEconomy.buyBreeder(${o.i})" ${o.bought||a.cash<o.price||!FishEconomy.canAdd(o.id)?'disabled':''}>${o.bought?'Đã bán':'<img src="ui/hf/coin.png" alt="">'+FishEconomy.fmt(o.price)+' · Mua'}</button></div></article>`).join('')}</div>${window.EcoCrew?.shopHtml?.(a.cash)||''}<small>Sinh tồn: Tiệm Mira bán 4 cá giống lẻ/ngày và đổi hàng mới lúc 00:00. Tìm cá khác giới qua Tàu Ngầm hoặc Chợ Cá Online.</small>`;}}
  if(el('tideLoan')?.open){const bm=blackOffers(a),key=JSON.stringify([day(),d,v,a.cash,s.defaults,s.bmBought,bmOpen,world.fishes.length,world.eggs.length]);if(debtKey!==key){debtKey=key;const loanHtml=d?`<p class="tide-say">${day()>=d.due?'Đã đến hạn. Ta sẽ thu tiền, hoặc lấy cá có giá trị.':'Cứ đầu tư đi. Mỗi ngày, món nợ tăng thêm.'}</p><div class="tide-debt"><b><img src="ui/hf/coin.png" alt="">${FishEconomy.fmt(d.balance)}</b><small>Gốc ${FishEconomy.fmt(d.principal)} · Hạn ngày ${d.due} · Lãi mỗi ngày ${FishEconomy.fmt(Math.ceil(d.principal*RATE))}</small></div><div class="tide-actions"><button class="hf-btn hf-btn-yellow" onclick="FishEconomy.repayLoan(100)" ${a.cash<1?'disabled':''}>Trả 100 xu</button><button class="hf-btn hf-btn-yellow" onclick="FishEconomy.repayLoan(500)" ${a.cash<1?'disabled':''}>Trả 500 xu</button><button class="hf-btn hf-btn-red" onclick="FishEconomy.repayLoan(${d.balance})" ${a.cash<d.balance?'disabled':''}>Tất toán</button></div>`:`<p class="tide-say">Thiếu vốn? Ta cho vay. Dư xu? Góp vốn đánh chuyến hàng Chợ Đen với ta.</p><div class="tide-actions">${[500,1000,2000].map(n=>`<button class="hf-btn hf-btn-yellow" onclick="FishEconomy.takeLoan(${n})"><img src="ui/hf/coin.png" alt="">Vay ${FishEconomy.fmt(n)}</button>`).join('')}</div>`;
   const voyHtml=d?'':(v?`<div class="tide-bm-head"><h3>🏴‍☠️ Chuyến Hàng Chợ Đen (${FishEconomy.fmt(v.amount)})</h3><small>${vReady?'Tàu đã cập bến! Mở kết quả ngay.':'Đang ngoài khơi · dự kiến về <b>Ngày '+v.due+'</b> (lãi +15%→+35%, gặp bão có thể hòa vốn hoặc -10%).'}</small></div><div class="tide-actions">${vReady?`<button class="hf-btn hf-btn-green" onclick="FishEconomy.claimNoir()">💰 Nhận kết quả chuyến hàng</button>`:''}</div>`:`<div class="tide-bm-head"><h3>🏴‍☠️ Góp Vốn Chuyến Hàng Chợ Đen</h3><small>Gửi vốn 2 ngày cho Noir đi đánh hàng · lời +15%→+35% (xui gặp bão/hải tặc: hòa vốn hoặc -10%)</small></div><div class="tide-actions">${INVEST_AMTS.map(n=>`<button class="hf-btn hf-btn-green" onclick="FishEconomy.investNoir(${n})" ${a.cash<n?'disabled':''}><img src="ui/hf/coin.png" alt="">Góp ${FishEconomy.fmt(n)}</button>`).join('')}</div>`);
   const bmHtml=bmOpen?`<div class="tide-bm-head"><h3>🏴‍☠️ Chợ Đen Hôm Nay (Ngày ${day()})</h3><small>Hàng xịn đột biến hiếm · Sẵn Lv.2 · Mỗi con 1 lượt</small></div><div class="tide-bm-grid">${bm.map(o=>`<article class="tide-bm-card"><img src="${SPECIES[o.id].iconUrl}" alt=""><div><b>${SPECIES[o.id].profile.vi} ${o.gender==='M'?'♂ Đực':'♀ Cái'}</b><small class="tide-bm-tag">🎨 ${o.tint.label} · Lv.2</small><small>Cỡ ${Math.round(o.size*100)}% · Tốc ${Math.round(o.speed*100)}% · Kháng ${Math.round(o.immune*100)}%</small><button class="hf-btn hf-btn-yellow hf-btn-sm" onclick="FishEconomy.buyBlackMarket(${o.i})" ${o.bought||a.cash<o.price||!FishEconomy.canAdd(o.id)?'disabled':''}>${o.bought?'Đã bán':'<img src="ui/hf/coin.png" alt="">'+FishEconomy.fmt(o.price)+' · Mua'}</button></div></article>`).join('')}</div>`:`<div class="tide-bm-closed">🏴‍☠️ Chợ Đen đang đóng — Lô cá hiếm tiếp theo mở vào <b>Ngày ${nextBlackMarketDay()}</b> (chu kỳ 3 ngày).</div>`;
   el('tideLoanBody').innerHTML=loanHtml+voyHtml+bmHtml;}}
 }
 function reset(){shopKey=debtKey='';skyDay=-1;}
 window.Tides={active,dayLength,weather,forecast,temperature,state,offers,apply,isBlackMarketOpen,nextBlackMarketDay,blackOffers,applyBlackMarket,valid,borrow,repay,invest,claimInvest,accrue,collect,ui,reset,RATE};
})();
