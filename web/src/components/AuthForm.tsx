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
  const joining = mode === "join";
  const signingUp = mode === "signup" || joining;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [show, setShow] = useState(false);
  const [needsPassword, setNeedsPassword] = useState(false);
  const [askName, setAskName] = useState(false);
  const [forgot, setForgot] = useState(false);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);

  function goNext() {
    const next = nextPath.startsWith("/") && !nextPath.startsWith("//") ? nextPath : "/app";
    window.location.href = next;
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setPending(true);
    const settingPassword = signingUp || needsPassword;
    const response = await fetch(settingPassword ? "/api/auth/signup" : "/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        email,
        password,
        name: signingUp || askName ? name : undefined,
        inviteCode: joining ? inviteCode : "",
      }),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (data.needsPassword) {
      setNeedsPassword(true);
      setAskName(!data.hasName);
      setError("");
      return;
    }
    if (!response.ok) {
      setError(data.error || "Something went wrong.");
      return;
    }
    if (data.needsName) {
      window.location.href = "/welcome";
      return;
    }
    goNext();
  }

  const title = joining ? joinTitle : signingUp ? "Sign up" : needsPassword ? "Set a password" : "Welcome back";
  const sub = joining
    ? "Add your email, a password, and your first name."
    : needsPassword
      ? "This account doesn't have a password yet."
      : signingUp
        ? "Your first name starts the family."
        : TAGLINE;

  return (
    <main className="page">
      <a className="wordmark" href="/">Pancake</a>
      <PancakeBot mood="idle" />
      <h1>{title}</h1>
      <p className="sub">{sub}</p>
      <form className="card" onSubmit={submit}>
        {error ? <p className="error">{error}</p> : null}
        {(signingUp || askName) ? (
          <label className="field"><span>First name</span><input value={name} onChange={(event) => setName(event.target.value)} required autoComplete="given-name" /></label>
        ) : null}
        <label className="field"><span>Email</span><input value={email} onChange={(event) => setEmail(event.target.value)} type="email" required autoComplete="email" inputMode="email" /></label>
        <label className="field">
          <span>Password</span>
          <input value={password} onChange={(event) => setPassword(event.target.value)} type={show ? "text" : "password"} required minLength={8} autoComplete={signingUp || needsPassword ? "new-password" : "current-password"} />
          <button className="text-btn" type="button" onClick={() => setShow((value) => !value)}>{show ? "Hide" : "Show"}</button>
          {(signingUp || needsPassword) ? <span className="note">At least 8 characters.</span> : null}
        </label>
        <button className="btn btn-primary btn-block" disabled={pending || password.length < 8} type="submit">{pending ? "One moment…" : signingUp || needsPassword ? "Continue" : "Log in"}</button>
      </form>
      {mode === "login" && !needsPassword ? (
        forgot ? <p className="note">Message us and we'll reset it.</p> : <p><button className="text-btn" type="button" onClick={() => setForgot(true)}>Forgot password?</button></p>
      ) : null}
      {mode === "signup" ? <p><a href="/login">Already have an account? Log in</a></p> : null}
      {mode === "login" ? <p><a href="/signup">New here? Sign up</a></p> : null}
      {mode === "join" ? <p><a href="/signup">Start your own family</a></p> : null}
    </main>
  );
}
