"""Photo-guided editable AGV. Blender Z-up; runtime/export Y-up.
Run through npm run build:agv -- --params models/under-ride-agv.parameters.json.
The .blend keeps live bevels/booleans and separate parts for later refinement.
"""
import bpy, math, json, sys, base64, struct, os
from pathlib import Path
from mathutils import Vector, Matrix

ROOT=Path(__file__).resolve().parents[2]
OUTPUT=Path(os.environ.get('AGV_OUTPUT_ROOT',str(ROOT))).resolve()
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
config=Path(args[0]) if args else ROOT/'models/under-ride-agv.parameters.json'
def read_parameters(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))

defaults=read_parameters(ROOT/'models/under-ride-agv.parameters.json')
overrides=read_parameters(config)
unknown=overrides.keys()-defaults.keys()
if unknown:raise ValueError('Unknown AGV dimension: '+', '.join(sorted(unknown)))
p={**defaults,**overrides}
if 'width' in overrides and 'wheelTrack' not in overrides:
    p['wheelTrack']=p['width']-(defaults['width']-defaults['wheelTrack'])
if 'length' in overrides and 'wheelBase' not in overrides:
    p['wheelBase']=p['length']*defaults['wheelBase']/defaults['length']
for key,value in p.items():
    if type(value) not in (int,float) or not math.isfinite(value) or value<=0: raise ValueError(key+' must be positive')
L,W,H=p['length'],p['width'],p['height']; R=p['loadPlateDiameter']/2
corner=p['cornerRadius']
if not .06<=corner<min(L,W)/2-.025: raise ValueError('Corner radius does not fit the rounded rectangular enclosure')
if min(L,W)<.8 or p['loadPlateDiameter']>min(L,W)-.10 or p['centerHoleDiameter']>=p['loadPlateDiameter']*.5: raise ValueError('Body / load plate / centre hole do not fit')
if p['wheelTrack']+p['wheelWidth']>W or p['wheelDiameter']>H-.025: raise ValueError('Wheels do not fit')
if p['recessDepth']>H*.3 or p['wheelBase']>L-.2: raise ValueError('Recess or caster spacing does not fit')
if H-p['groundClearance']<.20: raise ValueError('Insufficient enclosure height above ground clearance')
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
for collection in list(bpy.data.collections):
    if collection.name!='Collection': bpy.data.collections.remove(collection)
parts=[]; mats={}
def linear(c): return c/12.92 if c<=.04045 else ((c+.055)/1.055)**2.4
def material(name,hexcolor,metal,rough,emission=None):
    m=bpy.data.materials.new(name);m.use_nodes=True
    rgb=tuple(linear(((hexcolor>>shift)&255)/255) for shift in (16,8,0));bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=(*rgb,1);bs.inputs['Metallic'].default_value=metal;bs.inputs['Roughness'].default_value=rough
    if emission:bs.inputs['Emission Color'].default_value=(*emission,1);bs.inputs['Emission Strength'].default_value=.8
    m.diffuse_color=(*rgb,1);m['metalness']=metal;m['roughness']=rough;m['emission']=emission or [0,0,0];mats[name]=m;return m
material('Paint',0xe34839,.04,.56);material('Plate',0x393b3c,.18,.61)
material('Trim',0x242729,.08,.58);material('Rubber',0x161819,0,.80)
material('Alloy',0x8a9196,.78,.35);material('Glass',0x101b20,.22,.18)
material('Yellow',0xd8af2e,.08,.48);material('Red',0xc52827,.06,.32)
material('Light',0xa8ddcb,.04,.3,[.12,.30,.23]);material('Label',0xb4bcb9,.12,.52)

def part(name,mode,loc=(0,0,0)):
    o=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(o);o.location=loc;o['mode']=mode;parts.append(o);return o
def attach(o,name,mat,parent):
    o.name=name;o.parent=parent;o.data.materials.append(mats[mat]);return o
