/**
 * Design Orchard (DORS) — Past Forward 3D Boutique Try-On Engine (`avatar3d.js`)
 *
 * Contemporary sculpted featureless mannequin with inclusive multi-ethnic skin tones,
 * ear-mounted jewellery, tactile PBR local designer textiles, vibrant Design Orchard ×
 * Lunar New Year flagship pop-up backdrop, pose presets (Standing / Walking / Angle),
 * and shareable DORS × LNY editorial tear-sheet PNG export.
 */

import * as THREE from "./assets/vendor/three.module.min.js";
import { OrbitControls } from "./assets/vendor/OrbitControls.js";
import { RoomEnvironment } from "./assets/vendor/RoomEnvironment.js";
import {
  getBatikTexture,
  getFabricBumpTexture,
  getFabricWeaveAlbedoTexture,
  getHairStrandBumpTexture,
  getIrisFloralTexture,
  getMaterialRoughnessTexture,
  getPeranakanTileTexture,
  getPinstripeLinenTexture,
  getRowhouseTexture,
  getShophouseCalligraphyTexture,
  getShophouseWallTexture,
  getSoftShadowTexture,
  getWarmOakFloorTexture,
} from "./textures3d.js";

/* ---------- Geometry Helpers ---------- */

function disposeObject3D(root) {
  root.traverse((obj) => {
    if (obj.geometry && !obj.userData.sharedGeometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => m.dispose());
    }
  });
}

function makeOvalLathe(profilePoints, segments = 56, scaleZ = 0.72) {
  const vecs = profilePoints.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  geo.scale(1, 1, scaleZ);
  geo.computeVertexNormals();
  return geo;
}

function sculptBustContour(geo, peakAmount = 0.024) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Natural sculpted feminine bust contour (y = 1.15..1.34)
    if (z > 0.01 && y > 1.15 && y < 1.34) {
      const ty = Math.sin(((y - 1.15) / 0.19) * Math.PI);
      const tx = Math.exp(-Math.pow((Math.abs(x) - 0.046) / 0.046, 2));
      const tz = Math.min(1, z / 0.072);
      pos.setZ(i, z + peakAmount * ty * tx * tz);
    }
    // Gentle rounded feminine back/glute contour for natural profile silhouette (y = 0.84..1.00)
    if (z < -0.01 && y > 0.84 && y < 1.00) {
      const gy = Math.sin(((y - 0.84) / 0.16) * Math.PI);
      const gx = Math.exp(-Math.pow((Math.abs(x) - 0.050) / 0.058, 2));
      pos.setZ(i, z - 0.018 * gy * gx);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function sculptMaleChestContour(geo) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    // Crisp athletic pectoral fullness across upper chest (y = 1.21..1.36)
    if (z > 0.01 && y > 1.21 && y < 1.36) {
      const ty = Math.sin(((y - 1.21) / 0.15) * Math.PI);
      const tx = Math.exp(-Math.pow((Math.abs(x) - 0.062) / 0.064, 2));
      const tz = Math.min(1, z / 0.080);
      pos.setZ(i, z + 0.013 * ty * tx * tz);
    }
    // Subtle natural back/glute shaping (y = 0.85..0.99)
    if (z < -0.01 && y > 0.85 && y < 0.99) {
      const gy = Math.sin(((y - 0.85) / 0.14) * Math.PI);
      const gx = Math.exp(-Math.pow((Math.abs(x) - 0.052) / 0.058, 2));
      pos.setZ(i, z - 0.012 * gy * gx);
    }
  }
  geo.computeVertexNormals();
  return geo;
}

function applyFabricDrape(
  geo,
  { yTop, yBot, amp = 0.006, folds = 7, swayZ = 0, shiftX = 0, creaseAO = 0 } = {}
) {
  const pos = geo.attributes.position;
  const span = Math.max(0.001, yTop - yBot);

  let colAttr = geo.attributes.color || null;
  if (creaseAO > 0 && !colAttr) {
    const colors = new Float32Array(pos.count * 3);
    colors.fill(1.0);
    colAttr = new THREE.BufferAttribute(colors, 3);
    geo.setAttribute("color", colAttr);
  }

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((yTop - y) / span, 0, 1);
    const ang = Math.atan2(z, x);
    const r = Math.hypot(x, z);
    if (r < 0.002) continue;
    const rawWave = Math.sin(ang * folds + 0.4) * 0.65 + Math.cos(ang * (folds + 4) - 0.8) * 0.35;
    const wave = rawWave * amp * Math.pow(t, 1.35);
    const scale = (r + wave) / r;
    pos.setX(i, x * scale + shiftX * Math.pow(t, 1.2));
    pos.setZ(i, z * scale + swayZ * Math.pow(t, 1.45));

    if (creaseAO > 0 && colAttr && t > 0.01) {
      // Soft self-shadow ambient occlusion inside drape fold valleys (keeps folds crisp on light fabrics)
      const valley = Math.max(0, -rawWave);
      const shade = Math.max(0.80, 1 - creaseAO * valley * Math.pow(t, 0.95));
      colAttr.setXYZ(
        i,
        colAttr.getX(i) * shade,
        colAttr.getY(i) * shade,
        colAttr.getZ(i) * shade
      );
    }
  }
  if (colAttr) colAttr.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function getPerceptualLuminance(color) {
  const s = color.clone().convertLinearToSRGB();
  return 0.2126 * s.r + 0.7152 * s.g + 0.0722 * s.b;
}

function withFoldAO(mat) {
  const m = mat.clone();
  m.vertexColors = true;
  return m;
}

/**
 * Luminance-adaptive couture fabric PBR builder shared across womenswear & menswear garments.
 * Automatically boosts weave albedo micro-AO, multi-scale bump relief, roughness contrast, and
 * fold crease AO for light/pastel fabrics while toning down specular highlight blowout.
 */
function createTactileFabricMaterial({ color, kind = "linen", map = null, lumOverride = null } = {}) {
  const rawColor = color.clone();
  const sLum = lumOverride !== null ? lumOverride : getPerceptualLuminance(rawColor);
  const lightnessBoost = THREE.MathUtils.clamp((sLum - 0.42) / 0.52, 0, 1);

  const strength =
    sLum >= 0.84 ? "pale" : sLum >= 0.70 ? "light" : sLum >= 0.42 ? "medium" : "subtle";

  // Gently compress extreme near-white linear reflectance so NeutralToneMapping preserves weave & fold contrast
  const baseColor = rawColor.clone();
  if (!map && sLum > 0.78) {
    const compress = 1 - (sLum - 0.78) * 0.24;
    baseColor.multiplyScalar(compress);
  }

  let mat;
  if (kind === "satin") {
    mat = new THREE.MeshPhysicalMaterial({
      color: map ? new THREE.Color("#ffffff") : baseColor,
      map: map || getFabricWeaveAlbedoTexture("satin", strength, 10, 8),
      roughnessMap: getMaterialRoughnessTexture("satin", 4, 4),
      roughness: 0.30 + lightnessBoost * 0.07,
      metalness: 0.10,
      sheen: 0.62 - lightnessBoost * 0.14,
      sheenRoughness: 0.28,
      sheenColor:
        sLum > 0.72
          ? baseColor.clone().lerp(new THREE.Color("#eef2f8"), 0.35)
          : new THREE.Color("#ffffff"),
      clearcoat: 0.22,
      clearcoatRoughness: 0.34,
      bumpMap: getFabricBumpTexture("satin", 10, 8),
      bumpScale: 0.0038 + lightnessBoost * 0.0034,
      side: THREE.DoubleSide,
    });
  } else if (kind === "knit") {
    mat = new THREE.MeshPhysicalMaterial({
      color: map ? new THREE.Color("#ffffff") : baseColor,
      map: map || getFabricWeaveAlbedoTexture("knit", strength, 9, 7),
      roughnessMap: getMaterialRoughnessTexture("knit", 9, 7),
      roughness: 0.84,
      metalness: 0.0,
      sheen: 0.30 - lightnessBoost * 0.12,
      sheenRoughness: 0.78,
      sheenColor:
        sLum > 0.68
          ? baseColor.clone().multiplyScalar(0.90)
          : baseColor.clone().lerp(new THREE.Color("#ffffff"), 0.28),
      bumpMap: getFabricBumpTexture("knit", 9, 7),
      bumpScale: 0.0062 + lightnessBoost * 0.0048,
      side: THREE.DoubleSide,
    });
  } else {
    // Clean, spotless interlaced woven cross-hatch fabric (shared by womenswear & menswear)
    mat = new THREE.MeshPhysicalMaterial({
      color: map ? new THREE.Color("#ffffff") : baseColor,
      map: map || getFabricWeaveAlbedoTexture("linen", strength, 9, 6),
      roughnessMap: getMaterialRoughnessTexture("linen", 9, 6),
      roughness: 0.76 + lightnessBoost * 0.05,
      metalness: 0.01,
      sheen: 0.20 - lightnessBoost * 0.09,
      sheenRoughness: 0.70,
      sheenColor:
        sLum > 0.68
          ? baseColor.clone().multiplyScalar(0.90)
          : baseColor.clone().lerp(new THREE.Color("#fffaf2"), 0.30),
      bumpMap: getFabricBumpTexture("linen", 9, 6),
      bumpScale: 0.0046 + lightnessBoost * 0.0048,
      side: THREE.DoubleSide,
    });
  }

  return {
    mat,
    drapedMat: withFoldAO(mat),
    creaseAO: 0.030 + lightnessBoost * 0.045,
    sLum,
  };
}

function makePleatedSkirtGeometry(
  yTop,
  yBot,
  rTop,
  rBot,
  pleats = 32,
  depth = 0.012,
  scaleZ = 0.78,
  swayZ = 0
) {
  const radialSegs = pleats * 6;
  const heightSegs = 22;
  const geo = new THREE.CylinderGeometry(rTop, rBot, yTop - yBot, radialSegs, heightSegs, true);
  geo.translate(0, (yTop + yBot) / 2, 0);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const t = THREE.MathUtils.clamp((yTop - y) / (yTop - yBot), 0, 1);
    const angle = Math.atan2(z, x);
    const baseR = Math.hypot(x, z);
    const bell = Math.pow(t, 1.18) * 0.014;
    const pleat = Math.sin(angle * pleats) * depth * (0.25 + 0.75 * t);
    const r = baseR + bell + pleat;
    pos.setX(i, Math.cos(angle) * r);
    pos.setZ(i, Math.sin(angle) * r * scaleZ + swayZ * Math.pow(t, 1.45));
  }
  geo.computeVertexNormals();
  return geo;
}

function makeTaperedLimbGeometry(controlPoints, keyRadii, tubularSegs = 28, radialSegs = 20, scaleZ = 1.0) {
  const curve = new THREE.CatmullRomCurve3(controlPoints);
  const pts = curve.getPoints(tubularSegs);
  const tangents = [];
  for (let i = 0; i <= tubularSegs; i++) {
    tangents.push(curve.getTangent(i / tubularSegs).normalize());
  }

  const normals = [];
  const binormals = [];
  const initUp = Math.abs(tangents[0].z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(1, 0, 0);
  let n = new THREE.Vector3().crossVectors(tangents[0], initUp).normalize();
  let b = new THREE.Vector3().crossVectors(tangents[0], n).normalize();
  normals.push(n.clone());
  binormals.push(b.clone());

  for (let i = 1; i <= tubularSegs; i++) {
    const prevT = tangents[i - 1];
    const currT = tangents[i];
    const axis = new THREE.Vector3().crossVectors(prevT, currT);
    const len = axis.length();
    if (len > 1e-5) {
      const ang = Math.acos(THREE.MathUtils.clamp(prevT.dot(currT), -1, 1));
      n = n.clone().applyAxisAngle(axis.normalize(), ang).normalize();
    }
    b = new THREE.Vector3().crossVectors(currT, n).normalize();
    normals.push(n.clone());
    binormals.push(b.clone());
  }

  const evalRadius = (t) => {
    const segCount = keyRadii.length - 1;
    const scaled = t * segCount;
    const idx = Math.min(segCount - 1, Math.floor(scaled));
    const localT = scaled - idx;
    const s = localT * localT * (3 - 2 * localT);
    return THREE.MathUtils.lerp(keyRadii[idx], keyRadii[idx + 1], s);
  };

  const positions = [];
  const uvs = [];
  const indices = [];

  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const center = pts[i];
    const r = evalRadius(t);
    const N = normals[i];
    const B = binormals[i];

    for (let j = 0; j <= radialSegs; j++) {
      const u = j / radialSegs;
      const theta = u * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta) * scaleZ;
      positions.push(
        center.x + r * (cos * N.x + sin * B.x),
        center.y + r * (cos * N.y + sin * B.y),
        center.z + r * (cos * N.z + sin * B.z)
      );
      uvs.push(u, 1 - t);
    }
  }

  const stride = radialSegs + 1;
  for (let i = 0; i < tubularSegs; i++) {
    for (let j = 0; j < radialSegs; j++) {
      const a = i * stride + j;
      const bIdx = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, bIdx);
      indices.push(bIdx, d, c);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/* ---------- Editorial Proportions & Pose Kinematics ---------- */

function getAnatomy(sex, pose = "standing") {
  const isMale = sex === "male";
  const isWalk = pose === "walking";

  const sx = isMale ? 0.172 : 0.138;
  const hipShiftX = isWalk ? 0.0 : -0.010;
  const tx = hipShiftX * 0.5;

  const leftShoulderIn = new THREE.Vector3(tx - sx + 0.018, 1.376, -0.004);
  const leftShoulder = new THREE.Vector3(tx - sx - 0.004, 1.356, -0.005);
  const leftElbow = isWalk
    ? new THREE.Vector3(tx - sx - 0.032, 1.122, -0.058)
    : new THREE.Vector3(tx - sx - 0.036, 1.122, -0.022);
  const leftWrist = isWalk
    ? new THREE.Vector3(tx - sx - 0.020, 0.916, -0.080)
    : new THREE.Vector3(tx - sx - 0.016, 0.914, 0.034);
  const leftHand = isWalk
    ? new THREE.Vector3(tx - sx - 0.016, 0.876, -0.086)
    : new THREE.Vector3(tx - sx - 0.010, 0.874, 0.046);

  const rightShoulderIn = new THREE.Vector3(tx + sx - 0.018, 1.376, -0.004);
  const rightShoulder = new THREE.Vector3(tx + sx + 0.004, 1.356, -0.005);
  const rightElbow = isWalk
    ? new THREE.Vector3(tx + sx + 0.034, 1.124, 0.042)
    : new THREE.Vector3(tx + sx + 0.038, 1.124, -0.016);
  const rightWrist = isWalk
    ? new THREE.Vector3(tx + sx + 0.040, 0.922, 0.114)
    : new THREE.Vector3(tx + sx + 0.042, 0.918, 0.050);
  const rightHand = isWalk
    ? new THREE.Vector3(tx + sx + 0.042, 0.884, 0.128)
    : new THREE.Vector3(tx + sx + 0.040, 0.878, 0.060);

  // 6-point anatomical legs starting high & tucked smoothly INSIDE the pelvis (ZERO horizontal hip ledge!)
  const legHipX = isMale ? 0.064 : 0.062;
  const leftLegPts = isWalk
    ? [
        new THREE.Vector3(-legHipX + 0.008, 0.945, 0.004),
        new THREE.Vector3(-legHipX - 0.004, 0.835, 0.022),
        new THREE.Vector3(-legHipX - 0.006, 0.660, 0.068),
        new THREE.Vector3(-legHipX - 0.006, 0.460, 0.112),
        new THREE.Vector3(-legHipX - 0.004, 0.295, 0.135),
        new THREE.Vector3(-legHipX, 0.055, 0.155),
      ]
    : [
        new THREE.Vector3(tx - legHipX + 0.008, 0.945, 0.0),
        new THREE.Vector3(tx - legHipX - 0.004, 0.835, 0.002),
        new THREE.Vector3(tx - legHipX - 0.004, 0.660, 0.004),
        new THREE.Vector3(tx - legHipX + 0.002, 0.460, -0.004),
        new THREE.Vector3(tx - legHipX + 0.006, 0.295, -0.008),
        new THREE.Vector3(tx - legHipX + 0.008, 0.055, -0.010),
      ];

  const rightLegPts = isWalk
    ? [
        new THREE.Vector3(legHipX - 0.008, 0.945, -0.004),
        new THREE.Vector3(legHipX + 0.004, 0.835, -0.020),
        new THREE.Vector3(legHipX + 0.006, 0.660, -0.055),
        new THREE.Vector3(legHipX + 0.006, 0.460, -0.098),
        new THREE.Vector3(legHipX + 0.008, 0.295, -0.140),
        new THREE.Vector3(legHipX + 0.008, 0.078, -0.178),
      ]
    : [
        new THREE.Vector3(tx + legHipX - 0.008, 0.945, 0.004),
        new THREE.Vector3(tx + legHipX + 0.004, 0.835, 0.010),
        new THREE.Vector3(tx + legHipX + 0.008, 0.660, 0.024),
        new THREE.Vector3(tx + legHipX + 0.014, 0.460, 0.040),
        new THREE.Vector3(tx + legHipX + 0.016, 0.295, 0.050),
        new THREE.Vector3(tx + legHipX + 0.018, 0.055, 0.058),
      ];

  // Shortened, natural head & ear placement (dropped ~5.5cm to eliminate giraffe neck!)
  const earX = isMale ? 0.082 : 0.075;

  return {
    isMale,
    pose,
    isWalk,
    sx,
    hipShiftX,
    scaleZ: isMale ? 0.72 : 0.72,
    neckR: isMale ? 0.049 : 0.040,
    chestZ: isMale ? 0.120 : 0.112,
    headCenter: new THREE.Vector3(tx, 1.596, 0.006),
    headRx: isMale ? 0.082 : 0.075,
    headRz: isMale ? 0.094 : 0.088,
    leftEar: new THREE.Vector3(tx - earX, 1.576, -0.004),
    rightEar: new THREE.Vector3(tx + earX, 1.576, -0.004),
    leftShoulderIn,
    leftShoulder,
    leftElbow,
    leftWrist,
    leftHand,
    rightShoulderIn,
    rightShoulder,
    rightElbow,
    rightWrist,
    rightHand,
    leftLegPts,
    rightLegPts,
    leftFoot: leftLegPts[leftLegPts.length - 1].clone(),
    rightFoot: rightLegPts[rightLegPts.length - 1].clone(),
    skirtSwayZ: isWalk ? 0.045 : 0.010,
  };
}

/* ---------- Color-True Multi-Ethnic Skin Material & Brushed Gold Trim ---------- */

function makeSkinMaterial(skinTone = "#e1ae82") {
  const base = new THREE.Color(skinTone || "#e1ae82");
  const sheenTint = base.clone().lerp(new THREE.Color("#fff5eb"), 0.30);
  return new THREE.MeshPhysicalMaterial({
    color: base,
    roughness: 0.54,
    metalness: 0.0,
    sheen: 0.16,
    sheenRoughness: 0.68,
    sheenColor: sheenTint,
    envMapIntensity: 0.30,
  });
}

function makeBrushedBrassMaterial() {
  return new THREE.MeshStandardMaterial({
    color: "#cfa952",
    metalness: 0.88,
    roughness: 0.24,
    envMapIntensity: 1.0,
  });
}

/* ---------- Sculpted Watertight GLB Mannequin + Footwear ---------- */

function buildFootwear(a) {
  const group = new THREE.Group();
  const shoeMat = new THREE.MeshStandardMaterial({
    color: "#1b1a1d",
    roughness: 0.34,
    metalness: 0.08,
  });
  const shoeSpecs = [
    { pos: a.leftFoot, rotY: a.isWalk ? 0.04 : -0.08, pitchX: a.isWalk ? -0.04 : 0 },
    { pos: a.rightFoot, rotY: a.isWalk ? 0.05 : 0.16, pitchX: a.isWalk ? 0.22 : 0 },
  ];
  shoeSpecs.forEach(({ pos, rotY, pitchX }) => {
    const shoeGroup = new THREE.Group();
    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.027, 0.102, 10, 18), shoeMat);
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(1.02, 1.0, 0.58);
    sole.position.set(0, -0.028, 0.034);
    sole.castShadow = true;
    shoeGroup.add(sole);

    const heel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.036, 16), shoeMat);
    heel.position.set(0, -0.032, -0.012);
    shoeGroup.add(heel);

    const vamp = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.033, 0.040, 18), shoeMat);
    vamp.position.set(0, -0.008, -0.002);
    shoeGroup.add(vamp);

    shoeGroup.position.copy(pos);
    shoeGroup.rotation.set(pitchX, rotY, 0);
    group.add(shoeGroup);
  });
  return group;
}

