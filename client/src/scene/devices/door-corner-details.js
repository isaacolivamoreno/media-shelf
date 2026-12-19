// Door and closet corner details for the listening room, modeled on Isaac's photo of the corner.
// Pure browser ES module, zero imports. Three.js is passed in by the caller.
// Scale: 1 unit = 35 in (0.889 m), same as listening-room.js.
//
// Room planes this module targets (from listening-room.js):
//   door/shelf wall (left wall) at x = LEFT_X = -2.35, facing +X into the room
//   back wall (DJ desk wall)  at z = BACK_Z = -0.62, facing +Z into the room
//   floor y = 0, ceiling y = 2.75
// The corner where they meet is (x = -2.35, z = -0.62).
//
// Local convention for the door builders: built facing +Z, standing on y = 0,
// width along local X. Placed on the left wall with rotation.y = Math.PI / 2,
// so local +X points toward -Z (toward the back-wall corner, screen right when
// looking at the door wall), exactly like the existing bedroom door.

const IN = 1.8 / 63;
const inch = (v) => v * IN;

export const DOOR_CORNER_LAYOUT = {
  leftWallX: -2.35,
  backWallZ: -0.62,
  ceilingY: 2.75,
  entryDoor: { centerZ: 1.5, widthIn: 32, heightIn: 80 },
  closetDoor: { centerZ: 0.1714, widthIn: 26, heightIn: 80 },
  wallMirrorZ: 0.793,
  doorWallYaw: Math.PI / 2,
};

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function toTexture(THREE, canvas) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

let THREE = null;

function add(parent, mesh, name) {
  mesh.name = name;
  parent.add(mesh);
  return mesh;
}

function box(parent, w, h, d, mat, x, y, z, name) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  return add(parent, m, name);
}

function roundedRect(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  r = Math.min(r, w / 2, h / 2);
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r);
  s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h);
  s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r);
  s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

// ---------------------------------------------------------------- textures

function lightWoodCanvas(seed = 7, base = '#d9b98c') {
  const W = 256, H = 512;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  g.fillStyle = base;
  g.fillRect(0, 0, W, H);
  const rnd = rng(seed);
  for (let i = 0; i < 90; i++) {
    const x = rnd() * W;
    g.strokeStyle = rnd() > 0.5 ? 'rgba(150, 108, 62, 0.16)' : 'rgba(255, 236, 204, 0.18)';
    g.lineWidth = 0.6 + rnd() * 2.2;
    g.beginPath();
    g.moveTo(x, 0);
    g.bezierCurveTo(x + (rnd() - 0.5) * 18, H * 0.33, x + (rnd() - 0.5) * 18, H * 0.66, x + (rnd() - 0.5) * 10, H);
    g.stroke();
  }
  return c;
}

function weatheredWoodCanvas(seed = 11) {
  const W = 256, H = 256;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  g.fillStyle = '#4a3a2d';
  g.fillRect(0, 0, W, H);
  const rnd = rng(seed);
  for (let i = 0; i < 160; i++) {
    const y = rnd() * H;
    const shade = rnd();
    g.strokeStyle = shade > 0.66 ? 'rgba(120, 100, 80, 0.35)' : shade > 0.33 ? 'rgba(28, 20, 14, 0.4)' : 'rgba(92, 76, 60, 0.3)';
    g.lineWidth = 0.5 + rnd() * 2.4;
    g.beginPath();
    g.moveTo(0, y);
    g.bezierCurveTo(W * 0.3, y + (rnd() - 0.5) * 8, W * 0.7, y + (rnd() - 0.5) * 8, W, y + (rnd() - 0.5) * 4);
    g.stroke();
  }
  // worn grey patches and scuffs
  for (let i = 0; i < 26; i++) {
    g.fillStyle = 'rgba(150, 142, 130, ' + (0.05 + rnd() * 0.12).toFixed(3) + ')';
    g.beginPath();
    g.ellipse(rnd() * W, rnd() * H, 6 + rnd() * 22, 2 + rnd() * 6, 0, 0, Math.PI * 2);
    g.fill();
  }
  for (let i = 0; i < 18; i++) {
    g.strokeStyle = 'rgba(18, 12, 8, 0.45)';
    g.lineWidth = 0.8;
    const x = rnd() * W, y = rnd() * H;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + (rnd() - 0.5) * 40, y + (rnd() - 0.5) * 6);
    g.stroke();
  }
  return c;
}

