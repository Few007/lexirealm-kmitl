import { getApp, getApps, initializeApp } from "firebase/app";
import {
  getAuth,
  signInAnonymously,
  signOut,
  updateProfile,
} from "firebase/auth";
import {
  get,
  getDatabase,
  onValue,
  ref,
  runTransaction,
  set,
  update,
} from "firebase/database";
import { GAME_CONFIG } from "./config";

export const MODE = "local";
const USER_STORAGE_KEY = "lexirealm:current-user";
const roomListeners = new Map();

export function normalizeRoomId(rawRoomId) {
  return (
    String(rawRoomId || "EXAM-402")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, "")
      .slice(0, 16) || "EXAM-402"
  );
}

function createInitialState(roomId) {
  return {
    roomId: normalizeRoomId(roomId),
    mistakes: [],
    tutorialsCompleted: [],
    campfireCheckpoints: [],
    progress: {
      score: 0,
      maxScore: GAME_CONFIG.maxScore,
      answeredCount: 0,
      totalQuestions: GAME_CONFIG.totalQuestions,
      elapsedSeconds: 0,
      totalTimeSeconds: GAME_CONFIG.totalTimeSeconds,
      zone: "function",
      zoneLabel: "หมู่บ้านแคมป์ไฟ",
    },
  };
}

function localRoomKey(roomId) {
  return `lexirealm:room:${normalizeRoomId(roomId)}`;
}

function getFirebaseApp() {
  const firebaseConfig = {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY,
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
    databaseURL: process.env.NEXT_PUBLIC_FIREBASE_DATABASE_URL,
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
  };
  const missingValues = Object.entries(firebaseConfig)
    .filter(([, value]) => !value)
    .map(([key]) => key);

  if (missingValues.length > 0) {
    throw new Error(
      `Missing Firebase configuration: ${missingValues.join(", ")}`,
    );
  }

  return getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
}

function getFirebaseRoomRef(roomId) {
  return ref(
    getDatabase(getFirebaseApp()),
    `rooms/${normalizeRoomId(roomId)}`,
  );
}

function normalizeFirebaseState(value, roomId) {
  const initialState = createInitialState(roomId);
  const mistakes = value?.mistakes
    ? Object.values(value.mistakes).sort(
        (a, b) => (b.timestamp || 0) - (a.timestamp || 0),
      )
    : [];

  return {
    ...initialState,
    ...value,
    roomId: normalizeRoomId(roomId),
    mistakes,
    progress: { ...initialState.progress, ...value?.progress },
  };
}

function readLocalState(roomId) {
  const rawState = window.localStorage.getItem(localRoomKey(roomId));
  if (!rawState) return createInitialState(roomId);

  const state = JSON.parse(rawState);
  const initialState = createInitialState(roomId);
  return {
    ...initialState,
    ...state,
    roomId: normalizeRoomId(roomId),
    mistakes: Array.isArray(state.mistakes) ? state.mistakes : [],
    progress: { ...initialState.progress, ...state.progress },
  };
}

function dispatchLocalUpdate(roomId, event, payload) {
  const roomKey = normalizeRoomId(roomId);
  const listeners = roomListeners.get(roomKey);
  if (!listeners) return;

  const state = readLocalState(roomKey);
  for (const listener of listeners.callbacks) {
    listener(state, { event, payload });
  }
}

function startLocalRoomListener(roomId) {
  const roomKey = normalizeRoomId(roomId);
  const listeners = {
    callbacks: new Set(),
    channel: null,
    storageHandler: null,
  };

  if (typeof BroadcastChannel !== "undefined") {
    listeners.channel = new BroadcastChannel(`lexirealm:room:${roomKey}`);
    listeners.channel.onmessage = ({ data }) => {
      if (data?.event) dispatchLocalUpdate(roomKey, data.event, data.payload);
    };
  }

  listeners.storageHandler = (event) => {
    if (event.key !== localRoomKey(roomKey) || !event.newValue) return;
    const stored = JSON.parse(event.newValue);
    dispatchLocalUpdate(roomKey, stored.lastEvent || "state", stored.payload);
  };

  window.addEventListener("storage", listeners.storageHandler);
  roomListeners.set(roomKey, listeners);
  return listeners;
}