/* ---------- Flattering Sculpted Fashion Mannequin (Natural Proportions, Seamless Hips & Shoulders) ---------- */

function buildSeamlessMannequin(sex, skinTone = "#e1ae82", pose = "standing") {
  const group = new THREE.Group();
  const a = getAnatomy(sex, pose);
  const tx = a.hipShiftX * 0.5;
  const skinMat = makeSkinMaterial(skinTone);

  // 1. Flattering editorial torso with natural neck length & smoothly rounded pelvis enveloping upper thighs
  const torsoProfile = a.isMale
    ? [
        [0.008, 0.805],
        [0.092, 0.828],
        [0.130, 0.865],
        [0.138, 0.925],
        [0.126, 0.995],
        [0.118, 1.068],
        [0.138, 1.190],
        [0.164, 1.305],
        [0.168, 1.356],
        [0.142, 1.388],
        [0.094, 1.412],
        [a.neckR * 1.06, 1.434],
        [a.neckR * 0.96, 1.498],
      ]
    : [
        [0.008, 0.805],
        [0.094, 0.830],
        [0.136, 0.870],
        [0.144, 0.925],
        [0.124, 0.995],
        [0.088, 1.078],
        [0.106, 1.175],
        [0.125, 1.255],
        [0.122, 1.320],
        [0.132, 1.358],
        [0.108, 1.388],
        [0.072, 1.412],
        [a.neckR * 1.06, 1.434],
        [a.neckR * 0.96, 1.498],
      ];

  const torsoGeo = makeOvalLathe(torsoProfile, 64, a.scaleZ);
  if (a.isMale) {
    sculptMaleChestContour(torsoGeo);
  } else {
    sculptBustContour(torsoGeo, 0.024);
  }
  const torsoMesh = new THREE.Mesh(torsoGeo, skinMat);
  torsoMesh.position.x = tx;
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  group.add(torsoMesh);

  // 2. Sculpted Featureless Fashion Mannequin Head (natural neck proportion — dropped down ~5cm!)
  const headGroup = new THREE.Group();
  headGroup.position.set(tx, 1.472, 0.006);

  const headScaleX = a.isMale ? 1.01 : 0.94;
  const headScaleZ = a.isMale ? 1.11 : 1.06;
  const headProfile = [
    [0.002, 0.0],
    [0.036, 0.010],
    [0.056, 0.030],
    [0.069, 0.060],
    [0.077, 0.096],
    [0.081, 0.134],
    [0.079, 0.172],
    [0.069, 0.204],
    [0.050, 0.226],
    [0.024, 0.236],
    [0.001, 0.240],
  ];
  const headGeo = makeOvalLathe(headProfile, 56, headScaleZ);
  headGeo.scale(headScaleX, 1.0, 1.0);

  const hPos = headGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    const x = hPos.getX(i);
    const y = hPos.getY(i);
    const z = hPos.getZ(i);
    if (z > 0 && y > 0.008 && y < 0.088) {
      const chinT = Math.sin(((y - 0.008) / 0.080) * Math.PI);
      const centerT = Math.exp(-Math.pow(x / 0.044, 2));
      hPos.setZ(i, z + 0.010 * chinT * centerT);
    }
    if (z < 0 && y > 0.10 && y < 0.21) {
      const craniumT = Math.sin(((y - 0.10) / 0.11) * Math.PI);
      hPos.setZ(i, z - 0.007 * craniumT);
    }
  }
  headGeo.computeVertexNormals();

  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  const earOffsetX = a.isMale ? 0.080 : 0.073;
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.010, 0.019, 8, 14), skinMat);
    ear.scale.set(0.42, 1.0, 0.68);
    ear.position.set(side * earOffsetX, 0.104, -0.008);
    ear.rotation.z = side * -0.10;
    ear.castShadow = true;
    headGroup.add(ear);
  }
  group.add(headGroup);

  // 3. Sculpted Anatomical Legs (hip core -> full upper thigh -> mid-thigh -> slim knee -> calf fullness -> slim ankle)
  const legRadii = a.isMale
    ? [0.058, 0.072, 0.061, 0.044, 0.049, 0.029]
    : [0.056, 0.070, 0.057, 0.039, 0.045, 0.025];

  [a.leftLegPts, a.rightLegPts].forEach((pts) => {
    const legMesh = new THREE.Mesh(makeTaperedLimbGeometry(pts, legRadii, 36, 28, 0.96), skinMat);
    legMesh.castShadow = true;
    legMesh.receiveShadow = true;
    group.add(legMesh);
  });

  // 4. Natural Fuller Sculpted Arms + Seamless Deltoid Shoulder Blend + Graceful Hands
  const armRadii = a.isMale
    ? [0.040, 0.038, 0.031, 0.023]
    : [0.033, 0.030, 0.024, 0.018];

  const armSpecs = [
    [-1, a.leftShoulder, a.leftElbow, a.leftWrist, a.leftHand],
    [1, a.rightShoulder, a.rightElbow, a.rightWrist, a.rightHand],
  ];
  armSpecs.forEach(([side, sh, el, wr]) => {
    const deepIn = new THREE.Vector3(tx + side * (a.sx - 0.048), 1.350, -0.004);
    const shMid = new THREE.Vector3(tx + side * (a.sx - 0.002), 1.344, -0.005);

    const delt = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 22), skinMat);
    delt.scale.set(a.isMale ? 0.041 : 0.034, a.isMale ? 0.044 : 0.037, a.isMale ? 0.038 : 0.032);
    delt.position.set(tx + side * (a.sx - 0.014), 1.348, -0.004);
    delt.castShadow = true;
    delt.receiveShadow = true;
    group.add(delt);

    const armPts = [deepIn, shMid, el, wr];
    const armMesh = new THREE.Mesh(makeTaperedLimbGeometry(armPts, armRadii, 34, 24, 0.96), skinMat);
    armMesh.castShadow = true;
    armMesh.receiveShadow = true;
    group.add(armMesh);

    const wristR = armRadii[armRadii.length - 1];
    const wristJoint = new THREE.Mesh(new THREE.SphereGeometry(wristR * 0.95, 16, 12), skinMat);
    wristJoint.position.copy(wr);
    group.add(wristJoint);

    const forearmDir = new THREE.Vector3().subVectors(wr, el).normalize();
    const handGroup = new THREE.Group();
    handGroup.position.copy(wr).addScaledVector(forearmDir, 0.034);
    handGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), forearmDir);
    handGroup.rotation.z += side * -0.10; // gentle inward drape toward thighs

    const palm = new THREE.Mesh(new THREE.CapsuleGeometry(wristR * 0.92, 0.048, 10, 18), skinMat);
    palm.scale.set(0.76, 1.0, 0.50);
    palm.castShadow = true;
    handGroup.add(palm);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(wristR * 0.34, 0.022, 6, 12), skinMat);
    thumb.position.set(-side * wristR * 0.64, 0.008, 0.007);
    thumb.rotation.z = side * 0.36;
    thumb.rotation.x = 0.20;
    handGroup.add(thumb);

    group.add(handGroup);
  });

  // 5. Minimalist Matte-Black Footwear standing directly on the rug
  group.add(buildFootwear(a));

  return group;
}

/* ---------- GRAYE Real DORS Menswear Trousers (Photo-Accurate 3D Models) ---------- */

function buildMensBottom(item, pose = "standing") {
  const group = new THREE.Group();
  const a = getAnatomy("male", pose);
  const tx = a.hipShiftX * 0.5;
  const id = item.id;
  const primary = new THREE.Color(item.primaryColor || "#1b1b1e");

  const isBalloon = id === "graye-pleated-balloon-jogger-4-0";
  const isOliveWrap = id === "graye-sash-wrap-trousers-olive";
  const isBlackWrap = id === "graye-sash-wrap-trousers-black";
  const isPleated = id === "adjustable-pleated-trousers-2-0";

  const mat = new THREE.MeshPhysicalMaterial({
    color: primary,
    roughness: isBalloon ? 0.64 : 0.76,
    metalness: 0.02,
    sheen: isBalloon ? 0.22 : 0.14,
    sheenRoughness: 0.66,
    bumpMap: getFabricBumpTexture("cotton", 10, 12),
    bumpScale: 0.0024,
    side: THREE.DoubleSide,
  });

  const panelMat = mat.clone();
  panelMat.color = primary.clone().offsetHSL(0, 0, isBlackWrap ? 0.025 : -0.02);

  // Clean tailored hip yoke & waistband (calibrated beneath GRAYE tops)
  const pelvisGeo = makeOvalLathe(
    [
      [0.144, 0.810],
      [0.144, 0.900],
      [0.135, 0.975],
      [0.127, 1.022],
    ],
    48,
    a.scaleZ * 1.09
  );
  const pelvis = new THREE.Mesh(pelvisGeo, mat);
  pelvis.position.x = tx;
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  group.add(pelvis);

  const waistband = new THREE.Mesh(
    new THREE.CylinderGeometry(0.127, 0.129, isBalloon ? 0.040 : 0.032, 42),
    mat
  );
  waistband.scale.set(1.0, 1.0, a.scaleZ * 1.10);
  waistband.position.set(tx, 1.018, 0);
  group.add(waistband);

  // Photo-accurate leg silhouettes per GRAYE SKU
  let pantRadii;
  if (isBalloon) {
    // Pleated Balloon Jogger 4.0 (Espresso Brown): billowing balloon volume + cropped cinched drawstring ankle!
    pantRadii = [0.072, 0.100, 0.118, 0.108, 0.088, 0.044];
  } else if (isPleated) {
    // Adjustable Pleated Trousers 2.0 (Slate Charcoal): wide sculptural tailored leg
    pantRadii = [0.068, 0.086, 0.092, 0.080, 0.068, 0.060];
  } else if (isOliveWrap) {
    // Sash Wrap Trousers (Stone-Taupe Olive): wide outer-curved sculptural drape
    pantRadii = [0.068, 0.088, 0.098, 0.086, 0.070, 0.060];
  } else {
    // Sash Wrap Trousers (Black): wide barrel-tapered silhouette
    pantRadii = [0.068, 0.088, 0.096, 0.086, 0.070, 0.056];
  }

  [a.leftLegPts, a.rightLegPts].forEach((pts, legIdx) => {
    // Balloon jogger is cropped slightly higher above the ankle with a cinched elastic cuff + tie!
    const usePts = isBalloon
      ? pts.map((p, idx) => (idx === pts.length - 1 ? new THREE.Vector3(p.x, 0.115, p.z) : p.clone()))
      : pts;
    const leg = new THREE.Mesh(makeTaperedLimbGeometry(usePts, pantRadii, 34, 28, 0.96), mat);
    leg.castShadow = true;
    leg.receiveShadow = true;
    group.add(leg);

    if (isBalloon) {
      const anklePt = usePts[usePts.length - 1];
      const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.042, 0.0085, 10, 24), panelMat);
      cuff.rotation.x = Math.PI / 2;
      cuff.position.copy(anklePt);
      group.add(cuff);

      // Tiny drawstring cinch cord hanging at outer ankle
      const side = legIdx === 0 ? -1 : 1;
      const cordCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(anklePt.x + side * 0.042, anklePt.y, anklePt.z + 0.008),
        new THREE.Vector3(anklePt.x + side * 0.052, anklePt.y - 0.022, anklePt.z + 0.012),
      ]);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 8, 0.0026, 6, false), panelMat));
    }
  });

  // ---- SKU-SPECIFIC PHOTO-ACCURATE DETAILS ----

  if (isBlackWrap) {
    // Photo b1: Inverted-V diagonal crossover wrap panels + folded horizontal waist flap at center front
    const waistFlap = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.046, 0.022), panelMat);
    waistFlap.position.set(tx, 0.985, 0.096);
    waistFlap.rotation.x = 0.08;
    group.add(waistFlap);

    for (const side of [-1, 1]) {
      const wrapShape = new THREE.Shape();
      wrapShape.moveTo(0, 0);
      wrapShape.lineTo(side * 0.138, -0.02);
      wrapShape.quadraticCurveTo(side * 0.178, -0.18, side * 0.156, -0.34);
      wrapShape.lineTo(side * 0.098, -0.22);
      wrapShape.lineTo(0, -0.04);
      wrapShape.closePath();

      const wrapGeo = new THREE.ExtrudeGeometry(wrapShape, { depth: 0.008, bevelEnabled: false });
      const wrapMesh = new THREE.Mesh(wrapGeo, panelMat);
      wrapMesh.position.set(tx, 0.975, 0.092);
      wrapMesh.rotation.y = side * -0.26;
      wrapMesh.castShadow = true;
      group.add(wrapMesh);
    }
  } else if (isOliveWrap) {
    // Photo b2: Two crisp asymmetric folded peplum wrap flaps over upper hips + dark snap buttons at waist
    for (const side of [-1, 1]) {
      const flapGeo = new THREE.CylinderGeometry(
        0.136,
        0.168,
        0.175,
        20,
        4,
        true,
        side === -1 ? -Math.PI * 0.44 : 0.06,
        Math.PI * 0.38
      );
      flapGeo.scale(1.0, 1.0, a.scaleZ * 1.15);
      const flap = new THREE.Mesh(flapGeo, panelMat);
      flap.position.set(tx, 0.915, 0.004);
      flap.castShadow = true;
      group.add(flap);

      // Sculpted outer-hip side drape flare matching b2_sash_olive
      const sideDrape = new THREE.Mesh(new THREE.ConeGeometry(0.062, 0.24, 16, 1, true), panelMat);
      sideDrape.position.set(tx + side * 0.142, 0.78, 0.008);
      sideDrape.rotation.z = side * 0.16;
      group.add(sideDrape);
    }

    // Tiny dark contrast buttons on waist & right flap (exact b2 detail!)
    const btnMat = new THREE.MeshStandardMaterial({ color: "#222220", roughness: 0.35 });
    [
      [tx - 0.014, 1.015, 0.103],
      [tx + 0.016, 1.015, 0.103],
      [tx - 0.072, 0.975, 0.092],
    ].forEach(([bx, by, bz]) => {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, 0.004, 12), btnMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(bx, by, bz);
      group.add(btn);
    });
  } else if (isPleated) {
    // Photo b3: Signature brushed-silver D-ring metal buckle at center waist + two diagonal front pleat drapes
    const silverMat = new THREE.MeshStandardMaterial({ color: "#d4d8de", metalness: 0.94, roughness: 0.16 });
    const buckle = new THREE.Mesh(new THREE.TorusGeometry(0.013, 0.0032, 10, 20), silverMat);
    buckle.scale.set(0.82, 1.05, 1.0);
    buckle.position.set(tx, 1.012, 0.104);
    group.add(buckle);

    for (const side of [-1, 1]) {
      const pleatCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(tx + side * 0.014, 1.008, 0.100),
        new THREE.Vector3(tx + side * 0.072, 0.870, 0.094),
        new THREE.Vector3(tx + side * 0.118, 0.690, 0.076),
      ]);
      const pleat = new THREE.Mesh(new THREE.TubeGeometry(pleatCurve, 16, 0.014, 8, false), panelMat);
      pleat.scale.set(1.45, 1.0, 0.38);
      pleat.castShadow = true;
      group.add(pleat);
    }
  } else if (isBalloon) {
    // Photo b4: Side waist drawstring tie cord hanging cleanly at left hip
    const tieCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tx + 0.125, 1.005, 0.025),
      new THREE.Vector3(tx + 0.148, 0.905, 0.022),
      new THREE.Vector3(tx + 0.154, 0.815, 0.018),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(tieCurve, 12, 0.0042, 6, false), panelMat));
  }

  return group;
}

/* ---------- Natural, Softly Sculpted Hair Styles (Optional, Zero Helmet Look) ---------- */

function makeHairMaterial(hairColor = "#2d221b") {
  const base = new THREE.Color(hairColor || "#2d221b");
  const sheenTint = base.clone().lerp(new THREE.Color("#d9c6b4"), 0.28);
  return new THREE.MeshPhysicalMaterial({
    color: base,
    roughness: 0.56,
    metalness: 0.02,
    sheen: 0.34,
    sheenRoughness: 0.60,
    sheenColor: sheenTint,
    bumpMap: getHairStrandBumpTexture(),
    bumpScale: 0.0026,
    envMapIntensity: 0.32,
  });
}

