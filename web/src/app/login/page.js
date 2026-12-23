"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { loginMock, MODE } from "../../lib/syncService";

export default function LoginPage() {
  const router = useRouter();
  const [identity, setIdentity] = useState("");
  const [roomId, setRoomId] = useState("EXAM-402");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      await loginMock(identity, roomId);
      router.replace("/");
    } catch (loginError) {
      setError(loginError.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-12">
      <div aria-hidden="true" className="star-field pointer-events-none absolute inset-0" />
      <section className="pixel-panel relative z-10 w-full max-w-lg bg-parchment px-7 py-9 text-night sm:px-11 sm:py-11">
        <div className="mb-7 flex items-center justify-between">
          <div className="border-2 border-night bg-pixelMint px-3 py-2 text-xs font-black uppercase tracking-wider">
            {MODE === "local" ? "LOCAL MODE" : "FIREBASE MODE"}
          </div>
          <span aria-hidden="true" className="text-3xl text-pixelGold drop-shadow-[2px_2px_0_#11132b]">
            ✦
          </span>
        </div>

        <p className="text-xs font-bold uppercase tracking-[0.22em] text-night/55">
          Welcome, adventurer
        </p>
        <h1 className="mt-2 text-3xl font-black sm:text-4xl">เข้าสู่ LexiRealm</h1>
        <p className="mt-3 text-sm leading-6 text-night/70">
          กรอกชื่อจำลองและรหัสห้องเพื่อเข้าสู่ห้องพักนักผจญภัย
        </p>

        <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
          <label className="block text-sm font-black" htmlFor="identity">
            ชื่อหรืออีเมล
            <input
              autoComplete="username"
              className="pixel-input mt-2 w-full bg-white/75 px-4 py-3 text-night outline-none transition focus:border-night"
              id="identity"
              onChange={(event) => setIdentity(event.target.value)}
              placeholder="เช่น นักผจญภัย"
              required
              value={identity}
            />
          </label>

          <label className="block text-sm font-black" htmlFor="roomId">
            รหัสห้อง
            <input
              className="pixel-input mt-2 w-full bg-white/75 px-4 py-3 uppercase tracking-widest text-night outline-none transition focus:border-night"
              id="roomId"
              maxLength={16}
              onChange={(event) => setRoomId(event.target.value)}
              required
              value={roomId}
            />
          </label>

          {error && (
            <p className="border-2 border-red-800 bg-red-100 px-3 py-2 text-sm font-bold text-red-900" role="alert">
              {error}
            </p>
          )}

          <button
            className="pixel-button w-full bg-pixelGold px-5 py-4 font-black text-night hover:bg-amber-300 disabled:cursor-wait disabled:opacity-70"
            disabled={submitting}
            type="submit"
          >
            {submitting ? "กำลังเปิดประตู..." : "เริ่มการผจญภัย  ▶"}
          </button>
        </form>

        <p className="mt-6 text-center text-xs leading-5 text-night/55">
          {MODE === "local"
            ? "ยังไม่มีการเชื่อมต่อ Firebase · บัญชีนี้ใช้จำลองในเครื่อง"
            : "เข้าสู่ระบบด้วย Firebase Authentication"}
        </p>
      </section>
    </main>
  );
}
