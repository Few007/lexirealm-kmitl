"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  authErrorMessage,
  registerAccount,
  MODE,
} from "../../lib/syncService";

export default function RegisterPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [roomId, setRoomId] = useState("EXAM-402");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleRegister(event) {
    event.preventDefault();
    setError("");

    if (password !== confirmPassword) {
      setError("รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน");
      return;
    }

    setSubmitting(true);
    try {
      await registerAccount(username, email, password, roomId);
      router.replace("/");
    } catch (registerError) {
      setError(authErrorMessage(registerError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden px-5 py-12">
      <div aria-hidden="true" className="star-field pointer-events-none absolute inset-0" />
      <section className="pixel-panel relative z-10 w-full max-w-lg bg-parchment px-7 py-9 text-night sm:px-11 sm:py-11">
        <div className="mb-7 border-2 border-night bg-pixelMint px-3 py-2 text-xs font-black uppercase tracking-wider">
          {MODE === "local" ? "LOCAL MODE" : "FIREBASE MODE"}
        </div>

        <p className="text-xs font-bold uppercase tracking-[0.22em] text-night/55">
          Join the guild
        </p>
        <h1 className="mt-2 text-3xl font-black sm:text-4xl">สมัครสมาชิก</h1>
        <p className="mt-3 text-sm leading-6 text-night/70">
          สร้างบัญชีสำหรับเข้าใช้งาน LexiRealm
        </p>

        <form className="mt-8 space-y-5" onSubmit={handleRegister}>
          <label className="block text-sm font-black" htmlFor="username">
            ชื่อผู้ใช้
            <input
              autoComplete="username"
              className="pixel-input mt-2 w-full bg-white/75 px-4 py-3 text-night outline-none transition focus:border-night"
              id="username"
              onChange={(event) => setUsername(event.target.value)}
              placeholder="เช่น adventurer"
              required
              value={username}
            />
          </label>

          <label className="block text-sm font-black" htmlFor="email">
            อีเมล
            <input
              autoComplete="email"
              className="pixel-input mt-2 w-full bg-white/75 px-4 py-3 text-night outline-none transition focus:border-night"
              id="email"
              onChange={(event) => setEmail(event.target.value)}
              placeholder="name@example.com"
              required
              type="email"
              value={email}
            />
          </label>

          <label className="block text-sm font-black" htmlFor="password">
            รหัสผ่าน
            <input
              autoComplete="new-password"
              className="pixel-input mt-2 w-full bg-white/75 px-4 py-3 text-night outline-none transition focus:border-night"
              id="password"
              minLength={6}
              onChange={(event) => setPassword(event.target.value)}
              required
              type="password"
              value={password}
            />
          </label>

          <label className="block text-sm font-black" htmlFor="confirmPassword">
            ยืนยันรหัสผ่าน
            <input
              autoComplete="new-password"
              className="pixel-input mt-2 w-full bg-white/75 px-4 py-3 text-night outline-none transition focus:border-night"
              id="confirmPassword"
              minLength={6}
              onChange={(event) => setConfirmPassword(event.target.value)}
              required
              type="password"
              value={confirmPassword}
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
            {submitting ? "กำลังสร้างบัญชี..." : "สมัครสมาชิก  ▶"}
          </button>
        </form>

        <p className="mt-7 text-center text-sm font-bold text-night/70">
          มีบัญชีแล้ว?{" "}
          <Link className="underline decoration-2 underline-offset-4" href="/login">
            เข้าสู่ระบบ
          </Link>
        </p>
      </section>
    </main>
  );
}
