'use strict';
(() => {
  const byId = id => document.getElementById(id);
  const catalog = () => typeof SPECIES !== 'undefined' ? SPECIES : {};
  const tank = () => typeof world !== 'undefined' ? world : null;
  const economy = () => window.FishEconomy;
  const limit = (v, min, max) => Number.isSafeInteger(v) ? Math.min(max, Math.max(min, v)) : min;
  const speciesId = v => Number.isSafeInteger(v) && Object.hasOwn(catalog(), v) ? v : 0;
  const eligible = f => f && !f.isBoss && !f.isKeeper && !f.isArenaNpc && f.hp > 0 && speciesId(f.id);
  const available = () => (tank()?.fishes || []).filter(eligible);
  const label = (id, fallback = 'Cá') => catalog()[id]?.profile?.vi || fallback;

  function cleanFish(data) {
    const id = speciesId(data?.id);
    if (!id || !Number.isSafeInteger(data?.uid) || data.uid < 1) return null;
    return {
      id, uid: data.uid,
      name: typeof data.name === 'string' && data.name.trim() ? data.name.trim().slice(0, 48) : label(id),
      generation: limit(data.generation, 0, 99999),
      level: limit(data.level, 1, 5),
    };
  }

  function read(value) {
    const avatar = speciesId(value?.avatar);
    const saved = cleanFish(value?.fish);
    const live = saved && available().find(f => f.uid === saved.uid && f.id === saved.id);
    return { avatar, fish: live ? cleanFish(live) : saved, archived: !!saved && !live };
  }

  function node(tag, css, text) {
    const n = document.createElement(tag);
    if (css) n.className = css;
    if (text !== undefined) n.textContent = text;
    return n;
  }

  function icon(id, css) {
    const n = node('img', css);
    n.src = catalog()[id]?.iconUrl || 'icons/pwa-192.png';
    n.alt = '';
    return n;
  }

  function preview(host, name, entry) {
    const hero = node('section', 'hf-profile-hero');
    const head = node('div', 'hf-profile-head');
    head.append(node('small', '', 'HỒ SƠ BỂ CÁ'), node('strong', '', name));
    hero.append(icon(entry.avatar, 'hf-profile-avatar'), head);
    const card = node('section', 'hf-profile-fish');
    if (entry.fish) {
      const f = entry.fish;
      const info = node('div');
      info.append(node('small', '', entry.archived ? 'KỶ NIỆM · CÁ KHÔNG CÒN TRONG BỂ' : '★ CÁ ĐƯỢC TRƯNG BÀY'),
        node('strong', '', f.name),
        node('span', '', `${label(f.id)} · F${f.generation} · Lv.${f.level}`));
      card.append(icon(f.id, 'hf-profile-fish-icon'), info);
    } else {
      card.append(node('span', '', 'Chưa có cá trưng bày.'));
    }
    host.replaceChildren(hero, card);
  }

  function option(select, value, title) {
    const o = node('option', '', title);
    o.value = String(value);
    select.append(o);
  }

  function open() {
    const eco = economy(), dialog = byId('hfTankProfile');
    if (!eco?.active?.() || !eco.ready?.() || !dialog || dialog.open) return;
    const online = window.HappyOnline?.tankProfileContext?.() || {};
    const visiting = !!eco.isVisiting?.();
    if (online.loading && !visiting) { eco.notice('Chờ tải xong bể Cloud rồi mở hồ sơ.'); return; }
    const name = visiting ? (online.name || 'Bạn bè') : (online.name || 'Bể của tôi');
    const current = read(eco.account().tankProfile);
    const host = byId('hfProfilePreview'), form = byId('hfProfileForm');
    const message = byId('hfProfileStatus');
    const avatar = byId('hfProfileAvatar'), favorite = byId('hfProfileFavorite');
    preview(host, name, current);
    form.hidden = visiting;
    form.onsubmit = null;
    message.textContent = visiting ? 'Hồ sơ chỉ xem.' : '';
    if (!visiting) {
      avatar.replaceChildren();
      option(avatar, 0, 'Biểu tượng mặc định');
      const ids = Object.keys(catalog()).map(Number).filter(speciesId)
        .sort((a, b) => label(a).localeCompare(label(b), 'vi'));
      for (const id of ids) option(avatar, id, label(id));
      favorite.replaceChildren();
      option(favorite, 0, 'Không trưng bày');
      const choices = available().filter(f => f.favorite);
      for (const f of choices) option(favorite, f.uid, `${cleanFish(f).name} · F${limit(f.generation, 0, 99999)}`);
      if (current.fish && !choices.some(f => f.uid === current.fish.uid)) {
        option(favorite, current.fish.uid, current.fish.name + (current.archived ? ' · Kỷ niệm' : ' · Đã ghim'));
      }
      avatar.value = String(current.avatar);
      favorite.value = String(current.fish?.uid || 0);
      const draft = () => {
        const uid = Number(favorite.value);
        const f = available().find(x => x.uid === uid && x.favorite);
        return {avatar: speciesId(Number(avatar.value)), fish: f ? cleanFish(f) : current.fish?.uid === uid ? current.fish : null};
      };
      avatar.onchange = favorite.onchange = () => preview(host, name, read(draft()));
      form.onsubmit = event => {
        event.preventDefault();
        const context = window.HappyOnline?.tankProfileContext?.();
        if (eco.isVisiting?.() || context?.loading || (context?.owner || '') !== (online.owner || '')) {
          message.textContent = 'Bể đã đổi. Đóng rồi mở lại hồ sơ.';
          return;
        }
        const account = eco._rawAccount();
        const previous = account.tankProfile;
        account.tankProfile = draft();
        if (!eco.save()) {
          if (previous === undefined) delete account.tankProfile;
          else account.tankProfile = previous;
          message.textContent = 'Chưa lưu được hồ sơ. Thử lại sau.';
          return;
        }
        preview(host, name, read(account.tankProfile));
        message.textContent = online.owner ? 'Đã lưu vào bể. Hồ sơ sẽ hiện khi bạn bè ghé bể đã đồng bộ.' : 'Đã lưu trên trình duyệt này.';
        window.HappyOnline?.refreshTankProfileHeader?.();
      };
    }
    dialog.showModal();
  }

  function close() { byId('hfTankProfile')?.close(); }
  window.TankProfile = { open, close, read, icon };
})();
