import { getApp, getApps, initializeApp } from "firebase/app";
import {
  getAuth,
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInAnonymously,
  signInWithEmailAndPassword,
  signInWithPopup,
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

const FIREBASE_CONFIG_KEYS = [
  "NEXT_PUBLIC_FIREBASE_API_KEY",
  "NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN",
  "NEXT_PUBLIC_FIREBASE_DATABASE_URL",
  "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
  "NEXT_PUBLIC_FIREBASE_APP_ID",
];

export const MODE = FIREBASE_CONFIG_KEYS.every((key) => process.env[key])
  ? "firebase"
  : "local";
const USER_STORAGE_KEY = "lexirealm:current-user";
const LOCAL_ACCOUNTS_KEY = "lexirealm:accounts";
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

function normalizeUsername(rawUsername) {
  return String(rawUsername || "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, "-");
}

function usernameKey(rawUsername) {
  return encodeURIComponent(normalizeUsername(rawUsername)).replace(/\./g, "%2E");
}

async function hashPassword(password) {
  const bytes = new TextEncoder().encode(password);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

function storeUser(user) {
  window.localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
  return user;
}

export function authErrorMessage(error) {
  const code = error?.code || "";
  const messages = {
    "auth/email-already-in-use": "อีเมลนี้ได้สมัครสมาชิกแล้ว",
    "auth/invalid-credential": "อีเมลหรือรหัสผ่านไม่ถูกต้อง",
    "auth/user-not-found": "ไม่พบบัญชีผู้ใช้นี้",
    "auth/wrong-password": "รหัสผ่านไม่ถูกต้อง",
    "auth/weak-password": "รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร",
    "auth/invalid-email": "รูปแบบอีเมลไม่ถูกต้อง",
    "auth/popup-closed-by-user": "ยกเลิกการเข้าสู่ระบบด้วย Google",
  };
  return messages[code] || error?.message || "ไม่สามารถเข้าสู่ระบบได้";
}

export async function registerAccount(username, email, password, roomId = "EXAM-402") {
  const name = String(username || "").trim();
  const normalizedEmail = String(email || "").trim().toLowerCase();
  const normalizedRoomId = normalizeRoomId(roomId);
  if (!name) throw new Error("กรุณากรอกชื่อผู้ใช้");
  if (!normalizedEmail) throw new Error("กรุณากรอกอีเมล");
  if (String(password || "").length < 6) {
    throw new Error("รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร");
  }

  if (MODE === "firebase") {
    const auth = getAuth(getFirebaseApp());
    const credential = await createUserWithEmailAndPassword(
      auth,
      normalizedEmail,
      password,
    );
    await updateProfile(credential.user, { displayName: name });
    await set(ref(getDatabase(getFirebaseApp()), `usernames/${usernameKey(name)}`), {
      uid: credential.user.uid,
      email: normalizedEmail,
      name,
    });

    return storeUser({
      uid: credential.user.uid,
      name,
      email: normalizedEmail,
      roomId: normalizedRoomId,
      mode: "firebase",
    });
  }

  const accounts = JSON.parse(
    window.localStorage.getItem(LOCAL_ACCOUNTS_KEY) || "[]",
  );
  const duplicate = accounts.some(
    (account) =>
      account.email === normalizedEmail ||
      normalizeUsername(account.name) === normalizeUsername(name),
  );
  if (duplicate) throw new Error("ชื่อผู้ใช้หรืออีเมลนี้ได้สมัครสมาชิกแล้ว");

  const account = {
    uid: `local-${globalThis.crypto.randomUUID()}`,
    name,
    email: normalizedEmail,
    passwordHash: await hashPassword(password),
  };
  window.localStorage.setItem(
    LOCAL_ACCOUNTS_KEY,
    JSON.stringify([...accounts, account]),
  );
  return storeUser({
    uid: account.uid,
    name,
    email: normalizedEmail,
    roomId: normalizedRoomId,
    mode: "local",
  });
}

export async function loginWithPassword(identity, password, roomId = "EXAM-402") {
  const input = String(identity || "").trim();
  const normalizedRoomId = normalizeRoomId(roomId);
  if (!input) throw new Error("กรุณากรอกชื่อผู้ใช้หรืออีเมล");
  if (!password) throw new Error("กรุณากรอกรหัสผ่าน");

  if (MODE === "firebase") {
    let email = input.toLowerCase();
    if (!email.includes("@")) {
      const snapshot = await get(
        ref(
          getDatabase(getFirebaseApp()),
          `usernames/${usernameKey(input)}`,
        ),
      );
      if (!snapshot.exists()) throw new Error("ไม่พบบัญชีผู้ใช้นี้");
      email = snapshot.val().email;
    }

    const credential = await signInWithEmailAndPassword(
      getAuth(getFirebaseApp()),
      email,
      password,
    );
    const name = credential.user.displayName || input;
    return storeUser({
      uid: credential.user.uid,
      name,
      email: credential.user.email,
      roomId: normalizedRoomId,
      mode: "firebase",
    });
  }

  const accounts = JSON.parse(
    window.localStorage.getItem(LOCAL_ACCOUNTS_KEY) || "[]",
  );
  const passwordHash = await hashPassword(password);
  const account = accounts.find(
    (item) =>
      (item.email === input.toLowerCase() ||
        normalizeUsername(item.name) === normalizeUsername(input)) &&
      item.passwordHash === passwordHash,
  );
  if (!account) throw new Error("ชื่อผู้ใช้/อีเมลหรือรหัสผ่านไม่ถูกต้อง");

  return storeUser({
    uid: account.uid,
    name: account.name,
    email: account.email,
    roomId: normalizedRoomId,
    mode: "local",
  });
}

export async function loginWithGoogle(roomId = "EXAM-402") {
  if (MODE !== "firebase") {
    throw new Error("ต้องตั้งค่า Firebase ก่อนใช้งาน Google Login");
  }

  const credential = await signInWithPopup(
    getAuth(getFirebaseApp()),
    new GoogleAuthProvider(),
  );
  return storeUser({
    uid: credential.user.uid,
    name: credential.user.displayName || "ผู้เล่น",
    email: credential.user.email,
    roomId: normalizeRoomId(roomId),
    mode: "firebase",
  });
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
