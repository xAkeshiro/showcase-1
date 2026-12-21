# Source for the /v3 hero and closing renders and the emblem model (Blender 5, Cycles).
# python scene.py w=2560 spp=48 mode=back|fore|full|sil|export  -> ./out
import bpy, bmesh, math, random, sys, json, os
import numpy as np
from mathutils import Vector, Matrix, noise, Euler
OUT=os.path.join(os.path.dirname(os.path.abspath(__file__)),'out')
args=dict(a.split('=') for a in sys.argv[1:] if '=' in a)
W=int(args.get('w',960)); H=int(W*9/16); SPP=int(args.get('spp',24)); MODE=args.get('mode','full')
bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene; random.seed(7)
def lin(h):
    h=h.lstrip('#'); c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c)
FOG=lin('#CDD1D6'); SKYT=lin('#B4BAC2')
# ---------- materials with analytic fog (distance + height) ----------
def mat(name,base,rough=.7,metal=0,near=30,far=420,fmax=1.0,bump=0,bscale=1.0,var=0.0,low=0.55,hfall=16.0):
    m=bpy.data.materials.new(name); m.use_nodes=True; nt=m.node_tree; n=nt.nodes; l=nt.links; n.clear()
    out=n.new('ShaderNodeOutputMaterial'); bs=n.new('ShaderNodeBsdfPrincipled'); em=n.new('ShaderNodeEmission'); mix=n.new('ShaderNodeMixShader')
    bs.inputs['Base Color'].default_value=(*base,1); bs.inputs['Roughness'].default_value=rough; bs.inputs['Metallic'].default_value=metal
    em.inputs['Color'].default_value=(*FOG,1)
    cam=n.new('ShaderNodeCameraData'); mr=n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=near; mr.inputs['From Max'].default_value=far; mr.inputs['To Max'].default_value=1
    l.new(cam.outputs['View Distance'],mr.inputs['Value'])
    p=n.new('ShaderNodeMath'); p.operation='POWER'; p.inputs[1].default_value=.62; l.new(mr.outputs[0],p.inputs[0])
    geo=n.new('ShaderNodeNewGeometry'); sep=n.new('ShaderNodeSeparateXYZ'); l.new(geo.outputs['Position'],sep.inputs[0])
    # low fog: exp(-z/hfall)*low*distfactor
    d=n.new('ShaderNodeMath'); d.operation='DIVIDE'; d.inputs[1].default_value=-hfall; l.new(sep.outputs['Z'],d.inputs[0])
    e=n.new('ShaderNodeMath'); e.operation='EXPONENT'; l.new(d.outputs[0],e.inputs[0])
    c=n.new('ShaderNodeClamp'); l.new(e.outputs[0],c.inputs[0])
    dn=n.new('ShaderNodeMapRange'); dn.inputs['From Min'].default_value=near*.6; dn.inputs['From Max'].default_value=far*.35; l.new(cam.outputs['View Distance'],dn.inputs['Value'])
    k=n.new('ShaderNodeMath'); k.operation='MULTIPLY'; l.new(c.outputs[0],k.inputs[0]); l.new(dn.outputs[0],k.inputs[1])
    k2=n.new('ShaderNodeMath'); k2.operation='MULTIPLY'; k2.inputs[1].default_value=low; l.new(k.outputs[0],k2.inputs[0])
    # 1-(1-a)(1-b)
    s1=n.new('ShaderNodeMath'); s1.operation='SUBTRACT'; s1.inputs[0].default_value=1; l.new(p.outputs[0],s1.inputs[1])
    s2=n.new('ShaderNodeMath'); s2.operation='SUBTRACT'; s2.inputs[0].default_value=1; l.new(k2.outputs[0],s2.inputs[1])
    mm=n.new('ShaderNodeMath'); mm.operation='MULTIPLY'; l.new(s1.outputs[0],mm.inputs[0]); l.new(s2.outputs[0],mm.inputs[1])
    s3=n.new('ShaderNodeMath'); s3.operation='SUBTRACT'; s3.inputs[0].default_value=1; l.new(mm.outputs[0],s3.inputs[1])
    s4=n.new('ShaderNodeMath'); s4.operation='MULTIPLY'; s4.inputs[1].default_value=fmax; l.new(s3.outputs[0],s4.inputs[0])
    l.new(s4.outputs[0],mix.inputs[0]); l.new(bs.outputs[0],mix.inputs[1]); l.new(em.outputs[0],mix.inputs[2]); l.new(mix.outputs[0],out.inputs[0])
    if bump or var:
        tc=n.new('ShaderNodeNewGeometry'); nz=n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=bscale; nz.inputs['Detail'].default_value=9; nz.inputs['Roughness'].default_value=.62
        l.new(tc.outputs['Position'],nz.inputs['Vector'])
        if bump:
            b=n.new('ShaderNodeBump'); b.inputs['Strength'].default_value=bump; b.inputs['Distance'].default_value=.4; l.new(nz.outputs[0],b.inputs['Height']); l.new(b.outputs[0],bs.inputs['Normal'])
        if var:
            r=n.new('ShaderNodeMapRange'); r.inputs['From Min'].default_value=.3; r.inputs['From Max'].default_value=.72; r.inputs['To Min'].default_value=1-var; r.inputs['To Max'].default_value=1+var; l.new(nz.outputs[0],r.inputs['Value'])
            vm=n.new('ShaderNodeVectorMath'); vm.operation='SCALE'; vm.inputs[0].default_value=base; l.new(r.outputs[0],vm.inputs['Scale']); l.new(vm.outputs[0],bs.inputs['Base Color'])
    return m
