"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import questions from "../data/questions.json";
import { EndGameModal, GameHUD, GrimoirePanel, QuestionDialog, QRDialog, StartGameModal, TouchDPad, TutorialDialog } from "./GameUI";
import { GAME_CONFIG } from "../lib/config";
import { RetroAudio } from "../lib/audio";
import { PixelSprites } from "../lib/sprites";
import tutorials from "../data/tutorials";
import { getState, resetRoom, saveCampfireCheckpoint, saveMistake, saveProgress, saveTutorialComplete, subscribe } from "../lib/syncService";

const MAP_W = 40;
const MAP_H = 30;
const TILE = 32;
const T = {
  CHASM: 0, GRASS: 1, FOREST: 2, PATH: 3, VILLAGE: 4, WATER: 5,
  TREE: 6, LIB_FLOOR: 7, CARPET: 8, BOOKSHELF: 9, WALL: 10,
  BRIDGE: 11, TOWER_FLOOR: 12, TOWER_WALL: 13,
};
const SOLID_TILES = new Set([T.CHASM, T.WATER, T.TREE, T.BOOKSHELF, T.WALL, T.TOWER_WALL]);
const ZONE_META = {
  function: { label: "🔥 หมู่บ้านแคมป์ไฟ (Function)", short: "Func" },
  grammar: { label: "🌲 ป่าไวยากรณ์ (Grammar)", short: "Gram" },
  reading: { label: "📚 หอสมุดโบราณ (Reading)", short: "Read" },
  writing: { label: "🌉 สะพานขาด & หอคอย (Writing)", short: "Writ" },
};
const WARP_POINTS = {
  function: { x: 20, y: 14 },
  grammar: { x: 20, y: 11 },
  reading: { x: 27, y: 16 },
  writing: { x: 12, y: 16 },
};
const TUTORIAL_PODIUMS = [
  { zone: "function", x: 22, y: 15 },
  { zone: "grammar", x: 20, y: 10 },
  { zone: "reading", x: 27, y: 13 },
  { zone: "writing", x: 12, y: 17 },
];

function formatElapsed(seconds) {
  const whole = Math.max(0, Math.floor(seconds || 0));
  return `${String(Math.floor(whole / 60)).padStart(2, "0")}:${String(whole % 60).padStart(2, "0")}`;
}

const ENTITY_DEFS = [
  { id: "function_elder_01", x: 18, y: 12, kind: "npc" },
  { id: "function_bard_02", x: 22, y: 12, kind: "npc" },
  { id: "function_merchant_03", x: 17, y: 17, kind: "npc" },
  { id: "function_traveler_04", x: 23, y: 17, kind: "npc" },
  { id: "function_guide_05", x: 20, y: 19, kind: "npc" },
  { id: "grammar_slime_01", x: 20, y: 7, kind: "monster" },
  { id: "grammar_goblin_02", x: 14, y: 7, kind: "monster" },
  { id: "grammar_bat_03", x: 26, y: 7, kind: "monster" },
  { id: "grammar_wolf_04", x: 15, y: 3, kind: "monster" },
  { id: "grammar_ent_05", x: 25, y: 3, kind: "monster" },
  { id: "reading_ghost_01", x: 30, y: 14, kind: "monster" },
  { id: "reading_owl_02", x: 33, y: 11, kind: "monster" },
  { id: "reading_inkgolem_03", x: 36, y: 15, kind: "monster" },
  { id: "reading_scroll_04", x: 34, y: 19, kind: "monster" },
  { id: "reading_tome_05", x: 30, y: 19, kind: "monster" },
  { id: "writing_bridge_01", x: 11, y: 13, kind: "bridge", bridgeCol: 11 },
  { id: "writing_bridge_02", x: 10, y: 13, kind: "bridge", bridgeCol: 10 },
  { id: "writing_bridge_03", x: 9, y: 13, kind: "bridge", bridgeCol: 9 },
  { id: "writing_bridge_04", x: 8, y: 13, kind: "bridge", bridgeCol: 8 },
  { id: "writing_boss_05", x: 4, y: 15, kind: "boss" },
];

function buildMap() {
  const map = Array.from({ length: MAP_H }, () => new Array(MAP_W).fill(T.GRASS));
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      if (x === 0 || y === 0 || x === MAP_W - 1 || y === MAP_H - 1) map[y][x] = T.TREE;
    }
  }
  for (let y = 1; y <= 10; y++) for (let x = 1; x < MAP_W - 1; x++) map[y][x] = T.FOREST;
  const forestTrees = [
    [11, 2], [12, 2], [18, 2], [22, 2], [28, 2], [29, 2],
    [10, 4], [11, 5], [10, 8], [11, 9], [29, 5], [30, 4],
    [29, 8], [30, 8], [17, 5], [23, 5], [12, 6], [28, 6],
    [8, 2], [7, 4], [5, 2], [3, 3], [33, 3], [35, 2], [37, 4],
  ];
  for (const [x, y] of forestTrees) map[y][x] = T.TREE;
  for (let y = 11; y <= 21; y++) for (let x = 14; x <= 26; x++) map[y][x] = T.VILLAGE;
  map[11][14] = T.GRASS; map[11][26] = T.GRASS; map[21][14] = T.GRASS; map[21][26] = T.GRASS;
  for (let y = 24; y <= 27; y++) {
    for (let x = 16; x <= 24; x++) {
      if (!((x === 16 || x === 24) && (y === 24 || y === 27))) map[y][x] = T.WATER;
    }
  }
  for (let x = 2; x <= 12; x += 3) { map[25][x] = T.TREE; map[27][x + 1] = T.TREE; }
  for (let x = 27; x <= 37; x += 3) { map[24][x] = T.TREE; map[26][x - 1] = T.TREE; }
  for (let y = 3; y <= 11; y++) for (let x = 19; x <= 21; x++) map[y][x] = T.PATH;
  for (let x = 14; x <= 26; x++) map[7][x] = T.PATH;
  for (let x = 25; x <= 29; x++) { map[14][x] = T.PATH; map[15][x] = T.PATH; }
  for (let x = 12; x <= 15; x++) { map[14][x] = T.PATH; map[15][x] = T.PATH; }
  for (let y = 9; y <= 22; y++) for (let x = 28; x <= 38; x++) map[y][x] = T.LIB_FLOOR;
  for (let x = 28; x <= 38; x++) { map[9][x] = T.WALL; map[22][x] = T.WALL; }
  for (let y = 9; y <= 22; y++) {
    map[y][38] = T.WALL;
    if (y !== 14 && y !== 15) map[y][28] = T.WALL;
  }
  for (let x = 28; x <= 36; x++) { map[14][x] = T.CARPET; map[15][x] = T.CARPET; }
  const shelves = [
    [30, 10], [31, 10], [35, 10], [36, 10], [31, 12], [32, 12], [35, 12], [36, 12],
    [31, 17], [32, 17], [35, 17], [36, 17], [30, 21], [31, 21], [35, 21], [36, 21],
  ];
  for (const [x, y] of shelves) map[y][x] = T.BOOKSHELF;
  for (let y = 9; y <= 22; y++) for (let x = 8; x <= 11; x++) map[y][x] = T.CHASM;
  for (let y = 1; y <= 8; y++) map[y][9] = T.TREE;
  for (let y = 23; y <= 28; y++) map[y][9] = T.TREE;
  for (let y = 10; y <= 20; y++) for (let x = 1; x <= 7; x++) map[y][x] = T.TOWER_FLOOR;
  for (let x = 2; x <= 6; x++) {
    map[10][x] = T.TOWER_WALL; map[11][x] = T.TOWER_WALL; map[12][x] = T.TOWER_WALL;
  }
  map[12][4] = T.CARPET;
  for (let x = 4; x <= 7; x++) { map[14][x] = T.CARPET; map[15][x] = T.CARPET; }
  return map;
}

function getZoneAtTile(tx, ty) {
  if (ty <= 10 && tx >= 10) return "grammar";
  if (tx >= 28) return "reading";
  if (tx <= 12) return "writing";
  return "function";
}

