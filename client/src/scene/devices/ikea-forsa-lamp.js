// IKEA FORSA work lamp - nickel-plated architect lamp with dual spring arms,
// hemispherical dome shade, warm bulb + spotlight, and a black-and-white die charm.
// Pure ES module, zero imports. Units: total height ~1.55, base centered at origin on y = 0.

export const DEVICE_META = { id: 'ikea-forsa-lamp', title: 'IKEA FORSA Work Lamp', brand: 'IKEA', category: 'desk', setupGroup: 'DJ Setup', year: 2024, subFormat: 'Nickel-Plated Architect Lamp', notes: 'Chrome articulated spring-arm desk lamp with hemispherical dome shade, warm bulb glow, and black-and-white die keychain charm', dimensionsMm: { w: 150, d: 350, h: 480 }, accentColor: '#d9dde2' };

export function createDeviceModel(THREE) {
  const group = new THREE.Group();
  group.name = 'ikea-forsa-lamp';
  const lamp = new THREE.Group();
  lamp.name = 'forsa-assembly';
  lamp.rotation.y = Math.PI / 2;
  group.add(lamp);

  // ---------- helpers ----------
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const UP = V(0, 1, 0);
  const ZAX = V(0, 0, 1);

  function canvasTexture(w, h, draw, srgb = true) {
    if (typeof document === 'undefined') return null;
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return t;
  }

  // Studio-style equirect environment so polished chrome reads bright and reflective
  // even when the host scene has no environment map.
  const envTex = canvasTexture(512, 256, (g, w, h) => {
    const grd = g.createLinearGradient(0, 0, 0, h);
    grd.addColorStop(0.0, '#ffffff');
    grd.addColorStop(0.22, '#f2f4f7');
    grd.addColorStop(0.40, '#b9c1cb');
    grd.addColorStop(0.485, '#5c636d');
    grd.addColorStop(0.515, '#2e3238');
    grd.addColorStop(0.62, '#5a544c');
    grd.addColorStop(0.80, '#3d3832');
    grd.addColorStop(1.0, '#262320');
    g.fillStyle = grd; g.fillRect(0, 0, w, h);
    // softboxes
    g.fillStyle = 'rgba(255,255,255,0.95)';
    g.fillRect(40, 18, 90, 70);
    g.fillRect(300, 30, 60, 80);
    g.fillStyle = 'rgba(255,244,225,0.85)';
    g.fillRect(190, 60, 30, 55);
    // dark flags for chrome contrast bands
    g.fillStyle = 'rgba(25,27,32,0.75)';
    g.fillRect(140, 70, 22, 60);
    g.fillRect(395, 55, 28, 70);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(0, 150, w, 6);
  });
  if (envTex) envTex.mapping = THREE.EquirectangularReflectionMapping;

  const chrome = new THREE.MeshStandardMaterial({ color: 0xe6eaf0, metalness: 0.88, roughness: 0.16, envMap: envTex, envMapIntensity: 1.35 });
  const chromeSoft = new THREE.MeshStandardMaterial({ color: 0xdfe3e9, metalness: 0.88, roughness: 0.24, envMap: envTex, envMapIntensity: 1.05 });
  const springMat = new THREE.MeshStandardMaterial({ color: 0xe9edf2, metalness: 0.9, roughness: 0.2, envMap: envTex, envMapIntensity: 1.1 });
  const darkSteel = new THREE.MeshStandardMaterial({ color: 0x8d9299, metalness: 0.85, roughness: 0.3, envMap: envTex, envMapIntensity: 0.9 });
  const innerWhite = new THREE.MeshStandardMaterial({ color: 0xf6f3ec, metalness: 0.0, roughness: 0.45, side: THREE.DoubleSide });
  const cordMat = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.85, metalness: 0.0 });
  const dieBlack = new THREE.MeshStandardMaterial({ color: 0x0d0d0f, roughness: 0.28, metalness: 0.05 });
  const pipWhite = new THREE.MeshStandardMaterial({ color: 0xf4f4f2, roughness: 0.4, metalness: 0.0 });
  const brass = new THREE.MeshStandardMaterial({ color: 0xd8b25a, metalness: 0.9, roughness: 0.3, envMap: envTex, envMapIntensity: 1.0 });

  function add(parent, geo, mat, name) {
    const m = new THREE.Mesh(geo, mat);
    if (name) m.name = name;
    m.castShadow = true; m.receiveShadow = true;
    parent.add(m);
    return m;
  }

  // cylinder/rod between two points (axis = +Y)
  function rod(parent, a, b, r, mat, name, r2 = r, seg = 20) {
    const len = a.distanceTo(b);
    const m = add(parent, new THREE.CylinderGeometry(r2, r, len, seg), mat, name);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize());
    return m;
  }
  // flat bar (box) between two points, thickness along Z
  function flatBar(parent, a, b, width, thick, z, mat, name) {
    const len = a.distanceTo(b);
    const m = add(parent, new THREE.BoxGeometry(width, len, thick), mat, name);
    m.position.copy(a).add(b).multiplyScalar(0.5);
    m.position.z += z;
    const dir = b.clone().sub(a).normalize();
    m.quaternion.setFromUnitVectors(UP, dir);
    return m;
  }
  // pin along Z
  function pinZ(parent, p, r, len, mat, name, seg = 24) {
    const m = add(parent, new THREE.CylinderGeometry(r, r, len, seg), mat, name);
    m.rotation.x = Math.PI / 2;
    m.position.copy(p);
    return m;
  }
  // knurled knob on the Z axis at point p (outer side sign)
  function knurlKnob(parent, p, r, len, name) {
    const k = add(parent, new THREE.CylinderGeometry(r, r * 0.96, len, 28), chromeSoft, name);
    k.rotation.x = Math.PI / 2;
    k.position.copy(p);
    const ridges = 18;
    for (let i = 0; i < ridges; i++) {
      const a = (i / ridges) * Math.PI * 2;
      const rg = add(parent, new THREE.BoxGeometry(r * 0.16, r * 0.16, len * 0.92), chrome, name + '-ridge');
      rg.position.set(p.x + Math.cos(a) * r, p.y + Math.sin(a) * r, p.z);
      rg.rotation.z = a;
    }
    const cap = add(parent, new THREE.SphereGeometry(r * 0.98, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), chrome, name + '-cap');
    cap.rotation.x = p.z > 0 ? Math.PI / 2 : -Math.PI / 2;
    cap.position.set(p.x, p.y, p.z + Math.sign(p.z || 1) * len / 2);
    return k;
  }

  // helical spring (extension spring) between a and b with hook loops at both ends
  class Helix extends THREE.Curve {
    constructor(len, radius, turns) { super(); this.len = len; this.radius = radius; this.turns = turns; }
    getPoint(t, target = new THREE.Vector3()) {
      const a = t * this.turns * Math.PI * 2;
      return target.set(Math.cos(a) * this.radius, t * this.len, Math.sin(a) * this.radius);
    }
  }
  function spring(parent, a, b, coilR, wireR, turns, name) {
    const dir = b.clone().sub(a);
    const total = dir.length();
    const hookLen = coilR * 1.6;
    const coilLen = Math.max(0.01, total - hookLen * 2);
    const n = dir.clone().normalize();
    const g = new THREE.Group();
    g.name = name;
    g.position.copy(a);
    g.quaternion.setFromUnitVectors(UP, n);
    parent.add(g);
    const coil = add(g, new THREE.TubeGeometry(new Helix(coilLen, coilR, turns), Math.round(turns * 10), wireR, 6, false), springMat, name + '-coil');
    coil.position.y = hookLen;
    // hook loops (open rings) at both ends, in the plane of the spring axis
    for (const [yy, flip] of [[hookLen * 0.5, 1], [hookLen * 1.5 + coilLen, -1]]) {
      const hook = add(g, new THREE.TorusGeometry(hookLen * 0.5, wireR, 6, 18, Math.PI * 1.6), springMat, name + '-hook');
      hook.rotation.y = Math.PI / 2;
      hook.rotation.x = flip > 0 ? 0 : Math.PI;
      hook.position.set(0, yy, 0);
    }
    return g;
  }

  function tube(parent, pts, r, mat, name, tubular = 64) {
    const curve = new THREE.CatmullRomCurve3(pts.map(p => (p.isVector3 ? p : V(...p))));
    return add(parent, new THREE.TubeGeometry(curve, tubular, r, 8, false), mat, name);
  }

  // ---------- key points (lamp plane = XY, hinge axes along Z) ----------
  const P0 = V(0.0, 0.075, 0);      // base pivot
  const P1 = V(0.035, 0.80, 0);     // elbow
  const P2 = V(-0.50, 1.20, 0);     // head joint
  const lowerDir = P1.clone().sub(P0).normalize();
  const upperDir = P2.clone().sub(P1).normalize();

  // ---------- base ----------
  const baseProfile = [
    [0.000, 0.000], [0.222, 0.000], [0.236, 0.004], [0.241, 0.012], [0.241, 0.022],
    [0.236, 0.030], [0.226, 0.034], [0.222, 0.036], [0.216, 0.041], [0.200, 0.045],
    [0.160, 0.050], [0.110, 0.053], [0.060, 0.055], [0.034, 0.057], [0.000, 0.057],
  ].map(([r, y]) => new THREE.Vector2(r, y));
  add(group, new THREE.LatheGeometry(baseProfile, 96), chrome, 'base-disc');
  // felt pad underneath hint (thin dark ring at the very bottom edge)
  const pad = add(group, new THREE.CylinderGeometry(0.222, 0.222, 0.002, 64), new THREE.MeshStandardMaterial({ color: 0x2a2a2a, roughness: 0.95 }), 'base-felt');
  pad.position.y = 0.001;
  // stem collar rising from the base, slightly off-center toward the arm
  const collar = add(group, new THREE.CylinderGeometry(0.024, 0.03, 0.05, 32), chrome, 'base-collar');
  collar.position.set(0.0, 0.075, 0);
  const collarRing = add(group, new THREE.TorusGeometry(0.028, 0.004, 10, 36), chromeSoft, 'base-collar-ring');
  collarRing.rotation.x = Math.PI / 2;
  collarRing.position.set(0, 0.058, 0);

  // ---------- base hinge bracket ----------
  // two small chrome cheek plates + pivot pin with knobs
  for (const s of [-1, 1]) {
    const cheek = add(group, new THREE.BoxGeometry(0.05, 0.07, 0.007), chrome, 'base-bracket');
    cheek.position.set(0.0, 0.085, s * 0.03);
    const top = add(group, new THREE.CylinderGeometry(0.025, 0.025, 0.007, 24), chrome, 'base-bracket-round');
    top.rotation.x = Math.PI / 2;
    top.position.set(0.0, 0.075, s * 0.03);
  }
  pinZ(group, P0, 0.008, 0.15, chromeSoft, 'base-pivot-pin');
  for (const s of [-1, 1]) {
    const nut = add(group, new THREE.CylinderGeometry(0.013, 0.013, 0.012, 6), chrome, 'base-pivot-nut');
    nut.rotation.x = Math.PI / 2;
    nut.position.set(P0.x, P0.y, s * 0.078);
  }

  // ---------- lower arm: two flat chrome bars ----------
  const lowerStart = P0.clone().addScaledVector(lowerDir, 0.02);
  const lowerEnd = P1.clone().addScaledVector(lowerDir, -0.01);
  const BAR_Z = 0.036;
  for (const s of [-1, 1]) {
    flatBar(group, lowerStart, lowerEnd, 0.03, 0.006, s * BAR_Z, chrome, 'lower-bar');
    // rounded ends
    for (const p of [lowerStart, lowerEnd]) {
      const e = add(group, new THREE.CylinderGeometry(0.015, 0.015, 0.006, 20), chrome, 'lower-bar-end');
      e.rotation.x = Math.PI / 2;
      e.position.set(p.x, p.y, s * BAR_Z);
    }
  }
  // two exposed coiled tension springs between the bars, lower half of the arm
  const sprA0 = P0.clone().addScaledVector(lowerDir, 0.07);
  const sprA1 = P0.clone().addScaledVector(lowerDir, 0.40);
  for (const s of [-1, 1]) {
    const off = V(0, 0, s * 0.014);
    spring(group, sprA0.clone().add(off), sprA1.clone().add(off), 0.0115, 0.0026, 34, 'lower-spring');
  }
  // spring anchor cross pins
  for (const p of [sprA0, sprA1]) {
    pinZ(group, p, 0.0045, 0.07, chromeSoft, 'spring-anchor-pin');
  }
  // small cross brace midway up the lower arm
  {
    const mid = P0.clone().addScaledVector(lowerDir, 0.52);
    pinZ(group, mid, 0.004, 0.072, chromeSoft, 'lower-cross-pin');
  }

  // ---------- elbow joint ----------
  const elbow = new THREE.Group();
  elbow.name = 'elbow-joint';
  group.add(elbow);
  // central hinge block
  const eblock = add(elbow, new THREE.BoxGeometry(0.06, 0.07, 0.062), chrome, 'elbow-block');
  eblock.position.copy(P1);
  for (const s of [-1, 1]) {
    const disc = add(elbow, new THREE.CylinderGeometry(0.034, 0.034, 0.008, 32), chrome, 'elbow-disc');
    disc.rotation.x = Math.PI / 2;
    disc.position.set(P1.x, P1.y, s * 0.034);
  }
  pinZ(elbow, P1, 0.009, 0.12, chromeSoft, 'elbow-pin');
  // tension wingnut / knurled collar on the +Z side
  knurlKnob(elbow, V(P1.x, P1.y, 0.072), 0.017, 0.022, 'elbow-knob');
  {
    const nut = add(elbow, new THREE.CylinderGeometry(0.014, 0.014, 0.012, 6), chrome, 'elbow-nut');
    nut.rotation.x = Math.PI / 2;
    nut.position.set(P1.x, P1.y, -0.066);
  }

  // die keychain hanging from a small ring on the -Z side of the elbow
  const charm = new THREE.Group();
  charm.name = 'die-keychain';
  charm.position.set(P1.x - 0.005, P1.y - 0.03, -0.05);
  group.add(charm);
  {
    const ring = add(charm, new THREE.TorusGeometry(0.017, 0.0028, 8, 28), chromeSoft, 'charm-ring');
    ring.position.set(0, -0.012, -0.012);
    ring.rotation.y = Math.PI / 2;
    // connector link
    const link = add(charm, new THREE.TorusGeometry(0.008, 0.0022, 8, 20), chromeSoft, 'charm-link');
    link.position.set(0, -0.034, -0.014);
    // swivel clasp
    const clasp = add(charm, new THREE.CylinderGeometry(0.005, 0.006, 0.022, 14), chromeSoft, 'charm-clasp');
    clasp.position.set(0, -0.052, -0.014);
    const eyelet = add(charm, new THREE.TorusGeometry(0.005, 0.0018, 6, 16), chromeSoft, 'charm-eyelet');
    eyelet.position.set(0, -0.066, -0.014);
  }
  const diePivot = new THREE.Group();
  diePivot.position.set(0, -0.07, -0.014);
  charm.add(diePivot);
  const DIE = 0.064;
  {
    const die = add(diePivot, new THREE.BoxGeometry(DIE, DIE, DIE), dieBlack, 'die');
    die.position.set(0, -DIE / 2 - 0.004, 0);
    // rounded-ish edges via small corner spheres omitted; add pip loop on top corner
    const loop = add(diePivot, new THREE.TorusGeometry(0.005, 0.0016, 6, 14), chromeSoft, 'die-loop');
    loop.position.set(0, -0.002, 0);
    const cy = -DIE / 2 - 0.004;
    const pipR = DIE * 0.085;
    const d = DIE * 0.25;
    const h = DIE / 2 + 0.0006;
    const faces = {
      front: [[-d, d], [d, -d]],            // 2
      back: [[-d, d], [0, 0], [d, -d], [-d, -d], [d, d]], // 5
      right: [[-d, d], [d, d], [-d, 0], [d, 0], [-d, -d], [d, -d]], // 6
      left: [[0, 0]],                      // 1
      top: [[-d, d], [0, 0], [d, -d]],     // 3
      bottom: [[-d, d], [d, d], [-d, -d], [d, -d]], // 4
    };
    const place = (face, u, v) => {
      const pip = add(diePivot, new THREE.CylinderGeometry(pipR, pipR, 0.0016, 14), pipWhite, 'die-pip');
      if (face === 'front') { pip.rotation.x = Math.PI / 2; pip.position.set(u, cy + v, h); }
      if (face === 'back') { pip.rotation.x = Math.PI / 2; pip.position.set(-u, cy + v, -h); }
      if (face === 'right') { pip.rotation.z = Math.PI / 2; pip.position.set(h, cy + v, -u); }
      if (face === 'left') { pip.rotation.z = Math.PI / 2; pip.position.set(-h, cy + v, u); }
      if (face === 'top') { pip.position.set(u, cy + h, -v); }
      if (face === 'bottom') { pip.position.set(u, cy - h, v); }
    };
    for (const f of Object.keys(faces)) for (const [u, v] of faces[f]) place(f, u, v);
    diePivot.rotation.set(0.25, 0.6, 0.08);
  }

  // ---------- upper arm: dual bars (round rods) ----------
  const upStart = P1.clone().addScaledVector(upperDir, 0.03);
  const upEnd = P2.clone().addScaledVector(upperDir, -0.02);
  // perpendicular in XY
  const upPerp = V(-upperDir.y, upperDir.x, 0);
  const UP_OFF = 0.022;
  for (const s of [-1, 1]) {
    const o = upPerp.clone().multiplyScalar(s * UP_OFF);
    rod(group, upStart.clone().add(o), upEnd.clone().add(o), 0.0085, chrome, 'upper-rod', 0.0085, 20);
    for (const p of [upStart, upEnd]) {
      const cap = add(group, new THREE.SphereGeometry(0.0088, 14, 10), chrome, 'upper-rod-end');
      cap.position.copy(p).add(o);
    }
  }
  // upper arm springs: two shorter exposed springs near the elbow end, between rods
  {
    const s0 = P1.clone().addScaledVector(upperDir, 0.08);
    const s1 = P1.clone().addScaledVector(upperDir, 0.30);
    for (const s of [-1, 1]) {
      spring(group, s0.clone().add(V(0, 0, s * 0.0115)), s1.clone().add(V(0, 0, s * 0.0115)), 0.0095, 0.0023, 22, 'upper-spring');
    }
    // anchor pins across Z
    pinZ(group, s0, 0.004, 0.06, chromeSoft, 'upper-spring-pin');
    pinZ(group, s1, 0.004, 0.06, chromeSoft, 'upper-spring-pin');
    // second spring alongside (offset along the perpendicular)
    const o2 = upPerp.clone().multiplyScalar(0.0);
    void o2;
  }
  // upper arm side tension brackets at the elbow: small plates linking rods to elbow pin
  for (const s of [-1, 1]) {
    const plate = add(group, new THREE.BoxGeometry(0.05, 0.03, 0.005), chrome, 'upper-bracket');
    plate.position.copy(P1).addScaledVector(upperDir, 0.035);
    plate.position.z = s * 0.03;
    plate.quaternion.setFromUnitVectors(V(1, 0, 0), upperDir);
  }
  // cross pins along the upper arm
  for (const t of [0.45, 0.85]) {
    const p = P1.clone().lerp(P2, t);
    pinZ(group, p, 0.0038, 0.05, chromeSoft, 'upper-cross-pin', 14);
  }

  // ---------- head joint & shade ----------
  const head = new THREE.Group();
  head.name = 'head-joint';
  group.add(head);
  {
    const hb = add(head, new THREE.CylinderGeometry(0.03, 0.03, 0.07, 32), chrome, 'head-block');
    hb.rotation.x = Math.PI / 2;
    hb.position.copy(P2);
    pinZ(head, P2, 0.006, 0.1, chromeSoft, 'head-pin', 16);
    for (const s of [-1, 1]) {
      const screw = add(head, new THREE.CylinderGeometry(0.010, 0.010, 0.008, 20), chromeSoft, 'head-screw');
      screw.rotation.x = Math.PI / 2;
      screw.position.set(P2.x, P2.y, s * 0.052);
    }
  }

  // shade: tilted so the opening faces down and slightly toward -X (left)
  const shade = new THREE.Group();
  shade.name = 'dome-shade';
  group.add(shade);
  const SHADE_R = 0.215;
  // neck from head joint to shade side
  const shadeCenter = V(-0.70, 1.25, 0.0);
  shade.position.copy(shadeCenter);
  const tilt = 0.42; // radians, opening toward -X
  shade.rotation.z = -tilt;
  {
    // neck cylinder between P2 and the shade's side
    const attach = shadeCenter.clone().add(V(0.20, 0.02, 0));
    rod(group, P2.clone().add(V(-0.02, 0.0, 0)), attach, 0.024, chrome, 'shade-neck', 0.028, 32);
    const neckRing = add(group, new THREE.TorusGeometry(0.029, 0.004, 10, 32), chromeSoft, 'shade-neck-ring');
    neckRing.position.copy(attach);
    neckRing.quaternion.setFromUnitVectors(ZAX, attach.clone().sub(P2).normalize());
  }

  // dome shell (slightly more than hemisphere, rolled rim)
  const domeProfile = [];
  const arcSteps = 40;
  const maxPhi = Math.PI * 0.53;
  for (let i = 0; i <= arcSteps; i++) {
    const phi = (i / arcSteps) * maxPhi;
    domeProfile.push(new THREE.Vector2(Math.sin(phi) * SHADE_R, Math.cos(phi) * SHADE_R));
  }
  // rolled rim
  const rimC = domeProfile[domeProfile.length - 1].clone();
  for (let i = 1; i <= 8; i++) {
    const a = (i / 8) * Math.PI;
    domeProfile.push(new THREE.Vector2(rimC.x + 0.006 * Math.sin(a) + 0.002, rimC.y - 0.006 * (1 - Math.cos(a))));
  }
  const domeGeo = new THREE.LatheGeometry(domeProfile, 96);
  domeGeo.computeVertexNormals();
  { const n = domeGeo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); const idx = domeGeo.index; if (idx) { for (let i = 0; i < idx.count; i += 3) { const t = idx.getX(i + 1); idx.setX(i + 1, idx.getX(i + 2)); idx.setX(i + 2, t); } idx.needsUpdate = true; } }
  const dome = add(shade, domeGeo, chrome, 'dome-shell');
  const domeChrome = chrome.clone();
  domeChrome.side = THREE.DoubleSide; // solid dome from underneath as well as outside
  dome.material = domeChrome;
  // white reflective inner lining
  const innerProfile = [];
  for (let i = 0; i <= arcSteps; i++) {
    const phi = (i / arcSteps) * maxPhi;
    innerProfile.push(new THREE.Vector2(Math.sin(phi) * (SHADE_R - 0.004), Math.cos(phi) * (SHADE_R - 0.004)));
  }
  add(shade, new THREE.LatheGeometry(innerProfile, 96), innerWhite, 'dome-inner-lining');

  // ventilated cap collar at the top of the dome
  const capY = SHADE_R;
  const capCollar = add(shade, new THREE.CylinderGeometry(0.04, 0.046, 0.022, 40), chromeSoft, 'top-cap-collar');
  capCollar.position.y = capY + 0.004;
  const capTop = add(shade, new THREE.SphereGeometry(0.04, 32, 12, 0, Math.PI * 2, 0, Math.PI / 2), chrome, 'top-cap');
  capTop.scale.y = 0.45;
  capTop.position.y = capY + 0.015;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const vent = add(shade, new THREE.BoxGeometry(0.012, 0.006, 0.003), darkSteel, 'vent-slot');
    vent.position.set(Math.cos(a) * 0.043, capY + 0.004, Math.sin(a) * 0.043);
    vent.rotation.y = -a;
  }

  // bulb inside the dome
  const bulbMat = new THREE.MeshStandardMaterial({ color: 0xfff6e0, emissive: 0xffe4a8, emissiveIntensity: 2.2, roughness: 0.3, metalness: 0.0 });
  const bulb = add(shade, new THREE.SphereGeometry(0.055, 32, 24), bulbMat, 'bulb');
  bulb.scale.set(1, 1.25, 1);
  bulb.position.y = 0.06;
  const bulbNeck = add(shade, new THREE.CylinderGeometry(0.022, 0.026, 0.05, 20), chromeSoft, 'bulb-socket');
  bulbNeck.position.y = 0.15;
  // glowing opening disc (inner light pool) just inside the rim
  const glowMat = new THREE.MeshStandardMaterial({ color: 0xfff1cf, emissive: 0xffe4a8, emissiveIntensity: 1.4, roughness: 0.6, side: THREE.DoubleSide, transparent: true, opacity: 0.0, depthWrite: false });
  void glowMat;

  // pull chain with textured ball
  const chainTop = V(0.0, -0.02, 0.0);
  const chain = new THREE.Group();
  chain.name = 'pull-chain';
  shade.add(chain);
  const CHAIN_LEN = 0.20;
  const beads = 16;
  for (let i = 0; i < beads; i++) {
    const b = add(chain, new THREE.SphereGeometry(0.0038, 8, 6), brass, 'chain-bead');
    b.scale.set(1, 1.35, 1);
    b.position.set(SHADE_R * 0.55, chainTop.y - (i / beads) * CHAIN_LEN, 0.0);
  }
  const pullBall = add(chain, new THREE.SphereGeometry(0.013, 20, 14), brass, 'pull-ball');
  pullBall.position.set(SHADE_R * 0.55, chainTop.y - CHAIN_LEN - 0.012, 0);
  // little side bracket holding the chain near the rim
  const chainBracket = add(shade, new THREE.CylinderGeometry(0.006, 0.006, 0.012, 12), chromeSoft, 'chain-bracket');
  chainBracket.position.set(SHADE_R * 0.55, 0.0, 0);

  // light
  const spot = new THREE.SpotLight(0xffd9a0, 6.0, 6, Math.PI / 3.2, 0.55, 1.4);
  spot.name = 'lamp-spot';
  spot.position.set(0, 0.05, 0);
  spot.castShadow = true;
  const isMobLamp = typeof window !== 'undefined' && (/iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth <= 820);
    spot.shadow.mapSize.set(isMobLamp ? 512 : 1024, isMobLamp ? 512 : 1024);
  spot.shadow.bias = -0.0008;
  shade.add(spot);
  const spotTarget = new THREE.Object3D();
  spotTarget.position.set(0, -1.5, 0);
  shade.add(spotTarget);
  spot.target = spotTarget;
  const point = new THREE.PointLight(0xffd9a0, 0.6, 1.6, 1.6);
  point.position.set(0, 0.02, 0);
  shade.add(point);

  // ---------- black fabric-braided cord ----------
  // runs from base up along lower arm, loops at elbow, along upper arm, loops near head, and exits upward
  const cordPts = [
    [0.012, 0.056, 0.058],
    [0.018, 0.25, 0.056],
    [0.03, 0.50, 0.054],
    [0.045, 0.72, 0.052],
    [0.075, 0.815, 0.05],
    [0.07, 0.86, 0.05],
    [0.02, 0.875, 0.05],
    [-0.08, 0.945, 0.05],
    [-0.25, 1.065, 0.05],
    [-0.42, 1.19, 0.05],
    [-0.50, 1.27, 0.048],
    [-0.525, 1.34, 0.04],
    // Cord ends at the head joint beside the shade neck. It never continues up through the dome top.
    [-0.545, 1.30, 0.03],
  ];
  tube(group, cordPts, 0.0052, cordMat, 'braided-cord', 160);
  // cord clip near base
  {
    const clip = add(group, new THREE.TorusGeometry(0.009, 0.0022, 6, 16), chromeSoft, 'cord-clip');
    clip.position.set(0.02, 0.30, 0.05);
  }

  for (const c of [...group.children]) if (c !== lamp) lamp.add(c);

  // ---------- state / animation ----------
  let lampOn = true;
  let level = 1; // smoothed 0..1
  const ON_EMISSIVE = 2.2;
  const ON_SPOT = 6.0;
  const ON_POINT = 0.6;

  function applyLevel() {
    bulbMat.emissiveIntensity = ON_EMISSIVE * level;
    bulbMat.color.setHex(level > 0.02 ? 0xfff6e0 : 0xd9d4c8);
    spot.intensity = ON_SPOT * level;
    point.intensity = ON_POINT * level;
    spot.visible = level > 0.001;
    point.visible = level > 0.001;
  }
  applyLevel();

  function setLampOn(isOn) {
    lampOn = !!isOn;
  }

  let lastT = null;
  function animate(timeSec, isActive) {
    const t = typeof timeSec === 'number' ? timeSec : 0;
    const dt = lastT === null ? 0.016 : Math.min(0.1, Math.max(0, t - lastT));
    lastT = t;
    const target = lampOn ? 1 : 0;
    const k = 1 - Math.exp(-dt * 7);
    level += (target - level) * k;
    if (Math.abs(target - level) < 0.002) level = target;
    applyLevel();
    // gentle sway of the hanging die and pull chain
    const sway = isActive ? 1 : 0.35;
    diePivot.rotation.z = 0.08 + Math.sin(t * 1.3) * 0.05 * sway;
    diePivot.rotation.y = 0.6 + Math.sin(t * 0.9 + 1.0) * 0.12 * sway;
    charm.rotation.z = Math.sin(t * 1.1) * 0.025 * sway;
    chain.rotation.x = Math.sin(t * 1.6 + 0.4) * 0.03 * sway;
    chain.rotation.z = Math.sin(t * 1.2) * 0.025 * sway;
  }

  group.userData.deviceMeta = DEVICE_META;
  group.userData.setLampOn = setLampOn;

  return { group, animate, setLampOn };
}

export default createDeviceModel;
