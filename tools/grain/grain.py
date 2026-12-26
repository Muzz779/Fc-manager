"""Wheat and chaff, modelled in code and lit like a product photograph. Everything here is drawn from maths: no
scans, no photos. One grain is one unit long and lies along x; +z faces the camera."""
import bpy, math, numpy as np
from mathutils import Matrix, Euler, Vector

def noise3(p, seed=0):
    p = np.asarray(p, float); i = np.floor(p).astype(np.int64); f = p - i; u = f*f*f*(f*(f*6-15)+10)
    def g(o):
        q = i + o; h = (q[...,0]*374761393 + q[...,1]*668265263 + q[...,2]*2147483629 + seed*1274126177) & 0xffffffff
        h = ((h ^ (h >> 13))*1274126177) & 0xffffffff; h ^= h >> 16; h = (h*2246822519) & 0xffffffff; h ^= h >> 13
        a = (h & 0xffff)/65535*2*math.pi; z = ((h >> 16) & 0xffff)/65535*2-1; r = np.sqrt(np.maximum(0,1-z*z)); d = f - o
        return np.cos(a)*r*d[...,0] + np.sin(a)*r*d[...,1] + z*d[...,2]
    L = lambda a,b,t: a+(b-a)*t; A = lambda x,y,z: g(np.array([x,y,z]))
    x0 = L(L(A(0,0,0),A(1,0,0),u[...,0]), L(A(0,1,0),A(1,1,0),u[...,0]), u[...,1])
    x1 = L(L(A(0,0,1),A(1,0,1),u[...,0]), L(A(0,1,1),A(1,1,1),u[...,0]), u[...,1])
    return L(x0,x1,u[...,2])*1.6
def fbm(p, seed=0, o=4, g=.5):
    t = 0; a = 1; n = 0; p = np.asarray(p, float)
    for k in range(o): t = t + a*noise3(p, seed+k*17); n += a; a *= g; p = p*2.03
    return t/n
gs = lambda x,s: np.exp(-(x/s)**2)
def ss(a,b,x): x = np.clip((x-a)/(b-a),0,1); return x*x*(3-2*x)

def mesh(name, V, F, attrs, smooth=True):
    m = bpy.data.meshes.new(name); m.from_pydata(V.tolist(), [], F.tolist())
    for k,v in attrs.items():
        a = m.attributes.new(k,'FLOAT_COLOR','POINT'); c = np.ones((len(V),4),np.float32); c[:,:v.shape[1]] = v; a.data.foreach_set('color', c.ravel())
    if smooth: m.shade_smooth()
    m.update(); return m

