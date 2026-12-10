'use strict';
// Wide & deep 16:9 map definitions (2600 x 1460 logical world). Positions are normalized [0..1].
// Cave arches are foreground portals (roof is depth, not a 2D solid wall).
const WORLD_W = 2600;
const WORLD_H = 1460;

const MAPS = {
 '601051': {
   name: 'Hang sâu cổ đại',
   // 3 caves well-spaced on the seabed (middle = small-fish crevice)
   caves: [[.16, 310], [.50, 215], [.84, 330]],
   // Grounded reef rock steps + cliffside wall overhangs (no floating mid-air slabs!)
   ledges: [[.05, .44, 240], [.95, .46, 250], [.33, .97, 250], [.67, .97, 240]],
   // Kelp clusters planted cleanly in open sand gaps between caves & reef rocks
   kelps: [.05, .26, .41, .59, .74, .95],
   bank: .11, bankSide: 'left',
   zones: [
     ['Tầng mặt nắng', .26, .16, .28, .20, 2, 8, 1.0, 8, 0],
     ['Rạn san hô giữa', .54, .46, .28, .24, 0, 4, .75, 16, 0],
     ['Hang lạnh trái', .16, .84, .16, .24, -3, -4, .26, 0, 0],
     ['Vực sâu cổ đại', .84, .82, .20, .28, -4, -6, .20, 0, 0],
   ]
 },
 '601120': {
   name: 'Bờ suối thác',
   caves: [[.36, 270], [.64, 210], [.88, 280]],
   ledges: [[.05, .36, 270], [.07, .68, 230], [.22, .97, 240], [.50, .97, 220]],
   kelps: [.14, .29, .44, .56, .74, .96],
   bank: .16, bankSide: 'right',
   zones: [
     ['Thác đổ mạnh', .12, .26, .16, .34, -2, 28, .96, 72, 34],
     ['Dòng chảy tầng trung', .46, .48, .32, .24, 0, 14, .88, 46, 0],
     ['Vũng sâu êm', .76, .82, .20, .26, -2, 4, .42, 0, 0],
   ]
 },
 '201014': {
   name: 'Rừng rong xanh',
   caves: [[.16, 280], [.50, 210], [.84, 275]],
   ledges: [[.05, .48, 220], [.95, .48, 220], [.33, .97, 230], [.67, .97, 230]],
   kelps: [.05, .25, .41, .44, .56, .59, .75, .95],
   bank: .10, bankSide: 'left',
   zones: [
     ['Tán rong sáng', .50, .18, .38, .22, 1, 10, 1.0, 10, 0],
     ['Rừng rong trái', .24, .74, .22, .34, -1, 14, .58, 0, 0],
     ['Rừng rong phải', .76, .74, .22, .34, -1, 14, .58, 0, 0],
   ]
 },
 '601001': {
   name: 'Vũng đầm lợ',
   caves: [[.20, 280], [.52, 210], [.82, 275]],
   ledges: [[.05, .52, 220], [.95, .48, 230], [.36, .97, 240], [.67, .97, 230]],
   kelps: [.08, .29, .44, .60, .74, .93],
   bank: .15, bankSide: 'left',
   zones: [
     ['Bờ đá cạn ấm', .14, .18, .18, .20, 2, 5, .96, 0, 0],
     ['Tầng giữa đầm lợ', .54, .48, .34, .24, 2, -4, .70, 0, 0],
     ['Đáy đầm lợ tù', .56, .84, .38, .26, 3, -12, .45, 0, 0],
   ]
 }
};

const TERRAIN_IMAGES = {};
for (const key of ['bank']) {
  const img = new Image();
  img.src = 'terrain/' + key + '.png';
  TERRAIN_IMAGES[key] = img;
}

function mapScale() { return 1.24; }
function fishRadius(f) { return clamp(fishSize(f) * .27, 8, 48); }
function addSolid(x, y, w, h, label, maxRadius = null) { world.colliders.push({ x, y, w, h, label, maxRadius }); }