function mirrorGlassCanvas(kind) {
  // Painted reflection so the glass reads as a mirror without an environment map:
  // greige opposite wall, pale ceiling band, warm floor band, soft diagonal sheen.
  const W = 256, H = 512;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const wall = g.createLinearGradient(0, 0, W, H);
  wall.addColorStop(0, '#d9d3ca');
  wall.addColorStop(0.5, '#c8c1b6');
  wall.addColorStop(1, '#b8b0a4');
  g.fillStyle = wall;
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#eeece8';
  g.fillRect(0, 0, W, H * 0.07);
  // reflected doorway / furniture hints
  g.fillStyle = 'rgba(244, 242, 238, 0.75)';
  if (kind === 'tall') {
    g.fillRect(W * 0.58, H * 0.12, W * 0.3, H * 0.5);
    g.fillStyle = 'rgba(40, 60, 110, 0.45)';
    g.fillRect(W * 0.66, H * 0.15, W * 0.14, H * 0.08);
    g.fillStyle = 'rgba(250, 250, 248, 0.8)';
    g.fillRect(W * 0.66, H * 0.25, W * 0.14, H * 0.1);
    g.fillStyle = 'rgba(60, 50, 44, 0.35)';
    g.fillRect(W * 0.08, H * 0.62, W * 0.42, H * 0.14);
  } else {
    g.fillStyle = 'rgba(242, 240, 236, 0.8)';
    g.fillRect(W * 0.1, H * 0.2, W * 0.32, H * 0.62);
    g.fillStyle = 'rgba(242, 240, 236, 0.8)';
    g.fillRect(W * 0.6, H * 0.2, W * 0.3, H * 0.62);
  }
  const floorY = kind === 'tall' ? H * 0.74 : H * 0.9;
  g.fillStyle = '#b27a45';
  g.fillRect(0, floorY, W, H - floorY);
  g.strokeStyle = 'rgba(80, 48, 22, 0.25)';
  for (let y = floorY + 6; y < H; y += 9) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(W, y + 3);
    g.stroke();
  }
  const sheen = g.createLinearGradient(0, H, W, 0);
  sheen.addColorStop(0, 'rgba(255,255,255,0)');
  sheen.addColorStop(0.45, 'rgba(255,255,255,0.05)');
  sheen.addColorStop(0.55, 'rgba(255,255,255,0.28)');
  sheen.addColorStop(0.62, 'rgba(255,255,255,0.05)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = sheen;
  g.fillRect(0, 0, W, H);
  return c;
}

function decemberCalendarCanvas() {
  // Open two-page spiral wall calendar: indigo starry pond art on top, white December grid below.
  const W = 440, H = 640;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const topH = 290;
  const sky = g.createLinearGradient(0, 0, W, topH);
  sky.addColorStop(0, '#1d2f78');
  sky.addColorStop(0.45, '#23398e');
  sky.addColorStop(1, '#2b3f8f');
  g.fillStyle = sky;
  g.fillRect(0, 0, W, topH);
  // swirling strokes like the painted night sky
  const rnd = rng(23);
  for (let i = 0; i < 46; i++) {
    g.strokeStyle = rnd() > 0.5 ? 'rgba(92, 120, 200, 0.28)' : 'rgba(16, 24, 70, 0.3)';
    g.lineWidth = 3 + rnd() * 9;
    const x = rnd() * W, y = rnd() * topH;
    g.beginPath();
    g.arc(x, y, 20 + rnd() * 60, rnd() * 6, rnd() * 6 + 2.2);
    g.stroke();
  }
  // pale lily pads / moon reflections scattered over the pond
  const pads = [
    [70, 210, 34, 20, -0.3], [150, 236, 40, 22, 0.1], [250, 222, 36, 19, -0.15], [350, 238, 38, 20, 0.2],
    [395, 180, 26, 15, -0.4], [40, 150, 22, 13, 0.3], [120, 170, 24, 14, 0.1], [215, 160, 20, 12, -0.2],
    [300, 180, 26, 14, 0.25], [180, 120, 16, 10, 0], [330, 110, 18, 10, 0.3],
  ];
  for (const [x, y, rx, ry, rot] of pads) {
    g.fillStyle = 'rgba(226, 222, 214, 0.9)';
    g.beginPath();
    g.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = 'rgba(190, 120, 120, 0.55)';
    g.beginPath();
    g.ellipse(x + rx * 0.2, y, rx * 0.25, ry * 0.25, rot, 0, Math.PI * 2);
    g.fill();
  }
  // the dark-haired figure resting among the pads, upper middle
  g.fillStyle = '#141a3a';
  g.beginPath();
  g.ellipse(232, 92, 40, 46, 0.1, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#e9d3c2';
  g.beginPath();
  g.ellipse(236, 118, 20, 24, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#1b2350';
  g.beginPath();
  g.ellipse(226, 160, 44, 26, -0.2, 0, Math.PI * 2);
  g.fill();
  // small stars
  g.fillStyle = 'rgba(255, 248, 220, 0.85)';
  for (let i = 0; i < 40; i++) {
    g.beginPath();
    g.arc(rnd() * W, rnd() * topH, 0.8 + rnd() * 1.4, 0, Math.PI * 2);
    g.fill();
  }

  // lower page
  g.fillStyle = '#fbfaf7';
  g.fillRect(0, topH, W, H - topH);
  g.fillStyle = '#1d1f24';
  g.font = '600 30px Georgia, "Times New Roman", serif';
  g.textAlign = 'left';
  g.fillText('December', 22, topH + 44);
  g.strokeStyle = '#c9c6c0';
  g.lineWidth = 1.5;
  g.beginPath();
  g.moveTo(18, topH + 58);
  g.lineTo(W - 18, topH + 58);
  g.stroke();
  const heads = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
  const gx0 = 22, colW = (W - 44) / 7;
  g.font = '600 13px Helvetica, Arial, sans-serif';
  g.fillStyle = '#6d6a66';
  heads.forEach((d, i) => g.fillText(d, gx0 + i * colW + 4, topH + 78));
  // December 2026 starts on a Tuesday
  const rows = 5;
  const gy0 = topH + 86, rowH = (H - gy0 - 14) / rows;
  let day = 1;
  g.font = '500 17px Helvetica, Arial, sans-serif';
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < 7; col++) {
      const x = gx0 + col * colW, y = gy0 + r * rowH;
      g.strokeStyle = '#d6d3cd';
      g.lineWidth = 1;
      g.strokeRect(x, y, colW, rowH);
      if ((r === 0 && col < 2) || day > 31) continue;
      g.fillStyle = '#2a2c31';
      g.fillText(String(day), x + 6, y + 20);
      day++;
    }
  }
  return c;
}