function makeGameState() {
  return {
    map: buildMap(),
    entities: ENTITY_DEFS.map((definition, index) => ({
      ...definition,
      question: questions[definition.id],
      bobOffset: index * 0.9,
      cleared: false,
    })),
    player: { x: 20.5 * TILE, y: 15.5 * TILE, speed: 175, radius: 10, dir: "down", moving: false, walkPhase: 0 },
    particles: [],
    floatingTexts: [],
    clearedSet: new Set(),
    keys: new Set(),
    touchDirs: new Set(),
    walkTarget: null,
    stepTimer: 0,
    elapsedSeconds: 0,
    score: 0,
    started: false,
    finished: false,
    animTime: 0,
    lastProgressSync: 0,
    lastUiUpdate: 0,
    lastZone: "function",
    modal: null,
    result: null,
    grimoireOpen: false,
    qrOpen: false,
    endOpen: false,
    victory: false,
    connected: false,
    mistakes: [],
    toast: "",
    toastType: "",
    soundEnabled: true,
    cameraScale: 1.6875,
    cameraX: null,
    cameraY: null,
    tutorialModal: null,
    tutorialsCompleted: [],
  };
}

export default function GameCanvas({ roomId, onLogout }) {
  const canvasRef = useRef(null);
  const [dualScreen, setDualScreen] = useState(false);
  const gameRef = useRef(null);
  const audioRef = useRef(null);
  const rafRef = useRef(0);
  const [view, setView] = useState({
    zone: "function", score: 0, elapsedSeconds: 0, mistakeCount: 0, connected: false,
    counts: { function: 0, grammar: 0, reading: 0, writing: 0 }, started: false, modal: null,
    result: null, grimoireOpen: false, qrOpen: false, endOpen: false, victory: false,
    toast: "", toastType: "", soundEnabled: true, mistakes: [], tutorialModal: null, tutorialsCompleted: [],
  });
  const game = gameRef.current;
  const totalTimeSeconds = GAME_CONFIG.totalTimeSeconds;
  const maxScore = Object.keys(questions).length * GAME_CONFIG.pointsPerQuestion;

  const refreshView = useCallback((state) => {
    const counts = { function: 0, grammar: 0, reading: 0, writing: 0 };
    for (const entity of state.entities) if (entity.cleared && entity.question) counts[entity.question.zone]++;
    const activeZone = getZoneAtTile(Math.floor(state.player.x / TILE), Math.floor(state.player.y / TILE));
    setView({
      zone: activeZone,
      score: state.score,
      elapsedSeconds: state.elapsedSeconds,
      mistakeCount: state.mistakes.length,
      connected: state.connected,
      counts,
      started: state.started,
      modal: state.modal,
      result: state.result,
      grimoireOpen: state.grimoireOpen,
      qrOpen: state.qrOpen,
      endOpen: state.endOpen,
      victory: state.victory,
      toast: state.toast,
      toastType: state.toastType,
      soundEnabled: state.soundEnabled,
      mistakes: state.mistakes,
      cameraScale: state.cameraScale,
      tutorialModal: state.tutorialModal,
      tutorialsCompleted: state.tutorialsCompleted,
    });
  }, []);

  const notify = useCallback((text, type = "") => {
    const state = gameRef.current;
    if (!state) return;
    state.toast = text;
    state.toastType = type;
    refreshView(state);
    window.setTimeout(() => {
      if (gameRef.current !== state) return;
      state.toast = "";
      refreshView(state);
    }, 3000);
  }, [refreshView]);

  const startGame = useCallback(async () => {
    const state = gameRef.current;
    if (!state) return;
    try {
      const roomState = await getState(roomId);
      state.mistakes = roomState.mistakes || [];
      state.tutorialsCompleted = roomState.tutorialsCompleted || [];
      state.score = roomState.progress.score || 0;
      state.elapsedSeconds = roomState.progress.elapsedSeconds || 0;
      for (const id of roomState.progress.clearedEntityIds || []) {
        const entity = state.entities.find((item) => item.id === id);
        if (entity) {
          entity.cleared = true;
          state.clearedSet.add(id);
          if (entity.kind === "bridge") {
            state.map[14][entity.bridgeCol] = T.BRIDGE;
            state.map[15][entity.bridgeCol] = T.BRIDGE;
          }
        }
      }
      const unsubscribe = subscribe(roomId, (roomState, meta) => {
        const current = gameRef.current;
        if (!current) return;
        current.connected = true;
        current.mistakes = roomState.mistakes || [];
        current.tutorialsCompleted = roomState.tutorialsCompleted || [];
        refreshView(current);
        if (meta.event === "reset" && current.started) {
          const nextState = makeGameState();
          nextState.started = true;
          nextState.connected = true;
          nextState.unsubscribe = current.unsubscribe;
          gameRef.current = nextState;
          refreshView(nextState);
          return;
        }
        refreshView(current);
      });
      state.unsubscribe = unsubscribe;
      state.started = true;
      refreshView(state);
      await saveProgress(roomId, {
        score: state.score,
        maxScore,
        answeredCount: state.clearedSet.size,
        totalQuestions: state.entities.length,
        elapsedSeconds: Math.floor(state.elapsedSeconds),
        totalTimeSeconds,
        zone: "function",
        zoneLabel: ZONE_META.function.label,
        clearedEntityIds: [...state.clearedSet],
      });
    } catch (error) {
      notify(`เชื่อมต่อห้องไม่สำเร็จ: ${error.message}`, "error");
    }
  }, [maxScore, notify, refreshView, roomId, totalTimeSeconds]);

  const openQuestion = useCallback((entity) => {
    const state = gameRef.current;
    if (!state || !entity?.question || !state.started) return;
    state.modal = entity;
    state.result = null;
    state.walkTarget = null;
    state.keys.clear();
    audioRef.current?.openDialog();
    refreshView(state);
  }, [refreshView]);

  const findNearestInteractable = useCallback((maxDistance = 58) => {
    const state = gameRef.current;
    let best = null;
    let bestDistance = maxDistance;
    const campfireDistance = Math.hypot(state.player.x - 20.5 * TILE, state.player.y - 13.5 * TILE);
    if (campfireDistance < 72) {
      best = { campfire: true };
      bestDistance = campfireDistance;
    }
    for (const podium of TUTORIAL_PODIUMS) {
      const distance = Math.hypot(state.player.x - (podium.x + 0.5) * TILE, state.player.y - (podium.y + 0.5) * TILE);
      if (distance < bestDistance) {
        best = { tutorialPodium: true, ...podium };
        bestDistance = distance;
      }
    }
    for (const entity of state.entities) {
      if (entity.cleared) continue;
      const ex = (entity.x + 0.5) * TILE;
      const ey = (entity.kind === "bridge" ? 14.5 : entity.y + 0.5) * TILE;
      const distance = Math.hypot(state.player.x - ex, state.player.y - ey);
      if (distance < bestDistance) { best = entity; bestDistance = distance; }
    }
    return best;
  }, []);

  const tryInteract = useCallback((specificEntity = null) => {
    const state = gameRef.current;
    if (!state?.started || state.modal || state.grimoireOpen || state.qrOpen) return;
    if (specificEntity?.campfire || (!specificEntity && findNearestInteractable()?.campfire)) {
      saveCampfireCheckpoint(roomId).then(() => {
        notify(`🔥 พักที่กองไฟ · บันทึกความคืบหน้าแล้ว (เวลา ${formatElapsed(state.elapsedSeconds)} · คะแนน ${state.score}/80)`, "success");
      }).catch((error) => notify(`บันทึกกองไฟไม่สำเร็จ: ${error.message}`, "error"));
      return;
    }
    if (specificEntity?.tutorialPodium) {
      state.tutorialModal = specificEntity.zone;
      refreshView(state);
      return;
    }
    if (!specificEntity && findNearestInteractable()?.tutorialPodium) {
      const podium = findNearestInteractable();
      state.tutorialModal = podium.zone;
      refreshView(state);
      return;
    }
    const entity = specificEntity || findNearestInteractable();
    if (entity?.tutorialPodium) {
      state.tutorialModal = entity.zone;
      refreshView(state);
      return;
    }
    if (!entity || entity.cleared || !entity.question) return;
    if (entity.kind === "bridge" && entity.bridgeCol !== 11 && state.map[14][entity.bridgeCol + 1] !== T.BRIDGE) {
      notify("ซ่อมแผ่นสะพานก่อนหน้าให้เสร็จก่อนนะ!", "error");
      return;
    }
    openQuestion(entity);
  }, [findNearestInteractable, notify, openQuestion, refreshView, roomId]);

  const answerQuestion = useCallback(async (selectedChoice) => {
    const state = gameRef.current;
    const entity = state?.modal;
    if (!state || !entity || state.result) return;
    const question = entity.question;
    const correct = selectedChoice === question.answer;
    const points = GAME_CONFIG.pointsPerQuestion;
    state.result = { correct, answer: selectedChoice, points };
    if (correct) {
      audioRef.current?.correct();
      entity.cleared = true;
      state.clearedSet.add(entity.id);
      state.score += points;
      state.particles.push(...makeParticles((entity.x + 0.5) * TILE, (entity.y + 0.5) * TILE, "#34d399", 18));
      state.floatingTexts.push({ x: (entity.x + 0.5) * TILE, y: entity.y * TILE, text: `+${points} PTS!`, color: "#4ade80", life: 1.4 });
      if (entity.kind === "bridge") {
        state.map[14][entity.bridgeCol] = T.BRIDGE;
        state.map[15][entity.bridgeCol] = T.BRIDGE;
        state.particles.push(...makeParticles((entity.bridgeCol + 0.5) * TILE, 15 * TILE, "#fbbf24", 24));
        audioRef.current?.bridgeRepair();
      }
    } else {
      audioRef.current?.wrong();
      const grimoire = question.grimoire || {};
      const mistake = {
        mistake_id: grimoire.id || entity.id,
        zone: question.zone,
        topic: grimoire.title || question.monsterName,
        keyword: grimoire.keyword || "",
        rule: grimoire.formula || "",
        note: grimoire.note || "",
        monsterName: question.monsterName,
        question: question.question,
        correctAnswer: question.answer,
        userAnswer: selectedChoice,
      };
      try {
        await saveMistake(roomId, mistake);
      } catch (error) {
        notify(`บันทึกข้อผิดพลาดไม่สำเร็จ: ${error.message}`, "error");
      }
    }

    if (correct) audioRef.current?.tone(660, 0.06, "triangle", 0.04);
    try {
      await saveProgress(roomId, {
        score: state.score,
        maxScore,
        answeredCount: state.clearedSet.size,
        totalQuestions: state.entities.length,
        elapsedSeconds: Math.floor(state.elapsedSeconds),
        totalTimeSeconds,
        zone: getZoneAtTile(Math.floor(state.player.x / TILE), Math.floor(state.player.y / TILE)),
        zoneLabel: ZONE_META[getZoneAtTile(Math.floor(state.player.x / TILE), Math.floor(state.player.y / TILE))].label,
        clearedEntityIds: [...state.clearedSet],
      });
    } catch (error) {
      notify(`บันทึกความคืบหน้าไม่สำเร็จ: ${error.message}`, "error");
    }
    if (state.clearedSet.size === state.entities.length) finishGame(true);
    refreshView(state);
  }, [maxScore, notify, refreshView, roomId, totalTimeSeconds]);

  const finishGame = useCallback((victory) => {
    const state = gameRef.current;
    if (!state || state.finished) return;
    state.finished = true;
    state.endOpen = true;
    state.victory = victory;
    if (victory) audioRef.current?.victory();
    refreshView(state);
    saveProgress(roomId, {
      score: state.score,
      maxScore,
      answeredCount: state.clearedSet.size,
      totalQuestions: state.entities.length,
      elapsedSeconds: Math.floor(state.elapsedSeconds),
      totalTimeSeconds,
      finished: true,
      clearedEntityIds: [...state.clearedSet],
    }).catch((error) => notify(`บันทึกผลเกมไม่สำเร็จ: ${error.message}`, "error"));
  }, [maxScore, notify, refreshView, roomId, totalTimeSeconds]);

  const closeQuestion = useCallback(() => {
    const state = gameRef.current;
    if (!state) return;
    state.modal = null;
    state.result = null;
    refreshView(state);
  }, [refreshView]);

  const restartGame = useCallback(async () => {
    const state = gameRef.current;
    if (!state) return;
    try {
      await resetRoom(roomId);
      const nextState = makeGameState();
      nextState.started = true;
      nextState.connected = true;
      nextState.unsubscribe = state.unsubscribe;
      gameRef.current = nextState;
      refreshView(nextState);
      notify("เริ่มรอบใหม่แล้ว! ขอให้โชคดี 🎉", "success");
    } catch (error) {
      notify(`เริ่มรอบใหม่ไม่สำเร็จ: ${error.message}`, "error");
    }
  }, [notify, refreshView, roomId]);

  const warpToZone = useCallback((zoneId) => {
    const state = gameRef.current;
    if (!state?.started) return;
    const point = WARP_POINTS[zoneId];
    if (!point) return;
    state.player.x = (point.x + 0.5) * TILE;
    state.player.y = (point.y + 0.5) * TILE;
    state.walkTarget = null;
    state.particles.push(...makeParticles(state.player.x, state.player.y, "#60a5fa", 12));
    refreshView(state);
  }, [refreshView]);

  const handleTouch = useCallback((direction, pressed) => {
    const state = gameRef.current;
    if (!state) return;
    if (direction === "interact") { if (pressed) tryInteract(); return; }
    if (pressed) state.touchDirs.add(direction);
    else state.touchDirs.delete(direction);
  }, [tryInteract]);

  useEffect(() => {
    const state = makeGameState();
    gameRef.current = state;
    audioRef.current = new RetroAudio();
    refreshView(state);

    const canvas = canvasRef.current;
    const context = canvas.getContext("2d");
    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const targetTileSize = Math.max(40, Math.min(45, canvas.clientWidth / 24));
      const cameraScale = Math.max(1.25, Math.min(1.4, targetTileSize / TILE));
      const state = gameRef.current;
      if (state) {
        state.cameraScale = cameraScale;
        state.cameraX = null;
        state.cameraY = null;
      }
      canvas.width = Math.floor(canvas.clientWidth * dpr);
      canvas.height = Math.floor(canvas.clientHeight * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.imageSmoothingEnabled = false;
    };
    resize();
    window.addEventListener("resize", resize);
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(canvas.parentElement);

    const keyDown = (event) => {
      if (document.activeElement?.tagName === "INPUT") return;
      const current = gameRef.current;
      if (current.modal) {
        const keyMap = { Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, KeyA: 0, KeyB: 1, KeyC: 2, KeyD: 3 };
        if (event.code in keyMap && !current.result) {
          const choice = current.modal.question.choices[keyMap[event.code]];
          if (choice !== undefined) answerQuestion(choice);
          event.preventDefault();
        } else if (event.code === "Enter" && current.result) closeQuestion();
        else if (event.code === "Escape") closeQuestion();
        return;
      }
      if (event.code === "Escape") {
        current.grimoireOpen = false;
        current.qrOpen = false;
        refreshView(current);
      } else if (event.code === "KeyG" && current.started) {
        current.grimoireOpen = !current.grimoireOpen;
        refreshView(current);
      } else if ((event.code === "KeyE" || event.code === "Space") && current.started) {
        tryInteract();
        event.preventDefault();
      } else {
        current.keys.add(event.code);
      }
    };
    const keyUp = (event) => gameRef.current?.keys.delete(event.code);
    window.addEventListener("keydown", keyDown);
    window.addEventListener("keyup", keyUp);

    const onCanvasPointer = (event) => {
      const current = gameRef.current;
      if (!current.started || current.modal || current.grimoireOpen || current.qrOpen) return;
      const rect = canvas.getBoundingClientRect();
      const scale = current.cameraScale || 1.4;
      const targetCamera = getCamera(current.player, rect.width / scale, rect.height / scale, current, true);
      const camera = {
        camX: current.cameraX ?? targetCamera.camX,
        camY: current.cameraY ?? targetCamera.camY,
      };
      const wx = (event.clientX - rect.left) / scale + camera.camX;
      const wy = (event.clientY - rect.top) / scale + camera.camY;
      if (Math.hypot(wx - 20.5 * TILE, wy - 13.5 * TILE) < 34) {
        const distance = Math.hypot(current.player.x - 20.5 * TILE, current.player.y - 13.5 * TILE);
        if (distance < 68) tryInteract({ campfire: true });
        else current.walkTarget = { x: 20.5 * TILE, y: 15.2 * TILE, campfire: true };
        return;
      }
      const podium = TUTORIAL_PODIUMS.find((item) => Math.hypot(wx - (item.x + 0.5) * TILE, wy - (item.y + 0.5) * TILE) < 30);
      if (podium) {
        const distance = Math.hypot(current.player.x - (podium.x + 0.5) * TILE, current.player.y - (podium.y + 0.5) * TILE);
        if (distance < 68) tryInteract({ tutorialPodium: true, ...podium });
        else current.walkTarget = { x: (podium.x + 0.5) * TILE, y: (podium.y + 0.8) * TILE, tutorialPodium: { zone: podium.zone } };
        return;
      }
      const entity = current.entities.find((item) => !item.cleared && Math.hypot(wx - (item.x + 0.5) * TILE, wy - (item.y + 0.5) * TILE) < 28);
      if (entity) {
        const ey = (entity.kind === "bridge" ? 14.5 : entity.y + 0.5) * TILE;
        const distance = Math.hypot(current.player.x - (entity.x + 0.5) * TILE, current.player.y - ey);
        if (distance < 68) tryInteract(entity);
        else current.walkTarget = {
          x: (entity.x + (entity.kind === "bridge" ? 1.5 : 0.5)) * TILE,
          y: (entity.kind === "bridge" ? 14.8 : entity.y + 0.8) * TILE,
          entity,
        };
      } else {
        current.walkTarget = { x: wx, y: wy, entity: null };
      }
    };
    canvas.addEventListener("pointerdown", onCanvasPointer);

    let lastFrame = performance.now();
    const loop = (now) => {
      const current = gameRef.current;
      if (!current) return;
      const dt = Math.min(0.05, (now - lastFrame) / 1000);
      lastFrame = now;
      current.animTime += dt;
      if (current.started && !current.finished && !current.modal && !current.grimoireOpen && !current.qrOpen && !current.endOpen) {
        current.elapsedSeconds += dt;
        let mx = 0; let my = 0;
        if (current.keys.has("KeyW") || current.keys.has("ArrowUp") || current.touchDirs.has("up")) my--;
        if (current.keys.has("KeyS") || current.keys.has("ArrowDown") || current.touchDirs.has("down")) my++;
        if (current.keys.has("KeyA") || current.keys.has("ArrowLeft") || current.touchDirs.has("left")) mx--;
        if (current.keys.has("KeyD") || current.keys.has("ArrowRight") || current.touchDirs.has("right")) mx++;
        if (mx || my) current.walkTarget = null;
        else if (current.walkTarget) {
          const dx = current.walkTarget.x - current.player.x;
          const dy = current.walkTarget.y - current.player.y;
          const distance = Math.hypot(dx, dy);
          if (distance < 10) {
            if (current.walkTarget.campfire) tryInteract({ campfire: true });
            else if (current.walkTarget.tutorialPodium) tryInteract({ tutorialPodium: true, zone: current.walkTarget.tutorialPodium.zone });
            else if (current.walkTarget.entity && !current.walkTarget.entity.cleared) tryInteract(current.walkTarget.entity);
            current.walkTarget = null;
          } else { mx = dx / distance; my = dy / distance; }
        }
        if (mx || my) {
          const length = Math.hypot(mx, my) || 1;
          mx /= length; my /= length;
          current.player.dir = Math.abs(mx) > Math.abs(my) ? (mx > 0 ? "right" : "left") : (my > 0 ? "down" : "up");
          movePlayer(current, mx * current.player.speed * dt, my * current.player.speed * dt);
          current.player.moving = true;
          current.player.walkPhase += dt * 11;
          current.stepTimer -= dt;
          if (current.stepTimer <= 0) { audioRef.current?.step(); current.stepTimer = 0.28; }
        } else current.player.moving = false;

        if (now - current.lastProgressSync > 1000) {
          current.lastProgressSync = now;
          const currentZone = getZoneAtTile(Math.floor(current.player.x / TILE), Math.floor(current.player.y / TILE));
          saveProgress(roomId, {
            score: current.score, maxScore, answeredCount: current.clearedSet.size,
            totalQuestions: current.entities.length, elapsedSeconds: Math.floor(current.elapsedSeconds),
            totalTimeSeconds, zone: currentZone, zoneLabel: ZONE_META[currentZone].label,
            clearedEntityIds: [...current.clearedSet],
          }).catch((error) => notify(`ซิงก์ความคืบหน้าไม่สำเร็จ: ${error.message}`, "error"));
        }
      }
      updateEffects(current, dt);
      drawWorld(context, canvas, current);
      if (now - current.lastUiUpdate > 120) {
        current.lastUiUpdate = now;
        refreshView(current);
      }
      rafRef.current = requestAnimationFrame(loop);
    };
    rafRef.current = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(rafRef.current);
      window.removeEventListener("resize", resize);
      resizeObserver.disconnect();
      window.removeEventListener("keydown", keyDown);
      window.removeEventListener("keyup", keyUp);
      canvas.removeEventListener("pointerdown", onCanvasPointer);
      gameRef.current?.unsubscribe?.();
      audioRef.current?.ctx?.close();
    };
  }, [answerQuestion, closeQuestion, finishGame, maxScore, notify, refreshView, roomId, totalTimeSeconds, tryInteract]);

  const openGrimoire = () => {
    const state = gameRef.current;
    state.grimoireOpen = true;
    refreshView(state);
  };
  const closeGrimoire = () => {
    const state = gameRef.current;
    state.grimoireOpen = false;
    refreshView(state);
  };
  const openQR = () => {
    const state = gameRef.current;
    state.qrOpen = true;
    refreshView(state);
  };

  return (
    <main className="game-root relative h-[100dvh] w-full overflow-hidden bg-[#0d0a16] text-white">
      <div className={`absolute inset-y-0 left-0 ${dualScreen ? "right-[340px]" : "right-0"}`}>
        <canvas aria-label="แผนที่เกม LexiRealm" className="h-full w-full touch-none cursor-crosshair [image-rendering:pixelated]" ref={canvasRef} />
      </div>
      {dualScreen && (
        <aside className="absolute right-0 top-0 z-30 h-full w-[340px] border-l-4 border-amber-300/70 bg-[#090611] p-2 shadow-[-12px_0_30px_rgba(0,0,0,.45)]">
          <div className="mb-2 flex items-center justify-between text-xs font-bold text-amber-100">
            <span>จอมือถือจำลอง · ห้อง {roomId}</span>
            <button className="game-button !px-2 !py-1" onClick={() => setDualScreen(false)} type="button">ปิด</button>
          </div>
          <iframe
            className="h-[calc(100%-2rem)] w-full rounded border-2 border-amber-200/60 bg-white"
            src={`/grimoire?room=${encodeURIComponent(roomId)}`}
            title="หน้าจอมือถือ LexiRealm Grimoire"
          />
        </aside>
      )}
      <div className={`absolute bottom-3 z-10 hidden sm:block ${dualScreen ? "right-[352px]" : "right-3"}`}>
        <Minimap state={gameRef} />
      </div>
      {view.started && (
        <GameHUD
          connected={view.connected}
          counts={view.counts}
          elapsedSeconds={view.elapsedSeconds}
          maxScore={maxScore}
          mistakeCount={view.mistakeCount}
          onLogout={onLogout}
          onOpenGrimoire={openGrimoire}
          onOpenQR={openQR}
          dualScreen={dualScreen}
          onToggleDual={() => setDualScreen((open) => !open)}
          onReset={() => {
            if (window.confirm("ต้องการเริ่มรอบใหม่และล้างคะแนน/สมุดจดใช่ไหม?")) restartGame();
          }}
          onToggleSound={() => {
            const state = gameRef.current;
            state.soundEnabled = !state.soundEnabled;
            audioRef.current.enabled = state.soundEnabled;
            refreshView(state);
          }}
          onWarp={warpToZone}
          roomId={roomId}
          score={view.score}
          soundEnabled={view.soundEnabled}
          totalTimeSeconds={totalTimeSeconds}
          zone={{ ...ZONE_META[view.zone], id: view.zone }}
        />
      )}
      {view.started && !view.modal && !view.grimoireOpen && (
        <div className="pointer-events-none absolute bottom-1 left-1/2 z-10 hidden -translate-x-1/2 rounded-full border border-amber-100/25 bg-[#0f0a18]/65 px-3 py-0.5 text-center text-[10px] text-slate-100 sm:block">
          คลิกพื้นเพื่อเดิน · WASD / ลูกศร · E / Space เพื่อคุย · G เปิดสมุด
        </div>
      )}
      {view.started && !view.modal && !view.grimoireOpen && (
        <TouchDPad onAction={handleTouch} />
      )}
      {view.started && findEntityPrompt(game) && !view.modal && (
        <button className="absolute bottom-20 left-1/2 z-20 -translate-x-1/2 border-2 border-yellow-300 bg-[#180f26]/95 px-4 py-2 text-sm font-bold text-yellow-100 shadow-[0_4px_0_#09060e] sm:bottom-14" onClick={() => tryInteract()} type="button">
          {findEntityPrompt(game)}
        </button>
      )}
      {view.toast && (
        <div className={`absolute left-1/2 top-24 z-40 -translate-x-1/2 border-2 bg-[#140e20]/95 px-4 py-2 text-center text-sm shadow-lg ${view.toastType === "error" ? "border-red-400 text-red-100" : "border-amber-300 text-amber-100"}`}>
          {view.toast}
        </div>
      )}
      <StartGameModal open={!view.started} onStart={startGame} roomId={roomId} />
      <TutorialDialog
        completed={(view.tutorialsCompleted || []).includes(view.tutorialModal)}
        onClose={() => {
          const state = gameRef.current;
          state.tutorialModal = null;
          refreshView(state);
        }}
        onComplete={async () => {
          const state = gameRef.current;
          const zone = state.tutorialModal;
          await saveTutorialComplete(roomId, zone).catch((error) => notify(`บันทึกแท่นติวไม่สำเร็จ: ${error.message}`, "error"));
          state.tutorialModal = null;
          state.tutorialsCompleted = [...new Set([...(state.tutorialsCompleted || []), zone])];
          refreshView(state);
        }}
        open={Boolean(view.tutorialModal)}
        tutorial={tutorials[view.tutorialModal]}
      />
      <QuestionDialog
        answered={Boolean(view.result)}
        onAnswer={answerQuestion}
        onClose={closeQuestion}
        onContinue={closeQuestion}
        onRetry={() => openQuestion(view.modal)}
        question={view.modal?.question}
        result={view.result}
        roomId={roomId}
      />
      <GrimoirePanel mistakes={view.mistakes} onClose={closeGrimoire} open={view.grimoireOpen} roomId={roomId} />
      <QRDialog onClose={() => {
        const state = gameRef.current;
        state.qrOpen = false;
        refreshView(state);
      }} open={view.qrOpen} roomId={roomId} />
      <EndGameModal
        elapsedSeconds={view.elapsedSeconds}
        maxScore={maxScore}
        mistakeCount={view.mistakeCount}
        onContinue={() => {
          const state = gameRef.current;
          state.endOpen = false;
          refreshView(state);
        }}
        onOpenGrimoire={() => {
          const state = gameRef.current;
          state.endOpen = false;
          state.grimoireOpen = true;
          refreshView(state);
        }}
        onRestart={restartGame}
        open={view.endOpen}
        score={view.score}
        victory={view.victory}
      />
    </main>
  );
}

