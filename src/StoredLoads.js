import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Print markings directly on the carton faces. The filtered edges remain
// readable at a distance without floating decals or extra depth layers.
function cartonMaterial(top){
  const material=new THREE.MeshStandardMaterial({roughness:.92});
  material.defines={USE_UV:''};
  if(top) material.defines.CARTON_TOP=1;
  material.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=vUv-.5;
      vec2 aa=max(fwidth(p)*.6,vec2(.0001));
      vec2 strap=1.-smoothstep(vec2(.015)-aa,vec2(.015)+aa,abs(p));
      float belt=strap.x;
      #ifdef CARTON_TOP
        float tape=1.-smoothstep(.035-aa.y,.035+aa.y,abs(p.y-.16));
        diffuseColor.rgb*=1.-.18*tape;
        belt=max(belt,strap.y);
      #else
        vec2 label=p-vec2(.256,.214);
        vec2 paper=1.-smoothstep(vec2(.141,.091)-aa,vec2(.141,.091)+aa,abs(label));
        float barcode=step(.0,sin(label.x*421.)+.6*sin(label.x*733.));
        float ink=barcode*step(abs(label.y+.024),.033)*step(abs(label.x),.115);
        ink+=step(abs(label.y-.048),.009)*step(abs(label.x+.04),.073);
        vec3 printColor=vec3(.94-.86*ink*(1.-smoothstep(.002,.009,aa.x)));
        diffuseColor.rgb=mix(diffuseColor.rgb,printColor,paper.x*paper.y*(1.-smoothstep(.03,.10,aa.x)));
      #endif
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.10,.054,.026),belt*(1.-smoothstep(.018,.07,max(aa.x,aa.y))));
      // Soften the transition at the fold without tessellating every case.
      vec2 edge=smoothstep(vec2(.493)-aa,vec2(.5)+aa,abs(p));
      diffuseColor.rgb*=1.-.13*max(edge.x,edge.y)*(1.-smoothstep(.004,.02,max(aa.x,aa.y)));
    `);
  };
  return material;
}

function faces(width,height,depth,top){
  const geometry=new THREE.BoxGeometry(width,height,depth);
  const indices=geometry.index.array;
  const faces=geometry.groups.filter(group=>(group.materialIndex===2)===top);
  geometry.setIndex(faces.flatMap(group=>Array.from(indices.slice(group.start,group.start+group.count))));
  geometry.clearGroups();
  return geometry;
}

export function addCarton(parent,pallet,height){
  for(const top of [false,true]){
    const material=cartonMaterial(top);
    material.color.setHex(0xcda46d);
    const carton=new THREE.Mesh(faces(pallet.width*.92,height,pallet.depth*.9,top),material);
    carton.position.y=pallet.height+height/2;
    parent.add(carton);
  }
}

// Fixed inventory uses three batches with the same picking IDs.
export function createStoredLoads(slots,pallet){
  const root=new THREE.Group();
  root.name='StoredLoadBatches';
  if(!slots.length) return root;
  const {width:w,depth:d,height:h}=pallet;
  const boards=[new THREE.BoxGeometry(w,.032,d).translate(0,h-.016,0)];
  for(const x of [-w*.4,0,w*.4]) boards.push(new THREE.BoxGeometry(w*.15,h-.032,d).translate(x,(h-.032)/2,0));
  const base=mergeGeometries(boards);
  boards.forEach(part=>part.dispose());
  const batches=[
    new THREE.InstancedMesh(base,new THREE.MeshStandardMaterial({color:0xa97c4f,roughness:.91}),slots.length),
    ...[false,true].map(top=>new THREE.InstancedMesh(faces(w*.92,1.15,d*.9,top),cartonMaterial(top),slots.length))
  ];
  const matrix=new THREE.Matrix4();
  const colors=[0xcda46d,0xd8b583,0xc9a16f].map(hex=>new THREE.Color(hex));
  for(const mesh of batches){
    const carton=mesh!==batches[0];
    mesh.userData.slotIds=slots.map(slot=>slot.id);
    slots.forEach(({position:[x,y,z]},i)=>{
      mesh.setMatrixAt(i,matrix.makeTranslation(x,y+(carton?h+.575:0),z));
      if(carton) mesh.setColorAt(i,colors[(i*7+Math.floor(i/5))%3]);
    });
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    root.add(mesh);
  }
  return root;
}