def bevel(o,width=.001,segments=2):
    m=o.modifiers.new('Manufactured edge radius','BEVEL');m.width=width;m.segments=segments
    m=o.modifiers.new('Weighted surface normals','WEIGHTED_NORMAL');m.keep_sharp=True;m.weight=40
    return o
def cube(name,mat,pos,size,parent,r=.001):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos);o=bpy.context.object;o.scale=size
    bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    attach(o,name,mat,parent)
    if r:bevel(o,r,2)
    return o
def cylinder(name,mat,pos,radius,depth,parent,axis='z',vertices=48,edge=.0008):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices,radius=radius,depth=depth,location=pos)
    o=bpy.context.object
    if axis=='x':o.rotation_euler[1]=math.pi/2
    if axis=='y':o.rotation_euler[0]=math.pi/2
    attach(o,name,mat,parent)
    for poly in o.data.polygons:poly.use_smooth=len(poly.vertices)==4
    if edge:bevel(o,edge,2)
    return o
def mesh(name,mat,verts,faces,parent,smooth=True):
    data=bpy.data.meshes.new(name);data.from_pydata(verts,[],faces);data.update()
    o=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(o);attach(o,name,mat,parent)
    for poly in data.polygons:poly.use_smooth=smooth
    return o
def radial(name,mat,profile,parent,segments=112,a0=0,a1=math.tau,ellipse=(1,1),contour=None):
    # Profile is an ordered closed cross section, revolved without overlapping caps.
    closed=abs(a1-a0-math.tau)<1e-6;count=segments if closed else segments+1
    verts=[];faces=[];rows=len(profile)
    for i in range(count):
        a=a0+(a1-a0)*i/segments
        for row,(radius,z) in enumerate(profile):
            x,y=contour(a,radius,row) if contour else (ellipse[0]*radius*math.cos(a),ellipse[1]*radius*math.sin(a))
            verts.append((x,y,z))
    for i in range(segments):
        nxt=(i+1)%count
        for j in range(rows):faces.append((i*rows+j,nxt*rows+j,nxt*rows+(j+1)%rows,i*rows+(j+1)%rows))
    if not closed:faces.extend([tuple(range(rows)),tuple((count-1)*rows+j for j in reversed(range(rows)))])
    o=mesh(name,mat,verts,faces,parent)
    # Radial profile normals stay smooth along the circumference, sharp across steps.
    for edge in o.data.edges:
        v0,v1=edge.vertices
        if v0%rows==v1%rows:
            j=v0%rows
            before=Vector(profile[j])-Vector(profile[(j-1)%rows]);after=Vector(profile[(j+1)%rows])-Vector(profile[j])
            edge.use_edge_sharp=before.angle(after,0)>math.radians(38)
        elif not closed and v0//rows==v1//rows and v0//rows in (0,count-1):edge.use_edge_sharp=True
    return o
def annulus(name,mat,inner,outer,bottom,top,parent,segments=96,a0=0,a1=math.tau):
    return radial(name,mat,[(inner,bottom),(outer,bottom),(outer,top),(inner,top)],parent,segments,a0,a1)
def boolean(o,cutter):
    m=o.modifiers.new('Machined opening '+cutter.name,'BOOLEAN');m.operation='DIFFERENCE';m.solver='EXACT';m.object=cutter
    cutter.hide_render=True;cutter.display_type='WIRE';cutter.hide_set(True)
    return m
def cutter_cube(name,pos,size,r=.008):
    o=cube(name,'Trim',pos,size,None,r);o['cutter']=True;return o

