"""Loft the stacker's curved nose. The runtime assembles mast, legs and forks."""
import bpy, json, math, runpy
from pathlib import Path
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
shader.inputs['Base Color'].default_value = (.009, .52, .54, 1)
shader.inputs['Roughness'].default_value = .34
shader.inputs['Metallic'].default_value = .16
verts, faces = [], []
for z, length, width, center in [(0,.69,.80,-.06),(.022,.72,.82,-.06),(.68,.72,.82,-.06),(.805,.70,.81,-.05),(.89,.63,.78,-.03),(.94,.54,.73,0)]:
    for cx,cy,start in [(1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)]:
        for i in range(6):
            a=math.radians(start+i*18)
            verts.append((center+cx*(length/2-.085)+.085*math.cos(a),cy*(width/2-.085)+.085*math.sin(a),z))
n=24
for j in range(5):
    for i in range(n):
        a=j*n+i;b=j*n+(i+1)%n
        faces.append((a,b,b+n,a+n))
faces.extend([tuple(reversed(range(n))),tuple(range(5*n,6*n))])
mesh=bpy.data.meshes.new('Nose loft')
mesh.from_pydata(verts,[],faces);mesh.update()
shell=bpy.data.objects.new('Curved service cover',mesh);scene.collection.objects.link(shell)
shell.parent=parent;mesh.materials.append(mat)
for poly in mesh.polygons: poly.use_smooth=len(poly.vertices)==4
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(root/'models/stacker-agv-shell.blend'),compress=True)
runpy.run_path(str(Path(__file__).with_name('export_under_ride_agv.py')))