function makeHairStrand(pts, radii, mat, scaleZ = 0.85) {
  const geo = makeTaperedLimbGeometry(pts, radii, 18, 12, scaleZ);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function buildHair(sex, hairStyle = "none", hairColor = "#2d221b", pose = "standing") {
  const group = new THREE.Group();
  if (!hairStyle || hairStyle === "none") return group;

  const a = getAnatomy(sex, pose);
  const tx = a.hipShiftX * 0.5;
  const hc = a.headCenter;
  const rx = a.headRx;
  const rz = a.headRz;
  const mat = makeHairMaterial(hairColor);

  // Sculpted natural-hairline skull cap: covers full crown cleanly above skull top,
  // with front hairline at upper forehead + realistic temple/sideburn tapering on menswear!
  const capGeo = new THREE.SphereGeometry(1, 40, 28, 0, Math.PI * 2, 0, Math.PI * 0.58);
  const cPos = capGeo.attributes.position;
  const crownLift = a.isMale ? (hairStyle === "bun" ? 0.14 : hairStyle === "bob" ? 0.18 : 0.14) : 0.06;

  for (let i = 0; i < cPos.count; i++) {
    let x = cPos.getX(i);
    let y = cPos.getY(i);
    let z = cPos.getZ(i);

    const frontMask = THREE.MathUtils.clamp((z + 0.12) / 1.12, 0, 1);
    const backMask = THREE.MathUtils.clamp((-z - 0.10) / 0.90, 0, 1);
    const sideTempleMask = THREE.MathUtils.clamp((Math.abs(x) - 0.68) / 0.32, 0, 1) * (1 - Math.abs(z - 0.10));

    // Natural arched upper-forehead hairline (never drops down over eyes, never exposes top crown!)
    const hairlineMinY = 0.14 + (a.isMale ? 0.22 : 0.20) * Math.pow(frontMask, 0.85);
    if (frontMask > 0.02 && y < hairlineMinY) {
      y = THREE.MathUtils.lerp(y, hairlineMinY, Math.min(1, frontMask * 1.45));
    }

    // For menswear, dip cleanly down along the temples/sideburns toward the upper ears so it never looks like a swim-cap!
    if (a.isMale && sideTempleMask > 0.1 && y < 0.24) {
      y -= sideTempleMask * 0.28;
    }

    // Gentle natural nape drop on the back of the head
    if (backMask > 0 && y < 0.25) {
      y -= backMask * (a.isMale ? 0.44 : 0.44) * (1 - Math.max(0, y));
    }

    // Cohesive crown volume integrated into the cap
    if (y > 0.38) {
      y += crownLift * (y - 0.38);
    }

    const sideBulge = a.isMale && y > 0.12 && y < 0.72 ? (hairStyle === "bun" ? 1.04 : 1.08) : 1.0;
    cPos.setXYZ(i, x * (rx + 0.011) * sideBulge, y * 0.118, z * (rz + 0.012));
  }
  capGeo.computeVertexNormals();
  const cap = new THREE.Mesh(capGeo, mat);
  cap.position.set(hc.x, hc.y + 0.008, hc.z - 0.005);
  cap.castShadow = true;
  group.add(cap);

  if (a.isMale) {
    // Neat tapered sideburns right in front of both ears (eliminates the floating skull-cap look!)
    for (const side of [-1, 1]) {
      group.add(
        makeHairStrand(
          [
            new THREE.Vector3(tx + side * (rx + 0.006), hc.y + 0.036, hc.z + 0.026),
            new THREE.Vector3(tx + side * (rx + 0.004), hc.y + 0.004, hc.z + 0.022),
            new THREE.Vector3(tx + side * (rx - 0.002), hc.y - 0.024, hc.z + 0.018),
          ],
          [0.010, 0.008, 0.003],
          mat,
          0.55
        )
      );
    }

    // ---- MENSWEAR CONTEMPORARY SINGAPORE EDITORIAL CUTS ----
    if (hairStyle === "bun") {
      // "Clean Crop" — sharp tapered sides + layered textured crop sweeping subtly forward/across crown
      [-0.048, -0.028, -0.008, 0.012, 0.032, 0.050].forEach((ox, idx) => {
        const yArc = 0.008 * (1 - Math.abs(ox) / 0.06);
        group.add(
          makeHairStrand(
            [
              new THREE.Vector3(tx + ox * 0.80, hc.y + 0.118 + yArc, hc.z - 0.035),
              new THREE.Vector3(tx + ox * 0.94, hc.y + 0.114 + yArc, hc.z + 0.024),
              new THREE.Vector3(tx + ox + 0.010, hc.y + 0.088 + yArc, hc.z + 0.068),
              new THREE.Vector3(tx + ox + 0.016, hc.y + 0.058 - (idx % 2) * 0.006, hc.z + 0.086),
            ],
            [0.016, 0.019, 0.017, 0.007],
            mat,
            0.48
          )
        );
      });
      return group;
    }

    if (hairStyle === "bob") {
      // "Short" — modern Asian two-block 60/40 side-part with natural soft comma-swept fringe & temple volume
      // Larger sweep to the right (+X), shorter tucked sweep to the left (-X)
      const rightSweep = [
        { x0: -0.016, x1: 0.012, x2: 0.044, x3: 0.066, z2: 0.078, z3: 0.056, y3: 0.028, rad: 0.018 },
        { x0: -0.008, x1: 0.028, x2: 0.064, x3: 0.082, z2: 0.062, z3: 0.032, y3: 0.018, rad: 0.019 },
        { x0: 0.008, x1: 0.046, x2: 0.080, x3: 0.086, z2: 0.036, z3: 0.002, y3: 0.008, rad: 0.018 },
        { x0: 0.024, x1: 0.060, x2: 0.084, x3: 0.082, z2: 0.006, z3: -0.026, y3: -0.004, rad: 0.018 },
      ];
      rightSweep.forEach(({ x0, x1, x2, x3, z2, z3, y3, rad }) => {
        group.add(
          makeHairStrand(
            [
              new THREE.Vector3(tx + x0, hc.y + 0.122, hc.z - 0.010),
              new THREE.Vector3(tx + x1, hc.y + 0.106, hc.z + z2 * 0.65),
              new THREE.Vector3(tx + x2, hc.y + 0.068, hc.z + z2),
              new THREE.Vector3(tx + x3, hc.y + y3, hc.z + z3),
            ],
            [rad * 0.78, rad * 1.05, rad, rad * 0.42],
            mat,
            0.46
          )
        );
      });

      const leftSweep = [
        { x0: -0.022, x1: -0.048, x2: -0.074, x3: -0.082, z2: 0.064, z3: 0.038, y3: 0.026, rad: 0.017 },
        { x0: -0.028, x1: -0.058, x2: -0.084, x3: -0.086, z2: 0.034, z3: 0.004, y3: 0.012, rad: 0.018 },
        { x0: -0.032, x1: -0.062, x2: -0.084, x3: -0.082, z2: 0.004, z3: -0.026, y3: -0.002, rad: 0.017 },
      ];
      leftSweep.forEach(({ x0, x1, x2, x3, z2, z3, y3, rad }) => {
        group.add(
          makeHairStrand(
            [
              new THREE.Vector3(tx + x0, hc.y + 0.120, hc.z - 0.010),
              new THREE.Vector3(tx + x1, hc.y + 0.100, hc.z + z2 * 0.65),
              new THREE.Vector3(tx + x2, hc.y + 0.064, hc.z + z2),
              new THREE.Vector3(tx + x3, hc.y + y3, hc.z + z3),
            ],
            [rad * 0.78, rad * 1.0, rad * 0.96, rad * 0.42],
            mat,
            0.46
          )
        );
      });
      return group;
    }

    // "Medium" — effortless editorial middle-part curtain hair sweeping gracefully past temples & ears to nape
    for (const side of [-1, 1]) {
      [
        { z1: 0.072, z2: 0.052, z3: 0.018, xOut: rx + 0.016, drop: 0.042, rad: 0.019 },
        { z1: 0.044, z2: 0.020, z3: -0.014, xOut: rx + 0.020, drop: 0.064, rad: 0.020 },
        { z1: 0.012, z2: -0.016, z3: -0.046, xOut: rx + 0.016, drop: 0.082, rad: 0.020 },
      ].forEach(({ z1, z2, z3, xOut, drop, rad }) => {
        group.add(
          makeHairStrand(
            [
              new THREE.Vector3(tx + side * 0.012, hc.y + 0.120, hc.z + z1 * 0.25),
              new THREE.Vector3(tx + side * (rx * 0.82), hc.y + 0.088, hc.z + z1),
              new THREE.Vector3(tx + side * xOut, hc.y + 0.022, hc.z + z2),
              new THREE.Vector3(tx + side * (xOut - 0.008), hc.y - drop, hc.z + z3),
            ],
            [rad * 0.75, rad * 1.05, rad, rad * 0.44],
            mat,
            0.44
          )
        );
      });
    }
    const backFlow = new THREE.Mesh(new THREE.CapsuleGeometry(rx * 0.78, 0.068, 12, 20), mat);
    backFlow.scale.set(1.06, 1.0, 0.48);
    backFlow.position.set(tx, hc.y - 0.042, hc.z - rz * 0.74);
    group.add(backFlow);
    return group;
  }

  // ---- WOMENSWEAR SALON HAIRSTYLES (natural drape, visible editorial volume, open forehead!) ----
  if (hairStyle === "bun") {
    // "Sleek Bun" — refined high-mid editorial chignon visible softly behind the crown + wispy face-framing tendrils
    const chignon = new THREE.Mesh(new THREE.SphereGeometry(0.044, 28, 22), mat);
    chignon.scale.set(1.08, 0.96, 0.88);
    chignon.position.set(tx, hc.y + 0.056, hc.z - rz * 0.86);
    chignon.castShadow = true;
    group.add(chignon);

    const wrapCoil = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0085, 12, 28), mat);
    wrapCoil.position.set(tx, hc.y + 0.052, hc.z - rz * 0.74);
    wrapCoil.rotation.x = 0.28;
    group.add(wrapCoil);

    // Two delicate wispy cheekbone-framing tendrils curving gracefully past the temples
    for (const side of [-1, 1]) {
      group.add(
        makeHairStrand(
          [
            new THREE.Vector3(tx + side * (rx * 0.74), hc.y + 0.046, hc.z + 0.042),
            new THREE.Vector3(tx + side * (rx + 0.006), hc.y + 0.004, hc.z + 0.038),
            new THREE.Vector3(tx + side * (rx - 0.002), hc.y - 0.046, hc.z + 0.028),
          ],
          [0.0055, 0.0045, 0.0022],
          mat,
          0.55
        )
      );
    }
    return group;
  }

  if (hairStyle === "bob") {
    // "Soft Bob" — continuous salon-cut French bob: layered silky ribbons curving inward around chin/jaw
    const backBobGeo = new THREE.SphereGeometry(1, 36, 24, Math.PI * 0.62, Math.PI * 0.76, Math.PI * 0.18, Math.PI * 0.74);
    const bbPos = backBobGeo.attributes.position;
    for (let i = 0; i < bbPos.count; i++) {
      const x = bbPos.getX(i);
      const y = bbPos.getY(i);
      const z = bbPos.getZ(i);
      const flare = y < 0 ? 1.0 + Math.abs(y) * 0.14 : 1.0;
      bbPos.setXYZ(i, x * (rx + 0.017) * flare, y * 0.116, z * (rz + 0.016));
    }
    backBobGeo.computeVertexNormals();
    const backBob = new THREE.Mesh(backBobGeo, mat);
    backBob.position.set(tx, hc.y + 0.002, hc.z - 0.006);
    backBob.castShadow = true;
    group.add(backBob);

    // 4 layered flat silky salon ribbons on each side curving naturally inward toward the jawline
    for (const side of [-1, 1]) {
      [
        { zStart: 0.042, zMid: 0.034, zEnd: 0.016, xOut: rx + 0.014, drop: 0.098, rad: 0.016 },
        { zStart: 0.018, zMid: 0.008, zEnd: -0.008, xOut: rx + 0.018, drop: 0.106, rad: 0.019 },
        { zStart: -0.010, zMid: -0.022, zEnd: -0.034, xOut: rx + 0.016, drop: 0.110, rad: 0.020 },
        { zStart: -0.036, zMid: -0.052, zEnd: -0.058, xOut: rx + 0.006, drop: 0.108, rad: 0.020 },
      ].forEach(({ zStart, zMid, zEnd, xOut, drop, rad }) => {
        group.add(
          makeHairStrand(
            [
              new THREE.Vector3(tx + side * (rx * 0.55), hc.y + 0.094, hc.z + zStart),
              new THREE.Vector3(tx + side * xOut, hc.y + 0.028, hc.z + zMid),
              new THREE.Vector3(tx + side * (xOut + 0.005), hc.y - 0.048, hc.z + zEnd),
              new THREE.Vector3(tx + side * (xOut - 0.014), hc.y - drop, hc.z + zEnd - 0.006),
            ],
            [rad * 0.72, rad, rad * 1.04, rad * 0.42],
            mat,
            0.44
          )
        );
      });
    }
    return group;
  }

  // "Long Waves" — lush overlapping salon S-wave ribbons cascading over back & gently framing collarbones
  for (const side of [-1, 1]) {
    // Two soft S-wave ribbons draping past the cheekbones onto the collarbones
    [0, 1].forEach((k) => {
      const zS = 0.032 - k * 0.028;
      group.add(
        makeHairStrand(
          [
            new THREE.Vector3(tx + side * (rx * 0.56), hc.y + 0.094, hc.z + zS),
            new THREE.Vector3(tx + side * (rx + 0.014), hc.y + 0.026, hc.z + zS - 0.006),
            new THREE.Vector3(tx + side * (rx + 0.022), hc.y - 0.068, hc.z - 0.024 - k * 0.016),
            new THREE.Vector3(tx + side * (rx + 0.034), hc.y - 0.175, hc.z - 0.012 - k * 0.022),
            new THREE.Vector3(tx + side * (rx + 0.018), hc.y - 0.275 + k * 0.012, hc.z - 0.024 - k * 0.014),
            new THREE.Vector3(tx + side * (rx + 0.026), hc.y - 0.345 + k * 0.018, hc.z - 0.014 - k * 0.016),
          ],
          [0.014, 0.020, 0.023, 0.022, 0.017, 0.007],
          mat,
          0.42
        )
      );
    });

    // Three cascading back-shoulder wave ribbons with gentle S-curve motion
    [0, 1, 2].forEach((k) => {
      const ox = 0.018 + k * 0.030;
      const zB = -rz - 0.008;
      group.add(
        makeHairStrand(
          [
            new THREE.Vector3(tx + side * ox * 0.55, hc.y + 0.088, hc.z - 0.022),
            new THREE.Vector3(tx + side * ox, hc.y + 0.006, hc.z + zB),
            new THREE.Vector3(tx + side * (ox + 0.012), hc.y - 0.120, hc.z + zB - 0.018),
            new THREE.Vector3(tx + side * (ox + 0.002), hc.y - 0.235, hc.z + zB - 0.004),
            new THREE.Vector3(tx + side * (ox + 0.014), hc.y - 0.355 + k * 0.016, hc.z + zB - 0.016),
          ],
          [0.018, 0.026, 0.030, 0.027, 0.010],
          mat,
          0.38
        )
      );
    });
  }
  // Center back wave sheet
  group.add(
    makeHairStrand(
      [
        new THREE.Vector3(tx, hc.y + 0.088, hc.z - 0.030),
        new THREE.Vector3(tx, hc.y - 0.018, hc.z - rz - 0.012),
        new THREE.Vector3(tx, hc.y - 0.165, hc.z - rz - 0.022),
        new THREE.Vector3(tx, hc.y - 0.280, hc.z - rz - 0.008),
        new THREE.Vector3(tx, hc.y - 0.370, hc.z - rz - 0.016),
      ],
      [0.026, 0.038, 0.044, 0.038, 0.016],
      mat,
      0.36
    )
  );

  return group;
}

/* ---------- Fallback Procedural Mannequin (shown briefly before GLB resolves) ---------- */

function buildSculptedMannequin(sex, skinTone = "#e1ae82", pose = "standing") {
  const group = new THREE.Group();
  const a = getAnatomy(sex, pose);
  const tx = a.hipShiftX * 0.5;
  const skinMat = makeSkinMaterial(skinTone);

  // 1. Sculpted Contemporary Torso & Smooth Neck
  const torsoProfile = a.isMale
    ? [
        [0.01, 0.83],
        [0.138, 0.86],
        [0.134, 0.96],
        [0.126, 1.07],
        [0.142, 1.20],
        [0.162, 1.32],
        [0.166, 1.372],
        [0.126, 1.404],
        [0.076, 1.428],
        [a.neckR, 1.448],
        [a.neckR * 0.96, 1.545],
      ]
    : [
        [0.01, 0.83],
        [0.138, 0.88],
        [0.135, 0.96],
        [0.095, 1.08],
        [0.112, 1.18],
        [0.126, 1.265],
        [0.122, 1.335],
        [0.134, 1.372],
        [0.100, 1.402],
        [0.062, 1.424],
        [a.neckR, 1.444],
        [a.neckR * 0.96, 1.545],
      ];

  const torsoGeo = makeOvalLathe(torsoProfile, 56, a.scaleZ);
  if (!a.isMale) {
    sculptBustContour(torsoGeo, 0.016);
  }
  const torsoMesh = new THREE.Mesh(torsoGeo, skinMat);
  torsoMesh.position.x = tx;
  torsoMesh.castShadow = true;
  torsoMesh.receiveShadow = true;
  group.add(torsoMesh);

  // 2. Sculpted Featureless Contemporary Mannequin Head (clean oval cranium, jawline, chin & ears — zero facial features!)
  const headGroup = new THREE.Group();
  headGroup.position.set(tx, 1.522, 0.006);

  const headScaleX = a.isMale ? 1.06 : 0.98;
  const headScaleZ = a.isMale ? 1.14 : 1.08;
  const headProfile = [
    [0.002, 0.0],
    [0.036, 0.008],
    [0.056, 0.026],
    [0.069, 0.056],
    [0.078, 0.092],
    [0.082, 0.130],
    [0.080, 0.168],
    [0.071, 0.200],
    [0.052, 0.222],
    [0.026, 0.234],
    [0.001, 0.238],
  ];
  const headGeo = makeOvalLathe(headProfile, 48, headScaleZ);
  headGeo.scale(headScaleX, 1.0, 1.0);

  // Gently sculpt forward chin/jaw silhouette & slightly flattened back-of-cranium so profile looks like a true fashion mannequin
  const hPos = headGeo.attributes.position;
  for (let i = 0; i < hPos.count; i++) {
    const x = hPos.getX(i);
    const y = hPos.getY(i);
    const z = hPos.getZ(i);
    // Subtle chin projection forward in lower third of face
    if (z > 0 && y > 0.006 && y < 0.085) {
      const chinT = Math.sin(((y - 0.006) / 0.079) * Math.PI);
      const centerT = Math.exp(-Math.pow(x / 0.045, 2));
      hPos.setZ(i, z + 0.011 * chinT * centerT);
    }
    // Slight cranial fullness at upper back of head
    if (z < 0 && y > 0.10 && y < 0.21) {
      const craniumT = Math.sin(((y - 0.10) / 0.11) * Math.PI);
      hPos.setZ(i, z - 0.008 * craniumT);
    }
  }
  headGeo.computeVertexNormals();

  const headMesh = new THREE.Mesh(headGeo, skinMat);
  headMesh.castShadow = true;
  headMesh.receiveShadow = true;
  headGroup.add(headMesh);

  // Subtle sculptural ear silhouettes (gives realistic anchor for EMBRACE earrings!)
  const earOffsetX = a.isMale ? 0.083 : 0.076;
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.022, 8, 12), skinMat);
    ear.scale.set(0.42, 1.0, 0.68);
    ear.position.set(side * earOffsetX, 0.100, -0.008);
    ear.rotation.z = side * -0.10;
    ear.castShadow = true;
    headGroup.add(ear);
  }

  group.add(headGroup);

  // 3. Smooth Continuous Sculpted Legs
  const legRadii = a.isMale
    ? [0.072, 0.062, 0.047, 0.049, 0.033]
    : [0.068, 0.056, 0.040, 0.043, 0.026];

  [a.leftLegPts, a.rightLegPts].forEach((pts) => {
    const legMesh = new THREE.Mesh(makeTaperedLimbGeometry(pts, legRadii, 28, 22, 0.96), skinMat);
    legMesh.castShadow = true;
    legMesh.receiveShadow = true;
    group.add(legMesh);
  });

  // Minimalist matte-black architectural footwear
  const shoeMat = new THREE.MeshStandardMaterial({
    color: "#1b1a1d",
    roughness: 0.34,
    metalness: 0.08,
  });
  const shoeSpecs = [
    { pos: a.leftFoot, rotY: a.isWalk ? 0.04 : -0.08, pitchX: a.isWalk ? -0.04 : 0 },
    { pos: a.rightFoot, rotY: a.isWalk ? 0.05 : 0.16, pitchX: a.isWalk ? 0.22 : 0 },
  ];
  shoeSpecs.forEach(({ pos, rotY, pitchX }) => {
    const shoeGroup = new THREE.Group();
    const sole = new THREE.Mesh(new THREE.CapsuleGeometry(0.027, 0.102, 10, 18), shoeMat);
    sole.rotation.x = Math.PI / 2;
    sole.scale.set(1.02, 1.0, 0.58);
    sole.position.set(0, -0.028, 0.034);
    sole.castShadow = true;
    shoeGroup.add(sole);

    const heel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.024, 0.036, 16), shoeMat);
    heel.position.set(0, -0.032, -0.012);
    shoeGroup.add(heel);

    const vamp = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.033, 0.040, 18), shoeMat);
    vamp.position.set(0, -0.008, -0.002);
    shoeGroup.add(vamp);

    shoeGroup.position.copy(pos);
    shoeGroup.rotation.set(pitchX, rotY, 0);
    group.add(shoeGroup);
  });

  // 4. Smooth Sculpted Arms & Clean Mannequin Hands
  const armRadii = a.isMale
    ? [0.038, 0.036, 0.031, 0.024]
    : [0.031, 0.028, 0.024, 0.018];

  const armSpecs = [
    [-1, [a.leftShoulderIn, a.leftShoulder, a.leftElbow, a.leftWrist], a.leftElbow, a.leftWrist, a.leftHand],
    [1, [a.rightShoulderIn, a.rightShoulder, a.rightElbow, a.rightWrist], a.rightElbow, a.rightWrist, a.rightHand],
  ];
  armSpecs.forEach(([side, pts, el, wr, ha]) => {
    const armMesh = new THREE.Mesh(makeTaperedLimbGeometry(pts, armRadii, 26, 20, 0.96), skinMat);
    armMesh.castShadow = true;
    armMesh.receiveShadow = true;
    group.add(armMesh);

    const wristR = armRadii[armRadii.length - 1];
    const forearmDir = new THREE.Vector3().subVectors(wr, el).normalize();
    const handGroup = new THREE.Group();
    handGroup.position.copy(ha);
    handGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), forearmDir);

    const palm = new THREE.Mesh(new THREE.CapsuleGeometry(wristR * 0.92, 0.050, 10, 16), skinMat);
    palm.scale.set(0.74, 1.0, 0.48);
    palm.castShadow = true;
    handGroup.add(palm);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(wristR * 0.34, 0.022, 6, 10), skinMat);
    thumb.position.set(-side * wristR * 0.65, 0.010, 0.008);
    thumb.rotation.z = side * 0.38;
    thumb.rotation.x = 0.22;
    handGroup.add(thumb);

    group.add(handGroup);
  });

  return group;
}

