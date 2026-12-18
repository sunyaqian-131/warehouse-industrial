import {Mesh, CylinderGeometry, Float32BufferAttribute, MeshStandardMaterial} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {referenceKit} from './referenceParts.js';

/**
 * Single-column aisle stacker, metres, Y up.
 * X follows the travel beam and the two empty forks point along +Z.
 * Dimensions and hidden assemblies are provisional, based on the reference photo.
 */
export function createSingleMastStacker(options = {}) {
  const k = referenceKit('SingleMastStacker', {
    length: 2.85,
    width: 1.27,
    height: 9.4,
  }, options, {orange: 0x973d40, steel: 0xa3a8a9, dark: 0x32363a, load: 0xbfc2c3});
  const {root, box, cyl, bar, group, materials, parameters: p} = k;
  const {length: l, width: w, height: h} = p;
  if (l < 1.8 || w < .85 || h < 4) {
    root.dispose();
    throw new RangeError('单立柱堆垛机要求 length >= 1.8、width >= .85、height >= 4 米');
  }
  materials.orange.metalness = .28;
  materials.orange.roughness = .48;
  materials.steel.metalness = .58;
  root.userData.construction = 'parametric-parts';
  root.userData.provisional = true;
  root.userData.previewDirection = [-1.7, .55, 2.5];

  const chassis = group('TravelBase');
  const mast = group('Mast');
  const ladder = group('AccessLadders');
  const platform = group('ServicePlatform');
  const carriage = group('Carriage');
  const forks = group('Forks', carriage);
  const motor = group('HoistMotor', platform);
  const mastX = -l * .12;
  const columnWidth = l * .12;
  const columnDepth = w * .24;
  const bottom = .43;
  const top = h - .22;
  const columnMid = (bottom + top) / 2;
  const platformY = h * .235;
  const platformX = mastX - l * .23;

  // Plate-built travel beam with a visible web and end wheel housings.
  box('orange', [0, .34, 0], [l * .90, .21, .036], chassis);
  for (const y of [.221, .459]) {
    box('orange', [0, y, 0], [l * .94, .028, w * .23], chassis);
  }
  for (const x of [-l * .40, l * .40]) {
    box('orange', [x, .32, 0], [l * .15, .248, w * .30], chassis);
    cyl('dark', [x, .157, 0], .15, w * .16, 'z', chassis);
    cyl('steel', [x, .157, w * .089], .075, .014, 'z', chassis);
    box('steel', [x, .402, w * .20], [.12, .06, w * .25], chassis);
    for (const z of [w * .29, w * .40]) {
      cyl('dark', [x, .405, z], .045, .055, 'y', chassis);
    }
  }
  for (const x of [-l * .24, l * .24]) {
    box('orange', [x, .345, 0], [.025, .19, w * .22], chassis);
  }

  // I-section column. The broad flanges and thin web read as steelwork.
  box('orange', [mastX, columnMid, 0],
    [columnWidth - .036, top - bottom, .032], mast);
  for (const side of [-1, 1]) {
    box('orange', [mastX + side * columnWidth / 2, columnMid, 0],
      [.026, top - bottom, columnDepth], mast);
    box('steel', [mastX + side * (columnWidth / 2 + .018), columnMid, columnDepth * .27],
      [.01, top - bottom - .05, .045], mast);
  }
  box('orange', [mastX, bottom + .012, 0],
    [columnWidth + .14, .03, columnDepth + .10], mast);
  box('orange', [mastX, top + .025, 0],
    [columnWidth + .22, .085, columnDepth + .13], mast);

  // Short head beam and a pair of top guide bogies, without a long fixed rail.
  box('steel', [mastX, h - .032, 0], [l * .82, .064, .065], mast);
  for (const side of [-1, 1]) {
    const x = mastX + side * l * .31;
    box('steel', [x, h - .12, 0], [.14, .11, .15], mast);
    for (const z of [-.083, .083]) {
      cyl('dark', [x, h - .125, z], .041, .025, 'y', mast);
    }
  }
  cyl('dark', [mastX, top - .012, 0], .098, columnDepth * .62, 'z', mast);
  for (const z of [-columnDepth * .38, columnDepth * .38]) {
    box('dark', [mastX + columnWidth * .24, columnMid, z],
      [.012, top - bottom - .05, .012], mast);
  }

  // Lower cabinet and guarded hoist platform alongside the column.
  const platformWidth = l * .28;
  const platformDepth = w * .51;
  box('orange', [platformX, platformY, -.04],
    [platformWidth, .056, platformDepth], platform);
  const cabinetBottom = .50;
  const cabinetTop = platformY - .09;
  box('load', [platformX, (cabinetBottom + cabinetTop) / 2, -.035],
    [platformWidth * .76, cabinetTop - cabinetBottom, platformDepth * .75], platform);
  for (const y of [cabinetBottom + .025, cabinetTop - .025]) {
    box('orange', [platformX, y, platformDepth * .36],
      [platformWidth * .85, .035, .035], platform);
  }
  for (const side of [-1, 1]) {
    const x = platformX + side * platformWidth * .46;
    box('orange', [x, (.48 + platformY) / 2, 0],
      [.035, platformY - .48, platformDepth], platform);
    for (const z of [-platformDepth / 2, platformDepth / 2]) {
      box('orange', [x, platformY + .255, z], [.028, .49, .028], platform);
    }
    box('orange', [x, platformY + .51, 0], [.03, .03, platformDepth], platform);
  }
  for (const z of [-platformDepth / 2, platformDepth / 2]) {
    for (const y of [platformY + .27, platformY + .51]) {
      box('orange', [platformX, y, z], [platformWidth - .028, .027, .027], platform);
    }
  }
  box('dark', [platformX + platformWidth * .21, platformY * .62, platformDepth * .351],
    [.018, .09, .012], platform);
  for (const y of [platformY * .63, platformY * .68]) {
    cyl('green', [platformX + .10, y, platformDepth * .36], .012, .009, 'z', platform);
  }

  // Cylinder and tapered end caps convey the motor/gearbox at low polygon cost.
  box('orange', [platformX, platformY + .095, 0], [.29, .14, .28], motor);
  cyl('steel', [platformX, platformY + .24, 0], .125, .272, 'z', motor);
  cyl('dark', [platformX, platformY + .24, .155], .104, .035, 'z', motor);
  cyl('steel', [platformX, platformY + .57, 0], .101, .48, 'y', motor);
  const cap = new Mesh(new CylinderGeometry(.075, .101, .055, 16), materials.steel);
  cap.position.set(platformX, platformY + .8375, 0);
  motor.add(cap);
  box('steel', [platformX - .12, platformY + .55, 0], [.075, .17, .12], motor);
  cyl('dark', [l * .40, .68, 0], .073, .38, 'y', chassis);
  box('steel', [l * .40, .49, 0], [.18, .06, .17], chassis);

  // Two ladder lengths leave room for the platform and its access.
  function addLadder(x, z, low, high, rungWidth) {
    for (const side of [-1, 1]) {
      box('orange', [x + side * rungWidth / 2, (low + high) / 2, z],
        [.022, high - low, .026], ladder);
    }
    const count = Math.floor((high - low) / .24);
    for (let i = 1; i <= count; i++) {
      box('orange', [x, low + i * .24, z], [rungWidth - .022, .022, .026], ladder);
    }
  }
  addLadder(platformX - platformWidth * .48, -platformDepth * .30,
    .16, platformY - .04, .25);
  addLadder(mastX - columnWidth * .82, -columnDepth * .48,
    platformY + .38, top - .28, .22);

  // Suspended carriage embraces the guide faces; the empty tines project +Z.
  carriage.position.set(mastX, h * .48, 0);
  box('orange', [0, 0, 0], [columnWidth + .16, .66, columnDepth + .13], carriage);
  for (const side of [-1, 1]) {
    const x = side * (columnWidth / 2 + .045);
    for (const y of [-.22, .22]) {
      cyl('dark', [x, y, columnDepth * .28], .052, .055, 'x', carriage);
    }
  }
  const forkSpacing = l * .29;
  const forkLength = w * 1.23;
  const forkRoot = columnDepth / 2 + .10;
  box('orange', [0, -.22, forkRoot + .27], [forkSpacing + .19, .055, .54], carriage);
  for (const side of [-1, 1]) {
    const x = side * forkSpacing / 2;
    bar('orange', [x, -.18, forkRoot + .53], [x, .19, forkRoot], .039, carriage);
    box('dark', [x, -.035, forkRoot + forkLength / 2],
      [.125, .065, forkLength], forks);
    box('steel', [x, .004, forkRoot + forkLength / 2],
      [.14, .014, forkLength - .012], forks);
    for (const edge of [-1, 1]) {
      box('steel', [x + edge * .061, -.043, forkRoot + forkLength / 2],
        [.012, .047, forkLength - .04], forks);
    }
    const postX = side * (forkSpacing / 2 + .067);
    box('steel', [postX, .48, forkRoot + .055], [.023, .93, .023], carriage);
  }
  box('steel', [0, .955, forkRoot + .055], [forkSpacing + .156, .025, .025], carriage);
  box('steel', [0, .26, forkRoot + .055], [forkSpacing + .113, .022, .022], carriage);

  root.parts = {chassis, mast, carriage, forks, ladder, platform, motor};
  root.optimize();

  // Combine fixed trim in the base and mast, retaining each assembly group.
  for (const assembly of [chassis, mast]) {
    const meshes = assembly.children.filter(child => child.isMesh);
    const copies = meshes.map(mesh => {
      mesh.updateMatrix();
      const geometry = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
      geometry.applyMatrix4(mesh.matrix);
      const colors = new Float32Array(geometry.attributes.position.count * 3);
      for (let i = 0; i < colors.length; i += 3) mesh.material.color.toArray(colors, i);
      geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
      return geometry;
    });
    const geometry = mergeGeometries(copies);
    const combined = new Mesh(geometry,
      new MeshStandardMaterial({vertexColors: true, metalness: .35, roughness: .48}));
    combined.name = assembly.name + 'Structure';
    assembly.remove(...meshes);
    assembly.add(combined);
    for (const copy of copies) copy.dispose();
    const removed = new Set(meshes.map(mesh => mesh.geometry));
    root.traverse(child => removed.delete(child.geometry));
    for (const oldGeometry of removed) oldGeometry.dispose();
  }

  return root;
}

export default createSingleMastStacker;


