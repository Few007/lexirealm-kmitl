"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { getState, MODE, normalizeRoomId, subscribe } from "../../lib/syncService";

const TABS = [
  { id: "all", label: "All" },
  { id: "function", label: "Function" },
  { id: "grammar", label: "Grammar" },
  { id: "reading", label: "Reading" },
  { id: "writing", label: "Writing" },
];

function formatTime(seconds) {
  const total = Math.max(0, Math.floor(seconds || 0));
  return `${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")}`;
}

export default function GrimoirePage() {
  const router = useRouter();
  const [roomId, setRoomId] = useState("EXAM-402");
  const [mistakes, setMistakes] = useState([]);
  const [progress, setProgress] = useState(null);
  const [activeTab, setActiveTab] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const requestedRoom = new URLSearchParams(window.location.search).get("room");
    const normalizedRoom = normalizeRoomId(requestedRoom || "EXAM-402");
    setRoomId(normalizedRoom);
    let active = true;

    getState(normalizedRoom)
      .then((state) => {
        if (!active) return;
        setMistakes(state.mistakes || []);
        setProgress(state.progress || null);
      })
      .catch((stateError) => {
        if (active) setError(`โหลดข้อมูลห้องไม่สำเร็จ: ${stateError.message}`);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    let unsubscribe = () => {};
    try {
      unsubscribe = subscribe(normalizedRoom, (state) => {
        if (!active) return;
        setMistakes(state.mistakes || []);
        setProgress(state.progress || null);
        setLoading(false);
      });
    } catch (subscriptionError) {
      setError(`เชื่อมต่อข้อมูลสดไม่สำเร็จ: ${subscriptionError.message}`);
      setLoading(false);
    }

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const filteredMistakes = useMemo(
    () => activeTab === "all" ? mistakes : mistakes.filter((item) => item.zone === activeTab),
    [activeTab, mistakes],
  );

  return (
    <main className="min-h-[100dvh] bg-[#2b211b] px-3 py-5 text-[#2c1e16] sm:px-6 sm:py-8">
      <div className="mx-auto max-w-3xl overflow-hidden border-[5px] border-[#9b7242] bg-[#f4e4c1] shadow-[0_0_0_4px_#1c1511,8px_12px_0_8px_#0008]">
        <header className="border-b-2 border-[#9b7242] bg-[#e6cfa0] px-4 py-4 sm:px-7">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="font-pixel text-[10px] uppercase tracking-wider text-[#79552e]">
                LexiRealm · Room {roomId}
              </p>
              <h1 className="mt-2 text-2xl font-black sm:text-3xl">📖 Mistake Grimoire</h1>
              <p className="mt-1 text-xs text-[#79552e]">สมุดรวมสูตรทบทวนของนักผจญภัย</p>
            </div>
            <button
              className="shrink-0 border-2 border-[#2c1e16] bg-[#f4e4c1] px-3 py-2 text-xs font-bold hover:bg-white"
              onClick={() => router.push("/")}
              type="button"
            >
              กลับหน้าเกม
            </button>
          </div>
          {progress && (
            <div className="mt-4 flex flex-wrap gap-x-5 gap-y-1 border-t border-[#9b7242]/50 pt-3 text-xs font-semibold text-[#79552e]">
              <span>คะแนน {progress.score}/{progress.maxScore}</span>
              <span>ตอบแล้ว {progress.answeredCount}/{progress.totalQuestions}</span>
              <span>เวลาเรียน {formatTime(progress.elapsedSeconds)}</span>
              <span className="ml-auto">● Live</span>
            </div>
          )}
        </header>

        <nav aria-label="กรองโซน" className="flex flex-wrap gap-1 border-b border-[#9b7242] bg-[#f0dfbb] px-3 py-2 sm:px-5">
          {TABS.map((tab) => (
            <button
              aria-pressed={activeTab === tab.id}
              className={`border px-3 py-2 text-xs font-bold transition ${activeTab === tab.id ? "border-[#2c1e16] bg-[#2c1e16] text-[#f4e4c1]" : "border-[#b69566] bg-white/40 hover:bg-white/80"}`}
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              type="button"
            >
              {tab.label}
              {tab.id === "all" ? ` (${mistakes.length})` : ` (${mistakes.filter((item) => item.zone === tab.id).length})`}
            </button>
          ))}
        </nav>

        {error && (
          <p className="m-4 border-2 border-red-800 bg-red-100 p-3 text-sm font-bold text-red-900" role="alert">
            {error}
          </p>
        )}

        <section aria-live="polite" className="min-h-[55vh] space-y-3 bg-[linear-gradient(#f4e4c1,#f1dfb8)] p-4 sm:p-6">
          {loading ? (
            <p className="py-12 text-center text-sm text-[#79552e]">กำลังเปิดหน้าสมุดเวทมนตร์...</p>
          ) : filteredMistakes.length === 0 ? (
            <div className="py-16 text-center text-sm text-[#79552e]">
              <div className="mb-3 text-4xl">✨</div>
              ยังไม่มีข้อที่ตอบผิดในหมวดนี้
            </div>
          ) : filteredMistakes.map((mistake) => (
            <article className="border-l-[5px] border-[#b45309] bg-white/60 p-4 shadow-[0_2px_5px_#3d29151c]" key={mistake.mistake_id}>
              <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold uppercase text-[#79552e]">
                <span>{mistake.zone} · {mistake.monsterName || "Quest"}</span>
                {mistake.count > 1 && <span className="text-red-700">ผิดซ้ำ {mistake.count} ครั้ง</span>}
              </div>
              <h2 className="mt-1 text-lg font-black">{mistake.topic || "ทบทวนคำตอบ"}</h2>
              {mistake.question && (
                <p className="mt-2 whitespace-pre-line border-l-2 border-[#c69d63] pl-3 text-sm leading-6 text-[#513a27]">
                  {mistake.question}
                </p>
              )}
              {mistake.keyword && <p className="mt-3 text-sm"><strong>Keyword:</strong> {mistake.keyword}</p>}
              {mistake.rule && (
                <p className="mt-2 border border-[#c69d63] bg-[#f7edda] px-3 py-2 text-sm font-bold">
                  {mistake.rule}
                </p>
              )}
              {mistake.note && <p className="mt-2 text-sm leading-6">{mistake.note}</p>}
              <p className="mt-3 border-t border-[#9b7242]/30 pt-2 text-xs">
                เฉลย: <strong>{mistake.correctAnswer || "—"}</strong>
                {mistake.userAnswer && <span className="ml-3 text-red-700">คุณเลือก: {mistake.userAnswer}</span>}
              </p>
            </article>
          ))}
        </section>
        <footer className="border-t border-[#9b7242] bg-[#e6cfa0] px-4 py-3 text-center text-[11px] text-[#79552e]">
          {MODE === "local"
            ? "LOCAL MODE · เปิดหน้านี้ในแท็บเดียวกับเกมเพื่อรับข้อมูลอัปเดตแบบเรียลไทม์"
            : "FIREBASE MODE · ข้อมูลอัปเดตจาก Firebase Realtime Database"}
        </footer>
      </div>
    </main>
  );
}
