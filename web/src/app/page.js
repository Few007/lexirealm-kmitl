"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import GameCanvas from "../components/GameCanvas";
import { getCurrentUser, logout } from "../lib/syncService";

export default function HomePage() {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [roomId, setRoomId] = useState("EXAM-402");

  useEffect(() => {
    const currentUser = getCurrentUser();
    if (!currentUser) {
      router.replace("/login");
      return;
    }

    setUser(currentUser);
    const requestedRoom = new URLSearchParams(window.location.search).get("room");
    setRoomId(requestedRoom || currentUser.roomId);
  }, [router]);

  async function handleLogout() {
    await logout();
    router.replace("/login");
  }

  if (!user) {
    return (
      <main className="grid min-h-screen place-items-center text-sm text-parchment/70">
        กำลังเปิดประตูมิติ...
      </main>
    );
  }

  return <GameCanvas onLogout={handleLogout} roomId={roomId} />;
}