def rectangular_contour(a,radius,row=0):
    # Intersect a ray with an inset rounded rectangle: four flat sides and
    # independently sized circular corner arcs. This is NOT a radial ellipse.
    inset=(.5-radius)*min(L,W)
    hx,hy=L/2-inset,W/2-inset
    r=max(.025,corner-inset)
    dx,dy=abs(math.cos(a)),abs(math.sin(a))
    if dx>1e-9 and hx*dy/dx<=hy-r:t=hx/dx
    elif dy>1e-9 and hy*dx/dy<=hx-r:t=hy/dy
    else:
        cx,cy=hx-r,hy-r
        dot=dx*cx+dy*cy
        t=dot+math.sqrt(max(0,dot*dot-cx*cx-cy*cy+r*r))
    return (math.copysign(t*dx,math.cos(a)),math.copysign(t*dy,math.sin(a)))

def body_contour(a,radius,row):
    # A shallow pressed rectangular shoulder steps down towards the round seat.
    if row>=8 and row<=11:
        t=R+[.021,.018,.005,.005][row-8]
        return (t*math.cos(a),t*math.sin(a))
    return rectangular_contour(a,radius)

def solid_pan(name,mat,profile,parent,n=88):
    # Closed top and underside. The recessed wheel pockets stop inside the pan.
    v=[];f=[]
    for radius,z in profile:
        for i in range(n):
            x,y=rectangular_contour(math.tau*i/n,radius)
            v.append((x,y,z))
    for j in range(len(profile)-1):
        for i in range(n):
            a=j*n+i;b=j*n+(i+1)%n
            f.append((a,b,b+n,a+n))
    f.extend([tuple(reversed(range(n))),tuple(range(len(v)-n,len(v)))])
    o=mesh(name,mat,v,f,parent)
    for poly in o.data.polygons[-2:]:poly.use_smooth=False
    for edge in o.data.edges:
        a,b=edge.vertices
        if a//n==b//n:edge.use_edge_sharp=True
    return o

clear=p['groundClearance']
D=p['wheelDiameter'];r=D/2; track=p['wheelTrack']; tread=p['wheelWidth']
if track<tread+.10 or clear>=.045 or D>H-.036:raise ValueError('Check wheel pockets, roof and skirt clearance')
if p['recessDepth']<.022:raise ValueError('Centre recess is too shallow for the hub')
body=part('BodyShell','shell')
profile=[(.478,clear+.036),(.497,clear+.036),(.5,clear+.039),
         (.5,H-.048),(.498,H-.041),(.487,H-.022),(.477,H-.006),
         (.473,H-.005),(.46,H-.005),(.45,H-.011),(.44,H-.011),
         (.43,H-.020),(.471,H-.032),(.484,H-.050),(.484,clear+.048)]
shell=radial('Pressed enamel shoulder and side walls','Paint',profile,body,112,contour=body_contour)
for edge in shell.data.edges:
    a,b=edge.vertices
    if a%len(profile)==b%len(profile) and a%len(profile) in (3,5,7,8,9,10):edge.use_edge_sharp=True
low,high=clear+.012,H*.59
bayHalf=min(.355*W,W/2-.09)
frontCut=cutter_cube('CUT wraparound nose',(L/2-.01,0,(low+high)/2),(.16,2*bayHalf,high-low),.009)
boolean(shell,frontCut)
chassis=part('Chassis','shell')
# Solid tub behind the shell, with enough material above each well to prevent
# a view through to the load plate, including when viewed from the floor.
pan=solid_pan('Closed structural tub','Trim',[(.470,clear+.006),(.491,clear+.010),(.493,clear+.035),(.482,clear+.044),(.482,H-.026)],chassis)
boolean(pan,cutter_cube('CUT front liner seat',(L/2-.01,0,(low+high)/2),(.195,2*bayHalf-.006,high-low+.002),.008))
bpy.ops.mesh.primitive_cylinder_add(vertices=64,radius=p['centerHoleDiameter']/2+.005,
    depth=p['recessDepth']+.012,location=(0,0,H-p['recessDepth']/2))
