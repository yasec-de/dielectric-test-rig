// Guard-ring capacitor fixture generator: geometry, KiCad 7 board export, zip writer.
// Units: mm. KiCad y axis points down.
const GEN = (() => {
  // Amphenol RF 132289, SMA end-launch bulkhead jack for 0.062" (1.57 mm) PCB,
  // drawing 132289.DWG rev B (11/30/11), "Recommended PCB layout".
  const SMA = {
    part: 'Amphenol RF 132289',
    pitch: 4.25,   // centre pad to each ground pad, centre-to-centre (bottom side: 8.50 c-c)
    cW: 1.50, cL: 5.20, cEdge: 0.30,   // centre pad width, length, setback from board edge
    gW: 1.60, gL: 4.90, gEdge: 0.60,   // ground pads: width, length, setback (0.30 behind centre pad)
    flange: 9.52, flangeT: 1.65, thread: 6.35, body: 12.70,
    depth: 5.50,   // pads end 5.50 mm from the board edge
    url: 'https://s3.us-west-2.amazonaws.com/catsy.582/132289.pdf'
  };

  const DEF = {
    shape: 'circle', a: 60, g: 0.5, L: 121, tb: 1.57, rc: 0.5, m: 9, gh: 1.0,
    tmax: 15, t: 5, er: 3.6, target: 1,
    e: 0.5, viaPitch: 5, viaD: 0.8, viaDrill: 0.4, trW: 0.5, trClr: 0.5,
    holes: true, holeD: 3.2, holeIn: 5, mask: false
  };
  const E0 = 8.8541878128e-3; // pF/mm
  const FR4 = { er: 4.4, t: 1.57 };

  // Guard-width error model, fitted to an axisymmetric finite-volume field simulation of this fixture
  // (LO electrode, gap, guard ring, FR-4 and back guard planes, HI electrode with guard border; air gap, worst case).
  // u = how far BOTH the guard copper and the HI electrode reach past the LO electrode edge.
  // Capacitance reads low by about 91 % * t/(d+g) * exp(-2.9 u/t); fit within about +-20 % for u/t 0.3 to 2.4.
  const norm = p => p.w !== undefined && p._n ? p : { ...p, w: (p.L - p.a - 2 * p.g) / 2, _n: 1 };
  const reach = p => Math.min(p.g + p.w - p.e, p.g + p.w - p.m);
  const guardErr = (p, t) => 91 * (t / (p.a + p.g)) * Math.exp(-2.9 * reach(p) / t);
  // Reach needed to keep the error under the target, with 25 % margin for the model's accuracy.
  const reachNeeded = (p, t) => Math.max(0, t / 2.9 * Math.log(1.25 * 91 * (t / (p.a + p.g)) / p.target));
  const f = n => { const r = Math.round(n * 1e4) / 1e4; return (Object.is(r, -0) ? 0 : r).toString(); };
  const uid = () => (globalThis.crypto && crypto.randomUUID) ? crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-8xxx-xxxxxxxxxxxx'.replace(/x/g, () => (Math.random() * 16 | 0).toString(16));

  function geom(p, kind) {
    p = norm(p);
    const L = p.L;
    const ox = 50, oy = 50, cx = ox + L / 2, cy = oy + L / 2, bot = oy + L;
    const lo = kind === 'LO';
    const es = lo ? p.a : L - 2 * p.m;
    const gap = lo ? p.g : p.gh;
    const sig = lo ? 'LO' : 'HI';
    const circ = lo && p.shape === 'circle';
    const elec = { x0: cx - es / 2, y0: cy - es / 2, x1: cx + es / 2, y1: cy + es / 2, circ, r: es / 2 };
    const holes = [];
    if (p.holes) for (const sx of [0, 1]) for (const sy of [0, 1])
      holes.push({ x: sx ? ox + L - p.holeIn : ox + p.holeIn, y: sy ? oy + L - p.holeIn : oy + p.holeIn });
    const r = p.viaD / 2;
    const ok = (x, y) => {
      if (x < ox + p.e + r + 0.2 || x > ox + L - p.e - r - 0.2 || y < oy + p.e + r + 0.2 || y > bot - p.e - r - 0.2) return false;
      if (p.rc > 0) { const ccx = Math.min(Math.max(x, ox + p.rc), ox + L - p.rc), ccy = Math.min(Math.max(y, oy + p.rc), bot - p.rc);
        if (Math.hypot(x - ccx, y - ccy) > p.rc - p.e - r - 0.2 && (ccx !== x && ccy !== y)) return false; }
      const k = es / 2 + gap + r + 0.3;
      if (circ ? Math.hypot(x - cx, y - cy) < k : (Math.abs(x - cx) < k && Math.abs(y - cy) < k)) return false;
      if (Math.abs(x - cx) < p.trW / 2 + p.trClr + r + 0.3 && y > cy - 1) return false;
      if (Math.abs(x - cx) < SMA.pitch + SMA.gW / 2 + r + 0.5 && y > bot - SMA.depth - r - 0.5) return false;
      for (const h of holes) if (Math.hypot(x - h.x, y - h.y) < p.holeD / 2 + r + 0.6) return false;
      return true;
    };
    const vias = [];
    const add = (x, y) => {
      if (!ok(x, y)) return;
      for (const v of vias) if (Math.hypot(v.x - x, v.y - y) < Math.max(p.viaD + 0.4, p.viaPitch * 0.5)) return;
      vias.push({ x, y });
    };
    // SMA ground legs: one via just inboard of each ground pad pair
    for (const s of [-1, 1]) add(cx + s * SMA.pitch, bot - SMA.depth - 0.8 - r);
    const loop = off => {
      const x0 = ox + off, y0 = oy + off, len = L - 2 * off;
      if (len <= 0) return;
      const n = Math.max(1, Math.round(len / p.viaPitch));
      for (let i = 0; i < n; i++) {
        const d = i * len / n;
        add(x0 + d, y0); add(x0 + len, y0 + d); add(x0 + len - d, y0 + len); add(x0, y0 + len - d);
      }
    };
    const outer = p.e + 0.8 + r;
    if (lo) {
      const inner = p.w - 0.8 - r;
      loop(outer);
      if (circ) {
        const rr = es / 2 + gap + 0.8 + r, n = Math.max(8, Math.round(2 * Math.PI * rr / p.viaPitch));
        for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * 2 * Math.PI; add(cx + rr * Math.sin(t), cy - rr * Math.cos(t)); }
      } else if (inner - outer > p.viaD + 0.5) loop(inner);
    } else {
      loop(Math.max(outer, (p.m - p.gh) / 2));
    }
    const elecPts = circ ? Array.from({ length: 180 }, (_, i) => { const t = i / 180 * 2 * Math.PI; return [cx + es / 2 * Math.cos(t), cy + es / 2 * Math.sin(t)]; })
      : [[elec.x0, elec.y0], [elec.x1, elec.y0], [elec.x1, elec.y1], [elec.x0, elec.y1]];
    return { L, ox, oy, cx, cy, bot, lo, es, gap, sig, elec, elecPts, holes, vias,
      padY: bot - SMA.cEdge - SMA.cL / 2, gPadY: bot - SMA.gEdge - SMA.gL / 2 };
  }

  function check(p) {
    p = norm(p);
    const msg = [];
    const err = (s, key) => msg.push({ lvl: 'error', s, key }), warn = (s, key) => msg.push({ lvl: 'warn', s, key });
    const L = p.L, es = L - 2 * p.m;
    if (p.g < 0.2) err('Guard gap must be at least 0.2 mm (KiCad default clearance).');
    if (p.gh < 0.2) err('Gap to guard border must be at least 0.2 mm.');
    if (p.w < SMA.depth + 1) err(`Board too small: the guard ring is only w = (L − d − 2g)/2 = ${f(p.w)} mm wide; the connector pads need at least ${f(SMA.depth + 1)} mm. Increase the board size L to at least ${f(p.a + 2 * p.g + 2 * (SMA.depth + 1))} mm.`);
    if (p.rc > p.L / 2 - SMA.pitch - SMA.gW / 2 - 1) err('Corner radius is too large for the board: the rounded corners would reach the connector.');
    if (p.m < SMA.depth + p.gh + 0.5) err(`HI guard border must be at least ${f(SMA.depth + p.gh + 0.5)} mm wide to hold the connector pads.`);
    if (es <= p.a) err('Counter electrode must be larger than the measuring electrode: reduce the guard border width or increase the board size.');
    if (p.viaDrill >= p.viaD - 0.2) err('Via pad diameter must exceed the drill diameter by more than 0.2 mm.');
    if (p.trW < 0.15) err('Signal trace width must be at least 0.15 mm.');
    if (Math.abs(p.tb - FR4.t) > 0.005) warn(`Board thickness is ${f(p.tb)} mm, but the Amphenol 132289 connector fits only 1.57 mm (0.062″) boards: use a connector made for ${f(p.tb)} mm and adapt the footprint.`, 'tb');
    if (p.a < 4 * p.tmax) warn(`ASTM D257 asks for a measuring electrode at least 4 × the sample thickness across: ${f(4 * p.tmax)} mm for ${f(p.tmax)} mm samples.`, 'size');
    { const u = reach(p), e = guardErr(p, p.tmax), need = reachNeeded(p, p.tmax);
      if (u < need) warn(`Guard too narrow for ${f(p.tmax)} mm samples: the guard ring and counter electrode extend only u = ${f(u)} mm beyond the LO electrode edge, so the capacitance reads about ${e < 1 ? e.toFixed(2) : e.toFixed(1)} % low. Meeting the ${f(p.target)} % target needs u ≥ ${f(Math.ceil(need * 2) / 2)} mm: increase the board size L by ${f(2 * Math.ceil((need - u) * 2) / 2)} mm.`, 'guard'); }
    if (p.g > p.t / 10) warn('Guard gap g exceeds a tenth of the sample thickness t; the gap correction d + B·g becomes large and less accurate.');
    if (p.holes) {
      if (p.holeIn + p.holeD / 2 + 0.5 > p.w + p.g - 0.3) err('Mounting holes come too close to the measuring electrode: reduce the inset or the hole diameter.');
      if (p.holeIn + p.holeD / 2 + 0.5 > p.m - p.gh) err('Mounting holes come too close to the counter electrode: reduce the inset or the hole diameter, or widen the guard border.');
      if (L / 2 - p.holeIn < SMA.pitch + SMA.gW / 2 + p.holeD / 2 + 1) err('Mounting holes collide with the connector pads: the board is too small for corner holes.');
      { const c = p.rc - p.holeIn; if (c > 0 && Math.SQRT2 * c > p.rc - p.holeD / 2 - 0.5) err('Mounting holes are too close to the rounded board corners: increase the inset or reduce the corner radius.'); }
      if (p.holeIn - p.holeD / 2 < 0.5) err('Mounting holes are too close to the board edge: increase the inset or reduce the hole diameter.');
    }
    if (p.mask) warn('Solder mask covers the electrodes: the sample rests on the mask, not on the copper. The mask (typically 10–30 µm, εr about 3.5–4) adds a thin dielectric layer in series with the sample, so the capacitance reads low and the result depends on the mask thickness; this matters most for thin, high-permittivity samples.', 'mask');
    if (L > 250) warn('Board side exceeds 250 mm; check your fabricator’s size limit.');
    return msg;
  }

  function calc(p) {
    p = norm(p);
    const L = p.L, es = L - 2 * p.m;
    const circ = p.shape === 'circle';
    // ASTM D257-91 App. X2: the gap adds B*g, B = 1 - (4t/(pi g)) ln cosh(pi g / 4t)
    const x = Math.PI * p.g / (4 * p.t), B = 1 - Math.log(Math.cosh(x)) / x;
    const dEff = p.a + B * p.g;
    const aEff = circ ? Math.PI / 4 * dEff ** 2 : dEff ** 2;
    const aEl = circ ? Math.PI / 4 * p.a * p.a : p.a * p.a;
    const cAir = E0 * aEff / p.t;
    return { L, es, aEff, cAir, cDut: cAir * p.er,
      cLoPar: E0 * FR4.er * aEl / p.tb, cHiPar: E0 * FR4.er * es * es / p.tb,
      overhang: (es - p.a) / 2, circ, B, dEff, w: p.w, reach: reach(p), errT: guardErr(p, p.t), errMax: guardErr(p, p.tmax), need: reachNeeded(p, p.tmax) };
  }

  // points of a rectangle with rounded corners (corner arcs as 8 segments each), clockwise in KiCad coordinates
  function rrPts(x0, y0, x1, y1, r) {
    if (!(r > 0.001)) return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    const pts = [], n = 8, cs = [[x1 - r, y0 + r, -90], [x1 - r, y1 - r, 0], [x0 + r, y1 - r, 90], [x0 + r, y0 + r, 180]];
    for (const [cx, cy, a0] of cs) for (let i = 0; i <= n; i++) { const a = (a0 + 90 * i / n) * Math.PI / 180; pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); }
    return pts;
  }
  const LAYERS = `  (layers
    (0 "F.Cu" signal)
    (31 "B.Cu" signal)
    (32 "B.Adhes" user "B.Adhesive")
    (33 "F.Adhes" user "F.Adhesive")
    (34 "B.Paste" user)
    (35 "F.Paste" user)
    (36 "B.SilkS" user "B.Silkscreen")
    (37 "F.SilkS" user "F.Silkscreen")
    (38 "B.Mask" user)
    (39 "F.Mask" user)
    (40 "Dwgs.User" user "User.Drawings")
    (41 "Cmts.User" user "User.Comments")
    (42 "Eco1.User" user "User.Eco1")
    (43 "Eco2.User" user "User.Eco2")
    (44 "Edge.Cuts" user)
    (45 "Margin" user)
    (46 "B.CrtYd" user "B.Courtyard")
    (47 "F.CrtYd" user "F.Courtyard")
    (48 "B.Fab" user)
    (49 "F.Fab" user)
  )`;

  const font = (s, t, mirror) => `(effects (font (size ${f(s)} ${f(s)}) (thickness ${f(t)}))${mirror ? ' (justify mirror)' : ''})`;
  const line = (x0, y0, x1, y1, layer, w) =>
    `    (fp_line (start ${f(x0)} ${f(y0)}) (end ${f(x1)} ${f(y1)}) (stroke (width ${f(w)}) (type solid)) (layer "${layer}") (tstamp ${uid()}))`;
  const rectLines = (x0, y0, x1, y1, layer, w) => [
    line(x0, y0, x1, y0, layer, w), line(x1, y0, x1, y1, layer, w),
    line(x1, y1, x0, y1, layer, w), line(x0, y1, x0, y0, layer, w)].join('\n');

  function smaFootprint(G, sigNet, sigName) {
    const s = SMA, cy = -(s.cEdge + s.cL / 2), gy = -(s.gEdge + s.gL / 2);
    // Ground pads connect to the guard zones through thermal reliefs (gap and spoke width as in the zones).
    const pad = (num, x, y, w, h, side, net, name) =>
      `    (pad "${num}" smd rect (at ${f(x)} ${f(y)}) (size ${f(w)} ${f(h)}) (layers "${side}.Cu" "${side}.Paste" "${side}.Mask") (net ${net} "${name}")${net === 1 ? ' (zone_connect 1) (thermal_bridge_width 0.5) (thermal_gap 0.5)' : ''} (tstamp ${uid()}))`;
    const cyd = -(s.depth + 0.5), cye = s.body + 0.5, cxd = s.pitch + s.gW / 2 + 0.5;
    return `  (footprint "Fixture:SMA_Amphenol_132289_EdgeMount_RevB" (layer "B.Cu")
    (tstamp ${uid()})
    (at ${f(G.cx)} ${f(G.bot)})
    (descr "SMA end-launch bulkhead jack for 1.57 mm PCB, Amphenol RF 132289, pads per drawing 132289.DWG rev B recommended PCB layout. Centre pin on B.Cu (outer face). ${s.url}")
    (tags "SMA edge end-launch 132289")
    (attr smd)
    (fp_text reference "J1" (at 0 ${f(s.body + 2)}) (layer "B.Fab") ${font(1, 0.15, true)} (tstamp ${uid()}))
    (fp_text value "Amphenol_132289" (at 0 ${f(s.body + 4)}) (layer "B.Fab") ${font(1, 0.15, true)} (tstamp ${uid()}))
${rectLines(-s.flange / 2, 0, s.flange / 2, s.flangeT, 'B.Fab', 0.1)}
${rectLines(-s.thread / 2, s.flangeT, s.thread / 2, s.body, 'B.Fab', 0.1)}
${rectLines(-cxd, cyd, cxd, cye, 'B.CrtYd', 0.05)}
${rectLines(-cxd, cyd, cxd, cye, 'F.CrtYd', 0.05)}
${pad(1, 0, cy, s.cW, s.cL, 'B', sigNet, sigName)}
${pad(2, -s.pitch, gy, s.gW, s.gL, 'B', 1, 'GUARD')}
${pad(2, s.pitch, gy, s.gW, s.gL, 'B', 1, 'GUARD')}
${pad(2, -s.pitch, gy, s.gW, s.gL, 'F', 1, 'GUARD')}
${pad(2, s.pitch, gy, s.gW, s.gL, 'F', 1, 'GUARD')}
  )`;
  }

  function holeFootprint(h, i, d) {
    return `  (footprint "MountingHole:MountingHole_${f(d)}mm" (layer "F.Cu")
    (tstamp ${uid()})
    (at ${f(h.x)} ${f(h.y)})
    (descr "Non-plated mounting hole for nylon screw")
    (attr exclude_from_pos_files exclude_from_bom)
    (fp_text reference "H${i + 1}" (at 0 ${f(-d / 2 - 1.2)}) (layer "F.Fab") ${font(1, 0.15)} (tstamp ${uid()}))
    (fp_text value "MountingHole" (at 0 ${f(d / 2 + 1.2)}) (layer "F.Fab") ${font(1, 0.15)} (tstamp ${uid()}))
    (fp_circle (center 0 0) (end ${f(d / 2 + 0.25)} 0) (stroke (width 0.05) (type solid)) (fill none) (layer "F.CrtYd") (tstamp ${uid()}))
    (pad "" np_thru_hole circle (at 0 0) (size ${f(d)} ${f(d)}) (drill ${f(d)}) (layers "*.Cu" "*.Mask") (tstamp ${uid()}))
  )`;
  }

  function zone(net, name, layer, prio, clr, x0, y0, x1, y1, pts) {
    pts = pts || [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
    return `  (zone (net ${net}) (net_name "${name}") (layer "${layer}") (tstamp ${uid()}) (name "${name}_${layer.replace('.', '')}") (hatch edge 0.5)
    (priority ${prio})
    (connect_pads yes (clearance ${f(clr)}))
    (min_thickness 0.25) (filled_areas_thickness no)
    (fill (thermal_gap 0.5) (thermal_bridge_width 0.5))
    (polygon (pts ${pts.map(([x, y]) => `(xy ${f(x)} ${f(y)})`).join(' ')}))
  )`;
  }

  function buildPcb(p, kind) {
    p = norm(p);
    const G = geom(p, kind), S = 2, sig = G.sig;
    const C = calc(p);
    const title = G.lo ? 'LO board: guarded measuring electrode' : 'HI board: counter electrode';
    const desc = G.lo
      ? `electrode ${C.circ ? 'dia ' + f(p.a) : f(p.a) + ' sq'} mm, gap ${f(p.g)} mm, ring ${f(p.w)} mm, Aeff ${C.aEff.toFixed(1)} mm2`
      : `electrode ${f(G.es)} mm sq, gap ${f(p.gh)} mm, border ${f(p.m)} mm`;
    const usable = G.L - 2 * (p.holes ? p.holeIn + p.holeD / 2 + 1 : 2);
    const fs = Math.max(1.0, Math.min(1.5, usable / (Math.max(title.length, desc.length) * 0.95)));
    const ty = G.oy + p.e + 1 + fs;
    const out = [];
    out.push(`(kicad_pcb (version 20221018) (generator pcbnew)

  (general
    (thickness ${f(p.tb)})
  )

  (paper "A3")
  (title_block
    (title "Guard-ring capacitor fixture: ${title}")
    (comment 1 "${desc}")
    (comment 2 "Generated by the guard-ring fixture generator. Press B (Fill All Zones) after opening.")
    (comment 3 "SMA J1: ${SMA.part}, pads per drawing rev B. FR-4 ${f(p.tb)} mm, ${p.mask ? 'solder mask over' : 'no solder mask on'} the inner face (F.Cu).")
  )

${LAYERS}

  (setup
    (pad_to_mask_clearance 0)
  )

  (net 0 "")
  (net 1 "GUARD")
  (net ${S} "${sig}")
`);
    out.push(smaFootprint(G, S, sig));
    G.holes.forEach((h, i) => out.push(holeFootprint(h, i, p.holeD)));
    { const x0 = G.ox, y0 = G.oy, x1 = G.ox + G.L, y1 = G.bot, r = Math.max(0, p.rc), st = '(stroke (width 0.1) (type default))';
      if (r <= 0.001) out.push(`  (gr_rect (start ${f(x0)} ${f(y0)}) (end ${f(x1)} ${f(y1)}) ${st} (fill none) (layer "Edge.Cuts") (tstamp ${uid()}))`);
      else {
        const ln = (a, b, c, d) => out.push(`  (gr_line (start ${f(a)} ${f(b)}) (end ${f(c)} ${f(d)}) ${st} (layer "Edge.Cuts") (tstamp ${uid()}))`);
        const k = r * (1 - Math.SQRT1_2);
        const arc = (sx, sy, mx, my, ex, ey) => out.push(`  (gr_arc (start ${f(sx)} ${f(sy)}) (mid ${f(mx)} ${f(my)}) (end ${f(ex)} ${f(ey)}) ${st} (layer "Edge.Cuts") (tstamp ${uid()}))`);
        ln(x0 + r, y0, x1 - r, y0); arc(x1 - r, y0, x1 - k, y0 + k, x1, y0 + r);
        ln(x1, y0 + r, x1, y1 - r); arc(x1, y1 - r, x1 - k, y1 - k, x1 - r, y1);
        ln(x1 - r, y1, x0 + r, y1); arc(x0 + r, y1, x0 + k, y1 - k, x0, y1 - r);
        ln(x0, y1 - r, x0, y0 + r); arc(x0, y0 + r, x0 + k, y0 + k, x0 + r, y0);
      } }
    // Unless masked: whole inner face free of solder mask, so the sample rests directly on the (ENIG) copper.
    if (!p.mask) out.push(`  (gr_rect (start ${f(G.ox)} ${f(G.oy)}) (end ${f(G.ox + G.L)} ${f(G.bot)}) (stroke (width 0) (type default)) (fill solid) (layer "F.Mask") (tstamp ${uid()}))`);
    out.push(`  (gr_text "${title}" (at ${f(G.cx)} ${f(ty)}) (layer "B.SilkS") (tstamp ${uid()}) ${font(fs, fs * 0.15, true)})`);
    out.push(`  (gr_text "${desc}" (at ${f(G.cx)} ${f(ty + fs * 1.8)}) (layer "B.SilkS") (tstamp ${uid()}) ${font(Math.max(0.8, fs * 0.8), Math.max(0.12, fs * 0.12), true)})`);
    out.push(`  (gr_text "Press B (Fill All Zones) after opening. Inner face (F.Cu) contacts the sample." (at ${f(G.cx)} ${f(G.oy - 4)}) (layer "Cmts.User") (tstamp ${uid()}) ${font(1.5, 0.2)})`);
    // LO/HI trace on the outer face, from the SMA centre pad to the electrode via
    out.push(`  (segment (start ${f(G.cx)} ${f(G.padY)}) (end ${f(G.cx)} ${f(G.cy)}) (width ${f(p.trW)}) (layer "B.Cu") (net ${S}) (tstamp ${uid()}))`);
    out.push(`  (via (at ${f(G.cx)} ${f(G.cy)}) (size ${f(p.viaD)}) (drill ${f(p.viaDrill)}) (layers "F.Cu" "B.Cu") (net ${S}) (tstamp ${uid()}))`);
    for (const v of G.vias)
      out.push(`  (via (at ${f(v.x)} ${f(v.y)}) (size ${f(p.viaD)}) (drill ${f(p.viaDrill)}) (layers "F.Cu" "B.Cu") (net 1) (tstamp ${uid()}))`);
    const x0 = G.ox + p.e, y0 = G.oy + p.e, x1 = G.ox + G.L - p.e, y1 = G.bot - p.e;
    const zr = Math.max(0, p.rc - p.e), board = rrPts(x0, y0, x1, y1, zr);
    out.push(zone(1, 'GUARD', 'F.Cu', 0, G.gap, 0, 0, 0, 0, board));
    out.push(zone(S, sig, 'F.Cu', 1, G.gap, 0, 0, 0, 0, G.elecPts));
    out.push(zone(1, 'GUARD', 'B.Cu', 0, p.trClr, 0, 0, 0, 0, board));
    out.push(')\n');
    return out.join('\n');
  }

  function buildPro(name) {
    return JSON.stringify({
      board: { design_settings: { defaults: {}, rule_severities: { solder_mask_bridge: 'ignore', lib_footprint_issues: 'ignore', lib_footprint_mismatch: 'ignore' }, rules: {
        min_clearance: 0.2, min_copper_edge_clearance: 0.25, min_hole_clearance: 0.25,
        min_hole_to_hole: 0.25, min_track_width: 0.15, min_via_diameter: 0.5, min_through_hole_diameter: 0.3 } } },
      meta: { filename: name + '.kicad_pro', version: 1 },
      net_settings: { classes: [{ name: 'Default', clearance: 0.2, track_width: 0.25, via_diameter: 0.8, via_drill: 0.4,
        diff_pair_gap: 0.25, diff_pair_via_gap: 0.25, diff_pair_width: 0.2, microvia_diameter: 0.3, microvia_drill: 0.1,
        bus_width: 12, line_style: 0, schematic_color: 'rgba(0, 0, 0, 0.000)', wire_width: 6, pcb_color: 'rgba(0, 0, 0, 0.000)' }],
        meta: { version: 3 } }
    }, null, 2) + '\n';
  }

  function buildReadme(p) {
    p = norm(p);
    const C = calc(p);
    return [
      `Guard-ring capacitor fixture: two 2-layer FR-4 boards, ${f(p.tb)} mm thick`,
      '',
      'LO_measuring_board: guarded measuring electrode; J1 centre to the meter Low side (Lcur and Lpot joined).',
      'HI_counter_board:   solid counter electrode;     J1 centre to the meter High side (Hcur and Hpot joined).',
      'On both boards the coax shield (SMA body) connects to GUARD: the outer-face plane and the inner-face guard ring (LO) or guard border (HI).',
      'Both boards have the same outline, holes, connector position and outer face; only the inner-face copper',
      'differs, so they can be ordered as one panel.',
      '',
      'After opening each board in KiCad 7, 8 or 9: press B (Edit > Fill All Zones), then run DRC.',
      '',
      `Measuring electrode ${C.circ ? 'diameter ' + f(p.a) + ' mm' : f(p.a) + ' x ' + f(p.a) + ' mm'}, guard gap ${f(p.g)} mm, guard ring ${f(p.w)} mm`,
      `Board ${f(C.L)} x ${f(C.L)} mm, counter electrode ${f(C.es)} x ${f(C.es)} mm (gap to border ${f(p.gh)} mm)`,
      `Effective area ${C.circ ? 'pi/4 (d+B*g)^2' : '(a+B*g)^2'} = ${C.aEff.toFixed(2)} mm^2 (gap factor B = ${C.B.toFixed(3)} at t = ${f(p.t)} mm, ASTM D257 App. X2)`,
      `C with air sample, t = ${f(p.t)} mm: ${C.cAir.toFixed(3)} pF; with er = ${f(p.er)}: ${C.cDut.toFixed(3)} pF`,
      '',
      'Fabrication notes',
      ...(p.mask ? [
        '- The inner faces (F.Cu) are covered with solder mask, so the sample rests on the mask, not on the metal.',
        '  The mask adds a thin dielectric layer in series with the sample; measure or ask for its thickness.',
        '- The via at the electrode centre is tented by the mask; for the flattest surface order it filled and capped',
        '  (IPC-4761 Type VII: filled, planarised and plated over).'
      ] : [
        '- The inner faces (F.Cu) have no solder mask, so the sample rests directly on the metal. Order ENIG (flat, no tarnish).',
        '- The via at the electrode centre is on the contact face: order it filled and capped (IPC-4761 Type VII:',
        '  filled, planarised and plated over) or leave it open; do not let solder fill it (it would leave a bump).'
      ]),
      '- Clamp with nylon screws in the mounting holes; back each board with a rigid plate so it stays flat.',
      '',
      `Connector: ${SMA.part}, SMA end-launch bulkhead jack for 0.062" (1.57 mm) PCB.${Math.abs(p.tb - FR4.t) > 0.005 ? ` WARNING: these boards are ${f(p.tb)} mm thick; this connector does not fit.` : ''}`,
      'Pad layout from the manufacturer drawing 132289.DWG rev B, "Recommended PCB layout":',
      '  centre pad 1.50 x 5.20 mm (B face only); ground pads 1.60 x 4.90 mm on both faces, 4.25 mm either side of',
      '  the centre pad (8.50 mm apart, centre to centre).',
      '  Centre pad starts 0.30 mm from the board edge, ground pads 0.30 mm further in; all pads end on one line.',
      `  ${SMA.url}`,
      'The connector is mounted with its centre pin on the OUTER (B) face.',
      ''
    ].join('\n');
  }

  // Minimal store-only ZIP writer
  const CRC = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  const crc32 = b => { let c = 0xFFFFFFFF; for (let i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
  function zip(files) {
    const enc = new TextEncoder(), parts = [], central = [];
    let off = 0;
    const d = new Date(), dt = ((d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)) & 0xFFFF,
      dd = (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
    for (const fl of files) {
      const name = enc.encode(fl.name), data = typeof fl.data === 'string' ? enc.encode(fl.data) : fl.data, crc = crc32(data);
      const h = new DataView(new ArrayBuffer(30));
      h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(6, 0x0800, true); h.setUint16(8, 0, true);
      h.setUint16(10, dt, true); h.setUint16(12, dd, true); h.setUint32(14, crc, true);
      h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true); h.setUint16(28, 0, true);
      parts.push(new Uint8Array(h.buffer), name, data);
      const c = new DataView(new ArrayBuffer(46));
      c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint16(8, 0x0800, true);
      c.setUint16(10, 0, true); c.setUint16(12, dt, true); c.setUint16(14, dd, true); c.setUint32(16, crc, true);
      c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true);
      c.setUint32(42, off, true);
      central.push(new Uint8Array(c.buffer), name);
      off += 30 + name.length + data.length;
    }
    const csize = central.reduce((s, a) => s + a.length, 0);
    const e = new DataView(new ArrayBuffer(22));
    e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true);
    e.setUint32(12, csize, true); e.setUint32(16, off, true);
    const all = [...parts, ...central, new Uint8Array(e.buffer)];
    const out = new Uint8Array(all.reduce((s, a) => s + a.length, 0));
    let o = 0; for (const a of all) { out.set(a, o); o += a.length; }
    return out;
  }

  function bundle(p) {
    const lo = 'LO_measuring_board', hi = 'HI_counter_board';
    return zip([
      { name: 'guard_ring_fixture/README.txt', data: buildReadme(p) },
      { name: `guard_ring_fixture/${lo}/${lo}.kicad_pcb`, data: buildPcb(p, 'LO') },
      { name: `guard_ring_fixture/${lo}/${lo}.kicad_pro`, data: buildPro(lo) },
      { name: `guard_ring_fixture/${hi}/${hi}.kicad_pcb`, data: buildPcb(p, 'HI') },
      { name: `guard_ring_fixture/${hi}/${hi}.kicad_pro`, data: buildPro(hi) }
    ]);
  }

  return { SMA, DEF, FR4, E0, guardErr, reach, reachNeeded, norm, rrPts, geom, check, calc, buildPcb, buildPro, buildReadme, zip, bundle, f };
})();
if (typeof module !== 'undefined') module.exports = GEN;
