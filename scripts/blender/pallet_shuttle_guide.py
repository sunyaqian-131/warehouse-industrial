import bpy, math, json, runpy
from pathlib import Path
root=Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene['asset_stem']='pallet-shuttle-guide'
scene['asset_module']='palletShuttleGuideAsset'
scene['parameters_json']='{}'
mats={}
for name,color in dict(yellow='ffc629',dark='27292b',steel='90969b').items():
    m=bpy.data.materials.new(name);m.use_nodes=True
    b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=tuple((v/255)**2.2 for v in bytes.fromhex(color))+(1,)
    b.inputs['Metallic'].default_value=.12 if name!='steel' else .65
    b.inputs['Roughness'].default_value=.46
    mats[name]=m
parent=bpy.data.objects.new('GuideBracket',None);scene.collection.objects.link(parent);parent['mode']='guide'
def finish(o,name,mat,bevel):
    o.name=name;o.parent=parent;o.data.materials.append(mats[mat])
    m=o.modifiers.new('Edge radius','BEVEL');m.width=bevel;m.segments=1
    m=o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
def box(name,mat,pos,size,r=.002):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos);o=bpy.context.object
    o.dimensions=size;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    finish(o,name,mat,r);return o
def disc(name,mat,pos,r,d):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=r,depth=d,location=pos)
    finish(bpy.context.object,name,mat,.001)
box('Folded support','yellow',(0,0,0),(.092,.068,.011),.007)
box('Vertical flange','yellow',(-.032,0,-.025),(.015,.062,.051))
disc('Guide roller','dark',(.024,0,-.012),.025,.021)
disc('Axle cap','steel',(.024,0,.003),.009,.003)
for y in [-.021,.021]:
    disc('Mount bolt','dark',(-.025,y,.007),.004,.004)
for y in [-.024,.024]:
    box('Bracket rib','yellow',(-.016,y,-.017),(.048,.008,.027))
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'models/pallet-shuttle-guide.blend'),compress=True)
runpy.run_path(str(Path(__file__).with_name('export_under_ride_agv.py')))

