// Interactive Sims-inspired 3D character for Isaac's listening room.
// Pure browser ES module, zero imports. Three.js is passed in by the caller.
// Room scale: 1 unit = 0.889 m (feet planted cleanly at y = 0, character height ~1.88 units).

export const DEVICE_META = {
  id: 'sim-character',
  title: 'Room Sim',
  brand: 'Studio',
  category: 'character',
  setupGroup: 'Room',
  year: 2026,
  subFormat: 'Interactive Character',
  notes: 'Stylized Sims-inspired character that wanders collision-free around the listening room, grooves to music on the Roland 909 turntables, digs through the Amoeba vinyl crate, and responds to interactive commands.',
  accentColor: '#2ee86c',
};

const MOODS = [
  { id: 'happy', label: 'Happy', color: '#2ee86c', emissive: '#16b34a', bubble: 'Sul sul!' },
  { id: 'vibing', label: 'Vibing', color: '#f6b73c', emissive: '#d68914', bubble: 'Vibing!' },
  { id: 'inspired', label: 'Inspired', color: '#38bdf8', emissive: '#0284c7', bubble: 'Inspired!' },
  { id: 'chill', label: 'Chill', color: '#818cf8', emissive: '#5865e8', bubble: 'Chill mode' },
];

// Connected obstacle-free floor waypoints in listening-room.js coordinates.
// Room bounds: BACK_Z = -0.62 (DJ desk z <= 0.37), ROOM_FRONT_Z = 4.90 (bed x in [-1.21, 0.77], z >= 2.25),
// LEFT_X = -2.35 (office chair z in [2.10, 2.80], HYLLIS z >= 2.75), RIGHT_X = +2.35 (DYVLINGE chairs x >= 1.74).
export const SIM_WAYPOINTS = {
  center: { id: 'center', x: 0.0, z: 1.48, facing: 0.15, label: 'Open Floor' },
  dj: { id: 'dj', x: 0.0, z: 0.80, facing: Math.PI, label: 'Roland 909 Desk' },
  leftMid: { id: 'leftMid', x: -1.32, z: 1.32, facing: 0.75, label: 'Doorway Corridor' },
  crates: { id: 'crates', x: -1.52, z: 0.52, facing: Math.PI, label: 'Amoeba Crate' },
  rightFront: { id: 'rightFront', x: 1.18, z: 0.92, facing: -0.65, label: 'Desk Side' },
  window: { id: 'window', x: 1.52, z: 1.85, facing: Math.PI / 2, label: 'Bay Window' },
  chair: { id: 'chair', x: 1.35, z: 2.72, facing: Math.PI * 0.62, label: 'DYVLINGE Nook' },
};

const WAYPOINT_GRAPH = {
  center: ['dj', 'leftMid', 'rightFront', 'window'],
  dj: ['center', 'leftMid', 'rightFront'],
  leftMid: ['center', 'dj', 'crates'],
  crates: ['leftMid'],
  rightFront: ['center', 'dj', 'window'],
  window: ['center', 'rightFront', 'chair'],
  chair: ['window'],
};

const WANDER_TARGETS = ['center', 'dj', 'crates', 'window', 'chair', 'leftMid', 'rightFront'];

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function damp(current, target, lambda, dt) {
  return lerp(current, target, 1 - Math.exp(-lambda * dt));
}

