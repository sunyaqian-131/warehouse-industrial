"""Heavy AGV end assemblies, local -Y faces front. All distances in metres."""
import bpy, math, sys, json, runpy, os
from pathlib import Path
from mathutils import Matrix
root=Path(__file__).resolve().parents[2]
params=json.loads(Path(sys.argv[-1]).read_text(encoding='utf-8-sig'))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene['asset_stem']='heavy-agv'
scene['asset_module']='heavyAgvBlenderAsset'
scene['parameters_json']=json.dumps(params)
palette={}
for name,color in dict(blue='1b2d71',well='101c41',black='11131d',steel='b4b9bb',
                      screen='e3f5ff',red='bf2315',gold='ffb41e',key='048461',
                      ink='45869e',led='00ff78',core='abffec').items():
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    bs=m.node_tree.nodes['Principled BSDF']
    rgb=[(v/255)**2.2 for v in bytes.fromhex(color)]+[1]
    bs.inputs['Base Color'].default_value=rgb
    m.diffuse_color=rgb
    bs.inputs['Metallic'].default_value=.55 if name=='steel' else .19
    bs.inputs['Roughness'].default_value=.39
    if name in ('screen','led','core'):
        bs.inputs['Emission Color'].default_value=rgb
        bs.inputs['Emission Strength'].default_value=1.1 if name=='screen' else 3
    palette[name]=m

def assembly(name,pos,angle=0):
    global parent
    parent=bpy.data.objects.new(name,None)
    scene.collection.objects.link(parent)
    parent['mode']=name
    parent.location=pos
    parent.rotation_euler.z=angle
    parent.empty_display_size=.05

def finish(name,mat,r):
    o=bpy.context.object
    o.name=name
    o.parent=parent
    o.data.materials.append(palette[mat])
    if r>=.002 :
        b=o.modifiers.new('Machined edge','BEVEL')
        b.width=r
        b.segments=1
        b.harden_normals=True
        o.modifiers.new('Surface normals','WEIGHTED_NORMAL')
    return o

def box(name,mat,x,y,z,w,d,h,r=.001):
    bpy.ops.mesh.primitive_cube_add(size=1,location=(x,y,z))
    bpy.context.object.data.transform(Matrix.Diagonal((w,d,h,1)))
    return finish(name,mat,r)

def disc(name,mat,x,y,z,r,d,n=12,bevel=0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=d,location=(x,y,z),
        rotation=(math.pi/2,0,0))
    return finish(name,mat,bevel)

def cut(panel,x,z,w,h):
    tool=box('Recess cutter','well',x,.019,z,w,.074,h,.004)
    tool['cutter']=True
    tool.hide_render=True
    tool.hide_set(True)
    mod=panel.modifiers.new('Pocket','BOOLEAN')
    mod.object=tool
    mod.operation='DIFFERENCE'
    panel.modifiers.move(len(panel.modifiers)-1,0)

def badge():
    bpy.ops.object.text_add(location=(0,-.001,.095),rotation=(math.pi/2,0,0))
    o=bpy.context.object
    o.data.body='SMART SOLUTIONS'
    o.data.align_x='CENTER'
    o.data.align_y='CENTER'
    o.data.size=.043
    o.data.resolution_u=2
    bpy.ops.object.convert(target='MESH')
    finish('Lettering','ink',0)

for front in [True,False]:
    assembly('FrontControls' if front else 'RearControls',
             (0,(-1 if front else 1)*params['length']/2,.45),0 if front else math.pi)
    face=box('Fascia','blue',0,.033,0,1.36,.066,.434,.002)
    cut(face,0,-.057,.475,.219)
    box('Instrument well','well',0,.055,-.057,.469,.003,.212)
    box('HMI frame','black',0,.033,-.04,.198,.041,.153,.007)
    box('Brushed trim','steel',0,.011,-.04,.179,.004,.132,.002)
    box('Display','screen',0,.008,-.04,.148,.003,.094)
    badge()
    for s in [-1,1]:
        disc('Countersunk bolt','steel',s*.203,.05,-.14,.005,.008,8)
        box('Switch seat','black',s*.592,-.004,-.043,.093,.01,.087,.004)
        box('Switch plate','steel',s*.592,-.011,-.043,.073,.006,.069,.002)
        disc('Yellow collar','gold',s*.592,-.017,-.043,.027,.008)
        disc('Emergency stop','red',s*.592,-.029,-.043,.02,.019,12,0)
        box('Joint','well',s*.526,-.0006,.124,.002,.001,.184,0)
        for x in [.514,.538]:
            for z in [.19,.047,-.19]:
                disc('Fastener','steel',s*x,-.002,z,.005,.004,6)
        for x in [.26,.403,.64]:
            disc('Fastener','steel',s*x,-.002,.19,.005,.004,6)
    disc('Key bezel','black',.437,-.004,-.042,.037,.01)
    disc('Push button','key',.437,-.012,-.042,.029,.008)
    box('Warning','gold',.437,-.001,.042,.078,.002,.018,0)
    if front:
        cut(face,-.369,-.055,.224,.185)
        box('Black port','black',-.369,.055,-.055,.222,.004,.181)
        box('Warning','gold',-.37,-.001,.052,.077,.002,.016,0)
        box('Auxiliary socket','well',.314,-.004,-.044,.105,.009,.093,.003)
        disc('Plug','black',.314,-.011,-.044,.034,.008)
        for x in [-.135,.135]:
            for z in [-.067,.004]:
                disc('Socket bezel','gold',x,.041,z,.021,.026)
                disc('Connector','black',x,.026,z,.016,.006)
                disc('Contact','steel',x,.022,z,.006,.002,10)
        for x in [.265,.363]:
            for z in [-.084,-.004]:
                disc('Screw','steel',x,-.01,z,.004,.003,8)

assembly('CornerLight',(.835,-1.835,.336))
box('Gasket','black',0,0,0,.097,.014,.148,.006)
box('Trim','steel',0,-.008,0,.088,.006,.137,.003)
box('Housing','well',0,-.013,0,.08,.006,.128,.003)
box('Green lens','led',0,-.018,0,.04,.006,.098,.002)
box('Diffuser','core',0,-.022,0,.018,.003,.085)
for s in [-1,1]:
    disc('Screw','steel',s*.031,-.017,s*.054,.003,.003,8)

dest=Path(os.environ.get('AGV_OUTPUT_ROOT',str(root)))/'models'
dest.mkdir(exist_ok=True,parents=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(dest/'heavy-agv.blend'),compress=True)
runpy.run_path(str(Path(__file__).with_name('export_under_ride_agv.py')))