function buildEnvironmentGeometry() {
  const m = MAPS[world.bgId] || MAPS['601051'], same = world.terrainMap === world.bgId;
  const hadTerrain = !!world.terrainMap;
  const previous = new Map(same ? world.kelps.map(k => [k.key, k]) : []), owners = same ? world.caves.map(c => c.ownerUid) : [];
  const w = world.w, h = world.h, floor = h - SAND_H - 18, s = mapScale(), waterH = floor - WATER_TOP;
  world.terrainMap = world.bgId;
  if(window.LivingTerrain)for(const c of world.caves)if(c.site)c.site.ownerUid=c.ownerUid;
  world.terrain = [];
  world.colliders = [];
  world.caves = [];
  world.zones = [];

  function sprite(type, x, y, width, height, front = true) {
    const o = { type, x, y, w: width, h: height, front };
    world.terrain.push(o);
    return o;
  }

  if(!window.LivingTerrain) m.caves.forEach(([nx, width], i) => {
    const x = w * nx, cw = width * s, ch = cw * .49, y = h - 4 - ch;
    const isSmallCrevice = (i === 1);
    const limit = isSmallCrevice ? 22 * s : Infinity;
    sprite('cave', x - cw / 2, y, cw, ch, true);
    const cy = y + ch * .70, r = cw * .20;
    addSolid(x - cw * .37, y + ch * .57, cw * .15, ch * .38, 'Trụ đá');
    addSolid(x + cw * .22, y + ch * .57, cw * .15, ch * .38, 'Trụ đá');
    if (isSmallCrevice) addSolid(x - cw * .20, cy - ch * .18, cw * .40, ch * .47, 'Khe chỉ cá nhỏ', limit);
    world.caves.push({ x, y: cy, r, maxRadius: limit, label: isSmallCrevice ? 'Khe nhỏ' : (i === 0 ? 'Hang lớn' : 'Hang sâu'), ownerUid: owners[i] ?? null });
  });

  // Legacy preset ledges removed; seabed rocks & caves are managed exclusively by LivingTerrain.

  // Emergent shoreline bank sitting right at WATER_TOP
  const bw = (195 + (m.bank || .10) * 360) * s, bh = bw * .44;
  const bx = m.bankSide === 'right' ? (w - bw) : 0;
  const by = WATER_TOP - bh * .59;
  sprite('bank', bx, by, bw, bh, false);
  addSolid(bx + bw * (m.bankSide==='right'?.13:.05), WATER_TOP, bw * .82, bh * .37, 'Bờ cạn');
  world.dryRocks = [{ x: bx + bw * (m.bankSide==='right'?.66:.34), y: by + bh * .32, w: bw, h: bh, waterX: m.bankSide==='right'?bx:bw, side:m.bankSide==='right'?-1:1 }];

  window.LivingTerrain?.build(m,hadTerrain);
  if(window.Reef){if(hadTerrain)Reef.move();else Reef.starter(m);} else {
  world.kelps = m.kelps.map((nx, i) => {
    const key = 'map-' + i, old = previous.get(key);
    return {
      key, nx, x: w * nx, y: h - 2, blades: 4,
      height: (world.bgId === '201014' ? 300 : 210) * s + (i % 3) * 42 * s,
      width: (world.bgId === '201014' ? 160 : 122) * s,
      hp: old?.hp ?? 100, phase: i * 1.7
    };
  });
  for (const k of previous.values()) if (k.key?.startsWith('extra-')) { k.x = k.nx * w; k.y = h - 2; world.kelps.push(k); }
  }
  window.LivingSeasons?.refresh(true);
  for (const [name, nx, ny, rx, ry, temp, o2, light, flowX, flowY] of m.zones) {
    world.zones.push({ name, x: nx * w, y: WATER_TOP + ny * waterH, rx: rx * w, ry: ry * waterH, temp, o2, light, flowX, flowY });
  }
}

