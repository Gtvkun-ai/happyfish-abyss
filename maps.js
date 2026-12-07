'use strict';
// Map definitions: positions are normalized; geometry is in logical canvas pixels.
// Cave arches are foreground portals (roof is depth, not a 2D solid wall).
const MAPS = {
 '601051':{name:'Hang sâu',caves:[[.22,245],[.77,165]],ledges:[[.48,.97,180],[.98,.60,135]],kelps:[.08,.38,.60,.92],bank:.08, zones:[['Hang lạnh',.22,.78,.25,.30,-3,-5,.26,0,0],['Vực tối',.80,.75,.27,.38,-2,-7,.35,0,0]]},
 '601120':{name:'Bờ suối thác',caves:[[.75,225],[.40,165]],ledges:[[.10,.53,220],[.55,.96,165]],kelps:[.22,.60,.90],bank:.15,zones:[['Dòng thác',.16,.37,.25,.55,-1,23,.95,65,30],['Dòng chảy ra',.49,.54,.41,.26,0,12,1,40,0],['Vũng trú',.79,.80,.20,.26,-1,2,.55,0,0]]},
 '201014':{name:'Rừng rong',caves:[[.14,220],[.83,160]],ledges:[[.50,.97,140]],kelps:[.07,.23,.36,.49,.62,.76,.92],bank:.08,zones:[['Rừng rong mát',.51,.76,.55,.42,-1,9,.65,0,0],['Mặt nước sáng',.50,.18,.65,.25,1,3,1,0,0]]},
 '601001':{name:'Vũng đầm lợ',caves:[[.26,220],[.72,160]],ledges:[[.98,.76,190],[.48,.97,145]],kelps:[.10,.40,.64,.90],bank:.14,zones:[['Bờ cạn',.14,.20,.24,.26,2,4,.95,0,0],['Đầm tù',.56,.75,.52,.36,2,-13,.64,0,0]]}
};
const TERRAIN_IMAGES={};
for(const key of ['cave','ledge','kelp','bank']){const img=new Image();img.src='terrain/'+key+'.png';TERRAIN_IMAGES[key]=img;}
function mapScale(){return clamp(Math.min(world.w/1000,(world.h-WATER_TOP)/500),.65,1.20);}
function fishRadius(f){return clamp(fishSize(f)*.27,8,53);}
function addSolid(x,y,w,h,label,maxRadius=null){world.colliders.push({x,y,w,h,label,maxRadius});}
function buildEnvironmentGeometry(){
 const m=MAPS[world.bgId]||MAPS['601051'], same=world.terrainMap===world.bgId;
 const previous=new Map(same?world.kelps.map(k=>[k.key,k]):[]), owners=same?world.caves.map(c=>c.ownerUid):[];
 const w=world.w,h=world.h,floor=h-SAND_H-18,s=mapScale(), waterH=floor-WATER_TOP;
 world.terrainMap=world.bgId;world.terrain=[];world.colliders=[];world.caves=[];world.zones=[];
 function sprite(type,x,y,width,height,front=true){const o={type,x,y,w:width,h:height,front};world.terrain.push(o);return o;}
 m.caves.forEach(([nx,width],i)=>{
   const x=w*nx,cw=width*s,ch=cw*.49,y=floor-5-ch,limit=i===1?24*s:Infinity;
   sprite('cave',x-cw/2,y,cw,ch,true);
   const cy=y+ch*.70, r=cw*.18;
   // Only the two rock piers are solid in the swim plane; the arch roof is foreground.
   addSolid(x-cw*.37,y+ch*.57,cw*.15,ch*.38,'Trụ đá');
   addSolid(x+cw*.22,y+ch*.57,cw*.15,ch*.38,'Trụ đá');
   // A size-filtered throat prevents large fish from entering the shallow recess.
   if(i===1)addSolid(x-cw*.20,cy-ch*.18,cw*.40,ch*.47,'Khe chỉ cá nhỏ',limit);
   world.caves.push({x,y:cy,r,maxRadius:limit,label:i?'Khe nhỏ':'Hang lớn',ownerUid:owners[i]??null});
 });
 m.ledges.forEach(([nx,ny,width])=>{
   const lw=width*s,lh=lw*.36,x=clamp(w*nx-lw/2,0,w-lw),y=clamp(WATER_TOP+waterH*ny-lh*.5,WATER_TOP+44,floor-lh*.45);
   sprite('ledge',x,y,lw,lh,true);addSolid(x+lw*.08,y+lh*.42,lw*.84,lh*.52,'Ghềnh đá');
 });
 const bw=(165+(m.bank||.08)*280)*s,bh=bw*.35,bx=world.bgId==='601120'?w-bw:0,by=WATER_TOP-bh*.42;
 sprite('bank',bx,by,bw,bh,false);addSolid(bx+bw*.10,by+bh*.43,bw*.80,bh*.55,'Bờ cạn');
 world.dryRocks=[{x:bx+bw*.50,y:by+bh*.42,w:bw,h:bh}];
 world.kelps=m.kelps.map((nx,i)=>{const key='map-'+i,old=previous.get(key);return {key,nx,x:w*nx,y:floor+13,blades:4,height:(world.bgId==='201014'?170:115)*s+(i%3)*20*s,width:(world.bgId==='201014'?132:100)*s,hp:old?.hp??100,phase:i*1.7};});
 for(const k of previous.values())if(k.key?.startsWith('extra-')){k.x=k.nx*w;k.y=floor+13;world.kelps.push(k);}
 for(const [name,nx,ny,rx,ry,temp,o2,light,flowX,flowY] of m.zones)world.zones.push({name,x:nx*w,y:WATER_TOP+ny*waterH,rx:rx*w,ry:ry*waterH,temp,o2,light,flowX,flowY});
}
function sampleEnv(x,y){
 const day=Math.max(0,Math.sin((world.dayFloat-.25)*Math.PI*2));let t=world.temp,o=world.o2,light=.30+.70*day,fx=0,fy=0,zone='Nước mở',best=0;
 for(const z of world.zones){const d=Math.hypot((x-z.x)/z.rx,(y-z.y)/z.ry);if(d>=1)continue;const a=1-d;t+=z.temp*a;o+=z.o2*a;light*=1-(1-z.light)*a;fx+=z.flowX*a;fy+=z.flowY*a;if(a>best){best=a;zone=z.name;}}
 for(const c of world.caves){const d=Math.hypot(x-c.x,y-c.y)/Math.max(1,c.r);if(d<1){const a=1-d;t-=1.6*a;o-=3*a;light*=1-.85*a;fx*=1-a;fy*=1-a;zone=c.label;}}
 const land=world.dryRocks.some(r=>Math.abs(x-r.x)<r.w*.40&&Math.abs(y-(r.y-6))<14);
 if(land){o=100;zone='Bờ trên cạn';fx=fy=0;}
 return {temp:clamp(t,0,45),o2:clamp(o,0,100),light:clamp(light,.04,1),flowX:fx,flowY:fy,zone,land};
}
function blocked(x,y,r=0){
 for(const c of world.colliders){if(c.maxRadius!==null && r<=c.maxRadius)continue;if(x>=c.x-r&&x<=c.x+c.w+r&&y>=c.y-r&&y<=c.y+c.h+r)return true;}return false;
}
function lineClear(ax,ay,bx,by,r=0){
 // Exact segment vs expanded rectangular core; matches the conservative padded collider.
 for(const c of world.colliders){if(c.maxRadius!==null&&r<=c.maxRadius)continue;
 const x1=c.x-r,x2=c.x+c.w+r,y1=c.y-r,y2=c.y+c.h+r;
 if(Math.max(ax,bx)<x1||Math.min(ax,bx)>x2||Math.max(ay,by)<y1||Math.min(ay,by)>y2)continue;
 let lo=0,hi=1;const dx=bx-ax,dy=by-ay;
 if(Math.abs(dx)<1e-8){if(ax<x1||ax>x2)continue;}else{const a=(x1-ax)/dx,b=(x2-ax)/dx;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));}
 if(Math.abs(dy)<1e-8){if(ay<y1||ay>y2)continue;}else{const a=(y1-ay)/dy,b=(y2-ay)/dy;lo=Math.max(lo,Math.min(a,b));hi=Math.min(hi,Math.max(a,b));}
 if(lo<=hi)return false;
 }return true;
}
function canStrike(f,o){return lineClear(f.x,f.y,o.x,o.y,0)&&!world.colliders.some(c=>c.maxRadius!==null&&fishRadius(f)>c.maxRadius&&o.x>=c.x&&o.x<=c.x+c.w&&o.y>=c.y&&o.y<=c.y+c.h);}

