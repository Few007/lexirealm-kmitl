"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import questions from "../data/questions.json";
import { EndGameModal, GameHUD, GrimoirePanel, QuestionDialog, QRDialog, StartGameModal, TouchDPad } from "./GameUI";
import { GAME_CONFIG } from "../lib/config";
import { RetroAudio } from "../lib/audio";
import { PixelSprites } from "../lib/sprites";
import { getState, resetRoom, saveMistake, saveProgress, subscribe } from "../lib/syncService";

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
  function: { x: 20, y: 15 },
  grammar: { x: 20, y: 9 },
  reading: { x: 29, y: 15 },
  writing: { x: 12, y: 15 },
};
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
  };
}

export default function GameCanvas({ roomId, onLogout }) {
  const canvasRef = useRef(null);
  const gameRef = useRef(null);
  const audioRef = useRef(null);
  const rafRef = useRef(0);
  const [view, setView] = useState({
    zone: "function", score: 0, elapsedSeconds: 0, mistakeCount: 0, connected: false,
    counts: { function: 0, grammar: 0, reading: 0, writing: 0 }, started: false, modal: null,
    result: null, grimoireOpen: false, qrOpen: false, endOpen: false, victory: false,
    toast: "", toastType: "", soundEnabled: true, mistakes: [],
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
    const entity = specificEntity || findNearestInteractable();
    if (!entity || entity.cleared || !entity.question) return;
    if (entity.kind === "bridge" && entity.bridgeCol !== 11 && state.map[14][entity.bridgeCol + 1] !== T.BRIDGE) {
      notify("ซ่อมแผ่นสะพานก่อนหน้าให้เสร็จก่อนนะ!", "error");
      return;
    }
    openQuestion(entity);
  }, [findNearestInteractable, notify, openQuestion]);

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
      canvas.width = Math.floor(canvas.clientWidth * dpr);
      canvas.height = Math.floor(canvas.clientHeight * dpr);
      context.setTransform(dpr, 0, 0, dpr, 0, 0);
      context.imageSmoothingEnabled = false;
    };
    resize();
    window.addEventListener("resize", resize);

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
      const camera = getCamera(current.player, rect.width, rect.height);
      const wx = event.clientX - rect.left + camera.camX;
      const wy = event.clientY - rect.top + camera.camY;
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
        if (current.elapsedSeconds >= totalTimeSeconds) {
          current.elapsedSeconds = totalTimeSeconds;
          finishGame(false);
        }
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
            if (current.walkTarget.entity && !current.walkTarget.entity.cleared) tryInteract(current.walkTarget.entity);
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
      <canvas aria-label="แผนที่เกม LexiRealm" className="absolute inset-0 h-full w-full touch-none cursor-crosshair [image-rendering:pixelated]" ref={canvasRef} />
      <div className="absolute bottom-3 right-3 z-10 hidden sm:block">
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
        <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 hidden -translate-x-1/2 rounded-full border border-amber-100/40 bg-[#0f0a18]/80 px-4 py-1 text-center text-xs text-slate-100 sm:block">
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

function getCamera(player, width, height) {
  const worldWidth = MAP_W * TILE;
  const worldHeight = MAP_H * TILE;
  let camX = player.x - width / 2;
  let camY = player.y - height / 2;
  camX = worldWidth <= width ? (worldWidth - width) / 2 : Math.max(0, Math.min(worldWidth - width, camX));
  camY = worldHeight <= height ? (worldHeight - height) / 2 : Math.max(0, Math.min(worldHeight - height, camY));
  return { camX: Math.round(camX), camY: Math.round(camY) };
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
      if (hash === 3) { context.fillStyle = "#53a352"; context.fillRect(sx + 6, sy + 10, 4, 4); context.fillRect(sx + 20, sy + 22, 4, 4); }
      else if (hash === 7) { context.fillStyle = "#fde047"; context.fillRect(sx + 14, sy + 12, 4, 4); context.fillStyle = "#f472b6"; context.fillRect(sx + 24, sy + 20, 3, 3); }
      break;
    case T.FOREST:
      fill(hash % 2 === 0 ? "#245238" : "#204932");
      if (hash === 2 || hash === 8) { context.fillStyle = "#34d399"; context.fillRect(sx + 8, sy + 20, 3, 3); context.fillStyle = "#a7f3d0"; context.fillRect(sx + 9, sy + 19, 2, 2); }
      break;
    case T.PATH:
      fill(hash % 2 === 0 ? "#b68a56" : "#a87d4c");
      context.fillStyle = "#926a3d"; if (hash % 3 === 0) context.fillRect(sx + 6, sy + 14, 4, 3);
      break;
    case T.VILLAGE:
      fill(hash % 2 === 0 ? "#9c8a73" : "#928068"); context.strokeStyle = "rgba(60,45,32,.35)"; context.strokeRect(sx + 1, sy + 1, TILE - 2, TILE - 2);
      break;
    case T.WATER: {
      fill("#2563eb"); const wave = Math.sin(animTime * 3 + tx + ty) * 2; context.fillStyle = "#60a5fa"; context.fillRect(sx + 6 + wave, sy + 10, 10, 3); context.fillRect(sx + 16 - wave, sy + 22, 8, 3); break;
    }
    case T.TREE:
      fill(ty <= 10 ? "#1d442e" : "#326336"); context.fillStyle = "#5c341d"; context.fillRect(sx + 12, sy + 20, 8, 12); context.fillStyle = "#14532d"; context.fillRect(sx + 4, sy + 6, 24, 18); context.fillStyle = "#166534"; context.fillRect(sx + 6, sy + 2, 20, 16); context.fillStyle = "#22c55e"; context.fillRect(sx + 10, sy + 4, 8, 6);
      break;
    case T.LIB_FLOOR: fill((tx + ty) % 2 === 0 ? "#463759" : "#3d304e"); break;
    case T.CARPET:
      fill("#7f1d1d"); context.fillStyle = "#b91c1c"; context.fillRect(sx + 2, sy + 2, TILE - 4, TILE - 4); context.fillStyle = "#facc15"; if (ty === 14) context.fillRect(sx, sy + 2, TILE, 2); if (ty === 15) context.fillRect(sx, sy + TILE - 4, TILE, 2);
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
      fill("#090611"); if (ty === 14 || ty === 15) { context.strokeStyle = "rgba(251,191,36,.35)"; context.lineWidth = 2; context.strokeRect(sx + 3, sy + 3, TILE - 6, TILE - 6); } if (hash === 1) { context.fillStyle = "rgba(139,92,246,.16)"; context.fillRect(sx + 10, sy + 12, 6, 3); }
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
  const width = canvas.clientWidth;
  const height = canvas.clientHeight;
  const { player, map, entities } = state;
  const { camX, camY } = getCamera(player, width, height);
  context.fillStyle = "#0d0a16"; context.fillRect(0, 0, width, height);
  const startX = Math.max(0, Math.floor(camX / TILE));
  const endX = Math.min(MAP_W - 1, Math.ceil((camX + width) / TILE));
  const startY = Math.max(0, Math.floor(camY / TILE));
  const endY = Math.min(MAP_H - 1, Math.ceil((camY + height) / TILE));
  for (let y = startY; y <= endY; y++) for (let x = startX; x <= endX; x++) drawTile(context, map, x, y, x * TILE - camX, y * TILE - camY, state.animTime);

  const cx = 20.5 * TILE - camX; const cy = 13.5 * TILE - camY;
  const flicker = 0.92 + Math.sin(state.animTime * 9) * 0.08;
  const glow = context.createRadialGradient(cx, cy, 4, cx, cy, 88 * flicker);
  glow.addColorStop(0, "rgba(251,191,36,.45)"); glow.addColorStop(.5, "rgba(249,115,22,.16)"); glow.addColorStop(1, "rgba(249,115,22,0)");
  context.fillStyle = glow; context.beginPath(); context.arc(cx, cy, 88 * flicker, 0, Math.PI * 2); context.fill();
  context.fillStyle = "#5c341d"; context.fillRect(cx - 12, cy + 2, 24, 6); context.fillRect(cx - 4, cy - 2, 8, 12);
  const flameHeight = 10 + Math.sin(state.animTime * 14) * 3; context.fillStyle = "#ef4444"; context.fillRect(cx - 8, cy - flameHeight + 4, 16, flameHeight); context.fillStyle = "#f97316"; context.fillRect(cx - 6, cy - flameHeight + 2, 12, flameHeight - 2); context.fillStyle = "#fde047"; context.fillRect(cx - 3, cy - 6, 6, 8);

  drawZoneSign(context, 20.5, 10.6, "▲ ป่าไวยากรณ์ (Grammar)", "#10b981", camX, camY);
  drawZoneSign(context, 27.2, 13, "หอสมุด (Reading) ▶", "#a855f7", camX, camY);
  drawZoneSign(context, 13.2, 12.8, "◀ สะพานขาด (Writing)", "#f43f5e", camX, camY);
  drawZoneSign(context, 4.5, 10.1, "Writing Tower", "#fbbf24", camX, camY);

  if (state.walkTarget) {
    context.strokeStyle = "rgba(250,204,21,.7)"; context.lineWidth = 2; context.beginPath(); context.arc(state.walkTarget.x - camX, state.walkTarget.y - camY, 6 + Math.sin(state.animTime * 10) * 3, 0, Math.PI * 2); context.stroke();
  }
  const drawList = [
    ...entities.map((entity) => ({ y: entity.y * TILE, draw: () => drawEntity(context, entity, camX, camY, state.animTime) })),
    { y: player.y - 10, draw: () => drawPlayer(context, player, camX, camY) },
  ].sort((a, b) => a.y - b.y);
  drawList.forEach((item) => item.draw());
  for (const particle of state.particles) { context.globalAlpha = Math.max(0, particle.life / particle.maxLife); context.fillStyle = particle.color; context.fillRect(particle.x - camX, particle.y - camY, particle.size, particle.size); }
  context.globalAlpha = 1; context.font = 'bold 13px "Noto Sans Thai", sans-serif'; context.textAlign = "center";
  for (const text of state.floatingTexts) { context.globalAlpha = Math.min(1, text.life); context.fillStyle = "#000"; context.fillText(text.text, text.x - camX + 1, text.y - camY + 1); context.fillStyle = text.color; context.fillText(text.text, text.x - camX, text.y - camY); }
  context.globalAlpha = 1;
}

function drawZoneSign(context, x, y, text, color, camX, camY) {
  const sx = x * TILE - camX; const sy = y * TILE - camY;
  context.font = 'bold 11px "Noto Sans Thai", sans-serif'; const width = context.measureText(text).width + 14;
  context.fillStyle = "rgba(20,14,30,.85)"; context.fillRect(sx - width / 2, sy - 10, width, 20); context.strokeStyle = color; context.lineWidth = 2; context.strokeRect(sx - width / 2, sy - 10, width, 20); context.fillStyle = "#fff"; context.textAlign = "center"; context.textBaseline = "middle"; context.fillText(text, sx, sy);
}

function drawEntity(context, entity, camX, camY, animTime) {
  const ex = (entity.x + 0.5) * TILE - camX; const ey = (entity.y + 0.5) * TILE - camY;
  const bob = entity.cleared ? 0 : Math.sin(animTime * 4 + entity.bobOffset) * 2.5;
  context.fillStyle = "rgba(0,0,0,.35)"; context.beginPath(); context.ellipse(ex, ey + 13, 12, 5, 0, 0, Math.PI * 2); context.fill();
  context.save(); if (entity.cleared) context.globalAlpha = .45; context.drawImage(PixelSprites.get(entity.question?.spriteType || "slime", 2), Math.round(ex - 16), Math.round(ey - 18 + bob)); context.restore();
  context.font = 'bold 11px "Noto Sans Thai", sans-serif'; context.textAlign = "center";
  if (entity.cleared) { context.fillStyle = "#34d399"; context.fillText("✓", ex, ey - 22); }
  else {
    const marker = entity.kind === "npc" ? "💬" : entity.kind === "bridge" ? "🔧" : entity.kind === "boss" ? "👑" : "!";
    context.fillStyle = entity.kind === "npc" ? "#fde047" : "#f87171"; context.fillText(marker, ex, ey - 24 + bob);
    const label = entity.kind === "bridge" ? `#${12 - entity.bridgeCol}` : entity.question?.monsterName || "";
    if (label) { const labelWidth = context.measureText(label).width + 8; context.fillStyle = "rgba(15,10,24,.78)"; context.fillRect(ex - labelWidth / 2, ey + 16, labelWidth, 15); context.fillStyle = "#f8fafc"; context.fillText(label, ex, ey + 24); }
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
        context.fillStyle = "#38bdf8"; context.beginPath(); context.arc((game.player.x / TILE) * tileW, (game.player.y / TILE) * tileH, 3.5, 0, Math.PI * 2); context.fill(); context.strokeStyle = "#fff"; context.stroke();
      }
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [state]);
  return (
    <div className="pixel-box border-2 border-amber-200 bg-[#21182e]/90 p-1.5">
      <canvas className="block h-[120px] w-[160px] [image-rendering:pixelated]" height="120" ref={ref} width="160" />
      <p className="text-center text-[10px] text-slate-300">MINIMAP · ● คุณ</p>
    </div>
  );
}

function findEntityPrompt(state) {
  if (!state?.started || state.modal || state.grimoireOpen || state.qrOpen) return "";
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
