from PIL import Image,ImageDraw,ImageFilter
import math,os
from pathlib import Path
from random import Random
out=Path(__file__).resolve().parent.parent/'assets/images';out.mkdir(exist_ok=True)
colors={'cobra':('#7852b8','#39265e','#ba9be5'),'python':('#df9a45','#744829','#ffcc78'),'krait':('#444956','#141821','#c1c6ce'),'viper':('#59aa51','#20592c','#b4df78')}
S=3
def canvas(): return Image.new('RGBA',(180*S,126*S))
def color(h):return tuple(bytes.fromhex(h.lstrip('#')))
def ell(d,coords,fill,outline=None,width=1): d.ellipse(tuple(int(v*S) for v in coords),fill,outline,width*S)
def poly(d,pts,fill):d.polygon([(int(x*S),int(y*S)) for x,y in pts],fill)
def line(d,pts,fill,w):d.line([(int(x*S),int(y*S)) for x,y in pts],fill,w*S,joint='curve')
for name,(base,edge,light) in colors.items():
 h=canvas();d=ImageDraw.Draw(h)
 # Neck/cobra hood. Head faces left, with open mouth at lower edge.
 if name=='cobra':
  ell(d,(75,15,162,109),edge);ell(d,(80,20,157,103),base);ell(d,(99,31,142,88),light)
 ell(d,(100,41,174,102),edge);ell(d,(104,44,171,98),base)
 ell(d,(29,22,146,101),edge);ell(d,(33,25,143,97),base)
 # Layered curved highlight for dimension
 for i in range(15):
  a=i/14; b=color(base); l=color(light); shade=tuple(round(b[j]*(1-a*.7)+l[j]*a*.7) for j in range(3))
  ell(d,(37+i*1.2,27+i*.25,137-i*1.4,73-i*1.35),shade)
 # Broad smiling snout and cheek
 ell(d,(12,47,100,100),edge);ell(d,(15,50,97,96),base);ell(d,(17,52,91,76),light)
 rng=Random(8)
 for x,y in [(74,36),(91,35),(107,41),(121,53),(108,68),(89,65),(59,55),(38,65),(69,76)]:
  if name=='krait':
   line(d,[(x-2,y-7),(x+4,y+8)],'#ece9dd',4)
  else:
   ell(d,(x-4,y-3,x+4,y+3),edge if name=='python' else tuple((*color(edge),110)))
 # Eye
 ell(d,(58,28,95,68),edge);ell(d,(61,31,92,65),'#fff6d9');ell(d,(63,34,88,61),'#e9b849');ell(d,(65,38,81,59),'#141d23');ell(d,(66,39,72,45),'white')
 ell(d,(26,59,33,64),edge);line(d,[(22,85),(43,91),(71,88),(80,80)],edge,3)
 # little forked tongue
 line(d,[(16,84),(4,88),(1,85)],'#c54a53',3);line(d,[(4,88),(2,93)],'#c54a53',3)
 # separate lower jaw centered over the mouth
 jaw=canvas();j=ImageDraw.Draw(jaw);ell(j,(13,82,104,116),edge);ell(j,(17,85,100,112),'#e8c997');ell(j,(23,85,90,95),'#855449');poly(j,[(30,88),(38,88),(34,79)],'#fff9db');poly(j,[(60,88),(69,87),(65,78)],'#fff9db')
 for x in [42,56,70,84]:line(j,[(x,101),(x-2,109)],'#b99a64',1)
 for img,suffix in [(h,'head'),(jaw,'jaw')]:
  img.resize((180,126),Image.Resampling.LANCZOS).save(out/f'{name}-{suffix}.png',optimize=True)
