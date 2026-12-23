"""Photo-guided under-ride AMR. X is length (front -X), Blender Z is up.
Run through npm run build:amr -- --params models/under-ride-amr.parameters.json.
Named assemblies export to the runtime factory; the .blend keeps live cutters.
"""
import bpy, bmesh, math, json, sys, os, runpy
from pathlib import Path
from mathutils import Matrix

ROOT = Path(__file__).resolve().parents[2]
OUTPUT = Path(os.environ.get('AGV_OUTPUT_ROOT', str(ROOT))).resolve()
args = sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
config = Path(args[0]) if args else ROOT/'models/under-ride-amr.parameters.json'

def read_parameters(path):
    return json.loads(path.read_text(encoding='utf-8-sig'))

defaults = read_parameters(ROOT/'models/under-ride-amr.parameters.json')
overrides = read_parameters(config)
unknown = overrides.keys()-defaults.keys()
if unknown:
    raise ValueError('Unknown AMR dimension: '+', '.join(sorted(unknown)))
p = {**defaults, **overrides}
if 'width' in overrides and 'wheelTrack' not in overrides:
    p['wheelTrack'] = p['width']-(defaults['width']-defaults['wheelTrack'])
if 'length' in overrides and 'wheelBase' not in overrides:
    p['wheelBase'] = p['length']*defaults['wheelBase']/defaults['length']
for key, value in p.items():
    if type(value) not in (int, float) or not math.isfinite(value) or value <= 0:
        raise ValueError(key+' must be positive')
L, W, H = p['length'], p['width'], p['baseHeight']
clear = p['groundClearance']
PL, PW, PT, PZ = p['plateLength'], p['plateWidth'], p['plateThickness'], p['plateHeight']
PR = p['plateRadius']
D, tread, track = p['wheelDiameter'], p['wheelWidth'], p['wheelTrack']
r = D/2
if min(L, W) < .8 or H < .16 or H > .30:
    raise ValueError('Base enclosure does not fit the equipment bay')
if min(PL, PW) < .50 or PR >= min(PL, PW)/2-.004 or PT < .012 or PT > .05:
    raise ValueError('Lift plate, corner radius or thickness does not fit')
if p['stroke'] > .15 or PZ < H+.043 or PZ > H+.10:
    raise ValueError('Lift stroke or plate height exceeds the mechanism')
if clear >= .045 or D > H-.036 or track+tread > W or track < tread+.10 or p['wheelBase'] > L-.2:
    raise ValueError('Wheels, track or axle spacing do not fit')

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for collection in list(bpy.data.collections):
    if collection.name != 'Collection':
        bpy.data.collections.remove(collection)
bpy.context.scene['asset_stem'] = 'under-ride-amr'
bpy.context.scene['asset_module'] = 'underRideAmrBlenderAsset'
scene = bpy.context.scene

def linear(c):
    return c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4

mats = {}
def material(name, hexcolor, metal, rough, emission=None):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    rgb = tuple(linear(((hexcolor>>shift)&255)/255) for shift in (16, 8, 0))
    bs = m.node_tree.nodes['Principled BSDF']
    bs.inputs['Base Color'].default_value = (*rgb, 1)
    bs.inputs['Metallic'].default_value = metal
    bs.inputs['Roughness'].default_value = rough
    if emission:
        bs.inputs['Emission Color'].default_value = (*emission, 1)
        bs.inputs['Emission Strength'].default_value = .55
    m['metalness'] = metal
    m['roughness'] = rough
    mats[name] = m
    return m

material('orange', 0xff893d, .10, .30)
material('carbon', 0x24282b, .16, .52)
material('insert', 0x383b40, 0, .54)
material('wheelFace', 0x68696b, .14, .56)
# Match lift_agv.py's carbon finish, including its gamma conversion.
deck_finish = material('plate', 0x26292d, .13, .46)
deck_rgba = [(v/255)**2.2 for v in bytes.fromhex('26292d')] + [1]
deck_finish.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = deck_rgba
deck_finish.diffuse_color = deck_rgba
material('rubber', 0x121516, 0, .80)
material('steel', 0x8b9197, .78, .34)
material('glass', 0x131f26, .24, .16)
material('red', 0xe02b22, .05, .32)
material('gold', 0xffbe24, .08, .42)