function smallLandscapeCanvas() {
  // Small landscape postcard: muted sky, distant hills, pale field, thin white border.
  const W = 240, H = 170;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  g.fillStyle = '#f6f4ef';
  g.fillRect(0, 0, W, H);
  const x0 = 12, y0 = 12, w = W - 24, h = H - 24;
  const sky = g.createLinearGradient(0, y0, 0, y0 + h * 0.6);
  sky.addColorStop(0, '#b9c3cc');
  sky.addColorStop(1, '#e3d9cc');
  g.fillStyle = sky;
  g.fillRect(x0, y0, w, h);
  g.fillStyle = '#8c8a84';
  g.beginPath();
  g.moveTo(x0, y0 + h * 0.58);
  g.lineTo(x0 + w * 0.25, y0 + h * 0.42);
  g.lineTo(x0 + w * 0.48, y0 + h * 0.55);
  g.lineTo(x0 + w * 0.72, y0 + h * 0.4);
  g.lineTo(x0 + w, y0 + h * 0.52);
  g.lineTo(x0 + w, y0 + h * 0.66);
  g.lineTo(x0, y0 + h * 0.66);
  g.closePath();
  g.fill();
  g.fillStyle = '#6f6a58';
  g.fillRect(x0, y0 + h * 0.64, w, h * 0.36);
  g.fillStyle = '#8a8068';
  g.fillRect(x0, y0 + h * 0.72, w, h * 0.1);
  g.fillStyle = '#3e3a34';
  g.fillRect(x0 + w * 0.62, y0 + h * 0.5, w * 0.05, h * 0.16);
  return c;
}

