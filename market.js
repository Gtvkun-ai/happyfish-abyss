'use strict';
// Daily open market with per-species oversupply, global flood crash, pre-Boss panic tax, and clean-tank bonus.
(() => {
 const day=()=>Math.max(1,Math.floor(world.dayCount||1));
 const ids=()=>Object.keys(SPECIES).map(Number).sort((a,b)=>a-b);
 const hash=(x)=>{const v=Math.sin(x*12.9898+78.233)*43758.5453;return v-Math.floor(v);};
 function state(a){window.Civilization?.syncMarket(a);const d=day();if(!a.trade||a.trade.day!==d||typeof a.trade.flow!=='object'||!a.trade.flow){a.trade={day:d,flow:{},totalSold:0,specialBought:false};}if(!Number.isFinite(a.trade.totalSold))a.trade.totalSold=0;return a.trade;}
 function offer(a){const d=day(),all=ids(),trade=state(a);if(!all.length)return null;const id=all[Math.floor(hash(d*7)*all.length)],tint=RARE_TINTS[Math.floor(hash(d*11)*RARE_TINTS.length)];return {id,tint,day:d,bought:!!trade.specialBought,price:Math.round(FishEconomy.price(id)*2.65/5)*5};}
 function demand(){const all=ids(),d=day();return {id:all[Math.floor(hash(d*17+4)*all.length)],color:RARE_TINTS[Math.floor(hash(d*23)*RARE_TINTS.length)].label};}
 function record(a,id,amount){const t=state(a);t.flow[id]=clamp((Number(t.flow[id])||0)+amount,-8,30);if(amount>0)t.totalSold=Math.min(200,(Number(t.totalSold)||0)+amount);}
 function isPanic(a){
  if(!window.FishEconomy?.active?.()||world.eventState?.active)return false;
  const cd=world.disaster?.cooldown??999;
  const nxt=a?.nextEvent;
  if(cd>35||!nxt)return false;
  return (typeof isRaidEvent==='function'&&isRaidEvent(nxt))||(typeof isMajorDangerEvent==='function'&&isMajorDangerEvent(nxt));
 }
 function isPrime(a){
  if(!window.FishEconomy?.active?.()||isPanic(a))return false;
  const cap=FishEconomy.capacity?.()||48;
  return FishEconomy.load()<=cap*.85&&(world.nh3||0)<20;
 }
 function status(a){
  const t=state(a),total=Number(t.totalSold)||0;
  const globalRate=total>6?clamp(1-(total-6)*.05,.55,1):1;
  const panic=isPanic(a),prime=isPrime(a);
  const cap=window.FishEconomy?.capacity?.()||48,ld=window.FishEconomy?.load?.()||0;
  return {totalSold:total,globalRate,globalPct:Math.round(globalRate*100),isPanic:panic,isPrime:prime,overCap:ld>cap,load:ld,cap,loadPct:Math.round((ld/Math.max(1,cap))*100)};
 }
 function multiplier(a,id){const flow=Number(state(a).flow[id])||0;return clamp(1-flow*.045,.55,1.25)*(window.Civilization?.multiplier(id)??1);}
 function speciesRate(a,id,extraSpecies=0){const flow=(Number(state(a).flow[id])||0)+extraSpecies;return clamp(1-flow*.08,.35,1.15);}
 function sale(a,f,extraSpecies=0,extraTotal=0){
  const d=demand(),t=state(a);
  const spR=speciesRate(a,f.id,extraSpecies);
  const tot=(Number(t.totalSold)||0)+extraTotal;
  const glR=tot>6?clamp(1-(tot-6)*.05,.55,1):1;
  const mktR=Math.max(.20,spR*glR);
  const panicR=isPanic(a)?.60:1;
  const primeR=isPrime(a)?1.15:1;
  const rare=f.genes.colorLabel===d.color;
  const seasonal=window.LivingSeasons?.sale(f,(Number(t.flow[f.id])||0)+extraSpecies,tot)??1;
  return seasonal*(window.Civilization?.multiplier(f.id)??1)*mktR*panicR*primeR*(rare?1.6:f.id===d.id?1.25:1);
 }
 function apply(f,o){f.genes.colorLabel=o.tint.label;f.genes.tint=[...o.tint.rgb];f.genes.mutations=[...new Set([...f.genes.mutations,'Màu '+o.tint.label])];f.genes.immuneGene=Math.max(f.genes.immuneGene,1.35);f.genes.speedGene=Math.max(f.genes.speedGene,1.18);f.speedMul=f.genes.speedGene;f.gender=o.day%2?'F':'M';}
 let last='';
 function ui(a){const n=document.getElementById('ecoMarketBody');if(!n||!document.getElementById('ecoMarket')?.open)return;const d=demand(),t=state(a),st=status(a),key=JSON.stringify([t,st.isPanic,st.isPrime,a.cash,world.fishes.length,world.eggs.length]);if(last===key)return;last=key;const dp=SPECIES[d.id]?.profile;const flow=Object.entries(t.flow).filter(([id,v])=>SPECIES[id]&&v>0).sort((a,b)=>b[1]-a[1]).slice(0,5);n.innerHTML=`<p class="lw-kicker">NGÀY ${day()} · THƯƠNG NHÂN THU MUA GIÁ CAO</p><p>Màu <b>${d.color}</b> <b>+60%</b> giá bán, hoặc <b>${dp?.vi||'cá phổ thông'}</b> <b>+25%</b>. Giữ bể dưới 85% tải &amp; nước sạch thưởng <b>+15%</b>.</p><p class="lw-kicker">TÌNH TRẠNG CHỢ (ĐÃ BÁN ${st.totalSold} CON · GIÁ CHUNG ${st.globalPct}%)</p>${st.isPanic?'<p style="color:#f87171"><b>🚨 Biển sắp động — thương nhân ép giá bán tháo -40%!</b></p>':''}${flow.length?flow.map(([id,v])=>`<div class="lw-market-row"><span>${SPECIES[id].profile.vi}</span><b>−${Math.round((1-speciesRate(a,id))*100)}%</b></div>`).join(''):'<p>Chưa có loài dư cung.</p>'}<small>${window.LivingSeasons?.active()&&['autumn','winter'].includes(LivingSeasons.current().id)?'Mùa này cá trưởng thành ít dư cung có thưởng giá tới '+(LivingSeasons.current().id==='winter'?30:20)+'%. ' : ''}Bán quá 6 con/ngày hoặc bán trùng 1 loài nhiều lần sẽ làm sập giá xuống sàn thanh lý 20%. Giá hồi phục sang ngày mới.</small>`;}
 window.FishMarket={state,offer,demand,record,multiplier,speciesRate,isPanic,isPrime,status,sale,apply,ui,resetUI:()=>{last='';}};
})();
