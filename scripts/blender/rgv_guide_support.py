import bpy, json, runpy
from pathlib import Path
root=Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene['asset_stem']='rgv-guide-support'
scene['asset_module']='rgvGuideSupportAsset'
scene['parameters_json']='{}'
mats={}
for name,color in dict(yellow='f6cc18',dark='282b2d',steel='b3bac0').items():
    m=bpy.data.materials.new(name);m.use_nodes=True
    b=m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value=tuple((v/255)**2.2 for v in bytes.fromhex(color))+(1,)
    b.inputs['Metallic'].default_value=.6 if name=='steel' else .1
    b.inputs['Roughness'].default_value=.44
    mats[name]=m
parent=bpy.data.objects.new('GuideEndSupport',None);scene.collection.objects.link(parent);parent['mode']='support'
def box(name,mat,pos,size,r):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos);o=bpy.context.object
    o.name=name;o.dimensions=size;bpy.ops.object.transform_apply(location=False,rotation=False,scale=True)
    o.parent=parent;o.data.materials.append(mats[mat])
    m=o.modifiers.new('Edge bevel','BEVEL');m.width=r;m.segments=1
    o.modifiers.new('Weighted normals','WEIGHTED_NORMAL')
box('Folded upright','yellow',(0,0,-.041),(.045,.075,.11),.003)
box('Rail saddle','steel',(0,0,.018),(.052,.081,.009),.001)
box('Rail end buffer','dark',(.025,0,.013),(.016,.063,.026),.004)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'models/rgv-guide-support.blend'),compress=True)
runpy.run_path(str(Path(__file__).with_name('export_under_ride_agv.py')))
