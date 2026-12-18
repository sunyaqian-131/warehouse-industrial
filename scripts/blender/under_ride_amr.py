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

material('orange', 0xf27a1d, .10, .30)
material('carbon', 0x24282b, .16, .52)
material('plate', 0x34383c, .22, .48)
material('rubber', 0x121516, 0, .80)
material('steel', 0x8b9197, .78, .34)
material('glass', 0x131f26, .24, .16)
material('red', 0xe02b22, .05, .32)
material('gold', 0xffbe24, .08, .42)
material('green', 0x18e879, .04, .28, [.09, .72, .30])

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

corner = min(.185, min(L, W)/2-.06)
body = part('BodyShell', 'shell')
skirtTop = clear+(H-clear)*.30
shoulderTop = clear+(H-clear)*.855

# Black impact skirt, orange shoulder, carbon upper cover share one contour.
skirt = ring('Lower impact skirt', 'rubber', [
    (.466, clear), (.488, clear+(skirtTop-clear)*.04), (.4945, clear+(skirtTop-clear)*.16),
    (.4960, clear+(skirtTop-clear)*.34), (.4955, clear+(skirtTop-clear)*.62),
    (.4910, clear+(skirtTop-clear)*.82), (.4820, clear+(skirtTop-clear)*.95),
    (.4700, skirtTop)], body, 72, corner, caps=True)
shoulder = shell_from_parts('Moulded orange shoulder', [
    (.4590, skirtTop-.004), (.4840, skirtTop-.001), (.4940, skirtTop+.002),
    (.4980, skirtTop+.006), (.5000, clear+(H-clear)*.36), (.5000, clear+(H-clear)*.55),
    (.4975, clear+(H-clear)*.69), (.4920, clear+(H-clear)*.77),
    (.4830, clear+(H-clear)*.82), (.4720, clear+(H-clear)*.848), (.4600, shoulderTop),
], ['orange']*(10), 72, corner, body)
cover = shell_from_parts('Carbon upper cover', [
    (.4480, shoulderTop-.0015), (.4540, shoulderTop+.0015), (.4560, clear+(H-clear)*.885),
    (.4530, clear+(H-clear)*.920), (.4470, clear+(H-clear)*.952),
    (.4380, clear+(H-clear)*.980), (.4290, clear+(H-clear)*.994), (.4320, H),
], ['carbon']*7, 72, corner, body)
# Green guide strip rides proud of the painted lower edge.
band = ring('Green status strip', 'green', [
    (.4968, skirtTop-.0062), (.4992, skirtTop-.0052), (.4992, skirtTop-.0028),
    (.4968, skirtTop-.0018)], body, 72, corner)

under = part('Undertray', 'shell')
# Closed tub: the top cap seals the view from below up to the cover.
pan = shell_from_parts('Closed lower pan', [
    (.4420, clear+.0016), (.4640, clear+.0032), (.4660, clear+.012), (.4660, clear+.045),
], ['carbon']*3, 48, corner, under)

# Exposed drive wheels sit in machined arches, as on the latent AGV.
def arc_band(name, mat, profile, parent, a0, a1, segments=28, corner=None):
    """Open lofted band: a fascia that follows the rounded body contour."""
    rows = len(profile)
    verts = []
    for i in range(segments+1):
        angle = a0+(a1-a0)*i/segments
        for radius, z in profile:
            x, y = rectangular_contour(angle, radius, corner)
            verts.append((x, y, z))
    faces = []
    for i in range(segments):
        for j in range(rows-1):
            b, n = i*rows+j, (i+1)*rows+j
            faces.append((b, n, n+1, b+1))
    faces.append(tuple(range(rows)))
    faces.append(tuple(segments*rows+j for j in reversed(range(rows))))
    data = bpy.data.meshes.new(name)
    data.from_pydata(verts, [], faces)
    data.update()
    o = bpy.data.objects.new(name, data)
    scene.collection.objects.link(o)
    attach(o, name, mat, parent)
    return polish(o)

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
    for index, shell in enumerate((skirt, shoulder, band, pan)):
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
    arch_rim('Wheel arch trim', 'carbon', 0, r+.004, r+.018,
             side*(W/2-.0015), side*(W/2+.0025), body, 32)

# Bearing seat between the fixed skirt and the rotating deck.
bearing = part('BearingCover', 'bodyTop', (0, 0, H))
cylinder('Bearing base', 'carbon', (0, 0, .008), .238, .016, bearing, vertices=48, edge=.0015)
cylinder('Bearing seal', 'rubber', (0, 0, .0185), .222, .005, bearing, vertices=48, edge=0)
cylinder('Bearing hub', 'steel', (0, 0, .023), .128, .004, bearing, vertices=40, edge=.0008)

guide = part('LiftGuide', 'bodyTop', (-.395, 0, H))
cylinder('Guide post', 'carbon', (0, 0, .0305), .019, .057, guide, vertices=24, edge=.0015)
cylinder('Guide boot', 'rubber', (0, 0, .006), .026, .012, guide, vertices=24, edge=.0012)
cylinder('Guide collar', 'steel', (0, 0, PZ-H-.006), .021, .006, guide, vertices=24, edge=.0008)

