"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  authErrorMessage,
  loginWithGoogle,
  loginWithPassword,
  loginMock,
  MODE,
} from "../../lib/syncService";

export default function LoginPage() {
  const router = useRouter();
  const [identity, setIdentity] = useState("");
  const [password, setPassword] = useState("");
  const [roomId, setRoomId] = useState("EXAM-402");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);

    try {
      if (MODE === "firebase") {
        await loginWithPassword(identity, password, roomId);
      } else {
        if (password) {
          await loginWithPassword(identity, password, roomId);
        } else {
          await loginMock(identity, roomId);
        }
      }
      router.replace("/");
    } catch (loginError) {
      setError(authErrorMessage(loginError));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleGoogleLogin() {
    setError("");
    setSubmitting(true);
    try {
      await loginWithGoogle(roomId);
      router.replace("/");
    } catch (loginError) {
      setError(authErrorMessage(loginError));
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
          เข้าสู่ระบบด้วยบัญชีสมาชิกหรือ Google เพื่อผจญภัย
        </p>

        <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
          <label className="block text-sm font-black" htmlFor="identity">
            ชื่อผู้ใช้หรืออีเมล
            <input
              autoComplete="username"
              className="pixel-input mt-2 w-full bg-white/75 px-4 py-3 text-night outline-none transition focus:border-night"
              id="identity"
              onChange={(event) => setIdentity(event.target.value)}
              placeholder="เช่น adventurer หรือ name@example.com"
              required
              value={identity}
            />
          </label>

          <label className="block text-sm font-black" htmlFor="password">
            รหัสผ่าน
            <input
              autoComplete="current-password"
              className="pixel-input mt-2 w-full bg-white/75 px-4 py-3 text-night outline-none transition focus:border-night"
              id="password"
              minLength={MODE === "firebase" ? 6 : undefined}
              onChange={(event) => setPassword(event.target.value)}
              placeholder={MODE === "local" ? "เว้นว่างได้สำหรับโหมดทดสอบ" : undefined}
              required={MODE === "firebase"}
              type="password"
              value={password}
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

        {MODE === "firebase" ? (
          <>
            <div className="my-5 flex items-center gap-3 text-xs font-bold text-night/50">
              <span className="h-px flex-1 bg-night/20" />
              หรือ
              <span className="h-px flex-1 bg-night/20" />
            </div>
            <button
              className="pixel-button w-full bg-white px-5 py-4 font-black text-night hover:bg-slate-100 disabled:cursor-wait disabled:opacity-70"
              disabled={submitting}
              onClick={handleGoogleLogin}
              type="button"
            >
              G  เข้าสู่ระบบด้วย Google
            </button>
          </>
        ) : null}

        <p className="mt-7 text-center text-sm font-bold text-night/70">
          ยังไม่มีบัญชี?{" "}
          <Link className="underline decoration-2 underline-offset-4" href="/register">
            สมัครสมาชิก
          </Link>
        </p>

        <p className="mt-6 text-center text-xs leading-5 text-night/55">
          {MODE === "local"
            ? "ยังไม่มีการเชื่อมต่อ Firebase · บัญชีนี้ใช้จำลองในเครื่อง"
            : "เข้าสู่ระบบด้วย Firebase Authentication"}
        </p>
      </section>
    </main>
  );
}