function streetPhotoCanvas() {
  // Dark street photo print with white handwritten notes.
  const W = 480, H = 270;
  const c = makeCanvas(W, H);
  const g = c.getContext('2d');
  const bg = g.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#2a2f33');
  bg.addColorStop(0.55, '#1d2124');
  bg.addColorStop(1, '#121416');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  // wet road with reflected light streaks
  g.fillStyle = '#23272a';
  g.beginPath();
  g.moveTo(0, H * 0.62);
  g.lineTo(W, H * 0.5);
  g.lineTo(W, H);
  g.lineTo(0, H);
  g.closePath();
  g.fill();
  const rnd = rng(5);
  for (let i = 0; i < 22; i++) {
    g.strokeStyle = 'rgba(200, 205, 210, ' + (0.05 + rnd() * 0.12).toFixed(3) + ')';
    g.lineWidth = 1 + rnd() * 3;
    const x = rnd() * W, y = H * 0.6 + rnd() * H * 0.38;
    g.beginPath();
    g.moveTo(x, y);
    g.lineTo(x + 20 + rnd() * 60, y + (rnd() - 0.5) * 6);
    g.stroke();
  }
  // parked dark car on the right, trees and a wall on the left
  g.fillStyle = '#1a1716';
  g.fillRect(0, H * 0.1, W * 0.22, H * 0.55);
  g.fillStyle = '#26301f';
  g.beginPath();
  g.ellipse(W * 0.08, H * 0.18, W * 0.12, H * 0.2, 0, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#0e0f11';
  g.beginPath();
  g.moveTo(W * 0.56, H * 0.5);
  g.quadraticCurveTo(W * 0.62, H * 0.3, W * 0.74, H * 0.3);
  g.lineTo(W * 0.9, H * 0.34);
  g.quadraticCurveTo(W * 0.98, H * 0.38, W * 0.97, H * 0.52);
  g.lineTo(W * 0.56, H * 0.56);
  g.closePath();
  g.fill();
  g.fillStyle = '#3a1a1c';
  g.fillRect(W * 0.9, H * 0.42, W * 0.05, H * 0.05);
  g.fillStyle = '#050505';
  g.beginPath();
  g.arc(W * 0.66, H * 0.55, 11, 0, Math.PI * 2);
  g.arc(W * 0.9, H * 0.53, 11, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#34383b';
  g.fillRect(W * 0.36, H * 0.3, 5, H * 0.32);

  // handwritten white notes
  g.fillStyle = 'rgba(240, 240, 236, 0.92)';
  g.font = 'italic 17px "Bradley Hand", "Segoe Script", "Comic Sans MS", cursive';
  g.textAlign = 'left';
  g.fillText('Rock', W * 0.2, H * 0.62);
  g.fillText('breaking', W * 0.18, H * 0.7);
  g.fillText('windshield', W * 0.16, H * 0.78);
  g.textAlign = 'right';
  g.fillText('beware', W * 0.86, H * 0.66);
  g.fillText('car', W * 0.86, H * 0.74);
  g.fillText('smasher', W * 0.86, H * 0.82);
  // thin white print border
  g.strokeStyle = '#eceae6';
  g.lineWidth = 6;
  g.strokeRect(3, 3, W - 6, H - 6);
  return c;
}

// ---------------------------------------------------------------- materials

function makeMaterials(THREE) {
  const woodTex = toTexture(THREE, lightWoodCanvas());
  return {
    door: new THREE.MeshStandardMaterial({ color: '#f3f1ed', roughness: 0.42, metalness: 0.02 }),
    trim: new THREE.MeshStandardMaterial({ color: '#f5f3ef', roughness: 0.4, metalness: 0.02 }),
    panel: new THREE.MeshStandardMaterial({ color: '#eeece8', roughness: 0.46, metalness: 0.0 }),
    groove: new THREE.MeshStandardMaterial({ color: '#cfcbc4', roughness: 0.6 }),
    bevel: new THREE.MeshStandardMaterial({ color: '#e4e1db', roughness: 0.5 }),
    nickel: new THREE.MeshStandardMaterial({ color: '#e8edf2', roughness: 0.22, metalness: 0.72 }),
    nickelDark: new THREE.MeshStandardMaterial({ color: '#b8c0ca', roughness: 0.28, metalness: 0.78 }),
    hook: new THREE.MeshStandardMaterial({ color: '#151517', roughness: 0.45, metalness: 0.3 }),
    plate: new THREE.MeshStandardMaterial({ color: '#f7f6f3', roughness: 0.38 }),
    slot: new THREE.MeshStandardMaterial({ color: '#b9b6b0', roughness: 0.5 }),
    wood: new THREE.MeshStandardMaterial({ map: woodTex, color: '#ffffff', roughness: 0.48, metalness: 0.0 }),
    glassSmall: new THREE.MeshStandardMaterial({ map: toTexture(THREE, mirrorGlassCanvas('small')), roughness: 0.08, metalness: 0.35 }),
    glassTall: new THREE.MeshStandardMaterial({ map: toTexture(THREE, mirrorGlassCanvas('tall')), roughness: 0.08, metalness: 0.35 }),
    weathered: new THREE.MeshStandardMaterial({ map: toTexture(THREE, weatheredWoodCanvas()), roughness: 0.86, metalness: 0.0 }),
    weatheredDark: new THREE.MeshStandardMaterial({ map: toTexture(THREE, weatheredWoodCanvas(3)), color: '#b8afa4', roughness: 0.9 }),
    supreme: new THREE.MeshStandardMaterial({ color: '#d4212a', roughness: 0.4 }),
    hamper: new THREE.MeshStandardMaterial({ color: '#1b1b1d', roughness: 0.92 }),
    hamperRim: new THREE.MeshStandardMaterial({ color: '#2a2a2d', roughness: 0.85 }),
    paper: new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.8 }),
  };
}

// ---------------------------------------------------------------- mirrors

function woodFramedMirror(THREE, M, w, h, r, frameW, depth, glassMat, name) {
  const g = new THREE.Group();
  g.name = name;
  const outer = roundedRect(w, h, r);
  outer.holes.push(roundedRect(w - frameW * 2, h - frameW * 2, Math.max(r - frameW, inch(0.2))));
  const frame = new THREE.Mesh(
    new THREE.ExtrudeGeometry(outer, { depth, bevelEnabled: true, bevelThickness: inch(0.08), bevelSize: inch(0.06), bevelSegments: 2 }),
    M.wood,
  );
  add(g, frame, name + '-frame');
  const gw = w - frameW * 1.7, gh = h - frameW * 1.7;
  const glassGeo = new THREE.ShapeGeometry(roundedRect(gw, gh, Math.max(r - frameW * 0.85, inch(0.2))), 10);
  // ShapeGeometry UVs are raw shape coordinates; normalize them so the reflection fills the glass.
  const uv = glassGeo.attributes.uv;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / gw + 0.5, uv.getY(i) / gh + 0.5);
  const glass = new THREE.Mesh(glassGeo, glassMat);
  glass.position.z = depth * 0.45;
  add(g, glass, name + '-glass');
  // thin inner shadow line where the glass meets the frame
  return g;
}

// ---------------------------------------------------------------- doors

