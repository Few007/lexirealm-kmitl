"use client";

import { useEffect, useMemo, useState } from "react";
import { toSVG } from "../lib/qr";
import { MODE } from "../lib/syncService";
import { PixelSprites } from "../lib/sprites";
import { LESSON_SUMMARIES } from "../data/tutorials";

const ZONES = [
  { id: "function", label: "🏕️ Func", color: "border-amber-400" },
  { id: "grammar", label: "🌲 Gram", color: "border-emerald-400" },
  { id: "reading", label: "📚 Read", color: "border-violet-400" },
  { id: "writing", label: "🌉 Writ", color: "border-rose-400" },
];

const TYPE_LABELS = {
  error_id: "ERROR ID",
  mcq: "MULTIPLE CHOICE",
  dialogue: "CONVERSATION",
  reading: "READING PASSAGE",
  bridge: "REPAIR BRIDGE",
};

function formatTime(seconds) {
  const wholeSeconds = Math.max(0, Math.floor(seconds || 0));
  return `${String(Math.floor(wholeSeconds / 60)).padStart(2, "0")}:${String(wholeSeconds % 60).padStart(2, "0")}`;
}

function PixelPanel({ children, className = "" }) {
  return (
    <section className={`cozy-glass rounded-lg border border-amber-200/35 p-4 ${className}`}>
      {children}
    </section>
  );
}

export function GameHUD({
  roomId,
  score,
  maxScore,
  elapsedSeconds,
  totalTimeSeconds,
  zone,
  counts,
  mistakeCount,
  connected,
  onOpenQR,
  onToggleDual,
  dualScreen,
  onOpenGrimoire,
  onReset,
  onLogout,
  soundEnabled,
  onToggleSound,
  onWarp,
}) {
  const percent = Math.min(100, (elapsedSeconds / totalTimeSeconds) * 100);
  const reachedTarget = elapsedSeconds >= totalTimeSeconds;

  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      <div className="absolute left-2 top-2 flex max-w-[min(94vw,390px)] flex-col gap-2 sm:left-3 sm:top-3">
        <PixelPanel className="pointer-events-auto p-2 sm:p-3">
          <div className="flex items-center justify-between gap-3">
            <span className="rounded border border-amber-400 bg-amber-400/15 px-2 py-1 text-xs font-bold text-amber-100">
              {zone.label}
            </span>
            <span className="font-pixel text-base text-yellow-300 sm:text-lg">
              {score}/{maxScore}
            </span>
          </div>
          <div className="mt-2 flex items-center gap-2 text-[11px]">
            <span className="font-pixel text-base text-slate-100">{formatTime(elapsedSeconds)}</span>
            <div className="h-3 flex-1 border-2 border-[#8a6d46] bg-[#140d1e]">
              <div
                className="h-full bg-gradient-to-r from-green-500 via-yellow-400 to-red-500 transition-[width]"
                style={{ width: `${percent}%` }}
              />
            </div>
            <span className="font-pixel text-sm">{formatTime(totalTimeSeconds)}</span>
          </div>
          {reachedTarget && (
            <div className="mt-2 rounded border border-emerald-300/70 bg-emerald-950/80 px-2 py-1 text-center text-xs font-bold text-emerald-100">
              ครบเป้า 5 นาที ✓
            </div>
          )}
          <div className="mt-2 flex flex-wrap gap-1">
            {ZONES.map((item) => (
              <button
                className={`rounded border px-1.5 py-0.5 text-[10px] ${item.color} ${counts[item.id] >= 5 ? "bg-emerald-900 text-emerald-100" : "bg-white/10 text-slate-100"}`}
                key={item.id}
                onClick={() => onWarp(item.id)}
                type="button"
              >
                {item.label} {counts[item.id]}/5
              </button>
            ))}
          </div>
        </PixelPanel>
      </div>

      <div className="absolute right-2 top-2 flex max-w-[min(94vw,620px)] flex-col items-end gap-1.5 sm:right-3 sm:top-3">
        <div className="pointer-events-auto grid grid-cols-3 gap-1.5 sm:grid-cols-6">
          <button className="game-button" onClick={onOpenGrimoire} type="button">
            📖 Grimoire{mistakeCount > 0 ? ` (${mistakeCount})` : ""}
          </button>
          <button className="game-button" onClick={onToggleSound} type="button">
            {soundEnabled ? "🔊" : "🔇"}
          </button>
          <button className="game-button" onClick={onReset} type="button">
            ↻ เริ่มใหม่
          </button>
          <button className="game-button" onClick={onOpenQR} type="button">
            📱 เชื่อมจอ
          </button>
          <button className={`game-button ${dualScreen ? "gold" : ""}`} onClick={onToggleDual} type="button">
            📱 จำลอง 2 จอ
          </button>
          <button className="game-button" onClick={onLogout} type="button">
            ออกจากเกม
          </button>
        </div>
        <div className="pixel-box pointer-events-auto flex items-center gap-2 px-2 py-1 font-pixel text-[10px] text-slate-100">
          <span className={`h-2 w-2 rounded-full ${connected ? "bg-emerald-400 shadow-[0_0_8px_#34d399]" : "bg-slate-400"}`} />
          {MODE.toUpperCase()} · {roomId}
        </div>
      </div>
    </div>
  );
}