def part(name, mode, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(o)
    o.location = loc
    o['mode'] = mode
    o.empty_display_size = .03
    return o

def attach(o, name, mat, parent):
    o.name = name
    o.parent = parent
    o.data.materials.append(mats[mat])
    return o

def bevel(o, width=.0012, segments=2):
    m = o.modifiers.new('Manufactured edge radius', 'BEVEL')
    m.width = width
    m.segments = segments
    m.harden_normals = True
    m = o.modifiers.new('Weighted surface normals', 'WEIGHTED_NORMAL')
    m.keep_sharp = True
    m.weight = 40
    return o

def cube(name, mat, pos, size, parent, radius=.0012):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    attach(o, name, mat, parent)
    if radius and min(size) > .0016:
        bevel(o, radius, 1)
    return o

box = cube

def cylinder(name, mat, pos, radius, depth, parent, axis='z', vertices=48, edge=.0008):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=pos)
    o = bpy.context.object
    if axis == 'x':
        o.rotation_euler[1] = math.pi/2
    if axis == 'y':
        o.rotation_euler[0] = math.pi/2
    attach(o, name, mat, parent)
    for poly in o.data.polygons:
        poly.use_smooth = len(poly.vertices) == 4
    for poly in o.data.polygons:
        if len(poly.vertices) == 2*vertices:
            poly.use_smooth = False
    if edge and radius >= .01:
        bevel(o, edge, 1)
    return o

def polish(o, smooth_quads=True, sharp_angle=38):
    # Recalculated outward normals keep hand-lofted shells renderable.
    bm = bmesh.new()
    bm.from_mesh(o.data)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(o.data)
    bm.free()
    o.data.update()
    trees = o.data
    for poly in trees.polygons:
        poly.use_smooth = smooth_quads and len(poly.vertices) == 4
    for edge in trees.edges:
        edge.use_edge_sharp = False
    link = {}
    for poly in trees.polygons:
        for key in poly.edge_keys:
            link.setdefault(key, []).append(poly.index)
    normals = [poly.normal.copy() for poly in trees.polygons]
    for edge in trees.edges:
        faces = link.get(edge.key, [])
        if len(faces) == 2:
            if normals[faces[0]].angle(normals[faces[1]], 0) > math.radians(sharp_angle):
                edge.use_edge_sharp = True
        elif len(faces) == 1 and smooth_quads:
            edge.use_edge_sharp = True
    return o

def outline(length, width, radius, steps=8):
    points = []
    for cx, cy, start in [(length/2-radius, width/2-radius, 0),
                          (-length/2+radius, width/2-radius, math.pi/2),
                          (-length/2+radius, -width/2+radius, math.pi),
                          (length/2-radius, -width/2+radius, 3*math.pi/2)]:
        for i in range(steps+1):
            angle = start+i*math.pi/2/steps
            points.append((cx+radius*math.cos(angle), cy+radius*math.sin(angle)))
    return points

def shell_from_parts(name, bands, materials, segments, corner, parent=None):
    """Closed lofted solid; one material per band, caps close the body."""
    rows = len(bands)
    verts = []
    for radius, z in bands:
        for i in range(segments):
            x, y = rectangular_contour(math.tau*i/segments, radius, corner)
            verts.append((x, y, z))
    faces, face_mats = [], []
    for row in range(rows-1):
        for i in range(segments):
            j = (i+1) % segments
            faces.append((row*segments+i, row*segments+j,
                          (row+1)*segments+j, (row+1)*segments+i))
            face_mats.append(materials[row])
    faces.append(tuple(reversed(range(segments))))
    face_mats.append(materials[0])
    faces.append(tuple((rows-1)*segments+i for i in range(segments)))
    face_mats.append(materials[-1])
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    o = bpy.data.objects.new(name, data)
    scene.collection.objects.link(o)
    o.parent = parent
    for index, mat in enumerate(dict.fromkeys(materials)):
        data.materials.append(mats[mat])
    order = list(dict.fromkeys(materials))
    for poly in data.polygons:
        poly.material_index = order.index(face_mats[poly.index])
    polish(o)
    return o

def prism(name, levels, materials):
    """Rounded rectangular plate lofted through (z, length, width, radius)."""
    outlines = [outline(l, w, rad) for _, l, w, rad in levels]
    count = len(outlines[0])
    verts = [(x, y, z) for (z, _, _, _), points in zip(levels, outlines) for x, y in points]
    faces, face_mats = [], []
    for row in range(len(levels)-1):
        for i in range(count):
            j = (i+1) % count
            faces.append((row*count+i, row*count+j, (row+1)*count+j, (row+1)*count+i))
            face_mats.append(materials[row])
    faces.append(tuple(reversed(range(count))))
    face_mats.append(materials[0])
    faces.append(tuple((len(levels)-1)*count+i for i in range(count)))
    face_mats.append(materials[-1])
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    o = bpy.data.objects.new(name, data)
    scene.collection.objects.link(o)
    order = list(dict.fromkeys(materials))
    for mat in order:
        data.materials.append(mats[mat])
    for poly in data.polygons:
        poly.material_index = order.index(face_mats[poly.index])
    return polish(o)

