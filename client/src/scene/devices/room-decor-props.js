// Room decor props from Isaac's bedroom reference photos.
// Pure browser ES module, zero imports. Pass the THREE namespace to each builder.
// SCALE: authored in the listening-room unit system, 1 unit = 35 in = 0.889 m (IN = 1.8 / 63),
// so every group can be added to listening-room.js with no extra scaling.
//
// createGremlinFragranceSet(THREE): suited Brain Gremlin figurine, Aesop Istros room spray,
//   Dossier Spicy Star and Burberry Hero, arranged left to right as in the photo. y = 0 at the shelf surface,
//   fronts face +Z.
// createHironoAndLighter(THREE): Hirono striped figurine 0427 lying on its back with the translucent lime
//   green BIC lighter beside its head, as seen from above. y = 0 at the book surface, the figurine faces +Y.
// createRedPortraitPainting(THREE): stretched red and blue portrait canvas, centered on the origin,
//   painted face on +Z, with wrapped canvas edges.

const IN = 1.8 / 63;
const inch = (v) => v * IN;

export const DEVICE_META = {
  id: 'room-decor-props',
  title: 'Room Decor Props',
  name: 'Room Decor Props',
  brand: 'Decor',
  category: 'decor',
  setupGroup: 'Bedroom Decor',
  subFormat: 'Gremlin fragrance set, Hirono figurine and lighter, red portrait painting',
  notes: 'Suited Brain Gremlin figurine with Aesop Istros, Dossier Spicy Star and Burberry Hero bottles; Hirono 0427 striped figurine with a translucent lime green BIC lighter; red and blue portrait canvas painting.',
  dimensionsMm: { w: 340, d: 120, h: 420 },
  accentColor: '#c4202a',
};

// ------------------------------------------------------------------ shared helpers

function helpers(THREE) {
  const HAS_DOM = typeof document !== 'undefined';
  function makeCanvas(w, h) {
    if (!HAS_DOM) return null;
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  }
  function texFrom(c, srgb = true) {
    if (!c) return null;
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 8;
    return t;
  }
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const add = (parent, mesh, name, cast = true, recv = true) => {
    mesh.name = name;
    mesh.castShadow = cast;
    mesh.receiveShadow = recv;
    parent.add(mesh);
    return mesh;
  };
  const box = (parent, w, h, d, mat, x, y, z, name, cast = true, recv = true) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    return add(parent, m, name, cast, recv);
  };
  const sph = (parent, r, mat, x, y, z, name, sx = 1, sy = 1, sz = 1) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), mat);
    m.position.set(x, y, z);
    m.scale.set(sx, sy, sz);
    return add(parent, m, name);
  };
  // limb between two points
  const limb = (parent, p0, p1, r0, r1, mat, name) => {
    const a = new THREE.Vector3(...p0), b = new THREE.Vector3(...p1);
    const dir = b.clone().sub(a);
    const len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r0, len, 12), mat);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    return add(parent, m, name);
  };
  function labelMaterial(canvas, opts = {}) {
    const map = texFrom(canvas);
    // CylinderGeometry puts u = 0 on +Z, so shift the canvas center (front art) onto the front.
    if (map) { map.wrapS = THREE.RepeatWrapping; map.offset.x = 0.5; }
    return new THREE.MeshStandardMaterial({ map, color: map ? '#ffffff' : (opts.fallback || '#eeeeee'), roughness: opts.roughness ?? 0.7, metalness: 0 });
  }
  function restOnZero(group) {
    group.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(group);
    if (isFinite(bb.min.y)) group.position.y -= bb.min.y;
  }
  return { makeCanvas, texFrom, mulberry32, add, box, sph, limb, labelMaterial, restOnZero };
}

// ------------------------------------------------------------------ Gremlin + fragrance set

function gremlinFaceCanvas(H) {
  const W = 512, Hh = 512;
  const c = H.makeCanvas(W, Hh);
  if (!c) return null;
  const g = c.getContext('2d');
  const rnd = H.mulberry32(7);
  g.fillStyle = '#7d7350';
  g.fillRect(0, 0, W, Hh);
  // mottled scaly skin
  for (let i = 0; i < 900; i++) {
    const x = rnd() * W, y = rnd() * Hh, r = 4 + rnd() * 12;
    g.fillStyle = rnd() > 0.5 ? 'rgba(150,140,90,0.25)' : 'rgba(60,55,35,0.22)';
    g.beginPath(); g.ellipse(x, y, r, r * 0.7, rnd() * 3, 0, Math.PI * 2); g.fill();
  }
  // brow ridge shadow
  g.fillStyle = 'rgba(40,35,25,0.35)';
  g.fillRect(0, 150, W, 50);
  return c;
}

function aesopLabelCanvas(H) {
  const W = 1024, Hh = 640;
  const c = H.makeCanvas(W, Hh);
  if (!c) return null;
  const g = c.getContext('2d');
  g.fillStyle = '#efe9d8';
  g.fillRect(0, 0, W, Hh);
  g.fillStyle = '#1d1c1a';
  g.textBaseline = 'alphabetic';
  // The label wraps the bottle, front of the bottle is the middle of the canvas (u = 0.5 faces +Z for CylinderGeometry).
  const cx = W * 0.5;
  g.textAlign = 'left';
  g.font = '400 96px "Helvetica Neue", Helvetica, Arial, sans-serif';
  g.fillText('A\u0113sop.', cx - 230, 150);
  g.fillRect(cx - 236, 196, 470, 3);
  g.font = '700 34px "Helvetica Neue", Helvetica, Arial, sans-serif';
  g.fillText('ISTROS AROMATIQUE ROOM SPRAY', cx - 236, 262);
  g.fillText("PARFUM D'INTERIEUR ISTROS", cx - 236, 302);
  g.fillRect(cx - 236, 326, 470, 2);
  g.font = '500 22px "Helvetica Neue", Helvetica, Arial, sans-serif';
  const lines = [
    'PINK PEPPER \u00b7 LAVENDER \u00b7 TOBACCO',
    'POIVRE ROSE \u00b7 LAVANDE \u00b7 TABAC',
    '',
    'An essential blend of sweet, and wild florals, laced',
    'with a sandalwood warm undertones, and a',
    'hint of tobacco. Spritz as often as desired to',
    'the atmosphere.',
    '',
    'Un melange exquis de senteurs florales sucrees et sauvages',
    "aux notes chaudes de Cedre et de Bois de Santal, avec une pointe",
    'de tabac. A vaporiser aussi souvent que vous le souhaitez',
    'dans votre piece.',
  ];
  lines.forEach((t, i) => g.fillText(t, cx - 236, 360 + i * 22));
  g.font = '500 18px "Helvetica Neue", Helvetica, Arial, sans-serif';
  g.fillText('aesop.com', cx - 236, 626);
  g.textAlign = 'right';
  g.fillText('3.3 fl oz', cx + 234, 626);
  return c;
}

function dossierLabelCanvas(H) {
  const W = 512, Hh = 512;
  const c = H.makeCanvas(W, Hh);
  if (!c) return null;
  const g = c.getContext('2d');
  g.fillStyle = '#f7f6f2';
  g.fillRect(0, 0, W, Hh);
  const cx = W * 0.5;
  g.fillStyle = '#1a1a1a';
  g.textAlign = 'center';
  g.font = '500 24px "Helvetica Neue", Helvetica, Arial, sans-serif';
  g.fillText('Dior Homme Pink Pepper, P', cx, 90);
  g.fillText('Middle Notes: Lavender, P', cx, 120);
  g.font = '700 50px "Helvetica Neue", Helvetica, Arial, sans-serif';
  g.fillText('SPICY STAR', cx, 300);
  g.font = '600 40px "Helvetica Neue", Helvetica, Arial, sans-serif';
  g.fillText('dossier', cx, 440);
  return c;
}

