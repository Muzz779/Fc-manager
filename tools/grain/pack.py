"""Turns the renders in out/ into the pictures the site loads. Run after bake.py."""
import os
from PIL import Image
O=os.path.join(os.path.dirname(os.path.abspath(__file__)),"../../public/grain/")
def rs(im,s): return im.convert('RGBa').resize(s,Image.LANCZOS).convert('RGBA')
for i in (1,2,3,4,6,7):
    if not os.path.exists(f'out/hero{i}-shadow.png'): continue
    g=Image.open(f'out/hero{i}.png'); s=Image.open(f'out/hero{i}-shadow.png')
    rs(g,(1100,1100)).save(O+f'hero-{i}.webp',quality=80,alpha_quality=85,method=6); rs(g,(620,620)).save(O+f'hero-{i}-s.webp',quality=80,alpha_quality=85,method=6)
    s.resize((310,310),Image.LANCZOS).save(O+f'hero-{i}-shade.webp',quality=60,alpha_quality=80,method=6)
if os.path.exists('out/rest.png'):
    r=Image.open('out/rest.png').convert('RGBA'); rs(r,(1728,768)).save(O+'rest.webp',quality=84,alpha_quality=88,method=6); rs(r,(576,256)).save(O+'rest-s.webp',quality=84,alpha_quality=88,method=6)
if os.path.exists('out/scatter.png'): Image.open('out/scatter.png').save(O+'scatter.webp',quality=82,alpha_quality=85,method=6)
for n in ('wheat-2','wheat-5','husk-2','husk-4'):
    if os.path.exists(f'out/tumble-{n}.png'): Image.open(f'out/tumble-{n}.png').save(O+f'tumble-{n}.webp',quality=76,alpha_quality=80,method=6)
def both(p):
    """A grain over its own shadow."""
    s=Image.open(p+"-shadow.png").convert("RGBA"); s.alpha_composite(Image.open(p+".png").convert("RGBA")); return s
if os.path.exists('out/hero6-shadow.png'): rs(both('out/hero6'),(1100,1100)).save(O+'lost.webp',quality=78,alpha_quality=80,method=6)
