"""Generate transparent, top-anchored reef sprites with consistent torn silhouettes."""
import math, random
from pathlib import Path
import cairosvg
out=Path(__file__).resolve().parent.parent/'terrain/reef'
for name in ('duckweed','sargassum'):
 for stage in ('seed','adult','damaged','wilt'):
  rng=random.Random(428 if name=='duckweed' else 817)
  s=[]; W,H=320,250
  def path(d,fill='none',stroke='none',sw=1):s.append(f'<path d="{d}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}" stroke-linecap="round" stroke-linejoin="round"/>')
  def leaf(x,y,rx,ry,angle,fill,stroke):s.append(f'<ellipse cx="{x:.1f}" cy="{y:.1f}" rx="{rx:.1f}" ry="{ry:.1f}" transform="rotate({angle:.1f} {x:.1f} {y:.1f})" fill="{fill}" stroke="{stroke}" stroke-width="1.1"/>')
  for i in range(22 if name=='duckweed' else 15):
   x=34+i*(252/(21 if name=='duckweed' else 14))+rng.uniform(-8,8); length=rng.uniform(80,226); bend=rng.uniform(-30,30);phase=rng.random();
   if stage=='damaged' and (i%4==1 or i%7==0):continue
   if stage=='wilt' and i%5!=2:continue
   if stage=='seed' and i%2:continue
   if stage=='damaged':length*=.73 if i%3==0 else .92
   if stage=='wilt':length*=.46
   c='#627c3f' if name=='duckweed' else '#756139'; base='#3a6941' if name=='duckweed' else '#57482d'
   path(f'M{x:.1f},24 Q{x+bend:.1f},{length*.53:.1f} {x+bend*.65:.1f},{length:.1f}',stroke=base,sw=2.7 if name=='duckweed' else 4.4)
   path(f'M{x+1:.1f},24 Q{x+bend+1:.1f},{length*.53:.1f} {x+bend*.65+1:.1f},{length:.1f}',stroke=c,sw=1.1)
   for j in range(1,5 if name=='sargassum' else 4):
    f=j/5;y=24+(length-24)*f;xx=x+bend*math.sin(f*2);side=1 if (i+j)%2 else -1
    if name=='duckweed':path(f'M{xx:.1f},{y:.1f} q{side*8},9 {side*13},19',stroke='#68834a',sw=.9)
    else:
     if stage=='damaged' and (i+j)%3==0:continue
     end=xx+side*rng.uniform(12,26); ey=y+12
     path(f'M{xx:.1f},{y:.1f} Q{end+side*4:.1f},{y-10:.1f} {end+side*9:.1f},{ey:.1f} Q{end-2:.1f},{ey+5:.1f} {xx:.1f},{y:.1f}Z','url(#brown)','#65502c',1)
     if j%2==0:leaf(xx+side*5,y-4,3.7,4.6,0,'#c5a958','#786036')
  # Floating canopy: irregular overlapping leaves, with holes in bitten versions.
  for i in range(64 if name=='duckweed' else 43):
   x=rng.uniform(14,306);y=17+math.sin(x*.04)*5+rng.uniform(-7,10);rx=rng.uniform(7,19) if name=='duckweed' else rng.uniform(11,25);ry=rng.uniform(4,9);angle=rng.uniform(-28,28); shade=rng.random()
   if stage=='damaged' and (i%3==0 or 120<x<156):continue
   if stage=='wilt' and (i%5!=0 or 70<x<160):continue
   if stage=='seed' and i%2:continue
   fill='url(#green)' if name=='duckweed' else 'url(#gold)';edge='#315c39' if name=='duckweed' else '#65502d'
   leaf(x,y,rx,ry,angle,fill,edge)
   path(f'M{x-rx*.55:.1f},{y:.1f} Q{x:.1f},{y-2:.1f} {x+rx*.5:.1f},{y-1:.1f}',stroke='#c0dd88' if name=='duckweed' else '#d2b76a',sw=.75)
   if stage=='damaged' and i%4==0:path(f'M{x+rx*.75:.1f},{y-ry*.65:.1f} l{-rx*.42:.1f},{ry*.65:.1f} {rx*.35:.1f},{ry*.6:.1f}',stroke=edge,sw=1.5)
  svg=f'''<svg xmlns="http://www.w3.org/2000/svg" width="{W}" height="{H}" viewBox="0 0 {W} {H}"><defs><linearGradient id="green" x2=".2" y2="1"><stop stop-color="#b4d96f"/><stop offset=".45" stop-color="#78ac51"/><stop offset="1" stop-color="#3e7449"/></linearGradient><linearGradient id="gold" x2=".1" y2="1"><stop stop-color="#dfc27a"/><stop offset=".55" stop-color="#a78e4e"/><stop offset="1" stop-color="#706b3b"/></linearGradient><linearGradient id="brown" x2="1" y2="1"><stop stop-color="#b7a15e"/><stop offset="1" stop-color="#6d7141"/></linearGradient></defs>{''.join(s)}</svg>'''
  cairosvg.svg2png(bytestring=svg.encode(),write_to=str(out/f'{name}_{stage}.png'))
