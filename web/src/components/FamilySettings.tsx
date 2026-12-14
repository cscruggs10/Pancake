"use client";

import { useState } from "react";

export function FamilySettings({ familyName }: { familyName: string }) {
  const [name, setName] = useState(familyName);
  const [saved, setSaved] = useState(familyName);
  const [link, setLink] = useState("");
  const [note, setNote] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function rename(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNote("");
    const response = await fetch("/api/family", {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      setError(data.error || "Could not rename the family.");
      return;
    }
    setSaved(data.name);
    setName(data.name);
    setNote("Family name saved.");
  }

  async function invite() {
    setError("");
    setNote("");
    setPending(true);
    const response = await fetch("/api/invites", { method: "POST" });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      setError(data.error || "Could not make an invite link.");
      return;
    }
    const url = new URL(`/join/${data.code}`, window.location.origin).toString();
    setLink(url);
    const payload = { title: "Join our family on Pancake", text: `Join the ${saved} family on Pancake.`, url };
    if (typeof navigator.share === "function") {
      try {
        await navigator.share(payload);
        return;
      } catch (err) {
        if ((err as { name?: string }).name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setNote("Link copied. Send it to them.");
    } catch {
      setNote("Send this link to them.");
    }
  }

  return (
    <section className="card" style={{ marginTop: 12 }}>
      <h2>Family</h2>
      {error ? <p className="error">{error}</p> : null}
      <form onSubmit={rename}>
        <label className="field">
          <span>Family name</span>
          <input value={name} onChange={(event) => setName(event.target.value)} required />
        </label>
        <button className="btn btn-ghost btn-block" type="submit">Save name</button>
      </form>
      <button className="btn btn-primary btn-block" style={{ marginTop: 8 }} type="button" disabled={pending} onClick={invite}>
        {pending ? "One moment…" : "Invite family"}
      </button>
      {link ? <p className="note" style={{ wordBreak: "break-all" }}>{link}</p> : null}
      {note ? <p className="note">{note}</p> : null}
    </section>
  );
}