def obj(name,bm,m=None,smooth=False):
    me=bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new(name,me); sc.collection.objects.link(o)
    if m: me.materials.append(m)
    if smooth:
        for p in me.polygons: p.use_smooth=True
    return o
def bevel(o,w,seg=2,ang=.6):
    md=o.modifiers.new('b','BEVEL'); md.width=w; md.segments=seg; md.limit_method='ANGLE'; md.angle_limit=ang; md.harden_normals=False
def box(bm,c,s,rot=None,taper=1.0):
    r=bmesh.ops.create_cube(bm,size=1); vs=r['verts']
    for v in vs:
        t=taper if v.co.z>0 else 1
        v.co=Vector((v.co.x*s[0]*t,v.co.y*s[1]*t,v.co.z*s[2]))
        if rot: v.co=rot@v.co
        v.co+=Vector(c)
    return vs
# ---------- emblem ----------
R=12.6; EC=Vector((19.6,62,17.6))
def star_bm(r=1.0,ri=.42,apex=.30,rim=.045):
    bm=bmesh.new(); ring=[]
    for i in range(10):
        a=math.pi/2+i*math.pi/5; rr=r if i%2==0 else ri; ring.append((rr*math.cos(a),rr*math.sin(a)))
    F=[bm.verts.new((x,-rim,z)) for x,z in ring]; B=[bm.verts.new((x,rim,z)) for x,z in ring]
    f=bm.verts.new((0,-apex,0)); b=bm.verts.new((0,apex,0))
    for i in range(10):
        j=(i+1)%10; bm.faces.new((f,F[j],F[i])); bm.faces.new((b,B[i],B[j])); bm.faces.new((F[i],F[j],B[j],B[i]))
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces); return bm
def shard_split(bm,planes):
    parts=[bm]
    for co,no in planes:
        new=[]
        for p in parts:
            for sgn in (1,-1):
                q=p.copy(); g=q.verts[:]+q.edges[:]+q.faces[:]
                r=bmesh.ops.bisect_plane(q,geom=g,plane_co=co,plane_no=Vector(no)*sgn,clear_outer=True)
                ed=[e for e in q.edges if e.is_boundary]
                if ed: bmesh.ops.holes_fill(q,edges=ed,sides=0)
                if len(q.faces)>3: bmesh.ops.recalc_face_normals(q,faces=q.faces); new.append(q)
                else: q.free()
            p.free()
        parts=new
    return parts