function dampAngle(current, target, lambda, dt) {
  let diff = ((target - current + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return current + diff * (1 - Math.exp(-lambda * dt));
}

function shortestPath(startId, goalId) {
  if (startId === goalId) return [goalId];
  const queue = [[startId]];
  const seen = new Set([startId]);
  while (queue.length > 0) {
    const path = queue.shift();
    const last = path[path.length - 1];
    const neighbors = WAYPOINT_GRAPH[last] || [];
    for (const next of neighbors) {
      if (seen.has(next)) continue;
      const nextPath = [...path, next];
      if (next === goalId) return nextPath;
      seen.add(next);
      queue.push(nextPath);
    }
  }
  return [goalId];
}

function nearestWaypointId(x, z) {
  let bestId = 'center';
  let bestDist = Infinity;
  for (const id of Object.keys(SIM_WAYPOINTS)) {
    const wp = SIM_WAYPOINTS[id];
    const d = Math.hypot(wp.x - x, wp.z - z);
    if (d < bestDist) {
      bestDist = d;
      bestId = id;
    }
  }
  return bestId;
}

function roundedRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + r);
  ctx.lineTo(x + w, y + h - r);
  ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  ctx.lineTo(x + r, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

function createBubbleSprite(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 192;
  const ctx = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;

  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.name = 'sim-speech-bubble';
  sprite.scale.set(0.76, 0.285, 1);
  sprite.visible = false;
  sprite.renderOrder = 12;

  function draw(text, accentColor = '#2ee86c') {
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Subtle drop shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
    ctx.shadowBlur = 18;
    ctx.shadowOffsetY = 6;

    // Main pill body
    roundedRectPath(ctx, 28, 20, 456, 118, 56);
    ctx.fillStyle = 'rgba(248, 244, 236, 0.96)';
    ctx.fill();
    ctx.restore();

    // Pointer tail at bottom-left
    ctx.beginPath();
    ctx.moveTo(104, 134);
    ctx.lineTo(74, 174);
    ctx.lineTo(146, 134);
    ctx.closePath();
    ctx.fillStyle = 'rgba(248, 244, 236, 0.96)';
    ctx.fill();

    // Crisp rim outline
    roundedRectPath(ctx, 28, 20, 456, 118, 56);
    ctx.strokeStyle = 'rgba(28, 25, 21, 0.16)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Small diamond plumbob badge inside bubble
    ctx.save();
    ctx.translate(78, 79);
    ctx.beginPath();
    ctx.moveTo(0, -18);
    ctx.lineTo(11, 0);
    ctx.lineTo(0, 18);
    ctx.lineTo(-11, 0);
    ctx.closePath();
    ctx.fillStyle = accentColor;
    ctx.fill();
    ctx.strokeStyle = 'rgba(18, 18, 20, 0.25)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();

    // Bubble copy
    ctx.fillStyle = '#1b1815';
    ctx.font = '700 44px "Outfit", "DejaVu Sans", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(text, 108, 81, 352);

    tex.needsUpdate = true;
  }

  return { sprite, mat, draw };
}

function createBoot(THREE, mats, side) {
  const boot = new THREE.Group();
  boot.name = side < 0 ? 'left-boot' : 'right-boot';

  // Thick rubber lug sole planted at y = 0..0.048
  const sole = new THREE.Mesh(new THREE.BoxGeometry(0.118, 0.048, 0.258), mats.bootSole);
  sole.position.set(0, 0.024, 0.036);
  sole.castShadow = true;
  sole.receiveShadow = true;
  boot.add(sole);

  // Subtle rounded toe sole extension
  const soleToe = new THREE.Mesh(new THREE.CylinderGeometry(0.059, 0.060, 0.048, 14), mats.bootSole);
  soleToe.position.set(0, 0.024, 0.145);
  soleToe.castShadow = true;
  boot.add(soleToe);

  // Iconic yellow Dr. Martens welt stitching around sole rim
  const welt = new THREE.Mesh(new THREE.BoxGeometry(0.123, 0.009, 0.262), mats.bootWelt);
  welt.position.set(0, 0.050, 0.036);
  boot.add(welt);
  const weltToe = new THREE.Mesh(new THREE.CylinderGeometry(0.061, 0.061, 0.009, 14), mats.bootWelt);
  weltToe.position.set(0, 0.050, 0.145);
  boot.add(weltToe);

  // Upper vamp and rounded toe cap
  const vamp = new THREE.Mesh(new THREE.BoxGeometry(0.106, 0.078, 0.205), mats.bootLeather);
  vamp.position.set(0, 0.089, 0.028);
  vamp.castShadow = true;
  boot.add(vamp);

  const toeCap = new THREE.Mesh(new THREE.SphereGeometry(0.056, 14, 10), mats.bootLeather);
  toeCap.scale.set(0.95, 0.72, 1.08);
  toeCap.position.set(0, 0.084, 0.132);
  toeCap.castShadow = true;
  boot.add(toeCap);

  // Ankle shaft (8-eye boot silhouette)
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.053, 0.057, 0.175, 14), mats.bootLeather);
  shaft.position.set(0, 0.168, -0.012);
  shaft.castShadow = true;
  boot.add(shaft);

  // Subtle tongue & lace bars on front of shaft
  for (let i = 0; i < 4; i++) {
    const lace = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.008, 0.014), mats.bootSole);
    lace.position.set(0, 0.125 + i * 0.028, 0.043);
    boot.add(lace);
  }

  // Signature black-and-yellow heel pull tab
  const pullTab = new THREE.Mesh(new THREE.BoxGeometry(0.020, 0.042, 0.012), mats.bootSole);
  pullTab.position.set(0, 0.264, -0.064);
  pullTab.rotation.x = -0.22;
  boot.add(pullTab);

  const pullStripe = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.020, 0.014), mats.bootWelt);
  pullStripe.position.set(0, 0.266, -0.065);
  pullStripe.rotation.x = -0.22;
  boot.add(pullStripe);

  return boot;
}

