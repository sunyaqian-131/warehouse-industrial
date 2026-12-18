"""CTU exterior modules. Local axes X rear, Y left, Z up. Metres."""
import bpy, math, sys, json, runpy, os
from pathlib import Path
from mathutils import Matrix
root=Path(__file__).resolve().parents[2]
params=json.loads(Path(sys.argv[-1]).read_text(encoding='utf-8-sig'))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene['asset_stem']='tote-robot'
scene['asset_module']='toteRobotBlenderAsset'
scene['parameters_json']=json.dumps(params)
palette={}
for name,color in dict(pearl='e0e1e2',alloy='93989e',rubber='16191d',graphite='383b41',
                       orange='ff721e',red='ec2222',gold='ffb500',light='dcffff',blue='076dda').items():
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    bs=m.node_tree.nodes['Principled BSDF']
    rgb=[(v/255)**2.2 for v in bytes.fromhex(color)]+[1]
    bs.inputs['Base Color'].default_value=rgb
    m.diffuse_color=rgb
    bs.inputs['Metallic'].default_value=.35 if name in ['alloy','pearl'] else .12
    bs.inputs['Roughness'].default_value=.46
    if name in ['light','blue']:
        bs.inputs['Emission Color'].default_value=rgb
        bs.inputs['Emission Strength'].default_value=.9
    palette[name]=m

def assembly(name,location):
    global parent
    parent=bpy.data.objects.new(name,None)
    scene.collection.objects.link(parent)
    parent['mode']=name
    parent.location=location
    parent.empty_display_size=.06

def finish(name,mat,r=0):
    o=bpy.context.object
    o.name=name
    o.parent=parent
    o.data.materials.append(palette[mat])
    if r:
        b=o.modifiers.new('Edge fillet','BEVEL')
        b.width=r
        b.segments=2 if r>=.008 else 1
        b.harden_normals=True
        o.modifiers.new('Panel normals','WEIGHTED_NORMAL')
    return o

def box(name,mat,pos,size,r=.002):
    bpy.ops.mesh.primitive_cube_add(size=1,location=pos)
    bpy.context.object.data.transform(Matrix.Diagonal((*size,1)))
    return finish(name,mat,r)

def cylinder(name,mat,pos,r,d,side=False):
    bpy.ops.mesh.primitive_cylinder_add(vertices=16,radius=r,depth=d,location=pos,
        rotation=(math.pi/2 if side else 0,0,0))
    return finish(name,mat,0 if d<.01 else .0015)

def profile(name,mat,points,a,b,r,side=False):
    # Extrude either a deck plan or a side elevation.
    n=len(points)
    verts=[(x,-v,y) if side else (x,y,v) for v in [a,b] for x,y in points]
    faces=[list(reversed(range(n))),list(range(n,2*n))]
    faces.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n))
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(verts,[],faces)
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active=obj
    finish(name,mat,r)

def label(body,pos,size,mat,vertical=False):
    bpy.ops.object.text_add(location=pos)
    o=bpy.context.object
    o.data.body=body
    o.data.align_x='CENTER'
    o.data.align_y='CENTER'
    o.data.size=size
    o.data.resolution_u=4
    o.data.shear=.15
    o.rotation_euler=(Matrix.Rotation(math.pi/2,4,'X')@Matrix.Rotation(math.pi/2 if vertical else 0,4,'Z')).to_euler()
    bpy.ops.object.convert(target='MESH')
    finish(body,mat)

assembly('MobileBase',(0,0,0))
outline=[(-.57,-.45),(.688,-.45),(.76,-.38),(.76,.38),(.688,.45),(-.57,.45)]
outline.extend((-.57-.19*math.sin(i*math.pi/20),.45*math.cos(i*math.pi/20)) for i in range(1,20))
for name,mat,k,z,h,bevel in [('Skirt','rubber',.986,.022,.042,.006),('Bumper','graphite',1,.043,.061,.005),
    ('Body','pearl',.994,.062,.115,.013),('Deck','graphite',.953,.116,.129,.005)]:
    profile(name,mat,[(x*k,y*k) for x,y in outline],z,h,bevel)