export function QuestionDialog({ question, answered, result, roomId, onAnswer, onContinue, onRetry, onClose }) {
  const [hintOpen, setHintOpen] = useState(false);
  useEffect(() => {
    setHintOpen(false);
  }, [question?.grimoire?.id, question?.monsterName]);
  if (!question) return null;
  const grimoire = question.grimoire || {};
  const sprite = PixelSprites.toDataURL(question.spriteType || "slime", 3);
  const highlightErrorMarkers = (text) =>
    String(text || "")
      .split(/(\[[A-D]\])/g)
      .map((part, index) =>
        /^\[[A-D]\]$/.test(part) ? (
          <strong className="rounded bg-amber-300 px-1 text-amber-950" key={`${part}-${index}`}>
            {part.slice(1, 2)}
          </strong>
        ) : (
          part
        ),
      );

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center overflow-y-auto bg-[#090610]/80 p-3 backdrop-blur-sm sm:p-6">
      <PixelPanel className="my-auto w-full max-w-2xl p-4 sm:p-6">
        <div className="flex items-start gap-3">
          <img alt="" className="h-16 w-16 shrink-0 image-pixelated" src={sprite} />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap gap-2 text-[10px] font-bold">
              <span className="rounded bg-violet-900 px-2 py-1 text-violet-100">{question.zone.toUpperCase()}</span>
              <span className="rounded bg-amber-800 px-2 py-1 text-amber-100">{TYPE_LABELS[question.type] || question.type}</span>
            </div>
            <h2 className="mt-2 text-lg font-bold text-amber-100">{question.monsterName}</h2>
          </div>
          <button aria-label="ปิดหน้าต่างคำถาม" className="game-button" onClick={onClose} type="button">✕</button>
        </div>

        {question.passage && (
          <div className="mt-4 max-h-36 overflow-y-auto border border-violet-300/50 bg-violet-950/40 p-3 text-sm leading-6 text-violet-100">
            {question.passage}
          </div>
        )}
        <div className="mt-4 whitespace-pre-line text-base font-semibold leading-7 text-white">
          {highlightErrorMarkers(question.question)}
        </div>
        {!answered && (
          <div className="mt-3">
            <button
              className="game-button"
              onClick={() => setHintOpen((open) => !open)}
              type="button"
            >
              💡 คำใบ้
            </button>
            {hintOpen && (
              <div className="mt-2 border border-sky-300/60 bg-sky-950/60 px-3 py-2 text-sm text-sky-100">
                <strong>Keyword:</strong> {grimoire.keyword || "—"}
              </div>
            )}
          </div>
        )}

        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {question.choices.map((choice, index) => {
            const isCorrect = answered && choice === question.answer;
            const isWrong = result?.answer === choice && !result.correct;
            return (
              <button
                className={`flex items-start gap-3 border-2 px-3 py-3 text-left text-sm leading-6 transition disabled:cursor-default ${isCorrect ? "border-emerald-300 bg-emerald-900/80" : isWrong ? "border-red-300 bg-red-950/80" : "border-amber-200/50 bg-white/5 hover:bg-white/10"}`}
                disabled={answered}
                key={`${choice}-${index}`}
                onClick={() => onAnswer(choice)}
                type="button"
              >
                <span className="grid h-6 w-6 shrink-0 place-items-center border border-amber-200 font-pixel text-xs text-amber-100">
                  {String.fromCharCode(65 + index)}
                </span>
                <span>{choice}</span>
              </button>
            );
          })}
        </div>

        {answered && (
          <div className={`mt-4 border-2 p-3 text-sm leading-6 ${result?.correct ? "border-emerald-300 bg-emerald-950/60" : "border-red-300 bg-red-950/60"}`}>
            <p className="font-bold">{result?.correct ? `✅ ถูกต้อง! (+${result.points} คะแนน)` : "❌ ยังไม่ถูก บันทึกลง Mistake Grimoire แล้ว"}</p>
            <p className="mt-1"><strong>{grimoire.title || question.monsterName}:</strong> {grimoire.note}</p>
            {!result?.correct && (
              <>
                {grimoire.keyword && <p className="mt-1"><strong>Keyword:</strong> {grimoire.keyword}</p>}
                <p className="mt-1"><strong>สูตร:</strong> {grimoire.formula || "—"}</p>
                <p className="mt-1 text-xs text-slate-300">📱 บันทึกให้ห้อง {roomId} แล้ว</p>
              </>
            )}
          </div>
        )}

        {answered && (
          <div className="mt-4 flex flex-wrap justify-end gap-2">
            {!result?.correct && (
              <button className="game-button" onClick={onRetry} type="button">ลองตอบอีกครั้ง</button>
            )}
            <button className="game-button gold" onClick={onContinue} type="button">ดำเนินการต่อ</button>
          </div>
        )}
      </PixelPanel>
    </div>
  );
}