def make_emblem(ms,mf):
    root=bpy.data.objects.new('emblem',None); sc.collection.objects.link(root); root.location=EC
    star=bpy.data.objects.new('star',None); sc.collection.objects.link(star); star.parent=root
    parts=shard_split(star_bm(),[((-.10,0,.05),(1,.12,.42)),((.22,0,-.30),(.35,-.1,1))])
    for i,p in enumerate(parts):
        c=sum((v.co for v in p.verts),Vector())/len(p.verts)
        o=obj(f'star_{i}',p,ms); o.parent=star; s=.50*R; o.scale=(s,s,s)
        o.location=c.normalized()*(.018+.02*i)*s; bevel(o,.0045,2,.3)
    def frame(name,half,bar,dep,rz,offs,chunks):
        g=bpy.data.objects.new(name,None); sc.collection.objects.link(g); g.parent=root; g.location=offs; g.rotation_euler=(0,rz,0)
        bm=bmesh.new()
        L=half; 
        for k in range(4):
            rot=Matrix.Rotation(k*math.pi/2,3,'Y')
            # each side split in segments with seams; some missing
            n=6; x0=-L-bar/2; x1=L-bar/2; seg=(x1-x0)/n
            for i in range(n):
                if (k,i) in chunks: continue
                gap=.012*L; c=Vector((x0+seg*(i+.5),0,L)); s=(seg-gap,dep*(1.0 if i%2 else .88),bar*(1.0 if (i+k)%3 else .90))
                box(bm,rot@c,s,rot)
                for sy in(-1,1):
                    q=c+Vector((0,sy*s[1]/2,0)); 
                    box(bm,rot@q,(s[0]*.72,dep*.10,bar*.50),rot)
                    if (i+k)%2==0:
                        for u in(-.22,0,.22): box(bm,rot@(q+Vector((u*s[0],sy*dep*.05,0))),(s[0]*.10,dep*.08,bar*.30),rot)
                    else: box(bm,rot@(q+Vector((s[0]*.2,sy*dep*.05,bar*.1))),(s[0]*.22,dep*.09,bar*.10),rot)
                if (i*3+k)%4==1: box(bm,rot@(c+Vector((seg*.2,0,bar*.75))),(bar*.10,bar*.10,bar*random.uniform(.6,1.5)),rot)
                if (i+k)%3==2: box(bm,rot@(c-Vector((0,0,bar*.62))),(seg*.5,dep*.30,bar*.18),rot)
            # inner continuous rail
            box(bm,rot@Vector((0,0,L)),(2*L*(0.98),dep*.45,bar*.55),rot) if not any(c[0]==k for c in chunks) else box(bm,rot@Vector((-L*.42,0,L)),(L*1.1,dep*.4,bar*.5),rot)
        o=obj(name+'_m',bm,mf); o.parent=g; bevel(o,.05,2,.5)
        # debris drifting from the break
        bm=bmesh.new()
        for (k,i) in chunks:
            rot=Matrix.Rotation(k*math.pi/2,3,'Y'); x0=-L-bar/2; seg=2*L/6
            for j in range(9):
                c=rot@Vector((x0+seg*(i+.5)+random.uniform(-.5,.5)*seg,random.uniform(-1,1)*dep*1.4,L+random.uniform(-.6,1.8)*bar))
                s=bar*random.uniform(.10,.36); e=Euler([random.uniform(0,3) for _ in range(3)]).to_matrix()
                vs=box(bm,(0,0,0),(s,s*random.uniform(.5,1),s*random.uniform(.6,1.5)),e,random.uniform(.5,1))
                for v in vs: v.co+=c
        o=obj(name+'_d',bm,mf); o.parent=g; bevel(o,.03,1,.5)
        return g
    f1=frame('frameA',.86*R,.105*R,.13*R,math.radians(9),(0,.10*R,0),{(0,4),(0,5)})
    f2=frame('frameB',.60*R,.060*R,.09*R,math.radians(45+7),(0,-.06*R,0),{(2,1)})
    return root
# ---------- scenery ----------
def mountains(m,y,h,seed,x0=-420,x1=420,rough=.9,depth=60):
    nx,ny=360,34; bm=bmesh.new(); g=[]
    for j in range(ny):
        row=[]
        for i in range(nx):
            x=x0+(x1-x0)*i/(nx-1); yy=y+depth*(j/(ny-1)-.5)
            env=max(0,1-abs(j/(ny-1)-.5)*2)**.8
            p=Vector((x*.0085+seed*13.1,yy*.0085,seed)); r=noise.ridged_multi_fractal(p,.95,2.1,7,.95,2.0,noise_basis='PERLIN_ORIGINAL')
            big=.5+.5*noise.noise(Vector((x*.0045+seed*3.7,seed,0)))
            row.append(bm.verts.new((x,yy,-3+h*env*(.18+.62*big*r+.12*r))))
        g.append(row)
    for j in range(ny-1):
        for i in range(nx-1): bm.faces.new((g[j][i],g[j][i+1],g[j+1][i+1],g[j+1][i]))
    return obj(f'mtn{seed}',bm,m,True)