function burberryLabelCanvas(H) {
  // painted onto the front glass: BURBERRY over HERO in warm grey-gold
  const W = 512, Hh = 384;
  const c = H.makeCanvas(W, Hh);
  if (!c) return null;
  const g = c.getContext('2d');
  g.clearRect(0, 0, W, Hh);
  g.fillStyle = 'rgba(214,196,160,0.92)';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = '700 84px "Helvetica Neue", Helvetica, Arial, sans-serif';
  g.save();
  g.translate(W / 2, 140);
  // slight perspective: letters lean with the bottle
  g.fillText('BURBERRY', 0, 0);
  g.restore();
  g.font = '700 80px "Helvetica Neue", Helvetica, Arial, sans-serif';
  g.fillText('HERO', W / 2, 240);
  return c;
}

export function createGremlinFragranceSet(THREE, opts = {}) {
  const H = helpers(THREE);
  const { add, box, sph, limb } = H;
  const group = new THREE.Group();
  group.name = 'gremlin-fragrance-set';

  // materials
  const faceMap = H.texFrom(gremlinFaceCanvas(H));
  const matSkin = new THREE.MeshStandardMaterial({ map: faceMap, color: faceMap ? '#ffffff' : '#7d7350', roughness: 0.62, metalness: 0.02 });
  const matEar = new THREE.MeshStandardMaterial({ color: '#6f6242', roughness: 0.62 });
  const matEarInner = new THREE.MeshStandardMaterial({ color: '#a8895a', roughness: 0.65 });
  const matHair = new THREE.MeshStandardMaterial({ color: '#d8c9a0', roughness: 0.85 });
  const matSuit = new THREE.MeshStandardMaterial({ color: '#6d6f74', roughness: 0.88, metalness: 0 });
  const matSuitDark = new THREE.MeshStandardMaterial({ color: '#5b5d62', roughness: 0.9 });
  const matShirt = new THREE.MeshStandardMaterial({ color: '#5f8fc4', roughness: 0.7 });
  const matGlasses = new THREE.MeshStandardMaterial({ color: '#0c0c0d', roughness: 0.3, metalness: 0.3 });
  const matLens = new THREE.MeshPhysicalMaterial({ color: '#dfe6ea', roughness: 0.05, metalness: 0, transparent: true, opacity: 0.35 });
  const matEye = new THREE.MeshStandardMaterial({ color: '#f1efe6', roughness: 0.3 });
  const matPupil = new THREE.MeshStandardMaterial({ color: '#2a2218', roughness: 0.3 });
  const matMouth = new THREE.MeshStandardMaterial({ color: '#5a2a2a', roughness: 0.6 });
  const matTeeth = new THREE.MeshStandardMaterial({ color: '#e9e2cc', roughness: 0.5 });
  const matClaw = new THREE.MeshStandardMaterial({ color: '#d9cda4', roughness: 0.5 });
  const matFoot = new THREE.MeshStandardMaterial({ color: '#8a5a32', roughness: 0.7 });
  const matBlackGloss = new THREE.MeshStandardMaterial({ color: '#0d0d0f', roughness: 0.18, metalness: 0.25 });
  const matSilver = new THREE.MeshStandardMaterial({ color: '#e2e5e8', roughness: 0.22, metalness: 0.6 });

  // ---- Brain Gremlin, about 16 cm tall (0.18 units) ----
  const gremlin = new THREE.Group();
  gremlin.name = 'brain-gremlin-suited';
  const S = 0.18 / 1.0; // total height in room units
  {
    // feet: clawed, splayed
    for (const sx of [-1, 1]) {
      const foot = new THREE.Group();
      sph(foot, S * 0.07, matFoot, 0, S * 0.035, S * 0.02, 'gremlin-foot', 1.1, 0.5, 1.3);
      for (let k = -1; k <= 1; k++) {
        const toe = limb(foot, [k * S * 0.035, S * 0.03, S * 0.06], [k * S * 0.06, S * 0.012, S * 0.15], S * 0.018, S * 0.012, matFoot, 'gremlin-toe');
        const claw = new THREE.Mesh(new THREE.ConeGeometry(S * 0.011, S * 0.04, 6), matClaw);
        claw.position.set(k * S * 0.065, S * 0.012, S * 0.17);
        claw.rotation.x = Math.PI / 2 + 0.2;
        add(foot, claw, 'gremlin-toe-claw', false, false);
      }
      // back toe
      limb(foot, [sx * S * 0.03, S * 0.03, -S * 0.03], [sx * S * 0.06, S * 0.012, -S * 0.09], S * 0.015, S * 0.01, matFoot, 'gremlin-back-toe');
      foot.position.set(sx * S * 0.11, 0, 0);
      foot.rotation.y = sx * 0.25;
      gremlin.add(foot);
    }
    // legs in grey suit pants
    for (const sx of [-1, 1]) {
      limb(gremlin, [sx * S * 0.1, S * 0.05, 0], [sx * S * 0.085, S * 0.25, 0], S * 0.055, S * 0.065, matSuit, 'gremlin-pant-leg');
      // brown ankle showing above foot
      limb(gremlin, [sx * S * 0.105, S * 0.04, 0], [sx * S * 0.1, S * 0.075, 0], S * 0.035, S * 0.04, matFoot, 'gremlin-ankle');
    }
    // hips / pelvis
    sph(gremlin, S * 0.13, matSuit, 0, S * 0.27, 0, 'gremlin-hips', 1.15, 0.7, 0.8);
    // torso jacket
    const torso = new THREE.Mesh(new THREE.CylinderGeometry(S * 0.15, S * 0.135, S * 0.27, 18), matSuit);
    torso.scale.z = 0.72;
    torso.position.y = S * 0.42;
    add(gremlin, torso, 'gremlin-jacket');
    // jacket lapels
    for (const sx of [-1, 1]) {
      const lap = box(gremlin, S * 0.07, S * 0.2, S * 0.012, matSuitDark, sx * S * 0.055, S * 0.47, S * 0.1, 'gremlin-lapel', false, false);
      lap.rotation.z = sx * 0.35;
      lap.rotation.x = -0.1;
    }
    // light blue collared shirt in the V
    const shirt = new THREE.Mesh(new THREE.CylinderGeometry(S * 0.075, S * 0.06, S * 0.1, 14), matShirt);
    shirt.position.set(0, S * 0.555, S * 0.035);
    add(gremlin, shirt, 'gremlin-shirt');
    const collar = new THREE.Mesh(new THREE.TorusGeometry(S * 0.07, S * 0.018, 8, 18), matShirt);
    collar.rotation.x = Math.PI / 2;
    collar.position.set(0, S * 0.585, S * 0.02);
    add(gremlin, collar, 'gremlin-shirt-collar', false, false);
    // jacket shoulders
    sph(gremlin, S * 0.16, matSuit, 0, S * 0.53, 0, 'gremlin-shoulders', 1.05, 0.45, 0.7);

    // arms
    // right arm (viewer left) raised and pointing outward
    const shR = [-S * 0.15, S * 0.52, 0];
    const elR = [-S * 0.3, S * 0.55, S * 0.02];
    const wrR = [-S * 0.44, S * 0.62, S * 0.05];
    limb(gremlin, shR, elR, S * 0.055, S * 0.05, matSuit, 'gremlin-arm-upper-r');
    limb(gremlin, elR, wrR, S * 0.05, S * 0.042, matSuit, 'gremlin-arm-lower-r');
    sph(gremlin, S * 0.05, matSuit, ...elR, 'gremlin-elbow-r');
    // raised hand with claws
    const handR = new THREE.Group();
    sph(handR, S * 0.045, matFoot, 0, 0, 0, 'gremlin-hand-r', 1.1, 0.8, 0.7);
    for (let k = -1; k <= 1; k++) {
      limb(handR, [0, k * S * 0.02, 0], [-S * 0.07, k * S * 0.035 + S * 0.03, S * 0.01], S * 0.012, S * 0.008, matFoot, 'gremlin-finger-r');
      const claw = new THREE.Mesh(new THREE.ConeGeometry(S * 0.008, S * 0.03, 6), matClaw);
      claw.position.set(-S * 0.08, k * S * 0.038 + S * 0.035, S * 0.012);
      claw.rotation.z = 0.9;
      add(handR, claw, 'gremlin-claw-r', false, false);
    }
    handR.position.set(...wrR);
    gremlin.add(handR);

    // left arm (viewer right) bent, hand held in front of belly with spread claws
    const shL = [S * 0.15, S * 0.52, 0];
    const elL = [S * 0.24, S * 0.4, S * 0.04];
    const wrL = [S * 0.1, S * 0.36, S * 0.14];
    limb(gremlin, shL, elL, S * 0.055, S * 0.05, matSuit, 'gremlin-arm-upper-l');
    limb(gremlin, elL, wrL, S * 0.05, S * 0.042, matSuit, 'gremlin-arm-lower-l');
    sph(gremlin, S * 0.05, matSuit, ...elL, 'gremlin-elbow-l');
    const handL = new THREE.Group();
    sph(handL, S * 0.045, matFoot, 0, 0, 0, 'gremlin-hand-l', 1.0, 0.9, 0.8);
    for (let k = -1; k <= 1; k++) {
      limb(handL, [k * S * 0.02, S * 0.01, 0], [k * S * 0.035 - S * 0.02, S * 0.08, S * 0.03], S * 0.012, S * 0.008, matFoot, 'gremlin-finger-l');
      const claw = new THREE.Mesh(new THREE.ConeGeometry(S * 0.008, S * 0.03, 6), matClaw);
      claw.position.set(k * S * 0.038 - S * 0.025, S * 0.095, S * 0.035);
      claw.rotation.x = -0.3;
      add(handL, claw, 'gremlin-claw-l', false, false);
    }
    handL.position.set(...wrL);
    gremlin.add(handL);

    // head
    const headY = S * 0.72;
    const head = sph(gremlin, S * 0.135, matSkin, 0, headY, 0, 'gremlin-head', 1.05, 0.9, 0.95);
    // snout / muzzle
    sph(gremlin, S * 0.08, matSkin, 0, headY - S * 0.05, S * 0.09, 'gremlin-muzzle', 1.1, 0.7, 0.9);
    // mouth with teeth grin
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(S * 0.06, 14, 8), matMouth);
    mouth.scale.set(1.25, 0.42, 0.5);
    mouth.position.set(0, headY - S * 0.045, S * 0.15);
    add(gremlin, mouth, 'gremlin-mouth', false, false);
    for (let k = -2; k <= 2; k++) {
      box(gremlin, S * 0.016, S * 0.022, S * 0.008, matTeeth, k * S * 0.02, headY - S * 0.036, S * 0.172, 'gremlin-tooth', false, false);
    }
    // white wispy hair tufts on top and sides
    for (let k = 0; k < 9; k++) {
      const a = -Math.PI * 0.85 + (k / 8) * Math.PI * 1.7;
      const tuft = new THREE.Mesh(new THREE.ConeGeometry(S * 0.018, S * 0.07, 5), matHair);
      tuft.position.set(Math.sin(a) * S * 0.13, headY + S * 0.1 + Math.cos(a) * S * 0.02, -S * 0.02 - Math.abs(Math.sin(a)) * S * 0.01);
      tuft.rotation.z = -Math.sin(a) * 1.1;
      tuft.rotation.x = -0.3;
      add(gremlin, tuft, 'gremlin-hair', false, false);
    }
    // big pointed bat ears
    for (const sx of [-1, 1]) {
      const earShape = new THREE.Shape();
      earShape.moveTo(0, -S * 0.07);
      earShape.quadraticCurveTo(S * 0.12, -S * 0.1, S * 0.3, -S * 0.02);
      earShape.lineTo(S * 0.42, S * 0.05);
      earShape.quadraticCurveTo(S * 0.24, S * 0.1, S * 0.06, S * 0.085);
      earShape.quadraticCurveTo(0, S * 0.04, 0, -S * 0.07);
      const earGeo = new THREE.ExtrudeGeometry(earShape, { depth: S * 0.018, bevelEnabled: true, bevelThickness: S * 0.006, bevelSize: S * 0.006, bevelSegments: 2 });
      const ear = new THREE.Mesh(earGeo, matEar);
      ear.position.set(sx * S * 0.1, headY + S * 0.03, -S * 0.03);
      ear.scale.x = sx;
      ear.rotation.y = sx * 0.35;
      ear.rotation.z = sx * 0.12;
      add(gremlin, ear, 'gremlin-ear');
      const inner = new THREE.Mesh(new THREE.ExtrudeGeometry(earShape, { depth: S * 0.004, bevelEnabled: false }), matEarInner);
      inner.position.copy(ear.position);
      inner.position.z += S * 0.02;
      inner.scale.set(sx * 0.78, 0.72, 1);
      inner.rotation.copy(ear.rotation);
      add(gremlin, inner, 'gremlin-ear-inner', false, false);
    }
    // round black-rimmed glasses with eyes behind
    for (const sx of [-1, 1]) {
      const ex = sx * S * 0.055;
      const ey = headY + S * 0.025;
      const eye = sph(gremlin, S * 0.032, matEye, ex, ey, S * 0.112, 'gremlin-eye', 1, 1, 0.5);
      sph(gremlin, S * 0.015, matPupil, ex + sx * S * 0.004, ey, S * 0.128, 'gremlin-pupil', 1, 1, 0.5);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(S * 0.046, S * 0.008, 8, 24), matGlasses);
      rim.position.set(ex, ey, S * 0.125);
      add(gremlin, rim, 'gremlin-glasses-rim', false, false);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(S * 0.044, 20), matLens);
      lens.position.set(ex, ey, S * 0.126);
      add(gremlin, lens, 'gremlin-glasses-lens', false, false);
    }
    const bridge = box(gremlin, S * 0.03, S * 0.008, S * 0.008, matGlasses, 0, headY + S * 0.03, S * 0.128, 'gremlin-glasses-bridge', false, false);
    for (const sx of [-1, 1]) {
      limb(gremlin, [sx * S * 0.1, headY + S * 0.03, S * 0.12], [sx * S * 0.135, headY + S * 0.02, -S * 0.02], S * 0.005, S * 0.005, matGlasses, 'gremlin-glasses-arm');
    }
    void head; void bridge;
  }

  // ---- Aesop Istros Aromatique Room Spray: tall amber cylinder, black cap, cream label ----
  const aesop = new THREE.Group();
  aesop.name = 'aesop-istros-room-spray';
  {
    const r = 0.0215 / 0.889;      // diameter about 43 mm
    const hBottle = 0.125 / 0.889; // glass body about 125 mm
    const hCap = 0.036 / 0.889;
    const glass = new THREE.MeshPhysicalMaterial({ color: '#6b3a14', roughness: 0.08, metalness: 0, transmission: 0.55, thickness: r * 1.2, transparent: true, opacity: 0.92, ior: 1.5 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, hBottle, 40), glass);
    body.position.y = hBottle / 2;
    add(aesop, body, 'aesop-bottle');
    const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.96, r, r * 0.12, 40), glass);
    shoulder.position.y = hBottle + r * 0.06;
    add(aesop, shoulder, 'aesop-shoulder');
    const labelH = hBottle * 0.52;
    const label = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.012, r * 1.012, labelH, 48, 1, true), H.labelMaterial(aesopLabelCanvas(H), { fallback: '#efe9d8' }));
    label.material.side = THREE.DoubleSide;
    label.position.y = hBottle * 0.47;
    add(aesop, label, 'aesop-label', false, true);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.66, r * 0.66, hCap, 32), matBlackGloss);
    cap.position.y = hBottle + hCap / 2;
    add(aesop, cap, 'aesop-cap');
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.62, r * 0.66, hCap * 0.06, 32), matBlackGloss);
    capTop.position.y = hBottle + hCap;
    add(aesop, capTop, 'aesop-cap-top', false, false);
  }

  // ---- Dossier Spicy Star: short clear cylinder, silver cap, white label ----
  const dossier = new THREE.Group();
  dossier.name = 'dossier-spicy-star';
  {
    const r = 0.0175 / 0.889;
    const hBottle = 0.052 / 0.889;
    const hCap = 0.024 / 0.889;
    const glass = new THREE.MeshPhysicalMaterial({ color: '#f3f1e6', roughness: 0.04, transmission: 0.85, thickness: r, transparent: true, opacity: 0.55, ior: 1.5 });
    const liquid = new THREE.MeshPhysicalMaterial({ color: '#e3e2a8', roughness: 0.1, transmission: 0.6, transparent: true, opacity: 0.8 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(r, r, hBottle, 36), glass);
    body.position.y = hBottle / 2;
    add(dossier, body, 'dossier-bottle', false, true);
    const liq = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.9, r * 0.9, hBottle * 0.8, 32), liquid);
    liq.position.y = hBottle * 0.42;
    add(dossier, liq, 'dossier-liquid', false, false);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.55, r * 0.7, r * 0.3, 24), glass);
    neck.position.y = hBottle + r * 0.15;
    add(dossier, neck, 'dossier-neck', false, false);
    const label = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.012, r * 1.012, hBottle * 0.7, 40, 1, true), H.labelMaterial(dossierLabelCanvas(H), { fallback: '#f7f6f2' }));
    label.material.side = THREE.DoubleSide;
    label.position.y = hBottle * 0.42;
    add(dossier, label, 'dossier-label', false, true);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.72, hCap, 40), matSilver);
    cap.position.y = hBottle + hCap / 2;
    add(dossier, cap, 'dossier-cap');
    // brushed vertical lines on the silver cap
    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.7, r * 0.72, hCap * 0.05, 40), matSilver);
    capTop.position.y = hBottle + hCap;
    add(dossier, capTop, 'dossier-cap-top', false, false);
  }

  // ---- Burberry Hero: chunky trapezoidal amber glass, black cap ----
  const burberry = new THREE.Group();
  burberry.name = 'burberry-hero';
  {
    const wTop = 0.062 / 0.889, wBot = 0.074 / 0.889;
    const dTop = 0.026 / 0.889, dBot = 0.032 / 0.889;
    const h = 0.072 / 0.889;
    const hCap = 0.024 / 0.889;
    const shape = new THREE.Shape();
    shape.moveTo(-wBot / 2, 0);
    shape.lineTo(wBot / 2, 0);
    shape.lineTo(wTop / 2, h);
    shape.lineTo(-wTop / 2, h);
    shape.closePath();
    const geo = new THREE.ExtrudeGeometry(shape, { depth: dBot, bevelEnabled: true, bevelThickness: 0.002, bevelSize: 0.002, bevelSegments: 2 });
    geo.translate(0, 0, -dBot / 2);
    // taper depth as well
    const pos = geo.getAttribute('position');
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i) / h;
      const k = 1 - (1 - dTop / dBot) * Math.max(0, Math.min(1, y));
      pos.setZ(i, pos.getZ(i) * k);
    }
    geo.computeVertexNormals();
    const glass = new THREE.MeshPhysicalMaterial({ color: '#9a4a10', roughness: 0.05, transmission: 0.6, thickness: dBot, transparent: true, opacity: 0.9, ior: 1.5, clearcoat: 1 });
    const body = new THREE.Mesh(geo, glass);
    add(burberry, body, 'burberry-bottle');
    // black collar under cap
    const collar = new THREE.Mesh(new THREE.CylinderGeometry(wTop * 0.2, wTop * 0.22, h * 0.06, 24), matBlackGloss);
    collar.position.y = h + h * 0.03;
    add(burberry, collar, 'burberry-collar', false, false);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(wTop * 0.25, wTop * 0.25, hCap, 32), matBlackGloss);
    cap.position.y = h + hCap / 2 + h * 0.04;
    add(burberry, cap, 'burberry-cap');
    // lettering on the front face
    const lm = H.texFrom(burberryLabelCanvas(H));
    if (lm) {
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(wTop * 0.8, h * 0.42), new THREE.MeshStandardMaterial({ map: lm, transparent: true, roughness: 0.4, depthWrite: false }));
      lab.position.set(0, h * 0.5, dBot * 0.5 + 0.02);
      lab.rotation.x = 0;
      add(burberry, lab, 'burberry-lettering', false, false);
    }
  }

  // Layout as in the photo, left to right: Gremlin, Aesop, Dossier, Burberry.
  // The set sits on the headboard shelf on the +Z wall; seen from inside the room (looking toward +Z),
  // the viewer's left is +X, so the Gremlin goes on the +X side.
  gremlin.position.set(0.15, 0, -0.005);
  gremlin.rotation.y = -0.05;
  aesop.position.set(0.035, 0, 0);
  dossier.position.set(-0.035, 0, -0.012);
  burberry.position.set(-0.105, 0, 0.012);
  burberry.rotation.y = 0.08;
  group.add(gremlin, aesop, dossier, burberry);
  H.restOnZero(group);

  function animate() {}
  group.userData = { gremlin, aesop, dossier, burberry };
  return { group, animate, meta: DEVICE_META };
}

