'use strict';
// Original sound assets are embedded PCM WAVs, decoded directly from the classic script.
// No fetch, media URL, network, or external dependency. Auto-enables on startup & unlocks on first gesture.
const FishAudio=(()=>{
  const mapKeys={'601051':'amb_cave','601120':'amb_falls','201014':'amb_kelp','601001':'amb_marsh'};
  const defs={bite:[.27,.14],kill:[.37,.35],nip:[.13,.19],dash:[.18,.40],flee:[.10,.65],feed:[.24,.10],meat:[.27,.12],eat:[.11,.15],graze:[.13,.22],scavenge:[.10,.25],bubble:[.09,.35],spawn:[.20,.17],egg:[.16,.35],hatch:[.23,.24],mutation:[.18,.6],heal:[.13,.40],poison:[.17,.45],water:[.28,.5],plant:[.17,.25],alert:[.22,1.5],ui:[.11,.08],map:[.20,.5],death:[.13,.4],splash:[.19,.35]};
  let ctx=null,master=null,ambBus=null,sfxBus=null,uiBus=null,limiter=null,enabled=true,userMuted=false,busy=false,ready=false,hidden=false,nextUpdate=0,seed=19427,preparePromise=null;
  const buffers=new Map(),loops=new Map(),voices=new Set(),last=new Map();
  const volumes={master:.68,amb:.70,sfx:.80,ui:.60};
  const random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  const bound=(x,a,b)=>Math.min(b,Math.max(a,x));
  function smooth(param,v,t=.12){if(param&&ctx){param.cancelScheduledValues(ctx.currentTime);param.setTargetAtTime(v,ctx.currentTime,t);}}
  function applyVolumes(){if(!ctx)return;smooth(master.gain,enabled&&!hidden?volumes.master:0,.045);smooth(ambBus.gain,volumes.amb);smooth(sfxBus.gain,volumes.sfx);smooth(uiBus.gain,volumes.ui);}
  function decode(key,b64){const raw=atob(b64),arr=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)arr[i]=raw.charCodeAt(i);return new Promise((resolve,reject)=>ctx.decodeAudioData(arr.buffer,b=>{buffers.set(key,b);resolve();},reject));}
  function ensureGraph(){
    if(ctx)return;
    const AC=window.AudioContext||window.webkitAudioContext;
    if(!AC)throw Error('Web Audio unavailable');
    ctx=new AC();
    master=ctx.createGain();ambBus=ctx.createGain();sfxBus=ctx.createGain();uiBus=ctx.createGain();
    limiter=ctx.createDynamicsCompressor();
    limiter.threshold.value=-13;limiter.knee.value=13;limiter.ratio.value=5;limiter.attack.value=.008;limiter.release.value=.18;
    master.gain.value=0;
    for(const bus of [ambBus,sfxBus,uiBus])bus.connect(limiter);
    limiter.connect(master);master.connect(ctx.destination);
    ctx.onstatechange=()=>{if(enabled&&!userMuted&&ctx.state==='running'){hidden=document.hidden;applyVolumes();nextUpdate=0;update(true);}};
  }
  async function prepare(){
    ensureGraph();
    if(ctx.state==='suspended')ctx.resume().catch(()=>{});
    if(!ready){
      if(!preparePromise){
        preparePromise=(async()=>{
          const entries=Object.entries(window.FISH_AUDIO_BUNDLE||{});
          if(!entries.length)throw Error('Thiếu audio_bundle.js');
          await Promise.all(entries.filter(([k])=>!buffers.has(k)).map(([k,b])=>decode(k,b)));
          ready=true;
        })().finally(()=>{preparePromise=null;});
      }
      await preparePromise;
    }
    if(ctx.state==='suspended')await ctx.resume().catch(()=>{});
  }
  function setButton(message){const b=document.getElementById('btnSound');if(!b)return;b.disabled=busy;b.textContent=message||(enabled?'🔊 Âm thanh: BẬT':'🔇 Âm thanh: TẮT');b.classList.toggle('active',enabled);b.setAttribute('aria-pressed',String(enabled));}
  function stopVoices(){for(const v of [...voices]){try{v.src.stop();}catch{} }last.clear();}
  async function toggle(){
    if(busy)return;
    if(enabled){enabled=false;userMuted=true;applyVolumes();stopVoices();setButton();return;}
    userMuted=false;busy=true;setButton('Đang nạp âm thanh…');
    try{await prepare();enabled=true;hidden=document.hidden;applyVolumes();nextUpdate=0;update(true);play('ui');}
    catch(e){enabled=false;console.warn('FishAudio:',e);setButton('🔇 Lỗi âm thanh · thử lại');}
    finally{busy=false;setButton(enabled?undefined:'🔇 Âm thanh: TẮT · thử lại');}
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
    prepare().then(()=>{
      if(enabled&&!userMuted&&ctx?.state==='running'){hidden=document.hidden;applyVolumes();nextUpdate=0;update(true);}
    }).catch(()=>{});
  }
  function spatial(x,y){if(!Number.isFinite(x)||!Number.isFinite(y))return {pan:0,gain:1,cut:9500};const c=world.cam, hw=Math.max(1,world.vw/(2*c.zoom)),hh=Math.max(1,world.vh/(2*c.zoom));const dx=(x-c.x)/hw,dy=(y-c.y)/hh,d=Math.hypot(dx,dy);let gain=1/(1+.85*d*d);if(d>1.1)gain*=bound(1-(d-1.1)/1.9,0,1);let cut=9500/(1+.5*d*d);const env=sampleEnv(x,y);if(env.light<.22){cut*=.52;gain*=.82;}if(env.land)cut*=1.2;return {pan:bound(dx*.83,-.94,.94),gain,cut:bound(cut,420,11000)};}
  function play(kind,x,y,size=1){if(!enabled||hidden||!ctx||ctx.state!=='running'||!defs[kind])return false;
    const [level,gap]=defs[kind],t=ctx.currentTime,loc=spatial(x,y);if(loc.gain<.025||t-(last.get(kind)??-99)<gap)return false;
    const priority=['kill','alert','hatch','ui','map','water'].includes(kind);if(voices.size>=18){if(!priority)return false;const old=[...voices].find(v=>!v.priority);if(!old)return false;try{old.src.stop();}catch{}voices.delete(old);}
    const buf=buffers.get(`${kind}_${1+Math.floor(random()*3)}`);if(!buf)return false;last.set(kind,t);
    const src=ctx.createBufferSource(),g=ctx.createGain(),f=ctx.createBiquadFilter(),pan=ctx.createStereoPanner?ctx.createStereoPanner():null;src.buffer=buf;
    const s=bound(Number(size)||1,.4,2.8);src.playbackRate.value=bound((.92+random()*.16)*Math.pow(s,-.26),.65,1.45);g.gain.value=level*loc.gain*bound(Math.sqrt(s),.65,1.45);f.type='lowpass';f.frequency.value=loc.cut;src.connect(f);f.connect(g);const bus=['ui','map'].includes(kind)?uiBus:sfxBus;if(pan){pan.pan.value=loc.pan;g.connect(pan);pan.connect(bus);}else g.connect(bus);
    const v={src,priority};voices.add(v);src.onended=()=>{voices.delete(v);for(const n of [src,g,f,pan])if(n)try{n.disconnect();}catch{}};src.start();return true;
  }
  function ensureLoop(key){if(loops.has(key))return loops.get(key);const b=buffers.get(key);if(!b)return null;const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain(),pan=ctx.createStereoPanner?ctx.createStereoPanner():null;src.buffer=b;src.loop=true;filter.type='lowpass';filter.frequency.value=9500;gain.gain.value=0;src.connect(filter);filter.connect(gain);if(pan){gain.connect(pan);pan.connect(ambBus);}else gain.connect(ambBus);src.start(0,random()*b.duration);const loop={src,filter,gain,pan,level:-1,cut:-1,panValue:99};loops.set(key,loop);return loop;}
  function update(force=false){if(!enabled||hidden||!ctx||ctx.state!=='running')return;if(!force&&ctx.currentTime<nextUpdate)return;nextUpdate=ctx.currentTime+.20;
    const key=mapKeys[world.bgId]||mapKeys['601051'], e=sampleEnv(world.cam.x,world.cam.y), dark=e.light<.25, flow=Math.hypot(e.flowX,e.flowY), levels={};levels[key]=key==='amb_falls'?.32:key==='amb_cave'?.24:.27;levels[key]*=1+Math.min(.25,flow/260);levels.amb_rain=world.rainTimer>0?.24:0;levels.amb_bubbler=world.bubbler?.13:0;
    for(const k of Object.keys(levels))if(levels[k]>0)ensureLoop(k);
    for(const [k,l] of loops){const level=levels[k]||0,cut=dark?1900:world.cam.zoom>1.2?6500:8500;const pan=k==='amb_falls'?bound((240-world.cam.x)/(world.vw/(2*world.cam.zoom)),-.75,.75):0;if(Math.abs(level-l.level)>.005){smooth(l.gain.gain,level,.40);l.level=level;}if(Math.abs(cut-l.cut)>50){smooth(l.filter.frequency,cut,.30);l.cut=cut;}if(l.pan&&Math.abs(pan-l.panValue)>.02){smooth(l.pan.pan,pan,.25);l.panValue=pan;}}
  }
  function volume(key,value){if(!(key in volumes))return;volumes[key]=bound(Number(value)/100,0,1);applyVolumes();const label=document.getElementById('audio-'+key+'-value');if(label)label.textContent=Math.round(volumes[key]*100)+'%';}
  document.addEventListener('visibilitychange',()=>{hidden=document.hidden;applyVolumes();if(hidden)stopVoices();else if(enabled&&!userMuted){ctx?.resume().catch(()=>{});nextUpdate=0;}});
  window.addEventListener('pointerdown',unlockFromGesture,{passive:true});
  window.addEventListener('touchstart',unlockFromGesture,{passive:true});
  window.addEventListener('keydown',unlockFromGesture,{passive:true});
  if(document.readyState==='loading')window.addEventListener('DOMContentLoaded',autoStart,{once:true});
  else autoStart();
  return {toggle,play,update,volume};
})();
function soundEffect(kind,x,y,size){return FishAudio.play(kind,x,y,size);}
function updateAmbient(){FishAudio.update();}
window.toggleSound=FishAudio.toggle;
window.setFishAudioVolume=FishAudio.volume;