def curve_poly(bm,pts,rad,seg=6):
    pass
def tube(bm,a,b,r,seg=5):
    a=Vector(a);b=Vector(b);d=b-a;L=d.length
    if L<1e-5:return
    q=d.to_track_quat('Z','Y').to_matrix().to_4x4(); M=Matrix.Translation((a+b)/2)@q
    bmesh.ops.create_cone(bm,cap_ends=True,segments=seg,radius1=r,radius2=r,depth=L,matrix=M)
def torii(m,loc,s,rz,tilt=(0,0),sink=0):
    bm=bmesh.new(); h=1.0; w=.62
    for sx in(-1,1):
        a=Vector((sx*(w+.055),0,-.25)); b=Vector((sx*(w-.02),0,h*.93)); d=b-a
        q=d.to_track_quat('Z','Y').to_matrix().to_4x4()
        bmesh.ops.create_cone(bm,cap_ends=True,segments=28,radius1=.066,radius2=.054,depth=d.length,matrix=Matrix.Translation((a+b)/2)@q)
        # support legs (ryobu style)
        for sy in(-1,1):
            tube(bm,(sx*(w+.035),sy*.24,-.25),(sx*(w+.02),sy*.21,h*.50),.030,16)
            box(bm,(sx*(w+.025),0,h*.40),(.035,.52,.045))
    box(bm,(0,0,h*.70),(2*w+.34,.055,.085)); box(bm,(0,0,h*.80),(.085,.05,.12))
    # shimaki + kasagi with upward sweep
    n=28
    for (z,th,dep,half) in((h*.93,.075,.12,w+.22),(h*1.005,.075,.17,w+.33)):
        prev=None
        for i in range(n+1):
            t=-1+2*i/n; x=t*half; lift=.085*abs(t)**2.6; e=.03*abs(t)**6
            ring=[bm.verts.new((x+ (e if t>0 else -e)*(1 if zz>0 else 0),yy*dep/2,z+lift+zz*th/2)) for yy,zz in((-1,-1),(1,-1),(1.12,1),(-1.12,1))]
            if prev:
                for k in range(4): bm.faces.new((prev[k],prev[(k+1)%4],ring[(k+1)%4],ring[k]))
            else: bm.faces.new(ring[::-1])
            prev=ring
        bm.faces.new(prev)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    o=obj('torii',bm,m); o.scale=(s,s,s); o.location=(loc[0],loc[1],loc[2]-sink); o.rotation_euler=(tilt[0],tilt[1],rz); bevel(o,.006,2,.6)
    return o
def pagoda(m,loc,s,tiers=7,broken=2,tilt=0):
    bm=bmesh.new(); z=0; w=1.0
    for t in range(tiers):
        hh=.62*(1-.035*t); box(bm,(0,0,z+hh/2),(w,w,hh)); 
        for sx in(-1,1):
            for sy in(-1,1): box(bm,(sx*w*.5,sy*w*.5,z+hh/2),(.07,.07,hh))
        z+=hh
        ew=w*1.62; n=12; top=w*.86
        for (a,b) in(((1,0),(0,1)),((0,1),(-1,0)),((-1,0),(0,-1)),((0,-1),(1,0))):
            ax=Vector((a[0],a[1],0)); tx=Vector((-a[1],a[0],0)); rows=[]
            for j in range(6):
                v=j/5; half=(ew*(1-v)+top*v)/2; row=[]
                for i in range(n+1):
                    u=-1+2*i/n; lift=.20*(abs(u)**3)*(1-v)**2; zz=z+.05+.30*(v**1.7)+lift
                    row.append(bm.verts.new(ax*half+tx*u*half+Vector((0,0,zz))))
                rows.append(row)
            for j in range(5):
                for i in range(n): bm.faces.new((rows[j][i],rows[j][i+1],rows[j+1][i+1],rows[j+1][i]))
            # underside
            und=[bm.verts.new(v.co-Vector((0,0,.07))) for v in rows[0]]; inn=[bm.verts.new(ax*w*.5+tx*(-1+2*i/n)*w*.5+Vector((0,0,z-.04))) for i in range(n+1)]
            for i in range(n): bm.faces.new((rows[0][i+1],rows[0][i],und[i],und[i+1])); bm.faces.new((und[i+1],und[i],inn[i],inn[i+1]))
        z+=.33; w*=.90
        if t==tiers-1-broken: break
    # broken crown
    for i in range(16): 
        e=Euler([random.uniform(-.7,.7) for _ in range(3)]).to_matrix(); box(bm,(random.uniform(-.5,.5)*w,random.uniform(-.5,.5)*w,z+random.uniform(-.1,.35)),(.05,.05,random.uniform(.4,1.3)),e)
    o=obj('pagoda',bm,m); o.scale=(s,s,s); o.location=loc; o.rotation_euler=(tilt,tilt*.6,.5); return o