// ------------------------------------------------------------------ Hirono + green lighter

function hironoShirtCanvas(H) {
  // black and off-white horizontal stripes with 0427 printed on the chest
  const W = 512, Hh = 512;
  const c = H.makeCanvas(W, Hh);
  if (!c) return null;
  const g = c.getContext('2d');
  const stripes = 9;
  for (let i = 0; i < stripes; i++) {
    g.fillStyle = i % 2 === 0 ? '#26262a' : '#e9e4d6';
    g.fillRect(0, (i * Hh) / stripes, W, Hh / stripes + 1);
  }
  // speckle wear
  const rnd = H.mulberry32(3);
  for (let i = 0; i < 700; i++) {
    g.fillStyle = 'rgba(120,110,90,0.12)';
    g.fillRect(rnd() * W, rnd() * Hh, 2, 2);
  }
  // 0427 on the upper chest, front center (u = 0.25 on CylinderGeometry faces +Z)
  g.save();
  g.translate(58, Hh * 0.2);
  g.rotate(-0.08);
  g.fillStyle = '#1d1d20';
  g.font = '700 40px "Courier New", monospace';
  g.textAlign = 'center';
  // chest number is added as a decal in createHironoAndLighter
  g.restore();
  return c;
}

function hironoHairCanvas(H) {
  const S = 512;
  const c = H.makeCanvas(S, S);
  if (!c) return null;
  const g = c.getContext('2d');
  const rnd = H.mulberry32(19);
  g.fillStyle = '#e6e3d6';
  g.fillRect(0, 0, S, S);
  for (let i = 0; i < 260; i++) {
    g.strokeStyle = rnd() > 0.5 ? 'rgba(170,166,150,0.35)' : 'rgba(255,255,250,0.5)';
    g.lineWidth = 1 + rnd() * 2;
    const x = rnd() * S, y = rnd() * S;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rnd() - 0.5) * 30, y + 20 + rnd() * 40); g.stroke();
  }
  for (let i = 0; i < 40; i++) {
    g.fillStyle = 'rgba(110,105,90,0.18)';
    g.beginPath(); g.arc(rnd() * S, rnd() * S, 1 + rnd() * 2, 0, Math.PI * 2); g.fill();
  }
  return c;
}

