'use strict';
// Daily open market. Supply shock is per species, not a progression lock.
(() => {
 const day=()=>Math.max(1,Math.floor(world.dayCount||1));
 const ids=()=>Object.keys(SPECIES).map(Number).sort((a,b)=>a-b);
 const hash=(x)=>{const v=Math.sin(x*12.9898+78.233)*43758.5453;return v-Math.floor(v);};
 function state(a){const d=day();if(!a.trade||a.trade.day!==d||typeof a.trade.flow!=='object'||!a.trade.flow){a.trade={day:d,flow:{},specialBought:false};}return a.trade;}
 function offer(a){const d=day(),all=ids(),trade=state(a);if(!all.length)return null;const id=all[Math.floor(hash(d*7)*all.length)],tint=RARE_TINTS[Math.floor(hash(d*11)*RARE_TINTS.length)];return {id,tint,day:d,bought:!!trade.specialBought,price:Math.round(FishEconomy.price(id)*2.65/5)*5};}
 function demand(){const all=ids(),d=day();return {id:all[Math.floor(hash(d*17+4)*all.length)],color:RARE_TINTS[Math.floor(hash(d*23)*RARE_TINTS.length)].label};}
 function record(a,id,amount){const t=state(a);t.flow[id]=clamp((Number(t.flow[id])||0)+amount,-8,20);}
 function multiplier(a,id){const flow=Number(state(a).flow[id])||0;return clamp(1-flow*.045,.55,1.25);}
 function sale(a,f){const d=demand(),t=state(a),flow=Number(t.flow[f.id])||0;const rare=f.genes.colorLabel===d.color;return clamp(1-flow*.06,.4,1.15)*(rare?1.6:f.id===d.id?1.25:1);}
 function apply(f,o){f.genes.colorLabel=o.tint.label;f.genes.tint=[...o.tint.rgb];f.genes.mutations=[...new Set([...f.genes.mutations,'Màu '+o.tint.label])];f.genes.immuneGene=Math.max(f.genes.immuneGene,1.35);f.genes.speedGene=Math.max(f.genes.speedGene,1.18);f.speedMul=f.genes.speedGene;f.gender=o.day%2?'F':'M';}
 let last='';
 function ui(a){const n=document.getElementById('ecoMarketBody');if(!n||!document.getElementById('ecoMarket')?.open)return;const o=offer(a),d=demand();if(!o)return;const t=state(a),key=JSON.stringify([t,a.cash,world.fishes.length,world.eggs.length]);if(last===key)return;last=key;const p=SPECIES[o.id].profile,dp=SPECIES[d.id]?.profile;const flow=Object.entries(t.flow).filter(([id,v])=>SPECIES[id]&&v>0).sort((a,b)=>b[1]-a[1]).slice(0,5);n.innerHTML=`<p class="lw-kicker">NGÀY ${day()} · THƯƠNG NHÂN VỰC SÂU</p><div class="lw-offer"><img class="hf-new-tag" src="ui/hf/new_ribbon.png" alt=""><img src="${SPECIES[o.id].iconUrl}" alt=""><div><b>${p.vi} · ${o.tint.label}</b><small>Kháng ≥135% · Tốc ≥118% · ${o.day%2?'♀ Cái':'♂ Đực'} · 1 cá/ngày</small><button class="hf-btn hf-btn-green" onclick="FishEconomy.buySpecial()" ${o.bought||a.cash<o.price?'disabled':''}>${o.bought?'Đã bán hết':'<img src="ui/hf/coin.png" alt="">'+FishEconomy.fmt(o.price)+' · Mua cá hiếm'}</button></div></div><p class="lw-kicker">THƯƠNG NHÂN THU MUA GIÁ CAO</p><p>Màu <b>${d.color}</b> <b>+60%</b> giá bán, hoặc <b>${dp?.vi||'cá phổ thông'}</b> <b>+25%</b>. Không cộng dồn hai ưu đãi.</p><p class="lw-kicker">DƯ CUNG TRONG NGÀY</p>${flow.length?flow.map(([id,v])=>`<div class="lw-market-row"><span>${SPECIES[id].profile.vi}</span><b>−${Math.round((1-clamp(1-v*.06,.4,1.15))*100)}%</b></div>`).join(''):'<p>Chưa có loài dư cung.</p>'}<small>Cá thường vẫn luôn có bán. Giá hồi phục khi sang ngày mới (${window.Tides?.dayLength()??72} giây mô phỏng).</small>`;}
 window.FishMarket={state,offer,demand,record,multiplier,sale,apply,ui,resetUI:()=>{last='';}};
})();
