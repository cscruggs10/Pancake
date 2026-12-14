"use client";

import { useState } from "react";
import { TAGLINE } from "@/lib/tagline";
import { PancakeBot } from "./PancakeBot";

export default function AuthForm({
  mode,
  nextPath = "/app",
  inviteCode = "",
  joinTitle = "Join this family",
}: {
  mode: "login" | "signup" | "join";
  nextPath?: string;
  inviteCode?: string;
  joinTitle?: string;
}) {
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [note, setNote] = useState("");
  const [pending, setPending] = useState(false);

  async function sendCode(event?: React.FormEvent) {
    event?.preventDefault();
    setError("");
    setPending(true);
    const response = await fetch("/api/auth/code", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email,
        purpose: mode === "login" ? "login" : mode,
        inviteCode: mode === "join" ? inviteCode : "",
      }),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      setError(data.error || "Something went wrong.");
      return;
    }
    setNote(data.message || "Check your email for a 6-digit code.");
    setStep("code");
  }

  async function verify(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setPending(true);
    const response = await fetch("/api/auth/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, code }),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      setError(data.error || "That code doesn't match.");
      return;
    }
    if (data.needsName) {
      window.location.href = "/welcome";
      return;
    }
    const next = nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/app";
    window.location.href = next;
  }

  const title = step === "code" ? "Enter your code" : mode === "join" ? joinTitle : mode === "signup" ? "Sign up" : "Welcome back";
  const sub = step === "code" ? note : mode === "login" ? TAGLINE : "We'll email you a 6-digit code.";

  return (
    <main className="page">
      <a className="wordmark" href="/">Pancake</a>
      <PancakeBot mood="idle" />
      <h1>{title}</h1>
      <p className="sub">{sub}</p>
      {step === "email" ? (
        <form className="card" onSubmit={sendCode}>
          {error ? <p className="error">{error}</p> : null}
          <label className="field"><span>Email</span><input value={email} onChange={(event) => setEmail(event.target.value)} type="email" required autoComplete="email" inputMode="email" /></label>
          <button className="btn btn-primary btn-block" disabled={pending} type="submit">{pending ? "One moment…" : "Email me a code"}</button>
        </form>
      ) : (
        <form className="card" onSubmit={verify}>
          {error ? <p className="error">{error}</p> : null}
          <label className="field">
            <span>6-digit code</span>
            <input className="code-input" value={code} onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" required />
          </label>
          <button className="btn btn-primary btn-block" disabled={pending || code.length !== 6} type="submit">{pending ? "One moment…" : "Continue"}</button>
          <button className="btn btn-ghost btn-block" style={{ marginTop: 8 }} type="button" disabled={pending} onClick={() => sendCode()}>Send a new code</button>
        </form>
      )}
      {mode === "signup" ? <p><a href="/login">Already have an account? Log in</a></p> : null}
      {mode === "login" ? <p><a href="/signup">New here? Sign up</a></p> : null}
      {mode === "join" ? <p><a href="/signup">Start your own family</a></p> : null}
    </main>
  );
}