hubCut=bpy.context.object;hubCut.name='CUT blind hub pocket';hubCut['cutter']=True
boolean(pan,hubCut)
bumper=part('Bumper','shell')
skirt=radial('Lower impact rail','Rubber',[(.465,clear),(.491,clear),(.498,clear+.006),(.499,clear+.031),(.496,clear+.0355),(.476,clear+.0355),(.465,clear+.013)],bumper,96,contour=rectangular_contour)
for side in [-1,1]:
    # The pocket opens downward. Its closed vertical back carries the axle.
    inner=(track-tread)/2-.009
    depth=W/2-inner+.055
    centre=side*(inner+depth/2)
    bpy.ops.mesh.primitive_cylinder_add(vertices=56,radius=r+.007,depth=depth,location=(0,centre,r),rotation=(math.pi/2,0,0))
    arch=bpy.context.object;arch.name='CUT radiused drive pocket';arch['cutter']=True
    for obj,gap in [(shell,.007),(pan,.005),(skirt,.006)]:
        slot=cutter_cube('CUT wheel exit',(0,centre,r/2-.009),(D+2*gap,depth+.0006,r+.020),0)
        boolean(obj,arch);boolean(obj,slot)
    cylinder('Drive axle boss','Trim',(0,side*(inner+.005),r),r*.46,.014,chassis,'y',24,0)
    # Thin red rolled edge and black shadow line at the arch.
    for mat,outer,base,par in [('Rubber',r+.008,r+.002,bumper),('Paint',r+.017,r+.0085,body)]:
        rim=radial('Wheel arch '+mat,mat,[(base,-.002),(outer,-.002),(outer,.001),(base,.001)],par,32,0,math.pi)
        rim.rotation_euler[0]=math.pi/2;rim.location=(0,side*(W/2+.0008),r)
        for end in [-1,1]:
            cube('Wheel arch return',mat,(end*(outer+base)/2,side*(W/2+.0008),(r+clear+.036)/2),(outer-base,.0032,r-clear-.036),par,0)
    # Rear service hatch, perimeter reveal, flush pull handle.
    rearX=-(L/2-corner+r+.025)/2
    hatchWidth=max(.055,L/2-corner-r-.038)
    for mat,offset,dx,dz,par in [('Trim',.0004,0,0,chassis),('Paint',.0017,.003,.003,body)]:
        cube('Service hatch '+mat,mat,(rearX,side*(W/2+offset),H*.456),(hatchWidth-dx,.0019,H*.46-dz),par,.0007)
    cube('Latch pocket','Trim',(rearX,side*(W/2+.004),H*.43),(.041,.006,.076),chassis,.002)
    cube('Latch handle','Plate',(rearX,side*(W/2+.009),H*.43),(.021,.008,.059),chassis,.002)
bevel(shell,.001,1)

# Separate centre access cover, recessed bolt heads and blind caster sockets.
floor=part('Undertray','shell')
cube('Access panel gasket','Trim',(0,0,clear+.005),(L*.48,W*.60,.003),floor,.001)
cube('Removable lower plate','Plate',(0,0,clear+.003),(L*.48-.008,W*.60-.008,.0025),floor,.001)
for x in [-L*.22,L*.22]:
    for y in [-W*.275,0,W*.275]:
        cylinder('Flush fastener','Trim',(x,y,clear+.0014),.005,.001,floor,vertices=12,edge=0)
for side in [-1,1]:
    x=side*p['wheelBase']/2
    slot=cutter_cube('CUT caster blind pocket',(x,0,.026),(.071,.052,.07),.004)
    boolean(pan,slot)
    for s in [-1,1]:
        cube('Caster clevis','Plate',(x,s*.021,.031),(.041,.006,.062-.026),floor,.002)
        cylinder('Caster pivot','Trim',(x,s*.018,.027),.008,.009,floor,'y',16,0)
    for y in [-W*.32,W*.32]:
        cylinder('Chassis lock','Plate',(x,y,clear+.005),.009,.003,floor,vertices=16,edge=0)