function writeLocalState(roomId, state, event, payload) {
  const roomKey = normalizeRoomId(roomId);
  const lastEvent = { event, payload };
  window.localStorage.setItem(
    localRoomKey(roomKey),
    JSON.stringify({ ...state, lastEvent: event, payload }),
  );

  const listeners = roomListeners.get(roomKey);
  if (listeners?.channel) listeners.channel.postMessage(lastEvent);
  dispatchLocalUpdate(roomKey, event, payload);
}

function normalizeMistakeId(rawId) {
  return String(rawId || globalThis.crypto.randomUUID())
    .replaceAll(".", "_")
    .replaceAll("#", "_")
    .replaceAll("$", "_")
    .replaceAll("[", "_")
    .replaceAll("]", "_")
    .replaceAll("/", "_");
}

async function loginFirebase(identity, roomId) {
  const auth = getAuth(getFirebaseApp());
  const credential = await signInAnonymously(auth);
  if (identity) await updateProfile(credential.user, { displayName: identity });

  const user = {
    uid: credential.user.uid,
    name: identity || "ผู้เล่น",
    email: credential.user.email,
    roomId: normalizeRoomId(roomId),
  };
  window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  return user;
}

async function logoutFirebase() {
  await signOut(getAuth(getFirebaseApp()));
  window.localStorage.removeItem(USER_STORAGE_KEY);
}

export async function loginMock(identity, roomId = "EXAM-402") {
  const name = String(identity || "").trim();
  if (!name) throw new Error("กรุณากรอกชื่อหรืออีเมล");

  const normalizedRoomId = normalizeRoomId(roomId);
  if (MODE === "firebase") return loginFirebase(name, normalizedRoomId);

  const user = {
    uid: `local-${globalThis.crypto.randomUUID()}`,
    name,
    roomId: normalizedRoomId,
    mode: "local",
  };
  window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  return user;
}

export async function logout() {
  if (MODE === "firebase") {
    await logoutFirebase();
    return;
  }
  window.localStorage.removeItem(USER_STORAGE_KEY);
}

export function getCurrentUser() {
  if (MODE === "firebase") {
    const user = getAuth(getFirebaseApp()).currentUser;
    if (!user) return null;
    const storedUser = window.localStorage.getItem(USER_STORAGE_KEY);
    const userMetadata = storedUser ? JSON.parse(storedUser) : {};
    return {
      uid: user.uid,
      name: user.displayName || user.email || userMetadata.name || "ผู้เล่น",
      email: user.email,
      roomId: normalizeRoomId(userMetadata.roomId),
    };
  }

  const storedUser = window.localStorage.getItem(USER_STORAGE_KEY);
  return storedUser ? JSON.parse(storedUser) : null;
}

export async function getState(roomId = "EXAM-402") {
  const normalizedRoomId = normalizeRoomId(roomId);
  if (MODE === "firebase") {
    const snapshot = await get(getFirebaseRoomRef(normalizedRoomId));
    return normalizeFirebaseState(snapshot.val(), normalizedRoomId);
  }
  return readLocalState(normalizedRoomId);
}

export async function saveMistake(roomId, mistake) {
  const normalizedRoomId = normalizeRoomId(roomId);
  const timestamp = Date.now();
  const mistakeId = normalizeMistakeId(mistake.mistake_id || mistake.id);

  if (MODE === "firebase") {
    const mistakeRef = ref(
      getDatabase(getFirebaseApp()),
      `rooms/${normalizedRoomId}/mistakes/${mistakeId}`,
    );
    await runTransaction(mistakeRef, (current) => ({
      ...current,
      ...mistake,
      mistake_id: mistakeId,
      count: (current?.count || 0) + 1,
      timestamp,
    }));
    return true;
  }

  const state = readLocalState(normalizedRoomId);
  const existing = state.mistakes.find((item) => item.mistake_id === mistakeId);
  const savedMistake = existing
    ? { ...existing, ...mistake, count: (existing.count || 1) + 1, timestamp }
    : { ...mistake, mistake_id: mistakeId, count: 1, timestamp };

  state.mistakes = existing
    ? state.mistakes.map((item) =>
        item.mistake_id === mistakeId ? savedMistake : item,
      )
    : [savedMistake, ...state.mistakes];
  writeLocalState(normalizedRoomId, state, "mistake", {
    entry: savedMistake,
    mistakes: state.mistakes,
  });
  return true;
}