function makeParticles(x, y, color, count) {
  return Array.from({ length: count }, () => {
    const angle = Math.random() * Math.PI * 2;
    const speed = 25 + Math.random() * 85;
    const life = 0.45 + Math.random() * 0.45;
    return { x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 20, size: 3 + Math.random() * 4, color, life, maxLife: life };
  });
}

function isSolid(state, tx, ty) {
  if (tx < 0 || ty < 0 || tx >= MAP_W || ty >= MAP_H) return true;
  return (tx === 20 && ty === 13) || SOLID_TILES.has(state.map[ty][tx]);
}

const tileCache = new Map();

function drawCachedTile(context, map, tx, ty, sx, sy) {
  const tile = map[ty][tx];
  const key = `${tile}:${tx}:${ty}`;
  let cached = tileCache.get(key);
  if (!cached) {
    cached = document.createElement("canvas");
    cached.width = TILE;
    cached.height = TILE;
    drawTile(cached.getContext("2d"), map, tx, ty, 0, 0, 0);
    tileCache.set(key, cached);
  }
  context.drawImage(cached, Math.round(sx), Math.round(sy));
}

function movePlayer(state, dx, dy) {
  const { player } = state;
  const radius = player.radius;
  const canStand = (x, y) => [
    [x - radius, y - radius], [x + radius, y - radius],
    [x - radius, y + radius], [x + radius, y + radius],
  ].every(([px, py]) => !isSolid(state, Math.floor(px / TILE), Math.floor(py / TILE)));
  if (dx && canStand(player.x + dx, player.y)) player.x += dx;
  if (dy && canStand(player.x, player.y + dy)) player.y += dy;
}

