"""Shuttle sheet metal, lights and a single reusable hub. Front faces -Y."""
import bpy, math, sys, json, runpy, os
from pathlib import Path
from mathutils import Matrix
root=Path(__file__).resolve().parents[2]
params=json.loads(Path(sys.argv[-1]).read_text(encoding='utf-8-sig'))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene['asset_stem']='four-way-shuttle'
scene['asset_module']='fourWayShuttleBlenderAsset'
scene['parameters_json']=json.dumps(params)
palette={}
for name,color in dict(yellow='ffbf08',edge='ad7310',steel='adb4ba',rubber='17191b',
                       graphite='393d41',lens='f8fbff',ivory='d4c9a6',red='ba2813',tread='e9ae32').items():
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    bs=m.node_tree.nodes['Principled BSDF']
    rgb=[(v/255)**2.2 for v in bytes.fromhex(color)]+[1]
    bs.inputs['Base Color'].default_value=rgb
    m.diffuse_color=rgb
    bs.inputs['Metallic'].default_value=.58 if name=='steel' else .12
    bs.inputs['Roughness'].default_value=.43
    palette[name]=m

def assembly(name,location):
    global parent
    parent=bpy.data.objects.new(name,None)
    scene.collection.objects.link(parent)
    parent['mode']=name
    parent.location=location
    parent.empty_display_size=.03

def finish(name,mat,r):
    o=bpy.context.object
    o.name=name
    o.parent=parent
    o.data.materials.append(palette[mat])
    if r>=.002:
        b=o.modifiers.new('Fold radius','BEVEL')
        b.width=r
        b.segments=1
        b.harden_normals=True
        o.modifiers.new('Flat panels','WEIGHTED_NORMAL')
    return o

def box(name,mat,pos,size,r=.001):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos)
    bpy.context.object.data.transform(Matrix.Diagonal((*size,1)))
    return finish(name,mat,r)

def disc(name,mat,x,y,z,r,d,n=14,bevel=0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=d,location=(x,y,z),
        rotation=(math.pi/2,0,0))
    return finish(name,mat,bevel)

def panel(name,mat,points,start,end,r):
    n=len(points)
    verts=[(x,-v,z) for v in [start,end] for x,z in points]
    faces=[list(reversed(range(n))),list(range(n,2*n))]
    faces.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    return finish(name,mat,r)

assembly('Chassis',(0,0,0))
box('Undertray','graphite',(0,0,.084),(.924,1.165,.099),.012)
box('Cover seam','edge',(0,0,.14),(1.031,1.208,.014),.003)
box('Rear apron','yellow',(0,.602,.087),(1.036,.016,.132),.003)
assembly('Front',(0,-.61,0))
box('Front fold','yellow',(-.028,.009,.087),(.984,.018,.132),.003)
box('Corner module','rubber',(.492,.011,.09),(.054,.024,.113),.003)
for z in [.062,.116]:
    disc('Receiver','graphite',.491,-.002,z,.011,.003)
    disc('Glass','rubber',.491,-.004,z,.007,.002)
    box('Slot','rubber',(-.486,-.001,z),(.017,.003,.038))
    box('Photocell','red',(-.488,-.003,z),(.008,.001,.007),0)
for s in [-1,1]:
    points=[(.085,.069),(.358,.064),(.37,.074),(.37,.097),(.102,.086),(.085,.08)]
    if s<0: points=[(-x,z) for x,z in reversed(points)]
    panel('Lens surround','edge',points,0,.002,.0007)
    panel('Tapered diffuser','lens',[(x*.982+s*.004,.079+(z-.079)*.87) for x,z in points],.002,.004,.0007)
    disc('Seat','graphite',s*.426,-.001,.047,.025,.003)
    disc('Buffer','ivory',s*.426,-.007,.047,.023,.011,16,0)
    disc('Socket','rubber',s*.426,-.013,.047,.004,.002,8)
    for x in [.067,.388]:
        disc('Fastener','steel',s*x,-.001,.079,.005,.002,12)
        disc('Hex','graphite',s*x,-.0025,.079,.002,.001,6)
points=[(-.04,.056),(.04,.056),(.051,.067),(.051,.092),(.04,.103),(-.04,.103),(-.051,.092),(-.051,.067)]
panel('Center bezel','edge',points,0,.002,.0007)
panel('Center window','lens',[(x*.94,.079+(z-.079)*.90) for x,z in points],.002,.004,.0008)
panel('Unit 1','rubber',[(.422,.09),(.431,.09),(.431,.128),(.424,.128),(.412,.12),(.415,.113),(.422,.117)],0,.0006,0)

assembly('SideLamp',(0,-.52,.078))
box('Rim','edge',(0,-.0006,0),(.235,.002,.036),.001)
box('Diffuser','lens',(0,-.0026,0),(.226,.002,.028),.0009)
for s in [-1,1]:
    disc('Screw','steel',s*.126,-.001,0,.004,.002,8)

assembly('Wheel',(-.495,-.46,.056))
disc('Tire','tread',0,-.0005,0,.056,.045,24,.0007)
disc('Rim','steel',0,-.022,0,.048,.003,24,.0006)
disc('Inset','graphite',0,-.0236,0,.043,.0002,16)
disc('Hub','steel',0,-.024,0,.029,.0008,12)
disc('Axle','graphite',0,-.0246,0,.008,.0004,8)
for i in range(6):
    a=i*math.pi/3
    x,z=math.sin(a),math.cos(a)
    box('Spoke','steel',(.034*x,-.024,.034*z),(.022,.0012,.018),.0005).rotation_euler.y=a
    disc('Lug','rubber',.036*x,-.0248,.036*z,.003,.0004,6)
dest=Path(os.environ.get('AGV_OUTPUT_ROOT',str(root)))/'models'
dest.mkdir(exist_ok=True,parents=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(dest/'four-way-shuttle.blend'),compress=True)
runpy.run_path(str(Path(__file__).with_name('export_under_ride_agv.py')))