export async function saveProgress(roomId, progress) {
  const normalizedRoomId = normalizeRoomId(roomId);

  if (MODE === "firebase") {
    const state = await getState(normalizedRoomId);
    const updatedProgress = { ...state.progress, ...progress };
    await update(getFirebaseRoomRef(normalizedRoomId), {
      progress: updatedProgress,
    });
    return updatedProgress;
  }

  const state = readLocalState(normalizedRoomId);
  state.progress = { ...state.progress, ...progress };
  writeLocalState(normalizedRoomId, state, "progress", state.progress);
  return state.progress;
}

export async function saveTutorialComplete(roomId, zone) {
  const normalizedRoomId = normalizeRoomId(roomId);
  const normalizedZone = String(zone || "").trim();
  if (!normalizedZone) return [];

  if (MODE === "firebase") {
    const state = await getState(normalizedRoomId);
    const completed = [...new Set([...(state.tutorialsCompleted || []), normalizedZone])];
    await update(getFirebaseRoomRef(normalizedRoomId), { tutorialsCompleted: completed });
    return completed;
  }

  const state = readLocalState(normalizedRoomId);
  state.tutorialsCompleted = [...new Set([...(state.tutorialsCompleted || []), normalizedZone])];
  writeLocalState(normalizedRoomId, state, "tutorial", {
    zone: normalizedZone,
    tutorialsCompleted: state.tutorialsCompleted,
  });
  return state.tutorialsCompleted;
}

export async function saveCampfireCheckpoint(roomId) {
  const normalizedRoomId = normalizeRoomId(roomId);
  const checkpoint = { savedAt: Date.now() };

  if (MODE === "firebase") {
    const state = await getState(normalizedRoomId);
    const checkpoints = [...(state.campfireCheckpoints || []), checkpoint];
    await update(getFirebaseRoomRef(normalizedRoomId), { campfireCheckpoints: checkpoints });
    return checkpoints;
  }

  const state = readLocalState(normalizedRoomId);
  state.campfireCheckpoints = [...(state.campfireCheckpoints || []), checkpoint];
  writeLocalState(normalizedRoomId, state, "campfire", {
    checkpoint,
    campfireCheckpoints: state.campfireCheckpoints,
  });
  return state.campfireCheckpoints;
}

export async function resetRoom(roomId = "EXAM-402") {
  const normalizedRoomId = normalizeRoomId(roomId);
  const emptyState = createInitialState(normalizedRoomId);

  if (MODE === "firebase") {
    await set(getFirebaseRoomRef(normalizedRoomId), emptyState);
    return emptyState;
  }

  writeLocalState(normalizedRoomId, emptyState, "reset", emptyState);
  return emptyState;
}

export function subscribe(roomId, listener) {
  const normalizedRoomId = normalizeRoomId(roomId);

  if (MODE === "firebase") {
    return onValue(getFirebaseRoomRef(normalizedRoomId), (snapshot) => {
      listener(normalizeFirebaseState(snapshot.val(), normalizedRoomId), {
        event: "snapshot",
      });
    });
  }

  const listeners =
    roomListeners.get(normalizedRoomId) ||
    startLocalRoomListener(normalizedRoomId);
  listeners.callbacks.add(listener);
  listener(readLocalState(normalizedRoomId), { event: "snapshot" });

  return () => {
    listeners.callbacks.delete(listener);
    if (listeners.callbacks.size > 0) return;
    listeners.channel?.close();
    window.removeEventListener("storage", listeners.storageHandler);
    roomListeners.delete(normalizedRoomId);
  };
}
