import {Float32BufferAttribute} from 'three';

// Bake the distance across the diffuser before the chassis meshes are batched.
export function mapLampHeight(geometry) {
  geometry.computeBoundingBox();
  const {min, max} = geometry.boundingBox;
  const positions = geometry.attributes.position;
  const heights = new Float32Array(positions.count);
  for (let i=0; i<heights.length; i++) {
    heights[i] = (positions.getY(i)-min.y) / Math.max(.00001, max.y-min.y);
  }
  geometry.setAttribute('lampHeight', new Float32BufferAttribute(heights, 1));
}

const finishes = {
  white: [0xf9f9f7, 0xe5e8de, .10],
  green: [0x417452, 0x21b851, 1.06],
  amber: [0xa47542, 0xffac38, .94],
  red:   [0x98584f, 0xdc3624, .97],
};

export function tintVehicleLamp(material, finish) {
  const [body, light, intensity] = finishes[finish];
  material.color.setHex(body);
  material.emissive.setHex(light);
  material.emissiveIntensity = intensity;
  material.roughness = .28;
  material.metalness = .02;
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float lampHeight; varying float lensY;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nlensY = lampHeight;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float lensY;')
      .replace('#include <emissivemap_fragment>', [
        '#include <emissivemap_fragment>',
        'float core = 1.0 - smoothstep(0.05, 0.49, abs(lensY - 0.53));',
        'float filament = 1.0 - smoothstep(0.04, 0.27, abs(lensY - 0.53));',
        'float flux = max(max(totalEmissiveRadiance.r,totalEmissiveRadiance.g),totalEmissiveRadiance.b);',
        'totalEmissiveRadiance *= 0.12 + 1.8 * core;',
        'totalEmissiveRadiance += vec3(1.0,0.98,0.94) * flux * filament * 2.8;',
        'diffuseColor.rgb *= 0.64 + 0.36 * core;',
      ].join('\n'));
  };
}