function sampleEnv(x, y) {
  const day = Math.max(0, Math.sin((world.dayFloat - .25) * Math.PI * 2));
  let t = world.temp, o = world.o2, light = .30 + .70 * day, fx = 0, fy = 0, zone = 'Nước mở', best = 0;
  for (const z of world.zones) {
    const d = Math.hypot((x - z.x) / z.rx, (y - z.y) / z.ry);
    if (d >= 1) continue;
    const a = 1 - d;
    t += z.temp * a; o += z.o2 * a; light *= 1 - (1 - z.light) * a; fx += z.flowX * a; fy += z.flowY * a;
    if (a > best) { best = a; zone = z.name; }
  }
  const micro=window.LivingSeasons?.sample(x,y);
  let nh3=world.nh3+(window.EcoDynamics?.localPollution(x,y)||0);
  if(micro){t+=micro.temp;o+=micro.o2;light*=1+micro.light;fx+=micro.flowX;nh3+=micro.nh3;if(micro.weight>.35&&micro.weight>best)zone=micro.zone;}
  for (const c of world.caves) {
    const d = Math.hypot(x - c.x, y - c.y) / Math.max(1, c.r);
    if (d < 1) { const a = 1 - d; t -= 1.6 * a; o -= 3 * a; light *= 1 - .85 * a; fx *= 1 - a; fy *= 1 - a; zone = c.label; }
  }
  for(const k of world.kelps||[])if(k.surface&&k.hp>0&&Math.abs(x-k.x)<k.width*.55&&y>=WATER_TOP&&y<WATER_TOP+k.height*2){const a=(1-Math.abs(x-k.x)/(k.width*.55))*(1-(y-WATER_TOP)/(k.height*2))*k.hp/100;light*=1-a*(k.reefType==='sargassum'?.40:.22);t-=a*(k.reefType==='sargassum'?2.6:1.8);}
  const glow=window.Reef?.glowAt?.(x,y)||0;if(glow>0)light=Math.max(light,.14+.56*glow);
  const air=window.Aeration?.sample(x,y);if(air){o+=air.o2;fx+=air.fx;fy+=air.fy;if(air.o2>5&&best<.5)zone=air.name;}
  const sky=window.Tides?.weather();if(sky){light*=sky.light;fx*=sky.flow;fy*=sky.flow;}
  const season=window.LivingSeasons?.factors();if(season){light*=season.light;fx*=season.flow;fy*=season.flow;}
  const land = world.dryRocks.some(r => Math.abs(x - r.x) < r.w * .42 && Math.abs(y - (r.y - 6)) < 16);
  if (land) { o = 100; zone = 'Bờ trên cạn'; fx = fy = 0; }
  return { temp: clamp(t, 0, 45), o2: clamp(o, 0, 100), nh3:clamp(nh3,0,100), food:micro?.food??1, light: clamp(light, .04, 1), flowX: fx, flowY: fy, zone, land };
}

function blocked(x, y, r = 0) {
  for (const c of world.colliders) {
    if (c.maxRadius !== null && r <= c.maxRadius) continue;
    if (x >= c.x - r && x <= c.x + c.w + r && y >= c.y - r && y <= c.y + c.h + r) return true;
  }
  return false;
}

function lineClear(ax, ay, bx, by, r = 0, ignoreLivingId = null) {
  for (const c of world.colliders) {
    if (ignoreLivingId && c.livingId === ignoreLivingId) continue;
    if (c.maxRadius !== null && r <= c.maxRadius) continue;
    const x1 = c.x - r, x2 = c.x + c.w + r, y1 = c.y - r, y2 = c.y + c.h + r;
    if (Math.max(ax, bx) < x1 || Math.min(ax, bx) > x2 || Math.max(ay, by) < y1 || Math.min(ay, by) > y2) continue;
    let lo = 0, hi = 1; const dx = bx - ax, dy = by - ay;
    if (Math.abs(dx) < 1e-8) { if (ax < x1 || ax > x2) continue; } else { const a = (x1 - ax) / dx, b = (x2 - ax) / dx; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); }
    if (Math.abs(dy) < 1e-8) { if (ay < y1 || ay > y2) continue; } else { const a = (y1 - ay) / dy, b = (y2 - ay) / dy; lo = Math.max(lo, Math.min(a, b)); hi = Math.min(hi, Math.max(a, b)); }
    if (lo <= hi) return false;
  }
  return true;
}

function fishCaveColliderId(f) {
  if (!f || !(f.hiddenInCave || f.intent === 'ambush' || (f.ambushStrikeUntil || 0) > world.timeSec)) return null;
  const c = (f.homeCaveIdx >= 0 && world.caves[f.homeCaveIdx]) || world.caves.find(cv => Math.hypot(f.x - cv.x, f.y - cv.y) < Math.max(58, (cv.r || 42) * 1.55));
  if (!c?.site?.id) return null;
  return Math.hypot(f.x - c.x, f.y - c.y) < Math.max(68, (c.r || 42) * 1.75) ? c.site.id : null;
}

function canStrike(f, o) {
  const ignoreId = fishCaveColliderId(f);
  return lineClear(f.x, f.y, o.x, o.y, 0, ignoreId) && !world.colliders.some(c => (!ignoreId || c.livingId !== ignoreId) && c.maxRadius !== null && fishRadius(f) > c.maxRadius && o.x >= c.x && o.x <= c.x + c.w && o.y >= c.y && o.y <= c.y + c.h);
}