plate=part('LoadPlate','plate')
hole=p['centerHoleDiameter']/2
# Closed recessed boss and concentric machined steps underneath the pads.
cylinder('Bore bottom','Trim',(0,0,H-p['recessDepth']-.0025),hole+.003,.005,plate,vertices=56,edge=0)
cylinder('Recessed centre cap','Alloy',(0,0,H-p['recessDepth']+.002),hole*.63,.004,plate,vertices=48,edge=.001)
annulus('Bore liner','Trim',hole-.001,hole+.002,H-p['recessDepth'],H-.008,plate,64)
annulus('Machined centre boss','Plate',hole,R*.41,H-.018,H-.004,plate)
annulus('Intermediate ring','Plate',R*.413,R*.565,H-.017,H-.0045,plate)
annulus('Backing ring','Trim',R*.405,R,H-.022,H-.008,plate)
annulus('Outer support ring','Plate',R*.572,R,H-.0079,H-.006,plate)
cover=part('TopCover','plate')
annulus('Perimeter gasket','Rubber',R-.002,R+.011,H-.024,H-.0115,cover)
# Four broad interlocking arc pads. Each has a short change in inner radius.
for i in range(4):
    a0=i*math.pi/2+.06;a1=a0+math.pi/2-.016
    def stepped(a,rad,row):
        t=(a-a0)/(a1-a0)
        if row in (0,3):rad=R*(.65 if t<.27 else .59)
        return rad*math.cos(a),rad*math.sin(a)
    sector=radial('Keyed pad %02d'%i,'Plate',[(R*.6,H-.0059),(R-.008,H-.0059),(R-.008,H),(R*.6,H)],cover,32,a0,a1,contour=stepped)
    for frac in [.26,.77]:
        a=a0+(a1-a0)*frac;x,y=R*.815*math.cos(a),R*.815*math.sin(a)
        bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=.005,depth=.013,location=(x,y,H))
        c=bpy.context.object;c.name='CUT pad counterbore';c['cutter']=True;boolean(sector,c)
        cylinder('Recessed cap screw','Rubber',(x,y,H-.0037),.0044,.004,cover,vertices=12,edge=0)
    bevel(sector,.0006,1)
    a=i*math.pi/2+.59
    cylinder('Shoulder fastener','Trim',((R+.037)*math.cos(a),(R+.037)*math.sin(a),H-.0049),.005,.0005,chassis,vertices=16,edge=0)
for i in range(6):
    a=i*math.tau/6+.23
    cylinder('Central ring fastener','Trim',(R*.52*math.cos(a),R*.52*math.sin(a),H-.0043),.004,.0006,plate,vertices=12,edge=0)

for side in [-1,1]:
    wheel=part('DriveWheel'+('Left' if side>0 else 'Right'),'wheel',[0,side*track/2,r])
    out=side*(tread/2+.0015)
    cylinder('Drive tread','Rubber',(0,0,0),r,tread,wheel,'y',48,.002)
    cylinder('Wheel face','Plate',(0,out,0),r*.91,.003,wheel,'y',48,.001)
    cylinder('Hub reveal','Rubber',(0,out+side*.0019,0),r*.57,.001,wheel,'y',48,0)
    cylinder('Wheel hub','Plate',(0,out+side*.0026,0),r*.54,.001,wheel,'y',48,0)
    for i in range(6):
        a=i*math.tau/6
        cylinder('Wheel socket','Rubber',(r*.72*math.sin(a),out+side*.0018,r*.72*math.cos(a)),.0045,.001,wheel,'y',12,0)
for side in [-1,1]:
    caster=part('Caster'+('Front' if side>0 else 'Rear'),'caster',[side*p['wheelBase']/2,0,.027])
    cylinder('Support roller','Rubber',(0,0,0),.027,.034,caster,'y',24,.001)