function getCamera(player, width, height, state, instant = false) {
  const worldWidth = MAP_W * TILE;
  const worldHeight = MAP_H * TILE;
  let camX = player.x - width / 2;
  let camY = player.y - height / 2;
  camX = worldWidth <= width ? 0 : Math.max(0, Math.min(worldWidth - width, camX));
  camY = worldHeight <= height ? 0 : Math.max(0, Math.min(worldHeight - height, camY));
  if (state && !instant) {
    if (state.cameraX == null) { state.cameraX = camX; state.cameraY = camY; }
    else {
      state.cameraX += (camX - state.cameraX) * 0.12;
      state.cameraY += (camY - state.cameraY) * 0.12;
    }
    return { camX: state.cameraX, camY: state.cameraY };
  }
  return { camX, camY };
}

function updateEffects(state, dt) {
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const particle = state.particles[i];
    particle.life -= dt;
    particle.x += particle.vx * dt;
    particle.y += particle.vy * dt;
    particle.vy += 120 * dt;
    if (particle.life <= 0) state.particles.splice(i, 1);
  }
  for (let i = state.floatingTexts.length - 1; i >= 0; i--) {
    const text = state.floatingTexts[i];
    text.life -= dt;
    text.y -= 24 * dt;
    if (text.life <= 0) state.floatingTexts.splice(i, 1);
  }
}