def pylon(m,loc,s,rz=0,arms=3,tilt=0):
    bm=bmesh.new(); H=1.0; lv=[0,.16,.31,.45,.57,.68,.78,.87,.95,1.0]; wf=lambda z:.115*(1-z)**1.25+.013; r=.0034
    P=[[Vector((sx*wf(z),sy*wf(z),z)) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))] for z in lv]
    for a,b in zip(P,P[1:]):
        for k in range(4): tube(bm,a[k],b[k],r*1.25,4); tube(bm,a[k],b[(k+1)%4],r*.7,4); tube(bm,a[(k+1)%4],b[k],r*.7,4); tube(bm,b[k],b[(k+1)%4],r*.7,4)
    tips=[]
    for i in range(arms):
        z=.93-.125*i; L=.17+.035*i
        for sx in(-1,1):
            tip=Vector((sx*L,0,z)); tips.append(tip.copy())
            for sy in(-1,1): tube(bm,(sx*wf(z),sy*wf(z),z),tip,r*.8,4); tube(bm,(sx*wf(z),sy*wf(z),z+.045),tip,r*.8,4)
            tube(bm,tip,tip-Vector((0,0,.028)),r*1.3,5)
    o=obj('pylon',bm,m); o.scale=(s,s,s); o.location=loc; o.rotation_euler=(0,tilt,rz); bpy.context.view_layer.update()
    return [o.matrix_world@(t-Vector((0,0,.028))) for t in tips]
def cables(m,A,B,sag,r=.05):
    bm=bmesh.new()
    for a,b in zip(A,B):
        prev=None
        for i in range(25):
            t=i/24; p=a.lerp(b,t); p.z-=sag*4*t*(1-t)
            if prev is not None: tube(bm,prev,p,r,4)
            prev=p
    return obj('cable',bm,m)
def building(m,loc,s,tilt,seed):
    rnd=random.Random(seed); bm=bmesh.new(); w,d,h=s; fl=int(h/3.4); nb=max(3,int(w/3.2))
    box(bm,(0,0,h/2-4),(w*.94,d*.94,h))
    for f in range(fl):
        if f>fl-4 and rnd.random()<.5: continue
        box(bm,(0,0,f*3.4-2),(w,d,.55))
    for i in range(nb+1): 
        hh=h*(1 if rnd.random()>.35 else rnd.uniform(.72,.97)); x=-w/2+w*i/nb; box(bm,(x,-d/2,hh/2-4),(.5,.5,hh)); box(bm,(x,d/2,hh/2-4),(.5,.5,hh))
    for i in range(10): box(bm,(rnd.uniform(-w/2,w/2),rnd.uniform(-d/2,d/2),h-3+rnd.uniform(0,3)),(.18,.18,rnd.uniform(2,6)),Euler((rnd.uniform(-.4,.4),rnd.uniform(-.4,.4),0)).to_matrix())
    o=obj('bldg',bm,m); o.location=loc; o.rotation_euler=(tilt[0],tilt[1],rnd.uniform(-.4,.4)); return o
def figure(m,loc,s):
    # hooded traveller seen from behind: cloak, hood, long case on the back, staff
    bm=bmesh.new()
    prof=[(0,.27,.17),(.35,.235,.15),(.75,.20,.13),(1.05,.19,.12),(1.28,.215,.125),(1.40,.17,.11),(1.46,.10,.09)]
    prev=None
    for z,rx,ry in prof:
        ring=[bm.verts.new((rx*math.cos(a)*(1+.05*math.sin(5*a+z*3)),ry*math.sin(a),z)) for a in [2*math.pi*k/20 for k in range(20)]]
        if prev:
            for k in range(20): bm.faces.new((prev[k],prev[(k+1)%20],ring[(k+1)%20],ring[k]))
        prev=ring
    bmesh.ops.create_uvsphere(bm,u_segments=16,v_segments=12,radius=.125,matrix=Matrix.Translation((0,.01,1.58))@Matrix.Diagonal((.92,1.05,1.12,1)))
    box(bm,(.05,-.19,1.0),(.17,.10,.95),Euler((0,.32,0)).to_matrix())
    tube(bm,(.33,.05,0),(.30,.05,1.75),.014,8)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces)
    o=obj('figure',bm,m,True); o.scale=(s,s,s); o.location=loc; o.rotation_euler=(0,0,-.25); return o
