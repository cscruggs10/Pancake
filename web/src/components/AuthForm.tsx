"use client";

import { useState } from "react";
import { TAGLINE } from "@/lib/tagline";
import { PancakeBot } from "./PancakeBot";

export default function AuthForm({ mode, nextPath }: { mode: "login" | "signup"; nextPath: string }) {
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const signup = mode === "signup";

  async function onSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setPending(true);
    const form = new FormData(event.currentTarget);
    const response = await fetch(signup ? "/api/auth/signup" : "/api/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(Object.fromEntries(form.entries())),
    });
    const data = await response.json().catch(() => ({}));
    setPending(false);
    if (!response.ok) {
      setError(data.error || "Something went wrong.");
      return;
    }
    window.location.href = nextPath.startsWith("/") ? nextPath : "/app";
  }

  return (
    <main className="page">
      <a className="wordmark" href="/">Pancake</a>
      {signup ? null : <PancakeBot mood="idle" />}
      <h1>{signup ? "Create your family" : "Welcome back"}</h1>
      <p className="sub">{signup ? "Parents only. You'll invite the rest of the household." : TAGLINE}</p>
      <form className="card" onSubmit={onSubmit}>
        {error ? <p className="error">{error}</p> : null}
        {signup ? (
          <>
            <label className="field"><span>Your name</span><input name="name" required autoComplete="name" /></label>
            <label className="field"><span>Family name</span><input name="familyName" placeholder="Optional" /></label>
            <label className="field"><span>Invite code</span><input name="inviteCode" placeholder="Leave blank to start a family" autoCapitalize="characters" /></label>
          </>
        ) : null}
        <label className="field"><span>Email</span><input name="email" type="email" required autoComplete="email" inputMode="email" /></label>
        <label className="field"><span>Password</span><input name="password" type="password" required minLength={signup ? 8 : 1} autoComplete={signup ? "new-password" : "current-password"} /></label>
        <button className="btn btn-primary btn-block" disabled={pending} type="submit">{pending ? "One moment…" : signup ? "Sign up" : "Log in"}</button>
      </form>
      <p>{signup ? <a href="/login">Already have an account? Log in</a> : <a href="/signup">New here? Sign up</a>}</p>
    </main>
  );
}
