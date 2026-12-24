// Procedural 16x16 Pixel-Art Sprite Library (cached to offscreen canvases)
(function () {
  const PALETTES = {
    hero: {
      '.': null,
      o: '#1f1627', // outline
      h: '#5b3a29', // hair
      H: '#7f5539', // hair highlight
      s: '#fbd1a2', // skin
      S: '#e2ab79', // skin shadow
      e: '#1f1627', // eyes
      c: '#2563eb', // tunic blue
      C: '#60a5fa', // tunic highlight
      g: '#f59e0b', // gold buckle/trim
      p: '#475569', // pants
      b: '#5c341d', // boots
      r: '#dc2626'  // scarf
    },
    slime: {
      '.': null,
      o: '#0c3b2e',
      a: '#10b981',
      b: '#34d399',
      c: '#a7f3d0',
      d: '#059669',
      e: '#0f172a',
      w: '#ffffff'
    },
    goblin: {
      '.': null,
      o: '#1c1917',
      g: '#65a30d',
      G: '#84cc16',
      d: '#3f6212',
      r: '#ef4444',
      b: '#78350f',
      B: '#92400e',
      s: '#f59e0b',
      w: '#fef9c3'
    },
    bat: {
      '.': null,
      o: '#181024',
      p: '#581c87',
      P: '#9333ea',
      l: '#c084fc',
      r: '#fb7185',
      w: '#ffffff'
    },
    wolf: {
      '.': null,
      o: '#1e1b24',
      f: '#64748b',
      F: '#94a3b8',
      w: '#e2e8f0',
      d: '#334155',
      r: '#facc15'
    },
    golem: {
      '.': null,
      o: '#1e293b',
      s: '#64748b',
      S: '#94a3b8',
      d: '#334155',
      c: '#38bdf8',
      C: '#bae6fd',
      m: '#4d7c0f'
    },
    ghost: {
      '.': null,
      o: '#312e81',
      a: '#e0e7ff',
      b: '#c7d2fe',
      w: '#ffffff',
      c: '#818cf8',
      e: '#1e1b4b'
    },
    owl: {
      '.': null,
      o: '#291a10',
      b: '#92400e',
      B: '#b45309',
      t: '#fef3c7',
      y: '#f59e0b',
      w: '#ffffff',
      e: '#0f172a',
      c: '#3b82f6'
    },
    boss: {
      '.': null,
      o: '#1f0b14',
      r: '#991b1b',
      R: '#dc2626',
      f: '#f97316',
      y: '#facc15',
      w: '#fef9c3',
      p: '#4c1d95',
      P: '#7c3aed',
      d: '#450a0a'
    },
    npc_elder: {
      '.': null,
      o: '#1f1627',
      h: '#e2e8f0',
      s: '#fbd1a2',
      e: '#1e293b',
      r: '#7c3aed',
      R: '#a78bfa',
      g: '#f59e0b',
      b: '#78350f',
      w: '#ffffff'
    },
    npc_bard: {
      '.': null,
      o: '#1f1627',
      h: '#d97706',
      s: '#fbd1a2',
      e: '#1e293b',
      c: '#059669',
      C: '#34d399',
      f: '#ef4444',
      y: '#fde047',
      b: '#5c341d'
    },
    npc_merchant: {
      '.': null,
      o: '#1f1627',
      h: '#3f2718',
      s: '#f6c89f',
      e: '#1e293b',
      c: '#b45309',
      C: '#f59e0b',
      a: '#fef3c7',
      g: '#10b981',
      b: '#451a03'
    },
    npc_traveler: {
      '.': null,
      o: '#1f1627',
      h: '#475569',
      s: '#fbd1a2',
      e: '#1e293b',
      c: '#0284c7',
      C: '#38bdf8',
      r: '#f43f5e',
      b: '#78350f',
      y: '#fde047'
    },
    npc_guide: {
      '.': null,
      o: '#1f1627',
      h: '#7c2d12',
      s: '#fbd1a2',
      e: '#1e293b',
      c: '#b91c1c',
      C: '#f87171',
      g: '#fbbf24',
      b: '#451a03',
      w: '#fef9c3'
    },
    bridge_sign: {
      '.': null,
      o: '#1f1627',
      w: '#92400e',
      W: '#d97706',
      l: '#fef3c7',
      y: '#facc15',
      r: '#ef4444'
    },
    tutor_function: {
      '.': null,
      o: '#1f1627',
      h: '#78350f',
      H: '#b45309',
      s: '#fbd1a2',
      e: '#0f172a',
      g: '#38bdf8', // glasses
      r: '#d97706', // amber robe
      R: '#fbbf24', // highlight
      c: '#fef3c7', // collar/scroll
      b: '#5c341d'
    },
    tutor_grammar: {
      '.': null,
      o: '#1f1627',
      h: '#334155',
      H: '#64748b',
      s: '#fbd1a2',
      e: '#0f172a',
      g: '#facc15', // gold glasses
      r: '#047857', // emerald robe
      R: '#34d399', // highlight
      c: '#ecfdf5', // collar/book
      b: '#3f2718'
    },
    tutor_reading: {
      '.': null,
      o: '#1f1627',
      h: '#4c1d95',
      H: '#7c3aed',
      s: '#fbd1a2',
      e: '#0f172a',
      g: '#fde047', // hat trim/glasses
      r: '#5b21b6', // purple robe
      R: '#a78bfa', // highlight
      c: '#f5f3ff', // page
      b: '#3b0764'
    },
    tutor_writing: {
      '.': null,
      o: '#1f1627',
      h: '#1f2937',
      H: '#4b5563',
      s: '#fbd1a2',
      e: '#0f172a',
      g: '#fda4af', // rose trim
      r: '#be123c', // crimson vest/robe
      R: '#fb7185', // highlight
      c: '#fef9c3', // quill/parchment
      b: '#451a03'
    }
  };

  // 16x16 pixel grids
  const GRIDS = {
    hero: [
      '.....oooooo.....',
      '....ohHHHHho....',
      '...ohHHHHHHho...',
      '...ohhhhhhhho...',
      '...osssssssso...',
      '...oseosseso....',
      '...oSssssssSo...',
      '....orrrrrro....',
      '...ocCgCCgCco...',
      '..oCcCCCCCCcCo..',
      '..oocCCCCCCcoo..',
      '...oocggggcoo...',
      '...ooppooppoo...',
      '...opp....ppo...',
      '...obb....bbo...',
      '................'
    ],
    slime: [
      '................',
      '................',
      '................',
      '......oooo......',
      '....oobbbboo....',
      '...obcbbaabbo...',
      '..obbaaaaaabbo..',
      '..oaaeaabaeaao..',
      '.oaaweaaawaaao..',
      '.oaaaaaaaaddao..',
      '.oaaaddddddaao..',
      '..ooodddddooo...',
      '....oooooooo....',
      '................',
      '................',
      '................'
    ],
    goblin: [
      '................',
      '..oo..oooo..oo..',
      '.oGooooGGooooGo.',
      '..ogGGGGGGGGgo..',
      '...oggggggggo...',
      '...ogrGggGrgo...',
      '...ogggwwgggo...',
      '....oddddddo....',
      '...oBBBBBBBBo...',
      '..oBbbssssbbBo..',
      '..ogobbbbbboGo..',
      '...obbb..bbbo...',
      '...odd....ddo...',
      '...oo......oo...',
      '................',
      '................'
    ],
    bat: [
      '................',
      '................',
      '.oo..........oo.',
      'oPPoo..oo..ooPPo',
      'oPlPPooppooPPlPo',
      'oPPlPPpPPpPPlPPo',
      '.opPPprPPrPPppo.',
      '..ooopPwwPpooo..',
      '....ooppppoo....',
      '.....oPPPPo.....',
      '......o..o......',
      '................',
      '................',
      '................',
      '................',
      '................'
    ],
    wolf: [
      '................',
      '...oo......oo...',
      '..oFFo....oFFo..',
      '..oFFooooooFFo..',
      '..oFFFFFFFFFFo..',
      '.oFFfrFFFFrfFFo.',
      '.oFFfFFFFFFfFFo.',
      '..oFFwwddwwFFo..',
      '..odFwwwwwwFdo..',
      '...odFFFFFFdo...',
      '...ofFFFFFFfo...',
      '..oFf.oFFo.fFo..',
      '..oo..oFFo..oo..',
      '......oooo......',
      '................',
      '................'
    ],
    golem: [
      '.....oooooo.....',
      '...oommSSmmoo...',
      '..oSSsSSSSsSSo..',
      '..osscSssScsso..',
      '..ossCSssSCsso..',
      '.oSSSSssssSSSSo.',
      'oSdSSdssssdSSdSo',
      'oSddSddSSddSddSo',
      'oSSdSSdccdSSdSSo',
      '.ooodSSCCSSdooo.',
      '...oSSSssSSSo...',
      '...oSdd..ddSo...',
      '..oSSdo..odSSo..',
      '..oooo....oooo..',
      '................',
      '................'
    ],
    ghost: [
      '.....oooooo.....',
      '...oowwwwwwoo...',
      '..owwwaawwwwwo..',
      '..owaaeeeaaaeo..',
      '.owaaaeeeaaaewo.',
      '.owaaaaaaaaaawo.',
      '.owaaaccccaaawo.',
      '.owaaaaaaaaaawo.',
      '.obaaabbbbaaabo.',
      '.obbbaabbbabbbo.',
      '.obbbabbbbabbb..',
      '..ob.ob..bo.bo..',
      '................',
      '................',
      '................',
      '................'
    ],
    owl: [
      '....oo....oo....',
      '...oBbo..obBo...',
      '...oBBBBBBBBo...',
      '..oBwwBbbBwwBo..',
      '..oBwyeBByewBo..',
      '..oBwwByyBwwBo..',
      '..oBBBtBBtBBBo..',
      '.oBBttttttttBBo.',
      '.oBbtbtbtbtbtBo.',
      '..oBBttttttBBo..',
      '...occcccccco...',
      '...ooyy..yyoo...',
      '................',
      '................',
      '................',
      '................'
    ],
    boss: [
      '.oo...oooo...oo.',
      'oPPo.oyyyyo.oPPo',
      'oPPRoRyyyyRoRPPo',
      '.oPRRRRRRRRRRPo.',
      '..oRRfRffRfRRo..',
      '.oRRRyRddRyRRRo.',
      '.oRRRRRRRRRRRRo.',
      'oPPRRffyyffRRPPo',
      'oPRRRwwyywwRRPPo',
      '.ooRRffffffRRoo.',
      '..oRRRRRRRRRRo..',
      '..oRRdooooodRo..',
      '..oRRd.oo.dRRo..',
      '...oo......oo...',
      '................',
      '................'
    ],
    npc_elder: [
      '....oooooooo....',
      '...oRRRRRRRRo...',
      '..oRRggggggRRo..',
      '...ohhhhhhhho...',
      '...ohsehhseho...',
      '...ohssssssho...',
      '..oohhhhhhhhoo..',
      '..oowhwwwwhwoo..',
      '..orRggggggRro..',
      '..orRrrrrrrRro..',
      '..orRrrrrrrRro..',
      '...oRRr..rRRo...',
      '...obb....bbo...',
      '................',
      '................',
      '................'
    ],
    npc_bard: [
      '....oo..ffffo...',
      '...oCCooCCCCo...',
      '..oCCCCyyyyCCo..',
      '...ohhhhhhhho...',
      '...osssssssso...',
      '...oseosseso....',
      '...osssssssso...',
      '...ocCyyyyCco...',
      '..oCcCCCCCCcCo..',
      '..oocCyyyyCcoo..',
      '...occcccccco...',
      '...occ....cco...',
      '...obb....bbo...',
      '................',
      '................',
      '................'
    ],
    npc_merchant: [
      '....oooooooo....',
      '...oCCCCCCCCo...',
      '..oCCaaaaaaCCo..',
      '...ohhhhhhhho...',
      '...osssssssso...',
      '...oseosseso....',
      '...oSssssssSo...',
      '...oaAAAAAAao...',
      '..oCCaaggAaCCo..',
      '..ocCCaaaaCCco..',
      '...occCCCCcco...',
      '...occ....cco...',
      '...obb....bbo...',
      '................',
      '................',
      '................'
    ],
    npc_traveler: [
      '.....oooooo.....',
      '....ohhhhhho....',
      '...ohhhhhhhho...',
      '...osssssssso...',
      '...oseosseso....',
      '...oSssssssSo...',
      '...orrrrrrrro...',
      '..obCCyyyyCCbo..',
      '..obCCCCCCCCbo..',
      '..oocCCCCCCcoo..',
      '...occc..ccco...',
      '...obb....bbo...',
      '................',
      '................',
      '................',
      '................'
    ],
    npc_guide: [
      '....oooooooo....',
      '...oCCCCCCCCo...',
      '...ohhhhhhhho...',
      '...osssssssso...',
      '...oseosseso....',
      '...oSssssssSo...',
      '...oggggggggo...',
      '..oCCcwwwwcCCo..',
      '..oCcggggggcCo..',
      '...ocCCCCCCco...',
      '...occ....cco...',
      '...obb....bbo...',
      '................',
      '................',
      '................',
      '................'
    ],
    bridge_sign: [
      '................',
      '..oooooooooooo..',
      '.oWWWWWWWWWWWWo.',
      '.oWllllllllllWo.',
      '.oWlrrlrrlrrlWo.',
      '.oWlllyyyllyyWo.',
      '.oWllllllllllWo.',
      '.oWWWWWWWWWWWWo.',
      '..ooooowwooooo..',
      '......owwo......',
      '......owwo......',
      '......owwo......',
      '......owwo......',
      '.....oowwoo.....',
      '................',
      '................'
    ],
    tutor_function: [
      '....oooooooo....',
      '...oRRRRRRRRo...',
      '..oRRggggggRRo..',
      '...ohHHHHHHho...',
      '...osssssssso...',
      '...ogegssgego...',
      '...osssssssso...',
      '..oocccccccccoo.',
      '..orRRRRRRRRro..',
      '..orRrcRRRcrro..',
      '..orRrrrrrrrro..',
      '...orrr..rrro...',
      '...obb....bbo...',
      '................',
      '................',
      '................'
    ],
    tutor_grammar: [
      '....oooooooo....',
      '...oHHHHHHHHo...',
      '..oHhhhhhhhhHo..',
      '...osssssssso...',
      '...ogegssgego...',
      '...osssssssso...',
      '...ooccccccoo...',
      '..oRrrggggrrRo..',
      '..orRrcRRcrRro..',
      '..orRrRRRRrRro..',
      '..orRrrrrrrRro..',
      '...orrr..rrro...',
      '...obb....bbo...',
      '................',
      '................',
      '................'
    ],
    tutor_reading: [
      '......oooo......',
      '....ooHHHHoo....',
      '...oHHHHHHHHo...',
      '..oRRggggggRRo..',
      '...ohhhhhhhho...',
      '...osssssssso...',
      '...ogegssgego...',
      '...osssssssso...',
      '..oRrrccccrrRo..',
      '..orRrcRRcrRro..',
      '..orRrrrrrrRro..',
      '...oRRr..rRRo...',
      '...obb....bbo...',
      '................',
      '................',
      '................'
    ],
    tutor_writing: [
      '....oooooooo..cc',
      '...oHHHHHHHhocoo',
      '..oHhhhhhhhhhco.',
      '...osssssssso...',
      '...oseosseso....',
      '...osssssssso...',
      '...ooccccccoo...',
      '..oRrRggggRrRo..',
      '..orRrRcRRrRro..',
      '..orRrrrrrrRro..',
      '..orRrrrrrrRro..',
      '...orrr..rrro...',
      '...obb....bbo...',
      '................',
      '................',
      '................'
    ]
  };

  const cache = new Map();

  function renderGrid(key, scale = 2) {
    const cacheKey = `${key}_${scale}`;
    if (cache.has(cacheKey)) return cache.get(cacheKey);
    const grid = GRIDS[key] || GRIDS.slime;
    const palette = PALETTES[key] || PALETTES.slime;
    const c = document.createElement('canvas');
    c.width = 16 * scale;
    c.height = 16 * scale;
    const ctx = c.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    for (let y = 0; y < grid.length; y++) {
      const row = grid[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        const color = palette[ch];
        if (color) {
          ctx.fillStyle = color;
          ctx.fillRect(x * scale, y * scale, scale, scale);
        }
      }
    }
    cache.set(cacheKey, c);
    return c;
  }

  function toDataURL(key, scale = 3) {
    return renderGrid(key, scale).toDataURL();
  }

  window.PixelSprites = {
    get: renderGrid,
    toDataURL,
    keys: Object.keys(GRIDS)
  };
})();
