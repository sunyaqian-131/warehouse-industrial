"""Black and white Haitian stacker body. Motion is assembled by StackerAgv.js."""
import bpy, math, runpy
from pathlib import Path
from mathutils import Matrix, Vector

root = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene['asset_stem'] = 'haitian-stacker-shell'
scene['asset_module'] = 'haitianStackerShellAsset'
scene['parameters_json'] = '{}'
parent = bpy.data.objects.new('HaitianStackerShell', None)
scene.collection.objects.link(parent)
parent['mode'] = 'shell'

def finish(name, color, roughness):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes['Principled BSDF']
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    return mat

# Heights, length, width, center offset, and half-width of the dark fascia.
sections = [
    (-.174,.74,.80,-.035,.15),(-.151,.77,.84,-.038,.15),
    (-.129,.77,.84,-.038,.15),(-.099,.743,.813,-.034,.15),
    (.000,.728,.803,-.033,.15),(.018,.727,.802,-.033,.16),
    (.100,.734,.810,-.035,.142),(.245,.730,.807,-.033,.102),
    (.470,.728,.801,-.031,.088),(.601,.727,.798,-.028,.103),
    (.688,.721,.794,-.021,.154),(.752,.705,.785,-.013,.218),
    (.803,.688,.777,-.003,.237),(.881,.602,.755,.041,.230),
    (.923,.525,.736,.078,.207),
]
verts, faces, slots = [], [], []
for z, length, width, center, fascia in sections:
    for sx, sy, start in ((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)):
        radius = .079 if sx < 0 else .070
        for i in range(6):
            angle = math.radians(start+18*i)
            verts.append((center+sx*(length/2-radius)+radius*math.cos(angle),
                          sy*(width/2-radius)+radius*math.sin(angle),z))
        if start == 90:
            verts += [(center-length/2-.007,side*fascia,z) for side in (1,-1)]
n = 26
for row in range(len(sections)-1):
    for i in range(n):
        a, b = row*n+i, row*n+(i+1)%n
        faces.append((a,b,b+n,a+n))
        slots.append(2 if row < 3 else 0 if row < 5 or row >= 12 or i == 12 else 1)
faces += [tuple(reversed(range(n))),tuple(range((len(sections)-1)*n,len(sections)*n))]
slots += [2,0]
mesh = bpy.data.meshes.new('Continuous two-tone shroud')
mesh.from_pydata(verts,[],faces)
mesh.update()
shell = bpy.data.objects.new('Painted body',mesh)
scene.collection.objects.link(shell)
shell.parent = parent
for material in (finish('graphite',(.022,.026,.030),.45),
                 finish('ivory',(.83,.85,.87),.43),
                 finish('rubber',(.015,.016,.018),.75)):
    mesh.materials.append(material)
for polygon, slot in zip(mesh.polygons,slots):
    polygon.material_index = slot
    polygon.use_smooth = len(polygon.vertices)==4

white = finish('lettering',(.91,.94,.97),.42)
up = Vector((.23,0,1)).normalized()
right = Vector((0,-1,0))
orientation = Matrix((right,up,right.cross(up))).transposed().to_euler()
for title,z,size,x in [('HAITIAN',.730,.064,-.386),('SMART SOLUTIONS',.684,.024,-.398)]:
    font = bpy.data.curves.new(title,'FONT')
    font.body=title
    font.align_x='CENTER'
    font.align_y='CENTER'
    font.size=size
    font.resolution_u=3
    sign=bpy.data.objects.new(title,font)
    scene.collection.objects.link(sign)
    sign.parent=parent
    sign.location=(x,0,z)
    sign.rotation_euler=orientation
    font.materials.append(white)
    bpy.context.view_layer.objects.active=sign
    sign.select_set(True)
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.select_all(action='DESELECT')

bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'models/haitian-stacker-shell.blend'),compress=True)
runpy.run_path(str(Path(__file__).with_name('export_under_ride_agv.py')))
