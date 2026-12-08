'use strict';
// Authentic Happy Fish MP3 BGM & SFX + spatial water ambient engine (offline embedded).
// Auto-enables on startup & unlocks seamlessly on first user gesture.
const FishAudio=(()=>{
  const mapKeys={'601051':'amb_cave','601120':'amb_falls','201014':'amb_kelp','601001':'amb_marsh'};
  const bgmKeys={'601051':'bgm_cave','601120':'bgm_falls','201014':'bgm_kelp','601001':'bgm_marsh'};
  const bossEvents=new Set(['boss_kraken','boss_angler','boss_shark','boss_judge','boss_naga','boss_witch','boss_dragon_rider','mushroom_plague','treasure_mimic','blood_moon','lightning_storm','deep_freeze','volcano_eruption','whirlpool']);
  const calmEvents=new Set(['siren_song','golden_rush','biolum_night','whale_fall']);
  const defs={
    bite:[.28,.13], kill:[.38,.32], nip:[.16,.18], dash:[.22,.35], flee:[.14,.60],
    feed:[.26,.09], meat:[.30,.11], eat:[.18,.12], graze:[.15,.22], scavenge:[.14,.24],
    bubble:[.13,.30], spawn:[.25,.16], egg:[.20,.30], hatch:[.28,.22], birth:[.32,.40],
    mutation:[.28,.50], heal:[.22,.35], poison:[.22,.40], water:[.30,.45], plant:[.22,.22],
    alert:[.26,1.20], boss:[.40,1.40], thunder:[.34,.25], freeze:[.32,.80], volcano:[.36,.80],
    chest:[.36,.40], victory:[.42,.90], ui:[.16,.07], map:[.26,.45], death:[.20,.35], splash:[.24,.28]
  };
  let ctx=null,master=null,ambBus=null,bgmBus=null,sfxBus=null,uiBus=null,limiter=null;
  let enabled=true,musicOn=true,userMuted=false,busy=false,ready=false,hidden=false,nextUpdate=0,seed=19427,preparePromise=null;
  let activeBgmKey=null;
  const buffers=new Map(),variantCounts=new Map(),loops=new Map(),bgmLoops=new Map(),voices=new Set(),last=new Map();
  const volumes={master:.72,amb:.68,music:.42,sfx:.82,ui:.62};
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const bound=(x,a,b)=>Math.min(b,Math.max(a,x));
  function smooth(param,v,t=.12){if(param&&ctx){param.cancelScheduledValues(ctx.currentTime);param.setTargetAtTime(v,ctx.currentTime,t);}}
  function applyVolumes(){
    if(!ctx)return;
    const duck=(typeof window!=='undefined'&&window.speechSynthesis?.speaking)?0.35:1;
    smooth(master.gain,enabled&&!hidden?volumes.master:0,.045);
    smooth(ambBus.gain,volumes.amb,.12);
    smooth(bgmBus.gain,enabled&&musicOn&&!hidden?volumes.music*duck:0,.20);
    smooth(sfxBus.gain,volumes.sfx,.12);
    smooth(uiBus.gain,volumes.ui,.12);
  }
  function decode(key,b64){
    const raw=atob(b64),arr=new Uint8Array(raw.length);
    for(let i=0;i<raw.length;i++)arr[i]=raw.charCodeAt(i);
    return new Promise((resolve)=>{
      try{
        ctx.decodeAudioData(arr.buffer,b=>{
          buffers.set(key,b);
          const m=/^(.+)_(\d+)$/.exec(key);
          if(m){variantCounts.set(m[1],Math.max(variantCounts.get(m[1])||0,Number(m[2])));}
          resolve();
        },()=>resolve());
      }catch{resolve();}
    });
  }
  function ensureGraph(){
    if(ctx)return;
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)throw Error('Web Audio unavailable');
    ctx=new AC();
    master=ctx.createGain();ambBus=ctx.createGain();bgmBus=ctx.createGain();sfxBus=ctx.createGain();uiBus=ctx.createGain();
    limiter=ctx.createDynamicsCompressor();
    limiter.threshold.value=-12;limiter.knee.value=12;limiter.ratio.value=4.5;limiter.attack.value=.008;limiter.release.value=.18;
    master.gain.value=0;bgmBus.gain.value=0;
    for(const bus of [ambBus,bgmBus,sfxBus,uiBus])bus.connect(limiter);
    limiter.connect(master);master.connect(ctx.destination);
    ctx.onstatechange=()=>{if(enabled&&!userMuted&&ctx.state==='running'){hidden=document.hidden;applyVolumes();nextUpdate=0;update(true);}};
  }
  let bundlePromise=null;
  function loadAudioBundle(){
    if(window.FISH_AUDIO_BUNDLE)return Promise.resolve();
    if(!bundlePromise)bundlePromise=new Promise((resolve,reject)=>{const tag=document.createElement('script');tag.src='audio_bundle.js';tag.onload=()=>resolve();tag.onerror=()=>{tag.remove();reject(Error('Không nạp được audio_bundle.js'));};document.head.appendChild(tag);}).catch(e=>{bundlePromise=null;throw e;});
    return bundlePromise;
  }
  async function prepare(){
    ensureGraph();
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    if(!ready){
      if(!preparePromise){
        preparePromise=(async()=>{
          await loadAudioBundle();
          const entries=Object.entries(window.FISH_AUDIO_BUNDLE||{});
          if(!entries.length)throw Error('Thiếu audio_bundle.js');
          const pending=entries.filter(([k])=>!buffers.has(k));
          for(let i=0;i<pending.length;i+=6){await Promise.all(pending.slice(i,i+6).map(([k,b])=>decode(k,b)));await new Promise(r=>setTimeout(r,0));}
          ready=true;
        })().finally(()=>{preparePromise=null;});
      }
      await preparePromise;
    }
    if(ctx.state==='suspended')await ctx.resume().catch(()=>{});
  }
  function setButton(message){
    const b=document.getElementById('btnSound');
    if(b){b.disabled=busy;b.textContent=message||(enabled?'🔊 Âm thanh: BẬT':'🔇 Âm thanh: TẮT');b.classList.toggle('active',enabled);b.setAttribute('aria-pressed',String(enabled));}
    const m=document.getElementById('btnMusic');
    if(m){const active=enabled&&musicOn;m.textContent=active?'🎵 Nhạc: BẬT':'🎵 Nhạc: TẮT';m.classList.toggle('active',active);m.setAttribute('aria-pressed',String(active));}
  }
  function stopVoices(){for(const v of [...voices]){try{v.src.stop();}catch{} }last.clear();}
  async function toggle(){
    if(busy)return;
    if(enabled){enabled=false;userMuted=true;applyVolumes();stopVoices();setButton();return;}
    userMuted=false;busy=true;setButton('Đang nạp âm thanh…');
    try{await prepare();enabled=true;hidden=document.hidden;applyVolumes();nextUpdate=0;update(true);play('ui');}
    catch(e){enabled=false;console.warn('FishAudio:',e);setButton('🔇 Lỗi âm thanh · thử lại');}
    finally{busy=false;setButton(enabled?undefined:'🔇 Âm thanh: TẮT · thử lại');}
  }
  function toggleMusic(){
    musicOn=!musicOn;
    if(musicOn&&!enabled){toggle();return;}
    applyVolumes();
    setButton();
    if(musicOn){nextUpdate=0;update(true);play('ui');}
  }
  function unlockFromGesture(){
    if(!enabled||userMuted)return;
    try{
      ensureGraph();
      if(ctx.state!=='running')ctx.resume().catch(()=>{});
      if(!ready)prepare().then(()=>{if(enabled&&!userMuted&&ctx?.state==='running'){applyVolumes();nextUpdate=0;update(true);}}).catch(()=>{});
      else if(ctx.state==='running'){applyVolumes();nextUpdate=0;update(true);}
    }catch{}
  }
  function autoStart(){
    setButton();
    if(!enabled||userMuted)return;
    if(typeof window==='undefined'||!(window.AudioContext||window.webkitAudioContext))return;
    // Wait for pointer/key gesture; avoids blocked autoplay and mass decode at startup.
  }
  function spatial(x,y){
    if(!Number.isFinite(x)||!Number.isFinite(y))return {pan:0,gain:1,cut:11000};
    const c=world.cam, hw=Math.max(1,world.vw/(2*c.zoom)),hh=Math.max(1,world.vh/(2*c.zoom));
    const dx=(x-c.x)/hw,dy=(y-c.y)/hh,d=Math.hypot(dx,dy);
    let gain=1/(1+.75*d*d);
    if(d>1.15)gain*=bound(1-(d-1.15)/2.0,0,1);
    let cut=11000/(1+.42*d*d);
    const env=sampleEnv(x,y);
    if(env.light<.22){cut*=.58;gain*=.84;}
    if(env.land)cut*=1.18;
    return {pan:bound(dx*.83,-.94,.94),gain,cut:bound(cut,480,14000)};
  }
  function pickBuffer(kind){
    const n=variantCounts.get(kind)||0;
    if(n>0){
      const idx=1+Math.floor(random()*n);
      const b=buffers.get(`${kind}_${idx}`)||buffers.get(`${kind}_1`);
      if(b)return b;
    }
    return buffers.get(kind)||null;
  }
  function play(kind,x,y,size=1){
    if(!enabled||hidden||!ctx||ctx.state!=='running'||!defs[kind])return false;
    const [level,gap]=defs[kind],t=ctx.currentTime,loc=spatial(x,y);
    if(loc.gain<.025||t-(last.get(kind)??-99)<gap)return false;
    const priority=['kill','alert','boss','victory','chest','thunder','freeze','volcano','hatch','birth','mutation','ui','map','water'].includes(kind);
    if(voices.size>=22){if(!priority)return false;const old=[...voices].find(v=>!v.priority);if(!old)return false;try{old.src.stop();}catch{}voices.delete(old);}
    const buf=pickBuffer(kind);if(!buf)return false;last.set(kind,t);
    const src=ctx.createBufferSource(),g=ctx.createGain(),f=ctx.createBiquadFilter(),pan=ctx.createStereoPanner?ctx.createStereoPanner():null;
    src.buffer=buf;
    const s=bound(Number(size)||1,.45,2.5);
    src.playbackRate.value=bound((.94+random()*.12)*Math.pow(s,-.18),.72,1.35);
    g.gain.value=level*loc.gain*bound(Math.sqrt(s),.70,1.40);
    f.type='lowpass';f.frequency.value=loc.cut;
    src.connect(f);f.connect(g);
    const bus=['ui','map'].includes(kind)?uiBus:sfxBus;
    if(pan){pan.pan.value=loc.pan;g.connect(pan);pan.connect(bus);}else g.connect(bus);
    const v={src,priority};voices.add(v);
    src.onended=()=>{voices.delete(v);for(const n of [src,g,f,pan])if(n)try{n.disconnect();}catch{}};
    src.start();return true;
  }
  function ensureLoop(key){
    if(loops.has(key))return loops.get(key);
    const b=buffers.get(key);if(!b)return null;
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain(),pan=ctx.createStereoPanner?ctx.createStereoPanner():null;
    src.buffer=b;src.loop=true;filter.type='lowpass';filter.frequency.value=8500;gain.gain.value=0;
    src.connect(filter);filter.connect(gain);
    if(pan){gain.connect(pan);pan.connect(ambBus);}else gain.connect(ambBus);
    src.start(0,random()*b.duration);
    const loop={src,filter,gain,pan,level:-1,cut:-1,panValue:99};
    loops.set(key,loop);return loop;
  }
  function ensureBgmTrack(key){
    if(bgmLoops.has(key))return bgmLoops.get(key);
    const b=buffers.get(key);if(!b)return null;
    const src=ctx.createBufferSource(),gain=ctx.createGain();
    src.buffer=b;src.loop=true;gain.gain.value=0;
    src.connect(gain);gain.connect(bgmBus);
    src.start(0);
    const entry={src,gain,level:0};
    bgmLoops.set(key,entry);
    return entry;
  }
  function updateBgm(){
    if(!enabled||!musicOn||hidden||!ctx||ctx.state!=='running')return;
    const ev=world.eventState?.active;
    let desired=bgmKeys[world.bgId]||bgmKeys['601051'];
    if(world.arenaDuel?.active||(ev&&bossEvents.has(ev)))desired='bgm_boss';
    else if(ev&&calmEvents.has(ev))desired='bgm_calm';
    if(!buffers.has(desired))desired='bgm_cave';
    if(buffers.has(desired))ensureBgmTrack(desired);
    if(desired!==activeBgmKey)activeBgmKey=desired;
    for(const [k,t] of bgmLoops){
      const target=k===desired?1:0;
      if(Math.abs(target-t.level)>.01){smooth(t.gain.gain,target,.85);t.level=target;}
    }
    const duck=(typeof window!=='undefined'&&window.speechSynthesis?.speaking)?0.35:1;
    smooth(bgmBus.gain,volumes.music*duck,.20);
  }
  function update(force=false){
    if(!enabled||hidden||!ctx||ctx.state!=='running')return;
    if(!force&&ctx.currentTime<nextUpdate)return;
    nextUpdate=ctx.currentTime+.20;
    const key=mapKeys[world.bgId]||mapKeys['601051'], e=sampleEnv(world.cam.x,world.cam.y), dark=e.light<.25, flow=Math.hypot(e.flowX,e.flowY), levels={};
    levels[key]=key==='amb_falls'?.22:key==='amb_cave'?.17:.19;
    levels[key]*=1+Math.min(.22,flow/260);
    levels.amb_rain=world.rainTimer>0?.22:0;
    levels.amb_bubbler=world.bubbler?.11:0;
    for(const k of Object.keys(levels))if(levels[k]>0)ensureLoop(k);
    for(const [k,l] of loops){
      const level=levels[k]||0,cut=dark?1900:world.cam.zoom>1.2?6500:8500;
      const pan=k==='amb_falls'?bound((240-world.cam.x)/(world.vw/(2*world.cam.zoom)),-.75,.75):0;
      if(Math.abs(level-l.level)>.005){smooth(l.gain.gain,level,.40);l.level=level;}
      if(Math.abs(cut-l.cut)>50){smooth(l.filter.frequency,cut,.30);l.cut=cut;}
      if(l.pan&&Math.abs(pan-l.panValue)>.02){smooth(l.pan.pan,pan,.25);l.panValue=pan;}
    }
    updateBgm();
  }
  function volume(key,value){
    if(!(key in volumes))return;
    volumes[key]=bound(Number(value)/100,0,1);
    applyVolumes();
    const label=document.getElementById('audio-'+key+'-value');
    if(label)label.textContent=Math.round(volumes[key]*100)+'%';
  }
  document.addEventListener('visibilitychange',()=>{hidden=document.hidden;applyVolumes();if(hidden)stopVoices();else if(enabled&&!userMuted){ctx?.resume().catch(()=>{});nextUpdate=0;}});
  window.addEventListener('pointerdown',unlockFromGesture,{passive:true});
  window.addEventListener('touchstart',unlockFromGesture,{passive:true});
  window.addEventListener('keydown',unlockFromGesture,{passive:true});
  if(document.readyState==='loading')window.addEventListener('DOMContentLoaded',autoStart,{once:true});
  else autoStart();
  return {toggle,toggleMusic,play,update,volume};
})();
function soundEffect(kind,x,y,size){return FishAudio.play(kind,x,y,size);}
function updateAmbient(){FishAudio.update();}
window.toggleSound=FishAudio.toggle;
window.toggleMusic=FishAudio.toggleMusic;
window.setFishAudioVolume=FishAudio.volume;