function clampPoint(x, y, r) { return { x: clamp(x, r + 8, world.w - r - 8), y: clamp(y, WATER_TOP + 24, world.h - SAND_H - 18) }; }
function nearestFree(x, y, r) {
  const p = clampPoint(x, y, r);
  if (!blocked(p.x, p.y, r)) return p;
  for (let d = 14; d < 420; d += 14) {
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI / 8, q = clampPoint(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, r);
      if (!blocked(q.x, q.y, r)) return q;
    }
  }
  return p;
}
function relocateFish(f) {
  if (f.onDryRock) { const rock = world.dryRocks[0]; f.x = rock.x; f.y = rock.y - 6; return; }
  const p = nearestFree(f.x, f.y, fishRadius(f));
  f.x = p.x; f.y = p.y; f.nav = null;
}

function routeFish(f, x, y) {
  const r = fishRadius(f);
  if (f.nav && world.timeSec < f.nav.until && Math.hypot(f.nav.goal.x - x, f.nav.goal.y - y) < 76) {
    if (Math.hypot(f.x - f.nav.x, f.y - f.nav.y) > 16 && lineClear(f.x, f.y, f.nav.x, f.nav.y, r)) return f.nav;
  }
  const goal = nearestFree(x, y, r);
  if (lineClear(f.x, f.y, goal.x, goal.y, r)) { f.nav = null; return goal; }
  const nodes = [{ x: f.x, y: f.y }, goal];
  for (const c of world.colliders) {
    if (c.maxRadius !== null && r <= c.maxRadius) continue;
    // Cull colliders outside both X and Y segment bounding boxes for fast routing on 2600x1460 maps
    const pad = 260;
    if (c.x + c.w < Math.min(f.x, goal.x) - pad || c.x > Math.max(f.x, goal.x) + pad) continue;
    if (c.y + c.h < Math.min(f.y, goal.y) - pad || c.y > Math.max(f.y, goal.y) + pad) continue;
    for (const dx of [-1, 1]) for (const dy of [-1, 1]) {
      const q = clampPoint(dx < 0 ? c.x - r - 8 : c.x + c.w + r + 8, dy < 0 ? c.y - r - 8 : c.y + c.h + r + 8, r);
      if (!blocked(q.x, q.y, r)) nodes.push(q);
    }
  }
  const n = nodes.length, costs = Array(n).fill(Infinity), first = Array(n).fill(-1), done = new Set();
  costs[0] = 0;
  for (let iter = 0; iter < n; iter++) {
    let j = -1;
    for (let i = 0; i < n; i++) if (!done.has(i) && (j < 0 || costs[i] < costs[j])) j = i;
    if (j < 0 || !Number.isFinite(costs[j]) || j === 1) break;
    done.add(j);
    for (let i = 1; i < n; i++) {
      if (done.has(i) || i === j) continue;
      const d = Math.hypot(nodes[j].x - nodes[i].x, nodes[j].y - nodes[i].y);
      if (costs[j] + d >= costs[i] || !lineClear(nodes[j].x, nodes[j].y, nodes[i].x, nodes[i].y, r)) continue;
      costs[i] = costs[j] + d;
      first[i] = j === 0 ? i : first[j];
    }
  }
  let p = first[1] >= 0 ? nodes[first[1]] : null;
  if (!p) {
    const choices = nodes.slice(2).filter(q => lineClear(f.x, f.y, q.x, q.y, r));
    p = choices.sort((a, b) => dist(a.x, a.y, goal.x, goal.y) - dist(b.x, b.y, goal.x, goal.y))[0] || goal;
  }
  return f.nav = { ...p, goal, until: world.timeSec + .55 };
}

function moveFishTerrain(f, dx, dy) {
  const r = fishRadius(f);
  if (blocked(f.x, f.y, r)) relocateFish(f);
  const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 6));
  for (let i = 0; i < n; i++) {
    const x = f.x + dx / n, y = f.y + dy / n;
    if (!blocked(x, y, r)) { f.x = x; f.y = y; continue; }
    if (!blocked(x, f.y, r)) f.x = x; else f.vx *= .15;
    if (!blocked(f.x, y, r)) f.y = y; else f.vy *= .15;
  }
}