function drawTile(context, map, tx, ty, sx, sy, animTime) {
  const tile = map[ty][tx];
  const hash = (tx * 37 + ty * 17) % 11;
  const fill = (color) => { context.fillStyle = color; context.fillRect(sx, sy, TILE, TILE); };
  switch (tile) {
    case T.GRASS:
      fill(hash % 2 === 0 ? "#3f7d44" : "#3a753f");
      context.fillStyle = hash % 2 ? "#65a85d" : "#55964f";
      for (let i = 0; i < 5; i++) {
        const gx = sx + ((tx * 11 + ty * 7 + i * 9) % 29);
        const gy = sy + ((tx * 5 + ty * 13 + i * 7) % 27);
        context.fillRect(gx, gy + 3, 2, 5); context.fillRect(gx - 2, gy + 5, 2, 3); context.fillRect(gx + 3, gy + 5, 2, 3);
      }
      if (hash === 3 || hash === 7) { context.fillStyle = hash === 3 ? "#fde68a" : "#f472b6"; context.fillRect(sx + 12, sy + 10, 3, 3); context.fillRect(sx + 14, sy + 8, 2, 2); }
      break;
    case T.FOREST:
      fill(hash % 2 === 0 ? "#245238" : "#204932");
      if (hash === 2 || hash === 8) { context.fillStyle = "#34d399"; context.fillRect(sx + 8, sy + 20, 3, 3); context.fillStyle = "#a7f3d0"; context.fillRect(sx + 9, sy + 19, 2, 2); }
      break;
    case T.PATH:
      fill(hash % 2 === 0 ? "#b68a56" : "#a87d4c");
      context.fillStyle = "#d2ad78"; context.fillRect(sx + 3, sy + 5, 8, 2); context.fillRect(sx + 20, sy + 23, 7, 2);
      context.fillStyle = "#806044"; context.fillRect(sx + 14, sy + 13, 3, 2); context.fillRect(sx + 26, sy + 8, 2, 2);
      context.fillStyle = "#91a66b"; context.fillRect(sx, sy + 29, 7, 3); context.fillRect(sx + 25, sy, 7, 3);
      break;
    case T.VILLAGE:
      fill(hash % 2 === 0 ? "#817867" : "#756f62");
      context.fillStyle = "#aaa18d"; context.fillRect(sx + 2, sy + 3, 13, 10); context.fillRect(sx + 17, sy + 18, 12, 10);
      context.fillStyle = "#615d55"; context.fillRect(sx + 3, sy + 13, 9, 2); context.fillRect(sx + 19, sy + 5, 10, 2);
      context.fillStyle = "rgba(74,222,128,.22)"; if ((tx + ty) % 4 === 0) context.fillRect(sx + 7, sy + 21, 5, 3);
      break;
    case T.WATER: {
      fill("#2563eb"); const wave = Math.sin(animTime * 3 + tx + ty) * 2; context.fillStyle = "#60a5fa"; context.fillRect(sx + 6 + wave, sy + 10, 10, 3); context.fillRect(sx + 16 - wave, sy + 22, 8, 3); break;
    }
    case T.TREE:
      fill(ty <= 10 ? "#1d442e" : "#326336"); context.fillStyle = "#49301f"; context.fillRect(sx + 13, sy + 21, 7, 11);
      context.fillStyle = "#123d29"; context.fillRect(sx + 3, sy + 8, 26, 18); context.fillRect(sx + 7, sy + 3, 19, 22);
      context.fillStyle = hash % 2 ? "#1f6a3b" : "#277849"; context.fillRect(sx + 5, sy + 5, 12, 10); context.fillRect(sx + 17, sy + 9, 11, 12);
      context.fillStyle = "#43a85f"; context.fillRect(sx + 10, sy + 3, 8, 7); context.fillRect(sx + 20, sy + 14, 5, 5);
      break;
    case T.LIB_FLOOR:
      fill((tx + ty) % 2 === 0 ? "#4a3025" : "#3d2822");
      context.fillStyle = "#6b4932"; context.fillRect(sx + 2, sy + 3, 28, 2); context.fillRect(sx + 2, sy + 27, 28, 2);
      context.fillStyle = "#2d1d18"; context.fillRect(sx + 15, sy, 2, 32);
      if ((tx + ty) % 5 === 0) { context.fillStyle = "#d4af37"; context.fillRect(sx + 5, sy + 13, 22, 3); }
      break;
    case T.CARPET:
      fill("#651929"); context.fillStyle = "#a52a32"; context.fillRect(sx + 3, sy + 3, 26, 26);
      context.fillStyle = "#d6ad55"; context.fillRect(sx + 1, sy + 1, 30, 2); context.fillRect(sx + 1, sy + 29, 30, 2); context.fillRect(sx + 1, sy + 1, 2, 30); context.fillRect(sx + 29, sy + 1, 2, 30);
      break;
    case T.BOOKSHELF: {
      fill("#3b2416"); context.fillStyle = "#633d24"; context.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4); const books = ["#dc2626", "#2563eb", "#16a34a", "#eab308", "#a855f7"];
      for (let row = 0; row < 2; row++) { context.fillStyle = "#26150b"; context.fillRect(sx + 4, sy + 5 + row * 12, 24, 9); for (let b = 0; b < 5; b++) { context.fillStyle = books[(b + tx + row) % books.length]; context.fillRect(sx + 5 + b * 4.5, sy + 6 + row * 12, 3.5, 8); } }
      break;
    }
    case T.WALL:
      fill("#334155"); context.fillStyle = "#475569"; context.fillRect(sx + 2, sy + 2, 13, 12); context.fillRect(sx + 17, sy + 2, 13, 12); context.fillRect(sx + 8, sy + 17, 16, 12);
      break;
    case T.CHASM:
      if (tx === 8 || tx === 11) {
        fill("#27303a");
        context.fillStyle = tx === 8 ? "#4b5563" : "#374151";
        context.beginPath();
        context.moveTo(sx + (tx === 8 ? 18 : 2), sy);
        context.lineTo(sx + (tx === 8 ? 32 : 14), sy + 8);
        context.lineTo(sx + (tx === 8 ? 24 : 8), sy + 18);
        context.lineTo(sx + (tx === 8 ? 32 : 2), sy + 32);
        context.lineTo(sx, sy + 32);
        context.closePath();
        context.fill();
        context.fillStyle = "#1f2937";
        context.fillRect(sx + (tx === 8 ? 27 : 0), sy + 4, 5, 24);
        context.fillStyle = "#166534";
        context.fillRect(sx + (tx === 8 ? 24 : 2), sy - 2, 8, 7);
      } else {
        fill("#07182d");
        const wave = Math.sin(animTime * 2.2 + tx * 1.7 + ty) * 3;
        context.fillStyle = "#123d70";
        context.fillRect(sx + 3 + wave, sy + 8, 18, 2);
        context.fillStyle = "#1e5aa0";
        context.fillRect(sx + 11 - wave, sy + 20, 14, 2);
        context.fillStyle = "rgba(96,165,250,.25)";
        context.fillRect(sx + 7 + wave, sy + 27, 9, 1);
      }
      break;
    case T.BRIDGE:
      fill("#78350f"); context.fillStyle = "#b45309"; context.fillRect(sx + 2, sy + 2, 12, TILE - 4); context.fillRect(sx + 17, sy + 2, 13, TILE - 4); context.fillStyle = "#fbbf24"; context.fillRect(sx + 4, sy + 5, 2, 2); context.fillRect(sx + 26, sy + 5, 2, 2); context.fillRect(sx + 4, sy + TILE - 7, 2, 2); context.fillRect(sx + 26, sy + TILE - 7, 2, 2);
      break;
    case T.TOWER_FLOOR: fill((tx + ty) % 2 === 0 ? "#57534e" : "#44403c"); break;
    case T.TOWER_WALL:
      fill("#312e81"); context.fillStyle = "#4338ca"; context.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 6); if (ty === 10) { context.fillStyle = "#f59e0b"; context.fillRect(sx, sy, TILE, 5); }
      break;
    default: fill("#111");
  }
}

