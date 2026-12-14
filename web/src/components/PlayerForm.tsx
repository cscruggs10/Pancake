"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { POSITIONS } from "@/lib/constants";
import type { PlayerDTO } from "@/lib/types";

export default function PlayerForm({ player }: { player?: PlayerDTO }) {
  const router = useRouter();
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPending(true);
    setError("");
    const form = new FormData(event.currentTarget);
    const response = await fetch(player ? `/api/players/${player.id}` : "/api/players", {
      method: player ? "PATCH" : "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(Object.fromEntries(form.entries())),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      setError(data.error || "Could not save.");
      return;
    }
    router.push(`/app/players/${data.player.id}`);
    router.refresh();
  }

  return (
    <form className="card" onSubmit={onSubmit}>
      {error ? <p className="error">{error}</p> : null}
      <label className="field"><span>Name</span><input name="name" required defaultValue={player?.name} /></label>
      <label className="field"><span>Jersey number</span><input name="jerseyNumber" inputMode="numeric" required defaultValue={player?.jerseyNumber ?? 9} /></label>
      <label className="field"><span>Usual uniform color</span><input name="uniformColor" required defaultValue={player?.uniformColor ?? "white"} /></label>
      <label className="field">
        <span>Position</span>
        <select name="position" defaultValue={player?.position || "Opposite"}>
          {POSITIONS.map((position) => <option key={position}>{position}</option>)}
        </select>
      </label>
      <label className="field"><span>Instagram</span><input name="instagramUrl" placeholder="https://" defaultValue={player?.instagramUrl || ""} /></label>
      <label className="field"><span>TikTok</span><input name="tiktokUrl" placeholder="https://" defaultValue={player?.tiktokUrl || ""} /></label>
      <label className="field"><span>Facebook</span><input name="facebookUrl" placeholder="https://" defaultValue={player?.facebookUrl || ""} /></label>
      <label className="field"><span>X</span><input name="xUrl" placeholder="https://" defaultValue={player?.xUrl || ""} /></label>
      <label className="field"><span>YouTube</span><input name="youtubeUrl" placeholder="https://" defaultValue={player?.youtubeUrl || ""} /></label>
      <button className="btn btn-primary btn-block" disabled={pending} type="submit">{pending ? "Saving…" : "Save player"}</button>
    </form>
  );
}