def ring(name, mat, bands, parent, segments=72, corner=None, caps=False):
    rows = len(bands)
    verts = []
    for radius, z in bands:
        for i in range(segments):
            if corner is None:
                x, y = radius*math.cos(math.tau*i/segments), radius*math.sin(math.tau*i/segments)
            else:
                x, y = rectangular_contour(math.tau*i/segments, radius, corner)
            verts.append((x, y, z))
    faces = []
    for row in range(rows-1):
        for i in range(segments):
            j = (i+1) % segments
            faces.append((row*segments+i, row*segments+j,
                          (row+1)*segments+j, (row+1)*segments+i))
    if caps:
        faces.append(tuple(reversed(range(segments))))
        faces.append(tuple((rows-1)*segments+i for i in range(segments)))
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    o = bpy.data.objects.new(name, data)
    scene.collection.objects.link(o)
    attach(o, name, mat, parent)
    return polish(o)

def rectangular_contour(a, radius, corner):
    inset = (.5-radius)*min(L, W)
    hx, hy = L/2-inset, W/2-inset
    cr = max(.02, corner-inset)
    dx, dy = abs(math.cos(a)), abs(math.sin(a))
    if dx > 1e-9 and hx*dy/dx <= hy-cr:
        t = hx/dx
    elif dy > 1e-9 and hy*dx/dy <= hx-cr:
        t = hy/dy
    else:
        cx, cy = hx-cr, hy-cr
        dot = dx*cx+dy*cy
        t = dot+math.sqrt(max(0, dot*dot-cx*cx-cy*cy+cr*cr))
    return (math.copysign(t*dx, math.cos(a)), math.copysign(t*dy, math.sin(a)))

def boolean(o, cutter, name='Machined opening'):
    m = o.modifiers.new(name+' '+cutter.name, 'BOOLEAN')
    m.operation = 'DIFFERENCE'
    m.solver = 'EXACT'
    m.object = cutter
    cutter.hide_render = True
    cutter.display_type = 'WIRE'
    return m

def cutter_cube(name, pos, size, radius=.006):
    o = cube(name, 'carbon', pos, size, None, radius)
    o['cutter'] = True
    return o

def panel(name, mat, points, thickness, parent, sign=-1, offset=0):
    """Profile in (y, z), extruded along X; sign -1 faces the front."""
    count = len(points)
    verts = [(x, y, z) for x in (offset, thickness*sign+offset) for y, z in points]
    faces = [list(reversed(range(count))), list(range(count, 2*count))]
    faces.extend((i, (i+1) % count, (i+1) % count+count, i+count) for i in range(count))
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    o = bpy.data.objects.new(name, data)
    scene.collection.objects.link(o)
    attach(o, name, mat, parent)
    return polish(o)

corner = min(.118, min(L, W)/2-.06)
body = part('BodyShell', 'shell')
skirtTop = clear+(H-clear)*.22
shoulderTop = clear+(H-clear)*.855

# Black impact skirt, orange shoulder, carbon upper cover share one contour.
skirt = ring('Lower impact skirt', 'rubber', [
    (.478, clear), (.502, clear+.004), (.512, clear+.009),
    (.5125, clear+.015), (.510, clear+.018), (.504, clear+.020),
    (.511, clear+.023), (.512, clear+.027), (.508, skirtTop-.003),
    (.498, skirtTop)], body, 96, corner, caps=True)
shoulder = shell_from_parts('Moulded orange shoulder', [
    (.485, skirtTop-.003), (.498, skirtTop), (.5, skirtTop+.006),
    (.5, shoulderTop-.019), (.498, shoulderTop-.009),
    (.492, shoulderTop-.003), (.483, shoulderTop),
], ['orange']*6, 96, corner, body)
cover = shell_from_parts('Carbon upper cover', [
    (.479, shoulderTop-.002), (.481, shoulderTop+.001),
    (.468, H-.006), (.456, H-.001), (.446, H),
], ['carbon']*4, 96, corner, body)


under = part('Undertray', 'shell')
# Closed tub: the top cap seals the view from below up to the cover.
pan = shell_from_parts('Closed lower pan', [
    (.4420, clear+.0016), (.4640, clear+.0032), (.4660, clear+.012), (.4660, clear+.045),
], ['carbon']*3, 48, corner, under)