/* ---------- Consistent Matte Black Atelier Under-Layers ---------- */

function buildBaseBottoms(sex, hasSkirt, hasDress, pose = "standing") {
  const group = new THREE.Group();
  const a = getAnatomy(sex, pose);

  if (a.isMale) {
    const trouserMat = new THREE.MeshStandardMaterial({
      color: "#1b1a1d",
      roughness: 0.80,
      metalness: 0.02,
      bumpMap: getFabricBumpTexture("cotton", 10, 12),
      bumpScale: 0.0024,
      side: THREE.DoubleSide,
    });
    const pelvis = new THREE.Mesh(
      makeOvalLathe(
        [
          [0.152, 0.82],
          [0.154, 0.90],
          [0.146, 0.98],
          [0.136, 1.04],
        ],
        44,
        a.scaleZ * 1.07
      ),
      trouserMat
    );
    pelvis.position.x = a.hipShiftX * 0.5;
    pelvis.castShadow = true;
    pelvis.receiveShadow = true;
    group.add(pelvis);

    const pantRadii = [0.082, 0.075, 0.065, 0.058, 0.052];
    [a.leftLegPts, a.rightLegPts].forEach((pts) => {
      const pantPts = pts.map((p, i) => (i === pts.length - 1 ? p.clone().add(new THREE.Vector3(0, 0.015, 0)) : p));
      const pantLeg = new THREE.Mesh(makeTaperedLimbGeometry(pantPts, pantRadii, 28, 22, 0.96), trouserMat);
      pantLeg.castShadow = true;
      pantLeg.receiveShadow = true;
      group.add(pantLeg);
    });

    const beltMat = new THREE.MeshStandardMaterial({ color: "#141315", roughness: 0.38 });
    const belt = new THREE.Mesh(new THREE.TorusGeometry(0.136, 0.009, 10, 36), beltMat);
    belt.rotation.x = Math.PI / 2;
    belt.scale.set(1.03, a.scaleZ * 1.08, 1);
    belt.position.set(a.hipShiftX * 0.5, 1.025, 0);
    group.add(belt);
    return group;
  }

  // Female matte black atelier base set (consistent with Menswear)
  if (!hasDress && !hasSkirt) {
    const baseMat = new THREE.MeshStandardMaterial({
      color: "#1b1a1d",
      roughness: 0.78,
      metalness: 0.02,
      bumpMap: getFabricBumpTexture("cotton", 8, 8),
      bumpScale: 0.0018,
    });

    const shorts = new THREE.Mesh(
      makeOvalLathe(
        [
          [0.146, 0.83],
          [0.148, 0.93],
          [0.106, 1.06],
        ],
        44,
        a.scaleZ * 1.08
      ),
      baseMat
    );
    shorts.position.x = a.hipShiftX * 0.5;
    shorts.castShadow = true;
    group.add(shorts);

    const bandeauGeo = makeOvalLathe(
      [
        [0.120, 1.175],
        [0.136, 1.260],
        [0.130, 1.330],
      ],
      44,
      a.scaleZ * 1.11
    );
    sculptBustContour(bandeauGeo, 0.020);
    const bandeau = new THREE.Mesh(bandeauGeo, baseMat);
    bandeau.position.x = a.hipShiftX * 0.5;
    bandeau.castShadow = true;
    group.add(bandeau);
  }
  return group;
}

/* ---------- High-Contrast PBR Garments (SABRINAGOH + GRAYE) ---------- */

function buildSleeves(anatomy, sleeveKind, mat, relaxed = false) {
  if (!sleeveKind || sleeveKind === "none") return new THREE.Group();
  const group = new THREE.Group();
  const extra = relaxed ? 0.011 : 0.0065;
  const baseRadii = anatomy.isMale
    ? [0.038, 0.036, 0.031, 0.024]
    : [0.031, 0.028, 0.024, 0.018];

  const arms = [
    [-1, anatomy.leftShoulderIn, anatomy.leftShoulder, anatomy.leftElbow, anatomy.leftWrist],
    [1, anatomy.rightShoulderIn, anatomy.rightShoulder, anatomy.rightElbow, anatomy.rightWrist],
  ];
  const tx = anatomy.hipShiftX * 0.5;

  arms.forEach(([side, shIn, sh, el, wr]) => {
    // Smooth fabric shoulder cap enveloping the deltoid seamlessly (zero skin peeking at shoulder seam!)
    const shCap = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), mat);
    shCap.scale.set(
      (anatomy.isMale ? 0.048 : 0.039) + extra * 0.45,
      (anatomy.isMale ? 0.050 : 0.042) + extra * 0.45,
      (anatomy.isMale ? 0.045 : 0.038) + extra * 0.45
    );
    shCap.position.set(tx + side * (anatomy.sx - 0.012), 1.350, -0.004);
    shCap.castShadow = true;
    shCap.receiveShadow = true;
    group.add(shCap);

    if (sleeveKind === "short") {
      const mid = new THREE.Vector3().lerpVectors(sh, el, 0.56);
      const pts = [shIn, sh, mid];
      const radii = [baseRadii[0] + extra * 1.15, baseRadii[1] + extra * 1.15, baseRadii[1] + extra * 1.05];
      const sleeve = new THREE.Mesh(makeTaperedLimbGeometry(pts, radii, 18, 20, 0.96), mat);
      sleeve.castShadow = true;
      sleeve.receiveShadow = true;
      group.add(sleeve);
    } else {
      const cuffEnd = new THREE.Vector3().lerpVectors(el, wr, 0.86);
      const pts = [shIn, sh, el, cuffEnd];
      const radii = [
        baseRadii[0] + extra * 1.15,
        baseRadii[1] + extra * 1.15,
        baseRadii[2] + extra * 1.0,
        baseRadii[3] + extra * 0.80,
      ];
      const sleeve = new THREE.Mesh(makeTaperedLimbGeometry(pts, radii, 26, 20, 0.96), mat);
      sleeve.castShadow = true;
      sleeve.receiveShadow = true;
      group.add(sleeve);
    }
  });
  return group;
}