# Front operator fascia wraps the painted shell instead of a flat bolted plate.
front = part('FrontControls', 'front', (0, 0, .1223))
arc_band('Operator fascia', 'carbon', [
    (.4830, -.0390), (.4970, -.0382), (.5012, -.0200), (.5012, .0180),
    (.4980, .0330), (.4930, .0385), (.4860, .0390),
], front, math.pi-.525, math.pi+.525, 28, corner)
for lateral in [.180, .216]:
    for height in [-.016, .016]:
        cylinder('Service socket', 'rubber', (-.5180, lateral, height), .012, .0066, front, 'x', 28, .0008)
        cylinder('Socket rim', 'steel', (-.5218, lateral, height), .0132, .0012, front, 'x', 28, 0)
        cylinder('Socket key', 'carbon', (-.5165, lateral, height), .0056, .0015, front, 'x', 16, 0)
box('Maintenance hatch', 'rubber', (-.5195, -.030, -.004), (.004, .100, .028), front, .003)
box('Hatch label', 'steel', (-.5212, -.030, -.012), (.0012, .048, .005), front, 0)
cylinder('Emergency bezel', 'carbon', (-.5235, -.222, 0), .036, .008, front, 'x', 32, .0012)
cylinder('Emergency collar', 'gold', (-.5270, -.222, 0), .029, .008, front, 'x', 32, .001)
cylinder('Emergency button', 'red', (-.5305, -.222, 0), .020, .010, front, 'x', 32, .0015)
cylinder('Buzzer cap', 'carbon', (-.5210, -.115, -.025), .010, .0045, front, 'x', 20, .0008)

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
    cylinder('Wheel face', 'carbon', (0, out*(tread/2+.0012), 0), r*.965, .0025, wheel, 'y', 40, .0012)
    cylinder('Wheel boss', 'carbon', (0, out*(tread/2+.0034), 0), r*.80, .0035, wheel, 'y', 40, .0012)
    for i in range(8):
        a = math.tau*i/8+math.pi/8
        cylinder('Wheel bolt', 'steel',
                 (r*.64*math.cos(a), out*(tread/2+.0052), r*.64*math.sin(a)),
                 .0048, .002, wheel, 'y', 10, 0)
    cylinder('Wheel hub', 'carbon', (0, out*(tread/2+.0034), 0), r*.30, .0042, wheel, 'y', 24, .001)
    caster = part('Caster'+('Front' if side > 0 else 'Rear'), 'caster', (side*p['wheelBase']/2, 0, .027))
    cylinder('Support roller', 'rubber', (0, 0, 0), .027, .036, caster, 'y', 16, .001)

# Lift deck: the origin is the top face, so runtime scaling anchors the surface.
plate = part('LoadPlate', 'plate', (0, 0, PZ+PT))
deckTop = PZ+PT
deck = prism('Dark lift plate', [
    (-PT, PL-.007, PW-.007, PR-.004), (-PT+.0025, PL, PW, PR),
    (-.0025, PL, PW, PR), (0, PL-.006, PW-.006, PR-.0035),
], ['plate']*3)
deck.parent = plate
pocket = cylinder('CUT central pocket', 'carbon', (0, 0, deckTop-PT*.33), .104, PT*.66, None, vertices=48, edge=0)
pocket['cutter'] = True
boolean(deck, pocket, 'Machined')
ring('Pocket liner', 'rubber', [(.0985, -.0105), (.1032, -.0105), (.1032, -.0012), (.0985, -.0012)], plate, 48)
cylinder('Pocket floor', 'carbon', (0, 0, -.0108), .098, .0018, plate, vertices=48, edge=0)
box('Deck handle', 'carbon', (0, 0, -.0064), (.030, .168, .0075), plate, .003)
for offset in [-.072, .072]:
    cylinder('Handle post', 'steel', (0, offset, -.008), .006, .012, plate, 'z', 16, 0)
for side in [-1, 1]:
    cutter = cutter_cube('CUT deck slot', (.268, side*.108, deckTop-.005), (.168, .042, .014), .007)
    boolean(deck, cutter, 'Machined')
    box('Slot liner', 'carbon', (.268, side*.108, -.0078), (.160, .034, .006), plate, .002)
cylinder('Deck gasket', 'rubber', (0, 0, -PT-.0007), .330, .0012, plate, vertices=48, edge=0)
cylinder('Deck hub', 'carbon', (0, 0, -PT-.0095), .212, .018, plate, vertices=48, edge=.0015)
cylinder('Hub ring', 'steel', (0, 0, -PT-.0016), .146, .0014, plate, vertices=40, edge=0)
cylinder('Hub seal', 'rubber', (0, 0, -PT-.0192), .196, .0024, plate, vertices=48, edge=0)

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