# Exposed drive wheels sit in machined arches, as on the latent AGV.
def arch_rim(name, mat, centre, radius_in, radius_out, y0, y1, parent, seg=32):
    verts = []
    for i in range(seg+1):
        a = math.pi*i/seg
        ca, sa = math.cos(a), math.sin(a)
        for radius in (radius_in, radius_out):
            for y in (y0, y1):
                verts.append((centre+radius*ca, y, r+radius*sa))
    faces = []
    for i in range(seg):
        b, n = i*4, (i+1)*4
        faces.extend([(b, b+1, n+1, n), (b+2, n+2, n+3, b+3),
                      (b, n, n+2, b+2), (b+1, b+3, n+3, n+1)])
    faces.extend([(0, 2, 3, 1), (seg*4, seg*4+1, seg*4+3, seg*4+2)])
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    o = bpy.data.objects.new(name, data)
    scene.collection.objects.link(o)
    attach(o, name, mat, parent)
    return polish(o, sharp_angle=30)

for side in [-1, 1]:
    # Each shell gets its own cut offsets so the machined walls never coincide.
    for index, shell in enumerate((skirt, shoulder, pan)):
        inner = (track-tread)/2-.009-index*.0035
        cavity = W/2-inner+.055
        centre = side*(inner+cavity/2)
        bpy.ops.mesh.primitive_cylinder_add(vertices=32, radius=r+.008, depth=cavity,
            location=(0, centre, r), rotation=(math.pi/2, 0, 0))
        arch = bpy.context.object
        arch.name = 'CUT radiused wheel arch'
        arch['cutter'] = True
        slot = cutter_cube('CUT wheel exit', (0, centre, r/2-.009+index*.002),
                           (D+.014-index*.002, cavity+.0006, r+.020), .004)
        boolean(shell, arch, 'Machined')
        boolean(shell, slot, 'Machined')
    arch_rim('Wheel arch trim', 'carbon', 0, r+.002, r+.023,
             side*(W/2-.016), side*(W/2+.003), body, 24)

# Bearing seat between the fixed skirt and the rotating deck.
bearing = part('BearingCover', 'bodyTop', (0, 0, H))
cylinder('Bearing base', 'carbon', (0, 0, .008), .238, .016, bearing, vertices=48, edge=.0015)
cylinder('Bearing seal', 'rubber', (0, 0, .0185), .222, .005, bearing, vertices=48, edge=0)
cylinder('Bearing hub', 'steel', (0, 0, .023), .128, .004, bearing, vertices=40, edge=.0008)

guide = part('LiftGuide', 'liftGuide', (-.395, 0, H))
# Keep the full guide below the underside of the lowered rotating plate.
guide_top = PZ-H-.004
post_bottom = .002
collar_depth = .006
post_top = guide_top-collar_depth
cylinder('Guide post', 'carbon', (0, 0, (post_bottom+post_top)/2), .019,
         post_top-post_bottom, guide, vertices=24, edge=.0015)
cylinder('Guide boot', 'rubber', (0, 0, .006), .026, .012, guide, vertices=24, edge=.0012)
cylinder('Guide collar', 'steel', (0, 0, guide_top-collar_depth/2), .021,
         collar_depth, guide, vertices=24, edge=.0008)

# Front operator fascia wraps the painted shell instead of a flat bolted plate.
front = part('FrontControls', 'front', (-L/2, 0, skirtTop))
# Sloping shoulders leave the orange central sensor surround exposed.
profile = [(-.303, -.002), (-.303, .067), (-.129, .067),
           (-.086, .031), (-.078, .029), (.078, .029),
           (.086, .031), (.129, .067), (.303, .067), (.303, -.002)]
fascia = panel('Recessed service panel', 'carbon', profile, .015, front, -1, .008)
bevel(fascia, .0025, 3)
box('Navigation window', 'glass', (-.002, 0, .067), (.012, .094, .046), front, .005)
for lateral in [.219, .256]:
    for height in [.016, .045]:
        cylinder('Socket seat', 'rubber', (-.008, lateral, height), .011, .003, front, 'x', 20, 0)
        cylinder('Socket rim', 'steel', (-.010, lateral, height), .008, .002, front, 'x', 20, 0)
        cylinder('Socket key', 'rubber', (-.011, lateral, height), .006, .002, front, 'x', 16, 0)
for side in [-1, 1]:
    cylinder('Panel screw', 'rubber', (-.007, side*.285, .041), .0045, .003, front, 'x', 12, 0)
for name, mat, x, radius in [('bezel','rubber',-.009,.032), ('collar','carbon',-.015,.024),
                              ('button','red',-.022,.016)]:
    cylinder('Emergency '+name, mat, (x, -.218, .032), radius, .008, front, 'x', 32, .001)

