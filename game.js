// Exam Quest RPG — Main HTML5 Canvas Engine & HTML Overlay Controller
(function () {
  const MAP_W = 40;
  const MAP_H = 36;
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
    TOWER_WALL: 13, // Solid
    ACADEMY_FLOOR: 14,
    ACADEMY_WALL: 15,  // Solid
    ACADEMY_DESK: 16,  // Solid
    ACADEMY_BOARD: 17, // Solid
    RUG_FUNC: 18,
    RUG_GRAM: 19,
    RUG_READ: 20,
    RUG_WRIT: 21
  };

  const SOLID_TILES = new Set([
    T.CHASM, T.WATER, T.TREE, T.BOOKSHELF, T.WALL, T.TOWER_WALL,
    T.ACADEMY_WALL, T.ACADEMY_DESK, T.ACADEMY_BOARD
  ]);

  const ZONE_META = {
    function: { label: '🔥 หมู่บ้านแคมป์ไฟ (Function)', short: 'Func', color: '#f59e0b' },
    grammar: { label: '🌲 ป่าไวยากรณ์ (Grammar)', short: 'Gram', color: '#10b981' },
    reading: { label: '📚 หอสมุดโบราณ (Reading)', short: 'Read', color: '#8b5cf6' },
    writing: { label: '🌉 สะพานขาด & หอคอย (Writing)', short: 'Writ', color: '#f43f5e' },
    study: { label: '🎓 ลานศึกษาศาสตร์ (Study Zone)', short: 'Study', color: '#38bdf8' }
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
    writing: { x: 12, y: 15 },
    study: { x: 20, y: 24 }
  };

  // Dedicated Study Zone teacher NPCs (non-exam tutors, mapped to lessons.json)
  const TUTOR_DEFS = [
    { id: 'study_function', x: 14, y: 25, zone: 'function' },
    { id: 'study_grammar',  x: 26, y: 25, zone: 'grammar' },
    { id: 'study_reading',  x: 14, y: 31, zone: 'reading' },
    { id: 'study_writing',  x: 26, y: 31, zone: 'writing' }
  ];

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
  let lessons = {};
  let map = [];
  let entities = [];
  let tutors = [];
  let particles = [];
  let floatingTexts = [];
  let clearedSet = new Set();
  let studiedSet = new Set();
  let attemptedWrongSet = new Set();
  let mistakeLog = [];
  let activeQuestionId = null;
  let questionAnsweredState = null; // 'correct' | 'wrong' | null
  let activeTutor = null;
  let lessonSlideIndex = 0;
  let lessonPracticeAnswered = false;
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
  const $hudTimerPause = document.getElementById('hud-timer-pause');
  const $hudProgress = document.getElementById('hud-progress');
  const $hudRoomCode = document.getElementById('hud-room-code');
  const $syncDot = document.getElementById('sync-dot');
  const $grimoireBadge = document.getElementById('grimoire-badge');
  const $interactPrompt = document.getElementById('interact-prompt');
  const $toastContainer = document.getElementById('toast-container');

  const $startModal = document.getElementById('start-modal');
  const $startRoomInput = document.getElementById('start-room-input');
  const $questionModal = document.getElementById('question-modal');
  const $lessonModal = document.getElementById('lesson-modal');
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

    // South: Dedicated Study Zone (Academy Courtyard, x: 11..29, y: 23..33)
    for (let y = 23; y <= 33; y++) {
      for (let x = 11; x <= 29; x++) {
        map[y][x] = T.ACADEMY_FLOOR;
      }
    }
    // Academy walls
    for (let x = 11; x <= 29; x++) {
      map[23][x] = T.ACADEMY_WALL;
      map[33][x] = T.ACADEMY_WALL;
    }
    for (let y = 23; y <= 33; y++) {
      map[y][11] = T.ACADEMY_WALL;
      map[y][29] = T.ACADEMY_WALL;
    }
    // South path connecting Village Campfire to Academy entrance
    for (let y = 21; y <= 23; y++) {
      map[y][19] = T.PATH;
      map[y][20] = T.PATH;
      map[y][21] = T.PATH;
    }
    // Grand doorway carpet runner & cross aisle
    for (let y = 23; y <= 32; y++) {
      map[y][20] = T.CARPET;
    }
    for (let x = 18; x <= 22; x++) {
      map[28][x] = T.CARPET;
    }

    // 4 color-coded subject alcoves inside the Academy
    // Top-Left: Function (Amber)
    for (let y = 24; y <= 27; y++) {
      for (let x = 12; x <= 17; x++) map[y][x] = T.RUG_FUNC;
    }
    map[24][12] = T.ACADEMY_BOARD;
    map[24][13] = T.ACADEMY_BOARD;
    map[26][12] = T.ACADEMY_DESK;
    map[27][12] = T.ACADEMY_DESK;

    // Top-Right: Grammar (Green)
    for (let y = 24; y <= 27; y++) {
      for (let x = 23; x <= 28; x++) map[y][x] = T.RUG_GRAM;
    }
    map[24][27] = T.ACADEMY_BOARD;
    map[24][28] = T.ACADEMY_BOARD;
    map[26][28] = T.ACADEMY_DESK;
    map[27][28] = T.ACADEMY_DESK;

    // Bottom-Left: Reading (Purple)
    for (let y = 29; y <= 32; y++) {
      for (let x = 12; x <= 17; x++) map[y][x] = T.RUG_READ;
    }
    map[30][12] = T.ACADEMY_BOARD;
    map[31][12] = T.ACADEMY_BOARD;
    map[32][12] = T.ACADEMY_DESK;
    map[32][13] = T.ACADEMY_DESK;

    // Bottom-Right: Writing (Rose)
    for (let y = 29; y <= 32; y++) {
      for (let x = 23; x <= 28; x++) map[y][x] = T.RUG_WRIT;
    }
    map[30][28] = T.ACADEMY_BOARD;
    map[31][28] = T.ACADEMY_BOARD;
    map[32][27] = T.ACADEMY_DESK;
    map[32][28] = T.ACADEMY_DESK;

    // Twin decorative garden ponds flanking the Academy
    for (let y = 26; y <= 29; y++) {
      for (let x = 3; x <= 7; x++) {
        if ((x === 3 || x === 7) && (y === 26 || y === 29)) continue;
        map[y][x] = T.WATER;
      }
      for (let x = 33; x <= 37; x++) {
        if ((x === 33 || x === 37) && (y === 26 || y === 29)) continue;
        map[y][x] = T.WATER;
      }
    }
    // Decorative lawn trees framing the Academy grounds
    const southTrees = [
      [2, 24], [5, 24], [8, 25], [2, 31], [5, 32], [8, 33],
      [32, 25], [35, 24], [38, 24], [32, 33], [35, 32], [38, 31]
    ];
    for (const [tx, ty] of southTrees) map[ty][tx] = T.TREE;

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
    for (let y = 23; y <= 34; y++) map[y][9] = T.TREE;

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
    tutors = TUTOR_DEFS.map((def, idx) => ({
      ...def,
      kind: 'tutor',
      lesson: lessons[def.id] || null,
      bobOffset: idx * 1.15
    }));
  }

  function getZoneAtTile(tx, ty) {
    if (ty >= 23 && tx >= 10 && tx <= 30) return 'study';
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
              ZONE_META[zone].short === 'Read' ? 'Ancient Library' :
              ZONE_META[zone].short === 'Study' ? 'Study Academy (พักเวลาสอบ)' : 'Broken Bridge & Tower',
        color: ZONE_META[zone].short === 'Study' ? '#7dd3fc' : '#fef08a',
        life: 1.6
      });
    }
    const timerPaused = zone === 'study' || !$lessonModal.classList.contains('hidden');
    $hudTimerPause.classList.toggle('hidden', !timerPaused);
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
    const studyChip = document.getElementById('chip-study');
    if (studyChip) {
      studyChip.textContent = `🎓 เรียน ${studiedSet.size}/4`;
      studyChip.classList.toggle('done', studiedSet.size >= 4);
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
    for (const tutor of tutors) {
      if (!tutor.lesson) continue;
      const ex = (tutor.x + 0.5) * TILE;
      const ey = (tutor.y + 0.5) * TILE;
      const d = Math.hypot(player.x - ex, player.y - ey);
      if (d < bestDist) {
        best = tutor;
        bestDist = d;
      }
    }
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
    if (!started || !$questionModal.classList.contains('hidden') || !$lessonModal.classList.contains('hidden') || !$grimoireModal.classList.contains('hidden')) return;
    const ent = specificEnt || findNearestInteractable(58);
    if (!ent) return;
    if (ent.kind === 'tutor') {
      if (ent.lesson) openLesson(ent);
      return;
    }
    if (ent.cleared || !ent.question) return;
    if (ent.kind === 'bridge' && !canAccessBridge(ent)) {
      showToast('ซ่อมแผ่นสะพานก่อนหน้าให้เสร็จก่อนนะ!', 'error');
      return;
    }
    openQuestion(ent);
  }

  // Study Lesson Modal Controller
  function escapeHTML(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function openLesson(tutor) {
    activeTutor = tutor;
    lessonSlideIndex = 0;
    lessonPracticeAnswered = false;
    audio.openDialog();

    const lesson = tutor.lesson;
    document.getElementById('l-sprite').src = window.PixelSprites.toDataURL(lesson.spriteType || 'tutor_function', 3);
    const zTag = document.getElementById('l-zone-tag');
    zTag.className = `tag ${lesson.zone}`;
    zTag.textContent = lesson.zone.toUpperCase();
    document.getElementById('l-role-tag').textContent = 'TEACHER';
    document.getElementById('l-teacher-name').textContent = lesson.teacherName;
    document.getElementById('l-course-title').textContent = lesson.title;

    renderLessonSlide();
    $lessonModal.classList.remove('hidden');
    walkTarget = null;
    keys.clear();
  }

  function renderLessonSlide() {
    if (!activeTutor || !activeTutor.lesson) return;
    const lesson = activeTutor.lesson;
    const slides = lesson.slides || [];
    const hasPractice = !!lesson.practice;
    const totalPages = slides.length + (hasPractice ? 1 : 0);
    lessonSlideIndex = Math.max(0, Math.min(totalPages - 1, lessonSlideIndex));
    const isPractice = hasPractice && lessonSlideIndex === slides.length;
    lessonPracticeAnswered = false;

    // Progress dots
    const $dots = document.getElementById('l-progress-dots');
    $dots.innerHTML = '';
    for (let i = 0; i < totalPages; i++) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'ldot';
      if (hasPractice && i === slides.length) dot.classList.add('practice-dot');
      if (i < lessonSlideIndex) dot.classList.add('done');
      if (i === lessonSlideIndex) dot.classList.add('active');
      dot.title = hasPractice && i === slides.length ? 'แบบฝึกหัดเช็กความเข้าใจ' : `หัวข้อที่ ${i + 1}`;
      dot.addEventListener('click', () => {
        lessonSlideIndex = i;
        renderLessonSlide();
      });
      $dots.appendChild(dot);
    }

    const $content = document.getElementById('l-content');
    if (!isPractice) {
      const slide = slides[lessonSlideIndex];
      $content.innerHTML = `
        ${lessonSlideIndex === 0 && lesson.intro ? `<div class="lesson-intro-banner">💬 ${escapeHTML(lesson.intro)}</div>` : ''}
        <h4 class="lesson-slide-title">${escapeHTML(slide.title)}</h4>
        ${slide.keyword ? `<div class="lesson-meta-row"><span class="lesson-keyword-pill">🔑 Keyword: ${escapeHTML(slide.keyword)}</span></div>` : ''}
        ${slide.formula ? `<div class="lesson-formula-box">📌 สูตร / โครงสร้าง: ${escapeHTML(slide.formula)}</div>` : ''}
        ${slide.note ? `<p class="lesson-note">${escapeHTML(slide.note)}</p>` : ''}
        ${slide.example ? `<div class="lesson-example-box"><strong>ตัวอย่าง:</strong>\n${escapeHTML(slide.example)}</div>` : ''}
        ${slide.tip ? `<div class="lesson-tip-box">💡 ทริกจำง่าย: ${escapeHTML(slide.tip)}</div>` : ''}
      `;
    } else {
      const p = lesson.practice;
      const keysLabel = ['A', 'B', 'C', 'D'];
      $content.innerHTML = `
        <div class="lesson-practice-badge">🎯 MINI CHECK — ทบทวนก่อนลงสนามจริง (ไม่หักคะแนน)</div>
        <p class="question-text" style="margin-bottom:12px;">${escapeHTML(p.question)}</p>
        <div class="choices-grid" id="l-practice-choices"></div>
        <div id="l-practice-feedback" class="lesson-practice-feedback hidden"></div>
      `;
      const $choices = document.getElementById('l-practice-choices');
      const $fb = document.getElementById('l-practice-feedback');
      p.choices.forEach((choice, idx) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'choice-btn';
        btn.innerHTML = `<span class="choice-key">${keysLabel[idx]}</span><span>${escapeHTML(choice)}</span>`;
        btn.addEventListener('click', () => {
          if (lessonPracticeAnswered) return;
          lessonPracticeAnswered = true;
          const ok = choice === p.answer;
          const all = $choices.querySelectorAll('.choice-btn');
          all.forEach((b, j) => {
            b.disabled = true;
            if (p.choices[j] === p.answer) b.classList.add('correct');
          });
          $fb.classList.remove('hidden', 'correct', 'wrong');
          if (ok) {
            audio.correct();
            $fb.classList.add('correct');
            $fb.innerHTML = `<strong>✅ เยี่ยมมาก!</strong> ${escapeHTML(p.explain)}`;
          } else {
            audio.wrong();
            btn.classList.add('wrong');
            $fb.classList.add('wrong');
            $fb.innerHTML = `<strong>❌ ยังไม่ถูกนะ:</strong> ${escapeHTML(p.explain)} <button type="button" id="btn-l-retry-practice" class="pixel-btn gold" style="margin-left:8px;padding:3px 10px;font-size:12px;">ลองใหม่</button>`;
            const retryBtn = document.getElementById('btn-l-retry-practice');
            if (retryBtn) retryBtn.addEventListener('click', () => renderLessonSlide());
          }
        });
        $choices.appendChild(btn);
      });
    }

    const isFirst = lessonSlideIndex === 0;
    const isLast = lessonSlideIndex === totalPages - 1;
    document.getElementById('btn-l-prev').disabled = isFirst;
    document.getElementById('btn-l-prev').style.opacity = isFirst ? '0.45' : '1';
    document.getElementById('l-page-label').textContent = isPractice
      ? `${lessonSlideIndex + 1} / ${totalPages} (ฝึก)`
      : `${lessonSlideIndex + 1} / ${totalPages}`;
    document.getElementById('btn-l-next').classList.toggle('hidden', isLast);
    document.getElementById('btn-l-finish').classList.toggle('hidden', !isLast);
    document.getElementById('btn-l-warp').classList.toggle('hidden', !isLast);
    document.getElementById('btn-l-warp').textContent = `▶ ไปลุยโซน ${ZONE_META[lesson.zone].short}`;
  }

  function completeLesson(warpAfter = false) {
    if (!activeTutor || !activeTutor.lesson) return;
    const zone = activeTutor.lesson.zone;
    const firstTime = !studiedSet.has(zone);
    studiedSet.add(zone);
    if (firstTime) {
      audio.victory();
      spawnParticles((activeTutor.x + 0.5) * TILE, (activeTutor.y + 0.5) * TILE, '#38bdf8', 20);
      floatingTexts.push({
        x: (activeTutor.x + 0.5) * TILE,
        y: activeTutor.y * TILE,
        text: `🎓 เรียนจบ ${ZONE_META[zone].short}!`,
        color: '#7dd3fc',
        life: 1.8
      });
      showToast(`เรียนจบหัวข้อ ${ZONE_META[zone].short} แล้ว! (${studiedSet.size}/4)`, 'success');
    }
    closeLessonModal();
    updateHUD();
    if (warpAfter && WARP_POINTS[zone]) {
      const wp = WARP_POINTS[zone];
      player.x = (wp.x + 0.5) * TILE;
      player.y = (wp.y + 0.5) * TILE;
      walkTarget = null;
      spawnParticles(player.x, player.y, '#60a5fa', 14);
      showToast(`วาร์ปไปลุยข้อสอบ ${ZONE_META[zone].label}!`);
    }
  }

  function closeLessonModal() {
    $lessonModal.classList.add('hidden');
    activeTutor = null;
    lessonPracticeAnswered = false;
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
    studiedSet.clear();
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
    $lessonModal.classList.add('hidden');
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

    if (started && !finished && $questionModal.classList.contains('hidden') && $lessonModal.classList.contains('hidden') && $grimoireModal.classList.contains('hidden') && $qrModal.classList.contains('hidden')) {
      const currentZone = getZoneAtTile(Math.floor(player.x / TILE), Math.floor(player.y / TILE));
      if (currentZone !== 'study') {
        elapsedSeconds += dt;
        if (elapsedSeconds >= totalTimeSeconds) {
          elapsedSeconds = totalTimeSeconds;
          finishGame(false);
        }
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
      if (near && near.kind === 'tutor' && near.lesson) {
        const done = studiedSet.has(near.zone);
        $interactPrompt.textContent = done
          ? `📖 กด [E / Space] ทบทวนกับ ${near.lesson.teacherName}`
          : `🎓 กด [E / Space] เพื่อเรียนกับ ${near.lesson.teacherName}`;
        $interactPrompt.classList.remove('hidden');
      } else if (near && !near.cleared) {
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

      case T.ACADEMY_FLOOR:
        ctx.fillStyle = (tx + ty) % 2 === 0 ? '#e5d5b5' : '#dac7a3';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.strokeStyle = 'rgba(120, 82, 42, 0.14)';
        ctx.lineWidth = 1;
        ctx.strokeRect(sx + 0.5, sy + 0.5, TILE - 1, TILE - 1);
        break;

      case T.ACADEMY_WALL:
        ctx.fillStyle = '#1e3a5f';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#2b507f';
        ctx.fillRect(sx + 2, sy + 2, 13, 12);
        ctx.fillRect(sx + 17, sy + 2, 13, 12);
        ctx.fillRect(sx + 8, sy + 17, 16, 12);
        if (ty === 23) {
          ctx.fillStyle = '#38bdf8';
          ctx.fillRect(sx, sy, TILE, 4);
        }
        break;

      case T.ACADEMY_DESK:
        ctx.fillStyle = '#d4c19e';
        ctx.fillRect(sx, sy, TILE, TILE);
        // Wooden desk top
        ctx.fillStyle = '#5c341d';
        ctx.fillRect(sx + 2, sy + 6, TILE - 4, 22);
        ctx.fillStyle = '#92400e';
        ctx.fillRect(sx + 3, sy + 7, TILE - 6, 16);
        // Open notebook on desk
        ctx.fillStyle = '#fef3c7';
        ctx.fillRect(sx + 9, sy + 10, 14, 9);
        ctx.fillStyle = '#64748b';
        ctx.fillRect(sx + 15, sy + 10, 2, 9);
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(sx + 11, sy + 12, 3, 1);
        ctx.fillRect(sx + 18, sy + 12, 3, 1);
        ctx.fillRect(sx + 11, sy + 15, 3, 1);
        ctx.fillRect(sx + 18, sy + 15, 3, 1);
        break;

      case T.ACADEMY_BOARD:
        ctx.fillStyle = '#5c341d';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = '#14532d';
        ctx.fillRect(sx + 3, sy + 4, TILE - 6, 22);
        // Chalk writing strokes
        ctx.fillStyle = 'rgba(248, 250, 252, 0.8)';
        ctx.fillRect(sx + 6, sy + 9, 14, 2);
        ctx.fillRect(sx + 6, sy + 14, 18, 2);
        ctx.fillStyle = 'rgba(253, 224, 71, 0.85)';
        ctx.fillRect(sx + 6, sy + 19, 10, 2);
        // Chalk ledge
        ctx.fillStyle = '#92400e';
        ctx.fillRect(sx + 2, sy + 26, TILE - 4, 4);
        break;

      case T.RUG_FUNC:
        ctx.fillStyle = '#b45309';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = (tx + ty) % 2 === 0 ? '#d97706' : '#c96c07';
        ctx.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
        break;

      case T.RUG_GRAM:
        ctx.fillStyle = '#047857';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = (tx + ty) % 2 === 0 ? '#059669' : '#04855d';
        ctx.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
        break;

      case T.RUG_READ:
        ctx.fillStyle = '#5b21b6';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = (tx + ty) % 2 === 0 ? '#7c3aed' : '#6d28d9';
        ctx.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
        break;

      case T.RUG_WRIT:
        ctx.fillStyle = '#9f1239';
        ctx.fillRect(sx, sy, TILE, TILE);
        ctx.fillStyle = (tx + ty) % 2 === 0 ? '#be123c' : '#ad1036';
        ctx.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4);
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

  function drawStudyCenterpiece(camX, camY) {
    const cx = 20.5 * TILE - camX;
    const cy = 28.5 * TILE - camY;
    const pulse = 0.9 + Math.sin(animTime * 4) * 0.1;
    const grad = ctx.createRadialGradient(cx, cy, 4, cx, cy, 74 * pulse);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.4)');
    grad.addColorStop(0.6, 'rgba(56, 189, 248, 0.12)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, 74 * pulse, 0, Math.PI * 2);
    ctx.fill();

    // Glowing compass emblem on the floor (walkable!)
    ctx.save();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(cx, cy, 7 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawTutor(tutor, camX, camY) {
    const ex = (tutor.x + 0.5) * TILE - camX;
    const ey = (tutor.y + 0.5) * TILE - camY;
    const bob = Math.sin(animTime * 3.5 + tutor.bobOffset) * 2;
    const done = studiedSet.has(tutor.zone);

    // Subtle glowing study ring
    ctx.strokeStyle = done ? 'rgba(52, 211, 153, 0.65)' : 'rgba(56, 189, 248, 0.65)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(ex, ey + 13, 15, 6, 0, 0, Math.PI * 2);
    ctx.stroke();

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(ex, ey + 13, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();

    const spriteKey = tutor.lesson ? tutor.lesson.spriteType : 'tutor_function';
    const spr = window.PixelSprites.get(spriteKey, 2);
    ctx.drawImage(spr, Math.round(ex - 16), Math.round(ey - 18 + bob));

    ctx.font = 'bold 11px "Noto Sans Thai", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = done ? '#34d399' : '#7dd3fc';
    ctx.fillText(done ? '✓ 📖' : '📖', ex, ey - 24 + bob);

    const shortName = tutor.lesson ? tutor.lesson.teacherName.split(' (')[0] : tutor.zone;
    const tw = ctx.measureText(shortName).width + 10;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(ex - tw / 2, ey + 16, tw, 16);
    ctx.strokeStyle = ZONE_META[tutor.zone].color;
    ctx.lineWidth = 1;
    ctx.strokeRect(ex - tw / 2, ey + 16, tw, 16);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(shortName, ex, ey + 24);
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
      [T.TOWER_WALL]: '#4338ca',
      [T.ACADEMY_FLOOR]: '#dac7a3',
      [T.ACADEMY_WALL]: '#1e3a5f',
      [T.ACADEMY_DESK]: '#92400e',
      [T.ACADEMY_BOARD]: '#14532d',
      [T.RUG_FUNC]: '#d97706',
      [T.RUG_GRAM]: '#059669',
      [T.RUG_READ]: '#7c3aed',
      [T.RUG_WRIT]: '#be123c'
    };

    for (let y = 0; y < MAP_H; y++) {
      for (let x = 0; x < MAP_W; x++) {
        miniCtx.fillStyle = colors[map[y][x]] || '#000';
        miniCtx.fillRect(x * tw, y * th, Math.ceil(tw), Math.ceil(th));
      }
    }

    // Tutor dots (sky blue / green when studied)
    for (const tutor of tutors) {
      miniCtx.fillStyle = studiedSet.has(tutor.zone) ? '#34d399' : '#38bdf8';
      miniCtx.fillRect(tutor.x * tw, tutor.y * th, Math.max(4, tw), Math.max(4, th));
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

    // Campfire centerpiece & Study Academy centerpiece
    drawCampfire(camX, camY);
    drawStudyCenterpiece(camX, camY);

    // Zone directional signs
    drawZoneSign(20.5, 10.6, '▲ ป่าไวยากรณ์ (Grammar)', '#10b981', camX, camY);
    drawZoneSign(27.2, 13.0, 'หอสมุด (Reading) ▶', '#a855f7', camX, camY);
    drawZoneSign(13.2, 12.8, '◀ สะพานขาด (Writing)', '#f43f5e', camX, camY);
    drawZoneSign(4.5, 10.1, '🏰 Writing Tower', '#fbbf24', camX, camY);
    drawZoneSign(20.5, 22.1, '▼ โซนการเรียน (Study Zone • พักเวลา)', '#38bdf8', camX, camY);
    drawZoneSign(15.5, 24.4, '1. Function', '#f59e0b', camX, camY);
    drawZoneSign(25.5, 24.4, '2. Grammar', '#10b981', camX, camY);
    drawZoneSign(15.5, 29.4, '3. Reading', '#a855f7', camX, camY);
    drawZoneSign(25.5, 29.4, '4. Writing', '#f43f5e', camX, camY);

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

    // Draw entities, tutors & player sorted by Y for proper RPG depth
    const drawList = [
      ...entities.map((ent) => ({ y: ent.y * TILE, draw: () => drawEntity(ent, camX, camY) })),
      ...tutors.map((t) => ({ y: t.y * TILE, draw: () => drawTutor(t, camX, camY) })),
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

      if (!$lessonModal.classList.contains('hidden')) {
        const slides = activeTutor?.lesson?.slides || [];
        const hasPractice = !!activeTutor?.lesson?.practice;
        const totalPages = slides.length + (hasPractice ? 1 : 0);
        const isPractice = hasPractice && lessonSlideIndex === slides.length;
        if (ev.code === 'Escape') {
          closeLessonModal();
          return;
        }
        if (isPractice && !lessonPracticeAnswered) {
          const keyMap = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, KeyA: 0, KeyB: 1, KeyC: 2, KeyD: 3 };
          if (ev.code in keyMap) {
            const btn = document.querySelectorAll('#l-practice-choices .choice-btn')[keyMap[ev.code]];
            if (btn) btn.click();
            return;
          }
        }
        if (ev.code === 'ArrowLeft' || ev.code === 'KeyA') {
          if (lessonSlideIndex > 0) { lessonSlideIndex--; renderLessonSlide(); }
          return;
        }
        if (ev.code === 'ArrowRight' || ev.code === 'KeyD') {
          if (lessonSlideIndex < totalPages - 1) { lessonSlideIndex++; renderLessonSlide(); }
          return;
        }
        if (ev.code === 'Enter' || ev.code === 'Space') {
          ev.preventDefault();
          if (lessonSlideIndex < totalPages - 1) { lessonSlideIndex++; renderLessonSlide(); }
          else completeLesson(false);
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
      if (!started || !$questionModal.classList.contains('hidden') || !$lessonModal.classList.contains('hidden') || !$grimoireModal.classList.contains('hidden')) return;
      const rect = canvas.getBoundingClientRect();
      const { camX, camY } = getCamera();
      const wx = ev.clientX - rect.left + camX;
      const wy = ev.clientY - rect.top + camY;

      // Did user click on a Study Zone teacher NPC?
      const clickedTutor = tutors.find((t) => {
        if (!t.lesson) return false;
        return Math.hypot(wx - (t.x + 0.5) * TILE, wy - (t.y + 0.5) * TILE) < 28;
      });
      if (clickedTutor) {
        const dist = Math.hypot(player.x - (clickedTutor.x + 0.5) * TILE, player.y - (clickedTutor.y + 0.5) * TILE);
        if (dist < 68) {
          tryInteract(clickedTutor);
        } else {
          walkTarget = {
            x: (clickedTutor.x + 0.5) * TILE,
            y: (clickedTutor.y + 1.1) * TILE,
            ent: clickedTutor
          };
        }
        return;
      }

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

    // Lesson modal buttons
    document.getElementById('btn-close-lesson').addEventListener('click', closeLessonModal);
    document.getElementById('btn-l-prev').addEventListener('click', () => {
      if (lessonSlideIndex > 0) {
        lessonSlideIndex--;
        renderLessonSlide();
      }
    });
    document.getElementById('btn-l-next').addEventListener('click', () => {
      const slides = activeTutor?.lesson?.slides || [];
      const total = slides.length + (activeTutor?.lesson?.practice ? 1 : 0);
      if (lessonSlideIndex < total - 1) {
        lessonSlideIndex++;
        renderLessonSlide();
      }
    });
    document.getElementById('btn-l-finish').addEventListener('click', () => completeLesson(false));
    document.getElementById('btn-l-warp').addEventListener('click', () => completeLesson(true));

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
      const [qRes, lRes] = await Promise.all([
        fetch('questions.json', { cache: 'no-store' }),
        fetch('lessons.json', { cache: 'no-store' })
      ]);
      questions = await qRes.json();
      lessons = await lRes.json();
    } catch (err) {
      showToast('โหลดข้อมูลบทเรียน/ข้อสอบไม่สำเร็จ กรุณารันผ่าน node server.js', 'error');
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