function drawWorld(context, canvas, state) {
  const scale = state.cameraScale || 1.4;
  const width = canvas.clientWidth / scale;
  const height = canvas.clientHeight / scale;
  context.save();
  context.scale(scale, scale);
  const { player, map, entities } = state;
  const { camX, camY } = getCamera(player, width, height, state);
  context.fillStyle = "#0d0a16"; context.fillRect(0, 0, width, height);
  const startX = Math.max(0, Math.floor(camX / TILE));
  const endX = Math.min(MAP_W - 1, Math.ceil((camX + width) / TILE));
  const startY = Math.max(0, Math.floor(camY / TILE));
  const endY = Math.min(MAP_H - 1, Math.ceil((camY + height) / TILE));
  for (let y = startY; y <= endY; y++) {
    for (let x = startX; x <= endX; x++) {
      const sx = x * TILE - camX;
      const sy = y * TILE - camY;
      const tile = map[y][x];
      if (![T.WATER, T.CHASM, T.BRIDGE].includes(tile)) drawCachedTile(context, map, x, y, sx, sy);
      else drawTile(context, map, x, y, sx, sy, state.animTime);
    }
  }

  const cx = 20.5 * TILE - camX; const cy = 13.5 * TILE - camY;
  const flicker = 0.92 + Math.sin(state.animTime * 9) * 0.08;
  const glow = context.createRadialGradient(cx, cy, 4, cx, cy, 88 * flicker);
  glow.addColorStop(0, "rgba(251,191,36,.45)"); glow.addColorStop(.5, "rgba(249,115,22,.16)"); glow.addColorStop(1, "rgba(249,115,22,0)");
  context.fillStyle = glow; context.beginPath(); context.arc(cx, cy, 88 * flicker, 0, Math.PI * 2); context.fill();
  context.fillStyle = "#5c341d"; context.fillRect(cx - 12, cy + 2, 24, 6); context.fillRect(cx - 4, cy - 2, 8, 12);
  const flameHeight = 10 + Math.sin(state.animTime * 14) * 3;
  const flameHeight2 = 6 + Math.cos(state.animTime * 18) * 2;
  context.fillStyle = "#ef4444"; context.fillRect(cx - 8, cy - flameHeight + 4, 16, flameHeight);
  context.fillStyle = "#f97316"; context.fillRect(cx - 6, cy - flameHeight + 2, 12, flameHeight - 2);
  context.fillStyle = "#fde047"; context.fillRect(cx - 3, cy - flameHeight2, 6, flameHeight2 + 2);

  drawWritingTower(context, camX, camY, state.animTime);
  drawTutorialPodiums(context, camX, camY, state.animTime, state.tutorialsCompleted || []);
  drawZoneSign(context, 20.5, 11.2, "หมู่บ้านแคมป์ไฟ (Language Function)", "#f59e0b", camX, camY, 9);
  drawZoneSign(context, 20.5, 9.2, "▲ Grammar", "#10b981", camX, camY);
  drawZoneSign(context, 27.2, 12.2, "Reading ▶", "#a855f7", camX, camY);
  drawZoneSign(context, 12.8, 18.2, "◀ Writing", "#f43f5e", camX, camY);
  drawZoneSign(context, 4.5, 9.2, "Writing Tower", "#fbbf24", camX, camY);
  const activeZone = getZoneAtTile(Math.floor(state.player.x / TILE), Math.floor(state.player.y / TILE));
  if (activeZone !== "function") {
    context.fillStyle = "rgba(15,10,24,.92)";
    context.strokeStyle = "#f59e0b";
    context.lineWidth = 2;
    context.fillRect(width / 2 - 88, height - 42, 176, 28);
    context.strokeRect(width / 2 - 88, height - 42, 176, 28);
    context.fillStyle = "#fef3c7";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = 'bold 12px "Noto Sans Thai", sans-serif';
    context.fillText("▼ หมู่บ้าน (Function)", width / 2, height - 28);
  }

  if (state.walkTarget) {
    context.strokeStyle = "rgba(250,204,21,.7)"; context.lineWidth = 2; context.beginPath(); context.arc(state.walkTarget.x - camX, state.walkTarget.y - camY, 6 + Math.sin(state.animTime * 10) * 3, 0, Math.PI * 2); context.stroke();
  }
  drawAtmosphere(context, width, height, camX, camY, state.animTime);
  const drawList = [
    ...entities.map((entity) => ({ y: entity.y * TILE, draw: () => drawEntity(context, entity, camX, camY, state.animTime, state.player) })),
    { y: player.y - 10, draw: () => drawPlayer(context, player, camX, camY) },
  ].sort((a, b) => a.y - b.y);
  drawList.forEach((item) => item.draw());
  for (const particle of state.particles) { context.globalAlpha = Math.max(0, particle.life / particle.maxLife); context.fillStyle = particle.color; context.fillRect(particle.x - camX, particle.y - camY, particle.size, particle.size); }
  context.globalAlpha = 1; context.font = 'bold 13px "Noto Sans Thai", sans-serif'; context.textAlign = "center";
  for (const text of state.floatingTexts) { context.globalAlpha = Math.min(1, text.life); context.fillStyle = "#000"; context.fillText(text.text, text.x - camX + 1, text.y - camY + 1); context.fillStyle = text.color; context.fillText(text.text, text.x - camX, text.y - camY); }
  context.globalAlpha = 1;
  context.restore();
}