def kernel(seed, nu=520, nv=420, hairs=340):
    R = np.random.default_rng(seed); r = lambda a,b: R.uniform(a,b)
    W, H = r(.222,.246), r(.200,.222); bend = r(.03,.06); lop = r(-.07,.07); cd = r(.50,.62)
    t = .5-.5*np.cos(np.pi*np.linspace(0,1,nu+1)); a0 = np.linspace(-1,1,nv,endpoint=False)
    a = np.sign(a0)*(1-(1-np.abs(a0))**1.6); T,PH = np.meshgrid(t, a*np.pi, indexing='ij'); s = T*2-1; ap = np.abs(PH); back = np.cos(PH)
    # germ end tapers, brush end is blunt
    e = np.where(s<0, np.maximum(0,1-np.abs(s)**2.0)**.60, np.maximum(0,1-np.abs(s)**2.7)**.52); e = np.maximum(e,.004)
    y = np.sin(PH)*W; z = np.cos(PH)*H
    z = np.where(z>0, z*1.04, z*.93)
    d = np.pi-ap
    cheek = gs(d-.70,.45); y = y*(1+.06*cheek); z = z*(1+.17*cheek*(back<0))
    run = ss(.0,.13,T)*(1-ss(.90,1.0,T)*.55)
    wob = .05*np.sin(T*5+seed)                                        # the crease is never quite straight
    dc = np.abs(np.pi-ap+np.where(PH>0,wob,-wob)*run)
    cr = gs(dc,.105)+.30*gs(dc,.30); k = 1-cd*cr*run; z = z*k; y = y*(1-.30*gs(dc,.12)*run)
    gd = ((T-.135)/.118)**2+(PH/.74)**2; bk = back>0                  # germ: an oval shield at the tight end
    germ = ss(1.12,.72,gd)*bk; rim = gs(gd-1.05,.20)*bk
    q = np.stack([T*2.1, np.sin(PH)*1.1, np.cos(PH)*1.1],-1)
    lump = 1+.045*fbm(q*1.7+seed*3.1,seed,3)
    # bran: long fine wrinkles that wander, wider on the back, tight into the crease
    warp = .55*fbm(np.stack([T*3.2,np.sin(PH)*1.5,np.cos(PH)*1.5],-1)+seed,seed+5,3)
    ang = PH+warp*.42*np.sin(np.clip(ap,0,np.pi))
    def fib(fx,fr,sd,o=2): return fbm(np.stack([T*fx,np.sin(ang)*fr,np.cos(ang)*fr],-1)+sd*1.7,seed+sd,o)
    f1, f2, f3 = fib(2.0,6.5,11), fib(4.2,17,23), fib(8,42,31)
    ridge = 1-np.abs(f1)*2.2; ridge2 = 1-np.abs(f2)*2.2
    env = np.sin(np.pi*np.clip(T,.02,.98))**.45*(1-.75*germ)
    pits = fbm(np.stack([T*17,np.sin(PH)*9,np.cos(PH)*9],-1)+seed,seed+41,3)
    h = .0085*ridge*env+.0046*ridge2*env+.0016*f3*env+.0040*pits*(.35+env*.4)
    wr = fbm(np.stack([T*22,PH*3.0+seed,T*0],-1),seed+61,3); h = h+germ*(-.017+.0065*wr+.017*gs(gd,.34))+.010*rim
    P = np.stack([(s*.5)-(s<0)*.010*back*ss(0,-1,s), (y*lump)*e*(1+lop*s), z*lump*e-bend*s*s*.5+bend*.2],-1)
    def norm(P):
        du = np.gradient(P,axis=0); dv = np.roll(P,-1,1)-np.roll(P,1,1); n = np.cross(dv,du); L = np.linalg.norm(n,axis=-1,keepdims=True); return n/np.maximum(L,1e-9)
    n = norm(P); c = P.mean((0,1)); sg = np.sign(np.sum(n*(P-c),-1).mean()); n = n*sg
    P = P+n*h[...,None]*ss(0,.03,T)[...,None]*ss(0,.03,1-T)[...,None]
    cre = np.clip(gs(dc,.12)+.22*gs(dc,.36),0,1)*run
    mot = fbm(np.stack([T*4,np.sin(PH)*2.2,np.cos(PH)*2.2],-1)+seed*2.3,seed+71,4)
    A = np.stack([np.clip(cre,0,1), np.clip(germ,0,1), np.clip(.5+.5*(ridge-.55)*1.6+.18*f3,0,1)],-1)
    B = np.stack([T, np.clip(.5+mot*.9,0,1), np.clip(rim,0,1)],-1)
    idx = np.arange((nu+1)*nv).reshape(nu+1,nv); j2 = np.roll(idx,-1,1)
    F = np.stack([idx[:-1],idx[1:],j2[1:],j2[:-1]],-1).reshape(-1,4)
    if sg<0: F = F[:,::-1]
    m = mesh(f'k{seed}', P.reshape(-1,3), F, {'A':A.reshape(-1,3),'B':B.reshape(-1,3)})
    # brush: a tuft of fine hairs on the blunt end
    HV,HF = [],[]
    for _ in range(hairs):
        th, rad = r(0,6.283), math.sqrt(R.random())*.105
        yy, zz = math.cos(th)*rad*1.05, math.sin(th)*rad-bend*.3; b = Vector((.5-rad*rad*6-.010,yy,zz)); dr = Vector((1,yy*6+r(-.4,.4),zz*5+r(-.4,.4))).normalized()
        up = dr.orthogonal().normalized(); sd = dr.cross(up); l, w, cu, ph = r(.022,.062), r(.0007,.0012), r(-1.1,1.1), r(0,6.28); o = len(HV)
        bendv = up*math.cos(ph)+sd*math.sin(ph)
        for q_ in range(5):
            f = q_/4; c_ = b+dr*l*f+bendv*cu*l*f*f*.6; ww = w*(1-f*.85)
            for e_ in range(3): an = e_*2.094; HV.append(c_+up*math.cos(an)*ww+sd*math.sin(an)*ww)
            if q_<4:
                for e_ in range(3): x, y_ = o+q_*3+e_, o+q_*3+(e_+1)%3; HF.append((x,y_,y_+3,x+3))
    hm = bpy.data.meshes.new(f'h{seed}'); hm.from_pydata(HV,[],HF); hm.shade_smooth()
    return m, hm