function shakerDoor(THREE, M, o) {
  // o: { w, h, hingeSide: -1 | 1, knobSide: -1 | 1, hooks: bool, name }
  const g = new THREE.Group();
  g.name = o.name;
  const w = o.w, h = o.h;
  const dT = inch(1.375);
  const cW = inch(2.6); // inner casing
  const jamb = inch(0.35);

  // stepped casing: outer flat band, then a raised inner band closer to the slab
  const stepOut = inch(0.55);
  const totalW = w + cW * 2;
  const outerH = h + cW + stepOut;
  // outer step (wider, shallower), side legs run to the floor
  box(g, totalW + stepOut * 2, cW + stepOut, inch(0.55), M.trim, 0, h + cW / 2 + stepOut / 2, inch(0.27), o.name + '-casing-outer-top');
  box(g, cW + stepOut, outerH, inch(0.55), M.trim, -(w / 2 + cW + stepOut / 2), outerH / 2, inch(0.27), o.name + '-casing-outer-left');
  box(g, cW + stepOut, outerH, inch(0.55), M.trim, w / 2 + cW + stepOut / 2, outerH / 2, inch(0.27), o.name + '-casing-outer-right');
  // inner raised casing
  box(g, totalW, cW, inch(0.9), M.trim, 0, h + cW / 2, inch(0.45), o.name + '-casing-top');
  box(g, cW, h, inch(0.9), M.trim, -(w / 2 + cW / 2), h / 2, inch(0.45), o.name + '-casing-left');
  box(g, cW, h, inch(0.9), M.trim, w / 2 + cW / 2, h / 2, inch(0.45), o.name + '-casing-right');
  // cap molding on top of the head casing
  box(g, totalW + stepOut * 2 + inch(0.4), inch(0.55), inch(1.05), M.trim, 0, h + cW + stepOut + inch(0.2), inch(0.5), o.name + '-casing-cap');

  // jamb reveal between casing and slab
  box(g, w + jamb * 2, h + jamb, inch(0.6), M.groove, 0, (h + jamb) / 2 - jamb, inch(0.3), o.name + '-jamb');

  // slab
  box(g, w, h, dT, M.door, 0, h / 2, dT / 2, o.name + '-slab');

  // single recessed shaker panel: bevel ring (slightly darker) then the recessed flat panel
  const stile = inch(4.6);
  const railTop = inch(4.8);
  const railBot = inch(8.2);
  const pW = w - stile * 2;
  const pH = h - railTop - railBot;
  const pCy = railBot + pH / 2;
  const bev = inch(1.1);
  box(g, pW, pH, inch(0.12), M.groove, 0, pCy, dT + inch(0.02), o.name + '-panel-groove');
  box(g, pW - inch(0.3), pH - inch(0.3), inch(0.1), M.bevel, 0, pCy, dT + inch(0.06), o.name + '-panel-bevel');
  box(g, pW - bev * 2, pH - bev * 2, inch(0.1), M.panel, 0, pCy, dT + inch(0.03), o.name + '-panel');

  // satin-nickel hinges on the hinge edge
  for (const hy of [inch(10), inch(40), inch(70)]) {
    box(g, inch(0.7), inch(3.6), inch(0.5), M.nickel, o.hingeSide * (w / 2 - inch(0.1)), hy, dT + inch(0.2), o.name + '-hinge');
    box(g, inch(0.18), inch(3.6), inch(0.56), M.nickelDark, o.hingeSide * (w / 2 + inch(0.2)), hy, dT + inch(0.2), o.name + '-hinge-pin');
  }

  // round silver knob with rose
  const kx = o.knobSide * (w / 2 - inch(2.6));
  const ky = inch(36);
  const rose = new THREE.Mesh(new THREE.CylinderGeometry(inch(1.25), inch(1.25), inch(0.3), 24), M.nickel);
  rose.rotation.x = Math.PI / 2;
  rose.position.set(kx, ky, dT + inch(0.15));
  add(g, rose, o.name + '-knob-rose');
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(inch(0.45), inch(0.55), inch(1.1), 16), M.nickel);
  stem.rotation.x = Math.PI / 2;
  stem.position.set(kx, ky, dT + inch(0.8));
  add(g, stem, o.name + '-knob-stem');
  const knob = new THREE.Mesh(new THREE.SphereGeometry(inch(1.15), 24, 18), M.nickel);
  knob.position.set(kx, ky, dT + inch(1.7));
  add(g, knob, o.name + '-knob');

  if (o.hooks) {
    for (const hx of [-w * 0.24, w * 0.24]) {
      box(g, inch(1.3), inch(1.6), inch(0.18), M.hook, hx, h - inch(0.55), dT + inch(0.1), o.name + '-over-door-hook');
      box(g, inch(1.3), inch(0.18), inch(1.2), M.hook, hx, h + inch(0.2), dT / 2 + inch(0.2), o.name + '-over-door-hook-top');
    }
  }
  g.userData.thickness = dT;
  g.userData.casingWidth = cW;
  g.userData.outerCasing = cW + stepOut;
  return g;
}

