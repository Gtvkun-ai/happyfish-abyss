"""Deterministic original faceted seabed sprites, transparent PNG; requires Pillow."""
from PIL import Image, ImageDraw, ImageFont
import random, math
from pathlib import Path
OUT=Path(__file__).resolve().parent.parent/'terrain/living';OUT.mkdir(exist_ok=True)
W,H=512,320
kinds=['crevice','natural','coral','abyss','ridge','stone'];stages=['bare','moss','mature','cracked','ruin']
palettes=[((45,75,83),(115,161,159)),((30,61,86),(83,151,170)),((55,73,91),(134,171,164)),((31,42,76),(88,113,165)),((51,74,83),(122,164,163)),((63,80,88),(151,173,169))]
def mix(a,b,t):return tuple(int(x+(y-x)*t) for x,y in zip(a,b))+(255,)
def render(kind,state):
 i=kinds.index(kind);rng=random.Random(726+i*91);im=Image.new('RGBA',(W,H));d=ImageDraw.Draw(im);lo,hi=palettes[i]
 def rock(cx,cy,rx,ry):
  pts=[]
  for j in range(8):
   a=math.tau*j/8+math.pi/8;rr=rng.uniform(.89,1.08);pts.append((int(cx+math.cos(a)*rx*rr),int(cy+math.sin(a)*ry*rr)))
  center=(int(cx-rx*.14),int(cy-ry*.13));d.polygon(pts,fill=mix(lo,hi,.31),outline=mix(lo,hi,.05),width=2)
  for j in range(8):
   p,q=pts[j],pts[(j+1)%8];light=(1-(p[1]+q[1]-2*cy)/(2*ry))*.40+.12+rng.uniform(-.15,.15);d.polygon([center,p,q],fill=mix(lo,hi,max(.02,min(.98,light))))
  d.line([pts[4],pts[5],pts[6]],fill=mix(lo,hi,.91),width=2)
  for j in range(15):
   x=int(cx+rng.uniform(-.55,.55)*rx);y=int(cy+rng.uniform(-.55,.55)*ry);d.line((x,y,x+rng.randint(1,5),y-1),fill=mix(lo,hi,rng.uniform(.17,.7)),width=1)
 def flora(x,y,scale=1,coral=False):
  colors=[(79,148,120,255),(118,190,154,255),(156,208,164,255)] if not coral else [(136,93,137,255),(210,136,159,255),(246,180,174,255)]
  for j in range(5):
   spread=(j-2)*6*scale;ht=rng.uniform(12,31)*scale;ex=x+spread;ey=y-ht
   d.line([(x,y),(x+spread*.48,y-ht*.46),(ex,ey)],fill=colors[0],width=max(2,int(5*scale)))
   d.line([(x,y),(x+spread*.48,y-ht*.46),(ex,ey)],fill=colors[1],width=max(1,int(3*scale)))
   d.ellipse((ex-2*scale,ey-2*scale,ex+2*scale,ey+2*scale),fill=colors[2])
   if coral:d.line((x+spread*.48,y-ht*.46,ex+(-1)**j*10*scale,ey+5*scale),fill=colors[1],width=max(2,int(3*scale)))
 # low alpha shadow with a consistent bottom anchor
 d.ellipse((18,291,494,319),fill=(12,30,43,75))
 if state=='ruin':
  for x,y,rx,ry in [(83,280,68,32),(177,287,61,27),(264,293,45,20),(346,276,74,38),(441,287,55,26)]:rock(x,y,rx,ry)
 elif kind in ('ridge','stone'):
  if kind=='ridge':
   for a in [(75,268,63,46),(160,228,99,79),(262,195,120,104),(374,241,95,69),(443,273,54,42)]:rock(*a)
  else:
   for a in [(104,275,83,36),(239,237,150,76),(390,273,91,39)]:rock(*a)
 else:
  # The portal opening is transparent. Roof and columns match game's collider geometry.
  arch=[(74,266,66,47),(123,213,67,79),(139,140,66,75),(194,83,87,59),(259,62,83,52),(337,88,91,62),(376,147,65,79),(396,220,66,78),(439,270,65,43)]
  if kind=='crevice':arch=[(83,267,72,46),(137,207,83,84),(166,132,85,71),(257,91,102,66),(349,136,82,79),(381,210,80,86),(437,273,62,41)]
  if kind=='abyss':arch=[(65,264,54,49),(105,198,59,85),(128,113,65,72),(190,63,83,56),(259,39,86,36),(339,65,85,49),(386,122,62,76),(402,200,64,83),(451,274,52,37)]
  for a in arch:rock(*a)
  # carve a readable dark portal, preserving alpha so hidden fish are still visible
  mask=Image.new('L',(W,H));md=ImageDraw.Draw(mask);opening=(178,142,334,345) if kind=='crevice' else (149,117,363,347);md.rounded_rectangle(opening,radius=75,fill=255);im.paste((0,0,0,0),(0,0,W,H),mask)
  d=ImageDraw.Draw(im)
  # front rocks sit outside the entrance
  rock(57,286,53,28);rock(452,284,55,29)
 if state in ('moss','mature','cracked'):
  count=5 if state=='moss' else 10 if state=='mature' else 4
  for j in range(count):
   # sample on existing rock pixels; only attach to top surfaces
   for q in range(50):
    x=rng.randint(45,466);y=next((yy for yy in range(12,270) if im.getpixel((x,yy))[3]>220),None)
    if y is not None and y>30:break
   if y is None:continue
   d.ellipse((x-12,y-3,x+12,y+5),fill=(60,116,103,235));flora(x,y+2,.50 if state=='moss' else .85,kind=='coral' and state=='mature')
  if kind=='abyss' and state=='mature':
   for x,y in [(100,206),(391,179),(420,264)]:
    d.polygon([(x-6,y+13),(x-8,y-5),(x,y-23),(x+8,y-5),(x+6,y+13)],fill=(104,180,201,255));d.line((x,y-23,x,y+12),fill=(194,244,239,255),width=2)
 if state=='cracked':
  for x,y in [(122,162),(388,190),(221,61)] if kind not in ('ridge','stone') else [(217,200),(335,248)]:
   points=[(x,y),(x-8,y+15),(x+5,y+23),(x-5,y+41),(x+8,y+55)];d.line(points,fill=(15,35,48,255),width=5);d.line([(a+3,b) for a,b in points],fill=(158,170,161,255),width=1)
 return im
for k in kinds:
 for s in stages:render(k,s).save(OUT/f'{k}_{s}.png',optimize=True)
# preview at small size, for visual quality check
thumb=Image.new('RGB',(1000,6*122+40),'#16333f');dr=ImageDraw.Draw(thumb)
for i,k in enumerate(kinds):
 for j,s in enumerate(stages):
  im=Image.open(OUT/f'{k}_{s}.png');im.thumbnail((185,104));x=j*200+(200-im.width)//2;y=i*122+26;thumb.paste(im,(x,y),im);dr.text((j*200+10,i*122+8),k+' / '+s,fill='white')
thumb.save('/mnt/data/terrain_preview.png')