export function createSimCharacter(THREE, options = {}) {
  const root = new THREE.Group();
  root.name = 'sim-character';
  root.userData.role = 'sim-character';

  const startStation = options.startStation && SIM_WAYPOINTS[options.startStation]
    ? options.startStation
    : 'center';
  const startWp = SIM_WAYPOINTS[startStation];

  // Handcrafted matte-warm PBR material palette matching Isaac's room
  const mats = {
    skin: new THREE.MeshStandardMaterial({ color: '#d7a17d', roughness: 0.72, metalness: 0.02 }),
    skinShadow: new THREE.MeshStandardMaterial({ color: '#c48b67', roughness: 0.76, metalness: 0.02 }),
    hair: new THREE.MeshStandardMaterial({ color: '#1b1816', roughness: 0.88, metalness: 0.03 }),
    eye: new THREE.MeshStandardMaterial({ color: '#161412', roughness: 0.25, metalness: 0.05 }),
    eyeSpec: new THREE.MeshBasicMaterial({ color: '#ffffff' }),
    mouth: new THREE.MeshStandardMaterial({ color: '#8f4f3e', roughness: 0.65 }),
    tee: new THREE.MeshStandardMaterial({ color: '#ede6d8', roughness: 0.86, metalness: 0.0 }),
    jacket: new THREE.MeshStandardMaterial({ color: '#2e382d', roughness: 0.82, metalness: 0.03 }),
    jacketTrim: new THREE.MeshStandardMaterial({ color: '#232b22', roughness: 0.85, metalness: 0.04 }),
    accentTag: new THREE.MeshStandardMaterial({ color: '#e25b2a', roughness: 0.55 }),
    pants: new THREE.MeshStandardMaterial({ color: '#22262f', roughness: 0.88, metalness: 0.02 }),
    pantsCuff: new THREE.MeshStandardMaterial({ color: '#1b1f27', roughness: 0.90, metalness: 0.02 }),
    belt: new THREE.MeshStandardMaterial({ color: '#161515', roughness: 0.55, metalness: 0.08 }),
    buckle: new THREE.MeshStandardMaterial({ color: '#c8cdd4', roughness: 0.28, metalness: 0.82 }),
    bootLeather: new THREE.MeshStandardMaterial({ color: '#18191c', roughness: 0.52, metalness: 0.08 }),
    bootSole: new THREE.MeshStandardMaterial({ color: '#111214', roughness: 0.86, metalness: 0.02 }),
    bootWelt: new THREE.MeshStandardMaterial({ color: '#eab824', roughness: 0.55, metalness: 0.04 }),
  };

  // Articulated rig root (moves smoothly with walk bob / dance bounce)
  const rig = new THREE.Group();
  rig.name = 'sim-rig';
  root.add(rig);

  // ---- HIPS / PELVIS (y = 0.90 above floor) ----
  const HIP_Y = 0.90;
  const hips = new THREE.Group();
  hips.name = 'sim-hips';
  hips.position.set(0, HIP_Y, 0);
  rig.add(hips);

  const pelvis = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.21), mats.pants);
  pelvis.position.set(0, -0.01, 0);
  pelvis.castShadow = true;
  pelvis.receiveShadow = true;
  hips.add(pelvis);

  // Belt & brushed-metal buckle
  const belt = new THREE.Mesh(new THREE.BoxGeometry(0.334, 0.042, 0.224), mats.belt);
  belt.position.set(0, 0.052, 0);
  hips.add(belt);
  const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.048, 0.016), mats.buckle);
  buckle.position.set(0, 0.052, 0.114);
  hips.add(buckle);

  // ---- LEGS (with knee pivots for natural stride and groove) ----
  function createLeg(side) {
    const leg = new THREE.Group();
    leg.name = side < 0 ? 'sim-left-leg' : 'sim-right-leg';
    leg.position.set(side * 0.095, -0.03, 0);

    // Thigh (length 0.42)
    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.068, 0.44, 14), mats.pants);
    thigh.position.set(0, -0.21, 0);
    thigh.castShadow = true;
    thigh.receiveShadow = true;
    leg.add(thigh);

    // Knee pivot at y = -0.42 relative to leg hip
    const knee = new THREE.Group();
    knee.name = side < 0 ? 'sim-left-knee' : 'sim-right-knee';
    knee.position.set(0, -0.42, 0);
    leg.add(knee);

    // Lower pant leg (relaxed straight cut ending above boot cuff)
    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.065, 0.29, 14), mats.pants);
    shin.position.set(0, -0.145, 0);
    shin.castShadow = true;
    shin.receiveShadow = true;
    knee.add(shin);

    // Turned pant cuff
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.069, 0.069, 0.036, 14), mats.pantsCuff);
    cuff.position.set(0, -0.278, 0);
    knee.add(cuff);

    // Boot planted so sole bottom touches y = 0 when leg is straight:
    // hip (0.90) + leg (-0.03) + knee (-0.42) = 0.45 -> boot placed at y = -0.45
    const boot = createBoot(THREE, mats, side);
    boot.position.set(0, -0.45, 0);
    knee.add(boot);

    return { leg, knee, boot };
  }

  const leftLegRig = createLeg(-1);
  const rightLegRig = createLeg(1);
  hips.add(leftLegRig.leg);
  hips.add(rightLegRig.leg);

  // ---- TORSO (pivoted at waist y = 0.06 above hips -> world y = 0.96) ----
  const torso = new THREE.Group();
  torso.name = 'sim-torso';
  torso.position.set(0, 0.06, 0);
  hips.add(torso);

  // Cream inner tee core
  const teeCore = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.46, 0.195), mats.tee);
  teeCore.position.set(0, 0.23, 0.006);
  teeCore.castShadow = true;
  teeCore.receiveShadow = true;
  torso.add(teeCore);

  // Crew neck collar rim
  const teeCollar = new THREE.Mesh(new THREE.TorusGeometry(0.078, 0.015, 8, 18), mats.tee);
  teeCollar.rotation.x = Math.PI / 2;
  teeCollar.position.set(0, 0.462, 0.010);
  torso.add(teeCollar);

  // Open olive-charcoal streetwear chore jacket
  const jacketBack = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.47, 0.10), mats.jacket);
  jacketBack.position.set(0, 0.235, -0.068);
  jacketBack.castShadow = true;
  jacketBack.receiveShadow = true;
  torso.add(jacketBack);

  for (const side of [-1, 1]) {
    // Side/front open panels leaving the cream tee visible down the center
    const panel = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.48, 0.155), mats.jacket);
    panel.position.set(side * 0.124, 0.235, 0.036);
    panel.castShadow = true;
    panel.receiveShadow = true;
    torso.add(panel);

    // Subtle chest patch pocket
    const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.078, 0.090, 0.016), mats.jacketTrim);
    pocket.position.set(side * 0.122, 0.305, 0.116);
    torso.add(pocket);

    // Jacket lapel / collar fold
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.095, 0.032), mats.jacketTrim);
    lapel.position.set(side * 0.088, 0.445, 0.090);
    lapel.rotation.z = side * -0.22;
    torso.add(lapel);
  }

  // Back collar band
  const collarBack = new THREE.Mesh(new THREE.CylinderGeometry(0.108, 0.118, 0.062, 16, 1, false, Math.PI * 0.65, Math.PI * 1.7), mats.jacketTrim);
  collarBack.position.set(0, 0.468, -0.012);
  torso.add(collarBack);

  // Tiny orange streetwear woven label on left chest pocket
  const labelTag = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.010, 0.018), mats.accentTag);
  labelTag.position.set(-0.092, 0.336, 0.117);
  torso.add(labelTag);

  // ---- ARMS (pivoted at shoulders with elbow sub-pivots) ----
  function createArm(side) {
    const arm = new THREE.Group();
    arm.name = side < 0 ? 'sim-left-arm' : 'sim-right-arm';
    arm.position.set(side * 0.208, 0.415, 0);

    // Rounded shoulder cap
    const shoulder = new THREE.Mesh(new THREE.SphereGeometry(0.060, 14, 12), mats.jacket);
    shoulder.castShadow = true;
    arm.add(shoulder);

    // Upper sleeve
    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.051, 0.24, 14), mats.jacket);
    upper.position.set(0, -0.12, 0);
    upper.castShadow = true;
    arm.add(upper);

    // Elbow pivot
    const forearm = new THREE.Group();
    forearm.name = side < 0 ? 'sim-left-forearm' : 'sim-right-forearm';
    forearm.position.set(0, -0.24, 0);
    arm.add(forearm);

    const elbowCap = new THREE.Mesh(new THREE.SphereGeometry(0.050, 12, 10), mats.jacket);
    forearm.add(elbowCap);

    // Lower sleeve
    const lower = new THREE.Mesh(new THREE.CylinderGeometry(0.049, 0.042, 0.21, 14), mats.jacket);
    lower.position.set(0, -0.105, 0);
    lower.castShadow = true;
    forearm.add(lower);

    // Jacket wrist cuff
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.044, 0.032, 12), mats.jacketTrim);
    cuff.position.set(0, -0.205, 0);
    forearm.add(cuff);

    // Stylized warm hand with thumb
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.043, 12, 10), mats.skin);
    hand.scale.set(0.86, 1.16, 0.72);
    hand.position.set(0, -0.258, 0.008);
    hand.castShadow = true;
    forearm.add(hand);

    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.022, 6, 8), mats.skin);
    thumb.position.set(-side * 0.030, -0.248, 0.024);
    thumb.rotation.z = side * 0.45;
    forearm.add(thumb);

    return { arm, forearm };
  }

  const leftArmRig = createArm(-1);
  const rightArmRig = createArm(1);
  torso.add(leftArmRig.arm);
  torso.add(rightArmRig.arm);

  // ---- NECK & HEAD (pivoted at y = 0.475 in torso -> world y = 1.435) ----
  const head = new THREE.Group();
  head.name = 'sim-head';
  head.position.set(0, 0.475, 0.006);
  torso.add(head);

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.062, 0.095, 14), mats.skinShadow);
  neck.position.set(0, 0.035, 0);
  neck.castShadow = true;
  head.add(neck);

  // Stylized warm head (rounded friendly proportions, top around world y = 1.85)
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.145, 22, 18), mats.skin);
  skull.scale.set(0.92, 1.08, 0.96);
  skull.position.set(0, 0.215, 0);
  skull.castShadow = true;
  skull.receiveShadow = true;
  head.add(skull);

  // Ears
  for (const side of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 10), mats.skinShadow);
    ear.scale.set(0.55, 1.15, 0.85);
    ear.position.set(side * 0.132, 0.205, -0.006);
    head.add(ear);
  }

  // Subtle sculpted nose
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.020, 10, 8), mats.skinShadow);
  nose.scale.set(0.85, 1.15, 1.15);
  nose.position.set(0, 0.190, 0.138);
  head.add(nose);

  // Expressive eyes with blink scale groups and catchlights
  const eyeGroups = [];
  const browMeshes = [];
  for (const side of [-1, 1]) {
    const eyeGrp = new THREE.Group();
    eyeGrp.position.set(side * 0.048, 0.216, 0.126);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.017, 12, 10), mats.eye);
    pupil.scale.set(0.92, 1.08, 0.58);
    eyeGrp.add(pupil);

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.0055, 8, 8), mats.eyeSpec);
    glint.position.set(0.005, 0.006, 0.009);
    eyeGrp.add(glint);

    head.add(eyeGrp);
    eyeGroups.push(eyeGrp);

    const brow = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.010, 0.012), mats.hair);
    brow.position.set(side * 0.048, 0.248, 0.128);
    brow.rotation.z = side * -0.06;
    head.add(brow);
    browMeshes.push(brow);
  }

  // Warm friendly smile arc
  const smile = new THREE.Mesh(
    new THREE.TorusGeometry(0.032, 0.0065, 8, 16, Math.PI * 0.72),
    mats.mouth,
  );
  smile.position.set(0, 0.162, 0.127);
  smile.rotation.z = Math.PI + Math.PI * 0.14;
  head.add(smile);

  // Dark textured cropped streetwear hair (multi-tuft sculptural cap)
  const hairGroup = new THREE.Group();
  hairGroup.name = 'sim-hair';
  head.add(hairGroup);

  const hairCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.151, 20, 16, 0, Math.PI * 2, 0, Math.PI * 0.42),
    mats.hair,
  );
  hairCap.scale.set(0.95, 1.04, 0.98);
  hairCap.position.set(0, 0.236, -0.018);
  hairCap.rotation.x = -0.26;
  hairCap.castShadow = true;
  hairGroup.add(hairCap);

  // Tapered back & side fades (staying behind the temples so face & brows stay open)
  const hairBack = new THREE.Mesh(new THREE.SphereGeometry(0.144, 16, 14), mats.hair);
  hairBack.scale.set(0.91, 0.88, 0.68);
  hairBack.position.set(0, 0.218, -0.062);
  hairBack.castShadow = true;
  hairGroup.add(hairBack);

  // Textured tousled front/crown locks sitting cleanly above the forehead
  const tufts = [
    [0.0, 0.368, 0.042, 0.058, 0.036, 0.052, 0.10],
    [-0.058, 0.356, 0.048, 0.048, 0.032, 0.046, 0.14],
    [0.058, 0.354, 0.046, 0.048, 0.032, 0.046, 0.14],
    [-0.098, 0.320, 0.022, 0.036, 0.034, 0.044, 0.06],
    [0.098, 0.320, 0.022, 0.036, 0.034, 0.044, 0.06],
    [0.0, 0.365, -0.034, 0.064, 0.038, 0.064, -0.10],
  ];
  for (const [tx, ty, tz, sx, sy, sz, rx] of tufts) {
    const tuft = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), mats.hair);
    tuft.scale.set(sx, sy, sz);
    tuft.position.set(tx, ty, tz);
    tuft.rotation.x = rx;
    tuft.castShadow = true;
    hairGroup.add(tuft);
  }

  // ---- FLOATING SPINNING TRANSLUCENT PLUMBOB ----
  const plumbobGroup = new THREE.Group();
  plumbobGroup.name = 'sim-plumbob';
  plumbobGroup.position.set(0, 2.16, 0);
  root.add(plumbobGroup);

  const plumbobMat = new THREE.MeshStandardMaterial({
    color: MOODS[0].color,
    emissive: MOODS[0].emissive,
    emissiveIntensity: 0.72,
    roughness: 0.16,
    metalness: 0.12,
    transparent: true,
    opacity: 0.86,
  });
  const plumbobGeom = new THREE.OctahedronGeometry(0.105, 0);
  const plumbobOuter = new THREE.Mesh(plumbobGeom, plumbobMat);
  plumbobOuter.scale.set(0.72, 1.42, 0.72);
  plumbobGroup.add(plumbobOuter);

  const plumbobCoreMat = new THREE.MeshBasicMaterial({
    color: '#ffffff',
    transparent: true,
    opacity: 0.42,
  });
  const plumbobCore = new THREE.Mesh(plumbobGeom, plumbobCoreMat);
  plumbobCore.scale.set(0.36, 0.78, 0.36);
  plumbobGroup.add(plumbobCore);

  const plumbobWire = new THREE.LineSegments(
    new THREE.EdgesGeometry(plumbobGeom),
    new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0.45 }),
  );
  plumbobWire.scale.set(0.73, 1.43, 0.73);
  plumbobGroup.add(plumbobWire);

  // ---- 3D SIMLISH SPEECH BUBBLE SPRITE ----
  const bubble = createBubbleSprite(THREE);
  bubble.sprite.position.set(0.56, 2.18, 0);
  root.add(bubble.sprite);

  // ---- INVISIBLE CLICK COLLIDER FOR EASY RAYCAST SELECTION ----
  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.34, 0.34, 2.34, 12),
    new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false }),
  );
  hitMesh.name = 'sim-hit-target';
  hitMesh.position.set(0, 1.17, 0);
  hitMesh.userData.role = 'sim-character';
  hitMesh.userData.simHit = true;
  root.add(hitMesh);

  // Tag every child with role = 'sim-character' for click hit testing
  root.traverse((obj) => {
    obj.userData.role = 'sim-character';
  });

  // ---- CHARACTER STATE & NAVIGATION CONTROLLER ----
  root.position.set(startWp.x, 0, startWp.z);
  root.rotation.y = startWp.facing;

  const state = {
    moodIndex: 0,
    activity: 'wander', // 'wander' | 'wave' | 'dj' | 'crates' | 'dance' | 'chill'
    phase: 'idle', // 'walking' | 'idle' | 'acting'
    currentNode: startStation,
    path: [],
    targetFacing: startWp.facing,
    walkSpeed: 0.72, // room units / sec (~0.64 m/s cozy indoor stroll)
    walkCycle: 0,
    idleTimer: 3.2,
    actionTimer: 0,
    musicPlaying: false,
    hopTimer: 0,
    plumbobBurst: 0,
    blinkTimer: 2.6,
    blinkProgress: 0,
    bubbleText: '',
    bubbleTimer: 0,
    bubbleDuration: 3.5,
    lastCameraPos: null,
  };

  function currentMood() {
    return MOODS[state.moodIndex];
  }

  function showBubble(text, duration = 3.5) {
    state.bubbleText = text;
    state.bubbleTimer = duration;
    state.bubbleDuration = duration;
    bubble.draw(text, currentMood().color);
    bubble.sprite.visible = true;
  }

  function applyMoodVisuals() {
    const mood = currentMood();
    plumbobMat.color.set(mood.color);
    plumbobMat.emissive.set(mood.emissive);
  }

  function walkToStation(stationId) {
    const fromId = nearestWaypointId(root.position.x, root.position.z);
    const pathIds = shortestPath(fromId, stationId);
    // Drop first node if we are already right next to it
    if (pathIds.length > 1) {
      const firstWp = SIM_WAYPOINTS[pathIds[0]];
      if (Math.hypot(firstWp.x - root.position.x, firstWp.z - root.position.z) < 0.22) {
        pathIds.shift();
      }
    }
    state.path = pathIds;
    state.phase = 'walking';
  }

  function pickNextWanderTarget() {
    const choices = WANDER_TARGETS.filter((id) => id !== state.currentNode);
    const nextId = choices[Math.floor(Math.random() * choices.length)] || 'center';
    walkToStation(nextId);
  }

  function cycleMood() {
    state.moodIndex = (state.moodIndex + 1) % MOODS.length;
    applyMoodVisuals();
    state.hopTimer = 0.55;
    state.plumbobBurst = 1.0;
    const mood = currentMood();
    showBubble(mood.bubble, 3.2);
    return getState();
  }

  function triggerAction(actionId, ctx) {
    if (ctx && ctx.cameraPosition) {
      state.lastCameraPos = ctx.cameraPosition;
    }
    state.plumbobBurst = 0.85;

    switch (actionId) {
      case 'wave': {
        state.activity = 'wave';
        state.path = [];
        state.phase = 'acting';
        state.actionTimer = 4.2;
        if (state.lastCameraPos) {
          const dx = state.lastCameraPos.x - root.position.x;
          const dz = state.lastCameraPos.z - root.position.z;
          if (Math.hypot(dx, dz) > 0.05) {
            state.targetFacing = Math.atan2(dx, dz);
          }
        }
        state.moodIndex = 0; // emerald happy pulse
        applyMoodVisuals();
        showBubble('Sul sul!', 3.6);
        break;
      }
      case 'dj': {
        state.activity = 'dj';
        state.actionTimer = 18;
        state.moodIndex = 1; // vibing amber
        applyMoodVisuals();
        walkToStation('dj');
        showBubble('Spinning 909!', 3.6);
        break;
      }
      case 'crates': {
        state.activity = 'crates';
        state.actionTimer = 14;
        state.moodIndex = 2; // inspired cyan
        applyMoodVisuals();
        walkToStation('crates');
        showBubble('Digging...', 3.6);
        break;
      }
      case 'dance': {
        state.activity = 'dance';
        state.actionTimer = 14;
        state.moodIndex = 1; // vibing amber
        applyMoodVisuals();
        const nearest = nearestWaypointId(root.position.x, root.position.z);
        if (nearest === 'dj' || nearest === 'crates') {
          walkToStation('center');
        } else {
          state.path = [];
          state.phase = 'acting';
        }
        showBubble('Grooving!', 3.6);
        break;
      }
      case 'chill': {
        state.activity = 'chill';
        state.actionTimer = 16;
        state.moodIndex = 3; // chill lavender
        applyMoodVisuals();
        const target = state.currentNode === 'chair' ? 'window' : 'chair';
        walkToStation(target);
        showBubble('Sunset...', 3.6);
        break;
      }
      case 'mood': {
        cycleMood();
        break;
      }
      case 'wander':
      default: {
        state.activity = 'wander';
        state.actionTimer = 0;
        pickNextWanderTarget();
        showBubble('Dag dag!', 2.8);
        break;
      }
    }

    return getState();
  }

  function setMusicPlaying(playing) {
    const next = Boolean(playing);
    if (next && !state.musicPlaying && state.phase !== 'walking') {
      state.plumbobBurst = 0.6;
      showBubble('909 live!', 2.8);
    }
    state.musicPlaying = next;
  }

  function getState() {
    const mood = currentMood();
    const wp = SIM_WAYPOINTS[state.currentNode] || SIM_WAYPOINTS.center;
    return {
      activity: state.activity,
      phase: state.phase,
      mood: mood.id,
      moodLabel: mood.label,
      moodColor: mood.color,
      station: state.currentNode,
      stationLabel: wp.label,
      musicPlaying: state.musicPlaying,
      bubbleText: state.bubbleTimer > 0 ? state.bubbleText : '',
    };
  }

  function getHitTargets() {
    return [hitMesh, rig, plumbobGroup];
  }

  // ---- FRAME UPDATE ----
  function update(rawDt, elapsed = 0, ctx = {}) {
    const dt = clamp(Number.isFinite(rawDt) ? rawDt : 0.016, 0.001, 0.08);
    if (ctx && ctx.cameraPosition) {
      state.lastCameraPos = ctx.cameraPosition;
    }
    if (ctx && typeof ctx.musicPlaying === 'boolean') {
      state.musicPlaying = ctx.musicPlaying;
    }

    // 1. Navigation & autonomous state transitions
    let isMoving = false;
    if (state.phase === 'walking' && state.path.length > 0) {
      const nextId = state.path[0];
      const targetWp = SIM_WAYPOINTS[nextId];
      const dx = targetWp.x - root.position.x;
      const dz = targetWp.z - root.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.045) {
        root.position.x = targetWp.x;
        root.position.z = targetWp.z;
        state.currentNode = nextId;
        state.path.shift();

        if (state.path.length === 0) {
          state.targetFacing = targetWp.facing;
          if (state.activity === 'wander') {
            state.phase = 'idle';
            state.idleTimer = 4.5 + Math.random() * 3.5;
          } else {
            state.phase = 'acting';
          }
        }
      } else {
        isMoving = true;
        const step = Math.min(dist, state.walkSpeed * dt);
        root.position.x += (dx / dist) * step;
        root.position.z += (dz / dist) * step;
        state.targetFacing = Math.atan2(dx, dz);
      }
    } else if (state.phase === 'acting') {
      if (state.actionTimer > 0) {
        state.actionTimer -= dt;
        if (state.actionTimer <= 0) {
          state.activity = 'wander';
          state.phase = 'idle';
          state.idleTimer = 3.0 + Math.random() * 2.5;
        }
      }
    } else {
      // Autonomous idle pause before strolling to another spot
      state.idleTimer -= dt;
      if (state.idleTimer <= 0 && state.activity === 'wander') {
        pickNextWanderTarget();
      }
    }

    // Smoothly turn toward target facing
    root.rotation.y = dampAngle(root.rotation.y, state.targetFacing, isMoving ? 8.5 : 5.2, dt);

    // 2. Determine target joint pose for current mode
    const t = elapsed;
    let hipY = HIP_Y;
    let hipRotY = 0;
    let hipRotZ = 0;
    let torsoRotX = 0;
    let torsoRotY = 0;
    let torsoRotZ = 0;
    let headRotX = 0;
    let headRotY = 0;
    let headRotZ = 0;

    let lArmX = 0, lArmZ = 0.08, lForeX = -0.10;
    let rArmX = 0, rArmZ = -0.08, rForeX = -0.10;
    let lLegX = 0, lKneeX = 0;
    let rLegX = 0, rKneeX = 0;

    if (isMoving) {
      state.walkCycle += dt * 7.8;
      const w = state.walkCycle;
      const s = Math.sin(w);
      const c = Math.cos(w);

      // Lively walk stride with knee bend & subtle torso counter-twist
      hipY = HIP_Y + Math.abs(s) * 0.036;
      hipRotZ = s * 0.045;
      torsoRotX = 0.05;
      torsoRotY = -s * 0.10;
      headRotY = s * 0.05;

      lLegX = s * 0.56;
      rLegX = -s * 0.56;
      lKneeX = Math.max(0, -c) * 0.58;
      rKneeX = Math.max(0, c) * 0.58;

      lArmX = -s * 0.44;
      rArmX = s * 0.44;
      lForeX = -0.22 - Math.max(0, s) * 0.25;
      rForeX = -0.22 - Math.max(0, -s) * 0.25;
    } else {
      const effectiveMode =
        state.phase === 'acting'
          ? state.activity
          : state.musicPlaying
            ? 'groove'
            : state.currentNode === 'dj'
              ? 'djIdle'
              : state.currentNode === 'crates'
                ? 'cratesIdle'
                : state.currentNode === 'window' || state.currentNode === 'chair'
                  ? 'chill'
                  : 'idle';

      if (effectiveMode === 'wave') {
        hipY = HIP_Y + Math.sin(t * 5.2) * 0.018;
        torsoRotZ = -0.06;
        headRotZ = 0.10 * Math.sin(t * 3.5);
        headRotX = -0.06;
        rArmX = -2.35;
        rArmZ = 0.55 + Math.sin(t * 11.5) * 0.32;
        rForeX = -0.35 + Math.sin(t * 11.5 + 0.5) * 0.28;
        lArmX = 0.08;
        lArmZ = 0.16;
        lForeX = -0.24;
      } else if (effectiveMode === 'dj' || effectiveMode === 'djIdle') {
        const beat = t * 6.4;
        hipY = HIP_Y - Math.abs(Math.sin(beat)) * 0.025;
        torsoRotX = 0.14;
        torsoRotY = Math.sin(beat * 0.5) * 0.08;
        headRotX = 0.12 + Math.sin(beat * 2) * 0.11;
        headRotZ = Math.sin(beat * 0.5) * 0.08;
        // Left hand cuing platter / headphones, right hand riding crossfader
        lArmX = -0.82 + Math.sin(beat) * 0.14;
        lArmZ = 0.12;
        lForeX = -0.86 + Math.cos(beat) * 0.18;
        rArmX = -0.78 + Math.cos(beat * 0.75) * 0.16;
        rArmZ = -0.14 + Math.sin(beat * 0.75) * 0.10;
        rForeX = -0.92 + Math.sin(beat * 1.5) * 0.14;
        lKneeX = 0.08;
        rKneeX = 0.08;
      } else if (effectiveMode === 'crates' || effectiveMode === 'cratesIdle') {
        const flip = t * 2.8;
        hipY = HIP_Y - 0.04;
        torsoRotX = 0.32;
        headRotX = 0.24;
        headRotY = Math.sin(flip * 0.5) * 0.14;
        lArmX = -0.96 + Math.sin(flip) * 0.08;
        lArmZ = 0.08;
        lForeX = -0.58;
        rArmX = -0.92 + Math.sin(flip * 1.8) * 0.16;
        rArmZ = -0.06;
        rForeX = -0.65 + Math.cos(flip * 1.8) * 0.22;
        lKneeX = 0.16;
        rKneeX = 0.16;
        lLegX = -0.08;
        rLegX = -0.08;
      } else if (effectiveMode === 'dance') {
        const groove = t * 7.6;
        const bounce = Math.abs(Math.sin(groove));
        hipY = HIP_Y - bounce * 0.055 + 0.02;
        hipRotY = Math.sin(groove * 0.5) * 0.22;
        hipRotZ = Math.sin(groove * 0.5) * 0.09;
        torsoRotY = -Math.sin(groove * 0.5) * 0.18;
        torsoRotZ = -Math.sin(groove * 0.5) * 0.08;
        headRotX = Math.sin(groove) * 0.12;
        headRotZ = Math.sin(groove * 0.5) * 0.12;

        lArmX = -0.78 + Math.sin(groove) * 0.48;
        lArmZ = 0.28 + Math.cos(groove * 0.5) * 0.22;
        lForeX = -1.05 + Math.cos(groove) * 0.35;

        rArmX = -0.78 - Math.sin(groove) * 0.48;
        rArmZ = -0.28 - Math.cos(groove * 0.5) * 0.22;
        rForeX = -1.05 - Math.cos(groove) * 0.35;

        lLegX = -bounce * 0.12;
        rLegX = -bounce * 0.12;
        lKneeX = bounce * 0.24;
        rKneeX = bounce * 0.24;
      } else if (effectiveMode === 'groove') {
        // Music-reactive chill head nod & shoulder sway when audio is playing
        const beat = t * 5.6;
        hipY = HIP_Y - Math.abs(Math.sin(beat)) * 0.024;
        torsoRotZ = Math.sin(beat * 0.5) * 0.055;
        headRotX = Math.sin(beat) * 0.10;
        headRotZ = Math.sin(beat * 0.5) * 0.06;
        lArmX = -0.22 + Math.sin(beat) * 0.12;
        lArmZ = 0.12;
        lForeX = -0.45;
        rArmX = -0.22 - Math.sin(beat) * 0.12;
        rArmZ = -0.12;
        rForeX = -0.45;
        lKneeX = Math.abs(Math.sin(beat)) * 0.08;
        rKneeX = Math.abs(Math.sin(beat)) * 0.08;
      } else if (effectiveMode === 'chill') {
        // Relaxed sunset gaze
        hipY = HIP_Y + Math.sin(t * 1.6) * 0.010;
        torsoRotZ = Math.sin(t * 0.7) * 0.035;
        headRotY = Math.sin(t * 0.55) * 0.20;
        headRotX = -0.05 + Math.sin(t * 0.8) * 0.04;
        lArmX = -0.14;
        lArmZ = 0.10;
        lForeX = -0.42;
        rArmX = -0.14;
        rArmZ = -0.10;
        rForeX = -0.42;
      } else {
        // Cozy natural breathing + gentle look-around idle
        hipY = HIP_Y + Math.sin(t * 2.1) * 0.010;
        torsoRotZ = Math.sin(t * 0.9) * 0.020;
        headRotY = Math.sin(t * 0.72) * 0.24;
        headRotX = Math.sin(t * 0.48) * 0.05;
        lArmZ = 0.08 + Math.sin(t * 2.1) * 0.015;
        rArmZ = -0.08 - Math.sin(t * 2.1) * 0.015;
        lForeX = -0.12;
        rForeX = -0.12;
      }
    }

    // Celebratory hop on mood cycle
    if (state.hopTimer > 0) {
      state.hopTimer = Math.max(0, state.hopTimer - dt);
      const p = 1 - state.hopTimer / 0.55;
      hipY += Math.sin(p * Math.PI) * 0.18;
      lArmZ += Math.sin(p * Math.PI) * 0.45;
      rArmZ -= Math.sin(p * Math.PI) * 0.45;
    }

    // 3. Smoothly damp all articulated joints
    const k = 12;
    hips.position.y = damp(hips.position.y, hipY, k, dt);
    hips.rotation.y = damp(hips.rotation.y, hipRotY, k, dt);
    hips.rotation.z = damp(hips.rotation.z, hipRotZ, k, dt);

    torso.rotation.x = damp(torso.rotation.x, torsoRotX, k, dt);
    torso.rotation.y = damp(torso.rotation.y, torsoRotY, k, dt);
    torso.rotation.z = damp(torso.rotation.z, torsoRotZ, k, dt);

    head.rotation.x = damp(head.rotation.x, headRotX, k, dt);
    head.rotation.y = damp(head.rotation.y, headRotY, k, dt);
    head.rotation.z = damp(head.rotation.z, headRotZ, k, dt);

    leftArmRig.arm.rotation.x = damp(leftArmRig.arm.rotation.x, lArmX, k, dt);
    leftArmRig.arm.rotation.z = damp(leftArmRig.arm.rotation.z, lArmZ, k, dt);
    leftArmRig.forearm.rotation.x = damp(leftArmRig.forearm.rotation.x, lForeX, k, dt);

    rightArmRig.arm.rotation.x = damp(rightArmRig.arm.rotation.x, rArmX, k, dt);
    rightArmRig.arm.rotation.z = damp(rightArmRig.arm.rotation.z, rArmZ, k, dt);
    rightArmRig.forearm.rotation.x = damp(rightArmRig.forearm.rotation.x, rForeX, k, dt);

    leftLegRig.leg.rotation.x = damp(leftLegRig.leg.rotation.x, lLegX, k, dt);
    leftLegRig.knee.rotation.x = damp(leftLegRig.knee.rotation.x, lKneeX, k, dt);

    rightLegRig.leg.rotation.x = damp(rightLegRig.leg.rotation.x, rLegX, k, dt);
    rightLegRig.knee.rotation.x = damp(rightLegRig.knee.rotation.x, rKneeX, k, dt);

    // 4. Natural periodic eye blinking
    state.blinkTimer -= dt;
    if (state.blinkTimer <= 0) {
      state.blinkProgress = 1.0;
      state.blinkTimer = 2.8 + Math.random() * 3.4;
    }
    let eyeScaleY = 1.0;
    if (state.blinkProgress > 0) {
      state.blinkProgress = Math.max(0, state.blinkProgress - dt * 7.5);
      eyeScaleY = 1.0 - Math.sin(state.blinkProgress * Math.PI) * 0.92;
    }
    for (const grp of eyeGroups) {
      grp.scale.y = eyeScaleY;
    }

    // 5. Spinning glowing translucent Plumbob
    state.plumbobBurst = Math.max(0, state.plumbobBurst - dt * 1.4);
    const spinSpeed = 1.35 + state.plumbobBurst * 5.5;
    plumbobGroup.rotation.y += dt * spinSpeed;
    plumbobGroup.position.y = 2.15 + Math.sin(t * 2.8) * 0.045 + (hips.position.y - HIP_Y) * 0.5;
    const pScale = 1.0 + state.plumbobBurst * 0.24;
    plumbobGroup.scale.setScalar(pScale);
    plumbobMat.emissiveIntensity = 0.68 + Math.sin(t * 3.4) * 0.14 + state.plumbobBurst * 0.55;

    // 6. Floating speech bubble bouncy pop-in & gentle fade-out
    if (state.bubbleTimer > 0) {
      state.bubbleTimer = Math.max(0, state.bubbleTimer - dt);
      const age = state.bubbleDuration - state.bubbleTimer;
      let scale = 1;
      let alpha = 1;
      if (age < 0.24) {
        const u = age / 0.24;
        // Overshoot spring pop-in
        scale = 0.35 + (1 - Math.pow(1 - u, 3)) * 0.72;
        if (u > 0.75) scale = lerp(1.07, 1.0, (u - 0.75) / 0.25);
        alpha = clamp(u * 2.2, 0, 1);
      } else if (state.bubbleTimer < 0.45) {
        const u = state.bubbleTimer / 0.45;
        alpha = u;
        scale = 0.88 + u * 0.12;
      }
      bubble.sprite.visible = true;
      bubble.mat.opacity = alpha;
      bubble.sprite.scale.set(0.76 * scale, 0.285 * scale, 1);
      bubble.sprite.position.y = 2.18 + Math.sin(t * 2.8) * 0.03;
    } else if (bubble.sprite.visible) {
      bubble.sprite.visible = false;
      bubble.mat.opacity = 0;
    }
  }

  const controller = {
    update,
    triggerAction,
    cycleMood,
    getState,
    setMusicPlaying,
    getHitTargets,
    showBubble,
    waypoints: SIM_WAYPOINTS,
  };

  root.userData.sim = controller;
  return root;
}