function LessonTable({ section }) {
  return (
    <div className="overflow-x-auto rounded border border-amber-200/30">
      <table className="w-full min-w-[640px] border-collapse text-left text-xs leading-5">
        <thead>
          <tr className="bg-amber-950/80 text-amber-100">
            {section.columns.map((column) => (
              <th className="border-b border-amber-200/30 px-3 py-2" key={column}>{column}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {section.rows.map((row, rowIndex) => (
            <tr className={rowIndex % 2 ? "bg-white/[0.03]" : "bg-white/[0.07]"} key={`${row[0]}-${rowIndex}`}>
              {row.map((cell, columnIndex) => (
                <td className="border-b border-white/10 px-3 py-2 align-top text-slate-100" key={`${columnIndex}-${cell}`}>
                  {columnIndex === 0 || (section.columns[columnIndex] || "").includes("โครงสร้าง") ? (
                    <span className={`rounded px-1.5 py-0.5 ${columnIndex === 0 ? "bg-violet-700/70 text-violet-100" : "bg-sky-700/70 text-sky-100"}`}>{cell}</span>
                  ) : cell}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function LessonCards({ section }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {section.cards.map((card) => (
        <article className="border border-amber-300/40 bg-[#1d1630]/80 p-3" key={card.title}>
          <h4 className="mb-1.5 inline-block rounded bg-amber-300 px-2 py-0.5 text-xs font-bold text-amber-950">{card.title}</h4>
          <p className="text-sm leading-6 text-slate-100">{card.body}</p>
        </article>
      ))}
    </div>
  );
}

export function TutorialDialog({ tutorial, open, completed, onComplete, onClose }) {
  const [step, setStep] = useState(0);
  const [viewTab, setViewTab] = useState("summary");
  const [summarySectionIndex, setSummarySectionIndex] = useState(0);
  useEffect(() => {
    setStep(0);
    setViewTab("summary");
    setSummarySectionIndex(0);
  }, [tutorial?.zone, open]);
  if (!open || !tutorial) return null;
  const summary = LESSON_SUMMARIES[tutorial.zone];
  const sections = summary?.sections || [];
  const activeSection = sections[summarySectionIndex] || sections[0];
  const highlightedPrompt = String(tutorial.prompt).split(tutorial.highlight).map((part, index, parts) => (
    <span key={`${part}-${index}`}>
      {part}
      {index < parts.length - 1 && (
        <mark className="bg-yellow-300 px-1 text-slate-950">{tutorial.highlight}</mark>
      )}
    </span>
  ));

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#090610]/85 p-3 backdrop-blur-sm">
      <PixelPanel className="w-full max-w-3xl overflow-hidden p-0">
        <div className="flex items-start justify-between gap-3 border-b border-amber-200/20 px-5 pt-4">
          <div>
            <p className="text-xs font-bold text-amber-300">ไม่นับคะแนน · ไม่บันทึกข้อผิด</p>
            <h2 className="mt-1 text-lg font-bold text-amber-100">{tutorial.title}</h2>
          </div>
          <button className="game-button" onClick={onClose} type="button">✕</button>
        </div>
        <div className="flex flex-wrap gap-2 border-b border-amber-200/20 bg-[#100b1d] px-5 py-3">
          <button
            className={`rounded-full border px-3 py-2 text-sm font-bold ${viewTab === "summary" ? "border-amber-300 bg-amber-300 text-amber-950" : "border-amber-200/40 bg-white/5 text-amber-100"}`}
            onClick={() => setViewTab("summary")}
            type="button"
          >
            📖 อ่านสรุปบทเรียน
          </button>
          <button
            className={`rounded-full border px-3 py-2 text-sm font-bold ${viewTab === "thinking" ? "border-sky-300 bg-sky-300 text-sky-950" : "border-sky-200/40 bg-white/5 text-sky-100"}`}
            onClick={() => setViewTab("thinking")}
            type="button"
          >
            💡 ลองดูวิธีคิด
          </button>
        </div>
        <div className="max-h-[70vh] overflow-y-auto p-5">
          {viewTab === "summary" ? (
            <>
              {sections.length > 1 && (
                <div className="mb-4 flex flex-wrap gap-2">
                  {sections.map((section, index) => (
                    <button
                      className={`rounded-full border px-3 py-1.5 text-xs font-bold ${summarySectionIndex === index ? "border-violet-300 bg-violet-300 text-violet-950" : "border-violet-300/50 bg-violet-950/50 text-violet-100"}`}
                      key={section.id}
                      onClick={() => setSummarySectionIndex(index)}
                      type="button"
                    >
                      {section.title}
                    </button>
                  ))}
                </div>
              )}
              {activeSection && (
                <section>
                  {sections.length <= 1 && <h3 className="mb-3 font-bold text-amber-100">{activeSection.title}</h3>}
                  {activeSection.type === "table" ? <LessonTable section={activeSection} /> : <LessonCards section={activeSection} />}
                </section>
              )}
              <div className="mt-5 flex justify-end">
                <button className="game-button gold" onClick={() => setViewTab("thinking")} type="button">
                  ลองดูวิธีคิดต่อ →
                </button>
              </div>
            </>
          ) : (
            <>
              <div className="rounded border border-violet-300/50 bg-violet-950/50 p-3 leading-7 text-white">
                {step >= 1 ? highlightedPrompt : tutorial.prompt}
              </div>
              <div className="mt-4 grid gap-2">
                {step >= 1 && (
                  <div className="border border-amber-300/60 bg-amber-950/50 p-3 text-sm text-amber-100">
                    <strong>🔍 จับจุดสังเกต:</strong> {tutorial.highlight} — {tutorial.highlightReason}
                  </div>
                )}
                {step >= 2 && (
                  <div className="border border-sky-300/60 bg-sky-950/50 p-3 text-sm text-sky-100">
                    <strong>💡 กฎ:</strong> {tutorial.rule}
                  </div>
                )}
                {step >= 3 && (
                  <div className="border border-emerald-300/60 bg-emerald-950/50 p-3 text-sm text-emerald-100">
                    <strong>✨ เฉลย:</strong> {tutorial.answer}<br />
                    <span>{tutorial.reason}</span>
                  </div>
                )}
              </div>
              <div className="mt-5 flex flex-wrap justify-end gap-2">
                {step < 3 && (
                  <button className="game-button gold" onClick={() => setStep((current) => current + 1)} type="button">
                    {step === 0 ? "1 · 🔍 จับจุดสังเกต" : step === 1 ? "2 · 💡 คิดตามกฎ" : "3 · ✨ เฉลย"}
                  </button>
                )}
                {step >= 3 && (
                  <button className="game-button gold" onClick={onComplete} type="button">
                    เข้าใจแล้ว ลุยเลย!
                  </button>
                )}
              </div>
              {completed && <p className="mt-3 text-xs text-emerald-300">✓ เรียนแท่นนี้จบแล้ว</p>}
            </>
          )}
        </div>
      </PixelPanel>
    </div>
  );
}

export function GrimoirePanel({ mistakes, open, onClose, roomId }) {
  const [activeTab, setActiveTab] = useState("all");
  const filtered = useMemo(
    () => activeTab === "all" ? mistakes : mistakes.filter((item) => item.zone === activeTab),
    [activeTab, mistakes],
  );
  if (!open) return null;

  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#090610]/80 p-3 backdrop-blur-sm sm:p-6">
      <section className="max-h-[90vh] w-full max-w-3xl overflow-hidden border-[5px] border-[#9b7242] bg-[#f4e4c1] text-[#2c1e16] shadow-[0_0_0_4px_#21182e,8px_12px_0_8px_#0008]">
        <header className="flex items-center justify-between border-b-2 border-[#9b7242] bg-[#e6cfa0] px-4 py-3">
          <div>
            <p className="font-pixel text-xs uppercase text-[#79552e]">Room {roomId}</p>
            <h2 className="mt-1 text-lg font-black">📖 Mistake Grimoire</h2>
          </div>
          <button className="border-2 border-[#2c1e16] px-3 py-1 font-bold" onClick={onClose} type="button">ปิด</button>
        </header>
        <div className="flex flex-wrap gap-1 border-b border-[#9b7242] px-3 py-2">
          {[{ id: "all", text: "All" }, ...ZONES.map(({ id, label }) => ({ id, text: label.split(" ").slice(1).join(" ") }))].map((tab) => (
            <button
              className={`border px-3 py-1 text-xs font-bold ${activeTab === tab.id ? "border-[#2c1e16] bg-[#2c1e16] text-[#f4e4c1]" : "border-[#9b7242] bg-white/40"}`}
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              type="button"
            >
              {tab.text}
            </button>
          ))}
          <a className="ml-auto border border-[#9b7242] bg-white/40 px-3 py-1 text-xs font-bold" href={`/grimoire?room=${encodeURIComponent(roomId)}`}>
            เปิดจอมือถือ ↗
          </a>
        </div>
        <div className="max-h-[65vh] space-y-3 overflow-y-auto p-4">
          {filtered.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#79552e]">
              <div className="mb-2 text-3xl">✨</div>
              ยังไม่มีข้อที่ตอบผิดในหมวดนี้
            </div>
          ) : filtered.map((mistake) => (
            <article className="border-l-4 border-[#b45309] bg-white/55 p-3 shadow-sm" key={mistake.mistake_id}>
              <div className="text-[11px] font-bold uppercase text-[#79552e]">
                {mistake.zone} · {mistake.monsterName}
                {mistake.count > 1 && <span className="ml-2 text-red-700">ผิดซ้ำ {mistake.count} ครั้ง</span>}
              </div>
              <h3 className="mt-1 font-black">{mistake.topic}</h3>
              {mistake.keyword && <p className="mt-1 text-xs"><strong>Keyword:</strong> {mistake.keyword}</p>}
              {mistake.rule && <p className="mt-2 border border-[#c69d63] bg-[#f7edda] px-2 py-1 text-sm font-bold">{mistake.rule}</p>}
              {mistake.note && <p className="mt-2 text-sm leading-6">{mistake.note}</p>}
              <p className="mt-2 text-xs">
                เฉลย: <strong>{mistake.correctAnswer || "—"}</strong>
                {mistake.userAnswer && <span className="ml-2 text-red-700">คุณเลือก: {mistake.userAnswer}</span>}
              </p>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}

export function QRDialog({ open, onClose, roomId }) {
  const [copied, setCopied] = useState(false);
  const [copyError, setCopyError] = useState("");
  if (!open) return null;
  const url = typeof window === "undefined"
    ? `/grimoire?room=${encodeURIComponent(roomId)}`
    : `${window.location.origin}/grimoire?room=${encodeURIComponent(roomId)}`;
  const svg = toSVG(url, 208);

  async function copyUrl() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setCopyError("");
    } catch (error) {
      setCopyError(`คัดลอกไม่ได้ กรุณาเลือก URL แล้วกด Ctrl+C (${error.message})`);
    }
  }

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#090610]/80 p-4 backdrop-blur-sm">
      <PixelPanel className="w-full max-w-md text-center">
        <div className="flex items-center justify-between">
          <p className="font-bold text-amber-100">📱 Companion Grimoire</p>
          <button className="game-button" onClick={onClose} type="button">ปิด</button>
        </div>
        <p className="mt-1 text-xs text-slate-300">ห้อง {roomId}</p>
        <div className="mx-auto mt-4 w-fit border-4 border-white bg-white p-2" dangerouslySetInnerHTML={{ __html: svg }} />
        <p className="mt-3 break-all rounded border border-white/20 bg-black/30 p-2 text-xs text-slate-200">{url}</p>
        {MODE === "local" && (
          <p className="mt-3 border border-amber-300/60 bg-amber-300/10 p-2 text-xs leading-5 text-amber-100">
            LOCAL MODE: ตอนนี้ซิงก์ข้ามแท็บในเบราว์เซอร์เดียวกันได้ก่อน ยังไม่รองรับการซิงก์ข้ามอุปกรณ์
          </p>
        )}
        <button className="game-button gold mt-4 w-full justify-center" onClick={copyUrl} type="button">
          {copied ? "คัดลอกแล้ว ✓" : "คัดลอกลิงก์"}
        </button>
        {copyError && <p className="mt-2 text-xs text-red-200" role="alert">{copyError}</p>}
      </PixelPanel>
    </div>
  );
}

export function EndGameModal({ open, victory, score, maxScore, elapsedSeconds, mistakeCount, onOpenGrimoire, onContinue, onRestart }) {
  if (!open) return null;
  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center bg-[#090610]/85 p-4 backdrop-blur-sm">
      <PixelPanel className="w-full max-w-lg text-center">
        <div className="text-5xl">{victory ? "🏆" : "⏰"}</div>
        <h2 className="mt-3 font-pixel text-lg text-amber-200">{victory ? "QUEST CLEARED!" : "TIME'S UP!"}</h2>
        <p className="mt-3 text-sm leading-6 text-slate-200">
          {victory ? "เคลียร์ครบทั้ง 4 โซน ซ่อมสะพานและพิชิตหอคอยสำเร็จแล้ว" : "หมดเวลาแล้ว ลองทบทวนสูตรในสมุดจดก่อนเริ่มรอบใหม่"}
        </p>
        <div className="mt-5 grid grid-cols-3 gap-2 text-xs">
          <div className="border border-amber-200/40 p-3"><strong className="block font-pixel text-amber-200">{score}/{maxScore}</strong>คะแนน</div>
          <div className="border border-amber-200/40 p-3"><strong className="block font-pixel text-amber-200">{formatTime(elapsedSeconds)}</strong>เวลา</div>
          <div className="border border-amber-200/40 p-3"><strong className="block font-pixel text-amber-200">{mistakeCount}</strong>ข้อผิด</div>
        </div>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button className="game-button" onClick={onOpenGrimoire} type="button">เปิดสมุดจด</button>
          <button className="game-button" onClick={onContinue} type="button">กลับไปดูแผนที่</button>
          <button className="game-button gold" onClick={onRestart} type="button">เริ่มรอบใหม่</button>
        </div>
      </PixelPanel>
    </div>
  );
}

export function TouchDPad({ onAction }) {
  const directions = [
    ["up", "↑", "col-start-2 row-start-1"],
    ["left", "←", "col-start-1 row-start-2"],
    ["down", "↓", "col-start-2 row-start-2"],
    ["right", "→", "col-start-3 row-start-2"],
  ];

  return (
    <div className="pointer-events-auto absolute bottom-4 left-4 z-20 grid grid-cols-3 grid-rows-2 gap-1 sm:hidden">
      {directions.map(([direction, label, position]) => (
        <button
          aria-label={`เดิน ${direction}`}
          className={`h-12 w-12 touch-none border-2 border-amber-200 bg-[#21182e]/90 text-xl font-black text-white active:bg-amber-700 ${position}`}
          key={direction}
          onPointerCancel={() => onAction(direction, false)}
          onPointerDown={(event) => {
            event.preventDefault();
            onAction(direction, true);
          }}
          onPointerLeave={() => onAction(direction, false)}
          onPointerUp={() => onAction(direction, false)}
          type="button"
        >
          {label}
        </button>
      ))}
      <button
        className="absolute left-[8.25rem] top-3 h-12 border-2 border-amber-200 bg-emerald-800/95 px-3 text-xs font-bold text-white"
        onClick={() => onAction("interact", true)}
        type="button"
      >
        คุย / ซ่อม
      </button>
    </div>
  );
}

export function StartGameModal({ open, roomId, onStart }) {
  if (!open) return null;
  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-[#090610]/85 p-4 backdrop-blur-sm">
      <PixelPanel className="w-full max-w-xl text-center">
        <img alt="" className="mx-auto mb-2 h-20 w-20 image-pixelated" src={PixelSprites.toDataURL("hero", 5)} />
        <p className="font-pixel text-xs text-amber-300">EXAM QUEST RPG</p>
        <h1 className="mt-2 font-pixel text-xl text-yellow-200 sm:text-2xl">เข้าสู่โลก LexiRealm</h1>
        <p className="mt-3 text-sm leading-6 text-slate-200">
          สำรวจ 4 โซน ตอบคำถามให้ถูก และซ่อมสะพานสู่หอคอย Writing · ห้อง {roomId}
        </p>
        <div className="mt-5 grid grid-cols-2 gap-2 text-left text-xs text-slate-200">
          <p className="border border-white/15 p-2">⌨️ WASD / ปุ่มลูกศร เพื่อเดิน</p>
          <p className="border border-white/15 p-2">🖱️ คลิกพื้นเพื่อเดิน</p>
          <p className="border border-white/15 p-2">E / Space เพื่อคุยหรือซ่อม</p>
          <p className="border border-white/15 p-2">📱 ใช้ Touch D-pad บนมือถือ</p>
        </div>
        <button className="game-button gold mt-6 px-8 py-3 text-base" onClick={onStart} type="button">
          เริ่มผจญภัย ▶
        </button>
      </PixelPanel>
    </div>
  );
}
