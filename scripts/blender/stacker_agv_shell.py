"""Loft the stacker's curved nose. The runtime assembles mast, legs and forks."""
import bpy, json, math, runpy
from pathlib import Path
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree
root = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene['asset_stem'] = 'stacker-agv-shell'
scene['asset_module'] = 'stackerAgvShellAsset'
scene['parameters_json'] = '{}'
parent = bpy.data.objects.new('StackerShell', None)
scene.collection.objects.link(parent)
parent['mode'] = 'shell'
mat = bpy.data.materials.new('turquoise')
mat.use_nodes = True
shader = mat.node_tree.nodes['Principled BSDF']
shader.inputs['Base Color'].default_value = (.012, .58, .60, 1)
shader.inputs['Roughness'].default_value = .34
shader.inputs['Metallic'].default_value = .16
def finish(name, color, roughness):
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    bsdf = material.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = (*color, 1)
    bsdf.inputs['Roughness'].default_value = roughness
    return material

skirt = finish('graphite', (.032,.034,.037), .56)
lip = finish('rubber', (.016,.017,.018), .74)
seam = finish('coverSeam', (.010,.133,.141), .48)
side_panel = finish('sidePanel', (.125,.134,.142), .49)
badge = finish('lettering', (.82,.90,.90), .45)

# The lower trim and painted cover meet on the same lofted section.
rings = [
    (-.174,.723,.819,-.053),(-.163,.740,.831,-.055),
    (-.146,.741,.833,-.057),(-.137,.734,.827,-.056),
    (-.118,.751,.844,-.055),(-.025,.738,.831,-.059),
    (0,.720,.817,-.060),(.012,.718,.816,-.060),
    (.035,.724,.822,-.060),(.58,.723,.822,-.060),(.657,.723,.820,-.060),(.690,.707,.798,-.054),
    (.746,.713,.816,-.053),(.755,.706,.811,-.052),
    (.762,.710,.815,-.051),(.805,.700,.811,-.050),
    (.89,.630,.779,-.030),(.94,.540,.730,0),
]
verts, faces = [], []
for z, length, width, center in rings:
    for cx, cy, start in [(1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)]:
        for i in range(6):
            a = math.radians(start+i*18)
            radius = .117 if cx < 0 else .085
            # Raise the ends of the front flap into the shoulders.
            at_shoulder = (start == 90 and i == 4) or (start == 180 and i == 1)
            shoulder = {.746:.022,.755:.022,.762:.022,.805:.014,.89:.005}.get(z,0) if at_shoulder else 0
            verts.append((center+cx*(length/2-radius)+radius*math.cos(a),
                          cy*(width/2-radius)+radius*math.sin(a),z+shoulder))
        if start in (0,180):
            # Section vertex places the color break on the side skin.
            verts.append((center-length*.012,cy*width/2,z))
n = 26
for j in range(len(rings)-1):
    for i in range(n):
        a=j*n+i
        b=j*n+(i+1)%n
        faces.append((a,b,b+n,a+n))
faces.extend([tuple(reversed(range(n))),tuple(range((len(rings)-1)*n,len(rings)*n))])
mesh = bpy.data.meshes.new('Nose loft')
mesh.from_pydata(verts,[],faces)
mesh.update()
shell = bpy.data.objects.new('Curved service cover', mesh)
scene.collection.objects.link(shell)
shell.parent = parent
for material in (mat,skirt,lip,seam,side_panel):
    mesh.materials.append(material)
for poly in mesh.polygons:
    band = poly.index // n
    poly.use_smooth = len(poly.vertices)==4
    segment = poly.index % n
    if band < 3 or poly.index == len(faces)-2:
        poly.material_index = 2
    elif band < 7:
        poly.material_index = 1
    elif band < len(rings)-1 and (segment <= 5 or segment >= 19):
        poly.material_index = 4
    elif band == 13 and 11 <= segment <= 13:
        poly.material_index = 3
    else:
        poly.material_index = 0

# Project the white light strips onto the loft, following the shoulder normals.
surface = BVHTree.FromPolygons([Vector(v) for v in verts],faces)
for side in (-1,1):
    light_vertices = []
    for row in range(7):
        t = row / 6
        z = .813 + .096*t
        y = .262 - .026*t
        half = .0135 * (.7 if row in (0,6) else 1)
        for edge in (-1,1):
            point, normal, _, _ = surface.ray_cast(Vector((-1,side*y+edge*half,z)),Vector((1,0,0)))
            light_vertices.append(point + normal*.0022)
    lens_mesh = bpy.data.meshes.new('Surface-fit shoulder lens')
    lens_mesh.from_pydata(light_vertices,[],[(i+1,i,i+2,i+3) for i in range(0,12,2)])
    lens_mesh.update()
    lens = bpy.data.objects.new('Shoulder lamp',lens_mesh)
    scene.collection.objects.link(lens)
    lens.parent = parent
    lens_mesh.materials.append(badge)
    for poly in lens_mesh.polygons: poly.use_smooth = True

font = bpy.data.curves.new('Multiway face lettering', 'FONT')
font.body = 'Multiway'
font.align_x = 'CENTER'
font.align_y = 'CENTER'
font.size = .081
font.resolution_u = 3
wordmark = bpy.data.objects.new('Simplified Multiway wordmark', font)
scene.collection.objects.link(wordmark)
wordmark.parent = parent
wordmark.location = (-.424,0,.545)
wordmark.rotation_euler = Matrix((Vector((0,-1,0)),Vector((0,0,1)),Vector((-1,0,0)))).transposed().to_euler()
wordmark.data.materials.append(badge)
bpy.context.view_layer.objects.active = wordmark
wordmark.select_set(True)
bpy.ops.object.convert(target='MESH')
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'models/stacker-agv-shell.blend'),compress=True)
runpy.run_path(str(Path(__file__).with_name('export_under_ride_agv.py')))