function drawAtmosphere(context, width, height, camX, camY, animTime) {
  context.save();
  for (let i = 0; i < 18; i++) {
    const x = ((i * 83 + animTime * (i % 2 ? 7 : 11)) % (width + 40)) - 20;
    const y = ((i * 47 + Math.sin(animTime + i) * 9) % height);
    context.fillStyle = i % 3 === 0 ? "rgba(250,204,21,.28)" : "rgba(196,181,253,.18)";
    context.fillRect(x, y, i % 4 === 0 ? 2 : 1, i % 4 === 0 ? 2 : 1);
  }
  const cx = 20.5 * TILE - camX;
  const cy = 13.5 * TILE - camY;
  for (let i = 0; i < 5; i++) {
    const sparkY = cy - 12 - ((animTime * (18 + i * 3) + i * 17) % 55);
    const sparkX = cx + Math.sin(animTime * 2 + i) * 10 + (i - 2) * 3;
    context.fillStyle = i % 2 ? "rgba(251,146,60,.8)" : "rgba(254,240,138,.75)";
    context.fillRect(sparkX, sparkY, 2, 2);
  }
  const vignette = context.createRadialGradient(width / 2, height / 2, Math.min(width, height) * .28, width / 2, height / 2, Math.max(width, height) * .68);
  vignette.addColorStop(0, "rgba(0,0,0,0)");
  vignette.addColorStop(1, "rgba(3,2,8,.42)");
  context.fillStyle = vignette;
  context.fillRect(0, 0, width, height);
  context.restore();
}

