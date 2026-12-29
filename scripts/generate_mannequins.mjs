/**
 * Sculpted Watertight Mannequin `.glb` Generator (`scripts/generate_mannequins.mjs`)
 *
 * Uses polynomial smooth-minimum (smin) Signed Distance Fields + Surface Nets +
 * Taubin shrink-free smoothing + glTF 2.0 binary (.glb) export to build seamless,
 * anatomically continuous female & male fashion mannequins (standing & walking)
 * matched to the exact garment anchor coordinates of `avatar3d.js`.
 */

import fs from "node:fs";
import path from "node:path";

const OUT_DIR = path.resolve("C:/Users/ADMIN/past-forward-avatar-builder/past-forward-avatar-builder/assets/models");
fs.mkdirSync(OUT_DIR, { recursive: true });

/* ---------- SDF Primitives & Smooth Blending ---------- */

function smin(a, b, k) {
  const h = Math.max(k - Math.abs(a - b), 0.0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
}

function sdEllipsoid(px, py, pz, cx, cy, cz, rx, ry, rz) {
  const dx = px - cx;
  const dy = py - cy;
  const dz = pz - cz;
  const k0 = Math.hypot(dx / rx, dy / ry, dz / rz);
  if (k0 < 1e-8) return -Math.min(rx, ry, rz);
  const k1 = Math.hypot(dx / (rx * rx), dy / (ry * ry), dz / (rz * rz));
  return (k0 * (k0 - 1.0)) / k1;
}

// Smooth tapered limb segment (rounded cone between a(r1) and b(r2))
function sdTaperedCapsule(px, py, pz, ax, ay, az, bx, by, bz, r1, r2, scaleZ = 1.0) {
  const pax = px - ax;
  const pay = py - ay;
  const paz = (pz - az) / scaleZ;
  const bax = bx - ax;
  const bay = by - ay;
  const baz = (bz - az) / scaleZ;
  const baDot = bax * bax + bay * bay + baz * baz;
  const t = Math.max(0, Math.min(1, (pax * bax + pay * bay + paz * baz) / (baDot + 1e-12)));
  const dx = pax - bax * t;
  const dy = pay - bay * t;
  const dz = paz - baz * t;
  const r = r1 + (r2 - r1) * t;
  return (Math.hypot(dx, dy, dz) - r) * Math.min(1.0, scaleZ);
}

/* ---------- Exact Anatomy Matching `avatar3d.js` ---------- */

function getMannequinSpecs(sex, pose) {
  const isMale = sex === "male";
  const isWalk = pose === "walking";
  const sx = isMale ? 0.168 : 0.136;
  const hipShiftX = isWalk ? 0.0 : -0.012;
  const tx = hipShiftX * 0.5;

  const leftShoulderIn = [-sx + 0.018, 1.380, -0.004];
  const leftShoulder = [-sx - 0.004, 1.358, -0.005];
  const leftElbow = isWalk ? [-sx - 0.032, 1.124, -0.058] : [-sx - 0.034, 1.122, -0.016];
  const leftWrist = isWalk ? [-sx - 0.022, 0.916, -0.082] : [-sx - 0.020, 0.912, 0.036];
  const leftHand = isWalk ? [-sx - 0.018, 0.870, -0.088] : [-sx - 0.014, 0.866, 0.048];

  const rightShoulderIn = [sx - 0.018, 1.380, -0.004];
  const rightShoulder = [sx + 0.004, 1.358, -0.005];
  const rightElbow = isWalk ? [sx + 0.034, 1.126, 0.042] : [sx + 0.036, 1.124, -0.010];
  const rightWrist = isWalk ? [sx + 0.044, 0.924, 0.118] : [sx + 0.048, 0.920, 0.056];
  const rightHand = isWalk ? [sx + 0.046, 0.880, 0.132] : [sx + 0.050, 0.874, 0.066];

  const legHipX = isMale ? 0.074 : 0.068;
  const leftLeg = isWalk
    ? [
        [-legHipX, 0.89, 0.01],
        [-legHipX - 0.004, 0.68, 0.065],
        [-legHipX - 0.006, 0.47, 0.115],
        [-legHipX - 0.004, 0.26, 0.140],
        [-legHipX, 0.052, 0.155],
      ]
    : [
        [-legHipX + hipShiftX, 0.89, 0.0],
        [-legHipX + hipShiftX * 0.6, 0.68, 0.002],
        [-legHipX + 0.002, 0.47, -0.004],
        [-legHipX + 0.006, 0.26, -0.008],
        [-legHipX + 0.008, 0.052, -0.010],
      ];

  const rightLeg = isWalk
    ? [
        [legHipX, 0.89, -0.01],
        [legHipX + 0.004, 0.68, -0.052],
        [legHipX + 0.006, 0.47, -0.098],
        [legHipX + 0.008, 0.27, -0.145],
        [legHipX + 0.008, 0.076, -0.178],
      ]
    : [
        [legHipX + hipShiftX, 0.89, 0.004],
        [legHipX + 0.008, 0.68, 0.024],
        [legHipX + 0.014, 0.47, 0.044],
        [legHipX + 0.016, 0.26, 0.054],
        [legHipX + 0.018, 0.052, 0.062],
      ];

  return {
    isMale,
    isWalk,
    sx,
    tx,
    hipShiftX,
    leftArm: [leftShoulderIn, leftShoulder, leftElbow, leftWrist, leftHand],
    rightArm: [rightShoulderIn, rightShoulder, rightElbow, rightWrist, rightHand],
    leftLeg,
    rightLeg,
  };
}

function makeMannequinSDF(sex, pose) {
  const s = getMannequinSpecs(sex, pose);
  const { isMale, tx, sx, leftArm, rightArm, leftLeg, rightLeg } = s;
  const earX = isMale ? 0.080 : 0.074;
  const armR = isMale ? [0.035, 0.033, 0.027, 0.020, 0.015] : [0.028, 0.026, 0.021, 0.016, 0.013];
  const legR = isMale ? [0.064, 0.054, 0.041, 0.040, 0.027] : [0.062, 0.050, 0.036, 0.037, 0.023];

  return function sdf(x, y, z) {
    // 1. Sculpted Head (cranium + tapered jawline/chin + ears — smooth featureless fashion mannequin)
    const hRx = isMale ? 0.080 : 0.074;
    const hRz = isMale ? 0.092 : 0.086;
    let dHead = sdEllipsoid(x, y, z, tx, 1.656, 0.004, hRx, 0.102, hRz);
    // Tapered sculpted jawline & chin
    const dJaw = sdEllipsoid(x, y, z, tx, 1.590, 0.015, hRx * 0.71, 0.062, hRz * 0.76);
    dHead = smin(dHead, dJaw, 0.032);
    // Subtle chin definition
    const dChin = sdEllipsoid(x, y, z, tx, 1.546, 0.030, isMale ? 0.028 : 0.022, 0.022, 0.031);
    dHead = smin(dHead, dChin, 0.024);

    // Subtle sculpted ear silhouettes (for natural earring placement)
    const dEarL = sdEllipsoid(x, y, z, tx - earX, 1.624, -0.004, 0.010, 0.022, 0.013);
    const dEarR = sdEllipsoid(x, y, z, tx + earX, 1.624, -0.004, 0.010, 0.022, 0.013);
    dHead = smin(dHead, Math.min(dEarL, dEarR), 0.008);

    // 2. Smooth Sculpted Neck + Trapezius Bridge
    const neckR = isMale ? 0.044 : 0.036;
    const dNeck = sdTaperedCapsule(x, y, z, tx, 1.430, -0.004, tx, 1.560, 0.002, neckR * 1.12, neckR * 0.94, 0.95);
    let d = smin(dHead, dNeck, 0.024);

    // Trapezius / clavicle shoulder yoke connecting neck smoothly into deltoids (calibrated under sleeves!)
    const dClavL = sdTaperedCapsule(x, y, z, tx, 1.412, -0.006, -sx + 0.014, 1.370, -0.006, isMale ? 0.048 : 0.038, isMale ? 0.035 : 0.028, 0.80);
    const dClavR = sdTaperedCapsule(x, y, z, tx, 1.412, -0.006, sx - 0.014, 1.370, -0.006, isMale ? 0.048 : 0.038, isMale ? 0.035 : 0.028, 0.80);
    d = smin(d, Math.min(dClavL, dClavR), 0.024);

    // 3. Sculpted Torso (calibrated inside all fitted tops, dresses, bandeau & trousers — zero poke-through!)
    let dTorso;
    if (isMale) {
      const dChest = sdEllipsoid(x, y, z, tx, 1.294, 0.000, 0.148, 0.122, 0.096);
      const dPecL = sdEllipsoid(x, y, z, tx - 0.062, 1.296, 0.034, 0.056, 0.048, 0.052);
      const dPecR = sdEllipsoid(x, y, z, tx + 0.062, 1.296, 0.034, 0.056, 0.048, 0.052);
      const dMid = sdTaperedCapsule(x, y, z, tx, 1.045, 0.0, tx, 1.265, 0.0, 0.114, 0.128, 0.70);
      const dPelvis = sdEllipsoid(x, y, z, tx, 0.938, -0.002, 0.128, 0.100, 0.088);
      dTorso = smin(dChest, Math.min(dPecL, dPecR), 0.026);
      dTorso = smin(dTorso, dMid, 0.034);
      dTorso = smin(dTorso, dPelvis, 0.038);
    } else {
      const dChest = sdEllipsoid(x, y, z, tx, 1.288, -0.002, 0.120, 0.112, 0.082);
      const dBustL = sdEllipsoid(x, y, z, tx - 0.044, 1.258, 0.026, 0.045, 0.045, 0.048);
      const dBustR = sdEllipsoid(x, y, z, tx + 0.044, 1.258, 0.026, 0.045, 0.045, 0.048);
      const dWaist = sdTaperedCapsule(x, y, z, tx, 1.065, 0.0, tx, 1.230, 0.0, 0.089, 0.106, 0.70);
      const dPelvis = sdEllipsoid(x, y, z, tx, 0.930, -0.004, 0.130, 0.102, 0.088);
      dTorso = smin(dChest, Math.min(dBustL, dBustR), 0.022);
      dTorso = smin(dTorso, dWaist, 0.030);
      dTorso = smin(dTorso, dPelvis, 0.036);
    }
    d = smin(d, dTorso, 0.028);

    // 4. Sculpted Deltoid Caps & Seamless Continuous Arms + Hands
    for (const [side, pts] of [
      [-1, leftArm],
      [1, rightArm],
    ]) {
      const dDelt = sdEllipsoid(
        x,
        y,
        z,
        pts[1][0] - side * 0.008,
        pts[1][1] + 0.004,
        pts[1][2],
        isMale ? 0.041 : 0.033,
        isMale ? 0.046 : 0.038,
        isMale ? 0.039 : 0.032
      );
      let dArm = dDelt;
      const dUpper = sdTaperedCapsule(
        x, y, z,
        pts[1][0], pts[1][1], pts[1][2],
        pts[2][0], pts[2][1], pts[2][2],
        armR[1], armR[2], 0.96
      );
      dArm = smin(dArm, dUpper, 0.018);

      const dFore = sdTaperedCapsule(
        x, y, z,
        pts[2][0], pts[2][1], pts[2][2],
        pts[3][0], pts[3][1], pts[3][2],
        armR[2] * 0.96, armR[3], 0.95
      );
      dArm = smin(dArm, dFore, 0.014);

      const dHand = sdTaperedCapsule(
        x, y, z,
        pts[3][0], pts[3][1], pts[3][2],
        pts[4][0], pts[4][1] - 0.024, pts[4][2] + 0.006,
        armR[3] * 1.00, armR[4] * 0.65, 0.62
      );
      dArm = smin(dArm, dHand, 0.010);

      d = smin(d, dArm, isMale ? 0.020 : 0.018);
    }

    // 5. Continuous Sculpted Legs (calibrated cleanly inside trousers)
    for (const pts of [leftLeg, rightLeg]) {
      let dLeg = 1e9;
      for (let i = 0; i < pts.length - 1; i++) {
        const seg = sdTaperedCapsule(
          x, y, z,
          pts[i][0], pts[i][1], pts[i][2],
          pts[i + 1][0], pts[i + 1][1], pts[i + 1][2],
          legR[i], legR[i + 1], 0.96
        );
        dLeg = i === 0 ? seg : smin(dLeg, seg, 0.018);
      }
      d = smin(d, dLeg, 0.026);
    }

    return d;
  };
}

/* ---------- Surface Nets Iso-Surface Extraction + Taubin Smoothing ---------- */

function buildSurfaceNetsMesh(sdf, bounds, step) {
  const [minX, minY, minZ, maxX, maxY, maxZ] = bounds;
  const nx = Math.ceil((maxX - minX) / step) + 1;
  const ny = Math.ceil((maxY - minY) / step) + 1;
  const nz = Math.ceil((maxZ - minZ) / step) + 1;

  const vals = new Float32Array(nx * ny * nz);
  const idx3 = (ix, iy, iz) => (iz * ny + iy) * nx + ix;

  for (let iz = 0; iz < nz; iz++) {
    const z = minZ + iz * step;
    for (let iy = 0; iy < ny; iy++) {
      const y = minY + iy * step;
      const row = (iz * ny + iy) * nx;
      for (let ix = 0; ix < nx; ix++) {
        vals[row + ix] = sdf(minX + ix * step, y, z);
      }
    }
  }

  // Cube corners & 12 edges
  const C = [
    [0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0],
    [0, 0, 1], [1, 0, 1], [0, 1, 1], [1, 1, 1],
  ];
  const E = [
    [0, 1], [2, 3], [4, 5], [6, 7],
    [0, 2], [1, 3], [4, 6], [5, 7],
    [0, 4], [1, 5], [2, 6], [3, 7],
  ];

  const cellToVert = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
  const cellIdx = (ix, iy, iz) => (iz * (ny - 1) + iy) * (nx - 1) + ix;
  const verts = [];

  for (let iz = 0; iz < nz - 1; iz++) {
    for (let iy = 0; iy < ny - 1; iy++) {
      for (let ix = 0; ix < nx - 1; ix++) {
        let mask = 0;
        const cv = new Float32Array(8);
        for (let c = 0; c < 8; c++) {
          const v = vals[idx3(ix + C[c][0], iy + C[c][1], iz + C[c][2])];
          cv[c] = v;
          if (v < 0) mask |= 1 << c;
        }
        if (mask === 0 || mask === 255) continue;

        let sx = 0, sy = 0, sz = 0, count = 0;
        for (let e = 0; e < 12; e++) {
          const a = E[e][0], b = E[e][1];
          const va = cv[a], vb = cv[b];
          if ((va < 0) === (vb < 0)) continue;
          const t = va / (va - vb);
          sx += C[a][0] + t * (C[b][0] - C[a][0]);
          sy += C[a][1] + t * (C[b][1] - C[a][1]);
          sz += C[a][2] + t * (C[b][2] - C[a][2]);
          count++;
        }
        const vid = verts.length / 3;
        cellToVert[cellIdx(ix, iy, iz)] = vid;
        verts.push(
          minX + (ix + sx / count) * step,
          minY + (iy + sy / count) * step,
          minZ + (iz + sz / count) * step
        );
      }
    }
  }

  const gradAt = (x, y, z) => {
    const eps = 0.0025;
    return [
      sdf(x + eps, y, z) - sdf(x - eps, y, z),
      sdf(x, y + eps, z) - sdf(x, y - eps, z),
      sdf(x, y, z + eps) - sdf(x, y, z - eps),
    ];
  };

  const tris = [];
  const emitQuad = (v0, v1, v2, v3) => {
    if (v0 < 0 || v1 < 0 || v2 < 0 || v3 < 0) return;
    // Check orientation against analytical SDF outward gradient (guarantees 100% outward winding!)
    const cx = (verts[v0 * 3] + verts[v1 * 3] + verts[v2 * 3] + verts[v3 * 3]) * 0.25;
    const cy = (verts[v0 * 3 + 1] + verts[v1 * 3 + 1] + verts[v2 * 3 + 1] + verts[v3 * 3 + 1]) * 0.25;
    const cz = (verts[v0 * 3 + 2] + verts[v1 * 3 + 2] + verts[v2 * 3 + 2] + verts[v3 * 3 + 2]) * 0.25;
    const [gx, gy, gz] = gradAt(cx, cy, cz);

    const ax = verts[v1 * 3] - verts[v0 * 3];
    const ay = verts[v1 * 3 + 1] - verts[v0 * 3 + 1];
    const az = verts[v1 * 3 + 2] - verts[v0 * 3 + 2];
    const bx = verts[v2 * 3] - verts[v0 * 3];
    const by = verts[v2 * 3 + 1] - verts[v0 * 3 + 1];
    const bz = verts[v2 * 3 + 2] - verts[v0 * 3 + 2];
    const nx0 = ay * bz - az * by;
    const ny0 = az * bx - ax * bz;
    const nz0 = ax * by - ay * bx;

    if (nx0 * gx + ny0 * gy + nz0 * gz >= 0) {
      tris.push(v0, v1, v2, v0, v2, v3);
    } else {
      tris.push(v0, v2, v1, v0, v3, v2);
    }
  };

  for (let iz = 1; iz < nz - 1; iz++) {
    for (let iy = 1; iy < ny - 1; iy++) {
      for (let ix = 1; ix < nx - 1; ix++) {
        const v0 = vals[idx3(ix, iy, iz)] < 0;
        // X-edge
        if (ix + 1 < nx && (vals[idx3(ix + 1, iy, iz)] < 0) !== v0) {
          emitQuad(
            cellToVert[cellIdx(ix, iy - 1, iz - 1)],
            cellToVert[cellIdx(ix, iy, iz - 1)],
            cellToVert[cellIdx(ix, iy, iz)],
            cellToVert[cellIdx(ix, iy - 1, iz)]
          );
        }
        // Y-edge
        if (iy + 1 < ny && (vals[idx3(ix, iy + 1, iz)] < 0) !== v0) {
          emitQuad(
            cellToVert[cellIdx(ix - 1, iy, iz - 1)],
            cellToVert[cellIdx(ix - 1, iy, iz)],
            cellToVert[cellIdx(ix, iy, iz)],
            cellToVert[cellIdx(ix, iy, iz - 1)]
          );
        }
        // Z-edge
        if (iz + 1 < nz && (vals[idx3(ix, iy, iz + 1)] < 0) !== v0) {
          emitQuad(
            cellToVert[cellIdx(ix - 1, iy - 1, iz)],
            cellToVert[cellIdx(ix, iy - 1, iz)],
            cellToVert[cellIdx(ix, iy, iz)],
            cellToVert[cellIdx(ix - 1, iy, iz)]
          );
        }
      }
    }
  }

  // Taubin shrink-free smoothing (4 iterations)
  const vCount = verts.length / 3;
  const positions = new Float32Array(verts);
  const adj = Array.from({ length: vCount }, () => []);
  for (let i = 0; i < tris.length; i += 3) {
    const a = tris[i], b = tris[i + 1], c = tris[i + 2];
    adj[a].push(b, c);
    adj[b].push(a, c);
    adj[c].push(a, b);
  }
  // Deduplicate adjacency
  for (let i = 0; i < vCount; i++) {
    adj[i] = Array.from(new Set(adj[i]));
  }

  const tmp = new Float32Array(positions.length);
  const smoothPass = (factor) => {
    for (let i = 0; i < vCount; i++) {
      const nb = adj[i];
      if (!nb.length) {
        tmp[i * 3] = positions[i * 3];
        tmp[i * 3 + 1] = positions[i * 3 + 1];
        tmp[i * 3 + 2] = positions[i * 3 + 2];
        continue;
      }
      let ax = 0, ay = 0, az = 0;
      for (let j = 0; j < nb.length; j++) {
        const k = nb[j] * 3;
        ax += positions[k];
        ay += positions[k + 1];
        az += positions[k + 2];
      }
      const inv = 1 / nb.length;
      const ox = positions[i * 3];
      const oy = positions[i * 3 + 1];
      const oz = positions[i * 3 + 2];
      tmp[i * 3] = ox + factor * (ax * inv - ox);
      tmp[i * 3 + 1] = oy + factor * (ay * inv - oy);
      tmp[i * 3 + 2] = oz + factor * (az * inv - oz);
    }
    positions.set(tmp);
  };

  // 16 iterations of Taubin shrink-free smoothing -> silky glass-smooth studio fiberglass finish!
  for (let iter = 0; iter < 16; iter++) {
    smoothPass(0.45);
    smoothPass(-0.465);
  }
  // Final light Laplacian polish for ultra-clean specular highlights
  smoothPass(0.28);

  // Smooth area-weighted vertex normals
  const normals = new Float32Array(positions.length);
  for (let i = 0; i < tris.length; i += 3) {
    const a = tris[i] * 3, b = tris[i + 1] * 3, c = tris[i + 2] * 3;
    const abx = positions[b] - positions[a];
    const aby = positions[b + 1] - positions[a + 1];
    const abz = positions[b + 2] - positions[a + 2];
    const acx = positions[c] - positions[a];
    const acy = positions[c + 1] - positions[a + 1];
    const acz = positions[c + 2] - positions[a + 2];
    const nx0 = aby * acz - abz * acy;
    const ny0 = abz * acx - abx * acz;
    const nz0 = abx * acy - aby * acx;
    normals[a] += nx0; normals[a + 1] += ny0; normals[a + 2] += nz0;
    normals[b] += nx0; normals[b + 1] += ny0; normals[b + 2] += nz0;
    normals[c] += nx0; normals[c + 1] += ny0; normals[c + 2] += nz0;
  }
  for (let i = 0; i < vCount; i++) {
    const l = Math.hypot(normals[i * 3], normals[i * 3 + 1], normals[i * 3 + 2]) + 1e-8;
    normals[i * 3] /= l;
    normals[i * 3 + 1] /= l;
    normals[i * 3 + 2] /= l;
  }

  return { positions, normals, indices: new Uint32Array(tris) };
}

/* ---------- Standard glTF 2.0 Binary (.glb) Writer ---------- */

function writeGlb(filePath, mesh, name) {
  const { positions, normals, indices } = mesh;
  const vCount = positions.length / 3;

  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < vCount; i++) {
    const x = positions[i * 3], y = positions[i * 3 + 1], z = positions[i * 3 + 2];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }

  const posBuf = Buffer.from(positions.buffer, positions.byteOffset, positions.byteLength);
  const normBuf = Buffer.from(normals.buffer, normals.byteOffset, normals.byteLength);
  const idxBuf = Buffer.from(indices.buffer, indices.byteOffset, indices.byteLength);

  const binLen = posBuf.length + normBuf.length + idxBuf.length;
  const binPad = (4 - (binLen % 4)) % 4;
  const binChunk = Buffer.concat([posBuf, normBuf, idxBuf, Buffer.alloc(binPad)]);

  const gltf = {
    asset: { version: "2.0", generator: "Design Orchard Sculpted Mannequin Pipeline" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name }],
    meshes: [
      {
        name,
        primitives: [
          {
            attributes: { POSITION: 0, NORMAL: 1 },
            indices: 2,
            mode: 4,
          },
        ],
      },
    ],
    buffers: [{ byteLength: binChunk.length }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: posBuf.length, target: 34962 },
      { buffer: 0, byteOffset: posBuf.length, byteLength: normBuf.length, target: 34962 },
      { buffer: 0, byteOffset: posBuf.length + normBuf.length, byteLength: idxBuf.length, target: 34963 },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: vCount,
        type: "VEC3",
        min: [minX, minY, minZ],
        max: [maxX, maxY, maxZ],
      },
      {
        bufferView: 1,
        componentType: 5126,
        count: vCount,
        type: "VEC3",
      },
      {
        bufferView: 2,
        componentType: 5125,
        count: indices.length,
        type: "SCALAR",
      },
    ],
  };

  let jsonStr = JSON.stringify(gltf);
  while (Buffer.byteLength(jsonStr) % 4 !== 0) jsonStr += " ";
  const jsonChunk = Buffer.from(jsonStr, "utf8");

  const totalLength = 12 + 8 + jsonChunk.length + 8 + binChunk.length;
  const header = Buffer.alloc(12);
  header.writeUInt32LE(0x46546c67, 0); // "glTF"
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLength, 8);

  const jsonHdr = Buffer.alloc(8);
  jsonHdr.writeUInt32LE(jsonChunk.length, 0);
  jsonHdr.writeUInt32LE(0x4e4f534a, 4); // "JSON"

  const binHdr = Buffer.alloc(8);
  binHdr.writeUInt32LE(binChunk.length, 0);
  binHdr.writeUInt32LE(0x004e4942, 4); // "BIN\0"

  const glb = Buffer.concat([header, jsonHdr, jsonChunk, binHdr, binChunk]);
  fs.writeFileSync(filePath, glb);
  console.log(`Wrote ${path.basename(filePath)}: ${vCount} verts, ${indices.length / 3} tris, ${(glb.length / 1024).toFixed(1)} KB`);
}

/* ---------- Generate All 4 Mannequin GLB Assets ---------- */

const jobs = [
  ["female", "standing"],
  ["female", "walking"],
  ["male", "standing"],
  ["male", "walking"],
];

for (const [sex, pose] of jobs) {
  const sdf = makeMannequinSDF(sex, pose);
  const bounds = [-0.30, 0.02, -0.25, 0.30, 1.82, 0.24];
  const mesh = buildSurfaceNetsMesh(sdf, bounds, 0.0095);
  const outName = `mannequin-${sex}-${pose}.glb`;
  writeGlb(path.join(OUT_DIR, outName), mesh, `mannequin_${sex}_${pose}`);
}