rear = part('RearSensor', 'rear', (L/2-.004, 0, clear+(H-clear)*.50))
panel('Rear scanner housing', 'carbon', [
    (-.055, -.026), (.055, -.026), (.055, .026), (-.055, .026),
], -.012, rear, 1)
panel('Rear scan window', 'glass', [
    (-.044, -.018), (.044, -.018), (.044, .018), (-.044, .018),
], -.0155, rear, 1, .0012)

# Exposed drive wheels and low support rollers, detailed like the latent AGV.
for side in [-1, 1]:
    wheel = part('DriveWheel'+('Left' if side > 0 else 'Right'), 'wheel', (0, 0, 0))
    out = -side
    cylinder('Drive tread', 'rubber', (0, 0, 0), r, tread, wheel, 'y', 40, .002)
    cylinder('Wheel face', 'carbon', (0, out*(tread/2+.0012), 0), r*.954, .0025, wheel, 'y', 40, .0012)
    cylinder('Wheel boss', 'wheelFace', (0, out*(tread/2+.0034), 0), r*.76, .0035, wheel, 'y', 40, .0012)
    for i in range(10):
        a = math.tau*i/10+math.pi/10
        cylinder('Wheel bolt', 'rubber',
                 (r*.75*math.cos(a), out*(tread/2+.0052), r*.75*math.sin(a)),
                 .003, .002, wheel, 'y', 6, 0)
    box('Wheel index', 'orange', (.034, out*(tread/2+.006), 0), (.031, .002, .009), wheel, .0008)
    caster = part('Caster'+('Front' if side > 0 else 'Rear'), 'caster', (side*p['wheelBase']/2, 0, .027))
    cylinder('Support roller', 'rubber', (0, 0, 0), .027, .036, caster, 'y', 12, .001)

# Lift deck: the origin is the top face, so runtime scaling anchors the surface.
plate = part('LoadPlate', 'plate', (0, 0, PZ+PT))
deckTop = PZ+PT
deck = prism('Satin lift plate', [
    (-PT, PL-.007, PW-.007, PR-.004), (-PT+.0025, PL, PW, PR),
    (-.0025, PL, PW, PR), (0, PL-.006, PW-.006, PR-.0035),
], ['carbon', 'carbon', 'plate'])
deck.parent = plate
pocket = cylinder('CUT central pocket', 'carbon', (0, 0, deckTop-PT*.30), .104, PT*.72, None, vertices=48, edge=0)
pocket['cutter'] = True
boolean(deck, pocket, 'Machined')
ring('Pocket liner', 'rubber', [(.0985, -.0105), (.1032, -.0105), (.1032, -.0012), (.0985, -.0012)], plate, 48)
cylinder('Pocket floor', 'plate', (0, 0, -.0108), .098, .0018, plate, vertices=48, edge=0)
box('Recess trim', 'rubber', (0, 0, -.008), (.093, .161, .005), plate, .002)
box('Inset centre cover', 'insert', (0, 0, -.005), (.082, .150, .003), plate, .001)
slot_x = PL*.31
cutter = cutter_cube('CUT deck slot', (slot_x, 0, deckTop-.005), (.054, .120, .014), .006)
boolean(deck, cutter, 'Machined')
box('Slot liner', 'rubber', (slot_x, 0, -.008), (.052, .118, .005), plate, .002)
for i in range(12):
    angle = math.tau*i/12
    x, y = .195*math.cos(angle), .195*math.sin(angle)
    cylinder('Flush fastener', 'carbon', (x, y, 0), .006, .0008, plate, vertices=8, edge=0)
ring('Stepped deck hub', 'carbon', [
    (.196, -PT-.0204), (.196, -PT-.015), (.212, -PT-.015), (.212, -PT+.0005),
], plate, segments=32, caps=True)

# Pack the supplied reference into the editable source.
ref = Path('E:/工业数字孪生开发工作辅助体系/真实设备图/海康潜伏式 AMR.png')
if ref.exists():
    image = bpy.data.images.load(str(ref))
    image.use_fake_user = True
    image.pack()
    image.name = 'REFERENCE supplied AMR photo'
scene['reference_limitations'] = 'Rear and underbody inferred; dimensions provisional. Rebuild from parameters for exact changes.'
scene['parameters_json'] = json.dumps(p)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            area.spaces.active.region_3d.view_location = (0, 0, H/2)
            area.spaces.active.region_3d.view_distance = max(L, W)*1.8

output = OUTPUT/'models'
output.mkdir(parents=True, exist_ok=True)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(output/'under-ride-amr.blend'), compress=True)
runpy.run_path(str(Path(__file__).with_name('export_under_ride_agv.py')))