# ---------- build ----------
INK=lin('#0b0c0e')
mStar=mat('star',lin('#08090b'),.28,.0,60,520,.8,bump=.10,bscale=.9,low=.35,hfall=9)
mFrame=mat('frame',lin('#33363b'),.72,.0,55,430,.9,bump=.5,bscale=1.1,var=.5,low=.4,hfall=9)
mGate=mat('gate',(0.0,0.0,1.0),.5,0,38,700,.42,bump=.28,bscale=1.6,var=.14,low=.16,hfall=1.6)
mDark=mat('dark',lin('#24272b'),.8,0,26,330,.97,bump=.5,bscale=.8,var=.35,low=.8,hfall=9)
mFar=mat('far',lin('#2a2e34'),.9,0,40,300,.965,bump=.3,bscale=.4,var=.3,low=.9,hfall=14)
mM=[mat(f'm{i}',lin('#2b3038'),.95,0,60,f,.985,low=.98,hfall=h) for i,(f,h) in enumerate([(430,26),(520,34),(640,46)])]
mFig=mat('fig',lin('#0c0d10'),.85,0,30,500,.5,low=.1,hfall=1)
mWater=mat('water',lin('#59626c'),.07,0,10,190,.985,bump=.0,low=0)
nt=mWater.node_tree; bs=[n for n in nt.nodes if n.type=='BSDF_PRINCIPLED'][0]
geo=nt.nodes.new('ShaderNodeNewGeometry'); mp=nt.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(.32,1.15,1); nz=nt.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=.75; nz.inputs['Detail'].default_value=4; bp=nt.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.10; bp.inputs['Distance'].default_value=.35
nt.links.new(geo.outputs['Position'],mp.inputs[0]); nt.links.new(mp.outputs[0],nz.inputs['Vector']); nt.links.new(nz.outputs[0],bp.inputs['Height']); nt.links.new(bp.outputs[0],bs.inputs['Normal'])
bs.inputs['Specular IOR Level'].default_value=.9
bm=bmesh.new(); bmesh.ops.create_grid(bm,x_segments=1,y_segments=1,size=900); water=obj('water',bm,mWater); water.location=(0,600,0)
BACK=[];FORE=[]
em=make_emblem(mStar,mFrame)
emb=[o for o in sc.objects if o==em or o.parent==em or (o.parent and o.parent.parent==em)]
BACK+=[mountains(mM[0],210,62,3),mountains(mM[1],300,112,5),mountains(mM[2],420,190,9,-620,620)]
BACK.append(pagoda(mDark,(59,126,-1.2),6.2,8,2,.045)); BACK.append(pagoda(mFar,(-66,190,-2),6.0,6,1,-.03))
for i,(x,y,w,d,h,tx,ty) in enumerate([(-96,170,20,14,54,.02,.07),(-122,176,16,14,38,0,-.05),(-40,215,17,14,66,.03,-.03),(-22,225,13,12,40,0,.12),(92,205,20,16,74,.02,-.06),(116,190,15,13,46,.03,.05),(-142,200,22,16,70,0,.02)]): BACK.append(building(mFar,(x,y,0),(w,d,h),(tx,ty),i))
P1=pylon(mDark,(-46,112,-1),36,.35); P2=pylon(mDark,(-20,176,-1),38,.35,tilt=.03); P3=pylon(mFar,(6,260,-1),40,.35)
P0=[p+Vector((-46,-62,8)) for p in P1]
cables(mDark,P0,P1,5,.055); cables(mDark,P1,P2,6,.05); cables(mFar,P2,P3,6,.05)
BACK+=[o for o in sc.objects if o.name.startswith(('pylon','cable'))]
FORE.append(torii(mGate,(5.7,40,0),6.5,.20,(-.012,.020),.8))
# jetty of broken slabs with the traveller
bm=bmesh.new()
for i in range(9):
    e=Euler((random.uniform(-.05,.05),random.uniform(-.05,.05),random.uniform(-.12,.12))).to_matrix(); box(bm,(0.2+i*.02+random.uniform(-.12,.12),13.2+i*1.55,.10-.035*i+random.uniform(-.03,.05)),(1.9+random.uniform(-.3,.3),1.42,.26),e)
