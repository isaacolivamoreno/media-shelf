// Pioneer DJ DDJ-SB3-N (Limited Edition Black & Gold) 2-Channel Serato DJ Controller
// Pure browser ES module, zero imports. Pass the THREE namespace to createDeviceModel(THREE).
// Real-world meters scale: ~0.483m W x 0.272m D x 0.059m H (482.6 x 272.4 x 58.5 mm),
// resting cleanly with bottom of rubber feet at y = 0. +Z is front (player side), +Y is up.

export const DEVICE_META = {
  id: 'pioneer-ddj-sb3',
  title: 'Pioneer DJ DDJ-SB3-N',
  name: 'Pioneer DJ DDJ-SB3-N (Black & Gold)',
  brand: 'Pioneer DJ',
  model: 'DDJ-SB3-N',
  category: 'audio_gear',
  setupGroup: 'DJ Setup',
  year: 2018,
  subFormat: '2-Channel Serato DJ Controller',
  notes: 'Limited edition black and brushed-gold Pioneer DJ DDJ-SB3-N Serato DJ controller with dual fluted gold jog wheels, 16 performance pads, and 2-channel mixer.',
  dimensionsMm: { w: 482.6, d: 272.4, h: 58.5 },
  accentColor: '#d4af37',
};

export function createDeviceModel(THREE) {
  const W = 482.6;
  const D = 272.4;
  const FOOT_H = 3.0;
  const CHAMFER_H = 10.5;
  const BODY_TOP = 39.0; // top faceplate surface in mm

  const root = new THREE.Group();
  root.name = 'pioneer-ddj-sb3';

  // Inner group built in millimetres, then scaled by 0.001 to real-world meters
  const mm = new THREE.Group();
  mm.name = 'ddj_sb3_mm';
  mm.scale.setScalar(0.001);
  root.add(mm);

  const px = (u) => u - W / 2;
  const pz = (v) => v - D / 2;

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
  function mulberry(seed) {
    let a = seed >>> 0;
    return () => {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Palette constants
  const GOLD_HEX = '#d9b55c';
  const GOLD_BRIGHT = '#ebd083';
  const WHITE_INK = '#dcdce0';
  const DIM_INK = '#9b9da4';
  const TAN_BOX = '#bfa05a';

  // =========================================================================
  // 1. FACEPLATE SILKSCREEN & ROUGHNESS MAP (2400 x 1356)
  // =========================================================================
  function buildFaceplateTextures() {
    const PW = 2400;
    const PH = Math.round((PW * D) / W);
    const c = makeCanvas(PW, PH);
    const rc = makeCanvas(PW, PH);
    if (!c || !rc) return { map: null, roughnessMap: null };

    const g = c.getContext('2d');
    const rg = rc.getContext('2d');
    const sx = PW / W;
    const sy = PH / D;
    const X = (u) => u * sx;
    const Y = (v) => v * sy;

    // Base brushed black deck surface
    const baseGrad = g.createLinearGradient(0, 0, PW, PH);
    baseGrad.addColorStop(0, '#1c1d21');
    baseGrad.addColorStop(0.5, '#17181c');
    baseGrad.addColorStop(1, '#1b1c20');
    g.fillStyle = baseGrad;
    g.fillRect(0, 0, PW, PH);

    // Roughness base: medium-matte brushed decks (~0.52)
    rg.fillStyle = '#868686';
    rg.fillRect(0, 0, PW, PH);

    // Horizontal brushed metal grain across left and right decks
    const rnd = mulberry(3033);
    for (let i = 0; i < 6500; i++) {
      const y = rnd() * PH;
      const x = rnd() * PW;
      const len = 30 + rnd() * 280;
      const light = rnd() > 0.45;
      g.strokeStyle = light
        ? 'rgba(255,255,255,' + (0.015 + rnd() * 0.032).toFixed(3) + ')'
        : 'rgba(0,0,0,' + (0.04 + rnd() * 0.08).toFixed(3) + ')';
      g.lineWidth = 0.6 + rnd() * 1.1;
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(x + len, y);
      g.stroke();

      rg.strokeStyle = light ? 'rgba(115,115,115,0.22)' : 'rgba(155,155,155,0.22)';
      rg.lineWidth = 1.0;
      rg.beginPath();
      rg.moveTo(x, y);
      rg.lineTo(x + len, y);
      rg.stroke();
    }

    // Center mixer satin/glossier black inset panel (u = 183.3 to 299.3)
    const mixU0 = 183.3, mixU1 = 299.3;
    const mixGrad = g.createLinearGradient(X(mixU0), 0, X(mixU1), PH);
    mixGrad.addColorStop(0, '#121316');
    mixGrad.addColorStop(0.5, '#15161a');
    mixGrad.addColorStop(1, '#101114');
    g.fillStyle = mixGrad;
    g.fillRect(X(mixU0), Y(4), X(mixU1 - mixU0), Y(D - 8));

    // Smoother roughness on center mixer panel (~0.30)
    rg.fillStyle = '#4e4e4e';
    rg.fillRect(X(mixU0), Y(4), X(mixU1 - mixU0), Y(D - 8));

    // Subtle panel divider seam lines
    g.strokeStyle = 'rgba(255,255,255,0.09)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(X(mixU0), Y(4)); g.lineTo(X(mixU0), Y(D - 4));
    g.moveTo(X(mixU1), Y(4)); g.lineTo(X(mixU1), Y(D - 4));
    g.stroke();

    // Subtle outer hairline border
    g.strokeStyle = 'rgba(255,255,255,0.06)';
    g.lineWidth = 2;
    g.strokeRect(X(3), Y(3), X(W - 6), Y(D - 6));

    // Helper drawing functions
    const font = (mmSize, weight = '600', family = '"Helvetica Neue", Helvetica, Arial, sans-serif') =>
      weight + ' ' + Math.max(8, Math.round(mmSize * sy)) + 'px ' + family;

    const text = (s, u, v, mmSize, opt = {}) => {
      g.save();
      g.font = opt.font || font(mmSize, opt.weight || '600');
      g.fillStyle = opt.color || WHITE_INK;
      g.textAlign = opt.align || 'center';
      g.textBaseline = opt.base || 'middle';
      if (opt.rotate) {
        g.translate(X(u), Y(v));
        g.rotate(opt.rotate);
        g.fillText(s, 0, 0);
      } else {
        g.fillText(s, X(u), Y(v));
      }
      g.restore();
    };

    const line = (u1, v1, u2, v2, wmm = 0.45, color = WHITE_INK) => {
      g.strokeStyle = color;
      g.lineWidth = Math.max(1, wmm * sx);
      g.lineCap = 'butt';
      g.beginPath();
      g.moveTo(X(u1), Y(v1));
      g.lineTo(X(u2), Y(v2));
      g.stroke();
    };

    const rect = (u, v, w, h, wmm = 0.4, color = WHITE_INK) => {
      g.strokeStyle = color;
      g.lineWidth = Math.max(1, wmm * sx);
      g.strokeRect(X(u), Y(v), w * sx, h * sy);
    };

    const fillRect = (u, v, w, h, color) => {
      g.fillStyle = color;
      g.fillRect(X(u), Y(v), w * sx, h * sy);
    };

    // Draw metallic gold "Pioneer DJ" wordmark
    const drawPioneerLogo = (u, v, hMm, color = GOLD_HEX) => {
      g.save();
      g.translate(X(u), Y(v));
      const pxH = hMm * sy;
      g.fillStyle = color;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = '800 ' + Math.round(pxH) + 'px "Helvetica Neue", Helvetica, Arial, sans-serif';
      g.fillText('Pioneer DJ', 0, 0);
      g.restore();
    };

    // Draw stylized "serato" wordmark
    const drawSeratoLogo = (u, v, hMm, color = WHITE_INK) => {
      g.save();
      g.translate(X(u), Y(v));
      const pxH = hMm * sy;
      g.fillStyle = color;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = 'italic 800 ' + Math.round(pxH) + 'px "Helvetica Neue", Helvetica, Arial, sans-serif';
      g.fillText('serato', 0, 0);
      g.restore();
    };

    // Rotary knob tick arc helper
    const drawKnobScale = (u, v, rMm, ticks = 11, color = WHITE_INK, centerTick = true) => {
      const a0 = (135 * Math.PI) / 180;
      const a1 = (405 * Math.PI) / 180;
      for (let i = 0; i < ticks; i++) {
        const frac = i / (ticks - 1);
        const ang = a0 + frac * (a1 - a0);
        const isMid = centerTick && i === Math.floor(ticks / 2);
        const isEnd = i === 0 || i === ticks - 1;
        const rIn = rMm + 0.6;
        const rOut = rMm + (isMid ? 2.7 : isEnd ? 2.2 : 1.4);
        line(
          u + Math.cos(ang) * rIn,
          v + Math.sin(ang) * rIn,
          u + Math.cos(ang) * rOut,
          v + Math.sin(ang) * rOut,
          isMid ? 0.65 : 0.35,
          isMid ? GOLD_BRIGHT : color
        );
      }
    };

    // ---------- CENTER MIXER SILKSCREEN ----------
    const cx = 241.3;
    const ch1U = 203.0;
    const ch2U = 279.6;

    // LOAD buttons labels
    text('LOAD', ch1U, 15.5, 2.3, { color: WHITE_INK });
    text('LOAD', ch2U, 15.5, 2.3, { color: WHITE_INK });
    text('BROWSE', cx, 14.0, 2.4, { color: WHITE_INK });

    // TRIM / EQ / FILTER columns
    const knobRows = [
      { v: 48, label: 'TRIM', min: '-∞', max: '+9', r: 7.5 },
      { v: 73, label: 'HI', min: '-∞', max: '+6', r: 7.5 },
      { v: 98, label: 'MID', min: '-∞', max: '+6', r: 7.5 },
      { v: 123, label: 'LOW', min: '-∞', max: '+6', r: 7.5 },
      { v: 152, label: 'FILTER', min: 'LPF', max: 'HPF', r: 10.0, gold: true },
    ];
    for (const row of knobRows) {
      for (const ku of [ch1U, ch2U]) {
        drawKnobScale(ku, row.v, row.r, 11, row.gold ? GOLD_HEX : WHITE_INK, true);
        text(row.min, ku - row.r - 1.5, row.v + row.r * 0.85, 1.85, { color: DIM_INK });
        text(row.max, ku + row.r + 1.5, row.v + row.r * 0.85, 1.85, { color: DIM_INK });
      }
      const labelV =
        row.label === 'TRIM' ? 38.5 :
        row.label === 'HI' ? 76.5 :
        row.label === 'MID' ? 98.0 :
        row.label === 'LOW' ? 123.0 :
        159.5;
      text(row.label, cx, labelV, 2.15, {
        color: row.gold ? GOLD_HEX : DIM_INK,
      });
    }
    // EQ bracket lines on left/right of HI/MID/LOW
    line(cx - 8, 73, cx - 12, 73, 0.35, DIM_INK);
    line(cx + 8, 73, cx + 12, 73, 0.35, DIM_INK);
    line(cx - 8, 123, cx - 12, 123, 0.35, DIM_INK);
    line(cx + 8, 123, cx + 12, 123, 0.35, DIM_INK);

    // Center MASTER LEVEL & HEADPHONES LEVEL
    drawKnobScale(cx, 60, 7.5, 11, WHITE_INK, false);
    text('MASTER LEVEL', cx, 46.5, 2.0, { color: WHITE_INK });
    text('-∞', cx - 8.5, 67, 1.8, { color: DIM_INK });
    text('0', cx + 8.5, 67, 1.8, { color: DIM_INK });

    drawKnobScale(cx, 104, 7.5, 11, WHITE_INK, false);
    text('HEADPHONES', cx, 88.5, 1.9, { color: WHITE_INK });
    text('LEVEL', cx, 91.5, 1.9, { color: WHITE_INK });
    text('MIN', cx - 9.0, 111.5, 1.75, { color: DIM_INK });
    text('MAX', cx + 9.0, 111.5, 1.75, { color: DIM_INK });

    // CUE buttons labels
    text('CUE', cx, 130.5, 2.2, { color: WHITE_INK });
    text('1', 224.5, 146.0, 2.1, { color: WHITE_INK });
    text('MASTER', cx, 146.0, 1.85, { color: WHITE_INK });
    text('2', 258.1, 146.0, 2.1, { color: WHITE_INK });

    // Channel Faders tick marks
    const drawVertFaderTicks = (fu, fv0, fv1) => {
      const steps = 10;
      for (let i = 0; i <= steps; i++) {
        const vv = fv0 + ((fv1 - fv0) * i) / steps;
        const major = i === 0 || i === steps || i === steps / 2;
        const len = major ? 5.2 : 3.2;
        line(fu - 3.2 - len, vv, fu - 3.2, vv, major ? 0.55 : 0.35, major ? WHITE_INK : DIM_INK);
        line(fu + 3.2, vv, fu + 3.2 + len, vv, major ? 0.55 : 0.35, major ? WHITE_INK : DIM_INK);
      }
    };
    drawVertFaderTicks(205.0, 178, 224);
    drawVertFaderTicks(277.6, 178, 224);
    text('1', 221.5, 201, 4.5, { color: WHITE_INK, weight: '700' });
    text('2', 261.1, 201, 4.5, { color: WHITE_INK, weight: '700' });
    text('CHANNEL LEVEL', cx, 173.5, 1.9, { color: DIM_INK });

    // Center gold Pioneer DJ logo
    drawPioneerLogo(cx, 234.5, 5.2, GOLD_HEX);

    // Horizontal Crossfader ticks
    const cfU0 = cx - 24, cfU1 = cx + 24, cfV = 251.5;
    for (let i = 0; i <= 10; i++) {
      const uu = cfU0 + ((cfU1 - cfU0) * i) / 10;
      const major = i === 0 || i === 5 || i === 10;
      const len = major ? 4.8 : 2.8;
      line(uu, cfV - 3.0 - len, uu, cfV - 3.0, major ? 0.6 : 0.35, major ? WHITE_INK : DIM_INK);
      line(uu, cfV + 3.0, uu, cfV + 3.0 + len, major ? 0.6 : 0.35, major ? WHITE_INK : DIM_INK);
    }

    // ---------- LEFT & RIGHT DECKS SILKSCREEN ----------
    const decks = [
      { du: 0, fxLabel: 'FX1', deckNum: '3', isLeft: true },
      { du: 299.3, fxLabel: 'FX2', deckNum: '4', isLeft: false },
    ];

    for (const dk of decks) {
      const U = (lu) => dk.du + lu;

      // FX bracket & labels
      line(U(14), 14, U(42), 14, 0.45, GOLD_HEX);
      line(U(58), 14, U(124), 14, 0.45, GOLD_HEX);
      text(dk.fxLabel, U(50), 14, 2.7, { color: GOLD_HEX, weight: '700' });
      text('1', U(26), 21.5, 2.0, { color: WHITE_INK });
      text('2', U(51), 21.5, 2.0, { color: WHITE_INK });
      text('3', U(76), 21.5, 2.0, { color: WHITE_INK });
      text('SELECT', U(26), 35.5, 1.75, { color: DIM_INK });
      text('BEAT ◄', U(51), 35.5, 1.75, { color: DIM_INK });
      text('BEAT ►', U(76), 35.5, 1.75, { color: DIM_INK });

      // FX LEVEL knob box + scale
      rect(U(100), 17, 28, 25, 0.4, GOLD_HEX);
      drawKnobScale(U(114), 29, 7.8, 9, GOLD_HEX, false);
      text('LEVEL', U(114), 40.0, 2.0, { color: WHITE_INK });

      // KEY LOCK / TEMPO RANGE
      text('KEY LOCK', U(154), 21.0, 1.9, { color: WHITE_INK });
      fillRect(U(145.5), 35.0, 17, 3.2, TAN_BOX);
      text('TEMPO RANGE', U(154), 36.6, 1.55, { color: '#141416', weight: '700' });

      // DECK 3 / DECK 4
      text('DECK', U(146), 47.0, 1.85, { color: WHITE_INK });

      // Jog wheel subtle ring outline & REV/FWD arrows
      g.strokeStyle = 'rgba(217,181,92,0.32)';
      g.lineWidth = 2.0;
      g.beginPath();
      g.arc(X(U(83)), Y(109), 65.5 * sx, 0, Math.PI * 2);
      g.stroke();
      text('REV', U(22), 165, 1.85, { color: DIM_INK });
      text('FWD', U(138), 165, 1.85, { color: DIM_INK });

      // TEMPO pitch fader ticks
      text('TEMPO', U(164), 76.5, 2.2, { color: WHITE_INK });
      drawVertFaderTicks(U(164), 84, 148);
      text('-', U(164), 80.5, 2.6, { color: WHITE_INK });
      text('+', U(164), 152.5, 2.6, { color: WHITE_INK });
      text('0', U(154.5), 116, 2.0, { color: GOLD_HEX });

      // Transport labels (left column of deck)
      text('SHIFT', U(19), 172.5, 1.85, { color: TAN_BOX });
      text('SYNC', U(19), 189.0, 1.85, { color: WHITE_INK });
      text('CUE', U(19), 205.5, 2.0, { color: WHITE_INK });
      text('PLAY/PAUSE', U(19), 262.0, 1.9, { color: WHITE_INK });

      // Performance pad mode labels
      const modes = [
        { lu: 53, top: 'HOT CUE', bot: 'BEAT JUMP' },
        { lu: 77, top: 'FX FADE', bot: 'ROLL' },
        { lu: 101, top: 'PAD SCRATCH', bot: 'SLICER' },
        { lu: 125, top: 'SAMPLER', bot: 'TRANS' },
      ];
      for (const m of modes) {
        text(m.top, U(m.lu), 188.5, 1.75, { color: WHITE_INK });
        fillRect(U(m.lu - 9.5), 200.5, 19.0, 3.0, TAN_BOX);
        text(m.bot, U(m.lu), 202.0, 1.45, { color: '#141416', weight: '700' });
      }

      // LOOP & VINYL section (right of pads)
      text('VINYL', U(161), 181.5, 1.8, { color: WHITE_INK });
      line(U(147), 196, U(154), 196, 0.4, WHITE_INK);
      line(U(168), 196, U(175), 196, 0.4, WHITE_INK);
      text('LOOP', U(161), 196, 1.9, { color: WHITE_INK });
      text('AUTO LOOP', U(161), 201.5, 1.55, { color: DIM_INK });
      text('1/2X', U(152), 217.5, 1.65, { color: WHITE_INK });
      text('2X', U(170), 217.5, 1.65, { color: WHITE_INK });
      text('IN', U(152), 231.5, 1.55, { color: TAN_BOX });
      text('OUT', U(170), 231.5, 1.55, { color: TAN_BOX });

      // Bottom-right deck branding
      if (dk.isLeft) {
        drawSeratoLogo(U(158), 251.5, 5.2, WHITE_INK);
      } else {
        text('PERFORMANCE', U(159), 245.0, 2.0, { color: GOLD_HEX, weight: '700' });
        text('DJ CONTROLLER', U(159), 248.2, 2.0, { color: GOLD_HEX, weight: '700' });
        text('DDJ-SB3', U(159), 254.0, 4.0, { color: GOLD_BRIGHT, weight: '800' });
      }
    }

    return {
      map: texFrom(c, true),
      roughnessMap: texFrom(rc, false),
    };
  }

  // =========================================================================
  // 2. FRONT & REAR EDGE PANEL TEXTURES (Metallic Gold Pioneer DJ & serato)
  // =========================================================================
  function buildFrontPanelTexture() {
    const c = makeCanvas(2048, 160);
    if (!c) return null;
    const g = c.getContext('2d');
    g.fillStyle = '#141518';
    g.fillRect(0, 0, c.width, c.height);

    // Subtle horizontal sheen
    const gr = g.createLinearGradient(0, 0, 0, c.height);
    gr.addColorStop(0, 'rgba(255,255,255,0.06)');
    gr.addColorStop(0.5, 'rgba(0,0,0,0)');
    gr.addColorStop(1, 'rgba(0,0,0,0.25)');
    g.fillStyle = gr;
    g.fillRect(0, 0, c.width, c.height);

    // Left: metallic gold "serato"
    const goldGrad = g.createLinearGradient(0, 30, 0, 130);
    goldGrad.addColorStop(0, '#f0d788');
    goldGrad.addColorStop(0.5, '#d4af52');
    goldGrad.addColorStop(1, '#a98430');

    g.fillStyle = goldGrad;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = 'italic 800 52px "Helvetica Neue", Helvetica, Arial, sans-serif';
    g.fillText('serato', c.width * 0.145, c.height * 0.52);

    // Center-left: PHONES label above 3.5mm jack
    g.fillStyle = '#c8c8cc';
    g.font = '600 18px "Helvetica Neue", Helvetica, Arial, sans-serif';
    g.fillText('PHONES', c.width * 0.405, c.height * 0.25);

    // Right: metallic gold "Pioneer DJ"
    g.fillStyle = goldGrad;
    g.font = '800 58px "Helvetica Neue", Helvetica, Arial, sans-serif';
    g.fillText('Pioneer DJ', c.width * 0.77, c.height * 0.52);

    return texFrom(c, true);
  }

  function buildRearPanelTexture() {
    const c = makeCanvas(2048, 160);
    if (!c) return null;
    const g = c.getContext('2d');
    g.fillStyle = '#141518';
    g.fillRect(0, 0, c.width, c.height);

    const gr = g.createLinearGradient(0, 0, 0, c.height);
    gr.addColorStop(0, 'rgba(255,255,255,0.05)');
    gr.addColorStop(1, 'rgba(0,0,0,0.28)');
    g.fillStyle = gr;
    g.fillRect(0, 0, c.width, c.height);

    const goldGrad = g.createLinearGradient(0, 30, 0, 130);
    goldGrad.addColorStop(0, '#f0d788');
    goldGrad.addColorStop(0.5, '#d4af52');
    goldGrad.addColorStop(1, '#a98430');

    // Viewed from rear (-Z looking toward +Z):
    // Left side of texture corresponds to +X (Deck 2 rear), Right side to -X (Deck 1 rear)
    g.fillStyle = goldGrad;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = '800 58px "Helvetica Neue", Helvetica, Arial, sans-serif';
    g.fillText('Pioneer DJ', c.width * 0.22, c.height * 0.52);

    g.font = 'italic 800 50px "Helvetica Neue", Helvetica, Arial, sans-serif';
    g.fillText('serato', c.width * 0.54, c.height * 0.52);

    // I/O labels on right side of rear panel (x = 0.67..0.92 of texture)
    g.fillStyle = '#c8c8cc';
    g.font = '600 17px "Helvetica Neue", Helvetica, Arial, sans-serif';
    g.fillText('USB', c.width * 0.725, c.height * 0.20);
    g.fillText('MASTER', c.width * 0.805, c.height * 0.20);
    g.fillText('MIC', c.width * 0.885, c.height * 0.20);
    g.font = '600 13px "Helvetica Neue", Helvetica, Arial, sans-serif';
    g.fillText('L', c.width * 0.785, c.height * 0.88);
    g.fillText('R', c.width * 0.825, c.height * 0.88);
    g.fillText('LEVEL', c.width * 0.915, c.height * 0.20);

    return texFrom(c, true);
  }

  // =========================================================================
  // 3. BRUSHED GOLD JOG PLATTER & CONCENTRIC STRIPED CENTER TEXTURES
  // =========================================================================
  function buildJogTopTextures() {
    const S = 1024;
    const c = makeCanvas(S, S);
    const rc = makeCanvas(S, S);
    if (!c || !rc) return { map: null, roughnessMap: null };

    const g = c.getContext('2d');
    const rg = rc.getContext('2d');
    const mid = S / 2;

    // Radial anisotropic butterfly sheen (conic brushed gold aluminum)
    g.fillStyle = '#cfb055';
    g.fillRect(0, 0, S, S);
    rg.fillStyle = '#484848';
    rg.fillRect(0, 0, S, S);

    const slices = 360;
    for (let i = 0; i < slices; i++) {
      const a0 = (i / slices) * Math.PI * 2;
      const a1 = ((i + 1.2) / slices) * Math.PI * 2;
      // Classic brushed-aluminum X/butterfly specular lobes
      const lobe = Math.cos(a0 * 2 - 0.65);
      const lobe2 = Math.cos(a0 * 4 + 0.4) * 0.22;
      const v = 0.5 + 0.38 * lobe + lobe2;
      const r = Math.min(255, Math.round(176 + v * 76));
      const gr = Math.min(255, Math.round(134 + v * 70));
      const b = Math.min(255, Math.round(42 + v * 48));
      g.fillStyle = 'rgb(' + r + ',' + gr + ',' + b + ')';
      g.beginPath();
      g.moveTo(mid, mid);
      g.arc(mid, mid, mid, a0, a1);
      g.closePath();
      g.fill();

      const rv = Math.round(55 + (1 - v) * 45);
      rg.fillStyle = 'rgb(' + rv + ',' + rv + ',' + rv + ')';
      rg.beginPath();
      rg.moveTo(mid, mid);
      rg.arc(mid, mid, mid, a0, a1);
      rg.closePath();
      rg.fill();
    }

    // Ultra-fine concentric brushed lathe grooves
    const rnd = mulberry(9099);
    for (let rad = 180; rad < mid - 2; rad += 1.4) {
      const bright = rnd() > 0.5;
      g.strokeStyle = bright
        ? 'rgba(255,245,205,' + (0.04 + rnd() * 0.08).toFixed(3) + ')'
        : 'rgba(95,70,18,' + (0.04 + rnd() * 0.07).toFixed(3) + ')';
      g.lineWidth = 0.9;
      g.beginPath();
      g.arc(mid, mid, rad, 0, Math.PI * 2);
      g.stroke();
    }

    // Subtle outer bevel highlight ring
    g.strokeStyle = 'rgba(255,244,198,0.55)';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(mid, mid, mid - 5, 0, Math.PI * 2);
    g.stroke();

    // -------- Center black-and-silver concentric striped graphic disc --------
    // Outer radius of center graphic ~45% of top disc radius
    const cr = mid * 0.46;

    // Dark recessed separator ring
    g.fillStyle = '#0e0f12';
    g.beginPath();
    g.arc(mid, mid, cr + 6, 0, Math.PI * 2);
    g.fill();

    // Thin silver outer ring
    g.strokeStyle = '#d8dce2';
    g.lineWidth = 5;
    g.beginPath();
    g.arc(mid, mid, cr, 0, Math.PI * 2);
    g.stroke();

    // Outer stroboscopic radial striped band (cr * 0.72 to cr * 0.96)
    const barsOuter = 72;
    for (let i = 0; i < barsOuter; i++) {
      const a0 = (i / barsOuter) * Math.PI * 2;
      const a1 = ((i + 0.48) / barsOuter) * Math.PI * 2;
      g.fillStyle = '#e2e6ec';
      g.beginPath();
      g.arc(mid, mid, cr * 0.95, a0, a1);
      g.arc(mid, mid, cr * 0.74, a1, a0, true);
      g.closePath();
      g.fill();
    }

    // Dark ring + thin silver circle
    g.strokeStyle = '#b4b9c2';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(mid, mid, cr * 0.69, 0, Math.PI * 2);
    g.stroke();

    // Inner radial striped band (cr * 0.46 to cr * 0.65)
    const barsInner = 48;
    for (let i = 0; i < barsInner; i++) {
      const a0 = (i / barsInner) * Math.PI * 2;
      const a1 = ((i + 0.45) / barsInner) * Math.PI * 2;
      g.fillStyle = '#cfd4dc';
      g.beginPath();
      g.arc(mid, mid, cr * 0.64, a0, a1);
      g.arc(mid, mid, cr * 0.46, a1, a0, true);
      g.closePath();
      g.fill();
    }

    // Inner glossy black hub with subtle concentric silver rings
    const hubGrad = g.createRadialGradient(mid - 14, mid - 14, 4, mid, mid, cr * 0.43);
    hubGrad.addColorStop(0, '#2a2d33');
    hubGrad.addColorStop(0.55, '#111216');
    hubGrad.addColorStop(1, '#090a0c');
    g.fillStyle = hubGrad;
    g.beginPath();
    g.arc(mid, mid, cr * 0.43, 0, Math.PI * 2);
    g.fill();

    g.strokeStyle = 'rgba(225,230,238,0.75)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(mid, mid, cr * 0.36, 0, Math.PI * 2);
    g.stroke();

    g.strokeStyle = 'rgba(210,215,222,0.5)';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(mid, mid, cr * 0.22, 0, Math.PI * 2);
    g.stroke();

    // Glossy roughness on center graphic
    rg.fillStyle = '#262626';
    rg.beginPath();
    rg.arc(mid, mid, cr + 4, 0, Math.PI * 2);
    rg.fill();

    return {
      map: texFrom(c, true),
      roughnessMap: texFrom(rc, false),
    };
  }

  // Transport button cap textures (Play/Pause & Cue)
  function buildTransportTex(kind) {
    const c = makeCanvas(256, 256);
    if (!c) return null;
    const g = c.getContext('2d');
    const mid = 128;
    const bg = g.createRadialGradient(mid - 16, mid - 16, 10, mid, mid, 128);
    bg.addColorStop(0, '#2c2e34');
    bg.addColorStop(1, '#151619');
    g.fillStyle = bg;
    g.fillRect(0, 0, 256, 256);

    // Fine circular brushed rings
    for (let r = 20; r < 116; r += 3) {
      g.strokeStyle = 'rgba(255,255,255,0.03)';
      g.lineWidth = 1;
      g.beginPath();
      g.arc(mid, mid, r, 0, Math.PI * 2);
      g.stroke();
    }

    g.fillStyle = '#e4e6ea';
    if (kind === 'play') {
      // Play triangle
      g.beginPath();
      g.moveTo(82, 92);
      g.lineTo(132, 128);
      g.lineTo(82, 164);
      g.closePath();
      g.fill();
      // Pause bars
      g.fillRect(144, 96, 13, 64);
      g.fillRect(167, 96, 13, 64);
    } else {
      g.font = '700 48px "Helvetica Neue", Helvetica, Arial, sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText('CUE', mid, mid + 2);
    }
    return texFrom(c, true);
  }

  // =========================================================================
  // 4. SHARED MATERIALS
  // =========================================================================
  const fpTex = buildFaceplateTextures();
  const jogTex = buildJogTopTextures();
  const frontTex = buildFrontPanelTexture();
  const rearTex = buildRearPanelTexture();

  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x16171a,
    roughness: 0.48,
    metalness: 0.18,
  });
  const chassisDarkMat = new THREE.MeshStandardMaterial({
    color: 0x0e0f12,
    roughness: 0.62,
    metalness: 0.1,
  });
  const faceplateMat = new THREE.MeshStandardMaterial({
    map: fpTex.map,
    roughnessMap: fpTex.roughnessMap,
    roughness: 0.85,
    metalness: 0.28,
  });
  const frontEdgeMat = new THREE.MeshStandardMaterial({
    map: frontTex,
    roughness: 0.36,
    metalness: 0.25,
  });
  const rearEdgeMat = new THREE.MeshStandardMaterial({
    map: rearTex,
    roughness: 0.36,
    metalness: 0.25,
  });
  const goldRimMat = new THREE.MeshStandardMaterial({
    color: 0xd4a846,
    metalness: 0.90,
    roughness: 0.22,
  });
  const jogTopMat = new THREE.MeshStandardMaterial({
    map: jogTex.map,
    roughnessMap: jogTex.roughnessMap,
    metalness: 0.86,
    roughness: 0.55,
  });
  const goldAccentMat = new THREE.MeshStandardMaterial({
    color: 0xd8b24c,
    metalness: 0.85,
    roughness: 0.25,
  });
  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xd4d8de,
    metalness: 0.9,
    roughness: 0.22,
  });
  const brushedSilverMat = new THREE.MeshStandardMaterial({
    color: 0xbec3cb,
    metalness: 0.82,
    roughness: 0.3,
  });
  const knobBodyMat = new THREE.MeshStandardMaterial({
    color: 0x1a1b1f,
    roughness: 0.52,
    metalness: 0.15,
  });
  const knobTopMat = new THREE.MeshStandardMaterial({
    color: 0x22242a,
    roughness: 0.36,
    metalness: 0.28,
  });
  const pointerWhiteMat = new THREE.MeshStandardMaterial({
    color: 0xf0f0f2,
    roughness: 0.35,
    metalness: 0.05,
  });
  const faderCapMat = new THREE.MeshStandardMaterial({
    color: 0x1b1c20,
    roughness: 0.42,
    metalness: 0.2,
  });
  const slotMat = new THREE.MeshStandardMaterial({
    color: 0x050507,
    roughness: 0.9,
    metalness: 0.05,
  });
  const buttonDarkMat = new THREE.MeshStandardMaterial({
    color: 0x26282e,
    roughness: 0.48,
    metalness: 0.15,
  });
  const buttonSilverMat = new THREE.MeshStandardMaterial({
    color: 0x3b3e46,
    roughness: 0.4,
    metalness: 0.35,
  });
  const rubberFootMat = new THREE.MeshStandardMaterial({
    color: 0x0b0b0d,
    roughness: 0.92,
    metalness: 0.0,
  });

  // =========================================================================
  // 5. CHASSIS GEOMETRY (with chamfered lower edges & rubber feet at y=0)
  // =========================================================================
  // Build custom chamfered lower hull frustum (y = FOOT_H to FOOT_H + CHAMFER_H)
  function buildChamferedBase(wTop, dTop, wBot, dBot, yBot, yTop) {
    const hwT = wTop / 2, hdT = dTop / 2;
    const hwB = wBot / 2, hdB = dBot / 2;
    const verts = new Float32Array([
      // bottom 4 (0..3)
      -hwB, yBot, -hdB,  hwB, yBot, -hdB,  hwB, yBot,  hdB, -hwB, yBot,  hdB,
      // top 4 (4..7)
      -hwT, yTop, -hdT,  hwT, yTop, -hdT,  hwT, yTop,  hdT, -hwT, yTop,  hdT,
    ]);
    const idx = [
      // bottom face
      0, 1, 2,  0, 2, 3,
      // rear (-Z)
      0, 4, 5,  0, 5, 1,
      // right (+X)
      1, 5, 6,  1, 6, 2,
      // front (+Z)
      2, 6, 7,  2, 7, 3,
      // left (-X)
      3, 7, 4,  3, 4, 0,
      // top face
      4, 7, 6,  4, 6, 5,
    ];
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(verts, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  const lowerBase = new THREE.Mesh(
    buildChamferedBase(W, D, W - 22, D - 18, FOOT_H, FOOT_H + CHAMFER_H),
    chassisDarkMat
  );
  mm.add(lowerBase);

  // Upper vertical chassis body (y = FOOT_H + CHAMFER_H to BODY_TOP)
  const upperH = BODY_TOP - (FOOT_H + CHAMFER_H);
  const upperMats = [
    chassisMat,      // +X right
    chassisMat,      // -X left
    faceplateMat,    // +Y top faceplate
    chassisDarkMat,  // -Y bottom
    frontEdgeMat,    // +Z front panel with gold serato & Pioneer DJ
    rearEdgeMat,     // -Z rear panel with gold Pioneer DJ & serato
  ];
  const upperBody = new THREE.Mesh(new THREE.BoxGeometry(W, upperH, D), upperMats);
  upperBody.position.set(0, FOOT_H + CHAMFER_H + upperH / 2, 0);
  mm.add(upperBody);

  // 4 rubber feet sitting cleanly at y = 0
  for (const fx of [-W / 2 + 28, W / 2 - 28]) {
    for (const fz of [-D / 2 + 24, D / 2 - 24]) {
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(9.0, 8.2, FOOT_H, 24), rubberFootMat);
      foot.position.set(fx, FOOT_H / 2, fz);
      mm.add(foot);
    }
  }

  // =========================================================================
  // 6. SIGNATURE BRUSHED-GOLD FLUTED / SCALLOPED JOG WHEELS
  // =========================================================================
  function buildScallopedJogRimGeo(rBot, rTop, height, flutes = 24, segsU = 240, segsV = 10) {
    const positions = [];
    const uvs = [];
    const indices = [];

    for (let iv = 0; iv <= segsV; iv++) {
      const t = iv / segsV; // 0 = bottom, 1 = top
      const y = t * height;
      const baseR = rBot + (rTop - rBot) * Math.pow(t, 0.85);
      // Scallops are deepest in the middle-upper bevel band and smoothly fade at bottom & top rims
      const envelope = Math.sin(t * Math.PI);
      const scallopAmp = 2.05 * Math.pow(envelope, 0.72);

      for (let iu = 0; iu <= segsU; iu++) {
        const u = iu / segsU;
        const theta = u * Math.PI * 2;
        // Concave finger-grip scallop profile around the circumference
        const wave = Math.cos(theta * flutes);
        // Sharpen ridges slightly, broaden concave valleys
        const shaped = wave > 0 ? Math.pow(wave, 0.75) : -Math.pow(-wave, 1.15);
        const rad = baseR + shaped * scallopAmp;
        positions.push(Math.cos(theta) * rad, y, Math.sin(theta) * rad);
        uvs.push(u * 4, t);
      }
    }

    const row = segsU + 1;
    for (let iv = 0; iv < segsV; iv++) {
      for (let iu = 0; iu < segsU; iu++) {
        const a = iv * row + iu;
        const b = a + 1;
        const c = (iv + 1) * row + iu;
        const d = c + 1;
        indices.push(a, c, b);
        indices.push(b, c, d);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  const scallopedRimGeo = buildScallopedJogRimGeo(63.2, 56.2, 13.5, 24, 240, 10);

  function createJogWheel(u, v, name) {
    const jogGroup = new THREE.Group();
    jogGroup.name = name;
    jogGroup.position.set(px(u), BODY_TOP, pz(v));

    // Recessed dark well ring on deck
    const well = new THREE.Mesh(new THREE.CylinderGeometry(64.6, 65.2, 1.2, 64), chassisDarkMat);
    well.position.y = 0.4;
    jogGroup.add(well);

    // Lower dark-gold shadow base ring
    const baseRing = new THREE.Mesh(new THREE.CylinderGeometry(63.0, 63.6, 2.2, 64), goldRimMat);
    baseRing.position.y = 1.1;
    jogGroup.add(baseRing);

    // 3D Fluted/Scalloped brushed-gold outer grip rim
    const rim = new THREE.Mesh(scallopedRimGeo, goldRimMat);
    rim.position.y = 1.5;
    jogGroup.add(rim);

    // Top chamfered brushed-gold bezel lip
    const topLip = new THREE.Mesh(new THREE.CylinderGeometry(54.8, 56.2, 1.2, 72), goldRimMat);
    topLip.position.y = 15.0;
    jogGroup.add(topLip);

    // Main flat brushed-gold top platter + black/silver concentric striped center graphic
    const topDisc = new THREE.Mesh(new THREE.CylinderGeometry(54.6, 54.6, 0.8, 72), [
      goldRimMat,
      jogTopMat,
      chassisDarkMat,
    ]);
    topDisc.position.y = 15.65;
    jogGroup.add(topDisc);

    // Subtle raised metallic trim ring around center graphic
    const centerTrim = new THREE.Mesh(new THREE.TorusGeometry(25.2, 0.45, 12, 64), brushedSilverMat);
    centerTrim.rotation.x = Math.PI / 2;
    centerTrim.position.y = 16.08;
    jogGroup.add(centerTrim);

    mm.add(jogGroup);
    return jogGroup;
  }

  const leftJog = createJogWheel(83, 109, 'leftJog');
  const rightJog = createJogWheel(299.3 + 83, 109, 'rightJog');

  // =========================================================================
  // 7. FLUTED ROTARY KNOBS & ENCODER FACTORY
  // =========================================================================
  function buildFlutedKnobGeo(rBot, rTop, h, flutes = 12) {
    const segsU = flutes * 6;
    const positions = [];
    const indices = [];
    for (let iv = 0; iv <= 1; iv++) {
      const y = iv * h;
      const baseR = iv === 0 ? rBot : rTop;
      for (let iu = 0; iu <= segsU; iu++) {
        const theta = (iu / segsU) * Math.PI * 2;
        const rad = baseR + Math.cos(theta * flutes) * 0.35;
        positions.push(Math.cos(theta) * rad, y, Math.sin(theta) * rad);
      }
    }
    const row = segsU + 1;
    for (let iu = 0; iu < segsU; iu++) {
      const a = iu, b = iu + 1, c = row + iu, d = row + iu + 1;
      indices.push(a, c, b, b, c, d);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }

  function addRotaryKnob(u, v, opts = {}) {
    const rBot = opts.rBot || 6.6;
    const rTop = opts.rTop || 5.4;
    const h = opts.h || 17.5;
    const angle = opts.angle ?? 0; // 0 = pointing toward rear (-Z)
    const goldAccent = !!opts.goldAccent;
    const isEncoder = !!opts.isEncoder;

    const g = new THREE.Group();
    g.position.set(px(u), BODY_TOP, pz(v));
    g.rotation.y = angle;

    // Base collar / skirt
    const skirt = new THREE.Mesh(
      new THREE.CylinderGeometry(rBot + 1.0, rBot + 1.4, 2.0, 28),
      goldAccent ? goldAccentMat : chassisDarkMat
    );
    skirt.position.y = 1.0;
    g.add(skirt);

    // Fluted black body
    const body = new THREE.Mesh(buildFlutedKnobGeo(rBot, rTop, h - 2.0, isEncoder ? 18 : 12), knobBodyMat);
    body.position.y = 2.0;
    g.add(body);

    // Top cap
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(rTop - 0.1, rTop + 0.1, 1.2, 28), knobTopMat);
    cap.position.y = h - 0.2;
    g.add(cap);

    // Pointer indicator line (unless infinite browse encoder)
    if (!isEncoder) {
      const pMat = goldAccent ? goldAccentMat : pointerWhiteMat;
      // Top radial stripe
      const pTop = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.5, rTop * 0.78), pMat);
      pTop.position.set(0, h + 0.45, -rTop * 0.42);
      g.add(pTop);
      // Front vertical stripe down the face of the knob
      const pSide = new THREE.Mesh(new THREE.BoxGeometry(1.2, h * 0.62, 0.7), pMat);
      pSide.position.set(0, h * 0.64, -rTop - 0.15);
      pSide.rotation.x = Math.atan2(rBot - rTop, h);
      g.add(pSide);
    } else {
      // Concave dimple on Browse encoder
      const ring = new THREE.Mesh(new THREE.TorusGeometry(rTop * 0.72, 0.35, 10, 32), brushedSilverMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = h + 0.4;
      g.add(ring);
    }

    mm.add(g);
    return g;
  }

  // Mixer rotary knobs
  addRotaryKnob(241.3, 28, { rBot: 8.2, rTop: 7.4, h: 15.0, isEncoder: true }); // BROWSE
  addRotaryKnob(241.3, 60, { rBot: 6.4, rTop: 5.2, h: 16.5, angle: -0.45 });     // MASTER LEVEL
  addRotaryKnob(241.3, 104, { rBot: 6.4, rTop: 5.2, h: 16.5, angle: 0.35 });     // HEADPHONES LEVEL

  for (const ku of [203.0, 279.6]) {
    addRotaryKnob(ku, 48, { rBot: 6.3, rTop: 5.1, h: 16.5, angle: 0.15 });                     // TRIM
    addRotaryKnob(ku, 73, { rBot: 6.4, rTop: 5.2, h: 17.0, angle: 0.0 });                      // HI
    addRotaryKnob(ku, 98, { rBot: 6.4, rTop: 5.2, h: 17.0, angle: 0.0 });                      // MID
    addRotaryKnob(ku, 123, { rBot: 6.4, rTop: 5.2, h: 17.0, angle: 0.0 });                     // LOW
    addRotaryKnob(ku, 152, { rBot: 8.8, rTop: 7.4, h: 18.5, angle: 0.0, goldAccent: true });   // FILTER
  }

  // FX1 & FX2 LEVEL knobs (gold accented)
  addRotaryKnob(114, 29, { rBot: 7.4, rTop: 6.1, h: 17.5, angle: -0.35, goldAccent: true });
  addRotaryKnob(299.3 + 114, 29, { rBot: 7.4, rTop: 6.1, h: 17.5, angle: 0.3, goldAccent: true });

  // =========================================================================
  // 8. FADERS (2 Channel Faders, 1 Crossfader, 2 Tempo Faders)
  // =========================================================================
  function createFader(u, v, lenMm, horizontal, initFrac = 0.5, capW = 14.0, capD = 10.5, capH = 11.5) {
    const faderRoot = new THREE.Group();
    faderRoot.position.set(px(u), BODY_TOP, pz(v));

    // Recessed slot
    const slotW = horizontal ? lenMm : 3.2;
    const slotD = horizontal ? 3.2 : lenMm;
    const slot = new THREE.Mesh(new THREE.BoxGeometry(slotW, 0.8, slotD), slotMat);
    slot.position.y = 0.1;
    faderRoot.add(slot);

    // Movable cap group
    const capGroup = new THREE.Group();
    const travel = lenMm - 10;
    const offset = (initFrac - 0.5) * travel;
    if (horizontal) capGroup.position.x = offset;
    else capGroup.position.z = offset;

    // Metal stem
    const stem = new THREE.Mesh(new THREE.BoxGeometry(horizontal ? 2.2 : 6.0, 5.0, horizontal ? 6.0 : 2.2), chromeMat);
    stem.position.y = 2.5;
    capGroup.add(stem);

    // Contoured Pioneer DJ fader cap
    const wX = horizontal ? capD : capW;
    const dZ = horizontal ? capW : capD;
    const capBase = new THREE.Mesh(new THREE.BoxGeometry(wX, capH * 0.62, dZ), faderCapMat);
    capBase.position.y = 3.5 + capH * 0.31;
    capGroup.add(capBase);

    const capTop = new THREE.Mesh(new THREE.BoxGeometry(wX * 0.86, capH * 0.42, dZ * 0.86), faderCapMat);
    capTop.position.y = 3.5 + capH * 0.78;
    capGroup.add(capTop);

    // Crisp white/silver index stripe across the top of the fader cap
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(horizontal ? 1.4 : wX * 0.88, 0.6, horizontal ? dZ * 0.88 : 1.4),
      pointerWhiteMat
    );
    stripe.position.y = 3.5 + capH + 0.1;
    capGroup.add(stripe);

    faderRoot.add(capGroup);
    mm.add(faderRoot);

    capGroup.userData = { horizontal, travel, basePos: offset };
    return capGroup;
  }

  // Channel 1 & 2 volume faders (near top = high volume)
  const ch1Fader = createFader(205.0, 201.0, 48, false, 0.18, 15.0, 10.5, 11.5);
  const ch2Fader = createFader(277.6, 201.0, 48, false, 0.28, 15.0, 10.5, 11.5);
  // Horizontal Crossfader at bottom center
  const crossfader = createFader(241.3, 251.5, 48, true, 0.5, 15.5, 10.5, 11.5);
  // Left & Right TEMPO pitch faders
  createFader(164.0, 116.0, 64, false, 0.5, 13.5, 10.0, 10.5);
  createFader(299.3 + 164.0, 116.0, 64, false, 0.5, 13.5, 10.0, 10.5);

  // =========================================================================
  // 9. DUAL 5-SEGMENT LED CHANNEL LEVEL METERS
  // =========================================================================
  const meterChannels = [];
  for (let ch = 0; ch < 2; ch++) {
    const mu = ch === 0 ? 236.5 : 246.1;
    // Dark smoked backing window
    const back = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.7, 42.0), slotMat);
    back.position.set(px(mu), BODY_TOP + 0.35, pz(200.0));
    mm.add(back);

    const segs = [];
    for (let i = 0; i < 5; i++) {
      // i = 0 is top (red/clip), i = 1 amber, i = 2..4 green
      const col = i === 0 ? 0xff2c1a : i === 1 ? 0xffaa1a : 0x36e650;
      const mat = new THREE.MeshStandardMaterial({
        color: col,
        emissive: col,
        emissiveIntensity: 0.12,
        roughness: 0.3,
      });
      const seg = new THREE.Mesh(new THREE.BoxGeometry(4.8, 0.65, 5.2), mat);
      const sv = 183.5 + i * 8.2;
      seg.position.set(px(mu), BODY_TOP + 0.72, pz(sv));
      mm.add(seg);
      segs.push(mat);
    }
    meterChannels.push({ segs, seed: ch + 1 });
  }

  // =========================================================================
  // 10. PERFORMANCE PADS, TRANSPORT BUTTONS, MODE & UTILITY BUTTONS
  // =========================================================================
  const playTex = buildTransportTex('play');
  const cueTex = buildTransportTex('cue');
  const playCapMat = new THREE.MeshStandardMaterial({ map: playTex, roughness: 0.36, metalness: 0.25 });
  const cueCapMat = new THREE.MeshStandardMaterial({ map: cueTex, roughness: 0.36, metalness: 0.25 });

  function addRectButton(u, v, w, d, h = 2.6, mat = buttonDarkMat, ledCol = null) {
    const g = new THREE.Group();
    g.position.set(px(u), BODY_TOP, pz(v));
    const bezel = new THREE.Mesh(new THREE.BoxGeometry(w + 1.4, 0.8, d + 1.4), slotMat);
    bezel.position.y = 0.4;
    g.add(bezel);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    cap.position.y = h / 2 + 0.3;
    g.add(cap);
    if (ledCol) {
      const lm = new THREE.MeshStandardMaterial({
        color: ledCol,
        emissive: ledCol,
        emissiveIntensity: 0.8,
        roughness: 0.3,
      });
      const strip = new THREE.Mesh(new THREE.BoxGeometry(w * 0.65, 0.4, 1.1), lm);
      strip.position.set(0, h + 0.4, 0);
      g.add(strip);
    }
    mm.add(g);
    return g;
  }

  function addRoundButton(u, v, r = 4.6, h = 2.6, mat = buttonDarkMat) {
    const g = new THREE.Group();
    g.position.set(px(u), BODY_TOP, pz(v));
    const well = new THREE.Mesh(new THREE.CylinderGeometry(r + 0.8, r + 1.0, 0.8, 28), slotMat);
    well.position.y = 0.4;
    g.add(well);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.94, r, h, 28), mat);
    cap.position.y = h / 2 + 0.3;
    g.add(cap);
    mm.add(g);
    return g;
  }

  function addTransportButton(u, v, kind) {
    const r = 10.6;
    const g = new THREE.Group();
    g.position.set(px(u), BODY_TOP, pz(v));

    // Recessed well
    const well = new THREE.Mesh(new THREE.CylinderGeometry(r + 1.4, r + 1.6, 0.8, 40), slotMat);
    well.position.y = 0.4;
    g.add(well);

    // Brushed metallic bevel rim
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 1.0, 14, 44), brushedSilverMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 2.3;
    g.add(ring);

    // Inner dark metallic cap with Play/Pause or CUE icon
    const capMat = kind === 'play' ? playCapMat : cueCapMat;
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(r - 0.8, r - 0.6, 2.5, 40), [
      knobBodyMat,
      capMat,
      knobBodyMat,
    ]);
    cap.position.y = 1.4;
    cap.rotation.y = Math.PI / 2;
    g.add(cap);

    mm.add(g);
    return g;
  }

  // Mixer buttons: LOAD (Ch1, Ch2) & CUE (1, MASTER, 2)
  addRectButton(203.0, 24.0, 11.0, 5.5, 2.6, buttonDarkMat);
  addRectButton(279.6, 24.0, 11.0, 5.5, 2.6, buttonDarkMat);
  addRectButton(224.5, 138.0, 8.8, 7.2, 2.8, buttonDarkMat, 0xff9a2e);
  addRectButton(241.3, 138.0, 10.5, 7.2, 2.8, buttonDarkMat);
  addRectButton(258.1, 138.0, 8.8, 7.2, 2.8, buttonDarkMat);

  // Per-deck pads, transport, FX, and loop buttons
  const pads = [];
  for (let dIdx = 0; dIdx < 2; dIdx++) {
    const du = dIdx === 0 ? 0 : 299.3;
    const U = (lu) => du + lu;

    // FX 1/2/3 buttons + KEY LOCK
    addRectButton(U(26), 28, 16.5, 6.2, 2.5, buttonSilverMat);
    addRectButton(U(51), 28, 16.5, 6.2, 2.5, buttonSilverMat);
    addRectButton(U(76), 28, 16.5, 6.2, 2.5, buttonSilverMat);
    addRectButton(U(154), 28.5, 14.5, 7.2, 2.6, buttonSilverMat);

    // DECK 3 / DECK 4 round button
    addRoundButton(U(146), 55.5, 4.8, 2.5, buttonDarkMat);

    // Transport column: SHIFT, SYNC, CUE, PLAY/PAUSE
    addRectButton(U(19), 179.5, 8.5, 6.2, 2.5, buttonDarkMat);
    addRoundButton(U(19), 196.0, 4.8, 2.5, buttonDarkMat);
    addTransportButton(U(19), 220.0, 'cue');
    addTransportButton(U(19), 247.0, 'play');

    // 4 Mode buttons above pads
    for (let m = 0; m < 4; m++) {
      addRectButton(U(53 + m * 24), 194.8, 18.5, 5.2, 2.3, buttonSilverMat, m === 0 ? 0xeb5a3c : null);
    }

    // 8 Matte Dark-Grey Backlit-Rimmed Rubber Performance Pads (2 rows x 4 cols)
    for (let row = 0; row < 2; row++) {
      for (let col = 0; col < 4; col++) {
        const pu = U(53 + col * 24);
        const pv = row === 0 ? 216.0 : 240.0;
        const padGroup = new THREE.Group();
        padGroup.name = 'pad_d' + (dIdx + 1) + '_r' + row + '_c' + col;
        padGroup.position.set(px(pu), BODY_TOP, pz(pv));

        // Subtle backlit translucent rim frame
        const rimMat = new THREE.MeshStandardMaterial({
          color: 0x3b3e45,
          emissive: 0x4a5568,
          emissiveIntensity: 0.22,
          roughness: 0.4,
        });
        const rim = new THREE.Mesh(new THREE.BoxGeometry(20.6, 1.1, 18.6), rimMat);
        rim.position.y = 0.55;
        padGroup.add(rim);

        // Matte dark-grey rubber pad cap
        const padMat = new THREE.MeshStandardMaterial({
          color: 0x2b2d33,
          roughness: 0.82,
          metalness: 0.04,
        });
        const cap = new THREE.Mesh(new THREE.BoxGeometry(19.0, 3.0, 17.0), padMat);
        cap.position.y = 2.0;
        padGroup.add(cap);

        padGroup.userData = { rimMat, padMat, deck: dIdx + 1, row, col };
        mm.add(padGroup);
        pads.push(padGroup);
      }
    }

    // VINYL & LOOP buttons
    addRectButton(U(161), 188.0, 12.0, 5.2, 2.3, buttonSilverMat);
    addRectButton(U(161), 208.5, 13.0, 6.2, 2.6, buttonDarkMat);
    addRectButton(U(152), 224.5, 10.5, 5.8, 2.4, buttonDarkMat);
    addRectButton(U(170), 224.5, 10.5, 5.8, 2.4, buttonDarkMat);
  }

  // =========================================================================
  // 11. FRONT & REAR I/O PORTS
  // =========================================================================
  const edgeMidY = FOOT_H + CHAMFER_H + upperH * 0.48;

  // Front panel (+Z): recessed 3.5mm PHONES jack at u = 195.5 (40.5% of width)
  {
    const fx = px(W * 0.405);
    const fz = D / 2;
    const bezel = new THREE.Mesh(new THREE.CylinderGeometry(4.2, 4.2, 1.2, 24), chassisDarkMat);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.set(fx, edgeMidY - 1.5, fz + 0.3);
    mm.add(bezel);
    const bore = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 1.5, 20), slotMat);
    bore.rotation.x = Math.PI / 2;
    bore.position.set(fx, edgeMidY - 1.5, fz + 0.4);
    mm.add(bore);
  }

  // Rear panel (-Z): Kensington, USB-B, White/Red RCA Master Out, 1/4" Mic + Gold Nut + Mic Level
  // Note: Looking from rear (-Z toward +Z), texture right side (0.67..0.93) maps to -X side!
  {
    const rz = -D / 2;
    const rearX = (texFrac) => W / 2 - texFrac * W; // texFrac=0 is +X, texFrac=1 is -X

    // Recessed dark I/O bay backing plate
    const bay = new THREE.Mesh(new THREE.BoxGeometry(148, 17, 1.0), chassisDarkMat);
    bay.position.set(rearX(0.805), edgeMidY - 1.5, rz - 0.15);
    mm.add(bay);

    // Kensington lock slot (texFrac ~0.68)
    const kens = new THREE.Mesh(new THREE.BoxGeometry(7.0, 3.2, 1.5), slotMat);
    kens.position.set(rearX(0.68), edgeMidY - 1.5, rz - 0.3);
    mm.add(kens);

    // USB-B square port (texFrac ~0.725)
    const usbOuter = new THREE.Mesh(new THREE.BoxGeometry(12.2, 11.0, 1.6), chromeMat);
    usbOuter.position.set(rearX(0.725), edgeMidY - 1.5, rz - 0.5);
    mm.add(usbOuter);
    const usbIn = new THREE.Mesh(new THREE.BoxGeometry(9.2, 8.2, 1.8), slotMat);
    usbIn.position.set(rearX(0.725), edgeMidY - 1.5, rz - 0.6);
    mm.add(usbIn);
    const usbTongue = new THREE.Mesh(new THREE.BoxGeometry(4.4, 3.6, 1.9), buttonSilverMat);
    usbTongue.position.set(rearX(0.725), edgeMidY - 1.5, rz - 0.65);
    mm.add(usbTongue);

    // White (L) & Red (R) RCA Master Out jacks
    const rcaWhiteMat = new THREE.MeshStandardMaterial({ color: 0xeae6de, roughness: 0.38 });
    const rcaRedMat = new THREE.MeshStandardMaterial({ color: 0xc8221c, roughness: 0.38 });
    const addRca = (texFrac, insMat) => {
      const rx = rearX(texFrac);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(5.2, 5.2, 2.8, 24), chromeMat);
      collar.rotation.x = Math.PI / 2;
      collar.position.set(rx, edgeMidY - 1.5, rz - 1.2);
      mm.add(collar);
      const ins = new THREE.Mesh(new THREE.CylinderGeometry(4.0, 4.0, 3.1, 24), insMat);
      ins.rotation.x = Math.PI / 2;
      ins.position.set(rx, edgeMidY - 1.5, rz - 1.3);
      mm.add(ins);
      const hole = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 1.7, 3.4, 16), slotMat);
      hole.rotation.x = Math.PI / 2;
      hole.position.set(rx, edgeMidY - 1.5, rz - 1.4);
      mm.add(hole);
    };
    addRca(0.785, rcaWhiteMat);
    addRca(0.825, rcaRedMat);

    // 1/4" MIC TRS jack with metallic gold hex nut/collar (texFrac ~0.885)
    const micX = rearX(0.885);
    const micNut = new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 2.4, 6), goldAccentMat);
    micNut.rotation.x = Math.PI / 2;
    micNut.position.set(micX, edgeMidY - 1.5, rz - 1.1);
    mm.add(micNut);
    const micRing = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 2.8, 24), goldAccentMat);
    micRing.rotation.x = Math.PI / 2;
    micRing.position.set(micX, edgeMidY - 1.5, rz - 1.2);
    mm.add(micRing);
    const micHole = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 3.2, 3.1, 20), slotMat);
    micHole.rotation.x = Math.PI / 2;
    micHole.position.set(micX, edgeMidY - 1.5, rz - 1.3);
    mm.add(micHole);

    // Recessed tiny black MIC LEVEL trim knob (texFrac ~0.918)
    const micLvl = new THREE.Mesh(new THREE.CylinderGeometry(3.4, 3.6, 4.0, 20), knobBodyMat);
    micLvl.rotation.x = Math.PI / 2;
    micLvl.position.set(rearX(0.918), edgeMidY - 1.5, rz - 1.6);
    mm.add(micLvl);
  }

  // =========================================================================
  // 12. INTERACTIVE USERDATA & ANIMATION
  // =========================================================================
  root.userData = {
    leftJog,
    rightJog,
    crossfader,
    channelFaders: [ch1Fader, ch2Fader],
    pads,
  };

  function animate(timeSec = 0, isActive = false) {
    const t = timeSec || 0;
    const beat = 124 / 60;
    const pulse = Math.pow(Math.max(0, Math.cos(t * beat * Math.PI)), 3);

    meterChannels.forEach((mc) => {
      const lv = isActive
        ? Math.min(1, 0.35 + 0.45 * pulse + 0.2 * Math.sin(t * (2.4 + mc.seed * 0.5) + mc.seed))
        : 0.28 + 0.08 * Math.sin(t * 1.1 + mc.seed);
      const lit = lv * mc.segs.length;
      mc.segs.forEach((mat, i) => {
        const idxFromBottom = mc.segs.length - 1 - i;
        mat.emissiveIntensity = idxFromBottom < lit ? 2.0 : 0.12;
      });
    });

    if (isActive) {
      leftJog.rotation.y = -t * 1.1;
      rightJog.rotation.y = -t * 0.95;
    }
  }
  animate(0, false);

  return { group: root, animate, meta: DEVICE_META };
}

export default createDeviceModel;