function switchPlate(THREE, M) {
  const g = new THREE.Group();
  g.name = 'double-light-switch';
  box(g, inch(4.6), inch(4.6), inch(0.25), M.plate, 0, 0, inch(0.12), 'switch-plate');
  for (const sx of [-inch(0.9), inch(0.9)]) {
    const t = box(g, inch(0.45), inch(1.1), inch(0.35), M.plate, sx, sx < 0 ? inch(0.12) : -inch(0.12), inch(0.38), 'switch-toggle');
    t.rotation.x = sx < 0 ? -0.25 : 0.25;
  }
  for (const sy of [inch(1.85), -inch(1.85)]) {
    const s = new THREE.Mesh(new THREE.CylinderGeometry(inch(0.12), inch(0.12), inch(0.06), 10), M.slot);
    s.rotation.x = Math.PI / 2;
    s.position.set(0, sy, inch(0.27));
    add(g, s, 'switch-screw');
  }
  return g;
}

function outletPlate(THREE, M) {
  const g = new THREE.Group();
  g.name = 'duplex-outlet';
  box(g, inch(2.8), inch(4.6), inch(0.25), M.plate, 0, 0, inch(0.12), 'outlet-plate');
  for (const sy of [inch(1.15), -inch(1.15)]) {
    box(g, inch(1.3), inch(1.5), inch(0.08), M.plate, 0, sy, inch(0.27), 'outlet-socket');
    for (const sx of [-inch(0.3), inch(0.3)]) {
      box(g, inch(0.12), inch(0.45), inch(0.04), M.slot, sx, sy + inch(0.18), inch(0.32), 'outlet-slot');
    }
    const hole = new THREE.Mesh(new THREE.CircleGeometry(inch(0.12), 10), M.slot);
    hole.position.set(0, sy - inch(0.38), inch(0.32));
    add(g, hole, 'outlet-ground');
  }
  return g;
}

/**
 * Two white single-panel Shaker doors side by side on the left wall, the small wood-framed
 * mirror and double switch between them, the outlet below, and the tall wood-framed mirror
 * on the closet door. Returned group is already placed in room coordinates on the left wall.
 *
 * opts: { place: boolean (default true), hamper: boolean (default true),
 *         leftWallX, entryCenterZ, closetCenterZ }
 */
export function createDoorWallCorner(three, opts = {}) {
  THREE = three;
  const M = makeMaterials(THREE);
  const L = DOOR_CORNER_LAYOUT;
  const root = new THREE.Group();
  root.name = 'door-wall-corner';

  const dH = inch(80);
  const entry = shakerDoor(THREE, M, {
    w: inch(L.entryDoor.widthIn), h: dH, hingeSide: -1, knobSide: 1, hooks: true, name: 'entry-door',
  });
  const closet = shakerDoor(THREE, M, {
    w: inch(L.closetDoor.widthIn), h: dH, hingeSide: 1, knobSide: -1, hooks: false, name: 'closet-door',
  });

  // local X = -(world Z) once the group is yawed by +90 degrees about Y.
  const entryZ = opts.entryCenterZ ?? L.entryDoor.centerZ;
  const closetZ = opts.closetCenterZ ?? L.closetDoor.centerZ;
  entry.position.x = -entryZ;
  closet.position.x = -closetZ;
  root.add(entry);
  root.add(closet);

  const midZ = opts.wallMirrorZ ?? (opts.entryCenterZ || opts.closetCenterZ ? (entryZ + closetZ) / 2 - inch(3) : L.wallMirrorZ);
  const midX = -midZ;
  const dT = inch(1.375);

  // tall rounded-rectangle light-wood mirror on the closet door
  const tall = woodFramedMirror(THREE, M, inch(14.5), inch(52), inch(2.2), inch(1.1), inch(0.55), M.glassTall, 'closet-door-mirror');
  tall.position.set(-closetZ, inch(42), dT + inch(0.02));
  root.add(tall);

  // small rounded-rectangle light-wood mirror between the doors, eye level
  const small = woodFramedMirror(THREE, M, inch(11.5), inch(15.5), inch(2.0), inch(1.0), inch(0.6), M.glassSmall, 'wall-mirror-small');
  small.position.set(midX, inch(60), inch(0.02));
  root.add(small);

  const sw = switchPlate(THREE, M);
  sw.position.set(midX, inch(45.5), 0);
  root.add(sw);

  const out = outletPlate(THREE, M);
  out.position.set(midX, inch(12), 0);
  root.add(out);
  // cord dropping from the outlet toward the floor (phone charger in the photo)
  const cord = new THREE.Mesh(new THREE.CylinderGeometry(inch(0.12), inch(0.12), inch(9), 6), M.hook);
  cord.position.set(midX + inch(0.3), inch(5.2), inch(0.5));
  cord.rotation.z = 0.04;
  add(root, cord, 'outlet-cord');

  if (opts.hamper !== false) {
    const hamper = new THREE.Group();
    hamper.name = 'laundry-hamper';
    const hW = inch(14), hD = inch(12), hH = inch(22);
    const body = new THREE.Mesh(new THREE.BoxGeometry(hW, hH, hD), M.hamper);
    body.position.y = hH / 2;
    add(hamper, body, 'hamper-body');
    const rim = new THREE.Mesh(new THREE.BoxGeometry(hW + inch(0.4), inch(1.2), hD + inch(0.4)), M.hamperRim);
    rim.position.y = hH - inch(0.4);
    add(hamper, rim, 'hamper-rim');
    // left edge of the entry door (away from the corner), standing just off the wall
    hamper.position.set(-(entryZ + inch(L.entryDoor.widthIn) / 2 + inch(10)), 0, inch(7.2));
    root.add(hamper);
  }

  if (opts.place !== false) {
    root.rotation.y = L.doorWallYaw;
    root.position.set(opts.leftWallX ?? L.leftWallX, 0, 0);
  }
  root.userData.layout = {
    entryCenterZ: entryZ,
    closetCenterZ: closetZ,
    wallMirrorZ: midZ,
    entryCasingOuterZ: [entryZ - inch(19.15), entryZ + inch(19.15)],
    closetCasingOuterZ: [closetZ - inch(16.15), closetZ + inch(16.15)],
  };
  return root;
}