for i in range(26): 
    e=Euler([random.uniform(0,3) for _ in range(3)]).to_matrix(); s=random.uniform(.08,.42); box(bm,(0.2+random.uniform(-2.6,2.6),12+random.uniform(0,15),-.02),(s,s*.7,s*.6),e,.8)
o=obj('jetty',bm,mat('slab',lin('#3a3e44'),.75,0,20,320,.9,bump=.6,bscale=2.2,var=.4,low=.25,hfall=1.5)); bevel(o,.03,2); FORE.append(o)
FORE.append(figure(mFig,(.35,20.4,.12),1.0))
# ---------- light / world / camera ----------
w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; nt=w.node_tree; bg=nt.nodes['Background']
tc=nt.nodes.new('ShaderNodeTexCoord'); sp=nt.nodes.new('ShaderNodeSeparateXYZ'); rp=nt.nodes.new('ShaderNodeValToRGB'); nt.links.new(tc.outputs['Generated'],sp.inputs[0]); nt.links.new(sp.outputs['Z'],rp.inputs[0]); nt.links.new(rp.outputs[0],bg.inputs[0])
rp.color_ramp.elements[0].position=.02; rp.color_ramp.elements[0].color=(*FOG,1); rp.color_ramp.elements[1].position=.62; rp.color_ramp.elements[1].color=(*SKYT,1)
e=rp.color_ramp.elements.new(.24); e.color=(*lin('#D9DCE0'),1); bg.inputs[1].default_value=1.0
sun=bpy.data.lights.new('sun','SUN'); sun.energy=2.6; sun.angle=.12; sun.color=(1,.97,.92); so=bpy.data.objects.new('sun',sun); sc.collection.objects.link(so); so.rotation_euler=(math.radians(52),0,math.radians(-38))
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); sc.collection.objects.link(co); sc.camera=co
cam.sensor_width=36; cam.lens=31; co.location=(0,0,2.6); co.rotation_euler=(math.radians(90+9.5),0,math.radians(-3.0)); cam.clip_end=3000
sc.render.engine='CYCLES'; cy=sc.cycles; cy.device='CPU'; cy.samples=SPP; cy.use_denoising=True; cy.denoiser='OPENIMAGEDENOISE'; cy.max_bounces=5; cy.use_adaptive_sampling=True
sc.render.resolution_x=W; sc.render.resolution_y=H; sc.view_settings.view_transform='Standard'; sc.render.threads_mode='AUTO'
sc.render.image_settings.file_format='PNG'
def render(name): sc.render.filepath=os.path.join(OUT,name); bpy.ops.render.render(write_still=True); print('RENDERED',name)
def vis(objs,cam_=None,hide=None):
    for o in objs:
        if cam_ is not None: o.visible_camera=cam_
        if hide is not None: o.hide_render=hide
