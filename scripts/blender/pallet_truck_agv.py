"""Lightweight pallet truck modules. X along forks, Z up, dimensions in metres."""
import bpy, math, json, sys, runpy, os
from pathlib import Path
from mathutils import Matrix, Vector
root=Path(__file__).resolve().parents[2]
params=json.loads(Path(sys.argv[-1]).read_text(encoding='utf-8-sig'))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene['asset_stem']='pallet-truck-agv'
scene['asset_module']='palletTruckAgvBlenderAsset'
scene['parameters_json']=json.dumps(params)
palette={}
for name,color in dict(yellow='ffab0b',dark='494d54',rubber='202328',steel='9fa5ad',
                       amber='ff8910',red='d12b1e',light='f8f6ec').items():
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    bs=m.node_tree.nodes['Principled BSDF']
    rgb=[(v/255)**2.2 for v in bytes.fromhex(color)]+[1]
    bs.inputs['Base Color'].default_value=rgb
    m.diffuse_color=rgb
    bs.inputs['Metallic'].default_value=.38 if name=='steel' else .12
    bs.inputs['Roughness'].default_value=.34 if name=='yellow' else .54
    palette[name]=m

def assembly(name,pos):
    global parent
    parent=bpy.data.objects.new(name,None)
    scene.collection.objects.link(parent)
    parent['mode']=name
    parent.location=pos
    parent.empty_display_size=.04

def finish(o,name,mat,r=0,steps=2):
    o.name=name
    o.parent=parent
    o.data.materials.append(palette[mat])
    if r:
        b=o.modifiers.new('Edge radius','BEVEL')
        b.width=r
        b.segments=steps
        b.harden_normals=True
        o.modifiers.new('Panel normals','WEIGHTED_NORMAL')
    return o

def mesh(name,mat,verts,faces,r=0,steps=2):
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    data.update()
    obj=bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    return finish(obj,name,mat,r,steps)

def box(name,mat,pos,size,r=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos)
    bpy.context.object.data.transform(Matrix.Diagonal((*size,1)))
    return finish(bpy.context.object,name,mat,r)

def cyl(name,mat,pos,r,d,axis='z',fillet=0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=r,depth=d,location=pos,
        rotation=(math.pi/2 if axis=='y' else 0,math.pi/2 if axis=='x' else 0,0))
    return finish(bpy.context.object,name,mat,fillet)

def panel(name,mat,outline,width,r,steps=3):
    # Extrude a side silhouette towards -Y.
    n=len(outline)
    verts=[(x,y,z) for y in [width/2,-width/2] for x,z in outline]
    faces=[list(reversed(range(n))),list(range(n,2*n))]
    faces.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
    return mesh(name,mat,verts,faces,r,steps)

def cut(o,cutter):
    cutter.hide_render=True
    cutter.hide_set(True)
    cutter['cutter']=True
    mod=o.modifiers.new('Opening','BOOLEAN')
    mod.object=cutter
    mod.operation='DIFFERENCE'
    # Keep cuts after the outer edge bevel; the openings have their own radii.

assembly('PowerUnit',(0,0,0))
panel('Skirt','dark',[(-.565,.022),(.012,.022),(.012,.166),(-.532,.166),(-.574,.134)],.637,.021)
panel('Bumper seam','rubber',[(-.57,.129),(.009,.129),(.009,.159),(-.555,.159)],.641,.011)
panel('Structural spine','dark',[(-.55,.149),(.009,.149),(.009,.53),(-.042,.769),
    (-.096,.793),(-.276,.793),(-.312,.357),(-.55,.242)],.63,.027)
panel('Battery cowl','yellow',[(-.577,.254),(-.52,.19),(-.211,.19),(-.126,.277),
    (-.126,.393),(-.195,.476),(-.206,.754),(-.247,.804),(-.532,.804),
    (-.569,.764)],.649,.036,4)
panel('Lower return','dark',[(-.571,.145),(-.239,.145),(-.225,.194),(-.525,.204),
    (-.568,.249)],.576,.013)