def husk(seed, nu=300, nv=150):
    R = np.random.default_rng(seed+900); r = lambda a,b: R.uniform(a,b)
    W, D = r(.165,.205), r(.12,.18); curl = r(.7,1.25); tw = r(-.45,.45); p1, p2 = r(0,6), r(0,6); arch = r(.05,.15); side = r(-.2,.2)
    T,S = np.meshgrid(np.linspace(0,1,nu+1), np.linspace(-1,1,nv+1), indexing='ij'); as_ = np.abs(S)
    w = W*np.where(T<.38, .30+.70*np.sin(np.minimum(T/.38,1)*np.pi/2), np.maximum(0,1-np.maximum(0,(T-.38)/.62)**1.75)**.95)+.0035*(1-T*.6); rr = w/W; bow = np.sin(T*np.pi)
    edge = fbm(np.stack([T*9,np.sign(S)*3+seed,T*0],-1),seed+3,4)
    w = w*(1+.10*edge*as_**6)
    c1 = curl*np.where(S>0,1+side,1-side); an = S*(1.32+.70*c1*as_**2)
    y = np.sin(an)*w*(1-.12*c1*as_**2); z = (1-np.cos(an))*D*rr*.95
    z = z-.017*gs(S-.04,.07)*rr+.016*bow*fbm(np.stack([T*3.3,S*2.2,T*0+seed],-1),seed+9,3)*(.35+as_)
    z = z+.010*as_**3*np.sin(T*17+p1+S*2)*rr; y = y+.007*as_**3*np.sin(T*23+p2)*rr
    rib = (.5+.5*np.cos(S*23+.7*fbm(np.stack([T*3,S*2,T*0],-1),seed+13,2)))**5
    fibre = fbm(np.stack([T*5,S*26,T*0+seed],-1),seed+21,3); pap = fbm(np.stack([T*9,S*6,T*0+seed],-1),seed+25,4)
    z = z-.0042*rib*bow-.0022*fibre*bow+.0030*pap
    fr = np.where(T<.05,(1-T/.05)*(.020*fbm(np.stack([S*7,S*0,S*0+seed],-1),seed+31,3)-.02*S*S),0)
    x = T*1.02-.5-fr; z = z+arch*(T*2-1)**2-arch*.4+np.maximum(0,T-.9)*.5
    al = tw*(T-.5); zz = z-D*.5; P = np.stack([x, y*np.cos(al)-zz*np.sin(al), y*np.sin(al)+zz*np.cos(al)],-1)
    A = np.stack([rib, np.clip(.5+pap*.9,0,1), np.clip(.5+fibre*.9,0,1)],-1); B = np.stack([T, as_, np.clip(rr,0,1)],-1)
    m_ = nv+1; idx = np.arange((nu+1)*m_).reshape(nu+1,m_); F = np.stack([idx[:-1,:-1],idx[1:,:-1],idx[1:,1:],idx[:-1,1:]],-1).reshape(-1,4)
    return mesh(f'c{seed}', P.reshape(-1,3), F, {'A':A.reshape(-1,3),'B':B.reshape(-1,3)})