function lighterLabelCanvas(H) {
  const W = 256, Hh = 640;
  const c = H.makeCanvas(W, Hh);
  if (!c) return null;
  const g = c.getContext('2d');
  g.fillStyle = '#f4f3ec';
  g.fillRect(0, 0, W, Hh);
  g.strokeStyle = '#c9c7bd';
  g.lineWidth = 4;
  g.strokeRect(6, 6, W - 12, Hh - 12);
  g.save();
  g.translate(W / 2, Hh / 2);
  g.rotate(-Math.PI / 2);
  // after rotation, x runs along the lighter length
  g.fillStyle = '#d8232a';
  g.font = '700 34px Arial, sans-serif';
  g.textAlign = 'left';
  g.fillText('\u26a0 WARNING', -290, -78);
  g.fillStyle = '#111';
  g.font = '700 22px Arial, sans-serif';
  g.fillText('KEEP AWAY FROM CHILDREN', -120, -78);
  g.font = '500 15px Arial, sans-serif';
  const lines = [
    'IGNITE LIGHTER AWAY FROM FACE AND CLOTHING',
    'Contains flammable gas under pressure. Never refill.',
    'Never expose to heat above 120F or prolonged sunlight.',
    'Never puncture or put in fire. Release lever after use.',
    'Be sure flame is extinguished after use.',
  ];
  lines.forEach((t, i) => g.fillText(t, -290, -50 + i * 19));
  // barcode
  const rnd = H.mulberry32(5);
  let x = -290;
  g.fillStyle = '#111';
  while (x < -150) {
    const w = 1 + Math.floor(rnd() * 4);
    g.fillRect(x, 50, w, 50);
    x += w + 1 + Math.floor(rnd() * 3);
  }
  g.font = '700 26px Arial, sans-serif';
  g.fillText('7033V', -120, 80);
  g.restore();
  return c;
}

