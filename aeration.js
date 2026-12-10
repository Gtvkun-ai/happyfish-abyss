'use strict';
// One equipped device. Sprite bodies and simulation-time particles are independent.
(() => {
  const defs = [
    {id:'stone',name:'Đá sủi cơ bản',stage:'Early',cost:0,rate:1.6,bill:10,width:38,radius:115,local:9,emit:7,color:'#d9f5ff',desc:'Cột bọt nhỏ, ổn định, đủ cho bể mới.'},
    {id:'bar',name:'Thanh sủi oxy',stage:'Early',cost:950,rate:2.6,bill:16,width:100,radius:180,local:13,emit:14,color:'#c9eeff',desc:'Màn bọt rộng, nhiều cá có thể thở cùng lúc.'},
    {id:'pump',name:'Máy tuần hoàn nước',stage:'Early–Mid',cost:2200,rate:3.6,bill:22,width:66,radius:260,local:14,emit:10,color:'#b3f5f2',desc:'Dòng nước hướng trái gom cám và chất thải, tạo vùng tuần hoàn.'},
    {id:'volcano',name:'Núi lửa bọt khí',stage:'Mid',cost:4200,rate:4.5,bill:26,width:88,radius:230,local:18,emit:17,color:'#ffe0b8',desc:'Phun theo nhịp 4 giây / 8 giây; đẩy thức ăn lên cao.'},
    {id:'clam',name:'Trai Ngọc Hô Hấp',stage:'Mid–Late',cost:7200,rate:5.2,bill:0,natural:true,width:82,radius:250,local:19,emit:12,color:'#f1d9ff',desc:'Oxy sinh học ổn định, không tốn xu vận hành, miễn nhiễm kẹt máy.'},
    {id:'crystal',name:'Tinh Thể Hô Hấp',stage:'Late',cost:12000,rate:5.5,bill:0,natural:true,width:78,radius:300,local:22,emit:13,color:'#a5f9ff',desc:'Tự tăng công suất từ 5,5 đến 9,5 khi oxy giảm.'},
    {id:'tree',name:'Cây Sinh Mệnh Đại Dương',stage:'Late',cost:20000,rate:6,bill:0,natural:true,width:125,radius:380,local:24,emit:19,color:'#c1ffe1',desc:'Cộng hưởng với rong và rạn khỏe: +6 đến +11 O₂/s.'},
    {id:'heart',name:'Trái Tim Đại Dương',stage:'Endgame',cost:null,rate:6,bill:0,natural:true,width:90,radius:340,local:24,emit:15,color:'#ffe5a2',desc:'O₂ dưới 25%: hồi ngay 35 điểm O₂ toàn bể; hồi chiêu 90s.'}
  ];
  const fresh=()=>({rank:0,equipped:0,heartWins:0,nextRescue:0});
  let sandbox=fresh(), emitCarry=0, pulseUntil=-1, uiKey='';
  const images=defs.map(d=>{const im=new Image();im.src='ui/aeration/'+d.id+'.png';return im;});
  const cap=(x,a,b)=>Math.max(a,Math.min(b,x));
  const survival=()=>!!window.FishEconomy?.active?.();
  function state(){if(!survival())return sandbox;const a=FishEconomy._rawAccount();return a.aeration||(a.aeration=fresh());}
  function valid(s){return !!s&&typeof s==='object'&&!Array.isArray(s)&&Number.isInteger(s.rank)&&s.rank>=0&&s.rank<8&&Number.isInteger(s.equipped)&&s.equipped>=0&&s.equipped<=s.rank&&Number.isInteger(s.heartWins)&&s.heartWins>=0&&s.heartWins<=8&&Number.isFinite(s.nextRescue)&&s.nextRescue>=0;}
  function device(){return defs[state().equipped]||defs[0];}
  function running(){return !!world.bubbler&&(device().natural||world.disaster?.active!=='bubblerJam');}
  function bill(){return running()?device().bill:0;}
  function burst(){return world.timeSec%8<4;}
  function photo(){return window.Reef?.totals()?.photo??(world.kelps||[]).reduce((n,k)=>n+(k.hp>25?k.hp/100:0),0);}
  function production(reefPhoto=photo()){
    if(!running())return 0;const d=device();
    if(d.id==='volcano')return burst()?7:2;
    if(d.id==='crystal')return 5.5+4*cap((60-world.o2)/35,0,1);
    if(d.id==='tree')return 6+5*cap(reefPhoto/8,0,1);
    return d.rate;
  }
  function positions(){const d=device();const y=world.h-SAND_H;return (d.id==='stone'?[120/world.w,1320/world.w]:[.50]).map(nx=>({x:cap(nx*world.w,45,world.w-45),y}));}
  function outlet(p,d){const im=images[state().equipped];const height=im?.naturalWidth?d.width*im.naturalHeight/im.naturalWidth:d.width*.8;return {x:p.x+(d.id==='pump'?-d.width*.42:0),y:p.y-height*(d.id==='clam'?.46:d.id==='pump'?.55:.82)};}
  function field(x,y,p,d){const e=outlet(p,d);const center=d.id==='pump'?e.x-85:e.x;const radius=d.radius+(d.id==='bar'?25:0);const wx=cap(1-Math.abs(x-center)/radius,0,1);const wy=cap(1-Math.abs(y-e.y+180)/520,0,1);return wx*wy;}
  function sample(x,y){if(!running())return null;const d=device();let a=0;for(const p of positions())a=Math.max(a,field(x,y,p,d));if(a<=0)return null;const strength=d.id==='volcano'?(burst()?1:.3):1;return {o2:d.local*a*strength,fx:d.id==='pump'?-40*a:0,fy:d.id==='pump'?-4*a:-12*a*strength,name:d.name};}
  function refuges(y){if(!running())return [];const d=device();return positions().map(p=>{const e=outlet(p,d);return {x:e.x-(d.id==='pump'?85:0),y:cap(y,e.y-350,e.y-80)};});}
  function movePellet(p,dt){if(!running()||p.y<WATER_TOP+30)return;const d=device();for(const pos of positions()){const e=outlet(pos,d);const width=d.id==='bar'?85:d.id==='pump'?170:Math.min(90,d.radius*.4);const dx=p.x-(e.x-(d.id==='pump'?65:0));if(Math.abs(dx)>width||p.y<e.y-720)continue;const a=1-Math.abs(dx)/width;const lift=d.id==='pump'?20:d.id==='volcano'?(burst()?165:22):d.id==='bar'?110:90;p.vy-=lift*a*dt*(p.type==='meat'?.4:1);p.vx+=(d.id==='pump'?-95:Math.sin(world.timeSec*6.5+(p.phase||0))*50)*a*dt;p.vr+=(p.phase%2?4:-4)*a*dt;p.onFloor=false;}}
  function moveWaste(w,dt){if(!running()||device().id!=='pump')return;const p=positions()[0];if(Math.abs(w.x-p.x)<310&&w.y>p.y-300)w.x=cap(w.x-32*dt*(1-Math.abs(w.x-p.x)/310),36,world.w-36);}
  function tick(dt){if(!running()){emitCarry=0;return;}const d=device(),s=state();if(d.id==='heart'&&world.o2<25&&world.timeSec>=s.nextRescue){world.o2=Math.min(100,world.o2+35);s.nextRescue=world.timeSec+90;pulseUntil=world.timeSec+2;addLog('💎 Trái Tim Đại Dương hồi 35 điểm O₂!','env');addPopup(world.cam.x,WATER_TOP+85,'+35 O₂ toàn bể','#a5f3fc');soundEffect('heal');if(survival())FishEconomy.save();}
    let rate=d.emit;if(d.id==='volcano')rate*=burst()?1.6:.18;if(d.id==='crystal')rate*=.5+production()/8;if(d.id==='tree')rate*=.65+production()/15;emitCarry+=rate*dt;const count=Math.min(20,Math.floor(emitCarry));emitCarry-=count;
    const ps=positions();for(let i=0;i<count&&world.bubbles.length<1800;i++){const pos=ps[Math.floor(Math.random()*ps.length)],e=outlet(pos,d);const spread=d.id==='bar'?d.width*.78:d.id==='tree'?d.width*.72:d.id==='volcano'?22:12;world.bubbles.push({x:e.x+(Math.random()-.5)*spread,y:e.y+Math.random()*6,r:1.6+Math.random()*(d.id==='volcano'?5:3.3),vy:-70-Math.random()*70,vx:d.id==='pump'?-50:0,color:d.color});if(Math.random()<.035)soundEffect('bubble',e.x,e.y);}}
  function render(ctx){const d=device(),im=images[state().equipped];if(!im?.complete||!im.naturalWidth)return;for(const p of positions()){const h=d.width*im.naturalHeight/im.naturalWidth;ctx.save();if(running()&&d.natural){const power=d.id==='crystal'?production()/8:1;const glow=.08+.05*Math.sin(world.timeSec*3);const gr=ctx.createRadialGradient(p.x,p.y-h*.55,1,p.x,p.y-h*.55,d.width*.9);gr.addColorStop(0,`rgba(94,234,255,${glow*power})`);gr.addColorStop(1,'rgba(94,234,255,0)');ctx.fillStyle=gr;ctx.fillRect(p.x-d.width,p.y-h-d.width,d.width*2,h+d.width);}ctx.drawImage(im,p.x-d.width/2,p.y-h,d.width,h);if(running()&&world.timeSec<pulseUntil){const age=2-(pulseUntil-world.timeSec);ctx.strokeStyle=`rgba(157,245,255,${.6*(1-age/2)})`;ctx.lineWidth=3;ctx.beginPath();ctx.arc(p.x,p.y-h/2,30+age*260,0,Math.PI*2);ctx.stroke();}ctx.restore();}}
  function select(i){if(!Number.isInteger(i)||i<0||i>=defs.length)return false;const s=state(),d=defs[i];if(survival()){
      if(!FishEconomy.ready())return false;if(i>s.rank){if(i!==s.rank+1||i===7)return false;if(!FishEconomy.spend(d.cost,d.name))return false;s.rank=i;addLog('🫧 Đã mở khóa <b>'+d.name+'</b>','birth');}
    }else{s.rank=Math.max(s.rank,i);}
    s.equipped=i;world.bubbler=true;emitCarry=0;pulseUntil=-1;soundEffect('ui');refresh(true);if(survival()){FishEconomy.refresh();FishEconomy.save();}return true;}
  function bossReward(a){const s=a.aeration||(a.aeration=fresh());if(s.rank!==6)return false;s.heartWins=Math.min(8,s.heartWins+1);if(s.heartWins<8&&Math.random()>=.12)return false;s.rank=7;addLog('💎 Boss rơi <b>Trái Tim Đại Dương</b>! Trang bị tại Nâng cấp.','birth');FishEconomy.notice('Nhận Trái Tim Đại Dương!');return true;}
  function rateText(d){return d.id==='crystal'?'5,5–9,5':d.id==='tree'?'6–11':String(d.rate).replace('.',',');}
  function markup(){const s=state(),isSurv=survival(),cash=isSurv?FishEconomy._rawAccount().cash:Infinity,d=device(),n=production();return `<div class="air-heading"><b>🫧 Hệ thống hô hấp · ${isSurv?s.rank+1:8}/8</b><small>${d.name} · +${n.toFixed(1)} O₂/s · ${bill()} xu/30s${!running()?' · Tạm ngừng':''}</small></div><div class="air-note">Trang bị một loại. Mua theo thứ tự, đổi thiết bị đã sở hữu miễn phí. O₂ nền +0,55/s không tính trong công suất dưới đây.</div>`+defs.map((v,i)=>{const owned=!isSurv||i<=s.rank,on=i===s.equipped,next=i===s.rank+1&&i!==7,can=!on&&(owned||next&&cash>=v.cost);const action=on?'Đang dùng':owned?'Trang bị':i===7?(s.rank===6?`Raid ${s.heartWins}/8`:'Boss hiếm'):next?`${v.cost.toLocaleString('vi-VN')} xu`:'Chưa mở';return `<div class="air-row ${on?'air-equipped':''}"><img src="ui/aeration/${v.id}.png" alt=""><div class="air-info"><b>${String(i+1).padStart(2,'0')}. ${v.name}</b><small>${v.stage} · ${v.cost===null?"Loot Boss":v.cost===0?"Miễn phí":v.cost.toLocaleString("vi-VN")+" xu"} · +${rateText(v)} O₂/s · ${v.bill?v.bill+' xu/30s':'Miễn vận hành'}</small><small>${v.desc}${i===7?' Sau cấp 7: 12% mỗi Raid thắng, đảm bảo lần 8.':''}</small></div><button class="hf-btn ${on?'hf-btn-green':'hf-btn-blue'} hf-btn-sm" onclick="Aeration.select(${i})" ${can?'':'disabled'}>${action}</button></div>`;}).join('');}
  function refresh(force=false){const el=document.getElementById('aerationUpgrades'),alt=document.getElementById('aerationStandalone');if(!document.getElementById('ecoPanel')?.open&&!document.getElementById('aerationPanel')?.open&&!force)return;const s=state(),key=[s.rank,s.equipped,s.heartWins,running(),Math.round(production()*10),survival()?FishEconomy._rawAccount().cash:0].join('|');if(!force&&key===uiKey)return;uiKey=key;const html=markup();if(el)el.innerHTML=html;if(alt)alt.innerHTML=html;}
  function open(){const panel=document.getElementById('aerationPanel');if(panel&&!panel.open)panel.showModal();refresh(true);}
  function reset(){sandbox=fresh();emitCarry=0;pulseUntil=-1;uiKey='';}
  window.Aeration={defs,valid,device,running,production,bill,positions,sample,refuges,movePellet,moveWaste,tick,render,select,bossReward,refresh,open,reset};
})();