if __name__=='__main__':
    if MODE=='full': render('full.png')
    if MODE=='back': vis(emb,hide=True); vis(FORE,hide=False); vis(FORE,cam_=False); render('back.png')
    if MODE=='fore':
        vis(emb,hide=True); vis(BACK,hide=True); water.is_holdout=True; sc.render.film_transparent=True; sc.render.image_settings.color_mode='RGBA'; render('fore.png')
    if MODE=='sil':
        T=[o for o in FORE if o.name=='torii'][0]; T.location=(0,40,-.5); T.rotation_euler=(0,.012,0); T.scale=(7.4,)*3
        em.location=(0,62,24.5); em.scale=(.80,)*3
        for o in FORE:
            if o.name.startswith('jetty'): o.hide_render=True
            if o.name.startswith('figure'): o.location=(-.4,30,0)
        for o in list(sc.objects):
            if o.name.startswith(('pylon','cable')): o.hide_render=True
        A=pylon(mDark,(-52,80,-.5),40,.25); B=pylon(mDark,(-34,132,-.5),40,.25,tilt=.04); C=pylon(mDark,(46,92,-.5),38,-.3); D=pylon(mDark,(33,150,-.5),38,-.3)
        cables(mDark,[p+Vector((-40,-60,6)) for p in A],A,5,.06); cables(mDark,A,B,5,.07); cables(mDark,[p+Vector((44,-60,6)) for p in C],C,5,.06); cables(mDark,C,D,5,.07)
        co.location=(0,0,1.1); co.rotation_euler=(math.radians(90+15.2),0,0); cam.lens=32
        blk=bpy.data.materials.new('blk'); blk.use_nodes=True; n=blk.node_tree; n.nodes.clear(); e=n.nodes.new('ShaderNodeEmission'); e.inputs[0].default_value=(0,0,0,1); u=n.nodes.new('ShaderNodeOutputMaterial'); n.links.new(e.outputs[0],u.inputs[0])
        for o in sc.objects:
            if o.type=='MESH': o.data.materials.clear(); o.data.materials.append(blk)
        for o in BACK:
            if o.name.startswith(('mtn','bldg','pagoda')): o.hide_render=True
        sc.render.film_transparent=True; sc.render.image_settings.color_mode='RGBA'; render('sil.png')

    if MODE=='export':
        for o in emb:
            for m in o.modifiers:
                if m.type=='BEVEL': m.segments=1
        bpy.context.view_layer.update()
        dg=bpy.context.evaluated_depsgraph_get()
        info=dict(emblem=list(EC),R=R,cam=list(co.location),rot=list(co.rotation_euler),lens=cam.lens,sensor=36,waterZ=0)
        json.dump(info,open(os.path.join(OUT,'cam.json'),'w'))
        em.location=(0,0,0); keep=set(emb)
        for o in list(sc.objects):
            if o not in keep: bpy.data.objects.remove(o)
        for o in sc.objects: o.select_set(True)
        for o in sc.objects:
            if o.type=='MESH':
                for m in o.modifiers: pass
        for o in list(sc.objects):
            if o.type=='MESH':
                me=bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data=me
                me.materials.clear(); me.materials.append(bpy.data.materials.new('m_'+('star' if o.name.startswith('star') else 'frame')) if not bpy.data.materials.get('m_'+('star' if o.name.startswith('star') else 'frame')) else bpy.data.materials['m_'+('star' if o.name.startswith('star') else 'frame')])
        # ambient occlusion per corner, baked inside each moving part so it stays true while they turn
        from mathutils.bvhtree import BVHTree
        dirs=[]; ga=math.pi*(3-5**.5)
        for i in range(40):
            z=1-(i+.5)/40; r=(1-z*z)**.5; dirs.append(Vector((r*math.cos(ga*i),r*math.sin(ga*i),z)))
        bpy.context.view_layer.update()
        for grp in ('star','frameA','frameB'):
            objs=[o for o in sc.objects if o.type=='MESH' and o.parent and o.parent.name==grp]
            V=[];F=[]
            for o in objs:
                b0=len(V); V+=[o.matrix_world@v.co for v in o.data.vertices]; F+=[[b0+i for i in p.vertices] for p in o.data.polygons]
            bvh=BVHTree.FromPolygons(V,F); reach=3.2
            for o in objs:
                me=o.data; at=me.color_attributes.new('Col','BYTE_COLOR','CORNER'); M=o.matrix_world; N=M.to_3x3().normalized()
                for p in me.polygons:
                    n=(N@p.normal).normalized(); q=n.to_track_quat('Z','Y').to_matrix(); c=M@p.center
                    for li in p.loop_indices:
                        v=M@me.vertices[me.loops[li].vertex_index].co; o0=v.lerp(c,.06)+n*.02; occ=0
                        for d in dirs:
                            h=bvh.ray_cast(o0,q@d,reach)
                            if h[0] is not None: occ+=1-h[3]/reach
                        a=max(0,1-occ/len(dirs)*1.25); at.data[li].color_srgb=(a,a,a,1)
                me.color_attributes.active_color=at; me.color_attributes.render_color_index=0
        bpy.ops.export_scene.gltf(export_vertex_color='ACTIVE',filepath=os.path.join(OUT,'emblem.glb'),export_format='GLB',use_selection=False,export_texcoords=False,export_yup=True,export_apply=False,export_all_vertex_colors=False)
        print('tris',sum(len(p.vertices)-2 for o in sc.objects if o.type=='MESH' for p in o.data.polygons), os.path.getsize(os.path.join(OUT,'emblem.glb')))