# Offset control bank and wide continuous dark scan recess.
front=L/2
panel=part('FrontControls','front',[front-.017,-bayHalf*.515,H*.327])
bay=part('FrontBay','shell')
radial('Scan recess','Trim',[(.430,clear+.021),(.472,clear+.021),(.472,high+.002),(.430,high+.002)],bay,48,-.82,.82,contour=rectangular_contour)
radial('Lower fascia','Plate',[(.461,clear+.022),(.492,clear+.022),(.492,H*.485),(.461,H*.485)],bay,48,-.78,.78,contour=rectangular_contour)
cube('Operator gasket','Trim',(.010,0,0),(.005,.207,.069),panel,.002)
cube('Operator faceplate','Plate',(.013,0,0),(.003,.202,.064),panel,.001)
cylinder('Emergency stop collar','Yellow',(.017,-.062,0),.023,.006,panel,'x',32,.001)
cylinder('Emergency stop stem','Red',(.022,-.062,0),.012,.006,panel,'x',24,0)
cylinder('Emergency stop mushroom','Red',(.028,-.062,0),.016,.008,panel,'x',32,.002)
cube('Switch inset','Trim',(.015,.011,0),(.002,.068,.025),panel,.001)
for y in [-.006,.029]:
    cylinder('Push button bezel','Alloy',(.017,y,0),.008,.003,panel,'x',20,0)
    cylinder('Push button cap','Trim',(.019,y,0),.0065,.002,panel,'x',20,0)
cube('Service port','Trim',(.0155,.073,0),(.002,.034,.048),panel,.0006)
sensor=part('FrontSensor','front',[front-.003,0,high+.021])
cube('Optical sensor mount','Trim',(0,0,0),(.008,.168,.051),sensor,.004)
cylinder('Optical sensor window','Glass',(.005,0,0),.016,.003,sensor,'x',40,.0005)
cylinder('Scanner post','Trim',(-.014,0,-.037),.009,.030,sensor,vertices=20,edge=0)
rear=part('RearSensor','rear',[-L/2,0,H*.42])
cube('Rear scanner housing','Trim',(0,0,0),(.016,.080,.038),rear,.004)
cube('Rear scan window','Glass',(-.009,0,0),(.002,.060,.020),rear,.001)
lights=part('StatusBand','plate')
annulus('Inset curved light guide','Trim',R+.006,R+.018,H-.0109,H-.0102,lights,28,-.24,.24)
for i in range(18):
    a=-.219+i*.025
    annulus('Indicator','Light',R+.011,R+.015,H-.01015,H-.0098,lights,2,a,a+.012)

badge=part('Nameplate','plate')
cube('Data label','Trim',(-R*.336,0,H-.0034),(.05,.100,.0007),badge,0)
for i,width in enumerate([.079,.050,.077,.066,.053]):
    cube('Label print','Label',(-R*.336-.015+i*.007,0,H-.00295),(.0017,width,.0003),badge,0)
# Pack the supplied reference into the editable source; do not ship a decal of it.
ref=Path(r'E:/工业数字孪生开发工作辅助体系/真实设备图/潜伏式agv.jpeg')
if ref.exists():
    image=bpy.data.images.load(str(ref));image.use_fake_user=True;image.pack();image.name='REFERENCE supplied AGV photo'
bpy.context.scene['reference_limitations']='Rear and underbody inferred; dimensions provisional. Rebuild from parameters for exact changes.'
bpy.context.scene['parameters_json']=json.dumps(p)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            area.spaces.active.region_3d.view_location=(0,0,H/2)
            area.spaces.active.region_3d.view_distance=max(L,W)*1.8
            area.spaces.active.region_3d.view_rotation=Vector((1.35,-1.45,.95)).to_track_quat('Z','Y')
            area.spaces.active.shading.type='MATERIAL'

# Save editable source before evaluation: separate pieces and live cutter modifiers.
out=OUTPUT/'models';out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'under-ride-agv.blend'))

# Export from the saved scene using the same path used for later manual edits.
exec(compile((ROOT/'scripts/blender/export_under_ride_agv.py').read_text(encoding='utf-8'),str(ROOT/'scripts/blender/export_under_ride_agv.py'),'exec'))
