/* Slaxx3D – boolean operations (combine / subtract / intersect) via three-bvh-csg.
   Done by IT-DUMMKOPFEN – GPL-3.0-or-later */
import * as THREE from 'three';
import { Brush, Evaluator, ADDITION, SUBTRACTION, INTERSECTION } from 'three-bvh-csg';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const OPS = { union: ADDITION, subtract: SUBTRACTION, intersect: INTERSECTION };

function brushFrom(mesh) {
  mesh.updateMatrixWorld(true);
  let g = mesh.geometry.clone();
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  if (!g.attributes.uv) {
    const n = g.attributes.position.count;
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  }
  if (!g.attributes.normal) g.computeVertexNormals();
  g.clearGroups();
  const b = new Brush(g);
  b.matrixWorld.copy(mesh.matrixWorld);
  b.matrix.copy(mesh.matrixWorld);
  b.matrix.decompose(b.position, b.quaternion, b.scale);
  b.updateMatrixWorld(true);
  return b;
}

/**
 * meshes[0] is the base. Returns a BufferGeometry in world space, centered, plus its world center.
 */
export function booleanOp(meshes, op = 'union') {
  const ev = new Evaluator();
  ev.attributes = ['position', 'normal', 'uv'];
  ev.useGroups = false;
  let result = brushFrom(meshes[0]);
  for (let i = 1; i < meshes.length; i++) {
    const b = brushFrom(meshes[i]);
    const r = ev.evaluate(result, b, OPS[op]);
    r.updateMatrixWorld(true);
    result = r;
  }
  const g = result.geometry.clone();
  g.applyMatrix4(result.matrixWorld);
  g.computeBoundingBox();
  const center = g.boundingBox.getCenter(new THREE.Vector3());
  g.translate(-center.x, -center.y, -center.z);
  let out = g;
  try { out = mergeVertices(g, 1e-5); } catch (e) { /* keep */ }
  out.computeBoundingBox();
  out.computeBoundingSphere();
  return { geometry: out, center };
}