class N:
    """Small helper for wiring shader nodes."""
    def __init__(s, name): s.m = bpy.data.materials.new(name); s.m.use_nodes = True; s.t = s.m.node_tree; s.t.nodes.clear(); s.o = s.n('ShaderNodeOutputMaterial')
    def n(s, k, **i):
        x = s.t.nodes.new(k)
        for a,v in i.items(): setattr(x,a,v)
        return x
    def put(s, v, sock):
        if hasattr(v,'links'): s.t.links.new(v,sock)
        else: sock.default_value = v
    def attr(s, name):
        a = s.n('ShaderNodeAttribute',attribute_name=name); q = s.n('ShaderNodeSeparateColor'); s.put(a.outputs['Color'],q.inputs[0]); return q.outputs
    def math(s, op, a, b=0., c=0.):
        x = s.n('ShaderNodeMath',operation=op)
        for v,k in zip((a,b,c),x.inputs): s.put(v,k)
        return x.outputs[0]
    def ramp(s, v, a, b, c=0., d=1.):
        x = s.n('ShaderNodeMapRange',interpolation_type='SMOOTHSTEP'); 
        for q,k in zip((v,a,b,c,d),x.inputs): s.put(q,k)
        return x.outputs[0]
    def mix(s, f, a, b, mode='MIX'):
        x = s.n('ShaderNodeMix',data_type='RGBA',blend_type=mode); s.put(f,x.inputs[0]); s.put(a,x.inputs[6]); s.put(b,x.inputs[7]); return x.outputs[2]
rgb = lambda r,g,b: (r,g,b,1.)
def hexlin(h): c = [int(h[i:i+2],16)/255 for i in (1,3,5)]; return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)+(1.,)

def wheat_mat():
    g = N('wheat'); A = g.attr('A'); B = g.attr('B'); tone = g.n('ShaderNodeObjectInfo').outputs['Random']
    amber, honey, straw, deep = hexlin('#cf8428'), hexlin('#eca53a'), hexlin('#f7cf7c'), hexlin('#4a1f0a')
    c = g.mix(g.ramp(g.math('ADD',B[1],g.math('MULTIPLY',g.math('SUBTRACT',tone,.5),.55)),.10,.80), amber, honey)
    c = g.mix(g.math('MULTIPLY',g.ramp(B[1],.50,.95),.40), c, straw)
    c = g.mix(g.math('MULTIPLY',g.ramp(A[2],.58,.02),.46), c, hexlin('#a85a18'))         # valleys between the wrinkles
    c = g.mix(g.math('MULTIPLY',g.ramp(A[2],.62,1.0),.34), c, straw)                     # worn ridges
    c = g.mix(g.math('MULTIPLY',g.ramp(B[0],.80,1.0),.45), c, straw)
    c = g.mix(g.math('MULTIPLY',A[1],.55), c, hexlin('#dba95c')); c = g.mix(g.math('MULTIPLY',B[2],.45), c, hexlin('#9a5418'))
    c = g.mix(g.math('MULTIPLY',g.ramp(B[0],.05,.0),.75), c, hexlin('#6b3210'))
    c = g.mix(g.math('MULTIPLY',g.ramp(A[0],.12,.95),.92), c, deep)
    tc = g.n('ShaderNodeTexCoord').outputs['Object']; mp = g.n('ShaderNodeMapping'); g.put(tc,mp.inputs[0]); mp.inputs['Scale'].default_value = (22,95,95)
    nz = g.n('ShaderNodeTexNoise'); g.put(mp.outputs[0],nz.inputs['Vector']); nz.inputs['Scale'].default_value = 1.; nz.inputs['Detail'].default_value = 5.
    sp = g.n('ShaderNodeTexNoise'); g.put(tc,sp.inputs['Vector']); sp.inputs['Scale'].default_value = 26.; sp.inputs['Detail'].default_value = 3.
    c = g.mix(g.math('MULTIPLY',g.ramp(sp.outputs[0],.60,.72),.30), c, hexlin('#8a4512')); c = g.mix(.55, c, g.mix(nz.outputs[0], rgb(.62,.62,.62), rgb(1.22,1.22,1.22)), 'MULTIPLY')
    bp = g.n('ShaderNodeBump'); bp.inputs['Strength'].default_value = .34; bp.inputs['Distance'].default_value = .0030; g.put(nz.outputs[0],bp.inputs['Height'])
    p = g.n('ShaderNodeBsdfPrincipled'); i = p.inputs; g.put(c,i['Base Color']); g.put(bp.outputs[0],i['Normal'])
    g.put(g.math('ADD',.40,g.math('MULTIPLY',nz.outputs[0],.22)),i['Roughness']); i['IOR'].default_value = 1.46
    i['Subsurface Weight'].default_value = .38; i['Subsurface Radius'].default_value = (1.0,.36,.09); i['Subsurface Scale'].default_value = .085
    i['Coat Weight'].default_value = .16; i['Coat Roughness'].default_value = .30; i['Sheen Weight'].default_value = .10; i['Sheen Tint'].default_value = rgb(1,.85,.6)
    g.put(p.outputs[0],g.o.inputs[0]); return g.m