// ---------------------------------------------------------------- right wall decor

function spiralBinding(THREE, M, parent, width, y, loops, name) {
  const mat = new THREE.MeshStandardMaterial({ color: '#e8e6e1', roughness: 0.35, metalness: 0.6 });
  const step = width / loops;
  for (let i = 0; i < loops; i++) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(inch(0.32), inch(0.06), 6, 12), mat);
    ring.rotation.y = Math.PI / 2;
    ring.position.set(-width / 2 + step * (i + 0.5), y, inch(0.2));
    add(parent, ring, name);
  }
  void M;
}

function stepStool(THREE, M) {
  // Weathered dark-wood 2-tier step stool: angled A-frame plank legs, rough slat treads.
  const g = new THREE.Group();
  g.name = 'weathered-step-stool';
  const W = inch(17), D = inch(13), H = inch(19);
  const plank = inch(0.85);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(plank, H / Math.cos(0.12), inch(3.2)), M.weathered);
      leg.position.set(sx * (W / 2 - plank / 2), H / 2, sz * (D / 2 - inch(1.8) - sz * 0));
      leg.rotation.x = -sz * 0.12;
      // splay outward toward the floor
      leg.position.z = sz * (D / 2 - inch(2.2));
      add(g, leg, 'stool-leg');
    }
    // side rail between the legs, mid height
    box(g, inch(0.7), inch(2.2), D - inch(3.2), M.weatheredDark, sx * (W / 2 - inch(1.2)), H * 0.48, 0, 'stool-side-rail');
  }
  // lower step: two rough slats
  for (const sz of [-1, 1]) {
    const s = box(g, W - inch(1.2), inch(0.8), inch(4.2), M.weathered, 0, inch(8.6), sz * inch(2.6), 'stool-lower-slat');
    s.rotation.y = sz * 0.01;
  }
  // top: three slats
  for (const sz of [-1, 0, 1]) {
    box(g, W + inch(0.6), inch(0.9), inch(3.9), M.weathered, 0, H + inch(0.45), sz * inch(4.2), 'stool-top-slat');
  }
  // inner rail with a small red Supreme sticker peeking out
  box(g, W - inch(2), inch(2.4), inch(0.7), M.weatheredDark, 0, H - inch(2.2), -D / 2 + inch(2.4), 'stool-inner-rail');
  const sticker = box(g, inch(3.2), inch(1.0), inch(0.05), M.supreme, inch(2.2), H - inch(2.2), -D / 2 + inch(2.78), 'stool-supreme-sticker');
  void sticker;
  // rusty bolts at the leg tops
  for (const sx of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(inch(0.35), inch(0.35), inch(0.2), 10), M.nickelDark);
    b.rotation.z = Math.PI / 2;
    b.position.set(sx * (W / 2 + inch(0.08)), H - inch(1.4), 0);
    add(g, b, 'stool-bolt');
  }
  return g;
}

function laundryBag(THREE) {
  const g = new THREE.Group();
  g.name = 'white-paper-bag';
  const mat = new THREE.MeshStandardMaterial({ color: '#f1efe9', roughness: 0.85 });
  const body = new THREE.Mesh(new THREE.BoxGeometry(inch(13), inch(15), inch(7)), mat);
  body.position.y = inch(7.5);
  body.rotation.y = 0.25;
  add(g, body, 'paper-bag-body');
  for (const sx of [-1, 1]) {
    const h = new THREE.Mesh(new THREE.TorusGeometry(inch(3), inch(0.25), 6, 16, Math.PI), mat);
    h.position.set(sx * inch(1.5), inch(15), inch(3.2));
    h.rotation.y = 0.25;
    add(g, h, 'paper-bag-handle');
  }
  return g;
}

/**
 * Back wall (the wall on the right of the closet door in the photo): December calendar,
 * small landscape print, dark street photo, weathered step stool, white louvered vent,
 * and a white paper bag in front of the stool. Returned group is placed in room coordinates.
 *
 * opts: { place: boolean (default true), backWallZ, paperBag: boolean (default true) }
 */