function clampPoint(x,y,r){return {x:clamp(x,r+5,world.w-r-5),y:clamp(y,WATER_TOP+24,world.h-SAND_H-18)};}
function nearestFree(x,y,r){const p=clampPoint(x,y,r);if(!blocked(p.x,p.y,r)&&lineClear(p.x,p.y,p.x,p.y,r))return p;for(let d=12;d<Math.max(world.w,world.h);d+=12){for(let i=0;i<16;i++){const a=i*Math.PI/8,q=clampPoint(p.x+Math.cos(a)*d,p.y+Math.sin(a)*d,r);if(!blocked(q.x,q.y,r)&&lineClear(q.x,q.y,q.x,q.y,r))return q;}}return p;}
function relocateFish(f){if(f.onDryRock){const rock=world.dryRocks[0];f.x=rock.x;f.y=rock.y-6;return;}const p=nearestFree(f.x,f.y,fishRadius(f));f.x=p.x;f.y=p.y;f.nav=null;}
// Visibility-graph routing around solid corners. A direct path costs no graph search.
function routeFish(f,x,y){const r=fishRadius(f),goal=nearestFree(x,y,r);if(lineClear(f.x,f.y,goal.x,goal.y,r)){f.nav=null;return goal;}
 if(f.nav && world.timeSec<f.nav.until && Math.hypot(f.nav.goal.x-goal.x,f.nav.goal.y-goal.y)<42){if(Math.hypot(f.x-f.nav.x,f.y-f.nav.y)>13 && lineClear(f.x,f.y,f.nav.x,f.nav.y,r))return f.nav;}
 const nodes=[{x:f.x,y:f.y},goal];for(const c of world.colliders){if(c.maxRadius!==null&&r<=c.maxRadius)continue;for(const dx of [-1,1])for(const dy of [-1,1]){const q=clampPoint(dx<0?c.x-r-7:c.x+c.w+r+7,dy<0?c.y-r-7:c.y+c.h+r+7,r);if(!blocked(q.x,q.y,r))nodes.push(q);}}
 const n=nodes.length, costs=Array(n).fill(Infinity),first=Array(n).fill(-1),done=new Set();costs[0]=0;
 for(let iter=0;iter<n;iter++){let j=-1;for(let i=0;i<n;i++)if(!done.has(i)&&(j<0||costs[i]<costs[j]))j=i;if(j<0||!Number.isFinite(costs[j]))break;if(j===1)break;done.add(j);for(let i=1;i<n;i++){if(done.has(i)||i===j)continue;const d=Math.hypot(nodes[j].x-nodes[i].x,nodes[j].y-nodes[i].y);if(costs[j]+d>=costs[i]||!lineClear(nodes[j].x,nodes[j].y,nodes[i].x,nodes[i].y,r))continue;costs[i]=costs[j]+d;first[i]=j===0?i:first[j];}}
 let p=first[1]>=0?nodes[first[1]]:null;if(!p){const choices=nodes.slice(2).filter(q=>lineClear(f.x,f.y,q.x,q.y,r));p=choices.sort((a,b)=>dist(a.x,a.y,goal.x,goal.y)-dist(b.x,b.y,goal.x,goal.y))[0]||{x:f.x,y:f.y};}
 return f.nav={...p,goal,until:world.timeSec+.55};
}
function moveFishTerrain(f,dx,dy){const r=fishRadius(f);if(blocked(f.x,f.y,r))relocateFish(f);const n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/6));for(let i=0;i<n;i++){const x=f.x+dx/n,y=f.y+dy/n;if(!blocked(x,y,r)){f.x=x;f.y=y;continue;}if(!blocked(x,f.y,r))f.x=x;else f.vx*=.15;if(!blocked(f.x,y,r))f.y=y;else f.vy*=.15;}}
