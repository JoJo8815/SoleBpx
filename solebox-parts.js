/* SoleBox SB-01 — parametric model builder.
 * Loadable as a plain <script src> (window.buildSoleBox) or as a
 * side-effect ES module import.
 *
 * Mechanical basis (millimetres, verified for clearance):
 *   shoe box            300 × 185 × 115
 *   shelf pitch         155        (box 115 + shelf 12 + 28 clearance)
 *   columns             4 @ 90°    (chord 343 at r=242.5 → 43 mm side gap)
 *   carousel swing      Ø 734      (corner radius 367)
 *   housing interior    Ø 880 free → 43 mm min. clearance to shell
 *   front carriage lane 60 mm deep, clear of the swing circle
 */
(function (g) {
  const OWNERS = ['MAYSA', 'ABED', 'JOUDI', 'HANIN', 'TAMMAM', 'MARWA', 'GHAZI'];
  const MODELS = {
    MAYSA: ['WHITE SNEAKER', 'ANKLE BOOT', 'HEEL 65', 'LOAFER'],
    ABED: ['BROWN OXFORD', 'HIKING BOOT', 'TRAINER LOW', 'SANDAL'],
    JOUDI: ['RUNNING SHOES', 'SCHOOL SHOE', 'HIGH TOP', 'BALLET FLAT'],
    HANIN: ['SCHOOL SHOE', 'RAIN BOOT', 'SANDAL'],
    TAMMAM: ['FOOTBALL BOOT', 'VELCRO TRAINER', 'SCHOOL SHOE'],
    MARWA: ['RUNNING SHOES', 'ESPADRILLE', 'ANKLE BOOT'],
    GHAZI: ['LEATHER SLIPPER', 'BROWN OXFORD', 'WALKING SHOE'],
  };

  function mats(THREE) {
    const m = (name, o) => Object.assign(new THREE.MeshStandardMaterial(o), { name });
    return {
      shell: m('shell_graphite', { color: 0x3a3f44, roughness: 0.46, metalness: 0.2 }),
      skin: m('front_skin_graphite', { color: 0x2d3236, roughness: 0.4, metalness: 0.2 }),
      alu: m('brushed_aluminium', { color: 0xa4acb2, roughness: 0.3, metalness: 0.36 }),
      steel: m('steel_shelf', { color: 0x6e767c, roughness: 0.4, metalness: 0.3 }),
      inset: m('inset_charcoal', { color: 0x2b2f33, roughness: 0.6, metalness: 0.12 }),
      deep: m('cavity_black', { color: 0x15181b, roughness: 0.85, metalness: 0.05 }),
      glass: m('screen_glass', { color: 0x0d1116, roughness: 0.09, metalness: 0.2, emissive: 0x1d3c50, emissiveIntensity: 0.3 }),
      led: m('led_cool', { color: 0xbfe4f5, emissive: 0x6fb8dd, emissiveIntensity: 1.1, roughness: 0.5 }),
      ledWarm: m('led_interior', { color: 0xe8eef2, emissive: 0xa9c6d6, emissiveIntensity: 0.9, roughness: 0.6 }),
      motor: m('motor_housing', { color: 0x35393d, roughness: 0.52, metalness: 0.3 }),
      pcb: m('pcb', { color: 0x2c5d4d, roughness: 0.65, metalness: 0.08 }),
      rubber: m('rubber_black', { color: 0x1e2226, roughness: 0.9, metalness: 0.04 }),
      box: m('shoe_box_body', { color: 0xb8b0a0, roughness: 0.88, metalness: 0 }),
      boxLid: m('shoe_box_lid', { color: 0xa39c8d, roughness: 0.88, metalness: 0 }),
      off: m('off_white', { color: 0xe6e3dc, roughness: 0.7, metalness: 0.05 }),
      panelDoor: m('pickup_door_face', { color: 0x565d64, roughness: 0.26, metalness: 0.3 }),
      flapFace: m('return_flap_face', { color: 0x4c535a, roughness: 0.3, metalness: 0.28 }),
      gap: m('panel_gap', { color: 0x0a0c0e, roughness: 1, metalness: 0 }),
    };
  }

  function roundedPlate(THREE, w, h, r, depth, bevel) {
    const s = new THREE.Shape();
    const x = -w / 2, y = -h / 2;
    r = Math.min(r, w / 2 - 0.001, h / 2 - 0.001);
    s.moveTo(x + r, y);
    s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
    s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
    s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    const b = bevel === undefined ? 0.003 : bevel;
    return new THREE.ExtrudeGeometry(s, {
      depth, curveSegments: 10, bevelEnabled: b > 0,
      bevelThickness: b, bevelSize: b, bevelSegments: 2,
    });
  }

  const cache = {};
  function textSprite(THREE, text, o) {
    o = o || {};
    const key = text + '|' + JSON.stringify(o);
    if (!cache[key]) {
      const pad = 12, fs = 44, cw = 512, ch = 128;
      const c = document.createElement('canvas');
      c.width = cw; c.height = ch;
      const x = c.getContext('2d');
      if (o.bg) { x.fillStyle = o.bg; x.fillRect(0, 0, cw, ch); }
      x.font = '600 ' + fs + 'px "IBM Plex Mono", ui-monospace, monospace';
      x.fillStyle = o.color || '#d8dee3';
      x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText(text, cw / 2, ch / 2 + 2, cw - pad * 2);
      const t = new THREE.CanvasTexture(c);
      t.anisotropy = 4;
      cache[key] = t;
    }
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: cache[key], transparent: true, depthWrite: false,
      opacity: o.opacity === undefined ? 0.9 : o.opacity,
    }));
    const h = o.size || 0.028;
    sp.scale.set(h * 4, h, 1);
    sp.material.name = 'label_' + text;
    return sp;
  }

  function buildSoleBox(THREE, opts) {
    opts = Object.assign({ tiers: 12, cols: 4, labels: true, variant: 'sb01' }, opts || {});
    const M = mats(THREE);
    const proto = opts.variant === 'proto';

    // ── envelope
    const W = 0.92, D = 0.95, T = 0.022;
    const BASE = 0.28, TOP = proto ? 0.24 : 0.28, PITCH = 0.155;
    const TIERS = opts.tiers, COLS = opts.cols;
    const H = BASE + TIERS * PITCH + TOP;
    const hx = W / 2, hz = D / 2;

    // ── box + carousel geometry
    const BL = 0.300, BD = 0.185, BH = 0.115;     // tangential, radial, height
    const R_IN = 0.150;                            // inner radius of shelf
    const R_C = R_IN + BD / 2;                     // box centre radius
    const CZ = -0.03;                              // carousel centre, shifted back
    const swingR = Math.hypot(R_IN + BD, BL / 2);

    const group = new THREE.Group();
    group.name = proto ? 'SoleBox_PROTO01' : 'SoleBox_SB01';
    const parts = {
      shell: [], skinPanels: [], interiorLED: [], statusLED: [], boxes: {},
      emptyTags: [], slotTags: [], groups: {}, hotspots: {},
    };
    const mk = (name, geo, mat, x, y, z, parent) => {
      const me = new THREE.Mesh(geo, mat);
      me.name = name; me.position.set(x, y, z);
      me.castShadow = true; me.receiveShadow = true;
      (parent || group).add(me);
      return me;
    };
    const sub = (name, ex) => {
      const gg = new THREE.Group(); gg.name = name;
      gg.userData.explode = ex || new THREE.Vector3();
      gg.userData.home = new THREE.Vector3();
      group.add(gg); parts.groups[name] = gg; return gg;
    };

    // ═══ housing
    const housing = sub('housing', new THREE.Vector3(0, 0, -0.55));
    const addShell = (mesh) => { parts.shell.push(mesh); return mesh; };
    addShell(mk('shell_back', new THREE.BoxGeometry(W, H, T), M.shell, 0, H / 2, -hz + T / 2, housing));
    addShell(mk('shell_side_l', new THREE.BoxGeometry(T, H, D - T), M.shell, -hx + T / 2, H / 2, T / 2, housing));
    addShell(mk('shell_side_r', new THREE.BoxGeometry(T, H, D - T), M.shell, hx - T / 2, H / 2, T / 2, housing));
    addShell(mk('shell_top', new THREE.BoxGeometry(W, T, D), M.shell, 0, H - T / 2, 0, housing));
    mk('interior_floor', new THREE.BoxGeometry(W - 2 * T, 0.014, D - 2 * T), M.inset, 0, BASE - 0.007, 0, housing);
    mk('plinth', new THREE.BoxGeometry(W - 0.03, 0.055, D - 0.05), M.deep, 0, 0.0275, 0.005, housing);
    // levelling feet
    [[-hx + 0.09, -hz + 0.09], [hx - 0.09, -hz + 0.09], [-hx + 0.09, hz - 0.12], [hx - 0.09, hz - 0.12]]
      .forEach((p, i) => mk('foot_' + (i + 1), new THREE.CylinderGeometry(0.017, 0.019, 0.03, 14), M.rubber, p[0], 0.015, p[1], housing));

    // ═══ front skin (flush, floor-to-ceiling look)
    const front = sub('front_assembly', new THREE.Vector3(0, 0, 0.85));
    const FZ = hz;                     // outer face plane
    const CHW = 0.40, CHT = 0.008;     // interaction channel width / recess
    if (!proto) {
      // three flush skin plates with 4 mm shadow gaps around the channel
      const plateH = H - 0.10;
      const sideW = (W - CHW) / 2 - 0.006;
      [[-1], [1]].forEach(([s]) => {
        const p = mk('front_skin_' + (s < 0 ? 'l' : 'r'),
          roundedPlate(THREE, sideW, plateH, 0.006, 0.016, 0.0025), M.skin,
          s * (CHW / 2 + 0.006 + sideW / 2), 0.05 + plateH / 2, FZ - 0.016, front);
        parts.shell.push(p); parts.skinPanels.push(p);
      });
      // channel back plate (recessed)
      const ch = mk('interaction_channel', roundedPlate(THREE, CHW, plateH, 0.008, 0.01, 0.002), M.deep,
        0, 0.05 + plateH / 2, FZ - 0.016 - CHT, front);
      parts.shell.push(ch);
      // brushed reveal frame + toe reveal
      parts.shell.push(mk('reveal_top', new THREE.BoxGeometry(W, 0.006, 0.02), M.alu, 0, H - 0.032, FZ - 0.012, front));
      parts.shell.push(mk('reveal_toe', new THREE.BoxGeometry(W, 0.006, 0.02), M.alu, 0, 0.046, FZ - 0.012, front));
      // ventilation: fine slot grille low + high, inside the side plates
      for (let i = 0; i < 14; i++) {
        parts.shell.push(mk('vent_low_' + i, new THREE.BoxGeometry(0.004, 0.05, 0.006), M.deep,
          -0.30 + i * 0.0135, 0.115, FZ - 0.014, front));
        parts.shell.push(mk('vent_high_' + i, new THREE.BoxGeometry(0.004, 0.04, 0.006), M.deep,
          0.30 - i * 0.0135, H - 0.10, FZ - 0.014, front));
      }
      // fasteners (recessed, only in the channel)
      [[-CHW / 2 + 0.018, 0.09], [CHW / 2 - 0.018, 0.09], [-CHW / 2 + 0.018, H - 0.09], [CHW / 2 - 0.018, H - 0.09]]
        .forEach((p, i) => parts.shell.push(mk('fastener_' + i, new THREE.CylinderGeometry(0.004, 0.004, 0.004, 10), M.alu,
          p[0], p[1], FZ - 0.024, front).rotateX(Math.PI / 2) || 0));
    } else {
      // open aluminium-extrusion prototype frame
      for (const [x, z, n] of [[-hx, -hz, 'bl'], [hx, -hz, 'br'], [-hx, hz, 'fl'], [hx, hz, 'fr']])
        mk('extrusion_' + n, new THREE.BoxGeometry(0.03, H, 0.03), M.alu, x + Math.sign(-x) * 0.015, H / 2, z + Math.sign(-z) * 0.015, front);
    }

    const SCR_Y = 1.72, RFID_Y = 1.50, RET_Y = 1.28, PICK_Y = 0.86;
    const inner = FZ - 0.026 - CHT;

    if (!proto) {
      // touchscreen — bezel, live display, glass overlay; 8° tilt
      const scrG = new THREE.Group();
      scrG.name = 'touchscreen_assembly';
      scrG.position.set(0, SCR_Y, inner + 0.004);
      scrG.rotation.x = -0.14;
      front.add(scrG);
      parts.shell.push(mk('touchscreen_bezel', roundedPlate(THREE, 0.328, 0.222, 0.012, 0.014, 0.0025), M.inset, 0, 0, 0, scrG));
      parts.shell.push(mk('touchscreen_bezel_ring', new THREE.BoxGeometry(0.328, 0.005, 0.005), M.alu, 0, -0.112, 0.019, scrG));
      const sCanvas = document.createElement('canvas');
      sCanvas.width = 616; sCanvas.height = 400;
      const sCtx = sCanvas.getContext('2d');
      sCtx.fillStyle = '#0a0f12'; sCtx.fillRect(0, 0, 616, 400);
      // the display uploads as a DataTexture (canvas-sourced textures do not
      // survive every WebGL bridge); the logic class flips + copies pixels in
      const sBuf = new Uint8Array(616 * 400 * 4);
      const sTex = new THREE.DataTexture(sBuf, 616, 400);
      sTex.magFilter = THREE.LinearFilter; sTex.minFilter = THREE.LinearFilter;
      sTex.generateMipmaps = false;
      if (THREE.sRGBEncoding !== undefined) sTex.encoding = THREE.sRGBEncoding;
      sTex.needsUpdate = true;
      // the readable UI is projected over this plane in the page's own DOM
      // (crisp text at any zoom); the mesh supplies the backlight + reflection
      const sMat = new THREE.MeshStandardMaterial({
        name: 'screen_display', color: 0x0a1015, emissive: 0x14232c,
        emissiveIntensity: 1, roughness: 0.28, metalness: 0,
      });
      const disp = mk('touchscreen_display', new THREE.PlaneGeometry(0.300, 0.195), sMat, 0, 0, 0.020, scrG);
      disp.castShadow = false;
      const gl = mk('touchscreen_glass', roundedPlate(THREE, 0.318, 0.213, 0.009, 0.002, 0.001), M.glass, 0, 0, 0.0215, scrG);
      gl.material = M.glass.clone(); gl.material.name = 'screen_glass';
      gl.material.transparent = true; gl.material.opacity = 0.14; gl.material.emissiveIntensity = 0;
      gl.castShadow = false;
      parts.shell.push(gl);
      parts.screenUI = { canvas: sCanvas, ctx: sCtx, tex: sTex, mat: sMat, buf: sBuf, W: 616, H: 400 };
      // RFID target: ring + four corner ticks
      const ring = mk('rfid_ring', new THREE.TorusGeometry(0.026, 0.0028, 10, 36), M.led, 0, RFID_Y, inner + 0.006, front);
      parts.rfid = ring; parts.statusLED.push(ring);
      for (let i = 0; i < 3; i++)
        parts.shell.push(mk('rfid_arc_' + i, new THREE.TorusGeometry(0.008 + i * 0.007, 0.0012, 8, 20, Math.PI * 0.9), M.alu,
          0, RFID_Y, inner + 0.004, front).rotateZ(-Math.PI * 0.45) || 0);
      // return opening — recessed cavity with real depth + top-hinged flap
      mk('return_cavity', new THREE.BoxGeometry(0.36, 0.145, 0.16), M.deep, 0, RET_Y, inner - 0.08, front);
      const fl = new THREE.Group(); fl.name = 'return_flap_hinge';
      fl.position.set(0, RET_Y + 0.072, inner - 0.004); front.add(fl);
      mk('return_flap', roundedPlate(THREE, 0.348, 0.134, 0.008, 0.014, 0.003), M.flapFace, 0, -0.072, 0, fl);
      mk('return_flap_edge', new THREE.BoxGeometry(0.348, 0.004, 0.006), M.alu, 0, -0.006, 0.014, fl);
      mk('return_flap_seal', new THREE.BoxGeometry(0.354, 0.006, 0.006), M.rubber, 0, -0.142, 0.002, fl);
      parts.returnFlap = fl;
      parts.shell.push(mk('return_lip', new THREE.BoxGeometry(0.372, 0.008, 0.016), M.alu, 0, RET_Y - 0.082, inner + 0.002, front));
      [[0, RET_Y + 0.086, 0.392, 0.006], [-0.196, RET_Y, 0.006, 0.178], [0.196, RET_Y, 0.006, 0.178], [0, RET_Y - 0.086, 0.392, 0.006]].forEach((f, i) =>
        parts.shell.push(mk('return_gap_' + i, new THREE.BoxGeometry(f[2], f[3], 0.016), M.gap, f[0], f[1], inner + 0.005, front)));
      [[0, RET_Y + 0.080, 0.372, 0.004], [-0.186, RET_Y, 0.004, 0.166], [0.186, RET_Y, 0.004, 0.166]].forEach((f, i) =>
        parts.shell.push(mk('return_frame_' + i, new THREE.BoxGeometry(f[2], f[3], 0.012), M.alu, f[0], f[1], inner + 0.003, front)));
      parts.statusLED.push(parts.returnLight =
        mk('return_status_led', new THREE.BoxGeometry(0.30, 0.004, 0.006), M.led, 0, RET_Y - 0.092, inner + 0.006, front));
      // pickup opening — deep cavity + bottom-hinged door that becomes the tray
      mk('pickup_cavity', new THREE.BoxGeometry(0.36, 0.27, 0.20), M.deep, 0, PICK_Y, inner - 0.10, front);
      const dr = new THREE.Group(); dr.name = 'pickup_door_hinge';
      dr.position.set(0, PICK_Y - 0.135, inner - 0.002); front.add(dr);
      mk('pickup_door', roundedPlate(THREE, 0.354, 0.266, 0.01, 0.014, 0.0025), M.panelDoor, 0, 0.133, 0, dr);
      mk('pickup_door_tray_rib', new THREE.BoxGeometry(0.354, 0.01, 0.012), M.alu, 0, 0.262, 0.004, dr);
      mk('pickup_door_pull', new THREE.BoxGeometry(0.14, 0.008, 0.01), M.alu, 0, 0.238, 0.012, dr);
      mk('pickup_door_seam', new THREE.BoxGeometry(0.354, 0.004, 0.008), M.deep, 0, 0.008, 0.012, dr);
      [[-0.15], [0.15]].forEach(([x], i) => mk('pickup_hinge_' + i, new THREE.CylinderGeometry(0.008, 0.008, 0.04, 12), M.alu, x, 0, -0.004, dr).rotateZ(Math.PI / 2));
      parts.pickupDoor = dr;
      [[0, PICK_Y + 0.152, 0.392, 0.006], [-0.196, PICK_Y, 0.006, 0.31], [0.196, PICK_Y, 0.006, 0.31], [0, PICK_Y - 0.152, 0.392, 0.006]].forEach((f, i) =>
        parts.shell.push(mk('pickup_gap_' + i, new THREE.BoxGeometry(f[2], f[3], 0.016), M.gap, f[0], f[1], inner + 0.005, front)));
      [[0, PICK_Y + 0.145, 0.372, 0.004], [-0.186, PICK_Y, 0.004, 0.296], [0.186, PICK_Y, 0.004, 0.296]].forEach((f, i) =>
        parts.shell.push(mk('pickup_frame_' + i, new THREE.BoxGeometry(f[2], f[3], 0.014), M.alu, f[0], f[1], inner + 0.004, front)));
      parts.statusLED.push(parts.pickupLight =
        mk('pickup_status_led', new THREE.BoxGeometry(0.30, 0.004, 0.006), M.led, 0, PICK_Y - 0.152, inner + 0.006, front));
      // wordmark
      if (opts.labels) {
        const wm = textSprite(THREE, 'SOLEBOX', { size: 0.019, color: '#cdd4d9', opacity: 0.75 });
        wm.position.set(0, H - 0.135, FZ + 0.004); front.add(wm); parts.wordmark = wm;
        const tag = textSprite(THREE, 'SB-01', { size: 0.011, color: '#8d959b', opacity: 0.6 });
        tag.position.set(0, 0.10, FZ + 0.004); front.add(tag);
      }
    }
    parts.hotspots.RETURN = new THREE.Vector3(0, RET_Y, FZ + 0.02);
    parts.hotspots.RFID = new THREE.Vector3(0.09, RFID_Y, FZ + 0.02);
    parts.hotspots.PICKUP = new THREE.Vector3(0, PICK_Y, FZ + 0.02);

    // ═══ carousel
    const carousel = new THREE.Group();
    carousel.name = 'carousel_assembly';
    carousel.position.z = CZ;
    const cg = sub('carousel', new THREE.Vector3(0, 0, 0));
    cg.add(carousel);
    parts.carousel = carousel;
    mk('centre_axle', new THREE.CylinderGeometry(0.032, 0.032, H - BASE - 0.14, 24), M.alu, 0, BASE + (H - BASE - 0.14) / 2 - 0.02, 0, carousel);
    mk('axle_thrust_bearing', new THREE.CylinderGeometry(0.058, 0.07, 0.05, 20), M.steel, 0, BASE + 0.02, 0, carousel);

    const shelfGeo = new THREE.BoxGeometry(BL + 0.02, 0.012, BD + 0.018);
    const lipGeo = new THREE.BoxGeometry(BL + 0.02, 0.026, 0.008);
    const backStopGeo = new THREE.BoxGeometry(BL + 0.02, 0.03, 0.008);
    const braceGeo = new THREE.BoxGeometry(0.012, 0.012, R_IN + BD - 0.02);
    const boxGeo = new THREE.BoxGeometry(BL, BH - 0.02, BD);
    const lidGeo = new THREE.BoxGeometry(BL + 0.006, 0.022, BD + 0.006);

    const inventory = [];
    let occ = 0;
    const OCCUPY = 32;
    for (let t = 0; t < TIERS; t++) {
      const y = BASE + 0.04 + t * PITCH;
      mk('hub_disc_' + (t + 1), new THREE.CylinderGeometry(R_IN - 0.02, R_IN - 0.02, 0.012, 28), M.steel, 0, y, 0, carousel);
      for (let c = 0; c < COLS; c++) {
        const id = t * COLS + c + 1;
        const sid = String(id).padStart(3, '0');
        const arm = new THREE.Group();
        arm.name = 'slot_' + sid;
        arm.rotation.y = (c / COLS) * Math.PI * 2;
        carousel.add(arm);
        mk('slot_' + sid + '_shelf', shelfGeo, M.steel, 0, y, R_C, arm);
        mk('slot_' + sid + '_lip', lipGeo, M.steel, 0, y + 0.013, R_C + BD / 2 + 0.004, arm);
        mk('slot_' + sid + '_backstop', backStopGeo, M.steel, 0, y + 0.015, R_C - BD / 2 - 0.004, arm);
        mk('slot_' + sid + '_brace_l', braceGeo, M.steel, -BL / 2 + 0.01, y - 0.012, R_C - 0.01, arm);
        mk('slot_' + sid + '_brace_r', braceGeo, M.steel, BL / 2 - 0.01, y - 0.012, R_C - 0.01, arm);

        const isOcc = occ < OCCUPY && (id % 3 !== 0 || occ < OCCUPY - 6);
        let rec = { id, sid, tier: t, col: c, y, occupied: false, owner: null, model: null };
        if (isOcc) {
          occ++;
          const owner = OWNERS[(t * 3 + c) % OWNERS.length];
          const list = MODELS[owner];
          const model = list[(t + c) % list.length];
          const b = mk('slot_' + sid + '_box', boxGeo, M.box, 0, y + 0.006 + (BH - 0.02) / 2, R_C, arm);
          mk('slot_' + sid + '_box_lid', lidGeo, M.boxLid, 0, y + 0.006 + BH - 0.019, R_C, arm);
          b.userData.slot = sid;
          parts.boxes[sid] = b;
          rec.occupied = true; rec.owner = owner; rec.model = model;
        } else if (opts.labels) {
          const e = textSprite(THREE, 'EMPTY', { size: 0.017, color: '#6f7a82', opacity: 0.55 });
          e.position.set(0.075, y + 0.048, R_C + BD / 2 + 0.01);
          arm.add(e); parts.emptyTags.push(e);
        }
        if (opts.labels) {
          const l = textSprite(THREE, sid, { size: 0.016, color: '#aeb7bd', opacity: 0.7 });
          l.position.set(-BL / 2 + 0.045, y + 0.048, R_C + BD / 2 + 0.012);
          arm.add(l); parts.slotTags.push(l);
        }
        inventory.push(rec);
      }
    }

    // ═══ front carriage (vertical lift + telescoping fork) — 60 mm lane
    const carriageLane = sub('carriage_assembly', new THREE.Vector3(0, 0, 0.45));
    const CARZ = CZ + swingR + 0.055;
    [[-0.215], [0.215]].forEach(([x], i) => {
      mk('carriage_rail_' + i, new THREE.BoxGeometry(0.024, H - BASE - 0.20, 0.024), M.alu, x, BASE + (H - BASE - 0.20) / 2, CARZ + 0.028, carriageLane);
    });
    mk('lead_screw', new THREE.CylinderGeometry(0.008, 0.008, H - BASE - 0.24, 12), M.steel, 0.245, BASE + (H - BASE - 0.24) / 2, CARZ + 0.028, carriageLane);
    const carriage = new THREE.Group(); carriage.name = 'carriage';
    carriage.position.set(0, PICK_Y, CARZ); carriageLane.add(carriage);
    parts.carriage = carriage;
    mk('carriage_plate', new THREE.BoxGeometry(0.47, 0.018, 0.05), M.alu, 0, 0, 0.014, carriage);
    mk('carriage_nut_block', new THREE.BoxGeometry(0.05, 0.05, 0.04), M.motor, 0.245, 0, 0.028, carriage);
    [[-0.215], [0.215]].forEach(([x], i) => mk('carriage_bearing_' + i, new THREE.BoxGeometry(0.04, 0.055, 0.04), M.motor, x, 0, 0.028, carriage));
    const fork = new THREE.Group(); fork.name = 'transfer_fork';
    carriage.add(fork); parts.fork = fork;
    [[-0.10], [0.10]].forEach(([x], i) => mk('fork_tine_' + i, new THREE.BoxGeometry(0.03, 0.01, 0.20), M.steel, x, 0.012, -0.09, fork));
    mk('fork_pusher', new THREE.BoxGeometry(0.26, 0.035, 0.014), M.steel, 0, 0.028, -0.185, fork);
    parts.hotspots.CAROUSEL = new THREE.Vector3(0.24, BASE + (H - BASE) * 0.45, CZ + swingR * 0.6);

    // ═══ drive bay (top)
    const drive = sub('drive_assembly', new THREE.Vector3(0, 0.55, 0));
    const dy = H - TOP + 0.06;
    mk('drive_deck', new THREE.BoxGeometry(W - 3 * T, 0.014, D - 3 * T), M.alu, 0, dy, 0, drive);
    mk('stepper_motor', new THREE.CylinderGeometry(0.052, 0.052, 0.10, 20), M.motor, 0.27, dy + 0.062, CZ + 0.10, drive);
    mk('motor_flange', new THREE.BoxGeometry(0.10, 0.012, 0.10), M.alu, 0.27, dy + 0.014, CZ + 0.10, drive);
    mk('reduction_gearbox', new THREE.BoxGeometry(0.10, 0.07, 0.10), M.motor, 0.27, dy - 0.028, CZ + 0.10, drive);
    mk('motor_pulley', new THREE.CylinderGeometry(0.028, 0.028, 0.018, 18), M.steel, 0.27, dy - 0.072, CZ + 0.10, drive);
    mk('axle_pulley', new THREE.CylinderGeometry(0.082, 0.082, 0.022, 26), M.steel, 0, dy - 0.072, CZ, drive);
    const beltPath = new THREE.Group(); beltPath.name = 'drive_belt';
    beltPath.position.set(0, dy - 0.072, CZ); drive.add(beltPath);
    for (let i = 0; i < 2; i++) {
      const b = mk('drive_belt_span_' + i, new THREE.BoxGeometry(0.245, 0.02, 0.006), M.rubber, 0.135, 0, (i ? 1 : -1) * 0.082, beltPath);
      b.rotation.y = (i ? 1 : -1) * 0.075;
    }
    mk('encoder_disc', new THREE.CylinderGeometry(0.05, 0.05, 0.005, 26), M.led, 0, dy - 0.10, CZ, drive);
    mk('limit_switch', new THREE.BoxGeometry(0.03, 0.018, 0.014), M.pcb, -0.12, dy - 0.10, CZ + 0.10, drive);
    mk('carriage_motor', new THREE.CylinderGeometry(0.036, 0.036, 0.075, 18), M.motor, 0.245, dy + 0.05, CARZ + 0.028, drive);
    parts.hotspots.MOTOR = new THREE.Vector3(0.27, dy + 0.06, CZ + 0.12);

    // ═══ controller bay (bottom)
    const ctrl = sub('controller_bay', new THREE.Vector3(0, -0.42, 0));
    mk('controller_board', new THREE.BoxGeometry(0.20, 0.008, 0.14), M.pcb, -0.20, 0.20, -0.14, ctrl);
    mk('mcu_module', new THREE.BoxGeometry(0.05, 0.012, 0.026), M.alu, -0.22, 0.213, -0.14, ctrl);
    mk('driver_board', new THREE.BoxGeometry(0.15, 0.008, 0.11), M.pcb, 0.16, 0.20, -0.16, ctrl);
    mk('psu_brick', new THREE.BoxGeometry(0.19, 0.075, 0.11), M.motor, 0.18, 0.15, 0.16, ctrl);
    mk('rfid_reader_board', new THREE.BoxGeometry(0.11, 0.01, 0.07), M.pcb, -0.19, 0.19, 0.14, ctrl);
    mk('terminal_block', new THREE.BoxGeometry(0.09, 0.022, 0.03), M.off, -0.02, 0.205, -0.19, ctrl);
    // cable routing (visible in exploded mode)
    const routeMat = M.rubber;
    mk('loom_vertical', new THREE.CylinderGeometry(0.011, 0.011, H - BASE - 0.30, 10), routeMat, -hx + 0.05, BASE + (H - BASE - 0.30) / 2, -hz + 0.06, ctrl);
    mk('loom_base', new THREE.CylinderGeometry(0.011, 0.011, 0.34, 10), routeMat, -0.20, 0.215, 0.02, ctrl).rotateX(Math.PI / 2);
    mk('loom_clip_1', new THREE.BoxGeometry(0.02, 0.014, 0.02), M.off, -hx + 0.05, 0.9, -hz + 0.06, ctrl);
    mk('loom_clip_2', new THREE.BoxGeometry(0.02, 0.014, 0.02), M.off, -hx + 0.05, 1.6, -hz + 0.06, ctrl);
    parts.hotspots.CONTROLLER = new THREE.Vector3(-0.20, 0.22, -0.10);

    // ═══ interior lighting + service labels
    for (let i = 0; i < (proto ? 2 : 4); i++) {
      const y = BASE + 0.2 + i * ((H - BASE - 0.4) / Math.max(1, (proto ? 1 : 3)));
      const l = mk('interior_led_strip_' + i, new THREE.BoxGeometry(0.006, 0.28, 0.006), M.ledWarm, hx - T - 0.012, y, hz - 0.10, housing);
      l.material = M.ledWarm.clone(); l.material.name = 'led_interior';
      l.material.emissiveIntensity = 0;
      parts.interiorLED.push(l);
    }
    if (opts.labels) {
      const warn = textSprite(THREE, '! PINCH POINT', { size: 0.014, color: '#d8b96a', opacity: 0.8 });
      warn.position.set(-hx + T + 0.10, BASE + 0.10, hz - 0.16); group.add(warn);
      const spec = textSprite(THREE, '24V 6A', { size: 0.012, color: '#7f888f', opacity: 0.7 });
      spec.position.set(0.20, 0.235, 0.30); group.add(spec);
      const dl = textSprite(THREE, 'DRIVE 24V', { size: 0.012, color: '#828c93', opacity: 0.7 });
      dl.position.set(0.10, dy + 0.075, CZ + 0.14); group.add(dl);
    }

    // ── explode homes
    Object.values(parts.groups).forEach(gg => gg.userData.home.copy(gg.position));

    const dims = {
      W, H, D, BASE, TOP, PITCH, TIERS, COLS, BL, BD, BH, R_C, CZ, CARZ, swingR,
      SCR_Y, RFID_Y, RET_Y, PICK_Y, FZ, inner,
      clearance: { side: Math.round((2 * R_C * Math.sin(Math.PI / COLS) - BL) * 1000), vertical: Math.round((PITCH - BH - 0.012) * 1000), housing: Math.round((W / 2 - T - swingR) * 1000), swing: Math.round(swingR * 2000) },
    };
    return { group, parts, inventory, dims, materials: M, textSprite: (t, o) => textSprite(THREE, t, o) };
  }

  g.buildSoleBox = buildSoleBox;
})(typeof window !== 'undefined' ? window : globalThis);
