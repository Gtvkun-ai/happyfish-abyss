'use strict';
// Sanctuary economy is separate from the original free sandbox and LIVE.
(() => {
  const params = new URLSearchParams(location.search);
  const enabled = params.get('mode') !== 'sandbox' && params.get('live') !== '1';
  const GUEST_KEY = 'happyfish_abyss_guest_s2_v1';
  let KEY = GUEST_KEY;
  function setSaveOwner(id) { KEY = id ? 'happyfish_abyss_account_s2_v1:' + String(id) : GUEST_KEY; window.dexSetSaveOwner?.(id); }
  const COST = {feed: 5, meat: 12, water: 25, medicine: 35, deepClean: 500, kelp: 280, insects: 20};
  const BASE = {prey:65, support:90, bottom:145, fighter:240, predator:360};
  const WEIGHT = {prey:0.8, support:0.8, bottom:1.2, fighter:1.8, predator:2.8};
  const HARD_CAP = 100;
  const UPGRADE_MAX = 3;
  const UPGRADE_COST = [600, 1800, 4500];
  const UPGRADE_DEFS = {
    cave: { name: '🪨 Gia cố Hang đá', desc: 'Giấy phép kỹ thuật chung: hồi +2.2 HP/s khi núp; giảm thêm sát thương. Gia cố từng hang ở menu Địa hình sống.' },
    net: { name: '🚢 Nâng cấp Tàu Ngầm', desc: 'Tăng O₂ lặn (16→38s), khoang chứa (1→4 món), đèn pha, giáp & mở Tầng Chạng Vạng (Lv.1) · Đáy Vực (Lv.2) · Đáy Siêu Sâu (Lv.3). Tối đa 1 chuyến/ngày.' },
  };
  const firstEvent = 'rescue_drifter';
  const fresh = () => ({cash:1500, earned:0, spent:0, sold:0, bought:0, wins:0, defeats:0, recovery:0, nextBill:30, nextEvent:firstEvent, lastSupport:-100, lastCast:-999, castDay:1, castsToday:0, marketDay:1, upgrades:{cave:0,net:0}, soulPearls:0, fallenFavs:[], treasures:{}, ecoPets:[], aeration:{rank:0,equipped:0,heartWins:0,nextRescue:0}});
  let account = fresh(), ready = false, restoring = false, storageOK = true, lastSave = 0, noticeUntil = 0, statusUntil = 0, lastUI = -1000;
  let saveBlocked = false;
  let visiting = false;
  const active = () => enabled && !world.live?.active;
  const fmt = n => Math.round(n).toLocaleString('vi-VN') + ' xu';
  const el = id => document.getElementById(id);
  const profile = id => SPECIES[id]?.profile || window.FISH_BUNDLE?.find(e=>String(e.id)===String(id))?.profile;
  function price(id) {
    const p = profile(id); if(!p) return Infinity;
    return Math.max(45, Math.round((BASE[p.group] + p.hp*.35 + p.atk*2) / 5)*5);
  }
  function market(id) {
    // All species stay purchasable; prices rotate once per simulated day.
    const day = Math.max(1, world.dayCount || 1);
    const n = Math.sin(Number(id)*.173 + day*9.37)*43758.5453;
    return Math.round(price(id) * (.9+(n-Math.floor(n))*.25)*(window.FishMarket?.multiplier(account,id)??1)/5)*5;
  }
  function sellPrice(f, extraSpecies = 0, extraTotal = 0) {
    const g=f.genes, lv=clamp(f.level||1,1,5);
    const condition=clamp(f.hp/Math.max(1,f.maxHp),0,1)*.5+.5;
    const gene=1+Math.max(0,(g.sizeGene-1)*.5+(g.speedGene-1)*.4+(g.immuneGene-1)*.25);
    const mutation=1+Math.min(3,g.mutations?.length||0)*.28+(g.colorLabel?.length? .75:0);
    const maturity=clamp(f.growth,.25,1.35);
    const lineage=1+Math.min(8,f.generation||0)*.08;
    const stuntMul=f.stunted?.35:1;
    const mktMul=(window.FishMarket?.sale(account,f,extraSpecies,extraTotal)??1)*(window.Civilization?.saleBonus(f)??1);
    return Math.max(1,Math.floor(price(f.id)*.52*maturity*condition*gene*mutation*lineage*(1+(lv-1)*.42)*(f.generation>0?1.25:1)*stuntMul*mktMul*(1+(window.EcoDynamics?.premium(g)||0))));
  }
  function simulateBatchSell(list) {
    const spCounts = new Map();
    let realTotal = 0, normalTotal = 0, idx = 0;
    for (const f of list) {
      const c = spCounts.get(f.id) || 0;
      realTotal += sellPrice(f, c, idx);
      // Compare against clean 1.0x market baseline (still respecting stunted)
      const g = f.genes, lv = clamp(f.level || 1, 1, 5);
      const condition = clamp(f.hp / Math.max(1, f.maxHp), 0, 1) * .5 + .5;
      const gene = 1 + Math.max(0, (g.sizeGene - 1) * .5 + (g.speedGene - 1) * .4 + (g.immuneGene - 1) * .25);
      const mutation = 1 + Math.min(3, g.mutations?.length || 0) * .28 + (g.colorLabel?.length ? .75 : 0);
      const maturity = clamp(f.growth, .25, 1.35);
      const lineage = 1 + Math.min(8, f.generation || 0) * .08;
      normalTotal += Math.max(1, Math.floor(price(f.id) * .52 * maturity * condition * gene * mutation * lineage * (1 + (lv - 1) * .42) * (f.generation > 0 ? 1.25 : 1) * (f.stunted ? .35 : 1) * (1+(window.EcoDynamics?.premium(g)||0))));
      spCounts.set(f.id, c + 1);
      idx++;
    }
    const lossPct = normalTotal > 0 ? Math.max(0, Math.round((1 - realTotal / normalTotal) * 100)) : 0;
    return { realTotal, normalTotal, lossPct };
  }
  function weight(id,growth=1){const p=profile(id);return (WEIGHT[p?.group]||1)*clamp(growth,.6,1.4);}
  let loadCacheKey='', loadCacheVal=0, capCacheKey='', capCacheVal=48;
  function load(){
    const k=`${world.timeSec}|${world.fishes.length}|${world.eggs.length}`;
    if(k===loadCacheKey)return loadCacheVal;
    loadCacheKey=k;
    let n=0;
    for(let i=0;i<world.fishes.length;i++){const f=world.fishes[i];n+=weight(f.id,f.growth>1?f.growth:1);}
    for(let i=0;i<world.eggs.length;i++){n+=weight(world.eggs[i].id);}
    return (loadCacheVal=n);
  }
  function upgradeLevel(k){if(!active()||!ready)return 0;return clamp(Number(account.upgrades?.[k])||0,0,UPGRADE_MAX);}
  function upgrade(k){
    if(!active()||!ready||!UPGRADE_DEFS[k])return false;
    if(!account.upgrades||typeof account.upgrades!=='object')account.upgrades={cave:0,net:0};
    const cur=upgradeLevel(k);if(cur>=UPGRADE_MAX)return reject('Đã đạt cấp tối đa');
    const cost=UPGRADE_COST[cur];if(!spend(cost,UPGRADE_DEFS[k].name+' Lv.'+(cur+1)))return false;
    account.upgrades[k]=cur+1;if(k==='cave')window.LivingTerrain?.sync(true);addLog('🛠️ Nâng cấp <b>'+UPGRADE_DEFS[k].name+' Lv.'+(cur+1)+'</b>!','birth');soundEffect('birth');refresh();save();return true;
  }
  function capacity(){
    const k=`${world.timeSec}|${world.bgId}|${world.biofilter||0}|${world.bubbler?1:0}|${world.kelps.length}`;
    if(k===capCacheKey)return capCacheVal;
    capCacheKey=k;
    return (capCacheVal=48+(window.LivingWorld?.map().capacity??0)+(world.biofilter||0)*.18+((window.Aeration?.running()??world.bubbler)?8:0)+(window.Reef?.totals().capacity??Math.min(12,world.kelps.filter(x=>x.hp>25).length*1.5)));
  }
  function canAdd(id,growth=1){return !active()||restoring||((world.fishes.length+world.eggs.length<HARD_CAP)&&load()+weight(id,Math.max(1,growth))<=capacity()+.00001);}
  function canAddBatch(records){
    if(!active()||restoring)return true;
    const arr=Array.isArray(records)?records.filter(Boolean):[];
    if(!arr.length)return false;
    if(world.fishes.length+world.eggs.length+arr.length>HARD_CAP)return false;
    const addLoad=arr.reduce((s,r)=>s+weight(r.id,Math.max(1,r.growth||1)),0);
    return load()+addLoad<=capacity()+.00001;
  }
  function notice(s){const now=performance.now(),n=el('ecoNotice');if(n){n.textContent=s;noticeUntil=now+5000;}statusUntil=Math.max(statusUntil,now+5000);el('ecoStatus')?.classList.remove('eco-idle-hide');}
  function reject(s){notice(s);addPopup(world.cam.x,WATER_TOP+48,s,'#fbbf24');return false;}
  function spend(n,what){if(!Number.isFinite(n)||n<0||visiting)return false;if(!active()||restoring)return true;if(!ready)return false;if(account.cash<n)return reject('Thiếu '+fmt(n)+' · '+what);account.cash-=n;account.spent+=n;notice('−'+fmt(n)+' · '+what);refresh();return true;}
  function credit(n,what){if(!Number.isFinite(n)||n<0||n>1e12||visiting)return false;account.cash+=n;account.earned+=n;notice('+'+fmt(n)+' · '+what);refresh();}
  function buy(id,x,y,growth=1,logSpawn=true){
    if(!active())return spawnFish(id,x,y,growth,logSpawn);
    if(!ready)return null;
    if(!canAdd(id,growth)){reject('Bể đã đầy tải sinh học');return null;}
    const cost=market(id);if(!Number.isFinite(cost)||account.cash<cost){reject('Không đủ tiền mua cá');return null;}
    const f=spawnFish(id,x,y,growth,logSpawn);if(!f)return null;
    spend(cost,'Mua '+f.p.vi);account.bought++;window.FishMarket?.record(account,id,-1);if(window.FishMarket)buildDock();save();return f;
  }
  function buySpecial(){
    if(!active()||!ready||!window.FishMarket)return null;
    const o=FishMarket.offer(account);if(!o||o.bought)return reject('Thương nhân đã bán hết cá hiếm hôm nay');
    if(!canAdd(o.id)||account.cash<o.price)return reject('Không đủ tiền hoặc tải sinh học');
    const f=spawnFish(o.id,undefined,undefined,1,false,null,null,true);if(!f)return null;FishMarket.apply(f,o);FishMarket.state(account).specialBought=true;
    spend(o.price,'Mua cá hiếm '+f.p.vi);account.bought++;window.dexEncounter?.(f);save();refresh();return f;
  }
  function buyBreeder(i){
    if(!active()||!ready||!window.Tides)return null;
    const o=Tides.offers(account).find(x=>x.i===i);if(!o||o.bought)return reject('Hôm nay đã bán cá này');
    if(!canAdd(o.id)||account.cash<o.price)return reject('Không đủ tiền hoặc tải sinh học');
    const f=spawnFish(o.id,undefined,undefined,1,false,null,null,true);if(!f)return null;
    Tides.apply(f,o);Tides.state(account).bought.push(i);spend(o.price,'Mua cá giống '+f.p.vi);account.bought++;window.FishMarket?.record(account,o.id,-1);window.dexEncounter?.(f);buildDock();updateSidebarUI();save();return f;
  }
  function buyBlackMarket(i){
    if(!active()||!ready||!window.Tides||!Tides.isBlackMarketOpen())return reject('Chợ Đen hiện đang đóng');
    const o=Tides.blackOffers(account).find(x=>x.i===i);if(!o||o.bought)return reject('Hôm nay đã bán hết hàng này');
    if(!canAdd(o.id)||account.cash<o.price)return reject('Không đủ tiền hoặc tải sinh học');
    const f=spawnFish(o.id,undefined,undefined,1,false,null,null,true);if(!f)return null;
    Tides.applyBlackMarket(f,o);Tides.state(account).bmBought.push(i);spend(o.price,'Chợ Đen · '+f.p.vi);account.bought++;window.dexEncounter?.(f);updateSidebarUI();refresh();save();return f;
  }
  function takeLoan(n){if(!active()||!ready||!window.Tides||![500,1000,2000].includes(n)||Tides.state(account).debt)return false;
    if(!confirm('Vay '+fmt(n)+'? Lãi 25% gốc mỗi ngày mô phỏng, hạn sau 2 ngày. Quá hạn có thể mất cá.'))return false;
    if(!Tides.borrow(account,n))return false;notice('Noir cho vay '+fmt(n));refresh();save();return true;
  }
  function repayLoan(n){if(!active()||!ready||!window.Tides)return 0;const paid=Tides.repay(account,n);if(paid){notice('Trả nợ '+fmt(paid));refresh();save();}return paid;}
  function investNoir(n){if(!active()||!ready||!window.Tides)return false;if(!Tides.invest(account,n))return reject('Không đủ xu hoặc đang có giao dịch với Noir');notice('🏴‍☠️ Đã góp '+fmt(n)+' vào chuyến hàng Chợ Đen (về sau 2 ngày)');addLog('🏴‍☠️ Góp '+fmt(n)+' cho Noir đánh chuyến hàng Chợ Đen.','env');refresh();save();return true;}
  function claimNoir(){if(!active()||!ready||!window.Tides)return null;const res=Tides.claimInvest(account);if(!res)return reject('Chuyến hàng chưa cập bến');const msg=`🏴‍☠️ Chuyến hàng Noir: ${res.tag} · thu về ${fmt(res.payout)}`;notice(msg);addLog(msg,res.delta>=0?'birth':'env');refresh();save();return res;}
  function seizeFish(f){if(!world.fishes.includes(f)||f.isBoss||f.isKeeper)return false;window.Ecosystem?.lost(f,null,'bị Noir tịch thu');world.fishes.splice(world.fishes.indexOf(f),1);
    for(const c of world.caves)if(c.ownerUid===f.uid)c.ownerUid=null;
    if(world.selectedUid===f.uid)world.selectedUid=null;if(world.cam.followUid===f.uid)world.cam.followUid=null;
    if(!world.fishes.some(a=>a.lineage===f.lineage)&&!world.eggs.some(e=>e.parent.lineage===f.lineage)){const l=world.lineages.get(f.lineage);if(l)l.ended=world.timeSec;}
    addLog('Noir tịch thu <b>'+f.p.vi+'</b> để trả nợ.','env');updateSidebarUI();return true;
  }
  function removeFishForSale(f) {
    const idx = world.fishes.indexOf(f);
    if (idx < 0) return false;
    window.Ecosystem?.lost(f,null,'được bán khỏi bể');
    world.fishes.splice(idx, 1);
    for (const c of world.caves) if (c.ownerUid === f.uid) c.ownerUid = null;
    if (world.selectedUid === f.uid) world.selectedUid = null;
    if (world.cam.followUid === f.uid) world.cam.followUid = null;
    if (!world.fishes.some(a => a.lineage === f.lineage) && !world.eggs.some(e => e.parent.lineage === f.lineage)) {
      const line = world.lineages.get(f.lineage);
      if (line) line.ended = world.timeSec;
    }
    window.FishMarket?.record(account, f.id, 1);
    return true;
  }
  function tradeBatch(uids,reward,reason){
    if(!active()||!ready||restoring||(world.eventState?.active&&isRaidEvent())||!Array.isArray(uids)||!uids.length||new Set(uids).size!==uids.length||!Number.isSafeInteger(reward)||reward<0)return false;
    const list=uids.map(uid=>world.fishes.find(f=>f.uid===uid));
    if(list.some(f=>!f||f.isBoss||f.isKeeper||f.favorite||f.hp<=0))return false;
    for(const f of list)removeFishForSale(f);
    account.sold+=list.length;credit(reward,reason);buildDock();updateSidebarUI();return true;
  }
  function hfConfirm(msg, onOk, opts = {}) {
    const dlg = el('hfConfirmModal');
    const useCustom = typeof HTMLDialogElement !== 'undefined' && dlg && typeof dlg.showModal === 'function';
    if (!useCustom) {
      return typeof confirm === 'function' ? (confirm(msg) ? (onOk(), true) : false) : (onOk(), true);
    }
    const titleEl = el('hfConfirmTitle'), bodyEl = el('hfConfirmBody'), okBtn = el('hfConfirmOk'), cancelBtn = el('hfConfirmCancel');
    if (titleEl) titleEl.textContent = opts.title || '🔔 Xác nhận thao tác';
    if (bodyEl) {
      const safeLines = String(msg || '').split('\n').filter(Boolean).map(line => {
        const s = line.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
        return s.startsWith('⚠') ? `<p class="hf-cfm-warn">${s}</p>` : `<p>${s}</p>`;
      }).join('');
      bodyEl.innerHTML = safeLines;
    }
    if (okBtn) {
      okBtn.textContent = opts.okText || 'Xác nhận';
      okBtn.className = 'hf-btn ' + (opts.danger ? 'hf-btn-red' : 'hf-btn-green');
      okBtn.onclick = () => { dlg.close(); onOk(); };
    }
    if (cancelBtn) {
      cancelBtn.textContent = opts.cancelText || 'Hủy';
      cancelBtn.onclick = () => dlg.close();
    }
    if (!dlg.open) dlg.showModal();
    return true;
  }
  window.hfConfirm = hfConfirm;

  function sell(uid, skipConfirm = false) {
    if (!active() || !ready) return false;
    if (world.eventState?.active && isRaidEvent()) return reject('Không thể bán cá khi đang Raid!');
    const f = world.fishes.find(a => a.uid === uid); if (!f || f.isBoss || f.isKeeper) return false;
    if (f.favorite) return reject('Cá ưa thích đang khóa bán — bỏ ⭐ trước nếu muốn bán!');
    const value = sellPrice(f);
    const needBreedWarn = !!(window.Civilization && !Civilization.surplus(Civilization.reservePairs()).has(f.uid));
    const doSell = () => {
      if (!world.fishes.includes(f) || !removeFishForSale(f)) return false;
      if (window.FishMarket) buildDock();
      account.sold++; credit(value, 'Bán ' + f.p.vi); addLog('💰 Đã bán <b>' + f.p.vi + '</b> · ' + fmt(value), 'birth'); updateSidebarUI(); save();
      renderSellModal(false);
      return true;
    };
    if (skipConfirm && !needBreedWarn) return doSell();
    const msg = 'Bán ' + f.name + ' · ' + f.p.vi + '\nGiá thực nhận: ' + fmt(value) + (needBreedWarn ? '\n⚠️ Cá này thuộc nhóm giữ giống hoặc có thành tích — bán có thể mất dòng giống!' : '');
    return hfConfirm(msg, doSell, { title: '💰 Xác nhận bán cá', okText: 'Bán · +' + fmt(value), danger: needBreedWarn });
  }
  let sellFilter = 'all', sellSort = 'priceDesc', keepPairs = 1, sellBatchQty = 6, sellSpeciesId = 'all', lastSellKey = '';
  function demandMatch(f) {
    const d = window.FishMarket?.demand?.();
    if (!d) return null;
    if (f.genes.colorLabel && f.genes.colorLabel === d.color) return { pct: 60, label: 'Màu +' + 60 + '%' };
    if (f.id === d.id) return { pct: 25, label: 'Loài +25%' };
    return null;
  }
  function extraUidSet() {
    if(window.Civilization)return Civilization.surplus(Civilization.reservePairs());
    const bySpecies = new Map();
    for (const f of world.fishes) {
      if (f.isBoss || f.isKeeper) continue;
      if (!bySpecies.has(f.id)) bySpecies.set(f.id, []);
      bySpecies.get(f.id).push(f);
    }
    const set = new Set();
    for (const list of bySpecies.values()) {
      if (list.length <= 1) continue;
      list.sort((a, b) => (b.favorite ? 1 : 0) - (a.favorite ? 1 : 0) || (b.genes.colorLabel ? 1 : 0) - (a.genes.colorLabel ? 1 : 0) || (b.level || 1) - (a.level || 1) || (b.kills || 0) - (a.kills || 0) || (b.hp || 0) - (a.hp || 0));
      const keep = new Set();
      let mCnt = 0, fCnt = 0;
      for (const f of list) {
        if (f.gender === 'F' && fCnt < keepPairs) { keep.add(f.uid); fCnt++; }
        else if (f.gender !== 'F' && mCnt < keepPairs) { keep.add(f.uid); mCnt++; }
      }
      if (!keep.size) keep.add(list[0].uid);
      for (const f of list) {
        if (keep.has(f.uid)) continue;
        if (!f.favorite && f.kills < 2 && (f.level || 1) < 3) set.add(f.uid);
      }
    }
    return set;
  }
  function orderedExtras(speciesId = sellSpeciesId) {
    const extraSet = extraUidSet();
    const list = world.fishes.filter(f => extraSet.has(f.uid) && (speciesId === 'all' || String(f.id) === String(speciesId)));
    list.sort((a, b) => sellSort === 'priceAsc' ? sellPrice(a) - sellPrice(b) : sellPrice(b) - sellPrice(a));
    return list;
  }
  function extraSpeciesSummary() {
    const extraSet = extraUidSet();
    const map = new Map();
    for (const f of world.fishes) {
      if (!extraSet.has(f.uid)) continue;
      if (!map.has(f.id)) map.set(f.id, { id: f.id, name: f.p.vi, extra: 0, total: 0 });
      map.get(f.id).extra++;
    }
    for (const f of world.fishes) {
      if (!f.isBoss && !f.isKeeper && map.has(f.id)) map.get(f.id).total++;
    }
    return [...map.values()].sort((a, b) => b.extra - a.extra || b.total - a.total);
  }
  function setSellSpecies(id) {
    sellSpeciesId = String(id || 'all');
    const list = orderedExtras(sellSpeciesId);
    sellBatchQty = Math.min(Math.max(1, list.length), Math.max(1, Math.min(6, list.length)));
    renderSellModal(true);
  }
  function updateSliderReadout(qty) {
    const list = orderedExtras();
    const n = clamp(Math.floor(Number(qty) || 1), 1, Math.max(1, list.length));
    sellBatchQty = n;
    const picked = list.slice(0, n);
    const sim = simulateBatchSell(picked);
    const mSt = window.FishMarket?.status?.(account) || { isPanic: false, totalSold: 0 };
    const spName = sellSpeciesId === 'all' ? 'cá dư thừa' : (SPECIES[sellSpeciesId]?.profile?.vi || 'loài đã chọn');
    const meter = el('hfSliderMeter'), lbl = el('hfSliderLbl'), btn = el('hfSliderBtn'), bar = el('hfSliderBar');
    if (lbl) lbl.innerHTML = `Xả riêng <b>${spName}</b>: <b>${picked.length}/${list.length} con</b>`;
    if (meter) {
      const cls = mSt.isPanic || sim.lossPct >= 22 ? 'bad' : (sim.lossPct >= 8 ? 'warn' : 'good');
      const txt = mSt.isPanic
        ? `🚨 Ép giá trước Boss (-40%) · Thực nhận ${fmt(sim.realTotal)}`
        : sim.lossPct >= 22
          ? `🔴 Sập giá chợ (-${sim.lossPct}%) · Mất ${fmt(Math.max(0, sim.normalTotal - sim.realTotal))}`
          : sim.lossPct >= 8
            ? `🟡 Hơi dư cung (-${sim.lossPct}%) · Thực nhận ${fmt(sim.realTotal)}`
            : `🟢 Giá đẹp (${100 - sim.lossPct}%) · Không sập giá!`;
      meter.className = 'hf-sl-meter ' + cls;
      meter.textContent = txt;
    }
    if (bar) {
      const pct = Math.max(8, Math.min(100, 100 - sim.lossPct));
      bar.style.width = pct + '%';
      bar.style.background = mSt.isPanic || sim.lossPct >= 22 ? '#ef4444' : (sim.lossPct >= 8 ? '#f59e0b' : '#10b981');
    }
    if (btn) {
      btn.className = 'hf-btn ' + (mSt.isPanic || sim.lossPct >= 22 ? 'hf-btn-red' : (sim.lossPct >= 8 ? 'hf-btn-yellow' : 'hf-btn-green'));
      btn.textContent = `💰 Bán ${picked.length} ${sellSpeciesId === 'all' ? 'con' : spName} · +${fmt(sim.realTotal)}`;
    }
  }
  function setSellBatch(qty) {
    const inp = el('hfSellRange');
    if (inp) inp.value = String(qty);
    updateSliderReadout(qty);
  }
  function sellExtras(countOverride = null) {
    if (!active() || !ready) return false;
    if (world.eventState?.active && isRaidEvent()) return reject('Không thể bán cá khi đang Raid!');
    const fullList = orderedExtras();
    if (!fullList.length) return reject('Không có cá dư thừa để bán nhanh');
    const takeN = countOverride != null ? clamp(Math.floor(Number(countOverride)), 1, fullList.length) : clamp(sellBatchQty, 1, fullList.length);
    const list = fullList.slice(0, takeN);
    const sim = simulateBatchSell(list);
    const spLabel = sellSpeciesId === 'all' ? 'cá dư thừa' : (SPECIES[sellSpeciesId]?.profile?.vi || 'cá dư thừa');
    const warnLine = sim.lossPct >= 15
      ? `\n⚠️ Lưu ý: Xả ${list.length} con lúc này bị tụt ~${sim.lossPct}% do ngập chợ!`
      : '';
    const doBatch = () => {
      let soldN = 0, earned = 0;
      for (const f of list) {
        if (!world.fishes.includes(f)) continue;
        const v = sellPrice(f);
        if (removeFishForSale(f)) { soldN++; earned += v; }
      }
      if (soldN > 0) {
        if (window.FishMarket) buildDock();
        account.sold += soldN; credit(earned, 'Bán ' + soldN + ' ' + spLabel);
        addLog('💰 Đã bán <b>' + soldN + ' ' + spLabel + '</b> · Thực nhận <b>' + fmt(earned) + '</b>', 'birth');
        updateSidebarUI(); save(); renderSellModal(true);
      }
      return soldN > 0;
    };
    return hfConfirm(
      'Bán ' + list.length + '/' + fullList.length + ' ' + spLabel + ' (giữ lại ' + keepPairs + ' cặp ♂+♀)\nThực nhận: ' + fmt(sim.realTotal) + warnLine,
      doBatch,
      { title: '💰 Xác nhận xả kho cá', okText: 'Bán ' + list.length + ' con · +' + fmt(sim.realTotal), danger: sim.lossPct >= 22 }
    );
  }
  function renderSellModal(force = false) {
    const dlg = el('ecoSellModal'), body = el('ecoSellBody');
    if (!active() || !dlg || !body || (!force && !dlg.open)) return;
    if (!force && typeof document !== 'undefined' && (document.activeElement?.tagName === 'SELECT' || document.activeElement?.type === 'range') && dlg.contains?.(document.activeElement)) return;
    const locked = !!(world.eventState?.active && isRaidEvent());
    const d = window.FishMarket?.demand?.();
    const all = world.fishes.filter(f => !f.isBoss && !f.isKeeper);
    const extraSet = extraUidSet();
    const trBag = account.treasures || {};
    const trEntries = Object.entries(trBag).map(([id, raw]) => {
      const def = window.getTreasureDef?.(id) || window.TREASURE_DEFS?.[id];
      const qty = Math.max(0, Math.floor(Number(raw) || 0));
      return def && qty > 0 ? { ...def, qty } : null;
    }).filter(Boolean).sort((a, b) => b.price - a.price);
    const trTotalQty = trEntries.reduce((s, x) => s + x.qty, 0);
    const trTotalVal = trEntries.reduce((s, x) => s + x.qty * x.price, 0);
    const mSt = window.FishMarket?.status?.(account) || { totalSold: 0, globalPct: 100, isPanic: false, isPrime: false, overCap: false, load: load(), cap: capacity(), loadPct: 0 };
    const key = JSON.stringify([sellFilter, sellSort, keepPairs, sellSpeciesId, locked, mSt.totalSold, mSt.isPanic, mSt.isPrime, mSt.overCap, account.cash, trEntries.map(x => [x.id, x.qty]), all.map(f => [f.uid, Math.round((f.hp / Math.max(1, f.maxHp)) * 10), f.level, !!f.favorite, !!f.stunted, f.name, sellPrice(f)])]);
    if (!force && lastSellKey === key) return;
    lastSellKey = key;
    const totalVal = all.reduce((s, f) => s + sellPrice(f), 0);
    const spSummary = extraSpeciesSummary();
    if (sellSpeciesId !== 'all' && !spSummary.some(s => String(s.id) === String(sellSpeciesId))) sellSpeciesId = 'all';
    const allExtrasCount = spSummary.reduce((s, x) => s + x.extra, 0);
    const extras = orderedExtras(sellSpeciesId);
    const maxBatch = extras.length;
    if (maxBatch > 0) sellBatchQty = clamp(sellBatchQty || Math.min(6, maxBatch), 1, maxBatch);
    const pickedExtras = extras.slice(0, sellBatchQty);
    const extraSim = simulateBatchSell(pickedExtras);
    const extrasVal = extraSim.realTotal;
    const sweetSpot = Math.max(1, Math.min(maxBatch, Math.max(1, 6 - (mSt.totalSold || 0))));
    let rows = all.filter(f => {
      if (sellFilter === 'bonus') return !!demandMatch(f) || !!f.genes.colorLabel || (f.level || 1) >= 3;
      if (sellFilter === 'extra') return extraSet.has(f.uid);
      if (sellFilter !== 'all') return f.p.group === sellFilter;
      return true;
    });
    rows.sort((a, b) => {
      if (sellSort === 'priceAsc') return sellPrice(a) - sellPrice(b);
      if (sellSort === 'levelDesc') return (b.level || 1) - (a.level || 1) || sellPrice(b) - sellPrice(a);
      if (sellSort === 'hpAsc') return (a.hp / Math.max(1, a.maxHp)) - (b.hp / Math.max(1, b.maxHp));
      return sellPrice(b) - sellPrice(a);
    });
    const fBtn = (id, label) => `<button type="button" class="hf-chip ${sellFilter === id ? 'active' : ''}" onclick="FishEconomy.setSellFilter('${id}')">${label}</button>`;
    const cards = rows.length ? rows.map(f => {
      const val = sellPrice(f), dm = demandMatch(f), hpPct = Math.round(clamp(f.hp / Math.max(1, f.maxHp) * 100, 0, 100));
      const tags = [
        f.stunted ? '🥀 Còi cọc (-65%)' : null,
        f.kills >= 2 ? '👑 Vua bể' : null,
        f.generation > 0 ? 'F' + f.generation : null,
        f.genes.colorLabel ? '🎨 ' + f.genes.colorLabel : null,
        f.genes.mutations?.length && !f.genes.colorLabel ? '🧬 ' + f.genes.mutations[0] : null,
      ].filter(Boolean).join(' · ');
      const spDrop = window.FishMarket?.speciesRate ? Math.round((1 - FishMarket.speciesRate(account, f.id)) * 100) : 0;
      const badBadge = f.stunted
        ? '<span class="hf-card-badge is-bad">🥀 Còi -65%</span>'
        : mSt.isPanic
          ? '<span class="hf-card-badge is-bad">🚨 Ép giá -40%</span>'
          : spDrop >= 12
            ? `<span class="hf-card-badge is-bad">📉 Dư cung -${spDrop}%</span>`
            : '';
      const safeName = String(f.name ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      return `<article class="hf-sell-card">
        ${dm ? `<span class="hf-card-badge">${dm.label}</span>` : badBadge}
        <div class="hf-sell-top">
          <img src="${f.sp?.iconUrl || ''}" alt="${f.p.vi}">
          <div>
            <b>${safeName}</b>
            <small>${f.p.vi} · Lv.${f.level || 1} · ${f.gender === 'F' ? '♀ Cái' : '♂ Đực'}</small>
            <small class="hf-hp-line">HP ${hpPct}%${tags ? ' · ' + tags : ''}</small>
          </div>
        </div>
        <div class="hf-sell-foot">
          <span class="hf-price-chip"><img src="ui/hf/coin.png" alt=""><b>${fmt(val)}</b></span>
          <div class="hf-sell-btns">
            <button type="button" class="hf-btn hf-btn-blue hf-btn-sm hf-star-btn" title="${f.favorite ? 'Bỏ ưa thích' : 'Đánh dấu ưa thích (lưu hồn khi chết)'}" onclick="toggleFavoriteFish(${f.uid})"><img src="ui/hf/${f.favorite ? 'star_on' : 'star_off'}.png" alt="★"></button>
            <button type="button" class="hf-btn hf-btn-yellow hf-btn-sm" title="Đặt tên cá" onclick="renameFish(${f.uid})">✏️</button>
            <button type="button" class="hf-btn hf-btn-blue hf-btn-sm" onclick="selectFish(${f.uid});document.getElementById('ecoSellModal').close()">Soi</button>
            <button type="button" class="hf-btn hf-btn-green hf-btn-sm" ${locked || f.favorite ? 'disabled' : ''} title="${f.favorite ? 'Cá ưa thích đang khóa bán' : ''}" onclick="FishEconomy.sellOneDirect(${f.uid})">Bán</button>
          </div>
        </div>
      </article>`;
    }).join('') : '<p class="hf-sell-empty">Không có cá phù hợp bộ lọc hiện tại.</p>';
    const trHtml = `<section class="hf-treasure-bag">
      <div class="hf-treasure-head">
        <b><img src="ui/hf/gem_rare.png" alt="">Kho Báu Vật (${trTotalQty})</b>
        <div style="display:flex;gap:6px;flex-wrap:wrap">
          <button type="button" class="hf-btn hf-btn-blue hf-btn-sm" onclick="document.getElementById('ecoSellModal').close();GemMarket.open()">📈 Mở Kho &amp; Sàn Ngọc</button>
          ${trTotalQty ? `<button type="button" class="hf-btn hf-btn-yellow hf-btn-sm" onclick="GemMarket.sellAll()">💰 Xả nhanh theo giá sàn</button>` : ''}
        </div>
      </div>
    </section>`;
    const statusPill = mSt.isPanic
      ? '<span class="hf-st-pill bad">🚨 Sắp có Boss (-40%)</span>'
      : mSt.overCap
        ? `<span class="hf-st-pill bad">⚠️ Quá tải ${mSt.load.toFixed(0)}/${mSt.cap.toFixed(0)} (nở còi -65%)</span>`
        : mSt.isPrime
          ? '<span class="hf-st-pill good">✨ Bể sạch +15%</span>'
          : `<span class="hf-st-pill">📊 Đã bán ${mSt.totalSold} con · Giá sàn ${mSt.globalPct}%</span>`;
    const slCls = mSt.isPanic || extraSim.lossPct >= 22 ? 'bad' : (extraSim.lossPct >= 8 ? 'warn' : 'good');
    const slTxt = mSt.isPanic
      ? `🚨 Ép giá trước Boss (-40%) · Thực nhận ${fmt(extrasVal)}`
      : extraSim.lossPct >= 22
        ? `🔴 Sập giá chợ (-${extraSim.lossPct}%) · Mất ${fmt(Math.max(0, extraSim.normalTotal - extrasVal))}`
        : extraSim.lossPct >= 8
          ? `🟡 Hơi dư cung (-${extraSim.lossPct}%) · Thực nhận ${fmt(extrasVal)}`
          : `🟢 Giá đẹp (${100 - extraSim.lossPct}%) · Không sập giá!`;
    const spLabel = sellSpeciesId === 'all' ? 'cá dư thừa' : (SPECIES[sellSpeciesId]?.profile?.vi || 'loài đã chọn');
    const spChips = allExtrasCount > 0
      ? `<div class="hf-sl-species"><button type="button" class="hf-chip ${sellSpeciesId === 'all' ? 'active' : ''}" onclick="FishEconomy.setSellSpecies('all')">Tất cả dư (${allExtrasCount})</button>${spSummary.map(s => {
          const spPct = window.FishMarket?.speciesRate ? Math.round(FishMarket.speciesRate(account, s.id) * 100) : 100;
          const crowd = s.extra >= 6;
          return `<button type="button" class="hf-chip ${crowd ? 'is-crowd' : ''} ${String(sellSpeciesId) === String(s.id) ? 'active' : ''}" onclick="FishEconomy.setSellSpecies('${s.id}')" title="Tổng ${s.total} con trong bể · ${s.extra} con dư · Giá loài hiện ${spPct}%">${crowd ? '🔥 ' : ''}${s.name} (${s.extra} dư${spPct < 100 ? ' · ' + spPct + '%' : ''})</button>`;
        }).join('')}</div>`
      : '';
    const sliderBox = maxBatch > 0 ? `<div class="hf-sell-slider-box">
      ${spChips}
      <div class="hf-sl-top">
        <span id="hfSliderLbl">Xả riêng <b>${spLabel}</b>: <b>${pickedExtras.length}/${maxBatch} con</b></span>
        <div class="hf-sl-quick">
          <button type="button" class="hf-chip" onclick="FishEconomy.setSellBatch(${sweetSpot})">Tối ưu (${sweetSpot})</button>
          ${maxBatch >= 4 ? `<button type="button" class="hf-chip" onclick="FishEconomy.setSellBatch(${Math.ceil(maxBatch / 2)})">Nửa (${Math.ceil(maxBatch / 2)})</button>` : ''}
          <button type="button" class="hf-chip" onclick="FishEconomy.setSellBatch(${maxBatch})">Hết (${maxBatch})</button>
        </div>
      </div>
      <input id="hfSellRange" class="hf-sl-range" type="range" min="1" max="${maxBatch}" value="${sellBatchQty}" oninput="FishEconomy.updateSliderReadout(this.value)">
      <div class="hf-sl-bar-track"><div id="hfSliderBar" class="hf-sl-bar-fill" style="width:${Math.max(8, 100 - extraSim.lossPct)}%;background:${slCls === 'bad' ? '#ef4444' : (slCls === 'warn' ? '#f59e0b' : '#10b981')}"></div></div>
      <div class="hf-sl-foot">
        <span id="hfSliderMeter" class="hf-sl-meter ${slCls}">${slTxt}</span>
        <button id="hfSliderBtn" type="button" class="hf-btn ${slCls === 'bad' ? 'hf-btn-red' : (slCls === 'warn' ? 'hf-btn-yellow' : 'hf-btn-green')}" ${locked ? 'disabled' : ''} onclick="FishEconomy.sellExtras()">💰 Bán ${pickedExtras.length} ${sellSpeciesId === 'all' ? 'con' : spLabel} · +${fmt(extrasVal)}</button>
      </div>
    </div>` : '';
    const prevScroll = dlg.scrollTop || 0;
    body.innerHTML = `
      ${trHtml}
      <div class="hf-sell-summary">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;flex-wrap:wrap">
          <span><b>${all.length} cá</b> · Định giá <span class="hf-price-chip inline"><img src="ui/hf/coin.png" alt=""><b>${fmt(totalVal)}</b></span></span>
          ${statusPill}
        </div>
        ${d ? `<small>🔥 Giá cao hôm nay: Màu <b>${d.color}</b> (+60%) hoặc Loài <b>${SPECIES[d.id]?.profile?.vi || ''}</b> (+25%)</small>` : ''}
        ${locked ? `<small class="hf-warn-txt">⚠️ Đang diễn ra Raid Boss — tạm khóa bán cá cho tới khi xong trận.</small>` : ''}
      </div>
      <div class="hf-sell-toolbar">
        <div class="hf-chip-row">${fBtn('all', 'Tất cả (' + all.length + ')')}${fBtn('bonus', 'Giá cao / Đột biến')}${fBtn('extra', 'Dư thừa (' + extras.length + ')')}${fBtn('predator', 'Săn mồi')}${fBtn('fighter', 'Chiến binh')}${fBtn('prey', 'Cá đàn')}${fBtn('bottom', 'Tầng đáy')}${fBtn('support', 'Cộng sinh')}</div>
        <div class="hf-sell-actions">
          <select aria-label="Sắp xếp" onchange="FishEconomy.setSellSort(this.value)">
            <option value="priceDesc" ${sellSort === 'priceDesc' ? 'selected' : ''}>Giá cao → thấp</option>
            <option value="priceAsc" ${sellSort === 'priceAsc' ? 'selected' : ''}>Giá thấp → cao</option>
            <option value="levelDesc" ${sellSort === 'levelDesc' ? 'selected' : ''}>Cấp cao → thấp</option>
            <option value="hpAsc" ${sellSort === 'hpAsc' ? 'selected' : ''}>Máu yếu trước</option>
          </select>
          <select aria-label="Số cặp giữ lại" title="Số cặp ♂+♀ giữ lại mỗi dòng khi bán dư thừa" onchange="window.Civilization?(Civilization.setPairs(this.value),FishEconomy.renderSellModal(true)):FishEconomy.setKeepPairs(this.value)">
            <option value="1" ${(window.Civilization?Civilization.reservePairs():keepPairs) === 1 ? 'selected' : ''}>Giữ 1 cặp ♂♀</option>
            <option value="2" ${(window.Civilization?Civilization.reservePairs():keepPairs) === 2 ? 'selected' : ''}>Giữ 2 cặp ♂♀</option>
            <option value="3" ${(window.Civilization?Civilization.reservePairs():keepPairs) === 3 ? 'selected' : ''}>Giữ 3 cặp ♂♀</option>
          </select>
          ${window.Civilization ? '<button type="button" class="hf-btn hf-btn-blue hf-btn-sm" onclick="Civilization.open(\'npc\')">🏛️ Đơn NPC &amp; Lễ hội</button>' : ''}
        </div>
      </div>
      ${sliderBox}
      <div class="hf-sell-grid">${cards}</div>`;
    if (prevScroll > 0) dlg.scrollTop = prevScroll;
  }
  function openSell() {
    if (!active() || !ready) return;
    const dlg = el('ecoSellModal'); if (!dlg) return;
    lastSellKey = '';
    if (!dlg.open && typeof dlg.showModal === 'function') dlg.showModal();
    renderSellModal(true);
  }
  function setSellFilter(g) { sellFilter = g || 'all'; renderSellModal(true); }
  function setSellSort(s) { sellSort = s || 'priceDesc'; renderSellModal(true); }
  function setKeepPairs(n) { keepPairs = clamp(Math.floor(Number(n) || 1), 1, 3); renderSellModal(true); }
  function sellOneDirect(uid) { const ok = sell(uid, true); if (ok) renderSellModal(true); return ok; }
  function recovery(){
    if(!active()||!ready||world.fishes.length||world.eggs.length||world.eventState?.active)return reject('Chỉ cứu trợ khi không còn cá, trứng hoặc sự kiện');
    // Old carcasses would pollute the water again as soon as the rescue pair arrives.
    const removed=world.corpses.length;
    world.corpses.length=0;
    account.recovery++;account.cash=Math.max(account.cash,200);world.o2=Math.max(world.o2,75);world.nh3=Math.min(world.nh3,20);world.disaster.cooldown=Math.max(100,world.disaster.cooldown);
    if(typeof spawnFish==='function'){
      const m=spawnFish(1014613,undefined,undefined,0.95,false,null,null,false,true);if(m)m.gender='M';
      const f=spawnFish(1014613,undefined,undefined,0.95,false,null,null,false,true);if(f)f.gender='F';
    }
    addLog('🛟 <b>Cứu trợ khẩn cấp:</b> '+(removed?'Dọn '+removed+' xác cá. ':'')+'Thả 1 cặp Cá Mũ Giọt Sương Đỏ để gầy lại đàn.','birth');
    notice('Cứu trợ khẩn cấp: +1 cặp cá gầy đàn!');refresh();save();
  }
  function markCast(countDaily = true){
    const day=Math.max(1,world.dayCount||1);
    if(account.castDay!==day){account.castDay=day;account.castsToday=0;}
    if(countDaily){account.lastCast=world.timeSec;account.castsToday=(account.castsToday||0)+1;}
    save();
  }
  function recordFallenFav(f, reason = '') {
    if (!f || !f.favorite || f.isBoss || f.isKeeper) return false;
    if (!Array.isArray(account.fallenFavs)) account.fallenFavs = [];
    const rec = {
      id: f.id,
      name: String(f.name || f.p?.vi || 'Cá quý').replace(/[<>]/g, '').slice(0, 24),
      customNamed: !!f.customNamed,
      gender: f.gender === 'F' ? 'F' : 'M',
      generation: Math.max(0, Math.floor(f.generation || 0)),
      lineage: Number.isSafeInteger(f.lineage) ? f.lineage : 1,
      level: clamp(Math.floor(f.level || 1), 1, 5),
      exp: Math.max(0, Math.floor(f.exp || 0)),
      growth: clamp(Number(f.growth) || 1, 0.4, 1.5),
      kills: Math.max(0, Math.floor(f.kills || 0)),
      legacy: {wins:Math.max(0,Math.floor(f.dynamics?.wins||0)),crowns:Math.max(0,Math.floor(f.dynamics?.crowns||0)),protections:Math.max(0,Math.floor(f.dynamics?.protections||0))},
      genes: {
        sizeGene: Number(f.genes?.sizeGene) || 1,
        speedGene: Number(f.genes?.speedGene) || 1,
        immuneGene: Number(f.genes?.immuneGene) || 1,
        instincts:window.EcoDynamics?.cleanGenes(f.genes)||[],
        oxygenGene: window.Ecosystem?.tolerance(f,'oxygenGene')??1,
        pollutionGene: window.Ecosystem?.tolerance(f,'pollutionGene')??1,
        aggressionOffset: Number(f.genes?.aggressionOffset) || 0,
        curiosityGene: Number(f.genes?.curiosityGene) || 0.5,
        socialGene: Number(f.genes?.socialGene) || 0.5,
        courageGene: Number(f.genes?.courageGene) || 0.5,
        tint: Array.isArray(f.genes?.tint) ? f.genes.tint.slice(0, 3).map(Number) : [1, 1, 1],
        colorLabel: String(f.genes?.colorLabel || '').replace(/[<>]/g, '').slice(0, 24),
        mutations: Array.isArray(f.genes?.mutations) ? f.genes.mutations.map(m => String(m).replace(/[<>]/g, '').slice(0, 28)).slice(0, 4) : [],
      },
      diedDay: Math.max(1, Math.floor(world.dayCount || 1)),
    };
    account.fallenFavs.unshift(rec);
    if (account.fallenFavs.length > 6) account.fallenFavs.length = 6;
    addLog(`✨ Linh hồn cá ưa thích <b>${rec.name}</b> đã lưu vào Đền Hồi Sinh (hạ Phán Quan Âm Ti hoặc gặp Hải Yêu Siren để gọi về).`, 'env');
    if (active()) notice(`✨ Đã lưu hồn cá ưa thích: ${rec.name}`);
    renderSoulAltar();
    if (active() && ready) save();
    return true;
  }
  function grantSoulPearl(n = 1) {
    if (n <= 0) return false;
    account.soulPearls = (Number(account.soulPearls) || 0) + Math.floor(n);
    addLog(`🔮 Đoạt được <b>+${Math.floor(n)} Ngọc Hoàn Hồn</b> từ Sổ Sinh Tử! Mở <b>Đền Hồi Sinh</b> để gọi cá ưa thích về.`, 'birth');
    if (active()) notice(`🔮 +${Math.floor(n)} Ngọc Hoàn Hồn!`);
    renderSoulAltar();
    if (active() && ready) { refresh(); save(); }
    return true;
  }
  function reviveFav(idx = 0) {
    if (!Array.isArray(account.fallenFavs) || !account.fallenFavs[idx]) return reject('Không có linh hồn cá ưa thích để hồi sinh');
    if (world.fishes.length + world.eggs.length >= HARD_CAP) return reject('Bể đã chạm giới hạn 100 sinh vật');
    const rec = account.fallenFavs[idx];
    const isSandbox = !active();
    const hasPearl = (Number(account.soulPearls) || 0) >= 1;
    const sirenOn = world.eventState?.active === 'siren_song';
    if (!isSandbox && !hasPearl && !sirenOn) return reject('Cần 1 Ngọc Hoàn Hồn (hạ Phán Quan Âm Ti) hoặc 300 xu khi có Hải Yêu Siren!');
    if (!isSandbox && !hasPearl && !spend(300, 'Siren hồi sinh ' + rec.name)) return false;
    const rx = clamp(world.cam.x || world.w * 0.5, 180, world.w - 180);
    const ry = clamp(world.h * 0.48, WATER_TOP + 120, world.h - SAND_H - 120);
    const f = typeof spawnFish === 'function' ? spawnFish(rec.id, rx, ry, rec.growth, false, null, null, true, true) : null;
    if (!f) return reject('Không thể triệu hồi cá này');
    if (!isSandbox && hasPearl) account.soulPearls = Math.max(0, (Number(account.soulPearls) || 0) - 1);
    f.name = rec.name;
    f.customNamed = !!rec.customNamed;
    f.favorite = true;
    f.gender = rec.gender === 'F' ? 'F' : 'M';
    f.generation = rec.generation || 0;
    f.lineage = rec.lineage || f.uid;
    f.level = clamp(rec.level || 1, 1, 5);
    f.exp = rec.exp || 0;
    f.kills = rec.kills || 0;
    if(window.EcoDynamics){f.dynamics={stress:0,relations:{},wins:rec.legacy?.wins||0,crowns:rec.legacy?.crowns||0,protections:rec.legacy?.protections||0,retreatUntil:0};}
    if (rec.genes) {
      f.genes = { ...f.genes, ...rec.genes, tint: [...(rec.genes.tint || [1, 1, 1])], mutations: [...(rec.genes.mutations || [])] };
      f.speedMul = f.genes.speedGene;
    }
    const tierMul = window.getEvoTier ? getEvoTier(f.level).hpMul : 1;
    const natMul = window.nativeHpMul ? nativeHpMul(f.generation) : 1;
    f.maxHp = f.p.hp * f.growth * f.genes.sizeGene * tierMul * natMul;
    f.hp = f.maxHp;
    f.hunger = 88;
    f.stamina = 100;
    const sc = fishScale(f);
    f.skel.scaleX = sc * (f.facing < 0 ? 1 : -1);
    f.skel.scaleY = sc;
    f.skel.x = f.x; f.skel.y = -f.y;
    f.skel.updateWorldTransform();
    account.fallenFavs.splice(idx, 1);
    world.shockwaves.push({ x: f.x, y: f.y, r: 16, maxR: 220, life: 0.9, maxLife: 0.9, color: '#fde047' });
    addPopup(f.x, f.y - 36, `✨ HỒI SINH: ${f.name}!`, '#fde047');
    addLog(`✨ <b>HỒI SINH THÀNH CÔNG!</b> Cá ưa thích <b>${f.name}</b> (${f.p.vi} · Lv.${f.level}) đã trở lại bể!`, 'birth');
    soundEffect('birth', f.x, f.y);
    updateSidebarUI(); renderSoulAltar();
    if (active() && ready) { refresh(); save(); }
    return f;
  }
  function renderSoulAltar() {
    const targets = [];
    if (el('ecoSoulAltar') && el('ecoPanel')?.open) targets.push(el('ecoSoulAltar'));
    if (el('soulAltarBody') && el('soulAltarModal')?.open) targets.push(el('soulAltarBody'));
    if (!targets.length) return;
    const isSandbox = !active();
    const pearls = Number(account.soulPearls) || 0;
    const sirenOn = world.eventState?.active === 'siren_song';
    const list = Array.isArray(account.fallenFavs) ? account.fallenFavs : [];
    const canRevive = isSandbox || pearls >= 1 || (sirenOn && account.cash >= 300);
    const btnLbl = isSandbox ? '✨ Hồi sinh (Miễn phí)' : (pearls >= 1 ? 'Hồi sinh (1 Ngọc)' : (sirenOn ? 'Siren (300 xu)' : 'Cần Ngọc / Siren'));
    const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
    const sbTools = isSandbox ? `<div class="eco-actions" style="margin:6px 0 2px"><button type="button" class="hf-btn hf-btn-blue hf-btn-sm" onclick="FishEconomy.grantSoulPearl(1)">🔮 +1 Ngọc Hoàn Hồn</button><button type="button" class="hf-btn hf-btn-sm" onclick="if(world.selectedUid){toggleFavoriteFish(world.selectedUid);FishEconomy.openSoulAltar();}">⭐ Gắn/Bỏ sao cá đang chọn</button></div>` : '';
    const html = `<div class="eco-soul-head"><b><img src="ui/hf/soul_pearl.png" alt="">Đền Hồi Sinh Cá Ưa Thích</b><span class="hf-price-chip"><img src="ui/hf/soul_pearl.png" alt=""><b>${pearls} Ngọc</b></span></div><small>${isSandbox ? 'Chế độ Sandbox: đánh dấu ⭐ cá ưa thích trong bảng Soi cá; khi cá chết sẽ lưu hồn tại đây để hồi sinh miễn phí bất kỳ lúc nào.' : 'Đánh dấu ⭐ tối đa 3 cá ưa thích. Hạ <b>Phán Quan Âm Ti</b> nhận Ngọc Hoàn Hồn, hoặc gặp <b>Hải Yêu Siren</b> trả 300 xu để gọi cá về nguyên gen &amp; cấp.'}</small>${sbTools}${list.length ? `<div class="eco-soul-list">${list.map((r, idx) => `<div class="eco-upg-row"><div class="eco-soul-info"><img src="${SPECIES[r.id]?.iconUrl || ''}" alt=""><div><b>⭐ ${esc(r.name)}</b><small>${SPECIES[r.id]?.profile?.vi || 'Cá'} · Lv.${r.level || 1} · F${r.generation || 0}${r.genes?.colorLabel ? ' · 🎨 ' + esc(r.genes.colorLabel) : ''}</small></div></div><button type="button" class="hf-btn hf-btn-yellow hf-btn-sm" ${!canRevive ? 'disabled' : ''} onclick="FishEconomy.reviveFav(${idx})">${btnLbl}</button></div>`).join('')}</div>` : '<small class="eco-soul-empty">Chưa có linh hồn cá ưa thích nào cần hồi sinh.</small>'}`;
    for (const t of targets) t.innerHTML = html;
  }
  function openSoulAltar() {
    const m = el('moreTools'); if (m) m.open = false;
    const dlg = el('soulAltarModal');
    if (!dlg) return;
    if (!dlg.open) dlg.showModal();
    renderSoulAltar();
  }
  function rescueAid(){
    if(!active()||!ready||world.eventState?.active!=='rescue_drifter')return reject('Chỉ dùng khi có Cá lạc bầy');
    const rf=world.fishes.find(f=>f.uid===world.eventState.rescueUid);if(!rf)return reject('Không tìm thấy cá lạc bầy');
    if(!spend(20,'Cấp cứu cá lạc'))return false;
    rf.ichTimer=0;rf.hp=Math.max(rf.hp,rf.maxHp*.72);rf.hunger=Math.max(rf.hunger,58);addPopup(rf.x,rf.y-26,'💚 Cấp cứu!','#6ee7b7');refresh();save();return true;
  }
  function shelter(){
    if(!active()||!ready||!world.eventState?.active||!(isRaidEvent()||window.isMajorDangerEvent?.()))return reject('Chỉ dùng khi đang có Raid hoặc thảm họa');
    if(world.speed===0)return reject('Tiếp tục mô phỏng trước khi ra lệnh');
    return !!window.toggleRaidShelter?.();
  }
  function support(){
    if(!active()||!ready||!isRaidEvent()||!world.fishes.length)return reject('Cần có cá đang tham chiến');
    if(world.speed===0)return reject('Tiếp tục mô phỏng trước khi hỗ trợ');
    if(world.timeSec-account.lastSupport<6)return reject('Hỗ trợ đang hồi chiêu');
    if(!eventState.actors.some(a=>a.hp>0))return;
    if(!spend(25,'Chi viện Raid'))return;
    account.lastSupport=world.timeSec;fireViewerBossAttack('Chi viện',38,'eco_support');save();
  }
  function addTreasure(typeId, qty = 1) {
    const def = window.getTreasureDef?.(typeId) || window.TREASURE_DEFS?.[typeId];
    const n = Math.max(0, Math.floor(Number(qty) || 0));
    if (!def || n <= 0) return false;
    if (!account.treasures || typeof account.treasures !== 'object') account.treasures = {};
    account.treasures[typeId] = (Math.floor(Number(account.treasures[typeId]) || 0)) + n;
    if (active() && ready) { refresh(); save(); }
    return true;
  }
  function sellTreasure(typeId, qty = 1) {
    if (!active() || !ready) return false;
    const def = window.getTreasureDef?.(typeId) || window.TREASURE_DEFS?.[typeId];
    if (!def) return false;
    const have = Math.floor(Number(account.treasures?.[typeId]) || 0);
    const n = Math.min(have, Math.max(1, Math.floor(Number(qty) || 1)));
    if (n <= 0) return reject('Không có vật phẩm này để bán');
    account.treasures[typeId] = have - n;
    if (account.treasures[typeId] <= 0) delete account.treasures[typeId];
    const earned = n * def.price;
    credit(earned, 'Bán ' + n + ' ' + def.name);
    addLog(`💎 Đã bán <b>${n}× ${def.name}</b> · <b>+${fmt(earned)}</b>`, 'birth');
    soundEffect('ui');
    renderSellModal(true); refresh(); save();
    return earned;
  }
  function sellAllTreasures() {
    if (!active() || !ready) return 0;
    const bag = account.treasures || {};
    let totalQty = 0, earned = 0;
    for (const [id, raw] of Object.entries(bag)) {
      const def = window.getTreasureDef?.(id) || window.TREASURE_DEFS?.[id];
      const n = Math.max(0, Math.floor(Number(raw) || 0));
      if (!def || n <= 0) continue;
      totalQty += n;
      earned += n * def.price;
      delete bag[id];
    }
    if (totalQty <= 0) return 0;
    credit(earned, 'Bán ' + totalQty + ' báu vật');
    addLog(`💎 Đã bán toàn bộ <b>${totalQty} báu vật</b> · <b>+${fmt(earned)}</b>`, 'birth');
    soundEffect('birth');
    renderSellModal(true); refresh(); save();
    return earned;
  }
  function treasureCount() {
    return Object.values(account.treasures || {}).reduce((s, v) => s + Math.max(0, Math.floor(Number(v) || 0)), 0);
  }
  function victory(boss,jackpot){if(!active()||!ready)return;account.wins++;if(!jackpot)window.Aeration?.bossReward(account);credit(jackpot?240:Math.round(220+Math.min(900,boss.maxHp||0)*.45),'Thắng Raid');addTreasure('chest',1);}
  function defeat(){if(active()&&ready)account.defeats++;}
  function nextEvent(){
    if(!active())return null;
    const key=account.nextEvent;
    const day=world.dayCount||1;
    const peacefulPool=['submarine_tour','ocean_band','bottle_drift','rescue_drifter','biolum_night','whale_fall','golden_rush','siren_song'];
    const mildNaturePool=['diver_thief','ink_octopus','reef_crab','deep_freeze'];
    const naturePool=['diver_thief','ink_octopus','reef_crab','deep_freeze','whirlpool','lightning_storm','volcano_eruption','blood_moon'];
    const canBoss=day>=3&&load()>=14;
    const r=Math.random();
    const pickPool=day<=1
      ? (r<.62?peacefulPool:mildNaturePool)
      : (!canBoss ? (r<.52?peacefulPool:naturePool) : (r<.28?RAID_BOSS_KEYS:(r<.65?naturePool:peacefulPool)));
    const cand=pickPool.filter(k=>k!==key);const pool=cand.length?cand:pickPool;
    account.nextEvent=pool[Math.floor(Math.random()*pool.length)];
    return key;
  }
  function tick(){if(!active()||!ready)return;
    window.NpcSociety?.tick();
    window.Civilization?.syncMarket(account);
    if(world.timeSec>=account.nextBill){account.nextBill=world.timeSec+30;const bill=window.Aeration?.bill()??(world.bubbler?8:0);if(bill>0&&world.fishes.length){if(account.cash>=bill){account.cash-=bill;account.spent+=bill;}else{world.bubbler=false;notice('Hết tiền vận hành máy sục O₂');}}}
    if(account.marketDay!==world.dayCount){account.marketDay=world.dayCount;statusUntil=performance.now()+5000;buildDock();}
    if(window.Tides){const interest=Tides.accrue(account);if(interest)notice('Lãi vay hôm nay: '+fmt(interest));const collected=Tides.collect(account,seizeFish,notice);if(interest||collected){refresh();save();}}
  }
  function refresh(){if(!active())return;window.Civilization?.render(false);window.LivingWorld?.ui(account.nextEvent);window.FishMarket?.ui(account);window.Tides?.ui(account);renderSellModal(false);const n=el('ecoCash');if(n)n.textContent=fmt(account.cash);const l=el('ecoLoad');if(l)l.textContent=load().toFixed(1)+' / '+capacity().toFixed(1);
    const raid=el('ecoRaid');const cd=Math.max(0,Math.ceil(world.disaster.cooldown));if(raid){const activeKey=world.eventState?.active;const threat=window.DISASTER_THREATS?.[activeKey||(cd<=35?account.nextEvent:'')];const level=threat?' · '+threat.level+'/5':'';raid.textContent=activeKey ? (WORLD_EVENT_DEFS[activeKey]?.short||'Sự kiện')+level+' · '+Math.ceil(world.eventState.timer)+'s' : (cd>35 ? '🌊 Biển ổn định · Biến động ~'+cd+'s' : '⚠️ Sắp có: '+(WORLD_EVENT_DEFS[account.nextEvent]?.short||'Biến cố')+level+' · '+cd+'s');}
    const st=el('ecoStatus');if(st){const urgent=!!(world.eventState?.active||cd<=35||(!world.fishes.length&&!world.eggs.length));st.classList.toggle('eco-idle-hide',!(urgent||performance.now()<statusUntil));}
    const sh=el('ecoShelter');if(sh){const danger=!!(world.eventState?.active&&(isRaidEvent()||window.isMajorDangerEvent?.()));const on=!!world.eventState?.shelterOrder;sh.hidden=!danger;sh.classList.toggle('is-active',on);sh.disabled=!world.fishes.length||world.speed===0;sh.textContent=on?'⚔️ Tiếp chiến (Đang trú hang)':'🛡️ Gọi trú hang · 0 xu';}
    const help=el('ecoSupport');if(help){help.hidden=!isRaidEvent();help.disabled=!world.fishes.length||world.speed===0||world.timeSec-account.lastSupport<6||account.cash<25;help.textContent=world.timeSec-account.lastSupport<6?'Chi viện · '+Math.ceil(6-(world.timeSec-account.lastSupport))+'s':'⚡ Chi viện · 25 xu';}
    const aid=el('ecoRescueAid');if(aid){aid.hidden=world.eventState?.active!=='rescue_drifter';aid.disabled=world.speed===0||account.cash<20;}
    const sr=el('ecoSirenRevive');if(sr){const hasFallen=Array.isArray(account.fallenFavs)&&account.fallenFavs.length>0;const sirenOn=world.eventState?.active==='siren_song';sr.hidden=!(sirenOn&&hasFallen);sr.disabled=world.speed===0||((Number(account.soulPearls)||0)<1&&account.cash<300);sr.textContent=(Number(account.soulPearls)||0)>=1?'🧜‍♀️ Hồi sinh cá quý (1 Ngọc)':'🧜‍♀️ Siren hồi sinh · 300 xu';}
    const upg=el('ecoUpgrades');if(upg&&el('ecoPanel')?.open){
      const entries=Object.entries(UPGRADE_DEFS).filter(([k])=>k!=='cave');
      const caveCard=window.LivingTerrain?`<div class="eco-upg-row"><div><b>🪨 Hang Trú Ẩn &amp; Địa Hình Sống (${(world.terrainSites||[]).length}/${LivingTerrain.CAP})</b><small>Xây 4 cấp hang mới (Khe đá · Tự nhiên · San hô · Vực sâu), dời vị trí, sửa chữa &amp; gia cố từng hang tới Lv.3.</small></div><button type="button" class="hf-btn hf-btn-green hf-btn-sm" onclick="document.getElementById('ecoPanel').close();LivingTerrain.open()">Mở Địa hình</button></div>`:'';
      upg.innerHTML=caveCard+entries.map(([k,d])=>{const lv=upgradeLevel(k),maxed=lv>=UPGRADE_MAX,cost=maxed?0:UPGRADE_COST[lv];return `<div class="eco-upg-row"><div><b>${d.name} · Lv.${lv}/${UPGRADE_MAX}</b><small>${d.desc}</small></div><button type="button" class="hf-btn hf-btn-blue hf-btn-sm" ${maxed||account.cash<cost?'disabled':''} onclick="FishEconomy.upgrade('${k}')">${maxed?'Tối đa':fmt(cost)}</button></div>`;}).join('');
    }
    window.Aeration?.refresh();
    renderSoulAltar();
    window.GemMarket?.render?.(false);
    const sellBtn = document.querySelector('.hf-sell-trigger'); if (sellBtn) { const lbl = sellBtn.querySelector('.hf-sell-lbl'); if (lbl) lbl.textContent = 'Bán cá'; }
    if(el('ecoRescue'))el('ecoRescue').hidden=!!(world.fishes.length||world.eggs.length||world.eventState?.active);
    if(el('ecoNotice')&&performance.now()>noticeUntil)el('ecoNotice').textContent=saveBlocked?'Save lỗi · chưa ghi đè':storageOK?'Tự lưu · không tiến thời gian khi đóng':'Không lưu được · hãy xuất JSON';
    if(el('ecoStats'))el('ecoStats').textContent='Thu '+fmt(account.earned)+' · Chi '+fmt(account.spent)+' · Bán '+account.sold+' · Raid '+account.wins+' thắng / '+account.defeats+' thua';
  }
  // Save data, never GPU objects, animation handles or DOM nodes. Preserve Map memory and nonfinite timer sentinel.
  const omit=new Set(['sp','skel','state','nav','lastAttacker']);
  function encode(v){return JSON.stringify(v,(k,a)=>omit.has(k)?undefined:a instanceof Map?{$map:[...a]}:a instanceof Set?{$set:[...a]}:typeof a==='number'&&!Number.isFinite(a)?{$num:String(a)}:a);}
  function decode(s){return JSON.parse(s,(k,v)=>{if(['__proto__','constructor','prototype'].includes(k))throw Error('Invalid key');if(v&&typeof v==='object'&&Array.isArray(v.$map))return new Map(v.$map);if(v&&typeof v==='object'&&Array.isArray(v.$set))return new Set(v.$set);if(v&&typeof v==='object'&&v.$num)return v.$num==='-Infinity'?-Infinity:v.$num==='Infinity'?Infinity:0;return v;});}
  const fields=['timeSec','dayFloat','dayCount','speed','o2','nh3','biofilter','temp','userTemp','bubbler','rainTimer','nextFishUid','selectedUid','totalDeaths','bgId','disaster','cam','showIntent','showAtmosphere','eggs','pellets','corpses','kelps','lineages','everyday','ecosystem','dynamics'];
  function snapshot(){const tank={};for(const k of fields)tank[k]=world[k];tank.caveOwners=world.caves.map(c=>c.ownerUid);if(window.LivingTerrain){for(const c of world.caves)if(c.site)c.site.ownerUid=c.ownerUid;tank.terrainSites=world.terrainSites||[];}tank.fishes=world.fishes.map(({p,...f})=>f);const event={...eventState,lastAttackerUid:eventState.lastAttacker?.uid??null};delete event.bundleReady;return encode({version:1,season:2,account,tank,event,dex:window.dexSnapshot?.()||null,savedAt:Date.now()});}
  function validate(s){if(!s||s.version!==1||!s.account||!s.tank||!s.event)throw Error('Sai định dạng save');const t=s.tank,a=s.account;if(window.Tides&&!Tides.valid(a.tides))throw Error('Dữ liệu nợ hoặc chợ giống không hợp lệ');
    if(a.upgrades!=null&&(typeof a.upgrades!=='object'||Array.isArray(a.upgrades)||['cave','filter','nest','net'].some(k=>k in a.upgrades&&(!Number.isSafeInteger(a.upgrades[k])||a.upgrades[k]<0||a.upgrades[k]>UPGRADE_MAX))))throw Error('Dữ liệu nâng cấp không hợp lệ');
    if(a.civilization?.society!=null&&window.NpcSociety&&!NpcSociety.valid(a.civilization.society))throw Error('Dữ liệu cư dân NPC không hợp lệ');
    if(a.aeration!=null&&window.Aeration&&!Aeration.valid(a.aeration))throw Error('Dữ liệu thiết bị O₂ không hợp lệ');
    if(a.treasures!=null&&(typeof a.treasures!=='object'||Array.isArray(a.treasures)||Object.values(a.treasures).some(v=>!Number.isSafeInteger(v)||v<0||v>9999)))throw Error('Dữ liệu báu vật không hợp lệ');
    if(a.soulPearls!=null&&(!Number.isSafeInteger(a.soulPearls)||a.soulPearls<0))throw Error('Dữ liệu Ngọc Hoàn Hồn không hợp lệ');
    if(a.fallenFavs!=null&&(!Array.isArray(a.fallenFavs)||a.fallenFavs.length>6||a.fallenFavs.some(r=>!r||!SPECIES[r.id]||typeof r.name!=='string')))throw Error('Dữ liệu linh hồn không hợp lệ');
    if(a.ecoPets!=null&&window.EcoCrew&&!EcoCrew.validPets(a.ecoPets))throw Error('Dữ liệu Pet hệ sinh thái không hợp lệ');
    if(a.ecoPetRevive!=null&&window.EcoCrew&&!EcoCrew.validRevive(a.ecoPetRevive))throw Error('Dữ liệu hồi sinh Pet không hợp lệ');
    if(a.ecoPetLevels!=null&&window.EcoCrew&&!EcoCrew.validLevels?.(a.ecoPetLevels))throw Error('Dữ liệu cấp Pet không hợp lệ');
    if(!Number.isFinite(a.cash)||a.cash<0||a.cash>1e12||!Array.isArray(t.fishes)||!Array.isArray(t.eggs)||t.fishes.length+t.eggs.length>HARD_CAP||!MAPS[t.bgId]||!(t.lineages instanceof Map)||!t.disaster||!t.cam||!Number.isFinite(t.timeSec)||!Array.isArray(t.kelps)||!Array.isArray(t.pellets)||!Array.isArray(t.corpses))throw Error('Dữ liệu bể không hợp lệ');
    if(window.EcoDynamics&&!EcoDynamics.valid(t.dynamics,t.fishes,t.eggs))throw Error('Dữ liệu sinh thái động không hợp lệ');
    if(window.Ecosystem&&!Ecosystem.valid(t.ecosystem,t.fishes))throw Error('Dữ liệu hệ sinh thái không hợp lệ');
    if(window.LivingTerrain&&t.terrainSites!==undefined&&!LivingTerrain.valid(t.terrainSites))throw Error('Dữ liệu địa hình không hợp lệ');
    if(window.Reef&&(t.kelps.length>512||t.kelps.some(k=>!Reef.valid(k))))throw Error('Dữ liệu rạn không hợp lệ');
    const ids=new Set();for(const f of t.fishes){if(!SPECIES[f.id]||!Number.isSafeInteger(f.uid)||f.uid<1||ids.has(f.uid)||!f.genes||!Array.isArray(f.genes.tint)||!Array.isArray(f.genes.mutations)||!Number.isFinite(f.hp)||!Number.isFinite(f.maxHp)||f.hp<=0||f.maxHp<=0||!Number.isFinite(f.x)||!Number.isFinite(f.y)||!Number.isFinite(f.growth)||f.growth<=0||![f.genes.sizeGene,f.genes.speedGene,f.genes.immuneGene,f.genes.aggressionOffset,f.hunger,f.stamina,f.age,f.level,f.exp].every(Number.isFinite)||f.level<1||f.level>5||typeof f.name!=='string')throw Error('Cá không hợp lệ');ids.add(f.uid);}
    for(const e of t.eggs)if(!SPECIES[e.id]||!e.parent?.genes||!e.mate?.genes||!Number.isFinite(e.progress)||!Number.isFinite(e.health))throw Error('Trứng không hợp lệ');
    if(s.event.active&&!WORLD_EVENT_DEFS[s.event.active])throw Error('Sự kiện không hợp lệ');if(!Array.isArray(s.event.actors)||s.event.actors.length>12||s.event.actors.some(a=>!EVENT_SPECIES[a.id]||!Number.isFinite(a.scale)||a.scale<=0))throw Error('Thiếu asset sự kiện');
    // Imported strings later appear in legacy innerHTML panels; reject markup and inline-handler delimiters.
    function scan(v){if(typeof v==='string'&&/[<>]/.test(v))throw Error('Save chứa markup');if(v instanceof Map){for(const [k,a] of v){scan(k);scan(a);}}else if(v instanceof Set){for(const a of v)scan(a);}else if(v&&typeof v==='object')for(const a of Object.values(v))scan(a);}scan(s);
    return s;
  }
  function restore(s){validate(s);restoring=true;try{stopActiveEvent(true);clearTank();const t=s.tank;world.bgId=t.bgId;world.terrainMap=null;if(window.LivingTerrain){LivingTerrain.reset();if(t.terrainSites!==undefined){world.terrainSites=t.terrainSites;world.terrainSitesInitialized=true;}}buildEnvironmentGeometry();
    for(const k of fields)if(k in t)world[k]=t[k];if(!s.account.aeration&&t.disaster?.active==='bubblerJam')world.bubbler=true;if(window.Reef){world.kelps=world.kelps.filter(k=>k.hp>0).map(Reef.normalize);if(window.LivingTerrain&&!t.terrainSites)Reef.move();}world.fishes=[];const savedLines=t.lineages;world.lineages=new Map();
    for(const rec of t.fishes){const f=spawnFish(rec.id,rec.x,rec.y,rec.growth,false,null,null,true);if(!f)throw Error('Không thể tạo cá từ save');for(const k of Object.keys(rec))if(!['p','sp','skel','state','nav'].includes(k))f[k]=rec[k];if(window.LivingTerrain){if(!t.terrainSites)f.homeCaveIdx=-1;relocateFish(f);}f.pendingTurnFlip=false;f.turnCooldown=0;f.nav=null;f.memory=f.memory||{poison:new Map(),grudge:null,alarm:null};if(!(f.memory.poison instanceof Map))f.memory.poison=new Map();if(f.dexObserved&&!(f.dexObserved instanceof Set))f.dexObserved=new Set();const sc=fishScale(f);f.skel.scaleX=sc*(f.facing<0?1:-1);f.skel.scaleY=sc;f.skel.x=f.x;f.skel.y=-f.y;f.skel.updateWorldTransform();}
    world.lineages=savedLines;world.nextFishUid=Math.max(Number(t.nextFishUid)||1,1,...world.fishes.map(f=>f.uid+1),...world.eggs.map(e=>Math.max(e.parent.uid,e.mate.uid)+1));world.caves.forEach((c,i)=>c.ownerUid=c.site?(c.site.ownerUid??(!t.terrainSites?t.caveOwners?.[i]:null)??null):t.caveOwners?.[i]??null);window.LivingTerrain?.allocate();
    const e=s.event;for(const k of ['active','timer','maxTimer','elapsed','bolts','beams','flashAlpha','snow','vents','whirlpool','sub','bossDmgByOwner','lastBossIdx','casualties','shelterOrder','rescueUid','rescueSaved'])if(k in e)eventState[k]=e[k];eventState.shelterOrder=!!eventState.shelterOrder;eventState.rescueSaved=!!eventState.rescueSaved;eventState.actors=[];for(const rec of e.actors){const a=createEventActor(rec.id,{...rec,bodyLength:rec.scale*Math.max(80,EVENT_SPECIES[rec.id].spineJson.skeleton.width||240)});if(!a)throw Error('Không thể tạo Boss từ save');for(const k of Object.keys(rec))if(!['p','sp','skel','state','nav'].includes(k))a[k]=rec[k];a.skel.x=a.x;a.skel.y=-a.y;a.skel.scaleX=a.facing*a.scale;a.skel.scaleY=a.scale;a.skel.updateWorldTransform();eventState.actors.push(a);}eventState.lastAttacker=world.fishes.find(f=>f.uid===e.lastAttackerUid)||null;
    account={...fresh(),...s.account,upgrades:{...fresh().upgrades,...(s.account.upgrades||{})},soulPearls:Math.max(0,Math.floor(Number(s.account.soulPearls)||0)),fallenFavs:Array.isArray(s.account.fallenFavs)?s.account.fallenFavs.slice(0,6):[],treasures:(s.account.treasures&&typeof s.account.treasures==='object'&&!Array.isArray(s.account.treasures))?{...s.account.treasures}:{},ecoPets:Array.isArray(s.account.ecoPets)?[...new Set(s.account.ecoPets)]:[],ecoPetRevive:(s.account.ecoPetRevive&&typeof s.account.ecoPetRevive==='object'&&!Array.isArray(s.account.ecoPetRevive))?{...s.account.ecoPetRevive}:{}};window.EcoDynamics?.reset();window.Ecosystem?.reset();window.LivingWorld?.reset();window.FishMarket?.resetUI();window.Civilization?.reset();window.Tides?.reset();window.EcoCrew?.reset?.();if(s.dex&&typeof s.dex==='object')window.dexRestoreFromSave?.(s.dex);else window.dexRebuildFromTank?.();el('bgSelect').value=world.bgId;el('tempSlider').value=world.userTemp;setSpeed([0,1,2,5].includes(t.speed)?t.speed:1);clampCamera();updateSidebarUI();
  }finally{restoring=false;}}
  function save(){if(!active()||!ready||restoring||saveBlocked||visiting||(KEY!==GUEST_KEY&&!window.HappyOnline?.canSaveLocal?.()))return false;lastSave=performance.now();try{localStorage.setItem(KEY,snapshot());storageOK=true;window.HappyOnline?.scheduleCloudSave?.();return true;}catch(e){storageOK=false;return false;}}
  function serializeFish(f) {
    if (!f || !SPECIES[f.id]) return null;
    const { p, ...rest } = f;
    return JSON.parse(encode(rest));
  }
  function escrowRemoveFish(uid, reason = 'được ký gửi lên Chợ Cá Online') {
    if (!active() || !ready || restoring || visiting || (world.eventState?.active && isRaidEvent())) return null;
    const f = world.fishes.find(x => x.uid === uid);
    if (!f || f.isBoss || f.isKeeper || f.favorite || f.hp <= 0) return null;
    const serialized = serializeFish(f);
    if (!serialized) return null;
    const idx = world.fishes.indexOf(f);
    if (idx < 0) return null;
    window.Ecosystem?.lost?.(f, null, reason);
    world.fishes.splice(idx, 1);
    for (const c of world.caves) if (c.ownerUid === f.uid) c.ownerUid = null;
    if (world.selectedUid === f.uid) world.selectedUid = null;
    if (world.cam.followUid === f.uid) world.cam.followUid = null;
    if (!world.fishes.some(a => a.lineage === f.lineage) && !world.eggs.some(e => e.parent.lineage === f.lineage)) {
      const line = world.lineages.get(f.lineage);
      if (line) line.ended = world.timeSec;
    }
    buildDock(); updateSidebarUI(); refresh(); save();
    return serialized;
  }
  function validateTradeFish(raw) {
    try {
      const str = typeof raw === 'string' ? raw : JSON.stringify(raw);
      if (!str || str.length > 100000) return null;
      const r = decode(str), g = r?.genes;
      if (!r || !Object.prototype.hasOwnProperty.call(SPECIES,r.id) || !g || typeof g !== 'object') return null;
      const bounded=(v,a,b)=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
      const safeText=(v,n)=>typeof v==='string'&&v.length<=n&&!/[<>\x00-\x1f\x7f]/.test(v);
      if(!safeText(r.name,24)||!r.name.trim()||!bounded(r.growth,.1,1.5)||!bounded(r.level,1,5)||!Number.isInteger(r.level)||!bounded(r.hp,.001,1e7)||!bounded(r.maxHp,.001,1e7)||!['M','F'].includes(r.gender))return null;
      if(!bounded(g.sizeGene,.75,1.5)||!bounded(g.speedGene,.75,1.5)||!bounded(g.immuneGene,.7,2)||!bounded(g.aggressionOffset,-60,85)||!Array.isArray(g.tint)||g.tint.length!==3||!g.tint.every(v=>bounded(v,0,3))||!Array.isArray(g.mutations)||g.mutations.length>8||!g.mutations.every(v=>safeText(v,40))||(g.colorLabel!=null&&!safeText(g.colorLabel,40)))return null;
      const genes={sizeGene:g.sizeGene,speedGene:g.speedGene,immuneGene:g.immuneGene,aggressionOffset:g.aggressionOffset,tint:g.tint.slice(),mutations:g.mutations.slice(),colorLabel:g.colorLabel||null};
      for(const k of ['curiosityGene','socialGene','courageGene'])if(bounded(g[k],0,1))genes[k]=g[k];
      for(const k of ['oxygenGene','pollutionGene'])if(bounded(g[k],.5,2))genes[k]=g[k];
      if(Array.isArray(g.instincts))genes.instincts=g.instincts.filter(v=>safeText(v,40)).slice(0,12);
      const out={id:Number(r.id),name:r.name,gender:r.gender,growth:r.growth,level:r.level,hp:r.hp,maxHp:r.maxHp,genes,customNamed:!!r.customNamed,stunted:!!r.stunted};
      for(const k of ['age','kills','exp','generation'])out[k]=bounded(r[k],0,1e7)?r[k]:0;
      out.generation=Math.floor(out.generation);out.kills=Math.floor(out.kills);
      if(r.dynamics)out.dynamics=Object.fromEntries(['wins','crowns','protections'].map(k=>[k,bounded(r.dynamics[k],0,10000)?r.dynamics[k]:0]));
      return out;
    } catch { return null; }
  }
  function importFishJson(raw) {
    if (!active() || !ready || visiting) return null;
    const rec = validateTradeFish(raw);
    if (!rec) return null;
    if (!canAdd(rec.id, rec.growth || 1)) return null;
    const minY = WATER_TOP + 90;
    const maxY = Math.max(minY + 40, world.h - SAND_H - 90);
    const rx = clamp(world.cam?.x || world.w * 0.5, 160, world.w - 160) + (Math.random() - 0.5) * 180;
    const ry = clamp(WATER_TOP + 180 + Math.random() * 140, minY, maxY);
    const spot = typeof nearestFree === 'function' ? nearestFree(rx, ry, 24) : { x: rx, y: ry };
    const f = spawnFish(rec.id, spot.x, spot.y, clamp(Number(rec.growth) || 1, 0.35, 1.35), false, null, null, true);
    if (!f) return null;
    const freshUid = f.uid;
    const freshLineage = f.lineage;
    Object.assign(f, rec);
    f.uid = freshUid;
    f.lineage = freshLineage;
    f.x = spot.x;
    f.y = spot.y;
    f.tx = spot.x;
    f.ty = spot.y;
    f.vx = (Math.random() < 0.5 ? -1 : 1) * 28;
    f.vy = 0;
    f.maxHp=f.p.hp*f.growth*f.genes.sizeGene*getEvoTier(f.level).hpMul*(window.nativeHpMul?.(f.generation)??1);
    f.hp=Math.max(1,Math.min(f.maxHp, f.maxHp*Math.min(1,rec.hp/rec.maxHp)));
    f.maxGrowth=Math.max(f.growth,f.maxGrowth);
    if(world.lineages.has(f.lineage))world.lineages.get(f.lineage).name=f.name;
    f.hunger = Math.max(60, Number(rec.hunger) || 85);
    f.stamina = Math.max(65, Number(rec.stamina) || 100);
    f.favorite = false;
    f.homeCaveIdx = -1;
    f.hiddenInCave = false;
    f.hiddenInKelp = false;
    f.ecoMind = null;
    if(window.EcoDynamics){f.genes.instincts=EcoDynamics.cleanGenes(f.genes);f.dynamics={stress:0,relations:{},wins:Math.max(0,Math.min(10000,Number(f.dynamics?.wins)||0)),crowns:Math.max(0,Math.min(10000,Number(f.dynamics?.crowns)||0)),protections:Math.max(0,Math.min(10000,Number(f.dynamics?.protections)||0)),retreatUntil:0};}
    f.speciesMind = null;
    f.everyday = null;
    f.socialLife = null;
    f.pendingTurnFlip = false;
    f.turnCooldown = 0;
    f.nav = null;
    f.memory = { poison: new Map(), grudge: null, alarm: null };
    if (f.dexObserved && !(f.dexObserved instanceof Set)) f.dexObserved = new Set();
    const sc = fishScale(f);
    f.skel.scaleX = sc * (f.facing < 0 ? 1 : -1);
    f.skel.scaleY = sc;
    f.skel.x = f.x;
    f.skel.y = -f.y;
    f.skel.updateWorldTransform();
    window.dexEncounter?.(f);
    buildDock(); updateSidebarUI(); refresh(); save();
    return f;
  }
  function setVisitMode(on) { visiting = !!on; }
  function loadVisitSnapshot(rawJson) {
    if (!active() || !ready || !rawJson) return false;
    const backup=decode(snapshot()), wasVisiting=visiting;
    try {
      const str = typeof rawJson === 'string' ? rawJson : JSON.stringify(rawJson);
      const s = validate(decode(str));
      visiting = true;
      try{restore(s);}catch(err){restore(backup);visiting=wasVisiting;throw err;}
      buildDock(); updateSidebarUI(); refresh();
      return true;
    } catch (e) {
      console.warn('Visit snapshot load failed:', e);
      return false;
    }
  }
  function loadCloudSnapshot(rawJson) {
    if (!active() || !ready || !rawJson) return false;
    try {
      const str = typeof rawJson === 'string' ? rawJson : JSON.stringify(rawJson);
      const s = validate(decode(str));
      const backup = decode(snapshot());
      try {
        restore(s);
      } catch (err) {
        restore(backup);
        throw err;
      }
      saveBlocked = false;
      try { localStorage.setItem(KEY, snapshot()); storageOK = true; } catch {}
      buildDock(); updateSidebarUI(); refresh();
      notice('☁️ Đã tải bể từ Cloud Save');
      return true;
    } catch (e) {
      console.warn('Cloud snapshot load failed:', e);
      return false;
    }
  }
  function startNew(){window.LivingWorld?.reset();window.FishMarket?.resetUI();window.Civilization?.reset();window.Tides?.reset();window.EcoCrew?.reset?.();stopActiveEvent(true);restoring=true;try{clearTank();}finally{restoring=false;}account=fresh();world.timeSec=0;world.dayFloat=8/24;world.dayCount=1;world.nextFishUid=1;world.disaster.cooldown=120;for(const id of [1013409,1013895,1014613,1014613,1014565,1014565]){const f=spawnFish(id);if(f&&f.p.group==='prey')f.gender=world.fishes.filter(a=>a.id===id).length%2?'M':'F';}window.dexRebuildFromTank?.();resetCameraView();addLog('🌊 Khởi đầu sinh tồn với 6 sinh vật và 1.500 xu. Gây giống từ Tiệm Mira; biển sẽ có biến động nhẹ đầu tiên sau 120 giây.','birth');}
  async function start(){if(!active())return false;const app=document.querySelector('.app');if(app){app.classList.add('economy-mode','dock-hidden');}let raw=null;try{raw=localStorage.getItem(KEY);}catch{storageOK=false;}
    if(raw){try{const s=decode(raw);if(s.event?.actors?.length&&!eventState.bundleReady){for(let i=0;i<100&&!eventState.bundleReady;i++)await new Promise(r=>setTimeout(r,50));}restore(s);notice('Đã tải bể cũ');}catch(e){console.warn('Tank save not loaded',e);saveBlocked=true;startNew();notice('Save cũ lỗi · chưa ghi đè. Có thể xuất bể mới hoặc nhập bản sao.');}}
    else startNew();ready=true;statusUntil=Math.max(statusUntil,performance.now()+5000);buildDock();updateSidebarUI();refresh();save();return true;
  }
  function download(){if(!active()||!ready)return;const url=URL.createObjectURL(new Blob([snapshot()],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='happyfish-tank.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
  async function upload(file){if(!file||!active()||!ready)return;try{if(file.size>4e6)throw Error('File quá lớn');const s=validate(decode(await file.text()));if(!confirm('Nhập bể này sẽ thay thế bể hiện tại. Tiếp tục?'))return;const backup=decode(snapshot());try{restore(s);}catch(e){restore(backup);throw e;}saveBlocked=false;save();buildDock();refresh();notice('Đã nhập bể');}catch(e){reject('Không nhập được: '+e.message);}finally{if(el('ecoFile'))el('ecoFile').value='';}}
  function downloadLegacySave(){
    try{const keys=['happyfish_abyss_online_s2_v1','happyfish_abyss_tank_economy_v1','happyfish_abyss_online_s1_v1'];const k=keys.find(key=>localStorage.getItem(key));if(!k){notice('Không tìm thấy save phiên bản cũ trên trình duyệt này.');return false;}const url=URL.createObjectURL(new Blob([localStorage.getItem(k)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='happyfish-legacy-backup.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);return true;}catch{notice('Không xuất được save cũ.');return false;}
  }
  function manualSave(){if(saveBlocked&&confirm('Save cũ không đọc được. Ghi đè bằng bể hiện tại? Hành động này không hoàn tác.'))saveBlocked=false;if(save())notice('Đã lưu bể');else reject('Không thể lưu. Hãy xuất JSON.');}
  function resetGame(skipConfirm=false){
    if(!active()||!ready)return false;
    const doReset=()=>{
      const avatar=window.TankProfile?.read(account.tankProfile)?.avatar;
      saveBlocked=false;
      try{localStorage.removeItem(KEY);}catch{}
      startNew();
      if(avatar)account.tankProfile={avatar,fish:null};
      el('ecoPanel')?.close?.();
      const m=el('moreTools');if(m)m.open=false;
      statusUntil=Math.max(statusUntil,performance.now()+5000);
      buildDock();updateSidebarUI();refresh();save();
      notice('🔄 Đã tạo lại bể sinh tồn mới!');
      return true;
    };
    if(skipConfirm)return doReset();
    return hfConfirm('Xóa toàn bộ bể sinh tồn hiện tại (xu, cá, nâng cấp, nợ, Đền Hồi Sinh) và bắt đầu lại Ngày 1 với 1.500 xu?',doReset,{title:'🔄 Reset Sinh Tồn',okText:'Xóa & Chơi lại',danger:true});
  }
  function frame(){if(!active()||!ready)return;const now=performance.now();if(now-lastUI>=250){lastUI=now;refresh();}if(now-lastSave>12000)save();}
  window.addEventListener('pagehide',save);window.addEventListener('beforeunload',save);document.addEventListener('visibilitychange',()=>{if(document.hidden)save();});
  window.FishEconomy={tradeBatch,quoteBatch:list=>simulateBatchSell(list).realTotal,active,ready:()=>ready,restoring:()=>restoring,COST,price,market,sellPrice,fmt,load,capacity,canAdd,canAddBatch,buy,buySpecial,buyBreeder,buyBlackMarket,takeLoan,repayLoan,investNoir,claimNoir,sell,sellOneDirect,sellExtras,openSell,renderSellModal,setSellFilter,setSellSort,setKeepPairs,setSellSpecies,setSellBatch,updateSliderReadout,addTreasure,sellTreasure,sellAllTreasures,treasureCount,spend,credit,recovery,markCast,rescueAid,recordFallenFav,grantSoulPearl,reviveFav,openSoulAltar,shelter,support,upgradeLevel,upgrade,victory,defeat,nextEvent,tick,frame,start,save,manualSave,resetGame,download,downloadLegacySave,upload,notice,refresh,account:()=>({...account}),_rawAccount:()=>account,snapshot,setSaveOwner,serializeFish,escrowRemoveFish,validateTradeFish,importFishJson,loadCloudSnapshot,setVisitMode,isVisiting:()=>visiting,loadVisitSnapshot};
})();
