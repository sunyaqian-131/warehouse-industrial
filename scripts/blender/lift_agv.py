"""Lift AGV exterior. Metres, front toward -Y. JS adds the lifting assembly."""
import bpy, math, sys, json, runpy, os
from pathlib import Path
from mathutils import Matrix
root=Path(__file__).resolve().parents[2]
params=json.loads(Path(sys.argv[-1]).read_text(encoding='utf-8-sig'))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene['asset_stem']='lift-agv'
scene['asset_module']='liftAgvBlenderAsset'
scene['parameters_json']=json.dumps(params)
palette={}
for name,color in dict(orange='f15b26',rubber='131619',carbon='26292d',steel='9da4aa',
                       glass='0a121b',screen='2c6592',ice='b4deff',red='e51b23',
                       gold='ffae00',green='15ff88',amber='ffa310').items():
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    bs=m.node_tree.nodes['Principled BSDF']
    rgb=[(v/255)**2.2 for v in bytes.fromhex(color)]+[1]
    bs.inputs['Base Color'].default_value=rgb
    m.diffuse_color=rgb
    bs.inputs['Metallic'].default_value=.58 if name=='steel' else .13
    bs.inputs['Roughness'].default_value=.46
    if name in ('green','amber','ice','screen'):
        bs.inputs['Emission Color'].default_value=rgb
        bs.inputs['Emission Strength'].default_value=2 if name in ('green','amber') else .4
    palette[name]=m

def group(name,pos):
    global parent
    parent=bpy.data.objects.new(name,None)
    scene.collection.objects.link(parent)
    parent['mode']=name
    parent.location=pos
    parent.empty_display_size=.04

def finish(o,name,mat,r=0):
    o.name=name
    o.parent=parent
    o.data.materials.append(palette[mat])
    if r>=.002:
        b=o.modifiers.new('Fillet','BEVEL')
        b.width=r
        b.segments=1
        b.harden_normals=True
        o.modifiers.new('Panel normals','WEIGHTED_NORMAL')
    return o

def box(name,mat,pos,size,r=.001):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos)
    bpy.context.object.data.transform(Matrix.Diagonal((*size,1)))
    return finish(bpy.context.object,name,mat,r)

def disc(name,mat,pos,r,d,axis='z',bevel=0,n=16):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=d,location=pos,
        rotation=(math.pi/2 if axis=='y' else 0,math.pi/2 if axis=='x' else 0,0))
    return finish(bpy.context.object,name,mat,bevel)

def mesh(name,mat,verts,faces,r=0):
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    data.update()
    obj=bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    return finish(obj,name,mat,r)

def nose(a):
    return .4*math.sin(a),-.365-.145*math.cos(a)

def hull(name,mat,z,h,k,bevel):
    points=[nose(math.pi*i/28) for i in range(-14,15)]
    points.extend([(-x,-y) for x,y in points.copy()])
    n=len(points)
    verts=[(x*k,y*k,v) for v in (z,z+h) for x,y in points]
    faces=[list(reversed(range(n))),list(range(n,2*n))]
    faces.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
    o=mesh(name,mat,verts,faces,bevel)
    for cutter in wells:
        mod=o.modifiers.new('Wheel recess','BOOLEAN')
        mod.object=cutter
        mod.operation='DIFFERENCE'
        o.modifiers.move(len(o.modifiers)-1,0)

def ribbon(name,mat,points,thickness):
    verts=[]
    for x,y,z,t in points:
        vx,vy=x/.16,(y+.365)/.021025
        if y>=-.365: vx,vy=x,0
        d=math.hypot(vx,vy)
        verts.extend([(x+vx*a/d,y+vy*a/d,b) for a,b in [(0,z),(thickness,z),(thickness,t),(0,t)]])
    faces=[(3,2,1,0)]
    for j in range(0,len(verts)-4,4):
        for k in range(4):
            u,v=j+k,j+(k+1)%4
            faces.append((u,v,v+4,u+4))
    faces.append(tuple(range(len(verts)-4,len(verts))))
    obj=mesh(name,mat,verts,faces,.0008)
    import bmesh
    bm=bmesh.new()
    bm.from_mesh(obj.data)
    bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:])
    bm.to_mesh(obj.data)
    bm.free()

group('MobileBase',(0,0,0))
wells=[]
for s in [-1,1]:
    o=disc('Arch cutter','rubber',(s*.388,0,.083),.085,.118,'x',n=32)
    o['cutter']=True
    o.hide_render=True
    o.hide_set(True)
    wells.append(o)
hull('Lower shield','rubber',.014,.022,1.003,.007)
hull('Bumper','carbon',.037,.015,1.001,.004)
hull('Apron','orange',.052,.11,1,.008)
hull('Top seal','carbon',.162,.014,.984,.004)
box('Upper housing','carbon',(0,0,.1995),(.748,.795,.047),.018)
for s in [-1,1]:
    disc('Scanner','rubber',(s*.335,.361,.239),.019,.032,'z',.002)
    disc('Scanner cap','glass',(s*.335,.361,.256),.016,.002)
    for end in [-1,1]:
        pts=[(s*x,y,.055,.069) for x,y in [nose(.935+i*(math.pi/2-.935)/10) for i in range(11)]]
        pts.append((s*.4,-.21,.055,.069))
        if end==1:pts=[(x,-y,z,t) for x,y,z,t in pts]
        ribbon('Corner light','amber' if s*end>0 else 'green',pts,.0025)
points=[]
for i in range(-20,21):
    x,y=nose(.925*i/20)
    top=.076+.037*min(1,max(0,(abs(x)-.073)/.049))
    points.append((x,y,.048,top))
ribbon('Instrument surround','rubber',points,.003)
box('Lidar bezel','carbon',(0,-.511,.107),(.112,.009,.046),.003)
box('Optical window','glass',(0,-.516,.107),(.098,.003,.035))
for x in [-.024,.024]:
    disc('Optic','carbon',(x,-.518,.107),.012,.002,'y')
    disc('Lens','glass',(x,-.520,.107),.008,.002,'y')
box('Nameplate','rubber',(0,-.46,.177),(.204,.026,.002))
for i in range(9):
    box('Mark','steel',(-.08+.019*i,-.46,.1785),(.012,.003,.001),0)
group('Display',(-.215,-.490,.083))
parent.rotation_euler.z=-.226
box('Frame','carbon',(0,0,0),(.109,.012,.061),.005)
box('HMI','screen',(0,-.0065,0),(.091,.001,.046),0)
for i in range(5):
    box('Key','ice',(-.033+i*.016,-.0075,-.014),(.011,.001,.006),0)
for i in range(3):
    box('Readout','ice',(-.019+i*.003,-.0075,.013-i*.006),(.038+i*.006,.001,.002),0)
group('StopButton',(.218,-.491,.082))
disc('Collar','gold',(0,0,0),.024,.016,'y',.002)
disc('Stop','red',(0,-.014,0),.017,.018,'y',.003)
for s in [-1,1]:
    group('DriveLeft' if s<0 else 'DriveRight',(s*.368,0,.083))
    disc('Tire','rubber',(0,0,0),.083,.066,'x',.003,32)
    disc('Rim','steel',(s*.034,0,0),.074,.004,'x',.001,32)
    disc('Hub cover','carbon',(s*.036,0,0),.068,.003,'x',.001,32)
dest=Path(os.environ.get('AGV_OUTPUT_ROOT',str(root)))/'models'
dest.mkdir(exist_ok=True,parents=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(dest/'lift-agv.blend'),compress=True)
runpy.run_path(str(Path(__file__).with_name('export_under_ride_agv.py')))