for s in [-1,1]:
    cylinder('Drive','rubber',(.03,s*.32,.082),.082,.092,True)
    for x in [-.46,.58]:
        cylinder('Caster','rubber',(x,s*.34,.049),.049,.043,True)
    for x in [-.41,-.21,.62]:
        cylinder('Ultrasonic','rubber',(x,s*.448,.087),.014,.009,True)
    profile('Shoulder','pearl',[(-.16,.098),(.718,.098),(.718,.202),(.615,.226),(.615,.261),
        (.72,.264),(.72,.319),(.035,.319),(-.018,.293),(-.115,.129)],s*.366-.073,s*.366+.073,.014,True)
    profile('Inset','graphite',[(-.064,.073),(.462,.073),(.462,.163),(.346,.264),(.06,.264)],
        s*.438-.006,s*.438+.006,.005,True)
    profile('Badge','rubber',[(-.032,.087),(.44,.087),(.44,.154),(.338,.245),(.075,.245)],
        s*.445-.003,s*.445+.003,.002,True)
    box('Rear scanner','rubber',(.662,s*.381,.236),(.082,.082,.044),.009)
    cylinder('Lidar','rubber',(-.546,s*.363,.162),.038,.066)
    cylinder('Optics','blue',(-.546,s*.363,.198),.029,.005)
    cylinder('Cap','graphite',(-.546,s*.363,.204),.038,.007)
box('Rear cover','alloy',(.486,0,.201),(.415,.588,.14),.024)
label('CTU',(.18,-.449,.184),.072,'orange')
for i in range(3):
    box('Stripe','orange',(.151-i*.014,-.449,.138-i*.009),(.122-i*.028,.001,.004),0)
for i,m in enumerate(['red','blue']):
    cylinder('Switch',m,(-.609,-.268+i*.052,.138),.019,.018)

assembly('Crown',(.13,0,3.95))
box('Bridge','pearl',(0,0,-.041),(.203,.824,.082),.019)
box('Gasket','graphite',(-.089,0,-.055),(.031,.752,.054),.01)
box('Crossmember','alloy',(-.105,0,-.048),(.009,.68,.029),.004)
box('Reader','rubber',(0,0,-.094),(.112,.158,.024),.005)
box('Lens','alloy',(0,0,-.11),(.074,.129,.008))
assembly('Controls',(.13,-.41,.32))
label('HIKROBOT',(0,-.001,.49),.086,'graphite',True)
box('Signal surround','alloy',(0,-.008,1.17),(.047,.016,.241),.007)
box('Lamp','light',(0,-.019,1.17),(.029,.012,.214),.005)
box('Pedestal','alloy',(0,-.013,.984),(.104,.026,.102),.006)
cylinder('Collar','gold',(0,-.035,.984),.036,.018,True)
cylinder('Emergency stop','red',(0,-.055,.984),.026,.025,True)
box('Decal','light',(0,-.001,.853),(.074,.001,.117),0)
box('Warning','red',(0,-.002,.898),(.067,.001,.015),0)
for i in range(3):
    box('Print','graphite',(0,-.002,.877-i*.009),(.058,.001,.003),0)
cylinder('Sign','red',(0,-.003,.826),.022,.002,True)
cylinder('Sign center','pearl',(0,-.005,.826),.016,.001,True)
box('Slash','red',(0,-.006,.826),(.041,.001,.005),0).rotation_euler.y=.8

assembly('ToteExtractor',(0,0,.146))
cylinder('Bearing','alloy',(-.274,0,.023),.233,.046)
box('Cradle','graphite',(-.258,0,.061),(.586,.529,.029),.006)
for s in [-1,1]:
    box('Carriage','rubber',(-.231,s*.266,.137),(.553,.081,.202),.013)
    box('Door','graphite',(-.254,s*.307,.142),(.408,.007,.164),.003)
    for z in [.104,.159]:
        cylinder('Fastener','alloy',(-.47,s*.307,z),.009,.008,True)
    for z in [.093,.188]:
        box('Track','alloy',(-.247,s*.223,z),(.506,.012,.018))
    box('Slide block','alloy',(.043,s*.27,.155),(.083,.063,.138),.005)
box('Back stop','rubber',(-.013,0,.129),(.046,.441,.093),.004)
label('!',(-.114,-.312,.168),.054,'orange')

# Store editable modules at their reference positions. JS adds the variable rack.
dest=Path(os.environ.get('AGV_OUTPUT_ROOT',str(root)))/'models'
dest.mkdir(exist_ok=True,parents=True)
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(dest/'tote-robot.blend'),compress=True)
runpy.run_path(str(Path(__file__).with_name('export_under_ride_agv.py')))

