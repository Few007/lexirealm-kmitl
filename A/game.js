// Exam Quest RPG — Main HTML5 Canvas Engine & HTML Overlay Controller
(function () {
  const MAP_W = 40;
  const MAP_H = 30;
  const TILE = 32;

  // Tile types
  const T = {
    CHASM: 0,      // Impassable void (used for broken bridge gaps -> turns into BRIDGE!)
    GRASS: 1,
    FOREST: 2,
    PATH: 3,
    VILLAGE: 4,
    WATER: 5,
    TREE: 6,       // Solid
    LIB_FLOOR: 7,
    CARPET: 8,
    BOOKSHELF: 9,  // Solid
    WALL: 10,      // Solid stone wall
    BRIDGE: 11,    // Walkable wooden bridge plank (repaired!)
    TOWER_FLOOR: 12,
    TOWER_WALL: 13 // Solid
  };

  const SOLID_TILES = new Set([
    T.CHASM, T.WATER, T.TREE, T.BOOKSHELF, T.WALL, T.TOWER_WALL
  ]);

  const ZONE_META = {
    function: { label: '🔥 หมู่บ้านแคมป์ไฟ (Function)', short: 'Func', color: '#f59e0b' },
    grammar: { label: '🌲 ป่าไวยากรณ์ (Grammar)', short: 'Gram', color: '#10b981' },
    reading: { label: '📚 หอสมุดโบราณ (Reading)', short: 'Read', color: '#8b5cf6' },
    writing: { label: '🌉 สะพานขาด & หอคอย (Writing)', short: 'Writ', color: '#f43f5e' }
  };

  const TYPE_LABELS = {
    error_id: 'ERROR ID',
    mcq: 'MULTIPLE CHOICE',
    dialogue: 'CONVERSATION',
    reading: 'READING PASSAGE',
    bridge: 'REPAIR BRIDGE'
  };

  const WARP_POINTS = {
    function: { x: 20, y: 15 },
    grammar: { x: 20, y: 9 },
    reading: { x: 29, y: 15 },
    writing: { x: 12, y: 15 }
  };

  // Fixed entity placements mapped to questions.json keys
  const ENTITY_DEFS = [
    // Function (Village Campfire)
    { id: 'function_elder_01', x: 18, y: 12, kind: 'npc' },
    { id: 'function_bard_02', x: 22, y: 12, kind: 'npc' },
    { id: 'function_merchant_03', x: 17, y: 17, kind: 'npc' },
    { id: 'function_traveler_04', x: 23, y: 17, kind: 'npc' },
    { id: 'function_guide_05', x: 20, y: 19, kind: 'npc' },

    // Grammar (North Forest)
    { id: 'grammar_slime_01', x: 20, y: 7, kind: 'monster' },
    { id: 'grammar_goblin_02', x: 14, y: 7, kind: 'monster' },
    { id: 'grammar_bat_03', x: 26, y: 7, kind: 'monster' },
    { id: 'grammar_wolf_04', x: 15, y: 3, kind: 'monster' },
    { id: 'grammar_ent_05', x: 25, y: 3, kind: 'monster' },

    // Reading (East Ancient Library)
    { id: 'reading_ghost_01', x: 30, y: 14, kind: 'monster' },
    { id: 'reading_owl_02', x: 33, y: 11, kind: 'monster' },
    { id: 'reading_inkgolem_03', x: 36, y: 15, kind: 'monster' },
    { id: 'reading_scroll_04', x: 34, y: 19, kind: 'monster' },
    { id: 'reading_tome_05', x: 30, y: 19, kind: 'monster' },

    // Writing (West Broken Bridge & Tower)
    // Bridge columns: 11 (eastmost), 10, 9, 8 (westmost)
    { id: 'writing_bridge_01', x: 11, y: 13, kind: 'bridge', bridgeCol: 11 },
    { id: 'writing_bridge_02', x: 10, y: 13, kind: 'bridge', bridgeCol: 10 },
    { id: 'writing_bridge_03', x: 9, y: 13, kind: 'bridge', bridgeCol: 9 },
    { id: 'writing_bridge_04', x: 8, y: 13, kind: 'bridge', bridgeCol: 8 },
    { id: 'writing_boss_05', x: 4, y: 15, kind: 'boss' }
  ];

  // State
  let questions = {};
  let map = [];
  let entities = [];
  let particles = [];
  let floatingTexts = [];
  let clearedSet = new Set();
  let attemptedWrongSet = new Set();
  let mistakeLog = [];
  let activeQuestionId = null;
  let questionAnsweredState = null; // 'correct' | 'wrong' | null
  let score = 0;
  let maxScore = 80;
  let totalTimeSeconds = 300;
  let elapsedSeconds = 0;
  let started = false;
  let finished = false;
  let lastZone = 'function';
  let activeGrimoireTab = 'all';
  let syncClient = null;
  let roomId = 'EXAM-402';
  let lastProgressSync = 0;
  let walkTarget = null;
  let stepTimer = 0;
  let animTime = 0;
  let lastFrame = performance.now();

  const player = {
    x: 20.5 * TILE,
    y: 15.5 * TILE,
    speed: 175,
    radius: 10,
    dir: 'down',
    moving: false,
    walkPhase: 0
  };

  const keys = new Set();
  const touchDirs = new Set();
  const audio = new window.RetroAudio();

  // DOM References
  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d');
  const miniCanvas = document.getElementById('minimap-canvas');
  const miniCtx = miniCanvas.getContext('2d');

  const $hudZone = document.getElementById('hud-zone');
  const $hudScore = document.getElementById('hud-score');
  const $hudTimer = document.getElementById('hud-timer');
  const $hudProgress = document.getElementById('hud-progress');
  const $hudRoomCode = document.getElementById('hud-room-code');
  const $syncDot = document.getElementById('sync-dot');
  const $grimoireBadge = document.getElementById('grimoire-badge');
  const $interactPrompt = document.getElementById('interact-prompt');
  const $toastContainer = document.getElementById('toast-container');

  const $startModal = document.getElementById('start-modal');
  const $startRoomInput = document.getElementById('start-room-input');
  const $questionModal = document.getElementById('question-modal');
  const $grimoireModal = document.getElementById('grimoire-modal');
  const $qrModal = document.getElementById('qr-modal');
  const $endModal = document.getElementById('end-modal');

  // Build 40x30 tile map
  function buildMap() {
    map = Array.from({ length: MAP_H }, () => new Array(MAP_W).fill(T.GRASS));

    // Outer tree border
    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        if (x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1) {
          map[y][x] = T.TREE;
        }
      }
    }

    // North: Grammar Forest (y: 1..10, x: 10..30)
    for (let y = 1; y <= 10; y++) {
      for (let x = 1; x < MAP_W - 1; x++) {
        map[y][x] = T.FOREST;
      }
    }
    // Decorative trees framing forest clearing
    const forestTrees = [
      [11, 2], [12, 2], [18, 2], [22, 2], [28, 2], [29, 2],
      [10, 4], [11, 5], [10, 8], [11, 9],
      [29, 5], [30, 4], [29, 8], [30, 8],
      [17, 5], [23, 5], [12, 6], [28, 6],
      [8, 2], [7, 4], [5, 2], [3, 3], [33, 3], [35, 2], [37, 4]
    ];
    for (const [tx, ty] of forestTrees) map[ty][tx] = T.TREE;

    // Central Village Campfire courtyard (x: 14..26, y: 11..21)
    for (let y = 11; y <= 21; y++) {
      for (let x = 14; x <= 26; x++) {
        map[y][x] = T.VILLAGE;
      }
    }
    // Rounded corners
    map[11][14] = T.GRASS; map[11][26] = T.GRASS;
    map[21][14] = T.GRASS; map[21][26] = T.GRASS;

    // South decorative pond & trees
    for (let y = 24; y <= 27; y++) {
      for (let x = 16; x <= 24; x++) {
        if ((x === 16 || x === 24) && (y === 24 || y === 27)) continue;
        map[y][x] = T.WATER;
      }
    }
    for (let x = 2; x <= 12; x += 3) {
      map[25][x] = T.TREE;
      map[27][x + 1] = T.TREE;
    }
    for (let x = 27; x <= 37; x += 3) {
      map[24][x] = T.TREE;
      map[26][x - 1] = T.TREE;
    }

    // Paths connecting the 4 zones
    // North path to Forest
    for (let y = 3; y <= 11; y++) {
      map[y][19] = T.PATH;
      map[y][20] = T.PATH;
      map[y][21] = T.PATH;
    }
    for (let x = 14; x <= 26; x++) {
      map[7][x] = T.PATH;
    }
    // East path to Library
    for (let x = 25; x <= 29; x++) {
      map[14][x] = T.PATH;
      map[15][x] = T.PATH;
    }
    // West path to Bridge
    for (let x = 12; x <= 15; x++) {
      map[14][x] = T.PATH;
      map[15][x] = T.PATH;
    }

    // East: Ancient Library (x: 28..38, y: 9..22)
    for (let y = 9; y <= 22; y++) {
      for (let x = 28; x <= 38; x++) {
        map[y][x] = T.LIB_FLOOR;
      }
    }
    // Library walls & entrance gap
    for (let x = 28; x <= 38; x++) {
      map[9][x] = T.WALL;
      map[22][x] = T.WALL;
    }
    for (let y = 9; y <= 22; y++) {
      map[y][38] = T.WALL;
      if (y !== 14 && y !== 15) map[y][28] = T.WALL;
    }
    // Woven carpet
    for (let x = 28; x <= 36; x++) {
      map[14][x] = T.CARPET;
      map[15][x] = T.CARPET;
    }
    // Bookshelves inside library
    const shelves = [
      [30, 10], [31, 10], [35, 10], [36, 10],
      [31, 12], [32, 12], [35, 12], [36, 12],
      [31, 17], [32, 17], [35, 17], [36, 17],
      [30, 21], [31, 21], [35, 21], [36, 21]
    ];
    for (const [sx, sy] of shelves) map[sy][sx] = T.BOOKSHELF;

    // West: Broken Bridge Chasm (x: 8..11 across y: 9..22)
    for (let y = 9; y <= 22; y++) {
      for (let x = 8; x <= 11; x++) {
        map[y][x] = T.CHASM;
      }
    }
    // Top/bottom scenic wall caps beside chasm so bridge feels like the main path
    for (let y = 1; y <= 8; y++) map[y][9] = T.TREE;
    for (let y = 23; y <= 28; y++) map[y][9] = T.TREE;

    // Bridge approach chasm prevents bypassing the bridge along row 13
    // (players repair columns 11 -> 10 -> 9 -> 8 on rows 14 & 15)

    // West: Writing Tower Island (x: 1..7, y: 10..20)
    for (let y = 10; y <= 20; y++) {
      for (let x = 1; x <= 7; x++) {
        map[y][x] = T.TOWER_FLOOR;
      }
    }
    // Tower structure silhouette on north half of island
    for (let x = 2; x <= 6; x++) {
      map[10][x] = T.TOWER_WALL;
      map[11][x] = T.TOWER_WALL;
      map[12][x] = T.TOWER_WALL;
    }
    map[12][4] = T.CARPET; // Tower gate doorway
    for (let x = 4; x <= 7; x++) {
      map[14][x] = T.CARPET;
      map[15][x] = T.CARPET;
    }
  }

  function initEntities() {
    entities = ENTITY_DEFS.map((def, idx) => {
      const q = questions[def.id];
      return {
        ...def,
        question: q,
        bobOffset: idx * 0.9,
        cleared: false
      };
    });
  }

  function getZoneAtTile(tx, ty) {
    if (ty <= 10 && tx >= 10) return 'grammar';
    if (tx >= 28) return 'reading';
    if (tx <= 12) return 'writing';
    return 'function';
  }

  function isSolid(tx, ty) {
    if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
    // Campfire at (20, 13)
    if (tx === 20 && ty === 13) return true;
    return SOLID_TILES.has(map[ty][tx]);
  }

  function repairBridgeColumn(col) {
    map[14][col] = T.BRIDGE;
    map[15][col] = T.BRIDGE;
    // Sparkle burst!
    const wx = (col + 0.5) * TILE;
    const wy = 15 * TILE;
    spawnParticles(wx, wy, '#fbbf24', 22);
    spawnParticles(wx, wy, '#fef9c3', 14);
    floatingTexts.push({
      x: wx,
      y: wy - 20,
      text: '🔧 ซ่อมสะพานแล้ว!',
      color: '#fde047',
      life: 1.8
    });
    audio.bridgeRepair();
  }

  function spawnParticles(x, y, color, count = 14) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 25 + Math.random() * 85;
      particles.push({
        x, y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 20,
        size: 3 + Math.random() * 4,
        color,
        life: 0.45 + Math.random() * 0.45,
        maxLife: 0.9
      });
    }
  }

  function showToast(text, type = '') {
    const el = document.createElement('div');
    el.className = `toast ${type}`;
    el.textContent = text;
    $toastContainer.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = String(Math.floor(s / 60)).padStart(2, '0');
    const r = String(s % 60).padStart(2, '0');
    return `${m}:${r}`;
  }

  function updateHUD() {
    const ptx = Math.floor(player.x / TILE);
    const pty = Math.floor(player.y / TILE);
    const zone = getZoneAtTile(ptx, pty);
    if (zone !== lastZone) {
      lastZone = zone;
      floatingTexts.push({
        x: player.x,
        y: player.y - 28,
        text: ZONE_META[zone].short === 'Func' ? 'Village Campfire' :
              ZONE_META[zone].short === 'Gram' ? 'Forest of Tenses' :
              ZONE_META[zone].short === 'Read' ? 'Ancient Library' : 'Broken Bridge & Tower',
        color: '#fef08a',
        life: 1.5
      });
    }
    $hudZone.textContent = ZONE_META[zone].label;
    $hudScore.textContent = `${score}/${maxScore}`;
    $hudTimer.textContent = `${formatTime(elapsedSeconds)} / ${formatTime(totalTimeSeconds)}`;
    const pct = Math.min(100, (elapsedSeconds / totalTimeSeconds) * 100);
    $hudProgress.style.width = `${pct}%`;

    // Update per-zone counts
    const counts = { function: 0, grammar: 0, reading: 0, writing: 0 };
    for (const ent of entities) {
      if (ent.cleared && ent.question) counts[ent.question.zone]++;
    }
    const labels = {
      function: `🏕️ Func ${counts.function}/5`,
      grammar: `🌲 Gram ${counts.grammar}/5`,
      reading: `📚 Read ${counts.reading}/5`,
      writing: `🌉 Writ ${counts.writing}/5`
    };
    for (const z of ['function', 'grammar', 'reading', 'writing']) {
      const chip = document.getElementById(`chip-${z}`);
      if (chip) {
        chip.textContent = labels[z];
        chip.classList.toggle('done', counts[z] >= 5);
      }
    }

    // Grimoire badge
    if (mistakeLog.length > 0) {
      $grimoireBadge.textContent = String(mistakeLog.length);
      $grimoireBadge.classList.remove('hidden');
    } else {
      $grimoireBadge.classList.add('hidden');
    }

    $hudRoomCode.textContent = roomId;

    // Push progress periodically to mobile
    const now = performance.now();
    if (syncClient && now - lastProgressSync > 1200) {
      lastProgressSync = now;
      syncClient.sendProgress({
        score,
        maxScore,
        answeredCount: clearedSet.size,
        totalQuestions: entities.length,
        elapsedSeconds: Math.floor(elapsedSeconds),
        totalTimeSeconds,
        zone,
        zoneLabel: ZONE_META[zone].label
      });
    }
  }

  function findNearestInteractable(maxDist = 56) {
    let best = null;
    let bestDist = maxDist;
    for (const ent of entities) {
      if (ent.cleared) continue;
      // For bridge signs, allow interacting directly from the chasm edge (row 14/15)
      const ex = (ent.x + 0.5) * TILE;
      const ey = (ent.kind === 'bridge' ? 14.5 : ent.y + 0.5) * TILE;
      const d = Math.hypot(player.x - ex, player.y - ey);
      if (d < bestDist) {
        best = ent;
        bestDist = d;
      }
    }
    return best;
  }

  function canAccessBridge(ent) {
    if (ent.kind !== 'bridge') return true;
    // Allow repairing in sequence from east (11) to west (8), or if adjacent to a walkable tile
    if (ent.bridgeCol === 11) return true;
    return map[14][ent.bridgeCol + 1] === T.BRIDGE;
  }

  function tryInteract(specificEnt = null) {
    if (!started || !$questionModal.classList.contains('hidden') || !$grimoireModal.classList.contains('hidden')) return;
    const ent = specificEnt || findNearestInteractable(58);
    if (!ent || ent.cleared || !ent.question) return;
    if (ent.kind === 'bridge' && !canAccessBridge(ent)) {
      showToast('ซ่อมแผ่นสะพานก่อนหน้าให้เสร็จก่อนนะ!', 'error');
      return;
    }
    openQuestion(ent);
  }

  function formatQuestionHTML(text) {
    // Highlight [A] [B] [C] [D] markers nicely for error_id questions
    const escaped = String(text)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return escaped.replace(/\[([A-D])\]/g, '<span class="err-marker">$1</span>');
  }

  function openQuestion(ent) {
    activeQuestionId = ent.id;
    questionAnsweredState = null;
    audio.openDialog();

    const q = ent.question;
    document.getElementById('q-sprite').src = window.PixelSprites.toDataURL(q.spriteType || 'slime', 3);
    const zTag = document.getElementById('q-zone-tag');
    zTag.className = `tag ${q.zone}`;
    zTag.textContent = q.zone.toUpperCase();
    document.getElementById('q-type-tag').textContent = TYPE_LABELS[q.type] || q.type.toUpperCase();
    document.getElementById('q-monster-name').textContent = q.monsterName;

    const $passage = document.getElementById('q-passage');
    if (q.passage) {
      $passage.textContent = q.passage;
      $passage.classList.remove('hidden');
    } else {
      $passage.classList.add('hidden');
    }

    document.getElementById('q-text').innerHTML = formatQuestionHTML(q.question);

    const $choices = document.getElementById('q-choices');
    $choices.innerHTML = '';
    const keysLabel = ['A', 'B', 'C', 'D'];
    q.choices.forEach((choice, i) => {
      const btn = document.createElement('button');
      btn.className = 'choice-btn';
      btn.dataset.index = String(i);
      btn.innerHTML = `<span class="choice-key">${keysLabel[i]}</span><span>${choice}</span>`;
      btn.addEventListener('click', () => submitAnswer(ent, choice, btn));
      $choices.appendChild(btn);
    });

    document.getElementById('q-feedback').classList.add('hidden');
    document.getElementById('btn-q-continue').classList.add('hidden');
    document.getElementById('btn-q-retry').classList.add('hidden');
    $questionModal.classList.remove('hidden');
    walkTarget = null;
    keys.clear();
  }

  function addMistakeEntry(ent, userAnswer) {
    const q = ent.question;
    const g = q.grimoire || {};
    const mistakeId = g.id || ent.id;
    const payload = {
      mistake_id: mistakeId,
      zone: q.zone,
      topic: g.title || q.monsterName,
      keyword: g.keyword || '',
      rule: g.formula || '',
      note: g.note || '',
      monsterName: q.monsterName,
      question: q.question,
      correctAnswer: q.answer,
      userAnswer
    };

    const existing = mistakeLog.find((m) => m.mistake_id === mistakeId);
    if (existing) {
      existing.count = (existing.count || 1) + 1;
      existing.timestamp = Date.now();
      existing.userAnswer = userAnswer;
    } else {
      mistakeLog.unshift({ ...payload, count: 1, timestamp: Date.now() });
    }

    if (syncClient) {
      syncClient.sendMistake(payload);
    }
    updateHUD();
  }

  function submitAnswer(ent, selectedChoice, clickedBtn) {
    if (questionAnsweredState !== null) return;
    const q = ent.question;
    const isCorrect = selectedChoice === q.answer;
    questionAnsweredState = isCorrect ? 'correct' : 'wrong';

    const allBtns = document.querySelectorAll('#q-choices .choice-btn');
    allBtns.forEach((b, idx) => {
      b.disabled = true;
      if (q.choices[idx] === q.answer) b.classList.add('correct');
    });

    const $fb = document.getElementById('q-feedback');
    const $fbTitle = document.getElementById('fb-title');
    const $fbBody = document.getElementById('fb-body');
    $fb.classList.remove('hidden', 'correct', 'wrong');

    if (isCorrect) {
      audio.correct();
      const pts = window.GAME_CONFIG.pointsPerQuestion || 4;
      ent.cleared = true;
      clearedSet.add(ent.id);
      score += pts;

      $fb.classList.add('correct');
      $fbTitle.textContent = `✅ ถูกต้อง! (+${pts} คะแนน)`;
      $fbBody.innerHTML = `<div><strong>${q.grimoire.title}:</strong> ${q.grimoire.note}</div>`;

      // Particle celebration on canvas
      spawnParticles((ent.x + 0.5) * TILE, (ent.y + 0.5) * TILE, '#34d399', 18);
      floatingTexts.push({
        x: (ent.x + 0.5) * TILE,
        y: ent.y * TILE,
        text: `+${pts} PTS!`,
        color: '#4ade80',
        life: 1.4
      });

      if (ent.kind === 'bridge') {
        repairBridgeColumn(ent.bridgeCol);
      }

      document.getElementById('btn-q-continue').classList.remove('hidden');
      updateHUD();
    } else {
      audio.wrong();
      clickedBtn.classList.add('wrong');
      attemptedWrongSet.add(ent.id);
      addMistakeEntry(ent, selectedChoice);

      const g = q.grimoire || {};
      $fb.classList.add('wrong');
      $fbTitle.textContent = '❌ ยังไม่ถูกนะ! บันทึกลง Mistake Grimoire แล้ว';
      $fbBody.innerHTML = `
        <div><strong>หัวข้อ:</strong> ${g.title || '-'}</div>
        ${g.keyword ? `<div><strong>คำใบ้ (Keyword):</strong> ${g.keyword}</div>` : ''}
        <div class="formula-pill">สูตร: ${g.formula || '-'}</div>
        <div>${g.note || ''}</div>
        <div class="synced-badge">📱 ส่งการ์ดสูตรเฉลยเข้าห้อง ${roomId} แล้ว!</div>
      `;

      document.getElementById('btn-q-retry').classList.remove('hidden');
      document.getElementById('btn-q-continue').classList.remove('hidden');
      showToast('📤 ส่งการ์ดสูตรเฉลยเข้ามือถือแล้ว!', 'error');
    }
  }

  function closeQuestionModal() {
    $questionModal.classList.add('hidden');
    activeQuestionId = null;
    questionAnsweredState = null;
    if (clearedSet.size >= entities.length && !finished) {
      finishGame(true);
    }
  }

  function finishGame(victory) {
    finished = true;
    if (victory) audio.victory();
    document.getElementById('end-title').textContent = victory
      ? '🏆 เคลียร์ครบทั้ง 4 โซน!'
      : '⏰ หมดเวลาแล้ว!';
    document.getElementById('end-subtitle').textContent = victory
      ? 'สุดยอดมาก! คุณปราบมอนสเตอร์ ซ่อมสะพาน และพิชิตหอคอย Writing สำเร็จแล้ว'
      : `คุณเคลียร์ไปได้ ${clearedSet.size}/${entities.length} ด่าน — เปิดดูสูตรที่ผิดในสมุดก่อนสอบนะ!`;
    document.getElementById('end-score').textContent = `${score}/${maxScore}`;
    document.getElementById('end-time').textContent = formatTime(elapsedSeconds);
    document.getElementById('end-mistakes').textContent = String(mistakeLog.length);
    $endModal.classList.remove('hidden');
  }

  // Render embedded Mistake Grimoire
  function renderGrimoire() {
    const $body = document.getElementById('grimoire-body');
    const items = activeGrimoireTab === 'all'
      ? mistakeLog
      : mistakeLog.filter((m) => m.zone === activeGrimoireTab);

    if (items.length === 0) {
      $body.innerHTML = `<div class="note-empty">
        <div style="font-size:36px;margin-bottom:8px;">✨</div>
        ยังไม่มีข้อที่ตอบผิดในหมวดนี้<br/>เดินไปลุยมอนสเตอร์ได้เลย!
      </div>`;
      return;
    }

    $body.innerHTML = items.map((m) => `
      <div class="note-card ${m.zone}">
        <div class="note-meta">
          <strong style="text-transform:uppercase;">${m.zone}</strong> • ${m.monsterName || ''}
          ${m.count > 1 ? ` • <span style="color:#b91c1c;font-weight:700;">ผิดซ้ำ ${m.count} ครั้ง</span>` : ''}
        </div>
        <h4>${m.topic}</h4>
        ${m.keyword ? `<div style="font-size:13px;color:#5c341d;"><strong>Keyword:</strong> ${m.keyword}</div>` : ''}
        ${m.rule ? `<div class="formula-pill">${m.rule}</div>` : ''}
        <div style="font-size:13px;line-height:1.55;margin-top:4px;">${m.note || ''}</div>
        <div style="font-size:12px;color:#6b4c32;margin-top:6px;">
          เฉลย: <strong>${m.correctAnswer || '-'}</strong>
          ${m.userAnswer ? ` (คุณเลือก: <span style="color:#b91c1c;">${m.userAnswer}</span>)` : ''}
        </div>
      </div>
    `).join('');
  }

  function openQRModal() {
    const url = syncClient ? syncClient.getMobileUrl() : `grimoire.html?room=${roomId}`;
    document.getElementById('qr-room-code').textContent = roomId;
    document.getElementById('qr-url-input').value = url;
    document.getElementById('qr-svg-wrap').innerHTML = window.SimpleQR.toSVG(url, 184);
    updateListenerLabel();
    $qrModal.classList.remove('hidden');
  }

  function updateListenerLabel() {
    const el = document.getElementById('qr-listener-status');
    if (!syncClient) return;
    if (syncClient.mode === 'firebase') {
      el.textContent = '🔥 เชื่อมต่อ Firebase Realtime Database แล้ว';
    } else if (syncClient.mode === 'sse') {
      const mobileCount = Math.max(0, (syncClient.listenerCount || 1) - 1);
      el.textContent = `🟢 Real-time Server พร้อมใช้งาน • มีจออื่นเปิดห้องนี้อยู่ ${mobileCount} เครื่อง`;
    } else {
      el.textContent = '🟡 โหมดออฟไลน์ในเครื่อง (ซิงค์ข้ามแท็บผ่าน BroadcastChannel)';
    }
  }

  async function initSync(newRoomId) {
    roomId = window.normalizeRoomId(newRoomId);
    if (syncClient) syncClient.close();
    syncClient = new window.SyncClient(roomId);
    syncClient.on('status', (st) => {
      $syncDot.classList.toggle('online', !!st.connected);
      updateListenerLabel();
    });
    syncClient.on('snapshot', (snap) => {
      if (snap && Array.isArray(snap.mistakes) && snap.mistakes.length > 0 && mistakeLog.length === 0) {
        mistakeLog = snap.mistakes;
        updateHUD();
        renderGrimoire();
      }
      updateListenerLabel();
    });
    await syncClient.connect();
    updateHUD();
  }

  function resetGame(resetRemote = true) {
    score = 0;
    elapsedSeconds = 0;
    finished = false;
    clearedSet.clear();
    attemptedWrongSet.clear();
    mistakeLog = [];
    particles = [];
    floatingTexts = [];
    walkTarget = null;
    player.x = 20.5 * TILE;
    player.y = 15.5 * TILE;
    player.dir = 'down';
    buildMap();
    initEntities();
    if (resetRemote && syncClient) syncClient.resetRoom();
    $endModal.classList.add('hidden');
    $questionModal.classList.add('hidden');
    updateHUD();
    renderGrimoire();
    showToast('เริ่มรอบใหม่แล้ว! ขอให้โชคดี 🎉', 'success');
  }

  // Movement & Physics
  function tryMove(dx, dy) {
    const r = player.radius;
    const canStand = (nx, ny) => {
      const points = [
        [nx - r, ny - r],
        [nx + r, ny - r],
        [nx - r, ny + r],
        [nx + r, ny + r]
      ];
      return points.every(([px, py]) => !isSolid(Math.floor(px / TILE), Math.floor(py / TILE)));
    };

    if (dx !== 0 && canStand(player.x + dx, player.y)) player.x += dx;
    if (dy !== 0 && canStand(player.x, player.y + dy)) player.y += dy;
  }

  function update(dt) {
    animTime += dt;

    if (started && !finished && $questionModal.classList.contains('hidden') && $grimoireModal.classList.contains('hidden') && $qrModal.classList.contains('hidden')) {
      elapsedSeconds += dt;
      if (elapsedSeconds >= totalTimeSeconds) {
        elapsedSeconds = totalTimeSeconds;
        finishGame(false);
      }

      let mx = 0;
      let my = 0;
      if (keys.has('KeyW') || keys.has('ArrowUp') || touchDirs.has('up')) my -= 1;
      if (keys.has('KeyS') || keys.has('ArrowDown') || touchDirs.has('down')) my += 1;
      if (keys.has('KeyA') || keys.has('ArrowLeft') || touchDirs.has('left')) mx -= 1;
      if (keys.has('KeyD') || keys.has('ArrowRight') || touchDirs.has('right')) mx += 1;

      if (mx !== 0 || my !== 0) {
        walkTarget = null;
      } else if (walkTarget) {
        const dx = walkTarget.x - player.x;
        const dy = walkTarget.y - player.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 10) {
          if (walkTarget.ent && !walkTarget.ent.cleared) {
            tryInteract(walkTarget.ent);
          }
          walkTarget = null;
        } else {
          mx = dx / dist;
          my = dy / dist;
        }
      }

      if (mx !== 0 || my !== 0) {
        const len = Math.hypot(mx, my) || 1;
        mx /= len; my /= len;
        if (Math.abs(mx) > Math.abs(my)) player.dir = mx > 0 ? 'right' : 'left';
        else player.dir = my > 0 ? 'down' : 'up';
        tryMove(mx * player.speed * dt, my * player.speed * dt);
        player.moving = true;
        player.walkPhase += dt * 11;
        stepTimer -= dt;
        if (stepTimer <= 0) {
          audio.step();
          stepTimer = 0.28;
        }
      } else {
        player.moving = false;
      }

      // Check interact prompt
      const near = findNearestInteractable(58);
      if (near && !near.cleared) {
        const name = near.question ? near.question.monsterName : '';
        $interactPrompt.textContent = near.kind === 'bridge'
          ? `🔧 กด [E / Space] เพื่อซ่อม ${name}`
          : `💬 กด [E / Space] เพื่อพบ ${name}`;
        $interactPrompt.classList.remove('hidden');
      } else {
        $interactPrompt.classList.add('hidden');
      }
    } else {
      $interactPrompt.classList.add('hidden');
    }

    // Update particles
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 120 * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    // Update floating texts
    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.life -= dt;
      ft.y -= 24 * dt;
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    updateHUD();
  }

  // Rendering
  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(window.innerWidth * dpr);
    canvas.height = Math.floor(window.innerHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.imageSmoothingEnabled = false;
  }

  function getCamera() {
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const worldW = MAP_W * TILE;
    const worldH = MAP_H * TILE;
    let camX = player.x - vw / 2;
    let camY = player.y - vh / 2;
    if (worldW <= vw) camX = (worldW - vw) / 2;
    else camX = Math.max(0, Math.min(worldW - vw, camX));
    if (worldH <= vh) camY = (worldH - vh) / 2;
    else camY = Math.max(0, Math.min(worldH - vh, camY));
    return { camX: Math.round(camX), camY: Math.round(camY), vw, vh };
  }

  function drawTile(tx, ty, sx, sy) {
    const tile = map[ty][tx];
    const hash = (tx * 37 + ty * 17) % 11;

    switch (tile) {
      case T.GRASS:
        ctx.fillStyle = hash % 2 === 0 ? '#3f7d44' : '#3a753f';
        ctx.fillRect(sx, sy, TILE, TILE);
        if (hash === 3) {
          ctx.fillStyle = '#53a352';
          ctx.fillRect(sx + 6, sy + 10, 4, 4);
          ctx.fillRect(sx + 20, sy + 22, 4, 4);
        } else if (hash === 7) {
          // Tiny wildflower
          ctx.fillStyle = '#fde047';
          ctx.fillRect(sx + 14, sy + 12, 4, 4);
          ctx.fillStyle = '#f472b6';
          ctx.fillRect(sx + 24, sy + 20, 3, 3);
        }
        break;

      case T.FOREST:
        ctx.fillStyle = hash % 2 === 0 ? '#245238' : '#204932';
        ctx.fillRect(sx, sy, TILE, TILE);
        if (hash === 2 || hash === 8) {
          ctx.fillStyle = '#34d399';
          ctx.fillRect(sx + 8, sy + 20, 3, 3);
          ctx.fillStyle = '#a7f3d0';
          ctx.fillRect(sx + 9, sy + 19, 2, 2);
        }
        break;

      case T.PATH:
        ctx.fillStyle = hash % 2 === 0 ? '#b68a56' : '#a87d4c';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#926a3d';
        if (hash % 3 === 0) ctx.fillRect(sx + 6, sy + 14, 4, 3);
        break;

      case T.VILLAGE:
        ctx.fillStyle = hash % 2 === 0 ? '#9c8a73' : '#928068';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.strokeStyle = 'rgba(60, 45, 32, 0.35)';
        ctx.lineWidth = 1;
        ctx.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
        break;

      case T.WATER:
        ctx.fillStyle = '#2563eb';
        ctx.fillRect(sx, sy, TILE, TILE);
        const wave = Math.sin(animTime * 3 + tx + ty) * 2;
        ctx.fillStyle = '#60a5fa';
        ctx.fillRect(sx + 6 + wave, sy + 10, 10, 3);
        ctx.fillRect(sx + 16 - wave, sy + 22, 8, 3);
        break;

      case T.TREE:
        ctx.fillStyle = ty <= 10 ? '#1d442e' : '#326336';
        ctx.fillRect(sx, sy, TILE, TILE);
        // Trunk
        ctx.fillStyle = '#5c341d';
        ctx.fillRect(sx + 12, sy + 20, 8, 12);
        // Canopy
        ctx.fillStyle = '#14532d';
        ctx.fillRect(sx + 4, sy + 6, 24, 18);
        ctx.fillStyle = '#166534';
        ctx.fillRect(sx + 6, sy + 2, 20, 16);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(sx + 10, sy + 4, 8, 6);
        break;

      case T.LIB_FLOOR:
        ctx.fillStyle = (tx + ty) % 2 === 0 ? '#463759' : '#3d304e';
        ctx.fillRect(sx, sy, TILE, TILE);
        break;

      case T.CARPET:
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#b91c1c';
        ctx.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
        ctx.fillStyle = '#facc15';
        if (ty === 14) ctx.fillRect(sx, sy + 2, TILE, 2);
        if (ty === 15) ctx.fillRect(sx, sy + TILE - 4, TILE, 2);
        break;

      case T.BOOKSHELF:
        ctx.fillStyle = '#3b2416';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#633d24';
        ctx.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
        const books = ['#dc2626', '#2563eb', '#16a34a', '#eab308', '#a855f7'];
        for (let r = 0; r < 2; r++) {
          ctx.fillStyle = '#26150b';
          ctx.fillRect(sx + 4, sy + 5 + r * 12, 24, 9);
          for (let b = 0; b < 5; b++) {
            ctx.fillStyle = books[(b + tx + r) % books.length];
            ctx.fillRect(sx + 5 + b * 4.5, sy + 6 + r * 12, 3.5, 8);
          }
        }
        break;

      case T.WALL:
        ctx.fillStyle = '#334155';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#475569';
        ctx.fillRect(sx + 2, sy + 2, 13, 12);
        ctx.fillRect(sx + 17, sy + 2, 13, 12);
        ctx.fillRect(sx + 8, sy + 17, 16, 12);
        break;

      case T.CHASM:
        ctx.fillStyle = '#090611';
        ctx.fillRect(sx, sy, TILE, TILE);
        if (ty === 14 || ty === 15) {
          // Dashed outline hinting where bridge plank goes!
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.35)';
          ctx.lineWidth = 2;
          ctx.strokeRect(sx + 3, sy + 3, TILE - 6, TILE - 6);
        }
        // Subtle abyss shimmer
        if (hash === 1) {
          ctx.fillStyle = 'rgba(139, 92, 246, 0.16)';
          ctx.fillRect(sx + 10, sy + 12, 6, 3);
        }
        break;

      case T.BRIDGE:
        ctx.fillStyle = '#78350f';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#b45309';
        ctx.fillRect(sx + 2, sy + 2, 12, TILE - 4);
        ctx.fillRect(sx + 17, sy + 2, 13, TILE - 4);
        ctx.fillStyle = '#fbbf24'; // rivets
        ctx.fillRect(sx + 4, sy + 5, 2, 2);
        ctx.fillRect(sx + 26, sy + 5, 2, 2);
        ctx.fillRect(sx + 4, sy + TILE - 7, 2, 2);
        ctx.fillRect(sx + 26, sy + TILE - 7, 2, 2);
        break;

      case T.TOWER_FLOOR:
        ctx.fillStyle = (tx + ty) % 2 === 0 ? '#57534e' : '#44403c';
        ctx.fillRect(sx, sy, TILE, TILE);
        break;

      case T.TOWER_WALL:
        ctx.fillStyle = '#312e81';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#4338ca';
        ctx.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 6);
        if (ty === 10) {
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(sx, sy, TILE, 5);
        }
        break;
    }
  }

  function drawCampfire(camX, camY) {
    const cx = 20.5 * TILE - camX;
    const cy = 13.5 * TILE - camY;
    // Warm flickering glow
    const flicker = 0.92 + Math.sin(animTime * 9) * 0.08;
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 88 * flicker);
    grad.addColorStop(0, 'rgba(251, 191, 36, 0.45)');
    grad.addColorStop(0.5, 'rgba(249, 115, 22, 0.16)');
    grad.addColorStop(1, 'rgba(249, 115, 22, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 88 * flicker, 0, Math.PI * 2);
    ctx.fill();

    // Logs
    ctx.fillStyle = '#5c341d';
    ctx.fillRect(cx - 12, cy + 2, 24, 6);
    ctx.fillRect(cx - 4, cy - 2, 8, 12);

    // Animated flame pixels
    const h1 = 10 + Math.sin(animTime * 14) * 3;
    const h2 = 6 + Math.cos(animTime * 18) * 2;
    ctx.fillStyle = '#ef4444';
    ctx.fillRect(cx - 8, cy - h1 + 4, 16, h1);
    ctx.fillStyle = '#f97316';
    ctx.fillRect(cx - 6, cy - h1 + 2, 12, h1 - 2);
    ctx.fillStyle = '#fde047';
    ctx.fillRect(cx - 3, cy - h2, 6, h2 + 2);
  }

  function drawZoneSign(x, y, text, color, camX, camY) {
    const sx = x * TILE - camX;
    const sy = y * TILE - camY;
    ctx.font = 'bold 11px "Noto Sans Thai", sans-serif';
    const w = ctx.measureText(text).width + 14;
    ctx.fillStyle = 'rgba(20, 14, 30, 0.85)';
    ctx.fillRect(sx - w / 2, sy - 10, w, 20);
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.strokeRect(sx - w / 2, sy - 10, w, 20);
    ctx.fillStyle = '#fff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, sx, sy);
  }

  function drawEntity(ent, camX, camY) {
    const ex = (ent.x + 0.5) * TILE - camX;
    const ey = (ent.y + 0.5) * TILE - camY;
    const bob = ent.cleared ? 0 : Math.sin(animTime * 4 + ent.bobOffset) * 2.5;

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ex, ey + 13, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const spriteKey = ent.question ? ent.question.spriteType : 'slime';
    const spr = window.PixelSprites.get(spriteKey, 2);
    ctx.save();
    if (ent.cleared) ctx.globalAlpha = 0.45;
    ctx.drawImage(spr, Math.round(ex - 16), Math.round(ey - 18 + bob));
    ctx.restore();

    // Floating indicator above entity
    ctx.font = 'bold 11px "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    if (ent.cleared) {
      ctx.fillStyle = '#34d399';
      ctx.fillText('✓', ex, ey - 22);
    } else {
      const marker = ent.kind === 'npc' ? '💬' : ent.kind === 'bridge' ? '🔧' : ent.kind === 'boss' ? '👑' : '!';
      ctx.fillStyle = ent.kind === 'npc' ? '#fde047' : '#f87171';
      ctx.fillText(marker, ex, ey - 24 + bob);

      // Nameplate
      const label = ent.kind === 'bridge' ? `#${12 - ent.bridgeCol}` : (ent.question?.monsterName || '');
      if (label) {
        const tw = ctx.measureText(label).width + 8;
        ctx.fillStyle = 'rgba(15, 10, 24, 0.78)';
        ctx.fillRect(ex - tw / 2, ey + 16, tw, 15);
        ctx.fillStyle = '#f8fafc';
        ctx.fillText(label, ex, ey + 24);
      }
    }
  }

  function drawPlayer(camX, camY) {
    const px = player.x - camX;
    const py = player.y - camY;
    const bounce = player.moving ? Math.abs(Math.sin(player.walkPhase)) * 3.5 : 0;

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.4)';
    ctx.beginPath();
    ctx.ellipse(px, py + 12, 11, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const spr = window.PixelSprites.get('hero', 2);
    ctx.save();
    if (player.dir === 'left') {
      ctx.translate(px, py);
      ctx.scale(-1, 1);
      ctx.drawImage(spr, -16, -20 - bounce);
    } else {
      ctx.drawImage(spr, Math.round(px - 16), Math.round(py - 20 - bounce));
    }
    ctx.restore();
  }

  function drawMinimap() {
    const mw = miniCanvas.width;
    const mh = miniCanvas.height;
    const tw = mw / MAP_W;
    const th = mh / MAP_H;

    const colors = {
      [T.CHASM]: '#090611',
      [T.GRASS]: '#3f7d44',
      [T.FOREST]: '#1f4a32',
      [T.PATH]: '#b68a56',
      [T.VILLAGE]: '#9c8a73',
      [T.WATER]: '#2563eb',
      [T.TREE]: '#14532d',
      [T.LIB_FLOOR]: '#463759',
      [T.CARPET]: '#991b1b',
      [T.BOOKSHELF]: '#633d24',
      [T.WALL]: '#334155',
      [T.BRIDGE]: '#d97706',
      [T.TOWER_FLOOR]: '#57534e',
      [T.TOWER_WALL]: '#4338ca'
    };

    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        miniCtx.fillStyle = colors[map[y][x]] || '#000';
        miniCtx.fillRect(x * tw, y * th, Math.ceil(tw), Math.ceil(th));
      }
    }

    // Entity dots
    for (const ent of entities) {
      miniCtx.fillStyle = ent.cleared ? '#34d399' : (ent.kind === 'npc' ? '#fde047' : '#f43f5e');
      miniCtx.fillRect(ent.x * tw, ent.y * th, Math.max(3, tw), Math.max(3, th));
    }

    // Player dot
    miniCtx.fillStyle = '#38bdf8';
    miniCtx.beginPath();
    miniCtx.arc((player.x / TILE) * tw, (player.y / TILE) * th, 3.5, 0, Math.PI * 2);
    miniCtx.fill();
    miniCtx.strokeStyle = '#fff';
    miniCtx.lineWidth = 1;
    miniCtx.stroke();
  }

  function render() {
    const { camX, camY, vw, vh } = getCamera();
    ctx.fillStyle = '#0d0a16';
    ctx.fillRect(0, 0, vw, vh);

    const startX = Math.max(0, Math.floor(camX / TILE));
    const endX = Math.min(MAP_W - 1, Math.ceil((camX + vw) / TILE));
    const startY = Math.max(0, Math.floor(camY / TILE));
    const endY = Math.min(MAP_H - 1, Math.ceil((camY + vh) / TILE));

    for (let ty = startY; ty <= endY; ty++) {
      for (let tx = startX; tx <= endX; tx++) {
        drawTile(tx, ty, tx * TILE - camX, ty * TILE - camY);
      }
    }

    // Campfire centerpiece
    drawCampfire(camX, camY);

    // Zone directional signs
    drawZoneSign(20.5, 10.6, '▲ ป่าไวยากรณ์ (Grammar)', '#10b981', camX, camY);
    drawZoneSign(27.2, 13.0, 'หอสมุด (Reading) ▶', '#a855f7', camX, camY);
    drawZoneSign(13.2, 12.8, '◀ สะพานขาด (Writing)', '#f43f5e', camX, camY);
    drawZoneSign(4.5, 10.1, '🏰 Writing Tower', '#fbbf24', camX, camY);

    // Walk target ripple
    if (walkTarget) {
      const rx = walkTarget.x - camX;
      const ry = walkTarget.y - camY;
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(rx, ry, 6 + Math.sin(animTime * 10) * 3, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Draw entities & player sorted by Y for proper RPG depth
    const drawList = [
      ...entities.map((ent) => ({ y: ent.y * TILE, draw: () => drawEntity(ent, camX, camY) })),
      { y: player.y - 10, draw: () => drawPlayer(camX, camY) }
    ].sort((a, b) => a.y - b.y);
    drawList.forEach((item) => item.draw());

    // Particles
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - camX, p.y - camY, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Floating texts
    ctx.font = 'bold 13px "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    for (const ft of floatingTexts) {
      ctx.globalAlpha = Math.min(1, ft.life);
      ctx.fillStyle = '#000';
      ctx.fillText(ft.text, ft.x - camX + 1, ft.y - camY + 1);
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x - camX, ft.y - camY);
    }
    ctx.globalAlpha = 1;

    drawMinimap();
  }

  function loop(now) {
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Event Wiring
  function bindEvents() {
    window.addEventListener('resize', resizeCanvas);

    window.addEventListener('keydown', (ev) => {
      if (document.activeElement && document.activeElement.tagName === 'INPUT') return;

      if (!$questionModal.classList.contains('hidden')) {
        const keyMap = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, KeyA: 0, KeyB: 1, KeyC: 2, KeyD: 3 };
        if (ev.code in keyMap && questionAnsweredState === null) {
          const btn = document.querySelectorAll('#q-choices .choice-btn')[keyMap[ev.code]];
          if (btn) btn.click();
          return;
        }
        if (ev.code === 'Enter' || ev.code === 'Space') {
          if (questionAnsweredState !== null) {
            closeQuestionModal();
            ev.preventDefault();
          }
          return;
        }
        if (ev.code === 'Escape') {
          closeQuestionModal();
          return;
        }
        return;
      }

      if (ev.code === 'Escape') {
        $grimoireModal.classList.add('hidden');
        $qrModal.classList.add('hidden');
        return;
      }

      if (ev.code === 'KeyG' && started) {
        if ($grimoireModal.classList.contains('hidden')) {
          renderGrimoire();
          $grimoireModal.classList.remove('hidden');
        } else {
          $grimoireModal.classList.add('hidden');
        }
        return;
      }

      if ((ev.code === 'KeyE' || ev.code === 'Space') && started) {
        tryInteract();
        ev.preventDefault();
        return;
      }

      keys.add(ev.code);
    });

    window.addEventListener('keyup', (ev) => keys.delete(ev.code));

    // Canvas click-to-move / click-to-interact
    canvas.addEventListener('pointerdown', (ev) => {
      if (!started || !$questionModal.classList.contains('hidden') || !$grimoireModal.classList.contains('hidden')) return;
      const rect = canvas.getBoundingClientRect();
      const { camX, camY } = getCamera();
      const wx = ev.clientX - rect.left + camX;
      const wy = ev.clientY - rect.top + camY;

      // Did user click on an entity?
      const clickedEnt = entities.find((ent) => {
        if (ent.cleared) return false;
        const ex = (ent.x + 0.5) * TILE;
        const ey = (ent.y + 0.5) * TILE;
        return Math.hypot(wx - ex, wy - ey) < 28;
      });
      if (clickedEnt) {
        const eyCheck = (clickedEnt.kind === 'bridge' ? 14.5 : clickedEnt.y + 0.5) * TILE;
        const dist = Math.hypot(player.x - ((clickedEnt.x + 0.5) * TILE), player.y - eyCheck);
        if (dist < 68) {
          tryInteract(clickedEnt);
        } else {
          walkTarget = {
            x: (clickedEnt.x + (clickedEnt.kind === 'bridge' ? 1.5 : 0.5)) * TILE,
            y: (clickedEnt.kind === 'bridge' ? 14.8 : clickedEnt.y + 0.8) * TILE,
            ent: clickedEnt
          };
        }
      } else {
        walkTarget = { x: wx, y: wy, ent: null };
      }
    });

    // Touch D-pad
    document.querySelectorAll('.dpad button[data-dir]').forEach((btn) => {
      const dir = btn.dataset.dir;
      const down = (e) => { e.preventDefault(); touchDirs.add(dir); };
      const up = (e) => { e.preventDefault(); touchDirs.delete(dir); };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointerleave', up);
      btn.addEventListener('pointercancel', up);
    });
    document.getElementById('btn-touch-action').addEventListener('click', () => tryInteract());

    // Zone warp chips
    document.querySelectorAll('.zone-chip[data-warp]').forEach((chip) => {
      chip.addEventListener('click', () => {
        if (!started) return;
        const wp = WARP_POINTS[chip.dataset.warp];
        if (!wp) return;
        player.x = (wp.x + 0.5) * TILE;
        player.y = (wp.y + 0.5) * TILE;
        walkTarget = null;
        spawnParticles(player.x, player.y, '#60a5fa', 12);
        showToast(`วาร์ปไปที่ ${ZONE_META[chip.dataset.warp].label}`);
      });
    });

    // Start modal buttons
    document.getElementById('btn-random-room').addEventListener('click', () => {
      const n = Math.floor(100 + Math.random() * 900);
      $startRoomInput.value = `EXAM-${n}`;
    });

    document.getElementById('btn-start-game').addEventListener('click', async () => {
      const chosen = window.normalizeRoomId($startRoomInput.value);
      $startModal.classList.add('hidden');
      started = true;
      await initSync(chosen);
      showToast(`เชื่อมต่อห้อง ${roomId} พร้อมแล้ว! กด 📱 ด้านบนเพื่อเชื่อมมือถือ`, 'success');
    });

    // Top-right HUD buttons
    document.getElementById('btn-sync').addEventListener('click', openQRModal);
    document.getElementById('btn-grimoire').addEventListener('click', () => {
      renderGrimoire();
      $grimoireModal.classList.remove('hidden');
    });
    document.getElementById('btn-sound').addEventListener('click', (ev) => {
      audio.enabled = !audio.enabled;
      ev.currentTarget.textContent = audio.enabled ? '🔊' : '🔇';
    });
    document.getElementById('btn-reset').addEventListener('click', () => {
      if (confirm('ต้องการเริ่มรอบใหม่และล้างคะแนน/สมุดจดใช่ไหม?')) resetGame(true);
    });

    // Interact prompt click
    $interactPrompt.addEventListener('click', () => tryInteract());

    // Question modal buttons
    document.getElementById('btn-close-question').addEventListener('click', closeQuestionModal);
    document.getElementById('btn-q-continue').addEventListener('click', closeQuestionModal);
    document.getElementById('btn-q-retry').addEventListener('click', () => {
      const ent = entities.find((e) => e.id === activeQuestionId);
      if (ent) openQuestion(ent);
    });

    // Grimoire modal
    document.getElementById('btn-close-grimoire').addEventListener('click', () => {
      $grimoireModal.classList.add('hidden');
    });
    document.getElementById('btn-open-mobile-tab').addEventListener('click', () => {
      window.open(syncClient ? syncClient.getLocalMobileUrl() : `grimoire.html?room=${roomId}`, '_blank');
    });
    document.querySelectorAll('.gtab').forEach((tab) => {
      tab.addEventListener('click', () => {
        document.querySelectorAll('.gtab').forEach((t) => t.classList.remove('active'));
        tab.classList.add('active');
        activeGrimoireTab = tab.dataset.tab;
        renderGrimoire();
      });
    });

    // QR modal
    document.getElementById('btn-close-qr').addEventListener('click', () => {
      $qrModal.classList.add('hidden');
    });
    document.getElementById('btn-copy-url').addEventListener('click', async () => {
      const val = document.getElementById('qr-url-input').value;
      try {
        await navigator.clipboard.writeText(val);
        showToast('คัดลอกลิงก์ห้องแล้ว!', 'success');
      } catch {
        document.getElementById('qr-url-input').select();
        showToast('กรุณากด Ctrl+C เพื่อคัดลอกลิงก์');
      }
    });
    document.getElementById('btn-launch-companion').addEventListener('click', () => {
      const url = syncClient ? syncClient.getLocalMobileUrl() : `grimoire.html?room=${roomId}`;
      window.open(url, '_blank', 'width=420,height=780');
    });

    // End modal
    document.getElementById('btn-end-grimoire').addEventListener('click', () => {
      $endModal.classList.add('hidden');
      renderGrimoire();
      $grimoireModal.classList.remove('hidden');
    });
    document.getElementById('btn-end-continue').addEventListener('click', () => {
      $endModal.classList.add('hidden');
    });
    document.getElementById('btn-end-restart').addEventListener('click', () => {
      resetGame(true);
    });
  }

  async function boot() {
    resizeCanvas();
    totalTimeSeconds = (window.GAME_CONFIG && window.GAME_CONFIG.totalTimeSeconds) || 300;
    document.getElementById('start-hero-img').src = window.PixelSprites.toDataURL('hero', 4);

    try {
      const res = await fetch('questions.json', { cache: 'no-store' });
      questions = await res.json();
    } catch (err) {
      showToast('โหลด questions.json ไม่สำเร็จ กรุณารันผ่าน node server.js', 'error');
      console.error(err);
    }

    maxScore = Object.keys(questions).length * ((window.GAME_CONFIG && window.GAME_CONFIG.pointsPerQuestion) || 4);
    buildMap();
    initEntities();
    bindEvents();
    updateHUD();

    // Allow URL query ?room=EXAM-XXX
    const params = new URLSearchParams(location.search);
    const paramRoom = params.get('room');
    if (paramRoom) {
      $startRoomInput.value = window.normalizeRoomId(paramRoom);
    }

    requestAnimationFrame(loop);
  }

  boot();
})();
