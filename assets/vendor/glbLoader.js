/**
 * Lightweight Spec-Compliant glTF 2.0 Binary (.glb) Geometry Loader (`glbLoader.js`)
 * Zero external CDN dependencies — loads standard `.glb` triangle meshes directly into Three.js BufferGeometry.
 */

import * as THREE from "./three.module.min.js";

const geometryCache = new Map();

export async function loadGlbGeometry(url) {
  if (geometryCache.has(url)) {
    return geometryCache.get(url);
  }
  const promise = (async () => {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to fetch GLB ${url}: HTTP ${res.status}`);
    const buffer = await res.arrayBuffer();
    const view = new DataView(buffer);

    const magic = view.getUint32(0, true);
    if (magic !== 0x46546c67) throw new Error(`Invalid GLB header in ${url}`);

    const jsonLen = view.getUint32(12, true);
    const jsonBytes = new Uint8Array(buffer, 20, jsonLen);
    const gltf = JSON.parse(new TextDecoder("utf-8").decode(jsonBytes));

    const binHeaderOffset = 20 + jsonLen;
    const binOffset = binHeaderOffset + 8;

    const prim = gltf.meshes[0].primitives[0];
    const readAccessor = (accIndex) => {
      const acc = gltf.accessors[accIndex];
      const bv = gltf.bufferViews[acc.bufferView];
      const start = binOffset + (bv.byteOffset || 0) + (acc.byteOffset || 0);
      const compCount = acc.type === "VEC3" ? 3 : acc.type === "VEC2" ? 2 : 1;
      const total = acc.count * compCount;
      if (acc.componentType === 5126) return new Float32Array(buffer, start, total);
      if (acc.componentType === 5125) return new Uint32Array(buffer, start, total);
      if (acc.componentType === 5123) return new Uint16Array(buffer, start, total);
      throw new Error(`Unsupported GLB componentType ${acc.componentType}`);
    };

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(readAccessor(prim.attributes.POSITION), 3));
    if (prim.attributes.NORMAL !== undefined) {
      geo.setAttribute("normal", new THREE.BufferAttribute(readAccessor(prim.attributes.NORMAL), 3));
    } else {
      geo.computeVertexNormals();
    }
    if (prim.indices !== undefined) {
      geo.setIndex(new THREE.BufferAttribute(readAccessor(prim.indices), 1));
    }
    geo.computeBoundingSphere();
    return geo;
  })();

  geometryCache.set(url, promise);
  return promise;
}
