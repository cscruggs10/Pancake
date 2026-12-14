"use client";

import { useState } from "react";

export function NameForm() {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setPending(true);
    const response = await fetch("/api/account/name", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ name }),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      setError(data.error || "Could not save that name.");
      return;
    }
    window.location.href = "/app";
  }

  return (
    <form className="card" onSubmit={save}>
      {error ? <p className="error">{error}</p> : null}
      <label className="field">
        <span>First name</span>
        <input value={name} onChange={(event) => setName(event.target.value)} autoComplete="given-name" required autoFocus />
      </label>
      <button className="btn btn-primary btn-block" disabled={pending} type="submit">{pending ? "One moment…" : "Continue"}</button>
    </form>
  );
}
