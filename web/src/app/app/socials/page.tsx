"use client";

import { useEffect, useState } from "react";

type Provider = { id: string; label: string; enabled: boolean; note: string; status: string; displayName: string | null };

export default function SocialsPage() {
  const [providers, setProviders] = useState<Provider[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get("error")) setMessage(params.get("error") || "");
    if (params.get("connected")) setMessage(`${params.get("connected")} connected.`);
    fetch("/api/social").then((response) => response.json()).then((data) => setProviders(data.providers || [])).catch(() => setMessage("Could not load socials."));
  }, []);

  async function connect(id: string) {
    const response = await fetch("/api/social", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ provider: id }),
    });
    const data = await response.json();
    if (data.mode === "redirect" && data.url) window.location.href = data.url;
    else setMessage(data.message || data.error || "Not available yet.");
  }

  return (
    <main className="page">
      <h1>Socials</h1>
      <p className="sub">Profile links live on each player. Connecting an account here is only for posting, and only after you tap Post on a clip. Pancake never asks for a social password.</p>
      {message ? <p className="banner">{message}</p> : null}
      {providers.map((provider) => (
        <section className="card" key={provider.id}>
          <h2>{provider.label}</h2>
          <p className="note">{provider.enabled ? "Auto-post is switched on for this server." : provider.note}</p>
          <p className="note">Status: {provider.status}{provider.displayName ? ` · ${provider.displayName}` : ""}</p>
          <button className="btn btn-primary" type="button" onClick={() => connect(provider.id)}>
            {provider.enabled ? `Connect ${provider.label}` : "See what's needed"}
          </button>
        </section>
      ))}
    </main>
  );
}