export function createHironoAndLighter(THREE, opts = {}) {
  const H = helpers(THREE);
  const { add, box, sph, limb } = H;
  const group = new THREE.Group();
  group.name = 'hirono-and-lighter';

  const hairMap = H.texFrom(hironoHairCanvas(H));
  const matHair = new THREE.MeshStandardMaterial({ map: hairMap, color: hairMap ? '#ffffff' : '#e6e3d6', roughness: 0.78 });
  const matSkin = new THREE.MeshStandardMaterial({ color: '#f0c39a', roughness: 0.6 });
  const matBlush = new THREE.MeshStandardMaterial({ color: '#e58d7a', roughness: 0.65 });
  const matEye = new THREE.MeshStandardMaterial({ color: '#3a2a2a', roughness: 0.35 });
  const matMouth = new THREE.MeshStandardMaterial({ color: '#b5655a', roughness: 0.5 });
  const shirtMap = H.texFrom(hironoShirtCanvas(H));
  const matShirt = new THREE.MeshStandardMaterial({ map: shirtMap, color: shirtMap ? '#ffffff' : '#d8d3c6', roughness: 0.8 });
  const matCollar = new THREE.MeshStandardMaterial({ color: '#ebe6d8', roughness: 0.8 });
  const matShorts = new THREE.MeshStandardMaterial({ color: '#b8323a', roughness: 0.75 });
  const matBandage = new THREE.MeshStandardMaterial({ color: '#d8d3c2', roughness: 0.9 });
  const matIron = new THREE.MeshStandardMaterial({ color: '#1a1a1c', roughness: 0.45, metalness: 0.6 });
  const matGreen = new THREE.MeshPhysicalMaterial({ color: '#8ee02a', roughness: 0.25, transmission: 0.45, thickness: 0.01, transparent: true, opacity: 0.88, ior: 1.45 });
  const matRed = new THREE.MeshStandardMaterial({ color: '#d8202a', roughness: 0.4 });
  const matSteel = new THREE.MeshStandardMaterial({ color: '#c8ccd1', roughness: 0.3, metalness: 0.9 });

  // Hirono lying on its back. Built standing along +Y, then the figure is rotated so it lies face up.
  // Figurine about 10 cm long.
  const fig = new THREE.Group();
  fig.name = 'hirono-0427';
  const L = 0.10 / 0.889; // about 0.1125 units
  {
    const headR = L * 0.25;
    // legs and bare feet
    for (const sx of [-1, 1]) {
      limb(fig, [sx * L * 0.07, L * 0.05, 0], [sx * L * 0.075, L * 0.24, 0], L * 0.04, L * 0.045, matSkin, 'hirono-leg');
      const foot = sph(fig, L * 0.045, matSkin, sx * L * 0.075, L * 0.035, L * 0.02, 'hirono-foot', 0.9, 0.75, 1.35);
      void foot;
    }
    // 0427 printed on the chest (decal, since the tunic front is partly covered by the raised arm)
    {
      const nc = H.makeCanvas(256, 96);
      if (nc) {
        const g = nc.getContext('2d');
        g.clearRect(0, 0, 256, 96);
        g.fillStyle = '#1d1d20';
        g.font = '700 70px "Courier New", monospace';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText('0427', 128, 50);
        const decal = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.13, L * 0.05), new THREE.MeshStandardMaterial({ map: H.texFrom(nc), transparent: true, roughness: 0.8, depthWrite: false }));
        decal.position.set(-L * 0.03, L * 0.38, L * 0.125);
        decal.rotation.z = Math.PI / 2 - 0.1;
        add(fig, decal, 'hirono-0427-print', false, false);
      }
    }
    // red shorts peeking under tunic
    box(fig, L * 0.24, L * 0.05, L * 0.14, matShorts, 0, L * 0.225, 0, 'hirono-shorts', false);
    // striped tunic, slightly flared
    const tunic = new THREE.Mesh(new THREE.CylinderGeometry(L * 0.13, L * 0.17, L * 0.34, 28), matShirt);
    tunic.scale.z = 0.72;
    tunic.position.y = L * 0.4;
    add(fig, tunic, 'hirono-tunic');
    const collar = new THREE.Mesh(new THREE.TorusGeometry(L * 0.075, L * 0.018, 8, 20), matCollar);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = L * 0.565;
    add(fig, collar, 'hirono-collar', false, false);

    // arms: left arm (viewer right) raised with bandaged hand covering one eye
    const shL = [L * 0.13, L * 0.52, 0];
    const elL = [L * 0.2, L * 0.46, L * 0.06];
    limb(fig, shL, elL, L * 0.04, L * 0.035, matShirt, 'hirono-sleeve-l');
    limb(fig, elL, [L * 0.1, L * 0.7, L * 0.15], L * 0.032, L * 0.03, matSkin, 'hirono-forearm-l');
    // other arm down by the side
    limb(fig, [-L * 0.13, L * 0.52, 0], [-L * 0.17, L * 0.33, L * 0.04], L * 0.04, L * 0.034, matShirt, 'hirono-sleeve-r');
    sph(fig, L * 0.035, matSkin, -L * 0.15, L * 0.3, L * 0.07, 'hirono-hand-r');

    // head
    const hy = L * 0.72;
    sph(fig, headR, matSkin, 0, hy, 0, 'hirono-head', 1.0, 0.95, 0.92);
    // face features on +Z
    const fz = headR * 0.86;
    // open visible eye on viewer left
    const eye = sph(fig, headR * 0.2, matEye, -headR * 0.36, hy - headR * 0.02, fz, 'hirono-eye', 1.25, 0.75, 0.35);
    eye.rotation.z = -0.25;
    // rosy cheeks and nose
    sph(fig, headR * 0.16, matBlush, -headR * 0.55, hy - headR * 0.3, fz * 0.9, 'hirono-blush-r', 1.2, 0.8, 0.3);
    sph(fig, headR * 0.16, matBlush, headR * 0.5, hy - headR * 0.3, fz * 0.92, 'hirono-blush-l', 1.2, 0.8, 0.3);
    sph(fig, headR * 0.11, matBlush, -headR * 0.02, hy - headR * 0.18, headR * 0.95, 'hirono-nose', 1, 0.9, 0.7);
    // pouty frown
    const mouth = new THREE.Mesh(new THREE.TorusGeometry(headR * 0.2, headR * 0.035, 6, 14, Math.PI), matMouth);
    mouth.position.set(-headR * 0.02, hy - headR * 0.5, fz * 0.92);
    mouth.rotation.z = Math.PI;
    add(fig, mouth, 'hirono-mouth', false, false);
    // ears
    for (const sx of [-1, 1]) sph(fig, headR * 0.22, matSkin, sx * headR * 0.95, hy - headR * 0.05, 0, 'hirono-ear', 0.45, 0.8, 0.6);

    // bandaged hand over the other eye
    const hand = new THREE.Group();
    sph(hand, L * 0.05, matBandage, 0, 0, 0, 'hirono-bandaged-hand', 0.9, 1.2, 0.7);
    for (let k = 0; k < 3; k++) {
      const wrap = new THREE.Mesh(new THREE.TorusGeometry(L * 0.046, L * 0.006, 6, 16), matCollar);
      wrap.rotation.x = Math.PI / 2;
      wrap.position.y = -L * 0.03 + k * L * 0.028;
      wrap.scale.z = 0.75;
      add(hand, wrap, 'hirono-bandage-wrap', false, false);
    }
    hand.position.set(L * 0.085, hy + L * 0.0, headR * 0.8);
    hand.rotation.z = -0.25;
    fig.add(hand);
    // bandaged wrist
    limb(fig, [L * 0.1, L * 0.62, L * 0.14], [L * 0.09, hy - L * 0.05, headR * 0.75], L * 0.034, L * 0.036, matBandage, 'hirono-bandaged-wrist');

    // sculpted spiky matte white hair: cap plus chunky clumps and spikes
    const cap = new THREE.Mesh(new THREE.SphereGeometry(headR * 1.08, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.62), matHair);
    cap.position.set(0, hy + headR * 0.06, -headR * 0.05);
    cap.scale.set(1.02, 0.95, 1.0);
    add(fig, cap, 'hirono-hair-cap');
    const clumps = [
      [-0.75, 0.55, 0.35, 0.42, -0.9], [0.75, 0.55, 0.35, 0.42, 0.9],
      [-0.35, 0.8, 0.45, 0.46, -0.3], [0.3, 0.85, 0.4, 0.48, 0.25],
      [0.0, 0.55, 0.8, 0.4, 0.0], [-0.55, 0.25, 0.75, 0.36, -0.4], [0.55, 0.25, 0.75, 0.36, 0.4],
      [-1.0, 0.1, 0.1, 0.36, -1.2], [1.0, 0.1, 0.1, 0.36, 1.2],
      [-0.2, 1.0, -0.1, 0.4, 0.0], [0.35, 0.7, -0.6, 0.42, 0.3], [-0.4, 0.65, -0.65, 0.42, -0.3],
    ];
    for (const [cx, cy, cz, s, tilt] of clumps) {
      const cl = new THREE.Mesh(new THREE.SphereGeometry(headR * s, 12, 10), matHair);
      cl.scale.set(1.25, 0.7, 0.9);
      const n = new THREE.Vector3(cx, cy, cz).normalize();
      cl.position.set(n.x * headR * 0.95, hy + headR * 0.06 + n.y * headR * 0.95, -headR * 0.05 + n.z * headR * 0.95);
      cl.rotation.z = tilt * 0.5;
      cl.lookAt(cl.position.clone().add(n));
      add(fig, cl, 'hirono-hair-clump');
    }
    // front bangs: jagged fringe over the forehead
    for (let k = -2; k <= 2; k++) {
      const bang = new THREE.Mesh(new THREE.ConeGeometry(headR * 0.2, headR * (0.55 - Math.abs(k) * 0.06), 6), matHair);
      bang.position.set(k * headR * 0.36, hy + headR * 0.42, headR * 0.78);
      bang.rotation.x = Math.PI - 0.35;
      bang.rotation.z = k * 0.12;
      add(fig, bang, 'hirono-bang', false, false);
    }

    // ankle shackle with short chain and black ball on viewer-right ankle
    const ankle = [L * 0.075, L * 0.1, 0];
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(L * 0.05, L * 0.014, 8, 20), matIron);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(...ankle);
    add(fig, cuff, 'hirono-shackle');
    const chainPts = [];
    for (let k = 0; k < 5; k++) {
      const link = new THREE.Mesh(new THREE.TorusGeometry(L * 0.022, L * 0.007, 6, 12), matIron);
      const t = k / 4;
      link.position.set(ankle[0] + L * 0.06 + t * L * 0.2, L * 0.03, ankle[2] + t * L * 0.08);
      link.rotation.y = k % 2 ? Math.PI / 2 : 0;
      link.rotation.x = k % 2 ? 0 : Math.PI / 2;
      add(fig, link, 'hirono-chain-link', false, false);
      chainPts.push(link);
    }
    sph(fig, L * 0.075, matIron, ankle[0] + L * 0.36, L * 0.075, ankle[2] + L * 0.12, 'hirono-ball');
  }
  // lay the figurine on its back: rotate so its front (+Z) faces up (+Y), head toward -X as in the photo
  const lying = new THREE.Group();
  lying.add(fig);
  fig.rotation.x = -Math.PI / 2;      // front faces up, head toward -Z
  lying.rotation.y = -Math.PI / 2 + 0.35; // head toward -X, slightly tilted like the photo
  group.add(lying);

  // translucent lime green BIC lighter
  const lighter = new THREE.Group();
  lighter.name = 'bic-lighter-lime';
  {
    const w = inch(0.98), h = inch(2.55), d = inch(0.42);
    const bodyShape = new THREE.Shape();
    const rr = d * 0.45;
    bodyShape.moveTo(-w / 2 + rr, -d / 2);
    bodyShape.lineTo(w / 2 - rr, -d / 2);
    bodyShape.quadraticCurveTo(w / 2, -d / 2, w / 2, -d / 2 + rr);
    bodyShape.lineTo(w / 2, d / 2 - rr);
    bodyShape.quadraticCurveTo(w / 2, d / 2, w / 2 - rr, d / 2);
    bodyShape.lineTo(-w / 2 + rr, d / 2);
    bodyShape.quadraticCurveTo(-w / 2, d / 2, -w / 2, d / 2 - rr);
    bodyShape.lineTo(-w / 2, -d / 2 + rr);
    bodyShape.quadraticCurveTo(-w / 2, -d / 2, -w / 2 + rr, -d / 2);
    const bg = new THREE.ExtrudeGeometry(bodyShape, { depth: h, bevelEnabled: true, bevelThickness: d * 0.08, bevelSize: d * 0.08, bevelSegments: 2 });
    bg.rotateX(-Math.PI / 2);
    const body = new THREE.Mesh(bg, matGreen);
    add(lighter, body, 'lighter-body');
    // inner fuel tint
    // white warning label on the front face
    const lm = H.texFrom(lighterLabelCanvas(H));
    if (lm) {
      const lab = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.84, h * 0.8), new THREE.MeshStandardMaterial({ map: lm, roughness: 0.6 }));
      lab.position.set(0, h * 0.47, d / 2 + d * 0.1);
      add(lighter, lab, 'lighter-label', false, false);
    }
    // silver metal hood
    const hood = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.5, w * 0.52, h * 0.24, 4), matSteel);
    hood.rotation.y = Math.PI / 4;
    hood.scale.z = d / w * 1.25;
    hood.position.y = h + h * 0.1;
    add(lighter, hood, 'lighter-hood');
    // red thumb lever at the base of the hood
    const lever = box(lighter, w * 0.7, h * 0.06, d * 0.9, matRed, 0, h * 0.97, d * 0.2, 'lighter-lever', false);
    void lever;
    // spark wheel on top
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(w * 0.16, w * 0.16, d * 0.5, 16), matSteel);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(-w * 0.12, h + h * 0.24, 0);
    add(lighter, wheel, 'lighter-wheel', false, false);
    const button = box(lighter, w * 0.3, h * 0.05, d * 0.6, matRed, w * 0.2, h + h * 0.23, 0, 'lighter-button', false);
    void button;
  }
  // lighter lies flat beside the head, rotated diagonally like the photo
  lighter.rotation.x = -Math.PI / 2; // was standing; now lying with label facing up. Its length runs along -Z? check
  const lighterWrap = new THREE.Group();
  lighterWrap.add(lighter);
  lighterWrap.rotation.y = -0.55;
  lighterWrap.position.set(-0.052, 0, 0.004);
  group.add(lighterWrap);

  H.restOnZero(group);
  function animate() {}
  group.userData = { figurine: lying, lighter: lighterWrap };
  return { group, animate, meta: DEVICE_META };
}