function buildTopOrDress(item, sex, hasSkirt = false, pose = "standing") {
  const group = new THREE.Group();
  const a = getAnatomy(sex, pose);
  const id = item.id;
  const primary = new THREE.Color(item.primaryColor || "#222222");
  if (id === "graye-quarter-zip-white" || id === "graye-cross-placket-shirt") {
    primary.set("#edeae1");
  } else if (id === "callea-shirt-dress") {
    primary.set("#f3efe6");
  }

  let mat;
  let drapedMat;
  let creaseAO = 0.05;
  let sLum = getPerceptualLuminance(primary);

  if (id === "albie-oversize-shirt") {
    // Fluid Tencel silk-blend with luminous satin sheen & roughness contrast
    mat = new THREE.MeshPhysicalMaterial({
      map: getIrisFloralTexture(),
      roughnessMap: getMaterialRoughnessTexture("satin", 4, 4),
      roughness: 0.44,
      metalness: 0.03,
      sheen: 0.48,
      sheenRoughness: 0.36,
      sheenColor: new THREE.Color("#6b9eff"),
      clearcoat: 0.14,
      clearcoatRoughness: 0.48,
      bumpMap: getFabricBumpTexture("satin", 10, 10),
      bumpScale: 0.0038,
      side: THREE.DoubleSide,
    });
    drapedMat = withFoldAO(mat);
  } else if (id === "3eighth-nimai-2-way-scarf-top-in-silver-satin") {
    // Luminous liquid silver-pearl satin (3EIGHTH Nimai 2-Way Scarf Top)
    ({ mat, drapedMat, creaseAO, sLum } = createTactileFabricMaterial({
      color: primary,
      kind: "satin",
    }));
  } else if (
    id === "rocha-tier-dress" ||
    id === "yoshi-knit-dress" ||
    id === "graye-wool-tee-black"
  ) {
    // Rich tactile matte ribbed merino wool / viscose knit
    ({ mat, drapedMat, creaseAO, sLum } = createTactileFabricMaterial({
      color: primary,
      kind: "knit",
    }));
  } else {
    // Crisp tactile woven crinkle-cotton / organic poplin-linen weave (matching Ashe Dress couture finish)
    ({ mat, drapedMat, creaseAO, sLum } = createTactileFabricMaterial({
      color: primary,
      kind: "linen",
    }));
  }

  const tx = a.hipShiftX * 0.5;
  const tonalSeamMat = (sourceMat = mat, baseCol = primary) => {
    const sm = sourceMat.clone();
    const lum = getPerceptualLuminance(baseCol);
    const l = baseCol.getHSL({}).l;
    const delta = lum > 0.80 ? -0.075 : l > 0.22 ? -0.055 : 0.06;
    sm.color = baseCol.clone().offsetHSL(0, 0, delta);
    return sm;
  };

  // ---- WOMENSWEAR: SABRINAGOH ----
  if (id === "rocha-tier-dress") {
    const bodiceGeo = makeOvalLathe(
      [
        [0.110, 1.06],
        [0.126, 1.17],
        [0.142, 1.265],
        [0.136, 1.340],
        [0.136, 1.382],
        [0.096, 1.408],
        [0.060, 1.422],
      ],
      56,
      a.scaleZ * 1.13
    );
    sculptBustContour(bodiceGeo, 0.020);
    applyFabricDrape(bodiceGeo, { yTop: 1.37, yBot: 1.08, amp: 0.0024, folds: 14, creaseAO });
    const bodice = new THREE.Mesh(bodiceGeo, drapedMat);
    bodice.position.x = tx;
    bodice.castShadow = true;
    bodice.receiveShadow = true;
    group.add(bodice);

    const rSeamMat = tonalSeamMat();
    const neckBind = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.006, 10, 32), rSeamMat);
    neckBind.rotation.x = Math.PI / 2 + 0.16;
    neckBind.position.set(tx, 1.426, 0.006);
    group.add(neckBind);

    if (!hasSkirt) {
      const { mat: cottonTierMat } = createTactileFabricMaterial({
        color: primary,
        kind: "linen",
      });
      const tiers = [
        { yTop: 1.08, yBot: 0.84, rTop: 0.115, rBot: 0.205, pleats: 26, depth: 0.011, sway: a.skirtSwayZ * 0.35 },
        { yTop: 0.86, yBot: 0.58, rTop: 0.185, rBot: 0.275, pleats: 32, depth: 0.013, sway: a.skirtSwayZ * 0.65 },
        { yTop: 0.60, yBot: 0.29, rTop: 0.250, rBot: 0.345, pleats: 38, depth: 0.015, sway: a.skirtSwayZ },
      ];
      tiers.forEach((t) => {
        const m = new THREE.Mesh(
          makePleatedSkirtGeometry(t.yTop, t.yBot, t.rTop, t.rBot, t.pleats, t.depth, 0.82, t.sway),
          cottonTierMat
        );
        m.position.x = tx;
        m.castShadow = true;
        m.receiveShadow = true;
        group.add(m);
      });
      // Stitched waist & tier seam piping
      [
        [1.075, 0.116],
        [0.855, 0.194],
        [0.595, 0.262],
      ].forEach(([sy, r]) => {
        const tierSeam = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0035, 8, 48), rSeamMat);
        tierSeam.rotation.x = Math.PI / 2;
        tierSeam.scale.set(1.02, 0.84, 1);
        tierSeam.position.set(tx, sy, 0);
        group.add(tierSeam);
      });
    }
    return group;
  }

  if (id === "callea-shirt-dress") {
    const calleaProfile = hasSkirt
      ? [
          [0.114, 0.98],
          [0.126, 1.08],
          [0.142, 1.26],
          [0.142, 1.375],
          [0.104, 1.408],
          [0.060, 1.426],
        ]
      : [
          [0.242, 0.33],
          [0.215, 0.59],
          [0.182, 0.84],
          [0.132, 1.07],
          [0.142, 1.26],
          [0.142, 1.375],
          [0.104, 1.408],
          [0.060, 1.426],
        ];
    const dressGeo = makeOvalLathe(calleaProfile, 56, a.scaleZ * 1.13);
    sculptBustContour(dressGeo, 0.018);
    if (!hasSkirt) {
      applyFabricDrape(dressGeo, { yTop: 1.06, yBot: 0.33, amp: 0.011, folds: 11, swayZ: a.skirtSwayZ, creaseAO });
    }
    applyFabricDrape(dressGeo, { yTop: 1.37, yBot: 1.12, amp: 0.0032, folds: 13, creaseAO: creaseAO * 0.75 });
    const dress = new THREE.Mesh(dressGeo, drapedMat);
    dress.position.x = tx;
    dress.castShadow = true;
    dress.receiveShadow = true;
    group.add(dress);
    group.add(buildSleeves(a, "short", mat, true));

    const cSeamMat = tonalSeamMat();
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.014, 12, 32), mat);
    collar.rotation.x = Math.PI / 2 + 0.18;
    collar.position.set(tx, 1.430, 0.008);
    group.add(collar);

    // Tailored front placket seam strip
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.022, hasSkirt ? 0.38 : 0.62, 0.004), cSeamMat);
    placket.position.set(tx, hasSkirt ? 1.22 : 1.10, 0.122);
    group.add(placket);

    if (!hasSkirt) {
      const sash = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.011, 12, 36), mat);
      sash.rotation.x = Math.PI / 2;
      sash.scale.set(1.02, a.scaleZ * 1.15, 1);
      sash.position.set(tx, 1.07, 0);
      group.add(sash);
      [1.084, 1.056].forEach((sy) => {
        const sLine = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.0028, 8, 44), cSeamMat);
        sLine.rotation.x = Math.PI / 2;
        sLine.scale.set(1.02, a.scaleZ * 1.15, 1);
        sLine.position.set(tx, sy, 0);
        group.add(sLine);
      });
    }

    const btnMat = new THREE.MeshStandardMaterial({ color: "#c2b094", roughness: 0.28, metalness: 0.12 });
    const btnCount = hasSkirt ? 4 : 6;
    for (let i = 0; i < btnCount; i++) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0056, 0.0056, 0.004, 14), btnMat);
      btn.rotation.x = Math.PI / 2;
      const y = 1.36 - i * 0.082;
      const z = y > 1.16 ? 0.126 : 0.118 + Math.max(0, 1.07 - y) * 0.22;
      btn.position.set(tx, y, z);
      group.add(btn);
    }
    return group;
  }

  if (id === "yoshi-knit-dress") {
    const yoshiProfile = hasSkirt
      ? [
          [0.112, 0.98],
          [0.116, 1.07],
          [0.142, 1.265],
          [0.138, 1.372],
          [0.100, 1.404],
          [0.060, 1.422],
        ]
      : [
          [0.184, 0.35],
          [0.165, 0.63],
          [0.160, 0.88],
          [0.116, 1.07],
          [0.142, 1.265],
          [0.138, 1.372],
          [0.100, 1.404],
          [0.060, 1.422],
        ];
    const dressGeo = makeOvalLathe(yoshiProfile, 56, a.scaleZ * 1.13);
    sculptBustContour(dressGeo, 0.019);
    if (!hasSkirt) {
      applyFabricDrape(dressGeo, { yTop: 0.96, yBot: 0.35, amp: 0.0085, folds: 11, swayZ: a.skirtSwayZ * 0.7, creaseAO });
    }
    applyFabricDrape(dressGeo, { yTop: 1.36, yBot: 1.08, amp: 0.0030, folds: 14, creaseAO: creaseAO * 0.75 });
    const dress = new THREE.Mesh(dressGeo, drapedMat);
    dress.position.x = tx;
    dress.castShadow = true;
    dress.receiveShadow = true;
    group.add(dress);
    group.add(buildSleeves(a, "short", mat, false));

    const ySeamMat = tonalSeamMat();
    const neckRib = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.0065, 10, 32), ySeamMat);
    neckRib.rotation.x = Math.PI / 2 + 0.16;
    neckRib.position.set(tx, 1.426, 0.006);
    group.add(neckRib);

    const drapeCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tx - 0.116, 1.10, 0.052),
      new THREE.Vector3(tx - 0.036, 1.05, 0.106),
      new THREE.Vector3(tx + 0.074, 1.08, 0.090),
      new THREE.Vector3(tx + 0.122, 1.04, 0.02),
    ]);
    const drape = new THREE.Mesh(new THREE.TubeGeometry(drapeCurve, 22, 0.015, 12, false), mat);
    group.add(drape);
    const drapeSeam = new THREE.Mesh(new THREE.TubeGeometry(drapeCurve, 22, 0.0038, 8, false), ySeamMat);
    drapeSeam.position.y = -0.015;
    group.add(drapeSeam);
    return group;
  }

  if (id === "sabrinagoh-ashe-dress-burgundy") {
    // Photo: Festive burgundy sleeveless midi dress — gathered split-neck bodice, shirred tiered waist, full A-line skirt
    const asheProfile = hasSkirt
      ? [
          [0.118, 0.98],
          [0.112, 1.06],
          [0.140, 1.26],
          [0.140, 1.37],
          [0.104, 1.404],
          [0.060, 1.424],
        ]
      : [
          [0.268, 0.40],
          [0.236, 0.62],
          [0.196, 0.86],
          [0.150, 0.98],
          [0.118, 1.04],
          [0.112, 1.08],
          [0.140, 1.26],
          [0.140, 1.37],
          [0.104, 1.404],
          [0.060, 1.424],
        ];
    const asheGeo = makeOvalLathe(asheProfile, 56, a.scaleZ * 1.13);
    sculptBustContour(asheGeo, 0.018);
    if (!hasSkirt) {
      applyFabricDrape(asheGeo, { yTop: 0.98, yBot: 0.40, amp: 0.011, folds: 11, swayZ: a.skirtSwayZ, creaseAO });
    }
    applyFabricDrape(asheGeo, { yTop: 1.37, yBot: 1.18, amp: 0.003, folds: 14, creaseAO: creaseAO * 0.7 });
    const ashe = new THREE.Mesh(asheGeo, drapedMat);
    ashe.position.x = tx;
    ashe.castShadow = true;
    ashe.receiveShadow = true;
    group.add(ashe);

    // Shirred waistband tiers (two stitched gather seams at the waist, exact photo detail)
    const seamMat = mat.clone();
    seamMat.color = primary.clone().offsetHSL(0, 0, -0.05);
    [1.075, 1.035, 0.99].forEach((sy, idx) => {
      if (hasSkirt && idx === 2) return;
      const r = sy > 1.05 ? 0.114 : sy > 1.0 ? 0.122 : 0.146;
      const seam = new THREE.Mesh(new THREE.TorusGeometry(r, 0.0035, 8, 48), seamMat);
      seam.rotation.x = Math.PI / 2;
      seam.scale.set(1.02, a.scaleZ * 1.15, 1);
      seam.position.set(tx, sy, 0);
      group.add(seam);
    });

    // Gathered round neckline with small centre split
    const neckband = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.007, 10, 32), seamMat);
    neckband.rotation.x = Math.PI / 2 + 0.16;
    neckband.position.set(tx, 1.428, 0.006);
    group.add(neckband);

    const splitLine = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.068, 0.004), seamMat);
    splitLine.position.set(tx, 1.372, 0.118);
    group.add(splitLine);
    return group;
  }

  // ---- WOMENSWEAR TOPS: 3EIGHTH ----
  if (id === "3eighth-oki-scarf-collar-top-in-sakura-pink") {
    // Photo: Soft sakura blush-pink architectural high-collar long-sleeve blouse with curved hem
    const okiGeo = makeOvalLathe(
      [
        [0.166, 0.87],
        [0.160, 1.04],
        [0.152, 1.24],
        [0.148, 1.355],
        [0.128, 1.392],
        [0.094, 1.414],
        [0.058, 1.428],
      ],
      56,
      a.scaleZ * 1.14
    );
    sculptBustContour(okiGeo, 0.015);
    applyFabricDrape(okiGeo, { yTop: 1.26, yBot: 0.87, amp: 0.0066, folds: 11, swayZ: a.skirtSwayZ * 0.2, creaseAO });
    applyFabricDrape(okiGeo, { yTop: 1.38, yBot: 1.18, amp: 0.0030, folds: 14, creaseAO: creaseAO * 0.75 });
    const oki = new THREE.Mesh(okiGeo, drapedMat);
    oki.position.x = tx;
    oki.castShadow = true;
    oki.receiveShadow = true;
    group.add(oki);
    group.add(buildSleeves(a, "long", mat, true));

    const oSeamMat = tonalSeamMat();
    // Signature tall sculpted stand/scarf collar band + tonal base stitch seam
    const scarfCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.062, 0.054, 34, 1, true), mat);
    scarfCollar.position.set(tx, 1.452, 0.003);
    scarfCollar.castShadow = true;
    group.add(scarfCollar);

    const collarSeam = new THREE.Mesh(new THREE.TorusGeometry(0.061, 0.0032, 8, 34), oSeamMat);
    collarSeam.rotation.x = Math.PI / 2;
    collarSeam.position.set(tx, 1.426, 0.003);
    group.add(collarSeam);

    const hemSeam = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.0028, 8, 48), oSeamMat);
    hemSeam.rotation.x = Math.PI / 2;
    hemSeam.scale.set(1.0, a.scaleZ * 1.14, 1);
    hemSeam.position.set(tx, 0.876, 0);
    group.add(hemSeam);

    // Crisp tailored cuffs with stitched cuff band
    [a.leftWrist, a.rightWrist].forEach((wr) => {
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.030, 0.028, 0.058, 18), mat);
      cuff.position.copy(wr).add(new THREE.Vector3(0, 0.024, 0));
      group.add(cuff);
      const cuffSeam = new THREE.Mesh(new THREE.TorusGeometry(0.030, 0.0024, 8, 22), oSeamMat);
      cuffSeam.rotation.x = Math.PI / 2;
      cuffSeam.position.copy(wr).add(new THREE.Vector3(0, 0.052, 0));
      group.add(cuffSeam);
    });
    return group;
  }

  if (id === "3eighth-kagami-reversible-vest-in-dragonfruit-and-white") {
    // Photo: Vibrant festive dragonfruit asymmetric crossover V-neck vest with white welt pocket & button
    const vestGeo = makeOvalLathe(
      [
        [0.154, 1.00],
        [0.148, 1.10],
        [0.146, 1.26],
        [0.142, 1.36],
        [0.124, 1.392],
        [0.092, 1.412],
        [0.058, 1.422],
      ],
      56,
      a.scaleZ * 1.13
    );
    sculptBustContour(vestGeo, 0.018);
    applyFabricDrape(vestGeo, { yTop: 1.36, yBot: 1.00, amp: 0.0036, folds: 10, creaseAO });
    const vest = new THREE.Mesh(vestGeo, drapedMat);
    vest.position.x = tx;
    vest.castShadow = true;
    vest.receiveShadow = true;
    group.add(vest);

    const kSeamMat = tonalSeamMat();
    const hemSeam = new THREE.Mesh(new THREE.TorusGeometry(0.153, 0.0032, 8, 48), kSeamMat);
    hemSeam.rotation.x = Math.PI / 2;
    hemSeam.scale.set(1.0, a.scaleZ * 1.13, 1);
    hemSeam.position.set(tx, 1.006, 0);
    group.add(hemSeam);

    // Clean V-neck skin/décolletage plunge inset + diagonal asymmetric front lapel seam
    const plungeMat = new THREE.MeshStandardMaterial({ color: "#c93d6d", roughness: 0.72 });
    const seamCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tx - 0.036, 1.410, 0.106),
      new THREE.Vector3(tx + 0.012, 1.245, 0.126),
      new THREE.Vector3(tx + 0.032, 1.080, 0.118),
      new THREE.Vector3(tx - 0.034, 1.002, 0.118),
    ]);
    const seam = new THREE.Mesh(new THREE.TubeGeometry(seamCurve, 20, 0.0045, 8, false), plungeMat);
    group.add(seam);

    // Crisp white welt pocket trim on wearer's right hip (exact 3e_kagami_dragon.jpg detail!)
    const whiteTrimMat = new THREE.MeshStandardMaterial({ color: "#f7f7f5", roughness: 0.48 });
    const welt = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.015, 0.008), whiteTrimMat);
    welt.position.set(tx - 0.082, 1.068, 0.108);
    welt.rotation.set(0.05, -0.34, -0.14);
    group.add(welt);

    // Single signature white button at asymmetric crossover point
    const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.005, 16), whiteTrimMat);
    btn.rotation.x = Math.PI / 2;
    btn.position.set(tx + 0.022, 1.078, 0.123);
    group.add(btn);
    return group;
  }

  if (id === "3eighth-nimai-2-way-scarf-top-in-silver-satin") {
    // Photo: Luminous liquid silver satin short-sleeve blouse with knotted neck scarf tie
    const nimaiGeo = makeOvalLathe(
      [
        [0.124, 0.96],
        [0.132, 1.06],
        [0.144, 1.25],
        [0.140, 1.36],
        [0.112, 1.40],
        [0.060, 1.422],
      ],
      56,
      a.scaleZ * 1.13
    );
    sculptBustContour(nimaiGeo, 0.019);
    applyFabricDrape(nimaiGeo, { yTop: 1.34, yBot: 0.96, amp: 0.0062, folds: 12, creaseAO });
    const nimai = new THREE.Mesh(nimaiGeo, drapedMat);
    nimai.position.x = tx;
    nimai.castShadow = true;
    nimai.receiveShadow = true;
    group.add(nimai);
    group.add(buildSleeves(a, "short", mat, true));

    // Signature silver satin neck scarf collar, central knot, and two soft draped scarf tails
    const scarfBand = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.014, 12, 32), mat);
    scarfBand.rotation.x = Math.PI / 2 + 0.14;
    scarfBand.position.set(tx, 1.428, 0.008);
    group.add(scarfBand);

    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.020, 16, 12), mat);
    knot.scale.set(1.18, 0.94, 0.84);
    knot.position.set(tx, 1.398, 0.104);
    group.add(knot);

    [
      { x1: -0.022, x2: -0.032, len: 0.145, z2: 0.142 },
      { x1: 0.015, x2: 0.020, len: 0.175, z2: 0.138 },
    ].forEach(({ x1, x2, len, z2 }) => {
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(tx, 1.392, 0.108),
        new THREE.Vector3(tx + x1, 1.392 - len * 0.48, z2),
        new THREE.Vector3(tx + x2, 1.392 - len, z2 - 0.004),
      ]);
      const tail = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 14, 0.014, 8, false), mat);
      tail.scale.set(1.15, 1.0, 0.36);
      tail.castShadow = true;
      group.add(tail);
    });
    return group;
  }

  if (id === "3eighth-utsuro-crop-shirt-in-pandan-green") {
    // Photo: Soft pandan-pistachio cropped Mandarin-collar boxy short-sleeve shirt
    const utsuroGeo = makeOvalLathe(
      [
        [0.166, 0.98],
        [0.162, 1.12],
        [0.156, 1.26],
        [0.152, 1.36],
        [0.126, 1.396],
        [0.094, 1.416],
        [0.058, 1.428],
      ],
      56,
      a.scaleZ * 1.14
    );
    applyFabricDrape(utsuroGeo, { yTop: 1.34, yBot: 0.98, amp: 0.0062, folds: 11, creaseAO });
    applyFabricDrape(utsuroGeo, { yTop: 1.38, yBot: 1.20, amp: 0.0028, folds: 14, creaseAO: creaseAO * 0.75 });
    const utsuro = new THREE.Mesh(utsuroGeo, drapedMat);
    utsuro.position.x = tx;
    utsuro.castShadow = true;
    utsuro.receiveShadow = true;
    group.add(utsuro);
    group.add(buildSleeves(a, "short", mat, true));

    const uSeamMat = tonalSeamMat();
    const hemSeam = new THREE.Mesh(new THREE.TorusGeometry(0.165, 0.0028, 8, 48), uSeamMat);
    hemSeam.rotation.x = Math.PI / 2;
    hemSeam.scale.set(1.0, a.scaleZ * 1.14, 1);
    hemSeam.position.set(tx, 0.986, 0);
    group.add(hemSeam);

    // Crisp Mandarin stand collar + concealed center placket seam + top collar button
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.058, 0.026, 32, 1, true), mat);
    band.position.set(tx, 1.434, 0.003);
    group.add(band);

    const collarSeam = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.0028, 8, 32), uSeamMat);
    collarSeam.rotation.x = Math.PI / 2;
    collarSeam.position.set(tx, 1.422, 0.003);
    group.add(collarSeam);

    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.41, 0.005), uSeamMat);
    placket.position.set(tx, 1.195, 0.122);
    group.add(placket);

    const topBtn = new THREE.Mesh(new THREE.CylinderGeometry(0.0045, 0.0045, 0.004, 12), uSeamMat);
    topBtn.rotation.x = Math.PI / 2;
    topBtn.position.set(tx + 0.012, 1.432, 0.058);
    group.add(topBtn);
    return group;
  }

  if (id === "albie-oversize-shirt") {
    const shirtGeo = makeOvalLathe(
      [
        [0.172, 0.87],
        [0.164, 1.07],
        [0.158, 1.26],
        [0.152, 1.356],
        [0.132, 1.392],
        [0.096, 1.414],
        [0.060, 1.428],
      ],
      52,
      a.scaleZ * 1.15
    );
    applyFabricDrape(shirtGeo, { yTop: 1.34, yBot: 0.87, amp: 0.0055, folds: 6, swayZ: a.skirtSwayZ * 0.25, creaseAO });
    const shirt = new THREE.Mesh(shirtGeo, drapedMat);
    shirt.position.x = tx;
    shirt.rotation.y = Math.PI;
    shirt.castShadow = true;
    shirt.receiveShadow = true;
    group.add(shirt);
    group.add(buildSleeves(a, "long", mat, true));

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.056, 0.012, 12, 30), mat);
    collar.rotation.x = Math.PI / 2 + 0.16;
    collar.position.set(tx, 1.430, 0.008);
    group.add(collar);
    return group;
  }

  // ---- MENSWEAR CNY 2026: GRAYE & 3EIGHTH (Photo-Accurate Modern East-Asian & Festive Cuts) ----
  const isWrapShirt = id === "graye-asymmetrical-wrap-shirt";
  const isKimonoJacket = id === "graye-kimono-bomber-jacket";
  const isCollarless = id === "graye-collarless-utility-shirt";
  const isDrawstring = id === "graye-drawstring-shirt-blush";
  const isOrimeShirt = id.startsWith("orime-camp-collar-shirt-");

  const mensFabric = isWrapShirt
    ? createTactileFabricMaterial({
        color: primary,
        kind: "linen",
        map: getPinstripeLinenTexture(),
        lumOverride: 0.56,
      })
    : { mat, drapedMat, creaseAO, sLum };

  const topMat = mensFabric.mat;
  const topDrapedMat = mensFabric.drapedMat;
  const topCreaseAO = mensFabric.creaseAO;
  const mSeamMat = isWrapShirt
    ? (() => {
        const sm = topMat.clone();
        sm.color = new THREE.Color("#cfd6de");
        return sm;
      })()
    : tonalSeamMat(topMat, primary);

  const hemY = isKimonoJacket ? 0.94 : isDrawstring || isOrimeShirt ? 0.90 : 0.88;
  const topProfile = isKimonoJacket
    ? [
        [0.160, hemY],
        [0.180, 1.07],
        [0.186, 1.26],
        [0.184, 1.360],
        [0.162, 1.394],
        [0.118, 1.416],
        [0.068, 1.428],
      ]
    : [
        [0.170, hemY],
        [0.166, 1.07],
        [0.178, 1.26],
        [0.180, 1.360],
        [0.158, 1.394],
        [0.116, 1.416],
        [0.068, 1.428],
      ];

  const topGeo = makeOvalLathe(topProfile, 56, a.scaleZ * 1.13);
  sculptMaleChestContour(topGeo);
  applyFabricDrape(topGeo, { yTop: 1.30, yBot: hemY, amp: 0.0068, folds: 11, creaseAO: topCreaseAO });
  applyFabricDrape(topGeo, { yTop: 1.37, yBot: 1.18, amp: 0.0028, folds: 14, creaseAO: topCreaseAO * 0.75 });
  const topMesh = new THREE.Mesh(topGeo, topDrapedMat);
  topMesh.position.x = tx;
  topMesh.castShadow = true;
  topMesh.receiveShadow = true;
  group.add(topMesh);
  group.add(buildSleeves(a, item.sleeve || "long", topMat, true));

  // Tailored tonal hem seam stitching matching womenswear couture finish
  const mHemR = isKimonoJacket ? 0.159 : 0.169;
  const mHemSeam = new THREE.Mesh(new THREE.TorusGeometry(mHemR, 0.0028, 8, 48), mSeamMat);
  mHemSeam.rotation.x = Math.PI / 2;
  mHemSeam.scale.set(1.0, a.scaleZ * 1.13, 1);
  mHemSeam.position.set(tx, hemY + 0.006, 0);
  group.add(mHemSeam);

  if (isWrapShirt) {
    // Photo t1: Pinstripe Tang-inspired crossover V-wrap front + charcoal inner tee peek + dramatic left-side sash tie!
    const innerTeeMat = new THREE.MeshStandardMaterial({ color: "#2d2f31", roughness: 0.85 });
    const vShape = new THREE.Shape();
    vShape.moveTo(-0.044, 0.0);
    vShape.lineTo(0.044, 0.0);
    vShape.lineTo(0.0, -0.145);
    vShape.closePath();
    const vPeek = new THREE.Mesh(new THREE.ShapeGeometry(vShape), innerTeeMat);
    vPeek.position.set(tx, 1.405, 0.138);
    vPeek.rotation.x = -0.16;
    group.add(vPeek);

    // Diagonal crossover lapel seam from right collarbone across to left waist
    const lapelCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tx + 0.046, 1.405, 0.112),
      new THREE.Vector3(tx - 0.010, 1.245, 0.144),
      new THREE.Vector3(tx - 0.118, 1.020, 0.122),
    ]);
    const lapel = new THREE.Mesh(new THREE.TubeGeometry(lapelCurve, 18, 0.010, 8, false), topMat);
    lapel.scale.set(1.4, 1.0, 0.42);
    group.add(lapel);

    // Dramatic draped pinstripe sash tie hanging down from left waist (signature t1 detail!)
    const sashKnot = new THREE.Mesh(new THREE.SphereGeometry(0.022, 14, 12), topMat);
    sashKnot.scale.set(1.4, 0.8, 0.7);
    sashKnot.position.set(tx - 0.118, 1.005, 0.116);
    group.add(sashKnot);

    const sashTail = new THREE.Shape();
    sashTail.moveTo(-0.024, 0);
    sashTail.lineTo(0.024, 0);
    sashTail.lineTo(0.042, -0.26);
    sashTail.lineTo(0.008, -0.32);
    sashTail.lineTo(-0.018, -0.22);
    sashTail.closePath();
    const tailMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(sashTail, { depth: 0.006, bevelEnabled: false }), topMat);
    tailMesh.position.set(tx - 0.108, 1.000, 0.118);
    tailMesh.rotation.set(0.04, -0.35, -0.16);
    tailMesh.castShadow = true;
    group.add(tailMesh);

    // Tailored stitched cuff bands
    [a.leftWrist, a.rightWrist].forEach((wr) => {
      const cuffSeam = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0024, 8, 22), mSeamMat);
      cuffSeam.rotation.x = Math.PI / 2;
      cuffSeam.position.copy(wr).add(new THREE.Vector3(0, 0.048, 0));
      group.add(cuffSeam);
    });
  } else if (isKimonoJacket) {
    // Photo t5: Champagne-sand kimono bomber jacket — curved open front overlap, white tee peek, front tie & ribbed cuffs
    const whiteTeeMat = new THREE.MeshStandardMaterial({ color: "#f6f5f2", roughness: 0.82 });
    const vShape = new THREE.Shape();
    vShape.moveTo(-0.042, 0.0);
    vShape.lineTo(0.042, 0.0);
    vShape.lineTo(0.0, -0.155);
    vShape.closePath();
    const vPeek = new THREE.Mesh(new THREE.ShapeGeometry(vShape), whiteTeeMat);
    vPeek.position.set(tx, 1.402, 0.144);
    vPeek.rotation.x = -0.14;
    group.add(vPeek);

    // Sleek textured kimono center placket curve & delicate hanging front tie string
    const placketMat = topMat.clone();
    placketMat.color = new THREE.Color("#cec4b4");
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.34, 0.008), placketMat);
    placket.position.set(tx, 1.12, 0.144);
    group.add(placket);

    const cordCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(tx + 0.012, 1.24, 0.146),
      new THREE.Vector3(tx + 0.016, 1.08, 0.148),
      new THREE.Vector3(tx + 0.020, 0.94, 0.144),
    ]);
    group.add(new THREE.Mesh(new THREE.TubeGeometry(cordCurve, 12, 0.0032, 6, false), placketMat));

    // Tactile knit-ribbed bomber cuffs at both wrists
    const { mat: ribCuffMat } = createTactileFabricMaterial({
      color: new THREE.Color("#cec4b4"),
      kind: "knit",
    });
    [a.leftWrist, a.rightWrist].forEach((wr) => {
      const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.046, 18), ribCuffMat);
      cuff.position.copy(wr).add(new THREE.Vector3(0, 0.020, 0));
      group.add(cuff);
    });
  } else if (isCollarless) {
    // Photo t6: Crisp white Mandarin/collarless shirt with clean band collar & left chest utility flap pocket
    const band = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.066, 0.026, 32, 1, true), topMat);
    band.position.set(tx, 1.425, 0.004);
    group.add(band);

    const collarSeam = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.0028, 8, 32), mSeamMat);
    collarSeam.rotation.x = Math.PI / 2;
    collarSeam.position.set(tx, 1.414, 0.004);
    group.add(collarSeam);

    // Textured tonal placket & utility pocket inheriting the full organic cotton weave
    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.48, 0.006), mSeamMat);
    placket.position.set(tx, 1.15, 0.140);
    group.add(placket);

    // Signature left chest utility pocket with rounded flap
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.072, 0.008), mSeamMat);
    pocket.position.set(tx + 0.064, 1.265, 0.132);
    pocket.rotation.y = 0.24;
    group.add(pocket);

    const pocketFlap = new THREE.Mesh(new THREE.BoxGeometry(0.070, 0.024, 0.010), topMat);
    pocketFlap.position.set(tx + 0.064, 1.292, 0.134);
    pocketFlap.rotation.y = 0.24;
    group.add(pocketFlap);

    [a.leftWrist, a.rightWrist].forEach((wr) => {
      const cuffSeam = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0024, 8, 22), mSeamMat);
      cuffSeam.rotation.x = Math.PI / 2;
      cuffSeam.position.copy(wr).add(new THREE.Vector3(0, 0.048, 0));
      group.add(cuffSeam);
    });
  } else if (isDrawstring) {
    // Photo t3: Blush-cream short-sleeve collared shirt with dark contrast buttons, chest pocket & hem drawstrings
    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.014, 12, 32), topMat);
    collar.rotation.x = Math.PI / 2 + 0.16;
    collar.position.set(tx, 1.424, 0.008);
    group.add(collar);

    const collarSeam = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.0026, 8, 32), mSeamMat);
    collarSeam.rotation.x = Math.PI / 2 + 0.14;
    collarSeam.position.set(tx, 1.412, 0.008);
    group.add(collarSeam);

    const placket = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.48, 0.004), mSeamMat);
    placket.position.set(tx, 1.15, 0.137);
    group.add(placket);

    const btnMat = new THREE.MeshStandardMaterial({ color: "#3d3936", roughness: 0.40 });
    for (let i = 0; i < 5; i++) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.004, 12), btnMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(tx, 1.36 - i * 0.088, 0.141 - Math.abs(i - 2) * 0.002);
      group.add(btn);
    }

    const pocketMat = topMat.clone();
    pocketMat.color = new THREE.Color("#ded6ca");
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.078, 0.006), pocketMat);
    pocket.position.set(tx + 0.064, 1.255, 0.132);
    pocket.rotation.y = 0.24;
    group.add(pocket);

    // Signature dangling blush drawstring hem cords on both sides (exact t3 detail!)
    for (const side of [-1, 1]) {
      const drawCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(tx + side * 0.158, 0.915, 0.012),
        new THREE.Vector3(tx + side * 0.172, 0.840, 0.016),
        new THREE.Vector3(tx + side * 0.168, 0.775, 0.012),
      ]);
      group.add(new THREE.Mesh(new THREE.TubeGeometry(drawCurve, 10, 0.0032, 6, false), pocketMat));
    }
  } else if (isOrimeShirt) {
    // 3EIGHTH Orime Camp-Collar Shirt (Dragonfruit / Golden Lime / Navy & Gold / Mint & Gold)
    const collarRing = new THREE.Mesh(new THREE.TorusGeometry(0.066, 0.014, 12, 32), topMat);
    collarRing.rotation.x = Math.PI / 2 + 0.18;
    collarRing.position.set(tx, 1.425, 0.006);
    group.add(collarRing);

    // Sculpted open camp-collar lapels resting naturally on collarbones
    for (const side of [-1, 1]) {
      const lapelGeo = new THREE.BoxGeometry(0.062, 0.056, 0.008);
      const lapel = new THREE.Mesh(lapelGeo, topMat);
      lapel.position.set(tx + side * 0.054, 1.396, 0.114);
      lapel.rotation.set(-0.22, side * 0.24, side * -0.34);
      lapel.castShadow = true;
      group.add(lapel);
    }

    // White inner crew tee peek on Navy & Gold (matches orime-camp-collar-shirt-navy-lime.jpg!)
    if (id === "orime-camp-collar-shirt-navy-lime") {
      const innerWhite = new THREE.MeshStandardMaterial({ color: "#f6f6f3", roughness: 0.80 });
      const vShape = new THREE.Shape();
      vShape.moveTo(-0.036, 0.0);
      vShape.lineTo(0.036, 0.0);
      vShape.lineTo(0.0, -0.092);
      vShape.closePath();
      const vPeek = new THREE.Mesh(new THREE.ShapeGeometry(vShape), innerWhite);
      vPeek.position.set(tx, 1.416, 0.130);
      vPeek.rotation.x = -0.18;
      group.add(vPeek);
    }

    // 5 crisp signature white buttons down front placket
    const whiteBtnMat = new THREE.MeshStandardMaterial({ color: "#f8f8f5", roughness: 0.28, metalness: 0.06 });
    for (let i = 0; i < 5; i++) {
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.0062, 0.0062, 0.0045, 14), whiteBtnMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(tx, 1.345 - i * 0.090, 0.141 - Math.abs(i - 2) * 0.002);
      group.add(btn);
    }

    // Left-chest pleated patch pocket with signature contrast welt bar (photo-accurate!)
    const pocketShade = primary.clone().offsetHSL(0, 0, primary.getHSL({}).l > 0.5 ? -0.04 : 0.04);
    const pocketMat = new THREE.MeshStandardMaterial({ color: pocketShade, roughness: 0.72 });
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.076, 0.007), pocketMat);
    pocket.position.set(tx + 0.066, 1.258, 0.132);
    pocket.rotation.y = 0.24;
    group.add(pocket);

    const weltMat = new THREE.MeshStandardMaterial({
      color: item.accentColor || "#f7f7f5",
      roughness: 0.48,
    });
    const weltBar = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.013, 0.009), weltMat);
    weltBar.position.set(tx + 0.066, 1.292, 0.133);
    weltBar.rotation.y = 0.24;
    group.add(weltBar);
  }

  return group;
}

