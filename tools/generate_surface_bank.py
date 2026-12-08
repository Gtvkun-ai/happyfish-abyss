from PIL import Image,ImageDraw,ImageFilter
import random,math,numpy as np
random.seed(615)
W,H=1000,440
im=Image.new('RGBA',(W,H));d=ImageDraw.Draw(im)
# Water-side slope, transparent background. Top of stones around 32–36% height, waterline 59%.
pts=[(0,170),(110,153),(225,152),(340,159),(460,180),(580,204),(710,229),(820,254),(920,280),(995,306),(985,335),(905,369),(740,382),(500,394),(240,396),(0,396)]
d.polygon(pts,fill=(78,98,97,255));d.polygon(pts[:11]+[(970,320),(670,300),(350,278),(0,270)],fill=(102,125,115,255))
# smooth shaded individual pebble shapes with subtle facets and irregular outline.
def rock(cx,cy,rx,ry,seed):
 r=random.Random(seed); w=int(rx*2+14);h=int(ry*2+14);xx=w/2;yy=h/2
 mask=Image.new('L',(w,h));m=ImageDraw.Draw(mask)
 points=[]
 for i in range(80):
  a=i*math.tau/80;rad=1+.035*math.sin(3*a+seed)+.025*math.sin(5*a+seed*2)
  points.append((xx+rx*math.cos(a)*rad,yy+ry*math.sin(a)*rad))
 m.polygon(points,fill=255)
 Y,X=np.mgrid[:h,:w];u=(X-xx)/rx;v=(Y-yy)/ry
 base=np.array(r.choice([(102,131,140),(118,143,147),(113,139,137),(98,126,140),(139,154,148)]))
 lum=0.85-.28*v-.12*u+.20*np.exp(-((u+.38)**2+(v+.55)**2)*2.2)
 noise=(np.sin(X*.07+seed)*np.sin(Y*.13)*2+np.sin(X*.23+Y*.19)*.9)
 arr=np.clip(base[None,None,:]*lum[:,:,None]+noise[:,:,None],0,255).astype('uint8')
 rgba=np.dstack((arr,np.array(mask)));tile=Image.fromarray(rgba,'RGBA');dd=ImageDraw.Draw(tile)
 # thin reflected sky and submerged turquoise light
 dd.arc((xx-rx*.77,yy-ry*.78,xx+rx*.76,yy+ry*.76),195,292,fill=(180,199,197,100),width=2)
 shadow=Image.new('RGBA',(w,h));sd=ImageDraw.Draw(shadow);sd.ellipse((xx-rx*.94,yy-ry*.25,xx+rx*.94,yy+ry*.9),fill=(28,48,55,140));shadow=shadow.filter(ImageFilter.GaussianBlur(5));im.alpha_composite(shadow,(int(cx-xx),int(cy-yy+9)));im.alpha_composite(tile,(int(cx-xx),int(cy-yy)))
# grass clusters behind top pebbles
for cx,cy in [(35,157),(120,155),(285,155),(415,174),(570,205),(690,230)]:
 for i in range(13):
  x=cx+random.uniform(-40,40); ht=random.uniform(20,66);dx=random.uniform(-30,30)
  d.polygon([(x-4,cy),(x+dx*.35,cy-ht*.53),(x+dx,cy-ht),(x+dx*.2+5,cy-ht*.5),(x+4,cy)],fill=random.choice([(69,117,79),(89,144,90),(121,166,103),(154,185,111)]))
# layer sizes from background to foreground; low smooth water edge on right
rows=[[(35,168,75,35),(151,164,76,33),(273,166,77,38),(397,184,70,36),(515,208,69,34),(628,229,64,29),(735,252,58,26)],[(45,227,100,55),(190,226,89,45),(345,230,110,60),(515,247,82,42),(655,265,83,40),(785,285,69,34),(907,305,55,29)],[(15,306,80,47),(155,310,103,51),(325,319,104,46),(488,320,91,43),(647,334,85,35),(790,342,62,29),(915,340,44,23)]]
for j,row in enumerate(rows):
 for i,(cx,cy,rx,ry) in enumerate(row):rock(cx,cy,rx,ry,j*31+i+6)
# moss patches on waterline plus scattered tiny stones
for k in range(85):
 x=random.uniform(4,870); y=235+x*.067+random.uniform(-10,15);rr=random.uniform(3,13)
 d=ImageDraw.Draw(im);d.ellipse((x-rr,y-rr*.5,x+rr,y+rr*.5),fill=random.choice([(76,123,85,220),(97,143,97,235),(121,157,98,210),(60,106,85,230)]))
for k in range(19):
 x=random.uniform(10,950); y=random.uniform(350,384);rock(x,y,random.uniform(9,24),random.uniform(5,12),420+k)
# slight transparency on bottom edge, no rectangle
im.save('terrain/bank.png',optimize=True)