// ------------------------------------------------------------------ red portrait painting

function portraitCanvas(H) {
  const W = 768, Hh = 1000;
  const c = H.makeCanvas(W, Hh);
  if (!c) return null;
  const g = c.getContext('2d');
  const rnd = H.mulberry32(23);
  // vivid crimson ground with brushy variation
  g.fillStyle = '#c8202a';
  g.fillRect(0, 0, W, Hh);
  for (let i = 0; i < 520; i++) {
    const x = rnd() * W, y = rnd() * Hh;
    g.strokeStyle = rnd() > 0.5 ? 'rgba(160,18,26,' + (0.08 + rnd() * 0.18) + ')' : 'rgba(226,52,52,' + (0.06 + rnd() * 0.16) + ')';
    g.lineWidth = 6 + rnd() * 26;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (rnd() - 0.5) * 160, y + (rnd() - 0.5) * 60);
    g.stroke();
  }
  // darker red wash in the lower left and around the head
  const wash = g.createRadialGradient(W * 0.5, Hh * 0.55, W * 0.2, W * 0.5, Hh * 0.55, W * 0.75);
  wash.addColorStop(0, 'rgba(120,10,18,0)');
  wash.addColorStop(1, 'rgba(110,8,16,0.35)');
  g.fillStyle = wash;
  g.fillRect(0, 0, W, Hh);

  const navy = '#2a2f78';
  const deepBlue = '#23307f';
  const electric = '#2f7fe0';

  // shoulders / bust in dark blue
  g.fillStyle = '#2b2a70';
  g.beginPath();
  g.moveTo(W * 0.05, Hh);
  g.quadraticCurveTo(W * 0.12, Hh * 0.86, W * 0.36, Hh * 0.83);
  g.lineTo(W * 0.64, Hh * 0.83);
  g.quadraticCurveTo(W * 0.86, Hh * 0.86, W * 0.95, Hh);
  g.closePath();
  g.fill();
  g.strokeStyle = navy;
  g.lineWidth = 10;
  g.stroke();

  // hair mass behind the face
  g.fillStyle = '#2a2c74';
  g.beginPath();
  g.ellipse(W * 0.5, Hh * 0.52, W * 0.33, Hh * 0.31, 0, 0, Math.PI * 2);
  g.fill();

  // face
  const faceGrad = g.createRadialGradient(W * 0.5, Hh * 0.58, W * 0.05, W * 0.5, Hh * 0.58, W * 0.3);
  faceGrad.addColorStop(0, '#c42a2c');
  faceGrad.addColorStop(1, '#a81d24');
  g.fillStyle = faceGrad;
  g.beginPath();
  g.moveTo(W * 0.29, Hh * 0.45);
  g.quadraticCurveTo(W * 0.27, Hh * 0.68, W * 0.4, Hh * 0.77);
  g.quadraticCurveTo(W * 0.5, Hh * 0.82, W * 0.6, Hh * 0.77);
  g.quadraticCurveTo(W * 0.73, Hh * 0.68, W * 0.71, Hh * 0.45);
  g.closePath();
  g.fill();
  // face outline in deep blue
  g.strokeStyle = deepBlue;
  g.lineWidth = 16;
  g.lineJoin = 'round';
  g.beginPath();
  g.moveTo(W * 0.285, Hh * 0.44);
  g.quadraticCurveTo(W * 0.255, Hh * 0.69, W * 0.4, Hh * 0.775);
  g.quadraticCurveTo(W * 0.5, Hh * 0.825, W * 0.6, Hh * 0.775);
  g.quadraticCurveTo(W * 0.745, Hh * 0.69, W * 0.715, Hh * 0.44);
  g.stroke();

  // hair: dark blue top with bangs hanging over forehead, jagged lower edge
  g.fillStyle = '#2c2f7c';
  g.beginPath();
  g.moveTo(W * 0.2, Hh * 0.5);
  g.quadraticCurveTo(W * 0.18, Hh * 0.26, W * 0.5, Hh * 0.235);
  g.quadraticCurveTo(W * 0.82, Hh * 0.26, W * 0.8, Hh * 0.5);
  g.lineTo(W * 0.78, Hh * 0.62);
  g.lineTo(W * 0.74, Hh * 0.5);
  g.lineTo(W * 0.7, Hh * 0.6);
  g.lineTo(W * 0.66, Hh * 0.47);
  g.lineTo(W * 0.62, Hh * 0.52);
  g.lineTo(W * 0.58, Hh * 0.43);
  g.lineTo(W * 0.53, Hh * 0.52);
  g.lineTo(W * 0.5, Hh * 0.44);
  g.lineTo(W * 0.46, Hh * 0.5);
  g.lineTo(W * 0.42, Hh * 0.42);
  g.lineTo(W * 0.37, Hh * 0.53);
  g.lineTo(W * 0.33, Hh * 0.45);
  g.lineTo(W * 0.29, Hh * 0.6);
  g.lineTo(W * 0.25, Hh * 0.5);
  g.lineTo(W * 0.22, Hh * 0.64);
  g.closePath();
  g.fill();
  // side hair curtains
  g.fillStyle = '#2a2d78';
  g.beginPath();
  g.moveTo(W * 0.2, Hh * 0.46);
  g.quadraticCurveTo(W * 0.17, Hh * 0.7, W * 0.25, Hh * 0.8);
  g.lineTo(W * 0.31, Hh * 0.76);
  g.lineTo(W * 0.28, Hh * 0.5);
  g.closePath();
  g.fill();
  g.beginPath();
  g.moveTo(W * 0.8, Hh * 0.46);
  g.quadraticCurveTo(W * 0.83, Hh * 0.7, W * 0.75, Hh * 0.8);
  g.lineTo(W * 0.69, Hh * 0.76);
  g.lineTo(W * 0.72, Hh * 0.5);
  g.closePath();
  g.fill();

  // electric blue highlight streaks in the hair
  g.strokeStyle = electric;
  g.lineCap = 'round';
  const streaks = [
    [0.27, 0.52, 0.26, 0.7, 7], [0.31, 0.5, 0.31, 0.66, 6], [0.36, 0.46, 0.36, 0.6, 8],
    [0.44, 0.42, 0.45, 0.5, 7], [0.56, 0.44, 0.56, 0.5, 6], [0.63, 0.46, 0.63, 0.58, 7],
    [0.69, 0.5, 0.7, 0.7, 8], [0.74, 0.52, 0.75, 0.68, 6],
    [0.36, 0.33, 0.42, 0.31, 6], [0.47, 0.29, 0.53, 0.29, 7], [0.58, 0.31, 0.64, 0.33, 6],
    [0.24, 0.4, 0.26, 0.47, 6], [0.76, 0.4, 0.75, 0.47, 6],
  ];
  for (const [x0, y0, x1, y1, lw] of streaks) {
    g.lineWidth = lw;
    g.beginPath();
    g.moveTo(W * x0, Hh * y0);
    g.lineTo(W * x1, Hh * y1);
    g.stroke();
  }
  // white highlight on crown
  g.strokeStyle = 'rgba(235,235,245,0.85)';
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(W * 0.44, Hh * 0.3);
  g.quadraticCurveTo(W * 0.5, Hh * 0.285, W * 0.56, Hh * 0.3);
  g.stroke();

  // brows
  g.strokeStyle = deepBlue;
  g.lineWidth = 14;
  g.beginPath(); g.moveTo(W * 0.35, Hh * 0.565); g.quadraticCurveTo(W * 0.41, Hh * 0.55, W * 0.47, Hh * 0.565); g.stroke();
  g.beginPath(); g.moveTo(W * 0.53, Hh * 0.565); g.quadraticCurveTo(W * 0.59, Hh * 0.55, W * 0.65, Hh * 0.565); g.stroke();
  // heavy-lidded eyes
  g.lineWidth = 10;
  for (const sx of [-1, 1]) {
    const ex = W * (0.5 + sx * 0.09);
    g.beginPath();
    g.moveTo(ex - W * 0.045, Hh * 0.6);
    g.quadraticCurveTo(ex, Hh * 0.585, ex + W * 0.045, Hh * 0.6);
    g.stroke();
    g.fillStyle = '#3a2a55';
    g.beginPath(); g.ellipse(ex, Hh * 0.606, W * 0.022, Hh * 0.009, 0, 0, Math.PI * 2); g.fill();
  }
  // nose
  g.strokeStyle = '#8a1c2a';
  g.lineWidth = 8;
  g.beginPath();
  g.moveTo(W * 0.5, Hh * 0.6);
  g.lineTo(W * 0.485, Hh * 0.67);
  g.lineTo(W * 0.515, Hh * 0.68);
  g.stroke();
  // mouth, slightly open with a hint of teeth
  g.fillStyle = '#3b1428';
  g.beginPath();
  g.ellipse(W * 0.5, Hh * 0.725, W * 0.075, Hh * 0.022, 0, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = deepBlue;
  g.lineWidth = 9;
  g.beginPath();
  g.moveTo(W * 0.42, Hh * 0.72);
  g.quadraticCurveTo(W * 0.5, Hh * 0.755, W * 0.585, Hh * 0.72);
  g.stroke();
  g.fillStyle = 'rgba(230,220,220,0.8)';
  g.fillRect(W * 0.47, Hh * 0.709, W * 0.06, Hh * 0.008);

  // bold blue graffiti lettering across the top
  g.save();
  g.lineJoin = 'round';
  g.lineCap = 'round';
  const graf = (color, lw, dx, dy) => {
    g.strokeStyle = color;
    g.lineWidth = lw;
    g.save();
    g.translate(dx, dy);
    // stylized wildstyle strokes suggesting letters, left to right
    const strokes = [
      [[0.04, 0.2], [0.1, 0.07], [0.14, 0.2], [0.1, 0.15], [0.2, 0.12]],
      [[0.2, 0.06], [0.22, 0.21], [0.27, 0.1], [0.31, 0.21], [0.33, 0.06]],
      [[0.37, 0.07], [0.36, 0.2], [0.43, 0.2], [0.42, 0.07], [0.37, 0.07]],
      [[0.47, 0.2], [0.49, 0.05], [0.55, 0.06], [0.5, 0.13], [0.56, 0.2]],
      [[0.6, 0.05], [0.6, 0.2], [0.66, 0.06], [0.66, 0.2]],
      [[0.71, 0.06], [0.7, 0.2], [0.77, 0.07], [0.8, 0.19], [0.86, 0.06], [0.9, 0.17]],
      [[0.9, 0.2], [0.96, 0.09], [0.93, 0.2]],
    ];
    for (const s of strokes) {
      g.beginPath();
      s.forEach(([x, y], i) => (i ? g.lineTo(W * x, Hh * y) : g.moveTo(W * x, Hh * y)));
      g.stroke();
    }
    // underline swash
    g.beginPath();
    g.moveTo(W * 0.06, Hh * 0.24);
    g.quadraticCurveTo(W * 0.3, Hh * 0.2, W * 0.5, Hh * 0.25);
    g.stroke();
  };
  graf('#6d2a5a', 40, 6, 8);   // dark magenta shadow
  graf('#3a3186', 34, 0, 0);
  graf('#2d3f9a', 18, -2, -2);
  g.restore();

  // right edge: blue horizontal bars
  g.strokeStyle = '#2b3490';
  g.lineWidth = 18;
  for (const [y, x0] of [[0.42, 0.86], [0.48, 0.84], [0.55, 0.87], [0.6, 0.85]]) {
    g.beginPath(); g.moveTo(W * x0, Hh * y); g.lineTo(W * 1.0, Hh * y); g.stroke();
  }

  // faint pink and white cursive script along the bottom
  g.save();
  g.font = 'italic 400 92px "Brush Script MT", "Segoe Script", "Comic Sans MS", cursive';
  g.lineWidth = 3;
  g.strokeStyle = 'rgba(236,170,200,0.75)';
  g.fillStyle = 'rgba(236,170,200,0.18)';
  g.translate(W * 0.36, Hh * 0.93);
  g.rotate(-0.04);
  g.strokeText('RED', 0, 0);
  g.fillText('RED', 0, 0);
  g.strokeStyle = 'rgba(245,210,225,0.6)';
  g.strokeText('RED', 150, 10);
  // looping swashes
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(-40, 20);
  g.bezierCurveTo(60, 60, 200, -30, 330, 20);
  g.bezierCurveTo(400, 50, 440, -10, 470, 10);
  g.stroke();
  g.restore();
  // left edge vertical pink script
  g.save();
  g.translate(W * 0.07, Hh * 0.3);
  g.rotate(Math.PI / 2);
  g.font = 'italic 400 64px "Brush Script MT", "Segoe Script", "Comic Sans MS", cursive';
  g.strokeStyle = 'rgba(232,150,190,0.7)';
  g.lineWidth = 3;
  g.strokeText('love', 0, 0);
  g.strokeText('you', 150, 6);
  g.restore();
  g.strokeStyle = 'rgba(232,150,190,0.55)';
  g.lineWidth = 4;
  g.beginPath();
  g.moveTo(W * 0.12, Hh * 0.36);
  g.quadraticCurveTo(W * 0.05, Hh * 0.55, W * 0.12, Hh * 0.78);
  g.stroke();

  // canvas weave
  for (let y = 0; y < Hh; y += 3) {
    g.fillStyle = 'rgba(0,0,0,0.035)';
    g.fillRect(0, y, W, 1);
  }
  for (let x = 0; x < W; x += 3) {
    g.fillStyle = 'rgba(255,255,255,0.03)';
    g.fillRect(x, 0, 1, Hh);
  }
  return c;
}