/* ---------- PHOTO PHACTORY: Luminous Silk & Satin Heritage Skirts / Pouches ---------- */

function buildExtra(item, sex, pose = "standing") {
  const group = new THREE.Group();
  const a = getAnatomy(sex, pose);
  const id = item.id;
  const tx = a.hipShiftX * 0.5;

  if (item.kind === "skirt") {
    const isPleated = id.includes("peranakan");
    let map;
    if (id === "peranakan-midi-skirt-tuscany") map = getPeranakanTileTexture("tuscany");
    else if (id === "peranakan-midi-skirt-emerald") map = getPeranakanTileTexture("emerald");
    else if (id === "jiwas-wrap-skirt-green") map = getBatikTexture("green");
    else map = getBatikTexture("blue");

    // High-contrast silk/satin PBR shader catching dramatic specular sheen across pleats & folds
    const skirtMat = new THREE.MeshPhysicalMaterial({
      map,
      roughnessMap: getMaterialRoughnessTexture("satin", 6, 4),
      roughness: isPleated ? 0.36 : 0.28,
      metalness: 0.04,
      sheen: 0.56,
      sheenRoughness: 0.34,
      sheenColor: new THREE.Color("#fffdf8"),
      clearcoat: isPleated ? 0.18 : 0.28,
      clearcoatRoughness: 0.38,
      bumpMap: getFabricBumpTexture(isPleated ? "pleated" : "satin", isPleated ? 12 : 10, 8),
      bumpScale: isPleated ? 0.0068 : 0.0032,
      side: THREE.DoubleSide,
    });

    if (isPleated) {
      const pleated = new THREE.Mesh(
        makePleatedSkirtGeometry(1.05, 0.35, 0.122, 0.285, 34, 0.013, 0.80, a.skirtSwayZ),
        skirtMat
      );
      pleated.position.x = tx;
      pleated.castShadow = true;
      pleated.receiveShadow = true;
      group.add(pleated);
    } else {
      const baseGeo = makeOvalLathe(
        [
          [0.240, 0.35],
          [0.198, 0.64],
          [0.166, 0.90],
          [0.122, 1.05],
        ],
        56,
        0.79
      );
      applyFabricDrape(baseGeo, { yTop: 1.05, yBot: 0.35, amp: 0.011, folds: 9, swayZ: a.skirtSwayZ });
      const baseSkirt = new THREE.Mesh(baseGeo, skirtMat);
      baseSkirt.position.x = tx;
      baseSkirt.castShadow = true;
      baseSkirt.receiveShadow = true;
      group.add(baseSkirt);

      const wrapGeo = new THREE.CylinderGeometry(0.128, 0.246, 0.69, 32, 14, true, -0.35, 1.40);
      wrapGeo.scale(1, 1, 0.82);
      applyFabricDrape(wrapGeo, { yTop: 0.345, yBot: -0.345, amp: 0.009, folds: 7, swayZ: a.skirtSwayZ });
      const wrapPanel = new THREE.Mesh(wrapGeo, skirtMat);
      wrapPanel.position.set(tx, 0.70, 0.008);
      wrapPanel.castShadow = true;
      group.add(wrapPanel);
    }

    const waist = new THREE.Mesh(new THREE.TorusGeometry(0.122, 0.011, 10, 36), skirtMat);
    waist.rotation.x = Math.PI / 2;
    waist.scale.set(1.02, 0.80, 1);
    waist.position.set(tx, 1.045, 0);
    group.add(waist);
    return group;
  }

  // Menswear Extra: PHOTO PHACTORY Canvas Travel Pouch
  let pouchMap;
  if (id === "rowhouse-travel-pouch") pouchMap = getRowhouseTexture();
  else if (id === "peranakan-tiles-pouch-tuscany") pouchMap = getPeranakanTileTexture("tuscany");
  else if (id === "chinatown-pouch-royal-blue") pouchMap = getPeranakanTileTexture("royal-blue");
  else pouchMap = getPeranakanTileTexture("emerald");

  const pouchGroup = new THREE.Group();
  const canvasMat = new THREE.MeshStandardMaterial({
    map: pouchMap,
    roughness: 0.78,
    bumpMap: getFabricBumpTexture("linen", 8, 8),
    bumpScale: 0.0042,
  });

  const body = new THREE.Mesh(new THREE.BoxGeometry(0.160, 0.114, 0.042), canvasMat);
  body.castShadow = true;
  body.receiveShadow = true;
  pouchGroup.add(body);

  const brassMat = new THREE.MeshStandardMaterial({ color: "#d4af55", metalness: 0.94, roughness: 0.16 });
  const zip = new THREE.Mesh(new THREE.BoxGeometry(0.156, 0.007, 0.011), brassMat);
  zip.position.set(0, 0.059, 0);
  pouchGroup.add(zip);

  const tab = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.026, 0.005), brassMat);
  tab.position.set(0.068, 0.054, 0.016);
  tab.rotation.z = -0.3;
  pouchGroup.add(tab);

  pouchGroup.position.set(a.leftHand.x - 0.018, a.leftHand.y - 0.048, a.leftHand.z + 0.016);
  pouchGroup.rotation.set(a.isWalk ? -0.12 : 0.06, 0.28, -0.08);
  group.add(pouchGroup);
  return group;
}

/* ---------- TOW TOW: High-Contrast Pebbled & Nappa Leather Bags ---------- */

function buildBag(item, sex, pose = "standing") {
  const a = getAnatomy(sex, pose);
  const root = new THREE.Group();
  const bagGroup = new THREE.Group();
  const id = item.id;
  const primary = new THREE.Color(item.primaryColor || "#8a5a3c");
  const accent = new THREE.Color(item.accentColor || "#d4af55");
  const isPebbled = (item.material || "").toLowerCase().includes("pebbled");

  const leatherMat = new THREE.MeshPhysicalMaterial({
    color: primary,
    roughnessMap: getMaterialRoughnessTexture(isPebbled ? "pebbled" : "satin", 5, 5),
    roughness: isPebbled ? 0.52 : 0.34,
    metalness: 0.04,
    clearcoat: isPebbled ? 0.24 : 0.42,
    clearcoatRoughness: isPebbled ? 0.38 : 0.28,
    bumpMap: getFabricBumpTexture(isPebbled ? "pebbled" : "cotton", isPebbled ? 6 : 10, isPebbled ? 6 : 10),
    bumpScale: isPebbled ? 0.0085 : 0.0024,
  });

  const accentMat = new THREE.MeshPhysicalMaterial({
    color: accent,
    roughness: 0.36,
    clearcoat: 0.34,
    clearcoatRoughness: 0.32,
  });

  const goldHardware = new THREE.MeshStandardMaterial({
    color: "#ddb85c",
    metalness: 0.96,
    roughness: 0.14,
  });

  function addTassel(x, y, z, colorMat) {
    const tassel = new THREE.Group();
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.013, 14, 12), colorMat);
    tassel.add(knot);
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const strand = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.0018, 0.068, 8), colorMat);
      strand.position.set(Math.cos(ang) * 0.007, -0.038, Math.sin(ang) * 0.007);
      strand.rotation.z = Math.cos(ang) * 0.12;
      tassel.add(strand);
    }
    tassel.position.set(x, y, z);
    bagGroup.add(tassel);
  }

  let handleTopY = 0.20;
  function addHandleArch(width, height, thickness = 0.0085) {
    handleTopY = 0.08 + height;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-width, 0.08, 0),
      new THREE.Vector3(-width * 0.85, 0.08 + height * 0.72, 0),
      new THREE.Vector3(0, handleTopY, 0),
      new THREE.Vector3(width * 0.85, 0.08 + height * 0.72, 0),
      new THREE.Vector3(width, 0.08, 0),
    ]);
    const handle = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, thickness, 10, false), leatherMat);
    handle.castShadow = true;
    bagGroup.add(handle);
  }

  const isShoulderFlap = id === "mummy-twiggy" || id === "tow-tow-jill-pill";

  if (id === "pail-series-03") {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.090, 0.070, 0.20, 32), leatherMat);
    body.castShadow = true;
    bagGroup.add(body);

    const innerRim = new THREE.Mesh(new THREE.CylinderGeometry(0.083, 0.083, 0.024, 28), accentMat);
    innerRim.position.y = 0.094;
    bagGroup.add(innerRim);

    const baseAccent = new THREE.Mesh(new THREE.CylinderGeometry(0.071, 0.069, 0.020, 28), accentMat);
    baseAccent.position.y = -0.094;
    bagGroup.add(baseAccent);

    addHandleArch(0.074, 0.130, 0.0075);
  } else if (isShoulderFlap) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.192, 0.148, 0.082), leatherMat);
    body.castShadow = true;
    bagGroup.add(body);

    const flapMat = id === "tow-tow-jill-pill" ? accentMat : leatherMat;
    const flap = new THREE.Mesh(new THREE.BoxGeometry(0.196, 0.074, 0.088), flapMat);
    flap.position.set(0, 0.042, 0.004);
    flap.castShadow = true;
    bagGroup.add(flap);

    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.011, 0.011), goldHardware);
    clasp.position.set(0, 0.006, 0.049);
    bagGroup.add(clasp);

    addHandleArch(0.064, 0.095, 0.008);
    addTassel(0.094, 0.028, 0.022, leatherMat);
  } else if (id === "tow-tow-funnel") {
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.138, 0.090, 0.242, 4), leatherMat);
    body.rotation.y = Math.PI / 4;
    body.scale.set(1.18, 1, 0.62);
    body.castShadow = true;
    bagGroup.add(body);

    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.110, 0.024), leatherMat);
    pocket.position.set(0, -0.014, 0.068);
    pocket.castShadow = true;
    bagGroup.add(pocket);

    const stud = new THREE.Mesh(new THREE.CylinderGeometry(0.0075, 0.0075, 0.0075, 12), goldHardware);
    stud.rotation.x = Math.PI / 2;
    stud.position.set(0, 0.026, 0.082);
    bagGroup.add(stud);

    addHandleArch(0.080, 0.130, 0.009);
  } else {
    const isJar = id === "tow-tow-jar";
    const body = new THREE.Mesh(
      new THREE.CylinderGeometry(isJar ? 0.100 : 0.110, isJar ? 0.078 : 0.074, isJar ? 0.218 : 0.188, 32),
      leatherMat
    );
    body.scale.set(1.06, 1, 0.84);
    body.castShadow = true;
    bagGroup.add(body);

    for (const side of [-1, 1]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 10, 18), goldHardware);
      ring.position.set(side * 0.102, 0.078, 0);
      bagGroup.add(ring);
    }
    addHandleArch(0.086, isJar ? 0.135 : 0.120, 0.009);
  }

  if (isShoulderFlap) {
    const bagPos = new THREE.Vector3(a.rightHand.x + 0.044, 0.81, a.rightHand.z + 0.012);
    bagGroup.position.copy(bagPos);
    bagGroup.rotation.set(0.04, -0.34, 0.05);
    root.add(bagGroup);

    const shX = a.sx - 0.024;
    const strapFront = new THREE.CatmullRomCurve3([
      new THREE.Vector3(bagPos.x - 0.05, bagPos.y + 0.068, bagPos.z + 0.03),
      new THREE.Vector3(shX + 0.06, 1.12, 0.122),
      new THREE.Vector3(shX, 1.402, 0.012),
      new THREE.Vector3(shX + 0.05, 1.12, -0.108),
      new THREE.Vector3(bagPos.x + 0.05, bagPos.y + 0.068, bagPos.z - 0.03),
    ]);
    const strap = new THREE.Mesh(new THREE.TubeGeometry(strapFront, 32, 0.0055, 8, false), leatherMat);
    strap.castShadow = true;
    root.add(strap);
  } else {
    bagGroup.position.set(
      a.rightHand.x + 0.048,
      a.rightHand.y - handleTopY + 0.010,
      a.rightHand.z + 0.014
    );
    bagGroup.rotation.set(a.isWalk ? 0.12 : 0.04, -0.36, 0.06);
    root.add(bagGroup);
  }

  return root;
}

/* ---------- EMBRACE JEWELLERY: High-Luster 18k Gold & Vitrine Display ---------- */

function buildJewelleryPiece(item, sex, { hasRelaxedTop = false, hasTop = false, pose = "standing" } = {}) {
  const group = new THREE.Group();
  const a = getAnatomy(sex, pose);
  const id = item.id;
  const kind = item.jewelKind || "necklace";
  const tx = a.hipShiftX * 0.5;

  const goldMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(item.primaryColor || "#ddb85c"),
    metalness: 0.96,
    roughness: 0.14,
    envMapIntensity: 1.25,
  });

  const accentMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(item.accentColor || "#b09fd6"),
    roughness: 0.16,
    metalness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.10,
  });

  if (kind === "earrings") {
    // Mounted directly onto the mannequin's sculpted earlobes so drop length & skin contrast read accurately
    const isGreen = id === "green-whisper-earrings";
    const hoopMat = isGreen
      ? new THREE.MeshStandardMaterial({ color: "#e6ecf2", metalness: 0.96, roughness: 0.12 })
      : goldMat;
    const stoneMat = isGreen
      ? new THREE.MeshPhysicalMaterial({
          color: "#52a86b",
          roughness: 0.10,
          metalness: 0.04,
          clearcoat: 1.0,
        })
      : goldMat;

    [
      [-1, a.leftEar],
      [1, a.rightEar],
    ].forEach(([side, earAnchor]) => {
      const earGroup = new THREE.Group();

      const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.010, 0.0022, 10, 20), hoopMat);
      hoop.position.y = -0.010;
      earGroup.add(hoop);

      if (isGreen) {
        const drop = new THREE.Mesh(new THREE.SphereGeometry(0.0105, 16, 14), stoneMat);
        drop.scale.set(0.88, 1.15, 0.88);
        drop.position.set(0, -0.029, 0);
        earGroup.add(drop);
      } else {
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.0095, 0.0095, 0.003, 18), goldMat);
        disc.rotation.x = Math.PI / 2;
        disc.position.set(0, -0.027, 0);
        earGroup.add(disc);

        const charm = new THREE.Mesh(new THREE.OctahedronGeometry(0.011, 0), goldMat);
        charm.scale.set(0.85, 1.35, 0.42);
        charm.position.set(0, -0.047, 0);
        earGroup.add(charm);
      }

      earGroup.position.set(earAnchor.x + side * 0.006, earAnchor.y - 0.014, earAnchor.z + 0.004);
      group.add(earGroup);
    });
    return group;
  }

  if (kind === "cuff") {
    const cuffMat = new THREE.MeshStandardMaterial({
      color: "#ddb654",
      metalness: 0.95,
      roughness: 0.18,
      bumpMap: getFabricBumpTexture("hammered", 2, 2),
      bumpScale: 0.0075,
      envMapIntensity: 1.25,
      side: THREE.DoubleSide,
    });
    const r = (a.isMale ? 0.028 : 0.022) + 0.006;
    const cuff = new THREE.Mesh(
      new THREE.CylinderGeometry(r * 1.04, r, 0.048, 28, 1, true, 0.35, Math.PI * 1.72),
      cuffMat
    );
    const dir = new THREE.Vector3().subVectors(a.leftWrist, a.leftElbow).normalize();
    cuff.position.copy(a.leftWrist).addScaledVector(dir, -0.022);
    cuff.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
    cuff.castShadow = true;
    group.add(cuff);
    return group;
  }

  if (kind === "ring") {
    const ringGroup = new THREE.Group();
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.012, 0.003, 10, 20), goldMat);
    band.rotation.x = Math.PI / 2;
    ringGroup.add(band);

    for (let p = 0; p < 5; p++) {
      const ang = (p / 5) * Math.PI * 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.0046, 10, 8), goldMat);
      petal.position.set(Math.cos(ang) * 0.006, Math.sin(ang) * 0.006, 0.013);
      ringGroup.add(petal);
    }
    ringGroup.position.set(a.leftHand.x - 0.003, a.leftHand.y - 0.006, a.leftHand.z + 0.013);
    group.add(ringGroup);
    return group;
  }

  if (kind === "brooch") {
    const brooch = new THREE.Group();
    const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.0032, 0.020, 6, 10), goldMat);
    brooch.add(body);

    const wingSpecs = [
      [-0.015, 0.008, 0.014, 0.011, 0.35],
      [0.015, 0.008, 0.014, 0.011, -0.35],
      [-0.012, -0.009, 0.011, 0.009, -0.35],
      [0.012, -0.009, 0.011, 0.009, 0.35],
    ];
    wingSpecs.forEach(([wx, wy, rx, ry, rz]) => {
      const rim = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), goldMat);
      rim.scale.set(rx * 1.12, ry * 1.12, 0.0028);
      rim.position.set(wx, wy, 0);
      rim.rotation.z = rz;
      brooch.add(rim);

      const enamel = new THREE.Mesh(new THREE.SphereGeometry(1, 14, 10), accentMat);
      enamel.scale.set(rx * 0.82, ry * 0.82, 0.0035);
      enamel.position.set(wx, wy, 0.0012);
      enamel.rotation.z = rz;
      brooch.add(enamel);
    });

    const broochZ = hasRelaxedTop ? 0.140 : hasTop ? 0.130 : 0.114;
    brooch.position.set(tx - 0.062, 1.280, broochZ);
    brooch.rotation.set(-0.14, -0.26, 0.16);
    group.add(brooch);
    return group;
  }

  // Necklaces contoured over couture collar
  const zBoost = hasRelaxedTop ? 0.024 : hasTop ? 0.012 : 0.0;
  const frontZ = a.chestZ * 1.14 + 0.020 + zBoost;
  const sideZ = 0.080 + zBoost * 0.85;
  const neckCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(tx - 0.062, 1.430, -0.010),
    new THREE.Vector3(tx - 0.062, 1.385, sideZ),
    new THREE.Vector3(tx, 1.330, frontZ),
    new THREE.Vector3(tx + 0.062, 1.385, sideZ),
    new THREE.Vector3(tx + 0.062, 1.430, -0.010),
  ]);
  const chain = new THREE.Mesh(new THREE.TubeGeometry(neckCurve, 32, 0.0032, 10, false), goldMat);
  group.add(chain);

  if (id === "parang-floral-necklace") {
    [0.24, 0.37, 0.5, 0.63, 0.76].forEach((t, idx) => {
      const pt = neckCurve.getPoint(t);
      const med = new THREE.Group();
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.0045, 18), goldMat);
      base.rotation.x = Math.PI / 2;
      med.add(base);
      const gem = new THREE.Mesh(
        new THREE.SphereGeometry(0.008, 12, 10),
        idx % 2 === 0 ? accentMat : goldMat
      );
      gem.scale.set(1, 1, 0.5);
      gem.position.z = 0.0035;
      med.add(gem);
      med.position.copy(pt).add(new THREE.Vector3(0, -0.007, 0.011));
      group.add(med);
    });
  } else if (id === "orchid-necklace") {
    const orchid = new THREE.Group();
    for (let p = 0; p < 5; p++) {
      const ang = (p / 5) * Math.PI * 2 - Math.PI / 2;
      const petal = new THREE.Mesh(new THREE.SphereGeometry(0.010, 12, 10), accentMat);
      petal.scale.set(0.75, 1.32, 0.35);
      petal.position.set(Math.cos(ang) * 0.012, Math.sin(ang) * 0.012, 0);
      petal.rotation.z = ang - Math.PI / 2;
      orchid.add(petal);
    }
    const center = new THREE.Mesh(new THREE.SphereGeometry(0.0058, 12, 10), goldMat);
    center.position.z = 0.0035;
    orchid.add(center);
    orchid.position.set(tx, 1.304, frontZ + 0.011);
    group.add(orchid);
  } else {
    const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.0145, 16, 12), goldMat);
    leaf.scale.set(0.62, 1.48, 0.25);
    leaf.position.set(tx, 1.302, frontZ + 0.009);
    group.add(leaf);
  }

  return group;
}

