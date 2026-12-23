"""Loft the reach truck's curved front enclosure. The runtime assembles mast, legs and forks."""
import bpy, json, math, runpy
from pathlib import Path
root = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene['asset_stem'] = 'reach-agv-shell'
scene['asset_module'] = 'reachAgvShellAsset'
scene['parameters_json'] = '{}'
parent = bpy.data.objects.new('ReachShell', None)
scene.collection.objects.link(parent)
parent['mode'] = 'shell'
mat = bpy.data.materials.new('ivory')
mat.use_nodes = True
shader = mat.node_tree.nodes['Principled BSDF']
shader.inputs['Base Color'].default_value = (.86, .86, .83, 1)
shader.inputs['Roughness'].default_value = .34
shader.inputs['Metallic'].default_value = .16
graphite = bpy.data.materials.new('graphite')
graphite.use_nodes = True
finish = graphite.node_tree.nodes['Principled BSDF']
finish.inputs['Base Color'].default_value = (.020, .022, .024, 1)
finish.inputs['Roughness'].default_value = .48
rubber = bpy.data.materials.new('rubber')
rubber.use_nodes = True
rubber.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (.012,.013,.014,1)

# All three pieces share the same contour at their seams.
rings = [
    (-.180,.714,.806,-.053),(-.168,.747,.826,-.055),
    (-.140,.751,.831,-.056),(-.131,.737,.820,-.056),
    (-.121,.745,.824,-.055),(-.035,.720,.813,-.063),
    (0,.707,.800,-.068),(.009,.696,.793,-.068),
    (.20,.690,.800,-.070),(.56,.685,.785,-.068),(.83,.664,.766,-.061),
    (.925,.638,.753,-.049),(.934,.638,.753,-.049),
    (.991,.614,.749,-.030),(1.035,.571,.728,-.009),(1.060,.559,.717,-.004),
]
verts, faces = [], []
for z, length, width, center in rings:
    for cx,cy,start in [(1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)]:
        for i in range(6):
            a=math.radians(start+i*18)
            radius = .128 if cx < 0 else .076
            verts.append((center+cx*(length/2-radius)+radius*math.cos(a),cy*(width/2-radius)+radius*math.sin(a),z))
        if start == 90:
            for fraction in (.62,.32,0,-.32,-.62):
                verts.append((center-length/2-.034*(1-fraction**2),fraction*(width/2-.128),z))
n=29
for j in range(len(rings)-1):
    for i in range(n):
        a=j*n+i;b=j*n+(i+1)%n
        faces.append((a,b,b+n,a+n))
faces.extend([tuple(reversed(range(n))),tuple(range((len(rings)-1)*n,len(rings)*n))])
mesh=bpy.data.meshes.new('Nose loft')
mesh.from_pydata(verts,[],faces);mesh.update()
shell=bpy.data.objects.new('Curved service cover',mesh);scene.collection.objects.link(shell)
shell.parent=parent
for finish in (mat,graphite,rubber): mesh.materials.append(finish)
for poly in mesh.polygons:
    band = poly.index // n
    poly.use_smooth = len(poly.vertices)==4
    poly.material_index = 2 if band < 3 else 1 if band < 7 or band >= 12 else 0
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'models/reach-agv-shell.blend'),compress=True)
runpy.run_path(str(Path(__file__).with_name('export_under_ride_agv.py')))