export function createRightWallCornerDecor(three, opts = {}) {
  THREE = three;
  const M = makeMaterials(THREE);
  const g = new THREE.Group();
  g.name = 'right-wall-corner-decor';

  const calW = inch(11.5), calH = inch(16.8);
  const cal = new THREE.Group();
  cal.name = 'december-calendar';
  const calMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(calW, calH),
    new THREE.MeshStandardMaterial({ map: toTexture(THREE, decemberCalendarCanvas()), roughness: 0.62 }),
  );
  calMesh.position.z = inch(0.12);
  add(cal, calMesh, 'december-calendar-page');
  box(cal, calW + inch(0.1), calH, inch(0.1), M.paper, 0, 0, inch(0.05), 'december-calendar-back');
  spiralBinding(THREE, M, cal, calW, calH * (0.5 - 290 / 640), 22, 'calendar-spiral');
  // top hanging loop
  const loop = new THREE.Mesh(new THREE.TorusGeometry(inch(0.5), inch(0.05), 6, 14), M.nickelDark);
  loop.position.set(0, calH / 2 + inch(0.4), inch(0.1));
  add(cal, loop, 'calendar-hang-loop');
  // curled bottom corner
  const curl = new THREE.Mesh(new THREE.CylinderGeometry(inch(0.5), inch(0.5), calW * 0.45, 10, 1, true, 0, Math.PI * 0.8), M.paper);
  curl.rotation.z = Math.PI / 2;
  curl.position.set(calW * 0.26, -calH / 2 + inch(0.2), inch(0.45));
  add(cal, curl, 'calendar-curl');
  cal.position.set(-1.8, inch(60), 0);
  g.add(cal);

  const small = new THREE.Group();
  small.name = 'small-landscape-print';
  box(small, inch(6.2), inch(4.4), inch(0.35), M.trim, 0, 0, inch(0.17), 'small-print-frame');
  const smallPic = new THREE.Mesh(
    new THREE.PlaneGeometry(inch(5.8), inch(4.0)),
    new THREE.MeshStandardMaterial({ map: toTexture(THREE, smallLandscapeCanvas()), roughness: 0.6 }),
  );
  smallPic.position.z = inch(0.36);
  add(small, smallPic, 'small-print-image');
  small.position.set(-1.24, inch(57.5), 0);
  g.add(small);

  const street = new THREE.Group();
  street.name = 'street-photo-poster';
  const streetPic = new THREE.Mesh(
    new THREE.PlaneGeometry(inch(16), inch(9)),
    new THREE.MeshStandardMaterial({ map: toTexture(THREE, streetPhotoCanvas()), roughness: 0.55 }),
  );
  streetPic.position.z = inch(0.08);
  add(street, streetPic, 'street-photo-image');
  street.position.set(-1.78, inch(37.5), 0);
  g.add(street);

  if (opts.stepStool !== false) {
    const stool = stepStool(THREE, M);
    stool.position.set(-1.2, 0, inch(7.2));
    stool.rotation.y = -0.08;
    g.add(stool);
  }

  if (opts.paperBag !== false) {
    const bag = laundryBag(THREE);
    bag.position.set(-1.55, 0, inch(17));
    g.add(bag);
  }

  // white louvered wall vent near the baseboard, to the right of the stool
  const vent = new THREE.Group();
  vent.name = 'wall-vent-corner';
  box(vent, inch(14), inch(6.2), inch(0.45), M.trim, 0, 0, inch(0.22), 'vent-frame');
  const louv = new THREE.MeshStandardMaterial({ color: '#d6d4ce', roughness: 0.6 });
  const dark = new THREE.MeshStandardMaterial({ color: '#6f6d68', roughness: 0.8 });
  box(vent, inch(12.4), inch(4.8), inch(0.1), dark, 0, 0, inch(0.3), 'vent-back');
  for (let i = 0; i < 5; i++) {
    const l = box(vent, inch(12.4), inch(0.32), inch(0.5), louv, 0, -inch(1.9) + i * inch(0.95), inch(0.42), 'vent-louver');
    l.rotation.x = -0.5;
  }
  vent.position.set(-0.62, inch(4.6), 0);
  g.add(vent);

  if (opts.place !== false) {
    g.position.set(0, 0, opts.backWallZ ?? DOOR_CORNER_LAYOUT.backWallZ);
  }
  return g;
}

/**
 * Convenience: both pieces in one group, already placed in room coordinates.
 */
export function createDoorCornerDetails(THREE, opts = {}) {
  const g = new THREE.Group();
  g.name = 'door-corner-details';
  g.add(createDoorWallCorner(THREE, opts.doorWall || opts));
  g.add(createRightWallCornerDecor(THREE, opts.rightWall || opts));
  return g;
}

export default createDoorCornerDetails;

/**
 * Standalone weathered 2-tier step stool in listening-room units (y = 0 on floor).
 */
export function createWeatheredStepStool(three) {
  THREE = three;
  const M = makeMaterials(THREE);
  return stepStool(THREE, M);
}
