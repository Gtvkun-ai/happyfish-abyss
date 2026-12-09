'use strict';
// HappyFish Abyss — Online Auth, Cloud Save JSON & P2P Fish Market (Supabase)
(() => {
  const SUPABASE_URL = 'https://fqxlyxjxunjyagpnpyap.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_fccQkBY-54KzM72P5XQNlg_6e0o89wN';
  const AUTO_SAVE_DEBOUNCE_MS = 25000;
  const INBOX_POLL_MS = 60000;

  let sb = null;
  let user = null;
  let profile = null;
  let cloudVersion = 1;
  let lastCloudSyncAt = null;
  let cloudDirty = false;
  let cloudSyncTimer = null;
  let cloudSyncing = false;
  let inboxPollTimer = null;
  let authMode = 'login';
  let marketTab = 'browse';
  let marketSearch = '';
  let marketSort = 'newest';
  let cachedListings = [];
  let cachedMyListings = [];
  let cachedInbox = [];
  let loadingMarket = false;
  let pausedByGate = false;
  let initialized = false;

  const el = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const fmtXu = n => (window.FishEconomy?.fmt ? FishEconomy.fmt(n) : Math.round(n || 0).toLocaleString('vi-VN') + ' xu');

  function isEnabled() {
    return !!(typeof window !== 'undefined' && window.FishEconomy?.active?.() && window.supabase?.createClient);
  }

  function ensureClient() {
    if (sb) return sb;
    if (!isEnabled()) return null;
    sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    });
    return sb;
  }

  function formatRemaining(expiresAt) {
    const ms = new Date(expiresAt).getTime() - Date.now();
    if (!Number.isFinite(ms) || ms <= 0) return { text: 'Đã hết hạn 3 ngày', urgent: true, expired: true };
    const totalMin = Math.floor(ms / 60000);
    const days = Math.floor(totalMin / 1440);
    const hours = Math.floor((totalMin % 1440) / 60);
    const mins = totalMin % 60;
    const parts = [];
    if (days > 0) parts.push(`${days}n`);
    if (hours > 0 || days > 0) parts.push(`${hours}g`);
    parts.push(`${mins}p`);
    return { text: 'Còn ' + parts.join(' '), urgent: ms < 6 * 3600000, expired: false };
  }

  function formatTimeShort(ts) {
    if (!ts) return 'Chưa đồng bộ';
    const d = new Date(ts);
    return d.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function setAuthMsg(text, kind = '') {
    const box = el('onlineAuthMsg');
    if (!box) return;
    if (!text) { box.hidden = true; box.textContent = ''; box.className = 'online-msg'; return; }
    box.hidden = false;
    box.className = 'online-msg' + (kind ? ' ' + kind : '');
    box.textContent = text;
  }

  function setAuthMode(mode) {
    authMode = mode === 'register' ? 'register' : 'login';
    const loginTab = el('onlineTabLogin');
    const regTab = el('onlineTabRegister');
    const nameWrap = el('onlineNameWrap');
    const submitBtn = el('onlineAuthSubmit');
    if (loginTab) loginTab.classList.toggle('active', authMode === 'login');
    if (regTab) regTab.classList.toggle('active', authMode === 'register');
    if (nameWrap) nameWrap.hidden = authMode !== 'register';
    if (submitBtn) submitBtn.textContent = authMode === 'register' ? '🚀 Tạo tài khoản & Vào bể' : '🔑 Đăng nhập & Tải bể';
    setAuthMsg('');
  }

  function openAuthGate() {
    const dlg = el('onlineAuthModal');
    if (!dlg) return;
    if (typeof window.setSpeed === 'function' && window.world?.speed > 0) {
      pausedByGate = true;
      window.setSpeed(0);
    }
    setAuthMode(authMode);
    if (!dlg.open) dlg.showModal();
  }

  function closeAuthGate() {
    const dlg = el('onlineAuthModal');
    if (dlg?.open) dlg.close();
    if (pausedByGate && typeof window.setSpeed === 'function') {
      pausedByGate = false;
      window.setSpeed(1);
    }
  }

  function updateNavBadge(count) {
    const badge = el('onlineInboxBadge');
    if (!badge) return;
    if (count > 0) {
      badge.textContent = count > 99 ? '99+' : String(count);
      badge.hidden = false;
    } else {
      badge.textContent = '';
      badge.hidden = true;
    }
  }

  async function ensureProfile(preferredName) {
    if (!sb || !user) return null;
    const { data: existing } = await sb
      .from('profiles')
      .select('id, display_name')
      .eq('id', user.id)
      .maybeSingle();

    if (existing) {
      profile = existing;
      return profile;
    }

    const fallback = (preferredName || user.user_metadata?.display_name || user.email?.split('@')[0] || 'Ngư Dân').trim().slice(0, 32);
    const cleanName = fallback.length >= 2 ? fallback : 'Ngư Dân ' + user.id.slice(0, 4);
    const { data: inserted, error } = await sb
      .from('profiles')
      .upsert({ id: user.id, display_name: cleanName, updated_at: new Date().toISOString() })
      .select('id, display_name')
      .single();

    if (!error && inserted) {
      profile = inserted;
    } else {
      profile = { id: user.id, display_name: cleanName };
    }
    return profile;
  }

  async function pullCloudSave(forceReplace = false) {
    if (!sb || !user || !window.FishEconomy?.ready?.()) return false;
    const { data, error } = await sb
      .from('player_saves')
      .select('save_json, version, updated_at')
      .eq('user_id', user.id)
      .maybeSingle();

    if (error) {
      console.warn('Cloud save fetch error:', error.message);
      return false;
    }

    if (!data?.save_json) {
      // Fresh Online account: ALWAYS start cleanly from Day 1 (never inherit old/other-account local tank)
      FishEconomy.resetGame?.(true);
      await syncCloudSave(true);
      window.addLog?.(`🌊 Chào mừng <b>${esc(profile?.display_name || user.email)}</b> gia nhập bản Online — bắt đầu công bằng từ Ngày 1!`, 'birth');
      return true;
    }

    cloudVersion = Number(data.version) || 1;
    lastCloudSyncAt = data.updated_at || new Date().toISOString();

    if (forceReplace || data.save_json) {
      const ok = FishEconomy.loadCloudSnapshot(data.save_json);
      if (ok) {
        cloudDirty = false;
        window.addLog?.(`☁️ Đã đồng bộ bể cá Cloud của <b>${esc(profile?.display_name || user.email)}</b> (v${cloudVersion}).`, 'birth');
      }
      return ok;
    }
    return false;
  }

  async function syncCloudSave(force = false) {
    if (!sb || !user || !window.FishEconomy?.ready?.()) return false;
    if (cloudSyncing) return false;
    if (!force && !cloudDirty) return false;

    cloudSyncing = true;
    try {
      const rawStr = FishEconomy.snapshot();
      const saveObj = JSON.parse(rawStr);
      const acc = FishEconomy.account?.() || {};
      const nextVersion = cloudVersion + 1;
      const nowIso = new Date().toISOString();

      const { error } = await sb.from('player_saves').upsert({
        user_id: user.id,
        save_json: saveObj,
        version: nextVersion,
        coins: Math.max(0, Math.round(Number(acc.cash) || 0)),
        day: Math.max(1, Math.round(Number(window.world?.dayCount) || 1)),
        fish_count: Array.isArray(window.world?.fishes) ? window.world.fishes.length : 0,
        updated_at: nowIso,
      }, { onConflict: 'user_id' });

      if (error) {
        console.warn('Cloud save upload failed:', error.message);
        return false;
      }

      cloudVersion = nextVersion;
      lastCloudSyncAt = nowIso;
      cloudDirty = false;
      renderOnlineHeader();
      return true;
    } catch (e) {
      console.warn('Cloud save exception:', e);
      return false;
    } finally {
      cloudSyncing = false;
    }
  }

  function scheduleCloudSave() {
    if (!sb || !user) return;
    cloudDirty = true;
    if (cloudSyncTimer) return;
    cloudSyncTimer = setTimeout(() => {
      cloudSyncTimer = null;
      syncCloudSave(false);
    }, AUTO_SAVE_DEBOUNCE_MS);
  }

  async function refreshInboxBadge() {
    if (!sb || !user) { updateNavBadge(0); return 0; }
    const { count, error } = await sb
      .from('player_inbox')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .eq('claimed', false);
    const n = error ? 0 : (count || 0);
    updateNavBadge(n);
    return n;
  }

  async function onSignedIn(sessionUser, preferredName) {
    user = sessionUser;
    await ensureProfile(preferredName);
    closeAuthGate();
    await pullCloudSave(true);
    // Sweep expired 3-day listings in background & check inbox
    sb.rpc('sweep_expired_listings').then(() => refreshInboxBadge()).catch(() => refreshInboxBadge());
    if (inboxPollTimer) clearInterval(inboxPollTimer);
    inboxPollTimer = setInterval(refreshInboxBadge, INBOX_POLL_MS);
    renderOnlineHeader();
  }

  async function submitAuth(ev) {
    if (ev) ev.preventDefault();
    const client = ensureClient();
    if (!client) return setAuthMsg('Không tải được thư viện Supabase. Kiểm tra kết nối mạng.', 'err');

    const email = (el('onlineEmail')?.value || '').trim();
    const password = el('onlinePassword')?.value || '';
    const displayName = (el('onlineDisplayName')?.value || '').trim();
    const btn = el('onlineAuthSubmit');

    if (!email || !password) return setAuthMsg('Vui lòng nhập đầy đủ Email và Mật khẩu.', 'err');
    if (password.length < 6) return setAuthMsg('Mật khẩu cần tối thiểu 6 ký tự.', 'err');
    if (authMode === 'register' && displayName.length < 2) {
      return setAuthMsg('Tên hiển thị cần ít nhất 2 ký tự.', 'err');
    }

    if (btn) btn.disabled = true;
    setAuthMsg(authMode === 'register' ? 'Đang tạo tài khoản...' : 'Đang đăng nhập...');

    try {
      if (authMode === 'register') {
        const { data, error } = await client.auth.signUp({
          email,
          password,
          options: { data: { display_name: displayName } },
        });
        if (error) throw error;
        if (data?.session?.user) {
          setAuthMsg('Đăng ký thành công! Đang vào bể...', 'ok');
          await onSignedIn(data.session.user, displayName);
        } else {
          setAuthMsg('Đăng ký thành công! Hãy mở hộp thư Email để xác nhận tài khoản rồi quay lại đăng nhập.', 'ok');
          setAuthMode('login');
        }
      } else {
        const { data, error } = await client.auth.signInWithPassword({ email, password });
        if (error) throw error;
        if (data?.user) {
          setAuthMsg('Đăng nhập thành công! Đang đồng bộ bể cá...', 'ok');
          await onSignedIn(data.user);
        }
      }
    } catch (err) {
      const msg = err?.message || 'Lỗi xác thực';
      if (/Invalid login credentials/i.test(msg)) setAuthMsg('Sai email hoặc mật khẩu.', 'err');
      else if (/User already registered/i.test(msg)) setAuthMsg('Email này đã đăng ký. Hãy chuyển sang tab Đăng nhập.', 'err');
      else if (/Email not confirmed/i.test(msg)) setAuthMsg('Email chưa được xác nhận. Kiểm tra hộp thư hoặc tắt Confirm Email trong Supabase Auth.', 'err');
      else setAuthMsg(msg, 'err');
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  async function signOut() {
    if (!sb) return;
    await syncCloudSave(true);
    await sb.auth.signOut();
    user = null;
    profile = null;
    cachedListings = [];
    cachedMyListings = [];
    cachedInbox = [];
    if (inboxPollTimer) { clearInterval(inboxPollTimer); inboxPollTimer = null; }
    updateNavBadge(0);
    el('onlineMarketModal')?.close?.();
    FishEconomy.resetGame?.(true);
    openAuthGate();
  }

  async function manualCloudSave() {
    if (!user) return openAuthGate();
    const ok = await syncCloudSave(true);
    if (ok) {
      FishEconomy.notice(`☁️ Đã lưu Cloud Save (v${cloudVersion})`);
      renderOnlineHeader();
    } else {
      FishEconomy.notice('⚠️ Lưu Cloud thất bại, thử lại sau');
    }
  }

  async function manualCloudReload() {
    if (!user) return openAuthGate();
    if (!confirm('Tải lại bể từ Cloud Save sẽ ghi đè trạng thái hiện tại trên máy. Tiếp tục?')) return;
    const ok = await pullCloudSave(true);
    if (ok) renderMarketBody();
    else FishEconomy.notice('⚠️ Không thể tải Cloud Save');
  }

  // ==================== P2P FISH MARKET ====================
  function renderOnlineHeader() {
    const bar = el('onlineMarketHeader');
    if (!bar) return;
    if (!user) {
      bar.innerHTML = `<div class="online-user-info"><b>Chưa đăng nhập</b><small>Đăng nhập để dùng Cloud Save &amp; Chợ Cá Online</small></div><button class="hf-btn hf-btn-green hf-btn-sm" onclick="HappyOnline.openAuthGate()">Đăng nhập</button>`;
      return;
    }
    const name = esc(profile?.display_name || user.email || 'Ngư Dân');
    const syncLabel = lastCloudSyncAt ? `☁️ Đồng bộ lúc ${formatTimeShort(lastCloudSyncAt)} (v${cloudVersion})` : '☁️ Chưa đồng bộ';
    bar.innerHTML = `
      <div class="online-user-info">
        <b>👤 ${name}</b>
        <small>${syncLabel} · 💰 ${fmtXu(FishEconomy.account().cash)}</small>
      </div>
      <div class="online-user-actions">
        <button type="button" class="hf-btn hf-btn-blue hf-btn-sm" onclick="HappyOnline.manualCloudSave()">☁️ Lưu Cloud</button>
        <button type="button" class="hf-btn hf-btn-sm" onclick="HappyOnline.manualCloudReload()">📥 Tải Cloud</button>
        <button type="button" class="hf-btn hf-btn-red hf-btn-sm" onclick="HappyOnline.signOut()">🚪 Đăng xuất</button>
      </div>
    `;
  }

  async function refreshMarketData() {
    if (!sb || !user) return;
    loadingMarket = true;
    renderMarketBody();
    try {
      // Auto-drop any listings past 3 real-world days back into sellers' inboxes
      await sb.rpc('sweep_expired_listings');

      const [browseRes, mineRes, inboxRes] = await Promise.all([
        sb.from('market_listings')
          .select('*')
          .eq('status', 'active')
          .gt('expires_at', new Date().toISOString())
          .order('created_at', { ascending: false })
          .limit(80),
        sb.from('market_listings')
          .select('*')
          .eq('seller_id', user.id)
          .order('created_at', { ascending: false })
          .limit(40),
        sb.from('player_inbox')
          .select('*')
          .eq('user_id', user.id)
          .eq('claimed', false)
          .order('created_at', { ascending: false })
          .limit(50),
      ]);

      cachedListings = browseRes.data || [];
      cachedMyListings = mineRes.data || [];
      cachedInbox = inboxRes.data || [];
      updateNavBadge(cachedInbox.length);
    } catch (e) {
      console.warn('Market refresh failed:', e);
    } finally {
      loadingMarket = false;
      renderOnlineHeader();
      renderMarketBody();
    }
  }

  function openMarket(tab) {
    if (!isEnabled()) return;
    if (!user) return openAuthGate();
    if (tab) marketTab = tab;
    const dlg = el('onlineMarketModal');
    if (!dlg) return;
    renderOnlineHeader();
    if (!dlg.open) dlg.showModal();
    refreshMarketData();
  }

  function setMarketTab(tab) {
    marketTab = tab;
    renderMarketBody();
  }

  function setMarketFilter(q) {
    marketSearch = (q || '').trim().toLowerCase();
    renderMarketBody();
  }

  function setMarketSort(s) {
    marketSort = s || 'newest';
    renderMarketBody();
  }

  function fishTagsHtml(rec, hasCrown) {
    const tags = [];
    if (hasCrown || rec?.kingCrown) tags.push('<span class="online-tag crown">👑 Vua Biển</span>');
    const muts = rec?.genes?.mutations;
    if (Array.isArray(muts) && muts.length) {
      tags.push(`<span class="online-tag">🧬 ${muts.length} đột biến</span>`);
    }
    if (rec?.genes?.colorLabel) {
      tags.push(`<span class="online-tag">🎨 ${esc(rec.genes.colorLabel)}</span>`);
    }
    return tags.join('');
  }

  function renderBrowseTab() {
    let list = cachedListings.slice();
    if (marketSearch) {
      list = list.filter(x => {
        const spName = window.SPECIES?.[x.species_id]?.profile?.vi || '';
        return (x.fish_name + ' ' + spName + ' ' + x.seller_name).toLowerCase().includes(marketSearch);
      });
    }
    if (marketSort === 'price_asc') list.sort((a, b) => a.price - b.price);
    else if (marketSort === 'price_desc') list.sort((a, b) => b.price - a.price);
    else if (marketSort === 'expiring') list.sort((a, b) => new Date(a.expires_at) - new Date(b.expires_at));

    const cash = FishEconomy.account().cash;
    const controls = `
      <div class="online-filters">
        <input type="text" placeholder="🔍 Tìm tên cá, loài hoặc người bán..." value="${esc(marketSearch)}" oninput="HappyOnline.setMarketFilter(this.value)">
        <select onchange="HappyOnline.setMarketSort(this.value)">
          <option value="newest" ${marketSort === 'newest' ? 'selected' : ''}>Mới đăng nhất</option>
          <option value="price_asc" ${marketSort === 'price_asc' ? 'selected' : ''}>Giá thấp → cao</option>
          <option value="price_desc" ${marketSort === 'price_desc' ? 'selected' : ''}>Giá cao → thấp</option>
          <option value="expiring" ${marketSort === 'expiring' ? 'selected' : ''}>Sắp hết hạn 3 ngày</option>
        </select>
        <button type="button" class="hf-btn hf-btn-blue hf-btn-sm" onclick="HappyOnline.refreshMarketData()">🔄 Làm mới</button>
      </div>
    `;

    if (loadingMarket) return controls + '<div class="online-empty">⏳ Đang tải Chợ Cá Online...</div>';
    if (!list.length) return controls + '<div class="online-empty">Chưa có cá nào đang treo bán. Hãy sang tab <b>📤 Treo Bán Cá</b> để đăng bán cá hiếm của bạn!</div>';

    const cards = list.map(item => {
      const sp = window.SPECIES?.[item.species_id];
      const icon = sp?.iconUrl || 'icons/pwa-192.png';
      const spVi = sp?.profile?.vi || ('Loài #' + item.species_id);
      const rem = formatRemaining(item.expires_at);
      const isOwn = item.seller_id === user.id;
      const canAfford = cash >= item.price;
      const btn = isOwn
        ? `<button type="button" class="hf-btn hf-btn-red hf-btn-sm" onclick="HappyOnline.reclaimListing('${item.id}')">↩️ Gỡ chợ</button>`
        : `<button type="button" class="hf-btn hf-btn-green hf-btn-sm" ${!canAfford || rem.expired ? 'disabled' : ''} onclick="HappyOnline.buyListing('${item.id}')">${canAfford ? '🛒 Mua ngay' : 'Thiếu xu'}</button>`;

      return `
        <div class="online-card ${isOwn ? 'is-own' : ''}">
          <div class="online-card-top">
            <img class="online-card-ico" src="${esc(icon)}" alt="">
            <div class="online-card-meta">
              <b>${esc(item.fish_name)}</b>
              <small>${esc(spVi)} · Lv.${item.fish_level} · F${item.fish_gen}</small>
              <small>👤 ${esc(item.seller_name)}</small>
            </div>
          </div>
          <div class="online-tags">
            ${fishTagsHtml(item.fish_json, item.has_crown)}
            <span class="online-tag timer ${rem.urgent ? 'urgent' : ''}">⏳ ${rem.text}</span>
          </div>
          <div class="online-card-foot">
            <span class="online-price">💰 ${fmtXu(item.price)}</span>
            ${btn}
          </div>
        </div>
      `;
    }).join('');

    return controls + `<div class="online-grid">${cards}</div>`;
  }

  function renderSellTab() {
    const eligible = (window.world?.fishes || []).filter(f => !f.isBoss && !f.isKeeper && !f.favorite && f.hp > 0);
    const inRaid = !!(window.world?.eventState?.active && window.isRaidEvent?.());

    const tankSection = inRaid
      ? '<div class="online-empty">⚔️ Đang có Raid Boss — không thể ký gửi cá lên chợ lúc này!</div>'
      : !eligible.length
        ? '<div class="online-empty">Không có cá đủ điều kiện treo bán (cá đang gắn ⭐ Yêu thích, Boss hoặc Pet sẽ được bảo vệ).</div>'
        : eligible.map(f => {
            const sp = window.SPECIES?.[f.id];
            const npcVal = Math.max(10, FishEconomy.sellPrice(f));
            const suggested = Math.max(20, Math.round(npcVal * 1.4 / 10) * 10);
            return `
              <div class="online-list-row">
                <div class="online-card-top" style="flex:1;min-width:190px">
                  <img class="online-card-ico" src="${esc(sp?.iconUrl || 'icons/pwa-192.png')}" alt="">
                  <div class="online-card-meta">
                    <b>${esc(f.name)} ${f.kingCrown ? '👑' : ''}</b>
                    <small>${esc(sp?.profile?.vi || 'Cá')} · Lv.${f.level || 1} · F${f.generation || 0} · Giá NPC ~${fmtXu(npcVal)}</small>
                  </div>
                </div>
                <div style="display:flex;align-items:center;gap:6px">
                  <input id="listPrice_${f.uid}" type="number" min="10" max="10000000" step="10" value="${suggested}" aria-label="Giá bán">
                  <button type="button" class="hf-btn hf-btn-green hf-btn-sm" onclick="HappyOnline.listFish(${f.uid})">📌 Treo 3 ngày</button>
                </div>
              </div>
            `;
          }).join('');

    const myRows = !cachedMyListings.length
      ? '<div class="online-empty">Bạn chưa treo bán con cá nào trên Chợ Cá Online.</div>'
      : `<div class="online-grid">${cachedMyListings.map(item => {
          const sp = window.SPECIES?.[item.species_id];
          const rem = formatRemaining(item.expires_at);
          const statusMap = {
            active: rem.expired ? '⏰ Hết hạn (chờ thu hồi)' : '🟢 Đang treo bán',
            sold: '✅ Đã bán (tiền ở Hộp Thư)',
            expired: '⏰ Đã rớt sau 3 ngày (cá ở Hộp Thư)',
            cancelled: '↩️ Đã gỡ chợ (cá ở Hộp Thư)',
          };
          return `
            <div class="online-card ${item.status === 'expired' || rem.expired ? 'is-expired' : 'is-own'}">
              <div class="online-card-top">
                <img class="online-card-ico" src="${esc(sp?.iconUrl || 'icons/pwa-192.png')}" alt="">
                <div class="online-card-meta">
                  <b>${esc(item.fish_name)}</b>
                  <small>Lv.${item.fish_level} · F${item.fish_gen} · 💰 ${fmtXu(item.price)}</small>
                  <small>${statusMap[item.status] || item.status}</small>
                </div>
              </div>
              <div class="online-card-foot">
                <span class="online-tag timer ${rem.urgent ? 'urgent' : ''}">${item.status === 'active' ? '⏳ ' + rem.text : new Date(item.created_at).toLocaleDateString('vi-VN')}</span>
                ${item.status === 'active' ? `<button type="button" class="hf-btn hf-btn-red hf-btn-sm" onclick="HappyOnline.reclaimListing('${item.id}')">${rem.expired ? '📥 Thu hồi cá' : '↩️ Gỡ khỏi chợ'}</button>` : ''}
              </div>
            </div>
          `;
        }).join('')}</div>`;

    return `
      <div class="online-msg" style="margin-bottom:8px">📌 Cá treo lên chợ sẽ tạm rời bể và hiển thị trong <b>3 ngày ngoài đời (72 giờ)</b>. Nếu không ai mua, cá tự động rớt về <b>Hộp Thư</b> để bạn thu hồi nguyên gen &amp; cấp. Phí giao dịch chợ: <b>5%</b> khi bán thành công.</div>
      <div class="online-section-title">🐟 Chọn cá trong bể để ký gửi lên chợ</div>
      <div style="max-height:24vh;overflow-y:auto;padding-right:2px">${tankSection}</div>
      <div class="online-section-title">📋 Lịch sử treo bán của tôi (${cachedMyListings.length})</div>
      ${myRows}
    `;
  }

  function renderInboxTab() {
    if (loadingMarket) return '<div class="online-empty">⏳ Đang kiểm tra Hộp Thư...</div>';
    if (!cachedInbox.length) return '<div class="online-empty">📬 Hộp Thư trống! Tiền bán cá, cá mua được hoặc cá hết hạn 3 ngày rớt về sẽ nằm ở đây.</div>';

    return `<div style="max-height:52vh;overflow-y:auto">${cachedInbox.map(item => {
      const isCoins = item.kind === 'coins';
      const sp = !isCoins && item.fish_json ? window.SPECIES?.[item.fish_json.id] : null;
      const icon = isCoins ? 'ui/hf/coins5.png' : (sp?.iconUrl || 'icons/pwa-192.png');
      const title = isCoins ? `+${fmtXu(item.amount)}` : esc(item.fish_json?.name || sp?.profile?.vi || 'Cá');
      const btnText = isCoins ? '💰 Nhận xu' : '🐟 Thả vào bể';
      return `
        <div class="online-list-row">
          <div class="online-card-top" style="flex:1;min-width:200px">
            <img class="online-card-ico" src="${esc(icon)}" alt="">
            <div class="online-card-meta">
              <b>${title}</b>
              <small>${esc(item.note)}</small>
              <small>${new Date(item.created_at).toLocaleString('vi-VN')}</small>
            </div>
          </div>
          <button type="button" class="hf-btn hf-btn-green hf-btn-sm" onclick="HappyOnline.claimInbox('${item.id}')">${btnText}</button>
        </div>
      `;
    }).join('')}</div>`;
  }

  function renderMarketBody() {
    const body = el('onlineMarketBody');
    if (!body) return;
    const inboxCount = cachedInbox.length;
    const tabs = `
      <div class="online-tabs">
        <button type="button" class="online-tab ${marketTab === 'browse' ? 'active' : ''}" onclick="HappyOnline.setMarketTab('browse')">🏪 Chợ Đang Bán (${cachedListings.length})</button>
        <button type="button" class="online-tab ${marketTab === 'sell' ? 'active' : ''}" onclick="HappyOnline.setMarketTab('sell')">📤 Treo Bán Cá</button>
        <button type="button" class="online-tab ${marketTab === 'inbox' ? 'active' : ''}" onclick="HappyOnline.setMarketTab('inbox')">📬 Hộp Thư${inboxCount ? ` (${inboxCount})` : ''}</button>
      </div>
    `;
    const content = marketTab === 'sell' ? renderSellTab() : marketTab === 'inbox' ? renderInboxTab() : renderBrowseTab();
    body.innerHTML = tabs + content;
  }

  async function listFish(uid) {
    if (!sb || !user) return openAuthGate();
    const input = el('listPrice_' + uid);
    const price = Math.floor(Number(input?.value) || 0);
    if (!Number.isFinite(price) || price < 10 || price > 10000000) {
      FishEconomy.notice('Giá treo phải từ 10 đến 10.000.000 xu');
      return;
    }

    const fishJson = FishEconomy.escrowRemoveFish(uid);
    if (!fishJson) {
      FishEconomy.notice('Không thể ký gửi cá này lúc này');
      return;
    }

    const { error } = await sb.from('market_listings').insert({
      seller_id: user.id,
      seller_name: profile?.display_name || user.email?.split('@')[0] || 'Ngư Dân',
      species_id: fishJson.id,
      fish_name: String(fishJson.name || window.SPECIES?.[fishJson.id]?.profile?.vi || 'Cá').slice(0, 80),
      fish_level: Math.max(1, Math.floor(Number(fishJson.level) || 1)),
      fish_gen: Math.max(1, Math.floor(Number(fishJson.generation) || 1)),
      has_crown: !!fishJson.kingCrown,
      fish_json: fishJson,
      price,
      status: 'active',
    });

    if (error) {
      // Rollback: return fish to tank
      FishEconomy.importFishJson(fishJson);
      FishEconomy.notice('Lỗi treo cá: ' + error.message);
      return;
    }

    window.addLog?.(`🏪 Đã treo <b>${esc(fishJson.name)}</b> lên Chợ Cá Online với giá <b>${fmtXu(price)}</b> (hạn 3 ngày).`, 'birth');
    FishEconomy.notice(`📌 Đã treo bán ${fishJson.name} · ${fmtXu(price)}`);
    await syncCloudSave(true);
    await refreshMarketData();
  }

  async function buyListing(listingId) {
    if (!sb || !user) return openAuthGate();
    const item = cachedListings.find(x => x.id === listingId);
    if (!item) return refreshMarketData();

    if (!FishEconomy.spend(item.price, 'Mua cá Chợ Online: ' + item.fish_name)) return;

    const { data, error } = await sb.rpc('buy_market_listing', { p_listing_id: listingId });
    if (error || !data?.ok) {
      // Refund immediately if listing was already bought or expired
      FishEconomy.credit(item.price, 'Hoàn xu (cá đã bán hoặc hết hạn)');
      const errCode = data?.error || error?.message || 'unknown';
      if (errCode === 'expired') FishEconomy.notice('⏰ Cá này vừa hết hạn 3 ngày và đã rớt về chủ cũ!');
      else if (errCode === 'not_active') FishEconomy.notice('⚠️ Người chơi khác vừa mua mất cá này rồi!');
      else FishEconomy.notice('⚠️ Mua cá thất bại: ' + errCode);
      await refreshMarketData();
      return;
    }

    // Try spawning straight into tank by claiming the buyer's inbox item; if tank is full, keep in Inbox
    let spawnedDirect = false;
    if (data.inbox_id && FishEconomy.canAdd(item.species_id, item.fish_json?.growth || 1)) {
      const { data: claimed } = await sb.rpc('claim_inbox_item', { p_inbox_id: data.inbox_id });
      if (claimed?.ok && claimed.fish_json) {
        const f = FishEconomy.importFishJson(claimed.fish_json);
        if (f) spawnedDirect = true;
      }
    }

    if (spawnedDirect) {
      window.addLog?.(`🛒 Đã mua <b>${esc(item.fish_name)}</b> từ Chợ Cá Online với giá <b>${fmtXu(item.price)}</b>!`, 'birth');
      FishEconomy.notice(`🎉 Đã mua ${item.fish_name} và thả vào bể!`);
    } else {
      FishEconomy.notice(`🎉 Đã mua ${item.fish_name}! Bể đang đầy nên cá được cất an toàn trong 📬 Hộp Thư.`);
      marketTab = 'inbox';
    }

    await syncCloudSave(true);
    await refreshMarketData();
  }

  async function reclaimListing(listingId) {
    if (!sb || !user) return openAuthGate();
    const { data, error } = await sb.rpc('reclaim_market_listing', { p_listing_id: listingId });
    if (error || !data?.ok) {
      FishEconomy.notice('⚠️ Không thể thu hồi: ' + (data?.error || error?.message || 'lỗi'));
      await refreshMarketData();
      return;
    }
    FishEconomy.notice('📥 Đã đưa cá về 📬 Hộp Thư! Hãy bấm "Thả vào bể" để nhận.');
    marketTab = 'inbox';
    await refreshMarketData();
  }

  async function claimInbox(inboxId) {
    if (!sb || !user) return openAuthGate();
    const item = cachedInbox.find(x => x.id === inboxId);
    if (!item) return refreshMarketData();

    if (item.kind === 'fish' && item.fish_json) {
      if (!FishEconomy.canAdd(item.fish_json.id, item.fish_json.growth || 1)) {
        FishEconomy.notice('⚠️ Bể đang đầy tải sinh học! Bán bớt cá hoặc nâng sức chứa rồi nhận cá.');
        return;
      }
    }

    const { data, error } = await sb.rpc('claim_inbox_item', { p_inbox_id: inboxId });
    if (error || !data?.ok) {
      FishEconomy.notice('⚠️ Không thể nhận mục này: ' + (data?.error || error?.message || 'đã nhận'));
      await refreshMarketData();
      return;
    }

    if (data.kind === 'coins') {
      FishEconomy.credit(Number(data.amount) || 0, 'Thu tiền Chợ Cá Online');
      window.addLog?.(`💰 Nhận <b>+${fmtXu(data.amount)}</b> từ Chợ Cá Online!`, 'birth');
    } else if (data.kind === 'fish' && data.fish_json) {
      const f = FishEconomy.importFishJson(data.fish_json);
      if (f) {
        window.addLog?.(`🐟 Đã thả <b>${esc(f.name)}</b> từ Hộp Thư Chợ Cá vào bể!`, 'birth');
        FishEconomy.notice(`🐟 Đã nhận ${f.name} vào bể!`);
      }
    }

    await syncCloudSave(true);
    await refreshMarketData();
  }

  async function init() {
    if (initialized || !isEnabled()) return;
    initialized = true;
    const client = ensureClient();
    if (!client) return;

    // Sync cloud save when tab hides
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && user && cloudDirty) syncCloudSave(false);
    });

    const { data } = await client.auth.getSession();
    if (data?.session?.user) {
      await onSignedIn(data.session.user);
    } else {
      openAuthGate();
    }
  }

  window.HappyOnline = {
    init,
    isEnabled,
    isLoggedIn: () => !!user,
    user: () => user,
    openAuthGate,
    setAuthMode,
    submitAuth,
    signOut,
    scheduleCloudSave,
    syncCloudSave,
    manualCloudSave,
    manualCloudReload,
    openMarket,
    refreshMarketData,
    setMarketTab,
    setMarketFilter,
    setMarketSort,
    listFish,
    buyListing,
    reclaimListing,
    claimInbox,
  };
})();