box('Front bumper','rubber',(-.582,0,.056),(.041,.493,.045),.012)
box('Cover latch','yellow',(-.568,0,.738),(.023,.237,.097),.011).rotation_euler.y=.07
box('Finger recess','amber',(-.578,0,.693),(.008,.193,.009),.003)
for s in [-1,1]:
    box('Rail guard','rubber',(-.217,s*.324,.045),(.36,.032,.036),.01)
    box('Marker surround','amber',(-.476,s*.325,.501),(.033,.003,.486),.001)
    box('Marker lens','light',(-.476,s*.328,.501),(.019,.004,.47),.001)
    box('Sensor pod','rubber',(-.456,s*.321,.146),(.075,.017,.045),.005)
    box('Window','dark',(-.462,s*.331,.148),(.042,.004,.019))
    for j in [-1,0,1]:
        box('Vent','dark',(-.173,s*.325,.302+j*.042),(.007,.004,.068)).rotation_euler.y=.62
        box('Slot','rubber',(-.091+j*.021,s*.316,.621),(.005,.003,.057-.018*abs(j)))
cyl('Emergency collar','yellow',(-.104,-.212,.798),.022,.014)
cyl('Stop','red',(-.104,-.212,.813),.021,.018,'z',.003)
cyl('Drive','rubber',(-.319,0,.083),.083,.124,'y')

assembly('Tiller',(-.408,0,.804))
cyl('Bearing','rubber',(0,0,.013),.056,.026,'z',.003)
cyl('Sleeve','dark',(0,0,.045),.04,.047)
panel('Cast stem','dark',[(-.041,.05),(.033,.05),(-.015,.246),(-.078,.313),
    (-.109,.267),(-.065,.149)],.076,.014)
cyl('Pivot','rubber',(-.025,0,.113),.037,.084,'y')
cyl('Pivot pin','steel',(-.025,0,.113),.018,.087,'y')
panel('Console','dark',[(-.113,.276),(-.052,.257),(-.031,.37),(-.075,.463),
    (-.149,.48),(-.158,.437)],.105,.018)
# Both swept grips use a tapered round section and a curved shoulder.
def grip(sign):
    pts=[(-.082,.027,.292,.027),(-.097,.087,.308,.022),(-.11,.119,.327,.02),
         (-.125,.131,.35,.019),(-.158,.133,.409,.019),(-.163,.126,.43,.019),
         (-.16,.108,.443,.02),(-.143,.035,.45,.022)]
    path=[Vector((x,sign*y,z)) for x,y,z,r in pts]
    verts=[]
    faces=[]
    n=10
    for i,p in enumerate(path):
        t=(path[min(i+1,len(path)-1)]-path[max(i-1,0)]).normalized()
        u=t.cross(Vector((1,0,0))).normalized()
        v=t.cross(u)
        for j in range(n):
            a=j*math.tau/n
            verts.append(p+pts[i][3]*(u*math.cos(a)+v*math.sin(a)))
            if i:
                k=(i-1)*n+j
                q=(i-1)*n+(j+1)%n
                faces.append((k,q,q+n,k+n))
    o=mesh('Grip','rubber',verts,faces)
    for f in o.data.polygons:f.use_smooth=True
for sign in [-1,1]:
    grip(sign)
    cyl('Thumb switch','amber',(-.126,sign*.061,.431),.029,.028,'y',.004)
    box('Rocker','amber',(-.152,sign*.069,.43),(.032,.024,.019),.005)
box('Safety reverse','red',(-.116,0,.475),(.078,.092,.028),.011).rotation_euler.y=.2

# A master tine. Three.js duplicates it and positions the roller pairs.
assembly('Tine',(0,-.23,0))
fork=panel('Tapered tine','dark',[(-.027,.054),(1.068,.054),(1.175,.078),
    (1.18,.097),(1.148,.109),(-.027,.109)],.16,.004,2)
for x in [.962,.69]:
    cut(fork,box('Roller opening','rubber',(x,0,.082),(.162,.10,.144),.015))
for s in [-1,1]:
    corner=box('Tip chamfer','dark',(1.19,s*.111,.083),(.154,.102,.15))
    corner.rotation_euler.z=-s*.55
    cut(fork,corner)
    box('Wear pad','rubber',(.965,s*.08,.081),(.078,.003,.016),.001)
dest=Path(os.environ.get('AGV_OUTPUT_ROOT',str(root)))/'models'
dest.mkdir(exist_ok=True,parents=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(dest/'pallet-truck-agv.blend'),compress=True)
runpy.run_path(str(Path(__file__).with_name('export_under_ride_agv.py')))