function drawTutorialPodiums(context, camX, camY, animTime, completedZones) {
  for (const podium of TUTORIAL_PODIUMS) {
    const cx = (podium.x + 0.5) * TILE - camX;
    const cy = (podium.y + 0.5) * TILE - camY;
    const pulse = 8 + Math.sin(animTime * 4 + podium.x) * 2;
    const glow = context.createRadialGradient(cx, cy, 2, cx, cy, 26);
    glow.addColorStop(0, "rgba(253,224,71,.55)");
    glow.addColorStop(1, "rgba(253,224,71,0)");
    context.fillStyle = glow;
    context.beginPath();
    context.arc(cx, cy, 26, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = "#5b3a20";
    context.fillRect(cx - 13, cy - 2, 26, 16);
    context.fillStyle = "#c08457";
    context.fillRect(cx - 16, cy - 7, 32, 7);
    context.fillStyle = "#facc15";
    context.beginPath();
    context.arc(cx, cy - 12 - pulse * 0.15, 7, 0, Math.PI * 2);
    context.fill();
    context.font = 'bold 15px "Noto Sans Thai", sans-serif';
    context.textAlign = "center";
    context.fillStyle = completedZones.includes(podium.zone) ? "#34d399" : "#fef08a";
    context.fillText(completedZones.includes(podium.zone) ? "✓" : "?", cx, cy - 25);
  }
}

function drawZoneSign(context, x, y, text, color, camX, camY, fontSize = 11) {
  const sx = x * TILE - camX; const sy = y * TILE - camY;
  context.font = `bold ${fontSize}px "Noto Sans Thai", sans-serif`; const width = context.measureText(text).width + 10;
  context.textAlign = "center"; context.textBaseline = "middle";
  context.fillStyle = "rgba(20,14,30,.85)";
  context.beginPath(); context.roundRect(sx - width / 2, sy - 9, width, 18, 4); context.fill();
  context.strokeStyle = color; context.lineWidth = 1;
  context.stroke();
  context.fillStyle = "#fff"; context.fillText(text, sx, sy);
}

function drawWritingTower(context, camX, camY, animTime) {
  const cx = 4.5 * TILE - camX;
  const top = 10.2 * TILE - camY;
  context.save();
  context.fillStyle = "rgba(0,0,0,.5)";
  context.beginPath(); context.ellipse(cx + 16, top + 118, 64, 14, 0, 0, Math.PI * 2); context.fill();
  const purpleGlow = context.createRadialGradient(cx + 16, top + 70, 8, cx + 16, top + 70, 100);
  purpleGlow.addColorStop(0, "rgba(168,85,247,.22)"); purpleGlow.addColorStop(1, "rgba(168,85,247,0)");
  context.fillStyle = purpleGlow; context.fillRect(cx - 84, top - 30, 200, 180);

  context.fillStyle = "#34313d"; context.fillRect(cx - 38, top + 34, 108, 82);
  context.fillStyle = "#514e5a";
  for (let y = 40; y < 112; y += 12) {
    for (let x = -34; x < 66; x += 17) context.fillRect(cx + x + ((y / 12) % 2) * 8, top + y, 14, 9);
  }
  context.fillStyle = "#25232d"; context.fillRect(cx - 44, top + 28, 120, 10); context.fillRect(cx - 34, top + 15, 100, 16);
  context.fillStyle = "#65556f";
  for (let x = -40; x < 74; x += 16) { context.fillRect(cx + x, top + 8, 11, 22); context.fillRect(cx + x + 3, top + 4, 5, 7); }
  context.fillStyle = "#17131f";
  context.beginPath(); context.moveTo(cx - 48, top + 18); context.lineTo(cx + 16, top - 34); context.lineTo(cx + 80, top + 18); context.closePath(); context.fill();

  const windowGlow = .72 + Math.sin(animTime * 5) * .12;
  context.fillStyle = `rgba(196,181,253,${windowGlow})`;
  context.fillRect(cx - 20, top + 48, 16, 22); context.fillRect(cx + 36, top + 48, 16, 22);
  context.fillStyle = "#312e81"; context.fillRect(cx - 12, top + 48, 2, 22); context.fillRect(cx - 20, top + 58, 16, 2);
  context.fillRect(cx + 44, top + 48, 2, 22); context.fillRect(cx + 36, top + 58, 16, 2);

  context.fillStyle = "#18141f";
  context.beginPath(); context.moveTo(cx - 18, top + 116); context.lineTo(cx - 18, top + 86); context.quadraticCurveTo(cx + 16, top + 58, cx + 50, top + 86); context.lineTo(cx + 50, top + 116); context.closePath(); context.fill();
  context.fillStyle = "#09070d"; context.beginPath(); context.moveTo(cx - 10, top + 116); context.lineTo(cx - 10, top + 89); context.quadraticCurveTo(cx + 16, top + 68, cx + 42, top + 89); context.lineTo(cx + 42, top + 116); context.closePath(); context.fill();
  context.fillStyle = "#f59e0b";
  context.fillRect(cx - 34, top + 84, 5, 18); context.fillRect(cx + 61, top + 84, 5, 18);
  context.fillStyle = "#fde68a"; context.fillRect(cx - 32, top + 82, 3, 5); context.fillRect(cx + 63, top + 82, 3, 5);
  context.fillStyle = "#7c3aed";
  const flagWave = Math.sin(animTime * 3) * 4;
  context.fillRect(cx + 16, top - 45, 3, 19); context.fillStyle = "#a855f7"; context.beginPath(); context.moveTo(cx + 19, top - 43); context.lineTo(cx + 34 + flagWave, top - 38); context.lineTo(cx + 19, top - 31); context.closePath(); context.fill();
  context.restore();
}

function drawEntity(context, entity, camX, camY, animTime, player) {
  const ex = (entity.x + 0.5) * TILE - camX; const ey = (entity.y + 0.5) * TILE - camY;
  const bob = entity.cleared ? 0 : Math.sin(animTime * 4 + entity.bobOffset) * 2.5;
  context.fillStyle = "rgba(0,0,0,.35)"; context.beginPath(); context.ellipse(ex, ey + 13, 12, 5, 0, 0, Math.PI * 2); context.fill();
  context.save(); if (entity.cleared) context.globalAlpha = .45; context.drawImage(PixelSprites.get(entity.question?.spriteType || "slime", 2), Math.round(ex - 16), Math.round(ey - 18 + bob)); context.restore();
  context.font = 'bold 11px "Noto Sans Thai", sans-serif'; context.textAlign = "center";
  if (entity.kind === "bridge") {
    const number = `#${12 - entity.bridgeCol}`;
    const labelY = 16.2 * TILE - camY;
    context.fillStyle = entity.cleared ? "#22c55e" : "#f8fafc";
    context.fillText(entity.cleared ? `${number} ✓` : number, ex, labelY);
    return;
  }
  const entityWorldX = (entity.x + 0.5) * TILE;
  const entityWorldY = (entity.kind === "bridge" ? 14.5 : entity.y + 0.5) * TILE;
  const proximity = Math.hypot(player.x - entityWorldX, player.y - entityWorldY) <= 160;
  if (entity.cleared) { context.fillStyle = "#34d399"; context.fillText("✓", ex, ey - 22); }
  const marker = entity.kind === "npc" ? "💬" : entity.kind === "boss" ? "👑" : "!";
  context.fillStyle = entity.kind === "npc" ? "#fde047" : "#f87171";
  context.fillText(marker, ex, ey - 24 + bob);
  if (proximity && entity.question?.monsterName) {
    const label = entity.question.monsterName;
    context.font = 'bold 10px "Noto Sans Thai", sans-serif';
    const width = context.measureText(label).width + 12;
    context.fillStyle = "rgba(8,7,14,.68)";
    context.beginPath(); context.roundRect(ex - width / 2, ey + 16, width, 17, 5); context.fill();
    context.fillStyle = "#f8fafc"; context.fillText(label, ex, ey + 28);
  }
}

function drawPlayer(context, player, camX, camY) {
  const px = player.x - camX; const py = player.y - camY; const bounce = player.moving ? Math.abs(Math.sin(player.walkPhase)) * 3.5 : 0;
  context.fillStyle = "rgba(0,0,0,.4)"; context.beginPath(); context.ellipse(px, py + 12, 11, 5, 0, 0, Math.PI * 2); context.fill();
  context.save();
  if (player.dir === "left") { context.translate(px, py); context.scale(-1, 1); context.drawImage(PixelSprites.get("hero", 2), -16, -20 - bounce); }
  else context.drawImage(PixelSprites.get("hero", 2), Math.round(px - 16), Math.round(py - 20 - bounce));
  context.restore();
}

function Minimap({ state }) {
  const ref = useRef(null);
  useEffect(() => {
    let frame = 0;
    const draw = () => {
      const canvas = ref.current;
      const game = state.current;
      const context = canvas?.getContext("2d");
      if (canvas && context && game) {
        const tileW = canvas.width / MAP_W; const tileH = canvas.height / MAP_H;
        const colors = {
          [T.CHASM]: "#090611", [T.GRASS]: "#3f7d44", [T.FOREST]: "#1f4a32",
          [T.PATH]: "#b68a56", [T.VILLAGE]: "#9c8a73", [T.WATER]: "#2563eb",
          [T.TREE]: "#14532d", [T.LIB_FLOOR]: "#463759", [T.CARPET]: "#991b1b",
          [T.BOOKSHELF]: "#633d24", [T.WALL]: "#334155", [T.BRIDGE]: "#d97706",
          [T.TOWER_FLOOR]: "#57534e", [T.TOWER_WALL]: "#4338ca",
        };
        for (let y = 0; y < MAP_H; y++) for (let x = 0; x < MAP_W; x++) { context.fillStyle = colors[game.map[y][x]] || "#000"; context.fillRect(x * tileW, y * tileH, Math.ceil(tileW), Math.ceil(tileH)); }
        for (const entity of game.entities) { context.fillStyle = entity.cleared ? "#34d399" : entity.kind === "npc" ? "#fde047" : "#f43f5e"; context.fillRect(entity.x * tileW, entity.y * tileH, Math.max(3, tileW), Math.max(3, tileH)); }
        context.fillStyle = "#fde68a";
        context.font = "10px serif";
        context.textAlign = "center";
        for (const podium of TUTORIAL_PODIUMS) context.fillText("★", (podium.x + .5) * tileW, (podium.y + .5) * tileH + 3);
        context.fillStyle = "#38bdf8"; context.beginPath(); context.arc((game.player.x / TILE) * tileW, (game.player.y / TILE) * tileH, 3.5, 0, Math.PI * 2); context.fill(); context.strokeStyle = "#fff"; context.stroke();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [state]);
  return (
    <div className="rounded-md border-2 border-yellow-500/80 bg-[#21182e]/90 p-1 shadow-[0_0_0_2px_rgba(120,53,15,.7),0_8px_20px_rgba(0,0,0,.45)]">
      <canvas className="block h-[90px] w-[120px] [image-rendering:pixelated]" height="90" ref={ref} width="120" />
      <p className="text-center text-[10px] text-slate-300">MINIMAP · ● คุณ</p>
    </div>
  );
}

function findEntityPrompt(state) {
  if (!state?.started || state.modal || state.grimoireOpen || state.qrOpen) return "";
  if (Math.hypot(state.player.x - 20.5 * TILE, state.player.y - 13.5 * TILE) < 72) {
    return "🔥 กด E / Space หรือคลิกเพื่อพักที่กองไฟ";
  }
  for (const podium of TUTORIAL_PODIUMS) {
    const distance = Math.hypot(state.player.x - (podium.x + 0.5) * TILE, state.player.y - (podium.y + 0.5) * TILE);
    if (distance < 58) return "📖 กด E / Space หรือคลิกเพื่อฝึกคิดที่แท่นคัมภีร์";
  }
  let nearest = null; let bestDistance = 58;
  for (const entity of state.entities) {
    if (entity.cleared) continue;
    const x = (entity.x + 0.5) * TILE; const y = (entity.kind === "bridge" ? 14.5 : entity.y + 0.5) * TILE;
    const distance = Math.hypot(state.player.x - x, state.player.y - y);
    if (distance < bestDistance) { nearest = entity; bestDistance = distance; }
  }
  if (!nearest) return "";
  return nearest.kind === "bridge" ? `🔧 กด E / Space เพื่อซ่อม ${nearest.question?.monsterName}` : `💬 กด E / Space เพื่อพบ ${nearest.question?.monsterName}`;
}
