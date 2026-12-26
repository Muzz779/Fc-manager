import sys,time,json,os; sys.path.insert(0,'.'); from grain import *
from PIL import Image
pi=math.pi; os.makedirs('out',exist_ok=True); os.makedirs('raw',exist_ok=True)
SH=(29,4,22)
def layers(s,name,w,h,width,center,n):
    s.paper.visible_camera=False; s.shot(f'raw/{name}-g.png',w,h,width,n,center)
    s.paper.visible_camera=True; s.shot(f'raw/{name}-a.png',w,h,width,max(24,n//2),center)
    g=np.asarray(Image.open(f'raw/{name}-g.png').convert('RGBA')).astype(float)/255; a=np.asarray(Image.open(f'raw/{name}-a.png').convert('RGBA')).astype(float)/255
    sh=np.clip((a[...,3]-g[...,3])/np.maximum(1-g[...,3],1e-3),0,1); sh=np.clip((sh-.012)/.988,0,1)*.74
    # under the grain itself the shadow must be solid, so no light rim shows when they move apart
    sh=np.where(g[...,3]>.98,.6,sh)
    S=np.zeros(g.shape); S[...,:3]=np.array(SH)/255; S[...,3]=sh
    return g,S
def over(g,S):
    A=g[...,3:]+S[...,3:]*(1-g[...,3:]); C=(g[...,:3]*g[...,3:]+S[...,:3]*S[...,3:]*(1-g[...,3:]))/np.maximum(A,1e-4); return np.concatenate([C,A],-1)
im=lambda a: Image.fromarray((np.clip(a,0,1)*255+.5).astype(np.uint8),'RGBA')
T0=time.time()
def log(*a): print(f'[{time.time()-T0:.0f}s]',*a,flush=True)
s=Studio(None,64)
def lowres(kind,seed):
    key=(kind,seed)
    if kind=='wheat': m,h=kernel(seed,260,220,150); m.materials.append(s.mats['wheat']); h.materials.append(s.mats['hair']); s.cache[key]=(m,h)
    else: m=husk(seed,150,76); m.materials.append(s.mats['husk']); s.cache[key]=(m,)
what=sys.argv[1]
if what=='rest':
    for k in range(1,7): lowres('wheat',k); lowres('husk',k)
    W,H=288,192; sheet=Image.new('RGBA',(W*6,H*4)); R=np.random.default_rng(4)
    rollw=[pi-.2,.25,pi+.35,1.45,pi-.5,-.3,pi+.1,-1.5,pi-.3,.5,pi+.55,-.15]; rollh=[.25,pi+.2,-.4,.6,pi-.3,0,pi+.4,-.2,.45,pi,-.55,.1]
    for i in range(24):
        kind='wheat' if i<12 else 'husk'; j=i%12; flip=pi if j%5==3 else 0
        s.clear(); s.add(kind,1+j%6,((rollw if i<12 else rollh)[j],0,flip+R.uniform(-.13,.13)),(0,0,None))
        g,S=layers(s,'r',W,H,1.5,(.13,-.11),80); sheet.paste(im(over(g,S)),((i%6)*W,(i//6)*H))
    sheet.save('out/rest.png'); log('rest')
if what=='tumble':
    N=24; C=184
    for kind,seed in (('wheat',2),('wheat',5),('husk',2),('husk',4)):
        lowres(kind,seed); sheet=Image.new('RGBA',(C*6,C*4)); ax=Vector((1,.42,.18) if seed%2==0 else (1,-.55,.3)).normalized()
        base=Matrix.Rotation(.1,3,'Z')@Matrix.Rotation(pi-.2 if kind=='wheat' else .25,3,'X'); s.paper.hide_render=True
        for f in range(N):
            s.clear(); s.add(kind,seed,Matrix.Rotation(f/N*2*pi,3,ax)@base,(0,0,2.)); s.shot('raw/t.png',C,C,1.16,72); sheet.paste(Image.open('raw/t.png').convert('RGBA'),((f%6)*C,(f//6)*C))
        sheet.save(f'out/tumble-{kind}-{seed}.png'); log(kind,seed)
if what=='hero':
    HERO=[('wheat',1,(pi-.25,0,.38)),('wheat',2,(.3,0,-.52)),('wheat',3,(1.35,0,1.12)),('wheat',4,(pi+.3,0,-.95)),('wheat',5,(-.35,0,.08)),('husk',1,(.3,0,.42)),('husk',2,(pi+.2,0,-.75)),('husk',3,(.55,0,1.3))]
    for i,(k,sd,rot) in enumerate(HERO):
        s.clear(); s.add(k,sd,rot); g,S=layers(s,'h',1240,1240,1.62,(.12,-.12),180); im(g).save(f'out/hero{i+1}.png'); im(S).save(f'out/hero{i+1}-shadow.png'); log('hero',i+1)

if what=='scatter':
    # lying at every angle, light always from the same side
    for k in range(1,7): lowres('wheat',k); lowres('husk',k)
    C=320; sheet=Image.new('RGBA',(C*5,C*4)); R=np.random.default_rng(11)
    for i in range(20):
        kind='wheat' if i<12 else 'husk'; j=i if i<12 else i-12; n=12 if i<12 else 8
        roll=(pi+R.uniform(-.6,.6)) if j%2==0 else R.uniform(-.7,.7); head=(j/n)*2*pi+R.uniform(-.2,.2)
        s.clear(); s.add(kind,1+j%6,(roll,0,head),(0,0,None)); g,S=layers(s,'s',C,C,1.7,(.12,-.12),80); sheet.paste(im(over(g,S)),((i%5)*C,(i//5)*C))
    sheet.save('out/scatter.png'); log('scatter')
