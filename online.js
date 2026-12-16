'use strict';
// HappyFish Abyss — Online Auth, Cloud Save JSON & P2P Fish Market (Supabase)
(() => {
  const SUPABASE_URL = 'https://fqxlyxjxunjyagpnpyap.supabase.co';
  const SUPABASE_KEY = 'sb_publishable_fccQkBY-54KzM72P5XQNlg_6e0o89wN';
  const CLIENT_BUILD = '20261211stability1';
  const UPDATE_POLL_MS = 45000;
  let updateReloading = false;
  let updatePollTimer = null;

  async function triggerAutoUpdate(reason, targetBuild) {
    if (updateReloading) return;
    try {
      const prev = JSON.parse(sessionStorage.getItem('hf_auto_upd') || 'null');
      if (prev && prev.build === targetBuild && (Date.now() - Number(prev.at || 0)) < 600000) return;
      sessionStorage.setItem('hf_auto_upd', JSON.stringify({ build: targetBuild || '', at: Date.now() }));
    } catch {}
    updateReloading = true;
    try {
      if (user && window.FishEconomy?.ready?.()) await syncCloudSave(true);
    } catch {}
    const msg = reason || '🔄 Đã có bản cập nhật mới — đang tự tải lại game...';
    window.FishEconomy?.notice?.(msg);
    window.addPopup?.(getWorld()?.cam?.x || 900, 140, msg, '#38bdf8');
    setTimeout(() => {
      try {
        const u = new URL(location.href);
        u.searchParams.set('v', String(Date.now()));
        location.replace(u.toString());
      } catch {
        location.reload();
      }
    }, 1800);
  }

  async function checkClientUpdate() {
    if (!user || updateReloading || typeof fetch !== 'function') return;
    try {
      const res = await fetch('version.json?t=' + Date.now(), { cache: 'no-store' });
      if (!res.ok) return;
      const data = await res.json();
      if (data?.build && data.build !== CLIENT_BUILD) {
        await triggerAutoUpdate('🔄 Có bản cập nhật mới (' + data.build + ') — đang tự tải lại...', data.build);
      } else if (data?.build === CLIENT_BUILD) {
        try { sessionStorage.removeItem('hf_auto_upd'); } catch {}
      }
    } catch {}
  }

  const AUTO_SAVE_DEBOUNCE_MS = 25000;
  const INBOX_POLL_MS = 60000;

  let sb = null;
  let user = null;
  let profile = null;
  let cloudVersion = 1;
  let cloudLoaded = false;
  let visitState = null;
  let lastCloudSyncAt = null;
  let cloudDirty = false;
  let dirtyRevision=0;
  let cloudSyncTimer = null;
  let cloudSyncing = false;
  let inboxPollTimer = null;
  let authMode = 'login';
  let marketTab = 'browse';
  let marketSearch = '';
  let marketSort = 'recommended';
  let flockQtyBySpecies = {};
  let cachedListings = [];
  let cachedMyListings = [];
  let cachedInbox = [];
  let loadingMarket = false;
  let pausedByGate = false;
  let gateSpeed = 1;
  let libraryPromise = null;
  async function loadClientLibrary(){
    if(window.supabase?.createClient)return true;
    if(location.protocol==='file:'||navigator.onLine===false)return false;
    if(!libraryPromise)libraryPromise=new Promise(resolve=>{const tag=document.createElement('script');tag.src='https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.min.js';let done=false;const finish=ok=>{if(done)return;done=true;clearTimeout(timer);if(!ok)tag.remove();resolve(ok);};const timer=setTimeout(()=>finish(false),8000);tag.onload=()=>finish(!!window.supabase?.createClient);tag.onerror=()=>finish(false);document.head.appendChild(tag);}).finally(()=>{libraryPromise=null;});
    return libraryPromise;
  }
  let initialized = false;
  let incomingFriendReqCount = 0;
  let announcedFriendReqs = new Set();
  let giftMode = 'coins';
  let giftFriendId = '';
  let giftNote = '';
  let sendingGift = false;

  const el = id => document.getElementById(id);
  const esc = s => String(s ?? '').replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
  const safeId = v => /^[a-zA-Z0-9_-]{1,80}$/.test(String(v))?String(v):'';
  const fmtXu = n => (window.FishEconomy?.fmt ? FishEconomy.fmt(n) : Math.round(n || 0).toLocaleString('vi-VN') + ' xu');
  const getWorld = () => (typeof world !== 'undefined' ? world : window.world);
  const getSpecies = () => (typeof SPECIES !== 'undefined' ? SPECIES : (window.SPECIES || {}));

  function isEnabled() {
    return !!(typeof window !== 'undefined' && window.FishEconomy?.active?.() && location.protocol!=='file:');
  }

  function ensureClient() {
    if (sb) return sb;
    if (!isEnabled() || !window.supabase?.createClient) return null;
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
    if (typeof window.setSpeed === 'function' && (getWorld()?.speed || 0) > 0) {
      pausedByGate = true;
      gateSpeed = getWorld().speed;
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
      window.setSpeed(gateSpeed);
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

  function updateFriendBadge(count) {
    incomingFriendReqCount = Math.max(0, Number(count) || 0);
    const badge = el('civFriendBadge');
    if (badge) {
      if (incomingFriendReqCount > 0) {
        badge.textContent = incomingFriendReqCount > 99 ? '99+' : String(incomingFriendReqCount);
        badge.hidden = false;
      } else {
        badge.textContent = '';
        badge.hidden = true;
      }
    }
    if (el('civilizationPanel')?.open) {
      window.Civilization?.render?.(true);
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
    window.FishEconomy?.notice?.('☁️ Đang tải bể từ Cloud...');
    let data = null, error = null;
    for (let attempt = 0; attempt < 2; attempt++) {
      const res = await sb
        .from('player_saves')
        .select('save_json, version, updated_at')
        .eq('user_id', user.id)
        .maybeSingle();
      data = res.data; error = res.error;
      if (!error) break;
      await new Promise(r => setTimeout(r, 1400));
    }

    if (error) {
      console.warn('Cloud save fetch error:', error.message);
      window.FishEconomy?.notice?.('⚠️ Mạng chậm · không tải được Cloud Save (bấm Tải Cloud để thử lại)');
      return false;
    }

    if (!data?.save_json) {
      // Fresh Online account: ALWAYS start cleanly from Day 1 (never inherit old/other-account local tank)
      FishEconomy.resetGame?.(true);
      window.setSpeed(1);
      cloudVersion=0;
      cloudLoaded = true;
      if(!await syncCloudSave(true)){cloudLoaded=false;return false;}
      window.addLog?.(`🌊 Chào mừng <b>${esc(profile?.display_name || user.email)}</b> gia nhập bản Online — bắt đầu công bằng từ Ngày 1!`, 'birth');
      return true;
    }

    cloudVersion = Number(data.version) || 1;
    lastCloudSyncAt = data.updated_at || new Date().toISOString();

    if (forceReplace || data.save_json) {
      const ok = FishEconomy.loadCloudSnapshot(data.save_json);
      if (ok) {
        cloudLoaded = true;
        cloudDirty = false;
        window.addLog?.(`☁️ Đã đồng bộ bể cá Cloud của <b>${esc(profile?.display_name || user.email)}</b> (v${cloudVersion}).`, 'birth');
      } else {
        window.FishEconomy?.notice?.('⚠️ Lỗi đọc Cloud Save (v' + cloudVersion + ') · chưa ghi đè dữ liệu Cloud');
      }
      return ok;
    }
    return false;
  }

  async function syncCloudSave(force = false) {
    if (visitState) return false;
    if (!sb || !user || !window.FishEconomy?.ready?.()) return false;
    if (cloudSyncing) return false;
    if (!cloudLoaded) return false;
    if (!force && (!cloudDirty || mutationBusy || deliveringAutoInbox)) return false;

    cloudSyncing = true;
    try {
      // Optimistic version guard: never overwrite a newer cloud save from another device!
      const { data: remoteMeta, error: metaError } = await sb
        .from('player_saves')
        .select('version')
        .eq('user_id', user.id)
        .maybeSingle();
      const remoteVer = Number(remoteMeta?.version) || 0;
      if (metaError || (!remoteMeta && cloudVersion>0)) return false;
      if (remoteMeta && remoteVer !== cloudVersion) {
        window.FishEconomy?.notice?.(`☁️ Cloud đã thay đổi (v${remoteVer}). Hãy xuất JSON dự phòng rồi chọn Tải Cloud.`);
        return false;
      }
      const revision=dirtyRevision;
      const rawStr = FishEconomy.snapshot();
      const saveObj = JSON.parse(rawStr);
      const acc = FishEconomy.account?.() || {};
      const nextVersion = Math.max(cloudVersion, remoteVer) + 1;
      const nowIso = new Date().toISOString();

      const payload = {
        user_id: user.id,
        save_json: saveObj,
        version: nextVersion,
        coins: Math.max(0, Math.round(Number(acc.cash) || 0)),
        day: Math.max(1, Math.round(Number(saveObj?.tank?.dayCount ?? getWorld()?.dayCount) || 1)),
        fish_count: Array.isArray(saveObj?.tank?.fishes) ? saveObj.tank.fishes.length : (Array.isArray(getWorld()?.fishes) ? getWorld().fishes.length : 0),
        updated_at: nowIso,
      };
      const table=sb.from('player_saves');
      const {data:written,error}=remoteMeta ? await table.update(payload).eq('user_id',user.id).eq('version',remoteVer).select('version').maybeSingle() : await table.insert(payload).select('version').maybeSingle();
      if(!error&&!written){FishEconomy.notice('☁️ Cloud vừa thay đổi. Chưa ghi đè.');return false;}

      if (error) {
        console.warn('Cloud save upload failed:', error.message);
        if (/player_saves_season_check/i.test(error.message || '')) {
          triggerAutoUpdate('🔄 Server vừa chuyển mùa mới — đang tự tải lại bản mới nhất...');
        }
        return false;
      }

      cloudVersion = nextVersion;
      lastCloudSyncAt = nowIso;
      cloudDirty = dirtyRevision!==revision;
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
    if (!sb || !user || !cloudLoaded) return;
    cloudDirty = true;dirtyRevision++;
    if (cloudSyncTimer) return;
    cloudSyncTimer = setTimeout(() => {
      cloudSyncTimer = null;
      syncCloudSave(false);
    }, AUTO_SAVE_DEBOUNCE_MS);
  }

  let deliveringAutoInbox = false;
  async function processAutoInbox() {
    if (!sb || !user || !cloudLoaded || visitState || mutationBusy || !window.FishEconomy?.ready?.() || deliveringAutoInbox) return 0;
    deliveringAutoInbox = true;
    let delivered = 0;
    try {
      const { data: rows } = await sb
        .from('player_inbox')
        .select('*')
        .eq('user_id', user.id)
        .eq('claimed', false)
        .like('note', '🎁 [Tự động nhận]%')
        .order('created_at', { ascending: true })
        .limit(10);

      for (const item of (rows || [])) {
        if (item.kind === 'fish' && item.fish_json) {
          const recs = unpackFishRecords(item.fish_json);
          if (!canImportPack(recs)) continue;
        }
        const { data: claimed, error } = await sb.rpc('claim_inbox_item', { p_inbox_id: item.id });
        if (error || !claimed?.ok) continue;

        if (claimed.kind === 'coins') {
          const amt = Number(claimed.amount) || 0;
          FishEconomy.credit(amt, 'Bù/Thưởng Chợ Cá Online');
          window.addLog?.(`🎁 Đã nhận tự động <b>+${fmtXu(amt)}</b> (${esc(claimed.note)})`, 'birth');
          FishEconomy.notice(`🎁 Đã cộng +${fmtXu(amt)} vào tài khoản!`);
          delivered++;
        } else if (claimed.kind === 'fish' && claimed.fish_json) {
          try {
            const recs = unpackFishRecords(claimed.fish_json);
            const spawned = importPackRecords(recs);
            if (spawned?.length) {
              const label = spawned.length > 1 ? `đàn ${spawned.length}× ${esc(spawned[0].p?.vi || spawned[0].name)}` : `<b>${esc(spawned[0].name)}</b> (Lv.${spawned[0].level || 1})`;
              window.addLog?.(`🎁 Đã thả tự động ${label} vào bể!`, 'birth');
              FishEconomy.notice(`🎁 Đã đưa ${spawned.length > 1 ? spawned.length + ' cá' : spawned[0].name} vào bể của bạn!`);
              delivered++;
            }
          } catch (err) {
            console.warn('Auto inbox fish import failed:', err);
          }
        }
      }
      if (delivered > 0) {
        FishEconomy.save();
        await syncCloudSave(true);
      }
    } catch (e) {
      console.warn('Auto inbox check failed:', e);
    } finally {
      deliveringAutoInbox = false;
    }
    return delivered;
  }

  async function refreshInboxBadge() {
    if (!sb || !user) { updateNavBadge(0); updateFriendBadge(0); return 0; }
    await processAutoInbox();
    const [inbRes, reqRes] = await Promise.all([
      sb.from('player_inbox')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', user.id)
        .eq('claimed', false),
      sb.from('friendships')
        .select('id, requester_id')
        .eq('addressee_id', user.id)
        .eq('status', 'pending'),
    ]);
    const n = inbRes.error ? 0 : (inbRes.count || 0);
    updateNavBadge(n);

    if (!reqRes.error) {
      const reqs = reqRes.data || [];
      updateFriendBadge(reqs.length);
      const freshReqs = reqs.filter(r => r.id && !announcedFriendReqs.has(r.id));
      if (freshReqs.length) {
        for (const r of freshReqs) announcedFriendReqs.add(r.id);
        let senderNames = `${freshReqs.length} người chơi`;
        try {
          const reqIds = [...new Set(freshReqs.map(r => r.requester_id).filter(Boolean))];
          if (reqIds.length) {
            const { data: profs } = await sb.from('profiles').select('id, display_name').in('id', reqIds);
            if (profs?.length) senderNames = profs.map(p => p.display_name || 'Ngư Dân').join(', ');
          }
        } catch {}
        const msg = `💌 Có lời mời kết bạn mới từ ${senderNames}! Mở Văn minh → 👥 Bạn bè để check.`;
        FishEconomy.notice(msg);
        window.addPopup?.(getWorld()?.cam?.x || 900, 175, `💌 Kết bạn: ${senderNames}`, '#f472b6');
        window.addLog?.(`💌 <b>Lời mời kết bạn mới</b> từ <b>${esc(senderNames)}</b> — mở <b>Văn minh → 👥 Bạn bè</b> để Chấp nhận / Từ chối!`, 'birth');
        window.soundEffect?.('coin');
        if (el('civilizationPanel')?.open && el('civFriendsHost')) refreshFriends();
      }
    }
    return n;
  }

  let signingIn=false;
  async function onSignedIn(sessionUser, preferredName) {
    if(user || signingIn)return;
    signingIn=true;
    closeAuthGate();
    FishEconomy.save();
    const guestBackup=FishEconomy.snapshot();
    const speed=getWorld().speed;
    window.setSpeed(0);
    user=sessionUser;cloudLoaded=false;cloudVersion=0;
    try {
      await ensureProfile(preferredName);
      FishEconomy.setSaveOwner(user.id);
      if(!await pullCloudSave(true))throw Error('Không tải được Cloud Save');
    } catch(e) {
      user=null;profile=null;cloudLoaded=false;
      FishEconomy.setSaveOwner(null);FishEconomy.loadCloudSnapshot(guestBackup);
      window.setSpeed(speed);FishEconomy.notice('Online chưa sẵn sàng; bể khách vẫn được giữ nguyên.');
      return;
    } finally {signingIn=false;}
    // Sweep expired 3-day listings in background & check inbox
    sb.rpc('sweep_expired_listings').then(() => refreshInboxBadge()).catch(() => refreshInboxBadge());
    if (inboxPollTimer) clearInterval(inboxPollTimer);
    inboxPollTimer = setInterval(refreshInboxBadge, INBOX_POLL_MS);
    renderOnlineHeader();
  }

  async function submitAuth(ev) {
    if (ev) ev.preventDefault();
    await loadClientLibrary();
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
    if(visitState)leaveFriendTank();
    if(!await syncCloudSave(true)&&!confirm('Cloud chưa lưu được. Đăng xuất vẫn giữ bản lưu riêng của tài khoản trên máy. Tiếp tục?'))return;
    FishEconomy.save();
    const {error}=await sb.auth.signOut();if(error){FishEconomy.notice('Đăng xuất thất bại');return;}
    user = null;
    profile = null;
    cachedListings = [];
    cachedMyListings = [];
    cachedInbox = [];
    if (inboxPollTimer) { clearInterval(inboxPollTimer); inboxPollTimer = null; }
    announcedFriendReqs.clear();
    updateNavBadge(0);
    updateFriendBadge(0);
    el('friendGiftModal')?.close?.();
    el('onlineMarketModal')?.close?.();
    cloudLoaded=false;cloudDirty=false;
    location.reload();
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
        <b id="hfOnlineProfileName">${name}</b>
        <small>${syncLabel} · 💰 ${fmtXu(FishEconomy.account().cash)}</small>
      </div>
      <div class="online-user-actions">
        <button type="button" class="hf-btn hf-btn-blue hf-btn-sm" onclick="HappyOnline.manualCloudSave()">☁️ Lưu Cloud</button>
        <button type="button" class="hf-btn hf-btn-sm" onclick="TankProfile.open()">🐟 Hồ sơ</button>
        <button type="button" class="hf-btn hf-btn-sm" onclick="HappyOnline.manualCloudReload()">📥 Tải Cloud</button>
        <button type="button" class="hf-btn hf-btn-red hf-btn-sm" onclick="HappyOnline.signOut()">🚪 Đăng xuất</button>
      </div>
    `;
    const avatar = window.TankProfile?.read(FishEconomy.account().tankProfile)?.avatar;
    const img = window.TankProfile?.icon(avatar, 'hf-profile-inline-avatar');
    if (img) el('hfOnlineProfileName')?.prepend(img);
  }

  function tankProfileContext() {
    if (visitState) return { name: visitState.displayName };
    return { owner: user?.id || '', name: profile?.display_name || '', loading: !!user && !cloudLoaded };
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

      cachedListings = (browseRes.data || []).filter(item=>safeId(item.id)&&Number.isSafeInteger(Number(item.price))&&Number(item.price)>=10&&Number(item.price)<=10000000&&unpackFishRecords(item.fish_json).length&&unpackFishRecords(item.fish_json).every(r=>FishEconomy.validateTradeFish(r)));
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
    if (!window.FishEconomy?.active?.()) return;
    if (!user || !cloudLoaded) return openAuthGate();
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
    marketSort = s || 'recommended';
    renderMarketBody();
  }

  function setFlockQty(sid, qty) {
    flockQtyBySpecies[Number(sid)] = Math.max(2, Math.min(10, Math.floor(Number(qty) || 2)));
    renderMarketBody();
  }

  function isFlockJson(rec) {
    return Array.isArray(rec?.packFishes) && rec.packFishes.length > 1;
  }

  function stripPackMeta(r) {
    if (!r || typeof r !== 'object') return r;
    const { packFishes, packCount, packMales, packFemales, packPowerAvg, ...clean } = r;
    return clean;
  }

  function unpackFishRecords(raw) {
    if (!raw || typeof raw !== 'object') return [];
    if (Array.isArray(raw.packFishes)) return raw.packFishes.length>=2&&raw.packFishes.length<=10?raw.packFishes.map(stripPackMeta):[];
    return [stripPackMeta(raw)];
  }

  function canImportPack(records) {
    if (!Array.isArray(records) || !records.length || records.length>10 || !records.every(r=>FishEconomy.validateTradeFish(r))) return false;
    if (typeof FishEconomy?.canAddBatch === 'function') return FishEconomy.canAddBatch(records);
    return records.every(r => FishEconomy?.canAdd?.(r.id, r.growth || 1));
  }

  function importPackRecords(records) {
    if (!canImportPack(records)) return null;
    const spawned = [];
    for (const rec of records) {
      const f = FishEconomy.importFishJson(stripPackMeta(rec));
      if (!f) {
        for (const prev of spawned) FishEconomy.escrowRemoveFish(prev.uid);
        return null;
      }
      spawned.push(f);
    }
    return spawned;
  }

  function pickFlockMembers(list, qty) {
    const target = Math.max(2, Math.min(10, Math.min(list.length, Math.floor(Number(qty) || 2))));
    const ranked = [...list].sort((a, b) =>
      evaluateFishScore(b, b.id, b.kingCrown).powerScore - evaluateFishScore(a, a.id, a.kingCrown).powerScore
    );
    const chosen = [];
    const used = new Set();
    const firstMale = ranked.find(f => f.gender !== 'F');
    const firstFemale = ranked.find(f => f.gender === 'F');
    if (firstMale && firstFemale) {
      chosen.push(firstMale, firstFemale);
      used.add(firstMale.uid);
      used.add(firstFemale.uid);
    }
    for (const f of ranked) {
      if (chosen.length >= target) break;
      if (!used.has(f.uid)) {
        chosen.push(f);
        used.add(f.uid);
      }
    }
    return chosen;
  }

  function calcFlockPricing(selected) {
    const cleanTotal = selected.reduce((s, f) => s + Math.max(10, FishEconomy.sellPrice(f)), 0);
    const tankTotal = typeof FishEconomy?.quoteBatch === 'function' ? FishEconomy.quoteBatch(selected) : cleanTotal;
    const males = selected.filter(f => f.gender !== 'F').length;
    const females = selected.filter(f => f.gender === 'F').length;
    const pairs = Math.min(males, females);
    const packMult = 1.15 + Math.min(0.25, pairs * 0.08 + (selected.length >= 4 ? 0.06 : 0));
    const suggested = Math.max(40, Math.round((cleanTotal * packMult) / 10) * 10);
    return { suggested, cleanTotal, tankTotal, males, females, pairs };
  }

  function evaluateFishScore(rec, speciesId, hasCrown) {
    if (isFlockJson(rec)) {
      const members = unpackFishRecords(rec);
      const scores = members.map(m => evaluateSingleFishScore(m, m.id ?? speciesId, m.kingCrown));
      const n = members.length;
      const avgPower = Math.round(scores.reduce((s, x) => s + x.powerScore, 0) / n);
      const pairs = Math.min(Number(rec.packMales) || 0, Number(rec.packFemales) || 0);
      const packSynergy = Math.min(260, (n - 1) * 35 + pairs * 45);
      const maxLv = Math.max(...scores.map(x => x.lv));
      const maxGen = Math.max(...scores.map(x => x.gen));
      const maxAtk = Math.max(...scores.map(x => x.realAtk));
      const maxHp = Math.max(...scores.map(x => x.realHp));
      const mutCount = scores.reduce((s, x) => s + x.mutCount, 0);
      const fairVal = scores.reduce((s, x) => s + x.fairVal, 0);
      return {
        powerScore: avgPower + packSynergy,
        realAtk: maxAtk,
        realHp: maxHp,
        mutCount,
        hasColor: scores.some(x => x.hasColor),
        crown: !!(hasCrown || scores.some(x => x.crown)),
        gen: maxGen,
        lv: maxLv,
        fairVal,
        group: scores[0]?.group || '',
        packCount: n,
        packMales: Number(rec.packMales) || members.filter(m => m.gender !== 'F').length,
        packFemales: Number(rec.packFemales) || members.filter(m => m.gender === 'F').length,
      };
    }
    return evaluateSingleFishScore(rec, speciesId, hasCrown);
  }

  function evaluateSingleFishScore(rec, speciesId, hasCrown) {
    const sid = Number(speciesId || rec?.id) || 0;
    const sp = getSpecies()[sid];
    const p = sp?.profile || (typeof window !== 'undefined' && window.FISH_BUNDLE?.find?.(e => Number(e.id) === sid)?.profile) || {};
    const g = rec?.genes || {};
    const lv = Math.max(1, Math.min(5, Math.floor(Number(rec?.level) || 1)));
    const gen = Math.max(0, Math.floor(Number(rec?.generation) || 0));
    const growth = Math.max(0.25, Math.min(1.4, Number(rec?.growth) || 1));
    const sizeG = Number(g.sizeGene) || 1;
    const speedG = Number(g.speedGene) || 1;
    const immG = Number(g.immuneGene) || 1;
    const evo = typeof window !== 'undefined' && window.getEvoTier ? window.getEvoTier(lv) : null;
    const dmgMul = evo?.dmgMul ?? (1 + (lv - 1) * 0.35);
    const hpMul = evo?.hpMul ?? (1 + (lv - 1) * 0.4);
    const realAtk = Math.round((p.atk || 10) * growth * sizeG * dmgMul);
    const realHp = Math.round((p.hp || 90) * growth * sizeG * hpMul);
    const groupBonus = p.group === 'predator' ? 190 : p.group === 'fighter' ? 120 : p.group === 'bottom' ? 65 : p.group === 'support' ? 35 : 0;
    const mutCount = Array.isArray(g.mutations) ? g.mutations.length : 0;
    const hasColor = !!g.colorLabel;
    const crown = !!(hasCrown || rec?.kingCrown);
    const kills = Math.min(10, Math.max(0, Number(rec?.kills) || 0));
    const baseSpecPrice = typeof FishEconomy?.price === 'function' ? FishEconomy.price(sid) : 90;
    const safePrice = Number.isFinite(baseSpecPrice) ? baseSpecPrice : 90;
    const geneScore = (sizeG - 1) * 280 + (speedG - 1) * 200 + (immG - 1) * 140;
    const powerScore = Math.round(
      ((p.hp || 90) * 0.45 + (p.atk || 10) * 4.2 + groupBonus) * (1 + (lv - 1) * 0.32)
      + realAtk * 3
      + realHp * 0.25
      + geneScore
      + (crown ? 340 : 0)
      + mutCount * 115
      + (hasColor ? 150 : 0)
      + (gen > 0 ? 60 + Math.min(8, gen) * 18 : 0)
      + kills * 24
      + (rec?.stunted ? -160 : 0)
    );
    const fairVal = Math.max(25, Math.round(
      safePrice * 0.55 * (1 + (lv - 1) * 0.4) * (1 + mutCount * 0.25 + (hasColor ? 0.65 : 0))
      * (gen > 0 ? 1.2 : 1) * (crown ? 1.45 : 1) * (1+(window.EcoDynamics?.premium(g)||0))
    ));
    return { powerScore, realAtk, realHp, mutCount, hasColor, crown, gen, lv, fairVal, group: p.group || '' };
  }

  function fishTagsHtml(rec, hasCrown, evalInfo) {
    const tags = [];
    const instinctLabels=[...new Set((isFlockJson(rec)?unpackFishRecords(rec):[rec]).flatMap(r=>window.EcoDynamics?.labels(r)||[]))];
    for(const label of instinctLabels)tags.push(`<span class="online-tag">🧬 ${esc(label)}</span>`);
    if (isFlockJson(rec)) {
      const m = evalInfo?.packMales ?? Number(rec.packMales) ?? 0;
      const fe = evalInfo?.packFemales ?? Number(rec.packFemales) ?? 0;
      tags.push(`<span class="online-tag pack">📦 Đàn ×${rec.packFishes.length}${m + fe > 0 ? ` (${m}♂ ${fe}♀)` : ''}</span>`);
    }
    if (hasCrown || rec?.kingCrown) tags.push('<span class="online-tag crown">👑 Vua Biển</span>');
    if (evalInfo) {
      tags.push(`<span class="online-tag power">⚔️ ${evalInfo.realAtk} · ❤️ ${evalInfo.realHp}</span>`);
    }
    const muts = isFlockJson(rec)
      ? unpackFishRecords(rec).flatMap(r => Array.isArray(r?.genes?.mutations) ? r.genes.mutations : [])
      : rec?.genes?.mutations;
    if (Array.isArray(muts) && muts.length) {
      tags.push(`<span class="online-tag">🧬 ${muts.length} đột biến</span>`);
    }
    const colorLbl = rec?.genes?.colorLabel || (isFlockJson(rec) && unpackFishRecords(rec).find(r => r?.genes?.colorLabel)?.genes?.colorLabel);
    if (colorLbl) {
      tags.push(`<span class="online-tag">🎨 ${esc(colorLbl)}</span>`);
    }
    return tags.join('');
  }

  function renderBrowseTab() {
    let entries = cachedListings.map(item => {
      const ev = evaluateFishScore(item.fish_json, item.species_id, item.has_crown);
      const rem = formatRemaining(item.expires_at);
      const dealRatio = ev.fairVal / Math.max(1, Number(item.price) || 1);
      const markupPenalty = dealRatio < 0.25 ? -260 : dealRatio < 0.45 ? -90 : 0;
      const dealBonus = !rem.expired && dealRatio >= 0.85 ? Math.min(180, Math.round((dealRatio - 0.7) * 220)) : 0;
      const recScore = (rem.expired ? -100000 : 0) + ev.powerScore + dealBonus + markupPenalty;
      return { item, ev, rem, dealRatio, recScore };
    });
    if (marketSearch) {
      entries = entries.filter(({ item }) => {
        const spName = getSpecies()[item.species_id]?.profile?.vi || '';
        return (item.fish_name + ' ' + spName + ' ' + item.seller_name).toLowerCase().includes(marketSearch);
      });
    }
    if (marketSort === 'recommended') {
      entries.sort((a, b) => b.recScore - a.recScore || a.item.price - b.item.price);
    } else if (marketSort === 'power_desc') {
      entries.sort((a, b) => Number(a.rem.expired) - Number(b.rem.expired) || b.ev.powerScore - a.ev.powerScore || a.item.price - b.item.price);
    } else if (marketSort === 'price_asc') {
      entries.sort((a, b) => a.item.price - b.item.price);
    } else if (marketSort === 'price_desc') {
      entries.sort((a, b) => b.item.price - a.item.price);
    } else if (marketSort === 'expiring') {
      entries.sort((a, b) => new Date(a.item.expires_at) - new Date(b.item.expires_at));
    }

    const cash = FishEconomy.account().cash;
    const controls = `
      <div class="online-filters">
        <input type="text" placeholder="🔍 Tìm tên cá, loài hoặc người bán..." value="${esc(marketSearch)}" oninput="HappyOnline.setMarketFilter(this.value)">
        <select onchange="HappyOnline.setMarketSort(this.value)">
          <option value="recommended" ${marketSort === 'recommended' ? 'selected' : ''}>⭐ Đề xuất cá mạnh ngon</option>
          <option value="power_desc" ${marketSort === 'power_desc' ? 'selected' : ''}>💪 Cá mạnh nhất</option>
          <option value="newest" ${marketSort === 'newest' ? 'selected' : ''}>🆕 Mới đăng nhất</option>
          <option value="price_asc" ${marketSort === 'price_asc' ? 'selected' : ''}>💰 Giá thấp → cao</option>
          <option value="price_desc" ${marketSort === 'price_desc' ? 'selected' : ''}>💎 Giá cao → thấp</option>
          <option value="expiring" ${marketSort === 'expiring' ? 'selected' : ''}>⏳ Sắp hết hạn 3 ngày</option>
        </select>
        <button type="button" class="hf-btn hf-btn-blue hf-btn-sm" onclick="HappyOnline.refreshMarketData()">🔄 Làm mới</button>
      </div>
    `;

    if (loadingMarket) return controls + '<div class="online-empty">⏳ Đang tải Chợ Cá Online...</div>';
    if (!entries.length) return controls + '<div class="online-empty">Chưa có cá nào đang treo bán. Hãy sang tab <b>📤 Treo Bán Cá</b> để đăng bán cá hiếm của bạn!</div>';

    const cards = entries.map(({ item, ev, rem, dealRatio }, idx) => {
      const sp = getSpecies()[item.species_id];
      const icon = sp?.iconUrl || 'icons/pwa-192.png';
      const spVi = sp?.profile?.vi || ('Loài #' + item.species_id);
      const isOwn = item.seller_id === user.id;
      const canAfford = cash >= item.price;
      const isTopRec = !rem.expired && (ev.crown || ev.mutCount >= 2 || ev.powerScore >= 680 || ((marketSort === 'recommended' || marketSort === 'power_desc') && idx < 3 && ev.powerScore >= 320));
      const isGoodDeal = !rem.expired && dealRatio >= 0.9 && ev.powerScore >= 300;
      const recPill = isTopRec ? '<span class="online-tag rec">⭐ Cá mạnh ngon</span>' : '';
      const dealPill = isGoodDeal ? '<span class="online-tag deal">💎 Giá hời</span>' : '';
      const btn = isOwn
        ? `<button type="button" class="hf-btn hf-btn-red hf-btn-sm" onclick="HappyOnline.reclaimListing('${safeId(item.id)}')">↩️ Gỡ chợ</button>`
        : `<button type="button" class="hf-btn hf-btn-green hf-btn-sm" ${!canAfford || rem.expired ? 'disabled' : ''} onclick="HappyOnline.buyListing('${safeId(item.id)}')">${canAfford ? '🛒 Mua ngay' : 'Thiếu xu'}</button>`;

      const packN = ev.packCount || 1;
      const unitInfo = packN > 1 ? ` · ~${fmtXu(Math.round(item.price / packN))}/con` : '';
      return `
        <div class="online-card ${isOwn ? 'is-own' : isTopRec ? 'is-featured' : ''}">
          <div class="online-card-top">
            <img class="online-card-ico" src="${esc(icon)}" alt="">
            <div class="online-card-meta">
              <b>${esc(item.fish_name)}</b>
              <small>${esc(spVi)} · Lv.${item.fish_level} · F${item.fish_gen}${unitInfo}</small>
              <small>👤 ${esc(item.seller_name)}</small>
            </div>
          </div>
          <div class="online-tags">
            ${recPill}${dealPill}${fishTagsHtml(item.fish_json, item.has_crown, ev)}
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
    const w = getWorld();
    const eligible = (w?.fishes || [])
      .filter(f => !f.isBoss && !f.isKeeper && !f.favorite && f.hp > 0)
      .map(f => ({ f, ev: evaluateFishScore(f, f.id, f.kingCrown), npcVal: Math.max(10, FishEconomy.sellPrice(f)) }))
      .sort((a, b) => b.ev.powerScore - a.ev.powerScore || b.npcVal - a.npcVal);
    const inRaid = !!(w?.eventState?.active && window.isRaidEvent?.());

    const tankSection = inRaid
      ? '<div class="online-empty">⚔️ Đang có Raid Boss — không thể ký gửi cá lên chợ lúc này!</div>'
      : !eligible.length
        ? '<div class="online-empty">Không có cá đủ điều kiện treo bán (cá đang gắn ⭐ Yêu thích, Boss hoặc Pet sẽ được bảo vệ).</div>'
        : eligible.map(({ f, ev, npcVal }, idx) => {
            const sp = getSpecies()[f.id];
            const isTopPick = idx < 3 || ev.crown || ev.mutCount >= 1 || ev.hasColor || ev.powerScore >= 520;
            const suggested = Math.max(20, Math.round(npcVal * (isTopPick ? 1.5 : 1.35) / 10) * 10);
            const badges = [
              idx === 0 ? '<span class="online-tag rec">🔥 Đề xuất #1</span>' : (isTopPick ? '<span class="online-tag rec">⭐ Cá mạnh</span>' : ''),
              ev.crown ? '<span class="online-tag crown">👑 Vua Biển</span>' : '',
              ev.mutCount ? `<span class="online-tag">🧬 ${ev.mutCount} đột biến</span>` : '',
              ev.hasColor ? `<span class="online-tag">🎨 ${esc(f.genes.colorLabel)}</span>` : '',
            ].filter(Boolean).join('');
            return `
              <div class="online-list-row ${isTopPick ? 'is-featured' : ''}">
                <div class="online-card-top" style="flex:1;min-width:190px">
                  <img class="online-card-ico" src="${esc(sp?.iconUrl || 'icons/pwa-192.png')}" alt="">
                  <div class="online-card-meta">
                    <b>${esc(f.name)} ${f.kingCrown ? '👑' : ''}</b>
                    <small>${esc(sp?.profile?.vi || 'Cá')} · Lv.${f.level || 1} · F${f.generation || 0} · ⚔️ ${ev.realAtk} · ❤️ ${ev.realHp} · NPC ~${fmtXu(npcVal)}</small>
                    ${badges ? `<div class="online-tags">${badges}</div>` : ''}
                  </div>
                </div>
                <div class="online-sell-ctrl">
                  <input id="listPrice_${f.uid}" type="number" min="10" max="10000000" step="10" value="${suggested}" aria-label="Giá bán">
                  <span class="online-xu-unit">xu</span>
                  <button type="button" class="hf-btn hf-btn-green hf-btn-sm" onclick="HappyOnline.listFish(${f.uid})">📌 Treo 3 ngày</button>
                </div>
              </div>
            `;
          }).join('');

    const bySpecies = new Map();
    for (const row of eligible) {
      const sid = row.f.id;
      if (!bySpecies.has(sid)) bySpecies.set(sid, []);
      bySpecies.get(sid).push(row.f);
    }
    const flockGroups = [...bySpecies.entries()]
      .filter(([, arr]) => arr.length >= 2)
      .sort((a, b) => b[1].length - a[1].length);

    const flockSection = inRaid || !flockGroups.length
      ? ''
      : `
        <div class="online-section-title">📦 Gom đàn bán theo lô (né dội chợ bể · tự tính giá cặp/đàn)</div>
        <div class="online-flock-wrap">
          ${flockGroups.map(([sid, list]) => {
            const sp = getSpecies()[sid];
            const spVi = sp?.profile?.vi || ('Loài #' + sid);
            const maxN = Math.min(10, list.length);
            const curQty = Math.max(2, Math.min(maxN, Number(flockQtyBySpecies[sid]) || Math.min(4, maxN)));
            flockQtyBySpecies[sid] = curQty;
            const picked = pickFlockMembers(list, curQty);
            const pricing = calcFlockPricing(picked);
            const opts = [];
            for (let k = 2; k <= maxN; k++) {
              opts.push(`<option value="${k}" ${k === curQty ? 'selected' : ''}>${k} con</option>`);
            }
            const pairTag = pricing.pairs > 0 ? `${pricing.males}♂ ${pricing.females}♀ (${pricing.pairs} cặp)` : `${pricing.males}♂ ${pricing.females}♀`;
            const gainPct = pricing.tankTotal > 0 ? Math.max(0, Math.round((pricing.suggested / pricing.tankTotal - 1) * 100)) : 0;
            return `
              <div class="online-flock-row">
                <div class="online-card-top" style="flex:1;min-width:210px">
                  <img class="online-card-ico" src="${esc(sp?.iconUrl || 'icons/pwa-192.png')}" alt="">
                  <div class="online-card-meta">
                    <b>📦 Đàn ${curQty}× ${esc(spVi)} <span class="online-tag pack">${pairTag}</span></b>
                    <small>Có ${list.length} con dư · Bán bể ~${fmtXu(pricing.tankTotal)} → Chợ Online gợi ý <b>${fmtXu(pricing.suggested)}</b>${gainPct > 0 ? ` (+${gainPct}%)` : ''}</small>
                  </div>
                </div>
                <div class="online-sell-ctrl">
                  <select class="online-flock-qty" aria-label="Số lượng cá tách đàn" onchange="HappyOnline.setFlockQty(${sid}, this.value)">${opts.join('')}</select>
                  <input id="flockPrice_${sid}" type="number" min="20" max="10000000" step="10" value="${pricing.suggested}" aria-label="Giá đàn">
                  <span class="online-xu-unit">xu</span>
                  <button type="button" class="hf-btn hf-btn-blue hf-btn-sm" onclick="HappyOnline.listFlock(${sid})">📦 Treo đàn</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;

    const myRows = !cachedMyListings.length
      ? '<div class="online-empty">Bạn chưa treo bán con cá nào trên Chợ Cá Online.</div>'
      : `<div class="online-grid">${cachedMyListings.map(item => {
          const sp = getSpecies()[item.species_id];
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
                ${item.status === 'active' ? `<button type="button" class="hf-btn hf-btn-red hf-btn-sm" onclick="HappyOnline.reclaimListing('${safeId(item.id)}')">${rem.expired ? '📥 Thu hồi cá' : '↩️ Gỡ khỏi chợ'}</button>` : ''}
              </div>
            </div>
          `;
        }).join('')}</div>`;

    return `
      <div class="online-msg" style="margin-bottom:8px">📌 Cá treo lên chợ sẽ tạm rời bể và hiển thị trong <b>3 ngày ngoài đời (72 giờ)</b>. Nếu không ai mua, cá tự động rớt về <b>Hộp Thư</b> để bạn thu hồi nguyên gen &amp; cấp. Phí giao dịch chợ: <b>5%</b> khi bán thành công.</div>
      ${flockSection}
      <div class="online-section-title">🐟 Treo từng cá lẻ trong bể <span class="online-tag rec" style="margin-left:auto">⭐ Đề xuất cá mạnh ngon lên đầu</span></div>
      <div class="online-sell-list">${tankSection}</div>
      <div class="online-section-title">📋 Lịch sử treo bán của tôi (${cachedMyListings.length})</div>
      ${myRows}
    `;
  }

  function renderInboxTab() {
    if (loadingMarket) return '<div class="online-empty">⏳ Đang kiểm tra Hộp Thư...</div>';
    if (!cachedInbox.length) return '<div class="online-empty">📬 Hộp Thư trống! Tiền bán cá, cá mua được hoặc cá hết hạn 3 ngày rớt về sẽ nằm ở đây.</div>';

    return `<div class="online-inbox-list">${cachedInbox.map(item => {
      const isCoins = item.kind === 'coins';
      const recs = !isCoins && item.fish_json ? unpackFishRecords(item.fish_json) : [];
      const lead = recs[0] || item.fish_json;
      const sp = !isCoins && lead ? getSpecies()[lead.id] : null;
      const icon = isCoins ? 'ui/hf/coins5.png' : (sp?.iconUrl || 'icons/pwa-192.png');
      const title = isCoins
        ? `+${fmtXu(item.amount)}`
        : recs.length > 1
          ? `📦 Đàn ${recs.length}× ${esc(sp?.profile?.vi || lead?.name || 'Cá')}`
          : esc(lead?.name || sp?.profile?.vi || 'Cá');
      const btnText = isCoins ? '💰 Nhận xu' : (recs.length > 1 ? `🐟 Thả cả đàn (${recs.length})` : '🐟 Thả vào bể');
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
          <button type="button" class="hf-btn hf-btn-green hf-btn-sm" onclick="HappyOnline.claimInbox('${safeId(item.id)}')">${btnText}</button>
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
      fish_name: String(fishJson.name || getSpecies()[fishJson.id]?.profile?.vi || 'Cá').slice(0, 80),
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

  async function listFlock(speciesId) {
    if (!sb || !user) return openAuthGate();
    const sid = Number(speciesId);
    const w = getWorld();
    if (w?.eventState?.active && window.isRaidEvent?.()) {
      FishEconomy.notice('⚔️ Đang có Raid Boss — không thể ký gửi đàn cá lúc này!');
      return;
    }
    const input = el('flockPrice_' + sid);
    const price = Math.floor(Number(input?.value) || 0);
    if (!Number.isFinite(price) || price < 20 || price > 10000000) {
      FishEconomy.notice('Giá treo đàn phải từ 20 đến 10.000.000 xu');
      return;
    }
    const pool = (w?.fishes || []).filter(f => f.id === sid && !f.isBoss && !f.isKeeper && !f.favorite && f.hp > 0);
    const wantQty = Math.max(2, Math.min(10, Math.min(pool.length, Number(flockQtyBySpecies[sid]) || 2)));
    const selected = pickFlockMembers(pool, wantQty);
    if (selected.length < 2) {
      FishEconomy.notice('Cần ít nhất 2 cá cùng loài đủ điều kiện để tách bán theo đàn');
      return;
    }

    const escrowed = [];
    for (const f of selected) {
      const rec = FishEconomy.escrowRemoveFish(f.uid);
      if (!rec) {
        for (const back of escrowed) FishEconomy.importFishJson(back);
        FishEconomy.notice('Không thể tách đủ đàn cá lúc này');
        return;
      }
      escrowed.push(rec);
    }

    const packMales = escrowed.filter(r => r.gender !== 'F').length;
    const packFemales = escrowed.filter(r => r.gender === 'F').length;
    const spVi = getSpecies()[sid]?.profile?.vi || 'Cá';
    const pairTag = packMales > 0 && packFemales > 0 ? ` (${packMales}♂ ${packFemales}♀)` : '';
    const fishName = `Đàn ${escrowed.length}× ${spVi}${pairTag}`.slice(0, 80);
    const lead = escrowed[0];
    const fishJson = {
      ...lead,
      packCount: escrowed.length,
      packMales,
      packFemales,
      packFishes: escrowed,
    };

    const { error } = await sb.from('market_listings').insert({
      seller_id: user.id,
      seller_name: profile?.display_name || user.email?.split('@')[0] || 'Ngư Dân',
      species_id: sid,
      fish_name: fishName,
      fish_level: Math.max(...escrowed.map(r => Math.max(1, Math.floor(Number(r.level) || 1)))),
      fish_gen: Math.max(...escrowed.map(r => Math.max(1, Math.floor(Number(r.generation) || 1)))),
      has_crown: escrowed.some(r => !!r.kingCrown),
      fish_json: fishJson,
      price,
      status: 'active',
    });

    if (error) {
      for (const back of escrowed) FishEconomy.importFishJson(back);
      FishEconomy.notice('Lỗi treo đàn cá: ' + error.message);
      return;
    }

    window.addLog?.(`📦 Đã treo <b>${esc(fishName)}</b> lên Chợ Cá Online với giá <b>${fmtXu(price)}</b> (hạn 3 ngày).`, 'birth');
    FishEconomy.notice(`📦 Đã treo ${fishName} · ${fmtXu(price)}`);
    await syncCloudSave(true);
    await refreshMarketData();
  }

  async function buyListing(listingId) {
    if (!sb || !user) return openAuthGate();
    const item = cachedListings.find(x => x.id === listingId);
    if (!item) return refreshMarketData();
    if(!Number.isSafeInteger(Number(item.price))||Number(item.price)<10||Number(item.price)>10000000||!unpackFishRecords(item.fish_json).length||!unpackFishRecords(item.fish_json).every(r=>FishEconomy.validateTradeFish(r))){FishEconomy.notice('Tin bán không hợp lệ.');return;}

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

    // Try spawning straight into tank FIRST; only claim inbox row if ALL fish in single/flock import succeeded!
    let spawnedDirect = false;
    const buyRecords = unpackFishRecords(data.fish_json || item.fish_json);
    if (data.inbox_id && canImportPack(buyRecords)) {
      try {
        const importedList = importPackRecords(buyRecords);
        if (importedList?.length) {
          const { data: claimed } = await sb.rpc('claim_inbox_item', { p_inbox_id: data.inbox_id });
          if (claimed?.ok) {
            spawnedDirect = true;
          } else {
            for (const f of importedList) FishEconomy.escrowRemoveFish(f.uid);
          }
        }
      } catch (e) {
        console.warn('Direct fish import failed, keeping safe in inbox:', e);
      }
    }

    if (spawnedDirect) {
      window.addLog?.(`🛒 Đã mua <b>${esc(item.fish_name)}</b> từ Chợ Cá Online với giá <b>${fmtXu(item.price)}</b>!`, 'birth');
      FishEconomy.notice(`🎉 Đã mua ${item.fish_name} và thả vào bể!`);
    } else {
      FishEconomy.notice(`🎉 Đã mua ${item.fish_name}! Cá đang chờ an toàn trong 📬 Hộp Thư để bạn thả vào bể.`);
      marketTab = 'inbox';
    }

    FishEconomy.save();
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
      const recs = unpackFishRecords(item.fish_json);
      if (!canImportPack(recs)) {
        FishEconomy.notice(recs.length > 1
          ? `⚠️ Bể cần đủ chỗ cho cả đàn ${recs.length} con! Hãy bán bớt cá hoặc nâng sức chứa.`
          : '⚠️ Bể đang đầy tải sinh học! Bán bớt cá hoặc nâng sức chứa rồi nhận cá.');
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
      try {
        const recs = unpackFishRecords(data.fish_json);
        const importedList = importPackRecords(recs);
        if (importedList?.length) {
          const label = importedList.length > 1
            ? `đàn ${importedList.length}× ${esc(importedList[0].p?.vi || importedList[0].name)}`
            : `<b>${esc(importedList[0].name)}</b>`;
          window.addLog?.(`🐟 Đã thả ${label} từ Hộp Thư Chợ Cá vào bể!`, 'birth');
          FishEconomy.notice(`🐟 Đã nhận ${importedList.length > 1 ? importedList.length + ' cá' : importedList[0].name} vào bể!`);
        } else {
          FishEconomy.notice('⚠️ Không thể thả cá vào bể lúc này!');
        }
      } catch (e) {
        console.warn('Inbox fish import error:', e);
        FishEconomy.notice('⚠️ Lỗi thả cá vào bể: ' + e.message);
      }
    }

    FishEconomy.save();
    await syncCloudSave(true);
    await refreshMarketData();
  }

  // ==================== ONLINE FRIENDS & MINI TANK VIEWER ====================
  let friendsHostId = 'civFriendsHost';
  let friendSearchQuery = '';
  let friendSearchResults = [];
  let cachedFriendships = [];
  let friendProfiles = new Map();
  let onlineDirectory = [];
  let loadingFriends = false;
  let friendTankRaf = 0;
  let friendTankState = null;
  const friendIconCache = new Map();

  function getMiniIcon(url) {
    if (!url) return null;
    if (friendIconCache.has(url)) return friendIconCache.get(url);
    const im = new Image();
    im.src = url;
    friendIconCache.set(url, im);
    return im;
  }

  async function refreshFriends() {
    if (!sb || !user) return renderFriendsPanel();
    loadingFriends = true;
    renderFriendsPanel();
    try {
      const [frRes, dirRes] = await Promise.all([
        sb.from('friendships')
          .select('id, requester_id, addressee_id, status, created_at')
          .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`)
          .order('created_at', { ascending: false }),
        sb.rpc('list_online_players', { p_limit: 24 }),
      ]);

      cachedFriendships = frRes.data || [];
      onlineDirectory = dirRes.data?.ok ? (dirRes.data.players || []) : [];
      const ids = [...new Set(cachedFriendships.flatMap(r => [r.requester_id, r.addressee_id]).filter(id => id && id !== user.id))];
      if (ids.length) {
        const { data: profs } = await sb.from('profiles').select('id, display_name').in('id', ids);
        friendProfiles = new Map((profs || []).map(p => [p.id, p.display_name]));
      } else {
        friendProfiles = new Map();
      }
      const inReqCount = cachedFriendships.filter(r => r.status === 'pending' && r.addressee_id === user.id).length;
      updateFriendBadge(inReqCount);
    } catch (e) {
      console.warn('Refresh friends failed:', e);
    } finally {
      loadingFriends = false;
      renderFriendsPanel();
    }
  }

  function mountFriendsPanel(hostId = 'civFriendsHost') {
    friendsHostId = hostId;
    if (!user) {
      renderFriendsPanel();
      return;
    }
    refreshFriends();
  }

  function getFriendshipWith(otherId) {
    return cachedFriendships.find(r =>
      (r.requester_id === user?.id && r.addressee_id === otherId) ||
      (r.addressee_id === user?.id && r.requester_id === otherId)
    ) || null;
  }

  async function searchFriends(ev) {
    if (ev) ev.preventDefault();
    if (!sb || !user) return openAuthGate();
    const input = el('civFriendSearchInput');
    friendSearchQuery = (input?.value || '').trim();
    if (friendSearchQuery.length < 2) {
      FishEconomy.notice('Nhập ít nhất 2 ký tự tên bạn bè để tìm');
      return;
    }
    const { data, error } = await sb
      .from('profiles')
      .select('id, display_name')
      .ilike('display_name', `%${friendSearchQuery}%`)
      .neq('id', user.id)
      .limit(12);

    if (error) {
      FishEconomy.notice('Lỗi tìm bạn bè: ' + error.message);
      return;
    }
    friendSearchResults = data || [];
    renderFriendsPanel();
  }

  async function sendFriendRequest(targetId) {
    if (!sb || !user) return openAuthGate();
    const { error } = await sb.from('friendships').insert({
      requester_id: user.id,
      addressee_id: targetId,
      status: 'pending',
    });
    if (error) {
      FishEconomy.notice(error.code === '23505' ? 'Đã có lời mời kết bạn với người này' : ('Lỗi gửi lời mời: ' + error.message));
      return;
    }
    FishEconomy.notice('📩 Đã gửi lời mời kết bạn!');
    await refreshFriends();
  }

  async function acceptFriendRequest(friendshipId) {
    if (!sb || !user) return openAuthGate();
    const { error } = await sb
      .from('friendships')
      .update({ status: 'accepted', updated_at: new Date().toISOString() })
      .eq('id', friendshipId);
    if (error) {
      FishEconomy.notice('Không thể chấp nhận: ' + error.message);
      return;
    }
    FishEconomy.notice('🤝 Đã kết bạn thành công! Giờ bạn có thể ghé xem bể nhau.');
    await refreshFriends();
  }

  async function removeFriendship(friendshipId) {
    if (!sb || !user) return openAuthGate();
    const { error } = await sb.from('friendships').delete().eq('id', friendshipId);
    if (error) {
      FishEconomy.notice('Không thể thực hiện: ' + error.message);
      return;
    }
    FishEconomy.notice('Đã cập nhật danh sách bạn bè');
    await refreshFriends();
  }

  function renderFriendsPanel() {
    const host = el(friendsHostId);
    if (!host) return;
    if (!user) {
      host.innerHTML = `<div class="online-empty">🔒 Đăng nhập tài khoản Online để tìm bạn bè, kết bạn và ghé thăm bể cá của nhau.<div style="margin-top:8px"><button type="button" class="hf-btn hf-btn-green hf-btn-sm" onclick="HappyOnline.openAuthGate()">🔑 Đăng nhập ngay</button></div></div>`;
      return;
    }

    const incoming = cachedFriendships.filter(r => r.status === 'pending' && r.addressee_id === user.id);
    const outgoing = cachedFriendships.filter(r => r.status === 'pending' && r.requester_id === user.id);
    const accepted = cachedFriendships.filter(r => r.status === 'accepted');

    const searchHtml = `
      <div class="civ-card" style="margin-bottom:10px">
        <div class="civ-row" style="border:none;padding-top:0;flex-wrap:wrap;gap:6px">
          <b>🔍 Tìm người chơi &amp; Kết bạn</b>
          <button type="button" class="hf-btn hf-btn-blue hf-btn-sm" onclick="HappyOnline.openFriendTank('${safeId(user.id)}')">👁️ Xem thử bể mini của tôi</button>
        </div>
        <form class="online-filters" style="margin:6px 0 0" onsubmit="HappyOnline.searchFriends(event)">
          <input id="civFriendSearchInput" type="text" placeholder="Nhập tên hiển thị bạn bè..." value="${esc(friendSearchQuery)}">
          <button type="submit" class="hf-btn hf-btn-green hf-btn-sm">🔍 Tìm kiếm</button>
          <button type="button" class="hf-btn hf-btn-sm" onclick="HappyOnline.refreshFriends()">🔄</button>
        </form>
        ${friendSearchQuery ? (friendSearchResults.length ? `<div style="margin-top:8px">${friendSearchResults.map(p => {
          const rel = getFriendshipWith(p.id);
          let action = `<button type="button" class="hf-btn hf-btn-green hf-btn-sm" onclick="HappyOnline.sendFriendRequest('${safeId(p.id)}')">➕ Kết bạn</button>`;
          if (rel?.status === 'accepted') action = `<div style="display:flex;gap:5px"><button type="button" class="hf-btn hf-btn-green hf-btn-sm" onclick="HappyOnline.visitFriendTank('${safeId(p.id)}')">🏠 Ghé thăm bể</button><button type="button" class="hf-btn hf-btn-blue hf-btn-sm" onclick="HappyOnline.openFriendTank('${safeId(p.id)}')">👁️ Mini</button></div>`;
          else if (rel?.status === 'pending' && rel.requester_id === user.id) action = `<span class="civ-pill">⏳ Đã gửi lời mời</span>`;
          else if (rel?.status === 'pending' && rel.addressee_id === user.id) action = `<button type="button" class="hf-btn hf-btn-yellow hf-btn-sm" onclick="HappyOnline.acceptFriendRequest('${safeId(rel.id)}')">✅ Chấp nhận</button>`;
          return `<div class="online-list-row" style="margin-bottom:6px"><b>👤 ${esc(p.display_name)}</b>${action}</div>`;
        }).join('')}</div>` : '<small style="display:block;margin-top:6px;color:#64748b">Không tìm thấy người chơi nào khớp tên này.</small>') : ''}
      </div>
    `;

    const reqHtml = (incoming.length || outgoing.length) ? `
      <div class="online-section-title">📩 Lời mời kết bạn (${incoming.length + outgoing.length})</div>
      ${incoming.map(r => {
        const name = friendProfiles.get(r.requester_id) || 'Ngư Dân';
        return `<div class="online-list-row"><div><b>👤 ${esc(name)}</b><small style="display:block;color:#475569">Muốn kết bạn và xem bể cá của nhau</small></div><div style="display:flex;gap:6px"><button type="button" class="hf-btn hf-btn-green hf-btn-sm" onclick="HappyOnline.acceptFriendRequest('${safeId(r.id)}')">✅ Chấp nhận</button><button type="button" class="hf-btn hf-btn-red hf-btn-sm" onclick="HappyOnline.removeFriendship('${safeId(r.id)}')">✖ Từ chối</button></div></div>`;
      }).join('')}
      ${outgoing.map(r => {
        const name = friendProfiles.get(r.addressee_id) || 'Ngư Dân';
        return `<div class="online-list-row"><div><b>👤 ${esc(name)}</b><small style="display:block;color:#64748b">⏳ Đang chờ đồng ý</small></div><button type="button" class="hf-btn hf-btn-sm" onclick="HappyOnline.removeFriendship('${safeId(r.id)}')">Hủy lời mời</button></div>`;
      }).join('')}
    ` : '';

    const listHtml = `
      <div class="online-section-title">👥 Bạn bè đã kết nối (${accepted.length})</div>
      ${loadingFriends ? '<div class="online-empty">⏳ Đang tải danh sách bạn bè...</div>' : !accepted.length
        ? '<div class="online-empty">Chưa có bạn bè nào. Hãy tìm tên người chơi ở ô phía trên để kết bạn và xem bể mini của nhau!</div>'
        : `<div class="civ-grid">${accepted.map(r => {
            const otherId = r.requester_id === user.id ? r.addressee_id : r.requester_id;
            const name = friendProfiles.get(otherId) || 'Ngư Dân';
            return `
              <article class="civ-card">
                <div class="civ-row" style="border:none;padding:0">
                  <b>👤 ${esc(name)}</b>
                  <span class="civ-pill civ-positive">🤝 Bạn bè</span>
                </div>
                <div class="civ-row" style="border:none;padding-bottom:0;margin-top:6px;gap:6px;flex-wrap:wrap">
                  <button type="button" class="hf-btn hf-btn-green hf-btn-sm" onclick="HappyOnline.visitFriendTank('${safeId(otherId)}')">🏠 Ghé thăm bể</button>
                  <button type="button" class="hf-btn hf-btn-blue hf-btn-sm" onclick="HappyOnline.openFriendTank('${safeId(otherId)}')">👁️ Bể mini</button>
                  <button type="button" class="hf-btn hf-btn-yellow hf-btn-sm" onclick="HappyOnline.openFriendGiftModal('${safeId(otherId)}')">🦌 Tặng quà</button>
                  <button type="button" class="hf-btn hf-btn-red hf-btn-sm" onclick="HappyOnline.removeFriendship('${safeId(r.id)}')">✖ Hủy bạn</button>
                </div>
              </article>
            `;
          }).join('')}</div>`
      }
    `;

    const communityList = onlineDirectory.filter(p => p.id !== user.id);
    const communityHtml = `
      <div class="online-section-title">🌐 Cộng Đồng Online (${communityList.length} người chơi gần nhất · tối đa 24)</div>
      ${loadingFriends && !communityList.length ? '<div class="online-empty">⏳ Đang tải danh sách người chơi Online...</div>' : !communityList.length
        ? '<div class="online-empty">Chưa có người chơi nào khác online gần đây.</div>'
        : `<div class="civ-grid">${communityList.map(p => {
            const rel = getFriendshipWith(p.id);
            let friendBtn = `<button type="button" class="hf-btn hf-btn-green hf-btn-sm" onclick="HappyOnline.sendFriendRequest('${safeId(p.id)}')">➕ Kết bạn</button>`;
            if (rel?.status === 'accepted') friendBtn = `<span class="civ-pill civ-positive">🤝 Bạn bè</span>`;
            else if (rel?.status === 'pending' && rel.requester_id === user.id) friendBtn = `<span class="civ-pill">⏳ Đã mời</span>`;
            else if (rel?.status === 'pending' && rel.addressee_id === user.id) friendBtn = `<button type="button" class="hf-btn hf-btn-yellow hf-btn-sm" onclick="HappyOnline.acceptFriendRequest('${safeId(rel.id)}')">✅ Đồng ý</button>`;
            const statusLbl = p.is_online ? '<span class="civ-pill civ-positive">🟢 Online</span>' : `<span class="civ-pill">🕒 ${p.last_seen ? formatTimeShort(p.last_seen) : 'Mới'}</span>`;
            return `
              <article class="civ-card">
                <div class="civ-row" style="border:none;padding:0">
                  <b>👤 ${esc(p.display_name)}</b>
                  ${statusLbl}
                </div>
                <small>Ngày ${Number(p.day)||1} · 🐟 ${Number(p.fish_count)||0} cá · 💰 ${fmtXu(p.coins)}</small>
                <div class="civ-row" style="border:none;padding-bottom:0;margin-top:6px;gap:6px;flex-wrap:wrap">
                  <button type="button" class="hf-btn hf-btn-green hf-btn-sm" onclick="HappyOnline.visitFriendTank('${safeId(p.id)}')">🏠 Ghé thăm bể</button>
                  <button type="button" class="hf-btn hf-btn-blue hf-btn-sm" onclick="HappyOnline.openFriendTank('${safeId(p.id)}')">👁️ Bể mini</button>
                  ${friendBtn}
                </div>
              </article>
            `;
          }).join('')}</div>`
      }
    `;

    host.innerHTML = searchHtml + reqHtml + listHtml + communityHtml;
  }

  // Group duplicate species cleanly for mini showcase view
  function buildCondensedTank(fishes) {
    const groups = new Map();
    const orderRank = { predator: 5, fighter: 4, bottom: 3, support: 2, prey: 1 };
    for (const f of (fishes || [])) {
      const spId = Number(f.id);
      if (!getSpecies()[spId]) continue;
      let g = groups.get(spId);
      if (!g) {
        g = { id: spId, count: 0, maxLv: 1, maxGen: 0, hasCrown: false, rareColor: '', sampleName: f.name || '' };
        groups.set(spId, g);
      }
      g.count++;
      g.maxLv = Math.max(g.maxLv, Number(f.level) || 1);
      g.maxGen = Math.max(g.maxGen, Number(f.generation) || 0);
      if (f.kingCrown) g.hasCrown = true;
      if (f.colorLabel && !g.rareColor) g.rareColor = f.colorLabel;
    }

    const sorted = [...groups.values()].sort((a, b) =>
      (b.hasCrown - a.hasCrown) ||
      ((orderRank[getSpecies()[b.id]?.profile?.group] || 0) - (orderRank[getSpecies()[a.id]?.profile?.group] || 0)) ||
      (b.count - a.count)
    );

    // Build mini swimmers: if >=3 of same species, condense into 1 representative with ×N badge; max 18 animated swimmers!
    const swimmers = [];
    for (const g of sorted) {
      if (swimmers.length >= 18) break;
      const copies = g.count <= 2 ? g.count : 1;
      for (let c = 0; c < copies && swimmers.length < 18; c++) {
        const sp = getSpecies()[g.id];
        const grp = sp?.profile?.group || 'prey';
        const baseSz = grp === 'predator' ? 54 : grp === 'fighter' ? 46 : grp === 'bottom' ? 42 : 36;
        const yBand = grp === 'bottom' ? [230, 295] : grp === 'predator' ? [85, 220] : [55, 240];
        swimmers.push({
          id: g.id,
          icon: sp?.iconUrl || '',
          badgeCount: g.count >= 3 ? g.count : 1,
          hasCrown: g.hasCrown && c === 0,
          lv: g.maxLv,
          x: 60 + Math.random() * 620,
          y: yBand[0] + Math.random() * (yBand[1] - yBand[0]),
          vx: (24 + Math.random() * 34) * (Math.random() < 0.5 ? 1 : -1),
          bobPhase: Math.random() * Math.PI * 2,
          size: baseSz,
        });
      }
    }
    return { sorted, swimmers };
  }

  function renderVisitBanner() {
    let bar = document.getElementById('hfVisitBanner');
    if (!visitState) { if (bar) bar.remove(); return; }
    if (!bar) {
      bar = document.createElement('div');
      bar.id = 'hfVisitBanner';
      bar.style.cssText = 'position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9990;display:flex;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;padding:8px 14px;border-radius:999px;background:rgba(7,24,42,.92);border:1.5px solid #38bdf8;box-shadow:0 8px 28px rgba(0,0,0,.55);color:#f0f9ff;font:600 13px/1.2 system-ui,sans-serif;max-width:95vw;';
      document.body.appendChild(bar);
    }
    const isSelf = visitState.targetId === user?.id;
    bar.innerHTML = `
      <span id="hfVisitProfileName">👁️ Đang thăm bể <b>${esc(visitState.displayName)}</b> · Ngày ${visitState.day} · ${visitState.fishCount} cá</span>
      ${!isSelf ? `<button type="button" class="hf-btn hf-btn-green hf-btn-sm" onclick="HappyOnline.careVisitedTank('feed')" ${visitState.fed ? 'disabled' : ''}>${visitState.fed ? '✅ Đã rải cám' : '🥣 Rải cám giúp (+30 xu)'}</button>` : ''}
      ${!isSelf ? `<button type="button" class="hf-btn hf-btn-yellow hf-btn-sm" onclick="HappyOnline.careVisitedTank('heart')" ${visitState.hearted ? 'disabled' : ''}>${visitState.hearted ? '💖 Đã thả tim' : '❤️ Tặng tim (+15 xu)'}</button>` : ''}
      <button type="button" class="hf-btn hf-btn-blue hf-btn-sm" onclick="TankProfile.open()">🐟 Xem hồ sơ</button>
      <button type="button" class="hf-btn hf-btn-red hf-btn-sm" onclick="HappyOnline.leaveFriendTank()">🏠 Về bể của tôi</button>
    `;
    const avatar = window.TankProfile?.read(FishEconomy.account().tankProfile)?.avatar;
    if (avatar) el('hfVisitProfileName')?.prepend(window.TankProfile.icon(avatar, 'hf-profile-inline-avatar'));
  }

  let visitLoading = false;
  async function visitFriendTank(targetId) {
    if (!sb || !user) return openAuthGate();
    if (!window.FishEconomy?.ready?.() || visitLoading) return;
    if (targetId === user.id) { FishEconomy.notice('Bạn đang ở chính bể của mình rồi!'); return; }
    visitLoading = true;
    document.getElementById('onlineMarketModal')?.close?.();
    document.getElementById('civilizationPanel')?.close?.();
    closeFriendTank();
    FishEconomy.notice('👁️ Đang tải bể cá của bạn bè...');
    try {
      const { data, error } = await sb.rpc('get_friend_tank_snapshot', { p_target_id: targetId });
      if (error || !data?.save_json) {
        FishEconomy.notice('Không ghé thăm được bể này: ' + (error?.message || 'Chưa có dữ liệu Cloud'));
        return;
      }
      const ownBackup = visitState ? visitState.ownBackup : FishEconomy.snapshot();
      const ok = FishEconomy.loadVisitSnapshot(data.save_json);
      if (!ok) {
        FishEconomy.setVisitMode(false);
        FishEconomy.notice('⚠️ Dữ liệu bể bạn bè chưa tương thích phiên bản này');
        return;
      }
      visitState = {
        targetId,
        displayName: data.display_name || 'Ngư Dân',
        day: Number(data.day) || 1,
        fishCount: Number(data.fish_count) || (getWorld()?.fishes?.length || 0),
        ownBackup,
        fed: false,
        hearted: false,
      };
      window.fitWholeMap?.();
      renderVisitBanner();
      FishEconomy.notice(`👁️ Đang tham quan bể của ${visitState.displayName} (chế độ chỉ xem · bể của bạn được giữ nguyên an toàn)`);
    } finally {
      visitLoading = false;
    }
  }

  async function careVisitedTank(action) {
    if (!sb || !user || !visitState) return;
    if ((action === 'feed' && visitState.fed) || (action === 'heart' && visitState.hearted)) return;
    const w = getWorld();
    const cx = w?.cam?.x || (w?.w || 2600) * 0.5;
    if (action === 'feed' && typeof window.spawnFoodPellet === 'function') {
      for (let i = 0; i < 14; i++) {
        window.spawnFoodPellet(cx + (Math.random() - 0.5) * 320, 80 + Math.random() * 60, 'pellet', { vx: (Math.random() - 0.5) * 55, vy: 14 + Math.random() * 28 });
      }
      window.addPopup?.(cx, 160, '🥣 Rải cám giúp bạn!', '#fde047');
    } else if (action === 'heart') {
      for (let i = 0; i < 6; i++) {
        window.addPopup?.(cx + (Math.random() - 0.5) * 360, 180 + Math.random() * 140, '❤️', '#fb7185');
      }
    }
    const { data, error } = await sb.rpc('care_friend_tank', { p_target_id: visitState.targetId, p_action: action });
    if (error) {
      FishEconomy.notice('Lỗi chăm bể: ' + error.message);
      return;
    }
    if (action === 'feed') visitState.fed = true;
    if (action === 'heart') visitState.hearted = true;
    renderVisitBanner();
    if (data?.already) {
      FishEconomy.notice(data.message || 'Bạn đã chăm bể này gần đây rồi!');
    } else {
      FishEconomy.notice(action === 'feed' ? `🥣 Đã rải cám giúp ${visitState.displayName} (+30 xu gửi vào Hộp Thư bạn ấy)!` : `❤️ Đã thả tim cho bể của ${visitState.displayName} (+15 xu gửi vào Hộp Thư)!`);
    }
  }

  function leaveFriendTank() {
    if (!visitState) return;
    const backup = visitState.ownBackup;
    const name = visitState.displayName;
    visitState = null;
    window.TankProfile?.close?.();
    renderVisitBanner();
    FishEconomy.setVisitMode(false);
    if (backup) FishEconomy.loadCloudSnapshot(backup);
    FishEconomy.notice(`🏠 Đã rời bể ${name} và trở về bể của bạn!`);
  }

  function closeFriendTank() {
    if (friendTankRaf) { cancelAnimationFrame(friendTankRaf); friendTankRaf = 0; }
    friendTankState = null;
    const dlg = el('friendTankModal');
    if (dlg?.open) dlg.close();
  }

  function renderFriendTankFrame(ts) {
    if (!friendTankState) return;
    const cv = el('friendTankCanvas');
    const ctx = cv?.getContext?.('2d');
    if (!ctx) return;

    const dt = Math.min(0.05, Math.max(0.008, (ts - friendTankState.lastTs) / 1000));
    friendTankState.lastTs = ts;
    friendTankState.t += dt;
    const W = cv.width, H = cv.height, t = friendTankState.t;

    // Ocean backdrop
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#0f4c6e');
    grad.addColorStop(0.55, '#0b324b');
    grad.addColorStop(1, '#071f31');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    // Gentle light shafts
    ctx.save();
    for (let i = 0; i < 4; i++) {
      const rx = 110 + i * 185 + Math.sin(t * 0.4 + i) * 18;
      const lg = ctx.createLinearGradient(rx, 0, rx + 50, H * 0.85);
      lg.addColorStop(0, 'rgba(186,230,253,0.14)');
      lg.addColorStop(1, 'rgba(186,230,253,0)');
      ctx.fillStyle = lg;
      ctx.beginPath();
      ctx.moveTo(rx - 28, 0); ctx.lineTo(rx + 28, 0);
      ctx.lineTo(rx + 85, H * 0.88); ctx.lineTo(rx - 5, H * 0.88);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Sand floor & mini kelp silhouettes
    ctx.fillStyle = '#163848';
    ctx.beginPath();
    ctx.moveTo(0, H); ctx.lineTo(0, H - 28);
    ctx.quadraticCurveTo(W * 0.3, H - 42, W * 0.55, H - 24);
    ctx.quadraticCurveTo(W * 0.8, H - 14, W, H - 30);
    ctx.lineTo(W, H); ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(52,211,153,0.32)';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    for (let i = 0; i < 6; i++) {
      const kx = 70 + i * 120;
      const sway = Math.sin(t * 1.4 + i) * 10;
      ctx.beginPath();
      ctx.moveTo(kx, H - 22);
      ctx.quadraticCurveTo(kx + sway, H - 62, kx + sway * 1.4, H - 96);
      ctx.stroke();
    }

    // Bubbles
    ctx.fillStyle = 'rgba(224,242,254,0.32)';
    for (let i = 0; i < 14; i++) {
      const bx = ((i * 63 + Math.sin(t + i) * 12) % W + W) % W;
      const by = H - ((t * (18 + (i % 4) * 6) + i * 29) % H);
      ctx.beginPath(); ctx.arc(bx, by, 2 + (i % 3), 0, Math.PI * 2); ctx.fill();
    }

    // Condensed mini swimmers
    for (const f of friendTankState.swimmers) {
      f.x += f.vx * dt;
      if (f.x < 42) { f.x = 42; f.vx = Math.abs(f.vx); }
      if (f.x > W - 42) { f.x = W - 42; f.vx = -Math.abs(f.vx); }
      const y = f.y + Math.sin(t * 2.2 + f.bobPhase) * 6;
      const img = getMiniIcon(f.icon);

      ctx.save();
      ctx.translate(f.x, y);
      if (f.vx < 0) ctx.scale(-1, 1);
      if (img && img.complete && img.naturalWidth > 0) {
        const aspect = img.naturalHeight / img.naturalWidth;
        const w = f.size, h = Math.max(20, w * aspect);
        ctx.drawImage(img, -w * 0.5, -h * 0.5, w, h);
      } else {
        ctx.fillStyle = '#7dd3fc';
        ctx.beginPath(); ctx.ellipse(0, 0, 16, 10, 0, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();

      if (f.hasCrown) {
        ctx.font = '14px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('👑', f.x, y - f.size * 0.38);
      }
      if (f.badgeCount > 1) {
        const lbl = '×' + f.badgeCount;
        ctx.font = 'bold 11px system-ui, sans-serif';
        const tw = Math.max(24, ctx.measureText(lbl).width + 10);
        const bx = f.x + f.size * 0.34, by = y - f.size * 0.32;
        ctx.fillStyle = 'rgba(14, 165, 233, 0.92)';
        ctx.beginPath();
        ctx.roundRect ? ctx.roundRect(bx - tw / 2, by - 9, tw, 18, 9) : ctx.rect(bx - tw / 2, by - 9, tw, 18);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lbl, bx, by + 0.5);
      }
    }

    if (!friendTankState.swimmers.length) {
      ctx.fillStyle = 'rgba(224,242,254,0.75)';
      ctx.font = '600 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('Bể cá này hiện chưa có sinh vật nào đang bơi.', W / 2, H / 2);
    }

    friendTankRaf = requestAnimationFrame(renderFriendTankFrame);
  }

  async function openFriendTank(friendId) {
    if (!sb || !user) return openAuthGate();
    const dlg = el('friendTankModal');
    const meta = el('friendTankMeta');
    const roster = el('friendTankRoster');
    if (!dlg || !meta || !roster) return;

    closeFriendTank();
    meta.innerHTML = `<div class="online-user-info"><b>⏳ Đang ghé thăm bể mini...</b><small>Đang tải dữ liệu Cloud Save</small></div>`;
    roster.innerHTML = '';
    dlg.showModal();

    // If viewing own tank, sync fresh snapshot first so preview is up to date
    if (friendId === user.id) await syncCloudSave(true);

    const { data, error } = await sb.rpc('get_friend_tank_preview', { p_friend_id: friendId });
    if (error || !data?.ok) {
      meta.innerHTML = `<div class="online-user-info"><b>⚠️ Không thể mở bể cá</b><small>${esc(data?.error || error?.message || 'Chưa kết bạn')}</small></div>`;
      return;
    }

    const { sorted, swimmers } = buildCondensedTank(data.fishes || []);
    const crawlers = new Set([1013409, 1013895, 1014540]);
    const champCand = (data.fishes || [])
      .filter(f => getSpecies()[Number(f.id)] && !crawlers.has(Number(f.id)))
      .sort((a, b) => {
        const pa = getSpecies()[Number(a.id)].profile, pb = getSpecies()[Number(b.id)].profile;
        const sa = (a.kingCrown ? 220 : 0) + (Number(a.level) || 1) * 100 + (pa.hp || 80) + (pa.atk || 10) * 4;
        const sb = (b.kingCrown ? 220 : 0) + (Number(b.level) || 1) * 100 + (pb.hp || 80) + (pb.atk || 10) * 4;
        return sb - sa;
      })[0] || null;
    const champion = champCand ? {
      speciesId: Number(champCand.id),
      fishName: champCand.name || getSpecies()[Number(champCand.id)]?.profile?.vi || 'Võ sĩ',
      lv: Number(champCand.level) || 1,
      generation: Number(champCand.generation) || 0,
      growth: Number(champCand.growth) || 1,
      kingCrown: !!champCand.kingCrown,
    } : null;

    const condensedNote = sorted.some(g => g.count >= 3) ? ' · Đã gộp gọn đàn cùng loài (×N)' : '';
    meta.innerHTML = `
      <div class="online-user-info">
        <b>🐠 Bể Mini của ${esc(data.display_name)}</b>
        <small>Ngày ${Number(data.day)||1} · 💰 ${fmtXu(data.coins)} · 🐟 ${Number(data.fish_count)||0} cá (${sorted.length} loài)${condensedNote}</small>
      </div>
      <div class="online-user-actions">
        ${champion ? `<button type="button" class="hf-btn hf-btn-red hf-btn-sm" onclick="HappyOnline.challengeFriendTank()">⚔️ Thách đấu vui (0 xu)</button>` : ''}
        <button type="button" class="hf-btn hf-btn-sm" onclick="HappyOnline.closeFriendTank()">Đóng</button>
      </div>
    `;

    roster.innerHTML = !sorted.length
      ? '<div class="online-empty">Chưa có cá nào trong bể này.</div>'
      : `<div class="online-grid" style="max-height:22vh">${sorted.map(g => {
          const sp = getSpecies()[g.id];
          return `
            <div class="online-card" style="padding:7px 10px">
              <div class="online-card-top">
                <img class="online-card-ico" style="width:40px;height:34px" src="${esc(sp?.iconUrl || 'icons/pwa-192.png')}" alt="">
                <div class="online-card-meta">
                  <b>${esc(sp?.profile?.vi || ('Loài #' + g.id))} ${g.count > 1 ? `<span class="online-tag">×${g.count}</span>` : ''}</b>
                  <small>Lv.${g.maxLv} · F${g.maxGen}${g.hasCrown ? ' · 👑 Vua Biển' : ''}${g.rareColor ? ' · 🎨 ' + esc(g.rareColor) : ''}</small>
                </div>
              </div>
            </div>
          `;
        }).join('')}</div>`;

    friendTankState = { swimmers, t: 0, lastTs: performance.now(), ownerName: data.display_name || 'Bạn bè', champion };
    friendTankRaf = requestAnimationFrame(renderFriendTankFrame);
  }

  function challengeFriendTank() {
    if (!friendTankState?.champion) {
      FishEconomy.notice('Bể này chưa có cá võ sĩ hợp lệ để giao hữu');
      return;
    }
    const { ownerName, champion } = friendTankState;
    closeFriendTank();
    el('civilizationPanel')?.close?.();
    window.startFriendFriendlyDuel?.(ownerName, champion);
  }

  function renderFriendGiftBody() {
    const body = el('friendGiftBody');
    if (!body) return;
    if (!sb || !user) {
      body.innerHTML = `<div class="online-empty">🔒 Đăng nhập tài khoản Online để gửi quà cho bạn bè.<div style="margin-top:8px"><button type="button" class="hf-btn hf-btn-green hf-btn-sm" onclick="document.getElementById('friendGiftModal').close();HappyOnline.openAuthGate()">🔑 Đăng nhập ngay</button></div></div>`;
      return;
    }

    const accepted = cachedFriendships.filter(r => r.status === 'accepted');
    if (!accepted.length) {
      body.innerHTML = `<div class="online-empty">🦌 Tuần Lộc chưa có địa chỉ bạn bè nào để giao quà!<br><small>Hãy kết bạn trước ở mục <b>Văn minh → 👥 Bạn bè</b> rồi bấm vào Nai để gửi Cá hoặc Xu.</small><div style="margin-top:10px"><button type="button" class="hf-btn hf-btn-blue hf-btn-sm" onclick="document.getElementById('friendGiftModal').close();Civilization.open('friends')">👥 Mở Kết Bạn</button></div></div>`;
      return;
    }

    const friends = accepted.map(r => {
      const fid = r.requester_id === user.id ? r.addressee_id : r.requester_id;
      return { id: fid, name: friendProfiles.get(fid) || 'Ngư Dân' };
    });
    if (!friends.some(f => f.id === giftFriendId)) giftFriendId = friends[0].id;

    const w = getWorld();
    const cash = Math.max(0, Math.round(Number(FishEconomy.account?.().cash) || 0));
    const inRaid = !!(w?.eventState?.active && window.isRaidEvent?.());
    const giftableFish = (w?.fishes || [])
      .filter(f => !f.isBoss && !f.isKeeper && !f.favorite && f.hp > 0)
      .sort((a, b) => evaluateFishScore(b, b.id, b.kingCrown).powerScore - evaluateFishScore(a, a.id, a.kingCrown).powerScore);

    const headHtml = `
      <div class="online-bar" style="margin-bottom:8px;justify-content:space-between;flex-wrap:wrap;gap:8px">
        <div style="display:flex;align-items:center;gap:6px;flex:1;min-width:200px">
          <b>🎁 Gửi tới:</b>
          <select id="giftFriendSelect" onchange="HappyOnline.setGiftTarget(this.value)" style="flex:1;padding:6px 8px;border-radius:8px;border:1.5px solid #7dd3fc;font-weight:700">
            ${friends.map(f => `<option value="${safeId(f.id)}" ${f.id === giftFriendId ? 'selected' : ''}>👤 ${esc(f.name)}</option>`).join('')}
          </select>
        </div>
        <span>💰 Ví hiện có: <b style="color:#b45309">${fmtXu(cash)}</b></span>
      </div>
      <div style="margin-bottom:8px">
        <input id="giftNoteInput" type="text" maxlength="60" placeholder="Lời chúc gửi bạn (không bắt buộc)..." value="${esc(giftNote)}" oninput="HappyOnline.setGiftNote(this.value)" style="width:100%;padding:7px 10px;border-radius:8px;border:1.5px solid #cbd5e1;box-sizing:border-box">
      </div>
      <div class="online-tabs" style="margin-bottom:8px">
        <button type="button" class="online-tab ${giftMode === 'coins' ? 'active' : ''}" onclick="HappyOnline.setGiftMode('coins')">💰 Tặng Xu</button>
        <button type="button" class="online-tab ${giftMode === 'fish' ? 'active' : ''}" onclick="HappyOnline.setGiftMode('fish')">🐟 Tặng Cá (${giftableFish.length})</button>
      </div>
    `;

    let tabHtml = '';
    if (inRaid) {
      tabHtml = '<div class="online-empty">⚔️ Đang có Raid Boss — đợi qua đợt Raid rồi Tuần Lộc mới xuất phát giao quà nhé!</div>';
    } else if (giftMode === 'coins') {
      const defAmt = Math.min(cash >= 100 ? 100 : Math.max(10, cash), 500000);
      tabHtml = `
        <div class="online-msg" style="margin-bottom:8px">🦌 Gửi xu trực tiếp vào <b>Hòm Quà Chợ Online</b> của bạn bè (tối thiểu 10 xu, 0% phí).</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:8px">
          ${[50, 100, 250, 500, 1000].map(a => `<button type="button" class="hf-chip" ${cash < a ? 'disabled' : ''} onclick="const el=document.getElementById('giftCoinAmount');if(el)el.value=${a}">+${fmtXu(a)}</button>`).join('')}
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <input id="giftCoinAmount" type="number" min="10" max="500000" step="10" value="${defAmt}" style="flex:1;min-width:140px;padding:8px 10px;border-radius:8px;border:1.5px solid #7dd3fc;font-weight:700">
          <button type="button" class="hf-btn hf-btn-green" ${sendingGift || cash < 10 ? 'disabled' : ''} onclick="HappyOnline.sendFriendCoinGift()">${sendingGift ? '⏳ Đang gửi...' : '🦌 Tuần Lộc Gửi Xu'}</button>
        </div>
      `;
    } else {
      tabHtml = !giftableFish.length
        ? '<div class="online-empty">Không có cá đủ điều kiện tặng (cá gắn ⭐ Yêu thích, Boss hoặc Pet được bảo vệ).</div>'
        : `<div style="max-height:38vh;overflow-y:auto;padding-right:2px">${giftableFish.map(f => {
            const sp = getSpecies()[f.id];
            return `
              <div class="online-list-row">
                <div class="online-card-top" style="flex:1;min-width:190px">
                  <img class="online-card-ico" src="${esc(sp?.iconUrl || 'icons/pwa-192.png')}" alt="">
                  <div class="online-card-meta">
                    <b>${esc(f.name)} ${f.kingCrown ? '👑' : ''}</b>
                    <small>${esc(sp?.profile?.vi || 'Cá')} · Lv.${f.level || 1} · F${f.generation || 0}${f.genes?.colorLabel ? ' · 🎨 ' + esc(f.genes.colorLabel) : ''}</small>
                  </div>
                </div>
                <button type="button" class="hf-btn hf-btn-green hf-btn-sm" ${sendingGift ? 'disabled' : ''} onclick="HappyOnline.sendFriendFishGift(${f.uid})">🦌 Tặng cá này</button>
              </div>
            `;
          }).join('')}</div>`;
    }

    body.innerHTML = headHtml + tabHtml;
  }

  async function openFriendGiftModal(preselectId = '') {
    if (!isEnabled()) {
      FishEconomy?.notice?.('🦌 Tính năng Tặng Quà Bạn Bè chỉ dùng ở chế độ Online!');
      window.addPopup?.(getWorld()?.cam?.x || 900, 175, '🦌 Cần chế độ Online để tặng bạn bè!', '#fbbf24');
      return false;
    }
    if (!user) return openAuthGate();
    if (preselectId) giftFriendId = preselectId;
    const dlg = el('friendGiftModal');
    if (dlg && !dlg.open) dlg.showModal();
    renderFriendGiftBody();
    if (!cachedFriendships.some(r => r.status === 'accepted')) {
      await refreshFriends();
      renderFriendGiftBody();
    }
    return true;
  }

  function setGiftMode(m) { giftMode = m === 'fish' ? 'fish' : 'coins'; renderFriendGiftBody(); }
  function setGiftTarget(id) { giftFriendId = id || ''; renderFriendGiftBody(); }
  function setGiftNote(v) { giftNote = String(v || '').slice(0, 60); }

  async function sendFriendCoinGift() {
    if (!sb || !user || sendingGift) return;
    if (!giftFriendId) { FishEconomy.notice('Hãy chọn bạn bè nhận quà'); return; }
    const amt = Math.floor(Number(el('giftCoinAmount')?.value) || 0);
    if (!Number.isFinite(amt) || amt < 10 || amt > 500000) {
      FishEconomy.notice('Số xu tặng phải từ 10 đến 500.000 xu');
      return;
    }
    const recName = friendProfiles.get(giftFriendId) || 'Bạn bè';
    if (!FishEconomy.spend(amt, 'Tặng xu cho ' + recName)) return;

    sendingGift = true;
    renderFriendGiftBody();
    try {
      const { data, error } = await sb.rpc('send_friend_gift', {
        p_to_user_id: giftFriendId,
        p_kind: 'coins',
        p_amount: amt,
        p_fish_json: null,
        p_note: giftNote,
      });
      if (error || !data?.ok) {
        FishEconomy.credit(amt, 'Hoàn xu gửi quà lỗi');
        FishEconomy.notice('Gửi quà thất bại: ' + (data?.error || error?.message || 'Lỗi mạng'));
        return;
      }
      FishEconomy.save();
      await syncCloudSave(true);
      const targetName = data.recipient_name || recName;
      FishEconomy.notice(`🦌 Tuần Lộc đã giao ${fmtXu(amt)} cho ${targetName}!`);
      window.addPopup?.(getWorld()?.cam?.x || 900, 175, `🦌 Đã tặng ${fmtXu(amt)} → ${targetName}!`, '#fde047');
      window.addLog?.(`🦌 <b>Tuần Lộc Đưa Thư:</b> Đã tặng <b>${fmtXu(amt)}</b> vào Hộp Thư của <b>${esc(targetName)}</b>!`, 'birth');
      window.soundEffect?.('victory');
      giftNote = '';
    } finally {
      sendingGift = false;
      renderFriendGiftBody();
    }
  }

  async function sendFriendFishGift(uid) {
    if (!sb || !user || sendingGift) return;
    if (!giftFriendId) { FishEconomy.notice('Hãy chọn bạn bè nhận quà'); return; }
    const recName = friendProfiles.get(giftFriendId) || 'Bạn bè';
    const fishJson = FishEconomy.escrowRemoveFish(uid);
    if (!fishJson) {
      FishEconomy.notice('Không thể gửi bé cá này lúc này');
      return;
    }

    sendingGift = true;
    renderFriendGiftBody();
    try {
      const { data, error } = await sb.rpc('send_friend_gift', {
        p_to_user_id: giftFriendId,
        p_kind: 'fish',
        p_amount: 0,
        p_fish_json: fishJson,
        p_note: giftNote,
      });
      if (error || !data?.ok) {
        FishEconomy.importFishJson(fishJson);
        FishEconomy.notice('Tặng cá thất bại: ' + (data?.error || error?.message || 'Lỗi mạng'));
        return;
      }
      FishEconomy.save();
      await syncCloudSave(true);
      const targetName = data.recipient_name || recName;
      FishEconomy.notice(`🦌 Tuần Lộc đã giao ${fishJson.name} cho ${targetName}!`);
      window.addPopup?.(getWorld()?.cam?.x || 900, 175, `🦌 Đã tặng ${fishJson.name} → ${targetName}!`, '#6ee7b7');
      window.addLog?.(`🦌 <b>Tuần Lộc Đưa Thư:</b> Đã gửi tặng <b>${esc(fishJson.name)}</b> (Lv.${fishJson.level || 1}) cho <b>${esc(targetName)}</b>!`, 'birth');
      window.soundEffect?.('victory');
      giftNote = '';
    } finally {
      sendingGift = false;
      renderFriendGiftBody();
    }
  }

  async function init() {
    if (initialized || !window.FishEconomy?.active?.() || location.protocol==='file:') return;
    initialized = true;

    // Sync cloud save when tab hides & check updates when tab becomes visible
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && user && cloudDirty) syncCloudSave(false);
      else if (!document.hidden) checkClientUpdate();
    });
    if (!updatePollTimer) {
      updatePollTimer = setInterval(checkClientUpdate, UPDATE_POLL_MS);
    }

    let hasSession=false;try{hasSession=!!localStorage.getItem('sb-fqxlyxjxunjyagpnpyap-auth-token');}catch{}
    if(!hasSession || !await loadClientLibrary())return;
    const client=ensureClient();if(!client)return;
    const {data}=await client.auth.getSession();
    if(data?.session?.user)await onSignedIn(data.session.user);
  }

  let mutationBusy=false;
  const guarded=fn=>async(...args)=>{
    if(!user||!cloudLoaded){openAuthGate();return;}
    if(visitState||visitLoading||mutationBusy||deliveringAutoInbox||cloudSyncing){FishEconomy.notice('Đang xử lý thao tác khác hoặc đang ghé bể. Thử lại sau.');return;}
    mutationBusy=true;try{return await fn(...args);}catch(e){console.warn('Online operation failed',e);FishEconomy.notice('Kết nối gián đoạn. Kiểm tra Chợ/Hộp thư trước khi thử lại.');}finally{mutationBusy=false;}
  };
  window.HappyOnline = {
    init,
    isEnabled,
    isLoggedIn: () => !!user && cloudLoaded,
    canSaveLocal: () => !!user && cloudLoaded,
    user: () => user,
    tankProfileContext,
    refreshTankProfileHeader: renderOnlineHeader,
    openAuthGate,
    closeAuthGate,
    setAuthMode,
    submitAuth,
    signOut: guarded(signOut),
    scheduleCloudSave,
    syncCloudSave,
    manualCloudSave,
    manualCloudReload: guarded(manualCloudReload),
    openMarket,
    refreshMarketData,
    setMarketTab,
    setMarketFilter,
    setMarketSort,
    setFlockQty,
    listFish: guarded(listFish),
    listFlock: guarded(listFlock),
    buyListing: guarded(buyListing),
    reclaimListing: guarded(reclaimListing),
    claimInbox: guarded(claimInbox),
    mountFriendsPanel,
    refreshFriends,
    searchFriends,
    sendFriendRequest,
    acceptFriendRequest,
    removeFriendship,
    openFriendTank,
    closeFriendTank,
    visitFriendTank: guarded(visitFriendTank),
    leaveFriendTank,
    careVisitedTank,
    challengeFriendTank,
    incomingFriendCount: () => incomingFriendReqCount,
    openFriendGiftModal,
    setGiftMode,
    setGiftTarget,
    setGiftNote,
    sendFriendCoinGift: guarded(sendFriendCoinGift),
    sendFriendFishGift: guarded(sendFriendFishGift),
  };
})();