/* ---------- Option B: Muted, Sophisticated Singapore Shophouse CNY Living Room ---------- */

function buildShophouseCnyLivingRoom() {
  const room = new THREE.Group();

  // 1. Pale Warm-Oak Plank Floor + Soft Neutral Woven Rug
  const floorMat = new THREE.MeshStandardMaterial({
    map: getWarmOakFloorTexture(),
    roughness: 0.68,
    metalness: 0.02,
    envMapIntensity: 0.24,
  });
  const floor = new THREE.Mesh(new THREE.CircleGeometry(11.5, 64), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.065;
  floor.receiveShadow = true;
  room.add(floor);

  const rugMat = new THREE.MeshStandardMaterial({
    color: "#e6dfd7",
    roughness: 0.94,
    bumpMap: getFabricBumpTexture("linen", 14, 10),
    bumpScale: 0.0024,
  });
  // Woven rug naturally connects the mannequin to the cozy shophouse sofa behind her
  const rug = new THREE.Mesh(new THREE.BoxGeometry(2.65, 0.010, 2.05), rugMat);
  rug.position.set(0, -0.060, -0.44);
  rug.receiveShadow = true;
  room.add(rug);

  // Subtle woven rug border trim in muted warm clay-taupe
  const rugTrimMat = new THREE.MeshStandardMaterial({ color: "#cbbcb6", roughness: 0.92 });
  const rugTrim = new THREE.Mesh(new THREE.BoxGeometry(2.50, 0.011, 1.90), rugTrimMat);
  rugTrim.position.set(0, -0.0602, -0.44);
  rugTrim.receiveShadow = true;
  room.add(rugTrim);

  const rugInner = new THREE.Mesh(new THREE.BoxGeometry(2.38, 0.0115, 1.78), rugMat);
  rugInner.position.set(0, -0.0598, -0.44);
  rugInner.receiveShadow = true;
  room.add(rugInner);

  // Rear shophouse living-room backdrop positioned at a cozy, natural distance right behind the mannequin;
  // seamlessly cuts away when orbiting 180° behind so 360° views never intersect the wall or sofa!
  const backdrop = new THREE.Group();
  backdrop.position.set(0, 0, -0.36);
  room.add(backdrop);
  room.userData.backdrop = backdrop;

  // 2. Soft Dusty Blush-Rose Shophouse Limewash Plaster Wall (calm, flattering on ALL 7 skin tones!)
  const wallMat = new THREE.MeshStandardMaterial({
    map: getShophouseWallTexture(),
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.16,
  });
  const backWall = new THREE.Mesh(new THREE.PlaneGeometry(16.0, 5.4), wallMat);
  backWall.position.set(0, 2.4, -1.56);
  backWall.receiveShadow = true;
  backdrop.add(backWall);

  // Subtle Peranakan / Tiong Bahru architectural plaster wall moldings & warm ivory baseboard
  const trimWhiteMat = new THREE.MeshStandardMaterial({ color: "#f3eee8", roughness: 0.72 });
  const moldingMat = new THREE.MeshStandardMaterial({ color: "#e1cfd4", roughness: 0.82 });

  const baseboard = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.14, 0.03), trimWhiteMat);
  baseboard.position.set(0, 0.005, -1.545);
  baseboard.receiveShadow = true;
  backdrop.add(baseboard);

  const chairRail = new THREE.Mesh(new THREE.BoxGeometry(16.0, 0.028, 0.025), moldingMat);
  chairRail.position.set(0, 0.96, -1.548);
  backdrop.add(chairRail);

  // Crisp decorative upper plaster panel frames across the wide shophouse wall
  [-2.24, -1.16, 0, 1.16, 2.24].forEach((px) => {
    const w = px === 0 ? 1.24 : 0.86;
    const h = 1.08;
    const cy = 1.58;
    [
      [px, cy + h / 2, w, 0.018],
      [px, cy - h / 2, w, 0.018],
      [px - w / 2, cy, 0.018, h],
      [px + w / 2, cy, 0.018, h],
    ].forEach(([mx, my, mw, mh]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(mw, mh, 0.016), moldingMat);
      m.position.set(mx, my, -1.55);
      backdrop.add(m);
    });
  });

  // 3. Warm Singapore Shophouse Timber Louvered Shutters (far left & right architectural accents)
  const teakMat = new THREE.MeshStandardMaterial({ color: "#9c7c60", roughness: 0.66, metalness: 0.02 });
  const teakDarkMat = new THREE.MeshStandardMaterial({ color: "#7f6249", roughness: 0.70 });

  for (const side of [-1, 1]) {
    const shutter = new THREE.Group();
    shutter.position.set(side * 1.66, 1.30, -1.48);

    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.045), teakMat);
    frameTop.position.y = 1.05;
    shutter.add(frameTop);

    const frameBot = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.04, 0.045), teakMat);
    frameBot.position.y = -1.05;
    shutter.add(frameBot);

    for (const sx of [-0.21, 0.21]) {
      const stile = new THREE.Mesh(new THREE.BoxGeometry(0.04, 2.14, 0.045), teakMat);
      stile.position.x = sx;
      shutter.add(stile);
    }
    for (let l = 0; l < 18; l++) {
      const louver = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.014, 0.034), teakDarkMat);
      louver.position.y = -0.94 + l * 0.11;
      louver.rotation.x = 0.36;
      shutter.add(louver);
    }
    backdrop.add(shutter);
  }

  // 4. Calm Contemporary Muted Oatmeal-Linen Sofa (grounded well behind the mannequin's 360° orbit)
  const sofaGroup = new THREE.Group();
  sofaGroup.position.set(0.08, -0.065, -1.14);

  const sofaLinenMat = new THREE.MeshStandardMaterial({
    color: "#ddd7cf",
    roughness: 0.88,
    bumpMap: getFabricBumpTexture("linen", 10, 10),
    bumpScale: 0.0022,
  });

  // Slim warm-oak sofa legs
  [
    [-0.78, 0.075, 0.24],
    [0.78, 0.075, 0.24],
    [-0.78, 0.075, -0.24],
    [0.78, 0.075, -0.24],
  ].forEach(([lx, ly, lz]) => {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.013, 0.15, 12), teakDarkMat);
    leg.position.set(lx, ly, lz);
    sofaGroup.add(leg);
  });

  // Clean sofa base deck
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.15, 0.64), sofaLinenMat);
  base.position.set(0, 0.21, 0);
  base.castShadow = true;
  base.receiveShadow = true;
  sofaGroup.add(base);

  // Two plush structured seat cushions
  [-0.38, 0.38].forEach((cx) => {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.74, 0.13, 0.56), sofaLinenMat);
    seat.position.set(cx, 0.34, 0.02);
    seat.castShadow = true;
    seat.receiveShadow = true;
    sofaGroup.add(seat);
  });

  // Clean backrest & slim armrests
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.44, 0.15), sofaLinenMat);
  back.position.set(0, 0.54, -0.24);
  back.castShadow = true;
  back.receiveShadow = true;
  sofaGroup.add(back);

  [-0.81, 0.81].forEach((ax) => {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.34, 0.64), sofaLinenMat);
    arm.position.set(ax, 0.42, 0);
    arm.castShadow = true;
    arm.receiveShadow = true;
    sofaGroup.add(arm);
  });

  // Two restrained, sophisticated CNY throw pillows (muted terracotta-crimson + warm champagne silk)
  const pillowRedMat = new THREE.MeshPhysicalMaterial({
    color: "#aa4648",
    roughness: 0.72,
    sheen: 0.32,
    sheenColor: new THREE.Color("#e4a5a6"),
  });
  const pillowGoldMat = new THREE.MeshPhysicalMaterial({
    color: "#d9c49e",
    roughness: 0.58,
    sheen: 0.45,
    sheenColor: new THREE.Color("#f5ead6"),
  });

  const pilL = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), pillowRedMat);
  pilL.scale.set(1.05, 0.92, 0.46);
  pilL.position.set(-0.56, 0.50, -0.07);
  pilL.rotation.set(-0.18, 0.28, 0.12);
  pilL.castShadow = true;
  sofaGroup.add(pilL);

  const pilR = new THREE.Mesh(new THREE.SphereGeometry(0.15, 18, 14), pillowGoldMat);
  pilR.scale.set(1.0, 0.92, 0.44);
  pilR.position.set(0.56, 0.49, -0.07);
  pilR.rotation.set(-0.18, -0.26, -0.10);
  pilR.castShadow = true;
  sofaGroup.add(pilR);

  backdrop.add(sofaGroup);

  // 5. Left Warm-Oak Side Table + Matte Celadon Ceramic Vase + Delicate Plum Blossom & Pussy Willow Branches
  const tableGroup = new THREE.Group();
  tableGroup.position.set(-0.98, -0.065, -1.04);

  const tableTop = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.20, 0.026, 32), teakMat);
  tableTop.position.y = 0.48;
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  tableGroup.add(tableTop);

  for (let i = 0; i < 3; i++) {
    const ang = (i / 3) * Math.PI * 2 + 0.4;
    const tLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.010, 0.48, 10), teakDarkMat);
    tLeg.position.set(Math.cos(ang) * 0.13, 0.24, Math.sin(ang) * 0.13);
    tLeg.castShadow = true;
    tableGroup.add(tLeg);
  }

  // Refined matte celadon-sage ceramic stoneware vase (soft Singapore Peranakan/modern craft nod)
  const celadonMat = new THREE.MeshPhysicalMaterial({
    color: "#9eb2a9",
    roughness: 0.36,
    metalness: 0.02,
    clearcoat: 0.40,
    clearcoatRoughness: 0.25,
  });
  const vaseProfile = [
    [0.048, 0.0],
    [0.086, 0.08],
    [0.092, 0.18],
    [0.058, 0.27],
    [0.032, 0.32],
    [0.040, 0.35],
  ];
  const vase = new THREE.Mesh(makeOvalLathe(vaseProfile, 34, 1.0), celadonMat);
  vase.position.y = 0.493;
  vase.castShadow = true;
  tableGroup.add(vase);

  // Delicate pussy willow & muted blush-crimson plum blossom branches
  const branchMat = new THREE.MeshStandardMaterial({ color: "#4d362c", roughness: 0.84 });
  const blossomBlushMat = new THREE.MeshStandardMaterial({ color: "#de8a94", roughness: 0.56 });
  const blossomCrimsonMat = new THREE.MeshStandardMaterial({ color: "#b33c42", roughness: 0.52 });
  const willowBudMat = new THREE.MeshStandardMaterial({ color: "#e8dfd2", roughness: 0.72 });

  const branches = [
    [
      new THREE.Vector3(0, 0.80, 0),
      new THREE.Vector3(-0.07, 1.04, 0.02),
      new THREE.Vector3(-0.15, 1.30, 0.04),
    ],
    [
      new THREE.Vector3(0.01, 0.80, 0),
      new THREE.Vector3(0.07, 1.08, -0.02),
      new THREE.Vector3(0.13, 1.36, 0.02),
    ],
    [
      new THREE.Vector3(-0.01, 0.94, 0.01),
      new THREE.Vector3(-0.11, 1.10, -0.03),
      new THREE.Vector3(-0.19, 1.19, -0.04),
    ],
  ];
  branches.forEach((pts, bIdx) => {
    const curve = new THREE.CatmullRomCurve3(pts);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 16, 0.0042, 8, false), branchMat);
    stem.castShadow = true;
    tableGroup.add(stem);

    [0.46, 0.64, 0.80, 0.94].forEach((t, idx) => {
      const p = curve.getPoint(t);
      const bMat = (bIdx + idx) % 3 === 0 ? blossomBlushMat : (bIdx + idx) % 3 === 1 ? blossomCrimsonMat : willowBudMat;
      const bud = new THREE.Mesh(new THREE.SphereGeometry(0.012, 10, 8), bMat);
      bud.scale.set(1.12, 0.86, 1.12);
      bud.position.copy(p).add(new THREE.Vector3(((idx % 2) - 0.5) * 0.020, 0.006, 0.008));
      tableGroup.add(bud);
    });
  });

  backdrop.add(tableGroup);

  // 6. One Understated Framed Modern CNY Calligraphy Art Piece above the Sofa
  const artGroup = new THREE.Group();
  artGroup.position.set(0.08, 1.58, -1.525);

  const artFrame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.56, 0.024), teakMat);
  artFrame.castShadow = true;
  artGroup.add(artFrame);

  const artCanvas = new THREE.Mesh(
    new THREE.PlaneGeometry(0.41, 0.51),
    new THREE.MeshStandardMaterial({
      map: getShophouseCalligraphyTexture(),
      roughness: 0.78,
    })
  );
  artCanvas.position.z = 0.013;
  artGroup.add(artCanvas);
  backdrop.add(artGroup);

  // 7. Single Soft Atmospheric Muted-Terracotta Silk Lantern (upper right corner — gentle festive warmth!)
  const lanternGroup = new THREE.Group();
  lanternGroup.position.set(0.94, 1.86, -1.18);

  const champagneMat = new THREE.MeshStandardMaterial({
    color: "#cbb07a",
    metalness: 0.78,
    roughness: 0.30,
  });
  const softLanternMat = new THREE.MeshPhysicalMaterial({
    color: "#bc4b4c",
    emissive: "#5c1b1c",
    emissiveIntensity: 0.18,
    roughness: 0.56,
    sheen: 0.45,
    sheenColor: new THREE.Color("#f0b5a8"),
  });

  const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.002, 0.002, 0.85, 8), champagneMat);
  cord.position.y = 0.51;
  lanternGroup.add(cord);

  const lBody = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 18), softLanternMat);
  lBody.scale.set(0.072, 0.095, 0.072);
  lanternGroup.add(lBody);

  const lTop = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.014, 20), champagneMat);
  lTop.position.y = 0.090;
  lanternGroup.add(lTop);

  const lBot = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.030, 0.014, 20), champagneMat);
  lBot.position.y = -0.090;
  lanternGroup.add(lBot);

  const lTassel = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.008, 0.085, 10), champagneMat);
  lTassel.position.y = -0.140;
  lanternGroup.add(lTassel);

  backdrop.add(lanternGroup);

  // Lift room floor so the woven rug sits directly under the mannequin's shoes (no floating platform!)
  room.position.y = 0.064;
  return room;
}

/* ---------- Main 3D Stage Controller (Single Shared WebGL Context) ---------- */

export class Avatar3DStage {
  constructor() {
    this.hostEl = document.createElement("div");
    this.hostEl.className = "stage-3d-host";

    this.canvas = document.createElement("canvas");
    this.canvas.className = "avatar-3d-canvas";
    this.canvas.setAttribute("aria-label", "Interactive 3D Design Orchard atelier mannequin — drag to inspect 360 degrees");
    this.hostEl.appendChild(this.canvas);

    this.controlsEl = document.createElement("div");
    this.controlsEl.className = "stage-3d-controls";
    this.controlsEl.innerHTML = `
      <button type="button" class="stage-ctrl-btn" data-action="zoom" aria-label="Toggle detail close-up" title="Detail zoom">⊕</button>
      <button type="button" class="stage-ctrl-btn active" data-action="spin" aria-label="Toggle gallery turntable" title="Turntable">↻</button>
      <button type="button" class="stage-ctrl-btn" data-action="reset" aria-label="Reset front silhouette" title="Reset view">↺</button>
    `;
    this.hostEl.appendChild(this.controlsEl);

    // Unobtrusive editorial pose presets (Standing / Walking / Angle)
    this.poseBarEl = document.createElement("div");
    this.poseBarEl.className = "stage-pose-bar";
    this.poseBarEl.setAttribute("role", "group");
    this.poseBarEl.setAttribute("aria-label", "Silhouette pose presets");
    this.poseBarEl.innerHTML = `
      <button type="button" class="stage-pose-btn active" data-pose="standing" aria-pressed="true">Standing</button>
      <button type="button" class="stage-pose-btn" data-pose="walking" aria-pressed="false">Walking</button>
      <button type="button" class="stage-pose-btn" data-pose="angle" aria-pressed="false">Angle</button>
    `;
    this.hostEl.appendChild(this.poseBarEl);

    this.hintEl = document.createElement("div");
    this.hintEl.className = "stage-3d-hint";
    this.hintEl.textContent = "Inspect Silhouette";
    this.hostEl.appendChild(this.hintEl);

    this.reducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const urlParams = typeof window !== "undefined" ? new URLSearchParams(window.location.search) : null;
    this.autoRotate = !this.reducedMotion && !(urlParams && urlParams.has("static"));
    this.currentPose = (urlParams && urlParams.get("pose")) || "standing";
    if (!["standing", "walking", "angle"].includes(this.currentPose)) {
      this.currentPose = "standing";
    }
    this.lastState = null;
    this.isZoomed = false;

    this.defaultCamPos = new THREE.Vector3(0.14, 0.94, 3.45);
    this.defaultLookAt = new THREE.Vector3(0, 0.84, 0);
    this.angleCamPos = new THREE.Vector3(1.42, 0.96, 3.12);
    this.targetCamPos =
      this.currentPose === "angle" ? this.angleCamPos.clone() : this.defaultCamPos.clone();
    this.targetLookAt = this.defaultLookAt.clone();
    this.isCameraLerping = false;

    this.initScene();
    this.bindUI();
    this.syncPoseButtons();
    this.startLoop();
  }

