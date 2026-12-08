"""Original procedural reef sprites. Run with Python + cairosvg; no external art."""
import math, random, pathlib, cairosvg
OUT=pathlib.Path(__file__).resolve().parent.parent/'terrain/reef'; OUT.mkdir(exist_ok=True)
SPECS={
 'soft':('plant','#236c63','#85d4a3','#d4ef9a'), 'kelp':('plant','#245d52','#54b28b','#abd97c'), 'grass':('plant','#357b70','#70c7a0','#c6efac'),
 'hard':('branch','#ae645e','#ef9b80','#ffe0b0'), 'fan':('fan','#7d447d','#dc82ad','#ffc5cb'), 'glow':('branch','#28588d','#67bfc9','#affff1'),
 'rose':('anemone','#a75c80','#ec97aa','#ffe0cb'), 'blue':('anemone','#475f9a','#8abddc','#d3f2ff')}
STAGES=['seed','adult','damaged','wilt']
for n,(kind,base,mid,tip) in SPECS.items():
 for si,stage in enumerate(STAGES):
  rng=random.Random(100+list(SPECS).index(n)*177); p=[]
  def path(d,fill='none',stroke='none',sw=1,extra=''):
   p.append(f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round" {extra}/>')
  def ell(x,y,rx,ry,fill,extra=''):
   p.append(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{rx:.1f}" ry="{ry:.1f}" fill="{fill}" {extra}/>')
  def line(x,y,ex,ey,curve,sw):
   d=f'M{x:.1f},{y:.1f} Q{curve:.1f},{(y+ey)*.5:.1f} {ex:.1f},{ey:.1f}'
   path(d,stroke=base,sw=sw+2);path(d,stroke='url(#g)',sw=sw)
  ell(128,244,76,9,'#132e35','opacity=".28"')
  if stage=='wilt': mid='#7e8981';tip='#bbc4ad';base='#485d58'
  # Different silhouettes in each state; all sprites share the same baseline.
  factor={'seed':.53,'adult':1,'damaged':.85,'wilt':.54}[stage]
  count={'seed':.57,'adult':1,'damaged':.62,'wilt':.38}[stage]
  if kind=='plant':
   num={'soft':10,'kelp':7,'grass':15}[n]; maxh={'soft':170,'kelp':225,'grass':125}[n]
   for i in range(num):
    t=(i-(num-1)/2)/max(1,(num-1)/2);h=maxh*(.64+.36*(1-abs(t)))*rng.uniform(.78,1.05)*factor
    x=128+t*23; ex=128+t*(85 if n!='kelp' else 76)+rng.uniform(-13,13);w={'soft':17,'kelp':19,'grass':6}[n]*rng.uniform(.65,1.2)
    if rng.random()>count: continue
    y=241; ey=y-h; bend=x+(ex-x)*.55+rng.uniform(-19,19)
    path(f'M{x},{y} C{bend-w},{y-h*.37} {ex-w},{ey+h*.28} {ex},{ey} C{ex+w},{ey+h*.26} {bend+w},{y-h*.36} {x+3},{y}Z','url(#g)',base,1.2)
    path(f'M{x+1},{y-3} Q{bend},{y-h*.50} {ex},{ey+4}',stroke=tip,sw=1.2,extra='opacity=".52"')
    if n=='kelp' and stage!='wilt':
     for j in [0.43,.66,.84]:
      xx=x+(ex-x)*j; yy=y-h*j;side=(-1)**(i+int(j*10));end=xx+side*(22+8*rng.random());path(f'M{xx},{yy} Q{end},{yy-18} {end+side*8},{yy-30} Q{end+side*7},{yy-5} {xx},{yy}Z','url(#g)',base,.8)
  elif kind in ('branch','fan'):
   ell(128,238,48,11,base);ell(125,232,39,8,mid)
   num=11 if kind=='fan' else 8
   for i in range(num):
    a=(i/(num-1)-.5)*2;h=(145 if kind=='fan' else 195)*(.7+.3*(1-abs(a)))*factor*rng.uniform(.83,1.08);x=128+a*20;ex=128+a*(100 if kind=='fan' else 77);y=238;ey=y-h;sw=(5 if kind=='fan' else 13)*rng.uniform(.7,1.3)
    if rng.random()>count:continue
    line(x,y,ex,ey,(x+ex)/2,sw)
    for j in (.42,.62,.80):
     px=x+(ex-x)*j;py=y-h*j
     for side in (-1,1):
      if rng.random()>.85*count:continue
      xx=px+side*(22 if kind=='branch' else 29)*factor; yy=py-rng.uniform(17,44)*factor
      line(px,py,xx,yy,px+side*13,sw*.55);ell(xx,yy,sw*.30,sw*.30,tip)
    ell(ex,ey,sw*.44,sw*.44,tip)
   if kind=='fan' and stage in ('adult','damaged'):
    for j in range(4):
     yy=210-j*28;ww=35+j*12;path(f'M{128-ww},{yy} Q128,{yy-24} {128+ww},{yy}',stroke=mid,sw=2,extra='opacity=".55"')
  else:
   ell(128,233,57,16,base);ell(128,224,51,18,'url(#g)');ell(128,221,28,8,base)
   for i in range(22):
    a=i/21*math.pi*1.9-math.pi*.95;ex=128+math.sin(a)*rng.uniform(65,100)*factor;ey=220-(.44+.56*abs(math.cos(a*.7)))*rng.uniform(70,126)*factor;x=128+math.sin(a)*rng.uniform(16,36);y=221+rng.uniform(-9,5);sw=rng.uniform(7,13)
    if rng.random()>count:continue
    line(x,y,ex,ey,(x+ex)/2+rng.uniform(-14,14),sw);ell(ex,ey,sw*.55,sw*.65,tip)
   ell(128,225,13,5,'#60445b')
  svg=f'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256" viewBox="0 0 256 256"><defs><linearGradient id="g" x1="0" y1="1" x2=".35" y2="0" gradientUnits="objectBoundingBox"><stop offset="0" stop-color="{base}"/><stop offset=".64" stop-color="{mid}"/><stop offset="1" stop-color="{tip}"/></linearGradient></defs>{"".join(p)}</svg>'
  cairosvg.svg2png(bytestring=svg.encode(),write_to=str(OUT/f'{n}_{stage}.png'))
  from PIL import Image
  fn=OUT/f'{n}_{stage}.png';im=Image.open(fn).convert('RGBA');im.crop(im.getbbox()).save(fn)