def hair_mat():
    g = N('hair'); p = g.n('ShaderNodeBsdfPrincipled'); p.inputs['Base Color'].default_value = hexlin('#f6e2b2'); p.inputs['Roughness'].default_value = .45; tr = g.n('ShaderNodeBsdfTranslucent'); tr.inputs[0].default_value = hexlin('#f6e2b2')
    mx = g.n('ShaderNodeMixShader'); mx.inputs[0].default_value = .45; g.put(p.outputs[0],mx.inputs[1]); g.put(tr.outputs[0],mx.inputs[2]); g.put(mx.outputs[0],g.o.inputs[0]); return g.m
def husk_mat():
    g = N('husk'); A = g.attr('A'); B = g.attr('B'); tone = g.n('ShaderNodeObjectInfo').outputs['Random']
    c = g.mix(g.ramp(g.math('ADD',A[1],g.math('MULTIPLY',g.math('SUBTRACT',tone,.5),.3)),.15,.8), hexlin('#e6cf9c'), hexlin('#fdf4dc'))
    c = g.mix(g.math('MULTIPLY',A[0],.42), c, hexlin('#c19a5c')); c = g.mix(g.math('MULTIPLY',g.ramp(A[2],.45,.05),.35), c, hexlin('#d0ac70'))
    c = g.mix(g.math('MULTIPLY',g.ramp(B[0],.12,.0),.55), c, hexlin('#8a5a2a')); c = g.mix(g.math('MULTIPLY',g.ramp(B[0],.88,1.),.45), c, hexlin('#9a6a34'))
    tc = g.n('ShaderNodeTexCoord').outputs['Object']; mp = g.n('ShaderNodeMapping'); g.put(tc,mp.inputs[0]); mp.inputs['Scale'].default_value = (12,150,150)
    nz = g.n('ShaderNodeTexNoise'); g.put(mp.outputs[0],nz.inputs['Vector']); nz.inputs['Scale'].default_value = 1.; nz.inputs['Detail'].default_value = 4.
    bp = g.n('ShaderNodeBump'); bp.inputs['Strength'].default_value = .30; bp.inputs['Distance'].default_value = .0025; g.put(nz.outputs[0],bp.inputs['Height'])
    p = g.n('ShaderNodeBsdfPrincipled'); g.put(c,p.inputs['Base Color']); p.inputs['Roughness'].default_value = .46; p.inputs['Coat Weight'].default_value = .12; p.inputs['Coat Roughness'].default_value = .28; g.put(bp.outputs[0],p.inputs['Normal'])
    tr = g.n('ShaderNodeBsdfTranslucent'); g.put(g.mix(1.,c,rgb(1.,.93,.80),'MULTIPLY'),tr.inputs[0]); g.put(bp.outputs[0],tr.inputs['Normal']); mx = g.n('ShaderNodeMixShader'); g.put(g.math('SUBTRACT',.46,g.math('MULTIPLY',A[0],.25)),mx.inputs[0])
    g.put(p.outputs[0],mx.inputs[1]); g.put(tr.outputs[0],mx.inputs[2])
    # the rim is thin enough to see through
    cl = g.n('ShaderNodeBsdfTransparent'); m2 = g.n('ShaderNodeMixShader'); g.put(g.math('MULTIPLY',g.ramp(B[1],.62,1.0),g.math('SUBTRACT',.34,g.math('MULTIPLY',A[0],.22))),m2.inputs[0]); g.put(mx.outputs[0],m2.inputs[1]); g.put(cl.outputs[0],m2.inputs[2]); g.put(m2.outputs[0],g.o.inputs[0]); return g.m

