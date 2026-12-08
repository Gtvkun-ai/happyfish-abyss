'use strict';
// GemMarket: Dedicated Happy Fish Treasure Warehouse & Live Commodity Exchange (supply, demand, daily trends, merchant buy orders).
(() => {
  const RARITY_BY_GROUP = {
    prey:     { label: 'Thường',     cls: 'rar-common',    lore: 'Kết tinh óng ánh từ loài cá bơi đàn, được thợ thủ công vùng vịnh ưa chuộng làm chuỗi hạt.' },
    support:  { label: 'Tinh xảo',   cls: 'rar-uncommon',  lore: 'Mang năng lượng lọc nước thanh khiết, các tiệm giả kim thường thu mua để tinh chế thuốc.' },
    bottom:   { label: 'Quý hiếm',   cls: 'rar-rare',      lore: 'Hình thành dưới áp suất cát đáy biển, ánh xà cừ sâu thẳm rất được thương nhân săn lùng.' },
    fighter:  { label: 'Cực phẩm',   cls: 'rar-epic',      lore: 'Kết tụ từ chiến khí của loài cá đấu sĩ, giới sưu tầm trả giá cao để khảm lên huy hiệu.' },
    predator: { label: 'Huyền thoại',cls: 'rar-legendary', lore: 'Báu vật đỉnh chuỗi thức ăn đại dương, cực kỳ khan hiếm trên các phiên đấu giá quý tộc.' },
    chest:    { label: 'Kho báu',    cls: 'rar-legendary', lore: 'Rương cổ chìm dưới đáy vực chứa đầy vàng nén và đá quý chưa qua chế tác.' },
  };

  const DAILY_HEADLINES = [
    { group: 'predator', title: '🏛️ Đấu giá Hoàng Gia mở cửa', desc: 'Giới quý tộc săn lùng ngọc loài Săn Mồi (+45% nhu cầu).' },
    { group: 'fighter',  title: '⚔️ Hội Đấu Sĩ Đại Dương', desc: 'Các võ đường thu gom ngọc Chiến Binh chế tạo hộ phù (+45% nhu cầu).' },
    { group: 'bottom',   title: '⚓ Bão lớn đánh động tầng đáy', desc: 'Nguồn cung ngọc Tầng Đáy khan hiếm, giá tăng mạnh (+45% nhu cầu).' },
    { group: 'support',  title: '🧪 Mùa bào chế thuốc biển', desc: 'Tiệm dược săn mua ngọc Cộng Sinh thanh lọc (+45% nhu cầu).' },
    { group: 'prey',     title: '💍 Lễ hội trang sức san hô', desc: 'Thợ kim hoàn gom lượng lớn ngọc Cá Đàn (+45% nhu cầu).' },
  ];

  let activeTab = 'warehouse'; // 'warehouse' | 'market'
  let lastRenderKey = '';

  const el = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const active = () => !!window.FishEconomy?.active();
  const fmt = n => window.FishEconomy?.fmt ? FishEconomy.fmt(n) : (Math.round(n).toLocaleString('vi-VN') + ' xu');

  function hash01(seed) {
    const x = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
    return x - Math.floor(x);
  }

  function marketSlot() {
    const day = Math.max(1, Math.floor(world.dayCount || 1));
    const half = (world.dayFloat || 0) >= 0.5 ? 1 : 0;
    return day * 2 + half; // rotates every 12h (00:00 and 12:00)
  }

  function ensureState() {
    const acc = window.FishEconomy?._rawAccount?.();
    if (!acc) return { slot: marketSlot(), soldToday: {}, ordersDone: [] };
    const slot = marketSlot();
    if (!acc.gemMarket || acc.gemMarket.slot !== slot) {
      acc.gemMarket = { slot, soldToday: {}, ordersDone: [] };
    }
    if (!acc.gemMarket.soldToday || typeof acc.gemMarket.soldToday !== 'object') acc.gemMarket.soldToday = {};
    if (!Array.isArray(acc.gemMarket.ordersDone)) acc.gemMarket.ordersDone = [];
    return acc.gemMarket;
  }

  function getHeadline() {
    const day = Math.max(1, Math.floor(world.dayCount || 1));
    return DAILY_HEADLINES[(day - 1) % DAILY_HEADLINES.length];
  }

  function itemInfo(typeId) {
    const def = window.getTreasureDef?.(typeId) || window.TREASURE_DEFS?.[typeId];
    if (!def) return null;
    let group = 'chest';
    let speciesVi = '';
    if (def.speciesId && SPECIES[def.speciesId]) {
      group = SPECIES[def.speciesId].profile.group || 'prey';
      speciesVi = SPECIES[def.speciesId].profile.vi || '';
    } else if (typeId === 'shell') group = 'prey';
    else if (typeId === 'crystal') group = 'bottom';
    else if (typeId === 'sapphire') group = 'fighter';
    else if (typeId === 'star' || typeId === 'ruby') group = 'predator';
    const rar = RARITY_BY_GROUP[group] || RARITY_BY_GROUP.prey;
    const lore = speciesVi
      ? `Viên ngọc kết tinh tự nhiên từ loài ${speciesVi}. ${rar.lore}`
      : rar.lore;
    return { ...def, group, speciesVi, rarity: rar.label, rarCls: rar.cls, lore };
  }

  function quote(typeId) {
    const info = itemInfo(typeId);
    if (!info) return null;
    const slot = marketSlot();
    const st = ensureState();
    const hl = getHeadline();
    const numId = info.speciesId || (typeId.split('').reduce((a, c) => a + c.charCodeAt(0), 0) * 17);
    const r = hash01(numId * 0.137 + slot * 7.31);

    // Base demand multiplier: 0.76x to 1.48x, plus headline boost (+0.42x) or hot spotlight (+0.65x)
    let mult = 0.76 + r * 0.72;
    const isHotPick = hash01(numId * 0.29 + slot * 3.17) > 0.88;
    if (info.group === hl.group) mult += 0.42;
    if (isHotPick) mult += 0.48;

    // Real-world supply saturation: selling lots of the same gem in the same 12h slot softens price (-8%/unit, floor 0.65x)
    const soldN = Math.max(0, Math.floor(Number(st.soldToday[typeId]) || 0));
    const satMul = Math.max(0.65, 1 - soldN * 0.08);
    const finalMult = clamp(mult * satMul, 0.65, 2.15);
    const marketPrice = Math.max(8, Math.round((info.price * finalMult) / 2) * 2);
    const pct = Math.round((marketPrice / Math.max(1, info.price) - 1) * 100);

    let demandLabel = '➖ Bình ổn', demandCls = 'dem-flat';
    if (pct >= 55) { demandLabel = '🔥 Sốt hàng'; demandCls = 'dem-hot'; }
    else if (pct >= 20) { demandLabel = '📈 Nhu cầu cao'; demandCls = 'dem-up'; }
    else if (pct <= -15) { demandLabel = '📉 Dư cung'; demandCls = 'dem-down'; }

    return { ...info, marketPrice, pct, mult: finalMult, soldN, demandLabel, demandCls, isHot: pct >= 55 };
  }

  function dailyOrders() {
    const slot = marketSlot();
    const st = ensureState();
    const allIds = Object.keys(SPECIES).map(Number);
    if (!allIds.length) return [];

    // Order 1: Mira wants a gem from a species currently in the tank (or starter prey/support)
    const tankSpecies = [...new Set(world.fishes.filter(f => !f.isBoss && !f.isKeeper).map(f => f.id))];
    const pool1 = tankSpecies.length ? tankSpecies : allIds.filter(id => ['prey', 'support'].includes(SPECIES[id]?.profile?.group));
    const pick1 = pool1[Math.floor(hash01(slot * 11.3 + 1) * pool1.length)] || allIds[0];
    const info1 = itemInfo('fish_' + pick1);
    const qty1 = 2;
    const pay1 = Math.round((info1.price * qty1 * 1.85 + 35) / 5) * 5;

    // Order 2: Noir wants a rare/fighter/predator/bottom gem (or chest)
    const rarePool = allIds.filter(id => ['bottom', 'fighter', 'predator'].includes(SPECIES[id]?.profile?.group));
    const pick2 = rarePool[Math.floor(hash01(slot * 19.7 + 5) * rarePool.length)] || allIds[0];
    const useChest = hash01(slot * 23.1) > 0.72;
    const tid2 = useChest ? 'chest' : ('fish_' + pick2);
    const info2 = itemInfo(tid2);
    const qty2 = 1;
    const pay2 = Math.round((info2.price * qty2 * 2.05 + 45) / 5) * 5;

    return [
      { key: 'mira_' + slot, buyer: 'Mira · Tiệm Cá', typeId: 'fish_' + pick1, info: info1, qty: qty1, pay: pay1, done: st.ordersDone.includes('mira_' + slot) },
      { key: 'noir_' + slot, buyer: 'Noir · Nhà Sưu Tầm', typeId: tid2, info: info2, qty: qty2, pay: pay2, done: st.ordersDone.includes('noir_' + slot) },
    ];
  }

  function sellOne(typeId, qty = 1) {
    if (!active() || !FishEconomy.ready()) return 0;
    const acc = FishEconomy._rawAccount?.();
    if (!acc) return 0;
    const bag = acc.treasures || {};
    const have = Math.floor(Number(bag[typeId]) || 0);
    const n = Math.min(have, Math.max(1, Math.floor(Number(qty) || 1)));
    if (n <= 0) return 0;

    const st = ensureState();
    let totalEarned = 0;
    let lastName = '';
    for (let i = 0; i < n; i++) {
      const q = quote(typeId);
      if (!q) break;
      totalEarned += q.marketPrice;
      lastName = q.name;
      st.soldToday[typeId] = (st.soldToday[typeId] || 0) + 1;
    }
    bag[typeId] = have - n;
    if (bag[typeId] <= 0) delete bag[typeId];
    FishEconomy.credit(totalEarned, `Sàn Ngọc: bán ${n}× ${lastName}`);
    addLog(`💎 Sàn Ngọc: bán <b>${n}× ${lastName}</b> thu về <b>+${fmt(totalEarned)}</b>`, 'birth');
    soundEffect('ui');
    render(true);
    FishEconomy.refresh();
    FishEconomy.save();
    return totalEarned;
  }

  function sellAll() {
    if (!active() || !FishEconomy.ready()) return 0;
    const acc = FishEconomy._rawAccount?.();
    if (!acc) return 0;
    const bag = acc.treasures || {};
    const ids = Object.keys(bag).filter(k => (Number(bag[k]) || 0) > 0);
    if (!ids.length) return 0;
    let totalEarned = 0, totalQty = 0;
    const st = ensureState();
    for (const id of ids) {
      const have = Math.floor(Number(bag[id]) || 0);
      for (let i = 0; i < have; i++) {
        const q = quote(id);
        if (!q) break;
        totalEarned += q.marketPrice;
        st.soldToday[id] = (st.soldToday[id] || 0) + 1;
        totalQty++;
      }
      delete bag[id];
    }
    if (totalQty > 0) {
      FishEconomy.credit(totalEarned, `Xả kho ${totalQty} báu vật`);
      addLog(`💎 Đã xả kho <b>${totalQty} báu vật</b> theo giá sàn · <b>+${fmt(totalEarned)}</b>`, 'birth');
      soundEffect('birth');
      render(true);
      FishEconomy.refresh();
      FishEconomy.save();
    }
    return totalEarned;
  }

  function fulfillOrder(orderKey) {
    if (!active() || !FishEconomy.ready()) return false;
    const ord = dailyOrders().find(o => o.key === orderKey);
    if (!ord || ord.done) return false;
    const acc = FishEconomy._rawAccount?.();
    if (!acc) return false;
    const bag = acc.treasures || {};
    const have = Math.floor(Number(bag[ord.typeId]) || 0);
    if (have < ord.qty) {
      FishEconomy.notice(`Cần ${ord.qty}× ${ord.info.name} (đang có ${have})`);
      return false;
    }
    bag[ord.typeId] = have - ord.qty;
    if (bag[ord.typeId] <= 0) delete bag[ord.typeId];
    const st = ensureState();
    st.ordersDone.push(ord.key);
    FishEconomy.credit(ord.pay, `Giao đơn ${ord.buyer}: ${ord.qty}× ${ord.info.name}`);
    addLog(`🤝 Hoàn thành đơn thu mua của <b>${ord.buyer}</b> (${ord.qty}× ${ord.info.name}) · <b>+${fmt(ord.pay)}</b>!`, 'birth');
    soundEffect('birth');
    render(true);
    FishEconomy.refresh();
    FishEconomy.save();
    return true;
  }

  function setTab(tab) {
    activeTab = tab === 'market' ? 'market' : 'warehouse';
    render(true);
  }

  function open(tab) {
    if (!active() || !FishEconomy.ready()) return;
    if (tab) activeTab = tab;
    const dlg = el('gemMarketModal');
    if (!dlg) return;
    if (!dlg.open) dlg.showModal();
    render(true);
  }

  function updateNavBadge() {
    const lbl = el('gemNavLbl');
    if (!lbl) return;
    const cnt = window.FishEconomy?.treasureCount?.() || 0;
    const acc = window.FishEconomy?.account?.();
    const bag = acc?.treasures || {};
    const hasHot = Object.keys(bag).some(id => (Number(bag[id]) || 0) > 0 && quote(id)?.isHot);
    lbl.textContent = cnt > 0 ? `Kho ngọc (${cnt}${hasHot ? '🔥' : ''})` : 'Kho ngọc';
  }

  function render(force = false) {
    updateNavBadge();
    const dlg = el('gemMarketModal'), body = el('gemMarketBody');
    if (!dlg?.open || !body) return;
    const acc = window.FishEconomy?.account?.() || {};
    const bag = acc.treasures || {};
    const slot = marketSlot();
    const key = JSON.stringify([activeTab, slot, acc.cash, bag, acc.gemMarket?.soldToday, acc.gemMarket?.ordersDone]);
    if (!force && key === lastRenderKey) return;
    lastRenderKey = key;

    const hl = getHeadline();
    const orders = dailyOrders();
    const owned = Object.entries(bag)
      .map(([id, raw]) => {
        const qty = Math.max(0, Math.floor(Number(raw) || 0));
        const q = qty > 0 ? quote(id) : null;
        return q ? { ...q, qty } : null;
      })
      .filter(Boolean)
      .sort((a, b) => (b.marketPrice * b.qty) - (a.marketPrice * a.qty));

    const totalQty = owned.reduce((s, x) => s + x.qty, 0);
    const totalBase = owned.reduce((s, x) => s + x.price * x.qty, 0);
    const totalMkt = owned.reduce((s, x) => s + x.marketPrice * x.qty, 0);
    const diffPct = totalBase > 0 ? Math.round((totalMkt / totalBase - 1) * 100) : 0;

    const tabsHtml = `
      <div class="gm-topbar">
        <div class="hf-chip-row">
          <button type="button" class="hf-chip ${activeTab === 'warehouse' ? 'active' : ''}" onclick="GemMarket.setTab('warehouse')">📦 Kho Báu Vật (${totalQty})</button>
          <button type="button" class="hf-chip ${activeTab === 'market' ? 'active' : ''}" onclick="GemMarket.setTab('market')">📈 Sàn &amp; Nhu Cầu Hôm Nay</button>
        </div>
        <div class="gm-headline"><b>${hl.title}</b> · <small>${hl.desc}</small></div>
      </div>`;

    if (activeTab === 'warehouse') {
      const summary = `
        <div class="hf-sell-summary gm-summary">
          <div>
            <b>${totalQty} vật phẩm</b> trong kho · Giá trị gốc <b>${fmt(totalBase)}</b> → Giá sàn hiện tại
            <span class="hf-price-chip inline"><img src="ui/hf/coin.png" alt=""><b>${fmt(totalMkt)}</b></span>
            ${totalBase > 0 ? `<span class="gm-pct ${diffPct >= 0 ? 'up' : 'down'}">${diffPct >= 0 ? '+' : ''}${diffPct}%</span>` : ''}
          </div>
          <div class="gm-sum-actions">
            <small>💡 Mẹo: Ôm hàng khi <b>📉 Dư cung</b>, chờ phiên <b>🔥 Sốt hàng</b> (đổi giá lúc 00:00 &amp; 12:00) hoặc giao <b>Đơn Thu Mua</b> để lời gấp đôi!</small>
            ${totalQty > 0 ? `<button type="button" class="hf-btn hf-btn-yellow hf-btn-sm" onclick="GemMarket.sellAll()">💰 Xả toàn kho · +${fmt(totalMkt)}</button>` : ''}
          </div>
        </div>`;

      const cards = owned.length
        ? `<div class="gm-grid">${owned.map(it => `
            <article class="gm-card">
              <div class="gm-card-head">
                <img src="${it.icon}" alt="${esc(it.name)}">
                <div class="gm-card-meta">
                  <div class="gm-card-title"><b>${esc(it.name)}</b> <span class="gm-qty">×${it.qty}</span></div>
                  <div class="gm-badges">
                    <span class="gm-rar ${it.rarCls}">${it.rarity}</span>
                    <span class="gm-dem ${it.demandCls}">${it.demandLabel} (${it.pct >= 0 ? '+' : ''}${it.pct}%)</span>
                  </div>
                </div>
              </div>
              <p class="gm-lore">${esc(it.lore)}</p>
              <div class="gm-price-row">
                <small>Giá gốc: <s>${fmt(it.price)}</s></small>
                <span class="hf-price-chip"><img src="ui/hf/coin.png" alt=""><b>${fmt(it.marketPrice)}</b></span>
              </div>
              ${it.soldN > 0 ? `<small class="gm-sat">Đã xả ${it.soldN} viên phiên này (bão hòa -${Math.min(35, it.soldN * 8)}%)</small>` : ''}
              <div class="gm-card-btns">
                <button type="button" class="hf-btn hf-btn-green hf-btn-sm" onclick="GemMarket.sellOne('${it.id}',1)">Bán 1</button>
                ${it.qty > 1 ? `<button type="button" class="hf-btn hf-btn-yellow hf-btn-sm" onclick="GemMarket.sellOne('${it.id}',${it.qty})">Bán hết (${it.qty})</button>` : ''}
              </div>
            </article>`).join('')}</div>`
        : `<div class="gm-empty"><img src="ui/hf/gem_shell.png" alt=""><b>Kho báu vật đang trống</b><small>Nuôi cá no (≥60%) &amp; khỏe trong bể sẽ tự nhả ngọc riêng của từng loài — click nhặt (hoặc để Ốc/Tép/Cua nhặt hộ) để tích trữ và bán trên Sàn Ngọc!</small></div>`;

      body.innerHTML = tabsHtml + summary + cards;
      return;
    }

    // Tab 2: Live Commodity Market Board + Merchant Buy Orders
    const orderCards = orders.map(o => {
      const have = Math.floor(Number(bag[o.typeId]) || 0);
      const can = !o.done && have >= o.qty;
      return `<div class="gm-order-card ${o.done ? 'is-done' : ''}">
        <img src="${o.info.icon}" alt="${esc(o.info.name)}">
        <div class="gm-order-info">
          <b>${esc(o.buyer)} cần ${o.qty}× ${esc(o.info.name)}</b>
          <small>Trong kho: <b>${have}/${o.qty}</b> · Trả thưởng cao vượt sàn: <b>${fmt(o.pay)}</b></small>
        </div>
        <button type="button" class="hf-btn ${o.done ? '' : (can ? 'hf-btn-green' : 'hf-btn-blue')} hf-btn-sm" ${!can ? 'disabled' : ''} onclick="GemMarket.fulfillOrder('${o.key}')">${o.done ? '✅ Đã giao' : (can ? '🤝 Giao ngay' : 'Chưa đủ')}</button>
      </div>`;
    }).join('');

    // Build market ticker of top hot & active gems (all 36 species + chest, sorted by highest demand %)
    const boardList = ['chest', ...Object.keys(SPECIES).map(id => 'fish_' + id)]
      .map(id => {
        const q = quote(id);
        return q ? { ...q, have: Math.floor(Number(bag[id]) || 0) } : null;
      })
      .filter(Boolean)
      .sort((a, b) => (b.have > 0 ? 1 : 0) - (a.have > 0 ? 1 : 0) || b.pct - a.pct);

    const tickerRows = boardList.slice(0, 16).map(it => `
      <div class="gm-ticker-row ${it.have > 0 ? 'has-stock' : ''}">
        <img src="${it.icon}" alt="${esc(it.name)}">
        <div class="gm-t-name">
          <b>${esc(it.name)}</b>
          <small><span class="gm-rar ${it.rarCls}">${it.rarity}</span> · Kho: <b>${it.have}</b></small>
        </div>
        <div class="gm-t-price">
          <span class="gm-dem ${it.demandCls}">${it.demandLabel}</span>
          <b>${fmt(it.marketPrice)} <small>(${it.pct >= 0 ? '+' : ''}${it.pct}%)</small></b>
        </div>
        ${it.have > 0 ? `<button type="button" class="hf-btn hf-btn-green hf-btn-sm" onclick="GemMarket.sellOne('${it.id}',1)">Bán 1</button>` : '<span class="gm-t-none">Chưa có</span>'}
      </div>`).join('');

    body.innerHTML = tabsHtml + `
      <section class="gm-orders">
        <h4>🤝 Đơn Thu Mua Đặc Biệt (Đổi lúc 00:00 &amp; 12:00)</h4>
        <div class="gm-order-list">${orderCards}</div>
      </section>
      <section class="gm-board">
        <h4>📊 Bảng Giá Sàn Ngọc (Giá thực tế theo cung – cầu)</h4>
        <small class="gm-board-note">Xả bán liên tiếp cùng 1 loại trong phiên sẽ làm bão hòa giá (-8%/viên). Nên bán khi gặp <b>🔥 Sốt hàng</b> hoặc giao <b>Đơn Thu Mua</b>.</small>
        <div class="gm-ticker-list">${tickerRows}</div>
      </section>`;
  }

  window.GemMarket = {
    open,
    setTab,
    render,
    updateNavBadge,
    quote,
    itemInfo,
    dailyOrders,
    sellOne,
    sellAll,
    fulfillOrder,
  };
})();