export function createRedPortraitPainting(THREE, opts = {}) {
  const H = helpers(THREE);
  const group = new THREE.Group();
  group.name = 'red-portrait-painting';
  // default matches the existing portrait-red-canvas in listening-room.js: 13.5 in x 17.5 in x 0.9 in
  const w = opts.width ?? inch(13.5);
  const h = opts.height ?? inch(17.5);
  const d = opts.depth ?? inch(0.9);
  const art = H.texFrom(portraitCanvas(H));
  const front = new THREE.MeshStandardMaterial({ map: art, color: art ? '#ffffff' : '#c8202a', roughness: 0.72 });
  const edgeCanvas = H.makeCanvas(64, 64);
  if (edgeCanvas) {
    const g = edgeCanvas.getContext('2d');
    g.fillStyle = '#b51d27';
    g.fillRect(0, 0, 64, 64);
    g.fillStyle = '#7a2a6a';
    g.fillRect(0, 0, 10, 64);
    g.fillRect(50, 30, 14, 34);
  }
  const edge = new THREE.MeshStandardMaterial({ map: H.texFrom(edgeCanvas), color: edgeCanvas ? '#ffffff' : '#b51d27', roughness: 0.8 });
  const back = new THREE.MeshStandardMaterial({ color: '#c9b89a', roughness: 0.9 });
  // BoxGeometry groups: +x, -x, +y, -y, +z, -z
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), [edge, edge, edge, edge, front, back]);
  mesh.name = 'red-portrait-canvas';
  mesh.castShadow = false;
  mesh.receiveShadow = true;
  group.add(mesh);
  function animate() {}
  group.userData = { canvas: mesh, size: { w, h, d } };
  return { group, animate, meta: DEVICE_META };
}

export default createGremlinFragranceSet;
