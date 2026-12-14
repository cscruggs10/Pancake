"use client";

import { useEffect, useState } from "react";

export default function FamilyPage() {
  const [familyName, setFamilyName] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    fetch("/api/invites").then((response) => response.json()).then((data) => {
      setFamilyName(data.familyName || "");
      setCode(data.invites?.[0]?.code || "");
    }).catch(() => setError("Could not load invites."));
  }, []);

  async function create() {
    const response = await fetch("/api/invites", { method: "POST" });
    const data = await response.json();
    if (!response.ok) setError(data.error || "Could not make a code.");
    else setCode(data.code);
  }

  return (
    <main className="page">
      <h1>{familyName || "Family"}</h1>
      <p className="sub">Share a code so another parent joins this family. They only see these players, games, and clips.</p>
      {error ? <p className="error">{error}</p> : null}
      <section className="card">
        <h2>Invite code</h2>
        <p style={{ fontFamily: "var(--font-display), serif", fontSize: "2rem", letterSpacing: "0.12em" }}>{code || "—"}</p>
        <button className="btn btn-primary btn-block" type="button" onClick={create}>New 14-day code</button>
      </section>
    </main>
  );
}