  initScene() {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping =
      typeof THREE.NeutralToneMapping !== "undefined"
        ? THREE.NeutralToneMapping
        : THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    // Soft dusty blush-ivory shophouse atmosphere (warm, muted, flattering on every skin tone)
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color("#ece0e3");
    this.scene.fog = new THREE.Fog("#ece0e3", 9.8, 21.0);

    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
    this.scene.environment = this.envRT.texture;
    this.scene.environmentIntensity = 0.48;
    pmrem.dispose();

    this.camera = new THREE.PerspectiveCamera(34, 320 / 420, 0.1, 30);
    this.camera.position.copy(this.targetCamPos);

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enablePan = false;
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.minDistance = 1.40;
    this.controls.maxDistance = 3.60;
    this.controls.minPolarAngle = Math.PI * 0.24;
    this.controls.maxPolarAngle = Math.PI * 0.54;
    this.controls.target.copy(this.targetLookAt);
    this.controls.autoRotate = this.autoRotate;
    this.controls.autoRotateSpeed = 0.72;

    this.controls.addEventListener("start", () => {
      this.isCameraLerping = false;
      this.hintEl.classList.add("is-hidden");
    });

    // Soft Natural Afternoon Shophouse Daylight (accurate across all 7 skin tones & fabrics)
    const hemi = new THREE.HemisphereLight("#fffcf9", "#dfd5d2", 0.76);
    this.scene.add(hemi);

    const keyLight = new THREE.DirectionalLight("#fff7ec", 1.42);
    keyLight.position.set(2.2, 3.6, 2.6);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.set(2048, 2048);
    keyLight.shadow.camera.near = 0.5;
    keyLight.shadow.camera.far = 10;
    keyLight.shadow.camera.left = -2.2;
    keyLight.shadow.camera.right = 2.2;
    keyLight.shadow.camera.top = 2.8;
    keyLight.shadow.camera.bottom = -0.6;
    keyLight.shadow.bias = -0.0004;
    this.scene.add(keyLight);

    const fillLight = new THREE.DirectionalLight("#eef3fa", 0.56);
    fillLight.position.set(-2.4, 1.9, 1.8);
    this.scene.add(fillLight);

    const rimLight = new THREE.DirectionalLight("#fffaf5", 0.72);
    rimLight.position.set(-0.5, 2.5, -2.5);
    this.scene.add(rimLight);

    // Grounded natural soft contact shadow directly on the woven living room rug (NO circular platform!)
    const floorShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(0.68, 0.68),
      new THREE.MeshBasicMaterial({
        map: getSoftShadowTexture(),
        transparent: true,
        opacity: 0.46,
        depthWrite: false,
      })
    );
    floorShadow.rotation.x = -Math.PI / 2;
    floorShadow.position.y = 0.0105;
    this.scene.add(floorShadow);

    // Option B: Muted, Sophisticated Singapore Shophouse CNY Living Room
    const shophouseRoom = buildShophouseCnyLivingRoom();
    this.backdropGroup = shophouseRoom.userData.backdrop || null;
    this.scene.add(shophouseRoom);

    this.avatarGroup = new THREE.Group();
    this.scene.add(this.avatarGroup);

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(this.hostEl);
  }

  syncPoseButtons() {
    this.poseBarEl.querySelectorAll(".stage-pose-btn").forEach((btn) => {
      const on = btn.dataset.pose === this.currentPose;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
  }

  setPose(pose) {
    if (!["standing", "walking", "angle"].includes(pose)) return;
    const prevPose = this.currentPose;
    this.currentPose = pose;
    this.syncPoseButtons();

    this.isZoomed = false;
    const zoomBtn = this.controlsEl.querySelector('[data-action="zoom"]');
    if (zoomBtn) {
      zoomBtn.classList.remove("active");
      zoomBtn.textContent = "⊕";
    }

    if (pose === "angle") {
      this.autoRotate = false;
      this.controls.autoRotate = false;
      const spinBtn = this.controlsEl.querySelector('[data-action="spin"]');
      if (spinBtn) spinBtn.classList.remove("active");
      this.targetCamPos.copy(this.angleCamPos);
      this.targetLookAt.copy(this.defaultLookAt);
      this.isCameraLerping = true;
    } else {
      this.targetCamPos.copy(this.defaultCamPos);
      this.targetLookAt.copy(this.defaultLookAt);
      this.isCameraLerping = true;
    }

    if (this.lastState && prevPose !== pose) {
      this.updateAvatar(this.lastState);
    }
  }

  bindUI() {
    const spinBtn = this.controlsEl.querySelector('[data-action="spin"]');
    const zoomBtn = this.controlsEl.querySelector('[data-action="zoom"]');
    const resetBtn = this.controlsEl.querySelector('[data-action="reset"]');

    if (!this.autoRotate) spinBtn.classList.remove("active");

    spinBtn.addEventListener("click", () => {
      this.autoRotate = !this.autoRotate;
      this.controls.autoRotate = this.autoRotate;
      spinBtn.classList.toggle("active", this.autoRotate);
    });

    zoomBtn.addEventListener("click", () => {
      this.isZoomed = !this.isZoomed;
      zoomBtn.classList.toggle("active", this.isZoomed);
      zoomBtn.textContent = this.isZoomed ? "⊖" : "⊕";
      if (this.isZoomed) {
        this.targetCamPos.set(0.08, 1.32, 1.62);
        this.targetLookAt.set(0, 1.24, 0);
      } else {
        this.targetCamPos.copy(this.currentPose === "angle" ? this.angleCamPos : this.defaultCamPos);
        this.targetLookAt.copy(this.defaultLookAt);
      }
      this.isCameraLerping = true;
    });

    resetBtn.addEventListener("click", () => {
      this.isZoomed = false;
      zoomBtn.classList.remove("active");
      zoomBtn.textContent = "⊕";
      this.currentPose = "standing";
      this.syncPoseButtons();
      this.targetCamPos.copy(this.defaultCamPos);
      this.targetLookAt.copy(this.defaultLookAt);
      this.isCameraLerping = true;
      if (this.lastState) this.updateAvatar(this.lastState);
    });

    this.poseBarEl.addEventListener("click", (e) => {
      const btn = e.target.closest(".stage-pose-btn");
      if (!btn) return;
      this.hintEl.classList.add("is-hidden");
      this.setPose(btn.dataset.pose);
    });
  }

  mountTo(containerEl) {
    if (!containerEl || this.hostEl.parentElement === containerEl) return;
    containerEl.appendChild(this.hostEl);
    this.resize();
  }

  resize() {
    const w = this.hostEl.clientWidth || 300;
    const h = this.hostEl.clientHeight || 380;
    if (w < 10 || h < 10) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  updateAvatar(state) {
    this.lastState = state;
    while (this.avatarGroup.children.length > 0) {
      const child = this.avatarGroup.children[0];
      this.avatarGroup.remove(child);
      disposeObject3D(child);
    }

    const sel = state.selections || {};
    const sex = state.sex || "female";
    const skinTone = state.skinTone || "#e1ae82";
    const hairStyle = state.hairStyle || "none";
    const hairColor = state.hairColor || "#2d221b";
    const pose = this.currentPose === "walking" ? "walking" : "standing";
    const hasDress = Boolean(sel.top && /dress|bodice|tiered/.test((sel.top.silhouette || "").toLowerCase()));
    const hasSkirt = Boolean(sel.extra && sel.extra.kind === "skirt");
    const hasRelaxedTop = Boolean(
      sel.top &&
        (sel.top.id === "albie-oversize-shirt" ||
          sel.top.id === "graye-asymmetrical-wrap-shirt" ||
          sel.top.id === "graye-kimono-bomber-jacket" ||
          sel.top.id === "graye-collarless-utility-shirt" ||
          sel.top.id === "graye-drawstring-shirt-blush")
    );

    // 1. Crisp, Glass-Smooth Seamless Sculpted Mannequin (zero undergarments, zero voxel lumps!)
    this.avatarGroup.add(buildSeamlessMannequin(sex, skinTone, pose));

    // 1b. Optional Natural Hair (wraps cranium softly; "none" keeps pure sculpted mannequin)
    if (hairStyle && hairStyle !== "none") {
      this.avatarGroup.add(buildHair(sex, hairStyle, hairColor, pose));
    }

    // 2. Menswear GRAYE Bottoms (selectable real DORS trousers — zero forced undergarments!)
    if (sex === "male" && sel.bottom) {
      this.avatarGroup.add(buildMensBottom(sel.bottom, pose));
    }

    // 3. Extra (Photo Phactory luminous silk/satin skirt or travel pouch)
    if (sel.extra) {
      this.avatarGroup.add(buildExtra(sel.extra, sex, pose));
    }

    // 4. Top / Dress (SABRINAGOH or GRAYE)
    if (sel.top) {
      this.avatarGroup.add(buildTopOrDress(sel.top, sex, hasSkirt, pose));
    }

    // 5. TOW TOW Designer Leather Bag
    if (sel.bag) {
      this.avatarGroup.add(buildBag(sel.bag, sex, pose));
    }

    // 6. EMBRACE 18k Gold Jewellery
    const jewels = Array.isArray(sel.jewellery)
      ? sel.jewellery
      : sel.jewellery
      ? [sel.jewellery]
      : [];
    jewels.forEach((j) => {
      this.avatarGroup.add(
        buildJewelleryPiece(j, sex, { hasRelaxedTop, hasTop: Boolean(sel.top), pose })
      );
    });

    this.avatarGroup.rotation.y = pose === "walking" ? -0.14 : -0.05;
    if (this.backdropGroup) {
      this.backdropGroup.visible = this.camera.position.z > -0.95;
    }
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * Generate a Vogue / SSENSE editorial tear-sheet PNG (900x1200) listing featured
   * Singaporean designers, fabric compositions, prices, and a monochrome barcode edition stamp.
   */
  captureSnapshotDataUrl(stateOverride = null) {
    const st = stateOverride || this.lastState || {};
    const prevPos = this.camera.position.clone();
    const prevTarget = this.controls.target.clone();
    const prevAuto = this.controls.autoRotate;
    const prevW = this.hostEl.clientWidth || 320;
    const prevH = this.hostEl.clientHeight || 400;

    // Render crisp 3D portrait for the tear-sheet hero frame.
    // Force pixelRatio 1 + explicit 2x supersample so the source rect maps exactly onto the
    // drawing buffer (previously devicePixelRatio=2 cropped the image to the top-left quarter).
    const imgX = 40;
    const imgY = 92;
    const imgW = 900 - 80;
    const imgH = 738;
    const ss = 2;
    const renderW = imgW * ss;
    const renderH = imgH * ss;
    const prevPixelRatio = this.renderer.getPixelRatio();
    const prevGroupRotY = this.avatarGroup ? this.avatarGroup.rotation.y : 0;
    this.controls.autoRotate = false;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(renderW, renderH, false);
    this.camera.aspect = renderW / renderH;
    // Full-length head-to-toe framing with comfortable headroom & floor margin
    this.camera.position.set(0.16, 0.92, 3.62);
    this.camera.lookAt(0, 0.86, 0);
    this.camera.updateProjectionMatrix();
    if (this.avatarGroup) this.avatarGroup.rotation.y = -0.05;
    if (this.backdropGroup) this.backdropGroup.visible = true;
    this.renderer.render(this.scene, this.camera);

    const outW = 900;
    const outH = 1200;
    const exportCanvas = document.createElement("canvas");
    exportCanvas.width = outW;
    exportCanvas.height = outH;
    const ctx = exportCanvas.getContext("2d");

    // Crisp warm archival stock with refined muted crimson hairline accent
    ctx.fillStyle = "#fdfbfa";
    ctx.fillRect(0, 0, outW, outH);

    ctx.fillStyle = "#a9383c";
    ctx.fillRect(24, 24, outW - 48, 3);

    // Crisp editorial outer frame
    ctx.strokeStyle = "#231f20";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(24, 24, outW - 48, outH - 48);

    // Top masthead header
    ctx.fillStyle = "#231f20";
    ctx.font = "700 13px 'DIN', 'Roboto Condensed', sans-serif";
    ctx.textAlign = "left";
    ctx.fillText("DESIGN ORCHARD  ·  250 ORCHARD ROAD, SINGAPORE", 44, 60);

    ctx.textAlign = "right";
    ctx.fillStyle = "#cd2028";
    ctx.fillText("PAST FORWARD  —  LUNAR NEW YEAR LOOKBOOK", outW - 44, 60);

    ctx.strokeStyle = "#231f20";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(40, 76);
    ctx.lineTo(outW - 40, 76);
    ctx.stroke();

    // 3D Boutique Portrait Frame (full fit, undistorted)
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(this.canvas, 0, 0, this.canvas.width, this.canvas.height, imgX, imgY, imgW, imgH);
    ctx.strokeStyle = "#e5e2e2";
    ctx.lineWidth = 1;
    ctx.strokeRect(imgX, imgY, imgW, imgH);

    // Spec Sheet Section Divider
    const specTop = imgY + imgH + 26;
    ctx.strokeStyle = "#231f20";
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(40, specTop);
    ctx.lineTo(outW - 40, specTop);
    ctx.stroke();

    // Silhouette Header + Curated Pieces Spec List
    const silLabel = st.sex === "male" ? "MENSWEAR EDIT" : "WOMENSWEAR EDIT";

    ctx.textAlign = "left";
    ctx.fillStyle = "#666666";
    ctx.font = "700 11px 'DIN', 'Barlow', sans-serif";
    ctx.fillText(`LOOKBOOK SPEC SHEET  /  ${silLabel}  ·  PAST FORWARD LNY 2026`, 44, specTop + 26);

    const items = [];
    const sel = st.selections || {};
    Object.values(sel).forEach((v) => {
      if (Array.isArray(v)) items.push(...v);
      else if (v) items.push(v);
    });

    let total = 0;
    let y = specTop + 56;
    const maxRows = 6;
    items.slice(0, maxRows).forEach((it) => {
      total += Number(it.price || 0);
      const brand = (it.brand || "DORS").toUpperCase();
      const mat = it.material ? ` — ${it.material}` : "";
      ctx.fillStyle = "#008570";
      ctx.font = "700 11px 'DIN', 'Barlow', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(brand, 44, y);

      ctx.fillStyle = "#231f20";
      ctx.font = "700 14px 'DIN', 'Roboto Condensed', sans-serif";
      const nameW = ctx.measureText(it.name).width;
      ctx.fillText(`${it.name}`, 186, y);

      if (mat && 186 + nameW < 640) {
        ctx.fillStyle = "#666666";
        ctx.font = "400 12px 'DIN', 'Barlow', sans-serif";
        ctx.fillText(mat, 186 + nameW + 6, y);
      }

      ctx.fillStyle = "#231f20";
      ctx.font = "700 13px 'DIN', 'Roboto Condensed', sans-serif";
      ctx.textAlign = "right";
      ctx.fillText(`SGD $${Number.isInteger(it.price) ? it.price : it.price.toFixed(2)}`, outW - 44, y);

      y += 28;
    });

    if (items.length === 0) {
      ctx.fillStyle = "#666666";
      ctx.font = "400 13px 'DIN', 'Barlow', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText("Select pieces in the Fitting Room to populate your Design Orchard LNY lookbook.", 44, y);
    }

    // Bottom footer rule + Total + Monochrome Editorial Barcode & Edition Stamp
    const footY = outH - 96;
    ctx.strokeStyle = "#d9d4cb";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(40, footY);
    ctx.lineTo(outW - 40, footY);
    ctx.stroke();

    ctx.textAlign = "left";
    ctx.fillStyle = "#231f20";
    ctx.font = "700 11px 'DIN', 'Barlow', sans-serif";
    ctx.fillText("FEATURING SINGAPORE DESIGNERS", 44, footY + 24);
    ctx.fillStyle = "#666666";
    ctx.font = "500 11px 'DIN', 'Barlow', sans-serif";
    ctx.fillText("SABRINAGOH · GRAYE · 3EIGHTH · TOW TOW · EMBRACE JEWELLERY · PHOTO PHACTORY", 44, footY + 42);
    if (total > 0) {
      ctx.fillStyle = "#231f20";
      ctx.font = "700 16px 'DIN', 'Roboto Condensed', sans-serif";
      ctx.fillText(`TOTAL EDIT: SGD $${Number.isInteger(total) ? total : total.toFixed(2)}`, 44, footY + 64);
    }

    // Monochrome Editorial Barcode + Edition Stamp (bottom right)
    const barStartX = outW - 210;
    const barY = footY + 14;
    const barH = 34;
    const pattern = [2, 1, 3, 1, 1, 2, 3, 1, 2, 2, 1, 3, 1, 2, 1, 1, 3, 2, 1, 2, 3, 1, 1, 2, 2, 1, 3, 1, 2];
    let bx = barStartX;
    ctx.fillStyle = "#231f20";
    pattern.forEach((w, idx) => {
      if (idx % 2 === 0) ctx.fillRect(bx, barY, w * 2.2, barH);
      bx += w * 2.5;
    });
    ctx.textAlign = "right";
    ctx.fillStyle = "#231f20";
    ctx.font = "700 10px 'DIN', 'Barlow', sans-serif";
    ctx.fillText("DORS.COM.SG  ·  EDITION PF-2026", outW - 44, footY + 64);

    const dataUrl = exportCanvas.toDataURL("image/png");

    // Restore live viewport camera & size
    this.camera.position.copy(prevPos);
    this.controls.target.copy(prevTarget);
    this.camera.aspect = prevW / prevH;
    this.camera.updateProjectionMatrix();
    this.controls.autoRotate = prevAuto;
    if (this.avatarGroup) this.avatarGroup.rotation.y = prevGroupRotY;
    this.renderer.setPixelRatio(prevPixelRatio);
    this.renderer.setSize(prevW, prevH, false);
    this.renderer.render(this.scene, this.camera);

    return dataUrl;
  }

  startLoop() {
    const clock = new THREE.Clock();
    const tick = () => {
      requestAnimationFrame(tick);
      const t = clock.getElapsedTime();

      if (!this.reducedMotion && this.avatarGroup) {
        if (this.currentPose === "walking") {
          this.avatarGroup.position.y = Math.abs(Math.sin(t * 2.2)) * 0.008;
          this.avatarGroup.rotation.y = -0.14 + Math.sin(t * 2.2) * 0.045;
        } else {
          this.avatarGroup.position.y = 0;
          this.avatarGroup.rotation.y = -0.05;
        }
      }

      if (this.isCameraLerping) {
        this.camera.position.lerp(this.targetCamPos, 0.12);
        this.controls.target.lerp(this.targetLookAt, 0.12);
        if (this.camera.position.distanceTo(this.targetCamPos) < 0.01) {
          this.isCameraLerping = false;
        }
      }

      this.controls.update();
      if (this.backdropGroup) {
        this.backdropGroup.visible = this.camera.position.z > -0.95;
      }
      this.renderer.render(this.scene, this.camera);
    };
    tick();
  }
}