class Studio:
    def __init__(s, field=None, samples=64):
        bpy.ops.wm.read_factory_settings(use_empty=True); s.sc = sc = bpy.context.scene; sc.render.engine = 'CYCLES'; c = sc.cycles; c.device = 'CPU'; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = .015
        c.use_denoising = True; c.denoising_input_passes = 'RGB_ALBEDO_NORMAL'; c.max_bounces = 8; c.diffuse_bounces = 4; c.transparent_max_bounces = 8; c.caustics_reflective = c.caustics_refractive = False
        sc.render.film_transparent = True; sc.view_settings.view_transform = 'Standard'; sc.view_settings.look = 'None'; sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'; sc.render.image_settings.color_depth = '16'; sc.render.use_persistent_data = True
        s.mats = dict(wheat=wheat_mat(), husk=husk_mat(), hair=hair_mat()); s.cache = {}; s.field = field
        w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; bg = w.node_tree.nodes['Background']; bg.inputs[0].default_value = (.80,.88,1,1); bg.inputs[1].default_value = .42
        def area(p, size, e, col, spread=math.pi):
            L = bpy.data.lights.new('l','AREA'); L.energy = e; L.color = col; L.size = size; L.spread = spread; o = bpy.data.objects.new('l',L); o.location = p; o.rotation_euler = (-Vector(p)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o); return o
        su = bpy.data.lights.new('sun','SUN'); su.energy = 4.1; su.angle = math.radians(4.2); su.color = (1,.925,.80); o = bpy.data.objects.new('sun',su); o.rotation_euler = Vector((.70,-.62,-.72)).to_track_quat('-Z','Y').to_euler(); sc.collection.objects.link(o)
        cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; s.cam = bpy.data.objects.new('c',cam); s.cam.location = (0,0,20); sc.collection.objects.link(s.cam); sc.camera = s.cam
        pm = N('paper'); d = pm.n('ShaderNodeBsdfDiffuse'); d.inputs[0].default_value = hexlin(field or '#d9c3b4'); pm.put(d.outputs[0],pm.o.inputs[0])
        me = bpy.data.meshes.new('p'); me.from_pydata([(-60,-60,0),(60,-60,0),(60,60,0),(-60,60,0)],[],[(0,1,2,3)]); s.paper = bpy.data.objects.new('p',me); me.materials.append(pm.m); s.paper.is_shadow_catcher = True; sc.collection.objects.link(s.paper); s.objs = []
    def add(s, kind, seed, rot=(0,0,0), loc=(0,0,None), size=1.):
        key = (kind,seed)
        if key not in s.cache:
            if kind=='wheat': m,h = kernel(seed); m.materials.append(s.mats['wheat']); h.materials.append(s.mats['hair']); s.cache[key] = (m,h)
            else: m = husk(seed); m.materials.append(s.mats['husk']); s.cache[key] = (m,)
        q = rot if isinstance(rot,Matrix) else (Matrix.Rotation(rot[2],3,'Z')@Matrix.Rotation(rot[1],3,'Y')@Matrix.Rotation(rot[0],3,'X'))
        m = s.cache[key][0]; co = np.empty(len(m.vertices)*3,np.float32); m.vertices.foreach_get('co',co); zz = co.reshape(-1,3)@np.array(q)[2]
        z = -zz.min()*size if loc[2] is None else loc[2]
        for me in s.cache[key]:
            o = bpy.data.objects.new(me.name,me); o.matrix_world = Matrix.Translation((loc[0],loc[1],z))@(q.to_4x4())@Matrix.Scale(size,4); s.sc.collection.objects.link(o); s.objs.append(o)
        return z
    def clear(s):
        for o in s.objs: bpy.data.objects.remove(o)
        s.objs = []
    def shot(s, path, w, h, width_units, samples=None, center=(0,0)):
        r = s.sc.render; r.resolution_x, r.resolution_y, r.resolution_percentage = w,h,100; s.cam.data.ortho_scale = width_units if w>=h else width_units*h/w; s.cam.location = (center[0],center[1],20)
        if samples: s.sc.cycles.samples = samples
        r.filepath = path; bpy.ops.render.render(write_still=True)
